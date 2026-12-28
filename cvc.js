/* UNIVERSE WORKS — 딜소싱 › 타깃 › CVC(#deals/cvc) (2026-12-17 사용자 "실력 있는 cvc(어플라이드 등 기술 기반) 리스트랑 거기서 투자한 기업들 볼 수 있는 기능")
   자료: data/cvc.json(딜소싱 담당이 만듦). 이 화면은 읽기만. 형식
     { generated, criteria: [문장], cvcs: [{ id, name, nameEn, parent, country, type, sectors: [], since, aum, invCount3y, exits, score, why, cogp, site, src: [{t, u}] }],
       portfolio: [{ cvc, co, coEn, sector, round, date, amt, coInvestors: [], status, ours, src: [{t, u}] }] }
   - country: '국내'·'한국'·'KR'이면 국내, 그 밖은 해외(값은 그대로 보여 줌). aum·amt: 숫자면 억 원, 글자면 원문 그대로. exits·invCount3y: 숫자면 n건
   - cogp: true 또는 이력 문장(문장은 툴팁과 펼친 칸). portfolio.cvc: CVC id(또는 이름, 여러 곳이면 배열)
   - ours: true, 글자, 글자 배열, 또는 우주 펀드와 같은 [{k, id, key, st}](k = pipeline·fav·fs·deep·space·si·cons·round)
   - 12/17 첫 판이 더 붙인 키: cvcs의 techFit·techFitWhy(기술 연관), follow(후속 투자 비율 0～1), pfKr·pfN(국내·전체 포트폴리오 수), parts(점수 항목별), aumNote·invNote·exitNote·cogpNote(툴팁),
     portfolio의 amtNote(금액 칸 툴팁), auto('홈페이지'는 기본 숨김, 필터 '홈페이지 목록'), kr(국내 회사, 없으면 한글 이름으로 가름), 최상위 excluded[{name, why}](기준 칸 '뺀 곳'). oursN, inRounds, auto, lp, pfUrl, sources, cost, basis는 안 씀
   보기 둘: CVC 목록(점수순, 누르면 그 CVC 포트폴리오) | 투자 기업(회사 한 줄, 여러 CVC가 함께 투자한 회사 먼저, 누르면 CVC별 투자 건)
   ipo.css(목록·펼친 행), space.css(.sp-vt 숫자 타일), sfund.css(.uf-tbl 표, .uf-lnk·.uf-src 링크), filt.css(필터 줄)를 쓰고 새것만 cvc.css. 접두어 cv */

const CV_FILE = 'data/cvc.json';
const CV_TTL = 5 * 60000;
const CV_REG = [['', '전체'], ['dom', '국내'], ['abr', '해외']];
const CV_OURS = [['', '전체'], ['1', '겹침만']];
const CV_OURS_L = { pipeline: '파이프라인', fav: '관심 기업', fs: '팩트시트', deep: 'IPO 앵글', space: '우주·방산 후보', si: 'SI 타깃', cons: '소비재', round: '투자 라운드' };
const CV_OURS_AL = { deeptech: 'deep', factsheet: 'fs' }; // 딜소싱 담당 cvc.json 첫 판(12/17)이 쓰는 이름
const CV_CTRY = { KR: '한국', US: '미국', DE: '독일', SA: '사우디', CH: '스위스', JP: '일본', TW: '대만', CN: '중국', GB: '영국', UK: '영국', FR: '프랑스', IL: '이스라엘', SG: '싱가포르', NL: '네덜란드', CA: '캐나다', IN: '인도' };
const CV_PART_MAX = { 규모: 15, 투자: 20, 회수: 20, 기술: 15, 후속: 10, 국내: 10, 짝: 10 }; // criteria 점수 100점 배분
const CV_PART_L = { 짝: 'Co-GP' };
const CV_KR = [['', '전체'], ['1', '국내 회사만']];
const CV_HP = [['x', '제외'], ['', '포함']]; // 홈페이지 목록에서 자동으로 더한 줄(auto '홈페이지', 해외 CVC는 라운드·시기 없음). 기본 제외
const CV_KEYS = ['view', 'q', 'reg', 'sec', 'st', 'ours', 'kr', 'hp'];

const cvS = (() => {
  const v = viewGet('cvc', null) || {};
  const s = { view: 'cvc', q: '', reg: '', sec: '', st: '', ours: '', kr: '', hp: 'x', data: null, at: 0, loading: null, host: null, err: '', copen: new Set(), open: new Set(), jump: '' };
  CV_KEYS.forEach((k) => { if (typeof v[k] === 'string') s[k] = v[k]; });
  if (!['cvc', 'co'].includes(s.view)) s.view = 'cvc';
  return s;
})();
const cvSave = () => viewSet('cvc', Object.fromEntries(CV_KEYS.map((k) => [k, cvS[k]])));

/* ---------- 자료 ---------- */
const cvStr = (v) => (v == null || typeof v === 'object' ? '' : String(v).trim());
const cvNum = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const cvVal = (v) => (cvNum(v) != null ? v : cvStr(v)); // 숫자 아니면 원문
const cvArr = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const cvList = (v) => (Array.isArray(v) ? v.map(cvStr).filter(Boolean) : cvStr(v) ? [cvStr(v)] : []);
const cvSrcs = (v) => cvArr(v).map((x) => ({ label: cvStr(x.t ?? x.label), url: /^https?:\/\/\S+$/i.test(cvStr(x.u ?? x.url)) ? cvStr(x.u ?? x.url) : '' })).filter((x) => x.label || x.url);
const cvKey = (s) => s.toLowerCase().replace(/\(주\)|㈜|주식회사|\s+/g, '');
const cvDom = (c) => /^(국내|한국|대한민국|kr|kor|korea|south korea)$/i.test(c);
function cvOursOf(v) {
  if (v === true) return [{ k: '', t: '있음' }];
  if (typeof v !== 'string' && !Array.isArray(v)) return [];
  const k1 = (k) => CV_OURS_AL[k] || k;
  return (Array.isArray(v) ? v : [v]).map((o) => (typeof o === 'string' ? (o.trim() ? { k: CV_OURS_L[k1(o)] ? k1(o) : '', t: CV_OURS_L[k1(o)] || o.trim() } : null)
    : o && typeof o === 'object' ? { k: k1(cvStr(o.k)), id: cvStr(o.id), key: cvStr(o.key), st: cvStr(o.st), t: CV_OURS_L[k1(cvStr(o.k))] || cvStr(o.label || o.t || o.k) } : null)).filter((o) => o?.t);
}
function cvNorm(raw) {
  const cvcs = cvArr(raw.cvcs).filter((c) => cvStr(c.name)).map((c, i) => {
    const country = cvStr(c.country), cogp = c.cogp === true ? true : cvStr(c.cogp);
    return { id: cvStr(c.id) || `cvc${i}`, name: cvStr(c.name), nameEn: cvStr(c.nameEn), parent: cvStr(c.parent), country, dom: cvDom(country), type: cvStr(c.type), sectors: cvList(c.sectors),
      since: cvStr(c.since), aum: cvVal(c.aum), inv3: cvVal(c.invCount3y), exits: cvVal(c.exits), score: cvNum(c.score), why: cvStr(c.why), cogp: cogp === 'false' ? '' : cogp,
      site: /^https?:\/\/\S+$/i.test(cvStr(c.site)) ? cvStr(c.site) : '', src: cvSrcs(c.src), deals: [],
      fit: cvStr(c.techFit), fitWhy: cvStr(c.techFitWhy), follow: cvNum(c.follow), pfKr: cvNum(c.pfKr), pfN: cvNum(c.pfN),
      parts: c.parts && typeof c.parts === 'object' && !Array.isArray(c.parts) ? Object.entries(c.parts).filter(([, n]) => cvNum(n) != null) : [],
      note: { aum: cvStr(c.aumNote), inv: cvStr(c.invNote), exit: cvStr(c.exitNote), cogp: cvStr(c.cogpNote) } };
  });
  const byRef = new Map();
  cvcs.forEach((c) => [c.id, c.name, c.nameEn].filter(Boolean).forEach((k) => { if (!byRef.has(cvKey(k))) byRef.set(cvKey(k), c); }));
  const cos = new Map();
  cvArr(raw.portfolio).forEach((p) => {
    const co = cvStr(p.co); if (!co) return;
    const refs = [...new Set(cvList(p.cvc).map((r) => byRef.get(cvKey(r))).filter(Boolean))];
    if (!refs.length) return;
    const k = cvKey(co);
    if (!cos.has(k)) cos.set(k, { id: k, co, coEn: '', deals: [] });
    const x = cos.get(k);
    if (!x.coEn) x.coEn = cvStr(p.coEn);
    refs.forEach((c) => {
      const d = { c, x, sector: cvStr(p.sector), round: cvStr(p.round), date: cvStr(p.date), amt: cvVal(p.amt), amtNote: cvStr(p.amtNote), auto: cvStr(p.auto), kr: typeof p.kr === 'boolean' ? p.kr : /[가-힣]/.test(co), coInv: cvList(p.coInvestors), status: cvStr(p.status), ours: cvOursOf(p.ours), src: cvSrcs(p.src) };
      x.deals.push(d); c.deals.push(d);
    });
  });
  const items = [...cos.values()].map((x) => {
    x.deals.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const ours = new Map();
    x.deals.forEach((d) => d.ours.forEach((o) => { if (!ours.has(o.t)) ours.set(o.t, o); }));
    if (ours.size > 1) ours.delete('있음'); // true만 온 줄은 다른 표시가 있으면 뺌
    x.ours = [...ours.values()];
    x.q = [x.co, x.coEn, ...x.deals.flatMap((d) => [d.c.name, d.c.nameEn, d.c.parent, d.sector, d.round, ...d.coInv])].join(' ').toLowerCase();
    return x;
  });
  cvcs.forEach((c) => {
    c.deals.sort((a, b) => (b.date || '').localeCompare(a.date || '') || a.x.co.localeCompare(b.x.co, 'ko'));
    c.q = [c.name, c.nameEn, c.parent, c.country, c.type, ...c.sectors, c.why, ...c.deals.flatMap((d) => [d.x.co, d.x.coEn, ...d.coInv])].join(' ').toLowerCase();
  });
  const excluded = cvArr(raw.excluded).map((e) => [cvStr(e.name), cvStr(e.why)]).filter(([n]) => n);
  return { generated: cvStr(raw.generated), criteria: cvList(raw.criteria), excluded, cvcs, items };
}
function cvLoad(force) {
  if (!force && cvS.at && Date.now() - cvS.at < CV_TTL) return Promise.resolve();
  if (!cvS.loading) {
    cvS.loading = (async () => {
      let d;
      try { d = await STORE.readText(CV_FILE); } catch (e) { if (e.status === 404) { cvS.data = null; cvS.at = Date.now(); return; } throw e; }
      let raw = null;
      if (d.text) { try { raw = JSON.parse(d.text); } catch { throw new Error('CVC 자료 형식이 올바르지 않습니다'); } }
      cvS.data = raw && typeof raw === 'object' ? cvNorm(raw) : null; cvS.at = Date.now();
    })().finally(() => { cvS.loading = null; });
  }
  return cvS.loading;
}

/* ---------- 거르기 ---------- */
const cvRegOk = (c) => !cvS.reg || (cvS.reg === 'dom' ? c.dom : !c.dom);
// 투자 건 거르기: 국내 회사만(kr 키, 없으면 한글 이름), 홈페이지 목록 제외
const cvDealOk = (d) => (!cvS.kr || d.kr) && (cvS.hp !== 'x' || d.auto !== '홈페이지');
// 회사 하나: 지역 필터에 맞는 CVC의 투자 건만. n = 투자한 CVC 수
function cvCoOf(x) {
  const ds = x.deals.filter((d) => cvRegOk(d.c) && cvDealOk(d)), cs = [...new Set(ds.map((d) => d.c))];
  const last = ds[0], sector = ds.find((d) => d.sector)?.sector || '', status = ds.find((d) => d.status)?.status || '';
  return { x, id: x.id, ds, cs, n: cs.length, last, sector, status, coInv: [...new Set(ds.flatMap((d) => d.coInv))] };
}
const cvAllCos = () => (cvS.data?.items || []).map(cvCoOf).filter((c) => c.n);
// 분야 단추: 지금 보기에서 많은 순 12개(고른 값은 늘 남김)
function cvSecOpts() {
  const cnt = new Map(), add = (s) => { if (s) cnt.set(s, (cnt.get(s) || 0) + 1); };
  if (cvS.view === 'cvc') (cvS.data?.cvcs || []).forEach((c) => c.sectors.forEach(add));
  else cvAllCos().forEach((c) => add(c.sector));
  const l = [...cnt.keys()].sort((a, b) => cnt.get(b) - cnt.get(a) || a.localeCompare(b, 'ko')).slice(0, 12);
  if (cvS.sec && !l.includes(cvS.sec) && cnt.has(cvS.sec)) l.push(cvS.sec);
  return l;
}
function cvStOpts() {
  const cnt = new Map();
  cvAllCos().forEach((c) => { if (c.status) cnt.set(c.status, (cnt.get(c.status) || 0) + 1); });
  return [...cnt.keys()].sort((a, b) => (b === '비상장') - (a === '비상장') || cnt.get(b) - cnt.get(a) || a.localeCompare(b, 'ko'));
}
function cvCvcList() {
  const q = cvS.q.trim().toLowerCase();
  return (cvS.data?.cvcs || []).filter((c) => cvRegOk(c) && (!cvS.sec || c.sectors.includes(cvS.sec)) && (!q || c.q.includes(q)) && (!cvS.ours || c.deals.some((d) => cvDealOk(d) && d.x.ours.length)))
    .sort((a, b) => (b.score ?? -1e9) - (a.score ?? -1e9) || (cvNum(b.inv3) ?? -1) - (cvNum(a.inv3) ?? -1) || a.name.localeCompare(b.name, 'ko'));
}
function cvCoList() {
  const q = cvS.q.trim().toLowerCase();
  return cvAllCos().filter((c) => (!cvS.sec || c.sector === cvS.sec) && (!cvS.st || c.status === cvS.st) && (!cvS.ours || c.x.ours.length) && (!q || c.x.q.includes(q)))
    .sort((a, b) => b.n - a.n || (b.last?.date || '0').localeCompare(a.last?.date || '0') || a.x.co.localeCompare(b.x.co, 'ko'));
}

/* ---------- 그리기 ---------- */
const CV_NA = '<span class="muted">–</span>';
const cvYmd = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? yymd(d) : /^\d{4}-\d{2}$/.test(d) ? `${d.slice(2, 4)}.${d.slice(5, 7)}` : d);
const cvEok = (v) => (cvNum(v) != null ? `${v.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}억` : cvStr(v));
const cvCnt = (v) => (cvNum(v) != null ? `${v.toLocaleString('ko-KR')}건` : cvStr(v));
const cvScore = (v) => (v == null ? '' : v.toLocaleString('ko-KR', { maximumFractionDigits: 1 }));
const cvCell = (v) => (v ? `<span class="rd-clamp">${esc(v)}</span>` : CV_NA);
const cvChev = () => `<span class="ipo-chev" aria-hidden="true">${ico('right', 'sm')}</span>`;
const cvKv = (k, v) => (v ? `<div class="ipo-kv"><div class="k">${k}</div><div class="v">${v}</div></div>` : '');
const cvBox = (t, body, cls = '') => (body ? `<section class="ipo-box"><div class="ipo-box-h">${t}</div><div class="ipo-box-b${cls}">${body}</div></section>` : '');
const cvTag = (t, cls = '', tip = '') => `<span class="rd-fs-tag${cls ? ` ${cls}` : ''}"${tip ? ` title="${esc(tip)}"` : ''}>${esc(t)}</span>`;
const cvCogp = (c) => (c.cogp ? cvTag('Co-GP', 'cv-cogp', c.cogp === true ? 'Co-GP 이력' : c.cogp) : '');
const cvCtry = (c) => CV_CTRY[c.toUpperCase()] || c;
const cvReg = (c) => (c.country ? (c.dom ? '국내' : /^(해외|global|overseas)$/i.test(c.country) ? '해외' : cvCtry(c.country)) : '');
const cvTip = (v, tip) => (v && tip ? `<span title="${esc(tip)}">${v}</span>` : v);
const cvAmtTd = (d) => `<td${d.amtNote ? ` title="${esc(d.amtNote)}"` : ''}>${cvEok(d.amt) ? esc(cvEok(d.amt)) : CV_NA}</td>`;
const cvSrcHtml = (l) => (l.length ? l.map((s) => (s.url ? `<a class="uf-src" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" title="${esc(s.label || s.url)}">${esc(s.label || s.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0])}</a>` : `<span class="uf-src">${esc(s.label)}</span>`)).join('') : CV_NA);
const cvTable = (heads, rows) => `<div class="uf-tw"><table class="uf-tbl" style="--uf-n:${heads.length}"><thead><tr>${heads.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
const cvOursTxt = (l) => l.map((o) => o.t).join(', ');
const cvDup = (n) => (n >= 2 ? cvTag(`CVC ${n}`, 'cv-dup', `${n}개 CVC가 투자`) : '');
const cvCoN = (x) => new Set(x.deals.map((d) => d.c)).size;

const CV_CHEAD = '<div class="ipo-head ipo-cols cv-cvc"><div>CVC</div><div>모회사</div><div>지역</div><div>분야</div><div>규모</div><div>3년 투자</div><div>회수</div><div>점수</div><div>이유</div><div></div></div>';
function cvCvcRow(c) {
  const open = cvS.copen.has(c.id), sec = c.sectors.join(', ');
  return `<div class="ipo-row${open ? ' open' : ''}" data-cid="${esc(c.id)}">
    <div class="ipo-line ipo-cols cv-cvc">
      <div class="ipo-c-name"><button type="button" class="ipo-ttl" aria-expanded="${open}">${esc(c.name)}</button>${cvCogp(c)}${c.nameEn && c.nameEn !== c.name ? `<div class="cv-en">${esc(c.nameEn)}</div>` : ''}
        <div class="rd-pair"><span class="cv-w1">${c.score != null ? `점수 ${esc(cvScore(c.score))}` : CV_NA}</span><span>${esc([c.parent, cvReg(c)].filter(Boolean).join(', '))}</span></div>
        ${c.why ? `<div class="rd-pair cv-whym"><span>${esc(c.why)}</span></div>` : ''}</div>
      <div class="rd-mh">${cvCell(c.parent)}</div>
      <div class="rd-mh">${cvCell(cvReg(c))}</div>
      <div class="rd-mh">${cvCell(sec)}</div>
      <div class="rd-mh">${cvCell(cvEok(c.aum))}</div>
      <div class="rd-mh">${cvCell(cvCnt(c.inv3))}</div>
      <div class="rd-mh">${cvCell(cvCnt(c.exits))}</div>
      <div class="rd-mh cv-score">${c.score != null ? esc(cvScore(c.score)) : CV_NA}</div>
      <div class="rd-mh">${cvCell(c.why)}</div>
      <div class="ipo-c-st">${cvChev()}</div>
    </div>${open ? cvCvcDetail(c) : ''}</div>`;
}
const cvCoBtn = (x) => `<button type="button" class="uf-lnk" data-cv-co="${esc(x.id)}">${esc(x.co)}</button>${cvDup(cvCoN(x))}`;
function cvCvcDetail(c) {
  const ds = c.deals.filter(cvDealOk);
  const rows = ds.map((d) => `<tr><td>${cvCoBtn(d.x)}${d.x.coEn && d.x.coEn !== d.x.co ? `<div class="uf-sub">${esc(d.x.coEn)}</div>` : ''}${d.x.ours.length ? `<div class="uf-sub cv-ours">${esc(cvOursTxt(d.x.ours))}</div>` : ''}</td>
    <td>${d.sector ? esc(d.sector) : CV_NA}</td><td>${d.round ? esc(d.round) : CV_NA}</td><td>${cvYmd(d.date) ? esc(cvYmd(d.date)) : CV_NA}</td>${cvAmtTd(d)}
    <td>${d.coInv.length ? esc(d.coInv.join(', ')) : CV_NA}</td><td>${d.status ? esc(d.status) : CV_NA}</td><td>${cvSrcHtml(d.src)}</td></tr>`);
  const tbl = rows.length ? cvTable(['회사', '분야', '라운드', '시기', '금액', '공동 투자자', '상태', '출처'], rows) : `<div class="empty">${c.deals.length ? '조건에 맞는 투자 기업이 없습니다.' : '확인된 투자 기업이 없습니다.'}</div>`;
  const a = `${cvKv('영문명', esc(c.nameEn))}${cvKv('모회사', esc(c.parent))}${cvKv('국가', esc(cvCtry(c.country)))}${cvKv('유형', esc(c.type))}${cvKv('분야', esc(c.sectors.join(', ')))}${cvKv('설립', esc(cvYmd(c.since)))}${cvKv('규모', cvTip(esc(cvEok(c.aum)), c.note.aum))}`;
  const parts = c.parts.map(([k, n]) => `${CV_PART_L[k] || k} ${cvScore(n)}${CV_PART_MAX[k] ? `/${CV_PART_MAX[k]}` : ''}`).join(', ');
  const pf = c.pfKr != null ? `${c.pfKr.toLocaleString('ko-KR')}곳${c.pfN != null ? ` <span class="muted">전체 ${c.pfN.toLocaleString('ko-KR')}</span>` : ''}` : '';
  const b = `${cvKv('최근 3년 투자', cvTip(esc(cvCnt(c.inv3)), c.note.inv))}${cvKv('회수', cvTip(esc(cvCnt(c.exits)), c.note.exit))}${cvKv('후속 투자', c.follow != null ? `${Math.round(c.follow * 100)}%` : '')}${cvKv('국내 포트폴리오', pf)}
    ${cvKv('기술 연관', c.fit ? `${esc(c.fit)}${c.fitWhy ? `<div class="uf-sub">${esc(c.fitWhy)}</div>` : ''}` : '')}${cvKv('점수', esc(cvScore(c.score)))}${cvKv('점수 구성', esc(parts))}
    ${cvKv('Co-GP', c.cogp ? cvTip(esc(c.cogp === true ? '있음' : c.cogp), c.note.cogp) : '')}${cvKv('홈페이지', c.site ? `<a class="uf-src" href="${esc(c.site)}" target="_blank" rel="noopener noreferrer">${esc(c.site.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}</a>` : '')}${cvKv('출처', c.src.length ? `<div class="uf-srcs">${cvSrcHtml(c.src)}</div>` : '')}`;
  return `<div class="ipo-detail"><div class="ipo-pane cv-pane"><div class="ipo-stack">${cvBox(`포트폴리오${ds.length ? ` <span class="muted">${new Set(ds.map((d) => d.x)).size}곳</span>` : ''}`, tbl, ' uf-tb')}
    <div class="ipo-two-col"><div class="ipo-stack">${cvBox('CVC', a)}</div><div class="ipo-stack">${cvBox('실적과 출처', b)}</div></div></div></div></div>`;
}

const CV_XHEAD = '<div class="ipo-head ipo-cols cv-co"><div>회사</div><div>투자한 CVC</div><div>분야</div><div>라운드</div><div>시기</div><div>금액</div><div>공동 투자자</div><div>상태</div><div>우리와 겹침</div><div></div></div>';
function cvCoRow(c) {
  const x = c.x, open = cvS.open.has(x.id), cs = c.cs.map((y) => y.name).join(', '), ours = cvOursTxt(x.ours), d = c.last;
  return `<div class="ipo-row${open ? ' open' : ''}" data-id="${esc(x.id)}">
    <div class="ipo-line ipo-cols cv-co">
      <div class="ipo-c-name"><button type="button" class="ipo-ttl" aria-expanded="${open}">${esc(x.co)}</button>${cvDup(c.n)}
        <div class="rd-pair"><span class="cv-w1">${cvYmd(d?.date || '') ? esc(cvYmd(d.date)) : CV_NA}</span><span>${esc(cs)}</span></div>${ours ? `<div class="rd-pair cv-ours"><span>${esc(ours)}</span></div>` : ''}</div>
      <div class="rd-mh">${cvCell(cs)}</div>
      <div class="rd-mh">${cvCell(c.sector)}</div>
      <div class="rd-mh">${cvCell(d?.round)}</div>
      <div class="rd-mh">${cvCell(cvYmd(d?.date || ''))}</div>
      <div class="rd-mh">${cvCell(d ? cvEok(d.amt) : '')}</div>
      <div class="rd-mh">${cvCell(c.coInv.join(', '))}</div>
      <div class="rd-mh">${cvCell(c.status)}</div>
      <div class="rd-mh cv-ours">${ours ? `<span class="rd-clamp">${esc(ours)}</span>` : CV_NA}</div>
      <div class="ipo-c-st">${cvChev()}</div>
    </div>${open ? cvCoDetail(c) : ''}</div>`;
}
function cvOursLinks(l) {
  const a = (href, t) => `<a class="uf-src" href="${esc(href)}">${esc(t)}</a>`;
  return l.map((o) => {
    if (o.k === 'pipeline') return a(o.id ? `#pipeline/${encodeURIComponent(o.id)}` : '#deals/pipeline', `파이프라인${o.st ? ` ${o.st}` : ''}`);
    if (o.k === 'fs') return a(o.key ? `#facts/${encodeURIComponent(o.key)}` : '#deals/facts', '팩트시트');
    if (o.k && typeof DEAL_SCREENS === 'object' && DEAL_SCREENS[o.k]) return a(`#deals/${o.k}`, o.t);
    return `<span class="uf-src">${esc(o.t)}</span>`;
  }).join('');
}
function cvCoDetail(c) {
  const x = c.x;
  const rows = c.ds.map((d) => `<tr><td><button type="button" class="uf-lnk" data-cv-cvc="${esc(d.c.id)}">${esc(d.c.name)}</button>${cvCogp(d.c)}${d.c.parent ? `<div class="uf-sub">${esc(d.c.parent)}</div>` : ''}</td>
    <td>${d.round ? esc(d.round) : CV_NA}</td><td>${cvYmd(d.date) ? esc(cvYmd(d.date)) : CV_NA}</td>${cvAmtTd(d)}
    <td>${d.coInv.length ? esc(d.coInv.join(', ')) : CV_NA}</td><td>${d.status ? esc(d.status) : CV_NA}</td><td>${cvSrcHtml(d.src)}</td></tr>`);
  const ours = x.ours.length ? `<div class="uf-srcs uf-row">${cvOursLinks(x.ours)}</div>` : '';
  const info = [x.coEn && x.coEn !== x.co ? x.coEn : '', c.sector].filter(Boolean).join(', ');
  return `<div class="ipo-detail"><div class="ipo-dhead">${info ? `<p class="ipo-sum1">${esc(info)}</p>` : '<p></p>'}</div>
    <div class="ipo-pane cv-pane"><div class="ipo-stack">${cvBox(`투자 이력 <span class="muted">CVC ${c.n}</span>`, cvTable(['CVC', '라운드', '시기', '금액', '공동 투자자', '상태', '출처'], rows), ' uf-tb')}
      ${cvBox('우리와 겹침', ours)}</div></div></div>`;
}

function cvBody() {
  if (cvS.err) return `<div class="empty">${esc(cvS.err)}</div>`;
  const d = cvS.data;
  if (!d || !d.cvcs.length) return '<div class="empty">자료 준비 중</div>';
  const sig = CV_KEYS.map((k) => cvS[k]).join('|'), jump = cvS.jump;
  if (cvS.view === 'cvc') {
    const l = cvCvcList();
    return l.length ? CV_CHEAD + moreList('cv-cvc', l, cvCvcRow, { sig, focus: jump ? (c) => c.id === jump : null }) : '<div class="empty">조건에 맞는 CVC가 없습니다.</div>';
  }
  if (!d.items.length) return '<div class="empty">투자 기업 자료 준비 중</div>';
  const l = cvCoList();
  return l.length ? CV_XHEAD + moreList('cv-co', l, cvCoRow, { sig, focus: jump ? (c) => c.id === jump : null }) : '<div class="empty">조건에 맞는 회사가 없습니다.</div>';
}
function cvSummary() {
  const d = cvS.data; if (!d) return '';
  const day = /^\d{4}-\d{2}-\d{2}/.test(d.generated) ? `<span>${yymd(d.generated)} 기준</span>` : '';
  const multi = d.items.filter((x) => cvCoN(x) >= 2).length;
  return `${day}${multi ? `<span>여러 CVC가 함께 투자 <b>${multi}</b></span>` : ''}`;
}
// 기준: 접힌 한 줄, 누르면 전체
function cvCritHtml() {
  const l = cvS.data?.criteria || [], ex = cvS.data?.excluded || [];
  if (!l.length) return '';
  const exh = ex.length ? `<div class="cv-crit-x">뺀 곳 ${ex.length}</div><ul>${ex.map(([n, w]) => `<li>${esc(n)}${w ? ` <span class="muted">${esc(w)}</span>` : ''}</li>`).join('')}</ul>` : '';
  return `<details class="cv-crit"><summary><span class="cv-crit-k">기준</span><span class="cv-crit-1">${esc(l[0])}</span></summary><ul>${l.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>${exh}</details>`;
}
const cvSeg = (attr, opts, cur) => `<div class="seg">${opts.map(([v, l]) => `<button type="button" data-${attr}="${esc(v)}" class="${cur === v ? 'on' : ''}" aria-pressed="${cur === v}">${esc(l)}</button>`).join('')}</div>`;
function cvFilterHtml() {
  const s = cvS, co = s.view === 'co', secs = cvSecOpts(), sts = co ? cvStOpts() : [];
  return `<div class="ipo-filter"><div class="ipo-search"><span class="ipo-sic">${ico('search', 'sm')}</span><input class="input" id="cv-q" type="search" placeholder="${co ? '회사, CVC, 공동 투자자로 검색' : 'CVC, 모회사, 투자 기업, 공동 투자자로 검색'}" value="${esc(s.q)}" autocomplete="off" aria-label="검색"></div></div>
    <div class="ipo-filter rd-finf"><div class="rd-fing"><span class="rd-finl">지역</span>${cvSeg('cv-reg', CV_REG, s.reg)}</div>
      ${secs.length ? `<div class="rd-fing"><span class="rd-finl">분야</span>${cvSeg('cv-sec', [['', '전체'], ...secs.map((x) => [x, x])], s.sec)}</div>` : ''}
      ${sts.length ? `<div class="rd-fing"><span class="rd-finl">상태</span>${cvSeg('cv-st', [['', '전체'], ...sts.map((x) => [x, x])], s.st)}</div>` : ''}
      <div class="rd-fing"><span class="rd-finl">우리와 겹침</span>${cvSeg('cv-ours', CV_OURS, s.ours)}</div>
      <div class="rd-fing"><span class="rd-finl">투자 기업</span>${cvSeg('cv-kr', CV_KR, s.kr)}</div>
      <div class="rd-fing"><span class="rd-finl">홈페이지 목록</span>${cvSeg('cv-hp', CV_HP, s.hp)}</div></div>`;
}
// 보기 고르기 = 숫자 타일(우주 펀드와 같은 모양). 셋째 '우리와 겹침'은 투자 기업 보기 + 겹침만
function cvViewHtml() {
  const d = cvS.data, ours = cvS.view === 'co' && cvS.ours === '1', cos = d ? cvAllCos() : [];
  const ts = [['cvc', 'CVC 목록', d?.cvcs.length, cvS.view === 'cvc'], ['co', '투자 기업', cos.length, cvS.view === 'co' && !ours], ['ours', '우리와 겹침', cos.filter((c) => c.x.ours.length).length, ours]];
  return `<div class="sp-vt" role="tablist" style="--sp-vt-n:${ts.length}">${ts.map(([k, l, n, on]) => `<button type="button" role="tab" data-cv-view="${k}" class="${on ? 'on' : ''}" aria-selected="${on}"><span class="l">${l}</span><b class="v">${d ? n ?? 0 : '–'}</b></button>`).join('')}</div>`;
}
function cvDraw(full) {
  const h = cvS.host; if (!h || !h.isConnected) return;
  if (full) { h.querySelector('#cv-filter').innerHTML = cvFilterHtml(); h.querySelector('#cv-crit').innerHTML = cvCritHtml(); }
  h.querySelector('#cv-view').innerHTML = cvViewHtml();
  h.querySelector('#cv-sum').innerHTML = cvSummary();
  h.querySelector('#cv-body').innerHTML = cvBody();
  cvSave();
  if (cvS.jump) {
    const id = cvS.jump; cvS.jump = '';
    const r = [...h.querySelectorAll('#cv-body .ipo-row')].find((x) => (x.dataset.id || x.dataset.cid) === id);
    if (r) { r.scrollIntoView({ block: 'start' }); r.querySelector('.ipo-ttl')?.focus({ preventScroll: true }); }
  }
}
// 보기를 바꾸면 그 보기에 없는 분야, 상태는 풂
function cvSetView(view, ours) {
  cvS.view = view; cvS.ours = ours;
  if (cvS.sec && !cvSecOpts().includes(cvS.sec)) cvS.sec = '';
  if (view !== 'co') cvS.st = '';
}
function cvGo(view, id) {
  cvSetView(view, ''); Object.assign(cvS, { q: '', jump: id });
  if (view === 'co') cvS.open.add(id); else cvS.copen.add(id);
  cvDraw(true);
}
function cvBind(root) {
  root.addEventListener('click', (ev) => {
    const t = ev.target;
    const vb = t.closest('[data-cv-view]');
    if (vb) {
      const v = vb.dataset.cvView, view = v === 'ours' ? 'co' : v, ours = v === 'ours' ? '1' : v === 'co' ? '' : cvS.ours;
      if (cvS.view !== view || cvS.ours !== ours) { cvSetView(view, ours); cvDraw(true); }
      return;
    }
    const fb = t.closest('[data-cv-reg], [data-cv-sec], [data-cv-st], [data-cv-ours], [data-cv-kr], [data-cv-hp]');
    if (fb) {
      const k = ['reg', 'sec', 'st', 'ours', 'kr', 'hp'].find((y) => `cv${y[0].toUpperCase()}${y.slice(1)}` in fb.dataset);
      cvS[k] = fb.dataset[`cv${k[0].toUpperCase()}${k.slice(1)}`];
      root.querySelectorAll(`[data-cv-${k}]`).forEach((b) => { b.classList.toggle('on', b === fb); b.setAttribute('aria-pressed', b === fb); });
      cvDraw(); return;
    }
    const cb = t.closest('[data-cv-co]'); if (cb) { cvGo('co', cb.dataset.cvCo); return; }
    const vc = t.closest('[data-cv-cvc]'); if (vc) { cvGo('cvc', vc.dataset.cvCvc); return; }
    const xb = t.closest('#cv-xlsx'); if (xb) { if (typeof xoRun === 'function') xoRun(xb, cvXlsx); else toast('엑셀 도구를 불러오지 못했습니다'); return; }
    if (t.closest('#cv-ref')) { cvLoad(true).then(() => cvDraw(true)).catch((e) => toast(e.message)); return; }
    if (t.closest('a, input, select, summary, button:not(.ipo-ttl), .ipo-detail')) return;
    const row = t.closest('.ipo-row'); if (!row) return;
    const kb = row.contains(document.activeElement) && document.activeElement.matches('.ipo-ttl');
    let html = '', sel = '';
    if (row.dataset.cid) {
      const c = cvS.data?.cvcs.find((y) => y.id === row.dataset.cid); if (!c) return;
      if (cvS.copen.has(c.id)) cvS.copen.delete(c.id); else cvS.copen.add(c.id);
      html = cvCvcRow(c); sel = 'cid';
    } else if (row.dataset.id) {
      const x = cvS.data?.items.find((y) => y.id === row.dataset.id); if (!x) return;
      if (cvS.open.has(x.id)) cvS.open.delete(x.id); else cvS.open.add(x.id);
      html = cvCoRow(cvCoOf(x)); sel = 'id';
    } else return;
    const id = row.dataset[sel];
    row.outerHTML = html;
    if (kb) [...root.querySelectorAll('.ipo-row')].find((r) => r.dataset[sel] === id)?.querySelector('.ipo-ttl')?.focus({ preventScroll: true });
  });
  let qt = 0; const qGo = () => { clearTimeout(qt); qt = setTimeout(() => cvDraw(), 150); };
  root.addEventListener('input', (ev) => { if (ev.target.id === 'cv-q') { cvS.q = ev.target.value; if (!ev.isComposing) qGo(); } });
  root.addEventListener('compositionend', (ev) => { if (ev.target.id === 'cv-q') qGo(); });
}

/* 엑셀(fund.js xoSave 공용): 화면 필터와 상관없이 전체. 시트 CVC(점수순), 투자 기업(투자 건 한 줄, 여러 CVC가 함께 투자한 회사 먼저) */
async function cvXlsx() {
  await cvLoad();
  const d = cvS.data; if (!d || !d.cvcs.length) throw new Error('CVC 자료 준비 중입니다');
  const cvcs = d.cvcs.slice().sort((a, b) => (b.score ?? -1e9) - (a.score ?? -1e9) || a.name.localeCompare(b.name, 'ko'));
  const cn = Math.max(0, ...cvcs.map((c) => c.src.length));
  const deals = d.items.slice().sort((a, b) => cvCoN(b) - cvCoN(a) || (b.deals[0]?.date || '0').localeCompare(a.deals[0]?.date || '0') || a.co.localeCompare(b.co, 'ko')).flatMap((x) => x.deals);
  const dn = Math.max(0, ...deals.map((e) => e.src.length));
  await xoSave('CVC', [
    { name: 'CVC', cols: [{ h: 'CVC', w: 28 }, { h: '영문명', w: 24 }, { h: '모회사', w: 20 }, { h: '국가', w: 10 }, { h: '국내/해외', w: 9 }, { h: '유형', w: 14 }, { h: '분야', w: 30 }, { h: '설립', w: 10, t: 'd' },
      { h: '규모(억)', w: 12, t: 'n' }, { h: '최근 3년 투자 수', w: 12, t: 'n' }, { h: '회수', w: 10, t: 'n' }, { h: '점수', w: 8, t: 'n' }, { h: '이유', w: 48 }, { h: 'Co-GP', w: 30 }, { h: '홈페이지', w: 28, t: 'u' }, { h: '포트폴리오 수', w: 11, t: 'n' }, ...xoSrcCols(cn)],
      rows: cvcs.map((c) => [c.name, c.nameEn, c.parent, c.country, c.country ? (c.dom ? '국내' : '해외') : '', c.type, c.sectors.join(', '), c.since, c.aum, c.inv3, c.exits, c.score, c.why, c.cogp === true ? '있음' : c.cogp,
        c.site ? { text: c.site, url: c.site } : '', new Set(c.deals.map((x) => x.x)).size || null, ...xoSrcVals(c.src, cn)]) },
    { name: '투자 기업', cols: [{ h: '회사', w: 22 }, { h: '영문명', w: 20 }, { h: 'CVC', w: 26 }, { h: 'CVC 모회사', w: 18 }, { h: '투자한 CVC 수', w: 12, t: 'n' }, { h: '분야', w: 18 }, { h: '라운드', w: 14 }, { h: '시기', w: 11, t: 'd' },
      { h: '금액(억)', w: 12, t: 'n' }, { h: '공동 투자자', w: 36 }, { h: '상태', w: 10 }, { h: '우리와 겹침', w: 20 }, { h: '자동 수집', w: 14 }, ...xoSrcCols(dn)],
      rows: deals.map((e) => [e.x.co, e.x.coEn, e.c.name, e.c.parent, cvCoN(e.x), e.sector, e.round, e.date, e.amt, e.coInv.join(', '), e.status, cvOursTxt(e.x.ours), e.auto, ...xoSrcVals(e.src, dn)]) },
  ]);
}

async function renderCvc(host) {
  cvS.host = host; cvS.err = '';
  host.innerHTML = `<div class="ipo-page rd-page cv-page" id="cv-root">
    <div id="cv-view">${cvViewHtml()}</div>
    <div class="ipo-top"><div class="ipo-sumrow" id="cv-sum"></div>${infoBtn('deals/cvc')}
      <button class="btn ghost" type="button" id="cv-xlsx">${ico('file', 'sm')}<span>엑셀 다운로드</span></button>
      <button class="btn ghost" type="button" id="cv-ref">${ico('refresh', 'sm')}<span>새로고침</span></button></div>
    <div id="cv-crit"></div>
    <section class="card ipo-card"><div id="cv-filter">${cvFilterHtml()}</div><div class="ipo-body" id="cv-body"><div class="empty">불러오는 중…</div></div></section></div>`;
  cvBind(host.querySelector('#cv-root'));
  try { await cvLoad(); } catch (e) { cvS.err = e.message || '자료를 불러오지 못했습니다'; }
  if (cvS.host === host && host.isConnected) cvDraw(true);
}

TAB_INFO['deals/cvc'] = {
  title: 'CVC',
  asof: '자료 data/cvc.json(딜소싱 담당 조사). 출처는 각 CVC와 투자 건의 출처 칸',
  rows: [
    ['무엇인가', [
      '기술 기반 대기업 CVC 가운데 투자 실적이 꾸준한 곳과 그 CVC가 투자한 회사를 모은 것입니다.',
      '고른 기준은 화면 위 기준 줄을 누르면 전부 보입니다.',
    ]],
    ['어떻게 보나', [
      'CVC 목록은 점수 높은 순입니다. CVC를 누르면 포트폴리오가 펼쳐지고, 회사 이름을 누르면 투자 기업 보기의 그 회사로 갑니다.',
      '투자 기업은 회사마다 한 줄이고 여러 CVC가 함께 투자한 회사가 위에 옵니다. 회사를 누르면 CVC별 라운드, 시기, 금액, 공동 투자자, 출처가 펼쳐집니다.',
      '홈페이지 목록은 CVC 홈페이지 포트폴리오에서 자동으로 더한 회사입니다. 라운드와 시기가 비어 있는 줄이 많아 처음에는 뺀 채로 보입니다. 국내 회사는 이름이 한글인 회사입니다.',
      'Co-GP 표시는 그 CVC가 다른 운용사와 펀드를 같이 만든 이력이 있다는 뜻입니다. 우리와 겹침은 파이프라인, 팩트시트 등에 이미 있는 회사입니다.',
    ]],
    ['엑셀', ['화면 필터와 상관없이 전체를 받습니다. 시트는 CVC와 투자 기업(투자 건마다 한 줄)입니다.']],
  ],
};
