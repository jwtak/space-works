/* UNIVERSE WORKS — 시장동향 › 정부 발표 (#market/gov, 2026-12-18 사용자 "금융위, 중기부, 우주항공청 등 정부 발표 가운데 우리 사업과 닿는 것")
   데일리 리포트 '정책·예산' 칸과 같은 자료. 시장동향 담당이 회사 OneDrive SPACE WORKS/data/policy_news.json 에 같은 경로로 덮어쓴다(이 화면은 읽기만).
     {updated:"YYYY-MM-DD HH:MM", items[{id, date:"YYYY-MM-DD", ministry, title, url, areas[], points[](핵심 숫자 문장 1～3개), why(우리에게 뜻 한 줄), importance 1～3}]}
   위: 최근 7일 importance 3 카드(없으면 30일 안 최근 셋). 아래: 날짜순 목록, 부처·분야 칩과 검색. 줄은 날짜, 부처, 제목(원문 링크), 우리에게 뜻만 보이고 points는 펼쳐서.
   진입: renderGov(host) — market.js 탭 줄 아래 #mk-host 안에만 그린다.
   틀: ipo.css(요약 줄·필터·펼친 행), filt.js(.rd-finf 묶음 줄), radar.css(.rd-fing·.rd-qn), pe.css(.pe-ds 칩), exit.css(.ex-top·.ex-ul), ma.css(.ma-page seg). */

const GOV_FILE = 'data/policy_news.json';
const GOV_TTL = 5 * 60000;
const GOV_HOT_DAYS = 7;
const GOV_HOT_MAX = 6;

const govS = (() => {
  const v = viewGet('gov', null) || {};
  const s = (k) => (typeof v[k] === 'string' ? v[k] : '');
  return {
    data: null, err: '', at: 0, loading: null, host: null,
    f: { min: s('min'), area: s('area'), q: s('q') },
    open: new Set(Array.isArray(v.open) ? v.open : []),
  };
})();
const govViewSave = () => viewSet('gov', { ...govS.f, open: [...govS.open].slice(-50) });

/* ---------- 데이터 ---------- */
const govStr = (v) => (v == null || typeof v === 'object' ? '' : String(v).trim());
const govHttp = (v) => { const s = govStr(v); return /^https?:\/\/\S+$/i.test(s) ? s : ''; };
const govList = (v) => (Array.isArray(v) ? v.map(govStr).filter(Boolean) : govStr(v) ? [govStr(v)] : []);
function govNorm(raw) {
  const seen = new Set();
  const items = (Array.isArray(raw.items) ? raw.items : []).filter((x) => x && typeof x === 'object').map((x, i) => {
    const title = govStr(x.title); if (!title) return null;
    const id = govStr(x.id) || `g-${i}`; if (seen.has(id)) return null; seen.add(id);
    const d = govStr(x.date), imp = Math.round(+x.importance);
    const o = {
      id, title, date: /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : '', min: govStr(x.ministry), url: govHttp(x.url),
      areas: govList(x.areas), points: govList(x.points), why: govStr(x.why), imp: imp >= 1 && imp <= 3 ? imp : 1,
    };
    o.q = [o.title, o.min, o.why, ...o.areas, ...o.points].join(' ').toLowerCase();
    return o;
  }).filter(Boolean).sort((a, b) => b.date.localeCompare(a.date) || b.imp - a.imp);
  return { upd: govStr(raw.updated), items };
}
// 파일이 아직 없으면(시장동향 담당 첫 실행 전) 오류가 아니라 '준비 중'
function govLoad(force) {
  if (!force && govS.at && Date.now() - govS.at < GOV_TTL) return Promise.resolve();
  govS.loading ||= (async () => {
    let d = null, err = '';
    try {
      const r = await STORE.readText(GOV_FILE);
      if (r.text) {
        let raw = null;
        try { raw = JSON.parse(r.text); } catch { err = '정부 발표 자료 형식이 올바르지 않습니다'; }
        if (raw && typeof raw === 'object' && !Array.isArray(raw)) d = govNorm(raw);
        else if (!err) err = '정부 발표 자료 형식이 올바르지 않습니다';
      }
    } catch (e) { if (e.status !== 404) err = e.message || '자료를 읽지 못했습니다'; }
    govS.data = d; govS.err = err; govS.at = Date.now();
    TAB_INFO['market/gov'] = govInfo();
  })().finally(() => { govS.loading = null; });
  return govS.loading;
}

/* ---------- 거르기 ---------- */
function govFiltered() {
  const d = govS.data; if (!d) return [];
  const f = govS.f, q = f.q.trim().toLowerCase();
  return d.items.filter((x) => (!f.min || x.min === f.min) && (!f.area || x.areas.includes(f.area)) && (!q || x.q.includes(q)));
}
const govDay = (n) => { const t = new Date(Date.now() - n * 86400000); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`; };
// 이번 주 중요: 최근 7일 importance 3. 없으면 30일 안의 최근 셋을 '최근 중요'로
function govHot() {
  const d = govS.data; if (!d) return { t: '', list: [] };
  const top = d.items.filter((x) => x.imp === 3);
  const wk = top.filter((x) => x.date >= govDay(GOV_HOT_DAYS - 1));
  if (wk.length) return { t: '이번 주 중요', list: wk.slice(0, GOV_HOT_MAX) };
  return { t: '최근 중요', list: top.filter((x) => x.date >= govDay(30)).slice(0, 3) };
}

/* ---------- 표시 ---------- */
const GOV_NA = '<span class="muted">–</span>';
const govDt = (s) => (s ? yymd(s) : '');
const govTitle = (x, cls = '') => (x.url ? `<a class="gv-tt ${cls}" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a>` : `<span class="gv-tt ${cls}">${esc(x.title)}</span>`);

function govHotHtml() {
  const { t, list } = govHot(); if (!list.length) return '';
  return `<section class="card gv-hot"><div class="card-head"><h2>${t}</h2></div><div class="gv-cards">${list.map((x) => `<article class="gv-card">
      <div class="gv-meta"><span>${esc(x.min) || '부처 미상'}</span><span>${govDt(x.date)}</span></div>
      ${govTitle(x, 'gv-ct')}
      ${x.why ? `<p class="gv-why">${esc(x.why)}</p>` : ''}
    </article>`).join('')}</div></section>`;
}

const GOV_HEAD = '<div class="gv-head gv-cols"><div>날짜</div><div>부처</div><div>발표</div><div></div></div>';
function govRow(x) {
  const can = x.points.length > 0, open = can && govS.open.has(x.id);
  return `<div class="ipo-row gv-row${open ? ' open' : ''}${can ? '' : ' gv-nopt'}" data-id="${esc(x.id)}">
    <div class="gv-line gv-cols">
      <div class="gv-dt">${govDt(x.date) || GOV_NA}</div>
      <div class="gv-min">${esc(x.min) || GOV_NA}</div>
      <div class="gv-main">${govTitle(x)}${x.imp === 3 ? '<span class="pe-ds on gv-imp">중요</span>' : ''}${x.why ? `<div class="gv-why">${esc(x.why)}</div>` : ''}</div>
      <div class="gv-chev">${can ? `<button type="button" class="gv-tog" aria-expanded="${open}" aria-label="핵심 숫자 ${open ? '접기' : '펼치기'}"><span class="ipo-chev" aria-hidden="true">${ico('right', 'sm')}</span></button>` : ''}</div>
    </div>${open ? govDetail(x) : ''}</div>`;
}
function govDetail(x) {
  return `<div class="ipo-detail gv-detail"><ul class="ex-ul">${x.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
    ${x.areas.length ? `<div class="gv-areas">${x.areas.map((a) => `<span class="pe-ds">${esc(a)}</span>`).join('')}</div>` : ''}</div>`;
}
function govBody() {
  const list = govFiltered();
  if (!list.length) return '<div class="empty">조건에 맞는 발표가 없습니다.</div>';
  return `${GOV_HEAD}${moreList('gov', list, govRow, { sig: JSON.stringify(govS.f) })}`;
}

function govSummary() {
  const d = govS.data; if (!d || !d.items.length) return '';
  const list = govFiltered(), u = /^\d{4}-\d{2}-\d{2}/.test(d.upd) ? `${yymd(d.upd)}${d.upd.slice(10, 16)}` : '';
  return `${u ? `<span>기준 ${esc(u)}</span>` : ''}<span>발표 <b>${list.length.toLocaleString('ko-KR')}</b>건</span><span>중요 <b>${list.filter((x) => x.imp === 3).length}</b>건</span>`;
}
const govSeg = (attr, opts, cur) => `<div class="seg">${opts.map(([k, l, n]) => `<button type="button" data-${attr}="${esc(k)}" class="${cur === k ? 'on' : ''}" aria-pressed="${cur === k}">${esc(l)}${n != null ? `<span class="rd-qn">${n}</span>` : ''}</button>`).join('')}</div>`;
function govFilterHtml() {
  const items = govS.data?.items || [], f = govS.f;
  const cnt = (get) => { const m = new Map(); items.forEach((x) => get(x).forEach((k) => m.set(k, (m.get(k) || 0) + 1))); return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko')); };
  const mins = cnt((x) => (x.min ? [x.min] : [])), areas = cnt((x) => x.areas);
  if (f.min && !mins.some(([k]) => k === f.min)) mins.unshift([f.min, 0]);
  if (f.area && !areas.some(([k]) => k === f.area)) areas.unshift([f.area, 0]);
  return `<div class="ipo-filter">
      <div class="ipo-search"><span class="ipo-sic">${ico('search', 'sm')}</span><input class="input" id="gv-q" type="search" placeholder="제목·내용 검색" value="${esc(f.q)}" autocomplete="off" aria-label="검색"></div>
    </div>
    <div class="ipo-filter rd-finf gv-finf">
      ${mins.length ? `<div class="rd-fing"><span class="rd-finl">부처</span>${govSeg('gv-min', [['', '전체'], ...mins.map(([k, n]) => [k, k, n])], f.min)}</div>` : ''}
      ${areas.length ? `<div class="rd-fing"><span class="rd-finl">분야</span>${govSeg('gv-area', [['', '전체'], ...areas.map(([k, n]) => [k, k, n])], f.area)}</div>` : ''}
    </div>`;
}

/* ---------- 그리기 ---------- */
function govDraw(all) {
  const h = govS.host; if (!h || !h.isConnected) return;
  const set = (sel, html) => { const el = h.querySelector(sel); if (el) el.innerHTML = html; };
  set('#gv-sum', govSummary());
  if (all) { set('#gv-top', govHotHtml()); set('#gv-filter', govFilterHtml()); }
  set('#gv-body', govBody());
  govViewSave();
}
function govSkeleton() {
  const d = govS.data;
  if (govS.err) return `<section class="card"><div class="empty">${esc(govS.err)}</div></section>`;
  if (!d || !d.items.length) return '<section class="card"><div class="empty">자료 준비 중입니다.</div></section>';
  return `<div class="ex-top" id="gv-top"></div>
    <section class="card ipo-card"><div id="gv-filter"></div><div class="gv-body" id="gv-body"></div></section>`;
}
function govMount() {
  const h = govS.host; if (!h || !h.isConnected) return;
  const main = h.querySelector('#gv-main'); if (!main) return;
  main.innerHTML = govSkeleton();
  govDraw(true);
}

function govBind(root) {
  root.addEventListener('click', (ev) => {
    const t = ev.target;
    if (t.closest('#gv-ref')) { govLoad(true).then(() => govMount()).catch((e) => toast(e.message)); return; }
    const seg = t.closest('[data-gv-min], [data-gv-area]');
    if (seg) {
      const k = 'gvMin' in seg.dataset ? 'min' : 'area';
      govS.f[k] = seg.dataset[k === 'min' ? 'gvMin' : 'gvArea'];
      seg.parentElement.querySelectorAll('button').forEach((b) => { b.classList.toggle('on', b === seg); b.setAttribute('aria-pressed', String(b === seg)); });
      govDraw(); return;
    }
    if (t.closest('a, input, .ipo-detail')) return;
    const row = t.closest('.gv-row[data-id]'); if (!row || row.classList.contains('gv-nopt')) return;
    const id = row.dataset.id, x = govS.data?.items.find((i) => i.id === id); if (!x) return;
    if (govS.open.has(id)) govS.open.delete(id); else govS.open.add(id);
    govViewSave();
    (typeof swapKeepFocus === 'function' ? swapKeepFocus(row, govRow(x)) : (row.outerHTML = govRow(x)));
  });
  root.addEventListener('input', (ev) => { if (ev.target.id === 'gv-q') { govS.f.q = ev.target.value; govDraw(); } });
}

async function renderGov(host) {
  govS.host = host;
  host.innerHTML = `<div class="ipo-page ma-page gv-page" id="gv-root">
    <div class="ipo-top"><div class="ipo-sumrow" id="gv-sum"></div>
      ${infoBtn('market/gov')}
      <button class="btn ghost" type="button" id="gv-ref">${ico('refresh', 'sm')}<span>새로고침</span></button></div>
    <div id="gv-main"><section class="card"><div class="empty">불러오는 중…</div></section></div></div>`;
  govBind(host.querySelector('#gv-root'));
  try { await govLoad(); } catch (e) { govS.err = e.message || '자료를 읽지 못했습니다'; }
  if (govS.host !== host || !host.isConnected) return;
  govMount();
}

/* ---------- 화면 설명(ⓘ) ---------- */
function govInfo() {
  const u = govS.data?.upd;
  return {
    title: '정부 발표',
    asof: `${u ? `기준 ${u}` : '기준 –'}, 출처 각 부처 보도자료`,
    rows: [
      ['무엇인가', [
        '금융위원회, 중소벤처기업부, 우주항공청 같은 정부 부처 발표 가운데 우리 사업과 닿는 것을 모은 목록입니다. 데일리 리포트의 정책·예산 칸과 같은 자료입니다.',
        '우리에게 뜻과 핵심 숫자, 중요도는 시장동향 담당이 발표마다 정리한 것입니다.',
      ]],
      ['어떻게 보나', [
        '위 칸은 최근 7일 안의 중요 발표입니다. 없으면 30일 안의 최근 중요 발표 세 건이 보입니다.',
        '목록은 최근 날짜 순이고 부처, 분야, 검색으로 거를 수 있습니다. 제목을 누르면 원문이 새 창으로 열리고, 줄을 누르면 핵심 숫자가 펼쳐집니다.',
      ]],
    ],
  };
}
TAB_INFO['market/gov'] = govInfo();
