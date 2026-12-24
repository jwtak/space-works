/* UNIVERSE WORKS — 시장동향 › 회수 사례 (#market/exit, 2026-12-16 배청준 대표님 요청)
   짧게 들고 크게 판 회수 사례(2023년 이후 투자, 보유 4년 이하, MOIC 3배 이상. 10배 이상은 보유 기간 무관)를 MOIC 높은 순으로.
   자료는 시장동향 담당 수집기가 회사 OneDrive SPACE WORKS/data/exit_cases.json 에 올린다(이 화면은 읽기만, 형식은 아래 exNorm).
   진입: renderExit(host) — market.js 탭 줄 아래 #mk-host 안에만 그린다. 홈 카드는 exitHomeBlock()(app.js가 #home-exit 자리에 끼움).
   ma.js와 같은 틀: ipo.css(요약 줄·필터·펼친 행·상자), radar.css(.rd-fing·.rd-finl·.rd-link), pe.css(.pe-ds), ma.css(.ma-src)
   위쪽 '시사점'·'후보' 칸(2026-12-16 대표님 요청 후속): 시장동향 담당이 만든 insights.json, 후보.json을 exit_cases_publish.py가
   data/exit_insights.json, data/exit_cands.json으로 올린다. 원문 pdf는 팀 파일함 _웍스/회수 사례/. 파일이 없으면 칸만 안 보인다.
   '사례 | 인사이트' 하위 탭(2026-12-18 배청준 대표님 "2～3년 뒤 뜰 섹터를 2～3년 전에 잡아 투자"): #market/exit = 사례, #market/exit/insight = 인사이트.
   탭 줄은 market.js가 exSubTabs()로 그린다(Pre-IPO와 같은 .deal-sub). 인사이트 자료는 시장동향 담당이 data/exit_sector_timing.json에 올린다(형식은 exStNorm). 없으면 '준비 중' */

const EX_FILE = 'data/exit_cases.json';
const EX_TTL = 5 * 60000;
const EX_STALE = 8; // 주 1회 갱신이라 기준일이 8일 넘게 지나면 빨간 글씨
const EX_TYPES = ['상장사', 'PE', 'VC', 'CVC', '개인', '기타'];
const EX_SORTS = [['moic', 'MOIC 높은 순'], ['recent', '최근 회수 순'], ['hold', '보유 짧은 순'], ['amt', '회수 금액 큰 순']];
const EX_HOME_N = 5;
const EX_INS = 'data/exit_insights.json', EX_CAND = 'data/exit_cands.json';
const EX_PDF = { ins: '_웍스/회수 사례/회수 사례 시사점.pdf', cand: '_웍스/회수 사례/회수 사례형 후보.pdf' };
const EX_ST = 'data/exit_sector_timing.json';

const exS = (() => {
  const v = viewGet('exit', null) || {};
  const s = (k) => (typeof v[k] === 'string' ? v[k] : '');
  const x = viewGet('exit.xi', null) || {};
  const ids = (a) => new Set(Array.isArray(a) ? a.filter((k) => typeof k === 'string') : []);
  return {
    data: null, err: '', at: 0, loading: null, host: null, ins: null, cands: null, st: null, focus: '',
    xi: { c: ids(x.c), s: ids(x.s), fold: { sig: x.sig !== false, common: x.common !== false, check: x.check === true, miss: x.miss === true, cav: x.cav === true } },
    fold: { ins: v.insOpen !== false, cand: v.candOpen !== false },
    f: { short: v.short === true, ten: v.ten === true, type: s('type'), route: s('route'), year: /^\d{4}$/.test(v.year) ? v.year : '', sort: EX_SORTS.some(([k]) => k === v.sort) ? v.sort : 'moic', q: s('q') },
    open: new Set(Array.isArray(v.open) ? v.open : []),
  };
})();
const exViewSave = () => viewSet('exit', { ...exS.f, open: [...exS.open], insOpen: exS.fold.ins, candOpen: exS.fold.cand });

/* ---------- 데이터 ---------- */
const exStr = (v) => (v == null || typeof v === 'object' ? '' : String(v).trim());
const exNum = (v) => { if (typeof v === 'number') return Number.isFinite(v) ? v : null; const n = parseFloat(exStr(v).replace(/[,%x배억]/g, '')); return Number.isFinite(n) ? n : null; };
const exArr = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const exYm = (v) => { const s = exStr(v); return /^\d{4}-\d{2}/.test(s) ? s.slice(0, 7) : /^\d{4}$/.test(s) ? s : ''; };
const exDay = (v) => { const s = exStr(v).slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; };
const exHttp = (v) => { const s = exStr(v); return /^https?:\/\/\S+$/i.test(s) ? s : ''; };
// 보유 기간: 파일 값, 없으면 투자 달부터 회수 달까지
const exHold = (a, b) => { if (a.length < 7 || b.length < 7) return null; const m = (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7)); return m >= 0 ? Math.round(m / 1.2) / 10 : null; };

function exNorm(raw) {
  const seen = new Set();
  const items = exArr(raw.items).map((x, i) => {
    const id = exStr(x.id) || `ex-${i}`, target = exStr(x.target);
    if (!target || seen.has(id)) return null;
    seen.add(id);
    const inv = exYm(x.invest_date), out = exYm(x.exit_date);
    const invAmt = exNum(x.invest_amt), outAmt = exNum(x.exit_amt);
    let moic = exNum(x.moic);
    if (moic == null && invAmt && outAmt != null) moic = Math.round((outAmt / invAmt) * 10) / 10;
    const stakeN = exNum(x.stake);
    const o = {
      id, target, desc: exStr(x.target_desc), sector: exStr(x.sector),
      investor: exStr(x.investor), type: exStr(x.investor_type), inv, invAmt, out, outAmt,
      route: exStr(x.exit_route), buyer: exStr(x.buyer), stake: stakeN != null ? `${stakeN.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}%` : exStr(x.stake),
      hold: exNum(x.hold_years) ?? exHold(inv, out), moic, basis: exStr(x.moic_basis), irr: exNum(x.irr), status: exStr(x.status),
      unv: x.exit_date_verified === false, // 회수 달을 원문으로 확인하지 못함(수집 쪽 표시)
      note: exStr(x.note),
      sources: exArr(x.sources).filter((n) => exStr(n.title) || exHttp(n.url))
        .map((n) => ({ outlet: exStr(n.outlet), title: exStr(n.title), date: exDay(n.date), url: exHttp(n.url) })).sort((a, b) => b.date.localeCompare(a.date)),
    };
    o.q = [o.target, o.desc, o.investor, o.buyer, o.sector].join(' ').toLowerCase();
    return o;
  }).filter(Boolean);
  const c = raw.criteria && typeof raw.criteria === 'object' ? raw.criteria : {};
  return { updated: exStr(raw.updated), checked: exDay(raw.updated), criteria: { since: exYm(c.since), maxHold: exNum(c.max_hold_years), minMoic: exNum(c.min_moic), always: exNum(c.always_moic) }, items };
}

// 시사점: patterns[name, summary, count, examples(사례 id), signals], common, how_to_find, caveats, basis
const exStrs = (v) => (Array.isArray(v) ? v.map(exStr).filter(Boolean) : []);
function exInsNorm(raw) {
  const b = raw.basis && typeof raw.basis === 'object' ? raw.basis : {};
  const pats = exArr(raw.patterns).map((p) => ({ name: exStr(p.name), summary: exStr(p.summary), count: exNum(p.count), ex: exStrs(p.examples), sig: exStrs(p.signals) })).filter((p) => p.name);
  return { updated: exDay(raw.updated), core: exNum(b.core), note: exStr(b.note), pats, common: exStrs(raw.common), how: exStrs(raw.how_to_find), cav: exStrs(raw.caveats) };
}
// 후보: items[name, tab, pattern('유형 N 이름'), why, numbers, structure, risk, link(웍스 탭 주소나 DART 원문), theme]
function exCandNorm(raw) {
  const items = exArr(raw.items).map((x) => ({ name: exStr(x.name), tab: exStr(x.tab), pattern: exStr(x.pattern), why: exStr(x.why), numbers: exStr(x.numbers),
    structure: exStr(x.structure), risk: exStr(x.risk), link: exHttp(x.link), theme: exStr(x.theme) })).filter((x) => x.name);
  return { updated: exDay(raw.updated), items };
}
// 시사점·후보는 없거나 못 읽어도 사례 표는 그대로(칸만 숨김)
async function exReadOpt(rel, norm) {
  try {
    const r = await STORE.readText(rel); if (!r.text) return null;
    const raw = JSON.parse(r.text);
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? norm(raw) : null;
  } catch { return null; }
}

// 파일이 아직 없으면(첫 실행 전) 오류가 아니라 '자료 없음'
function exLoad(force) {
  if (!force && exS.at && Date.now() - exS.at < EX_TTL) return Promise.resolve();
  exS.loading ||= (async () => {
    let d = null, err = '';
    const opt = Promise.all([exReadOpt(EX_INS, exInsNorm), exReadOpt(EX_CAND, exCandNorm), exReadOpt(EX_ST, exStNorm)]);
    try {
      const r = await STORE.readText(EX_FILE);
      if (r.text) {
        let raw = null;
        try { raw = JSON.parse(r.text); } catch { err = '회수 사례 자료 형식이 올바르지 않습니다'; }
        if (raw && typeof raw === 'object' && !Array.isArray(raw)) d = exNorm(raw);
        else if (!err) err = '회수 사례 자료 형식이 올바르지 않습니다';
      }
    } catch (e) { if (e.status !== 404) err = e.message || '자료를 읽지 못했습니다'; }
    [exS.ins, exS.cands, exS.st] = await opt;
    exS.data = d; exS.err = err; exS.at = Date.now();
    TAB_INFO['market/exit'] = exInfo();
  })().finally(() => { exS.loading = null; });
  return exS.loading;
}

/* ---------- 거르기·정렬 ---------- */
const exShort = (x) => x.hold != null && x.hold <= 3.0001;
const exDesc = (a, b) => (a == null ? -1 : 0) - (b == null ? -1 : 0) || (b ?? 0) - (a ?? 0); // 값 없는 줄은 뒤로
const EX_CMP = {
  moic: (a, b) => (b.moic ?? -1) - (a.moic ?? -1) || b.out.localeCompare(a.out),
  recent: (a, b) => b.out.localeCompare(a.out) || (b.moic ?? -1) - (a.moic ?? -1),
  hold: (a, b) => (a.hold ?? 99) - (b.hold ?? 99) || (b.moic ?? -1) - (a.moic ?? -1),
  amt: (a, b) => exDesc(a.outAmt, b.outAmt) || (b.moic ?? -1) - (a.moic ?? -1),
};
function exList() {
  const d = exS.data; if (!d) return [];
  const f = exS.f, q = f.q.trim().toLowerCase();
  return d.items.filter((x) => (!f.short || exShort(x)) && (!f.ten || (x.moic ?? 0) >= 10) && (!f.type || x.type === f.type)
    && (!f.route || x.route === f.route) && (!f.year || x.out.startsWith(f.year)) && (!q || x.q.includes(q))).sort(EX_CMP[f.sort] || EX_CMP.moic);
}

/* ---------- 표시 형식 ---------- */
const EX_NA = '<span class="muted">–</span>';
const exYmTxt = (s) => (s.length === 7 ? `${s.slice(0, 4)}.${s.slice(5)}` : s);
const exEok = (v) => `${v.toLocaleString('ko-KR', { maximumFractionDigits: Math.abs(v) >= 100 ? 0 : 1 })}억`;
const exX = (v) => `${v.toLocaleString('ko-KR', { minimumFractionDigits: v >= 100 ? 0 : 1, maximumFractionDigits: v >= 100 ? 0 : 1 })}x`;
const exYr = (v) => `${v.toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}년`;
const exPct = (v) => `${v.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}%`;
const exChev = () => `<span class="ipo-chev" aria-hidden="true">${ico('right', 'sm')}</span>`;
const exSrc1 = (x) => { const o = [...new Set(x.sources.map((n) => n.outlet).filter(Boolean))]; return o.length ? `${esc(o[0])}${o.length > 1 ? ` <span class="muted">외 ${o.length - 1}</span>` : ''}` : ''; };
const exBasis = (b) => (b === 'article' ? '기사 인용' : b === 'calc' ? '금액으로 계산' : b);

const EX_HEAD = `<div class="ex-head ex-cols"><div>피투자회사</div><div>투자자</div><div>투자</div><div>회수</div><div>보유 기간</div><div>MOIC</div><div class="ex-c-route">회수 방식</div><div class="ex-c-src">출처</div><div></div></div>`;
// 값 칸: 폰에서는 이름표(ex-k)를 위에 달아 한 줄에 넷
const exCell = (cls, k, v, sub = '') => `<div class="ex-c ex-n ${cls}"><span class="ex-k">${k}</span><span class="ex-v">${v || EX_NA}</span>${sub ? `<span class="ipo-sub">${sub}</span>` : ''}</div>`;

function exRow(x) {
  const open = exS.open.has(x.id);
  return `<div class="ipo-row ex-row${open ? ' open' : ''}" data-id="${esc(x.id)}">
    <div class="ex-line ex-cols">
      <div class="ex-c-tgt"><button type="button" class="ipo-ttl" aria-expanded="${open}">${esc(x.target)}</button>${x.desc ? `<div class="ipo-sub">${esc(x.desc)}</div>` : ''}</div>
      <div class="ex-c-inv"><span class="ex-invn">${x.investor ? esc(x.investor) : EX_NA}</span>${x.type ? `<span class="pe-ds ex-type">${esc(x.type)}</span>` : ''}</div>
      ${exCell('ex-n-in', '투자', x.invAmt != null ? exEok(x.invAmt) : '', x.inv ? exYmTxt(x.inv) : '')}
      ${exCell('ex-n-out', '회수', x.outAmt != null ? exEok(x.outAmt) : '', `${x.out ? exYmTxt(x.out) : ''}${x.status && x.status !== '확정' ? ` ${esc(x.status)}` : ''}${x.unv ? ' <span class="ex-unv">시점 미확인</span>' : ''}`)}
      ${exCell('ex-n-hold', '보유 기간', x.hold != null ? exYr(x.hold) : '')}
      ${exCell('ex-n-moic', 'MOIC', x.moic != null ? `<b>${exX(x.moic)}</b>` : '', x.irr != null ? `IRR ${exPct(x.irr)}` : '')}
      <div class="ex-c-route">${x.route ? esc(x.route) : EX_NA}${x.buyer ? `<div class="ipo-sub">${esc(x.buyer)}</div>` : ''}</div>
      <div class="ex-c-src">${exSrc1(x) || EX_NA}</div>
      <div class="ex-c-chev">${exChev()}</div>
    </div>${open ? exDetail(x) : ''}</div>`;
}

const exBox = (t, body, sub = '') => `<section class="ipo-box"><div class="ipo-box-h">${t}${sub ? `<span class="muted">${sub}</span>` : ''}</div><div class="ipo-box-b">${body}</div></section>`;
const exKv = (k, v) => (v ? `<div class="ipo-kv"><div class="k">${k}</div><div class="v">${v}</div></div>` : '');

function exDetail(x) {
  const deal = [
    exKv('업종', esc(x.sector)),
    exKv('투자자', x.investor ? `${esc(x.investor)}${x.type ? ` <span class="muted">${esc(x.type)}</span>` : ''}` : ''),
    exKv('투자', [x.inv ? exYmTxt(x.inv) : '', x.invAmt != null ? exEok(x.invAmt) : ''].filter(Boolean).join(' ')),
    exKv('회수', [x.out ? exYmTxt(x.out) : '', x.outAmt != null ? exEok(x.outAmt) : '', x.status ? `<span class="muted">${esc(x.status)}</span>` : '', x.unv ? '<span class="ex-unv">시점 미확인</span>' : ''].filter(Boolean).join(' ')),
    exKv('회수 방식', esc(x.route)), exKv('매수자', esc(x.buyer)), exKv('지분', esc(x.stake)),
    exKv('MOIC', x.moic != null ? `${exX(x.moic)}${x.basis ? ` <span class="muted">${esc(exBasis(x.basis))}</span>` : ''}` : ''),
    exKv('IRR', x.irr != null ? exPct(x.irr) : ''), exKv('보유 기간', x.hold != null ? exYr(x.hold) : ''),
  ].join('');
  const src = x.sources.length ? `<ul class="ma-src">${x.sources.map((n) => `<li><span class="muted">${[n.date ? yymd(n.date) : '', esc(n.outlet)].filter(Boolean).join(' ')}</span>${n.url
    ? `<a class="rd-link" href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">${esc(n.title || n.outlet || '원문')}</a>` : `<span>${esc(n.title)}</span>`}</li>`).join('')}</ul>` : '<p class="ipo-p muted">확인 불가</p>';
  return `<div class="ipo-detail"><div class="ipo-two-col">
    <div class="ipo-stack">${exBox('거래', deal)}</div>
    <div class="ipo-stack">${x.note ? exBox('메모', `<p class="ipo-p">${esc(x.note)}</p>`) : ''}${exBox('출처', src, x.sources.length > 1 ? `${x.sources.length}건` : '')}</div>
  </div></div>`;
}

function exBody() {
  if (exS.err) return `<div class="empty">${esc(exS.err)}</div>`;
  const d = exS.data;
  if (!d || !d.items.length) return '<div class="empty">아직 모은 회수 사례가 없습니다.</div>';
  const list = exList();
  if (!list.length) return '<div class="empty">조건에 맞는 사례가 없습니다.</div>';
  const fid = exS.focus; // 시사점 대표 사례를 누르면 그 줄이 뒤쪽이어도 거기까지 펼침
  return `${EX_HEAD}${moreList('exit', list, (x) => exRow(x), { sig: JSON.stringify(exS.f), focus: fid ? (x) => x.id === fid : null })}`;
}

/* ---------- 요약 줄·필터 ---------- */
function exSummary() {
  const d = exS.data; if (!d) return '';
  const old = d.checked && (Date.now() - new Date(`${d.checked}T00:00:00`)) / 864e5 > EX_STALE;
  const list = exList();
  return `${d.checked ? `<span class="${old ? 'ipo-stale' : ''}">기준일 ${yymd(d.checked)}</span>` : ''}<span>사례 <b>${list.length.toLocaleString('ko-KR')}</b>건</span><span>10배 이상 <b>${list.filter((x) => (x.moic ?? 0) >= 10).length.toLocaleString('ko-KR')}</b>건</span>`;
}

const exSeg = (attr, opts, cur) => `<div class="seg">${opts.map(([k, l]) => `<button type="button" data-${attr}="${esc(k)}" class="${cur === k ? 'on' : ''}" aria-pressed="${cur === k}">${esc(l)}</button>`).join('')}</div>`;
const exTgl = (k, label, on, tip) => `<button type="button" class="${on ? 'on' : ''}" data-ex-tgl="${k}" aria-pressed="${on}"${tip ? ` title="${esc(tip)}"` : ''}>${esc(label)}</button>`;
function exFilterHtml() {
  const d = exS.data, f = exS.f;
  const items = d ? d.items : [];
  const types = EX_TYPES.filter((t) => t === f.type || items.some((x) => x.type === t));
  items.forEach((x) => { if (x.type && !types.includes(x.type)) types.push(x.type); });
  const routes = [...new Set(items.map((x) => x.route).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
  if (f.route && !routes.includes(f.route)) routes.unshift(f.route);
  const years = [...new Set(items.map((x) => x.out.slice(0, 4)).filter(Boolean))].sort().reverse();
  if (f.year && !years.includes(f.year)) years.unshift(f.year);
  const opt = (v, l, cur) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(l)}</option>`;
  return `<div class="ipo-filter">
      <div class="ipo-search"><span class="ipo-sic">${ico('search', 'sm')}</span><input class="input" id="ex-q" type="search" placeholder="회사·투자자 검색" value="${esc(f.q)}" autocomplete="off" aria-label="검색"></div>
      <select class="select ex-sel" id="ex-route" aria-label="회수 방식">${opt('', '전체 회수 방식', f.route)}${routes.map((k) => opt(k, k, f.route)).join('')}</select>
      <select class="select ex-sel" id="ex-year" aria-label="회수 연도">${opt('', '전체 연도', f.year)}${years.map((y) => opt(y, `${y}년 회수`, f.year)).join('')}</select>
      <select class="select ex-sel" id="ex-sort" aria-label="정렬">${EX_SORTS.map(([k, l]) => opt(k, l, f.sort)).join('')}</select>
    </div>
    <div class="ipo-filter ex-finf">
      <div class="rd-fing"><span class="rd-finl">조건</span><div class="seg ex-tgls">${exTgl('short', '2～3년 내', f.short, '보유 기간 3.0년 이하, 첫 투자 달부터 회수 달까지')}${exTgl('ten', '10배 이상', f.ten, 'MOIC 10.0배 이상')}</div></div>
      <div class="rd-fing"><span class="rd-finl">투자자</span>${exSeg('ex-type', [['', '전체'], ...types.map((t) => [t, t])], f.type)}</div>
    </div>`;
}

/* ---------- 시사점·후보 칸 ---------- */
const exFoldHead = (k, title, extra, pdfLabel = '전체 보기') => `<div class="card-head"><h2><button type="button" class="cs-cardtog ex-tog" data-ex-fold="${k}" aria-expanded="${exS.fold[k]}" aria-controls="ex-${k}-b">${title}</button>${extra}</h2>
    <div class="act"><button type="button" class="btn sm" data-ex-pdf="${k}">${ico('file', 'sm')}${pdfLabel}</button></div></div>`;
const exPatNo = (s) => { const m = /^유형\s*(\d+)\s*(.*)$/.exec(s); return m ? { no: m[1], name: m[2] } : { no: '', name: s }; };
const exUl = (a) => `<ul class="ex-ul">${a.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;

function exCaseBtn(id) {
  const x = exS.data?.items.find((d) => d.id === id);
  if (!x) return `<span class="ex-case off">${esc(id.split('-')[0])}</span>`; // 사례 표에서 빠진 건은 이름만
  return `<button type="button" class="ex-case" data-ex-case="${esc(id)}">${esc(x.target)}${x.moic != null ? `<span class="ex-case-x">${exX(x.moic)}</span>` : ''}</button>`;
}

function exInsHtml() {
  const s = exS.ins; if (!s || !(s.pats.length || s.common.length)) return '';
  const sum = [s.core != null ? `${s.core.toLocaleString('ko-KR')}건 기준` : '', s.updated ? yymd(s.updated) : ''].filter(Boolean).join(', ');
  const pats = s.pats.map((p, i) => `<article class="ex-pat">
      <div class="ex-pat-top"><span class="pe-ds on">유형 ${i + 1}</span>${p.count != null ? `<span class="ex-pat-n"><b>${p.count.toLocaleString('ko-KR')}</b>건</span>` : ''}</div>
      <h3 class="ex-pat-t">${esc(p.name)}</h3>
      ${p.summary ? `<p class="ex-pat-s" data-ex-more title="${esc(p.summary)}">${esc(p.summary)}</p>` : ''}
      ${p.ex.length ? `<div class="ex-pat-k">대표 사례</div><div class="ex-cases">${p.ex.map(exCaseBtn).join('')}</div>` : ''}
      ${p.sig.length ? `<div class="ex-pat-k">찾는 신호</div>${exUl(p.sig)}` : ''}
    </article>`).join('');
  return `<section class="card ex-fold" id="ex-ins">${exFoldHead('ins', '시사점', sum ? `<span class="cs-cardsum"${s.note ? ` title="${esc(s.note)}"` : ''}>${esc(sum)}</span>` : '')}
    <div class="card-body ex-fold-b" id="ex-ins-b"${exS.fold.ins ? '' : ' hidden'}>
      <div class="ex-two">${s.common.length ? `<div><h3 class="ex-h3">공통점</h3>${exUl(s.common)}</div>` : ''}${s.how.length ? `<div><h3 class="ex-h3">찾는 법</h3>${exUl(s.how)}</div>` : ''}</div>
      ${pats ? `<h3 class="ex-h3">성공 유형</h3><div class="ex-pats">${pats}</div>` : ''}
    </div></section>`;
}

const EX_WORKS = 'https://jwtak.github.io/space-works/';
// 웍스 탭 주소면 앱 안에서 그 탭을 회사 이름으로 찾아 열고(dealDeepGo), 아니면 원문 새 창
function exCandLink(x) {
  if (!x.link) return EX_NA;
  if (x.link.startsWith(`${EX_WORKS}#`)) {
    const tab = x.tab.split(',')[0].replace(/\(.*?\)/g, '').trim() || '웍스';
    const q = x.name.replace(/\(.*?\)/g, '').trim();
    return `<a class="rd-link" href="${esc(`${x.link.slice(EX_WORKS.length)}?q=${encodeURIComponent(q)}`)}">${esc(tab)}</a>`;
  }
  return `<a class="rd-link" href="${esc(x.link)}" target="_blank" rel="noopener noreferrer">${/dart\.fss\.or\.kr/.test(x.link) ? 'DART 원문' : '원문'}</a>`;
}
const exSrcMuted = (t) => esc(t).replace(/\[([^\]]+)\]/g, '<span class="muted">[$1]</span>'); // 숫자 뒤 [출처]는 흐리게
const EX_CHEAD = '<div class="ex-chead ex-ccols"><div>회사</div><div>닮은 유형</div><div>근거</div><div>숫자</div><div>들어갈 구조</div><div>막히는 점</div><div>링크</div></div>';
const exCc = (k, v, cls = '') => `<div class="ex-cc ${cls}"><span class="ex-k">${k}</span>${v || EX_NA}</div>`;
function exCandRow(x) {
  const p = exPatNo(x.pattern);
  return `<div class="ex-crow ex-ccols">
    <div class="ex-cc ex-cc-name"><b>${esc(x.name)}</b>${x.theme ? `<div class="ipo-sub">${esc(x.theme)}</div>` : ''}</div>
    <div class="ex-cc ex-cc-pat">${p.no ? `<b class="ex-cc-no">유형 ${p.no}</b>` : ''}${p.name ? `<div class="ex-cc-pn">${esc(p.name)}</div>` : ''}</div>
    ${exCc('근거', esc(x.why))}${exCc('숫자', exSrcMuted(x.numbers))}${exCc('들어갈 구조', esc(x.structure))}${exCc('막히는 점', esc(x.risk))}
    <div class="ex-cc ex-cc-link">${exCandLink(x)}</div>
  </div>`;
}
function exCandHtml() {
  const c = exS.cands; if (!c || !c.items.length) return '';
  const cav = exS.ins?.cav || [];
  return `<section class="card ex-fold" id="ex-cand">${exFoldHead('cand', `후보<span class="n">${c.items.length}</span>`, c.updated ? `<span class="cs-cardsum">${yymd(c.updated)}</span>` : '')}
    <div class="ex-fold-b ex-cbody" id="ex-cand-b"${exS.fold.cand ? '' : ' hidden'}>
      ${EX_CHEAD}${c.items.map(exCandRow).join('')}
      ${cav.length ? `<div class="ex-cav"><div class="ex-cav-h">유의할 점</div>${exUl(cav)}</div>` : ''}
    </div></section>`;
}
function exDrawTop() {
  const h = exS.host; if (!h || !h.isConnected) return;
  const el = h.querySelector('#ex-top'); if (el) el.innerHTML = exInsHtml() + exCandHtml();
}

// 원문 pdf는 팀 파일함. SharePoint 보기 화면으로(받기 전에 창을 먼저 열어 팝업 차단을 피함, si.js siReport와 같음)
async function exPdf(k) {
  const path = EX_PDF[k]; if (!path) return;
  const w = window.open('', '_blank');
  try {
    const j = await G.get(`/drives/${CFG.teamDrive}/root:/${path.split('/').map(encodeURIComponent).join('/')}:?$select=webUrl`);
    if (w) w.location = j.webUrl; else window.open(j.webUrl, '_blank', 'noopener');
  } catch (e) { if (w) w.close(); toast(e.status === 404 ? '원문 파일을 찾지 못했습니다' : e.message); }
}

// 대표 사례: 거르기를 풀고 그 줄을 펼쳐 보여 줌
function exGoCase(id) {
  const h = exS.host, root = h?.querySelector('#ex-root'); if (!root) return;
  Object.assign(exS.f, { short: false, ten: false, type: '', route: '', year: '', q: '' });
  exS.open.add(id); exS.focus = id;
  const f = root.querySelector('#ex-filter'); if (f) f.innerHTML = exFilterHtml();
  exDraw(); exS.focus = '';
  const row = [...root.querySelectorAll('.ex-row[data-id]')].find((r) => r.dataset.id === id);
  if (row) row.scrollIntoView({ block: 'start', behavior: SMOOTH() });
}

/* ---------- 인사이트(#market/exit/insight): 뜬 업종을 2～3년 전에 알아볼 신호 ----------
   exit_sector_timing.json: updated, ask, basis, lead[], common[{head, detail, evidence[]}],
   sectors[{sector, boom, cases, moic, examples[], signals[{lead '3년 전|2년 전|1년 전', signal, evidence}], missed}],
   misses[{sector, hype, why, lesson}], checklist[{signal, how, source, tab}], now[{sector, horizon, met[], missing[], note}], caveats[].
   근거(evidence)는 글자, 글자 목록, {title, url, outlet, date} 어느 꼴이든 읽는다 */
const XI_LEADS = ['3년 전', '2년 전', '1년 전'];
const exView = () => (/^market\/exit\/insight(\/|$)/.test(route()) ? 'insight' : 'cases');
const xiLead = (v) => { const m = /([1-3])\s*년/.exec(exStr(v)); return m ? `${m[1]}년 전` : ''; };
const xiList = (v) => (Array.isArray(v) ? v : v == null || v === '' ? [] : [v]);
const xiStrs = (v) => xiList(v).map(exStr).filter(Boolean);
const xiEvs = (v) => xiList(v).map((e) => (typeof e === 'string' || typeof e === 'number' ? { t: exStr(e), url: '', outlet: '', date: '' }
  : e && typeof e === 'object' ? { t: exStr(e.title || e.text || e.signal || e.name), url: exHttp(e.url || e.link), outlet: exStr(e.outlet || e.source), date: exDay(e.date) } : null))
  .filter((e) => e && (e.t || e.url));
function exStNorm(raw) {
  const sectors = exArr(raw.sectors).map((s) => ({
    sector: exStr(s.sector), boom: exStr(s.boom), cases: exNum(s.cases), casesTxt: typeof s.cases === 'string' ? exStr(s.cases) : '',
    moic: exNum(s.moic), moicTxt: typeof s.moic === 'string' ? exStr(s.moic) : '',
    ex: xiList(s.examples).map((e) => (typeof e === 'string' ? { id: e.trim(), name: e.trim() } : e && typeof e === 'object' ? { id: exStr(e.id), name: exStr(e.name || e.target) } : null)).filter((e) => e && (e.id || e.name)),
    sig: exArr(s.signals).map((g) => ({ lead: xiLead(g.lead), signal: exStr(g.signal), ev: xiEvs(g.evidence) })).filter((g) => g.signal),
    missed: xiStrs(s.missed),
  })).filter((s) => s.sector);
  return {
    updated: exDay(raw.updated), ask: exStr(raw.ask), basis: exStr(raw.basis), lead: xiStrs(raw.lead), sectors,
    common: exArr(raw.common).map((c) => ({ head: exStr(c.head), detail: exStr(c.detail), ev: xiEvs(c.evidence) })).filter((c) => c.head),
    misses: exArr(raw.misses).map((m) => ({ sector: exStr(m.sector), hype: exStr(m.hype), why: exStr(m.why), lesson: exStr(m.lesson) })).filter((m) => m.sector),
    check: exArr(raw.checklist).map((c) => ({ signal: exStr(c.signal), how: exStr(c.how), source: exStr(c.source), tab: exStr(c.tab) })).filter((c) => c.signal),
    now: exArr(raw.now).map((n) => ({ sector: exStr(n.sector), horizon: exStr(n.horizon), met: xiStrs(n.met), missing: xiStrs(n.missing), note: exStr(n.note),
      cos: exArr(n.companies).map((c) => ({ name: exStr(c.name), listed: exStr(c.listed), role: exStr(c.role), ours: exStr(c.ours), link: exStr(c.link) })).filter((c) => c.name) })).filter((n) => n.sector),
    cav: xiStrs(raw.caveats),
  };
}
const xiSave = () => viewSet('exit.xi', { c: [...exS.xi.c], s: [...exS.xi.s], ...exS.xi.fold });

// 웍스 탭 이름(예 '벤처투자', '딜소싱 › 상장 준비', '#market/vc') → 그 탭 주소. 쉼표로 여럿이면 링크 여럿
const XI_MK = { 시장지표: '#market', 'Pre-IPO': '#market/preipo', PE동향: '#market/pe', 'M&A거래': '#market/ma', 회수사례: '#market/exit', 인사이트: '#market/exit/insight', 벤처투자: '#market/vc', LP동향: '#market/lp', LP대체투자: '#market/lp', 큰손투자: '#market/lp', 정책자금: '#market/policy',
  회수시간: '#market/preipo/time', 락업: '#market/preipo/lock', 심사현황: '#market/preipo/review', 공모가: '#market/preipo/price', 상장후주가: '#market/preipo/after' };
function xiTabHref(name) {
  const n = name.replace(/\s+/g, '');
  if (XI_MK[n]) return XI_MK[n];
  if (typeof DEAL_SCREENS === 'object') { const k = Object.keys(DEAL_SCREENS).find((d) => DEAL_SCREENS[d][0].replace(/\s+/g, '') === n); if (k) return `#deals/${k}`; }
  const c = Object.keys(CRUMB).find((k) => CRUMB[k].replace(/\s+/g, '') === n);
  return c ? `#${c}` : '';
}
// 주소 → 탭 이름(#market → 시장 지표, #deals/sector → 섹터). 못 찾으면 주소 그대로
function xiTabName(h) {
  const m = Object.keys(XI_MK).find((k) => XI_MK[k] === h);
  if (m) return { 시장지표: '시장 지표', PE동향: 'PE 동향', 'M&A거래': 'M&A 거래', 회수사례: '회수 사례', LP동향: 'LP 동향', 회수시간: '회수 시간', 심사현황: '심사 현황', 상장후주가: '상장 후 주가' }[m] || m;
  const d = /^#deals\/(\w+)/.exec(h);
  if (d && typeof DEAL_SCREENS === 'object' && DEAL_SCREENS[d[1]]) return DEAL_SCREENS[d[1]][0];
  const c = h.slice(1).split(/[/?]/)[0];
  return CRUMB[c] || h.slice(1);
}
function xiTabs(t) {
  return t.split(/[,，]/).map((p) => p.trim()).filter(Boolean).map((p) => {
    if (p.startsWith(`${EX_WORKS}#`)) p = p.slice(EX_WORKS.length);
    if (/^#[\w/?=&.-]+$/.test(p)) return `<a class="rd-link" href="${esc(p)}">${esc(xiTabName(p))}</a>`;
    const name = p.split(/[›>]/).map((s) => s.trim()).filter(Boolean).pop() || p, href = xiTabHref(name);
    return href ? `<a class="rd-link" href="${esc(href)}">${esc(name)}</a>` : esc(p);
  }).join('<br>');
}

const xiEvHtml = (evs) => (evs.length ? `<ul class="ex-ul xi-ev">${evs.map((e) => {
  const meta = [e.date ? yymd(e.date) : '', e.outlet].filter(Boolean).map(esc).join(' ');
  const body = e.url ? `<a class="rd-link" href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">${esc(e.t || e.outlet || '원문')}</a>` : exSrcMuted(e.t);
  return `<li>${body}${meta && (e.url || e.t) ? ` <span class="muted">${meta}</span>` : ''}</li>`;
}).join('')}</ul>` : '');
// 대표 사례: 사례 표에 있으면(id나 이름) 누르면 사례 칸에서 그 줄을 펼침
function xiCase(e) {
  const x = exS.data?.items.find((d) => (e.id && d.id === e.id) || (e.name && d.target === e.name));
  if (!x) return `<span class="ex-case off">${esc(e.name || e.id)}</span>`;
  return `<button type="button" class="ex-case" data-xi-case="${esc(x.id)}">${esc(x.target)}${x.moic != null ? `<span class="ex-case-x">${exX(x.moic)}</span>` : ''}</button>`;
}
const xiFoldHead = (k, title, n) => `<div class="card-head"><h2><button type="button" class="cs-cardtog ex-tog" data-xi-fold="${k}" aria-expanded="${exS.xi.fold[k]}" aria-controls="xi-${k}-b">${title}${n ? `<span class="n">${n}</span>` : ''}</button></h2></div>`;
const xiFoldSec = (k, title, n, body, cls = '') => `<section class="card xi-sec ${cls}">${xiFoldHead(k, title, n)}<div class="xi-fb" id="xi-${k}-b"${exS.xi.fold[k] ? '' : ' hidden'}>${body}</div></section>`;
const xiCasesTxt = (s) => [s.cases != null ? `사례 ${s.cases.toLocaleString('ko-KR')}건` : s.casesTxt, s.moic != null ? `MOIC ${exX(s.moic)}` : s.moicTxt].filter(Boolean).join(', ');
// 글 끝 [출처]는 화면에서 빼고 툴팁으로(빽빽함 줄이기, 12/18 사용자 '글이 많아 가독성 떨어짐')
const xiPlain = (t) => t.replace(/\s*\[[^\]]*\]/g, '').trim() || t;
const xiLi = (t) => `<li${xiPlain(t) !== t ? ` title="${esc(t)}"` : ''}>${esc(xiPlain(t))}</li>`;

// 결론: lead 2～3줄만(대표님 말씀 줄은 12/18 사용자 요청으로 뺌, basis는 화면 설명으로)
function xiLeadHtml(s) {
  if (!s.lead.length) return '';
  return `<section class="card xi-lead"><div class="card-head"><h2>결론</h2></div>
    <div class="card-body"><ol class="xi-lead-ol">${s.lead.map((t) => `<li>${esc(t)}</li>`).join('')}</ol></div></section>`;
}

// 지금 볼 업종: 업종(기간, 관련 회사) | 맞은 신호 | 아직 없는 신호. 회사는 웍스에 있으면 그 화면으로
const XI_OURS = { 파이프라인: 'pipeline', 딥테크: 'deep', 소비재: 'cons', 팩트시트: 'facts', 섹터: 'sector', SI타깃: 'si', CVC: 'cvc', 상장준비: 'yesim' };
function xiCoHref(c) {
  if (c.link) { const l = c.link.startsWith(`${EX_WORKS}#`) ? c.link.slice(EX_WORKS.length) : c.link; if (/^#[\w/?=&%.-]+$/.test(l) || /^https?:\/\//.test(l)) return l; }
  const k = XI_OURS[c.ours.replace(/\s+/g, '')];
  return k ? `#deals/${k}?q=${encodeURIComponent(c.name)}` : '';
}
function xiCo(c) {
  const href = xiCoHref(c), tip = [c.listed, c.role, c.ours ? `웍스 ${c.ours}` : ''].filter(Boolean).join(', ');
  const listed = c.listed === '상장', mine = !!c.ours || href.startsWith('#'); // 웍스 주소가 있으면 우리 데이터에 있는 회사(상장 준비, 오너기업, 투자 라운드 등)
  const inner = `${esc(c.name)}${listed ? '<span class="xi-co-l">상장</span>' : ''}`; // 비상장이 기본이라 상장만 표시
  const cls = `xi-co${mine ? ' ours' : listed ? ' listed' : ''}`;
  if (!href) return `<span class="${cls}" title="${esc(tip)}">${inner}</span>`;
  const ext = /^https?:/.test(href);
  return `<a class="${cls}" href="${esc(href)}" title="${esc(tip)}"${ext ? ' target="_blank" rel="noopener noreferrer"' : ''}>${inner}</a>`;
}
function xiNowHtml(s) {
  if (!s.now.length) return '';
  const list = (a, cls) => (a.length ? `<ul class="xi-ck ${cls}">${a.map(xiLi).join('')}</ul>` : EX_NA);
  const row = (n) => `<div class="xi-tr xi-ncols">
      <div class="xi-c-name">
        <div class="xi-n-h"><b>${esc(n.sector)}</b>${n.horizon ? `<span class="pe-ds on">${esc(n.horizon)}</span>` : ''}</div>
        ${n.note ? `<p class="xi-note" data-xi-more title="${esc(n.note)}">${esc(xiPlain(n.note))}</p>` : ''}
        ${n.cos.length ? `<div class="xi-cos">${n.cos.map(xiCo).join('')}</div>` : ''}
      </div>
      <div class="xi-c"><span class="xi-k">맞은 신호</span><div class="xi-v">${list(n.met, 'xi-met')}</div></div>
      <div class="xi-c"><span class="xi-k">아직 없는 신호</span><div class="xi-v">${list(n.missing, 'xi-mis')}</div></div>
    </div>`;
  return `<section class="card xi-sec xi-now"><div class="card-head"><h2>지금 볼 업종<span class="n">${s.now.length}</span></h2></div>
    <div class="xi-th xi-ncols"><div>업종</div><div>맞은 신호</div><div>아직 없는 신호</div></div>${s.now.map(row).join('')}</section>`;
}

const XI_SHEAD = `<div class="xi-th xi-scols"><div>업종</div>${XI_LEADS.map((l) => `<div>${l}</div>`).join('')}<div>뜬 해</div><div></div></div>`;
function xiSecRow(s, i) {
  const k = String(i), open = exS.xi.s.has(k);
  const cell = (l) => { const g = s.sig.filter((x) => x.lead === l); return `<div class="xi-c xi-c-sig${g.length ? '' : ' none'}"><span class="xi-k">${l}</span><div class="xi-v">${g.length ? g.map((x) => `<div class="xi-sg">${esc(x.signal)}</div>`).join('') : EX_NA}</div></div>`; };
  const sub = xiCasesTxt(s);
  return `<div class="ipo-row xi-srow${open ? ' open' : ''}" data-xi-s="${k}">
    <div class="ex-line xi-scols">
      <div class="xi-c-name"><button type="button" class="ipo-ttl" aria-expanded="${open}">${esc(s.sector)}</button>${sub ? `<div class="xi-sub">${esc(sub)}</div>` : ''}</div>
      ${XI_LEADS.map(cell).join('')}
      <div class="xi-c xi-c-boom"><span class="xi-k">뜬 해</span><div class="xi-v">${s.boom ? esc(s.boom) : EX_NA}</div></div>
      <div class="ex-c-chev">${exChev()}</div>
    </div>${open ? xiSecDetail(s) : ''}</div>`;
}
function xiSecDetail(s) {
  const order = [...XI_LEADS, ''];
  const sig = [...s.sig].sort((a, b) => order.indexOf(a.lead) - order.indexOf(b.lead)).map((g) => `<div class="xi-sd">
      <div class="xi-sd-h">${g.lead ? `<span class="pe-ds on">${g.lead}</span>` : ''}<span class="xi-sd-t">${esc(g.signal)}</span></div>${xiEvHtml(g.ev)}</div>`).join('');
  return `<div class="ipo-detail"><div class="ipo-two-col">
    <div class="ipo-stack">${exBox('신호', sig || '<p class="ipo-p muted">확인 불가</p>')}</div>
    <div class="ipo-stack">${s.ex.length ? exBox('대표 사례', `<div class="ex-cases">${s.ex.map(xiCase).join('')}</div>`) : ''}${s.missed.length ? exBox('놓친 점', exUl(s.missed)) : ''}</div>
  </div></div>`;
}
const xiSecHtml = (s) => (s.sectors.length ? xiFoldSec('sig', '업종별 신호', s.sectors.length, `${XI_SHEAD}${s.sectors.map(xiSecRow).join('')}`) : '');
function xiCommonHtml(s) {
  if (!s.common.length) return '';
  return xiFoldSec('common', '공통점', s.common.length, `<div class="xi-acc">${s.common.map((c, i) => {
    const k = String(i), open = exS.xi.c.has(k);
    return `<div class="xi-ai${open ? ' open' : ''}"><button type="button" class="xi-ah" data-xi-c="${k}" aria-expanded="${open}"><span class="xi-ht">${esc(c.head)}</span>${exChev()}</button>
      <div class="xi-ab"${open ? '' : ' hidden'}>${c.detail ? `<p class="ipo-p">${esc(c.detail)}</p>` : ''}${xiEvHtml(c.ev)}</div></div>`;
  }).join('')}</div>`);
}
function xiCheckHtml(s) {
  if (!s.check.length) return '';
  const row = (c) => `<div class="xi-tr xi-kcols">
      <div class="xi-c-name"><b>${esc(c.signal)}</b></div>
      <div class="xi-c"><span class="xi-k">확인법</span><div class="xi-v">${c.how ? esc(c.how) : EX_NA}</div></div>
      <div class="xi-c"><span class="xi-k">출처</span><div class="xi-v">${c.source ? esc(c.source) : EX_NA}</div></div>
      <div class="xi-c"><span class="xi-k">웍스 탭</span><div class="xi-v">${c.tab ? xiTabs(c.tab) : EX_NA}</div></div>
    </div>`;
  return xiFoldSec('check', '체크리스트', s.check.length, `<div class="xi-th xi-kcols"><div>신호</div><div>확인법</div><div>출처</div><div>웍스 탭</div></div>${s.check.map(row).join('')}`);
}
function xiMissHtml(s) {
  if (!s.misses.length) return '';
  const row = (m) => `<div class="xi-tr xi-mcols">
      <div class="xi-c-name"><b>${esc(m.sector)}</b></div>
      <div class="xi-c"><span class="xi-k">기대</span><div class="xi-v">${m.hype ? esc(m.hype) : EX_NA}</div></div>
      <div class="xi-c"><span class="xi-k">안 뜬 이유</span><div class="xi-v">${m.why ? esc(m.why) : EX_NA}</div></div>
      <div class="xi-c"><span class="xi-k">교훈</span><div class="xi-v">${m.lesson ? esc(m.lesson) : EX_NA}</div></div>
    </div>`;
  return xiFoldSec('miss', '안 뜬 업종', s.misses.length, `<div class="xi-th xi-mcols"><div>업종</div><div>기대</div><div>안 뜬 이유</div><div>교훈</div></div>${s.misses.map(row).join('')}`);
}
const xiCavHtml = (s) => (s.cav.length ? xiFoldSec('cav', '한계', 0, `<div class="card-body">${exUl(s.cav)}</div>`) : '');
function xiHtml() {
  const s = exS.st;
  const parts = s ? [xiLeadHtml(s), xiNowHtml(s), xiSecHtml(s), xiCommonHtml(s), xiCheckHtml(s), xiMissHtml(s), xiCavHtml(s)].join('') : '';
  return parts || '<section class="card"><div class="empty">준비 중</div></section>';
}
function xiSummary() {
  const s = exS.st; if (!s) return '';
  return `${s.updated ? `<span>기준일 ${yymd(s.updated)}</span>` : ''}${s.sectors.length ? `<span>업종 <b>${s.sectors.length.toLocaleString('ko-KR')}</b>개</span>` : ''}${s.now.length ? `<span>지금 볼 업종 <b>${s.now.length.toLocaleString('ko-KR')}</b>개</span>` : ''}`;
}
function xiDraw() {
  const h = exS.host; if (!h || !h.isConnected) return;
  const sum = h.querySelector('#ex-sum'), b = h.querySelector('#xi-body');
  if (sum) sum.innerHTML = xiSummary();
  if (b) b.innerHTML = xiHtml();
}
function xiBind(root) {
  root.addEventListener('click', (ev) => {
    const t = ev.target;
    if (t.closest('#ex-ref')) { exLoad(true).then(xiDraw).catch((e) => toast(e.message)); return; }
    const fb = t.closest('[data-xi-fold]');
    if (fb) {
      const k = fb.dataset.xiFold, open = !exS.xi.fold[k]; exS.xi.fold[k] = open;
      fb.setAttribute('aria-expanded', String(open));
      const b = root.querySelector(`#xi-${k}-b`); if (b) b.hidden = !open;
      xiSave(); return;
    }
    const cb = t.closest('[data-xi-c]');
    if (cb) {
      const k = cb.dataset.xiC, open = !exS.xi.c.has(k);
      if (open) exS.xi.c.add(k); else exS.xi.c.delete(k);
      cb.setAttribute('aria-expanded', String(open)); cb.parentElement.classList.toggle('open', open);
      const b = cb.nextElementSibling; if (b) b.hidden = !open;
      xiSave(); return;
    }
    const mo = t.closest('[data-xi-more]'); if (mo) { mo.classList.toggle('full'); return; }
    const kc = t.closest('[data-xi-case]');
    if (kc) { // 사례 칸으로 가서 그 줄을 펼침(홈 카드와 같은 길)
      const id = kc.dataset.xiCase;
      exS.open.add(id); exS.focus = id; exS.jump = true;
      Object.assign(exS.f, { short: false, ten: false, type: '', route: '', year: '', q: '' });
      exViewSave(); moreReset('exit');
      location.hash = '#market/exit'; return;
    }
    if (t.closest('a, .ipo-detail')) return;
    const row = t.closest('.xi-srow[data-xi-s]'); if (!row) return;
    const k = row.dataset.xiS, s = exS.st?.sectors[+k]; if (!s) return;
    if (exS.xi.s.has(k)) exS.xi.s.delete(k); else exS.xi.s.add(k);
    xiSave();
    const html = xiSecRow(s, +k);
    (typeof swapKeepFocus === 'function' ? swapKeepFocus(row, html) : (row.outerHTML = html));
  });
}
// 회수 사례 아래 하위 탭 줄(market.js가 탭 줄 아래에 끼움)
const EX_SUBS = [['cases', '사례'], ['insight', '인사이트']];
const exSubTabs = () => { const v = exView(); return `<div class="deal-sub" role="tablist">${EX_SUBS.map(([k, t]) => `<button type="button" role="tab" data-mx="${k}" aria-selected="${v === k}" class="${v === k ? 'on' : ''}">${t}</button>`).join('')}</div>`; };
const exSubHash = (k) => (k === 'insight' ? '#market/exit/insight' : '#market/exit');
const exLastSub = () => (viewGet('exit.sub', 'cases') === 'insight' ? 'insight' : 'cases');

/* ---------- 그리기 ---------- */
function exDraw() {
  const h = exS.host; if (!h || !h.isConnected) return;
  const set = (sel, html) => { const el = h.querySelector(sel); if (el) el.innerHTML = html; };
  set('#ex-sum', exSummary());
  set('#ex-body', exBody());
  exViewSave();
}

function exBind(root) {
  root.addEventListener('click', (ev) => {
    const t = ev.target;
    const fb = t.closest('[data-ex-fold]');
    if (fb) {
      const k = fb.dataset.exFold, open = !exS.fold[k]; exS.fold[k] = open;
      fb.setAttribute('aria-expanded', String(open));
      const b = root.querySelector(`#ex-${k}-b`); if (b) b.hidden = !open;
      exViewSave(); return;
    }
    const pb = t.closest('[data-ex-pdf]'); if (pb) { exPdf(pb.dataset.exPdf); return; }
    const cb = t.closest('[data-ex-case]'); if (cb) { exGoCase(cb.dataset.exCase); return; }
    const mo = t.closest('[data-ex-more]'); if (mo) { mo.classList.toggle('full'); return; }
    if (t.closest('#ex-top')) return;
    const tg = t.closest('[data-ex-tgl]');
    if (tg) { const k = tg.dataset.exTgl; exS.f[k] = !exS.f[k]; tg.classList.toggle('on', exS.f[k]); tg.setAttribute('aria-pressed', exS.f[k]); exDraw(); return; }
    const kb = t.closest('[data-ex-type]');
    if (kb) { exS.f.type = kb.dataset.exType; root.querySelectorAll('[data-ex-type]').forEach((b) => { b.classList.toggle('on', b === kb); b.setAttribute('aria-pressed', b === kb); }); exDraw(); return; }
    if (t.closest('#ex-ref')) {
      exLoad(true).then(() => { const f = root.querySelector('#ex-filter'); if (f) f.innerHTML = exFilterHtml(); exDrawTop(); exDraw(); }).catch((e) => toast(e.message));
      return;
    }
    if (t.closest('a, input, select, .ipo-detail')) return;
    const row = t.closest('.ex-row[data-id]'); if (!row) return;
    const id = row.dataset.id, x = exS.data?.items.find((d) => d.id === id); if (!x) return;
    if (exS.open.has(id)) exS.open.delete(id); else exS.open.add(id);
    exViewSave();
    (typeof swapKeepFocus === 'function' ? swapKeepFocus(row, exRow(x)) : (row.outerHTML = exRow(x)));
  });
  root.addEventListener('change', (ev) => {
    const m = { 'ex-route': 'route', 'ex-year': 'year', 'ex-sort': 'sort' }[ev.target.id];
    if (m) { exS.f[m] = ev.target.value; exDraw(); }
  });
  root.addEventListener('input', (ev) => { if (ev.target.id === 'ex-q') { exS.f.q = ev.target.value; exDraw(); } });
}

async function renderExit(host) {
  exS.host = host;
  const r = route();
  if (/^market\/exit\//.test(r) && exView() !== 'insight') history.replaceState(history.state, '', '#market/exit'); // 모르는 칸 주소는 사례로
  exS.view = exView(); viewSet('exit.sub', exS.view);
  if (exS.view === 'insight') {
    host.innerHTML = `<div class="ipo-page ma-page ex-page xi-page" id="ex-root">
    <div class="ipo-top"><div class="ipo-sumrow" id="ex-sum">${xiSummary()}</div>
      ${infoBtn('market/exit')}
      <button class="btn ghost" type="button" id="ex-ref">${ico('refresh', 'sm')}새로고침</button></div>
    <div class="xi-body" id="xi-body">${exS.at ? xiHtml() : '<section class="card"><div class="empty">불러오는 중…</div></section>'}</div></div>`;
    xiBind(host.querySelector('#ex-root'));
    try { await exLoad(); } catch (e) { toast(e.message); }
    if (exS.host === host && host.isConnected && exS.view === 'insight') xiDraw();
    return;
  }
  host.innerHTML = `<div class="ipo-page ma-page ex-page" id="ex-root">
    <div class="ipo-top"><div class="ipo-sumrow" id="ex-sum">${exSummary()}</div>
      ${infoBtn('market/exit')}
      <button class="btn ghost" type="button" id="ex-ref">${ico('refresh', 'sm')}새로고침</button></div>
    <div class="ex-top" id="ex-top">${exInsHtml()}${exCandHtml()}</div>
    <section class="card ipo-card">
      <div id="ex-filter">${exFilterHtml()}</div>
      <div class="ex-body" id="ex-body"><div class="empty">불러오는 중…</div></div>
    </section></div>`;
  const root = host.querySelector('#ex-root');
  exBind(root);
  try { await exLoad(); }
  catch (e) {
    const b = exS.host === host && host.querySelector('#ex-body');
    if (b) b.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
    return;
  }
  if (exS.host !== host || !host.isConnected) return;
  root.querySelector('#ex-filter').innerHTML = exFilterHtml(); // 회수 방식·연도 목록은 자료를 읽은 뒤에
  exDrawTop();
  exDraw();
  if (exS.jump) { // 홈 카드나 인사이트 대표 사례에서 옴: 그 줄로
    exS.jump = false;
    const fid = exS.focus; exS.focus = '';
    const o = (fid && [...root.querySelectorAll('.ex-row[data-id]')].find((x) => x.dataset.id === fid)) || root.querySelector('.ex-row.open');
    if (o) o.scrollIntoView({ block: 'center' });
  }
}

/* ---------- 홈 카드: 최근 1년 회수 가운데 MOIC 높은 5건(1년 안 사례가 3건 안 되면 전체에서) ---------- */
async function exitHomeBlock() {
  await exLoad();
  const d = exS.data; if (!d || !d.items.length) return '';
  const base = d.checked || today();
  const cut = `${+base.slice(0, 4) - 1}-${base.slice(5, 7)}`;
  let pool = d.items.filter((x) => x.moic != null && x.out >= cut);
  if (pool.length < 3) pool = d.items.filter((x) => x.moic != null);
  const top = [...pool].sort(EX_CMP.moic).slice(0, EX_HOME_N);
  if (!top.length) return '';
  const rows = top.map((x) => `<li class="click" data-ex-go="${esc(x.id)}"><div class="t"><div class="ttl">${esc(x.target)}</div>
      <div class="meta">${[x.investor, x.hold != null ? `보유 ${exYr(x.hold)}` : '', x.out ? `${exYmTxt(x.out)} 회수` : ''].filter(Boolean).map(esc).join(' <span class="ex-sep"></span>')}</div></div>
      <b class="ex-hm">${exX(x.moic)}</b></li>`).join('');
  return `<section class="card ex-home" id="home-exit"><div class="card-head"><h2>회수 사례</h2><a class="btn sm act" href="#market/exit">전체 보기</a></div>
    <div class="card-body" style="padding-top:0"><ul class="list">${rows}</ul></div></section>`;
}
// 홈 카드 줄을 누르면 회수 사례 탭에서 그 줄을 펼쳐 보여 준다(거르기를 풀어 꼭 보이게)
function exitHomeBind(root) {
  root?.addEventListener('click', (ev) => {
    const li = ev.target.closest('[data-ex-go]'); if (!li) return;
    exS.open.add(li.dataset.exGo);
    Object.assign(exS.f, { short: false, ten: false, type: '', route: '', year: '', q: '' });
    exS.jump = true; exViewSave(); moreReset('exit');
    location.hash = '#market/exit';
  });
}

/* ---------- 화면 설명(ⓘ) ---------- */
function exInfo() {
  const d = exS.data, c = d?.criteria || {};
  const since = c.since ? `${c.since.slice(0, 4)}년 ${+c.since.slice(5, 7) || 1}월` : '2023년';
  return {
    title: '회수 사례',
    asof: `${d?.checked ? `기준일 ${d.checked}` : '기준일 –'}, 출처 딜 기사, DART 공시`,
    rows: [
      ['무엇인가', [
        `${since} 이후 투자해 ${c.maxHold ?? 4}년 안에 MOIC ${c.minMoic ?? 3}배 이상으로 회수한 국내 사례입니다. MOIC ${c.always ?? 10}배 이상은 보유 기간과 상관없이 넣습니다.`,
        '상장사, PE, VC, CVC, 개인 투자자의 지분 매각, IPO 뒤 매도, 블록딜, 자사주 매입을 기사와 공시에서 모읍니다.',
      ]],
      ['어떻게 보나', [
        '기본은 MOIC 높은 순입니다. 2～3년 내는 보유 기간 3.0년 이하, 10배 이상은 MOIC 10.0배 이상만 남깁니다.',
        'MOIC는 회수 금액을 투자 금액으로 나눈 값이고, 기사에 배수만 나온 사례는 기사 값을 씁니다. 근거는 행을 펼치면 보입니다.',
        '보유 기간은 첫 투자 달부터 회수 달까지입니다. 나눠 투자한 사례는 첫 투자 달을 씁니다.',
        '회수 아래 계약, 진행은 아직 대금을 다 받지 않은 거래입니다. 시점 미확인은 회수 달을 공시나 기사 원문으로 확인하지 못한 사례입니다.',
        '행을 누르면 매수자, 지분, 메모와 출처 기사가 나옵니다.',
        '자료는 일주일에 한 번 새로 만듭니다. 기준일이 8일 넘게 지나면 빨간 글씨로 표시합니다.',
      ]],
      ['시사점과 후보', [
        '시사점은 모은 사례를 같은 거래끼리 묶고 해외 회사와 보유 20년 이상을 뺀 뒤 공통점과 성공 유형으로 나눈 것입니다. 대표 사례를 누르면 아래 표에서 그 사례를 펼칩니다.',
        '후보는 지금 웍스 딜소싱 탭과 DART 타법인출자 현황에서 성공 유형과 닮은 회사를 고른 것입니다. 링크는 그 회사가 있는 웍스 탭이나 공시 원문으로 갑니다.',
        '전체 보기는 팀 파일함 _웍스/회수 사례의 원문 노트 pdf를 엽니다. 시사점과 후보는 시장동향 담당이 새로 만들 때 바뀝니다.',
      ]],
      ['인사이트', [
        '회수가 몰린 업종마다 뜨기 3년 전, 2년 전, 1년 전에 보였던 신호를 모은 칸입니다. 맨 위 결론 아래에 지금 같은 신호가 보이는 업종과 관련 회사가 있고, 회사 이름은 웍스에 있으면 그 화면으로 갑니다.',
        '업종별 신호 줄을 누르면 신호별 근거와 대표 사례가 나오고, 대표 사례를 누르면 사례 칸에서 그 줄을 펼칩니다. 신호 끝 출처는 글자에 마우스를 올리면 보입니다.',
        '체크리스트의 웍스 탭 링크는 그 신호를 확인할 수 있는 탭으로 갑니다. 공통점, 체크리스트, 안 뜬 업종, 한계는 제목을 눌러 접고 폅니다.',
        ...(exS.st?.basis ? [`기준: ${exS.st.basis}`] : []),
      ]],
    ],
  };
}
TAB_INFO['market/exit'] = exInfo();
