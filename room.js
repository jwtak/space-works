/* 회의실(#room, 2026-12-11): 나라스페이스 'Seoul-11-1109호-Conf Rm 6 (8)' 월간 예약 현황, '예약' 단추나 날짜 칸으로 예약, 내 예약 취소.
   서버는 works-api room 함수(Google 캘린더 API, jw.tak Google 계정 연결). 예약은 jw.tak Google 캘린더에 일정을 만들고 회의실을 초대하는 방식이라
   나라스페이스 쪽에는 모두 jw.tak 일정으로 보이고, 제목 앞 [이름]은 서버가 로그인한 사람 이름으로 붙인다.
   예약과 취소는 서버 비밀값 ROOM_BOOK=1일 때만 열린다(status.book). 판단은 웍스 기능 점검 노트 71절
   12/11 밤: 사용자 "주별 말고 월별로, 대시보드 일정과 같이"로 일정 화면 월간 달력(.mcal, .mweek, .it2, .more2, .cal-more, .mcal-day)과 같은 틀. 주 시간표는 없앰 */
const ROOM_OPEN = true; // 12/11 연결과 읽기 확인 뒤 세 분 계정에 열음. false면 탁지원 계정에만 메뉴
const RM = { st: null, months: {}, month: null, sel: null, poll: 0 };
const RM_SLOT = 30; // 분
const roomAllowed = () => !!WORKS_API && (G.isOwner || (ROOM_OPEN && typeof slAllowed === 'function' && slAllowed()));

async function roomApi(action, body = {}) {
  let r;
  try {
    r = await fetch(`${WORKS_API}/room`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${await G.token()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, action }),
      signal: AbortSignal.timeout ? AbortSignal.timeout(25000) : undefined,
    });
  } catch (e) {
    if (e.status) throw e;
    const err = new Error('웍스 서버가 응답하지 않습니다'); err.status = 0; throw err;
  }
  let j = null;
  try { j = await r.json(); } catch { /* 본문 없음 */ }
  if (!r.ok) { const err = new Error(j?.error || `웍스 서버 오류 ${r.status}`); err.status = r.status; throw err; }
  return j;
}

const RM_BACK = {
  'g-ok': 'Google 계정을 연결했습니다',
  'g-err-account': 'jw.tak@universeinvest.co.kr 계정으로 다시 연결해 주세요',
  'g-err-denied': 'Google 연결을 취소했습니다',
  'g-err-scope': '캘린더 권한을 모두 허용해 주세요',
  'g-err-state': '연결 시간이 지났습니다. 다시 연결해 주세요',
};
const rmHm = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const rmMin = (hm) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
const rmNowStr = () => { const d = new Date(); return `${ymd(d)}T${rmHm(d.getHours() * 60 + d.getMinutes())}`; };
const rmMd = (d) => `${d.getMonth() + 1}/${d.getDate()}`;

// 달 단위로 읽고 1분 동안 다시 쓴다(키 = 그 달 1일). 범위는 그 달이 걸친 주 전체(monthGrid, 앞뒤 주 포함)
async function rmMonth(m, force) {
  const { start, n } = monthGrid(m), k = ymd(new Date(m.getFullYear(), m.getMonth(), 1)), c = RM.months[k];
  if (!force && c && Date.now() - c.at < 60e3) return c.data;
  const data = await roomApi('week', { from: ymd(start), days: n });
  RM.months[k] = { data, at: Date.now() };
  return data;
}

async function renderRoom(page, force) {
  const sub = route().slice(5);
  if (sub) { history.replaceState(null, '', '#room'); if (sub.startsWith('g-')) { toast(RM_BACK[sub] || 'Google 연결을 하지 못했습니다', { error: sub !== 'g-ok' }); RM.st = null; } }
  if (!RM.month) { const v = viewGet('roomMonth', null), n = new Date(); RM.month = v ? parse(v) : new Date(n.getFullYear(), n.getMonth(), 1); RM.sel = viewGet('roomSel', null) || today(); }
  if (force) { RM.months = {}; RM.st = null; }
  page.innerHTML = `<div class="page-head"><h1>회의실</h1><span class="sub">Seoul 11층 1109호 Conf Rm 6</span>
      <div class="tools">${infoBtn('room')}<button class="btn ghost" id="rm-ref">${ico('refresh', 'sm')}새로고침</button><button class="btn primary" id="rm-new" hidden>${ico('plus', 'sm')}예약</button></div></div>
    <section class="card rm-card" id="rm-card"><div class="empty rm-pad">불러오는 중…</div></section>`;
  $('#rm-ref').onclick = () => renderRoom(page, true);
  const card = $('#rm-card');
  try {
    if (!RM.st) RM.st = await roomApi('status');
    if (!card.isConnected) return;
    if (!RM.st.connected) return rmConnectBox(card, RM.st);
    const nb = $('#rm-new'); nb.hidden = !RM.st.book; nb.onclick = () => rmBookOpen(RM.sel >= today() ? RM.sel : null);
    await rmShow(card);
  } catch (e) {
    if (!card.isConnected) return;
    card.innerHTML = `<div class="empty rm-pad">${esc(errShow(e.message))}</div>${e.status === 409 && RM.st?.canConnect ? '<div class="rm-pad rm-conn-act"><button class="btn primary" type="button" id="rm-conn">Google 다시 연결</button></div>' : ''}`;
    $('#rm-conn')?.addEventListener('click', rmConnect);
  }
}

async function rmShow(card, force) {
  viewSet('roomMonth', ymd(RM.month)); viewSet('roomSel', RM.sel);
  const m = RM.month, tok = (rmShow.tok = (rmShow.tok || 0) + 1);
  const d = await rmMonth(m, force);
  if (tok !== rmShow.tok || !card.isConnected || route() !== 'room') return;
  rmDraw(card, d, m);
}

function rmConnectBox(card, st) {
  if (!st.canConnect) { card.innerHTML = '<div class="empty rm-pad">회의실 연결 준비 중</div>'; return; }
  card.innerHTML = `<div class="rm-pad">
    <div class="rm-kv"><span>Google 계정</span><b>jw.tak@universeinvest.co.kr</b></div>
    <div class="rm-kv"><span>상태</span><b>${!st.ready ? 'OAuth 클라이언트 등록 전' : st.broken ? '연결 끊김' : '연결 전'}</b></div>
    <div class="rm-conn-act"><button class="btn primary" type="button" id="rm-conn" ${st.ready ? '' : 'disabled'}>Google 계정 연결</button></div></div>`;
  $('#rm-conn').addEventListener('click', rmConnect);
}
async function rmConnect() {
  try { const { url } = await roomApi('connect'); location.href = url; } catch (e) { toast(errShow(e.message), { error: true }); }
}

const rmCal = (e) => (!e.ours ? 'c-td' : e.resp === 'declined' ? 'c-no' : 'c-team');
const rmResp = (e) => (!e.ours ? '' : e.resp === 'accepted' ? '수락' : e.resp === 'declined' ? '거절' : '수락 대기');
// 그날 일정(일정 화면 dayItemsAll과 같은 시간 표시: 종일, 그날 시작 시각, 앞날부터 이어지면 '계속')
const rmDay = (k, evs) => evs.filter((e) => e.start.slice(0, 10) <= k && e.end > `${k}T00:00`)
  .map((e) => ({ e, time: e.allDay ? '종일' : e.start.slice(0, 10) === k ? e.start.slice(11, 16) : '계속' }))
  .sort((a, b) => (a.time === '종일' ? -1 : 0) - (b.time === '종일' ? -1 : 0) || a.e.start.localeCompare(b.e.start));

// 일정 화면 weekRowsHTML과 같은 틀(.mweek, .wbg, .it2, .more2). 여러 날 일정은 막대, 하루 일정은 '시각 제목' 한 줄, 넘치면 +N
function rmWeeks(start, n, evs, first, td) {
  const MAXL = 3;
  const spanOf = (e) => { const a = e.start.slice(0, 10); let b = e.end.slice(0, 10); if (e.allDay || e.end.slice(11, 16) === '00:00') b = ymd(addDays(parse(b), -1)); return [a, b < a ? a : b]; };
  const multi = evs.map((e) => [e, ...spanOf(e)]).filter(([, a, b]) => b > a), multiI = new Set(multi.map(([e]) => e.i));
  let html = '';
  for (let w = 0; w < n / 7; w++) {
    const ws = ymd(addDays(start, w * 7)), we = ymd(addDays(start, w * 7 + 6));
    const lanes = [], segs = [], hidden = new Array(7).fill(0);
    const place = (c0, c1) => { for (let l = 0; ; l++) { lanes[l] ||= new Array(7).fill(false); if (lanes[l].slice(c0, c1 + 1).every((x) => !x)) { for (let c = c0; c <= c1; c++) lanes[l][c] = true; return l; } } };
    multi.filter(([, a, b]) => a <= we && b >= ws).sort((x, y) => x[1].localeCompare(y[1]) || diffDays(y[2], y[1]) - diffDays(x[2], x[1])).forEach(([e, a, b]) => {
      const c0 = Math.max(0, diffDays(a, ws)), c1 = Math.min(6, diffDays(b, ws));
      segs.push({ l: place(c0, c1), c0, c1, cls: `bar ${rmCal(e)}${a < ws ? ' cont-l' : ''}${b > we ? ' cont-r' : ''}`, i: e.i, text: e.title });
    });
    for (let c = 0; c < 7; c++) {
      const k = ymd(addDays(start, w * 7 + c));
      rmDay(k, evs).filter((x) => !multiI.has(x.e.i)).forEach((x) => segs.push({ l: place(c, c), c0: c, c1: c, cls: `one ${rmCal(x.e)}`, i: x.e.i, tm: /\d/.test(x.time) ? x.time : '', text: x.e.title }));
    }
    let bg = '';
    for (let c = 0; c < 7; c++) {
      const d = addDays(start, w * 7 + c), k = ymd(d);
      const cls = [d.getMonth() !== first.getMonth() ? 'other' : '', k === td ? 'today' : '', k === RM.sel ? 'sel' : '', d.getDay() === 0 ? 'sun' : d.getDay() === 6 ? 'sat' : ''].join(' ');
      bg += `<div class="wbg ${cls}" data-day="${k}" style="grid-column:${c + 1}"><span class="n">${d.getDate()}</span></div>`;
    }
    const shown = segs.filter((sg) => { if (sg.l < MAXL) return true; for (let c = sg.c0; c <= sg.c1; c++) hidden[c]++; return false; });
    html += `<div class="mweek">${bg}${shown.map((sg) => `<span class="it2 ${sg.cls}" data-ev="${sg.i}" title="${esc((sg.tm ? `${sg.tm} ` : '') + sg.text)}" style="grid-column:${sg.c0 + 1} / ${sg.c1 + 2};grid-row:${sg.l + 2}">${sg.tm ? `<span class="tm">${esc(sg.tm)} </span>` : ''}${esc(sg.text)}</span>`).join('')}${hidden.map((h, c) => (h ? `<button type="button" class="more2" data-more="${ymd(addDays(start, w * 7 + c))}" style="grid-column:${c + 1}">+${h}</button>` : '')).join('')}</div>`;
  }
  return html;
}

// '+N' 작은 창(일정 화면 calMoreOpen과 같은 .cal-more)
let rmMoreBox = null, rmMoreShut = 0;
function rmMoreClose() { const m = rmMoreBox; if (!m) return; rmMoreBox = null; m.box.remove(); m.off(); m.unbind(); }
function rmMoreOpen(btn, evs) {
  rmMoreClose();
  const k = btn.dataset.more, its = rmDay(k, evs), r = btn.closest('.mweek')?.querySelector(`.wbg[data-day="${k}"]`)?.getBoundingClientRect() || btn.getBoundingClientRect();
  const box = document.createElement('div');
  box.className = 'cal-more'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', `${mdw(k)} 회의실 예약`);
  box.innerHTML = `<div class="cal-more-hd">${mdw(k)}</div><ul>${its.map((x) => `<li><button type="button" class="cm-it ${rmCal(x.e)}" data-ev="${x.e.i}" title="${esc(x.e.title)}">${/\d/.test(x.time) ? `${x.time} ` : ''}${esc(x.e.title)}</button></li>`).join('')}</ul>`;
  document.body.appendChild(box);
  const w = box.offsetWidth, h = box.offsetHeight;
  box.style.left = `${Math.max(16, Math.min(r.left + (r.width - w) / 2, innerWidth - w - 16))}px`;
  box.style.top = `${Math.max(16, Math.min(r.top - 4, innerHeight - h - 16))}px`;
  const away = (e) => { if (!box.contains(e.target)) { if (e.type === 'mousedown') rmMoreShut = Date.now(); rmMoreClose(); } }, key = (e) => { if (e.key === 'Escape') rmMoreClose(); };
  const drop = () => { if (rmMoreBox?.box === box) { rmMoreBox = null; box.remove(); unbind(); } };
  const unbind = () => { document.removeEventListener('mousedown', away, true); document.removeEventListener('keydown', key, true); removeEventListener('resize', rmMoreClose); };
  document.addEventListener('mousedown', away, true); document.addEventListener('keydown', key, true); addEventListener('resize', rmMoreClose);
  rmMoreBox = { box, off: pushLayer(drop, drop), unbind };
  box.querySelectorAll('[data-ev]').forEach((x) => x.addEventListener('click', () => { rmMoreClose(); rmEvOpen(evs[Number(x.dataset.ev)]); }));
  box.querySelector('button')?.focus();
}

function rmDraw(card, d, m) {
  const { first, start, n } = monthGrid(m), td = today(), canBook = !!RM.st?.book, mob = isMobile();
  const evs = (d.events || []).map((e, i) => ({ ...e, i }));
  let grid;
  if (mob) { // 폰: 일정 화면과 같은 칸(.mcal .c, 3개까지와 +N) + 아래 고른 날 목록
    let cells = '';
    for (let i = 0; i < n; i++) {
      const x = addDays(start, i), k = ymd(x), its = rmDay(k, evs);
      const cls = [x.getMonth() !== first.getMonth() ? 'other' : '', k === td ? 'today' : '', k === RM.sel ? 'sel' : '', x.getDay() === 0 ? 'sun' : x.getDay() === 6 ? 'sat' : ''].join(' ');
      cells += `<div class="c ${cls}" data-day="${k}"><div class="n ${k === RM.sel && k !== td ? 'ring' : ''}">${x.getDate()}</div>${its.slice(0, 3).map((y) => `<span class="it ${rmCal(y.e)}" data-ev="${y.e.i}" title="${esc(y.e.title)}">${/\d/.test(y.time) ? y.time + ' ' : ''}${esc(y.e.title)}</span>`).join('')}${its.length > 3 ? `<span class="it more">+${its.length - 3}</span>` : ''}</div>`;
    }
    grid = `<div class="mcal">${WD.map((w, i) => `<div class="wd ${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${w}</div>`).join('')}${cells}</div>`;
  } else grid = `<div class="mcal bars"><div class="mwd">${WD.map((w, i) => `<div class="wd ${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${w}</div>`).join('')}</div>${rmWeeks(start, n, evs, first, td)}</div>`;
  const sel = rmDay(RM.sel, evs);
  const rows = sel.map((x) => `<li class="click" data-ev="${x.e.i}"><span class="k ${rmCal(x.e)}"><i class="cdot"></i>${x.time}</span><div class="t"><div class="ttl">${esc(x.e.title)}</div>${rmResp(x.e) ? `<div class="meta">${rmResp(x.e)}</div>` : ''}</div></li>`).join('');
  card.innerHTML = `<div class="card-head">
      <div class="mcal-nav"><button class="iconbtn" data-m="-1" aria-label="이전 달">${ico('left')}</button><span class="ym">${first.getFullYear()}년 ${first.getMonth() + 1}월</span><button class="iconbtn" data-m="1" aria-label="다음 달">${ico('right')}</button></div>
      <button class="btn sm" data-m="0">오늘</button>
      <div class="cal-filter act"><span class="cf c-team"><i class="cdot"></i>우리 예약</span><span class="cf c-td"><i class="cdot"></i>나라스페이스</span></div>
    </div>${grid}
    <div class="mcal-day">
      <div class="day-head"><span class="hd">${mdw(RM.sel)}</span><div class="tools">${canBook && RM.sel >= td ? `<button class="btn sm" data-new>${ico('plus', 'sm')}예약</button>` : ''}</div></div>
      ${rows ? `<ul class="list">${rows}</ul>` : '<div class="muted" style="font-size:var(--fs-md);padding:6px 0">예약 없음</div>'}
    </div>`;
  const nav = (v) => {
    if (v === 0) { const t = new Date(); RM.month = new Date(t.getFullYear(), t.getMonth(), 1); RM.sel = today(); }
    else {
      RM.month = new Date(RM.month.getFullYear(), RM.month.getMonth() + v, 1);
      const t = new Date(); RM.sel = t.getMonth() === RM.month.getMonth() && t.getFullYear() === RM.month.getFullYear() ? today() : ymd(RM.month);
    }
    card.querySelector('.mcal')?.classList.add('loading');
    rmShow(card).catch((e) => toast(errShow(e.message), { error: true }));
  };
  card.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => nav(Number(b.dataset.m))));
  const gEl = card.querySelector('.mcal');
  let tx = null, ty = null; // 폰 좌우 밀기로 달 넘김(일정 화면과 같이)
  gEl.addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
  gEl.addEventListener('touchend', (e) => {
    if (tx === null) return;
    const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty; tx = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) nav(dx < 0 ? 1 : -1);
  }, { passive: true });
  card.querySelectorAll('.more2').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); rmMoreOpen(b, evs); }));
  card.querySelectorAll('[data-ev]').forEach((x) => x.addEventListener('click', (e) => { e.stopPropagation(); rmEvOpen(evs[Number(x.dataset.ev)]); }));
  card.querySelectorAll('.mcal [data-day]').forEach((c) => c.addEventListener('click', () => {
    if (Date.now() - rmMoreShut < 600) return;
    RM.sel = c.dataset.day; viewSet('roomSel', RM.sel); rmDraw(card, d, m);
    if (!mob && canBook && RM.sel >= td) rmBookOpen(RM.sel); // PC는 날짜 칸을 누르면 그날로 예약 창(일정 화면처럼)
  }));
  card.querySelector('[data-new]')?.addEventListener('click', () => rmBookOpen(RM.sel));
}

function rmEvOpen(e) {
  const dt = parse(e.start.slice(0, 10));
  const when = `${rmMd(dt)} (${WD[dt.getDay()]}) ${e.allDay ? '종일' : `${e.start.slice(11)}–${e.end.slice(11)}`}`;
  const st = !e.ours ? '' : e.resp === 'accepted' ? '수락' : e.resp === 'declined' ? '거절' : '수락 대기';
  const can = e.canCancel && RM.st?.book && e.end > rmNowStr();
  openSheet(`<h3>${esc(e.title)}</h3>
    <div class="rm-kv"><span>시간</span><b>${esc(when)}</b></div>
    <div class="rm-kv"><span>예약</span><b>${e.ours ? esc(e.who || 'jw.tak 계정') : '나라스페이스'}</b></div>
    ${st ? `<div class="rm-kv"><span>회의실 응답</span><b>${st}</b></div>` : ''}
    <div class="rm-acts">${can ? '<button class="btn ghost danger" type="button" id="rm-cx">예약 취소</button>' : ''}<button class="btn" type="button" data-x>닫기</button></div>`, (el, close) => {
    el.querySelector('[data-x]').onclick = close;
    el.querySelector('#rm-cx')?.addEventListener('click', async (ev) => {
      if (!confirm('이 예약을 취소할까요?')) return;
      const b = ev.currentTarget; b.disabled = true;
      try { await roomApi('cancel', { id: e.id }); close(); toast('예약을 취소했습니다'); rmRefresh(); } catch (err) { b.disabled = false; toast(errShow(err.message), { error: true }); }
    });
  });
}

// 그 시간에 이미 잡힌 예약(거절된 우리 예약은 뺌). 그 달을 아직 안 읽었으면 읽는다
async function rmClash(date, s, e) {
  const x = parse(date), d = await rmMonth(new Date(x.getFullYear(), x.getMonth(), 1));
  const a = `${date}T${s}`, b = `${date}T${e}`;
  return (d.events || []).find((v) => v.resp !== 'declined' && v.start < b && v.end > a) || null;
}

// '예약' 단추(날짜·시간 없이)나 빈 칸(그 날짜·시각)에서 연다
function rmBookOpen(day, t) {
  if (day && !t) { // 날짜만: 오늘이면 다음 30분 칸, 다른 날은 9시
    if (day === today()) day = null; else t = '09:00';
  }
  if (!day) { // 다음 30분 칸, 19시 넘었으면 다음 평일 9시
    const n = new Date(); let m = Math.ceil((n.getHours() * 60 + n.getMinutes()) / RM_SLOT) * RM_SLOT, dd = n;
    if (m > 19 * 60 || n.getDay() % 6 === 0) { dd = addDays(n, 1); while (dd.getDay() % 6 === 0) dd = addDays(dd, 1); m = 9 * 60; }
    m = Math.max(m, 8 * 60); day = ymd(dd); t = rmHm(m);
  }
  const s = rmMin(t), e0 = Math.min(s + 60, 1440 - RM_SLOT);
  const opts = (from, to, sel) => { let h = ''; for (let m = from; m <= to; m += RM_SLOT) h += `<option ${m === sel ? 'selected' : ''}>${rmHm(m)}</option>`; return h; };
  openSheet(`<h3>회의실 예약</h3>
    <form class="cal-form rm-form" id="rm-f">
      <div class="field wide"><label for="rm-title">제목</label><div class="rm-pre"><span>[${esc(myName() || '나')}]</span><input class="input" id="rm-title" name="title" maxlength="80" required autocomplete="off"></div></div>
      <div class="field half"><label for="rm-date">날짜</label><input class="input" type="date" id="rm-date" name="date" value="${day}" min="${today()}" required></div>
      <div class="field"><label for="rm-s">시작</label><select class="select" id="rm-s" name="start">${opts(0, 1410, s)}</select></div>
      <div class="field"><label for="rm-e">끝</label><select class="select" id="rm-e" name="end">${opts(30, 1440 - RM_SLOT, Math.max(e0, s + RM_SLOT))}</select></div>
      <div class="rm-chk wide" id="rm-chk" role="status"></div>
      <div class="actions"><button class="btn primary" type="submit">예약</button><button class="btn" type="button" data-x>취소</button></div>
    </form>`, (el, close) => {
    const f = el.querySelector('#rm-f'), sS = f.start, sE = f.end, chk = el.querySelector('#rm-chk'), btn = f.querySelector('[type=submit]');
    let seq = 0, bad = true;
    const check = async () => {
      const q = ++seq, date = f.date.value;
      bad = true; btn.disabled = true;
      if (!date) { chk.textContent = ''; return; }
      if (rmMin(sE.value) <= rmMin(sS.value)) { chk.className = 'rm-chk wide no'; chk.textContent = '끝 시간이 시작보다 늦어야 함'; return; }
      if (`${date}T${sE.value}` <= rmNowStr()) { chk.className = 'rm-chk wide no'; chk.textContent = '지난 시간'; return; }
      chk.className = 'rm-chk wide'; chk.textContent = '확인 중…';
      try {
        const c = await rmClash(date, sS.value, sE.value);
        if (q !== seq) return;
        if (c) { chk.className = 'rm-chk wide no'; chk.textContent = `겹침: ${c.allDay ? '종일' : `${c.start.slice(11)}–${c.end.slice(11)}`} ${c.title}`; return; }
        chk.className = 'rm-chk wide ok'; chk.textContent = '빈 시간'; bad = false; btn.disabled = false;
      } catch (err) { if (q === seq) { chk.className = 'rm-chk wide'; chk.textContent = ''; bad = false; btn.disabled = false; } } // 확인 못 하면 서버가 다시 봄
    };
    el.querySelector('[data-x]').onclick = close;
    sS.addEventListener('change', () => { if (rmMin(sE.value) <= rmMin(sS.value)) sE.value = rmHm(Math.min(rmMin(sS.value) + 60, 1440 - RM_SLOT)); check(); });
    sE.addEventListener('change', check); f.date.addEventListener('change', check);
    check();
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (bad) return;
      btn.disabled = true;
      try {
        await roomApi('book', { title: f.title.value.trim(), date: f.date.value, start: sS.value, end: sE.value });
        close(); toast('예약 초대를 보냈습니다');
        const bd = parse(f.date.value); RM.month = new Date(bd.getFullYear(), bd.getMonth(), 1); RM.sel = f.date.value;
        rmRefresh(true);
      } catch (err) { btn.disabled = false; toast(errShow(err.message), { error: true }); if (err.status === 409) { RM.months = {}; check(); } }
    });
  });
}

// 예약·취소 뒤 다시 읽기. 회의실 수락은 몇 초 걸려 수락 대기가 남았으면 5초, 15초 뒤 한 번 더
async function rmRefresh(poll) {
  RM.months = {};
  const card = () => (route() === 'room' ? $('#rm-card') : null);
  if (card()) await rmShow(card()).catch(() => {});
  if (!poll) return;
  const p = (RM.poll = RM.poll + 1);
  for (const ms of [5000, 10000]) {
    await new Promise((r) => setTimeout(r, ms));
    if (p !== RM.poll || !card() || document.querySelector('.sheet-wrap')) return;
    if (!(RM.months[ymd(RM.month)]?.data?.events || []).some((e) => e.ours && e.resp === 'needsAction')) return;
    await rmShow(card(), true).catch(() => {});
  }
}

TAB_INFO.room = {
  title: '회의실',
  rows: [
    ['회의실', 'Seoul-11-1109호-Conf Rm 6 (8), 나라스페이스 Google 리소스 캘린더'],
    ['예약', ['오른쪽 위 예약 단추나 날짜 칸(폰은 날짜를 고른 뒤 아래 예약)에서. 날짜와 시간을 고르면 빈 시간인지 바로 확인', 'jw.tak Google 캘린더 일정으로 만들어 회의실에 초대', '나라스페이스 쪽에는 모두 jw.tak 일정으로 보여 제목 앞에 예약한 사람 이름을 붙임', '회의실 응답은 수락, 대기, 거절. 겹치는 시간은 거절']],
    ['취소', '내가 잡은 예약만. 회의실에도 취소 알림이 감'],
  ],
};
