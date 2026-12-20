/* 자금 › 비품(2026-12-20 사용자 "비품 탭 만들어줘"): 사무실 비품 구매 목록. 자료는 같은 cash 폴더 equip.json(대표님은 보기만).
   equip.json { items[{ id, name, model, qty, amt(합계, 미정이면 null), st: CE_ST 중 하나, shop, pay, ym(살 달 'YYYY-MM'), date(산 날짜), memo, plan(자금계획 항목 id) }] }
   자금계획 연결: 금액이 있는 비품 한 건 = plan.json items의 '한 번' 지출 한 건(id = plan). 금액, 산 달(산 날짜가 있으면 그 달, 없으면 ym), 결제 수단, 메모는 비품에서만 고치고
   자금계획 쪽 고치기는 비품 편집 창을 엶(cash.js csPlanEdit). 금액이 비면 계획 항목을 지우고, 비품을 지우면 계획 항목도 지움. 분류는 계획 쪽 값을 두고 처음엔 소모품비 */
const CE_ST = ['후보', '주문함', '받음'];
const CE_C = { 후보: 'line', 주문함: 'blue', 받음: 'green' };
const CE = { op: new Set() };
const ceItems = () => CS.f.eq.d.items || [];
const ceAmt = (x) => (x.amt === '' || x.amt == null ? null : Number(x.amt));
const ceYm = (x) => (x.date ? x.date.slice(0, 7) : x.ym || csThisYm());
const ceByPlan = (pid) => (pid && CS.f.eq?.d ? ceItems().find((x) => x.plan === pid) : null);

function csEquipHTML() {
  const L = ceItems(), ro = csRO(), sum = (A) => A.reduce((s, x) => s + (ceAmt(x) || 0), 0);
  const left = L.filter((x) => x.st === '후보'), none = left.filter((x) => ceAmt(x) == null).length;
  const tiles = `<div class="tiles cs-tiles">${csTile('전체', csV(sum(L)), 'blue', `${L.length}건`)}${csTile('아직 안 산 것', csV(sum(left)), 'amber', `${left.length}건${none ? `, 금액 미정 ${none}건` : ''}`)}</div>`;
  const body = L.map((x) => {
    const a = ceAmt(x), p = x.plan ? (CS.f.plan.d.items || []).find((y) => y.id === x.plan) : null;
    return `<tr class="row" data-erow="${esc(x.id)}" aria-expanded="${CE.op.has(x.id)}">${csTd('품목', csFoldName(x.name || ''))}${csTd('모델', esc(x.model || ''))}${csTd('수량', `<span class="cs-n">${x.qty ? esc(String(x.qty)) : ''}</span>`)}${csTd('금액', a == null ? '<span class="cs-sub">미정</span>' : `<span class="cs-n">${csWon(a)}</span>`)}${csTd('상태', `<span class="chip ${CE_C[x.st] || 'line'}">${esc(x.st || '후보')}</span>`)}${csTd('구매처', esc(x.shop || ''))}${csTd('결제 수단', esc(x.pay || ''))}${csTd('산 날짜', x.date ? `<span class="cs-n">${yymd(x.date)}</span>` : '')}</tr>
    <tr class="cs-adet" data-edet="${esc(x.id)}"${CE.op.has(x.id) ? '' : ' hidden'}><td colspan="8"><div class="cs-adet-in"><dl><dt>메모</dt><dd>${esc(x.memo || '없음')}</dd><dt>자금계획</dt><dd>${p ? `<span class="cs-n">${csYmTxt(p.start)}</span> ${esc(p.cat || '')} 지출` : '없음'}</dd></dl>${ro ? '' : `<button type="button" class="btn sm" data-eedit="${esc(x.id)}">고치기</button>`}</div></td></tr>`;
  }).join('');
  return `${tiles}<section class="card ce-card"><div class="card-head"><h2>비품<span class="n">${L.length}</span></h2><div class="act"><span class="cs-unit">단위: 원</span>${ro ? '' : `<button type="button" class="btn primary sm" data-eadd>${ico('plus', 'sm')}항목 추가</button>`}</div></div>
    ${L.length ? `<table class="tbl cs-tbl cs-fold ce-tbl"><thead><tr><th>품목</th><th>모델</th><th>수량</th><th>금액</th><th class="chip-col">상태</th><th>구매처</th><th>결제 수단</th><th>산 날짜</th></tr></thead><tbody>${body}</tbody></table>` : '<div class="empty">비품 없음</div>'}</section>`;
}

// 비품 x에 맞춰 자금계획 항목을 넣거나 고치거나 지움. 다시 적용해도 같은 결과
function cePlanSync(d, x, oldPid) {
  d.items ||= [];
  if (oldPid && oldPid !== x.plan) d.items = d.items.filter((p) => p.id !== oldPid);
  if (!x.plan) return;
  const i = d.items.findIndex((p) => p.id === x.plan), cur = i >= 0 ? d.items[i] : null;
  const rec = { id: x.plan, name: `비품: ${x.name}${x.model ? `(${x.model})` : ''}`, amt: ceAmt(x) || 0, memo: x.memo || '', type: '지출', cat: cur?.cat || '소모품비', freq: '한 번', start: ceYm(x), end: '', ...(CS_PAY.includes(x.pay) ? { pay: x.pay } : {}) };
  if (i >= 0) d.items[i] = rec; else d.items.push(rec);
}
function ceEdit(id) {
  const x = ceItems().find((y) => y.id === id) || { id: '', name: '', model: '', qty: 1, amt: null, st: '후보', shop: '', pay: '', ym: csThisYm(), date: '', memo: '', plan: '' };
  const a = ceAmt(x);
  openSheet(`<h3>${x.id ? '비품 수정' : '비품 추가'}</h3><form class="cs-form">
    <div class="cs-pair"><div class="field"><label>품목</label><input class="input" name="name" value="${esc(x.name)}" maxlength="40" required autocomplete="off"></div>
      <div class="field"><label>모델</label><input class="input" name="model" value="${esc(x.model || '')}" maxlength="80" autocomplete="off"></div></div>
    <div class="cs-pair"><div class="field"><label>수량</label><input class="input" name="qty" value="${x.qty ? esc(String(x.qty)) : ''}" inputmode="numeric" maxlength="6" autocomplete="off"></div>
      <div class="field"><label>금액</label><input class="input cs-money" name="amt" value="${a == null ? '' : csWon(a)}" inputmode="numeric" autocomplete="off"></div></div>
    <div class="cs-pair"><div class="field"><label>상태</label><select class="select" name="st">${CE_ST.map((t) => `<option ${t === (x.st || '후보') ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="field"><label>구매처</label><input class="input" name="shop" value="${esc(x.shop || '')}" maxlength="40" autocomplete="off"></div></div>
    <div class="cs-pair"><div class="field"><label>결제 수단</label><select class="select" name="pay"><option value="">미정</option>${CS_PAY.map((t) => `<option ${t === x.pay ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="field"><label>살 달</label><input class="input" type="month" name="ym" value="${esc(x.ym || ceYm(x))}"></div></div>
    <div class="field"><label>산 날짜</label><input class="input" type="date" name="date" value="${esc(x.date || '')}"></div>
    <div class="field"><label>메모</label><input class="input" name="memo" value="${esc(x.memo || '')}" maxlength="200" autocomplete="off"></div>
    <div class="cs-foot">${x.id ? '<button type="button" class="btn ghost cs-del" data-del>삭제</button>' : ''}<button type="button" class="btn" data-close>취소</button><button type="submit" class="btn primary">저장</button></div></form>`, (el, close) => {
    const f = el.querySelector('form'); csMoneyInputs(f); csSheetGuard(el, close);
    f.querySelector('[data-close]').onclick = () => close();
    f.querySelector('[data-del]')?.addEventListener('click', () => {
      if (!confirm(`${x.name}${x.plan ? ' 비품과 자금계획 항목을' : ' 비품을'} 지울까요?`)) return;
      close();
      if (x.plan) csAct('plan', (d) => { d.items = (d.items || []).filter((p) => p.id !== x.plan); }, false);
      csAct('eq', (d) => { d.items = (d.items || []).filter((y) => y.id !== x.id); });
    });
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(f)), date = fixYmd(v.date) || '', amt = v.amt.trim() ? csNum(v.amt) : null;
      const rec = { id: x.id || uid(), name: v.name.trim(), model: v.model.trim(), qty: csNum(v.qty) || '', amt, st: v.st, shop: v.shop.trim(), pay: v.pay, ym: date ? date.slice(0, 7) : v.ym || csThisYm(), date, memo: v.memo.trim(), plan: '' };
      rec.plan = amt ? x.plan || `eq_${uid()}` : '';
      close();
      if (rec.plan || x.plan) csAct('plan', (d) => cePlanSync(d, rec, x.plan), false);
      csAct('eq', (d) => { d.items ||= []; const i = d.items.findIndex((y) => y.id === rec.id); if (i >= 0) d.items[i] = rec; else d.items.push(rec); });
    });
  });
}

document.addEventListener('click', (e) => {
  if (!csOn() || !e.target.closest('#cs-root') || csTab() !== 'equip') return;
  const t = e.target;
  if (!csRO()) {
    if (t.closest('[data-eadd]')) { ceEdit(''); return; }
    const ee = t.closest('[data-eedit]'); if (ee) { ceEdit(ee.dataset.eedit); return; }
  }
  if (t.closest('button,select,input,a[href]')) return;
  const er = t.closest('[data-erow]'); if (er) { const id = er.dataset.erow, dt = document.querySelector(`[data-edet="${CSS.escape(id)}"]`); if (dt) { dt.hidden = !dt.hidden; er.setAttribute('aria-expanded', String(!dt.hidden)); CE.op[dt.hidden ? 'delete' : 'add'](id); } }
});
