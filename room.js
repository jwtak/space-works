/* 회의실(#room, 2026-12-11): 나라스페이스 'Seoul-11-1109호-Conf Rm 6 (8)' 이번 주와 다음 주 예약 현황, 빈 칸을 눌러 예약, 내 예약 취소.
   서버는 works-api room 함수(Google 캘린더 API, jw.tak Google 계정 연결). 예약은 jw.tak Google 캘린더에 일정을 만들고 회의실을 초대하는 방식이라
   나라스페이스 쪽에는 모두 jw.tak 일정으로 보이고, 제목 앞 [이름]은 서버가 로그인한 사람 이름으로 붙인다.
   예약과 취소는 서버 비밀값 ROOM_BOOK=1일 때만 열린다(status.book). 판단은 웍스 기능 점검 노트 71절 */
const ROOM_OPEN = false; // 읽기 확인 전에는 탁지원 계정에만 메뉴. 연결과 읽기 확인 뒤 true로(세 분 계정)
const RM = { st: null, data: null, at: 0, wk: 0, day: null, busy: 0, poll: 0 };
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
const rmMon = () => weekStart(new Date());
const rmHm = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const rmMin = (hm) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
const rmNowStr = () => { const d = new Date(); return `${ymd(d)}T${rmHm(d.getHours() * 60 + d.getMinutes())}`; };

async function rmLoad(force) {
  if (!force && RM.data && Date.now() - RM.at < 60e3) return RM.data;
  const tok = (RM.tok = (RM.tok || 0) + 1);
  const d = await roomApi('week', { from: ymd(rmMon()), days: 14 });
  if (tok === RM.tok) { RM.data = d; RM.at = Date.now(); }
  return d;
}

async function renderRoom(page, force) {
  const sub = route().slice(5);
  if (sub) { history.replaceState(null, '', '#room'); if (RM_BACK[sub] || sub.startsWith('g-')) { toast(RM_BACK[sub] || 'Google 연결을 하지 못했습니다', { error: sub !== 'g-ok' }); RM.st = null; } }
  RM.wk = viewGet('roomWk', 0) === 1 ? 1 : 0;
  page.innerHTML = `<div class="page-head"><h1>회의실</h1><span class="sub">Seoul 11층 1109호 Conf Rm 6</span>
      <div class="tools">${infoBtn('room')}<div class="seg" id="rm-wk"><button data-wk="0" class="${RM.wk ? '' : 'on'}">이번 주</button><button data-wk="1" class="${RM.wk ? 'on' : ''}">다음 주</button></div>
      <button class="btn ghost" id="rm-ref">${ico('refresh', 'sm')}새로고침</button></div></div>
    <div id="rm-body"><div class="empty">불러오는 중…</div></div>`;
  page.querySelectorAll('[data-wk]').forEach((b) => b.addEventListener('click', () => { RM.wk = Number(b.dataset.wk); viewSet('roomWk', RM.wk); RM.day = null; renderRoom(page); }));
  $('#rm-ref').onclick = () => { RM.st = null; renderRoom(page, true); };
  const body = $('#rm-body');
  try {
    if (!RM.st || force) RM.st = await roomApi('status');
    const st = RM.st;
    if (!st.connected) return rmConnectBox(body, st);
    const d = await rmLoad(force);
    if (route() !== 'room' || !body.isConnected) return;
    rmDraw(body, d);
  } catch (e) {
    if (!body.isConnected) return;
    body.innerHTML = `<section class="card"><div class="empty">${esc(errShow(e.message))}</div>${e.status === 409 && RM.st?.canConnect ? '<button class="btn primary" type="button" id="rm-conn">Google 다시 연결</button>' : ''}</section>`;
    $('#rm-conn')?.addEventListener('click', rmConnect);
  }
}

function rmConnectBox(body, st) {
  if (!st.canConnect) { body.innerHTML = '<section class="card"><div class="empty">회의실 연결 준비 중</div></section>'; return; }
  body.innerHTML = `<section class="card rm-conn">
    <div class="rm-kv"><span>Google 계정</span><b>jw.tak@universeinvest.co.kr</b></div>
    <div class="rm-kv"><span>상태</span><b>${!st.ready ? 'OAuth 클라이언트 등록 전' : st.broken ? '연결 끊김' : '연결 전'}</b></div>
    <div class="rm-conn-act"><button class="btn primary" type="button" id="rm-conn" ${st.ready ? '' : 'disabled'}>Google 계정 연결</button></div></section>`;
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

function rmDraw(body, d) {
  const mon = addDays(rmMon(), RM.wk * 7), td = today(), now = rmNowStr(), mob = isMobile(), canBook = !!RM.st?.book;
  const days = [...Array(7)].map((_, i) => addDays(mon, i)).map((x) => ({ d: x, k: ymd(x) }));
  const evs = (d.events || []).map((e, i) => ({ ...e, i }));
  const on = (k) => evs.filter((e) => e.start < `${ymd(addDays(parse(k), 1))}T00:00` && e.end > `${k}T00:00`);
  let cols = days.filter((x, i) => i < 5 || on(x.k).length);
  if (mob) {
    if (!RM.day || !days.some((x) => x.k === RM.day)) RM.day = (days.find((x) => x.k === td && x.d.getDay() % 6) || days[0]).k;
    cols = days.filter((x) => x.k === RM.day);
  }
  // 시간 범위: 08～20시, 그 밖에 일정이 있으면 넓힌다
  let h0 = 8 * 60, h1 = 20 * 60;
  const timed = (k) => on(k).filter((e) => !e.allDay).map((e) => {
    const s = e.start.slice(0, 10) < k ? 0 : rmMin(e.start.slice(11)), en = e.end.slice(0, 10) > k ? 1440 : rmMin(e.end.slice(11));
    return { ...e, s, e: Math.max(en, s + 15) };
  });
  cols.forEach((c) => { c.t = timed(c.k); c.a = on(c.k).filter((e) => e.allDay); c.t.forEach((x) => { h0 = Math.min(h0, Math.floor(x.s / 60) * 60); h1 = Math.max(h1, Math.ceil(x.e / 60) * 60); }); });
  h1 = Math.min(h1, 1440);
  const PX = 24, slots = (h1 - h0) / RM_SLOT, hasAll = cols.some((c) => c.a.length);
  const stChip = (e) => (!e.ours ? '' : e.resp === 'accepted' ? '<span class="chip green">수락</span>' : e.resp === 'declined' ? '<span class="chip red">거절</span>' : '<span class="chip amber">대기</span>');
  const evBtn = (e, style = '') => `<button type="button" class="rm-ev ${e.ours ? 'ours' : ''} ${e.mine ? 'mine' : ''} ${e.resp === 'declined' ? 'no' : ''}" data-ev="${e.i}" ${style}>
      <span class="rm-ev-t">${esc(e.title)}</span><span class="rm-ev-m">${e.allDay ? '종일' : `${e.start.slice(11)}–${e.end.slice(11)}`}${stChip(e)}</span></button>`;
  const head = `<div class="rm-row rm-hd"><div></div>${cols.map((c) => `<div class="rm-dh ${c.k === td ? 'today' : ''} ${c.d.getDay() === 0 ? 'sun' : c.d.getDay() === 6 ? 'sat' : ''}">${c.d.getMonth() + 1}/${c.d.getDate()} (${WD[c.d.getDay()]})</div>`).join('')}</div>`;
  const allRow = hasAll ? `<div class="rm-row rm-all"><div class="rm-tl">종일</div>${cols.map((c) => `<div class="rm-allc">${c.a.map((e) => evBtn(e)).join('')}</div>`).join('')}</div>` : '';
  const times = [...Array((h1 - h0) / 60)].map((_, i) => `<div class="rm-hr" style="top:${i * 2 * PX}px">${rmHm(h0 + i * 60)}</div>`).join('');
  const colHtml = (c) => {
    const lines = [...Array(slots)].map((_, i) => {
      const t = rmHm(h0 + i * RM_SLOT), past = c.k < td || (c.k === td && h0 + (i + 1) * RM_SLOT <= rmMin(now.slice(11)));
      return canBook && !past ? `<button type="button" class="rm-slot" data-d="${c.k}" data-t="${t}" style="top:${i * PX}px" aria-label="${c.d.getMonth() + 1}/${c.d.getDate()} ${t} 예약"></button>` : '';
    }).join('');
    const blocks = rmLanes(c.t).map((x) => evBtn(x, `style="top:${((x.s - h0) / RM_SLOT) * PX}px;height:${((x.e - x.s) / RM_SLOT) * PX - 2}px;left:calc(${(x.lane / x.n) * 100}% + 2px);width:calc(${100 / x.n}% - 4px)"`)).join('');
    const nowLine = c.k === td && rmMin(now.slice(11)) >= h0 && rmMin(now.slice(11)) < h1 ? `<i class="rm-now" style="top:${((rmMin(now.slice(11)) - h0) / RM_SLOT) * PX}px"></i>` : '';
    return `<div class="rm-col ${c.k === td ? 'today' : ''}" style="height:${slots * PX}px">${lines}${blocks}${nowLine}</div>`;
  };
  const dayChips = mob ? `<div class="rm-days">${days.map((x) => `<button type="button" data-day="${x.k}" class="${x.k === RM.day ? 'on' : ''} ${x.d.getDay() === 0 ? 'sun' : x.d.getDay() === 6 ? 'sat' : ''}"><small>${WD[x.d.getDay()]}</small>${x.d.getDate()}${on(x.k).length ? '<i></i>' : ''}</button>`).join('')}</div>` : '';
  body.innerHTML = `${dayChips}<section class="card rm-card" style="--rm-n:${cols.length}">
      ${head}${allRow}
      <div class="rm-row rm-bd"><div class="rm-times" style="height:${slots * PX}px">${times}</div>${cols.map(colHtml).join('')}</div>
    </section>
    <div class="rm-foot"><span><i class="rm-key ours"></i>우리 예약</span><span><i class="rm-key"></i>나라스페이스</span><span class="muted">${esc(new Date(d.at).toTimeString().slice(0, 5))} 기준</span></div>`;
  body.querySelectorAll('[data-day]').forEach((b) => b.addEventListener('click', () => { RM.day = b.dataset.day; rmDraw(body, d); }));
  body.querySelectorAll('[data-ev]').forEach((b) => b.addEventListener('click', () => rmEvOpen(evs[Number(b.dataset.ev)])));
  body.querySelectorAll('.rm-slot').forEach((b) => b.addEventListener('click', () => rmBookOpen(b.dataset.d, b.dataset.t, d)));
}

function rmEvOpen(e) {
  const dt = parse(e.start.slice(0, 10));
  const when = e.allDay ? `${dt.getMonth() + 1}/${dt.getDate()} (${WD[dt.getDay()]}) 종일` : `${dt.getMonth() + 1}/${dt.getDate()} (${WD[dt.getDay()]}) ${e.start.slice(11)}–${e.end.slice(11)}`;
  const st = !e.ours ? '' : e.resp === 'accepted' ? '수락' : e.resp === 'declined' ? '거절' : '수락 대기';
  const can = e.canCancel && RM.st?.book && e.end > rmNowStr();
  openSheet(`<h3>${esc(e.title)}</h3>
    <div class="rm-kv"><span>시간</span><b>${esc(when)}</b></div>
    <div class="rm-kv"><span>예약</span><b>${e.ours ? esc(e.who || 'jw.tak 계정') : '나라스페이스'}</b></div>
    ${st ? `<div class="rm-kv"><span>회의실 응답</span><b>${st}</b></div>` : ''}
    <div class="actions" style="display:flex;gap:8px;margin-top:20px">${can ? '<button class="btn ghost danger" type="button" id="rm-cx">예약 취소</button>' : ''}<button class="btn" type="button" data-x>닫기</button></div>`, (el, close) => {
    el.querySelector('[data-x]').onclick = close;
    el.querySelector('#rm-cx')?.addEventListener('click', async (ev) => {
      if (!confirm('이 예약을 취소할까요?')) return;
      ev.currentTarget.disabled = true;
      try { await roomApi('cancel', { id: e.id }); close(); toast('예약을 취소했습니다'); rmRefresh(); } catch (err) { ev.currentTarget.disabled = false; toast(errShow(err.message), { error: true }); }
    });
  });
}

function rmBookOpen(day, t, d) {
  const s = rmMin(t);
  // 끝 기본값: 1시간 뒤, 그 전에 다음 일정이 있으면 그 시작까지
  const next = (d.events || []).filter((e) => !e.allDay && e.start.slice(0, 10) === day && rmMin(e.start.slice(11)) > s && e.resp !== 'declined').map((e) => rmMin(e.start.slice(11)));
  const e0 = Math.min(s + 60, ...next, 24 * 60 - RM_SLOT);
  const opts = (from, to, sel) => { let h = ''; for (let m = from; m <= to; m += RM_SLOT) h += `<option ${m === sel ? 'selected' : ''}>${rmHm(m)}</option>`; return h; };
  const me = myName() || '나';
  openSheet(`<h3>회의실 예약</h3>
    <form class="cal-form rm-form" id="rm-f">
      <div class="field wide"><label for="rm-title">제목</label><div class="rm-pre"><span>[${esc(me)}]</span><input class="input" id="rm-title" name="title" maxlength="80" required autocomplete="off"></div></div>
      <div class="field half"><label for="rm-date">날짜</label><input class="input" type="date" id="rm-date" name="date" value="${day}" min="${today()}" required></div>
      <div class="field"><label for="rm-s">시작</label><select class="select" id="rm-s" name="start">${opts(0, 1410, s)}</select></div>
      <div class="field"><label for="rm-e">끝</label><select class="select" id="rm-e" name="end">${opts(30, 1440 - RM_SLOT, Math.max(e0, s + RM_SLOT))}</select></div>
      <div class="actions"><button class="btn primary" type="submit">예약</button><button class="btn" type="button" data-x>취소</button></div>
    </form>`, (el, close) => {
    const f = el.querySelector('#rm-f'), sS = f.start, sE = f.end;
    el.querySelector('[data-x]').onclick = close;
    sS.addEventListener('change', () => { if (rmMin(sE.value) <= rmMin(sS.value)) sE.value = rmHm(Math.min(rmMin(sS.value) + 60, 1440 - RM_SLOT)); });
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (rmMin(sE.value) <= rmMin(sS.value)) { toast('끝나는 시간을 확인하세요', { error: true }); return; }
      const btn = f.querySelector('[type=submit]'); btn.disabled = true;
      try {
        await roomApi('book', { title: f.title.value.trim(), date: f.date.value, start: sS.value, end: sE.value });
        close(); toast('예약 초대를 보냈습니다'); rmRefresh(true);
      } catch (err) { btn.disabled = false; toast(errShow(err.message), { error: true }); }
    });
  });
}

// 예약·취소 뒤 다시 읽기. 회의실 수락은 몇 초 걸려 수락 대기가 남았으면 5초, 15초 뒤 한 번 더
async function rmRefresh(poll) {
  RM.at = 0;
  if (route() === 'room') await renderRoom(PAGE, true).catch(() => {});
  if (!poll) return;
  const p = (RM.poll = RM.poll + 1);
  for (const ms of [5000, 10000]) {
    await new Promise((r) => setTimeout(r, ms));
    if (p !== RM.poll || route() !== 'room' || document.querySelector('.sheet-wrap')) return;
    if (!(RM.data?.events || []).some((e) => e.ours && e.resp === 'needsAction')) return;
    RM.at = 0; await renderRoom(PAGE, true).catch(() => {});
  }
}

TAB_INFO.room = {
  title: '회의실',
  rows: [
    ['회의실', 'Seoul-11-1109호-Conf Rm 6 (8), 나라스페이스 Google 리소스 캘린더'],
    ['예약', ['빈 칸을 누르고 제목과 시간 입력. jw.tak Google 캘린더 일정으로 만들어 회의실에 초대', '나라스페이스 쪽에는 모두 jw.tak 일정으로 보여 제목 앞에 예약한 사람 이름을 붙임', '회의실 응답은 수락, 대기, 거절. 겹치는 시간은 거절']],
    ['취소', '내가 잡은 예약만. 회의실에도 취소 알림이 감'],
  ],
};
