/* 컴플 점검(#comp, 2026-12-11): 공통업무 > 금감원 면담 아래. 사용자 확정(12/11 "추천대로, 웍스로 받을게"), 메일 알림 없이 화면으로만.
   데이터는 팀 파일함 '_웍스/컴플 점검/'. 이 PC 예약 작업 '유니버스 컴플 점검'(평일 08:00, compliance\comp_check.py)이
   latest.json(오늘 점검 결과, 기한표, 국회 법안, 서류, 감독기관 소식, 월간 목록)과 월간/YYYY-MM.json을 쓴다(OneDrive 동기화 폴더에 복사).
   월간 리포트의 확인 세 줄은 사람이 체크하고 '_웍스/컴플 점검/확인.json'에 남긴다({ 'YYYY-MM': { reg|cap|own: { s, v, by, at } } }).
   저장은 eTag로 충돌을 막고, 겹치면 다시 읽어 다시 적용한다(prep.js prSave와 같은 방식). 기준은 규정 노트 5-2절, 7-4절 */
const CC_DIR = '_웍스/컴플 점검';
const CC = { d: null, at: 0, err: '', months: {}, ok: null, okTag: null };
const ccUrl = (rel) => `/drives/${CFG.teamDrive}/root:/${`${CC_DIR}/${rel}`.split('/').map(encodeURIComponent).join('/')}:`;
const ccGet = async (rel) => JSON.parse((await G.get(`${ccUrl(rel)}/content`, { type: 'text' })) || '{}');
const ccMD = (s) => (s ? `${Number(s.slice(5, 7))}/${Number(s.slice(8, 10))}` : '-');
const ccDay = (s) => (s ? s.replace(/-/g, '.') : '-');
const CC_TONE = { 지남: 'red', 중요: 'red', '30일 안': 'amber', '확정 개정': 'amber', 변경: 'amber', 검토: 'blue', '60일 안': 'blue', '90일 안': 'blue', 모름: 'line', '기산 전': 'line', 정상: 'green', 이행: 'green', 참고: 'line' };
const ccChip = (s) => `<span class="chip ${CC_TONE[s] || 'line'}">${esc(s)}</span>`;
const ccLeft = (n) => (n == null ? '' : n < 0 ? `${-n}일 지남` : n === 0 ? '오늘' : `${n}일 남음`);
const ccLink = (t, url) => (url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>` : esc(t));

TAB_INFO.comp = {
  title: '컴플 점검',
  rows: [
    ['점검 시각', '평일 오전 8시, 이 PC에서 자동 점검'],
    ['오늘 점검', ['기한: 지났거나 30일 안에 오는 것', '서류: 30일 안에 제출 기한이 끝나는 인감증명서, 등기부등본(발급일부터 3개월)', '감독기관: 금융위 보도자료, 금감원 보도자료, 금감원 제재 공시 중 키워드 걸린 새 글', '국회: 계류 법안 처리 단계 변경', '법령: 매주 월요일 법령 갱신에서 새로 적힌 개정']],
    ['키워드', '사모, PEF, 기관전용, 업무집행사원, GP, 내부통제, 집합투자, 운용사'],
    ['분류', { table: [['분류', '처리'], ['확정 개정', '중요'], ['개정안', '검토'], ['제재 공시', 'GP·PEF 운용 건 중요, 관련 업무 검토'], ['보도자료', '참고'], ['보도자료 중 제목에 사모, PEF, 기관전용, 업무집행사원, GP', '검토']] }],
    ['기한 상태', ['지남, 30일 안, 60일 안, 90일 안, 모름, 기산 전 순서', '모름은 날짜를 추정하지 않고 확인처만 표시']],
    ['월간 리포트', '매월 첫 영업일 생성. 확인 세 줄은 직접 체크'],
  ],
};

async function ccLoad(force) {
  if (!force && CC.d && Date.now() - CC.at < 5 * 60e3) return CC.d;
  CC.d = await ccGet('latest.json'); CC.at = Date.now(); CC.err = '';
  return CC.d;
}

async function renderComp(page, force) {
  page.innerHTML = `<div class="page-head"><h1>컴플 점검</h1><span class="sub" id="cc-at"></span>
      <div class="tools">${infoBtn('comp')}<button class="btn ghost" id="cc-ref">${ico('refresh', 'sm')}새로고침</button></div></div>
    <div id="cc-body"><div class="empty">불러오는 중…</div></div>`;
  $('#cc-ref').onclick = () => renderComp(page, true);
  const body = $('#cc-body');
  try {
    const d = await ccLoad(force);
    if (route() !== 'comp' || !body.isConnected) return;
    ccDraw(body, d);
  } catch (e) {
    if (!body.isConnected) return;
    body.innerHTML = `<section class="card"><div class="empty">${e.status === 404 ? '아직 점검 결과가 없습니다' : esc(errShow(e.message))}</div></section>`;
  }
}

function ccDraw(body, d) {
  const at = $('#cc-at');
  if (at) at.textContent = d.at ? `${ccDay(d.date)} ${d.at.slice(11, 16)} 점검` : '';
  const iss = d.issues || [], errs = d.errors || [];
  const showAll = viewGet('cc.allDl', false);
  const dl = (d.deadlines || []).filter((r) => showAll || r.status !== '기산 전');
  const hidden = (d.deadlines || []).length - dl.length;
  const cols = (n) => `<colgroup><col>${'<col class="cc-v">'.repeat(n)}</colgroup>`;
  body.innerHTML = `
  <section class="card cc-card">
    <div class="card-head"><h2>오늘 점검</h2>${iss.length ? `<span class="chip red">이상 ${iss.length}건</span>` : ''}</div>
    ${errs.length ? `<div class="cc-err">${ico('alert', 'sm')}수집 안 됨: ${errs.map((e) => esc(e.src)).join(', ')}</div>` : ''}
    ${iss.length ? `<table class="tbl cc-tbl">${cols(3)}<thead><tr><th>내용</th><th>구분</th><th>날짜</th><th class="chip-col">상태</th></tr></thead><tbody>${iss.map((i) => `
      <tr><td data-h="내용"><div class="name">${ccLink(i.title, i.url)}</div><div class="cc-sub">${esc(i.sub || '')}</div></td>
        <td data-h="구분">${esc(i.kind)}</td><td data-h="날짜" class="num">${esc(ccDay(i.date))}${i.left != null ? `<div class="cc-sub">${esc(ccLeft(i.left))}</div>` : ''}</td><td data-h="상태">${ccChip(i.level)}</td></tr>`).join('')}</tbody></table>`
      : '<div class="empty">이상 없음</div>'}
  </section>
  <section class="card cc-card">
    <div class="card-head"><h2>기한표</h2><span class="meta">${dl.length}건</span>
      ${hidden || showAll ? `<button class="btn ghost sm act" type="button" id="cc-alldl">${showAll ? '기산 전 숨기기' : `기산 전 ${hidden}건 보기`}</button>` : ''}</div>
    <table class="tbl cc-tbl">${cols(4)}<thead><tr><th>의무</th><th>대상</th><th>기한</th><th class="chip-col">상태</th><th>확인처</th></tr></thead><tbody>${dl.map((r) => `
      <tr><td data-h="의무"><div class="name">${esc(r.duty)}</div><div class="cc-sub">${esc(r.basis || '')}${r.note ? ` · ${esc(r.note)}` : ''}</div></td>
        <td data-h="대상">${esc(r.target)}</td>
        <td data-h="기한" class="num">${r.due ? esc(ccDay(r.due)) : `<span class="cc-sub">${esc(r.rule || '-')}</span>`}${r.left != null && r.status !== '이행' ? `<div class="cc-sub">${esc(ccLeft(r.left))}</div>` : ''}</td>
        <td data-h="상태">${ccChip(r.status)}</td><td data-h="확인처">${esc(r.check || '-')}</td></tr>`).join('')}</tbody></table>
  </section>
  <div class="cc-two">
    <section class="card cc-card">
      <div class="card-head"><h2>국회 계류 법안</h2></div>
      ${(d.bills || []).length ? `<table class="tbl cc-tbl">${cols(2)}<thead><tr><th>의안</th><th>단계</th><th>날짜</th></tr></thead><tbody>${d.bills.map((b) => `
        <tr><td data-h="의안"><div class="name">${ccLink(b.name || b.no, b.url)}</div><div class="cc-sub">의안 ${esc(b.no)}</div></td><td data-h="단계">${esc(b.stage)}</td><td data-h="날짜" class="num">${esc(ccDay(b.date))}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">없음</div>'}
    </section>
    <section class="card cc-card">
      <div class="card-head"><h2>서류 유효기간</h2></div>
      ${(d.docs || []).length ? `<table class="tbl cc-tbl">${cols(2)}<thead><tr><th>서류</th><th>발급일</th><th>제출 기한</th></tr></thead><tbody>${d.docs.map((x) => `
        <tr><td data-h="서류"><div class="name">${esc(x.kind)}</div><div class="cc-sub">${esc(x.who)}</div></td><td data-h="발급일" class="num">${esc(ccDay(x.issued))}</td>
          <td data-h="제출 기한" class="num">${esc(ccDay(x.until))}<div class="cc-sub ${x.left <= 30 ? 'warn' : ''}">${esc(ccLeft(x.left))}</div></td></tr>`).join('')}</tbody></table>` : '<div class="empty">발급일이 적힌 파일 없음</div>'}
    </section>
  </div>
  <section class="card cc-card">
    <div class="card-head"><h2>감독기관 소식</h2><span class="meta">${ccDay(d.since)}부터 키워드 걸린 글</span></div>
    ${(d.news || []).length ? `<table class="tbl cc-tbl">${cols(3)}<thead><tr><th>제목</th><th>출처</th><th>날짜</th><th class="chip-col">분류</th></tr></thead><tbody>${d.news.map((x) => `
      <tr><td data-h="제목"><div class="name">${ccLink(x.title, x.url)}</div><div class="cc-sub">${esc([x.kind, ...(x.kw || [])].join(' · '))}</div></td>
        <td data-h="출처">${esc(x.src)}</td><td data-h="날짜" class="num">${esc(ccDay(x.date))}</td><td data-h="분류">${ccChip(x.level)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">없음</div>'}
  </section>
  <section class="card cc-card">
    <div class="card-head"><h2>월간 리포트</h2></div>
    ${(d.months || []).length ? `<ul class="cc-months">${d.months.map((m) => `<li><button class="cc-month" type="button" data-ym="${esc(m)}">${ico('file', 'sm')}<span>${esc(`${m.slice(0, 4)}년 ${Number(m.slice(5))}월`)}</span></button></li>`).join('')}</ul>` : '<div class="empty">아직 없음</div>'}
  </section>`;
  $('#cc-alldl')?.addEventListener('click', () => { viewSet('cc.allDl', !showAll); ccDraw(body, d); });
  body.querySelectorAll('[data-ym]').forEach((b) => b.addEventListener('click', () => ccMonth(b.dataset.ym)));
}

// ---------- 월간 리포트(겹 창) ----------
async function ccOkLoad() {
  let d = {}, tag = null;
  try {
    const meta = await G.get(`${ccUrl('확인.json')}?$select=eTag`);
    d = JSON.parse((await G.get(`${ccUrl('확인.json')}/content`, { type: 'text' })) || '{}'); tag = meta.eTag;
  } catch (e) { if (e.status !== 404) throw e; }
  CC.ok = d && typeof d === 'object' ? d : {}; CC.okTag = tag;
}
async function ccOkSave(fn) {
  for (let i = 0; i < 4; i++) {
    if (i || !CC.ok) await ccOkLoad();
    fn(CC.ok);
    try {
      const r = await G.put(`${ccUrl('확인.json')}/content${CC.okTag ? '' : '?@microsoft.graph.conflictBehavior=fail'}`, JSON.stringify(CC.ok, null, 1),
        { headers: { 'Content-Type': 'application/json', ...(CC.okTag ? { 'If-Match': CC.okTag } : {}) } });
      CC.okTag = r?.eTag || null;
      return;
    } catch (e) { if (![409, 412].includes(e.status)) throw e; }
  }
  throw new Error('다른 분이 동시에 고치고 있습니다. 잠시 후 다시 해 주세요');
}

async function ccMonth(ym) {
  openSheet(`<div class="cc-mh"><h3>컴플 월간 리포트 ${esc(`${ym.slice(0, 4)}년 ${Number(ym.slice(5))}월`)}</h3></div><div id="cc-mb"><div class="empty">불러오는 중…</div></div>`, async (sheet) => {
    const mb = sheet.querySelector('#cc-mb');
    try {
      const [m] = await Promise.all([CC.months[ym] ? CC.months[ym] : ccGet(`월간/${ym}.json`), ccOkLoad()]);
      CC.months[ym] = m;
      if (mb.isConnected) ccMonthDraw(mb, m);
    } catch (e) { if (mb.isConnected) mb.innerHTML = `<div class="empty">${esc(errShow(e.message))}</div>`; }
  }, 'cc-sheet');
}

function ccMonthDraw(mb, m) {
  const ok = (CC.ok || {})[m.ym] || {};
  const who = (x) => (x?.by ? `${x.by} ${ccMD((x.at || '').slice(0, 10))}` : '');
  const seal = Object.entries(m.seal || {});
  const dl = (m.deadlines || []).filter((r) => r.status !== '기산 전');
  const pre = (m.deadlines || []).length - dl.length;
  mb.innerHTML = `
    <div class="cc-msec"><h4>확인 항목</h4><ul class="cc-checks">${(m.checks || []).map((c) => { const v = ok[c.id] || {}; return `
      <li><label class="cc-ck"><input type="checkbox" class="check" data-ck="${esc(c.id)}" ${v.s ? 'checked' : ''}><span>${esc(c.t)}</span></label>
        ${c.val ? `<input class="input cc-val" data-cv="${esc(c.id)}" value="${esc(v.v || '')}" placeholder="자기자본, 잠식률" aria-label="자기자본과 잠식률">` : ''}
        <span class="cc-who">${esc(who(v))}</span></li>`; }).join('')}</ul></div>
    <div class="cc-msec"><h4>기한표</h4><ul class="cc-mlist">${dl.map((r) => `<li>${ccChip(r.status)}<span class="t">${esc(r.duty)}</span><span class="m">${esc(r.due ? ccDay(r.due) : r.check ? `확인처 ${r.check}` : '-')}</span></li>`).join('')}${pre ? `<li><span class="chip line">기산 전</span><span class="t">${pre}건</span></li>` : ''}</ul></div>
    <div class="cc-msec"><h4>감독기관 소식 ${(m.news || []).length}건</h4>${(m.news || []).length ? `<ul class="cc-mlist">${m.news.map((x) => `<li>${ccChip(x.level)}<span class="t">${ccLink(x.title, x.url)}</span><span class="m">${esc(ccMD(x.date))}</span></li>`).join('')}</ul>` : '<div class="cc-none">없음</div>'}</div>
    <div class="cc-msec"><h4>법령 개정 ${(m.laws || []).length}건</h4>${(m.laws || []).length ? `<ul class="cc-mlist">${m.laws.map((x) => `<li><span class="t">${esc(x.text)}</span><span class="m">${esc(ccMD(x.date))}</span></li>`).join('')}</ul>` : '<div class="cc-none">없음</div>'}</div>
    <div class="cc-msec"><h4>국회 계류 법안</h4><ul class="cc-mlist">${(m.bills || []).map((b) => `<li><span class="t">${ccLink(b.name || b.no, b.url)}</span><span class="m">${esc(b.stage)}</span></li>`).join('')}</ul></div>
    <div class="cc-msec"><h4>인감대장 날인</h4>${seal.length ? `<ul class="cc-mlist">${seal.map(([k, v]) => `<li><span class="t">${esc(k)}</span><span class="m">${v['건수']}건${v['인감증명서 부수'] != null ? `, 인감증명서 ${v['인감증명서 부수']}부` : ''}</span></li>`).join('')}</ul>` : `<div class="cc-none">${esc(m.sealErr || '없음')}</div>`}</div>`;
  const save = (id, patch) => ccOkSave((d) => { const o = (d[m.ym] ||= {}); o[id] = { ...(o[id] || {}), ...patch, by: myName(), at: new Date().toISOString() }; })
    .then(() => { const li = mb.querySelector(`[data-ck="${id}"]`)?.closest('li'); const w = li?.querySelector('.cc-who'); if (w) w.textContent = who(CC.ok[m.ym][id]); })
    .catch((e) => toast(e.message, { error: true }));
  mb.querySelectorAll('[data-ck]').forEach((c) => c.addEventListener('change', () => save(c.dataset.ck, { s: c.checked })));
  mb.querySelectorAll('[data-cv]').forEach((c) => c.addEventListener('change', () => save(c.dataset.cv, { v: c.value.trim() })));
}
