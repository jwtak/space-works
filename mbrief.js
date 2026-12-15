/* 아침 브리핑 카드(2026-12-15): 탁지원 본인만 보는 홈 카드.
   자료는 평일 09:10 예약 작업(~/.claude/scripts/morning-brief/run.py)이 내 OneDrive SPACE WORKS/data/brief_me.json에 쓴다.
   CFG.shared에 넣지 않아 다른 계정은 자기 OneDrive를 찾다 없음(404)으로 끝나므로 owner만 부른다.
   파일이 없거나 date가 오늘이 아니면 카드를 숨긴다. 항목이 여덟 개를 넘으면 '놓치면 안 되는 것'만 펼치고 나머지는 접음(접고 편 것은 그날 동안 기억) */

const MB_FILE = 'data/brief_me.json';
const MB_TTL = 5 * 60000;
const MB_LONG = 8;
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

function mbHtml(d) {
  const must = mbArr(d.must), td = mbArr(d.today), week = mbArr(d.week), prom = mbArr(d.promises), tags = d.tags && typeof d.tags === 'object' ? d.tags : {};
  const long = must.length + td.length + week.length + prom.length > MB_LONG;
  const st = viewGet('mb', null);
  const open = (k) => (st && st.date === d.date && st.open && typeof st.open[k] === 'boolean' ? st.open[k] : k === 'must' || !long);
  const at = d.at ? new Date(d.at) : null;
  const tag = (k) => (mbTxt(tags[k]) ? `<span class="chip red mb-tag">${esc(tags[k])}</span>` : '');
  const parts = (...a) => { const s = a.map(mbTxt).filter(Boolean); return s.length ? `<div class="meta mb-m">${s.map((x) => `<span>${esc(x)}</span>`).join('')}</div>` : ''; };
  const sec = (k, label, items, row) => `<details class="mb-sec" data-mb="${k}" ${open(k) ? 'open' : ''}>
      <summary class="sec-label">${ico('right', 'sm')}${label} <b>${items.length}</b></summary>
      ${items.length ? `<ul class="list">${items.map(row).join('')}</ul>` : '<div class="hc-none">없음</div>'}</details>`;
  const mustRow = (x) => `<li><div class="t"><div class="mb-w">${esc(mbTxt(x.what))}</div>
      ${parts(x.waiting, mbTxt(x.due) ? `기한 ${mbTxt(x.due)}` : '')}${parts(x.evidence)}
      ${mbTxt(x.unsure) ? `<div class="meta mb-u">애매: ${esc(mbTxt(x.unsure))}</div>` : ''}</div>${tag(x.key)}</li>`;
  const todayRow = (x) => `<li><span class="time" title="${esc(mbTxt(x.time))}">${esc(mbTxt(x.time).split(/\s*[～~]\s*/)[0])}</span>
      <div class="t"><div class="mb-w">${esc(mbTxt(x.title))}</div>${mbTxt(x.prep) ? parts(`준비: ${mbTxt(x.prep)}`) : ''}</div></li>`;
  const weekRow = (x) => `<li><span class="time">${esc(mbTxt(x.due))}</span>
      <div class="t"><div class="mb-w">${esc(mbTxt(x.what))}</div>${parts(x.evidence)}</div>${tag(x.key)}</li>`;
  const promRow = (x) => `<li><div class="t"><div class="mb-w">${mbTxt(x.to) ? `<b>${esc(mbTxt(x.to))}</b> ` : ''}${esc(mbTxt(x.promise))}</div>
      ${parts(mbTxt(x.sent) ? `${mbTxt(x.sent)} 보냄` : '', mbTxt(x.due) ? `기한 ${mbTxt(x.due)}` : '')}
      ${mbTxt(x.quote) ? parts(`"${mbTxt(x.quote)}"`) : ''}</div>${mbTxt(x.stale) ? `<span class="chip amber mb-tag">${esc(mbTxt(x.stale))}</span>` : ''}${tag(x.key)}</li>`;
  return `<section class="card mb-home" id="home-mb">
    <div class="card-head"><h2>아침 브리핑 <span class="n">${must.length}</span></h2>${at && !isNaN(at) ? `<span class="meta mb-at">${pad(at.getHours())}:${pad(at.getMinutes())} 생성</span>` : ''}</div>
    <div class="card-body">
      ${sec('must', '놓치면 안 되는 것', must, mustRow)}
      ${sec('today', '오늘 일정', td, todayRow)}
      ${week.length ? sec('week', '이번 주 마감', week, weekRow) : ''}
      ${prom.length ? sec('prom', '약속했는데 아직', prom, promRow) : ''}
      ${mbTxt(d.handled) ? `<div class="meta mb-h">${esc(mbTxt(d.handled))}</div>` : ''}
    </div></section>`;
}

function mbBind(root, d) {
  root.querySelectorAll('details.mb-sec').forEach((el) => el.addEventListener('toggle', () => {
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
