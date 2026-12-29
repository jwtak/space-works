/* UNIVERSE WORKS — 투자업무 › 펀드·출자 › 펀드 찾기(#deals/ffind) (2026-12-29 사용자가 VCroute 펀드 목록을 보고 "우리도 이렇게 펀드 트래킹할 수 있는 곳이 있나")
   자료: data/funds_all.json(딜레이더 funds_all.py가 매일 만듦, CONTRACT.md 「funds_all.json」). 이 화면은 읽기만
     { generated, asof: { diva, kvic }, srcs: [], bases: [], funds: [{ n 이름, g [운용사], f 결성일, x 만기, x2 [다른 출처의 만기, 출처 D|V|K], s 결성총액(억), p 목적, a 분야, mt [연도, 모태 분야, 출자 억], st 운용 단계, co [[회사, bases 번호, 지분율]], al [다른 이름], sr [srcs 번호], u 공시 링크 }] }
   보기 둘: 펀드(한 줄에 조합 하나) | 운용사(운용 조합 수, 합계, 가까운 만기). 만기 구간은 늘 보이는 분류 줄, 나머지는 조건 단추(cond.js)
   펀드 만기(radar.js sell)는 회사 기준에 만기 2028년 말까지, 이 화면은 펀드 기준에 전체. ipo.css, space.css(.sp-vt), cond.css, sfund.css(.uf-tbl)를 쓰고 새것만 ffind.css. 접두어 fnd */

const FND_FILE = 'data/funds_all.json';
const FND_TTL = 5 * 60000;
const FND_KEYS = ['view', 'q', 'exp', 'frm', 'size', 'pur', 'fld', 'mo', 'hasco', 'so', 'gs'];
const FND_PUR = { Secondary: '세컨더리', 'M&A': 'M&A', 해외진출: '해외진출', 테일엔드: '테일엔드', 재간접펀드: '재간접', LP지분유동화: 'LP 지분 유동화' };
const FND_SRC = { D: '분기보고서', V: 'DIVA', K: '한국벤처투자' };
const FND_ONLY = '공시나 기사로 확인된 회사만 있습니다. 전부가 아닙니다';

const fndS = (() => {
  const v = viewGet('ffind', null) || {};
  const s = { view: 'fund', q: '', exp: '', frm: '', size: '', pur: '', fld: '', mo: '', hasco: '', so: 'exp', gs: 'n', data: null, at: 0, loading: null, host: null, err: '', open: new Set(), gopen: new Set() };
  FND_KEYS.forEach((k) => { if (typeof v[k] === 'string') s[k] = v[k]; });
  if (!['fund', 'gp'].includes(s.view)) s.view = 'fund';
  return s;
})();
const fndSave = () => viewSet('ffind', Object.fromEntries(FND_KEYS.map((k) => [k, fndS[k]])));

/* ---------- 자료 ---------- */
// 검색용 글자: 띄어쓰기와 기호를 빼고 소문자로
const fndKey = (s) => String(s).toLowerCase().replace(/[\s\-_.,()[\]㈜·&]/g, '');
// 영문 글자를 한글 읽기로(DSC와 디에스씨를 같은 글자로 찾음)
const FND_ABC = Object.fromEntries('에이 비 씨 디 이 에프 지 에이치 아이 제이 케이 엘 엠 엔 오 피 큐 알 에스 티 유 브이 더블유 엑스 와이 제트'.split(' ').map((t, i) => [String.fromCharCode(97 + i), t]));
const fndKo = (k) => k.replace(/[a-z]/g, (c) => FND_ABC[c]);
// 오늘에서 y년 뒤(음수면 앞) 날짜. 날짜는 모두 글자로 비교
const fndY = (y) => { const t = today(); return `${+t.slice(0, 4) + y}${t.slice(4)}`; };
// 만기 구간: 지남, 1년 안, 1～2년, 2～4년, 그 뒤
const fndExpOf = (x) => (x < today() ? 'past' : x <= fndY(1) ? 'y1' : x <= fndY(2) ? 'y2' : x <= fndY(4) ? 'y4' : 'far');
// 파일 → 화면 자료. 검색 글자(k: 이름과 운용사, 회사는 따로)와 운용사별 묶음을 한 번만 만든다
function fndNorm(raw) {
  const srcs = raw.srcs || [], bases = raw.bases || [];
  const funds = (raw.funds || []).filter((f) => f && f.n && f.x).map((f, i) => {
    const k = [f.n, ...(f.al || []), ...f.g].map(fndKey).join('|'), co = (f.co || []).map(([c, b, p]) => ({ c, b: bases[b] || '', p, k: fndKey(c) }));
    return { id: `${i}|${f.n}`, n: f.n, g: f.g, f: f.f || '', x: f.x, x2: f.x2 || null, s: f.s ?? null, p: f.p || '', a: f.a || '', mt: f.mt || null, st: f.st || '', al: f.al || [], u: f.u || '', src: (f.sr || []).map((j) => srcs[j]).filter(Boolean), co,
      k: `${k}|${fndKo(k)}`, exp: fndExpOf(f.x), sec: f.p === 'Secondary' || /세컨더리|secondary/i.test(f.n) };
  });
  const gps = new Map();
  funds.forEach((f) => f.g.forEach((g) => { if (g !== '개인') { if (!gps.has(g)) gps.set(g, []); gps.get(g).push(f); } }));
  return { asof: raw.asof || {}, generated: raw.generated || '', funds, gps };
}
function fndLoad(force) {
  if (!force && fndS.at && Date.now() - fndS.at < FND_TTL) return Promise.resolve();
  if (!fndS.loading) {
    fndS.loading = (async () => {
      let d;
      try { d = await STORE.readText(FND_FILE); } catch (e) { if (e.status === 404) { fndS.data = null; fndS.at = Date.now(); return; } throw e; }
      let raw = null;
      if (d.text) { try { raw = JSON.parse(d.text); } catch { throw new Error('펀드 자료 형식이 올바르지 않습니다'); } }
      fndS.data = raw && Array.isArray(raw.funds) ? fndNorm(raw) : null; fndS.at = Date.now();
    })().finally(() => { fndS.loading = null; });
  }
  return fndS.loading;
}

/* ---------- 거르기 ---------- */
const FND_EXP = [['past', '지남'], ['y1', '1년 안'], ['y2', '1～2년'], ['y4', '2～4년'], ['far', '4년 뒤']];
const FND_SIZE = [['a', '100억 미만', (v) => v < 100], ['b', '100억～300억', (v) => v >= 100 && v < 300], ['c', '300억～1,000억', (v) => v >= 300 && v < 1000], ['d', '1,000억 이상', (v) => v >= 1000]];
const fndRow = { f: 'exp', l: '만기', all: '만기 전체', multi: true, o: FND_EXP };
// 분야 항목은 자료에 있는 것만 많은 순(DIVA 투자분야, 2027년 1월 갱신부터 채워짐)
function fndFldOpts() {
  const c = new Map();
  (fndS.data?.funds || []).forEach((f) => { if (f.a) c.set(f.a, (c.get(f.a) || 0) + 1); });
  const l = [...c.keys()].sort((a, b) => c.get(b) - c.get(a) || a.localeCompare(b, 'ko'));
  return l.map((x) => [x, x]);
}
const FND_DD = [
  { f: 'frm', l: '결성 시기', o: [['1', '최근 1년'], ['2', '최근 2년'], ['3', '최근 3년'], ['5', '최근 5년']] },
  { f: 'size', l: '규모', multi: true, o: FND_SIZE.map(([v, l]) => [v, l]) },
  { f: 'pur', l: '목적', multi: true, o: Object.entries(FND_PUR) },
  { f: 'fld', l: '분야', multi: true, get o() { return fndFldOpts(); } },
  cdMore([['mo', '모태 출자'], ['hasco', '투자한 회사 확인']]),
];
const FND_SO = { f: 'sort', l: '정렬', get: (s) => s.so, set: (s, v) => { s.so = v; }, o: [['exp', '만기 빠른 순'], ['new', '최근 결성 순'], ['big', '큰 순'], ['co', '투자한 회사 많은 순']] };
const FND_GS = { f: 'sort', l: '정렬', get: (s) => s.gs, set: (s, v) => { s.gs = v; }, o: [['n', '조합 많은 순'], ['big', '합계 큰 순'], ['exp', '만기 가까운 순'], ['new', '최근 결성 순']] };
CD.ffind = {
  v: () => fndS, self: true, apply: () => fndDraw(), cnt: () => (fndS.data ? fndCount() : null), row: fndRow, sort: FND_SO,
  get defs() { return FND_DD.filter((d) => d.f !== 'fld' || d.o.length); },
  on: () => !!fndS.q.trim() || ['exp', 'frm', 'size', 'pur', 'fld', 'mo', 'hasco'].some((k) => fndS[k]),
  reset: () => { ['q', 'exp', 'frm', 'size', 'pur', 'fld', 'mo', 'hasco'].forEach((k) => { fndS[k] = ''; }); const q = document.getElementById('fnd-q'); if (q) q.value = ''; },
};
// 검색어 → 맞는지. 0 안 맞음, 1 펀드나 운용사 이름, 2 투자한 회사
function fndQ() {
  const q = fndKey(fndS.q), ko = fndKo(q);
  if (!q) return () => 1;
  const has = (k) => k.includes(q) || (ko.length > 1 && k.includes(ko));
  return (f) => (has(f.k) ? 1 : f.co.some((c) => has(c.k) || has(fndKo(c.k))) ? 2 : 0);
}
const fndHits = (f) => { const q = fndKey(fndS.q), ko = fndKo(q); return q ? f.co.filter((c) => c.k.includes(q) || fndKo(c.k).includes(ko)) : []; };
// 지금 조건에 맞는 펀드(정렬 전)
function fndHit() {
  const s = fndS, m = fndQ(), set = (v) => (v ? v.split(',') : null), ex = set(s.exp), sz = set(s.size)?.map((v) => FND_SIZE.find(([k]) => k === v)?.[2]).filter(Boolean), pu = set(s.pur), fl = set(s.fld), from = s.frm ? fndY(-s.frm) : '';
  return (s.data?.funds || []).filter((f) => (!ex || ex.includes(f.exp)) && (!from || f.f >= from) && (!sz || (f.s != null && sz.some((t) => t(f.s))))
    && (!pu || pu.some((p) => (p === 'Secondary' ? f.sec : f.p === p))) && (!fl || fl.includes(f.a)) && (!s.mo || f.mt) && (!s.hasco || f.co.length) && m(f));
}
const fndGpNames = (l) => new Set(l.flatMap((f) => f.g.filter((g) => g !== '개인')));
const fndCount = () => { const l = fndHit(); return fndS.view === 'gp' ? fndGpNames(l).size : l.length; };
// 빈 날짜와 규모는 늘 뒤로
// 만기 빠른 순은 안 지난 것 먼저, 지난 것은 뒤에(최근에 지난 것부터)
const FND_CMP = { exp: (a, b) => (a.exp === 'past') - (b.exp === 'past') || (a.exp === 'past' ? b.x.localeCompare(a.x) : a.x.localeCompare(b.x)),
  new: (a, b) => (b.f || '0').localeCompare(a.f || '0'), big: (a, b) => (b.s ?? -1) - (a.s ?? -1), co: (a, b) => b.co.length - a.co.length };
const fndSort = (l, k) => l.sort((a, b) => FND_CMP[k](a, b) || a.x.localeCompare(b.x) || a.n.localeCompare(b.n, 'ko'));
const fndList = () => fndSort(fndHit(), FND_CMP[fndS.so] ? fndS.so : 'exp');
// 운용사 한 줄: 넘긴 펀드들로 조합 수, 합계, 가까운 만기(안 지난 것 중 가장 빠른 날), 최근 결성, 투자한 회사 수
function fndGpOf(g, l) {
  const up = l.filter((f) => f.exp !== 'past').map((f) => f.x).sort()[0] || '';
  return { g, l, n: l.length, s: l.reduce((a, f) => a + (f.s || 0), 0), up, last: l.map((f) => f.f).sort().pop() || '', co: new Set(l.flatMap((f) => f.co.map((c) => c.k))).size };
}
// 운용사 보기: 조건에 맞는 펀드를 운용사로 묶는다. 공동 운용이면 운용사마다 한 번씩
function fndGpList() {
  const by = new Map();
  fndHit().forEach((f) => f.g.forEach((g) => { if (g !== '개인') { if (!by.has(g)) by.set(g, []); by.get(g).push(f); } }));
  const c = { n: (a, b) => b.n - a.n, big: (a, b) => b.s - a.s, exp: (a, b) => (a.up || '9').localeCompare(b.up || '9'), new: (a, b) => b.last.localeCompare(a.last) }[fndS.gs] || ((a, b) => b.n - a.n);
  return [...by].map(([g, l]) => fndGpOf(g, l)).sort((a, b) => c(a, b) || b.n - a.n || b.s - a.s || a.g.localeCompare(b.g, 'ko'));
}

/* ---------- 그리기 ---------- */
const FND_NA = '<span class="muted">–</span>';
const fndD = (d) => (d ? yymd(d) : FND_NA);
const fndEok = (v) => (v == null ? '' : `${v.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}억`);
const fndSum = (v) => (v >= 10000 ? `${(v / 10000).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}조` : v ? `${Math.round(v).toLocaleString('ko-KR')}억` : '');
const fndCell = (v) => (v ? `<span class="rd-clamp">${esc(v)}</span>` : FND_NA);
const fndN = (n, u) => (n ? `${n.toLocaleString('ko-KR')}${u}` : FND_NA);
const fndPur = (f) => FND_PUR[f.p] || f.p;
// 남은 기간: 지난 것은 '지남', 1년 안은 달, 그 뒤는 비움
function fndLeft(f) {
  if (f.exp === 'past') return '<span class="fnd-past">지남</span>';
  if (f.exp !== 'y1') return '';
  const d = diffDays(f.x, today()); return !d ? '오늘 만기' : d < 31 ? `${d}일 남음` : `${Math.floor(d / 30.44)}개월 남음`;
}
// 출처마다 만기가 다르면 다른 날짜를 같이
const fndX2 = (f) => (f.x2 ? `<span class="fnd-tip" title="출처마다 만기가 다름">${FND_SRC[f.x2[1]] || ''} ${yymd(f.x2[0])}</span>` : '');
const fndKv = (k, v) => (v ? `<div class="ipo-kv"><div class="k">${k}</div><div class="v">${v}</div></div>` : '');
const fndBox = (t, body, cls = '') => (body ? `<section class="ipo-box"><div class="ipo-box-h">${t}</div><div class="ipo-box-b${cls}">${body}</div></section>` : '');
const fndTable = (heads, rows, cls = '') => `<div class="uf-tw"><table class="uf-tbl${cls}" style="--uf-n:${heads.length}"><thead><tr>${heads.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
const fndGpBtn = (g) => (g === '개인' ? '개인' : `<button type="button" class="uf-lnk" data-fnd-gp="${esc(g)}">${esc(g)}</button>`);
const fndFBtn = (f) => `<button type="button" class="uf-lnk" data-fnd-fund="${esc(f.id)}">${esc(f.n)}</button>`;
const fndChev = () => `<span class="ipo-chev" aria-hidden="true">${ico('right', 'sm')}</span>`;

const FND_FHEAD = `<div class="ipo-head ipo-cols fnd-f"><div>펀드</div><div>운용사</div><div>만기</div><div>결성일</div><div>결성총액</div><div>목적</div><div>분야</div><div><span class="fnd-tip" title="${FND_ONLY}">투자한 회사</span></div><div></div></div>`;
// 펀드 한 줄(moreList가 100건씩 부름)
function fndRowF(f) {
  const open = fndS.open.has(f.id), gp = f.g.join(', '), left = fndLeft(f), x2 = fndX2(f), hit = fndQ()(f) === 2 ? fndHits(f).map((c) => c.c).join(', ') : '';
  return `<div class="ipo-row${open ? ' open' : ''}" data-id="${esc(f.id)}">
    <div class="ipo-line ipo-cols fnd-f">
      <div class="ipo-c-name"><button type="button" class="ipo-ttl" aria-expanded="${open}">${esc(f.n)}</button>${hit ? `<div class="ipo-sub fnd-hit">투자 ${esc(hit)}</div>` : ''}
        <div class="rd-pair"><span class="fnd-w1">만기 ${fndD(f.x)}</span><span>${esc([f.s != null ? fndEok(f.s) : '', fndPur(f)].filter(Boolean).join(', '))}</span></div>
        <div class="rd-pair"><span>${esc(gp)}</span></div></div>
      <div class="rd-mh">${fndCell(gp)}</div>
      <div class="rd-mh">${fndD(f.x)}${left ? `<div class="ipo-sub">${left}</div>` : ''}${x2 ? `<div class="ipo-sub">${x2}</div>` : ''}</div>
      <div class="rd-mh">${fndD(f.f)}</div>
      <div class="rd-mh">${fndCell(fndEok(f.s))}</div>
      <div class="rd-mh">${fndCell(fndPur(f))}</div>
      <div class="rd-mh">${fndCell(f.a || f.mt?.[1])}</div>
      <div class="rd-mh">${fndN(f.co.length, '곳')}</div>
      <div class="ipo-c-st">${fndChev()}</div>
    </div>${open ? fndDetailF(f) : ''}</div>`;
}
// 펼친 칸: 투자한 회사, 펀드 정보, 같은 운용사의 다른 펀드
function fndDetailF(f) {
  const co = f.co.length ? fndTable(['회사', '지분율', '근거'], f.co.map((c) => `<tr><td><button type="button" class="uf-lnk" data-fnd-co="${esc(c.c)}">${esc(c.c)}</button></td><td>${c.p ? `${c.p}%` : FND_NA}</td><td>${esc(c.b)}</td></tr>`)) : '<div class="empty">확인된 회사가 없습니다.</div>';
  const src = f.src.map((s) => (f.u && /보고서/.test(s) ? `<a class="uf-src" href="${esc(f.u)}" target="_blank" rel="noopener noreferrer">${esc(s)}</a>` : `<span class="uf-src">${esc(s)}</span>`)).join('');
  const info = `${fndKv('운용사', f.g.map(fndGpBtn).join('<br>'))}${fndKv('만기', `${fndD(f.x)}${f.x2 ? ` <span class="muted">${FND_SRC[f.x2[1]]} ${yymd(f.x2[0])}</span>` : ''}`)}${fndKv('결성일', f.f && fndD(f.f))}${fndKv('결성총액', esc(fndEok(f.s)))}${fndKv('목적', esc(fndPur(f)))}${fndKv('분야', esc(f.a))}
    ${fndKv('모태 출자', f.mt ? esc(`${fndEok(f.mt[2])}, ${f.mt[0]}년 ${f.mt[1]}`) : '')}${fndKv('운용 단계', esc(f.st))}${fndKv('다른 이름', esc(f.al.join(', ')))}${fndKv('출처', `<div class="uf-srcs">${src}</div>`)}`;
  const oth = [...new Set(f.g.flatMap((g) => fndS.data.gps.get(g) || []))].filter((x) => x !== f);
  return `<div class="ipo-detail"><div class="ipo-pane fnd-pane"><div class="ipo-stack"><div class="ipo-two-col"><div class="ipo-stack">${fndBox(`투자한 회사 <span class="muted fnd-tip" title="${FND_ONLY}">확인된 ${f.co.length}곳</span>`, co, ' uf-tb')}</div><div class="ipo-stack">${fndBox('펀드', info)}</div></div>
    ${oth.length ? fndBox(`같은 운용사의 다른 펀드 <span class="muted">${oth.length}</span>`, fndFundTable(oth), ' uf-tb') : ''}</div></div></div>`;
}
// 펼친 칸의 펀드 표(만기 가까운 순)
const fndFundTable = (l) => fndTable(['펀드', '만기', '결성일', '결성총액', '목적', '투자한 회사'], fndSort(l.slice(), 'exp').map((x) => `<tr><td>${fndFBtn(x)}</td><td>${fndD(x.x)}${x.exp === 'past' ? ' <span class="fnd-past">지남</span>' : ''}</td><td>${fndD(x.f)}</td><td>${fndEok(x.s) || FND_NA}</td><td>${fndPur(x) ? esc(fndPur(x)) : FND_NA}</td><td>${fndN(x.co.length, '곳')}</td></tr>`), ' fnd-ft');

const FND_GHEAD = `<div class="ipo-head ipo-cols fnd-g"><div>운용사</div><div>조합</div><div>결성총액 합계</div><div>가까운 만기</div><div>최근 결성</div><div><span class="fnd-tip" title="${FND_ONLY}">투자한 회사</span></div><div></div></div>`;
// 운용사 한 줄. 펼치면 조건과 상관없이 그 운용사의 펀드 전부
function fndRowG(x) {
  const open = fndS.gopen.has(x.g), all = fndS.data.gps.get(x.g) || [];
  return `<div class="ipo-row${open ? ' open' : ''}" data-gp="${esc(x.g)}">
    <div class="ipo-line ipo-cols fnd-g">
      <div class="ipo-c-name"><button type="button" class="ipo-ttl" aria-expanded="${open}">${esc(x.g)}</button>
        <div class="rd-pair"><span class="fnd-w1">조합 ${x.n}</span><span>${fndSum(x.s)}</span></div><div class="rd-pair"><span>가까운 만기 ${fndD(x.up)}</span></div></div>
      <div class="rd-mh">${x.n}</div>
      <div class="rd-mh">${fndSum(x.s) || FND_NA}</div>
      <div class="rd-mh">${fndD(x.up)}</div>
      <div class="rd-mh">${fndD(x.last)}</div>
      <div class="rd-mh">${fndN(x.co, '곳')}</div>
      <div class="ipo-c-st">${fndChev()}</div>
    </div>${open ? `<div class="ipo-detail"><div class="ipo-pane fnd-pane">${fndBox(`펀드 <span class="muted">${all.length}</span>`, fndFundTable(all), ' uf-tb')}</div></div>` : ''}</div>`;
}

function fndBody() {
  if (fndS.err) return `<div class="empty">${esc(fndS.err)}</div>`;
  if (!fndS.data?.funds.length) return '<div class="empty">자료 준비 중</div>';
  const gp = fndS.view === 'gp', l = gp ? fndGpList() : fndList(), sig = FND_KEYS.map((k) => fndS[k]).join('|'), t = gp ? '운용사' : '펀드';
  if (!l.length) return `<div class="empty">조건에 맞는 ${gp ? '운용사가' : '펀드가'} 없습니다.</div>`;
  const n = cdCnt('ffind', gp ? '곳' : '개');
  return `<div class="cd-cnt">${t}${n}</div>${(gp ? FND_GHEAD : FND_FHEAD).replace(`<div>${t}</div>`, `<div>${t}${n}</div>`)}${moreList(gp ? 'fnd-gp' : 'fnd-fund', l, gp ? fndRowG : fndRowF, { sig })}`;
}
function fndSummary() {
  const d = fndS.data; if (!d) return '';
  const s = fndHit().reduce((a, f) => a + (f.s || 0), 0);
  return `${d.asof.diva ? `<span>DIVA ${d.asof.diva.slice(2, 4)}.${d.asof.diva.slice(5, 7)} 공시</span>` : ''}<span>결성총액 <b>${fndSum(s) || '–'}</b></span>`;
}
// 보기 고르기 = 숫자 타일(전체 수. 거른 수는 표 머리에)
function fndViewHtml() {
  const d = fndS.data, ts = [['fund', '펀드', d?.funds.length], ['gp', '운용사', d?.gps.size]];
  return `<div class="sp-vt" role="tablist" style="--sp-vt-n:2">${ts.map(([k, l, n]) => `<button type="button" role="tab" data-fnd-view="${k}" class="${fndS.view === k ? 'on' : ''}" aria-selected="${fndS.view === k}"><span class="l">${l}</span><b class="v">${n == null ? '–' : n.toLocaleString('ko-KR')}</b></button>`).join('')}</div>`;
}
const fndFilterHtml = () => { CD.ffind.sort = fndS.view === 'gp' ? FND_GS : FND_SO; return cdRow('ffind') + cdBar('ffind', { id: 'fnd-q', ph: '펀드, 운용사, 투자한 회사', v: fndS.q }); };
// 다시 그리기. full이면 조건 줄까지(자료를 처음 읽었을 때, 보기를 바꿨을 때)
function fndDraw(full) {
  const h = fndS.host; if (!h || !h.isConnected) return;
  if (full) h.querySelector('#fnd-filter').innerHTML = fndFilterHtml();
  cdDraw('ffind');
  h.querySelector('#fnd-view').innerHTML = fndViewHtml();
  h.querySelector('#fnd-sum').innerHTML = fndSummary();
  h.querySelector('#fnd-body').innerHTML = fndBody();
  fndSave();
}
// 이름을 눌러 다른 곳으로: 조건을 풀고 그 이름으로 찾아 펼친다
function fndGo(view, q, id) {
  CD.ffind.reset(); Object.assign(fndS, { view, q });
  if (id) (view === 'gp' ? fndS.gopen : fndS.open).add(id);
  fndDraw(true);
  const r = [...fndS.host.querySelectorAll('.ipo-row')].find((x) => (x.dataset.gp || x.dataset.id) === id);
  fndS.host.querySelector('#fnd-filter').scrollIntoView({ block: 'start' });
  if (r && r.getBoundingClientRect().top > innerHeight - 160) r.scrollIntoView({ block: 'start' });
  r?.querySelector('.ipo-ttl')?.focus({ preventScroll: true });
}
function fndBind(root) {
  root.addEventListener('click', (ev) => {
    const t = ev.target, at = (s) => t.closest(s);
    const vb = at('[data-fnd-view]'); if (vb) { if (fndS.view !== vb.dataset.fndView) { fndS.view = vb.dataset.fndView; fndDraw(true); root.querySelector(`[data-fnd-view="${fndS.view}"]`)?.focus({ preventScroll: true }); } return; }
    const g = at('[data-fnd-gp]'); if (g) { fndGo('gp', g.dataset.fndGp, g.dataset.fndGp); return; }
    const c = at('[data-fnd-co]'); if (c) { fndGo('fund', c.dataset.fndCo, ''); return; }
    const f = at('[data-fnd-fund]'); if (f) { const x = fndS.data.funds.find((y) => y.id === f.dataset.fndFund); if (x) fndGo('fund', x.n, x.id); return; }
    const xb = at('#fnd-xlsx'); if (xb) { if (typeof xoRun === 'function') xoRun(xb, fndXlsx); else toast('엑셀 도구를 불러오지 못했습니다'); return; }
    if (at('#fnd-ref')) { fndLoad(true).then(() => fndDraw(true)).catch((e) => toast(e.message)); return; }
    if (at('a, input, select, summary, button:not(.ipo-ttl), .ipo-detail')) return;
    const row = at('.ipo-row'); if (!row) return;
    const kb = row.contains(document.activeElement) && document.activeElement.matches('.ipo-ttl'), gp = 'gp' in row.dataset, id = gp ? row.dataset.gp : row.dataset.id, set = gp ? fndS.gopen : fndS.open;
    if (set.has(id)) set.delete(id); else set.add(id);
    const x = gp ? fndGpList().find((y) => y.g === id) : fndS.data.funds.find((y) => y.id === id); if (!x) return;
    const w = document.createElement('div'); w.innerHTML = gp ? fndRowG(x) : fndRowF(x);
    const n = w.firstElementChild; row.replaceWith(n);
    if (kb) n.querySelector('.ipo-ttl').focus({ preventScroll: true });
  });
  let qt = 0; const qGo = () => { clearTimeout(qt); qt = setTimeout(() => fndDraw(), 200); };
  root.addEventListener('input', (ev) => { if (ev.target.id === 'fnd-q') { fndS.q = ev.target.value; if (!ev.isComposing) qGo(); } });
  root.addEventListener('compositionend', (ev) => { if (ev.target.id === 'fnd-q') qGo(); });
}

/* 엑셀(fund.js xoSave 공용): 화면 조건과 상관없이 전체. 시트 펀드, 운용사, 투자한 회사(조합과 회사 한 쌍이 한 줄) */
async function fndXlsx() {
  await fndLoad();
  const d = fndS.data; if (!d?.funds.length) throw new Error('펀드 자료 준비 중입니다');
  const l = fndSort(d.funds.slice(), 'exp'), D = (h) => ({ h, w: 12, t: 'd' }), N = (h, w = 12) => ({ h, w, t: 'n' });
  await xoSave('펀드 찾기', [
    { name: '펀드', cols: [{ h: '펀드', w: 44 }, { h: '운용사', w: 30 }, D('만기'), D('다른 출처의 만기'), D('결성일'), N('결성총액(억)'), { h: '목적', w: 14 }, { h: '분야', w: 14 }, N('모태 출자(억)'), { h: '모태 출자연도', w: 12 }, { h: '모태 분야', w: 26 }, { h: '운용 단계', w: 10 }, N('확인된 투자 회사 수'), { h: '확인된 투자 회사', w: 50 }, { h: '출처', w: 44 }, { h: '공시', w: 20, t: 'u' }],
      rows: l.map((f) => [f.n, f.g.join(', '), f.x, f.x2?.[0] || '', f.f, f.s, fndPur(f), f.a, f.mt?.[2] ?? null, f.mt ? String(f.mt[0]) : '', f.mt?.[1] || '', f.st, f.co.length, f.co.map((c) => c.c).join(', '), f.src.join(', '), f.u ? { text: '분기보고서', url: f.u } : '']) },
    { name: '운용사', cols: [{ h: '운용사', w: 32 }, N('조합 수'), N('결성총액 합계(억)', 16), D('가까운 만기'), D('최근 결성'), N('확인된 투자 회사 수')],
      rows: [...d.gps].map(([g, x]) => fndGpOf(g, x)).sort((a, b) => b.n - a.n || b.s - a.s).map((x) => [x.g, x.n, Math.round(x.s * 10) / 10, x.up, x.last, x.co]) },
    { name: '투자한 회사', cols: [{ h: '회사', w: 28 }, { h: '펀드', w: 44 }, { h: '운용사', w: 30 }, D('만기'), N('지분율(%)'), { h: '근거', w: 24 }],
      rows: l.flatMap((f) => f.co.map((c) => [c.c, f.n, f.g.join(', '), f.x, c.p ?? null, c.b])) },
  ]);
}

async function renderFfind(host) {
  fndS.host = host; fndS.err = '';
  host.innerHTML = `<div class="ipo-page rd-page fnd-page" id="fnd-root">
    <div id="fnd-view">${fndViewHtml()}</div>
    <div class="ipo-top"><div class="ipo-sumrow" id="fnd-sum"></div>${infoBtn('deals/ffind')}
      <button class="btn ghost" type="button" id="fnd-xlsx">${ico('file', 'sm')}<span>엑셀 다운로드</span></button>
      <button class="btn ghost" type="button" id="fnd-ref">${ico('refresh', 'sm')}<span>새로고침</span></button></div>
    <section class="card ipo-card"><div id="fnd-filter">${fndFilterHtml()}</div><div class="ipo-body" id="fnd-body"><div class="empty">불러오는 중…</div></div></section></div>`;
  fndBind(host.querySelector('#fnd-root'));
  try { await fndLoad(); } catch (e) { fndS.err = e.message || '자료를 불러오지 못했습니다'; }
  if (fndS.host === host && host.isConnected) fndDraw(true);
}

TAB_INFO['deals/ffind'] = {
  title: '펀드 찾기',
  asof: '자료 DIVA 조합현황(매월 공시), 상장 VC 분기보고서, 한국벤처투자 모태 자펀드. 매일 아침 갱신',
  rows: [
    ['무엇인가', [
      '운용 중인 벤처조합을 이름, 운용사, 투자한 회사로 찾습니다. 구주를 팔 만한 펀드, 운용사별 조합과 만기, 최근에 결성한 펀드를 볼 때 씁니다.',
      'DIVA는 벤처투자조합 위주라 기관전용 사모펀드와 신기술조합은 대부분 없습니다.',
    ]],
    ['어떻게 보나', [
      '만기가 출처마다 31일 넘게 다르면 다른 날짜를 만기 아래에 같이 적었습니다. 분기보고서는 연장 전 만기인 경우가 많습니다.',
      '투자한 회사는 감사보고서, 투자설명서 같은 공시나 기사로 조합 이름이 확인된 곳만 있습니다. 전부가 아닙니다. 운용사 이름만 나온 회사는 넣지 않았습니다.',
      '목적의 세컨더리에는 이름에 세컨더리가 들어간 펀드도 나옵니다.',
      '모태 출자는 2028년 말까지 만기인 자펀드만 확인됩니다. 분야가 비어 있으면 벤처 일반이거나 아직 받지 못한 것입니다.',
      '공동 운용 펀드는 운용사마다 한 번씩 셉니다. 운용사 합계를 모두 더하면 전체보다 큽니다.',
    ]],
    ['엑셀', ['화면 조건과 상관없이 전체를 받습니다. 시트는 펀드, 운용사, 투자한 회사입니다.']],
  ],
};
