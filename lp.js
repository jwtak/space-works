/* UNIVERSE WORKS — 시장동향 › LP 동향 (#market/lp, 2026-12-17 사용자 "국민연금 등 큰손이 투자한 섹터, 비상장에 집중해서")
   국민연금 같은 큰 기관이 어디(섹터)에 넣는지와 그 투자 건. 기본은 비상장(listed=false)만, '상장 포함'을 켜면 상장 투자도.
   자료는 시장동향 담당이 회사 OneDrive SPACE WORKS/data/lp_deals.json 에 올린다(이 화면은 읽기만, 형식은 아래 lpNorm).
     {generated, lps[{id,name,aum,altShare,src}], deals[{id,lp,date,asset,sector,sectorL1,region,country,listed,type,amt(억 원),partner,note,src[{t,u}]}],
      trends{sectors[{sector,l1,n,amt,byYear{연도:건수},dir,why}], lines[]}}
   진입: renderLp(host) — market.js 탭 줄 아래 #mk-host 안에만 그린다.
   틀: ipo.css(요약 줄·필터·펼친 행·상자), filt.js(.rd-finf 묶음 줄), radar.css(.rd-fing·.rd-link), pe.css(.pe-ds), ma.css(.ma-page seg·.ma-src),
   exit.css(시사점 칸 .ex-ul·.ex-top, 접기 단추는 cash.css .cs-cardtog), 엑셀은 fund.js xoSave. */

const LP_FILE = 'data/lp_deals.json';
const LP_TTL = 5 * 60000;
const LP_L1 = ['부동산', '인프라', 'PE', 'VC', '사모대출']; // 대분류 순서(그 밖은 뒤에 가나다순)

const lpS = (() => {
  const v = viewGet('lp', null) || {};
  const s = (k) => (typeof v[k] === 'string' ? v[k] : '');
  return {
    data: null, err: '', at: 0, loading: null, host: null,
    fold: { ins: v.fv === 2 ? v.insOpen === true : !isMobile() }, // 폰은 처음에 접어 섹터 표가 먼저 보이게
    f: { lp: s('lp'), l1: s('l1'), reg: s('reg'), type: s('type'), year: /^\d{4}$/.test(v.year) ? v.year : '', listed: v.listed === true, q: s('q') },
    open: new Set(Array.isArray(v.open) ? v.open : []), // 펼친 투자 건
    sopen: new Set(Array.isArray(v.sopen) ? v.sopen : []), // 펼친 섹터
  };
})();
const lpViewSave = () => viewSet('lp', { ...lpS.f, open: [...lpS.open], sopen: [...lpS.sopen], insOpen: lpS.fold.ins, fv: 2 });

/* ---------- 데이터 ---------- */
const lpStr = (v) => (v == null || typeof v === 'object' ? '' : String(v).trim());
const lpNum = (v) => { if (typeof v === 'number') return Number.isFinite(v) ? v : null; const n = parseFloat(lpStr(v).replace(/[,%억원]/g, '')); return Number.isFinite(n) ? n : null; };
const lpArr = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const lpHttp = (v) => { const s = lpStr(v); return /^https?:\/\/\S+$/i.test(s) ? s : ''; };
const lpDate = (v) => { const s = lpStr(v); return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : /^\d{4}-\d{2}/.test(s) ? s.slice(0, 7) : /^\d{4}$/.test(s) ? s : ''; };
const lpSrc = (v) => (Array.isArray(v) ? v : []).map((n) => (typeof n === 'string' ? { t: '', u: lpHttp(n) } : n && typeof n === 'object' ? { t: lpStr(n.t || n.title), u: lpHttp(n.u || n.url) } : null))
  .filter((n) => n && (n.t || n.u));
const lpBool = (v) => v === true || v === 1 || /^(true|y|yes|상장|1)$/i.test(lpStr(v));
// 지역: region이 국내·해외가 아니면 국가로 가름
const lpReg = (region, country) => { const r = lpStr(region); if (/국내|한국|korea|domestic/i.test(r)) return '국내'; if (/해외|global|overseas|foreign/i.test(r)) return '해외'; const c = lpStr(country); return !c ? r : /^(한국|대한민국|korea|kr)$/i.test(c) ? '국내' : '해외'; };
const lpDir = (v) => { const s = lpStr(v); return /늘|증가|확대|up|^\+|↑/i.test(s) ? 'up' : /줄|감소|축소|down|^-|↓/i.test(s) ? 'dn' : s ? 'flat' : ''; };

function lpNorm(raw) {
  const lps = lpArr(raw.lps).map((x, i) => ({ id: lpStr(x.id) || `lp-${i}`, name: lpStr(x.name) || lpStr(x.id), aum: x.aum ?? null, alt: x.altShare ?? null, src: lpSrc(x.src) })).filter((x) => x.name);
  const byId = new Map(lps.map((x) => [x.id, x]));
  const seen = new Set();
  const deals = lpArr(raw.deals).map((x, i) => {
    const id = lpStr(x.id) || `d-${i}`; if (seen.has(id)) return null; seen.add(id);
    const lpk = lpStr(x.lp), lp = byId.get(lpk)?.name || lpk;
    const o = {
      id, lpk, lp, date: lpDate(x.date), asset: lpStr(x.asset), sector: lpStr(x.sector), l1: lpStr(x.sectorL1), reg: lpReg(x.region, x.country), country: lpStr(x.country),
      listed: lpBool(x.listed), type: lpStr(x.type), amt: lpNum(x.amt), partner: lpStr(x.partner), note: lpStr(x.note), src: lpSrc(x.src),
    };
    if (!o.asset && !o.sector) return null;
    o.q = [o.lp, o.asset, o.sector, o.l1, o.country, o.partner, o.type].join(' ').toLowerCase();
    return o;
  }).filter(Boolean).sort((a, b) => b.date.localeCompare(a.date));
  const t = raw.trends && typeof raw.trends === 'object' ? raw.trends : {};
  const sectors = lpArr(t.sectors).map((s) => {
    const by = s.byYear && typeof s.byYear === 'object' ? Object.fromEntries(Object.entries(s.byYear).filter(([k]) => /^\d{4}$/.test(k)).map(([k, v]) => [k, lpNum(v)])) : {};
    return { sector: lpStr(s.sector), l1: lpStr(s.l1), n: lpNum(s.n), amt: lpNum(s.amt), by, dir: lpDir(s.dir), dirTxt: /^flat$/i.test(lpStr(s.dir)) ? '비슷' : lpStr(s.dir), why: lpStr(s.why) };
  }).filter((s) => s.sector);
  deals.forEach((x) => { if (!x.l1) x.l1 = sectors.find((s) => s.sector === x.sector)?.l1 || ''; }); // 투자 건에 대분류가 비면 섹터 표에서
  const lines = (Array.isArray(t.lines) ? t.lines : []).map(lpStr).filter(Boolean);
  const gen = lpStr(raw.generated);
  return { gen, day: /^\d{4}-\d{2}-\d{2}/.test(gen) ? gen.slice(0, 10) : '', lps, deals, sectors, fromFile: sectors.length > 0, lines };
}

// 파일이 아직 없으면(첫 실행 전) 오류가 아니라 '자료 준비 중'
function lpLoad(force) {
  if (!force && lpS.at && Date.now() - lpS.at < LP_TTL) return Promise.resolve();
  lpS.loading ||= (async () => {
    let d = null, err = '';
    try {
      const r = await STORE.readText(LP_FILE);
      if (r.text) {
        let raw = null;
        try { raw = JSON.parse(r.text); } catch { err = 'LP 동향 자료 형식이 올바르지 않습니다'; }
        if (raw && typeof raw === 'object' && !Array.isArray(raw)) d = lpNorm(raw);
        else if (!err) err = 'LP 동향 자료 형식이 올바르지 않습니다';
      }
    } catch (e) { if (e.status !== 404) err = e.message || '자료를 읽지 못했습니다'; }
    lpS.data = d; lpS.err = err; lpS.at = Date.now();
    TAB_INFO['market/lp'] = lpInfo();
  })().finally(() => { lpS.loading = null; });
  return lpS.loading;
}

/* ---------- 거르기 ---------- */
const lpL1Order = (a, b) => { const i = LP_L1.indexOf(a), j = LP_L1.indexOf(b); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j) || a.localeCompare(b, 'ko'); };
// 섹터 펼침은 섹터 조건만 빼고 같은 거르기(sec 넘기면 그 섹터만)
function lpList(sec) {
  const d = lpS.data; if (!d) return [];
  const f = lpS.f, q = f.q.trim().toLowerCase();
  return d.deals.filter((x) => (f.listed || !x.listed) && (!f.lp || x.lp === f.lp) && (!f.l1 || x.l1 === f.l1) && (!f.reg || x.reg === f.reg)
    && (!f.type || x.type === f.type) && (!f.year || x.date.startsWith(f.year)) && (!q || x.q.includes(q)) && (sec == null || x.sector === sec));
}
// 섹터 표: 파일의 trends.sectors(시장동향 담당 집계). 없으면 투자 건으로 셈(방향·이유는 비움)
function lpYears() {
  const d = lpS.data, ys = new Set();
  (d?.sectors || []).forEach((s) => Object.keys(s.by).forEach((y) => ys.add(y)));
  if (!ys.size) (d?.deals || []).forEach((x) => { if (x.date) ys.add(x.date.slice(0, 4)); });
  const out = [...ys].sort().slice(-3);
  return out.length ? out : ['2024', '2025', '2026'];
}
function lpSectors() {
  const d = lpS.data; if (!d) return [];
  let rows = d.sectors;
  if (!d.fromFile) {
    const m = new Map();
    d.deals.filter((x) => !x.listed && x.sector).forEach((x) => {
      const s = m.get(x.sector) || { sector: x.sector, l1: x.l1, n: 0, amt: null, by: {}, dir: '', dirTxt: '', why: '' };
      s.n += 1; if (x.amt != null) s.amt = (s.amt || 0) + x.amt; const y = x.date.slice(0, 4); if (y) s.by[y] = (s.by[y] || 0) + 1;
      m.set(x.sector, s);
    });
    rows = [...m.values()];
  }
  return rows.filter((s) => !lpS.f.l1 || s.l1 === lpS.f.l1).slice().sort((a, b) => lpL1Order(a.l1 || '기타', b.l1 || '기타') || (b.n ?? 0) - (a.n ?? 0) || a.sector.localeCompare(b.sector, 'ko'));
}

/* ---------- 표시 형식 ---------- */
const LP_NA = '<span class="muted">–</span>';
const lpDt = (s) => (s.length === 10 ? yymd(s) : s.length === 7 ? `${s.slice(0, 4)}.${s.slice(5)}` : s);
// 금액 글자. 자료의 0은 '금액 미상'이라(투자 건 금액이 모두 빈 섹터만 합계가 0) 빈 값과 같이 다룸
const lpAmt = (v) => (!v ? '' : Math.abs(v) >= 10000 ? `${(v / 10000).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}조` : `${v.toLocaleString('ko-KR', { maximumFractionDigits: Math.abs(v) >= 100 ? 0 : 1 })}억`);
const lpN = (v) => (v == null ? '' : v.toLocaleString('ko-KR'));
const lpDirHtml = (s) => (s.dir === 'up' ? `<span class="up">${esc(s.dirTxt && !/^(up|\+)$/i.test(s.dirTxt) ? s.dirTxt : '늘어남')}</span>` : s.dir === 'dn' ? `<span class="dn">${esc(s.dirTxt && !/^(down|-)$/i.test(s.dirTxt) ? s.dirTxt : '줄어듦')}</span>` : s.dirTxt ? `<span class="muted">${esc(s.dirTxt)}</span>` : '');
const lpChev = () => `<span class="ipo-chev" aria-hidden="true">${ico('right', 'sm')}</span>`;
const lpSrcLinks = (src) => src.map((n) => (n.u ? `<a class="rd-link" href="${esc(n.u)}" target="_blank" rel="noopener noreferrer">${esc(n.t || '원문')}</a>` : `<span>${esc(n.t)}</span>`));
const lpSrc1 = (x) => (x.src.length ? `${lpSrcLinks(x.src.slice(0, 1))[0]}${x.src.length > 1 ? ` <span class="muted">외 ${x.src.length - 1}</span>` : ''}` : '');
// 값 칸: 폰에서는 이름표(ex-k 모양 lp-k)를 위에 단다
const lpCell = (cls, k, v) => `<div class="lp-c ${cls}"><span class="lp-k">${k}</span><span class="lp-v">${v || LP_NA}</span></div>`;

/* ---------- 섹터 표 ---------- */
function lpSecHead(ys) {
  return `<div class="lp-shead lp-scols"><div>섹터</div><div>건수</div><div>금액</div>${ys.map((y) => `<div>${y}</div>`).join('')}<div>방향</div><div class="lp-s-why">이유</div><div></div></div>`;
}
function lpSecRow(s, ys) {
  const open = lpS.sopen.has(s.sector);
  return `<div class="ipo-row lp-srow${open ? ' open' : ''}" data-sec="${esc(s.sector)}">
    <div class="lp-sline lp-scols">
      <div class="lp-s-name"><button type="button" class="ipo-ttl" aria-expanded="${open}">${esc(s.sector)}</button></div>
      ${lpCell('lp-s-n', '건수', s.n != null ? `<b>${lpN(s.n)}</b>` : '')}
      ${lpCell('lp-s-amt', '금액', lpAmt(s.amt))}
      ${ys.map((y) => lpCell('lp-s-y', y, lpN(s.by[y] ?? null))).join('')}
      ${lpCell('lp-s-dir', '방향', lpDirHtml(s))}
      <div class="lp-s-why">${s.why ? esc(s.why) : LP_NA}</div>
      <div class="lp-chev">${lpChev()}</div>
    </div>${open ? lpSecDetail(s) : ''}</div>`;
}
function lpSecDetail(s) {
  const list = lpList(s.sector);
  if (!list.length) return `<div class="ipo-detail"><p class="ipo-p muted">${lpS.data.deals.some((x) => x.sector === s.sector) ? '지금 필터에 맞는 투자 건이 없습니다.' : '이 섹터의 투자 건이 아직 없습니다.'}</p></div>`;
  const rows = list.map((x) => `<div class="lp-sub lp-subcols">
      <div class="lp-sub-dt">${x.date ? lpDt(x.date) : LP_NA}</div>
      <div class="lp-sub-lp">${esc(x.lp) || LP_NA}</div>
      <div class="lp-sub-as"><button type="button" class="lp-go" data-lp-go="${esc(x.id)}">${esc(x.asset || x.sector)}</button>${x.listed ? ' <span class="pe-ds lp-ls">상장</span>' : ''}</div>
      <div class="lp-sub-rg">${esc([x.reg, x.country && x.country !== x.reg ? x.country : ''].filter(Boolean).join(' ')) || LP_NA}</div>
      <div class="lp-sub-amt">${lpAmt(x.amt) || LP_NA}</div>
      <div class="lp-sub-src">${lpSrc1(x) || LP_NA}</div>
    </div>`).join('');
  return `<div class="ipo-detail lp-sdetail"><div class="lp-subhead lp-subcols"><div>날짜</div><div>기관</div><div>자산</div><div>지역</div><div>금액</div><div>출처</div></div>${rows}</div>`;
}
function lpSecHtml() {
  const rows = lpSectors(), ys = lpYears();
  if (!rows.length) return '<div class="empty">섹터 집계가 아직 없습니다.</div>';
  const groups = [...new Set(rows.map((s) => s.l1 || '기타'))];
  return lpSecHead(ys) + groups.map((g) => {
    const list = rows.filter((s) => (s.l1 || '기타') === g);
    const n = list.reduce((a, s) => a + (s.n || 0), 0), amt = list.some((s) => s.amt != null) ? list.reduce((a, s) => a + (s.amt || 0), 0) : null;
    return `<div class="lp-gh"><b>${esc(g)}</b><span>${lpN(n)}건${amt ? `, ${lpAmt(amt)}` : ''}</span></div>${list.map((s) => lpSecRow(s, ys)).join('')}`;
  }).join('');
}

/* ---------- 투자 건 목록 ---------- */
const LP_HEAD = '<div class="lp-head lp-cols"><div>자산</div><div>기관</div><div>섹터</div><div>날짜</div><div>지역</div><div>방식</div><div>금액</div><div class="lp-c-pt">파트너</div><div class="lp-c-src">출처</div><div></div></div>';
function lpRow(x) {
  const open = lpS.open.has(x.id);
  return `<div class="ipo-row lp-row${open ? ' open' : ''}" data-id="${esc(x.id)}">
    <div class="lp-line lp-cols">
      <div class="lp-c-as"><button type="button" class="ipo-ttl" aria-expanded="${open}">${esc(x.asset || x.sector)}</button>${x.listed ? '<span class="pe-ds lp-ls">상장</span>' : ''}</div>
      <div class="lp-c-lp">${esc(x.lp) || LP_NA}</div>
      <div class="lp-c-sec">${x.sector ? esc(x.sector) : LP_NA}${x.l1 ? `<div class="ipo-sub">${esc(x.l1)}</div>` : ''}</div>
      ${lpCell('lp-n-dt', '날짜', x.date ? lpDt(x.date) : '')}
      ${lpCell('lp-n-rg', '지역', esc(x.reg))}
      ${lpCell('lp-n-ty', '방식', esc(x.type))}
      ${lpCell('lp-n-amt', '금액', x.amt ? `<b>${lpAmt(x.amt)}</b>` : '')}
      <div class="lp-c-pt">${x.partner ? esc(x.partner) : LP_NA}</div>
      <div class="lp-c-src">${lpSrc1(x) || LP_NA}</div>
      <div class="lp-chev">${lpChev()}</div>
    </div>${open ? lpDetail(x) : ''}</div>`;
}
const lpBox = (t, body, sub = '') => `<section class="ipo-box"><div class="ipo-box-h">${t}${sub ? `<span class="muted">${sub}</span>` : ''}</div><div class="ipo-box-b">${body}</div></section>`;
const lpKv = (k, v) => (v ? `<div class="ipo-kv"><div class="k">${k}</div><div class="v">${v}</div></div>` : '');
function lpDetail(x) {
  const deal = [
    lpKv('기관', esc(x.lp)), lpKv('자산', esc(x.asset)), lpKv('섹터', esc([x.l1, x.sector].filter(Boolean).join(' › '))),
    lpKv('지역', esc([x.reg, x.country].filter(Boolean).join(', '))), lpKv('방식', esc(x.type)), lpKv('금액', lpAmt(x.amt)),
    lpKv('파트너', esc(x.partner)), lpKv('날짜', x.date ? lpDt(x.date) : ''), lpKv('상장', x.listed ? '상장' : '비상장'),
  ].join('');
  const src = x.src.length ? `<ul class="ma-src">${lpSrcLinks(x.src).map((h) => `<li>${h}</li>`).join('')}</ul>` : '<p class="ipo-p muted">확인 불가</p>';
  return `<div class="ipo-detail"><div class="ipo-two-col">
    <div class="ipo-stack">${lpBox('거래', deal)}</div>
    <div class="ipo-stack">${x.note ? lpBox('메모', `<p class="ipo-p">${esc(x.note)}</p>`) : ''}${lpBox('출처', src, x.src.length > 1 ? `${x.src.length}건` : '')}</div>
  </div></div>`;
}
function lpBody() {
  const list = lpList();
  if (!list.length) return '<div class="empty">조건에 맞는 투자 건이 없습니다.</div>';
  return `${LP_HEAD}${moreList('lp', list, lpRow, { n: 30, sig: JSON.stringify(lpS.f), focus: lpS.focus ? (x) => x.id === lpS.focus : null })}`;
}

/* ---------- 요약 줄·필터 ---------- */
function lpSummary() {
  const d = lpS.data; if (!d || !d.deals.length) return '';
  const list = lpList(), amt = list.reduce((a, x) => a + (x.amt || 0), 0);
  return `${d.day ? `<span>기준일 ${yymd(d.day)}</span>` : ''}<span>${lpS.f.listed ? '투자' : '비상장 투자'} <b>${list.length.toLocaleString('ko-KR')}</b>건</span><span>기관 <b>${new Set(list.map((x) => x.lp).filter(Boolean)).size}</b>곳</span>${amt ? `<span>금액 <b>${lpAmt(amt)}</b></span>` : ''}`;
}
const lpSeg = (attr, opts, cur) => `<div class="seg">${opts.map(([k, l]) => `<button type="button" data-${attr}="${esc(k)}" class="${cur === k ? 'on' : ''}" aria-pressed="${cur === k}">${esc(l)}</button>`).join('')}</div>`;
function lpFilterHtml() {
  const d = lpS.data, f = lpS.f, deals = d ? d.deals : [];
  const cnt = (k) => { const m = new Map(); deals.forEach((x) => { if (x[k]) m.set(x[k], (m.get(x[k]) || 0) + 1); }); return m; };
  const lpm = cnt('lp'), lps = [...lpm.keys()].sort((a, b) => lpm.get(b) - lpm.get(a) || a.localeCompare(b, 'ko'));
  if (f.lp && !lps.includes(f.lp)) lps.unshift(f.lp);
  const years = [...new Set(deals.map((x) => x.date.slice(0, 4)).filter(Boolean))].sort().reverse();
  if (f.year && !years.includes(f.year)) years.unshift(f.year);
  const l1s = [...new Set([...deals.map((x) => x.l1), ...(d?.sectors || []).map((s) => s.l1)].filter(Boolean))].sort(lpL1Order);
  if (f.l1 && !l1s.includes(f.l1)) l1s.unshift(f.l1);
  const tm = cnt('type'), types = [...tm.keys()].sort((a, b) => tm.get(b) - tm.get(a) || a.localeCompare(b, 'ko'));
  if (f.type && !types.includes(f.type)) types.unshift(f.type);
  const opt = (v, l, cur) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(l)}</option>`;
  return `<div class="ipo-filter">
      <div class="ipo-search"><span class="ipo-sic">${ico('search', 'sm')}</span><input class="input" id="lp-q" type="search" placeholder="자산·기관·파트너 검색" value="${esc(f.q)}" autocomplete="off" aria-label="검색"></div>
      <select class="select lp-sel" id="lp-lp" aria-label="기관">${opt('', '전체 기관', f.lp)}${lps.map((k) => opt(k, k, f.lp)).join('')}</select>
      <select class="select lp-sel" id="lp-year" aria-label="연도">${opt('', '전체 연도', f.year)}${years.map((y) => opt(y, `${y}년`, f.year)).join('')}</select>
    </div>
    <div class="ipo-filter rd-finf lp-finf">
      <div class="rd-fing"><span class="rd-finl">대분류</span>${lpSeg('lp-l1', [['', '전체'], ...l1s.map((t) => [t, t])], f.l1)}</div>
      <div class="rd-fing"><span class="rd-finl">지역</span>${lpSeg('lp-reg', [['', '전체'], ['국내', '국내'], ['해외', '해외']], f.reg)}</div>
      ${types.length ? `<div class="rd-fing"><span class="rd-finl">방식</span>${lpSeg('lp-type', [['', '전체'], ...types.map((t) => [t, t])], f.type)}</div>` : ''}
      <div class="rd-fing"><span class="rd-finl">범위</span><div class="seg"><button type="button" class="${f.listed ? 'on' : ''}" data-lp-listed aria-pressed="${f.listed}" title="기본은 비상장 투자만">상장 포함</button></div></div>
    </div>`;
}

/* ---------- 시사점 칸(회수 사례 시사점 칸과 같은 모양) ---------- */
function lpInsHtml() {
  const d = lpS.data; if (!d || !d.lines.length) return '';
  return `<section class="card ex-fold" id="lp-ins"><div class="card-head"><h2><button type="button" class="cs-cardtog ex-tog" data-lp-fold="ins" aria-expanded="${lpS.fold.ins}" aria-controls="lp-ins-b">시사점</button>${d.day ? `<span class="cs-cardsum">${yymd(d.day)}</span>` : ''}</h2></div>
    <div class="card-body ex-fold-b" id="lp-ins-b"${lpS.fold.ins ? '' : ' hidden'}><ul class="ex-ul">${d.lines.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div></section>`;
}

/* ---------- 엑셀(fund.js xoSave): 화면 필터와 상관없이 전체. 시트 섹터, 투자 건, 기관 ---------- */
async function lpXlsx() {
  await lpLoad();
  const d = lpS.data; if (!d || !d.deals.length) throw new Error('LP 동향 자료 준비 중입니다');
  if (typeof xoSave !== 'function') throw new Error('엑셀 도구를 불러오지 못했습니다');
  const ys = lpYears(), keep = lpS.f.l1; lpS.f.l1 = '';
  const secs = lpSectors(); lpS.f.l1 = keep;
  const lk = (n) => ({ label: n.t || n.u, url: n.u });
  const dn = Math.max(0, ...d.deals.map((x) => x.src.filter((n) => n.u).length)), ln = Math.max(0, ...d.lps.map((x) => x.src.filter((n) => n.u).length));
  const cntBy = new Map(); d.deals.forEach((x) => { const c = cntBy.get(x.lp) || { n: 0, u: 0 }; c.n += 1; if (!x.listed) c.u += 1; cntBy.set(x.lp, c); });
  await xoSave('LP 동향', [
    { name: '섹터', cols: [{ h: '대분류', w: 12 }, { h: '섹터', w: 26 }, { h: '건수', w: 8, t: 'n' }, { h: '금액(억)', w: 12, t: 'n' }, ...ys.map((y) => ({ h: `${y} 건수`, w: 10, t: 'n' })), { h: '방향', w: 10 }, { h: '이유', w: 60 }],
      rows: secs.map((s) => [s.l1, s.sector, s.n, s.amt || null, ...ys.map((y) => s.by[y] ?? null), s.dirTxt || (s.dir === 'up' ? '늘어남' : s.dir === 'dn' ? '줄어듦' : ''), s.why]) },
    { name: '투자 건', cols: [{ h: '날짜', w: 11, t: 'd' }, { h: '기관', w: 18 }, { h: '자산', w: 32 }, { h: '대분류', w: 10 }, { h: '섹터', w: 20 }, { h: '지역', w: 8 }, { h: '국가', w: 10 }, { h: '상장', w: 8 },
      { h: '방식', w: 14 }, { h: '금액(억)', w: 12, t: 'n' }, { h: '파트너', w: 24 }, { h: '메모', w: 50 }, ...xoSrcCols(dn)],
      rows: d.deals.map((x) => [x.date, x.lp, x.asset, x.l1, x.sector, x.reg, x.country, x.listed ? '상장' : '비상장', x.type, x.amt, x.partner, x.note, ...xoSrcVals(x.src.filter((n) => n.u).map(lk), dn)]) },
    { name: '기관', cols: [{ h: '기관', w: 22 }, { h: '운용자산', w: 14, t: 'n' }, { h: '대체투자 비중', w: 14, t: 'n' }, { h: '투자 건수', w: 10, t: 'n' }, { h: '비상장 건수', w: 11, t: 'n' }, ...xoSrcCols(ln)],
      rows: d.lps.map((x) => [x.name, lpNum(x.aum) ?? lpStr(x.aum), lpNum(x.alt) ?? lpStr(x.alt), cntBy.get(x.name)?.n ?? 0, cntBy.get(x.name)?.u ?? 0, ...xoSrcVals(x.src.filter((n) => n.u).map(lk), ln)]) },
  ]);
}

/* ---------- 그리기 ---------- */
function lpDraw(all) {
  const h = lpS.host; if (!h || !h.isConnected) return;
  const set = (sel, html) => { const el = h.querySelector(sel); if (el) el.innerHTML = html; };
  set('#lp-sum', lpSummary());
  if (all) { set('#lp-top', lpInsHtml()); set('#lp-filter', lpFilterHtml()); }
  set('#lp-sec', lpSecHtml());
  set('#lp-body', lpBody());
  lpViewSave();
}
function lpSkeleton() {
  const d = lpS.data;
  if (lpS.err) return `<section class="card"><div class="empty">${esc(lpS.err)}</div></section>`;
  if (!d || !d.deals.length) return '<section class="card"><div class="empty">자료 준비 중입니다.</div></section>';
  return `<div class="ex-top" id="lp-top">${lpInsHtml()}</div>
    <section class="card ipo-card"><div id="lp-filter">${lpFilterHtml()}</div>
      <div class="card-head lp-h"><h2>섹터</h2></div><div class="lp-sec" id="lp-sec"></div>
      <div class="card-head lp-h lp-h2"><h2>투자 건</h2></div><div class="lp-body" id="lp-body"></div></section>`;
}

// 섹터 펼침의 자산을 누르면 아래 투자 건 목록에서 그 건을 펼침(거르기는 그대로, 안 보이면 검색만 풂)
function lpGo(id) {
  const root = lpS.host?.querySelector('#lp-root'), x = lpS.data?.deals.find((d) => d.id === id); if (!root || !x) return;
  if (!lpList().some((d) => d.id === id)) { Object.assign(lpS.f, { lp: '', reg: '', type: '', year: '', q: '' }); if (x.listed) lpS.f.listed = true; if (x.l1 !== lpS.f.l1) lpS.f.l1 = ''; }
  lpS.open.add(id); lpS.focus = id;
  lpDraw(true); lpS.focus = '';
  const row = [...root.querySelectorAll('.lp-row[data-id]')].find((r) => r.dataset.id === id);
  if (row) row.scrollIntoView({ block: 'start', behavior: SMOOTH() });
}

function lpBind(root) {
  root.addEventListener('click', (ev) => {
    const t = ev.target;
    const fb = t.closest('[data-lp-fold]');
    if (fb) { const open = !lpS.fold.ins; lpS.fold.ins = open; fb.setAttribute('aria-expanded', String(open)); const b = root.querySelector('#lp-ins-b'); if (b) b.hidden = !open; lpViewSave(); return; }
    if (t.closest('#lp-ref')) { lpLoad(true).then(() => lpMount()).catch((e) => toast(e.message)); return; }
    const xb = t.closest('#lp-xlsx'); if (xb) { if (typeof xoRun === 'function') xoRun(xb, lpXlsx); else lpXlsx().catch((e) => toast(e.message)); return; }
    const go = t.closest('[data-lp-go]'); if (go) { lpGo(go.dataset.lpGo); return; }
    const seg = t.closest('[data-lp-l1], [data-lp-reg], [data-lp-type]');
    if (seg) {
      const k = 'lpL1' in seg.dataset ? 'l1' : 'lpReg' in seg.dataset ? 'reg' : 'type';
      lpS.f[k] = seg.dataset[{ l1: 'lpL1', reg: 'lpReg', type: 'lpType' }[k]];
      seg.parentElement.querySelectorAll('button').forEach((b) => { b.classList.toggle('on', b === seg); b.setAttribute('aria-pressed', String(b === seg)); });
      lpDraw(); return;
    }
    const lb = t.closest('[data-lp-listed]');
    if (lb) { lpS.f.listed = !lpS.f.listed; lb.classList.toggle('on', lpS.f.listed); lb.setAttribute('aria-pressed', String(lpS.f.listed)); lpDraw(); return; }
    if (t.closest('a, input, select, .ipo-detail')) return;
    const sr = t.closest('.lp-srow[data-sec]');
    if (sr) {
      const k = sr.dataset.sec, s = lpSectors().find((x) => x.sector === k); if (!s) return;
      if (lpS.sopen.has(k)) lpS.sopen.delete(k); else lpS.sopen.add(k);
      lpViewSave();
      (typeof swapKeepFocus === 'function' ? swapKeepFocus(sr, lpSecRow(s, lpYears())) : (sr.outerHTML = lpSecRow(s, lpYears())));
      return;
    }
    const row = t.closest('.lp-row[data-id]'); if (!row) return;
    const id = row.dataset.id, x = lpS.data?.deals.find((d) => d.id === id); if (!x) return;
    if (lpS.open.has(id)) lpS.open.delete(id); else lpS.open.add(id);
    lpViewSave();
    (typeof swapKeepFocus === 'function' ? swapKeepFocus(row, lpRow(x)) : (row.outerHTML = lpRow(x)));
  });
  root.addEventListener('change', (ev) => {
    const m = { 'lp-lp': 'lp', 'lp-year': 'year' }[ev.target.id];
    if (m) { lpS.f[m] = ev.target.value; lpDraw(); }
  });
  root.addEventListener('input', (ev) => { if (ev.target.id === 'lp-q') { lpS.f.q = ev.target.value; lpDraw(); } });
}

function lpMount() {
  const h = lpS.host; if (!h || !h.isConnected) return;
  const main = h.querySelector('#lp-main'); if (!main) return;
  main.innerHTML = lpSkeleton();
  lpDraw(true);
}

async function renderLp(host) {
  lpS.host = host;
  host.innerHTML = `<div class="ipo-page ma-page lp-page" id="lp-root">
    <div class="ipo-top"><div class="ipo-sumrow" id="lp-sum"></div>
      ${infoBtn('market/lp')}
      <button class="btn ghost" type="button" id="lp-xlsx">${ico('file', 'sm')}<span>엑셀 다운로드</span></button>
      <button class="btn ghost" type="button" id="lp-ref">${ico('refresh', 'sm')}<span>새로고침</span></button></div>
    <div id="lp-main"><section class="card"><div class="empty">불러오는 중…</div></section></div></div>`;
  lpBind(host.querySelector('#lp-root'));
  try { await lpLoad(); } catch (e) { lpS.err = e.message || '자료를 읽지 못했습니다'; }
  if (lpS.host !== host || !host.isConnected) return;
  lpMount();
}

/* ---------- 화면 설명(ⓘ) ---------- */
function lpInfo() {
  const d = lpS.data;
  return {
    title: 'LP 동향',
    asof: `${d?.day ? `기준일 ${d.day}` : '기준일 –'}, 출처 각 기관 공시와 연차보고서, 딜 기사`,
    rows: [
      ['무엇인가', [
        '국민연금, 공제회 같은 기관투자자(LP)가 어느 섹터에 투자하는지와 그 투자 건입니다. 부동산, 인프라, PE, VC, 사모대출 같은 비상장 투자를 중심으로 모읍니다.',
        '시사점과 섹터별 방향, 이유는 시장동향 담당이 투자 건을 묶어 정리한 것입니다.',
      ]],
      ['어떻게 보나', [
        '섹터 표는 대분류별로 묶여 있고, 섹터를 누르면 그 섹터의 투자 건이 펼쳐집니다. 펼친 줄의 자산을 누르면 아래 투자 건 목록에서 그 건이 열립니다.',
        '투자 건은 최근 날짜 순이고 기본은 비상장만 보입니다. 상장 투자까지 보려면 범위에서 상장 포함을 켭니다.',
        '금액 단위는 억 원입니다. 금액이 공개되지 않은 건은 비워 둡니다.',
        '엑셀 다운로드는 필터와 상관없이 섹터, 투자 건, 기관 세 시트를 받습니다.',
      ]],
    ],
  };
}
TAB_INFO['market/lp'] = lpInfo();
