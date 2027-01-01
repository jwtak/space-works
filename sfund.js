/* UNIVERSE WORKS — 딜소싱 › 출자사업 › 우주 펀드(#deals/sfund) (2026-12-05 사용자 요청: 스페이스가 들어가는 투자조합 전체, 그 조합이 투자한 회사 전체, 조합끼리 겹치는 회사)
   자료: data/space_funds.json(딜레이더 space_funds.py가 조사 폴더의 A1_funds.json·A2_portfolio.json을 바꿔 올림, 형식은 딜레이더 CONTRACT.md 「space_funds.json」). 이 화면은 읽기만.
   보기 셋: 조합(누르면 그 조합의 투자기업) | 투자기업(누르면 투자 이력과 출처) | 중복(둘 이상 조합이 투자한 회사 × 조합 표)
   구분 focus: core 우주 주목적, adjacent 우주 일부, excluded 이름만 겹침. 이름만 겹침은 구분에서 골라야 보이고 수에도 안 넣는다.
   등급 grade: A 조합 이름이 출처에 그대로, B 펀드 통칭으로, C 운용사 투자만 확인. 중복 보기에서 A, B 등급 조합이 둘 미만인 회사(C 등급으로만 겹침)는 흐리게 아래로.
   조합을 못 이은 투자 건은 자료에서 운용사 묶음(gpOnly, '조합 미확인'), 조합 목록에 없는 이름은 unlisted('목록 밖')로 온다.
   우리와 겹침 ours: pipeline 파이프라인, fav 관심 기업(탁지원 계정 기준), fs 팩트시트, deep 딥테크, space 우주·방산 후보. 변환할 때 계산한 값이라 다음 변환 때 바뀐다.
   팩트시트 요청과 관심(☆)은 있는 팩트시트 키, 없으면 space:<이름>(우주·방산 후보와 같은 키, fs_req.py ANGLES 'space:').
   ipo.css(목록·펼친 행)·radar.css·pe.css(.pe-grp·.pe-gn)·filt.css 클래스를 쓰고 새것만 sfund.css. 접두어 uf */

const UF_FILE = 'data/space_funds.json';
const UF_TTL = 5 * 60000;
const UF_VIEWS = [['fund', '조합'], ['co', '투자기업'], ['dup', '중복']];
const UF_FOCUS = [['', '전체'], ['core', '우주 주목적'], ['adjacent', '우주 일부'], ['excluded', '이름만 겹침']];
const UF_FOCUS_L = { adjacent: '우주 일부', excluded: '이름만 겹침' };
const UF_GRADE = [['', '전체'], ['A', 'A'], ['AB', 'A, B'], ['C', 'C']];
const UF_GRADE_T = { A: '조합 이름이 출처에 그대로', B: '펀드 통칭으로 확인', C: '운용사 투자만 확인' };
const UF_OURS = [['', '전체'], ['1', '겹침만']];
const UF_OURS_L = { pipeline: '파이프라인', fav: '관심 기업', fs: '팩트시트', deep: '기술성장기업', space: '우주·방산 후보' };
const UF_KEYS = ['view', 'q', 'focus', 'grade', 'ours'];

const ufS = (() => {
  const v = viewGet('sfund', null) || {};
  const s = { view: 'fund', q: '', focus: '', grade: '', ours: '', data: null, at: 0, loading: null, host: null, err: '', fopen: new Set(), open: new Set(), jump: '', calc: null };
  UF_KEYS.forEach((k) => { if (typeof v[k] === 'string') s[k] = v[k]; });
  if (!UF_VIEWS.some(([k]) => k === s.view)) s.view = 'fund';
  return s;
})();
const ufSave = () => viewSet('sfund', Object.fromEntries(UF_KEYS.map((k) => [k, ufS[k]])));

/* ---------- 자료 ---------- */
const ufStr = (v) => (v == null || typeof v === 'object' ? '' : String(v).trim());
const ufNum = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const ufArr = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const ufList = (v) => (Array.isArray(v) ? v.map(ufStr).filter(Boolean) : []);
const ufSrcs = (v) => ufArr(v).map((x) => ({ label: ufStr(x.label), url: /^https?:\/\/\S+$/i.test(ufStr(x.url)) ? ufStr(x.url) : '' })).filter((x) => x.label || x.url);
function ufNorm(raw) {
  const funds = ufArr(raw.funds).filter((f) => ufStr(f.id) && ufStr(f.name)).map((f) => ({
    id: ufStr(f.id), name: ufStr(f.name), formal: f.formal !== false, aka: ufList(f.aka), gp: ufList(f.gp), type: ufStr(f.type), program: ufStr(f.program),
    focus: ['core', 'adjacent', 'excluded'].includes(f.focus) ? f.focus : 'core', formed: ufStr(f.formed), size: ufNum(f.size), sizeTxt: ufStr(f.sizeTxt), maturity: ufStr(f.maturity), maturityTxt: ufStr(f.maturityTxt),
    lps: ufArr(f.lps).map((l) => ({ name: ufStr(l.name), amt: ufNum(l.amt) })).filter((l) => l.name), note: ufStr(f.note), sources: ufSrcs(f.sources),
    gpOnly: f.gpOnly === true, unlisted: f.unlisted === true,
  }));
  const fmap = new Map(funds.map((f) => [f.id, f]));
  const items = ufArr(raw.items).filter((x) => ufStr(x.id) && ufStr(x.name)).map((x) => {
    const deals = ufArr(x.deals).filter((d) => fmap.has(ufStr(d.f))).map((d) => ({
      f: ufStr(d.f), fund: fmap.get(ufStr(d.f)), gp: ufList(d.gp), date: ufStr(d.date), round: ufStr(d.round), amt: ufNum(d.amt), amtTxt: ufStr(d.amtTxt), total: ufNum(d.total), totalTxt: ufStr(d.totalTxt),
      grade: ['A', 'B', 'C'].includes(d.grade) ? d.grade : '', co: ufList(d.co), note: ufStr(d.note), sources: ufSrcs(d.sources),
    }));
    const ours = ufArr(x.ours).filter((o) => UF_OURS_L[o.k]).map((o) => ({ k: o.k, id: ufStr(o.id), key: ufStr(o.key), st: ufStr(o.st) }));
    const o = { id: ufStr(x.id), name: ufStr(x.name), alt: ufList(x.alt), info: ufStr(x.info), ours, deals };
    o.q = [o.name, ...o.alt, o.info, ...deals.flatMap((d) => [d.fund.name, ...d.fund.aka, ...d.fund.gp, ...d.gp, d.round, ...d.co])].join(' ').toLowerCase();
    return o;
  }).filter((x) => x.deals.length);
  funds.forEach((f) => {
    const cos = items.filter((x) => x.deals.some((d) => d.f === f.id)).map((x) => x.name);
    f.q = [f.name, ...f.aka, ...f.gp, f.type, f.program, f.note, ...f.lps.map((l) => l.name), ...cos].join(' ').toLowerCase();
  });
  return { generated: ufStr(raw.generated), asof: ufStr(raw.asof), source: ufStr(raw.source), funds, items };
}
function ufLoad(force) {
  if (!force && ufS.at && Date.now() - ufS.at < UF_TTL) return Promise.resolve();
  if (!ufS.loading) {
    ufS.loading = (async () => {
      let d;
      try { d = await STORE.readText(UF_FILE); } catch (e) { if (e.status === 404) { ufS.data = null; ufS.calc = null; ufS.at = Date.now(); return; } throw e; }
      let raw = null;
      if (d.text) { try { raw = JSON.parse(d.text); } catch { throw new Error('우주 펀드 자료 형식이 올바르지 않습니다'); } }
      ufS.data = raw && typeof raw === 'object' ? ufNorm(raw) : null; ufS.calc = null; ufS.at = Date.now();
    })().finally(() => { ufS.loading = null; });
  }
  return ufS.loading;
}

/* ---------- 조건에 맞는 조합, 투자 건, 회사별 조합 수 ---------- */
const ufFundOk = (f, focus = ufS.focus) => (focus === 'all' || (focus ? f.focus === focus : f.focus !== 'excluded')); // 'all' = 엑셀(이름만 겹침까지)
const ufGradeOk = (d, g = ufS.grade) => !g || (g === 'AB' ? d.grade === 'A' || d.grade === 'B' : d.grade === g);
const ufAB = (d) => d.grade === 'A' || d.grade === 'B';
// 회사 하나: 지금 구분, 등급에 맞는 투자 건과 조합(같은 조합의 후속 투자는 한 조합)
function ufCoOf(x, focus, grade) {
  const ds = x.deals.filter((d) => ufFundOk(d.fund, focus) && ufGradeOk(d, grade));
  const fs = [...new Map(ds.map((d) => [d.f, d.fund])).values()];
  const last = ds.reduce((a, d) => (d.date && d.date > (a?.date || '') ? d : a), null);
  return { x, id: x.id, ds, fs, n: fs.length, ab: new Set(ds.filter(ufAB).map((d) => d.f)).size, date: last?.date || '', round: (last || ds[0])?.round || '' };
}
function ufCalc() {
  const sig = `${ufS.focus}|${ufS.grade}`;
  if (ufS.calc?.sig === sig) return ufS.calc;
  const cos = (ufS.data?.items || []).map((x) => ufCoOf(x, ufS.focus, ufS.grade)).filter((c) => c.n);
  const byFund = new Map();
  cos.forEach((c) => c.ds.forEach((d) => { if (!byFund.has(d.f)) byFund.set(d.f, []); byFund.get(d.f).push({ c, d }); }));
  byFund.forEach((l) => l.sort((a, b) => (b.d.date || '').localeCompare(a.d.date || '') || a.c.x.name.localeCompare(b.c.x.name, 'ko')));
  return (ufS.calc = { sig, cos, byId: new Map(cos.map((c) => [c.id, c])), byFund });
}
// 요약 줄 수: 필터와 상관없이 이름만 겹침을 뺀 전체
function ufBase() {
  const d = ufS.data; if (!d) return null;
  if (d.base) return d.base;
  const cos = d.items.map((x) => ufCoOf(x, '', '')).filter((c) => c.n);
  return (d.base = { funds: d.funds.filter((f) => f.focus !== 'excluded' && !f.gpOnly && !f.unlisted).length, nameOnly: d.funds.filter((f) => f.focus === 'excluded' && !f.gpOnly && !f.unlisted).length, cos: cos.length, dup: cos.filter((c) => c.n >= 2).length, weak: cos.filter((c) => c.n >= 2 && c.ab < 2).length, ours: cos.filter((c) => c.x.ours.length).length });
}
const ufFundCos = (f) => new Set((ufCalc().byFund.get(f.id) || []).map((e) => e.c.id)).size;
const UF_FORD = { core: 0, adjacent: 1, excluded: 2 };
function ufFundList() {
  const q = ufS.q.trim().toLowerCase();
  return (ufS.data?.funds || []).filter((f) => ufFundOk(f) && (!q || f.q.includes(q)) && (!(f.gpOnly || f.unlisted) || ufFundCos(f)))
    .sort((a, b) => UF_FORD[a.focus] - UF_FORD[b.focus] || (a.gpOnly || a.unlisted ? 1 : 0) - (b.gpOnly || b.unlisted ? 1 : 0) || (b.formed || '0').localeCompare(a.formed || '0') || a.name.localeCompare(b.name, 'ko'));
}
function ufCoList(dupOnly) {
  const q = ufS.q.trim().toLowerCase();
  const l = ufCalc().cos.filter((c) => (!q || c.x.q.includes(q)) && (dupOnly ? c.n >= 2 : !ufS.ours || c.x.ours.length));
  if (dupOnly) return l.sort((a, b) => (b.ab >= 2) - (a.ab >= 2) || b.n - a.n || b.ab - a.ab || a.x.name.localeCompare(b.x.name, 'ko'));
  return l.sort((a, b) => (b.date || '0').localeCompare(a.date || '0') || a.x.name.localeCompare(b.x.name, 'ko'));
}

/* ---------- 그리기 ---------- */
const UF_NA = '<span class="muted">–</span>';
const ufYmd = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? yymd(d) : /^\d{4}-\d{2}$/.test(d) ? `${d.slice(2, 4)}.${d.slice(5, 7)}` : /^\d{4}$/.test(d) ? d : '');
const ufEok = (v) => (v == null ? '' : `${v.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}억`);
const ufAmt = (n, t) => (n != null ? ufEok(n) : t);
const ufCell = (v) => (v ? `<span class="rd-clamp">${esc(v)}</span>` : UF_NA);
// 결성액: 숫자가 없으면 원문(sizeTxt)을 줄여서 '약 53억(추정)', 전체는 툴팁과 펼친 칸. 만기: 청산, 해산 조합은 날짜 대신 원문(maturityTxt)
const ufSizeShort = (f) => { const t = f.sizeTxt; if (!t) return ''; const b = t.split('(')[0].trim().replace(/(\d)$/, '$1억'); return /추정/.test(t) ? `${b}(추정)` : b; };
const ufSizeCell = (f) => (f.size != null ? esc(ufEok(f.size)) : f.sizeTxt ? `<span class="rd-clamp" title="${esc(f.sizeTxt)}">${esc(ufSizeShort(f))}</span>` : UF_NA);
const ufGone = (f) => /^(청산|해산)/.test(f.maturityTxt);
const ufMatCell = (f) => (ufGone(f) ? `<span class="rd-clamp" title="${esc(f.maturityTxt)}">${esc(f.maturityTxt)}</span>` : ufYmd(f.maturity) ? (f.maturityTxt ? `<span title="${esc(f.maturityTxt)}">${ufYmd(f.maturity)}</span>` : ufYmd(f.maturity)) : f.maturityTxt ? ufCell(f.maturityTxt) : UF_NA);
const ufChev = () => `<span class="ipo-chev" aria-hidden="true">${ico('right', 'sm')}</span>`;
const ufKv = (k, v) => (v ? `<div class="ipo-kv"><div class="k">${k}</div><div class="v">${v}</div></div>` : '');
const ufBox = (t, body, cls = '') => (body ? `<section class="ipo-box"><div class="ipo-box-h">${t}</div><div class="ipo-box-b${cls}">${body}</div></section>` : '');
const ufTag = (t, cls = '', tip = '') => `<span class="rd-fs-tag${cls ? ` ${cls}` : ''}"${tip ? ` title="${esc(tip)}"` : ''}>${esc(t)}</span>`;
const ufSrcHtml = (l) => (l.length ? l.map((s) => (s.url ? `<a class="uf-src" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" title="${esc(s.label || s.url)}">${esc(s.label || s.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0])}</a>` : `<span class="uf-src">${esc(s.label)}</span>`)).join('') : UF_NA);
const ufGrade = (g) => (g ? `<span class="uf-g uf-g${g}" title="${esc(UF_GRADE_T[g])}">${g}</span>` : UF_NA);
const ufFundTags = (f) => `${UF_FOCUS_L[f.focus] ? ufTag(UF_FOCUS_L[f.focus], 'uf-grey') : ''}${f.gpOnly ? ufTag('조합 미확인', 'uf-grey', '운용사 투자만 확인, 어느 조합인지 확인 전') : f.unlisted ? ufTag('목록 밖', 'uf-grey', '조합 목록에 없는 이름') : f.formal ? '' : ufTag('통칭', 'uf-grey', '정식 조합명 확인 전')}`;
// 표(펼친 칸, 중복 보기): 머리글과 값 시작선이 같고 전부 왼쪽 정렬, 열 너비 같게
const ufTable = (heads, rows, cls = '') => `<div class="uf-tw"><table class="uf-tbl${cls ? ` ${cls}` : ''}" style="--uf-n:${heads.length}"><thead><tr>${heads.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;

const UF_FHEAD = '<div class="ipo-head ipo-cols uf-fund"><div>조합</div><div>운용사</div><div>출자사업</div><div>결성일</div><div>결성액</div><div>만기</div><div>투자기업</div><div></div></div>';
function ufFundRow(f) {
  const open = ufS.fopen.has(f.id), n = ufFundCos(f), gp = f.gp.join(', ');
  return `<div class="ipo-row${open ? ' open' : ''}" data-fid="${esc(f.id)}">
    <div class="ipo-line ipo-cols uf-fund">
      <div class="ipo-c-name"><button type="button" class="ipo-ttl" aria-expanded="${open}">${esc(f.name)}</button>${ufFundTags(f)}
        <div class="rd-pair"><span class="uf-w1">${gp ? esc(gp) : UF_NA}</span><span>${ufSizeCell(f)}</span><span>${n ? `투자기업 ${n}` : ''}</span></div></div>
      <div class="rd-mh">${ufCell(gp)}</div>
      <div class="rd-mh">${ufCell(f.program)}</div>
      <div class="rd-mh">${ufYmd(f.formed) || UF_NA}</div>
      <div class="rd-mh">${ufSizeCell(f)}</div>
      <div class="rd-mh">${ufMatCell(f)}</div>
      <div class="rd-mh">${n ? `${n}곳` : UF_NA}</div>
      <div class="ipo-c-st">${ufChev()}</div>
    </div>${open ? ufFundDetail(f) : ''}</div>`;
}
const ufCoBtn = (c) => `<button type="button" class="uf-lnk" data-uf-co="${esc(c.id)}">${esc(c.x.name)}</button>${c.n >= 2 ? ufTag(`중복 ${c.n}`, c.ab < 2 ? 'uf-grey' : '', c.fs.map(ufFName).join(', ')) : ''}`;
function ufFundDetail(f) {
  const pf = ufCalc().byFund.get(f.id) || [];
  const rows = pf.map(({ c, d }) => `<tr><td>${ufCoBtn(c)}</td><td>${ufYmd(d.date) || UF_NA}</td><td>${d.round ? esc(d.round) : UF_NA}</td><td>${ufAmt(d.amt, d.amtTxt) ? esc(ufAmt(d.amt, d.amtTxt)) : UF_NA}</td><td>${ufGrade(d.grade)}</td><td>${ufSrcHtml(d.sources)}</td></tr>`);
  const tbl = pf.length ? ufTable(['회사', '투자 시기', '라운드', '금액', '등급', '출처'], rows) : '<div class="empty">확인된 투자기업이 없습니다.</div>';
  const lps = f.lps.map((l) => `${esc(l.name)}${l.amt != null ? ` ${esc(ufEok(l.amt))}` : ''}`).join('<br>');
  const a = `${ufKv('조합명', f.formal ? esc(f.name) : '<span class="muted">확인 전</span>')}${ufKv('통칭', esc((f.formal ? f.aka : [f.name, ...f.aka]).join(', ')))}${ufKv('운용사', esc(f.gp.join(', ')))}${ufKv('유형', esc(f.type))}${ufKv('출자사업', esc(f.program))}${ufKv('결성일', ufYmd(f.formed))}${ufKv('결성액', esc(f.size != null ? ufEok(f.size) : f.sizeTxt))}${ufKv('만기', f.maturityTxt ? esc(f.maturityTxt) : ufYmd(f.maturity))}`;
  const b = `${ufKv('출자자', lps)}${ufKv('비고', esc(f.note))}${ufKv('출처', f.sources.length ? `<div class="uf-srcs">${ufSrcHtml(f.sources)}</div>` : '')}`;
  return `<div class="ipo-detail"><div class="ipo-pane uf-pane"><div class="ipo-stack">${ufBox(`투자기업${pf.length ? ` <span class="muted">${new Set(pf.map((e) => e.c.id)).size}곳</span>` : ''}`, tbl, ' uf-tb')}
    <div class="ipo-two-col"><div class="ipo-stack">${ufBox('조합', a)}</div><div class="ipo-stack">${ufBox('출자자와 출처', b)}</div></div></div></div></div>`;
}

const UF_CHEAD = '<div class="ipo-head ipo-cols uf-co"><div>회사</div><div>업종</div><div>투자 조합</div><div>최근 투자</div><div>라운드</div><div>우리와 겹침</div><div></div></div>';
const ufFName = (f) => (f.gpOnly ? `${f.name} 조합 미확인` : f.name);
const ufOursTxt = (x) => x.ours.map((o) => UF_OURS_L[o.k]).join(', ');
function ufCoRow(c) {
  const x = c.x, open = ufS.open.has(x.id), fs = c.fs.map(ufFName).join(', '), ours = ufOursTxt(x);
  return `<div class="ipo-row${open ? ' open' : ''}" data-id="${esc(x.id)}">
    <div class="ipo-line ipo-cols uf-co">
      <div class="ipo-c-name"><button type="button" class="ipo-ttl" aria-expanded="${open}">${esc(x.name)}</button>${c.n >= 2 ? ufTag(`중복 ${c.n}`, c.ab < 2 ? 'uf-grey' : '') : ''}
        <div class="rd-pair"><span class="uf-w1">${ufYmd(c.date) || UF_NA}</span><span>${esc(fs)}</span></div>${ours ? `<div class="rd-pair uf-ours"><span>${esc(ours)}</span></div>` : ''}</div>
      <div class="rd-mh">${ufCell(x.info)}</div>
      <div class="rd-mh">${ufCell(fs)}</div>
      <div class="rd-mh">${ufYmd(c.date) || UF_NA}</div>
      <div class="rd-mh">${ufCell(c.round)}</div>
      <div class="rd-mh uf-ours">${ours ? `<span class="rd-clamp">${esc(ours)}</span>` : UF_NA}</div>
      <div class="ipo-c-st">${ufChev()}</div>
    </div>${open ? ufCoDetail(c) : ''}</div>`;
}
const ufRef = (x) => x.ours.find((o) => o.k === 'fs')?.key || x.ours.find((o) => o.k === 'space')?.id || `space:${x.name}`;
function ufOursLinks(x) {
  const a = (href, t, blank) => `<a class="uf-src" href="${esc(href)}"${blank ? ' target="_blank" rel="noopener"' : ''}>${esc(t)}</a>`;
  return x.ours.map((o) => {
    if (o.k === 'pipeline') return o.id ? a(`#pipeline/${encodeURIComponent(o.id)}`, `파이프라인${o.st ? ` ${o.st}` : ''}`, true) : a('#deals/pipeline', '파이프라인');
    if (o.k === 'fs') return o.key ? a(`#facts/${encodeURIComponent(o.key)}`, '팩트시트', true) : a('#deals/facts', '팩트시트');
    if (o.k === 'space') return `<button type="button" class="uf-src" data-uf-space="${esc(o.id)}">우주·방산 후보</button>`;
    return a(o.k === 'deep' ? '#deals/deep' : '#deals/fav', UF_OURS_L[o.k]);
  }).join('');
}
function ufCoDetail(c) {
  const x = c.x, ref = ufRef(x), hint = { name: x.name, alt: x.alt, product: x.info, inv: c.ds.map((d) => [d.fund.name, ufYmd(d.date), d.round].filter(Boolean).join(' ')).join(' / ') };
  const rows = c.ds.map((d) => `<tr><td><button type="button" class="uf-lnk" data-uf-fund="${esc(d.f)}">${esc(d.fund.name)}</button>${ufFundTags(d.fund)}${d.co.length ? `<div class="uf-sub">공동 ${esc(d.co.join(', '))}</div>` : ''}${d.note ? `<div class="uf-sub">${esc(d.note)}</div>` : ''}</td>
    <td>${esc((d.gp.length ? d.gp : d.fund.gp).join(', ')) || UF_NA}</td><td>${ufYmd(d.date) || UF_NA}</td><td>${d.round ? esc(d.round) : UF_NA}</td>
    <td>${ufAmt(d.amt, d.amtTxt) ? esc(ufAmt(d.amt, d.amtTxt)) : UF_NA}${ufAmt(d.total, d.totalTxt) ? `<div class="uf-sub">라운드 ${esc(ufAmt(d.total, d.totalTxt))}</div>` : ''}</td><td>${ufGrade(d.grade)}</td><td>${ufSrcHtml(d.sources)}</td></tr>`);
  const ours = x.ours.length ? `<div class="uf-srcs uf-row">${ufOursLinks(x)}</div>` : '';
  return `<div class="ipo-detail"><div class="ipo-dhead">${x.info ? `<p class="ipo-sum1">${esc(x.info)}</p>` : '<p></p>'}<div class="ipo-acts">${typeof fqHead === 'function' ? fqHead(ref, hint) : ''}</div></div>
    <div class="ipo-pane uf-pane"><div class="ipo-stack">${typeof fqBox === 'function' ? fqBox(ref, hint, '우주 펀드') : ''}
      ${ufBox(`투자 이력 <span class="muted">조합 ${c.n}</span>`, ufTable(['조합', '운용사', '투자 시기', '라운드', '금액', '등급', '출처'], rows), ' uf-tb')}
      ${ufBox('우리와 겹침', ours)}${x.alt.length ? ufBox('다른 이름', `<div class="uf-alt">${esc(x.alt.join(', '))}</div>`) : ''}</div></div></div>`;
}

// 중복: 회사 × 조합. 칸에는 등급과 투자 시기, 출처가 있으면 등급이 링크
function ufDupBody() {
  const l = ufCoList(true);
  if (!l.length) return `<div class="empty">${ufS.q.trim() || ufS.focus || ufS.grade ? '조건에 맞는 중복 투자기업이 없습니다.' : '둘 이상 조합이 투자한 회사가 아직 없습니다.'}</div>`;
  const cnt = new Map();
  l.forEach((c) => c.fs.forEach((f) => cnt.set(f, (cnt.get(f) || 0) + 1)));
  const cols = [...cnt.keys()].sort((a, b) => cnt.get(b) - cnt.get(a) || UF_FORD[a.focus] - UF_FORD[b.focus] || a.name.localeCompare(b.name, 'ko'));
  const heads = ['회사', ...cols.map((f) => `<button type="button" class="uf-lnk uf-mxh" data-uf-fund="${esc(f.id)}" title="${esc([f.name, f.gp.join(', ')].filter(Boolean).join(' / '))}"><span class="rd-clamp">${esc(ufFName(f))}</span></button><div class="uf-sub">${cnt.get(f)}곳</div>`)];
  const cell = (c, f) => {
    const ds = c.ds.filter((d) => d.f === f.id); if (!ds.length) return '<td></td>';
    const d = ds.reduce((a, b) => ((b.grade || 'Z') < (a.grade || 'Z') ? b : a)), src = ds.flatMap((y) => y.sources).find((s0) => s0.url);
    const tip = ds.map((y) => [ufYmd(y.date), y.round, ufAmt(y.amt, y.amtTxt), y.grade && `${y.grade} ${UF_GRADE_T[y.grade]}`].filter(Boolean).join(', ')).join(' / ');
    const g = d.grade || '–', when = ufYmd(ds.map((y) => y.date).sort().pop() || '');
    return `<td title="${esc(tip)}">${src ? `<a class="uf-g uf-g${esc(d.grade)}" href="${esc(src.url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(`${c.x.name} ${f.name} 출처`)}">${g}</a>` : `<span class="uf-g uf-g${esc(d.grade)}">${g}</span>`}${when ? `<span class="uf-when">${when}</span>` : ''}${ds.length > 1 ? `<span class="uf-when">${ds.length}건</span>` : ''}</td>`;
  };
  const rows = l.map((c) => `<tr class="${c.ab < 2 ? 'uf-weak' : ''}"><th scope="row"><button type="button" class="uf-lnk" data-uf-co="${esc(c.id)}">${esc(c.x.name)}</button><div class="uf-sub">조합 ${c.n}${c.ab < 2 ? ', C 등급 겹침' : ''}</div></th>${cols.map((f) => cell(c, f)).join('')}</tr>`);
  return ufTable(heads, rows, 'uf-mx');
}

function ufBody() {
  if (ufS.err) return `<div class="empty">${esc(ufS.err)}</div>`;
  const d = ufS.data;
  if (!d) return '<div class="empty">아직 올라온 우주 펀드 자료가 없습니다.</div>';
  if (ufS.view === 'fund') { const l = ufFundList(); return l.length ? UF_FHEAD + l.map(ufFundRow).join('') : '<div class="empty">조건에 맞는 조합이 없습니다.</div>'; }
  if (!d.items.length) return '<div class="empty">투자기업 조사 자료가 아직 없습니다.</div>';
  if (ufS.view === 'dup') return ufDupBody();
  const l = ufCoList(false);
  if (!l.length) return '<div class="empty">조건에 맞는 회사가 없습니다.</div>';
  const jump = ufS.jump;
  return UF_CHEAD + moreList('uf-co', l, ufCoRow, { sig: `${ufS.q.trim()}|${ufS.focus}|${ufS.grade}|${ufS.ours}`, focus: jump ? (c) => c.id === jump : null });
}
function ufSummary() {
  const d = ufS.data, b = ufBase(); if (!d || !b) return '';
  const day = /^\d{4}-\d{2}-\d{2}/.test(d.asof || d.generated) ? `<span>${yymd(d.asof || d.generated)} 조사</span>` : '';
  return `${day}${b.weak ? `<span>C 등급 겹침 <b>${b.weak}</b></span>` : ''}`; // 조합, 투자기업, 중복, 우리와 겹침 수는 위 숫자 타일(ufViewHtml)에
}
const ufSeg = (attr, opts, cur) => `<div class="seg">${opts.map(([v, l]) => `<button type="button" data-${attr}="${esc(v)}" class="${cur === v ? 'on' : ''}" aria-pressed="${cur === v}">${esc(l)}</button>`).join('')}</div>`;
function ufFilterHtml() {
  const s = ufS, fund = s.view === 'fund';
  return `<div class="ipo-filter"><div class="ipo-search"><span class="ipo-sic">${ico('search', 'sm')}</span><input class="input" id="uf-q" type="search" placeholder="${fund ? '조합, 운용사, 출자사업, 회사로 검색' : '회사, 조합, 운용사로 검색'}" value="${esc(s.q)}" autocomplete="off" aria-label="검색"></div></div>
    <div class="ipo-filter rd-finf"><div class="rd-fing"><span class="rd-finl">구분</span>${ufSeg('uf-focus', UF_FOCUS, s.focus)}</div>
      <div class="rd-fing"><span class="rd-finl">등급</span>${ufSeg('uf-grade', UF_GRADE, s.grade)}</div>
      ${s.view === 'co' ? `<div class="rd-fing"><span class="rd-finl">우리와 겹침</span>${ufSeg('uf-ours', UF_OURS, s.ours)}</div>` : ''}</div>`;
}
// 보기 고르기 = 숫자 타일(12/06). 넷째 '우리와 겹침'은 투자기업 보기 + 우리와 겹침 필터
function ufViewHtml() {
  const b = ufBase(), ours = ufS.view === 'co' && ufS.ours === '1';
  const ts = [...UF_VIEWS.map(([k, l]) => [k, l, { fund: b?.funds, co: b?.cos, dup: b?.dup }[k], k === 'co' ? ufS.view === 'co' && !ours : ufS.view === k]), ['ours', isMobile() ? '우리 딜' : '우리와 겹침', b?.ours, ours]];
  if (b?.nameOnly) ts[0].push(`이름에만 우주가 들어간 ${b.nameOnly}개 제외`);
  return `<div class="sp-vt" role="tablist" style="--sp-vt-n:${ts.length}">${ts.map(([k, l, n, on, tip]) => `<button type="button" role="tab" data-uf-view="${k}" class="${on ? 'on' : ''}" aria-selected="${on}"${tip ? ` title="${esc(tip)}"` : ''}><span class="l">${l}</span><b class="v">${n ?? '–'}</b></button>`).join('')}</div>`;
}
function ufDraw(full) {
  const h = ufS.host; if (!h || !h.isConnected) return;
  if (full) h.querySelector('#uf-filter').innerHTML = ufFilterHtml();
  h.querySelector('#uf-view').innerHTML = ufViewHtml(); // '우리와 겹침' 필터를 바꿔도 타일 선택이 따라가게 늘 다시 그림
  h.querySelector('#uf-sum').innerHTML = ufSummary();
  h.querySelector('#uf-body').innerHTML = ufBody();
  ufSave();
  if (ufS.jump) {
    const id = ufS.jump; ufS.jump = '';
    const r = [...h.querySelectorAll('#uf-body .ipo-row')].find((x) => (x.dataset.id || x.dataset.fid) === id);
    if (r) { r.scrollIntoView({ block: 'start' }); r.querySelector('.ipo-ttl')?.focus({ preventScroll: true }); }
  }
}
// 다른 보기의 이름을 눌러 그 회사나 조합으로: 검색어를 비우고 펼쳐서 그 자리로
function ufGo(view, id) {
  Object.assign(ufS, { view, q: '', jump: id });
  if (view === 'co') { ufS.ours = ''; ufS.open.add(id); } else ufS.fopen.add(id);
  ufDraw(true);
}
function ufBind(root) {
  root.addEventListener('click', (ev) => {
    const t = ev.target;
    const vb = t.closest('[data-uf-view]');
    if (vb) {
      const v = vb.dataset.ufView, view = v === 'ours' ? 'co' : v, ours = v === 'ours' ? '1' : v === 'co' ? '' : ufS.ours;
      if (ufS.view !== view || ufS.ours !== ours) { ufS.view = view; ufS.ours = ours; ufDraw(true); }
      return;
    }
    const fb = t.closest('[data-uf-focus], [data-uf-grade], [data-uf-ours]');
    if (fb) {
      const k = ['focus', 'grade', 'ours'].find((y) => `uf${y[0].toUpperCase()}${y.slice(1)}` in fb.dataset);
      ufS[k] = fb.dataset[`uf${k[0].toUpperCase()}${k.slice(1)}`];
      root.querySelectorAll(`[data-uf-${k}]`).forEach((b) => { b.classList.toggle('on', b === fb); b.setAttribute('aria-pressed', b === fb); });
      ufDraw(); return;
    }
    const cb = t.closest('[data-uf-co]');
    if (cb) { ufGo('co', cb.dataset.ufCo); return; }
    const fd = t.closest('[data-uf-fund]');
    if (fd) { ufGo('fund', fd.dataset.ufFund); return; }
    const sp = t.closest('[data-uf-space]');
    if (sp) { location.hash = typeof spaceFocus === 'function' ? spaceFocus(sp.dataset.ufSpace) : '#deals/space'; return; }
    const xb = t.closest('#uf-xlsx'); if (xb) { xoRun(xb, ufXlsx); return; }
    if (t.closest('#uf-ref')) { ufLoad(true).then(() => ufDraw(true)).catch((e) => toast(e.message)); return; }
    if (t.closest('a, input, select, button:not(.ipo-ttl), .ipo-detail')) return;
    const row = t.closest('.ipo-row'); if (!row) return;
    const kb = row.contains(document.activeElement) && document.activeElement.matches('.ipo-ttl');
    let html = '', sel = '';
    if (row.dataset.fid) {
      const f = ufS.data?.funds.find((y) => y.id === row.dataset.fid); if (!f) return;
      if (ufS.fopen.has(f.id)) ufS.fopen.delete(f.id); else ufS.fopen.add(f.id);
      html = ufFundRow(f); sel = 'fid';
    } else if (row.dataset.id) {
      const c = ufCalc().byId.get(row.dataset.id); if (!c) return;
      if (ufS.open.has(c.id)) ufS.open.delete(c.id); else ufS.open.add(c.id);
      html = ufCoRow(c); sel = 'id';
    } else return;
    const id = row.dataset[sel];
    row.outerHTML = html;
    if (kb) [...root.querySelectorAll('.ipo-row')].find((r) => r.dataset[sel] === id)?.querySelector('.ipo-ttl')?.focus({ preventScroll: true });
  });
  let qt = 0; const qGo = () => { clearTimeout(qt); qt = setTimeout(() => ufDraw(), 150); }; // 검색: 150ms 모아서, 한글 조합 중엔 compositionend 때
  root.addEventListener('input', (ev) => { if (ev.target.id === 'uf-q') { ufS.q = ev.target.value; if (!ev.isComposing) qGo(); } });
  root.addEventListener('compositionend', (ev) => { if (ev.target.id === 'uf-q') qGo(); });
}

/* 엑셀(fund.js xoSave 공용): 화면 필터와 상관없이 전체. 이름만 겹치는 조합도 넣고 '구분' 열로 거름. 시트는 조합, 투자기업(투자 건 한 줄), 출자자 */
const ufMark = (f) => (f.gpOnly ? '조합 미확인' : f.unlisted ? '목록 밖' : f.formal ? '' : '통칭');
async function ufXlsx() {
  await ufLoad();
  const d = ufS.data; if (!d) throw new Error('아직 올라온 우주 펀드 자료가 없습니다');
  const all = d.items.map((x) => ufCoOf(x, 'all', '')), focusL = (f) => ({ core: '우주 주목적', ...UF_FOCUS_L })[f.focus] || '';
  const byFund = new Map();
  all.forEach((c) => c.ds.forEach((dd) => { if (!byFund.has(dd.f)) byFund.set(dd.f, new Map()); byFund.get(dd.f).set(c.id, c); }));
  const funds = d.funds.slice().sort((a, b) => UF_FORD[a.focus] - UF_FORD[b.focus] || (b.formed || '0').localeCompare(a.formed || '0') || a.name.localeCompare(b.name, 'ko'));
  const fn = Math.max(0, ...funds.map((f) => f.sources.length));
  const cos = all.filter((c) => c.ds.length).sort((a, b) => (b.date || '0').localeCompare(a.date || '0') || a.x.name.localeCompare(b.x.name, 'ko'));
  const deals = cos.flatMap((c) => c.ds.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')).map((dd) => ({ c, dd })));
  const dn = Math.max(0, ...deals.map((e) => e.dd.sources.length));
  await xoSave('우주 펀드', [
    { name: '조합', cols: [{ h: '조합명', w: 40 }, { h: '표시', w: 10 }, { h: '통칭·다른 이름', w: 28 }, { h: '운용사', w: 26 }, { h: '유형', w: 14 }, { h: '출자사업', w: 30 }, { h: '구분', w: 12 }, { h: '결성일', w: 11, t: 'd' },
      { h: '결성액(억)', w: 11, t: 'n' }, { h: '결성액 원문', w: 24 }, { h: '만기', w: 11, t: 'd' }, { h: '만기 원문', w: 20 }, { h: '출자자 수', w: 9, t: 'n' }, { h: '주요 출자자', w: 48 }, { h: '투자기업 수', w: 10, t: 'n' }, { h: 'A, B 등급 투자기업 수', w: 12, t: 'n' }, { h: '투자기업', w: 40 }, { h: '비고', w: 48 }, ...xoSrcCols(fn)],
      rows: funds.map((f) => { const cs = [...(byFund.get(f.id) || new Map()).values()];
        return [f.name, ufMark(f), f.aka.join(', '), f.gp.join(', '), f.type, f.program, focusL(f), f.formed, f.size, f.sizeTxt, f.maturity, f.maturityTxt, f.lps.length || null, f.lps.map((l) => `${l.name}${l.amt != null ? ` ${ufEok(l.amt)}` : ''}`).join(', '),
          cs.length || null, cs.filter((c) => c.ds.some((dd) => dd.f === f.id && ufAB(dd))).length || null, cs.map((c) => c.x.name).join(', '), f.note, ...xoSrcVals(f.sources, fn)]; }) },
    { name: '투자기업', cols: [{ h: '회사', w: 22 }, { h: '다른 이름', w: 16 }, { h: '회사 설명', w: 40 }, { h: '조합', w: 40 }, { h: '조합 구분', w: 12 }, { h: '운용사', w: 26 }, { h: '투자 시기', w: 11, t: 'd' }, { h: '라운드', w: 24 }, { h: '투자 금액(억)', w: 12, t: 'n' }, { h: '금액 원문', w: 18 },
      { h: '라운드 총액(억)', w: 13, t: 'n' }, { h: '라운드 총액 원문', w: 18 }, { h: '등급', w: 6 }, { h: '등급 뜻', w: 22 }, { h: '공동 투자', w: 28 }, { h: '투자한 조합 수', w: 12, t: 'n' }, { h: '우리와 겹침', w: 20 }, { h: '비고', w: 48 }, ...xoSrcCols(dn)],
      rows: deals.map(({ c, dd }) => [c.x.name, c.x.alt.join(', '), c.x.info, dd.fund.name, focusL(dd.fund), (dd.gp.length ? dd.gp : dd.fund.gp).join(', '), dd.date, dd.round, dd.amt, dd.amtTxt, dd.total, dd.totalTxt, dd.grade, UF_GRADE_T[dd.grade] || '', dd.co.join(', '),
        c.n, ufOursTxt(c.x), dd.note, ...xoSrcVals(dd.sources, dn)]) },
    { name: '출자자', cols: [{ h: '조합명', w: 40 }, { h: '운용사', w: 26 }, { h: '구분', w: 12 }, { h: '결성일', w: 11, t: 'd' }, { h: '출자자', w: 36 }, { h: '출자액(억)', w: 11, t: 'n' }],
      rows: funds.flatMap((f) => f.lps.map((l) => [f.name, f.gp.join(', '), focusL(f), f.formed, l.name, l.amt])) },
  ]);
}

async function renderSfund(host) {
  ufS.host = host; ufS.err = '';
  host.innerHTML = `<div class="ipo-page rd-page uf-page" id="uf-root">
    <div id="uf-view">${ufViewHtml()}</div>
    <div class="ipo-top"><div class="ipo-sumrow" id="uf-sum"></div>${infoBtn('deals/sfund')}
      <button class="btn ghost" type="button" id="uf-xlsx">${ico('file', 'sm')}엑셀 다운로드</button>
      <button class="btn ghost" type="button" id="uf-ref">${ico('refresh', 'sm')}새로고침</button></div>
    <section class="card ipo-card"><div id="uf-filter">${ufFilterHtml()}</div><div class="ipo-body" id="uf-body"><div class="empty">불러오는 중…</div></div></section></div>`;
  ufBind(host.querySelector('#uf-root'));
  try { await ufLoad(); } catch (e) { ufS.err = e.message; }
  if (ufS.host === host && host.isConnected) ufDraw(true);
}

TAB_INFO['deals/sfund'] = {
  title: '우주 펀드',
  asof: '조사 05. 딜소싱\\03. 섹터 리서치\\우주 펀드와 투자기업 (2026-12-05). 조합은 DIVA 조합현황, 한국벤처투자 자펀드 목록, DART, 기사. 투자 건은 기사와 공시',
  rows: [
    ['무엇인가', [
      '이름이나 주목적에 우주, 스페이스가 들어가는 투자조합과 그 조합이 투자한 회사를 모은 것입니다.',
      '구분은 우주가 주목적인 조합, 우주가 여러 분야 중 하나인 조합, 이름만 겹치는 조합입니다. 이름만 겹치는 조합은 구분에서 골라야 보이고 수에 넣지 않습니다.',
      '정식 조합명을 못 찾은 조합은 통칭으로 적고 통칭 표시를 붙였습니다.',
    ]],
    ['등급', [
      'A는 조합 이름이 출처에 그대로 나온 투자, B는 뉴스페이스 펀드 같은 통칭으로 나온 투자, C는 운용사가 투자했다는 것만 확인된 투자입니다.',
      'C 등급은 그 운용사의 다른 조합에서 나간 돈일 수 있습니다. 조합을 특정하지 못한 건은 조합 미확인으로 묶었습니다.',
    ]],
    ['어떻게 보나', [
      '조합을 누르면 그 조합의 투자기업과 출자자, 출처가 펼쳐집니다. 투자기업을 누르면 조합별 투자 시기, 라운드, 금액, 출처가 펼쳐집니다.',
      '중복은 둘 이상 조합이 투자한 회사를 조합별 칸으로 놓은 표입니다. 칸의 글자는 등급이고 누르면 출처가 열립니다. A, B 등급 조합이 둘이 안 되는 회사는 흐리게 아래에 둡니다.',
      '우리와 겹침은 파이프라인, 관심 기업, 팩트시트, 기술성장기업, 우주·방산 후보에 이미 있는 회사입니다. 자료를 다시 만들 때 갱신됩니다.',
    ]],
    ['엑셀', [
      '화면 필터와 상관없이 전체를 받습니다. 시트는 조합, 투자기업(투자 건마다 한 줄), 출자자입니다. 이름만 겹치는 조합도 들어 있어 구분 열로 거릅니다. 출처 열을 누르면 원문이 열립니다.',
    ]],
  ],
};
