/* UNIVERSE WORKS — 조건 단추 줄(2026-12-28). 표 위에 늘 보이는 조건 단추, 초기화, 검색, 정렬과 누르면 열리는 판(폰은 아래에서 올라오는 시트).
   filt.js(접히는 필터)와 따로 둔다. 딜소싱에서 조건이 셋 이상인 화면이 쓴다(tgt, round, radar, pe, delist, lowpbr, sector, si, cvc, events). 다른 화면은 CD[id]를 걸고 cdBar(id, 검색 칸)를 그리면 된다.
   CD[id] = { v: () => 상태 객체, defs: [조건], sort: 조건(없어도 됨), n: (조건, 값) => 그 조건만 이 값으로 바꿨을 때의 결과 수, on: () => 초기화를 보일지, reset: () => 모두 풀기, apply: () => 저장하고 목록 다시 그리기 }
   조건 = { f: 상태 이름, l: 이름, o: [[값, 항목 이름, 짧은 이름]], ok: (값) => (x) => 맞는지, multi: 여러 개 고르기(값을 쉼표로 이음), num: { pre: 값 앞 글자, unit: 단위 } 숫자 직접 설정 }
   상태 값은 모두 글자이고 빈 글자가 '안 고름'
   더 쓸 수 있는 것(딜소싱 나머지 화면, 12/28)
   - 조건: z 상태에서 '안 고름'을 뜻하는 값('all' 등), bool 상태가 참거짓, get(상태)와 set(상태, 값) 직접 읽고 쓰기, d 처음 값(초기화하면 이 값, 없으면 빈 글자), num은 배열도 됨(금액과 이익률), and 여러 개를 모두 만족(cdMore)
   - CD[id]: cnt () => 지금 결과 수(자료가 없으면 null). n을 안 주면 그 조건만 잠깐 바꿔 cnt로 세므로 판의 수와 고른 뒤 결과 수가 늘 같다. on과 reset도 안 주면 처음 값과 비교하고 처음 값으로 되돌린다
   - row 조건 줄 위에 늘 보이는 분류 줄(cdRow, 기술성장기업 산업 줄 모양), self: apply가 cdDraw까지 부름. defs, sort, row는 get으로 걸면 자료나 보기에 따라 바뀐다 */
const CD = {};
// 스페이스테크 › 기업의 상장, 딜(space.js spView)은 같은 화면 코드를 쓰지만 전 필터(filt.js) 그대로 둔다
const cdUse = () => typeof spView === 'undefined' || !spView;
const CD_P = { id: '', f: '', el: null, off: null }; // 지금 열린 판
const cdDef = (id, f) => (f === 'sort' ? CD[id]?.sort : CD[id]?.defs.find((d) => d.f === f));
// 조건의 지금 값(글자)과 쓰기
const cdGet = (d, s) => (d.get ? d.get(s) : d.bool ? (s[d.f] ? '1' : '') : s[d.f] == null || s[d.f] === d.z ? '' : s[d.f]);
const cdSet = (d, s, v) => { if (d.set) d.set(s, v); else s[d.f] = d.bool ? v === '1' : v || d.z || ''; };
// 그 조건만 v로 바꿨을 때의 결과 수. 상태를 잠깐 바꿔 세고 되돌린다
function cdCount(c, d, v) {
  if (c.n) return c.n(d, v);
  const s = c.v(), o = { ...s };
  try { cdSet(d, s, d.and ? [...new Set([...cdVals(d, cdGet(d, s)), v])].join(',') : v); return c.cnt(); } finally { Object.assign(s, o); }
}
const cdOn = (c) => (c.on ? c.on() : !!c.v().q?.trim() || c.defs.some((d) => cdGet(d, c.v()) !== (d.d || '')));
function cdReset(id) {
  const c = CD[id]; if (c.reset) { c.reset(); return; }
  c.v().q = ''; c.defs.forEach((d) => cdSet(d, c.v(), d.d || ''));
  const q = document.querySelector(`[data-cd-bar="${id}"] .cd-q input`); if (q) q.value = '';
}
// 표 머리와 목록 위에 쓰는 결과 수. 거르면 파란색
const cdCnt = (id, unit = '곳') => { const n = CD[id].cnt(); return n == null ? '' : `<span class="cd-n${cdOn(CD[id]) ? ' on' : ''}">${n.toLocaleString('ko-KR')}${unit}</span>`; };
// 켜고 끄는 조건 여럿을 단추 하나로: [[상태 이름, 항목 이름, 켠 값, 끈 값]]. 고른 것을 모두 만족해야 남는다
const cdMore = (items, d) => ({ f: 'more', l: '추가 조건', multi: true, and: true, d, o: items.map(([f, l]) => [f, l]),
  get: (s) => items.filter(([f, , on = '1']) => s[f] === on).map(([f]) => f).join(','),
  set: (s, v) => { const l = v.split(','); items.forEach(([f, , on = '1', off = '']) => { s[f] = l.includes(f) ? on : off; }); } });
// 매출, 영업이익, 매출 성장: 상태 값은 filt.js ffOk와 같다(rev '300', op 'a:10'이나 'm:5', gr '20')
const cdWon = (n) => `${n.toLocaleString('ko-KR')}억 이상`;
const cdRev = (l = '매출') => ({ f: 'rev', l, num: { pre: '', unit: '억 이상' }, o: [50, 100, 200, 300, 500, 1000, 3000].map((n) => [String(n), cdWon(n)]) });
const cdOp = () => ({ f: 'op', l: '영업이익', num: [{ pre: 'a:', unit: '억 이상', l: '금액', neg: true }, { pre: 'm:', unit: '% 이상', l: '이익률', neg: true }], o: [...[0, 10, 20, 50, 100, 300].map((n) => [`a:${n}`, cdWon(n)]), ...[5, 10, 20].map((n) => [`m:${n}`, `이익률 ${n}% 이상`])] });
const cdGr = () => ({ f: 'gr', l: '매출 성장', num: { pre: '', unit: '% 이상', neg: true }, o: [0, 10, 20, 30, 50, 100].map((n) => [String(n), `${n}% 이상`]) });
const cdVals = (d, v) => (!v ? [] : d.multi ? String(v).split(',') : [v]);
const cdNums = (d) => (d.num ? [].concat(d.num) : []);
const cdNumAt = (d, v) => cdNums(d).findIndex(({ pre }) => String(v).startsWith(pre) && String(v).length > pre.length && Number.isFinite(+String(v).slice(pre.length))); // 몇 번째 직접 설정 칸의 값인지
const cdNumOf = (d, v) => { const i = cdNumAt(d, v); return i < 0 ? null : +String(v).slice(cdNums(d)[i].pre.length); };
const cdKnown = (d, v) => d.o.some(([x]) => x === v);
// 저장해 둔 값에서 지금 없는 항목을 뺀다
const cdClean = (d, v) => cdVals(d, v).filter((x) => cdKnown(d, x) || cdNumOf(d, x) != null).join(',');
// 고른 조건에 모두 맞는지(한 조건 안에서 여러 개는 하나라도 맞으면 됨)
function cdTest(defs, s) {
  const l = defs.filter((d) => s[d.f]).map((d) => cdVals(d, s[d.f]).map((v) => d.ok(v)));
  return (x) => l.every((fs) => fs.some((f) => f(x)));
}
const cdName = (d, v) => d.o.find(([x]) => x === v)?.[1] ?? (cdNumOf(d, v) != null ? `${d.num.length && cdNumAt(d, v) ? `${d.num[cdNumAt(d, v)].l} ` : ''}${cdNumOf(d, v).toLocaleString('ko-KR')}${cdNums(d)[cdNumAt(d, v)].unit}` : '');
// 단추에 보일 값: 하나면 항목 이름, 둘 이상이면 '시리즈C 외 1'
function cdFace(d, v) {
  const l = cdVals(d, v); if (l.length < 2) return l.length ? cdName(d, l[0]) : '';
  const o = d.o.find(([x]) => x === l[0]); return `${o[2] || o[1]} 외 ${l.length - 1}`;
}
const cdBtn = (id, d, v, sort) => { const t = cdFace(d, v), open = CD_P.id === id && CD_P.f === d.f;
  return `<button type="button" class="cd-b${sort ? ' cd-sort' : t ? ' on' : ''}" data-cd="${esc(id)}:${d.f}" aria-haspopup="dialog" aria-expanded="${open}"${sort ? ` aria-label="정렬 ${esc(t)}"` : ''}>${sort ? esc(t || d.l) : `${esc(d.l)}${t ? ` <b>${esc(t)}</b>` : ''}`}${ico('right', 'sm')}</button>`; };
function cdSetHtml(id) {
  const c = CD[id], s = c.v();
  return c.defs.map((d) => cdBtn(id, d, cdGet(d, s))).join('') + (cdOn(c) ? `<button type="button" class="cd-rst" data-cd-rst="${esc(id)}">초기화</button>` : '');
}
// 폰(2027-01-01): 조건 단추는 접어 두고 검색 칸 옆 '필터' 단추로 편다. 접혀 있어도 고른 조건 단추와 초기화는 보인다(cond.css). 펼침은 이 창에서만 기억
const CD_OPEN = new Set();
const cdOnN = (c) => c.defs.filter((d) => cdFace(d, cdGet(d, c.v()))).length;
const cdTglIn = (id) => { const n = cdOnN(CD[id]); return `필터${n ? `<b>${n}</b>` : ''}`; };
const cdTgl = (id) => `<button type="button" class="cd-tgl" data-cd-tgl="${esc(id)}" aria-expanded="${CD_OPEN.has(id)}"${CD[id].defs.length ? '' : ' hidden'}>${cdTglIn(id)}</button>`;
const cdSortHtml = (id) => { const d = CD[id].sort; return d ? cdBtn(id, d, cdGet(d, CD[id].v()), true) : ''; };
// 조건 줄 전체. 검색 칸은 화면이 준 id로 그리고 입력 처리도 화면이 한다. end는 정렬 뒤에 붙일 것(행사 새로고침)
const cdBar = (id, q, end = '') => `<div class="cd-bar${CD_OPEN.has(id) ? ' open' : ''}" data-cd-bar="${esc(id)}"><div class="cd-set" role="group" aria-label="조건">${cdSetHtml(id)}</div><div class="cd-end"><label class="cd-q">${ico('search', 'sm')}<input type="search" id="${q.id}" placeholder="${esc(q.ph)}" value="${esc(q.v)}" autocomplete="off" aria-label="검색"></label>${cdTgl(id)}<span class="cd-srt">${cdSortHtml(id)}</span>${end}</div></div>`;
// 늘 보이는 분류 줄(CD[id].row): 이름과 그 분류를 골랐을 때의 결과 수. 첫 단추는 전체
function cdRowIn(id) {
  const c = CD[id], d = c.row, l = cdVals(d, cdGet(d, c.v()));
  return [['', d.all || '전체'], ...d.o].map(([v, t]) => { const on = v ? l.includes(v) : !l.length, n = cdCount(c, d, v);
    return `<button type="button" data-cd-rv="${esc(v)}" class="${on ? 'on' : ''}" aria-pressed="${on}">${esc(t)}${n == null ? '' : `<span>${n.toLocaleString('ko-KR')}</span>`}</button>`; }).join('');
}
const cdRow = (id) => `<div class="tg-inds"><div class="tg-indr" role="group" aria-label="${esc(CD[id].row.l)}" data-cd-row="${esc(id)}">${cdRowIn(id)}</div></div>`;
function cdRowDraw(id) {
  const r = document.querySelector(`[data-cd-row="${id}"]`); if (!r) return;
  const f = r.contains(document.activeElement) ? document.activeElement.dataset.cdRv : null, h = cdRowIn(id);
  if (r.dataset.h === h) return;
  r.innerHTML = h; r.dataset.h = h; r._fit?.(); // 고른 분류가 가운데로(app.js segFit)
  if (f != null) [...r.children].find((b) => b.dataset.cdRv === f)?.focus({ preventScroll: true });
}
const cdAt = (id, f) => document.querySelector(`[data-cd="${id}:${f}"]`);
// 단추만 다시 그린다(검색 칸은 그대로 두어 치던 글자가 안 끊긴다). 열린 판의 수도 맞춘다
function cdDraw(id) {
  if (CD[id].row) cdRowDraw(id);
  const b = document.querySelector(`[data-cd-bar="${id}"]`); if (!b) return;
  const f = b.contains(document.activeElement) ? document.activeElement.dataset.cd : '';
  b.querySelector('.cd-set').innerHTML = cdSetHtml(id); b.querySelector('.cd-srt').innerHTML = cdSortHtml(id);
  const tg = b.querySelector('.cd-tgl'); if (tg) { tg.innerHTML = cdTglIn(id); tg.hidden = !CD[id].defs.length; }
  if (f) b.querySelector(`[data-cd="${f}"]`)?.focus({ preventScroll: true });
  if (CD_P.id === id) { cdFill(); cdPlace(); }
}

/* ---------- 판 ---------- */
const CD_CHK = '<svg class="i sm cd-ck" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
function cdFill() {
  const { id, f, el } = CD_P, c = CD[id], d = cdDef(id, f); if (!d) { cdClose(false); return; } // 보기가 바뀌어 없어진 조건
  const v = cdGet(d, c.v()), l = cdVals(d, v), sort = f === 'sort';
  const a = document.activeElement, at = el.contains(a) ? a.dataset.cdV : null;
  el.querySelector('.cd-list').innerHTML = d.o.map(([x, t]) => {
    const on = l.includes(x), n = sort ? null : cdCount(c, d, x), dis = n === 0 && !on;
    return `<div class="cd-o${on ? ' on' : ''}" role="option" tabindex="-1" data-cd-v="${esc(x)}" aria-selected="${on}"${dis ? ' aria-disabled="true"' : ''}><span class="cd-t">${esc(t)}</span>${n == null ? '' : `<span class="cd-c">${n.toLocaleString('ko-KR')}</span>`}${CD_CHK}</div>`;
  }).join('');
  const cus = l.length && !cdKnown(d, l[0]) ? cdNumAt(d, l[0]) : -1;
  el.querySelectorAll('.cd-num').forEach((num, k) => { num.classList.toggle('on', k === cus); const i = num.querySelector('input'); if (i !== a) i.value = k === cus ? cdNumOf(d, l[0]) : ''; });
  el.querySelector('.cd-foot').hidden = sort || !v;
  if (at != null) [...el.querySelectorAll('.cd-o')].find((o) => o.dataset.cdV === at)?.focus({ preventScroll: true });
}
// PC: 단추 바로 아래. 화면 오른쪽을 넘거나 정렬이면 단추 오른쪽 끝에 맞추고, 아래가 좁으면 판 안에서 넘긴다
function cdPlace() {
  const { id, f, el } = CD_P; if (!el) return;
  const b = cdAt(id, f); if (!b || !b.getClientRects().length) { cdClose(false); return; }
  if (cdPhone()) { el.style.cssText = ''; return; }
  const r = b.getBoundingClientRect(), w = el.offsetWidth, W = document.documentElement.clientWidth, H = innerHeight;
  if (r.bottom < 0 || r.top > H) { cdClose(false); return; }
  const right = f === 'sort' || r.left + w > W - 16, top = Math.min(r.bottom + 6, H - 240);
  el.style.left = `${Math.max(16, right ? r.right - w : r.left)}px`; el.style.top = `${Math.max(16, top)}px`; el.style.maxHeight = `${H - Math.max(16, top) - 16}px`;
}
const cdPhone = () => matchMedia('(max-width: 760px)').matches;
function cdOpen(id, f) {
  if (CD_P.el) { const same = CD_P.id === id && CD_P.f === f; cdClose(same); if (same) return; }
  const d = cdDef(id, f); if (!d) return;
  const w = document.createElement('div'); w.className = 'cd-wrap';
  w.innerHTML = `<div class="cd-pan" role="dialog" tabindex="-1" aria-label="${esc(d.l)}"${cdPhone() ? ' aria-modal="true"' : ''}><h3>${esc(d.l)}</h3><div class="cd-list" role="listbox" aria-label="${esc(d.l)}"${d.multi ? ' aria-multiselectable="true"' : ''}></div>
    ${cdNums(d).map((m) => `<label class="cd-num"><span>${m.l ? `${esc(m.l)} ` : ''}직접 설정</span><input type="text" inputmode="${m.neg ? 'text' : 'decimal'}" autocomplete="off" aria-label="${esc(m.l || d.l)} 직접 설정"><span>${esc(m.unit)}</span></label>`).join('')}<div class="cd-foot"><button type="button" class="cd-clr">초기화</button></div></div>`;
  document.body.appendChild(w);
  Object.assign(CD_P, { id, f, el: w.firstElementChild, off: cdPhone() && typeof pushLayer === 'function' ? pushLayer(() => { CD_P.off = null; cdClose(); }, () => { CD_P.off = null; cdClose(false); }) : null });
  cdFill(); cdPlace(); if (!CD_P.el) return;
  cdAt(id, f).setAttribute('aria-expanded', 'true');
  (CD_P.el.querySelector('.cd-o.on') || CD_P.el.querySelector('.cd-o:not([aria-disabled])') || CD_P.el).focus({ preventScroll: true });
}
// back: 단추로 포커스를 되돌릴지(다른 곳을 눌러 닫을 때는 누른 쪽을 따름)
function cdClose(back = true) {
  const { id, f, el, off } = CD_P; if (!el) return;
  Object.assign(CD_P, { id: '', f: '', el: null, off: null });
  el.parentElement.remove(); off?.();
  const b = cdAt(id, f); b?.setAttribute('aria-expanded', 'false');
  if (back) b?.focus({ preventScroll: true });
}
function cdPut(v, close) {
  const { id, f } = CD_P, c = CD[id];
  cdSet(cdDef(id, f), c.v(), v);
  if (close) cdClose();
  if (!c.self) cdDraw(id);
  c.apply();
}
function cdPick(o) {
  if (!o || o.getAttribute('aria-disabled') === 'true') return;
  const { id, f } = CD_P, d = cdDef(id, f), v = o.dataset.cdV, cur = cdVals(d, cdGet(d, CD[id].v()));
  if (f === 'sort') { cdPut(v, true); return; }
  if (!d.multi) { cdPut(cur[0] === v ? '' : v, true); return; } // 고른 것을 다시 누르면 풀림
  cdPut(d.o.map(([x]) => x).filter((x) => (x === v) !== cur.includes(x)).join(','), false);
}
function cdNumPut(inp, close) {
  const d = cdDef(CD_P.id, CD_P.f), t = inp.value.replace(/[−－]/g, '-').replace(/[^\d.-]/g, ''), n = t === '' ? null : +t;
  if (n != null && !Number.isFinite(n)) { inp.value = ''; return; }
  const at = [...CD_P.el.querySelectorAll('.cd-num input')].indexOf(inp);
  const v = n == null ? '' : cdNums(d)[at].pre + n, cur = cdGet(d, CD[CD_P.id].v());
  if (n == null && (!cur || cdKnown(d, cur) || cdNumAt(d, cur) !== at)) { if (close) cdClose(); return; } // 비워 둔 채 나가면 고른 항목은 그대로
  if (v === cur) { if (close) cdClose(); return; }
  cdPut(v, close);
}

document.addEventListener('click', (ev) => {
  const b = ev.target.closest?.('[data-cd]'); if (b) { const i = b.dataset.cd.lastIndexOf(':'); cdOpen(b.dataset.cd.slice(0, i), b.dataset.cd.slice(i + 1)); return; }
  const tg = ev.target.closest?.('[data-cd-tgl]');
  if (tg) { const id = tg.dataset.cdTgl, on = !CD_OPEN.has(id); if (on) CD_OPEN.add(id); else CD_OPEN.delete(id); tg.setAttribute('aria-expanded', on); tg.closest('.cd-bar').classList.toggle('open', on); return; }
  const r = ev.target.closest?.('[data-cd-rst]');
  if (r) { const id = r.dataset.cdRst; cdReset(id); if (!CD[id].self) cdDraw(id); CD[id].apply(); document.querySelector(`[data-cd-bar="${id}"] .cd-b`)?.focus({ preventScroll: true }); return; }
  const w = ev.target.closest?.('[data-cd-rv]');
  if (w) {
    const id = w.closest('[data-cd-row]').dataset.cdRow, c = CD[id], d = c.row, v = w.dataset.cdRv, cur = cdVals(d, cdGet(d, c.v()));
    cdSet(d, c.v(), d.multi && v ? d.o.map(([x]) => x).filter((x) => (x === v) !== cur.includes(x)).join(',') : v);
    if (!c.self) cdDraw(id);
    c.apply(); return;
  }
  if (!CD_P.el || !CD_P.el.parentElement.contains(ev.target)) return;
  if (ev.target === CD_P.el.parentElement) { cdClose(); return; } // 폰: 어두운 바탕
  if (ev.target.closest('.cd-clr')) { cdPut('', false); CD_P.el?.querySelector('.cd-o:not([aria-disabled])')?.focus({ preventScroll: true }); return; }
  cdPick(ev.target.closest('.cd-o'));
});
// PC: 판 바깥을 누르면 닫고, 누른 곳이 포커스를 안 받는 자리면 단추로 되돌린다
document.addEventListener('pointerdown', (ev) => {
  if (!CD_P.el || CD_P.el.parentElement.contains(ev.target) || ev.target.closest?.(`[data-cd="${CD_P.id}:${CD_P.f}"]`)) return;
  const { id, f } = CD_P, a = document.activeElement; if (a?.matches('.cd-num input')) cdNumPut(a, false); // 숫자를 치고 바깥을 눌러도 반영
  cdClose(false);
  setTimeout(() => { if (!CD_P.el && document.activeElement === document.body) cdAt(id, f)?.focus({ preventScroll: true }); });
}, true);
document.addEventListener('change', (ev) => { if (CD_P.el && ev.target.matches?.('.cd-num input')) cdNumPut(ev.target, false); });
document.addEventListener('keydown', (ev) => {
  if (!CD_P.el || ev.isComposing) return;
  const { el } = CD_P, a = document.activeElement, k = ev.key;
  if (k === 'Escape') { ev.preventDefault(); ev.stopPropagation(); cdClose(); return; }
  if (!el.contains(a)) return;
  if (a.matches('.cd-num input') && k === 'Enter') { ev.preventDefault(); cdNumPut(a, true); return; }
  const go = [...el.querySelectorAll('.cd-o:not([aria-disabled]), .cd-num input')], i = go.indexOf(a);
  if ((k === 'Enter' || k === ' ') && a.matches('.cd-o')) { ev.preventDefault(); cdPick(a); return; }
  const to = k === 'ArrowDown' ? go[(i + 1) % go.length] : k === 'ArrowUp' ? go[(i - 1 + go.length) % go.length] : a.matches('input') ? null : k === 'Home' ? go[0] : k === 'End' ? go[go.length - 1] : null;
  if (to) { ev.preventDefault(); to.focus(); return; }
  if (k === 'Tab') { // 판 안에서만 돈다: 항목(하나) → 직접 설정 → 초기화
    const t = [el.querySelector('.cd-o.on') || el.querySelector('.cd-o:not([aria-disabled])'), ...el.querySelectorAll('.cd-num input'), el.querySelector('.cd-foot:not([hidden]) .cd-clr')].filter(Boolean);
    const j = t.findIndex((x) => x === a || (x.matches('.cd-o') && a.matches('.cd-o')));
    ev.preventDefault(); t[(j + (ev.shiftKey ? -1 : 1) + t.length) % t.length]?.focus();
  }
}, true);
window.addEventListener('hashchange', () => cdClose(false));
window.addEventListener('resize', () => cdPlace());
document.addEventListener('scroll', (ev) => { if (CD_P.el && !cdPhone() && !CD_P.el.contains(ev.target)) cdPlace(); }, true);
