/* 투자업무 › 가치평가 › 상대가치평가 › 주가 추이(#valuation/rel/px, 2026-12-03 사용자 「peer를 우리가 선택했다고 하면 '컨트로맥스' sheet에 있는 것들이 만들어지면」).
   타깃마다 Peer 목록 하나(data/peer_sets.json, 세 분 편집 공유)를 두고 두 가지로 본다.
   상장 후 90일: 공모 지표와 공모가 대비 수익률 표, 거래일차로 맞춘 겹침 선, 종목별 일별 종가. 2021년 이후 공모를 거친 상장사만, 그 밖은 「대상 아님」 줄.
   최근 주가: 1개월～1년 시작일 대비 겹침 선과 코스닥, 코스피, 기간별 수익률, 52주 고저 안 위치.
   정의는 06. 투자 심사·실행\가치평가 로직 노트.md 25장(엑셀 「IPO 출처·작성기준」과 같음). 시세 파일은 00. 대시보드\market\peer_px.py 가 평일 18:40 공모주 통계 끝에 만든다.
   peer_sets.json: [{id, name, code(상장 회사나 평가한 회사면 종목코드), biz 타깃 사업, mix 유사기업 구성, peers: [{code, name, memo 유사성, biz 주요 사업}], by, at}]
   평가 사례가 있는 회사는 그 사례의 국내 상장 비교기업이, 없는 상장사는 Peer 비교에서 고른 목록(vaS.qp)이 처음 값이고, 고치면 그때 저장된다. vaS.qp 와 저장 목록은 늘 같게 맞춘다(Peer 비교와 한 목록).
   valuation.js 전역(vaS, vaSave, vaSeg, vaNum, vaSec, vaCode, vaCaseOf, vaSug, vaDraw, vaShow), market.js mkChart, mkChartHover 를 쓴다. */
const PX_SETS = 'peer_sets', PX_IPO = 'data/peer_ipo.json';
const PX_COL = ['#1442BE', '#FA5D32', '#25A37E', '#842373', '#9C72DE', '#385F04']; // 여섯 색 모두 서로 구분됨(색각 이상 포함, 흰 바탕 대비 3:1 이상). 일곱째부터는 같은 색 점선
const PX_POS = { above: '상단 초과', top: '상단', in: '밴드 안', bottom: '하단', below: '하단 미만' };
const PX_PER = [['1m', '1개월', 1], ['3m', '3개월', 3], ['6m', '6개월', 6], ['1y', '1년', 12]];
const PX_NP = '미도래';
vaS.px = { tid: null, v: {}, per: '3m', ...(vaS.px || {}) };
const pxS = { sets: [], ver: null, at: 0, err: '', loading: null, ops: [], saving: Promise.resolve(), ipo: null, ipoAt: 0, ipoErr: '', ipoLoading: null, sh: {}, q: '', form: null, col: {}, hl: null };

/* ---------- 읽기 ---------- */
const pxClean = (a) => (Array.isArray(a) ? a : []).filter((s) => s && typeof s === 'object' && s.id && s.name).map((s) => ({ ...s, peers: (Array.isArray(s.peers) ? s.peers : []).filter((p) => p?.code) }));
const pxQp = () => { for (const s of pxS.sets) if (s.code) vaS.qp[s.code] = s.peers.map((p) => p.code); }; // Peer 비교, PER 시장 위치 표, PER 회귀가 쓰는 목록을 저장 목록과 같게
async function pxReadSets() { const r = await STORE.readJSON(PX_SETS); pxS.ver = r.version; pxS.sets = pxApply(pxClean(r.items)); pxS.at = Date.now(); pxS.err = ''; pxQp(); }
function pxLoadSets() {
  if (pxS.at && Date.now() - pxS.at < VA_TTL) return Promise.resolve();
  pxS.loading ||= pxS.saving.then(pxReadSets).catch((e) => { pxS.err = e instanceof SyntaxError ? 'Peer 목록 파일을 읽지 못했습니다.' : e.message; }).finally(() => { pxS.loading = null; });
  return pxS.loading;
}
function pxLoadIpo() { // 새로 받을 게 없으면 null
  if (pxS.ipoAt && Date.now() - pxS.ipoAt < VA_TTL) return null;
  pxS.ipoLoading ||= STORE.readText(PX_IPO)
    .then((r) => { const d = r.text ? JSON.parse(r.text) : null; if (d) pxPrep(d); pxS.ipo = d; pxS.sh = {}; pxS.ipoErr = d ? '' : '주가 파일이 아직 없습니다.'; })
    .catch((e) => { pxS.ipoErr = e instanceof SyntaxError ? '주가 파일을 읽지 못했습니다.' : e.message; })
    .finally(() => { pxS.ipoAt = Date.now(); pxS.ipoLoading = null; });
  return pxS.ipoLoading;
}
const pxShard = (c) => [...c].reduce((a, ch, i) => a + ch.charCodeAt(0) * (i + 1), 0) % (pxS.ipo?.shards || 32); // peer_px.py shard()와 같은 식
function pxNeed(codes) { // 최근 1년 시세 조각 가운데 아직 없는 것만 받음. 다 있으면 null
  const ks = [...new Set(codes.map(pxShard))].filter((k) => !pxS.sh[k]?.ok); if (!ks.length) return null;
  return Promise.all(ks.map((k) => {
    if (!pxS.sh[k]) {
      const o = pxS.sh[k] = { by: {}, dates: [], ok: false, err: '' };
      o.p = STORE.readText(`data/peer_px/${String(k).padStart(2, '0')}.json`).then((r) => { const d = r.text ? JSON.parse(r.text) : {}; o.by = d.by || {}; o.dates = d.dates || []; }).catch((e) => { o.err = e.message; }).finally(() => { o.ok = true; });
    }
    return pxS.sh[k].p;
  }));
}
const pxRow = (c) => pxS.sh[pxShard(c)]?.by[c] || null;

/* ---------- 계산: 상장 후 90일 (엑셀 「IPO 출처·작성기준」) ---------- */
const pxIso = (d8) => `${d8.slice(0, 4)}-${d8.slice(4, 6)}-${d8.slice(6)}`, pxT = (iso) => Date.parse(`${iso}T00:00:00Z`);
const pxAdd = (iso, n) => new Date(pxT(iso) + n * 86400000).toISOString().slice(0, 10);
function pxCalc(x, d) { // x: peer_ipo 한 종목. 수익률은 모두 확정공모가 대비(0.1 = 10%)
  const r = {}, of = x.offer, ix = x.mk === 'KOSPI' ? d.kospi : d.kosdaq, n = x.c.length;
  const at = (iso) => { let v = null; for (let k = 0; k < n && pxIso(d.dates[x.i + k]) <= iso; k++) if (x.c[k] != null) v = x.c[k]; return v; };
  r.open = x.open ? x.open / of - 1 : null;
  r.d1 = x.c[0] / of - 1;
  for (const N of [30, 60, 90]) { const t = pxAdd(x.listed, N); r[`d${N}`] = t > d.asof ? PX_NP : at(t) / of - 1; } // 그 날짜가 아직 안 지났으면 미도래(평균에서 뺌)
  const cs = x.c.filter((v) => v != null); let k = n - 1; while (k > 0 && x.c[k] == null) k--;
  r.max = Math.max(...cs) / of - 1; r.min = Math.min(...cs) / of - 1; r.now = x.c[k] / of - 1; r.days = cs.length;
  const a = ix[x.i - 1], b = ix[x.i + k]; r.ix = a && b ? b / a - 1 : null; r.ex = r.ix == null ? null : r.now - r.ix; // 지수는 상장 전일 종가부터
  return r;
}
function pxPrep(d) { d.by = {}; for (const x of d.items) { x.r = pxCalc(x, d); d.by[x.code] = x; } } // 이전상장으로 두 번 나오면 나중 것
const pxNums = (xs) => xs.filter((v) => typeof v === 'number' && Number.isFinite(v));
const pxAvg = (xs) => { const v = pxNums(xs); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
const pxMed = (xs) => { const v = pxNums(xs); return v.length ? vaQuant(v, 0.5) : null; };
const pxWin = (xs) => { const v = pxNums(xs); return v.length ? v.filter((y) => y > 0).length / v.length : null; };
function pxYear(d) { // 비교 줄에 쓸 해의 상장사: 기준일의 해, 10곳이 안 되면 전해. 스팩, 재상장, 리츠, 코스닥에서 유가증권으로 옮긴 곳은 빼고 공모를 거친 코넥스 이전상장은 넣음(엑셀과 같음)
  const of = (y) => d.items.filter((x) => x.listed.startsWith(`${y}-`) && !x.reit && !(x.tr || '').includes('유가증권')), y = +d.asof.slice(0, 4), a = of(y);
  return a.length >= 10 ? { y, a } : { y: y - 1, a: of(y - 1) };
}

/* ---------- 타깃과 Peer 목록 ---------- */
function pxBase(code) { // 저장된 목록이 없는 회사의 처음 값
  const c = vaCaseOf(code), v = vaV3Of(code)[0], rows = v?.input?.notes_in?.rel_unlisted?.peers?.rows, nm = vaRow(code)?.name || code;
  const ps = c ? c.peers.filter((p) => p.kind === '국내' && p.include !== false && p.code).map((p) => ({ code: p.code, name: p.name, memo: p.similarity?.['산업'] || '' }))
    : rows ? rows.filter((p) => p.code).map((p) => ({ code: p.code, name: p.name, memo: '' }))
      : (vaS.qp[code] || []).map((k) => ({ code: k, name: vaS.mk?.by[k]?.name || k, memo: '' }));
  return { id: code, code, name: nm, biz: '', mix: '', peers: ps };
}
function pxSet() { // 지금 보는 타깃: 회사를 골랐으면 그 회사, 아니면 마지막에 본 타깃
  const code = vaCode();
  if (code) return pxS.sets.find((s) => s.code === code) || pxBase(code);
  return pxS.sets.find((s) => s.id === vaS.px.tid) || pxS.sets.find((s) => !s.code) || null;
}
function pxGo(id) {
  const code = pxS.sets.find((x) => x.id === id)?.code || (pxS.sets.some((x) => x.id === id) ? null : id);
  if (code && (vaS.mk?.by[code] || vaHasEval(code))) vaS.code = code; else { vaS.code = null; vaS.px.tid = id; }
  vaS.tab = 'px'; vaS.q = ''; pxS.q = ''; pxS.form = null; pxS.hl = null;
  if (vaS.vt !== 'rel') { vaSave(); location.hash = '#valuation/rel'; return; }
  vaShow();
}
/* 저장: 화면에 먼저 반영하고 차례로 씀. 그사이 다른 분이 고쳤으면(409) 최신 목록을 다시 읽어 아직 안 쓴 고침을 얹어 다시 씀 */
function pxApply(sets, ops = pxS.ops) {
  let a = sets.map((s) => ({ ...s, peers: s.peers.map((p) => ({ ...p })) }));
  for (const o of ops) {
    let s = a.find((x) => x.id === o.id);
    if (!s) { if (!o.base) continue; s = JSON.parse(JSON.stringify(o.base)); a.push(s); }
    if (o.fn(s) === false) a = a.filter((x) => x !== s); else Object.assign(s, { by: o.by, at: o.at });
  }
  return a;
}
function pxMut(id, fn, { base, msg } = {}) {
  const op = { id, fn, base, by: typeof rqWho === 'function' ? rqWho() : '', at: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) };
  pxS.sets = pxApply(pxS.sets, [op]); pxS.ops.push(op); pxQp(); vaSave();
  pxS.saving = pxS.saving.then(async () => {
    for (let i = 0; pxS.ops.length; i++) {
      const n = [...pxS.ops];
      try { pxS.ver = await STORE.writeJSON(PX_SETS, pxS.sets, pxS.ver); pxS.ops = pxS.ops.filter((o) => !n.includes(o)); if (i) vaDraw(); }
      catch (e) {
        if (e.status === 409 && i < 4) { try { await pxReadSets(); continue; } catch { /* 아래에서 알림 */ } }
        pxS.ops = []; await pxReadSets().catch(() => { pxS.at = 0; });
        toast(`Peer 목록을 저장하지 못했습니다. ${e.message}`); vaDraw(); return;
      }
    }
    if (msg) toast(msg);
  });
  return pxS.saving;
}
function pxFromQp(code) { // Peer 비교에서 넣고 뺀 것을 저장 목록에
  const want = [...(vaS.qp[code] || [])], b = pxS.sets.find((s) => s.code === code) || { ...pxBase(code), peers: [] };
  pxMut(b.id, (s) => { s.peers = [...s.peers.filter((p) => want.includes(p.code)), ...want.filter((k) => !s.peers.some((p) => p.code === k)).map((k) => ({ code: k, name: vaS.mk?.by[k]?.name || k, memo: '' }))]; }, { base: b });
}
function pxColOf(s, code) { // Peer를 빼도 남은 회사 색은 그대로
  const m = (pxS.col[s.id] ||= {});
  if (m[code] == null) { const used = new Set(s.peers.map((p) => m[p.code]).filter((v) => v != null)); let i = 0; while (used.has(i)) i++; m[code] = i; }
  return { color: PX_COL[m[code] % 6], dash: m[code] >= 6 ? '6 3' : '' };
}

/* ---------- 그리기 ---------- */
const pxP = (v, d = 1) => (v === PX_NP ? `<span class="mk-dim">${PX_NP}</span>` : v == null ? '-' : vaUp(v, d));
const pxPn = (v, d = 1) => (v == null ? '-' : `${vaNum(v * 100, d)}%`);
const pxYl = (v) => `${v > 0 ? '+' : ''}${vaNum(v, Math.abs(v) >= 100 || Number.isInteger(v) ? 0 : 1)}%`;
const pxName = (p) => `<td class="st"><b>${esc(p.name)}</b><small>${esc(p.code)}</small></td>`;
function pxTicks(ts) { // 날짜 눈금: 처음, 끝과 사이 둘
  const n = ts.length, k = Math.min(4, n); if (n < 2) return [];
  return Array.from({ length: k }, (_, i) => { const t = ts[Math.round((i * (n - 1)) / (k - 1))], D = new Date(t); return { t, l: `${D.getUTCMonth() + 1}/${D.getUTCDate()}` }; });
}
const pxLegend = (L) => `<div class="mk-legend px-leg">${L.map((x, i) => `<button type="button" data-px-hl="${i}" aria-pressed="false"><svg width="18" height="8" aria-hidden="true"><line x1="0" x2="18" y1="4" y2="4" stroke="${x.color}" stroke-width="3" stroke-dasharray="${x.dash || ''}"/></svg>${esc(x.name)} <span>${x.val}</span></button>`).join('')}</div>`;

function pxTargetCard(s) {
  const own = new Set(pxS.sets.map((x) => x.code).filter(Boolean)), code = vaCode();
  const co = vaDone().filter((o) => !own.has(o.code)); if (code && !own.has(code) && !co.some((o) => o.code === code)) co.unshift({ code, name: vaRow(code)?.name || code });
  const opt = (v, n) => `<option value="${esc(v)}" ${s && s.id === v ? 'selected' : ''}>${esc(n)}</option>`;
  const sel = `<select class="va-case px-sel" data-px-tid aria-label="타깃">${co.length ? `<optgroup label="회사">${co.map((o) => opt(o.code, o.name)).join('')}</optgroup>` : ''}${pxS.sets.length ? `<optgroup label="저장한 타깃">${pxS.sets.map((x) => opt(x.id, x.name)).join('')}</optgroup>` : ''}</select>`;
  const saved = s && pxS.sets.some((x) => x.id === s.id), f = pxS.form, inp = (k, l, max, v, req = '') => `<label><span>${l}</span><input name="${k}" maxlength="${max}" ${req} value="${esc(v || '')}" autocomplete="off"></label>`, ed = f === 'edit' ? s : {};
  const form = f ? `<form class="px-form" data-px-form>${ed.code ? '' : inp('name', '타깃 이름', 40, ed.name, 'required')}${inp('biz', '타깃 사업', 200, ed.biz)}${inp('mix', '유사기업 구성', 400, ed.mix)}<div><button type="submit" class="btn sm">저장</button><button type="button" class="btn ghost sm" data-px-cancel>취소</button>${f === 'edit' && saved ? '<button type="button" class="btn ghost sm px-del" data-px-del>삭제</button>' : ''}</div></form>` : '';
  const kv = s && !f ? [['타깃 사업', s.biz], ['유사기업 구성', s.mix]].filter(([, v]) => v).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('') : '';
  const u = code && vaS.mk?.by[code], same = s && u?.industry && vaS.mk.list.some((y) => y.industry === u.industry && y.code !== u.code && !s.peers.some((p) => p.code === y.code));
  const rows = (s?.peers || []).map((p) => {
    const x = pxS.ipo?.by[p.code], w = pxRow(p.code), biz = p.biz || x?.biz || w?.b || '';
    return `<tr>${pxName(p)}<td>${esc(x?.listed || w?.l || '-')}</td><td class="wrap">${esc(biz) || '-'}</td><td class="wrap px-memo"><textarea rows="1" data-px-memo="${esc(p.code)}" maxlength="200" aria-label="${esc(p.name)} 유사성" placeholder="비교 근거">${esc(p.memo || '')}</textarea></td><td class="px-xc"><button type="button" class="va-x" data-px-rm="${esc(p.code)}" aria-label="${esc(p.name)} 빼기">×</button></td></tr>`;
  }).join('');
  const body = !s ? (f ? '' : '<div class="empty">타깃을 추가해 주세요.</div>') : `<div class="va-mctl"><div class="va-srch"><input type="search" data-px-q value="${esc(pxS.q)}" placeholder="Peer 추가" aria-label="Peer 검색" autocomplete="off"><div class="va-sug" id="px-sug">${pxS.q ? vaSug(pxS.q, 'data-px-add') : ''}</div></div>${same ? '<button class="btn ghost sm" type="button" data-px-ind>같은 업종 시가총액 상위 5곳 넣기</button>' : ''}</div>
    ${rows ? `<div class="mk-scroll"><table class="mk-tbl px-peers"><thead><tr><th class="st">회사</th><th class="px-dt">상장일</th><th>주요 사업</th><th>유사성</th><th class="px-xc" aria-label="빼기"></th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="empty">Peer를 넣어 주세요.</div>'}`;
  return vaSec('타깃과 Peer', `<span class="px-right">${sel}${s && !f ? '<button type="button" class="btn ghost sm" data-px-edit>고치기</button>' : ''}${f ? '' : '<button type="button" class="btn ghost sm" data-px-new>타깃 추가</button>'}</span>`, `${form}${kv ? `<dl class="px-kv">${kv}</dl>` : ''}${body}`, 'px-tg');
}

function px90(s, d) { // 상장 후 90일(엑셀 타깃 시트 ①②③)
  const all = s.peers.map((p) => ({ p, x: d.by[p.code] })), on = all.filter((o) => o.x), px = on.map((o) => o.x), Y = pxYear(d);
  const g = (x, k) => (k in x.r ? x.r[k] : x[k]), col = (xs, k) => xs.map((x) => g(x, k));
  const nd = (o, n) => `<tr class="off">${pxName(o.p)}<td colspan="${n}">대상 아님</td></tr>`;
  const sl = (lab, sm) => `<td class="st"><b>${lab}</b>${sm ? `<small>${sm}</small>` : ''}</td>`, yn = `${Y.a.length}곳`;
  // 공모 지표
  const X2 = (v) => vaNum(v, 2), A = [['offer', '확정공모가(원)', (v) => vaNum(v)], ['pos', '밴드 위치', (v) => PX_POS[v] || '-'], ['amt', '공모금액(억원)', (v) => vaNum(v, 1)], ['comp', '기관 경쟁률', X2], ['lock', '의무확약 비율', (v) => (v == null ? '-' : `${X2(v)}%`)], ['sub', '일반청약 경쟁률', X2]];
  const stA = (lab, xs, fn, sm) => `<tr class="va-stat">${sl(lab, sm)}<td></td>${A.map(([k, , fm]) => `<td>${k === 'offer' || k === 'pos' ? '' : fm(fn(col(xs, k)))}</td>`).join('')}</tr>`;
  const tA = `<div class="mk-scroll"><table class="mk-tbl va-mt px-a"><thead><tr><th class="st">회사</th><th>상장일</th>${A.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>${all.map((o) => (o.x ? `<tr>${pxName(o.p)}<td>${esc(o.x.listed)}</td>${A.map(([k, , fm]) => `<td${k === 'pos' && o.x.lo ? ` title="희망밴드 ${vaNum(o.x.lo)}～${vaNum(o.x.hi)}원"` : ''}>${fm(o.x[k])}</td>`).join('')}</tr>` : nd(o, 7))).join('')}
    ${px.length ? stA('유사기업 평균', px, pxAvg) + stA('유사기업 중앙값', px, pxMed) : ''}${stA(`${Y.y} 전체 평균`, Y.a, pxAvg, yn)}${stA(`${Y.y} 전체 중앙값`, Y.a, pxMed, yn)}</tbody></table></div>`;
  // 상장 후 성과
  const ki = px.some((x) => x.mk === 'KOSPI') ? '지수' : '코스닥';
  const B = [['open', '시초가'], ['d1', '첫날'], ['d30', 'D+30'], ['d60', 'D+60'], ['d90', 'D+90'], ['max', '90일 최고'], ['min', '90일 최저'], ['now', '최근'], ['days', '관측 거래일'], ['ix', `${ki} 동기간`], ['ex', `${ki} 대비 초과`]];
  const cell = (k, v) => (k === 'days' ? vaNum(v) : k === 'ex' ? (v == null ? '-' : `<span class="${v > 0 ? 'up' : v < 0 ? 'dn' : ''}">${v > 0 ? '+' : ''}${vaNum(v * 100, 1)}%p</span>`) : pxP(v));
  const stB = (lab, xs, fn, sm, plain) => `<tr class="va-stat">${sl(lab, sm)}${B.map(([k]) => {
    if (k === 'days') return '<td></td>';
    const c = col(xs, k), v = fn(c), n = pxNums(c).length;
    return `<td${n && n < xs.length ? ` title="${n}곳 기준"` : ''}>${v == null ? pxP(PX_NP) : plain ? pxPn(v, 0) : cell(k, v)}</td>`;
  }).join('')}</tr>`;
  const tB = `<div class="mk-scroll"><table class="mk-tbl va-mt px-b"><thead><tr><th class="st">회사</th>${B.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>${all.map((o) => (o.x ? `<tr>${pxName(o.p)}${B.map(([k]) => `<td${k === 'ix' ? ` title="${o.x.mk === 'KOSPI' ? '코스피' : '코스닥'}"` : ''}>${cell(k, o.x.r[k])}</td>`).join('')}</tr>` : nd(o, 11))).join('')}
    ${px.length ? stB('유사기업 평균', px, pxAvg) + stB('유사기업 중앙값', px, pxMed) + stB('공모가 상회 비율', px, pxWin, '', true) : ''}${stB(`${Y.y} 전체 평균`, Y.a, pxAvg, yn)}${stB(`${Y.y} 전체 중앙값`, Y.a, pxMed, yn)}${stB(`${Y.y} 전체 상회 비율`, Y.a, pxWin, yn, true)}</tbody></table></div>`;
  const day = `<span class="meta">${esc(d.asof)} 종가</span>`, top = vaSec('공모 지표', day, tA) + vaSec('상장 후 성과', `<span class="meta">확정공모가 대비, ${esc(d.asof)} 종가</span>`, tB);
  if (!on.length) return top;
  const L = on.map(({ p, x }) => ({ name: p.name, ...pxColOf(s, p.code), freq: 'D', val: pxP(x.r.now), data: x.c.map((v, k) => ({ t: k + 1, v: v == null ? null : (v / x.offer - 1) * 100 })).filter((q) => q.v != null) }));
  const mx = Math.max(...L.map((l) => l.data[l.data.length - 1].t)), st = mx <= 12 ? 2 : mx <= 30 ? 5 : 10, tk = [{ t: 1, l: '1' }]; for (let t = st; t <= mx; t += st) if (t > 1) tk.push({ t, l: String(t) });
  const c2 = mkChart(L, { h: 320, fmt: pxYl, title: '공모가 대비 수익률', ticks: tk, xfmt: (t) => `${Math.round(t)}거래일차`, near: 0.6, ref: 0 });
  const c3 = on.map(({ p, x }) => {
    const data = x.c.map((v, k) => ({ t: pxT(pxIso(d.dates[x.i + k])), v })).filter((q) => q.v != null);
    return `<div class="mk-card"><div class="mk-card-h"><div><b>${esc(p.name)}</b><p class="px-of">공모가 ${vaNum(x.offer)}원</p></div><div class="px-c3v"><b>${vaNum(data[data.length - 1].v)}원</b>${pxP(x.r.now)}</div></div>${mkChart([{ name: '종가', color: pxColOf(s, p.code).color, freq: 'D', data }], { h: 150, fmt: (v) => vaNum(v), title: `${p.name} 일별 종가`, ticks: pxTicks(data.map((q) => q.t)), ref: x.offer })}</div>`;
  }).join('');
  return top + vaSec('공모가 대비 수익률', '<span class="meta">공모가 = 0%, 상장일 = 1거래일차</span>', c2 + pxLegend(L), 'px-ch') + vaSec('일별 종가', '<span class="meta">상장 후 90일, 원</span>', `<div class="mk-grid2 px-g3">${c3}</div>`);
}

function pxBack(iso, m) { // m개월 전 같은 날(없으면 그 달 말일)
  const D = new Date(pxT(iso)), y = D.getUTCFullYear(), mo = D.getUTCMonth() - m, last = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, mo, Math.min(D.getUTCDate(), last))).toISOString().slice(0, 10);
}
function pxNow(s, d) { // 최근 주가
  const me = s.code && vaS.mk?.by[s.code] ? { p: { code: s.code, name: s.name }, me: true } : null;
  const rows = [...(me ? [me] : []), ...s.peers.map((p) => ({ p }))].map((o) => ({ ...o, w: pxRow(o.p.code) })), any = rows.find((o) => o.w);
  if (!any) return vaSec('최근 주가', '', `<div class="empty">${esc(Object.values(pxS.sh).find((x) => x.err)?.err || '시세가 없습니다.')}</div>`);
  const dates = pxS.sh[pxShard(any.p.code)].dates.map(pxIso), N = dates.length - 1, asof = dates[N], at8 = Object.fromEntries(d.dates.map((x, i) => [pxIso(x), i]));
  const val = (a, i) => { for (let k = i; k >= 0; k--) if (a[k] != null) return a[k]; return null; };
  const start = (m) => { const t = pxBack(asof, m); let i = -1; while (dates[i + 1] <= t) i++; return i; }; // 시작일 = 그 날짜나 그 전 마지막 거래일
  const ret = (a, m) => { const x = val(a, start(m)), y = val(a, N); return x && y ? y / x - 1 : null; };
  const S = rows.map((o) => ({ ...o, a: o.w ? dates.map((_, i) => (i >= o.w.i ? o.w.c[i - o.w.i] : null)) : null }));
  const K = [['코스닥', 'kosdaq', '7 4'], ['코스피', 'kospi', '2 4']].map(([name, k, dash]) => ({ name, dash, a: dates.map((x) => d[k][at8[x]] ?? null) }));
  const [pk, plab, pm] = PX_PER.find((x) => x[0] === vaS.px.per) || PX_PER[1], i0 = start(pm);
  const line = (a) => { const b = val(a, i0); return b ? a.slice(i0).map((v, k) => ({ t: pxT(dates[i0 + k]), v: v == null ? null : (v / b - 1) * 100 })).filter((q) => q.v != null) : []; };
  const old = '<span class="mk-dim">상장 전</span>', L = [...S.filter((o) => o.a).map((o) => ({ name: o.p.name, ...(o.me ? { color: '#111827', w: 2.6 } : pxColOf(s, o.p.code)), freq: 'D', data: line(o.a), v: ret(o.a, pm) })), ...K.map((o) => ({ name: o.name, color: '#6B7280', dash: o.dash, freq: 'D', data: line(o.a), v: ret(o.a, pm) }))].map((o) => ({ ...o, val: o.v == null ? old : pxP(o.v) }));
  const on = L.filter((l) => l.data.length), ch = mkChart(on, { h: 320, fmt: pxYl, title: `${plab} 수익률`, ref: 0, ...(pm <= 3 ? { ticks: pxTicks(dates.slice(i0).map(pxT)) } : {}) });
  const pos = (o) => { const c = val(o.a, N), { h52: h, l52: l } = o.w; return { c, r: h > l ? (c - l) / (h - l) : null, hi: c / h - 1, lo: c / l - 1 }; };
  const bar = (r) => (r == null ? '-' : `<span class="px-pos"><i style="left:${Math.min(100, Math.max(0, r * 100)).toFixed(1)}%"></i></span><small>${vaNum(r * 100)}%</small>`);
  const tr = (o) => {
    if (!o.a) return `<tr class="off">${pxName(o.p)}<td colspan="8">시세 없음</td></tr>`;
    const q = pos(o);
    return `<tr class="${o.me ? 'va-tgt' : ''}">${pxName(o.p)}<td>${vaNum(q.c)}</td>${PX_PER.map(([, , m]) => { const v = ret(o.a, m); return `<td>${v == null ? old : pxP(v)}</td>`; }).join('')}<td>${vaNum(o.w.h52)}<small>${pxP(q.hi)}</small></td><td>${vaNum(o.w.l52)}<small>${pxP(q.lo)}</small></td><td>${bar(q.r)}</td></tr>`;
  };
  const ps = S.filter((o) => o.a && !o.me), st = (lab, fn) => `<tr class="va-stat"><td class="st"><b>${lab}</b></td><td></td>${PX_PER.map(([, , m]) => `<td>${pxP(fn(ps.map((o) => ret(o.a, m))))}</td>`).join('')}<td>${pxP(fn(ps.map((o) => pos(o).hi)))}</td><td>${pxP(fn(ps.map((o) => pos(o).lo)))}</td><td>${bar(fn(ps.map((o) => pos(o).r)))}</td></tr>`;
  const kr = (o) => `<tr class="mk-bm"><td class="st"><b>${o.name}</b></td><td>${vaNum(val(o.a, N), 2)}</td>${PX_PER.map(([, , m]) => `<td>${pxP(ret(o.a, m))}</td>`).join('')}<td></td><td></td><td></td></tr>`;
  return vaSec('수익률 비교', `<span class="px-right"><span class="meta">${esc(dates[i0])}～${esc(asof)}</span>${vaSeg('pxper', PX_PER.map(([k, l]) => [k, l]), pk)}</span>`, ch + pxLegend([...on, ...L.filter((l) => !l.data.length)]), 'px-ch')
    + vaSec('기간별 수익률과 52주 범위', `<span class="meta">${esc(asof)} 종가, 원</span>`, `<div class="mk-scroll"><table class="mk-tbl va-mt px-n"><thead><tr><th class="st">회사</th><th>종가</th>${PX_PER.map(([, l]) => `<th>${l}</th>`).join('')}<th>52주 최고</th><th>52주 최저</th><th>52주 안 위치</th></tr></thead><tbody>${S.map(tr).join('')}${ps.length ? st('Peer 평균', pxAvg) + st('Peer 중앙값', pxMed) : ''}${K.map(kr).join('')}</tbody></table></div>`);
}

const pxRecent = (s, d) => { const t = pxBack(d.asof, 24); return s.peers.filter((p) => (d.by[p.code]?.listed || '') >= t).length > s.peers.length / 2; }; // Peer 절반 넘게 최근 2년 안에 상장
function pxTab() {
  const host = $('#va-host'), later = (p) => p.then(() => { if (host?.isConnected && vaS.vt === 'rel' && vaS.tab === 'px') vaDraw(); });
  const w = pxLoadIpo(); if (w) later(w);
  if (!pxS.ipo && w) return '<div class="card"><div class="empty">불러오는 중…</div></div>';
  if (pxS.err && !pxS.at) return `<div class="card"><div class="empty">${esc(pxS.err)}</div></div>`;
  const s = pxSet(), d = pxS.ipo;
  if (!d) return `${pxTargetCard(s)}<div class="card"><div class="empty">${esc(pxS.ipoErr)}</div></div>`;
  if (!s?.peers.length) return pxTargetCard(s);
  const v = vaS.px.v[s.id] || (pxRecent(s, d) ? '90' : 'now');
  const need = pxNeed(v === 'now' ? [...s.peers.map((p) => p.code), ...(s.code && vaS.mk?.by[s.code] ? [s.code] : [])] : s.peers.map((p) => p.code).filter((c) => !d.by[c]));
  if (need) later(need);
  return `${pxTargetCard(s)}${vaTabs('pxv', [['90', '상장 후 90일'], ['now', '최근 주가']], v)}${v === '90' ? px90(s, d) : need ? '<div class="card"><div class="empty">불러오는 중…</div></div>' : pxNow(s, d)}`;
}
const pxTabs = (lab) => vaTabs('tab', [['sum', lab], ['px', '주가 추이']], vaS.tab === 'px' ? 'px' : 'sum'); // 평가 사례가 없는 회사, 비상장, 회사를 안 골랐을 때의 안쪽 탭
function pxAfter(host) { if (vaS.vt !== 'rel' || vaS.tab !== 'px' || !host.querySelector('.mk-chart')) return; mkChartHover(host); pxHl(host); }
function pxHl(host) { // 범례를 누르면 그 선만 진하게
  const ch = host.querySelector('.px-ch'); if (!ch) return;
  const dim = (l, i) => l.classList.toggle('dim', pxS.hl != null && pxS.hl !== i);
  ch.querySelectorAll('polyline').forEach(dim); ch.querySelectorAll('.mk-chart .dot').forEach(dim);
  ch.querySelectorAll('[data-px-hl]').forEach((b, i) => { b.classList.toggle('on', pxS.hl === i); b.setAttribute('aria-pressed', pxS.hl === i); });
}

function pxBind(host) {
  host.addEventListener('click', (e) => {
    const q = (a) => e.target.closest(`[${a}]`); let b;
    if ((b = q('data-px-add'))) {
      const k = b.dataset.pxAdd, t = pxSet(); pxS.q = '';
      if (t && k !== t.code && !t.peers.some((p) => p.code === k)) pxMut(t.id, (x) => { if (!x.peers.some((p) => p.code === k)) x.peers.push({ code: k, name: vaS.mk?.by[k]?.name || pxS.ipo?.by[k]?.name || k, memo: '' }); }, { base: t });
      vaDraw(); host.querySelector('[data-px-q]')?.focus({ preventScroll: true }); return;
    }
    if ((b = q('data-px-rm'))) {
      const k = b.dataset.pxRm, t = pxSet(), i = t.peers.findIndex((p) => p.code === k), old = t.peers[i]; if (!old) return;
      pxS.hl = null; pxMut(t.id, (x) => { x.peers = x.peers.filter((p) => p.code !== k); }, { base: t }); vaDraw();
      toast(`${old.name} 뺌`, { action: '되돌리기', onAction: () => { pxMut(t.id, (x) => { if (!x.peers.some((p) => p.code === k)) x.peers.splice(i, 0, { ...old }); }, { base: t }); vaDraw(); } }); return;
    }
    if (q('data-px-ind')) {
      const t = pxSet(), u = vaS.mk?.by[t.code]; if (!u) return;
      const add = vaS.mk.list.filter((y) => y.industry === u.industry && y.code !== u.code && !t.peers.some((p) => p.code === y.code)).sort((x, y) => (y.mcap || 0) - (x.mcap || 0)).slice(0, 5);
      pxMut(t.id, (x) => { add.forEach((y) => { if (!x.peers.some((p) => p.code === y.code)) x.peers.push({ code: y.code, name: y.name, memo: '' }); }); }, { base: t }); vaDraw(); return;
    }
    if (q('data-px-new') || q('data-px-edit')) { pxS.form = q('data-px-new') ? 'new' : 'edit'; vaDraw(); host.querySelector('[data-px-form] input')?.focus(); return; }
    if (q('data-px-cancel')) { pxS.form = null; vaDraw(); return; }
    if (q('data-px-del')) { const t = pxSet(); if (!confirm(`「${t.name}」 타깃과 Peer 목록을 삭제할까요?`)) return; pxS.form = null; pxMut(t.id, () => false, { msg: '삭제했습니다.' }); if (t.code) delete vaS.qp[t.code]; vaS.px.tid = null; vaShow(); return; }
    if ((b = q('data-px-hl'))) { const i = +b.dataset.pxHl; pxS.hl = pxS.hl === i ? null : i; pxHl(host); return; }
    if ((b = q('data-va-seg'))?.dataset.vaSeg === 'pxv') { vaS.px.v[pxSet().id] = b.dataset.v; pxS.hl = null; vaDraw(); } else if (b?.dataset.vaSeg === 'pxper') { vaS.px.per = b.dataset.v; vaDraw(); }
  });
  host.addEventListener('submit', (e) => {
    if (!e.target.matches('[data-px-form]')) return; e.preventDefault();
    const v = Object.fromEntries([...new FormData(e.target)].map(([k, x]) => [k, String(x).trim()])), t = pxSet(), edit = pxS.form === 'edit';
    if ('name' in v && !v.name) return;
    if (v.name && pxS.sets.some((x) => x.name === v.name && !(edit && x.id === t.id))) { toast('같은 이름의 타깃이 있습니다.'); return; }
    pxS.form = null;
    if (edit) { pxMut(t.id, (x) => { Object.assign(x, v); }, { base: t, msg: '저장했습니다.' }); vaDraw(); return; }
    const n = { id: `t${uid()}`, name: v.name, biz: v.biz, mix: v.mix, peers: [] };
    vaS.code = null; vaS.px.tid = n.id; pxMut(n.id, () => {}, { base: n, msg: '저장했습니다.' }); vaShow();
  });
  host.addEventListener('input', (e) => { if (e.target.matches('[data-px-q]')) { pxS.q = e.target.value; const box = $('#px-sug'); if (box) box.innerHTML = vaSug(pxS.q, 'data-px-add'); } });
  host.addEventListener('change', (e) => {
    if (e.target.matches('[data-px-tid]')) { pxGo(e.target.value); return; }
    if (e.target.matches('[data-px-memo]')) { const k = e.target.dataset.pxMemo, m = e.target.value.replace(/\s+/g, ' ').trim(), t = pxSet(); pxMut(t.id, (x) => { const p = x.peers.find((y) => y.code === k); if (p) p.memo = m; }, { base: t }); }
  });
}
