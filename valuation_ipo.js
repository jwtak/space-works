/* 가치평가 › 평가 결과 › 상장 밸류(#valuation/ipo, 2026-12-07). 증권신고서 '공모가격에 대한 의견' 주관사 방식으로 상장 밸류를 추정한 결과.
   데이터: OneDrive data/ipoval/index.json {generated, items:[{id, name, track, method, base_date, scenario, file}]}과 항목마다 data/ipoval/<id의 /를 __로>.json {case, result}.
   만드는 곳: 05. 딜소싱\_자동화\가치평가\ipoval(run.py로 사례 계산, publish.py로 올림). 폴더째 대표님 두 분 읽기 공유(graph.js CFG.shared.folders).
   계산: 처음 값은 파이썬 result.json 그대로, 바꿔 보기(할인율, 피어 사용, 현가 할인율, haircut)는 valuation_ipo_engine.js(IPOV.value, calc.py와 같은 식)로 다시 계산.
   기본값은 그 사례 result.json에서 다시 꺼냄(IPOV.dfltFromResult). 대조: ipoval\tests\js_parity.mjs.
   맨 위 숫자는 평가 시가총액(주당 평가가액 × 상장 후 주식수, 2026-12-08 사용자 「주당 평가가액은 시총으로 먼저」). '상세'는 valuation_ipodoc.js ipoDocOpen이 있을 때만.
   유사기업 상장 후 주가(2026-12-08): data/ipoval/ipo_after.json(market\ipo_after.py, 공모주 통계 예약 끝에서 매일)과 주가 추이 Peer 목록(valuation_px.js pxS.sets).
   app.js 전역($, esc, ico, toast, viewGet, viewSet), graph.js STORE, valuation.js vaSec·vaNum·vaWon·vaNumIn·vaFocKey·vaFocBack·vaUp·vaQuant, market.js mkChart·mkChartHover를 쓴다. */
const IPO_IDX = 'data/ipoval/index.json';
const IPO_TRACK = { kosdaq_general: '코스닥 일반', kosdaq_tech: '코스닥 기술특례', kosdaq_tech_foreign: '코스닥 외국기업 기술특례', kospi: '유가증권' };
const IPO_KIND = { actual: '실적', forecast: '추정' };
// id: 보는 항목, ov: 항목별 바꿔 보기 {dlo, dhi, pv, hc(소수), pu: {피어 번호: 사용 여부}}, fold: 참고 접기 열림
const ipS = { idx: null, at: 0, err: '', docs: {}, id: null, ov: {}, fold: false };
Object.assign(ipS, viewGet('ipo', {}));
const ipSave = () => viewSet('ipo', { id: ipS.id, ov: ipS.ov, fold: ipS.fold });

function ipLoad(force) {
  if (!force && ipS.at && Date.now() - ipS.at < 600000) return Promise.resolve();
  return STORE.readText(IPO_IDX)
    .then((r) => { ipS.idx = r.text ? JSON.parse(r.text) : null; ipS.err = ''; ipS.at = Date.now(); })
    .catch((e) => { ipS.idx = null; ipS.err = e instanceof SyntaxError ? '상장 밸류 목록을 읽지 못했습니다.' : e.message; });
}
async function ipDoc(it) {
  if (ipS.docs[it.id]) return ipS.docs[it.id];
  const r = await STORE.readText(it.file);
  if (!r.text) throw new Error('결과 파일이 아직 없습니다.');
  return (ipS.docs[it.id] = JSON.parse(r.text));
}

// ---------- 목록: 딜 폴더(id 앞부분)로 묶고 그 안의 하위 폴더를 시나리오로. _견본처럼 _로 시작하는 폴더는 항목 하나가 회사 하나
const ipGrpKey = (it) => { const [f, s] = String(it.id).split('/'); return f.startsWith('_') && s ? it.id : f; };
const ipCoName = (it) => String(it.name || '').replace(/\s*\([^)]*\)\s*$/, '') || it.id;
const ipScName = (it) => it.scenario || String(it.id).split('/')[1] || '';
function ipGroups() {
  const m = new Map();
  for (const it of ipS.idx?.items || []) { const k = ipGrpKey(it); if (!m.has(k)) m.set(k, { key: k, name: k.startsWith('_') ? it.name || it.id : ipCoName(it), sample: k.startsWith('_'), items: [] }); m.get(k).items.push(it); }
  return [...m.values()].sort((a, b) => a.sample - b.sample);
}
const IP_SC_ORDER = ['낙관', '계획', '기준', '보수'];
const ipScSort = (xs) => [...xs].sort((a, b) => { const i = IP_SC_ORDER.indexOf(ipScName(a)), j = IP_SC_ORDER.indexOf(ipScName(b)); return (i < 0 ? 9 : i) - (j < 0 ? 9 : j) || ipScName(a).localeCompare(ipScName(b), 'ko'); });

// ---------- 계산: 바꿔 보기가 없으면 파이썬 결과, 있으면 JS 엔진
function ipInput(doc) {
  const src = doc.result?.input || doc.case || {}, inp = JSON.parse(JSON.stringify(src));
  delete inp.expected; delete inp.src; return inp;
}
const ipPu = (doc, o) => { const ps = ipInput(doc).peers || []; return Object.entries(o?.pu || {}).filter(([i, v]) => ps[i] && (ps[i].use ?? true) !== v); }; // 처음과 다른 피어 사용 체크
const ipDirty = (o, doc) => !!o && (o.dlo != null || o.dhi != null || o.pv != null || o.hc != null || (doc ? ipPu(doc, o).length > 0 : Object.keys(o.pu || {}).length > 0));
function ipInpOv(doc, o) { // 바꿔 보기를 얹은 입력(다시 계산과 엑셀이 같이 씀)
  const inp = ipInput(doc), pu = ipPu(doc, o);
  if (pu.length) { for (const [i, v] of pu) inp.peers[i].use = v; inp.peer_mult = null; } // 피어를 바꾸면 신고서 적용 배수 대신 산술평균
  inp.discount = { ...(inp.discount || {}) }; inp.band = { ...(inp.band || {}) };
  if (o.dlo != null) { inp.discount.lo = o.dlo; inp.band.lo = null; }
  if (o.dhi != null) { inp.discount.hi = o.dhi; inp.band.hi = null; }
  if (o.pv != null && inp.metric) inp.metric.pv_rate = o.pv;
  if (o.hc != null) inp.haircut = o.hc;
  return inp;
}
function ipCalc(doc, o) {
  const py = doc.result;
  if (!ipDirty(o, doc) || typeof IPOV !== 'object') return { r: py, js: false };
  try { return { r: IPOV.value(ipInpOv(doc, o), IPOV.dfltFromResult(py)), js: true }; } catch (e) { return { r: py, js: false, err: e.message }; }
}

// ---------- 포맷
const ipEok = (v, d = 0) => (v == null ? '-' : `${vaNum(v / 1e8, d)}억`);
const ipTrim = (t) => (t.includes('.') ? t.replace(/0+$/, '').replace(/\.$/, '') : t); // 34.00 → 34, 34.50 → 34.5
const ipPct = (v, d = 1) => (v == null ? '-' : `${vaNum(v * 100, d)}%`);
const ipX = (v, d = 2) => (v == null ? '-' : `${vaNum(v, d)}배`);
const ipSh = (v) => (v == null ? '-' : `${vaNum(v)}주`);
const ipBand = (b) => `${vaNum(b.lo)}～${vaNum(b.hi)}원`;
const ipStepV = (s) => (s.unit === '배' ? ipX(s.value, 4) : s.unit === '주' ? ipSh(s.value) : s.unit === '비율' ? ipPct(s.value, 2) : s.key === 'psv' || s.key.startsWith('band') ? vaWon(s.value) : ipEok(s.value, 1));
const ipTbl = (head, rows, cls = '') => `<div class="mk-scroll"><table class="mk-tbl ivl-t ${cls}"><thead><tr>${head.map((h) => `<th${h.c ? ` class="${h.c}"` : ''}>${h.t ?? h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
const ipTr = (cells, cls = '') => `<tr${cls ? ` class="${cls}"` : ''}>${cells.map((c) => (typeof c === 'object' && c !== null ? `<td class="${c.c || ''}"${c.title ? ` title="${esc(c.title)}"` : ''}>${c.v}</td>` : `<td>${c}</td>`)).join('')}</tr>`;

// ---------- 그리기
function ipHead(g, it, doc, r) {
  const gs = ipGroups();
  const pick = `<select class="va-case" data-ip-co aria-label="회사">${gs.map((x) => `<option value="${esc(x.key)}" ${x.key === g.key ? 'selected' : ''}>${esc(x.name)}${x.sample ? ' 견본' : ''}</option>`).join('')}</select>`;
  const sc = g.items.length > 1 ? `<div class="mk-seg ivl-sc">${ipScSort(g.items).map((x) => `<button type="button" data-ip-id="${esc(x.id)}" class="${x.id === it.id ? 'on' : ''}">${esc(ipScName(x))}</button>`).join('')}</div>` : '';
  const used = (r.peers || []).filter((p) => p.use).length;
  const kv = [['트랙', IPO_TRACK[r.track] || r.track], ['방법', `${r.method}, ${IPO_KIND[r.metric?.kind] || ''}`], ['기준일', r.base_date || '-'], ['비교회사', `${used}곳`]];
  return `<section class="card va-head ivl-head"><p class="ivl-notice">당사 추정 상장 밸류, 공모가 아님</p>
    <div class="va-ttl ivl-ttl">${pick}${sc}</div>
    <dl class="va-kv">${kv.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>`;
}
// 평가 시가총액 = 주당 평가가액 × 상장 후 주식수(기존 + 신주 + 주관사 인수, 희석 제외). 공모 시가총액(calc.py mcap = 밴드 × post_basic, 엔진 mcap)과 같은 주식수
const ipVm = (psv, r) => (psv == null || r.shares_post_basic == null ? null : psv * r.shares_post_basic);
const ipEokV = (v) => ipEok(v, v != null && Math.abs(v) < 1e10 ? 1 : 0); // 100억 아래는 소수 한 자리
const ipMcBand = (lo, hi) => `${ipEokV(lo)}～<wbr>${ipEokV(hi)}`; // 칸이 좁으면 ～ 뒤에서만 줄을 바꿈
const ipBandW = (b) => `${vaNum(b.lo)}～<wbr>${vaNum(b.hi)}원`;
function ipResult(r, js) {
  const hc = r.ref?.haircut, mc = r.mcap, vm = ipVm(r.per_share_value, r);
  const kv = [['평가 시가총액', `${ipEokV(vm)}<small class="ivl-ps">주당 ${vaWon(r.per_share_value)}</small>`], ['할인율', `${ipPct(r.disc.lo)}～${ipPct(r.disc.hi)}`], ['공모 시가총액 밴드', ipMcBand(mc.lo.post_basic, mc.hi.post_basic)], ['주당 밴드', ipBand(r.band)]]; // KPI는 한 줄(ipBand)
  let rows = '';
  if (hc?.band) { // 추정 이익이거나 실적이 당사 추정(metric.is_estimate)일 때만 엔진이 냄
    const post = r.shares_post_basic;
    rows = ipTbl(['구분', '평가 시가총액', '공모 시가총액 밴드', '주당 평가가액', '주당 밴드'], [
      ipTr([r.metric?.kind === 'forecast' ? '회사 계획' : '기준', ipEokV(vm), ipMcBand(mc.lo.post_basic, mc.hi.post_basic), vaWon(r.per_share_value), ipBandW(r.band)]),
      ipTr([`보수(haircut ${ipPct(hc.haircut, 0)})`, ipEokV(ipVm(hc.per_share_value, r)), ipMcBand(hc.band.lo * post, hc.band.hi * post), vaWon(hc.per_share_value), ipBandW(hc.band)]),
    ], 'ivl-res');
  }
  const kvs = rows ? kv.slice(0, 2) : kv; // 기준과 보수 표가 있으면 밴드는 표에만
  const right = `${js ? '<span class="meta">바꾼 값으로 다시 계산</span>' : ''}${typeof window.ipoDocOpen === 'function' ? '<button type="button" class="btn sm" data-ip-doc>상세</button>' : ''}${typeof IPOX === 'object' ? '<button type="button" class="btn sm" data-ip-xlsx>엑셀</button>' : ''}`;
  return vaSec('상장 밸류', right ? `<span class="ivl-rt">${right}</span>` : '', `<dl class="va-kv ivl-kv">${kvs.map(([k, v], i) => `<div${i === 0 ? ' class="k"' : ''}><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>${rows}`);
}

// ---------- 유사기업 상장 후 주가(data/ipoval/ipo_after.json, market\ipo_after.py). 유선열 대표님 「PreIPO_유사기업_상장후90일_주가분석」(2026-12-03)의 공모가 대비 수익률을 1～2년으로
// 대상: 상대가치평가 › 주가 추이에 같은 이름으로 저장한 Peer 목록, 이 사례의 비교회사 가운데 최근 3년 상장사. 합쳐 6곳이 안 되면 같은 트랙, 같은 업종(KIND)의 최근 3년 상장사를 최근 순으로 10곳까지
const IPO_AFTER = 'data/ipoval/ipo_after.json';
const IPA_M = [['m1', '1개월', 1], ['m3', '3개월', 3], ['m6', '6개월', 6], ['m12', '12개월', 12], ['m24', '24개월', 24]];
const IPA_COL = ['#1442BE', '#FA5D32', '#25A37E', '#842373', '#9C72DE', '#385F04']; // valuation_px.js PX_COL과 같음. 일곱째부터 같은 색 점선
Object.assign(ipS, { af: null, afErr: '', afAt: 0, hl: null });
function ipLoadAfter() {
  if (ipS.afAt && Date.now() - ipS.afAt < 600000) return Promise.resolve();
  return STORE.readText(IPO_AFTER)
    .then((r) => { const d = r.text ? JSON.parse(r.text) : null; if (d) d.by = Object.fromEntries(d.items.map((x) => [x.code, x])); ipS.af = d; ipS.afErr = d ? '' : '주가 파일이 아직 없습니다.'; ipS.afAt = Date.now(); })
    .catch((e) => { ipS.afErr = e instanceof SyntaxError ? '주가 파일을 읽지 못했습니다.' : e.message; });
}
const ipNorm = (s) => String(s || '').replace(/\([^)]*\)/g, '').replace(/에이아이/g, 'ai').replace(/㈜|주식회사|\s/g, '').toLowerCase();
const ipAddM = (iso, m) => { const [y, mo, d] = iso.split('-').map(Number), last = new Date(Date.UTC(y, mo - 1 + m + 1, 0)).getUTCDate(); return new Date(Date.UTC(y, mo - 1 + m, Math.min(d, last))).toISOString().slice(0, 10); };
function ipAfPick(g, r) {
  const d = ipS.af, me = ipNorm(g.name), seen = new Set(), xs = [];
  const set = (typeof pxS === 'object' ? pxS.sets || [] : []).find((s) => ipNorm(s.name) === me);
  const add = (c) => { const x = d.by[c]; if (x && !seen.has(c) && ipNorm(x.name) !== me) { seen.add(c); xs.push(x); } };
  (set?.peers || []).forEach((p) => add(p.code));
  (r.peers || []).forEach((p) => add(p.code));
  const n0 = xs.length;
  if (n0 < 6) {
    const tr = r.track === 'kospi' ? (x) => x.mk === 'KOSPI' : String(r.track).startsWith('kosdaq_tech') ? (x) => x.mk === 'KOSDAQ' && x.track === '기술특례' : (x) => x.mk === 'KOSDAQ' && x.track === '일반';
    const ind = new Set([...xs.map((x) => x.ind), ...(r.peers || []).map((p) => d.pind?.[p.code])].filter((v) => v && v !== '기타 금융업')); // pind: 사례 비교회사의 KIND 업종(ipo_after.py). 지주회사 업종(기타 금융업)은 사업과 무관해 뺌
    d.items.filter((x) => ind.has(x.ind) && tr(x) && !seen.has(x.code) && ipNorm(x.name) !== me).sort((a, b) => b.listed.localeCompare(a.listed)).slice(0, 10 - n0).forEach((x) => add(x.code));
  }
  return { set, xs, add: xs.length - n0 };
}
function ipAfter(g, r) {
  const T = '유사기업 상장 후 주가', d = ipS.af;
  if (!d) return vaSec(T, '', `<div class="empty">${esc(ipS.afErr || '불러오는 중…')}</div>`, 'ivl-af');
  const { set, xs, add } = ipAfPick(g, r);
  if (!xs.length) return vaSec(T, '', '<div class="empty">최근 3년 안에 상장한 유사기업이 없습니다.</div>', 'ivl-af');
  xs.sort((a, b) => a.listed.localeCompare(b.listed));
  const NP = '<span class="mk-dim">미도래</span>', med = (v) => { const a = v.filter((y) => typeof y === 'number'); return a.length ? vaQuant(a, 0.5) : null; };
  const cell = (x, k, m) => { const v = x.r[k]; return v != null ? vaUp(v) : m && ipAddM(x.listed, m) > d.asof ? NP : x.dl ? '<span class="mk-dim">상장폐지</span>' : '-'; };
  const K = [['o', '시초가', 0], ...IPA_M, ['now', '지금', 0]];
  const rows = xs.map((x) => `<tr><td class="st"><b>${esc(x.name)}</b><small>${esc(x.code)}</small></td><td title="${esc(x.listed)}">${esc(x.listed.slice(2).replace(/-/g, '.'))}</td><td>${vaNum(x.offer)}원</td>${K.map(([k, , m]) => `<td>${cell(x, k, m)}</td>`).join('')}</tr>`);
  const st = `<tr class="va-stat"><td class="st"><b>중앙값</b><small>${xs.length}곳</small></td><td></td><td></td>${K.map(([k]) => { const v = xs.map((x) => x.r[k]), n = v.filter((y) => y != null).length, m = med(v); return `<td${n && n < xs.length ? ` title="${n}곳 기준"` : ''}>${m == null ? NP : vaUp(m)}</td>`; }).join('')}</tr>`;
  const tbl = `<div class="mk-scroll"><table class="mk-tbl va-mt ivl-at"><thead><tr><th class="st">회사</th><th>상장일</th><th>공모가</th>${K.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>${rows.join('')}${st}</tbody></table></div>`;
  // 선: 5거래일마다 공모가 대비 %, 중앙값은 3곳 이상 값이 있는 점까지
  const L = xs.map((x, i) => ({ name: x.name, color: IPA_COL[i % 6], dash: i >= 6 ? '6 3' : '', freq: 'D', val: cell(x, 'now', 0), data: x.w.map((v, k) => ({ t: k * d.step, v })).filter((q) => q.v != null) })).filter((l) => l.data.length);
  const need = Math.min(3, xs.length), mline = [];
  for (let k = 0; k < Math.max(...xs.map((x) => x.w.length)); k++) { const v = xs.map((x) => x.w[k]).filter((y) => typeof y === 'number'); if (v.length >= need) mline.push({ t: k * d.step, v: vaQuant(v, 0.5) }); }
  const ML = { name: '중앙값', color: '#111827', w: 2.6, freq: 'D', val: vaUp(med(xs.map((x) => x.r.now))), data: mline };
  const all = [...L, ...(mline.length ? [ML] : [])], mx = Math.max(...all.map((l) => l.data[l.data.length - 1].t));
  const tk = [[0, '상장'], [60, '3개월'], [120, '6개월'], [250, '12개월'], [370, '18개월'], [500, '24개월']].filter(([t]) => t <= mx).map(([t, l]) => ({ t, l }));
  const ch = mkChart(all, { h: 320, fmt: (v) => `${v > 0 ? '+' : ''}${vaNum(v, Math.abs(v) >= 100 || Number.isInteger(v) ? 0 : 1)}%`, title: '공모가 대비 수익률', ticks: tk, xfmt: (t) => `상장 후 ${Math.round(t)}거래일`, near: 3, ref: 0 });
  const leg = `<div class="mk-legend px-leg">${all.map((x, i) => `<button type="button" data-ip-hl="${i}" aria-pressed="false"><svg width="18" height="8" aria-hidden="true"><line x1="0" x2="18" y1="4" y2="4" stroke="${x.color}" stroke-width="3" stroke-dasharray="${x.dash || ''}"/></svg>${esc(x.name)} <span>${x.val}</span></button>`).join('')}</div>`;
  const src = [set ? '주가 추이 Peer' : '', add ? `같은 업종 ${add}곳` : ''].filter(Boolean).join(', ');
  return vaSec(T, `<span class="meta">공모가 대비, ${esc(d.asof)} 종가${src ? `, ${src}` : ''}</span>`, ch + leg + tbl, 'ivl-af px-ch');
}
function ipHl(host) { // 범례를 누르면 그 선만 진하게
  const ch = host.querySelector('.ivl-af'); if (!ch) return;
  const dim = (l, i) => l.classList.toggle('dim', ipS.hl != null && ipS.hl !== i);
  ch.querySelectorAll('polyline').forEach(dim); ch.querySelectorAll('.mk-chart .dot').forEach(dim);
  ch.querySelectorAll('[data-ip-hl]').forEach((b, i) => { b.classList.toggle('on', ipS.hl === i); b.setAttribute('aria-pressed', ipS.hl === i); });
}
function ipTry(doc, r, o) {
  const fc = r.metric?.kind === 'forecast', est = fc || !!r.metric?.is_estimate || !!r.ref?.haircut;
  const f = (k, lab, v) => { v = o?.[k] ?? v; return `<label class="ivl-f"><span>${lab}</span><input class="input" inputmode="decimal" data-ip-ov="${k}" value="${esc(ipTrim(vaNum(v * 100, k === 'hc' ? 1 : 2)))}%" aria-label="${lab}"></label>`; }; // 넣은 값이 있으면 그 값, 없으면 지금 결과의 값
  const body = `<div class="ivl-fs">${f('dlo', '할인율 하단가 기준', r.disc.lo)}${f('dhi', '할인율 상단가 기준', r.disc.hi)}${fc && r.metric.pv_rate != null ? f('pv', '현가 할인율', r.metric.pv_rate) : ''}${est ? f('hc', 'haircut', r.ref?.haircut?.haircut ?? 0.5) : ''}</div>`;
  return vaSec('바꿔 보기', ipDirty(o, doc) ? '<button type="button" class="btn ghost sm" data-ip-reset>처음 값으로</button>' : '', body);
}
function ipPeers(r) {
  const st = r.peer_stats || {}, pmIn = r.mult_source === '입력 peer_mult';
  const rows = (r.peers || []).map((p, i) => ipTr([{ v: `<input type="checkbox" data-ip-peer="${i}" ${p.use ? 'checked' : ''} aria-label="${esc(p.name || '')} 사용">`, c: 'ck' }, { v: esc(p.name || '-'), title: p.reason || '' }, esc(p.code || '-'), ipX(p.mult)], p.use ? '' : 'off'));
  const sum = [['산술평균', st.mean], ['중앙값', st.median]].map(([k, v]) => ipTr(['', k, '', ipX(v)], 'sub'));
  sum.push(ipTr(['', '적용 배수', '', `${ipX(r.applied_mult)}${pmIn ? ' <small>신고서 적용 값</small>' : ''}`], 'sub k'));
  return vaSec('비교회사와 배수', `<span class="meta">${esc(r.method)}, 산술평균 적용</span>`, ipTbl([{ t: '사용', c: 'ck' }, '회사', '종목코드', r.method], [...rows, ...sum]));
}
function ipMetric(r) {
  const m = r.metric, lab = m.label;
  if (m.kind !== 'forecast') return vaSec('적용 이익', '', ipTbl(['구분', lab], [ipTr(['실적', ipEok(r.metric_value, 1)], 'k')]));
  const rows = m.rows.map((x) => ipTr([`${x.year}년`, ipEok(x.value, 1), `${vaNum(x.n, 2)}년`, ipPct(m.pv_rate, 0), ipEok(x.pv, 1)]));
  rows.push(ipTr(['적용', '', '', '', ipEok(r.metric_value, 1)], 'sub k'));
  return vaSec('적용 이익', `<span class="meta">추정 ${esc(lab)}, 해마다 현가 뒤 평균</span>`, ipTbl(['연도', `추정 ${lab}`, '할인기간', '현가 할인율', '현재가치'], rows));
}
function ipShares(r) {
  const s = r.shares, N = r.shares_applied;
  const rows = IPOV.SHARE_KEYS.filter((k) => s[k]).map((k) => ipTr([IPOV.SHARE_LABEL[k], ipSh(s[k]), ipPct(s[k] / N, 1)]));
  rows.push(ipTr(['적용 주식수', ipSh(N), '100%'], 'sub k'));
  if (s.old_sale) rows.push(ipTr(['구주매출', ipSh(s.old_sale), '적용 안 함'], 'sub'));
  return vaSec('적용 주식수', '', ipTbl(['구분', '주식수', '비중'], rows));
}
function ipSteps(r) {
  const rows = r.steps.filter((s) => !/^(band|disc)_/.test(s.key)).map((s) => ipTr([esc(s.name), ipStepV(s), { v: esc(s.formula || ''), c: 'tx' }], s.key === 'psv' ? 'k' : ''));
  return vaSec('평가가액', '', ipTbl(['항목', '값', '근거'], rows));
}
function ipBandT(r) {
  const off = r.offering, N = r.shares_applied;
  const row = (k, lab) => ipTr([lab, ipPct(r.disc[k], 2), vaWon(r.band[k]), ipEok(r.mcap[k].post_basic), ipEok(r.band[k] * N), off ? ipEok(off[k].total, 1) : '-']);
  const src = r.band.lo_source === r.band.hi_source ? r.band.lo_source : `하단 ${r.band.lo_source}, 상단 ${r.band.hi_source}`;
  return vaSec('할인율과 밴드', `<span class="meta">밴드 ${esc(src)}</span>`, ipTbl(['구분', '할인율', '공모가', '공모 시가총액', '희석 포함 시가총액', '공모금액'], [row('lo', '하단'), row('hi', '상단')], 'w'));
}
function ipRef(doc, r) {
  const ref = r.ref || {}, s = ref.sources || {}, du = r.defaults_used || {}, o = ref.ours, loo = ref.loo, ex = doc.case?.expected || doc.result?.input?.expected;
  const parts = [];
  if (o) parts.push(`<h3 class="va-h3">우리 방식</h3>${ipTbl(['구분', '배수', '주당 평가가액', '주관사 방식 대비'], [ipTr(['피어 배수 중앙값', ipX(o.mult), vaWon(o.per_share_value), vaUp(o.vs_main)])])}`);
  if (loo) parts.push(`<h3 class="va-h3">한 곳씩 뺀 결과</h3>${ipTbl(['뺀 회사', '평균 배수', '배수 변화', '주당 평가가액'], loo.rows.map((x) => ipTr([esc(x.name || '-'), ipX(x.mult), vaUp(x.dev), vaWon(x.per_share_value)])))}`);
  const dl = [['기준일', s.base_date || '-'], ['기본값 자료', s.defaults_generated ? `ipo_val.json ${String(s.defaults_generated).slice(0, 10)}` : '-'], ['표본', s.defaults_scope ? `${s.defaults_scope} ${vaNum(s.defaults_n)}건` : '-'],
    ['기본 할인율', s.defaults_disc ? `${ipPct(s.defaults_disc.lo, 0)}, ${ipPct(s.defaults_disc.hi, 0)}` : '-'],
    ['사분위', s.defaults_disc_iqr?.lo?.[0] != null ? `하단가 ${ipPct(s.defaults_disc_iqr.lo[0])}～${ipPct(s.defaults_disc_iqr.lo[1])}, 상단가 ${ipPct(s.defaults_disc_iqr.hi[0])}～${ipPct(s.defaults_disc_iqr.hi[1])}` : '-']];
  const DU = { method: '방법', pv_rate: '현가 할인율', discount_lo: '하단가 할인율', discount_hi: '상단가 할인율' };
  if (Object.keys(du).length) dl.push(['기본값으로 채운 것', Object.keys(du).map((k) => DU[k] || k).join(', ')]);
  if (ref.haircut) dl.push(['haircut 근거', ref.haircut.note || '-']);
  if (ex?.per_share_value) dl.push(['원문 주당 평가가액', `${vaWon(ex.per_share_value)}, 차이 ${vaNum(r.per_share_value - ex.per_share_value)}원`]);
  parts.push(`<h3 class="va-h3">기준일과 기본값</h3><dl class="va-asm ivl-dl">${dl.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`);
  if (r.warnings?.length) parts.push(`<h3 class="va-h3">확인할 것</h3><ul class="va-warn">${r.warnings.map((w) => `<li>${esc(w.msg)}</li>`).join('')}</ul>`);
  return `<details class="card va-fold" ${ipS.fold ? 'open' : ''}><summary data-ip-fold>참고</summary><div class="mk-body">${parts.join('')}</div></details>`;
}

// 엑셀 받기: 지금 보는 회사와 시나리오(바꿔 보기 포함)를 수식째. 시트 구성은 valuation_ipo_xlsx.js
async function ipXlsx() {
  const id = ipS.id, g = ipGroups().find((x) => x.items.some((i) => i.id === id)), ov = (i) => ipS.ov[i] || {};
  if (typeof csLoadXlsx === 'function') await csLoadXlsx();
  if (!window.XLSX) throw new Error('엑셀 도구를 불러오지 못했습니다');
  const all = await Promise.all(ipScSort(g.items).map(async (x) => { const doc = await ipDoc(x), c = ipCalc(doc, ov(x.id)); return { id: x.id, doc, name: ipScName(x) || x.name, changed: c.js, r: c.r, err: c.err }; }));
  const me = all.find((x) => x.id === id);
  if (me.err) throw new Error(me.err);
  const af = ipS.af ? ipAfPick(g, me.r).xs.sort((a, b) => a.listed.localeCompare(b.listed)) : [];
  const rows = af.map((x) => ({ name: x.name, code: x.code, listed: x.listed, offer: x.offer, v: ['o', 'm1', 'm3', 'm6', 'm12', 'm24', 'now'].map((k) => x.r[k]) }));
  const list = IPOX.sheets(me.changed ? ipInpOv(me.doc, ov(id)) : ipInput(me.doc), me.r, { changed: me.changed, scenarios: all, after: { asof: ipS.af?.asof, rows } });
  const a = document.createElement('a'), d = new Date(), nm = `${g.name}${all.length > 1 ? `(${me.name})` : ''}`.replace(/[\\/:*?"<>|]/g, ' ').trim();
  a.href = URL.createObjectURL(new Blob([IPOX.book(XLSX.CFB, list)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  a.download = `[유니버스인베스트먼트] 상장밸류_${nm}_${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}.xlsx`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

async function ipDraw(host) {
  host ||= $('#va-host'); if (!host) return;
  if (ipS.err) { host.innerHTML = `<div class="card"><div class="empty">${esc(ipS.err)}</div></div>`; return; }
  const items = ipS.idx?.items || [];
  if (!items.length) { host.innerHTML = '<div class="card"><div class="empty">올라온 상장 밸류가 없습니다.</div></div>'; return; }
  let it = items.find((x) => x.id === ipS.id);
  if (!it) { const g0 = ipGroups()[0]; it = ipScSort(g0.items).find((x) => ipScName(x) === '기준') || ipScSort(g0.items)[0]; ipS.id = it.id; }
  const g = ipGroups().find((x) => x.items.includes(it));
  let doc;
  try { doc = await ipDoc(it); } catch (e) { host.innerHTML = `<div class="card"><div class="empty">${esc(e.message)}</div></div>`; return; }
  if (!host.isConnected || ipS.id !== it.id) return;
  const o = ipS.ov[it.id] || {}, { r, js, err } = ipCalc(doc, o), f = vaFocKey(host);
  host.innerHTML = ipHead(g, it, doc, r) + `<div class="ivl-top">${ipResult(r, js)}${ipTry(doc, r, o)}</div>`
    + (err ? `<div class="card"><div class="empty">${esc(err)}</div></div>` : '')
    + ipPeers(r) + ipAfter(g, r) + ipMetric(r) + ipShares(r) + ipSteps(r) + ipBandT(r) + ipRef(doc, r);
  vaFocBack(host, f);
  if (host.querySelector('.ivl-af .mk-chart')) { mkChartHover(host); ipHl(host); }
  ipSave();
}
function ipBind(host) {
  host.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ip-id]'); if (b) { ipS.id = b.dataset.ipId; ipS.hl = null; ipDraw(host); return; }
    const h = e.target.closest('[data-ip-hl]'); if (h) { const i = +h.dataset.ipHl; ipS.hl = ipS.hl === i ? null : i; ipHl(host); return; }
    if (e.target.closest('[data-ip-doc]')) { if (window.ipoDocOpen) ipoDocOpen(ipS.id, ipS.ov[ipS.id]); return; } // 증권신고서 형식 상세(valuation_ipodoc.js). ipS, ipGroups, ipScSort, ipScName, ipCoName, ipDoc, ipCalc, ipInput은 그쪽이 부르니 이름과 인자를 바꾸지 않음
    const xb = e.target.closest('[data-ip-xlsx]'); if (xb) { xoRun(xb, ipXlsx); return; }
    if (e.target.closest('[data-ip-reset]')) { delete ipS.ov[ipS.id]; ipDraw(host); return; }
    if (e.target.closest('[data-ip-fold]')) { ipS.fold = !e.target.closest('details').open; ipSave(); }
  });
  host.addEventListener('change', (e) => {
    const t = e.target, o = (ipS.ov[ipS.id] ||= {});
    if (t.matches('[data-ip-co]')) { const g = ipGroups().find((x) => x.key === t.value); if (g) { const xs = ipScSort(g.items); ipS.id = (xs.find((x) => ipScName(x) === '기준') || xs[0]).id; ipS.hl = null; ipDraw(host); } return; }
    if (t.matches('[data-ip-peer]')) { const pu = { ...(o.pu || {}), [t.dataset.ipPeer]: t.checked }, ps = ipInput(ipS.docs[ipS.id]).peers || []; if (!ps.some((p, i) => (i in pu ? pu[i] : p.use ?? true) && typeof p.mult === 'number')) { toast('비교회사가 한 곳은 있어야 합니다.'); ipDraw(host); return; } o.pu = pu; ipDraw(host); return; }
    if (t.matches('[data-ip-ov]')) {
      const k = t.dataset.ipOv, v = vaNumIn(t.value, '%');
      if (v == null || v < 0 || v >= (k === 'hc' ? 1000 : 100)) { toast('숫자로 넣어 주세요. 예: 35%'); ipDraw(host); return; }
      o[k] = v / 100; ipDraw(host);
    }
  });
  host.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('[data-ip-ov]')) e.target.blur(); });
}
async function renderIpoVal(host) { // valuation.js vaIpo가 새 칸(vaFresh)을 넘김
  ipBind(host);
  host.innerHTML = '<div class="card"><div class="empty">불러오는 중…</div></div>';
  await ipLoad();
  ipDraw(host);
  Promise.all([ipLoadAfter(), typeof pxLoadSets === 'function' ? pxLoadSets() : null]).then(() => { if (host.isConnected) ipDraw(host); }); // 상장 후 주가와 주가 추이 Peer 목록은 늦게 와도 됨
  const el = $('#va-upd'), u = new Date(ipS.idx?.generated || NaN);
  if (el && !isNaN(u)) el.textContent = `${u.getMonth() + 1}/${u.getDate()} ${pad(u.getHours())}:${pad(u.getMinutes())} 업데이트`;
}
