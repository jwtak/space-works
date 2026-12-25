/* 자금 › 이체 요청(2026-12-16 사용자 "매월 25일 1주일 전에 우리가 이체 필요한 상황 파악하고 메일 쓸 수 있도록 웍스 탭이랑 자동화 만들어주고(임시메일 저장까지만)").
   목록 모으기와 메일 내용은 cashxfer_engine.js(XFE), 이 파일은 화면. 자료는 같은 cash 폴더 xfer.json(대표님은 보기만).
   한 달 표: 세금계산서 탭의 미지급, 지급 예정 건 + 자금계획의 계좌이체 고정비(법인카드, 월세 자동이체, 급여, 세금 제외) + 운전자본(보증금, 미지급금, 출자 약정) 예정일이 그 달인 것 + 직접 더한 줄.
   줄마다 금액, 내용, 근거를 그 달만 고치거나 뺄 수 있고, 받는 곳, 은행, 계좌는 받는 곳 장부(xfer.json acct)에 남아 다음 달에도 씀.
   상태: 요청 전 → 요청함(초안을 보내면 보낸편지함에서 찾아 자동으로) → 이체 완료. 세금계산서 줄을 이체 완료로 바꾸면 세금계산서 탭도 지급 완료.
   메일 초안: '메일 초안'을 누르면 xfer.json mail의 받는 사람, 참조(2026-12-18부터 유선열 대표님, 배청준 대표님) 앞 초안을 비용집계표 엑셀과 함께 내 임시보관함에 저장(보내지 않음). 매월 요청일 아침에는 이 PC 예약 작업 '유니버스 이체 요청 초안'이 같은 초안을 만듦 */
const XF = { m: viewGet('cash.xfm', ''), busy: false, op: new Set(), syncAt: 0 };
const XF_SRC = { inv: '세금계산서', plan: '자금계획 고정비', wc: '운전자본', add: '직접 추가' };
const xfD = () => ({ plan: CS.f.plan.d, inv: CS.f.inv.d, xf: CS.f.xf.d });
const xfMon = () => (/^\d{4}-\d{2}$/.test(XF.m) ? XF.m : XFE.target(today()));
const xfRows = (m = xfMon()) => XFE.gather(xfD(), m, today());
const xfMd = (s) => `${Number(s.slice(5, 7))}/${Number(s.slice(8, 10))}(${'일월화수목금토'[new Date(`${s}T00:00:00`).getDay()]})`;
const xfApi = { get: (p) => G.get(p), post: (p, b) => G.post(p, b), del: (p) => G.del(p, { type: 'none' }) };
const xfMonD = (d, m) => { d.mons ||= {}; d.mons[m] ||= {}; d.mons[m].rows ||= {}; d.mons[m].add ||= []; return d.mons[m]; };

function xfStChip(r) {
  if (r.off) return '<span class="chip">뺌</span>';
  if (r.st === '이체 완료') return '<span class="chip green">이체 완료</span>';
  if (r.st === '요청함') return '<span class="chip blue">요청함</span>';
  return '<span class="chip line">요청 전</span>';
}
function xfDraftTile(dr) {
  if (!dr?.id) return csTile('메일 초안', '없음', 'amber');
  if (dr.sent) return csTile('메일', '보냄', 'green', `${yymd(dr.sent)}`);
  return csTile('메일 초안', '임시보관함', 'violet', `${csWhen(dr.at)} ${dr.by === 'auto' ? '자동' : '저장'}`);
}
function csXferHTML() {
  const m = xfMon(), rows = xfRows(m), L = XFE.sendRows(rows), mon = CS.f.xf.d.mons?.[m] || {}, dr = mon.draft, ro = csRO();
  const pd = XFE.payDay(m), rq = XFE.reqDay(m), tot = L.reduce((s, r) => s + Number(r.amt || 0), 0), need = L.filter((r) => r.need).length;
  const tiles = `<div class="tiles cs-tiles">${csTile('이체 합계', csV(tot), 'blue', `${L.length}건`)}${csTile('계좌 확인 필요', `${need}<small>건</small>`, need ? 'red' : 'green')}${xfDraftTile(dr)}${csTile('요청일', xfMd(rq), 'violet', `지출일 ${xfMd(pd)}`)}</div>`;
  const miss = '<span class="cs-neg">확인 필요</span>';
  const sorted = [...rows.filter((r) => !r.off), ...rows.filter((r) => r.off)];
  const body = sorted.map((r) => `<tr class="row${r.off ? ' xf-off' : ''}" data-xrow="${esc(r.ref)}" aria-expanded="${XF.op.has(r.ref)}">${csTd('받는 곳', r.to ? csFoldName(r.to) : `<span class="name">${miss}<span class="cs-tog" aria-hidden="true"></span></span>`)}${csTd('은행', r.bank ? esc(r.bank) : miss)}${csTd('계좌번호', r.no ? `<span class="cs-n">${esc(r.no)}</span>` : miss)}${csTd('금액', `<b class="cs-n">${csWon(r.amt)}</b>${Number(r.amt) !== Number(r.amt0) && r.src !== 'add' ? '<span class="ci-dot" title="고친 금액"></span>' : ''}`)}${csTd('내용', esc(r.desc))}${csTd('근거', esc(r.basis))}${csTd('상태', xfStChip(r))}</tr>
    <tr class="cs-adet" data-xdet="${esc(r.ref)}"${XF.op.has(r.ref) ? '' : ' hidden'}><td colspan="7"><div class="cs-adet-in"><dl>
      <dt>가져온 곳</dt><dd>${XF_SRC[r.src]}${r.src === 'wc' && r.due ? ` 예정일 ${yymd(r.due)}` : ''}</dd>${Number(r.amt) !== Number(r.amt0) && r.src !== 'add' ? `<dt>원래 금액</dt><dd class="cs-n">${csWon(r.amt0)}</dd>` : ''}<dt>메모</dt><dd>${esc(r.memo || '없음')}</dd></dl>
      <div class="ci-btns">${r.inv ? `<button type="button" class="btn sm" data-ivgo="${esc(r.inv)}">세금계산서</button>` : ''}${ro ? '' : `${r.src === 'add' ? '' : `<button type="button" class="btn sm" data-xoff="${esc(r.ref)}">${r.off ? '다시 넣기' : '빼기'}</button>`}<button type="button" class="btn sm" data-xedit="${esc(r.ref)}">고치기</button>`}</div></div></td></tr>`).join('');
  const X = CS.f.xf.d, mailTo = [...(X.mail?.to || []), ...(X.mail?.cc || [])].map((a) => a.name || a.address).join(', ');
  const head = `<div class="xf-mon"><button type="button" class="btn sm icon" data-xfm="-1" aria-label="지난달">${ico('left', 'sm')}</button><b>${m.slice(0, 4)}년 ${Number(m.slice(5))}월</b><button type="button" class="btn sm icon" data-xfm="1" aria-label="다음 달">${ico('right', 'sm')}</button>${m !== XFE.target(today()) ? '<button type="button" class="btn sm" data-xfm="0">이번 요청</button>' : ''}</div>`;
  return `${head}${tiles}<section class="card xf-card"><div class="card-head"><h2>이체 요청<span class="n">${L.length}</span></h2><span class="meta" id="xf-meta">${esc(mailTo ? `받는 사람 ${mailTo}` : '받는 사람 없음')}</span><div class="act"><span class="cs-unit">단위: 원</span>${ro ? '' : `<button type="button" class="btn sm" data-xmail>받는 사람</button><button type="button" class="btn sm" data-xadd>${ico('plus', 'sm')}항목 추가</button><button type="button" class="btn primary sm" data-xdraft${XF.busy ? ' disabled' : ''}>${ico('mail', 'sm')}${dr?.id && !dr.sent ? '초안 다시 만들기' : '메일 초안'}</button>`}${dr?.web && !dr.sent && !ro ? `<a class="btn sm" href="${esc(dr.web)}" target="_blank" rel="noopener">초안 열기</a>` : ''}</div></div>
    ${rows.length ? `<table class="tbl cs-tbl cs-fold xf-tbl"><thead><tr><th>받는 곳</th><th>은행</th><th>계좌번호</th><th>금액</th><th>내용</th><th>근거</th><th class="chip-col">상태</th></tr></thead><tbody>${body}</tbody></table>` : '<div class="empty">이체할 건 없음</div>'}</section>`;
}

/* 줄 고치기: 받는 곳, 은행, 계좌는 받는 곳 장부에(다음 달에도), 금액, 내용, 근거, 상태, 메모는 그 달에만 */
function xfEdit(ref) {
  const m = xfMon(), add = !ref, r = add ? { ref: '', src: 'add', to: '', bank: '', no: '', amt: '', desc: '', basis: '', st: '요청 전', memo: '' } : xfRows(m).find((y) => y.ref === ref);
  if (!r) return;
  openSheet(`<h3>${add ? '이체 항목 추가' : '이체 항목 수정'}</h3><form class="cs-form">
    <div class="field"><label>받는 곳</label><input class="input" name="to" value="${esc(r.to)}" maxlength="60" autocomplete="off"${add ? ' required' : ''}></div>
    <div class="cs-pair"><div class="field"><label>은행</label><input class="input" name="bank" value="${esc(r.bank)}" maxlength="30" list="xf-banks" autocomplete="off"><datalist id="xf-banks">${CS_BANKS.map((b) => `<option value="${esc(b)}">`).join('')}</datalist></div>
      <div class="field"><label>계좌번호</label><input class="input" name="no" value="${esc(r.no)}" maxlength="40" inputmode="numeric" autocomplete="off"></div></div>
    <div class="cs-pair"><div class="field"><label>금액</label><input class="input cs-money" name="amt" value="${r.amt === '' ? '' : csWon(r.amt)}" inputmode="numeric" required autocomplete="off"></div>
      <div class="field"><label>상태</label><select class="select" name="st">${XFE.ST.map((t) => `<option ${t === r.st ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
    <div class="field"><label>내용</label><input class="input" name="desc" value="${esc(r.desc)}" maxlength="80" autocomplete="off"></div>
    <div class="field"><label>근거</label><input class="input" name="basis" value="${esc(r.basis)}" maxlength="80" autocomplete="off"></div>
    <div class="field"><label>메모</label><input class="input" name="memo" value="${esc(r.memo)}" maxlength="200" autocomplete="off"></div>
    <div class="cs-foot">${r.src === 'add' && !add ? '<button type="button" class="btn ghost cs-del" data-del>삭제</button>' : ''}<button type="button" class="btn" data-close>취소</button><button type="submit" class="btn primary">저장</button></div></form>`, (el, close) => {
    const f = el.querySelector('form'); csMoneyInputs(f); csSheetGuard(el, close);
    f.querySelector('[data-close]').onclick = () => close();
    f.querySelector('[data-del]')?.addEventListener('click', () => { if (!confirm(`${r.to || '이'} 항목을 지울까요?`)) return; close(); csAct('xf', (d) => { const M = xfMonD(d, m); M.add = M.add.filter((x) => `a:${x.id}` !== ref); }); });
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(f)), amt = csNum(v.amt), to = v.to.trim(), bank = v.bank.trim(), no = v.no.trim(), desc = v.desc.trim(), basis = v.basis.trim(), memo = v.memo.trim(), st = v.st;
      close();
      if (r.src === 'add') {
        const id = add ? uid() : ref.slice(2);
        csAct('xf', (d) => { const M = xfMonD(d, m), x = { id, to, bank, no, amt, desc, basis, st, memo }, i = M.add.findIndex((y) => y.id === id); if (i >= 0) Object.assign(M.add[i], x); else M.add.push(x); });
        return;
      }
      csAct('xf', (d) => {
        d.acct ||= {};
        d.acct[r.key] = { ...(d.acct[r.key] || {}), to, bank, no, ...(r.src === 'inv' ? {} : { basis }) };
        const M = xfMonD(d, m), o = M.rows[ref] || {};
        M.rows[ref] = { ...o, st, memo, desc, basis, ...(amt !== Number(r.amt0) ? { amt } : {}) };
        if (amt === Number(r.amt0)) delete M.rows[ref].amt;
      });
      if (r.inv) xfInvSt(r.inv, st, m);
    });
  });
}
// 세금계산서 줄의 상태를 세금계산서 탭 지급 상태와 맞춤
function xfInvSt(id, st, m) {
  const x = (CS.f.inv.d.items || []).find((y) => y.id === id); if (!x) return;
  const pd = XFE.payDay(m);
  if (st === '이체 완료' && x.st !== '지급 완료') csAct('inv', (d) => { const y = (d.items || []).find((z) => z.id === id); if (y) Object.assign(y, { st: '지급 완료', paid: y.paid || pd }); }, false);
  else if (st !== '이체 완료' && (x.st === '지급 완료' || (st === '요청함' && x.st === '미지급'))) csAct('inv', (d) => { const y = (d.items || []).find((z) => z.id === id); if (y) Object.assign(y, { st: '지급 예정', due: y.due || pd, paid: '', tx: '' }); }, false);
}
function xfMailEdit() {
  const X = CS.f.xf.d, lines = (A) => (A || []).map((a) => (a.name ? `${a.name} <${a.address}>` : a.address)).join('\n');
  openSheet(`<h3>받는 사람</h3><form class="cs-form">
    <div class="field"><label>받는 사람</label><textarea class="input" name="to" rows="2" autocomplete="off">${esc(lines(X.mail?.to))}</textarea></div>
    <div class="field"><label>참조</label><textarea class="input" name="cc" rows="4" autocomplete="off">${esc(lines(X.mail?.cc))}</textarea></div>
    <div class="cs-foot"><button type="button" class="btn" data-close>취소</button><button type="submit" class="btn primary">저장</button></div></form>`, (el, close) => {
    const f = el.querySelector('form'); csSheetGuard(el, close);
    f.querySelector('[data-close]').onclick = () => close();
    const parse = (s) => s.split(/[\n,;]+/).map((t) => t.trim()).filter(Boolean).map((t) => { const mt = t.match(/^(.*?)\s*<([^>]+)>$/); return mt ? { name: mt[1].trim(), address: mt[2].trim() } : { address: t }; }).filter((a) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a.address));
    f.addEventListener('submit', (e) => { e.preventDefault(); const to = parse(f.to.value), cc = parse(f.cc.value); if (!to.length) { toast('받는 사람 주소를 넣어 주세요'); return; } close(); csAct('xf', (d) => { d.mail = { ...(d.mail || {}), to, cc }; }); });
  });
}
async function xfDraft() {
  if (csRO() || XF.busy) return;
  const m = xfMon(), dr = CS.f.xf.d.mons?.[m]?.draft;
  if (!(CS.f.xf.d.mail?.to || []).length) { xfMailEdit(); return; }
  if (dr?.id && !dr.sent && !confirm('임시보관함의 지난 초안을 지우고 새로 만들까요?')) return;
  XF.busy = true; csDraw();
  try {
    const r = await XFE.draft(xfApi, xfD(), m, today());
    csAct('xf', (d) => { xfMonD(d, m).draft = { id: r.id, conv: r.conv, web: r.web, at: new Date().toISOString(), by: 'hand', n: r.n, tot: r.tot }; }, false);
    toast(`임시보관함에 저장했습니다${r.miss ? `, 계좌 확인 필요 ${r.miss}건` : ''}`);
  } catch (e) { toast(e.message || '초안을 만들지 못했습니다'); }
  finally { XF.busy = false; if (csOn() && csTab() === 'xfer' && !csTyping()) csDraw(); }
}
/* 초안을 보냈는지: 초안이 임시보관함에서 사라졌으면 보낸편지함에서 같은 대화를 찾아 보낸 날짜를 남기고, 보낸 줄은 요청함으로(세금계산서는 지급 예정).
   보낸편지함에도 없으면 지운 것으로 보고 초안 기록을 지움. 탁지원 계정에서 탭을 열 때, 5분에 한 번 */
async function xfSync() {
  if (csRO() || !CS.loaded || Date.now() - XF.syncAt < 300000) return;
  XF.syncAt = Date.now();
  const X = CS.f.xf.d;
  for (const [m, M] of Object.entries(X.mons || {})) {
    const dr = M.draft; if (!dr?.id || dr.sent) continue;
    let gone = false;
    try { const r = await G.get(`/me/messages/${encodeURIComponent(dr.id)}?$select=isDraft`); gone = !r?.isDraft; } catch (e) { if (e.status === 404) gone = true; else continue; }
    if (!gone) continue;
    let sent = '';
    if (dr.conv) try { const r = await G.get(`/me/mailFolders('sentitems')/messages?$filter=${encodeURIComponent(`conversationId eq '${dr.conv.replace(/'/g, "''")}'`)}&$select=sentDateTime&$top=5`); sent = (r.value || []).map((x) => x.sentDateTime).filter(Boolean).sort()[0] || ''; } catch { continue; }
    const refs = XFE.sendRows(XFE.gather(xfD(), m, today())).filter((r) => r.st === '요청 전');
    csAct('xf', (d) => {
      const N = xfMonD(d, m);
      if (!sent) { delete N.draft; return; }
      N.draft = { ...N.draft, sent: sent.slice(0, 10) };
      for (const r of refs) if (r.src === 'add') { const x = N.add.find((y) => `a:${y.id}` === r.ref); if (x && x.st === '요청 전') x.st = '요청함'; } else N.rows[r.ref] = { ...(N.rows[r.ref] || {}), st: '요청함' };
    }, csOn() && csTab() === 'xfer');
    if (sent) for (const r of refs.filter((y) => y.inv)) xfInvSt(r.inv, '요청함', m);
  }
}

document.addEventListener('click', (e) => {
  if (!csOn() || !e.target.closest('#cs-root') || csTab() !== 'xfer') return;
  const t = e.target;
  const mv = t.closest('[data-xfm]'); if (mv) { const n = Number(mv.dataset.xfm); XF.m = n ? XFE.ymAdd(xfMon(), n) : ''; viewSet('cash.xfm', XF.m); csDraw(); return; }
  if (t.closest('a[href],[data-ivgo]')) return;
  if (!csRO()) {
    if (t.closest('[data-xdraft]')) { xfDraft(); return; }
    if (t.closest('[data-xmail]')) { xfMailEdit(); return; }
    if (t.closest('[data-xadd]')) { xfEdit(''); return; }
    const xe = t.closest('[data-xedit]'); if (xe) { xfEdit(xe.dataset.xedit); return; }
    const xo = t.closest('[data-xoff]'); if (xo) { const ref = xo.dataset.xoff, m = xfMon(); csAct('xf', (d) => { const M = xfMonD(d, m), o = M.rows[ref] || {}; M.rows[ref] = { ...o, off: !o.off }; if (!M.rows[ref].off) delete M.rows[ref].off; }); return; }
  }
  if (t.closest('button,select,input')) return;
  const xr = t.closest('[data-xrow]'); if (xr) { const dt = document.querySelector(`[data-xdet="${CSS.escape(xr.dataset.xrow)}"]`); if (dt) { dt.hidden = !dt.hidden; xr.setAttribute('aria-expanded', String(!dt.hidden)); XF.op[dt.hidden ? 'delete' : 'add'](xr.dataset.xrow); } }
});
