/* SPACE WORKS — 딜소싱 › 팩트시트: 행사 참가기업 등 따로 조사한 회사별 PE 딜소싱 Fact Sheet 보기
   데이터: 팀 파일함 '_웍스/팩트시트/factsheets.json'(+ img/<no>_<n>.jpg) — 팀원이면 누구나 읽는다(읽기 전용 화면).
   만드는 곳: 스페이스인베\05. 딜소싱\02. 행사·IR\K-Beauty Expo 2026\build_factsheets.py (엑셀과 같은 자료로 한 번에 만든다).
   엑셀 원본: 팀 파일함 '05. 딜소싱/02. 행사·IR/01. K-Beauty Expo 2026/<xlsx>'(11/18 옮김, 11/26 폴더 번호).
   진입: renderFacts(host) — host 안에만 그린다. 다른 화면에서 한 회사를 펼칠 때: factsFocus(no).
   app.js 전역($, esc, pad, ico, toast, G, CFG, openSheet, TAB_INFO, infoBtn)과 ipo.css(목록·상자 클래스), pipeline.js 의 pipeAdd·pipeHas(있을 때만)를 쓴다. */

const FS_DIR = '_웍스/팩트시트';
const FS_TTL = 10 * 60000;
// 칩 묶음(묶음끼리는 함께 걸림). 값 = [키, 이름, 통과 조건]. 요청자 묶음은 자료에서 만든다(fsWhoList). 매출·영업이익·매출 성장은 공용 슬라이더(filt.js, 2026-11-24)
const fsInvested = (x) => x.rounds.length > 0 || x.total > 0;
const FS_FG = [
  ['stg', '투자 단계', [['', '전체'], ['none', '외부 투자 없음', (x) => !fsInvested(x)], ['inv', '투자 이력 있음', fsInvested], ['sale', '매각 추진', (x) => /매각/.test(x.stage)],
    ['ipo', 'IPO 준비', (x) => /IPO|상장 ?준비|주관사/i.test(x.stage)], ['own', 'PE·SI 보유', (x) => /PEF?\b|SI\b|자회사|계열|편입|바이아웃/.test(x.stage) && !/없음|미확인/.test(x.stage)]]],
];
const FS_SORTS = [['req', '최신 요청순'], ['rev', '최근 매출순'], ['total', '누적 투자순'], ['op', '영업이익순'], ['grow', '매출 성장률순'], ['opm', '영업이익률순'], ['no', '목록 번호순']];
const FS_EXPO = '엑스포 목록'; // K-Beauty Expo 2026 목록에서 온 회사의 요청자 칸
// 테마(2026-11-24 사용자 "팩트시트에 방산/항공우주 테마로 하나"): 요청 기록·팩트시트의 theme(fs_req.py THEMES 자동 요청), 엑스포 목록 회사는 K-Beauty. 묶음 단추 말고 필터로만
const FS_KB_THEME = 'K-Beauty';
const FS_TABS = [['inv', '투자유치·컨택'], ['ov', '개요'], ['biz', '사업·브랜드'], ['prod', '제품'], ['fin', '재무·주주'], ['view', '투자 판단']];
// 필터 상태. 11/24 칩 → 슬라이더: 옛 칩 값('pos'·'neg' 등 숫자가 아닌 것, opm)은 버린다
function fsFlInit() {
  const v = { thm: '', rev: '', op: '', opMode: 'a', gr: '', nn: '', stg: '', who: '', ...viewGet('fs.fl', {}) };
  delete v.opm;
  ['rev', 'gr'].forEach((k) => { if (v[k] && !Number.isFinite(+v[k])) v[k] = ''; });
  return v;
}
const fsS = { data: null, at: 0, loading: null, q: viewGet('fs.q', ''), fl: fsFlInit(), sort: viewGet('fs.sort2', 'req'), tab: viewGet('fs.tab', 'inv'), solo: false, miss: [], memo: [], src: null, focus: null, host: null, imgs: new Map() };

TAB_INFO['deals/facts'] = { title: '팩트시트', asof: '딜소싱 각 화면에서 요청한 회사와 K-Beauty Expo 2026 참가기업 목록(2026-11-06, 대표님이 고른 40곳)', rows: [
  ['무엇인가', '팩트시트를 요청한 회사와 엑스포 목록 회사를 공통 양식(PE 딜소싱 Fact Sheet)으로 한 장씩 조사한 자료입니다.'],
  ['왜 보나', '컨택 전에 회사가 무엇을 하고, 얼마나 벌고, 누가 지분을 갖고 있으며, 누구에게 어떻게 연락할지를 한 화면에서 봅니다.'],
  ['어떻게 보나', [
    '기본은 최신 요청순입니다. 요청 칸에 요청한 사람과 날짜가 나오고, 엑스포 목록 회사는 목록 작성일(2026-11-06)로 뒤에 옵니다. 파이프라인에 올린 딜은 자동으로 요청되어 \'파이프라인 자동\'으로 나옵니다.',
    '테마는 직접 요청(사람이 요청한 회사), K-Beauty(엑스포 목록), 방산·항공우주, 보안입니다. 산업 리서치의 주목 기업은 요청자 \'산업 리서치 자동\'으로 팩트시트가 요청됩니다. 투자 라운드에서 방산·항공우주로 분류된 회사는 새로 걸릴 때마다 요청자 \'방산 테마 자동\'으로 팩트시트가 요청됩니다.',
    '줄 오른쪽 별은 관심 표시입니다. 별 옆 \'관심 없음\'(폰에서는 팩트시트 화면 위 \'더 보기\' 안)을 누르면 내 화면에서만 목록 맨 아래 접힌 묶음으로 내려가고, 딜소싱 탭에서 같은 회사에 누른 표시도 그대로 보입니다.',
    '조건은 테마, 최근 매출, 영업이익(금액 또는 이익률), 매출 성장(최근 2년 연평균), 투자 단계, 요청자이고 함께 걸립니다. 매출이나 이익 조건을 걸면 값이 없는 회사는 빠지고, 추가 조건의 값 없는 회사 포함을 켜면 남습니다. 매출은 가장 최근 연간 실적이고, 2025년이 아니면 연도를 같이 적었습니다.',
    '회사를 누르면 그 회사 팩트시트가 브라우저 새 탭으로 열리고, 첫 칸에 이전 투자유치 히스토리(VC·PE·정책금융·메자닌)와 컨택 방법이 나옵니다. 이어서 개요·사업·브랜드·제품·재무·주주·투자 판단 칸이 있습니다.',
    '목록의 \'현재 투자 단계\'는 지금 지분·투자 상태이고, \'누적 투자\'는 외부 투자자가 신주·메자닌(RCPS·CB·BW)으로 넣은 돈의 합입니다. 창업자·가족 증자, 구주 거래, 경영권 인수 대금은 더하지 않고 단계에 적었습니다. 목록의 업종과 투자 단계는 줄인 값이고 전체 글과 출처는 팩트시트에 있습니다.',
    '요청한 회사는 매일 11:00·16:00에 처리되고, 처리 전에는 투자 단계 칸에 처리 시각이 나옵니다. 팩트시트를 열면 원래 화면으로 가는 링크와 다시 요청 단추가 있습니다.',
    '회사 이름 옆 \'PDF n\'은 회사 홈페이지에서 받은 회사소개서·브로슈어·카탈로그가 있다는 표시이고, 팩트시트의 \'투자유치·컨택\' 칸에서 엽니다. 엑스포 목록 40곳의 회사별 엑셀은 팀 파일함 05. 딜소싱/02. 행사·IR/01. K-Beauty Expo 2026에 있습니다.',
    '재무는 DART 감사보고서, 사람인(NICE), IR 값이고 단위는 억원입니다. \'확인 필요\'는 공개 자료로 확인하지 못한 칸입니다.',
    '글 끝의 출처를 누르면 그 기사나 자료가 새 탭으로 열립니다. 사업 칸의 매출 구성은 사업영역별 매출과 비중입니다.',
    '제품 칸의 사진은 회사 홈페이지에서 먼저 찾고, 없으면 올리브영, 무신사, 쿠팡 같은 판매처 사진을 씁니다. 사진 아래 괄호가 출처입니다. 엑셀에도 같은 사진이 들어갑니다.',
    '기사 칸에는 최근 5년 동안 제목에 회사 이름이 나온 기사가 최신순으로 있습니다. 같은 내용을 여러 매체가 쓴 기사는 한 줄로 묶고 \'외 n건\'으로 적었습니다. 매일 11:00·16:00에 새 기사를 더합니다. 가칭으로 진행하는 딜은 기사를 찾지 않습니다.',
    '모회사와 함께 쓰는 텔레그램 방에서 그 회사 얘기가 나오면 투자 판단 아래에 모회사 의견 칸이 생깁니다. 날짜, 말한 분, 요지가 보이고 원문을 펼쳐 볼 수 있습니다.',
    '엑셀 다운로드는 지금 거른 목록을 보이는 순서대로 팀 파일함 팩트시트 엑셀과 같은 양식(요약 시트와 회사별 시트)으로 받습니다. 요청자를 고르면 파일 이름에 요청자가 붙고, 아직 만들어지지 않은 팩트시트는 빠집니다. 회사 하나만 받을 때는 팩트시트 화면 위 엑셀을 누릅니다.',
  ]],
  ['그래서 할 일', [
    '볼 회사는 \'파이프라인에 올리기\'로 넘겨 단계와 다음 할 일을 관리합니다.',
    '주주 현황이 \'확인 필요\'인 회사는 미팅 전에 법인등기부와 감사보고서 주석으로 확인합니다.',
  ]],
] };

/* ---------- 데이터 ---------- */
const fsUrl = (rel) => `/drives/${CFG.teamDrive}/root:/${rel.split('/').map(encodeURIComponent).join('/')}:`;
function fsLoad(force) {
  if (!force && fsS.at && Date.now() - fsS.at < FS_TTL) return Promise.resolve();
  if (!fsS.loading) {
    fsS.loading = (async () => {
      let d;
      try { d = JSON.parse(await G.get(`${fsUrl(`${FS_DIR}/factsheets.json`)}/content`, { type: 'text' }) || 'null'); }
      catch (e) { if (e.status === 404) d = null; else if (e instanceof SyntaxError) throw new Error('팩트시트 자료 형식이 올바르지 않습니다'); else throw e; }
      if (d && (typeof d !== 'object' || !Array.isArray(d.items))) throw new Error('팩트시트 자료 형식이 올바르지 않습니다');
      if (d) d.items = d.items.filter((x) => x && typeof x === 'object' && x.no != null && x.name).map(fsNorm);
      fsS.data = d; fsS.at = Date.now();
    })().finally(() => { fsS.loading = null; });
  }
  return fsS.loading;
}

function fsNorm(x) {
  const f = x.fin || {}, v = (y, i) => { const n = (f[y] || [])[i]; return typeof n === 'number' ? n : null; };
  const r23 = v('2023', 0), r24 = v('2024', 0), r25 = v('2025', 0), o25 = v('2025', 1);
  const cagr = r23 > 0 && r25 > 0 ? (r25 / r23) ** 0.5 - 1 : r24 > 0 && r25 > 0 ? r25 / r24 - 1 : null;
  const top = (x.shareholders?.rows || [])[0] || {}, inv = x.invest && typeof x.invest === 'object' ? x.invest : {};
  const rounds = Array.isArray(inv.rounds) ? inv.rounds.filter((r) => r && typeof r === 'object') : [];
  const ir = Array.isArray(x.ir) ? x.ir.filter((o) => o && typeof o === 'object') : [];
  const stage = typeof inv.stage === 'string' ? inv.stage : '', total = typeof inv.total === 'number' ? inv.total : null;
  return { ...x, key: String(x.no), r25, o25, opm: r25 > 0 && o25 != null ? o25 / r25 : null, cagr, top, inv, rounds, ir, stage, total,
    _q: [x.name, x.title, x.eng, x.booth, x.overview?.['산업군 / 섹터'], x.overview?.['대표자'], x.business?.['주요 제품'], top.name, stage, inv.summary, inv.current_fi, rounds.map((r) => r.investors).join(' ')].join(' ').toLowerCase() };
}

/* ---------- 표시 형식 ---------- */
const fsEok = (v) => (v == null ? '–' : `${Number(v).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}억`);
const fsPct = (r, sign) => (r == null ? '–' : `${sign && r > 0 ? '+' : ''}${(r * 100).toFixed(1)}%`);
const fsOpm = (x) => (x.o25 != null && x.o25 < 0 ? '적자' : fsPct(x.opm)); // 12/18 사용자: 영업적자면 % 대신 '적자'
const fsTotal = (v) => (v == null ? '–' : v === 0 ? '없음' : fsEok(v)); // 누적 투자: 0 = 외부 투자 없음
const fsT = (s, tail = '') => { const v = Array.isArray(s) ? s.filter((x) => x != null && x !== '').join(' ') : s; return fsS.solo ? fsTSolo(v, tail) : fsTLine(v) + tail; };
/* 출처 링크(2026-12-04 사용자 "기사 있는 거 클릭하면 그 기사로"): 팩트시트 sources [{label, url}](fs_req.py). 한 회사를 그리는 동안 fsS.src에 담고
   글 속 '[라벨]'이 있으면 새 탭 링크로. 한 괄호에 여럿('[THE VC, 한국경제 2026.01]')이면 통째로 없을 때 쉼표·가운뎃점으로 나눠 각각 */
const fsSrcKey = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
function fsSrcSet(x) {
  const m = new Map();
  (Array.isArray(x?.sources) ? x.sources : []).forEach((o) => { if (o && o.label && /^https?:\/\//i.test(String(o.url || ''))) m.set(fsSrcKey(o.label), String(o.url)); });
  fsS.src = m;
}
const fsSrcA = (lab) => { const u = fsS.src?.get(fsSrcKey(lab)); return u ? `<a class="fs-srca" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(lab)}</a>` : esc(lab); };
const fsSrcHtml = (g) => (!fsS.src?.size || fsS.src.has(fsSrcKey(g)) ? fsSrcA(g) : g.split(/(\s*[,·;/]\s*)/).map((p, i) => (i % 2 ? esc(p) : fsSrcA(p))).join(''));
function fsTLine(s) {
  const na = (h) => h.replace(/확인 필요/g, '<span class="fs-chk">확인 필요</span>');
  if (s == null || s === '') return '–';
  if (!fsS.src?.size) return na(esc(s));
  return String(s).split(/(\[[^[\]]{1,80}\])/).map((p, i) => (i % 2 ? `[${fsSrcHtml(p.slice(1, -1))}]` : na(esc(p)))).join('');
}
/* 단독 화면(fsS.solo, 2026-12-04 사용자 "글이 많아 가독성이 떨어져"): 대괄호 출처는 줄 끝 작은 회색 글씨로 떼고, '확인 필요' 같은 빈 값은 흐린 회색.
   값이 통째로 빈 칸(fsIsNA)은 fsKv가 fsS.miss에, 작업 메모 칸(FS_MEMO_K)은 fsS.memo에 모아 fsBox가 상자 맨 아래에 붙인다 */
const FS_NA_RE = /확인 필요|확인 못 함|확인하지 못함|미확인|미공개|비공개/g;
const FS_MEMO_K = ['확인한 곳', '찾아본 곳', '데이터 출처', '재무 비고'];
const fsIsNA = (v) => { const t = String(v ?? '').replace(/\[[^\]]*\]|\([^)]*\)/g, '').replace(/[.,\s]/g, ''); return !t || /^(확인필요|확인못함|확인하지못함|미확인|미공개|비공개|-|–)$/.test(t); };
function fsTSolo(s, tail = '') {
  if (s == null || s === '') return '<span class="fs-na">–</span>';
  const src = [];
  const t = String(s).replace(/\s*\[([^[\]]{1,80})\]/g, (m, g) => { src.push(g.trim()); return ''; }).trim();
  const h = esc(t).replace(FS_NA_RE, (m) => `<span class="fs-na">${m}</span>`);
  return h + tail + (src.length ? `<span class="fs-srcs">${[...new Set(src)].map((x) => `<span class="fs-src">${fsSrcHtml(x)}</span>`).join('')}</span>` : '');
}
// 단독 화면: 빈 값·작업 메모 칸이면 모아 두고 true(그 자리에는 그리지 않음)
const fsSoloSkip = (k, v) => {
  if (!fsS.solo) return false;
  if (FS_MEMO_K.includes(k)) { fsS.memo.push([k, v]); return true; }
  if (fsIsNA(v)) { fsS.miss.push([k, v]); return true; }
  return false;
};
// 상자 맨 아래: 확인 안 된 항목(접힘)과 작업 메모(작은 글씨)
function fsSoloTail() {
  if (!fsS.solo) return '';
  const miss = fsS.miss.splice(0), memo = fsS.memo.splice(0);
  return (miss.length ? `<details class="fs-miss"><summary>확인 안 된 항목 ${miss.length}개</summary><dl>${miss.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${fsT(v)}</dd></div>`).join('')}</dl></details>` : '')
    + memo.map(([k, v]) => `<div class="fs-memo"><span class="k">${esc(k)}</span>${fsBul(v)}</div>`).join('');
}
const fsUrlOf = (u) => (u ? (/^https?:\/\//i.test(u) ? u : `http://${u.replace(/^https?:\/?\/?/i, '')}`) : '');
const fsKv = (k, v) => { v = fsV(v); return v && !fsSoloSkip(k, v) ? `<div class="ipo-kv"><div class="k">${esc(k)}</div><div class="v">${fsBul(v)}</div></div>` : ''; };
// 값 + 그 아래 작은 보조 줄('·'로 잇지 않는다)
const fsKvSub = (k, v, s) => (fsV(v) && !fsSoloSkip(k, v) ? `<div class="ipo-kv"><div class="k">${esc(k)}</div><div class="v">${fsT(v)}${s ? `<div class="fs-vsub">${fsT(s)}</div>` : ''}</div></div>` : '');
const fsKvs = (obj, keys) => keys.map((k) => fsKv(k, obj?.[k])).join('');
const fsList = (a) => (a?.length ? `<ul class="ipo-ul">${a.map((s) => `<li>${fsItem(s)}</li>`).join('')}</ul>` : '<p class="ipo-p muted">없음</p>');
const fsNums = (s) => { if (Array.isArray(s)) return fsBul(s); const p = String(s || '').split(/\s*(?=[①②③④⑤⑥⑦⑧⑨]|Step \d)/).map((t) => t.replace(/^[①②③④⑤⑥⑦⑧⑨]\s*/, '').replace(/\s*→\s*$/, '').trim()).filter(Boolean); return p.length > 1 ? `<ol class="ipo-ol">${p.map((t) => `<li>${fsItem(t)}</li>`).join('')}</ol>` : fsBul(s); };
/* 불릿(2026-12-18 사용자 "팩트시트는 최대한 불렛으로"): 서술 칸은 문장 배열(fs_req.py LIST_K)이면 그대로, 옛 문자열이면 문장마다 나눠 목록으로.
   나누는 곳: 줄바꿈, ' / ', 마침표 뒤 띄어쓰기(1.5억, 2025.09처럼 바로 붙은 숫자와 Co. Ltd. 같은 약자는 안 끊음). ①② 번호·Step이 있으면 번호 목록, 한 문장이면 글 그대로.
   문장 끝 '(판단)', '(추정)', '(회사 설명)'은 끝에 회색 배지로, 마침표는 뗌. 6개 이상이면 앞 3개만 보이고 나머지는 더 보기 */
const fsV = (v) => (Array.isArray(v) ? (v.some((x) => String(x ?? '').trim()) ? v : '') : v);
const FS_ABBR = /(?:\b(?:Co|Inc|Ltd|Corp|Dr|Mr|Ms|vs|etc)|\b(?:[A-Za-z]\.)+[A-Za-z])\.$/;
function fsSents(v) {
  if (Array.isArray(v)) return v.map((x) => String(x ?? '').trim()).filter(Boolean);
  const out = [];
  String(v ?? '').split(/\n+|\s+\/\s+/).forEach((para) => {
    let cur = '';
    para.split(/(?<=[.。])\s+/).forEach((p) => { cur = cur ? `${cur} ${p}` : p; if (!FS_ABBR.test(cur)) { out.push(cur.trim()); cur = ''; } });
    if (cur.trim()) out.push(cur.trim());
  });
  // '확인 필요.'처럼 빈 값만 있는 문장은 다음 문장 앞에 붙임
  return out.filter(Boolean).reduce((a, t) => { const p = a[a.length - 1]; if (p != null && /^(?:확인 (?:필요|불가)|미확인|미공개|비공개|공개 자료 없음)[.。]?$/.test(p)) a[a.length - 1] = `${p.replace(/[.。]$/, '')}, ${t}`; else a.push(t); return a; }, []);
}
const FS_TAG_END = /\s*\((판단|추정|회사 설명)\)\s*((?:\[[^[\]]*\]\s*)*)$/;
function fsItem(t) {
  let s = String(t ?? '').trim().replace(/[.。]\s*((?:\[[^[\]]*\]\s*)*)$/, ' $1').trim(), tag = '';
  const m = s.match(FS_TAG_END);
  if (m) { s = `${s.slice(0, m.index)} ${m[2]}`.trim().replace(/[.。]$/, ''); tag = `<span class="fs-tag">${m[1]}</span>`; }
  return fsT(s, tag);
}
// 쉼표로 이은 제품 나열(괄호 밖 쉼표 3개 이상, 문장 하나)은 항목마다 불릿으로. 끝 출처 괄호는 마지막 항목에 남음
function fsCommaList(v) {
  if (typeof v !== 'string' || /[①②③④⑤⑥⑦⑧⑨]/.test(v) || fsSents(v).length > 1) return v;
  const a = []; let d = 0, cur = '';
  for (const ch of v) { if ('([（'.includes(ch)) d++; else if (')]）'.includes(ch)) d = Math.max(0, d - 1); if (ch === ',' && !d) { a.push(cur.trim()); cur = ''; } else cur += ch; }
  a.push(cur.trim());
  return a.filter(Boolean).length > 3 ? a.filter(Boolean) : v;
}
function fsBul(v) {
  if (!Array.isArray(v) && ((String(v ?? '').match(/[①②③④⑤⑥⑦⑧⑨]/g) || []).length > 1 || /Step \d/.test(String(v ?? '')))) return fsNums(v);
  const a = fsSents(v);
  if (a.length < 2) return a.length ? fsItem(a[0]) : fsT('');
  const fold = a.length > 5;
  return `<ul class="ipo-ul fs-bul">${a.map((t, i) => `<li${fold && i >= 3 ? ' hidden' : ''}>${fsItem(t)}</li>`).join('')}</ul>${fold ? `<button type="button" class="fs-more" data-fs-more aria-expanded="false">${a.length - 3}개 더 보기</button>` : ''}`;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-fs-more]'); if (!b) return;
  const ul = b.previousElementSibling, open = b.getAttribute('aria-expanded') !== 'true';
  ul?.querySelectorAll('li').forEach((li, i) => { if (i >= 3) li.hidden = !open; });
  b.setAttribute('aria-expanded', String(open)); b.textContent = open ? '접기' : `${(ul?.children.length || 3) - 3}개 더 보기`;
});
const fsBox = (t, body, sub = '') => `<section class="ipo-box"><div class="ipo-box-h">${esc(t)}${sub ? `<span class="muted">${esc(sub)}</span>` : ''}</div><div class="ipo-box-b">${body}${fsSoloTail()}</div></section>`;
// 번호 목록 칸(①②, Step 1…)
const fsKvN = fsKv; // 번호 목록도 fsBul이 알아서
/* 표: cols = [[머리글, 값 함수, 폰에서 붙일 라벨 여부]]. 단독 화면에서는 값이 전부 빈 열(출처 대괄호도 없는 '확인 필요' 등)을 뺀다 */
function fsTable(cls, cols, rows) {
  const empty = (v) => !String(v ?? '').trim() || (fsIsNA(v) && !/\[/.test(String(v)));
  const cs = fsS.solo ? cols.filter(([, g], i) => i === 0 || rows.some((r) => !empty(g(r)))) : cols;
  return `<table class="ipo-tbl ${cls}"><thead><tr>${cs.map(([h]) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${cs.map(([h, g, k, c], i) => `<td${c ? ` class="${c}"` : ''}${k && i ? ` data-k="${esc(h)}"` : ''}>${fsT(g(r))}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

/* ---------- 목록: 요청한 회사(fs_req.json·fs.json, fsq.js)와 엑스포 목록(factsheets.json)을 한 목록으로 (2026-11-24 사용자 "K-Beauty 구분 없애")
   같은 회사가 둘 다 있으면 요청 쪽 한 줄로(kbKey = 엑스포 목록 번호. factsFocus·파이프라인 facts:<no>도 이 줄을 찾는다).
   요청자 = 요청 기록 by(파이프라인 딜은 올릴 때 자동 요청이라 '파이프라인 자동'), 요청 없이 만든 옛 주관사 선정 팩트시트는 '자동 작성', 엑스포 목록은 FS_EXPO와 목록 작성일 ---------- */
const fsNm = (s) => String(s || '').replace(/\(주\)|㈜|주식회사|유한회사|\s/g, '').toLowerCase();
// 요청 팩트시트 손익(finList 첫 회사)의 목록 수치: 가장 최근 연간 실적, 성장은 2년 전(없으면 1년 전) 대비 연평균
function fsReqNums(x) {
  const p = Array.isArray(x.finList) ? x.finList[0] : null, ys = p?.years && typeof p.years === 'object' ? p.years : {};
  const num = (y, i) => { const v = Array.isArray(ys[y]) ? ys[y][i] : null; return typeof v === 'number' ? v : null; };
  const fy = Object.keys(ys).filter((y) => /^\d{4}$/.test(y)).sort().reverse().find((y) => num(y, 0) != null) || '';
  const r = num(fy, 0), o = num(fy, 1), r2 = fy ? num(String(fy - 2), 0) : null, r1 = fy ? num(String(fy - 1), 0) : null;
  return { fy, r25: r, o25: o, opm: r > 0 && o != null ? o / r : null, cagr: r2 > 0 && r > 0 ? (r / r2) ** 0.5 - 1 : r1 > 0 && r > 0 ? r / r1 - 1 : null };
}
function fsAll() {
  const d = fsS.data, kb = d ? d.items.map((x) => ({ ...x, kind: 'kb', fy: '2025', theme: FS_KB_THEME, by: FS_EXPO, at: String(d.generated || ''), src: '' })) : [];
  const req = typeof fqItems === 'function' && fqS.at && !fqS.err ? fqItems() : [];
  const used = new Set();
  const rq = req.map((q) => {
    const r = fqS.req.find((y) => y.key === q.key), fs = q.st.fs;
    let x = null;
    try { x = fs ? fsFromReq(q.key, fs, q.name) : null; } catch { x = null; }
    const k = kb.find((y) => !used.has(y.key) && fsNm(y.name) === fsNm(q.name));
    if (k) used.add(k.key);
    const base = x ? { ...x, ...fsReqNums(x), ir: [] } : k || { r25: null, o25: null, opm: null, cagr: null, stage: '', total: null, rounds: [], ir: [], fy: '', overview: {}, _q: '' };
    return { ...base, key: q.key, kbKey: k?.key || '', name: q.name, kind: 'req', st: q.st, src: q.src, theme: String(r?.theme || fs?.theme || (k ? FS_KB_THEME : '')),
      by: r?.by || (fs ? '자동 작성' : ''), at: String(r?.at || fs?.madeAt || ''), _q: `${base._q || ''} ${q.name} ${q.src} ${r?.by || ''}`.toLowerCase() };
  });
  // 같은 회사를 여러 화면에서 요청했으면(예 투자 라운드와 딥테크) 한 줄로: 가장 최근 요청 줄에 팩트시트가 있는 쪽 내용, 나머지 키는 alias(관심 표시·찾기에 같이 씀, 2026-11-25)
  const one = new Map();
  rq.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)).forEach((x) => {
    const n = fsNm(x.name), p = one.get(n);
    if (!p) { one.set(n, { ...x, alias: [] }); return; }
    p.alias.push(x.key);
    if (p.r25 == null && !p.stage && x.st?.fs && !p.st?.fs) one.set(n, { ...x, key: p.key, by: p.by, at: p.at, st: p.st, src: p.src, theme: p.theme || x.theme, alias: [...p.alias, ...(x.alias || [])] });
    if (!p.kbKey && x.kbKey) p.kbKey = x.kbKey;
  });
  return [...one.values(), ...kb.filter((x) => !used.has(x.key))];
}
const fsFind = (k) => { const s = String(k); return fsAll().find((x) => x.key === s || x.kbKey === s || x.alias?.includes(s)); };
// 요청자 칩: 사람(많이 요청한 순), 자동 요청, 엑스포 목록 순
const fsWhoRank = (w) => (w === FS_EXPO ? 2 : /자동/.test(w) ? 1 : 0);
const fsWhoList = (a) => { const m = new Map(); a.forEach((x) => { if (x.by) m.set(x.by, (m.get(x.by) || 0) + 1); }); return [...m].sort((p, q) => fsWhoRank(p[0]) - fsWhoRank(q[0]) || q[1] - p[1]); };

// 조건 판이 항목마다 다시 셀 때 요청 자료를 매번 합치지 않게 한 번 그리는 동안만 들고 있는다
let fsAllC = null;
const fsAll1 = () => { if (!fsAllC) { fsAllC = fsAll(); setTimeout(() => { fsAllC = null; }); } return fsAllC; };
function fsListItems() {
  const q = fsS.q.trim().toLowerCase();
  let a = fsAll1().filter((x) => !q || x._q.includes(q));
  FS_FG.forEach(([g, , opts]) => { const o = opts.find(([k]) => k && k === fsS.fl[g]); if (o) a = a.filter(o[2]); });
  if (typeof ffOk === 'function') a = a.filter((x) => ffOk(fsS.fl, { rev: x.r25, op: x.o25, gr: x.cagr == null ? null : x.cagr * 100 }));
  if (fsS.fl.who) a = a.filter((x) => x.by === fsS.fl.who);
  if (fsS.fl.thm) a = a.filter((x) => fsHasTheme(x, fsS.fl.thm));
  const n = (v) => (v == null ? -Infinity : v), at = (x, y) => (x.at < y.at ? 1 : x.at > y.at ? -1 : 0);
  const no = (x, y) => (x.kind !== y.kind ? (x.kind === 'kb' ? -1 : 1) : x.kind === 'kb' ? x.no - y.no : at(x, y));
  const by = { req: at, rev: (x, y) => n(y.r25) - n(x.r25), total: (x, y) => n(y.total) - n(x.total), op: (x, y) => n(y.o25) - n(x.o25), grow: (x, y) => n(y.cagr) - n(x.cagr), opm: (x, y) => n(y.opm) - n(x.opm), no }[fsS.sort] || at;
  return a.sort(by);
}

/* 목록용 짧은 값(2027-01-01 화면 점검): 원문 자료는 그대로 두고 그릴 때만 줄인다. 원문은 칸의 title과 한 회사 화면에 */
// 대괄호 출처를 떼고, 괄호 밖 쉼표와 가운뎃점에서 나눈 구절
function fsParts(s) {
  const out = ['']; let d = 0;
  String(s || '').replace(/\s*\[[^[\]]*\]/g, '').split(/(, | · |; |[()])/).forEach((p) => {
    if (p === '(') d++; else if (p === ')') d = Math.max(0, d - 1);
    if (!d && /^(, | · |; )$/.test(p)) out.push(''); else out[out.length - 1] += p;
  });
  return out.map((p) => p.trim()).filter(Boolean);
}
// 업종: 맨 앞 큰 분류('뷰티·헬스 · …')와 괄호 설명을 뗀 주력 사업
function fsBizShort(s) {
  const t = String(s || '').replace(/\s*\[[^[\]]*\]/g, '').trim(), i = t.indexOf(' · ');
  const h = i > 0 && i <= 14 && !/[()]/.test(t.slice(0, i)) && t.length - i > 8 ? t.slice(i + 3) : t;
  return h.replace(/\s*\([^()]*\)/g, '').replace(/\s{2,}/g, ' ').trim() || t;
}
// 투자 단계: 단계 낱말이 있는 앞 구절(짧으면 다음 구절까지), 괄호 안 날짜, 그 구절이 확인 안 된 것인지
const FS_STG_RE = /IPO|시리즈|Series|Pre-|시드|브릿지|예심|상장|공모|투자|유치|오너|창업자|인수|매각|전환사채|CB|RCPS|스팩|자회사|계열/i;
const FS_UNSURE = /확인 (필요|안 됨|못 함)|확인하지 못|미확인|미상/;
function fsStageShort(s) {
  const ps = fsParts(s), use = ps.filter((p) => !/^비상장$/.test(p)), i = Math.max(0, use.findIndex((p) => FS_STG_RE.test(p)));
  const bare = (p) => p.replace(/\s*\([^()]*\)/g, '').replace(/\s{2,}/g, ' ').trim();
  const a = use[i] || ps[0] || '', b = use[i + 1] || '', two = b && bare(a).length + bare(b).length <= 20 && !FS_UNSURE.test(b), src = two ? `${a}, ${b}` : a;
  const when = (two ? '' : (a.match(/\(([^()]*)\)/)?.[1] || '').match(/(?:19|20)\d{2}(?:[.-]\d{1,2})?/)?.[0]) || '';
  const t = two ? `${bare(a)}, ${bare(b)}` : bare(a);
  return { t, when: t.includes(when) ? '' : when, unsure: FS_UNSURE.test(src) && !FS_UNSURE.test(t) };
}
// 목록 투자 단계 칸: 짧은 값, 옅은 시점, 확인 안 된 것은 회색 '확인 필요'
const fsStageHtml = (x) => { const s = fsStageShort(x.stage), t = esc(s.t).replace(FS_NA_RE, (m) => `<span class="fs-na">${m}</span>`); return `${t}${s.when ? ` <span class="fs-na">${esc(s.when)}</span>` : ''}${s.unsure ? ' <span class="fs-na">확인 필요</span>' : ''}`; };
// 요청한 회사의 처리 상태(투자 단계 칸 아래 줄)
const fsReqState = (st) => (!st ? '' : st.failed ? '<span class="fq-bad">만들지 못함</span>' : st.wait ? `<span class="fq-wait">${fqNext()} 처리</span>` : '');
// 한 회사 단독 화면 주소(새 탭, renderFactsSolo). 2026-12-04 사용자 "기업 누르면 새 창", 목록 안 펼침은 없앰
const fsSoloHref = (x) => `#facts/${encodeURIComponent(x.key)}`;
function fsRow(x, i) {
  const sec = x.overview?.['산업군 / 섹터'] || x.biz || x.src || '';
  const fy = x.fy && x.fy !== '2025' && x.r25 != null ? x.fy : '', stt = x.kind === 'req' ? fsReqState(x.st) : '';
  const day = x.at ? yymd(x.at.slice(0, 10)) : '', stg = x.stage ? fsStageHtml(x) : '', plain = fsNoSrc(x.stage);
  return `<div class="ipo-row" data-fs="${esc(x.key)}">
    <div class="ipo-line fs-cols">
      <div class="fs-c-no">${i + 1}</div>
      <div class="fs-c-name"><div class="fs-name-l"><a class="ipo-ttl fs-go" href="${fsSoloHref(x)}" target="_blank" rel="noopener">${esc(x.name)}</a>${x.ir.some((d) => d.file || d.url) ? `<span class="chip line fs-ir" title="IR·회사 자료 ${x.ir.length}건(팩트시트 투자유치·컨택 칸에 있음)">PDF ${x.ir.length}</span>` : ''}</div><div class="ipo-sub" title="${esc(fsNoSrc(sec))}">${esc(fsBizShort(sec))}</div>
        <div class="fs-mg"><span class="r">${fy ? `${fy}년 ` : ''}매출 <b>${fsEok(x.r25)}</b></span><span class="s">${stg || stt || ''}</span></div></div>
      <div class="fs-c-by">${esc(x.by || '–')}<div class="ipo-sub">${esc(day)}</div></div>
      <div class="fs-c-rev"><span class="fs-rv">${fsEok(x.r25)}${fy ? ` <span class="fs-na">${fy}년</span>` : ''}</span>${x.r25 != null || x.o25 != null ? `<div class="ipo-sub">영업이익 ${fsEok(Math.abs(x.o25) >= 100 ? Math.round(x.o25) : x.o25)}</div>` : ''}</div>
      <div class="fs-c-opm">${fsOpm(x)}</div>
      <div class="fs-c-grow"><span class="${x.cagr > 0 ? 'fs-up' : x.cagr < 0 ? 'fs-dn' : ''}">${fsPct(x.cagr, true)}</span></div>
      <div class="fs-c-stage${x.rounds.length ? ' has' : ''}">${stg ? `<div class="fs-stg" title="${esc(plain)}">${stg}</div>` : stt ? '' : '<span class="muted">–</span>'}${stt ? `<div class="ipo-sub">${stt}</div>` : ''}</div>
      <div class="fs-c-total">${fsTotal(x.total)}</div>
      <div class="fs-c-chev">${fsStar(x)}<span class="ipo-chev" aria-hidden="true">${ico('right', 'sm')}</span></div>
    </div></div>`;
}

/* 관심·관심 없음(fav.js, 사람별 favs.json, 2026-11-24 사용자 "파이프라인도 관심 없음, 관심"). 키는 딜소싱 탭과 같은 ref:
   요청한 회사는 요청 키(yesim:… · round:… · pp:…), 엑스포 목록은 파이프라인과 같은 facts:<번호>. 합친 줄은 두 키를 다 본다.
   관심 없음은 딜소싱처럼 맨 아래 접힌 묶음(fvSkipTail, 범위 facts), 관심은 줄 오른쪽 별(누르면 켜고 끔)과 펼친 칸 머리 단추 */
// 관심 없음 표시(동그라미에 사선). 켜지면 진하게
const FS_SKIP_ICO = '<svg class="i sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M6.5 17.5l11-11"/></svg>';
const fsRef = (x) => (x.kind === 'req' ? x.key : `facts:${x.key}`);
const fsRefs = (x) => [fsRef(x), ...(x.alias || []), ...(x.kbKey ? [`facts:${x.kbKey}`] : [])];
const fsFvOk = () => typeof fvS === 'object' && fvS.at && !fvS.err;
const fsIsSkip = (x) => fsFvOk() && fsRefs(x).some(fvSkip);
function fsStar(x) {
  if (!fsFvOk()) return '';
  const ref = fsRef(x), on = fsRefs(x).some(fvHas);
  fvS.ctx.set(ref, { name: x.name });
  const off = fsRefs(x).some(fvSkip);
  return `<button type="button" class="fv-star fs-star${on ? ' on' : ''}" data-fv-tgl="${esc(ref)}" aria-pressed="${on}" aria-label="관심" title="관심">${FV_STAR}</button>`
    + `<button type="button" class="fv-star fs-skip${off ? ' on' : ''}" data-fv-tgl="${esc(fsRefs(x).find(fvSkip) || ref)}" data-fv-kind="skip" aria-pressed="${off}" aria-label="관심 없음" title="관심 없음">${FS_SKIP_ICO}</button>`;
}

function fsPipe(x) {
  if (typeof pipeAdd !== 'function') return '';
  const ref = `facts:${x.key}`;
  let has = false;
  try { has = typeof pipeHas === 'function' && !!pipeHas(ref); } catch { /* 모르면 올리기 버튼 */ }
  return has ? `<a class="ipo-a rd-pipe" href="#deals/pipeline" data-pp-ref="${esc(ref)}">${ico('done', 'sm')}파이프라인에 있음</a>`
    : `<button type="button" class="btn sm rd-pipe" data-fs-pipe>${ico('plus', 'sm')}파이프라인에 올리기</button>`;
}

// attr = 탭 버튼 속성(팩트시트 목록은 data-fs-tab, 요청한 회사·다른 화면 칸은 data-fq-tab). 탭 기억은 같이 쓴다
function fsTabsPane(x, attr = 'data-fs-tab') {
  fnLoad();
  const list = fnRows(x).length ? [...FS_TABS, ['news', '기사']] : FS_TABS, cur = list.some(([k]) => k === fsS.tab) ? fsS.tab : 'inv';
  const tabs = list.map(([k, l]) => `<button type="button" role="tab" aria-selected="${cur === k}" class="${cur === k ? 'on' : ''}" ${attr}="${k}">${k === 'biz' && !fsHas(x.brand) ? '사업' : l}</button>`).join('');
  fsSrcSet(x);
  try {
    return `<div class="ipo-tabs fs-pills" role="tablist">${tabs}</div>
    <div class="ipo-pane">${fsPane(x)}</div>`;
  } finally { fsS.src = null; }
}
const fsHas = (o) => !!o && typeof o === 'object' && Object.values(o).some((v) => v != null && String(v).trim() && v !== '-');

/* 요청한 회사 팩트시트(fs.json, fs_req.py)를 K-Beauty와 같은 화면으로(2026-11-16 사용자 "동일한 형식이어야").
   새 형식(overview·invest 등 K-Beauty와 같은 키)은 그대로, 옛 형식(biz·product·deal 평면)은 칸을 옮겨 담는다.
   손익은 회사가 여럿일 수 있는 목록 형식([{co, basis, src, years}])이라 finList로 따로 두고 rdPnl로 그린다 */
function fsFromReq(ref, f, name) {
  if (!f || typeof f !== 'object') return null;
  const arr = (a) => (Array.isArray(a) ? a.filter((v) => v != null && v !== '') : []);
  let o;
  if (f.overview || f.invest) o = { ...f };
  else {
    const ct = arr(f.contact).filter((c) => c && typeof c === 'object' && (c.who || c.how));
    o = {
      business: { '사업 정의': f.biz, '주요 제품': f.product },
      invest: { stage: f.stage, total: f.total, total_note: f.totalNote, deal: f.deal, valuation: f.valuation, plan: f.plan, current_fi: f.fi,
        rounds: arr(f.rounds).filter((r) => r && typeof r === 'object').map((r) => ({ date: r.when, round: r.round, amount: typeof r.amount === 'number' ? fsEok(r.amount) : r.amount, investors: r.investors })) },
      keyman: ct.length ? { '권장 콘택 순서': ct.map((c, i) => `${'①②③④⑤⑥'[i] || ''} ${[c.who, c.how].filter(Boolean).join(': ')}`).join(' ') } : {},
      points: arr(f.points), risks: arr(f.risks), verification: arr(f.sources).length ? { sources: arr(f.sources).join(', ') } : {},
    };
  }
  return fsNorm({ ...o, no: ref, name: name || f.name || '', fin: {}, finList: Array.isArray(f.fin) ? f.fin : [], made: f.made, contact: o.contact && typeof o.contact === 'object' && !Array.isArray(o.contact) ? o.contact : {}, keyman: o.keyman || {} });
}
// 팩트시트 칸(fsq.js fqInner)에 넣을 몸통: 사업 정의 한 줄 + 탭
function fsReqBody(ref, f, name) {
  let x; try { x = fsFromReq(ref, f, name); } catch { return ''; }
  if (!x) return '';
  const sum = x.business?.['사업 정의'];
  return `<div class="fq-fs" data-fq-fs="${esc(ref)}">${fsV(sum) ? `<p class="ipo-sum1">${esc(Array.isArray(sum) ? sum.join(' ') : sum)}</p>` : ''}${fsTabsPane(x, 'data-fq-tab')}</div>`;
}

/* 기사(2026-12-22 사용자 "그 회사 기사 모아보는 것도 좋을 듯"): 팀 파일함 news.json(fs_news.py, 제목에 회사 이름이 있는 기사만).
   팩트시트를 열 때 한 번 읽고, 기사가 있는 회사에만 칸이 생긴다. rows = [[날짜, 매체, 제목, 주소, 같은 내용 기사 수]] */
const FN_N = 10;
const fnS = { at: 0, busy: null, items: {}, open: new Set() };
function fnLoad() {
  if (fnS.busy || (fnS.at && Date.now() - fnS.at < FS_TTL)) return;
  fnS.busy = (async () => {
    let ok = false;
    try { const d = JSON.parse(await G.get(`${fsUrl(`${FS_DIR}/news.json`)}/content`, { type: 'text' }) || 'null'); if (d?.items && typeof d.items === 'object') { fnS.items = d.items; ok = true; } } catch { /* 못 읽으면 칸 없이 */ }
    fnS.at = Date.now();
    if (ok) { if (typeof fqPaint === 'function') fqPaint(); else fsSoloDraw(); }
  })().finally(() => { fnS.busy = null; });
}
function fnRows(x) {
  const seen = new Set();
  return [x.key, x.kbKey, ...(x.alias || [])].flatMap((k) => (k && Array.isArray(fnS.items[k]?.rows) ? fnS.items[k].rows : []))
    .filter((r) => Array.isArray(r) && r[2] && !seen.has(r[3]) && seen.add(r[3])).sort((a, b) => String(b[0]).localeCompare(String(a[0])));
}
function fnList(x) {
  const rows = fnRows(x), all = fnS.open.has(x.key), cur = String(new Date().getFullYear());
  const day = (d) => { const [y, m, dd] = String(d).split('-'); return y === cur ? `${+m}/${+dd}` : `${y}. ${+m}/${+dd}`; };
  const li = (all ? rows : rows.slice(0, FN_N)).map(([d, s, t, u, n]) => `<li><span class="d">${esc(day(d))}</span><span class="t">${/^https?:/.test(u || '') ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>` : esc(t)}${n ? `<span class="n">외 ${+n}건</span>` : ''}</span><span class="s">${esc(s)}</span></li>`).join('');
  return `<ul class="fs-nw">${li}</ul>${rows.length > FN_N ? `<button type="button" class="btn ghost sm fs-nw-more" data-fn-more="${esc(x.key)}" aria-expanded="${all}">${all ? '접기' : `더 보기 (${rows.length - FN_N}건)`}</button>` : ''}`;
}
const fsPaneNews = (x) => `<section class="ipo-box"><div class="ipo-box-b">${fnList(x)}</div></section>`;
document.addEventListener('click', (ev) => {
  const b = ev.target.closest?.('[data-fn-more]'); if (!b) return;
  const k = b.dataset.fnMore, on = !fnS.open.has(k), x = fsFind(k); if (!x) return;
  if (on) fnS.open.add(k); else fnS.open.delete(k);
  const box = b.parentElement; box.innerHTML = fnList(x);
  box.querySelector('[data-fn-more]')?.focus({ preventScroll: true });
  if (!on) box.closest('.fs-sec, .ipo-pane')?.scrollIntoView({ block: 'start' });
});

function fsPane(x) {
  if (fsS.tab === 'news' && fnRows(x).length) return fsPaneNews(x);
  try { return ({ inv: fsPaneInv, ov: fsPaneOv, biz: fsPaneBiz, prod: fsPaneProd, fin: fsPaneFin, view: fsPaneView }[fsS.tab] || fsPaneInv)(x); }
  catch { return '<div class="empty">이 회사 자료 형식이 올바르지 않습니다</div>'; }
}

function fsPnl(x) {
  if (Array.isArray(x.finList)) {
    const ps = typeof rdFinN === 'function' ? x.finList.map((p) => rdFinN({ fin: p })).filter((p) => p.fin && p.years.length).map((p) => rdPnl(p.fin, p.years, 4)).filter(Boolean) : [];
    return ps.length ? ps.join('') : fsBox('주요 손익', '<p class="ipo-p muted">확인 불가</p>');
  }
  const ys = ['2023', '2024', '2025'], f = x.fin || {};
  const n = (v) => (v == null ? '–' : Number(v).toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
  const pct = (a, b) => (a == null || !b ? '–' : `${(a / b * 100).toFixed(1)}%`);
  const row = (k, g, cls = '') => `<tr class="${cls}"><td>${k}</td>${ys.map((y) => { const t = g(f[y] || []); return `<td${t.startsWith('-') ? ' class="neg"' : ''}>${t}</td>`; }).join('')}</tr>`;
  return fsBox('주요 손익', `<table class="ipo-pnl"><thead><tr><th>억 원</th>${ys.map((y) => `<th>${y}</th>`).join('')}</tr></thead><tbody>
    ${row('매출액', (c) => n(c[0]))}${row('영업이익', (c) => n(c[1]))}${row('OPM', (c) => (c[1] != null && c[1] < 0 ? '적자' : pct(c[1], c[0])), 'r')}${row('당기순이익', (c) => n(c[2]))}${row('NPM', (c) => (c[2] != null && c[2] < 0 ? '적자' : pct(c[2], c[0])), 'r')}
    </tbody></table>${x.cagr != null ? fsKv('매출 성장', fsPct(x.cagr, true)) : ''}`, '개별 기준');
}

function fsPaneOv(x) {
  const links = [[x.overview?.['홈페이지'] || x.home, '홈페이지']].filter(([u]) => u && !/확인 필요/.test(u))
    .map(([u, l]) => `<a class="ipo-a" href="${esc(fsUrlOf(String(u).split(/\s/)[0]))}" target="_blank" rel="noopener">${l}${ico('ext', 'sm')}</a>`).join('');
  // 요청한 회사(finList)는 글이 길고 손익 칸이 4개까지라 반쪽 칸이면 숫자가 겹친다: 위아래로
  return `<div class="${x.finList ? 'ipo-stack' : 'ipo-two-col'}">
    ${fsBox('기업 개요', `${fsKvs(x.overview, ['기업명', '산업군 / 섹터', '대표자', '설립', '본사 소재지', '사업자등록번호', '상장 여부', '기업 형태'])}${fsKv('부스', x.booth)}${links ? `<div class="ipo-links">${links}</div>` : ''}` || '<p class="ipo-p muted">없음</p>')}
    <div class="ipo-stack">${fsPnl(x)}${fsV(x.growth) ? fsBox('성장 요약', fsBul(x.growth)) : ''}</div>
  </div>${fsDefBox(x)}`;
}
/* 방산 항목(방산·항공우주 테마 팩트시트만, fs_req.py DF): 방산업체 지정, 주요 납품처, 수출 허가, 국방 R&D 과제, 국방 보안 요건 */
const FS_DEF = ['방산업체 지정', '주요 납품처', '수출 허가', '국방 R&D 과제', '국방 보안 요건'];
function fsDefBox(x) {
  const d = x.defense && typeof x.defense === 'object' ? x.defense : null;
  if (!d || !FS_DEF.some((k) => d[k])) return '';
  const kv = (k) => fsKvN(k, d[k]);
  return `<div class="fs-def">${fsBox('방산 항목', FS_DEF.map(kv).join(''))}</div>`;
}

function fsPaneBiz(x) {
  const b = x.business || {}, br = x.brand || {};
  const m = x.mix && typeof x.mix === 'object' ? x.mix : null, mixRows = fsMixRows(m);
  const biz = fsBox('사업 개요 · 경쟁력', `${fsKv('주요 제품', fsCommaList(b['주요 제품']))}${m && !mixRows.length ? fsKv('매출 구성', m.note || '확인 필요') : ''}${fsKv('핵심 경쟁력', b['핵심 경쟁력 / 차별점'])}${fsKv('시장 전망', b['시장 전망'])}`);
  const mix = mixRows.length ? fsMixBox(m, mixRows) : '';
  if (!fsHas(x.brand)) return mix ? `<div class="ipo-stack">${biz}${mix}</div>` : biz;
  return `<div class="ipo-stack"><div class="ipo-two-col">
    ${biz}
    ${fsBox('브랜드 스토리', fsKvs(br, ['브랜드 철학', '창업 배경 · 창업자', '네이밍', '공간 · 경험', '글로벌 확장']))}
  </div>${mix}</div>`;
}
/* 매출 구성(fs_req.py mix, 2026-12-04 사용자 "사업에는 레비뉴 믹스도. 사업영역별로나"): 사업영역 | 매출 | 비중 | 연도, 값이 다 빈 열은 뺌, 출처는 표 아래 */
const fsMixRows = (m) => (m && Array.isArray(m.rows) ? m.rows.filter((r) => r && typeof r === 'object' && r.seg) : []);
function fsMixBox(m, rows) {
  const num = (v) => typeof v === 'number' && Number.isFinite(v);
  const cols = [['사업영역', (r) => fsT(r.seg), 1], ['매출', (r) => (num(r.rev) ? fsEok(r.rev) : '–'), rows.some((r) => num(r.rev))],
    ['비중', (r) => (num(r.pct) ? `${r.pct.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}%` : '–'), rows.some((r) => num(r.pct))],
    ['연도', (r) => esc(r.year || '–'), 1]].filter((c) => c[2]);
  const tbl = `<table class="ipo-tbl fs-mix"><thead><tr>${cols.map(([h]) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${cols.map(([, g]) => `<td>${g(r)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const srcs = [...new Set(rows.map((r) => String(r.src || '').trim()).filter(Boolean))];
  const foot = srcs.length ? `<p class="fs-mix-src"><span>출처</span>${srcs.map((s) => `<span class="fs-src">${fsSrcHtml(s)}</span>`).join('')}</p>` : '';
  return fsBox('매출 구성', `${tbl}${foot}${m.note ? `<p class="fs-mix-note">${fsT(m.note)}</p>` : ''}`);
}

/* 수주잔고(fs_req.py backlog, 2026-12-30): 기준 시점 | 수주잔고 | 직전 연매출 대비 | 범위. 배수는 회사 전체 잔고일 때만. 엑셀(fsx.js fxBacklog, fs_xlsx.py backlog_rows)과 같은 규칙 */
function fsBacklog(x) {
  const m = x.backlog && typeof x.backlog === 'object' ? x.backlog : null; if (!m) return '';
  const num = (v) => typeof v === 'number' && Number.isFinite(v), rows = (Array.isArray(m.rows) ? m.rows : []).filter((r) => r && num(r.amount));
  const note = !rows.length && /^해당 없음/.test(m.note || '') ? '' : m.note || '';
  if (!rows.length) return note ? fsBox('수주잔고', `<p class="ipo-p">${fsT(note)}</p>`) : '';
  const amt = (r) => { const s = `${r.amount.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}억`; return r.cond === '약' ? `약 ${s}` : `${s} ${esc(r.cond || '')}`.trim(); };
  const cols = [['기준', (r) => esc(r.asof || '–'), 1], ['수주잔고', amt, 1], ['직전 연매출 대비', (r) => (num(r.mul) ? `${r.mul.toFixed(1)}배 (${esc(r.mulY || '')})` : '–'), rows.some((r) => num(r.mul))],
    ['범위', (r) => (r.scope ? fsT(r.scope) : '–'), rows.some((r) => r.scope)]].filter((c) => c[2]);
  const srcs = [...new Set(rows.map((r) => String(r.src || '').trim()).filter(Boolean))];
  return fsBox('수주잔고', `<div class="fs-scroll"><table class="ipo-tbl fs-mix fs-bkl"><thead><tr>${cols.map(([h]) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${cols.map(([, g]) => `<td>${g(r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${srcs.length ? `<p class="fs-mix-src"><span>출처</span>${srcs.map((s) => `<span class="fs-src">${fsSrcHtml(s)}</span>`).join('')}</p>` : ''}${note ? `<p class="fs-mix-note">${fsT(note)}</p>` : ''}`);
}

function fsPaneProd(x) {
  const imgs = x.images || [];
  const pics = !Array.isArray(x.images) ? '' : imgs.length ? `<div class="fs-pics">${imgs.map((im) => `<figure class="fs-pic"><div class="fs-img" data-fs-img="${esc(im.file)}"></div><figcaption>${esc(im.caption || '')}</figcaption></figure>`).join('')}</div>` : '<p class="ipo-p muted">확보한 제품 이미지가 없습니다.</p>';
  const ps = x.products || [];
  const tbl = ps.length ? fsTable('fs-prod', [['제품명', (p) => p.name], ['카테고리', (p) => p.category, 1], ['용량', (p) => p.size, 1], ['가격', (p) => p.price, 1], ['특징', (p) => p.note, 1]], ps) : '<p class="ipo-p muted">없음</p>';
  return `<div class="ipo-stack">${pics ? fsBox('제품 · 브랜드 이미지', pics, '내부 검토용') : ''}${fsBox('대표 제품 라인업', `<div class="fs-scroll">${tbl}</div>`)}</div>`;
}

function fsPaneFin(x) {
  const s = x.shareholders || {}, rows = (s.rows || []).filter((r) => r && r.name && r.name !== '-');
  const tbl = rows.length ? fsTable('fs-hold', [['주주명', (r) => r.name], ['관계 · 구분', (r) => r.relation, 1], ['주식수', (r) => r.shares, 1], ['지분율', (r) => r.pct, 1], ['취득 · 발행', (r) => r.acquired, 1], ['비고', (r) => r.note, 1]], rows) : '<p class="ipo-p muted">없음</p>';
  return `<div class="ipo-stack">
    <div class="${x.finList ? 'ipo-stack' : 'ipo-two-col'}">${fsPnl(x)}${fsS.solo ? ((x.fin_note || x.fin_src) && fsSoloSkip('재무 비고', x.fin_note || x.fin_src), '') : fsBox('재무 비고', fsBul(x.fin_note || x.fin_src))}</div>
    ${fsBacklog(x)}
    ${fsBox('주주 현황 · 지분구조', `${s.total_shares ? fsKvSub('발행주식 총수', s.total_shares, s.total_shares_note) : fsKv('발행주식 총수', s.total_shares_note)}<div class="fs-scroll">${tbl}</div>
      ${fsKv('RCPS · CB · BW', s.mezz)}${fsS.solo && x.rounds.length ? '' : fsKv('FI 투자 이력', s.fi_history)}${fsKv('특이사항', s.special)}`)}
  </div>`;
}

function fsPaneView(x) {
  const v = x.verification || {};
  return `<div class="ipo-stack"><div class="ipo-two-col">${fsBox('핵심 투자 포인트', fsList(x.points))}${fsBox('리스크 · 실사 체크리스트', fsList(x.risks))}</div>
    ${fsBox('검증 등급 · 출처', `${fsKv('검증 등급', v.grade)}${fsKv('데이터 출처', v.sources)}`)}</div>`;
}

function fsPaneInv(x) {
  const v = x.inv, c = x.contact || {}, k = x.keyman || {};
  const rounds = x.rounds.length ? `<div class="fs-scroll">${fsTable('fs-rounds', [['시기', (r) => r.date], ['라운드', (r) => r.round], ['금액', (r) => r.amount, 1], ['투자자', (r) => r.investors, 1], ['출처', (r) => r.source, 1, 'muted']], x.rounds)}</div>` : '';
  const kv = fsKvN;
  return `<div class="ipo-stack fs-inv-pane">
    ${fsBox('투자유치 히스토리', `${fsKv('딜 상황', v.deal)}${fsKv('현재 투자 단계', x.stage)}${x.total != null ? fsKvSub('누적 투자', fsTotal(x.total), v.total_note) : ''}${rounds ? '' : fsKv('투자 이력', v.summary || x.shareholders?.fi_history)}${rounds}
      ${fsKv('현재 FI', v.current_fi)}${fsKv('최근 밸류', v.valuation)}${fsKv('계획', v.plan)}${fsKv('RCPS · CB · BW', v.mezz || x.shareholders?.mezz)}${fsKv('기존 투자자 활용', k['기존 투자자 (레버리지)'])}${fsKv('확인한 곳', v.checked)}`)}
    ${fsIrBox(x)}
    ${fsBox('컨택 방법', `${fsKv('누구에게', k['1순위 키맨 (대표)'])}${fsKv('재무 키맨', k['재무 키맨 (CFO급)'])}${fsKv('대표 연락처', c['대표 연락처'])}${fsKv('문의 창구', c['대표 이메일'])}${fsKv('본사 주소', c['본사 주소'])}
      ${kv('직접 채널', k['직접 채널'])}${kv('웜 인트로', k['웜 인트로 경로'])}${kv('콘택 순서', k['권장 콘택 순서'])}${fsKv('피칭 포인트', k['피칭 포인트'])}${fsKv('타이밍', k['타이밍 · 트리거'])}${fsKv('주의사항', k['주의사항'])}`)}
  </div>`;
}

/* IR·회사 자료: 회사 홈페이지에서 받은 회사소개서·브로슈어·카탈로그 PDF(팀 파일함 _웍스/팩트시트/ir/). 40곳 모두 비상장이라 KIND IR 자료실에는 없다 */
function fsIrBox(x) {
  const rows = x.ir.map((d) => `<li class="fs-ir-i"><span class="fs-ir-t">${esc(d.title || '자료')}</span>${d.kind ? `<span class="muted">${esc(d.kind)}</span>` : ''}${d.date ? `<span class="muted">${esc(d.date)}</span>` : ''}
    ${d.file ? `<button type="button" class="btn sm" data-fs-ir="${esc(d.file)}">${ico('file', 'sm')}열기</button>` : ''}${d.url && /^https?:\/\//i.test(d.url) ? `<a class="ipo-a" href="${esc(d.url)}" target="_blank" rel="noopener">원본${ico('ext', 'sm')}</a>` : ''}</li>`).join('');
  if (!rows && !x.ir_checked) return '';
  return fsBox('IR · 회사 자료', `${rows ? `<ul class="fs-ir-l">${rows}</ul>` : '<p class="ipo-p muted">찾은 자료 없음</p>'}${fsKv('찾아본 곳', x.ir_checked)}`, x.ir.length ? `${x.ir.length}건` : '');
}
/* 팀 파일함 PDF는 SharePoint 보기 화면으로 연다(폰에서도 열림). 받기 전에 창을 먼저 열어 팝업 차단을 피한다 */
async function fsIrOpen(f) {
  const w = window.open('', '_blank');
  if (w) w.opener = null; // 새 탭이 웍스 창을 건드리지 못하게
  try { const j = await G.get(`${fsUrl(`${FS_DIR}/ir/${f}`)}?$select=webUrl`); if (w) w.location = j.webUrl; else window.open(j.webUrl, '_blank', 'noopener'); }
  catch (e) { if (w) w.close(); toast(e.status === 404 ? '자료 파일을 찾지 못했습니다' : e.message); }
}

/* 제품 이미지: 팀 파일함에서 받아 blob 주소로(한 번 받은 것은 다시 받지 않음) */
document.addEventListener('more:add', (e) => { if (e.detail.key === 'facts') fsPaintImgs(e.detail.box); }); // 더 보기로 붙인 줄의 그림
/* 요청 팩트시트 제품 사진(fs_img.py images, 2026-12-15): 다른 화면에 끼운 팩트시트 칸(fsq.js)은 각 탭이 그려 넣으므로, 새로 붙은 빈 그림 칸이 보이면 한 프레임 뒤 채운다 */
let fsImgRaf = 0;
new MutationObserver(() => {
  if (fsImgRaf) return;
  fsImgRaf = requestAnimationFrame(() => { fsImgRaf = 0; if (document.querySelector('[data-fs-img]:empty:not(.fs-noimg)')) fsPaintImgs(document); });
}).observe(document.documentElement, { childList: true, subtree: true });
function fsPaintImgs(root) {
  root.querySelectorAll('[data-fs-img]').forEach((el) => {
    const f = el.dataset.fsImg; if (el.firstChild) return;
    let p = fsS.imgs.get(f);
    if (!p) { p = G.get(`${fsUrl(`${FS_DIR}/${f}`)}/content`, { type: 'blob' }).then((b) => URL.createObjectURL(b)); p.catch(() => fsS.imgs.delete(f)); fsS.imgs.set(f, p); }
    p.then((u) => { if (!el.firstChild) { const im = new Image(); im.alt = ''; im.src = u; el.appendChild(im); } }).catch(() => { el.classList.add('fs-noimg'); });
  });
}

/* ---------- 그리기 ---------- */
// 자료에 있는 테마와 회사 수(많은 순)
// 테마: '직접 요청'(요청자가 사람인 줄, 2026-11-24 사용자 '자동으로 모으는 게 계속 올라오면 직접 요청한 게 안 보일 테니'. 파이프라인 자동은 빼기로 확정)
// + 요청 기록·팩트시트 theme + 엑스포 목록 K-Beauty. 한 회사가 두 테마에 들어갈 수 있다
const FS_DIRECT = '직접 요청';
const fsDirect = (x) => !!x.by && x.by !== FS_EXPO && !/자동/.test(x.by);
const fsHasTheme = (x, t) => (t === FS_DIRECT ? fsDirect(x) : x.theme === t);
const fsThemes = (a) => {
  const m = new Map(); a.forEach((x) => { if (fsDirect(x)) m.set(FS_DIRECT, (m.get(FS_DIRECT) || 0) + 1); if (x.theme) m.set(x.theme, (m.get(x.theme) || 0) + 1); });
  return [...m].sort((p, q) => q[1] - p[1] || p[0].localeCompare(q[0], 'ko'));
};
function fsSummary() {
  const all = fsAll(), a = typeof fvSplit === 'function' ? fvSplit(all, (x) => fsRefs(x).find((r) => fvSkip(r)) || fsRef(x))[0] : all; if (!a.length) return ''; // 관심 없음을 뺀 수: 목록 머리글과 같은 기준
  const wait = a.filter((x) => x.kind === 'req' && x.st?.wait && !x.st.failed).length;
  return `<span><b>${a.length.toLocaleString('ko-KR')}</b>곳</span>${wait ? `<span>처리 대기 <b>${wait}</b></span>` : ''}`;
}
/* 조건 줄(cond.js, 12/28). 테마와 요청자 항목은 지금 자료에 있는 이름을 그대로 쓰고 많은 순. 고른 값이 자료에서 빠지면 풀 수 있게 남긴다 */
const fsReady = () => !!fsS.at && !(typeof fqS === 'object' && !fqS.at);
const fsSplit = () => { const l = fsListItems(); return typeof fvSplit === 'function' ? fvSplit(l, (x) => fsRefs(x).find((r) => fvSkip(r)) || fsRef(x)) : [l, []]; };
const fsOpt = (k, l) => (fsS.fl[k] && !l.includes(fsS.fl[k]) ? [...l, fsS.fl[k]] : l).map((v) => [v, v]);
CD.fs = {
  v: () => fsS.fl, self: true, cnt: () => (fsReady() ? fsSplit()[0].length : null),
  apply: () => { viewSet('fs.fl', fsS.fl); viewSet('fs.sort2', fsS.sort); viewSet('fs.q', fsS.q); fsDraw(); },
  sort: { f: 'sort', l: '정렬', o: FS_SORTS, get: () => fsS.sort, set: (s, v) => { fsS.sort = v; } },
  defs: [{ f: 'thm', l: '테마', get o() { return fsOpt('thm', fsThemes(fsAll1()).map(([t]) => t)); } }, cdRev('최근 매출'), cdOp(), cdGr(),
    ...FS_FG.map(([f, l, o]) => ({ f, l, o: o.slice(1) })), { f: 'who', l: '요청자', get o() { return fsOpt('who', fsWhoList(fsAll1()).map(([w]) => w)); } }, cdMore([['nn', '값 없는 회사 포함']])],
  on: () => !!fsS.q.trim() || CD.fs.defs.some((d) => cdGet(d, fsS.fl)),
  reset: () => { CD.fs.defs.forEach((d) => cdSet(d, fsS.fl, '')); fsS.q = ''; const q = document.getElementById('fs-q'); if (q) q.value = ''; },
};
function fsBody() {
  if (!fsReady()) return '<div class="empty">불러오는 중…</div>'; // 두 자료를 다 읽고 한 번에
  const [a, skip] = fsSplit(), n = cdCnt('fs');
  if (!a.length && !skip.length) return fsAll().length ? '<div class="empty">조건에 맞는 회사가 없습니다.</div>' : '<div class="empty">아직 올라간 팩트시트가 없습니다.</div>';
  return `<div class="cd-cnt">회사${n}</div><div class="ipo-head fs-cols"><div>No.</div><div>회사${n}</div><div class="fs-c-by">요청</div><div class="fs-c-rev">최근 매출</div><div class="fs-c-opm">OPM</div><div class="fs-c-grow">매출 성장</div><div class="fs-c-stage">현재 투자 단계</div><div class="fs-c-total">누적 투자</div><div></div></div>${moreList('facts', a, (x, i) => fsRow(x, i), { sig: JSON.stringify([fsS.q, fsS.fl, fsS.sort, fsS.tab]), focus: fsS.focus ? (x) => fsRef(x) === fsS.focus || x.key === fsS.focus : null })}${typeof fvSkipTail === 'function' ? fvSkipTail(skip, 'facts', (x, i) => fsRow(x, a.length + i)) : ''}`;
}
function fsDraw() {
  const b = fsS.host?.querySelector('#fs-body'); if (!b || !b.isConnected) return;
  fsAllC = null; // 자료가 바뀐 뒤 부르기도 한다
  if (fsS.focus) { const x = fsFind(fsS.focus); if (x) fsS.focus = x.key; } // 엑스포 목록 번호로 왔으면 합친 줄로
  b.innerHTML = fsBody();
  const s = fsS.host.querySelector('#fs-sum'); if (s) s.innerHTML = fsSummary();
  cdDraw('fs');
  fsPaintImgs(b);
  if (fsS.focus) {
    const r = b.querySelector(`.ipo-row[data-fs="${CSS.escape(fsS.focus)}"]`);
    if (r) { fsS.focus = null; r.scrollIntoView({ block: 'start' }); }
  }
}
// 요청 목록·팩트시트(fsq.js)가 새로 읽히거나 바뀌면 fqPaint가 부른다
function fsReqPaint() { if (fsS.host?.isConnected) fsDraw(); fsSoloDraw(); }
// 줄을 갈아 끼운 뒤 포커스 되돌리기: 누르던 요소를 id, data-* 값(없으면 class)으로 새 줄에서 찾는다
const fsFKey = (root) => {
  const ae = document.activeElement; if (!ae || !root?.contains(ae) || ae === root) return '';
  if (ae.id) return `#${CSS.escape(ae.id)}`;
  const ds = [...ae.attributes].filter((a) => a.name.startsWith('data-')).map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join('');
  return ae.tagName.toLowerCase() + (ds || [...ae.classList].map((c) => `.${CSS.escape(c)}`).join(''));
};

async function fsPipeAdd(btn) {
  const k = btn.closest('[data-fs]')?.dataset.fs, x = k && fsFind(k);
  if (!x || btn.disabled || typeof pipeAdd !== 'function') return;
  const kb = btn === document.activeElement;
  btn.disabled = true;
  try { await pipeAdd({ src: '행사·IR', ref: `facts:${x.key}`, name: x.name }); } catch (e) { toast(e?.message || '파이프라인에 올리지 못했습니다.'); }
  const sel = `#fs-solo[data-fs="${CSS.escape(k)}"] .fs-sh-go > .rd-pipe`, p = document.querySelector(sel);
  if (p) {
    const had = kb || p === document.activeElement;
    p.outerHTML = fsPipe(x);
    if (had) document.querySelector(sel)?.focus({ preventScroll: true });
  }
}

function fsBind(root) {
  root.addEventListener('click', (ev) => {
    const t = ev.target;
    if (t.closest('[data-fv-tgl], [data-fv-skipgrp]')) return; // 관심 별·관심 없음 묶음은 fav.js가 document에서 받는다
    if (t.closest('#fs-ref')) { Promise.all([fsLoad(true), fqLoad(true)]).then(fsDraw).catch((e) => toast(e.message)); return; }
    const xb = t.closest('#fs-xlsx'); if (xb) { if (typeof fsxList === 'function') fsxList(xb); return; } // 엑셀: fsx.js(fs_xlsx.py와 같은 양식)
  });
  let qt = 0; const qGo = () => { clearTimeout(qt); qt = setTimeout(fsDraw, 150); }; // 검색: 150ms 모아서, 한글 조합 중엔 compositionend 때
  root.addEventListener('input', (ev) => { if (ev.target.id === 'fs-q') { fsS.q = ev.target.value; viewSet('fs.q', fsS.q); if (!ev.isComposing) qGo(); } });
  root.addEventListener('compositionend', (ev) => { if (ev.target.id === 'fs-q') qGo(); });
}

async function renderFacts(host) {
  fsS.host = host;
  host.innerHTML = `<div class="ipo-page fs-page" id="fs-root">
    <div class="ipo-top"><div class="ipo-sumrow" id="fs-sum"></div>
      ${infoBtn('deals/facts')}
      <button class="btn ghost" type="button" id="fs-xlsx">${ico('file', 'sm')}엑셀 다운로드</button>
      <button class="btn ghost" type="button" id="fs-ref">${ico('refresh', 'sm')}새로고침</button></div>
    <section class="card ipo-card">
      ${cdBar('fs', { id: 'fs-q', ph: '회사, 업종, 대표, 요청자', v: fsS.q })}
      <div class="ipo-body" id="fs-body"><div class="empty">불러오는 중…</div></div>
    </section></div>`;
  fsBind(host.querySelector('#fs-root'));
  if (typeof fqLoad === 'function') fqLoad(); // 다 읽으면 fqPaint → fsReqPaint로 다시 그린다
  try { await fsLoad(); } catch (e) { const b = host.querySelector('#fs-body'); if (b) b.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  if (fsS.host === host && host.isConnected) fsDraw();
  if (typeof pipeLoad === 'function') pipeLoad().then(() => { if (fsS.host === host && host.isConnected) fsDraw(); }).catch(() => {}); // '파이프라인에 있음' 표시
}

/* 한 회사 단독 화면 #facts/<키>(목록 줄을 누르면 새 탭으로 열림, 2026-12-04). 사이드바·위 띠 없이(app.js render가 body.fs-solo-on).
   12/04 오후 사용자 "잘 안 보이는 토글 별로, 글이 많아 가독성이 떨어져": 탭 없이 묶음을 위에서 아래로 다 펼치고 목차(PC 왼쪽 고정, 폰 위 가로 칩),
   맨 위 핵심 숫자 카드, 출처는 줄 끝 작은 글씨(fsTSolo), 빈 칸은 상자 아래 '확인 안 된 항목'으로. 관심(fav.js)·요청(fsq.js data-fq-req)·파이프라인(fsq.js data-fq-pipe)은 document에서 받는다 */
const FS_SECS = [['ov', '개요'], ['biz', '사업'], ['prod', '제품'], ['fin', '재무·주주'], ['inv', '투자유치·컨택'], ['view', '투자 판단']];
async function renderFactsSolo(host, key) {
  let k = key; try { k = decodeURIComponent(key); } catch { /* 그대로 */ }
  host.innerHTML = `<div class="fs-page fs-solo" id="fs-solo" data-fs="${esc(k)}"><div class="card"><div class="empty">불러오는 중…</div></div></div>`;
  const root = host.querySelector('#fs-solo');
  root.addEventListener('click', (ev) => {
    const t = ev.target;
    const irb = t.closest('[data-fs-ir]');
    if (irb) { fsIrOpen(irb.dataset.fsIr); return; }
    const pb = t.closest('[data-fs-pipe]');
    if (pb) { fsPipeAdd(pb); return; }
    const xb = t.closest('[data-fsx]');
    if (xb) { const x = fsFind(root.dataset.fs); if (x && typeof fsxOne === 'function') fsxOne(x, xb); return; }
    const tc = t.closest('[data-fs-toc]');
    if (tc) root.querySelector(`#fs-sec-${tc.dataset.fsToc}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  const sc = document.querySelector('.scroll'), onScroll = () => { if (!root.isConnected) { sc?.removeEventListener('scroll', onScroll); return; } fsSoloToc(root); };
  sc?.addEventListener('scroll', onScroll, { passive: true });
  if (typeof fqLoad === 'function') fqLoad(); // 다 읽으면 fqPaint → fsReqPaint로 다시 그린다
  try { await fsLoad(); } catch (e) { if (root.isConnected) root.innerHTML = `<div class="card"><div class="empty">${esc(e.message)}</div></div>`; return; }
  fsSoloDraw();
  if (typeof pipeLoad === 'function') pipeLoad().then(fsSoloDraw).catch(() => {}); // '파이프라인에 있음' 표시
}
// 목차: 화면 위쪽(120px)을 지난 마지막 묶음을 강조. 맨 아래까지 내렸으면 마지막 묶음
function fsSoloToc(root) {
  const sc = document.querySelector('.scroll'), secs = [...root.querySelectorAll('.fs-sec')]; if (!sc || !secs.length) return;
  const top = sc.getBoundingClientRect().top + 120, end = sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 4;
  let cur = secs[0];
  secs.forEach((s) => { if (s.getBoundingClientRect().top <= top) cur = s; });
  if (end) cur = secs[secs.length - 1];
  root.querySelectorAll('[data-fs-toc]').forEach((b) => {
    const on = b.dataset.fsToc === cur.dataset.sec;
    if (b.classList.contains('on') === on) return;
    b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'true' : 'false');
    if (on && b.parentElement.scrollWidth > b.parentElement.clientWidth) b.parentElement.scrollTo({ left: b.offsetLeft - 16, behavior: 'smooth' }); // 폰 가로 칩
  });
}
const fsNoSrc = (s) => String(s || '').replace(/\s*\[[^[\]]*\]/g, '').trim();
// 핵심 숫자: 자료에 있는 값만 카드로
function fsSoloKpis(x) {
  const ov = x.overview || {}, all = JSON.stringify(ov);
  const emp = all.match(/(?:임직원|직원 ?수|종업원)[^0-9]{0,12}([\d,]+)\s*명/), est = String(ov['설립'] || '').match(/(19|20)\d{2}/);
  const top = x.top && x.top.name && !fsIsNA(x.top.name) ? x.top : null;
  const c = [
    x.r25 != null && [`${x.fy ? `${x.fy}년 ` : ''}매출`, fsEok(x.r25)],
    x.o25 != null && ['영업이익', fsEok(x.o25), x.o25 < 0 ? '적자' : x.opm != null ? `이익률 ${fsPct(x.opm)}` : '', x.o25 < 0 ? 'neg' : ''],
    x.cagr != null && ['매출 성장', fsPct(x.cagr, true), '연평균', x.cagr < 0 ? 'neg' : ''],
    x.stage && !fsIsNA(x.stage) && ['투자 단계', fsStageShort(x.stage).t, '', 'txt'],
    x.total != null && ['누적 투자', fsTotal(x.total)],
    top && ['최대주주', fsNoSrc(top.name), fsIsNA(top.pct) ? '' : fsNoSrc(top.pct), 'txt'],
    emp && ['임직원', `${emp[1]}명`],
    est && ['설립', `${est[0]}년`, '', 'est'],
  ].filter(Boolean);
  const odd = est && c.length % 3 === 1 ? ' odd' : ''; // 폰 3열: 설립 카드를 빼면 줄이 꽉 찰 때만 뺌(12/04 사용자, 2027-01-01 두 열에서 세 열로)
  return c.length ? `<div class="fs-kpis${odd}">${c.map(([k, v, s, cls]) => `<div class="fs-kpi${cls ? ` ${cls}` : ''}"><div class="k">${esc(k)}</div><div class="v">${esc(v)}</div>${s ? `<div class="s">${esc(s)}</div>` : ''}</div>`).join('')}</div>` : '';
}
// 개요 묶음(손익은 재무·주주 묶음에만)
function fsSoloOv(x) {
  const links = [[x.overview?.['홈페이지'] || x.home, '홈페이지']].filter(([u]) => u && !/확인 필요/.test(u))
    .map(([u, l]) => `<a class="ipo-a" href="${esc(fsUrlOf(String(u).split(/\s/)[0]))}" target="_blank" rel="noopener">${l}${ico('ext', 'sm')}</a>`).join('');
  return `<div class="ipo-stack">${fsBox('기업 개요', `${fsKvs(x.overview, ['기업명', '산업군 / 섹터', '대표자', '설립', '본사 소재지', '사업자등록번호', '상장 여부', '기업 형태'])}${fsKv('부스', x.booth)}${links ? `<div class="ipo-links">${links}</div>` : ''}`)}
    ${fsV(x.growth) ? fsBox('성장 요약', fsBul(x.growth)) : ''}${fsDefBox(x)}</div>`;
}
function fsSoloBody(x) {
  const pane = { ov: fsSoloOv, biz: fsPaneBiz, prod: fsPaneProd, fin: fsPaneFin, inv: fsPaneInv, view: fsPaneView, news: fsPaneNews, pco: () => `<section class="ipo-box"><div class="ipo-box-b">${pcoHtml(pcoFor(x.name))}</div></section>` };
  const base = fnRows(x).length ? [...FS_SECS, ['news', '기사']] : FS_SECS; // 기사는 모은 것이 있을 때만
  const SECS = typeof pcoSecs === 'function' ? pcoSecs(base, 'view', x.name) : base; // 모회사 의견(pco.js)은 의견이 있을 때만
  const secs = SECS.map(([k, t]) => {
    let b;
    try { b = pane[k](x); } catch { b = '<div class="empty">이 회사 자료 형식이 올바르지 않습니다</div>'; }
    const rest = fsSoloTail(); // 상자에 못 붙은 빈 칸·메모
    return `<section class="fs-sec" id="fs-sec-${k}" data-sec="${k}"><h2>${t}</h2>${b}${rest ? `<div class="fs-sec-tail">${rest}</div>` : ''}</section>`;
  }).join('');
  return `<div class="fs-solo-grid"><nav class="fs-toc" aria-label="목차">${SECS.map(([k, t], i) => `<button type="button" data-fs-toc="${k}" class="${i ? '' : 'on'}" aria-current="${!i}">${t}</button>`).join('')}</nav><div class="fs-secs">${secs}</div></div>`;
}
// 머리: 이름, 업종, 작성·요청 상태 / 관심 | 원래 화면, 다시 요청, 파이프라인(주 버튼)
function fsSoloHead(x) {
  const sec = fsNoSrc(x.overview?.['산업군 / 섹터'] || x.biz || '');
  let meta = [], acts = '';
  // 엑셀(fsx.js): 팩트시트가 있을 때만
  const xls = typeof fsxOne === 'function' && (x.kind !== 'req' || x.st?.fs) ? `<button type="button" class="btn ghost sm" data-fsx>${ico('file', 'sm')}엑셀</button>` : '';
  if (x.kind === 'req') {
    if (!fqS.ctx.has(x.key)) fqS.ctx.set(x.key, { name: x.name, label: x.src, legacy: null, hint: () => fqS.req.find((y) => y.key === x.key)?.hint || '' });
    const { fs, r, wait, failed } = fqState(x.key, null), who = r ? [r.by, fqWhen(r.at)].filter(Boolean).join(' ') : '';
    meta = failed ? ['만들지 못했습니다'] : wait ? [`${fs ? '다시 요청됨' : '요청됨'} ${who}`, `${fqNext()} 처리`] : [fs?.made && `작성 ${fs.made}`, x.src && `${x.src}에서 요청`, r?.by && r.by];
    const tab = typeof ppTabOf === 'function' ? ppTabOf(x.key) : null;
    acts = `${tab ? `<a class="ipo-a" href="${tab[0]}" data-fq-go="${esc(x.key)}">${esc(x.src || tab[1])}에서 보기${ico('right', 'sm')}</a>` : ''}${fqBtn(failed || !wait ? (fs ? '다시 요청' : '팩트시트 요청') : '요청 취소', wait && !failed, x.key)}${xls}${typeof fqPipe === 'function' ? fqPipe(x) : ''}`;
  } else {
    meta = [x.made && `작성 ${x.made}`, FS_EXPO];
    acts = `${xls}${fsPipe(x)}`;
  }
  const fav = typeof fvHead === 'function' ? fvHead(fsRef(x), x) : '';
  return `<header class="fs-sh"><div class="fs-sh-t"><h1>${esc(x.name)}</h1>${sec ? `<p class="fs-sh-sub">${esc(sec)}</p>` : ''}${meta.filter(Boolean).length ? `<p class="fs-sh-meta">${meta.filter(Boolean).map((m) => `<span>${esc(m)}</span>`).join('')}</p>` : ''}</div>
    <div class="fs-sh-acts" data-fq="${esc(x.key)}"><span class="fs-sh-fav">${fav}</span><span class="fs-sh-go">${acts}</span></div></header>`;
}
function fsSoloDraw() {
  const root = document.getElementById('fs-solo'); if (!root || !fsS.at || (typeof fqS === 'object' && !fqS.at)) return;
  const x = fsFind(root.dataset.fs);
  if (!x) { root.innerHTML = '<div class="card"><div class="empty">이 회사 팩트시트를 찾지 못했습니다.</div></div>'; document.title = '팩트시트 - UNIVERSE WORKS'; return; }
  const fk = fsFKey(root), has = x.kind !== 'req' || !!x.st?.fs;
  root.dataset.fs = x.key;
  fsS.solo = true; fsS.miss = []; fsS.memo = []; fsSrcSet(x);
  try {
    const sum = x.business?.['사업 정의'];
    root.innerHTML = `${fsSoloHead(x)}${has ? `${fsSoloKpis(x)}${fsV(sum) ? `<div class="fs-sum">${fsBul(sum)}</div>` : ''}${fsSoloBody(x)}` : '<div class="card"><div class="empty">아직 만든 팩트시트가 없습니다.</div></div>'}`;
  } finally { fsS.solo = false; fsS.miss = []; fsS.memo = []; fsS.src = null; }
  document.title = `${x.name} 팩트시트 - UNIVERSE WORKS`;
  fsPaintImgs(root);
  fsSoloToc(root);
  if (typeof pcoLoad === 'function') pcoLoad(fsSoloDraw);
  fnLoad();
  if (fk) root.querySelector(fk)?.focus({ preventScroll: true });
}

// 관심·관심 없음을 바꾸거나 처음 읽었을 때(fav.js)
window.addEventListener('fv-change', () => { if (fsS.host?.isConnected && fsS.at) fsDraw(); fsSoloDraw(); });

/* 다른 화면(파이프라인 '팩트시트에서 보기')에서 한 회사 줄로 갈 때(목록 안 펼침은 12/04에 없앰). 주소 이동은 부르는 쪽이 한다. 엑스포 목록 번호로 오면 fsDraw가 합친 줄로 바꾼다 */
function factsFocus(no) {
  const k = String(no ?? ''); if (!k) return;
  fsS.q = ''; fsS.fl = { thm: '', rev: '', op: '', opMode: fsS.fl.opMode || 'a', gr: '', nn: '', stg: '', who: '' }; fsS.focus = k;
  viewSet('fs.q', ''); viewSet('fs.fl', fsS.fl);
}
