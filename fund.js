/* UNIVERSE WORKS — 투자업무 › 펀드·출자 › 출자사업(#deals/fund, 12/06 딜소싱에서 스페이스테크로, 12/29 사이드바 펀드·출자로 옮김) (2026-11-25 사용자 요청: 우주항공 펀드 출자 공고 트래커를 '타깃' 오른쪽 탭으로)
   자료: data/fund_calls.json(04. 펀드 결성\_자동화\fund_calls.py가 트래커 엑셀을 바꿔 올림, 수동 실행. --scan이면 fund_scan.py 원천 8곳 최근 공고도 실음).
   근거는 04. 펀드 결성\우주항공 펀드 출자 리서치 노트.md. 이 화면은 읽기만.
   화면 둘(2027-01-01 사용자 "언제 나온 공고인지가 안 보임, 깔끔하지 않음, 스페이스 쪽은 별도 카테고리 하나 줘서 분석도"): 출자사업(#deals/fund, scr fund) = 원천 게시판의 최근 1년 공고 전부, 우주·방산(#deals/fspace, scr sp) = 위 분석(data/fund_space.json을 indrep.js로) + 아래 트래커 공고.
   상태(fcS)는 하나를 화면마다 바꿔 끼운다(fcScr, 저장 키 fund와 fund_sp).
   보기: 공고 | 새 공고(원천 게시판에서 받은 최근 공고, 선정 결과 제외) | 2027 일정 | 선정 이력 | Co-GP(제안 대상과 첫 블라인드 사례). 선정 이력은(11/25 사용자 "어떤 출자기관의 어떤 사업을 어떤 곳이 가져갔고, LP한테 나눠줬다면 어느 GP가 했는지").
   선정 이력: 자료 hist(한 줄에 선정 1건, 엑셀 '우주항공 출자사업 선정 이력 (날짜).xlsx'). 출자기관 › 사업 › 회차로 묶어 회차마다 접고(머리줄을 누르면 펼침), 모펀드 경유 건은 상위 운용기관 줄 아래 자펀드 GP를 들여씀.
   반자동(11/25 사용자 "반자동으로 ㄱㄱ"): fund_sel.py가 선정 결과 공고 첨부 표에서 뽑은 줄은 auto(확인 전). 화면에서 확인, 고쳐서 확정, 제외를 누르면
   data/fund_hist_marks.json(세 분 편집 공유, [{id, st: '확인'|'제외', fix: {gp, cogp, field, amt, size, kind}, by, at}])에 id별로 남기고, 읽을 때 원래 줄에 얹는다(fcApplyMarks).
   표가 깨져 못 읽은 공고(histManual)는 원문 링크와 '수동 입력 필요'로만 보여 준다.
   검색은 GP·Co-GP·상위 운용기관 이름까지 보므로 GP 이름을 넣으면 그 GP가 가져간 사업이 다 남는다. 공고 목록에서 '선정 이력'을 누르면 그 사업(이름 키 fcBizKey)만 걸러 보여 준다.
   PEF 가능, Co-GP 가능은 엑셀 '지원 자격' 문장에서 뽑은 값(fund_calls.py pef_of·cogp_of). 필터 줄은 공용 틀(filt.js)이 꾸민다.
   ipo.css(목록·펼친 행)·radar.css(.rd-page·.rd-grp·.rd-clamp)·pe.css(.pe-grp·.pe-gn) 클래스를 쓰고 새것만 fund.css. */

const FC_FILE = 'data/fund_calls.json';
const FC_TTL = 5 * 60000;
const FC_SP_FILE = 'data/fund_space.json'; // 우주·방산 출자사업 분석(04. 펀드 결성\_자동화\fund_space.py). 없으면 분석 칸만 숨김
const FC_VIEWS = { fund: [['list', '공고'], ['scan', '새 공고'], ['plan', '2027 일정'], ['hist', '선정 이력'], ['cogp', 'Co-GP']], sp: [['list', '공고'], ['plan', '2027 일정'], ['hist', '선정 이력']] };
const FC_ORD = { fund: [['due', '접수 마감순'], ['new', '최신 공고순']], sp: [['due', '접수 시기순'], ['new', '최신 공고순']] }; // 이름이 '순'으로 끝나야 폰 필터 단추 숫자에 안 셈
const FC_HROUTE = [['', '전체'], ['직접', '직접 위탁'], ['모펀드', '모펀드 경유'], ['매칭', '매칭'], ['프로젝트', '프로젝트']];
const FC_HORD = [['date', '최신 발표순'], ['org', '출자기관순']]; // 이름이 '순'으로 끝나야 폰 필터 단추 숫자에 안 셈(app.js mfApply)
const FC_ST = [['', '전체'], ['예정', '예정'], ['수시', '수시'], ['완료', '완료'], ['확인 불가', '확인 불가'], ['해당 없음', '해당 없음']];
const FC_YN = [['', '전체'], ['가능', '가능'], ['불가', '불가'], ['확인 필요', '확인 필요']];
const FC_PATH = [['', '전체'], ['go', '우리 길 있음'], ['watch', '관찰'], ['none', '참고·해당 없음']];
const FC_GO = /직접|Co-GP|프로젝트|매칭|공동투자/;
const FC_KEYS = ['view', 'q', 'st', 'pef', 'cogp', 'path', 'hq', 'horg', 'hroute', 'hkind', 'hsp', 'hchk', 'hord', 'biz', 'bizName', 'hgrp', 'hstg', 'cst', 'grp', 'ord'];
/* 공고 자료 둘: 우주·방산 화면 = 트래커 엑셀(items, 공고일은 수집기 fund_post.py), 출자사업 화면 = 원천 게시판의 최근 1년 출자 공고 전부(calls, fund_elig.py가 공고문 자격 문장으로 PEF, Co-GP 판정) */
// 전체 공고 묶음(12/29 사용자 '추천대로', VCroute 펀드 카드처럼): 분야별 = 공고 안 분야(리그)마다 한 줄(calls[].parts, fund_terms.py), 공고별 = 공고 한 건이 한 줄
const FC_GRP = [['part', '분야별'], ['call', '공고별']];
const FC_CST = [['', '전체'], ['open', '접수 중'], ['closed', '마감'], ['na', '마감일 확인 불가']];
const FC_YN_CO = [['', '전체'], ['nox', '불가 제외'], ['가능', '가능'], ['불가', '불가'], ['확인 필요', '확인 필요']];
const FC_COGP_DEF = 'nox'; // 공고 목록 Co-GP 기본 거르기 = 가능과 확인 필요(불가 제외). 되돌리려면 '' (전체)
const FC_FV = 4; // 저장된 거르기 판. 저장 판이 다르면 Co-GP 거르기를 기본값으로 다시 맞춤(12/17 2로), 4부터는 Co-GP 카드 둘을 따로 보기로 옮겨 펼쳐 둠(2027-01-01)
const fcCoHit = (v, f) => !f || (f === 'nox' ? v !== '불가' : v === f);
// 선정 이력 묶음(12/08 사용자 "조금 더 디테일하게"): 회차(기본) | 사업 | 연도 | 운용사(선정 횟수, 최근 선정 시기)
const FC_HGRP = [['', '회차별'], ['biz', '사업별'], ['year', '연도별'], ['gp', '운용사별']];
const FC_HGRP_L = { '': '회차', biz: '사업', year: '연도', gp: '운용사' };
const FC_MARKS = 'fund_hist_marks';
const FC_HCHK = [['', '전체'], ['wait', '확인 전'], ['ok', '확인됨'], ['drop', '제외']];
const FC_FIX = [['gp', '선정 GP'], ['cogp', 'Co-GP'], ['field', '분야·리그'], ['amt', '출자 약정(억)'], ['size', '결성 목표(억)'], ['kind', '운용사 유형']];

// 화면마다 따로 기억하는 상태의 처음 값. 우주·방산은 선정 이력을 우주·방산 주목적만, Co-GP는 거르지 않음
const fcDef = (scr) => ({ view: 'list', q: '', st: '', pef: '', cogp: scr === 'sp' ? '' : FC_COGP_DEF, path: '', cst: '', grp: 'part', ord: 'due', hq: '', horg: '', hroute: '', hkind: '', hsp: scr === 'sp' ? 'main' : '', hchk: '', hord: 'date', hgrp: '', hstg: '', biz: '', bizName: '' });
const fcKey = (scr) => (scr === 'sp' ? 'fund_sp' : 'fund');
const fcS = { scr: '', cases: null, sp: null, csFold: viewGet('fund_csfold', false) === true, csOpen: new Set(), csx: new Set(viewGet('fund_csx', [])), marks: { items: [], version: null }, edit: '', data: null, at: 0, loading: null, host: null, open: new Set(), hopen: new Set(viewGet('fund_hopen', [])), hclose: new Set(), hsig: '', err: '', cgMore: false, cgFold: viewGet('fund_cgfold', false) === true };
// 화면 바꿔 끼우기: 출자사업(fund) 또는 우주·방산(sp)의 저장된 상태를 fcS에 얹는다. renderFund와 app.js dealDeepGo가 부름
function fcScr(scr) {
  if (fcS.scr === scr) return;
  const v = viewGet(fcKey(scr), null) || {}, d = fcDef(scr), s = Object.assign(fcS, d, { scr, edit: '' });
  FC_KEYS.forEach((k) => { if (typeof v[k] === 'string') s[k] = v[k]; });
  const ok = (k, l) => { if (!l.some(([x]) => x === s[k])) s[k] = d[k]; };
  ok('view', FC_VIEWS[scr]); ok('hgrp', FC_HGRP); ok('grp', FC_GRP); ok('ord', FC_ORD[scr]);
  if (v.fv !== FC_FV) { s.cogp = d.cogp; if (scr === 'fund') { s.csFold = false; s.cgFold = false; } }
}
const fcSave = () => { viewSet(fcKey(fcS.scr), { ...Object.fromEntries(FC_KEYS.map((k) => [k, fcS[k]])), fv: FC_FV }); viewSet('fund_hopen', fcS.hopen); viewSet('fund_cgfold', fcS.cgFold); viewSet('fund_csfold', fcS.csFold); viewSet('fund_csx', fcS.csx); };

/* ---------- 엑셀 내려받기(출자사업과 우주 펀드 sfund.js 공용, 12/08) ----------
   서버에서 만든 파일(M&A 거래 ma.xlsx)이 아니라 브라우저에서 SheetJS(vendor/xlsx.full.min.js, cash.js csLoadXlsx)로 바로 만든다. 화면 자료와 확인 표시가 그대로 들어감.
   sheets = [{name, cols: [{h: 머리글, w: 너비(글자 수), t}], rows: [[값...]]}]. t: s 글자, n 숫자, d 날짜, u 링크({text, url})
   d: 'YYYY-MM-DD'는 날짜, 'YYYY-MM'은 그달 1일에 yyyy-mm 표시, 'YYYY'는 숫자, 그 밖은 글자 그대로. 머리글 줄에 자동 필터.
   SheetJS 무료판은 틀 고정을 쓰지 못해 만든 zip의 시트 xml에 첫 줄 고정(pane)을 넣어 다시 묶는다 */
const xoSerial = (y, m, d) => Date.UTC(y, m - 1, d) / 864e5 + 25569;
function xoCell(v, t) {
  if (v == null || v === '') return null;
  if (t === 'n') return typeof v === 'number' && Number.isFinite(v) ? { t: 'n', v, z: Number.isInteger(v) ? '#,##0' : '#,##0.0#' } : { t: 's', v: String(v) };
  if (t === 'd') {
    const s = String(v).trim(); let m;
    if ((m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s))) return { t: 'n', v: xoSerial(+m[1], +m[2], +m[3]), z: 'yyyy-mm-dd' };
    if ((m = /^(\d{4})-(\d{2})$/.exec(s))) return { t: 'n', v: xoSerial(+m[1], +m[2], 1), z: 'yyyy-mm' };
    if (/^\d{4}$/.test(s)) return { t: 'n', v: +s, z: '0' };
    return { t: 's', v: s };
  }
  if (t === 'u') {
    const o = typeof v === 'object' ? v : { url: v }, url = /^https?:\/\/\S+$/i.test(o.url || '') ? o.url : '', text = String(o.text || url || '').slice(0, 32000);
    if (!text) return null;
    return url ? { t: 's', v: text, l: { Target: url } } : { t: 's', v: text };
  }
  return { t: 's', v: String(v).slice(0, 32000) };
}
async function xoSave(file, sheets) {
  if (typeof csLoadXlsx === 'function') await csLoadXlsx();
  if (!window.XLSX) throw new Error('엑셀 도구를 불러오지 못했습니다');
  const U = XLSX.utils, wb = U.book_new();
  sheets.forEach((s) => {
    const ws = {}, last = s.cols.length - 1;
    s.cols.forEach((c, j) => { ws[U.encode_cell({ r: 0, c: j })] = { t: 's', v: c.h }; });
    s.rows.forEach((row, i) => s.cols.forEach((c, j) => { const cell = xoCell(row[j], c.t); if (cell) ws[U.encode_cell({ r: i + 1, c: j })] = cell; }));
    ws['!ref'] = U.encode_range({ s: { r: 0, c: 0 }, e: { r: s.rows.length, c: last } });
    ws['!cols'] = s.cols.map((c) => ({ wch: c.w || 12 }));
    if (s.rows.length) ws['!autofilter'] = { ref: ws['!ref'] };
    U.book_append_sheet(wb, ws, s.name.slice(0, 31));
  });
  const z = XLSX.CFB.read(new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' })), { type: 'array' });
  z.FullPaths.forEach((p, i) => {
    if (!/\/xl\/worksheets\/sheet\d+\.xml$/.test(p)) return;
    const e = z.FileIndex[i], x = new TextDecoder().decode(new Uint8Array(e.content));
    e.content = new TextEncoder().encode(x.replace('<sheetView workbookViewId="0"/>', '<sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView>'));
    e.size = e.content.length;
  });
  const out = XLSX.CFB.write(z, { fileType: 'zip', type: 'array', compression: true });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([new Uint8Array(out)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const d = new Date();
  a.download = `[유니버스인베스트먼트] ${file}_${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}.xlsx`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
// 단추: 누르는 동안 막고 실패는 토스트(ma.js maDownload와 같은 흐름)
async function xoRun(btn, fn) {
  if (btn.disabled) return;
  btn.disabled = true;
  try { await fn(); } catch (e) { toast(e.message || '엑셀을 만들지 못했습니다'); } finally { btn.disabled = false; }
}
// 출처 여러 개를 '출처 1', '출처 2' 칸으로(칸마다 링크 하나). n = 가장 많은 행 기준, 6칸까지
const xoSrcCols = (n) => Array.from({ length: Math.min(n, 6) }, (_, i) => ({ h: `출처 ${i + 1}`, w: 28, t: 'u' }));
const xoSrcVals = (l, n) => Array.from({ length: Math.min(n, 6) }, (_, i) => (l[i] ? { text: l[i].label || l[i].url, url: l[i].url } : ''));

/* ---------- 자료 ---------- */
const fcStr = (v) => (v == null || typeof v === 'object' ? '' : String(v).trim());
const fcHttp = (v) => { const s = fcStr(v); return /^https?:\/\/\S+$/i.test(s) ? s : ''; };
const fcArr = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const fcNum = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const fcTags = (v) => (Array.isArray(v) ? v.map(fcStr).filter(Boolean) : []);
/* 단계 결과(12/08): stage 접수 | 1차 통과 | 탈락 | 최종 선정, 탈락이면 dropAt 서류 | 본심 | ''(서류심사 공지가 없던 사업). 칩 글자는 '서류 탈락', '본심 탈락', '탈락' */
function fcStgLabel(h) { return h.stage === '탈락' ? (h.dropAt ? `${h.dropAt} 탈락` : '탈락') : h.stage; }
/* Co-GP 제안 대상(12/08, deal-sourcing 수집): cogp.drop = 최근 탈락 GP, cogp.newGp = 새로 선정된 신생 GP. cogpBrief.lines = AI 요약 몇 줄(없을 수 있음) */
function fcCgNorm(c) {
  if (!c || typeof c !== 'object') return null;
  const base = (x, ks) => ({ ...Object.fromEntries(ks.map((k) => [k, fcStr(x[k])])), url: fcHttp(x.url), sp: x.sp === true, tags: fcTags(x.tags), funds: fcNum(x.funds), fundSize: fcNum(x.fundSize) });
  const drop = fcArr(c.drop).map((x) => ({ ...base(x, ['gp', 'cogp', 'name', 'round', 'field', 'org', 'dropAt', 'fieldCnt', 'fieldCntTip', 'date', 'src']), partial: x.partial === true, tries2y: fcNum(x.tries2y), drops2y: fcNum(x.drops2y), wins2y: fcNum(x.wins2y) }));
  const newGp = fcArr(c.newGp).map((x) => base(x, ['gp', 'cogp', 'name', 'field', 'date', 'why']));
  [...drop, ...newGp].forEach((x) => { x.date = x.date.slice(0, 10); });
  return { at: fcStr(c.at), since: fcStr(c.since).slice(0, 10), drop: drop.filter((x) => x.gp), newGp: newGp.filter((x) => x.gp) };
}
// 사업 이름 키: 띄어쓰기·괄호·연도·회차(1호, 2차, 2기, 1차년도, 정시)를 뺀 것. 공고 목록 '뉴스페이스 펀드 4호'와 이력 '뉴스페이스 펀드'가 같은 사업
const fcBizKey = (n) => fcStr(n).replace(/\(.*?\)/g, '').replace(/20\d\d|\d+\s*(호|차년도|차|기)|정시|수시|펀드|[\s·,.-]/g, '').toLowerCase();
const fcBizHit = (a, b) => !!a && !!b && (a === b || (Math.min(a.length, b.length) >= 4 && (a.includes(b) || b.includes(a))));
// 분야마다 신청할 수 있는 조합 형태로 PEF를 다시 봄(공고 하나 안에서도 분야마다 다름). 형태가 안 적혔으면 공고 판정을 따름
const fcFormPef = (form, dflt) => { const t = form.replace(/(기관전용|PEF)[^,]{0,20}(불가|제외|불허)/gi, ''); return !form ? dflt : /기관전용|PEF|경영참여형|업무집행사원/i.test(t) ? '가능' : /사모|집합투자기구/.test(t) ? '확인 필요' : '불가'; };
function fcNorm(raw) {
  const items = fcArr(raw.items).map((x, i) => {
    const o = Object.fromEntries(['org', 'name', 'field', 'year', 'amt', 'size', 'gp', 'elig', 'next', 'st', 'key', 'doc', 'path', 'todo', 'pef', 'cogp'].map((k) => [k, fcStr(x[k])]));
    o.id = fcStr(x.id) || `fc${i}`; o.url = fcHttp(x.url); o.est = x.est === true;
    o.post = /^\d{4}-\d{2}(-\d{2})?$/.test(fcStr(x.post)) ? fcStr(x.post) : ''; o.postNote = fcStr(x.postNote); o.postUrl = fcHttp(x.postUrl); // 공고일(원문 게시일, 못 찾은 것은 빈칸)
    o.q = [o.org, o.name, o.field, o.gp, o.elig, o.path, o.todo].join(' ').toLowerCase();
    return o;
  });
  const plan = fcArr(raw.plan).map((x) => Object.fromEntries(['org', 'name', 'exp', 'prev', 'path'].map((k) => [k, fcStr(x[k])])));
  const scan = fcArr(raw.scan).map((x) => ({ src: fcStr(x.src), title: fcStr(x.title), date: fcStr(x.date).slice(0, 10), url: fcHttp(x.url), sector: fcStr(x.sector), cat: fcStr(x.cat) }));
  const num = fcNum;
  const hist = fcArr(raw.hist).map((x, i) => {
    const o = Object.fromEntries(['id', 'date', 'round', 'org', 'name', 'field', 'path', 'parent', 'gp', 'cogp', 'kind', 'title', 'file', 'note'].map((k) => [k, fcStr(x[k])]));
    o.date = o.date.slice(0, 10); o.amt = num(x.amt); o.size = num(x.size); o.sp = x.sp === true; o.spv = fcStr(x.spv) || (o.sp ? '관련' : ''); o.url = fcHttp(x.url); o.i = i;
    o.auto = x.auto === true; if (!o.id) o.id = `h${i}`;
    o.stage = fcStr(x.stage); o.dropAt = fcStr(x.dropAt); o.fieldCnt = fcStr(x.fieldCnt); o.fieldCntTip = fcStr(x.fieldCntTip); o.src = fcStr(x.src); o.partial = x.partial === true; // 단계 결과가 없으면 선정으로 봄
    o.stg = fcStgLabel(o); o.stageDates = Object.entries(x.stageDates && typeof x.stageDates === 'object' ? x.stageDates : {}).map(([k, v]) => [fcStr(k), fcStr(v).slice(0, 10)]).filter(([k, v]) => k && /^\d{4}-\d{2}-\d{2}$/.test(v));
    o.biz = fcBizKey(o.name); o.q = [o.gp, o.cogp, o.parent, o.org, o.name, o.field, o.stg].join(' ').toLowerCase();
    return o;
  });
  const scanSel = fcArr(raw.scanSel).map((x) => ({ src: fcStr(x.src), title: fcStr(x.title), date: fcStr(x.date).slice(0, 10), url: fcHttp(x.url), sector: fcStr(x.sector) }));
  items.forEach((x) => { x.biz = fcBizKey(x.name); x.hn = x.biz ? hist.filter((h) => fcBizHit(h.biz, x.biz)).length : 0; });
  const histManual = fcArr(raw.histManual).map((x) => ({ id: fcStr(x.id), date: fcStr(x.date).slice(0, 10), title: fcStr(x.title), src: fcStr(x.src), url: fcHttp(x.url), why: fcStr(x.why), files: fcArr(x.files).map((f) => ({ name: fcStr(f.name), url: fcHttp(f.url) })).filter((f) => f.url) }));
  const cgb = raw.cogpBrief && typeof raw.cogpBrief === 'object' ? raw.cogpBrief : {};
  const calls = fcArr(raw.calls).map((x, i) => {
    const o = Object.fromEntries(['id', 'src', 'org', 'title', 'date', 'due', 'fields', 'amt', 'elig', 'quote', 'pef', 'cogp'].map((k) => [k, fcStr(x[k])]));
    o.id = `c:${o.id || i}`; o.date = o.date.slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(o.due)) o.due = '';
    o.url = fcHttp(x.url); o.files = fcArr(x.files).map((f) => ({ name: fcStr(f.name), url: fcHttp(f.url) })).filter((f) => f.url); o.tags = fcTags(x.tags);
    o.q = [o.org, o.title, o.fields, o.elig, o.src, o.tags.join(' ')].join(' ').toLowerCase();
    o.img = x.img === true;
    o.parts = fcArr(x.parts).map((y, j) => {
      const t = Object.fromEntries(['name', 'amt', 'size', 'n', 'per', 'ratio', 'purpose', 'invest', 'life', 'form'].map((k) => [k, fcStr(y[k])]));
      t.id = `${o.id}#${j}`; t.c = o; t.pef = fcFormPef(t.form, o.pef); t.cogp = t.pef === '불가' && o.cogp === '가능' ? '확인 필요' : o.cogp;
      t.q = [o.q, t.name, t.purpose, t.form].join(' ').toLowerCase();
      return t;
    }).filter((t) => t.name);
    return o;
  }).filter((o) => o.title);
  return { calls, hasCalls: Array.isArray(raw.calls), callsAt: fcStr(raw.callsAt), cg: fcCgNorm(raw.cogp), cgBrief: { at: fcStr(cgb.at), lines: (Array.isArray(cgb.lines) ? cgb.lines : []).map(fcStr).filter(Boolean) }, histRaw: hist, histManual, histAuto: fcStr(raw.histAuto), generated: fcStr(raw.generated), source: fcStr(raw.source), scanAt: fcStr(raw.scanAt), scanErr: (Array.isArray(raw.scanErr) ? raw.scanErr : []).map(fcStr).filter(Boolean), items, plan, scan, hasScan: Array.isArray(raw.scan), hist, histSrc: fcStr(raw.histSrc), scanSel };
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
    o.q = [o.gp, o.cogp, o.parent, o.org, o.name, o.field, o.stg].join(' ').toLowerCase();
    return o;
  });
}
async function fcReadMarks() {
  try { const r = await STORE.readJSON(FC_MARKS); fcS.marks = { items: Array.isArray(r.items) ? r.items.filter((m) => m && typeof m === 'object') : [], version: r.version }; } catch (e) { if (e instanceof SyntaxError) throw new Error('선정 이력 확인 자료 형식이 올바르지 않습니다'); throw e; }
}
// 한 줄 저장: 최신본을 읽어 그 id만 바꿔 쓴다(다른 분이 그사이 고쳤으면 409 → 다시 읽고 다시 씀)
async function fcMark(id, patch) {
  const me = typeof myName === 'function' ? myName() : '';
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
      fcS.cases = await fcCaseRead();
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
  return (s.data?.items || []).filter((x) => (!q || x.q.includes(q)) && (!s.st || x.st === s.st) && (!s.pef || x.pef === s.pef) && fcCoHit(x.cogp, s.cogp) && (!s.path || fcPathOf(x) === s.path))
    .sort((a, b) => (s.ord === 'new' ? b.post.localeCompare(a.post) : 0) || (FC_RANK[a.st] ?? 9) - (FC_RANK[b.st] ?? 9) || (a.st === '완료' ? (b.key || '').localeCompare(a.key || '') : (a.key || '9999').localeCompare(b.key || '9999')) || a.org.localeCompare(b.org, 'ko'));
}

// 분야 전체 출자 공고: 상태는 오늘과 접수 마감일로(주 1회 수집 사이에도 바뀜). 접수 중(마감 빠른 순) → 마감일 확인 불가(최근 공고순) → 마감(최근 마감순)
const fcToday = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const fcCallSt = (c) => (!c.due ? 'na' : c.due >= fcToday() ? 'open' : 'closed');
const FC_CST_L = { open: '접수 중', closed: '마감', na: '마감일 확인 불가' };
const FC_CRANK = { open: 0, na: 1, closed: 2 };
// 접수 마감순(접수 중은 마감 빠른 순, 마감은 최근 마감순) 또는 최신 공고순
const fcCallCmp = (a, b) => { const x = fcCallSt(a), y = fcCallSt(b); return (fcS.ord === 'new' ? 0 : FC_CRANK[x] - FC_CRANK[y] || (x === 'open' ? a.due.localeCompare(b.due) : x === 'closed' ? b.due.localeCompare(a.due) : 0)) || b.date.localeCompare(a.date); };
function fcCallList() {
  const s = fcS, q = s.q.trim().toLowerCase();
  return (s.data?.calls || []).filter((c) => (!q || c.q.includes(q)) && (!s.cst || fcCallSt(c) === s.cst) && (!s.pef || c.pef === s.pef) && fcCoHit(c.cogp, s.cogp)).sort(fcCallCmp);
}

// 분야별 줄: 조건을 못 읽은 공고는 공고 자체를 한 줄로 넣어 빠지지 않게 함
function fcPartList() {
  const s = fcS, q = s.q.trim().toLowerCase();
  return (s.data?.calls || []).flatMap((c) => (c.parts.length ? c.parts : [{ id: `${c.id}#x`, c, name: c.fields || c.title, amt: c.amt, size: '', n: '', per: '', ratio: '', purpose: '', invest: '', life: '', form: '', pef: c.pef, cogp: c.cogp, q: c.q }]))
    .filter((t) => (!q || t.q.includes(q)) && (!s.cst || fcCallSt(t.c) === s.cst) && (!s.pef || t.pef === s.pef) && fcCoHit(t.cogp, s.cogp))
    .sort((x, y) => fcCallCmp(x.c, y.c));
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
// 공고일 칸과 '새 공고' 표시(공고 뒤 14일), 접수 마감까지 남은 날
const fcDays = (d) => Math.round((parse(d) - parse(fcToday())) / 864e5);
const fcNew = (d) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return ''; const n = -fcDays(d); return n >= 0 && n <= 14 ? '<span class="rd-fs-tag fc-new">새 공고</span>' : ''; };
const fcDue = (c) => { if (!c.due) return FC_NA; const n = fcDays(c.due); return n < 0 ? `<span class="muted">${esc(yymd(c.due))}</span>` : `<span class="fc-due">${esc(yymd(c.due))}</span><span class="fc-dd">${n ? `D-${n}` : '오늘'}</span>`; };
// 공고 이름: 앞 【선정공고】와 뒤 '위탁운용사 선정계획 공고'처럼 모든 줄에 되풀이되는 말을 뺀 것(원래 이름은 툴팁과 펼친 칸). 재공고와 변경 공고는 괄호로 남김
function fcTtl(t) {
  const s = t.replace(/\u200b/g, '').replace(/[「」『』]/g, ' ').replace(/^\s*(【[^】]*】|\[[^\]]*\])\s*/, '').replace(/^[[(]재공고[\])]\s*(.*)$/, '$1 (재공고)')
    .replace(/\s*(?:출자사업\s*)?(?:위탁\s*)?(?:운용사\s*)?(\([^)]*\)\s*)?(?:수시모집|선정\s*계획|선정|계획)?\s*(변경|재)?\s*(?:공고|공모)(\s*\(재공고\))?\s*$/, (_, p, v, e) => `${p ? ` ${p.trim()}` : ''}${v ? ` (${v === '재' ? '재공고' : '변경'})` : ''}${e || ''}`).replace(/\s+/g, ' ').trim();
  return s.length >= 4 ? s : t;
}
const FC_HEAD = '<div class="ipo-head ipo-cols fc-sp-c"><div>사업</div><div>분야</div><div>공고일</div><div>접수 시기</div><div>출자액</div><div>PEF</div><div>Co-GP</div><div class="fc-h-chip">상태</div><div></div></div>';

function fcRow(x) {
  const open = fcS.open.has(x.id), w = fcWhen(x), off = x.st === '완료' || x.st === '해당 없음';
  return `<div class="ipo-row${open ? ' open' : ''}${off ? ' fc-off' : ''}" data-id="${esc(x.id)}">
    <div class="ipo-line ipo-cols fc-sp-c">
      <div class="ipo-c-name"><button type="button" class="ipo-ttl" aria-expanded="${open}">${esc(x.name)}</button><div class="ipo-sub fc-org">${esc(x.org)}${fcNew(x.post)}</div>${x.st === '완료' && x.gp ? `<div class="ipo-sub fc-gp" title="${esc(x.gp)}">선정 ${esc(x.gp)}</div>` : ''}
        <div class="rd-pair">${x.post ? `<span>공고 ${esc(fcYmd(x.post))}</span>` : ''}${w ? `<span>접수 ${esc(w)}</span>` : ''}<span>PEF ${fcYn(x.pef)}</span><span>Co-GP ${fcYn(x.cogp)}</span><span>${fcStChip(x)}</span></div></div>
      <div class="rd-mh">${fcCell(x.field)}</div>
      <div class="rd-mh">${x.post ? `<span${x.postNote ? ` title="${esc(x.postNote)}"` : ''}>${esc(fcYmd(x.post))}</span>` : FC_NA}</div>
      <div class="rd-mh">${w ? esc(w) : FC_NA}</div>
      <div class="rd-mh">${fcCell(x.amt)}</div>
      <div class="rd-mh">${fcYn(x.pef)}</div>
      <div class="rd-mh">${fcYn(x.cogp)}</div>
      <div class="rd-mh">${fcStChip(x)}</div>
      <div class="ipo-c-st">${fcChev()}</div>
    </div>${open ? fcDetail(x) : ''}</div>`;
}
function fcDetail(x) {
  const src = x.url ? `<a class="rd-link" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60))}</a>` : x.doc ? `04. 펀드 결성\\원문\\${esc(x.doc)}` : '';
  const a = `${fcKv('출자기관', esc(x.org))}${fcKv('분야', esc(x.field))}${fcKv('연도', esc(x.year))}${fcKv('출자액', esc(x.amt))}${fcKv('펀드 결성액', esc(x.size))}${fcKv('선정 GP', esc(x.gp))}`;
  const post = x.post ? `${x.postUrl ? fcLinkA(x.postUrl, fcYmd(x.post)) : esc(fcYmd(x.post))}${x.postNote ? ` <span class="muted">${esc(x.postNote)}</span>` : ''}` : '';
  const b = `${fcKv('공고일', post)}${fcKv('지원 자격', esc(x.elig))}${fcKv('PEF', fcYn(x.pef))}${fcKv('Co-GP', fcYn(x.cogp))}${fcKv('다음 공고', esc(x.next))}${fcKv('우리 경로', esc(x.path))}${fcKv('준비할 것', esc(x.todo))}${fcKv('원문', src)}`;
  const box = (t, body) => (body ? `<section class="ipo-box"><div class="ipo-box-h">${t}</div><div class="ipo-box-b">${body}</div></section>` : '');
  const hl = x.hn ? `<div class="ipo-links"><button type="button" class="btn sm rd-fs" data-fc-hist="${esc(x.id)}">지난 선정 이력 ${x.hn}건 보기</button></div>` : '';
  return `<div class="ipo-detail">${hl}<div class="ipo-pane"><div class="ipo-two-col"><div class="ipo-stack">${box('사업', a)}</div><div class="ipo-stack">${box('자격과 일정', b)}</div></div></div></div>`;
}

// 공고별 표: 공고(아래 출자기관) | 분야 | 공고일 | 접수 마감 | 출자 규모 | PEF | Co-GP
const FC_CHEAD = '<div class="ipo-head ipo-cols fc-call-c"><div>공고</div><div>분야</div><div>공고일</div><div>접수 마감</div><div>출자 규모</div><div>PEF</div><div>Co-GP</div><div></div></div>';
const fcCallChip = (c) => { const st = fcCallSt(c); return `<span class="pe-ds${st === 'open' ? ' on' : ''}">${st === 'na' ? '확인 불가' : FC_CST_L[st]}</span>`; };
const fcLinkA = (u, t) => `<a class="rd-link" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`;
const fcTagHtml = (c) => c.tags.map((t) => `<span class="rd-fs-tag rd-sp">${esc(t)}</span>`).join('');
const fcPairDue = (c) => `<span>공고 ${esc(yymd(c.date))}</span><span>${c.due ? `마감 ${fcDue(c)}` : '마감일 확인 불가'}</span>`;
// 공고 한 줄. 분야별 보기에서는 나무꼴의 위 줄로 쓰고(분야가 하나면 그 분야 값까지 한 줄에), 분야가 여럿이면 결성 목표, PEF, Co-GP는 아래 분야 줄에만
function fcCallRow(c) {
  const open = fcS.open.has(c.id), part = fcS.grp === 'part', one = part && c.parts.length < 2, t = c.parts[0], many = part && !one;
  const amt = c.amt || (one && t ? fcPartAmt(t) : ''), pef = one && t ? t.pef : c.pef, co = one && t ? t.cogp : c.cogp, off = fcCallSt(c) === 'closed';
  const sub = [c.org, one && t && !fcTtl(c.title).includes(t.name) ? t.name : ''].filter(Boolean).join(', ');
  return `<div class="ipo-row${open ? ' open' : ''}${off ? ' fc-off' : ''}${many ? ' fc-tree' : ''}" data-cid="${esc(c.id)}">
    <div class="ipo-line ipo-cols ${part ? 'fc-part-c' : 'fc-call-c'}">
      <div class="ipo-c-name"><button type="button" class="ipo-ttl" aria-expanded="${open}" title="${esc(c.title)}">${esc(fcTtl(c.title))}</button><div class="ipo-sub fc-org">${esc(sub)}${fcNew(c.date)}${fcTagHtml(c)}</div>
        <div class="rd-pair">${fcPairDue(c)}${amt ? `<span>출자 ${esc(amt)}</span>` : ''}${many ? '' : `<span>PEF ${fcYn(pef)}</span><span>Co-GP ${fcYn(co)}</span>`}</div></div>
      ${part ? '' : `<div class="rd-mh">${fcCell(c.fields)}</div>`}
      <div class="rd-mh">${esc(yymd(c.date))}</div>
      <div class="rd-mh">${fcDue(c)}</div>
      <div class="rd-mh">${fcCell(amt)}</div>
      ${part ? `<div class="rd-mh">${many ? '' : fcCell(t?.size)}</div>` : ''}
      <div class="rd-mh">${many ? '' : fcYn(pef)}</div>
      <div class="rd-mh">${many ? '' : fcYn(co)}</div>
      <div class="ipo-c-st">${fcChev()}</div>
    </div>${open ? fcCallDetail(c) : ''}</div>`;
}
function fcCallDetail(c) {
  const box = (t, body) => (body ? `<section class="ipo-box"><div class="ipo-box-h">${t}</div><div class="ipo-box-b">${body}</div></section>` : '');
  const files = c.files.map((f) => fcLinkA(f.url, f.name || '첨부')).join('<br>');
  const a = `${fcKv('공고', esc(c.title))}${fcKv('출자기관', esc(c.org))}${fcKv('공고일', esc(yymd(c.date)))}${fcKv('분야', esc(c.fields))}${fcKv('출자 규모', esc(c.amt))}${fcKv('원천', esc(c.src))}${fcKv('원문', c.url ? fcLinkA(c.url, c.url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60)) : '')}${fcKv('첨부', files)}`;
  const b = `${fcKv('지원 자격', esc(c.elig))}${fcKv('공고문', c.quote ? `<span class="fc-quote">${esc(c.quote)}</span>` : '')}${fcKv('PEF', fcYn(c.pef))}${fcKv('Co-GP', fcYn(c.cogp))}${fcKv('접수 마감', c.due ? esc(yymd(c.due)) : '')}`;
  return `<div class="ipo-detail"><div class="ipo-pane"><div class="ipo-two-col"><div class="ipo-stack">${box('공고', a)}</div><div class="ipo-stack">${box('자격과 일정', b)}${box('분야별 조건', c.parts.map((t) => fcKv(esc(t.name), esc([t.amt && `출자 ${t.amt}`, t.size && `결성 목표 ${t.size}`, t.purpose && `투자 대상 ${t.purpose}`, t.ratio && `주목적 ${t.ratio}`, t.invest && `투자기간 ${t.invest}`].filter(Boolean).join(', ')) || FC_NA)).join(''))}</div></div></div></div>`;
}
// 분야 합계가 없고 조합당 출자액만 적힌 공고는 '조합당 350억'으로
const fcPartAmt = (t) => { const m = t.amt ? null : /조합당 출자(?:액)?\s*((?:최대 |최소 )?[\d,.～]+억)/.exec(t.per); return t.amt || (m ? `조합당 ${m[1]}` : ''); };
const FC_PHEAD = '<div class="ipo-head ipo-cols fc-part-c"><div>공고와 분야</div><div>공고일</div><div>접수 마감</div><div>출자액</div><div>결성 목표</div><div>PEF</div><div>Co-GP</div><div></div></div>';
// 분야 줄(공고 줄 아래 들여 씀): 분야 이름과 주목적 투자 대상 한 줄. 비율, 투자기간, 조합 형태는 펼친 칸
function fcPartRow(t) {
  const open = fcS.open.has(t.id);
  return `<div class="ipo-row fc-leaf${open ? ' open' : ''}${fcCallSt(t.c) === 'closed' ? ' fc-off' : ''}" data-pid="${esc(t.id)}">
    <div class="ipo-line ipo-cols fc-part-c">
      <div class="ipo-c-name"><button type="button" class="ipo-ttl" aria-expanded="${open}">${esc(t.name)}</button>${t.purpose ? `<div class="ipo-sub fc-pt-t" title="${esc(t.purpose)}">${esc(t.purpose)}</div>` : ''}
        <div class="rd-pair">${fcPartAmt(t) ? `<span>출자 ${esc(fcPartAmt(t))}</span>` : ''}${t.size ? `<span>결성 ${esc(t.size)}</span>` : ''}<span>PEF ${fcYn(t.pef)}</span><span>Co-GP ${fcYn(t.cogp)}</span></div></div>
      <div class="rd-mh"></div><div class="rd-mh"></div>
      <div class="rd-mh">${fcCell(fcPartAmt(t))}</div>
      <div class="rd-mh">${fcCell(t.size)}</div>
      <div class="rd-mh">${fcYn(t.pef)}</div>
      <div class="rd-mh">${fcYn(t.cogp)}</div>
      <div class="ipo-c-st">${fcChev()}</div>
    </div>${open ? fcPartDetail(t) : ''}</div>`;
}
function fcPartDetail(t) {
  const c = t.c, box = (h, body) => (body ? `<section class="ipo-box"><div class="ipo-box-h">${h}</div><div class="ipo-box-b">${body}</div></section>` : '');
  const a = `${fcKv('주목적 대상', esc(t.purpose))}${fcKv('주목적 비율', esc(t.ratio))}${fcKv('출자액', esc(t.amt))}${fcKv('결성 목표', esc(t.size))}${fcKv('선정 수', t.n ? `${esc(t.n)}${/\d$/.test(t.n) ? '곳' : ''}` : '')}${fcKv('조합당', esc(t.per))}${fcKv('투자기간', esc(t.invest))}${fcKv('존속기간', esc(t.life))}${fcKv('조합 형태', esc(t.form))}`;
  const files = c.files.map((f) => fcLinkA(f.url, f.name || '첨부')).join('<br>');
  const b = `${fcKv('공고', c.url ? fcLinkA(c.url, c.title) : esc(c.title))}${fcKv('출자기관', esc(c.org))}${fcKv('공고일', esc(yymd(c.date)))}${fcKv('접수 마감', c.due ? `${esc(yymd(c.due))} ${fcCallChip(c)}` : '확인 불가')}${fcKv('총 출자액', esc(c.amt))}${fcKv('지원 자격', esc(c.elig))}${fcKv('Co-GP', fcYn(t.cogp))}${fcKv('첨부', files)}`;
  return `<div class="ipo-detail"><div class="ipo-pane"><div class="ipo-two-col${a ? '' : ' fc-one'}">${a ? `<div class="ipo-stack">${box('투자 조건', a)}</div>` : ''}<div class="ipo-stack">${box('공고와 자격', b)}</div></div></div></div>`;
}
// 접수 마감순이면 접수 중, 마감일 확인 불가, 마감으로 묶음 머리를 넣는다
function fcGrouped(calls, row) { // 30건씩(app.js moreList), 조건이 바뀌면 처음부터
  const sig = [fcS.scr, fcS.q.trim(), fcS.cst, fcS.pef, fcS.cogp, fcS.ord, row === fcCallRow].join('|');
  if (fcS.ord === 'new') return moreList('fc-call', calls, (c) => row(c), { n: 30, sig });
  const n = {}; calls.forEach((c) => { const k = fcCallSt(c); n[k] = (n[k] || 0) + 1; });
  let at = '';
  return moreList('fc-call', calls, (c) => { const k = fcCallSt(c), h = k === at ? '' : `<div class="rd-grp${k === 'open' ? ' fc-g-on' : ''}"><b>${FC_CST_L[k]}</b><span>${n[k]}건</span></div>`; at = k; return h + row(c); }, { n: 30, sig });
}
function fcPartBody() {
  const d = fcS.data;
  if (!d?.hasCalls) return '<div class="empty">출자 공고를 아직 받지 않았습니다.</div>';
  const m = new Map(); fcPartList().forEach((t) => { if (!m.has(t.c)) m.set(t.c, []); m.get(t.c).push(t); });
  return m.size ? FC_PHEAD + fcGrouped([...m.keys()], (c) => fcCallRow(c) + (c.parts.length > 1 ? m.get(c).map(fcPartRow).join('') : '')) : '<div class="empty">조건에 맞는 분야가 없습니다.</div>';
}
function fcCallBody() {
  const d = fcS.data;
  if (!d?.hasCalls) return '<div class="empty">출자 공고를 아직 받지 않았습니다.</div>';
  const l = fcCallList();
  return l.length ? FC_CHEAD + fcGrouped(l, fcCallRow) : '<div class="empty">조건에 맞는 공고가 없습니다.</div>';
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
  return `${err}<div class="ipo-head ipo-cols fc-scan"><div>공고일</div><div>제목</div><div>원천</div><div>관련 분야</div></div>${l.map((x) => `<div class="ipo-row rd-static"><div class="ipo-line ipo-cols fc-scan">
    <div>${x.date ? esc(yymd(x.date)) : FC_NA}</div>
    <div class="ipo-c-name">${x.url ? `<a class="rd-link" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a>` : esc(x.title)}${fcNew(x.date)}<div class="rd-pair">${x.date ? `<span>${esc(yymd(x.date))}</span>` : ''}<span>${esc(x.src)}</span>${x.cat ? `<span>${esc(x.cat)}</span>` : ''}${x.sector ? `<span class="fc-hit">${esc(x.sector)}</span>` : ''}</div></div>
    <div class="rd-mh">${fcCell([x.src, x.cat].filter(Boolean).join(', '))}</div><div class="rd-mh">${x.sector ? `<span class="fc-hit">${esc(x.sector)}</span>` : FC_NA}</div></div></div>`).join('')}`;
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
    && (!s.hkind || h.kind === s.hkind) && (!s.hsp || (s.hsp === 'main' ? fcSpMain(h) : h.sp)) && (!s.biz || fcBizHit(h.biz, s.biz)) && fcStgHit(h, s.hstg)
    && (s.hchk === 'drop' ? h.chk === 'drop' : h.chk !== 'drop' && (!s.hchk || (s.hchk === 'wait' ? h.chk === 'wait' : h.chk !== 'wait'))));
}
// 한 번의 선정(출자기관 · 사업 · 회차)을 한 덩어리로. 덩어리 안은 직접 건 먼저, 모펀드 경유는 상위 운용기관별로 묶음
function fcHistBlocks(list, ord = fcS.hord) {
  const m = new Map();
  list.forEach((h) => { const k = `${h.org}|${h.name}|${h.round}`; if (!m.has(k)) m.set(k, { k, org: h.org, name: h.name, round: h.round, date: '', rows: [] }); const b = m.get(k); b.rows.push(h); if (h.date > b.date) b.date = h.date; });
  const bs = [...m.values()];
  if (ord === 'org') bs.sort((a, b) => a.org.localeCompare(b.org, 'ko') || a.name.localeCompare(b.name, 'ko') || b.date.localeCompare(a.date));
  else bs.sort((a, b) => b.date.localeCompare(a.date) || a.org.localeCompare(b.org, 'ko'));
  return bs;
}
// 단계 결과가 붙으면 최종 선정(또는 단계 없음)만 선정으로 센다
const fcSel = (h) => !h.stage || /최종|^선정$/.test(h.stage);
// 단계 칩(최종이 아니면 회색), 툴팁은 단계별 발표일. 기사 일부 명단(partial)이면 칩 옆 '확인 전'
const fcStage = (h) => (h.stage ? `<span class="rd-fs-tag fc-stg${fcSel(h) ? '' : ' fc-stg-x'}"${h.stageDates.length ? ` title="${esc(h.stageDates.map(([k, v]) => `${k} ${yymd(v)}`).join(', '))}"` : ''}>${esc(h.stg)}</span>` : '') + (h.partial && !h.auto ? '<span class="rd-fs-tag fc-wait" title="기사 일부 명단">확인 전</span>' : ''); // 자동 줄은 아래 확인 단추 줄의 '확인 전'으로
// 단계 필터: 최종 선정(단계 없는 줄 포함), 탈락 전체(drop), 그 밖은 칩 글자 그대로
const FC_STG_ORD = ['최종 선정', '1차 통과', '접수', 'drop', '서류 탈락', '본심 탈락'];
const fcStgHit = (h, v) => !v || (v === 'drop' ? h.stage === '탈락' : v === '최종 선정' ? fcSel(h) : h.stg === v);
const fcStgOpts = (h) => FC_STG_ORD.filter((v) => h.some((x) => x.stage && (v === '최종 선정' ? fcSel(x) : fcStgHit(x, v)))).map((v) => [v, v === 'drop' ? '탈락 전체' : v]);
// 분야 칸: 분야 이름 아래 경쟁 흐름(9→5→2), 툴팁에 풀어 쓴 값
const fcFieldCell = (h) => (h.fieldCnt ? `${h.field ? `<span class="rd-clamp">${esc(h.field)}</span>` : ''}<span class="fc-cnt"${h.fieldCntTip ? ` title="${esc(h.fieldCntTip)}"` : ''}>${esc(h.fieldCnt)}</span>` : fcCell(h.field));
const fcYearOf = (b) => (/20\d\d/.exec(b.date || '') || /20\d\d/.exec(b.round || '') || /20\d\d/.exec(b.name || '') || [])[0] || '';
// 사업별, 연도별: 회차 묶음을 한 번 더 묶는다(안은 최신 회차부터)
function fcHistGroups(list, by) {
  const m = new Map();
  fcHistBlocks(list, 'date').forEach((b) => {
    const y = fcYearOf(b), k = by === 'biz' ? `biz:${b.org}|${fcBizKey(b.name) || b.name}` : `year:${y || '확인 불가'}`;
    if (!m.has(k)) m.set(k, { k, title: by === 'biz' ? b.name : y ? `${y}년` : '연도 확인 불가', org: b.org, y, date: '', blocks: [] });
    const g = m.get(k); g.blocks.push(b); if (b.date > g.date) g.date = b.date;
  });
  const gs = [...m.values()];
  return by === 'biz' ? gs.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title, 'ko')) : gs.sort((a, b) => (b.y || '0').localeCompare(a.y || '0'));
}
// 운용사별: 선정 GP와 Co-GP 이름을 같은 운용사로 모아 선정 횟수, 최근 선정일, 출자 약정 합계(GP로 받은 것만). 엑셀 '운용사별' 시트도 이 값
// 같은 운용사 다른 표기를 한 묶음으로(12/09, 수집기 _자동화\gp_name.py norm과 같은 규칙): 에퀴티와 에쿼티, PE와 프라이빗에쿼티, KB와 케이비
const FC_GP_ALIAS = { 'h&q코리아': 'h&q에쿼티파트너스', '에이치앤큐코리아': 'h&q에쿼티파트너스', '에이치앤큐에쿼티파트너스': 'h&q에쿼티파트너스',
  '케이투인베스트먼트': '케이투인베스트먼트파트너스', '지엔피인베스트먼트': '지앤피인베스트먼트', '퀀텀코리아벤처스': '퀀텀벤처스코리아' };
const FC_GP_LET = { a: '에이', b: '비', c: '씨', d: '디', e: '이', f: '에프', g: '지', h: '에이치', i: '아이', j: '제이', k: '케이', l: '엘', m: '엠', n: '엔', o: '오', p: '피', q: '큐', r: '알', s: '에스', t: '티', u: '유', v: '브이', w: '더블유', x: '엑스', y: '와이', z: '지', 1: '원', 2: '투', 3: '쓰리' };
const fcGpKey = (s) => {
  let k = fcStr(s).normalize('NFKC').replace(/\(주\)|㈜|주식회사|\(.*?\)|[\s·,.\-]/g, '').toLowerCase();
  k = (FC_GP_ALIAS[k] || k).replace(/유한책임회사|유한회사/g, '').replace(/에퀴티/g, '에쿼티').replace(/캐피털/g, '캐피탈').replace(/매니져스/g, '매니저스').replace(/파트너즈/g, '파트너스')
    .replace(/프라이빗에쿼티|privateequity/g, 'pe').replace(/에쿼티파트너스|equitypartners/g, 'ep');
  const m = k.match(/^([a-z0-9]{1,4}?)(?=[가-힣]|pe$|ep$|$)/);
  return m && m[1] !== 'pe' && m[1] !== 'ep' ? [...m[1]].map((c) => FC_GP_LET[c] || c).join('') + k.slice(m[1].length) : k;
};
const fcCoNames = (s) => fcStr(s).split(/\s*[,/]\s*/).map((x) => x.replace(/\(Co-GP\)/i, '').trim()).filter(Boolean);
function fcGpGroups(list) {
  const m = new Map();
  const add = (name, h, role) => {
    const k = fcGpKey(name); if (!k || /^확인\s?불가/.test(name)) return;
    if (!m.has(k)) m.set(k, { k: `gp:${k}`, title: name, rows: [], gp: 0, co: 0, date: '', first: '', amt: 0, orgs: new Set(), biz: new Set() });
    const g = m.get(k); if (g.rows.some((r) => r.h === h)) return;
    g.rows.push({ h, role });
    if (!fcSel(h)) return;
    g[role] += 1; g.orgs.add(h.org); g.biz.add(h.name);
    if (h.date > g.date) g.date = h.date;
    if (h.date && (!g.first || h.date < g.first)) g.first = h.date;
    if (role === 'gp' && h.amt != null) g.amt += h.amt;
  };
  list.forEach((h) => { add(h.gp, h, 'gp'); fcCoNames(h.cogp).forEach((c) => add(c, h, 'co')); });
  const gs = [...m.values()].map((g) => ({ ...g, n: g.gp + g.co }));
  gs.forEach((g) => g.rows.sort((a, b) => b.h.date.localeCompare(a.h.date)));
  return gs.sort((a, b) => b.n - a.n || b.date.localeCompare(a.date) || a.title.localeCompare(b.title, 'ko'));
}
const FC_HHEAD = '<div class="ipo-head ipo-cols fc-hist"><div>선정 GP</div><div>Co-GP</div><div>분야·리그</div><div>경로</div><div>출자 약정</div><div>결성 목표</div><div>운용사 유형</div></div>';
// 회차 묶음은 기본 접힘(11/25 사용자 "펀드별로 묶어서 눌러야 선정된 GP 나오게"). 검색어, 공고 목록에서 고른 사업, '확인 전' 필터로 걸러 들어오면 걸린 묶음을 펼쳐 둠.
// 사용자가 연 묶음(hopen)은 필터를 바꿔도 열려 있고, 자동으로 펼친 묶음을 접은 것(hclose)은 걸러 들어온 조건이 바뀌면 지움
const fcHAuto = () => !!(fcS.hq.trim() || fcS.biz || fcS.hchk === 'wait');
const fcHOpen = (k) => fcS.hopen.has(k) || (fcHAuto() && !fcS.hclose.has(k));
// 확인 전 줄: 표시와 단추(확인, 고치기, 제외). 확인됨·제외 줄은 되돌리기만
function fcChkHtml(h) {
  if (!h.auto) return '';
  const tip = esc([h.partial && '기사 일부 명단', h.title, h.file && `첨부 ${h.file}`, h.note].filter(Boolean).join(' / '));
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
    <div class="ipo-c-name"><span class="rd-strong">${gp}</span>${fcStage(h)}${h.sp ? `<span class="rd-fs-tag rd-sp${fcSpMain(h) ? '' : ' fc-part'}">${fcSpMain(h) ? esc(h.spv === '관련' ? '우주·방산' : h.spv) : '우주·방산 일부'}</span>` : ''}<div class="rd-pair"><span>${esc([h.cogp && `Co-GP ${h.cogp}`, h.field, h.fieldCnt && `경쟁 ${h.fieldCnt}`, fcEok(h.amt)].filter(Boolean).join(', ')) || FC_NA}</span></div></div>
    <div class="rd-mh">${fcCell(h.cogp)}</div><div class="rd-mh">${fcFieldCell(h)}</div><div class="rd-mh">${fcCell(h.path)}</div>
    <div class="rd-mh">${h.amt != null ? esc(fcEok(h.amt)) : FC_NA}</div><div class="rd-mh">${h.size != null ? esc(fcEok(h.size)) : FC_NA}</div>
    <div class="rd-mh">${fcCell(h.kind)}</div></div>${fcChkHtml(h)}</div>`;
}
// 회차 하나의 줄: 직접 건 먼저, 모펀드 경유는 상위 운용기관별로 묶음
function fcRoundRows(b) {
  const direct = b.rows.filter((h) => !fcIsMo(h)), mo = new Map();
  b.rows.filter(fcIsMo).forEach((h) => { if (!mo.has(h.parent)) mo.set(h.parent, []); mo.get(h.parent).push(h); });
  return direct.map((h) => fcHistRow(h, false)).join('')
    + [...mo].map(([p, rs]) => `<div class="fc-par"><button type="button" class="fc-parb" data-fc-hq="${esc(p)}" title="${esc(p)}가 들어간 선정 이력 모두 보기">${esc(p)}</button><span>${/매칭/.test(rs[0].path) ? '매칭 출자' : '모펀드 운용'}, 자펀드 GP ${rs.length}곳</span></div>${rs.map((h) => fcHistRow(h, true)).join('')}`).join('');
}
// 단계 결과가 붙은 회차: 최종 선정 수와 함께 단계별 수(1차 통과 n, 탈락 n)
const fcStageMeta = (rows) => { const c = new Map(); rows.filter((h) => !fcSel(h)).forEach((h) => c.set(h.stg, (c.get(h.stg) || 0) + 1)); return [...c].map(([k, n]) => `${k} ${n}`); };
const fcAmtSum = (rows) => rows.reduce((a, h) => (h.amt == null || !fcSel(h) ? a : a + h.amt), 0);
const fcGrpHead = (k, open, title, meta, extra = '') => `<button type="button" class="fc-hgrp" data-fc-hb="${esc(k)}" aria-expanded="${open}">${fcChev()}<span class="fc-hgt"><b>${esc(title)}</b><span class="fc-hgm">${meta.filter(Boolean).map((m) => `<span>${esc(m)}</span>`).join('')}${extra}</span></span></button>`;
const fcWaitTag = (rows) => { const w = rows.filter((h) => h.chk === 'wait').length; return w ? `<span class="rd-fs-tag fc-wait">확인 전 ${w}</span>` : ''; };
function fcHistBlock(b) {
  const open = fcHOpen(b.k), amt = fcAmtSum(b.rows);
  const meta = [b.round, fcS.hord === 'org' ? '' : b.org, fcYmd(b.date) || '발표일 확인 불가', `선정 GP ${b.rows.filter(fcSel).length}곳`, ...fcStageMeta(b.rows), amt ? `출자 약정 ${fcEok(amt)}` : ''];
  const head = fcGrpHead(b.k, open, b.name, meta, fcWaitTag(b.rows));
  if (!open) return `<div class="fc-hb">${head}</div>`;
  return `<div class="fc-hb open">${head}<div class="fc-hbody">${FC_HHEAD}${fcRoundRows(b)}</div></div>`;
}
// 사업별·연도별 묶음: 머리줄은 회차 수, 선정 GP 수, 최근 발표일, 약정 합계. 안은 회차 줄(fc-rnd) 아래 선정 GP
function fcGrpBlock(g, by) {
  const open = fcHOpen(g.k), rows = g.blocks.flatMap((b) => b.rows), amt = fcAmtSum(rows);
  const meta = [by === 'biz' ? g.org : '', `회차 ${g.blocks.length}`, `선정 GP ${rows.filter(fcSel).length}곳`, ...fcStageMeta(rows), by === 'biz' && g.date ? `최근 ${fcYmd(g.date)}` : '', amt ? `출자 약정 ${fcEok(amt)}` : ''];
  const head = fcGrpHead(g.k, open, g.title, meta, fcWaitTag(rows));
  if (!open) return `<div class="fc-hb">${head}</div>`;
  const rnd = (b) => {
    const m = by === 'biz' ? [fcYmd(b.date) || '발표일 확인 불가', b.name !== g.title ? b.name : ''] : [b.org, b.round, fcYmd(b.date) || '발표일 확인 불가'];
    return `<div class="fc-rnd"><b>${esc(by === 'biz' ? b.round || '회차 확인 불가' : b.name)}</b>${m.filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join('')}<span>선정 GP ${b.rows.filter(fcSel).length}곳</span></div>`;
  };
  return `<div class="fc-hb open">${head}<div class="fc-hbody">${FC_HHEAD}${g.blocks.map((b) => rnd(b) + fcRoundRows(b)).join('')}</div></div>`;
}
// 운용사별: 줄 = 그 운용사가 선정된 사업(Co-GP로 들어간 것 포함). 첫 칸 사업, 함께 선정 칸은 GP 줄이면 Co-GP, Co-GP 줄이면 대표 GP
const FC_GHEAD = '<div class="ipo-head ipo-cols fc-hist"><div>사업</div><div>출자기관</div><div>발표일</div><div>분야·리그</div><div>경로</div><div>출자 약정</div><div>함께 선정</div></div>';
function fcGpRow({ h, role }) {
  if (role === 'gp' && fcS.edit === h.id) return fcEditRow(h, false);
  const nm = h.url ? `<a class="rd-link" href="${esc(h.url)}" target="_blank" rel="noopener noreferrer">${esc(h.name)}</a>` : esc(h.name);
  const with_ = role === 'co' ? h.gp : h.cogp, path = [h.path, fcIsMo(h) ? h.parent : ''].filter(Boolean).join(', ');
  return `<div class="ipo-row rd-static fc-hrow${h.chk === 'wait' ? ' fc-w' : ''}"><div class="ipo-line ipo-cols fc-hist">
    <div class="ipo-c-name"><span class="rd-strong">${nm}</span>${role === 'co' ? '<span class="rd-fs-tag fc-co">Co-GP</span>' : ''}${fcStage(h)}${h.round ? `<div class="ipo-sub">${esc(h.round)}</div>` : ''}<div class="rd-pair"><span>${esc([fcYmd(h.date), h.org, h.fieldCnt && `경쟁 ${h.fieldCnt}`, fcEok(h.amt)].filter(Boolean).join(', ')) || FC_NA}</span></div></div>
    <div class="rd-mh">${fcCell(h.org)}</div><div class="rd-mh">${fcYmd(h.date) || FC_NA}</div><div class="rd-mh">${fcFieldCell(h)}</div><div class="rd-mh">${fcCell(path)}</div>
    <div class="rd-mh">${h.amt != null ? esc(fcEok(h.amt)) : FC_NA}</div><div class="rd-mh">${fcCell(with_)}</div></div>${role === 'gp' ? fcChkHtml(h) : ''}</div>`;
}
function fcGpBlock(g) {
  const open = fcHOpen(g.k);
  const meta = [`선정 ${g.n}회`, g.co ? `Co-GP ${g.co}` : '', g.date ? `최근 ${fcYmd(g.date)}` : '', g.amt ? `출자 약정 ${fcEok(g.amt)}` : '', ...fcStageMeta(g.rows.map((r) => r.h))];
  const head = fcGrpHead(g.k, open, g.title, meta);
  if (!open) return `<div class="fc-hb">${head}</div>`;
  return `<div class="fc-hb open">${head}<div class="fc-hbody">${FC_GHEAD}${g.rows.map(fcGpRow).join('')}</div></div>`;
}
const fcWaitN = () => { const n = (fcS.data?.hist || []).filter((h) => h.chk === 'wait' && (fcS.scr !== 'sp' || fcSpMain(h))).length; return n ? `<span>확인 전 <b>${n}</b></span>` : ''; };
function fcHistBody() {
  const d = fcS.data;
  const sel = d?.scanSel?.length ? `<details class="fc-sel"><summary>원천 게시판의 선정 결과 공고 ${d.scanSel.length}건</summary>${d.scanSel.map((x) => `<div class="fc-selr"><span>${x.date ? esc(yymd(x.date)) : ''}</span>${x.url ? `<a class="rd-link" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a>` : esc(x.title)}<span class="muted">${esc(x.src)}</span></div>`).join('')}</details>` : '';
  const man = d?.histManual?.length && !fcS.hq.trim() && !fcS.biz ? `<div class="fc-man"><div class="fc-man-h"><span class="rd-fs-tag fc-need">수동 입력 필요</span><span>${d.histManual.length}건, 첨부 표를 읽지 못한 선정 결과 공고</span></div>${d.histManual.map((x) => `<div class="fc-selr"><span>${x.date ? esc(yymd(x.date)) : ''}</span><span>${x.url ? `<a class="rd-link" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a>` : esc(x.title)}${x.files.map((f) => ` <a class="rd-link fc-file" href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">${esc(f.name || '첨부')}</a>`).join('')}</span><span class="muted">${esc(x.why)}</span></div>`).join('')}</div>` : '';
  const err = fcS.markErr ? `<div class="fc-err">${esc(fcS.markErr)}</div>` : '';
  if (!d?.hist.length) return `${err}${man}<div class="empty">선정 이력 자료를 준비하고 있습니다.</div>${sel}`;
  const g = fcS.hgrp, list = fcHistList();
  const bs = g === 'gp' ? fcGpGroups(list) : g ? fcHistGroups(list, g) : fcHistBlocks(list);
  if (!bs.length) return `${err}${man}<div class="empty">조건에 맞는 선정 이력이 없습니다.</div>${sel}`;
  const sig = `${fcS.hq.trim()}|${fcS.biz}|${fcS.hchk}|${g}`;
  if (sig !== fcS.hsig) { fcS.hsig = sig; fcS.hclose.clear(); }
  fcS.hkeys = bs.map((b) => b.k);
  const all = bs.every((b) => fcHOpen(b.k));
  const bar = `<div class="fc-hbar"><span>${FC_HGRP_L[g]} <b>${bs.length}</b></span>${fcWaitN()}<button type="button" class="btn sm ghost" data-fc-hall="${all ? 'close' : 'open'}">${all ? '모두 접기' : '모두 펼치기'}</button></div>`;
  const mo = { n: 30, sig: [sig, fcS.hord, fcS.horg, fcS.hroute, fcS.hkind, fcS.hsp, fcS.hstg, fcS.scr].join('|') }; // 묶음 30개씩
  if (g) return err + man + bar + moreList('fc-hist', bs, (b) => (g === 'gp' ? fcGpBlock(b) : fcGrpBlock(b, g)), mo) + sel;
  let org = '';
  return err + man + bar + moreList('fc-hist', bs, (b) => { const oh = fcS.hord === 'org' && b.org !== org ? (org = b.org, `<div class="fc-org-h">${esc(b.org)}</div>`) : ''; return oh + fcHistBlock(b); }, mo) + sel;
}

/* ---------- Co-GP 제안 대상(12/08) ----------
   출자사업 화면 맨 위 카드. AI 요약 몇 줄, 최근 12개월 탈락 GP(우주, 방산, 딥테크가 겹치는 줄 먼저, 그다음 최근 순, 기본 10줄), 새로 선정된 신생 GP.
   머리줄을 누르면 접힘(내 화면에만 기억) */
const FC_CG_TAGS = ['우주', '방산', '딥테크'];
const FC_CG_N = 10;
const fcCgHit = (x) => (x.tags.some((t) => t === '우주' || t === '방산') ? 2 : x.tags.some((t) => FC_CG_TAGS.includes(t)) ? 1 : 0); // 12/08 우주·방산, 딥테크, 나머지 순
function fcCgDrops(c) {
  let since = c.since;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(since)) { const d = new Date(); d.setFullYear(d.getFullYear() - 1); since = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
  return c.drop.filter((x) => !x.date || x.date >= since).sort((a, b) => fcCgHit(b) - fcCgHit(a) || b.date.localeCompare(a.date) || a.gp.localeCompare(b.gp, 'ko'));
}
const fcCgNew = (c) => c.newGp.slice().sort((a, b) => fcCgHit(b) - fcCgHit(a) || b.date.localeCompare(a.date) || a.gp.localeCompare(b.gp, 'ko'));
const fcCgStg = (x) => (x.dropAt ? `${x.dropAt} 탈락` : '탈락');
const fcCgTry = (x) => [x.tries2y != null && `신청 ${x.tries2y}`, x.drops2y != null && `탈락 ${x.drops2y}`, x.wins2y ? `선정 ${x.wins2y}` : ''].filter(Boolean).join(', ');
const fcCgTagHtml = (x) => x.tags.map((t) => `<span class="rd-fs-tag rd-sp">${esc(t)}</span>`).join('');
const fcCgFund = (x) => (x.funds != null ? `<span>${x.funds.toLocaleString('ko-KR')}개</span>${x.fundSize != null ? `<div class="ipo-sub">${esc(fcEok(x.fundSize))}</div>` : ''}` : FC_NA);
const fcCgFundTxt = (x) => (x.funds != null ? `조합 ${x.funds}개${x.fundSize != null ? ` ${fcEok(x.fundSize)}` : ''}` : '');
const fcCgName = (x) => (x.url ? `<a class="rd-link" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.name)}</a>` : esc(x.name || '사업 확인 불가'));
const FC_CG_DHEAD = '<div class="ipo-head ipo-cols fc-cgd"><div>GP</div><div>사업</div><div>단계</div><div>경쟁</div><div>최근 2년</div><div>운용 조합</div><div>겹치는 분야</div></div>';
const FC_CG_NHEAD = '<div class="ipo-head ipo-cols fc-cgn"><div>GP</div><div>사업</div><div>선정일</div><div>운용 조합</div><div>눈여겨볼 점</div></div>';
function fcCgDropRow(x) {
  const part = x.partial ? '<span class="rd-fs-tag fc-wait" title="기사 일부 명단">확인 전</span>' : '';
  return `<div class="ipo-row rd-static"><div class="ipo-line ipo-cols fc-cgd">
    <div class="ipo-c-name"><span class="rd-strong">${esc(x.gp)}</span>${x.cogp ? `<div class="ipo-sub" title="${esc(x.cogp)}">Co-GP ${esc(x.cogp)}</div>` : ''}
      <div class="rd-pair"><span>${fcCgName(x)}</span>${x.field ? `<span>${esc(x.field)}</span>` : ''}<span>${esc(fcCgStg(x))}${part}</span>${x.fieldCnt ? `<span title="${esc(x.fieldCntTip)}">경쟁 ${esc(x.fieldCnt)}</span>` : ''}${fcCgTry(x) ? `<span>2년 ${esc(fcCgTry(x))}</span>` : ''}${fcCgFundTxt(x) ? `<span>${esc(fcCgFundTxt(x))}</span>` : ''}${x.tags.length ? `<span class="fc-cgt">${fcCgTagHtml(x)}</span>` : ''}</div></div>
    <div class="rd-mh"><span class="rd-clamp">${fcCgName(x)}</span><div class="ipo-sub" title="${esc([x.org, x.field].filter(Boolean).join(', '))}">${esc([x.field, x.org].filter(Boolean).join(', ')) || ''}</div></div>
    <div class="rd-mh"><span>${esc(fcCgStg(x))}</span>${part}${x.date ? `<div class="ipo-sub">${esc(yymd(x.date))}</div>` : ''}</div>
    <div class="rd-mh">${x.fieldCnt ? `<span${x.fieldCntTip ? ` title="${esc(x.fieldCntTip)}"` : ''}>${esc(x.fieldCnt)}</span>` : FC_NA}</div>
    <div class="rd-mh">${fcCgTry(x) ? esc(fcCgTry(x)) : FC_NA}</div>
    <div class="rd-mh">${fcCgFund(x)}</div>
    <div class="rd-mh fc-cgt">${x.tags.length ? fcCgTagHtml(x) : FC_NA}</div></div></div>`;
}
function fcCgNewRow(x) {
  return `<div class="ipo-row rd-static"><div class="ipo-line ipo-cols fc-cgn">
    <div class="ipo-c-name"><span class="rd-strong">${esc(x.gp)}</span>${fcCgTagHtml(x)}${x.cogp ? `<div class="ipo-sub" title="${esc(x.cogp)}">Co-GP ${esc(x.cogp)}</div>` : ''}
      <div class="rd-pair"><span>${fcCgName(x)}</span>${x.field ? `<span>${esc(x.field)}</span>` : ''}${x.date ? `<span>${esc(yymd(x.date))} 선정</span>` : ''}${fcCgFundTxt(x) ? `<span>${esc(fcCgFundTxt(x))}</span>` : ''}${x.why ? `<span>${esc(x.why)}</span>` : ''}</div></div>
    <div class="rd-mh"><span class="rd-clamp">${fcCgName(x)}</span>${x.field ? `<div class="ipo-sub" title="${esc(x.field)}">${esc(x.field)}</div>` : ''}</div>
    <div class="rd-mh">${x.date ? esc(yymd(x.date)) : FC_NA}</div>
    <div class="rd-mh">${fcCgFund(x)}</div>
    <div class="rd-mh">${fcCell(x.why)}</div></div></div>`;
}
function fcCgHtml() {
  const c = fcS.data?.cg; if (!c) return '';
  const drops = fcCgDrops(c), news = fcCgNew(c), lines = fcS.data.cgBrief.lines;
  if (!drops.length && !news.length) return '';
  const open = !fcS.cgFold;
  const meta = [`탈락 GP ${drops.length}곳`, `신생 GP ${news.length}곳`, `우주, 방산, 딥테크 겹침 ${drops.filter(fcCgHit).length + news.filter(fcCgHit).length}`, c.at ? `${yymd(c.at.slice(0, 10))} 갱신` : ''];
  const head = `<button type="button" class="fc-hgrp fc-cg-h" data-fc-cgfold aria-expanded="${open}">${fcChev()}<span class="fc-hgt"><b>Co-GP 제안 대상</b><span class="fc-hgm">${meta.filter(Boolean).map((m) => `<span>${esc(m)}</span>`).join('')}</span></span></button>`;
  if (!open) return `<section class="card ipo-card fc-cg">${head}</section>`;
  const brief = lines.length ? `<ul class="nw-brief home-brief fc-brief"><li class="brief-h">${ico('spark', 'sm spark')}AI 요약</li>${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : '';
  const shown = fcS.cgMore ? drops : drops.slice(0, FC_CG_N);
  const more = drops.length > FC_CG_N ? `<div class="fc-cg-more"><button type="button" class="btn sm ghost" data-fc-cgmore aria-expanded="${fcS.cgMore}">${fcS.cgMore ? '접기' : `더 보기 ${drops.length - FC_CG_N}`}</button></div>` : '';
  const dBox = drops.length ? `<div class="rd-grp"><b>최근 12개월 탈락 GP</b><span>${drops.length}곳</span></div>${FC_CG_DHEAD}${shown.map(fcCgDropRow).join('')}${more}` : '';
  const nBox = news.length ? `<div class="rd-grp"><b>새로 선정된 신생 GP</b><span>${news.length}곳</span></div>${FC_CG_NHEAD}${news.map(fcCgNewRow).join('')}` : '';
  return `<section class="card ipo-card fc-cg">${head}<div class="fc-cg-b">${brief}${dBox}${nBox}</div></section>`;
}

/* ---------- Co-GP 첫 블라인드 사례(12/17, 자료는 시장동향 담당 data/cogp_cases.json) ----------
   12/18 가독성 정리(사용자 "글이 너무 많다"): 맨 위 결론(insights.lead 한두 줄), 그 아래 고려할 점과 우리가 쓸 방법 두 칸은 한 줄 요지만
   (insights.head.{consider, how, common, caveats}[i], 없으면 원문 첫 문장에서 괄호를 뺀 것), 줄을 누르면 원문. 공통점과 유의할 점은 접힌 묶음.
   사례 표는 GP | 짝 | 펀드 | 출자기관·사업 | 연도 | 규모 | PEF 한 줄, 경과와 메모, 출처는 줄을 눌러 펼침.
   파일이 없거나 비면 칸을 숨김. 형식 {generated, insights: {lead, common, how, consider, caveats, head: {common, how, consider, caveats}}, cases: [{id, gp, gpType, partner, role, fund, org, program, year, size, firstBlind, pef, result, note, src: [{t, u}]}]}
   cogp_cases.json은 시장동향 담당이 손으로 씀(만드는 스크립트 없음). 원문을 고치면 head 같은 자리도 같이 고침 */
const FC_CS_FILE = 'data/cogp_cases.json';
const fcStrs = (v) => (Array.isArray(v) ? v.map(fcStr).filter(Boolean) : []);
const FC_CS_PDF = '_웍스/Co-GP 사례/Co-GP 첫 블라인드 결성 사례.pdf';
// 한 줄 요지: head가 없으면 원문 첫 문장(마침표나 쌍점 앞)에서 괄호 부분을 뺌. 요지와 원문이 같으면 펼칠 것 없음
function fcCsPt(t, head) {
  const h = head || t.split(/\.\s|:\s/)[0].replace(/\s*\([^()]*\)/g, '').replace(/\.$/, '').trim() || t;
  return { h, t, more: h !== t };
}
// 괄호 속 부연(사례 이름, 표기 출처)은 회색으로
const fcParen = (t) => esc(t).replace(/\(([^()]*)\)/g, '<span class="fc-paren">($1)</span>');
function fcCaseNorm(raw) {
  const ins = raw.insights && typeof raw.insights === 'object' ? raw.insights : {};
  const cases = fcArr(raw.cases).map((x) => {
    const o = Object.fromEntries(['id', 'gp', 'gpType', 'partner', 'role', 'fund', 'org', 'program', 'year', 'result', 'note'].map((k) => [k, fcStr(x[k])]));
    o.size = typeof x.size === 'number' ? fcEok(x.size) : fcStr(x.size);
    // 규모가 결성액이 아니라 목표, 최소 결성액, 공고 규모면 '목표'를 붙임. 'n억 결성'(예정, 추진 아님)이 있으면 결성액으로 봄
    if (typeof x.size === 'number') {
      const n = `(?:${x.size.toLocaleString('en-US')}|${x.size})억`, txt = `${o.note} ${o.result}`;
      o.tgt = !new RegExp(`${n}\\s*결성(?!\\s*(?:예정|추진))`).test(txt) && /목표|최소|계획|예정|추진|공고 규모/.test(txt);
    }
    o.fb = x.firstBlind === true ? 'y' : x.firstBlind === false ? 'n' : 'u';
    o.pef = x.pef === true ? '예' : x.pef === false ? '아니오' : fcStr(x.pef);
    o.cmp = /비교/.test(o.role);
    o.key = o.id || `${o.gp}|${o.fund}|${o.year}`;
    o.src = fcArr(x.src).map((y) => ({ t: fcStr(y.t), u: fcHttp(y.u) })).filter((y) => y.u);
    return o;
  }).filter((o) => o.gp);
  cases.sort((a, b) => a.cmp - b.cmp); // 비교용 단독 사례는 맨 아래(나머지 순서는 파일 그대로)
  const hd = ins.head && typeof ins.head === 'object' ? ins.head : {};
  const pts = (k) => fcStrs(ins[k]).map((t, i) => fcCsPt(t, fcStr((Array.isArray(hd[k]) ? hd[k] : [])[i])));
  return { at: fcStr(raw.generated).slice(0, 10), lead: fcStrs(Array.isArray(ins.lead) ? ins.lead : [ins.lead]), common: pts('common'), how: pts('how'), con: pts('consider'), cav: pts('caveats'), cases };
}
async function fcCaseRead() {
  try {
    const r = await STORE.readText(FC_CS_FILE); if (!r.text) return null;
    const raw = JSON.parse(r.text);
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? fcCaseNorm(raw) : null;
  } catch { return null; } // 없거나 깨져도 출자사업 화면은 그대로(칸만 숨김)
}
const FC_CS_HEAD = '<div class="fc-cs-head fc-cs-cols"><div>GP</div><div>짝</div><div>펀드</div><div>출자기관·사업</div><div>연도</div><div>규모</div><div>PEF</div><div></div></div>';
const fcCc = (k, v, cls = '') => `<div class="fc-cc${cls ? ` ${cls}` : ''}"><span class="fc-ck">${k}</span><span class="fc-cv">${v || FC_NA}</span></div>`;
function fcCaseRow(x) {
  const open = fcS.csOpen.has(x.key);
  const fb = x.fb === 'y' ? '<span class="rd-fs-tag fc-first">첫 블라인드</span>' : x.fb === 'u' ? '<span class="rd-fs-tag fc-fb-u" title="첫 블라인드인지 확인 불가">첫 블라인드 확인 불가</span>' : '';
  const size = x.size ? `${esc(x.size)}${x.tgt ? ' <span class="muted">목표</span>' : ''}` : '';
  const pt = x.partner ? `${fcParen(x.partner)}${x.role && x.role !== 'Co-GP' ? `<div class="ipo-sub">${esc(x.role)}</div>` : ''}` : esc(x.role);
  const org = [x.org, x.program].filter(Boolean).map(fcParen).join('<br>');
  const det = open ? `<div class="fc-cs-det">${x.result ? `<div><span class="fc-dk">경과</span>${esc(x.result)}</div>` : ''}${x.note ? `<div><span class="fc-dk">메모</span>${esc(x.note)}</div>` : ''}${x.src.length ? `<div class="fc-cs-src"><span class="fc-dk">출처 ${x.src.length}</span><ul>${x.src.map((y) => `<li>${fcLinkA(y.u, y.t || y.u)}</li>`).join('')}</ul></div>` : ''}</div>` : '';
  return `<div class="fc-cs-row${x.cmp ? ' fc-cs-cmp' : ''}${open ? ' open' : ''}"><div class="fc-cs-line fc-cs-cols" role="button" tabindex="0" data-fc-csrow="${esc(x.key)}" aria-expanded="${open}">
    <div class="fc-cc fc-cc-gp"><b>${esc(x.gp)}</b>${x.gpType ? `<div class="ipo-sub">${esc(x.gpType)}</div>` : ''}</div>
    ${fcCc('짝', pt, 'fc-cc-pt')}${fcCc('펀드', `${fcParen(x.fund)}${fb ? ` ${fb}` : ''}`, 'fc-cc-w')}${fcCc('출자기관·사업', org, 'fc-cc-w fc-cc-org')}
    ${fcCc('연도', esc(x.year), 'fc-cc-v')}${fcCc('규모', size, 'fc-cc-v')}${fcCc('PEF', esc(x.pef), 'fc-cc-v')}${fcChev()}</div>${det}</div>`;
}
// 원문 노트 pdf는 팀 파일함 _웍스/Co-GP 사례(exit.js exPdf와 같은 방식)
async function fcCasePdf() {
  const w = window.open('', '_blank');
  try {
    const j = await G.get(`/drives/${CFG.teamDrive}/root:/${FC_CS_PDF.split('/').map(encodeURIComponent).join('/')}:?$select=webUrl`);
    if (w) w.location = j.webUrl; else window.open(j.webUrl, '_blank', 'noopener');
  } catch (e) { if (w) w.close(); toast(e.status === 404 ? '원문 파일을 찾지 못했습니다' : e.message); }
}
// 요지 목록: 요지만 한 줄, 원문이 더 길면 눌러서 펼침(details)
const fcPtUl = (a) => `<ul class="fc-pts">${a.map((p) => (p.more ? `<li><details><summary>${esc(p.h)}</summary><p>${fcParen(p.t)}</p></details></li>` : `<li><span class="fc-pt1">${esc(p.h)}</span></li>`)).join('')}</ul>`;
const FC_CSX = [['common', '공통점'], ['cav', '유의할 점']];
function fcCaseHtml() {
  const c = fcS.cases; if (!c || !(c.cases.length || c.common.length || c.how.length || c.con.length)) return '';
  const open = !fcS.csFold, sum = `${c.cases.length ? `${c.cases.length}건` : ''}${c.at ? `<span class="fc-cs-at">${c.cases.length ? ', ' : ''}${esc(yymd(c.at))}</span>` : ''}`;
  const lead = c.lead.length ? `<div class="fc-cs-lead">${c.lead.map((t) => `<p>${esc(t)}</p>`).join('')}</div>` : '';
  const col = (h, a) => (a.length ? `<div><h3 class="ex-h3">${h}<span class="fc-cs-n">${a.length}</span></h3>${fcPtUl(a)}</div>` : '');
  const two = c.con.length || c.how.length ? `<div class="ex-two fc-cs-two">${col('고려할 점', c.con)}${col('우리가 쓸 방법', c.how)}</div>` : '';
  const more = FC_CSX.filter(([k]) => c[k].length).map(([k, h]) => {
    const on = fcS.csx.has(k);
    return `<div class="fc-csx${on ? ' open' : ''}"><button type="button" class="fc-csx-h" data-fc-csx="${k}" aria-expanded="${on}">${fcChev()}<b>${h}</b><span>${c[k].length}</span></button>${on ? fcPtUl(c[k]) : ''}</div>`;
  }).join('');
  const body = lead || two || more ? `<div class="card-body fc-cs-top">${lead}${two}${more ? `<div class="fc-csxs">${more}</div>` : ''}</div>` : '';
  const tbl = c.cases.length ? `<div class="fc-cs-tbl">${FC_CS_HEAD}${c.cases.map(fcCaseRow).join('')}</div>` : '';
  return `<section class="card fc-cs" id="fc-cs"><div class="card-head"><h2><button type="button" class="cs-cardtog" data-fc-csfold aria-expanded="${open}" aria-controls="fc-cs-b">Co-GP 첫 블라인드 사례</button>${sum ? `<span class="cs-cardsum">${sum}</span>` : ''}</h2>
    <div class="act"><button type="button" class="btn sm" data-fc-cspdf>${ico('file', 'sm')}전체 보기</button></div></div>
    <div class="fc-cs-b" id="fc-cs-b"${open ? '' : ' hidden'}>${body}${tbl}</div></section>`;
}

function fcBody() {
  if (fcS.err) return `<div class="empty">${esc(fcS.err)}</div>`;
  if (!fcS.data) return '<div class="empty">아직 올라온 출자사업 자료가 없습니다.</div>';
  if (fcS.view === 'plan') return fcPlanBody();
  if (fcS.view === 'scan') return fcScanBody();
  if (fcS.view === 'hist') return fcHistBody();
  if (fcS.scr === 'fund') return fcS.grp === 'part' ? fcPartBody() : fcCallBody();
  const l = fcList();
  return l.length ? FC_HEAD + moreList('fc-sp', l, (x) => fcRow(x), { n: 30, sig: [fcS.scr, fcS.q.trim(), fcS.st, fcS.pef, fcS.cogp, fcS.path, fcS.ord].join('|') }) : '<div class="empty">조건에 맞는 공고가 없습니다.</div>';
}
// 보기마다 그 자료를 받은 날
function fcAsof() {
  const d = fcS.data; if (!d) return '';
  const at = (fcS.view === 'scan' ? d.scanAt : fcS.view === 'hist' ? d.histAuto : fcS.view === 'list' && fcS.scr === 'fund' ? d.callsAt : '') || d.generated;
  return at ? `${yymd(at.slice(0, 10))} 갱신` : '';
}
// 걸러진 건수: 전체보다 적을 때만 '89건 중 62건'
function fcCount() {
  const d = fcS.data; if (!d || fcS.view !== 'list') return '';
  const all = fcS.scr === 'fund' ? d.calls.length : d.items.length, n = fcS.scr !== 'fund' ? fcList().length : fcS.grp === 'part' ? new Set(fcPartList().map((t) => t.c)).size : fcCallList().length;
  return n < all ? `${all}건 중 ${n}건` : '';
}
const fcSeg = (attr, opts, cur) => `<div class="seg">${opts.map(([v, l]) => `<button type="button" data-${attr}="${esc(v)}" class="${cur === v ? 'on' : ''}" aria-pressed="${cur === v}">${esc(l)}</button>`).join('')}</div>`;
const fcSel1 = (id, label, opts, cur) => `<select class="select" id="${id}" aria-label="${label}">${opts.map(([v, l]) => `<option value="${esc(v)}"${cur === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
const fcSegL = (attr, opts, cur, label) => fcSeg(attr, opts, cur).replace('<div class="seg">', `<div class="seg" role="group" aria-label="${label}">`);
// 묶음 줄은 data-ff-key로 이 화면만 따로 접힘을 기억(filt.js ffOpen)
function fcFilterHtml() {
  const s = fcS, list = s.view === 'list', all = s.scr === 'fund';
  if (s.view === 'plan' || s.view === 'cogp') return '';
  if (s.view === 'hist') return fcHistFilterHtml();
  const ph = !list ? '제목, 원천으로 검색' : all ? '기관, 공고, 분야, 투자 대상으로 검색' : '기관, 사업, 분야, GP로 검색';
  const search = `<div class="ipo-filter"><div class="ipo-search"><span class="ipo-sic">${ico('search', 'sm')}</span><input class="input" id="fc-q" type="search" placeholder="${ph}" value="${esc(s.q)}" autocomplete="off" aria-label="검색"></div>${list ? `${all ? fcSegL('fc-grp', FC_GRP, s.grp, '묶음') : ''}<span class="fc-n" id="fc-n">${fcCount()}</span>${fcSel1('fc-ord', '정렬', FC_ORD[s.scr], s.ord)}` : ''}</div>`;
  if (!list) return search;
  return `${search}<div class="ipo-filter rd-finf" data-ff-key="fund"><div class="rd-fing"><span class="rd-finl">상태</span>${all ? fcSeg('fc-cst', FC_CST, s.cst) : fcSeg('fc-st', FC_ST, s.st)}</div>
    <div class="rd-fing"><span class="rd-finl">PEF</span>${fcSeg('fc-pef', FC_YN, s.pef)}</div>
    <div class="rd-fing"><span class="rd-finl">Co-GP</span>${fcSeg('fc-cogp', FC_YN_CO, s.cogp)}</div>
    ${all ? '' : `<div class="rd-fing"><span class="rd-finl">우리 경로</span>${fcSeg('fc-path', FC_PATH, s.path)}</div>`}</div>`;
}
function fcHistFilterHtml() {
  const s = fcS, h = s.data?.hist || [];
  const orgs = [...new Set(h.map((x) => x.org).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
  const kinds = [...new Set(h.map((x) => x.kind).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
  if (s.horg && !orgs.includes(s.horg)) orgs.push(s.horg);
  const stg = fcStgOpts(h);
  if (s.hstg && !stg.some(([v]) => v === s.hstg)) s.hstg = '';
  return `<div class="ipo-filter"><div class="ipo-search"><span class="ipo-sic">${ico('search', 'sm')}</span><input class="input" id="fc-hq" type="search" placeholder="GP, 운용기관, 사업으로 검색" value="${esc(s.hq)}" autocomplete="off" aria-label="검색"></div>
      ${fcSegL('fc-hgrp', FC_HGRP, s.hgrp, '묶음')}${s.scr === 'sp' ? fcSegL('fc-hsp', [['main', '우주·방산 주목적'], ['1', '일부 포함까지']], s.hsp, '관련') : ''}
      ${fcSel1('fc-horg', '출자기관', [['', '출자기관 전체'], ...orgs.map((o) => [o, `${o} ${h.filter((x) => x.org === o).length}`])], s.horg)}${s.hgrp ? '' : fcSel1('fc-hord', '정렬', FC_HORD, s.hord)}</div>
    <div class="ipo-filter rd-finf" data-ff-key="fund">${s.biz ? `<div class="rd-fing"><span class="rd-finl">사업</span>${fcSeg('fc-biz', [['', '전체'], [s.biz, s.bizName || '고른 사업']], s.biz)}</div>` : ''}
      <div class="rd-fing"><span class="rd-finl">경로</span>${fcSeg('fc-hroute', FC_HROUTE, s.hroute)}</div>
      ${kinds.length ? `<div class="rd-fing"><span class="rd-finl">운용사 유형</span>${fcSeg('fc-hkind', [['', '전체'], ...kinds.map((k) => [k, k])], s.hkind)}</div>` : ''}
      ${s.scr === 'sp' ? '' : `<div class="rd-fing"><span class="rd-finl">우주·방산</span>${fcSeg('fc-hsp', [['', '전체'], ['main', '우주·방산 주목적'], ['1', '일부 포함까지']], s.hsp)}</div>`}
      ${stg.length ? `<div class="rd-fing"><span class="rd-finl">단계</span>${fcSeg('fc-hstg', [['', '전체'], ...stg], s.hstg)}</div>` : ''}
      ${h.some((x) => x.auto) ? `<div class="rd-fing"><span class="rd-finl">확인 상태</span>${fcSeg('fc-hchk', FC_HCHK, s.hchk)}</div>` : ''}</div>`;
}
// 카드 위 한 줄: 보기 고르기(건수), 갱신일, 화면 설명, 엑셀, 새로고침(2027-01-01 숫자 타일과 요약 줄을 이 줄 하나로)
function fcViewHtml() {
  const d = fcS.data, sp = fcS.scr === 'sp', on = (h) => h.chk !== 'drop' && (!sp || fcSpMain(h));
  const n = { list: sp ? d?.items.length : d?.hasCalls ? d.calls.length : null, plan: d?.plan.length, scan: d?.hasScan ? d.scan.length : null, hist: d?.hist.filter(on).length || null };
  return `<div class="seg fc-views" role="tablist" aria-label="보기">${FC_VIEWS[fcS.scr].map(([k, l]) => `<button type="button" role="tab" data-fc-view="${k}" class="${fcS.view === k ? 'on' : ''}" aria-selected="${fcS.view === k}">${l}${n[k] == null ? '' : `<b>${n[k] > 999 && isMobile() ? '999+' : n[k].toLocaleString('ko-KR')}</b>`}</button>`).join('')}</div>`;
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
  const co = fcS.view === 'cogp';
  if (full) { h.querySelector('#fc-filter').innerHTML = fcFilterHtml(); h.querySelector('#fc-view').innerHTML = fcViewHtml(); h.querySelector('#fc-card').hidden = co; h.querySelector('#fc-co').hidden = !co; h.querySelector('#fc-cg').innerHTML = co ? fcCgHtml() : ''; h.querySelector('#fc-case').innerHTML = co ? fcCaseHtml() : ''; segFit(h.querySelector('.fc-views')); }
  h.querySelector('#fc-asof').textContent = fcAsof();
  const cn = h.querySelector('#fc-n'); if (cn) cn.textContent = fcCount();
  h.querySelector('#fc-body').innerHTML = fcBody();
  if (keep.length) keep.forEach(([k, v]) => { const i = h.querySelector(`.fc-editing [data-fc-fx="${k}"]`); if (i) i.value = v; });
  fcFBack(h, fk);
  fcSave();
}
function fcBind(root) {
  root.addEventListener('keydown', (ev) => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('[data-fc-csrow]')) { ev.preventDefault(); ev.target.click(); } });
  root.addEventListener('click', (ev) => {
    const t = ev.target;
    if (t.closest('[data-fc-cspdf]')) { fcCasePdf(); return; }
    const csr = t.closest('[data-fc-csrow]');
    if (csr && !t.closest('a')) { const k = csr.dataset.fcCsrow; fcS.csOpen.has(k) ? fcS.csOpen.delete(k) : fcS.csOpen.add(k); root.querySelector('#fc-case').innerHTML = fcCaseHtml(); root.querySelector(`[data-fc-csrow="${CSS.escape(k)}"]`)?.focus({ preventScroll: true }); return; }
    const csx = t.closest('[data-fc-csx]');
    if (csx) { const k = csx.dataset.fcCsx; fcS.csx.has(k) ? fcS.csx.delete(k) : fcS.csx.add(k); root.querySelector('#fc-case').innerHTML = fcCaseHtml(); fcSave(); root.querySelector(`[data-fc-csx="${k}"]`)?.focus({ preventScroll: true }); return; }
    if (t.closest('[data-fc-csfold]')) { fcS.csFold = !fcS.csFold; root.querySelector('#fc-case').innerHTML = fcCaseHtml(); fcSave(); root.querySelector('[data-fc-csfold]')?.focus({ preventScroll: true }); return; }
    if (t.closest('[data-fc-cgfold]')) { fcS.cgFold = !fcS.cgFold; root.querySelector('#fc-cg').innerHTML = fcCgHtml(); fcSave(); root.querySelector('[data-fc-cgfold]')?.focus({ preventScroll: true }); return; }
    if (t.closest('[data-fc-cgmore]')) { fcS.cgMore = !fcS.cgMore; root.querySelector('#fc-cg').innerHTML = fcCgHtml(); root.querySelector('[data-fc-cgmore]')?.focus({ preventScroll: true }); return; }
    const vb = t.closest('[data-fc-view]');
    if (vb) { if (fcS.view !== vb.dataset.fcView) { fcS.view = vb.dataset.fcView; fcDraw(true); } return; }
    const hb = t.closest('[data-fc-hist]');
    if (hb) { // 공고 목록 → 그 사업의 지난 선정 이력
      const x = fcS.data?.items.find((y) => y.id === hb.dataset.fcHist); if (!x) return;
      Object.assign(fcS, { view: 'hist', biz: x.biz, bizName: x.name.replace(/\s*\d+\s*(호|차년도|차|기)$/, ''), hq: '', horg: '', hroute: '', hkind: '', hsp: '' });
      fcDraw(true); root.querySelector('#fc-view').scrollIntoView({ block: 'start' }); return;
    }
    const fb = t.closest('[data-fc-st], [data-fc-pef], [data-fc-cogp], [data-fc-path], [data-fc-hroute], [data-fc-hkind], [data-fc-hsp], [data-fc-hchk], [data-fc-biz], [data-fc-hgrp], [data-fc-hstg], [data-fc-cst], [data-fc-grp]');
    if (fb) {
      const k = ['st', 'pef', 'cogp', 'path', 'hroute', 'hkind', 'hsp', 'hchk', 'biz', 'hgrp', 'hstg', 'cst', 'grp'].find((y) => `fc${y[0].toUpperCase()}${y.slice(1)}` in fb.dataset);
      fcS[k] = fb.dataset[`fc${k[0].toUpperCase()}${k.slice(1)}`];
      root.querySelectorAll(`[data-fc-${k}]`).forEach((b) => { b.classList.toggle('on', b === fb); b.setAttribute('aria-pressed', b === fb); });
      if (k === 'biz' && !fcS.biz && fcS.scr === 'sp') fcS.hsp = 'main';
      fcDraw(k === 'biz' || k === 'hgrp'); return; // 묶음을 바꾸면 정렬 상자를 넣고 빼려고 필터 줄도 다시
    }
    const pq = t.closest('[data-fc-hq]');
    if (pq) { fcS.hq = pq.dataset.fcHq; fcS.biz = ''; fcDraw(true); fcS.host?.querySelector('#fc-view')?.scrollIntoView({ block: 'start' }); return; } // 상위 운용기관 이름 → 그 이름이 GP·상위 운용기관으로 나온 이력 모두
    const hb2 = t.closest('[data-fc-hb]');
    if (hb2) { const k = hb2.dataset.fcHb; if (fcHOpen(k)) { fcS.hopen.delete(k); fcS.hclose.add(k); } else { fcS.hopen.add(k); fcS.hclose.delete(k); } fcDraw(); return; }
    const ha = t.closest('[data-fc-hall]');
    if (ha) { const ks = fcS.hkeys || []; if (ha.dataset.fcHall === 'open') ks.forEach((k) => { fcS.hopen.add(k); fcS.hclose.delete(k); }); else ks.forEach((k) => { fcS.hopen.delete(k); fcS.hclose.add(k); }); fcDraw(); return; }
    const mk = t.closest('[data-fc-ok], [data-fc-drop], [data-fc-undo], [data-fc-edit], [data-fc-save], [data-fc-cancel]');
    if (mk) { fcMarkClick(mk); return; }
    const xb = t.closest('#fc-xlsx'); if (xb) { xoRun(xb, fcXlsx); return; }
    if (t.closest('#fc-ref')) { fcLoad(true).then(() => fcDraw(true)).catch((e) => toast(e.message)); return; }
    if (t.closest('a, input, select, .ipo-detail, .rd-static')) return;
    const prow = t.closest('.ipo-row[data-pid]'), pt = prow && fcPartList().find((y) => y.id === prow.dataset.pid);
    if (pt) { // 분야별 줄 펼치기
      if (fcS.open.has(pt.id)) fcS.open.delete(pt.id); else fcS.open.add(pt.id);
      const fk = fcFKey(prow); prow.outerHTML = fcPartRow(pt);
      if (fk) fcFBack([...root.querySelectorAll('.ipo-row[data-pid]')].find((r) => r.dataset.pid === pt.id), fk);
      return;
    }
    const crow = t.closest('.ipo-row[data-cid]'), c = crow && fcS.data?.calls.find((y) => y.id === crow.dataset.cid);
    if (c) { // 분야 전체 공고 줄 펼치기
      if (fcS.open.has(c.id)) fcS.open.delete(c.id); else fcS.open.add(c.id);
      const fk = fcFKey(crow); crow.outerHTML = fcCallRow(c);
      if (fk) fcFBack([...root.querySelectorAll('.ipo-row[data-cid]')].find((r) => r.dataset.cid === c.id), fk);
      return;
    }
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
    if (ev.target.id === 'fc-ord') { fcS.ord = ev.target.value === 'new' ? 'new' : 'due'; fcDraw(); }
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

/* 엑셀: 화면 필터와 상관없이 전체(엑셀 자동 필터로 다시 거름). 선정 이력은 팀이 제외한 줄만 빼고, 자동으로 읽은 줄은 확인 상태 열로 구분 */
const fcEokOf = (t) => { const v = fcParseEok(fcStr(t).split('(')[0]); return Number.isFinite(v) ? v : null; };
const fcLead = (t) => (/^\d{4}-\d{2}(-\d{2})?/.exec(fcStr(t)) || [''])[0];
const fcChkTxt0 = (h) => (!h.auto ? '' : h.chk === 'wait' ? '확인 전' : `${h.fixed ? '고쳐서 확정' : '확인'}${h.by ? ` ${h.by}` : ''}${h.at ? ` ${h.at.slice(0, 10)}` : ''}`);
const fcChkTxt = (h) => (h.partial && h.chk !== 'ok' ? [fcChkTxt0(h) || '확인 전', '기사 일부 명단'].filter((v, i, a) => a.indexOf(v) === i).join(', ') : fcChkTxt0(h));
async function fcXlsx() {
  await fcLoad();
  const d = fcS.data; if (!d) throw new Error('아직 올라온 출자사업 자료가 없습니다');
  const sv = Object.fromEntries(FC_KEYS.map((k) => [k, fcS[k]]));
  FC_KEYS.filter((k) => !['view', 'hord', 'hgrp', 'grp', 'ord'].includes(k)).forEach((k) => { fcS[k] = ''; });
  let items, hist, calls, parts;
  try { items = fcList(); hist = fcHistList(); calls = fcCallList(); parts = fcPartList(); } finally { Object.assign(fcS, sv); }
  hist = hist.slice().sort((a, b) => b.date.localeCompare(a.date) || a.org.localeCompare(b.org, 'ko') || a.name.localeCompare(b.name, 'ko') || a.round.localeCompare(b.round, 'ko'));
  const stg = hist.some((h) => h.stage || h.fieldCnt);
  const sheets = [
    { name: '우주·방산 공고', cols: [{ h: '공고일', w: 11, t: 'd' }, { h: '공고일 기준', w: 24 }, { h: '출자기관', w: 24 }, { h: '사업명', w: 32 }, { h: '분야', w: 18 }, { h: '연도', w: 8, t: 'd' }, { h: '출자액(억)', w: 12, t: 'n' }, { h: '출자액 원문', w: 28 }, { h: '펀드 결성액(억)', w: 14, t: 'n' }, { h: '결성액 원문', w: 28 },
      { h: '선정 GP', w: 28 }, { h: '지원 자격', w: 48 }, { h: 'PEF', w: 10 }, { h: 'Co-GP', w: 10 }, { h: '상태', w: 10 }, { h: '접수 시기', w: 11, t: 'd' }, { h: '추정', w: 6 }, { h: '다음 공고', w: 24 }, { h: '우리 경로', w: 18 }, { h: '준비할 것', w: 36 }, { h: '지난 선정 이력(건)', w: 12, t: 'n' }, { h: '원문', w: 36, t: 'u' }],
      rows: items.map((x) => [x.post, x.postNote, x.org, x.name, x.field, x.year, fcEokOf(x.amt), x.amt, fcEokOf(x.size), x.size, x.gp, x.elig, x.pef, x.cogp, x.st, x.key, x.est ? '추정' : '', x.next, x.path, x.todo, x.hn || null,
        x.url ? { text: x.url.replace(/^https?:\/\/(www\.)?/, ''), url: x.url } : x.doc ? `04. 펀드 결성\\원문\\${x.doc}` : '']) },
    ...(d.hasCalls ? [{ name: '전체 출자 공고', cols: [{ h: '공고일', w: 11, t: 'd' }, { h: '출자기관', w: 22 }, { h: '공고', w: 60, t: 'u' }, { h: '분야', w: 28 }, { h: '출자 규모', w: 14 }, { h: '접수 마감', w: 11, t: 'd' }, { h: '상태', w: 12 },
      { h: 'PEF', w: 10 }, { h: 'Co-GP', w: 10 }, { h: '지원 자격', w: 48 }, { h: '공고문 근거', w: 60 }, { h: '우주·방산·딥테크', w: 14 }, { h: '원천', w: 24 }],
      rows: calls.map((c) => [c.date, c.org, { text: c.title, url: c.url }, c.fields, c.amt, c.due, FC_CST_L[fcCallSt(c)], c.pef, c.cogp, c.elig, c.quote, c.tags.join(', '), c.src]) },
    { name: '분야별 투자 조건', cols: [{ h: '공고일', w: 11, t: 'd' }, { h: '접수 마감', w: 11, t: 'd' }, { h: '상태', w: 12 }, { h: '출자기관', w: 22 }, { h: '공고', w: 50, t: 'u' }, { h: '분야', w: 24 }, { h: '주목적 투자 대상', w: 56 }, { h: '주목적 비율', w: 24 }, { h: '출자액', w: 14 }, { h: '결성 목표', w: 14 }, { h: '선정 수', w: 9 }, { h: '조합당', w: 32 }, { h: '투자기간', w: 16 }, { h: '존속기간', w: 16 }, { h: '조합 형태', w: 40 }, { h: 'PEF', w: 10 }, { h: 'Co-GP', w: 10 }],
      rows: parts.map((t) => [t.c.date, t.c.due, FC_CST_L[fcCallSt(t.c)], t.c.org, { text: t.c.title, url: t.c.url }, t.name, t.purpose, t.ratio, fcPartAmt(t), t.size, t.n, t.per, t.invest, t.life, t.form, t.pef, t.cogp]) }] : []),
    { name: '2027 일정', cols: [{ h: '출자기관', w: 24 }, { h: '사업', w: 36 }, { h: '2027 예상 시기', w: 13, t: 'd' }, { h: '2027 예상 원문', w: 24 }, { h: '2026 실제', w: 13, t: 'd' }, { h: '우리 경로', w: 18 }],
      rows: d.plan.map((x) => [x.org, x.name, fcLead(x.exp), x.exp, x.prev, x.path]) },
    { name: '새 공고', cols: [{ h: '공고일', w: 11, t: 'd' }, { h: '제목', w: 64, t: 'u' }, { h: '원천', w: 24 }, { h: '구분', w: 12 }, { h: '관련 분야', w: 18 }],
      rows: d.scan.map((x) => [x.date, { text: x.title, url: x.url }, x.src, x.cat, x.sector]) },
    { name: '선정 이력', cols: [{ h: '발표일', w: 11, t: 'd' }, { h: '출자기관', w: 24 }, { h: '사업', w: 34 }, { h: '회차', w: 14 }, { h: '분야·리그', w: 18 }, { h: '경로', w: 11 }, { h: '상위 운용기관', w: 18 }, { h: '선정 GP', w: 24 }, { h: 'Co-GP', w: 20 },
      { h: '출자 약정(억)', w: 12, t: 'n' }, { h: '결성 목표(억)', w: 12, t: 'n' }, { h: '운용사 유형', w: 11 }, { h: '우주·방산', w: 10 }, ...(stg ? [{ h: '단계', w: 11 }, { h: '탈락 단계', w: 10 }, { h: '분야 경쟁', w: 12 }] : []), { h: '자료', w: 16 }, { h: '확인 상태', w: 22 }, { h: '비고', w: 36 }, { h: '원문', w: 36, t: 'u' }],
      rows: hist.map((h) => [h.date, h.org, h.name, h.round, h.field, h.path, h.parent, h.gp, h.cogp, h.amt, h.size, h.kind, h.spv || (h.sp ? '관련' : ''), ...(stg ? [h.stage || '선정', h.stage === '탈락' ? h.dropAt || '확인 불가' : '', h.fieldCnt] : []), h.auto ? '선정 결과 공고' : '정리본',
        fcChkTxt(h), [h.note, h.auto ? [h.title, h.file && `첨부 ${h.file}`].filter(Boolean).join(', ') : ''].filter(Boolean).join(' / '), h.url ? { text: h.url.replace(/^https?:\/\/(www\.)?/, ''), url: h.url } : '']) },
    { name: '운용사별', cols: [{ h: '운용사', w: 26 }, { h: '선정 횟수', w: 10, t: 'n' }, { h: 'GP로', w: 8, t: 'n' }, { h: 'Co-GP로', w: 9, t: 'n' }, { h: '최근 선정일', w: 12, t: 'd' }, { h: '첫 선정일', w: 12, t: 'd' }, { h: '출자 약정 합계(억)', w: 16, t: 'n' }, { h: '사업 수', w: 8, t: 'n' }, { h: '출자기관', w: 40 }, { h: '사업', w: 60 }],
      rows: fcGpGroups(hist).filter((g) => g.n).map((g) => [g.title, g.n, g.gp, g.co, g.date, g.first, g.amt || null, g.biz.size, [...g.orgs].filter(Boolean).join(', '), [...g.biz].join(', ')]) },
  ];
  if (d.cg) {
    const u = (x) => (x.url ? { text: x.url, url: x.url } : '');
    sheets.push({ name: 'Co-GP 제안 대상', cols: [{ h: '구분', w: 10 }, { h: 'GP', w: 24 }, { h: 'Co-GP', w: 20 }, { h: '사업', w: 34 }, { h: '분야', w: 18 }, { h: '단계', w: 11 }, { h: '경쟁', w: 12 }, { h: '2년 신청', w: 9, t: 'n' }, { h: '2년 탈락', w: 9, t: 'n' }, { h: '2년 선정', w: 9, t: 'n' },
      { h: '운용 조합 수', w: 11, t: 'n' }, { h: '결성총액(억)', w: 12, t: 'n' }, { h: '겹치는 분야', w: 16 }, { h: '확인', w: 8 }, { h: '날짜', w: 11, t: 'd' }, { h: '공고 주소', w: 48, t: 'u' }, { h: '눈여겨볼 점', w: 40 }],
      rows: [...fcCgDrops(d.cg).map((x) => ['탈락 GP', x.gp, x.cogp, x.name, x.field, fcCgStg(x), x.fieldCnt, x.tries2y, x.drops2y, x.wins2y, x.funds, x.fundSize, x.tags.join(', '), x.partial ? '확인 전' : '', x.date, u(x), '']),
        ...fcCgNew(d.cg).map((x) => ['신생 GP', x.gp, x.cogp, x.name, x.field, '최종 선정', '', null, null, null, x.funds, x.fundSize, x.tags.join(', '), '', x.date, u(x), x.why])] });
  }
  if (d.histManual.length) sheets.push({ name: '수동 입력 필요', cols: [{ h: '발표일', w: 11, t: 'd' }, { h: '선정 결과 공고', w: 56, t: 'u' }, { h: '원천', w: 24 }, { h: '사유', w: 24 }, { h: '첨부', w: 40, t: 'u' }],
    rows: d.histManual.map((x) => [x.date, { text: x.title, url: x.url }, x.src, x.why, x.files[0] ? { text: x.files[0].name || '첨부', url: x.files[0].url } : '']) });
  await xoSave('우주항공 출자사업', sheets);
}

/* ---------- 우주·방산 분석(data/fund_space.json) ----------
   {asof, kpi: [{label, value, sub}], sections: [{id, title, sub, blocks}], sources: [{title, org, date, url}]}. 장마다 한 줄(제목과 결론)로 접어 두고 누르면 도표와 글이 펼쳐짐. 그리기는 indrep.js(산업보고서와 같은 형식) */
async function fcSpRead() {
  try {
    const r = await STORE.readText(FC_SP_FILE); if (!r.text) return null;
    const x = JSON.parse(r.text), sec = fcArr(x?.sections).filter((s) => Array.isArray(s.blocks) && s.blocks.length);
    return sec.length ? { asof: fcStr(x.asof).slice(0, 10), kpi: fcArr(x.kpi), sec, src: fcArr(x.sources) } : null;
  } catch { return null; } // 없거나 깨져도 아래 공고 목록은 그대로
}
function fcSpHtml(d) {
  const ids = irPrep(d.sec);
  if (!fcS.spAt) { fcS.spAt = 1; ACC.add(`fcsp:${fcStr(d.sec[0].id)}`); } // 처음에는 첫 장의 도표를 펼쳐 둠
  const src = d.src.map((x) => `<li>${fcHttp(x.url) ? fcLinkA(fcHttp(x.url), fcStr(x.title)) : esc(fcStr(x.title))}<span class="muted">${esc([fcStr(x.org), fcStr(x.date)].filter(Boolean).join(', '))}</span></li>`).join('');
  return `<section class="card fc-an"><div class="card-head"><h2>우주·방산 출자사업 분석</h2>${d.asof ? `<span class="meta">${esc(yymd(d.asof))} 기준</span>` : ''}</div>
    ${d.kpi.length ? `<div class="fc-kpi">${d.kpi.map((k) => `<div><span class="l">${esc(fcStr(k.label))}</span><b>${esc(fcStr(k.value))}</b><span class="s">${esc(fcStr(k.sub))}</span></div>`).join('')}</div>` : ''}
    <div class="fc-secs">${d.sec.map((s) => accRow(`fcsp:${fcStr(s.id)}`, `<b>${esc(fcStr(s.title))}</b>${s.sub ? `<small>${esc(fcStr(s.sub))}</small>` : ''}`, irSection({ ...s, sub: '' }, ids))).join('')}${src ? accRow('fcsp:src', `<b>출처</b><small>${d.src.length}건</small>`, `<ul class="fc-srcs">${src}</ul>`) : ''}</div></section>`;
}
async function fcSpDraw(host) {
  fcS.sp = await fcSpRead();
  const el = host.querySelector('#fc-an'); if (!el || fcS.host !== host || !fcS.sp || typeof irPrep !== 'function') return;
  el.innerHTML = fcSpHtml(fcS.sp); irBind(el.firstElementChild);
  el.addEventListener('click', (ev) => { // 접힌 장의 도표 번호를 누르면 그 장을 펼침
    const g = ev.target.closest('[data-ir-go]'), f = g && el.querySelector(`#ir-f${g.dataset.irGo}`), dt = f?.closest('details'); if (dt && !dt.open) { dt.open = true; requestAnimationFrame(() => f.scrollIntoView({ behavior: 'smooth', block: 'center' })); }
  });
}

async function renderFund(host, scr = 'fund') {
  fcScr(scr); fcS.host = host; fcS.err = '';
  host.innerHTML = `<div class="ipo-page rd-page fc-page" id="fc-root">
    ${scr === 'sp' ? '<div id="fc-an"></div>' : ''}
    <div class="ipo-top fc-top"><div id="fc-view">${fcViewHtml()}</div><span class="fc-asof" id="fc-asof"></span>${infoBtn(scr === 'sp' ? 'deals/fspace' : 'deals/fund')}
      <button class="btn ghost" type="button" id="fc-xlsx">${ico('file', 'sm')}엑셀 다운로드</button>
      <button class="btn ghost" type="button" id="fc-ref">${ico('refresh', 'sm')}새로고침</button></div>
    <section class="card ipo-card" id="fc-card"><div id="fc-filter">${fcFilterHtml()}</div><div class="ipo-body" id="fc-body"><div class="empty">불러오는 중…</div></div></section>
    <div id="fc-co" hidden><div id="fc-cg"></div><div id="fc-case"></div></div></div>`;
  fcBind(host.querySelector('#fc-root'));
  if (scr === 'sp') fcSpDraw(host);
  try { await fcLoad(); } catch (e) { fcS.err = e.message; }
  if (fcS.host === host && host.isConnected) fcDraw(true);
}
// 펀드·출자 › 우주·방산(#deals/fspace, app.js DEAL_SCREENS)
const renderFundSpace = (host) => renderFund(host, 'sp');

const FC_INFO_HIST = [
  '선정 이력은 어느 출자기관의 어느 사업을 어느 GP가 가져갔는지 출자사업 회차별로 묶은 것입니다. 회차마다 접혀 있고, 누르면 선정된 GP가 펼쳐집니다. 모펀드를 거친 사업은 상위 운용기관 아래에 자펀드 GP가 들여써져 있습니다.',
  'GP 이름으로 찾거나 공고에서 선정 이력을 눌러 들어오면 걸린 회차가 펼쳐진 채로 보입니다. 확인 상태를 확인 전으로 골랐을 때도 같습니다.',
  '선정 이력은 회차별, 사업별, 연도별, 운용사별로 묶어 볼 수 있습니다. 운용사별은 선정 GP와 Co-GP를 같은 운용사로 모아 선정 횟수가 많은 순이고, 묶음 머리에 최근 선정일과 GP로 받은 출자 약정 합계가 있습니다.',
  '단계 결과가 나온 사업은 GP 옆에 접수, 1차 통과, 서류 탈락, 본심 탈락, 최종 선정이 붙습니다. 서류심사 공지가 없던 사업의 탈락은 탈락으로만 나오고, 확인 전은 기사에 일부 명단만 나온 줄입니다. 분야 칸의 9→5→2는 그 분야의 접수, 서류 통과, 최종 선정 수입니다. 선정 횟수와 선정 GP 수는 최종 선정만 셉니다.',
];
const FC_INFO_XLSX = ['엑셀', [
  '화면 필터와 상관없이 전체를 받습니다. 시트는 우주·방산 공고, 전체 출자 공고, 분야별 투자 조건, 2027 일정, 새 공고, 선정 이력, 운용사별, Co-GP 제안 대상, 수동 입력 필요입니다. 머리글에 자동 필터가 걸려 있어 엑셀에서 다시 거를 수 있습니다.',
  '선정 이력에서 팀이 제외한 줄은 빠지고, 선정 결과 공고에서 자동으로 읽은 줄은 확인 상태 열에 확인 전, 확인, 고쳐서 확정으로 나옵니다.',
]];
TAB_INFO['deals/fund'] = {
  title: '출자사업',
  asof: '한국벤처투자, 한국성장금융, 산업은행, 국민성장펀드, 수출입은행, IBK의 출자 게시판과 교직원공제회, 행정공제회, 국민연금, 금융투자협회 공고 게시판. 새 공고는 금융위, 우주항공청, 방위사업청, 과기정통부 게시판까지(매주 월요일 갱신)',
  rows: [
    ['무엇인가', [
      '출자기관과 공제회, 연기금 게시판에 최근 1년 동안 올라온 출자 공고 전부입니다. 여러 게시판에 같은 공고가 오르면 하나만 남깁니다.',
      '공고일은 원문이 게시판에 올라온 날입니다. 올라온 지 14일이 안 된 공고에는 새 공고가 붙습니다.',
      'PEF와 Co-GP, 접수 마감, 분야, 규모는 공고문 첨부의 지원 자격 문장을 AI가 읽어 낸 값이고, 펼치면 근거 문장이 있습니다. 벤처투자조합만 받는 사업은 기관전용 PEF GP인 우리가 GP로 들어갈 수 없어 불가로 나옵니다.',
      '출자액은 출자기관이 내는 돈이고 결성 목표는 민간 자금까지 합친 펀드 크기입니다. 공고문에 없는 값은 비워 두었습니다.',
    ]],
    ['어떻게 보나', [
      '분야별은 공고 아래에 그 공고의 분야나 리그를 한 줄씩 들여 적은 것이고, 공고별은 공고만 한 줄씩입니다. 줄을 누르면 투자 대상과 비율, 투자기간, 첨부가 나옵니다.',
      '정렬은 접수 마감순과 최신 공고순입니다. 접수 마감순은 접수 중, 마감일 확인 불가, 마감으로 나눠 보이고 마감된 공고는 흐리게 나옵니다.',
      '필터를 누르면 상태, PEF, Co-GP로 거를 수 있습니다. Co-GP는 처음에 불가를 뺀 가능과 확인 필요만 보입니다.',
      '새 공고는 원천 게시판에서 받은 최근 90일 공고(선정 결과 제외), 2027 일정은 출자기관별 예상 시기와 지난해 실제 시기입니다.',
      'Co-GP 보기에는 제안 대상과 첫 블라인드 사례가 있습니다. 제안 대상은 최근 12개월 출자사업에서 떨어진 GP와 새로 선정된 신생 GP이고 우주, 방산, 딥테크 분야가 겹치는 GP가 먼저 나옵니다. 첫 블라인드 사례는 신생 운용사가 다른 운용사와 짝을 지어 첫 블라인드 펀드를 만든 사례입니다. 규모 옆 목표는 결성액이 아니라 목표나 최소 결성액이라는 뜻이고, 회색 줄은 비교용 단독 사례입니다. 전체 보기는 팀 파일함 _웍스/Co-GP 사례의 원문 노트 pdf를 엽니다.',
      ...FC_INFO_HIST,
    ]],
    FC_INFO_XLSX,
  ],
};
TAB_INFO['deals/fspace'] = {
  title: '우주·방산 출자사업',
  asof: '트래커 04. 펀드 결성\\우주항공 출자사업 트래커 엑셀, 근거 같은 폴더 우주항공 펀드 출자 리서치 노트',
  rows: [
    ['무엇인가', [
      '위는 우주와 방산 출자사업 분석입니다. 출자 규모, 출자기관과 일정, 선정 운용사와 경쟁률, 출자 조건, 참여 경로 순이고 줄을 누르면 도표와 근거가 펼쳐집니다.',
      '아래 공고는 우주항공과 방산 쪽 펀드 출자사업(모태펀드, 국민성장펀드, 성장금융, 방사청, 과기정통부, 지역 모펀드, 공제회)을 한 목록으로 모은 것입니다.',
      '공고일은 게시판 게시일, 받아 둔 공고문, 기사로 확인한 날입니다. 공고가 아직 없거나 날짜를 확인하지 못한 사업은 비워 두었습니다. 여러 차수를 한 줄로 적은 사업은 가장 최근 공고일이고 기준은 펼친 칸에 있습니다.',
      '접수 시기 옆 추정은 지난해 일정으로 짐작한 값입니다.',
    ]],
    ['어떻게 보나', [
      '공고는 접수 시기순(예정, 수시, 확인 불가, 완료 순)이고 최신 공고순으로 바꿀 수 있습니다. 필터에서 우리 경로가 직접, Co-GP, 프로젝트, 매칭, 공동투자인 사업을 우리 길 있음으로 거를 수 있습니다.',
      '선정 이력은 우주나 방산이 주목적인 사업만 먼저 보이고, 일부 포함까지를 누르면 분야에 우주나 방산이 들어 있는 사업도 나옵니다.',
      ...FC_INFO_HIST,
    ]],
    FC_INFO_XLSX,
  ],
};
