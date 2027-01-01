/* 법인카드(2026-12-25 사용자 "웍스에 적으면 아마란스에 올라가게 만들자"): 카드 내역에 계정과목과 용도(전표적요)를 적음. 화면은 둘(2026-12-27): 개인업무 › 법인카드(#card, 내 카드와 남은 한도, 탁지원과 유선열 계정만), 자금 › 법인카드(모든 카드).
   자료는 팀 파일함 _웍스/법인카드/법인카드.json(CS_CARD). 유선열 대표도 본인 카드를 적어야 해서 읽기 공유인 cash 폴더에서 옮김(12/27).
   매일 08:20 cash-bal\run.py(또는 '새로고침'을 누르면 회사 PC의 watch.py)가 아마란스 카드 내역을 이 파일로 가져오고, 여기서 적은 것(dirty)을 아마란스 카드 내역의 계정과 적요로 올린다. 전표발행은 회계법인이 함.
   법인카드.json { items[{ id, key(아마란스 '승인일자_순번', 아직 내역이 없으면 ''), date, time, card, store, amt, acctCd, acctNm, use, dirty, up(올린 시각), docu(전표 처리됨), late(전표가 먼저 나가 못 올림), req·rt·who(공용카드 대장: 지출결의서 id와 제목, 사용자. 웍스에만),
                        rc[{ id(파일 항목), name, url }](영수증, 웍스에만) }],
                accts[[코드, 이름]], cards[카드 별칭], lim{ 이름: [[시작 월, 월 한도]] }, rule{ title, asof, rows }('사용 규정' 단추, TAB_INFO 모양. 저장소가 공개라 문구를 자료에만 둠), at(마지막 확인) }. 내역이 들어오기 전에 직접 적은 건은 카드, 금액, 날짜(하루 차이까지)로 짝을 맞춤(cards.py).
   영수증 파일은 팀 파일함 '03. 자금 관리/01. 월별 지출 증빙/YYYY-MM'에 'YYMMDD_법인카드 영수증_상호(금액원)'으로 둠(slPut). 아마란스에는 올리지 않음 */
const CK_TOP = ['복리후생비', '접대비', '여비교통비', '회의비', '소모품비', '사무용품비', '도서인쇄비', '통신비', '지급수수료'];
const CK = { card: '', err: '', rf: false, op: new Set() }; // op 펼친 지난달(표 + 'YYYY-MM')
// 자주 쓰는 용도(2027-01-01 사용자 "클릭 하면 계정과목까지 자동으로 입력"). [용도, 계정과목, 누른 뒤 고쳐 쓸 앞 글자 수(0 = 맨 앞에 커서)]
const CK_USE = [['평일 점심 식대', '복리후생비'], ['평일 야근 식대', '복리후생비'], ['평일 근무 음료', '복리후생비'], ['주말 근무 식대', '복리후생비'], ['주말 근무 음료', '복리후생비'], ['출장 식대', '복리후생비', 0], ['출장 교통비', '여비교통비', 0], ['거래처 접대', '접대비', 3], ['사무용품 구매', '사무용품비', 0]];
// 위 목록에 최근 90일 안에 같은 말로 세 번 넘게 적은 것을 더함
function ckUses() {
  const n = {}, from = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10);
  ckD().items.forEach((x) => { if (ckFull(x) && x.acctNm && x.date >= from && ckSee().includes(x.card) && !CK_USE.some(([u]) => u === x.use)) { const k = `${x.use}|${x.acctNm}`; n[k] = (n[k] || 0) + 1; } });
  return [...CK_USE, ...Object.entries(n).filter(([, c]) => c >= 3).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => k.split('|'))].filter(([, a]) => (ckD().accts || []).some((y) => y[1] === a));
}
const CK_CO = '공용', CK_WHO = ['탁지원', '유선열', '배청준'];
const CK_RC = '03. 자금 관리/01. 월별 지출 증빙';
const ckRcLink = (r, i, n) => `<a href="${esc(r.url)}" target="_blank" rel="noopener">${n > 1 ? `보기 ${i + 1}` : '보기'}</a>`;
const ckD = () => CS.f.cd.d;
const ckFull = (x) => !!(x.acctCd && x.use);
const ckSt = (x) => (x.late ? ['못 올림', 'red'] : x.docu ? ['전표 처리', 'line'] : !ckFull(x) ? ['적을 것', 'amber'] : !x.key ? ['내역 대기', 'line'] : x.dirty ? ['올릴 예정', 'blue'] : ['반영됨', 'green']);

// 카드를 쓰는 사람(2026-12-27 사용자 "개인업무 맨 밑에 법인카드", "배대표님 계정에서는 안 보이게"). 본인 카드는 본인이 적음
const CK_HOLD = ['탁지원', '유선열'];
const ckMe = () => personName(G.account?.username || '');
const ckAllowed = () => csAllowed() && CK_HOLD.includes(ckMe());
const ckOn = () => route() === 'card';
const ckSum = (A) => A.reduce((s, x) => s + (x.amt || 0), 0);
const ckLim = (name, ym) => ((ckD().lim || {})[name] || []).filter(([m]) => m <= ym).pop()?.[1] || 0; // 그 달에 적용되는 월 한도(늘리면 [시작 월, 금액]을 덧붙임)
// 월 한도에서 빼는 것은 식사와 접대만(2026-12-30 사용자 확인). 사용 규정(안)에서 출장 교통비, 사무용품, 장비, 도서, 통신 등은 한도 밖. 계정을 아직 안 적은 건은 넣어 셈
const CK_IN = ['복리후생비', '접대비', '회의비'];
const ckUse = (A) => ckSum(A.filter((x) => !x.acctNm || CK_IN.includes(x.acctNm)));
const ckLeft = (v) => (v < 0 ? `<span class="ck-over">${csWon(v)}</span>` : csWon(v));

// 자금 탭에서 보이는 카드: 카드를 쓰는 두 사람은 전부, 배청준 대표 계정은 공용만(2026-12-27 사용자 "자금 탭 개인 카드 내역도 안 보이게")
const ckSee = () => (ckAllowed() ? ckD().cards : [CK_CO]);

// 사용 규정(2026-12-27 사용자 "법인카드 사용 규정 넣어놓으면"): 카드별 한도는 카드를 쓰는 두 사람에게만 보임
function ckRule() {
  const r = ckD().rule; if (!r) return;
  const lim = ckAllowed() ? CK_HOLD.map((n) => [n, ckLim(n, csThisYm())]).filter(([, v]) => v).map(([n, v]) => `${n} 월 ${csWon(v)}원`) : [];
  TAB_INFO.ckrule = { ...r, rows: r.rows.map(([h, t], i) => (i || !lim.length ? [h, t] : [h, [lim.join(', '), ...t]])) };
  infoOpen('ckrule');
}

// 자금 › 법인카드에서 공용카드는 대장(결의서, 사용자까지), 개인 카드는 사용 내역으로 나눔(2026-12-28 사용자 "공용카드 대장이 있어야 하는 느낌"). led = 공용카드 대장
// 표에는 이번 달만 펼치고 지난달은 '26년 12월' 한 줄로 접음(2027-01-01 사용자). 접힌 달에 적을 것이 남으면 그 줄에 표시
function ckTable(A, mine, ed, led) {
  const d = ckD(), main = mine || led, ym = csThisYm(), L = [...A].sort((a, b) => `${b.date}${b.time || ''}`.localeCompare(`${a.date}${a.time || ''}`)), now = L.filter((x) => csYm(x.date) >= ym), n = led ? 9 : mine ? 7 : 8;
  const rows = (R) => R.map((x) => {
    const [st, c] = ckSt(x), rc = x.rc || [];
    return `<tr class="${ed ? 'row' : ''}"${ed ? ` data-kedit="${esc(x.id)}"` : ''}>${csTd('사용일', `<span class="cs-n">${yymd(x.date)}</span>`)}${main ? '' : csTd('카드', esc(x.card || ''))}${csTd('사용처', esc(x.store || ''))}${led ? csTd('용도', esc(x.use || '')) : ''}${csTd('금액', `<span class="cs-n">${csWon(x.amt)}</span>`)}${csTd('계정과목', esc(x.acctNm || ''))}${led ? `${csTd('지출결의서', x.req ? `<a href="#seal/${esc(x.req)}">${esc(x.rt || x.req)}</a>` : '<span class="cs-sub">없음</span>')}${csTd('사용자', esc(x.who || ''))}` : csTd('용도', esc(x.use || ''))}${csTd('영수증', rc.map((r, i) => ckRcLink(r, i, rc.length)).join(' '))}${csTd('상태', `<span class="chip ${c}">${st}</span>`)}</tr>`;
  }).join('');
  const body = (rows(now) || `<tr><td colspan="${n}"><span class="cs-sub">이번 달 사용 내역 없음</span></td></tr>`) + [...new Set(L.map((x) => csYm(x.date)))].filter((m) => m < ym).map((m) => {
    const R = L.filter((x) => csYm(x.date) === m), k = `${led ? 'g' : mine ? 'm' : 'p'}${m}`, on = CK.op.has(k), t = R.filter((x) => !x.docu && !ckFull(x)).length;
    return `<tr class="row ck-mrow" data-kfold="${k}" aria-expanded="${on}"><td colspan="${n}"><button type="button" class="cs-tog" aria-expanded="${on}">${m.slice(2, 4)}년 ${Number(m.slice(5))}월</button><span class="cs-sub">${R.length}건, ${csWon(ckSum(R))}원</span>${t ? `<span class="chip amber">적을 것 ${t}건</span>` : ''}</td></tr>${on ? rows(R) : ''}`;
  }).join('');
  const pick = (k, now, opts, any, name) => (opts.length > 1 ? `<select class="select sm" ${k} aria-label="${name}"><option value="">${any}</option>${opts.map(([v, t]) => `<option value="${esc(v)}"${v === now ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>` : '');
  const sel = `${main ? '' : pick('data-kcard', CK.card, ckSee().filter((c) => c !== CK_CO).map((c) => [c, c]), '전체 카드', '카드')}`;
  const heads = led ? '<th>사용일</th><th class="ck-w1">사용처</th><th class="ck-w2">용도</th><th>금액</th><th>계정과목</th><th class="ck-w3">지출결의서</th><th>사용자</th><th>영수증</th>' : `<th>사용일</th>${mine ? '' : '<th>카드</th>'}<th class="ck-w1">사용처</th><th>금액</th><th>계정과목</th><th class="ck-w2">용도</th><th>영수증</th>`;
  return `<section class="card ck-card"><div class="card-head"><h2>${led ? '공용카드 대장' : mine ? '사용 내역' : '개인 카드 사용 내역'}<span class="n">${now.length}</span></h2><div class="act">${main && d.at ? `<span class="cs-unit">아마란스 확인 ${yymd(d.at)} ${esc(d.at.slice(11, 16))}</span>` : ''}<span class="cs-unit">단위: 원</span>${sel}${main && d.rule ? '<button type="button" class="btn sm" data-krule>사용 규정</button>' : ''}${main && ckAllowed() ? `<button type="button" class="btn sm" data-kref${CK.rf ? ' disabled' : ''}>${ico('refresh', 'sm')}${CK.rf ? '받는 중…' : '새로고침'}</button>` : ''}${ed ? `<button type="button" class="btn ${main ? 'primary ' : ''}sm" data-kadd="${led ? CK_CO : ''}">${ico('plus', 'sm')}사용 내역 추가</button>` : ''}</div></div>
    ${L.length ? `<table class="tbl cs-tbl cs-fold ck-tbl${led ? ' ck-led' : ''}"><thead><tr>${heads}<th class="chip-col">상태</th></tr></thead><tbody>${body}</tbody></table>` : '<div class="empty">카드 사용 내역 없음</div>'}</section>`;
}
// 처음 쓴 달부터 이번 달까지, 최근 달이 위
const ckMons = (all) => { const now = csThisYm(), out = []; for (let m = all.map((x) => csYm(x.date)).sort()[0] || now; m <= now; m = csYmAdd(m, 1)) out.unshift(m); return out; };
const ckTodoTile = (all) => { const t = all.filter((x) => !x.docu && !ckFull(x)); return csTile('적을 것', csV(t.length, '건'), t.length ? 'amber' : '', t.length ? `${csWon(ckSum(t))}원` : ''); };
const ckMonCard = (heads, rows) => `<section class="card ck-card"><div class="card-head"><h2>월별 사용</h2><div class="act"><span class="cs-unit">단위: 원</span></div></div>
  <table class="tbl cs-tbl ck-mon"><thead><tr>${heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((v, i) => csTd(heads[i], `<span class="cs-n">${v}</span>`)).join('')}</tr>`).join('')}</tbody></table></section>`;

/* 개인업무 › 법인카드(#card): 내 카드만. 월 한도는 매월 1일부터 말일까지 사용일 기준으로 셈 */
function ckMineHTML() {
  const me = ckMe(), ym = csThisYm(), all = ckD().items.filter((x) => x.card === me), of = (m) => all.filter((x) => csYm(x.date) === m), now = of(ym), use = ckUse(now), lim = ckLim(me, ym);
  const tiles = `<div class="tiles cs-tiles">${csTile('이번 달 사용', csV(ckSum(now)), 'blue', `${now.length}건`)}${lim ? csTile('남은 한도', csV(lim - use), lim < use ? 'red' : '', `식사와 접대 ${csWon(use)}원`) : ''}${ckTodoTile(all)}</div>`;
  return `${tiles}${ckTable(all, true, true)}${ckMonCard(['월', '건수', '사용', '식사와 접대', '월 한도', '남은 한도'], ckMons(all).map((m) => { const u = ckUse(of(m)), l = ckLim(me, m); return [csYmTxt(m), `${of(m).length}건`, csWon(ckSum(of(m))), csWon(u), l ? csWon(l) : '', l ? ckLeft(l - u) : '']; }))}`;
}
/* 자금 › 법인카드: 공용카드 대장, 개인 카드 사용 내역, 월별 사용(대표님은 보기만). 공용만 보이는 계정은 합계도 뺌(개인 사용액이 역산됨) */
function csCardHTML() {
  const cards = ckSee(), one = cards.length < 2, all = ckAllowed() ? ckD().items : ckD().items.filter((x) => cards.includes(x.card)), ym = csThisYm(), of = (m, c) => all.filter((x) => csYm(x.date) === m && (!c || x.card === c));
  if (CK.card === CK_CO || !cards.includes(CK.card)) CK.card = '';
  const tiles = `<div class="tiles cs-tiles">${one ? '' : csTile('이번 달 전체', csV(ckSum(of(ym))), 'blue', `${of(ym).length}건`)}${cards.map((c) => { const u = ckUse(of(ym, c)), l = ckLim(c, ym); return csTile(one ? `이번 달 ${c}` : c, csV(ckSum(of(ym, c))), l && l < u ? 'red' : '', l ? `남은 한도 ${csWon(l - u)}원` : ''); }).join('')}${ckTodoTile(all)}</div>`;
  const co = all.filter((x) => x.card === CK_CO), own = all.filter((x) => x.card !== CK_CO && (!CK.card || x.card === CK.card));
  return `${tiles}${ckTable(co, false, !csRO(), true)}${one ? '' : ckTable(own, false, !csRO())}${ckMonCard(['월', ...cards.map(esc), ...(one ? [] : ['합계'])], ckMons(all).map((m) => [csYmTxt(m), ...cards.map((c) => csWon(ckSum(of(m, c)))), ...(one ? [] : [csWon(ckSum(of(m)))])]))}`;
}
function renderCard(host) {
  host.innerHTML = '<div id="ck-root"><div class="page-head"><h1>법인카드</h1></div><div id="ck-body"></div></div>';
  ckDraw();
  if (!CS.busy) csRead('cd').then((r) => { if (!CS.busy) CS.f.cd = r; ckDraw(); }).catch((e) => { CK.err = e.message; ckDraw(); });
}
function ckDraw() {
  const b = $('#ck-body'); if (!b || !ckOn()) return;
  const y = $('.scroll')?.scrollTop;
  b.innerHTML = ckD() ? ckMineHTML() : `<section class="card"><div class="empty">${esc(CK.err || '불러오는 중…')}</div></section>`;
  if (y != null) $('.scroll').scrollTop = y;
}

/* 새로고침(2026-12-27 사용자 "새로고침 누르면 아마란스 자료수집 직접 돌려"): 요청 파일을 남기면 회사 PC(cash-bal\watch.py)가 카드사 내역을 아마란스로 받아 이 화면 자료에 넣고 상태 파일에 결과를 적음. 30초쯤 걸림 */
const CK_REQ = '팀/_웍스/법인카드/새로고침 요청.json', CK_RST = '팀/_웍스/법인카드/새로고침 상태.json';
const ckRst = async () => { try { return JSON.parse((await STORE.readText(CK_RST)).text || '{}') || {}; } catch { return {}; } };
async function ckRefresh() {
  if (CK.rf) return;
  const draw = () => { if ((csOn() || ckOn()) && !csTyping()) csDraw(); }, id = uid(), t0 = Date.now();
  CK.rf = true; draw();
  try {
    const was = (await ckRst()).id;
    for (let i = 0; ; i++) {
      const r = await STORE.readText(CK_REQ);
      try { await STORE.writeText(CK_REQ, JSON.stringify({ id, by: ckMe() }), r.version, 'application/json; charset=utf-8'); break; } catch (e) { if (e.status !== 409 || i >= 3) throw e; }
    }
    let s;
    for (;;) {
      await new Promise((r) => setTimeout(r, 1500));
      s = await ckRst();
      if (s.st !== 'run' && s.id && s.id !== was) break; // 다른 분이 같이 눌렀으면 그 결과를 씀
      if (s.st !== 'run' && Date.now() - t0 > 45000) throw new Error('회사 PC가 응답하지 않습니다. PC가 켜지면 이어서 받습니다');
      if (Date.now() - t0 > 300000) throw new Error('아마란스 응답이 늦습니다. 잠시 뒤 다시 확인해 주세요');
    }
    await CS.q;
    const had = new Set(ckD().items.map((x) => x.key));
    if (!CS.busy) CS.f.cd = await csRead('cd');
    const n = ckD().items.filter((x) => x.key && !had.has(x.key) && (!ckOn() || x.card === ckMe())).length;
    toast(s.st === 'err' ? `아마란스에서 받지 못했습니다. ${s.msg || ''}` : n ? `새 내역 ${n}건을 받았습니다` : '새 내역이 없습니다');
  } catch (e) { toast(e.message || '새로고침하지 못했습니다'); } finally { CK.rf = false; draw(); }
}

async function ckRcPut(file, x) {
  const safe = (s) => String(s || '').replace(/[\\/:*?"<>|#%]/g, ' ').replace(/\s+/g, ' ').trim(), ext = (/\.[a-z0-9]{2,5}$/i.exec(file.name)?.[0] || (file.type === 'application/pdf' ? '.pdf' : '.jpg')).toLowerCase();
  const j = await slPut(`${CK_RC}/${csYm(x.date)}/${x.date.slice(2).replace(/-/g, '')}_법인카드 영수증_${safe(x.store)}(${csWon(x.amt)}원)${ext}`, file, file.type || 'application/octet-stream', 'rename');
  return { id: j.id, name: j.name, url: j.webUrl };
}
function ckEdit(id, card) {
  const d = ckD(), mine = ckOn(), x = d.items.find((y) => y.id === id) || { id: '', key: '', date: today(), who: ckMe(), card: mine ? ckMe() : card || ckMe() || d.cards[0], store: '', amt: '', acctCd: '', use: '' };
  const A = d.accts || [], top = CK_TOP.map((n) => A.find((a) => a[1] === n)).filter(Boolean), rest = A.filter((a) => !top.includes(a));
  const opt = (a) => `<option value="${esc(a[0])}"${a[0] === x.acctCd ? ' selected' : ''}>${esc(a[1])}</option>`;
  const U = ckUses();
  const lost = x.acctCd && !A.some((a) => a[0] === x.acctCd) ? opt([x.acctCd, x.acctNm]) : '';
  openSheet(`<h3>${x.id ? '카드 사용 내역' : '사용 내역 추가'}</h3><form class="cs-form">
    ${x.key ? `<dl class="ck-info"><dt>사용일</dt><dd class="cs-n">${yymd(x.date)}</dd><dt>카드</dt><dd>${esc(x.card)}</dd><dt>사용처</dt><dd>${esc(x.store)}</dd><dt>금액</dt><dd class="cs-n">${csWon(x.amt)}원</dd>${x.docu ? `<dt>계정과목</dt><dd>${esc(x.acctNm || '')}</dd><dt>용도</dt><dd>${esc(x.use || '')}</dd>` : ''}</dl>` : `<div class="${mine ? '' : 'cs-pair'}"><div class="field"><label>사용일</label><input class="input" type="date" name="date" value="${esc(x.date)}" max="${today()}" required></div>
      <div class="field"${mine ? ' hidden' : ''}><label>카드</label><select class="select" name="card">${d.cards.map((c) => `<option${c === x.card ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></div></div>
    <div class="cs-pair"><div class="field"><label>사용처</label><input class="input" name="store" value="${esc(x.store)}" maxlength="40" required autocomplete="off"></div>
      <div class="field"><label>금액</label><input class="input cs-money" name="amt" value="${x.amt === '' ? '' : csWon(x.amt)}" inputmode="numeric" required autocomplete="off"></div></div>`}
    ${x.docu ? '' : `<div class="field"><label>용도</label><div class="ck-uses" role="group" aria-label="자주 쓰는 용도">${U.map(([u], i) => `<button type="button" data-kuse="${i}" aria-pressed="false">${esc(u)}</button>`).join('')}</div><input class="input" name="use" value="${esc(x.use || '')}" maxlength="80" placeholder="예: 평일 점심 식대" aria-label="용도" autocomplete="off"></div>
    <div class="field"><label>계정과목</label><select class="select" name="acct"><option value="">선택</option>${lost}<optgroup label="자주 쓰는 계정">${top.map(opt).join('')}</optgroup><optgroup label="그 밖">${rest.map(opt).join('')}</optgroup></select></div>`}
    ${mine ? '' : `<div class="field" data-kg><label>지출결의서</label><select class="select" name="req"></select></div>
    <div class="field" data-kg><label>사용자</label><select class="select" name="who"><option value="">선택</option>${CK_WHO.map((n) => `<option${n === x.who ? ' selected' : ''}>${n}</option>`).join('')}</select></div>`}
    <div class="field"><label>영수증</label><ul class="ck-rc" data-rcl></ul><label class="btn sm">${ico('clip', 'sm')}사진이나 PDF<input type="file" accept="image/*,application/pdf" multiple hidden data-rcf></label><span class="ck-paste">캡처한 그림은 Ctrl+V로 붙여넣기</span></div>
    <div class="cs-foot">${x.id && !x.key ? '<button type="button" class="btn ghost cs-del" data-del>삭제</button>' : ''}<button type="button" class="btn" data-close>취소</button><button type="submit" class="btn primary">저장</button></div></form>`, (el, close) => {
    const f = el.querySelector('form'); csMoneyInputs(f); csSheetGuard(el, close);
    f.querySelector('[data-close]').onclick = () => close();
    // 자주 쓰는 용도를 누르면 용도와 계정과목을 한 번에 채움
    const us = f.querySelector('.ck-uses');
    if (us) {
      const mark = () => us.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(f.elements.use.value.trim() === U[i][0] && f.elements.acct.value === A.find((a) => a[1] === U[i][1])?.[0])));
      us.addEventListener('click', (e) => {
        const b = e.target.closest('[data-kuse]'); if (!b) return;
        const [u, a, n] = U[b.dataset.kuse], t = f.elements.use;
        t.value = u; f.elements.acct.value = A.find((y) => y[1] === a)[0];
        if (n != null) { t.focus(); t.setSelectionRange(0, n); }
        mark();
      });
      f.addEventListener('input', mark); f.addEventListener('change', mark); mark();
    }
    // 공용카드만: 최종 승인된 법인카드 지출결의서를 고르면 비어 있는 계정과목과 용도를 결의서 값으로 채움
    const co = () => !mine && (x.key ? x.card : f.elements.card.value) === CK_CO, rq = f.elements.req;
    if (rq) {
      const show = () => f.querySelectorAll('[data-kg]').forEach((n) => { n.hidden = !co(); });
      const fill = () => {
        const now = rq.value || x.req || '', R = (SL.d?.reqs || []).filter((r) => slIsCard(r.kind) && slStatus(r) === 'done').sort((a, b) => b.at.localeCompare(a.at));
        rq.innerHTML = `<option value="">없음</option>${now && !R.some((r) => r.id === now) ? `<option value="${esc(now)}">${esc(x.rt || now)}</option>` : ''}${R.map((r) => `<option value="${esc(r.id)}">${esc(r.title)} (${slWon(slCardSum(r.card).sum)}원)</option>`).join('')}`;
        rq.value = now;
      };
      show(); fill(); f.elements.card?.addEventListener('change', show);
      slLoad().then(fill).catch(() => {});
      rq.addEventListener('change', () => {
        const c = slFind(rq.value)?.card; if (!c || x.docu) return;
        if (!f.elements.use.value.trim()) f.elements.use.value = String(c.use || '').slice(0, 80);
        if (!f.elements.acct.value) f.elements.acct.value = A.find((a) => a[1] === c.acct)?.[0] || '';
      });
    }
    let keep = [...(x.rc || [])], add = [];
    const list = f.querySelector('[data-rcl]'), draw = () => {
      list.innerHTML = [...keep.map((r, i) => [`<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.name)}</a>`, `k${i}`]), ...add.map((r, i) => [`<span>${esc(r.name)}</span>`, `a${i}`])]
        .map(([t, k]) => `<li>${t}<button type="button" class="btn ghost sm" data-rcx="${k}">빼기</button></li>`).join('');
    };
    draw();
    f.querySelector('[data-rcf]').addEventListener('change', (e) => { add.push(...e.target.files); e.target.value = ''; draw(); });
    // 복사한 그림이나 파일을 Ctrl+V로(2026-12-27). 창 안 어디에 있어도 받고, 글자 붙여넣기는 그대로 둠(엑셀에서 복사한 글자에는 그림도 딸려 와서 입력 칸이면 글자를 먼저 봄)
    const paste = (e) => {
      if (!f.isConnected) { document.removeEventListener('paste', paste); return; }
      const got = [...(e.clipboardData?.files || [])].filter((x) => /^image\/|^application\/pdf$/.test(x.type));
      if (!got.length || f.querySelector('[type=submit]').disabled || (e.target.matches?.('input, textarea') && e.clipboardData.getData('text/plain'))) return;
      e.preventDefault(); add.push(...got.map((x) => (/^image\.(png|jpe?g)$/i.test(x.name) ? new File([x], `붙여 넣은 그림 ${++pn}.${x.type === 'image/png' ? 'png' : 'jpg'}`, { type: x.type }) : x))); draw();
    };
    let pn = 0; document.addEventListener('paste', paste);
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
      const led = co() ? { req: v.req || '', rt: v.req ? slFind(v.req)?.title || x.rt || '' : '', who: v.who || '' } : null;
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
        if (led) for (const k of Object.keys(led)) { if (led[k]) y[k] = led[k]; else delete y[k]; }
        if (y.docu) return;
        if (base && !y.key) Object.assign(y, base);
        if (y.acctCd !== w.acctCd || y.use !== w.use) Object.assign(y, w, { dirty: true });
      });
    });
  });
}

document.addEventListener('click', (e) => { if (e.target.closest('#ck-root [data-krule], #cs-root [data-krule]')) ckRule(); });
document.addEventListener('click', (e) => {
  const k = e.target.closest('#ck-root [data-kfold], #cs-root [data-kfold]')?.dataset.kfold; if (!k) return;
  if (!CK.op.delete(k)) CK.op.add(k);
  csDraw(); document.querySelector(`[data-kfold="${k}"] button`)?.focus({ preventScroll: true });
});
document.addEventListener('click', (e) => { if (e.target.closest('#ck-root [data-kref], #cs-root [data-kref]') && ckAllowed()) ckRefresh(); });
document.addEventListener('click', (e) => {
  if (ckOn() ? !ckAllowed() || !e.target.closest('#ck-root') : !csOn() || csRO() || csTab() !== 'card' || !e.target.closest('#cs-root')) return;
  if (e.target.closest('a[href]')) return;
  const ad = e.target.closest('[data-kadd]'); if (ad) { ckEdit('', ad.dataset.kadd); return; }
  const r = e.target.closest('[data-kedit]'); if (r) ckEdit(r.dataset.kedit);
});
document.addEventListener('change', (e) => {
  if (e.target.matches('#cs-root [data-kcard]')) { CK.card = e.target.value; csDraw(); }
});
