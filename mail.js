/* SPACE WORKS — 메일 (받은편지함·읽기·쓰기·답장·전달·보내기)
   본문 HTML은 메인 화면에 넣지 않고 스크립트가 막힌 iframe(sandbox, CSP) 안에서만 보여 준다.
   보내기는 항상 확인창을 거친다. */
const MAIL_FOLDERS = [
  { id: 'inbox', name: '받은편지함', icon: 'inbox' },
  { id: 'sentitems', name: '보낸편지함', icon: 'send' },
  { id: 'drafts', name: '임시보관함', icon: 'file' },
  { id: 'junkemail', name: '스팸메일함', icon: 'alert' },
  { id: 'deleteditems', name: '지운편지함', icon: 'trash' },
];
// contact@ 공유 사서함(세 사람 모두 FullAccess·SendAs, 2026-11-12). 폴더 키는 'contact:inbox'처럼 앞에 contact: 를 붙인다. 열 수 없으면 이 묶음은 숨긴다
const MAIL_SHARED = 'contact@universeinvest.co.kr';
const MAIL_SHARED_FOLDERS = [
  { id: 'contact:inbox', name: '받은편지함', icon: 'inbox' },
  { id: 'contact:sentitems', name: '보낸편지함', icon: 'send' },
  { id: 'contact:drafts', name: '임시보관함', icon: 'file' },
  { id: 'contact:junkemail', name: '스팸메일함', icon: 'alert' },
];
const MAIL_LIST_SEL = 'id,subject,from,toRecipients,receivedDateTime,sentDateTime,lastModifiedDateTime,bodyPreview,isRead,hasAttachments,isDraft,flag,parentFolderId';
/* 예약 메일(2026-11-25 사용자 "임시보관함 말고 보낸편지함에 예약 표시, 취소는 맨 오른쪽"). /send 한 예약 메일은 예약 시각까지 임시보관함에
   isDraft 그대로 남고 제출 잠금(PR_SUBMIT_FLAGS 0x0E14 = 1)과 예약 시각(0x3FEF)을 단다. 잠긴 동안 이동·속성 변경은 막히고(500, 403) 삭제만 된다.
   그래서 취소는 복사(잠금 없는 보통 초안)를 지운편지함에 만들고 원본을 지운다(사용자 같은 날 "취소된 건 지운편지함으로"). 자세한 시험 결과는 웍스 기능 점검 노트 「예약 발송」 */
const MAIL_SCHED_EXP = "singleValueExtendedProperties($filter=id eq 'Integer 0x0E14' or id eq 'SystemTime 0x3FEF')";
const MAIL_SCHED_FLT = "singleValueExtendedProperties/any(ep: ep/id eq 'Integer 0x0E14' and cast(ep/value, Edm.Int32) eq 1)";
// 예약을 풀 때 덮는 시각(바로 보내기, 취소, 쓰기 창에서 예약 끄기). 보내는 몇 초 동안 잠긴 채 임시보관함에 남아도 이 값이면 예약으로 보지 않는다
// (2026-11-26: 바로 보내기 복사본이 '지금-1분'을 달고 있어 보낸 뒤에도 예약 줄로 남았음)
const MAIL_SCHED_OFF = '2000-01-01T00:00:00Z';
function mailSchedAt(x) { // 예약 메일이면 예약 시각(ms), 아니면 0
  if (!x?.isDraft) return 0;
  const ps = x.singleValueExtendedProperties || [], v = (tag) => ps.find((p) => parseInt(String(p.id).split(' ').pop(), 16) === tag)?.value; // Graph는 id를 'Integer 0xe14'처럼 줄여 돌려준다
  const at = Date.parse(v(0x3FEF) || '');
  return Number(v(0x0E14)) === 1 && Number.isFinite(at) && at > Date.parse(MAIL_SCHED_OFF) + 864e5 ? at : 0;
}
const MAIL_CID_MAX = 10 * 1024 * 1024; // 본문 cid: 그림으로 꺼내 보여 줄 첨부 크기 상한
const MAIL_MAX_ATTACH = 3 * 1024 * 1024; // 이 크기까지는 한 번에 올리고, 넘으면 업로드 세션으로 조각내 올린다
const MAIL_MAX_BIG = 150 * 1024 * 1024; // 업로드 세션 한도
const MAIL_CHUNK = 10 * 320 * 1024; // 업로드 세션 조각은 320KiB 배수
const MAIL_FILTERS = [{ k: 'all', label: '모든 메일' }, { k: 'unread', label: '안 읽은 메일' }, { k: 'att', label: '첨부 있는 메일' }];
const mailBoxOf = (f) => (String(f || '').startsWith('contact:') ? 'contact' : 'me');
const mailFid = (f) => String(f || '').replace(/^contact:/, ''); // Graph 폴더 id(기본 폴더는 inbox 같은 이름)
const mailRoot = (box) => (box === 'contact' ? `/users/${MAIL_SHARED}` : '/me');
const mailMsgP = (id, box) => `${mailRoot(box)}/messages/${encodeURIComponent(id)}`;
const mailBoxX = (x) => x?._box || mailBoxOf(ui.mail.folder); // 메일이 든 사서함(목록·읽기에서 붙여 둔 값)

// 보고 있던 메일함은 새로 고침(F5) 뒤에도 그대로(2026-11-10 사용자: 임시보관함에서 새로 고침하면 받은편지함으로 돌아감). 창마다 따로라 sessionStorage
// 내가 만든 폴더(Graph id)·contact@ 폴더도 받는다. 없어진 폴더면 mailFolderCheck가 받은편지함으로 돌린다
function mailFolderSaved() { try { const f = sessionStorage.getItem('mailFolder') || ''; return f || 'inbox'; } catch { return 'inbox'; } }
function mailFolderSet(m, f) { m.folder = f; try { sessionStorage.setItem('mailFolder', f); } catch { /* 기억 못 해도 된다 */ } }
const mailState = () => {
  // 검색어·보기·읽던 메일도 F5 뒤 그대로(2026-11-10 사용자). 읽던 메일은 renderMail이 목록을 받은 뒤 다시 연다
  const sel0 = ui.mail ? null : viewGet('mail.sel', null);
  const m = (ui.mail = ui.mail || { folder: mailFolderSaved(), q: viewGet('mail.q', ''), list: [], next: null, sel: sel0, msg: null, atts: [], counts: {}, compose: null, view: sel0 ? 'read' : 'list', remote: false, loading: false });
  m.checked = m.checked || new Set(); // 목록에서 체크한 메일 (일괄 읽음·삭제)
  m.filter = m.filter || viewGet('mail.filter', 'all');
  if (m.qAll == null) m.qAll = viewGet('mail.qAll', true); // 검색 범위: 전체 메일함(기본) / 이 폴더
  if (m.qf == null) { m.qf = viewGet('mail.qf', 'all'); m.qk = viewGet('mail.qk', ''); m.adv = viewGet('mail.adv', {}) || {}; } // 검색 칸(전체, 보낸 사람 등)과 보낼 KQL
  m.fids = m.fids || {}; // 폴더 키 → 실제 Graph id (전체 검색 결과의 폴더 이름 찾기)
  if (m.page == null) m.page = Number(viewGet('mail.page', 1)) || 1; // 보던 페이지(F5 뒤 그대로)
  return m;
};

/* ---------- 추적 이미지 거르기 ----------
   답장·전달 원문과 초안에 남은 수신 확인 이미지(1×1)를 지우고 보낸다(2026-11-18 사용자: 우리 옛 track 이미지가 상대 답장 인용을 타고 다시 실려 스팸함으로 감).
   웍스 수신 확인 기능은 11/18 제거. 남의 회사 것도 같이: 가로·세로가 1px 이하인 외부 이미지, 숨긴 외부 이미지, 알려진 수신 확인 주소.
   own = 우리 옛 track 이미지만(읽기 화면: 서버 함수를 내려 깨진 그림으로 보이지 않게. 받은 메일의 다른 이미지는 그대로) */
const MAIL_PIXEL_OWN = /\.supabase\.co\/functions\/v1(?:\/[\w-]+)?\/track\b/i;
const MAIL_PIXEL_URL = /\.supabase\.co\/functions\/v1(?:\/[\w-]+)?\/track\b|read_?receipt|readcheck|mailread|\/track(?:ing)?\/open|\/open\.(?:gif|png)\b|\/beacon\b|pixel\.(?:gif|png)\b/i;
function mailPixelStrip(html, own = false) {
  if (!html || !/<img\b/i.test(html) || (own && !MAIL_PIXEL_OWN.test(html))) return html;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const dim = (im, k) => { const v = im.getAttribute(k) ?? (im.style[k] || null); if (v == null || v === '') return null; const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
  let n = 0;
  doc.querySelectorAll('img').forEach((im) => {
    const src = (im.getAttribute('src') || '').trim();
    if (!/^(https?:)?\/\//i.test(src)) return; // cid:·data: 이미지(서명 로고 등)는 둔다
    const w = dim(im, 'width'), h = dim(im, 'height'), st = (im.getAttribute('style') || '').toLowerCase();
    const tiny = (w != null && w <= 1 && (h == null || h <= 1)) || (h != null && h <= 1 && w == null);
    const hidden = /display\s*:\s*none|visibility\s*:\s*hidden/.test(st);
    if (own ? MAIL_PIXEL_OWN.test(src) : tiny || hidden || MAIL_PIXEL_URL.test(src)) { im.remove(); n += 1; }
  });
  return n ? `<!DOCTYPE html>${doc.documentElement.outerHTML}` : html;
}

/* ---------- 장애 대비: 폴더 첫 페이지 목록을 이 기기에 저장해 두고, 서버가 안 될 때 읽기 전용으로 보여 준다 ----------
   키는 로그인 주소(G.account.username): 장애 때는 /me(S.me.mail)도 못 받을 수 있어 늘 있는 값으로 */
const mailCacheKey = (f) => { const u = (typeof G !== 'undefined' && G.account?.username || '').toLowerCase(); return u ? `mailList:${u}:${f}` : null; };
function mailCacheSave(f, list) {
  const k = mailCacheKey(f); if (!k) return;
  const who = (r) => (r?.emailAddress ? { emailAddress: { name: r.emailAddress.name || '', address: r.emailAddress.address || '' } } : null);
  const items = list.slice(0, 50).map((x) => ({
    id: x.id, subject: x.subject || '', from: who(x.from), toRecipients: (x.toRecipients || []).slice(0, 3).map(who),
    receivedDateTime: x.receivedDateTime, sentDateTime: x.sentDateTime, lastModifiedDateTime: x.lastModifiedDateTime,
    isRead: !!x.isRead, hasAttachments: !!x.hasAttachments, isDraft: !!x.isDraft, flag: x.flag ? { flagStatus: x.flag.flagStatus } : null, bodyPreview: String(x.bodyPreview || '').replace(/\s+/g, ' ').slice(0, 120),
  }));
  try { localStorage.setItem(k, JSON.stringify({ at: Date.now(), items })); } catch { /* 용량이 차면 건너뛴다 */ }
}
function mailCacheGet(f) {
  const k = mailCacheKey(f); if (!k) return null;
  try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && Array.isArray(v.items) ? v : null; } catch { return null; }
}
// 읽음, 삭제, 옮기기, 별 표시 뒤의 목록도 저장해 둔다. 다음에 메일을 열 때 지운 메일이 잠깐 보이지 않게
function mailCacheKeep() {
  const m = ui.mail;
  if (m && (m.page || 1) === 1 && !m.q && m.filter === 'all' && !m.offline && !m.loading && m.list.length) mailCacheSave(m.folder, m.list.filter((x) => !x._sched));
}
const mailIsDown = (e) => e?.status == null || e.status === 0 || e.status >= 500; // 네트워크 오류·응답 없음·5xx (401 로그인 만료는 아님)
function mailDrawOff() {
  const el = $('#mail-off'), m = ui.mail; if (!el) return;
  el.hidden = !m.offline;
  if (!m.offline) { el.innerHTML = ''; return; }
  const d = new Date(m.offline.at);
  el.innerHTML = `<b>메일 서버 연결 안 됨</b><span>${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())} 기준 목록</span><button class="btn sm" type="button" data-retry>다시 시도</button>`;
  el.querySelector('[data-retry]').addEventListener('click', mailRetry);
}
async function mailRetry() {
  const m = ui.mail;
  mailLoadCounts();
  await mailLoadList();
  if (route() !== 'mail' || m.offline || m.view !== 'read' || !m.sel || m.compose) return;
  if (m.list.some((x) => x.id === m.sel)) mailOpen(m.sel); else { m.sel = null; mailBackToList(); mailDrawPane(); }
}
/* 저장해 둔 목록의 메일을 눌렀을 때: 제목·보낸 사람·날짜만, 본문 자리에 안내 */
function mailDrawOffPane(x) {
  const pane = $('#mail-pane'); if (!pane) return;
  const toSide = ['sentitems', 'drafts'].includes(mailFid(ui.mail.folder));
  const iso = toSide ? x.sentDateTime || x.lastModifiedDateTime || x.receivedDateTime : x.receivedDateTime;
  const who = toSide ? ['받는 사람', mailAddrList(x.toRecipients)] : ['보낸 사람', mailAddr(x.from)];
  pane.innerHTML = `
    <div class="mail-mhead"><button class="iconbtn" type="button" id="mail-mback" aria-label="목록">${ico('left')}</button></div>
    <div class="mail-rhead mail-offhead">
      <div class="mail-tools"><button class="mail-tbtn mail-tlist" type="button" id="mail-back">${mi('list')}목록</button></div>
      <div class="mail-rsubj-row"><h2 class="mail-rsubj">${esc(x.subject || '(제목 없음)')}</h2></div>
      <div class="mail-mdate">${mailDateLine(iso)}</div>
      <dl class="mail-meta mail-offmeta"><dt>${who[0]}</dt><dd>${esc(who[1])}</dd></dl>
    </div>
    <div class="mail-offbody"><span>연결되면 본문을 볼 수 있습니다</span><button class="btn sm" type="button" data-retry>다시 시도</button></div>`;
  $('#mail-back').addEventListener('click', mailBackToList);
  $('#mail-mback').addEventListener('click', mailBackToList);
  pane.querySelector('[data-retry]').addEventListener('click', mailRetry);
}

/* ---------- 유틸 ---------- */
function mailTime(iso) {
  if (!iso) return '';
  const d = new Date(iso), n = new Date();
  if (d.toDateString() === n.toDateString()) return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (d.getFullYear() === n.getFullYear()) return `${d.getMonth() + 1}/${d.getDate()}`;
  return `${String(d.getFullYear()).slice(2)}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
}
// 목록 미리보기 글: 밑줄을 이어 만든 안내선은 뺌
const mailPvTxt = (x) => (x.bodyPreview || '').replace(/_{3,}/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
/* 데스크톱 목록 시각: 오늘 HH:MM, 올해 MM.DD HH:MM, 그 전 YY.MM.DD */
function mailTimeD(iso) {
  if (!iso) return '';
  const d = new Date(iso), n = new Date(), hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (d.toDateString() === n.toDateString()) return hm;
  if (d.getFullYear() === n.getFullYear()) return `${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${hm}`;
  return `${String(d.getFullYear()).slice(2)}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
}
function mailFullTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}(${WD[d.getDay()]}) ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
const mailWho = (r) => (r?.emailAddress ? r.emailAddress.name || r.emailAddress.address : '');
// "이름 <주소>" 문자열의 이름: 주소 칸은 , ; 로 나누므로 이름에 든 구분 기호는 공백으로 ("Smith, John" → Smith John)
const mailName = (n) => String(n || '').replace(/[,;<>"]+/g, ' ').replace(/\s+/g, ' ').trim();
const mailLabel = (name, address) => { const n = mailName(name); return n && n !== address ? `${n} <${address}>` : address; };
const mailAddr = (r) => (r?.emailAddress ? mailLabel(r.emailAddress.name, r.emailAddress.address) : '');
const mailAddrList = (arr) => (arr || []).map(mailAddr).join(', ');
const mailSize = (b) => (b < 1024 ? `${b}B` : b < 1048576 ? `${Math.round(b / 1024)}KB` : `${(b / 1048576).toFixed(1)}MB`);
const mailIsMobile = () => window.matchMedia('(max-width: 760px)').matches;

/* "이름 <주소>, 주소; 주소" → Graph recipients. 잘못된 주소가 있으면 오류 */
function mailParseAddrs(str, label) {
  const out = [];
  for (const raw of (str || '').split(/[,;\n]/)) {
    const t = raw.trim();
    if (!t) continue;
    const m = t.match(/^(.*?)\s*<([^>]+)>$/);
    const address = (m ? m[2] : t).trim(), name = m ? m[1].replace(/^"|"$/g, '').trim() : '';
    if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(address)) throw new Error(`${label} 주소를 확인하세요: ${t}`);
    out.push({ emailAddress: name ? { address, name } : { address } });
  }
  return out;
}

function mailTextToHtml(text) {
  return `<div style="font-family:Pretendard,'Malgun Gothic',sans-serif;font-size:14px;line-height:1.6">${esc(text).replace(/\r?\n/g, '<br>')}</div>`;
}
/* 답장·전달 초안 본문(원문 인용 포함) 맨 앞에 내가 쓴 내용을 넣는다 */
function mailMergeBody(userHtml, quoteHtml) {
  if (!quoteHtml) return userHtml;
  const m = quoteHtml.match(/<body[^>]*>/i);
  return m ? quoteHtml.replace(m[0], `${m[0]}${userHtml}<br>`) : `${userHtml}<br>${quoteHtml}`;
}
/* HTML 초안을 편집용 텍스트로 (DOMParser는 스크립트를 실행하지 않는다) */
function mailHtmlToText(html) {
  const doc = new DOMParser().parseFromString(html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|tr|li|h\d)>/gi, '\n').replace(/<\/td>/gi, ' '), 'text/html');
  return (doc.body.textContent || '').replace(/ /g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
const mailTextHtml = (text) => (text || '').split(/\r?\n/).map((l) => `<div>${esc(l) || '<br>'}</div>`).join('');

/* 편집기(메인 문서의 contenteditable)에 넣을 HTML 정리: 스크립트·폼·프레임·이벤트 속성·위험한 주소를 뺀다.
   class·id도 지워 앱 스타일과 섞이지 않게 한다. 초안 불러오기·붙여넣기·서명에 쓴다. */
const MAIL_DROP_TAGS = 'script,style,link,meta,title,head,base,iframe,frame,frameset,object,embed,applet,form,input,button,textarea,select,option,svg,math,template,noscript,audio,video,source,track,portal';
function mailSanitize(html) {
  const doc = new DOMParser().parseFromString(html || '', 'text/html');
  doc.body.querySelectorAll(MAIL_DROP_TAGS).forEach((n) => n.remove());
  doc.body.querySelectorAll('*').forEach((el) => {
    for (const a of [...el.attributes]) {
      const n = a.name.toLowerCase(), v = a.value.trim().toLowerCase();
      if (n.startsWith('on') || ['id', 'class', 'srcdoc', 'formaction', 'contenteditable', 'tabindex'].includes(n)) el.removeAttribute(a.name);
      else if (['href', 'src', 'action', 'background', 'xlink:href'].includes(n) && !/^(https?:|mailto:|tel:|#|cid:)/.test(v) && !(n === 'src' && v.startsWith('data:image/'))) el.removeAttribute(a.name);
    }
  });
  return doc.body.innerHTML;
}

/* 서명: 회사 OneDrive /SPACE WORKS/data/signature.html (공개 저장소에 연락처를 올리지 않으려고 코드에 넣지 않는다) */
async function mailLoadSig() {
  const m = mailState();
  if (m.sig == null) {
    try { m.sig = mailSanitize((await STORE.readText('data/signature.html')).text || '').trim(); }
    catch { /* 못 읽었으면 다음에 다시 읽는다 */ }
  }
  return m.sig || '';
}
const mailSigBlock = (sig) => `<div data-sig="1">${sig}</div>`;
const mailHasSig = (html) => /data-sig=|SPACE(&nbsp;|\s| )INVESTMENT/i.test(html || '');
const MAIL_FONT = "Pretendard,'Malgun Gothic','맑은 고딕',sans-serif";

/* 쓰기 상태 → Graph body. 일반 텍스트 모드는 원문 인용이 없을 때만 Text로 보낸다 */
function mailComposeBody(c) {
  mailQuoteFlush(c);
  if (!c.plain) mailImgCids(c);
  const quote = mailCidHide(c.quote, c.cids);
  if (c.plain) return quote ? { contentType: 'HTML', content: mailMergeBody(mailTextToHtml(c.text), quote) } : { contentType: 'Text', content: c.text };
  return { contentType: 'HTML', content: mailMergeBody(`<div style="font-family:${MAIL_FONT};font-size:14px;line-height:1.6;color:#111827">${mailCidHide(mailFixHtml(c.html), c.cids)}</div>`, quote) };
}

/* 답장·전달 원문 고치기(사용자 12/22 '이전 메일도 수정 가능하게'). 원문은 그대로 격리된 iframe(스크립트 막힘)에 두고 본문만 편집 가능하게 한다.
   고친 내용은 저장·보내기·미리보기·다시 그리기 직전에 c.quote의 body로 되돌려 넣는다(head의 Outlook 스타일은 그대로).
   폰에서 mailReflow가 화면 맞춤으로 바꾼 폭은 되돌린 값으로 읽는다 */
const MAIL_RF = new WeakMap(); // iframe 문서 → [[요소, 원래 값, 바꾼 값]]
const mailRfGet = (el) => ({ w: el.getAttribute('width'), h: el.getAttribute('height'), st: el.getAttribute('style') });
const mailRfSet = (el, o) => { for (const [k, a] of [['w', 'width'], ['h', 'height'], ['st', 'style']]) { if (o[k] == null) el.removeAttribute(a); else el.setAttribute(a, o[k]); } };
function mailQuoteDoc(quote) { // 원문 HTML → { head: 스타일만, body: 본문 }
  const doc = new DOMParser().parseFromString(quote || '', 'text/html');
  return { head: [...doc.head.querySelectorAll('style')].map((s) => s.outerHTML).join(''), body: doc.body.innerHTML };
}
function mailQuoteFlush(c) {
  if (!c?.qDirty) return;
  const d = c.qf?.isConnected && c.qf.contentDocument;
  if (!d?.body) return;
  c.qDirty = false;
  const rf = (MAIL_RF.get(d) || []).filter(([el]) => el.isConnected);
  const now = rf.map(([el, orig, done]) => { const cur = mailRfGet(el); mailRfSet(el, cur.st === done.st ? orig : { ...cur, w: orig.w, h: orig.h }); return [el, cur]; });
  const inner = d.body.innerHTML;
  now.forEach(([el, cur]) => mailRfSet(el, cur));
  const doc = new DOMParser().parseFromString(c.quote || '', 'text/html');
  doc.body.innerHTML = mailCidHide(inner, c.cids);
  c.quote = `<!DOCTYPE html>${doc.documentElement.outerHTML}`;
}
function mailQuoteEdit(fr, c) {
  const d = fr.contentDocument; if (!d?.body) return;
  c.qf = fr; c.qDirty = false;
  d.body.contentEditable = 'true';
  d.body.spellcheck = false;
  const changed = () => { if (ui.mail.compose !== c) return; c.qDirty = true; mailEdited(c); };
  d.addEventListener('input', changed);
  d.addEventListener('paste', (e) => { // 붙여 넣은 HTML은 본문 칸과 같이 정리해서
    const dt = e.clipboardData; if (!dt) return;
    const html = dt.getData('text/html');
    if (!html) { if ([...dt.files].length) e.preventDefault(); return; }
    e.preventDefault();
    d.execCommand('insertHTML', false, mailFixHtml(mailSanitize(html.replace(/<!--(Start|End)Fragment-->/g, '')), true));
    changed();
  });
  d.addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); });
  d.addEventListener('drop', (e) => { if ((e.dataTransfer?.files || []).length) e.preventDefault(); });
  document.querySelector('#mail-rte')?.mailQuote?.(d, changed);
}
/* 서명을 뺀 본문에 쓴 내용이 있는지 */
function mailTyped(c) {
  if (c.plain) return !!c.text.trim();
  const doc = new DOMParser().parseFromString(c.html || '', 'text/html');
  doc.body.querySelectorAll('[data-sig]').forEach((n) => n.remove());
  return !!(doc.body.textContent || '').trim() || !!doc.body.querySelector('img');
}
/* 닫으면 잃는 내용이 있는지: 마지막 저장 뒤 한 번이라도 고쳤거나(rev — 서명 칸만 고친 경우 포함, 사용자 11/9 '새로고침 때 물어야'),
   본문을 썼거나 첨부를 붙였거나 주소·제목이 처음과 다르면 */
const mailBase = (c) => [c.to, c.cc, c.bcc, c.subject].map((s) => (s || '').trim()).join('\n');
const mailDirty = (c) => !c.saved && !!(c.rev || mailTyped(c) || c.files.length || mailBase(c) !== c.base);
const mailEdited = (c) => { c.saved = false; c.rev = (c.rev || 0) + 1; };
const mailLockFiles = (c) => document.querySelectorAll('#mail-cf [data-rm]').forEach((b) => { b.disabled = !!(c.busy || c.sending); });

/* 본문 속 cid: 그림(서명 로고, 붙여 넣은 캡처). 쓰기 화면에서는 첨부에서 꺼낸 data: 주소로 보여 주고, 저장·보낼 때 cid:로 되돌린다.
   그림 파일은 초안의 인라인 첨부로 같이 나간다(createReply·createForward가 원래 메일의 인라인 첨부를 초안에 붙여 줌, 11/19 확인).
   초안에 없는 그림은 원래 메일(src)에서 같은 contentId로 붙인다 */
async function mailCidMap(p, html, src) {
  const map = [];
  if (!/cid:/i.test(html || '')) return map;
  const load = async (q, add) => {
    const atts = (await G.get(`${q}/attachments?$select=id,size,isInline`).catch(() => ({ value: [] }))).value;
    for (const a of atts.filter((x) => x.isInline && x.size < MAIL_MAX_ATTACH)) {
      try {
        const f = await G.get(`${q}/attachments/${encodeURIComponent(a.id)}`);
        if (!f.contentId || !f.contentBytes || map.some((x) => x.cid === f.contentId) || !html.includes(`cid:${f.contentId}`)) continue;
        const posted = add ? await G.post(`${p}/attachments`, { '@odata.type': '#microsoft.graph.fileAttachment', name: f.name, contentType: f.contentType, contentBytes: f.contentBytes, contentId: f.contentId, isInline: true }) : null;
        map.push({ cid: f.contentId, url: `data:${f.contentType || 'image/png'};base64,${f.contentBytes}`, att: posted ? posted.id : a.id });
      } catch { /* 그림 하나 실패해도 쓰기는 된다 */ }
    }
  };
  await load(p, false);
  if (src && (html.match(/cid:[^"'\s)>]+/gi) || []).some((s) => !map.some((x) => `cid:${x.cid}` === s))) await load(src, true);
  return map;
}
const mailCidShow = (html, map) => (map || []).reduce((h, x) => h.split(`cid:${x.cid}`).join(x.url), html || '');
const mailCidHide = (html, map) => (map || []).reduce((h, x) => h.split(x.url).join(`cid:${x.cid}`), html || '');

/* 본문에 넣은 그림(그림 넣기, 붙여 넣기, 끌어 놓기): 쓰기 화면에서는 data: 주소, 저장·보낼 때 우리 contentId(wimg.)의 인라인 첨부로.
   Gmail은 data: 그림을 지우고 Outlook 데스크톱도 못 보여 줘서 cid:로 보낸다. 크기는 width·height 속성과 인라인 style 둘 다 */
const MAIL_IMG_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/bmp'];
const MAIL_IMG_CID = 'wimg.', MAIL_IMG_MAX = 2 * 1024 * 1024, MAIL_IMG_EDGE = 2000;
const mailB64Size = (url) => Math.floor((url.length - url.indexOf(',') - 1) * 0.75);
const mailImgW = (im, w) => {
  const k = im.naturalWidth ? im.naturalHeight / im.naturalWidth : (parseFloat(im.getAttribute('height')) || im.height) / (parseFloat(im.getAttribute('width')) || im.width || 1);
  w = Math.round(w);
  Object.assign(im.style, { width: `${w}px`, height: 'auto', maxWidth: '100%' });
  im.setAttribute('width', String(w)); im.setAttribute('height', String(Math.round(w * k)));
};
/* 그림 파일 → { url: data:, w, h }. 한 변 2000px·2MB 넘으면 줄이고, PNG·JPEG·GIF가 아니면 PNG(크면 JPEG)로 바꾼다. 못 읽으면 null */
function mailImgData(file) {
  return new Promise((resolve) => {
    const r = new FileReader();
    r.onerror = () => resolve(null);
    r.onload = () => {
      const url = String(r.result), im = new Image();
      im.onerror = () => resolve(null);
      im.onload = () => {
        const w = im.naturalWidth, h = im.naturalHeight;
        const keep = ['image/png', 'image/jpeg', 'image/gif'].includes(file.type) && (file.type === 'image/gif' || (file.size <= MAIL_IMG_MAX && Math.max(w, h) <= MAIL_IMG_EDGE));
        if (keep) return resolve(file.size <= MAIL_MAX_ATTACH ? { url, w, h } : null);
        const k = Math.min(1, MAIL_IMG_EDGE / Math.max(w, h)), cv = document.createElement('canvas');
        cv.width = Math.round(w * k); cv.height = Math.round(h * k);
        const g = cv.getContext('2d');
        g.drawImage(im, 0, 0, cv.width, cv.height);
        let out = file.type === 'image/jpeg' ? '' : cv.toDataURL('image/png');
        if (!out || mailB64Size(out) > MAIL_IMG_MAX) { g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); out = cv.toDataURL('image/jpeg', 0.85); }
        resolve(mailB64Size(out) <= MAIL_MAX_ATTACH ? { url: out, w: cv.width, h: cv.height } : null);
      };
      im.src = url;
    };
    r.readAsDataURL(file);
  });
}
/* 본문의 새 data: 그림에 contentId를 붙여 c.cids에 올릴 것으로 둔다(mailCidHide가 cid:로 바꾼다) */
function mailImgCids(c) {
  c.cids = c.cids || [];
  const doc = new DOMParser().parseFromString(`${c.html || ''}${c.quote ? mailQuoteDoc(c.quote).body : ''}`, 'text/html');
  doc.querySelectorAll('img[src^="data:image/"]').forEach((im) => {
    const url = im.getAttribute('src'), type = (url.match(/^data:(image\/[\w.+-]+);base64,/) || [])[1];
    if (!type || c.cids.some((x) => x.url === url)) return;
    c.cids.push({ cid: `${MAIL_IMG_CID}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}@universeinvest.co.kr`, url, type, pending: true });
  });
}
/* 초안에 맞춤: 올릴 그림은 인라인 첨부로 올리고, 본문에서 지운 우리 그림(wimg.)의 인라인 첨부는 지운다 */
async function mailImgSync(c) {
  const p = mailMsgP(c.draftId, c.box), html = c.html || '', quote = c.quote || '';
  for (const x of c.cids || []) {
    const used = html.includes(x.url) || quote.includes(x.url) || quote.includes(`cid:${x.cid}`);
    if (x.pending && used) {
      const ext = (x.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
      const a = await G.post(`${p}/attachments`, { '@odata.type': '#microsoft.graph.fileAttachment', name: `image-${x.cid.slice(MAIL_IMG_CID.length, MAIL_IMG_CID.length + 6)}.${ext}`, contentType: x.type, contentBytes: x.url.slice(x.url.indexOf(',') + 1), contentId: x.cid, isInline: true });
      x.pending = false; x.att = a.id;
    } else if (!x.pending && !used && x.att && x.cid.startsWith(MAIL_IMG_CID)) {
      await G.del(`${p}/attachments/${encodeURIComponent(x.att)}`).catch(() => {});
      x.att = null; x.pending = true; // 실행 취소로 다시 넣으면 다시 올린다
    }
  }
}

/* iframe 안에 들어갈 문서. 스크립트·폼·외부 요청은 막고, 외부 이미지는 사용자가 허용할 때만 */
function mailFrameDoc(html, allowRemote, head = '') {
  const csp = `default-src 'none'; img-src ${allowRemote ? 'https: http: ' : ''}data:; style-src 'unsafe-inline'; font-src data:`;
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="color-scheme" content="only light"><base target="_blank">
<style>:root{color-scheme:only light}html,body{margin:0}body{padding:20px 24px;font:14px/1.6 Pretendard,'Malgun Gothic',sans-serif;color:#111827;word-break:break-word;overflow-wrap:anywhere}
img{max-width:100%;height:auto}table{max-width:100%}pre{white-space:pre-wrap;font:inherit}a{color:#2563EB}
blockquote{margin:0 0 0 4px;padding-left:12px;border-left:2px solid #E5E7EB;color:#4B5563}body[contenteditable]{outline:none}
@media (max-width:600px){body{padding:16px;font-size:15px;line-height:1.65}}</style>${head}</head><body>${html}</body></html>`;
}

/* 폭을 고정해 만든 메일(안내문·뉴스레터)이 본문 칸보다 넓으면 칸 폭에 맞게 줄인다(폰에서 오른쪽이 잘리던 문제, 11/6).
   칸 안 스크립트는 여전히 막혀 있고(sandbox에 allow-scripts 없음, CSP), 바깥에서 폭만 재서 zoom을 건다. 이미지가 늦게 오면 다시 잰다 */
/* 폰: 줄이기 전에 고정 폭(width="640"·width:640px)을 칸 폭으로 풀어 글자 크기 그대로 다시 흐르게 한다(줄이면 글자가 8~9px로 작아졌다, 11/15).
   화면 표시용 iframe 안만 고친다(답장 원문·보내는 HTML은 c.quote 문자열이라 그대로) */
function mailReflow(d, cw) {
  const b = d.body; if (!b) return;
  const cs = getComputedStyle(b), avail = cw - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
  const px = (v) => { const mm = /^\s*(\d+(?:\.\d+)?)\s*(px)?\s*$/i.exec(v || ''); return mm ? +mm[1] : 0; };
  if (!MAIL_RF.has(d)) MAIL_RF.set(d, []);
  const rf = MAIL_RF.get(d);
  b.querySelectorAll('table, td, th, div, center, p, img').forEach((el) => {
    if (Math.max(px(el.getAttribute('width')), px(el.style.width), px(el.style.minWidth)) <= avail) return;
    const orig = mailRfGet(el);
    el.removeAttribute('width'); el.style.minWidth = '0';
    if (el.tagName === 'IMG') { el.removeAttribute('height'); el.style.width = ''; el.style.maxWidth = '100%'; el.style.height = 'auto'; }
    else el.style.width = el.tagName === 'TABLE' ? '100%' : 'auto';
    const k = rf.findIndex(([x]) => x === el); // 고친 원문을 보낼 때 원래 폭으로 되돌리려고 남긴다
    if (k < 0) rf.push([el, orig, mailRfGet(el)]); else rf[k][2] = mailRfGet(el);
  });
}
function mailFitFrame(fr) {
  const d = fr.contentDocument; if (!d || !d.documentElement) return;
  const fit = () => {
    const de = d.documentElement; de.style.zoom = '';
    if (mailIsMobile() && d.body) d.body.style.wordBreak = 'keep-all'; // 폰: 한글이 낱말 중간(바/탕으로)에서 끊기지 않게
    if (mailIsMobile() && fr.clientWidth && de.scrollWidth > fr.clientWidth + 8) mailReflow(d, fr.clientWidth);
    const w = de.scrollWidth, cw = fr.clientWidth;
    if (cw && w > cw + 8) de.style.zoom = String(Math.max(0.7, cw / w)); // 0.7배보다 더 줄이면 못 읽으므로 그 아래는 옆으로 밂(2027-01-01)
  };
  fit();
  d.querySelectorAll('img').forEach((im) => { if (!im.complete) im.addEventListener('load', fit, { once: true }); });
  new ResizeObserver(fit).observe(fr); // 폰 가로·세로 전환, PC 창 크기 변경
}

/* 답장·전달 원문(Outlook createReply 본문)을 보통 메일처럼: 구분선(hr) 자리에 '-----Original Message-----' 줄, 원문 전체 왼쪽에 진한 세로선.
   보내는 메일에도 그대로 들어간다(사용자 11/9). hr이 없으면 머리글(divRplyFwdMsg)부터, 그것도 없으면 본문 전체를 감싼다 */
function mailQuoteWrap(html) {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(html, 'text/html'), body = doc.body;
  const top = (el) => { while (el && el.parentNode !== body) el = el.parentNode; return el; };
  let start = top(body.querySelector('hr')), drop = !!start;
  if (!start) start = top(body.querySelector('#divRplyFwdMsg, [id^="divRplyFwdMsg"]'));
  if (!start) start = [...body.childNodes].find((n) => n.nodeType === 1 && n.textContent.trim()) || body.firstChild;
  if (!start) return html;
  const box = doc.createElement('div');
  box.setAttribute('style', 'margin:16px 0 0 2px;padding-left:12px;border-left:2px solid #1F2937');
  const head = doc.createElement('div');
  head.setAttribute('style', 'margin-bottom:8px;color:#111827');
  head.textContent = '-----Original Message-----';
  box.appendChild(head);
  body.insertBefore(box, start);
  for (let n = box.nextSibling; n;) { const next = n.nextSibling; if (!(drop && n === start)) box.appendChild(n); else n.remove(); n = next; }
  return `<!DOCTYPE html>${doc.documentElement.outerHTML}`;
}

/* 답장·전달의 원문 칸: 폭은 mailFitFrame처럼 줄이고, 높이는 내용만큼 늘려 칸 안 스크롤 없이 본문 아래로 이어지게 */
function mailFitQuote(fr) {
  const d = fr.contentDocument; if (!d || !d.documentElement) return;
  // 편집기 안에서는 원문 글 시작선을 입력 칸 글자와 맞춘다(입력 칸 왼쪽 여백 그대로, 위는 서명과 붙게)
  const rte = document.querySelector('#mail-rte');
  if (rte && fr.closest('.mail-editor')) d.body.style.padding = `4px ${getComputedStyle(rte).paddingRight} 20px ${getComputedStyle(rte).paddingLeft}`;
  mailFitFrame(fr);
  const fit = () => { fr.style.height = `${Math.ceil(d.documentElement.getBoundingClientRect().height * (Number(d.documentElement.style.zoom) || 1)) + 4}px`; };
  fit();
  d.querySelectorAll('img').forEach((im) => { if (!im.complete) im.addEventListener('load', fit, { once: true }); });
  new ResizeObserver(fit).observe(d.documentElement);
}

function mailConfirm({ title, rows, ok, no = '취소' }) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'mail-modal';
    wrap.innerHTML = `<div class="mail-dialog mail-cfm" role="dialog" aria-modal="true" aria-labelledby="mail-dlg-t">
      <h3 id="mail-dlg-t">${esc(title)}</h3>
      <dl>${rows.filter((r) => r[1]).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      <div class="mail-dialog-actions"><button class="btn" type="button" data-r="0">${esc(no)}</button><button class="btn primary" type="button" data-r="1">${esc(ok)}</button></div></div>`;
    const done = (v, viaBack) => { if (!wrap.isConnected) return; wrap.remove(); document.removeEventListener('keydown', onKey); untrap(); if (viaBack !== true) off(); resolve(v); };
    const onKey = (e) => { if (e.key === 'Escape' && DLG_STACK[DLG_STACK.length - 1]?.box === dlg) done(false); };
    const off = pushLayer(() => done(false, true), () => done(false, true)); // 뒤로 가기 = 취소
    wrap.addEventListener('click', (e) => { if (e.target === wrap) done(false); const b = e.target.closest('[data-r]'); if (b) done(b.dataset.r === '1'); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(wrap);
    const dlg = wrap.querySelector('.mail-dialog'), untrap = dlgTrap(dlg, { focus: false });
    wrap.querySelector('[data-r="1"]').focus();
  });
}

/* 일반 창(미리보기·주소록·원문). [data-close]나 바깥을 누르면 닫힌다 */
function mailModal(html, cls = '') {
  const wrap = document.createElement('div');
  wrap.className = 'mail-modal';
  wrap.innerHTML = `<div class="mail-dialog ${cls}" role="dialog" aria-modal="true">${html}</div>`;
  const onKey = (e) => { if (e.key === 'Escape' && DLG_STACK[DLG_STACK.length - 1]?.box === dlg) wrap.close(); };
  wrap.close = (viaBack) => { if (!wrap.isConnected) return; wrap.remove(); document.removeEventListener('keydown', onKey); untrap(); if (viaBack !== true) off(); };
  const off = pushLayer(() => wrap.close(true), () => wrap.close(true));
  wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-close]')) wrap.close(); });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(wrap);
  const dlg = wrap.querySelector('.mail-dialog'), untrap = dlgTrap(dlg);
  return wrap;
}

/* 버튼 아래로 펼치는 메뉴(이동·다른 작업). 고른 항목의 k, 닫으면 null */
function mailMenu(anchor, items) {
  return new Promise((resolve) => {
    if (Date.now() - (anchor.mailClosedAt || 0) < 400) return resolve(null); // 열린 메뉴의 버튼을 다시 누른 것 = 닫기
    document.querySelectorAll('.mail-menu').forEach((x) => x.dispatchEvent(new Event('mail-close')));
    const menu = document.createElement('div');
    menu.className = 'mail-menu';
    menu.setAttribute('role', 'menu'); menu.id = `mail-menu-${uid()}`;
    menu.innerHTML = items.map((it) => (it.sep ? '<hr>' : `<button type="button" role="menuitem" data-k="${esc(it.k)}">${it.icon ? mi(it.icon) : ''}<span>${esc(it.label)}</span></button>`)).join('');
    const r = anchor.getBoundingClientRect();
    menu.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - 248))}px`;
    menu.style.top = `${r.bottom + 6}px`;
    anchor.setAttribute('aria-expanded', 'true'); anchor.setAttribute('aria-controls', menu.id);
    const done = (v, viaBack) => {
      if (!menu.isConnected) return;
      menu.remove(); anchor.setAttribute('aria-expanded', 'false'); anchor.removeAttribute('aria-controls'); anchor.mailClosedAt = Date.now();
      document.removeEventListener('mousedown', onDown, true); document.removeEventListener('keydown', onKey);
      if (viaBack !== true) off();
      resolve(v);
    };
    const onDown = (e) => { if (!menu.contains(e.target)) done(null); };
    const onKey = (e) => {
      if (e.key === 'Escape' || e.key === 'Tab') { if (e.key === 'Tab') e.preventDefault(); done(null); anchor.focus(); return; }
      const bs = [...menu.querySelectorAll('[role=menuitem]')], i = bs.indexOf(document.activeElement); // ↑↓ Home End로 항목 사이를 옮김(끝에서 처음으로 돎)
      if (!bs.length || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      const n = bs[e.key === 'Home' ? 0 : e.key === 'End' ? bs.length - 1 : i < 0 ? (e.key === 'ArrowUp' ? bs.length - 1 : 0) : (i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length];
      bs.forEach((b) => { b.tabIndex = b === n ? 0 : -1; }); n.focus();
    };
    const off = pushLayer(() => done(null, true), () => done(null, true));
    menu.addEventListener('mail-close', () => done(null));
    menu.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (b) done(b.dataset.k); });
    document.addEventListener('mousedown', onDown, true);
    document.addEventListener('keydown', onKey);
    document.body.appendChild(menu);
    menu.querySelectorAll('[role=menuitem]').forEach((b, i) => { b.tabIndex = i ? -1 : 0; });
    menu.querySelector('button')?.focus();
  });
}

/* ---------- 화면 ---------- */
async function renderMail() {
  const m = mailState();
  PAGE.innerHTML = `
    <div class="card mail-shell" id="mail-shell">
      <aside class="mail-folders">
        <button class="btn primary mail-write" type="button" id="mail-new">${ico('plus', 'sm')}메일 쓰기</button>
        <nav class="mail-fnav" id="mail-fnav" aria-label="메일함"></nav>
      </aside>
      <section class="mail-list">
        <div class="mail-dhead">
          <h2 id="mail-ltitle"></h2><span class="mail-cnt" id="mail-cnt"></span>
          <form class="mail-search" id="mail-sf" role="search">
            <span class="mail-search-ic">${ico('search', 'sm')}</span>
            <input class="input" id="mail-q" type="search" placeholder="메일 검색" value="${esc(m.q)}" autocomplete="off" role="combobox" aria-autocomplete="list" aria-controls="mail-qsug" aria-expanded="false">
            <button class="iconbtn mail-ref-m" type="button" data-ref aria-label="새로고침">${ico('refresh', 'sm')}</button>
            <ul class="mail-sug mail-qsug" id="mail-qsug" role="listbox" aria-label="검색 범위" hidden></ul>
            <div class="mail-adv" id="mail-adv" role="dialog" aria-label="상세검색" hidden></div>
          </form>
        </div>
        <div class="mail-scope" id="mail-scope" hidden><span class="mail-seg" role="group" aria-label="검색 범위">
          <button type="button" data-scope="0">이 폴더</button><button type="button" data-scope="1">전체 메일함</button></span></div>
        <div class="mail-bar">
          <input type="checkbox" class="check mail-ckall" id="mail-ckall" aria-label="전체 선택">
          <select class="select mail-filter" id="mail-filter" aria-label="보기">${MAIL_FILTERS.map((f) => `<option value="${f.k}" ${m.filter === f.k ? 'selected' : ''}>${f.label}</option>`).join('')}</select>
          <span class="mail-bulk" id="mail-bulk" hidden><span class="mail-bulk-n" id="mail-bulk-n"></span>
            <button class="btn sm" type="button" data-bulk="read">읽음 표시</button>
            <button class="btn sm" type="button" data-bulk="delete">삭제</button></span>
          <button class="iconbtn mail-bar-r" type="button" data-ref title="새로고침" aria-label="새로고침">${ico('refresh', 'sm')}</button>
        </div>
        <div class="mail-off" id="mail-off" role="status" hidden></div>
        <ul class="mail-items" id="mail-items"></ul>
      </section>
      <section class="mail-pane" id="mail-pane"></section>
      <button class="mail-fab" type="button" id="mail-fab" aria-label="메일 쓰기">${ico('plus', 'lg')}</button>
    </div>`;
  $('#mail-new').addEventListener('click', () => mailOpenCompose({ mode: 'new' }));
  $('#mail-fab').addEventListener('click', () => mailOpenCompose({ mode: 'new' }));
  PAGE.querySelectorAll('[data-ref]').forEach((b) => b.addEventListener('click', () => { mailLoadCounts(); mailLoadList(); }));
  mailQSug();
  $('#mail-q').addEventListener('search', () => { if (!$('#mail-q').value) { m.q = ''; m.qk = ''; mailViewSave(); mailLoadList(); } });
  $('#mail-filter').addEventListener('change', (e) => { m.filter = e.target.value; mailViewSave(); mailDrawFolders(); mailLoadList(); });
  $('#mail-fnav').addEventListener('keydown', mailFnavKey);
  PAGE.querySelectorAll('[data-scope]').forEach((b) => b.addEventListener('click', () => {
    const all = b.dataset.scope === '1'; if (all === m.qAll) return;
    m.qAll = all; m.sel = null; m.msg = null; mailViewSave(); mailLoadList();
  }));
  $('#mail-ckall').addEventListener('change', (e) => {
    m.checked = new Set(e.target.checked ? m.list.filter((x) => !x._sched).map((x) => x.id) : []);
    mailDrawList();
  });
  PAGE.querySelectorAll('[data-bulk]').forEach((b) => b.addEventListener('click', () => mailBulk(b.dataset.bulk)));
  mailDrawShell();
  setTimeout(() => { if (route() === 'mail') mailSyncLayers(); }); // 다른 메뉴에서 돌아왔으면 그 기록에 번호가 붙은 뒤 겹을 다시 쌓는다
  mailDrawFolders();
  mailDrawPane();
  mailLoadCounts();
  mailLoadSig();
  // 지난번 F5·창 닫기로 남은 손대지 않은 답장·전달 초안(pagehide에서 못 지웠을 때)
  const st = viewGet('mail.autoDraft', null), stale = typeof st === 'string' ? { id: st, box: 'me' } : st; // 예전 값은 id 문자열
  if (stale?.id && m.compose?.draftId !== stale.id) { viewSet('mail.autoDraft', null); G.del(mailMsgP(stale.id, stale.box)).catch(() => {}); }
  const sel0 = m.sel; m.warm = true; // 지난 목록을 먼저 보여 주고 새로 받는다
  await mailLoadList();
  // F5 전에 읽던 메일: 목록에 있으면 다시 열고, 없으면(지워짐·옮겨짐) 목록으로
  if (m.view === 'read' && m.sel && m.sel === sel0 && !m.msg && !m.compose && route() === 'mail') {
    if (m.list.some((x) => x.id === m.sel)) mailOpen(m.sel);
    else { m.sel = null; mailBackToList(); mailDrawPane(); }
  }
}

function mailDrawShell() {
  const sh = $('#mail-shell'); if (!sh) return;
  sh.dataset.view = ui.mail.compose ? 'compose' : ui.mail.view;
  sh.classList.toggle('composing', !!ui.mail.compose);
  mailSyncBody();
  mailSyncLayers();
  mailViewSave();
}
/* 메일 검색(2026-12-10 사용자 "하이웍스처럼"): 검색어를 치면 아래에 범위 목록. 그냥 Enter면 전체.
   보낸 사람, 받는 사람, 제목, 본문은 Graph $search KQL(from:, to:, subject:, body:)로, 띄어 쓴 말은 모두 들어간 메일만.
   상세검색은 기간(received), 메일함(전체/이 폴더), 첨부(hasattachments), 보낸 사람, 받는 사람, 제목을 AND로 묶는다. 메일 메모 기능은 없어 '메모' 줄은 뺌 */
const MAIL_QF = [{ k: 'all', l: '전체' }, { k: 'from', l: '보낸 사람' }, { k: 'to', l: '받는 사람' }, { k: 'subject', l: '제목' }, { k: 'body', l: '본문 키워드' }];
const mailKqlEsc = (v) => String(v || '').replace(/["\\]/g, ' ').replace(/\s+/g, ' ').trim();
const mailKqlField = (f, v) => mailKqlEsc(v).split(' ').filter(Boolean).map((w) => `${f}:${w}`).join(' AND ');
const mailDayAfter = (d) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };
function mailAdvKql(a) {
  const p = [];
  ['from', 'to', 'subject'].forEach((f) => { if (mailKqlEsc(a[f])) p.push(mailKqlField(f, a[f])); });
  if (a.since) p.push(`received>=${a.since}`);
  if (a.until) p.push(`received<${mailDayAfter(a.until)}`);
  if (a.att) p.push(`hasattachments:${a.att === 'y'}`);
  return p.join(' AND ');
}
function mailAdvLabel(a) {
  const p = [];
  if (a.since || a.until) p.push(`${a.since || ''}～${a.until || ''}`);
  [['from', '보낸 사람'], ['to', '받는 사람'], ['subject', '제목']].forEach(([f, l]) => { if (mailKqlEsc(a[f])) p.push(`${l} ${mailKqlEsc(a[f])}`); });
  if (a.att) p.push(a.att === 'y' ? '첨부 있음' : '첨부 없음');
  return p.join(', ');
}
function mailQSug() {
  const m = ui.mail, inp = $('#mail-q'), ul = $('#mail-qsug'), adv = $('#mail-adv');
  let idx = 0;
  const N = 6; // 전체, 보낸 사람, 받는 사람, 제목, 본문 키워드, 상세검색
  const close = () => { ul.hidden = true; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); };
  const li = (i, html) => `<li id="mail-qs-${i}" class="${i === idx ? 'on' : ''}" data-qi="${i}" role="option" aria-selected="${i === idx}">${html}</li>`;
  const draw = () => {
    const q = esc(inp.value.trim()), sep = '<li class="mail-qsep" role="separator"></li>';
    ul.innerHTML = MAIL_QF.slice(0, 4).map((f, i) => li(i, `<span class="k">${f.l}</span><span class="v">: ${q}</span>`)).join('')
      + sep + li(4, `${ico('search', 'sm')}<span class="k">본문 키워드</span><span class="v">: ${q}</span><span class="mail-qhelp" title="본문 내용까지 찾음" aria-label="본문 내용까지 찾음">${ico('help', 'sm')}</span>`)
      + sep + li(5, '<span class="k">상세검색</span>');
    ul.hidden = false; inp.setAttribute('aria-expanded', 'true'); inp.setAttribute('aria-activedescendant', `mail-qs-${idx}`);
  };
  const open = () => { if (inp.value.trim()) { adv.hidden = true; draw(); } else close(); };
  const run = (f, q) => {
    m.sel = null; m.msg = null; m.qf = f;
    if (f === 'adv') { m.qk = mailAdvKql(m.adv); m.q = m.qk ? mailAdvLabel(m.adv) : ''; inp.value = m.q; }
    else { m.q = q; m.qk = q ? (f === 'all' ? mailKqlEsc(q) : mailKqlField(f, q)) : ''; }
    mailViewSave(); mailLoadList();
  };
  const drawAdv = () => {
    const a = m.adv || {}, v = (k) => esc(a[k] || ''), sel = (k, x) => ((a[k] || '') === x ? 'selected' : '');
    adv.innerHTML = `<div class="mail-adv-g">
      <label for="mail-a-since">기간</label><div class="mail-adv-d"><input class="input" id="mail-a-since" type="date" data-a="since" value="${v('since')}" aria-label="시작일"><span>～</span><input class="input" type="date" data-a="until" value="${v('until')}" aria-label="종료일"></div>
      <label for="mail-a-box">메일함</label><select class="select" id="mail-a-box" data-a="box"><option value="1" ${m.qAll ? 'selected' : ''}>전체 메일함</option><option value="0" ${m.qAll ? '' : 'selected'}>${esc(mailFolderName(m.folder))}</option></select>
      <label for="mail-a-att">첨부</label><select class="select" id="mail-a-att" data-a="att"><option value="" ${sel('att', '')}>전체</option><option value="y" ${sel('att', 'y')}>있음</option><option value="n" ${sel('att', 'n')}>없음</option></select>
      <label for="mail-a-from">보낸 사람</label><input class="input" id="mail-a-from" data-a="from" value="${v('from')}" autocomplete="off">
      <label for="mail-a-to">받는 사람</label><input class="input" id="mail-a-to" data-a="to" value="${v('to')}" autocomplete="off">
      <label for="mail-a-subject">제목</label><input class="input" id="mail-a-subject" data-a="subject" value="${v('subject')}" autocomplete="off">
    </div>
    <div class="mail-adv-b"><button class="btn" type="button" data-adv="reset">초기화</button><button class="btn" type="button" data-adv="close">닫기</button><button class="btn primary" type="button" data-adv="go">검색</button></div>`;
    adv.hidden = false; close();
    adv.querySelector('input')?.focus();
  };
  const advGo = () => {
    const a = {}; adv.querySelectorAll('[data-a]').forEach((el) => { if (el.dataset.a !== 'box' && el.value.trim()) a[el.dataset.a] = el.value.trim(); });
    if (!mailAdvKql(a)) { toast('찾을 조건을 하나 이상 넣어 주세요'); return; }
    m.adv = a; m.qAll = adv.querySelector('[data-a="box"]').value === '1';
    adv.hidden = true; run('adv');
  };
  const pick = (i) => { close(); if (i === 5) return drawAdv(); const q = inp.value.trim(); if (!q) return run('all', ''); run(MAIL_QF[i].k, q); };
  inp.addEventListener('input', () => { idx = 0; open(); });
  inp.addEventListener('blur', () => setTimeout(close, 150));
  inp.addEventListener('keydown', (e) => {
    if (e.isComposing || e.keyCode === 229) return; // 한글 조합 Enter는 조합만 끝내고, 이어 오는 Enter로 고른다
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (ul.hidden) { if (inp.value.trim()) draw(); return; } idx = (idx + (e.key === 'ArrowDown' ? 1 : N - 1)) % N; draw(); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(ul.hidden ? 0 : idx); }
    else if (e.key === 'Escape' && !ul.hidden) { e.preventDefault(); e.stopPropagation(); close(); }
  });
  ul.addEventListener('mousedown', (e) => { const x = e.target.closest('[data-qi]'); e.preventDefault(); if (x) pick(Number(x.dataset.qi)); });
  $('#mail-sf').addEventListener('submit', (e) => { e.preventDefault(); if (!adv.hidden) advGo(); else pick(ul.hidden ? 0 : idx); });
  adv.addEventListener('click', (e) => {
    const b = e.target.closest('[data-adv]'); if (!b) return;
    if (b.dataset.adv === 'go') advGo();
    else if (b.dataset.adv === 'close') { adv.hidden = true; inp.focus(); }
    else adv.querySelectorAll('[data-a]').forEach((el) => { el.value = el.dataset.a === 'box' ? '1' : ''; });
  });
  adv.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); adv.hidden = true; inp.focus(); }
    else if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229 && e.target.tagName === 'INPUT') { e.preventDefault(); advGo(); }
  });
  if (!mailQSug.doc) { mailQSug.doc = true; document.addEventListener('mousedown', (e) => { const a = $('#mail-adv'); if (a && !a.hidden && !e.target.closest('#mail-sf')) a.hidden = true; }); }
}
function mailViewSave() { const m = ui.mail; viewSet('mail.q', m.q); viewSet('mail.qf', m.qf); viewSet('mail.qk', m.qk); viewSet('mail.adv', m.adv); viewSet('mail.filter', m.filter); viewSet('mail.qAll', m.qAll); viewSet('mail.sel', mailReadOn(m) ? m.sel : null); }

/* 폰에서 읽기·쓰기 화면은 하단 탭바 자리에 메일 전용 바를 쓴다 (mail.css가 body 클래스로 탭바를 가린다) */
function mailSyncBody() {
  const m = ui.mail, on = route() === 'mail' && !!m;
  document.body.classList.toggle('mail-reading', on && !m.compose && m.view === 'read');
  document.body.classList.toggle('mail-composing', on && !!m.compose);
}
window.addEventListener('hashchange', () => { if (route() !== 'mail') document.body.classList.remove('mail-reading', 'mail-composing'); });
// 쓰던 메일이 있으면 창 닫기·새로 고침 전에 묻는다 (다른 메뉴로 옮겨도 쓰기 상태는 남아 있다)
window.addEventListener('beforeunload', (e) => {
  const c = typeof ui !== 'undefined' && ui.mail?.compose;
  if (c && (c.busy || c.sending || mailDirty(c))) { e.preventDefault(); e.returnValue = ''; }
});
// 손대지 않은 답장·전달을 연 채 F5·창 닫기: 열 때 만든 초안(원문 인용만 든 것)을 지운다. 고쳤으면 사용자 내용이라 남긴다.
// 페이지가 사라지는 중이라 기다릴 수 없어 미리 받아 둔 토큰으로 keepalive 요청. 못 지웠으면 다음에 메일을 열 때 지운다(renderMail)
window.addEventListener('pagehide', (e) => {
  const c = typeof ui !== 'undefined' && ui.mail?.compose;
  if (e.persisted || !c || !c.auto || c.kept || !c.draftId) return;
  if (c.busy || c.sending || mailDirty(c)) { viewSet('mail.autoDraft', null); return; }
  if (c.tok) fetch(`https://graph.microsoft.com/v1.0${mailMsgP(c.draftId, c.box)}`, { method: 'DELETE', headers: { Authorization: `Bearer ${c.tok}` }, keepalive: true }).catch(() => {});
});

/* 뒤로 가기: 메일 읽기·쓰기는 각각 한 겹(pushLayer) — 뒤로 가면 쓰기 → 읽던 메일 → 목록 순으로 닫힌다 */
const mailReadOn = (m) => m.view === 'read' || (!!m.compose && m.backTo === 'read');
function mailSyncLayers() { // 앱 안 버튼(목록·취소·보내기·삭제)으로 닫았으면 그 겹을 내린다
  const m = ui.mail;
  if (m.composeOff && !m.compose) { m.composeOff(); m.composeOff = null; }
  if (m.readOff && !mailReadOn(m)) { m.readOff(); m.readOff = null; }
  // 열려 있는데 겹이 없으면(새로 열었거나 다른 메뉴에 다녀옴) 읽기 → 쓰기 순으로 쌓는다. 메뉴를 막 옮겨 기록 번호가 없으면 renderMail이 뒤에 다시 부른다
  if (route() !== 'mail' || !history.state?.seq) return;
  if (!m.readOff && mailReadOn(m)) m.readOff = pushLayer(() => { m.readOff = null; if (m.view === 'read') mailBackToList(); }, () => { m.readOff = null; if (!m.compose) m.view = 'list'; });
  if (!m.composeOff && m.compose) {
    m.composeOff = pushLayer(async () => {
      if (!(await mailLeaveCompose())) return false;
      m.composeOff = null; mailAfterCompose();
    }, () => { m.composeOff = null; });
  }
}
// 메일 화면에서 왼쪽·하단 '메일' 메뉴를 다시 누르면: 받은편지함 목록으로 돌아가 새로 읽는다(사용자 11/12). 쓰던 메일은 닫을지 먼저 묻는다
async function mailHome() {
  const m = ui.mail; if (!m) return;
  if (m.compose && !(await mailLeaveCompose())) return;
  mailFolderSet(m, 'inbox'); m.sel = null; m.msg = null; m.q = ''; m.view = 'list'; m.scroll = 0; m.filter = 'all';
  const q = $('#mail-q'); if (q) q.value = '';
  const flt = $('#mail-filter'); if (flt) flt.value = 'all';
  mailDrawShell(); mailDrawFolders(); mailDrawPane(); mailLoadCounts(); mailLoadList(1);
}
// 다른 메뉴에서 '메일'을 눌러 들어오면 받은편지함 처음부터(사용자 11/14: 할 일 갔다 오니 보던 보낸편지함이 떠 있음). F5는 보던 그대로. 쓰던 메일은 그대로 둔다
function mailInboxReset() {
  try { sessionStorage.setItem('mailFolder', 'inbox'); } catch { /* 기억 못 해도 된다 */ }
  viewSet('mail.q', ''); viewSet('mail.filter', 'all'); viewSet('mail.sel', null); viewSet('mail.page', 1);
  const m = ui.mail; if (!m) return;
  mailFolderSet(m, 'inbox'); m.sel = null; m.msg = null; m.q = ''; m.scroll = 0; m.filter = 'all'; m.list = []; m.next = null; m.page = 1;
  if (!m.compose) m.view = 'list';
}
function mailBackToList() {
  const m = ui.mail;
  m.view = 'list'; mailDrawShell();
  const box = $('#mail-items'); if (box) box.scrollTop = m.scroll || 0;
}

/* 폴더 이름: 기본 폴더 · 내가 만든 폴더 · contact@ 폴더 */
function mailFolderName(key) {
  const b = MAIL_FOLDERS.find((f) => f.id === key); if (b) return b.name;
  const s = MAIL_SHARED_FOLDERS.find((f) => f.id === key); if (s) return `contact@ ${s.name}`;
  return (ui.mail.tree || []).find((f) => f.id === key)?.name || '';
}
/* 메일이 든 폴더의 키. 전체 메일함 검색 결과는 parentFolderId로 찾고, 모르는 폴더면 null */
function mailKeyOf(x) {
  const m = ui.mail;
  if (!(m.q && m.qAll) || !x?.parentFolderId) return m.folder;
  const pid = x.parentFolderId;
  return Object.keys(m.fids).find((k) => m.fids[k] === pid) || ((m.tree || []).some((f) => f.id === pid) ? pid : null);
}
const mailWkOf = (x) => mailFid(mailKeyOf(x) || ''); // inbox·sentitems·drafts·junkemail·deleteditems, 그 밖의 폴더면 그 id

function mailDrawFolders() {
  const m = ui.mail;
  if (m.counts.inbox && typeof setMailCnt === 'function') setMailCnt(m.counts.inbox.unread);
  const nav = $('#mail-fnav'); if (!nav) return;
  const unreadView = m.folder === 'inbox' && m.filter === 'unread';
  const btn = (key, name, icon, depth) => {
    const c = m.counts[key], n = mailFid(key) === 'drafts' ? c?.total : c?.unread; // 스팸도 안 읽은 수(회색, 사용자 11/16)
    return `<button type="button" class="mail-f${depth ? ' sub' : ''} ${m.folder === key && !m.compose && !(key === 'inbox' && unreadView) ? 'on' : ''}" data-f="${esc(key)}">${icon}<span class="mail-fn">${mailBoxOf(key) === 'contact' ? '<span class="mail-fpre">contact@ </span>' : ''}${esc(name)}</span>${n ? `<span class="mail-fc">${n}</span>` : ''}</button>`;
  };
  // 받은편지함 바로 아래 '안 읽은 메일' = 받은편지함 + 보기 '안 읽은 메일'(사용자 11/12)
  const unreadBtn = `<button type="button" class="mail-f sub ${unreadView && !m.compose ? 'on' : ''}" data-f="inbox" data-flt="unread">${mi('env', 'sm')}<span class="mail-fn">안 읽은 메일</span></button>`;
  const tree = m.tree || [];
  const fk = (b) => `${b.dataset.f}|${b.dataset.flt || ''}`, a = document.activeElement, had = a && nav.contains(a) && a.dataset.f ? fk(a) : null; // 다시 그려도 보던 폴더 단추에 포커스
  nav.innerHTML = MAIL_FOLDERS.map((f) => btn(f.id, f.name, ico(f.icon, 'sm')) + (f.id === 'inbox' ? unreadBtn : '')).join('')
    + (tree.length ? `<div class="mail-fsep" role="separator"></div>${tree.map((f) => btn(f.id, f.name, mi('folder', 'sm'), f.depth)).join('')}` : '')
    + (m.sharedOk ? `<div class="mail-fgrp" role="separator" title="${MAIL_SHARED}">contact@</div>${MAIL_SHARED_FOLDERS.map((f) => btn(f.id, f.name, ico(f.icon, 'sm'))).join('')}` : '');
  nav.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', async () => {
    if (m.compose && !(await mailLeaveCompose())) return;
    mailFolderSet(m, b.dataset.f); m.sel = null; m.msg = null; m.q = ''; m.view = 'list'; m.scroll = 0;
    if (b.dataset.flt) m.filter = b.dataset.flt; else if (b.dataset.f === 'inbox' && m.filter === 'unread') m.filter = 'all';
    const q = $('#mail-q'); if (q) q.value = '';
    const flt = $('#mail-filter'); if (flt) flt.value = m.filter;
    mailDrawShell(); mailDrawFolders(); mailDrawPane(); mailLoadList();
  }));
  const fb = [...nav.querySelectorAll('[data-f]')];
  const cur = (had && fb.find((b) => fk(b) === had)) || nav.querySelector('[data-f].on') || fb[0];
  fb.forEach((b) => { b.tabIndex = b === cur ? 0 : -1; });
  if (had && cur) cur.focus();
  mailDrawCount(); mailDrawTitle();
}
/* 폴더 단추 줄: Tab은 한 번만 들르고 ↑↓(폰 가로 줄은 ←→) Home End로 옮김. 폴더를 열 때마다 메일을 받아 오므로 옮기기만 하고 Enter, Space로 연다 */
function mailFnavKey(e) {
  const b = e.target.closest?.('[data-f]'), nav = b?.parentElement;
  if (!b || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing) return;
  const k = e.key, fb = [...nav.querySelectorAll('[data-f]')].filter((x) => x.getClientRects().length), i = fb.indexOf(b);
  if (i < 0 || !['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(k)) return;
  e.preventDefault();
  const n = fb[k === 'Home' ? 0 : k === 'End' ? fb.length - 1 : (i + (k === 'ArrowDown' || k === 'ArrowRight' ? 1 : -1) + fb.length) % fb.length];
  fb.forEach((x) => { x.tabIndex = x === n ? 0 : -1; });
  n.focus(); n.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

/* 목록 제목과 검색 범위(이 폴더 / 전체 메일함). 범위 전환은 검색 중에만 보인다 */
function mailDrawTitle() {
  const m = ui.mail, t = $('#mail-ltitle'), sc = $('#mail-scope');
  const fl = MAIL_QF.find((f) => f.k === m.qf && f.k !== 'all')?.l;
  if (t) t.textContent = !m.q ? mailFolderName(m.folder) : m.qf === 'adv' ? '상세검색 결과' : fl ? `${fl} : ${m.q}` : `"${m.q}" 검색 결과`;
  if (!sc) return;
  sc.hidden = !m.q;
  sc.querySelectorAll('[data-scope]').forEach((b) => { const on = (b.dataset.scope === '1') === !!m.qAll; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
}

/* 본문 머리의 개수 알약: 안 읽음 / 전체 (임시보관함은 전체만) */
function mailDrawCount() {
  const el = $('#mail-cnt'); if (!el) return;
  const m = ui.mail, c = m.counts[m.folder], fid = mailFid(m.folder);
  if (!c || m.q) { el.hidden = true; return; }
  el.hidden = false;
  const n = (v) => Number(v || 0).toLocaleString('ko-KR');
  el.innerHTML = fid === 'drafts' || fid === 'sentitems' ? n(c.total) : `<b>${n(c.unread)}</b> / ${n(c.total)}`;
}

/* 체크한 메일 일괄 처리: read = 읽음 표시, delete = 지운편지함으로(지운편지함에선 영구 삭제) */
async function mailBulk(act) {
  const m = ui.mail, items = m.list.filter((x) => m.checked.has(x.id));
  if (!items.length) return;
  const purge = act === 'delete' && !(m.q && m.qAll) && mailFid(m.folder) === 'deleteditems';
  if (purge && !(await mailConfirm({ title: `${items.length}개를 영구 삭제할까요?`, rows: [], ok: '영구 삭제' }))) return;
  try {
    const p = (x) => mailMsgP(x.id, mailBoxX(x));
    if (act === 'read') {
      await Promise.all(items.map((x) => G.patch(p(x), { isRead: true })));
      items.forEach((x) => { x.isRead = true; });
    } else {
      const res = await Promise.all(items.map((x) => (purge ? G.del(p(x)) : G.post(`${p(x)}/move`, { destinationId: 'deleteditems' }))));
      m.list = m.list.filter((x) => !m.checked.has(x.id));
      if (purge) toast('삭제했습니다');
      else mailUndoToast(`${items.length > 1 ? `${items.length}개를 ` : ''}지운편지함으로 옮겼습니다`, items.map((x, i) => mailUndoItem(x, res[i])));
    }
    m.checked.clear();
    mailDrawList(); mailLoadCounts();
  } catch (e) { toast(e.message); mailLoadList(); }
}

/* 폴더별 개수와 실제 id. contact@는 열어 보고 권한이 없으면(403 등) 묶음을 숨긴 채 다시 묻지 않는다. 내가 만든 폴더 목록도 같이 새로 받는다 */
/* 보내는 중이거나 막 보낸 초안(2026-11-25 사용자 "보낼 때마다 임시보관함에 1 뜨는 것 없애줘").
   보내기는 초안을 만든 뒤 /send 하는데(답장·전달 초안, 큰 첨부 업로드 세션, 예약, contact@ 때문), Outlook이 보낸편지함으로 옮기기 전
   몇 초 동안 임시보관함에 남아 숫자와 목록에 잡혔다. 옮겨지면 id가 바뀌어 404가 되므로 그때 뺀다. 3분 넘게 남으면 진짜 초안으로 다시 센다 */
const MAIL_OUT = new Map(); // 초안 id → { key: 'drafts' | 'contact:drafts', box, at }
const mailOutAdd = (id, box) => { if (id) MAIL_OUT.set(id, { key: box === 'contact' ? 'contact:drafts' : 'drafts', box, at: Date.now() }); };
const mailOutIds = (key) => { // 그 임시보관함에서 뺄 초안 id: 막 보낸 것 + 지금 보내는 중인 쓰기 창 초안(첨부 올리는 동안 포함)
  const ids = new Set([...MAIL_OUT].filter(([, o]) => o.key === key).map(([id]) => id));
  const c = ui.mail?.compose;
  if (c?.sending && c.draftId && (c.box === 'contact' ? 'contact:drafts' : 'drafts') === key) ids.add(c.draftId);
  return ids;
};
const mailOutN = (key) => mailOutIds(key).size;
async function mailOutCheck() {
  await Promise.all([...MAIL_OUT].map(async ([id, o]) => {
    if (Date.now() - o.at > 180000) { MAIL_OUT.delete(id); return; }
    if (ui.mail.compose?.sending && ui.mail.compose.draftId === id) return; // 아직 보내는 중
    try { const x = await G.get(`${mailMsgP(id, o.box)}?$select=isDraft`); if (x && x.isDraft === false) MAIL_OUT.delete(id); }
    catch (e) { if (e.status === 404) MAIL_OUT.delete(id); }
  }));
}

/* 예약 메일 목록(사서함별). 임시보관함에서 제출 잠금이 걸린 것만 받는다 */
async function mailSchedLoad(boxes) {
  const m = ui.mail; m.sched = m.sched || {};
  await Promise.all(boxes.map(async (b) => {
    const q = new URLSearchParams({ $top: '50', $select: MAIL_LIST_SEL, $filter: MAIL_SCHED_FLT, $expand: MAIL_SCHED_EXP });
    try {
      const j = await G.get(`${mailRoot(b)}/mailFolders/drafts/messages?${q}`);
      m.sched[b] = j.value.map((x) => ({ ...x, _box: b, _sched: mailSchedAt(x) })).filter((x) => x._sched && !MAIL_OUT.has(x.id)) /* 바로 보내기로 막 보낸 복사본은 몇 초 잠겨 남는다 */.sort((a, z) => z._sched - a._sched);
    } catch { /* 못 받으면 지난 목록 그대로 */ }
  }));
}
const mailSchedList = (box) => ui.mail.sched?.[box] || [];
const mailSchedFind = (x) => (x?.isDraft ? mailSchedList(x._box || 'me').find((s) => s.id === x.id)?._sched || 0 : 0);

async function mailLoadCounts() {
  const m = ui.mail;
  try {
    const shared = m.sharedOk === false ? [] : MAIL_SHARED_FOLDERS;
    const keys = [...MAIL_FOLDERS, ...shared].map((f) => f.id);
    const res = await Promise.all(keys.map((k) => G.get(`${mailRoot(mailBoxOf(k))}/mailFolders/${encodeURIComponent(mailFid(k))}?$select=id,unreadItemCount,totalItemCount`).catch((e) => ({ err: e }))));
    keys.forEach((k, i) => { const r = res[i]; if (r && !r.err) { m.counts[k] = { unread: r.unreadItemCount, total: r.totalItemCount }; m.fids[k] = r.id; } });
    await mailOutCheck();
    for (const k of ['drafts', 'contact:drafts']) { const c = m.counts[k], n = mailOutN(k); if (c && n) c.total = Math.max(0, c.total - n); }
    await mailSchedLoad(shared.length ? ['me', 'contact'] : ['me']);
    for (const k of ['drafts', 'contact:drafts']) { const c = m.counts[k], n = mailSchedList(mailBoxOf(k)).length; if (c && n) c.total = Math.max(0, c.total - n); }
    const sr = res.slice(MAIL_FOLDERS.length);
    if (sr.some((r) => !r.err)) m.sharedOk = true;
    else if (sr.length && sr.every((r) => [400, 401, 403, 404].includes(r.err.status))) m.sharedOk = false; // 네트워크 오류면 다음에 다시
    await mailLoadTree();
    if (route() === 'mail') { mailDrawFolders(); mailFolderCheck(); }
  } catch { /* 개수는 없어도 된다 */ }
}

/* 기본 폴더 id (내가 만든 폴더와 가르기). 일시 오류가 있으면 null — 기본 폴더가 내 폴더로 섞여 보이지 않게 */
async function mailWkIds(box) {
  const m = ui.mail; m.wkIds = m.wkIds || {};
  if (m.wkIds[box]) return m.wkIds[box];
  const names = [...new Set(['inbox', ...MAIL_MOVE_WK.map((w) => w[0]), ...MAIL_HIDE_WK])];
  const ids = await Promise.all(names.map((k) => G.get(`${mailRoot(box)}/mailFolders/${k}?$select=id`).then((j) => j.id).catch((e) => (e.status === 404 ? null : undefined))));
  if (ids.includes(undefined) || !ids[0]) return null;
  return (m.wkIds[box] = new Map(names.map((k, i) => [k, ids[i]]).filter((x) => x[1])));
}

/* 내가 만든 폴더: 맨 위 폴더 중 기본 폴더가 아닌 것 + 받은편지함 아래 폴더, 그리고 그 아래 한 단계. 안 읽은 수도 같이 */
async function mailLoadTree() {
  const m = ui.mail, sel = '$select=id,displayName,childFolderCount,unreadItemCount,totalItemCount';
  const kids = (id) => G.get(`/me/mailFolders/${encodeURIComponent(id)}/childFolders?$top=100&${sel}`).then((j) => j.value);
  try {
    const [top, wk] = await Promise.all([G.get(`/me/mailFolders?$top=100&${sel}`).then((j) => j.value), mailWkIds('me')]);
    if (!wk) return;
    const known = new Set(wk.values()), inbox = top.find((f) => f.id === wk.get('inbox'));
    const lv0 = [...top.filter((f) => !known.has(f.id)), ...(inbox?.childFolderCount ? await kids(inbox.id) : [])];
    const subs = await Promise.all(lv0.map((f) => (f.childFolderCount ? kids(f.id).catch(() => []) : [])));
    const byName = (a, b) => String(a.displayName).localeCompare(String(b.displayName), 'ko');
    const tree = [];
    lv0.map((f, i) => [f, subs[i]]).sort((a, b) => byName(a[0], b[0])).forEach(([f, ch]) => {
      tree.push({ id: f.id, name: f.displayName, depth: 0 });
      ch.sort(byName).forEach((s) => tree.push({ id: s.id, name: s.displayName, depth: 1 }));
      [f, ...ch].forEach((x) => { m.counts[x.id] = { unread: x.unreadItemCount, total: x.totalItemCount }; });
    });
    m.tree = tree;
  } catch { /* 못 받으면 지난 목록 그대로 */ }
}

/* 기억해 둔 폴더가 없어졌거나(지운 폴더) 열 수 없으면(contact@ 권한 없음) 받은편지함으로 */
function mailFolderCheck() {
  const m = ui.mail, f = m.folder;
  const gone = mailBoxOf(f) === 'contact' ? m.sharedOk === false : !MAIL_FOLDERS.some((x) => x.id === f) && !!m.tree && !m.tree.some((x) => x.id === f);
  if (!gone || m.compose) return;
  mailFolderSet(m, 'inbox'); m.sel = null; m.msg = null; m.view = 'list';
  mailDrawShell(); mailDrawFolders(); mailDrawPane(); mailLoadList();
}

/* 목록은 페이지 번호로(2026-11-16 사용자: '더 보기' 말고 1, 2, 3, 4 페이지). 한 페이지 MAIL_PAGE통.
   보통 목록은 $skip으로 아무 페이지나 바로 가고 전체 수는 @odata.count(없으면 폴더 숫자),
   검색($search는 $skip을 못 씀)은 받은 다음 페이지 주소(m.qPages)로만 이어 간다 */
const MAIL_PAGE = 50;
async function mailLoadList(page) {
  const m = ui.mail;
  const box = $('#mail-items'); if (!box) return;
  mailDrawTitle();
  mailDrawCount();
  // 늦게 온 이전 요청(다른 폴더·검색·보기, 다른 페이지)이 새 목록을 덮지 않게 마지막 요청만 반영
  const my = (m.listSeq = (m.listSeq || 0) + 1), key = [m.folder, m.q, m.qk, m.filter, !!m.qAll].join('\n');
  const mb = mailBoxOf(m.folder);
  const same = m.listKey === undefined || m.listKey === key; // 같은 목록을 다시 읽을 땐(삭제·새로고침) 보던 페이지 그대로
  if (!same || !m.qPages) { m.qPages = []; m.total = null; }
  let pg = Number.isInteger(page) ? page : same ? m.page || 1 : 1;
  if (m.q && pg > 1 && !m.qPages?.[pg - 1]) pg = 1; // 검색은 이어 받은 페이지만 갈 수 있다
  m.page = pg; viewSet('mail.page', pg);
  m.list = []; m.next = null; m.checked.clear(); m.listKey = key; m.offline = null; mailDrawOff(); box.classList.remove('off'); box.innerHTML = '<li class="empty">불러오는 중…</li>'; box.scrollTop = 0;
  m.loading = true;
  // 메일을 열거나 폴더를 옮기면 지난번 목록을 바로 그리고, 받은 목록으로 바꾼다(12/29 사용자 "메일로 넘어오면 반응 느리네": 받는 0.3초 동안 빈 화면).
  // 임시보관함, 보낸편지함은 예약 메일을 따로 걸러야 해서 빼고, 새로고침 단추는 전처럼 '불러오는 중'
  const warm = (m.warm || !same) && pg === 1 && !m.q && m.filter === 'all' && !['drafts', 'sentitems'].includes(mailFid(m.folder)) ? mailCacheGet(m.folder) : null;
  m.warm = false;
  if (warm?.items.length) { m.list = warm.items.map((x) => ({ ...x, _box: mb })); mailDrawList(); }
  const flt = $('#mail-filter'); if (flt) flt.disabled = !!m.q; // $search 는 $filter 와 같이 못 쓴다
  try {
    let url;
    if (m.q && pg > 1) url = m.qPages[pg - 1];
    else {
      const q = new URLSearchParams({ $top: String(MAIL_PAGE), $select: MAIL_LIST_SEL });
      if (m.q) q.set('$search', `"${m.qk || mailKqlEsc(m.q)}"`); // $search 는 $orderby·$filter 와 함께 못 쓴다 (관련도 순). 칸별 검색은 from:, to:, subject:, body: KQL
      else {
        const dateKey = { sentitems: 'sentDateTime', drafts: 'lastModifiedDateTime' }[mailFid(m.folder)] || 'receivedDateTime';
        q.set('$orderby', `${dateKey} desc`);
        // $filter 와 $orderby 를 같이 쓰려면 정렬 속성이 $filter 맨 앞에 있어야 한다 (Graph 제약)
        const extra = { unread: 'isRead eq false', att: 'hasAttachments eq true' }[m.filter];
        if (extra) q.set('$filter', `${dateKey} ge 1900-01-01T00:00:00Z and ${extra}`);
        q.set('$count', 'true');
        if (pg > 1) q.set('$skip', String((pg - 1) * MAIL_PAGE));
        if (mailFid(m.folder) === 'drafts') q.set('$expand', MAIL_SCHED_EXP); // 예약 메일은 임시보관함에서 빼고 보낸편지함 위에
      }
      // 전체 메일함 검색은 폴더와 무관하게 그 사서함 전체(/messages)에서 찾는다
      url = m.q && m.qAll ? `${mailRoot(mb)}/messages?${q}` : `${mailRoot(mb)}/mailFolders/${encodeURIComponent(mailFid(m.folder))}/messages?${q}`;
    }
    const schedP = mailFid(m.folder) === 'sentitems' && !m.q && pg === 1 ? mailSchedLoad([mb]) : null; // 보낸편지함 맨 위 예약 메일, 목록과 같이 받는다
    let j;
    try { j = await G.get(url); } catch (e) { // 전체 수($count)를 못 받는 경우에도 목록은 보이게
      if (e.status !== 400 || !url.includes('%24count=true')) throw e;
      j = await G.get(url.replace('&%24count=true', ''));
    }
    if (my !== m.listSeq || m.listKey !== key || route() !== 'mail') return;
    // 지운 뒤 마지막 페이지가 비었으면 앞 페이지로
    if (!j.value.length && pg > 1 && !m.q) { m.loading = false; mailLoadList(pg - 1); return; }
    j.value.forEach((x) => { x._box = mb; });
    const fid = mailFid(m.folder);
    if (fid === 'drafts' && !m.q) { const out = mailOutIds(m.folder); if (out.size) j.value = j.value.filter((x) => !out.has(x.id)); }
    let nSched = 0;
    if (fid === 'drafts' && !m.q) { const n0 = j.value.length; j.value = j.value.filter((x) => !mailSchedAt(x)); nSched = n0 - j.value.length; }
    if (m.q) j.value.forEach((x) => { x._sched = mailSchedFind(x); }); // 검색 결과의 예약 메일도 읽기 전용으로 연다
    let top = [];
    if (schedP) {
      await schedP;
      if (my !== m.listSeq || m.listKey !== key || route() !== 'mail') return;
      top = mailSchedList(mb).filter((x) => (m.filter === 'unread' ? false : m.filter === 'att' ? x.hasAttachments : true));
    }
    m.list = [...top, ...j.value];
    m.checked.forEach((id) => { if (!m.list.some((x) => x.id === id)) m.checked.delete(id); }); // 지난 목록에서 체크했는데 그새 없어진 메일
    m.next = j['@odata.nextLink'] || null;
    if (m.q) { m.qPages[pg] = m.next; m.total = null; }
    else {
      const c = m.counts[m.folder];
      m.total = Number.isFinite(j['@odata.count']) ? j['@odata.count'] : m.filter === 'all' && c ? c.total : m.filter === 'unread' && c ? c.unread : null;
      if (Number.isFinite(j['@odata.count']) && fid === 'drafts') m.total = Math.max(0, m.total - mailOutN(m.folder) - Math.max(nSched, mailSchedList(mb).length));
    }
    mailDrawList();
    if (pg === 1 && !m.q && m.filter === 'all') mailCacheSave(m.folder, j.value);
  } catch (e) {
    if (my !== m.listSeq || !box.isConnected) return;
    m.list = [];
    // 서버 장애·네트워크 오류: 이 기기에 저장해 둔 마지막 목록을 읽기 전용으로. 로그인 만료(401)는 그대로 알린다
    const c = pg === 1 && !m.q && mailIsDown(e) ? mailCacheGet(m.folder) : null;
    const items = (c?.items || []).filter((x) => (m.filter === 'unread' ? !x.isRead : m.filter === 'att' ? x.hasAttachments : true));
    if (c && items.length) {
      m.list = items.map((x) => ({ ...x, _box: mb, _off: true })); m.next = null; m.offline = { at: c.at };
      mailDrawOff(); mailDrawList();
    } else box.innerHTML = `<li class="empty">${esc(errShow(e.message))}</li>`;
  } finally { if (my === m.listSeq) m.loading = false; }
}

// 페이지 번호 줄: ‹ 1 … 10 ›(10개씩 묶어 보이고, ‹ ›는 앞뒤 페이지). 전체 수를 모르면(검색·첨부 보기) 다음 페이지가 있을 때까지만
function mailPager() {
  const m = ui.mail, pg = m.page || 1;
  if (m.offline) return '';
  const last = m.total != null ? Math.max(1, Math.ceil(m.total / MAIL_PAGE)) : m.next ? pg + 1 : pg;
  if (last <= 1) return '';
  const start = Math.floor((pg - 1) / 10) * 10 + 1, end = Math.min(last, start + 9);
  const b = (n, label, aria, on) => `<button type="button" class="mail-pg${on ? ' on' : ''}" data-pg="${n}"${on ? ' aria-current="page"' : ''}${aria ? ` aria-label="${aria}"` : ''}>${label}</button>`;
  const nums = []; for (let n = start; n <= end; n++) nums.push(b(n, n, '', n === pg));
  return `<li class="mail-pager"><nav aria-label="페이지">${pg > 1 ? b(pg - 1, '‹', '이전 페이지') : '<span class="mail-pg off">‹</span>'}${nums.join('')}${pg < last ? b(pg + 1, '›', '다음 페이지') : '<span class="mail-pg off">›</span>'}</nav></li>`;
}

function mailDrawList() {
  const m = ui.mail, box = $('#mail-items'); if (!box) return;
  const allQ = !!(m.q && m.qAll);
  mailDrawBulk();
  box.classList.toggle('off', !!m.offline); // 저장해 둔 목록: 체크·별 표시 없이 읽기만
  const ckAll = $('#mail-ckall'); if (ckAll) ckAll.disabled = !!m.offline;
  mailCacheKeep();
  if (!m.list.length) { box.innerHTML = `<li class="empty">${m.q ? '검색 결과 없음' : '메일 없음'}</li>`; return; }
  box.classList.toggle('has-sched', m.list.some((x) => x._sched));
  box.innerHTML = m.list.map((x) => {
    const wk = mailWkOf(x), toSide = wk === 'sentitems' || wk === 'drafts';
    if (x._sched) return mailSchedRow(x, allQ ? mailFolderName(mailBoxX(x) === 'contact' ? 'contact:sentitems' : 'sentitems') : ''); // 검색에서도 보낸편지함 메일로
    const fl = allQ ? mailFolderName(mailKeyOf(x)) : ''; // 전체 메일함 검색: 어느 폴더 메일인지
    const who = toSide ? (x.toRecipients || []).map(mailWho).join(', ') || '(받는 사람 없음)' : mailWho(x.from) || '(보낸 사람 없음)';
    const unread = !x.isRead && !toSide, flagged = x.flag?.flagStatus === 'flagged';
    const iso = toSide ? x.sentDateTime || x.lastModifiedDateTime || x.receivedDateTime : x.receivedDateTime;
    return `<li class="mail-item ${unread ? 'unread' : ''} ${m.sel === x.id ? 'on' : ''} ${m.checked.has(x.id) ? 'ck' : ''}" data-id="${esc(x.id)}" tabindex="0">
      <input type="checkbox" class="check mail-ck" data-ck="${esc(x.id)}" ${m.checked.has(x.id) ? 'checked' : ''} aria-label="${esc(x.subject || '(제목 없음)')} 선택">
      <button type="button" class="mail-lstar ${flagged ? 'on' : ''}" data-star="${esc(x.id)}" aria-pressed="${flagged}" aria-label="중요 표시">${mi('star')}</button>
      <span class="mail-st ${unread ? 'unread' : ''}" title="${unread ? '안 읽음' : '읽음'}">${mi(unread ? 'env' : 'envo')}</span>
      <div class="mail-r1"><span class="mail-who">${x.isDraft && wk === 'drafts' ?'<span class="mail-draft">임시</span>' : ''}${esc(who)}</span><span class="mail-tm"><span class="m">${mailTime(iso)}</span><span class="d">${mailTimeD(iso)}</span></span></div>
      <span class="mail-lclip">${x.hasAttachments ? `<span title="첨부">${ico('clip', 'sm')}</span>` : ''}</span>
      <div class="mail-subj">${x.hasAttachments ? `<span class="mail-clip" title="첨부">${ico('clip', 'sm')}</span>` : ''}${fl ? `<span class="mail-fl">${esc(fl)}</span>` : ''}<span class="mail-subj-t">${esc(x.subject || '(제목 없음)')}</span></div>
      <div class="mail-pv">${esc(mailPvTxt(x))}</div></li>`;
  }).join('') + mailPager();
  box.querySelectorAll('[data-id]').forEach((li) => {
    li.addEventListener('click', (e) => {
      if (e.target.closest('.mail-ck, .mail-lstar, .mail-sx')) return;
      mailOpen(li.dataset.id);
    });
    li.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === li) { e.preventDefault(); mailOpen(li.dataset.id); } }); // 키보드로 열기
  });
  box.querySelectorAll('[data-unsched]').forEach((b) => b.addEventListener('click', () => {
    const x = m.list.find((i) => i.id === b.dataset.unsched); if (x) mailUnsched(x);
  }));
  box.querySelectorAll('[data-sendnow]').forEach((b) => b.addEventListener('click', () => {
    const x = m.list.find((i) => i.id === b.dataset.sendnow); if (x) mailSendNow(x);
  }));
  // Shift를 누른 채 체크하면 마지막으로 누른 메일부터 여기까지 같은 상태로(Gmail·Outlook처럼, 2026-11-10 사용자)
  box.querySelectorAll('[data-ck]').forEach((ck) => {
    ck.addEventListener('mousedown', (e) => { if (e.shiftKey) e.preventDefault(); }); // Shift 클릭에 글자 선택이 같이 잡히지 않게
    ck.addEventListener('click', (e) => {
      const ids = m.list.filter((x) => !x._sched).map((x) => x.id), to = ids.indexOf(ck.dataset.ck), from = e.shiftKey ? ids.indexOf(m.ckAnchor) : -1;
      const range = from < 0 ? [ck.dataset.ck] : ids.slice(Math.min(from, to), Math.max(from, to) + 1);
      range.forEach((id) => {
        if (ck.checked) m.checked.add(id); else m.checked.delete(id);
        const li = box.querySelector(`[data-id="${CSS.escape(id)}"]`); if (!li) return;
        li.classList.toggle('ck', ck.checked); li.querySelector('.mail-ck').checked = ck.checked;
      });
      m.ckAnchor = ck.dataset.ck;
      mailDrawBulk();
    });
  });
  box.querySelectorAll('[data-star]').forEach((b) => b.addEventListener('click', async () => {
    const x = m.list.find((i) => i.id === b.dataset.star); if (!x) return;
    const on = !b.classList.contains('on');
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
    try { await G.patch(mailMsgP(x.id, mailBoxX(x)), { flag: { flagStatus: on ? 'flagged' : 'notFlagged' } }); x.flag = { flagStatus: on ? 'flagged' : 'notFlagged' }; mailCacheKeep(); }
    catch (err) { b.classList.toggle('on', !on); b.setAttribute('aria-pressed', String(!on)); toast(err.message); }
  }));
  box.querySelectorAll('[data-pg]').forEach((b) => b.addEventListener('click', () => { if (!m.loading) mailLoadList(Number(b.dataset.pg)); }));
}

/* 예약 메일 한 줄: 체크·별 없이 '예약' 표시, 시각 칸은 예약 시각, 맨 오른쪽 '취소' */
function mailSchedRow(x, fl) {
  const m = ui.mail, who = (x.toRecipients || []).map(mailWho).join(', ') || '(받는 사람 없음)', d = new Date(x._sched), iso = d.toISOString();
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`, mt = d.toDateString() === new Date().toDateString() ? hm : `${d.getMonth() + 1}/${d.getDate()} ${hm}`; // 폰도 예약 시각까지
  return `<li class="mail-item sched ${m.sel === x.id ? 'on' : ''}" data-id="${esc(x.id)}" tabindex="0">
      <span class="mail-ck"></span><span class="mail-lstar"></span>
      <span class="mail-st" title="예약">${ico('clock', 'sm')}</span>
      <div class="mail-r1"><span class="mail-who"><span class="mail-draft sched">예약</span>${esc(who)}</span><span class="mail-tm"><span class="m">${mt}</span><span class="d">${mailTimeD(iso)}</span></span></div>
      <span class="mail-lclip">${x.hasAttachments ? `<span title="첨부">${ico('clip', 'sm')}</span>` : ''}</span>
      <div class="mail-subj">${x.hasAttachments ? `<span class="mail-clip" title="첨부">${ico('clip', 'sm')}</span>` : ''}${fl ? `<span class="mail-fl">${esc(fl)}</span>` : ''}<span class="mail-subj-t">${esc(x.subject || '(제목 없음)')}</span></div>
      <div class="mail-pv">${esc(mailPvTxt(x))}</div>
      ${x._sched > Date.now() ? `<span class="mail-sx"><button type="button" class="mail-unsched now" data-sendnow="${esc(x.id)}">바로 보내기</button><button type="button" class="mail-unsched" data-unsched="${esc(x.id)}">취소</button></span>` : '<span class="mail-sx"></span>'}</li>`;
}

/* 예약 취소: 잠긴 원본은 옮길 수 없어(500) 지운편지함에 복사하고 원본을 지운다. 복사본은 예약 시각을 지난 시각으로 덮어 다시 꺼내 보내도 다시 예약되지 않게 */
async function mailUnsched(x) {
  const m = ui.mail, box = mailBoxX(x);
  if (!x._sched || x._sched <= Date.now()) return toast('이미 보내는 중입니다');
  const ok = await mailConfirm({ title: '예약을 취소하고 삭제할까요?', rows: [['받는 사람', mailAddrList(x.toRecipients)], ['제목', x.subject || '(제목 없음)'], ['예약', mailFullTime(new Date(x._sched).toISOString())]], ok: '삭제', no: '닫기' });
  if (!ok) return;
  let cp = null;
  try {
    cp = await G.post(`${mailMsgP(x.id, box)}/copy`, { destinationId: 'deleteditems' });
    await G.patch(mailMsgP(cp.id, box), { singleValueExtendedProperties: [{ id: 'SystemTime 0x3FEF', value: MAIL_SCHED_OFF }] });
    await G.post(`${mailMsgP(x.id, box)}/permanentDelete`, {}, { type: 'none' });
  } catch (e) {
    if (cp) G.del(mailMsgP(cp.id, box)).catch(() => {}); // 원본이 그대로면 복사본은 남기지 않는다
    return toast(e.status === 404 ? '이미 보냈거나 취소된 메일입니다' : e.message);
  }
  if (m.sched?.[box]) m.sched[box] = m.sched[box].filter((s) => s.id !== x.id);
  m.list = m.list.filter((i) => i.id !== x.id);
  if (m.sel === x.id) { m.sel = null; m.msg = null; m.view = 'list'; mailDrawShell(); mailDrawPane(); }
  mailDrawList(); mailLoadCounts();
  toast('예약을 취소하고 지운편지함으로 옮겼습니다');
}

/* 바로 보내기(2026-11-26 사용자 "지금 보내기 버튼 같은 거", 같은 날 이름은 "바로 보내기"): 잠긴 원본은 예약 시각을 못 바꾸므로(403) 취소와 같이 복사본을 만들어 예약 시각을 지난 시각으로 덮고 보낸다.
   두 번 나가지 않게 원본을 먼저 지운 뒤 복사본을 보낸다. 원본을 못 지우면 복사본을 지우고 멈추고, 보내기만 실패하면 복사본은 보통 초안으로 임시보관함에 남는다 */
async function mailSendNow(x) {
  const m = ui.mail, box = mailBoxX(x);
  if (!x._sched || x._sched <= Date.now()) return toast('이미 보내는 중입니다');
  const ok = await mailConfirm({ title: '바로 보낼까요?', rows: [['받는 사람', mailAddrList(x.toRecipients)], ['제목', x.subject || '(제목 없음)'], ['예약', mailFullTime(new Date(x._sched).toISOString())]], ok: '보내기', no: '닫기' });
  if (!ok) return;
  let cp = null;
  try {
    cp = await G.post(`${mailMsgP(x.id, box)}/copy`, { destinationId: 'drafts' });
    mailOutAdd(cp.id, box); // 보내는 동안 임시보관함 숫자에 잡히지 않게
    await G.patch(mailMsgP(cp.id, box), { singleValueExtendedProperties: [{ id: 'SystemTime 0x3FEF', value: MAIL_SCHED_OFF }] });
    await G.post(`${mailMsgP(x.id, box)}/permanentDelete`, {}, { type: 'none' });
  } catch (e) {
    if (cp) { MAIL_OUT.delete(cp.id); G.del(mailMsgP(cp.id, box)).catch(() => {}); }
    return toast(e.status === 404 ? '이미 보냈거나 취소된 메일입니다' : e.message);
  }
  if (m.sched?.[box]) m.sched[box] = m.sched[box].filter((s) => s.id !== x.id);
  m.list = m.list.filter((i) => i.id !== x.id);
  if (m.sel === x.id) { m.sel = null; m.msg = null; m.view = 'list'; mailDrawShell(); mailDrawPane(); }
  mailDrawList();
  try {
    await G.post(`${mailMsgP(cp.id, box)}/send`, {}, { type: 'none' });
    toast('보냈습니다');
  } catch (e) {
    MAIL_OUT.delete(cp.id);
    toast(`보내지 못해 임시보관함에 남겨 두었습니다: ${e.message}`);
  }
  mailLoadCounts();
  for (const t of [3000, 10000]) setTimeout(() => { if (route() === 'mail' && mailFid(ui.mail.folder) === 'sentitems' && !ui.mail.compose && !ui.mail.sel) mailLoadList(); }, t); // 보낸 메일이 보낸편지함에 보통 줄로 보이게
}

/* 도구 줄: 체크한 게 있으면 일괄 작업 버튼을 보인다 */
function mailDrawBulk() {
  const m = ui.mail, n = m.checked.size;
  const bulk = $('#mail-bulk'), all = $('#mail-ckall');
  if (bulk) { bulk.hidden = !n; $('#mail-bulk-n').textContent = `${n}개 선택`; }
  const tot = m.list.filter((x) => !x._sched).length;
  if (all) { all.checked = !!n && n === tot; all.indeterminate = !!n && n < tot; }
}

async function mailOpen(id) {
  const m = ui.mail;
  if (m.compose && !(await mailLeaveCompose())) return;
  const item = m.list.find((x) => x.id === id), mb = mailBoxX(item), p = mailMsgP(id, mb);
  const box = $('#mail-items'); if (box && m.view !== 'read') m.scroll = box.scrollTop; // ← 목록으로 돌아올 때 같은 위치
  if (item?._off) { m.sel = id; m.msg = null; m.atts = []; m.view = 'read'; mailDrawShell(); mailDrawList(); mailDrawPane(); return; } // 저장해 둔 목록: 본문 없음
  if (mailWkOf(item) === 'drafts' && item?.isDraft && !item._sched) return mailOpenCompose({ mode: 'draft', id, box: mb });
  m.sel = id; m.msg = null; m.atts = []; m.view = 'read';
  m.remote = mailWkOf(item) !== 'junkemail'; // 외부 이미지는 기본으로 보여 주고(사용자 11/9), 스팸 메일함만 막아 둔다(추적 이미지)
  const folder = mailKeyOf(item); // 안 읽음 개수는 연 폴더 기준 (읽음 처리 응답 전에 폴더를 옮겨도)
  mailDrawShell(); mailDrawList(); mailDrawPane();
  try {
    const [msg, atts] = await Promise.all([
      G.get(`${p}?$select=id,subject,from,toRecipients,ccRecipients,bccRecipients,receivedDateTime,sentDateTime,body,hasAttachments,isRead,isDraft,webLink,flag,parentFolderId`),
      G.get(`${p}/attachments?$select=id,name,size,contentType,isInline`).then((r) => r.value).catch(() => []),
    ]);
    if (m.sel !== id) return;
    msg._box = mb; msg._sched = item?._sched || 0; // 예약 메일은 읽기 전용(열어 저장하면 예약이 풀리는지 알 수 없어 고치기 막음)
    // 본문 속 cid: 이미지(서명 로고 등)는 첨부에서 꺼내 data: 주소로 바꾼다. 본문에 실제로 쓰인 것만 첨부 목록에서 숨긴다
    const used = new Set();
    if (msg.body?.contentType === 'html' && /cid:/i.test(msg.body.content)) {
      // 인라인 첨부 먼저, 남은 cid:가 있으면 isInline이 false로 온 그림 첨부도 본다(폰에서 붙인 명함 사진 등, 12/04)
      const cidsLeft = () => [...new Set(msg.body.content.match(/cid:[^"'\s)>]+/gi) || [])];
      const put = (a, cid, f) => {
        msg.body.content = msg.body.content.split(`cid:${cid}`).join(`data:${mailPvImgType(f) || f.contentType || 'image/png'};base64,${f.contentBytes}`);
        used.add(a.id);
      };
      const loose = [];
      for (const a of [...atts.filter((x) => x.isInline && x.size < MAIL_MAX_ATTACH), ...atts.filter((x) => !x.isInline && mailPvKind(x) === 'img' && x.size < MAIL_CID_MAX)]) {
        if (!a.isInline && !cidsLeft().length) break;
        try {
          const full = await G.get(`${p}/attachments/${encodeURIComponent(a.id)}`);
          const cid = String(full.contentId || '').replace(/^<|>$/g, '');
          if (cid && full.contentBytes && msg.body.content.includes(`cid:${cid}`)) put(a, cid, full);
          else if (!a.isInline && !cid && full.contentBytes) loose.push([a, full]);
        } catch { /* 이미지 하나 실패해도 본문은 보인다 */ }
      }
      // contentId 없는 그림 첨부가 하나뿐이고 못 찾은 cid:도 하나면 그것으로 채운다
      const left = cidsLeft();
      if (left.length === 1 && loose.length === 1) put(loose[0][0], left[0].slice(4), loose[0][1]);
    }
    if (m.sel !== id) return;
    m.msg = msg; m.atts = atts.filter((a) => !used.has(a.id));
    mailDrawPane();
    if (!msg.isRead) {
      G.patch(p, { isRead: true }).then(() => {
        if (typeof pushNotifClose === 'function') pushNotifClose(id); // 이 메일의 폰 알림·아이콘 숫자도 바로 지운다(push.js)
        const it = m.list.find((x) => x.id === id) || item;
        if (msg.isRead || (it && it.isRead)) return; // 그새 다른 데서 읽음 처리했으면 개수를 또 빼지 않는다
        msg.isRead = true; if (it) it.isRead = true;
        const c = m.counts[folder]; if (c && c.unread) c.unread -= 1;
        if (route() === 'mail') { mailDrawList(); mailDrawFolders(); }
      }).catch(() => {});
    }
  } catch (e) {
    const p = $('#mail-pane'); if (p) p.innerHTML = `<div class="empty">${esc(errShow(e.message))}</div>`;
  }
}

/* 메일 화면 전용 아이콘 (index.html 공용 심볼에 없는 것) */
const MAIL_ICONS = {
  more: '<circle cx="12" cy="5.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="18.5" r="1.2" fill="currentColor" stroke="none"/>',
  star: '<path d="m12 4 2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 16.4l-4.8 2.5.9-5.4-3.9-3.8 5.4-.8z"/>',
  down: '<path d="m7 10 5 5 5-5"/>',
  plusc: '<circle cx="12" cy="12" r="8"/><path d="M12 8.5v7M8.5 12h7"/>',
  camera: '<path d="M4.5 8.5h3l1.5-2.5h6l1.5 2.5h3v10h-15z"/><circle cx="12" cy="13" r="3.2"/>',
  dl: '<path d="M12 4.5v10M8 10.5l4 4 4-4M5 19.5h14"/>',
  doc: '<path d="M7 3.5h7l4 4v13H7z"/><path d="M14 3.5v4h4"/>',
  env: '<rect x="3.5" y="6" width="17" height="12" rx="1.5"/><path d="m4 7 8 6 8-6"/>', // 안 읽음: 닫힌 봉투
  envo: '<path d="M3.5 10.5 12 5l8.5 5.5V18a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z"/><path d="m4 11 8 5.5 8-5.5"/>', // 읽음: 열린 봉투
  caret: '<path d="M7 10h10l-5 6z" fill="currentColor" stroke="none"/>',
  up: '<path d="m7 14 5-5 5 5"/>',
  list: '<path d="M9 7h11M9 12h11M9 17h11M4.5 7h.01M4.5 12h.01M4.5 17h.01"/>',
  pc: '<rect x="3.5" y="4.5" width="17" height="11" rx="1.5"/><path d="M9 19.5h6M12 15.5v4"/>',
  starx: '<path d="m12 4 2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 16.4l-4.8 2.5.9-5.4-3.9-3.8 5.4-.8z"/><path d="M4 4l16 16"/>',
  src: '<path d="m9 8-4 4 4 4M15 8l4 4-4 4"/>',
  ul: '<path d="M10 7h10M10 12h10M10 17h10"/><circle cx="5.5" cy="7" r="1.2" fill="currentColor" stroke="none"/><circle cx="5.5" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="5.5" cy="17" r="1.2" fill="currentColor" stroke="none"/>',
  ol: '<path d="M10 7h10M10 12h10M10 17h10M4.5 5.5 6 5v4M4.5 14h2l-2 3.5h2"/>',
  alignL: '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>',
  alignC: '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>',
  alignR: '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>',
  outdent: '<path d="M4 6h16M11 10h9M11 14h9M4 18h16M7.5 9.5 4.5 12l3 2.5"/>',
  indent: '<path d="M4 6h16M11 10h9M11 14h9M4 18h16M4.5 9.5l3 2.5-3 2.5"/>',
  link: '<path d="M10.5 13.5a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-1 1"/><path d="M13.5 10.5a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l1-1"/>',
  hr: '<path d="M4 12h16"/>',
  image: '<rect x="4" y="5" width="16" height="14" rx="1.5"/><circle cx="9" cy="10" r="1.5"/><path d="m4.5 17 4.5-4.5 3 3 2.5-2.5 5 5"/>',
  undo: '<path d="M9 6 5 10l4 4"/><path d="M5 10h9.5a4.5 4.5 0 0 1 0 9H11"/>',
  redo: '<path d="m15 6 4 4-4 4"/><path d="M19 10H9.5a4.5 4.5 0 0 0 0 9H13"/>',
  clear: '<path d="M5 7V5h12v2M11 5 8 19M5 19h6M15 13l5 5M20 13l-5 5"/>',
  close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  marker: '<path d="m14.5 4.5 4 4-7.5 7.5H7v-4z"/><path d="M5 19.5h5"/>',
  table: '<rect x="4" y="5" width="16" height="14" rx="1.5"/><path d="M4 10h16M4 14.5h16M9.5 5v14M14.5 5v14"/>',
  rowUp: '<rect x="4" y="11" width="16" height="8" rx="1"/><path d="M12 3.5v5M9.5 6h5"/>',
  rowDown: '<rect x="4" y="5" width="16" height="8" rx="1"/><path d="M12 15.5v5M9.5 18h5"/>',
  colLeft: '<rect x="11" y="4" width="8" height="16" rx="1"/><path d="M3.5 12h5M6 9.5v5"/>',
  colRight: '<rect x="5" y="4" width="8" height="16" rx="1"/><path d="M15.5 12h5M18 9.5v5"/>',
  rowDel: '<rect x="4" y="8" width="16" height="8" rx="1"/><path d="M9.5 12h5"/>',
  colDel: '<rect x="8" y="4" width="8" height="16" rx="1"/><path d="M10 12h4"/>',
  cell: '<rect x="4" y="5" width="16" height="14" rx="1.5"/><path d="M4 12h16M12 5v14"/><path d="M4.5 5.5h7v6h-7z" fill="currentColor" stroke="none" opacity=".35"/>',
  tableDel: '<rect x="4" y="5" width="16" height="14" rx="1.5"/><path d="M9 9.5l6 5M15 9.5l-6 5"/>',
  tblFit: '<rect x="8" y="5" width="8" height="14" rx="1.5"/><path d="M2.5 12h3.5M4.5 10.5 6 12l-1.5 1.5M21.5 12H18M19.5 10.5 18 12l1.5 1.5"/>',
  tblFull: '<rect x="3.5" y="5" width="17" height="14" rx="1.5"/><path d="M7.5 12h9M9.5 10l-2 2 2 2M14.5 10l2 2-2 2"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  folder: '<path d="M3.5 7a1.5 1.5 0 0 1 1.5-1.5h4.2l2 2.2H19a1.5 1.5 0 0 1 1.5 1.5v8.3A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z"/>',
};
const mi = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${MAIL_ICONS[n]}</svg>`;
// 첨부 앞 아이콘: 아는 종류는 파일함과 같은 글자 배지(app.js fileIcon), 그 밖은 문서 아이콘
const mailFic = (name, bare) => (fileKind(name) ? fileIcon(name, 'sm') : bare ? mi('doc') : `<span class="mail-fic">${mi('doc')}</span>`);
function mailDateLine(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}<span>${WD[d.getDay()]}요일</span>${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
/* 폰용 동작 목록(바텀시트). 고른 항목의 k, 닫으면 null */
function mailSheet(items) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'mail-modal mail-sheet-wrap';
    wrap.innerHTML = `<div class="mail-dialog mail-sheet" role="menu">${items.map((it) => `<button type="button" role="menuitem" data-k="${it.k}">${esc(it.label)}</button>`).join('')}<button type="button" class="mail-sheet-x" data-k="">닫기</button></div>`;
    const done = (v, viaBack) => { if (!wrap.isConnected) return; wrap.remove(); document.removeEventListener('keydown', onKey); if (viaBack !== true) off(); resolve(v); };
    const onKey = (e) => { if (e.key === 'Escape') done(null); };
    const off = pushLayer(() => done(null, true), () => done(null, true));
    wrap.addEventListener('click', (e) => { if (e.target === wrap) return done(null); const b = e.target.closest('[data-k]'); if (b) done(b.dataset.k || null); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(wrap);
  });
}

function mailDrawPane() {
  const m = ui.mail, pane = $('#mail-pane'); if (!pane) return;
  if (m.compose) return mailDrawCompose();
  if (!m.sel) { pane.innerHTML = `<div class="mail-blank">${ico('mail', 'lg')}<span>메일을 선택하세요</span></div>`; return; }
  const off = !m.msg && m.list.find((i) => i.id === m.sel && i._off);
  if (off) return mailDrawOffPane(off);
  if (!m.msg) { pane.innerHTML = '<div class="empty">불러오는 중…</div>'; return; }
  const x = m.msg, html = x.body?.contentType === 'html' ? mailPixelStrip(x.body.content, true) : `<pre>${esc(x.body?.content || '')}</pre>`;
  const hasRemote = /<img[^>]+src\s*=\s*["']?\s*https?:|url\(\s*["']?\s*https?:/i.test(html);
  const inTrash = mailWkOf(x) === 'deleteditems';
  const sched = x._sched || 0, schedIso = sched ? new Date(sched).toISOString() : ''; // 예약 메일: 읽기만, 도구는 목록·예약 취소·인쇄
  const flagged = x.flag?.flagStatus === 'flagged';
  const fromName = x.from?.emailAddress?.name || x.from?.emailAddress?.address || '(보낸 사람 없음)';
  const big = mailBigFiles(html), attN = m.atts.length + big.length;
  const attTotal = [...m.atts, ...big].reduce((s, a) => s + (a.size || 0), 0);
  const bigTag = (b) => `<span class="mail-big${b.expired ? ' x' : ''}">${b.expired ? '기한 지남' : `대용량${b.exp ? ` ~${b.exp.slice(5)}` : ''}`}</span>`;
  const idx = m.list.findIndex((i) => i.id === x.id);
  const prevId = idx > 0 ? m.list[idx - 1].id : null, nextId = idx >= 0 && idx < m.list.length - 1 ? m.list[idx + 1].id : null;
  pane.innerHTML = `
    <div class="mail-mhead">
      <button class="iconbtn" type="button" id="mail-mback" aria-label="목록">${ico('left')}</button>
      <span class="mail-mhead-r">${sched ? `${sched > Date.now() ? '<button class="btn sm" type="button" data-act="sendnow">바로 보내기</button><button class="btn sm" type="button" data-act="unsched">예약 취소</button>' : ''}` : `
        <button class="iconbtn" type="button" data-act="reply" aria-label="답장">${ico('reply')}</button>
        <button class="iconbtn" type="button" data-act="${inTrash ? 'purge' : 'delete'}" aria-label="${inTrash ? '영구 삭제' : '삭제'}">${ico('trash')}</button>
        <button class="iconbtn" type="button" id="mail-rmore" aria-label="더보기">${mi('more')}</button>`}
      </span>
    </div>
    <div class="mail-rhead" id="mail-rhead">
      <div class="mail-tools">
        <button class="mail-tbtn mail-tlist" type="button" id="mail-back">${mi('list')}목록</button>${sched ? `
        ${sched > Date.now() ? '<button class="mail-tbtn" type="button" data-act="sendnow">바로 보내기</button><button class="mail-tbtn" type="button" data-act="unsched">예약 취소</button>' : ''}
        <button class="mail-tbtn" type="button" id="mail-print">인쇄</button>` : `
        <button class="mail-tbtn" type="button" data-act="reply">답장</button>
        <button class="mail-tbtn" type="button" data-act="replyAll">전체답장</button>
        <button class="mail-tbtn" type="button" data-act="forward">전달</button>
        <button class="mail-tbtn" type="button" data-act="${inTrash ? 'purge' : 'delete'}">${inTrash ? '영구 삭제' : '삭제'}</button>
        <button class="mail-tbtn" type="button" id="mail-move" aria-haspopup="menu" aria-expanded="false">이동${mi('caret', 'caret')}</button>
        <button class="mail-tbtn" type="button" id="mail-print">인쇄</button>
        <button class="mail-tbtn" type="button" id="mail-other" aria-haspopup="menu" aria-expanded="false">다른 작업${mi('caret', 'caret')}</button>`}
        <span class="mail-tools-r">
          <button class="iconbtn mail-sq" type="button" id="mail-prev" title="이전 메일" aria-label="이전 메일" ${prevId ? '' : 'disabled'}>${mi('up')}</button>
          <button class="iconbtn mail-sq" type="button" id="mail-next" title="다음 메일" aria-label="다음 메일" ${nextId ? '' : 'disabled'}>${mi('down')}</button>
        </span>
      </div>
      <div class="mail-rsubj-row">
        <h2 class="mail-rsubj">${esc(x.subject || '(제목 없음)')}</h2>
        ${sched ? '' : `<button class="iconbtn mail-flag ${flagged ? 'on' : ''}" type="button" id="mail-flag" aria-pressed="${flagged}" aria-label="중요 표시">${mi('star')}</button>`}
      </div>
      <div class="mail-mdate">${sched ? `<b class="mail-draft sched">예약</b>${mailDateLine(schedIso)}` : mailDateLine(x.receivedDateTime || x.sentDateTime)}</div>
      <div class="mail-mfrom">
        <span class="mail-mlbl">보낸 사람</span>
        <span class="mail-chip">${esc(fromName)}</span>
        <button class="iconbtn mail-more-tg" type="button" id="mail-more-tg" aria-expanded="false" aria-controls="mail-meta" aria-label="주소 자세히">${mi('down')}</button>
      </div>
      <dl class="mail-meta" id="mail-meta">
        <dt>보낸 사람</dt><dd>${esc(mailAddr(x.from))}</dd>
        ${x.toRecipients?.length ? `<dt>받는 사람</dt><dd>${esc(mailAddrList(x.toRecipients))}</dd>` : ''}
        ${x.ccRecipients?.length ? `<dt>참조</dt><dd>${esc(mailAddrList(x.ccRecipients))}</dd>` : ''}
        ${x.bccRecipients?.length ? `<dt>숨은참조</dt><dd>${esc(mailAddrList(x.bccRecipients))}</dd>` : ''}
        <dt class="mail-meta-d">${sched ? '예약' : '날짜'}</dt><dd class="mail-meta-d">${mailFullTime(sched ? schedIso : x.receivedDateTime || x.sentDateTime)}</dd>
      </dl>
      ${attN ? `<div class="mail-abox ${m.attFold ? '' : 'open'}" id="mail-abox">
        <div class="mail-abox-h"><button type="button" class="mail-abox-tg" id="mail-abox-tg" aria-expanded="${!m.attFold}" aria-controls="mail-abox-l">${mi('caret', 'caret')}<b>첨부 ${attN}개</b><span class="muted">(${mailSize(attTotal)})</span></button><button type="button" class="mail-tbtn" data-saveall>모두 저장</button></div>
        <ul class="mail-abox-l" id="mail-abox-l">${m.atts.map((a) => `<li>${mailFic(a.name)}<button type="button" class="mail-abox-n" data-att="${esc(a.id)}" title="${esc(a.name)} 저장">${esc(a.name)}</button><span class="muted">${mailSize(a.size)}</span><span class="mail-abox-a">${mailPvKind(a) ? `<button type="button" class="mail-linkbtn" data-pv="${esc(a.id)}">미리보기</button>` : ''}<button type="button" class="mail-linkbtn" data-att="${esc(a.id)}">저장</button></span></li>`).join('')}${big.map((b, i) => `<li>${mailFic(b.name)}${b.expired ? `<span class="mail-abox-n">${esc(b.name)}</span>` : `<button type="button" class="mail-abox-n" data-big="${i}" title="${esc(b.name)} 저장">${esc(b.name)}</button>`}<span class="muted">${mailSize(b.size)}</span>${bigTag(b)}<span class="mail-abox-a">${b.expired ? '' : `<button type="button" class="mail-linkbtn" data-big="${i}">저장</button>`}</span></li>`).join('')}</ul>
      </div>
      <div class="mail-matts">
        <div class="mail-matts-h"><span>첨부 ${attN}개 <span class="muted">(${mailSize(attTotal)})</span></span><button type="button" class="mail-linkbtn" data-saveall>모두 저장</button></div>
        <div class="mail-matts-l">${m.atts.map((a) => `<button type="button" class="mail-matt" data-${mailPvKind(a) ? 'pv' : 'att'}="${esc(a.id)}">${mailFic(a.name)}<span class="mail-matt-n">${esc(a.name)}</span><span class="muted">(${mailSize(a.size)})</span><span class="mail-matt-dl">${mi(mailPvKind(a) ? 'eye' : 'dl')}</span></button>`).join('')}
        ${big.map((b, i) => `<button type="button" class="mail-matt" ${b.expired ? 'disabled' : `data-big="${i}"`}>${mailFic(b.name)}<span class="mail-matt-n">${esc(b.name)}</span><span class="muted">(${mailSize(b.size)})</span>${bigTag(b)}<span class="mail-matt-dl">${mi('dl')}</span></button>`).join('')}</div>
      </div>` : ''}
      ${hasRemote && !m.remote ? '<div class="mail-remote">외부 이미지 차단됨 <button class="btn sm ghost" type="button" id="mail-remote">이미지 보기</button></div>' : ''}
    </div>
    <iframe class="mail-frame" sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-downloads" referrerpolicy="no-referrer" title="메일 본문"></iframe>`;
  const frame = pane.querySelector('.mail-frame');
  frame.addEventListener('load', () => mailFitFrame(frame), { once: true });
  frame.srcdoc = mailFrameDoc(html, m.remote);
  $('#mail-back').addEventListener('click', mailBackToList);
  $('#mail-mback').addEventListener('click', mailBackToList);
  $('#mail-prev').addEventListener('click', () => prevId && mailOpen(prevId));
  $('#mail-next').addEventListener('click', () => nextId && mailOpen(nextId));
  $('#mail-print').addEventListener('click', () => mailPrint(x, html));
  if (!sched) $('#mail-move').addEventListener('click', async (e) => {
    const b = e.currentTarget, folders = await mailMoveTargets(x);
    const k = await mailMenu(b, folders.map((f) => ({ k: f.id, label: f.name })));
    if (k) mailAction('move', x, folders.find((f) => f.id === k));
  });
  if (!sched) $('#mail-other').addEventListener('click', async (e) => {
    const k = await mailMenu(e.currentTarget, [
      { k: 'read', label: '읽음으로 표시', icon: 'envo' }, { k: 'unread', label: '안 읽음으로 표시', icon: 'env' },
      { k: 'star', label: '별 표시', icon: 'star' }, { k: 'unstar', label: '별 제거', icon: 'starx' },
      { k: 'eml', label: '다운로드(PC 저장)', icon: 'dl' }, { k: 'source', label: '원문보기', icon: 'doc' },
      ...(x.webLink ? [{ k: 'outlook', label: 'Outlook에서 열기', icon: 'src' }] : []),
    ]);
    if (k === 'outlook') window.open(x.webLink, '_blank', 'noopener');
    else if (k) mailAction(k, x);
  });
  $('#mail-more-tg').addEventListener('click', (e) => {
    const open = $('#mail-rhead').classList.toggle('open');
    e.currentTarget.setAttribute('aria-expanded', String(open));
  });
  if (!sched) $('#mail-flag').addEventListener('click', async (e) => {
    const b = e.currentTarget, on = !b.classList.contains('on');
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
    try { await G.patch(mailMsgP(x.id, mailBoxX(x)), { flag: { flagStatus: on ? 'flagged' : 'notFlagged' } }); x.flag = { flagStatus: on ? 'flagged' : 'notFlagged' }; mailCacheKeep(); }
    catch (err) { b.classList.toggle('on', !on); b.setAttribute('aria-pressed', String(!on)); toast(err.message); }
  });
  if (!sched) $('#mail-rmore').addEventListener('click', async () => {
    const k = await mailSheet([
      { k: 'replyAll', label: '전체 답장' }, { k: 'forward', label: '전달' }, { k: 'unread', label: '안 읽음으로 표시' },
      ...(x.webLink ? [{ k: 'outlook', label: 'Outlook에서 열기' }] : []),
    ]);
    if (k === 'outlook') window.open(x.webLink, '_blank', 'noopener');
    else if (k) mailAction(k, x);
  });
  pane.querySelectorAll('[data-saveall]').forEach((b) => b.addEventListener('click', () => mailSaveAll(x, m.atts, b, big)));
  pane.querySelectorAll('[data-big]').forEach((b) => b.addEventListener('click', () => mailBigSave(big[Number(b.dataset.big)].url)));
  const pvList = m.atts.filter((a) => mailPvKind(a));
  pane.querySelectorAll('[data-pv]').forEach((b) => b.addEventListener('click', () => mailPreviewAtt(x, pvList, Math.max(0, pvList.findIndex((a) => a.id === b.dataset.pv)))));
  const atg = $('#mail-abox-tg');
  if (atg) atg.addEventListener('click', () => { m.attFold = !m.attFold; $('#mail-abox').classList.toggle('open', !m.attFold); atg.setAttribute('aria-expanded', String(!m.attFold)); });
  const rb = $('#mail-remote'); if (rb) rb.addEventListener('click', () => { m.remote = true; mailDrawPane(); });
  pane.querySelectorAll('[data-att]').forEach((b) => b.addEventListener('click', () => mailDownload(x, m.atts.find((a) => a.id === b.dataset.att))));
  pane.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => mailAction(b.dataset.act, x)));
}

/* ---------- 첨부: 저장·모두 저장(3개 이상은 zip)·미리보기 ---------- */
const mailExt = (name) => (String(name).split('.').pop() || '').toLowerCase();
const MAIL_PV = { img: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp'], pdf: ['pdf'], txt: ['txt', 'csv', 'log', 'md', 'json', 'tsv'] };
// 미리보기 종류: 확장자 먼저, 확장자가 없거나 모르는 것이면 contentType(그림·PDF만). 인자는 첨부 객체나 파일 이름
const MAIL_PV_CT = { 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/pjpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp', 'image/bmp': 'bmp', 'application/pdf': 'pdf' };
const mailPvExt = (a) => {
  const name = typeof a === 'string' ? a : a?.name, e = mailExt(name || '');
  if (Object.values(MAIL_PV).some((l) => l.includes(e))) return e;
  return (typeof a === 'object' && MAIL_PV_CT[String(a?.contentType || '').toLowerCase().split(';')[0].trim()]) || '';
};
const mailPvKind = (a) => { const e = mailPvExt(a); return Object.keys(MAIL_PV).find((k) => MAIL_PV[k].includes(e)) || null; };
const mailPvImgType = (a) => { const e = mailPvExt(a); return MAIL_PV.img.includes(e) ? `image/${e === 'jpg' ? 'jpeg' : e}` : ''; };

/* 받은 첨부 바이트는 메일 열려 있는 동안 기억 (미리보기 후 저장할 때 다시 받지 않게) */
async function mailAttBlob(x, att) {
  const m = ui.mail;
  m.attCache = m.attCache && m.attCache.msg === x.id ? m.attCache : { msg: x.id, map: new Map() };
  if (!m.attCache.map.has(att.id)) m.attCache.map.set(att.id, await G.get(`${mailMsgP(x.id, mailBoxX(x))}/attachments/${encodeURIComponent(att.id)}/$value`, { type: 'blob' }));
  return m.attCache.map.get(att.id);
}
function mailSaveBlob(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
async function mailDownload(x, att) {
  if (!att) return;
  try { mailSaveBlob(await mailAttBlob(x, att), att.name); } catch (e) { toast(e.message); }
}

/* 무압축(STORE) zip. CRC32 포함, 파일 이름은 UTF-8 표시(bit 11) */
const MAIL_CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function mailCrc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = MAIL_CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function mailZip(files) {
  const enc = new TextEncoder(), local = [], central = [], used = new Set();
  const d = new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  let off = 0;
  for (const f of files) {
    let name = f.name, k = 1;
    while (used.has(name.toLowerCase())) name = f.name.replace(/(\.[^.]*)?$/, (x) => ` (${k++})${x}`);
    used.add(name.toLowerCase());
    const nm = enc.encode(name), crc = mailCrc32(f.data), sz = f.data.length;
    const h = new DataView(new ArrayBuffer(30));
    [[0, 0x04034b50, 4], [4, 20], [6, 0x0800], [8, 0], [10, time], [12, date], [14, crc, 4], [18, sz, 4], [22, sz, 4], [26, nm.length], [28, 0]]
      .forEach(([o, v, n]) => (n === 4 ? h.setUint32(o, v, true) : h.setUint16(o, v, true)));
    const c = new DataView(new ArrayBuffer(46));
    [[0, 0x02014b50, 4], [4, 20], [6, 20], [8, 0x0800], [10, 0], [12, time], [14, date], [16, crc, 4], [20, sz, 4], [24, sz, 4], [28, nm.length], [30, 0], [32, 0], [34, 0], [36, 0], [38, 0, 4], [42, off, 4]]
      .forEach(([o, v, n]) => (n === 4 ? c.setUint32(o, v, true) : c.setUint16(o, v, true)));
    local.push(h, nm, f.data); central.push(c, nm);
    off += 30 + nm.length + sz;
  }
  const cdSize = central.reduce((s, x) => s + x.byteLength, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cdSize, true); e.setUint32(16, off, true);
  return new Blob([...local, ...central, e], { type: 'application/zip' });
}

/* 네이버 대용량 첨부: 본문에 든 bigfile 다운로드 링크(이름·크기·기한). 파일 바이트는 CORS 로 못 읽어 zip 에는 못 넣고 링크로 받는다 */
function mailBigFiles(html) {
  if (!html.includes('bigfile.mail.naver.com')) return [];
  const d = new DOMParser().parseFromString(html, 'text/html'), map = new Map(), today = new Date().toISOString().slice(0, 10).replace(/-/g, '/');
  d.querySelectorAll('a[href^="https://bigfile.mail.naver.com/download?"]').forEach((a) => {
    const url = a.href, f = map.get(url) || { url, name: '', size: 0, exp: '' };
    const sz = a.querySelector('span')?.textContent.trim();
    if (!f.name) f.name = (a.title || a.textContent.replace(sz || '', '')).trim();
    if (!f.size && /^\d+$/.test(sz || '')) f.size = Number(sz);
    if (!f.exp) f.exp = (a.closest('tr')?.textContent.match(/~\s*(\d{4}\/\d{2}\/\d{2})/) || [])[1] || '';
    map.set(url, f);
  });
  return [...map.values()].map((f) => ({ ...f, name: f.name || '대용량 첨부', expired: !!f.exp && f.exp < today }));
}
/* 숨은 빈 iframe 을 만든 뒤 주소를 넣어 받는다. 여러 개를 동시에 받아도 서로 취소되지 않고, 기한이 지나 HTML 이 와도 화면이 안 바뀐다.
   (iframe src 에 바로 넣으면 '다른 출처 iframe 다운로드'로 막히고, 이 탭에서 링크를 열면 다음 링크가 앞 다운로드를 취소한다) */
function mailBigSave(url) {
  const f = document.createElement('iframe');
  f.style.display = 'none'; document.body.appendChild(f);
  f.contentWindow.location.href = url;
  setTimeout(() => f.remove(), 60000);
}

/* 모두 저장: 1~2개는 하나씩, 3개 이상은 "제목.zip" 하나로. 대용량 첨부는 링크로 따로 하나씩 */
async function mailSaveAll(x, atts, btn, big = []) {
  const live = big.filter((b) => !b.expired);
  if (!atts.length && !live.length) return;
  live.forEach((b) => mailBigSave(b.url));
  if (live.length < big.length) toast(`기한 지난 대용량 첨부 ${big.length - live.length}개는 받지 못합니다`);
  if (!atts.length) return;
  if (btn) btn.disabled = true;
  const bad = []; // 하나 실패해도 나머지는 저장한다
  try {
    if (atts.length < 3) { for (const a of atts) { try { mailSaveBlob(await mailAttBlob(x, a), a.name); } catch { bad.push(a.name); } } return; }
    const files = [];
    for (const a of atts) {
      try { files.push({ name: String(a.name || '첨부파일').replace(/[\\/]+/g, '_'), data: new Uint8Array(await (await mailAttBlob(x, a)).arrayBuffer()) }); } // zip 안 이름의 / \ 는 폴더가 된다
      catch { bad.push(a.name); }
    }
    if (files.length) mailSaveBlob(mailZip(files), `${(x.subject || '첨부파일').replace(/[\\/:*?"<>|]+/g, '_').trim().slice(0, 80) || '첨부파일'}.zip`);
  } catch (e) { toast(e.message); }
  finally { if (btn) btn.disabled = false; if (bad.length) toast(`받지 못한 첨부: ${bad.join(', ')}`); }
}

/* 미리보기 창: 이미지 <img>, PDF는 pdfShow(PC 내장 뷰어, 폰 pdf.js), 텍스트 <pre>. 미리보기 되는 첨부끼리 ←/→ */
function mailPreviewAtt(x, list, start) {
  let i = start, url = null, pdfOff = null;
  const w = mailModal(`<div class="mail-pv-head"><h3 class="mail-apv-n"></h3>
      <button class="btn sm" type="button" data-save>저장</button>
      <button class="iconbtn" type="button" data-close aria-label="닫기">${mi('close')}</button></div>
    <div class="mail-apv-body"></div>
    ${list.length > 1 ? `<button class="mail-apv-nav prev" type="button" data-nav="-1" aria-label="이전 첨부">${ico('left')}</button><button class="mail-apv-nav next" type="button" data-nav="1" aria-label="다음 첨부">${ico('right')}</button>` : ''}`, 'mail-pvw mail-apv');
  const body = w.querySelector('.mail-apv-body'), title = w.querySelector('.mail-apv-n');
  const show = async () => {
    const a = list[i], kind = mailPvKind(a), my = i;
    title.textContent = list.length > 1 ? `${a.name}  (${i + 1}/${list.length})` : a.name;
    body.innerHTML = '<div class="empty">불러오는 중…</div>';
    if (url) { URL.revokeObjectURL(url); url = null; }
    pdfOff?.(); pdfOff = null;
    try {
      const blob = await mailAttBlob(x, a);
      if (my !== i || !w.isConnected) return;
      if (kind === 'txt') {
        const text = await blob.text();
        body.innerHTML = '<pre class="mail-apv-txt"></pre>';
        body.firstChild.textContent = text.slice(0, 500000);
        return;
      }
      // 첨부의 contentType을 그대로 쓰지 않고 정해 둔 그림·PDF 형식으로만 연다 (HTML 등이 앱 출처에서 열리지 않게)
      if (kind === 'pdf') { pdfOff = pdfShow(body, blob, a.name); return; }
      url = URL.createObjectURL(new Blob([blob], { type: mailPvImgType(a) }));
      body.innerHTML = `<img class="mail-apv-img" src="${url}" alt="${esc(a.name)}">`;
    } catch (e) { if (my === i) body.innerHTML = `<div class="empty">${esc(errShow(e.message))}</div>`; }
  };
  const go = (d) => { if (list.length < 2) return; i = (i + d + list.length) % list.length; show(); };
  w.querySelectorAll('[data-nav]').forEach((b) => b.addEventListener('click', () => go(Number(b.dataset.nav))));
  w.querySelector('[data-save]').addEventListener('click', () => mailDownload(x, list[i]));
  const onKey = (e) => { if (e.key === 'ArrowLeft') go(-1); else if (e.key === 'ArrowRight') go(1); };
  document.addEventListener('keydown', onKey);
  const close = w.close;
  w.close = () => { document.removeEventListener('keydown', onKey); if (url) URL.revokeObjectURL(url); pdfOff?.(); close(); };
  show();
}

/* 이동할 수 있는 폴더: 그 메일이 든 사서함의 기본 폴더 + 내가 만든 폴더 (지금 폴더·임시보관함·보낼 편지함 등 제외).
   내 사서함은 왼쪽 폴더 목록(m.tree), contact@는 맨 위 폴더를 한 번 읽고 기억 */
const MAIL_MOVE_WK = [['inbox', '받은편지함'], ['sentitems', '보낸편지함'], ['junkemail', '스팸 메일함'], ['deleteditems', '지운편지함']];
const MAIL_HIDE_WK = ['drafts', 'outbox', 'archive', 'conversationhistory', 'syncissues', 'scheduled'];
/* 스팸함 → 받은편지함은 '정크 아님'(차단 목록에서 뺌), 다른 폴더 → 스팸함은 '정크 신고'(차단 목록에 넣음)로 옮긴다(2026-12-18).
   Graph v1.0은 moveToInbox·moveToJunk를 400으로 거부해 beta를 쓴다. 내 사서함, contact@ 모두 202. 수신 허용 목록에는 넣지 않으므로(API 없음)
   다음 메일도 스팸으로 오면 Outlook 웹 설정에서 추가. 내 주소처럼 차단이 안 되는 보낸 사람은 202여도 안 옮겨져 일반 이동으로 물러난다. 웍스 기능 점검 노트 97절 */
const MAIL_BETA = 'https://graph.microsoft.com/beta';
const mailJunkOp = (from, to) => (from === 'junkemail' && to === 'inbox' ? { op: 'markAsNotJunk', body: { moveToInbox: true } }
  : from !== 'junkemail' && to === 'junkemail' ? { op: 'markAsJunk', body: { moveToJunk: true } } : null);
async function mailMoveTargets(x) {
  const m = ui.mail, box = mailBoxX(x);
  let user = [];
  if (box === 'me') { if (!m.tree) await mailLoadTree(); user = (m.tree || []).map((f) => ({ id: f.id, name: f.name })); }
  else if (m.moveShared) user = m.moveShared;
  else {
    const [all, wk] = await Promise.all([G.get(`${mailRoot(box)}/mailFolders?$top=100&$select=id,displayName`).then((j) => j.value).catch(() => null), mailWkIds(box)]);
    if (all && wk) { const known = new Set(wk.values()); user = m.moveShared = all.filter((f) => !known.has(f.id)).map((f) => ({ id: f.id, name: f.displayName })); }
  }
  const here = new Set([mailWkOf(x), x.parentFolderId].filter(Boolean));
  return [...MAIL_MOVE_WK.map(([id, name]) => ({ id, name })), ...user].filter((f) => !here.has(f.id));
}

/* 인쇄: 스크립트가 못 도는 iframe(같은 출처·모달만 허용)에 머리글+본문을 넣고 인쇄 창을 연다 */
function mailPrint(x, html) {
  const head = `<h2 style="margin:0 0 12px;font-size:20px">${esc(x.subject || '(제목 없음)')}</h2>
    <table style="font-size:13px;color:#4B5563;margin-bottom:16px;border-collapse:collapse">
    ${[['보낸 사람', mailAddr(x.from)], ['받는 사람', mailAddrList(x.toRecipients)], ['참조', mailAddrList(x.ccRecipients)], ['날짜', mailFullTime(x.receivedDateTime || x.sentDateTime)]]
      .filter((r) => r[1]).map(([k, v]) => `<tr><td style="padding:2px 16px 2px 0;white-space:nowrap;vertical-align:top">${k}</td><td style="padding:2px 0">${esc(v)}</td></tr>`).join('')}</table><hr style="border:0;border-top:1px solid #E5E7EB;margin:0 0 16px">`;
  const fr = document.createElement('iframe');
  fr.className = 'mail-printf';
  fr.setAttribute('sandbox', 'allow-same-origin allow-modals');
  fr.setAttribute('referrerpolicy', 'no-referrer');
  fr.addEventListener('load', () => {
    try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) { toast(e.message); }
    setTimeout(() => fr.remove(), 1000);
  }, { once: true });
  fr.srcdoc = mailFrameDoc(head + html, ui.mail.remote);
  document.body.appendChild(fr);
}

/* 옮기기·지우기 되돌리기(2026-11-26 규격 점검): move 응답의 새 id로 원래 폴더에 다시 옮긴다. 새 id를 모르면 되돌리기 없이 알림만 */
const mailUndoItem = (x, moved, unjunk) => ({ id: moved?.id, box: mailBoxX(x), back: x.parentFolderId || mailFid(mailKeyOf(x)), unjunk });
function mailUndoToast(msg, list) {
  const ok = list.length && list.every((u) => u.id && u.back);
  if (!ok) return toast(msg);
  toast(msg, { action: '되돌리기', onAction: async () => {
    try {
      await Promise.all(list.map(async (u) => {
        if (u.unjunk) await G.post(`${MAIL_BETA}${mailMsgP(u.id, u.box)}/markAsNotJunk`, { moveToInbox: false }).catch(() => null); // 스팸 신고로 건 차단을 푼다
        return G.post(`${mailMsgP(u.id, u.box)}/move`, { destinationId: u.back });
      }));
      toast('되돌렸습니다');
    } catch (e) { toast(e.message); }
    if (route() === 'mail') { mailLoadList(); mailLoadCounts(); }
  } });
}

async function mailAction(act, x, arg) {
  const m = ui.mail;
  const p = mailMsgP(x.id, mailBoxX(x)), ck = mailKeyOf(x); // 그 메일의 사서함 경로, 개수를 고칠 폴더
  try {
    if (act === 'reply' || act === 'replyAll' || act === 'forward') return mailOpenCompose({ mode: act, id: x.id, box: mailBoxX(x) });
    if (act === 'unsched') return mailUnsched(x);
    if (act === 'sendnow') return mailSendNow(x);
    if (act === 'read') {
      const it = m.list.find((i) => i.id === x.id), was = it ? it.isRead : x.isRead;
      await G.patch(p, { isRead: true });
      x.isRead = true; if (it) it.isRead = true;
      const c = m.counts[ck]; if (!was && c && c.unread) c.unread -= 1; // 실제로 바뀐 때만
      if (route() === 'mail') { mailDrawList(); mailDrawFolders(); }
      return toast('읽음으로 표시했습니다');
    }
    if (act === 'star' || act === 'unstar') {
      const flag = { flagStatus: act === 'star' ? 'flagged' : 'notFlagged' };
      await G.patch(p, { flag });
      x.flag = flag; const it = m.list.find((i) => i.id === x.id); if (it) it.flag = flag;
      const b = $('#mail-flag'); if (b) { b.classList.toggle('on', act === 'star'); b.setAttribute('aria-pressed', String(act === 'star')); }
      return;
    }
    if (act === 'eml') {
      const blob = await G.get(`${p}/$value`, { type: 'blob' });
      const url = URL.createObjectURL(new Blob([blob], { type: 'message/rfc822' })), a = document.createElement('a');
      a.href = url; a.download = `${(x.subject || '메일').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80)}.eml`;
      document.body.appendChild(a); a.click(); a.remove();
      return setTimeout(() => URL.revokeObjectURL(url), 2000);
    }
    if (act === 'source') {
      const w = mailModal(`<div class="mail-pv-head"><h3>원문보기</h3><button class="iconbtn" type="button" data-close aria-label="닫기">${mi('close')}</button></div>
        <iframe class="mail-frame" sandbox referrerpolicy="no-referrer" title="원문"></iframe>`, 'mail-pvw');
      const text = await G.get(`${p}/$value`, { type: 'text' });
      const fr = w.querySelector('iframe'); if (fr) fr.srcdoc = mailFrameDoc(`<pre style="font:12px/1.55 Consolas,monospace;white-space:pre-wrap;word-break:break-all">${esc(text)}</pre>`, false);
      return;
    }
    if (act === 'move') {
      const from = mailWkOf(x), j = mailJunkOp(from, arg.id);
      let moved = null;
      if (j) moved = await G.post(`${MAIL_BETA}${p}/${j.op}`, j.body).then((r) => (r?.id && r.id !== x.id ? r : null)).catch(() => null); // id가 그대로면 안 옮겨진 것(내 주소 등)
      const viaJunk = !!moved;
      if (!moved) moved = await G.post(`${p}/move`, { destinationId: arg.id });
      // 삭제처럼 목록으로 (다음 메일을 저절로 열면 읽음 처리돼 버린다)
      m.list = m.list.filter((i) => i.id !== x.id); m.sel = null; m.msg = null; m.view = 'list';
      mailDrawShell(); mailDrawList(); mailDrawPane(); mailLoadCounts();
      const msg = !j ? `${arg.name}(으)로 옮겼습니다` : !viaJunk ? `${arg.name}(으)로 옮겼습니다. ${j.op === 'markAsJunk' ? '보낸 사람 차단은' : '스팸 해제는'} 안 됐습니다`
        : j.op === 'markAsJunk' ? '스팸 메일함으로 옮기고 보낸 사람을 차단했습니다' : '받은편지함으로 옮기고 스팸을 해제했습니다';
      mailUndoToast(msg, [mailUndoItem(x, moved, viaJunk && j.op === 'markAsJunk')]);
      return;
    }
    if (act === 'unread') {
      const it = m.list.find((i) => i.id === x.id), was = it ? it.isRead : x.isRead;
      await G.patch(p, { isRead: false });
      x.isRead = false; if (it) it.isRead = false;
      const c = m.counts[ck]; if (c && was) c.unread += 1; // 실제로 바뀐 때만
      m.sel = null; m.msg = null; m.view = 'list';
      mailDrawShell(); mailDrawList(); mailDrawFolders(); mailDrawPane();
      return;
    }
    if (act === 'delete' || act === 'purge') {
      if (act === 'purge' && !(await mailConfirm({ title: '영구 삭제할까요?', rows: [['제목', x.subject || '(제목 없음)']], ok: '영구 삭제' }))) return;
      const moved = act === 'delete' ? await G.post(`${p}/move`, { destinationId: 'deleteditems' }) : await G.del(p);
      m.list = m.list.filter((i) => i.id !== x.id); m.sel = null; m.msg = null; m.view = 'list';
      mailDrawShell(); mailDrawList(); mailDrawPane(); mailLoadCounts();
      if (act === 'delete') mailUndoToast('지운편지함으로 옮겼습니다', [mailUndoItem(x, moved)]);
      else toast('삭제했습니다');
    }
  } catch (e) { toast(e.message); }
}

/* ---------- 쓰기 ---------- */
/* mode: new | reply | replyAll | forward | draft */
async function mailOpenCompose({ mode, id, box }) {
  const m = mailState();
  if (m.opening || (m.compose?.loading && m.compose.mode === mode && m.compose.src === id)) return; // 두 번 누름
  m.opening = true;
  let sig, back;
  try {
    back = m.compose ? m.backTo : m.view === 'read' ? 'read' : 'list'; // 답장 쓰다 새 메일을 열어도 돌아갈 곳은 그대로
    if (m.compose && !(await mailLeaveCompose())) return;
    sig = await mailLoadSig();
  } finally { m.opening = false; }
  // 보낸 사람 사서함: 답장·전달·초안은 원래 메일의 사서함, 새 메일은 보고 있던 사서함(contact@ 폴더에서 쓰면 contact@)
  if ((box || mailBoxOf(m.folder)) === 'contact') sig = ''; // contact@ 메일은 서명 없이(사용자 11/12)
  const c = { mode, src: id, box: box || mailBoxOf(m.folder), loading: mode !== 'new', draftId: null, auto: false, saved: false, kept: false, to: '', cc: '', bcc: '', subject: '', text: '', html: '', quote: '', existing: [], files: [], busy: false,
    plain: false, important: false, receipt: false, each: false, sched: null, sigOn: !!sig && mode !== 'draft' };
  if (mode !== 'draft') c.html = `<div><br></div><div><br></div>${sig ? mailSigBlock(sig) : ''}`;
  c.base = mailBase(c);
  m.backTo = back;
  m.compose = c; m.view = 'compose';
  mailDrawShell(); mailDrawFolders(); mailDrawPane();
  try {
    if (mode === 'reply' || mode === 'replyAll' || mode === 'forward') {
      const fn = { reply: 'createReply', replyAll: 'createReplyAll', forward: 'createForward' }[mode];
      // Outlook은 'Re: 제목'에 답장해도 'RE: 제목'으로 접는다. 답장은 원래 제목 앞에 RE:를 하나 더 붙여 몇 번째 답장인지 보이게(사용자 11/12)
      const [d, orig] = await Promise.all([G.post(`${mailMsgP(id, c.box)}/${fn}`, {}),
        mode === 'forward' ? null : G.get(`${mailMsgP(id, c.box)}?$select=subject,ccRecipients`).catch(() => null)]);
      if (m.compose !== c) { G.del(mailMsgP(d.id, c.box)).catch(() => {}); return; } // 만드는 사이 쓰기를 닫았으면 남은 초안을 지운다
      const subj = orig?.subject?.trim() ? `RE: ${orig.subject.trim()}` : d.subject || '';
      // 답장도 원래 메일의 참조를 그대로 건다(사용자 11/16). 나·공용 사서함·받는 사람에 이미 있는 주소는 뺀다
      let cc = d.ccRecipients || [];
      if (mode === 'reply' && !cc.length && orig?.ccRecipients?.length) {
        const me = new Set([S.me?.mail, G.account?.username, MAIL_SHARED, ...(d.toRecipients || []).map((r) => r.emailAddress?.address)].filter(Boolean).map((a) => a.toLowerCase()));
        cc = orig.ccRecipients.filter((r) => r.emailAddress?.address && !me.has(r.emailAddress.address.toLowerCase()));
      }
      Object.assign(c, { draftId: d.id, auto: true, to: mailAddrList(d.toRecipients), cc: mailAddrList(cc), subject: subj, quote: mailQuoteWrap(mailPixelStrip(d.body?.content || '')) });
      viewSet('mail.autoDraft', { id: d.id, box: c.box }); // 저장·보내기·닫기 전 F5면 지울 초안(pagehide)
      MS.acquireTokenSilent({ scopes: CFG.scopes, account: G.account }).then((r) => { c.tok = r.accessToken; }).catch(() => {});
      c.cids = await mailCidMap(mailMsgP(d.id, c.box), c.quote, mailMsgP(id, c.box));
    } else if (mode === 'draft') {
      const d = await G.get(`${mailMsgP(id, c.box)}?$select=id,subject,toRecipients,ccRecipients,bccRecipients,body,importance,isReadReceiptRequested`);
      if (m.compose !== c) return;
      const html = d.body?.contentType === 'html' ? mailFixHtml(mailSanitize(mailPixelStrip(d.body.content))) : mailTextHtml(d.body?.content || ''); // 예전에 잘못 바뀐 서명 표를 되돌린다
      c.cids = await mailCidMap(mailMsgP(d.id, c.box), html);
      if (m.compose !== c) return;
      Object.assign(c, { draftId: d.id, saved: true, to: mailAddrList(d.toRecipients), cc: mailAddrList(d.ccRecipients), bcc: mailAddrList(d.bccRecipients), subject: d.subject || '',
        html: mailCidShow(html, c.cids), sigOn: mailHasSig(html), important: d.importance === 'high', receipt: !!d.isReadReceiptRequested });
    }
    c.base = mailBase(c);
    if (c.draftId) c.existing = (await G.get(`${mailMsgP(c.draftId, c.box)}/attachments?$select=id,name,size,isInline`)).value.filter((a) => !a.isInline);
  } catch (e) { toast(e.message); }
  c.loading = false;
  if (m.compose === c) mailDrawCompose();
}

/* 주소 칸: 쓴 주소는 칩으로, 값은 숨은 입력(name=to/cc/bcc)에 "a, b" 문자열로 */
const mailTokens = (s) => (s || '').split(/[,;\n]/).map((t) => t.trim()).filter(Boolean);
const mailTokLabel = (t) => { const mm = t.match(/^(.*?)\s*<([^>]+)>$/); return mm && mm[1] ? mm[1].replace(/^"|"$/g, '') : t; };
const mailTokOk = (t) => /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test((t.match(/<([^>]+)>$/) || [, t])[1].trim());
// 칩 고치기(사용자 12/7): PC는 더블클릭, 폰은 탭. 고치는 칩 자리에 입력 칸이 들어가고(앞 칩은 .mail-chips, 뒤 칩은 .mail-chips2),
// Enter·쉼표·칸 벗어나기로 그 자리에 다시 칩, Esc는 취소, 비우고 확정하면 삭제. 빈 칸에서 Backspace는 마지막 칩을 고치기로 꺼낸다
const mailTapEdit = () => matchMedia('(max-width: 760px), (pointer: coarse)').matches;
const MAIL_PHONE = matchMedia('(max-width: 760px)');
const MAIL_FS = typeof CSS !== 'undefined' && CSS.supports('field-sizing', 'content');
function mailTokInit(box) {
  const hidden = box.querySelector('input[type=hidden]'), inp = box.querySelector('.mail-tok-in'), chips = box.querySelector('.mail-chips'), chips2 = box.querySelector('.mail-chips2');
  let ed = null, blurT = 0; // ed: 고치는 중인 칩 자리 { i }
  const toks = () => mailTokens(hidden.value);
  const set = (arr) => { hidden.value = arr.join(', '); hidden.dispatchEvent(new Event('input', { bubbles: true })); draw(); };
  const chip = (t, i) => { const ok = mailTokOk(t); return `<span class="mail-chip ${ok ? '' : 'bad'}" title="${esc(ok ? t : '더블클릭해서 수정')}" draggable="${ed ? 'false' : 'true'}" data-i="${i}"><span class="mail-chip-t">${esc(mailTokLabel(t))}</span><button type="button" data-x="${i}" aria-label="${esc(mailTokLabel(t))} 빼기">×</button></span>`; };
  // field-sizing이 없는 브라우저(iOS 등)는 고치는 칸 폭을 글자에 맞춘다
  const fit = () => {
    if (MAIL_FS) return;
    if (!ed) { inp.style.width = ''; return; }
    const cx = (fit.cx ||= document.createElement('canvas').getContext('2d')); cx.font = getComputedStyle(inp).font;
    inp.style.width = `${Math.ceil(cx.measureText(inp.value).width) + 32}px`;
  };
  // 폰(사용자 12/18): 칸 밖에서는 칩 두 줄까지만, 넘치면 '+N'(누르면 펼쳐 입력). 입력·고치는 중에는 다 보임
  const more = document.createElement('button');
  more.type = 'button'; more.className = 'mail-more'; more.hidden = true;
  box.insertBefore(more, box.querySelector('.mail-sug'));
  const fold = () => {
    const cs = [...box.querySelectorAll('.mail-chip')];
    cs.forEach((el) => el.classList.remove('fold-h')); more.hidden = true;
    const on = MAIL_PHONE.matches && !ed && !inp.value && cs.length > 0 && !box.contains(document.activeElement);
    box.classList.toggle('fold', on);
    if (!on || !box.offsetWidth) return;
    const top = (el) => el.getBoundingClientRect().top, lines = [];
    cs.forEach((el) => { const t = top(el); if (!lines.some((y) => Math.abs(y - t) < 4)) lines.push(t); });
    if (lines.length <= 2) return;
    const lim = lines.sort((a, b) => a - b)[1] + 4; // 둘째 줄까지
    let k = cs.findIndex((el) => top(el) > lim);
    const cut = () => { cs.forEach((el, i) => el.classList.toggle('fold-h', i >= k)); more.textContent = `+${cs.length - k}`; more.setAttribute('aria-label', `${cs.length - k}명 더 보기`); };
    more.hidden = false; cut();
    while (k > 1 && top(more) > lim) { k--; cut(); }
  };
  const draw = () => {
    const a = toks(), k = ed ? ed.i : a.length;
    chips.innerHTML = a.slice(0, k).map((t, i) => chip(t, i)).join('');
    if (chips2) chips2.innerHTML = ed ? a.slice(k + 1).map((t, j) => chip(t, k + 1 + j)).join('') : '';
    inp.classList.toggle('edit', !!ed); fit(); fold();
    box.querySelectorAll('[data-x]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); const n = settle(Number(b.dataset.x)); const a = toks(); a.splice(n, 1); set(a); inp.focus(); }));
    box.querySelectorAll('.mail-chip').forEach((el) => {
      el.addEventListener('dragstart', (e) => { mailDrag = { box, i: Number(el.dataset.i) }; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', toks()[mailDrag.i] || ''); el.classList.add('drag'); });
      el.addEventListener('dragend', () => { mailDrag = null; document.querySelectorAll('.mail-chip.drag').forEach((x) => x.classList.remove('drag')); mailDropMark(null); });
      el.addEventListener('dblclick', (e) => { if (e.target.closest('button') || mailTapEdit()) return; e.preventDefault(); edit(Number(el.dataset.i)); });
      el.addEventListener('click', (e) => { if (e.target.closest('button') || !mailTapEdit()) return; e.preventDefault(); edit(Number(el.dataset.i)); });
    });
  };
  // 다른 칩을 누르기 전에 고치던 칩부터 확정하고, 앞 칩이 지워지거나 둘로 나뉘었으면 누른 칩 자리를 보정
  const settle = (i) => {
    clearTimeout(blurT);
    if (!ed) { if (inp.value.trim()) commit(); return i; } // 치다 만 주소는 맨 끝 칩으로
    const at = ed.i, n0 = toks().length; commit();
    return at < i ? i + toks().length - n0 : i;
  };
  const edit = (i) => {
    i = settle(i);
    const t = toks()[i]; if (t == null) return;
    ed = { i }; inp.value = t; draw();
    inp.focus(); inp.setSelectionRange(t.length, t.length);
  };
  const cancel = () => { ed = null; inp.value = ''; draw(); };
  // 칩을 끌어 놓을 자리: 포인터보다 오른쪽(또는 아래 줄)에 있는 첫 칩 앞, 없으면 맨 끝
  const dropAt = (e) => { const cs = [...box.querySelectorAll('.mail-chip')]; const k = cs.findIndex((el) => { const r = el.getBoundingClientRect(); return e.clientY < r.top || (e.clientY <= r.bottom && e.clientX < r.left + r.width / 2); }); return k < 0 ? cs.length : k; };
  box.addEventListener('dragover', (e) => { if (!mailDrag) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; mailDropMark(box, dropAt(e)); });
  box.addEventListener('dragleave', (e) => { if (mailDrag && !box.contains(e.relatedTarget)) mailDropMark(null); });
  box.addEventListener('drop', (e) => {
    if (!mailDrag) return; e.preventDefault();
    const src = mailDrag, at = dropAt(e); mailDrag = null; mailDropMark(null);
    if (src.box === box) { const a = toks(), [t] = a.splice(src.i, 1); a.splice(at > src.i ? at - 1 : at, 0, t); set(a); return; }
    const from = src.box.mailToks(), [t] = from.splice(src.i, 1), a = toks(); a.splice(at, 0, t); src.box.mailSet(from); set(a);
  });
  const commit = () => {
    const v = inp.value.trim();
    if (ed) { // 고친 칩은 제자리에, 비웠으면 삭제, 그대로면 저장 표시 없이 다시 칩
      const a = toks(), was = a.join(', '); a.splice(ed.i, 1, ...mailTokens(v)); ed = null; inp.value = '';
      if (a.join(', ') === was) draw(); else set(a);
      return;
    }
    if (!v) return; inp.value = ''; set([...toks(), ...mailTokens(v)]);
  };
  inp.addEventListener('keydown', (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    if ((e.key === 'Enter' || e.key === ',' || e.key === ';') && (inp.value.trim() || ed)) { e.preventDefault(); commit(); }
    else if (e.key === 'Escape' && ed) { e.preventDefault(); e.stopPropagation(); cancel(); }
    else if (e.key === 'Backspace' && !inp.value && !ed && toks().length) { e.preventDefault(); edit(toks().length - 1); }
  });
  inp.addEventListener('input', () => { if (/[,;]/.test(inp.value)) commit(); else fit(); });
  inp.addEventListener('blur', () => { clearTimeout(blurT); blurT = setTimeout(() => { if (ed && document.activeElement === inp) return; commit(); }, 160); });
  more.addEventListener('mousedown', (e) => e.preventDefault());
  more.addEventListener('click', (e) => { e.preventDefault(); inp.focus(); });
  box.addEventListener('click', (e) => { if (e.target === box) inp.focus(); });
  box.closest('.mail-field')?.querySelector('.mail-flbl')?.addEventListener('click', (e) => { if (!e.target.closest('button')) inp.focus(); });
  box.addEventListener('focusin', fold);
  box.addEventListener('focusout', () => setTimeout(fold, 200));
  let foldW = 0;
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => { if (box.offsetWidth !== foldW) { foldW = box.offsetWidth; fold(); } }).observe(box);
  box.mailAdd = (t) => { if (ed) { inp.value = t; commit(); return; } inp.value = ''; set([...toks(), t]); };
  box.mailCommit = commit;
  box.mailToks = toks; box.mailSet = set;
  draw();
}
// 받는 사람·참조·숨은 참조 칩 끌어 옮기기(순서 바꾸기, 칸 사이 이동)
let mailDrag = null;
function mailDropMark(box, at) {
  document.querySelectorAll('.mail-tok .drop-b, .mail-tok .drop-a').forEach((x) => x.classList.remove('drop-b', 'drop-a'));
  if (!box) return;
  const cs = box.querySelectorAll('.mail-chip');
  if (at < cs.length) cs[at].classList.add('drop-b'); else if (cs.length) cs[cs.length - 1].classList.add('drop-a');
}

const MAIL_SIZES = [12, 13, 14, 15, 16, 18, 20, 24];
const MAIL_STATE_CMDS = ['bold', 'italic', 'underline', 'strikeThrough', 'insertUnorderedList', 'insertOrderedList', 'justifyLeft', 'justifyCenter', 'justifyRight'];
const mailSchedDate = (s) => Date.parse(`${s.date}T${s.h}:${s.m}:00+09:00`);
const mailSchedLabel = (s) => `${Number(s.date.slice(5, 7))}/${Number(s.date.slice(8, 10))} ${s.h}:${s.m}`;

function mailDrawCompose() {
  const c = ui.mail.compose, pane = $('#mail-pane'); if (!pane || !c) return;
  const flTop = pane.querySelector('.mail-flist')?.scrollTop || 0; // 첨부 목록 스크롤 자리
  mailQuoteFlush(c); // 다시 그리면 원문 칸을 새로 만드니 고친 원문부터 담아 둔다
  const title = { new: '메일 쓰기', reply: '답장', replyAll: '전체 답장', forward: '전달', draft: '임시 저장한 메일' }[c.mode];
  const book = (key) => `<button type="button" class="mail-book" data-book="${key}" aria-label="주소록">${mi('plusc', 'bk-m')}${ico('plus', 'bk-d')}</button>`;
  const tokField = (key, label, pre = '', cls = '') => `<div class="mail-field mail-addrf ${cls}" id="mail-f-${key}"><span class="mail-flbl">${label}${pre}</span>
    <div class="mail-ac mail-tok"><input type="hidden" name="${key}" value="${esc(c[key])}"><span class="mail-chips"></span><input class="mail-tok-in" type="text" inputmode="email" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="${label}" enterkeyhint="next"><span class="mail-chips mail-chips2"></span><ul class="mail-sug" hidden></ul></div>${book(key)}</div>`;
  const files = [...c.existing.map((a) => ({ att: a, name: a.name, size: a.size })), ...c.files.map((f) => ({ file: f, name: f.name, size: f.size }))];
  const ccOpen = c.ccOpen || !!(c.cc.trim() || c.bcc.trim());
  const bccOpen = c.bccOpen || !!c.bcc.trim();
  const fromOpts = mailFromOpts(), from = fromOpts.find((o) => o.box === c.box) || fromOpts[0];
  const fromPick = fromOpts.length > 1 && !c.draftId && c.mode === 'new'; // 초안이 생기면 그 사서함에 묶인다
  const tb = (cmd, label, inner) => `<button type="button" data-ex="${cmd}" title="${label}" aria-label="${label}">${inner}</button>`;
  pane.innerHTML = `
    <form class="mail-compose ${ccOpen ? 'cc-open' : ''} ${bccOpen ? 'bcc-open' : ''} ${c.each ? 'each' : ''}" id="mail-cf" novalidate>
      <div class="mail-chead">
        <button class="iconbtn mail-back" type="button" data-c="cancel" aria-label="닫기">${ico('left')}</button>
        <span class="mail-cbtns">
          <button class="btn mail-send" type="submit">보내기</button>
          <button class="mail-tbtn" type="button" data-c="preview">미리보기</button>
          <button class="mail-tbtn" type="button" data-c="save">저장하기</button>
          <span class="mail-optw"><button class="mail-tbtn" type="button" id="mail-opt" aria-haspopup="dialog" aria-expanded="false">옵션${mi('caret', 'caret')}</button></span>
          <label class="mail-each"><input type="checkbox" class="check" id="mail-each" ${c.each ? 'checked' : ''}>개인별 보내기</label>
          ${c.important ? '<span class="mail-optchip imp">중요</span>' : ''}${c.receipt ? '<span class="mail-optchip">수신 확인 요청</span>' : ''}${c.sched ? `<span class="mail-optchip">예약 ${mailSchedLabel(c.sched)}</span>` : ''}${c.plain ? '<span class="mail-optchip">텍스트</span>' : ''}
        </span>
        <h2>${title}</h2>
        <button class="mail-tbtn mail-dcancel" type="button" data-c="cancel">취소</button>
        <span class="mail-tools-r">
          <button class="iconbtn mail-send-m" type="submit" aria-label="보내기">${ico('send')}</button>
          <button class="iconbtn mail-cmore" type="button" id="mail-cmore" aria-label="더보기">${mi('more')}</button>
        </span>
      </div>
      ${from ? `<div class="mail-field mail-fromf${fromOpts.length > 1 || c.box === 'contact' ? ' show' : ''}"><span class="mail-flbl">보낸 사람</span>${fromPick
        ? `<button type="button" class="mail-chip mail-chip-ro mail-from-pick" id="mail-from" aria-haspopup="menu" aria-expanded="false"><span class="mail-from-t">${esc(from.label)}</span>${mi('caret', 'caret')}</button>`
        : `<span class="mail-chip mail-chip-ro"><span class="mail-from-t">${esc(from.label)}</span></span>`}</div>` : ''}
      ${tokField('to', '받는 사람', `<button type="button" class="iconbtn mail-cc-tg" id="mail-cc-tg" aria-expanded="${ccOpen}" aria-controls="mail-f-cc mail-f-bcc" aria-label="참조·숨은참조">${mi('down')}</button>`)}
      ${tokField('cc', '참조', `<button type="button" class="mail-bcc-tg" id="mail-bcc-tg" aria-expanded="${bccOpen}" aria-controls="mail-f-bcc" aria-label="숨은참조">${mi('caret')}</button>`, 'mail-ccf')}
      ${tokField('bcc', '숨은참조', '', 'mail-ccf mail-bccf')}
      <label class="mail-field mail-subjf"><span class="mail-flbl">제목</span><input class="input" name="subject" value="${esc(c.subject)}" placeholder="제목을 입력해주세요."></label>
      <div class="mail-field mail-files ${files.length ? 'has-files' : ''}"><span class="mail-flbl">파일 첨부</span><div class="mail-drop" id="mail-drop">
        <div class="mail-drop-top">
          <label class="btn sm mail-dfile">${mi('pc')}내 컴퓨터<input type="file" multiple hidden id="mail-file"></label>
          <span class="mail-drop-tx">에서 첨부하거나, 여기로 파일을 끌어놓으세요.</span>
        </div>
        ${files.length ? `<div class="mail-flist">${files.map((f, i) => `<span class="mail-file">${mailFic(f.name, true)}<span class="mail-file-n">${esc(f.name)}</span><span class="muted">${mailSize(f.size)}</span>${f.file && f.size > MAIL_MAX_ATTACH ? `<span class="mail-file-pct" data-fk="${mailFileKey(f.file)}">${c.pct?.has(f.file) ? `${c.pct.get(f.file)}%` : ''}</span>` : ''}<button type="button" class="iconbtn" data-rm="${i}" aria-label="첨부 빼기" ${c.busy || c.sending ? 'disabled' : ''}>${mi('close')}</button></span>`).join('')}</div>
        <div class="mail-drop-sz">${files.length}개, 총 ${mailSize(files.reduce((s, f) => s + (f.size || 0), 0))}</div>` : ''}
      </div></div>
      ${c.plain ? `<textarea class="mail-body" name="text" placeholder="내용">${esc(c.text)}</textarea>` : `
      <div class="mail-editor${c.quote ? ' has-quote' : ''}">
        ${mailToolbarHTML(c)}
        <div class="mail-rte" id="mail-rte" contenteditable="true" role="textbox" aria-multiline="true" aria-label="내용" spellcheck="false"></div>
        ${c.quote ? '<div class="mail-quote"><iframe class="mail-frame" sandbox="allow-same-origin" referrerpolicy="no-referrer" scrolling="no" title="원문"></iframe></div>' : ''}
      </div>`}
      ${c.plain && c.quote ? '<div class="mail-quote"><iframe class="mail-frame" sandbox="allow-same-origin" referrerpolicy="no-referrer" scrolling="no" title="원문"></iframe></div>' : ''}
      <div class="mail-ctools">
        <label class="iconbtn mail-ctool" aria-label="사진 첨부">${mi('camera')}<input type="file" accept="image/*" capture="environment" hidden id="mail-cam"></label>
        ${c.plain ? '' : `<label class="iconbtn mail-ctool" aria-label="그림 넣기">${mi('image')}<input type="file" accept="image/*" multiple hidden id="mail-eimg2"></label>`}
        <label class="iconbtn mail-ctool" aria-label="파일 첨부">${ico('clip')}<input type="file" multiple hidden id="mail-file2"></label>
      </div>
    </form>`;
  const f = $('#mail-cf'), rte = $('#mail-rte');
  const fl = f.querySelector('.mail-flist'); // 파일을 더하면 맨 아래, 빼면 보던 자리
  if (fl) fl.scrollTop = c.flN != null && files.length > c.flN ? fl.scrollHeight : flTop;
  c.flN = files.length;
  if (rte) { rte.innerHTML = c.html; mailRteInit(rte, c); }
  if (c.quote) { // 원문은 보통 메일처럼 본문 아래에 펼쳐 두고 본문처럼 고칠 수 있다(사용자 11/9, 12/22). 보낼 때는 mailMergeBody가 고친 원문을 붙인다
    const qf = f.querySelector('.mail-quote .mail-frame'), q = mailQuoteDoc(c.quote);
    qf.addEventListener('load', () => { mailFitQuote(qf); mailQuoteEdit(qf, c); }, { once: true });
    qf.srcdoc = mailFrameDoc(mailCidShow(q.body, c.cids), mailFid(ui.mail.folder) !== 'junkemail', q.head);
  }
  // 도구막대는 위 버튼 줄 바로 아래에 붙는다 (버튼 줄이 두 줄로 접혀도)
  if (c.ro) c.ro.disconnect();
  const chead = f.querySelector('.mail-chead');
  c.ro = new ResizeObserver(() => f.style.setProperty('--ch', `${chead.offsetHeight}px`));
  c.ro.observe(chead);
  const sync = () => {
    for (const k of ['to', 'cc', 'bcc', 'subject']) c[k] = f.elements[k].value;
    if (c.plain) c.text = f.elements.text.value; else if (rte) c.html = rte.innerHTML;
    mailQuoteFlush(c);
  };
  c.sync = sync;
  f.addEventListener('input', () => { sync(); mailEdited(c); });
  // 받는이 칸에 치다 만 주소를 칩으로 확정 (칸을 벗어날 때의 확정은 늦게 돌아서 저장·옵션·첨부·닫기보다 뒤에 온다)
  const commit = () => { f.querySelectorAll('.mail-tok').forEach((b) => b.mailCommit && b.mailCommit()); sync(); };
  // 입력칸에서 Enter = 보내기(폼 제출)가 되지 않게. 제목에서 Enter는 본문으로
  f.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing || e.target.tagName !== 'INPUT') return;
    e.preventDefault();
    if (e.target.name === 'subject') (rte || f.elements.text).focus();
  });
  const toggleCc = (open) => { c.ccOpen = f.classList.toggle('cc-open', open); $('#mail-cc-tg').setAttribute('aria-expanded', String(c.ccOpen)); };
  f.querySelectorAll('[data-c=cancel]').forEach((b) => b.addEventListener('click', async () => { commit(); if (await mailLeaveCompose()) mailAfterCompose(); }));
  f.querySelectorAll('[data-c=save]').forEach((b) => b.addEventListener('click', async () => { commit(); await mailSaveDraft(c, true); }));
  f.querySelector('[data-c=preview]').addEventListener('click', () => { commit(); mailPreview(); });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    commit(); await mailSend(c);
  });
  $('#mail-cc-tg').addEventListener('click', (e) => { e.preventDefault(); toggleCc(!f.classList.contains('cc-open')); if (c.ccOpen) f.querySelector('.mail-ccf .mail-tok-in').focus(); });
  $('#mail-bcc-tg').addEventListener('click', (e) => {
    e.preventDefault();
    c.bccOpen = f.classList.toggle('bcc-open');
    e.currentTarget.setAttribute('aria-expanded', String(c.bccOpen));
    if (c.bccOpen) f.querySelector('.mail-bccf .mail-tok-in').focus();
  });
  $('#mail-each').addEventListener('change', (e) => { c.each = e.target.checked; f.classList.toggle('each', c.each); });
  const fb = $('#mail-from');
  if (fb) fb.addEventListener('click', async () => {
    commit();
    if (c.draftId || c.busy || c.sending) return; // 초안이 생긴 뒤엔 그 사서함에 묶인다
    const k = await mailMenu(fb, fromOpts.map((o) => ({ k: o.box, label: o.label })));
    if (!k || k === c.box || c.draftId || ui.mail.compose !== c) return;
    c.box = k; mailApplyOptions(c, { sched: c.sched, important: c.important, receipt: c.receipt, plain: c.plain, sigOn: k !== 'contact' && !!ui.mail.sig }); // contact@로 바꾸면 서명 뺌
  });
  $('#mail-opt').addEventListener('click', (e) => { commit(); mailOptions(e.currentTarget); });
  f.querySelectorAll('[data-book]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); mailBook(b.closest('.mail-field').querySelector('.mail-tok')); }));
  $('#mail-cmore').addEventListener('click', async () => {
    const k = await mailSheet([{ k: 'save', label: '임시 저장' }, { k: 'cc', label: c.ccOpen ? '참조·숨은참조 숨기기' : '참조·숨은참조 추가' }, { k: 'cancel', label: '쓰기 취소' }]);
    if (k === 'save') { commit(); await mailSaveDraft(c, true); }
    else if (k === 'cc') toggleCc(!c.ccOpen);
    else if (k === 'cancel') { commit(); if (await mailLeaveCompose()) mailAfterCompose(); }
  });
  for (const id of ['mail-file', 'mail-file2', 'mail-cam']) $(`#${id}`).addEventListener('change', (e) => { commit(); mailAddFiles(e.target.files); });
  $('#mail-eimg2')?.addEventListener('change', (e) => { commit(); rte.mailInsertImgs([...e.target.files]); e.target.value = ''; });
  // 첨부 칸에 파일을 끌어다 놓기 (데스크톱)
  const drop = $('#mail-drop');
  drop.addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); drop.classList.add('over'); } });
  drop.addEventListener('dragleave', (e) => { if (!drop.contains(e.relatedTarget)) drop.classList.remove('over'); });
  drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer.files.length) { commit(); mailAddFiles(e.dataTransfer.files); } });
  f.querySelectorAll('[data-rm]').forEach((b) => b.addEventListener('click', () => { commit(); mailRemoveFile(c, files[Number(b.dataset.rm)]); }));
  f.querySelectorAll('.mail-ac').forEach(mailAutocomplete);
  f.querySelectorAll('.mail-tok').forEach(mailTokInit);
  if (c.mode === 'reply' || c.mode === 'replyAll') {
    if (rte) { rte.focus(); const r = document.createRange(); r.setStart(rte, 0); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
    else f.elements.text.focus();
  } else (c.to ? f.elements.subject : f.querySelector('.mail-addrf .mail-tok-in')).focus();
}

/* 서식 편집기 도구막대. 표 도구 묶음은 커서가 표 안에 있을 때만 보인다 */
const MAIL_FONTS = [
  ['기본', MAIL_FONT], ['맑은 고딕', "'Malgun Gothic','맑은 고딕',sans-serif"], ['돋움', "Dotum,'돋움',sans-serif"], ['굴림', "Gulim,'굴림',sans-serif"],
  ['바탕', "Batang,'바탕',serif"], ['Arial', 'Arial,Helvetica,sans-serif'], ['Times New Roman', "'Times New Roman',Times,serif"], ['Courier New', "'Courier New',monospace"],
];
const MAIL_CELL = 'border:1px solid #D6D6D6;padding:6px 8px;vertical-align:top;';
function mailToolbarHTML(c) {
  const tb = (cmd, label, inner, cls = '') => `<button type="button" class="${cls}" data-ex="${cmd}" title="${label}" aria-label="${label}">${inner}</button>`;
  const color = (id, label, inner, val) => `<label class="mail-ecolor" title="${label}">${inner}<i data-bar="${id}"></i><input type="color" id="${id}" value="${val}" aria-label="${label}"></label>`;
  const sep = '<span class="mail-esep"></span>';
  return `<div class="mail-etools" role="toolbar" aria-label="서식">
    <select class="mail-esel mail-efont" id="mail-efont" aria-label="글꼴"><option value="" hidden>글꼴</option>${MAIL_FONTS.map(([n], i) => `<option value="${i}">${n}</option>`).join('')}</select>
    <select class="mail-esel" id="mail-esize" aria-label="글자 크기"><option value="" hidden>크기</option>${MAIL_SIZES.map((px) => `<option value="${px}">${px}px</option>`).join('')}</select>
    ${sep}${tb('bold', '굵게', '<b>B</b>')}${tb('italic', '기울임', '<i>I</i>')}${tb('underline', '밑줄', '<u>U</u>')}${tb('strikeThrough', '취소선', '<s>S</s>')}
    ${color('mail-ecolor', '글자 색', '<span class="mail-ec-a">A</span>', c.color || '#DC2626')}${color('mail-ebg', '배경 색', mi('marker'), c.bg || '#FFF3B0')}
    ${sep}${tb('justifyLeft', '왼쪽 정렬', mi('alignL'))}${tb('justifyCenter', '가운데 정렬', mi('alignC'))}${tb('justifyRight', '오른쪽 정렬', mi('alignR'))}
    ${sep}${tb('insertOrderedList', '번호 매기기', mi('ol'))}${tb('insertUnorderedList', '글머리 기호', mi('ul'))}${tb('outdent', '내어쓰기', mi('outdent'))}${tb('indent', '들여쓰기', mi('indent'))}
    ${sep}${tb('createLink', '링크', mi('link'))}${tb('image', '그림 넣기', mi('image'))}<input type="file" accept="${MAIL_IMG_TYPES.join(',')}" multiple hidden id="mail-eimg">${tb('insertHorizontalRule', '구분선', mi('hr'))}<span class="mail-tblw">${tb('table', '표 넣기', mi('table'))}</span>${tb('removeFormat', '서식 지우기', mi('clear'))}
    ${sep}${tb('undo', '실행 취소', mi('undo'))}${tb('redo', '다시 실행', mi('redo'))}
    <span class="mail-etbl">${sep}${tb('rowAbove', '위에 행 추가', mi('rowUp'))}${tb('rowBelow', '아래에 행 추가', mi('rowDown'))}${tb('colLeft', '왼쪽에 열 추가', mi('colLeft'))}${tb('colRight', '오른쪽에 열 추가', mi('colRight'))}${tb('rowDel', '행 삭제', mi('rowDel'))}${tb('colDel', '열 삭제', mi('colDel'))}${color('mail-ecell', '셀 배경 색', mi('cell'), c.cellBg || '#F3F4F6')}${tb('tblFit', '표 너비 내용에 맞춤', mi('tblFit'))}${tb('tblFull', '표 너비 전체', mi('tblFull'))}${tb('tableDel', '표 삭제', mi('tableDel'))}</span>
  </div>`;
}

/* 표 정리. 편집용 표(data-tbl: 편집기에서 넣은 표, 붙여 넣은 표)에만 테두리와 여백을 인라인으로 넣는다.
   서명, Outlook과 Teams가 넣은 표처럼 모양을 잡는 표는 그대로 둔다. 11/23 Graph로 만든 답장 초안을 웍스에서 열어 보냈더니
   본문의 모든 표(서명 표, 원문 속 서명 표 포함)가 편집용 표로 바뀌어 칸마다 테두리와 여백이 붙어 나갔다.
   paste: 붙여 넣은 HTML이면 모양 잡는 표가 아닌 표를 편집용 표로 바꾼다(엑셀 표는 border="0"이라 속성으로는 못 가린다) */
const mailCells = (t) => [...t.rows].flatMap((r) => [...r.cells]);
const mailLayoutTbl = (t) => t.getAttribute('role') === 'presentation' || !!t.closest('[data-sig]') || !!t.parentElement?.closest('table') || !!t.querySelector('table');
// 예전 코드가 모양 잡는 표에 붙인 data-tbl과 테두리·여백을 걷어 낸다(이미 그렇게 저장된 초안을 다시 열 때).
// 붙여 넣은 표는 바꿀 때 border·cellpadding 속성을 지우므로, 이 속성이 남은 data-tbl 표는 잘못 바뀐 표다
const mailBrokenTbl = (t) => t.getAttribute('role') === 'presentation' || t.hasAttribute('cellpadding') || t.hasAttribute('border') || !!t.closest('[data-sig]');
function mailUnTbl(t) {
  t.removeAttribute('data-tbl');
  mailCells(t).forEach((td) => {
    if (/^1px solid (rgb\(214, ?214, ?214\)|#d6d6d6)$/i.test(td.style.border)) td.style.border = '';
    if (td.style.padding === '6px 8px') td.style.padding = '';
    if (td.style.verticalAlign === 'top' && !td.getAttribute('valign')) td.style.verticalAlign = '';
  });
}
/* 표 너비: 인라인 style과 width 속성을 같이(Outlook 데스크톱은 속성을 더 잘 따른다). '' = 내용에 맞춤 */
function mailTblW(t, w) {
  t.style.width = w;
  if (w) t.setAttribute('width', w.endsWith('%') ? w : String(parseInt(w, 10))); else t.removeAttribute('width');
}
function mailFixTables(root, paste) {
  root.querySelectorAll('table').forEach((t) => {
    if (t.hasAttribute('data-tbl') && mailBrokenTbl(t)) { mailUnTbl(t); return; }
    if (!t.hasAttribute('data-tbl')) {
      if (!paste || mailLayoutTbl(t)) return;
      ['border', 'cellpadding', 'cellspacing'].forEach((a) => t.removeAttribute(a));
      t.setAttribute('data-tbl', '1');
    }
    t.style.borderCollapse = 'collapse';
    if (t.style.width && !t.getAttribute('width')) mailTblW(t, t.style.width);
    mailCells(t).forEach((td) => {
      if (!td.style.border && !td.style.borderTop && !td.style.borderBottom && !td.style.borderLeft && !td.style.borderRight) td.style.border = '1px solid #D6D6D6';
      if (!td.style.padding) td.style.padding = '6px 8px';
      if (!td.style.verticalAlign) td.style.verticalAlign = 'top';
    });
  });
  return root;
}
/* 크기를 정한 본문 그림(width 속성 + px 너비): 좁은 화면에서 줄어도 비율이 깨지지 않게 height:auto, max-width:100%.
   편집기 insertHTML이 화면 CSS와 같은 값이라며 이 둘을 지우므로 보낼 때 다시 넣는다 */
function mailFixImgs(root) {
  root.querySelectorAll('img[width]').forEach((im) => {
    if (im.closest('[data-sig]') || !/px$/.test(im.style.width)) return;
    im.style.height = 'auto'; im.style.maxWidth = '100%';
  });
  return root;
}
function mailFixHtml(html, paste) {
  const doc = new DOMParser().parseFromString(html || '', 'text/html');
  return mailFixImgs(mailFixTables(doc.body, paste)).innerHTML;
}

/* 서식 편집기: 도구 버튼은 execCommand, 붙여넣은 HTML은 정리해서, 표는 직접 DOM으로 다룬다 */
function mailRteInit(rte, c) {
  const tools = rte.previousElementSibling;
  let saved = null;
  const restore = () => {
    if (document.activeElement === rte) return;
    rte.focus();
    if (saved) { const s = getSelection(); s.removeAllRanges(); s.addRange(saved); }
  };
  // 표 도구는 편집용 표(data-tbl)에서만. 서명이나 원문 속 모양 잡는 표 안에서는 뜨지 않는다
  const cellOf = (n) => { const el = n && (n.nodeType === 1 ? n : n.parentElement); const td = el && el.closest('td,th'); return td && rte.contains(td) && td.closest('table').hasAttribute('data-tbl') && !td.closest('[data-sig]') ? td : null; };
  // 답장 원문 칸(iframe)도 같은 도구막대로 고친다. 마지막으로 커서를 둔 칸(inQ)에 서식이 들어간다. 표와 그림 넣기는 본문 칸에만
  let qd = null, qsaved = null, inQ = false, qChanged = null;
  const qOn = () => inQ && !!qd?.body?.isConnected;
  const paint = (d, node) => {
    tools.querySelectorAll('[data-ex]').forEach((b) => b.classList.toggle('on', MAIL_STATE_CMDS.includes(b.dataset.ex) && d.queryCommandState(b.dataset.ex)));
    const el = node.nodeType === 1 ? node : node.parentElement;
    const cs = getComputedStyle(el), px = Math.round(parseFloat(cs.fontSize));
    tools.querySelector('#mail-esize').value = MAIL_SIZES.includes(px) ? String(px) : '';
    const fam = cs.fontFamily.split(',')[0].replace(/['"]/g, '').trim().toLowerCase();
    const fi = MAIL_FONTS.findIndex(([, v]) => v.split(',')[0].replace(/['"]/g, '').trim().toLowerCase() === fam);
    tools.querySelector('#mail-efont').value = fi >= 0 ? String(fi) : '';
  };
  const onSel = () => {
    if (!rte.isConnected) { document.removeEventListener('selectionchange', onSel); return; }
    const s = getSelection(); if (!s.rangeCount || !rte.contains(s.anchorNode)) return;
    saved = s.getRangeAt(0).cloneRange(); inQ = false;
    paint(document, s.anchorNode);
    tools.classList.toggle('in-table', !!cellOf(s.anchorNode));
  };
  document.addEventListener('selectionchange', onSel);
  const qSel = () => {
    if (!qd?.body?.isConnected) return;
    const s = qd.getSelection(); if (!s.rangeCount || !qd.body.contains(s.anchorNode)) return;
    qsaved = s.getRangeAt(0).cloneRange(); inQ = true;
    paint(qd, s.anchorNode);
    tools.classList.remove('in-table');
  };
  rte.mailQuote = (d, changed) => { qd = d; qChanged = changed; d.addEventListener('selectionchange', qSel); };
  const qrestore = () => {
    if (!qd.hasFocus() || qd.activeElement !== qd.body) qd.body.focus();
    if (qsaved) { const s = qd.getSelection(); s.removeAllRanges(); s.addRange(qsaved); }
  };
  const done = () => { c.html = rte.innerHTML; mailEdited(c); onSel(); };
  const exec = (cmd, val = null, css = false) => {
    if (qOn()) { qrestore(); qd.execCommand('styleWithCSS', false, css); qd.execCommand(cmd, false, val); qChanged(); qSel(); return; }
    restore(); document.execCommand('styleWithCSS', false, css); document.execCommand(cmd, false, val); done();
  };

  /* 표 */
  const curCell = () => cellOf(saved ? saved.startContainer : null);
  const setCol = (table, i, pct) => [...table.rows].forEach((r) => { if (r.cells[i]) r.cells[i].style.width = `${pct.toFixed(2)}%`; });
  const colPct = (table, i) => parseFloat(table.rows[0]?.cells[i]?.style.width) || 100 / (table.rows[0]?.cells.length || 1);
  const blank = (cell) => { const n = cell.cloneNode(false); n.innerHTML = '<br>'; return n; };
  const placeIn = (cell) => { if (!cell) return; const r = document.createRange(); r.selectNodeContents(cell); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); };
  const tableOp = (op) => {
    const td = curCell(); if (!td) return;
    const tr = td.parentElement, table = td.closest('table'), i = td.cellIndex;
    if (op === 'rowAbove' || op === 'rowBelow') {
      const nr = tr.cloneNode(false); [...tr.cells].forEach((x) => nr.appendChild(blank(x)));
      tr.parentElement.insertBefore(nr, op === 'rowAbove' ? tr : tr.nextSibling); placeIn(nr.cells[i]);
    } else if (op === 'colLeft' || op === 'colRight') {
      const half = colPct(table, i) / 2;
      [...table.rows].forEach((r) => { const ref = r.cells[Math.min(i, r.cells.length - 1)]; if (!ref) return; const n = blank(ref); n.style.backgroundColor = ''; r.insertBefore(n, op === 'colLeft' ? ref : ref.nextSibling); });
      setCol(table, i, half); setCol(table, i + 1, half); placeIn(tr.cells[op === 'colLeft' ? i : i + 1]);
    } else if (op === 'rowDel') {
      const next = tr.nextElementSibling || tr.previousElementSibling;
      tr.remove(); if (!table.rows.length) table.remove(); else placeIn(next?.cells[Math.min(i, next.cells.length - 1)]);
    } else if (op === 'colDel') {
      const w = colPct(table, i), nb = i > 0 ? i - 1 : 0;
      [...table.rows].forEach((r) => r.cells[i]?.remove());
      if (!table.rows[0]?.cells.length) table.remove(); else { setCol(table, nb, colPct(table, nb) + w); placeIn(tr.cells[nb]); }
    } else if (op === 'tblFit') { // 열 너비(%)가 남아 있으면 표가 다시 넓어지므로 같이 지운다
      mailTblW(table, ''); mailCells(table).forEach((x) => { x.style.width = ''; x.removeAttribute('width'); });
    } else if (op === 'tblFull') mailTblW(table, '100%');
    else if (op === 'tableDel') table.remove();
    rte.focus(); done();
  };
  const insertTable = (rows, cols) => {
    const w = (100 / cols).toFixed(2);
    inQ = false;
    const row =`<tr>${`<td style="${MAIL_CELL}width:${w}%;"><br></td>`.repeat(cols)}</tr>`;
    exec('insertHTML', `<table data-tbl="1" style="border-collapse:collapse;width:100%;"><tbody>${row.repeat(rows)}</tbody></table><div><br></div>`);
    const t = [...rte.querySelectorAll('table[data-tbl]')].pop(); placeIn(t?.rows[0]?.cells[0]); onSel();
  };
  // 표 크기 고르기: 행×열 격자
  const tablePicker = (btn, kb) => { // kb: 키보드로 열면 격자에 포커스, 화살표로 크기, Enter로 넣기
    const wrap = btn.parentElement, old = wrap.querySelector('.mail-tgrid');
    if (old) { old.close(); return; }
    const R = 8, C = 10, box = document.createElement('div');
    box.className = 'mail-tgrid'; box.tabIndex = -1; box.id = 'mail-tgrid';
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '표 크기');
    box.innerHTML = `<div class="mail-tgrid-c" aria-hidden="true">${Array.from({ length: R * C }, (_, k) => `<span data-r="${Math.floor(k / C) + 1}" data-c="${(k % C) + 1}"></span>`).join('')}</div><div class="mail-tgrid-n" aria-live="polite">표 넣기</div>`;
    const lbl = box.querySelector('.mail-tgrid-n');
    let cr = 1, ccol = 1;
    const mark = (r, cc) => {
      cr = r; ccol = cc;
      box.querySelectorAll('[data-r]').forEach((x) => x.classList.toggle('on', +x.dataset.r <= r && +x.dataset.c <= cc));
      lbl.textContent = `${r} × ${cc}`;
    };
    const onDown = (e) => { if (!box.contains(e.target) && !btn.contains(e.target)) box.close(); };
    const onKey = (e) => {
      if (e.key === 'Escape') { const back = box.contains(document.activeElement); box.close(); if (back) btn.focus(); return; }
      if (document.activeElement !== box) return;
      const mv = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[e.key];
      if (mv) { e.preventDefault(); mark(Math.min(R, Math.max(1, cr + mv[0])), Math.min(C, Math.max(1, ccol + mv[1]))); return; }
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); box.close(); insertTable(cr, ccol); return; }
      if (e.key === 'Tab') { e.preventDefault(); box.close(); btn.focus(); }
    };
    box.close = () => { box.remove(); btn.setAttribute('aria-expanded', 'false'); document.removeEventListener('mousedown', onDown, true); document.removeEventListener('keydown', onKey); };
    box.addEventListener('mousedown', (e) => e.preventDefault());
    box.addEventListener('mouseover', (e) => {
      const t = e.target.closest('[data-r]'); if (!t) return;
      mark(+t.dataset.r, +t.dataset.c);
    });
    box.addEventListener('click', (e) => { const t = e.target.closest('[data-r]'); if (!t) return; box.close(); insertTable(+t.dataset.r, +t.dataset.c); });
    wrap.appendChild(box);
    btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-expanded', 'true'); btn.setAttribute('aria-controls', box.id);
    if (kb) { mark(1, 1); box.focus({ preventScroll: true }); }
    document.addEventListener('mousedown', onDown, true);
    document.addEventListener('keydown', onKey);
  };

  tools.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  tools.querySelectorAll('[data-ex]').forEach((b) => b.addEventListener('click', (e) => {
    const cmd = b.dataset.ex;
    if (cmd === 'table') return tablePicker(b, e.detail === 0);
    if (cmd === 'image') return tools.querySelector('#mail-eimg').click();
    if (['rowAbove', 'rowBelow', 'colLeft', 'colRight', 'rowDel', 'colDel', 'tblFit', 'tblFull', 'tableDel'].includes(cmd)) return tableOp(cmd);
    if (cmd !== 'createLink') return exec(cmd);
    const q = qOn();
    if (q) qrestore(); else restore();
    const range = (q ? qsaved : saved)?.cloneRange();
    const raw = (window.prompt('링크 주소', 'https://') || '').trim();
    if (!raw || raw === 'https://') return;
    const url = /^(https?:|mailto:)/i.test(raw) ? raw : `https://${raw}`;
    const d = q ? qd : document;
    (q ? qd.body : rte).focus(); if (range) { const s = d.getSelection(); s.removeAllRanges(); s.addRange(range); }
    if (d.getSelection().isCollapsed) exec('insertHTML', `<a href="${esc(url)}">${esc(url)}</a>`);
    else exec('createLink', url);
  }));
  const size = tools.querySelector('#mail-esize');
  size.addEventListener('change', () => {
    const px = size.value; if (!px) return;
    const q = qOn(), d = q ? qd : document, root = q ? qd.body : rte;
    if (q) qrestore(); else restore();
    d.execCommand('styleWithCSS', false, false);
    d.execCommand('fontSize', false, '7');
    root.querySelectorAll('font[size="7"]').forEach((n) => { const sp = d.createElement('span'); sp.style.fontSize = `${px}px`; sp.append(...n.childNodes); n.replaceWith(sp); });
    if (q) { qChanged(); qSel(); } else done();
  });
  const font = tools.querySelector('#mail-efont');
  font.addEventListener('change', () => { const f = MAIL_FONTS[Number(font.value)]; if (f) exec('fontName', f[1], true); });
  const bindColor = (id, key, apply) => {
    const inp = tools.querySelector(`#${id}`), bar = tools.querySelector(`[data-bar="${id}"]`);
    bar.style.background = inp.value;
    inp.addEventListener('change', () => { c[key] = inp.value; bar.style.background = inp.value; apply(inp.value); });
  };
  bindColor('mail-ecolor', 'color', (v) => exec('foreColor', v, true));
  bindColor('mail-ebg', 'bg', (v) => exec('hiliteColor', v, true));
  bindColor('mail-ecell', 'cellBg', (v) => {
    const td = curCell(); if (!td) return;
    const table = td.closest('table');
    const picked = saved && !saved.collapsed ? [...table.querySelectorAll('td,th')].filter((x) => saved.intersectsNode(x)) : [];
    (picked.length ? picked : [td]).forEach((x) => { x.style.backgroundColor = v; });
    rte.focus(); done();
  });

  // 열 경계를 끌면 두 열 너비, 표 오른쪽 끝(마지막 열 오른쪽 선)을 끌면 표 전체 너비(px, 편집 칸 폭까지 끌면 100%)
  let hover = null, drag = false;
  rte.addEventListener('mousemove', (e) => {
    if (drag) return;
    const td = e.target.closest && e.target.closest('td,th');
    const ok = td && td.closest('table[data-tbl]') && rte.contains(td) && td.getBoundingClientRect().right - e.clientX <= 5;
    hover = ok ? td : null;
    rte.classList.toggle('col-rs', !!ok);
  });
  rte.addEventListener('mousedown', (e) => {
    if (!hover) return;
    e.preventDefault();
    const td = hover, nx = td.nextElementSibling, table = td.closest('table'), i = td.cellIndex, x0 = e.clientX;
    const tw = table.getBoundingClientRect().width;
    let move;
    if (!nx) { // 표 너비
      const pe = table.parentElement, ps = getComputedStyle(pe), max = pe.clientWidth - parseFloat(ps.paddingLeft) - parseFloat(ps.paddingRight);
      move = (ev) => {
        const w = Math.max(60, Math.min(max, tw + ev.clientX - x0));
        mailTblW(table, w >= max - 2 ? '100%' : `${Math.round(w)}px`);
      };
    } else {
      if (!table.style.width) mailTblW(table, `${Math.round(tw)}px`); // 내용에 맞춘 표는 지금 폭으로 고정하고 열을 나눈다
      const w1 = td.getBoundingClientRect().width, w2 = nx.getBoundingClientRect().width;
      move = (ev) => {
        const d = Math.max(30 - w1, Math.min(w2 - 30, ev.clientX - x0));
        setCol(table, i, ((w1 + d) / tw) * 100); setCol(table, i + 1, ((w2 - d) / tw) * 100);
      };
    }
    drag = true; rte.classList.add('col-drag');
    const up = () => {
      drag = false; rte.classList.remove('col-drag', 'col-rs'); hover = null;
      document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up);
      done();
    };
    document.addEventListener('mousemove', move);
    document.addEventListener('mouseup', up);
  });

  /* 본문 그림 크기: 그림을 누르면 테두리와 네 모서리 손잡이, 끌면 비율 그대로 너비만(칸 폭까지). 겹 상자는 편집기에 붙고 본문 HTML 밖이라 보내는 메일에 남지 않는다 */
  const editor = rte.parentElement;
  try { document.execCommand('enableObjectResizing', false, 'false'); } catch { /* Firefox 기본 손잡이 끄기 */ }
  const sel = document.createElement('div');
  sel.className = 'mail-isel'; sel.hidden = true;
  sel.innerHTML = '<i data-h="nw"></i><i data-h="ne"></i><i data-h="sw"></i><i data-h="se"></i><span class="mail-isz"></span>';
  editor.appendChild(sel);
  let pic = null;
  const imgOf = (n) => (n && n.tagName === 'IMG' && rte.contains(n) && !n.closest('[data-sig]') ? n : null);
  const maxW = (im) => {
    const cell = im.closest('td,th'), box = cell && rte.contains(cell) ? cell : rte, cs = getComputedStyle(box);
    return Math.max(24, box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
  };
  const place = () => {
    if (!pic || !pic.isConnected || !rte.isConnected) { pic = null; sel.hidden = true; return; }
    const r = pic.getBoundingClientRect(), b = editor.getBoundingClientRect();
    Object.assign(sel.style, { left: `${r.left - b.left}px`, top: `${r.top - b.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    sel.hidden = false;
  };
  const pick = (im) => {
    pic = im; place();
    if (im) { const r = document.createRange(); r.setStartAfter(im); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } // 커서는 그림 바로 뒤(그림을 덮는 선택 색 없이)
  };
  const fit = (im) => {
    const go = () => { if (!im.isConnected) return; const m = maxW(im); if ((parseFloat(im.getAttribute('width')) || im.naturalWidth) > m) { mailImgW(im, m); done(); } };
    if (im.complete) go(); else im.addEventListener('load', go, { once: true });
  };
  rte.addEventListener('click', (e) => { const im = imgOf(e.target); if (im) pick(im); });
  rte.addEventListener('keydown', (e) => {
    if (!pic) return;
    if (e.key === 'Backspace' || e.key === 'Delete') { // 고른 그림 지우기(실행 취소 되게 execCommand로)
      e.preventDefault();
      const r = document.createRange(); r.selectNode(pic); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      document.execCommand('delete'); done();
    }
    pic = null; sel.hidden = true;
  });
  rte.addEventListener('input', () => requestAnimationFrame(place));
  new ResizeObserver(() => place()).observe(rte);
  const onOut = (e) => {
    if (!rte.isConnected) { document.removeEventListener('pointerdown', onOut, true); return; }
    if (pic && !sel.contains(e.target) && e.target !== pic) { pic = null; sel.hidden = true; }
  };
  document.addEventListener('pointerdown', onOut, true);
  sel.addEventListener('pointerdown', (e) => {
    const h = e.target.dataset?.h; if (!h || !pic) return;
    e.preventDefault();
    const im = pic, hd = e.target, w0 = im.getBoundingClientRect().width, x0 = e.clientX, max = maxW(im), dir = h.endsWith('e') ? 1 : -1, lbl = sel.querySelector('.mail-isz');
    hd.setPointerCapture(e.pointerId);
    sel.classList.add('drag');
    const move = (ev) => { mailImgW(im, Math.max(24, Math.min(max, w0 + dir * (ev.clientX - x0)))); lbl.textContent = `${im.getAttribute('width')} × ${im.getAttribute('height')}`; place(); };
    const up = () => {
      sel.classList.remove('drag');
      hd.removeEventListener('pointermove', move); hd.removeEventListener('pointerup', up); hd.removeEventListener('pointercancel', up);
      done(); pick(im);
    };
    hd.addEventListener('pointermove', move);
    hd.addEventListener('pointerup', up);
    hd.addEventListener('pointercancel', up);
  });
  // 그림 파일은 커서(끌어 놓은 자리)에 본문 그림으로. 처음 넣을 때 칸 폭보다 크면 칸 폭에 맞춘다. 못 읽은 그림과 다른 파일은 첨부로
  const insertImgs = async (files, at) => {
    const rest = files.filter((f) => !MAIL_IMG_TYPES.includes(f.type)), ok = [];
    for (const f of files.filter((x) => MAIL_IMG_TYPES.includes(x.type))) { const d = await mailImgData(f); if (d) ok.push(d); else { rest.push(f); toast(`${f.name}: 그림으로 넣지 못해 파일로 첨부했습니다`); } }
    if (ok.length && rte.isConnected) {
      inQ = false;
      if (at) { rte.focus(); const s = getSelection(); s.removeAllRanges(); s.addRange(at); saved = at; }
      const before = new Set(rte.querySelectorAll('img'));
      exec('insertHTML', ok.map((d) => `<img src="${d.url}" alt="" width="${d.w}" height="${d.h}" style="width:${d.w}px;height:auto;max-width:100%">`).join(''));
      rte.querySelectorAll('img').forEach((im) => { if (!before.has(im)) fit(im); });
    }
    if (rest.length && ui.mail.compose === c) { c.html = rte.innerHTML; mailAddFiles(rest); }
  };
  rte.mailInsertImgs = (files) => insertImgs(files);
  const imgIn = tools.querySelector('#mail-eimg');
  imgIn.addEventListener('change', () => { insertImgs([...imgIn.files]); imgIn.value = ''; });

  rte.addEventListener('paste', (e) => {
    const dt = e.clipboardData; if (!dt) return;
    const html = dt.getData('text/html'), files = [...dt.files].filter((f) => MAIL_IMG_TYPES.includes(f.type));
    // 캡처·그림 복사: 글자 없는 HTML이면 그림 파일로 넣는다(외부 주소 대신 그림 자체)
    if (files.length && !(html && new DOMParser().parseFromString(html, 'text/html').body.textContent.trim())) { e.preventDefault(); insertImgs(files); return; }
    if (!html) return;
    e.preventDefault();
    const before = new Set(rte.querySelectorAll('img'));
    exec('insertHTML', mailFixHtml(mailSanitize(html.replace(/<!--(Start|End)Fragment-->/g, '')), true));
    rte.querySelectorAll('img').forEach((im) => { if (!before.has(im) && imgOf(im)) fit(im); });
  });
  // 그림 파일은 끌어 놓은 자리에 본문 그림으로, 그 밖의 파일은 첨부로. 본문 안에서 그림을 옮기는 끌기는 브라우저에 맡긴다
  let inner = false;
  rte.addEventListener('dragstart', () => { inner = true; pic = null; sel.hidden = true; });
  rte.addEventListener('dragend', () => { inner = false; });
  rte.addEventListener('dragover', (e) => { if (!inner && [...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); });
  rte.addEventListener('drop', (e) => {
    const files = [...(e.dataTransfer?.files || [])]; if (inner || !files.length) return;
    e.preventDefault();
    if (!files.some((f) => MAIL_IMG_TYPES.includes(f.type))) { c.html = rte.innerHTML; mailAddFiles(files); return; }
    let at = null;
    if (document.caretRangeFromPoint) at = document.caretRangeFromPoint(e.clientX, e.clientY);
    else if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(e.clientX, e.clientY); if (p) { at = document.createRange(); at.setStart(p.offsetNode, p.offset); } }
    insertImgs(files, at && rte.contains(at.startContainer) ? at : null);
  });
}

/* 옵션: 발송 예약 · 서명 · 일반 텍스트 모드 · 중요. [확인]을 눌러야 적용 */
function mailOptions(btn) {
  const c = ui.mail.compose, wrap = btn.parentElement, sig = ui.mail.sig;
  const old = wrap.querySelector('.mail-opt');
  if (old) { old.close(); return; }
  const n = new Date(Date.now() + 3600e3), today = new Date();
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const s = c.sched || { date: ymd(n), h: pad(n.getHours()), m: '00' };
  const box = document.createElement('div');
  box.className = 'mail-opt';
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '옵션'); box.id = 'mail-optbox';
  box.innerHTML = `
    <div class="mail-opt-g"><div class="mail-opt-t">발송 예약</div>
      <div class="mail-opt-row"><label class="mail-opt-hit"><input type="checkbox" class="check" id="op-sched" ${c.sched ? 'checked' : ''} aria-label="발송 예약"></label>
        <input type="date" class="input" id="op-date" value="${s.date}" min="${ymd(today)}" aria-label="날짜">
        <select class="select" id="op-h" aria-label="시">${Array.from({ length: 24 }, (_, i) => pad(i)).map((v) => `<option value="${v}" ${v === s.h ? 'selected' : ''}>${v}시</option>`).join('')}</select>
        <select class="select" id="op-m" aria-label="분">${Array.from({ length: 12 }, (_, i) => pad(i * 5)).map((v) => `<option value="${v}" ${v === s.m ? 'selected' : ''}>${v}분</option>`).join('')}</select></div>
      <div class="mail-opt-tz">GMT+09:00</div></div>
    <div class="mail-opt-g"><div class="mail-opt-t">서명</div>
      <select class="select" id="op-sig" aria-label="서명" ${sig ? '' : 'disabled'}>${sig ? `<option value="1" ${c.sigOn ? 'selected' : ''}>메일 명함</option><option value="0" ${c.sigOn ? '' : 'selected'}>사용 안 함</option>` : '<option value="0">등록된 서명 없음</option>'}</select></div>
    <div class="mail-opt-g"><div class="mail-opt-t">쓰기 옵션</div><label class="mail-opt-ck"><input type="checkbox" class="check" id="op-plain" ${c.plain ? 'checked' : ''}>일반 텍스트 모드</label></div>
    <div class="mail-opt-g"><div class="mail-opt-t">보내기 옵션</div><label class="mail-opt-ck"><input type="checkbox" class="check" id="op-imp" ${c.important ? 'checked' : ''}>중요!</label><label class="mail-opt-ck"><input type="checkbox" class="check" id="op-rcpt" ${c.receipt ? 'checked' : ''}>수신 확인 요청</label></div>
    <button type="button" class="btn primary sm mail-opt-ok" id="op-ok">확인</button>`;
  const q = (sel) => box.querySelector(sel);
  const lock = () => { const on = q('#op-sched').checked; ['#op-date', '#op-h', '#op-m'].forEach((k) => { q(k).disabled = !on; }); };
  const onDown = (e) => { if (!box.contains(e.target) && !btn.contains(e.target)) box.close(); };
  const onKey = (e) => { if (e.key === 'Escape') box.close(); };
  box.close = () => { box.remove(); btn.setAttribute('aria-expanded', 'false'); btn.removeAttribute('aria-controls'); document.removeEventListener('mousedown', onDown, true); document.removeEventListener('keydown', onKey); };
  q('#op-sched').addEventListener('change', lock);
  q('#op-ok').addEventListener('click', () => {
    let sched = null;
    if (q('#op-sched').checked) {
      sched = { date: q('#op-date').value, h: q('#op-h').value, m: q('#op-m').value };
      if (!sched.date || !(mailSchedDate(sched) > Date.now() + 60e3)) return toast('예약 시간은 지금 이후로 정하세요');
    }
    box.close();
    mailApplyOptions(c, { sched, sigOn: q('#op-sig').value === '1', plain: q('#op-plain').checked, important: q('#op-imp').checked, receipt: q('#op-rcpt').checked });
  });
  lock();
  wrap.appendChild(box);
  btn.setAttribute('aria-expanded', 'true'); btn.setAttribute('aria-controls', box.id);
  document.addEventListener('mousedown', onDown, true);
  document.addEventListener('keydown', onKey);
}

function mailApplyOptions(c, o) {
  const sig = ui.mail.sig;
  const sigText = sig ? mailHtmlToText(sig) : '';
  const cutSig = (t) => { const i = sigText ? t.lastIndexOf(sigText) : -1; return i < 0 ? null : (t.slice(0, i) + t.slice(i + sigText.length)).replace(/\s+$/, ''); };
  c.sched = o.sched; c.important = o.important; c.receipt = o.receipt;
  if (o.plain !== c.plain) {
    if (o.plain) c.text = mailHtmlToText(c.html);
    else {
      const cut = c.sigOn ? cutSig(c.text) : null;
      c.html = `${mailTextHtml(cut ?? c.text)}<div><br></div>${cut != null ? mailSigBlock(sig) : ''}`;
      c.sigOn = cut != null;
    }
    c.plain = o.plain;
  }
  if (sig && o.sigOn !== c.sigOn) {
    if (c.plain) c.text = o.sigOn ? `${c.text.replace(/\s+$/, '')}\n\n${sigText}` : cutSig(c.text) ?? c.text;
    else {
      const doc = new DOMParser().parseFromString(c.html, 'text/html');
      doc.body.querySelectorAll('[data-sig]').forEach((x) => x.remove());
      c.html = doc.body.innerHTML + (o.sigOn ? mailSigBlock(sig) : '');
    }
    c.sigOn = o.sigOn;
  }
  mailEdited(c);
  mailDrawCompose();
}

/* 미리보기: 받는 사람·제목·본문(서명·원문 포함)을 보내질 모양 그대로 */
function mailPreview() {
  const c = ui.mail.compose, b = mailComposeBody(c);
  const rows = [['받는 사람', c.to], ...(c.each ? [] : [['참조', c.cc], ['숨은참조', c.bcc]])].filter((r) => r[1].trim());
  const files = [...c.existing, ...c.files].map((x) => x.name).join(', ');
  const w = mailModal(`<div class="mail-pv-head"><h3>${c.important ? '<span class="mail-optchip imp">중요</span>' : ''}${esc(c.subject.trim() || '(제목 없음)')}</h3><button class="iconbtn" type="button" data-close aria-label="닫기">${mi('close')}</button></div>
    <dl class="mail-pv-meta">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(mailTokens(v).join(', '))}</dd>`).join('')}${files ? `<dt>첨부</dt><dd>${esc(files)}</dd>` : ''}${c.sched ? `<dt>발송</dt><dd>${mailSchedLabel(c.sched)} 예약</dd>` : ''}</dl>
    <iframe class="mail-frame" sandbox referrerpolicy="no-referrer" title="미리보기"></iframe>`, 'mail-pvw');
  w.querySelector('iframe').srcdoc = mailFrameDoc(b.contentType === 'Text' ? `<pre>${esc(b.content)}</pre>` : mailCidShow(b.content, c.cids), false);
}

/* 주소록: 자주 연락한 사람(/me/people)에서 골라 해당 칸에 넣는다 */
function mailBook(tok) {
  const label = tok.closest('.mail-field').querySelector('.mail-flbl').firstChild.textContent.trim();
  const picked = new Map();
  const w = mailModal(`<div class="mail-pv-head"><h3>주소록<span class="mail-book-to">${esc(label)}</span></h3><button class="iconbtn" type="button" data-close aria-label="닫기">${mi('close')}</button></div>
    <div class="mail-book-s"><span class="mail-search-ic">${ico('search', 'sm')}</span><input class="input" type="search" placeholder="이름·메일 검색" autocomplete="off" aria-label="주소록 검색"></div>
    <ul class="mail-book-l"><li class="empty">불러오는 중…</li></ul>
    <div class="mail-dialog-actions"><button class="btn" type="button" data-close>취소</button><button class="btn primary" type="button" data-add disabled>추가</button></div>`, 'mail-bookw');
  const list = w.querySelector('.mail-book-l'), inp = w.querySelector('input'), add = w.querySelector('[data-add]');
  let rows = [], timer = null, seq = 0;
  const draw = () => {
    list.innerHTML = rows.length ? rows.map((p, i) => `<li><label><input type="checkbox" class="check" data-i="${i}" ${picked.has(p.address) ? 'checked' : ''}><b>${esc(p.name || p.address)}</b><span class="muted">${esc(p.address)}</span></label></li>`).join('') : '<li class="empty">결과 없음</li>';
  };
  const load = async (term) => {
    const my = ++seq;
    try {
      const qs = term ? `$search=${encodeURIComponent(`"${term.replace(/"/g, '')}"`)}&` : '';
      const j = await G.get(`/me/people?${qs}$top=40&$select=displayName,scoredEmailAddresses`);
      if (my !== seq) return;
      // 이름이나 주소로 찾을 땐 주고받은 메일 주소록(외부 주소)을 앞에, /me/people를 뒤에
      const local = term ? mailAbFind(term, new Set()).slice(0, 20) : [], seen = new Set(local.map((p) => p.address));
      rows = [...local, ...(j.value || []).flatMap((p) => (p.scoredEmailAddresses || []).slice(0, 1).map((s) => ({ name: p.displayName || '', address: (s.address || '').toLowerCase() })))
        .filter((p) => p.address && !seen.has(p.address) && seen.add(p.address))];
      draw();
    } catch (e) { if (my === seq) list.innerHTML = `<li class="empty">${esc(errShow(e.message))}</li>`; }
  };
  list.addEventListener('change', (e) => {
    const i = e.target.dataset.i; if (i == null) return;
    const p = rows[Number(i)];
    if (e.target.checked) picked.set(p.address, p); else picked.delete(p.address);
    add.disabled = !picked.size; add.textContent = picked.size ? `${picked.size}명 추가` : '추가';
  });
  inp.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => load(inp.value.trim()), 250); });
  add.addEventListener('click', () => {
    for (const p of picked.values()) tok.mailAdd(mailLabel(p.name, p.address));
    w.close();
  });
  inp.focus();
  load('');
  mailAbSync().then(() => { if (inp.isConnected && inp.value.trim()) load(inp.value.trim()); });
}

/* 보낸 사람 선택지: 나, 그리고 contact@를 열 수 있으면 contact@ */
function mailFromOpts() {
  const me = typeof G !== 'undefined' && G.account ? G.account : null, out = [];
  // 주소는 계정의 실제 보내는 주소(/me mail). 로그인 토큰의 username은 사명 변경 전 주소(@spaceinve.com)로 남아 있을 수 있다
  const addr = (typeof S !== 'undefined' && S?.me?.mail) || me?.username;
  if (addr) out.push({ box: 'me', label: me?.name ? `${me.name} <${addr}>` : addr });
  if (ui.mail.sharedOk || ui.mail.compose?.box === 'contact') out.push({ box: 'contact', label: MAIL_SHARED });
  return out;
}

/* 첨부: 3MB까지는 한 번에, 150MB까지는 업로드 세션(보낼 때 올린다). 더 크면 OneDrive 링크로 */
function mailAddFiles(list) {
  const c = ui.mail.compose; if (!c) return;
  if (c.sending) return toast('보내는 중입니다');
  for (const file of list) {
    if (file.size > MAIL_MAX_BIG) { toast('150MB 넘는 파일은 OneDrive에 올리고 링크를 넣어 주세요'); continue; }
    if ([...c.existing, ...c.files].reduce((s, f) => s + (f.size || 0), file.size) > MAIL_MAX_BIG) { toast('첨부는 모두 합쳐 150MB까지입니다'); continue; }
    c.files.push(file); mailEdited(c);
  }
  mailDrawCompose();
}

/* 올리는 중인 큰 첨부의 진행률: 첨부 칩과 보내기 버튼에 %. pct가 null이면 지운다 */
let mailFileSeq = 0;
const mailFileKey = (f) => f.mailK || (f.mailK = ++mailFileSeq);
function mailUpProg(c, file, pct) {
  c.pct = c.pct || new Map();
  if (pct == null) c.pct.delete(file); else c.pct.set(file, pct);
  const el = document.querySelector(`#mail-cf [data-fk="${mailFileKey(file)}"]`); if (el) el.textContent = pct == null ? '' : `${pct}%`;
  if (c.sending) document.querySelectorAll('#mail-cf .mail-send').forEach((b) => { b.textContent = pct == null ? '보내는 중…' : `올리는 중 ${pct}%`; });
}

/* 3MB 넘는 첨부: 초안에 업로드 세션을 열고 조각을 차례로 PUT. uploadUrl에 인증이 들어 있어 Authorization 헤더는 붙이지 않는다 */
async function mailUploadBig(c, file) {
  const p = mailMsgP(c.draftId, c.box), fail = (msg) => new Error(`${file.name} 올리기 실패: ${msg}`);
  const s = await G.post(`${p}/attachments/createUploadSession`, { AttachmentItem: { attachmentType: 'file', name: file.name, size: file.size, contentType: file.type || 'application/octet-stream' } });
  let loc = '';
  mailUpProg(c, file, 0);
  try {
    for (let at = 0; at < file.size;) {
      const end = Math.min(at + MAIL_CHUNK, file.size);
      let r = null;
      for (let i = 0; i < 3; i++) { // 네트워크 오류·5xx·429는 두 번 더
        if (i) await new Promise((res) => setTimeout(res, 1500 * i));
        try {
          r = await fetch(s.uploadUrl, { method: 'PUT', headers: { 'Content-Range': `bytes ${at}-${end - 1}/${file.size}`, 'Content-Type': 'application/octet-stream' }, body: file.slice(at, end), signal: AbortSignal.timeout ? AbortSignal.timeout(120000) : undefined });
        } catch { r = null; continue; }
        if (r.ok || (r.status < 500 && r.status !== 429)) break;
      }
      if (!r) throw fail('네트워크를 확인한 뒤 다시 보내 주세요');
      if (!r.ok) { // 영어 원문은 오류 기록에만(graph.js ERRLOG)
        let code = '', raw = ''; try { const j = (await r.json()).error || {}; code = j.code || ''; raw = j.message || ''; } catch { /* 본문 없음 */ }
        const err = fail(ERRLOG.ko(r.status, code, raw, 'PUT', `${p}/attachments/createUploadSession`)); err.status = r.status; err.code = code; err.raw = raw;
        ERRLOG.note(err, 'PUT', s.uploadUrl); throw err;
      }
      loc = r.headers.get('Location') || loc;
      at = end;
      mailUpProg(c, file, Math.floor((at / file.size) * 100));
    }
  } finally { mailUpProg(c, file, null); }
  // 마지막 응답 Location에 첨부 id가 있다. 못 읽으면 초안의 첨부 목록에서 찾는다
  const id = (loc.match(/Attachments\('([^']+)'\)/i) || [])[1];
  if (id) return { id, name: file.name, size: file.size };
  const have = new Set(c.existing.map((a) => a.id));
  const a = (await G.get(`${p}/attachments?$select=id,name,size`)).value.reverse().find((x) => x.name === file.name && !have.has(x.id));
  return a || { id: '', name: file.name, size: file.size };
}

/* it: 그릴 때의 첨부 항목 { att: 올린 첨부 } | { file: 올릴 파일 } — 번호가 아니라 그 객체로 뺀다 (올리는 중에 순서가 바뀌어도) */
async function mailRemoveFile(c, it) {
  if (!it || c.busy || c.sending) return;
  if (it.file) c.files = c.files.filter((x) => x !== it.file);
  else {
    try { await G.del(`${mailMsgP(c.draftId, c.box)}/attachments/${encodeURIComponent(it.att.id)}`); c.existing = c.existing.filter((a) => a.id !== it.att.id); }
    catch (e) { toast(e.message); }
  }
  if (ui.mail.compose === c) mailDrawCompose();
}

/* 주고받은 메일 주소록(2026-11-25): 내 메일함의 보낸 사람, 받는 사람, 참조, 숨은참조를 주소별로 모아 이름과 마지막으로 주고받은 때를 둔다.
   /me/people는 회사 사람 위주라 네이버 같은 외부 주소가 잘 안 나오고(이훈구 0건), 이름 없이 주소로만 온 칸은 이름으로 못 찾는다(배청준 네이버).
   기기 localStorage에 계정별로만 둔다(메일 목록 사본과 같은 방식, 저장소와 서버에 안 올림). 처음엔 최근 1년 최대 3,000통, 그 뒤엔 마지막으로 읽은 때 이후 메일만. */
const MAIL_AB = { key: () => { const u = (typeof G !== 'undefined' && G.account?.username || '').toLowerCase(); return u ? `mailBook:${u}` : null; }, d: null, run: null, wait: new Set() };
const mailAbSkip = (a) => /^(no-?reply|do-?not-?reply|mailer-daemon|postmaster|bounce)/i.test(a);
function mailAbLoad() {
  if (MAIL_AB.d) return MAIL_AB.d;
  const k = MAIL_AB.key(); let v = null;
  try { v = k && JSON.parse(localStorage.getItem(k) || 'null'); } catch { v = null; }
  MAIL_AB.d = v && v.c ? v : { v: 1, at: '', chk: 0, c: {} };
  return MAIL_AB.d;
}
function mailAbPut(d, r, t) {
  const e = r?.emailAddress; if (!e?.address) return;
  const a = e.address.trim().toLowerCase(); if (!a.includes('@') || mailAbSkip(a)) return;
  const x = d.c[a] || (d.c[a] = { n: {}, t: 0 });
  const nm = (e.name || '').trim().replace(/^['"]|['"]$/g, '');
  if (nm && !nm.includes('@')) x.n[nm] = (x.n[nm] || 0) + 1;
  if (t > x.t) x.t = t;
}
/* 마지막으로 읽은 때 이후 메일을 모은다. 10분 안에 읽었으면 건너뛴다. 끝나면 열려 있는 후보 칸을 다시 찾는다 */
function mailAbSync() {
  const d = mailAbLoad(), k = MAIL_AB.key();
  if (!k) return Promise.resolve();
  if (MAIL_AB.run) return MAIL_AB.run;
  if (d.chk && Date.now() - d.chk < 600000) return Promise.resolve();
  MAIL_AB.run = (async () => {
    const since = d.at || `${new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 19)}Z`;
    let junk = '';
    try { junk = (await G.get('/me/mailFolders/junkemail?$select=id')).id || ''; } catch { /* 못 읽으면 거르지 않는다 */ }
    let url = `/me/messages?$select=from,toRecipients,ccRecipients,bccRecipients,receivedDateTime,parentFolderId&$filter=${encodeURIComponent(`receivedDateTime ge ${since}`)}&$orderby=receivedDateTime desc&$top=500`;
    let newest = d.at, n = 0;
    while (url && n < 3000) {
      const j = await G.get(url);
      for (const x of j.value || []) {
        n++;
        if (x.receivedDateTime > (newest || '')) newest = x.receivedDateTime;
        if (junk && x.parentFolderId === junk) continue;
        const t = Date.parse(x.receivedDateTime) || 0;
        [x.from, ...(x.toRecipients || []), ...(x.ccRecipients || []), ...(x.bccRecipients || [])].forEach((r) => mailAbPut(d, r, t));
      }
      url = j['@odata.nextLink'] || null;
    }
    d.at = newest || d.at; d.chk = Date.now();
    try { localStorage.setItem(k, JSON.stringify(d)); } catch { /* 용량이 차면 이번 실행에만 쓴다 */ }
  })().catch(() => {}).finally(() => { MAIL_AB.run = null; MAIL_AB.wait.forEach((f) => f()); });
  return MAIL_AB.run;
}
const mailAbName = (x) => Object.entries(x?.n || {}).sort((p, q) => q[1] - p[1])[0]?.[0] || '';
const mailAbDom = (a) => (a.split('@')[1] || '').toLowerCase();
/* 이름(한글, 영문)이나 주소 일부로 찾는다. 최근 주고받은 순 */
function mailAbFind(term, skip) {
  const d = mailAbLoad(), q = term.toLowerCase().replace(/\s+/g, '');
  if (!q) return [];
  const out = [];
  for (const [a, x] of Object.entries(d.c)) {
    if (skip.has(a)) continue;
    if (a.includes(q) || Object.keys(x.n).some((nm) => nm.toLowerCase().replace(/\s+/g, '').includes(q))) out.push({ name: mailAbName(x), address: a, t: x.t });
  }
  return out.sort((p, r) => r.t - p.t);
}

/* 받는이 칸: 마지막 주소 조각으로 주고받은 메일 주소록(바로)과 /me/people(회사 사람, 자주 연락한 사람)을 같이 찾는다.
   후보가 뜨면 첫 번째가 기본 선택이라 Enter 한 번에 들어간다. 한글 조합 중 Enter는 조합이 끝난 뒤 그 글자로 다시 찾아 첫 후보를 넣고,
   후보가 없으면 입력값을 주소로 확정한다. 이 '미뤄 둔 Enter'(pending)는 다른 키나 새 조합이 오면 버린다.
   12/10: 넣은 직후 IME가 한 번 더 보내는 229 Enter가 pending을 다시 켜 두면, 다음에 '유'만 쳐도 첫 후보 유선열이 저절로 들어갔음 */
let MAIL_SUG_N = 0;
function mailAutocomplete(box) {
  const input = box.querySelector('input:not([type=hidden])'), sug = box.querySelector('.mail-sug');
  let timer = null, items = [], idx = -1, seq = 0, pending = false, loading = false, picked = 0;
  // 화면낭독기: 입력 칸은 combobox, 후보 목록은 listbox, 고른 후보는 aria-activedescendant(포커스는 입력 칸에 그대로)
  const sid = `mail-sug-${++MAIL_SUG_N}`;
  sug.id = sid; sug.setAttribute('role', 'listbox'); sug.setAttribute('aria-label', `${input.getAttribute('aria-label') || '받는 사람'} 후보`);
  input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list'); input.setAttribute('aria-controls', sid); input.setAttribute('aria-expanded', 'false');
  const aria = (key) => {
    const open = !sug.hidden && items.length > 0, li = open && idx >= 0 ? sug.querySelector(`#${sid}-${idx}`) : null;
    input.setAttribute('aria-expanded', String(open));
    if (li) { input.setAttribute('aria-activedescendant', li.id); if (key) li.scrollIntoView({ block: 'nearest' }); } else input.removeAttribute('aria-activedescendant');
  };
  const close = () => { sug.hidden = true; items = []; idx = -1; aria(); };
  const pick = (i) => {
    const p = items[i]; if (!p) return;
    // 넣은 뒤 늦게 오는 회사 사람 검색 결과와, 한글 조합 Enter 뒤 한 번 더 오는 Enter가 같은 이름의 다른 주소를 또 넣지 않게
    clearTimeout(timer); seq++; loading = false; pending = false; picked = Date.now();
    const label = mailLabel(p.name, p.address);
    close();
    if (box.mailAdd) { box.mailAdd(label); input.focus(); return; }
    const parts = input.value.split(/[,;]/); parts.pop();
    input.value = [...parts.map((s) => s.trim()).filter(Boolean), label].join(', ') + ', ';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
  };
  const draw = () => {
    sug.innerHTML = items.map((p, i) => `<li class="${i === idx ? 'on' : ''}" data-i="${i}" id="${sid}-${i}" role="option" aria-selected="${i === idx}"><b>${esc(p.name || p.address)}</b>${p.name ? `<span class="muted">${esc(p.address)}</span>` : ''}<span class="mail-sug-d">${esc(mailAbDom(p.address))}</span></li>`).join('');
    sug.hidden = !items.length;
    sug.querySelectorAll('[data-i]').forEach((li) => li.addEventListener('mousedown', (e) => { e.preventDefault(); pick(Number(li.dataset.i)); }));
    aria();
  };
  // 조합 중 눌린 Enter의 마무리: 후보가 있으면 첫 번째, 없으면 쓴 그대로 주소 칩
  const finish = (my) => {
    if (!pending || my !== seq) return;
    pending = false;
    if (items.length) pick(0); else if (box.mailCommit) box.mailCommit();
  };
  // 나와 이 칸에 이미 넣은 주소는 후보에서 뺀다
  const skipSet = () => {
    const s = new Set([typeof S !== 'undefined' && S?.me?.mail, G.account?.username].filter(Boolean).map((a) => a.toLowerCase()));
    (box.mailToks ? box.mailToks() : []).forEach((t) => s.add(((t.match(/<([^>]+)>$/) || [, t])[1] || '').trim().toLowerCase()));
    return s;
  };
  const search = (immediate) => {
    clearTimeout(timer);
    const my = ++seq;
    const term = input.value.split(/[,;]/).pop().trim();
    if (term.length < 1) { loading = false; close(); finish(my); return; }
    const skip = skipSet(), local = mailAbFind(term, skip);
    items = local.slice(0, 8); idx = items.length ? 0 : -1; draw();
    if (items.length) finish(my);
    if (term.includes('@')) { loading = false; finish(my); return; } // 주소를 치는 중이면 주고받은 주소록만
    loading = true;
    timer = setTimeout(async () => {
      let ppl = [];
      try {
        const j = await G.get(`/me/people?$search=${encodeURIComponent(`"${term.replace(/"/g, '')}"`)}&$top=6&$select=displayName,scoredEmailAddresses`);
        ppl = (j.value || []).flatMap((p) => (p.scoredEmailAddresses || []).map((s) => ({ name: p.displayName && !p.displayName.includes('@') ? p.displayName : '', address: (s.address || '').toLowerCase() })))
          .filter((p) => p.address && !skip.has(p.address));
      } catch { /* 주고받은 주소록 결과만 */ }
      if (my !== seq) return;
      const d = mailAbLoad(), seen = new Set(local.map((p) => p.address)), was = items[idx]?.address;
      ppl.forEach((p) => { if (!p.name) p.name = mailAbName(d.c[p.address]); });
      items = [...local, ...ppl.filter((p) => !seen.has(p.address) && seen.add(p.address))].slice(0, 8);
      idx = items.length ? Math.max(0, items.findIndex((p) => p.address === was)) : -1;
      draw();
      loading = false;
      finish(my);
    }, immediate ? 0 : 250);
  };
  // 주소록을 처음 다 읽으면, 그사이 쳐 둔 글자로 다시 찾는다
  const again = () => { if (!input.isConnected) { MAIL_AB.wait.delete(again); return; } if (document.activeElement === input && input.value.trim()) search(true); };
  MAIL_AB.wait.add(again);
  input.addEventListener('focus', () => { mailAbSync(); });
  input.addEventListener('input', () => search(false));
  input.addEventListener('compositionend', () => { if (pending) search(true); });
  // 새 글자를 치기 시작하면 앞서 눌린 Enter의 '첫 후보 넣기'는 버린다(남아 있으면 다음 글자의 첫 후보가 저절로 들어감)
  input.addEventListener('compositionstart', () => { pending = false; });
  input.addEventListener('keydown', (e) => {
    const enter = e.key === 'Enter' || e.code === 'Enter' || e.code === 'NumpadEnter';
    if (!enter) { if (e.key !== 'Shift' && e.key !== 'Control' && e.key !== 'Alt' && e.key !== 'Meta') pending = false; }
    // 한글 조합 Enter로 넣은 직후 한 번 더 오는 Enter(229 포함)는 버린다
    else if (Date.now() - picked < 400) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (enter && (e.isComposing || e.keyCode === 229)) { e.stopImmediatePropagation(); pending = true; return; }
    // 후보가 아직 없을 때 누른 Enter는 검색 결과를 기다렸다 첫 후보를 넣는다
    if (enter && (pending || (loading && !items.length))) { e.preventDefault(); e.stopImmediatePropagation(); pending = true; return; }
    if (sug.hidden) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); idx = (idx + 1) % items.length; draw(); aria(true); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); idx = (idx - 1 + items.length) % items.length; draw(); aria(true); }
    else if (enter && items.length) { e.preventDefault(); e.stopImmediatePropagation(); clearTimeout(timer); seq++; loading = false; pick(Math.max(idx, 0)); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); } // 열린 후보만 닫고 쓰기 창은 그대로
  }, true); // 캡처: 주소 칩 칸의 Enter(입력값 그대로 확정)보다 먼저
  input.addEventListener('blur', () => setTimeout(() => { if (!pending) close(); }, 120));
}

function mailFileB64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] || '');
    r.onerror = () => reject(new Error(`${file.name} 읽기 실패`));
    r.readAsDataURL(file);
  });
}

/* 초안을 만들거나 고친다. 첨부도 올린다. 반환: 초안 id */
async function mailSaveDraft(c, notify) {
  if (c.loading) { toast('불러오는 중입니다'); return null; }
  if (c.busy || (notify && c.sending)) { if (notify) toast(c.sending ? '보내는 중입니다' : '저장 중입니다'); return null; }
  let msg;
  try {
    msg = {
      subject: c.subject.trim(),
      toRecipients: mailParseAddrs(c.to, '받는 사람'),
      ccRecipients: c.each ? [] : mailParseAddrs(c.cc, '참조'), bccRecipients: c.each ? [] : mailParseAddrs(c.bcc, '숨은참조'),
      body: mailComposeBody(c),
      importance: c.important ? 'high' : 'normal',
      isReadReceiptRequested: !!c.receipt,
    };
  } catch (e) { toast(e.message); return null; }
  // 발송 예약: PidTagDeferredSendTime. 예약을 껐으면 지난 시각으로 덮어 바로 보내지게 한다
  const at = c.sched ? mailSchedDate(c.sched) : c.schedSaved ? Date.parse(MAIL_SCHED_OFF) : 0;
  const ep = at ? [{ id: 'SystemTime 0x3FEF', value: new Date(at).toISOString() }] : [];
  if (ep.length) msg.singleValueExtendedProperties = ep;
  // contact@: 초안을 공유 사서함에 만들고 보낸 사람도 contact@로(SendAs). 보낸 메일은 공유 사서함 보낸편지함에 남는다
  if (c.box === 'contact') msg.from = { emailAddress: { address: MAIL_SHARED, name: 'UNIVERSE INVESTMENT' } };
  const rev = c.rev, n0 = c.existing.length;
  c.busy = true; mailLockFiles(c);
  try {
    if (c.draftId) await G.patch(mailMsgP(c.draftId, c.box), msg);
    else { const d = await G.post(`${mailRoot(c.box)}/messages`, msg); c.draftId = d.id; }
    c.schedSaved = !!c.sched;
    if (!c.plain) await mailImgSync(c);
    while (c.files.length) {
      const file = c.files[0];
      const a = file.size > MAIL_MAX_ATTACH ? await mailUploadBig(c, file) : await G.post(`${mailMsgP(c.draftId, c.box)}/attachments`, {
        '@odata.type': '#microsoft.graph.fileAttachment', name: file.name, contentType: file.type || 'application/octet-stream', contentBytes: await mailFileB64(file),
      });
      c.existing.push({ id: a.id, name: a.name, size: a.size });
      c.files = c.files.filter((x) => x !== file);
    }
    c.saved = c.rev === rev; c.kept = true; // 저장하는 사이에 고쳤으면 아직 저장 안 된 것
    if (c.auto) viewSet('mail.autoDraft', null);
    if (notify) { toast(c.box === 'contact' ? 'contact@ 임시보관함에 저장했습니다' : '임시보관함에 저장했습니다'); mailLoadCounts(); if (ui.mail.compose === c) mailDrawCompose(); }
    return c.draftId;
  } catch (e) {
    toast(e.message); // 초안과 그때까지 올린 첨부는 남는다. 다시 보내면 남은 파일만 올린다
    if (c.existing.length !== n0 && ui.mail.compose === c) mailDrawCompose();
    return null;
  } finally { c.busy = false; mailLockFiles(c); }
}

async function mailSend(c) {
  if (c.sending) return;
  if (c.busy) return toast('저장 중입니다. 잠시 후 다시 눌러 주세요');
  let to, cc, bcc, at = 'to';
  // 주소가 틀리면 알림과 함께 그 칸으로
  const fix = (msg) => {
    toast(msg, { error: true });
    const inp = document.querySelector(`#mail-cf input[type=hidden][name="${at}"]`)?.closest('.mail-tok')?.querySelector('.mail-tok-in'); if (!inp) return;
    inp.setAttribute('aria-invalid', 'true'); inp.addEventListener('input', () => inp.removeAttribute('aria-invalid'), { once: true }); inp.focus();
  };
  try { to = mailParseAddrs(c.to, '받는 사람'); at = 'cc'; cc = c.each ? [] : mailParseAddrs(c.cc, '참조'); at = 'bcc'; bcc = c.each ? [] : mailParseAddrs(c.bcc, '숨은참조'); }
  catch (e) { return fix(e.message); }
  at = 'to';
  if (!to.length) return fix('받는 사람을 입력하세요');
  if (c.sched && !(mailSchedDate(c.sched) > Date.now() + 60e3)) return toast('예약 시간이 지났습니다. 옵션에서 다시 정하세요');
  const each = c.each && to.length > 1;
  const names = (arr) => arr.map((r) => r.emailAddress.name ? `${r.emailAddress.name} <${r.emailAddress.address}>` : r.emailAddress.address).join(', ');
  const ok = await mailConfirm({
    title: c.sched ? '예약 발송할까요?' : each ? `${to.length}명에게 각각 보낼까요?` : '이 메일을 보낼까요?',
    rows: [...(c.box === 'contact' ? [['보낸 사람', MAIL_SHARED]] : []), ['받는 사람', names(to)], ['참조', names(cc)], ['숨은참조', names(bcc)], ['제목', c.subject.trim() || '(제목 없음)'],
      ['첨부', c.existing.length + c.files.length ? `${c.existing.length + c.files.length}개 (${mailSize([...c.existing, ...c.files].reduce((s, f) => s + (f.size || 0), 0))})` : ''],
      ['발송', c.sched ? `${mailSchedLabel(c.sched)} 예약` : ''],
      ['옵션', [c.important && '중요', c.receipt && '수신 확인 요청', each && '개인별 보내기'].filter(Boolean).join(', ')]],
    ok: c.sched ? '예약' : '보내기',
  });
  if (!ok || c.sending || ui.mail.compose !== c) return;
  c.sending = true; mailLockFiles(c); // 보내는 동안(첨부 올리기 포함) 닫기·첨부 빼기·저장을 막는다
  const btns = document.querySelectorAll('#mail-cf [type=submit]'); btns.forEach((b) => { b.disabled = true; b.setAttribute('aria-busy', 'true'); });
  const label = (on) => { document.querySelectorAll('#mail-cf .mail-send').forEach((b) => { b.textContent = on ? '보내는 중…' : '보내기'; }); document.querySelectorAll('#mail-cf .mail-send-m').forEach((b) => b.setAttribute('aria-label', on ? '보내는 중' : '보내기')); };
  const unlock = () => { btns.forEach((b) => { if (b.isConnected) { b.disabled = false; b.removeAttribute('aria-busy'); } }); label(false); };
  label(true);
  const mp = (x) => mailMsgP(x, c.box), sent = [];
  try {
    const id = await mailSaveDraft(c, false); // 큰 첨부는 여기서 업로드 세션으로 올라간다(보내기 버튼에 %)
    if (!id) { unlock(); return; }
    try {
      // 개인별 보내기: 첨부까지 올린 초안을 받는 사람 수만큼 복사해 한 명씩 보낸다
      if (each) {
        for (const r of to.slice(1)) {
          const cp = await G.post(`${mp(id)}/copy`, { destinationId: 'drafts' });
          mailOutAdd(cp.id, c.box);
          try {
            await G.patch(mp(cp.id), { toRecipients: [r], ccRecipients: [], bccRecipients: [] });
            await G.post(`${mp(cp.id)}/send`, {}, { type: 'none' });
          } catch (err) { G.del(mp(cp.id)).catch(() => {}); throw err; } // 못 보낸 복사본은 임시보관함에 남기지 않는다
          sent.push(r);
        }
        await G.patch(mp(id), { toRecipients: [to[0]] });
      }
      await G.post(`${mp(id)}/send`, {}, { type: 'none' });
      if (!c.sched) mailOutAdd(id, c.box); // 예약 메일은 보낼 때까지 남는 게 맞다
      toast(c.sched ? `${mailSchedLabel(c.sched)}에 보냅니다` : each ? `${to.length}명에게 보냈습니다` : '보냈습니다');
      c.sending = false;
      if (ui.mail.compose === c) { ui.mail.compose = null; mailAfterCompose(true); }
    } catch (e) {
      if (sent.length) {
        // 이미 보낸 사람은 빼고 남은 사람만 받는 사람에 남긴다 (다시 눌러도 두 번 가지 않게)
        const done = new Set(sent.map((r) => r.emailAddress.address.toLowerCase()));
        c.to = mailTokens(c.to).filter((t) => !done.has(((t.match(/<([^>]+)>$/) || [, t])[1]).trim().toLowerCase())).join(', ');
        mailEdited(c); c.sending = false;
        if (ui.mail.compose === c) mailDrawCompose();
        toast(`${sent.length}명에게 보냈고 나머지는 실패했습니다: ${e.message}`);
      } else toast(e.message);
      unlock();
    }
  } finally { c.sending = false; mailLockFiles(c); }
}

/* 쓰던 메일을 닫아도 되는지 확인. 답장·전달로 자동 생성된 초안은 저장하지 않았으면 지운다 */
async function mailLeaveCompose() {
  const c = ui.mail.compose; if (!c) return true;
  if (c.busy || c.sending) { toast(c.sending ? '보내는 중입니다' : '저장 중입니다'); return false; }
  if (mailDirty(c) && !(await mailConfirm({ title: '작성 중인 메일을 닫을까요?', rows: [['제목', c.subject.trim() || '(제목 없음)']], ok: '닫기' }))) return false;
  if (ui.mail.compose !== c) return true;
  if (c.auto && !c.kept && c.draftId) { G.del(mailMsgP(c.draftId, c.box)).catch(() => {}); viewSet('mail.autoDraft', null); } // 한 번도 저장하지 않은 답장·전달 초안
  ui.mail.compose = null;
  return true;
}

function mailAfterCompose(sent) {
  const m = ui.mail;
  m.view = m.sel && m.backTo === 'read' ? 'read' : 'list';
  if (sent && mailFid(m.folder) === 'drafts') { m.sel = null; m.msg = null; m.view = 'list'; }
  mailDrawShell(); mailDrawFolders(); mailDrawPane();
  if (sent || mailFid(m.folder) === 'drafts') { mailLoadList(); mailLoadCounts(); }
}
