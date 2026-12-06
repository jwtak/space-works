/* UNIVERSE WORKS — 스페이스테크 › 펀드·출자 › 출자사업(#deals/fund, 12/06 딜소싱에서 옮김) (2026-11-25 사용자 요청: 우주항공 펀드 출자 공고 트래커를 '타깃' 오른쪽 탭으로)
   자료: data/fund_calls.json(04. 펀드 결성\_자동화\fund_calls.py가 트래커 엑셀을 바꿔 올림, 수동 실행. --scan이면 fund_scan.py 원천 8곳 최근 공고도 실음).
   근거는 04. 펀드 결성\우주항공 펀드 출자 리서치 노트.md. 이 화면은 읽기만.
   보기 넷: 공고 목록(기본 다가오는 접수순) | 2027 일정 | 새 공고(원천 게시판에서 받은 최근 공고, 선정 결과 제외) | 선정 이력(11/25 사용자 "어떤 출자기관의 어떤 사업을 어떤 곳이 가져갔고, LP한테 나눠줬다면 어느 GP가 했는지").
   선정 이력: 자료 hist(한 줄에 선정 1건, 엑셀 '우주항공 출자사업 선정 이력 (날짜).xlsx'). 출자기관 › 사업 › 회차로 묶어 회차마다 접고(머리줄을 누르면 펼침), 모펀드 경유 건은 상위 운용기관 줄 아래 자펀드 GP를 들여씀.
   반자동(11/25 사용자 "반자동으로 ㄱㄱ"): fund_sel.py가 선정 결과 공고 첨부 표에서 뽑은 줄은 auto(확인 전). 화면에서 확인, 고쳐서 확정, 제외를 누르면
   data/fund_hist_marks.json(세 분 편집 공유, [{id, st: '확인'|'제외', fix: {gp, cogp, field, amt, size, kind}, by, at}])에 id별로 남기고, 읽을 때 원래 줄에 얹는다(fcApplyMarks).
   표가 깨져 못 읽은 공고(histManual)는 원문 링크와 '수동 입력 필요'로만 보여 준다.
   검색은 GP·Co-GP·상위 운용기관 이름까지 보므로 GP 이름을 넣으면 그 GP가 가져간 사업이 다 남는다. 공고 목록에서 '선정 이력'을 누르면 그 사업(이름 키 fcBizKey)만 걸러 보여 준다.
   PEF 가능, Co-GP 가능은 엑셀 '지원 자격' 문장에서 뽑은 값(fund_calls.py pef_of·cogp_of). 필터 줄은 공용 틀(filt.js)이 꾸민다.
   ipo.css(목록·펼친 행)·radar.css(.rd-page·.rd-grp·.rd-clamp)·pe.css(.pe-grp·.pe-gn) 클래스를 쓰고 새것만 fund.css. */

const FC_FILE = 'data/fund_calls.json';
const FC_TTL = 5 * 60000;
const FC_VIEWS = [['list', '공고 목록'], ['plan', '2027 일정'], ['scan', '새 공고'], ['hist', '선정 이력']];
const FC_HROUTE = [['', '전체'], ['직접', '직접 위탁'], ['모펀드', '모펀드 경유'], ['매칭', '매칭'], ['프로젝트', '프로젝트']];
const FC_HORD = [['date', '최신 발표순'], ['org', '출자기관순']]; // 이름이 '순'으로 끝나야 폰 필터 단추 숫자에 안 셈(app.js mfApply)
const FC_ST = [['', '전체'], ['예정', '예정'], ['수시', '수시'], ['완료', '완료'], ['확인 불가', '확인 불가'], ['해당 없음', '해당 없음']];
const FC_YN = [['', '전체'], ['가능', '가능'], ['불가', '불가'], ['확인 필요', '확인 필요']];
const FC_PATH = [['', '전체'], ['go', '우리 길 있음'], ['watch', '관찰'], ['none', '참고·해당 없음']];
const FC_GO = /직접|Co-GP|프로젝트|매칭|공동투자/;
const FC_KEYS = ['view', 'q', 'st', 'pef', 'cogp', 'path', 'hq', 'horg', 'hroute', 'hkind', 'hsp', 'hchk', 'hord', 'biz', 'bizName'];
const FC_MARKS = 'fund_hist_marks';
const FC_HCHK = [['', '전체'], ['wait', '확인 전'], ['ok', '확인됨'], ['drop', '제외']];
const FC_FIX = [['gp', '선정 GP'], ['cogp', 'Co-GP'], ['field', '분야·리그'], ['amt', '출자 약정(억)'], ['size', '결성 목표(억)'], ['kind', '운용사 유형']];

const fcS = (() => {
  const v = viewGet('fund', null) || {};
  const s = { view: 'list', q: '', st: '', pef: '', cogp: '', path: '', hq: '', horg: '', hroute: '', hkind: '', hsp: '', hchk: '', hord: 'date', marks: { items: [], version: null }, edit: '', biz: '', bizName: '', data: null, at: 0, loading: null, host: null, open: new Set(), hopen: new Set(viewGet('fund_hopen', [])), hclose: new Set(), hsig: '', err: '' };
  FC_KEYS.forEach((k) => { if (typeof v[k] === 'string') s[k] = v[k]; });
  if (!FC_VIEWS.some(([k]) => k === s.view)) s.view = 'list';
  return s;
})();
const fcSave = () => { viewSet('fund', Object.fromEntries(FC_KEYS.map((k) => [k, fcS[k]]))); viewSet('fund_hopen', fcS.hopen); };

/* ---------- 자료 ---------- */
const fcStr = (v) => (v == null || typeof v === 'object' ? '' : String(v).trim());
const fcHttp = (v) => { const s = fcStr(v); return /^https?:\/\/\S+$/i.test(s) ? s : ''; };
const fcArr = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
// 사업 이름 키: 띄어쓰기·괄호·연도·회차(1호, 2차, 2기, 1차년도, 정시)를 뺀 것. 공고 목록 '뉴스페이스 펀드 4호'와 이력 '뉴스페이스 펀드'가 같은 사업
const fcBizKey = (n) => fcStr(n).replace(/\(.*?\)/g, '').replace(/20\d\d|\d+\s*(호|차년도|차|기)|정시|수시|펀드|[\s·,.-]/g, '').toLowerCase();
const fcBizHit = (a, b) => !!a && !!b && (a === b || (Math.min(a.length, b.length) >= 4 && (a.includes(b) || b.includes(a))));
function fcNorm(raw) {
  const items = fcArr(raw.items).map((x, i) => {
    const o = Object.fromEntries(['org', 'name', 'field', 'year', 'amt', 'size', 'gp', 'elig', 'next', 'st', 'key', 'doc', 'path', 'todo', 'pef', 'cogp'].map((k) => [k, fcStr(x[k])]));
    o.id = fcStr(x.id) || `fc${i}`; o.url = fcHttp(x.url); o.est = x.est === true;
    o.q = [o.org, o.name, o.field, o.gp, o.elig, o.path, o.todo].join(' ').toLowerCase();
    return o;
  });
  const plan = fcArr(raw.plan).map((x) => Object.fromEntries(['org', 'name', 'exp', 'prev', 'path'].map((k) => [k, fcStr(x[k])])));
  const scan = fcArr(raw.scan).map((x) => ({ src: fcStr(x.src), title: fcStr(x.title), date: fcStr(x.date).slice(0, 10), url: fcHttp(x.url), sector: fcStr(x.sector) }));
  const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const hist = fcArr(raw.hist).map((x, i) => {
    const o = Object.fromEntries(['id', 'date', 'round', 'org', 'name', 'field', 'path', 'parent', 'gp', 'cogp', 'kind', 'title', 'file', 'note'].map((k) => [k, fcStr(x[k])]));
    o.date = o.date.slice(0, 10); o.amt = num(x.amt); o.size = num(x.size); o.sp = x.sp === true; o.spv = fcStr(x.spv) || (o.sp ? '관련' : ''); o.url = fcHttp(x.url); o.i = i;
    o.auto = x.auto === true; if (!o.id) o.id = `h${i}`;
    o.biz = fcBizKey(o.name); o.q = [o.gp, o.cogp, o.parent, o.org, o.name, o.field].join(' ').toLowerCase();
    return o;
  });
  const scanSel = fcArr(raw.scanSel).map((x) => ({ src: fcStr(x.src), title: fcStr(x.title), date: fcStr(x.date).slice(0, 10), url: fcHttp(x.url), sector: fcStr(x.sector) }));
  items.forEach((x) => { x.biz = fcBizKey(x.name); x.hn = x.biz ? hist.filter((h) => fcBizHit(h.biz, x.biz)).length : 0; });
  const histManual = fcArr(raw.histManual).map((x) => ({ id: fcStr(x.id), date: fcStr(x.date).slice(0, 10), title: fcStr(x.title), src: fcStr(x.src), url: fcHttp(x.url), why: fcStr(x.why), files: fcArr(x.files).map((f) => ({ name: fcStr(f.name), url: fcHttp(f.url) })).filter((f) => f.url) }));
  return { histRaw: hist, histManual, histAuto: fcStr(raw.histAuto), generated: fcStr(raw.generated), source: fcStr(raw.source), scanAt: fcStr(raw.scanAt), scanErr: (Array.isArray(raw.scanErr) ? raw.scanErr : []).map(fcStr).filter(Boolean), items, plan, scan, hasScan: Array.isArray(raw.scan), hist, histSrc: fcStr(raw.histSrc), scanSel };
}
/* ---------- 선정 이력 확인·고친 값(data/fund_hist_marks.json) ---------- */
const fcMarkOf = (id) => fcS.marks.items.find((m) => m && m.id === id) || null;
// auto 줄에 확인 상태와 고친 값을 얹은 목록(제외 줄도 남기고 chk로 가림). 엑셀 줄은 이미 확정본
function fcApplyMarks() {
  const d = fcS.data; if (!d) return;
  d.hist = d.histRaw.map((h) => {
    if (!h.auto) return { ...h, chk: 'xlsx' };
    const m = fcMarkOf(h.id), f = m?.fix && typeof m.fix === 'object' ? m.fix : {};
    const o = { ...h, chk: m?.st === '확인' ? 'ok' : m?.st === '제외' ? 'drop' : 'wait', by: fcStr(m?.by), at: fcStr(m?.at), fixed: !!(m && Object.keys(f).length) };
    FC_FIX.forEach(([k]) => { if (k in f) o[k] = k === 'amt' || k === 'size' ? (typeof f[k] === 'number' ? f[k] : null) : fcStr(f[k]); });
    o.q = [o.gp, o.cogp, o.parent, o.org, o.name, o.field].join(' ').toLowerCase();
    return o;
  });
}
async function fcReadMarks() {
  try { const r = await STORE.readJSON(FC_MARKS); fcS.marks = { items: Array.isArray(r.items) ? r.items.filter((m) => m && typeof m === 'object') : [], version: r.version }; } catch (e) { if (e instanceof SyntaxError) throw new Error('선정 이력 확인 자료 형식이 올바르지 않습니다'); throw e; }
}
// 한 줄 저장: 최신본을 읽어 그 id만 바꿔 쓴다(다른 분이 그사이 고쳤으면 409 → 다시 읽고 다시 씀)
async function fcMark(id, patch) {
  const me = (typeof G === 'object' && (G.account?.name || '')) || '';
  for (let i = 0; i < 3; i++) {
    const cur = fcS.marks.items.filter((m) => m.id !== id), old = fcMarkOf(id) || {};
    const next = patch ? [...cur, { ...old, ...patch, id, by: me, at: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) }] /* 한국 시각 */ : cur;
    try { fcS.marks.version = await STORE.writeJSON(FC_MARKS, next, fcS.marks.version); fcS.marks.items = next; fcApplyMarks(); return; }
    catch (e) { if (e.status !== 409 || i === 2) throw e; await fcReadMarks(); }
  }
}

function fcLoad(force) {
  if (!force && fcS.at && Date.now() - fcS.at < FC_TTL) return Promise.resolve();
  if (!fcS.loading) {
    fcS.loading = (async () => {
      const d = await STORE.readText(FC_FILE);
      let raw = null;
      if (d.text) { try { raw = JSON.parse(d.text); } catch { throw new Error('출자사업 자료 형식이 올바르지 않습니다'); } }
      fcS.data = raw && typeof raw === 'object' ? fcNorm(raw) : null;
      try { await fcReadMarks(); } catch (e) { fcS.markErr = e.message; }
      fcApplyMarks();
      fcS.at = Date.now();
    })().finally(() => { fcS.loading = null; });
  }
  return fcS.loading;
}

/* ---------- 목록·정렬 ---------- */
// 다가오는 접수순: 예정(접수 시기 빠른 순) → 수시 → 확인 불가 → 완료(최근 순) → 해당 없음
const FC_RANK = { 예정: 0, 수시: 1, 지남: 2, '확인 불가': 3, 완료: 4, '해당 없음': 5 };
const fcPathOf = (x) => (FC_GO.test(x.path) ? 'go' : /관찰/.test(x.path) ? 'watch' : 'none');
function fcList() {
  const s = fcS, q = s.q.trim().toLowerCase();
  return (s.data?.items || []).filter((x) => (!q || x.q.includes(q)) && (!s.st || x.st === s.st) && (!s.pef || x.pef === s.pef) && (!s.cogp || x.cogp === s.cogp) && (!s.path || fcPathOf(x) === s.path))
    .sort((a, b) => (FC_RANK[a.st] ?? 9) - (FC_RANK[b.st] ?? 9) || (a.st === '완료' ? (b.key || '').localeCompare(a.key || '') : (a.key || '9999').localeCompare(b.key || '9999')) || a.org.localeCompare(b.org, 'ko'));
}

/* ---------- 그리기 ---------- */
const FC_NA = '<span class="muted">–</span>';
const fcYm = (k) => (/^\d{4}-\d{2}$/.test(k) ? `${k.slice(2, 4)}.${k.slice(5, 7)}` : '');
const fcCell = (v) => (v ? `<span class="rd-clamp">${esc(v)}</span>` : FC_NA);
const fcYn = (v) => (v === '가능' ? '<span class="fc-yn on">가능</span>' : v === '불가' ? '<span class="fc-yn off">불가</span>' : `<span class="muted">${esc(v || '확인 필요')}</span>`);
const fcStChip = (x) => `<span class="pe-ds${x.st === '예정' || x.st === '수시' ? ' on' : ''}">${esc(x.st || '확인 불가')}</span>`;
const fcWhen = (x) => (x.st === '완료' ? (fcYm(x.key) ? `${fcYm(x.key)} 선정` : '') : x.st === '수시' ? '수시' : fcYm(x.key) ? `${fcYm(x.key)}${x.est ? ' 추정' : ''}` : '');
const fcKv = (k, v) => (v ? `<div class="ipo-kv"><div class="k">${k}</div><div class="v">${v}</div></div>` : '');
const fcChev = () => `<span class="ipo-chev" aria-hidden="true">${ico('right', 'sm')}</span>`;
const FC_HEAD = '<div class="ipo-head ipo-cols"><div>출자기관</div><div>사업명</div><div>분야</div><div>규모</div><div>접수 시기</div><div>PEF</div><div>Co-GP</div><div>상태</div><div></div></div>';

function fcRow(x) {
  const open = fcS.open.has(x.id), w = fcWhen(x);
  return `<div class="ipo-row${open ? ' open' : ''}" data-id="${esc(x.id)}">
    <div class="ipo-line ipo-cols">
      <div class="rd-mh">${fcCell(x.org)}</div>
      <div class="ipo-c-name"><button type="button" class="ipo-ttl" aria-expanded="${open}">${esc(x.name)}</button>${x.hn ? `<button type="button" class="fc-hl" data-fc-hist="${esc(x.id)}">선정 이력 ${x.hn}</button>` : ''}${x.st === '완료' && x.gp ? `<div class="ipo-sub fc-gp" title="${esc(x.gp)}">선정 ${esc(x.gp)}</div>` : ''}<div class="ipo-sub fc-org">${esc(x.org)}</div>
        <div class="rd-pair"><span class="fc-w1">${w ? esc(w) : FC_NA}</span><span>PEF ${fcYn(x.pef)}</span><span>${fcStChip(x)}</span></div></div>
      <div class="rd-mh">${fcCell(x.field)}</div>
      <div class="rd-mh">${fcCell(x.amt)}</div>
      <div class="rd-mh">${w ? esc(w) : FC_NA}</div>
      <div class="rd-mh">${fcYn(x.pef)}</div>
      <div class="rd-mh">${fcYn(x.cogp)}</div>
      <div class="rd-mh">${fcStChip(x)}</div>
      <div class="ipo-c-st">${fcChev()}</div>
    </div>${open ? fcDetail(x) : ''}</div>`;
}
function fcDetail(x) {
  const src = x.url ? `<a class="rd-link" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60))}</a>` : x.doc ? `04. 펀드 결성\\원문\\${esc(x.doc)}` : '';
  const a = `${fcKv('출자기관', esc(x.org))}${fcKv('분야', esc(x.field))}${fcKv('연도', esc(x.year))}${fcKv('출자액', esc(x.amt))}${fcKv('펀드 결성액', esc(x.size))}${fcKv('선정 GP', esc(x.gp))}`;
  const b = `${fcKv('지원 자격', esc(x.elig))}${fcKv('PEF', fcYn(x.pef))}${fcKv('Co-GP', fcYn(x.cogp))}${fcKv('다음 공고', esc(x.next))}${fcKv('우리 경로', esc(x.path))}${fcKv('준비할 것', esc(x.todo))}${fcKv('원문', src)}`;
  const box = (t, body) => (body ? `<section class="ipo-box"><div class="ipo-box-h">${t}</div><div class="ipo-box-b">${body}</div></section>` : '');
  const hl = x.hn ? `<div class="ipo-links"><button type="button" class="btn sm rd-fs" data-fc-hist="${esc(x.id)}">지난 선정 이력 ${x.hn}건 보기</button></div>` : '';
  return `<div class="ipo-detail">${hl}<div class="ipo-pane"><div class="ipo-two-col"><div class="ipo-stack">${box('사업', a)}</div><div class="ipo-stack">${box('자격과 일정', b)}</div></div></div></div>`;
}

function fcPlanBody() {
  const l = fcS.data?.plan || [];
  if (!l.length) return '<div class="empty">2027 일정이 없습니다.</div>';
  return `<div class="ipo-head ipo-cols fc-plan"><div>출자기관</div><div>사업</div><div>2027 예상</div><div>2026 실제</div><div>우리 경로</div></div>${l.map((x) => `<div class="ipo-row rd-static"><div class="ipo-line ipo-cols fc-plan">
    <div class="rd-mh">${fcCell(x.org)}</div>
    <div class="ipo-c-name"><span class="rd-strong">${esc(x.name)}</span><div class="ipo-sub fc-org">${esc(x.org)}</div><div class="rd-pair"><span>${esc(x.exp)}</span><span>${esc(x.path)}</span></div></div>
    <div class="rd-mh">${fcCell(x.exp)}</div><div class="rd-mh">${fcCell(x.prev)}</div><div class="rd-mh">${fcCell(x.path)}</div></div></div>`).join('')}`;
}
function fcScanBody() {
  const d = fcS.data;
  if (!d?.hasScan) return '<div class="empty">아직 받은 새 공고가 없습니다.</div>';
  const q = fcS.q.trim().toLowerCase(), l = d.scan.filter((x) => !q || `${x.title} ${x.src} ${x.sector}`.toLowerCase().includes(q));
  const err = d.scanErr.length ? `<div class="fc-err">${d.scanErr.map((t) => `<div>${esc(t)}</div>`).join('')}</div>` : '';
  if (!l.length) return `${err}<div class="empty">조건에 맞는 공고가 없습니다.</div>`;
  return `${err}<div class="ipo-head ipo-cols fc-scan"><div>날짜</div><div>제목</div><div>원천</div><div>분야 말</div></div>${l.map((x) => `<div class="ipo-row rd-static"><div class="ipo-line ipo-cols fc-scan">
    <div>${x.date ? esc(yymd(x.date)) : FC_NA}</div>
    <div class="ipo-c-name">${x.url ? `<a class="rd-link" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a>` : esc(x.title)}<div class="rd-pair"><span>${esc(x.src)}</span>${x.sector ? `<span class="fc-hit">${esc(x.sector)}</span>` : ''}</div></div>
    <div class="rd-mh">${fcCell(x.src)}</div><div class="rd-mh">${x.sector ? `<span class="fc-hit">${esc(x.sector)}</span>` : FC_NA}</div></div></div>`).join('')}`;
}
/* ---------- 선정 이력 ---------- */
const fcEok = (v) => (v == null ? '' : `${v.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}억`);
const fcIsMo = (h) => !!h.parent && /모펀드|매칭/.test(h.path);
// 발표일: 'YYYY-MM-DD' 또는 일자를 모르는 'YYYY-MM'
const fcYmd = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? yymd(d) : /^\d{4}-\d{2}$/.test(d) ? `${d.slice(2, 4)}.${d.slice(5, 7)}` : '');
// 우주·방산 관련 여부(정리본: 우주, 방산, 일부 포함, 아님 / 자동 줄: 관련). 필터 'main' = 우주·방산 주목적
const fcSpMain = (h) => /^(우주|방산|관련)/.test(h.spv);
function fcHistList() {
  const s = fcS, q = s.hq.trim().toLowerCase();
  return (s.data?.hist || []).filter((h) => (!q || h.q.includes(q)) && (!s.horg || h.org === s.horg) && (!s.hroute || h.path.includes(s.hroute))
    && (!s.hkind || h.kind === s.hkind) && (!s.hsp || (s.hsp === 'main' ? fcSpMain(h) : h.sp)) && (!s.biz || fcBizHit(h.biz, s.biz))
    && (s.hchk === 'drop' ? h.chk === 'drop' : h.chk !== 'drop' && (!s.hchk || (s.hchk === 'wait' ? h.chk === 'wait' : h.chk !== 'wait'))));
}
// 한 번의 선정(출자기관 · 사업 · 회차)을 한 덩어리로. 덩어리 안은 직접 건 먼저, 모펀드 경유는 상위 운용기관별로 묶음
function fcHistBlocks(list) {
  const m = new Map();
  list.forEach((h) => { const k = `${h.org}|${h.name}|${h.round}`; if (!m.has(k)) m.set(k, { k, org: h.org, name: h.name, round: h.round, date: '', rows: [] }); const b = m.get(k); b.rows.push(h); if (h.date > b.date) b.date = h.date; });
  const bs = [...m.values()];
  if (fcS.hord === 'org') bs.sort((a, b) => a.org.localeCompare(b.org, 'ko') || a.name.localeCompare(b.name, 'ko') || b.date.localeCompare(a.date));
  else bs.sort((a, b) => b.date.localeCompare(a.date) || a.org.localeCompare(b.org, 'ko'));
  return bs;
}
const FC_HHEAD = '<div class="ipo-head ipo-cols fc-hist"><div>선정 GP</div><div>Co-GP</div><div>분야·리그</div><div>경로</div><div>출자 약정</div><div>결성 목표</div><div>운용사 유형</div></div>';
// 회차 묶음은 기본 접힘(11/25 사용자 "펀드별로 묶어서 눌러야 선정된 GP 나오게"). 검색어, 공고 목록에서 고른 사업, '확인 전' 필터로 걸러 들어오면 걸린 묶음을 펼쳐 둠.
// 사용자가 연 묶음(hopen)은 필터를 바꿔도 열려 있고, 자동으로 펼친 묶음을 접은 것(hclose)은 걸러 들어온 조건이 바뀌면 지움
const fcHAuto = () => !!(fcS.hq.trim() || fcS.biz || fcS.hchk === 'wait');
const fcHOpen = (k) => fcS.hopen.has(k) || (fcHAuto() && !fcS.hclose.has(k));
// 확인 전 줄: 표시와 단추(확인, 고치기, 제외). 확인됨·제외 줄은 되돌리기만
function fcChkHtml(h) {
  if (!h.auto) return '';
  const tip = esc([h.title, h.file && `첨부 ${h.file}`, h.note].filter(Boolean).join(' / '));
  if (h.chk === 'wait') return `<div class="fc-acts"><span class="rd-fs-tag fc-wait" title="${tip}">확인 전</span><button type="button" class="btn sm" data-fc-ok="${esc(h.id)}">확인</button><button type="button" class="btn sm ghost" data-fc-edit="${esc(h.id)}">고치기</button><button type="button" class="btn sm ghost" data-fc-drop="${esc(h.id)}">제외</button></div>`;
  const who = [h.by, h.at && h.at.slice(5, 10).replace('-', '.')].filter(Boolean).join(' ');
  return `<div class="fc-acts fc-done"><span class="muted" title="${tip}">${h.chk === 'drop' ? '제외' : h.fixed ? '고쳐서 확정' : '확인'}${who ? ` ${esc(who)}` : ''}</span><button type="button" class="btn sm ghost" data-fc-undo="${esc(h.id)}">되돌리기</button>${h.chk === 'ok' ? `<button type="button" class="btn sm ghost" data-fc-edit="${esc(h.id)}">고치기</button>` : ''}</div>`;
}
/* 억 단위 금액 칸: '100억원', '1.2억', '1,000', '5천만', '1조 2천억'처럼 뜻이 분명한 것은 억으로 읽는다. 숫자만이면 억, 숫자 뒤 '원'만 붙으면 원. 빈 칸은 null, 못 읽으면 NaN */
function fcParseEok(s) {
  let t = String(s ?? '').replace(/[\s,]/g, '');
  if (!t) return null;
  const won = /원$/.test(t); t = t.replace(/원$/, '');
  const n = (v) => Math.round(v * 1e4) / 1e4;
  if (/^\d+(\.\d+)?$/.test(t)) return n(won ? +t / 1e8 : +t);
  const m = t.match(/^(?:(\d+(?:\.\d+)?)조)?(?:(\d+(?:\.\d+)?)(천)?억)?(?:(\d+(?:\.\d+)?)(천)?만)?$/);
  if (!m || (!m[1] && !m[2] && !m[4])) return NaN;
  return n((m[1] ? m[1] * 1e4 : 0) + (m[2] ? m[2] * (m[3] ? 1000 : 1) : 0) + (m[4] ? (m[4] * (m[5] ? 1000 : 1)) / 1e4 : 0));
}
function fcFxErr(inp, on) {
  if (on) inp.setAttribute('aria-invalid', 'true'); else inp.removeAttribute('aria-invalid');
  const lb = inp.closest('.fc-fx'); let e = lb?.querySelector('.fc-fx-err');
  if (on && lb && !e) { e = document.createElement('span'); e.className = 'fc-fx-err'; e.textContent = '금액 확인'; lb.appendChild(e); }
  if (!on && e) e.remove();
}
function fcEditRow(h, sub) {
  const f = (k, l) => `<label class="fc-fx"><span>${l}</span><input class="input" data-fc-fx="${k}" value="${esc(h[k] == null ? '' : String(h[k]))}"></label>`;
  return `<div class="ipo-row rd-static fc-hrow fc-editing${sub ? ' fc-sub' : ''}" data-hid="${esc(h.id)}"><div class="fc-form">${FC_FIX.map(([k, l]) => f(k, l)).join('')}
    <div class="fc-acts"><button type="button" class="btn sm" data-fc-save="${esc(h.id)}">확정</button><button type="button" class="btn sm ghost" data-fc-cancel>취소</button>${h.url ? `<a class="rd-link" href="${esc(h.url)}" target="_blank" rel="noopener noreferrer">원문</a>` : ''}</div></div></div>`;
}
function fcHistRow(h, sub) {
  if (fcS.edit === h.id) return fcEditRow(h, sub);
  const gp = h.url ? `<a class="rd-link" href="${esc(h.url)}" target="_blank" rel="noopener noreferrer">${esc(h.gp)}</a>` : esc(h.gp);
  return `<div class="ipo-row rd-static fc-hrow${sub ? ' fc-sub' : ''}${h.chk === 'wait' ? ' fc-w' : ''}"><div class="ipo-line ipo-cols fc-hist">
    <div class="ipo-c-name"><span class="rd-strong">${gp}</span>${h.sp ? `<span class="rd-fs-tag rd-sp${fcSpMain(h) ? '' : ' fc-part'}">${fcSpMain(h) ? esc(h.spv === '관련' ? '우주·방산' : h.spv) : '우주·방산 일부'}</span>` : ''}<div class="rd-pair"><span>${esc([h.cogp && `Co-GP ${h.cogp}`, h.field, fcEok(h.amt)].filter(Boolean).join(', ')) || FC_NA}</span></div></div>
    <div class="rd-mh">${fcCell(h.cogp)}</div><div class="rd-mh">${fcCell(h.field)}</div><div class="rd-mh">${fcCell(h.path)}</div>
    <div class="rd-mh">${h.amt != null ? esc(fcEok(h.amt)) : FC_NA}</div><div class="rd-mh">${h.size != null ? esc(fcEok(h.size)) : FC_NA}</div>
    <div class="rd-mh">${fcCell(h.kind)}</div></div>${fcChkHtml(h)}</div>`;
}
function fcHistBlock(b) {
  const open = fcHOpen(b.k), amt = b.rows.reduce((a, h) => (h.amt == null ? a : a + h.amt), 0), wait = b.rows.filter((h) => h.chk === 'wait').length;
  const meta = [b.round, fcS.hord === 'org' ? '' : b.org, fcYmd(b.date) || '발표일 확인 불가', `선정 GP ${b.rows.length}곳`, amt ? `출자 약정 ${fcEok(amt)}` : ''].filter(Boolean);
  const head = `<button type="button" class="fc-hgrp" data-fc-hb="${esc(b.k)}" aria-expanded="${open}">${fcChev()}<span class="fc-hgt"><b>${esc(b.name)}</b><span class="fc-hgm">${meta.map((m) => `<span>${esc(m)}</span>`).join('')}${wait ? `<span class="rd-fs-tag fc-wait">확인 전 ${wait}</span>` : ''}</span></span></button>`;
  if (!open) return `<div class="fc-hb">${head}</div>`;
  const direct = b.rows.filter((h) => !fcIsMo(h)), mo = new Map();
  b.rows.filter(fcIsMo).forEach((h) => { if (!mo.has(h.parent)) mo.set(h.parent, []); mo.get(h.parent).push(h); });
  return `<div class="fc-hb open">${head}<div class="fc-hbody">${FC_HHEAD}${direct.map((h) => fcHistRow(h, false)).join('')}`
    + [...mo].map(([p, rs]) => `<div class="fc-par"><button type="button" class="fc-parb" data-fc-hq="${esc(p)}" title="${esc(p)}가 들어간 선정 이력 모두 보기">${esc(p)}</button><span>${/매칭/.test(rs[0].path) ? '매칭 출자' : '모펀드 운용'}, 자펀드 GP ${rs.length}곳</span></div>${rs.map((h) => fcHistRow(h, true)).join('')}`).join('') + '</div></div>';
}
function fcHistBody() {
  const d = fcS.data;
  const sel = d?.scanSel?.length ? `<details class="fc-sel"><summary>원천 게시판의 선정 결과 공고 ${d.scanSel.length}건</summary>${d.scanSel.map((x) => `<div class="fc-selr"><span>${x.date ? esc(yymd(x.date)) : ''}</span>${x.url ? `<a class="rd-link" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a>` : esc(x.title)}<span class="muted">${esc(x.src)}</span></div>`).join('')}</details>` : '';
  const man = d?.histManual?.length && !fcS.hq.trim() && !fcS.biz ? `<div class="fc-man"><div class="fc-man-h"><span class="rd-fs-tag fc-need">수동 입력 필요</span><span>${d.histManual.length}건, 첨부 표를 읽지 못한 선정 결과 공고</span></div>${d.histManual.map((x) => `<div class="fc-selr"><span>${x.date ? esc(yymd(x.date)) : ''}</span><span>${x.url ? `<a class="rd-link" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a>` : esc(x.title)}${x.files.map((f) => ` <a class="rd-link fc-file" href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">${esc(f.name || '첨부')}</a>`).join('')}</span><span class="muted">${esc(x.why)}</span></div>`).join('')}</div>` : '';
  const err = fcS.markErr ? `<div class="fc-err">${esc(fcS.markErr)}</div>` : '';
  if (!d?.hist.length) return `${err}${man}<div class="empty">선정 이력 자료를 준비하고 있습니다.</div>${sel}`;
  const bs = fcHistBlocks(fcHistList());
  if (!bs.length) return `${err}${man}<div class="empty">조건에 맞는 선정 이력이 없습니다.</div>${sel}`;
  const sig = `${fcS.hq.trim()}|${fcS.biz}|${fcS.hchk}`;
  if (sig !== fcS.hsig) { fcS.hsig = sig; fcS.hclose.clear(); }
  fcS.hkeys = bs.map((b) => b.k);
  const all = bs.every((b) => fcHOpen(b.k));
  const bar = `<div class="fc-hbar"><span>회차 <b>${bs.length}</b></span><button type="button" class="btn sm ghost" data-fc-hall="${all ? 'close' : 'open'}">${all ? '모두 접기' : '모두 펼치기'}</button></div>`;
  let org = '';
  return err + man + bar + bs.map((b) => { const oh = fcS.hord === 'org' && b.org !== org ? (org = b.org, `<div class="fc-org-h">${esc(b.org)}</div>`) : ''; return oh + fcHistBlock(b); }).join('') + sel;
}

function fcBody() {
  if (fcS.err) return `<div class="empty">${esc(fcS.err)}</div>`;
  if (!fcS.data) return '<div class="empty">아직 올라온 출자사업 자료가 없습니다.</div>';
  if (fcS.view === 'plan') return fcPlanBody();
  if (fcS.view === 'scan') return fcScanBody();
  if (fcS.view === 'hist') return fcHistBody();
  const l = fcList();
  return l.length ? FC_HEAD + l.map(fcRow).join('') : '<div class="empty">조건에 맞는 공고가 없습니다.</div>';
}
function fcSummary() {
  const d = fcS.data; if (!d) return '';
  const n = (st) => d.items.filter((x) => x.st === st).length, go = d.items.filter((x) => fcPathOf(x) === 'go' && x.st !== '완료').length;
  return `${d.generated ? `<span>${yymd(d.generated)} 갱신</span>` : ''}<span>예정 <b>${n('예정')}</b></span><span>수시 <b>${n('수시')}</b></span><span>우리 길 있음 <b>${go}</b></span>${d.scanAt ? `<span>새 공고 ${esc(d.scanAt.slice(2, 10).replace(/-/g, '.'))} 확인</span>` : ''}${fcS.view === 'hist' && d.hist.length ? `<span>선정 <b>${d.hist.filter((h) => h.chk !== 'drop').length}</b></span><span>확인 전 <b>${d.hist.filter((h) => h.chk === 'wait').length}</b></span>${d.histAuto ? `<span>선정 결과 ${esc(d.histAuto.slice(2, 10).replace(/-/g, '.'))} 읽음</span>` : ''}` : ''}`;
}
const fcSeg = (attr, opts, cur) => `<div class="seg">${opts.map(([v, l]) => `<button type="button" data-${attr}="${esc(v)}" class="${cur === v ? 'on' : ''}" aria-pressed="${cur === v}">${esc(l)}</button>`).join('')}</div>`;
function fcFilterHtml() {
  const s = fcS, list = s.view === 'list';
  const search = `<div class="ipo-filter"><div class="ipo-search"><span class="ipo-sic">${ico('search', 'sm')}</span><input class="input" id="fc-q" type="search" placeholder="${list ? '기관, 사업, 분야, GP로 검색' : '제목, 원천으로 검색'}" value="${esc(s.q)}" autocomplete="off" aria-label="검색"></div></div>`;
  if (s.view === 'plan') return '';
  if (s.view === 'hist') return fcHistFilterHtml();
  if (!list) return search;
  return `${search}<div class="ipo-filter rd-finf"><div class="rd-fing"><span class="rd-finl">상태</span>${fcSeg('fc-st', FC_ST, s.st)}</div>
    <div class="rd-fing"><span class="rd-finl">PEF</span>${fcSeg('fc-pef', FC_YN, s.pef)}</div>
    <div class="rd-fing"><span class="rd-finl">Co-GP</span>${fcSeg('fc-cogp', FC_YN, s.cogp)}</div>
    <div class="rd-fing"><span class="rd-finl">우리 경로</span>${fcSeg('fc-path', FC_PATH, s.path)}</div></div>`;
}
function fcHistFilterHtml() {
  const s = fcS, h = s.data?.hist || [];
  const orgs = [...new Set(h.map((x) => x.org).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
  const kinds = [...new Set(h.map((x) => x.kind).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
  if (s.horg && !orgs.includes(s.horg)) orgs.push(s.horg);
  const sel = (id, label, opts, cur) => `<select class="select" id="${id}" aria-label="${label}">${opts.map(([v, l]) => `<option value="${esc(v)}"${cur === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  return `<div class="ipo-filter"><div class="ipo-search"><span class="ipo-sic">${ico('search', 'sm')}</span><input class="input" id="fc-hq" type="search" placeholder="GP, 운용기관, 사업으로 검색" value="${esc(s.hq)}" autocomplete="off" aria-label="검색"></div>
      ${sel('fc-horg', '출자기관', [['', '출자기관 전체'], ...orgs.map((o) => [o, `${o} ${h.filter((x) => x.org === o).length}`])], s.horg)}${sel('fc-hord', '정렬', FC_HORD, s.hord)}</div>
    <div class="ipo-filter rd-finf">${s.biz ? `<div class="rd-fing"><span class="rd-finl">사업</span>${fcSeg('fc-biz', [['', '전체'], [s.biz, s.bizName || '고른 사업']], s.biz)}</div>` : ''}
      <div class="rd-fing"><span class="rd-finl">경로</span>${fcSeg('fc-hroute', FC_HROUTE, s.hroute)}</div>
      ${kinds.length ? `<div class="rd-fing"><span class="rd-finl">운용사 유형</span>${fcSeg('fc-hkind', [['', '전체'], ...kinds.map((k) => [k, k])], s.hkind)}</div>` : ''}
      <div class="rd-fing"><span class="rd-finl">우주·방산</span>${fcSeg('fc-hsp', [['', '전체'], ['main', '우주·방산 주목적'], ['1', '일부 포함까지']], s.hsp)}</div>
      ${h.some((x) => x.auto) ? `<div class="rd-fing"><span class="rd-finl">확인 상태</span>${fcSeg('fc-hchk', FC_HCHK, s.hchk)}</div>` : ''}</div>`;
}
function fcViewHtml() {
  const d = fcS.data;
  const n = { list: d?.items.length, plan: d?.plan.length, scan: d?.hasScan ? d.scan.length : null, hist: d?.hist.filter((h) => h.chk !== 'drop').length || null };
  return `<div class="sp-vt" role="tablist" style="--sp-vt-n:${FC_VIEWS.length}">${FC_VIEWS.map(([k, l]) => `<button type="button" role="tab" data-fc-view="${k}" class="${fcS.view === k ? 'on' : ''}" aria-selected="${fcS.view === k}"><span class="l">${l}</span><b class="v">${n[k] ?? '–'}</b></button>`).join('')}</div>`; // 보기 고르기 = 숫자 타일(space.css .sp-vt, 12/06)
}
// 다시 그린 뒤 포커스 되돌리기: 누르던 요소를 id, data-* 값(없으면 class)으로 새 화면에서 찾는다
const fcFKey = (root) => {
  const ae = document.activeElement; if (!ae || !root?.contains(ae) || ae === root) return '';
  if (ae.id) return `#${CSS.escape(ae.id)}`;
  const ds = [...ae.attributes].filter((a) => a.name.startsWith('data-')).map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join('');
  return ae.tagName.toLowerCase() + (ds || [...ae.classList].map((c) => `.${CSS.escape(c)}`).join(''));
};
const fcFBack = (root, k) => { const ae = document.activeElement; if (!k || !root || (ae && ae !== document.body && ae.isConnected)) return; root.querySelector(k)?.focus({ preventScroll: true }); };
// 고치기 칸: 처음 값과 달라졌는지
const fcEditDirty = () => !!fcS.edit && [...(fcS.host?.querySelectorAll('.fc-editing [data-fc-fx]') || [])].some((i) => i.value !== i.defaultValue);
function fcDraw(full) {
  const h = fcS.host; if (!h || !h.isConnected) return;
  const fk = fcFKey(h);
  const keep = fcS.edit ? [...h.querySelectorAll('.fc-editing [data-fc-fx]')].map((i) => [i.dataset.fcFx, i.value]) : []; // 고치는 중에 다른 곳을 눌러 다시 그려도 쓰던 값 유지
  if (full) { h.querySelector('#fc-filter').innerHTML = fcFilterHtml(); h.querySelector('#fc-view').innerHTML = fcViewHtml(); }
  h.querySelector('#fc-sum').innerHTML = fcSummary();
  h.querySelector('#fc-body').innerHTML = fcBody();
  if (keep.length) keep.forEach(([k, v]) => { const i = h.querySelector(`.fc-editing [data-fc-fx="${k}"]`); if (i) i.value = v; });
  fcFBack(h, fk);
  fcSave();
}
function fcBind(root) {
  root.addEventListener('click', (ev) => {
    const t = ev.target;
    const vb = t.closest('[data-fc-view]');
    if (vb) { if (fcS.view !== vb.dataset.fcView) { fcS.view = vb.dataset.fcView; fcDraw(true); } return; }
    const hb = t.closest('[data-fc-hist]');
    if (hb) { // 공고 목록 → 그 사업의 지난 선정 이력
      const x = fcS.data?.items.find((y) => y.id === hb.dataset.fcHist); if (!x) return;
      Object.assign(fcS, { view: 'hist', biz: x.biz, bizName: x.name.replace(/\s*\d+\s*(호|차년도|차|기)$/, ''), hq: '', horg: '', hroute: '', hkind: '', hsp: '' });
      fcDraw(true); root.scrollIntoView({ block: 'start' }); return;
    }
    const fb = t.closest('[data-fc-st], [data-fc-pef], [data-fc-cogp], [data-fc-path], [data-fc-hroute], [data-fc-hkind], [data-fc-hsp], [data-fc-hchk], [data-fc-biz]');
    if (fb) {
      const k = ['st', 'pef', 'cogp', 'path', 'hroute', 'hkind', 'hsp', 'hchk', 'biz'].find((y) => `fc${y[0].toUpperCase()}${y.slice(1)}` in fb.dataset);
      fcS[k] = fb.dataset[`fc${k[0].toUpperCase()}${k.slice(1)}`];
      root.querySelectorAll(`[data-fc-${k}]`).forEach((b) => { b.classList.toggle('on', b === fb); b.setAttribute('aria-pressed', b === fb); });
      fcDraw(k === 'biz'); return;
    }
    const pq = t.closest('[data-fc-hq]');
    if (pq) { fcS.hq = pq.dataset.fcHq; fcS.biz = ''; fcDraw(true); fcS.host?.querySelector('#fc-root')?.scrollIntoView({ block: 'start' }); return; } // 상위 운용기관 이름 → 그 이름이 GP·상위 운용기관으로 나온 이력 모두
    const hb2 = t.closest('[data-fc-hb]');
    if (hb2) { const k = hb2.dataset.fcHb; if (fcHOpen(k)) { fcS.hopen.delete(k); fcS.hclose.add(k); } else { fcS.hopen.add(k); fcS.hclose.delete(k); } fcDraw(); return; }
    const ha = t.closest('[data-fc-hall]');
    if (ha) { const ks = fcS.hkeys || []; if (ha.dataset.fcHall === 'open') ks.forEach((k) => { fcS.hopen.add(k); fcS.hclose.delete(k); }); else ks.forEach((k) => { fcS.hopen.delete(k); fcS.hclose.add(k); }); fcDraw(); return; }
    const mk = t.closest('[data-fc-ok], [data-fc-drop], [data-fc-undo], [data-fc-edit], [data-fc-save], [data-fc-cancel]');
    if (mk) { fcMarkClick(mk); return; }
    if (t.closest('#fc-ref')) { fcLoad(true).then(() => fcDraw(true)).catch((e) => toast(e.message)); return; }
    if (t.closest('a, input, select, .ipo-detail, .rd-static')) return;
    const row = t.closest('.ipo-row[data-id]'), x = row && fcS.data?.items.find((y) => y.id === row.dataset.id);
    if (!x) return;
    if (fcS.open.has(x.id)) fcS.open.delete(x.id); else fcS.open.add(x.id);
    const fk = fcFKey(row);
    row.outerHTML = fcRow(x);
    if (fk) fcFBack([...root.querySelectorAll('.ipo-row[data-id]')].find((r) => r.dataset.id === x.id), fk);
  });
  let qt = 0; const qGo = () => { clearTimeout(qt); qt = setTimeout(() => fcDraw(), 150); }; // 검색: 150ms 모아서, 한글 조합 중엔 compositionend 때
  root.addEventListener('input', (ev) => {
    if (ev.target.id === 'fc-q') { fcS.q = ev.target.value; if (!ev.isComposing) qGo(); }
    if (ev.target.id === 'fc-hq') { fcS.hq = ev.target.value; if (!ev.isComposing) qGo(); }
  });
  root.addEventListener('compositionend', (ev) => { if (ev.target.id === 'fc-q' || ev.target.id === 'fc-hq') qGo(); });
  root.addEventListener('input', (ev) => { if (ev.target.matches?.('[data-fc-fx][aria-invalid]')) fcFxErr(ev.target, false); });
  root.addEventListener('change', (ev) => {
    if (ev.target.id === 'fc-horg') { fcS.horg = ev.target.value; fcDraw(); }
    if (ev.target.id === 'fc-hord') { fcS.hord = ev.target.value === 'org' ? 'org' : 'date'; fcDraw(); }
  });
}

async function fcMarkClick(b) {
  const ds = b.dataset;
  if ('fcCancel' in ds) { if (fcEditDirty() && !confirm('고친 내용을 버릴까요?')) return; fcS.edit = ''; fcDraw(); return; }
  if (ds.fcEdit) { if (fcS.edit && fcS.edit !== ds.fcEdit && fcEditDirty() && !confirm('고친 내용을 버릴까요?')) return; fcS.edit = ds.fcEdit; fcDraw(); const r = fcS.host?.querySelector('.fc-editing input'); if (r) r.focus(); return; }
  let id, patch;
  if (ds.fcOk) { id = ds.fcOk; patch = { st: '확인' }; }
  else if (ds.fcDrop) { id = ds.fcDrop; patch = { st: '제외' }; }
  else if (ds.fcUndo) { id = ds.fcUndo; patch = null; }
  else if (ds.fcSave) {
    id = ds.fcSave;
    const row = b.closest('.fc-editing'), h = fcS.data?.histRaw.find((x) => x.id === id); if (!row || !h) return;
    const fix = {}, bad = [];
    row.querySelectorAll('[data-fc-fx]').forEach((inp) => {
      const k = inp.dataset.fcFx, v = inp.value.trim(), money = k === 'amt' || k === 'size';
      const val = money ? fcParseEok(v) : v;
      fcFxErr(inp, money && Number.isNaN(val));
      if (money && Number.isNaN(val)) { bad.push(inp); return; }
      if (val !== h[k] && !(val === '' && h[k] == null)) fix[k] = val;
    });
    if (bad.length) { bad[0].focus(); return; }
    if (!fix.gp && 'gp' in fix) { toast('선정 GP를 넣어 주세요'); return; }
    patch = { st: '확인', fix };
  }
  if (!id) return;
  b.disabled = true;
  try { await fcMark(id, patch); fcS.edit = ''; fcDraw(true); } catch (e) { b.disabled = false; toast(e.message || '저장하지 못했습니다'); }
}

// 고치기 칸에 쓰던 값이 있으면 메뉴 이동, 새로 고침 전에 묻는다
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href^="#"], [data-dt]'); if (!a || !fcS.host?.isConnected || !fcEditDirty()) return;
  const to = a.getAttribute('href') || a.dataset.dt; if (!to || to === location.hash) return;
  if (confirm('고친 내용을 버리고 이동할까요?')) { fcS.edit = ''; return; }
  e.preventDefault(); e.stopImmediatePropagation();
}, true);
window.addEventListener('beforeunload', (e) => { if (fcS.host?.isConnected && fcEditDirty()) { e.preventDefault(); e.returnValue = ''; } });

async function renderFund(host) {
  fcS.host = host; fcS.err = '';
  host.innerHTML = `<div class="ipo-page rd-page fc-page" id="fc-root">
    <div id="fc-view">${fcViewHtml()}</div>
    <div class="ipo-top"><div class="ipo-sumrow" id="fc-sum"></div>${infoBtn('deals/fund')}
      <button class="btn ghost" type="button" id="fc-ref">${ico('refresh', 'sm')}새로고침</button></div>
    <section class="card ipo-card"><div id="fc-filter">${fcFilterHtml()}</div><div class="ipo-body" id="fc-body"><div class="empty">불러오는 중…</div></div></section></div>`;
  fcBind(host.querySelector('#fc-root'));
  try { await fcLoad(); } catch (e) { fcS.err = e.message; }
  if (fcS.host === host && host.isConnected) fcDraw(true);
}

TAB_INFO['deals/fund'] = {
  title: '출자사업',
  asof: '트래커 04. 펀드 결성\\우주항공 출자사업 트래커 엑셀, 근거 같은 폴더 우주항공 펀드 출자 리서치 노트. 새 공고는 한국벤처투자, 한국성장금융, 산업은행, 국민성장펀드, 금융위, 우주항공청, 방위사업청, 과기정통부 게시판',
  rows: [
    ['무엇인가', [
      '우주항공과 방산 쪽 펀드 출자사업(모태펀드, 국민성장펀드, 성장금융, 방사청, 과기정통부, 지역 모펀드, 공제회)을 한 목록으로 모은 것입니다.',
      'PEF와 Co-GP는 공고의 지원 자격 문장에서 뽑았습니다. 벤처투자조합만 받는 사업은 기관전용 PEF GP인 우리가 GP로 들어갈 수 없어 불가로 나옵니다.',
      '접수 시기 옆 추정은 지난해 일정으로 짐작한 값입니다.',
    ]],
    ['어떻게 보나', [
      '공고 목록은 다가오는 접수순(예정, 수시, 확인 불가, 완료 순)입니다. 우리 경로가 직접, Co-GP, 프로젝트, 매칭, 공동투자인 사업은 우리 길 있음으로 거를 수 있습니다.',
      '2027 일정은 출자기관별 예상 시기와 올해 실제 시기, 새 공고는 원천 게시판에서 받은 최근 90일 공고(선정 결과 제외)입니다.',
      '선정 이력은 어느 출자기관의 어느 사업을 어느 GP가 가져갔는지 출자사업 회차별로 묶은 것입니다. 회차마다 접혀 있고, 누르면 선정된 GP가 펼쳐집니다. 모펀드를 거친 사업은 상위 운용기관 아래에 자펀드 GP가 들여써져 있습니다.',
      'GP 이름으로 찾거나 공고 목록에서 선정 이력을 눌러 들어오면 걸린 회차가 펼쳐진 채로 보입니다. 확인 상태를 확인 전으로 골랐을 때도 같습니다.',
    ]],
  ],
};
