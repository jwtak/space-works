/* 자금 › 법인카드(2026-12-25 사용자 "웍스에 적으면 아마란스에 올라가게 만들자"): 카드 내역에 계정과목과 용도(전표적요)를 적는 탭. 자료는 cash 폴더 cards.json(대표님은 보기만).
   매일 08:20 cash-bal\run.py가 아마란스 카드 내역을 이 파일로 가져오고, 여기서 적은 것(dirty)을 아마란스 카드 내역의 계정과 적요로 올린다. 전표발행은 회계법인이 함.
   cards.json { items[{ id, key(아마란스 '승인일자_순번', 아직 내역이 없으면 ''), date, time, card, store, amt, acctCd, acctNm, use, dirty, up(올린 시각), docu(전표 처리됨), late(전표가 먼저 나가 못 올림),
                        rc[{ id(파일 항목), name, url }](영수증, 웍스에만) }],
                accts[[코드, 이름]], cards[카드 별칭], at(마지막 확인) }. 내역이 들어오기 전에 직접 적은 건은 카드, 금액, 날짜(하루 차이까지)로 짝을 맞춤(cards.py).
   영수증 파일은 팀 파일함 '03. 자금 관리/01. 월별 지출 증빙/YYYY-MM'에 'YYMMDD_법인카드 영수증_상호(금액원)'으로 둠(slPut). 아마란스에는 올리지 않음 */
const CK_TOP = ['복리후생비', '접대비', '여비교통비', '회의비', '소모품비', '사무용품비', '도서인쇄비', '통신비', '지급수수료'];
const CK = { mon: '' };
const CK_RC = '03. 자금 관리/01. 월별 지출 증빙';
const ckRcLink = (r, i, n) => `<a href="${esc(r.url)}" target="_blank" rel="noopener">${n > 1 ? `보기 ${i + 1}` : '보기'}</a>`;
const ckD = () => CS.f.cd.d;
const ckFull = (x) => !!(x.acctCd && x.use);
const ckSt = (x) => (x.late ? ['못 올림', 'red'] : x.docu ? ['전표 처리', 'line'] : !ckFull(x) ? ['적을 것', 'amber'] : !x.key ? ['내역 대기', 'line'] : x.dirty ? ['올릴 예정', 'blue'] : ['반영됨', 'green']);

function csCardHTML() {
  const d = ckD(), all = d.items, ro = csRO(), ym = csThisYm(), sum = (A) => A.reduce((s, x) => s + (x.amt || 0), 0);
  const now = all.filter((x) => csYm(x.date) === ym), todo = all.filter((x) => !x.docu && !ckFull(x));
  const mons = [...new Set(all.map((x) => csYm(x.date)))].sort().reverse(); if (!mons.includes(CK.mon)) CK.mon = '';
  const L = all.filter((x) => !CK.mon || csYm(x.date) === CK.mon).sort((a, b) => `${b.date}${b.time || ''}`.localeCompare(`${a.date}${a.time || ''}`));
  const by = d.cards.map((c) => [c, sum(now.filter((x) => x.card === c))]).filter(([, v]) => v).map(([c, v]) => `${esc(c)} ${csWon(v)}`).join(', ');
  const tiles = `<div class="tiles cs-tiles">${csTile('이번 달 사용', csV(sum(now)), 'blue', by || `${now.length}건`)}${csTile('적을 것', csV(todo.length, '건'), 'amber', todo.length ? `${csWon(sum(todo))}원` : '')}</div>`;
  const body = L.map((x) => {
    const [st, c] = ckSt(x), ed = !ro, rc = x.rc || [];
    return `<tr class="${ed ? 'row' : ''}"${ed ? ` data-kedit="${esc(x.id)}"` : ''}>${csTd('사용일', `<span class="cs-n">${yymd(x.date)}</span>`)}${csTd('카드', esc(x.card || ''))}${csTd('사용처', esc(x.store || ''))}${csTd('금액', `<span class="cs-n">${csWon(x.amt)}</span>`)}${csTd('계정과목', esc(x.acctNm || ''))}${csTd('용도', esc(x.use || ''))}${csTd('영수증', rc.map((r, i) => ckRcLink(r, i, rc.length)).join(' '))}${csTd('상태', `<span class="chip ${c}">${st}</span>`)}</tr>`;
  }).join('');
  const sel = mons.length > 1 ? `<select class="select sm" data-kmon aria-label="월"><option value="">전체</option>${mons.map((m) => `<option value="${m}"${m === CK.mon ? ' selected' : ''}>${csYmTxt(m)}</option>`).join('')}</select>` : '';
  return `${tiles}<section class="card ck-card"><div class="card-head"><h2>법인카드<span class="n">${L.length}</span></h2><div class="act">${d.at ? `<span class="cs-unit">아마란스 확인 ${yymd(d.at)} ${esc(d.at.slice(11, 16))}</span>` : ''}<span class="cs-unit">단위: 원</span>${sel}${ro ? '' : `<button type="button" class="btn primary sm" data-kadd>${ico('plus', 'sm')}사용 내역 추가</button>`}</div></div>
    ${L.length ? `<table class="tbl cs-tbl ck-tbl"><thead><tr><th>사용일</th><th>카드</th><th>사용처</th><th>금액</th><th>계정과목</th><th>용도</th><th>영수증</th><th class="chip-col">상태</th></tr></thead><tbody>${body}</tbody></table>` : '<div class="empty">카드 사용 내역 없음</div>'}</section>`;
}

async function ckRcPut(file, x) {
  const safe = (s) => String(s || '').replace(/[\\/:*?"<>|#%]/g, ' ').replace(/\s+/g, ' ').trim(), ext = (/\.[a-z0-9]{2,5}$/i.exec(file.name)?.[0] || (file.type === 'application/pdf' ? '.pdf' : '.jpg')).toLowerCase();
  const j = await slPut(`${CK_RC}/${csYm(x.date)}/${x.date.slice(2).replace(/-/g, '')}_법인카드 영수증_${safe(x.store)}(${csWon(x.amt)}원)${ext}`, file, file.type || 'application/octet-stream', 'rename');
  return { id: j.id, name: j.name, url: j.webUrl };
}
function ckEdit(id) {
  const d = ckD(), x = d.items.find((y) => y.id === id) || { id: '', key: '', date: today(), card: d.cards[1] || d.cards[0], store: '', amt: '', acctCd: '', use: '' };
  const A = d.accts || [], top = CK_TOP.map((n) => A.find((a) => a[1] === n)).filter(Boolean), rest = A.filter((a) => !top.includes(a));
  const opt = (a) => `<option value="${esc(a[0])}"${a[0] === x.acctCd ? ' selected' : ''}>${esc(a[1])}</option>`;
  const lost = x.acctCd && !A.some((a) => a[0] === x.acctCd) ? opt([x.acctCd, x.acctNm]) : '';
  openSheet(`<h3>${x.id ? '카드 사용 내역' : '사용 내역 추가'}</h3><form class="cs-form">
    ${x.key ? `<dl class="ck-info"><dt>사용일</dt><dd class="cs-n">${yymd(x.date)}</dd><dt>카드</dt><dd>${esc(x.card)}</dd><dt>사용처</dt><dd>${esc(x.store)}</dd><dt>금액</dt><dd class="cs-n">${csWon(x.amt)}원</dd>${x.docu ? `<dt>계정과목</dt><dd>${esc(x.acctNm || '')}</dd><dt>용도</dt><dd>${esc(x.use || '')}</dd>` : ''}</dl>` : `<div class="cs-pair"><div class="field"><label>사용일</label><input class="input" type="date" name="date" value="${esc(x.date)}" max="${today()}" required></div>
      <div class="field"><label>카드</label><select class="select" name="card">${d.cards.map((c) => `<option${c === x.card ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></div></div>
    <div class="cs-pair"><div class="field"><label>사용처</label><input class="input" name="store" value="${esc(x.store)}" maxlength="40" required autocomplete="off"></div>
      <div class="field"><label>금액</label><input class="input cs-money" name="amt" value="${x.amt === '' ? '' : csWon(x.amt)}" inputmode="numeric" required autocomplete="off"></div></div>`}
    ${x.docu ? '' : `<div class="field"><label>계정과목</label><select class="select" name="acct"><option value="">선택</option>${lost}<optgroup label="자주 쓰는 계정">${top.map(opt).join('')}</optgroup><optgroup label="그 밖">${rest.map(opt).join('')}</optgroup></select></div>
    <div class="field"><label>용도</label><input class="input" name="use" value="${esc(x.use || '')}" maxlength="80" placeholder="예: 주말 근무 식대" autocomplete="off"></div>`}
    <div class="field"><label>영수증</label><ul class="ck-rc" data-rcl></ul><label class="btn sm">${ico('clip', 'sm')}사진이나 PDF<input type="file" accept="image/*,application/pdf" multiple hidden data-rcf></label></div>
    <div class="cs-foot">${x.id && !x.key ? '<button type="button" class="btn ghost cs-del" data-del>삭제</button>' : ''}<button type="button" class="btn" data-close>취소</button><button type="submit" class="btn primary">저장</button></div></form>`, (el, close) => {
    const f = el.querySelector('form'); csMoneyInputs(f); csSheetGuard(el, close);
    f.querySelector('[data-close]').onclick = () => close();
    let keep = [...(x.rc || [])], add = [];
    const list = f.querySelector('[data-rcl]'), draw = () => {
      list.innerHTML = [...keep.map((r, i) => [`<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.name)}</a>`, `k${i}`]), ...add.map((r, i) => [`<span>${esc(r.name)}</span>`, `a${i}`])]
        .map(([t, k]) => `<li>${t}<button type="button" class="btn ghost sm" data-rcx="${k}">빼기</button></li>`).join('');
    };
    draw();
    f.querySelector('[data-rcf]').addEventListener('change', (e) => { add.push(...e.target.files); e.target.value = ''; draw(); });
    list.addEventListener('click', (e) => { const k = e.target.closest('[data-rcx]')?.dataset.rcx; if (k) { (k[0] === 'k' ? keep : add).splice(Number(k.slice(1)), 1); draw(); } });
    f.querySelector('[data-del]')?.addEventListener('click', () => {
      if (!confirm(`${x.store} ${csWon(x.amt)}원 내역을 지울까요?`)) return;
      close(); csAct('cd', (q) => { q.items = q.items.filter((y) => y.id !== x.id || y.key); });
    });
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(f)), nid = x.id || uid(), acctCd = v.acct || '', use = (v.use || '').trim().replace(/\s+/g, ' ');
      const w = { acctCd, acctNm: (A.find((a) => a[0] === acctCd) || [, acctCd && x.acctNm])[1] || '', use };
      const base = x.key ? null : { date: fixYmd(v.date) || today(), card: v.card, store: v.store.trim(), amt: csNum(v.amt) };
      if (base && !(base.amt > 0)) { toast('금액을 확인해 주세요'); return; }
      const up = [], b = f.querySelector('[type=submit]');
      if (add.length) {
        b.disabled = true; b.textContent = '올리는 중…';
        try { for (const file of add) up.push(await ckRcPut(file, base || x)); } catch (er) {
          keep.push(...up); add = add.slice(up.length); draw(); b.disabled = false; b.textContent = '저장'; toast(er.message || '영수증을 올리지 못했습니다'); return;
        }
      }
      const gone = new Set((x.rc || []).filter((r) => !keep.includes(r)).map((r) => r.id)), more = [...keep.filter((r) => !(x.rc || []).includes(r)), ...up];
      close();
      // 저장하는 사이 아마란스 내역과 짝이 맞았으면(key가 생김) 사용일, 금액은 그쪽 값을 둠
      csAct('cd', (q) => {
        let y = q.items.find((z) => z.id === nid); if (!y) { y = { id: nid, key: '' }; q.items.push(y); }
        const rc = [...(y.rc || []).filter((r) => !gone.has(r.id) && !more.some((m) => m.id === r.id)), ...more];
        if (rc.length) y.rc = rc; else delete y.rc;
        if (y.docu) return;
        if (base && !y.key) Object.assign(y, base);
        if (y.acctCd !== w.acctCd || y.use !== w.use) Object.assign(y, w, { dirty: true });
      });
    });
  });
}

document.addEventListener('click', (e) => {
  if (!csOn() || csRO() || csTab() !== 'card' || !e.target.closest('#cs-root')) return;
  if (e.target.closest('a[href]')) return;
  if (e.target.closest('[data-kadd]')) { ckEdit(''); return; }
  const r = e.target.closest('[data-kedit]'); if (r) ckEdit(r.dataset.kedit);
});
document.addEventListener('change', (e) => { if (csOn() && e.target.matches('#cs-root [data-kmon]')) { CK.mon = e.target.value; csDraw(); } });
