/* UNIVERSE WORKS — 딜소싱 › 세컨더리 › 세컨더리 펀드 (#deals/secfund, 2026-12-22 사용자 "세컨더리 탭 추천대로")
   구주를 같이 사거나 받아 줄 세컨더리 펀드 쪽: 맨 위 시장 숫자, 소식(출자 공고, 펀드 결성, 매수 거래, 운용사 동향), 매수자(운용사) 목록.
   같은 묶음의 '펀드 만기'(radar.js renderSell, VC 앵글과 PE 앵글)가 살 대상 쪽이다.
   자료는 딜소싱 담당 수집기가 회사 OneDrive SPACE WORKS/data/secondary.json 에 올린다(이 화면은 읽기만, 형식은 딜레이더\CONTRACT_secondary.md).
     {updated, market[{label,value,unit,asof,source,url}], items[{id,date,kind,org,fund,amount_eok,title,summary,url,source,n,target,gps[],also[]}],
      buyers[{name,type,recent_fund,size_eok,note,url,item_ids[]}], sources{이름: 'ok…' 아니면 확인 필요}}. buyers는 파일 순서 그대로(수집기가 구분, 소식 수 순으로 정렬)
   파일이 없거나 비면 칸마다 '자료 준비 중'. 진입: renderSecfund(host) — host 안에만 그린다.
   틀: ipo.css(요약 줄·필터·펼친 행·상자), filt.js(.rd-finf 묶음 줄), radar.css(.rd-fing·.rd-link), pe.css(.pe-ds), ma.css(.ma-page seg), lp.css와 같은 표 모양 */

const SCF_FILE = 'data/secondary.json';
const SCF_TTL = 5 * 60000;
const SCF_KINDS = ['출자공고', '펀드결성', '매수거래', '운용사동향', '시장']; // 구분 순서(그 밖은 뒤에)
const SCF_KIND_T = { 출자공고: '출자 공고', 펀드결성: '펀드 결성', 매수거래: '매수 거래', 운용사동향: '운용사 동향', 시장: '시장' };

const scfS = (() => {
  const v = viewGet('scf', null) || {};
  return {
    data: null, err: '', at: 0, loading: null, host: null,
    kind: typeof v.kind === 'string' ? v.kind : '', q: typeof v.q === 'string' ? v.q : '',
    open: new Set(Array.isArray(v.open) ? v.open : []), // 펼친 소식
    bopen: new Set(Array.isArray(v.bopen) ? v.bopen : []), // 펼친 매수자
  };
})();
const scfViewSave = () => viewSet('scf', { kind: scfS.kind, q: scfS.q, open: [...scfS.open], bopen: [...scfS.bopen] });

/* ---------- 데이터 ---------- */
const scfStr = (v) => (v == null || typeof v === 'object' ? '' : String(v).trim());
const scfNum = (v) => { if (typeof v === 'number') return Number.isFinite(v) ? v : null; const n = parseFloat(scfStr(v).replace(/[,억원]/g, '')); return Number.isFinite(n) ? n : null; };
const scfArr = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const scfHttp = (v) => { const s = scfStr(v); return /^https?:\/\/\S+$/i.test(s) ? s : ''; };
const scfDate = (v) => { const s = scfStr(v); return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : /^\d{4}-\d{2}/.test(s) ? s.slice(0, 7) : /^\d{4}$/.test(s) ? s : ''; };
const scfKind = (v) => scfStr(v).replace(/\s+/g, '');

// 파일 형식이 조금 달라도(금액 이름 amount·size, 출처 배열) 읽는다. 모르는 필드는 무시
function scfNorm(raw) {
  const market = scfArr(raw.market).map((m) => ({
    label: scfStr(m.label), value: m.value == null ? '' : typeof m.value === 'number' ? m.value.toLocaleString('ko-KR', { maximumFractionDigits: 1 }) : scfStr(m.value),
    unit: scfStr(m.unit), asof: scfStr(m.asof), source: scfStr(m.source), url: scfHttp(m.url),
  })).filter((m) => m.label && m.value !== '');
  const seen = new Set();
  const items = scfArr(raw.items).map((x, i) => {
    const id = scfStr(x.id) || `s-${i}`; if (seen.has(id)) return null; seen.add(id);
    const o = {
      id, date: scfDate(x.date), kind: scfKind(x.kind), org: scfStr(x.org), fund: scfStr(x.fund), amt: scfNum(x.amount_eok ?? x.amount ?? x.amt),
      title: scfStr(x.title), summary: scfStr(x.summary), url: scfHttp(x.url), source: scfStr(x.source), n: scfNum(x.n) || 1, target: scfStr(x.target),
      gps: (Array.isArray(x.gps) ? x.gps : []).map(scfStr).filter(Boolean),
      also: scfArr(x.also).map((a) => ({ date: scfDate(a.date), source: scfStr(a.source), title: scfStr(a.title), url: scfHttp(a.url) })).filter((a) => a.title || a.url),
    };
    if (!o.title && !o.summary && !o.fund && !o.org) return null;
    o.q = [o.summary, o.title, o.org, o.fund, o.target, o.source, ...o.gps].join(' ').toLowerCase();
    return o;
  }).filter(Boolean).sort((a, b) => b.date.localeCompare(a.date));
  const bseen = new Set();
  const buyers = scfArr(raw.buyers).map((x) => {
    const name = scfStr(x.name); if (!name || bseen.has(name)) return null; bseen.add(name);
    return { name, type: scfStr(x.type), fund: scfStr(x.recent_fund), size: scfNum(x.size_eok ?? x.size), note: scfStr(x.note), url: scfHttp(x.url), ids: (Array.isArray(x.item_ids) ? x.item_ids : []).map(scfStr).filter(Boolean) };
  }).filter(Boolean);
  const up = scfStr(raw.updated), src = raw.sources && typeof raw.sources === 'object' && !Array.isArray(raw.sources) ? raw.sources : {};
  return { day: /^\d{4}-\d{2}-\d{2}/.test(up) ? up.slice(0, 10) : '', market, items, buyers, sources: src };
}

// 파일이 아직 없으면(첫 수집 전) 오류가 아니라 '자료 준비 중'
function scfLoad(force) {
  if (!force && scfS.at && Date.now() - scfS.at < SCF_TTL) return Promise.resolve();
  scfS.loading ||= (async () => {
    let d = null, err = '';
    try {
      const r = await STORE.readText(SCF_FILE);
      if (r.text) {
        let raw = null;
        try { raw = JSON.parse(r.text); } catch { err = '세컨더리 자료 형식이 올바르지 않습니다'; }
        if (raw && typeof raw === 'object' && !Array.isArray(raw)) d = scfNorm(raw);
        else if (!err) err = '세컨더리 자료 형식이 올바르지 않습니다';
      }
    } catch (e) { if (e.status !== 404) err = e.message || '자료를 읽지 못했습니다'; }
    scfS.data = d; scfS.err = err; scfS.at = Date.now();
    TAB_INFO['deals/secfund'] = scfInfo();
  })().finally(() => { scfS.loading = null; });
  return scfS.loading;
}

/* ---------- 표시 형식 ---------- */
const SCF_NA = '<span class="muted">–</span>';
const scfDt = (s) => (s.length === 10 ? yymd(s) : s.length === 7 ? `${s.slice(0, 4)}.${s.slice(5)}` : s);
const scfAmt = (v) => (v == null ? '' : Math.abs(v) >= 10000 ? `${(v / 10000).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}조` : `${v.toLocaleString('ko-KR', { maximumFractionDigits: Math.abs(v) >= 100 ? 0 : 1 })}억`);
const scfKindT = (k) => SCF_KIND_T[k] || k;
const scfChev = () => `<span class="ipo-chev" aria-hidden="true">${ico('right', 'sm')}</span>`;
const scfLink = (u, t) => `<a class="rd-link" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t || '원문')}</a>`;
// 값 칸: 폰에서는 이름표를 위에 단다
const scfCell = (cls, k, v) => `<div class="scf-c ${cls}"><span class="scf-k">${k}</span><span class="scf-v">${v || SCF_NA}</span></div>`;
const scfBox = (t, body) => `<section class="ipo-box"><div class="ipo-box-h">${t}</div><div class="ipo-box-b">${body}</div></section>`;

/* ---------- 시장 숫자 ---------- */
// 타일 값은 억과 조가 섞이지 않게 1만억부터 조로, 출처 글의 집계 방식은 뺀다(자료는 그대로)
const scfTileV = (t) => { const v = Number(String(t.value).replace(/,/g, '')); return t.unit === '억' && v >= 10000 ? { v: (v / 10000).toLocaleString('ko-KR', { maximumFractionDigits: 1 }), u: '조' } : { v: t.value, u: t.unit }; };
const scfTileS = (s) => String(s || '').replace(/\s*\d{4}-\d{2}\s*직접 집계\s*$/, '');
function scfMarketHtml() {
  const m = scfS.data?.market || [];
  if (!m.length) return '';
  return `<div class="scf-tiles">${m.map((t) => {
    const sub = [t.asof ? scfDt(scfDate(t.asof) || t.asof) : '', t.url ? scfLink(t.url, scfTileS(t.source) || '출처') : esc(scfTileS(t.source))].filter(Boolean).join(', ');
    const w = scfTileV(t);
    return `<div class="scf-tile"><small>${esc(t.label)}</small><strong>${esc(w.v)}${w.u ? `<em>${esc(w.u)}</em>` : ''}</strong>${sub ? `<p>${sub}</p>` : ''}</div>`;
  }).join('')}</div>`;
}

/* ---------- 소식 ---------- */
function scfList() {
  const d = scfS.data; if (!d) return [];
  const q = scfS.q.trim().toLowerCase();
  return d.items.filter((x) => (!scfS.kind || x.kind === scfS.kind) && (!q || x.q.includes(q)));
}
const SCF_HEAD = '<div class="scf-head scf-cols"><div>소식</div><div>구분</div><div>주체, 펀드</div><div>금액</div><div>날짜</div><div class="scf-c-src">출처</div><div></div></div>';
// 출처 칸: 첫 기사 + 묶인 기사 수(n)
const scfSrc1 = (x) => `${x.url ? scfLink(x.url, x.source) : x.source ? esc(x.source) : ''}${x.n > 1 ? ` <span class="muted">외 ${x.n - 1}</span>` : ''}`;
function scfRow(x) {
  const open = scfS.open.has(x.id);
  return `<div class="ipo-row scf-row${open ? ' open' : ''}" data-id="${esc(x.id)}">
    <div class="scf-line scf-cols">
      <div class="scf-c-tt"><button type="button" class="ipo-ttl" aria-expanded="${open}">${esc(x.summary || x.title || x.fund || x.org)}</button></div>
      ${scfCell('scf-n-kd', '구분', x.kind ? `<span class="pe-ds">${esc(scfKindT(x.kind))}</span>` : '')}
      <div class="scf-c-org">${x.org || x.fund ? esc(x.org || x.fund) : SCF_NA}${x.org && x.fund ? `<div class="ipo-sub">${esc(x.fund)}</div>` : ''}</div>
      ${scfCell('scf-n-amt', '금액', x.amt != null ? `<b>${scfAmt(x.amt)}</b>` : '')}
      ${scfCell('scf-n-dt', '날짜', x.date ? scfDt(x.date) : '')}
      <div class="scf-c-src">${scfSrc1(x) || SCF_NA}</div>
      <div class="scf-chev">${scfChev()}</div>
    </div>${open ? scfDetail(x) : ''}</div>`;
}
// 펼친 소식: 줄에 이미 있는 값은 빼고 기사 제목, 매수 대상, 공고의 운용사, 같은 소식 다른 기사
const scfArt = (a) => `<li><span class="scf-bn-dt">${a.date ? scfDt(a.date) : ''}</span>${a.source ? `<span class="muted">${esc(a.source)}</span>` : ''}${a.url ? scfLink(a.url, a.title || '원문') : `<span>${esc(a.title)}</span>`}</li>`;
function scfDetail(x) {
  const kv = (k, v) => (v ? `<div class="ipo-kv"><div class="k">${k}</div><div class="v">${v}</div></div>` : '');
  const top = (x.org && x.fund ? `<div class="scf-mkv">${kv('펀드', esc(x.fund))}</div>` : '') + kv('대상', esc(x.target)) + kv('운용사', esc(x.gps.join(', ')));
  const arts = [{ date: x.date, source: x.source, title: x.title || x.summary, url: x.url }, ...x.also].filter((a) => a.title || a.url);
  return `<div class="ipo-detail">${top ? `<div class="scf-dkv">${top}</div>` : ''}${scfBox(`기사${arts.length > 1 ? ` <span class="muted">${arts.length}건</span>` : ''}`, arts.length ? `<ul class="scf-bnews">${arts.map(scfArt).join('')}</ul>` : '<p class="ipo-p muted">원문 없음</p>')}</div>`;
}
function scfBody() {
  const d = scfS.data;
  if (!d || !d.items.length) return '<div class="empty">자료 준비 중입니다.</div>';
  const list = scfList();
  if (!list.length) return '<div class="empty">조건에 맞는 소식이 없습니다.</div>';
  return `${SCF_HEAD}${moreList('scf', list, scfRow, { sig: `${scfS.kind}|${scfS.q}` })}`;
}
function scfFilterHtml() {
  const d = scfS.data; if (!d || !d.items.length) return '';
  const n = new Map(); d.items.forEach((x) => { if (x.kind) n.set(x.kind, (n.get(x.kind) || 0) + 1); });
  const kinds = [...n.keys()].sort((a, b) => { const i = SCF_KINDS.indexOf(a), j = SCF_KINDS.indexOf(b); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j) || a.localeCompare(b, 'ko'); });
  if (scfS.kind && !kinds.includes(scfS.kind)) kinds.unshift(scfS.kind);
  const b = (k, l, c) => `<button type="button" data-scf-kind="${esc(k)}" class="${scfS.kind === k ? 'on' : ''}" aria-pressed="${scfS.kind === k}">${esc(l)}<span class="pe-gn">${c}</span></button>`;
  // 묶음이 구분 하나뿐이라 검색과 한 줄에(폰 '필터' 접기 없이 늘 보임)
  return `<div class="ipo-filter scf-filter">
      <div class="ipo-search"><span class="ipo-sic">${ico('search', 'sm')}</span><input class="input" id="scf-q" type="search" placeholder="소식, 주체, 펀드" value="${esc(scfS.q)}" autocomplete="off" aria-label="검색"></div>
      <div class="seg" role="group" aria-label="구분">${b('', '전체', d.items.length)}${kinds.map((k) => b(k, scfKindT(k), n.get(k) || 0)).join('')}</div>
    </div>`;
}

/* ---------- 매수자 ---------- */
// 매수자 이름과 소식의 운용사가 같거나 한쪽이 다른 쪽을 품으면 그 운용사 소식으로 본다
const scfNm = (s) => s.replace(/\s+|\(주\)|주식회사|㈜/g, '').toLowerCase();
function scfBuyerNews(b) {
  const items = scfS.data?.items || [];
  if (b.ids.length) { const ids = new Set(b.ids); return items.filter((x) => ids.has(x.id)); } // 수집기가 이어 둔 소식(item_ids)
  const k = scfNm(b.name); if (!k) return [];
  return items.filter((x) => x.org.split(/[,，]/).some((y) => { const o = scfNm(y); return o && (o === k || o.includes(k) || k.includes(o)); }));
}
const SCF_BHEAD = '<div class="scf-head scf-bcols"><div>운용사</div><div>유형</div><div>최근 펀드</div><div>규모</div><div>소식</div><div></div></div>';
function scfBRow(b) {
  const open = scfS.bopen.has(b.name), n = scfBuyerNews(b).length;
  return `<div class="ipo-row scf-brow${open ? ' open' : ''}" data-b="${esc(b.name)}">
    <div class="scf-line scf-bcols">
      <div class="scf-c-tt"><button type="button" class="ipo-ttl" aria-expanded="${open}">${esc(b.name)}</button></div>
      ${scfCell('scf-n-ty', '유형', esc(b.type))}
      <div class="scf-c-fund">${b.fund ? esc(b.fund) : SCF_NA}</div>
      ${scfCell('scf-n-amt', '규모', b.size != null ? `<b>${scfAmt(b.size)}</b>` : '')}
      ${scfCell('scf-n-n', '소식', n ? `${n}건` : '')}
      <div class="scf-chev">${scfChev()}</div>
    </div>${open ? scfBDetail(b) : ''}</div>`;
}
// 펼친 매수자: 메모와 홈페이지, 그 운용사 소식(줄에 있는 유형, 최근 펀드, 규모는 빼고)
function scfBDetail(b) {
  const news = scfBuyerNews(b);
  const list = news.length ? `<ul class="scf-bnews">${news.map((x) => `<li><span class="scf-bn-dt">${x.date ? scfDt(x.date) : ''}</span>${x.kind ? `<span class="pe-ds">${esc(scfKindT(x.kind))}</span>` : ''}${x.url ? scfLink(x.url, x.summary || x.title || x.fund) : `<span>${esc(x.summary || x.title || x.fund)}</span>`}</li>`).join('')}</ul>` : '<p class="ipo-p muted">모은 소식 없음</p>';
  const memo = b.note ? scfBox('메모', `<p class="ipo-p">${esc(b.note)}</p>`) : '';
  const nb = scfBox(`소식${news.length ? ` <span class="muted">${news.length}건</span>` : ''}`, list);
  return `<div class="ipo-detail">${memo ? `<div class="ipo-two-col"><div class="ipo-stack">${memo}</div><div class="ipo-stack">${nb}</div></div>` : nb}</div>`;
}
function scfBuyersHtml() {
  const bs = scfS.data?.buyers || [];
  if (!bs.length) return '<div class="empty">자료 준비 중입니다.</div>';
  return `${SCF_BHEAD}${moreList('scfb', bs, scfBRow)}`; // 220곳 넘게 와서 나눠 보임
}

/* ---------- 요약 줄·그리기 ---------- */
function scfSummary() {
  const d = scfS.data; if (!d) return '';
  // ok로 시작하지 않는 출처만 이름으로(값은 마우스를 올리면), kmx.js와 같다
  const bad = Object.entries(d.sources).filter(([, v]) => !/^ok/i.test(scfStr(v))).map(([k, v]) => `<span class="ipo-stale" title="${esc(scfStr(v))}">${esc(k)} 확인 필요</span>`);
  return `${d.day ? `<span>기준일 ${yymd(d.day)}</span>` : ''}<span>소식 <b>${d.items.length.toLocaleString('ko-KR')}</b>건</span><span>매수자 <b>${d.buyers.length.toLocaleString('ko-KR')}</b>곳</span>${bad.join('')}`;
}
function scfDraw(all) {
  const h = scfS.host; if (!h || !h.isConnected) return;
  const set = (sel, html) => { const el = h.querySelector(sel); if (el) el.innerHTML = html; };
  set('#scf-sum', scfSummary());
  if (all) { set('#scf-mkt', scfMarketHtml()); set('#scf-filter', scfFilterHtml()); set('#scf-buy', scfBuyersHtml()); }
  set('#scf-body', scfBody());
  scfViewSave();
}
function scfSkeleton() {
  if (scfS.err) return `<section class="card"><div class="empty">${esc(scfS.err)}</div></section>`;
  return `<div id="scf-mkt"></div>
    <section class="card ipo-card scf-card"><div class="card-head scf-h"><h2>소식</h2></div><div id="scf-filter"></div><div class="scf-body" id="scf-body"></div></section>
    <section class="card ipo-card scf-card"><div class="card-head scf-h"><h2>매수자</h2></div><div class="scf-body" id="scf-buy"></div></section>`;
}
function scfMount() {
  const h = scfS.host; if (!h || !h.isConnected) return;
  const main = h.querySelector('#scf-main'); if (!main) return;
  main.innerHTML = scfSkeleton();
  scfDraw(true);
}

function scfBind(root) {
  root.addEventListener('click', (ev) => {
    const t = ev.target;
    if (t.closest('#scf-ref')) { scfLoad(true).then(scfMount).catch((e) => toast(e.message)); return; }
    const kb = t.closest('[data-scf-kind]');
    if (kb) {
      scfS.kind = kb.dataset.scfKind;
      kb.parentElement.querySelectorAll('button').forEach((b) => { b.classList.toggle('on', b === kb); b.setAttribute('aria-pressed', String(b === kb)); });
      scfDraw(); return;
    }
    if (t.closest('a, input, select, .ipo-detail')) return;
    const br = t.closest('.scf-brow[data-b]');
    if (br) {
      const k = br.dataset.b, b = scfS.data?.buyers.find((x) => x.name === k); if (!b) return;
      if (scfS.bopen.has(k)) scfS.bopen.delete(k); else scfS.bopen.add(k);
      scfViewSave();
      (typeof swapKeepFocus === 'function' ? swapKeepFocus(br, scfBRow(b)) : (br.outerHTML = scfBRow(b)));
      return;
    }
    const row = t.closest('.scf-row[data-id]'); if (!row) return;
    const id = row.dataset.id, x = scfS.data?.items.find((d) => d.id === id); if (!x) return;
    if (scfS.open.has(id)) scfS.open.delete(id); else scfS.open.add(id);
    scfViewSave();
    (typeof swapKeepFocus === 'function' ? swapKeepFocus(row, scfRow(x)) : (row.outerHTML = scfRow(x)));
  });
  root.addEventListener('input', (ev) => { if (ev.target.id === 'scf-q') { scfS.q = ev.target.value; scfDraw(); } });
}

async function renderSecfund(host) {
  scfS.host = host;
  host.innerHTML = `<div class="ipo-page ma-page scf-page" id="scf-root">
    <div class="ipo-top"><div class="ipo-sumrow" id="scf-sum"></div>
      ${infoBtn('deals/secfund')}
      <button class="btn ghost" type="button" id="scf-ref">${ico('refresh', 'sm')}<span>새로고침</span></button></div>
    <div id="scf-main"><section class="card"><div class="empty">불러오는 중…</div></section></div></div>`;
  scfBind(host.querySelector('#scf-root'));
  try { await scfLoad(); } catch (e) { scfS.err = e.message || '자료를 읽지 못했습니다'; }
  if (scfS.host !== host || !host.isConnected) return;
  scfMount();
}

/* ---------- 화면 설명(ⓘ) ---------- */
function scfInfo() {
  const d = scfS.data;
  return {
    title: '세컨더리 펀드',
    asof: `${d?.day ? `기준일 ${d.day}` : '기준일 –'}, 출처 DIVA 조합현황, 한국벤처투자, 한국성장금융 공고, 기사`,
    rows: [
      ['무엇인가', [
        '구주를 같이 사거나 받아 줄 세컨더리 펀드 쪽 자료입니다. 같은 묶음의 펀드 만기가 살 대상이고, 여기는 사 줄 쪽입니다.',
        '맨 위는 세컨더리 시장 숫자, 소식은 세컨더리 펀드 출자 공고와 결성, 매수 거래, 운용사 동향, 매수자는 세컨더리 펀드를 운용하는 곳입니다.',
      ]],
      ['어떻게 보나', [
        '소식은 최근 날짜 순이고, 구분으로 좁히거나 검색할 수 있습니다. 같은 소식을 다룬 기사는 한 줄로 묶이고, 줄을 누르면 기사 목록과 매수 대상, 공고에 나온 운용사가 나옵니다.',
        '주체는 결성, 거래, 동향이면 운용사, 출자 공고면 출자 기관입니다.',
        '매수자는 세컨더리 전문, 일반 VC/PE, 정책, LP·기관 순이고 같은 구분 안에서는 소식이 많은 곳이 먼저입니다. 줄을 누르면 메모와 그 운용사 소식이 펼쳐집니다.',
        '금액 단위는 억 원입니다. 공개되지 않은 값은 비워 둡니다.',
      ]],
    ],
  };
}
TAB_INFO['deals/secfund'] = scfInfo();
