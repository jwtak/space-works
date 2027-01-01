/* 아침 브리핑 카드(2026-12-15): 탁지원 본인만 보는 홈 카드.
   자료는 평일 09:10 예약 작업(~/.claude/scripts/morning-brief/run.py)이 내 OneDrive SPACE WORKS/data/brief_me.json에 쓴다.
   CFG.shared에 넣지 않아 다른 계정은 자기 OneDrive를 찾다 없음(404)으로 끝나므로 owner만 부른다.
   파일이 없거나 date가 오늘이 아니면 카드를 숨긴다.
   2027-01-01: 한 건이 한 줄(첫 마디와 기한)이고 누르면 전체 글, 기다리는 사람, 근거, 애매한 점이 펼쳐진다. 빨간 표시는 오늘까지인 것만.
   오늘 일정은 달력과 '오늘·내일 일정' 카드에 있어 준비할 것이 적힌 일정만 싣는다. 이번 주 마감과 약속은 접어 둔다(접고 편 것은 그날 동안 기억) */

const MB_FILE = 'data/brief_me.json';
const MB_TTL = 5 * 60000;
const mbS = { data: null, at: 0, loading: null };

async function mbLoad() {
  if (!G.isOwner) return null;
  if (mbS.at && Date.now() - mbS.at < MB_TTL) return mbS.data;
  if (!mbS.loading) {
    mbS.loading = STORE.readText(MB_FILE).then((r) => {
      let d = null;
      try { d = r.text ? JSON.parse(r.text) : null; } catch { d = null; }
      mbS.data = d && typeof d === 'object' ? d : null; mbS.at = Date.now();
      return mbS.data;
    }).finally(() => { mbS.loading = null; });
  }
  return mbS.loading;
}

const mbArr = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const mbTxt = (v) => (v == null || typeof v === 'object' ? '' : String(v).trim());

// 첫 마디만: 쉼표 앞까지(여덟 글자보다 짧으면 다음 쉼표까지). 금액 안 쉼표(1,400만)는 뒤에 빈칸이 없어 안 잘림
function mbHead(t) { const m = /^(.{8,}?)(?:, |\. )/.exec(t); return m ? m[1] : t; }
// 기한 글자를 오늘과 견줌: 오늘이나 지난 것만 빨강, 날짜가 아니면(이번 주, 2월) 그대로
function mbDue(v, base) {
  const m = /^(\d{1,2})\/(\d{1,2})(?:\(.\))?/.exec(v); if (!m) return v ? `<span class="mb-d">${esc(v)}</span>` : '';
  const y = +base.slice(0, 4), iso = (n) => `${n}-${pad(+m[1])}-${pad(+m[2])}`;
  let n = diffDays(iso(y), base); if (n > 183) n = diffDays(iso(y - 1), base); else if (n < -183) n = diffDays(iso(y + 1), base);
  return n > 0 ? `<span class="mb-d">${+m[1]}/${+m[2]}</span>` : `<span class="chip red mb-d">${n ? `${-n}일 지남` : '오늘'}</span>`;
}

// 카드 전체(mbMount가 부름)
function mbHtml(d) {
  const must = mbArr(d.must), td = mbArr(d.today).filter((x) => mbTxt(x.prep)), week = mbArr(d.week), prom = mbArr(d.promises), tags = d.tags && typeof d.tags === 'object' ? d.tags : {};
  const st = viewGet('mb', null);
  const open = (k) => (st && st.date === d.date && st.open && typeof st.open[k] === 'boolean' ? st.open[k] : k === 'must' || k === 'today');
  const at = d.at ? new Date(d.at) : null;
  // 한 건: 한 줄 결론 | 기한, 펼치면 전체 글과 나머지 값
  const item = (id, text, due, more) => {
    const head = mbHead(text), rows = [head !== text ? `<div class="mb-w">${esc(text)}</div>` : '', ...more.filter(([, v]) => mbTxt(v)).map(([k, v]) => `<div class="mb-r"><span>${k}</span><span>${esc(mbTxt(v))}</span></div>`)].join('');
    return `<li><details class="mb-it" data-mb="i:${esc(id)}" ${open(`i:${id}`) ? 'open' : ''}><summary><span class="mb-t">${esc(head)}</span>${mbDue(mbTxt(due), d.date)}${ico('right', 'sm')}</summary>${rows ? `<div class="mb-b">${rows}</div>` : ''}</details></li>`;
  };
  const id = (x, i, k) => mbTxt(x.key) || k + i;
  const sec = (k, label, items, row) => (items.length ? `<details class="mb-sec" data-mb="${k}" ${open(k) ? 'open' : ''}>
      <summary class="sec-label">${ico('right', 'sm')}${label} <b>${items.length}</b></summary><ul class="mb-list">${items.map(row).join('')}</ul></details>` : '');
  const mustRow = (x, i) => item(id(x, i, 'm'), mbTxt(x.what), x.due, [['대기', x.waiting], ['기한', x.due], ['경과', tags[x.key]], ['근거', x.evidence], ['애매', x.unsure]]);
  const todayRow = (x, i) => item(`t${i}`, mbTxt(x.title), mbTxt(x.time).split(/\s*[～~]\s*/)[0], [['시간', x.time], ['준비', x.prep]]);
  const weekRow = (x, i) => item(id(x, i, 'w'), mbTxt(x.what), x.due, [['기한', x.due], ['경과', tags[x.key]], ['근거', x.evidence]]);
  const promRow = (x, i) => item(id(x, i, 'p'), mbTxt(x.promise), x.due, [['상대', x.to], ['보낸 날', x.sent], ['기한', x.due], ['상태', x.stale], ['원문', x.quote]]);
  return `<section class="card mb-home" id="home-mb">
    <div class="card-head"><h2>아침 브리핑 <span class="n">${must.length}</span></h2>${at && !isNaN(at) ? `<span class="meta mb-at">${pad(at.getHours())}:${pad(at.getMinutes())} 생성</span>` : ''}</div>
    <div class="card-body">
      ${must.length ? `<ul class="mb-list">${must.map(mustRow).join('')}</ul>` : '<div class="hc-none">놓치면 안 되는 것 없음</div>'}
      ${sec('today', '오늘 일정 준비', td, todayRow)}
      ${sec('week', '이번 주 마감', week, weekRow)}
      ${sec('prom', '약속했는데 아직', prom, promRow)}
    </div></section>`;
}

function mbBind(root, d) {
  root.querySelectorAll('details[data-mb]').forEach((el) => el.addEventListener('toggle', () => {
    const st = viewGet('mb', null);
    const o = st && st.date === d.date && st.open ? st.open : {};
    o[el.dataset.mb] = el.open;
    viewSet('mb', { date: d.date, open: o });
  }));
}

// 홈(PC 오른쪽 인사 카드 아래, 폰 '오늘' 아래)의 <div id="home-mb">를 카드로 바꾼다. 다시 그릴 때 깜박이지 않게 받아 둔 자료로 먼저 그림
function mbMount() {
  const put = (d) => {
    const b = document.getElementById('home-mb'); if (!b) return;
    if (!d || mbTxt(d.date) !== today()) { if (!b.matches('div[hidden]')) b.outerHTML = '<div id="home-mb" hidden></div>'; return; }
    b.outerHTML = mbHtml(d);
    const n = document.getElementById('home-mb'); if (n) mbBind(n, d);
  };
  if (!G.isOwner) return;
  if (mbS.data) put(mbS.data);
  if (mbS.at && Date.now() - mbS.at < MB_TTL) { if (!mbS.data) put(null); return; }
  mbLoad().then(put).catch(() => put(null));
}
