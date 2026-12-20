/* UNIVERSE WORKS — 처리할 숫자(배지)와 홈 (2026-12-20 홈 개편, design-ref\hiworks-261220\웍스 홈 개편안.md, 사용자 "추천대로")
   배지 기준 하나: 내가 처리해야 하는 건수만 숫자로, 0이면 숨김. 기한 지난 것이 섞이면 빨강(.red), 아니면 파랑. 볼거리(새 후보, 락업, 뉴스)에는 달지 않는다.
   한곳에서 계산(HB_CALC)하고 같은 값을 사이드바(.nav [data-cnt=키]), 홈 바로가기([data-hb=키]), 폰 홈에 칠한다.
     mail     받은편지함 안 읽은 메일(app.js mailUnread가 1분마다 setMailCnt로 넘김)
     cal      오늘 남은 일정(끝나지 않은 것, 종일 포함)
     todos    기한 지남 + 오늘 + 7일 안(app.js todoSoonN), 기한 지남 있으면 빨강
     seal     전자서명 내 차례(seal.js slMine). seal.js slBadge도 사이드바 숫자를 같은 값으로 칠함
     pipeline 파이프라인 연락 기한 지남 + 7일 안(pipeline.js, 홈 연락 목록과 같은 기준), 지남 있으면 빨강
     facts    내가 요청한 팩트시트 중 마지막으로 팩트시트 탭을 연 뒤 새로 나온 것(기기별 기억 localStorage works.fs.seen, 탭을 열면 사라짐)
     cash     이체 요청 '요청 전' 건수, 요청일 7일 전부터 지출일까지만. 탁지원만(대표님은 보기 전용), 요청일 지나면 빨강 */
const HB = { n: {}, red: {}, at: {}, busy: {} };
const HB_TTL = 300000; // 다시 세는 간격(메일은 app.js가 1분마다 따로)
const HB_FS_SEEN = 'works.fs.seen';

function hbSet(k, n, red) {
  n = Math.max(0, Number(n) || 0); HB.n[k] = n; HB.red[k] = !!(red && n);
  hbPaint(k);
}
function hbPaint(k) {
  const n = HB.n[k] || 0, txt = n ? (n > 999 ? '999+' : String(n)) : '';
  document.querySelectorAll(`[data-cnt="${k}"], [data-hb="${k}"]`).forEach((el) => {
    el.textContent = txt; el.classList.toggle('red', !!HB.red[k]);
    if (el.hasAttribute('data-hb')) el.hidden = !n;
  });
  if (k === 'seal' && typeof hmSealPaint === 'function') hmSealPaint();
}
const hbPaintAll = () => Object.keys(HB.n).forEach(hbPaint);

const hbNowHm = () => { const d = new Date(); return `${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
function hbFsSeen() {
  let v = ''; try { v = localStorage.getItem(HB_FS_SEEN) || ''; } catch { /* 기억 못 하면 처음처럼 */ }
  if (!v) { v = `${ymd(addDays(new Date(), -3))}T00:00`; try { localStorage.setItem(HB_FS_SEEN, v); } catch { /* 없어도 된다 */ } } // 처음 쓰는 기기는 최근 3일 것만
  return v;
}
// 팩트시트 탭이나 한 회사 팩트시트를 열면 지금까지 나온 것은 본 것으로
function hbFsSeenNow() {
  try { localStorage.setItem(HB_FS_SEEN, hbNowHm()); } catch { /* 없어도 된다 */ }
  if (HB.n.facts) hbSet('facts', 0);
}
const hbMine = (r) => { const me = (typeof fqMe === 'function' ? fqMe().email : '') || ''; return (!!me && String(r.byEmail || '').toLowerCase() === me) || (!!r.by && r.by === myName()); };

const HB_CALC = {
  cal: async () => {
    const s = new Date(); s.setHours(0, 0, 0, 0);
    const r = await fetchCal(ymd(s), ymd(addDays(s, 1))), now = hbNowHm();
    return [r.events.filter((e) => !e.cancelled && (e.allDay || String(e.end || '').slice(0, 16) > now)).length];
  },
  todos: () => [todoSoonN(), tmTodos().some((t) => t.due && t.due < today())],
  seal: async () => {
    if (typeof slAllowed !== 'function' || !slAllowed()) return null;
    if (!(SL.loaded && Date.now() - SL.at < HB_TTL)) await slLoad();
    if (!SL.loaded) return null;
    HB.sealProg = SL.d.reqs.filter(slIsProg).length;
    return [slMine().length];
  },
  pipeline: async () => {
    if (typeof pipeLoad !== 'function') return null;
    await pipeLoad();
    const td = today(), lim = ymd(addDays(new Date(), 7));
    const list = ppS.items.filter((x) => ppOk(x) && ppLive(x) && ppNext(x) && ppNext(x) <= lim);
    return [list.length, list.some((x) => ppNext(x) < td)];
  },
  facts: async () => {
    if (typeof fqLoad !== 'function') return null;
    await fqLoad();
    if (fqS.err) return null;
    const seen = hbFsSeen();
    return [fqS.req.filter((r) => hbMine(r)).filter((r) => { const st = fqState(r.key, null); return st.fs && !st.wait && String(st.fs.madeAt || `${st.fs.made || ''}T00:00`) > seen; }).length];
  },
  cash: async () => {
    if (typeof csAllowed !== 'function' || !csAllowed() || csRO() || typeof XFE === 'undefined') return null;
    const td = today(), m = XFE.target(td), rq = XFE.reqDay(m);
    if (diffDays(rq, td) > 7) return [0]; // 요청일 7일 전까지는 세지 않는다(자료도 안 읽음)
    if (!CS.loaded) await csLoad();
    if (!CS.loaded) return null;
    const rows = XFE.sendRows(XFE.gather(xfD(), m, td)).filter((r) => r.st === '요청 전');
    return [rows.length, td > rq];
  },
};
// 숫자 다시 세기: 키마다 HB_TTL에 한 번(force면 바로). 실패한 키는 지난 숫자 그대로
function hbAll(force) {
  if (!S) return;
  hbPaintAll();
  if (typeof counts === 'function') counts(); // 할 일은 app.js counts가 hbSet('todos')까지
  for (const [k, fn] of Object.entries(HB_CALC)) {
    if (HB.busy[k] || (!force && HB.at[k] && Date.now() - HB.at[k] < HB_TTL)) continue;
    HB.busy[k] = true; HB.at[k] = Date.now();
    const run = async () => { try { const r = await fn(); if (r) hbSet(k, r[0], r[1]); } catch { /* 숫자는 없어도 된다 */ } finally { HB.busy[k] = false; } };
    if (k === 'facts' || k === 'cash' || k === 'seal') setTimeout(run, k === 'seal' ? 3000 : 4000); else run(); // 큰 파일(fs.json, 자금 자료)은 첫 화면을 그린 뒤에, 전자서명은 seal.js slBadge가 먼저 읽은 것을 씀
  }
}
// 화면을 옮길 때(app.js render 끝): 새로 그린 배지 칠하기, 팩트시트를 봤으면 본 것으로
function hbRoute() {
  if (!S) return;
  const r = route();
  if (r.startsWith('facts/') || (document.body.dataset.route === 'pipeline' && typeof ui === 'object' && ui.dealTab === 'facts')) hbFsSeenNow();
  hbAll();
}
setInterval(() => { if (!document.hidden) hbAll(); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) hbAll(); });

/* ---------- PC 홈(2026-12-20 개편): 맨 위 바로가기 줄 → 왼쪽 좁은 칸(인사, 미니 달력과 고른 날 일정, 전자서명, 업무일지·회의록) / 가운데 넓은 칸(오늘 처리, 아침 브리핑, 딜 피드)
   큰 월 달력은 사이드바 '일정'(#calendar)으로 옮김. 할 일 숫자 네 칸은 배지와 겹쳐 뺌. 폭 1280 아래는 왼쪽 칸 300, 760 아래는 폰 홈 ---------- */
const HM = { m: viewGet('home.m', ''), day: viewGet('home.day', ''), feed: viewGet('home.feed', 'news'), ev: [] };
// 바로가기 7개: [키, 주소, 아이콘, 이름, 보이는 조건]. 권한 없는 칸은 숨김
const HM_QUICK = [
  ['mail', '#mail', 'mail', '메일'],
  ['cal', '#calendar', 'cal', '일정'],
  ['todos', '#todos', 'check', '할 일'],
  ['seal', '#seal', 'pen', '전자서명', () => typeof slAllowed === 'function' && slAllowed()],
  ['pipeline', '#deals/pipeline', 'inbox', '파이프라인'],
  ['facts', '#deals/facts', 'file', '팩트시트'],
  ['cash', '#cash', 'wallet', '자금', () => typeof csAllowed === 'function' && csAllowed()],
];
const hmQuick = () => HM_QUICK.filter((q) => !q[4] || q[4]());
const hmQuickHTML = (cls = 'hm-q') => hmQuick().map(([k, h, i, t]) => `<a href="${h}" class="${cls}"><span class="hm-qi">${ico(i)}<i class="mh-n" data-hb="${k}" hidden></i></span><span class="hm-qt">${t}</span></a>`).join('');

function hmRender() {
  const td = today(), d = new Date();
  const ms = S.milestones.items.filter((m) => m.date >= td).sort((x, y) => x.date.localeCompare(y.date)).slice(0, 2);
  const sl = typeof slAllowed === 'function' && slAllowed();
  PAGE.innerHTML = `<div class="hm">
    <nav class="hm-quick" aria-label="바로가기">${hmQuickHTML()}</nav>
    <div class="hm-body">
      <div class="hm-col hm-left">
        <section class="card hm-me">
          <div class="hm-nm">${esc(myName())} 님</div><div class="hm-dp">${esc(myRole())}</div>
          <div class="hp-kv">
            <div class="kv"><span class="k">${d.getMonth() + 1}월 ${d.getDate()}일 (${WD[d.getDay()]})</span><span class="v blue" id="live-time">${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}</span></div>
            ${G.isOwner ? `<div class="kv"><span class="k">입사 후</span><span class="v">Day-${workDay(td)}</span></div>` : ''}
            ${ms.map((m) => `<a class="kv" href="#calendar" data-hm-day="${m.date}"><span class="k">${esc(m.title.replace(/\s*\(.*\)$/, ''))}</span><span class="v">D-${diffDays(m.date, td)}</span></a>`).join('')}
          </div>
        </section>
        <section class="card hm-cal" id="hm-cal"></section>
        ${sl ? `<section class="card hm-seal"><div class="card-head"><h2>전자서명</h2><a class="btn sm act" href="#seal">전체 보기</a></div>
          <div class="hm-seal2"><a href="#seal/wait"><span>내 차례</span><b data-sl="wait">${HB.n.seal || 0}</b></a><a href="#seal/prog"><span>진행 중</span><b data-sl="prog">${HB.sealProg || 0}</b></a></div></section>` : ''}
        <section class="card sec-notes">
          <div class="card-head"><h2>업무일지·회의록</h2><a class="btn sm act" href="#notes">전체 보기</a></div>
          <div class="card-body"><ul class="list">${homeNotesHtml()}</ul></div>
        </section>
      </div>
      <div class="hm-col hm-main">
        <section class="card hm-today" id="hm-today">${hmTodayHTML()}</section>
        <div id="home-mb" hidden></div>
        <section class="card hm-feed" id="hm-feed"></section>
      </div>
    </div>
  </div>`;
  homeNotesBind(PAGE);
  hmTodayBind();
  hmCalMount();
  hmFeedMount($('#hm-feed'));
  if (typeof mbMount === 'function') mbMount(); // 아침 브리핑(mbrief.js, 탁지원만)
  hbPaintAll(); hmSealPaint();
}

// 오늘 처리: 할 일(기한 지남, 오늘)과 파이프라인 연락(지남, 오늘)을 한 목록에, 그 아래 7일 안. 줄 머리 = 할 일은 체크 칸, 연락은 파이프라인 아이콘
function hmTodayHTML() {
  const td = today(), lim = ymd(addDays(new Date(), 7)), open = tmTodos();
  const pp = typeof ppS === 'object' && typeof ppOk === 'function' ? ppS.items.filter((x) => ppOk(x) && ppLive(x) && ppNext(x) && ppNext(x) <= lim) : [];
  const rows = [
    ...open.filter((t) => t.due && t.due <= lim).map((t) => ({ due: t.due, html: hmTdRow(t) })),
    ...pp.map((x) => ({ due: ppNext(x), html: hmPpRow(x) })),
  ].sort((a, b) => a.due.localeCompare(b.due));
  const now = rows.filter((r) => r.due <= td), soon = rows.filter((r) => r.due > td);
  const n = now.length + soon.length;
  return `<div class="card-head"><h2>오늘 처리${n ? ` <span class="n">${n}</span>` : ''}</h2><a class="btn sm act" href="#todos">할 일</a></div>
    <div class="card-body">${now.length ? `<ul class="list">${now.map((r) => r.html).join('')}</ul>` : '<div class="hm-none">오늘 처리할 일 없음</div>'}
    ${soon.length ? `<div class="sec-label">7일 안</div><ul class="list">${soon.map((r) => r.html).join('')}</ul>` : ''}</div>`;
}
const hmWhen = (due) => { const n = diffDays(due, today()); return n < 0 ? [`${-n}일 지남`, 'over'] : n === 0 ? ['오늘', 'today'] : n === 1 ? ['내일', ''] : [mdw(due), '']; };
function hmTdRow(t) {
  const [w, c] = hmWhen(t.due);
  return `<li><input type="checkbox" class="check" data-toggle="${esc(t.id)}" aria-label="완료"><span class="time hm-w ${c}">${w}</span><div class="t"><div class="ttl">${esc(t.title)}</div></div><span class="hm-kind">할 일</span></li>`;
}
function hmPpRow(x) {
  const [w, c] = hmWhen(ppNext(x));
  return `<li class="click" data-pp-go="${esc(x.id)}"><span class="hm-lead">${ico('inbox', 'sm')}</span><span class="time hm-w ${c}">${w}</span><div class="t"><div class="ttl">${esc(x.name)}</div>${x.action ? `<div class="meta">${esc(x.action)}</div>` : ''}</div><span class="hm-kind">연락</span></li>`;
}
function hmTodayBind() {
  PAGE.querySelectorAll('#hm-today [data-toggle]').forEach((el) => el.addEventListener('change', () => toggleTodo(el.dataset.toggle)));
}

// 전자서명 두 칸: 내 차례(배지와 같은 값), 진행 중(내가 올렸거나 이미 처리한 진행 중 문서)
function hmSealPaint() {
  const w = document.querySelector('[data-sl="wait"]'), p = document.querySelector('[data-sl="prog"]');
  if (w) { w.textContent = HB.n.seal || 0; w.classList.toggle('on', !!HB.n.seal); }
  if (p) p.textContent = HB.sealProg || 0;
}

/* 미니 달력: 일정·할 일·D-day 있는 날 점. 날을 누르면 아래에 그날 것, 처음(고른 날 없음)은 오늘과 내일. 보던 달과 고른 날은 viewSet */
async function hmCalMount() {
  const box = $('#hm-cal'); if (!box) return;
  const now = new Date(), m0 = new Date(now.getFullYear(), now.getMonth(), 1);
  const mon = /^\d{4}-\d{2}$/.test(HM.m) ? new Date(+HM.m.slice(0, 4), +HM.m.slice(5, 7) - 1, 1) : m0;
  const { start, end } = monthGrid(mon);
  hmCalDraw(box, mon);
  try {
    const s = new Date(); s.setHours(0, 0, 0, 0);
    const lo = start < s ? start : s, hi = end > addDays(s, 2) ? end : addDays(s, 2);
    const r = await fetchCal(ymd(lo), ymd(hi));
    if (!box.isConnected) return;
    HM.ev = r.events || []; HM.stale = r.stale;
    hmCalDraw(box, mon);
  } catch (e) { HM.err = errShow(e.message); hmCalDraw(box, mon); }
}
function hmCalDraw(box, mon) {
  const { first, start, n } = monthGrid(mon), td = today();
  let cells = '';
  for (let i = 0; i < n; i++) {
    const d = addDays(start, i), k = ymd(d), has = dayItems(k, HM.ev, true).length;
    const cls = ['hm-d', d.getMonth() !== first.getMonth() ? 'other' : '', k === td ? 'today' : '', k === HM.day ? 'sel' : '', dayCls(d, k), has ? 'dot' : ''].filter(Boolean).join(' ');
    cells += `<button type="button" class="${cls}" data-hm-day="${k}" aria-label="${mdw(k)}${has ? ' 일정 있음' : ''}"${k === HM.day ? ' aria-pressed="true"' : ''}><span class="dn">${d.getDate()}</span></button>`;
  }
  const days = HM.day ? [[mdw(HM.day), HM.day]] : [['오늘', td], ['내일', ymd(addDays(parse(td), 1))]];
  const list = days.map(([h, k]) => {
    const its = dayItems(k, HM.ev, true);
    return `<div class="sec-label">${h}${holName(k) ? ` <span class="hn">${holName(k)}</span>` : ''}</div>${its.length ? `<ul class="list">${its.map((it) => `<li class="click" data-hm-go="${k}"><span class="time">${esc(it.time)}</span><div class="t"><div class="ttl">${esc(it.title)}</div>${it.ev?.location ? `<div class="meta">${esc(it.ev.location)}</div>` : ''}</div>${it.join ? `<a class="btn sm" href="${esc(it.join)}" target="_blank" rel="noopener">참가</a>` : ''}</li>`).join('')}</ul>` : '<div class="hm-none">일정 없음</div>'}`;
  }).join('');
  box.innerHTML = `<div class="card-head"><h2>${first.getFullYear()}년 ${first.getMonth() + 1}월</h2><div class="act hm-cnav">
      <button type="button" class="iconbtn" data-hm-m="-1" aria-label="이전 달">${ico('left')}</button><button type="button" class="iconbtn" data-hm-m="1" aria-label="다음 달">${ico('right')}</button></div></div>
    ${HM.stale ? calStaleBar(HM.stale) : ''}
    <div class="hm-mcal">${WD.map((w, i) => `<div class="wd ${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${w}</div>`).join('')}${cells}</div>
    <div class="card-body hm-day">${HM.err && !HM.ev.length ? `<div class="hm-none">${esc(HM.err)}</div>` : list}</div>`;
  box.querySelectorAll('[data-hm-m]').forEach((b) => b.addEventListener('click', () => {
    const v = +b.dataset.hmM, m = new Date(mon.getFullYear(), mon.getMonth() + v, 1);
    HM.m = `${m.getFullYear()}-${pad(m.getMonth() + 1)}`; viewSet('home.m', HM.m); hmCalMount();
  }));
  box.querySelectorAll('button[data-hm-day]').forEach((b) => b.addEventListener('click', () => {
    HM.day = HM.day === b.dataset.hmDay ? '' : b.dataset.hmDay; viewSet('home.day', HM.day); hmCalDraw(box, mon); // 같은 날을 다시 누르면 오늘과 내일로
  }));
}
// 일정 줄, D-day를 누르면 일정 화면의 그날로
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-hm-go], a.kv[data-hm-day]'); if (!el || e.target.closest('a.btn')) return;
  const k = el.dataset.hmGo || el.dataset.hmDay; if (!k) return;
  e.preventDefault();
  ui.selDay = k; ui.month = new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, 1); ui.calView = 'month'; viewSet('calView', 'month');
  location.hash = '#calendar';
});

/* 딜 피드: 카드 하나에 탭 [뉴스 | 새 후보 | 행사 | 락업 | 회수 | AI 브리핑]. 탭마다 원래 홈 카드 함수(news.js, round.js, events.js, ipo.js, exit.js)의 본문을 5줄까지, 머리 오른쪽 '전체 보기'.
   고른 탭은 viewSet('home.feed'). 줄 클릭은 각 파일이 document에서 받거나(data-ev-go, data-ipo-go) 본문 칸에 한 번 묶음(prenewBind, exitHomeBind) */
const HF_TABS = [
  ['news', '뉴스', () => (typeof newsHomeBlock === 'function' ? newsHomeBlock() : '')],
  ['pn', '새 후보', () => (typeof prenewHomeBlock === 'function' ? prenewHomeBlock() : '')],
  ['ev', '행사', () => (typeof eventsHomeBlock === 'function' ? eventsHomeBlock() : '')],
  ['ipo', '락업', () => (typeof ipoHomeBlock === 'function' ? ipoHomeBlock() : '')],
  ['exit', '회수', () => (typeof exitHomeBlock === 'function' ? exitHomeBlock() : '')],
  ['brief', 'AI 브리핑', () => hfBrief()],
];
const HF_MAX = 5;
function hfBrief() {
  const b = S.briefing, bt = b.mtime ? new Date(b.mtime * 1000) : null;
  return `<section class="card"><div class="card-head"><h2>AI 브리핑</h2>${bt ? `<span class="meta">${bt.getMonth() + 1}/${bt.getDate()} ${pad(bt.getHours())}:${pad(bt.getMinutes())} 갱신</span>` : ''}</div>
    <div class="card-body brief">${b.text ? mdRender(b.text) : '<div class="empty">브리핑 없음</div>'}</div></section>`;
}
const hfTabs = () => HF_TABS.filter(([k]) => k !== 'brief' || S.briefing.text || G.isOwner);
function hmFeedMount(box) {
  if (!box) return;
  const tabs = hfTabs();
  if (!tabs.some(([k]) => k === HM.feed)) HM.feed = tabs[0][0];
  box.innerHTML = `<div class="card-head hf-head"><h2>딜 피드</h2><span class="hf-meta meta"></span><a class="btn sm act hf-all" href="#deals/news" hidden>전체 보기</a></div>
    <div class="tabs hf-tabs" role="tablist">${tabs.map(([k, t]) => `<button type="button" role="tab" data-hf="${k}" aria-selected="${k === HM.feed}" class="${k === HM.feed ? 'on' : ''}">${t}</button>`).join('')}</div>
    <div class="card-body hf-body"><div class="empty">불러오는 중…</div></div>`;
  const body = box.querySelector('.hf-body');
  if (typeof prenewBind === 'function') prenewBind(body);
  if (typeof exitHomeBind === 'function') exitHomeBind(body);
  box.querySelectorAll('[data-hf]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.hf === HM.feed) return;
    HM.feed = b.dataset.hf; viewSet('home.feed', HM.feed);
    box.querySelectorAll('[data-hf]').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-selected', String(on)); });
    hfShow(box);
  }));
  const wrap = box.querySelector('.hf-tabs'); wrap.addEventListener('wheel', (e) => { if (wrap.scrollWidth > wrap.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { wrap.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  hfShow(box);
}
async function hfShow(box) {
  const k = HM.feed, tab = HF_TABS.find((t) => t[0] === k), body = box.querySelector('.hf-body'), all = box.querySelector('.hf-all'), meta = box.querySelector('.hf-meta');
  body.innerHTML = '<div class="empty">불러오는 중…</div>'; all.hidden = true; meta.textContent = '';
  let html = '';
  try { html = await tab[2](); } catch { html = ''; }
  if (!box.isConnected || HM.feed !== k) return;
  const t = document.createElement('template'); t.innerHTML = html || '';
  const card = t.content.querySelector('section') || t.content, cb = card.querySelector('.card-body'), a = card.querySelector('.card-head a[href]'), m = card.querySelector('.card-head .meta');
  if (!cb) { body.innerHTML = '<div class="empty">없음</div>'; return; }
  if (k !== 'brief') { // 5줄까지(요약 줄 포함), 비게 된 목록과 그 앞 소제목은 지움
    [...cb.querySelectorAll('li')].filter((li) => !li.classList.contains('brief-h')).slice(HF_MAX).forEach((li) => li.remove());
    cb.querySelectorAll('ul').forEach((ul) => { if (!ul.querySelector('li:not(.brief-h)')) { if (ul.previousElementSibling?.classList.contains('sec-label')) ul.previousElementSibling.remove(); ul.remove(); } });
  }
  body.innerHTML = cb.innerHTML || '<div class="empty">없음</div>';
  body.classList.toggle('brief', k === 'brief');
  for (const at of all.getAttributeNames()) if (at.startsWith('data-')) all.removeAttribute(at);
  if (a) { all.href = a.getAttribute('href'); all.hidden = false; for (const at of a.getAttributeNames()) if (at.startsWith('data-')) all.setAttribute(at, a.getAttribute(at)); }
  if (m) meta.textContent = m.textContent;
}

/* ---------- 폰 홈(2026-12-20 개편): 날짜와 D-day → 바로가기 4×2(PC와 같은 7개 + 전체) → 오늘(일정, 할 일, 연락 기한) → 아침 브리핑 → 딜 피드 탭.
   '전체'는 나머지 메뉴를 아래 시트로(openSheet, 뒤로 가기로 닫힘). 아래 메뉴 다섯 개는 그대로 ---------- */
function hmMoreMenus() {
  const q = new Set(hmQuick().map(([, h]) => h));
  return [
    ...(typeof roomAllowed === 'function' && roomAllowed() ? [['#room', 'door', '회의실']] : []),
    ['#notes', 'file', '업무일지·회의록'],
    ['#deals/news', 'news', '딜 뉴스'],
    ['#market', 'chart', '시장동향'],
    ...DEAL_GROUPS.map(([g, t, i]) => [`#deals/${g}`, i, t]),
    ['#spacetech', 'spark', '스페이스테크'],
    ['#valuation', 'calc', '가치평가'],
    ['#weekly', 'week', '주간회의'],
    ['#files', 'folder', '공용 폴더'],
    ['#gp', 'flag', 'GP 등록'],
    ...(G.isOwner ? [['#programs', 'box', '프로그램']] : []),
  ].filter(([h]) => !q.has(h));
}
function hmMoreOpen() {
  openSheet(`<h3>전체 메뉴</h3><nav class="mh-grid mh-grid-all">${hmMoreMenus().map(([h, i, t]) => `<a href="${h}" class="mh-it"><span class="mh-ic">${ico(i)}</span><span class="mh-t">${t}</span></a>`).join('')}</nav>`);
}
function renderHomeMobile() {
  const td = today(), d = new Date(), lim = ymd(addDays(new Date(), 7));
  const open = tmTodos(), dueTd = open.filter((t) => t.due && t.due <= td).sort(sortTodos);
  const pp = typeof ppS === 'object' && typeof ppOk === 'function' ? ppS.items.filter((x) => ppOk(x) && ppLive(x) && ppNext(x) && ppNext(x) <= lim).sort((a, b) => ppNext(a).localeCompare(ppNext(b))) : [];
  const ms = S.milestones.items.filter((m) => m.date >= td).sort((x, y) => x.date.localeCompare(y.date)).slice(0, 2);
  const when = (due) => { const [w, c] = hmWhen(due); return `<span class="mh-due ${c === 'over' ? 'red' : c === 'today' ? 'blue' : ''}">${w}</span>`; };
  PAGE.innerHTML = `<div class="mhome">
    <section class="mh-hello">
      <div class="dt">${d.getMonth() + 1}월 ${d.getDate()}일 ${WD[d.getDay()]}요일</div>
      ${ms.length ? `<div class="mh-dd">${ms.map((m) => `<a class="mh-ddc" href="#calendar" data-hm-day="${m.date}"><span>${esc(m.title.replace(/\s*\(.*\)$/, ''))}</span><b>D-${diffDays(m.date, td)}</b></a>`).join('')}</div>` : ''}
    </section>
    <nav class="mh-grid mh-grid-q">${hmQuick().map(([k, h, i, t]) => `<a href="${h}" class="mh-it"><span class="mh-ic">${ico(i)}<i class="mh-n" data-hb="${k}" hidden></i></span><span class="mh-t">${t}</span></a>`).join('')}
      <a href="#" class="mh-it" data-hm-all><span class="mh-ic">${ico('grid')}</span><span class="mh-t">전체</span></a></nav>
    <section class="mh-today">
      <div class="mh-head"><h2>오늘</h2></div>
      <ul class="mh-list" id="mh-ev"><li class="mh-empty">불러오는 중…</li></ul>
      ${dueTd.length ? `<div class="mh-sub">할 일</div><ul class="mh-list">${dueTd.slice(0, 5).map((t) => `
        <li><input type="checkbox" class="check" data-toggle="${esc(t.id)}" aria-label="완료"><span class="mh-tt">${esc(t.title)}</span>${when(t.due)}</li>`).join('')}</ul>
        ${dueTd.length > 5 ? `<a class="mh-more" href="#todos">할 일 ${dueTd.length}건 모두 보기</a>` : ''}` : ''}
      ${pp.length ? `<div class="mh-sub">연락 기한</div><ul class="mh-list">${pp.slice(0, 5).map((x) => `
        <li class="click" data-pp-go="${esc(x.id)}"><span class="mh-tt">${esc(x.name)}</span>${when(ppNext(x))}</li>`).join('')}</ul>
        ${pp.length > 5 ? `<a class="mh-more" href="${PP_HASH}">연락 ${pp.length}건 모두 보기</a>` : ''}` : ''}
    </section>
    <div id="home-mb" hidden></div>
    <section class="card hm-feed mh-feed" id="hm-feed"></section>
  </div>`;
  PAGE.querySelectorAll('[data-toggle]').forEach((el) => el.addEventListener('change', () => toggleTodo(el.dataset.toggle)));
  PAGE.querySelector('[data-hm-all]').addEventListener('click', (e) => { e.preventDefault(); hmMoreOpen(); });
  const s0 = new Date(); s0.setHours(0, 0, 0, 0);
  fetchCal(ymd(s0), ymd(addDays(s0, 1))).then((r) => {
    const box = $('#mh-ev'); if (!box) return;
    const ev = r.events.filter((e) => !e.cancelled);
    box.previousElementSibling?.matches('.cal-stale') && box.previousElementSibling.remove();
    if (r.stale) box.insertAdjacentHTML('beforebegin', calStaleBar(r.stale));
    box.innerHTML = ev.map((e) => `<li class="click" ${e.editable ? `data-ev="${esc(e.id)}"` : 'data-go="#calendar"'}><span class="mh-time">${e.allDay ? '종일' : e.start.slice(11, 16)}</span><span class="mh-tt">${esc(e.subject)}</span>${e.location ? `<span class="mh-loc">${esc(e.location)}</span>` : ''}</li>`).join('') || '<li class="mh-empty">오늘 일정이 없습니다.</li>';
    box.querySelectorAll('[data-go]').forEach((li) => li.addEventListener('click', () => { location.hash = li.dataset.go; }));
    box.querySelectorAll('[data-ev]').forEach((li) => li.addEventListener('click', () => openEventModal(li.dataset.ev, r.events, () => { delete CALC[`${ymd(s0)}|${ymd(addDays(s0, 1))}`]; renderHome(); })));
  }).catch((e) => { const box = $('#mh-ev'); if (box) box.innerHTML = `<li class="mh-empty">${esc(errShow(e.message))}</li>`; });
  hmFeedMount($('#hm-feed'));
  if (typeof mbMount === 'function') mbMount();
  hbPaintAll();
}
