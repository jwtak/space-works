/* SPACE WORKS — 딜소싱 › 행사·IR: 전시회·박람회·IR·데모데이 일정과 Claude 추천 점수
   한 화면: 필터 → 월 달력 → 1년치 목록. 필터는 달력·목록에 같이 걸린다.
   매일 아침 PC 작업이 회사 OneDrive SPACE WORKS/data/events.json 을 올린다(이 화면은 읽기만 한다).
   관심(☆) 표시는 data/event_marks.json (status 'star'). 다음 날 채점이 사용자 반응 예시로 쓰므로 title·start 를 함께 저장한다.
   옛 공유 '숨기기'(status 'pass')는 2026-11-21 사람별 '관심 없음'(fav.js, events:<id>)으로 바뀌어 남아 있어도 무시한다.
   관심 없음 행사는 목록 맨 아래 접힌 묶음으로(fvSplit·fvSkipTail), 달력·날짜 창·홈 카드에서는 뺀다.
   진입점 renderEvents(el) — el(딜소싱 탭 본문) 안에만 그린다. el 이 없으면 PAGE.
   app.js 전역(PAGE, $, esc, pad, ymd, parse, today, addDays, diffDays, md, mdw, ico, toast, WD)과 graph.js 의 STORE 를 쓴다. */

const EV_TYPES = ['전시', 'IR', '데모데이', '컨퍼런스', '네트워킹', '기타'];
const EV_INDS = ['소비재', '신기술', '전통산업', '헬스케어·바이오', '스페이스테크', '투자·IPO'];
const EV_REGIONS = ['수도권', '충청권', '지방', '해외', '온라인']; // 충청권: 2026-11-10 '지방'에서 분리(당일 이동 가능)
const EV_NEAR = ['수도권', '충청권', '미상']; // 지역 'near' = 갈 수 있는 곳(2026-11-10 "충청/대전권까지 전시 갈 수 있다"), 미상도 포함(11-10 사용자)
const EV_REGION_OPTS = [['near', '수도권·충청권'], ...EV_REGIONS.map((t) => [t, t])];
const EV_PERIODS = [['month', '이번 달'], ['3m', '3개월'], ['6m', '6개월'], ['12m', '1년'], ['all', '전체 기간']];
const EV_MINS = [[0, '모든 점수'], [40, '40점 이상'], [60, '60점 이상'], [80, '80점 이상']];
const EV_SHOWS = [['', '모든 행사'], ['star', '관심'], ['est', '예상 일정']];
const EV_SCORE = [['fit', '산업'], ['people', '사람'], ['format', '형식'], ['access', '참석'], ['rarity', '희소성']];
let evLink = '#events'; // 홈 카드에서 행사·IR 화면으로 갈 주소 (딜소싱에서는 '#deals')
const EV_TTL = 5 * 60000;
const EV_STAR = '<svg class="i sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.5l2.3 4.6 5.1.8-3.7 3.6.9 5.1L12 16.2l-4.6 2.4.9-5.1-3.7-3.6 5.1-.8z"/></svg>';
const EV_ARROW = '<svg class="i sm" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>';
const EV_CHECK = '<svg class="i sm" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>';
let evSpace = false; // 스페이스테크 › 우주 행사(12/06): 우주·방산 행사만, 필터·검색은 딜소싱 행사와 따로 기억(해외 우주 행사가 점수·지역 기본값에 걸리지 않게 모든 점수, 모든 지역에서 시작)
const EV_SPACE_RE = /우주|항공|방산|방위|국방|군수|디펜스|defen[cs]e|space|satellite|air ?show|adex|k-dex|madex/i;
const evIsSpace = (e) => e.industry.includes('스페이스테크') || EV_SPACE_RE.test(e.title);
const evDefaults = () => ({ period: '12m', type: '', inds: [], region: '', min: evSpace ? 0 : 40, show: '', sort: 'date' });
const evFKey = () => (evSpace ? 'evFilterSpace' : 'evFilter3'), evQKey = () => (evSpace ? 'ev.sq' : 'ev.q');
const EV_FKEYS = ['type', 'inds', 'region', 'min', 'show']; // 초기화·'필터 n' 대상
const evChanged = (k) => (k === 'inds' ? evState.f.inds.length > 0 : evState.f[k] !== evDefaults()[k]);

const evState = {
  data: null, marks: { items: [], version: null }, at: 0, loading: null,
  f: evLoadFilter(), q: viewGet('ev.q', ''), open: new Set(viewGet('ev.open', [])), month: evLoadMonth(), day: null, mOpen: false,
  saving: Promise.resolve(), dirty: new Map(), base: new Map(), focus: null, el: null, pop: null,
};

/* ---------- 상태·데이터 ---------- */
// 보던 달은 'YYYY-MM'으로 기억(새로 고침 뒤 그대로), 없으면 null → evDraw가 이번 달로
function evLoadMonth() { const m = /^(\d{4})-(\d{2})$/.exec(viewGet('ev.month', '') || ''); return m ? new Date(+m[1], +m[2] - 1, 1) : null; }
function evLoadFilter() {
  const f = evDefaults();
  try {
    const s = JSON.parse(localStorage.getItem(evFKey()) || '{}');
    for (const k of Object.keys(f)) if (s[k] !== undefined && typeof s[k] === typeof f[k]) f[k] = s[k];
    f.inds = Array.isArray(f.inds) ? f.inds.filter((x) => EV_INDS.includes(x)) : [];
    if (s.ind && EV_INDS.includes(s.ind) && !s.inds) f.inds = [s.ind]; // 예전 '산업' 한 개 고르기
  } catch { /* 기본값 */ }
  if (!EV_PERIODS.some(([k]) => k === f.period)) f.period = '12m';
  if (f.region && !EV_REGION_OPTS.some(([k]) => k === f.region)) f.region = '';
  if (!EV_SHOWS.some(([k]) => k === f.show)) f.show = ''; // 예전 '숨긴 행사'
  return f;
}
function evSaveFilter() { try { localStorage.setItem(evFKey(), JSON.stringify(evState.f)); } catch { /* 이번 화면엔 적용 */ } }

const evMarkList = (v) => (Array.isArray(v) ? v : Array.isArray(v?.items) ? v.items : []).filter((m) => m && m.id);
const evMarkOf = (id) => evState.marks.items.find((m) => m.id === id);
const evSt = (id) => (['star', 'go'].includes(evMarkOf(id)?.status) ? 'star' : ''); // 예전 '갈게'는 관심으로, 옛 'pass'는 무시
const evRef = (e) => `events:${e.id}`; // 관심 기업·관심 없음(fav.js) 키
const evSkip = (e) => typeof fvSkip === 'function' && fvSkip(evRef(e));
const evFind = (id) => evState.data?.items.find((e) => e.id === id);
const evNow = () => { const d = new Date(); return `${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };

function evNorm(j) {
  const items = (Array.isArray(j?.items) ? j.items : []).filter((x) => x && x.id && /^\d{4}-\d{2}-\d{2}/.test(x.start || '')).map((x) => {
    const e = { ...x, extra: x.extra || {}, industry: Array.isArray(x.industry) ? x.industry : [], sources: Array.isArray(x.sources) ? x.sources : [] };
    e.start = x.start.slice(0, 10);
    e.end = String(x.end || '').slice(0, 10) >= e.start ? x.end.slice(0, 10) : e.start;
    e.type = EV_TYPES.includes(x.type) ? x.type : '기타';
    e.score = Math.round(Number(x.score) || 0);
    e._q = [e.title, e.venue, e.host, e.company, e.category, e.type, e.desc, e.reason, ...(e.extra.participants || [])].join(' ').toLowerCase();
    return e;
  });
  return { generated: j?.generated || '', items };
}

function evLoad(force) {
  if (!force && evState.at && Date.now() - evState.at < EV_TTL) return Promise.resolve();
  if (!evState.loading) {
    evState.loading = (async () => {
      // 표시는 저장 줄 뒤에서 읽는다: 대기 중인 저장이 끝난 뒤 읽고, 아직 못 올린 표시는 그 위에 다시 얹는다
      const marks = evState.saving.catch(() => {}).then(() => STORE.readJSON('event_marks')).then((mk) => { evState.marks = evMerge(mk); });
      evState.saving = marks.catch(() => {}); // 읽기가 실패해도 다음 저장은 이어서
      const [ev] = await Promise.all([STORE.readText('data/events.json'), marks]);
      let data = null;
      if (ev.text) { try { data = evNorm(JSON.parse(ev.text)); } catch { throw new Error('events.json 형식이 올바르지 않습니다'); } }
      evState.data = data;
      evState.at = Date.now();
    })().finally(() => { evState.loading = null; });
  }
  return evState.loading;
}

/* 서버에서 읽은 표시 위에 아직 못 올린 내 표시(evState.dirty: id → 바꾼 칸, null = 해제)를 다시 얹는다.
   내가 바꾼 칸만 덮어 다른 분이 같은 행사에 적은 칸은 그대로 둔다 */
function evMerge(r) {
  const items = evMarkList(r.items);
  evState.dirty.forEach((p, id) => {
    const k = items.findIndex((m) => m.id === id);
    evState.base.set(id, k >= 0 ? { ...items[k] } : null); // 저장 실패 때 되돌릴 서버 값
    if (p) { if (k >= 0) Object.assign(items[k], p); else items.push({ id, status: p.status, note: '', at: p.at, title: p.title, start: p.start }); }
    else if (k >= 0) { if (items[k].note) items[k].status = ''; else items.splice(k, 1); } // 메모가 있으면 표시만 지운다
  });
  return { items, version: r.version };
}

// 이번에 보낸 표시(sent) 중 그 뒤로 다시 안 바뀐 것을 서버 값으로 되돌린다
function evRevert(sent) {
  const items = evState.marks.items;
  sent.forEach((p, id) => {
    if (evState.dirty.get(id) !== p) return;
    const b = evState.base.get(id), k = items.findIndex((m) => m.id === id);
    if (b && k >= 0) items[k] = b; else if (b) items.push(b); else if (k >= 0) items.splice(k, 1);
    evState.dirty.delete(id); evState.base.delete(id);
  });
}

function evRedraw() { if ($('#ev-root')) evDrawMain(); evPopDraw(); }

/* 표시 저장: 차례로 하나씩. event_marks.json 은 탁지원·대표님 두 분이 같이 쓴다(편집 공유).
   다른 분이 먼저 저장했으면(409) 최신본을 다시 읽고 이번에 바꾼 표시만 다시 얹어 한 번 더 저장한다(최대 3번).
   그래도 안 되거나 권한·네트워크 문제로 실패하면 화면을 서버 값으로 되돌린다 */
function evSaveMarks() {
  evState.saving = evState.saving.then(async () => {
    if (!evState.dirty.size) return; // 앞 저장이 이미 올렸다
    let sent = new Map(evState.dirty), err = null;
    for (let i = 0; i < 3; i++) {
      try {
        evState.marks.version = await STORE.writeJSON('event_marks', evState.marks.items, evState.marks.version);
        sent.forEach((p, id) => { if (evState.dirty.get(id) === p) { evState.dirty.delete(id); evState.base.delete(id); } }); // 보내는 동안 또 바뀐 건 다음 저장이 올린다
        return;
      } catch (e) {
        err = e;
        if (e.status !== 409) break;
        try { evState.marks = evMerge(await STORE.readJSON('event_marks')); sent = new Map(evState.dirty); } catch (e2) { err = e2; break; }
        evRedraw(); // 다른 분이 바꾼 표시도 화면에 반영
      }
    }
    evRevert(sent);
    toast(err?.status === 403 || /읽기 전용/.test(err?.message || '') ? '편집 권한이 없습니다' : '저장하지 못했습니다. 잠시 후 다시 시도해 주세요');
    evRedraw();
  });
  return evState.saving;
}

function evToggleMark(id, status) {
  const e = evFind(id); if (!e) return;
  const items = evState.marks.items, m = evMarkOf(id);
  if (!evState.base.has(id)) evState.base.set(id, m ? { ...m } : null); // 저장 실패 때 되돌릴 값
  const p = m && evSt(id) === status ? null : { status, at: evNow(), title: e.title, start: e.start }; // null = 표시 해제
  if (!p) { if (m.note) m.status = ''; else items.splice(items.indexOf(m), 1); } // 메모가 있으면 표시만 지운다
  else if (m) Object.assign(m, p);
  else items.push({ id, status, note: '', at: p.at, title: e.title, start: e.start });
  evState.dirty.set(id, p);
  if (evPass(e)) { evRefreshRow(id); evDrawCal(); } // 지금 조건에서 빠지면(관심 해제 등) 다시 그린다
  else { evState.open.delete(id); viewSet('ev.open', evState.open); evDrawMain(); }
  evSaveMarks();
}

/* ---------- 날짜·필터 ---------- */
const evFirst = (d) => new Date(d.getFullYear(), d.getMonth(), 1);
function evPeriodEnd(p) {
  const n = new Date(), months = { '3m': 3, '6m': 6, '12m': 12 }[p];
  if (p === 'month') return ymd(new Date(n.getFullYear(), n.getMonth() + 1, 0));
  if (months) return ymd(new Date(n.getFullYear(), n.getMonth() + months, n.getDate()));
  return '9999-12-31';
}

const evKey = (e) => { // 진행 중인 행사는 오늘 자리에, 예상 일정은 그 달 마지막 날 자리에
  if (e.extra.estimated) { const [y, m] = (e.extra.month || e.start).split('-').map(Number); const k = ymd(new Date(y, m, 0)); return k < today() ? today() : k; }
  return e.start < today() && e.end >= today() ? today() : e.start;
};
const evByDate = (a, b) => evKey(a).localeCompare(evKey(b)) || b.score - a.score;
const evByScore = (a, b) => b.score - a.score || evKey(a).localeCompare(evKey(b));
const evTier = (s) => (s >= 80 ? 1 : s >= 60 ? 2 : 3);

function evPass(e, noInd) { // noInd: 산업 버튼 옆 건수는 산업 조건만 빼고 센다
  const f = evState.f;
  if (evSpace && !evIsSpace(e)) return false;
  if (f.show === 'star' && evSt(e.id) !== 'star') return false;
  // 날짜·링크 없이 달만 추정한 행사(연간·증권사 컨퍼런스 시드)는 '예상 일정'을 고를 때만(11/11 사용자). 관심 표시한 것은 관심에서도
  if (e.extra.estimated ? !['est', 'star'].includes(f.show) : f.show === 'est') return false;
  if (e.score < f.min) return false;
  if (f.type && e.type !== f.type) return false;
  if (!noInd && f.inds.length && !e.industry.some((x) => f.inds.includes(x))) return false;
  if (f.region && (f.region === 'near' ? !EV_NEAR.includes(e.region) : e.region !== f.region)) return false;
  const q = evState.q.trim().toLowerCase();
  return !q || e._q.includes(q);
}
const evInPeriod = (e) => e.end >= today() && e.start <= evPeriodEnd(evState.f.period);
const evVisible = () => (evState.data ? evState.data.items.filter((e) => evInPeriod(e) && evPass(e)).sort(evState.f.sort === 'score' ? evByScore : evByDate) : []);
// 산업순: 행사가 걸린 산업마다 그 묶음에 넣는다(여러 산업이면 여러 묶음에 보임 — 묶음 건수 = 산업 버튼 건수). 산업을 골랐으면 고른 산업 묶음만
const evIndsOf = (e) => { const f = evState.f.inds, k = EV_INDS.filter((x) => e.industry.includes(x) && (!f.length || f.includes(x))); return k.length ? k : ['기타']; };
const evIsDefault = () => !EV_FKEYS.some(evChanged) && !evState.q.trim();

/* ---------- 조각 ---------- */
const evRange = (e) => (e.start === e.end ? mdw(e.start) : `${md(e.start)}~${md(e.end)}`);
const evScore = (e) => {
  const tip = e.scores ? EV_SCORE.filter(([k]) => e.scores[k] != null).map(([k, l]) => `${l} ${e.scores[k]}`).concat(Number(e.penalty) ? [`지역 ${e.penalty}`] : []).join('\n') : '';
  return `<span class="ev-sc t${evTier(e.score)}"${tip ? ` title="${esc(tip)}"` : ''}>${e.score}</span>`;
};
const evAway = (e) => (['충청권', '지방', '해외', '온라인'].includes(e.region) ? e.region : '');

function evRel(e) {
  if (e.extra.estimated) return '';
  const td = today();
  if (e.start === td) return '오늘';
  if (e.start < td) return e.end >= td ? '진행 중' : '';
  const n = diffDays(e.start, td);
  return n === 1 ? '내일' : n <= 14 ? `D-${n}` : '';
}
function evDue(e) {
  if (!/^\d{4}-\d{2}-\d{2}/.test(e.reg_deadline || '')) return null;
  const n = diffDays(e.reg_deadline, today());
  return { n, txt: n < 0 ? '마감' : n === 0 ? '오늘 마감' : `D-${n}` };
}
function evWhen(e) {
  if (e.extra.estimated) { const [y, m] = (e.extra.month || e.start).split('-'); return `${y}년 ${Number(m)}월 예상`; }
  const y = e.start.slice(0, 4) !== String(new Date().getFullYear()) ? `${e.start.slice(0, 4)}년 ` : '';
  return `${y}${mdw(e.start)}${e.end !== e.start ? ` ~ ${mdw(e.end)}` : ''}${e.time ? ` ${esc(e.time)}` : ''}`;
}

// 목록 날짜: 올해는 월.일, 다른 해만 연도를 붙인다(점수순 정렬 때 내년 행사와 섞여도 구분): 11.4~11.6, 27.3.10(수)
const evThisYear = (d) => d.slice(0, 4) === String(new Date().getFullYear());
const evYmd = (d) => `${evThisYear(d) ? '' : `${d.slice(2, 4)}.`}${Number(d.slice(5, 7))}.${Number(d.slice(8, 10))}`;
const evMd = (d) => `${Number(d.slice(5, 7))}.${Number(d.slice(8, 10))}`;
// 등록 마감이 일주일 안이면 칩 하나(목록·요약 창 공통)
const evDueChip = (e) => { const due = evDue(e); return due && due.n >= 0 && due.n <= 7 && e.end >= today() ? `<span class="chip ev-due">등록 ${due.txt}</span>` : ''; };
function evDateCell(e) {
  if (e.extra.estimated) { const m = e.extra.month || e.start; return `<span class="ev-d">${evThisYear(m) ? '' : `${m.slice(2, 4)}년 `}${Number(m.slice(5, 7))}월 예상</span>`; }
  const range = e.start === e.end ? `${evYmd(e.start)}(${WD[parse(e.start).getDay()]})`
    : `${evYmd(e.start)}~${e.end.slice(0, 4) === e.start.slice(0, 4) ? evMd(e.end) : evYmd(e.end)}`;
  return `<span class="ev-d">${range}</span>${e.time ? `<span class="ev-d2">${esc(e.time)}</span>` : ''}`;
}

/* 한 줄 = 관심 별, 날짜(+시간), 점수, 제목, 장소, 산업 칸. 유형·주최·지역·관심 없음은 펼친 상세로 */
function evRow(e) {
  const st = evSt(e.id), open = evState.open.has(e.id), due = evDueChip(e);
  return `<div class="ev-row${st ? ` m-${st}` : ''}${open ? ' open' : ''}" data-id="${esc(e.id)}" data-k="${evKey(e)}" data-e="${e.end}">
    <div class="ev-line ev-cols">
      <button type="button" class="ev-star${st === 'star' ? ' on' : ''}" data-mark="star" aria-pressed="${st === 'star'}" aria-label="관심">${EV_STAR}</button>
      <div class="ev-c-date">${evDateCell(e)}${due}</div>
      <div class="ev-c-sc">${evScore(e)}</div>
      <div class="ev-c-main"><button type="button" class="ev-ttl" aria-expanded="${open}">${esc(e.title)}</button>
        ${e.venue ? `<div class="ev-sub ev-mplace">${esc(e.venue)}</div>` : ''}</div>
      <div class="ev-c-place"><div class="ev-pv">${esc(e.venue)}</div></div>
      <div class="ev-c-ind">${e.industry.map((x) => `<div>${esc(x)}</div>`).join('')}</div>
    </div>${open ? evDetail(e) : ''}</div>`;
}

function evDetail(e) {
  const due = evDue(e), x = e.extra, parts = Array.isArray(x.participants) ? x.participants : [];
  const irl = x.ir_links && typeof x.ir_links === 'object' ? x.ir_links : {}; // KIND 묶음 행사: 참가사별 상세 주소(ir.py _kind_links)
  const row = (k, v, c = '') => (v ? `<dt${c}>${k}</dt><dd${c}>${v}</dd>` : '');
  const link = (u, label) => (/^https?:\/\//i.test(u || '') ? `<a class="btn sm" href="${esc(u)}" target="_blank" rel="noopener">${label}${ico('ext', 'sm')}</a>` : '');
  const fav = typeof fvHead === 'function' ? fvHead(evRef(e), { name: e.title }) : ''; // ☆관심·관심 없음(fav.js, 사람별)
  const links = fav + (x.estimated ? '' : '<button type="button" class="btn sm ev-addcal" data-evcal>일정에 추가</button>') + link(e.url, '상세 페이지') + link(x.homepage, '홈페이지');
  // 점수: 총점 옆에 항목별 점수를 칸으로(라벨 값)
  const parts5 = e.scores ? EV_SCORE.filter(([k]) => e.scores[k] != null).map(([k, l]) => [l, e.scores[k]]).concat(Number(e.penalty) ? [['지역', e.penalty]] : []) : [];
  const score = `<span class="ev-dsc">${evScore(e)}${parts5.map(([l, v]) => `<span class="ev-dsc-i"><i>${l}</i>${esc(String(v))}</span>`).join('')}</span>`;
  return `<div class="ev-detail"><dl>
      ${row('추천 이유', esc(e.reason))}
      ${row('현장 팁', esc(e.tip))}
      ${row('소개', e.desc ? `<div class="ev-desc">${esc(e.desc)}</div>${String(e.desc).length > 100 ? '<button type="button" class="ev-dm" data-evdesc aria-expanded="false">더 보기</button>' : ''}` : '')}
      ${row('일시', evWhen(e))}
      ${row('장소', esc(e.venue))}
      ${row('지역', e.region !== '미상' ? esc(e.region) : '')}
      ${row('유형', esc(e.type))}
      ${row('주최', esc(e.host))}
      ${row('산업', esc(e.industry.join(', ')), ' class="ev-dind"')}
      ${row('점수', score)}
      ${row('대상', esc(e.audience))}
      ${row('참가비', esc(e.fee))}
      ${row('등록 마감', due ? `<span class="ev-ddue">${mdw(e.reg_deadline)}<span class="chip${due.n >= 0 && due.n <= 7 ? ' ev-due' : ''}">${due.txt}</span></span>` : '')}
      ${row('IR 회사', esc(e.company))}
      ${row('참가사', parts.length ? `<div class="ev-n">${parts.length}곳</div>${parts.map((n) => (irl[n] ? `<a class="ev-part" href="${esc(irl[n])}" target="_blank" rel="noopener">${esc(n)}</a>` : esc(n))).join(', ')}` : '')}
      ${row('출처', esc(e.sources.join(', ')))}
    </dl><div class="ev-links">${links}</div></div>`;
}

function evRefreshRow(id) {
  const e = evFind(id); if (!e) return;
  document.querySelectorAll('#ev-list .ev-row').forEach((r) => { if (r.dataset.id === id) (typeof swapKeepFocus === 'function' ? swapKeepFocus(r, evRow(e)) : (r.outerHTML = evRow(e))); });
  evDescFit();
}
// 소개 글이 다섯 줄 안에 다 보이면 '더 보기'를 숨김. 목록을 그린 뒤(evDrawMain)와 행을 펼친 뒤(evRefreshRow) 부름
function evDescFit() { document.querySelectorAll('#ev-list .ev-desc:not(.on)').forEach((d) => { if (d.nextElementSibling) d.nextElementSibling.hidden = d.scrollHeight <= d.clientHeight + 1; }); }

/* ---------- 필터 줄 ---------- */
function evMfHTML() { // 휴대폰: 기간·정렬 옆 '필터' 하나로 나머지 선택 상자를 접는다
  const n = EV_FKEYS.filter(evChanged).length;
  return `<button type="button" class="btn ev-mf${evState.mOpen ? ' on' : ''}" data-mf aria-expanded="${!!evState.mOpen}">필터${n ? ` <b>${n}</b>` : ''}</button>`;
}

/* 조건 줄(cond.js, 12/28): 딜소싱 행사만. 스페이스테크 우주 행사(evSpace)는 아래 전 필터 그대로. 머리글 메뉴와 같은 값을 쓴다 */
CD.ev = {
  v: () => evState.f, self: true, apply: () => { evSaveFilter(); evDrawMain(); }, sort: { f: 'sort', l: '정렬', o: [['date', '날짜순'], ['score', '점수순'], ['ind', '산업순']] },
  cnt: () => (evState.data ? evVisible().filter((e) => !evSkip(e)).length : null),
  defs: [{ f: 'period', l: '기간', z: 'all', d: '12m', o: EV_PERIODS.slice(0, -1) }, { f: 'type', l: '유형', o: EV_TYPES.map((t) => [t, t]) }, { f: 'region', l: '지역', o: EV_REGION_OPTS },
    { f: 'min', l: '점수', d: '40', o: EV_MINS.slice(1).map(([n, l]) => [String(n), l]), get: (s) => (s.min ? String(s.min) : ''), set: (s, v) => { s.min = Number(v) || 0; } }, { f: 'show', l: '표시', o: EV_SHOWS.slice(1) }],
  // 0건 산업은 숨기고 고른 것은 남긴다
  get row() {
    const f = evState.f, l = evState.data ? evState.data.items.filter((e) => evInPeriod(e) && evPass(e, true) && !evSkip(e)) : [];
    return { f: 'inds', l: '산업', multi: true, o: EV_INDS.filter((k) => f.inds.includes(k) || l.some((e) => e.industry.includes(k))).map((k) => [k, k]), get: (s) => s.inds.join(','), set: (s, v) => { s.inds = v ? v.split(',') : []; } };
  },
  on: () => !!evState.q.trim() || CD.ev.defs.some((d) => cdGet(d, evState.f) !== (d.d || '')),
  reset: () => { CD.ev.defs.forEach((d) => cdSet(d, evState.f, d.d || '')); evState.q = ''; viewSet(evQKey(), ''); const q = $('#ev-q'); if (q) q.value = ''; },
};

function evFilterHTML() {
  if (!evSpace) return cdRow('ev') + cdBar('ev', { id: 'ev-q', ph: '행사, 장소, 회사', v: evState.q }, `<button class="iconbtn ev-ref" type="button" id="ev-ref" aria-label="새로고침">${ico('refresh', 'sm')}</button>`);
  const f = evState.f;
  const sel = (key, opts, label, allLabel, cls = '') => `<select class="select${cls}${key !== 'sort' && evChanged(key) ? ' on' : ''}" data-f="${key}" aria-label="${label}">${allLabel ? `<option value="">${allLabel}</option>` : ''}${opts.map((o) => {
    const [val, l] = Array.isArray(o) ? o : [o, o];
    return `<option value="${val}"${String(f[key]) === String(val) ? ' selected' : ''}>${l}</option>`;
  }).join('')}</select>`;
  return `<div class="ev-search"><span class="ev-sic">${ico('search', 'sm')}</span><input class="input" id="ev-q" type="search" placeholder="행사·장소·회사 검색" value="${esc(evState.q)}" autocomplete="off" aria-label="검색"></div>
    <div class="ev-sels${evState.mOpen ? ' open' : ''}">${evMfHTML()}${sel('period', EV_PERIODS, '기간')}${sel('type', EV_TYPES, '유형', '모든 유형')}${sel('region', EV_REGION_OPTS, '지역', '모든 지역')}${sel('min', EV_MINS, '점수')}${sel('show', EV_SHOWS, '표시')}${sel('sort', [['date', '날짜순'], ['score', '점수순'], ['ind', '산업순']], '정렬', '', ' ev-msort')}</div>
    <span class="ev-r" id="ev-cnt"></span>
    <div class="ev-inds${evState.mOpen ? ' open' : ''}" id="ev-inds" role="group" aria-label="산업"></div>
    <button class="iconbtn ev-ref" type="button" id="ev-ref" aria-label="새로고침">${ico('refresh', 'sm')}</button>`;
}

/* 산업: 여러 개 골라 그 산업 중 하나라도 걸린 행사만. 옆 숫자는 다른 조건은 그대로 두고 그 산업만 골랐을 때 건수 */
function evIndsHTML() {
  const f = evState.f, base = evState.data ? evState.data.items.filter((e) => evInPeriod(e) && evPass(e, true) && !evSkip(e)) : [];
  const b = (k, label, on, n) => `<button type="button" class="ev-ind${on ? ' on' : ''}" data-ind="${k}" aria-pressed="${on}">${label}${n == null ? '' : `<span>${n}</span>`}</button>`;
  return `<span class="ev-inds-l">산업</span>${b('', '전체', !f.inds.length, base.length)}${EV_INDS.map((k) => [k, base.filter((e) => e.industry.includes(k)).length]).filter(([k, n]) => n || f.inds.includes(k)).map(([k, n]) => b(k, k, f.inds.includes(k), n)).join('')}`; // 0건 산업은 숨김(고른 것은 남김, 12/06)
}

/* 행사 → 일정 추가 창(일정 탭과 같은 창)을 행사 내용으로 채워 연다. 누가 가는지는 그 창의 담당자로 고른다.
   여러 날 행사는 첫날(진행 중이면 오늘) 하루로 채운다: 실제로 가는 날로 고쳐 저장 */
function evAddCal(id) {
  const e = evFind(id); if (!e || typeof openEventModal !== 'function') return;
  const day = e.start < today() ? today() : e.start;
  const tm = String(e.time || '').match(/(\d{1,2}):(\d{2})\s*[~\-–]\s*(\d{1,2}):(\d{2})/);
  const hm = (h, m) => `${pad(Number(h))}:${m}`;
  const url = [e.url, e.extra.homepage].find((u) => /^https?:\/\//i.test(u || ''));
  const note = [`행사 기간: ${evRange(e)}${e.time ? ` ${e.time}` : ''}`, e.host && `주최: ${e.host}`, e.reason && `추천 이유: ${e.reason}`, e.tip && `현장 팁: ${e.tip}`, url && `상세: ${url}`].filter(Boolean).join('\n');
  openEventModal(null, [], null, day, { subject: e.title, allDay: !tm, startTime: tm ? hm(tm[1], tm[2]) : '', endTime: tm ? hm(tm[3], tm[4]) : '', location: e.venue || '', note });
}

/* ---------- 달력 ---------- */
// 폰은 이번 주 한 줄만 그리고 '월 전체'를 누르면 달 전체(펼침은 viewSet 'ev.cal'로 기억, 행사와 산업 리서치 동향이 같이 씀)
function evCalHTML() {
  const wk = isMobile() && !viewGet('ev.cal', false), now = parse(today());
  const m = wk ? evFirst(now) : evState.month, start = wk ? addDays(now, -now.getDay()) : addDays(m, -m.getDay());
  const weeks = wk ? 1 : Math.ceil((m.getDay() + new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate()) / 7);
  const td = today(), all = evState.data.items.filter((e) => !e.extra.estimated && evPass(e) && !evSkip(e)).sort(evByScore);
  let cells = '';
  for (let i = 0; i < weeks * 7; i++) {
    const d = addDays(start, i), k = ymd(d), its = all.filter((e) => e.start <= k && e.end >= k);
    const cls = [d.getMonth() !== m.getMonth() ? 'other' : '', k === td ? 'today' : '', k === evState.day ? 'sel' : '', d.getDay() === 0 ? 'sun' : d.getDay() === 6 ? 'sat' : ''].join(' ');
    cells += `<div class="c ${cls}" data-day="${k}"><div class="n">${d.getDate()}</div>${its.length > 1 ? `<span class="ev-more">+${its.length - 1}</span>` : ''}${its.slice(0, isMobile() ? 3 : 1).map((e) => `<span class="it ev-t${evTier(e.score)}${evSt(e.id) === 'star' ? ' ev-on' : ''}" data-evid="${esc(e.id)}" title="${esc(`${e.score} ${e.title}`)}">${esc(e.title)}</span>`).join('')}</div>`;
  }
  const tg = isMobile() ? `<button class="btn sm ev-calt" type="button" data-evcalt aria-expanded="${!wk}">${wk ? '월 전체' : '접기'}</button>` : '';
  const grid = `<div class="mcal ev-mcal${wk ? ' wk' : ''}">${WD.map((w, i) => `<div class="wd ${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${w}</div>`).join('')}${cells}</div>`;
  if (wk) return `<div class="ev-bar"><span class="ym">이번 주</span>${tg}</div>${grid}`;
  return `<div class="ev-bar"><div class="mcal-nav"><button class="iconbtn" type="button" data-evm="-1" aria-label="이전 달">${ico('left')}</button><span class="ym">${m.getFullYear()}년 ${m.getMonth() + 1}월</span><button class="iconbtn" type="button" data-evm="1" aria-label="다음 달">${ico('right')}</button></div>
      <button class="btn sm" type="button" data-evm="0">오늘</button>${tg}</div>
    ${grid}`;
}
function evDrawCal() { const c = $('#ev-cal'); if (c && evState.data) c.innerHTML = evCalHTML(); }
matchMedia('(max-width: 760px)').addEventListener('change', () => evDrawCal()); // 폭이 바뀌면 이번 주 한 줄과 월 전체를 다시 맞춤

/* ---------- 달력 요약 창: PC는 누른 날 옆에 뜨는 창, 휴대폰은 아래에서 올라오는 패널 ---------- */
const EV_X = '<svg class="i sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const evDayItems = (k) => evState.data.items.filter((e) => !e.extra.estimated && evPass(e) && !evSkip(e) && e.start <= k && e.end >= k).sort(evByScore);

function evPopEventHTML(e, back) {
  const st = evSt(e.id), due = evDue(e);
  const row = (k, v) => (v ? `<dt>${k}</dt><dd>${v}</dd>` : '');
  const url = /^https?:\/\//i.test(e.url || '') ? e.url : /^https?:\/\//i.test(e.extra.homepage || '') ? e.extra.homepage : '';
  return `<div class="ev-pop-hd">${back ? `<button class="iconbtn ev-pop-back" type="button" data-pop-back aria-label="뒤로">${ico('left', 'sm')}</button>` : ''}<h3 class="ev-pop-ttl">${esc(e.title)}</h3>
      <button class="iconbtn ev-pop-x" type="button" data-pop-x aria-label="닫기">${EV_X}</button></div>
    <dl class="ev-pop-dl">
      ${row('일시', evWhen(e))}
      ${row('장소', esc(e.venue))}
      ${row('주최', esc(e.host))}
      ${row('IR 회사', esc(e.company))}
      ${row('등록 마감', due ? `<span class="ev-ddue">${mdw(e.reg_deadline)}<span class="chip${due.n >= 0 && due.n <= 7 ? ' ev-due' : ''}">${due.txt}</span></span>` : '')}
    </dl>
    ${e.reason ? `<p class="ev-pop-why">${esc(e.reason)}</p>` : ''}
    <div class="ev-pop-act">
      <button type="button" class="iconbtn ev-pop-star${st === 'star' ? ' on' : ''}" data-mark="star" aria-pressed="${st === 'star'}" aria-label="관심" title="관심">${EV_STAR}</button>
      <span class="sp"></span>
      ${e.extra.estimated ? '' : '<button type="button" class="btn sm ev-addcal" data-evcal>일정에 추가</button>'}
      ${url ? `<a class="btn sm" href="${esc(url)}" target="_blank" rel="noopener">상세 페이지${ico('ext', 'sm')}</a>` : ''}
      <button type="button" class="btn sm" data-pop-list>목록에서 보기</button>
    </div>`;
}

function evPopDayHTML(k) {
  const its = evDayItems(k), d = parse(k);
  return `<div class="ev-pop-hd"><strong class="ev-pop-day">${d.getMonth() + 1}월 ${d.getDate()}일 (${WD[d.getDay()]})</strong><span class="ev-pop-meta">${its.length}건</span>
      <button class="iconbtn ev-pop-x" type="button" data-pop-x aria-label="닫기">${EV_X}</button></div>
    ${its.length ? `<ul class="ev-pop-list">${its.map((e) => `<li><button type="button" data-pop-ev="${esc(e.id)}"><span class="t">${esc(e.title)}</span><span class="d">${evRange(e)}</span></button></li>`).join('')}</ul>` : '<div class="ev-pop-none">행사가 없습니다.</div>'}`;
}

function evPopDraw() {
  const p = evState.pop; if (!p) return;
  const e = p.id && evFind(p.id);
  p.box.innerHTML = e ? evPopEventHTML(e, p.fromDay) : evPopDayHTML(p.day);
  if (!p.cell) return;
  // 누른 날 오른쪽(자리 없으면 왼쪽)에, 위아래는 화면 안으로
  const r = p.cell, w = p.box.offsetWidth, h = p.box.offsetHeight, W = innerWidth, H = innerHeight, gap = 8;
  const left = r.right + gap + w <= W - 16 ? r.right + gap : r.left - gap - w >= 16 ? r.left - gap - w : Math.max(16, Math.min(r.left, W - w - 16));
  p.box.style.left = `${left}px`;
  p.box.style.top = `${Math.max(16, Math.min(r.top, H - h - 16))}px`;
}

function evPopClose() {
  const p = evState.pop; if (!p) return;
  evState.pop = null; p.subOff?.(); p.close();
}

function evPopOpen(day, id) {
  evPopClose();
  evState.day = day; evDrawCal();
  const p = { day, id, fromDay: !id };
  if (isMobile()) {
    openSheet('<div class="ev-pop"></div>', (sh, close) => { p.box = sh.querySelector('.ev-pop'); p.close = close; }, 'ev-sheet');
  } else {
    p.box = document.createElement('div');
    p.box.className = 'ev-pop ev-float';
    p.box.setAttribute('role', 'dialog');
    document.body.appendChild(p.box);
    const drop = () => { if (evState.pop === p) evState.pop = null; p.box.remove(); };
    const off = pushLayer(drop, drop);
    p.close = () => { p.box.remove(); off(); };
    p.cell = document.querySelector(`#ev-cal [data-day="${day}"]`)?.getBoundingClientRect();
  }
  p.box.addEventListener('click', (ev) => evPopClick(ev, p));
  evState.pop = p; evPopDraw();
}

function evPopClick(ev, p) {
  const hit = (s) => ev.target.closest(s);
  let el;
  if ((el = hit('[data-mark]'))) { evToggleMark(p.id, el.dataset.mark); return evPopDraw(); }
  if ((el = hit('[data-pop-ev]'))) { // 그날 목록 → 행사 상세도 한 겹: 뒤로 가면 목록으로
    p.id = el.dataset.popEv;
    if (!p.subOff) p.subOff = pushLayer(() => { p.subOff = null; if (evState.pop === p) { p.id = null; evPopDraw(); } });
    return evPopDraw();
  }
  if (hit('[data-pop-back]')) { p.subOff?.(); p.subOff = null; p.id = null; return evPopDraw(); }
  if (hit('[data-pop-x]')) return evPopClose();
  if (hit('[data-evcal]')) { const id = p.id; evPopClose(); return evAddCal(id); }
  if (hit('[data-pop-list]')) {
    const id = p.id; evPopClose();
    evState.open.add(id); viewSet('ev.open', evState.open); evRefreshRow(id); evScrollTo(p.day, id);
  }
}

// PC 창은 바깥을 누르거나, 스크롤·창 크기 변경·화면 이동·Esc 때 닫는다(휴대폰 패널은 openSheet 가 닫는다)
const evPopAway = (ev) => { const p = evState.pop; if (p?.cell && !p.box.contains(ev.target)) evPopClose(); };
document.addEventListener('mousedown', evPopAway, true);
document.addEventListener('scroll', evPopAway, true);
addEventListener('resize', () => { if (evState.pop?.cell) evPopClose(); });
addEventListener('hashchange', evPopClose);
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && evState.pop?.cell) evPopClose(); });

/* ---------- 머리글 메뉴: 엑셀 필터처럼 칸마다 정렬 + 볼 항목. 고르면 바로 적용되고 위 필터 줄과 같은 값을 쓴다 ---------- */
const EV_HM = {
  date: { label: '날짜', sort: [['date', '날짜순 (가까운 날부터)']], radio: ['period', '기간', EV_PERIODS] },
  score: { label: '점수', sort: [['score', '점수 높은 순']], radio: ['min', '점수', EV_MINS] },
  title: { label: '행사', radio: ['type', '유형', [['', '모든 유형'], ...EV_TYPES.map((t) => [t, t])]] },
  place: { label: '장소', radio: ['region', '지역', [['', '모든 지역'], ...EV_REGION_OPTS]] },
  ind: { label: '산업', sort: [['ind', '산업별로 묶기']], check: true },
};

function evHmHTML(k) {
  const d = EV_HM[k], f = evState.f, sec = (t, extra = '') => `<div class="ev-hm-sec">${t}${extra}</div>`;
  const it = (attrs, on, l) => `<button type="button" class="ev-hm-it${on ? ' on' : ''}" ${attrs}>${EV_CHECK}${l}</button>`;
  let h = '';
  if (d.sort) h += sec('정렬') + d.sort.map(([v, l]) => it(`data-hm-sort="${v}"`, f.sort === v, l)).join('');
  if (d.radio) { const [key, label, opts] = d.radio; h += sec(label) + opts.map(([v, l]) => it(`data-hm-set="${key}" data-v="${v}"`, String(f[key]) === String(v), l)).join(''); }
  if (d.check) { // 체크 = 보임(엑셀과 같음). 아무것도 안 고른 상태 = 전부 체크
    const base = evState.data ? evState.data.items.filter((e) => evInPeriod(e) && evPass(e, true) && !evSkip(e)) : [];
    const shown = (x) => !f.inds.length || f.inds.includes(x);
    h += sec('볼 산업', `<button type="button" data-hm-all>${f.inds.length ? '모두 선택' : '모두 해제'}</button>`)
      + EV_INDS.map((x) => `<label class="ev-hm-ck"><input type="checkbox" class="check" data-hm-ind="${x}" ${shown(x) ? 'checked' : ''}>${x}<span>${base.filter((e) => e.industry.includes(x)).length}</span></label>`).join('');
  }
  return h;
}
function evHmApply() {
  evState.hmQuiet = Date.now() + 500; // 목록 길이가 바뀌며 생기는 스크롤로 메뉴가 닫히지 않게
  evSaveFilter();
  const fl = $('#ev-filter'); if (fl && evSpace) fl.innerHTML = evFilterHTML(); // 위 필터 줄도 같은 값으로(조건 줄은 evDrawMain이)
  evDrawMain(); evHmDraw();
}
function evHmDraw() { const m = evState.hm; if (m) m.box.innerHTML = evHmHTML(m.k); }
function evHmClose() { const m = evState.hm; if (!m) return; evState.hm = null; m.box.remove(); m.off?.(); document.querySelectorAll('.ev-hbtn[aria-expanded="true"]').forEach((b) => b.setAttribute('aria-expanded', 'false')); }
function evHmOpen(btn) {
  const k = btn.dataset.hm, again = evState.hm?.k === k;
  evHmClose(); if (again) return; // 같은 칸을 다시 누르면 닫기
  const box = document.createElement('div');
  box.className = 'ev-hmenu'; box.setAttribute('role', 'menu');
  document.body.appendChild(box);
  evState.hm = { k, box }; evHmDraw();
  const r = btn.getBoundingClientRect();
  box.style.left = `${Math.max(16, Math.min(r.left, innerWidth - box.offsetWidth - 16))}px`;
  box.style.top = `${Math.min(r.bottom + 6, innerHeight - box.offsetHeight - 16)}px`;
  btn.setAttribute('aria-expanded', 'true');
  const drop = () => { if (evState.hm?.box === box) { evState.hm = null; box.remove(); } };
  if (typeof pushLayer === 'function') evState.hm.off = pushLayer(drop, drop);
  box.addEventListener('click', (ev) => {
    const f = evState.f, t = ev.target.closest('button'); if (!t) return;
    if (t.dataset.hmSort) f.sort = t.dataset.hmSort;
    else if (t.dataset.hmSet) f[t.dataset.hmSet] = t.dataset.hmSet === 'min' ? Number(t.dataset.v) : t.dataset.v;
    else if (t.hasAttribute('data-hm-all')) f.inds = f.inds.length ? [] : ['__none__']; // 모두 해제 = 아무 산업도 안 보임
    else return;
    evHmApply();
  });
  box.addEventListener('change', (ev) => {
    const x = ev.target.dataset.hmInd; if (!x) return;
    const f = evState.f, cur = f.inds.length ? f.inds.filter((i) => EV_INDS.includes(i)) : [...EV_INDS];
    const next = ev.target.checked ? [...new Set([...cur, x])] : cur.filter((i) => i !== x);
    f.inds = next.length === EV_INDS.length ? [] : next.length ? EV_INDS.filter((i) => next.includes(i)) : ['__none__'];
    evHmApply();
  });
}
const evHmAway = (ev) => { const m = evState.hm; if (m && !m.box.contains(ev.target) && !ev.target.closest?.(`[data-hm="${m.k}"]`)) evHmClose(); };
document.addEventListener('mousedown', evHmAway, true);
document.addEventListener('scroll', (ev) => { if (evState.hm && !evState.hm.box.contains(ev.target) && Date.now() > (evState.hmQuiet || 0)) evHmClose(); }, true);
addEventListener('resize', evHmClose);
addEventListener('hashchange', evHmClose);
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') evHmClose(); });

/* ---------- 목록 ---------- */
const evNoneHTML = () => `<div class="empty">조건에 맞는 행사가 없습니다.${evIsDefault() ? '' : '<div class="ev-retry"><button class="btn sm" type="button" data-reset>초기화</button></div>'}</div>`;

function evHeadHTML() {
  const f = evState.f, h = (k, c = '') => {
    const d = EV_HM[k], on = !!d.sort?.some(([v]) => v === f.sort); // 이 칸 순서로 정렬 중
    const flt = k === 'ind' ? (f.inds.length ? String(f.inds.filter((i) => EV_INDS.includes(i)).length) : '') : d.radio && evChanged(d.radio[0]); // 이 칸으로 걸러 보는 중(산업은 고른 개수)
    return `<button type="button" class="ev-hbtn${c}${on ? ' on' : ''}" data-hm="${k}" aria-haspopup="menu" aria-expanded="${evState.hm?.k === k}">${d.label}${k === 'title' && !evSpace ? cdCnt('ev', '건') : ''}${k === 'ind' && flt ? `<b>${flt}</b>` : flt ? '<i class="dot"></i>' : ''}${EV_ARROW}</button>`;
  };
  return `<div class="ev-head ev-cols"><span></span>${h('date')}${h('score')}${h('title')}${h('place', ' ev-c-place')}${h('ind', ' ev-c-ind')}</div>`;
}

// 관심 없음(사람별) 행사는 맨 아래 접힌 묶음으로
function evListHTML(list, skip = []) {
  const tail = typeof fvSkipTail === 'function' ? fvSkipTail(skip, 'events', evRow).replace(/<span>(\d+)곳<\/span>/, '<span>$1건</span>') : '';
  if (!list.length) return evHeadHTML() + (skip.length ? '' : evNoneHTML()) + tail;
  return evListBody(list) + tail;
}
function evListBody(list) {
  if (evState.f.sort === 'score') return evHeadHTML() + list.map(evRow).join('');
  if (evState.f.sort === 'ind') {
    const by = new Map([...EV_INDS, '기타'].map((k) => [k, []]));
    list.forEach((e) => evIndsOf(e).forEach((k) => by.get(k).push(e)));
    return evHeadHTML() + [...by].filter(([, its]) => its.length).map(([k, its]) => `<div class="ev-grp">${esc(k)}<span>${its.length}</span></div>${its.map(evRow).join('')}`).join('');
  }
  const year = new Date().getFullYear(), groups = [];
  for (const e of list) {
    const k = evKey(e).slice(0, 7);
    if (!groups.length || groups[groups.length - 1].k !== k) groups.push({ k, items: [] });
    groups[groups.length - 1].items.push(e);
  }
  return evHeadHTML() + groups.map((g) => {
    const [y, m] = g.k.split('-').map(Number);
    return `<div class="ev-grp" data-ym="${g.k}">${y === year ? '' : `${y}년 `}${m}월<span>${g.items.length}</span></div>${g.items.map(evRow).join('')}`;
  }).join('');
}

function evDrawMain() {
  const l = $('#ev-list');
  if (!l || !evState.data) return;
  const [list, skip] = typeof fvSplit === 'function' ? fvSplit(evVisible(), evRef) : [evVisible(), []];
  evDrawCal();
  l.innerHTML = (evSpace ? '' : `<div class="cd-cnt">행사${cdCnt('ev', '건')}</div>`) + evListHTML(list, skip);
  if (!evSpace) cdDraw('ev');
  const ic = $('#ev-inds'); if (ic) ic.innerHTML = evIndsHTML();
  const c = $('#ev-cnt');
  if (c) c.innerHTML = `${evIsDefault() ? '' : '<button class="btn ghost sm" type="button" data-reset>초기화</button>'}<span class="ev-cnt"><b>${list.length}</b>건</span>`;
  evDescFit();
}

/* 목록에서 그 날짜(또는 그 행사)로 스크롤. 없으면 기간을 넓혀 다시 그린다 */
function evScrollTo(day, id) {
  const rows = [...document.querySelectorAll('#ev-list .ev-row')];
  let r = id ? rows.find((x) => x.dataset.id === id) : rows.find((x) => x.dataset.e >= day) // 그날 진행 중이거나 그 뒤 첫 행사;
  if (!r && id && evState.f.period !== 'all') { evState.f.period = 'all'; evSaveFilter(); $('#ev-filter').innerHTML = evFilterHTML(); evDrawMain(); return evScrollTo(day, id); }
  if (!r) return;
  if (id && evState.f.sort === 'date') { r.scrollIntoView({ block: 'center' }); return; }
  (r.previousElementSibling?.classList.contains('ev-grp') ? r.previousElementSibling : r).scrollIntoView({ block: 'start' });
}

function evDraw() {
  const root = $('#ev-root'); if (!root) return;
  if (!evState.data) { $('#ev-card').innerHTML = '<div class="ev-blank">아직 수집 전입니다</div>'; return; }
  evState.month ||= evFirst(new Date()); evState.day ||= today();
  $('#ev-filter').innerHTML = evFilterHTML();
  if (typeof segFit === 'function') segFit($('#ev-filter .tg-indr'));
  const g = new Date(evState.data.generated);
  if (!isNaN(g)) $('#ev-ref').title = `${g.getMonth() + 1}/${g.getDate()} ${pad(g.getHours())}:${pad(g.getMinutes())} 수집`;
  let focus = null;
  if (evState.focus && evFind(evState.focus)) {
    focus = evState.focus; evState.open.add(focus); viewSet('ev.open', evState.open);
    if (evSkip(evFind(focus))) viewSet('fv.sk.events', true); // 관심 없음 행사면 맨 아래 묶음을 펼쳐 둔다
  }
  evState.focus = null;
  evDrawMain();
  if (focus) evScrollTo(null, focus);
}

/* ---------- 이벤트 ---------- */
function evBind(root) {
  let qTimer = null;
  root.addEventListener('click', (ev) => {
    const hit = (s) => ev.target.closest(s), f = evState.f;
    let el;
    if ((el = hit('[data-mark]'))) return evToggleMark(el.closest('[data-id]').dataset.id, el.dataset.mark);
    if (hit('[data-evcal]')) return evAddCal(hit('[data-id]').dataset.id);
    if ((el = hit('[data-ind]'))) {
      const k = el.dataset.ind;
      const cur = f.inds.filter((x) => EV_INDS.includes(x)); // 머리글 메뉴의 '모두 해제' 표시는 버튼을 누르면 지운다
      f.inds = !k ? [] : cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k];
      evSaveFilter(); evDrawMain();
      const mf = $('.ev-mf'); if (mf) (typeof swapKeepFocus === 'function' ? swapKeepFocus(mf, evMfHTML()) : (mf.outerHTML = evMfHTML()));
      return;
    }
    if ((el = hit('[data-evdesc]'))) { // 긴 소개 글은 다섯 줄까지, 누르면 전부
      const on = el.previousElementSibling.classList.toggle('on');
      el.textContent = on ? '접기' : '더 보기'; el.setAttribute('aria-expanded', on); return;
    }
    if (hit('[data-evcalt]')) { viewSet('ev.cal', !viewGet('ev.cal', false)); evDrawCal(); return $('#ev-cal [data-evcalt]')?.focus({ preventScroll: true }); }
    if (hit('a, input, select, .ev-detail')) return;
    if ((el = hit('.ev-line'))) {
      const id = el.closest('[data-id]').dataset.id;
      if (evState.open.has(id)) evState.open.delete(id); else evState.open.add(id);
      viewSet('ev.open', evState.open);
      return evRefreshRow(id);
    }
    if (hit('[data-mf]')) { evState.mOpen = !evState.mOpen; $('#ev-filter').innerHTML = evFilterHTML(); return evDrawMain(); }
    if ((el = hit('[data-hm]'))) return evHmOpen(el);
    if (hit('[data-reset]')) {
      evState.f = { ...evDefaults(), period: f.period, sort: f.sort }; evState.q = ''; viewSet(evQKey(), '');
      evSaveFilter(); return evDraw();
    }
    if (hit('#ev-ref') || hit('[data-evretry]')) return evRender(evState.el, true);
    if ((el = hit('[data-evm]'))) {
      const v = Number(el.dataset.evm), n = new Date();
      if (v === 0) { evState.month = evFirst(n); evState.day = today(); }
      else { evState.month = new Date(evState.month.getFullYear(), evState.month.getMonth() + v, 1); }
      viewSet('ev.month', `${evState.month.getFullYear()}-${pad(evState.month.getMonth() + 1)}`);
      return evDrawCal();
    }
    if ((el = hit('.ev-mcal [data-day]'))) { // 휴대폰은 칸 전체가 하루 목록, PC는 행사를 누르면 그 행사 요약
      const it = !isMobile() && hit('.ev-mcal [data-evid]');
      return evPopOpen(el.dataset.day, it ? it.dataset.evid : null);
    }
  });
  root.addEventListener('change', (ev) => {
    const t = ev.target, k = t.dataset.f; if (!k) return;
    evState.f[k] = k === 'min' ? Number(t.value) : t.value;
    evSaveFilter(); evDrawMain();
    if (k !== 'sort') t.classList.toggle('on', evChanged(k)); // 기본값이 아니면 파랑
    const mf = $('.ev-mf'); if (mf) (typeof swapKeepFocus === 'function' ? swapKeepFocus(mf, evMfHTML()) : (mf.outerHTML = evMfHTML()));
  });
  root.addEventListener('input', (ev) => {
    if (ev.target.id !== 'ev-q') return;
    clearTimeout(qTimer);
    qTimer = setTimeout(() => { evState.q = ev.target.value; viewSet(evQKey(), evState.q); evDrawMain(); }, 150);
  });
}

/* ---------- 진입점 ---------- */
function evMode(on) { if (evSpace === on) return; evSpace = on; evState.f = evLoadFilter(); evState.q = viewGet(evQKey(), ''); }
function renderEvents(el) { evMode(false); return evRender(el, false); }
function renderSpaceEvents(el) { evMode(true); return evRender(el, false); }

async function evRender(el, force) {
  const host = el && el.nodeType === 1 ? el : PAGE;
  evState.el = host; evPopClose();
  host.innerHTML = `<div class="ev-page" id="ev-root">${host === PAGE ? '<div class="page-head"><h1>행사·IR</h1></div>' : ''}
    <section class="card ev-card" id="ev-card">
      <div${evSpace ? ' class="ev-filter"' : ''} id="ev-filter"></div>
      <div class="ev-cal" id="ev-cal"></div>
      <div class="ev-list" id="ev-list"><div class="empty">불러오는 중…</div></div>
    </section></div>`;
  const root = $('#ev-root', host);
  evBind(root);
  try { await evLoad(force); }
  catch (e) {
    if (!root.isConnected) return;
    root.querySelector('#ev-list').innerHTML = `<div class="empty">${esc(e.message)}<div class="ev-retry"><button class="btn sm" type="button" data-evretry>다시 시도</button></div></div>`;
    return;
  }
  if (root.isConnected) evDraw();
}

// 홈 카드 맨 위 시사점: 점수 높은 3건의 일정·장소와 가서 할 일(채점 때 쓴 tip, 없으면 reason)
function evHomeBrief(all) {
  if (typeof homeBrief !== 'function') return '';
  return homeBrief([...all].sort((a, b) => b.score - a.score).slice(0, 3)
    .map((e) => homeBriefLine(e.title, [evRange(e), (e.venue || '').split(/[\s,(]/)[0], evAway(e) && `(${evAway(e)})`].filter(Boolean).join(' '), e.tip || e.reason || '', `data-ev-go="${esc(e.id)}"`)));
}

/* 홈 카드: 2주 안 60점 이상 최대 5건. events.json 이 없거나 못 읽으면 '' */
async function eventsHomeBlock() {
  try { await Promise.all([evLoad(), typeof fvLoad === 'function' && G.account ? fvLoad() : null]); } catch { return ''; } // 관심 없음(사람별)을 읽은 뒤 뺀다
  const d = evState.data; if (!d) return '';
  const td = today(), lim = ymd(addDays(new Date(), 14));
  const all = d.items.filter((e) => e.score >= 60 && !e.extra.estimated && e.end >= td && e.start <= lim && !evSkip(e)).sort(evByDate);
  const li = (e) => `<li class="click" data-ev-go="${esc(e.id)}"><span class="time">${evRange(e)}</span>
      <div class="t"><div class="ttl">${esc(e.title)}</div>${e.venue ? `<div class="meta">${esc(e.venue)}</div>` : ''}</div>${/^(오늘|내일|진행 중)$/.test(evRel(e)) ? `<span class="chip blue ev-rel">${evRel(e)}</span>` : ''}</li>`;
  return `<section class="card ev-home">
    <div class="card-head"><h2>다가오는 행사 <span class="n">${all.length}</span></h2><a class="btn sm act" href="${evLink}">전체 보기</a></div>
    <div class="card-body">${all.length ? `${evHomeBrief(all)}<ul class="list">${all.slice(0, 5).map(li).join('')}</ul>` : '<div class="empty">2주 안에 갈 만한 행사가 없습니다.</div>'}</div></section>`;
}

// 관심 없음을 바꾸거나 처음 읽었을 때(fav.js) 목록·달력·날짜 창을 다시 그린다
addEventListener('fv-change', () => { if ($('#ev-root')?.isConnected) evDrawMain(); evPopDraw(); });

document.addEventListener('click', (ev) => {
  const li = ev.target.closest('[data-ev-go]'); if (!li) return;
  evState.focus = li.dataset.evGo;
  if ($('#ev-root')?.isConnected) evDraw(); else location.hash = evLink;
});
