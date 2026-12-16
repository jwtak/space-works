/* UNIVERSE WORKS — 시장동향 › 회수 사례 (#market/exit, 2026-12-16 배청준 대표님 요청)
   짧게 들고 크게 판 회수 사례(2023년 이후 투자, 보유 4년 이하, MOIC 3배 이상. 10배 이상은 보유 기간 무관)를 MOIC 높은 순으로.
   자료는 시장동향 담당 수집기가 회사 OneDrive SPACE WORKS/data/exit_cases.json 에 올린다(이 화면은 읽기만, 형식은 아래 exNorm).
   진입: renderExit(host) — market.js 탭 줄 아래 #mk-host 안에만 그린다. 홈 카드는 exitHomeBlock()(app.js가 #home-exit 자리에 끼움).
   ma.js와 같은 틀: ipo.css(요약 줄·필터·펼친 행·상자), radar.css(.rd-fing·.rd-finl·.rd-link), pe.css(.pe-ds), ma.css(.ma-src) */

const EX_FILE = 'data/exit_cases.json';
const EX_TTL = 5 * 60000;
const EX_STALE = 8; // 주 1회 갱신이라 기준일이 8일 넘게 지나면 빨간 글씨
const EX_TYPES = ['상장사', 'PE', 'VC', 'CVC', '개인', '기타'];
const EX_SORTS = [['moic', 'MOIC 높은 순'], ['recent', '최근 회수 순'], ['hold', '보유 짧은 순'], ['amt', '회수 금액 큰 순']];
const EX_HOME_N = 5;

const exS = (() => {
  const v = viewGet('exit', null) || {};
  const s = (k) => (typeof v[k] === 'string' ? v[k] : '');
  return {
    data: null, err: '', at: 0, loading: null, host: null,
    f: { short: v.short === true, ten: v.ten === true, type: s('type'), route: s('route'), year: /^\d{4}$/.test(v.year) ? v.year : '', sort: EX_SORTS.some(([k]) => k === v.sort) ? v.sort : 'moic', q: s('q') },
    open: new Set(Array.isArray(v.open) ? v.open : []),
  };
})();
const exViewSave = () => viewSet('exit', { ...exS.f, open: [...exS.open] });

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

// 파일이 아직 없으면(첫 실행 전) 오류가 아니라 '자료 없음'
function exLoad(force) {
  if (!force && exS.at && Date.now() - exS.at < EX_TTL) return Promise.resolve();
  exS.loading ||= (async () => {
    let d = null, err = '';
    try {
      const r = await STORE.readText(EX_FILE);
      if (r.text) {
        let raw = null;
        try { raw = JSON.parse(r.text); } catch { err = '회수 사례 자료 형식이 올바르지 않습니다'; }
        if (raw && typeof raw === 'object' && !Array.isArray(raw)) d = exNorm(raw);
        else if (!err) err = '회수 사례 자료 형식이 올바르지 않습니다';
      }
    } catch (e) { if (e.status !== 404) err = e.message || '자료를 읽지 못했습니다'; }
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
      ${exCell('ex-n-out', '회수', x.outAmt != null ? exEok(x.outAmt) : '', `${x.out ? exYmTxt(x.out) : ''}${x.status && x.status !== '확정' ? ` ${esc(x.status)}` : ''}`)}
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
    exKv('회수', [x.out ? exYmTxt(x.out) : '', x.outAmt != null ? exEok(x.outAmt) : '', x.status ? `<span class="muted">${esc(x.status)}</span>` : ''].filter(Boolean).join(' ')),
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
  return `${EX_HEAD}${moreList('exit', list, (x) => exRow(x), { sig: JSON.stringify(exS.f) })}`;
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
    const tg = t.closest('[data-ex-tgl]');
    if (tg) { const k = tg.dataset.exTgl; exS.f[k] = !exS.f[k]; tg.classList.toggle('on', exS.f[k]); tg.setAttribute('aria-pressed', exS.f[k]); exDraw(); return; }
    const kb = t.closest('[data-ex-type]');
    if (kb) { exS.f.type = kb.dataset.exType; root.querySelectorAll('[data-ex-type]').forEach((b) => { b.classList.toggle('on', b === kb); b.setAttribute('aria-pressed', b === kb); }); exDraw(); return; }
    if (t.closest('#ex-ref')) {
      exLoad(true).then(() => { const f = root.querySelector('#ex-filter'); if (f) f.innerHTML = exFilterHtml(); exDraw(); }).catch((e) => toast(e.message));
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
  host.innerHTML = `<div class="ipo-page ma-page ex-page" id="ex-root">
    <div class="ipo-top"><div class="ipo-sumrow" id="ex-sum">${exSummary()}</div>
      ${infoBtn('market/exit')}
      <button class="btn ghost" type="button" id="ex-ref">${ico('refresh', 'sm')}새로고침</button></div>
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
  exDraw();
  const o = root.querySelector('.ex-row.open'); if (o && exS.jump) { exS.jump = false; o.scrollIntoView({ block: 'center' }); }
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
        '회수 아래 계약, 진행은 아직 대금을 다 받지 않은 거래입니다.',
        '행을 누르면 매수자, 지분, 메모와 출처 기사가 나옵니다.',
        '자료는 일주일에 한 번 새로 만듭니다. 기준일이 8일 넘게 지나면 빨간 글씨로 표시합니다.',
      ]],
    ],
  };
}
TAB_INFO['market/exit'] = exInfo();
