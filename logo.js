/* 개발 › 로고(#logo): 로고 후보와 뜻. 탁지원과 대표님 두 분만 본다(자금 메뉴와 같은 세 계정, cash.js CS_USERS).
   그림(SVG 글자)과 글은 모두 owner OneDrive data/logo.json(대표님 두 분 읽기 공유, graph.js CFG.shared. 만드는 곳: 09. 어드민\로고\make_works.py)에서 읽는다. 이 저장소는 공개라 확정 전 로고를 코드에 두지 않는다. */
const lgS = { data: null, loading: null, err: '', v: '' };
const lgAllowed = () => typeof csAllowed === 'function' && csAllowed();
const LG_V = [['color', '컬러'], ['mono', '흑백']];
const lgSrc = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(String(svg || ''))}`; // <img>로만 넣어 SVG 안 스크립트는 돌지 않는다
function lgLoad() {
  if (lgS.loading) return;
  lgS.err = '';
  lgS.loading = STORE.readText('data/logo.json').then(({ text }) => { lgS.data = text ? JSON.parse(text) : { cands: [] }; })
    .catch((e) => { lgS.err = e.message || '자료를 읽지 못했습니다'; })
    .finally(() => { lgS.loading = null; if (route() === 'logo') renderLogo(); });
}
function lgCand(c, v) {
  const s = c[v] || {}, im = (k, cls, alt) => `<img class="${cls}" src="${lgSrc(s[k])}" alt="${esc(alt)}">`;
  return `<section class="card lg-cand"><div class="card-head"><h2>${esc(c.name)}</h2></div><div class="lg-body">
    <p class="lg-desc">${esc(c.desc)}<br>${esc(c.tm)}</p>
    <div class="lg-two"><div class="lg-box">${im('logo', 'lg-h', `${c.name} 밝은 바탕`)}</div><div class="lg-box dk">${im('logoW', 'lg-h', `${c.name} 어두운 바탕`)}</div></div>
    <div class="lg-box">${im('line', 'lg-l', `${c.name} 한 줄`)}</div>
    <div class="lg-two"><div class="lg-box">${im('symbol', 'lg-s', `${c.name} 심볼`)}</div><div class="lg-box dk">${im('symbolW', 'lg-s', `${c.name} 심볼 어두운 바탕`)}</div></div>
    <div class="lg-small"><span>작은 크기</span>${[64, 32, 16].map((n) => `<img src="${lgSrc(s.symbol)}" width="${n}" height="${n}" alt="">`).join('')}</div>
  </div></section>`;
}
function renderLogo() {
  lgS.v ||= viewGet('logoView', 'color');
  const d = lgS.data, m = d?.meaning, v = LG_V.some(([k]) => k === lgS.v) ? lgS.v : 'color';
  const body = lgS.err ? `<div class="card"><div class="empty">${esc(lgS.err)}</div></div>` : !d ? '<div class="card"><div class="empty">불러오는 중</div></div>'
    : !d.cands?.length ? '<div class="card"><div class="empty">로고 자료가 없습니다.</div></div>'
      : `<div class="deal-sub" role="group" aria-label="색">${LG_V.map(([k, t]) => `<button type="button" data-lgv="${k}" class="${v === k ? 'on' : ''}" aria-pressed="${v === k}">${t}</button>`).join('')}</div>
    <div class="lg-grid">${d.cands.map((c) => lgCand(c, v)).join('')}</div>
    ${m ? `<section class="card lg-mean"><div class="card-head"><h2>로고의 의미</h2></div><div class="lg-body"><p class="lg-lead">${esc(m.lead)}</p>
      <dl class="lg-dl">${(m.rows || []).map(([k, t]) => `<div><dt>${esc(k)}</dt><dd>${esc(t)}</dd></div>`).join('')}</dl></div></section>` : ''}`;
  PAGE.innerHTML = `<div class="page-head"><h1>로고</h1>${d?.status ? `<span class="sub">${esc(d.status)}</span>` : ''}</div>${body}`;
  PAGE.querySelectorAll('[data-lgv]').forEach((b) => b.addEventListener('click', () => { lgS.v = b.dataset.lgv; viewSet('logoView', lgS.v); renderLogo(); }));
  if (!d && !lgS.err) lgLoad();
}
