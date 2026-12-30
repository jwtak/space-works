/* UNIVERSE WORKS — 펀드 규정(#deals/frules, 투자업무 › 펀드·출자)과 사후관리(#aftercare, 투자업무 맨 아래) (2026-12-30)
   사용자 "블라인드펀드 규정 등 한번 펀드·출자에 정리해놓으면", "사후관리도 잘 조사해서 투자업무 맨 밑에". 두 화면이 이 그리기 코드 하나를 같이 쓴다
   자료: data/fund_rules.json, data/aftercare.json. 형식은 `04. 펀드 결성\CONTRACT_규정 화면.md`, 올리기는 `00. 대시보드\market\rules_push.py`. 이 화면은 읽기만
   저장소가 공개라 규정 내용은 코드에 넣지 않는다. 목록은 질문, 한 줄 답, 판정만, 나머지는 줄을 누르면(app.js accRow). 조건 줄은 cond.js, 펼친 칸 표는 sfund.css .uf-tbl. 접두어 ru */

const RU_TTL = 5 * 60000;
const RU_VD = { 가능: 'ok', 조건부: 'part', 불가: 'no', 의무: 'must', 권고: 'rec', '확인 필요': 'part' };
const RU = {
  frules: { file: 'data/fund_rules.json', ph: '질문, 답, 조문' },
  aftercare: { file: 'data/aftercare.json', ph: '항목, 할 일, 조문' },
};
// 화면마다 상태: g 보는 묶음(빈 값은 전체), q 검색어, fo 펀드 종류, g0 검색하기 전에 보던 묶음. 보던 자리는 viewSet으로 유지
Object.entries(RU).forEach(([k, r]) => {
  const v = viewGet(`ru.${k}`, null) || {}, s = (n) => (typeof v[n] === 'string' ? v[n] : '');
  r.s = { g: typeof v.g === 'string' ? v.g : null, q: s('q'), fo: s('fo'), g0: s('g0') };
  Object.assign(r, { k, data: null, at: 0, loading: null, host: null, err: '' });
  CD[k] = {
    v: () => r.s, self: true, apply: () => ruDraw(r), cnt: () => (r.data ? ruHit(r, r.s.g).length : null),
    get defs() { const o = ruKinds(r); return o.length > 1 ? [{ f: 'fo', l: '펀드 종류', multi: true, o }] : []; },
    on: () => !!(r.s.q.trim() || r.s.fo),
    reset: () => { ruSetQ(r, ''); r.s.fo = ''; const q = document.getElementById(`${k}-q`); if (q) q.value = ''; },
  };
});
const ruSave = (r) => viewSet(`ru.${r.k}`, { g: r.s.g, q: r.s.q, fo: r.s.fo, g0: r.s.g0 });

/* ---------- 자료 ---------- */
const ruStr = (v) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');
const ruArr = (v) => (Array.isArray(v) ? v : v == null || v === '' ? [] : [v]); // 문단을 글 하나로 적어도 받는다
const ruList = (v) => ruArr(v).map(ruStr).filter(Boolean);
const ruKey = (t) => t.toLowerCase().replace(/[\s,.()[\]·「」‘’“”'"?]/g, '');
// 파일 → 화면 자료. 빠진 칸은 빈 값으로, 질문이 없는 항목과 항목이 없는 묶음은 뺀다. k: 검색 글자(질문, 답, 설명, 표, 조문까지)
function ruNorm(raw) {
  const groups = ruArr(raw?.groups).filter((g) => g && typeof g === 'object').map((g, gi) => {
    const key = ruStr(g.key) || `g${gi}`;
    const items = ruArr(g.items).filter((x) => x && ruStr(x.q)).map((x, i) => {
      const t = x.table && typeof x.table === 'object' ? { head: ruArr(x.table.head).map(ruStr), rows: ruArr(x.table.rows).filter(Array.isArray).map((l) => l.map(ruStr)) } : null;
      const it = { id: ruStr(x.id) || `${key}-${i + 1}`, g: key, q: ruStr(x.q), short: ruStr(x.short), vd: ruStr(x.verdict), fo: ruList(x.for), detail: ruList(x.detail), ex: ruList(x.example), table: t?.rows.length ? t : null,
        steps: ruList(x.steps), due: ruStr(x.due), check: ruList(x.check),
        src: ruArr(x.src).filter((y) => y && (ruStr(y.t) || ruStr(y.url))).map((y) => ({ t: ruStr(y.t) || '원문', url: /^https?:\/\//i.test(ruStr(y.url)) ? ruStr(y.url) : '', quote: ruStr(y.quote), asof: ruStr(y.asof) })) };
      it.k = [it.q, it.short, it.vd, ...it.fo, ...it.detail, ...it.ex, ...(t ? [t.head.join(' '), ...t.rows.map((l) => l.join(' '))] : []), ...it.steps, it.due, ...it.check, ...it.src.flatMap((y) => [y.t, y.quote])].map(ruKey).join('|');
      return it;
    });
    return { key, title: ruStr(g.title) || '그 밖', note: ruStr(g.note), items };
  }).filter((g) => g.items.length);
  const files = ruArr(raw?.files).filter((f) => f && ruStr(f.name) && ruStr(f.path)).map((f) => ({ name: ruStr(f.name), path: ruStr(f.path).replace(/\\/g, '/').replace(/^\/+/, ''), note: ruStr(f.note) }));
  return { updated: ruStr(raw?.updated), asof: ruStr(raw?.asof), summary: ruList(raw?.summary), groups, files, items: groups.flatMap((g) => g.items) };
}
function ruLoad(r) {
  if (r.at && Date.now() - r.at < RU_TTL) return Promise.resolve();
  return (r.loading ||= (async () => {
    let d = null;
    try { d = await STORE.readText(r.file); } catch (e) { if (e.status !== 404) throw e; }
    let raw = null;
    if (d?.text) { try { raw = JSON.parse(d.text); } catch { throw new Error('자료 형식이 올바르지 않습니다'); } }
    r.data = ruNorm(raw); r.at = Date.now();
  })().finally(() => { r.loading = null; }));
}

/* ---------- 거르기 ---------- */
// 자료에 나온 펀드 종류(나온 순서대로)
const ruKinds = (r) => [...new Set((r.data?.items || []).flatMap((x) => x.fo))].map((x) => [x, x]);
// 묶음 g(빈 값은 전체)에서 검색어와 펀드 종류에 맞는 항목. 낱말은 모두 들어 있어야 하고, 펀드 종류를 안 적은 항목은 공통이라 늘 남긴다
function ruHit(r, g) {
  const w = r.s.q.split(/\s+/).map(ruKey).filter(Boolean), fo = r.s.fo ? r.s.fo.split(',') : null;
  return (r.data?.items || []).filter((x) => (!g || x.g === g) && (!fo || !x.fo.length || x.fo.some((f) => fo.includes(f))) && w.every((t) => x.k.includes(t)));
}
// 검색을 시작하면 전체 묶음에서 찾고, 지우면 보던 묶음으로 돌아간다
function ruSetQ(r, q) {
  const was = !!r.s.q.trim(), is = !!q.trim();
  if (!was && is) { r.s.g0 = r.s.g || ''; r.s.g = ''; } else if (was && !is) r.s.g = r.s.g0;
  r.s.q = q;
}

/* ---------- 그리기 ---------- */
const ruP = (a) => a.map((t) => `<p>${esc(t)}</p>`).join('');
const ruSec = (t, body, cls = '') => (body ? `<section class="ru-s${cls}"><h4>${t}</h4>${body}</section>` : '');
function ruTable(t) {
  const n = Math.max(t.head.length, ...t.rows.map((l) => l.length)), at = (l) => Array.from({ length: n }, (_, i) => esc(l[i] || ''));
  return `<div class="uf-tw"><table class="uf-tbl" style="--uf-n:${n}">${t.head.length ? `<thead><tr>${at(t.head).map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead>` : ''}<tbody>${t.rows.map((l) => `<tr>${at(l).map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
const ruSrc = (y) => `<li>${y.url ? `<a href="${esc(y.url)}" target="_blank" rel="noopener noreferrer">${esc(y.t)}${ico('ext', 'sm')}</a>` : `<b>${esc(y.t)}</b>`}${y.asof ? `<small>${esc(y.asof)}</small>` : ''}${y.quote ? `<blockquote>${esc(y.quote)}</blockquote>` : ''}</li>`;
// 항목 한 줄(ruListHtml이 부름): 질문, 한 줄 답, 판정. 펼치면 설명부터 조문까지
function ruRow(r, x) {
  const body = [x.detail.length ? `<div class="ru-d">${ruP(x.detail)}</div>` : '', ruSec('예시', ruP(x.ex)), x.table ? ruTable(x.table) : '',
    ruSec('할 일', x.steps.length ? `<ol>${x.steps.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>` : ''), ruSec('기한', x.due ? `<p>${esc(x.due)}</p>` : ''),
    ruSec('해당 펀드', x.fo.length ? `<p>${esc(x.fo.join(', '))}</p>` : ''), ruSec('확인 필요', ruP(x.check), ' ru-chk'), ruSec('조문과 출처', x.src.length ? `<ul class="ru-src">${x.src.map(ruSrc).join('')}</ul>` : '')].join('');
  return accRow(`ru:${r.k}:${x.id}`, `<span class="ru-h"><span class="ru-q"><b>${esc(x.q)}</b>${x.short ? `<span class="ru-a">${esc(x.short)}</span>` : ''}</span>${x.vd ? `<span class="ru-v ${RU_VD[x.vd] || ''}">${esc(x.vd)}</span>` : ''}</span>`, body || '<p>자세한 설명 준비 중</p>', 'ru-r');
}
function ruListHtml(r) {
  const hit = ruHit(r, r.s.g);
  if (!hit.length) return '<div class="empty">맞는 항목 없음</div>';
  return r.data.groups.map((g) => [g, hit.filter((x) => x.g === g.key)]).filter(([, l]) => l.length)
    .map(([g, l]) => `<section class="ru-g">${r.s.g ? '' : `<h3>${esc(g.title)}</h3>`}${g.note ? `<p class="ru-n">${esc(g.note)}</p>` : ''}${l.map((x) => ruRow(r, x)).join('')}</section>`).join('');
}
// 묶음 단추 줄: 고른 것만 연한 파랑 칸. 수는 지금 조건에 맞는 항목
const ruTabs = (r) => [['', '전체'], ...r.data.groups.map((g) => [g.key, g.title])].map(([k, t]) => `<button type="button" data-ru-g="${esc(k)}" class="${k === r.s.g ? 'on' : ''}" aria-pressed="${k === r.s.g}">${esc(t)}<span class="ru-c">${ruHit(r, k).length}</span></button>`).join('');
function ruTopHtml(r) {
  const d = r.data, meta = [d.asof && `기준 ${d.asof}`, d.updated && `정리 ${/^\d{4}-\d\d-\d\d/.test(d.updated) ? yymd(d.updated.slice(0, 10)) : d.updated}`, '법률 자문이 아닌 내부 정리'].filter(Boolean).join(', ');
  return `<section class="card"><div class="card-head"><h2>핵심</h2></div><div class="card-body">
    ${d.summary.length ? `<ul class="ru-sum">${d.summary.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}<p class="ru-meta">${esc(meta)}</p>
    ${d.files.length ? `<div class="ru-files">${d.files.map((f, i) => `<button type="button" class="btn" data-ru-f="${i}"${f.note ? ` title="${esc(f.note)}"` : ''}>${ico('file', 'sm')}${esc(f.name)}</button>`).join('')}</div>` : ''}</div></section>`;
}
// 검색과 조건을 바꿀 때: 검색 칸은 그대로 두고 묶음 줄, 조건 단추, 목록만
function ruDraw(r) {
  ruSave(r);
  const root = r.host?.querySelector('.ru-page'); if (!root || !r.data?.groups.length) return;
  const t = root.querySelector('.ru-tabs'), f = t.contains(document.activeElement);
  t.innerHTML = ruTabs(r); if (f) t.querySelector('.on')?.focus({ preventScroll: true });
  if (typeof segFit === 'function') segFit(t);
  cdDraw(r.k);
  root.querySelector('.ru-list').innerHTML = ruListHtml(r);
}
function ruPage(r) {
  const root = r.host.querySelector('.ru-page'), d = r.data;
  if (r.err || !d) { root.innerHTML = `<section class="card"><div class="empty">${esc(r.err || '자료 준비 중')}</div></section>`; return; }
  if (!d.groups.length) { root.innerHTML = `${d.summary.length || d.files.length ? ruTopHtml(r) : ''}<section class="card"><div class="empty">자료 준비 중</div></section>`; return; }
  if (r.s.g == null || (r.s.g && !d.groups.some((g) => g.key === r.s.g))) r.s.g = r.s.q.trim() ? '' : d.groups[0].key; // 처음은 첫 묶음
  if (r.s.g0 && !d.groups.some((g) => g.key === r.s.g0)) r.s.g0 = d.groups[0].key;
  r.s.fo = r.s.fo.split(',').filter((x) => ruKinds(r).some(([v]) => v === x)).join(',');
  root.innerHTML = `${ruTopHtml(r)}<section class="card ru-card"><div class="deal-sub ru-tabs" role="group" aria-label="묶음"></div>${cdBar(r.k, { id: `${r.k}-q`, ph: r.ph, v: r.s.q })}<div class="ru-list"></div></section>`;
  ruDraw(r);
}
// 내려받기: 팀 파일함 파일(files.js flDownload와 같이 미리 인증된 주소로)
async function ruFile(f) {
  try {
    const j = await G.get(`/drives/${CFG.teamDrive}/root:/${f.path.split('/').map(encodeURIComponent).join('/')}`), a = document.createElement('a');
    a.href = j['@microsoft.graph.downloadUrl']; a.download = j.name || f.name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
  } catch (e) { toast(e.status === 404 ? '파일을 찾지 못했습니다' : e.message, { error: true }); }
}
async function ruRender(k, host) {
  const r = RU[k]; r.host = host; r.err = '';
  host.innerHTML = '<div class="ru-page"><section class="card"><div class="empty">불러오는 중…</div></section></div>';
  const root = host.firstElementChild;
  root.addEventListener('click', (e) => {
    const g = e.target.closest('[data-ru-g]'); if (g) { r.s.g = g.dataset.ruG; ruDraw(r); return; }
    const f = e.target.closest('[data-ru-f]'); if (f) ruFile(r.data.files[+f.dataset.ruF]);
  });
  let t = 0; const go = () => { clearTimeout(t); t = setTimeout(() => { if (root.isConnected) ruDraw(r); }, 200); };
  root.addEventListener('input', (e) => { if (e.target.id === `${k}-q`) { ruSetQ(r, e.target.value); if (!e.isComposing) go(); } });
  root.addEventListener('compositionend', (e) => { if (e.target.id === `${k}-q`) go(); });
  try { await ruLoad(r); } catch (e) { r.err = errShow(e.message || '자료를 불러오지 못했습니다'); }
  if (r.host === host && root.isConnected) ruPage(r);
}
// 투자업무 › 펀드·출자 › 펀드 규정(app.js DEAL_SCREENS.frules)
const renderFrules = (host) => ruRender('frules', host);
// 투자업무 › 사후관리(app.js render)
function renderAftercare() {
  PAGE.innerHTML = `<div class="page-head"><h1>${CRUMB.aftercare}</h1></div><div id="ru-host"></div>`;
  return ruRender('aftercare', $('#ru-host'));
}
