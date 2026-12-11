/* 회의실(#room, 2026-12-11): 나라스페이스 'Seoul-11-1109호-Conf Rm 6 (8)' 주간 예약 현황, '예약' 단추나 빈 칸으로 예약, 내 예약 취소.
   서버는 works-api room 함수(Google 캘린더 API, jw.tak Google 계정 연결). 예약은 jw.tak Google 캘린더에 일정을 만들고 회의실을 초대하는 방식이라
   나라스페이스 쪽에는 모두 jw.tak 일정으로 보이고, 제목 앞 [이름]은 서버가 로그인한 사람 이름으로 붙인다.
   예약과 취소는 서버 비밀값 ROOM_BOOK=1일 때만 열린다(status.book). 판단은 웍스 기능 점검 노트 71절
   12/11 밤: 일정 화면 월간 달력 카드(.card-head, .mcal-nav, .cal-filter, .mcal .wd, .mweek .it2, .c-team/.c-td 색)에 모양을 맞춤 */
const ROOM_OPEN = true; // 12/11 연결과 읽기 확인 뒤 세 분 계정에 열음. false면 탁지원 계정에만 메뉴
const RM = { st: null, weeks: {}, mon: null, day: null, poll: 0 };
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

// 주 단위로 읽고 1분 동안 다시 쓴다(키 = 그 주 월요일)
async function rmWeek(mon, force) {
  const k = ymd(mon), c = RM.weeks[k];
  if (!force && c && Date.now() - c.at < 60e3) return c.data;
  const data = await roomApi('week', { from: k, days: 7 });
  RM.weeks[k] = { data, at: Date.now() };
  return data;
}

async function renderRoom(page, force) {
  const sub = route().slice(5);
  if (sub) { history.replaceState(null, '', '#room'); if (sub.startsWith('g-')) { toast(RM_BACK[sub] || 'Google 연결을 하지 못했습니다', { error: sub !== 'g-ok' }); RM.st = null; } }
  if (!RM.mon) { const v = viewGet('roomMon', null); RM.mon = v && v >= ymd(addDays(weekStart(new Date()), -28)) ? parse(v) : weekStart(new Date()); }
  if (force) { RM.weeks = {}; RM.st = null; }
  page.innerHTML = `<div class="page-head"><h1>회의실</h1><span class="sub">Seoul 11층 1109호 Conf Rm 6</span>
      <div class="tools">${infoBtn('room')}<button class="btn ghost" id="rm-ref">${ico('refresh', 'sm')}새로고침</button><button class="btn primary" id="rm-new" hidden>${ico('plus', 'sm')}예약</button></div></div>
    <section class="card rm-card" id="rm-card"><div class="empty rm-pad">불러오는 중…</div></section>`;
  $('#rm-ref').onclick = () => renderRoom(page, true);
  const card = $('#rm-card');
  try {
    if (!RM.st) RM.st = await roomApi('status');
    if (!card.isConnected) return;
    if (!RM.st.connected) return rmConnectBox(card, RM.st);
    const nb = $('#rm-new'); nb.hidden = !RM.st.book; nb.onclick = () => rmBookOpen();
    await rmShow(card);
  } catch (e) {
    if (!card.isConnected) return;
    card.innerHTML = `<div class="empty rm-pad">${esc(errShow(e.message))}</div>${e.status === 409 && RM.st?.canConnect ? '<div class="rm-pad rm-conn-act"><button class="btn primary" type="button" id="rm-conn">Google 다시 연결</button></div>' : ''}`;
    $('#rm-conn')?.addEventListener('click', rmConnect);
  }
}

async function rmShow(card, force) {
  viewSet('roomMon', ymd(RM.mon));
  const mon = RM.mon, tok = (rmShow.tok = (rmShow.tok || 0) + 1);
  const d = await rmWeek(mon, force);
  if (tok !== rmShow.tok || !card.isConnected || route() !== 'room') return;
  rmDraw(card, d, mon);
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

// 겹치는 일정은 나란히(줄 번호 lane, 묶음 안 줄 수 n)
function rmLanes(list) {
  const out = []; let grp = [], end = -1;
  const flush = () => { const n = Math.max(...grp.map((x) => x.lane)) + 1; grp.forEach((x) => { x.n = n; out.push(x); }); grp = []; };
  list.sort((a, b) => a.s - b.s || b.e - a.e).forEach((x) => {
    if (grp.length && x.s >= end) flush();
    const used = new Set(grp.filter((y) => y.e > x.s).map((y) => y.lane));
    let l = 0; while (used.has(l)) l++;
    x.lane = l; grp.push(x); end = Math.max(end, x.e);
  });
  if (grp.length) flush();
  return out;
}

const rmCal = (e) => (!e.ours ? 'c-td' : e.resp === 'declined' ? 'c-no' : 'c-team');
const rmResp = (e) => (!e.ours ? '' : e.resp === 'accepted' ? '수락' : e.resp === 'declined' ? '거절' : '대기');

function rmDraw(card, d, mon) {
  const td = today(), now = rmNowStr(), nowMin = rmMin(now.slice(11)), mob = isMobile(), canBook = !!RM.st?.book;
  const days = [...Array(7)].map((_, i) => addDays(mon, i)).map((x) => ({ d: x, k: ymd(x) }));
  const evs = (d.events || []).map((e, i) => ({ ...e, i }));
  const on = (k) => evs.filter((e) => e.start < `${ymd(addDays(parse(k), 1))}T00:00` && e.end > `${k}T00:00`);
  let cols = days.filter((x, i) => i < 5 || on(x.k).length);
  if (mob) {
    if (!RM.day || !days.some((x) => x.k === RM.day)) RM.day = (days.find((x) => x.k === td) || days[0]).k;
    cols = days.filter((x) => x.k === RM.day);
  }
  // 시간 범위: 08～20시, 그 밖에 일정이 있으면 넓힌다
  let h0 = 8 * 60, h1 = 20 * 60;
  cols.forEach((c) => {
    c.a = on(c.k).filter((e) => e.allDay);
    c.t = on(c.k).filter((e) => !e.allDay).map((e) => {
      const s = e.start.slice(0, 10) < c.k ? 0 : rmMin(e.start.slice(11)), en = e.end.slice(0, 10) > c.k ? 1440 : rmMin(e.end.slice(11));
      return { ...e, s, e: Math.max(en, s + 15) };
    });
    c.t.forEach((x) => { h0 = Math.min(h0, Math.floor(x.s / 60) * 60); h1 = Math.max(h1, Math.ceil(x.e / 60) * 60); });
  });
  h1 = Math.min(h1, 1440);
  const PX = 24, slots = (h1 - h0) / RM_SLOT, hasAll = cols.some((c) => c.a.length);
  const evBtn = (e, style = '') => `<button type="button" class="rm-ev ${rmCal(e)}" data-ev="${e.i}" ${style} title="${esc(e.title)}">
      <span class="rm-ev-t">${esc(e.title)}</span><span class="rm-ev-m"><span class="tm">${e.allDay ? '종일' : `${e.start.slice(11)}–${e.end.slice(11)}`}</span>${rmResp(e) ? `<b>${rmResp(e)}</b>` : ''}</span></button>`;
  const wdCls = (x) => [x.k === td ? 'today' : '', x.d.getDay() === 0 ? 'sun' : x.d.getDay() === 6 ? 'sat' : ''].join(' ');
  const head = `<div class="rm-row rm-hd"><div></div>${cols.map((c) => `<div class="wd ${wdCls(c)}">${WD[c.d.getDay()]}<span class="n">${c.d.getDate()}</span></div>`).join('')}</div>`;
  const allRow = hasAll ? `<div class="rm-row rm-all"><div class="rm-tl">종일</div>${cols.map((c) => `<div class="rm-allc">${c.a.map((e) => evBtn(e)).join('')}</div>`).join('')}</div>` : '';
  const times = [...Array((h1 - h0) / 60)].map((_, i) => `<div class="rm-hr" style="top:${i * 2 * PX}px">${rmHm(h0 + i * 60)}</div>`).join('');
  const colHtml = (c) => {
    const lines = canBook ? [...Array(slots)].map((_, i) => {
      const t = rmHm(h0 + i * RM_SLOT), past = c.k < td || (c.k === td && h0 + (i + 1) * RM_SLOT <= nowMin);
      return past ? '' : `<button type="button" class="rm-slot" data-d="${c.k}" data-t="${t}" style="top:${i * PX}px" aria-label="${rmMd(c.d)} ${t} 예약"></button>`;
    }).join('') : '';
    const blocks = rmLanes(c.t).map((x) => evBtn(x, `style="top:${((x.s - h0) / RM_SLOT) * PX + 1}px;height:${((x.e - x.s) / RM_SLOT) * PX - 2}px;left:calc(${(x.lane / x.n) * 100}% + 4px);width:calc(${100 / x.n}% - 8px)"`)).join('');
    const nowLine = c.k === td && nowMin >= h0 && nowMin < h1 ? `<i class="rm-now" style="top:${((nowMin - h0) / RM_SLOT) * PX}px"></i>` : '';
    return `<div class="rm-col ${c.k === td ? 'today' : ''}" style="height:${slots * PX}px">${lines}${blocks}${nowLine}</div>`;
  };
  const dayChips = mob ? `<div class="rm-days">${days.map((x) => `<button type="button" data-day="${x.k}" class="${x.k === RM.day ? 'on' : ''} ${wdCls(x)}"><small>${WD[x.d.getDay()]}</small>${x.d.getDate()}${on(x.k).length ? '<i></i>' : ''}</button>`).join('')}</div>` : '';
  const thisMon = ymd(weekStart(new Date()));
  card.innerHTML = `<div class="card-head">
      <div class="mcal-nav"><button class="iconbtn" data-w="-1" aria-label="이전 주">${ico('left')}</button><span class="ym">${rmMd(mon)} – ${rmMd(addDays(mon, 6))}</span><button class="iconbtn" data-w="1" aria-label="다음 주">${ico('right')}</button></div>
      <button class="btn sm" data-w="0" ${ymd(mon) === thisMon ? 'disabled' : ''}>이번 주</button>
      <div class="cal-filter act"><span class="cf c-team"><i class="cdot"></i>우리 예약</span><span class="cf c-td"><i class="cdot"></i>나라스페이스</span></div>
    </div>${dayChips}
    <div class="rm-grid" style="--rm-n:${cols.length}">${head}${allRow}
      <div class="rm-row rm-bd"><div class="rm-times" style="height:${slots * PX}px">${times}</div>${cols.map(colHtml).join('')}</div>
    </div>`;
  card.querySelectorAll('[data-w]').forEach((b) => b.addEventListener('click', () => {
    const v = Number(b.dataset.w);
    RM.mon = v ? addDays(RM.mon, 7 * v) : weekStart(new Date()); RM.day = null;
    card.querySelector('.rm-grid').classList.add('loading');
    rmShow(card).catch((e) => toast(errShow(e.message), { error: true }));
  }));
  card.querySelectorAll('[data-day]').forEach((b) => b.addEventListener('click', () => { RM.day = b.dataset.day; rmDraw(card, d, mon); }));
  card.querySelectorAll('[data-ev]').forEach((b) => b.addEventListener('click', () => rmEvOpen(evs[Number(b.dataset.ev)])));
  card.querySelectorAll('.rm-slot').forEach((b) => b.addEventListener('click', () => rmBookOpen(b.dataset.d, b.dataset.t)));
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

// 그 시간에 이미 잡힌 예약(거절된 우리 예약은 뺌). 그 주를 아직 안 읽었으면 읽는다
async function rmClash(date, s, e) {
  const d = await rmWeek(weekStart(parse(date)));
  const a = `${date}T${s}`, b = `${date}T${e}`;
  return (d.events || []).find((x) => x.resp !== 'declined' && x.start < b && x.end > a) || null;
}

// '예약' 단추(날짜·시간 없이)나 빈 칸(그 날짜·시각)에서 연다
function rmBookOpen(day, t) {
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
        RM.mon = weekStart(parse(f.date.value)); RM.day = f.date.value;
        rmRefresh(true);
      } catch (err) { btn.disabled = false; toast(errShow(err.message), { error: true }); if (err.status === 409) { RM.weeks = {}; check(); } }
    });
  });
}

// 예약·취소 뒤 다시 읽기. 회의실 수락은 몇 초 걸려 수락 대기가 남았으면 5초, 15초 뒤 한 번 더
async function rmRefresh(poll) {
  RM.weeks = {};
  const card = () => (route() === 'room' ? $('#rm-card') : null);
  if (card()) await rmShow(card()).catch(() => {});
  if (!poll) return;
  const p = (RM.poll = RM.poll + 1);
  for (const ms of [5000, 10000]) {
    await new Promise((r) => setTimeout(r, ms));
    if (p !== RM.poll || !card() || document.querySelector('.sheet-wrap')) return;
    if (!(RM.weeks[ymd(RM.mon)]?.data?.events || []).some((e) => e.ours && e.resp === 'needsAction')) return;
    await rmShow(card(), true).catch(() => {});
  }
}

TAB_INFO.room = {
  title: '회의실',
  rows: [
    ['회의실', 'Seoul-11-1109호-Conf Rm 6 (8), 나라스페이스 Google 리소스 캘린더'],
    ['예약', ['오른쪽 위 예약 단추나 시간표 빈 칸에서. 날짜와 시간을 고르면 빈 시간인지 바로 확인', 'jw.tak Google 캘린더 일정으로 만들어 회의실에 초대', '나라스페이스 쪽에는 모두 jw.tak 일정으로 보여 제목 앞에 예약한 사람 이름을 붙임', '회의실 응답은 수락, 대기, 거절. 겹치는 시간은 거절']],
    ['취소', '내가 잡은 예약만. 회의실에도 취소 알림이 감'],
  ],
};
