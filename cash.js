/* 자금(2026-11-20 사용자 요청, #cash): 계좌·수입·지출·자금계획. 장부(전표·결산·신고)는 회계법인이 아마란스10에서 하고,
   이 화면은 관리용 참고 값이다(01. 법인 설립\기장·ERP 노트 4절).
   자료: 내 OneDrive SPACE WORKS/data/cash/{accounts,tx,plan}.json. 2026-12-10 사용자 "대표님들한테도 보이게"로 대표님 두 분은 보기 전용:
   cash 폴더를 두 분께 읽기 공유(graph.js CFG.shared.folders), 고치는 버튼은 숨기고(cash.css .cs-ro) 저장도 막음(csRO). 같이 고치려면 writable 등록과 csRO를 풀 것.
   공개 저장소라 금액·계좌 자료는 코드에 두지 않는다. 계좌번호는 끝 4자리만 받는다.
   accounts.json { items[{ id, name, bank, kind, last4, bal, balAt, balSrc: '수기'|'거래내역', tb?{ bal, date }(올린 거래내역의 마지막 잔액), rate, due, memo }] }
   tx.json { cats[{ name, type: '지출'|'수입'|'제외', pay?(합계만 저장) }], items[{ id, k(중복 확인 열쇠), imp, src: 'bank'|'card', acct, card, date, time, desc, desc2, in, out, bal, cat, sug, memo }
             급여 합계 줄은 { id: 'pay:…', pay: true, desc: '급여 YYYY-MM', in, out, ks[] }],
             imports[{ id, at, file, src, acct, card, n }], maps{ <머리글 서명>: 열 고른 값 } }
   plan.json { items[{ id, name, type: '지출'|'수입', cat, amt, freq, start: 'YYYY-MM', end, memo }], wc[{ id, name, type: '받을 돈'|'줄 돈'|'출자 약정'|'보증금', amt, due, memo }],
             alloc[{ id, name, grp?(같은 값끼리 표에서 한 줄), amt, use, due(날짜 또는 '수시' 같은 글), rate(글), pre(첫해 세전 이자), memo }],
             save[{ id, name, now(지금 글), alt(대안 글), yr(1년에 아끼는 돈), how(할 일), st: CS_SAVE_ST 중 하나, memo }] }
   invoices.json은 cashinv.js, xfer.json(이체 요청, 2026-12-16)은 cashxfer_engine.js, equip.json(비품, 2026-12-20)은 cashequip.js, 법인카드(2026-12-25, 12/27부터 팀 파일함)는 cashcard.js 머리 주석 */
const CS_USERS = ['jw.tak@universeinvest.co.kr', 'jw.tak@spaceinve.com', 'sunyeul.yu@universeinvest.co.kr', 'sunyeul.yu@spaceinve.com', 'chungjun.bae@universeinvest.co.kr', 'chungjun.bae@spaceinve.com'];
const csRO = () => !G.isOwner; // 대표님 두 분은 보기 전용(자료 주인 탁지원만 고침)
const CS_EDIT = '[data-acc-add],[data-acc],[data-up],[data-cats],[data-imps],[data-sug-ok],[data-paydel],[data-cedit],[data-padd],[data-pedit],[data-pid],[data-aadd],[data-aedit],[data-sadd],[data-sedit],[data-wadd],[data-wedit],[data-wid],[data-ci-scan],[data-iedit],[data-ipair],[data-iunpair],[data-ipid],[data-noev],[data-noev-undo],[data-xdraft],[data-xmail],[data-xadd],[data-xedit],[data-xoff],[data-eadd],[data-eedit],[data-kadd],[data-kedit]';
const csAllowed = () => CS_USERS.includes((G.account?.username || '').toLowerCase());
const CS_DIR = 'data/cash/';
const CS_KINDS = ['보통예금', 'CMA', '정기예금', '적금', 'MMF', '기타'];
const CS_BANKS = ['신한은행', 'KB국민은행', '우리은행', '하나은행', 'IBK기업은행', 'NH농협은행', 'KDB산업은행', '한국투자증권', '미래에셋증권', 'NH투자증권', '삼성증권', 'KB증권', '키움증권', '신한투자증권'];
// 시작 분류. 모회사 계정체계를 받으면 '분류 관리'에서 바꾼다. 제외 = 계좌끼리 옮긴 돈·자본금·카드대금처럼 수입·지출 합계에 넣지 않는 것
const CS_CATS0 = [
  { name: '급여', type: '지출', pay: true },
  ...['임차료', '관리비', '4대보험', '복리후생비', '접대비', '여비교통비', '통신비', '소모품비', '도서인쇄비', '지급수수료', '세금과공과', '차량유지비', '교육훈련비', '기타 지출'].map((name) => ({ name, type: '지출' })),
  ...['관리보수', '이자수익', '기타 수입'].map((name) => ({ name, type: '수입' })),
  ...['자본금', '계좌 이체', '카드대금'].map((name) => ({ name, type: '제외' })),
];
const CS_FREQ = ['매월', '분기', '반기', '매년', '한 번'];
const CS_TABS = [['plan', '자금계획', 'chart'], ['accounts', '계좌', 'wallet'], ['tx', '수입·지출', 'file'], ['card', '법인카드', 'card'], ['inv', '세금계산서', 'inbox'], ['xfer', '이체 요청', 'send'], ['equip', '비품', 'pkg']]; // 세금계산서(cashinv.js, 2026-12-11), 이체 요청(cashxfer.js, 2026-12-16), 비품(cashequip.js, 2026-12-20), 법인카드(cashcard.js, 2026-12-25)
/* 탭 묶음(2027-01-01): 일곱 탭을 다섯으로 묶고, 둘이 든 묶음은 옆 작은 단추로 고름. 탭 이름과 주소(#cash/<탭>)는 그대로 */
const CS_GRP = [['plan', '자금계획', ['plan']], ['acc', '계좌·거래', ['accounts', 'tx']], ['bill', '청구·이체', ['inv', 'xfer']], ['card', '법인카드', ['card']], ['equip', '비품', ['equip']]];
const csNew = { acc: () => ({ items: [] }), tx: () => ({ cats: CS_CATS0.map((c) => ({ ...c })), items: [], imports: [], maps: {} }), plan: () => ({ items: [], wc: [], alloc: [], save: [] }), inv: () => ({ items: [], del: [], last: {} }), xf: () => ({ mail: { to: [], cc: [] }, acct: {}, mons: {} }), eq: () => ({ items: [] }), cd: () => ({ items: [], accts: [], cards: ['공용', '탁지원', '유선열'], lim: {}, at: '' }) };
const CS_FILE = { acc: 'accounts', tx: 'tx', plan: 'plan', inv: 'invoices', xf: 'xfer', eq: 'equip' };
const CS_CARD = '팀/_웍스/법인카드/법인카드.json'; // 유선열 대표도 본인 카드를 적음(12/27)
const csRel = (k) => (k === 'cd' ? CS_CARD : `${CS_DIR}${CS_FILE[k]}.json`);
const CS = {
  f: { acc: { d: null, v: null }, tx: { d: null, v: null }, plan: { d: null, v: null }, inv: { d: null, v: null }, xf: { d: null, v: null }, eq: { d: null, v: null }, cd: { d: null, v: null } },
  loaded: false, loading: null, err: '', busy: 0, q: Promise.resolve(),
  mon: viewGet('cash.mon', ''), cat: viewGet('cash.cat', ''), src: viewGet('cash.src', ''), q2: viewGet('cash.q', ''), sum: viewGet('cash.sum', 'mon'), pva: viewGet('cash.pva', ''), pg: viewGet('cash.pg', 'mon'), lim: 300,
};
const csOn = () => route() === 'cash' || route().startsWith('cash/');
const csTab = () => { const t = route().split('/')[1]; return CS_TABS.some(([k]) => k === t) ? t : viewGet('cash.tab', 'plan'); };

// ---------- 숫자·날짜 ----------
const csWon = (n) => (Math.round(Number(n) || 0)).toLocaleString('ko-KR');
const csAmt = (n) => (n ? csWon(n) : '');
const csNum = (v) => {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v) : 0;
  let s = String(v ?? '').trim(); if (!s || s === '-') return 0;
  const neg = /^\(.*\)$/.test(s) || /^-/.test(s) || /-$/.test(s);
  s = s.replace(/[^\d.]/g, '');
  const n = parseFloat(s); return Number.isFinite(n) ? Math.round(neg ? -n : n) : 0;
};
const csYm = (d) => d.slice(0, 7);
const csYmAdd = (ym, n) => { const [y, m] = ym.split('-').map(Number), d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const csYmDiff = (a, b) => { const [y1, m1] = a.split('-').map(Number), [y2, m2] = b.split('-').map(Number); return (y2 - y1) * 12 + (m2 - m1); };
const csYmTxt = (ym) => `${ym.slice(2, 4)}.${ym.slice(5, 7)}`;
const csThisYm = () => today().slice(0, 7);
// 엑셀 날짜: 일련번호(1900 기준), 20261126, '2026.11.26', '2026-11-26 14:03', '26/11/26'
function csDate(v) {
  if (v instanceof Date && !isNaN(v)) return { d: ymd(v), t: `${pad(v.getHours())}:${pad(v.getMinutes())}:${pad(v.getSeconds())}` };
  if (typeof v === 'number') {
    if (v > 19000101 && v < 21001231) { const s = String(Math.floor(v)); return { d: `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`, t: '' }; }
    if (v > 20000 && v < 80000) {
      const ms = Math.round((v - 25569) * 86400000), d = new Date(ms);
      const t = v % 1 ? `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}` : '';
      return { d: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`, t };
    }
    return null;
  }
  const s = String(v ?? '').trim(); if (!s) return null;
  let m = /^(\d{4}|\d{2})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/.exec(s) || /^(\d{4})(\d{2})(\d{2})(?!\d)/.exec(s);
  if (!m) return null;
  const y = m[1].length === 2 ? 2000 + Number(m[1]) : Number(m[1]), mo = Number(m[2]), da = Number(m[3]);
  if (mo < 1 || mo > 12 || da < 1 || da > 31 || y < 2000 || y > 2100) return null;
  const tm = /(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(s.slice(m[0].length));
  return { d: `${y}-${pad(mo)}-${pad(da)}`, t: tm ? `${pad(tm[1])}:${tm[2]}:${pad(tm[3] || 0)}` : '' };
}
function csTime(v) {
  if (typeof v === 'number') {
    if (v >= 0 && v < 1) { const s = Math.round(v * 86400); return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`; }
    if (v >= 0 && v < 240000) { const s = String(Math.floor(v)).padStart(6, '0'); return `${s.slice(0, 2)}:${s.slice(2, 4)}:${s.slice(4, 6)}`; }
    return '';
  }
  const m = /(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(String(v ?? '')); return m ? `${pad(m[1])}:${m[2]}:${pad(m[3] || 0)}` : '';
}
// 같은 거래를 알아보는 열쇠(FNV-1a 두 갈래)
function csHash(s) {
  let a = 0x811c9dc5, b = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619) >>> 0; b = Math.imul(b ^ c, 2246822519) >>> 0; }
  return a.toString(36) + b.toString(36);
}
const csNorm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

/* 급여(2026-11-20 사용자 "추천대로"): 보수 정보는 OneDrive에 두지 않는 규칙이라, 합계만 저장(pay) 분류 거래는 개별 줄 없이
   계좌와 달별 '급여 YYYY-MM' 합계 한 줄로만 저장한다. 받는 사람, 적요, 건별 금액, 시각은 남기지 않고,
   같은 계좌 같은 달 다른 거래의 잔액도 지운다(앞뒤 잔액 차이로 건별 금액이 보이지 않게). 계좌 잔고는 accounts.json tb로 따로 둔다.
   다시 올려도 두 번 더하지 않도록 거래 열쇠를 한 번 더 해시한 32비트 값(ks)만 남긴다. 값이 짧아 이름, 금액을 넣어 맞혀 보는 식으로는 되살릴 수 없다.
   4대보험, 원천세처럼 회사 단위로 나가는 돈은 대상이 아니다 */
const CS_PAY_RE = /급여|급료|상여|성과급|퇴직금|퇴직급여|월급|임금|인센티브/;
const csH32 = (s) => { let a = 0x811c9dc5; for (let i = 0; i < s.length; i++) a = Math.imul(a ^ s.charCodeAt(i), 16777619) >>> 0; return a.toString(16).padStart(8, '0'); };
const csShort = (k) => csH32(`pay|${k}`);
const csIsPay = (cat) => !!cat && !!CS.f.tx.d.cats.find((c) => c.name === cat)?.pay;
const csPayCat = () => CS.f.tx.d.cats.find((c) => c.pay)?.name || '';
const csMonEnd = (ym) => { const [y, m] = ym.split('-').map(Number); return `${ym}-${pad(new Date(y, m, 0).getDate())}`; };
const csPayId = (src, who, cat, ym) => `pay:${src}:${who}:${cat}:${ym}`;
// 이미 있는 거래인지: 보통 거래는 열쇠, 급여 합계에 들어간 거래는 짧은 해시로
function csSeen(d) { const full = new Set(), short = new Set(); for (const x of d.items) { full.add(x.k); for (const h of x.ks || []) short.add(h); } return (k) => full.has(k) || short.has(csShort(k)); }
// 거래 x를 그 달 급여 합계에 넣고, 저장돼 있던 원래 줄은 지운다. 이미 넣은 거래면 금액은 그대로. 다시 적용해도 같은 결과
function csPayAdd(d, x, cat) {
  const ym = csYm(x.date), acct = x.src === 'bank' ? x.acct || '' : '', card = x.src === 'card' ? x.card || '' : '', id = csPayId(x.src, acct || card, cat, ym);
  let g = d.items.find((y) => y.id === id);
  if (!g) { g = { id, k: id, pay: true, src: x.src, acct, card, date: csMonEnd(ym), time: '', desc: `${cat} ${ym}`, desc2: '', in: 0, out: 0, bal: null, seq: 0, cat, sug: false, memo: '', ks: [] }; d.items.push(g); }
  const h = csShort(x.k);
  if (!g.ks.includes(h)) { g.ks.push(h); g.in += x.in || 0; g.out += x.out || 0; }
  d.items = d.items.filter((y) => y === g || y.id !== x.id);
}
function csPayStrip(d) {
  const pm = new Set(d.items.filter((g) => g.pay).map((g) => `${g.src}|${g.acct || ''}|${csYm(g.date)}`));
  for (const y of d.items) if (!y.pay && y.bal != null && pm.has(`${y.src}|${y.acct || ''}|${csYm(y.date)}`)) y.bal = null;
}

// ---------- 저장 ----------
async function csRead(k) {
  const r = await STORE.readText(csRel(k));
  let d = null; try { d = r.text ? JSON.parse(r.text) : null; } catch { d = null; }
  const base = csNew[k]();
  const out = d && typeof d === 'object' ? { ...base, ...d } : base;
  if (k === 'tx' && !out.cats.some((c) => 'pay' in c)) { const c = out.cats.find((y) => y.name === '급여'); if (c) c.pay = true; }
  return { d: out, v: r.version };
}
function csLoad() {
  return (CS.loading ||= Promise.all(['acc', 'tx', 'plan', 'inv', 'xf', 'eq', 'cd'].map(async (k) => { CS.f[k] = await csRead(k); }))
    .then(() => { CS.loaded = true; CS.err = ''; })
    .catch((e) => { CS.err = e.message; })
    .finally(() => { CS.loading = null; }));
}
// 화면에 먼저 적용하고 저장은 줄을 세운다. 다른 기기가 먼저 고쳤으면(409) 새로 읽어 fn을 다시 적용. fn은 다시 적용해도 같은 결과여야 한다
function csAct(k, fn, redraw = true) {
  if (csRO() && !(k === 'cd' && ckOn() && ckAllowed())) { toast('보기 전용입니다'); return; }
  fn(CS.f[k].d); CS.busy++;
  if (redraw) csDraw();
  CS.q = CS.q.then(async () => {
    try {
      for (let i = 0; ; i++) {
        try { CS.f[k].v = await STORE.writeText(csRel(k), JSON.stringify(CS.f[k].d), CS.f[k].v, 'application/json; charset=utf-8'); return; }
        catch (e) {
          if (e.status !== 409 || i >= 3) throw e;
          CS.f[k] = await csRead(k); fn(CS.f[k].d);
        }
      }
    } catch (e) {
      toast(e.message || '저장하지 못했습니다');
      try { CS.f[k] = await csRead(k); } catch { /* 다음에 다시 읽는다 */ }
      if ((csOn() || ckOn()) && !csTyping()) csDraw();
    } finally { CS.busy--; }
  });
}
const csTyping = () => !!document.activeElement?.closest('#cs-root') && document.activeElement.matches('input,textarea');

// ---------- 공통 계산 ----------
const csAccs = () => CS.f.acc.d.items;
const csTotal = () => csAccs().reduce((a, x) => a + (Number(x.bal) || 0), 0);
const csCap = () => (CS.f.plan.d?.alloc || []).reduce((s, a) => s + (Number(a.amt) || 0), 0); // 자본금 기준 = 운용 배분 합계
const csStart = () => csTotal() || csCap(); // 계좌 등록 전에는 운용 배분 합계에서 출발(2026-12-06 사용자 "자본금 10억에서 얼마씩 빠지는지")
const CS_WC_LBL = { '받을 돈': '미수금', '줄 돈': '미지급금', '출자 약정': '출자 약정', '보증금': '보증금' }; // 저장 값은 그대로, 화면 이름만. 출자 약정(GP 출자금)은 미지급금과 나눔(2026-12-06), 현금흐름에서는 유출. 보증금(돌려받는 자산)도 같은 식(2026-12-06)
const csCats = () => CS.f.tx.d.cats;
const csCatType = (name) => csCats().find((c) => c.name === name)?.type || '';
// 수입·지출 합계: '제외' 분류는 빼고, 미분류는 금액 방향대로 넣는다
function csSums(items) {
  let inn = 0, out = 0, un = 0;
  for (const x of items) { if (csCatType(x.cat) === '제외') continue; inn += x.in || 0; out += x.out || 0; if (!x.cat) un++; }
  return { inn, out, un };
}
const csMonths = () => [...new Set([...CS.f.tx.d.items.map((x) => csYm(x.date)), csThisYm()])].sort().reverse();
function csLastBal(acct) { // 그 계좌의 거래내역 중 가장 늦은 잔액(올릴 때 계좌에 적어 둔 tb, 없으면 남은 거래 잔액)
  const tb = csAccs().find((a) => a.id === acct)?.tb; if (tb) return tb;
  let best = null;
  for (const x of CS.f.tx.d.items) if (x.acct === acct && x.bal != null && x.src === 'bank') { const key = `${x.date} ${x.time || ''} ${String(x.seq ?? 0).padStart(6, '0')}`; if (!best || key > best.key) best = { key, bal: x.bal, date: x.date }; }
  return best;
}

// ---------- 화면 ----------
// 위 탭: 묶음 다섯, 둘이 든 묶음은 오른쪽에 그 안의 탭. 묶음을 누르면 그 묶음에서 마지막에 본 탭으로(renderCash가 부름)
function csTabsHTML(t) {
  const g = CS_GRP.find(([, , ks]) => ks.includes(t)) || CS_GRP[0], nm = (k) => CS_TABS.find(([x]) => x === k)[1];
  if (g[2].length > 1) viewSet(`cash.g.${g[0]}`, t);
  const to = ([k, , ks]) => { const v = viewGet(`cash.g.${k}`, ks[0]); return ks.includes(v) ? v : ks[0]; };
  return `<div class="sub-row"><div class="deal-sub cs-tabs" role="tablist">${CS_GRP.map((x) => `<button type="button" role="tab" data-cst="${x === g ? t : to(x)}" aria-selected="${x === g}" class="${x === g ? 'on' : ''}">${x[1]}</button>`).join('')}</div>${g[2].length > 1 ? `<div class="seg" role="group" aria-label="${g[1]}">${g[2].map((k) => `<button type="button" data-cst="${k}" aria-pressed="${k === t}" class="${k === t ? 'on' : ''}">${nm(k)}</button>`).join('')}</div>` : ''}</div>`;
}
function renderCash(host) {
  if (!csAllowed()) { location.hash = '#home'; return; }
  const t = csTab(); viewSet('cash.tab', t);
  host.innerHTML = `<div id="cs-root"${csRO() ? ' class="cs-ro"' : ''}><div class="page-head"><h1>자금</h1><div class="tools">${infoBtn('cash')}</div></div>
    ${csTabsHTML(t)}
    <div id="cs-body"><section class="card"><div class="empty">불러오는 중…</div></section></div></div>`;
  segFit(host.querySelector('.cs-tabs'));
  if (CS.loaded) csDraw();
  if (!CS.busy) csLoad().then(() => { if (csOn() && !csTyping()) csDraw(); if (csOn() && typeof ciAuto === 'function') ciAuto(); if (csOn() && csTab() === 'xfer' && typeof xfSync === 'function') xfSync(); }); // 세금계산서 메일은 메뉴를 열 때 받음(탁지원만)
}
function csDraw() {
  if (ckOn()) { ckDraw(); return; } // 개인업무 › 법인카드(cashcard.js)
  const b = $('#cs-body'); if (!b) return;
  if (!CS.loaded) { b.innerHTML = `<section class="card"><div class="empty">${esc(CS.err || '불러오는 중…')}</div></section>`; return; }
  const t = csTab(), y = $('.scroll')?.scrollTop;
  b.innerHTML = t === 'tx' ? csTxHTML() : t === 'plan' ? csPlanHTML() : t === 'inv' ? csInvHTML() : t === 'xfer' ? csXferHTML() : t === 'equip' ? csEquipHTML() : t === 'card' ? csCardHTML() : csAccHTML();
  if (y != null) $('.scroll').scrollTop = y;
}
// 타일 색은 살펴볼 것(amber)과 넘긴 것(red)에만, 나머지는 흰 면(2027-01-01)
const csTile = (h, v, cls = '', s2 = '') => `<div class="tile ${['red', 'amber'].includes(cls) ? cls : 'plain'}"><div class="top"><span class="h">${esc(h)}</span></div><div><div class="v">${v}</div>${s2 ? `<div class="s2">${s2}</div>` : ''}</div></div>`;
const csV = (n, unit = '원') => `${csWon(n)}<small>${unit}</small>`;
const csTd = (h, v, cls = '') => `<td data-h="${esc(h)}"${cls ? ` class="${cls}"` : ''}>${v}</td>`;

/* 1. 계좌 */
function csAccHTML() {
  const xs = csAccs(), tot = csTotal();
  const byKind = CS_KINDS.map((k) => [k, xs.filter((x) => x.kind === k)]).filter(([, a]) => a.length);
  const td = today();
  const rows = xs.map((x) => {
    const dd = x.due ? diffDays(x.due, td) : null;
    return `<tr class="row" data-acc="${esc(x.id)}">
      ${csTd('계좌', `<div class="name">${esc(x.name || '이름 없음')}</div>${x.last4 ? `<div class="cs-sub">끝자리 ${esc(x.last4)}</div>` : ''}`)}
      ${csTd('금융기관', esc(x.bank || ''))}${csTd('종류', esc(x.kind || ''))}
      ${csTd('잔고', `<b class="cs-n">${csWon(x.bal)}</b>`)}
      ${csTd('금리', x.rate !== '' && x.rate != null ? `<span class="cs-n">${esc(x.rate)}%</span>` : '')}
      ${csTd('만기', x.due ? `<span class="cs-n ${dd != null && dd >= 0 && dd <= 30 ? 'cs-warn' : ''}">${yymd(x.due)}</span>` : '')}
      ${csTd('잔고 기준일', x.balAt ? `<span class="cs-n">${yymd(x.balAt)}</span> <span class="cs-sub">${esc(x.balSrc || '')}</span>` : '')}
      ${csTd('메모', `<span class="cs-memo-t">${esc(x.memo || '')}</span>`)}</tr>`;
  }).join('');
  // 계좌가 하나면 아래 표와 같은 값이라 타일을 두지 않고, 종류가 하나면 합계만
  return `${xs.length > 1 ? `<div class="tiles cs-tiles">${csTile('합계', csV(tot), '', `${xs.length}개`)}${byKind.length > 1 ? byKind.map(([k, a]) => csTile(k, csV(a.reduce((s, x) => s + (Number(x.bal) || 0), 0)), '', `${a.length}개`)).join('') : ''}</div>` : ''}
    <section class="card"><div class="card-head"><h2>계좌<span class="n">${xs.length}</span></h2><div class="act"><button type="button" class="btn primary sm" data-acc-add>${ico('plus', 'sm')}계좌 추가</button></div></div>
    ${xs.length ? `<table class="tbl cs-tbl cs-acc"><thead><tr><th>계좌</th><th>금융기관</th><th>종류</th><th>잔고</th><th>금리</th><th>만기</th><th>잔고 기준일</th><th>메모</th></tr></thead><tbody>${rows}</tbody></table>` : '<div class="empty">등록한 계좌 없음</div>'}</section>`;
}
function csAccEdit(id) {
  const x = csAccs().find((a) => a.id === id) || { id: '', name: '', bank: '', kind: '보통예금', last4: '', bal: '', balAt: today(), rate: '', due: '', memo: '' };
  const lb = x.id ? csLastBal(x.id) : null;
  openSheet(`<h3>${x.id ? '계좌 수정' : '계좌 추가'}</h3><form class="cs-form" id="cs-accf">
    <div class="field"><label>이름</label><input class="input" name="name" value="${esc(x.name)}" maxlength="40" required autocomplete="off"></div>
    <div class="cs-pair"><div class="field"><label>금융기관</label><input class="input" name="bank" value="${esc(x.bank)}" list="cs-banks" maxlength="30" autocomplete="off"><datalist id="cs-banks">${CS_BANKS.map((b) => `<option value="${esc(b)}">`).join('')}</datalist></div>
      <div class="field"><label>종류</label><select class="select" name="kind">${CS_KINDS.map((k) => `<option ${k === x.kind ? 'selected' : ''}>${k}</option>`).join('')}</select></div></div>
    <div class="cs-pair"><div class="field"><label>계좌번호 끝 4자리</label><input class="input" name="last4" value="${esc(x.last4)}" inputmode="numeric" maxlength="4" pattern="\\d{4}" autocomplete="off"></div>
      <div class="field"><label>금리 %</label><input class="input" name="rate" value="${esc(x.rate ?? '')}" inputmode="decimal" autocomplete="off"></div></div>
    <div class="cs-pair"><div class="field"><label>잔고</label><input class="input cs-money" name="bal" value="${x.bal === '' ? '' : csWon(x.bal)}" inputmode="numeric" autocomplete="off"></div>
      <div class="field"><label>잔고 기준일</label><input class="input" type="date" name="balAt" value="${esc(x.balAt || '')}"></div></div>
    ${lb ? `<div class="cs-lb">거래내역 잔액 <b class="cs-n">${csWon(lb.bal)}</b> <span class="cs-sub">${yymd(lb.date)}</span><button type="button" class="btn sm" data-lb>적용</button></div>` : ''}
    <div class="cs-pair"><div class="field"><label>만기</label><input class="input" type="date" name="due" value="${esc(x.due || '')}"></div>
      <div class="field"><label>운용 배분 항목</label><select class="select" name="al"><option value="">없음</option>${(CS.f.plan.d.alloc || []).map((a) => `<option value="${esc(a.id)}" ${a.id === x.al ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></div></div>
    <div class="field"><label>메모</label><input class="input" name="memo" value="${esc(x.memo || '')}" maxlength="200" autocomplete="off"></div>
    <div class="cs-foot">${x.id ? '<button type="button" class="btn ghost cs-del" data-del>삭제</button>' : ''}<button type="button" class="btn" data-close>취소</button><button type="submit" class="btn primary">저장</button></div></form>`, (el, close) => {
    const f = el.querySelector('form');
    let src = x.balSrc || '수기';
    const mark = csSheetGuard(el, close);
    csMoneyInputs(f);
    f.last4.addEventListener('input', () => { f.last4.value = f.last4.value.replace(/\D/g, '').slice(0, 4); });
    f.querySelector('[data-close]').onclick = () => close();
    f.querySelector('[data-lb]')?.addEventListener('click', () => { f.bal.value = csWon(lb.bal); f.balAt.value = lb.date; src = '거래내역'; mark(); });
    f.bal.addEventListener('input', () => { src = '수기'; });
    f.querySelector('[data-del]')?.addEventListener('click', () => {
      if (!confirm(`${x.name} 계좌를 지울까요? 올린 거래내역은 남습니다.`)) return;
      close(); csAct('acc', (d) => { d.items = d.items.filter((a) => a.id !== x.id); });
    });
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(f));
      if (v.last4 && !/^\d{4}$/.test(v.last4)) { toast('계좌번호는 끝 4자리만'); return; }
      const rec = { id: x.id || uid(), name: v.name.trim(), bank: v.bank.trim(), kind: v.kind, last4: v.last4, bal: csNum(v.bal), balAt: fixYmd(v.balAt) || today(), balSrc: src, rate: v.rate.trim() === '' ? '' : Number(v.rate.replace(/[^\d.]/g, '')) || 0, due: fixYmd(v.due) || '', memo: v.memo.trim(), ...(v.al ? { al: v.al } : {}) };
      close();
      csAct('acc', (d) => { const i = d.items.findIndex((a) => a.id === rec.id); if (i >= 0) d.items[i] = rec; else d.items.push(rec); });
    });
  });
}
// 고친 내용이 있는 창을 Esc나 바깥 클릭으로 닫으려 하면 확인한다. 돌려주는 함수는 입력 말고 바뀐 것(추가·삭제 단추)을 알릴 때
function csSheetGuard(el, close) {
  let dirty = false, downOut = false;
  const wrap = el.parentElement, mark = () => { dirty = true; };
  el.addEventListener('input', mark); el.addEventListener('change', mark);
  const ask = () => !dirty || confirm('고친 내용이 저장되지 않습니다. 닫을까요?');
  const onKey = (e) => {
    if (!wrap.isConnected) { window.removeEventListener('keydown', onKey, true); return; }
    if (e.key !== 'Escape' || !dirty || wrap.nextElementSibling?.classList.contains('sheet-wrap')) return; // 위에 다른 창이 있으면 그 창 몫
    e.stopPropagation(); e.preventDefault();
    if (ask()) close();
  };
  window.addEventListener('keydown', onKey, true);
  wrap.addEventListener('mousedown', (e) => { downOut = e.target === wrap; }, true);
  wrap.addEventListener('click', (e) => {
    if (e.target !== wrap || !dirty) return;
    e.stopPropagation();
    if (downOut && ask()) close();
  }, true);
  return mark;
}
function csMoneyInputs(f) {
  f.querySelectorAll('.cs-money').forEach((i) => {
    i.addEventListener('blur', () => { if (i.value.trim()) i.value = csWon(csNum(i.value)); });
    i.addEventListener('focus', () => { if (i.value) i.value = String(csNum(i.value)); });
  });
}

/* 2. 수입·지출 */
function csTxView() {
  const all = CS.f.tx.d.items, mons = csMonths();
  if (CS.mon && CS.mon !== 'all' && !mons.includes(CS.mon)) CS.mon = '';
  const mon = CS.mon || mons.find((m) => all.some((x) => csYm(x.date) === m)) || csThisYm();
  const inMon = mon === 'all' ? all : all.filter((x) => csYm(x.date) === mon);
  const q = CS.q2.trim().toLowerCase();
  const list = inMon.filter((x) => (!CS.src || x.src === CS.src) && (!CS.cat || (CS.cat === '_none' ? !x.cat : x.cat === CS.cat))
    && (!q || `${x.desc} ${x.desc2} ${x.memo} ${x.cat}`.toLowerCase().includes(q)))
    .sort((a, b) => `${b.date} ${b.time || ''}`.localeCompare(`${a.date} ${a.time || ''}`) || (b.seq ?? 0) - (a.seq ?? 0));
  return { mon, mons, inMon, list };
}
function csCatOpts(cur) {
  const g = (t) => csCats().filter((c) => c.type === t).map((c) => `<option ${c.name === cur ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
  const lost = cur && !csCats().some((c) => c.name === cur) ? `<option selected>${esc(cur)}</option>` : '';
  return `<option value="">미분류</option>${lost}<optgroup label="지출">${g('지출')}</optgroup><optgroup label="수입">${g('수입')}</optgroup><optgroup label="제외">${g('제외')}</optgroup>`;
}
const csSrcName = (x) => (x.src === 'card' ? x.card || '카드' : csAccs().find((a) => a.id === x.acct)?.name || '계좌');
const csSugBtn = (list) => { const n = list.filter((x) => x.sug).length; return n ? `<button type="button" class="btn sm" data-sug-ok>제안 확정 ${n}건</button>` : ''; };
function csTxListHTML(list) {
  const shown = list.slice(0, CS.lim), by = typeof ciByTx === 'function' ? ciByTx() : null; // 세금계산서 짝, 증빙 확인(cashinv.js)
  const rows = shown.map((x) => { const det = by ? ciTxDetHTML(x, by) : ''; return `<tr data-tx="${esc(x.id)}"${det ? ` class="row" data-trow="${esc(x.id)}" aria-expanded="${CI.op.has(`t:${x.id}`)}"` : ''}>
    ${csTd('날짜', `<span class="cs-n">${x.pay ? csYmTxt(csYm(x.date)) : yymd(x.date)}</span>${x.time ? `<div class="cs-sub cs-n">${esc(x.time.slice(0, 5))}</div>` : ''}`)}
    ${csTd('내용', `<div class="cs-desc">${esc(x.desc || x.desc2 || '')}${by ? ciTxChip(x, by) : ''}</div><div class="cs-sub">${esc([x.desc && x.desc2 ? x.desc2 : '', csSrcName(x)].filter(Boolean).join(' / '))}</div>`)}
    ${csTd('입금', `<span class="cs-n cs-in">${csAmt(x.in)}</span>`)}${csTd('출금', `<span class="cs-n">${csAmt(x.out)}</span>`)}
    ${csTd('잔액', `<span class="cs-n cs-sub">${x.bal != null ? csWon(x.bal) : ''}</span>`)}
    ${csTd('분류', x.pay ? `<span class="cs-payc">${esc(x.cat || '급여')}</span><button type="button" class="btn ghost sm cs-paydel" data-paydel="${esc(x.id)}" aria-label="급여 합계 줄 지우기">${ico('trash', 'sm')}</button>` : `<select class="select cs-cat ${x.sug ? 'sug' : ''}" data-cat="${esc(x.id)}" aria-label="분류"${csRO() ? ' disabled' : ''}${x.sug ? ' title="지난 분류 제안"' : ''}>${csCatOpts(x.cat)}</select>`)}
    ${csTd('메모', `<input class="input cs-memo" data-memo="${esc(x.id)}"${csRO() ? ' readonly' : ''} value="${esc(x.memo || '')}" maxlength="200" aria-label="메모" placeholder="메모" autocomplete="off">`)}</tr>${det}`; }).join('');
  return list.length ? `<table class="tbl cs-tbl cs-txt"><thead><tr><th>날짜</th><th>내용</th><th>입금</th><th>출금</th><th>잔액</th><th>분류</th><th>메모</th></tr></thead><tbody>${rows}</tbody></table>
        ${list.length > shown.length ? `<div class="cs-more"><button type="button" class="btn sm" data-more>${list.length - shown.length}건 더 보기</button></div>` : ''}`
    : `<div class="empty">${CS.f.tx.d.items.length ? '해당 거래 없음' : '올린 거래내역 없음'}</div>`;
}
function csTxHTML() {
  const { mon, mons, inMon, list } = csTxView(), s = csSums(inMon);
  return `<div class="tiles cs-tiles">${csTile('수입', csV(s.inn))}${csTile('지출', csV(s.out))}${csTile('순수입', `<span class="${s.inn - s.out < 0 ? 'cs-minus' : ''}">${csV(s.inn - s.out)}</span>`)}${csTile('미분류', `${s.un}<small>건</small>`, s.un ? 'amber' : '')}${(() => { const n = typeof ciEvCount === 'function' ? ciEvCount(inMon) : 0; return n ? csTile('증빙 확인', `${n}<small>건</small>`, 'amber') : ''; })()}</div>
    ${csSumHTML(mon, mons)}
    <section class="card" id="cs-drop"><div class="card-head cs-head"><h2>거래<span class="n" id="cs-txn">${list.length}</span></h2>
      <div class="act cs-acts"><span class="cs-sugb" id="cs-sugb">${csSugBtn(list)}</span><button type="button" class="btn sm" data-cats>분류 관리</button><button type="button" class="btn sm" data-imps>올린 파일</button><button type="button" class="btn primary sm" data-up>${ico('upload', 'sm')}엑셀 올리기</button><input type="file" id="cs-file" accept=".xlsx,.xls,.csv,.htm,.html" hidden></div></div>
      <div class="cs-filters">
        <select class="select" data-f="mon" aria-label="달"><option value="all" ${mon === 'all' ? 'selected' : ''}>전체 기간</option>${mons.map((m) => `<option value="${m}" ${m === mon ? 'selected' : ''}>${m.slice(0, 4)}.${m.slice(5)}</option>`).join('')}</select>
        <select class="select" data-f="src" aria-label="출처"><option value="">은행·카드</option><option value="bank" ${CS.src === 'bank' ? 'selected' : ''}>은행</option><option value="card" ${CS.src === 'card' ? 'selected' : ''}>카드</option></select>
        <select class="select" data-f="cat" aria-label="분류"><option value="">모든 분류</option><option value="_none" ${CS.cat === '_none' ? 'selected' : ''}>미분류</option>${csCats().map((c) => `<option ${c.name === CS.cat ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
        <input class="input" type="search" data-f="q" value="${esc(CS.q2)}" placeholder="내용, 메모" aria-label="검색" autocomplete="off">
      </div>
      <div id="cs-txlist">${csTxListHTML(list)}</div></section>`;
}
function csSumHTML(mon, mons) {
  const items = CS.f.tx.d.items, cats = csCats();
  const seg = `<div class="seg cs-seg">${[['mon', '이 달'], ['grid', '월별']].map(([k, t]) => `<button type="button" data-sum="${k}" class="${CS.sum === k ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  const by = (xs) => { const m = new Map(); for (const x of xs) { const k = x.cat || ''; const o = m.get(k) || { in: 0, out: 0, n: 0 }; o.in += x.in || 0; o.out += x.out || 0; o.n++; m.set(k, o); } return m; };
  const order = (m) => [...m.keys()].sort((a, b) => { const r = (k) => ({ 지출: 0, 수입: 1, 제외: 2 }[csCatType(k)] ?? 3); return r(a) - r(b) || (m.get(b).out + m.get(b).in) - (m.get(a).out + m.get(a).in); });
  let body;
  if (CS.sum === 'grid') {
    const ms = [...new Set(items.map((x) => csYm(x.date)))].sort().slice(-12);
    if (!ms.length) body = '<div class="empty">올린 거래내역 없음</div>';
    else {
      const per = ms.map((m) => by(items.filter((x) => csYm(x.date) === m)));
      const keys = [...new Set(per.flatMap((m) => [...m.keys()]))].filter((k) => csCatType(k) !== '제외')
        .sort((a, b) => ({ 지출: 0, 수입: 1 }[csCatType(a)] ?? 2) - ({ 지출: 0, 수입: 1 }[csCatType(b)] ?? 2) || a.localeCompare(b));
      const val = (k, o) => (!o ? '' : csCatType(k) === '수입' ? csAmt(o.in - o.out) : csCatType(k) === '지출' ? csAmt(o.out - o.in) : csAmt(o.in - o.out));
      const tot = (f) => per.map((m) => `<td><b class="cs-n">${csAmt([...m.entries()].filter(([k]) => csCatType(k) !== '제외').reduce((s, [, o]) => s + o[f], 0))}</b></td>`).join('');
      body = `<div class="cs-wide"><table class="tbl cs-grid" style="min-width:${(ms.length + 1) * 112}px"><thead><tr><th>분류</th>${ms.map((m) => `<th class="cs-n">${csYmTxt(m)}</th>`).join('')}</tr></thead><tbody>
        ${keys.map((k) => `<tr><td>${esc(k || '미분류')}<span class="cs-sub"> ${esc(csCatType(k))}</span></td>${per.map((m) => `<td><span class="cs-n">${val(k, m.get(k))}</span></td>`).join('')}</tr>`).join('')}
        <tr class="cs-totr"><td>입금 합계</td>${tot('in')}</tr><tr class="cs-totr"><td>출금 합계</td>${tot('out')}</tr></tbody></table></div>`;
    }
  } else {
    const xs = mon === 'all' ? items : items.filter((x) => csYm(x.date) === mon), m = by(xs), keys = order(m);
    body = keys.length ? `<table class="tbl cs-tbl cs-sumt"><thead><tr><th>분류</th><th>구분</th><th>입금</th><th>출금</th><th>건수</th></tr></thead><tbody>
      ${keys.map((k) => { const o = m.get(k); return `<tr class="row" data-catgo="${esc(k || '_none')}">${csTd('분류', esc(k || '미분류'))}${csTd('구분', esc(csCatType(k) || ''))}${csTd('입금', `<span class="cs-n cs-in">${csAmt(o.in)}</span>`)}${csTd('출금', `<span class="cs-n">${csAmt(o.out)}</span>`)}${csTd('건수', `<span class="cs-n">${o.n}</span>`)}</tr>`; }).join('')}</tbody></table>`
      : '<div class="empty">해당 거래 없음</div>';
  }
  return `<section class="card cs-sum"><div class="card-head"><h2>분류별 합계</h2><span class="meta">${CS.sum === 'grid' ? '최근 12개월' : mon === 'all' ? '전체 기간' : `${mon.slice(0, 4)}.${mon.slice(5)}`}</span><div class="act">${seg}</div></div>${body}</section>`;
}
function csCatsEdit() {
  const used = (n) => CS.f.tx.d.items.filter((x) => x.cat === n).length;
  const list = csCats().map((c) => ({ ...c, old: c.name }));
  openSheet(`<h3>분류 관리</h3><div class="cs-cats" id="cs-cats"></div><button type="button" class="btn sm" data-catadd>${ico('plus', 'sm')}분류 추가</button>
    <div class="cs-foot"><button type="button" class="btn" data-close>취소</button><button type="button" class="btn primary" data-catsave>저장</button></div>`, (el, close) => {
    const box = el.querySelector('#cs-cats'), mark = csSheetGuard(el, close);
    const draw = () => { box.innerHTML = list.map((c, i) => `<div class="cs-catrow"><input class="input" data-cn="${i}" value="${esc(c.name)}" maxlength="30" aria-label="분류 이름"><select class="select" data-ct="${i}" aria-label="구분">${['지출', '수입', '제외'].map((t) => `<option ${t === c.type ? 'selected' : ''}>${t}</option>`).join('')}</select><label class="cs-sub cs-pl" title="받는 분, 건별 금액 없이 달별 합계로만 저장"><input type="checkbox" data-cpay="${i}" ${c.pay ? 'checked' : ''}>합계만</label><span class="cs-sub cs-n">${c.old ? `${used(c.old)}건` : ''}</span><button type="button" class="btn ghost sm" data-cd="${i}" aria-label="지우기">${ico('trash', 'sm')}</button></div>`).join(''); };
    draw();
    box.addEventListener('input', (e) => { const i = e.target.dataset.cn; if (i != null) list[i].name = e.target.value; });
    box.addEventListener('change', (e) => { const i = e.target.dataset.ct; if (i != null) list[i].type = e.target.value; const j = e.target.dataset.cpay; if (j != null) list[j].pay = e.target.checked; });
    box.addEventListener('click', (e) => { const b = e.target.closest('[data-cd]'); if (!b) return; const c = list[b.dataset.cd]; if (c.old && used(c.old) && !confirm(`${c.old} 분류 거래 ${used(c.old)}건은 미분류가 됩니다. 지울까요?`)) return; list.splice(Number(b.dataset.cd), 1); mark(); draw(); });
    el.querySelector('[data-catadd]').onclick = () => { list.push({ name: '', type: '지출', old: '' }); mark(); draw(); box.querySelector(`[data-cn="${list.length - 1}"]`)?.focus(); };
    el.querySelector('[data-close]').onclick = () => close();
    el.querySelector('[data-catsave]').onclick = () => {
      const out = list.map((c) => ({ ...c, name: csNorm(c.name) })).filter((c) => c.name);
      if (new Set(out.map((c) => c.name)).size !== out.length) { toast('같은 이름의 분류가 있습니다'); return; }
      const ren = Object.fromEntries(out.filter((c) => c.old && c.old !== c.name).map((c) => [c.old, c.name]));
      const gone = new Set(list.filter((c) => c.old).map((c) => c.old).filter((n) => !out.some((c) => c.old === n)));
      const cats = out.map(({ name, type, pay }) => ({ name, type, pay: !!pay }));
      const payNew = new Set(out.filter((c) => c.pay).map((c) => c.name)), wasPay = new Set(csCats().filter((c) => c.pay).map((c) => c.name));
      const np = CS.f.tx.d.items.filter((x) => !x.pay && x.cat && payNew.has(ren[x.cat] || x.cat) && !wasPay.has(x.cat)).length;
      if (np && !confirm(`합계만 저장으로 바꾼 분류의 거래 ${np}건은 받는 분, 건별 금액 없이 달별 합계에 합쳐집니다. 되돌릴 수 없습니다. 저장할까요?`)) return;
      close();
      csAct('tx', (d) => {
        d.cats = cats;
        for (const x of d.items) { if (ren[x.cat]) x.cat = ren[x.cat]; else if (gone.has(x.cat)) { x.cat = ''; x.sug = false; } if (x.pay) { x.id = x.k = csPayId(x.src, x.acct || x.card || '', x.cat, csYm(x.date)); x.desc = `${x.cat || '급여'} ${csYm(x.date)}`; } }
        for (const x of [...d.items]) if (!x.pay && x.cat && payNew.has(x.cat)) csPayAdd(d, x, x.cat);
        csPayStrip(d);
      });
      if (Object.keys(ren).length || gone.size) csAct('plan', (d) => { for (const x of d.items) { if (ren[x.cat]) x.cat = ren[x.cat]; else if (gone.has(x.cat)) x.cat = ''; } });
    };
  });
}
function csImpsList() {
  const imps = [...CS.f.tx.d.imports].reverse();
  const cnt = (id) => CS.f.tx.d.items.filter((x) => x.imp === id).length;
  openSheet(`<h3>올린 파일</h3>${imps.length ? `<div class="cs-imps">${imps.map((m) => `<div class="cs-imp"><div><div class="cs-desc">${esc(m.file)}</div><div class="cs-sub">${esc(m.src === 'card' ? m.card || '카드' : csAccs().find((a) => a.id === m.acct)?.name || '계좌')} / ${csWhen(m.at)} / ${cnt(m.id)}건</div></div><button type="button" class="btn sm" data-impdel="${esc(m.id)}">거래 지우기</button></div>`).join('')}</div>` : '<div class="empty">올린 파일 없음</div>'}`, (el, close) => {
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-impdel]'); if (!b) return;
      const id = b.dataset.impdel, m = CS.f.tx.d.imports.find((x) => x.id === id);
      if (!confirm(`${m?.file || ''}에서 올린 거래 ${cnt(id)}건을 지울까요? 붙인 분류와 메모도 지워지고, 급여 합계 줄은 남습니다.`)) return;
      close(); csAct('tx', (d) => { d.items = d.items.filter((x) => x.imp !== id); d.imports = d.imports.filter((x) => x.id !== id); });
    });
  });
}
const csWhen = (iso) => { const d = new Date(iso); return `${String(d.getFullYear()).slice(2)}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };

/* 엑셀 올리기: 열 이름으로 날짜·내용·입금·출금·잔액(은행) 또는 금액(카드)을 찾고, 못 찾으면 사용자가 고른다.
   주거래 은행은 신한은행(11/20 확정). 신한 거래내역 엑셀은 맨 위에 계좌·조회기간 줄이 몇 줄 있고 그 아래 머리글
   '거래일자, 거래시간, 적요, 출금(원), 입금(원), 내용, 잔액(원), 거래점'이 오는 것으로 보고 맞춤(공개 자료로 추정, 실물 파일로 확인 전).
   그래서 머리글 줄은 위 40줄에서 열 이름이 가장 많이 맞는 줄로 찾는다. 열 이름의 (원)·공백은 떼고 비교 */
const CS_COLS = {
  date: [/^(거래|이용|승인|매출|사용|결제)?(일자|일시|날짜|년월일)$/, /^(거래일|이용일|승인일|매출일|사용일|date|transactiondate)$/],
  time: [/^(거래|이용|승인)?(시간|시각)$/, /^time$/],
  desc: [/^(이용)?(가맹점|가맹점명)$|^(이용처|사용처|상호|상호명|거래처|거래처명)$/, /^(내용|거래내용|기재내용|입금자|입금자명|받는분|보낸분|받는분통장표시|내통장표시|의뢰인|수취인|통장메모|description)$/],
  desc2: [/^(적요|거래구분|거래종류|거래방법|입출금구분|구분|memo)$/],
  in: [/^(입금|입금액|입금금액|맡기신금액|맡긴금액|받으신금액|deposit|credit)$/],
  out: [/^(출금|출금액|출금금액|찾으신금액|지급|지급액|지급금액|withdrawal|debit)$/],
  amt: [/^(이용|승인|결제|거래|매출|사용|청구)?금액$|^이용금액원화$|^amount$/],
  bal: [/^(거래후)?(잔액|잔고)$|^balance$/],
  appr: [/^승인번호$/],
  cancel: [/^(취소|취소여부|취소구분|승인상태|매출구분|거래상태|승인구분|상태)$/],
};
const CS_FLD = { bank: [['date', '날짜'], ['time', '시간'], ['desc', '내용'], ['desc2', '적요'], ['in', '입금'], ['out', '출금'], ['bal', '잔액']], card: [['date', '날짜'], ['time', '시간'], ['desc', '가맹점'], ['amt', '금액'], ['appr', '승인번호'], ['cancel', '취소 구분']] };
const csHN = (v) => String(v ?? '').replace(/\(.*?\)|\[.*?\]|※|\*/g, '').replace(/\s+/g, '').toLowerCase();
function csGuess(rows) {
  let best = { i: -1, n: 0, map: null };
  for (let i = 0; i < Math.min(rows.length, 40); i++) {
    const hs = rows[i].map(csHN), map = {}, used = new Set();
    for (const [f, res] of Object.entries(CS_COLS)) for (const re of res) { const j = hs.findIndex((h, k) => h && !used.has(k) && re.test(h)); if (j >= 0) { map[f] = j; used.add(j); break; } }
    const n = Object.keys(map).length;
    if (map.date != null && n > best.n) best = { i, n, map };
  }
  if (best.i < 0) return { hdr: 0, src: 'bank', map: {} };
  const m = best.map;
  return { hdr: best.i, src: m.in != null || m.out != null ? 'bank' : 'card', map: m };
}
function csParse(rows, cfg) {
  const m = cfg.map, out = [], at = (r, f) => (m[f] != null && m[f] >= 0 ? r[m[f]] : '');
  let bad = 0;
  for (let i = cfg.hdr + 1; i < rows.length; i++) {
    const r = rows[i]; if (!r || r.every((c) => c === '' || c == null)) continue;
    const dt = csDate(at(r, 'date'));
    if (!dt) { bad++; continue; }
    const time = csTime(at(r, 'time')) || dt.t;
    let inn = 0, outv = 0;
    if (cfg.src === 'bank') { inn = Math.abs(csNum(at(r, 'in'))); outv = Math.abs(csNum(at(r, 'out'))); }
    else {
      let a = csNum(at(r, 'amt')); if (/취소/.test(String(at(r, 'cancel')))) a = -Math.abs(a);
      if (a >= 0) outv = a; else inn = -a;
    }
    if (!inn && !outv) { bad++; continue; }
    const bv = at(r, 'bal');
    out.push({ date: dt.d, time, desc: csNorm(at(r, 'desc')), desc2: cfg.src === 'bank' ? csNorm(at(r, 'desc2')) : '', in: inn, out: outv,
      bal: cfg.src === 'bank' && m.bal != null && m.bal >= 0 && String(bv).trim() !== '' ? csNum(bv) : null, appr: csNorm(at(r, 'appr')), row: i });
  }
  // 열쇠: 같은 파일 안 똑같은 거래(같은 날 같은 가맹점 같은 금액)는 몇 번째인지까지 넣어 따로 친다
  const seen = new Map();
  for (const x of out) {
    const base = cfg.src === 'bank' ? ['bank', cfg.acct || '', x.date, x.time, x.desc, x.desc2, x.in, x.out, x.bal ?? ''].join('|') : ['card', x.date, x.time, x.desc, x.in, x.out, x.appr].join('|');
    const n = seen.get(base) || 0; seen.set(base, n + 1); x.k = csHash(`${base}#${n}`);
  }
  return { rows: out, bad };
}
// 같은 거래처는 지난번 분류를 먼저 제안. 처음 보는 곳은 몇 가지 낱말로만
function csSuggest(x, src) {
  if (x.out && csPayCat() && CS_PAY_RE.test(`${x.desc} ${x.desc2}`)) return csPayCat();
  const items = CS.f.tx.d.items, key = csNorm(x.desc || x.desc2).toLowerCase();
  if (key) {
    let best = null;
    for (const y of items) if (y.cat && !y.sug && csNorm(y.desc || y.desc2).toLowerCase() === key && (!best || y.date > best.date)) best = y;
    if (best) return best.cat;
  }
  const has = (n) => csCats().some((c) => c.name === n);
  const t = `${x.desc} ${x.desc2}`;
  if (src === 'bank' && x.out && /카드/.test(t) && has('카드대금')) return '카드대금';
  if (x.in && /이자|결산/.test(t) && has('이자수익')) return '이자수익';
  return '';
}
async function csLoadXlsx() {
  if (window.XLSX) return;
  const v = (/[?&]v=([^&]+)/.exec(document.querySelector('script[src*="app.js"]')?.src || '') || [])[1];
  await new Promise((res, rej) => { const s = document.createElement('script'); s.src = `vendor/xlsx.full.min.js${v ? `?v=${v}` : ''}`; s.onload = res; s.onerror = () => rej(new Error('엑셀 읽기 도구를 불러오지 못했습니다')); document.head.appendChild(s); });
}
async function csReadBook(file) {
  await csLoadXlsx();
  const buf = new Uint8Array(await file.arrayBuffer());
  let i = 0; while (i < buf.length && i < 64 && (buf[i] <= 32 || buf[i] === 0xEF || buf[i] === 0xBB || buf[i] === 0xBF)) i++;
  const texty = buf[i] === 0x3C /* < */ || /\.(csv|txt|html?)$/i.test(file.name);
  if (texty) { // 은행 엑셀 중에는 .xls 이름의 HTML이 많다. UTF-8이 아니면 EUC-KR로
    let s; try { s = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { s = new TextDecoder('euc-kr').decode(buf); }
    return XLSX.read(s.replace(/^﻿/, ''), { type: 'string', raw: false });
  }
  return XLSX.read(buf, { type: 'array', codepage: 949 });
}
const csColName = (j) => { let s = ''; j++; while (j) { const r = (j - 1) % 26; s = String.fromCharCode(65 + r) + s; j = Math.floor((j - 1) / 26); } return s; };
async function csImport(file) {
  let wb;
  try { wb = await csReadBook(file); } catch (e) { toast(e.message?.includes('도구') ? e.message : '엑셀 파일을 읽지 못했습니다'); return; }
  const sheets = wb.SheetNames.map((n) => ({ n, rows: XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' }) }));
  let si = sheets.reduce((b, s, i) => (s.rows.length > sheets[b].rows.length ? i : b), 0);
  if (!sheets[si]?.rows.length) { toast('빈 파일입니다'); return; }
  const sigOf = (rows, h) => (rows[h] || []).map(csHN).join('|');
  let cfg;
  const setSheet = () => {
    const g = csGuess(sheets[si].rows), saved = CS.f.tx.d.maps[sigOf(sheets[si].rows, g.hdr)];
    cfg = { hdr: g.hdr, src: saved?.src || g.src, map: { ...g.map, ...(saved?.map || {}) }, acct: cfg?.acct ?? (csAccs()[0]?.id || ''), card: cfg?.card ?? '법인카드' };
  };
  setSheet();
  openSheet('<h3>엑셀 올리기</h3><div id="cs-imp"></div>', (el, close) => {
    const box = el.querySelector('#cs-imp');
    const draw = () => {
      const rows = sheets[si].rows, hs = rows[cfg.hdr] || [], ncol = Math.max(...rows.slice(cfg.hdr, cfg.hdr + 30).map((r) => r.length), hs.length);
      const p = csParse(rows, cfg), seen = csSeen(CS.f.tx.d), pc = csPayCat();
      const fresh = p.rows.filter((x) => !seen(x.k)), payN = pc ? fresh.filter((x) => csSuggest(x, cfg.src) === pc).length : 0;
      const colOpts = (f) => `<option value="-1">없음</option>${Array.from({ length: ncol }, (_, j) => `<option value="${j}" ${cfg.map[f] === j ? 'selected' : ''}>${csColName(j)} ${esc(String(hs[j] ?? '').slice(0, 20))}</option>`).join('')}`;
      box.innerHTML = `<div class="cs-sub cs-file">${esc(file.name)}</div>
        ${sheets.length > 1 ? `<div class="field"><label>시트</label><select class="select" data-is aria-label="시트">${sheets.map((s, i) => `<option value="${i}" ${i === si ? 'selected' : ''}>${esc(s.n)}</option>`).join('')}</select></div>` : ''}
        <div class="cs-pair"><div class="field"><label>종류</label><div class="seg">${[['bank', '은행'], ['card', '카드']].map(([k, t]) => `<button type="button" data-isrc="${k}" class="${cfg.src === k ? 'on' : ''}">${t}</button>`).join('')}</div></div>
          <div class="field"><label>머리글 줄</label><input class="input" type="number" min="1" max="${rows.length}" data-ihdr value="${cfg.hdr + 1}" aria-label="머리글 줄"></div></div>
        ${cfg.src === 'bank' ? `<div class="field"><label>계좌</label><select class="select" data-iacct aria-label="계좌">${csAccs().map((a) => `<option value="${esc(a.id)}" ${a.id === cfg.acct ? 'selected' : ''}>${esc(a.name)}${a.last4 ? ` ${esc(a.last4)}` : ''}</option>`).join('')}<option value="" ${!cfg.acct ? 'selected' : ''}>계좌 지정 안 함</option></select></div>`
          : `<div class="field"><label>카드 이름</label><input class="input" data-icard value="${esc(cfg.card)}" maxlength="30" autocomplete="off" aria-label="카드 이름"></div>`}
        <div class="cs-map">${CS_FLD[cfg.src].map(([f, t]) => `<div class="field"><label>${t}</label><select class="select" data-im="${f}" aria-label="${t}">${colOpts(f)}</select></div>`).join('')}</div>
        <div class="cs-prev">${p.rows.length ? `<table class="tbl"><thead><tr><th>날짜</th><th>내용</th><th>입금</th><th>출금</th><th>잔액</th></tr></thead><tbody>${p.rows.slice(0, 5).map((x) => `<tr><td class="cs-n">${yymd(x.date)}</td><td class="cs-desc">${esc(x.desc || x.desc2)}</td><td class="cs-n">${csAmt(x.in)}</td><td class="cs-n">${csAmt(x.out)}</td><td class="cs-n">${x.bal != null ? csWon(x.bal) : ''}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">읽은 거래 없음</div>'}</div>
        <div class="cs-cnt">새 거래 <b>${fresh.length}</b>건 / 이미 있음 ${p.rows.length - fresh.length}건${p.bad ? ` / 건너뛴 줄 ${p.bad}` : ''}</div>
        ${payN ? `<label class="cs-paychk"><input type="checkbox" data-ipay ${cfg.pay !== false ? 'checked' : ''}>${esc(pc)} ${payN}건은 받는 분, 건별 금액 없이 달별 합계로 저장</label>` : ''}
        <div class="cs-foot"><button type="button" class="btn" data-close>취소</button><button type="button" class="btn primary" data-igo ${fresh.length && cfg.map.date >= 0 ? '' : 'disabled'}>올리기</button></div>`;
    };
    draw();
    box.addEventListener('change', (e) => {
      const t = e.target;
      if (t.matches('[data-is]')) { si = Number(t.value); setSheet(); }
      else if (t.matches('[data-ihdr]')) { cfg.hdr = Math.max(0, Math.min(sheets[si].rows.length - 1, (Number(t.value) || 1) - 1)); const g = csGuess([sheets[si].rows[cfg.hdr]]); if (g.map.date != null) cfg.map = g.map; }
      else if (t.matches('[data-iacct]')) cfg.acct = t.value;
      else if (t.matches('[data-icard]')) cfg.card = t.value.trim();
      else if (t.matches('[data-im]')) cfg.map[t.dataset.im] = Number(t.value);
      else if (t.matches('[data-ipay]')) { cfg.pay = t.checked; return; }
      else return;
      draw();
    });
    box.addEventListener('click', (e) => {
      const s = e.target.closest('[data-isrc]'); if (s) { cfg.src = s.dataset.isrc; draw(); return; }
      if (e.target.closest('[data-close]')) { close(); return; }
      if (!e.target.closest('[data-igo]')) return;
      const rows = sheets[si].rows, p = csParse(rows, cfg), sig = sigOf(rows, cfg.hdr), at = new Date().toISOString();
      const imp = { id: uid(), at, file: file.name.slice(0, 120), src: cfg.src, acct: cfg.src === 'bank' ? cfg.acct : '', card: cfg.src === 'card' ? cfg.card || '카드' : '', n: 0 };
      const recs = p.rows.map((x) => ({ id: x.k, k: x.k, imp: imp.id, src: cfg.src, acct: imp.acct, card: imp.card, date: x.date, time: x.time, desc: x.desc, desc2: x.desc2, in: x.in, out: x.out, bal: x.bal, seq: x.row, cat: '', sug: false, memo: '' }));
      const pay = cfg.pay !== false;
      // 은행 파일은 최근 거래가 위에 오기도 하고 아래에 오기도 한다. 같은 시각이면 파일 안 순서로 가장 늦은 줄을 고른다
      const desc = recs.length > 1 && `${recs[0].date}${recs[0].time}` > `${recs[recs.length - 1].date}${recs[recs.length - 1].time}`;
      if (desc) recs.forEach((x) => { x.seq = rows.length - x.seq; });
      close();
      // 계좌 잔고는 저장 전 거래(메모리)에서 고른다: 급여가 든 달은 거래 잔액을 지우기 때문
      let lb = null;
      for (const x of recs) if (x.bal != null) { const key = `${x.date} ${x.time || ''} ${String(x.seq).padStart(6, '0')}`; if (!lb || key > lb.key) lb = { key, bal: x.bal, date: x.date }; }
      let added = 0, paid = 0;
      csAct('tx', (d) => {
        const seen = csSeen(d), add = recs.filter((x) => !seen(x.k)), pc = csPayCat();
        added = add.length; paid = 0;
        for (const x of add) {
          x.cat = ''; x.sug = false;
          const c = csSuggest(x, cfg.src);
          if (c && c === pc) { if (pay) { csPayAdd(d, x, pc); paid++; continue; } }
          else if (c) { x.cat = c; x.sug = true; }
          d.items.push(x);
        }
        csPayStrip(d);
        if (add.length && !d.imports.some((m) => m.id === imp.id)) d.imports.push({ ...imp, n: add.length });
        d.maps[sig] = { src: cfg.src, map: cfg.map };
      });
      toast(paid ? `${added}건 올림, 급여 ${paid}건은 합계로` : `${added}건 올림`);
      if (cfg.src === 'bank' && cfg.acct && cfg.map.bal >= 0 && lb) {
        const tb = { bal: lb.bal, date: lb.date };
        csAct('acc', (d) => { const y = d.items.find((z) => z.id === cfg.acct); if (!y) return; if (!y.tb || tb.date >= y.tb.date) y.tb = tb; if (!y.balAt || tb.date >= y.balAt) { y.bal = tb.bal; y.balAt = tb.date; y.balSrc = '거래내역'; } });
      }
    });
  }, 'cs-impsheet');
}

/* 3. 자금계획 */
function csOccurs(p, ym) {
  const st = p.start || csThisYm();
  if (ym < st || (p.end && ym > p.end)) return false;
  const n = csYmDiff(st, ym);
  return { 매월: true, 분기: n % 3 === 0, 반기: n % 6 === 0, 매년: n % 12 === 0, '한 번': n === 0 }[p.freq || '매월'] ?? false;
}
function csActual(ym) { // 그 달 분류별 실제 금액(지출 분류는 출금-입금, 수입 분류는 입금-출금)
  const m = new Map();
  for (const x of CS.f.tx.d.items) {
    if (csYm(x.date) !== ym) continue;
    const t = csCatType(x.cat); if (t === '제외') continue;
    const k = x.cat || '', o = m.get(k) || 0;
    m.set(k, o + (t === '수입' ? (x.in || 0) - (x.out || 0) : t === '지출' ? (x.out || 0) - (x.in || 0) : (x.in || 0) - (x.out || 0)));
  }
  return m;
}
// 운전자본 줄: plan.json wc에 화면 계산 때만 계획 연결이 없는 미지급 세금계산서를 더한다(cashinv.js ciWcVirt, 저장 안 함)
const csWcAll = () => [...(CS.f.plan.d?.wc || []), ...(typeof ciWcVirt === 'function' && CS.f.inv?.d ? ciWcVirt() : [])];
// 이미 나간 항목(2026-12-25): 잔고가 실제 값일 때 예측에서 또 빼지 않게. 이체 요청 탭의 '이체 완료' 줄과 이번 달에 지급 완료된 세금계산서의 계획 항목
function csPaidSet() {
  const s = new Set(), ym0 = csThisYm();
  if (!csTotal()) return s; // 계좌 등록 전에는 운용 배분 합계에서 출발하니 그대로 뺌
  for (const [m, M] of Object.entries(CS.f.xf.d?.mons || {})) for (const [ref, r] of Object.entries(M.rows || {})) if (r.st === '이체 완료' && !r.off && (ref.startsWith('w:') || (ref.startsWith('p:') && m === ym0))) s.add(ref);
  for (const ref of Object.keys(CS.f.xf.d?.mons?.[ym0]?.paidp || {})) s.add(ref); // 통장 출금과 맞춘 자동이체, 카드 고정비
  if (typeof ciLive === 'function' && CS.f.inv?.d) for (const x of ciLive()) if (x.st === '지급 완료' && x.pid && x.pid !== '-' && ciPayYm(x) === ym0) s.add(`p:${x.pid}`);
  return s;
}
function csForecast(n = 12) { // rows[].by: 항목별 금액('p:'+계획 id, 'w:'+받을 돈·줄 돈 id), rows[].iv: 세금계산서 금액으로 바뀐 칸
  const P = CS.f.plan.d, W = csWcAll(), ym0 = csThisYm(), act0 = csActual(ym0), used = new Map(), rows = [];
  // 계획 항목에 연결한 세금계산서(cashinv.js ciPlanMap): 그 달 값은 세금계산서 합계, 한 번짜리 항목은 원래 달 대신 세금계산서 달로
  const IV = typeof ciPlanMap === 'function' && CS.f.inv?.d ? ciPlanMap() : { m: new Map(), paid: new Map() };
  for (const [c, v] of IV.paid) used.set(c, (used.get(c) || 0) + v); // 이번 달 거래 짝까지 맞춘 몫은 '이미 오간 금액'에서 다시 빼지 않음
  const done0 = csPaidSet();
  let bal = csStart(), va0 = csVarAct(ym0); // va0: 이번 달에 이미 쓴 변동비(예산에서 뺌)
  for (let i = 0; i < n; i++) {
    const ym = csYmAdd(ym0, i), by = new Map(), iv = new Set();
    let inn = 0, out = 0;
    for (const p of P.items) {
      const ov = IV.m.get(p.id), hit = ov?.has(ym);
      if (!hit && (!csOccurs(p, ym) || (ov && (p.freq || '매월') === '한 번'))) continue;
      let a = hit ? ov.get(ym) : Number(p.amt) || 0;
      if (hit) iv.add(`p:${p.id}`);
      if (i === 0 && !hit && csIsBud(p)) { const take = Math.min(a, va0); va0 -= take; a -= take; }
      else if (i === 0 && p.cat) { const done = act0.get(p.cat) || 0, u = used.get(p.cat) || 0, take = Math.min(a, Math.max(0, done - u)); used.set(p.cat, u + take); a -= take; } // 이번 달은 이미 나간·들어온 만큼 뺀다
      if (i === 0 && done0.has(`p:${p.id}`)) continue;
      by.set(`p:${p.id}`, a);
      if (p.type === '수입') inn += a; else out += a;
    }
    const gap = csGap(ym); if (gap) { by.set('x:gap', gap); out += gap; }
    for (const w of W) { if (done0.has(`w:${w.id}`)) continue; const wy = w.due ? csYm(w.due) : ym0; if ((i === 0 && wy <= ym0) || wy === ym) { by.set(`w:${w.id}`, Number(w.amt) || 0); if (w.type === '받을 돈') inn += Number(w.amt) || 0; else out += Number(w.amt) || 0; } }
    bal += inn - out; rows.push({ ym, inn, out, bal, by, iv });
  }
  const avg = (t) => { let s = 0; for (let i = 0; i < 12; i++) { const ym = csYmAdd(ym0, i); for (const p of P.items) if (p.type === t && csOccurs(p, ym)) s += Number(p.amt) || 0; } return s / 12; };
  let gapS = 0; for (let i = 0; i < 12; i++) gapS += csGap(csYmAdd(ym0, i));
  const aOut = avg('지출') + gapS / 12, aIn = avg('수입'), burn = aOut - aIn;
  const tied = W.filter((w) => !done0.has(`w:${w.id}`)).reduce((s, w) => s + (w.type === '받을 돈' ? -1 : 1) * (Number(w.amt) || 0), 0); // 출자 약정, 보증금, 미지급금은 이미 쓸 곳이 정해진 돈
  return { rows, aOut, aIn, burn, runway: burn > 0 ? Math.max(0, csStart() - tied) / burn : null, short: rows.find((r) => r.bal < 0)?.ym || '' };
}
/* 자금 점검(2026-12-06 사용자 "기준을 찾아서, 돈을 잘 쓰고 있는지"): 지표와 기준값 근거는 01. 법인 설립\자금 점검 조사\ A(운영비), B(정책 LP 재무 요건), C(재무관리 지표).
   plan.chk = { opex: 사업계획 월 운영비(인건비 포함), heads: 인원, asof: 금리 기준일, bm: { call, cd, cp, ktb1 } }. 운용 배분 항목 bm: 'op'(결제 통장), 'call', 'cd', 'ktb1' */
const csChk = () => CS.f.plan.d.chk || {};
const csRecur = (ym) => (CS.f.plan.d.items || []).reduce((s, p) => s + (p.type !== '수입' && (p.freq || '매월') !== '한 번' && csOccurs(p, ym) ? Number(p.amt) || 0 : 0), 0);
const csGap = (ym) => { const o = Number(csChk().opex) || 0; return o ? Math.max(0, o - csRecur(ym)) : 0; }; // 월 운영비 계획 가운데 계획 표에 따로 없는 몫(인건비 등)
const csRate = (s) => { const m = String(s || '').match(/(\d+(?:\.\d+)?)\s*%/); return m ? Number(m[1]) : null; };
const csFoldName = (s) => `<span class="name">${esc(s.replace(/\s*\S+$/, ''))}${/\s/.test(s) ? ' ' : ''}<span class="cs-tail">${esc(s.match(/\S+$/)?.[0] || s)}<span class="cs-tog" aria-hidden="true"></span></span></span>`;
const CS_VAR = ['접대비', '여비교통비', '소모품비', '도서인쇄비', '교육훈련비', '차량유지비', '기타 지출']; // 변동비로 보는 분류(자금 점검)
const csIsBud = (p) => p.type !== '수입' && CS_VAR.includes(p.cat) && (p.freq || '매월') !== '한 번'; // 변동비 예산 항목
// 그 달 변동비 실적: 변동비 분류와 복리후생비(법인카드 식대) 지출에서 계획에 따로 있는 것(일회성 비품, 정수기 렌탈)을 뺌
const csVarAct = (ym) => { const a = csActual(ym); return [...CS_VAR, '복리후생비'].reduce((t, k) => t + Math.max(0, (a.get(k) || 0) - (CS.f.plan.d.items || []).reduce((u, p) => u + (p.type !== '수입' && p.cat === k && !csIsBud(p) && csOccurs(p, ym) ? Number(p.amt) || 0 : 0), 0)), 0); };
const CS_BM = { call: '콜금리', cd: 'CD 91일', ktb1: '국고채 1년' };
function csCheckHTML(f) {
  const P = CS.f.plan.d, c = csChk(), bm = c.bm || {}, opex = Number(c.opex) || 0, heads = Number(c.heads) || 0, cap = csCap(), ym0 = csThisYm(), rows = [];
  const add = (name, val, std, st, why) => rows.push({ name, val, std, st, why });
  const lv = (v, good, warn, hi = true) => (hi ? (v >= good ? '좋음' : v >= warn ? '주의' : '위험') : (v <= good ? '좋음' : v <= warn ? '주의' : '위험'));
  const rw = f.runway;
  const nl = opex ? '' : '(인건비 제외)', nlw = opex ? '' : '. 계획에 인건비가 없어 실제보다 길고 좋게 나옴'; // 월 운영비 계획이 비어 있으면 인건비가 빠진 값
  add(`런웨이${nl}`, rw == null ? '흑자' : `${rw >= 100 ? '100+' : rw.toFixed(1)}개월`, '18개월 이상 좋음, 12개월 미만 위험', rw == null ? '좋음' : lv(rw, 18, 12),
    '현금성 자산에서 GP 출자 약정, 보증금, 미지급금을 빼고 향후 12개월 월평균 순유출로 나눔. 18개월과 12개월은 스타트업 회계법인 Kruze의 투자자 점수표, 12개월은 감사기준의 계속기업 평가 기간' + nlw);
  const fst = P.wc.filter((w) => w.type === '출자 약정' && w.due).map((w) => csYm(w.due)).sort()[0];
  const mg = rw != null && fst ? rw - csYmDiff(ym0, fst) : null;
  add(`결성 여유${nl}`, !fst ? '출자 약정 없음' : mg == null ? '흑자' : `${mg >= 100 ? '100+' : mg.toFixed(1)}개월`, '12개월 이상 좋음, 6개월 미만 위험', !fst ? '' : mg == null ? '좋음' : lv(mg, 12, 6),
    `런웨이에서 첫 GP 출자 약정월(${fst ? csYmTxt(fst) : '없음'})까지 남은 개월을 뺀 값. 첫 출자 약정월을 1호 결성과 첫 관리보수 시점으로 봄. 런웨이가 10～12개월 남았을 때 조달을 준비하고(Kruze) 조달에 3～6개월이 걸린다는(CRV) 기준을 GP에 옮김. 결성이 1년 늦으면 결손이 약 3억 더 쌓임${nlw}`);
  let loss = 0;
  for (const r of f.rows.slice(0, 12)) for (const [k, a] of r.by) { if (k.startsWith('w:')) continue; loss += P.items.find((x) => `p:${x.id}` === k)?.type === '수입' ? -a : a; }
  const fee = P.items.some((p) => p.type === '수입' && /관리보수/.test(`${p.cat || ''} ${p.name}`)), er = cap ? Math.max(0, loss) / cap * 100 : null;
  add(`12개월 뒤 자본잠식률${nl}`, er == null ? '-' : `${er.toFixed(0)}%`, '20% 미만 좋음, 40% 이상 위험', er == null ? '' : lv(er, 20, 40, false),
    `향후 12개월 계획 손실 ${csWon(loss)}원 ÷ 자본금. 잠식률 50% 이상(누적 결손 5억)이면 모태펀드 선정배제, 노란우산 지원 불가, 첫 손실부터 과학기술인공제회 정량평가 감점. 4억 근처에서 증자나 비용 조정을 정함. GP 출자와 보증금은 자산이라 손실에서 뺌${fee ? '' : '. 관리보수 수입이 계획에 없어 보수적으로 계산'}${nlw}`);
  /* 지출 수준과 통제(2026-12-25 사용자 "과도한 지출을 하고 있지는 않은지, 변동비/고정비가 잘 되고 있는지"). 인건비 없이도 볼 수 있는 값만. 근거는 자금 운용 노트 10절
     고정비 = 매월, 분기, 반기, 매년 계획 항목 가운데 분류가 CS_VAR이 아닌 것, 변동비 = CS_VAR 분류, 일회성 = '한 번' */
  const man = (v) => `${csWon(Math.round(v / 1e4))}만 원`, exI = P.items.filter((p) => p.type !== '수입' && !/급여|4대보험/.test(p.cat || '') && !/인건비|급여/.test(p.name)), isVar = (p) => CS_VAR.includes(p.cat), once = (p) => (p.freq || '매월') === '한 번';
  const nx = Array.from({ length: 12 }, (_, i) => csYmAdd(ym0, i + 1)), avg12 = (L) => nx.reduce((t, m) => t + L.reduce((u, p) => u + (csOccurs(p, m) ? Number(p.amt) || 0 : 0), 0), 0) / 12;
  const pc = heads ? avg12(exI) / heads : null, pr = heads ? avg12(exI.filter((p) => /임차|관리비/.test(p.cat || ''))) / heads : null;
  add('1인당 월 비용(인건비 제외)', pc == null ? '인원 입력 필요' : man(pc), '291만 원 이하 좋음, 389만 원 넘으면 위험', pc == null ? '' : lv(pc, 291e4, 389e4, false),
    '다음 달부터 12개월 계획 지출(일회성 포함, 보증금과 출자 제외) ÷ 12 ÷ 인원. 설립 2022～2024, 자본금 30억 이하 창투사 20곳의 2025년 영업비용에서 인건비를 뺀 1인당 월 금액이 중앙값 291만, 상위 4분의 1 경계 389만. 창투사 비용에는 조합 관련 비용도 들어 있어 우리보다 높게 나오는 편');
  add('1인당 월 임차 비용', pr == null ? '인원 입력 필요' : man(pr), '73만 원 이하 좋음, 144만 원 넘으면 위험', pr == null ? '' : lv(pr, 73e4, 144e4, false),
    '월세(부가세 포함)와 관리비 ÷ 인원, 다음 달부터 12개월 평균. 같은 창투사 19곳의 1인당 월 임차료 중앙값 73만, 상위 4분의 1 경계 144만');
  const fixM = avg12(exI.filter((p) => !isVar(p) && !once(p))), varM = avg12(exI.filter((p) => isVar(p) && !once(p))), pm = csYmAdd(ym0, -1), hasTx = CS.f.tx.d.items.some((x) => csYm(x.date) === pm);
  let vAct = null;
  if (hasTx) vAct = csVarAct(pm);
  const vr = varM && vAct != null ? vAct / varM * 100 : null;
  add('고정비와 변동비', `고정 ${man(fixM)}, 변동 ${varM ? `${man(varM)}${vr == null ? '' : `(지난달 ${vr.toFixed(0)}% 사용)`}` : '예산 없음'}`, '변동비 예산 100% 이하 좋음, 120% 넘으면 위험', !varM ? '주의' : vr == null ? '' : lv(vr, 100, 120, false),
    `월평균. 고정비는 계약대로 나가는 월세, 렌탈, 통신, 기장료, 구독료. 변동비는 ${CS_VAR.join(', ')} 분류의 반복 항목. ${varM ? '지난달 사용은 수입·지출 탭 기준이고 법인카드 식대(복리후생비)도 포함, 계획에 따로 있는 비품과 정수기 렌탈은 제외' : '변동비 예산이 없으면 많이 쓰는지 판단할 수 없고 위의 1인당 비용도 실제보다 적게 나옴. 고정비·수입 계획에 매월 항목으로 넣으면 계산됨'}. 120%는 재량 지출을 월 20%부터 따지는 실무 기준을 옮긴 것, 고정비 비중 자체의 업계 기준은 못 찾음`);
  const ivs = typeof ciLive === 'function' && CS.f.inv?.d ? ciLive() : [], m3 = [-2, -1, 0].map((i) => csYmAdd(ym0, i));
  const fx = ivs.map((x) => [ciPlanOf(x), x]).filter(([p, x]) => p && !once(p) && !isVar(p) && m3.includes(ciPayYm(x)) && csOccurs(p, ciPayYm(x)) && Number(p.amt)).map(([p, x]) => ({ n: p.name, d: (ciAmt(x) / Number(p.amt) - 1) * 100 }));
  const fw = fx.slice().sort((a, b) => b.d - a.d)[0];
  add('고정비 계약 대비', !fw ? '첫 청구 뒤' : fw.d <= 0.5 ? `${fx.length}건 모두 계획 이내` : `${fw.n} +${fw.d.toFixed(0)}%`, '5% 이하 좋음, 10% 넘으면 위험', !fw ? '' : lv(fw.d, 5, 10, false),
    '최근 3개월 세금계산서 금액을 연결된 계획 항목과 비교해 가장 많이 늘어난 것. 월세, 렌탈처럼 계약 금액인 것은 달라지면 안 되고, 관리비는 전기 사용량 때문에 5% 안쪽은 봐줌. 10%는 예산 차이를 따지는 관행');
  const un = ivs.filter((x) => !ciPlanOf(x) && m3.includes(ciPayYm(x))), unS = un.reduce((t, x) => t + ciAmt(x), 0), unX = un.reduce((t, x) => Math.max(t, ciAmt(x)), 0);
  add('계획에 없던 지출', un.length ? `${un.length}건 ${csWon(unS)}원` : '없음', '합계 50만 원 이하 좋음, 한 건 100만 원 이상 위험', unX >= 1e6 ? '위험' : unS > 5e5 ? '주의' : '좋음',
    `최근 3개월 세금계산서 가운데 계획 항목에 연결되지 않은 것${un.length ? `(${un.map((x) => x.sup || '공급자').join(', ')})` : ''}. 50만 원과 100만 원은 월 비용 규모에 맞춰 정한 값. 카드 사용액은 세금계산서가 없어 여기에 안 잡힘`);
  const mons = [...new Set(CS.f.tx.d.items.map((x) => csYm(x.date)))].filter((m) => m < ym0).sort().slice(-3);
  let sp = null;
  if (opex && mons.length) { let a = 0; for (const m of mons) for (const [k, v] of csActual(m)) if (csCatType(k) === '지출') a += v; sp = a / (opex * mons.length) * 100; }
  // 월 운영비 계획이 0이면(2026-12-14 대표님 요청으로 '인건비 등 기타 운영비' 뺌) 그 값으로 나누는 네 지표는 숨김. 기준 고치기에서 다시 넣으면 살아남
  if (opex) add('계획 대비 소진 속도', sp == null ? '첫 달 마감 뒤' : `${sp.toFixed(0)}%`, '100% 이하 좋음, 110% 넘으면 위험', sp == null ? '' : lv(sp, 100, 110, false),
    '최근 3개월(마감한 달) 실제 지출 ÷ 같은 기간 월 운영비 계획. 예산 차이는 10%부터 원인을 따지는 것이 관행(관리회계 교재, CFO 자문사). 보증금, GP 출자처럼 자산으로 가는 돈은 수입·지출 탭에서 제외 분류로 둠');
  const pp = opex && heads ? opex * 12 / heads : null;
  if (opex) add('1인당 운영비(연)', pp == null ? '입력 필요' : `${(pp / 1e8).toFixed(2)}억 원`, '1.44억 이하 좋음, 2.03억 넘으면 위험', pp == null ? '' : lv(pp, 1.44e8, 2.03e8, false),
    '설립 2022～2024, 자본금 30억 이하 창투사 26곳(DIVA 2025 재무)의 1인당 영업비용 중앙값 0.95억, 상위 4분의 1 경계 1.44억. 창투사 전체 중앙값 2.03억');
  const rent = P.items.filter((p) => p.type !== '수입' && /임차|관리비/.test(p.cat || '') && (p.freq || '매월') === '매월' && csOccurs(p, ym0)).reduce((s, p) => s + (Number(p.amt) || 0), 0), rr = opex ? rent / opex * 100 : null;
  if (opex) add('임차 비용 비중', rr == null ? '입력 필요' : `${rr.toFixed(1)}%`, '10% 이하 좋음, 15% 넘으면 위험', rr == null ? '' : lv(rr, 10, 15, false),
    `분류가 임차료, 관리비인 매월 항목 ${csWon(rent)}원 ÷ 월 운영비 계획. 신생 소형 창투사 감사보고서 21곳 중앙값 10%(사분위 7.5～15%), 국내 소기업 판관비 중 임차료 4.1～4.4%(한국은행 기업경영분석 2025)`);
  const op = (P.alloc || []).filter((a) => a.bm === 'op').reduce((s, a) => s + (Number(a.amt) || 0), 0), om = opex && op ? op / opex : null;
  if (opex) add('결제 통장 잔액', om == null ? '입력 필요' : `${om.toFixed(1)}개월치`, '2개월치 이상 좋음, 1개월치 미만 위험', om == null ? '' : lv(om, 2, 1),
    `운용 배분에서 결제 통장으로 정한 돈 ${csWon(op)}원 ÷ 월 운영비 계획. 2개월치는 자금 운용 노트 4절 규칙. 미국 소기업 실제 보유 중앙값은 27일(JPMorgan Chase Institute)`);
  const ev = (P.alloc || []).filter((a) => CS_BM[a.bm] && bm[a.bm] != null && csRate(a.rate) != null).map((a) => {
    const r = csRate(a.rate), b = Number(bm[a.bm]), over = a.bm === 'cd' && bm.cp != null && r > Number(bm.cp);
    return { k: `${a.grp || a.name} ${r.toFixed(2)}% 대 ${CS_BM[a.bm]} ${b.toFixed(2)}%${over ? `(CP 91일 ${Number(bm.cp).toFixed(2)}%보다 높아 위험을 더 진 신호)` : ''}`, st: over || r - b < -0.25 ? '위험' : r < b ? '주의' : '좋음' };
  });
  const evs = [...new Map(ev.map((e) => [e.k, e])).values()];
  add('운용 금리 대 기준금리', evs.length ? `${evs.length}개 중 ${evs.filter((e) => e.st === '좋음').length}개 기준 이상` : '입력 필요', '모두 기준금리 이상', ['위험', '주의', '좋음'].find((s) => evs.some((e) => e.st === s)) || '',
    `${evs.map((e) => e.k).join(', ')}${evs.length ? '. ' : ''}금리 기준일 ${c.asof ? yymd(c.asof) : '미입력'}. MMF는 콜금리, 단기채는 CD 91일(위로는 CP 91일), 12개월 예금은 국고채 1년과 비교. 건강보험 준비금의 현금성 기준수익률이 콜금리와 거의 같고, 해외 대학 기금은 3개월 국채 이상을 요구. 0.25%p 넘게 낮으면 위험`);
  const CC = { 좋음: 'green', 주의: 'amber', 위험: 'red' };
  const cnt = ['좋음', '주의', '위험', ''].map((k) => [k || '확인 전', rows.filter((r) => r.st === k).length]).filter(([, n]) => n).map(([k, n]) => `${k} ${n}`).join(', ');
  return `<section class="card"><div class="card-head"><h2>자금 점검<span class="cs-cardsum">${cnt}</span></h2><div class="act"><button type="button" class="btn sm" data-cedit>기준 고치기</button></div></div>
    <table class="tbl cs-tbl cs-fold cs-chk"><thead><tr><th>지표</th><th>우리 값</th><th>기준</th><th class="chip-col">판정</th></tr></thead><tbody>
    ${rows.map((r, i) => `<tr class="row" data-krow="${i}" aria-expanded="false">${csTd('지표', csFoldName(r.name))}${csTd('우리 값', `<span class="cs-n">${esc(r.val)}</span>`)}${csTd('기준', esc(r.std))}${csTd('판정', `<span class="chip ${CC[r.st] || 'line'}">${r.st || '확인 전'}</span>`)}</tr>
      <tr class="cs-adet" data-kdet="${i}" hidden><td colspan="4"><div class="cs-adet-in"><dl><dt>근거</dt><dd>${esc(r.why)}</dd></dl></div></td></tr>`).join('')}</tbody></table></section>`;
}
function csChkEdit() {
  const c = csChk(), b = c.bm || {}, num = (k, v, lbl) => `<div class="field"><label>${lbl}</label><input class="input" name="${k}" value="${esc(v ?? '')}" inputmode="decimal" autocomplete="off"></div>`;
  openSheet(`<h3>점검 기준</h3><form class="cs-form">
    <div class="cs-pair"><div class="field"><label>월 운영비 계획(인건비 포함)</label><input class="input cs-money" name="opex" value="${c.opex ? csWon(c.opex) : ''}" inputmode="numeric" autocomplete="off"></div>${num('heads', c.heads, '인원')}</div>
    <div class="field"><label>금리 기준일</label><input class="input" name="asof" value="${esc(c.asof || '')}" placeholder="2026-12-04" autocomplete="off"></div>
    <div class="cs-pair">${num('call', b.call, '콜금리(%)')}${num('cd', b.cd, 'CD 91일(%)')}</div>
    <div class="cs-pair">${num('cp', b.cp, 'CP 91일(%)')}${num('ktb1', b.ktb1, '국고채 1년(%)')}</div>
    <div class="cs-foot"><button type="button" class="btn" data-close>취소</button><button type="submit" class="btn primary">저장</button></div></form>`, (el, close) => {
    const f = el.querySelector('form'); csMoneyInputs(f); csSheetGuard(el, close);
    f.querySelector('[data-close]').onclick = () => close();
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(f)), n = (s) => { const t = String(s ?? '').trim(); return t === '' || !Number.isFinite(Number(t)) ? null : Number(t); }, asof = v.asof.trim();
      const rec = { opex: csNum(v.opex), heads: n(v.heads), asof: fixYmd(asof) || asof, bm: { call: n(v.call), cd: n(v.cd), cp: n(v.cp), ktb1: n(v.ktb1) } };
      close(); csAct('plan', (d) => { d.chk = rec; });
    });
  });
}
/* 자금계획 맨 위 표(2026-12-03 사용자 "엑셀처럼 월별 혹은 분기"): 줄 = 항목, 열 = 12개월 또는 이번 분기부터 8개 분기.
   값은 csForecast 하나에서 나온다(아래 있던 12개월 월말 잔고 표는 겹쳐서 뺌). 이번 달(이번 분기)은 남은 계획만 */
function csSheetHTML() {
  const P = CS.f.plan.d, ym0 = csThisYm(), qtr = CS.pg === 'qtr';
  const qOf = (ym) => `${ym.slice(2, 4)}.${Math.ceil(Number(ym.slice(5, 7)) / 3)}Q`;
  const qLeft = 3 - ((Number(ym0.slice(5, 7)) - 1) % 3); // 이번 분기에 남은 달 수(이번 달 포함)
  const all = csForecast(qLeft + 21).rows, cols = [];
  for (const r of qtr ? all : all.slice(0, 12)) {
    const k = qtr ? qOf(r.ym) : csYmTxt(r.ym);
    let c = cols[cols.length - 1];
    if (!c || c.k !== k) cols.push(c = { k, inn: 0, out: 0, open: r.bal - r.inn + r.out, bal: 0, by: new Map() });
    c.inn += r.inn; c.out += r.out; c.bal = r.bal;
    for (const [id, a] of r.by) c.by.set(id, (c.by.get(id) || 0) + a);
    (c.iv ||= new Set()); for (const id of r.iv || []) c.iv.add(id);
  }
  const live = (id) => all.some((r) => r.by.has(id));
  const line = (key, attr, name, ind = 'cs-ind') => (live(key) ? `<tr class="row" ${attr}><td class="${ind}" title="${esc(name)}">${esc(name)}</td>${cols.map((c) => `<td><span class="cs-n">${csAmt(c.by.get(key))}</span>${c.iv?.has(key) ? '<span class="ci-dot" title="세금계산서 금액" aria-label="세금계산서 금액"></span>' : ''}</td>`).join('')}<td><span class="cs-n">${csAmt(cols.reduce((s, c) => s + (c.by.get(key) || 0), 0))}</span></td></tr>` : '');
  const pL = (p) => [`p:${p.id}`, `data-pid="${esc(p.id)}"`, p.name], wL = (w) => [`w:${w.id}`, w.inv ? `data-ivgo="${esc(w.inv)}"` : `data-wid="${esc(w.id)}"`, w.name];
  const inc = P.items.filter((p) => p.type === '수입').map((p) => line(...pL(p))).join('') + csWcAll().filter((w) => w.type === '받을 돈').map((w) => line(...wL(w))).join('');
  // 현금 유출은 결제 수단별 소계 줄 아래에 한 단계 더 들여 넣음(2026-12-14 사용자). 운전자본(보증금, GP 출자, 미지급금)과 기타 운영비(x:gap)는 계좌이체, pay 없는 지출은 맨 끝 미정
  const ex = P.items.filter((p) => p.type !== '수입'), tot = (ks, c) => ks.reduce((t, k) => t + (c.by.get(k) || 0), 0);
  const outG = [['카드', ex.filter((p) => p.pay === '카드').map(pL)], ['계좌이체', [...ex.filter((p) => p.pay === '계좌이체').map(pL), ['x:gap', 'data-cedit', '인건비 등 기타 운영비'], ...csWcAll().filter((w) => w.type !== '받을 돈').map(wL)]], ['미정', ex.filter((p) => !CS_PAY.includes(p.pay)).map(pL)]];
  const out = outG.map(([g, L]) => { const ks = L.map((x) => x[0]).filter(live); if (!ks.length) return ''; const v = (n) => `<td><b class="cs-n">${csWon(n)}</b></td>`;
    return `<tr class="cs-payr"><td class="cs-ind">${g}</td>${cols.map((c) => v(tot(ks, c))).join('')}${v(cols.reduce((t, c) => t + tot(ks, c), 0))}</tr>${L.map((x) => line(...x, 'cs-ind cs-ind2')).join('')}`; }).join('');
  const sum = (name, get, o = {}) => { const v = (n) => `<td><b class="cs-n ${n < 0 ? (name === '기말 현금' ? 'cs-neg' : 'cs-minus') : ''}">${csWon(n)}</b></td>`; return `<tr class="cs-sumr"><td>${name}</td>${cols.map((c) => v(get(c))).join('')}${o.bal ? '<td></td>' : v(cols.reduce((s, c) => s + get(c), 0))}</tr>`; };
  const u = qtr ? '분기' : '월';
  // 용어(2026-12-06 사용자 "들어올 돈, 나갈 돈 등 너무 언프로페셔널"): 현금흐름표 말로. 자본금 대비 두 줄은 운용 배분 합계 기준
  const cap = csCap(), capT = `기준: 운용 배분 합계 ${csWon(cap)}원`;
  const capRows = cap ? `<tr class="cs-sumr"><td title="${capT}">자본금 대비 누적 증감</td>${cols.map((c) => { const d = c.bal - cap; return `<td><b class="cs-n ${d < 0 ? 'cs-minus' : ''}">${csWon(d)}</b></td>`; }).join('')}<td></td></tr>
    <tr class="cs-sumr"><td title="${capT}">자본금 잔존율</td>${cols.map((c) => `<td><b class="cs-n">${(c.bal / cap * 100).toFixed(1)}%</b></td>`).join('')}<td></td></tr>` : '';
  return `<section class="card"><div class="card-head"><h2>${qtr ? '분기별' : '월별'} 자금계획</h2><div class="act"><span class="cs-unit">단위: 원</span><div class="seg cs-seg">${[['mon', '월별'], ['qtr', '분기별']].map(([k, t]) => `<button type="button" data-pg="${k}" aria-pressed="${qtr === (k === 'qtr')}" class="${qtr === (k === 'qtr') ? 'on' : ''}">${t}</button>`).join('')}</div></div></div>
    <div class="cs-wide" tabindex="0" role="region" aria-label="${u}별 자금계획 표"><table class="tbl cs-sheet" style="min-width:${272 + (cols.length + 1) * 128}px"><thead><tr><th>항목</th>${cols.map((c, i) => `<th class="cs-n"${i ? '' : ` title="이번 ${qtr ? '분기' : '달'} 남은 계획"`}>${c.k}</th>`).join('')}<th>합계</th></tr></thead><tbody>
    ${sum('기초 현금', (c) => c.open, { bal: 1 })}${sum('현금 유입', (c) => c.inn)}${inc}${sum('현금 유출', (c) => c.out)}${out}${sum('순현금흐름', (c) => c.inn - c.out)}${sum('기말 현금', (c) => c.bal, { bal: 1 })}${capRows}</tbody></table></div></section>`;
}
/* 운용 배분(2026-12-04 사용자 "합리적인 부분만 표로 만들어서 자금 탭에"): 자본금을 어느 통장, 상품에 얼마 둘지.
   계좌 탭은 실제 잔고, 여기는 계획. 세금은 이자소득 원천징수 15.4%(법인세 14% + 지방소득세 1.4%)로 계산 */
const CS_TAX = 0.154;
const csTaxOf = (n) => Math.round((Number(n) || 0) * CS_TAX);
const csDueTxt = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(s || '') ? yymd(s) : esc(s || ''));
function csAllocHTML() {
  // 2026-12-06 사용자 "신한은행 수시입출금, DB증권 MMF, DB증권 채권, 정기예금 12개월 이렇게 하고 펼쳤을 때 상세": 같은 grp는 한 줄로 묶고, 설명과 종목별 값은 펼친 줄에. 용도는 표에(2026-12-23 사용자 "용도도 넣어줘")
  const A = CS.f.plan.d.alloc || [], sum = (L, k) => L.reduce((s, a) => s + (Number(a[k]) || 0), 0), txOf = (L) => L.reduce((s, a) => s + csTaxOf(a.pre), 0);
  const G = [];
  for (const a of A) { const k = a.grp ? `g:${a.grp}` : a.id, g = G.find((x) => x.k === k); if (g) g.L.push(a); else G.push({ k, name: a.grp || a.name, L: [a] }); }
  const uniq = (L, f) => [...new Set(L.map(f).filter(Boolean))];
  const dueOf = (L) => { const d = uniq(L, (a) => a.due).sort(); return d.length > 1 ? `${csDueTxt(d[0])}～${csDueTxt(d[d.length - 1])}` : csDueTxt(d[0] || ''); };
  const nums = (L, b) => { const p = sum(L, 'pre'), x = txOf(L), w = (v, c = '') => (b ? `<b class="cs-n ${c}">${csWon(v)}</b>` : `<span class="cs-n ${c}">${csAmt(v)}</span>`); return `${csTd('첫해 이자', w(p))}${csTd('원천징수', w(x))}${csTd('세후 이자', w(p - x, 'cs-in'))}`; };
  const det = (g) => {
    if (g.L.length === 1) { const a = g.L[0]; return `<div class="cs-adet-in"><dl><dt>설명</dt><dd>${esc(a.memo || '없음')}</dd></dl><button type="button" class="btn sm" data-aedit="${esc(a.id)}">고치기</button></div>`; }
    return `<div class="cs-adet-list">${g.L.map((a) => `<div><span class="name">${esc(a.name)}</span><span class="cs-n">${csWon(a.amt)}</span><span class="cs-n">${csDueTxt(a.due)}</span><span class="cs-n">${esc(a.rate || '')}</span><span>${esc(a.memo || '')}</span><button type="button" class="btn sm" data-aedit="${esc(a.id)}">고치기</button></div>`).join('')}</div>`;
  };
  return `<section class="card"><div class="card-head"><h2>운용 배분<span class="n">${G.length}</span></h2><div class="act"><span class="cs-unit">단위: 원</span><button type="button" class="btn sm" data-aadd>${ico('plus', 'sm')}항목 추가</button></div></div>
    ${A.length ? `<table class="tbl cs-tbl cs-alloc"><thead><tr><th>통장, 상품</th><th>용도</th><th>금액</th><th>만기</th><th>금리</th><th>첫해 이자</th><th>원천징수</th><th>세후 이자</th></tr></thead><tbody>
      ${G.map((g) => `<tr class="row" data-aid="${esc(g.k)}" aria-expanded="false">${csTd('통장, 상품', `<span class="name">${esc(g.name.replace(/\s*\S+$/, ''))}${/\s/.test(g.name) ? ' ' : ''}<span class="cs-tail">${esc(g.name.match(/\S+$/)?.[0] || g.name)}${g.L.length > 1 ? `<span class="cs-cnt">${g.L.length}종목</span>` : ''}<span class="cs-tog" aria-hidden="true"></span></span></span>`)}${csTd('용도', esc(uniq(g.L, (a) => a.use).join(', ')))}${csTd('금액', `<span class="cs-n">${csWon(sum(g.L, 'amt'))}</span>`)}${csTd('만기', `<span class="cs-n">${dueOf(g.L)}</span>`)}${csTd('금리', `<span class="cs-n">${esc(uniq(g.L, (a) => a.rate).join(', '))}</span>`)}${nums(g.L)}</tr>
      <tr class="cs-adet" data-adet="${esc(g.k)}" hidden><td colspan="8">${det(g)}</td></tr>`).join('')}
      <tr class="cs-totr">${csTd('통장, 상품', '합계')}${csTd('용도', '')}${csTd('금액', `<b class="cs-n">${csWon(sum(A, 'amt'))}</b>`)}${csTd('만기', '')}${csTd('금리', '')}${nums(A, 1)}</tr></tbody></table>` : '<div class="empty">배분 항목 없음</div>'}</section>`;
}function csAllocEdit(id) {
  const x = (CS.f.plan.d.alloc || []).find((a) => a.id === id) || { id: '', name: '', grp: '', amt: '', use: '', due: '', rate: '', pre: '', memo: '' };
  openSheet(`<h3>${x.id ? '배분 항목 수정' : '배분 항목 추가'}</h3><form class="cs-form">
    <div class="cs-pair"><div class="field"><label>통장, 상품</label><input class="input" name="name" value="${esc(x.name)}" maxlength="60" required autocomplete="off"></div>
      <div class="field"><label>묶음</label><input class="input" name="grp" value="${esc(x.grp || '')}" maxlength="40" placeholder="같은 묶음끼리 한 줄로" autocomplete="off"></div></div>
    <div class="cs-pair"><div class="field"><label>금액</label><input class="input cs-money" name="amt" value="${x.amt === '' ? '' : csWon(x.amt)}" inputmode="numeric" required autocomplete="off"></div>
      <div class="field"><label>용도</label><input class="input" name="use" value="${esc(x.use || '')}" maxlength="60" autocomplete="off"></div></div>
    <div class="cs-pair"><div class="field"><label>만기</label><input class="input" name="due" value="${esc(x.due || '')}" maxlength="40" placeholder="2027-02-18, 수시" autocomplete="off"></div>
      <div class="field"><label>금리</label><input class="input" name="rate" value="${esc(x.rate || '')}" maxlength="40" autocomplete="off"></div></div>
    <div class="cs-pair"><div class="field"><label>첫해 이자(세전)</label><input class="input cs-money" name="pre" value="${x.pre === '' ? '' : csWon(x.pre)}" inputmode="numeric" autocomplete="off"></div>
      <div class="field"><label>점검 기준</label><select class="select" name="bm">${[['', '없음'], ['op', '결제 통장'], ['call', '콜금리와 비교'], ['cd', 'CD 91일과 비교'], ['ktb1', '국고채 1년과 비교']].map(([k, t]) => `<option value="${k}" ${k === (x.bm || '') ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
    <div class="field"><label>메모</label><input class="input" name="memo" value="${esc(x.memo || '')}" maxlength="200" autocomplete="off"></div>
    <div class="cs-foot">${x.id ? '<button type="button" class="btn ghost cs-del" data-del>삭제</button>' : ''}<button type="button" class="btn" data-close>취소</button><button type="submit" class="btn primary">저장</button></div></form>`, (el, close) => {
    const f = el.querySelector('form'); csMoneyInputs(f); csSheetGuard(el, close);
    f.querySelector('[data-close]').onclick = () => close();
    f.querySelector('[data-del]')?.addEventListener('click', () => { if (!confirm(`${x.name} 항목을 지울까요?`)) return; close(); csAct('plan', (d) => { d.alloc = (d.alloc || []).filter((a) => a.id !== x.id); }); });
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(f)), due = v.due.trim();
      const rec = { id: x.id || uid(), name: v.name.trim(), ...(v.grp.trim() ? { grp: v.grp.trim() } : {}), amt: csNum(v.amt), use: v.use.trim(), due: fixYmd(due) || due, rate: v.rate.trim(), pre: csNum(v.pre), memo: v.memo.trim(), ...(v.bm ? { bm: v.bm } : {}) };
      close(); csAct('plan', (d) => { d.alloc ||= []; const i = d.alloc.findIndex((a) => a.id === rec.id); if (i >= 0) d.alloc[i] = rec; else d.alloc.push(rec); });
    });
  });
}
/* 비용 절감(2026-12-05 사용자 "자금관리에서 비용 최적화 쪽도 넣으면 좋을 듯. 돈 아낄 수 있는 방법 등"): 고정비와 세금에서 아낄 방법의 목록.
   연 절감 합계는 '안 함'을 뺀 줄, 그중 '적용'은 따로. 근거와 계산은 01. 법인 설립\자금 운용 노트 9절 */
const CS_SAVE_ST = ['후보', '확인 중', '적용', '안 함'];
const CS_SAVE_C = { 후보: 'line', '확인 중': 'blue', 적용: 'green', '안 함': '' };
function csSaveHTML() {
  const S = CS.f.plan.d.save || [], live = S.filter((s) => s.st !== '안 함'), sum = (L) => L.reduce((t, s) => t + (Number(s.yr) || 0), 0);
  const on = sum(live.filter((s) => s.st === '적용'));
  // 2026-12-06 사용자 "중요한 항목은 아니라 맨 밑으로 빼서 클릭하면 펼쳐지게": 자금계획 맨 아래, 처음엔 접힌 채 머리에 1년 절감 합계만
  const open = !!CS.saveOpen;
  return `<section class="card cs-savecard"><div class="card-head"><h2><button type="button" class="cs-cardtog" data-stog aria-expanded="${open}">비용 절감<span class="n">${S.length}</span><span class="cs-cardsum">1년 절감 ${csWon(sum(live))}원${on ? `, 적용 ${csWon(on)}원` : ''}</span></button></h2><div class="act"><button type="button" class="btn sm" data-sadd>${ico('plus', 'sm')}항목 추가</button></div></div>
    <div class="cs-savebody" ${open ? '' : 'hidden'}>${S.length ? `<table class="tbl cs-tbl cs-save cs-fold"><thead><tr><th>항목</th><th>지금</th><th>대안</th><th>1년 절감</th><th>할 일</th><th class="chip-col">상태</th></tr></thead><tbody>
      ${S.map((s) => `<tr class="row" data-srow="${esc(s.id)}" aria-expanded="false">${csTd('항목', `<span class="name">${esc(s.name.replace(/\s*\S+$/, ''))}${/\s/.test(s.name) ? ' ' : ''}<span class="cs-tail">${esc(s.name.match(/\S+$/)?.[0] || s.name)}<span class="cs-tog" aria-hidden="true"></span></span></span>`)}${csTd('지금', esc(s.now || ''))}${csTd('대안', esc(s.alt || ''))}${csTd('1년 절감', `<span class="cs-n ${s.st === '안 함' ? '' : 'cs-in'}">${csAmt(s.yr)}</span>`)}${csTd('할 일', esc(s.how || ''))}${csTd('상태', `<span class="chip ${CS_SAVE_C[s.st] ?? 'line'}">${esc(s.st || '후보')}</span>`)}</tr>
      <tr class="cs-adet" data-sdet="${esc(s.id)}" hidden><td colspan="6"><div class="cs-adet-in"><dl><dt>메모</dt><dd>${esc(s.memo || '없음')}</dd></dl><button type="button" class="btn sm" data-sedit="${esc(s.id)}">고치기</button></div></td></tr>`).join('')}
      <tr class="cs-totr">${csTd('항목', '합계')}${csTd('지금', '')}${csTd('대안', '')}${csTd('1년 절감', `<b class="cs-n cs-in">${csWon(sum(live))}</b>`)}${csTd('할 일', on ? `적용 ${csWon(on)}` : '')}${csTd('상태', '')}</tr></tbody></table>` : '<div class="empty">절감 항목 없음</div>'}</div></section>`;
}
function csSaveEdit(id) {
  const x = (CS.f.plan.d.save || []).find((s) => s.id === id) || { id: '', name: '', now: '', alt: '', yr: '', how: '', st: '후보', memo: '' };
  openSheet(`<h3>${x.id ? '절감 항목 수정' : '절감 항목 추가'}</h3><form class="cs-form">
    <div class="cs-pair"><div class="field"><label>항목</label><input class="input" name="name" value="${esc(x.name)}" maxlength="40" required autocomplete="off"></div>
      <div class="field"><label>상태</label><select class="select" name="st">${CS_SAVE_ST.map((t) => `<option ${t === (x.st || '후보') ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
    <div class="field"><label>지금</label><input class="input" name="now" value="${esc(x.now || '')}" maxlength="120" autocomplete="off"></div>
    <div class="field"><label>대안</label><input class="input" name="alt" value="${esc(x.alt || '')}" maxlength="160" autocomplete="off"></div>
    <div class="cs-pair"><div class="field"><label>1년 절감</label><input class="input cs-money" name="yr" value="${x.yr === '' ? '' : csWon(x.yr)}" inputmode="numeric" autocomplete="off"></div>
      <div class="field"><label>할 일</label><input class="input" name="how" value="${esc(x.how || '')}" maxlength="160" autocomplete="off"></div></div>
    <div class="field"><label>메모</label><input class="input" name="memo" value="${esc(x.memo || '')}" maxlength="200" autocomplete="off"></div>
    <div class="cs-foot">${x.id ? '<button type="button" class="btn ghost cs-del" data-del>삭제</button>' : ''}<button type="button" class="btn" data-close>취소</button><button type="submit" class="btn primary">저장</button></div></form>`, (el, close) => {
    const f = el.querySelector('form'); csMoneyInputs(f); csSheetGuard(el, close);
    f.querySelector('[data-close]').onclick = () => close();
    f.querySelector('[data-del]')?.addEventListener('click', () => { if (!confirm(`${x.name} 항목을 지울까요?`)) return; close(); csAct('plan', (d) => { d.save = (d.save || []).filter((s) => s.id !== x.id); }); });
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(f));
      const rec = { id: x.id || uid(), name: v.name.trim(), now: v.now.trim(), alt: v.alt.trim(), yr: csNum(v.yr), how: v.how.trim(), st: v.st, memo: v.memo.trim() };
      close(); csAct('plan', (d) => { d.save ||= []; const i = d.save.findIndex((s) => s.id === rec.id); if (i >= 0) d.save[i] = rec; else d.save.push(rec); });
    });
  });
}
/* 현재 상황(2026-12-25 사용자 "자금계획, 점검 전에 현재 상황(실제 현재 집행)이 먼저 나와야"): 자금계획 탭 맨 위.
   ① 운용 배분 계획과 계좌 탭의 실제 잔고(계좌의 al = 배분 항목 id) ② 이번 달 이체 요청 목록의 집행 여부. 급여는 목록에 넣지 않음(잔고에만 반영) */
function csNowHTML() {
  const A = CS.f.plan.d.alloc || [], xs = csAccs(), ids = new Set(A.map((a) => a.id)), n = (v, b = '') => `<span class="cs-n ${b}">${csWon(v)}</span>`, num = (L, k) => L.reduce((s, x) => s + (Number(x[k]) || 0), 0);
  if (!A.length && !xs.length) return '';
  const row = (name, pl, L) => {
    const cur = num(L, 'bal'), df = cur - (pl || 0), at = L.map((x) => x.balAt).filter(Boolean).sort().pop();
    const st = !L.length ? ['가입 전', 'line'] : pl && cur > pl * 1.1 ? ['옮기기 전', 'amber'] : ['운용 중', 'green'];
    return `<tr>${csTd('통장, 상품', `<span class="name">${esc(name)}</span>`)}${csTd('계획', pl == null ? '' : n(pl))}${csTd('현재', `<b class="cs-n">${csWon(cur)}</b>`)}${csTd('차이', pl == null ? '' : n(df, df < 0 ? 'cs-minus' : ''))}${csTd('기준일', at ? `<span class="cs-n">${yymd(at)}</span>` : '')}${csTd('상태', `<span class="chip ${st[1]}">${st[0]}</span>`)}</tr>`;
  };
  const rest = xs.filter((x) => !ids.has(x.al)), pT = num(A, 'amt'), cT = csTotal(), lastAt = xs.map((x) => x.balAt).filter(Boolean).sort().pop(), chk = xs.map((x) => x.chk).filter(Boolean).sort().pop();
  const now = `<section class="card"><div class="card-head"><h2>현재 상황${lastAt ? `<span class="cs-cardsum">${yymd(lastAt)} 잔고${chk ? `, ${Number(chk.slice(5, 7))}/${Number(chk.slice(8, 10))} ${chk.slice(11)} 확인` : ''}</span>` : ''}</h2><div class="act"><span class="cs-unit">단위: 원</span><button type="button" class="btn sm" data-cst="accounts">계좌</button></div></div>
    <table class="tbl cs-tbl cs-now"><thead><tr><th>통장, 상품</th><th>계획</th><th>현재</th><th>차이</th><th>기준일</th><th class="chip-col">상태</th></tr></thead><tbody>${A.map((a) => row(a.name, Number(a.amt) || 0, xs.filter((x) => x.al === a.id))).join('')}${rest.map((x) => row(x.name, null, [x])).join('')}
    <tr class="cs-totr">${csTd('통장, 상품', '합계')}${csTd('계획', `<b class="cs-n">${csWon(pT)}</b>`)}${csTd('현재', `<b class="cs-n">${csWon(cT)}</b>`)}${csTd('차이', `<b class="cs-n ${cT < pT ? 'cs-minus' : ''}">${csWon(cT - pT)}</b>`)}${csTd('기준일', '')}${csTd('상태', '')}</tr></tbody></table></section>`;
  const ym = csThisYm(), inv = (r) => (r.inv ? (CS.f.inv.d.items || []).find((x) => x.id === r.inv) : null);
  const L = (typeof xfRows === 'function' ? xfRows(ym) : []).map((r) => { const x = inv(r), ok = r.st === '이체 완료'; return { ...r, ok, d: (ok && (x?.paid || r.paid)) || XFE.payDay(ym) }; }).filter((r) => !r.off || (r.ok && r.inv)).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  for (const [ref, v] of Object.entries(CS.f.xf.d?.mons?.[ym]?.paidp || {})) { const p = (CS.f.plan.d.items || []).find((x) => `p:${x.id}` === ref); if (p) L.push({ desc: p.name, to: p.pay === '카드' ? '법인카드' : '자동이체', amt: Number(p.amt) || 0, ok: true, d: v.dt }); }
  L.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  if (!L.length) return now;
  const okL = L.filter((r) => r.ok);
  return `${now}<section class="card"><div class="card-head"><h2>${Number(ym.slice(5))}월 집행<span class="cs-cardsum">완료 ${okL.length}건 ${csWon(num(okL, 'amt'))}원${okL.length < L.length ? `, 남은 ${L.length - okL.length}건 ${csWon(num(L, 'amt') - num(okL, 'amt'))}원` : ''}</span></h2><div class="act"><button type="button" class="btn sm" data-cst="xfer">이체 요청</button></div></div>
    <table class="tbl cs-tbl cs-nowx"><thead><tr><th>내용</th><th>받는 곳</th><th>금액</th><th>날짜</th><th class="chip-col">상태</th></tr></thead><tbody>${L.map((r) => `<tr>${csTd('내용', `<span class="name">${esc(r.desc || r.to)}</span>`)}${csTd('받는 곳', esc(r.to))}${csTd('금액', n(r.amt))}${csTd('날짜', `<span class="cs-n">${yymd(r.d)}</span>`)}${csTd('상태', r.ok ? '<span class="chip green">집행</span>' : xfStChip({ ...r, off: false }))}</tr>`).join('')}</tbody></table></section>`;
}
function csPlanHTML() {
  const P = CS.f.plan.d, f = csForecast(), tot = csTotal(), W = csWcAll();
  const recv = W.filter((w) => w.type === '받을 돈').reduce((s, w) => s + (Number(w.amt) || 0), 0), pay = W.filter((w) => w.type === '줄 돈').reduce((s, w) => s + (Number(w.amt) || 0), 0), cmt = P.wc.filter((w) => w.type === '출자 약정').reduce((s, w) => s + (Number(w.amt) || 0), 0), dep = P.wc.filter((w) => w.type === '보증금').reduce((s, w) => s + (Number(w.amt) || 0), 0);
  const lastAt = csAccs().map((a) => a.balAt).filter(Boolean).sort().pop();
  // 계좌 잔고는 바로 위 현재 상황 합계와 같은 값이라 그 카드가 없을 때만(2027-01-01)
  const now = csNowHTML(), tiles = `<div class="tiles cs-tiles">${!tot && csCap() ? csTile('현금성 자산', csV(csCap()), '', '계좌 등록 전, 운용 배분 합계') : now ? '' : csTile('계좌 잔고', csV(tot), '', lastAt ? `${yymd(lastAt)} 기준` : '')}${csTile('월평균 지출', csV(f.aOut), '', '향후 12개월')}${csTile('월평균 수입', csV(f.aIn), '', '향후 12개월')}
    ${csTile('런웨이', f.runway == null ? (P.items.length ? '흑자' : '-') : `${f.runway >= 100 ? '100+' : f.runway.toFixed(1)}<small>개월</small>`, f.runway != null && f.runway < 6 ? 'red' : '', f.short ? `현금 부족 ${csYmTxt(f.short)}` : P.wc.length ? '출자 약정, 보증금 뺀 기준' : '')}</div>`;
  const plan = `<section class="card"><div class="card-head"><h2>고정비·수입 계획<span class="n">${P.items.length}</span></h2><div class="act"><button type="button" class="btn sm" data-padd>${ico('plus', 'sm')}항목 추가</button></div></div>
    ${P.items.length ? `<table class="tbl cs-tbl cs-fold cs-plan"><thead><tr><th>항목</th><th>구분</th><th>분류</th><th>금액</th><th>결제 수단</th><th>주기</th><th>기간</th></tr></thead><tbody>
      ${P.items.map((p) => `<tr class="row" data-prow="${esc(p.id)}" aria-expanded="false">${csTd('항목', `<span class="name">${esc(p.name.replace(/\s*\S+$/, ''))}${/\s/.test(p.name) ? ' ' : ''}<span class="cs-tail">${esc(p.name.match(/\S+$/)?.[0] || p.name)}<span class="cs-tog" aria-hidden="true"></span></span></span>`)}${csTd('구분', esc(p.type))}${csTd('분류', esc(p.cat || ''))}${csTd('금액', `<span class="cs-n ${p.type === '수입' ? 'cs-in' : ''}">${csWon(p.amt)}</span>`)}${csTd('결제 수단', esc(p.type === '수입' ? '' : p.pay || ''))}${csTd('주기', esc(p.freq || '매월'))}${csTd('기간', `<span class="cs-n">${esc(p.freq === '한 번' ? (p.start ? csYmTxt(p.start) : '') : `${p.start ? csYmTxt(p.start) : ''} ～ ${p.end ? csYmTxt(p.end) : ''}`.trim())}</span>`)}</tr>
      <tr class="cs-adet" data-pdet="${esc(p.id)}" hidden><td colspan="7"><div class="cs-adet-in"><dl><dt>메모</dt><dd>${esc(p.memo || '없음')}</dd></dl><button type="button" class="btn sm" data-pedit="${esc(p.id)}">고치기</button></div></td></tr>`).join('')}</tbody></table>` : '<div class="empty">계획 항목 없음</div>'}</section>`;
  const wc = `<section class="card"><div class="card-head"><h2>운전자본, 출자 약정, 보증금</h2><div class="act"><button type="button" class="btn sm" data-wadd>${ico('plus', 'sm')}항목 추가</button></div></div>
    <div class="cs-wc">${[['현금성 자산', csStart()], ['미수금', recv], ['미지급금', pay], ['순운전자본', csStart() + recv - pay], ['출자 약정', cmt], ['보증금', dep]].map(([k, v]) => `<div><span>${k}</span><b class="cs-n ${v < 0 ? 'cs-minus' : ''}">${csWon(v)}</b></div>`).join('')}</div>
    ${W.length ? `<table class="tbl cs-tbl cs-fold cs-wct"><thead><tr><th>항목</th><th>구분</th><th>금액</th><th>예정일</th></tr></thead><tbody>
      ${W.map((w) => w.inv ? `<tr class="row" data-ivgo="${esc(w.inv)}">${csTd('항목', `<span class="name">${esc(w.name)}</span>`)}${csTd('구분', '미지급금')}${csTd('금액', `<span class="cs-n">${csWon(w.amt)}</span>`)}${csTd('예정일', w.due ? `<span class="cs-n">${yymd(w.due)}</span>` : '')}</tr>` : `<tr class="row" data-wrow="${esc(w.id)}" aria-expanded="false">${csTd('항목', `<span class="name">${esc(w.name.replace(/\s*\S+$/, ''))}${/\s/.test(w.name) ? ' ' : ''}<span class="cs-tail">${esc(w.name.match(/\S+$/)?.[0] || w.name)}<span class="cs-tog" aria-hidden="true"></span></span></span>`)}${csTd('구분', esc(CS_WC_LBL[w.type] || w.type))}${csTd('금액', `<span class="cs-n">${csWon(w.amt)}</span>`)}${csTd('예정일', w.due ? `<span class="cs-n">${yymd(w.due)}</span>` : '')}</tr>
      <tr class="cs-adet" data-wdet="${esc(w.id)}" hidden><td colspan="4"><div class="cs-adet-in"><dl><dt>메모</dt><dd>${esc(w.memo || '없음')}</dd></dl><button type="button" class="btn sm" data-wedit="${esc(w.id)}">고치기</button></div></td></tr>`).join('')}</tbody></table>` : ''}</section>`;
  return now + tiles + csCheckHTML(f) + csSheetHTML() + csAllocHTML() + plan + csPayHTML() + csPvaHTML() + wc + csSaveHTML();
}
/* 결제 수단별 월 지출(2026-12-14 대표님 "임차료, 인건비는 계좌이체지? 그거 제외하고 합산 한번 해볼래?"): 매월 지출 항목만 결제 수단(plan.items pay: '카드'|'계좌이체', 없으면 미정)별로.
   기준 달 = 매월 지출 항목이 모두 시작된 달(이번 달보다 앞이면 이번 달), 그 달에 나가는 항목만. 월세(분류 임차료 중 이름에 월세)와 인건비(분류 급여, 4대보험 또는 이름에 인건비, 급여)는 셋째 칸에서 뺌. 관리비는 대표님 목록대로 비용에 둠 */
const CS_PAY = ['카드', '계좌이체'];
const csNoPay = (p) => (p.cat === '임차료' && /월세/.test(p.name)) || ['급여', '4대보험'].includes(p.cat) || /인건비|급여/.test(p.name);
function csPayHTML() {
  const ym0 = csThisYm(), M = (CS.f.plan.d.items || []).filter((p) => p.type !== '수입' && (p.freq || '매월') === '매월' && !(p.end && p.end < ym0));
  if (!M.length) return '';
  const ym = M.reduce((m, p) => (p.start && p.start > m ? p.start : m), ym0), L = M.filter((p) => csOccurs(p, ym));
  const keys = [...CS_PAY, ...(L.some((p) => !CS_PAY.includes(p.pay)) ? [''] : [])], sum = (A) => A.reduce((t, p) => t + (Number(p.amt) || 0), 0);
  const cut = L.filter(csNoPay).map((p) => p.name).join(', ');
  const row = (name, A, tot) => { const w = (v) => (tot ? `<b class="cs-n">${csWon(v)}</b>` : `<span class="cs-n">${csWon(v)}</span>`); return `<tr${tot ? ' class="cs-totr"' : ''}>${csTd('결제 수단', name)}${csTd('월 합계', w(sum(A)))}${csTd('월세, 인건비 제외', w(sum(A.filter((p) => !csNoPay(p)))))}${csTd('항목', tot ? '' : `<span class="desc">${esc(A.map((p) => p.name.replace(/\s*\(.*?\)/g, '').trim()).join(', '))}</span>`)}</tr>`; };
  return `<section class="card"><div class="card-head"><h2>결제 수단별 월 지출<span class="cs-cardsum" title="매월 나가는 지출 항목이 모두 시작된 달">${csYmTxt(ym)} 기준</span></h2><div class="act"><span class="cs-unit">단위: 원</span></div></div>
    <table class="tbl cs-tbl cs-pays"><thead><tr><th>결제 수단</th><th>월 합계</th><th${cut ? ` title="뺀 항목: ${esc(cut)}"` : ''}>월세, 인건비 제외</th><th>항목</th></tr></thead><tbody>
    ${keys.map((k) => row(k || '미정', L.filter((p) => (k ? p.pay === k : !CS_PAY.includes(p.pay))))).join('')}${row('합계', L, 1)}</tbody></table></section>`;
}
function csPvaHTML() {
  const P = CS.f.plan.d, mons = [...new Set(CS.f.tx.d.items.map((x) => csYm(x.date)))].filter((m) => m <= csThisYm()).sort().reverse();
  const prev = csYmAdd(csThisYm(), -1), ym = CS.pva && mons.includes(CS.pva) ? CS.pva : mons.includes(prev) ? prev : mons[0] || prev;
  const plan = new Map(), act = csActual(ym);
  for (const p of P.items) if (csOccurs(p, ym)) { const k = p.cat || p.name, o = plan.get(k) || { amt: 0, type: p.type }; o.amt += Number(p.amt) || 0; plan.set(k, o); }
  const keys = [...new Set([...plan.keys(), ...act.keys()])].sort((a, b) => ((plan.get(a)?.type || csCatType(a)) === '수입') - ((plan.get(b)?.type || csCatType(b)) === '수입') || (plan.get(b)?.amt || 0) - (plan.get(a)?.amt || 0));
  const rows = keys.map((k) => {
    const type = plan.get(k)?.type || csCatType(k) || '', pl = plan.get(k)?.amt || 0, ac = act.get(k) || 0, df = ac - pl;
    const bad = type === '수입' ? df < 0 : type === '지출' && df > 0;
    return `<tr>${csTd('분류', esc(k || '미분류'))}${csTd('구분', esc(type))}${csTd('계획', `<span class="cs-n">${plan.has(k) ? csWon(pl) : ''}</span>`)}${csTd('실적', `<span class="cs-n">${csWon(ac)}</span>`)}${csTd('차이', `<span class="cs-n ${df && bad ? 'cs-neg' : ''}">${df > 0 ? '+' : ''}${csWon(df)}</span>`)}</tr>`;
  }).join('');
  return `<section class="card"><div class="card-head"><h2>계획 대비 실적</h2><div class="act"><select class="select" data-pva aria-label="달">${(mons.length ? mons : [prev]).map((m) => `<option value="${m}" ${m === ym ? 'selected' : ''}>${m.slice(0, 4)}.${m.slice(5)}</option>`).join('')}</select></div></div>
    ${keys.length ? `<table class="tbl cs-tbl cs-pvat"><thead><tr><th>분류</th><th>구분</th><th>계획</th><th>실적</th><th>차이</th></tr></thead><tbody>${rows}</tbody></table>` : '<div class="empty">계획, 실적 없음</div>'}</section>`;
}
function csPlanEdit(id) {
  const eq = typeof ceByPlan === 'function' && ceByPlan(id); if (eq) { ceEdit(eq.id); return; } // 비품에서 만든 항목은 비품 편집 창으로(금액, 달이 둘로 갈리지 않게)
  const x = CS.f.plan.d.items.find((p) => p.id === id) || { id: '', name: '', type: '지출', cat: '', amt: '', freq: '매월', start: csThisYm(), end: '', memo: '' };
  openSheet(`<h3>${x.id ? '계획 항목 수정' : '계획 항목 추가'}</h3><form class="cs-form">
    <div class="field"><label>항목</label><input class="input" name="name" value="${esc(x.name)}" maxlength="40" required autocomplete="off"></div>
    <div class="cs-pair"><div class="field"><label>구분</label><select class="select" name="type">${['지출', '수입'].map((t) => `<option ${t === x.type ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="field"><label>분류</label><select class="select" name="cat">${csCatOpts(x.cat).replace('>미분류<', '>없음<')}</select></div></div>
    <div class="cs-pair"><div class="field"><label>금액</label><input class="input cs-money" name="amt" value="${x.amt === '' ? '' : csWon(x.amt)}" inputmode="numeric" required autocomplete="off"></div>
      <div class="field"><label>주기</label><select class="select" name="freq">${CS_FREQ.map((t) => `<option ${t === (x.freq || '매월') ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
    <div class="cs-pair"><div class="field"><label>결제 수단</label><select class="select" name="pay"><option value="">미정</option>${CS_PAY.map((t) => `<option ${t === x.pay ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
    <div class="cs-pair"><div class="field"><label>시작 월</label><input class="input" type="month" name="start" value="${esc(x.start || '')}"></div>
      <div class="field"><label>끝 월</label><input class="input" type="month" name="end" value="${esc(x.end || '')}"></div></div>
    <div class="field"><label>메모</label><input class="input" name="memo" value="${esc(x.memo || '')}" maxlength="200" autocomplete="off"></div>
    <div class="cs-foot">${x.id ? '<button type="button" class="btn ghost cs-del" data-del>삭제</button>' : ''}<button type="button" class="btn" data-close>취소</button><button type="submit" class="btn primary">저장</button></div></form>`, (el, close) => {
    const f = el.querySelector('form'); csMoneyInputs(f); csSheetGuard(el, close);
    const nm = f.querySelector('[name=name]'); nm.addEventListener('change', () => { if (!f.cat.value && csCats().some((c) => c.name === nm.value.trim())) f.cat.value = nm.value.trim(); }); // 항목 이름이 분류와 같으면 분류로
    f.querySelector('[data-close]').onclick = () => close();
    f.querySelector('[data-del]')?.addEventListener('click', () => { if (!confirm(`${x.name} 항목을 지울까요?`)) return; close(); csAct('plan', (d) => { d.items = d.items.filter((p) => p.id !== x.id); }); });
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(f));
      if (v.end && v.start && v.end < v.start) { toast('끝 월이 시작 월보다 앞입니다'); return; }
      const rec = { id: x.id || uid(), name: v.name.trim(), type: v.type, cat: v.cat, amt: csNum(v.amt), freq: v.freq, start: v.start || csThisYm(), end: v.end || '', memo: v.memo.trim(), ...(v.pay && v.type !== '수입' ? { pay: v.pay } : {}) };
      close(); csAct('plan', (d) => { const i = d.items.findIndex((p) => p.id === rec.id); if (i >= 0) d.items[i] = rec; else d.items.push(rec); });
    });
  });
}
function csWcEdit(id) {
  const x = CS.f.plan.d.wc.find((w) => w.id === id) || { id: '', name: '', type: '받을 돈', amt: '', due: '', memo: '' };
  openSheet(`<h3>${x.id ? '운전자본 항목 수정' : '운전자본 항목 추가'}</h3><form class="cs-form">
    <div class="field"><label>항목</label><input class="input" name="name" value="${esc(x.name)}" maxlength="40" required autocomplete="off"></div>
    <div class="cs-pair"><div class="field"><label>구분</label><select class="select" name="type">${['받을 돈', '줄 돈', '출자 약정', '보증금'].map((t) => `<option value="${t}" ${t === x.type ? 'selected' : ''}>${CS_WC_LBL[t]}</option>`).join('')}</select></div>
      <div class="field"><label>금액</label><input class="input cs-money" name="amt" value="${x.amt === '' ? '' : csWon(x.amt)}" inputmode="numeric" required autocomplete="off"></div></div>
    <div class="field"><label>예정일</label><input class="input" type="date" name="due" value="${esc(x.due || '')}"></div>
    <div class="field"><label>메모</label><input class="input" name="memo" value="${esc(x.memo || '')}" maxlength="200" autocomplete="off"></div>
    <div class="cs-foot">${x.id ? '<button type="button" class="btn ghost cs-del" data-del>삭제</button>' : ''}<button type="button" class="btn" data-close>취소</button><button type="submit" class="btn primary">저장</button></div></form>`, (el, close) => {
    const f = el.querySelector('form'); csMoneyInputs(f); csSheetGuard(el, close);
    f.querySelector('[data-close]').onclick = () => close();
    f.querySelector('[data-del]')?.addEventListener('click', () => { if (!confirm(`${x.name} 항목을 지울까요?`)) return; close(); csAct('plan', (d) => { d.wc = d.wc.filter((w) => w.id !== x.id); }); });
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(f));
      const rec = { id: x.id || uid(), name: v.name.trim(), type: v.type, amt: csNum(v.amt), due: fixYmd(v.due) || '', memo: v.memo.trim() };
      close(); csAct('plan', (d) => { const i = d.wc.findIndex((w) => w.id === rec.id); if (i >= 0) d.wc[i] = rec; else d.wc.push(rec); });
    });
  });
}

// ---------- 이벤트 ----------
document.addEventListener('click', (e) => {
  if (!csOn() || !e.target.closest('#cs-root')) return;
  const t = e.target;
  const tab = t.closest('[data-cst]'); if (tab) { location.hash = `#cash/${tab.dataset.cst}`; return; }
  if (csRO() && t.closest(CS_EDIT)) return;
  if (t.closest('[data-acc-add]')) { csAccEdit(''); return; }
  const ar = t.closest('[data-acc]'); if (ar) { csAccEdit(ar.dataset.acc); return; }
  if (t.closest('[data-up]')) { $('#cs-file')?.click(); return; }
  if (t.closest('[data-cats]')) { csCatsEdit(); return; }
  if (t.closest('[data-imps]')) { csImpsList(); return; }
  if (t.closest('[data-more]')) { CS.lim += 300; csDraw(); return; }
  const sm = t.closest('[data-sum]'); if (sm) { CS.sum = sm.dataset.sum; viewSet('cash.sum', CS.sum); csDraw(); return; }
  const pg = t.closest('[data-pg]'); if (pg) { CS.pg = pg.dataset.pg; viewSet('cash.pg', CS.pg); csDraw(); return; }
  const cg = t.closest('[data-catgo]'); if (cg) { CS.cat = cg.dataset.catgo; viewSet('cash.cat', CS.cat); CS.lim = 300; csDraw(); $('#cs-drop')?.scrollIntoView({ block: 'start', behavior: SMOOTH() }); return; }
  if (t.closest('[data-sug-ok]')) {
    const sl = csTxView().list.filter((x) => x.sug), ids = new Set(sl.map((x) => x.id)), np = sl.filter((x) => csIsPay(x.cat)).length;
    if (np && !confirm(`급여 제안 ${np}건은 받는 분, 건별 금액 없이 달별 합계에 합쳐집니다. 되돌릴 수 없습니다. 확정할까요?`)) return;
    csAct('tx', (d) => { for (const x of [...d.items]) if (ids.has(x.id) && !x.pay) { if (csIsPay(x.cat)) csPayAdd(d, x, x.cat); else x.sug = false; } csPayStrip(d); }); return;
  }
  const pd = t.closest('[data-paydel]');
  if (pd) { if (!confirm('이 달 급여 합계 줄을 지울까요? 다시 넣으려면 그 달 거래내역을 다시 올립니다.')) return; const id = pd.dataset.paydel; csAct('tx', (d) => { d.items = d.items.filter((x) => x.id !== id); }); return; }
  if (t.closest('[data-cedit]')) { csChkEdit(); return; }
  const krw = t.closest('[data-krow]'); if (krw) { const dt = document.querySelector(`[data-kdet="${CSS.escape(krw.dataset.krow)}"]`); if (dt) { dt.hidden = !dt.hidden; krw.setAttribute('aria-expanded', String(!dt.hidden)); } return; }
  if (t.closest('[data-padd]')) { csPlanEdit(''); return; }
  const pe = t.closest('[data-pedit]'); if (pe) { csPlanEdit(pe.dataset.pedit); return; }
  const pr = t.closest('[data-pid]'); if (pr) { csPlanEdit(pr.dataset.pid); return; }
  const prw = t.closest('[data-prow]'); if (prw) { const dt = document.querySelector(`[data-pdet="${CSS.escape(prw.dataset.prow)}"]`); if (dt) { dt.hidden = !dt.hidden; prw.setAttribute('aria-expanded', String(!dt.hidden)); } return; } // 2026-12-06 사용자 "메모는 클릭하면 보이게": 줄을 누르면 메모 펼침, 고치기는 그 안
  if (t.closest('[data-aadd]')) { csAllocEdit(''); return; }
  const ae = t.closest('[data-aedit]'); if (ae) { csAllocEdit(ae.dataset.aedit); return; }
  const ar2 = t.closest('[data-aid]'); if (ar2) { const dt = document.querySelector(`[data-adet="${CSS.escape(ar2.dataset.aid)}"]`); if (dt) { dt.hidden = !dt.hidden; ar2.setAttribute('aria-expanded', String(!dt.hidden)); } return; } // 줄을 누르면 설명을 펼침, 고치기는 펼친 줄의 단추
  if (t.closest('[data-sadd]')) { csSaveEdit(''); return; }
  if (t.closest('[data-stog]')) { CS.saveOpen = !CS.saveOpen; const b = document.querySelector('.cs-savebody'); if (b) b.hidden = !CS.saveOpen; t.closest('[data-stog]').setAttribute('aria-expanded', String(CS.saveOpen)); return; }
  const se = t.closest('[data-sedit]'); if (se) { csSaveEdit(se.dataset.sedit); return; }
  const srw = t.closest('[data-srow]'); if (srw) { const dt = document.querySelector(`[data-sdet="${CSS.escape(srw.dataset.srow)}"]`); if (dt) { dt.hidden = !dt.hidden; srw.setAttribute('aria-expanded', String(!dt.hidden)); } return; } // 2026-12-06 사용자 "비용 절감 표도 메모 클릭하면 보이게"
  if (t.closest('[data-wadd]')) { csWcEdit(''); return; }
  const we = t.closest('[data-wedit]'); if (we) { csWcEdit(we.dataset.wedit); return; }
  const wrw = t.closest('[data-wrow]'); if (wrw) { const dt = document.querySelector(`[data-wdet="${CSS.escape(wrw.dataset.wrow)}"]`); if (dt) { dt.hidden = !dt.hidden; wrw.setAttribute('aria-expanded', String(!dt.hidden)); } return; } // 2026-12-06 사용자 "거기도 똑같이": 운전자본 표도 메모를 펼친 줄로
  const wr = t.closest('[data-wid]'); if (wr) { csWcEdit(wr.dataset.wid); }
});
document.addEventListener('change', (e) => {
  if (!csOn() || !e.target.closest('#cs-root')) return;
  const t = e.target;
  if (csRO() && (t.id === 'cs-file' || t.matches('[data-cat],[data-memo]'))) return;
  if (t.id === 'cs-file') { const fl = t.files?.[0]; t.value = ''; if (fl) csImport(fl); return; }
  if (t.matches('[data-cat]')) {
    const id = t.dataset.cat, v = t.value;
    if (csIsPay(v)) {
      if (!confirm(`${v} 거래는 받는 분, 적요, 건별 금액 없이 그 달 ${v} 합계에 합쳐집니다. 되돌릴 수 없습니다. 합칠까요?`)) { t.value = CS.f.tx.d.items.find((y) => y.id === id)?.cat || ''; return; }
      csAct('tx', (d) => { const x = d.items.find((y) => y.id === id && !y.pay); if (x) { csPayAdd(d, x, v); csPayStrip(d); } }); return;
    }
    csAct('tx', (d) => { const x = d.items.find((y) => y.id === id); if (x) { x.cat = v; x.sug = false; } }); return;
  }
  if (t.matches('[data-memo]')) { const id = t.dataset.memo, v = t.value.trim(); csAct('tx', (d) => { const x = d.items.find((y) => y.id === id); if (x) x.memo = v; }, false); return; }
  if (t.matches('[data-pva]')) { CS.pva = t.value; viewSet('cash.pva', CS.pva); csDraw(); return; }
  const f = t.dataset.f;
  if (f === 'mon') { CS.mon = t.value; viewSet('cash.mon', CS.mon); }
  else if (f === 'src') { CS.src = t.value; viewSet('cash.src', CS.src); }
  else if (f === 'cat') { CS.cat = t.value; viewSet('cash.cat', CS.cat); }
  else return;
  CS.lim = 300; csDraw();
});
// 검색: 목록 부분만 다시 그려 검색칸은 그대로 둔다. 한글 조합 중엔 미루고 조합이 끝나면 반영(2026-11-26 규격 점검)
let csQT = null;
function csQApply(v) {
  CS.q2 = v; viewSet('cash.q', v); CS.lim = 300;
  const box = $('#cs-txlist'); if (!box) { csDraw(); return; }
  const { list } = csTxView();
  box.innerHTML = csTxListHTML(list);
  const n = $('#cs-txn'); if (n) n.textContent = list.length;
  const sb = $('#cs-sugb'); if (sb) sb.innerHTML = csSugBtn(list);
}
const csQSched = (i) => { clearTimeout(csQT); csQT = setTimeout(() => csQApply(i.value), 150); };
document.addEventListener('input', (e) => {
  if (!csOn() || !e.target.matches('#cs-root [data-f="q"]')) return;
  if (e.isComposing) { clearTimeout(csQT); return; }
  csQSched(e.target);
});
document.addEventListener('compositionend', (e) => { if (csOn() && e.target.matches?.('#cs-root [data-f="q"]')) csQSched(e.target); });
// 거래 카드에 엑셀 파일을 끌어다 놓아도 올린다. 자금 화면에선 카드 밖에 놓아도 브라우저가 그 파일로 이동하지 않게 막는다
let csDragT = null;
const csHasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
const csDropEnd = () => { clearTimeout(csDragT); $('#cs-drop')?.classList.remove('drop', 'drop-in'); };
document.addEventListener('dragover', (e) => {
  if (!csOn() || !csHasFiles(e)) return;
  e.preventDefault();
  const z = $('#cs-drop'), inZ = !!e.target.closest?.('#cs-drop');
  e.dataTransfer.dropEffect = inZ ? 'copy' : 'none';
  if (z) { z.classList.add('drop'); z.classList.toggle('drop-in', inZ); }
  clearTimeout(csDragT); csDragT = setTimeout(csDropEnd, 1000); // dragleave를 놓쳐도 표시가 남지 않게
});
document.addEventListener('dragleave', (e) => { if (csOn() && !e.relatedTarget) csDropEnd(); });
document.addEventListener('dragend', () => { if (csOn()) csDropEnd(); });
document.addEventListener('drop', (e) => {
  if (!csOn() || !csHasFiles(e)) return;
  e.preventDefault(); csDropEnd();
  if (!e.target.closest?.('#cs-drop')) return;
  const fl = e.dataTransfer?.files?.[0]; if (fl) csImport(fl);
});

TAB_INFO.cash = {
  title: '자금',
  rows: [
    ['현재 상황', ['자금계획 탭 맨 위. 운용 배분 계획과 계좌 탭의 실제 잔고를 나란히 보임. 계좌를 고칠 때 운용 배분 항목을 고르면 그 줄에 들어감', '이번 달 집행은 이체 요청 탭의 목록과 상태. 매일 아침 통장 출금과 금액이 같으면 이체 완료로 바뀜. 급여와 카드 사용액은 목록에 없고 잔고에만 반영', '이체 완료로 바꾼 항목은 월별 표의 이번 달 유출과 런웨이에서 다시 빼지 않음']],
    ['자금계획', ['맨 위 표는 항목별 금액을 12개월 또는 8개 분기로 봄. 줄을 누르면 그 항목을 고침', '운용 배분은 자본금을 둘 통장, 상품의 계획. 원천징수 15.4%를 빼 세후 이자를 계산. 줄을 누르면 용도와 설명이 펼쳐지고, 묶음으로 합친 줄은 종목별로 보임. 고치기 단추는 그 안에. 실제 잔고는 계좌 탭', '매달 나가는 고정비와 수입을 주기별로 넣으면 맨 위 표의 기말 현금을 계산. 계좌 등록 전에는 운용 배분 합계에서 출발. 계획 표, 비용 절감 표, 운전자본 표는 줄을 누르면 메모가 펼쳐지고 고치기 단추는 그 안에', '자본금 대비 누적 증감과 잔존율은 운용 배분 합계를 자본금으로 보고 계산', '비용 절감은 고정비와 세금에서 아낄 방법의 목록으로 맨 아래에 접혀 있고, 제목을 누르면 펼쳐짐. 합계는 안 함을 뺀 1년 절감액, 적용으로 바꾼 것은 고정비 계획도 같이 고침','이번 달은 이미 오간 금액을 뺀 남은 계획만 반영', '런웨이 = (현금성 자산 - 출자 약정, 보증금, 미지급금) / (월평균 지출 - 월평균 수입), 향후 12개월 평균', '자금 점검은 런웨이, 결성 여유, 자본잠식률, 소진 속도, 1인당 운영비, 임차 비용, 결제 통장, 운용 금리를 업계 기준과 비교. 줄을 누르면 근거가 펼쳐짐. 월 운영비 계획과 기준금리는 기준 고치기에서 바꾸고, 월 운영비 계획에서 고정비 표에 없는 몫은 월별 표에 인건비 등 기타 운영비로 들어감', '계획 대비 실적은 수입·지출 탭의 분류별 실제 금액과 비교', '순운전자본 = 현금성 자산 + 미수금 - 미지급금. 출자 약정(GP 출자금)과 보증금(돌려받는 자산)은 순운전자본에서 빼고 따로 보임. 미수금, 미지급금, 출자 약정, 보증금은 예정일 달의 현금흐름에도 들어감']],
    ['계좌', ['예치 통장, CMA, 정기예금을 직접 등록. 계좌번호는 끝 4자리만', '잔고는 직접 고치거나, 은행 거래내역을 올리면 그 계좌의 마지막 잔액으로 바뀜', '만기 30일 안은 주황색']],
    ['수입·지출', ['은행 거래내역과 법인카드 이용내역 엑셀(xlsx, xls, csv)을 올림. 같은 거래는 다시 올려도 한 번만 들어감', '열 이름으로 날짜, 내용, 입금, 출금, 잔액(카드는 금액)을 찾고, 못 찾으면 직접 고름. 고른 열은 같은 양식에 다시 씀', '같은 거래처는 지난 분류를 제안(회색). 분류를 고르거나 제안 확정을 누르면 확정', '급여, 상여, 성과급, 퇴직금 거래는 받는 분, 적요, 건별 금액 없이 계좌와 달별 급여 합계 한 줄로만 저장. 그 달 다른 거래의 잔액도 지움. 다른 거래를 급여로 바꾸면 그때 합쳐지고 되돌릴 수 없음', '제외 분류(자본금, 계좌 이체, 카드대금)는 수입, 지출 합계에서 뺌. 카드로 쓴 돈과 그 카드대금 출금이 두 번 잡히지 않게 하려는 것', '장부는 회계법인이 아마란스10에서 작성. 여기 숫자는 월 결산과 맞춰 보는 참고 값']],
    ['세금계산서', ['내 메일함과 tax@ 공유 메일함으로 온 전자세금계산서 메일을 모음. 자금 메뉴를 열 때와 새로 받기를 누를 때 받음', '홈택스 메일은 첨부를 열어 승인번호, 공급자, 품목, 금액을 읽음. 대행 업체 메일은 첨부 XML, 본문 표, 메일 문구 순서로 읽고, 못 읽으면 금액 확인 필요로 들어와 고치기에서 직접 넣음', '수정세금계산서는 당초 건 금액에 더해 계산하고, 발행 취소 안내가 오면 그 건을 취소로 바꿈. 거래명세서와 수신확인 메일은 받지 않음', '발신 확인에 실패한 메일은 발신 의심으로 표시하고 합계에서 뺌. 고치기에서 저장하면 합계에 들어감', '같은 승인번호는 한 줄로 합침. 줄을 누르면 승인번호, 사업자번호, 메모, 메일 원문이 펼쳐짐', '상태는 미지급, 지급 예정(날짜), 지급 완료. 이번 달과 올해 합계는 작성일자 기준', '합계와 같은 금액의 출금 거래가 작성일자 10일 전부터 60일 뒤까지 있으면 짝 후보. 짝 확정 때 지급 완료', '계획 항목에 연결하면 그 달 계획 값이 세금계산서 합계로 바뀌고 점 표시. 연결 안 한 미지급 건은 미지급금 줄로 들어감', '수입·지출 탭의 증빙 확인: 3만 원 넘는 은행 출금 가운데 세금계산서 짝이 없는 거래. 급여, 세금, 이체, 카드대금, 보증금, 출자는 뺌']],
    ['이체 요청', ['매월 25일 자금 집행일(휴일이면 전 영업일)에 나라스페이스 자금팀이 이체할 건을 달별로 모음. 요청일은 18일(휴일이면 전 영업일)', '세금계산서 탭의 미지급, 지급 예정 건과 자금계획의 계좌이체 고정비, 예정일이 그 달인 보증금, 미지급금, 출자 약정이 자동으로 들어옴. 법인카드, 월세 자동이체, 급여, 세금은 넣지 않음', '줄을 누르면 고치기와 빼기. 금액, 내용, 근거는 그 달만, 받는 곳, 은행, 계좌번호는 다음 달에도 그대로 씀. 계좌가 비어 있으면 확인 필요', '메일 초안을 누르면 유선열 대표님 앞 초안이 비용집계표 엑셀과 함께 내 임시보관함에 저장되고 보내지는 않음. 대표님이 모회사 자금팀에 전달. 세금계산서 원본 파일이 있으면 같이 첨부. 요청일 아침에는 예약 작업이 같은 초안을 만들어 두고 알림 메일을 보냄', '초안을 보내면 그 줄은 요청함으로 바뀌고, 이체 완료로 바꾼 세금계산서 줄은 세금계산서 탭에서도 지급 완료']],
    ['비품', ['사무실 비품 구매 목록. 상태는 후보, 주문함, 받음', '금액이 있는 비품은 자금계획에 한 번 지출로 들어가고, 금액, 살 달, 산 날짜, 결제 수단을 고치면 계획 항목도 같이 바뀜. 산 날짜가 있으면 그 달, 없으면 살 달', '금액이 비어 있으면 계획에 넣지 않음. 비품을 지우면 계획 항목도 지워짐', '자금계획 표에서 비품 항목의 고치기를 누르면 비품 편집 창이 열림', '아직 안 산 것은 후보 상태 합계']],
    ['저장 위치', '내 OneDrive SPACE WORKS/data/cash. 대표님 두 분은 보기만 가능'],
  ],
};
