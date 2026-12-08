/* 가치평가 › 평가 결과 › 상장 밸류(#valuation/ipo, 2026-12-07). 증권신고서 '공모가격에 대한 의견' 주관사 방식으로 상장 밸류를 추정한 결과.
   데이터: OneDrive data/ipoval/index.json {generated, items:[{id, name, track, method, base_date, scenario, file}]}과 항목마다 data/ipoval/<id의 /를 __로>.json {case, result}.
   만드는 곳: 05. 딜소싱\_자동화\가치평가\ipoval(run.py로 사례 계산, publish.py로 올림). 폴더째 대표님 두 분 읽기 공유(graph.js CFG.shared.folders).
   계산: 처음 값은 파이썬 result.json 그대로, 바꿔 보기(할인율, 피어 사용, 현가 할인율, haircut)는 valuation_ipo_engine.js(IPOV.value, calc.py와 같은 식)로 다시 계산.
   기본값은 그 사례 result.json에서 다시 꺼냄(IPOV.dfltFromResult). 대조: ipoval\tests\js_parity.mjs.
   app.js 전역($, esc, ico, toast, viewGet, viewSet), graph.js STORE, valuation.js vaSec·vaNum·vaWon·vaNumIn·vaFocKey·vaFocBack을 쓴다. */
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
function ipCalc(doc, o) {
  const py = doc.result;
  if (!ipDirty(o, doc) || typeof IPOV !== 'object') return { r: py, js: false };
  const inp = ipInput(doc), pu = ipPu(doc, o);
  if (pu.length) { for (const [i, v] of pu) inp.peers[i].use = v; inp.peer_mult = null; } // 피어를 바꾸면 신고서 적용 배수 대신 산술평균
  inp.discount = { ...(inp.discount || {}) }; inp.band = { ...(inp.band || {}) };
  if (o.dlo != null) { inp.discount.lo = o.dlo; inp.band.lo = null; }
  if (o.dhi != null) { inp.discount.hi = o.dhi; inp.band.hi = null; }
  if (o.pv != null && inp.metric) inp.metric.pv_rate = o.pv;
  if (o.hc != null) inp.haircut = o.hc;
  try { return { r: IPOV.value(inp, IPOV.dfltFromResult(py)), js: true }; } catch (e) { return { r: py, js: false, err: e.message }; }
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
function ipResult(r, js) {
  const hc = r.ref?.haircut, mc = r.mcap;
  const kv = [['주당 평가가액', vaWon(r.per_share_value)], ['밴드', ipBand(r.band)], ['할인율', `${ipPct(r.disc.lo)}～${ipPct(r.disc.hi)}`], ['공모 시가총액', `${ipEok(mc.lo.post_basic)}～${ipEok(mc.hi.post_basic)}`]];
  let rows = '';
  if (hc?.band) { // 추정 이익이거나 실적이 당사 추정(metric.is_estimate)일 때만 엔진이 냄
    const post = r.shares_post_basic;
    rows = ipTbl(['구분', '주당 평가가액', '밴드', '공모 시가총액'], [
      ipTr([r.metric?.kind === 'forecast' ? '회사 계획' : '기준', vaWon(r.per_share_value), ipBand(r.band), `${ipEok(mc.lo.post_basic)}～${ipEok(mc.hi.post_basic)}`]),
      ipTr([`보수(haircut ${ipPct(hc.haircut, 0)})`, vaWon(hc.per_share_value), ipBand(hc.band), `${ipEok(hc.band.lo * post)}～${ipEok(hc.band.hi * post)}`]),
    ], 'ivl-res');
  }
  const kvs = rows ? kv.filter((_, i) => i === 0 || i === 2) : kv; // 기준과 보수 표가 있으면 밴드와 시가총액은 표에만
  return vaSec('상장 밸류', js ? '<span class="meta">바꾼 값으로 다시 계산</span>' : '', `<dl class="va-kv ivl-kv">${kvs.map(([k, v], i) => `<div${i === 0 ? ' class="k"' : ''}><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>${rows}`);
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
    + ipPeers(r) + ipMetric(r) + ipShares(r) + ipSteps(r) + ipBandT(r) + ipRef(doc, r);
  vaFocBack(host, f);
  ipSave();
}
function ipBind(host) {
  host.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ip-id]'); if (b) { ipS.id = b.dataset.ipId; ipDraw(host); return; }
    if (e.target.closest('[data-ip-reset]')) { delete ipS.ov[ipS.id]; ipDraw(host); return; }
    if (e.target.closest('[data-ip-fold]')) { ipS.fold = !e.target.closest('details').open; ipSave(); }
  });
  host.addEventListener('change', (e) => {
    const t = e.target, o = (ipS.ov[ipS.id] ||= {});
    if (t.matches('[data-ip-co]')) { const g = ipGroups().find((x) => x.key === t.value); if (g) { const xs = ipScSort(g.items); ipS.id = (xs.find((x) => ipScName(x) === '기준') || xs[0]).id; ipDraw(host); } return; }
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
  const el = $('#va-upd'), u = new Date(ipS.idx?.generated || NaN);
  if (el && !isNaN(u)) el.textContent = `${u.getMonth() + 1}/${u.getDate()} ${pad(u.getHours())}:${pad(u.getMinutes())} 업데이트`;
}
