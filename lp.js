/* UNIVERSE WORKS — 시장동향 › LP 동향 (#market/lp, 2026-12-17 사용자 "국민연금 등 큰손이 투자한 섹터, 비상장에 집중해서")
   국민연금 같은 큰 기관이 어디(섹터)에 넣는지와 그 투자 건. 기본은 비상장(listed=false)만, '상장 포함'을 켜면 상장 투자도.
   자료는 시장동향 담당이 회사 OneDrive SPACE WORKS/data/lp_deals.json 에 올린다(이 화면은 읽기만, 형식은 아래 lpNorm).
     {generated, lps[{id,name,aum,altShare,src}], deals[{id,lp,date,asset,sector,sectorL1,region,country,listed,type,amt(억 원),partner,note,src[{t,u}]}],
      trends{sectors[{sector,l1,n,amt,byYear{연도:건수},dir,why}], lines[]}}
   보기는 셋: 추이, 기관별(자료 lp_trend.json, 아래 '추이와 기관별' 구역), 투자 내역(위 자료). lp_trend.json이 없으면 단추 없이 투자 내역만.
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

/* ---------- 추이와 기관별(2027-01-02 사용자 "우리 VC 그 투자 동향 같은 것처럼") ----------
   자료 data/lp_trend.json(읽기만, 형식은 market\CONTRACT_lp_trend.md). 파일이 없거나 묶음이 비면 그 상자만 빠지고, 다 비면 보기 단추 없이 투자 내역만.
   공식 통계(official)와 선정 기록(sel)은 한 그래프에 섞지 않는다. 누계(ytd, upto)는 한 해 전체와 다른 줄에.
   막대는 vc.js vcBars·vcHbars, 쌓은 연도 막대는 market.css .lw-stack, 펼침 줄은 vc.css .vc-open을 같이 쓴다 */
const LT_FILE = 'data/lp_trend.json';
const LT_VIEWS = [['trend', '추이'], ['org', '기관별'], ['deals', '투자 내역']];
const LT_TYPE = { '그 밖': '지주와 기타', '중앙회': '상호금융 중앙회' }; // 자료의 이름을 연락처(contacts.js CT_SUB.lp)와 같은 이름으로
const LT_COL = [['#1D4ED8', 1], ['#7FB0F5', 0], ['#0F766E', 1], ['#F2B84B', 0], ['#B9A6F2', 0], ['#CBD5E1', 0], ['#94A3B8', 0]]; // [색, 흰 글자]
const LT_AREA_END = ['그 밖', '확인 안 됨'];
const ltS = (() => {
  const v = viewGet('lpt', null) || {}, s = (k, d = '') => (typeof v[k] === 'string' ? v[k] : d);
  return { d: null, vw: s('vw', 'trend'), vmode: v.vmode === 'pct' ? 'pct' : 'amt', vy: s('vy'), sel: v.sel === 'q' ? 'q' : 'y', ay: s('ay'), pv: s('pv', 'all'), type: s('type'), open: new Set(Array.isArray(v.open) ? v.open : []) };
})();
const ltSave = () => viewSet('lpt', { vw: ltS.vw, vmode: ltS.vmode, vy: ltS.vy, sel: ltS.sel, ay: ltS.ay, pv: ltS.pv, type: ltS.type, open: [...ltS.open] });

const ltN = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const ltObj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const ltMap = (o) => Object.fromEntries(Object.entries(ltObj(o)).map(([k, v]) => [k, ltN(v)]).filter(([, v]) => v != null));
const ltYr = (v) => (/^\d{4}$/.test(String(v ?? '')) ? String(v) : '');
const ltType = (t) => { const s = lpStr(t); return LT_TYPE[s] || s; };
// 파일을 화면이 쓰는 모양으로. 모르는 값은 null로 남겨 –로 보인다
function ltNorm(raw) {
  const of = ltObj(raw.official), se = ltObj(raw.sel), head = (o) => ({ src: lpSrc(o.src), note: lpStr(o.note), basis: lpStr(o.basis) });
  const rows = (a, f) => lpArr(a).map(f).filter(Boolean), byY = (a, b) => a.year.localeCompare(b.year);
  const yv = (x) => { const year = ltYr(x.year), v = { ...ltMap(x.v), ...ltMap(x.merged) }; return year && Object.keys(v).length ? { year, upto: lpStr(x.upto), total: ltN(x.total) ?? Object.values(v).reduce((a, b) => a + b, 0), v } : null; };
  const V = ltObj(of.vcLp), vr = rows(V.rows, yv).sort(byY), vt = rows(V.ytd, yv).sort(byY);
  const names = [...new Set([...(Array.isArray(V.order) ? V.order.map(lpStr) : []), ...[...vr, ...vt].flatMap((r) => Object.keys(r.v))])].filter(Boolean), gm = ltObj(V.group), gOf = (k) => lpStr(gm[k]) || lpStr(gm[k.split('+')[0]]) || k; // '외국(법)인+기타단체'처럼 합쳐 공표된 이름은 앞 이름의 묶음
  const P = ltObj(of.pef), PK = ['n', 'commit', 'drawn', 'newN', 'newCommit', 'newGp', 'gp', 'invest', 'exit', 'dry'];
  const pr = rows(P.rows, (x) => { const o = { year: ltYr(x.year) }; PK.forEach((k) => { o[k] = ltN(x[k]); }); return o.year && PK.some((k) => o[k] != null) ? o : null; }).sort(byY);
  const L = ltObj(of.pefLp), lr = rows(L.rows, yv).sort(byY);
  const sum = (x) => ({ n: ltN(x.n), nAmt: ltN(x.nAmt), amt: ltN(x.amt) });
  const areaO = (a) => { const i = LT_AREA_END.indexOf(a); return i < 0 ? -1 : i; };
  return {
    day: lpDate(raw.generated).slice(0, 10), lines: (Array.isArray(raw.lines) ? raw.lines : []).map((x) => ({ k: lpStr(x?.k), t: lpStr(typeof x === 'string' ? x : x?.t) })).filter((x) => x.t).slice(0, 5),
    vc: vr.length || vt.length ? { ...head(V), rows: vr, ytd: vt, names, grp: gOf, groups: [...new Set(names.map(gOf))] } : null,
    pef: pr.length ? { ...head(P), rows: pr, brk: rows(P.breaks, (x) => (lpStr(x.t) ? { year: ltYr(x.year), t: lpStr(x.t) } : null)) } : null,
    pefLp: lr.length ? { ...head(L), rows: lr, names: [...new Set([...(Array.isArray(L.order) ? L.order.map(lpStr) : []), ...lr.flatMap((r) => Object.keys(r.v))])] } : null,
    sel: {
      asof: lpDate(se.asof), note: lpStr(se.note),
      years: rows(se.years, (x) => (ltYr(x.year) && ltN(x.n) != null ? { k: ltYr(x.year), upto: lpStr(x.upto), part: lpStr(x.partial), ...sum(x), cogp: ltN(x.cogp) } : null)).sort((a, b) => a.k.localeCompare(b.k)),
      quarters: rows(se.quarters, (x) => (/^\d{4}-[1-4]$/.test(lpStr(x.q)) && ltN(x.n) != null ? { k: lpStr(x.q), ...sum(x) } : null)).sort((a, b) => a.k.localeCompare(b.k)),
      areas: rows(se.areas, (x) => (lpStr(x.area) ? { area: lpStr(x.area), ...sum(x), by: ltMap(x.byYear) } : null)).sort((a, b) => areaO(a.area) - areaO(b.area) || (b.n ?? 0) - (a.n ?? 0)),
      leagues: rows(se.leagues, (x) => (ltYr(x.year) && lpStr(x.league) ? { year: ltYr(x.year), league: lpStr(x.league), apply: ltN(x.apply), pass: ltN(x.pass) } : null)),
    },
    orgs: rows(se.orgs, (x) => (lpStr(x.org) ? { org: lpStr(x.org), type: ltType(x.type), via: lpStr(x.via), calls: ltN(x.calls), ...sum(x), by: ltMap(x.byYear), areas: ltMap(x.areas), last: lpDate(x.last), newGp: ltN(x.newGp), joint: ltN(x.joint),
      gps: lpArr(x.gps).map((g) => ({ gp: lpStr(g.gp), n: ltN(g.n), last: lpDate(g.last) })).filter((g) => g.gp) } : null)).sort((a, b) => (a.via === '기사') - (b.via === '기사') || (b.n ?? 0) - (a.n ?? 0) || (b.amt ?? 0) - (a.amt ?? 0) || a.org.localeCompare(b.org, 'ko')),
    gps: rows(se.gps, (x) => (lpStr(x.gp) ? { gp: lpStr(x.gp), ...sum(x), orgs: (Array.isArray(x.orgs) ? x.orgs : []).map((o) => lpStr(o?.org ?? o)).filter(Boolean), cogp: ltN(x.cogp), last: lpDate(x.last) } : null)).sort((a, b) => (b.n ?? 0) - (a.n ?? 0) || b.last.localeCompare(a.last)),
    first: rows(raw.first, (x) => (lpStr(x.org) && lpStr(x.gp) ? { org: lpStr(x.org), type: ltType(x.type), date: lpDate(x.date), prog: lpStr(x.prog), gp: lpStr(x.gp), why: lpStr(x.why), amt: ltN(x.amt), cogp: x.cogp === true ? '공동 운용' : lpStr(x.cogp), memo: lpStr(x.memo), src: lpSrc(x.src) } : null)).sort((a, b) => b.date.localeCompare(a.date)),
  };
}
// 없거나 깨졌으면 투자 내역만 남는다(오류로 막지 않음)
async function ltLoad() {
  let d = null;
  try { const r = await STORE.readText(LT_FILE), raw = r.text ? JSON.parse(r.text) : null; if (raw && typeof raw === 'object' && !Array.isArray(raw)) d = ltNorm(raw); } catch { /* 자료가 아직 없음 */ }
  ltS.d = d;
}
const ltViews = () => { const d = ltS.d; if (!d) return []; const has = { trend: d.vc || d.pef || d.pefLp || d.sel.years.length || d.sel.quarters.length || d.sel.areas.length, org: d.orgs.length || d.first.length || d.gps.length, deals: true }; const v = LT_VIEWS.filter(([k]) => has[k]); return v.length > 1 ? v : []; };
const ltView = () => { const v = ltViews(); return !v.length ? 'deals' : v.some(([k]) => k === ltS.vw) ? ltS.vw : v[0][0]; };

/* 표시 형식 */
const ltAmt = (v) => (v == null ? LP_NA : vcJo(v));
const ltCnt = (v, u = '') => (v == null ? LP_NA : `${v.toLocaleString('ko-KR')}${u}`);
const ltKnown = (x) => `금액 확인 ${(x.nAmt ?? 0).toLocaleString('ko-KR')}건`;
const ltSum = (x) => (!x.nAmt ? null : x.amt); // 금액을 아는 건이 없으면 0억이 아니라 모름
const ltSeg = (key, opts, cur) => `<div class="mk-seg">${opts.map(([k, l]) => `<button type="button" data-lt="${key}" data-v="${esc(k)}" class="${cur === k ? 'on' : ''}" aria-pressed="${cur === k}">${esc(l)}</button>`).join('')}</div>`;
const ltDt = (s) => (s.length === 7 ? `${s.slice(2, 4)}.${s.slice(5)}` : lpDt(s)); // 날짜 모양을 26.10.23, 26.10으로
const ltNotes = (a) => (a.length ? `<p class="lt-src">${a.map((t) => `<span>${esc(t)}</span>`).join('')}</p>` : ''); // 숫자를 견줄 때 알아야 할 사실만
// 출처: 셋까지, 나머지는 접어 둠
const ltSrc = (src) => { const l = lpSrcLinks(src); return l.length ? `<p class="lt-src">${l.slice(0, 3).join('')}</p>${l.length > 3 ? `<details class="lt-more"><summary>출처 ${l.length - 3}건 더</summary><p class="lt-src">${l.slice(3).join('')}</p></details>` : ''}` : ''; };
// 표 안 출처: 매체 이름만(제목은 툴팁)
const ltSrc1 = (x) => { const s = x.src[0]; if (!s) return ''; const a = s.t.split(/\s*\d{4}-\d{2}/)[0].trim(), n = (a.length > 8 ? a.split(/[\s(]/)[0] : a) || '출처'; return `${s.u ? `<a href="${esc(s.u)}" target="_blank" rel="noopener" title="${esc(s.t)}">${esc(n)}</a>` : `<span title="${esc(s.t)}">${esc(n)}</span>`}${x.src.length > 1 ? ` <span class="muted">외 ${x.src.length - 1}</span>` : ''}`; };
const ltYoy = (a, b) => (a == null || !b ? '' : mkPct(((a - b) / Math.abs(b)) * 100, 1));
// 표: cols [[머리글, 칸 모양]], 줄은 칸 HTML 배열. 폰은 카드(첫 칸 한 줄, 나머지는 이름표를 위에)
const ltTd = (l, html, cls = '') => `<td data-l="${esc(l)}"${cls ? ` class="${cls}"` : ''}>${html}</td>`;
const ltTbl = (cls, heads, body) => `<div class="mk-scroll"><table class="mk-tbl ${cls}"><thead><tr>${heads.map((h, i) => `<th${i ? '' : ' class="st"'}>${esc(h)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`;
const ltAmtTd = (x) => `<td data-l="${esc(x.nAmt ? ltKnown(x) : '금액')}" class="lt-amt">${ltAmt(ltSum(x))}${x.nAmt ? `<small>${ltKnown(x)}</small>` : ''}</td>`;

/* 추이: 요약 숫자 */
function ltTiles(d) {
  const t = [], y = d.sel.years.at(-1), v = d.vc?.rows.at(-1), pv = d.vc?.rows.at(-2), p = d.pef?.rows.at(-1), pp = d.pef?.rows.at(-2);
  const g = (r, name) => d.vc.names.filter((k) => d.vc.grp(k) === name).reduce((a, k) => a + (r.v[k] || 0), 0), PG = '연기금과 공제회';
  const big = (val) => { const s = vcJo(val); return [s.slice(0, -1), s.slice(-1)]; };
  if (y) t.push( // 해마다 모은 범위가 달라 선정 건수는 전년과 견주지 않음(형식 파일 partial)
    mkTile(`${y.k}년 ${y.upto ? `${y.upto}까지 ` : ''}선정`, y.n.toLocaleString('ko-KR'), '건', mkKv([ltSum(y) != null && ['금액', vcJo(ltSum(y))], y.nAmt && ['금액 확인', `${y.nAmt.toLocaleString('ko-KR')}건`]])));
  if (v) t.push(mkTile(`${v.year}년 벤처펀드 결성액`, ...big(v.total), pv ? mkKv([['전년 대비', ltYoy(v.total, pv.total)]]) : ''));
  if (v && d.vc.groups.includes(PG)) t.push(mkTile(`${v.year}년 ${PG} 결성액`, ...big(g(v, PG)), mkKv([['비중', vcShare(g(v, PG), v.total)], pv && ['전년 대비', ltYoy(g(v, PG), g(pv, PG))]])));
  if (p && p.newN != null) t.push(mkTile(`${p.year}년 새 기관전용 사모펀드`, p.newN.toLocaleString('ko-KR'), '개', mkKv([p.newCommit != null && ['약정액', vcJo(p.newCommit)], pp?.newN != null && ['전년', `${pp.newN.toLocaleString('ko-KR')}개`]])));
  const ls = d.lines.length ? `<ul class="ex-ul lt-lines">${d.lines.map((x) => `<li>${x.k ? `<b>${esc(x.k)}</b> ` : ''}${esc(x.t)}</li>`).join('')}</ul>` : '';
  return t.length || ls ? mkSec('한눈에', d.day ? `<span class="mk-dim mk-hd">${yymd(d.day)}</span>` : '', `${t.length ? `<div class="mk-tiles mk-tiles4">${t.join('')}</div>` : ''}${ls}`) : '';
}
/* 추이: 벤처펀드 출자자. 줄을 누르면 아래 표가 그 해로 */
function ltVcLp(d) {
  const V = d.vc; if (!V) return '';
  const key = (r, t) => (t ? `t${r.year}` : r.year), all = [...V.rows.map((r) => [key(r), r]), ...V.ytd.map((r) => [key(r, 1), r])];
  const cur = all.find(([k]) => k === ltS.vy) || (V.rows.length ? all[V.rows.length - 1] : all.at(-1)), pct = ltS.vmode === 'pct';
  const gv = (r, g) => V.names.filter((k) => V.grp(k) === g).reduce((a, k) => a + (r.v[k] || 0), 0);
  const bw = Math.max(120, (lpS.host?.clientWidth || 1100) - (isMobile() ? 210 : 260)); // 막대 폭. 비중 글자는 들어갈 칸에만
  const stack = (rows, t) => {
    const mx = Math.max(1e-9, ...rows.map((r) => r.total));
    return `<div class="lk-stack lw-stack lt-stack">${rows.map((r, i) => {
      const k = key(r, t), prev = rows[i - 1], on = k === cur[0];
      const seg = V.groups.map((g, j) => { const val = gv(r, g), sh = r.total > 0 ? (val / r.total) * 100 : 0, c = LT_COL[j % LT_COL.length], w = pct ? sh : (val / mx) * 100; return val > 0 ? `<i class="${c[1] ? 'w' : ''}" style="width:${w.toFixed(2)}%;background:${c[0]}" title="${esc(`${g} ${vcJo(val)}, ${mkNum(sh, 1)}%`)}">${(w / 100) * bw >= 40 ? `${mkNum(sh, 0)}%` : ''}</i>` : ''; }).join('');
      return `<button type="button" class="r${on ? ' on' : ''}" data-lt="vy" data-v="${k}" aria-pressed="${on}" aria-label="${esc(`${r.year}년 ${r.upto ? `${r.upto}까지 ` : ''}${vcJo(r.total)}`)}"><b>${r.year}</b><span class="bar">${seg}</span><strong>${vcJo(r.total)}</strong><span>${prev && +prev.year === +r.year - 1 ? ltYoy(r.total, prev.total) : ''}</span></button>`;
    }).join('')}</div>`;
  };
  const up = [...new Set(V.ytd.map((r) => r.upto))];
  const r = cur[1], t = cur[0][0] === 't', list = t ? V.ytd.filter((x) => x.upto === r.upto) : V.rows, prev = list.find((x) => +x.year === +r.year - 1);
  const lg = `<div class="mk-legend">${V.groups.map((g, j) => `<span><i style="background:${LT_COL[j % LT_COL.length][0]}"></i>${esc(g)}</span>`).join('')}</div>`;
  const body = V.names.filter((k) => r.v[k] != null).map((k) => `<tr><td class="st"><b>${esc(k)}</b>${V.grp(k) !== k ? `<small>${esc(V.grp(k))}</small>` : ''}</td><td class="lt-pc">${esc(V.grp(k))}</td><td>${ltAmt(r.v[k])}</td><td>${vcShare(r.v[k], r.total) || LP_NA}</td><td>${(prev && ltYoy(r.v[k], prev.v[k])) || LP_NA}</td></tr>`).join('');
  return mkSec('벤처펀드 출자자', ltSeg('vmode', [['amt', '금액'], ['pct', '비중']], ltS.vmode), `${lg}${V.rows.length ? stack(V.rows) : ''}${up.map((u) => `<div class="mk-sub">${u ? `1～${esc(u)} 누계` : '누계'}</div>${stack(V.ytd.filter((x) => x.upto === u), 1)}`).join('')}
    <div class="mk-sub">${r.year}년 ${r.upto ? `${esc(r.upto)}까지 ` : ''}출자자별</div><div class="mk-scroll"><table class="mk-tbl lt-t4 lt-who"><thead><tr><th class="st">출자자</th><th class="lt-pc">유형</th><th>금액</th><th>비중</th><th>전년 대비</th></tr></thead><tbody>${body}</tbody></table></div>${ltSrc(V.src)}`, 'lt-vc');
}
/* 추이: 출자사업 선정(연도, 분기). 해가 안 끝난 줄은 막대에서 빼고 표에만 */
function ltSel(d) {
  const s = d.sel, both = s.years.length && s.quarters.length, q = both ? ltS.sel === 'q' : !s.years.length, rows = q ? s.quarters : s.years; if (!rows.length) return '';
  const nm = (x) => (q ? `${x.k.slice(2, 4)}년 ${x.k.slice(5)}분기` : `${x.k}년${x.upto ? ` ${x.upto}까지` : ''}`), full = rows.filter((x) => !x.upto).slice(-12), co = !q && rows.some((x) => x.cogp != null);
  const note = ltNotes(s.years.filter((x) => x.part).map((x) => `${x.k}년 ${x.part}`));
  const body = rows.slice().reverse().map((x) => `<tr><td class="st"><b>${esc(nm(x))}</b></td>${ltTd('선정', ltCnt(x.n, '건'), 'strong')}${ltAmtTd(x)}${co ? ltTd('공동 운용', ltCnt(x.cogp, '건')) : ''}</tr>`).join('');
  return mkSec('출자사업 선정', both ? ltSeg('sel', [['y', '연도'], ['q', '분기']], q ? 'q' : 'y') : '', `<div class="lt-two">${full.length ? `<div>${vcBars(full.map((x, i) => [q ? `${x.k.slice(2, 4)}년 ${x.k.slice(5)}Q` : x.k, x.n, i === full.length - 1]), { unit: '건', n: q ? Math.max(8, full.length) : Math.max(5, full.length) })}${note}</div>` : ''}${ltTbl(`lt-t4 lt-sel${co ? ' lt-co' : ''}`, [q ? '분기' : '연도', '선정', '금액', ...(co ? ['공동 운용'] : [])], body)}</div>${full.length ? '' : note}`);
}
/* 추이: 분야별(해를 골라)과 리그별 경쟁률 */
function ltArea(d) {
  const a = d.sel.areas, ys = [...new Set(a.flatMap((x) => Object.keys(x.by)))].sort(), y = ys.includes(ltS.ay) ? ltS.ay : '';
  const it = a.map((x) => ({ k: x.area, label: x.area, amt: y ? x.by[y] || 0 : x.n || 0, cnt: 0, x })).filter((x) => x.amt > 0).sort((p, q) => LT_AREA_END.indexOf(p.k) - LT_AREA_END.indexOf(q.k) || q.amt - p.amt), all = it.reduce((s, x) => s + x.amt, 0);
  const A = a.length ? mkSec('분야별 선정', ys.length > 1 ? ltSeg('ay', [['', '전체'], ...ys.map((k) => [k, k])], y) : '', vcHbars(it, { num: false, empty: '선정 기록이 없습니다.', val: (x) => [`${x.amt.toLocaleString('ko-KR')}건`, !y && x.x.nAmt ? `${vcJo(x.x.amt ?? 0)}, ${ltKnown(x.x)}` : y ? vcShare(x.amt, all) : ''] }), 'lt-area') : '';
  const g = d.sel.leagues, gy = [...new Set(g.map((x) => x.year))].sort(), gn = ['대형', '중형', '소형', '루키'].filter((l) => g.some((x) => x.league === l)).concat([...new Set(g.map((x) => x.league))].filter((l) => !['대형', '중형', '소형', '루키'].includes(l)));
  const cell = (l, yy) => { const c = g.find((x) => x.league === l && x.year === yy); return c && c.pass > 0 && c.apply != null ? `${mkNum(c.apply / c.pass, 1)}:1<small>${c.apply}곳 중 ${c.pass}곳</small>` : LP_NA; };
  const B = g.length ? mkSec('리그별 경쟁률', '', `<div class="mk-scroll"><table class="mk-tbl lt-t4 lt-lg"><thead><tr><th class="st">리그</th>${gy.map((k) => `<th>${k}년</th>`).join('')}</tr></thead><tbody>${gn.map((l) => `<tr><td class="st"><b>${esc(l)}</b></td>${gy.map((k) => `<td>${cell(l, k)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`) : '';
  return A || B ? `<div class="vc-grid lt-grid">${A}${B}</div>` : '';
}
/* 추이: 기관전용 사모펀드 현황. 폰은 열이 많아 셋으로 나눠 봄 */
const LT_PEF = [['all', '현황', [['n', '펀드 수', 1], ['commit', '약정액'], ['drawn', '이행액'], ['gp', '운용사 수', 1]]], ['new', '새 펀드', [['newN', '새 펀드 수', 1], ['newCommit', '새 약정액'], ['newGp', '새 운용사 수', 1]]], ['inv', '투자와 회수', [['invest', '투자액'], ['exit', '회수액'], ['dry', '미집행액']]]];
function ltPef(d) {
  const P = d.pef, mob = isMobile(), has = (c) => P.rows.some((r) => r[c[0]] != null);
  let h = '';
  if (P) {
    const gs = LT_PEF.map(([k, l, c]) => [k, l, c.filter(has)]).filter((g) => g[2].length), g = gs.find(([k]) => k === ltS.pv) || gs[0], cols = mob ? g[2] : gs.flatMap((x) => x[2]);
    const bs = P.rows.filter((r) => r.commit != null).slice(mob ? -12 : -24), by = new Set(P.brk.map((x) => x.year)); // 제도가 바뀐 해는 점선. 앞뒤 대상이 달라 증감률은 쓰지 않음
    const bars = bs.length > 2 ? `<div class="lt-pef-b"><div class="mk-sub lt-sub0">누적 약정액 <span class="mk-dim">조원</span></div>${vcBars(bs.map((r, i) => [mob ? r.year.slice(2) : r.year, r.commit / 10000, i === bs.length - 1, by.has(r.year)]), { unit: '조', n: bs.length })}${ltNotes(P.brk.map((x) => x.t))}</div>` : '';
    h += mkSec('기관전용 사모펀드 현황', mob && gs.length > 1 ? ltSeg('pv', gs.map(([k, l]) => [k, l]), g[0]) : '', `${bars}<div class="mk-scroll"><table class="mk-tbl lt-t4 lt-pef"><thead><tr><th class="st">연도</th>${cols.map((c) => `<th>${c[1]}</th>`).join('')}</tr></thead><tbody>${moreList('lt-pef', P.rows.slice().reverse(), (r) => `<tr><td class="st"><b>${r.year}년</b></td>${cols.map((c) => `<td>${c[2] ? ltCnt(r[c[0]]) : ltAmt(r[c[0]])}</td>`).join('')}</tr>`, { tr: cols.length + 1, n: 10 })}</tbody></table></div>${bars ? '' : ltNotes(P.brk.map((x) => x.t))}${ltSrc(P.src)}`);
  }
  const L = d.pefLp;
  if (L) h += mkSec('사모펀드 출자자 비중', `<span class="mk-dim mk-hd">${L.rows.at(-1).year}년까지 공표</span>`, `<div class="mk-scroll"><table class="mk-tbl lt-t4"><thead><tr><th class="st">연도</th>${L.names.map((k) => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${L.rows.slice().reverse().map((r) => `<tr><td class="st"><b>${r.year}년</b></td>${L.names.map((k) => `<td>${r.v[k] == null ? LP_NA : `${mkNum(r.v[k], 1)}%`}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${ltSrc(L.src)}`);
  return h;
}

/* 기관별: 기관 표. 줄을 누르면 연도별 건수와 뽑은 운용사 */
const ltTop = (m, n) => Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, n);
function ltOrgRow(x) {
  const open = ltS.open.has(x.org);
  return `<tr class="vc-row lt-row${open ? ' open' : ''}" data-lt-org="${esc(x.org)}"><td class="st"><button type="button" class="vc-open" aria-expanded="${open}"><span class="vc-chev" aria-hidden="true">${ico('right', 'sm')}</span><b>${esc(x.org)}</b></button></td>${ltTd('유형', `${esc(x.type) || LP_NA}${x.via === '기사' ? '<small>기사 확인</small>' : ''}`, 'lt-type')}${ltTd('선정', ltCnt(x.n, '건'), 'strong')}${ltAmtTd(x)}${ltTd('분야', ltTop(x.areas, 2).map(([k, n]) => `${esc(k)} ${n}`).join(', ') || LP_NA, 'lt-ar')}${ltTd('마지막 선정', x.last ? ltDt(x.last) : LP_NA)}</tr>${open ? `<tr class="lt-drow"><td class="lt-dcell" colspan="6">${ltOrgDetail(x)}</td></tr>` : ''}`;
}
function ltOrgDetail(x) {
  const ys = Object.entries(x.by).sort((a, b) => a[0].localeCompare(b[0]));
  const kv = [lpKv('출자사업', x.calls == null ? '' : `${x.calls}건`), lpKv('함께 낸 사업', x.joint ? `${x.joint}건` : ''), lpKv('첫 펀드와 신생', x.newGp ? `${x.newGp}건` : ''), lpKv('분야', ltTop(x.areas, 9).map(([k, n]) => `${esc(k)} ${n}건`).join(', '))].join('');
  return `<div class="ipo-two-col"><div class="ipo-stack">${ys.length ? lpBox('연도별 선정', vcBars(ys.map(([k, n], i) => [k, n, i === ys.length - 1]), { unit: '건', n: Math.max(5, ys.length) })) : ''}${kv ? lpBox('출자', kv) : ''}</div>
    <div class="ipo-stack">${x.gps.length ? lpBox('뽑은 운용사', `<div class="lt-gps" role="list">${moreList(`lt-g:${x.org}`, x.gps, (g) => `<div role="listitem"><b>${esc(g.gp)}</b>${g.n != null ? `<span>${g.n}건</span>` : ''}${g.last ? `<span class="lt-pc">${ltDt(g.last)}</span>` : ''}</div>`, { n: 30 })}</div>`, `${x.gps.length}곳`) : ''}</div></div>`;
}
function ltOrgs(d) {
  let h = '';
  if (d.orgs.length) {
    const c = new Map(); d.orgs.forEach((x) => { if (x.type) c.set(x.type, (c.get(x.type) || 0) + 1); });
    const ord = typeof CT_SUB === 'object' ? CT_SUB.lp : [], at = (k) => { const i = ord.indexOf(k); return i < 0 ? 99 : i; }, ts = [...c.keys()].sort((a, b) => at(a) - at(b) || a.localeCompare(b, 'ko')), t = c.has(ltS.type) ? ltS.type : '';
    const list = d.orgs.filter((x) => !t || x.type === t), opts = [['', `전체 ${d.orgs.length}`], ...ts.map((k) => [k, `${k} ${c.get(k)}`])];
    const pick = isMobile() ? `<select class="select lt-ts" data-lt-type aria-label="유형">${opts.map(([k, l]) => `<option value="${esc(k)}"${k === t ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>` : ltSeg('type', opts, t);
    h += mkSec('기관', ts.length > 1 ? pick : '', ltTbl('lt-t lt-org', ['기관', '유형', '선정', '금액', '분야', '마지막 선정'], moreList('lt-org', list, ltOrgRow, { tr: 6, n: 30, sig: t })));
  }
  if (d.first.length) h += mkSec('첫 펀드와 신생 운용사에 낸 기관', `<span class="mk-dim mk-hd">${d.first.length}건</span>`, ltTbl('lt-t lt-first', ['기관', '날짜', '운용사', '구분', '사업', '금액', '출처'], moreList('lt-first', d.first, (x) => `<tr><td class="st"><b>${esc(x.org)}</b>${x.type ? `<small>${esc(x.type)}</small>` : ''}</td>${ltTd('날짜', x.date ? ltDt(x.date) : LP_NA, 'lt-dt')}${ltTd('운용사', `${esc(x.gp)}${x.cogp ? `<small>${esc(x.cogp)}</small>` : ''}`, 'wrap')}${ltTd('구분', esc(x.why) || LP_NA, 'wrap')}${ltTd('사업', `${esc(x.prog) || LP_NA}${x.memo ? `<small>${esc(x.memo)}</small>` : ''}`, 'wrap lt-full')}${ltTd('금액', ltAmt(x.amt))}${ltTd('출처', ltSrc1(x) || LP_NA, 'lt-sc')}</tr>`, { tr: 7, n: 30 })));
  if (d.gps.length) h += mkSec('운용사', `<span class="mk-dim mk-hd">2건 이상 선정 ${d.gps.length}곳</span>`, ltTbl('lt-t lt-gp', ['운용사', '선정', '금액', '공동 운용', '마지막 선정', '기관'], moreList('lt-gp', d.gps, (x) => `<tr><td class="st"><b>${esc(x.gp)}</b></td>${ltTd('선정', ltCnt(x.n, '건'), 'strong')}${ltAmtTd(x)}${ltTd('공동 운용', ltCnt(x.cogp, '건'))}${ltTd('마지막 선정', x.last ? ltDt(x.last) : LP_NA)}${ltTd('기관', esc(x.orgs.join(', ')) || LP_NA, 'wrap lt-full')}</tr>`, { tr: 6, n: 30 })));
  return h;
}
const ltHtml = (v) => { const d = ltS.d; return `<div class="vc-body lt-body">${v === 'org' ? ltOrgs(d) : `${ltTiles(d)}${ltVcLp(d)}${ltSel(d)}${ltArea(d)}${ltPef(d)}`}</div>`; };
// 추이와 기관별 안의 누름. 처리했으면 true
function ltClick(t) {
  const b = t.closest('[data-lt]');
  if (b) {
    const k = b.dataset.lt, y = b.getBoundingClientRect().top; ltS[k] = b.dataset.v; ltSave();
    if (k === 'vw') { lpMount(); return true; }
    const box = lpS.host.querySelector('#lp-main'); box.innerHTML = ltHtml(ltView());
    const nb = [...box.querySelectorAll(`[data-lt="${k}"]`)].find((x) => x.dataset.v === b.dataset.v); // 누른 단추가 그 자리에 그대로, 포커스도
    if (nb) { nb.focus({ preventScroll: true }); const sc = nb.closest('.scroll') || document.scrollingElement; if (sc) sc.scrollTop += nb.getBoundingClientRect().top - y; }
    return true;
  }
  const row = t.closest('[data-lt-org]');
  if (row && !t.closest('a')) {
    const k = row.dataset.ltOrg, x = ltS.d.orgs.find((o) => o.org === k); if (!x) return true;
    const foc = row.contains(document.activeElement), nx = row.nextElementSibling;
    if (ltS.open.has(k)) { ltS.open.delete(k); if (nx?.classList.contains('lt-drow')) nx.remove(); } else ltS.open.add(k);
    ltSave(); const tb = row.parentElement, i = [...tb.children].indexOf(row); row.outerHTML = ltOrgRow(x);
    if (foc) tb.children[i].querySelector('.vc-open')?.focus({ preventScroll: true });
    return true;
  }
  return false;
}
// 엑셀에 더하는 시트(자료가 있는 묶음만)
function ltSheets() {
  const d = ltS.d; if (!d) return [];
  const n = (h, w = 12) => ({ h, w, t: 'n' }), tx = (h, w) => ({ h, w }), dt = (h) => ({ h, w: 12, t: 'd' }), out = [];
  if (d.vc) out.push({ name: '벤처펀드 출자자', cols: [tx('연도', 8), tx('기간', 12), n('합계(억)'), ...d.vc.names.map((k) => n(`${k}(억)`, 14))], rows: [...d.vc.rows, ...d.vc.ytd].map((r) => [r.year, r.upto ? `${r.upto}까지` : '한 해', r.total, ...d.vc.names.map((k) => r.v[k] ?? null)]) });
  if (d.pef) out.push({ name: '기관전용 사모펀드', cols: [tx('연도', 8), ...LT_PEF.flatMap((g) => g[2]).map((c) => n(c[2] ? c[1] : `${c[1]}(억)`, 14))], rows: d.pef.rows.map((r) => [r.year, ...LT_PEF.flatMap((g) => g[2]).map((c) => r[c[0]])]) });
  if (d.sel.years.length || d.sel.quarters.length) out.push({ name: '출자사업 선정', cols: [tx('기간', 16), n('선정'), n('금액 확인 건수', 14), n('금액(억)'), n('공동 운용'), tx('비고', 40)], rows: [...d.sel.years, ...d.sel.quarters].map((x) => [x.k.length > 4 ? `${x.k.slice(0, 4)}년 ${x.k.slice(5)}분기` : `${x.k}년${x.upto ? ` ${x.upto}까지` : ''}`, x.n, x.nAmt, ltSum(x), x.cogp ?? null, x.part || '']) });
  if (d.orgs.length) { const ys = [...new Set(d.orgs.flatMap((x) => Object.keys(x.by)))].sort(); out.push({ name: '기관별 선정', cols: [tx('기관', 24), tx('유형', 16), tx('확인', 8), n('선정'), n('금액 확인 건수', 14), n('금액(억)'), ...ys.map((y) => n(`${y} 선정`)), tx('분야', 40), dt('마지막 선정')], rows: d.orgs.map((x) => [x.org, x.type, x.via === '기사' ? '기사' : '', x.n, x.nAmt, ltSum(x), ...ys.map((y) => x.by[y] ?? null), ltTop(x.areas, 9).map(([k, v]) => `${k} ${v}`).join(', '), x.last]) }); }
  if (d.first.length) out.push({ name: '첫 펀드와 신생', cols: [tx('기관', 24), tx('유형', 16), dt('날짜'), tx('사업', 36), tx('운용사', 24), tx('공동 운용', 20), tx('구분', 18), n('금액(억)'), tx('비고', 40), ...xoSrcCols(1)], rows: d.first.map((x) => [x.org, x.type, x.date, x.prog, x.gp, x.cogp, x.why, x.amt, x.memo, ...xoSrcVals(x.src.filter((s) => s.u).map((s) => ({ label: s.t || s.u, url: s.u })), 1)]) });
  if (d.gps.length) out.push({ name: '운용사별 선정', cols: [tx('운용사', 28), n('선정'), n('금액 확인 건수', 14), n('금액(억)'), n('공동 운용'), dt('마지막 선정'), tx('기관', 60)], rows: d.gps.map((x) => [x.gp, x.n, x.nAmt, ltSum(x), x.cogp, x.last, x.orgs.join(', ')]) });
  return out;
}

/* ---------- 엑셀(fund.js xoSave): 화면 필터와 상관없이 전체. 시트 섹터, 투자 건, 기관 ---------- */
async function lpXlsx() {
  await lpLoad();
  const d = lpS.data || { deals: [], lps: [], sectors: [] }, more = ltSheets(); if (!d.deals.length && !more.length) throw new Error('LP 동향 자료 준비 중입니다');
  if (typeof xoSave !== 'function') throw new Error('엑셀 도구를 불러오지 못했습니다');
  const ys = lpYears(), keep = lpS.f.l1; lpS.f.l1 = '';
  const secs = lpSectors(); lpS.f.l1 = keep;
  const lk = (n) => ({ label: n.t || n.u, url: n.u });
  const dn = Math.max(0, ...d.deals.map((x) => x.src.filter((n) => n.u).length)), ln = Math.max(0, ...d.lps.map((x) => x.src.filter((n) => n.u).length));
  const cntBy = new Map(); d.deals.forEach((x) => { const c = cntBy.get(x.lp) || { n: 0, u: 0 }; c.n += 1; if (!x.listed) c.u += 1; cntBy.set(x.lp, c); });
  await xoSave('LP 동향', [...more, ...(d.deals.length ? [
    { name: '섹터', cols: [{ h: '대분류', w: 12 }, { h: '섹터', w: 26 }, { h: '건수', w: 8, t: 'n' }, { h: '금액(억)', w: 12, t: 'n' }, ...ys.map((y) => ({ h: `${y} 건수`, w: 10, t: 'n' })), { h: '방향', w: 10 }, { h: '이유', w: 60 }],
      rows: secs.map((s) => [s.l1, s.sector, s.n, s.amt || null, ...ys.map((y) => s.by[y] ?? null), s.dirTxt || (s.dir === 'up' ? '늘어남' : s.dir === 'dn' ? '줄어듦' : ''), s.why]) },
    { name: '투자 건', cols: [{ h: '날짜', w: 11, t: 'd' }, { h: '기관', w: 18 }, { h: '자산', w: 32 }, { h: '대분류', w: 10 }, { h: '섹터', w: 20 }, { h: '지역', w: 8 }, { h: '국가', w: 10 }, { h: '상장', w: 8 },
      { h: '방식', w: 14 }, { h: '금액(억)', w: 12, t: 'n' }, { h: '파트너', w: 24 }, { h: '메모', w: 50 }, ...xoSrcCols(dn)],
      rows: d.deals.map((x) => [x.date, x.lp, x.asset, x.l1, x.sector, x.reg, x.country, x.listed ? '상장' : '비상장', x.type, x.amt, x.partner, x.note, ...xoSrcVals(x.src.filter((n) => n.u).map(lk), dn)]) },
    { name: '기관', cols: [{ h: '기관', w: 22 }, { h: '운용자산', w: 14, t: 'n' }, { h: '대체투자 비중', w: 14, t: 'n' }, { h: '투자 건수', w: 10, t: 'n' }, { h: '비상장 건수', w: 11, t: 'n' }, ...xoSrcCols(ln)],
      rows: d.lps.map((x) => [x.name, lpNum(x.aum) ?? lpStr(x.aum), lpNum(x.alt) ?? lpStr(x.alt), cntBy.get(x.name)?.n ?? 0, cntBy.get(x.name)?.u ?? 0, ...xoSrcVals(x.src.filter((n) => n.u).map(lk), ln)]) },
  ] : [])]);
}

/* ---------- 그리기 ---------- */
function lpDraw(all) {
  const h = lpS.host; if (!h || !h.isConnected) return;
  const set = (sel, html) => { const el = h.querySelector(sel); if (el) el.innerHTML = html; };
  const vs = ltViews(), v = ltView(), sg = vs.length ? `<div class="seg" role="group" aria-label="보기">${vs.map(([k, l]) => `<button type="button" data-lt="vw" data-v="${k}" class="${k === v ? 'on' : ''}" aria-pressed="${k === v}">${l}</button>`).join('')}</div>` : '';
  h.querySelector('#lp-root')?.classList.toggle('lt-on', !!sg);
  const up = sg && isMobile(); // 폰에서 보기 단추가 있으면 요약은 섹터 제목 옆으로(첫 줄이 위로)
  set('#lp-sum', `${sg}${v === 'deals' && !up ? lpSummary() : ''}`);
  if (v !== 'deals') return;
  set('#lp-sumh', up ? lpSummary() : '');
  if (all) { set('#lp-top', lpInsHtml()); set('#lp-filter', lpFilterHtml()); }
  set('#lp-sec', lpSecHtml());
  set('#lp-body', lpBody());
  lpViewSave();
}
function lpSkeleton() {
  const d = lpS.data, ins = `<div class="ex-top" id="lp-top">${lpInsHtml()}</div>`, mob = isMobile() && ltViews().length; // 보기 단추가 있는 폰은 시사점을 섹터 표 아래에 두어 첫 줄이 위로
  if (ltView() !== 'deals') return ltHtml(ltView());
  if (lpS.err) return `<section class="card"><div class="empty">${esc(lpS.err)}</div></section>`;
  if (!d || !d.deals.length) return '<section class="card"><div class="empty">자료 준비 중입니다.</div></section>';
  return `${mob ? '' : ins}
    <section class="card ipo-card"><div id="lp-filter">${lpFilterHtml()}</div>
      <div class="card-head lp-h"><h2>섹터</h2><span class="ipo-sumrow lp-sumh" id="lp-sumh"></span></div><div class="lp-sec" id="lp-sec"></div>${mob ? ins : ''}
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
    if (ltClick(t)) return;
    const fb = t.closest('[data-lp-fold]');
    if (fb) { const open = !lpS.fold.ins; lpS.fold.ins = open; fb.setAttribute('aria-expanded', String(open)); const b = root.querySelector('#lp-ins-b'); if (b) b.hidden = !open; lpViewSave(); return; }
    if (t.closest('#lp-ref')) { Promise.all([lpLoad(true), ltLoad()]).then(() => lpMount()).catch((e) => toast(e.message)); return; }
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
    if (ev.target.matches('[data-lt-type]')) { ltS.type = ev.target.value; ltSave(); lpMount(); return; }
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
  try { await Promise.all([lpLoad(), !ltS.d || Date.now() - lpS.at >= LP_TTL ? ltLoad() : null]); } catch (e) { lpS.err = e.message || '자료를 읽지 못했습니다'; }
  if (lpS.host !== host || !host.isConnected) return;
  TAB_INFO['market/lp'] = lpInfo();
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
        '엑셀 다운로드는 필터와 상관없이 전체를 시트로 나눠 받습니다.',
      ]],
      ...(ltS.d ? [['추이와 기관별', [
        '벤처펀드와 사모펀드 숫자는 공식 통계이고, 출자사업 선정은 웍스가 모은 최종 선정 기록입니다. 기준이 달라 서로 더하지 않습니다.',
        '선정 금액은 금액이 공개된 건만 더한 값이라 옆에 금액 확인 건수를 적었습니다. 여러 기관이 함께 낸 사업은 기관마다 한 건으로 세어 기관별 합이 전체보다 큽니다.',
        ...[ltS.d.vc, ltS.d.pef, ltS.d.pefLp].filter(Boolean).flatMap((x) => [x.basis, x.note]).concat(ltS.d.sel.note).filter(Boolean),
      ]]] : []),
    ],
  };
}
TAB_INFO['market/lp'] = lpInfo();
