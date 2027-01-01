/* SPACE WORKS — 화면 로직 (프레임워크 없음). 데이터·로그인은 graph.js */
const $ = (s, el = document) => el.querySelector(s);
const PAGE = $('#page');
const PSTAT = ['아이디어', '설계', '개발 중', '운영 중', '보류'];
const WD = ['일', '월', '화', '수', '목', '금', '토'];
const DAY1 = '2026-11-02'; // 입사 첫날 = Day-1 (업무일지 표기)

let S = null;            // 할 일 메모·프로그램·D-day·브리핑·기록 목록
let CALC = {};           // 일정 캐시 key → 응답
let ui = { progSel: viewGet('progSel', null), progTab: viewGet('progTab', 'all'), note: viewGet('note', null), noteQ: viewGet('noteQ', ''), noteOpen: viewGet('noteOpen', false), calStart: null };
let noteTimer = null;

// ---------- 유틸 ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
// 파일 종류 아이콘: 파일함, 딜 폴더, 메일 첨부가 같이 씀(모양은 style.css .fl-ic). 모르는 종류면 fileKind가 null
const FILE_KINDS = [[['xls', 'xlsx', 'xlsm', 'csv'], 'x', 'X'], [['doc', 'docx'], 'w', 'W'], [['ppt', 'pptx'], 'p', 'P'], [['pdf'], 'pdf', 'PDF'],
  [['hwp', 'hwpx'], 'h', 'H'], [['loop'], 'loop', 'L'], [['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'heic'], 'img', 'IMG'], [['zip', '7z', 'rar', 'alz', 'egg'], 'zip', 'ZIP']];
const fileExt = (n) => (/\.([a-z0-9]+)$/i.exec(n || '') || [, ''])[1].toLowerCase();
const fileKind = (n) => { const e = fileExt(n); const k = FILE_KINDS.find(([l]) => l.includes(e)); return k ? [k[1], k[2]] : null; };
function fileIcon(name, size = '') {
  const [cls, t] = fileKind(name) || ['etc', fileExt(name).slice(0, 3).toUpperCase() || '·'];
  return `<span class="fl-ic ${cls}${size ? ` ${size}` : ''}" aria-hidden="true">${t}</span>`;
}
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => ymd(new Date());
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const diffDays = (a, b) => Math.round((parse(a) - parse(b)) / 86400000);
const md = (s) => { const d = parse(s); return `${d.getMonth() + 1}/${d.getDate()}`; };
// 목록 날짜(예심청구·신규상장·파이프라인 등): 해에 따라 형식이 달라지지 않게 늘 26.07.31
const yymd = (s) => `${s.slice(2, 4)}.${s.slice(5, 7)}.${s.slice(8, 10)}`;
const mdw = (s) => { const d = parse(s); return `${d.getMonth() + 1}/${d.getDate()}(${WD[d.getDay()]})`; };
const holName = (k) => (typeof HOLIDAYS !== 'undefined' && HOLIDAYS[k]) || ''; // 공휴일 이름(holidays.js 공용 목록)
const dayCls = (d, k) => (holName(k) ? 'sun hol' : d.getDay() === 0 ? 'sun' : d.getDay() === 6 ? 'sat' : ''); // 공휴일은 토요일이어도 빨간색
const uid = () => Math.random().toString(16).slice(2, 10);
// 날짜 칸에 월·일만 치면 연도가 2000처럼 엉뚱하게 들어갈 수 있다: 올해 앞뒤 범위를 벗어나면 올해로 고친다
const fixYmd = (v) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '')) return v; const y = +v.slice(0, 4), now = new Date().getFullYear(); return y < now - 1 || y > now + 5 ? `${now}${v.slice(4)}` : v; };
document.addEventListener('focusout', (e) => { const el = e.target; if (el.type === 'date' && el.value && fixYmd(el.value) !== el.value) el.value = fixYmd(el.value); }, true);
const isMobile = () => matchMedia('(max-width: 760px)').matches;
/* 보던 자리(탭·필터·정렬·검색어·보던 달·펼친 항목)를 새로 고침(F5) 뒤에도 그대로 — 창마다 따로라 sessionStorage (2026-11-10 사용자).
   값은 JSON. Set은 배열로 넣고 꺼낼 때 new Set(...)으로. 저장 못 하는 환경이면 기본값. */
function viewGet(key, def) { try { const v = sessionStorage.getItem('v:' + key); return v == null ? def : JSON.parse(v); } catch { return def; } }
function viewSet(key, val) { try { sessionStorage.setItem('v:' + key, JSON.stringify(val instanceof Set ? [...val] : val)); } catch { /* 기억 못 해도 된다 */ } }
/* 겹 창 포커스(2026-11-26 규격 점검): 열면 안으로, Tab은 창 안에서만 돌고, 닫으면 연 버튼으로. 창이 겹치면 맨 위 창만 가둔다.
   dlgTrap(창 요소) → 닫을 때 부르는 함수. 제목(h2·h3)이 있으면 aria-labelledby로 잇는다. 폰은 자판이 갑자기 뜨지 않게 입력칸 대신 창에 포커스 */
const DLG_STACK = [];
const DLG_FOCUS = 'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), iframe, [contenteditable="true"], [tabindex]:not([tabindex="-1"])';
const dlgFocusables = (box) => [...box.querySelectorAll(DLG_FOCUS)].filter((x) => x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden');
function dlgLabel(box) {
  const h = box.querySelector('h2, h3'); if (!h) return;
  if (!h.id) h.id = `dlg-${uid()}`;
  box.setAttribute('aria-labelledby', h.id);
}
function dlgTrap(box, { focus = true } = {}) {
  const opener = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
  if (!box.hasAttribute('tabindex')) box.tabIndex = -1;
  dlgLabel(box);
  const ent = { box, opener };
  DLG_STACK.push(ent);
  if (focus) {
    const first = !isMobile() && box.querySelector('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([disabled]), textarea:not([disabled]), select:not([disabled])');
    (first && first.getClientRects().length ? first : box).focus({ preventScroll: true });
  }
  return () => {
    const i = DLG_STACK.indexOf(ent); if (i < 0) return;
    DLG_STACK.splice(i, 1);
    if (i === DLG_STACK.length && opener?.isConnected && (!document.activeElement || document.activeElement === document.body || !document.activeElement.isConnected || box.contains(document.activeElement))) opener.focus({ preventScroll: true });
  };
}
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab' || !DLG_STACK.length) return;
  const { box } = DLG_STACK[DLG_STACK.length - 1]; if (!box.isConnected) return;
  const list = dlgFocusables(box);
  if (!list.length) { e.preventDefault(); box.focus(); return; }
  const a = document.activeElement, first = list[0], last = list[list.length - 1];
  if (!box.contains(a) || a === box) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
  else if (e.shiftKey && a === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
});
function openSheet(html, mount, cls = '') { // 아래에서 올라오는 패널(데스크톱은 가운데 창)
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = `<div class="sheet ${cls}" role="dialog" aria-modal="true"><div class="handle"></div>${html}</div>`;
  const close = (viaBack) => { // viaBack === true: 뒤로 가기·메뉴 이동으로 닫힘
    if (!wrap.isConnected) return;
    wrap.remove(); document.removeEventListener('keydown', onKey); untrap();
    if (viaBack !== true) off();
  };
  const onKey = (e) => { if (e.key === 'Escape' && DLG_STACK[DLG_STACK.length - 1]?.box === sheet) close(); };
  let downOut = false; const openedAt = Date.now();
  wrap.addEventListener('mousedown', (e) => { downOut = e.target === wrap; });
  wrap.addEventListener('click', (e) => { if (e.target === wrap && downOut && Date.now() - openedAt > 300) close(); });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(wrap);
  const sheet = wrap.querySelector('.sheet'), untrap = dlgTrap(sheet);
  const off = pushLayer(() => close(true), () => close(true));
  if (mount) mount(sheet, close);
  // 닫기 단추(2027-01-01): 밀어도 오른쪽 위에 남는다. 제 닫기 단추가 있는 창(행사 날짜)은 뺌
  if (!/\bev-sheet\b/.test(cls)) {
    const x = document.createElement('button'); x.type = 'button'; x.className = 'iconbtn sheet-x'; x.setAttribute('aria-label', '닫기');
    x.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18"/></svg>';
    x.addEventListener('click', () => close()); sheet.querySelector('.handle')?.after(x);
  }
  kbFix(sheet);
  return close;
}
const ico = (n, cls = '') => `<svg class="i ${cls}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`;
/* 펼치는 줄(12/29 사용자 "주장을 먼저 써놓고 누르면", design-ref 「글이 많은 화면 기준」): 줄에는 짧은 결론 하나, 근거와 출처는 펼친 칸. 펼친 줄은 다시 그려도 그대로 */
const ACC = new Set();
document.addEventListener('toggle', (e) => { const id = e.target.dataset?.accId; if (id) ACC[e.target.open ? 'add' : 'delete'](id); }, true);
const accRow = (id, head, body, cls = '') => `<details class="ac-r ${cls}" data-acc-id="${esc(id)}"${ACC.has(id) ? ' open' : ''}><summary><span class="tx">${head}</span>${ico('right', 'sm')}</summary><div class="ac-b">${body}</div></details>`;

function workDay(dateStr) { // DAY1부터 평일 기준 N일째
  let n = 0, d = parse(DAY1); const end = parse(dateStr);
  if (end < d) return 0;
  while (d <= end) { if (d.getDay() % 6) n++; d = addDays(d, 1); }
  return n;
}

/* 알림(2026-11-26 규격 점검): 화면 아래 고정 칸 하나(role=status)에 글자만 바꿔 겹치지 않게. 오류 문구는 7초와 닫기 버튼.
   toast(msg) 그대로 쓰고, 되돌리기는 toast(msg, { action: '되돌리기', onAction }). error: true로 오류 표시를 강제 */
const TOAST_ERR = /못했|못 했|실패|오류|권한이 없|확인하세요|입력하세요|찾을 수 없|지났습니다/;
const TOAST = { el: null, timer: 0, left: 0, until: 0, onAction: null };
function toastEl() {
  if (TOAST.el?.isConnected) return TOAST.el;
  const el = TOAST.el = document.createElement('div');
  el.className = 'toast'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
  el.innerHTML = '<span class="toast-t"></span><button type="button" class="toast-a" hidden></button><button type="button" class="toast-x" aria-label="닫기" hidden><svg class="i sm" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18"/></svg></button>';
  el.querySelector('.toast-x').onclick = () => toastHide();
  el.querySelector('.toast-a').onclick = () => { const f = TOAST.onAction; toastHide(); f?.(); };
  // 마우스를 올리거나 버튼에 포커스가 있는 동안은 사라지지 않는다
  const hold = () => { if (!TOAST.timer) return; clearTimeout(TOAST.timer); TOAST.timer = 0; TOAST.left = Math.max(1500, TOAST.until - Date.now()); };
  const go = () => { if (TOAST.timer || !el.classList.contains('on') || el.matches(':hover') || el.contains(document.activeElement)) return; toastArm(TOAST.left); };
  el.addEventListener('pointerenter', hold); el.addEventListener('focusin', hold);
  el.addEventListener('pointerleave', go); el.addEventListener('focusout', () => setTimeout(go));
  document.body.appendChild(el);
  return el;
}
function toastArm(ms) { clearTimeout(TOAST.timer); TOAST.until = Date.now() + ms; TOAST.timer = setTimeout(toastHide, ms); }
function toastHide() {
  clearTimeout(TOAST.timer); TOAST.timer = 0; TOAST.onAction = null;
  const el = TOAST.el; if (!el) return;
  const back = el.contains(document.activeElement);
  el.classList.remove('on', 'err', 'act'); el.querySelector('.toast-t').textContent = '';
  el.querySelector('.toast-a').hidden = el.querySelector('.toast-x').hidden = true;
  if (back) document.activeElement.blur();
}
function toast(msg, o = {}) {
  const raw = String(msg ?? ''), text = errShow(msg), el = toastEl();
  const err = o.error ?? (TOAST_ERR.test(raw) || text !== raw);
  const a = el.querySelector('.toast-a'), x = el.querySelector('.toast-x');
  el.querySelector('.toast-t').textContent = text;
  a.hidden = !o.action; a.textContent = o.action || ''; TOAST.onAction = o.action ? o.onAction : null;
  x.hidden = !err && !o.action;
  el.classList.toggle('err', err); el.classList.toggle('act', !!o.action); el.classList.add('on');
  toastArm(o.ms || (o.action ? 8000 : err ? 7000 : 2600));
}
if (document.body) toastEl(); else document.addEventListener('DOMContentLoaded', toastEl); // 읽기 칸이 처음부터 있어야 첫 알림도 읽힌다
// 오류 문구: Graph 오류면 그 요청을 오류 기록에 남기고, 영어 원문이면 한국어로 바꾼다(graph.js ERRLOG)
function errShow(msg) {
  if (typeof ERRLOG !== 'object') return msg;
  if (authHash(location.hash)) return ERRLOG.shown(msg, '로그인'); // 주소에 로그인 코드가 있을 때
  const r = (location.hash || '#home').slice(1).split(/[/?]/)[0];
  const a = document.querySelector(`#nav a[data-r="${r}"]`) || document.querySelector(`#nav a[href="#${r}"]`);
  const name = a ? [...a.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim() : '';
  return ERRLOG.shown(msg, name || CRUMB[r] || r); // 사이드바에 없는 화면(GP 등록 탭)은 화면 이름으로
}
// 오류 기록(메뉴): 이 기기에서 띄운 오류 최근 50건. 캡처하거나 복사해 보내면 원인을 찾을 수 있다
function errLogText(list) {
  const v = (document.querySelector('script[src*="app.js"]')?.src.match(/[?&]v=([^&]+)/) || [])[1] || '';
  return [`UNIVERSE WORKS ${v}
${navigator.userAgent}`, ...list.map((x) => [
    [new Date(x.t).toLocaleString('ko-KR'), [x.screen, x.act].filter(Boolean).join(' › ')].join(' '), x.msg, x.req, [x.status, x.code].filter((y) => y !== '' && y != null).join(' '), x.raw, x.rid && `request-id ${x.rid}`,
  ].filter(Boolean).join('\n'))].join('\n\n');
}
function errLogOpen() {
  const fmt = (t) => { const d = new Date(t); return isNaN(d) ? '' : `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`; };
  const draw = (el) => {
    const list = ERRLOG.list();
    el.querySelector('.el-list').innerHTML = list.length ? list.map((x) => `<li>
      <div class="el-top"><b>${esc([x.screen, x.act].filter(Boolean).join(' › '))}</b><span>${esc(fmt(x.t))}</span></div>
      <div class="el-msg">${esc(x.msg || '')}</div>
      ${x.req || x.code || x.status !== '' ? `<div class="el-req">${esc([x.status, x.code].filter((y) => y !== '' && y != null).join(' '))}${x.req ? ` ${esc(x.req)}` : ''}</div>` : ''}
      ${x.raw ? `<div class="el-raw">${esc(x.raw)}</div>` : ''}
    </li>`).join('') : '<li class="empty">기록된 오류가 없습니다</li>';
    el.querySelectorAll('.el-act button').forEach((b) => { b.disabled = !list.length; });
  };
  openSheet(`<h3>오류 기록</h3>
    <div class="el-act"><button type="button" class="btn sm" data-el="copy">복사</button><button type="button" class="btn sm ghost" data-el="clear">지우기</button></div>
    <ul class="el-list"></ul>`, (el) => {
    draw(el);
    el.querySelector('[data-el=copy]').onclick = async () => {
      const t = errLogText(ERRLOG.list());
      try { await navigator.clipboard.writeText(t); toast('오류 기록을 복사했습니다'); }
      catch { const ta = document.createElement('textarea'); ta.value = t; el.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast('오류 기록을 복사했습니다'); } catch { toast('복사하지 못했습니다'); } ta.remove(); }
    };
    el.querySelector('[data-el=clear]').onclick = () => { ERRLOG.clear(); draw(el); };
  }, 'el-sheet');
}

/* 딜 노트 목록 사본(2026-11-26 사용자 "불러오는 중이 느림"): 딜 폴더 $batch가 0.8초 걸려 첫 화면을 붙잡았다.
   처음 열 때는 지난 목록(이 기기 사본)으로 먼저 그리고, 새 목록은 뒤에서 받아 바뀌었으면 기록 목록과 홈 카드만 다시 그린다 */
const dnKey = () => `works.dealNotes:${(G.account?.username || '').toLowerCase()}`;
function dnCacheGet() { try { const a = JSON.parse(localStorage.getItem(dnKey()) || '[]'); return Array.isArray(a) ? a.filter((n) => n && n.deal && n.name) : []; } catch { return []; } }
function dnCachePut(a) { try { localStorage.setItem(dnKey(), JSON.stringify(a)); } catch { /* 사본이 없어도 된다 */ } }
function dnLate(deal) {
  if (!S) return;
  const sig = (a) => JSON.stringify(a.filter((n) => n.deal).map((n) => [n.name, n.version]).sort());
  if (sig(S.notes) === sig(deal)) return;
  S.notes = [...S.notes.filter((n) => !n.deal), ...deal].sort((a, b) => b.mtime - a.mtime);
  const r = route();
  if (r === 'notes' && !(cur && (cur.dirty || cur.saving)) && !document.activeElement?.matches('input,textarea,select')) render();
  else if (r === 'home') { const ul = PAGE.querySelector('.sec-notes .list'); if (ul) { ul.innerHTML = homeNotesHtml(); homeNotesBind(ul); } }
}
async function load() {
  const first = !S;
  const prevN = S?.notes || [], prevT = prevN.filter((n) => n.team && !n.deal), prevD = first ? dnCacheGet() : prevN.filter((n) => n.deal);
  const meP = S?.me ? Promise.resolve(S.me) : G.get('/me?$select=displayName,jobTitle,department,mail').catch(() => ({})); // 자료와 같이 묻는다
  // 딜 노트: 파이프라인 딜 폴더마다 02. 작성자료(graph.js listDealNotes). 파이프라인을 못 읽으면 지난 목록 그대로
  const dealP = (typeof pipeLoad === 'function' ? pipeLoad() : Promise.reject())
    .then(() => STORE.listDealNotes(ppS.items.filter((x) => ppOk(x) && x.folder).map((x) => x.folder), prevD)).then((d) => { dnCachePut(d); return d; }).catch(() => prevD);
  const [tm, programs, milestones, brief, mine, team, deal] = await Promise.all([
    tmLoad().catch((e) => { if (S?.tm) return S.tm; throw e; }), STORE.readJSON('programs'), STORE.readJSON('milestones'),
    STORE.readText('data/briefing.md'), STORE.listNotes(prevN.filter((n) => !n.team)),
    STORE.listTeamNotes(prevT).catch(() => prevT), // 팀 회의록을 못 읽어도 내 기록은 보인다
    first ? prevD : dealP, // 처음엔 기다리지 않는다(dnLate)
  ]);
  const notes = [...mine, ...team, ...deal].sort((a, b) => b.mtime - a.mtime);
  const me = await meP;
  S = { tm, programs, milestones, briefing: { text: brief.text, mtime: brief.mtime }, notes, me, auth: { connected: true, upn: G.account.username } };
  meChrome();
  counts(); foot(); mailUnread(); if (mailSeen === null) mailNotify();
  if (typeof rqInit === 'function') rqInit();
  tcSync(1500); // 할 일 기한 일정 맞추기(바뀐 게 없으면 서버를 부르지 않는다)
  if (first) dealP.then(dnLate);
}

const homeNotesHtml = () => S.notes.slice(0, 4).map((n) => `
            <li class="click" data-note="${esc(n.name)}"><div class="t"><div class="ttl">${noteTagL(n.name)}${esc(noteTitle(n.name))}</div><div class="meta">${relTime(n.mtime)} 수정</div></div></li>`).join('') || '<div class="empty">기록이 없습니다.</div>';
const homeNotesBind = (root) => root.querySelectorAll('[data-note]').forEach((el) => el.addEventListener('click', () => { ui.note = el.dataset.note; location.hash = '#notes'; }));

/* 로그인한 사람 이름·직급 (대표님도 각자 계정으로 쓴다) */
// 계정 표시 이름에서 사람 이름만: "탁지원/대리/유니버스인베스트먼트", "탁지원 대리", "탁지원 (대리)" 모두 "탁지원". myName과 파일 수정자, 일정 참석자 표시에 쓴다
const dispName = (s) => { const t = String(s || '').split('/')[0].replace(/\s*\(.*\)$/, '').trim(); return PEOPLE.find((p) => t.includes(p)) || t; };
const myName = () => dispName(S?.me?.displayName || G.account?.name);
// 회사 계정에 부서·직급이 비어 있으면 이 표로 채운다
const TITLES = { 'jw.tak@universeinvest.co.kr': ['투자운용본부', '대리'], 'sunyeul.yu@universeinvest.co.kr': ['', '대표'], 'chungjun.bae@universeinvest.co.kr': ['', '대표'], 'jw.tak@spaceinve.com': ['투자운용본부', '대리'], 'sunyeul.yu@spaceinve.com': ['', '대표'], 'chungjun.bae@spaceinve.com': ['', '대표'] };
// 일정 담당자: Outlook 분류(categories)에 이름으로 저장. 분류가 없으면 제목 앞 "(탁지원)"에서 읽는다
const PEOPLE = ['탁지원', '유선열', '배청준'];
function evOwners(e) {
  const c = (e?.categories || []).filter((x) => PEOPLE.includes(x));
  if (c.length) return c;
  const m = /^\s*[(\[]([^)\]]+)[)\]]/.exec(e?.subject || '');
  return m ? PEOPLE.filter((p) => m[1].includes(p)) : [];
}
const myTitle = () => S?.me?.jobTitle || (TITLES[(G.account?.username || '').toLowerCase()] || [])[1] || '';
const myRole = () => [S?.me?.department || (TITLES[(G.account?.username || '').toLowerCase()] || [])[0], myTitle()].filter(Boolean).join(' ');
function meChrome() {
  const b = $('#me'); if (!b) return;
  const n = myName();
  b.innerHTML = `<span class="avatar" aria-hidden="true">${esc(n.slice(0, 1))}</span>${esc(n)}${myTitle() ? ' ' + esc(myTitle()) : ''}`;
  if (n) { b.removeAttribute('aria-label'); b.setAttribute('aria-haspopup', 'dialog'); } // 이름은 보이는 글자 그대로(전엔 '메뉴'가 덮음)
  if (!G.isOwner) CALS[0].sub = '팀 공유';
  document.querySelectorAll('.nav [data-r="cash"]').forEach((a) => { a.hidden = !(typeof csAllowed === 'function' && csAllowed()); }); // 자금 메뉴는 허락한 계정만
  document.querySelectorAll('.nav [data-r="card"]').forEach((a) => { a.hidden = !(typeof ckAllowed === 'function' && ckAllowed()); }); // 법인카드는 탁지원, 유선열 계정만(12/27)
  document.querySelectorAll('.nav [data-r="seal"]').forEach((a) => { a.hidden = !(typeof slAllowed === 'function' && slAllowed()); }); // 전자서명도 세 분 계정만
  document.querySelectorAll('.nav [data-r="room"]').forEach((a) => { a.hidden = !(typeof roomAllowed === 'function' && roomAllowed()); }); // 회의실(room.js ROOM_OPEN)
  document.querySelectorAll('.nav [data-r="contacts"]').forEach((a) => { a.hidden = !(typeof ctAllowed === 'function' && ctAllowed()); }); // 연락처는 세 분 계정만(contacts.js, 대표님은 공유된 사람 보기만)
  // 개발 묶음: 프로그램과 홈페이지는 탁지원 계정만(12/14), 로고는 대표님 두 분도(12/28). 보일 메뉴가 없는 계정은 묶음째 숨김
  const lg = typeof lgAllowed === 'function' && lgAllowed();
  document.querySelectorAll('.nav [data-grp="dev"]').forEach((x) => { x.hidden = !G.isOwner && !lg; });
  document.querySelectorAll('.nav [data-r="programs"], .nav [data-r="homepage"]').forEach((a) => { a.hidden = !G.isOwner; });
  document.querySelectorAll('.nav [data-r="logo"]').forEach((a) => { a.hidden = !lg; });
}

/* 저장은 파일마다 한 줄로: 앞 저장이 끝나기 전에 또 바꾸면 끝난 뒤 최신 내용으로 한 번 더 저장한다
   (같은 버전으로 두 번 보내 거짓 충돌이 나거나, 두 번째 변경이 사라지지 않게) */
const SAVING = {};
function save(coll) {
  const q = (SAVING[coll] ||= { p: null, again: false });
  if (q.p) { q.again = true; return q.p; }
  q.p = (async () => {
    do {
      q.again = false;
      try {
        const v = await STORE.writeJSON(coll, S[coll].items, S[coll].version);
        S[coll].version = v; counts();
      } catch (e) {
        toast(e.message);
        if (e.status === 409) { q.again = false; q.p = null; await load(); render(); return; }
        break;
      }
    } while (q.again);
  })().finally(() => { q.p = null; });
  return q.p;
}
const saving = () => Object.values(SAVING).some((q) => q.p);

// 세 분 메일 주소(법인 설립·전자서명이 쓴다). 2026-12-10 할 일 맡기기는 뺌(각자 메모)
const PEOPLE_MAIL = { 탁지원: 'jw.tak@universeinvest.co.kr', 유선열: 'sunyeul.yu@universeinvest.co.kr', 배청준: 'chungjun.bae@universeinvest.co.kr' };
const mailId = (s) => String(s || '').toLowerCase().split('@')[0]; // 옛 주소(@spaceinve.com)도 같은 사람
const isMe = (email) => !!email && mailId(email) === mailId(G.account?.username);
const personName = (email) => Object.keys(PEOPLE_MAIL).find((n) => mailId(PEOPLE_MAIL[n]) === mailId(email)) || mailId(email);

/* ---------- PDF 미리보기 공용(2026-12-17 사용자 "폰에서 PDF 미리보기가 안 뜸") ----------
   파일함, 메일 첨부, 파이프라인 자료(파일함 미리보기), 전자서명 날인본 확인이 같이 쓴다.
   PC는 브라우저 내장 뷰어(iframe blob:). 폰과 터치 기기, 내장 뷰어가 없는 브라우저는 iframe 안 PDF를 못 그려서
   (안드로이드 Chrome 빈 칸, 아이폰 Safari 첫 쪽만) vendor/pdfjs로 쪽마다 canvas에 그려 세로로 넘긴다.
   pdf.js는 처음 미리보기를 열 때만 불러오고, 화면 근처 쪽만 그리고 멀어진 쪽은 지워 큰 파일도 메모리가 차지 않게 한다.
   pdfShow(host, blob|bytes, name) → 닫을 때 부르는 정리 함수. ?pdfjs=1 이면 PC에서도 pdf.js(시험용) */
let PDFJS = null;
async function pdfjsLoad() {
  if (PDFJS) return PDFJS;
  const base = new URL('vendor/pdfjs/', location.href).href;
  const m = await import(`${base}pdf.min.mjs`);
  m.GlobalWorkerOptions.workerSrc = `${base}pdf.worker.min.mjs`;
  PDFJS = { m, opt: { cMapUrl: `${base}cmaps/`, cMapPacked: true, standardFontDataUrl: `${base}standard_fonts/`, wasmUrl: `${base}wasm/`, enableScripting: false, isEvalSupported: false } };
  return PDFJS;
}
const pdfNative = () => !/[?&]pdfjs=1/.test(location.search) && !isMobile() && !matchMedia('(pointer: coarse)').matches && navigator.pdfViewerEnabled !== false;
function pdfShow(host, data, name = '') {
  if (pdfNative()) {
    const url = URL.createObjectURL(new Blob([data], { type: 'application/pdf' }));
    host.innerHTML = `<iframe class="pdf-frame" src="${url}" title="${esc(name)}"></iframe>`;
    return () => URL.revokeObjectURL(url);
  }
  let dead = false, doc = null, task = null, io = null, ro = null;
  host.innerHTML = '<div class="pdfv"><div class="empty">불러오는 중…</div></div>';
  const box = host.firstChild;
  (async () => {
    const { m, opt } = await pdfjsLoad();
    const bytes = data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : new Uint8Array(data).slice();
    if (dead) return;
    task = m.getDocument({ data: bytes, ...opt });
    doc = await task.promise;
    if (dead) return;
    const n = doc.numPages, p1 = (await doc.getPage(1)).getViewport({ scale: 1 });
    let W = 0;
    const width = () => Math.max(200, Math.min(box.clientWidth - 16, 1000));
    box.innerHTML = '';
    const pages = Array.from({ length: n }, (_, i) => {
      const el = document.createElement('div');
      el.className = 'pdfv-pg';
      el.innerHTML = `<span class="pdfv-no">${i + 1} / ${n}</span>`;
      box.appendChild(el);
      return { i, el, ar: p1.height / p1.width, cv: null, job: null, vis: false };
    });
    const size = () => { W = width(); pages.forEach((pg) => { pg.el.style.width = `${W}px`; pg.el.style.height = `${Math.round(W * pg.ar)}px`; }); };
    const drop = (pg) => { pg.job?.cancel(); pg.job = null; if (pg.cv) { pg.cv.width = pg.cv.height = 0; pg.cv.remove(); pg.cv = null; } };
    async function draw(pg) {
      if (pg.cv || dead || !pg.vis) return;
      const page = await doc.getPage(pg.i + 1);
      if (dead || pg.cv || !pg.vis) return;
      const v1 = page.getViewport({ scale: 1 });
      if (Math.abs(v1.height / v1.width - pg.ar) > 0.001) { pg.ar = v1.height / v1.width; pg.el.style.height = `${Math.round(W * pg.ar)}px`; }
      const vp = page.getViewport({ scale: W / v1.width });
      const dpr = Math.min(window.devicePixelRatio || 1, 3, 2400 / vp.width); // 폰 화면 배율만큼 선명하게, 쪽 하나 가로 2400px 안
      const cv = document.createElement('canvas');
      cv.width = Math.floor(vp.width * dpr); cv.height = Math.floor(vp.height * dpr);
      cv.style.width = `${vp.width}px`; cv.style.height = `${vp.height}px`; cv.setAttribute('aria-hidden', 'true');
      pg.cv = cv; pg.el.prepend(cv);
      pg.job = page.render({ canvasContext: cv.getContext('2d'), viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null, canvas: cv });
      try { await pg.job.promise; } catch { if (pg.cv === cv) drop(pg); } finally { if (pg.cv === cv) pg.job = null; }
    }
    size();
    io = new IntersectionObserver((es) => es.forEach((e) => { const pg = pages[+e.target.dataset.i]; pg.vis = e.isIntersecting; if (pg.vis) draw(pg); else drop(pg); }), { root: box, rootMargin: '150% 0px' });
    pages.forEach((pg) => { pg.el.dataset.i = pg.i; io.observe(pg.el); });
    // 폰을 돌리거나 창 폭이 바뀌면 그 폭으로 다시
    ro = new ResizeObserver(() => { if (dead || Math.abs(width() - W) < 8) return; size(); pages.forEach((pg) => { if (pg.cv) { drop(pg); draw(pg); } }); });
    ro.observe(box);
  })().catch(() => { if (!dead) box.innerHTML = '<div class="empty">PDF를 열지 못했습니다</div>'; });
  return () => { dead = true; io?.disconnect(); ro?.disconnect(); task?.destroy(); };
}

/* ---------- 할 일 메모(2026-12-10 사용자 "메모장 기능처럼(우리 업무일지처럼) 쓸 수 있게") ----------
   각자 OneDrive SPACE WORKS/data/todo.txt 한 장(나만 보는 메모, 맡기기 없음). 편집은 업무일지 편집기(openNote, 이름 TM_NAME)를 그대로 쓴다.
   줄 규칙: 맨 앞 [ ] 또는 [] = 체크 칸, [x] = 끝냄(회색 취소선). 줄 안 M/D(또는 YYYY-MM-DD) = 기한, '매월 N일' = 매달 반복.
   대시보드, 폰 첫 화면, 달력, 내 Outlook 종일 일정(tcSync)은 체크 안 된 기한 줄만 본다.
   끝낸 줄은 다음 날 처음 읽을 때(파일 수정일이 오늘 전이면) 파일 아래 '=== 완료 ===' 묶음의 날짜 줄 아래로 옮긴다(들여 쓴 아래 줄도 같이).
   반복 줄은 옮기지 않고 달이 바뀌면 체크를 푼다. 옛 todos.json은 todo.txt가 없을 때 한 번 옮겨 적고 원본은 그대로 둔다 */
const TM_NAME = '@할 일', TM_FILE = 'data/todo.txt', TM_SEP = '=== 완료 ===';
const TM_BOX = /^([\t ]*)(\[[ xXvV]?\])[ \t]?/;
const TM_DATE = /(^|[^\d./-])(?:(\d{4})[.-](\d{1,2})[.-](\d{1,2})|(\d{1,2})\/(\d{1,2}))(?![\d/])/;
const TM_REP = /(?:매월|매달)\s*(\d{1,2})\s*일/;
const tmBoxDone = (b) => /[xv]/i.test(b || '');
const tmInd = (s) => s.match(/^[\t ]*/)[0].replace(/\t/g, '    ').length;
// 줄 안 날짜. 연도 없는 M/D는 오늘에서 가까운 쪽(반년 넘게 지났으면 내년, 반년 넘게 남았으면 작년)
function tmDue(text) {
  const m = TM_DATE.exec(text); if (!m) return null;
  let y = m[2] ? +m[2] : new Date().getFullYear();
  const mo = +(m[3] || m[5]), d = +(m[4] || m[6]);
  if (mo < 1 || mo > 12 || d < 1 || d > new Date(y, mo, 0).getDate()) return null;
  let k = `${y}-${pad(mo)}-${pad(d)}`;
  if (!m[2]) { const dd = diffDays(k, today()); if (dd < -180) k = `${++y}-${k.slice(5)}`; else if (dd > 185) k = `${--y}-${k.slice(5)}`; }
  return { k, at: m.index + m[1].length, len: m[0].length - m[1].length };
}
function tmRepNext(n, from = today()) { // 매월 n일의 다음 날짜(그 달에 n일이 없으면 말일)
  const f = parse(from);
  for (let i = 0; i < 2; i++) {
    const y = f.getFullYear(), mo = f.getMonth() + i, k = ymd(new Date(y, mo, Math.min(n, new Date(y, mo + 1, 0).getDate())));
    if (k >= from) return k;
  }
  return null;
}
function tmLines(main) {
  return String(main || '').split('\n').map((raw, i) => {
    const b = TM_BOX.exec(raw), ind = b ? b[1] : raw.match(/^[\t ]*/)[0], body = b ? raw.slice(b[0].length) : raw.slice(ind.length);
    const rep = TM_REP.exec(body), du = rep ? null : tmDue(body);
    const title = (rep ? body.replace(rep[0], ' ') : du ? `${body.slice(0, du.at)} ${body.slice(du.at + du.len)}` : body).replace(/\(\s*\)/g, '').replace(/\s+/g, ' ').trim();
    return { i, raw, ind, box: b ? b[2] : null, done: !!b && tmBoxDone(b[2]), title, due: rep ? tmRepNext(+rep[1]) : du ? du.k : null, rep: rep ? +rep[1] : 0, id: `L${i}` };
  });
}
// 체크 안 된 기한 줄(반복 줄은 다음 날짜). 대시보드·폰·숫자 배지가 이 목록을 쓴다
const tmTodos = () => (S?.tm?.lines || []).filter((x) => x.title && x.due && !x.done);
const todoSoonN = (td = today()) => tmTodos().filter((t) => diffDays(t.due, td) <= 7).length; // 사이드바, 홈, 폰 배지 기준(12/07): 기한 지남 + 오늘 + 7일 안
function tmDoneSince(k) { // k일 뒤로 끝낸 줄 수(완료 묶음 + 오늘 체크한 줄)
  const top = (l) => TM_BOX.test(l) && !/^[\t ]/.test(l);
  return (S?.tm?.done || []).filter((g) => g.d >= k).reduce((a, g) => a + g.lines.filter(top).length, 0) + (S?.tm?.lines || []).filter((x) => x.done && !x.rep && !x.ind).length;
}
function tmSplit(text) {
  const all = String(text || '').replace(/\r\n?/g, '\n').split('\n'), k = all.findIndex((l) => l.trim() === TM_SEP);
  const main = (k < 0 ? all : all.slice(0, k)).join('\n').replace(/\n+$/, ''), done = [];
  let g = null;
  for (const l of k < 0 ? [] : all.slice(k + 1)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(l.trim())) { g = { d: l.trim(), lines: [] }; done.push(g); continue; }
    if (!l.trim()) continue;
    if (!g) { g = { d: '', lines: [] }; done.push(g); }
    g.lines.push(l);
  }
  return { main, done };
}
function tmJoin(main, done) {
  const d = done.filter((g) => g.lines.length).map((g) => (g.d ? `${g.d}\n` : '') + g.lines.join('\n')).join('\n\n');
  return String(main || '').replace(/\n+$/, '') + (d ? `\n\n${TM_SEP}\n${d}\n` : '\n');
}
const tmPut = (main, done, version) => STORE.writeText(TM_FILE, tmJoin(main, done).replace(/\n/g, '\r\n'), version);
// 다음 날 정리: 끝낸 줄(아래 들여 쓴 줄 포함)을 완료 묶음으로, 달이 바뀌었으면 반복 줄 체크 풀기. 바뀌었으면 true
function tmSweep(t) {
  const td = today(), last = t.mtime ? ymd(new Date(t.mtime * 1000)) : td;
  if (last >= td) return false;
  const L = t.main.split('\n'), keep = [], moved = [];
  let ch = false;
  for (let i = 0; i < L.length; i++) {
    const b = TM_BOX.exec(L[i]);
    if (!b || !tmBoxDone(b[2])) { keep.push(L[i]); continue; }
    if (TM_REP.test(L[i])) { if (last.slice(0, 7) < td.slice(0, 7)) { keep.push(b[1] + '[ ]' + L[i].slice(b[1].length + b[2].length)); ch = true; } else keep.push(L[i]); continue; }
    const base = tmInd(L[i]);
    let j = i + 1; while (j < L.length && L[j].trim() && tmInd(L[j]) > base) j++;
    moved.push(...L.slice(i, j).map((l) => (l.startsWith(b[1]) ? l.slice(b[1].length) : l.trimStart())));
    i = j - 1; ch = true;
  }
  if (moved.length) { if (t.done[0]?.d !== last) t.done.unshift({ d: last, lines: [] }); t.done[0].lines.push(...moved); }
  t.main = keep.join('\n');
  return ch;
}
async function tmFromOld() { // 옛 할 일 목록(todos.json) → 메모 글. 긴 설명·분류는 옮기지 않는다
  const o = await STORE.readJSON('todos'), items = Array.isArray(o.items) ? o.items.filter((x) => x && x.title) : [];
  if (!items.length) return null;
  const MON = /^(.*?)\s*\(\d{4}년\s*\d{1,2}월분\)$/, seen = new Set(), rep = []; // 달마다 만든 줄(월 결산 등)은 '매월 N일' 한 줄로
  const open = items.filter((x) => !x.done).sort(sortTodos).flatMap((x) => {
    const m = MON.exec(x.title);
    if (m && x.due) { if (!seen.has(m[1])) { seen.add(m[1]); rep.push(`[ ] 매월 ${+x.due.slice(8)}일 ${m[1]}`); } return []; }
    return [`[ ] ${x.title}${x.due ? ` ${md(x.due)}` : ''}`];
  });
  open.unshift(...rep);
  const done = {}; items.filter((x) => x.done).forEach((x) => (done[x.doneAt || ''] ||= []).push(`[x] ${x.title}`));
  const ds = Object.keys(done).sort().reverse();
  return open.join('\n') + (ds.length ? `\n\n${TM_SEP}\n${ds.map((d) => (d ? `${d}\n` : '') + done[d].join('\n')).join('\n\n')}` : '');
}
async function tmLoad() {
  const r = await STORE.readText(TM_FILE);
  let t = { ...tmSplit(r.text), version: r.version, mtime: r.mtime };
  if (!r.version) { // 처음: 옛 목록이 있으면 옮겨 적는다
    const old = await tmFromOld().catch(() => null);
    if (old) {
      t = { ...tmSplit(old), version: null, mtime: Date.now() / 1000 };
      try { t.version = await tmPut(t.main, t.done, null); } catch (e) { if (e.status === 409) return tmLoad(); /* 다른 기기가 먼저 옮겼다 */ }
    }
  } else if (!(cur?.name === TM_NAME && (cur.dirty || cur.saving))) {
    const w = { main: t.main, done: t.done.map((g) => ({ d: g.d, lines: [...g.lines] })), mtime: t.mtime };
    if (tmSweep(w)) try { t = { ...w, version: await tmPut(w.main, w.done, t.version), mtime: Date.now() / 1000 }; } catch { /* 다음에 다시 */ }
  }
  t.lines = tmLines(t.main);
  return t;
}
// 편집기 밖(대시보드·달력)에서 고칠 때: 쓰던 글을 먼저 저장하고 최신 본에 적용
async function tmSave(main, msg) {
  S.tm.main = main; S.tm.lines = tmLines(main); counts();
  try {
    S.tm.version = await tmPut(main, S.tm.done, S.tm.version); S.tm.mtime = Date.now() / 1000;
    if (cur?.name === TM_NAME && !cur.dirty) { cur.text = main; cur.version = S.tm.version; }
    if (msg) toast(msg);
    tcSync();
  } catch (e) { toast(e.message); S.tm = await tmLoad().catch(() => S.tm); counts(); render(); }
}
async function tmFlush() {
  if (cur?.name !== TM_NAME) return true;
  await flushNote();
  if (cur.conflict || cur.dirty) { toast(NOTE_CONFLICT); return false; }
  return true;
}
async function tmToggle(id) {
  const x = S.tm.lines.find((l) => l.id === id); if (!x || !(await tmFlush())) return;
  const L = S.tm.main.split('\n'); let i = L[x.i] === x.raw ? x.i : L.indexOf(x.raw);
  if (i < 0) return render();
  L[i] = x.box ? x.ind + (x.done ? '[ ]' : '[x]') + x.raw.slice(x.ind.length + x.box.length) : `${x.ind}[x] ${x.raw.slice(x.ind.length)}`;
  await tmSave(L.join('\n'));
  render();
}
async function tmAppend(line) {
  if (!(await tmFlush())) return;
  const m = S.tm.main.replace(/\n+$/, '');
  await tmSave(m ? `${m}\n${line}` : line, '할 일에 넣었습니다');
}


/* ---------- 할 일 기한 → 내 Outlook 캘린더 종일 일정 (2026-11-14 사용자 "내 캘린더에 종일 일정으로") ----------
   대상: 할 일 메모에서 체크 안 된 기한 줄(반복 줄은 다음 날짜 하나). 2026-12-10 메모로 바꾸며 키를 줄 제목으로(m:제목, 반복은 r:제목).
   연결 표: 내 OneDrive data/todo_cal.json { 키: { id: 일정 id, due, title } }. 줄 제목을 고치면 옛 일정을 지우고 새로 만든다.
   맞추기: 할 일을 저장한 뒤·앱을 열거나 다시 읽은 뒤(바꿀 게 없으면 서버를 부르지 않는다). 실패한 것은 표를 그대로 두어 다음에 다시.
   Outlook에서 지운 일정(404)은 마감·제목이 바뀔 때만 새로 만든다. 그대로면 지운 뜻을 따른다.
   웍스 달력에는 할 일이 따로 보이므로 이 일정은 fetchCal에서 뺀다(tcIsEv). */
const TC = { map: null, version: null, at: 0, ids: new Set(), busy: false, again: false, timer: null, dirty: false };
const tcIsEv = (e) => e.cal === 'me' && (TC.ids.has(e.id) || (e.allDay && String(e.subject).startsWith(OUTLOOK.TODO_PREFIX)));
const tcIndex = () => { TC.ids = new Set(Object.values(TC.map || {}).map((m) => m.id)); };
async function tcLoad() {
  const r = await STORE.readJSON('todo_cal');
  TC.map = r.items && typeof r.items === 'object' && !Array.isArray(r.items) ? r.items : {};
  TC.version = r.version; TC.at = Date.now(); tcIndex();
}
function tcWant() {
  const w = {};
  for (const x of tmTodos()) {
    const p = x.rep ? 'r' : 'm'; let key = `${p}:${x.title}`;
    for (let n = 2; w[key]; n++) key = `${p}:${x.title}#${n}`;
    w[key] = { due: x.due, title: x.title };
  }
  return w;
}
function tcPlan() {
  const want = tcWant(), M = TC.map, ops = [];
  for (const [tid, w] of Object.entries(want)) {
    if (!M[tid]) ops.push({ k: 'add', tid, w });
    else if (M[tid].due !== w.due || M[tid].title !== w.title) ops.push({ k: 'set', tid, w });
  }
  for (const tid of Object.keys(M)) if (!want[tid]) ops.push({ k: 'del', tid });
  return ops;
}
async function tcDo(op, made) {
  const m = TC.map[op.tid];
  try {
    if (op.k === 'del') { if (m?.id) await OUTLOOK.todoRemove(m.id); delete TC.map[op.tid]; TC.dirty = true; return; }
    if (op.k === 'set') {
      try { await OUTLOOK.todoUpdate(m.id, op.w); TC.map[op.tid] = { id: m.id, ...op.w }; TC.dirty = true; return; }
      catch (e) { if (e.status !== 404) throw e; } // Outlook에서 지웠다 + 마감·제목이 바뀌었다: 새로 만든다
    }
    const ev = await OUTLOOK.todoCreate(op.w);
    TC.map[op.tid] = { id: ev.id, ...op.w }; TC.dirty = true; made.push([op.tid, ev.id]);
  } catch { /* 표를 그대로 두면 다음에 다시 */ }
}
// 다른 기기가 표를 먼저 고쳤으면(409) 그쪽 표를 받아, 이번에 만든 일정만 얹는다. 같은 할 일을 그쪽이 먼저 만들었으면 내 것을 지운다
async function tcSave(made) {
  if (!TC.dirty) return;
  for (let i = 0; i < 3; i++) {
    try { TC.version = await STORE.writeJSON('todo_cal', TC.map, TC.version); TC.dirty = false; TC.at = Date.now(); tcIndex(); return; } catch (e) {
      if (e.status !== 409) throw e;
      const mine = TC.map; await tcLoad();
      for (const [tid, id] of made) {
        const r = TC.map[tid];
        if (r && r.id !== id) OUTLOOK.todoRemove(id).catch(() => {});
        else if (mine[tid]?.id === id) TC.map[tid] = mine[tid];
      }
      TC.again = true; // 고치기·지우기는 받은 표로 다시 계산
    }
  }
  throw new Error('todo_cal 저장 충돌');
}
async function tcPass() {
  if (!TC.map) await tcLoad();
  let ops = tcPlan();
  if (!ops.length) return;
  if (Date.now() - TC.at > 30000) { await tcLoad(); ops = tcPlan(); if (!ops.length) return; } // 다른 기기가 이미 맞췄을 수 있다
  const made = [];
  for (let i = 0; i < ops.length; i += 3) { // 처음 켤 때 한꺼번에 생겨도 3개씩 차례로
    if (i) await new Promise((r) => setTimeout(r, 300));
    await Promise.all(ops.slice(i, i + 3).map((op) => tcDo(op, made)));
    await tcSave(made);
  }
  if (made.length > 1) toast(`할 일 기한 ${made.length}건을 내 캘린더에 넣었습니다`);
}
async function tcRun() {
  if (TC.busy) { TC.again = true; return; }
  TC.busy = true;
  try { do { TC.again = false; await tcPass(); } while (TC.again); } catch { /* 다음 저장·새로 읽기 때 다시 */ } finally { TC.busy = false; }
}
function tcSync(delay = 800) { // 잇달아 바꿔도 한 번에
  if (!S || !G.account || !G.isOwner) return; // 지금은 탁지원 계정만(11/14). 대표님 캘린더에는 묻기 전까지 만들지 않는다
  clearTimeout(TC.timer); TC.timer = setTimeout(tcRun, delay);
}

// 왼쪽 메뉴 '메일' 옆 숫자 = 받은편지함 안 읽은 메일 (1분마다, 메일 화면에선 폴더 개수와 같이 갱신)
function setMailCnt(n) {
  if (typeof hbSet === 'function') { hbSet('mail', n); return; } // 사이드바, 홈 바로가기, 폰 홈을 같은 값으로(home.js)
  document.querySelectorAll('[data-cnt=mail]').forEach((el) => { el.textContent = n ? (n > 999 ? '999+' : n) : ''; });
}
async function mailUnread() {
  if (!S || document.hidden) return;
  try {
    const n = (await G.get('/me/mailFolders/inbox?$select=unreadItemCount')).unreadItemCount;
    setMailCnt(n);
    // Outlook·폰에서 읽음/안 읽음을 바꾸면 새 메일이 없어도 폴더 숫자가 낡는다 → 받은편지함 숫자가 다르면 폴더 숫자도 다시 읽기
    const c = route() === 'mail' && ui.mail?.counts?.inbox;
    if (c && c.unread !== n) mailLoadCounts();
  } catch { /* 숫자는 없어도 된다 */ }
}
setInterval(mailUnread, 60000);
document.addEventListener('visibilitychange', mailUnread);

/* 새 메일 알림(PC, 2026-11-10 사용자): 1분마다 받은편지함 최신 메일을 보고, 마지막으로 본 것보다 새로 온 안 읽은 메일을 알린다.
   웍스 창을 보고 있으면 화면 안 토스트, 아니면(최소화·다른 창) 윈도우 알림. 창이 숨어 있어도 돈다. 폰은 앱이 꺼지면 못 돌아 뺌.
   기준 시각은 서버 시간(receivedDateTime)으로 잡는다 — 처음 켤 때 쌓여 있던 메일은 알리지 않는다. 알림 tag=메일 id라 창이 여러 개여도 한 번. */
let mailSeen = null;
async function mailNotify() {
  if (!S || isMobile() || !('Notification' in window)) return;
  try {
    const j = await G.get('/me/mailFolders/inbox/messages?$top=10&$orderby=receivedDateTime desc&$select=id,subject,from,receivedDateTime,isRead');
    const at = (x) => Date.parse(x.receivedDateTime) || 0, top = j.value.length ? at(j.value[0]) : 0;
    if (mailSeen === null) { mailSeen = top; return; }
    const fresh = j.value.filter((x) => at(x) > mailSeen && !x.isRead).reverse();
    if (top > mailSeen) mailSeen = top;
    if (!fresh.length) return;
    mailUnread();
    if (route() === 'mail' && ui.mail) mailLoadCounts(); // 폴더 옆 안 읽은 수·'0 / 74'도 같이(목록만 새로 읽어 숫자가 남던 것)
    if (route() === 'mail' && ui.mail?.folder === 'inbox' && !ui.mail.q && ui.mail.view !== 'read' && !ui.mail.compose) mailLoadList();
    for (const x of fresh) {
      const who = x.from?.emailAddress?.name || x.from?.emailAddress?.address || '';
      if (document.hasFocus()) { toast(`${who || '새 메일'}: ${x.subject || '(제목 없음)'}`); continue; }
      if (Notification.permission !== 'granted') continue;
      const n = new Notification(who || '새 메일', { body: x.subject || '(제목 없음)', tag: x.id, icon: 'icons/icon-192.png' });
      n.onclick = () => { window.focus(); n.close(); mailGoto(x.id); };
    }
  } catch { /* 다음 분에 다시 */ }
}
setInterval(mailNotify, 60000);
// 알림 허용은 PC에서 처음 화면을 누를 때 한 번 묻는다(브라우저가 클릭 없이 묻는 창은 막음)
addEventListener('pointerdown', () => {
  if (!isMobile() && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
}, { once: true });
async function mailGoto(id) {
  const m = mailState();
  if (route() !== 'mail') { location.hash = '#mail'; await new Promise((r) => setTimeout(r, 50)); }
  if (m.folder !== 'inbox' || m.q) { mailFolderSet(m, 'inbox'); m.q = ''; mailDrawFolders(); mailLoadList(); }
  mailOpen(id);
}

function counts() {
  const n = todoSoonN();
  if (typeof hbSet === 'function') hbSet('todos', n, tmTodos().some((t) => t.due && t.due < today())); // 기한 지남이 섞이면 빨강(home.js)
  else document.querySelectorAll('[data-cnt=todos]').forEach((el) => { el.textContent = n || ''; });
  document.querySelectorAll('[data-badge=todos]').forEach((el) => { el.textContent = n || ''; });
  document.querySelectorAll('[data-cnt=programs]').forEach((el) => { el.textContent = S.programs.items.filter((p) => ['설계', '개발 중'].includes(p.status)).length || ''; });
}

function accountMenu() {
  openSheet(`<h3>메뉴</h3><div class="who" style="font-size:var(--fs-md);color:var(--text3);margin:-6px 0 8px">${esc(S.auth.upn)}</div>
    <ul class="menu">
      <li><a href="#deals" data-close>${ico('ticket')}딜소싱</a></li>
      <li><a href="#programs" data-close>${ico('box')}프로그램</a></li>
      ${$('#deal-link') ? `<li><button type="button" id="m-link">${ico('link')}이 화면 링크 복사</button></li>` : ''}
      ${PAGE.querySelector('.deal-jump') ? `<li><a href="#deals/fund" data-close>${ico('file')}출자사업</a></li>` : ''}
      <li><button type="button" id="m-guide">${ico('flag')}사용 안내</button></li>
      <li><button type="button" id="m-errlog">${ico('alert')}오류 기록${typeof ERRLOG === 'object' && ERRLOG.list().length ? `<span class="cnt" style="margin-left:auto">${ERRLOG.list().length}</span>` : ''}</button></li>
      ${typeof pushMenuItem === 'function' ? pushMenuItem() : ''}
      <li><button type="button" id="m-req">${ico('spark')}요청사항<span class="cnt" data-cnt="req" style="margin-left:auto"></span></button></li>
      <li><button type="button" id="m-refresh">${ico('refresh')}새로고침</button></li>
      <li><button type="button" id="m-logout">${ico('ext')}로그아웃</button></li>
    </ul>`, (el, close) => {
    el.querySelectorAll('[data-close]').forEach((a) => a.addEventListener('click', close));
    el.querySelector('#m-refresh').onclick = async () => { close(); CALC = {}; await load(); render(); toast('최신 내용으로 바꿨습니다'); };
    el.querySelector('#m-logout').onclick = () => G.logout();
    el.querySelector('#m-link')?.addEventListener('click', () => { close(); $('#deal-link')?.click(); }); // 폰은 제목 줄을 숨기므로 여기서(2027-01-01)
    el.querySelector('#m-req').onclick = () => { close(); if (typeof rqOpen === 'function') rqOpen(); };
    el.querySelector('#m-guide').onclick = () => { close(); setTimeout(() => gdOpen(true), 150); };
    el.querySelector('#m-errlog').onclick = () => { close(); setTimeout(errLogOpen, 150); };
    el.addEventListener('click', (e) => { if (e.target.closest('[data-push-toggle]') && typeof pushToggle === 'function') pushToggle(); }); // 폰 알림 켜기·끄기(push.js)
    if (typeof rqCount === 'function') rqCount();
  });
}

function foot() {
  $('#side-foot').innerHTML = `<button type="button" class="side-guide" id="side-guide">${ico('help')}사용 안내</button><div class="who"><span class="dot ok"></span>${esc(S.auth.upn)}</div><button class="btn ghost sm" id="logout" style="padding:0;height:24px">로그아웃</button>`;
  $('#logout').onclick = () => G.logout();
  $('#side-guide').onclick = () => { if (typeof gdOpen === 'function') gdOpen(true); };
}

// ---------- 라우팅 ----------
const route = () => (location.hash || '#home').slice(1);
// 화면 설명(ⓘ): 키는 route(딜소싱은 'deals/<탭>'), 값 {title, rows: [[소제목, 글 또는 글 배열]]}. 각 화면 js가 채우고, 요약 줄(엑셀·새로고침 앞)에 infoBtn(키)로 버튼을 둔다
const TAB_INFO = {};
function infoOpen(k) {
  const x = TAB_INFO[k]; if (!x) return;
  // 글: 문자열 = 문단, 배열 = 목록, {table: [[머리...], [행...], ...]} = 표. 배열 안에 표·문단을 섞어도 된다
  const one = (t) => (t && t.table ? `<div class="info-tbl"><table><thead><tr>${t.table[0].map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${t.table.slice(1).map((r) => `<tr>${r.map((c, i) => `<td data-h="${esc(t.table[0][i] || '')}">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : `<p>${esc(t)}</p>`);
  const body = (t) => (Array.isArray(t) ? `<ul>${t.map((s) => (typeof s === 'string' ? `<li>${esc(s)}</li>` : `</ul>${one(s)}<ul>`)).join('')}</ul>`.replace(/<ul><\/ul>/g, '') : one(t));
  const main = `${x.asof ? `<div class="info-asof">${esc(x.asof)}</div>` : ''}<dl class="info-dl">${x.rows.map(([h, t]) => `<dt>${esc(h)}</dt><dd>${body(t)}</dd>`).join('')}</dl>`;
  const sum = isMobile() ? PAGE.querySelector('.ipo-page.top-fold > .ipo-top .ipo-sumrow')?.innerHTML : ''; // 폰에서 접은 요약 숫자(mfTop)
  openSheet(`<div class="info-head"><h3>${esc(x.title)}</h3><button class="btn sm" type="button" data-info-win aria-label="새 창에서 열기">${ico('ext', 'sm')}<span>새 창에서 열기</span></button></div>${sum ? `<div class="info-sum">${sum}</div>` : ''}${main}`, (el) => {
    // 새 창: 같은 내용을 웍스 글꼴·스타일만 입힌 HTML(blob)로 새 탭에 연다. 로그인·스크립트가 필요 없다
    el.querySelector('[data-info-win]').onclick = () => {
      const css = (f) => `<link rel="stylesheet" href="${esc(new URL(f, location.href).href)}">`;
      const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(x.title)} · 화면 설명</title>${css('fonts/pretendard.css')}${css('style.css')}
        <style>html, body { height: auto; } body { background: var(--card); } .info-page { max-width: 1120px; margin: 0 auto; padding: 40px 32px 64px; } .info-page h3 { margin: 0 0 4px; font-size: 24px; line-height: 32px; } @media (max-width: 760px) { .info-page { padding: 24px 16px 48px; } }</style></head>
        <body><main class="info-page"><h3>${esc(x.title)}</h3>${main}</main></body></html>`;
      window.open(URL.createObjectURL(new Blob([html], { type: 'text/html' })), '_blank', 'noopener');
    };
  }, 'info');
}
const infoBtn = (k) => (TAB_INFO[k] ? `<button class="btn ghost info-btn" type="button" data-info="${esc(k)}" aria-label="화면 설명">${ico('info', 'sm')}<span class="info-txt">화면 설명</span></button>` : '');
document.addEventListener('click', (e) => { const b = e.target.closest('[data-info]'); if (b) infoOpen(b.dataset.info); });
const CRUMB = { home: '대시보드', todos: '할 일', calendar: '일정', mail: '메일', contacts: '연락처', funds: '펀드·출자', news: '딜 뉴스', deals: '딜소싱', pipeline: '파이프라인', industry: '산업 리서치', market: '시장동향', valuation: '가치평가', aftercare: '사후관리', weekly: '주간회의', files: '공용 폴더', gp: 'GP 등록', corp: '법인 설립', fss: '금감원 면담', comp: '컴플 및 법률', seal: '전자서명', room: '회의실', cash: '자금', card: '법인카드', notes: '업무일지·회의록', programs: '프로그램', homepage: '홈페이지', logo: '로고' };
function render() {
  if (!S) return; // 로그인·데이터 읽기 전 hashchange
  if (typeof spView !== 'undefined') spView = ''; // 스페이스테크 › 상장·딜의 우주 거르기는 그 화면에서만(space.js)
  let r = route();
  const solo = r.startsWith('facts/') && typeof renderFactsSolo === 'function'; // 팩트시트 한 회사 단독 화면(팩트시트 탭 줄을 누르면 새 탭, 12/04). 사이드바·위 띠 없이
  const ppSolo = r.startsWith('pipeline/') && r.length > 9 && typeof renderPipelineSolo === 'function'; // 파이프라인 딜 단독 화면(목록 줄을 누르면 새 탭, 12/04)
  document.body.classList.toggle('fs-solo-on', solo || ppSolo);
  if (typeof ppS === 'object' && !ppSolo) ppS.solo = null;
  if (solo) { document.body.dataset.route = 'facts'; renderFactsSolo(PAGE, r.slice(6)); return; }
  if (ppSolo) { document.body.dataset.route = 'pipeline'; renderPipelineSolo(PAGE, r.slice(9)); return; }
  if (r === 'news' || r === 'pipeline') { r = `deals/${r}`; history.replaceState(null, '', `#${r}`); } // 주소에 #pipeline, #news만 쳐도 그 화면으로(전엔 고른 탭이 없어 멈춤)
  const nwHash = /^(?:deals\/)?news\/(\w+)$/.exec(r); // #deals/news/ours → 딜 뉴스의 그 분류로(알림 메일 '전체 N건 보기', 12/14). 고른 분류는 nwFilter에 남기고 주소는 #deals/news로 되돌려 탭 전환과 뒤로 가기는 그대로
  if (nwHash) {
    if (typeof nwS === 'object' && typeof NW_CATS !== 'undefined' && NW_CATS.some(([k]) => k === nwHash[1])) { nwS.lock = ''; nwS.cat = nwHash[1]; nwSave(); }
    r = 'deals/news'; history.replaceState(history.state, '', `#${r}`); hRoute = r;
  }
  const dq = /^deals\/(\w+)\?(.*)$/.exec(r); // #deals/<탭>?co=<키>&q=<이름> → 그 탭에서 그 회사를 펼침(dealDeepGo). 주소는 #deals/<탭>으로 되돌려 탭 전환과 뒤로 가기는 그대로
  if (dq) { r = `deals/${dq[1]}`; history.replaceState(history.state, '', `#${r}`); hRoute = r; const dp = new URLSearchParams(dq[2]); if (!(typeof tgLinkGo === 'function' && tgLinkGo(dq[1], dp))) dealDeepGo(dp); } // 산업, 조건이 든 타깃 링크는 tgLinkGo
  if (r === 'funds' || r === 'industry/space/fund') { r = 'deals/fund'; history.replaceState(history.state, '', `#${r}`); hRoute = r; } // 출자사업은 12/29 투자업무 › 펀드·출자로 옮김(옛 산업 리서치 주소도 열림)
  if (r === 'spacetech' || r === 'deals/spacetech') r = 'industry/space'; // 옛 사이드바 스페이스테크 주소(12/22 산업 리서치로 넓힘)
  const ind = /^industry(?:\/([\w-]+))?(?:\/(\w+))?$/.exec(r); // 산업 리서치: #industry/<산업>/<화면이나 묶음>. 산업만이면 그 산업에서 마지막으로 본 화면, 없으면 마지막으로 본 산업
  if (ind) {
    ui.indKey = indOk(ind[1]) || indCur(); ui.dealTab = indSub(ui.indKey, ind[2] || '');
    const want = `industry/${ui.indKey}/${ui.dealTab}`;
    if (r !== want) { history.replaceState(history.state, '', `#${want}`); hRoute = want; } // 사이드바 #industry를 다시 눌러도 바뀌도록 주소를 화면까지
    r = 'industry';
  }
  if (r === 'deals' || r.startsWith('deals/')) { ui.dealTab = dealSub(r.slice(6)); r = DEAL_PAGE[ui.dealTab] || 'deals'; if (SPACE_GROUPS.some((g) => g[3].includes(ui.dealTab))) ui.indKey = 'space'; } // #deals/spr 등 옛 스페이스테크 주소는 산업 리서치 › 스페이스테크 // #deals/ipo → 딜소싱 > 상장 > 신규상장, #deals/news → 뉴스
  if (/^valuation[/?]/.test(r)) r = 'valuation'; // 가치평가 > 탭, 보는 회사는 ?co=<이름>(valuation.js vaUrl)
  if (r.startsWith('market/')) r = 'market'; // 시장동향 > Pre-IPO·PE 동향
  if (r.startsWith('aftercare/')) r = 'aftercare'; // 사후관리 > 보고 일정, 출자자 보고, 안내, 회사(#aftercare/co/<id>/<화면>, ac.js)
  if (r.startsWith('cash/')) r = 'cash'; // 자금 > 계좌·수입·지출·자금계획
  if (r === 'cash' && !(typeof csAllowed === 'function' && csAllowed())) r = 'home'; // 탁지원과 대표님 두 분만(cash.js CS_USERS, 대표님은 보기 전용)
  if (r === 'card' && !(typeof ckAllowed === 'function' && ckAllowed())) r = 'home'; // 개인업무 › 법인카드: 카드를 쓰는 탁지원, 유선열 계정만(cashcard.js)
  if (r.startsWith('seal/')) r = 'seal'; // 전자서명 > 결재함·날인 대장·내 도장, #seal/<요청 번호>는 그 요청을 연다(seal.js)
  if (r === 'seal' && !(typeof slAllowed === 'function' && slAllowed())) r = 'home'; // 세 분 계정만(seal.js SL_USERS)
  if (r === 'gp') { r = gpLast(); history.replaceState(null, '', `#${r}`); } // 사이드바 GP 등록 → 이 창에서 마지막으로 본 탭(처음은 법인 설립)
  if (r === 'contacts' && !(typeof ctAllowed === 'function' && ctAllowed())) r = 'home'; // 연락처(contacts.js)
  if (r.startsWith('room/')) r = 'room'; // #room/g-ok: Google 연결에서 돌아옴(room.js)
  if (r === 'room' && !(typeof roomAllowed === 'function' && roomAllowed())) r = 'home';
  for (const k of ['files', 'weekly']) if (r === k || r.startsWith(`${k}/`)) { try { ui.filesPath = decodeURIComponent(r.slice(k.length + 1)); } catch { ui.filesPath = ''; } r = k; } // #files/00. 전체 공유/01. 명함 → 공용 폴더의 그 폴더
  if (r === 'logo' && !(typeof lgAllowed === 'function' && lgAllowed())) r = 'home';
  r = CRUMB[r] ? r : 'home';
  const navR = GP_TABS.some(([k]) => k === r) ? 'gp' : r; // 법인 설립, 금감원 면담, 컴플 및 법률은 사이드바 'GP 등록' 하나로(12/14)
  document.querySelectorAll('[data-r]').forEach((a) => a.classList.toggle('on', a.dataset.r === navR));
  navDev(['programs', 'homepage', 'logo'].includes(r));
  document.body.dataset.route = r;
  if (r !== 'notes') document.body.classList.remove('note-open');
  if (cur?.dirty && r !== (cur.name === TM_NAME ? 'todos' : 'notes')) flushNote(); // 업무일지·할 일 메모를 쓰다 다른 메뉴로 가도 저장
  $('#crumb').textContent = CRUMB[navR];
  { let g = document.querySelector(`#nav a[data-r="${navR}"]`); while (g && !g.matches('.grp')) g = g.previousElementSibling || g.parentElement.closest('#nav > *'); const c = $('.crumb > span'); if (c) c.textContent = g?.textContent.trim() || '개인업무'; } // 사이드바 묶음 이름
  if (!isMobile()) document.querySelector(`#nav a[data-r="${navR}"]`)?.scrollIntoView({ block: 'nearest' }); // 낮은 화면에서 고른 메뉴가 가려지지 않게
  document.title = r === 'home' ? 'UNIVERSE WORKS' : `${CRUMB[r]} - UNIVERSE WORKS`; // 창 이름도 화면 이름으로
  ({ home: renderHome, todos: renderTodos, calendar: renderCalendar, mail: renderMail, funds: renderDeals, news: renderDeals, deals: renderDeals, pipeline: renderDeals, industry: renderDeals, market: () => (typeof renderMarket === 'function' ? renderMarket() : (PAGE.innerHTML = '<div class="card"><div class="empty">준비 중</div></div>')), valuation: () => (typeof renderValuation === 'function' ? renderValuation() : (PAGE.innerHTML = '<div class="card"><div class="empty">준비 중</div></div>')), aftercare: () => (typeof renderAftercare === 'function' ? renderAftercare() : (PAGE.innerHTML = '<div class="card"><div class="empty">준비 중</div></div>')), weekly: () => renderFiles(PAGE, 'weekly'), files: () => (typeof renderFiles === 'function' ? renderFiles(PAGE) : (PAGE.innerHTML = '<div class="card"><div class="empty">준비 중</div></div>')), corp: () => renderGp('corp'), fss: () => renderGp('fss'), comp: () => renderGp('comp'), seal: () => renderSeal(PAGE), contacts: () => renderContacts(), room: () => (typeof renderRoom === 'function' ? renderRoom(PAGE) : renderHome()), cash: () => renderCash(PAGE), card: () => renderCard(PAGE), programs: renderPrograms, notes: renderNotes, homepage: renderHomepage, logo: renderLogo }[r] || renderHome)();
  segFit(PAGE.querySelector('.deal-seg')); // 딜소싱·시장동향 탭 줄
  PAGE.querySelectorAll(SEG_MORE).forEach(segFit);
  segFit(PAGE.querySelector('.deal-sub')); // 하위 탭 줄(타깃 다섯 탭은 1100보다 좁으면 넘친다)
  if (typeof slBadge === 'function') slBadge(); // 전자서명 내 차례 숫자(5분 넘었으면 다시 읽음)
  if (typeof hbRoute === 'function') hbRoute(); // 처리할 숫자 칠하기와 다시 세기(home.js)
}
/* GP 등록(12/14 사용자 "추천대로", 사이드바가 PC 화면 높이를 넘어서): 법인 설립(#corp), 금감원 면담(#fss), 컴플 및 법률(#comp)을 탭 하나로 묶음.
   주소는 그대로 살려 즐겨찾기와 알림 메일 링크가 그대로 열리고, 탭을 누르면 그 주소로 옮겨 뒤로 가기도 된다. 세 화면 모두 모든 계정에 열려 있음 */
const GP_TABS = [['fss', '금감원 면담', 'flag'], ['corp', '법인 설립', 'home'], ['comp', '컴플 및 법률', 'scale']];
const gpLast = () => { const k = viewGet('gp.tab', 'fss'); return GP_TABS.some(([t]) => t === k) ? k : 'fss'; }; // 진행 중인 금감원 면담이 먼저(2027-01-01)
function renderGp(k) {
  viewSet('gp.tab', k);
  PAGE.innerHTML = `<div class="page-head"><h1>GP 등록</h1></div>
    <div class="deal-seg gp-seg" role="tablist">${GP_TABS.map(([t, n, i]) => `<button type="button" role="tab" data-dt="#${t}" aria-selected="${t === k}" class="${t === k ? 'on' : ''}">${ico(i)}${n}</button>`).join('')}</div>
    <div id="gp-host" class="gp-host"></div>`;
  PAGE.querySelectorAll('.gp-seg [data-dt]').forEach((b) => b.addEventListener('click', () => { if (!b.classList.contains('on')) location.hash = b.dataset.dt; })); // 쓰던 메모가 있으면 prep.js가 먼저 묻는다
  const host = $('#gp-host');
  if (k !== 'comp') renderPrep(host, k);
  else if (typeof renderComp === 'function') renderComp(host);
}
/* 사이드바 '개발' 묶음(프로그램, 홈페이지, 로고): 탁지원 계정에만, 로고는 대표님 두 분도. 제목을 눌러 접고 펴며 기본은 접힘(탁지원 계정). 펼침은 이 기기에 기억(localStorage works.nav.dev).
   그 화면에 있을 때는 기억과 상관없이 펼쳐 고른 메뉴가 보이게 */
function navDev(force) {
  const b = document.querySelector('.nav [data-grp="dev"]'), body = $('#nav-dev'); if (!b || !body) return;
  let v = null; try { v = localStorage.getItem('works.nav.dev'); } catch { /* 기억 못 해도 된다 */ }
  let open = v === '1' || (v === null && !G.isOwner); // 대표님 계정은 로고 하나뿐이라 처음에 펼쳐 둔다. 메뉴가 안 보이는 계정은 안의 메뉴가 모두 숨겨져 있다
  open = open || !!force;
  b.setAttribute('aria-expanded', String(open)); body.hidden = !open;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('.nav [data-grp="dev"]'); if (!b) return;
  const open = b.getAttribute('aria-expanded') !== 'true';
  try { localStorage.setItem('works.nav.dev', open ? '1' : '0'); } catch { /* 기억 못 해도 된다 */ }
  b.setAttribute('aria-expanded', String(open)); $('#nav-dev').hidden = !open;
});
window.addEventListener('hashchange', () => { if (!updReload()) render(); }); // 새 버전이 받아져 있으면 메뉴를 옮길 때 새로 고침
// '메일' 메뉴: 다른 메뉴에서 오면 받은편지함부터(mailInboxReset). 메일 화면에서 다시 누르면 주소가 같아 hashchange가 안 오니 직접 받은편지함으로
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-r="mail"]');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || typeof mailHome !== 'function') return;
  if (route() !== 'mail') { mailInboxReset(); return; }
  e.preventDefault(); mailHome();
});

/* 뒤로 가기: 화면 안에서 한 겹(창·패널·메일 읽기·상세) 열 때마다 기록을 하나 쌓고, 뒤로 가면 맨 위 한 겹만 닫는다.
   앱 안 버튼으로 닫은 겹의 기록은 지우지 않는다(history.go를 섞으면 메뉴 이동과 꼬인다). 대신 뒤로 갈 때 건너뛴다. */
const LAYERS = []; // { depth, route, close, leave }
let hSeq = 0, hCur = 0, hRoute = route(), hSkipping = false;
// 번호는 시각 기준: 새로 고친 뒤에 쌓는 기록이 그 전 기록보다 항상 크다(뒤로/앞으로 구분)
const hStamp = (layer) => { hSeq = Math.max(Date.now(), hSeq + 1); hCur = hSeq; return { layer, seq: hCur }; };
if (!history.state?.seq) history.replaceState(hStamp(0), ''); else hCur = history.state.seq;
// close: 뒤로 가기로 닫을 때(false를 돌려주면 안 닫힘), leave: 다른 메뉴로 옮길 때. 돌려주는 함수는 앱 안에서 닫았을 때 부른다
function pushLayer(close, leave) {
  const L = { depth: (history.state?.layer || 0) + 1, route: route(), close, leave };
  history.pushState(hStamp(L.depth), '');
  LAYERS.push(L);
  return () => { const i = LAYERS.indexOf(L); if (i >= 0) LAYERS.splice(i, 1); };
}
window.addEventListener('hashchange', () => {
  if (!history.state?.seq) history.replaceState(hStamp(0), ''); // 새로 연 메뉴 기록에도 번호
  const r = route();
  LAYERS.filter((L) => L.route !== r).forEach((L) => { LAYERS.splice(LAYERS.indexOf(L), 1); L.leave?.(); });
});
window.addEventListener('popstate', async (e) => {
  // 번호 없는 기록 = 방금 링크·주소로 새로 이동한 것(같은 주소 링크를 다시 눌러도 온다). 뒤로 가기가 아니다
  if (!e.state) { history.replaceState(hStamp(0), ''); hRoute = route(); hSkipping = false; return; }
  const st = e.state, d = st.layer || 0, r = route(), crossed = r !== hRoute;
  const back = !st.seq || st.seq < hCur;
  hCur = st.seq || hCur; hRoute = r;
  if (!back) { hSkipping = false; return; } // 앞으로 가기는 그대로
  let closed = false;
  for (const L of LAYERS.filter((x) => x.route === r && x.depth > d).sort((a, b) => b.depth - a.depth)) {
    LAYERS.splice(LAYERS.indexOf(L), 1);
    if ((await L.close()) === false) { // 닫지 않기로 함(작성 중인 메일 등): 기록을 다시 쌓는다
      L.depth = (history.state?.layer || 0) + 1; history.pushState(hStamp(L.depth), ''); LAYERS.push(L); hSkipping = false; return;
    }
    closed = true;
  }
  if (d > 0 && !LAYERS.some((L) => L.route === r && L.depth === d)) { if (!hSkipping) hSkipping = closed || crossed ? 'done' : 'none'; history.back(); return; } // 이미 닫힌 겹의 기록
  if (hSkipping) { const k = hSkipping; hSkipping = false; if (k === 'none' && !closed && !crossed) history.back(); return; } // 건너뛰는 동안 아무것도 안 닫혔으면 한 번 더
  if (!closed && !crossed) history.back(); // 누른 뒤로 가기가 화면에 아무 변화도 없었으면 한 번 더
});

// ---------- 할 일 공통 ----------
function dueInfo(t) {
  if (!t.due) return { cls: '', txt: '' };
  const d = diffDays(t.due, today());
  if (t.done) return { cls: '', txt: md(t.due) };
  if (d < 0) return { cls: 'over', txt: `${-d}일 지남` };
  if (d === 0) return { cls: 'today', txt: '오늘' };
  if (d === 1) return { cls: '', txt: '내일' };
  return { cls: '', txt: mdw(t.due) };
}
const sortTodos = (a, b) => (a.due || '9999').localeCompare(b.due || '9999') || (a.created || a.at || '').localeCompare(b.created || b.at || '');

const toggleTodo = (id) => tmToggle(id);

// ---------- 홈 ----------
function greet(h) { return h < 6 ? '늦은 시간까지 수고 많으십니다' : h < 12 ? '좋은 아침입니다' : h < 18 ? '좋은 오후입니다' : '오늘도 수고 많으셨습니다'; }

function renderHome() {
  if (isMobile()) return renderHomeMobile();
  const td = today(), d = new Date();
  const open = tmTodos();
  const over = open.filter((t) => t.due && t.due < td).sort(sortTodos);
  const dueToday = open.filter((t) => t.due === td);
  const soon = open.filter((t) => t.due && t.due > td && diffDays(t.due, td) <= 7).sort(sortTodos);
  const weekEnd = ymd(addDays(weekStart(d), 6));
  const thisWeek = open.filter((t) => t.due && t.due >= td && t.due <= weekEnd);
  const doneWeek = tmDoneSince(ymd(weekStart(d)));
  const ms = S.milestones.items.filter((m) => m.date >= td).sort((x, y) => x.date.localeCompare(y.date)).slice(0, 2);
  const prog = S.programs.items.filter((p) => ['설계', '개발 중'].includes(p.status));
  const b = S.briefing, bt = b.mtime ? new Date(b.mtime * 1000) : null;
  const nTodo = over.length + dueToday.length + soon.length;
  const stat = (tab, cls, label, n) => `<a href="#todos" class="hs-it"><span class="hs-k">${label}</span><b class="hs-v ${n ? cls : ''}">${n}</b></a>`;
  // 12/06 첫눈에 오늘 할 것: 오른쪽 맨 위에 인사·D-day → 오늘·내일 일정 → 해야 할 일(현황 숫자 포함). 달력은 왼쪽 위 그대로(PC 일정 메뉴 대신)
  PAGE.innerHTML = `${typeof hmQuickHTML === 'function' ? `<nav class="hm-quick" aria-label="바로가기">${hmQuickHTML()}</nav>` : ''}
    <div class="home">
      <div class="col">
        <section class="card sec-month" id="home-month"></section>
        <div id="home-pp"></div>
        <div id="home-pn"></div>
        <div id="home-ev"></div>
        <div id="home-ipo"></div>
        <div id="home-news"></div>
        <div id="home-exit"></div>
        <section class="card sec-brief" ${!b.text && !G.isOwner ? 'hidden' : ''}>
          <div class="card-head"><h2>AI 브리핑</h2><span class="meta">${bt ? `${bt.getMonth() + 1}/${bt.getDate()} ${pad(bt.getHours())}:${pad(bt.getMinutes())} 갱신` : ''}</span></div>
          <div class="card-body brief">${b.text ? mdRender(b.text) : '<div class="empty">브리핑 없음</div>'}</div>
        </section>
      </div>
      <div class="col">
        <section class="card sec-profile">
          <div class="hp-top"><div class="nm">${esc(myName())} 님, ${greet(d.getHours())}</div><div class="dp">${esc(myRole())}</div></div>
          <div class="hp-kv">
            <div class="kv"><span class="k">${d.getMonth() + 1}월 ${d.getDate()}일 (${WD[d.getDay()]})</span><span class="v blue" id="live-time">${pad(d.getHours())}:${pad(d.getMinutes())}</span></div>
            ${G.isOwner ? `<div class="kv"><span class="k">입사 후</span><span class="v">Day-${workDay(td)}</span></div>` : ''}
            ${ms.map((m) => `<a class="kv" href="#calendar"><span class="k">${esc(m.title.replace(/\s*\(.*\)$/, ''))}</span><span class="v">D-${diffDays(m.date, td)}</span><span class="s">${mdw(m.date)}</span></a>`).join('')}
          </div>
        </section>
        <div id="home-mb" hidden></div>
        <section class="card sec-today">
          <div class="card-head"><h2>오늘·내일 일정</h2><a class="btn sm act" href="#calendar">일정</a></div>
          <div class="card-body" id="home-cal"><div class="empty">불러오는 중…</div></div>
        </section>
        <section class="card sec-todo">
          <div class="card-head"><h2>해야 할 일 <span class="n">${nTodo}</span></h2><a class="btn sm act" href="#todos">전체 보기</a></div>
          <div class="hs">${stat('over', 'red', '기한 지남', over.length)}${stat('today', 'blue', '오늘 마감', dueToday.length)}${stat('open', '', '이번 주 마감', thisWeek.length)}${stat('done', '', '이번 주 완료', doneWeek)}</div>
          <div class="card-body">
            ${homeTodoBlock('기한 지남', over)}${homeTodoBlock('오늘', dueToday, true)}${homeTodoBlock('7일 안', soon)}
            ${!nTodo ? (open.length ? homeTodoBlock('다음 마감', [...open].sort(sortTodos).slice(0, 3)) : `<div class="empty">마감 있는 할 일 없음</div>`) : ''}
          </div>
        </section>
        <section class="card sec-notes">
          <div class="card-head"><h2>업무일지·회의록</h2><a class="btn sm act" href="#notes">전체</a></div>
          <div class="card-body"><ul class="list">${homeNotesHtml()}</ul></div>
        </section>
        <section class="card sec-prog">
          <div class="card-head"><h2>진행 중 프로그램</h2><a class="btn sm act" href="#programs">전체</a></div>
          <div class="card-body"><ul class="list">${prog.map((p) => `
            <li><div class="t"><div class="ttl">${esc(p.name)}</div></div><span class="chip blue">${esc(p.status)}</span></li>`).join('') || '<div class="empty">진행 중인 프로그램이 없습니다.</div>'}</ul></div>
        </section>
      </div>
    </div>`;
  PAGE.querySelectorAll('[data-toggle]').forEach((el) => el.addEventListener('change', () => toggleTodo(el.dataset.toggle)));
  homeNotesBind(PAGE);
  homeCalendar();
  mountMonth($('#home-month'));
  if (typeof ipoHomeBlock === 'function') ipoHomeBlock().then((h) => { const box = $('#home-ipo'); if (box) { if (h) { box.outerHTML = h; if (typeof ipoHomeBrief === 'function') { $('.ipo-home .card-body')?.insertAdjacentHTML('afterbegin', ipoHomeBrief()); homeMerge($('.ipo-home'), 'ipoGo'); } } else box.remove(); } }).catch(() => {});
  if (typeof eventsHomeBlock === 'function') eventsHomeBlock().then((h) => { const box = $('#home-ev'); if (box) { if (h) { box.outerHTML = h; homeMerge($('.ev-home'), 'evGo'); } else box.remove(); } }).catch(() => {});
  if (typeof newsHomeBlock === 'function') newsHomeBlock().then((h) => { const box = $('#home-news'); if (box) { if (h) box.outerHTML = h; else box.remove(); } }).catch(() => {});
  if (typeof pipeHomeBlock === 'function') pipeHomeBlock().then((h) => { const box = $('#home-pp'); if (box) { if (h) box.outerHTML = h; else box.remove(); } }).catch(() => {});
  homePrenew();
  homeExit();
  if (typeof mbMount === 'function') mbMount(); // 아침 브리핑(mbrief.js, 탁지원만)
  if (typeof hbPaintAll === 'function') hbPaintAll(); // 맨 위 바로가기 숫자(home.js)
}
// 행사, 락업 카드: 위 요약 상자와 아래 목록에 같은 회사가 두 번 나오지 않게, 할 일 한 줄만 목록으로 옮기고 상자에서 뺀다(renderHome, 2027-01-01)
function homeMerge(card, key) {
  const box = card?.querySelector('.home-brief'); if (!box) return;
  box.querySelectorAll('.lnk').forEach((a) => {
    const li = [...card.querySelectorAll('.list > li')].find((x) => x.dataset[key] === a.dataset[key]); if (!li) return;
    const act = a.querySelector('.nb-a')?.textContent; if (act) li.querySelector('.t')?.insertAdjacentHTML('beforeend', `<div class="meta hm-act">${esc(act)}</div>`);
    a.closest('li').remove();
  });
  if (!box.querySelector('.lnk')) box.remove();
}
// 회수 사례(exit.js exitHomeBlock, 2026-12-16 배청준 대표님 요청): PC 홈 왼쪽 딜 뉴스 아래, 폰 홈 맨 아래
function homeExit() {
  if (typeof exitHomeBlock !== 'function') { $('#home-exit')?.remove(); return; }
  exitHomeBlock().then((h) => { const box = $('#home-exit'); if (!box) return; if (h) { box.outerHTML = h; exitHomeBind($('#home-exit')); } else box.remove(); }).catch(() => { $('#home-exit')?.remove(); });
}
// 이번 주 새로 걸린 후보(round.js prenewHomeBlock, 2026-11-18): PC 홈 왼쪽 위, 폰 홈 '오늘' 아래
function homePrenew() {
  if (typeof prenewHomeBlock !== 'function') { $('#home-pn')?.remove(); return; }
  prenewHomeBlock().then((h) => { const box = $('#home-pn'); if (!box) return; if (h) { box.outerHTML = h; prenewBind($('#home-pn')); } else box.remove(); }).catch(() => { $('#home-pn')?.remove(); });
}

// ---------- 폰 첫 화면: 인사 → 메뉴 모음(하이웍스 앱처럼) → 오늘 한 묶음. 12/06 오늘을 위로 올렸다가 12/16 사용자 "일정이 메일 등 네모 박스보다 위에 보이지 않게"로 메뉴를 다시 위로, 12/22 사용자 "달력 넣어놓기로 했잖아"로 오늘 목록 자리에 월 달력(펼친 채, 고른 날 일정이 바로 아래) ----------
function renderHomeMobile() {
  const td = today(), d = new Date();
  const open = tmTodos();
  const over = open.filter((t) => t.due && t.due < td).sort(sortTodos);
  const dueToday = open.filter((t) => t.due === td);
  const ms = S.milestones.items.filter((m) => m.date >= td).sort((x, y) => x.date.localeCompare(y.date)).slice(0, 2);
  const prog = S.programs.items.filter((p) => ['설계', '개발 중'].includes(p.status)).length;
  const menu = [
    ['#mail', 'mail', '메일', '<i class="mh-n" data-hb="mail" hidden></i>'],
    ...(typeof ctAllowed === 'function' && ctAllowed() ? [['#contacts', 'user', '연락처', '']] : []),
    ['#calendar', 'cal', '일정', '<i class="mh-n" data-hb="cal" hidden></i>'],
    ...(typeof roomAllowed === 'function' && roomAllowed() ? [['#room', 'door', '회의실', '']] : []),
    ['#todos', 'check', '할 일', '<i class="mh-n" data-hb="todos" hidden></i>'],
    ['#notes', 'file', '업무일지·회의록', ''],
    ...(typeof ckAllowed === 'function' && ckAllowed() ? [['#card', 'card', '법인카드', '']] : []),
    ['#deals/fund', 'coins', '펀드·출자', ''],
    ['#deals/news', 'news', '딜 뉴스', ''],
    ['#market', 'chart', '시장동향', ''],
    ...DEAL_GROUPS.map(([g, t, i]) => [`#deals/${g}`, i, t, '']),
    ['#industry', 'spark', '산업 리서치', ''],
    ['#deals/pipeline', 'inbox', '파이프라인', '<i class="mh-n" data-hb="pipeline" hidden></i>'],
    ['#valuation', 'calc', '가치평가', ''],
    ['#aftercare', 'done', '사후관리', ''],
    ['#weekly', 'week', '주간회의', ''],
    ['#files', 'folder', '공용 폴더', ''],
    ['#gp', 'flag', 'GP 등록', ''],
    ...(typeof slAllowed === 'function' && slAllowed() ? [['#seal', 'pen', '전자서명', '<i class="mh-n" data-hb="seal" hidden></i>']] : []),
    ...(typeof csAllowed === 'function' && csAllowed() ? [['#cash', 'wallet', '자금', '<i class="mh-n" data-hb="cash" hidden></i>']] : []),
    ...(G.isOwner ? [['#programs', 'box', '프로그램', prog ? `<i class="mh-n grey">${prog}</i>` : '']] : []),
    ...(typeof lgAllowed === 'function' && lgAllowed() ? [['#logo', 'spark', '로고', '']] : []),
    ['', 'spark', 'AI 브리핑', ''],
  ].filter(([h]) => h || S.briefing.text || G.isOwner);
  // 2026-12-20 홈 개편: 위 격자는 바로가기 7개(home.js HM_QUICK, 처리할 숫자)와 '전체', 나머지 메뉴는 '전체' 시트로. home.js가 없으면 예전 전체 격자
  const mItem = ([h, i, t, n]) => `<a ${h ? `href="${h}"` : 'href="#" data-brief'} class="mh-it"><span class="mh-ic">${ico(i)}${n}</span><span class="mh-t">${t}</span></a>`;
  const quick = typeof hmQuick === 'function' ? hmQuick().map(([k, h, i, t]) => [h, i, t, hmBadge(k)]) : null;
  const rest = quick ? menu.filter(([h]) => !quick.some(([q]) => q === h)) : [];
  PAGE.innerHTML = `<div class="mhome">
    <section class="mh-hello">
      <div class="dt">${d.getMonth() + 1}월 ${d.getDate()}일 ${WD[d.getDay()]}요일</div>
      <div class="sub">${greet(d.getHours())}</div>
      ${ms.length ? `<div class="mh-dd">${ms.map((m) => `<a class="mh-ddc" href="#calendar"><span>${esc(m.title.replace(/\s*\(.*\)$/, ''))}</span><b>D-${diffDays(m.date, td)}</b></a>`).join('')}</div>` : ''}
    </section>
    <nav class="mh-grid${quick ? ' mh-grid-q' : ''}">${quick ? `${quick.map(mItem).join('')}<a href="#" class="mh-it" data-hm-all><span class="mh-ic">${ico('grid')}</span><span class="mh-t">전체</span></a>` : menu.map(mItem).join('')}</nav>
    <section class="card mh-cal" id="home-month"></section>
    ${over.length || dueToday.length ? `<section class="mh-today"><div class="mh-head"><h2>할 일</h2></div><ul class="mh-list">${[...over, ...dueToday].slice(0, 5).map((t) => `
        <li><input type="checkbox" class="check" data-toggle="${esc(t.id)}" aria-label="완료"><span class="mh-tt">${esc(t.title)}</span><span class="mh-due ${t.due < td ? 'red' : 'blue'}">${t.due < td ? `${diffDays(td, t.due)}일 지남` : '오늘'}</span></li>`).join('')}</ul>
        ${over.length + dueToday.length > 5 ? `<a class="mh-more" href="#todos">할 일 ${over.length + dueToday.length}건 모두 보기</a>` : ''}</section>` : ''}
    <div id="home-mb" hidden></div>
    <div id="home-pn"></div>
    <div id="home-exit"></div>
  </div>`;
  PAGE.querySelectorAll('[data-toggle]').forEach((el) => el.addEventListener('change', () => toggleTodo(el.dataset.toggle)));
  const briefOpen = (e) => {
    e.preventDefault();
    const b = S.briefing, bt = b.mtime ? new Date(b.mtime * 1000) : null;
    openSheet(`<h3>AI 브리핑</h3>${bt ? `<div class="meta" style="margin:-6px 0 12px">${bt.getMonth() + 1}/${bt.getDate()} ${pad(bt.getHours())}:${pad(bt.getMinutes())} 갱신</div>` : ''}<div class="brief">${b.text ? mdRender(b.text) : '<div class="empty">브리핑 없음</div>'}</div>`);
  };
  PAGE.querySelector('[data-brief]')?.addEventListener('click', briefOpen);
  PAGE.querySelector('[data-hm-all]')?.addEventListener('click', (e) => { // 나머지 메뉴 시트(뒤로 가기로 닫힘)
    e.preventDefault();
    openSheet(`<h3>전체 메뉴</h3><nav class="mh-grid mh-grid-all">${rest.map(mItem).join('')}</nav>`, (el, close) => {
      el.querySelector('[data-brief]')?.addEventListener('click', (ev) => { ev.preventDefault(); close(); setTimeout(() => briefOpen({ preventDefault() {} }), 150); });
    });
  });
  ui.monthOpen ??= true; // 폰 홈도 월 전체가 기본, '접기'로 한 주만
  if (ui.homeDay !== td) { ui.homeDay = td; ui.month = new Date(d.getFullYear(), d.getMonth(), 1); ui.selDay = td; } // 처음 열 때는 오늘
  mountMonth($('#home-month'));
  homePrenew();
  homeExit();
  if (typeof mbMount === 'function') mbMount();
  if (typeof hbPaintAll === 'function') hbPaintAll(); // 메일, 일정, 할 일, 전자서명, 파이프라인, 자금 숫자(home.js)
}
// 폰↔PC 폭이 바뀌면 홈을 그 폭에 맞는 구성으로 다시 그린다
matchMedia('(max-width: 760px)').addEventListener('change', () => { if (S && route() === 'home') render(); });

/* ---------- 딜소싱·뉴스·파이프라인 (2026-11-11 사용자 승인으로 11개 탭을 정리)
   뉴스(사이드바): 딜 뉴스 — 회사 목록이 아니라 매일 훑는 소식
   딜소싱: 행사(행사·IR — 회사를 직접 만나는 자리, 11/11 사용자 '맨 앞으로') / 상장(상장 준비 | 신규상장) / 매물(입찰딜 | 매물장터) / 세컨더리(펀드 만기(11/17 매각희망 → FI 회수, 11/18 구주 매물, 11/25 펀드 만기 VC 앵글·PE 앵글, 12/22 매물에서 옮김) | 세컨더리 펀드(12/22 사용자 "세컨더리 탭 추천대로", secondary.js)) / 타깃(기술성장기업(옛 딥테크) | 소비재 | 경영권(오너기업, 중복상장, 상폐 위험·CB) | 섹터 | SI·CVC(SI 타깃, CVC). 12/28 여덟 화면을 다섯 묶음으로, TGT_GROUPS)
   스페이스테크(사이드바, 12/06 사용자 "사이드바에 독립으로", 같은 날 "합칠 수 있는 건 합쳐서"): 딜소싱처럼 묶음 세 개(SPACE_GROUPS)
     동향(리포트 | 뉴스 | 행사) / 우주 펀드 / 기업(우주·방산 | 상장 | 딜). 출자사업은 12/29 사이드바 펀드·출자로 옮김
   뉴스·행사·상장·딜은 새 자료 없이 원래 화면을 우주 쪽만 걸러 다시 쓴다. 원래 메뉴(딜 뉴스, 딜소싱 행사·상장·매물·타깃)는 그대로
     뉴스 renderNews(host, 'space'), 행사 renderSpaceEvents(events.js), 상장·딜 spSubRender(space.js spView: list = 우주 분류 전업·겸업, deal = 테마 우주·방산)
   파이프라인(사이드바): 파이프라인(모든 탭에서 올린 카드가 모이는 곳, 12/04 사용자 요청으로 맨 왼쪽) | 팩트시트(관심 회사 모음, 11/16 사용자가 타깃에서 옮김) | 관심 기업
   주소는 예전 그대로 #deals/<화면>(다른 화면·홈 카드·파이프라인 '돌아가기'가 쓴다). #deals/<묶음>은 그 묶음에서 마지막으로 본 화면으로.
   스페이스테크 화면도 주소는 #deals/<화면>(space·sfund·spr·fund 옛 북마크, spaceFocus, 파이프라인 '돌아가기'). 사이드바 #spacetech는 마지막으로 본 묶음의 마지막 화면으로.
   PE 앵글은 오너기업(heir)·중복상장(dup) 두 화면으로 펼친다 — pe.js 안의 묶음 값(peS.grp)만 바꿔서 그리고 pe.js 자체 전환 줄은 숨긴다.
   각 화면은 events.js·news.js·ipo.js·radar.js·kmx.js·pe.js·delist.js·sector.js·tgt.js·si.js·facts.js·pipeline.js가 host 안에 그린다 ---------- */
const DEAL_SCREENS = {
  news: ['딜 뉴스', 'news', () => (typeof renderNews === 'function' ? renderNews : null)],
  events: ['행사·IR', 'ticket', () => (typeof renderEvents === 'function' ? renderEvents : null)],
  round: ['투자 라운드', 'chart', () => (typeof renderRound === 'function' ? renderRound : null)], // round.js: 시리즈 B·C~Pre-IPO(2026-11-16)
  fav: ['관심 기업', 'check', () => (typeof renderFav === 'function' ? renderFav : null)], // fav.js: 내가 ☆한 회사(사람별)
  yesim: ['상장 준비', 'flag', () => (typeof renderYesim === 'function' ? renderYesim : null)],
  ipo: ['신규상장', 'chart', () => (typeof renderIpo === 'function' ? renderIpo : null)],
  bids: ['입찰딜', 'send', () => (typeof renderBids === 'function' ? renderBids : null)],
  sell: ['펀드 만기', 'upload', () => (typeof renderSell === 'function' ? renderSell : null)],
  kmx: ['매물장터', 'clip', () => (typeof renderKmx === 'function' ? renderKmx : null)],
  secfund: ['세컨더리 펀드', 'forward', () => (typeof renderSecfund === 'function' ? renderSecfund : null)], // secondary.js: 세컨더리 시장 숫자, 소식, 매수자(2026-12-22)
  ffind: ['펀드 찾기', 'search', () => (typeof renderFfind === 'function' ? renderFfind : null)], // ffind.js: 운용 중인 조합 전체를 이름, 운용사, 만기로(2026-12-29)
  frules: ['펀드 규정', 'file', () => (typeof renderFrules === 'function' ? renderFrules : null)], // rules.js: 블라인드펀드와 출자 규정(2026-12-30). 사후관리(#aftercare)도 같은 코드
  heir: ['오너기업', 'link', () => dealPe('heir')],
  dup: ['중복상장', 'link', () => dealPe('dup')],
  delist: ['상폐 위험', 'alert', () => (typeof renderDelist === 'function' ? renderDelist : null)],
  lowpbr: ['저PBR 우량', 'alert', () => (typeof renderLowpbr === 'function' ? renderLowpbr : null)], // 12/29 상폐 위험 안의 둘째 단추 줄을 이 줄로 올림
  facts: ['팩트시트', 'file', () => (typeof renderFacts === 'function' ? renderFacts : null)],
  sector: ['섹터', 'chart', () => (typeof renderSector === 'function' ? renderSector : null)],
  cons: ['소비재', 'box', () => (typeof renderCons === 'function' ? renderCons : null)],
  deep: ['기술성장기업', 'spark', () => (typeof renderDeep === 'function' ? renderDeep : null)],
  si: ['SI 타깃', 'link', () => (typeof renderSi === 'function' ? renderSi : null)], // si.js: SI별로 들고 갈 회사(2026-11-18)
  cvc: ['CVC', 'link', () => (typeof renderCvc === 'function' ? renderCvc : null)], // cvc.js: 기술 기반 CVC와 포트폴리오(2026-12-17)
  fund: ['출자사업', 'file', () => (typeof renderFund === 'function' ? renderFund : null)], // fund.js: 우주항공 펀드 출자 공고 트래커(2026-11-25)
  fspace: ['우주·방산', 'spark', () => (typeof renderFundSpace === 'function' ? renderFundSpace : null)], // fund.js: 우주·방산 출자사업 분석과 공고(2027-01-01)
  space: ['우주·방산', 'spark', () => (typeof renderSpace === 'function' ? renderSpace : null)], // space.js: 우주·방산 섹터 리서치 후보(2026-11-25)
  sfund: ['우주 펀드', 'spark', () => (typeof renderSfund === 'function' ? renderSfund : null)], // sfund.js: 우주 투자조합과 투자기업, 조합끼리 겹치는 회사(2026-12-05). 사이드바 스페이스테크 둘째 탭
  ireport: ['산업보고서', 'file', () => (typeof renderIndReport === 'function' ? (h) => renderIndReport(h, indCur()) : null)], // industry.js: 산업 리서치(2026-12-22), 고른 산업(ui.indKey)으로 그림
  ipick: ['주목 기업', 'check', () => (typeof renderIndPicks === 'function' ? (h) => renderIndPicks(h, indCur()) : null)],
  irival: ['경쟁사', 'flag', () => (typeof renderIndRivals === 'function' ? (h) => renderIndRivals(h, indCur()) : null)], // 이해상충을 볼 회사(12/22), 지금은 스페이스테크만
  inews: ['동향', 'news', () => (typeof renderIndNews === 'function' ? (h) => renderIndNews(h, indCur()) : null)],
  spr: ['스페이스 리포트', 'news', () => (typeof renderSpr === 'function' ? renderSpr : null)], // spr.js: 스페이스 리포트 초안 검수(2026-12-06). 읽기만, 승인은 approve.py
  snews: ['우주 뉴스', 'news', () => (typeof renderNews === 'function' ? (h) => renderNews(h, 'space') : null)], // 딜 뉴스의 우주·항공·방산 분류만(12/06)
  sevents: ['우주 행사', 'ticket', () => (typeof renderSpaceEvents === 'function' ? renderSpaceEvents : null)], // 행사 가운데 우주·방산만(events.js evSpace, 12/06)
  slist: ['우주 상장', 'flag', () => spSubRender('slist')], // 상장 준비·신규상장 중 우주 분류 전업·겸업(12/06)
  sdeal: ['우주 딜', 'link', () => spSubRender('sdeal')], // 투자 라운드·상장 준비·펀드 만기·오너기업·매물장터 중 테마 우주·방산(12/06)
  pipeline: ['파이프라인', 'inbox', () => (typeof renderPipeline === 'function' ? renderPipeline : null)],
};
const DEAL_GROUPS = [['events', '행사', 'ticket', ['events']], ['listing', '상장', 'flag', ['round', 'yesim', 'ipo']], ['offer', '매물', 'upload', ['bids', 'kmx']], ['secondary', '세컨더리', 'forward', ['sell', 'secfund']], ['target', '타깃', 'link', ['deep', 'cons', 'heir', 'dup', 'delist', 'lowpbr', 'sector', 'si', 'cvc']]];
// 타깃 안 묶음(12/28): 줄 왼쪽은 묶음 다섯, 묶음에 화면이 여럿이면 줄 오른쪽 끝에서 고름(산업 리서치 동향과 같은 모양). 화면 주소는 전과 같고, 묶음 주소 #deals/<묶음>은 그 묶음에서 마지막으로 본 화면
const TGT_GROUPS = [['ipoa', '기술성장기업', ['deep']], ['consg', '소비재', ['cons']], ['ctrl', '경영권', ['heir', 'dup', 'delist', 'lowpbr']], ['secg', '섹터', ['sector']], ['sicvc', 'SI·CVC', ['si', 'cvc']]];
const FUND_TABS = ['fund', 'fspace', 'ffind', 'frules']; // 사이드바 '펀드·출자' 화면의 탭(12/29 사용자 "투자업무에 맨 위에 넣으면". 출자사업은 스페이스테크에서, 펀드 찾기는 딜소싱 세컨더리에서 옮김. 우주 펀드는 스페이스테크에 그대로)
const DEAL_PIPE = ['pipeline', 'facts', 'fav']; // 사이드바 '파이프라인' 화면의 탭
// 사이드바 '스페이스테크'의 묶음(12/06). 하위 탭 이름은 묶음 안에서 짧게(SPACE_SHORT), 묶음 키는 화면 키와 겹치지 않게
const SPACE_GROUPS = [['strend', '동향', 'news', ['spr', 'snews', 'sevents']], ['sfundg', '우주 펀드', 'file', ['sfund']], ['scorp', '기업', 'spark', ['space', 'slist', 'sdeal']]];
const SPACE_SHORT = { spr: '리포트', snews: '뉴스', sevents: '행사', space: '우주·방산 기업', slist: '상장', sdeal: '딜' };
/* 사이드바 '산업 리서치'(12/22 사용자 "스페이스테크를 '산업 리서치' 뭐 이렇게 한 다음에 산업별로 좀 나눠놓으면", 1순위 스페이스테크, 2순위 보안).
   줄 맨 왼쪽은 산업 고르기(industry.js indSegHtml, 12/28 단추 하나로), 그 옆은 산업보고서 | 주목 기업 | 동향(스페이스테크는 우주 펀드, 기업까지), 묶음 안 화면은 줄 오른쪽 끝에서 고름.
   주소 #industry/<산업>/<화면>. 옛 #spacetech, #deals/<스페이스테크 화면>도 그대로 열림(스페이스테크로) */
const IND_HEAD = [['ireport', '산업보고서', 'file', ['ireport']], ['ipick', '주목 기업', 'check', ['ipick']]];
const IND_RIVAL = ['irival', '경쟁사', 'flag', ['irival']];
const indGroups = (key) => (key === 'space' ? [...IND_HEAD, IND_RIVAL, ...SPACE_GROUPS] : [...IND_HEAD, ['inews', '동향', 'news', ['inews']]]);
const indOk = (k) => (k && (typeof indList === 'function' ? !inS.listAt || indList().some((x) => x.key === k) : k === 'space') ? k : ''); // 목록을 읽기 전에는 주소의 산업을 믿고, 읽은 뒤 없으면 indSegHtml이 다시 그려 기본 산업으로
function indCur() { return indOk(ui.indKey) || indOk(viewGet('ind.key', '')) || 'space'; }
// 산업 안 주소 끝 → 화면 키. 빈 값은 그 산업에서 마지막으로 본 묶음(스페이스테크는 옛 deal.spacetech도), 묶음 이름은 그 묶음에서 마지막으로 본 화면
function indSub(key, s) {
  const gs = indGroups(key);
  if (!s) s = viewGet(`ind.g.${key}`, null) || (key === 'space' ? viewGet('deal.spacetech', null) : null) || gs[0][0];
  const g = gs.find(([k]) => k === s) || gs.find((x) => x[3].includes(s)) || gs[0];
  if (g[3].includes(s)) return s;
  const last = viewGet(`deal.${g[0]}`, null);
  return g[3].includes(last) ? last : g[3][0];
}
const DEAL_PAGE = { news: 'news', fund: 'funds', fspace: 'funds', ffind: 'funds', frules: 'funds', pipeline: 'pipeline', facts: 'pipeline', fav: 'pipeline', ...Object.fromEntries([...IND_HEAD, IND_RIVAL, ...SPACE_GROUPS, ['inews', '', '', ['inews']]].flatMap((g) => g[3]).map((k) => [k, 'industry'])) }; // 나머지는 딜소싱
// 스페이스테크 › 상장·딜: 원래 화면을 우주 쪽만 걸러(space.js spView) 그린다. 안의 원래 화면은 작은 단추로 고르고 viewGet으로 기억(F5 그대로)
const SP_SUBS = { slist: ['list', ['yesim', 'ipo']], sdeal: ['deal', ['round', 'yesim', 'sell', 'heir', 'kmx']] };
function spSubRender(key) {
  return (host) => {
    const [mode, subs] = SP_SUBS[key], last = viewGet(`deal.${key}`, null), sub = subs.includes(last) ? last : subs[0];
    host.className = `deal-${key} deal-${sub}`; // 오너기업은 #deal-host.deal-heir 규칙으로 pe.js 묶음 줄을 숨긴다
    const seg = `<div class="seg sp-subs" role="group" aria-label="원래 화면">${subs.map((s) => `<button type="button" data-sp-sub="${s}" class="${s === sub ? 'on' : ''}" aria-pressed="${s === sub}">${esc(DEAL_SCREENS[s][0])}</button>`).join('')}</div>`;
    // 하위 탭 줄 오른쪽 끝에 붙여 탐색 줄을 두 겹으로(12/06). 줄이 넘치면(폰의 딜 다섯 단추 등) 화면 위에 따로
    const row = PAGE.querySelector('.sub-row') ? null : PAGE.querySelector('.deal-sub'); // 산업 리서치는 줄 오른쪽 끝을 묶음 안 화면이 쓰므로 화면 위에 둔다
    host.innerHTML = '<div id="sp-sub-host"></div>';
    if (row) row.insertAdjacentHTML('beforeend', seg);
    if (!row || row.scrollWidth > row.clientWidth + 1) { row?.querySelector(':scope > .sp-subs')?.remove(); host.insertAdjacentHTML('afterbegin', seg); }
    PAGE.querySelectorAll('[data-sp-sub]').forEach((b) => b.addEventListener('click', () => { if (b.dataset.spSub !== sub) { viewSet(`deal.${key}`, b.dataset.spSub); render(); } }));
    if (typeof spView !== 'undefined') spView = mode;
    const fn = DEAL_SCREENS[sub][2](), inner = $('#sp-sub-host');
    if (!fn) { inner.innerHTML = '<div class="card"><div class="empty">준비 중</div></div>'; return null; }
    return fn(inner);
  };
}
matchMedia('(max-width: 760px)').addEventListener('change', () => { if (S && document.querySelector('.sp-subs')) render(); }); // 원래 화면 단추 자리(탭 줄 끝 ↔ 화면 위)를 폭에 맞게
// 주소 끝 → 화면 키. 빈 값은 첫 묶음, 묶음 이름은 그 묶음에서 마지막으로 본 화면, pe는 PE 앵글에서 보던 묶음
function dealSub(s) {
  if (s === 'pe') return typeof peS !== 'undefined' && peS.grp === 'dup' ? 'dup' : 'heir';
  if (s === 'spacetech') s = viewGet('deal.spacetech', null) || SPACE_GROUPS[0][0]; // 마지막으로 본 스페이스테크 묶음
  const tg = TGT_GROUPS.find(([k]) => k === s); if (tg) { const l = viewGet(`deal.${s}`, null); return tg[2].includes(l) ? l : tg[2][0]; }
  if (s === 'offer' && viewGet('deal.offer', null) === 'sell') return 'sell'; // 12/22 펀드 만기를 세컨더리로 옮기기 전 '매물'에서 펀드 만기를 보던 창
  if (DEAL_SCREENS[s]) return s;
  const g = [...DEAL_GROUPS, ...SPACE_GROUPS].find(([k]) => k === s) || DEAL_GROUPS[0], last = viewGet(`deal.${g[0]}`, null);
  return g[3].includes(last) ? last : g[3][0];
}
/* 딜소싱 깊은 링크(12/15, 딜 뉴스 메일 '오늘 볼 만한 회사' 사용자 "그 기업이 보여야"): #deals/<탭>?co=<키>&q=<이름>
   키는 관심 없음과 파이프라인 ref와 같은 꼴(yesim:<id>, ipo:<종목코드>, pe:heir:<고유번호>, pe:dup:<이름>, bids:<id>, sell:<id>, kmx:<id>,
   cons:<id>, deep:<id>, delist:<종목코드>, round:<이름>). 탭을 그리기 전에 ppGoTab(탭마다 *Focus: 필터를 풀고 그 행을 펼침)을 부르고,
   목록이 그려졌는데 펼친 행(.ipo-ttl[aria-expanded=true])이 없으면 검색창에 q(회사 이름)를 넣어 걸러 둔다. 로그인 전에 열면 worksNext로 이어짐 */
let dealDeep = null;
function dealDeepGo(p) {
  const fld = p.get('fld'); // #deals/fund?fld=all → 출자사업 공고 목록(12/17 대표님 요청 의견 링크). fld=sp는 우주·방산 화면으로(2027-01-01 화면을 나눔)
  if (fld && typeof fcScr === 'function') { fcScr(fld === 'all' ? 'fund' : 'sp'); fcS.view = 'list'; fcSave(); if (fld !== 'all') { location.replace('#deals/fspace'); return; } if (!p.get('co') && !p.get('q')) return; }
  const co = p.get('co') || '', q = p.get('q') || '';
  if (co && typeof ppGoTab === 'function') { try { ppGoTab(co); } catch { /* 못 펼치면 검색으로 */ } }
  const d = (dealDeep = { q, at: Date.now() });
  const tick = () => {
    if (dealDeep !== d) return;
    const host = $('#deal-host');
    if (!host || Date.now() - d.at > 20000) { dealDeep = null; return; }
    const nm = (b) => b.textContent.replace(/\s+/g, '');
    const mine = (b) => !q || nm(b).includes(q.replace(/\s+/g, '')); // 전에 펼쳐 둔 다른 회사 행과 섞이지 않게 이름까지 맞춤
    const hit = [...host.querySelectorAll('.ipo-ttl[aria-expanded="true"]')].find(mine);
    if (hit) { dealDeep = null; hit.scrollIntoView({ block: 'center' }); return; } // 펼쳐짐
    const inp = host.querySelector('input[id$="-q"]');
    if (host.querySelector('.ipo-ttl') && inp && Date.now() - d.at > 800) { // 목록은 그려졌는데 그 회사 행이 펼쳐져 있지 않음
      dealDeep = null;
      const row = [...host.querySelectorAll('.ipo-ttl')].find(mine);
      if (row && row.getAttribute('aria-expanded') === 'false') { row.click(); setTimeout(() => row.isConnected && row.scrollIntoView({ block: 'center' }), 100); return; } // 키가 달라도 같은 이름 행이 보이면 그 행을 펼침
      if (q) {
        inp.value = q; inp.dispatchEvent(new Event('input', { bubbles: true }));
        setTimeout(() => { const rs = [...host.querySelectorAll('.ipo-ttl')].filter(mine); if (rs.length === 1 && rs[0].getAttribute('aria-expanded') === 'false') rs[0].click(); }, 600); // 걸러서 한 줄이면 펼침
      }
      return;
    }
    setTimeout(tick, 200);
  };
  setTimeout(tick, 200);
}
function dealPe(g) {
  if (typeof renderPe !== 'function') return null;
  return (host) => { if (peS.grp !== g) { peS.grp = g; viewSet('pe.grp', g); } return renderPe(host); };
}
function renderDeals() {
  if (typeof spView !== 'undefined') spView = ''; // 상장·딜(spSubRender)만 다시 켠다
  const k = DEAL_SCREENS[ui.dealTab] ? ui.dealTab : (ui.dealTab = dealSub('')), page = DEAL_PAGE[k] || 'deals';
  const ik = page === 'industry' ? indCur() : '', groups = ik ? indGroups(ik) : DEAL_GROUPS, grp = groups.find((g) => g[3].includes(k));
  const at = (g) => (ik ? `#industry/${ik}/${g}` : `#deals/${g}`);
  const btn = (href, [t, i], on) => `<button type="button" role="tab" data-dt="${href}" aria-selected="${on}" class="${on ? 'on' : ''}">${i ? ico(i) : ''}${t}</button>`;
  let segs = '';
  if (ik) { // 산업 리서치: 한 줄에 산업 고르기 단추(누르면 전체 산업), 묶음(산업보고서, 주목 기업, 동향…), 오른쪽 끝은 그 묶음 안 화면
    viewSet(`deal.${grp[0]}`, k); viewSet(`ind.g.${ik}`, k); viewSet('ind.key', ik);
    segs = `<div class="sub-row in-row">${typeof indSegHtml === 'function' ? indSegHtml(ik) : ''}<div class="deal-sub" role="tablist" aria-label="묶음">${groups.map(([g, t]) => btn(at(g), [t], g === grp[0])).join('')}</div>${grp[3].length < 2 ? '' : `<div class="seg" role="tablist" aria-label="${grp[1]} 화면">${grp[3].map((s) => btn(at(s), [SPACE_SHORT[s] || DEAL_SCREENS[s][0]], s === k)).join('')}</div>`}</div>`;
  } else if (grp) {
    viewSet(`deal.${grp[0]}`, k);
    const tg = grp[0] === 'target' ? TGT_GROUPS.find((g) => g[2].includes(k)) : null; if (tg) viewSet(`deal.${tg[0]}`, k);
    segs = `<div class="deal-seg" role="tablist">${groups.map(([g, t, i]) => btn(at(g), [t, i], g === grp[0])).join('')}</div>
      ${tg ? `<div class="sub-row"><div class="deal-sub" role="tablist" aria-label="타깃">${TGT_GROUPS.map((g) => btn(at(g === tg ? k : dealSub(g[0])), [g[1]], g === tg)).join('')}</div>${tg[2].length < 2 ? '' : `<div class="seg" role="tablist" aria-label="${tg[1]} 화면">${tg[2].map((s) => btn(at(s), [DEAL_SCREENS[s][0]], s === k)).join('')}</div>`}</div>`
        : grp[3].length < 2 ? '' : `<div class="deal-sub" role="tablist">${grp[3].map((s) => btn(at(s), [SPACE_SHORT[s] || DEAL_SCREENS[s][0]], s === k)).join('')}</div>`}`;
  } else {
    const side = [DEAL_PIPE, FUND_TABS].find((l) => l.includes(k));
    if (side) segs = `<div class="deal-sub" role="tablist">${side.map((s) => btn(`#deals/${s}`, [DEAL_SCREENS[s][0]], s === k)).join('')}</div>`;
  }
  // 딜소싱 → 펀드·출자 출자사업(분야 전체) 바로가기(12/17 배청준 대표님 "출자사업 중 CO-GP로 할 만한 것 주시", 메뉴 구조는 그대로)
  // 링크 복사(12/28 사용자 "바로 링크 공유할 수 있게"): 지금 탭 주소. 기술성장기업과 소비재는 고른 산업, 조건, 검색어까지(tgt.js tgLink)
  const share = `<button type="button" class="btn ghost sm" id="deal-link" title="지금 보는 화면을 바로 여는 링크">${ico('link', 'sm')}링크 복사</button>`;
  const jump = page !== 'deals' ? `<div class="tools tools-link">${share}</div>` : `<div class="tools tools-link">${share}<button type="button" class="btn ghost sm deal-jump" data-dt="#deals/fund" title="펀드·출자 출자사업">${ico('file', 'sm')}출자사업${ico('right', 'sm')}</button></div>`;
  PAGE.innerHTML = `<div class="page-head"><h1>${CRUMB[page]}</h1>${jump}</div>${segs}<div id="deal-host" class="deal-${k}"></div>`;
  PAGE.querySelectorAll('[data-dt]').forEach((b) => b.addEventListener('click', () => {
    if (!b.classList.contains('on')) location.hash = b.dataset.dt;
  })); // 주소에 남겨 뒤로 가기로 전환
  $('#deal-link').addEventListener('click', async () => {
    const to = (typeof tgLink === 'function' && tgLink(k)) || at(k);
    try { await navigator.clipboard.writeText(`${location.origin}${location.pathname}${to}`); toast('링크를 복사했습니다'); } catch { toast('링크를 복사하지 못했습니다', { error: true }); }
  });
  const host = $('#deal-host'), fn = DEAL_SCREENS[k][2]();
  if (!fn) { host.innerHTML = '<div class="card"><div class="empty">준비 중</div></div>'; return; }
  Promise.resolve(fn(host)).catch((e) => { host.innerHTML = `<div class="card"><div class="empty">${esc(errShow(e.message))}</div></div>`; });
}
// 탭 줄이 넘치면 고른 탭을 가운데로(탭을 바꿀 때마다 새로 그려 처음 위치로 돌아가므로), PC 마우스 휠로도 옆으로 밀기(끝에 닿으면 화면 스크롤)
/* 폰 필터 정리(2026-11-15 사용자: 목록 위에 요소가 다닥다닥 쌓여 보기 불편).
   딜소싱·시장 화면은 .ipo-filter(검색·상태·정렬) 다음에 .ipo-filter(매출·이익률 등)가 이어지는 같은 뼈대다.
   첫 줄에 '필터' 버튼을 넣고, 첫 번째 상태 묶음(.seg)·버튼·검색만 늘 보이고 정렬 상자·나머지 묶음·추가 필터 줄은 펼쳤을 때만 보인다(mobile.css).
   각 화면이 필터 줄을 다시 그려도 MutationObserver가 다시 붙인다. 펼침 상태는 화면 주소별로 기억 */
const MF_OPEN = new Set();
function mfApply() {
  PAGE.querySelectorAll('.ipo-filter').forEach((pri) => {
    if (pri.previousElementSibling?.classList.contains('ipo-filter')) return; // 이어지는 줄은 첫 줄이 맡는다
    const secs = []; for (let n = pri.nextElementSibling; n?.classList.contains('ipo-filter'); n = n.nextElementSibling) secs.push(n);
    const segs = [...pri.querySelectorAll(':scope > .seg')];
    const hide = [...pri.querySelectorAll(':scope > select, :scope > label'), ...segs.slice(1)];
    segs.forEach((g, i) => g.classList.toggle('mf-main', i === 0));
    const key = `${route()}#${[...PAGE.querySelectorAll('.ipo-filter')].indexOf(pri)}`;
    let t = pri.querySelector(':scope > .mf-tgl');
    if (!hide.length && !secs.length) { t?.remove(); pri.classList.remove('mf-pri', 'mf-closed'); return; }
    pri.classList.add('mf-pri'); hide.forEach((el) => el.classList.add('mf-x')); secs.forEach((x) => x.classList.add('mf-sec'));
    if (!t) {
      t = document.createElement('button'); t.type = 'button'; t.className = 'btn mf-tgl';
      t.addEventListener('click', () => { if (MF_OPEN.has(key)) MF_OPEN.delete(key); else MF_OPEN.add(key); mfApply(); });
      const s = pri.querySelector(':scope > .ipo-search'); if (s) s.after(t); else pri.prepend(t);
    }
    const open = MF_OPEN.has(key);
    // 켜 둔 조건 수: 숨는 묶음에서 첫 칸이 아닌 것을 고른 수 + 정렬이 아닌 선택 상자에서 첫 항목이 아닌 것
    const segOn = (g) => { const b = [...g.querySelectorAll('button')], i = b.findIndex((x) => x.classList.contains('on')); return i > 0 ? 1 : 0; };
    const n = [...hide, ...secs].reduce((a, el) => a + (el.matches('.seg') ? segOn(el) : el.matches('select') ? (el.selectedIndex > 0 && !/순$/.test(el.options[el.selectedIndex]?.text || '') ? 1 : 0) : [...el.querySelectorAll('.seg:not(.ff-mode)')].filter((g) => !g.closest('.ff-rg')).reduce((b, g) => b + segOn(g), 0) + el.querySelectorAll('.ff-rg[data-ff-on]:not([data-ff-on=""])').length + [...el.querySelectorAll('select')].filter((x) => x.selectedIndex > 0 && !/순$/.test(x.options[x.selectedIndex]?.text || '')).length), 0);
    const html = `필터${n ? `<b class="mf-n">${n}</b>` : ''}`;
    if (t.innerHTML !== html) t.innerHTML = html;
    t.setAttribute('aria-expanded', open); t.classList.toggle('on', open);
    const ctl = [...hide, ...secs].map((x) => (x.id ||= `mf-${uid()}`)).join(' '); if (t.getAttribute('aria-controls') !== ctl) t.setAttribute('aria-controls', ctl);
    pri.classList.toggle('mf-closed', !open); secs.forEach((x) => x.classList.toggle('mf-closed', !open));
    mfPick(pri, open ? [] : hide, open ? [] : secs);
  });
}
// 접은 동안 고른 조건을 칩으로 보인다(2027-01-01, mfApply가 부름). 누르면 그 조건만 풀림. .rd-finf 묶음은 filt.js가 만든 칩(.ff-on)을 대신 누른다
function mfPick(pri, hide, secs) {
  const els = [...hide, ...secs.filter((x) => !x.classList.contains('rd-finf'))], ff = secs.flatMap((x) => [...x.querySelectorAll(':scope > .ff-on > .ff-chip')]);
  const segs = els.flatMap((el) => (el.matches('.seg') ? [el] : [...el.querySelectorAll('.seg:not(.ff-mode)')])), sels = els.flatMap((el) => (el.matches('select') ? [el] : [...el.querySelectorAll('select')]));
  const on = [...segs.map((g) => { const b = [...g.querySelectorAll('button')], i = b.findIndex((x) => x.classList.contains('on')); return i > 0 && { t: b[i].textContent.trim(), off: () => b[0].click() }; }),
    ...sels.map((x) => { const t = x.options[x.selectedIndex]?.text || ''; return x.selectedIndex > 0 && !/순$/.test(t) && { t, off: () => { x.selectedIndex = 0; x.dispatchEvent(new Event('input', { bubbles: true })); x.dispatchEvent(new Event('change', { bubbles: true })); } }; }),
    ...ff.map((c) => ({ t: c.firstChild.textContent, off: () => c.click() }))].filter(Boolean);
  let w = pri.querySelector(':scope > .mf-pick'); const sig = on.map((x) => x.t).join('|');
  if (!on.length) { w?.remove(); return; }
  if (!w) { w = document.createElement('div'); w.className = 'mf-pick'; pri.append(w); }
  w._on = on; if (w.dataset.sig === sig) return;
  w.dataset.sig = sig; w.innerHTML = on.map((x, i) => `<button type="button" class="ff-chip" data-mf-off="${i}" aria-label="${esc(x.t)} 풀기">${esc(x.t)}<span aria-hidden="true">×</span></button>`).join('');
}
// 폰(2027-01-01): 분류 줄(.tg-indr)이 있는 화면은 요약 줄 숫자가 분류 줄과 '회사 N곳' 줄에 이미 있어 접고, 단추와 수집 시각, 확인 필요 표시만 '회사 N곳' 줄 오른쪽에 둔다.
// 접은 숫자는 화면 설명 창 맨 위에 보인다(infoOpen). 화면을 다시 그릴 때마다 부른다(위 MutationObserver)
function mfTop() {
  PAGE.querySelectorAll('.ipo-page').forEach((pg) => {
    const top = pg.querySelector(':scope > .ipo-top'), cnt = pg.querySelector('.cd-cnt');
    const on = !!(top && cnt && pg.querySelector('.tg-indr')) && isMobile() && !top.querySelector('.ipo-sumrow button, .seg, .btn.primary');
    if (pg.classList.contains('top-fold') !== on) pg.classList.toggle('top-fold', on);
    let w = cnt?.querySelector(':scope > .cd-top');
    if (!on) { w?.remove(); return; }
    const at = [...top.querySelectorAll('.ipo-sumrow > span')].filter((x) => x.matches('.ipo-stale') || (!x.matches('.rd-page .ipo-gen') && /수집$|^기준일 |공시$/.test(x.textContent.trim())));
    const bs = [...top.querySelectorAll(':scope > button')], sig = at.map((x) => x.outerHTML).join('') + bs.length;
    if (w?._sig === sig) return;
    if (!w) { w = document.createElement('span'); w.className = 'cd-top'; cnt.append(w); }
    w._sig = sig; w.innerHTML = at.map((x) => `<span class="${x.matches('.ipo-stale') ? 'ipo-stale' : ''}">${esc(x.textContent)}</span>`).join('');
    bs.forEach((b) => {
      const c = document.createElement('button'); c.type = 'button'; c.className = 'iconbtn'; c.setAttribute('aria-label', b.getAttribute('aria-label') || b.textContent.trim());
      c.innerHTML = b.querySelector('svg')?.outerHTML || ''; c.addEventListener('click', () => b.click()); w.append(c);
    });
  });
}
PAGE.addEventListener('click', (e) => { const b = e.target.closest('[data-mf-off]'); if (b) b.parentElement._on?.[+b.dataset.mfOff]?.off(); });
/* 키보드·화면낭독기 공통 처리(2026-11-26 규격 점검 4절). 화면마다 고치지 않고 그린 뒤 한 번에 붙인다.
   - 클릭으로만 열리던 줄(li.click, 표 tr.row, 기록 목록, 달력 일정)에 tabindex와 Enter·Space(data-kb 표시한 것만, 원래 키 처리가 있는 줄은 건드리지 않음)
   - 글자 없이 title만 있는 아이콘 단추·링크에 같은 이름의 aria-label
   - .seg 묶음의 고르는 단추(role=tab 아닌 것)에 aria-pressed(.on 과 같이 바뀜)
   - 탭 줄(role=tablist, .tabs)과 하나만 고르는 .seg 묶음: 고른 단추만 Tab으로 들어가고 ←→ Home End로 옮기며 바로 고름(kbTabs)
   - 이름 없는 입력 칸에 aria-label(바로 앞 for 없는 label 글자, 없으면 placeholder. kbName) */
const KB_CLICK = 'li.click, tr.row, li[data-n], .it[data-item], .it2[data-item], .it[data-evid], .lnk, [data-v3-more], [data-edit]';
const KB_TGL = ':is(.seg, .mk-seg, .rq-seg, .mail-seg) > button:not([role])';
const KB_TABS = '[role=tablist], .tabs, .seg, .mk-seg, .rq-seg, .mail-seg';
const KB_IN = 'input:not([type=hidden]):not([type=file]), select, textarea';
function kbFix(root) {
  root.querySelectorAll(KB_CLICK).forEach((el) => {
    if (el.hasAttribute('tabindex') || el.closest('a, button')) return;
    el.tabIndex = 0; el.dataset.kb = '';
    if (/^(SPAN|DIV|P)$/.test(el.tagName) && !el.hasAttribute('role')) el.setAttribute('role', 'button');
  });
  root.querySelectorAll('button[title]:not([aria-label]), a[title]:not([aria-label])').forEach((el) => { if (!el.textContent.trim()) el.setAttribute('aria-label', el.title); });
  root.querySelectorAll(KB_TABS).forEach(kbTabs);
  root.querySelectorAll(KB_TGL).forEach(kbPress);
  root.querySelectorAll(KB_IN).forEach(kbName);
  root.querySelectorAll('[aria-expanded]:not([aria-haspopup]):not([role=combobox])').forEach(kbCtl);
  const seen = new Map(); // 같은 title 이 여러 줄에 되풀이되면(열 설명 같은 것) 처음 하나만 들르게
  const cell = new Map(); // 같은 모양 칸에 줄마다 다른 title(표 칸 값)이 4가지 넘게 있으면 목록 칸으로 보고 Tab에서 뺌(2026-11-30 사용자 「표 칸은 빼줘」)
  root.querySelectorAll('[title]').forEach((el) => { const k = `${el.tagName}.${el.className}`; (cell.get(k) || cell.set(k, new Set()).get(k)).add(el.title); });
  root.querySelectorAll('[data-kb-tip]').forEach((el) => {
    if (kbCell(el, cell)) { el.removeAttribute('tabindex'); delete el.dataset.kbTip; return; }
    seen.set(el.title, (seen.get(el.title) || 0) + 1);
  });
  root.querySelectorAll('[title]:not([data-kb-tip])').forEach((el) => kbTitle(el, seen, cell));
  root.querySelectorAll('label:not([data-kb-file]) > input[type=file]').forEach((i) => { // 첨부 단추(label 안 숨긴 파일 칸)는 Tab으로 못 들어가던 것
    const l = i.parentElement; if (l.closest('a, button') || !(i.hidden || getComputedStyle(i).display === 'none')) return;
    l.tabIndex = 0; l.dataset.kbFile = ''; if (!l.hasAttribute('role')) l.setAttribute('role', 'button');
  });
}
/* 펼치기 단추 → 펼친 칸(aria-controls, 2026-11-30). 열려 있을 때 그 칸을 찾아 잇고, 칸이 사라지면 뗀다(직접 단 aria-controls 는 그대로).
   ① 'open' 붙은 조상(4단계 안)의 마지막 자식 중 단추를 안 품은 것(카드 펼침, 묶음 머리) ② 단추 바로 다음 형제와 같은 모양으로 이어지는 형제들(머리 단추 뒤에 붙는 줄)
   ③ 표 줄이면 같은 종류 줄이 나올 때까지 아래 줄들 */
function kbCtl(b) {
  const mine = b.hasAttribute('data-kb-ctl');
  if (b.hasAttribute('aria-controls') && !mine) return;
  let ids = [];
  if (b.getAttribute('aria-expanded') === 'true') {
    let reg = [];
    const tr = b.closest('tr');
    if (tr && (b === tr || b.closest('td, th')?.parentElement === tr)) {
      const k = tr.classList[0];
      for (let s = tr.nextElementSibling; s && reg.length < 100; s = s.nextElementSibling) { if (k && s.classList.contains(k)) break; reg.push(s); }
    } else {
      for (let n = b.parentElement, d = 0; n && d < 4 && !reg.length; n = n.parentElement, d++) {
        if (n.matches('#page, .sheet, body')) break;
        if (n.classList.contains('open')) { const l = [...n.children].reverse().find((c) => !c.contains(b)); if (l && l.previousElementSibling) reg = [l]; }
      }
      const f = b.nextElementSibling;
      if (!reg.length && f && !f.matches('button, [aria-expanded]')) for (let s = f; s && s.className === f.className && reg.length < 50; s = s.nextElementSibling) reg.push(s); // 같은 모양 줄이 이어지면 다 같이
    }
    ids = reg.map((r) => (r.id ||= `kbc-${uid()}`));
  }
  const v = ids.join(' ');
  if (v) { if (b.getAttribute('aria-controls') !== v) { b.setAttribute('aria-controls', v); b.setAttribute('data-kb-ctl', ''); } }
  else if (mine) { b.removeAttribute('aria-controls'); b.removeAttribute('data-kb-ctl'); }
}
/* 탭 → 탭 내용 칸(aria-controls, role=tabpanel). 고른 탭만 잇는다(안 고른 탭의 칸은 그리지 않음). 칸은 탭 줄 뒤로 처음 나오는 내용 묶음 */
const KB_PANEL_SKIP = 'span, button, a, label, input, select, b, i, small, .tools, .ipo-search, .ipo-top, [class*=filter], .mf-tgl, [role=tablist], .tabs, .seg, .mk-seg, .rq-seg, .mail-seg';
function kbPanel(g) {
  for (let n = g, d = 0; n && d < 3; n = n.parentElement, d++) {
    for (let s = n.nextElementSibling; s; s = s.nextElementSibling) if (!s.matches(KB_PANEL_SKIP) && !s.hidden && !s.querySelector(':scope > [role=tab]')) return s;
    if (n.parentElement?.matches('#page, .sheet, body, .card')) break;
  }
  return null;
}
/* title 에만 있는 글(2026-11-30): 단추·링크가 아닌 곳의 title 은 키보드로 들를 수 있게(tabindex 0) 하고, 키보드 포커스와 손가락 탭에 툴팁(tip*)으로 띄운다.
   보이는 글에 이미 있는 title(말줄임 보충)과 차트(role=img, svg), 표 칸과 줄마다 값이 다른 목록 칸(kbCell)은 빼고, 같은 title 이 되풀이되면 처음 하나만 */
const kbCell = (el, cell) => !!el.closest('table') || (cell.get(`${el.tagName}.${el.className}`)?.size || 0) > 3; // 표 칸, 줄마다 값이 다른 목록 칸. 툴팁은 마우스·손가락으로 그대로
function kbTitle(el, seen, cell) {
  if (kbCell(el, cell)) return;
  if (el.closest('a, button, label, summary, input, select, textarea, iframe, svg, [tabindex], [role=button], [role=img], [role=tab], [role=option], [role=menuitem]')) return;
  const t = el.getAttribute('title').trim(); if (!t || el.textContent.replace(/\s+/g, ' ').includes(t.replace(/\s+/g, ' '))) return; // 보이는 글에 이미 있는 title(말줄임 보충, 이름 되풀이)은 빼고
  const n = seen.get(el.title) || 0; seen.set(el.title, n + 1); if (n) return;
  el.tabIndex = 0; el.dataset.kbTip = '';
}
function kbName(el) {
  if (el.labels?.length || el.hasAttribute('aria-label') || el.hasAttribute('aria-labelledby')) return;
  let t = '';
  for (let n = el, d = 0; n && d < 3 && !t; n = n.parentElement, d++) { // .field 뼈대처럼 label 이 형제로만 붙은 칸
    for (let s = n.previousElementSibling; s; s = s.previousElementSibling) if (s.tagName === 'LABEL' && !s.htmlFor && !s.querySelector(KB_IN)) { t = s.textContent.trim(); break; }
    if (n.parentElement?.matches('form, .sheet, #page')) break;
  }
  t ||= el.placeholder || el.title || '';
  if (t) el.setAttribute('aria-label', t);
}
const kbOn = (b) => (b.parentElement?.querySelector(':scope > button.on') ? b.classList.contains('on') : b.getAttribute('aria-selected') === 'true'); // .on 이 있으면 .on 이 기준(class 만 바꾸는 곳)
const kbBtns = (g) => [...g.children].filter((c) => c.tagName === 'BUTTON');
function kbTabs(g) { // 탭은 role=tab·aria-selected, .seg 는 aria-pressed 그대로. 고른 것이 하나일 때만(여럿 고르는 묶음은 그대로)
  const bs = kbBtns(g); if (bs.length < 2) return;
  const on = bs.filter(kbOn), tab = g.matches('[role=tablist], .tabs');
  if (on.length > 1 || (!tab && !on.length)) { if (g.hasAttribute('data-kb-tabs')) { delete g.dataset.kbTabs; bs.forEach((b) => b.removeAttribute('tabindex')); } return; }
  if (tab && g.getAttribute('role') !== 'tablist') g.setAttribute('role', 'tablist');
  const cur = on[0] || bs.find((b) => !b.disabled) || bs[0];
  g.dataset.kbTabs = '';
  bs.forEach((b) => {
    if (tab) {
      if (b.getAttribute('role') !== 'tab') { b.setAttribute('role', 'tab'); b.removeAttribute('aria-pressed'); }
      const v = String(kbOn(b) && b === cur); if (b.getAttribute('aria-selected') !== v) b.setAttribute('aria-selected', v);
    }
    const ti = b === cur ? 0 : -1; if (b.tabIndex !== ti) b.tabIndex = ti;
  });
  if (!tab) return;
  const p = kbOn(cur) ? kbPanel(g) : null;
  bs.forEach((b) => { if (b !== cur || !p) { if (b.hasAttribute('data-kb-ctl')) { b.removeAttribute('aria-controls'); b.removeAttribute('data-kb-ctl'); } } });
  if (!p || (cur.hasAttribute('aria-controls') && !cur.hasAttribute('data-kb-ctl'))) return;
  cur.id ||= `kbt-${uid()}`; p.id ||= `kbp-${uid()}`;
  if (cur.getAttribute('aria-controls') !== p.id) { cur.setAttribute('aria-controls', p.id); cur.setAttribute('data-kb-ctl', ''); }
  if (/^(DIV|SECTION)$/.test(p.tagName) && (!p.hasAttribute('role') || p.hasAttribute('data-kb-panel'))) { p.setAttribute('role', 'tabpanel'); p.dataset.kbPanel = ''; if (p.getAttribute('aria-labelledby') !== cur.id) p.setAttribute('aria-labelledby', cur.id); }
}
// 탭을 고르면 화면을 통째로 다시 그리는 곳이 많아 포커스가 body 로 빠짐 → 다시 그린 뒤 같은 단추를 찾아 포커스(3초 안)
function kbWant(b) {
  const g = b.parentElement, gi = [...document.querySelectorAll('[data-kb-tabs]')].indexOf(g), bi = kbBtns(g).indexOf(b);
  const sel = [...b.attributes].filter((a) => a.name.startsWith('data-') && a.name !== 'data-kb').map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join('');
  const t0 = performance.now();
  const step = () => {
    const a = document.activeElement;
    if (!b.isConnected && (!a || a === document.body)) {
      const gs = [...document.querySelectorAll('[data-kb-tabs]')];
      let n = sel ? [...document.querySelectorAll(`button${sel}`)].find((x) => x.parentElement?.matches(KB_TABS)) : null;
      if (!n && gs[gi]) n = kbBtns(gs[gi])[bi];
      if (n) { kbTabs(n.parentElement); n.focus(); return; }
    } else if (b.isConnected && a !== b) return; // 다시 그리지 않았고 포커스를 다른 데로 옮김
    if (performance.now() - t0 < 3000) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
document.addEventListener('keydown', (e) => {
  const b = e.target; if (b?.tagName !== 'BUTTON' || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
  const g = b.parentElement; if (!g?.matches(KB_TABS)) return;
  if (!g.hasAttribute('data-kb-tabs')) kbTabs(g);
  if (!g.hasAttribute('data-kb-tabs')) return;
  if (e.key === 'Enter' || e.key === ' ') { if (!kbOn(b)) kbWant(b); return; }
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key) || e.shiftKey) return;
  const bs = kbBtns(g).filter((x) => !x.disabled && x.getClientRects().length), i = bs.indexOf(b); if (i < 0) return;
  const n = bs[e.key === 'Home' ? 0 : e.key === 'End' ? bs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length];
  e.preventDefault(); if (n === b) return;
  n.focus();
  if (!kbOn(n)) { kbWant(n); n.click(); }
});
function kbPress(b) { // 묶음 안에 고른 단추(.on)가 있을 때만 고르는 단추로 본다
  if (!b.parentElement?.querySelector(':scope > .on') && !b.hasAttribute('aria-pressed')) return;
  const v = String(b.classList.contains('on')); if (b.getAttribute('aria-pressed') !== v) b.setAttribute('aria-pressed', v);
}
document.addEventListener('keydown', (e) => {
  if ((e.key !== 'Enter' && e.key !== ' ') || e.isComposing || e.repeat) return;
  const el = e.target;
  if (el?.matches?.('label[data-kb-file]')) { e.preventDefault(); el.querySelector('input[type=file]')?.click(); return; }
  if (!el?.matches?.('[data-kb]')) return;
  e.preventDefault(); el.click();
});
new MutationObserver((recs) => { // 고르는 단추의 .on 이 다시 그리지 않고 바뀌어도 aria-pressed·aria-selected·tabindex 를 따라 바꿈
  const gs = new Set();
  for (const r of recs) {
    const t = r.target;
    if (r.attributeName === 'aria-expanded') { if (!t.hasAttribute('aria-haspopup') && t.getAttribute('role') !== 'combobox') kbCtl(t); continue; }
    if (t.tagName !== 'BUTTON') continue;
    if (t.matches(KB_TGL)) kbPress(t);
    if (t.parentElement?.matches(KB_TABS)) gs.add(t.parentElement);
  }
  gs.forEach(kbTabs);
}).observe(document.body, { attributes: true, attributeFilter: ['class', 'aria-expanded'], subtree: true });
let mfQ = 0;
new MutationObserver(() => { if (!mfQ) mfQ = requestAnimationFrame(() => { mfQ = 0; mfApply(); mfTop(); PAGE.querySelectorAll(SEG_MORE).forEach((g) => { if (!g._fit) segFit(g); }); kbFix(PAGE); }); }).observe(PAGE, { childList: true, subtree: true });
PAGE.addEventListener('change', () => requestAnimationFrame(mfApply));

/* 툴팁(2026-11-30 규격 점검 4절): 마우스는 브라우저 기본 title 그대로. 키보드로 포커스하거나 손가락으로 누른 곳의 title, 말줄임으로 잘린 글을 아래에 띄운다.
   마우스를 올린 말줄임 글자에 title 이 없으면 전체 글로 채운다. 화면을 움직이거나 Esc, 포커스가 떠나면 닫음 */
const tipCut = (x) => { if (!(x instanceof HTMLElement) || !x.clientWidth) return false; const cs = getComputedStyle(x); return (cs.textOverflow === 'ellipsis' && x.scrollWidth > x.clientWidth + 1) || (cs.webkitLineClamp !== 'none' && x.scrollHeight > x.clientHeight + 1); };
function tipText(el) {
  const t = el.getAttribute('title')?.trim(); if (t) return t;
  if (el === PAGE || el.tabIndex < 0) return '';
  const c = [el, ...el.querySelectorAll(':scope > *, :scope > * > *')].slice(0, 12).find(tipCut);
  return c ? c.textContent.replace(/\s+/g, ' ').trim() : '';
}
const TIP = { el: null, on: null, timer: 0 };
function tipShow(on, text) {
  if (!text || !on.isConnected) return;
  let b = TIP.el;
  if (!b) { b = TIP.el = document.createElement('div'); b.className = 'kb-tip'; b.id = 'kb-tip'; b.setAttribute('role', 'tooltip'); document.body.appendChild(b); }
  tipHide(); clearTimeout(TIP.timer);
  b.textContent = text; b.hidden = false; TIP.on = on;
  if (on.hasAttribute('data-kb-tip') && !on.hasAttribute('aria-describedby')) { on.setAttribute('aria-describedby', 'kb-tip'); on.dataset.kbTipD = ''; }
  const r = on.getBoundingClientRect(), w = b.offsetWidth, h = b.offsetHeight;
  b.style.left = `${Math.round(Math.max(8, Math.min(r.left, innerWidth - w - 8)))}px`;
  b.style.top = `${Math.round(r.bottom + 8 + h > innerHeight - 8 ? Math.max(8, r.top - h - 8) : r.bottom + 8)}px`;
}
function tipHide() {
  const on = TIP.on; TIP.on = null;
  if (on?.hasAttribute('data-kb-tip-d')) { on.removeAttribute('aria-describedby'); delete on.dataset.kbTipD; }
  if (TIP.el) TIP.el.hidden = true;
}
document.addEventListener('focusin', (e) => { const el = e.target; if (el instanceof HTMLElement && el.matches(':focus-visible') && !el.matches('input, select, textarea, [contenteditable="true"]')) tipShow(el, tipText(el)); else tipHide(); });
document.addEventListener('focusout', () => { if (TIP.on && !TIP.timer) tipHide(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && TIP.on) tipHide(); }, true);
addEventListener('scroll', () => { if (TIP.on) { clearTimeout(TIP.timer); TIP.timer = 0; tipHide(); } }, { capture: true, passive: true });
addEventListener('resize', () => { if (TIP.on) tipHide(); });
document.addEventListener('pointerup', (e) => { // 손가락: 단추·링크·입력이 아닌 곳의 title 만(누르면 할 일이 있는 곳은 그 일만)
  if (e.pointerType === 'mouse') return;
  const el = e.target.closest?.('[title]');
  if (!el || el.closest('a, button, input, select, textarea, label, iframe, [role=button], [data-kb]:not([data-kb-tip])')) { if (TIP.on) tipHide(); return; }
  tipShow(el, el.title.trim()); clearTimeout(TIP.timer); TIP.timer = setTimeout(() => { TIP.timer = 0; tipHide(); }, 4000);
});
document.addEventListener('mouseover', (e) => { // 잘린 글자: title 이 없으면 전체 글로
  for (let x = e.target, d = 0; x instanceof HTMLElement && d < 3; x = x.parentElement, d++) {
    if (x.hasAttribute('title') || x.closest('svg')) return;
    if (tipCut(x)) { x.title = x.textContent.replace(/\s+/g, ' ').trim(); return; }
  }
}, { passive: true });

/* 본문 바로가기(2026-11-30): Tab 첫 칸. 주소(#)는 그대로 두고 본문(#page)으로 포커스 */
(() => {
  const app = $('.app'); if (!app) return;
  const a = document.createElement('a'); a.className = 'skip'; a.href = '#page'; a.textContent = '본문 바로가기';
  a.addEventListener('click', (e) => { e.preventDefault(); PAGE.tabIndex = -1; PAGE.focus(); });
  app.prepend(a);
})();
const SMOOTH = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'); // 움직임 줄이기를 켠 기기는 부드러운 스크롤 없이

/* 긴 목록은 100건씩(2026-11-26 사용자 「한 번에 많이 띄우려니까 처음에 렉 걸리는 듯」). 모양 기준은 딜소싱 › 상장 준비.
   moreList(key, items, row, { sig, focus, isRow, tr, n }) → 처음 n건(기본 100) HTML + 더 보기 줄.
   - items는 검색, 필터, 정렬을 다 거친 전체 목록. 건수 표시는 부르는 쪽이 전체로
   - sig(검색어, 필터, 정렬 등)가 바뀌면 다시 100건부터. 같으면(상태 바꾸기, 펼치기로 다시 그림) 펼쳐 둔 수 그대로
   - focus(x => bool): 보기 링크로 온 줄이 뒤쪽이면 그 줄까지 펼침. isRow: 묶음 머리 같은 줄은 남은 건수에서 뺌
   - tr: 표 안이면 열 수(더 보기 줄을 <tr><td colspan>으로, 가로 스크롤 표에서도 왼쪽에 붙어 있게)
   더 보기를 누르면 다시 그리지 않고 다음 100건만 단추 앞에 붙이고 첫 줄로 포커스(아래 클릭 처리) */
const MORE_N = 100, MORE = {};
function moreList(key, items, row, o = {}) {
  const m = MORE[key] ||= {}, sig = o.sig ?? '', step = o.n || MORE_N;
  let n = m.sig === sig && m.n ? m.n : step;
  if (o.focus) { const fi = items.findIndex(o.focus); if (fi >= n) n = Math.ceil((fi + 1) / step) * step; }
  Object.assign(m, { sig, n, step, items, row, isRow: o.isRow || null, tr: o.tr || 0 });
  return items.slice(0, n).map((x, i) => row(x, i)).join('') + moreBar(key);
}
function moreBar(key) {
  const m = MORE[key], rest = m.items.slice(m.n).filter((x) => !m.isRow || m.isRow(x)).length;
  if (rest <= 0) return '';
  const b = `<button type="button" class="btn sm" data-more-k="${esc(key)}">${rest > m.step ? `${m.step}건 더 보기` : `나머지 ${rest.toLocaleString('ko-KR')}건 보기`}</button>${rest > m.step ? `<span class="more-rest">남은 ${rest.toLocaleString('ko-KR')}건</span>` : ''}`;
  return m.tr ? `<tr class="more-tr" data-more-wrap><td colspan="${m.tr}"><div class="more-wrap">${b}</div></td></tr>` : `<div class="more-wrap" data-more-wrap>${b}</div>`;
}
const moreReset = (key) => { delete MORE[key]; };
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-more-k]'); if (!b) return;
  const key = b.dataset.moreK, m = MORE[key], wrap = b.closest('[data-more-wrap]'); if (!m || !wrap) return;
  e.stopPropagation(); // 화면의 줄 클릭 처리(펼치기 등)로 가지 않게
  const n0 = m.n, add = m.items.slice(n0, n0 + m.step), prev = wrap.previousElementSibling, box = wrap.parentElement;
  m.n = n0 + add.length;
  wrap.insertAdjacentHTML('beforebegin', add.map((x, i) => m.row(x, n0 + i)).join(''));
  const first = prev ? prev.nextElementSibling : box.firstElementChild;
  const bar = moreBar(key); if (bar) wrap.outerHTML = bar; else wrap.remove();
  if (first && first !== wrap) {
    const f = first.matches('[tabindex], button, a[href]') ? first : first.querySelector('[tabindex]:not([tabindex="-1"]), button, a[href]');
    if (f) f.focus({ preventScroll: true }); else { first.tabIndex = -1; first.focus({ preventScroll: true }); }
  }
  document.dispatchEvent(new CustomEvent('more:add', { detail: { key, box } })); // 붙인 줄에 따로 할 일이 있는 화면용
}, true);

const SEG_MORE = '.tg-indr, .fc-views, .va-tabs'; // 화면 안에서 나중에 그려지는 줄. 아래 mfTop 옆에서 처음 보일 때 한 번 맞춘다
function segFit(seg) {
  const on = seg?.querySelector('.on'); if (!on) return;
  const fit = () => { seg.classList.toggle('ovf', seg.scrollWidth > seg.clientWidth + 1); if (seg.scrollWidth > seg.clientWidth) seg.scrollLeft += on.getBoundingClientRect().left - seg.getBoundingClientRect().left - (seg.clientWidth - on.offsetWidth) / 2; };
  fit();
  seg._w = seg.clientWidth; seg._fit = fit; // 자료가 늦게 들어와 본문 세로 스크롤바가 생기면 탭 줄 폭이 줄어 끝 탭이 잘리므로 다시 맞춘다
  // fit 이 .ovf 로 안쪽 여백을 바꾸면 같은 화면 안에서 크기 알림이 또 생겨 'ResizeObserver loop' 경고가 나므로, 바깥 폭(border-box)만 보고 다음 화면에서 맞춘다
  if (window.ResizeObserver && !seg._ro) { let q = 0; seg._ro = new ResizeObserver(() => { if (!q) q = requestAnimationFrame(() => { q = 0; if (seg.isConnected && seg.clientWidth !== seg._w) { seg._w = seg.clientWidth; seg._fit(); } }); }); seg._ro.observe(seg, { box: 'border-box' }); }
  if (seg._wh) return; seg._wh = 1; // 같은 탭 줄을 다시 맞출 때 바퀴 처리가 겹치지 않게
  seg.addEventListener('wheel', (e) => {
    const max = seg.scrollWidth - seg.clientWidth, d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    if (max <= 0 || !d || Math.abs(e.deltaX) > Math.abs(e.deltaY) || (d < 0 && seg.scrollLeft <= 0) || (d > 0 && seg.scrollLeft >= max - 1)) return;
    seg.scrollLeft += d; e.preventDefault();
  }, { passive: false });
}

function homeTodoBlock(label, items, noDue) {
  if (!items.length) return '';
  return `<div class="sec-label">${label} ${items.length}</div><ul class="list">${items.map((t) => {
    const di = dueInfo(t);
    return `<li><input type="checkbox" class="check" data-toggle="${esc(t.id)}" aria-label="완료"><div class="t"><div class="ttl">${esc(t.title)}</div></div>${noDue ? '' : `<span class="due-s ${di.cls}">${di.txt}</span>`}</li>`;
  }).join('')}</ul>`;
}

async function homeCalendar() {
  const box = $('#home-cal'); if (!box) return;
  const s = new Date(); s.setHours(0, 0, 0, 0);
  try {
    const r = await fetchCal(ymd(s), ymd(addDays(s, 2)));
    if (!$('#home-cal')) return;
    const ev = r.events.filter((e) => !e.cancelled);
    if (!ev.length) { box.innerHTML = '<div class="empty">오늘·내일 일정 없음</div>'; return; }
    const row = (e) => `<li><span class="time">${e.allDay ? '종일' : e.start.slice(11, 16)}</span>
      <div class="t"><div class="ttl">${esc(e.subject)}</div>${e.location ? `<div class="meta">${esc(e.location)}</div>` : ''}</div>${e.join ? `<a class="btn sm" href="${esc(e.join)}" target="_blank" rel="noopener">참가</a>` : ''}</li>`;
    const td = today(), a = ev.filter((e) => e.start.slice(0, 10) <= td), b = ev.filter((e) => e.start.slice(0, 10) > td);
    box.innerHTML = [['오늘', a], ['내일', b]].filter(([h, l]) => l.length || h === '오늘').map(([h, l]) => `<div class="sec-label">${h}</div>${l.length ? `<ul class="list">${l.map(row).join('')}</ul>` : '<div class="hc-none">일정 없음</div>'}`).join(''); // 오늘이 비어도 '오늘' 줄을 남겨 오늘 일정이 없다는 걸 바로 알게
  } catch (e) { box.innerHTML = `<div class="empty">${esc(errShow(e.message))}</div>`; }
}

function relTime(ts) {
  const m = Math.round((Date.now() / 1000 - ts) / 60);
  if (m < 1) return '방금'; if (m < 60) return `${m}분 전`;
  const h = Math.round(m / 60); if (h < 24) return `${h}시간 전`;
  const d = new Date(ts * 1000); return `${d.getMonth() + 1}/${d.getDate()}`;
}

function mdRender(text) {
  const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  let html = '', inList = false;
  for (const line of text.split(/\r?\n/)) {
    const li = line.match(/^\s*[-*]\s+(.*)/);
    if (li) { if (!inList) { html += '<ul>'; inList = true; } html += `<li>${inline(li[1])}</li>`; continue; }
    if (inList) { html += '</ul>'; inList = false; }
    const h = line.match(/^#{1,3}\s+(.*)/);
    if (h) html += `<h3>${inline(h[1])}</h3>`;
    else if (line.trim()) html += `<p>${inline(line)}</p>`;
  }
  return html + (inList ? '</ul>' : '');
}

// ---------- 할 일(한 장짜리 메모, 2026-12-10) ----------
// 편집기는 업무일지와 같은 openNote(자동 저장, Tab 들여쓰기, Ctrl+S, 떠나기 전 확인). 아래 '완료'는 지난날 끝낸 줄(접힘)
TAB_INFO.todos = {
  title: '할 일',
  rows: [
    ['쓰는 법', ['업무일지처럼 줄을 써 내려가면 자동 저장. Tab 들여쓰기, Shift+Tab 내어쓰기, Ctrl+S 저장', '줄 맨 앞에 [ ] 또는 []를 치면 체크 칸. 누르면 체크되고 줄이 회색으로 바뀜. 체크 칸 줄에서 Enter를 치면 다음 줄에도 체크 칸', '체크한 줄은 다음 날 아래 완료 묶음으로 옮겨짐(들여 쓴 아래 줄도 같이). 완료에서 체크를 풀면 메모 맨 아래로 돌아옴']],
    ['기한', ['줄 안에 12/15나 2027-03-31처럼 날짜가 있으면 기한 있는 할 일. 체크 안 된 줄만 대시보드 해야 할 일, 폰 첫 화면, 일정 달력에 뜸', '연도 없는 날짜는 오늘에서 가까운 쪽으로 읽음(반년 넘게 지난 날짜는 내년)', '매월 10일처럼 쓰면 매달 반복. 그 날짜 7일 전부터 대시보드에 뜨고, 체크하면 그 달은 끝, 다음 달에 체크가 풀림']],
    ['저장 위치', '내 OneDrive SPACE WORKS/data/todo.txt. 나만 보는 메모'],
  ],
};
function renderTodos() {
  const open = viewGet('tmDone', false);
  PAGE.innerHTML = `
    <div class="page-head"><h1>할 일</h1><div class="tools">${infoBtn('todos')}</div></div>
    <section class="card tm-card"><div class="editor" id="editor"></div></section>
    <details class="card tm-done" id="tm-done" ${open ? 'open' : ''}></details>`;
  tmDoneDraw();
  const dt = $('#tm-done');
  dt.addEventListener('toggle', () => viewSet('tmDone', dt.open));
  openNote(TM_NAME);
}
// 완료 묶음: 날짜(끝낸 다음 날 옮긴 날의 전날)별. 체크를 풀면 그 줄(아래 들여 쓴 줄 포함)을 메모 맨 아래로
function tmDoneDraw() {
  const box = $('#tm-done'); if (!box) return;
  const gs = S.tm.done.map((g, gi) => ({ ...g, gi })).filter((g) => g.lines.length);
  let n = 0;
  const html = gs.map((g) => {
    const items = [];
    g.lines.forEach((l, li) => { if (!/^[\t ]/.test(l) || !items.length) items.push({ li, l, sub: [] }); else items[items.length - 1].sub.push(l.replace(/^[\t ]+/, '')); });
    n += items.length;
    return `<div class="tm-dd">${g.d ? mdw(g.d) : '이전'}</div><ul class="tm-dl">${items.map((it) => `<li><input type="checkbox" class="check" checked data-tmr="${g.gi}:${it.li}" aria-label="되돌리기"><div class="t"><div>${esc(it.l.replace(TM_BOX, '$1'))}</div>${it.sub.length ? `<div class="sub">${esc(it.sub.join('\n'))}</div>` : ''}</div></li>`).join('')}</ul>`;
  }).join('');
  box.hidden = !n;
  box.innerHTML = `<summary>${ico('right', 'sm')}완료<span class="n">${n}</span></summary>${html}`;
  box.querySelectorAll('[data-tmr]').forEach((el) => el.addEventListener('change', () => { const [gi, li] = el.dataset.tmr.split(':').map(Number); tmRestore(gi, li); }));
}
function tmRestore(gi, li) {
  const g = S.tm.done[gi]; if (!g || g.lines[li] == null) return;
  let j = li + 1; while (j < g.lines.length && /^[\t ]/.test(g.lines[j])) j++;
  const blk = g.lines.splice(li, j - li); blk[0] = blk[0].replace(TM_BOX, '$1[ ] ');
  if (!g.lines.length) S.tm.done.splice(gi, 1);
  const ta = $('#nta'), add = blk.join('\n');
  if (ta && cur?.name === TM_NAME && !cur.conflict) { // 편집기에 붙이면 자동 저장이 완료 묶음까지 같이 저장
    const v = ta.value; ta.setRangeText((v.trim() && !v.endsWith('\n') ? '\n' : '') + add, v.length, v.length, 'preserve'); ta.dispatchEvent(new Event('input'));
  } else tmAppend(add);
  tmDoneDraw();
}
// 체크 칸 그리기: 글자는 textarea(글자색 투명)가 받고, 같은 자리에 겹친 칸(.tm-bd)이 체크 칸·회색 줄·기한 색을 그린다
function tmDeco(ta) {
  const bd = ta.previousElementSibling, td = today();
  const fit = () => {
    if (!ta.isConnected) { ro.disconnect(); return; }
    const cs = getComputedStyle(ta);
    for (const p of ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'tabSize', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'whiteSpace', 'wordBreak', 'overflowWrap']) bd.style[p] = cs[p];
    bd.style.width = `${ta.clientWidth}px`; bd.style.height = `${ta.clientHeight}px`; bd.scrollTop = ta.scrollTop;
  };
  const draw = () => {
    bd.innerHTML = ta.value.split('\n').map((raw, i) => {
      const b = TM_BOX.exec(raw), done = !!b && tmBoxDone(b[2]), body = b ? raw.slice(b[0].length) : raw;
      const head = b ? `${esc(b[1])}<span class="tm-box${done ? ' on' : ''}" data-l="${i}">${esc(b[2])}</span>${esc(b[0].slice(b[1].length + b[2].length))}` : '';
      let rest = esc(body);
      if (!done) {
        const rep = TM_REP.exec(body), du = rep ? null : tmDue(body);
        const at = rep ? rep.index : du?.at, len = rep ? rep[0].length : du?.len;
        if (rep || du) { const dd = du ? diffDays(du.k, td) : 1; rest = `${esc(body.slice(0, at))}<span class="tm-d${dd < 0 ? ' over' : dd <= 7 ? ' soon' : ''}">${esc(body.substr(at, len))}</span>${esc(body.slice(at + len))}`; }
      }
      return done ? `${head}<span class="tm-x">${rest}</span>` : head + rest;
    }).join('\n') + '\n ';
    fit();
  };
  const ro = new ResizeObserver(fit); ro.observe(ta);
  ta.addEventListener('input', draw);
  ta.addEventListener('scroll', () => { bd.scrollTop = ta.scrollTop; });
  const hit = (x, y) => {
    for (const s of bd.querySelectorAll('.tm-box')) {
      const r = s.getBoundingClientRect(), w = Math.max(r.width, parseFloat(bd.style.fontSize) || 15);
      if (x >= r.left - 4 && x <= r.left + w + 2 && y >= r.top && y <= r.bottom) return +s.dataset.l;
    }
    return -1;
  };
  const toggle = (i) => {
    const L = ta.value.split('\n'), b = TM_BOX.exec(L[i] || ''); if (!b) return;
    let a = 0; for (let k = 0; k < i; k++) a += L[k].length + 1;
    const from = a + b[1].length, to = from + b[2].length, nx = tmBoxDone(b[2]) ? '[ ]' : '[x]';
    if (document.activeElement === ta) { // 쓰는 중이면 Ctrl+Z가 되게
      const d = nx.length - (to - from), s = ta.selectionStart, e = ta.selectionEnd;
      noteReplace(ta, from, to, nx, s >= to ? s + d : s, e >= to ? e + d : e);
    } else { ta.setRangeText(nx, from, to, 'preserve'); ta.dispatchEvent(new Event('input')); } // 폰에서 키보드가 뜨지 않게 포커스 없이
  };
  ta.addEventListener('mousedown', (e) => { if (e.button) return; const i = hit(e.clientX, e.clientY); if (i >= 0) { e.preventDefault(); toggle(i); } });
  ta.addEventListener('mousemove', (e) => { ta.style.cursor = hit(e.clientX, e.clientY) >= 0 ? 'pointer' : ''; });
  let t0 = null;
  ta.addEventListener('touchstart', (e) => { const t = e.touches[0]; t0 = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null; }, { passive: true });
  ta.addEventListener('touchend', (e) => {
    const t = e.changedTouches[0]; if (!t0 || Math.abs(t.clientX - t0.x) > 8 || Math.abs(t.clientY - t0.y) > 8) return;
    const i = hit(t.clientX, t.clientY); if (i >= 0) { e.preventDefault(); toggle(i); }
  });
  draw();
}
// 체크 칸 줄에서 Enter: 다음 줄도 체크 칸. 빈 체크 칸 줄에서 Enter면 칸을 지운다
function tmEnter(ta, e) {
  const v = ta.value, s = ta.selectionStart; if (ta.selectionEnd !== s) return false;
  const a = v.lastIndexOf('\n', s - 1) + 1, b = TM_BOX.exec(v.slice(a, s)); if (!b) return false;
  e.preventDefault();
  const z = v.indexOf('\n', s), rest = v.slice(s, z < 0 ? v.length : z);
  if (s - a <= b[0].length && !rest.trim()) { const p = a + b[1].length; noteReplace(ta, a, z < 0 ? v.length : z, b[1], p, p); return true; }
  const ins = `\n${b[1]}[ ] `, p = s + ins.length; noteReplace(ta, s, s, ins, p, p);
  return true;
}
// 달력·대시보드에서 줄을 누르면 그 줄로
function tmJumpTo(ta) {
  const raw = ui.tmJump; ui.tmJump = null; if (raw == null) return;
  const L = ta.value.split('\n'), i = L.indexOf(raw); if (i < 0) return;
  let a = 0; for (let k = 0; k < i; k++) a += L[k].length + 1;
  ta.focus(); ta.setSelectionRange(a + raw.length, a + raw.length);
  ta.scrollTop = Math.max(0, i * (parseFloat(getComputedStyle(ta).lineHeight) || 22) - ta.clientHeight / 3);
}

// ---------- 월간 캘린더 (홈·일정 공용) ----------
function monthGrid(m) { // 그 달이 걸친 주만 (5주 또는 6주)
  const first = new Date(m.getFullYear(), m.getMonth(), 1), start = addDays(first, -first.getDay());
  const days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate(), weeks = Math.ceil((first.getDay() + days) / 7);
  return { first, start, end: addDays(start, weeks * 7), n: weeks * 7 };
}

const CALS = [
  { key: 'team', name: '유니버스인베스트먼트', sub: '대표님 공유' },
  { key: 'me', name: '내 일정', sub: '비공개' },
  { key: 'ms', name: 'D-day', sub: '' },
  { key: 'td', name: '할 일', sub: '' },
];
ui.calShow = (() => { try { return { team: true, me: true, ms: true, td: true, ...JSON.parse(localStorage.getItem('calShow') || '{}') }; } catch { return { team: true, me: true, ms: true, td: true }; } })();
const calKey = (it) => (it.type === 'ev' ? it.cal || 'me' : it.type);

function dayItems(k, events, all) {
  return dayItemsAll(k, events).filter((it) => all || ui.calShow[calKey(it)] !== false);
}

function dayItemsAll(k, events) {
  const td = today();
  const ms = S.milestones.items.filter((m) => m.date === k).map((m) => ({ type: 'ms', id: m.id, time: 'D-day', title: m.title, editable: true }));
  const ev = (events || []).filter((e) => !e.cancelled && e.start.slice(0, 10) <= k && e.end > `${k}T00:00`)
    .map((e) => ({ type: 'ev', id: e.id, time: e.allDay ? '종일' : e.start.slice(0, 10) === k ? e.start.slice(11, 16) : '계속', title: e.subject, join: e.join, link: e.link, editable: e.editable, cal: e.cal, ev: e }));
  const mo = k.slice(0, 7), mEnd = new Date(+k.slice(0, 4), +k.slice(5, 7), 0).getDate();
  const tds = (S.tm?.lines || []).filter((x) => x.title && (x.rep ? +k.slice(8) === Math.min(x.rep, mEnd) && mo >= td.slice(0, 7) && !(x.done && mo === td.slice(0, 7)) : !x.done && x.due === k))
    .map((x) => ({ type: 'td', id: x.id, time: '할 일', title: x.title, over: !x.rep && k < td, editable: true, raw: x.raw })); // 할 일 메모의 기한 줄(반복 줄은 매달 그날)
  // 같은 일정이 두 곳에 있으면 하나만 보인다 (원본은 그대로): 팀 캘린더 ↔ 내 일정(회의 초대), D-day ↔ 캘린더 일정
  const evs = [];
  for (const e of ev) {
    const dup = evs.find((x) => x.cal !== e.cal && x.time === e.time && normTitle(x.title) === normTitle(e.title));
    if (!dup) { evs.push(e); continue; }
    const keep = dup.cal === 'team' ? dup : e, drop = keep === dup ? e : dup;
    keep.join = keep.join || drop.join; keep.alt = drop;
    evs[evs.indexOf(dup)] = keep;
  }
  const mss = ms.filter((m) => !evs.some((e) => sameTitle(e.title, m.title)));
  return [...mss, ...evs, ...tds];
}

const normTitle = (s) => String(s).replace(/\[[^\]]*\]|\([^)]*\)/g, '').replace(/[^0-9A-Za-z가-힣]/g, '');
function sameTitle(a, b) { // 기호·공백을 빼고 앞 네 글자가 같으면 같은 일정으로 본다
  const n = (s) => String(s).replace(/\[[^\]]*\]|\([^)]*\)/g, '').replace(/[^0-9A-Za-z가-힣]/g, '').slice(0, 4);
  const x = n(a), y = n(b);
  return x.length >= 3 && x === y;
}

const hhmm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

function calForm(kind, id, events) {
  // 칸 이름과 입력 잇기: 고르는 묶음(라디오)은 묶음 이름으로, 나머지는 첫 입력칸에 for/id
  const f = (label, inner, cls = '') => {
    const id = `cf-${uid()}`;
    if (/type="radio"/.test(inner)) return `<div class="field ${cls}" role="radiogroup" aria-labelledby="${id}"><label id="${id}">${label}</label>${inner}</div>`;
    return `<div class="field ${cls}"><label for="${id}">${label}</label>${inner.replace(/<(input|select|textarea)\b/, `<$1 id="${id}"`)}</div>`;
  };
  const del = id ? '<button class="btn ghost" type="button" data-cf="del" style="margin-left:auto">삭제</button>' : '';
  const actions = `<div class="actions"><button class="btn primary" type="submit">저장</button><button class="btn" type="button" data-cf="cancel">취소</button>${del}</div>`;
  if (kind === 'ev') {
    const e = id ? events.find((x) => x.id === id) : null;
    const now = new Date(); now.setMinutes(0, 0, 0); now.setHours(Math.min(Math.max(now.getHours() + 1, 9), 22));
    const sd = e ? e.start.slice(0, 10) : ui.selDay;
    let ed = e ? e.end.slice(0, 10) : ui.selDay;
    if (e && e.allDay) ed = ymd(addDays(parse(ed), -1)); // 종일 일정의 끝(다음 날 0시) → 화면에서는 마지막 날
    const st = e ? e.start.slice(11, 16) : hhmm(now), et = e ? e.end.slice(11, 16) : hhmm(new Date(now.getTime() + 3600000));
    return `<form class="cal-form" id="cf" data-kind="ev">
      ${f('제목', `<input class="input" name="subject" value="${esc(e?.subject || '')}" required>`, 'wide')}
      ${f('시작', `<div class="pair"><input class="input" type="date" name="startDate" value="${sd}" required><input class="input t" type="time" step="600" name="startTime" value="${st}" aria-label="시작 시각"></div>`, 'half')}
      ${f('종료', `<div class="pair"><input class="input" type="date" name="endDate" value="${ed}" required><input class="input t" type="time" step="600" name="endTime" value="${et}" aria-label="종료 시각"></div>`, 'half')}
      ${f('장소', `<input class="input" name="location" value="${esc(e?.location || '')}">`, 'half')}
      ${e ? '' : f('캘린더', `<div class="cal-pick">${CALS.slice(0, 2).filter((c) => c.key !== 'team' || OUTLOOK.teamWritable).map((c, i) => `<label class="c-${c.key}"><input type="radio" name="calendar" value="${c.key}" ${i === 0 ? 'checked' : ''}><i class="cdot"></i>${c.name}<span class="muted">${c.sub}</span></label>`).join('')}</div>`, 'wide')}
      <label class="allday"><input type="checkbox" class="check" name="allDay" ${e?.allDay ? 'checked' : ''}>종일</label>
      ${actions}</form>`;
  }
  if (kind === 'td') { // 새 할 일만: 메모 맨 아래에 '할 일 M/D' 한 줄. 있는 줄은 누르면 할 일 메모의 그 줄로
    return `<form class="cal-form" id="cf" data-kind="td">
      ${f('할 일', '<input class="input" name="title" required>', 'wide')}
      ${f('기한', `<input class="input" type="date" name="due" value="${ui.selDay}">`)}
      ${actions}</form>`;
  }
  const m = S.milestones.items.find((x) => x.id === id);
  return `<form class="cal-form" id="cf" data-kind="ms">
    ${f('D-day', `<input class="input" name="title" value="${esc(m?.title || '')}" required>`, 'wide')}
    ${f('날짜', `<input class="input" type="date" name="date" value="${m?.date || ui.selDay}" required>`)}
    ${f('메모', `<input class="input" name="note" value="${esc(m?.note || '')}">`, 'wide3')}
    ${actions}</form>`;
}

const REM_OPTS = [['', '없음'], ['0', '정시'], ['10', '10분 전'], ['15', '15분 전'], ['30', '30분 전'], ['60', '1시간 전'], ['1440', '1일 전']];
const REP_OPTS = [['', '반복 안 함'], ['daily', '매일'], ['weekly', '매주'], ['monthly', '매월'], ['yearly', '매년']];

let evModalBusy = false;
// 일정 시작을 바꾸면 끝도 같은 길이(처음엔 1시간)만큼 따라 움직인다. 끝을 직접 고치면 그 길이를 기억
function linkEventEnd(f) {
  if (!f.startDate || !f.endDate) return;
  const ad = () => !!f.allDay?.checked;
  const at = (d, t) => new Date(`${fixYmd(d)}T${ad() ? '00:00' : t || '00:00'}`);
  const span = () => at(f.endDate.value, f.endTime?.value) - at(f.startDate.value, f.startTime?.value);
  let dur;
  const remember = () => { const d = span(); dur = d > 0 || (ad() && d === 0) ? d : ad() ? 0 : 3600000; };
  remember();
  const follow = () => {
    const st = at(f.startDate.value, f.startTime?.value); if (isNaN(st)) return;
    const en = new Date(st.getTime() + dur);
    f.endDate.value = ymd(en);
    if (!ad() && f.endTime) f.endTime.value = hhmm(en);
  };
  f.startDate.addEventListener('change', follow);
  f.startTime?.addEventListener('change', follow);
  f.endDate.addEventListener('change', remember);
  f.endTime?.addEventListener('change', remember);
  f.allDay?.addEventListener('change', () => { if (!ad() && span() <= 0) { dur = 3600000; follow(); } else remember(); });
}

// pre: 새 일정 창을 미리 채울 값(subject·allDay·startTime·endTime·location·note) — 행사·IR 화면의 '일정에 추가'
async function openEventModal(id, events, onDone, date, pre) {
  if (!S.auth.connected) return toast('Outlook이 연결되지 않았습니다');
  if (evModalBusy || document.querySelector('#evf')) return; // 더블클릭·느린 망에서 두 번 눌러도 창은 하나
  evModalBusy = true;
  try { await openEventModalInner(id, events, onDone, date, pre); } finally { evModalBusy = false; }
}
async function openEventModalInner(id, events, onDone, date, pre) {
  const e = id ? (events || []).find((x) => x.id === id) : null;
  const p = e ? {} : pre || {};
  let det = {};
  if (e) { try { det = await OUTLOOK.detail(id, e.cal); } catch { /* 내용 없이도 연다 */ } }
  await OUTLOOK.calendarIds().catch(() => {}); // 팀 캘린더를 고를 수 있는지(teamWritable) 먼저 확인 — 새 일정 기본은 팀 캘린더
  const now = new Date(); now.setMinutes(0, 0, 0); now.setHours(Math.min(Math.max(now.getHours() + 1, 9), 22));
  const day = date || ui.selDay || today();
  const sd = e ? e.start.slice(0, 10) : day;
  let ed = e ? e.end.slice(0, 10) : day;
  if (e && e.allDay) ed = ymd(addDays(parse(ed), -1));
  const st = e && !e.allDay ? e.start.slice(11, 16) : p.startTime || hhmm(now), et = e && !e.allDay ? e.end.slice(11, 16) : p.endTime || hhmm(new Date(now.getTime() + 3600000));
  const series = det.type === 'occurrence' || det.type === 'exception';
  const repNow = { daily: 'daily', weekly: 'weekly', absoluteMonthly: 'monthly', absoluteYearly: 'yearly' }[det.recurrence?.pattern?.type] || '';
  const remNow = !e ? '15' : det.isReminderOn === false ? '' : String(det.reminderMinutesBeforeStart ?? 15);
  const noteNow = (det.body?.content || '').trim();
  const opts = (list, cur) => list.map(([v, t]) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${t}</option>`).join('');
  // 있던 일정도 캘린더를 바꿀 수 있다(새로 만들고 원래 것 삭제). 반복 일정은 고정.
  // 내 일정의 Teams 회의·첨부 있는 일정은 지우면 회의가 취소되거나 링크·첨부가 사라져, 원래 것은 두고 회사 캘린더에 사본을 연결한다(OUTLOOK.link)
  const keepOrig = !!e && (!!e.join || !!det.hasAttachments || !!(det.attendees || []).length);
  const canMove = !e || (!series && OUTLOOK.teamWritable && (e.cal === 'me' ? !keepOrig || !!e.uid : !!e.linkUid || !keepOrig));
  const calNow = e ? e.cal : OUTLOOK.teamWritable ? 'team' : 'me';
  openSheet(`<h3>${e ? '일정 수정' : '일정 추가'}</h3>
    <form class="ev-form" id="evf" autocomplete="off">
      <div class="r" role="group" aria-labelledby="ev-cal-l"><label id="ev-cal-l">캘린더</label><div>${!canMove
        ? `<span class="cal-tag c-${e.cal}"><i class="cdot"></i>${e.cal === 'team' ? '유니버스인베스트먼트' : '내 일정'}</span>`
        : `<div class="cal-pick">${CALS.slice(0, 2).filter((c) => c.key !== 'team' || OUTLOOK.teamWritable).map((c) => `<label class="c-${c.key}"><input type="radio" name="calendar" value="${c.key}" ${c.key === calNow ? 'checked' : ''}><i class="cdot"></i>${c.name}<span class="muted">${c.sub}</span></label>`).join('')}</div>`}</div></div>
      <div class="r" role="group" aria-labelledby="ev-own-l"><label id="ev-own-l">담당자</label><div class="cal-pick owner-pick">${PEOPLE.map((p) => `<label><input type="checkbox" name="owner" value="${p}" ${(e ? evOwners(e) : PEOPLE.filter((x) => myName().includes(x))).includes(p) ? 'checked' : ''}>${p}</label>`).join('')}</div></div>
      <div class="r"><label for="ev-subj">제목</label><div class="line"><input class="input grow" id="ev-subj" name="subject" value="${esc(e?.subject || p.subject || '')}" placeholder="제목을 입력하세요."><label class="ck"><input type="checkbox" class="check" name="important" ${det.importance === 'high' ? 'checked' : ''}>중요</label></div></div>
      <div class="r"><label for="ev-sd">일시</label><div>
        <div class="line wrap"><span class="dt"><input class="input" type="date" id="ev-sd" name="startDate" value="${sd}" aria-label="시작일"><input class="input t" type="time" step="600" name="startTime" value="${st}" aria-label="시작 시각"></span><span class="tilde">~</span><span class="dt"><input class="input" type="date" name="endDate" value="${ed}" aria-label="종료일"><input class="input t" type="time" step="600" name="endTime" value="${et}" aria-label="종료 시각"></span><label class="ck"><input type="checkbox" class="check" name="allDay" ${e?.allDay || p.allDay ? 'checked' : ''}>종일</label></div>
        <select class="select rep" name="repeat" aria-label="반복" ${series ? 'disabled' : ''}>${series ? '<option>반복 일정 — 이 일정만 수정</option>' : opts(REP_OPTS, repNow)}</select>
      </div></div>
      <div class="r"><label for="ev-note">내용</label><textarea class="area" id="ev-note" name="note" placeholder="내용을 입력하세요.">${esc(noteNow || p.note || '')}</textarea></div>
      <div class="r"><label for="ev-loc">장소</label><input class="input" id="ev-loc" name="location" value="${esc(e?.location || p.location || '')}" placeholder="장소를 입력하세요."></div>
      <div class="r"><label for="ev-rem">알림</label><select class="select narrow" id="ev-rem" name="reminder">${opts(REM_OPTS, remNow)}</select></div>
      <div class="ev-actions">${e ? '<button type="button" class="btn ghost danger" data-del>삭제</button>' : ''}<span class="sp"></span><button type="button" class="btn grey" data-cancel>취소</button><button type="submit" class="btn primary" data-save>저장</button></div>
    </form>`, (el, close) => {
    const f = el.querySelector('#evf'), save = f.querySelector('[data-save]'), allDay = f.allDay;
    const sync = () => { save.disabled = !f.subject.value.trim(); f.querySelectorAll('input.t').forEach((t) => { t.disabled = allDay.checked; }); };
    f.subject.addEventListener('input', sync); allDay.addEventListener('change', sync); sync();
    linkEventEnd(f);
    setTimeout(() => f.subject.focus(), 50);
    f.querySelector('[data-cancel]').onclick = close;
    const del = f.querySelector('[data-del]');
    if (del) del.onclick = async () => {
      if (!confirm('이 일정을 삭제할까요?')) return;
      try { await OUTLOOK.remove(id, e.cal); close(); toast('Outlook에서 삭제했습니다'); onDone?.(); } catch (err) { toast(err.message); }
    };
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const v = Object.fromEntries(new FormData(f));
      const body = { subject: v.subject, startDate: fixYmd(v.startDate), endDate: fixYmd(v.endDate), startTime: v.startTime, endTime: v.endTime, allDay: allDay.checked, location: v.location, calendar: v.calendar || (e ? e.cal : 'team'), important: !!v.important, reminder: v.reminder };
      const moving = !!e && body.calendar !== e.cal;
      if (moving || (v.note || '').trim() !== noteNow) body.note = v.note; // 옮길 땐 새로 만드니 내용도 그대로 넣는다
      body.categories = [...(e?.categories || []).filter((c) => !PEOPLE.includes(c)), ...new FormData(f).getAll('owner')];
      if (!series && v.repeat && (moving || v.repeat !== repNow)) body.repeat = v.repeat;
      save.disabled = true;
      try {
        await (!moving ? (id ? OUTLOOK.update(id, body, e.cal) : OUTLOOK.create(body))
          : e.cal === 'me' && keepOrig ? OUTLOOK.link(e, body)
            : e.cal === 'team' && e.linkUid ? OUTLOOK.unlink(e, body)
              : OUTLOOK.move(id, body, e.cal));
        close(); ui.selDay = body.startDate;
        const calName = body.calendar === 'team' ? '유니버스인베스트먼트 캘린더' : '내 일정';
        toast(moving ? `${calName}${body.calendar === 'team' ? '로' : '으로'} 옮겼습니다` : id ? 'Outlook 일정을 고쳤습니다' : `${calName}에 추가했습니다`);
        onDone?.();
      } catch (err) {
        if (err.moved) { close(); onDone?.(); } else save.disabled = false; // 새 캘린더엔 이미 들어갔으니 다시 저장하지 않게
        toast(err.message);
      }
    });
  }, 'wide');
}

// 고칠 수 없는 일정(참석자 있는 회의·받은 초대·보기 전용 팀 일정): 내용만 보여 준다
async function openEventView(e, onDone) {
  if (evModalBusy || document.querySelector('.ev-view')) return;
  evModalBusy = true;
  try {
    let det = {};
    if (!e.stale) try { det = await OUTLOOK.detail(e.id, e.cal); } catch { /* 내용 없이도 연다 */ } // 저장분(서버 안 됨)은 바로 연다
    const sd = e.start.slice(0, 10); let ed = e.end.slice(0, 10);
    if (e.allDay) ed = ymd(addDays(parse(ed), -1));
    const when = e.allDay ? `${mdw(sd)}${ed > sd ? ` ~ ${mdw(ed)}` : ''} 종일`
      : `${mdw(sd)} ${e.start.slice(11, 16)} ~ ${ed > sd ? `${mdw(ed)} ` : ''}${e.end.slice(11, 16)}`;
    const who = (det.attendees || []).map((a) => (a.emailAddress?.name ? dispName(a.emailAddress.name) : a.emailAddress?.address)).filter(Boolean);
    const note = (det.body?.content || '').split(/_{10,}/)[0].trim(); // Teams 초대 안내문(밑줄 구분선 아래)은 뺀다
    const row = (l, v) => (v ? `<div class="r"><label>${l}</label><div class="v">${v}</div></div>` : '');
    // 참석자 있는 회의·받은 초대도 회사 캘린더에 연결할 수 있다(원래 일정은 그대로, OUTLOOK.link)
    const canLink = !e.stale && e.cal === 'me' && !!e.uid && OUTLOOK.teamWritable && det.type !== 'occurrence' && det.type !== 'exception';
    const calHtml = canLink
      ? `<div class="cal-pick">${CALS.slice(0, 2).map((c) => `<label class="c-${c.key}"><input type="radio" name="calendar" value="${c.key}" ${c.key === 'me' ? 'checked' : ''}><i class="cdot"></i>${c.name}<span class="muted">${c.sub}</span></label>`).join('')}</div>`
      : `<span class="cal-tag c-${e.cal}"><i class="cdot"></i>${e.cal === 'team' ? '유니버스인베스트먼트' : '내 일정'}</span>`;
    openSheet(`<h3>${esc(e.subject)}</h3>
      <div class="ev-form ev-view">
        ${row('캘린더', calHtml)}
        ${row('일시', esc(when))}
        ${row('담당자', esc(evOwners(e).join(', ')))}
        ${row('주최자', e.organizer_me ? '' : esc(dispName(e.organizer)))}
        ${row('참석자', esc(who.join(', ')))}
        ${row('장소', esc(e.location || ''))}
        ${row('내용', esc(note))}
        <div class="ev-actions">${e.stale || (e.cal === 'team' && !OUTLOOK.teamWritable) ? '' : '<button type="button" class="btn ghost danger" data-del>삭제</button>'}<span class="sp"></span>${e.link ? `<a class="btn grey" href="${esc(e.link)}" target="_blank" rel="noopener">Outlook에서 열기</a>` : ''}<span class="ev-last">${e.join ? `<a class="btn primary" href="${esc(e.join)}" target="_blank" rel="noopener">Teams 참가</a>` : '<button type="button" class="btn primary" data-close>닫기</button>'}</span>${canLink ? '<button type="button" class="btn primary" data-save hidden>저장</button>' : ''}</div>
      </div>`, (el, close) => {
      const b = el.querySelector('[data-close]'); if (b) b.onclick = close;
      const sv = el.querySelector('[data-save]');
      if (sv) {
        const last = el.querySelector('.ev-last'), pick = () => el.querySelector('input[name="calendar"]:checked')?.value;
        el.querySelectorAll('input[name="calendar"]').forEach((r) => r.addEventListener('change', () => { sv.hidden = pick() !== 'team'; last.hidden = !sv.hidden; }));
        sv.onclick = async () => {
          sv.disabled = true;
          const sd2 = e.start.slice(0, 10), owners = evOwners(e);
          const body = { subject: e.subject, startDate: sd2, endDate: e.allDay ? ed : e.end.slice(0, 10), startTime: e.start.slice(11, 16), endTime: e.end.slice(11, 16), allDay: e.allDay, location: e.location, note: (det.body?.content || '').trim(), categories: [...(e.categories || []).filter((c) => !PEOPLE.includes(c)), ...(owners.length ? owners : PEOPLE.filter((x) => myName().includes(x)))] };
          try { await OUTLOOK.link(e, body); close(); toast('유니버스인베스트먼트 캘린더로 옮겼습니다'); onDone?.(); } catch (err) { sv.disabled = false; toast(err.message); }
        };
      }
      const del = el.querySelector('[data-del]');
      if (del) del.onclick = async () => {
        const msg = e.organizer_me ? `이 회의를 취소할까요?\n${who.length ? `참석자(${who.join(', ')})에게` : '참석자에게'} 취소 알림이 갑니다.` : '이 일정을 내 캘린더에서 삭제할까요?\n주최자에게는 알리지 않습니다.';
        if (!confirm(msg)) return;
        del.disabled = true;
        try { await OUTLOOK.removeMeeting(e.id, e.cal); close(); toast(e.organizer_me ? '회의를 취소했습니다' : 'Outlook에서 삭제했습니다'); onDone?.(); } catch (err) { del.disabled = false; toast(err.message); }
      };
    }, 'wide');
  } finally { evModalBusy = false; }
}

/* 데스크톱 월간: 주마다 여러 날 일정은 막대로 잇고, 하루 일정은 칸에 쌓는다 (하이웍스 월간보기) */
function weekRowsHTML(start, n, events, first, td) {
  const MAXL = 3;
  const spanOf = (e) => {
    const a = e.start.slice(0, 10); let b = e.end.slice(0, 10);
    if (e.allDay || e.end.slice(11, 16) === '00:00') b = ymd(addDays(parse(b), -1));
    return [a, b < a ? a : b];
  };
  const multi = (events || []).filter((e) => !e.cancelled && ui.calShow[e.cal || 'me'] !== false).map((e) => [e, ...spanOf(e)]).filter(([, a, b]) => b > a);
  const multiIds = new Set(multi.map(([e]) => e.id));
  let html = '';
  for (let w = 0; w < n / 7; w++) {
    const ws = ymd(addDays(start, w * 7)), we = ymd(addDays(start, w * 7 + 6));
    const lanes = [], segs = [], hidden = new Array(7).fill(0);
    const place = (c0, c1) => {
      for (let l = 0; ; l++) {
        lanes[l] ||= new Array(7).fill(false);
        if (lanes[l].slice(c0, c1 + 1).every((x) => !x)) { for (let c = c0; c <= c1; c++) lanes[l][c] = true; return l; }
      }
    };
    multi.filter(([, a, b]) => a <= we && b >= ws)
      .sort((x, y) => x[1].localeCompare(y[1]) || diffDays(y[2], y[1]) - diffDays(x[2], x[1]))
      .forEach(([e, a, b]) => {
        const c0 = Math.max(0, diffDays(a, ws)), c1 = Math.min(6, diffDays(b, ws));
        segs.push({ l: place(c0, c1), c0, c1, cls: `bar c-${e.cal || 'me'}${a < ws ? ' cont-l' : ''}${b > we ? ' cont-r' : ''}`, item: `ev|${e.id}`, d: a < ws ? ws : a, text: e.subject });
      });
    for (let c = 0; c < 7; c++) {
      const k = ymd(addDays(start, w * 7 + c));
      dayItems(k, events).filter((it) => !(it.type === 'ev' && multiIds.has(it.id))).forEach((it) => {
        segs.push({ l: place(c, c), c0: c, c1: c, cls: `one c-${calKey(it)}${it.over ? ' over' : ''}`, item: `${it.type}|${it.id}`, d: k, tm: it.type === 'ev' && /\d/.test(it.time) ? it.time : '', text: it.title });
      });
    }
    let bg = '';
    for (let c = 0; c < 7; c++) {
      const d = addDays(start, w * 7 + c), k = ymd(d);
      const cls = [d.getMonth() !== first.getMonth() ? 'other' : '', k === td ? 'today' : '', k === ui.selDay ? 'sel' : '', dayCls(d, k)].join(' ');
      bg += `<div class="wbg ${cls}" data-day="${k}" style="grid-column:${c + 1}"><span class="n">${d.getDate()}</span>${holName(k) ? `<span class="hn">${holName(k)}</span>` : ''}</div>`;
    }
    const shown = segs.filter((sg) => {
      if (sg.l < MAXL) return true;
      for (let c = sg.c0; c <= sg.c1; c++) hidden[c]++;
      return false;
    });
    html += `<div class="mweek">${bg}${shown.map((sg) => `<span class="it2 ${sg.cls}" data-item="${sg.item}" data-d="${sg.d}" title="${esc((sg.tm ? `${sg.tm} ` : '') + sg.text)}" style="grid-column:${sg.c0 + 1} / ${sg.c1 + 2};grid-row:${sg.l + 2}">${sg.tm ? `<span class="tm">${esc(sg.tm)} </span>` : ''}${esc(sg.text)}</span>`).join('')}${hidden.map((h, c) => (h ? `<button type="button" class="more2" data-day="${ymd(addDays(start, w * 7 + c))}" style="grid-column:${c + 1}">+${h}</button>` : '')).join('')}</div>`;
  }
  return html;
}

/* PC 월간 '+N' 작은 창: 그날 일정 전체(숨긴 캘린더 빼고). 항목을 누르면 칸의 막대를 누른 것과 같다(onItem: 보기·수정 창, 할 일·마일스톤은 아래 목록에서 고치기).
   바깥 누르기, Esc, 뒤로 가기(pushLayer), 스크롤, 창 크기 바꾸기, 화면 이동 때 닫힌다 */
let calMore = null, calMoreShut = 0; // calMoreShut: 바깥을 눌러 닫은 시각(그 누름이 날짜 칸의 일정 추가로 이어지지 않게)
function calMoreClose() { const m = calMore; if (!m) return; calMore = null; m.box.remove(); m.off(); m.unbind(); }
function calMoreOpen(btn, events, onItem) {
  calMoreClose();
  const k = btn.dataset.day, its = dayItems(k, events), r = btn.closest('.mweek')?.querySelector(`.wbg[data-day="${k}"]`)?.getBoundingClientRect() || btn.getBoundingClientRect();
  const box = document.createElement('div');
  box.className = 'cal-more'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', `${mdw(k)} 일정`);
  box.innerHTML = `<div class="cal-more-hd">${mdw(k)}</div><ul>${its.map((it) => `<li><button type="button" class="cm-it c-${calKey(it)}${it.over ? ' over' : ''}" data-item="${it.type}|${esc(it.id)}" data-d="${k}" title="${esc(it.title)}">${it.type === 'ev' && /\d/.test(it.time) ? `${it.time} ` : ''}${esc(it.title)}</button></li>`).join('')}</ul>`;
  document.body.appendChild(box);
  const w = box.offsetWidth, h = box.offsetHeight, W = innerWidth, H = innerHeight; // 날짜 칸 위에 겹쳐(구글 캘린더처럼), 화면 밖으로 나가지 않게
  box.style.left = `${Math.max(16, Math.min(r.left + (r.width - w) / 2, W - w - 16))}px`;
  box.style.top = `${Math.max(16, Math.min(r.top - 4, H - h - 16))}px`;
  const t0 = Date.now(), away = (e) => { if (!box.contains(e.target)) { if (e.type === 'mousedown') calMoreShut = Date.now(); calMoreClose(); } }, key = (e) => { if (e.key === 'Escape') calMoreClose(); };
  const onScroll = (e) => { if (Date.now() - t0 > 300) away(e); }; // 여는 순간 단추를 화면에 맞추는 스크롤로는 닫지 않음
  const drop = () => { if (calMore?.box === box) { calMore = null; box.remove(); unbind(); } };
  const unbind = () => { document.removeEventListener('mousedown', away, true); document.removeEventListener('keydown', key, true); removeEventListener('resize', calMoreClose); document.removeEventListener('scroll', onScroll, true); };
  document.addEventListener('mousedown', away, true); document.addEventListener('keydown', key, true); addEventListener('resize', calMoreClose); document.addEventListener('scroll', onScroll, true);
  calMore = { box, off: pushLayer(drop, drop), unbind };
  box.querySelectorAll('[data-item]').forEach((x) => x.addEventListener('click', (e) => { calMoreClose(); onItem(x, e); }));
  box.querySelector('button')?.focus();
}

async function mountMonth(el) {
  if (!ui.month) { const [vm, vd] = viewGet('month', []), n = new Date(); ui.month = vm ? parse(vm) : new Date(n.getFullYear(), n.getMonth(), 1); ui.selDay ||= vd; }
  if (!ui.selDay) ui.selDay = today();
  const { first, start, end, n } = monthGrid(ui.month);
  let events = [], stale = null;
  const refetch = () => { CALC = {}; mountMonth(el); };

  const draw = () => {
    viewSet('month', [ymd(ui.month), ui.selDay]);
    const td = today();
    const collapsed = isMobile() && el.id === 'home-month' && !ui.monthOpen; // 접기는 홈에서만
    let from = 0, to = n;
    if (collapsed) { // 선택한 날짜가 있는 주 한 줄만
      const idx = diffDays(ui.selDay, ymd(start));
      const row = idx >= 0 && idx < n ? Math.floor(idx / 7) : 0;
      from = row * 7; to = from + 7;
    }
    let cells = '';
    for (let i = from; i < to; i++) {
      const d = addDays(start, i), k = ymd(d), items = dayItems(k, events);
      const cls = [d.getMonth() !== first.getMonth() ? 'other' : '', k === td ? 'today' : '', k === ui.selDay ? 'sel' : '', dayCls(d, k)].join(' ');
      cells += `<div class="c ${cls}" data-day="${k}"><div class="n ${k === ui.selDay && k !== td ? 'ring' : ''}">${d.getDate()}</div>${holName(k) ? `<div class="hn">${holName(k)}</div>` : ''}${items.slice(0, 3).map((it) =>
        `<span class="it c-${calKey(it)}${it.over ? ' over' : ''}" data-item="${it.type}|${esc(it.id)}" data-d="${k}" title="${esc(it.title)}">${it.type === 'ev' && /\d/.test(it.time) ? it.time + ' ' : ''}${esc(it.title)}</span>`).join('')}${items.length > 3 ? `<span class="it more">+${items.length - 3}</span>` : ''}</div>`;
    }
    const sel = dayItems(ui.selDay, events), ed = ui.calEdit;
    const rows = sel.map((it) => {
      const on = ed && ed.kind === it.type && ed.id === it.id;
      if (on) return `<li class="editing">${calForm(it.type, it.id, events)}</li>`;
      const ext = it.type === 'ev' && !it.editable
        ? `<span class="chip line">${it.ev.stale || (it.ev.cal === 'team' && !OUTLOOK.teamWritable) ? '보기 전용' : it.ev.organizer_me ? '참석자 있음' : '받은 초대'}</span>${it.join ? `<a class="btn sm" href="${esc(it.join)}" target="_blank" rel="noopener">Teams 참가</a>` : it.link ? `<a class="btn sm ghost" href="${esc(it.link)}" target="_blank" rel="noopener">Outlook에서 열기</a>` : ''}`
        : it.join ? `<a class="btn sm" href="${esc(it.join)}" target="_blank" rel="noopener">Teams 참가</a>` : '';
      const click = it.editable || it.type === 'ev';
      return `<li class="${click ? 'click' : ''}" ${click ? `data-item="${it.type}|${esc(it.id)}"` : ''}><span class="k c-${calKey(it)}"><i class="cdot"></i>${it.time}</span><div class="t"><div class="ttl">${esc(it.title)}</div>${it.ev?.location ? `<div class="meta">${esc(it.ev.location)}</div>` : ''}</div>${ext}</li>`;
    }).join('');
    const newForm = ed && ed.kind.startsWith('new-') ? `<div class="new-wrap">${calForm(ed.kind.slice(4), null, events)}</div>` : '';
    let upcoming = ''; // 폰 일정 화면: 고른 날 다음 7일
    if (isMobile() && el.id === 'cal-month') {
      for (let i = 1; i <= 7; i++) {
        const k = ymd(addDays(parse(ui.selDay), i)), its = dayItems(k, events);
        if (its.length) upcoming += `<div class="up-d">${mdw(k)}${holName(k) ? ` <span class="hn">${holName(k)}</span>` : ''}</div><ul class="list">${its.map((it) => {
          const click = it.editable || it.type === 'ev';
          return `<li class="${click ? 'click' : ''}" ${click ? `data-item="${it.type}|${esc(it.id)}" data-d="${k}"` : ''}><span class="k c-${calKey(it)}"><i class="cdot"></i>${it.time}</span><div class="t"><div class="ttl">${esc(it.title)}</div></div></li>`;
        }).join('')}</ul>`;
      }
      upcoming = `<div class="mcal-day mcal-up"><div class="day-head"><span class="hd">향후 일정</span></div>${upcoming || '<div class="muted" style="font-size:var(--fs-md);padding:6px 0">일정 없음</div>'}</div>`;
    }
    el.innerHTML = `<div class="card-head">
        <div class="mcal-nav"><button class="iconbtn" data-m="-1" aria-label="이전 달">${ico('left')}</button><span class="ym">${first.getFullYear()}년 ${first.getMonth() + 1}월</span><button class="iconbtn" data-m="1" aria-label="다음 달">${ico('right')}</button></div>
        <button class="btn sm" data-m="0">오늘</button>
        ${el.id === 'home-month' ? `<button class="btn sm ghost mcal-toggle" type="button" data-mt>${ui.monthOpen ? '접기' : '월 전체'}</button>` : ''}
        <div class="cal-filter act">${CALS.filter((c) => S.auth.connected || ['ms', 'td'].includes(c.key)).map((c) =>
          `<label class="cf c-${c.key}" title="${c.sub}"><input type="checkbox" data-show="${c.key}" ${ui.calShow[c.key] !== false ? 'checked' : ''}><i class="box"></i>${c.name}</label>`).join('')}
</div></div>${calStaleBar(stale)}
      ${isMobile()
        ? `<div class="mcal">${WD.map((w, i) => `<div class="wd ${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${w}</div>`).join('')}${cells}</div>`
        : `<div class="mcal bars"><div class="mwd">${WD.map((w, i) => `<div class="wd ${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${w}</div>`).join('')}</div>${weekRowsHTML(start, n, events, first, td)}</div>`}
      <div class="mcal-day">
        <div class="day-head"><span class="hd">${mdw(ui.selDay)}${holName(ui.selDay) ? ` <span class="hn">${holName(ui.selDay)}</span>` : ''}</span><div class="tools">
          ${S.auth.connected ? `<button class="btn sm" data-new="ev">${ico('plus', 'sm')}일정</button>` : ''}
          <button class="btn sm" data-new="td">${ico('plus', 'sm')}할 일</button></div></div>
        ${newForm}
        ${rows ? `<ul class="list">${rows}</ul>` : newForm ? '' : '<div class="muted" style="font-size:var(--fs-md);padding:6px 0">일정 없음</div>'}
      </div>${upcoming}`;

    const nav = (v) => {
      ui.calEdit = null;
      if (v === 0) { const n2 = new Date(); ui.month = new Date(n2.getFullYear(), n2.getMonth(), 1); ui.selDay = today(); return mountMonth(el); }
      if (collapsed) { // 접힌 상태: 한 주씩 이동
        const nd = addDays(parse(ui.selDay), 7 * v); ui.selDay = ymd(nd);
        if (nd.getMonth() !== ui.month.getMonth() || nd.getFullYear() !== ui.month.getFullYear()) { ui.month = new Date(nd.getFullYear(), nd.getMonth(), 1); return mountMonth(el); }
        return draw();
      }
      ui.month = new Date(ui.month.getFullYear(), ui.month.getMonth() + v, 1);
      const nowM = new Date(); // 선택한 날이 그 달 밖이면 그 달 1일(이번 달이면 오늘)로
      if (parse(ui.selDay).getMonth() !== ui.month.getMonth() || parse(ui.selDay).getFullYear() !== ui.month.getFullYear())
        ui.selDay = nowM.getMonth() === ui.month.getMonth() && nowM.getFullYear() === ui.month.getFullYear() ? today() : ymd(ui.month);
      mountMonth(el);
    };
    el.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => nav(Number(b.dataset.m))));
    const mt = el.querySelector('[data-mt]'); if (mt) mt.addEventListener('click', () => { ui.monthOpen = !ui.monthOpen; draw(); });
    const grid = el.querySelector('.mcal');
    let tx = null, ty = null;
    grid.addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
    grid.addEventListener('touchend', (e) => {
      if (tx === null) return;
      const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty; tx = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) nav(dx < 0 ? 1 : -1);
    }, { passive: true });
    // PC 월간 '+N'(12/06 사용자: 눌러도 반응이 없어 보임 — 선택 날짜만 바뀌고 그날 목록은 화면 아래에 생겼음): 그 칸 옆에 그날 일정 전체를 작은 창으로
    el.querySelectorAll('.mcal .more2').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); calMoreOpen(b, events, onItem); }));
    el.querySelectorAll('.mcal [data-day]:not(.more2)').forEach((c) => {
      c.addEventListener('click', () => {
        if (Date.now() - calMoreShut < 600) return; // '+N' 창을 닫으려고 누른 것
        if (ui.selDay !== c.dataset.day) ui.calEdit = null;
        ui.selDay = c.dataset.day; draw();
        // PC는 날짜 칸을 한 번 누르면 바로 일정 추가
        if (!isMobile() && S.auth.connected) openEventModal(null, events, refetch, c.dataset.day);
      });
      c.addEventListener('dblclick', () => {
        if (!isMobile() && S.auth.connected) return;
        ui.selDay = c.dataset.day;
        if (S.auth.connected) return openEventModal(null, events, refetch, c.dataset.day);
        ui.calEdit = { kind: 'new-td' }; draw();
      });
    });
    el.querySelectorAll('[data-item]').forEach((x) => x.addEventListener('click', (e) => onItem(x, e)));
    function onItem(x, e) {
      e.stopPropagation();
      if (e.target.closest('a')) return; // Teams 참가·Outlook 링크
      const [kind, id] = x.dataset.item.split('|');
      if (x.dataset.d) ui.selDay = x.dataset.d;
      const it = dayItems(ui.selDay, events, true).find((i) => i.type === kind && i.id === id)
        || (kind === 'ev' && (events || []).some((x) => x.id === id) ? { type: 'ev', id, editable: events.find((x) => x.id === id).editable } : null);
      if (kind === 'ev' && it?.editable) { ui.calEdit = null; draw(); return openEventModal(id, events, refetch); }
      const ev = kind === 'ev' && (events || []).find((y) => y.id === id);
      if (ev) { ui.calEdit = null; draw(); return openEventView(ev, refetch); }
      if (kind === 'td') { ui.calEdit = null; ui.tmJump = it?.raw ?? null; location.hash = '#todos'; return; }
      ui.calEdit = it && it.editable && kind !== 'ev' ? { kind, id } : null;
      draw();
    }
    el.querySelectorAll('[data-show]').forEach((x) => x.addEventListener('change', () => {
      ui.calShow[x.dataset.show] = x.checked;
      try { localStorage.setItem('calShow', JSON.stringify(ui.calShow)); } catch { /* 저장 못 해도 이번 화면엔 적용 */ }
      draw();
    }));
    el.querySelectorAll('[data-new]').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.new === 'ev') return openEventModal(null, events, refetch, ui.selDay);
      ui.calEdit = { kind: 'new-' + b.dataset.new }; draw();
    }));

    const form = $('#cf', el);
    if (!form) return;
    const allDay = form.querySelector('[name=allDay]');
    const syncAllDay = () => form.querySelectorAll('input.t').forEach((t) => { t.disabled = allDay.checked; });
    if (allDay) { allDay.addEventListener('change', syncAllDay); syncAllDay(); }
    if (form.dataset.kind === 'ev') linkEventEnd(form);
    form.querySelector('input').focus();
    form.addEventListener('keydown', (e) => { if (e.key === 'Escape') { ui.calEdit = null; draw(); } });
    form.querySelector('[data-cf=cancel]').onclick = () => { ui.calEdit = null; draw(); };
    const kind = form.dataset.kind, id = ui.calEdit.id || null, v = () => Object.fromEntries(new FormData(form));
    const delBtn = form.querySelector('[data-cf=del]');
    if (delBtn) delBtn.onclick = async () => {
      if (!confirm('삭제할까요?')) return;
      try {
        if (kind === 'ev') { await OUTLOOK.remove(id, (events || []).find((x) => x.id === id)?.cal); ui.calEdit = null; toast('Outlook에서 삭제했습니다'); return refetch(); }
        S.milestones.items = S.milestones.items.filter((x) => x.id !== id); ui.calEdit = null; await save('milestones'); draw();
      } catch (err) { toast(err.message); }
    };
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const val = v();
      const btn = form.querySelector('[type=submit]'); btn.disabled = true;
      try {
        if (kind === 'ev') {
          const body = { subject: val.subject, startDate: fixYmd(val.startDate), endDate: fixYmd(val.endDate), startTime: val.startTime, endTime: val.endTime, allDay: !!allDay.checked, location: val.location, calendar: val.calendar || 'team' };
          await (id ? OUTLOOK.update(id, body, (events || []).find((x) => x.id === id)?.cal) : OUTLOOK.create(body));
          ui.calEdit = null; ui.selDay = body.startDate; toast(id ? 'Outlook 일정을 고쳤습니다' : body.calendar === 'team' ? '유니버스인베스트먼트 캘린더에 추가했습니다' : '내 일정에 추가했습니다'); return refetch();
        }
        if (kind === 'td') {
          const due = fixYmd(val.due) || '';
          const dk = !due ? '' : Math.abs(diffDays(due, today())) > 150 ? due : md(due); // 반년 밖이면 연도까지
          if (due) ui.selDay = due;
          ui.calEdit = null; await tmAppend(`${val.title.trim()}${dk ? ` ${dk}` : ''}`); return draw();
        }
        const m = S.milestones.items.find((x) => x.id === id);
        const fields = { title: val.title.trim(), date: val.date, note: val.note.trim() };
        if (m) Object.assign(m, fields); else S.milestones.items.push({ id: uid(), ...fields });
        ui.selDay = val.date; ui.calEdit = null; await save('milestones'); draw();
      } catch (err) { btn.disabled = false; toast(err.message); }
    });
  };
  draw();
  if (!S.auth.connected) return;
  const tok = el._tok = (el._tok || 0) + 1;
  try {
    const r = await fetchCal(ymd(start), ymd(el.id === 'cal-month' && isMobile() ? addDays(end, 7) : end)); // 폰은 향후 일정 7일까지
    if (!el.isConnected || !r.connected || el._tok !== tok) return; // 그사이 다른 달로 옮겼다
    events = r.events || []; stale = r.stale; draw();
  } catch (e) { /* 일정 실패해도 D-day·할 일은 보인다 */ }
}

// ---------- 일정 ----------
// 할 일 마감 일정([할 일])은 웍스에선 할 일로 따로 보이므로 뺀다. 서버가 안 될 때 받은 저장분(stale)은 캐시하지 않아 다음에 다시 부른다
const calOut = (r) => ({ ...r, events: r.events.filter((x) => !tcIsEv(x)) });
async function fetchCal(s, e, force) {
  const key = `${s}|${e}`;
  if (CALC[key] && !force && Date.now() - CALC[key].at < 300000) return calOut(CALC[key]);
  if (force) OUTLOOK.ids = null;
  const d = new Date(), events = await OUTLOOK.eventsSafe(`${s}T00:00:00`, `${e}T00:00:00`, force);
  const r = { connected: true, events, stale: events.stale || null, fetched: `${pad(d.getHours())}:${pad(d.getMinutes())}`, at: Date.now() };
  if (!r.stale) CALC[key] = r;
  return calOut(r);
}
// 일정 서버가 안 될 때 한 줄 안내 + 다시 시도
function calStaleBar(stale) {
  if (!stale) return '';
  const d = new Date(stale);
  return `<div class="cal-stale" role="status"><span>일정 서버 연결 안 됨</span><em>${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())} 기준</em><button type="button" class="btn sm" data-cal-retry>다시 시도</button></div>`;
}
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-cal-retry]')) return;
  CALC = {}; OUTLOOK.ids = null; OUTLOOK.downAt = 0;
  if (route() === 'calendar') renderCalendar(true); else render();
});

function weekStart(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }

async function renderCalendar(force) {
  ui.calView ||= viewGet('calView', 'month');
  const seg = `<div class="seg"><button data-v="month" class="${ui.calView === 'month' ? 'on' : ''}">월간</button><button data-v="list" class="${ui.calView === 'list' ? 'on' : ''}">목록</button></div>`;
  const bindSeg = () => PAGE.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', () => { ui.calView = b.dataset.v; viewSet('calView', ui.calView); renderCalendar(); }));
  if (ui.calView === 'month') {
    PAGE.innerHTML = `<div class="page-head"><h1>일정</h1><div class="tools">${seg}<button class="btn ghost" id="cal-ref">${ico('refresh', 'sm')}새로고침</button></div></div>
      <section class="card" id="cal-month"></section>`;
    bindSeg();
    $('#cal-ref').onclick = () => { CALC = {}; OUTLOOK.ids = null; renderCalendar(); };
    return mountMonth($('#cal-month'));
  }
  if (!ui.calStart) { const v = viewGet('calStart', null); ui.calStart = v ? parse(v) : weekStart(new Date()); }
  viewSet('calStart', ymd(ui.calStart));
  const s = ui.calStart, e = addDays(s, 14);
  PAGE.innerHTML = `
    <div class="page-head"><h1>일정</h1><span class="sub">${s.getMonth() + 1}/${s.getDate()} ~ ${addDays(e, -1).getMonth() + 1}/${addDays(e, -1).getDate()}</span>
      <div class="tools">${seg}
        <button class="iconbtn" id="cal-prev" title="이전 주">${ico('left')}</button>
        <button class="btn" id="cal-today">이번 주</button>
        <button class="iconbtn" id="cal-next" title="다음 주">${ico('right')}</button>
        <button class="btn ghost" id="cal-ref">${ico('refresh', 'sm')}새로고침</button>
      </div></div>
    <div id="cal-body"><div class="empty">불러오는 중…</div></div>`;
  $('#cal-prev').onclick = () => { ui.calStart = addDays(ui.calStart, -7); renderCalendar(); };
  $('#cal-next').onclick = () => { ui.calStart = addDays(ui.calStart, 7); renderCalendar(); };
  $('#cal-today').onclick = () => { ui.calStart = weekStart(new Date()); renderCalendar(); };
  $('#cal-ref').onclick = () => renderCalendar(true);
  bindSeg();

  try {
    const tok = (renderCalendar.tok = (renderCalendar.tok || 0) + 1);
    const r = await fetchCal(ymd(s), ymd(e), force);
    if (route() !== 'calendar' || renderCalendar.tok !== tok || !$('#cal-body')) return; // 그사이 다른 주·월간으로 옮겼다
    const byDay = {};
    // 여러 날 일정은 걸친 날마다(기간 전에 시작한 일정도 첫날에) 보인다
    r.events.forEach((ev) => { for (let i = 0; i < 14; i++) { const k = ymd(addDays(s, i)); if (ev.start.slice(0, 10) <= k && ev.end > `${k}T00:00`) (byDay[k] ||= []).push(ev); } });
    const td = today();
    let html = '';
    for (let i = 0; i < 14; i++) {
      const d = addDays(s, i), k = ymd(d), list = byDay[k] || [];
      const we = d.getDay() % 6 === 0;
      if (we && !list.length) continue; // 일정 없는 주말은 접는다
      html += `<div class="cal-day ${k === td ? 'today' : ''} ${we ? 'weekend' : ''}">
        <div class="d ${dayCls(d, k)}">${d.getMonth() + 1}/${d.getDate()} (${WD[d.getDay()]})${holName(k) ? `<span class="hn">${holName(k)}</span>` : ''}<small>${k === td ? '오늘' : ''}</small></div>
        <div>${list.length ? list.map((ev) => `<div class="ev">
          <span class="tm">${ev.allDay ? '종일' : `${ev.start.slice(11, 16)} – ${ev.end.slice(11, 16)}`}</span>
          <div><div class="s ${ev.cancelled ? 'cx' : ''}">${esc(ev.subject)}</div>${ev.location ? `<div class="m">${esc(ev.location)}</div>` : ''}</div>
          <span>${ev.join && !ev.cancelled ? `<a class="btn sm" href="${esc(ev.join)}" target="_blank" rel="noopener">Teams 참가</a>` : ev.link ? `<a class="btn sm ghost" href="${esc(ev.link)}" target="_blank" rel="noopener">Outlook에서 열기</a>` : ''}</span>
        </div>`).join('') : '<div class="m muted" style="padding:6px 0;font-size:var(--fs-md)">일정 없음</div>'}</div></div>`;
    }
    $('#cal-body').innerHTML = `${calStaleBar(r.stale)}<section class="card" style="overflow:hidden">${html}</section>
      ${r.stale ? '' : `<div class="muted" style="font-size:var(--fs-md);margin-top:8px">${r.fetched} 기준</div>`}`;
  } catch (err) { const cb = $('#cal-body'); if (cb) cb.innerHTML = `<div class="empty">${esc(errShow(err.message))}</div>`; }
}

// ---------- 프로그램 ----------
function renderPrograms() {
  viewSet('progTab', ui.progTab); viewSet('progSel', ui.progSel);
  const groups = { all: ['전체', () => true], dev: ['진행', (p) => ['아이디어', '설계', '개발 중'].includes(p.status)], run: ['운영 중', (p) => p.status === '운영 중'], hold: ['보류', (p) => p.status === '보류'] };
  const items = S.programs.items.filter(groups[ui.progTab][1]).sort((a, b) => PSTAT.indexOf(a.status) - PSTAT.indexOf(b.status));
  const sel = ui.progSel === 'new' ? { id: 'new', name: '', status: '아이디어', desc: '', location: '', memo: '' } : S.programs.items.find((p) => p.id === ui.progSel);
  const badge = (s) => `<span class="chip ${s === '개발 중' ? 'blue' : s === '운영 중' ? 'green' : ''}">${esc(s)}</span>`;
  PAGE.innerHTML = `
    <div class="page-head"><h1>프로그램</h1>
      <div class="tools"><button class="btn primary" id="p-new">${ico('plus', 'sm')}새 프로그램</button></div></div>
    <div class="deal-sub" role="group" aria-label="상태">${Object.entries(groups).map(([k, [lbl, f]]) => `<button data-ptab="${k}" class="${ui.progTab === k ? 'on' : ''}">${lbl}<span class="n">${S.programs.items.filter(f).length}</span></button>`).join('')}</div>
    <div class="${sel ? 'split' : ''}"><section class="card" style="overflow:hidden">
      <table class="tbl pg-tbl">
        <colgroup><col><col class="pg-st"><col class="pg-loc"><col class="pg-md"></colgroup>
        <thead><tr><th>이름</th><th class="chip-col">상태</th><th>위치</th><th>수정</th></tr></thead>
        <tbody>${items.map((p) => `<tr class="row ${p.id === ui.progSel ? 'sel' : ''}" data-p="${p.id}">
          <td><div class="name">${esc(p.name)}</div><div class="desc">${esc(p.desc)}</div></td><td>${badge(p.status)}</td>
          <td class="loc">${esc(p.location)}</td><td class="muted">${p.updated ? md(p.updated) : ''}</td></tr>`).join('') || '<tr><td colspan="4"><div class="empty">항목이 없습니다.</div></td></tr>'}</tbody>
      </table></section>
      ${sel ? `<form class="card detail" id="pf"><h3>${sel.id === 'new' ? '새 프로그램' : '프로그램 정보'}</h3>
        <div class="field"><label>이름</label><input class="input" id="pf-name" value="${esc(sel.name)}" required></div>
        <div class="field"><label>상태</label><select class="select" id="pf-status">${PSTAT.map((s) => `<option ${s === sel.status ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
        <div class="field"><label>한 줄 설명</label><input class="input" id="pf-desc" value="${esc(sel.desc)}"></div>
        <div class="field"><label>위치 (폴더·주소)</label><input class="input" id="pf-loc" value="${esc(sel.location)}"></div>
        <div class="field"><label>메모</label><textarea class="area" id="pf-memo">${esc(sel.memo)}</textarea></div>
        <div style="display:flex;gap:8px"><button class="btn primary" type="submit">저장</button><button class="btn" type="button" id="pf-close">닫기</button>
          ${sel.id !== 'new' ? `<button class="btn ghost" type="button" id="pf-del" style="margin-left:auto">삭제</button>` : ''}</div>
      </form>` : ''}
    </div>`;
  if (sel && !ui.progOff) ui.progOff = pushLayer(() => { ui.progOff = null; ui.progSel = null; renderPrograms(); }, () => { ui.progOff = null; ui.progSel = null; viewSet('progSel', null); }); // 오른쪽 상세 = 한 겹
  if (!sel && ui.progOff) { ui.progOff(); ui.progOff = null; }
  PAGE.querySelectorAll('[data-ptab]').forEach((b) => b.addEventListener('click', () => { ui.progTab = b.dataset.ptab; renderPrograms(); }));
  PAGE.querySelectorAll('[data-p]').forEach((r) => r.addEventListener('click', () => { ui.progSel = r.dataset.p; renderPrograms(); }));
  $('#p-new').onclick = () => { ui.progSel = 'new'; renderPrograms(); $('#pf-name').focus(); };
  if (sel) {
    $('#pf-close').onclick = () => { ui.progSel = null; renderPrograms(); };
    if ($('#pf-del')) $('#pf-del').onclick = () => {
      if (!confirm(`"${sel.name}" 항목을 삭제할까요?`)) return;
      S.programs.items = S.programs.items.filter((p) => p.id !== sel.id); ui.progSel = null; save('programs'); renderPrograms();
    };
    $('#pf').addEventListener('submit', (e) => {
      e.preventDefault();
      const v = { name: $('#pf-name').value.trim(), status: $('#pf-status').value, desc: $('#pf-desc').value.trim(), location: $('#pf-loc').value.trim(), memo: $('#pf-memo').value, updated: today() };
      if (sel.id === 'new') { const id = uid(); S.programs.items.push({ id, ...v }); ui.progSel = id; }
      else Object.assign(sel, v);
      save('programs'); renderPrograms(); toast('저장했습니다');
    });
  }
}

// ---------- 홈페이지 미리보기 (sw.js가 hp/를 팀 파일함 '_홈페이지 미리보기'에서 읽어 준다) ----------
function renderHomepage() {
  ui.hpView ||= viewGet('hpView', 'pc');
  PAGE.innerHTML = `<div class="page-head"><h1>홈페이지</h1><span class="hp-when" id="hp-when"></span>
      <div class="tools"><div class="seg hp-seg" role="tablist">${[['pc', 'PC'], ['m', '모바일']].map(([k, t]) => `<button type="button" role="tab" data-hpv="${k}" aria-selected="${ui.hpView === k}" class="${ui.hpView === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <a class="btn" href="hp/" target="_blank" rel="noopener">${ico('ext', 'sm')}새 창</a></div></div>
    <div class="card hp-card ${ui.hpView === 'm' ? 'm' : ''}">${navigator.serviceWorker?.controller ? '<iframe class="hp-frame" src="hp/" title="홈페이지 미리보기"></iframe>' : '<div class="empty">한 번 새로 고침한 뒤 다시 열어 주세요.</div>'}</div>`;
  PAGE.querySelectorAll('[data-hpv]').forEach((b) => b.addEventListener('click', () => { ui.hpView = b.dataset.hpv; viewSet('hpView', ui.hpView); renderHomepage(); }));
  // 처음 접속이라 서비스워커가 아직 이 화면을 맡기 전이면, 맡는 순간 다시 그린다
  if (!navigator.serviceWorker?.controller) navigator.serviceWorker?.addEventListener('controllerchange', () => { if (route() === 'homepage') renderHomepage(); }, { once: true });
  G.get(`/drives/${CFG.teamDrive}/root:/${encodeURIComponent('_홈페이지 미리보기')}/index.html?$select=lastModifiedDateTime,fileSystemInfo`).then((j) => {
    const d = new Date(j.fileSystemInfo?.lastModifiedDateTime || j.lastModifiedDateTime), el = $('#hp-when'); // 폴더 날짜는 안의 파일이 바뀌어도 그대로라 첫 쪽 파일의 빌드 시각을 쓴다
    if (el) el.textContent = `${d.getMonth() + 1}.${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())} 반영`;
  }).catch(() => {});
}

// ---------- 기록 ----------
// 기록 목록(검색 결과): 검색칸은 두고 목록만 다시 그린다(한 글자마다 화면 전체를 다시 그리면 편집기까지 다시 열렸다)
const noteListHtml = () => {
  const q = ui.noteQ.trim().toLowerCase();
  const list = S.notes.filter((n) => !q || n.name.toLowerCase().includes(q) || n.preview.toLowerCase().includes(q));
  return list.map((n) => `<li data-n="${esc(n.name)}" class="${n.name === ui.note ? 'on' : ''}"><div class="nm">${noteTagL(n.name)}${esc(noteTitle(n.name))}</div><span class="tm">${relTime(n.mtime)}</span></li>`).join('') || '<div class="empty">기록이 없습니다.</div>';
};
function noteListBind(ul) {
  ul.querySelectorAll('[data-n]').forEach((li) => li.addEventListener('click', async () => { await flushNote(); ui.note = li.dataset.n; ui.noteOpen = true; renderNotes(); }));
}
function renderNotes() {
  // 다른 곳에서 이름을 바꿨거나 지운 기록은 열지 않는다(옛 이름으로 새 파일이 생기지 않게)
  if (ui.note && !S.notes.some((n) => n.name === ui.note) && !(cur && cur.name === ui.note && (cur.dirty || cur.saving))) ui.note = null;
  if (!ui.note && S.notes.length && !isMobile()) ui.note = S.notes[0].name;
  const deals = ui.dealPick && typeof ppS !== 'undefined' ? ppS.items.filter((x) => ppOk(x) && ppStage(x) !== '드롭').sort((a, b) => a.name.localeCompare(b.name, 'ko')) : [];
  viewSet('note', ui.note); viewSet('noteQ', ui.noteQ); viewSet('noteOpen', !!ui.noteOpen);
  document.body.classList.toggle('note-open', isMobile() && !!ui.noteOpen);
  if (isMobile() && ui.noteOpen && !ui.noteOff) { // 폰에서 기록을 연 상태 = 한 겹
    ui.noteOff = pushLayer(async () => { ui.noteOff = null; await flushNote(); ui.noteOpen = false; renderNotes(); }, () => { ui.noteOff = null; ui.noteOpen = false; viewSet('noteOpen', false); flushNote(); });
  }
  PAGE.innerHTML = `
    <div class="page-head"><h1>업무일지·회의록</h1></div>
    <div class="card notes">
      <div class="notes-list">
        <div class="top">
          <div class="row"><button class="btn" data-new="daily">${ico('plus', 'sm')}업무일지</button><button class="btn" data-new="meeting">${ico('plus', 'sm')}회의록</button><button class="btn" data-new="memo">${ico('plus', 'sm')}메모</button><button class="btn${ui.dealPick ? ' on' : ''}" data-new="deal" aria-expanded="${!!ui.dealPick}"${ui.dealPick ? ' aria-controls="ndeal"' : ''}>${ico('plus', 'sm')}딜 노트</button></div>
          ${ui.dealPick ? `<select class="select" id="ndeal" aria-label="딜 선택"><option value="">딜 선택</option>${deals.map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select>` : ''}
          <input class="input" id="nq" placeholder="제목·내용 검색" value="${esc(ui.noteQ)}" aria-label="기록 검색" autocomplete="off">
        </div>
        <ul id="note-ul">${noteListHtml()}</ul>
      </div>
      <div class="editor" id="editor"><div class="empty" style="margin:auto">왼쪽에서 기록을 고르거나 새로 만드세요.</div></div>
    </div>`;
  const nq = $('#nq'), ul = $('#note-ul');
  const search = () => { ui.noteQ = nq.value; viewSet('noteQ', ui.noteQ); ul.innerHTML = noteListHtml(); noteListBind(ul); };
  nq.addEventListener('input', (e) => { if (!e.isComposing) search(); }); // 한글 조합 중에는 미루고 조합이 끝나면 한 번
  nq.addEventListener('compositionend', search);
  noteListBind(ul);
  PAGE.querySelectorAll('[data-new]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.new !== 'deal') { ui.dealPick = false; newNote(b.dataset.new); return; }
    if (!ui.dealPick && !(typeof ppS !== 'undefined' && ppS.items.some((x) => ppOk(x) && ppStage(x) !== '드롭'))) { toast('파이프라인에 딜이 없습니다'); return; }
    ui.dealPick = !ui.dealPick; renderNotes();
    const sel = $('#ndeal'); if (sel) { sel.focus(); try { sel.showPicker(); } catch { /* 지원 안 하면 눌러서 고른다 */ } }
  }));
  $('#ndeal')?.addEventListener('change', (e) => { if (e.target.value) { ui.dealPick = false; newDealNote(e.target.value); } });
  if (ui.note) openNote(ui.note);
}

/* 팀 회의록(2026-11-12): 새 회의록은 팀 파일함 '회의록' 폴더에 만들어 세 사람이 같이 보고 고친다. 이름 앞 '팀/'으로 내 기록과 구분.
   업무일지·메모와 옛 회의록은 그대로 내 OneDrive */
const isTeamNote = (name) => String(name || '').startsWith('팀/');
const isDealNote = (name) => String(name || '').startsWith('딜/'); // 딜 노트 = '딜/<딜 폴더>/<파일>'(graph.js listDealNotes)
const noteFile = (name) => String(name).slice(String(name).lastIndexOf('/') + 1);
const noteTitle = (name) => noteFile(name).replace(/\.(txt|md)$/i, '');
const noteTag = (name) => (isDealNote(name) ? '<span class="note-team deal">딜</span>' : isTeamNote(name) ? '<span class="note-team">팀</span>' : '');
const noteTagL = (name) => noteTag(name) || '<span class="note-team me">내</span>'; // 목록용: 내 업무일지도 표시를 달아 제목 시작선을 맞춤(12/06)
const noteRead = (name) => (name === TM_NAME ? Promise.resolve({ name, text: S.tm.main, version: S.tm.version }) : isDealNote(name) ? STORE.readDealNote(name) : isTeamNote(name) ? STORE.readTeamNote(name) : STORE.readNote(name));
const noteWrite = (name, text, version, lf) => (name === TM_NAME ? tmPut(text, S.tm.done, version).then((v) => { // 할 일 메모: 완료 묶음은 그대로 붙여 저장
  Object.assign(S.tm, { main: text, version: v, mtime: Date.now() / 1000, lines: tmLines(text) }); counts(); tcSync(); return v;
}) : isDealNote(name) ? STORE.writeDealNote(name, text, version, lf) : isTeamNote(name) ? STORE.writeTeamNote(name, text, version) : STORE.writeNote(name, text, version));
const noteDealOf = (name) => (isDealNote(name) && typeof ppS !== 'undefined' ? ppS.items.find((x) => ppOk(x) && x.folder && name.startsWith(`딜/${x.folder}/`)) : null);
let cur = null, noteTok = 0; // 열린 기록 { name, version, text, dirty, gen, saving, conflict }
const NOTE_CONFLICT = '다른 곳에서 수정됨 — 내용을 복사해 두고 다시 여세요';
// 충돌 중에 친 내용은 저장되지 않으니 이 브라우저에 남겨 두고, 새로 고침 뒤 그 기록을 다시 열면 충돌 상태 그대로 한 번 되살린다
const noteDraftKey = (name) => `noteDraft:${name}`;
const noteDraftSet = (c) => { try { localStorage.setItem(noteDraftKey(c.name), c.text); } catch { /* 못 남기면 그대로 */ } };
async function openNote(name) {
  const ed = $('#editor'), tok = ++noteTok;
  const tm = name === TM_NAME, known = tm ? S.tm : S.notes.find((x) => x.name === name);
  try {
    // 같은 기록을 다시 그릴 때(검색·새로 그리기)는 받아 둔 내용을 그대로 — 저장 안 된 글자가 사라지지 않게
    if (!(cur && cur.name === name && (cur.dirty || cur.saving || !known || known.version === cur.version))) {
      const n = await noteRead(name);
      if (tok !== noteTok) return; // 그사이 다른 기록을 눌렀다
      let draft = null; try { draft = localStorage.getItem(noteDraftKey(name)); localStorage.removeItem(noteDraftKey(name)); } catch { /* 없으면 그대로 */ }
      const keep = draft != null && draft !== n.text;
      cur = { name, version: n.version, text: keep ? draft : n.text, dirty: keep, gen: 0, saving: null, conflict: keep, lf: !!n.lf };
    }
    if (!ed.isConnected) return;
    ed.innerHTML = tm ? `<div class="bar"><span class="st" id="nst">${cur.conflict ? NOTE_CONFLICT : cur.dirty ? '입력 중…' : '저장됨'}</span><button class="btn sm primary" type="button" id="note-save">저장</button></div><div class="tm-wrap"><div class="tm-bd" aria-hidden="true"></div><textarea id="nta" spellcheck="false" aria-label="할 일" placeholder="[ ] 할 일 12/15"></textarea></div>`
      : `<div class="bar"><button class="iconbtn m-only" type="button" id="note-back" aria-label="목록" style="width:44px;height:44px">${ico('left')}</button>${noteTag(cur.name)}<button class="nm nm-btn" type="button" id="note-nm" title="제목 고치기">${esc(noteTitle(cur.name))}</button>${(() => { const d = noteDealOf(cur.name); return d ? `<a class="note-deal" href="#deals/pipeline" data-pp-dn="${esc(d.id)}">${esc(d.name)}</a>` : ''; })()}<span class="st" id="nst">${cur.conflict ? NOTE_CONFLICT : cur.dirty ? '입력 중…' : '저장됨'}</span><button class="btn sm primary" type="button" id="note-save">저장</button></div><textarea id="nta" spellcheck="false" aria-label="본문"></textarea>`;
    if (!tm) ed.querySelector('#note-nm').onclick = () => noteRenameStart(cur);
    if (!tm) ed.querySelector('#note-back').onclick = async () => { ui.noteOff?.(); ui.noteOff = null; await flushNote(); ui.noteOpen = false; renderNotes(); };
    const ta = ed.querySelector('#nta'), c = cur; ta.value = c.text;
    // 자동 저장(0.8초)과 별개로 손으로 저장: 버튼·Ctrl+S
    const saveNow = async () => {
      if (c.conflict) { toast(NOTE_CONFLICT); return; }
      c.text = ta.value; await flushNote();
      if (!c.dirty && !c.conflict) { const d = new Date(), st = cur === c && $('#nst'); if (st) st.textContent = `저장됨 ${pad(d.getHours())}:${pad(d.getMinutes())}`; toast('저장했습니다'); }
    };
    ed.querySelector('#note-save').onclick = saveNow;
    ta.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveNow(); return; }
      if (e.isComposing || e.keyCode === 229 || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Tab') { e.preventDefault(); noteIndent(ta, e.shiftKey); }
      else if (e.key === 'Enter' && !e.shiftKey && !(tm && tmEnter(ta, e))) noteEnter(ta, e);
    });
    ta.addEventListener('input', () => {
      c.text = ta.value; c.dirty = true; c.gen++;
      const st = $('#nst'); if (st && !c.conflict) st.textContent = '입력 중…';
      clearTimeout(noteTimer); if (!c.conflict) noteTimer = setTimeout(flushNote, 800); else noteDraftSet(c);
    });
    if (tm) { tmDeco(ta); tmJumpTo(ta); } else noteViewOn(ed, ta, c);
  } catch (e) { if (tok === noteTok) ed.innerHTML = `<div class="empty" style="margin:auto">${esc(errShow(e.message))}</div>`; }
}

// 제목(#), 굵은 글자(**), 표가 든 기록은 읽기 모양으로 먼저 보이고 '고치기'를 눌러야 원문이 나온다(2027-01-01). 기호가 없는 업무일지와 새 기록은 바로 쓰는 칸. openNote가 부름
const noteHasMd = (t) => /^#{1,6}\s|\*\*[^*\n]+\*\*|^\|.+\|\s*$/m.test(t);
function noteViewOn(ed, ta, c) {
  if (!noteHasMd(c.text)) return;
  const sv = ed.querySelector('#note-save'), bt = document.createElement('button'), v = document.createElement('div');
  bt.type = 'button'; bt.className = 'btn sm'; bt.id = 'note-mode'; sv.before(bt);
  v.className = 'note-md'; v.tabIndex = 0; ta.before(v);
  const show = (view) => {
    ui.noteRaw = view ? null : c.name; if (view) v.innerHTML = noteMdHtml(c.text);
    v.hidden = !view; ta.hidden = view; sv.hidden = view; bt.textContent = view ? '고치기' : '보기';
  };
  bt.onclick = () => { const view = ta.hidden; show(!view); if (view) { ta.focus({ preventScroll: true }); ta.setSelectionRange(0, 0); ta.scrollTop = 0; } };
  show(!(c.dirty || c.conflict || ui.noteRaw === c.name));
}
// 마크다운 글 → 읽기 모양(제목, 목록과 들여쓰기, 번호, 표, 굵은 글자, 코드, 링크, 구분선). 글자는 모두 esc를 거치고 링크는 http만
function noteMdHtml(text) {
  const inl = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  const cells = (l) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((x) => x.replace(/\\\|/g, '|').trim());
  const ls = text.split(/\r?\n/), out = [];
  for (let i = 0; i < ls.length; i++) {
    const l = ls[i]; let m;
    if (!l.trim()) continue;
    if (/^\s*\|.+\|\s*$/.test(l) && /^\s*\|[\s:|-]+\|\s*$/.test(ls[i + 1] || '')) {
      const hd = cells(l), rows = []; i += 2;
      while (i < ls.length && /^\s*\|.+\|\s*$/.test(ls[i])) rows.push(cells(ls[i++]));
      i--; out.push(`<div class="nm-tw"><table><thead><tr>${hd.map((x) => `<th>${inl(x)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${hd.map((_, k) => `<td>${inl(r[k] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
    } else if ((m = /^(#{1,6})\s+(.*?)\s*#*$/.exec(l))) out.push(`<h${Math.min(m[1].length + 1, 5)}>${inl(m[2])}</h${Math.min(m[1].length + 1, 5)}>`);
    else if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(l)) out.push('<hr>');
    else if ((m = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(l))) out.push(`<div class="nm-li" style="--d:${Math.min(4, Math.floor(m[1].replace(/\t/g, '  ').length / 2))}"><span>${/\d/.test(m[2]) ? esc(m[2]) : '•'}</span><span>${inl(m[3])}</span></div>`);
    else if ((m = /^\s*>\s?(.*)$/.exec(l))) out.push(`<p class="nm-q">${inl(m[1])}</p>`);
    else out.push(`<p>${inl(l.trim())}</p>`);
  }
  return out.join('');
}

// 업무일지 들여쓰기: Tab=고른 줄(없으면 지금 줄)을 한 단계 안으로, Shift+Tab=한 단계 밖으로.
// 고친 부분만 insertText로 바꿔 Ctrl+Z가 되고 input 이벤트로 자동 저장도 그대로 돈다.
function noteReplace(ta, from, to, text, selStart, selEnd) {
  ta.focus(); ta.setSelectionRange(from, to);
  if (!document.execCommand('insertText', false, text)) { ta.setRangeText(text, from, to); ta.dispatchEvent(new Event('input')); }
  ta.setSelectionRange(selStart, selEnd);
}
function noteIndent(ta, out) {
  const v = ta.value, s = ta.selectionStart, e0 = ta.selectionEnd;
  const e = e0 > s && v[e0 - 1] === '\n' ? e0 - 1 : e0; // 다음 줄 맨 앞까지 고른 경우 그 줄은 빼기
  const a = v.lastIndexOf('\n', s - 1) + 1, z = v.indexOf('\n', e) < 0 ? v.length : v.indexOf('\n', e);
  const lines = v.slice(a, z).split('\n');
  const cut = (l) => (l[0] === '\t' ? 1 : (l.match(/^ {1,4}/) || [''])[0].length);
  const next = lines.map((l) => (out ? l.slice(cut(l)) : '\t' + l));
  if (out && next.every((l, i) => l === lines[i])) return;
  const d0 = out ? -Math.min(cut(lines[0]), s - a) : 1, dAll = next.join('\n').length - (z - a);
  noteReplace(ta, a, z, next.join('\n'), Math.max(a, s + d0), Math.max(a, e0 + dAll));
}
function noteEnter(ta, e) {
  const v = ta.value, s = ta.selectionStart, a = v.lastIndexOf('\n', s - 1) + 1;
  const ind = v.slice(a, s).match(/^[\t ]*/)[0];
  if (!ind) return; // 들여쓰지 않은 줄은 원래대로
  e.preventDefault();
  const p = s + 1 + ind.length;
  noteReplace(ta, s, ta.selectionEnd, '\n' + ind, p, p);
}

/* 제목 고치기(2026-11-19 사용자 요청): 편집기 머리 제목을 누르면 그 자리에서 고치고, Enter·다른 곳 누르기로 파일 이름까지 바꾼다(Esc 취소).
   확장자와 저장 위치(내 OneDrive·팀 회의록·딜 폴더)는 그대로. 쓰던 글을 먼저 저장하고, 그 eTag일 때만 바꾼다(graph.js renameNote) */
function noteRenameStart(c) {
  const btn = $('#note-nm'); if (!btn || cur !== c) return;
  if (c.conflict) { toast(NOTE_CONFLICT); return; }
  const inp = document.createElement('input');
  inp.className = 'input nm-in'; inp.value = noteTitle(c.name); inp.maxLength = 120; inp.setAttribute('aria-label', '제목');
  btn.replaceWith(inp); inp.focus(); inp.select();
  let done = false;
  const end = async (ok) => {
    if (done) return; done = true;
    const t = inp.value.replace(/[\\/:*?"<>|#%]/g, ' ').replace(/\s+/g, ' ').trim();
    if (ok && t && t !== noteTitle(c.name)) await noteRename(c, t);
    if (cur === c && inp.isConnected) renderNotes();
  };
  inp.addEventListener('keydown', (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter') { e.preventDefault(); end(true); } else if (e.key === 'Escape') { e.preventDefault(); end(false); }
  });
  inp.addEventListener('blur', () => end(true));
}
async function noteRename(c, title) {
  await flushNote();
  if (c.conflict || c.dirty) { toast(c.conflict ? NOTE_CONFLICT : '저장하지 못해 제목을 바꾸지 않았습니다'); return; }
  const old = c.name, ext = (old.match(/\.(txt|md)$/i) || ['.txt'])[0];
  const file = title + ext, name = old.slice(0, old.lastIndexOf('/') + 1) + file;
  if (S.notes.some((n) => n.name === name)) { toast('같은 이름의 기록이 이미 있습니다'); return; }
  try {
    const ver = await STORE.renameNote(old, file, c.version);
    c.name = name; c.version = ver;
    const n = S.notes.find((x) => x.name === old); if (n) { n.name = name; n.version = ver; }
    if (ui.note === old) ui.note = name;
    const li = [...PAGE.querySelectorAll('[data-n]')].find((el) => el.dataset.n === old);
    if (li) { li.dataset.n = name; li.querySelector('.nm').innerHTML = noteTagL(name) + esc(noteTitle(name)); }
    toast('제목을 바꿨습니다');
  } catch (e) { toast(e.message); }
}

async function flushNote() {
  clearTimeout(noteTimer);
  const c = cur; if (!c) return;
  if (c.saving) await c.saving; // 앞 저장이 끝난 뒤 최신 버전으로
  if (!c.dirty || c.conflict) return;
  const gen = c.gen, text = c.text;
  c.saving = (async () => {
    try {
      c.version = await noteWrite(c.name, text, c.version, c.lf);
      if (c.gen === gen) c.dirty = false; // 저장하는 사이에 친 글자가 있으면 한 번 더
      const st = cur === c && $('#nst'); if (st && !c.dirty) { const d = new Date(); st.textContent = `저장됨 ${pad(d.getHours())}:${pad(d.getMinutes())}`; }
      const n = S.notes.find((x) => x.name === c.name); if (n) { n.mtime = Date.now() / 1000; n.preview = text.slice(0, 400); n.version = c.version; }
    } catch (e) {
      toast(e.message);
      if (e.status === 409) { c.conflict = true; noteDraftSet(c); const st = cur === c && $('#nst'); if (st) st.textContent = NOTE_CONFLICT; }
    }
  })();
  try { await c.saving; } finally { c.saving = null; }
  if (c.dirty && !c.conflict) return flushNote();
}

async function newNote(kind) {
  await flushNote();
  const d = new Date(), y = String(d.getFullYear()).slice(2), m = pad(d.getMonth() + 1), dd = pad(d.getDate()), w = WD[d.getDay()];
  const full = `${d.getFullYear()}.${m}.${dd}(${w})`;
  let name, text;
  if (kind === 'daily') { name = `업무 일지_${y}.${m}.${dd}.txt`; text = `업무 일지\n${full}${G.isOwner ? ` Day-${workDay(today())}` : ''}\n\n1. `; }
  else if (kind === 'meeting') { name = `팀/회의록_${y}.${m}.${dd}(${w}).txt`; text = `회의록\n${full}\n참석: \n안건: \n\n1. `; } // 팀 파일함
  else { name = `메모_${y}.${m}.${dd}_${pad(d.getHours())}${pad(d.getMinutes())}.txt`; text = ''; }
  const base = name.replace(/\.txt$/, '');
  let i = 2;
  if (S.notes.some((n) => n.name === name)) {
    if (kind === 'daily') { ui.note = name; ui.noteOpen = true; toast('오늘 업무일지가 이미 있어 그 파일을 엽니다'); return renderNotes(); }
    while (S.notes.some((n) => n.name === `${base}_${i}.txt`)) i++; name = `${base}_${i++}.txt`;
  }
  try {
    for (;;) {
      try { await noteWrite(name, text, null); break; } catch (e) {
        if (e.status !== 409) throw e;
        if (kind === 'daily') { toast('오늘 업무일지가 이미 있어 그 파일을 엽니다'); break; } // 다른 기기에서 오늘 업무일지를 먼저 만들었다 → 그 파일을 연다
        if (i > 9) throw e; // 같은 이름을 다른 사람·기기가 먼저 만들었다 → 다음 번호로
        name = `${base}_${i++}.txt`;
      }
    }
    await load(); ui.note = name; ui.noteQ = ''; ui.noteOpen = true; renderNotes();
    setTimeout(() => { const ta = $('#nta'); if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } }, 200);
  } catch (e) { toast(e.message); }
}

/* 딜 노트(2026-11-19 사용자 요청): 파이프라인 딜을 골라 그 딜 폴더의 02. 작성자료에 'YYMMDD_회사명_노트.txt'(딜 폴더 표준 이름).
   폴더가 아직 없는 딜은 경로로 올려 폴더까지 만들고 pipeline.json folder를 채운다(pipeline.js ppMkdir와 같은 방식). 파이프라인 딜 노트 탭에서도 부른다 */
async function newDealNote(id) {
  await flushNote();
  const x = typeof ppFind === 'function' ? ppFind(id) : null; if (!x) { toast('딜을 찾을 수 없습니다'); return; }
  const dir = x.folder || ppDealDir(x), co = ppDealCo(dir, x.kind);
  const d = new Date(), m = pad(d.getMonth() + 1), dd = pad(d.getDate());
  const base = `딜/${dir}/${String(d.getFullYear()).slice(2)}${m}${dd}_${co}_노트`, text = `${co} 노트\n${d.getFullYear()}.${m}.${dd}(${WD[d.getDay()]})\n\n1. `;
  let name = `${base}.txt`, i = 2;
  while (S.notes.some((n) => n.name === name)) name = `${base}_${i++}.txt`;
  try {
    for (;;) {
      try { await noteWrite(name, text, null); break; } catch (e) { if (e.status !== 409 || i > 9) throw e; name = `${base}_${i++}.txt`; } // 같은 이름을 다른 분이 먼저 만들었다
    }
    if (!x.folder) ppSet(x.id, { folder: dir });
    await load();
    if (!S.notes.some((n) => n.name === name)) S.notes.unshift({ name, id: '', version: '', mtime: Date.now() / 1000, preview: text, team: true, deal: dir }); // 목록을 아직 못 읽었어도 바로 연다
    ui.note = name; ui.noteQ = ''; ui.noteOpen = true; ui.dealPick = false;
    if (route() === 'notes') renderNotes(); else location.hash = '#notes';
    setTimeout(() => { const ta = $('#nta'); if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } }, 300);
  } catch (e) { toast(e.message); }
}

// ---------- 시작 ----------
function tick() {
  const d = new Date();
  $('#clock').textContent = `${d.getMonth() + 1}월 ${d.getDate()}일 (${WD[d.getDay()]}) ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const lt = $('#live-time'); if (lt) lt.textContent = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
tick(); setInterval(tick, 1000);
// 폰의 떠 있는 단추(.fab, .mail-fab): 목록을 내리는 동안 숨고 올리거나 맨 위면 다시 나온다(목록 오른쪽 값을 가리지 않게)
{ const at = new WeakMap(); document.addEventListener('scroll', (e) => {
  const t = e.target; if (!isMobile() || !(t instanceof Element) || t.scrollHeight <= t.clientHeight + 8) return;
  const y = t.scrollTop, o = at.get(t) ?? 0; if (Math.abs(y - o) < 8 && y > 8) return;
  at.set(t, y); document.body.classList.toggle('fab-off', y > o && y > 8);
}, { capture: true, passive: true }); addEventListener('hashchange', () => document.body.classList.remove('fab-off')); }
/* 새로 고침·창 닫기 전에: 저장 안 된 업무일지(입력 대기·저장 중·충돌)나 고친 채 저장 안 한 입력 폼이 있으면 묻는다 */
const FORMS = '#evf, #pf, #cf, .ac-form, .af-form'; // 뒤 둘은 사후관리 입력 창(ac.js, ac_fin.js)
const formDirty = () => [...document.querySelectorAll(FORMS)].some((f) => [...f.elements].some((x) => {
  if (x.disabled) return false;
  if (x.type === 'checkbox' || x.type === 'radio') return x.checked !== x.defaultChecked;
  if (x.tagName === 'SELECT') return x.value !== ([...x.options].find((o) => o.defaultSelected) || x.options[0])?.value;
  return 'defaultValue' in x && x.value !== x.defaultValue; // 처음 그린 값과 다르면 고친 것
}));
window.addEventListener('beforeunload', (e) => {
  if (cur && cur.dirty) flushNote();
  if ((cur && (cur.dirty || cur.saving)) || formDirty()) { e.preventDefault(); e.returnValue = ''; }
});
async function refresh() { // 다른 기기·Claude Code가 바꾼 내용 반영 (편집 중이 아닐 때만)
  const r = route();
  if (!S || document.hidden || saving() || (['home', 'calendar'].includes(r) && ui.calEdit) || ui.mail?.compose || (r === 'programs' && ui.progSel) || (cur && (cur.dirty || cur.saving)) || document.activeElement?.matches('input,textarea,select')) return;
  const sig = () => JSON.stringify([S.tm.version, S.programs.version, S.milestones.version, S.briefing.mtime, S.notes.map((n) => n.version)]);
  const before = sig();
  refresh.at = Date.now();
  try { await load(); } catch { return; }
  if (before !== sig() && ['home', 'todos', 'calendar', 'programs', 'notes'].includes(route())) render(); // 기록: 팀 회의록을 다른 사람이 고쳤으면 목록·열린 글을 새로(입력 중이면 위에서 건너뜀)
}
setInterval(refresh, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { CALC = {}; refresh(); } });
// PC는 창을 옮겨 다녀도 visibilitychange가 안 온다: 창으로 돌아올 때도(20초에 한 번까지) 할 일 메모·팀 회의록 다시 읽기
window.addEventListener('focus', () => { if (Date.now() - (refresh.at || 0) > 20000) refresh(); });

function loginScreen(msg) {
  document.body.classList.add('signed-out');
  $('#login').innerHTML = `<div class="login-box">
    <div class="brand-mark">UNIVERSE WORKS</div>
    <p class="muted">${msg ? esc(msg) : '유니버스인베스트먼트 회사 계정'}</p>
    <button class="btn primary" id="login-go" style="width:100%;height:44px">회사 계정으로 로그인</button>
    ${G.wrongAccount ? '<button class="btn ghost" id="login-out" style="width:100%;margin-top:8px">다른 계정 로그아웃</button>' : ''}
  </div>`;
  // 로그인 창으로 못 넘어가면(브라우저 저장소 막힘·MSAL 오류 등) 조용히 멈추지 않고 이유를 보여 준다
  $('#login-go').onclick = () => G.login().catch((e) => loginScreen(`로그인 화면을 열지 못했습니다: ${e.errorCode || e.message || e}`));
  if ($('#login-out')) $('#login-out').onclick = () => G.logout();
}

$('#me')?.addEventListener('click', () => { if (S) accountMenu(); });
async function start() {
  try {
    if (!(await G.init())) {
      // 받은 링크(#files/… 등)로 들어왔는데 로그인이 필요하면, 로그인 뒤 그 화면으로 돌아오게 기억해 둔다
      if (location.hash.length > 1 && !authHash(location.hash)) try { sessionStorage.setItem('worksNext', location.hash); } catch { /* 못 기억하면 대시보드로 */ }
      return loginScreen(G.wrongAccount ? `${G.wrongAccount} 계정으로는 열 수 없습니다` : '');
    }
    try { const nx = sessionStorage.getItem('worksNext'); if (nx) { sessionStorage.removeItem('worksNext'); if (!location.hash || location.hash === '#home') history.replaceState(null, '', nx); } } catch { /* 없으면 그대로 */ }
    if (!history.state?.seq) history.replaceState(hStamp(0), ''); // 로그인 처리 중 MSAL이 기록을 바꿨으면 다시 번호
    hRoute = route();
    document.body.classList.remove('signed-out');
    if (typeof evLink !== 'undefined') evLink = '#deals/events'; // 홈 행사 카드 → 딜소싱 > 행사
    PAGE.innerHTML = '<div class="empty">불러오는 중…</div>';
    await load();
    render();
    setTimeout(() => { if (typeof gdOpen === 'function') gdOpen(); }, 900); // 처음 들어온 사람에게 한 번 사용 안내
  } catch (e) {
    PAGE.innerHTML = `<div class="empty">${esc(errShow(e.message))}</div>`;
  }
}
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
  // 앱을 다시 열 때마다 새 버전 확인. 새 서비스워커가 자리 잡아도 바로 새로 고치지 않고(사용자 11/14: 일하는 중에 갑자기 새로 고쳐지면 곤란)
  // 다음에 다른 메뉴로 옮길 때나 웍스 창을 떠날 때, 작성 중인 내용이 없으면 한 번 새로 고침(updReload). 보던 자리는 F5 유지(viewGet)로 돌아온다
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) updReload();
    else navigator.serviceWorker.getRegistration().then((r) => r && r.update()).catch(() => {});
  });
  const hadController = !!navigator.serviceWorker.controller; // 첫 설치 때는 새로 고치지 않음
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) { updPending = true; if (document.hidden) updReload(); } });
}
var updPending = false, updDone = false;
function updReload() {
  if (!updPending || updDone || (cur && cur.dirty) || ui.mail?.compose || formDirty() || document.querySelector('.ac-form, .af-form, .af-imp') || window.flUploading > 0 || (typeof rdS !== 'undefined' && rdS.dirty.size) || (typeof ppS !== 'undefined' && ppS.dirty.size) || (typeof ipoState !== 'undefined' && ipoState.dirty.size) || (typeof peS !== 'undefined' && peS.dirty.size) || (typeof ppT !== 'undefined' && ppT.edit?.dirty) || saving() || (document.activeElement?.matches('input,textarea') && document.activeElement.value)) return false;
  updDone = true; location.reload(); return true;
}
// mail.js·events.js 등 뒤에 붙는 스크립트까지 다 읽힌 다음 시작 (그 전에 그리면 renderMail 등이 아직 없다)
// 스크립트는 defer로 한꺼번에 받는다(2026-11-26: 하나씩 차례로 받느라 배포 뒤 첫 화면이 8초). defer 스크립트가 다 실행된 뒤 DOMContentLoaded가 온다
if (document.readyState === 'complete') start(); else document.addEventListener('DOMContentLoaded', start);
