/* UNIVERSE WORKS — 사후관리 › 손상 검토(#aftercare/co/<id>/imp, 2026-12-30). 계산은 ac_imp_engine.js(AIE), 틀과 저장은 ac.js, 파일 올리기는 ac_use.js auUp, 접두어 ai
   검토 하나를 골라 보고 칸마다 고친다. 숫자로 본 신호는 '검토 필요'까지만 띄우고 결론은 사람이 고른다. 근거는 안내(aftercare.json) trouble-2～4
   저장할 때 계산값(rec, loss, pct)을 같이 남긴다. 신호(hit)는 새 검토, 신호, 결론을 저장할 때만 새로 남겨, 뒤늦게 들어온 재무에서 새 신호가 보이면 sum이 다시 알린다 */
var AC_TABS = window.AC_TABS || (window.AC_TABS = {});

const aiV = { id: '', all: false, ...(viewGet('ac.imp', null) || {}) };
const aiSet = (v) => { Object.assign(aiV, v); viewSet('ac.imp', { id: aiV.id, all: aiV.all }); };
const aiW = (n) => (AIE.isN(n) ? `${acInt(n)}원` : acNa());
const aiB = (act, t, o = {}) => `<button type="button" class="${o.cls || 'btn sm'}" data-ai="${act}"${o.id != null ? ` data-id="${esc(o.id)}"` : ''}${o.on != null ? ` aria-pressed="${o.on}"` : ''}>${o.ico ? ico(o.ico, 'sm') : ''}${esc(t)}</button>`;
const aiLv = (c) => ({ '손상 없음': 'ok', '손상 인식': 'bad' })[c] || 'warn';
const aiT = (v) => (String(v ?? '').trim() ? `<span class="ac-pre">${esc(v)}</span>` : '');
const aiFund = (co) => (typeof acFund === 'function' ? acFund(co) : null);

/* ---------- 그리기 ---------- */
function aiRender(host, co, api) {
  const L = AIE.list(co), rv = L.find((x) => x.id === aiV.id) || L[L.length - 1] || null, past = !!rv && rv !== L[L.length - 1];
  const R = AIE.review(co, rv || {}, api.fund);
  if (past) aiPast(R, rv);
  host.innerHTML = `<div class="ai">${rv ? aiTop(R, rv, past) : acCard('손상 검토', acEmpty('검토 기록 없음', aiB('new', '새 검토', { cls: 'btn primary', ico: 'plus' })), acBtn('ref', '근거', { id: 'trouble-3' }))}${aiSig(R, rv, past)}${rv ? aiRec(R, rv, co) + aiMeet(rv) + aiCmp(R, rv, AIE.prevOf(co, rv)) : ''}${L.length > 1 ? aiList(L, rv) : ''}</div>`;
  host.firstElementChild.addEventListener('click', (e) => { const b = e.target.closest('[data-ai]'); if (b) aiClick(b.dataset.ai, b.dataset.id || '', co, api, rv, R); });
}
// 지난 검토는 저장할 때의 신호와 계산값으로 본다
function aiPast(R, rv) {
  const h = new Set(String(rv.hit || '').split(',').filter(Boolean));
  R.sg.list.forEach((s) => { s.on = h.has(s.k) || s.m === 'y'; s.auto = null; }); R.sg.hits = R.sg.list.filter((s) => h.has(s.k)); R.sg.need = h.size > 0; R.tags = [];
  ['rec', 'loss', 'pct'].forEach((k) => { R[k] = rv[k] ?? null; }); R.state = rv.concl || (R.sg.need ? '검토 필요' : '결론 전');
}
function aiTop(R, rv, past) {
  const notes = [...R.warn.map((t) => [t, 'warn']), ...R.tags.map((t) => [t, ''])];
  if (R.sg.a) notes.unshift(['영업정지에 준하는 신호 있음. 보고 대상인지 확인', 'bad']);
  return acCard('손상 검토', `<div class="ac-pad"><p class="au-rate"><strong>${acD(rv.date) || '날짜 없음'}</strong>${acChip(R.state, aiLv(R.state))}${past ? acChip('지난 검토') : ''}</p>
    ${acKv([['장부금액', aiW(rv.book)], ['회수가능액', aiW(R.rec)], ['손상 금액', R.loss == null ? acNa('계산 안 됨') : aiW(R.loss)], ['손상 비율', R.pct == null ? acNa('계산 안 됨') : AIE.pctT(R.pct)], ['검토자', esc(rv.who || '')], ['다음 검토일', acD(rv.next) ? (past ? acD(rv.next) : acDueHtml({ due: rv.next })) : ''], ['회사 설립일', acD(rv.est)], ['자본금', AIE.isN(rv.cap) ? aiW(rv.cap) : '']])}
    <h3 class="ac-h3">판단 이유</h3><p class="ac-p">${aiT(rv.reason) || acNa()}</p>
    ${notes.length ? `<h3 class="ac-h3">확인할 것</h3><ul class="au-iss">${notes.map(([t, l]) => `<li class="${l}">${esc(t)}</li>`).join('')}</ul>` : ''}</div>`,
  `${acBtn('ref', '근거', { id: 'trouble-3' })}${R.sg.a ? acBtn('ref', '보고 기준', { id: 'trouble-4' }) : ''}${aiB('base', '고치기', { ico: 'pen' })}${aiB('concl', '결론')}${aiB('new', '새 검토', { ico: 'plus' })}`);
}
// 신호: 해당하는 것과 숫자로 본 것만 먼저, 전체는 단추로
function aiSig(R, rv, past) {
  const S = R.sg.list, on = S.filter((s) => s.on || (s.auto && s.auto.v != null)), l = aiV.all ? S : on;
  const mark = (s) => (s.m === 'y' ? acChip('있음', 'bad') : s.m === 'n' ? acChip('없음', 'ok') : s.on ? acChip('검토 필요', 'warn') : s.auto?.v === false ? '<span>숫자로는 해당 없음</span>' : acNa('확인 전'));
  const rows = l.map((s) => [esc(s.t), esc(AIE.GRP[s.g]), mark(s), s.auto?.why ? esc(s.auto.why) : '', aiT(rv?.note?.[s.k])]);
  return acCard('부실 신호', `<div class="ac-pad"><div class="seg au-f" role="group" aria-label="보기">${[['', `확인된 것 ${on.length}`], ['1', `전체 ${S.length}`]].map(([k, t]) => { const o = !!k === aiV.all; return `<button type="button" data-ai="all" data-id="${k}" class="${o ? 'on' : ''}" aria-pressed="${o}">${t}</button>`; }).join('')}</div>
    ${rows.length ? acTable([['신호', 'ac-w2'], ['구분', 'ac-w15'], ['확인'], ['재무 숫자', 'ac-w2'], ['메모', 'ac-w2']], rows) : '<p class="ac-p ac-na">해당하는 신호 없음</p>'}</div>`,
  `${acBtn('ref', '근거', { id: 'trouble-2' })}${rv ? aiB('sig', past ? '고치기' : '신호 점검', { ico: 'pen' }) : ''}`);
}
function aiRec(R, rv, co) {
  const inv = co.inv || {}, m = rv.m, r = rv.round || {}, n = rv.nav || {}, use = { round: [['거래일', acD(r.date)], ['거래', esc(r.name || '')], ['주당 가격', aiW(r.price)], ['보유 주식 수', AIE.isN(r.shares ?? inv.shares) ? `${acInt(r.shares ?? inv.shares)}주` : ''], ['거래 확인', esc(r.ok || '')]], nav: [['기준일', acD(n.asof)], ['순자산', aiW(n.equity)], ['지분율', acPct(n.stake ?? inv.stake)]], direct: [['회수가능액', aiW(rv.direct)]] }[m] || [];
  const foot = [R.miss && m ? `${R.miss} 미입력` : '', R.cut ? `계산값 ${acInt(R.raw)}원, 취득원가까지만 반영` : ''].filter(Boolean).map((t) => `<p class="ac-p ac-warn">${esc(t)}</p>`).join('');
  return acCard('회수가능액', m ? `<div class="ac-pad">${acKv([['계산 방법', AIE.METH[m] || ''], ...use])}${foot}<h3 class="ac-h3">근거</h3><p class="ac-p">${aiT(rv.why) || acNa()}</p></div>` : acEmpty('회수가능액 미입력', aiB('rec', '입력', { cls: 'btn primary', ico: 'plus' })), m ? aiB('rec', '고치기', { ico: 'pen' }) : '');
}
function aiMeet(rv) {
  const m = rv.meet || {}, fs = Array.isArray(rv.files) ? rv.files : [];
  return acCard('회의 기록과 자료', `<div class="ac-pad">${acKv([['회의일', acD(m.date)], ['참석자', esc(m.who || '')]])}<h3 class="ac-h3">회의 내용</h3><p class="ac-p">${aiT(m.t) || acNa()}</p><h3 class="ac-h3">자료</h3>${fs.length ? `<ul class="ai-fs">${fs.map((f) => `<li>${acFile(f.path)}</li>`).join('')}</ul>` : `<p class="ac-p">${acNa('없음')}</p>`}</div>`, `${aiB('file', '파일 올리기', { ico: 'upload' })}${aiB('meet', '고치기', { ico: 'pen' })}`);
}
function aiCmp(R, rv, prev) {
  if (!prev) return '';
  const c = AIE.compare({ ...rv, rec: R.rec, loss: R.loss, pct: R.pct, hit: R.sg.hits.map((s) => s.k) }, prev), v = (k, x) => (x == null || x === '' ? acNa('없음') : k === 'pct' ? AIE.pctT(x) : AIE.isN(x) ? aiW(x) : esc(x));
  const rows = c.rows.map((r) => [r.t, v(r.k, r.a), v(r.k, r.b), r.k === 'concl' ? (r.a === r.b ? '같음' : '바뀜') : r.d == null ? acNa('없음') : r.k === 'pct' ? `${acInt(Math.round(r.d * 1000) / 10)}%p` : `${r.d > 0 ? '+' : ''}${acInt(r.d)}원`]);
  rows.push(['새로 생긴 신호', '', esc(c.add.join(', ')) || acNa('없음'), ''], ['없어진 신호', esc(c.gone.join(', ')) || acNa('없음'), '', '']);
  return acCard('지난 검토와 비교', `<div class="ac-pad">${acTable([['항목'], [acD(prev.date) || '지난 검토'], [acD(rv.date) || '이번 검토'], ['차이']], rows)}</div>`);
}
const aiList = (L, rv) => acCard('검토 기록', `<div class="ac-pad">${acTable([['검토일'], ['검토자'], ['장부금액'], ['회수가능액'], ['손상 금액'], ['손상 비율'], ['결론']], L.slice().reverse().map((x) => [aiB('pick', yymd(x.date || '') || '날짜 없음', { id: x.id, cls: `ac-lnk${x === rv ? ' ai-on' : ''}`, on: x === rv }), esc(x.who || '') || acNa(), aiW(x.book), aiW(x.rec), aiW(x.loss), x.pct == null ? acNa() : AIE.pctT(x.pct), acChip(x.concl || '결론 전', aiLv(x.concl))]))}</div>`);

/* ---------- 고치기 ---------- */
// 저장: 검토 하나를 고치고 계산값을 새로 남긴다. hit는 sig일 때만
const aiSave = (api, id, fn, msg, sig) => api.save((c) => {
  const x = c.imp.find((y) => y.id === id); if (!x) throw new Error('다른 분이 지운 검토입니다');
  fn(x); const r = AIE.review(c, x, null); Object.assign(x, { rec: r.rec, loss: r.loss, pct: r.pct }); if (sig) x.hit = AIE.hitOf(c, x);
}, msg);
const aiNext = (d, fund) => { const fy = +fund?.fy || 12, e = AIE.fyEnd(d, fy); return e > d ? e : AIE.fyEnd(AIE.addM(d, 12), fy); };
const aiRound = (n) => (n == null ? null : Math.round(n));
async function aiClick(a, id, co, api, rv, R) {
  if (a === 'pick') { aiSet({ id }); api.redraw(); scrollTo(0, 0); } else if (a === 'all') { aiSet({ all: !!id }); api.redraw(); } else if (a === 'new' || a === 'base') {
    const nw = a === 'new', L = AIE.list(co), p = L[L.length - 1], x = nw ? { date: api.today, who: api.me, est: p?.est || '', cap: p?.cap ?? null, book: AIE.bookOf(co, p), next: aiNext(api.today, api.fund) } : rv;
    api.form(nw ? '새 검토' : '검토 고치기', [{ k: 'date', l: '검토일', t: 'date', req: true, half: true }, { k: 'who', l: '검토자', req: true, half: true }, { k: 'book', l: '장부금액(원)', t: 'num', req: true, half: true }, { k: 'cap', l: '자본금(원, 재무에 없을 때)', t: 'num', half: true }, { k: 'est', l: '회사 설립일', t: 'date', half: true }, { k: 'next', l: '다음 검토일', t: 'date', half: true }], x, async (v) => {
      if (v.next && v.next <= v.date) throw Object.assign(new Error('다음 검토일이 검토일보다 빠릅니다'), { k: 'next' });
      const o = { ...v, book: Math.round(v.book), cap: aiRound(v.cap) };
      if (!nw) return aiSave(api, rv.id, (y) => Object.assign(y, o), '손상 검토 고침');
      const nid = uid(), was = aiV.id; aiSet({ id: nid });
      const ok = await api.save((c) => { const y = { id: nid, sig: {}, note: {}, m: '', lim: true, concl: '', reason: '', files: [], ...o }; y.hit = AIE.hitOf(c, y); c.imp.push(y); }, '손상 검토 추가');
      if (!ok) aiSet({ id: was }); return ok;
    }, nw ? null : { t: '지우기', fn: () => confirm('이 검토를 지울까요? 올린 파일은 팀 파일함에 남습니다.') && api.save((c) => { c.imp = c.imp.filter((y) => y.id !== rv.id); }, '손상 검토 지움') });
  } else if (a === 'sig') aiSigForm(co, api, rv, R);
  else if (a === 'rec') aiRecForm(co, api, rv);
  else if (a === 'concl') {
    api.form('결론', [{ k: 'concl', l: '결론', t: 'sel', o: [['', '결론 전'], ...AIE.CONCL.map((x) => [x, x])] }, { k: 'reason', l: '판단 이유', t: 'area', rows: 4 }], rv, (v) => {
      if (v.concl === '손상 인식' && !AIE.isN(R.rec)) throw Object.assign(new Error('회수가능액을 먼저 넣어 주세요'), { k: 'concl' });
      return aiSave(api, rv.id, (y) => Object.assign(y, v), `손상 검토 ${v.concl || '결론 전'}`, true);
    });
  } else if (a === 'meet') {
    const m = rv.meet || {};
    api.form('회의 기록', [{ k: 'date', l: '회의일', t: 'date', half: true }, { k: 'who', l: '참석자', half: true }, { k: 't', l: '회의 내용', t: 'area', rows: 6 }], m, (v) => aiSave(api, rv.id, (y) => { y.meet = { ...(y.meet || {}), ...v }; }, '손상 검토 회의 기록 고침'));
  } else if (a === 'file') {
    try { const f = await auUp(api, '손상 검토'); if (f) await aiSave(api, rv.id, (y) => { y.files = [...(y.files || []), f]; }, '손상 검토 자료 올림'); } catch (e) { toast(e.message || '파일을 올리지 못했습니다', { error: true }); }
  }
}
// 신호 점검 창: 신호마다 있음, 없음과 메모
function aiSigForm(co, api, rv, R) {
  const A = AIE.autos(co, rv), sel = (s) => `<select class="select" data-s="${s.k}" aria-label="${esc(s.t)}">${[['', A[s.k]?.v == null ? '확인 전' : A[s.k].v ? '숫자로 해당' : '숫자로는 없음'], ['y', '있음'], ['n', '없음']].map(([v, t]) => `<option value="${v}"${(rv.sig?.[s.k] || '') === v ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
  openSheet(`<h3>신호 점검</h3>${Object.entries(AIE.GRP).map(([g, t]) => `<h4 class="ac-h3">${esc(t)}</h4><ul class="ai-sg">${R.sg.list.filter((s) => s.g === g).map((s) => `<li><span>${esc(s.t)}${A[s.k]?.why ? `<small>${esc(A[s.k].why)}</small>` : ''}</span>${sel(s)}<input class="input" data-n="${s.k}" value="${esc(rv.note?.[s.k] || '')}" placeholder="메모" aria-label="${esc(s.t)} 메모" autocomplete="off"></li>`).join('')}</ul>`).join('')}
    <div class="ac-fact ai-sf"><button type="button" class="btn" data-rest>남은 것 모두 없음</button><button type="button" class="btn primary" data-go>저장</button></div>`, (el, close) => {
    // 숫자로 해당하는 신호는 사람이 하나씩 고르게 남긴다
    el.querySelector('[data-rest]').onclick = () => el.querySelectorAll('[data-s]').forEach((s) => { if (!s.value && A[s.dataset.s]?.v !== true) s.value = 'n'; });
    el.querySelector('[data-go]').onclick = async (e) => {
      const b = e.target, sig = {}, note = {}; b.disabled = true;
      el.querySelectorAll('[data-s]').forEach((s) => { if (s.value) sig[s.dataset.s] = s.value; }); el.querySelectorAll('[data-n]').forEach((s) => { const t = s.value.trim(); if (t) note[s.dataset.n] = t; });
      if (await aiSave(api, rv.id, (y) => { y.sig = sig; y.note = note; }, '부실 신호 점검', true)) close(); else b.disabled = false;
    };
  }, 'ac-wide');
}
// 회수가능액 창: 고른 방법의 칸만 보인다
function aiRecForm(co, api, rv) {
  const F = AIE.fin(co).last, r = rv.round || {}, n = rv.nav || {}, inv = co.inv || {};
  api.form('회수가능액', [{ k: 'm', l: '계산 방법', t: 'sel', o: Object.entries(AIE.METH) },
    { k: 'rdate', l: '거래일', t: 'date', half: true }, { k: 'rname', l: '거래', ph: '후속 라운드, 구주 거래', half: true }, { k: 'price', l: '주당 가격(원)', t: 'num', half: true }, { k: 'shares', l: '보유 주식 수', t: 'num', half: true }, { k: 'rok', l: '거래 확인', ph: '계약서, 주주명부' },
    { k: 'asof', l: '재무 기준일', t: 'date', half: true }, { k: 'equity', l: '순자산(원)', t: 'num', half: true, min: -1e16 }, { k: 'stake', l: '지분율(%)', t: 'num', half: true, max: 100 },
    { k: 'direct', l: '회수가능액(원)', t: 'num' }, { k: 'lim', l: '취득원가까지만 반영', t: 'check' }, { k: 'why', l: '근거', t: 'area', rows: 3 }],
  { m: rv.m || 'round', rdate: r.date, rname: r.name, price: r.price, shares: r.shares ?? inv.shares, rok: r.ok, asof: n.asof || F?.end, equity: n.equity ?? F?.eq, stake: n.stake ?? inv.stake, direct: rv.direct, lim: rv.lim !== false, why: rv.why }, (v) => {
    const x = { m: v.m, lim: v.lim, why: v.why };
    if (v.m === 'round') x.round = { date: v.rdate, name: v.rname, price: v.price, shares: v.shares, ok: v.rok }; else if (v.m === 'nav') x.nav = { asof: v.asof, equity: aiRound(v.equity), stake: v.stake }; else x.direct = aiRound(v.direct);
    const t = AIE.recover(co, { ...rv, ...x }).miss; if (t) throw Object.assign(new Error(`${t}: 값을 확인해 주세요`), { k: { '주당 가격': 'price', '보유 주식 수': 'shares', 순자산: 'equity', 지분율: 'stake', 회수가능액: 'direct' }[t] });
    return aiSave(api, rv.id, (y) => Object.assign(y, x), '회수가능액 고침');
  });
  const m = document.getElementById('acf-m'), by = { round: ['rdate', 'rname', 'price', 'shares', 'rok'], nav: ['asof', 'equity', 'stake'], direct: ['direct'] };
  const show = () => Object.entries(by).forEach(([k, l]) => l.forEach((f) => { document.getElementById(`acf-${f}`).closest('.field').hidden = k !== m.value; }));
  m.addEventListener('change', show); show();
}

/* ---------- 등록 ---------- */
function aiDemo(co, fund) {
  if (co.id !== 'demo') { co.imp = []; return; }
  const d = AIE.addM(today(), -5), sig = Object.fromEntries(AIE.SIG.filter((s) => s.g !== 'c').map((s) => [s.k, 'n']));
  const x = { id: `${co.id}-i1`, at: `${d}T10:00:00`, by: '예시', date: d, who: '예시 심사역', sig, note: {}, est: AIE.addM(d, -80), cap: null, book: co.inv.amount, m: 'round', round: { date: AIE.addM(d, -1), name: '후속 라운드', price: Math.round(co.inv.price * 1.2), shares: co.inv.shares, ok: '투자계약서' }, lim: true, why: '후속 투자자가 낸 주당 가격', concl: '손상 없음', reason: '신호 없음, 후속 라운드 가격이 취득가보다 높음', next: aiNext(d, fund), meet: { date: d, who: '예시 심사역, 예시 대표', t: '손상 신호 없음 확인' }, files: [] };
  const r = AIE.review(co, x, fund); Object.assign(x, { rec: r.rec, loss: r.loss, pct: r.pct, hit: '' }); co.imp = [x];
}
// 출자자 보고: 기간 끝(to)까지의 마지막 검토
function aiBrief(co, to) {
  const x = AIE.list(co).filter((y) => y.date && y.date <= to).pop();
  return x ? [['검토일', yymd(x.date)], ['결론', x.concl || '결론 전'], ['장부금액', acWon(x.book)], ['회수가능액', acWon(x.rec)], ['손상 금액', acWon(x.loss)]] : [['손상 검토', '기록 없음']];
}
AC_TABS.imp = {
  render: aiRender, sum: (co) => AIE.sum(co, today()), demo: aiDemo, brief: aiBrief,
  names: { date: '검토일', who: '검토자', sig: '신호', note: '메모', est: '설립일', cap: '자본금', book: '장부금액', m: '계산 방법', round: '최근 거래', nav: '순자산', direct: '회수가능액', lim: '취득원가 한도', why: '근거', concl: '결론', reason: '판단 이유', next: '다음 검토일', meet: '회의 기록', files: '파일', rec: '회수가능액', loss: '손상 금액', pct: '손상 비율', hit: '신호' },
};
