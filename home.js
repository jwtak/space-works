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
    return SL.loaded ? [slMine().length] : null;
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
