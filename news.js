/* 딜 뉴스: 매일 아침 수집기(00. 대시보드\news)가 OneDrive data/news.json에 올린다.
   cat 'deal' = 사모펀드·M&A·Pre-IPO·출자 등, 'space' = 우주·항공·방산(모회사 분야, 따로 모아 본다).
   상장사 메자닌 탭(2026-12-08)은 기사 대신 news.json mezz(CB·EB·BW 발행 공시와 주관·인수 상위, nwMzDraw).
   Pre-IPO 탭(2026-12-08)은 cat이 아니라 preipo: true 기사(비상장사 시리즈B 이상 라운드·상장 준비, 딜 기사의 일부). works = 딜소싱에 이미 있는 화면 이름.
   12/10 아침 메일과 같은 네 칸: 기사 sec('pre' Pre-IPO, 'space' 우주·항공·방산, 'others' 정책자금·M&A·일반 딜, 'mezz' 상장사 메자닌, 한 기사에 하나).
   같은 사건 묶음은 rel(대표 = 관련 id 배열, 관련 = 대표 id 문자열). 관련 기사는 목록에서 빼고 대표 줄 아래 '관련 기사 n건'으로 접어 둔다(nwFold, nwRel).
   sec가 없는 옛 news.json은 cat·preipo로 나눈다(nwSec).
   화면은 딜소싱 > 뉴스 탭(renderNews: 맨 위 시사점 + 주요 기사 1~5위, 아래 날짜별 점수순), 대시보드 요약 카드(newsHomeBlock).
   시사점 줄에 나온 기사는 그 줄에 점수·매체·시각·☆를 달고 아래 줄과 날짜별 목록에서는 뺀다(2026-12-04 중복 정리). 검색·중요 탭에서는 시사점을 숨기고 전부 목록에 보인다.
   주요 기사·시사점은 수집기가 정한다(news.json picks·brief, 점수 자체는 화면에 안 보임).
   중요(☆) 체크는 data/news_marks.json — 세 분이 같이 쓰고(편집 공유), 기사 내용을 함께 저장해 2주 보관이 지나도 '중요'에 남는다. */
const NW_TTL = 300000;
// [키, 탭 이름, 고르는 함수, 툴팁]. 고르는 함수가 없으면 x.cat === 키. 키는 수집기 picks·brief 키(deal, space, preipo)와 저장한 필터를 살리려고 그대로 둔다(deal = Others)
// 상장사 메자닌은 sec 'mezz' 기사 위에 news.json mezz(DART CB·EB·BW 발행 공시와 투자 기회, 수집기 news\mezz_news.py, 형식 mezz_news.schema.md)를 그린다(nwMzDraw)
const nwSec = (x) => x.sec || (x.cat === 'space' ? 'space' : x.preipo ? 'pre' : 'others');
const NW_CATS = [['all', '전체', () => true], ['preipo', 'Pre-IPO', (x) => nwSec(x) === 'pre'], ['space', '우주·항공·방산', (x) => nwSec(x) === 'space'], ['deal', 'Others', (x) => nwSec(x) === 'others' && !x.lowpbr, '정책자금, M&A, 일반 딜 뉴스'], ['mezz', '상장사 메자닌', (x) => nwSec(x) === 'mezz'], ['lowpbr', '저PBR·상폐위기', (x) => nwSec(x) === 'lowpbr' || (!!x.lowpbr && nwSec(x) === 'others'), '저PBR, 공개매수, 상장폐지 위기 기사'], ['star', '중요'], ['ours', '당사 및 모회사 기사', () => false]]; // ours: news.json이 아니라 웍스 서버 기사 감시 누적(nwoDraw)
const nwIn = (x, k) => { const c = NW_CATS.find(([key]) => key === k); return c?.[2] ? c[2](x) : x.cat === k; };
// 같은 사건 묶음(rel): 관련 기사는 대표로 바꿔 한 줄만. 관련 기사만 검색·기간에 걸려도 대표가 보인다
let nwBy = { d: null, m: new Map() };
const nwById = () => { if (nwBy.d !== nwS.data) nwBy = { d: nwS.data, m: new Map((nwS.data?.items || []).map((x) => [x.id, x])) }; return nwBy.m; };
const nwRep = (x) => (typeof x.rel === 'string' && nwById().get(x.rel)) || x;
const nwFold = (list) => { const seen = new Set(); return list.map(nwRep).filter((x) => !seen.has(x.id) && seen.add(x.id)); };
const NW_PERIODS = [['1', '오늘'], ['3', '최근 3일'], ['7', '최근 7일'], ['14', '최근 2주']];
const NW_PICK = 5;
const NW_STAR = '<svg class="i sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.5l2.3 4.6 5.1.8-3.7 3.6.9 5.1L12 16.2l-4.6 2.4.9-5.1-3.7-3.6 5.1-.8z"/></svg>';
const nwS = { data: null, at: 0, loading: null, cat: 'all', q: viewGet('nwQ', ''), period: '3', lock: '' }; // lock: 스페이스테크 › 우주 뉴스('space')는 분류를 고정하고 분류 탭을 숨긴다
const nwM = { items: [], version: null, ok: false, dirty: new Map(), saving: Promise.resolve() }; // 중요 체크
const nwRelOpen = new Set(viewGet('nwRelOpen', []));
try { Object.assign(nwS, JSON.parse(localStorage.getItem('nwFilter') || '{}')); } catch { /* 기본값 */ }
const nwSaved = () => { try { return JSON.parse(localStorage.getItem('nwFilter') || '{}'); } catch { return {}; } };
const nwSave = () => { try { localStorage.setItem('nwFilter', JSON.stringify({ cat: nwS.lock ? nwSaved().cat || 'all' : nwS.cat, period: nwS.period })); } catch { /* 기억 못 해도 됨 */ } };

function nwLoad(force) {
  if (!force && nwS.at && Date.now() - nwS.at < NW_TTL) return Promise.resolve();
  nwS.loading ||= (async () => {
    const [r] = await Promise.all([STORE.readText('data/news.json'), nwLoadMarks()]);
    let d = null;
    if (r.text) { try { d = JSON.parse(r.text); } catch { throw new Error('news.json 형식이 올바르지 않습니다'); } }
    nwS.data = d && Array.isArray(d.items) ? { ...d, items: d.items.filter((x) => x && x.title && /^https?:\/\//i.test(x.url || '')) } : null;
    nwS.at = Date.now();
  })().finally(() => { nwS.loading = null; });
  return nwS.loading;
}

// ---------- 중요 체크 ----------
const nwMarkVal = (m) => m && m.id && m.title && /^https?:\/\//i.test(m.url || '');
async function nwLoadMarks(inSave) {
  try {
    if (!inSave) await nwM.saving.catch(() => {}); // 저장 중이면 끝난 뒤 읽는다(저장 안에서 부를 때는 기다리면 멈춘다)
    const r = await STORE.readJSON('news_marks');
    nwM.items = (Array.isArray(r.items) ? r.items : []).filter(nwMarkVal);
    for (const [id, snap] of nwM.dirty) nwM.items = nwApplyMark(nwM.items, id, snap); // 아직 못 보낸 체크는 화면에 남긴다
    nwM.version = r.version; nwM.ok = true;
  } catch { nwM.ok = false; } // 체크 파일을 못 읽어도 뉴스는 보인다
}
const nwApplyMark = (items, id, snap) => (snap ? [...items.filter((m) => m.id !== id), snap] : items.filter((m) => m.id !== id));
const nwMarked = (id) => nwM.items.some((m) => m.id === id);
const nwMe = () => PEOPLE.find((p) => myName().includes(p)) || myName();

function nwToggleMark(id) {
  if (!nwM.ok) return toast('중요 체크 파일을 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.');
  const on = nwMarked(id);
  const x = nwS.data?.items.find((y) => y.id === id) || nwLpAll().find((y) => y.id === id) || nwM.items.find((m) => m.id === id); if (!x) return;
  const snap = on ? null : { id, title: x.title, url: x.url, source: x.source, published: x.published, cat: x.cat, ...(x.preipo ? { preipo: true } : {}), ...(x.sec ? { sec: x.sec } : {}), ...(x.lowpbr ? { lowpbr: x.lowpbr } : {}), ...(x.lp ? { lp: x.lp } : {}), tags: x.tags || [], companies: x.companies || [], why: x.why || '', score: x.score || 0, by: nwMe(), at: today() };
  nwM.items = nwApplyMark(nwM.items, id, snap);
  nwM.dirty.set(id, snap);
  nwDraw();
  nwSaveMarks();
}
/* 저장은 차례로 하나씩: 최신 파일을 읽어 아직 못 보낸 체크만 얹어 쓴다(다른 분이 동시에 체크해도 서로 지우지 않게). */
function nwSaveMarks() {
  nwM.saving = nwM.saving.catch(() => {}).then(async () => {
    if (!nwM.dirty.size) return;
    const sent = new Map(nwM.dirty);
    for (let i = 0; i < 3; i++) {
      try {
        const r = await STORE.readJSON('news_marks');
        let items = (Array.isArray(r.items) ? r.items : []).filter(nwMarkVal);
        for (const [id, snap] of sent) items = nwApplyMark(items, id, snap);
        nwM.version = await STORE.writeJSON('news_marks', items, r.version);
        for (const [id, snap] of sent) if (nwM.dirty.get(id) === snap) nwM.dirty.delete(id);
        nwM.items = items;
        for (const [id, snap] of nwM.dirty) nwM.items = nwApplyMark(nwM.items, id, snap);
        nwDraw();
        if (nwM.dirty.size) nwSaveMarks();
        return;
      } catch (e) { if (e.status !== 409 || i === 2) { toast(`중요 체크를 저장하지 못했습니다: ${e.message}`); break; } }
    }
    for (const [id, snap] of sent) if (nwM.dirty.get(id) === snap) nwM.dirty.delete(id);
    await nwLoadMarks(true); nwDraw();
  });
}

// ---------- 목록 ----------
const nwDay = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : ymd(d); };
const nwTime = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const nwHit = (x, q) => !q || [x.title, x.source, x.why, ...(x.tags || []), ...(x.companies || [])].join(' ').toLowerCase().includes(q);
const nwFrom = () => ymd(addDays(new Date(), -(Number(nwS.period) - 1)));
function nwList() {
  const q = nwS.q.trim().toLowerCase();
  if (nwS.cat === 'star') { // 중요: 기간과 상관없이 체크한 기사 전부(지금 목록에 있으면 최신 내용으로)
    const live = new Map((nwS.data?.items || []).map((x) => [x.id, x]));
    return nwM.items.map((m) => ({ ...m, ...(live.get(m.id) || {}) })).filter((x) => nwHit(x, q));
  }
  const from = nwFrom();
  return nwFold((nwS.data?.items || []).filter((x) => nwIn(x, nwS.cat) && nwDay(x.published) >= from && nwHit(x, q)));
}

// 주요 기사 1~5위: 수집기가 정한 순서(picks)에서 이 탭 기사만, 모자라면 최근 이틀 점수순으로 채움. 검색 중에는 숨긴다
// (picks.deal에는 Pre-IPO·메자닌 기사도 섞여 있어 Others 탭은 걸러서 채운다)
function nwPicksOf(cat) {
  const d = nwS.data, by = nwById();
  const own = Array.isArray(d?.picks?.[cat]) ? nwFold(d.picks[cat].map((i) => by.get(i)).filter(Boolean)).filter((x) => nwIn(x, cat)) : [];
  if (own.length >= NW_PICK) return own.slice(0, NW_PICK);
  const from = ymd(addDays(new Date(), -1)), got = new Set(own.map((x) => x.id));
  const more = nwFold((d?.items || []).filter((x) => nwIn(x, cat) && nwDay(x.published) >= from).sort((a, b) => (b.score || 0) - (a.score || 0))).filter((x) => !got.has(x.id));
  return [...own, ...more].slice(0, NW_PICK);
}
// 시사점(so what) 2~3줄: 분류별로 그 분류의 1~5위를 근거로 쓴 줄
function nwBriefOf(cat) {
  const b = nwS.data?.brief; if (!b) return [];
  const lines = cat === 'all' ? b.lines : b[cat];
  if (Array.isArray(lines)) return lines.filter((l) => { if (!l || !l.text) return false; const x = cat === 'all' ? null : nwBriefItem(l); return !x || nwIn(x, cat); }); // brief.deal의 Pre-IPO·메자닌 줄은 Others에서 뺌
  const by = new Map((nwS.data.items || []).map((x) => [x.id, x])); // 예전 형식(전체 한 묶음)
  return (Array.isArray(b.lines) ? b.lines : []).filter((l) => l && l.text && (l.ids || []).some((i) => by.get(i) && nwIn(by.get(i), cat)));
}
const nwBriefItem = (l) => (l.ids || []).map((i) => nwById().get(i)).find(Boolean); // 시사점 줄의 근거 기사(아래 목록에서는 뺀다)
function nwBriefLine(l, star) { // "주체: 상황 — 액션"을 주체 칸, 상황, 액션 줄로 나눠 그림. 누르면 근거 기사, 맨 아래 점수·매체·시각
  const t = l.text, x = nwBriefItem(l);
  const m = /^([^:]{1,30}):\s*(.*)$/.exec(t), subj = m ? m[1] : '', rest = m ? m[2] : t;
  const k = rest.lastIndexOf(' — '), body = k > 0 ? rest.slice(0, k) : rest, act = k > 0 ? rest.slice(k + 3) : '';
  const meta = x ? `<span class="nw-meta nb-m">${x.score != null ? `<span class="nw-sc">${x.score}점</span>` : ''}${nwMeta(x, true)}</span>` : '';
  const inner = `<span class="nb"><b class="nb-s">${esc(subj)}</b><span class="nb-b">${esc(body)}</span>${act ? `<span class="nb-a">${esc(act)}</span>` : ''}${meta}</span>`; // 회사 | 상황, 그 아래 할 일, 출처
  const on = star && x && nwMarked(x.id), mk = on ? nwM.items.find((y) => y.id === x.id) : null;
  const btn = star && x ? `<button type="button" class="nw-star${on ? ' on' : ''}" data-nw-star="${esc(x.id)}" aria-pressed="${!!on}" aria-label="중요" title="${on && mk?.by ? esc(`${mk.by} 체크`) : '중요'}">${NW_STAR}</button>` : '';
  return `<li${btn ? ' class="nb-li"' : ''}>${x ? `<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer" title="${esc(x.title)}">${inner}</a>` : inner}${btn}${star && x ? nwFree(x) : ''}</li>`;
}

// 출처 칸('매체 유료 외 n곳') + 시간 칸, 전체·중요 탭에서는 칸 이름 칩 하나(Others는 칩 없음),
// 딜소싱에 이미 있는 회사는 그 화면 이름 칩(수집기 news.json works)
function nwMeta(x, pick) {
  const also = (x.also || []).length, tm = `${pick && nwDay(x.published) !== today() ? '어제 ' : ''}${nwTime(x.published)}`;
  const paid = x.paid ? '<span class="nw-paid" title="유료회원 전용">유료</span>' : ''; // 더벨·딜사이트 유료 기사(수집기 news.json paid)
  const src = x.source ? `<span class="nw-src"${also ? ` title="${esc(x.also.join(', '))}"` : ''}>${esc(x.source)}${paid}${also ? ` 외 ${also}곳` : ''}</span>` : '';
  const sec = ['all', 'star'].includes(nwS.cat) ? (nwIn(x, 'lowpbr') ? '저PBR·상폐위기' : { pre: 'Pre-IPO', space: '우주·항공·방산', mezz: '상장사 메자닌' }[nwSec(x)]) : nwS.cat === 'lowpbr' ? NW_LP_KIND[x.lowpbr] : '';
  const lp = x.lp && x.lp.code && Array.isArray(x.lp.on) ? x.lp : null, works = (x.works || []).filter((w) => !lp?.on.includes(w));
  return `${src}${tm.trim() ? `<span class="nw-tm">${tm}</span>` : ''}${sec ? `<span class="chip nw-cat">${sec}</span>` : ''}${lp ? nwLpChip(lp) : ''}${works.length ? `<span class="chip nw-cat" title="딜소싱 화면에 이미 있는 회사">딜소싱 ${esc(works.join(', '))}</span>` : ''}`;
}
function nwRel(x) { // 같은 사건 다른 기사: 접어 두고 펼치면 제목(원문 링크), 매체, 시각
  const rs = Array.isArray(x.rel) ? x.rel.map((i) => nwById().get(i)).filter(Boolean) : [];
  if (!rs.length) return '';
  const md = (y) => { const d = new Date(y.published); return nwDay(y.published) === nwDay(x.published) || isNaN(d) ? '' : `${d.getMonth() + 1}/${d.getDate()} `; };
  return `<details class="nw-rel" data-nw-rel="${esc(x.id)}"${nwRelOpen.has(x.id) ? ' open' : ''}><summary>관련 기사 ${rs.length}건</summary><ul>${rs.map((y) => `<li><a href="${esc(y.url)}" target="_blank" rel="noopener noreferrer">${esc(y.title)}</a><span class="nw-meta">${y.source ? `<span class="nw-src">${esc(y.source)}${y.paid ? '<span class="nw-paid" title="유료회원 전용">유료</span>' : ''}</span>` : ''}<span class="nw-tm">${md(y)}${nwTime(y.published)}</span></span></li>`).join('')}</ul></details>`;
}
function nwFree(x) { // 유료 기사 아래 비슷한 무료 기사 최대 3건(12/25, 수집기 free_news.py → news.json free): 매체 이름을 누르면 원문, 옆에 날짜
  const fs = x.paid && Array.isArray(x.free) ? x.free.filter((f) => f && /^https?:\/\//i.test(f.url || '')).slice(0, 3) : [];
  if (!fs.length) return '';
  const md = (d) => { const m = /^\d{4}-(\d\d)-(\d\d)/.exec(d || ''); return m ? ` <span class="nw-tm">${Number(m[1])}/${Number(m[2])}</span>` : ''; };
  return `<div class="nw-free"><span>비슷한 무료 기사</span>${fs.map((f) => `<span class="nw-fr"><a href="${esc(f.url)}" target="_blank" rel="noopener noreferrer" title="${esc(f.title || '')}">${esc(f.source || '기사')}</a>${md(f.date)}</span>`).join('')}</div>`;
}
function nwRow(x, pick) { // 아침 메일과 같은 모양: 점수, 제목, 출처, 요약
  const on = nwMarked(x.id), mk = on ? nwM.items.find((m) => m.id === x.id) : null;
  return `<li class="nw-row"><span class="nw-score" title="딜 소싱 관점 점수">${x.score ?? ''}</span>
    <div class="nw-main"><a class="nw-ttl" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a>
      <div class="nw-meta">${nwMeta(x, pick)}</div>
      ${x.why ? `<div class="nw-why">${esc(x.why)}</div>` : ''}${nwFree(x)}${nwRel(x)}</div>
    <button type="button" class="nw-star${on ? ' on' : ''}" data-nw-star="${esc(x.id)}" aria-pressed="${on}" aria-label="중요" title="${on && mk?.by ? esc(`${mk.by} 체크`) : '중요'}">${NW_STAR}</button></li>`;
}

// ---------- 상장사 메자닌 ----------
const nwMzAmt = (v) => { if (v == null || v === '') return ''; const n = Number(v); return n >= 10000 ? `${(n / 10000).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}조` : `${n.toLocaleString('ko-KR', { maximumFractionDigits: n >= 100 ? 0 : 1 })}억`; }; // 1만억 이상은 조, 100억 이상은 소수 없이
const nwMzMd = (d) => (d ? `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}` : '');
function nwMzParty(x) { // 주관 이름들, 인수는 운용사·GP를 같은 이름끼리 묶어 배정액 큰 순 3곳 + 외 n(개인은 이름 없이 수만)
  const lead = [...new Set((x.lead || []).map((l) => l.name).filter(Boolean))];
  const by = new Map(); let ppl = 0;
  for (const v of x.inv || []) { if (v.kind === '개인') { ppl++; continue; } const k = v.house || v.name; if (k) by.set(k, (by.get(k) || 0) + (Number(v.amt) || 0)); }
  for (const n of x.inv_art || []) if (n && !by.has(n)) by.set(n, 0);
  const inv = [...by].sort((a, b) => b[1] - a[1]).map(([k]) => k), rest = Math.max(inv.length - 3, 0) + ppl;
  const invTxt = inv.length || ppl ? `${inv.slice(0, 3).join(', ')}${rest ? `${inv.length ? ' ' : ''}외 ${rest}` : ''}${x.inv_more ? ' 등' : ''}` : '';
  return { lead, inv: invTxt };
}
const nwMzRows = (q) => { const from = nwFrom(); return (nwS.data?.mezz?.rows || []).filter((x) => (x.filed || '') >= from && (!q || [x.corp, x.type, x.method, x.cond, x.note, ...(x.lead || []).map((l) => l.name), ...(x.inv || []).flatMap((v) => [v.house, v.name]), ...(x.inv_art || [])].join(' ').toLowerCase().includes(q))); };
/* 인수 상위(12/08 코디네이터: 사모 CB는 주관 칸이 거의 비어 있어 인수인 기준으로): mezz.rows(최근 1개월) 인수인을 증권사, 운용사, 조합으로 나눠
   건수(관여한 공시 수)와 금액(배정액 합) 순. 운용사 = 자산운용, PEF, 신기사·VC(조합은 GP 이름으로), 조합 = GP를 못 찾은 조합·펀드. 증권사가 GP인 조합은 증권사. 개인, 일반 법인, '(신탁)' 줄은 뺌 */
const NW_MZ_GRP = [['sec', '증권사'], ['am', '운용사'], ['fund', '조합·펀드']];
const nwMzGrp = (v, nm) => { // 이름 기준이라 한 곳은 한 묶음에만. 증권사가 GP인 조합은 증권사로
  if (v.kind === '개인') return '';
  if (/증권/.test(nm)) return 'sec';
  const fund = /조합|펀드|합자회사|사모투자/.test(nm);
  if (['자산운용', 'PEF', '신기사·VC'].includes(v.kind) && !fund) return 'am';
  return fund ? 'fund' : '';
};
function nwMzInvRank(rows) {
  const g = { sec: new Map(), am: new Map(), fund: new Map() };
  for (const x of rows || []) {
    const seen = new Set();
    for (const v of x.inv || []) {
      const nm = v.house || v.name || ''; if (!nm || /\(신탁\)$/.test(nm)) continue;
      const k = nwMzGrp(v, nm); if (!k) continue;
      const r = g[k].get(nm) || { name: nm, n: 0, amt: 0, deals: [] }; g[k].set(nm, r);
      r.amt += Number(v.amt) || 0;
      if (!seen.has(`${k}|${nm}`)) { seen.add(`${k}|${nm}`); r.n++; r.deals.push(x); }
    }
  }
  return Object.fromEntries(Object.entries(g).map(([k, m]) => [k, [...m.values()].sort((a, b) => b.n - a.n || b.amt - a.amt)]));
}
function nwMzRank(list, label) { // 상위 5곳: 이름 | 건수 | 금액
  if (!list?.length) return '';
  return `<div class="nw-mz-rk"><table class="tbl nw-mz-rt"><thead><tr><th>${label}</th><th>건수</th><th>금액</th></tr></thead><tbody>${list.slice(0, 5).map((r) => `<tr title="${esc(r.deals.map((d) => `${d.corp} ${d.type} ${nwMzMd(d.filed)}`).join('\n'))}"><td class="name">${esc(r.name)}</td><td class="num">${r.n}건</td><td class="num">${nwMzAmt(Math.round(r.amt * 10) / 10)}</td></tr>`).join('')}</tbody></table></div>`;
}
/* 투자 기회(12/08 밤 사용자 "우리 Pre-IPO랑 비슷하게 우리의 투자 대상이 될 수 있는 애들을 봐야"): mezz.opps = 아직 투자자가 필요한 상장사(점수순, 최근 30일 신호).
   줄은 기사 줄(.nw-row)과 같은 모양: 점수, 회사(시장)와 신호 칩, 왜 기회인지, 규모, 근거 링크. 기간 고르기는 적용하지 않음(수집기가 30일 안에서 골라 둠) */
const NW_MZ_SIG = { pre: '발행 추진', exit: '투자자 이탈', refi: '리파이낸싱', secondary: '세컨더리', control: '경영권 수반' };
const nwMzHasOpps = () => Array.isArray(nwS.data?.mezz?.opps); // 기회 칸이 아직 없는 옛 news.json이면 발행 사례만 펼쳐 보임
const nwMzOpps = (q) => (nwS.data?.mezz?.opps || []).filter((x) => x && x.corp && (!q || [x.corp, x.why, x.fin, x.signal_ko, ...(x.signals || []).map((k) => NW_MZ_SIG[k]), ...(x.src || []).map((y) => y.title), ...(x.ib || []).map((y) => y?.name)].join(' ').toLowerCase().includes(q))).sort((a, b) => (b.score || 0) - (a.score || 0));
/* IB 창구(12/08 사용자 정정: 사모 CB도 증권사가 인수해 기관에 나눠 파는 건이 많아, 주관·인수 증권사가 텀싯 받을 창구). 이름만 한 줄, 역할과 출처는 title */
function nwMzIb(ib) {
  const l = (Array.isArray(ib) ? ib : []).filter((y) => y && y.name).slice(0, 4);
  if (!l.length) return '';
  return `<div class="nw-opp-ib" title="${esc(l.map((y) => `${y.name} ${[y.role, y.from].filter(Boolean).join(', ')}`.trim()).join('\n'))}"><span class="nw-mz-l">IB 창구</span>${esc(l.map((y) => y.name).join(', '))}</div>`;
}
function nwMzOppRow(x) {
  const sig = [...new Set((x.signals || []).map((k) => NW_MZ_SIG[k]).filter(Boolean))];
  if (!sig.length && x.signal_ko) sig.push(x.signal_ko);
  const size = [x.mcap != null ? `시총 ${nwMzAmt(x.mcap)}` : '', x.rev != null ? `매출 ${nwMzAmt(x.rev)}` : '', x.op != null ? `영업이익 ${nwMzAmt(x.op)}` : ''].filter(Boolean).join(', ') || (x.fin && !x.fin.includes('…') ? x.fin : '');
  const links = (x.src || []).filter((y) => /^https?:\/\//i.test(y.url || '')).map((y) => `<a href="${esc(y.url)}" target="_blank" rel="noopener noreferrer" title="${esc(y.title || '')}">${esc(y.kind || '자료')} ${nwMzMd(y.dt)}</a>`).join('');
  const works = (x.works || []).length ? `<span class="chip nw-cat" title="웍스에 이미 있는 회사">${esc(x.works.join(', '))}</span>` : '';
  return `<li class="nw-row nw-opp"><span class="nw-score">${x.score ?? ''}</span>
    <div class="nw-main"><div class="nw-opp-h"><b>${esc(x.corp)}</b>${x.market ? `<span class="nw-mz-mk">${esc(x.market)}</span>` : ''}${sig.map((l, i) => `<span class="chip${i ? '' : ' blue'}">${esc(l)}</span>`).join('')}${works}</div>
      ${x.why ? `<div class="nw-why">${esc(x.why)}</div>` : ''}${nwMzIb(x.ib)}
      <div class="nw-meta">${size ? `<span class="nw-opp-sz">${esc(size)}</span>` : ''}${(x.flags || []).length ? `<span class="nw-opp-fl">${esc(x.flags.join(', '))}</span>` : ''}${links ? `<span class="nw-opp-lk">${links}</span>` : ''}</div></div></li>`;
}
function nwMzDraw(body, q) {
  const m = nwS.data?.mezz, arts = nwList(); // 기사(sec 'mezz')는 다른 탭처럼 기간·검색을 따름
  const artSec = `<section class="nw-pick nw-mz-arts"><div class="nw-pick-h"><b>기사</b><span class="n">${arts.length}건</span></div>${arts.length ? nwDays(arts) : `<div class="empty">${q ? '검색 결과가 없습니다.' : '이 기간에 모은 기사가 없습니다.'}</div>`}</section>`;
  if (!m) { body.innerHTML = arts.length ? artSec : '<div class="empty">아직 수집 전입니다. 매일 아침 딜 뉴스와 함께 모읍니다.</div>'; return; }
  const rows = nwMzRows(q), opps = nwMzOpps(q), span = m.days === 30 ? '최근 1개월' : `최근 ${m.days}일`;
  const rk = nwMzInvRank(m.rows);
  const rank = q ? '' : `<section class="nw-pick nw-mz-top"><div class="nw-pick-h nw-sub-h"><b>인수 상위</b><span class="n">${span}</span></div><div class="nw-mz-rks">${NW_MZ_GRP.map(([k, l]) => nwMzRank(rk[k], l)).join('')}</div></section>`;
  const tr = (x) => {
    const p = nwMzParty(x), art = (x.arts || [])[0];
    const kind = `${esc(x.type || '')}${x.method === '공모' ? ' 공모' : ''}`, ex = x.type === 'EB' && x.ex_target ? `교환대상 ${x.ex_target === 'self' ? '자사주' : x.ex_target}` : '';
    const works = (x.works || []).length ? `<span class="chip nw-cat" title="웍스에 이미 있는 회사">${esc(x.works.join(', '))}</span>` : '';
    return `<tr><td class="c-d num">${nwMzMd(x.filed)}</td><td class="c-co"><span class="name">${esc(x.corp)}</span>${x.market ? `<span class="nw-mz-mk">${esc(x.market)}</span>` : ''}${works}</td><td class="c-t">${kind}</td><td class="c-a num">${nwMzAmt(x.amount)}</td>
      <td class="c-cond">${esc([x.cond, ex].filter(Boolean).join(', '))}${x.note ? `<div class="nw-mz-note">${esc(x.note)}</div>` : ''}</td>
      <td class="c-p">${p.lead.length ? `<div><span class="nw-mz-l">주관</span>${esc(p.lead.join(', '))}</div>` : ''}${p.inv ? `<div><span class="nw-mz-l">인수</span>${esc(p.inv)}</div>` : ''}</td>
      <td class="c-lk">${x.dart ? `<a href="${esc(x.dart)}" target="_blank" rel="noopener noreferrer">공시</a>` : ''}${art && /^https?:\/\//i.test(art.url || '') ? `<a href="${esc(art.url)}" target="_blank" rel="noopener noreferrer" title="${esc(`${art.src || ''} ${art.title || ''}`.trim())}">기사</a>` : ''}</td></tr>`;
  };
  const past = rank + `<section class="nw-pick nw-mz-list"><div class="nw-pick-h nw-sub-h"><b>발행 공시</b><span class="n">${rows.length}건</span></div>${rows.length ? `<table class="tbl nw-mz"><colgroup><col class="w-v"><col class="w-co"><col class="w-v"><col class="w-v"><col><col><col class="w-v"></colgroup>
    <thead><tr><th>접수일</th><th>회사</th><th>종류</th><th>금액</th><th>조건</th><th>주관·인수</th><th>자료</th></tr></thead><tbody>${rows.map(tr).join('')}</tbody></table>` : `<div class="empty">${q ? '검색 결과가 없습니다.' : '이 기간에 새 발행 공시가 없습니다.'}</div>`}</section>`;
  if (!nwMzHasOpps()) { body.innerHTML = artSec + past; return; }
  const rule = (m.opp_rule || []).join('\n'), open = q || viewGet('nwMzPast', false);
  body.innerHTML = `<section class="nw-pick nw-opps"><div class="nw-pick-h"><b>투자 기회</b><span class="n"${rule ? ` title="${esc(rule)}"` : ''}>${opps.length}건</span></div>${opps.length ? `<ul class="nw-list">${moreList('nwOpps', opps, nwMzOppRow, { n: 20, sig: q })}</ul>` : `<div class="empty">${q ? '검색 결과가 없습니다.' : `${span} 투자 기회 신호가 없습니다.`}</div>`}</section>
    ${artSec}<details class="nw-fold"${open ? ' open' : ''}><summary><b>최근 발행 사례</b><span class="n">${rows.length}건</span></summary>${past}</details>`;
  body.querySelector('.nw-fold').addEventListener('toggle', (e) => { if (!q) viewSet('nwMzPast', e.target.open); });
}

// ---------- 저PBR·상폐위기(12/22 사용자 "데일리 딜뉴스에도 저PBR/상폐위기 주 이렇게 해서 리스트 쌓고") ----------
// 목록은 news.json lowpbr_list(90일 쌓은 것, 수집기 news README 판단·데이터 노트 8절). 없으면 items 중 lowpbr 갈래가 있는 기사. 기사 lowpbr = 갈래
// 사내용 화면만(외부용 메일 판에는 이 칸이 없음). 회사가 상폐 위험·CB 탭 명단에 있으면(lp) 그 탭으로 가는 칩
const NW_LP_KIND = { lowpbr: '저PBR·밸류업', tender: '공개매수·매각', delist: '상폐 위기', trend: '제도·흐름' };
const NW_LP_PER = [['7', '최근 7일'], ['30', '최근 1개월'], ['90', '최근 3개월']];
Object.assign(nwS, { lpKind: viewGet('nwLpKind', ''), lpPer: viewGet('nwLpPer', '30'), lpOn: viewGet('nwLpOn', false) === true, lpN: 30 });
let nwLpMemo = { d: null, a: [] };
function nwLpAll() {
  const d = nwS.data; if (nwLpMemo.d === d) return nwLpMemo.a;
  const by = nwById(), L = Array.isArray(d?.lowpbr_list?.items) ? d.lowpbr_list.items : null;
  // 쌓인 목록이 있으면 그것(지금 items에 있는 기사는 그 내용으로), 없으면 items에서
  const a = (L ? L.map((y) => (y && by.get(y.id) ? { ...y, ...by.get(y.id), lowpbr: by.get(y.id).lowpbr || y.kind } : { ...y, lowpbr: y?.kind })) : (d?.items || []).filter((x) => nwIn(x, 'lowpbr')))
    .filter((x) => x && x.title && /^https?:\/\//i.test(x.url || '') && NW_LP_KIND[x.lowpbr]);
  nwLpMemo = { d, a };
  return a;
}
const nwLpFrom = () => ymd(addDays(new Date(), -(Number(nwS.lpPer) - 1)));
const nwLpList = (q, kind = nwS.lpKind) => { const from = nwLpFrom(); const seen = new Set(); return nwLpAll().filter((x) => nwDay(x.published) >= from && (!kind || x.lowpbr === kind) && (!nwS.lpOn || x.lp) && nwHit(x, q))
  .map((x) => { const r = nwRep(x); return r !== x && NW_LP_KIND[r.lowpbr] ? r : x; }).filter((x) => !seen.has(x.id) && seen.add(x.id)); }; // 같은 사건 묶음은 대표가 이 분류일 때만 한 줄로
// 회사 칩: 명단 이름(저PBR 명단, 상폐 위험 등)과 진행 상태. 누르면 상폐 위험·CB 탭(저PBR이면 저PBR 우량 보기)에서 그 회사를 펼침
function nwLpChip(lp) {
  const ref = lp.on.some((o) => /^저PBR/.test(o)) || lp.status ? `lowpbr:${lp.code}` : `delist:${lp.code}`; // 저PBR 명단·우량이면 저PBR 우량 칸, 상폐 위험만이면 상폐 위험 칸
  return `<a class="chip nw-cat nw-lp" href="#deals/${ref.split(':')[0]}" data-nw-lp="${esc(ref)}" title="${esc(`${lp.name || ''} ${lp.code}`.trim())}">${esc(lp.on.join(', '))}${lp.status ? ` <b>${esc(lp.status)}</b>` : ''}</a>`;
}
function nwLpDraw(body, q) {
  const kinds = [['', '전체'], ...Object.entries(NW_LP_KIND)], cnt = (k) => nwLpList(q, k).length, list = nwLpList(q);
  const seg = `<div class="seg nw-lp-seg" role="group" aria-label="갈래">${kinds.map(([k, l]) => `<button type="button" data-nw-lpk="${k}" class="${nwS.lpKind === k ? 'on' : ''}" aria-pressed="${nwS.lpKind === k}">${l}<span class="pe-gn">${cnt(k)}</span></button>`).join('')}</div>`;
  const on = `<label class="dl-ck"><input type="checkbox" class="check" id="nw-lpon"${nwS.lpOn ? ' checked' : ''}>딜소싱 명단 회사만</label>`;
  const rows = list.slice().sort((a, b) => String(b.published).localeCompare(String(a.published))), shown = rows.slice(0, nwS.lpN);
  const more = nwMoreBar(rows.length - shown.length, 'data-nw-lpmore');
  body.innerHTML = `<div class="nw-lp-bar">${seg}${on}</div>${shown.length ? nwDays(shown) + more : `<div class="empty">${q ? '검색 결과가 없습니다.' : '이 기간에 쌓인 기사가 없습니다.'}</div>`}`;
}

function nwTabsMore() { // 오른쪽에 가려진 탭이 있으면 끝을 흐리게(news.css .nw-tabs.more)
  const t = document.querySelector('.nw-tabs'); if (t) t.classList.toggle('more', t.scrollLeft + t.clientWidth < t.scrollWidth - 2);
}
function nwDraw() {
  const body = $('#nw-body'); if (!body) return;
  const d = nwS.data, star = nwS.cat === 'star', mz = nwS.cat === 'mezz', ours = nwS.cat === 'ours', lpc = nwS.cat === 'lowpbr';
  if (!d && !star && !ours) { body.innerHTML = '<div class="empty">아직 수집 전입니다. 매일 아침 7시 45분에 모읍니다.</div>'; return; }
  const all = d?.items || [], td = today(), q = nwS.q.trim(), list = mz ? [...(nwMzHasOpps() ? nwMzOpps(q.toLowerCase()) : nwMzRows(q.toLowerCase())), ...nwList()] : lpc ? nwLpList(q.toLowerCase()) : nwList(); // 메자닌 건수 = 투자 기회(옛 자료는 발행 공시) + 기사
  const g = new Date(mz ? d?.mezz?.generated || d?.generated : d?.generated);
  $('#nw-sum').innerHTML = `${isNaN(g) ? '' : `<span>${ymd(g) === td ? '오늘' : `${g.getMonth() + 1}/${g.getDate()}`} ${pad(g.getHours())}:${pad(g.getMinutes())} 수집</span>`}<span>${list.length}건</span>`;
  $('#nw-period').disabled = star; $('#nw-period').style.display = ours || lpc ? 'none' : ''; // 당사 기사는 기간 없이 전부
  $('#nw-lpper').style.display = lpc ? '' : 'none'; // 저PBR·상폐위기는 쌓인 목록이라 기간이 더 김
  const from = nwFrom();
  document.querySelectorAll('[data-nw-cat]').forEach((b) => {
    const k = b.dataset.nwCat, arts = k === 'star' ? 0 : nwFold(all.filter((x) => nwIn(x, k) && nwDay(x.published) >= from)).length;
    const n = k === 'lowpbr' ? nwLpList('', '').length : k === 'ours' ? (nwo.rows ? nwo.rows.filter((x) => x.relevant !== false).length : '') : k === 'star' ? nwM.items.length : k === 'mezz' ? (nwMzHasOpps() ? nwMzOpps('') : nwMzRows('')).length + arts : arts;
    b.classList.toggle('on', nwS.cat === k); b.setAttribute('aria-selected', nwS.cat === k); b.querySelector('.n').textContent = n;
  });
  const tabs = document.querySelector('.nw-tabs'), on = tabs?.querySelector('.on'); // 폰에서 탭 줄이 넘치면 고른 탭이 보이게 가로로 밀어 줌
  if (on && tabs.scrollWidth > tabs.clientWidth) tabs.scrollLeft += on.getBoundingClientRect().left - tabs.getBoundingClientRect().left - (tabs.clientWidth - on.offsetWidth) / 2;
  nwTabsMore();
  if (mz) { nwMzDraw(body, q.toLowerCase()); return; }
  if (ours) { nwoDraw(body, q.toLowerCase()); return; }
  if (lpc) { nwLpDraw(body, q.toLowerCase()); return; }
  if (!list.length) { body.innerHTML = `<div class="empty">${q ? '검색 결과가 없습니다.' : star ? '중요 체크한 기사가 없습니다.' : '이 기간에 모은 기사가 없습니다.'}</div>`; return; }
  const picks = star || q ? [] : nwPicksOf(nwS.cat), brief = star || q ? [] : nwBriefOf(nwS.cat);
  const inBrief = new Set(brief.map(nwBriefItem).filter(Boolean).flatMap((x) => [x.id, nwRep(x).id])); // 시사점 줄에 나온 기사(와 그 묶음 대표)는 아래 줄로 다시 쓰지 않는다
  const pickRows = picks.filter((x) => !inBrief.has(x.id)), picked = new Set([...inBrief, ...picks.map((x) => x.id)]), rest = list.filter((x) => !picked.has(x.id));
  body.innerHTML = (picks.length || brief.length ? `<section class="nw-pick"><div class="nw-pick-h"><b>주요 기사</b><span class="n">${picked.size}건</span></div>${brief.length ? `<ul class="nw-brief">${brief.map((l) => nwBriefLine(l, true)).join('')}</ul>` : ''}${pickRows.length ? `<ul class="nw-list">${pickRows.map((x) => nwRow(x, true)).join('')}</ul>` : ''}</section>` : '') + nwDays(rest, nwLim(JSON.stringify([nwS.cat, nwS.period, q])));
}
// 전체 목록은 30건씩: 분류, 기간, 검색이 바뀌면 처음 30건부터(nwDraw가 부름). 더 보기는 [data-nw-dmore]
const NW_STEP = 30;
const nwLim = (key) => { if (nwS.dKey !== key) { nwS.dKey = key; nwS.dN = NW_STEP; } return nwS.dN; };
const nwMoreBar = (left, attr) => (left > 0 ? `<div class="more-wrap"><button type="button" class="btn sm" ${attr}>${left > NW_STEP ? `${NW_STEP}건 더 보기` : `나머지 ${left.toLocaleString('ko-KR')}건 보기`}</button>${left > NW_STEP ? `<span class="more-rest">남은 ${left.toLocaleString('ko-KR')}건</span>` : ''}</div>` : '');
function nwDays(rest, lim = Infinity) { // 날짜별 묶음, 날짜 안에서는 점수순. lim건까지만 그리고 나머지는 더 보기(날짜 옆 건수는 그날 전체)
  let left = lim;
  const td = today(), by = (a, b) => (b.score || 0) - (a.score || 0) || String(b.published).localeCompare(String(a.published));
  return [...new Set(rest.map((x) => nwDay(x.published)))].sort().reverse().map((k) => {
    if (left <= 0) return '';
    const its = rest.filter((x) => nwDay(x.published) === k).sort(by), dd = parse(k), show = its.slice(0, left); left -= show.length;
    const lbl = k === td ? '오늘' : k === ymd(addDays(new Date(), -1)) ? '어제' : '';
    return `<div class="nw-grp"><b>${dd.getMonth() + 1}월 ${dd.getDate()}일 (${WD[dd.getDay()]})</b>${lbl ? `<span>${lbl}</span>` : ''}<span class="n">${its.length}건</span></div><ul class="nw-list">${show.map((x) => nwRow(x)).join('')}</ul>`;
  }).join('') + nwMoreBar(rest.length - lim, 'data-nw-dmore');
}

async function renderNews(host, lock) {
  if (lock) { nwS.lock = lock; nwS.cat = lock; } else if (nwS.lock) { nwS.lock = ''; nwS.cat = NW_CATS.some(([k]) => k === nwSaved().cat) ? nwSaved().cat : 'all'; } // 우주 뉴스에서 딜 뉴스로 오면 딜 뉴스에서 고른 분류로
  // 분류 탭(12/08 "분류 너무 안 보여"): 카드 밖 제목 바로 아래, 공통 큰 세그먼트(.deal-seg, 가치평가 위 탭과 같음). 건수는 이름 옆 배지
  host.innerHTML = `${lock ? '' : `<div class="deal-seg nw-tabs" role="tablist" aria-label="분류">${NW_CATS.map(([k, l, , tip]) => `<button type="button" role="tab" data-nw-cat="${k}" aria-selected="${nwS.cat === k}" class="${nwS.cat === k ? 'on' : ''}"${tip ? ` title="${tip}"` : ''}>${k === 'star' ? NW_STAR : ''}${l}<span class="n"></span></button>`).join('')}</div>`}<section class="card nw-card" id="nw-root">
      <div class="nw-filter">
        <div class="nw-search"><span class="nw-sic">${ico('search', 'sm')}</span><input class="input" id="nw-q" type="search" placeholder="기사, 매체, 회사 검색" value="${esc(nwS.q)}"></div>
        <select class="select" id="nw-period" aria-label="기간">${NW_PERIODS.map(([k, l]) => `<option value="${k}"${nwS.period === k ? ' selected' : ''}>${l}</option>`).join('')}</select>
        <select class="select" id="nw-lpper" aria-label="기간" style="display:none">${NW_LP_PER.map(([k, l]) => `<option value="${k}"${nwS.lpPer === k ? ' selected' : ''}>${l}</option>`).join('')}</select>
        <span class="nw-sum" id="nw-sum"></span>
        <button class="iconbtn" type="button" id="nw-ref" aria-label="새로고침">${ico('refresh', 'sm')}</button>
      </div>
      <div class="nw-body" id="nw-body"><div class="empty">불러오는 중…</div></div></section>`;
  host.querySelectorAll('[data-nw-cat]').forEach((b) => b.addEventListener('click', () => { nwS.cat = b.dataset.nwCat; nwSave(); nwDraw(); }));
  host.querySelector('.nw-tabs')?.addEventListener('scroll', nwTabsMore, { passive: true });
  let qt = 0; const qGo = () => { clearTimeout(qt); qt = setTimeout(nwDraw, 150); }; // 검색: 150ms 모아서, 한글 조합 중엔 compositionend 때
  $('#nw-q').addEventListener('input', (e) => { nwS.q = e.target.value; viewSet('nwQ', nwS.q); if (!e.isComposing) qGo(); });
  $('#nw-q').addEventListener('compositionend', qGo);
  $('#nw-period').addEventListener('change', (e) => { nwS.period = e.target.value; nwSave(); nwDraw(); });
  $('#nw-lpper').addEventListener('change', (e) => { nwS.lpPer = e.target.value; nwS.lpN = 30; viewSet('nwLpPer', nwS.lpPer); nwDraw(); });
  $('#nw-ref').addEventListener('click', async () => { $('#nw-body').innerHTML = '<div class="empty">불러오는 중…</div>'; try { await nwLoad(true); } catch (e) { toast(e.message); } nwDraw(); });
  $('#nw-body').addEventListener('click', (e) => {
    const b = e.target.closest('[data-nw-star]'); if (b) nwToggleMark(b.dataset.nwStar);
    const h = e.target.closest('[data-nwo-hide]'); if (h) nwoHide(h);
    const x = e.target.closest('#nwo-xlsx'); if (x && typeof xoRun === 'function') xoRun(x, nwoXlsx);
    const lk = e.target.closest('[data-nw-lpk]'); if (lk) { nwS.lpKind = lk.dataset.nwLpk; nwS.lpN = 30; viewSet('nwLpKind', nwS.lpKind); nwDraw(); }
    const more = (sel, k) => { if (!e.target.closest(sel)) return; const n0 = document.querySelectorAll('#nw-body .nw-list > *').length; nwS[k] += NW_STEP; nwDraw(); document.querySelectorAll('#nw-body .nw-list > *')[n0]?.querySelector('a, button')?.focus({ preventScroll: true }); }; // 다시 그린 뒤 새로 붙은 첫 줄로 포커스
    more('[data-nw-lpmore]', 'lpN'); more('[data-nw-dmore]', 'dN');
    const lc = e.target.closest('[data-nw-lp]'); if (lc && typeof delistFocus === 'function') delistFocus(lc.dataset.nwLp); // 이동은 링크(#deals/delist)가
  });
  $('#nw-body').addEventListener('change', (e) => { if (e.target.id === 'nw-lpon') { nwS.lpOn = e.target.checked; nwS.lpN = 30; viewSet('nwLpOn', nwS.lpOn); nwDraw(); } });
  $('#nw-body').addEventListener('toggle', (e) => { const id = e.target.dataset?.nwRel; if (!id) return; if (e.target.open) nwRelOpen.add(id); else nwRelOpen.delete(id); viewSet('nwRelOpen', nwRelOpen); }, true); // 관련 기사 펼침은 다시 그려도 유지
  nwoLoad().then(() => { if (document.getElementById('nw-body')) nwDraw(); }); // 당사 및 모회사 기사 탭 건수(서버, 기다리지 않음)
  await nwLoad();
  nwDraw();
}

// ---------- 대시보드 카드 맨 위 시사점 칸(딜 뉴스·다가오는 행사·락업 해제 공통) ----------
// 칸 머리표: Claude가 쓴 칸(딜 뉴스·행사)은 별+AI 요약, 규칙으로 만든 칸(락업 해제)은 체크+할 일 요약
const homeBrief = (lines, [ic, lbl] = ['spark', 'AI 요약']) => (lines.length ? `<ul class="nw-brief home-brief"><li class="brief-h">${ico(ic, `sm ${ic}`)}${lbl}</li>${lines.join('')}</ul>` : '');
const homeBriefLine = (subj, body, act, attr) => `<li><span class="lnk" ${attr}><span class="nb"><b class="nb-s">${esc(subj)}</b><span class="nb-b">${esc(body)}</span>${act ? `<span class="nb-a">${esc(act)}</span>` : ''}</span></span></li>`; // 뉴스 화면 주요 기사 요약과 같은 모양(회사 | 상황, 아래 할 일)
// 락업 해제 카드: 2주 안에 풀리는 3곳과 컨택 상태별 할 일 (카드 자체는 ipo.js, 여기서는 맨 위 칸만)
function ipoHomeBrief() {
  const d = typeof ipoState !== 'undefined' && ipoState.data; if (!d) return '';
  const lim = ymd(addDays(new Date(), 14));
  const list = d.items.filter((x) => x.next && x.next.d <= lim).sort((a, b) => a.next.d.localeCompare(b.next.d)).slice(0, 3);
  return homeBrief(list.map((x) => {
    const who = String(x.next['대상'] || ''), st = ipoSt(x.code), w = x.writer?.name ? `${x.writer.title || ''} ${x.writer.name}`.trim() : '';
    const tag = /최대주주/.test(who) ? ' (최대주주)' : /FI|벤처|조합|펀드|투자/.test(who) ? ' (FI)' : '';
    const act = { 미접촉: `${w ? `${w} ` : ''}컨택, 블록딜·구주 물량 확인`, 연락함: '후속 연락, 블록딜 물량 확인', 미팅: '미팅 후속, 물량 확인', 보류: '보류 중' }[st] || '';
    return homeBriefLine(x.name, `${ipoMd(x.next.d)} ${x.next['지분율'] || ''} 해제${tag}`, act, `data-ipo-go="${esc(x.code)}"`);
  }), ['check', '할 일 요약']);
}

// 대시보드: 맨 위 시사점 + 주요 기사 1~5위 + 우주·항공·방산 3개(위에 나온 기사 빼고)
async function newsHomeBlock() {
  try { await nwLoad(); } catch { return ''; }
  const d = nwS.data; if (!d) return '';
  const lines = nwBriefOf('all'), inBrief = new Set(lines.map(nwBriefItem).filter(Boolean).map((x) => x.id));
  const top = nwPicksOf('all').filter((x) => !inBrief.has(x.id)), shown = new Set([...inBrief, ...top.map((x) => x.id)]);
  const space = nwPicksOf('space').filter((x) => !shown.has(x.id)).slice(0, 3);
  if (!top.length && !space.length && !lines.length) return '';
  const li = (x) => `<li><a class="nw-hl" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer"><span class="ttl">${esc(x.title)}</span><span class="meta">${x.source ? `<span>${esc(x.source)}</span>` : ''}<span>${nwDay(x.published) === today() ? '' : '어제 '}${nwTime(x.published)}</span></span></a></li>`;
  return `<section class="card nw-home">
    <div class="card-head"><h2>딜 뉴스</h2><a class="btn sm act" href="#deals/news">전체 보기</a></div>
    <div class="card-body">${homeBrief(lines.map((l) => nwBriefLine(l)))}${top.length ? `<ul class="list">${top.map(li).join('')}</ul>` : ''}
      ${space.length ? `<div class="sec-label">우주·항공·방산</div><ul class="list">${space.map(li).join('')}</ul>` : ''}</div></section>`;
}

// ---------- 당사 및 모회사 기사(12/11) ----------
/* 웍스 서버 news-watch(works-api, 10분마다)가 메일로 보낸 기사 누적. works 'nw-list'(news_watch_seen, sent_at 있는 줄)에서 읽음.
   처음 잡은 시각(at) 최신순, 달별 묶음. 관련 없음(relevant=false)은 목록에서 빠지고, 탁지원에게만 맨 아래 접힌 칸으로 보임(12/24). 숨기기·되살리기(nw-hide)도 탁지원만.
   팀 파일함 엑셀(NWO_XL, 표 이름 '기사')은 탁지원이 이 탭을 열 때(10분에 한 번) 빠진 기사를 Graph 표 행 추가로 맨 위에 넣고 비고 '관련 없음'을 맞춤.
   알림 서버 앱에는 SharePoint 권한이 없어 서버가 직접 못 씀(works-api README 「당사 및 모회사 관련 기사 감시」) */
const NWO_XL = '00. 회사 공통자료/05. 언론 보도/당사 및 모회사 관련 기사.xlsx', NWO_TBL = '기사';
const nwo = { rows: null, admin: false, at: 0, p: null, xlAt: 0, xlUrl: '', xlId: '', err: '' };
const nwoKst = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : `${ymd(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const nwoSrc = (s) => String(s || '').replace(/\s*\(유료\)$/, '');
const nwoPaid = (s) => /\(유료\)$/.test(s || '');
const nwoFile = () => (typeof CFG !== 'undefined' && CFG.teamDrive ? `/drives/${CFG.teamDrive}/root:/${NWO_XL.split('/').map(encodeURIComponent).join('/')}:` : '');
function nwoLoad(force) {
  if (typeof worksApi !== 'function' || !WORKS_API) { nwo.err = '웍스 서버가 연결되지 않았습니다'; return Promise.resolve(); }
  if (!force && nwo.at && Date.now() - nwo.at < NW_TTL) return Promise.resolve();
  nwo.p ||= worksApi('nw-list').then((j) => {
    nwo.rows = Array.isArray(j?.rows) ? j.rows.filter((x) => x && x.title && /^https?:\/\//i.test(x.url || '')) : []; nwo.admin = !!j?.admin; nwo.at = Date.now(); nwo.err = '';
    const f = nwoFile(); if (f && !nwo.xlUrl) G.get(`${f}?$select=id,webUrl`).then((m) => { nwo.xlUrl = m?.webUrl || ''; nwo.xlId = m?.id || ''; if (nwS.cat === 'ours') nwDraw(); nwoXlSync(); }).catch(() => { /* 링크만 안 보임 */ });
    else nwoXlSync();
  }).catch((e) => { nwo.err = e.message || '불러오지 못했습니다'; }).finally(() => { nwo.p = null; });
  return nwo.p;
}
function nwoRow(x) {
  const off = x.relevant === false, pub = new Date(x.published), at = new Date(x.at);
  const pd = isNaN(pub) ? '' : `${pub.getMonth() + 1}/${pub.getDate()}${x.approx ? '' : ` ${nwTime(x.published)}`}`;
  const meta = `<span class="nw-src">${esc(nwoSrc(x.source))}${nwoPaid(x.source) ? '<span class="nw-paid" title="유료회원 전용">유료</span>' : ''}</span>${pd ? `<span class="nw-tm" title="기사 날짜">${pd}</span>` : ''}${isNaN(at) ? '' : `<span class="nw-tm">${at.getMonth() + 1}/${at.getDate()} ${nwTime(x.at)} 수집</span>`}${x.terms ? `<span title="검색어">${esc(x.terms)}</span>` : ''}${off ? '<span class="chip nw-cat">관련 없음</span>' : ''}`;
  const btn = nwo.admin ? `<button type="button" class="btn sm ghost" data-nwo-hide="${esc(x.url_key)}" data-off="${off ? 1 : 0}">${off ? '되살리기' : '숨기기'}</button>` : '';
  const snip = String(x.snippet || '').slice(0, 160);
  return `<li class="nw-row nwo-row${off ? ' off' : ''}"><div class="nw-main"><a class="nw-ttl" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a>
    <div class="nw-meta">${meta}</div>${snip ? `<div class="nw-why">${esc(snip)}${String(x.snippet || '').length > 160 ? '…' : ''}</div>` : ''}</div>${btn}</li>`;
}
function nwoDraw(body, q) {
  if (!nwo.rows) {
    body.innerHTML = `<div class="empty">${nwo.err ? esc(nwo.err) : '불러오는 중…'}</div>`;
    if (!nwo.err && !nwo.p) nwoLoad().then(() => { if (nwS.cat === 'ours') nwDraw(); });
    return;
  }
  const hit = nwo.rows.filter((x) => !q || [x.title, x.source, x.snippet, x.terms].join(' ').toLowerCase().includes(q));
  const list = hit.filter((x) => x.relevant !== false), offs = nwo.admin ? hit.filter((x) => x.relevant === false) : [];
  const open = !!body.querySelector('.nwo-offs')?.open; // 되살린 뒤 다시 그려도 펼친 상태 유지
  const fold = offs.length ? `<details class="nw-fold nwo-offs"${open ? ' open' : ''}><summary><b>관련 없음</b><span class="n">${offs.length}건</span></summary><ul class="nw-list">${offs.map(nwoRow).join('')}</ul></details>` : '';
  $('#nw-sum').innerHTML = `<span>${list.length}건</span>`;
  const bar = `<div class="nwo-bar"><button class="btn ghost" type="button" id="nwo-xlsx"${nwo.rows.length ? '' : ' disabled'}>${ico('file', 'sm')}엑셀 다운로드</button>${nwo.xlUrl ? `<a class="btn ghost" href="${esc(nwo.xlUrl)}" target="_blank" rel="noopener noreferrer">${ico('folder', 'sm')}팀 파일함 엑셀</a>` : ''}</div>`;
  if (!list.length) { body.innerHTML = bar + `<div class="empty">${q ? '검색 결과가 없습니다.' : '아직 모은 기사가 없습니다.'}</div>` + fold; return; }
  const mon = (x) => { const d = new Date(x.at); return isNaN(d) ? '' : `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
  body.innerHTML = bar + [...new Set(list.map(mon))].map((k) => {
    const its = list.filter((x) => mon(x) === k);
    return `<div class="nw-grp"><b>${k ? `${k.slice(0, 4)}년 ${Number(k.slice(5))}월` : '날짜 없음'}</b><span class="n">${its.length}건</span></div><ul class="nw-list">${its.map(nwoRow).join('')}</ul>`;
  }).join('') + fold;
}
async function nwoHide(b) {
  if (b.disabled) return;
  b.disabled = true;
  const key = b.dataset.nwoHide, hide = b.dataset.off !== '1';
  try {
    await worksApi('nw-hide', { key, hide });
    const x = (nwo.rows || []).find((r) => r.url_key === key); if (x) x.relevant = !hide;
    nwDraw(); nwo.xlAt = 0; nwoXlSync();
  } catch (e) { toast(e.message || '바꾸지 못했습니다'); b.disabled = false; }
}
const nwoText = (v) => { const s = String(v ?? ''); return /^[=+\-@']/.test(s) || /^\d{4}-\d{2}-\d{2}/.test(s) ? `'${s}` : s; }; // 엑셀이 수식·날짜로 바꾸지 않게
const nwoQ = (s) => String(s || '').replace(/"/g, '""');
const nwoXlRow = (x) => [nwoText(nwoKst(x.at)), nwoText(x.source), `=HYPERLINK("${nwoQ(x.url)}","${nwoQ(String(x.title).slice(0, 250))}")`, nwoText(x.approx ? nwDay(x.published) : nwoKst(x.published)), nwoText(x.snippet), nwoText(x.terms), x.relevant === false ? '관련 없음' : ''];
async function nwoXlSync() { // 탁지원 브라우저만, 10분에 한 번. 엑셀이 열려 있어도 표 행 추가·칸 고치기는 함께 편집으로 들어감
  // 엑셀 API는 경로 주소(root:/…:/workbook)로 부르면 'Could not obtain a WAC access token'(403)이 나서 항목 id로 부름(12/11 확인)
  const f = nwo.xlId ? `/drives/${CFG.teamDrive}/items/${nwo.xlId}` : '';
  if (!nwo.admin || !f || !nwo.rows || Date.now() - nwo.xlAt < 600000) return;
  nwo.xlAt = Date.now();
  try {
    const tb = ((await G.get(`${f}/workbook/tables?$select=id,name`))?.value || []).find((x) => x.name === NWO_TBL); if (!tb) return; // 한글 표 이름으로는 404라 id로
    const t = `${f}/workbook/tables/${encodeURIComponent(tb.id)}`;
    const [rg, body] = await Promise.all([G.get(`${t}/range?$select=address`), G.get(`${t}/dataBodyRange?$select=formulas`)]);
    const m = /^'?(.+?)'?!\$?([A-Z]+)\$?(\d+):/.exec(rg?.address || ''); if (!m) return;
    const urlOf = (row) => { const u = /HYPERLINK\("((?:[^"]|"")*)"/i.exec(String(row[2] || '')); return u ? u[1].replace(/""/g, '"') : ''; };
    const have = new Map(); (body?.formulas || []).forEach((row, i) => { const u = urlOf(row); if (u) have.set(u, { i, note: String(row[6] || '') }); });
    const ws = `${f}/workbook/worksheets/${encodeURIComponent(m[1])}`, col = String.fromCharCode(m[2].charCodeAt(0) + 6), first = Number(m[3]) + 1;
    for (const x of nwo.rows) { // 비고: 숨긴 기사는 '관련 없음', 되살리면 비움(다른 메모는 그대로)
      const h = have.get(x.url); if (!h) continue;
      const want = x.relevant === false ? '관련 없음' : h.note === '관련 없음' ? '' : h.note;
      if (want !== h.note) await G.patch(`${ws}/range(address='${col}${first + h.i}')`, { values: [[want]] });
    }
    const add = nwo.rows.filter((x) => !have.has(x.url)); // 서버가 이미 최신순 → 한 번에 맨 위로
    if (add.length) await G.post(`${t}/rows/add`, { index: 0, values: add.map(nwoXlRow) });
  } catch (e) { nwo.xlAt = Date.now() - 540000; console.warn('당사 기사 엑셀 반영 실패', e); } // 1분 뒤 다시
}
async function nwoXlsx() {
  if (typeof xoSave !== 'function') throw new Error('엑셀 도구를 불러오지 못했습니다');
  const rows = (nwo.rows || []).map((x) => [nwoKst(x.at), x.source || '', { text: x.title, url: x.url }, x.approx ? nwDay(x.published) : nwoKst(x.published), x.snippet || '', x.terms || '', x.relevant === false ? '관련 없음' : '']);
  await xoSave('당사 및 모회사 관련 기사', [{ name: '기사', cols: [{ h: '잡은 날짜', w: 18 }, { h: '매체', w: 14 }, { h: '제목', w: 60, t: 'u' }, { h: '기사 날짜', w: 18 }, { h: '첫 문단', w: 70 }, { h: '검색어', w: 30 }, { h: '비고', w: 12 }], rows }]);
}
