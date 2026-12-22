/* UNIVERSE WORKS — 딜소싱 › 상폐 위험·CB › 저PBR 우량 (#deals/delist, 위 묶음 단추로 상폐 위험과 바꿔 봄, 2026-12-22).
   사용자 12/22: "상폐 위기 후보에 저PBR 기업 중에 좋은 회사도 추가". 자료는 delist.json 최상위 lowpbr(딜레이더 delist.py, 형식 CONTRACT_delist.md).
   전 상장사 중 PBR 1 미만에서 우량(pass)을 골라 점수순, 거래소 공표 저PBR 명단(krx)은 비교 표시용. 공개매수 진행 중(status, tender)이면 상태 칸에 표시.
   ref = lowpbr:<종목코드>(파이프라인, 관심, 팩트시트 요청). delist.js 가 읽은 자료(dlS.data.lp)를 그리고, 표시 함수(dlFmt, dlBox, dlKv, dlBadge 등)를 같이 쓴다.
   진입: lbRender(host) — delist.js renderDelist가 보기(dlS.view)가 'lowpbr'일 때 부른다. 다른 화면에서 한 회사를 열 때는 delistFocus('lowpbr:<코드>') */

const LB_COLS = 11; // 표 칸 수(펼친 칸 colspan)
const LB_WAYS = ['경영권 인수·공개매수', '소수지분·밸류업', '메자닌'];
const LB_WAY_C = { '경영권 인수·공개매수': 'b-bo', '소수지분·밸류업': 'b-ok', 메자닌: 'b-cb' };
const LB_VIEW = { q: 'string', good: 'boolean', krx: 'boolean', mkt: 'string', way: 'string', sk: 'string', asc: 'boolean' };
const lbS = (() => {
  const s = { q: '', good: true, krx: false, mkt: '', way: '', sk: 'score', asc: false, open: new Set(), focus: null, host: null };
  const v = viewGet('lb1', null) || {};
  Object.entries(LB_VIEW).forEach(([k, t]) => { if (typeof v[k] === t) s[k] = v[k]; });
  s.open = new Set(Array.isArray(v.open) ? v.open : []);
  return s;
})();
const lbViewSave = () => viewSet('lb1', { ...Object.fromEntries(Object.keys(LB_VIEW).map((k) => [k, lbS[k]])), open: [...lbS.open] });
const lbRef = (x) => `lowpbr:${x.code}`;

// delist.json lowpbr → 화면용. 없거나 형식이 다르면 null(묶음 단추에 건수 없이 '수집 자료 없음')
function lbNorm(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const seen = new Set();
  const items = dlArr(raw.items).map((x, i) => {
    const code = dlStr(x.code), name = dlStr(x.name);
    if (!code || !name || seen.has(code)) return null;
    seen.add(code);
    const fin = dlArr(x.fin).filter((f) => dlNum(f.y) != null).map((f) => ({ y: f.y, rev: dlNum(f.rev), op: dlNum(f.op), ni: dlNum(f.ni), assets: dlNum(f.assets), liab: dlNum(f.liab), equity: dlNum(f.equity) }))
      .sort((a, b) => a.y - b.y).slice(-3);
    const h = x.holder && typeof x.holder === 'object' ? x.holder : {}, fg = x.flags && typeof x.flags === 'object' ? x.flags : {};
    const t = x.tender && typeof x.tender === 'object' ? x.tender : null;
    const o = {
      code, name, idx: i, market: dlStr(x.market), sector: dlStr(x.sector), krx: x.krx === true, krxPbr: dlNum(x.krx_pbr),
      close: dlNum(x.close), mcap: dlNum(x.mcap), pbr: dlNum(x.pbr), fin, profitYears: dlNum(x.profit_years), opm: dlNum(x.opm),
      netCash: dlNum(x.net_cash), ncMcap: dlNum(x.nc_mcap), ocf: dlNum(x.ocf), debt: dlNum(x.debt_ratio),
      holder: { name: dlStr(h.name).replace(/\s+/g, ' '), pct: dlNum(h.pct), fund: h.fund === true },
      flags: { mgmt: fg.mgmt === true, halted: fg.halted === true, impaired: fg.impaired === true },
      pass: x.pass === true, reasons: dlList1(x.reasons), score: dlNum(x.score), why: dlStr(x.why),
      ways: dlList1(x.ways), status: dlStr(x.status), pbrBase: dlStr(x.pbr_base),
      owner: x.owner && typeof x.owner === 'object' && dlStr(x.owner.name) ? { name: dlStr(x.owner.name), age: dlNum(x.owner.age), pos: dlStr(x.owner.pos), heir: (Array.isArray(x.owner.heir) ? x.owner.heir : []).map((v) => (v && typeof v === 'object' ? dlStr(v.name) : dlStr(v))).filter(Boolean) } : null,
      tender: t ? { dt: dlDay(t.dt), acquirer: dlStr(t.acquirer).replace(/\s+/g, ' '), price: dlNum(t.price), self: t.self === true, res: dlDay(t.result_dt), rno: /^\d{14}$/.test(dlStr(t.rcept_no)) ? dlStr(t.rcept_no) : '' } : null,
      news: dlArr(x.news).filter((n) => n.title && /^https?:\/\//i.test(dlStr(n.url))).map((n) => ({ title: dlStr(n.title), url: dlStr(n.url), dt: dlDay(n.dt) })).slice(0, 3),
    };
    o.q = [code, name, o.market, o.sector, o.holder.name, o.owner?.name || '', o.tender?.acquirer || ''].join(' ').toLowerCase();
    return o;
  }).filter(Boolean);
  const c = raw.counts && typeof raw.counts === 'object' ? raw.counts : {}, k = raw.krx && typeof raw.krx === 'object' ? raw.krx : {};
  return {
    asof: dlDay(raw.asof), items, byCode: new Map(items.map((x) => [x.code, x])), filters: raw.filters && typeof raw.filters === 'object' ? raw.filters : {},
    counts: { universe: dlNum(c.universe), low: dlNum(c.low), krx: dlNum(c.krx), pass: dlNum(c.pass) ?? items.filter((x) => x.pass).length, passKrx: dlNum(c.pass_krx), tender: dlNum(c.tender) },
    krx: { appl: dlDay(k.appl), n: dlNum(k.n), kospi: dlNum(k.kospi), kosdaq: dlNum(k.kosdaq) },
    year: Math.max(0, ...items.flatMap((x) => x.fin.map((f) => f.y))) || null,
  };
}
const lbData = () => dlS.data?.lp || null;

/* ---------- 목록 ---------- */
const LB_ASC = ['name', 'market', 'pbr', 'ways'];
const lbVal = (k) => ({
  score: (x) => (x.pass ? 1000 : 0) + (x.score ?? 0), name: (x) => x.name, market: (x) => x.market || null, pbr: (x) => x.pbr, mcap: (x) => x.mcap,
  nc: (x) => x.ncMcap, opm: (x) => x.opm, hold: (x) => x.holder.pct, ways: (x) => x.ways[0] || null, st: (x) => (x.status === '진행 중' ? 4 : x.status ? 2 : 0) + (x.krx ? 1 : 0),
}[k]);
function lbList() {
  const d = lbData(); if (!d) return [];
  const q = lbS.q.trim().toLowerCase();
  const rows = d.items.filter((x) => (!lbS.good || x.pass || x.status === '진행 중') && // 공개매수 진행 중은 우량이 아니어도 남김
     (!lbS.krx || x.krx) && (!lbS.mkt || x.market === lbS.mkt) && (!lbS.way || x.ways.includes(lbS.way)) && (!q || x.q.includes(q)));
  const v = lbVal(lbS.sk) || lbVal('score'), dir = lbS.asc ? 1 : -1;
  return rows.map((x) => [x, v(x)]).sort(([a, va], [b, vb]) => {
    const na = va == null, nb = vb == null;
    if (na || nb) return (na - nb) || a.idx - b.idx;
    const c = typeof va === 'string' ? va.localeCompare(vb, 'ko') : va - vb;
    return c * dir || a.idx - b.idx;
  }).map(([x]) => x);
}

/* ---------- 표시 ---------- */
const lbWayB = (x) => x.ways.map((w) => dlBadge(w, LB_WAY_C[w] || 'b-cb')).join('');
// 상태: 공개매수 진행 중(빨강)·끝남(주황), 관리·정지·잠식(빨강), 거래소 명단(파랑), 우량 못 든 이유(주황), 우량(초록)
function lbStBadges(x) {
  const b = [];
  if (x.status) b.push(dlBadge(`${x.tender?.self ? '자기주식 ' : ''}공개매수 ${x.status}`, x.status === '진행 중' ? 'b-dan' : 'b-warn')); // 끝남: 결과보고서 뒤 45일 남김(수집기)
  const fl = [x.flags.mgmt && '관리종목', x.flags.halted && '거래정지', x.flags.impaired && '자본잠식'].filter(Boolean);
  fl.forEach((t) => b.push(dlBadge(t, 'b-dan')));
  if (x.krx) b.push(dlBadge('거래소 명단', 'b-cb'));
  if (x.holder.fund) b.push(dlBadge('투자조합', 'b-warn'));
  x.reasons.filter((t) => !fl.includes(t)).forEach((t) => b.push(dlBadge(t, 'b-warn')));
  if (!b.length && x.pass) b.push(dlBadge('우량', 'b-ok'));
  return b.join('') || DL_NA;
}
const lbPct = (v) => (dlNum(v) == null ? DL_NA : `<span class="${dlNeg(v)}">${dlFmt(v)}%</span>`);

function lbTh(k, label, cls = '') {
  const on = lbS.sk === k, arr = `<span class="arr${on ? ' on' : ''}" aria-hidden="true">${on ? (lbS.asc ? DL_ARR.up : DL_ARR.dn) : DL_ARR.n}</span>`;
  return `<th class="${cls}${on ? ' sorted' : ''}" data-k="${k}" aria-sort="${on ? (lbS.asc ? 'ascending' : 'descending') : 'none'}"><button type="button" class="dl-sort" data-lb-sort="${k}">${label}${arr}</button></th>`;
}
// 값 칸 여덟은 같은 폭, 회사·투자 방식·상태만 넓게(colgroup, delist.css .lb-tbl)
const lbHead = () => `<colgroup><col class="c-no"><col class="c-nm"><col span="7"><col class="c-way"><col class="c-st"></colgroup><thead><tr>
  <th class="dl-no">번호</th>${lbTh('name', '회사', 'stick dl-nm')}${lbTh('market', '시장')}${lbTh('pbr', 'PBR')}${lbTh('mcap', '시총(억)')}${lbTh('nc', '순현금/시총')}
  ${lbTh('opm', '영업이익률')}${lbTh('hold', '최대주주')}${lbTh('score', '점수')}${lbTh('ways', '투자 방식')}${lbTh('st', '상태')}</tr></thead>`;

function lbRowM(x, i, off) {
  const open = lbS.open.has(x.code), kv = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
  return `<tr class="dl-tr dl-mr${open ? ' open' : ''}${off ? ' dl-fvoff' : ''}" data-id="${esc(x.code)}" data-n="${i}" tabindex="0" aria-expanded="${open}"><td class="dl-mc" colspan="${LB_COLS}">
    <div class="dl-m1"><span class="dl-ttl">${dlNm(x.name)}</span><span class="dl-cd">${esc(x.code)}</span></div>
    <div class="dl-m2"><span>${esc(x.market)}</span>${x.sector ? `<span>${esc(x.sector)}</span>` : ''}${x.score != null ? `<span>점수 ${dlFmt(x.score, 0)}</span>` : ''}</div>
    <dl class="dl-mg">${kv('PBR', x.pbr != null ? dlPbr(x.pbr) : DL_NA)}${kv('시총', dlME(x.mcap, 1))}${kv('순현금/시총', lbPct(x.ncMcap))}</dl>
    <div class="dl-mb">${lbWayB(x)}${x.status || x.krx || !x.pass ? lbStBadges(x) : ''}</div>
  </td></tr>${open ? `<tr class="dl-xrow" data-x="${esc(x.code)}"><td colspan="${LB_COLS}"><div class="dl-xin">${lbDetail(x)}</div></td></tr>` : ''}`;
}
const LB_MSORT = [['score|0', '점수순'], ['pbr|1', 'PBR 낮은 순'], ['nc|0', '순현금/시총 큰 순'], ['mcap|0', '시총 큰 순'], ['mcap|1', '시총 작은 순'], ['opm|0', '영업이익률 높은 순'], ['hold|0', '최대주주 지분 큰 순'], ['name|1', '이름순']];

function lbRow(x, i, off = false) {
  if (dlMob()) return lbRowM(x, i, off);
  const open = lbS.open.has(x.code), h = x.holder;
  return `<tr class="dl-tr${i % 2 ? ' z' : ''}${open ? ' open' : ''}${off ? ' dl-fvoff' : ''}" data-id="${esc(x.code)}" data-n="${i}" tabindex="0" aria-expanded="${open}">
    <td class="dl-no">${i + 1}</td>
    <td class="dl-nm stick"><span class="dl-ttl">${dlNm(x.name)}</span><span class="dl-cd">${esc(x.code)}</span>${x.sector ? `<div class="biz" title="${esc(x.sector)}">${esc(x.sector)}</div>` : ''}</td>
    <td>${esc(x.market) || DL_NA}</td><td><b>${x.pbr != null ? dlPbr(x.pbr) : DL_NA}</b></td><td>${dlI(x.mcap, 0)}</td><td>${lbPct(x.ncMcap)}</td><td>${lbPct(x.opm)}</td>
    <td>${h.pct != null ? `${dlFmt(h.pct)}%` : DL_NA}</td><td>${x.score != null ? dlFmt(x.score, 0) : DL_NA}</td>
    <td class="lb-bd">${lbWayB(x) || DL_NA}</td><td class="lb-bd">${lbStBadges(x)}</td>
  </tr>${open ? `<tr class="dl-xrow" data-x="${esc(x.code)}"><td colspan="${LB_COLS}"><div class="dl-xin">${lbDetail(x)}</div></td></tr>` : ''}`;
}

/* ---------- 펼친 행 ---------- */
// pbr_base '2026-11014'(연도-DART 보고서 코드) → '2026 3분기'
const lbRpt = (v) => { const m = /^(\d{4})-(1101[1-4])$/.exec(v); return m ? `${m[1]} ${{ 11011: '사업보고서', 11012: '반기', 11013: '1분기', 11014: '3분기' }[m[2]]}` : v; };
function lbDetail(x) {
  const d = lbData(), h = x.holder, sub = (main, s) => `${main}${s ? `<div class="dl-vsub">${s}</div>` : ''}`;
  const lines = (a) => a.map((t) => `<div>${esc(t)}</div>`).join('');
  const verdict = `${dlKv('우량', x.pass ? '<span class="dl-ok">해당</span>' : x.reasons.length ? lines(x.reasons) : '미해당')}${dlKv('점수', x.score != null ? dlFmt(x.score, 0) : '')}
    ${dlKv('투자 방식', lbWayB(x))}${dlKv('상태', x.status || x.krx || x.flags.mgmt || x.flags.halted || x.flags.impaired ? lbStBadges(x) : '')}`;
  const val = `${dlKv('PBR', x.pbr != null ? sub(dlPbr(x.pbr), x.pbrBase ? `PBR 기준 ${esc(lbRpt(x.pbrBase))}` : '') : DL_NA)}${dlKv('거래소 PBR', x.krxPbr != null ? sub(dlPbr(x.krxPbr), d?.krx.appl ? `${yymd(d.krx.appl)} 공표` : '') : '')}
    ${dlKv('시총', sub(dlEok(x.mcap), x.close != null ? `종가 ${dlWon(x.close)}` : ''))}${dlKv('순현금', x.netCash != null ? sub(`<span class="${dlNeg(x.netCash)}">${dlEok(x.netCash)}</span>`, x.ncMcap != null ? `시총의 ${dlPct(x.ncMcap)}` : '') : DL_NA)}
    ${dlKv('영업현금흐름', x.ocf != null ? `<span class="${dlNeg(x.ocf)}">${dlEok(x.ocf)}</span>` : '')}${dlKv('영업이익률', lbPct(x.opm))}
    ${dlKv('부채비율', x.debt != null ? dlPct(x.debt) : '')}${dlKv('영업흑자', x.profitYears != null ? `${x.fin.length || 3}년 중 ${dlFmt(x.profitYears, 0)}년` : '')}`;
  const holder = h.name ? `${dlNm(h.name)}${h.pct != null ? ` ${dlPct(h.pct)}` : ''}${h.fund ? ` ${dlBadge('투자조합', 'b-warn')}` : ''}` : DL_NA;
  const ow = x.owner, owner = ow ? sub(`${dlNm(ow.name)}${ow.pos ? ` ${esc(ow.pos)}` : ''}`, [ow.age != null ? `${dlFmt(ow.age, 0)}세` : '', ow.heir.length ? `2세 ${ow.heir.map(esc).join(', ')}` : ''].filter(Boolean).join(', ')) : '';
  const own = `${dlKv('최대주주', holder)}${dlKv('오너', owner)}${dlKv('시장', esc(x.market))}${dlKv('업종', esc(x.sector))}`;
  const ys = d?.year ? [d.year - 2, d.year - 1, d.year] : x.fin.map((f) => f.y), fy = (y) => x.fin.find((f) => f.y === y) || null;
  const fin = `<div class="dl-mfin"><span class="h">억 원</span>${ys.map((y) => `<span class="h">${y}</span>`).join('')}
    ${[['매출', 'rev'], ['영업이익', 'op'], ['순이익', 'ni'], ['자본', 'equity']].map(([l, k]) => `<span class="k">${l}</span>${ys.map((y) => `<span>${dlI(fy(y)?.[k])}</span>`).join('')}`).join('')}</div>`;
  const t = x.tender;
  const tnd = t ? dlBox(x.status ? `공개매수 ${esc(x.status)}` : '공개매수', `${dlKv('공고일', t.dt ? yymd(t.dt) : DL_NA)}${dlKv('결과 보고', t.res ? yymd(t.res) : '')}${dlKv('공개매수자', `${esc(t.acquirer) || DL_NA}${t.self ? ` ${dlBadge('자기주식', 'b-warn')}` : ''}`)}${dlKv('가격', t.price != null ? dlWon(t.price) : DL_NA)}
    ${t.rno ? `<div class="ipo-links"><a class="ipo-a" href="https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${t.rno}" target="_blank" rel="noopener noreferrer">공시 원문${ico('ext', 'sm')}</a></div>` : ''}`) : '';
  const news = x.news.length ? dlBox('기사', `<ul class="lb-news">${x.news.map((n) => `<li><a href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">${esc(n.title)}</a>${n.dt ? `<div class="dl-vsub">${yymd(n.dt)}</div>` : ''}</li>`).join('')}</ul>`) : '';
  const links = [
    { url: `https://dart.fss.or.kr/dsab007/main.do?option=corp&textCrpNm=${encodeURIComponent(x.name)}`, label: 'DART' },
    { url: `https://finance.naver.com/item/main.naver?code=${encodeURIComponent(x.code)}`, label: '네이버 금융' },
  ].map((lk) => `<a class="ipo-a" href="${esc(lk.url)}" target="_blank" rel="noopener noreferrer">${esc(lk.label)}${ico('ext', 'sm')}</a>`).join('');
  const ref = lbRef(x), fq = typeof fqHead === 'function' ? fqHead(ref, x) : '';
  return `<div class="ipo-dhead">${x.why ? `<p class="ipo-sum1">${esc(x.why)}</p>` : '<p></p>'}<div class="ipo-acts">${fq}</div>${lbPipe(x)}</div>
    ${typeof fqBox === 'function' ? fqBox(ref, x, '저PBR 우량') : ''}<div class="dl-xgrid">${dlBox('판정', verdict)}${dlBox('밸류', val)}${dlBox('지분', own)}${dlBox('재무', fin)}${tnd}${news}</div>
    <div class="ipo-links">${links}</div>`;
}

// 파이프라인 버튼(출처는 상폐 위험·CB 탭, ref = lowpbr:<코드>)
function lbPipe(x) {
  if (typeof pipeAdd !== 'function') return '';
  const ref = lbRef(x);
  let has = false;
  try { has = typeof pipeHas === 'function' && !!pipeHas(ref); } catch { /* 모르면 올리기 버튼 */ }
  return has ? `<a class="ipo-a rd-pipe" href="#deals/pipeline" data-pp-ref="${esc(ref)}">${ico('done', 'sm')}파이프라인에 있음</a>`
    : `<button type="button" class="btn sm rd-pipe" data-lb-pipe>${ico('plus', 'sm')}파이프라인에 올리기</button>`;
}
function lbPipeDraw(id) {
  if (!lbS.host?.isConnected) return;
  lbS.host.querySelectorAll('#lb-body tr.dl-xrow').forEach((r) => {
    if (id != null && r.dataset.x !== id) return;
    const x = lbData()?.byCode.get(r.dataset.x), p = r.querySelector('.ipo-dhead > .rd-pipe');
    if (!x || !p) return;
    const t = document.createElement('template'); t.innerHTML = lbPipe(x).trim();
    const n = t.content.firstElementChild;
    if (n && !n.isEqualNode(p)) p.replaceWith(n);
  });
}
async function lbPipeAdd(btn) {
  const x = lbData()?.byCode.get(btn.closest('tr.dl-xrow')?.dataset.x);
  if (!x || btn.disabled || typeof pipeAdd !== 'function') return;
  btn.disabled = true;
  try { await pipeAdd({ src: DL_PIPE_SRC, ref: lbRef(x), name: x.name }); }
  catch (e) { toast(e?.message || '파이프라인에 올리지 못했습니다.'); }
  lbPipeDraw(x.code);
}

/* ---------- 요약 줄·조건 줄 ---------- */
// 사용자 12/22 코디네이터 전달: 위쪽에 전 종목, PBR 1 미만, 우량, 거래소 명단 수
function lbSummary() {
  const d = lbData(); if (!d) return '';
  const c = d.counts, n = (v) => (v == null ? '–' : v.toLocaleString('ko-KR'));
  return `${d.asof ? `<span>기준일 ${yymd(d.asof)}</span>` : ''}<span>전 종목 <b>${n(c.universe)}</b></span><span>PBR 1 미만 <b>${n(c.low)}</b></span><span>우량 <b>${n(c.pass)}</b></span>`
    + `<span>거래소 명단 <b>${c.passKrx != null ? `${n(c.passKrx)}/` : ''}${n(c.krx ?? d.krx.n)}</b></span>${c.tender ? `<span>공개매수 진행 <b>${n(c.tender)}</b></span>` : ''}`;
}
function lbControls() {
  const ck = (id, on, label) => `<label class="dl-ck"><input type="checkbox" class="check" id="${id}"${on ? ' checked' : ''}>${label}</label>`;
  const sel = (id, label, opts, cur) => `<select class="select" id="${id}" aria-label="${label}">${opts.map(([k, l]) => `<option value="${esc(k)}"${cur === k ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  return `<div class="ipo-search dl-q"><span class="ipo-sic">${ico('search', 'sm')}</span><input class="input" id="lb-q" type="search" placeholder="기업명 검색" value="${esc(lbS.q)}" autocomplete="off" aria-label="기업명 검색"></div>
    ${ck('lb-good', lbS.good, '우량만')}${ck('lb-krx', lbS.krx, '거래소 공표 명단만')}
    ${sel('lb-way', '투자 방식', [['', '전체 투자 방식'], ...LB_WAYS.map((w) => [w, w])], lbS.way)}
    ${sel('lb-mkt', '시장', [['', '전체 시장'], ['코스피', '코스피'], ['코스닥', '코스닥']], lbS.mkt)}
    <select class="select dl-msort" id="lb-sort" aria-label="정렬">${LB_MSORT.map(([k, l]) => `<option value="${k}"${`${lbS.sk}|${+lbS.asc}` === k ? ' selected' : ''}>${l}</option>`).join('')}</select>
    <button class="btn ghost" type="button" id="lb-xls">${ico('file', 'sm')}엑셀 다운로드</button><span class="dl-count" id="lb-count"></span>`;
}

// 엑셀(CSV, 지금 보이는 목록과 정렬 그대로)
function lbCsv() {
  const d = lbData(); if (!d) return;
  const cell = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const ys = d.year ? [d.year - 2, d.year - 1, d.year] : [];
  const head = ['번호', '기업명', '종목코드', '시장', '업종', 'PBR', '거래소 PBR', '시총(억)', '순현금(억)', '순현금/시총(%)', '영업이익률(%)', '영업현금흐름(억)', '부채비율(%)',
    ...ys.map((y) => `매출 ${y}(억)`), ...ys.map((y) => `영업이익 ${y}(억)`), '최대주주', '최대주주 지분(%)', '우량', '점수', '투자 방식', '거래소 명단', '공개매수', '탈락 사유', '판단'];
  const rows = lbList().map((x, i) => [i + 1, x.name, `'${x.code}`, x.market, x.sector, x.pbr, x.krxPbr, x.mcap, x.netCash, x.ncMcap, x.opm, x.ocf, x.debt,
    ...ys.map((y) => x.fin.find((f) => f.y === y)?.rev), ...ys.map((y) => x.fin.find((f) => f.y === y)?.op), x.holder.name, x.holder.pct, x.pass ? 'O' : '', x.score,
    x.ways.join(', '), x.krx ? 'O' : '', x.status || '', x.reasons.join(', '), x.why]);
  const csv = '﻿' + [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `저PBR우량_${(d.asof || today()).replace(/-/g, '').slice(2)}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* ---------- 그리기 ---------- */
function lbBody() {
  const d = lbData();
  if (!d) return '<div class="empty">수집 자료 없음</div>';
  const [keep, skip] = dlFv(lbList(), lbRef), list = [...keep, ...skip], nOff = keep.length;
  const cnt = lbS.host?.querySelector('#lb-count'); if (cnt) cnt.textContent = `${keep.length.toLocaleString('ko-KR')} / 전체 ${d.items.length.toLocaleString('ko-KR')}곳`;
  return `<table class="dl-tbl lb-tbl">${lbHead()}<tbody>${list.length ? moreList('lowpbr', list, (x, i) => lbRow(x, i, i >= nOff), { n: 50, tr: LB_COLS, sig: JSON.stringify([...Object.keys(LB_VIEW).map((k) => lbS[k]), dlMob()]), focus: lbS.focus != null ? (x) => x.code === lbS.focus : null }) : `<tr><td colspan="${LB_COLS}" class="dl-empty">조건에 맞는 회사 없음</td></tr>`}</tbody></table>`;
}
function lbDraw() {
  const host = lbS.host; if (!host?.isConnected) return;
  const b = host.querySelector('#lb-body'); if (!b) return;
  const sum = host.querySelector('#lb-sum'); if (sum) sum.innerHTML = lbSummary();
  const sl = b.scrollLeft;
  b.innerHTML = lbBody();
  b.scrollLeft = sl;
  b.style.setProperty('--dl-bw', `${b.clientWidth}px`);
  lbViewSave();
  if (lbS.focus != null) {
    const r = [...b.querySelectorAll('tr.dl-tr[data-id]')].find((e) => e.dataset.id === lbS.focus);
    lbS.focus = null;
    if (r) dlReveal(r);
  }
}
function lbToggle(tr) {
  const id = tr.dataset.id, x = lbData()?.byCode.get(id); if (!x) return;
  if (lbS.open.has(id)) lbS.open.delete(id); else lbS.open.add(id);
  lbViewSave();
  const nx = tr.nextElementSibling, kb = document.activeElement === tr, b = tr.closest('#lb-body');
  if (nx && nx.classList.contains('dl-xrow')) nx.remove();
  tr.outerHTML = lbRow(x, Number(tr.dataset.n) || 0, tr.classList.contains('dl-fvoff'));
  if (kb && b) [...b.querySelectorAll('tr.dl-tr[data-id]')].find((e) => e.dataset.id === id)?.focus({ preventScroll: true });
}
function lbBind(root) {
  root.addEventListener('click', (ev) => {
    const t = ev.target;
    if (t.closest('#lb-ref')) {
      dlLoad(true).then(() => { const v = document.getElementById('dl-views'); if (v) v.innerHTML = dlViews(); lbDraw(); }).catch((e) => toast(e.message));
      if (typeof pipeLoad === 'function') pipeLoad(true).then(() => lbPipeDraw()).catch(() => {});
      return;
    }
    if (t.closest('#lb-xls')) { lbCsv(); return; }
    const pb = t.closest('[data-lb-pipe]'); if (pb) { lbPipeAdd(pb); return; }
    const th = t.closest('th[data-k]');
    if (th) {
      const k = th.dataset.k, kb = !!t.closest('.dl-sort');
      if (lbS.sk === k) lbS.asc = !lbS.asc; else { lbS.sk = k; lbS.asc = LB_ASC.includes(k); }
      lbDraw();
      if (kb) root.querySelector(`.dl-sort[data-lb-sort="${CSS.escape(k)}"]`)?.focus({ preventScroll: true });
      return;
    }
    if (t.closest('a, input, select, label, button, .dl-xrow')) return;
    const tr = t.closest('tr.dl-tr'); if (tr) lbToggle(tr);
  });
  root.addEventListener('keydown', (ev) => {
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches?.('tr.dl-tr')) { ev.preventDefault(); lbToggle(ev.target); }
  });
  let qT = 0;
  const qSoon = (el) => { clearTimeout(qT); qT = setTimeout(() => { if (!el.isConnected) return; lbS.q = el.value; lbDraw(); }, 150); };
  root.addEventListener('input', (ev) => { if (ev.target.id === 'lb-q' && !ev.isComposing) qSoon(ev.target); });
  root.addEventListener('compositionend', (ev) => { if (ev.target.id === 'lb-q') qSoon(ev.target); });
  root.addEventListener('change', (ev) => {
    const t = ev.target, k = { 'lb-good': 'good', 'lb-krx': 'krx', 'lb-way': 'way', 'lb-mkt': 'mkt' }[t.id];
    if (k) { lbS[k] = t.type === 'checkbox' ? t.checked : t.value; lbDraw(); }
    if (t.id === 'lb-sort') { const [sk, asc] = t.value.split('|'); lbS.sk = sk; lbS.asc = asc === '1'; lbDraw(); }
  });
}
// delist.js renderDelist가 자료를 읽은 뒤 부른다(host = 묶음 단추 아래 칸)
function lbRender(host) {
  lbS.host = host;
  host.innerHTML = `<div class="ipo-page dl-page lb-page" id="lb-root"><div class="ipo-top"><div class="ipo-sumrow" id="lb-sum"></div>${infoBtn('deals/lowpbr')}
      <button class="btn ghost" type="button" id="lb-ref">${ico('refresh', 'sm')}새로고침</button></div>
    <div class="dl-ctl" id="lb-ctl">${lbControls()}</div>
    <div class="dl-tbox" id="lb-body"><div class="empty">불러오는 중</div></div></div>`;
  lbBind(host.querySelector('#lb-root'));
  lbDraw();
  if (typeof pipeLoad === 'function') pipeLoad().then(() => { if (lbS.host === host) lbPipeDraw(); }).catch(() => {});
}
// PC 표 ↔ 폰 카드, 관심 없음을 바꿨을 때 이 보기가 열려 있으면 다시 그림(보던 세로 자리 유지)
const lbRedraw = () => {
  const h = lbS.host; if (!h?.isConnected || !lbData()) return;
  const sc = h.closest('.scroll'), top = sc?.scrollTop;
  lbDraw();
  if (sc) sc.scrollTop = top;
};
DL_MQ.addEventListener('change', lbRedraw);
window.addEventListener('fv-change', lbRedraw);
// delistFocus('lowpbr:<코드>'): 거르기를 풀고 그 회사를 펼쳐 둔다
function lbFocus(code) {
  Object.assign(lbS, { q: '', good: false, krx: false, mkt: '', way: '' });
  lbS.open.add(code); lbS.focus = code; // 관심 없음 회사도 표 맨 아래에 흐리게 남아 있어 그대로 찾아짐
  lbViewSave();
}

/* ---------- 화면 설명(ⓘ) — 근거: 딜레이더 판단·데이터 노트, CONTRACT_delist.md lowpbr, 딜 뉴스 README 판단·데이터 노트 8절 ---------- */
// filters 한 묶음을 [기준, 값] 줄로. 아는 키는 말로, 모르는 키는 이름과 값 그대로
function lbRuleRows(o) {
  if (!o || typeof o !== 'object') return [];
  const n = (v) => (typeof v === 'number' ? dlFmt(v) : dlStr(v)), done = new Set(), rows = [], use = (k) => { done.add(k); return o[k]; }, has = (k) => o[k] != null && o[k] !== false;
  if (has('pbr_max')) rows.push(['PBR', `${n(use('pbr_max'))}배 이하`]);
  if (has('profit_last_years')) rows.push(['영업흑자', `최근 ${n(use('profit_last_years'))}개 사업연도 연속`]);
  if (has('profit_years_min')) rows.push(['영업흑자', `최근 3개 사업연도 중 ${n(use('profit_years_min'))}년 이상`]);
  if (has('rev_min')) rows.push(['최근 매출', `${n(use('rev_min'))}억 이상`]);
  const lo = has('mcap_min') ? n(use('mcap_min')) : '', hi = has('mcap_max') ? n(use('mcap_max')) : '';
  if (lo || hi) rows.push(['시총', lo && hi ? `${lo}～${hi}억` : lo ? `${lo}억 이상` : `${hi}억 이하`]);
  if (has('debt_ratio_max')) rows.push(['부채비율', `${n(use('debt_ratio_max'))}% 이하`]);
  if (has('ocf_positive')) { use('ocf_positive'); rows.push(['영업현금흐름', '흑자']); }
  if (has('net_cash_min')) rows.push(['순현금', `${n(use('net_cash_min'))}억 초과`]);
  const hl = has('holder_min') ? n(use('holder_min')) : '', hh = has('holder_max') ? n(use('holder_max')) : '';
  if (hl || hh) rows.push(['최대주주 지분', hl && hh ? `${hl}～${hh}%` : hl ? `${hl}% 이상` : `${hh}% 이하`]);
  if (has('ev_op_max')) rows.push(['EV/영업이익', `${n(use('ev_op_max'))}배 이하`]);
  if (has('nc_mcap_min')) rows.push(['순현금/시총', `${n(use('nc_mcap_min'))}% 이상`]);
  if (Array.isArray(o.exclude) && o.exclude.length) rows.push(['제외', use('exclude').map(dlStr).filter(Boolean).join(', ')]);
  Object.keys(o).filter((k) => !done.has(k) && o[k] != null && typeof o[k] !== 'object').forEach((k) => rows.push([k, n(o[k])]));
  return rows;
}
function lbInfo(d) {
  const f = d?.filters || {}, c = d?.counts || {}, n = (v) => (v == null ? '–' : v.toLocaleString('ko-KR'));
  const good = lbRuleRows(f.good || f), w = f.ways && typeof f.ways === 'object' ? f.ways : {};
  const tbl = (rows) => (rows.length ? [{ table: [['기준', '값'], ...rows] }] : ['기준 값은 자료를 읽은 뒤 표시됩니다.']);
  const wayRows = [['buyout', '경영권 인수·공개매수'], ['minority', '소수지분·밸류업'], ['mezz', '메자닌']].filter(([k]) => w[k]).map(([k, l]) => {
    if (k === 'minority' && w[k].nc_mcap_min != null && w[k].pbr_max != null) return [l, `시총 ${dlFmt(w[k].mcap_min ?? 0)}억 이상, 순현금이 시총의 ${dlFmt(w[k].nc_mcap_min)}% 이상이거나 PBR ${dlFmt(w[k].pbr_max)}배 이하`];
    return [l, lbRuleRows(w[k]).map(([a, b]) => `${a} ${b}`).join(', ')];
  });
  return {
    title: '저PBR 우량',
    asof: `${d?.asof ? `기준일 ${d.asof}` : '기준일 –'} · 근거: 사용자 요청 2026-12-22, 거래소 저PBR 명단 ${d?.krx.appl || '2026-11-02'} 공표`,
    rows: [
      ['무엇인가', [
        '코스피와 코스닥 전 상장사 중 PBR 1배 미만인 회사에서 실적과 현금이 받쳐 주는 우량 회사를 골라 점수순으로 보는 화면입니다. 상폐 위험·CB 탭 위 묶음 단추로 상폐 위험 목록과 바꿔 봅니다.',
        `지금 자료는 전 종목 ${n(c.universe)}곳 중 PBR 1 미만 ${n(c.low)}곳, 그중 우량 ${n(c.pass)}곳입니다. 표에는 우량, 거래소 명단, 공개매수 회사가 실리고 처음에는 점수 상위 50곳이 보입니다. 한국거래소가 공표한 저PBR 명단(${n(c.krx ?? d?.krx.n)}곳)에 든 회사는 상태 칸에 거래소 명단으로 표시하고, 펼친 행에 거래소가 공표한 PBR을 함께 보여 드립니다.`,
        `최근 ${dlFmt(f.tender_days ?? 120)}일 안에 공개매수 신고서가 나온 회사는 PBR과 상관없이 목록에 남깁니다. 진행 중이면 상태 칸에 빨간 배지, 결과보고서가 나온 뒤 45일까지는 주황 배지를 달고, 펼친 행에 공고일, 공개매수자, 가격, 공시 원문을 붙입니다.`,
      ]],
      ['왜 보나', [
        '저PBR 상장사는 PEF의 공개매수와 자진 상장폐지 대상이 되고 있습니다(스틱인베스트먼트의 유수홀딩스 공개매수 등). 순현금이 시총에 견줄 만큼 많고 이익이 꾸준한 회사는 경영권 인수, 밸류업을 조건으로 한 소수지분, 메자닌 세 길로 볼 수 있습니다.',
      ]],
      ['어떻게 보나', [
        '우량 기준',
        ...tbl(good),
        '우량 가운데 아래 기준에 맞는 회사에 투자 방식 배지가 붙습니다.',
        ...(wayRows.length ? [{ table: [['투자 방식', '기준'], ...wayRows] }] : []),
        '조건 줄: 기업명 검색, 우량만(공개매수 진행 중인 회사는 함께 보임), 거래소 공표 명단만, 투자 방식, 시장. 머리글을 누르면 그 칸으로 정렬되고 다시 누르면 방향이 바뀝니다. 기본은 점수순입니다. 금액은 억 원, 손실은 빨간 괄호로 표시합니다.',
        '행을 펼치면 판단 한 줄, 판정과 투자 방식, PBR과 그 기준 보고서, 순현금, 영업현금흐름, 부채비율, 최대주주와 오너(나이, 2세), 3년 재무, 공개매수 정보, 최근 기사 3건, 파이프라인 올리기와 팩트시트 요청이 나옵니다.',
        '자료는 매일 아침 상폐 위험 목록과 함께 새로 받습니다. 관련 기사는 딜 뉴스의 저PBR·상폐위기 탭에 날짜별로 쌓입니다.',
      ]],
      ['그래서 할 일', [
        '우량 상위 회사를 펼쳐 순현금, 최대주주 지분, 최근 기사를 확인하고, 볼 회사는 파이프라인에 올립니다.',
        '공개매수 진행 중인 회사는 인수자와 가격을 보고 같은 업종의 다음 후보를 찾는 데 씁니다.',
      ]],
    ],
  };
}
TAB_INFO['deals/lowpbr'] = lbInfo(null);
