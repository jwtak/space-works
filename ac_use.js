/* UNIVERSE WORKS — 사후관리 › 사용 실사(#aftercare/co/<id>/use, 2026-12-30). 계산은 ac_use_engine.js(AUE), 틀과 저장은 ac.js, 접두어 au
   모태 자펀드가 아니면 기한은 '계약에 정한 경우'로만 보이고 의무라고 쓰지 않는다. 근거는 '근거' 단추가 안내(aftercare.json)를 연다
   점검표 받기는 팀 파일함의 양식(AU_TPL)에 값만 채운다. 양식을 바꾸면 ac_use_engine.js SH, INP, cells도 맞출 것 */
var AC_TABS = window.AC_TABS || (window.AC_TABS = {});

const AU_TPL = '04. 펀드 결성/투자금 사용내역 점검표.xlsx';
const AU_SEC = [['plan', '용도별'], ['tx', '집행내역'], ['who', '거래처별'], ['tgt', '대상거래'], ['aud', '실사 기록']];
const AU_BASIS = { motae: '모태 가이드라인 권고', contract: '계약에 정한 실사', none: '계약에 정한 경우' };
const auV = { sec: 'plan', f: '', n: 100, ...(viewGet('ac.use', null) || {}) };
const auSet = (v) => { Object.assign(auV, v); viewSet('ac.use', { sec: auV.sec, f: auV.f }); };
const auW = (n) => (AUE.isN(n) ? `${acInt(n)}원` : n == null || n === '' ? acNa() : `<span class="au-bad">${esc(n)}</span>`); // 숫자로 못 읽은 금액은 적힌 대로
const auP = (x) => (x == null ? acNa('계산 안 됨') : AUE.pctT(x));
const auB = (act, t, o = {}) => `<button type="button" class="${o.cls || 'btn sm'}" data-au="${act}"${o.id != null ? ` data-id="${esc(o.id)}"` : ''}>${o.ico ? ico(o.ico, 'sm') : ''}${esc(t)}</button>`;
const auL = (act, id, t) => (id ? auB(act, t || '이름 없음', { id, cls: 'ac-lnk' }) : esc(t));
const auOpt = (a, none) => [...(none != null ? [['', none]] : []), ...a.map((x) => [x, x])];
const auHol = () => (typeof HOLIDAYS === 'object' ? HOLIDAYS : {});
const auFund = (co) => (typeof acFund === 'function' ? acFund(co) : null);
const auRef = (id) => acBtn('ref', '근거', { id });
const auFiles = (l) => (Array.isArray(l) && l.length ? l.map((f) => acFile(f.path)).join('<br>') : acNa('없음'));

/* ---------- 그리기 ---------- */
function auRender(host, co, api) {
  const R = AUE.calc(co, api.today), s = AUE.status(co, api.fund, api.today, api.hol || auHol(), R), sec = AU_SEC.some(([k]) => k === auV.sec) ? auV.sec : 'plan';
  host.innerHTML = `<div class="au">${auTop(R, s)}<div class="seg au-seg" role="group" aria-label="사용 실사">${AU_SEC.map(([k, t]) => `<button type="button" data-au="sec" data-id="${k}" class="${k === sec ? 'on' : ''}" aria-pressed="${k === sec}">${t}</button>`).join('')}</div>${AU_BODY[sec](R, s, co, api)}</div>`;
  const root = host.firstElementChild;
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-au]'); if (b && b.tagName !== 'SELECT') auClick(b.dataset.au, b.dataset.id || '', co, api, R, s, b); });
  root.addEventListener('change', (e) => { if (e.target.matches('select[data-au="hasT"]')) { const v = e.target.value; api.save((c) => { auCfg(c).hasT = v; }, '대상거래 유무 고침'); } });
}
// 위 카드: 집행률 막대와 기한, 확인할 것
function auTop(R, s) {
  const is = AUE.issues(R), over = R.amt > 0 && R.used > R.amt, w = R.rate == null ? 0 : Math.max(0, Math.min(100, R.rate * 100));
  const due = (d, on, done) => (!d ? acNa('투자일 없음') : done ? `${acD(d)}<small>${done}</small>` : on ? acDueHtml({ due: d }) : `${acD(d)}${s.basis === 'none' ? '<small>계약에 정한 경우</small>' : ''}`);
  const pass1 = !!s.a1 && s.step === '실사 마침' && !s.a2, need2 = !!s.a1 && !pass1;
  if (s.rep) is.unshift({ t: '기준 미만. 미소진 사유와 사용 계획을 조합원에게 보고한 날 없음', lv: 'warn' });
  s.tdue.forEach((t) => is.push({ t: `대상거래 보고한 날 없음, 기한 ${acD(t.due)}`, lv: 'bad' }));
  if (s.old) is.unshift({ t: '구주 인수. 사용 실사 대상인지 확인 필요', lv: 'warn' });
  const bar = R.amt > 0 ? `<div class="au-bar" role="img" aria-label="집행률 ${AUE.pctT(R.rate)}, 기준 ${AUE.pctT(R.cfg.burn)}"><i class="${over ? 'over' : R.ok ? 'ok' : ''}" style="width:${w}%"></i><b style="left:${Math.min(100, R.cfg.burn * 100)}%"></b></div><p class="au-cap"><span>기준 ${AUE.pctT(R.cfg.burn)}</span><span>${R.ok ? '기준 이상' : '기준 미만'}</span></p>` : '';
  return acCard('집행 현황', `<div class="ac-pad"><p class="au-rate"><strong>${R.rate == null ? '계산 안 됨' : AUE.pctT(R.rate)}</strong>${acChip(AU_BASIS[s.basis], s.basis === 'motae' ? 'must' : '')}${s.step ? acChip(s.step, s.step === '실사 마침' ? 'ok' : s.lv) : ''}</p>${bar}
    ${acKv([['투자금액', R.has ? auW(R.amt) : ''], ['사용금액', auW(R.used)], ['잔액', R.has ? auW(R.left) : ''], ['계좌 잔액과 차이', R.gap == null ? acNa('계좌 잔액 미입력') : auW(R.gap)], ['1차 실사 기한', due(R.d1, s.basis !== 'none' && !s.a1 && !s.a2, s.a1 ? `${acD(s.a1.date)} 실사` : '')], ['재실사 기한', due(R.d2, s.basis !== 'none' && need2 && !s.a2, s.a2 ? `${acD(s.a2.date)} 실사` : pass1 ? '해당 없음' : !s.a1 && s.basis !== 'none' ? '1차가 기준 미만일 때' : '')], ['필수 기재', `${R.mustN}건`], ['작성 기준일', acD(R.asof)]])}
    ${is.length ? `<h3 class="ac-h3">확인할 것</h3><ul class="au-iss">${is.map((x) => `<li class="${x.lv}">${esc(x.t)}</li>`).join('')}</ul>` : ''}</div>`,
  `${auRef(s.basis === 'motae' ? 'use-3' : 'use-9')}${auB('cfg', '기준값')}${auB('read', '점검표 읽기', { ico: 'upload' })}${auB('xlsx', '점검표 받기', { ico: 'file' })}`);
}
const AU_BODY = {
  plan(R) {
    const mk = (p) => (p.same == null ? acNa() : p.same ? acChip('일치', 'ok') : `${acChip('불일치', 'warn')}<small>${esc(p.why || '사유 없음')}</small>`);
    const rows = R.plan.map((p) => [auL('plan', p.id, p.item), auW(p.ic), auW(p.ct), auW(p.used ?? 0), auW(p.diff ?? ''), auP(p.pct), mk(p)]);
    if (rows.length > 1) rows.push(['<b>합계</b>', auW(R.tot.ic), auW(R.tot.ct), auW(R.tot.used), auW(R.tot.diff), auP(R.tot.pct), '']);
    return acCard('용도별 계획과 실제', rows.length ? `<div class="ac-pad">${acTable([['비목', 'ac-w15'], ['투심보고서'], ['투자계약서'], ['실제 사용'], ['계약 대비 차이'], ['집행률'], ['일치 여부']], rows)}</div>` : acEmpty('비목 없음', auB('plan', '비목 추가', { cls: 'btn primary', ico: 'plus' })), `${auRef('use-6')}${rows.length ? auB('plan', '비목 추가', { ico: 'plus' }) : ''}`);
  },
  tx(R) {
    const F = { '': R.rows, must: R.rows.filter((r) => r.must), chk: R.rows.filter((r) => r.chk || r.ev === '없음') }, f = F[auV.f] ? auV.f : '', l = F[f].slice().reverse(), act = `${auB('paste', '표 붙여넣기')}${auB('read', '엑셀 읽기', { ico: 'upload' })}${auB('tx', '추가', { ico: 'plus' })}`;
    if (!R.rows.length) return acCard('집행내역', acEmpty('집행내역 없음', act), auRef('use-6'));
    const rows = l.slice(0, auV.n).map((r) => [acD(r.d) || acNa('날짜 없음'), `${auL('tx', r.id, r.to)}${r.memo ? `<small>${esc(r.memo)}</small>` : ''}${/관계인$/.test(r.rel || '') || r.lp === '예' ? `<small>${[/관계인$/.test(r.rel || '') ? r.rel : '', r.lp === '예' ? 'LP' : ''].filter(Boolean).join(', ')}</small>` : ''}`, esc(r.item || '') || acNa(), auW(r.amt), r.all == null ? acNa('계산 안 됨') : `${auW(r.all)}${r.inItem !== r.all ? `<small>비목 안 ${auW(r.inItem)}</small>` : ''}`, r.must ? acChip('필수', 'must') : '보관', esc(r.ev || '') || acNa(), esc(r.chk.replace('① 에', '용도별 표에')) || (r.ev === '없음' ? '증빙 없음' : '<span class="ac-na">없음</span>')]);
    return acCard('집행내역', `<div class="ac-pad"><div class="seg au-f" role="group" aria-label="보기">${[['', '전체'], ['must', '필수 기재'], ['chk', '확인']].map(([k, t]) => `<button type="button" data-au="f" data-id="${k}" class="${k === f ? 'on' : ''}" aria-pressed="${k === f}">${t} ${F[k].length}</button>`).join('')}</div>
      ${rows.length ? acTable([['날짜'], ['거래처', 'ac-w2'], ['비목'], ['금액', 'ac-w15'], ['거래처 누적', 'ac-w15'], ['필수 기재'], ['증빙'], ['확인할 것']], rows) : '<p class="ac-p">해당하는 줄 없음</p>'}${l.length > auV.n ? `<div class="au-more">${auB('more', `더 보기 (${l.length - auV.n}줄 남음)`)}</div>` : ''}</div>`, `${auRef('use-6')}${act}`);
  },
  who(R) {
    const al = R.alias.map((a, i) => `<li><span>${esc(a.names.join(', '))}<small>합치면 ${auW(a.amt)}${a.hid ? ', 필수 기재' : ''}</small></span>${auB('alias', '이름 합치기', { id: i })}</li>`).join('');
    return `${al ? acCard('같은 곳으로 보이는 이름', `<ul class="au-al">${al}</ul>`) : ''}${acCard('거래처별 누적', R.who.length ? `<div class="ac-pad">${acTable([['거래처', 'ac-w2'], ['건수'], ['누적 금액'], ['투자금액 대비'], ['필수 기재'], ['관계인 표시'], ['LP']], R.who.slice().sort((a, b) => b.amt - a.amt).map((w) => [`<b class="au-n">${esc(w.name)}</b>`, `${w.n}건`, auW(w.amt), auP(w.pct), w.must ? acChip('필수', 'must') : '보관', w.rel ? `${w.rel}건` : acNa('없음'), w.lp ? `${w.lp}건` : acNa('없음')]))}</div>` : acEmpty('집행내역 없음'), auRef('use-6'))}`;
  },
  tgt(R, s) {
    const rows = R.target.map((t) => { const d = s.tdue.find((x) => x.id === t.id); return [acD(t.d) || acNa('날짜 없음'), auL('tgt', t.id, t.kind || '종류 없음'), `${esc(t.to || '') || acNa()}${t.rel ? `<small>${esc(t.rel)}</small>` : ''}`, `${auW(t.amt)}${t.pct == null ? '' : `<small>투자금액의 ${AUE.pctT(t.pct)}</small>`}`, esc(t.src || '') || acNa(), esc(t.ok || '') || acNa(), acD(t.rep) || (d ? `${acDueHtml({ due: d.due })}` : acNa('없음')), esc(t.memo || '') || acNa('없음')]; });
    const has = `<label class="au-has"><span>대상거래</span><select class="select" data-au="hasT">${auOpt(['없음', '있음'], '유무 선택').map(([v, t]) => `<option value="${v}"${v === R.cfg.hasT ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
    return acCard('대상거래', `<div class="ac-pad">${has}${rows.length ? acTable([['날짜'], ['종류'], ['상대방', 'ac-w15'], ['금액', 'ac-w15'], ['자금 출처'], ['사전 동의'], ['보고한 날'], ['처리 내용', 'ac-w15']], rows) : '<p class="ac-p ac-na">기록 없음</p>'}</div>`, `${auRef('use-7')}${auB('tgt', '추가', { ico: 'plus' })}`);
  },
  aud(R, s) {
    const l = [...R.audits, ...R.selfs.map((a) => ({ ...a, kind: '자체 점검' }))].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const rows = l.map((a) => [acD(a.date) || acNa('날짜 없음'), auL('aud', a.id, a.kind), esc(a.firm || '') || acNa(), `${auW(a.used)}${AUE.isN(a.used) && R.amt > 0 ? `<small>집행 ${AUE.pctT(a.used / R.amt)}</small>` : ''}`, acD(a.rep) || acNa('없음'), acD(a.next) || acNa('없음'), auFiles(a.files), esc(a.view || '') || acNa('없음')]);
    const op = [['실사 대상과 범위', R.op.scope], ['확인하지 못한 것', R.op.limit], ['의견', R.op.view], ['부적절한 거래', R.op.bad]].map(([t, v]) => `<div><dt>${t}</dt><dd class="ac-pre">${v ? esc(v) : acNa()}</dd></div>`).join('');
    return `${acCard('실사 기록', rows.length ? `<div class="ac-pad">${acTable([['실사일'], ['구분'], ['실사자', 'ac-w15'], ['사용금액'], ['보고한 날'], ['다음 실사'], ['보고서', 'ac-w15'], ['결과', 'ac-w15']], rows)}</div>` : acEmpty('실사 기록 없음', auB('aud', '실사 기록 추가', { cls: 'btn primary', ico: 'plus' })), `${auRef(s.basis === 'motae' ? 'use-3' : 'use-9')}${rows.length ? auB('aud', '추가', { ico: 'plus' }) : ''}`)}
      ${acCard('종합의견', `<div class="ac-pad"><dl class="au-op">${op}</dl></div>`, auB('op', '고치기', { ico: 'pen' }))}`;
  },
};

/* ---------- 고치기 ---------- */
const auCfg = (c) => (c.use.cfg = { ...(c.use.cfg || {}) });
// 줄 고치기나 더하기. 고치는 사이 다른 분이 지웠으면 알린다
function auPut(l, id, v) { const x = id && l.find((y) => y.id === id); if (id && !x) throw new Error('다른 분이 지운 줄입니다'); if (x) Object.assign(x, v); else l.push({ id: uid(), ...v }); }
const auDel = (api, k, x, q, msg) => (x ? { t: '지우기', fn: () => confirm(q) && api.save((c) => { c.use[k] = c.use[k].filter((y) => y.id !== x.id); }, msg) } : null);
const auN = (n) => (n == null ? null : Math.round(n));
async function auClick(a, id, co, api, R, s, btn) {
  const u = co.use, NEG = { min: -1e15 };
  if (a === 'sec') { auSet({ sec: id, n: 100 }); api.redraw(); } else if (a === 'f') { auSet({ f: id, n: 100 }); api.redraw(); } else if (a === 'more') { auV.n += 200; api.redraw(); } else if (a === 'cfg') {
    const c = R.cfg, sel = s.basis === 'motae' ? [] : [{ k: 'clause', l: '투자계약서의 사용 실사 조항', t: 'sel', o: [['', '확인 전이거나 없음'], ['있음', '있음']] }];
    api.form('기준값', [...sel, { k: 'min', l: '필수 기재 금액(원 이상)', t: 'num', req: true, half: true, min: 1 }, { k: 'pct', l: '필수 기재 비율(투자금액의 %)', t: 'num', req: true, half: true, min: 0.01, max: 100 }, { k: 'burn', l: '집행률 기준(% 이상)', t: 'num', req: true, half: true, min: 1, max: 100 }, { k: 'm1', l: '1차 실사 기한(집행 뒤 개월)', t: 'num', req: true, half: true, min: 1, max: 120 }, { k: 'm2', l: '재실사 기한(집행 뒤 개월)', t: 'num', req: true, half: true, min: 1, max: 120 }, { k: 'bank', l: '투자금 계좌 잔액(원)', t: 'num', half: true, ...NEG }, { k: 'asof', l: '작성 기준일(비우면 오늘)', t: 'date', half: true }],
      { ...c, pct: +(c.pct * 100).toFixed(6), burn: +(c.burn * 100).toFixed(6), bank: AUE.isN(c.bank) ? c.bank : null }, (v) => {
        if (v.m2 < v.m1) throw Object.assign(new Error('재실사 기한이 1차보다 빠릅니다'), { k: 'm2' });
        return api.save((x) => { Object.assign(auCfg(x), { ...v, min: Math.round(v.min), pct: +(v.pct / 100).toFixed(8), burn: +(v.burn / 100).toFixed(8), m1: Math.round(v.m1), m2: Math.round(v.m2), bank: v.bank == null ? '' : Math.round(v.bank) }); }, '사용 실사 기준값 고침');
      });
  } else if (a === 'plan') {
    const x = u.plan.find((p) => p.id === id);
    api.form(x ? '비목 고치기' : '비목 추가', [{ k: 'item', l: '비목', req: true, ph: '인건비, 설비처럼 나눠 기재' }, { k: 'ic', l: '투심보고서 금액(원)', t: 'num', half: true }, { k: 'ct', l: '투자계약서 금액(원)', t: 'num', half: true }, { k: 'why', l: '다르면 사유', t: 'area', rows: 2 }], x || {}, (v) => {
      const k = AUE.key(v.item); if (u.plan.some((p) => p.id !== id && AUE.key(p.item) === k)) throw Object.assign(new Error('이미 있는 비목입니다'), { k: 'item' });
      const old = x ? AUE.key(x.item) : ''; // 비목 이름을 바꾸면 집행내역도 같이
      return api.save((c) => { auPut(c.use.plan, id, { ...v, item: AUE.trim(v.item), ic: auN(v.ic), ct: auN(v.ct) }); if (old && old !== k) c.use.tx.forEach((t) => { if (AUE.key(t.item) === old) t.item = AUE.trim(v.item); }); }, x ? '비목 고침' : '비목 추가');
    }, auDel(api, 'plan', x, `${x?.item} 비목을 지울까요? 집행내역은 남습니다.`, '비목 지움'));
  } else if (a === 'tx') {
    const x = u.tx.find((t) => t.id === id), items = [...new Set([...u.plan.map((p) => AUE.trim(p.item)), x?.item].filter(Boolean))];
    api.form(x ? '집행내역 고치기' : '집행내역 추가', [{ k: 'd', l: '집행날짜', t: 'date', req: true, half: true }, { k: 'amt', l: '금액(원)', t: 'num', req: true, half: true, ...NEG }, items.length ? { k: 'item', l: '비목', t: 'sel', o: auOpt(items, '고르기'), req: true, half: true } : { k: 'item', l: '비목', req: true, half: true }, { k: 'to', l: '거래처', req: true, half: true }, { k: 'memo', l: '내용' }, { k: 'rel', l: '관계', t: 'sel', o: auOpt(AUE.REL), half: true }, { k: 'lp', l: 'LP 여부', t: 'sel', o: auOpt(['아니오', '예']), half: true }, { k: 'ev', l: '증빙', t: 'sel', o: auOpt(['있음', '없음'], '확인 전'), half: true }],
      { d: api.today, rel: AUE.REL[0], lp: '아니오', ...x, amt: AUE.isN(x?.amt) ? x.amt : null }, (v) => api.save((c) => auPut(c.use.tx, id, { ...v, amt: Math.round(v.amt), to: AUE.trim(v.to) }), x ? '집행내역 고침' : '집행내역 추가'), auDel(api, 'tx', x, '이 집행내역을 지울까요?', '집행내역 지움'));
  } else if (a === 'tgt') {
    const x = u.target.find((t) => t.id === id);
    api.form(x ? '대상거래 고치기' : '대상거래 추가', [{ k: 'd', l: '날짜', t: 'date', req: true, half: true }, { k: 'kind', l: '종류', t: 'sel', o: auOpt(AUE.TK), half: true }, { k: 'to', l: '상대방', req: true, half: true }, { k: 'rel', l: '관계', half: true }, { k: 'amt', l: '금액(원)', t: 'num', req: true, half: true }, { k: 'src', l: '자금 출처', t: 'sel', o: auOpt(AUE.TS, '확인 전'), half: true }, { k: 'ok', l: '사전 동의', t: 'sel', o: auOpt(['받음', '받지 않음'], '확인 전'), half: true }, { k: 'rep', l: '보고한 날', t: 'date', half: true }, { k: 'memo', l: '처리 내용', t: 'area', rows: 2 }],
      { kind: AUE.TK[0], ...x, amt: AUE.isN(x?.amt) ? x.amt : null }, (v) => api.save((c) => { auPut(c.use.target, id, { ...v, amt: Math.round(v.amt) }); auCfg(c).hasT = '있음'; }, x ? '대상거래 고침' : '대상거래 추가'), auDel(api, 'target', x, '이 대상거래를 지울까요?', '대상거래 지움'));
  } else if (a === 'aud') {
    const self = (u.selfs || []).find((t) => t.id === id), x = u.audits.find((t) => t.id === id) || self, has = u.audits.some((t) => t.kind === '1차 실사');
    api.form(x ? '실사 기록 고치기' : '실사 기록 추가', [{ k: 'kind', l: '구분', t: 'sel', o: auOpt([...AUE.AUD, '자체 점검']), half: true }, { k: 'date', l: '실사일', t: 'date', req: true, half: true }, { k: 'firm', l: '실사자', half: true }, { k: 'used', l: '확인한 사용금액(원)', t: 'num', req: true, half: true }, { k: 'rep', l: '조합원에게 보고한 날', t: 'date', half: true }, { k: 'next', l: '다음 실사 예정일', t: 'date', half: true }, { k: 'view', l: '결과', t: 'area', rows: 3 }, { k: 'file', l: '보고서 파일 올리기', t: 'check' }],
      { used: R.used, date: api.today, ...x, kind: self ? '자체 점검' : x?.kind || (has ? AUE.AUD[1] : AUE.AUD[0]) }, async ({ file, ...v }) => {
        const f = file ? await auUp(api, '사용 실사') : null; if (file && !f) return false;
        return api.save((c) => {
          const to = v.kind === '자체 점검' ? 'selfs' : 'audits', from = self ? 'selfs' : 'audits'; c.use.selfs = c.use.selfs || [];
          const old = id && c.use[from].find((y) => y.id === id); if (id && !old) throw new Error('다른 분이 지운 기록입니다');
          const row = { ...(old || { id: uid() }), ...v, used: Math.round(v.used), files: [...(old?.files || []), ...(f ? [f] : [])] };
          if (old && from === to) Object.assign(old, row); else { if (old) c.use[from] = c.use[from].filter((y) => y.id !== id); c.use[to].push(row); }
        }, x ? '실사 기록 고침' : `${v.kind} 기록`);
      }, x ? auDel(api, self ? 'selfs' : 'audits', x, '이 실사 기록을 지울까요? 올린 파일은 팀 파일함에 남습니다.', '실사 기록 지움') : null);
  } else if (a === 'op') {
    api.form('종합의견', [['scope', '실사 대상과 범위'], ['limit', '확인하지 못한 것'], ['view', '의견'], ['bad', '부적절한 거래(발견한 것 전부)']].map(([k, l]) => ({ k, l, t: 'area', rows: 3 })), R.op, (v) => api.save((c) => { c.use.op = { ...(c.use.op || {}), ...v }; }, '종합의견 고침'));
  } else if (a === 'alias') {
    const x = R.alias[+id]; if (!x) return; const ks = new Set(x.names.map(AUE.key));
    api.form('거래처 이름 합치기', [{ k: 'to', l: '남길 이름', t: 'sel', o: auOpt(x.names) }], {}, (v) => api.save((c) => c.use.tx.forEach((t) => { if (ks.has(AUE.key(t.to))) t.to = v.to; }), '거래처 이름 합침'));
  } else if (a === 'paste') auPaste(co, api);
  else if (a === 'read') { const f = await api.pick('.xlsx,.xls,.csv'); if (f) auRead(f, co, api); } else if (a === 'xlsx') {
    btn.disabled = true;
    try { await auXlsx(co, api); } catch (e) { toast(e.status === 404 ? '팀 파일함에서 점검표 양식을 찾지 못했습니다' : e.message || '점검표를 만들지 못했습니다', { error: true }); } finally { btn.disabled = false; }
  }
}
// 파일 하나 골라 회사 폴더에 올린다 → { name, path } | null(고르지 않음). 손상 검토도 씀
async function auUp(api, sub) { const f = await api.pick(''); if (!f) return null; const path = await api.upload(f, sub); return { id: uid(), name: path.split('/').pop(), path }; }

/* ---------- 엑셀 ---------- */
async function auLib() {
  if (window.XLSX) return;
  if (typeof csLoadXlsx === 'function') { await csLoadXlsx(); return; }
  await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'vendor/xlsx.full.min.js'; s.onload = res; s.onerror = () => rej(new Error('엑셀 도구를 불러오지 못했습니다')); document.head.appendChild(s); });
}
async function auXlsx(co, api) {
  const [b] = await Promise.all([G.get(`/drives/${CFG.teamDrive}/root:/${AU_TPL.split('/').map(encodeURIComponent).join('/')}:/content`, { type: 'blob' }), auLib()]);
  const out = AUE.toXlsx(XLSX.CFB, new Uint8Array(await b.arrayBuffer()), co, api.fund, api.today), a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  a.download = `[유니버스인베스트먼트] 투자금 사용내역 점검표_${String(co.name).replace(/[\\/:*?"<>|]/g, ' ').trim()}_${api.today.slice(2).replace(/-/g, '')}.xlsx`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  if (AUE.calc(co).who.length > AUE.LIM.who) toast(`점검표의 거래처별 시트는 ${AUE.LIM.who}곳까지만 보입니다`);
}
// 고른 엑셀: 점검표 양식이면 통째로 바꾸기, 아니면 표로 읽어 더하기
async function auRead(file, co, api) {
  let wb;
  try { await auLib(); wb = typeof csReadBook === 'function' ? await csReadBook(file) : XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: 'array' }); } catch (e) { toast(/도구/.test(e.message) ? e.message : '엑셀 파일을 읽지 못했습니다', { error: true }); return; }
  const d = AUE.fromBook(wb); if (d) { auBook(d, file.name, co, api); return; }
  const best = wb.SheetNames.map((n) => AUE.table(XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' }))).sort((a, b) => b.head - a.head || b.rows.length - a.rows.length)[0];
  auPaste(co, api, best || { rows: [], skip: 0, err: '빈 파일입니다' }, file.name);
}
function auBook(d, name, co, api) {
  const R = AUE.calc(co, api.today), I = d.info, df = [], cnt = [['용도', 'plan'], ['집행내역', 'tx'], ['대상거래', 'target']];
  if (I.name && AUE.norm(I.name) !== AUE.norm(co.name)) df.push(['투자기업', esc(co.name), esc(I.name)]);
  if (I.date && I.date !== R.start) df.push(['투자일', acD(R.start) || acNa(), acD(I.date)]);
  if (AUE.isN(I.amount) && I.amount !== co.inv?.amount) df.push(['투자금액', R.has ? auW(R.amt) : acNa(), auW(I.amount)]);
  openSheet(`<h3>점검표 읽기</h3><p class="ac-p">${esc(name)}</p><div class="au-cq">${acTable([['항목'], ['지금'], ['점검표']], cnt.map(([t, k]) => [t, `${(co.use[k] || []).length}줄`, `${d[k].length}줄`]))}</div>
    ${df.length ? `<h3 class="ac-h3">웍스와 다른 값</h3><div class="au-cq">${acTable([['항목'], ['웍스'], ['점검표']], df)}</div><p class="ac-p">투자기업, 투자일, 투자금액은 바꾸지 않습니다.</p>` : ''}
    <div class="ac-fact"><button type="button" class="btn primary" data-go>점검표 내용으로 바꾸기</button></div>`, (el, close) => {
    el.querySelector('[data-go]').onclick = async (e) => {
      if (cnt.some(([, k]) => (co.use[k] || []).length > d[k].length) && !confirm('지금보다 줄 수가 적습니다. 점검표에 없는 줄은 지워집니다. 바꿀까요?')) return;
      e.target.disabled = true;
      const J = (ks) => (x) => ks.map((k) => (k === 'amt' || k === 'ic' || k === 'ct' ? String(x[k] ?? '') : AUE.trim(x[k]))).join('|');
      const ok = await api.save((c) => {
        c.use.plan = AUE.keepIds(c.use.plan, d.plan, J(['item']), uid); c.use.tx = AUE.keepIds(c.use.tx, d.tx, J(['d', 'to', 'memo', 'amt']), uid); c.use.target = AUE.keepIds(c.use.target, d.target, J(['d', 'to', 'amt']), uid);
        // 작성 기준일은 파일을 만든 날이라 옮기지 않는다(옮기면 웍스의 기준일이 그날로 굳음)
        const { asof, ...cfg } = d.cfg; Object.assign(auCfg(c), cfg); c.use.op = { ...(c.use.op || {}), ...d.op };
      }, '점검표 읽음');
      if (ok) close(); else e.target.disabled = false;
    };
  }, 'ac-wide');
}
// 표 붙여넣기와 일반 엑셀: 읽은 줄을 보여 주고, 이미 있는 줄은 빼고 더한다
function auPaste(co, api, given, name = '') {
  let t = given || null;
  openSheet(`<h3>${given ? '엑셀 읽기' : '표 붙여넣기'}</h3>${given ? `<p class="ac-p">${esc(name)}</p>` : '<div class="field"><label for="au-ta">엑셀에서 복사한 표</label><textarea class="input au-ta" id="au-ta" rows="6" placeholder="날짜, 비목, 거래처, 내용, 금액"></textarea></div>'}<div data-pv></div>
    <div class="ac-fact"><button type="button" class="btn primary" data-go disabled>추가</button></div>`, (el, close) => {
    const go = el.querySelector('[data-go]'), pv = el.querySelector('[data-pv]'); let add = [];
    const draw = () => {
      go.disabled = true; go.textContent = '추가'; add = [];
      if (!t) { pv.innerHTML = ''; return; }
      if (t.err || !t.rows.length) { pv.innerHTML = `<p class="ac-warn">${esc(t.err || '읽을 줄이 없습니다')}</p>`; return; }
      const dup = AUE.dup(co.use.tx, t.rows); add = t.rows.filter((_, i) => !dup[i]);
      const n = t.rows.length - add.length, bad = add.filter((x) => !AUE.isN(x.amt) || !x.d).length, sum = add.reduce((s, x) => s + (AUE.isN(x.amt) ? x.amt : 0), 0);
      pv.innerHTML = `<p class="ac-p">${[`새 줄 ${add.length}개, ${acInt(sum)}원`, n && `이미 있는 줄 ${n}개 제외`, t.skip && `합계나 출금 없는 줄 ${t.skip}개 제외`, bad && `날짜나 금액을 못 읽은 줄 ${bad}개`].filter(Boolean).join(', ')}</p><div class="au-cq">${add.length ? acTable([['날짜'], ['비목'], ['거래처'], ['내용'], ['금액']], add.slice(0, 8).map((x) => [acD(x.d) || acNa('없음'), esc(x.item) || acNa('없음'), esc(x.to) || acNa('없음'), esc(x.memo) || acNa('없음'), auW(x.amt)])) : ''}</div>${add.length > 8 ? `<p class="ac-p ac-na">외 ${add.length - 8}줄</p>` : ''}`;
      go.disabled = !add.length; if (add.length) go.textContent = `${add.length}줄 추가`;
    };
    el.querySelector('#au-ta')?.addEventListener('input', (e) => { t = e.target.value.trim() ? AUE.table(AUE.tsv(e.target.value)) : null; draw(); });
    go.onclick = async () => { go.disabled = true; const l = add; if (await api.save((c) => { c.use.tx.push(...l.map((x) => ({ id: uid(), ...x }))); }, `집행내역 ${l.length}줄 추가`)) close(); else go.disabled = false; };
    draw();
  }, 'ac-wide');
}

/* ---------- 등록 ---------- */
// 예시 자료(ac.js acDemo). 날짜는 투자일에서 센다
function auDemo(co) {
  const d = (m, n = 0) => AUE.unserial(AUE.serial(AUE.edate(co.inv.date, m)) + n), A = co.inv.amount, r = (x) => Math.round(A * x / 1e6) * 1e6, id = (x) => `${co.id}-${x}`, big = co.id === 'demo';
  const T = (n, m, item, to, x, o = {}) => ({ id: id(`t${n}`), d: d(m, 3), item, to, memo: '', amt: r(x), rel: '해당 없음', lp: '아니오', ev: '있음', ...o });
  co.use = { ...co.use, cfg: { hasT: '없음' }, plan: [['설비', 0.5], ['연구개발', 0.3], ['인건비', 0.2]].map(([item, x], i) => ({ id: id(`p${i}`), item, ic: r(x), ct: r(x), why: '' })),
    tx: big ? [T(1, 0, '설비', '예시정밀', 0.18, { memo: '검사 장비 1차' }), T(2, 2, '연구개발', '예시연구소', 0.11, { memo: '시제품 용역' }), T(3, 3, '인건비', '급여', 0.06, { memo: '연구 인력' }), T(4, 5, '설비', '(주)예시정밀', 0.12, { memo: '검사 장비 잔금' }), T(5, 6, '인건비', '급여', 0.06), T(6, 7, '연구개발', '예시부품', 0.003, { ev: '' }), T(7, 8, '설비', '예시건설', 0.09, { rel: '특수관계인', memo: '클린룸 공사' })] : [T(1, 1, '인건비', '급여', 0.08), T(2, 2, '연구개발', '예시클라우드', 0.05)], target: [], audits: [] };
}
// 출자자 보고: 기간 끝(to)까지 쓴 것만
function auBrief(co, to) {
  const c = { ...co, use: { ...co.use, tx: (co.use?.tx || []).filter((x) => x.d && x.d <= to), audits: (co.use?.audits || []).filter((x) => x.date && x.date <= to) } }, R = AUE.calc(c, to), a = R.audits.slice().sort((x, y) => x.date.localeCompare(y.date)).pop();
  return [['사용금액', R.rows.length ? AUE.won(R.used) : ''], ['집행률', R.rows.length ? AUE.pctT(R.rate) : ''], ['필수 기재', R.rows.length ? `${R.mustN}건` : ''], ['대상거래', R.cfg.hasT || ''], ['실사', a ? `${a.kind} ${yymd(a.date)}` : '기록 없음']];
}
AC_TABS.use = {
  render: auRender, sum: (co) => AUE.sum(co, auFund(co), today(), auHol()), demo: auDemo, brief: auBrief,
  names: { cfg: '기준값', op: '종합의견', selfs: '자체 점검', item: '비목', ic: '투심보고서 금액', ct: '투자계약서 금액', why: '사유', d: '날짜', to: '거래처', memo: '내용', amt: '금액', rel: '관계', ev: '증빙', firm: '실사자', used: '사용금액', view: '결과', next: '다음 예정일', bank: '계좌 잔액', hasT: '대상거래 유무', clause: '실사 조항', files: '파일', src: '자금 출처', ok: '사전 동의' },
};
