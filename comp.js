/* 컴플 및 법률(#comp, 2026-12-11): 12/14부터 사이드바 'GP 등록'의 세 번째 탭(app.js renderGp). 안쪽 탭 줄은 GP 등록 탭 아래 단추 줄(.deal-sub). 처음엔 '컴플 점검' 한 화면(사용자 12/11 "추천대로, 웍스로 받을게", 메일 알림 없이 화면으로만),
   같은 날 사용자 "컴플 및 법률(리스크) 탭 하나 만들어서 사모펀드 운용사 표기 목록이랑 내부통제, 펀드관리 등 내용을 넣어두자"로 탭 묶음이 됨.
   탭: 점검(오늘 점검, 월간 리포트), 기한표, 외부 표기, 내부통제·펀드 관리(내부통제, 펀드 관리, 리스크 판정선), 결의·서류(마지막 탭은 viewGet cc.tab).
   데이터는 팀 파일함 '_웍스/컴플 점검/'. 이 PC 예약 작업 '유니버스 컴플 점검'(평일 08:00, compliance\comp_check.py)이
   latest.json(오늘 점검 결과, 기한표, 국회 법안, 서류, 감독기관 소식, 월간 목록)과 월간/YYYY-MM.json을 쓰고,
   compliance\risk_tab.json(외부 표기, 내부통제, 펀드 관리, 리스크 판정선. 컴플 및 법률 세션이 고치는 원본, 문구 그대로 보여 줌)을 같이 복사한다.
   월간 리포트의 확인 세 줄은 사람이 체크하고 '_웍스/컴플 점검/확인.json'에 남긴다({ 'YYYY-MM': { reg|cap|own: { s, v, by, at } } }).
   저장은 eTag로 충돌을 막고, 겹치면 다시 읽어 다시 적용한다(prep.js prSave와 같은 방식). 기준은 규정 노트 5-2절, 7-4절 */
const CC_DIR = '_웍스/컴플 점검';
const CC = { d: null, r: null, rErr: null, at: 0, err: '', months: {}, ok: null, okTag: null };
// [열쇠, 단추 이름, 그 화면에 이어서 그리는 칸]. 12/24 여덟 칸 → 다섯 칸(사용자 "컴플도", 시장동향과 같은 기준). 셋째 줄을 만들지 않고 짧은 표는 한 화면에 이어 붙임
const CC_TABS = [['today', '점검', ['today', 'month']], ['dl', '기한표', ['dl']], ['label', '외부 표기', ['label']], ['ic', '내부통제·펀드 관리', ['ic', 'fund', 'risk']], ['res', '결의·서류', ['res']]];
const ccUrl = (rel) => `/drives/${CFG.teamDrive}/root:/${`${CC_DIR}/${rel}`.split('/').map(encodeURIComponent).join('/')}:`;
const ccGet = async (rel) => JSON.parse((await G.get(`${ccUrl(rel)}/content`, { type: 'text' })) || '{}');
const ccMD = (s) => (s ? `${Number(s.slice(5, 7))}/${Number(s.slice(8, 10))}` : '-');
const ccDay = (s) => (s ? s.replace(/-/g, '.') : '-');
const CC_TONE = { 지남: 'red', 중요: 'red', '30일 안': 'amber', '확정 개정': 'amber', 변경: 'amber', 검토: 'blue', '60일 안': 'blue', '90일 안': 'blue', 모름: 'line', '기산 전': 'line', 정상: 'green', 이행: 'green', 참고: 'line' };
const ccChip = (s) => `<span class="chip ${CC_TONE[s] || 'line'}">${esc(s)}</span>`;
const ccLeft = (n) => (n == null ? '' : n < 0 ? `${-n}일 지남` : n === 0 ? '오늘' : `${n}일 남음`);
const ccLink = (t, url) => (url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>` : esc(t));
const ccV = (s) => esc(s || '-');
// 설립 후 결의·서류 상태 표시
const CC_RES_TONE = { 완료: 'green', 초안: 'blue', 양식만: 'amber', 예정: 'line', '해당 시': 'line' };
const ccResChip = (s) => (s ? `<span class="chip ${CC_RES_TONE[s] || 'line'}">${esc(s)}</span>` : '-');
// 외부 표기 보낸 기록 비고 칸: note, 첨부 파일명, Outlook 웹 메일 링크(있는 것만)
const ccSentNote = (x) => {
  const parts = [x.note ? `<div>${esc(x.note)}</div>` : '', x.file ? `<div class="cc-file">${esc(x.file)}</div>` : '',
    /^https:\/\//.test(x.mail_url || '') ? `<div><a class="cc-mail" href="${esc(x.mail_url)}" target="_blank" rel="noopener noreferrer">메일 열기</a></div>` : ''].join('');
  return parts ? `<div class="cc-note">${parts}</div>` : '-';
};

TAB_INFO.comp = {
  title: '컴플 및 법률',
  rows: [
    ['점검 시각', '평일 오전 8시, 이 PC에서 자동 점검'],
    ['오늘 점검', ['기한: 지났거나 30일 안에 오는 것', '서류: 30일 안에 제출 기한이 끝나는 인감증명서, 등기부등본(발급일부터 3개월)', '감독기관: 금융위 보도자료, 금감원 보도자료, 금감원 제재 공시 중 키워드 걸린 새 글', '국회: 계류 법안 처리 단계 변경', '법령: 매주 월요일 법령 갱신에서 새로 적힌 개정']],
    ['키워드', '사모, PEF, 기관전용, 업무집행사원, GP, 내부통제, 집합투자, 운용사'],
    ['분류', { table: [['분류', '처리'], ['확정 개정', '중요'], ['개정안', '검토'], ['제재 공시', 'GP·PEF 운용 건 중요, 관련 업무 검토'], ['보도자료', '참고'], ['보도자료 중 제목에 사모, PEF, 기관전용, 업무집행사원, GP', '검토']] }],
    ['기한 상태', ['지남, 30일 안, 60일 안, 90일 안, 모름, 기산 전 순서', '모름은 날짜를 추정하지 않고 확인처만 표시']],
    ['외부 표기, 내부통제, 펀드 관리, 리스크 판정선, 설립 후 결의·서류', '규정 노트 기준. 컴플 및 법률 담당이 고침'],
    ['설립 후 결의·서류', ['시점별로 묶음', '상태: 완료, 초안, 양식만, 예정, 해당 시', '안건 아래 작은 글씨는 결의요건과 근거']],
    ['월간 리포트', '매월 첫 영업일 생성. 확인 세 줄은 직접 체크'],
  ],
};

async function ccLoad(force) {
  if (!force && CC.d && Date.now() - CC.at < 5 * 60e3) return CC.d;
  const [d, r] = await Promise.all([ccGet('latest.json'), ccGet('risk_tab.json').catch((e) => { CC.rErr = e; return null; })]);
  CC.d = d; CC.r = r; if (r) CC.rErr = null; CC.at = Date.now(); CC.err = '';
  return CC.d;
}

async function renderComp(page, force) {
  let tab = viewGet('cc.tab', 'today');
  const cur = CC_TABS.find(([k, , parts]) => k === tab || parts.includes(tab)) || CC_TABS[0]; // 예전 여덟 칸 때 기억한 이름(fund, month 등)도 그 칸이 든 화면으로
  tab = cur[0];
  page.innerHTML = `<div class="page-head"><h1>컴플 및 법률</h1><span class="sub" id="cc-at"></span>
      <div class="tools">${infoBtn('comp')}<button class="btn ghost" id="cc-ref">${ico('refresh', 'sm')}새로고침</button></div></div>
    <div class="deal-sub cc-tabs" role="tablist">${CC_TABS.map(([k, n]) => `<button type="button" role="tab" data-cct="${k}" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}">${n}</button>`).join('')}</div>
    <div id="cc-body"><div class="empty">불러오는 중…</div></div>`;
  $('#cc-ref').onclick = () => renderComp(page, true);
  page.querySelectorAll('[data-cct]').forEach((b) => b.addEventListener('click', () => { viewSet('cc.tab', b.dataset.cct); renderComp(page); }));
  segFit(page.querySelector('.cc-tabs'));
  const body = $('#cc-body');
  try {
    const d = await ccLoad(force);
    if (route() !== 'comp' || !body.isConnected) return;
    const parts = CC.r ? cur[2] : cur[2].filter((k, i) => !i || k === 'month'); // 내용 파일이 없으면 안내는 한 번만
    body.innerHTML = parts.map(() => '<div></div>').join('');
    parts.forEach((k, i) => ccDraw(body.children[i], d, k));
  } catch (e) {
    if (!body.isConnected) return;
    body.innerHTML = `<section class="card"><div class="empty">${e.status === 404 ? '아직 점검 결과가 없습니다' : esc(errShow(e.message))}</div></section>`;
  }
}

// 표: cols는 열마다 클래스(빈 값은 남는 폭). 같은 폭 값 열은 cc-v
const ccCols = (...cls) => `<colgroup>${cls.map((c) => (c ? `<col class="${c}">` : '<col>')).join('')}</colgroup>`;

function ccDraw(body, d, tab) {
  const at = $('#cc-at');
  if (at) at.textContent = d.at ? `${ccDay(d.date)} ${d.at.slice(11, 16)} 점검` : '';
  const R = CC.r || {};
  const noR = `<section class="card cc-card"><div class="empty">${CC.rErr && CC.rErr.status !== 404 ? esc(errShow(CC.rErr.message)) : '내용 파일이 아직 없습니다'}</div></section>`;
  const basis = (t) => (t ? `<p class="cc-basis">${esc(t)}</p>` : '');
  if (tab === 'today') {
    const iss = d.issues || [], errs = d.errors || [];
    body.innerHTML = `
  <section class="card cc-card">
    <div class="card-head"><h2>오늘 점검</h2>${iss.length ? `<span class="chip red">이상 ${iss.length}건</span>` : ''}</div>
    ${errs.length ? `<div class="cc-err">${ico('alert', 'sm')}수집 안 됨: ${errs.map((e) => esc(e.src)).join(', ')}</div>` : ''}
    ${iss.length ? `<table class="tbl cc-tbl">${ccCols('', 'cc-v', 'cc-v', 'cc-v')}<thead><tr><th>내용</th><th>구분</th><th>날짜</th><th class="chip-col">상태</th></tr></thead><tbody>${iss.map((i) => `
      <tr><td data-h="내용"><div class="name">${ccLink(i.title, i.url)}</div><div class="cc-sub">${esc(i.sub || '')}</div></td>
        <td data-h="구분">${esc(i.kind)}</td><td data-h="날짜" class="num">${esc(ccDay(i.date))}${i.left != null ? `<div class="cc-sub">${esc(ccLeft(i.left))}</div>` : ''}</td><td data-h="상태">${ccChip(i.level)}</td></tr>`).join('')}</tbody></table>`
      : '<div class="empty">이상 없음</div>'}
  </section>
  <div class="cc-two">
    <section class="card cc-card">
      <div class="card-head"><h2>국회 계류 법안</h2></div>
      ${(d.bills || []).length ? `<table class="tbl cc-tbl">${ccCols('', 'cc-v', 'cc-v')}<thead><tr><th>의안</th><th>단계</th><th>날짜</th></tr></thead><tbody>${d.bills.map((b) => `
        <tr><td data-h="의안"><div class="name">${ccLink(b.name || b.no, b.url)}</div><div class="cc-sub">의안 ${esc(b.no)}</div></td><td data-h="단계">${esc(b.stage)}</td><td data-h="날짜" class="num">${esc(ccDay(b.date))}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">없음</div>'}
    </section>
    <section class="card cc-card">
      <div class="card-head"><h2>서류 유효기간</h2></div>
      ${(d.docs || []).length ? `<table class="tbl cc-tbl">${ccCols('', 'cc-v', 'cc-v')}<thead><tr><th>서류</th><th>발급일</th><th>제출 기한</th></tr></thead><tbody>${d.docs.map((x) => `
        <tr><td data-h="서류"><div class="name">${esc(x.kind)}</div><div class="cc-sub">${esc(x.who)}</div></td><td data-h="발급일" class="num">${esc(ccDay(x.issued))}</td>
          <td data-h="제출 기한" class="num">${esc(ccDay(x.until))}<div class="cc-sub ${x.left <= 30 ? 'warn' : ''}">${esc(ccLeft(x.left))}</div></td></tr>`).join('')}</tbody></table>` : '<div class="empty">발급일이 적힌 파일 없음</div>'}
    </section>
  </div>
  <section class="card cc-card">
    <div class="card-head"><h2>감독기관 소식</h2><span class="meta">${ccDay(d.since)}부터 키워드 걸린 글</span></div>
    ${(d.news || []).length ? `<table class="tbl cc-tbl">${ccCols('', 'cc-v', 'cc-v', 'cc-v')}<thead><tr><th>제목</th><th>출처</th><th>날짜</th><th class="chip-col">분류</th></tr></thead><tbody>${d.news.map((x) => `
      <tr><td data-h="제목"><div class="name">${ccLink(x.title, x.url)}</div><div class="cc-sub">${esc([x.kind, ...(x.kw || [])].join(' · '))}</div></td>
        <td data-h="출처">${esc(x.src)}</td><td data-h="날짜" class="num">${esc(ccDay(x.date))}</td><td data-h="분류">${ccChip(x.level)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">없음</div>'}
  </section>`;
  } else if (tab === 'label') {
    const L = R.external_label;
    if (!L) { body.innerHTML = noR; return; }
    const sent = [...(L.sent || [])].sort((a, b) => String(a.date).localeCompare(String(b.date)));
    body.innerHTML = `
  <section class="card cc-card">
    <div class="card-head"><h2>${esc(L.title || 'GP 등록 전 외부 표기')}</h2></div>
    <div class="card-body cc-txt">
      <p>${esc(L.rule || '')}</p>
      ${(L.replace_text || []).length ? `<h4>대체 문구</h4><ul class="cc-rep">${L.replace_text.map((s, i) => `<li><span>${esc(s)}</span><button class="btn sm" type="button" data-copy="${i}">${ico('file', 'sm')}복사</button></li>`).join('')}</ul>` : ''}
      ${L.judgment ? `<h4>판단</h4><p>${esc(L.judgment)}</p>` : ''}
    </div>
  </section>
  <section class="card cc-card">
    <div class="card-head"><h2>보낸 기록</h2><span class="meta">${sent.length}건</span></div>
    <table class="tbl cc-tbl">${ccCols('cc-w', 'cc-w', 'cc-w', 'cc-w', '', '')}<thead><tr><th>날짜</th><th>기관</th><th>담당자</th><th>보낸 사람</th><th>내용</th><th>비고</th></tr></thead><tbody>${sent.map((x) => `
      <tr><td data-h="날짜" class="num">${esc(ccDay(x.date))}</td><td data-h="기관">${ccV(x.org)}</td><td data-h="담당자">${ccV(x.person)}</td><td data-h="보낸 사람">${ccV(x.sender)}</td><td data-h="내용">${ccV(x.how)}</td><td data-h="비고">${ccSentNote(x)}</td></tr>`).join('')}</tbody></table>
  </section>`;
    body.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(L.replace_text[Number(b.dataset.copy)]); toast('복사했습니다'); } catch { toast('복사하지 못했습니다', { error: true }); }
    }));
  } else if (tab === 'ic') {
    const X = R.internal_control;
    if (!X) { body.innerHTML = noR; return; }
    body.innerHTML = `
  <section class="card cc-card">
    <div class="card-head"><h2>${esc(X.title || '내부통제')}</h2><span class="meta">${(X.items || []).length}건</span></div>
    ${basis(X.basis)}
    <table class="tbl cc-tbl">${ccCols('cc-n', '', 'cc-b', 'cc-b')}<thead><tr><th>항목</th><th>방식</th><th>근거</th><th>상태</th></tr></thead><tbody>${(X.items || []).map((x) => { const un = /^미정/.test(x.status || ''); return `
      <tr class="${un ? 'cc-undec' : ''}"><td data-h="항목"><div class="name">${ccV(x.item)}</div></td><td data-h="방식">${ccV(x.how)}</td><td data-h="근거">${ccV(x.basis)}</td><td data-h="상태" class="cc-st">${ccV(x.status)}</td></tr>`; }).join('')}</tbody></table>
  </section>`;
  } else if (tab === 'fund') {
    const X = R.fund;
    if (!X) { body.innerHTML = noR; return; }
    body.innerHTML = `
  <section class="card cc-card">
    <div class="card-head"><h2>${esc(X.title || '펀드 관리')}</h2><span class="meta">${(X.rules || []).length}건</span></div>
    ${basis(X.basis)}
    <table class="tbl cc-tbl">${ccCols('cc-n', '', 'cc-b')}<thead><tr><th>규칙</th><th>내용</th><th>근거</th></tr></thead><tbody>${(X.rules || []).map((x) => `
      <tr><td data-h="규칙"><div class="name">${ccV(x.rule)}</div></td><td data-h="내용">${ccV(x.detail)}</td><td data-h="근거">${ccV(x.basis)}</td></tr>`).join('')}</tbody></table>
  </section>`;
  } else if (tab === 'risk') {
    const X = R.risk_lines;
    if (!X) { body.innerHTML = noR; return; }
    body.innerHTML = `
  <section class="card cc-card">
    <div class="card-head"><h2>${esc(X.title || '리스크 판정선')}</h2></div>
    ${basis(X.basis)}
    <table class="tbl cc-tbl">${ccCols('cc-n', '', 'cc-b')}<thead><tr><th>판정선</th><th>의미</th><th>근거</th></tr></thead><tbody>${(X.items || []).map((x) => `
      <tr><td data-h="판정선"><div class="name">${ccV(x.line)}</div></td><td data-h="의미">${ccV(x.meaning)}</td><td data-h="근거">${ccV(x.basis)}</td></tr>`).join('')}</tbody></table>
  </section>`;
  } else if (tab === 'res') {
    const X = R.resolutions;
    if (!X) { body.innerHTML = noR; return; }
    const items = X.items || [], groups = new Map();
    [...items].sort((a, b) => String(a.when).localeCompare(String(b.when), 'ko', { numeric: true }) || (a.no || 0) - (b.no || 0))
      .forEach((x) => { const k = x.when || '기타'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); });
    const grpName = (k) => k.replace(/^\d+\.\s*/, '');
    body.innerHTML = `
  <section class="card cc-card">
    <div class="card-head"><h2>${esc(X.title || '설립 후 결의·서류')}</h2><span class="meta">${items.length}건</span></div>
    ${basis(X.basis)}
    ${X.folder || X.list_file ? `<div class="cc-path">${X.folder ? `<span>${ico('folder', 'sm')}${esc(X.folder)}</span>` : ''}${X.list_file ? `<span>${ico('file', 'sm')}${esc(X.list_file)}</span>` : ''}</div>` : ''}
    <table class="tbl cc-tbl cc-res">${ccCols('cc-v', '', 'cc-v', 'cc-v', 'cc-n', 'cc-n')}<thead><tr><th>회의</th><th>안건</th><th>구분</th><th class="chip-col">상태</th><th>만들 서류</th><th>확인할 점</th></tr></thead><tbody>${[...groups].map(([k, rows]) => `
      <tr class="cc-grp"><td colspan="6"><b>${esc(grpName(k))}</b><span>${rows.length}건</span></td></tr>${rows.map((x) => `
      <tr><td data-h="회의"><div class="cc-mt">${ccV(x.meeting)}</div>${x.session ? `<div class="cc-sub">${esc(x.session)}</div>` : ''}</td>
        <td data-h="안건"><div class="cc-ag"><div class="name"${x.source ? ` title="출처 ${esc(x.source)}"` : ''}>${ccV(x.agenda)}</div>${x.vote ? `<div class="cc-sub">결의 ${esc(x.vote)}</div>` : ''}${x.basis ? `<div class="cc-sub">근거 ${esc(x.basis)}</div>` : ''}</div></td>
        <td data-h="구분">${ccV(x.kind)}</td><td data-h="상태">${ccResChip(x.status)}</td><td data-h="만들 서류">${ccV(x.docs)}</td><td data-h="확인할 점">${ccV(x.note)}</td></tr>`).join('')}`).join('')}</tbody></table>
  </section>`;
  } else if (tab === 'dl') {
    const showAll = viewGet('cc.allDl', false);
    const dl = (d.deadlines || []).filter((r) => showAll || r.status !== '기산 전');
    const hidden = (d.deadlines || []).length - dl.length;
    body.innerHTML = `
  <section class="card cc-card">
    <div class="card-head"><h2>기한표</h2><span class="meta">${dl.length}건</span>
      ${hidden || showAll ? `<button class="btn ghost sm act" type="button" id="cc-alldl">${showAll ? '기산 전 숨기기' : `기산 전 ${hidden}건 보기`}</button>` : ''}</div>
    <table class="tbl cc-tbl">${ccCols('', 'cc-v', 'cc-v', 'cc-v', 'cc-v')}<thead><tr><th>의무</th><th>대상</th><th>기한</th><th class="chip-col">상태</th><th>확인처</th></tr></thead><tbody>${dl.map((r) => `
      <tr><td data-h="의무"><div class="name">${esc(r.duty)}</div><div class="cc-sub">${esc(r.basis || '')}${r.note ? ` · ${esc(r.note)}` : ''}</div></td>
        <td data-h="대상">${esc(r.target)}</td>
        <td data-h="기한" class="num">${r.due ? esc(ccDay(r.due)) : `<span class="cc-sub">${esc(r.rule || '-')}</span>`}${r.left != null && r.status !== '이행' ? `<div class="cc-sub">${esc(ccLeft(r.left))}</div>` : ''}</td>
        <td data-h="상태">${ccChip(r.status)}</td><td data-h="확인처">${esc(r.check || '-')}</td></tr>`).join('')}</tbody></table>
  </section>`;
    $('#cc-alldl')?.addEventListener('click', () => { viewSet('cc.allDl', !showAll); ccDraw(body, d, tab); });
  } else {
    body.innerHTML = `
  <section class="card cc-card">
    <div class="card-head"><h2>월간 리포트</h2></div>
    ${(d.months || []).length ? `<ul class="cc-months">${d.months.map((m) => `<li><button class="cc-month" type="button" data-ym="${esc(m)}">${ico('file', 'sm')}<span>${esc(`${m.slice(0, 4)}년 ${Number(m.slice(5))}월`)}</span></button></li>`).join('')}</ul>` : '<div class="empty">아직 없음</div>'}
  </section>`;
    body.querySelectorAll('[data-ym]').forEach((b) => b.addEventListener('click', () => ccMonth(b.dataset.ym)));
  }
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
