/* 전자서명(#seal, 2026-12-08): 배청준 대표 12/8 주간회의 말씀 3번 「서류상 날인은 전자서명, 실물 도장은 대장 기록 뒤 금고 보관」.
   하이웍스 결재처럼 기안(PDF 올리기, 사용인감 자리 지정) → 검토(있으면) → 최종 승인. 사용인감은 기안자가 내 도장에 등록한 이미지 사본(12/09).
   기준(compliance 규정 노트 5-3절): 최종 승인은 등기 대표이사 한 명(SL_SIGNER) 고정, 위임 전결 없음. 의사록은 공동 서명(서명자 전원).
     등기, 금감원 GP 등록, 은행·카드·관공서 서류, 대외 자료는 웍스 날인 대상이 아님(실물 안내만). 모회사와의 거래는 이사회 승인 기록 첨부 필수.
     승인과 날인 직전 다시 로그인(prompt=login, 리디렉트). 서버(works-api seal-log)는 처리한 계정을 Graph로 확인해 해시와 함께 더하기만 하는 표에 남김.
   저장(공개 저장소에는 아무것도 두지 않음):
     팀 파일함 '_웍스/날인/날인.json' = { v, reqs[], book[] }  (공용 폴더 목록에서는 _웍스가 숨겨짐)
       reqs[] { id, title, kind, party, purpose, memo, parent, mode: 'seq'|'joint', by, at,
                file { name, size, pages, orig(SHA-256), path }, atts[{ name, size, sha, path }],
                marks[{ id, p(0부터), t: 'stamp'|'sign', who, box[x1,y1,x2,y2] PDF 좌표 }],
                line[{ role: 'draft'|'review'|'cosign'|'sign', who, st: 'done'|'wait'|'rej', at, note, srv, mfa }],
                work { path, sha, n } 공동 서명 중간본(옛 방식), signed { path, sha, size, at, by, no, srv, copy, send }, cancel { at, by },
                signed.send { path, sha, size, at, by, srv, copy } 송부용(12/10): 날인본에서 감사 기록 쪽을 뺀 상대방 발송본. 해시는 seal_log step 'ext',
                flow: 2(12/09 새 방식), imgs[{ who, t, path, sha, by, at }] 날인 자리에 얹을 이미지 사본,
                comments[{ id, who, at, text(300자), re? 답글이면 원댓글 키(의견 id, 결재 의견은 'line:<순번>') }] 결재선 사람 누구나 언제든 남기는 의견(12/09 하이웍스 의견달기). seal_log에는 안 남김,
                cc[메일] 참조(12/20): 결재선 밖에서 문서를 보고 알림만 받음(결재 요청, 반려, 완료, 의견). 결재 차례와 재알림 없음 }
       12/09 새 방식(flow 2, 사용자 결정 「사용인감은 내가 이미지로 바로 첨부, 대표님은 승인만」):
         기안자가 결재 요청 때 내 도장의 사용인감을 요청 폴더에 사본으로 붙이고(최종 결재자 자리 도장 = 사용인감), 최종 결재자는 승인만.
         승인 전에는 원본 위에 이미지를 겹쳐 보여 주기만 하고 날인된 PDF는 만들지 않음. 최종 승인 순간 날인본과 감사 기록 쪽을 만들어 저장.
         12/10 송부용: 같은 순간 감사 기록 쪽과 웍스 표시(Subject, Keywords, Producer)를 뺀 본문만 '날인본_송부용.pdf'로 함께 저장(문서함에도 한 부).
         공동 서명은 서명자마다 자기 차례에 본인 이미지를 붙임(단계본 없음). 옛 방식 요청(flow 없음)은 옛 방식대로 끝남
       12/15 승인만(noseal: true, 사용자 「사용인감 없어도 되지. 이건 전자서명인데」): 외부 전자계약처럼 이미 다른 방식으로 서명한 문서를 대표님 승인만 받을 때.
         순차 결재만. 날인 자리, 사용인감 사본 없이 결재 요청. 최종 승인 때 날인본과 송부용은 만들지 않고 감사 기록 한 쪽짜리 '감사기록.pdf'만 저장,
         approved { at, by, no, srv, audit { path, sha, size }, copy? } (signed 대신). 대장 '날인'은 '승인만', 해시는 원본. 서버 기록은 submit, approve 그대로
       12/22 실물 날인(phys, 사용자 「법인인감 실물날인한 것도 사전에 결재, 인감은 실물로 찍을 것이니 직인은 생략」): 승인만과 같은 흐름(noseal: true)에
         phys { seal '법인인감'|'사용인감', docs[{ t 문서명, n 날인 부수, c 인감증명서(사용인감계) 부수 }] }. 직인 자리와 이미지 없음.
         최종 승인 때 대장에 kind 'p', req, docs, date ''(날인 대기)로 올리고, 찍은 뒤 '실물 날인 기록'에서 날짜, 날인자, 부수, 금고 반납을 적으면 엑셀 대장에 문서마다 한 줄(slXlPhys)
       12/27 이름 서명(marks t 'name', 사용자 「승인만 하면 컴퓨터 서명을 만들어서 유선열 이렇게 찍히게」): 이미지 등록 없이 결재선 사람마다 자리를 놓으면
         그 사람이 본인 계정으로 기안하거나 승인한 기록이 있을 때만 이름(손글씨체)과 처리한 날을 그림. 순차 결재에서 사용인감 없이 이것만 놓아도 됨.
         그림은 저장하지 않고 결재 기록에서 그때그때 만들고(slNmPng), 최종 승인 때 날인본에 들어감
       book[] { no 'YYYY-NNN'(실물과 전자 한 번호 체계), kind 'e'|'p', date, title, party, seal, reqBy, appBy, sealBy, req?, sha?, ret?{ st, by, at }, memo, wby, wat }
       drafts[] 임시저장(12/09, 하이웍스 임시저장함): { id, title, kind, party, purpose, memo, parent, mode, reviewer, cos[], cc[], mail, by, at, upd,
                file { name, size, pages, orig, path } | null, atts[], marks[], from? }. reqs와 따로 둬서 결재함, 대장, 서버 기록, 알림에 안 섞임.
                결재 요청하면 같은 번호로 reqs에 옮기고 drafts에서 뺌(원본과 첨부 폴더도 그대로 씀). 보이는 건 기안자 본인만
     팀 파일함 '_웍스/날인/<요청 번호>/' 원본.pdf, 첨부, 사용인감.png와 서명 이미지 사본(새 방식), 단계본-n.pdf(옛 방식), 날인본.pdf, 날인본_송부용.pdf
     각자 OneDrive 'SPACE WORKS/seal/stamp.png'(사용인감), 'sign.png'(서명). 공유하지 않음(화면에서 공유 여부 확인)
   저장은 준비서류(prep.js)처럼 eTag로 충돌을 막고, 겹치면 다시 읽어 다시 적용 */
const SL_DIR = '_웍스/날인';
const SL_JSON = `${SL_DIR}/날인.json`;
const SL_SIGNER = 'chungjun.bae@universeinvest.co.kr'; // 최종 승인(12/09 전 '최종 날인'): 등기 대표이사 배청준 한 명(compliance 5-3절). 바꾸려면 사용자 확인
const SL_REVIEWER = 'sunyeul.yu@universeinvest.co.kr'; // 작성 화면 기본 검토자(12/09 사용자), 결재선에서 뺄 수 있음
// 기안자별 기본 참조(12/20 사용자 「대표님이 올린다면 배대표님 승인만 얻으면 되고, 나는 참조로 자동으로」). 키는 메일 앞부분, 작성 화면에서 뺄 수 있음
const SL_CC0 = { 'sunyeul.yu': ['jw.tak@universeinvest.co.kr'] };
// 문서 보기 결재란 머리 직위(12/09 사용자). 사람이나 직위가 바뀌면 여기만. 키는 메일 앞부분
const SL_POS = { 'jw.tak': '대리', 'sunyeul.yu': '대표', 'chungjun.bae': '대표이사' };
const SL_DEPT = '투자운용본부'; // 문서 보기 '기안 부서'(메일 서명과 같음, 12/09 사용자 확정)
const SL_USERS = () => Object.values(PEOPLE_MAIL); // 전자서명을 쓸 수 있는 계정(지금은 세 분만. 모회사 계정 등은 메뉴도 안 보임)
const slAllowed = () => SL_USERS().some((m) => mailId(m) === mailId(G.account?.username));
const SL_MAX = 30 * 1024 * 1024;
// 문서 종류와 안내(compliance 규정 노트 5-3절 「웍스 화면 문서 종류별 안내」 12/8 초안 그대로). phys: 실물 날인 결재로 고정(12/22, 전에는 막음), block 'none' 날인 없음 → 요청을 올리지 않음
const SL_COMMON = '사내 전자서명(인증서 미사용). 상대방이나 제출처가 정한 서명 방식이 있으면 그 방식 우선';
const SL_KINDS = [
  { k: 'internal', n: '사내 품의, 내부 확인서', note: '웍스 날인 사용' },
  { k: 'card', n: '법인카드 지출결의서', note: '', keep: '5년' },
  { k: 'contract', n: '계약서, NDA(투자대상기업)', note: '상대방이 전자서명에 동의한 경우 웍스 날인 사용. 인감 날인이나 인감증명서 요구 시 실물 날인', keep: '10년' },
  { k: 'public', n: '공공기관 NDA, 협약서', note: '기관 양식과 서명 방식 먼저 확인', keep: '10년' },
  { k: 'minutes', n: '주총, 이사회 의사록(사내 보관용)', note: '출석 이사와 감사 전원 서명 필요, 대표이사 단독 날인으로 처리 불가', joint: true },
  { k: 'parent', n: '모회사 보고, 품의', note: '모회사 전자결재 기준. 모회사와의 거래는 당사 이사회 승인 기록 첨부' },
  { k: 'etc', n: '그 밖의 문서', note: '' },
  { k: 'deck', n: '회사소개서 등 대외 자료', note: '날인 없이 PDF 발송', block: 'none' },
  { k: 'reg', n: '등기 서류, 등기에 붙이는 의사록', note: '실물 인감 날인과 공증, 법무사 처리', phys: true },
  { k: 'fss', n: '금감원 GP 등록 서류', note: '개인, 법인 실물 인감 날인과 인감증명서 원본', phys: true },
  { k: 'bank', n: '은행, 카드, 관공서 서류', note: '실물 법인인감 날인, 결재 뒤 사용', phys: true },
];
// 문서 보기 '보존 연한': 계약서와 협약서는 상법 33조 영업 중요서류 10년, 지출결의서는 국세기본법 85조의3 증빙 5년, 그 밖은 '영구'(SL_KINDS keep)
const slKeep = (k) => k.keep || '영구';
/* 12/16 법인카드 지출결의서(사용자 「공용 법인카드로 쿠팡에서 A4용지랑 스테이플러를 산다면?」, 참고 다른 회사 그룹웨어 화면).
   PDF를 올리지 않고 칸을 채우면 임시저장과 결재 요청 때 그 내용으로 한 쪽짜리 원본.pdf를 만들고(slCardPdf) 승인만 흐름을 그대로 탐.
   예산항목(잔액)과 프로젝트명은 뺌(사용자), 합의와 참조 행은 없음(카드는 자동이체라 모회사 재무팀 합의 불필요, 12/16 추천대로).
   최종 승인해도 날인 대장에는 올리지 않음(날인이 아님). req.card { card, date, vendor, acct, use, tax: 'tax'|'free', items[{ n, q, p, u? 상품 주소(12/27, 품명에 링크. 원본 PDF에도 걸림) }] }, party = 사용처, purpose = 사용 목적
   12/20 사용자 「클릭클릭 하면 표가 자동으로, 법카도 리스트 중에서 선택하면 거기에 자동으로」(참고 하이웍스 법인카드 지출결의서, design-ref/hiworks-261220):
   지출 방식 how 'buy' 구매 내역 | 'pp' 단가 × 인원(식대, 회의비). pp { p 단가, n 인원 }, att[{ g 소속, w '이름 직위, 이름 직위' }], 인원은 참석자 수로 자동.
   요약 표는 하이웍스처럼 두 칸(항목, 내용) 세로 표, 본문 '다. 사용카드: 법인(신한) 1234 (공용)'.
   카드 목록은 날인.json cards[{ id, nm 별칭, co 카드사, l4 끝 4자리 }](카드 번호 전체는 저장하지 않음). 요청에는 고른 카드를 ci { nm, co, l4 }로 복사(목록을 고쳐도 옛 문서는 그대로) */
const SL_CARDS0 = [{ id: 'common', nm: '공용', co: '신한', l4: '' }, { id: 'jw', nm: '탁지원', co: '신한', l4: '' }, { id: 'yu', nm: '유선열', co: '신한', l4: '' }]; // ci 없는 12/16 옛 문서 보기용. 12/20 사용자 「법인카드는 지금은 없으니까」로 목록은 비워 둠(카드 0장이면 사용카드는 '법인카드')
const SL_CARD_COS = ['신한', '국민', '삼성', '현대', '하나', '우리', '롯데', 'BC', 'NH농협', 'IBK기업'];
const SL_ACCTS = ['소모품비', '복리후생비', '접대비', '여비교통비', '통신비', '도서인쇄비', '지급수수료', '차량유지비', '교육훈련비', '세금과공과', '기타 지출']; // 자금 탭 지출 분류(cash.js CS_CATS0)
const SL_PP_ACCTS = ['복리후생비', '접대비']; // 이 계정을 고르면 지출 방식이 단가 × 인원으로(구매 내역이 비어 있을 때)
const slIsCard = (k) => k === 'card';
const slCards = () => SL.d?.cards || [];
const slCardOf = (c) => c?.ci || slCards().find((x) => x.id === c?.card) || SL_CARDS0.find((x) => x.id === c?.card) || {};
const slCardName = (x) => `${x.co ? `법인(${x.co})` : '법인카드'}${x.l4 ? ` ${x.l4}` : ''}${x.nm ? ` (${x.nm})` : ''}`;
const slItUrl = (x) => { const u = String(x?.u || '').trim(); return /^https?:\/\/[^\s"'<>]+$/i.test(u) ? u : ''; };
const slCardOpt = (x) => [x.nm, x.co, x.l4].filter(Boolean).join(' ');
const slNum = (v) => Number(String(v ?? '').replace(/[^\d.-]/g, '')) || 0;
const slWon = (n) => Math.round(n || 0).toLocaleString('ko-KR');
const slDay = (d) => { const t = d ? new Date(`${d}T00:00:00`) : null; return t && !isNaN(t) ? `${d}(${'일월화수목금토'[t.getDay()]})` : d || ''; };
const slNames = (w) => String(w || '').split(/[,，、\n]/).map((s) => s.trim()).filter(Boolean);
const slAtt = (c) => (c?.att || []).map((a) => ({ g: String(a.g || '').trim(), ns: slNames(a.w) })).filter((a) => a.ns.length);
function slCardSum(c) {
  if (c?.how === 'pp') { const sum = slNum(c.pp?.p) * slNum(c.pp?.n); return { items: [], sum, sup: sum, vat: 0, pp: true }; }
  const items = (c?.items || []).filter((x) => String(x.n || '').trim() || slNum(x.p));
  const sum = items.reduce((a, x) => a + slNum(x.q) * slNum(x.p), 0), sup = c?.tax === 'free' ? sum : Math.round(sum / 1.1);
  return { items, sum, sup, vat: sum - sup };
}
// 요약 표와 본문(문서 보기 HTML과 원본 PDF가 같이 씀). nAtt = 증빙 파일 수
const slCardTop = (c) => [['사용일', slDay(c.date)], ['계정과목', c.acct || ''], ['사용처', c.vendor || ''], ['사용금액', `${slWon(slCardSum(c).sum)}원`], ['사용 목적', c.use || ''], ['사용 카드', slCardName(slCardOf(c))]];
function slCardBody(c, memo, nAtt) {
  const s = slCardSum(c), att = slAtt(c);
  const det = s.pp
    ? [[2, `3) 사용금액: ${slWon(slNum(c.pp?.p))}원 × ${slWon(slNum(c.pp?.n))}명 = ${slWon(s.sum)}원`], ...(att.length ? [[2, '4) 참석자'], ...att.map((a) => [3, `- ${a.g ? `${a.g} ${a.ns.length}명(${a.ns.join(', ')})` : a.ns.join(', ')}`])] : [])]
    : [[2, '3) 구매 내역'], ['items'], [3, c.tax === 'free' ? `합계 ${slWon(s.sum)}원(면세)` : `공급가액 ${slWon(s.sup)}원, 부가세 ${slWon(s.vat)}원, 합계 ${slWon(s.sum)}원`]];
  return [[0, '1. 상기 표와 관련하여 다음과 같이 법인카드 사용 금액을 지출하고자 합니다.'], [1, `가. 목적: ${c.use || ''}`], [1, '나. 세부 내용'],
    [2, `1) 사용일자: ${slDay(c.date)}`], [2, `2) 사용처: ${c.vendor || ''}`], ...det,
    [1, `다. 사용카드: ${slCardName(slCardOf(c))}`], ...(memo ? [[1, `라. 비고: ${memo}`]] : []),
    [0, '2. 위와 같이 집행하고자 하오니 재가하여 주시기 바랍니다.'], [0, nAtt ? `붙임  증빙 ${nAtt}부.  끝.` : '끝.']];
}
function slCardHTML(r) {
  const c = r.card || {}, s = slCardSum(c);
  const top = slCardTop(c);
  const items = `<table class="sl-cit"><thead><tr><th>품명</th><th>수량</th><th>단가</th><th>금액</th></tr></thead><tbody>${s.items.map((x) => `<tr><td>${slItUrl(x) ? `<a href="${esc(slItUrl(x))}" target="_blank" rel="noopener">${esc(x.n || slItUrl(x))}</a>` : esc(x.n || '')}</td><td class="sl-n">${slWon(slNum(x.q))}</td><td class="sl-n">${slWon(slNum(x.p))}</td><td class="sl-n">${slWon(slNum(x.q) * slNum(x.p))}</td></tr>`).join('')}</tbody></table>`;
  return `<table class="sl-ctop"><tbody>${top.map(([k, v]) => `<tr><th scope="row">${k}</th><td${k === '사용금액' || k === '사용일' ? ' class="sl-n"' : ''}>${esc(v)}</td></tr>`).join('')}</tbody></table>
    <div class="sl-cbody">${slCardBody(c, r.memo, (r.atts || []).length).map(([lv, t]) => (lv === 'items' ? items : `<p class="sl-cl${lv}">${esc(t)}</p>`)).join('')}</div>`;
}
/* 원본.pdf 한 쪽(A4). 감사 기록처럼 웍스 글꼴로 캔버스에 그려 이미지로 붙임(한글 글꼴을 PDF에 넣지 않음).
   d { id, title, by, at, line[이름], card, memo, nAtt }, links가 있으면 상품 링크 자리 [x, y, 폭, 높이, 주소]를 담아 줌 */
async function slCardPng(d, links) {
  const K = 2.5, W = 595.28, H = 841.89, L = 48, R = W - 48;
  const cv = document.createElement('canvas'); cv.width = Math.round(W * K); cv.height = Math.round(H * K);
  const g = cv.getContext('2d'); g.scale(K, K); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  const F = (w, s) => `${w} ${s}px "Pretendard Variable", Pretendard, "Malgun Gothic", sans-serif`;
  const c = d.card || {}, s = slCardSum(c), body = slCardBody(c, d.memo, d.nAtt), top = slCardTop(c);
  const all = JSON.stringify(d) + body.map((x) => x[1] || '').join('') + '법인카드지출결의서문서번호기안일부서자보존연한결재선품명수량단가금액카드사용처계정과목목적원UNIVERSEWORKS전자서명0123456789,.()×-';
  try { await Promise.all([document.fonts.load(F(400, 10), all), document.fonts.load(F(600, 10), all), document.fonts.load(F(700, 10), all)]); } catch { /* 기본 글꼴로 */ }
  const LINE = '#C4C8CE', TH = '#F4F5F7', INK = '#111827', SUB = '#374151';
  const lines = (t, w, f) => { g.font = f; const out = []; let cur = ''; for (const ch of String(t)) { if (g.measureText(cur + ch).width > w && cur) { out.push(cur); cur = ch; } else cur += ch; } out.push(cur); return out; };
  // 표: cols 폭(합 = R - L), rows[[글자...]], head 첫 줄 회색
  const table = (x0, cols, rows, o = {}) => {
    const pad = 6, lh = 13, fs = 9.5;
    rows.forEach((row, ri) => {
      const cells = row.map((t, ci) => lines(t, cols[ci] - pad * 2, F((o.head && ri === 0) || o.thCols?.includes(ci) ? 600 : 400, fs)));
      const h = Math.max(22, Math.max(...cells.map((x) => x.length)) * lh + 9);
      let x = x0;
      row.forEach((t, ci) => {
        const th = (o.head && ri === 0) || o.thCols?.includes(ci);
        if (th) { g.fillStyle = TH; g.fillRect(x, y, cols[ci], h); }
        g.strokeStyle = LINE; g.lineWidth = 0.6; g.strokeRect(x, y, cols[ci], h);
        const u = !th && !ci && o.url?.[ri]; if (u) links?.push([x, y, cols[ci], h, u]);
        cells[ci].forEach((ln, li) => { g.font = F(th ? 600 : 400, fs); g.fillStyle = th ? SUB : u ? '#1D4ED8' : INK; g.fillText(ln, o.center?.includes(ci) && th ? x + (cols[ci] - g.measureText(ln).width) / 2 : x + pad, y + 15 + li * lh); });
        x += cols[ci];
      });
      y += h;
    });
  };
  let y = 60;
  g.font = F(700, 20); g.fillStyle = INK; const tt = '법인카드 지출결의서'; g.fillText(tt, (W - g.measureText(tt).width) / 2, y); y += 24;
  const hw = (R - L) / 2, thw = 72;
  table(L, [thw, hw - thw, thw, hw - thw], [['문서 번호', d.id, '기안일', d.at ? ymd(new Date(d.at)) : ''], ['기안 부서', SL_DEPT, '기안자', slName(d.by)], ['보존 연한', slKeep(slKind('card')), '결재선', d.line.join(', ')]], { thCols: [0, 2], center: [0, 2] });
  y += 24;
  g.font = F(700, 13); g.fillStyle = INK; lines(d.title, R - L, F(700, 13)).forEach((ln) => { g.fillText(ln, L, y); y += 18; }); y += 4;
  table(L, [96, R - L - 96], top, { thCols: [0] }); // 12/20 하이웍스처럼 두 칸 세로 표
  y += 22;
  const IND = [0, 12, 24, 36];
  for (const [i, [lv, t]] of body.entries()) {
    if (lv === 0 && i) y += 8;
    if (lv === 'items') {
      y -= 4; const x0 = L + IND[3], w0 = R - x0, vw = 80;
      table(x0, [w0 - vw * 3, vw, vw, vw], [['품명', '수량', '단가', '금액'], ...s.items.map((x) => [x.n || '', slWon(slNum(x.q)), slWon(slNum(x.p)), slWon(slNum(x.q) * slNum(x.p))])], { head: true, url: ['', ...s.items.map(slItUrl)] });
      y += 16; continue;
    }
    const x0 = L + IND[lv];
    lines(t, R - x0, F(400, 10.5)).forEach((ln) => { g.font = F(400, 10.5); g.fillStyle = INK; g.fillText(ln, x0, y); y += 17; });
    y += lv === 0 ? 4 : 1;
  }
  g.font = F(400, 8.5); g.fillStyle = '#5B6470'; g.fillText(`UNIVERSE WORKS 전자서명 ${d.id}`, L, H - 36);
  return new Uint8Array(await (await new Promise((res) => cv.toBlob(res, 'image/png'))).arrayBuffer());
}
async function slCardPdf(d) {
  const PL = await slPdfLib(), doc = await PL.PDFDocument.create();
  const links = [], png = await doc.embedPng(await slCardPng(d, links)), pg = doc.addPage([595.28, 841.89]);
  pg.drawImage(png, { x: 0, y: 0, width: 595.28, height: 841.89 });
  if (links.length) pg.node.set(PL.PDFName.of('Annots'), doc.context.obj(links.map(([x, y, w, h, u]) => doc.context.register(doc.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [x, 841.89 - y - h, x + w, 841.89 - y], Border: [0, 0, 0], A: { Type: 'Action', S: 'URI', URI: PL.PDFString.of(u) } })))));
  doc.setTitle(d.title); doc.setSubject(`UNIVERSE WORKS 전자서명 ${d.id}`); doc.setProducer('UNIVERSE WORKS');
  return doc.save({ useObjectStreams: false });
}
const slKind = (k) => SL_KINDS.find((x) => x.k === k) || SL_KINDS.find((x) => x.k === 'etc');
const SL_SEALS = ['법인인감', '사용인감', '대표이사 개인 인감']; // 실물 도장 고르기(목록에 없으면 직접 입력)
// 결과(상태) 칩. 결재함 보기의 '대기'(내 차례)와 헷갈리지 않게 아직 아무도 처리 안 한 요청도 '진행'(12/08 하이웍스 맞춤)
const SL_ST = { wait: ['진행', 'blue'], prog: ['진행', 'blue'], done: ['완료', 'green'], rej: ['반려', 'red'], cancel: ['취소', ''] };
const SL_ROLE = { draft: '기안', review: '승인', cosign: '공동 서명', sign: '최종 날인' };
const SL_GU = { draft: '기안', review: '승인', cosign: '서명', sign: '날인' }; // 목록 '구분'과 결재란 머리(그 요청에서 맡은 역할)
const SL_MK = { stamp: '도장', sign: '서명', name: '이름 서명' };
const SL_IMG = { stamp: 'stamp.png', sign: 'sign.png' };
// 12/09 새 방식: 최종 결재자는 승인만, 그 자리 도장은 기안자가 붙인 사용인감
const slV2 = (r) => r?.flow === 2;
const slRL = (r, k) => (k === 'sign' && slV2(r) ? '최종 승인' : SL_ROLE[k]);
const slGuL = (r, k) => (k === 'sign' && slV2(r) ? '승인' : SL_GU[k]);
const slIsSeal = (m) => m.t === 'stamp' && mailId(m.who) === mailId(SL_SIGNER); // 사용인감 자리
const slNoSeal = (r) => !!r?.noseal; // 12/15 승인만(날인 없음)
const slApvL = (r) => (r?.phys ? '실물 날인' : '승인만');
const slBookOf = (r) => SL.d?.book.find((b) => b.req === r.id);
const slToSeal = (b) => b?.kind === 'p' && !b.date; // 승인됐고 아직 안 찍음(날인 대기)
const slCertL = (seal) => (seal === '사용인감' ? '사용인감계 부수' : '인감증명서 부수'); // 엑셀 두 대장의 칸 이름
const slImgOf = (r, m) => (r.imgs || []).find((x) => mailId(x.who) === mailId(m.who) && x.t === m.t);

const SL = { d: null, etag: null, loaded: false, at: 0, gen: 0, busy: 0, q: Promise.resolve(), err: '', loading: null, img: {}, imgAt: 0 };
const slUrl = (rel) => `/drives/${CFG.teamDrive}/root:/${rel.split('/').map(encodeURIComponent).join('/')}:`;
const slMeUrl = (f) => `/me/drive/root:/${encodeURIComponent(CFG.root)}/seal/${f}:`;
// 12/20 사용자 「유대표님 사용인감은 우리가 등록해두면 될 듯. 어차피 똑같은 사용인감이니까」: 회사 사용인감은 하나라 유선열 대표는 내 도장 대신 팀 파일함 _웍스/날인/회사 사용인감.png(탁지원 내 도장과 같은 그림)를 씀.
// 남의 OneDrive에는 쓸 수 없어(403) 이 길로 함. 요청 폴더마다 사용인감 사본이 이미 팀 파일함에 있어 새로 열리는 곳은 없음. 되돌리려면 SL_CO_SEAL을 비움
const SL_CO_SEAL = ['sunyeul.yu'];
const slCoSeal = (t) => t === 'stamp' && SL_CO_SEAL.includes(mailId(slMe()));
const slImgUrl = (t) => (slCoSeal(t) ? slUrl(`${SL_DIR}/회사 사용인감.png`) : slMeUrl(SL_IMG[t]));
const slOn = () => route() === 'seal' || route().startsWith('seal/');
const slStamp = () => ({ by: (S?.me?.mail || G.account?.username || '').toLowerCase().replace(/@spaceinve\.com$/, '@universeinvest.co.kr'), at: new Date().toISOString() });
const slMe = () => slStamp().by;
const slName = (m) => personName(m);
const slWhen = (iso) => { if (!iso) return ''; const d = new Date(iso); return `${yymd(ymd(d))} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const slWhenS = (iso) => { if (!iso) return ''; const d = new Date(iso); return `${ymd(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; }; // 문서 보기 머리 표(하이웍스 형식)
const slPos = (m) => SL_POS[mailId(m)] || '';
const slKst =(iso) => { const d = new Date(new Date(iso).getTime() + 9 * 3600e3); return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 19)} KST`; };
async function slSha(buf) { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', buf instanceof ArrayBuffer ? buf : await new Response(buf).arrayBuffer())); return [...h].map((b) => b.toString(16).padStart(2, '0')).join(''); }
const slStage = (s, i, line) => (s.role === 'draft' ? 0 : s.role === 'review' ? 1 + line.filter((x, j) => x.role === 'review' && j < i).length : s.role === 'cosign' ? 100 : 200);

// ---------- 상태 ----------
function slStatus(r) {
  if (r.cancel) return 'cancel';
  if (r.line.some((s) => s.st === 'rej')) return 'rej';
  if (r.signed || r.approved) return 'done';
  return r.line.some((s) => s.role !== 'draft' && s.st === 'done') ? 'prog' : 'wait';
}
// 지금 처리할 수 있는 단계들(검토는 차례대로, 공동 서명은 검토가 끝나면 같이, 최종 날인은 나머지가 다 끝난 뒤)
function slOpenSteps(r) {
  if (['rej', 'done', 'cancel'].includes(slStatus(r))) return [];
  return r.line.map((s, i) => [s, i]).filter(([s, i]) => s.st === 'wait' && r.line.every((t, j) => t.st === 'done' || slStage(t, j, r.line) >= slStage(s, i, r.line))).map(([s, i]) => ({ s, i }));
}
const slMyStep = (r) => slOpenSteps(r).find(({ s }) => isMe(s.who));
const slMine = () => (SL.d?.reqs || []).filter((r) => slMyStep(r));
// 하이웍스 결재함 나누기(12/08): 대기 = 지금 내 차례, 예정 = 결재선에 있지만 아직 차례 전, 진행 = 내가 올렸거나 이미 처리했고 아직 안 끝난 요청
const slActive = (r) => ['wait', 'prog'].includes(slStatus(r));
const slIsPre = (r) => slActive(r) && !slMyStep(r) && r.line.some((s) => s.role !== 'draft' && s.st === 'wait' && isMe(s.who));
const slIsProg = (r) => slActive(r) && !slMyStep(r) && !slIsPre(r) && (isMe(r.by) || r.line.some((s) => s.role !== 'draft' && s.st === 'done' && isMe(s.who)));
const slIsCc = (r) => (r.cc || []).some(isMe); // 참조(12/20)
const slGu = (r) => [...[...new Set([...(isMe(r.by) ? ['draft'] : []), ...r.line.filter((s) => s.role !== 'draft' && isMe(s.who)).map((s) => s.role)])].map((k) => slGuL(r, k)), ...(slIsCc(r) ? ['참조'] : [])].join(', ');
// 결재 순번: 기안 1, 검토는 차례대로, 공동 서명은 모두 같은 번호, 최종 날인이 마지막
const slStepTxt = (r) => { const st = slStatus(r); if (st === 'done') return '완료'; if (st === 'rej') { const s = r.line.find((x) => x.st === 'rej'); return `${slName(s.who)} 반려`; } if (st === 'cancel') return '기안자 취소'; return slOpenSteps(r).map(({ s }) => `${slName(s.who)} ${slRL(r, s.role)} 대기`).join(', '); }; // 12/09 사용자: '유선열 승인'이 승인한 것으로 읽혀 '승인 대기'로

// ---------- 읽기와 저장 ----------
async function slLoad(inSave) {
  const g = SL.gen;
  let d = null, etag = null;
  try {
    const meta = await G.get(`${slUrl(SL_JSON)}?$select=eTag`);
    d = JSON.parse((await G.get(`${slUrl(SL_JSON)}/content`, { type: 'text' })) || '{}'); etag = meta.eTag;
  } catch (e) { if (e.status !== 404) { SL.err = errShow(e.message); throw e; } }
  if (inSave !== true && (g !== SL.gen || SL.busy)) return false;
  SL.d = d && typeof d === 'object' ? d : {}; SL.d.v ||= 1; SL.d.reqs ||= []; SL.d.book ||= []; SL.d.drafts ||= [];
  SL.etag = etag; SL.loaded = true; SL.at = Date.now(); SL.err = '';
  return true;
}
async function slSave(fn) {
  SL.gen++; SL.busy++;
  try {
    if (!SL.loaded) await slLoad(true);
    for (let i = 0; i < 5; i++) {
      if (i) await slLoad(true);
      const out = fn(SL.d);
      try {
        const r = await G.put(`${slUrl(SL_JSON)}/content${SL.etag ? '' : '?@microsoft.graph.conflictBehavior=fail'}`, JSON.stringify(SL.d, null, 1),
          { headers: { 'Content-Type': 'application/json', ...(SL.etag ? { 'If-Match': SL.etag } : {}) } });
        SL.etag = r?.eTag || null; SL.at = Date.now();
        return out;
      } catch (e) { if (![409, 412].includes(e.status)) throw e; }
    }
    throw new Error('다른 분이 동시에 고치고 있습니다. 잠시 후 다시 해 주세요');
  } catch (e) { SL.loaded = false; await slLoad(true).catch(() => {}); throw e; } finally { SL.busy--; SL.gen++; slBadge(true); }
}
const slFind = (id) => (SL.d?.reqs || []).find((r) => r.id === id);
const slTmps = () => (SL.d?.drafts || []).filter((t) => isMe(t.by));
const slTmpFind = (id) => slTmps().find((t) => t.id === id);
/* 문서함(12/09 사용자 「문서함은 공용폴더 경로 클릭하면 넘어갈 수 있게」): 팀 파일함(스페이스인베스트먼트 - 문서) 안 상대 경로를 reqs[].box, drafts[].box에.
   비우면 요청 폴더 _웍스/날인/<번호>. 다르면 최종 승인 때 날인본을 거기에도 한 부(slFinal2) */
const SL_BOX_ROOT = '스페이스인베스트먼트 - 문서';
const slBoxPath = (r) => r.box || `${SL_DIR}/${r.id}`;
const slSafeName = (s) => String(s || '문서').replace(/[\\/:*?"<>|#%]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100) || '문서';
// 붙여 넣은 경로 정리: 로컬 경로, SharePoint 주소, '스페이스인베스트먼트 - 문서/...' 모두 팀 파일함 상대 경로로
function slBoxNorm(v) {
  let s = String(v || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) {
    try { const u = new URL(s); s = decodeURIComponent(u.searchParams.get('id') || u.pathname); } catch { /* 그대로 */ }
    const m = s.match(/\/(Shared Documents|Shared%20Documents|문서)\/(.*)$/); if (m) s = m[2];
  }
  s = s.replace(/\\/g, '/');
  const i = s.indexOf(`${SL_BOX_ROOT}/`); if (i >= 0) s = s.slice(i + SL_BOX_ROOT.length + 1);
  return s.split('/').map((x) => x.trim()).filter(Boolean).join('/');
}
async function slBoxOpen(path) { // 받기 전에 창을 먼저 열어 팝업 차단을 피함(si.js siReport와 같음)
  const w = window.open('', '_blank');
  try {
    const j = await G.get(`${slUrl(path)}?$select=webUrl`);
    if (!j?.webUrl) throw Object.assign(new Error('폴더 주소가 없습니다'), { status: 404 });
    if (w) w.location = j.webUrl; else window.open(j.webUrl, '_blank', 'noopener');
  } catch (e) { if (w) w.close(); toast(e.status === 404 ? '문서함 폴더를 찾지 못했습니다' : errShow(e.message)); }
}
// 폴더 고르기 창: 팀 파일함을 한 단계씩 내려가며 고름
function slBoxPick(start, onPick) {
  let cur = slBoxNorm(start), tok = 0;
  openSheet(`<h3>문서함 고르기</h3>
    <div class="sl-bx"><div class="sl-bx-path" data-bxpath></div><ul class="sl-bx-list" data-bxlist></ul></div>
    <div class="sl-foot"><button type="button" class="btn" data-close>취소</button><button type="button" class="btn primary" data-bxok>이 폴더로</button></div>`, (sh, close) => {
    const draw = async () => {
      const t = ++tok, parts = cur ? cur.split('/') : [];
      sh.querySelector('[data-bxpath]').innerHTML = [`<button type="button" class="sl-lk" data-bxgo="">${esc(SL_BOX_ROOT)}</button>`, ...parts.map((p, i) => `<button type="button" class="sl-lk" data-bxgo="${esc(parts.slice(0, i + 1).join('/'))}">${esc(p)}</button>`)].join('<span class="sl-bx-sep">/</span>');
      const ul = sh.querySelector('[data-bxlist]'); ul.innerHTML = '<li class="sl-bx-none">불러오는 중…</li>';
      try {
        const base = cur ? `${slUrl(cur)}/children` : `/drives/${CFG.teamDrive}/root/children`;
        let url = `${base}?$select=name,folder&$top=200`, xs = [];
        while (url && xs.length < 1000) { const j = await G.get(url); xs.push(...(j.value || [])); url = j['@odata.nextLink'] || ''; }
        if (t !== tok) return;
        const fs = xs.filter((x) => x.folder).map((x) => x.name).sort((a, b) => a.localeCompare(b, 'ko'));
        ul.innerHTML = fs.length ? fs.map((n) => `<li><button type="button" data-bxgo="${esc(cur ? `${cur}/${n}` : n)}">${ico('folder', 'sm')}<span>${esc(n)}</span></button></li>`).join('') : '<li class="sl-bx-none">하위 폴더 없음</li>';
      } catch (e) { if (t === tok) ul.innerHTML = `<li class="sl-bx-none">${esc(e.status === 404 ? '폴더를 찾지 못했습니다' : errShow(e.message))}</li>`; }
    };
    sh.addEventListener('click', (e) => {
      if (e.target.closest('[data-close]')) { close(); return; }
      const g = e.target.closest('[data-bxgo]'); if (g) { cur = g.dataset.bxgo; draw(); return; }
      if (e.target.closest('[data-bxok]')) { close(); onPick(cur); }
    });
    draw();
  }, 'sl-bxs');
}
const slNewId = () => `S${ymd(new Date()).slice(2).replace(/-/g, '')}-${uid().slice(0, 6)}`;
const slMkOut = ({ id: mid, p, t, who, r: rot, box }) => ({ id: mid, p, t, who, r: rot || 0, box });
// 대장 번호: 올해 안에서 실물과 전자를 한 줄로
const slNextNo = (d, date) => { const y = (date || today()).slice(0, 4); const n = Math.max(0, ...d.book.filter((b) => (b.no || '').startsWith(`${y}-`)).map((b) => Number(b.no.slice(5)) || 0)); return `${y}-${String(n + 1).padStart(3, '0')}`; };

async function slGetBytes(rel) { return new Uint8Array(await (await G.get(`${slUrl(rel)}/content`, { type: 'blob' })).arrayBuffer()); }
// 4MB 넘으면 업로드 세션(files.js와 같은 방식). fail: 같은 이름이 있으면 실패, replace: 임시저장 문서의 원본과 첨부를 다시 저장할 때만
async function slPut(rel, blob, type = 'application/pdf', cb = 'fail') {
  if (blob.size <= 4 * 1024 * 1024) return G.put(`${slUrl(rel)}/content?@microsoft.graph.conflictBehavior=${cb}`, blob, { headers: { 'Content-Type': type } });
  const s = await G.post(`${slUrl(rel)}/createUploadSession`, { item: { '@microsoft.graph.conflictBehavior': cb } });
  const CH = 327680 * 16; let res = null;
  try {
    for (let at = 0; at < blob.size; at += CH) {
      const end = Math.min(at + CH, blob.size);
      for (let k = 0; k < 3; k++) {
        if (k) await new Promise((w) => setTimeout(w, 1500 * 2 ** (k - 1)));
        try { res = await fetch(s.uploadUrl, { method: 'PUT', headers: { 'Content-Range': `bytes ${at}-${end - 1}/${blob.size}` }, body: blob.slice(at, end) }); } catch { res = null; continue; }
        if (res.ok || (res.status < 500 && res.status !== 429)) break;
      }
      if (!res?.ok) throw new Error(res ? `올리기 실패 (${res.status})` : '올리기 실패 (네트워크)');
    }
    return res.json().catch(() => ({}));
  } catch (e) { fetch(s.uploadUrl, { method: 'DELETE' }).catch(() => {}); throw e; }
}
const slDelFolder = (id) => G.del(slUrl(`${SL_DIR}/${id}`)).catch(() => {});
async function slUpAtts(dir, files, cb) {
  const out = [];
  for (const f of files) { const path = `${dir}/첨부/${f.name.replace(/[\\/:*?"<>|#%]/g, '_')}`; await slPut(path, f, f.type || 'application/octet-stream', cb); out.push({ name: f.name, size: f.size, sha: await slSha(f), path }); }
  return out;
}
// 작성 화면 날인 자리 미리보기용 내 도장, 서명 이미지(결재 요청 때 이 사용인감 사본이 요청에 붙음). 5분 캐시
async function slMyImgs() {
  if (SL.imgAt && Date.now() - SL.imgAt < 300000) return SL.img;
  const out = {};
  await Promise.all(['stamp', 'sign'].map(async (t) => { try { out[t] = URL.createObjectURL(await G.get(`${slImgUrl(t)}/content`, { type: 'blob' })); } catch { /* 없으면 자리 틀만 */ } }));
  Object.values(SL.img || {}).forEach((u) => URL.revokeObjectURL(u));
  SL.img = out; SL.imgAt = Date.now();
  return out;
}

// 서버 기록(works-api seal-log). 서버가 없거나 응답이 없으면 화면 기록만 남기고 알림
async function slLog(req, step, orig, signed) {
  if (typeof worksApi !== 'function' || !WORKS_API) return null;
  try { return await worksApi('seal-log', { req, step, orig, signed }); } catch (e) { toast(`서버 기록 실패: ${e.message}`); return null; }
}

// ---------- 알림(12/09 사용자 「누가 처리하든 기안자 계정으로 발송」): works-api seal-notify가 기안자 사서함에서 메일, 받는 사람 폰 알림 ----------
// 화면은 무슨 일인지만 보내고(next 결재 요청, rej 반려, done 완료, cmt 의견, again 다시 보내기) 받는 사람과 내용은 서버가 요청 데이터로 정함.
// 같은 알림은 서버 seal_notify.key로 한 번만. 실패하면 요청 데이터 notifyFail에 남기고 처리한 사람 화면에 닫을 때까지 남는 경고, 기안자 문서 보기에 '알림 다시 보내기'
const SL_EV = { next: '결재 요청', again: '결재 요청', rej: '반려', done: '승인 완료', cmt: '의견' };
async function slNotify(r, ev, o = {}) {
  if (typeof worksApi !== 'function' || !WORKS_API) return slNotifyFail(r, ev, '웍스 서버가 연결되지 않았습니다');
  try {
    const x = await worksApi('seal-notify', { req: r.id, ev, ...(o.cid ? { cid: o.cid } : {}), ...(o.mail === false ? { mail: false } : {}) });
    if (x?.fail?.length) return slNotifyFail(r, ev, x.fail[0].err);
    return x;
  } catch (e) { return slNotifyFail(r, ev, errShow(e.message)); }
}
async function slNotifyFail(r, ev, err) {
  const f = { ev, at: new Date().toISOString(), by: slMe(), err: String(err || '알 수 없는 오류').slice(0, 120) };
  try { await slSave((d) => { const x = d.reqs.find((y) => y.id === r.id); if (x) x.notifyFail = [...(x.notifyFail || []), f].slice(-10); }); } catch { /* 기록 못 해도 경고는 띄움 */ }
  setTimeout(() => openSheet(`<h3>알림을 보내지 못했습니다</h3><div class="sl-kv"><span>문서</span><b>${esc(r.title)}</b><span>알림</span><b>${SL_EV[ev] || ev}</b><span>사유</span><b>${esc(f.err)}</b></div><div class="sl-foot"><button type="button" class="btn primary" data-close>확인</button></div>`, (el, close) => el.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); })), 400);
  return null;
}

// ---------- 다시 로그인(승인과 날인 직전) ----------
// MSAL 리디렉트로 로그인 화면을 한 번 거친다(prompt=login). 돌아오면 graph.js G.lastAuth에 시각과 2단계 인증 여부가 남고,
// 그 뒤 10분 안에 같은 요청을 처리하면 통과. 팝업은 폰 앱에서 잘 막혀 쓰지 않음
const SL_REAUTH_MS = 10 * 60 * 1000;
function slReauthOk(id) {
  try {
    const p = JSON.parse(sessionStorage.getItem('sl:reauth') || 'null');
    return !!(p && p.id === id && G.lastAuth && G.lastAuth.at > p.asked && Date.now() - G.lastAuth.at < SL_REAUTH_MS);
  } catch { return false; }
}
function slReauthStart(id) {
  try { sessionStorage.setItem('sl:reauth', JSON.stringify({ id, asked: Date.now() })); sessionStorage.setItem('worksNext', `#seal/${id}`); } catch { /* 기억 못 하면 돌아와서 다시 */ }
  const u = S?.me?.mail || (G.account?.username || '').replace(/@spaceinve\.com$/i, '@universeinvest.co.kr');
  return MS.acquireTokenRedirect({ scopes: CFG.scopes, prompt: 'login', loginHint: u });
}

// ---------- 외부 도구(필요할 때만 불러옴) ----------
let SL_LIB = null;
const slPdfjs = () => pdfjsLoad(); // pdf.js 불러오기는 app.js 공용(PDF 미리보기와 같이 씀)
async function slPdfLib() {
  if (SL_LIB || window.PDFLib) return (SL_LIB = window.PDFLib);
  await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'vendor/pdf-lib.min.js'; s.onload = res; s.onerror = () => rej(new Error('PDF 도구를 불러오지 못했습니다')); document.head.appendChild(s); });
  return (SL_LIB = window.PDFLib);
}

// ---------- 사용인감 자리 자동 조정(12/09) ----------
/* PDF를 올리면 '(인)', '(Seal)' 가운데에 사용인감을 두고, 도장 원 안에 다른 글자가 들어오면 2pt씩 오른쪽, 아래, 오른쪽 아래로 옮겨
   가장 가깝고 덜 겹치는 자리를 고름(최대 12pt). 다 겹치면 지름을 44pt에서 36pt까지 줄여 다시 찾음. 손으로 옮긴 자리는 겹침 경고만 */
const SL_AUTO = { d: 44, dMin: 36, step: 2, max: 12, tol: 1 };
const SL_AUTO_MV = (() => { const a = []; for (let i = 0; i <= SL_AUTO.max; i += SL_AUTO.step) for (let j = 0; j <= SL_AUTO.max; j += SL_AUTO.step) { const mv = Math.hypot(i, j); if (mv <= SL_AUTO.max + 0.01) a.push([i, j, mv, j === 0 ? 0 : i === 0 ? 1 : 2]); } return a.sort((x, y) => x[2] - y[2] || x[3] - y[3]); })();
// 쪽 글자를 한 글자씩 상자로(PDF 좌표). 글자 폭은 한글 1, 공백 0.3, 나머지 0.55 비율로 나눈 근사
async function slGlyphs(page) {
  const tc = await page.getTextContent(), gl = [], an = [];
  for (const it of tc.items) {
    const str = it.str || ''; if (!str.trim()) continue;
    const [a, b, c, d, e, f] = it.transform, sx = Math.hypot(a, b) || 1, sz = Math.hypot(c, d) || it.height || 10;
    const u = [a / sx, b / sx], v = [c / (Math.hypot(c, d) || 1), d / (Math.hypot(c, d) || 1)];
    const ch = [...str], wt = ch.map((x) => (/\s/.test(x) ? 0.3 : /[ᄀ-ᇿ　-鿿가-힯豈-﫿＀-￯]/.test(x) ? 1 : 0.55));
    const k = (it.width || sz * wt.reduce((s, w) => s + w, 0)) / wt.reduce((s, w) => s + w, 0);
    let o = 0;
    ch.forEach((x, n) => {
      const w = wt[n] * k, o0 = o; o += w; if (/\s/.test(x)) return;
      const pts = [[o0, -0.12], [o0 + w, -0.12], [o0, 0.82], [o0 + w, 0.82]].map(([p, q]) => [e + u[0] * p + v[0] * q * sz, f + u[1] * p + v[1] * q * sz]);
      gl.push({ s: x, b: [Math.min(...pts.map((t) => t[0])), Math.min(...pts.map((t) => t[1])), Math.max(...pts.map((t) => t[0])), Math.max(...pts.map((t) => t[1]))] });
    });
  }
  const txt = gl.map((g) => g.s).join('');
  for (const mt of txt.matchAll(/\((인|印|seal)\)/gi)) {
    const gs = gl.slice(mt.index, mt.index + mt[0].length), cy = gs.map((g) => (g.b[1] + g.b[3]) / 2);
    if (Math.max(...cy) - Math.min(...cy) > (gs[0].b[3] - gs[0].b[1])) continue; // 한 줄 안에서만
    gs.forEach((g) => { g.an = true; });
    an.push([Math.min(...gs.map((g) => g.b[0])), Math.min(...gs.map((g) => g.b[1])), Math.max(...gs.map((g) => g.b[2])), Math.max(...gs.map((g) => g.b[3]))]);
  }
  return { gl, an };
}
// 도장 원(가운데 cx, cy, 반지름 r)과 '(인)' 말고 다른 글자 상자가 겹친 넓이(pt², 글자마다 6×6 점으로 셈)
function slOverlap(gl, cx, cy, r) {
  let s = 0;
  for (const { b, an } of gl) {
    if (an || b[2] < cx - r || b[0] > cx + r || b[3] < cy - r || b[1] > cy + r) continue;
    const w = b[2] - b[0], h = b[3] - b[1]; let n = 0;
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if (Math.hypot(b[0] + (i + 0.5) * w / 6 - cx, b[1] + (j + 0.5) * h / 6 - cy) <= r) n++;
    s += (n / 36) * w * h;
  }
  return s;
}
// '(인)' 상자 an에서 시작해 화면 오른쪽(rx), 아래(dn) 방향 PDF 단위 벡터로 찾음. 반환 { cx, cy, d, ov, mv }
function slSealSpot(gl, an, rx, dn) {
  const cx0 = (an[0] + an[2]) / 2, cy0 = (an[1] + an[3]) / 2;
  let best = null;
  for (let d = SL_AUTO.d; d >= SL_AUTO.dMin; d -= SL_AUTO.step) {
    for (const [i, j, mv] of SL_AUTO_MV) {
      const cx = cx0 + rx[0] * i + dn[0] * j, cy = cy0 + rx[1] * i + dn[1] * j, ov = slOverlap(gl, cx, cy, d / 2);
      if (ov <= SL_AUTO.tol) return { cx, cy, d, ov: 0, mv };
      if (!best || ov < best.ov - SL_AUTO.tol) best = { cx, cy, d, ov, mv };
    }
  }
  return best;
}

// ---------- PDF 보기와 날인 자리 ----------
/* host 안에 쪽을 세로로 그린다. edit면 자리를 끌어 옮기고 모서리로 크기를 바꾸고 x로 지운다. 다른 쪽으로 끌어 놓으면 그 쪽으로 옮겨진다.
   자리는 PDF 좌표(box)로 저장해 쪽 회전과 확대에 상관없이 같은 곳. o = { marks, edit, onChange, label(m) } */
async function slViewer(host, bytes, o) {
  const { m: pdfjs, opt } = await slPdfjs();
  const doc = await pdfjs.getDocument({ data: bytes.slice(), ...opt }).promise;
  host.innerHTML = '';
  host.classList.add('sl-view');
  const W = Math.max(240, Math.min(host.clientWidth - 2, 900));
  const pages = [];
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) draw(e.target._pg); }), { root: host.closest('.sl-vscroll') || null, rootMargin: '400px' });
  for (let i = 0; i < doc.numPages; i++) {
    const page = await doc.getPage(i + 1);
    const vp = page.getViewport({ scale: W / page.getViewport({ scale: 1 }).width });
    const el = document.createElement('div'); el.className = 'sl-pg'; el.style.width = `${vp.width}px`; el.style.height = `${vp.height}px`;
    el.innerHTML = `<canvas aria-hidden="true"></canvas><div class="sl-ov" data-p="${i}"></div><span class="sl-pno">${i + 1} / ${doc.numPages}</span>`;
    host.appendChild(el);
    const pg = { i, page, vp, el, ov: el.querySelector('.sl-ov'), drawn: false, rot: page.rotate || 0 };
    el._pg = pg; pages.push(pg); io.observe(el);
  }
  async function draw(pg) {
    if (pg.drawn) return; pg.drawn = true;
    const dpr = Math.min(window.devicePixelRatio || 1, 2), cv = pg.el.querySelector('canvas');
    cv.width = Math.floor(pg.vp.width * dpr); cv.height = Math.floor(pg.vp.height * dpr); cv.style.width = `${pg.vp.width}px`; cv.style.height = `${pg.vp.height}px`;
    try { await pg.page.render({ canvasContext: cv.getContext('2d'), viewport: pg.vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null, canvas: cv }).promise; } catch { pg.drawn = false; }
  }
  const toPx = (pg, box) => { const [a, b] = pg.vp.convertToViewportPoint(box[0], box[1]), [c, d] = pg.vp.convertToViewportPoint(box[2], box[3]); return { l: Math.min(a, c), t: Math.min(b, d), w: Math.abs(c - a), h: Math.abs(d - b) }; };
  const toBox = (pg, l, t, w, h) => { const [x1, y1] = pg.vp.convertToPdfPoint(l, t), [x2, y2] = pg.vp.convertToPdfPoint(l + w, t + h); return [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)].map((v) => Math.round(v * 100) / 100); };
  const marks = o.marks;
  let dead = false;
  const glyphs = (pg) => (pg.glP ||= slGlyphs(pg.page).catch(() => ({ gl: [], an: [] })).then((g) => { pg.gx = g; return g; }));
  const warn = (pg, m) => { const [x1, y1, x2, y2] = m.box; return slOverlap(pg.gx.gl, (x1 + x2) / 2, (y1 + y2) / 2, Math.min(x2 - x1, y2 - y1) / 2) > SL_AUTO.tol; };
  function paint() {
    pages.forEach((pg) => { pg.ov.innerHTML = ''; });
    for (const m of marks) {
      const pg = pages[m.p]; if (!pg) continue;
      const r = toPx(pg, m.box), d = document.createElement('div');
      d.className = `sl-mk ${m.t}${o.edit ? ' edit' : ''}`; d.dataset.id = m.id;
      Object.assign(d.style, { left: `${r.l}px`, top: `${r.t}px`, width: `${r.w}px`, height: `${r.h}px` });
      d.innerHTML = `<span class="sl-mk-t">${esc(o.label ? o.label(m) : SL_MK[m.t])}</span>${o.edit ? `<button type="button" class="sl-mk-x" aria-label="자리 지우기">×</button><span class="sl-mk-rs" aria-hidden="true"></span>` : ''}`;
      const src = typeof o.img === 'function' ? o.img(m) : o.img?.[m.id];
      if (src) { d.classList.add('has-img'); if (o.clean) d.classList.add('clean'); d.insertAdjacentHTML('afterbegin', `<img src="${src}" alt="" draggable="false">`); }
      if (o.edit && m.t === 'stamp') { if (!pg.glP) glyphs(pg).then(() => { if (!dead) paint(); }); else if (pg.gx && warn(pg, m)) d.insertAdjacentHTML('beforeend', '<span class="sl-mk-w">글자와 겹침</span>'); }
      pg.ov.appendChild(d);
    }
  }
  paint();
  if (o.clean) host.addEventListener('contextmenu', (e) => { if (e.target.closest('.sl-pg')) e.preventDefault(); }); // 승인 전 미리보기: 이미지 저장 메뉴 막음
  let placing = null;
  const api = {
    pages, doc, paint,
    place(t, who) { placing = { t, who }; host.classList.add('placing'); },
    cancelPlace() { placing = null; host.classList.remove('placing'); },
    goPage(i) { pages[i]?.el.scrollIntoView({ block: 'start' }); },
    destroy() { dead = true; io.disconnect(); doc.destroy?.(); },
    // PDF를 올린 직후 사용인감 자리: 우리 회사명이나 대표 이름 근처 '(인)', 없으면 하나뿐인 '(인)'. 결과 { p, mv, d, ov } 또는 null
    async autoSeal(who) {
      const me = [slName(who), '유니버스인베', 'universeinvest', '스페이스인베', 'spaceinvest'].map((x) => String(x || '').replace(/\s/g, '').toLowerCase()).filter(Boolean);
      const cand = [];
      for (const pg of pages) { const g = await glyphs(pg); if (dead) return null; g.an.forEach((an) => cand.push({ pg, g, an })); }
      const ours = cand.filter(({ pg, g, an }) => {
        const A = toPx(pg, an), s = pg.vp.scale;
        const t = g.gl.filter(({ b }) => { const r = toPx(pg, b), x = r.l + r.w / 2; return x >= A.l - 260 * s && x <= A.l + A.w + 60 * s && r.t >= A.t - 140 * s && r.t + r.h <= A.t + A.h + 4 * s; }).map((x) => x.s).join('').toLowerCase();
        return me.some((k) => t.includes(k));
      });
      const c = ours.length ? ours[ours.length - 1] : cand.length === 1 ? cand[0] : null;
      if (!c || marks.some((m) => m.t === 'stamp' && mailId(m.who) === mailId(who))) return null;
      const { pg } = c, s = pg.vp.scale, [x0, y0] = pg.vp.convertToPdfPoint(0, 0), [x1, y1] = pg.vp.convertToPdfPoint(s, 0), [x2, y2] = pg.vp.convertToPdfPoint(0, s);
      const sp = slSealSpot(c.g.gl, c.an, [x1 - x0, y1 - y0], [x2 - x0, y2 - y0]), h = sp.d / 2;
      marks.push({ id: uid(), p: pg.i, t: 'stamp', who, r: pg.rot, box: [sp.cx - h, sp.cy - h, sp.cx + h, sp.cy + h].map((v) => Math.round(v * 100) / 100) });
      paint(); o.onChange?.();
      return (api.auto = { p: pg.i, mv: Math.round(sp.mv * 10) / 10, d: sp.d, ov: Math.round(sp.ov * 10) / 10 });
    },
  };
  if (!o.edit) return api;
  // 자리 놓기: 고른 뒤 쪽을 누른 곳이 가운데
  host.addEventListener('pointerdown', (e) => {
    if (!placing) return;
    const ov = e.target.closest('.sl-ov'); if (!ov) return;
    e.preventDefault();
    const pg = pages[+ov.dataset.p], rc = ov.getBoundingClientRect(), s = pg.vp.scale;
    const [w, h] = placing.t === 'stamp' ? [56 * s, 56 * s] : placing.t === 'name' ? [90 * s, 33 * s] : [120 * s, 48 * s];
    const l = Math.max(0, Math.min(e.clientX - rc.left - w / 2, pg.vp.width - w)), t = Math.max(0, Math.min(e.clientY - rc.top - h / 2, pg.vp.height - h));
    marks.push({ id: uid(), p: pg.i, t: placing.t, who: placing.who, r: pg.rot, box: toBox(pg, l, t, w, h) });
    api.cancelPlace(); paint(); o.onChange?.();
  });
  // 끌어 옮기기·크기 바꾸기(마우스와 손가락 같이)
  host.addEventListener('pointerdown', (e) => {
    if (placing) return;
    const d = e.target.closest('.sl-mk.edit'); if (!d) return;
    const m = marks.find((x) => x.id === d.dataset.id); if (!m) return;
    if (e.target.closest('.sl-mk-x')) { marks.splice(marks.indexOf(m), 1); paint(); o.onChange?.(); return; }
    e.preventDefault();
    const rs = !!e.target.closest('.sl-mk-rs'), sx = e.clientX, sy = e.clientY, w0 = d.offsetWidth, h0 = d.offsetHeight, l0 = d.offsetLeft, t0 = d.offsetTop;
    const dr = d.getBoundingClientRect(), ox = e.clientX - dr.left, oy = e.clientY - dr.top; // 누른 곳이 상자 안 어디인지
    let pg = pages[m.p];
    try { d.setPointerCapture?.(e.pointerId); } catch { /* 이미 끝난 누름 */ } d.classList.add('drag');
    const move = (ev) => {
      if (rs) { const k = Math.max(0.3, Math.min(4, Math.max((w0 + ev.clientX - sx) / w0, (h0 + ev.clientY - sy) / h0))); d.style.width = `${Math.min(w0 * k, pg.vp.width - l0)}px`; d.style.height = `${Math.min(h0 * k, pg.vp.height - t0)}px`; return; }
      const hit = pages.find((p) => { const r = p.el.getBoundingClientRect(); return ev.clientY >= r.top && ev.clientY <= r.bottom; }) || pg;
      if (hit !== pg) { pg = hit; pg.ov.appendChild(d); }
      const r0 = pg.ov.getBoundingClientRect();
      d.style.left = `${Math.max(0, Math.min(ev.clientX - r0.left - ox, pg.vp.width - w0))}px`;
      d.style.top = `${Math.max(0, Math.min(ev.clientY - r0.top - oy, pg.vp.height - h0))}px`;
    };
    const up = () => {
      d.removeEventListener('pointermove', move); d.removeEventListener('pointerup', up); d.removeEventListener('pointercancel', up);
      m.p = pg.i; m.r = pg.rot; m.box = toBox(pg, d.offsetLeft, d.offsetTop, d.offsetWidth, d.offsetHeight);
      paint(); o.onChange?.();
    };
    d.addEventListener('pointermove', move); d.addEventListener('pointerup', up); d.addEventListener('pointercancel', up);
  });
  return api;
}

// ---------- 이름 서명(12/27) ----------
let SL_FT = null;
const slNmFont = () => (SL_FT ||= new FontFace('SL Sign', 'url(fonts/sl-sign.woff2)').load().then((f) => { document.fonts.add(f); }).catch(() => { SL_FT = null; throw new Error('서명 글꼴을 받지 못했습니다'); }));
// 그 사람의 결재 단계가 모두 끝났을 때만 마지막 단계를 돌려줌(승인 전에는 서명을 그리지 않음)
const slNmStep = (r, who) => { const a = r.line.filter((s) => mailId(s.who) === mailId(who)); return a.length && a.every((s) => s.st === 'done') ? a[a.length - 1] : null; };
async function slNmPng(who, iso) {
  const nm = slName(who), day = slKst(iso).slice(0, 10).replace(/-/g, '.');
  await slNmFont();
  try { await document.fonts.load('400 13px "Pretendard Variable"', day); } catch { /* 기본 글꼴로 */ }
  const K = 5, W = 180, H = 66, cv = document.createElement('canvas'); cv.width = W * K; cv.height = H * K;
  const g = cv.getContext('2d'); g.scale(K, K); g.textAlign = 'center'; g.fillStyle = '#111827';
  g.font = '400 50px "SL Sign"'; g.fillText(nm, W / 2, 44, W - 8);
  g.font = '400 12px "Pretendard Variable", Pretendard, "Malgun Gothic", sans-serif'; g.fillStyle = '#374151'; g.fillText(day, W / 2, 62);
  return new Uint8Array(await (await new Promise((res) => cv.toBlob(res, 'image/png'))).arrayBuffer());
}

// ---------- 날인본 만들기 ----------
// 쪽 회전(/Rotate)이 있어도 화면에서 바로 서 보이게: 이미지를 회전만큼 반시계로 돌려 같은 상자에 넣는다
function slDrawMark(PL, page, img, m) {
  const [x1, y1, x2, y2] = m.box, rot = ((page.getRotation().angle % 360) + 360) % 360;
  const bw = rot % 180 ? y2 - y1 : x2 - x1, bh = rot % 180 ? x2 - x1 : y2 - y1; // 화면 기준 상자 폭과 높이
  const k = Math.min(bw / img.width, bh / img.height), w = img.width * k, h = img.height * k;
  const ox = (bw - w) / 2, oy = (bh - h) / 2; // 상자 안 가운데
  let x, y;
  if (rot === 0) { x = x1 + ox; y = y1 + oy; }
  else if (rot === 90) { x = x2 - oy; y = y1 + ox; }
  else if (rot === 180) { x = x2 - ox; y = y2 - oy; }
  else { x = x1 + oy; y = y2 - ox; }
  page.drawImage(img, { x, y, width: w, height: h, rotate: PL.degrees(rot) });
}
// 감사 기록 한 쪽(A4). 한글 글꼴을 PDF에 넣지 않으려고 웍스 글꼴로 캔버스에 그려 이미지로 붙인다
async function slAuditPng(r, me) {
  const K = 2.5, W = 595.28, H = 841.89, L = 56, R = W - 56;
  const cv = document.createElement('canvas'); cv.width = Math.round(W * K); cv.height = Math.round(H * K);
  const g = cv.getContext('2d'); g.scale(K, K); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  const F = (w, s, mono) => `${w} ${s}px ${mono ? 'Consolas, "Courier New", monospace' : '"Pretendard Variable", Pretendard, "Malgun Gothic", sans-serif'}`;
  const all = JSON.stringify(r) + '전자서명감사기록문서결재이력날인단계이름계정처리시각서버기록다시로그인예아니오2단계인증확인됨제목종류상대방용도원본파일쪽수첨부모회사거래생성대표이사기안검토공동서명최종승인반려취소곳사용인감이미지붙임자리승인만날인없음원본실물대상법인직증명서계부수본인으로표시';
  try { await Promise.all([document.fonts.load(F(400, 10), all), document.fonts.load(F(700, 10), all)]); } catch { /* 글꼴을 못 받아도 기본 글꼴로 */ }
  let y = 64;
  const text = (s, x, yy, f, c = '#111827') => { g.font = f; g.fillStyle = c; g.fillText(s, x, yy); };
  const wrap = (s, x, maxW, f, lh, c) => { g.font = f; let line = ''; for (const ch of String(s)) { if (g.measureText(line + ch).width > maxW && line) { text(line, x, y, f, c); y += lh; line = ch; } else line += ch; } if (line) { text(line, x, y, f, c); y += lh; } };
  const rule = () => { g.strokeStyle = '#D1D5DB'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(L, y); g.lineTo(R, y); g.stroke(); };
  text('전자서명 감사 기록', L, y, F(700, 20)); y += 22;
  text(`UNIVERSE WORKS  날인 요청 ${r.id}`, L, y, F(400, 10), '#5B6470'); y += 18; rule(); y += 24;
  const kv = (k, v, mono) => { text(k, L, y, F(600, 10), '#374151'); const y0 = y; wrap(v || '', L + 96, R - L - 96, F(400, mono ? 9 : 10, mono), 15, '#111827'); if (y === y0) y += 15; y += 4; };
  text('문서', L, y, F(700, 12)); y += 18;
  kv('제목', r.title); kv('문서 종류', slKind(r.kind).n); kv('상대방', r.party); kv('용도', r.purpose);
  kv('원본 파일', `${r.file.name} (${r.file.pages}쪽)`); kv('원본 SHA-256', r.file.orig, true);
  kv('모회사 거래', r.parent ? '예' : '아니오');
  if (r.atts?.length) kv('첨부', r.atts.map((a) => `${a.name}  ${a.sha.slice(0, 16)}`).join('  /  '));
  y += 8; rule(); y += 24;
  text('결재 이력', L, y, F(700, 12)); y += 18;
  const cols = [L, L + 52, L + 112, L + 296, L + 340];
  ['단계', '이름', '계정', '처리', '서버 기록 시각'].forEach((h, i) => text(h, cols[i], y, F(600, 9.5), '#5B6470')); y += 14;
  const v2 = slV2(r), doneL = (s) => (s.role === 'draft' ? '기안' : s.role === 'review' || (v2 && s.role === 'sign') ? '승인' : v2 ? '서명' : '날인');
  for (const s of r.line) {
    const isMine = s === me.step;
    const st = isMine ? doneL(s) : s.st === 'done' ? doneL(s) : s.st === 'rej' ? '반려' : '대기';
    const at = isMine ? me.at : s.at;
    [slRL(r, s.role), slName(s.who), s.who, st, at ? slKst(at) : ''].forEach((v, i) => text(v, cols[i], y, F(400, i === 2 ? 8.5 : 9.5, i === 2), '#111827'));
    y += 13;
    const mfa = isMine ? me.mfa : s.mfa;
    if (s.role !== 'draft' && (isMine || s.st === 'done')) { text(`다시 로그인 확인, 2단계 인증 ${mfa ? '확인됨' : '기록 없음'}${(isMine ? me.srv : s.srv) ? `, 서버 기록 ${isMine ? me.srv : s.srv}` : ''}`, cols[1], y, F(400, 8.5), '#5B6470'); y += 13; }
    y += 3;
  }
  y += 8; rule(); y += 24;
  text('날인', L, y, F(700, 12)); y += 18;
  const signers = [...new Set(r.marks.map((m) => m.who))];
  const pgs = (ms) => `  (${[...new Set(ms.map((m) => m.p + 1))].join(', ')}쪽)`;
  if (r.phys) { kv('날인', `실물 날인(${r.phys.seal}), 직인 이미지 없음`); r.phys.docs.forEach((x) => kv('대상 문서', `${x.t}  날인 ${x.n}부, ${slCertL(r.phys.seal)} ${x.c}`)); }
  else if (slNoSeal(r)) kv('날인', '승인만, 날인 없음');
  else if (v2) {
    for (const w of signers) for (const t of ['stamp', 'sign', 'name']) {
      const ms = r.marks.filter((m) => m.who === w && m.t === t); if (!ms.length) continue;
      if (t === 'name') { kv(`${slName(w)} 서명`, `이름 서명 ${ms.length}곳${pgs(ms)}, 본인 ${mailId(w) === mailId(r.by) ? '기안' : '승인'}으로 표시`); continue; }
      const im = slImgOf(r, ms[0]), seal = slIsSeal(ms[0]);
      kv(seal ? '사용인감' : `${slName(w)} ${SL_MK[t]}`, `${ms.length}곳${pgs(ms)}${im ? `, ${slName(im.by)} 이미지 붙임 ${slKst(im.at)}` : ''}`);
      if (im) kv('이미지 SHA-256', im.sha, true);
    }
  } else for (const w of signers) { const ms = r.marks.filter((m) => m.who === w); kv(slName(w), ['stamp', 'sign'].map((t) => { const n = ms.filter((m) => m.t === t).length; return n ? `${SL_MK[t]} ${n}곳` : ''; }).filter(Boolean).join(', ') + pgs(ms)); }
  if (r.work?.n) kv('중간본 SHA-256', r.work.sha, true);
  text(`생성 ${slKst(me.at)}`, L, H - 48, F(400, 9), '#5B6470');
  text(slNoSeal(r) ? '원본 SHA-256은 웍스 날인 대장과 서버 기록에 있음' : '날인본 SHA-256은 웍스 날인 대장과 서버 기록에 있음', L, H - 34, F(400, 9), '#5B6470');
  return new Uint8Array(await (await new Promise((res) => cv.toBlob(res, 'image/png'))).arrayBuffer());
}
// 승인만(12/15): 감사 기록 한 쪽만 있는 PDF. 원본은 손대지 않음
async function slAuditPdf(r, step, meta) {
  const PL = await slPdfLib(), doc = await PL.PDFDocument.create();
  const png = await doc.embedPng(await slAuditPng(r, { step, ...meta }));
  doc.addPage([595.28, 841.89]).drawImage(png, { x: 0, y: 0, width: 595.28, height: 841.89 });
  doc.setTitle(`${r.title} 감사 기록`); doc.setSubject(`UNIVERSE WORKS 전자서명 ${r.id}`); doc.setKeywords([`orig-sha256:${r.file.orig}`, `req:${r.id}`, 'approve-only']);
  doc.setProducer('UNIVERSE WORKS'); doc.setModificationDate(new Date());
  return doc.save({ useObjectStreams: false });
}
async function slImgBytes(t) { return new Uint8Array(await (await G.get(`${slImgUrl(t)}/content`, { type: 'blob' })).arrayBuffer()); }
// base: 지금까지 반영된 PDF, my: 얹을 자리, final: 최종이면 감사 기록 쪽을 붙인다. src(m): 새 방식은 요청 폴더에 붙인 이미지(없으면 내 도장)
async function slStampPdf(r, base, my, step, final, meta, src) {
  const PL = await slPdfLib();
  let doc;
  try { doc = await PL.PDFDocument.load(base, { updateMetadata: false }); } catch (e) { throw new Error(/encrypt/i.test(e.message) ? '암호가 걸린 PDF는 날인할 수 없습니다' : 'PDF를 읽지 못했습니다'); }
  const imgs = {}, key = (m) => (src ? `${mailId(m.who)}|${m.t}` : m.t);
  for (const m of my) {
    const k = key(m); if (imgs[k]) continue;
    let b; try { b = src ? await src(m) : await slImgBytes(m.t); } catch (e) { throw new Error(e.status === 404 ? `내 도장 탭에서 ${SL_MK[m.t]} 이미지를 먼저 등록해 주세요` : e.message); }
    imgs[k] = await doc.embedPng(b);
  }
  for (const m of my) { const pg = doc.getPage(m.p); slDrawMark(PL, pg, imgs[key(m)], m); }
  if (final) {
    const png = await doc.embedPng(await slAuditPng(r, { step, ...meta }));
    const pg = doc.addPage([595.28, 841.89]); pg.drawImage(png, { x: 0, y: 0, width: 595.28, height: 841.89 });
    doc.setTitle(r.title); doc.setSubject(`UNIVERSE WORKS 전자서명 ${r.id}`); doc.setKeywords([`orig-sha256:${r.file.orig}`, `req:${r.id}`]);
  }
  doc.setProducer('UNIVERSE WORKS'); doc.setModificationDate(new Date());
  return doc.save({ useObjectStreams: false });
}
/* 송부용(12/10 사용자 「웍스 담당한테 송부용 자동 생성 맡겨줘」): 날인본의 감사 기록 쪽(마지막 한 쪽)을 뺀 본문만.
   쪽을 지우면 감사 기록 이미지가 파일 안에 남아 새 문서로 본문 쪽만 옮김. Subject, Keywords, Producer 없음, Title은 문서 제목, 작성자와 만든 날은 원본 값 */
const SL_SEND = '날인본_송부용.pdf';
async function slSendPdf(r, signed) {
  const PL = await slPdfLib(), n = r.file.pages;
  const src = await PL.PDFDocument.load(signed, { updateMetadata: false });
  if (src.getPageCount() !== n + 1) throw new Error(`날인본 ${src.getPageCount()}쪽이 원본 ${n}쪽과 감사 기록 한 쪽에 맞지 않습니다`);
  const doc = await PL.PDFDocument.create({ updateMetadata: false });
  (await doc.copyPages(src, [...Array(n).keys()])).forEach((p) => doc.addPage(p));
  doc.setTitle(r.title);
  const au = src.getAuthor(), cr = src.getCreator(), cd = src.getCreationDate();
  if (au) doc.setAuthor(au);
  if (cr) doc.setCreator(cr);
  if (cd) doc.setCreationDate(cd);
  doc.setModificationDate(new Date());
  return doc.save({ useObjectStreams: false });
}
// 송부용 저장: 요청 폴더, 문서함을 따로 골랐으면 거기에도 한 부. 해시는 서버 기록(seal_log step 'ext')과 날인.json signed.send
async function slSendSave(r, signed) {
  const out = await slSendPdf(r, signed), blob = new Blob([out], { type: 'application/pdf' });
  const sha = await slSha(out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength));
  const rel = `${SL_DIR}/${r.id}/${SL_SEND}`;
  await slPut(rel, blob, 'application/pdf', 'replace');
  let copy = '';
  if (r.box && slBoxPath(r) !== `${SL_DIR}/${r.id}`) {
    try { const nm = `${slSafeName(r.title)}_${SL_SEND}`, cp = await slPut(`${slBoxPath(r)}/${nm}`, blob, 'application/pdf', 'rename'); copy = `${slBoxPath(r)}/${cp?.name || nm}`; } catch (e) { toast(`문서함 송부용 복사 실패: ${errShow(e.message)}`); }
  }
  const srv = await slLog(r.id, 'ext', r.file.orig, sha);
  const at = srv?.at || new Date().toISOString(), by = slMe();
  return slSave((d) => {
    const x = d.reqs.find((y) => y.id === r.id);
    if (!x?.signed) throw new Error('날인본이 없습니다');
    x.signed.send = { path: rel, sha, size: out.byteLength, at, by, srv: srv?.id || null, ...(copy ? { copy } : {}) };
    return x;
  });
}

// ---------- 화면 ----------
/* 하이웍스 전자결재 틀(12/08 사용자 "UI 하이웍스 처럼"): 화면 안 왼쪽 메뉴(작성하기, 진행 중인 문서, 문서함, 날인 대장, 내 도장, 안내)와 오른쪽 본문.
   주소: #seal/<보기>(wait, pre, prog, done, rej, cc, all), #seal/book, #seal/mine, #seal/rec(기록), #seal/new(작성), #seal/<요청 번호>(문서 보기).
   모달 없이 주소로 옮겨 다녀서 뒤로 가기, F5, 알림 링크, 다시 로그인 뒤 복귀가 다 같은 길 */
const SL_VIEWS = ['wait', 'pre', 'prog', 'done', 'rej', 'cc', 'all'];
const SL_VN = { wait: '대기', pre: '예정', prog: '진행', done: '완료', rej: '반려', cc: '참조', all: '전체' };
const slSub = () => route().split('/')[1] || '';
const slGo = (id) => { location.hash = `#seal/${id}`; };
function renderSeal(host) {
  if (!slAllowed()) { location.hash = '#home'; return; }
  let sub = slSub();
  if (!sub || sub === 'box') { // #seal: 마지막으로 본 보기(문서 보기와 작성은 기억하지 않음)
    sub = viewGet('seal.page', 'wait'); if (![...SL_VIEWS, 'tmp', 'book', 'mine', 'rec'].includes(sub)) sub = 'wait';
    history.replaceState(history.state, '', `#seal/${sub}`);
  }
  if ([...SL_VIEWS, 'tmp', 'book', 'mine', 'rec'].includes(sub)) viewSet('seal.page', sub);
  SL.view?.destroy(); SL.view = null; SL.drawn = false;
  host.innerHTML = `<div id="sl-root"><div class="page-head"><h1>전자서명</h1></div>
    <div class="sl-shell"><aside class="sl-side" id="sl-side">${slSideHTML()}</aside><div class="sl-main" id="sl-body"><div class="empty">불러오는 중…</div></div></div></div>`;
  const fresh = SL.loaded && Date.now() - SL.at < 20000;
  if (SL.loaded) slDraw();
  if (!fresh) slLoad().then((ch) => { if (!slOn() || slSub() !== sub) return; if (!SL.drawn) slDraw(); else slSideDraw(); }).catch(() => { if (slOn() && !SL.drawn) slDraw(); });
  slBadge();
}
function slSideHTML() {
  const cur = slSub(), n = SL.loaded ? { wait: slMine().length, pre: SL.d.reqs.filter(slIsPre).length, prog: SL.d.reqs.filter(slIsProg).length, tmp: slTmps().length, book: SL.d.book.filter(slToSeal).length } : {};
  const it = (k, l, ic) => `<a href="#seal/${k}" class="sl-mi${cur === k ? ' on' : ''}"${cur === k ? ' aria-current="page"' : ''}>${ico(ic, 'sm')}<span class="sl-ml">${l}</span>${n[k] ? `<span class="${k === 'wait' ? 'sl-badge' : 'sl-mc'}">${n[k]}</span>` : ''}</a>`;
  return `<a href="#seal/new" class="btn primary sl-write">${ico('plus', 'sm')}작성하기</a>
    <nav class="sl-menu" aria-label="전자서명 메뉴">
      <div class="sl-mg"><div class="sl-gh">진행 중인 문서</div>${it('wait', '대기', 'clock')}${it('pre', '예정', 'cal')}${it('prog', '진행', 'refresh')}</div>
      <div class="sl-mg"><div class="sl-gh">문서함</div>${it('done', '완료', 'done')}${it('rej', '반려', 'alert')}${it('cc', '참조', 'user')}${it('all', '전체', 'inbox')}${it('tmp', '임시저장', 'file')}</div>
      <div class="sl-mg sl-mg2">${it('book', '날인 대장', 'week')}${it('mine', '내 도장', 'pen')}${it('rec', '기록', 'file')}</div>
      <button type="button" class="btn sl-help" data-info="seal">${ico('info', 'sm')}전자서명 안내</button>
    </nav>`;
}
const slSideDraw = () => { const s = $('#sl-side'); if (!s) return; s.innerHTML = slSideHTML(); const m = s.querySelector('.sl-menu'), on = m?.querySelector('.on'); if (on && m.scrollWidth > m.clientWidth) m.scrollLeft = on.offsetLeft - m.offsetLeft - (m.clientWidth - on.offsetWidth) / 2; }; // 폰 메뉴 줄은 고른 칸이 보이게 밂
function slDraw() {
  const b = $('#sl-body'); if (!b) return;
  slSideDraw();
  if (!SL.loaded) { b.innerHTML = `<div class="empty">${esc(SL.err || '불러오는 중…')}</div>`; return; }
  SL.view?.destroy(); SL.view = null; SL.drawn = false;
  const sub = slSub();
  if (sub === 'book') { b.innerHTML = slBookHTML(); slXlLoad(); }
  else if (sub === 'mine') { b.innerHTML = slMineHTML(); slMineLoad(); }
  else if (sub === 'rec') { b.innerHTML = slXlHTML(); slXlLoad(); }
  else if (sub === 'new') { slWrite(b); SL.drawn = true; slBadge(true); return; }
  else if (sub === 'tmp') b.innerHTML = slTmpHTML();
  else if (SL_VIEWS.includes(sub)) b.innerHTML = slListHTML(sub);
  else { const t = slTmpFind(sub); if (t) slOpenTmp(b, t); else slDoc(b, sub); slBadge(true); return; }
  slBind(b);
  slBadge(true);
}
// 사이드바와 폰 메뉴 숫자 = 내 차례 건수. 자료는 5분 넘으면 다시 읽는다
let SL_BADGE_AT = 0;
function slBadge(now) {
  if (!S || !slAllowed()) return;
  const paint = () => { const n = slMine().length; document.querySelectorAll('[data-cnt=seal]').forEach((el) => { el.textContent = n || ''; }); const m = $('#mh-seal'); if (m) { m.textContent = n; m.hidden = !n; } };
  if (now === true || (SL.loaded && Date.now() - SL.at < 300000)) { paint(); return; }
  if (Date.now() - SL_BADGE_AT < 60000) return;
  SL_BADGE_AT = Date.now();
  slLoad().then(() => { paint(); if (slOn()) slSideDraw(); }).catch(() => {});
}

/* 1. 목록(하이웍스 문서함처럼 얇은 선 표). 문서 종류와 상대방은 제목 아래 작은 글씨 */
function slListHTML(f) {
  const kf = viewGet('seal.k', ''), q = viewGet('seal.q', '').trim().toLowerCase();
  const pick = { wait: (r) => slMyStep(r), pre: slIsPre, prog: slIsProg, done: (r) => slStatus(r) === 'done', rej: (r) => ['rej', 'cancel'].includes(slStatus(r)), cc: slIsCc, all: () => true };
  const xs = [...SL.d.reqs].sort((a, b) => b.at.localeCompare(a.at)).filter(pick[f]).filter((r) => !kf || r.kind === kf)
    .filter((r) => !q || `${r.title} ${r.party} ${r.purpose} ${slName(r.by)} ${r.id} ${slKind(r.kind).n}`.toLowerCase().includes(q));
  const row = (r) => { const st = slStatus(r), [sl, sc] = SL_ST[st], stp = ['wait', 'prog'].includes(st) ? slStepTxt(r) : r.phys && slToSeal(slBookOf(r)) ? '날인 대기' : ''; return `<tr class="row" data-slo="${esc(r.id)}">
    <td data-h="요청 번호"><span class="sl-n sl-id">${esc(r.id)}</span></td>
    <td data-h="제목"><a class="name sl-tl" href="#seal/${esc(r.id)}">${esc(r.title)}</a><span class="sl-tsub"><span>${esc(slKind(r.kind).n)}${slNoSeal(r) && !slIsCard(r.kind) ? `, ${slApvL(r)}` : ''}</span>${r.party ? `<span class="sl-pt">${esc(r.party)}</span>` : ''}</span></td>
    <td data-h="기안자">${esc(slName(r.by))}</td>
    <td data-h="기안일"><span class="sl-n">${yymd(ymd(new Date(r.at)))}</span></td>
    <td data-h="구분">${esc(slGu(r))}</td>
    <td data-h="상태"><span class="chip ${sc}">${sl}</span>${stp ? `<span class="sl-tsub">${esc(stp)}</span>` : ''}</td></tr>`; };
  return `<div class="sl-lbar"><label class="sl-kf"><span>문서 종류:</span><select data-slk aria-label="문서 종류"><option value="">전체</option>${SL_KINDS.filter((k) => !k.block).map((k) => `<option value="${k.k}" ${kf === k.k ? 'selected' : ''}>${esc(k.n)}</option>`).join('')}</select></label>
      <input class="input sl-q" type="search" placeholder="제목, 상대방, 기안자" value="${esc(viewGet('seal.q', ''))}" aria-label="검색"></div>
    <h2 class="sl-lh">${SL_VN[f]}</h2>
    <div class="sl-lw"><table class="tbl sl-tbl m2 sl-list sl-ls"><thead><tr><th>요청 번호</th><th>제목</th><th>기안자</th><th>기안일</th><th>구분</th><th class="chip-col">상태</th></tr></thead>
      <tbody>${xs.length ? xs.map(row).join('') : '<tr class="sl-none"><td colspan="6">문서가 없습니다</td></tr>'}</tbody></table></div>
    <div class="sl-lfoot">문서 수 : ${xs.length}</div>`;
}
// 임시저장함: 내 것만, 고친 순. 열면 작성 화면으로
function slTmpHTML() {
  const xs = slTmps().sort((a, b) => (b.upd || b.at).localeCompare(a.upd || a.at));
  const row = (t) => `<tr class="row" data-slo="${esc(t.id)}">
    <td data-h="제목"><a class="name sl-tl" href="#seal/${esc(t.id)}">${esc(t.title || '제목 없음')}</a>${t.file ? `<span class="sl-tsub">${esc(t.file.name)}</span>` : ''}</td>
    <td data-h="문서 종류">${esc(slKind(t.kind).n)}</td>
    <td data-h="상대방">${esc(t.party || '')}</td>
    <td data-h="저장일"><span class="sl-n">${slWhen(t.upd || t.at)}</span></td></tr>`;
  return `<h2 class="sl-lh">임시저장</h2>
    <table class="tbl sl-tbl m2 sl-list sl-tmpl"><thead><tr><th>제목</th><th>문서 종류</th><th>상대방</th><th>저장일</th></tr></thead>
      <tbody>${xs.length ? xs.map(row).join('') : '<tr class="sl-none"><td colspan="4">문서가 없습니다</td></tr>'}</tbody></table>
    <div class="sl-lfoot">문서 수 : ${xs.length}</div>`;
}
async function slOpenTmp(host, t) {
  const tok = (SL.tmpTok = uid());
  host.innerHTML = '<div class="empty">불러오는 중…</div>';
  let b = null;
  try { if (t.file && !slIsCard(t.kind)) b = await slGetBytes(t.file.path); } catch (e) { if (SL.tmpTok === tok && host.isConnected) host.innerHTML = `<div class="empty">${esc(errShow(e.message))}</div>`; return; }
  if (SL.tmpTok !== tok || !host.isConnected || slSub() !== t.id) return;
  SL.pre = { title: t.title, kind: t.kind, party: t.party, purpose: t.purpose, memo: t.memo, parent: !!t.parent, mode: t.mode || 'seq', reviewer: t.reviewer || '', cos: t.cos || [], cc: t.cc || [], mail: t.mail !== false,
    bytes: b, file: t.file ? { ...t.file } : null, marks: t.marks || [], atts: t.atts || [], from: t.from, tmp: t.id, tmpAt: t.at, box: t.box || '', noseal: !!t.noseal, phys: t.phys, card: t.card };
  slWrite(host); SL.drawn = true;
}

/* 2. 날인 대장: 실물과 전자를 한 번호 체계로(compliance 5-3절) */
const SL_BF = [['all', '전체'], ['e', '전자'], ['p', '실물']];
function slBookHTML() {
  const f = viewGet('seal.bf', 'all'), q = viewGet('seal.bq', '').trim().toLowerCase();
  const xs = [...SL.d.book].sort((a, b) => (b.no || '').localeCompare(a.no || '')).filter((b) => f === 'all' || b.kind === f)
    .filter((b) => !q || `${b.no} ${b.title} ${b.party} ${b.seal} ${slName(b.reqBy)} ${b.sealBy}`.toLowerCase().includes(q));
  const ret = (b) => (slToSeal(b) ? '<span class="chip blue">날인 대기</span>' : b.kind === 'p' ? (b.ret?.st ? `<span class="chip green">반납</span><span class="sl-sub">${slWhen(b.ret.at)}</span>` : '<span class="chip amber">미반납</span>') : '');
  const row = (b) => `<tr class="row" data-slb="${esc(b.no)}">
    <td data-h="번호"><span class="sl-n">${esc(b.no)}</span></td>
    <td data-h="날짜"><span class="sl-n">${b.date ? yymd(b.date) : ''}</span></td>
    <td data-h="구분">${b.kind === 'e' ? '전자' : '실물'}</td>
    <td data-h="문서"><div><div class="name">${esc(b.title)}</div>${b.party ? `<span class="sl-tsub">${esc(b.party)}</span>` : ''}</div></td>
    <td data-h="날인">${esc(b.seal || '')}</td>
    <td data-h="요청">${esc(b.reqBy ? slName(b.reqBy) : '')}</td>
    <td data-h="승인">${esc(b.appBy ? slName(b.appBy) : '')}</td>
    <td data-h="금고 반납">${ret(b)}</td></tr>`;
  return `<section class="card"><div class="card-head sl-head"><div class="seg sl-flt" role="group" aria-label="구분">${SL_BF.map(([k, l]) => `<button type="button" data-slbf="${k}" class="${f === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <input class="input sl-q" type="search" data-bq placeholder="번호, 문서, 제출처" value="${esc(viewGet('seal.bq', ''))}" aria-label="검색">
      <div class="act"><label class="btn sm">${ico('search', 'sm')}파일로 확인<input type="file" accept="application/pdf,.pdf" data-sl-chk hidden></label><button type="button" class="btn sm" data-slxo>${ico('ext', 'sm')}엑셀 열기</button><button type="button" class="btn sm" data-slxd>${ico('file', 'sm')}엑셀 받기</button><button type="button" class="btn primary sm" data-sl-phys>${ico('plus', 'sm')}실물 날인 기록</button></div></div>
    ${xs.length ? `<div class="sl-lw"><table class="tbl sl-tbl m2 sl-book"><thead><tr><th>번호</th><th>날짜</th><th>구분</th><th>문서</th><th>날인</th><th>요청</th><th>승인</th><th>금고 반납</th></tr></thead><tbody>${xs.map(row).join('')}</tbody></table></div>`
      : '<div class="card-body"><div class="empty">기록 없음</div></div>'}</section>`;
}
// 실물 날인 기록: 결재를 거친 것(req)은 문서, 도장, 요청, 승인이 승인받은 그대로라 날짜, 날인자, 부수, 메모, 반납만 적음
function slPhysEdit(no) {
  const b = no ? SL.d.book.find((x) => x.no === no) : null, rq = b?.req ? slFind(b.req) : null, wait = slToSeal(b);
  const x = b || { date: today(), title: '', party: '', purpose: '', seal: '법인인감', reqBy: slMe(), appBy: SL_SIGNER, sealBy: slName(slMe()), memo: '', ret: { st: false } };
  const mineOk = !b || !!b.req || isMe(b.wby), dis = mineOk ? '' : 'disabled', docs = x.docs?.length ? x.docs : [{ t: x.title, n: 1, c: 0 }];
  const opt = (cur) => SL_USERS().map((m) => `<option value="${esc(m)}" ${mailId(m) === mailId(cur) ? 'selected' : ''}>${esc(slName(m))}</option>`).join('');
  openSheet(`<h3>${b ? `실물 날인 ${esc(b.no)}` : '실물 날인 기록'}</h3><form class="sl-form" id="sl-pf">
    ${b?.req ? `<div class="sl-kv"><span>문서</span><b>${esc(x.title)}</b><span>제출처</span><span>${esc(x.party || '')}</span><span>사용 도장</span><span>${esc(x.seal)}</span><span>요청, 승인</span><span>${esc(slName(x.reqBy))}, ${esc(slName(x.appBy))}</span></div>` : ''}
    <div class="sl-pair"><div class="field"><label>날인일</label><input class="input" type="date" name="date" value="${esc(x.date || today())}" required ${dis}></div>
      ${b?.req ? `<div class="field"><label>날인자</label><input class="input" name="sealBy" value="${esc(x.sealBy || (wait ? slName(slMe()) : ''))}" maxlength="30" autocomplete="off"></div>`
      : `<div class="field"><label>사용 도장</label><input class="input" name="seal" list="sl-seals" value="${esc(x.seal)}" maxlength="30" required ${dis}><datalist id="sl-seals">${SL_SEALS.map((s) => `<option value="${esc(s)}">`).join('')}</datalist></div>`}</div>
    ${b?.req ? '' : `<div class="field"><label>문서</label><input class="input" name="title" value="${esc(x.title)}" maxlength="120" required autocomplete="off" ${dis}></div>
    <div class="sl-pair"><div class="field"><label>용도</label><input class="input" name="purpose" value="${esc(x.purpose || '')}" maxlength="80" autocomplete="off" ${dis}></div>
      <div class="field"><label>제출처</label><input class="input" name="party" value="${esc(x.party)}" maxlength="80" autocomplete="off" ${dis}></div></div>
    <div class="sl-pair"><div class="field"><label>요청</label><select class="select" name="reqBy" ${dis}>${opt(x.reqBy)}</select></div>
      <div class="field"><label>승인</label><select class="select" name="appBy" ${dis}>${opt(x.appBy)}</select></div></div>
    <div class="field"><label>날인자</label><input class="input" name="sealBy" value="${esc(x.sealBy)}" maxlength="30" autocomplete="off" ${dis}></div>`}
    <div class="sl-pds"><div class="sl-pd sl-pdh"><span>${docs.length > 1 ? '문서명' : ''}</span><span>날인 부수</span><span data-certl>${slCertL(x.seal)}</span></div>
      ${docs.map((d, i) => `<div class="sl-pd"><span class="sl-pdn">${esc(docs.length > 1 ? d.t : '부수')}</span><input class="input sl-n" name="n${i}" inputmode="numeric" maxlength="3" value="${esc(String(d.n))}" aria-label="${esc(d.t || '문서')} 날인 부수" ${dis}><input class="input sl-n" name="c${i}" inputmode="numeric" maxlength="3" value="${esc(String(d.c))}" aria-label="${esc(d.t || '문서')} ${slCertL(x.seal)}" ${dis}></div>`).join('')}</div>
    <div class="field"><label>메모</label><input class="input" name="memo" value="${esc(x.memo || '')}" maxlength="200" autocomplete="off" ${dis}></div>
    <label class="sl-chk"><input type="checkbox" name="ret" ${x.ret?.st ? 'checked' : ''}>금고 반납${x.ret?.st && x.ret.at ? `<span class="sl-sub">${esc(slName(x.ret.by))} ${slWhen(x.ret.at)}</span>` : ''}</label>
    ${b && !wait ? `<div class="sl-meta">${esc(slName(b.wby))} ${slWhen(b.wat)} 기록</div>` : ''}
    <div class="sl-foot">${b && !b.req && mineOk ? '<button type="button" class="btn ghost sl-del" data-del>삭제</button>' : ''}${rq && slSub() !== b.req ? '<button type="button" class="btn" data-doc>결재 문서</button>' : ''}<button type="button" class="btn" data-close>취소</button><button type="submit" class="btn primary">저장</button></div></form>`, (el, close) => {
    el.querySelector('[data-close]').onclick = () => close();
    el.querySelector('[data-doc]')?.addEventListener('click', () => { close(); slGo(b.req); });
    el.querySelector('[name=seal]')?.addEventListener('input', (e) => { el.querySelector('[data-certl]').textContent = slCertL(e.target.value.trim()); });
    el.querySelector('[data-del]')?.addEventListener('click', async () => {
      if (!confirm(`${b.no} 기록을 지울까요?`)) return;
      try {
        await slSave((d) => { d.book = d.book.filter((y) => !(y.no === b.no && y.kind === 'p' && !y.req && isMe(y.wby))); }); close(); slDraw(); toast('지웠습니다');
        slXlGone(b).catch(() => toast('엑셀 대장의 줄은 지우지 못했습니다. 엑셀에서 직접 고쳐 주세요'));
      } catch (e) { toast(errShow(e.message)); }
    });
    el.querySelector('#sl-pf').onsubmit = async (e) => {
      e.preventDefault();
      const f = new FormData(e.target), st = slStamp(), retOn = !!f.get('ret'), tx = (k) => String(f.get(k) || '').trim();
      const sub = e.target.querySelector('[type=submit]'); sub.disabled = true;
      try {
        const saved = await slSave((d) => {
          let y = b ? d.book.find((z) => z.no === b.no && z.kind === 'p') : null;
          if (b && !y) throw new Error('이미 지워진 기록입니다');
          if (mineOk) {
            const v = { date: fixYmd(f.get('date')), sealBy: tx('sealBy'), memo: tx('memo') };
            if (!v.date) throw new Error('날인일을 넣어 주세요');
            if (!b?.req) Object.assign(v, { seal: tx('seal'), title: tx('title'), purpose: tx('purpose'), party: tx('party'), reqBy: f.get('reqBy'), appBy: f.get('appBy') });
            v.docs = docs.map((q, i) => ({ t: b?.req ? q.t : v.title, n: Math.max(1, slNum(f.get(`n${i}`))), c: Math.max(0, slNum(f.get(`c${i}`))) }));
            if (!y) { y = { no: slNextNo(d, v.date), kind: 'p', ret: { st: false } }; d.book.push(y); }
            if (!y.wat || slToSeal(y)) Object.assign(y, { wby: st.by, wat: st.at });
            Object.assign(y, v, { xd: true }); // xd: 엑셀에 아직 안 옮긴 고침(slXlPhys가 적고 지움)
          }
          if (!!y.ret?.st !== retOn) y.ret = retOn ? { st: true, by: st.by, at: st.at } : { st: false, by: st.by, at: st.at };
          return y;
        });
        close(); if (slSub() === 'book' || b?.req) slDraw(); else slGo('book'); toast(`${saved.no} 저장했습니다`);
        const k = SL_XS.find(([, l]) => l === saved.seal)?.[0];
        if (k && saved.xd) slXlSyncP(k).then(() => { SL.xlAt = 0; }, (er) => toast(`엑셀 대장에 적지 못했습니다: ${errShow(er.message)}`));
      } catch (er) { sub.disabled = false; toast(errShow(er.message)); }
    };
  });
}
// 파일로 확인: 받은 PDF의 SHA-256을 대장·요청 기록과 서버 기록에 대어 봄
async function slCheckFile(file) {
  const h = await slSha(file);
  const loc = [];
  for (const r of SL.d.reqs) {
    if (r.file.orig === h) loc.push(['원본', r]);
    if (r.signed?.sha === h) loc.push(['날인본', r]);
    if (r.signed?.send?.sha === h) loc.push(['송부용', r]);
    if (r.approved?.audit?.sha === h) loc.push(['감사 기록', r]);
    if (r.work?.sha === h && !r.signed) loc.push(['중간본', r]);
  }
  let srv = null; try { srv = typeof worksApi === 'function' && WORKS_API ? (await worksApi('seal-find', { hash: h })).rows : null; } catch { srv = null; }
  openSheet(`<h3>파일 확인</h3><div class="sl-kv"><span>파일</span><b>${esc(file.name)}</b><span>SHA-256</span><code class="sl-code">${h}</code></div>
    ${loc.length ? loc.map(([k, r]) => `<div class="sl-ok"><span class="chip green">${k}과 같음</span><button type="button" class="btn sm" data-slo="${esc(r.id)}">${esc(r.title)}</button>${r.signed && k === '날인본' ? `<span class="sl-sub">${esc(r.signed.no || '')} ${slWhen(r.signed.at)} ${esc(slName(r.signed.by))}</span>` : ''}</div>`).join('')
      : '<div class="sl-ok"><span class="chip red">일치하는 기록 없음</span></div>'}
    <h4 class="sl-h4">서버 기록</h4>${srv == null ? '<div class="empty">서버에 묻지 못함</div>' : srv.length ? `<ul class="sl-srv">${srv.map((x) => `<li><span>${esc({ submit: '기안', approve: '승인', reject: '반려', sign: '날인', cancel: '취소', ext: '송부용' }[x.step] || x.step)}</span><span>${esc(slName(x.owner))}</span><span class="sl-n">${slWhen(x.at)}</span><span class="sl-n">${esc(x.req)}</span></li>`).join('')}</ul>` : '<div class="empty">서버 기록 없음</div>'}`,
  (el, close) => el.addEventListener('click', (e) => { const b = e.target.closest('[data-slo]'); if (b) { close(); slGo(b.dataset.slo); } }));
}

/* 2-1. 기록(12/21 사용자 「맨 아래에다가 기록 붙여서 그 엑셀파일 볼 수 있게」): 공용 폴더 인감계 엑셀의 대장 세 시트를 보여 줌.
   전자서명대장 시트는 웍스가 채움: 최종 승인 때, 기록을 열 때 날인 대장(book, 전자)에 있고 시트에 없는 번호만 아래에 덧붙임. 이미 있는 줄은 안 고침.
   사용인감대장, 법인인감대장(12/22 사용자 「날인 대장은 excel로도 연동」): 실물 날인을 기록하면 문서마다 한 줄. 비고 맨 앞 '웍스 YYYY-NNN'이 웍스 줄 표시.
     엑셀에 손으로 적은 줄은 안 고침. 다만 비고가 '날인 예정'으로 시작하고 문서명이 같은 줄은 새 줄 대신 그 줄을 채움
   workbook API는 한글 경로 주소로 부르면 403이라 파일 id를 먼저 찾아 씀 */
const SL_XL = '00. 회사 공통자료/02. 인감 관리/인감계_유니버스인베스트먼트.xlsx';
const SL_XS = [['e', '전자서명', '전자서명대장'], ['u', '사용인감', '사용인감대장'], ['c', '법인인감', '법인인감대장']];
const SL_XH = ['번호', '날인일자', '문서명', '용도', '제출처', '날인', '신청자', '승인자', '날인본 위치', 'SHA-256']; // 전자서명대장 A～J열
const slXlUrl = (it, sheet) => `/drives/${CFG.teamDrive}/items/${it.id}/workbook/worksheets('${encodeURIComponent(sheet)}')`;
const slXlDay = (d) => { const t = new Date(`${d}T00:00:00`); return d && !isNaN(t) ? `${d.slice(2).replace(/-/g, '.')}(${'일월화수목금토'[t.getDay()]})` : d || ''; }; // 엑셀 대장과 같은 '26.12.03(목)'
async function slXlRead(it, sheet) {
  const r = await G.get(`${slXlUrl(it, sheet)}/usedRange(valuesOnly=true)?$select=address,text`);
  const tx = r.text || [], h = tx.findIndex((x) => x.includes('번호') && x.includes('날인일자'));
  if (h < 0) throw new Error(`${sheet} 시트에서 표를 찾지 못했습니다`);
  const c = tx[h].indexOf('번호'), top = Number((r.address.split('!').pop().match(/\d+/) || [1])[0]);
  const used = (x) => x.some((v, i) => i !== c && String(v).trim()); // 번호만 미리 적어 둔 빈 줄은 뺌
  let last = h; tx.forEach((x, i) => { if (i > h && x.some((v) => String(v).trim())) last = i; });
  const ix = tx.map((x, i) => i).filter((i) => i > h), left = r.address.split('!').pop().match(/[A-Z]+/)[0]; // 실물 대장은 B열부터라 시작 열도 돌려줌
  return { head: tx[h].slice(c), rows: ix.filter((i) => used(tx[i])).map((i) => tx[i].slice(c)), next: top + last + 1,
    at: ix.filter((i) => used(tx[i])).map((i) => top + i), free: ix.filter((i) => i <= last && !used(tx[i])).map((i) => top + i), c0: left.charCodeAt(0) - 65 + c, nMax: Math.max(0, ...ix.map((i) => Number(tx[i][c]) || 0)) };
}
const slXlSafe = (v) => { const t = String(v ?? '').trim(); return /^[=+\-@']/.test(t) ? `'${t}` : t; };
function slXlRow(b) {
  const r = b.req ? slFind(b.req) : null;
  return [b.no, slXlDay(b.date), b.title, r?.purpose, b.party, b.seal, b.reqBy ? slName(b.reqBy) : '', b.appBy ? slName(b.appBy) : '', r?.signed?.path || r?.approved?.audit?.path || '', b.sha].map(slXlSafe);
}
async function slXlSes(it, f) { // 한 세션으로 묶어야 빠름
  const ses = `/drives/${CFG.teamDrive}/items/${it.id}/workbook`, id = (await G.post(`${ses}/createSession`, { persistChanges: true })).id, H = { headers: { 'workbook-session-id': id } };
  try { await f(H); } finally { await G.post(`${ses}/closeSession`, {}, { ...H, type: 'none' }).catch(() => {}); }
}
async function slXlFmt(rg, n, H) {
  try { // 서식은 못 넣어도 기록은 남음
    await G.patch(`${rg}/format`, { horizontalAlignment: 'Left', verticalAlignment: 'Center', wrapText: true }, H);
    await G.patch(`${rg}/format/font`, { name: '맑은 고딕', size: 10, bold: false }, H);
    for (const k of ['EdgeTop', 'EdgeBottom', 'EdgeLeft', 'EdgeRight', 'InsideVertical', ...(n > 1 ? ['InsideHorizontal'] : [])]) await G.patch(`${rg}/format/borders('${k}')`, { style: 'Continuous', weight: 'Thin', color: '#999999' }, H);
    await G.post(`${rg}/format/autofitRows`, {}, { ...H, type: 'none' });
  } catch { /* 서식만 빠짐 */ }
}
async function slXlFill(it) { // 전자서명대장에 빠진 번호를 덧붙이고 시트를 돌려줌
  const sheet = SL_XS[0][2], x = await slXlRead(it, sheet), have = new Set(x.rows.map((r) => String(r[0]).trim()));
  const add = SL.d.book.filter((b) => b.kind === 'e' && !have.has(b.no)).sort((a, b) => a.no.localeCompare(b.no)).map(slXlRow);
  if (!add.length) return x;
  if (SL_XH.some((h, i) => x.head[i] !== h)) throw new Error(`${sheet} 시트의 머리글이 바뀌어 새 기록을 적지 못했습니다`);
  const rg = `${slXlUrl(it, sheet)}/range(address='A${x.next}:J${x.next + add.length - 1}')`;
  await slXlSes(it, async (H) => {
    await G.patch(rg, { numberFormat: add.map((r) => r.map(() => '@')) }, H); // 번호와 날짜가 숫자로 바뀌지 않게 글자 칸으로 먼저
    await G.patch(rg, { values: add }, H);
    await slXlFmt(rg, add.length, H);
  });
  return { ...x, rows: [...x.rows, ...add.map((r) => r.map((v) => v.replace(/^'/, '')))], next: x.next + add.length };
}
// 실물 대장: 웍스에 기록한 실물 날인 중 시트에 없는 줄을 적고, 웍스에서 고친 줄(xd)은 날짜, 부수, 메모만 맞춤
const slXlTag = (b, i) => `웍스 ${b.no}${b.docs?.length > 1 ? `-${i + 1}` : ''}`;
const slXlKey = (memo) => (String(memo || '').match(/^웍스 (\d{4}-\d{3,}(?:-\d+)?)/) || [])[0] || '';
const slXlNorm = (t) => String(t || '').replace(/\s+/g, '');
const slXlPlan = (memo) => /^날인 예정/.test(String(memo || '').trim());
async function slXlPhys(it, k) {
  const [, seal, sheet] = SL_XS.find(([x]) => x === k), x = await slXlRead(it, sheet);
  const mine = SL.d.book.filter((b) => b.kind === 'p' && b.date && b.seal === seal).sort((a, b) => a.no.localeCompare(b.no));
  const H = ['번호', '날인일자', '문서명', '용도', '제출처', '날인 부수', slCertL(seal), '신청자', '승인자', '비고'], col = Object.fromEntries(H.map((h) => [h, x.head.indexOf(h)]));
  const memoAt = (r) => String(r[col['비고']] || ''), keys = x.rows.map((r) => slXlKey(memoAt(r))), taken = new Set(), free = [...x.free], jobs = [];
  let next = x.next, num = x.nMax;
  for (const b of mine) (b.docs?.length ? b.docs : [{ t: b.title, n: 1, c: 0 }]).forEach((d, i) => {
    const tag = slXlTag(b, i), had = keys.indexOf(tag), cnt = { '날인일자': slXlDay(b.date), '날인 부수': d.n, [slCertL(seal)]: d.c };
    if (had >= 0) { const o = memoAt(x.rows[had]); if (b.xd) jobs.push([x.at[had], { ...cnt, ...(b.memo && !o.includes(b.memo) ? { '비고': `${o}. ${b.memo}` } : {}) }]); return; }
    const pl = x.rows.findIndex((r, j) => !taken.has(j) && slXlPlan(memoAt(r)) && slXlNorm(r[col['문서명']]) === slXlNorm(d.t));
    if (pl >= 0) { taken.add(pl); jobs.push([x.at[pl], { ...cnt, '승인자': slName(b.appBy), '비고': [tag, memoAt(x.rows[pl]).replace(/^\s*날인 예정[.,]?\s*/, ''), b.memo].filter(Boolean).join('. ') }]); return; }
    const v = { ...cnt, '문서명': d.t, '용도': b.purpose || (b.req && slFind(b.req)?.purpose) || '', '제출처': b.party, '신청자': slName(b.reqBy), '승인자': slName(b.appBy), '비고': [tag, b.memo].filter(Boolean).join('. ') };
    if (free.length) jobs.push([free.shift(), v]); else jobs.push([next++, { '번호': ++num, ...v }, true]);
  });
  const done = mine.filter((b) => b.xd).map((b) => b.no);
  if (jobs.length) {
    if (H.some((h) => col[h] < 0)) throw new Error(`${sheet} 시트의 머리글이 바뀌어 새 기록을 적지 못했습니다`);
    const L = (i) => String.fromCharCode(65 + x.c0 + i), w = x.head.length;
    await slXlSes(it, async (S1) => {
      for (const [row, v, add] of jobs) {
        const rg = `${slXlUrl(it, sheet)}/range(address='${L(0)}${row}:${L(w - 1)}${row}')`;
        const vals = x.head.map((h) => (v[h] === undefined ? null : typeof v[h] === 'number' ? v[h] : slXlSafe(v[h]))); // null 칸은 그대로 둠
        await G.patch(rg, { values: [vals] }, S1);
        if (add) await slXlFmt(rg, 1, S1); // 미리 만든 번호 줄을 다 쓴 뒤에만
      }
    });
  }
  if (done.length) await slSave((d) => { d.book.forEach((b) => { if (done.includes(b.no)) delete b.xd; }); });
  return jobs.length ? slXlRead(it, sheet) : x;
}
// 웍스에서 지운 실물 기록: 엑셀 줄은 남기고 비고 앞에 '삭제' 표시
async function slXlGone(b) {
  const k = SL_XS.find(([, l]) => l === b.seal); if (!k || !b.date) return;
  await slXlQ(async () => {
    const it = await slXlItem(), x = await slXlRead(it, k[2]), m = x.head.indexOf('비고'), i = x.rows.findIndex((r) => slXlKey(r[m]) === slXlTag(b, 0));
    if (i >= 0) await G.patch(`${slXlUrl(it, k[2])}/range(address='${String.fromCharCode(65 + x.c0 + m)}${x.at[i]}')`, { values: [[`삭제(${x.rows[i][m]})`]] });
  });
  SL.xlAt = 0;
}
// 한 화면에서 동시에 두 번 적지 않게 앞 일이 끝난 뒤 이어서
let SL_XQ = Promise.resolve();
const slXlItem = () => G.get(`${slUrl(SL_XL)}?$select=id,webUrl`);
const slXlQ = (f) => (SL_XQ = SL_XQ.catch(() => {}).then(f));
const slXlSync = () => slXlQ(async () => slXlFill(await slXlItem()));
const slXlSyncP = (k) => slXlQ(async () => slXlPhys(await slXlItem(), k));
async function slXlDown() {
  const url = URL.createObjectURL(await G.get(`${slUrl(SL_XL)}/content`, { type: 'blob' })), a = document.createElement('a');
  a.href = url; a.download = SL_XL.split('/').pop(); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function slXlHTML() {
  const cur = SL_XS.find(([k]) => k === viewGet('seal.xs', 'e')) || SL_XS[0], x = SL.xl?.[cur[0]];
  const seg = SL_XS.map(([k, l]) => `<button type="button" data-slxs="${k}" class="${k === cur[0] ? 'on' : ''}">${l}${SL.xl?.[k]?.rows ? ` <span class="sl-n">${SL.xl[k].rows.length}</span>` : ''}</button>`).join('');
  let body = '<div class="card-body"><div class="empty">불러오는 중…</div></div>';
  if (x?.err) body = `<div class="card-body"><div class="empty">${esc(x.err)}</div></div>`;
  else if (x && !x.rows.length) body = '<div class="card-body"><div class="empty">기록 없음</div></div>';
  else if (x) {
    const cols = x.head.map((h, i) => [h, i]).filter(([h]) => h && !['날인본 위치', 'SHA-256'].includes(h));
    const cls = (h) => ({ 번호: cur[0] === 'e' ? 'sl-x-no' : 'sl-x-i', 날인일자: 'sl-x-day', 용도: 'sl-x-m', 제출처: 'sl-x-m', 날인: 'sl-x-no', 신청자: 'sl-x-s', 승인자: 'sl-x-s', 비고: 'sl-x-m' }[h] || (/부수$/.test(h) ? (h === '날인 부수' ? 'sl-x-c' : 'sl-x-c2') : ''));
    const row = (r) => { const no = cur[0] === 'e' ? r[0] : (slXlKey(r[x.head.indexOf('비고')]).match(/\d{4}-\d{3,}/) || [])[0], b = no ? SL.d.book.find((y) => y.no === no) : null, id = b?.req && slFind(b.req) ? b.req : '';
      return `<tr${id ? ` class="row" data-slo="${esc(id)}"` : ''}>${cols.map(([h, i]) => `<td data-h="${esc(h)}">${r[i] === '' ? '' : h === '문서명' ? (id ? `<a class="name sl-tl" href="#seal/${esc(id)}">${esc(r[i])}</a>` : `<div class="name">${esc(r[i])}</div>`) : `<span class="sl-n">${esc(r[i])}</span>`}</td>`).join('')}</tr>`; };
    body = `<div class="sl-xw"><table class="tbl sl-tbl m2 sl-book sl-xl"><thead><tr>${cols.map(([h]) => `<th class="${cls(h)}">${esc(h)}</th>`).join('')}</tr></thead><tbody>${[...x.rows].reverse().map(row).join('')}</tbody></table></div>`;
  }
  return `<section class="card"><div class="card-head sl-head"><div class="seg sl-flt" role="group" aria-label="대장">${seg}</div>
      <div class="act"><button type="button" class="btn sm" data-slxo>${ico('ext', 'sm')}엑셀 열기</button><button type="button" class="btn sm" data-slxd>${ico('file', 'sm')}엑셀 받기</button></div></div>${body}</section>`;
}
async function slXlLoad() {
  if (SL.xlBusy || (SL.xl && Date.now() - SL.xlAt < 20000)) return;
  SL.xlBusy = true;
  const out = {}, bad = (e) => ({ err: errShow(e.message) });
  try {
    await Promise.all(SL_XS.map(async ([k]) => { try { out[k] = await (k === 'e' ? slXlSync() : slXlSyncP(k)); } catch (e) { out[k] = bad(e); } }));
  } catch (e) { for (const [k] of SL_XS) out[k] = bad(e); }
  SL.xl = out; SL.xlAt = Object.values(out).some((x) => x.err) ? 0 : Date.now(); SL.xlBusy = false;
  const b = $('#sl-body'); if (b && slOn() && slSub() === 'rec') { b.innerHTML = slXlHTML(); slBind(b); }
}

/* 3. 내 도장: 각자 OneDrive SPACE WORKS/seal에 사용인감과 서명 이미지. 본인만 등록. 결재 요청(기안자)이나 서명 차례(공동 서명자) 때 사본이 요청 폴더에 붙음(12/09) */
function slMineHTML() {
  const box = (t, h) => `<section class="card sl-imgcard" data-img="${t}"><div class="card-head"><h2>${h}</h2><span class="sl-perm" data-perm="${t}"></span></div>
    <div class="card-body"><div class="sl-imgbox" data-imgbox="${t}"><div class="empty">불러오는 중…</div></div>
    <div class="sl-imgact"><label class="btn sm">${ico('upload', 'sm')}이미지 올리기<input type="file" accept="image/png,image/jpeg" data-imgup="${t}" hidden></label>${t === 'sign' ? `<button type="button" class="btn sm" data-imgdraw>${ico('pen', 'sm')}직접 그리기</button>` : ''}<button type="button" class="btn sm ghost" data-imgdel="${t}" hidden>지우기</button></div></div></section>`;
  return `<div class="sl-note">사용인감 이미지만 등록, 법인인감 이미지는 올리지 않음</div><div class="sl-imgs">${box('stamp', '사용인감')}${box('sign', '서명')}</div>`;
}
async function slMineLoad() {
  for (const t of ['stamp', 'sign']) {
    const box = $(`[data-imgbox="${t}"]`), perm = $(`[data-perm="${t}"]`), del = $(`[data-imgdel="${t}"]`);
    try {
      const meta = await G.get(`${slImgUrl(t)}?$select=id,lastModifiedDateTime,size`);
      const blob = await G.get(`${slImgUrl(t)}/content`, { type: 'blob' });
      if (!box?.isConnected) return;
      box.innerHTML = `<img src="${URL.createObjectURL(blob)}" alt="${SL_MK[t]} 이미지"><span class="sl-sub">${slWhen(meta.lastModifiedDateTime)} 등록</span>`;
      if (del) del.hidden = false;
      const ps = slCoSeal(t) ? null : await G.get(`${slImgUrl(t)}/permissions`).catch(() => null);
      const others = (ps?.value || []).filter((p) => !(p.roles || []).includes('owner') && p.link?.scope !== 'existingAccess'); // '이미 권한 있는 사람' 링크는 새로 여는 사람이 없어 공유로 안 셈
      if (perm) perm.innerHTML = ps == null ? '' : others.length ? `<span class="chip red" title="${esc(others.map((p) => p.grantedToV2?.user?.displayName || p.grantedTo?.user?.displayName || p.link?.scope || '').join(', '))}">공유됨 ${others.length}</span>` : '<span class="chip green">나만 보기</span>';
    } catch (e) {
      if (!box?.isConnected) return;
      box.innerHTML = `<div class="empty">${e.status === 404 ? '등록한 이미지 없음' : esc(errShow(e.message))}</div>`;
    }
  }
}
// 올린 그림을 PNG로: 흰 바탕을 비우고 둘레 빈칸을 잘라 긴 변 800px 안으로
async function slImgClean(src, clearWhite) {
  const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('이미지를 읽지 못했습니다')); i.src = src; });
  const k = Math.min(1, 1600 / Math.max(im.width, im.height));
  const cv = document.createElement('canvas'); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k);
  const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, cv.width, cv.height);
  const d = g.getImageData(0, 0, cv.width, cv.height), p = d.data;
  let x0 = cv.width, y0 = cv.height, x1 = -1, y1 = -1;
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) {
    const i = (y * cv.width + x) * 4;
    if (clearWhite) { const lum = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]; if (lum > 235) p[i + 3] = 0; else if (lum > 200) p[i + 3] = Math.min(p[i + 3], Math.round(((235 - lum) / 35) * 255)); }
    if (p[i + 3] > 16) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) throw new Error('이미지에 남는 부분이 없습니다');
  g.putImageData(d, 0, 0);
  const w = x1 - x0 + 1, h = y1 - y0 + 1, s = Math.min(1, 800 / Math.max(w, h));
  const out = document.createElement('canvas'); out.width = Math.round(w * s); out.height = Math.round(h * s);
  out.getContext('2d').drawImage(cv, x0, y0, w, h, 0, 0, out.width, out.height);
  return new Promise((res) => out.toBlob(res, 'image/png'));
}
function slImgSave(t, srcUrl, drawn) {
  openSheet(`<h3>${t === 'stamp' ? '사용인감' : '서명'} 이미지</h3>${t === 'stamp' ? '<div class="sl-note">사용인감 이미지만 등록, 법인인감 이미지는 올리지 않음</div>' : ''}
    <div class="sl-imgbox big" id="sl-prev"><div class="empty">만드는 중…</div></div>
    ${drawn ? '' : '<label class="sl-chk"><input type="checkbox" id="sl-white" checked>흰 바탕 지우기</label>'}
    <div class="sl-foot"><button type="button" class="btn" data-close>취소</button><button type="button" class="btn primary" data-save disabled>저장</button></div>`, (el, close) => {
    let blob = null;
    const make = async () => {
      try { blob = await slImgClean(srcUrl, drawn ? false : el.querySelector('#sl-white').checked); el.querySelector('#sl-prev').innerHTML = `<img src="${URL.createObjectURL(blob)}" alt="미리보기">`; el.querySelector('[data-save]').disabled = false; }
      catch (e) { el.querySelector('#sl-prev').innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
    };
    make();
    el.querySelector('#sl-white')?.addEventListener('change', make);
    el.querySelector('[data-close]').onclick = () => close();
    el.querySelector('[data-save]').onclick = async (e) => {
      e.target.disabled = true;
      try { await G.put(`${slImgUrl(t)}/content`, blob, { headers: { 'Content-Type': 'image/png' } }); SL.imgAt = 0; close(); toast('저장했습니다'); if (slOn()) slDraw(); }
      catch (er) { e.target.disabled = false; toast(errShow(er.message)); }
    };
  });
}
function slDrawPad() {
  openSheet(`<h3>서명 그리기</h3><canvas class="sl-pad" width="800" height="320" aria-label="서명 칸"></canvas>
    <div class="sl-foot"><button type="button" class="btn ghost" data-clear>지우기</button><button type="button" class="btn" data-close>취소</button><button type="button" class="btn primary" data-ok>다음</button></div>`, (el, close) => {
    const cv = el.querySelector('canvas'), g = cv.getContext('2d');
    g.lineWidth = 6; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#111827';
    let on = false, any = false;
    const pt = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * (cv.width / r.width), (e.clientY - r.top) * (cv.height / r.height)]; };
    cv.addEventListener('pointerdown', (e) => { on = true; any = true; cv.setPointerCapture(e.pointerId); g.beginPath(); g.moveTo(...pt(e)); });
    cv.addEventListener('pointermove', (e) => { if (!on) return; g.lineTo(...pt(e)); g.stroke(); });
    const end = () => { on = false; }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    el.querySelector('[data-clear]').onclick = () => { g.clearRect(0, 0, cv.width, cv.height); any = false; };
    el.querySelector('[data-close]').onclick = () => close();
    el.querySelector('[data-ok]').onclick = () => { if (!any) return toast('서명을 그려 주세요'); const u = cv.toDataURL('image/png'); close(); setTimeout(() => slImgSave('sign', u, true), 150); };
  });
}

// ---------- 작성하기(#seal/new, 하이웍스 작성 화면처럼 한 장) ----------
// 기본 설정 표, 결재선 표(결재 행: 기안, 검토, 최종 날인 / 공동 서명이면 서명 행), 상세 입력, 별첨(PDF 끌어 놓기), 날인 자리, 메일 알림
function slPick(anchor, opts, onPick) { // 결재선 칸에서 사람 고르기(작은 목록)
  document.querySelector('.sl-pop')?.remove();
  if (!opts.length) return toast('고를 수 있는 분이 없습니다');
  const r = anchor.getBoundingClientRect(), p = document.createElement('div');
  p.className = 'sl-pop'; p.setAttribute('role', 'menu');
  p.innerHTML = opts.map((m) => `<button type="button" role="menuitem" data-m="${esc(m)}">${esc(slName(m))}</button>`).join('');
  Object.assign(p.style, { left: `${Math.max(8, Math.min(r.left, innerWidth - 168))}px`, top: `${r.bottom + 4}px` });
  document.body.appendChild(p);
  const off = (e) => { if (e && p.contains(e.target)) return; p.remove(); document.removeEventListener('pointerdown', off, true); document.querySelector('.scroll')?.removeEventListener('scroll', off2); };
  const off2 = () => off();
  setTimeout(() => { document.addEventListener('pointerdown', off, true); document.querySelector('.scroll')?.addEventListener('scroll', off2, { once: true }); }, 0);
  p.addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (!b) return; off(); onPick(b.dataset.m); });
  p.querySelector('button')?.focus();
}
// 12/20 법인카드 목록(날인.json cards). 별칭, 카드사, 끝 4자리만(카드 번호 전체는 받지 않음). 세 분 누구나 고침
function slCardEdit(after) {
  const rows = slCards().map((x) => ({ ...x }));
  if (!rows.length) rows.push({ id: uid(), nm: '', co: '신한', l4: '' });
  openSheet(`<h3>법인카드</h3><datalist id="sl-cos">${SL_CARD_COS.map((c) => `<option value="${c}">`).join('')}</datalist><div class="sl-cards" data-rows></div>
    <div class="sl-itot"><button type="button" class="btn sm" data-cadd>${ico('plus', 'sm')}카드 추가</button></div>
    <div class="sl-foot"><button type="button" class="btn" data-close>취소</button><button type="button" class="btn primary" data-save>저장</button></div>`, (el, close) => {
    const box = el.querySelector('[data-rows]');
    const draw = () => { box.innerHTML = `<div class="sl-cr sl-ih" aria-hidden="true"><span>별칭</span><span>카드사</span><span>끝 4자리</span><span></span></div>${rows.map((x, i) => `<div class="sl-cr" data-ci="${i}"><input class="input" data-k="nm" maxlength="20" placeholder="별칭" value="${esc(x.nm || '')}" aria-label="별칭"><input class="input" data-k="co" list="sl-cos" maxlength="12" placeholder="카드사" value="${esc(x.co || '')}" aria-label="카드사"><input class="input sl-n" data-k="l4" inputmode="numeric" maxlength="4" placeholder="끝 4자리" value="${esc(x.l4 || '')}" aria-label="끝 4자리"><button type="button" class="sl-x" data-cdel="${i}" aria-label="카드 빼기"${rows.length < 2 ? ' hidden' : ''}>×</button></div>`).join('')}`; };
    draw();
    el.addEventListener('input', (e) => { const r = e.target.closest('[data-ci]'); if (r && e.target.dataset.k) rows[+r.dataset.ci][e.target.dataset.k] = e.target.dataset.k === 'l4' ? (e.target.value = e.target.value.replace(/\D/g, '')) : e.target.value; });
    el.addEventListener('click', async (e) => {
      if (e.target.closest('[data-cadd]')) { rows.push({ id: uid(), nm: '', co: '신한', l4: '' }); draw(); box.querySelector(`[data-ci="${rows.length - 1}"] [data-k="nm"]`)?.focus(); return; }
      const d = e.target.closest('[data-cdel]'); if (d) { rows.splice(+d.dataset.cdel, 1); draw(); return; }
      if (e.target.closest('[data-close]')) { close(); return; }
      const sv = e.target.closest('[data-save]'); if (!sv) return;
      const out = rows.map((x) => ({ id: x.id || uid(), nm: String(x.nm || '').trim(), co: String(x.co || '').trim(), l4: String(x.l4 || '').replace(/\D/g, '') })).filter((x) => x.nm || x.co || x.l4);
      const bad = out.findIndex((x) => !x.nm || (x.l4 && x.l4.length !== 4));
      if (!out.length) return toast('카드를 하나 이상 넣어 주세요');
      if (bad >= 0) { box.querySelector(`[data-ci="${rows.indexOf(rows.filter((x) => String(x.nm || '').trim() || String(x.co || '').trim() || x.l4)[bad])}"] [data-k="${out[bad].nm ? 'l4' : 'nm'}"]`)?.focus(); return toast(out[bad].nm ? '끝 4자리는 숫자 네 자리로 넣어 주세요' : '별칭을 적어 주세요'); }
      sv.disabled = true;
      try { await slSave((x) => { x.cards = out; }); close(); toast('저장했습니다'); after?.(); } catch (er) { sv.disabled = false; toast(errShow(er.message)); }
    });
  }, 'sl-cardsheet');
}
function slWrite(host) {
  const pre = SL.pre || null; SL.pre = null;
  const me = slMe();
  const F = { kind: 'internal', party: '', purpose: '', memo: '', title: '', parent: false, mode: 'seq', noseal: false, reviewer: '', cos: [], cc: [], mail: true, box: '', ...(pre || {}) };
  F.card = { card: slCards()[0]?.id || '', date: today(), vendor: '', acct: SL_ACCTS[0], use: '', tax: 'tax', how: 'buy', ...(pre?.card || {}) };
  F.card.items = (pre?.card?.items?.length && pre.card.how !== 'pp' ? pre.card.items : [{ n: '', q: 1, p: '' }]).map((x) => ({ ...x }));
  F.card.pp = { p: '', n: '', ...(pre?.card?.pp || {}) };
  F.ph = { seal: pre?.phys?.seal || '법인인감', docs: (pre?.phys?.docs?.length ? pre.phys.docs : [{ t: '', n: 1, c: 0 }]).map((x) => ({ ...x })) }; F.phys = !!pre?.phys; // 12/22 실물 날인
  F.card.att = (pre?.card?.att?.length ? pre.card.att : [{ g: '유니버스인베스트먼트', w: '' }]).map((x) => ({ ...x }));
  const isCard = () => slIsCard(F.kind), autoTitle = () => (F.card.use.trim() ? `${F.card.use.trim()} 지출의 건` : '');
  let titleTouched = !!F.title && F.title !== autoTitle(), wasCard = isCard();
  if (!pre && !isMe(SL_REVIEWER) && mailId(SL_REVIEWER) !== mailId(SL_SIGNER)) F.reviewer = SL_REVIEWER; // 12/09 사용자 「결재 -> 나 -> 유선열 -> 배청준」, 지울 수 있음
  if (!pre) F.cc = [...(SL_CC0[mailId(me)] || [])]; // 12/20 유선열 대표 기안: 승인 배청준 대표만, 탁지원 참조
  let bytes = pre?.bytes || null, fileMeta = pre?.file ? { ...pre.file } : null, viewer = null, atts = [];
  // 임시저장(12/09): tmpId가 있으면 그 번호로 다시 저장하고 결재 요청도 같은 번호. kept = 이미 올라가 있는 첨부(임시저장분이나 기안복사한 앞 요청 것)
  let tmpId = pre?.tmp || '', tmpAt = pre?.tmpAt || '', savedSha = pre?.tmp ? pre.file?.orig || '' : '', kept = [...(pre?.atts || [])], dirty = false;
  const marks = (pre?.marks || []).map((m) => ({ ...m, id: uid() }));
  const links = `<div class="sl-links"><button type="button" class="sl-lk" data-submit>결재 요청</button><button type="button" class="sl-lk" data-tmp>임시저장</button><button type="button" class="sl-lk sl-del" data-tdel ${tmpId ? '' : 'hidden'}>삭제</button><button type="button" class="sl-lk" data-cancelw>취소</button></div>`;
  host.innerHTML = `<form class="sl-doc sl-wr" id="sl-nf" autocomplete="off" novalidate>${links}
    <h3 class="sl-sec">기본 설정</h3>
    <table class="sl-ft"><tbody>
      <tr><th>문서 종류</th><td><select class="select" name="kind">${SL_KINDS.map((k) => `<option value="${k.k}" ${k.k === F.kind ? 'selected' : ''}>${esc(k.n)}${k.block ? ' (웍스 날인 대상 아님)' : ''}</option>`).join('')}</select></td><th>문서 번호</th><td><span class="sl-n" data-docno>${esc(tmpId)}</span></td></tr>
      <tr><th>기안 부서</th><td>${esc(SL_DEPT)}</td><th>기안자</th><td>${esc(slName(me))}</td></tr>
      <tr data-nc><th>상대방</th><td><input class="input" name="party" maxlength="80" value="${esc(F.party)}"></td><th>용도</th><td><input class="input" name="purpose" maxlength="80" value="${esc(F.purpose)}"></td></tr>
      <tr><th data-nc>모회사 거래</th><td data-nc><label class="sl-chk sl-chk-in"><input type="checkbox" name="parent" ${F.parent ? 'checked' : ''}>모회사와의 거래</label></td><th>결재 방식</th><td data-mtd><div class="seg sl-mode" role="group" aria-label="결재 방식"><button type="button" data-mode="seq">순차 결재</button><button type="button" data-mode="apv">승인만</button><button type="button" data-mode="phys">실물 날인</button><button type="button" data-mode="joint">공동 서명</button></div></td></tr>
      <tr><th>문서함</th><td colspan="3"><div class="sl-boxin"><input class="input" name="box" maxlength="400" value="${esc(F.box || '')}" placeholder="${esc(`${SL_DIR}/${pre?.tmp || '문서 번호'}`)}" aria-label="문서함 경로"><button type="button" class="btn sm" data-boxpick>${ico('folder', 'sm')}폴더 고르기</button></div></td></tr>
    </tbody></table>
    <div class="sl-knote" data-knote></div>
    <h3 class="sl-sec">결재선</h3>
    <table class="sl-ft sl-lt"><tbody data-line></tbody></table>
    <h3 class="sl-sec">상세 입력</h3>
    <table class="sl-ft sl-cf" data-cf hidden><tbody>
      <tr><th>카드</th><td><div class="sl-ccin"><select class="select" name="cc" aria-label="카드"></select><button type="button" class="btn sm" data-cards>카드 관리</button></div></td><th>사용일</th><td><input class="input sl-n" type="date" name="cdate" value="${esc(F.card.date || '')}"></td></tr>
      <tr><th>사용처</th><td><input class="input" name="cvendor" maxlength="60" value="${esc(F.card.vendor || '')}"></td><th>계정과목</th><td><select class="select" name="cacct">${[...new Set([...SL_ACCTS, F.card.acct].filter(Boolean))].map((a) => `<option ${F.card.acct === a ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select></td></tr>
      <tr><th>사용 목적</th><td colspan="3"><input class="input" name="cuse" maxlength="80" value="${esc(F.card.use || '')}"></td></tr>
    </tbody></table>
    <table class="sl-ft sl-ft2"><tbody>
      <tr><th>제목</th><td><input class="input" name="title" maxlength="120" required value="${esc(F.title)}"></td></tr>
      <tr><th>메모</th><td><textarea class="area sl-memo" name="memo" rows="3" maxlength="300">${esc(F.memo)}</textarea></td></tr>
    </tbody></table>
    <div data-cardsec hidden><div class="sl-howh"><h3 class="sl-sec">지출 내역</h3><div class="seg sl-how" role="group" aria-label="지출 방식"><button type="button" data-how="buy">구매 내역</button><button type="button" data-how="pp">단가 × 인원</button></div></div>
      <div data-howb="buy"><div class="sl-items" data-items></div>
      <div class="sl-itot"><button type="button" class="btn sm" data-iadd>${ico('plus', 'sm')}줄 추가</button><div class="seg sl-tax" role="group" aria-label="과세 구분"><button type="button" data-tax="tax">과세</button><button type="button" data-tax="free">면세</button></div><span class="sl-isum sl-n" data-isum></span></div></div>
      <div data-howb="pp" hidden><div class="sl-pp"><label class="sl-ppf"><span>단가</span><input class="input sl-n" name="ppp" inputmode="numeric" maxlength="13" value="${F.card.pp.p === '' ? '' : esc(slWon(slNum(F.card.pp.p)))}"></label><span class="sl-ppx" aria-hidden="true">×</span><label class="sl-ppf"><span>인원</span><input class="input sl-n" name="ppn" inputmode="numeric" maxlength="4" value="${esc(String(F.card.pp.n ?? ''))}"></label><span class="sl-ppr"><span class="sl-ppx" aria-hidden="true">=</span><span class="sl-isum sl-n" data-ppsum></span></span></div>
        <div class="sl-atth"><span class="sl-atl">참석자</span><div class="sl-achips" data-achips></div></div><div class="sl-atts" data-atts></div>
        <div class="sl-itot"><button type="button" class="btn sm" data-aadd>${ico('plus', 'sm')}소속 추가</button></div></div></div>
    <div data-physsec hidden><h3 class="sl-sec">실물 날인</h3><div class="sl-phh"><label class="sl-phs"><span>사용 도장</span><select class="select" name="pseal">${['법인인감', '사용인감'].map((x) => `<option ${F.ph.seal === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label><button type="button" class="btn sm" data-xplan>${ico('file', 'sm')}엑셀 날인 예정 불러오기</button></div>
      <div class="sl-pds" data-pds></div><div class="sl-itot"><button type="button" class="btn sm" data-padd>${ico('plus', 'sm')}문서 추가</button></div></div>
    <h3 class="sl-sec" data-atth>별첨</h3>
    <div class="sl-drop" data-drop><input type="file" accept="application/pdf,.pdf" data-pdf hidden id="sl-pdf"><input type="file" data-att multiple hidden id="sl-att">
      <div class="sl-drop-t" data-dropc hidden><b>영수증, 카드 전표를 여기로 끌어다 놓기</b></div>
      <div class="sl-drop-t" data-dropt><b data-fname>${fileMeta ? esc(fileMeta.name) : 'PDF를 여기로 끌어다 놓기'}</b><label class="sl-lk" for="sl-pdf">${fileMeta ? 'PDF 바꾸기' : '파일 선택'}</label></div>
      <div class="sl-drop-a"><span class="sl-sub0" data-attn>${kept.length ? esc(kept.map((a) => a.name).join(', ')) : ''}</span><label class="sl-lk" for="sl-att">첨부 추가</label><span class="sl-sub0" data-attf hidden>모회사와의 거래는 이사회 승인 기록 첨부</span></div></div>
    <section class="sl-place" data-place hidden><h3 class="sl-sec" data-placeh>날인 자리</h3><div class="sl-vbar" data-vbar></div><div class="sl-vhost" data-vhost></div></section>
    <label class="sl-chk sl-mailchk"><input type="checkbox" name="mail" ${F.mail ? 'checked' : ''}>결재자에게 메일 알림</label>
    <div class="sl-foot"><button type="button" class="btn ghost sl-del" data-tdel ${tmpId ? '' : 'hidden'}>삭제</button><button type="button" class="btn" data-cancelw>취소</button><button type="button" class="btn" data-tmp>임시저장</button><button type="submit" class="btn primary" data-submit>결재 요청</button></div>
  </form>`;
  const $e = (s) => host.querySelector(s), form = $e('#sl-nf');
  const signers = () => (F.mode === 'joint' ? [...F.cos.filter((m) => mailId(m) !== mailId(SL_SIGNER)), SL_SIGNER] : [SL_SIGNER]);
  const nmWho = () => (F.mode === 'joint' ? [] : [me, F.reviewer, SL_SIGNER].filter((w, i, a) => w && a.findIndex((x) => mailId(x) === mailId(w)) === i)); // 이름 서명을 놓을 수 있는 사람(결재선)
  const revOpts = () => SL_USERS().filter((m) => !isMe(m) && mailId(m) !== mailId(SL_SIGNER));
  const coOpts = () => SL_USERS().filter((m) => mailId(m) !== mailId(SL_SIGNER) && !F.cos.includes(m));
  const ccNow = () => F.cc.filter((m) => !isMe(m) && mailId(m) !== mailId(SL_SIGNER) && mailId(m) !== mailId(F.reviewer) && !F.cos.some((c) => mailId(c) === mailId(m)));
  const ccOpts = () => SL_USERS().filter((m) => !isMe(m) && mailId(m) !== mailId(SL_SIGNER) && mailId(m) !== mailId(F.reviewer) && !F.cos.some((c) => mailId(c) === mailId(m)) && !F.cc.some((c) => mailId(c) === mailId(m)));
  const cell = (role, who, o = {}) => [`<th scope="col">${role}</th>`,
    `<td class="${o.slot ? 'sl-slot' : ''}">${o.slot ? `<button type="button" class="sl-add" data-pick="${o.slot}" aria-label="${role} 고르기">${ico('plus', 'sm')}</button>` : ''}</td>`,
    `<td>${who ? `${esc(slName(who))}${o.x ? `<button type="button" class="sl-x" data-unpick="${o.x}" data-m="${esc(who)}" aria-label="${esc(slName(who))} 빼기">×</button>` : ''}` : ''}</td>`];
  const grid = slApvGrid;
  const drawLine = () => {
    const kind = slKind(F.kind);
    if (kind.joint) F.mode = 'joint';
    if (isCard()) { F.mode = 'seq'; F.noseal = true; F.phys = false; } // 지출결의서는 승인만(12/16)
    if (kind.phys) { F.mode = 'seq'; F.phys = true; } // 등기, GP 등록, 은행과 관공서 서류는 실물 날인만(12/22)
    if (F.mode === 'joint') F.phys = false;
    if (F.phys) F.noseal = true;
    if (F.mode === 'joint') F.noseal = false; // 승인만은 순차 결재에서만(12/15)
    const cur = F.mode === 'joint' ? 'joint' : F.phys ? 'phys' : F.noseal ? 'apv' : 'seq';
    $e('[data-physsec]').hidden = !F.phys;
    host.querySelectorAll('[data-mode]').forEach((b) => { b.classList.toggle('on', b.dataset.mode === cur); b.disabled = (!!kind.joint && b.dataset.mode !== 'joint') || (isCard() && b.dataset.mode !== 'apv') || (!!kind.phys && b.dataset.mode !== 'phys'); });
    const row1 = [cell('기안', me), F.reviewer ? cell('승인', F.reviewer, { x: 'rev' }) : cell('승인', '', { slot: 'rev' }), cell('최종 승인', SL_SIGNER)];
    const cos = F.cos.filter((m) => mailId(m) !== mailId(SL_SIGNER));
    const row2 = [...cos.map((m) => cell('서명', m, { x: 'co' })), ...(coOpts().length ? [cell('서명', '', { slot: 'co' })] : [])];
    $e('[data-line]').innerHTML = `<tr><th class="sl-lh2">결재<button type="button" class="sl-add" data-pick="rev" aria-label="승인자 고르기">${ico('plus', 'sm')}</button></th><td>${grid(row1)}</td></tr>
      ${F.mode === 'joint' ? `<tr><th class="sl-lh2">서명<button type="button" class="sl-add" data-pick="co" aria-label="서명자 고르기">${ico('plus', 'sm')}</button></th><td>${grid(row2)}</td></tr>` : ''}
      <tr><th class="sl-lh2">참조${ccOpts().length ? `<button type="button" class="sl-add" data-pick="cc" aria-label="참조 고르기">${ico('plus', 'sm')}</button>` : ''}</th><td><div class="sl-ccs">${ccNow().map((m) => `<span class="sl-cc">${esc(slName(m))}<button type="button" class="sl-x" data-unpick="cc" data-m="${esc(m)}" aria-label="${esc(slName(m))} 빼기">×</button></span>`).join('')}</div></td></tr>`;
    const bar = $e('[data-vbar]');
    // 12/09: 최종 결재자 자리는 사용인감만(기안자가 붙임), 공동 서명자는 각자 도장, 서명
    $e('[data-placeh]').textContent = F.noseal ? '미리보기' : '날인 자리';
    if (F.noseal) marks.length = 0; // 승인만: 날인 자리 없음
    bar.innerHTML = bytes && !F.noseal ? `${signers().map((w) => (mailId(w) === mailId(SL_SIGNER) ? `<button type="button" class="btn sm" data-add="stamp" data-who="${esc(w)}">${ico('plus', 'sm')}사용인감 자리</button>`
      : `<span class="sl-vb-who">${esc(slName(w))}</span><button type="button" class="btn sm" data-add="stamp" data-who="${esc(w)}">${ico('plus', 'sm')}도장 자리</button><button type="button" class="btn sm" data-add="sign" data-who="${esc(w)}">${ico('plus', 'sm')}서명 자리</button>`)).join('<span class="sl-vb-sep"></span>')}${nmWho().length ? `<span class="sl-vb-sep"></span><span class="sl-vb-who">이름 서명</span>${nmWho().map((w) => `<button type="button" class="btn sm" data-add="name" data-who="${esc(w)}">${ico('plus', 'sm')}${esc(slName(w))}</button>`).join('')}` : ''}<span class="sl-vb-n" data-mkn></span>` : '';
    for (let i = marks.length - 1; i >= 0; i--) if (marks[i].t === 'name') { if (!nmWho().some((w) => mailId(w) === mailId(marks[i].who))) marks.splice(i, 1); } else if (!signers().some((w) => mailId(w) === mailId(marks[i].who)) || (mailId(marks[i].who) === mailId(SL_SIGNER) && marks[i].t !== 'stamp')) marks.splice(i, 1);
    viewer?.paint(); mkCount(); kindNote();
  };
  const mkCount = () => { const n = $e('[data-mkn]'); if (n) n.textContent = marks.length ? `자리 ${marks.length}곳` : ''; };
  const kindNote = () => {
    const k = slKind(F.kind);
    $e('[data-knote]').innerHTML = k.block ? `${k.note ? `<div class="sl-kn-block">${esc(k.note)}</div>` : ''}` : ''; // 12/09 사용자: 날인 안내 문구는 뺌, 막는 종류만 경고
    host.querySelectorAll('[data-submit], [data-tmp]').forEach((b) => { b.disabled = !!k.block; });
    $e('[data-attf]').hidden = !F.parent;
  };
  // 12/16 법인카드 지출결의서: PDF 대신 카드 칸과 구매 내역, 별첨은 증빙(영수증, 카드 전표)
  const cardMode = () => {
    const on = isCard();
    host.querySelectorAll('[data-nc]').forEach((el) => { el.hidden = on; });
    $e('[data-mtd]').colSpan = on ? 3 : 1;
    $e('[data-cf]').hidden = !on; $e('[data-cardsec]').hidden = !on;
    $e('[data-atth]').textContent = on ? '증빙' : '별첨';
    $e('[data-dropt]').hidden = on; $e('[data-dropc]').hidden = !on;
    if (on !== wasCard) { // 종류를 바꾸면 올린 PDF와 자리는 버림
      viewer?.destroy(); viewer = null; SL.view = null; bytes = null; fileMeta = null; marks.length = 0;
      $e('[data-place]').hidden = true; $e('[data-fname]').textContent = 'PDF를 여기로 끌어다 놓기'; $e('label[for=sl-pdf]').textContent = '파일 선택';
      if (!on) F.noseal = false;
    }
    if (on) { F.parent = false; form.elements.parent.checked = false; }
    wasCard = on;
  };
  const sumTxt = (s) => (F.card.tax === 'free' ? `합계 ${slWon(s.sum)}원` : `공급가액 ${slWon(s.sup)}원, 부가세 ${slWon(s.vat)}원, 합계 ${slWon(s.sum)}원`);
  const sumDraw = () => { $e('[data-isum]').textContent = sumTxt(slCardSum(F.card)); host.querySelectorAll('[data-tax]').forEach((b) => b.classList.toggle('on', b.dataset.tax === F.card.tax)); };
  const itemsDraw = () => {
    const one = F.card.items.length < 2;
    $e('[data-items]').innerHTML = `<div class="sl-ir sl-ih" aria-hidden="true"><span>품명</span><span>수량</span><span>단가</span><span>금액</span><span></span></div>${F.card.items.map((x, i) => `<div class="sl-ir" data-i="${i}">
      <input class="input" data-f="n" maxlength="60" placeholder="품명" value="${esc(x.n || '')}" aria-label="품명"><input class="input sl-n" data-f="q" inputmode="numeric" maxlength="6" placeholder="수량" value="${esc(String(x.q ?? ''))}" aria-label="수량">
      <input class="input sl-n" data-f="p" inputmode="numeric" maxlength="13" placeholder="단가" value="${x.p === '' || x.p == null ? '' : esc(slWon(slNum(x.p)))}" aria-label="단가"><span class="sl-iam sl-n" data-am>${slWon(slNum(x.q) * slNum(x.p))}</span>
      <button type="button" class="sl-x" data-idel="${i}" aria-label="줄 빼기"${one ? ' hidden' : ''}>×</button><input class="input" data-f="u" type="url" maxlength="500" placeholder="상품 링크" value="${esc(x.u || '')}" aria-label="상품 링크"></div>`).join('')}`;
    sumDraw();
  };
  // 12/20 카드 고르기: 목록(날인.json cards)에서 지운 카드로 쓴 임시저장이면 그 카드를 맨 앞에 그대로 둠
  const ccDraw = () => {
    const list = slCards(), gone = !list.some((x) => x.id === F.card.card) && F.card.ci ? [{ id: F.card.card, ...F.card.ci }] : [];
    if (!gone.length && !list.some((x) => x.id === F.card.card)) F.card.card = list[0]?.id || '';
    form.elements.cc.innerHTML = [...gone, ...list].map((x) => `<option value="${esc(x.id)}" ${x.id === F.card.card ? 'selected' : ''}>${esc(slCardOpt(x))}</option>`).join('') || '<option value="">없음</option>';
  };
  const ciOf = () => { const x = slCards().find((y) => y.id === F.card.card) || slCardOf(F.card); return { nm: x.nm || '', co: x.co || '', l4: x.l4 || '' }; };
  // 12/20 지출 방식: 구매 내역 | 단가 × 인원(참석자 수가 인원으로). 참석자 칩은 우리 회사 줄에 이름 직위를 넣고 뺌
  const ppl = () => SL_USERS().map((m) => `${slName(m)} ${SL_POS[mailId(m)] || ''}`.trim());
  const ourRow = () => Math.max(0, F.card.att.findIndex((a) => /유니버스/.test(a.g || '')));
  const ppDraw = () => { $e('[data-ppsum]').textContent = `${slWon(slCardSum(F.card).sum)}원`; };
  const chipDraw = () => { const ns = slNames(F.card.att[ourRow()]?.w); $e('[data-achips]').innerHTML = ppl().map((p) => `<button type="button" class="sl-achip${ns.includes(p) ? ' on' : ''}" data-achip="${esc(p)}" aria-pressed="${ns.includes(p)}">${esc(p)}</button>`).join(''); };
  const attDraw = () => {
    const one = F.card.att.length < 2;
    $e('[data-atts]').innerHTML = F.card.att.map((a, i) => `<div class="sl-ar" data-ai="${i}"><input class="input" data-af="g" maxlength="40" placeholder="소속" value="${esc(a.g || '')}" aria-label="소속"><input class="input" data-af="w" maxlength="300" placeholder="이름 직위" value="${esc(a.w || '')}" aria-label="참석자"><span class="sl-an sl-n" data-an>${slNames(a.w).length}명</span><button type="button" class="sl-x" data-adel="${i}" aria-label="소속 빼기"${one ? ' hidden' : ''}>×</button></div>`).join('');
    chipDraw();
  };
  const nSync = () => { const n = slAtt(F.card).reduce((a, x) => a + x.ns.length, 0); if (n) { F.card.pp.n = n; form.elements.ppn.value = n; } ppDraw(); chipDraw(); };
  const howDraw = () => {
    host.querySelectorAll('[data-how]').forEach((b) => b.classList.toggle('on', b.dataset.how === F.card.how));
    host.querySelectorAll('[data-howb]').forEach((el) => { el.hidden = el.dataset.howb !== F.card.how; });
    if (F.card.how === 'pp') { attDraw(); ppDraw(); }
  };
  const howEmpty = () => (F.card.how === 'pp' ? !slNum(F.card.pp.p) && !slAtt(F.card).length : !F.card.items.some((x) => String(x.n || '').trim() || slNum(x.p)));
  // 단가 × 인원은 items에도 한 줄(1인당 x 인원)로 넣음: 메일 알림 금액과 옛 화면이 그대로 맞음
  const cardOut = () => {
    const pp = F.card.how === 'pp', p = slNum(F.card.pp.p), n = slNum(F.card.pp.n);
    return { card: F.card.card, ci: ciOf(), date: F.card.date, vendor: F.card.vendor.trim(), acct: F.card.acct, use: F.card.use.trim(), tax: F.card.tax, how: F.card.how,
      ...(pp ? { pp: { p, n }, att: F.card.att.map((a) => ({ g: String(a.g || '').trim(), w: slNames(a.w).join(', ') })).filter((a) => a.w), items: [{ n: '1인당', q: n, p }] }
        : { items: F.card.items.filter((x) => String(x.n || '').trim() || slNum(x.p)).map((x) => ({ n: String(x.n || '').trim(), q: slNum(x.q), p: slNum(x.p), ...(slItUrl(x) ? { u: slItUrl(x) } : {}) })) }) };
  };
  // 12/22 실물 날인 대상: 문서마다 날인 부수와 인감증명서(사용인감계) 부수. 문서명은 한 줄이면 비워도 제목으로
  const pdDraw = () => {
    const one = F.ph.docs.length < 2, cl = slCertL(F.ph.seal);
    $e('[data-pds]').innerHTML = `<div class="sl-pd sl-pdx sl-pdh" aria-hidden="true"><span>문서명</span><span>날인 부수</span><span>${cl}</span><span></span></div>${F.ph.docs.map((x, i) => `<div class="sl-pd sl-pdx" data-pi="${i}">
      <input class="input" data-pf="t" maxlength="120" placeholder="${one ? '비우면 제목과 같음' : '문서명'}" value="${esc(x.t || '')}" aria-label="문서명"><input class="input sl-n" data-pf="n" inputmode="numeric" maxlength="3" value="${esc(String(x.n ?? ''))}" aria-label="날인 부수"><input class="input sl-n" data-pf="c" inputmode="numeric" maxlength="3" value="${esc(String(x.c ?? ''))}" aria-label="${cl}">
      <button type="button" class="sl-x" data-pdel="${i}" aria-label="줄 빼기"${one ? ' hidden' : ''}>×</button></div>`).join('')}`;
  };
  const physOut = () => {
    const t = form.elements.title.value.trim(), xs = F.ph.docs.map((x) => ({ t: String(x.t || '').trim(), n: Math.max(1, slNum(x.n)), c: Math.max(0, slNum(x.c)) }));
    const ys = xs.length < 2 ? xs.map((x) => ({ ...x, t: x.t || t })) : xs.filter((x) => x.t);
    return { seal: F.ph.seal, docs: ys.length ? ys : [{ t, n: 1, c: 0 }] };
  };
  const planLoad = async (btn) => {
    btn.disabled = true;
    try {
      const x = await slXlRead(await slXlItem(), SL_XS.find(([, l]) => l === F.ph.seal)[2]), at = (r, h) => r[x.head.indexOf(h)];
      const had = new Set(F.ph.docs.map((d) => slXlNorm(d.t))), xs = x.rows.filter((r) => slXlPlan(at(r, '비고')) && !had.has(slXlNorm(at(r, '문서명'))));
      if (!xs.length) return toast('엑셀에 더 불러올 날인 예정 줄이 없습니다');
      F.ph.docs = [...F.ph.docs.filter((d) => String(d.t || '').trim()), ...xs.map((r) => ({ t: at(r, '문서명'), n: parseInt(at(r, '날인 부수'), 10) || 1, c: parseInt(at(r, slCertL(F.ph.seal)), 10) || 0 }))];
      dirty = true; if (host.isConnected) pdDraw();
    } catch (er) { toast(errShow(er.message)); } finally { btn.disabled = false; }
  };
  const cardPdf = async (id, at) => new Uint8Array(await slCardPdf({ id, title: form.elements.title.value.trim(), by: me, at, line: [me, F.reviewer, SL_SIGNER].filter(Boolean).map(slName), card: cardOut(), memo: form.elements.memo.value.trim(), nAtt: kept.length + atts.length }));
  const partyV = () => (isCard() ? F.card.vendor.trim() : form.elements.party.value.trim());
  const purpV = () => (isCard() ? F.card.use.trim() : form.elements.purpose.value.trim());
  const CF = { cc: 'card', cdate: 'date', cvendor: 'vendor', cacct: 'acct', cuse: 'use' };
  form.addEventListener('input', (e) => {
    const t = e.target, ir = t.closest('[data-i]'), pr = t.closest('[data-pi]');
    if (pr && t.dataset.pf) { F.ph.docs[+pr.dataset.pi][t.dataset.pf] = t.value; return; }
    if (t.name === 'pseal') { F.ph.seal = t.value; pdDraw(); return; }
    if (ir && t.dataset.f) { const x = F.card.items[+ir.dataset.i]; x[t.dataset.f] = t.value; ir.querySelector('[data-am]').textContent = slWon(slNum(x.q) * slNum(x.p)); sumDraw(); return; }
    const ar = t.closest('[data-ai]');
    if (ar && t.dataset.af) { F.card.att[+ar.dataset.ai][t.dataset.af] = t.value; ar.querySelector('[data-an]').textContent = `${slNames(ar.querySelector('[data-af="w"]').value).length}명`; nSync(); return; }
    if (t.name === 'ppp' || t.name === 'ppn') { F.card.pp[t.name === 'ppp' ? 'p' : 'n'] = t.value; ppDraw(); return; }
    if (t.name === 'cacct' && howEmpty()) { const h = SL_PP_ACCTS.includes(t.value) ? 'pp' : 'buy'; if (h !== F.card.how) { F.card.how = h; howDraw(); } }
    if (CF[t.name]) { F.card[CF[t.name]] = t.value; if (t.name === 'cuse' && !titleTouched) form.elements.title.value = autoTitle(); return; }
    if (t.name === 'title') titleTouched = !!t.value.trim() && t.value !== autoTitle();
  });
  form.addEventListener('change', (e) => { const t = e.target; if ((t.dataset?.f === 'p' || t.name === 'ppp') && t.value.trim()) t.value = slWon(slNum(t.value)); });
  const lbl = (m) => (slIsSeal(m) ? '사용인감' : m.t === 'name' ? `${slName(m.who)} 서명` : F.mode === 'joint' ? `${slName(m.who)} ${SL_MK[m.t]}` : SL_MK[m.t]);
  // 자리 미리보기: 사용인감 자리와 내 자리에 내 이미지. 결재 요청 때 이 사용인감이 요청에 붙어 문서 모습이 됨
  const imgOf = (m) => (m.t === 'name' ? '' : slIsSeal(m) || isMe(m.who) ? SL.img?.[m.t] || '' : '');
  let modeSet = !!pre;
  // 12/20: 내 도장에 사용인감이 없으면(유선열 대표 등) 새 문서는 승인만으로 시작. 순차 결재는 골라서 쓸 수 있음
  slMyImgs().then((im) => { if (!host.isConnected) return; if (!modeSet && !im.stamp && F.mode === 'seq' && !F.noseal && !slKind(F.kind).joint) { F.noseal = true; drawLine(); } viewer?.paint(); }).catch(() => {});
  const loadPdf = async (auto) => {
    $e('[data-place]').hidden = false;
    $e('[data-vhost]').innerHTML = '<div class="empty">쪽 그리는 중…</div>';
    try {
      viewer?.destroy(); viewer = await slViewer($e('[data-vhost]'), bytes, { marks, edit: true, label: lbl, img: imgOf, onChange: () => { dirty = true; mkCount(); } }); SL.view = viewer;
      fileMeta.pages = viewer.doc.numPages; drawLine();
      if (auto && !slKind(F.kind).block && !F.noseal) viewer.autoSeal(SL_SIGNER).catch(() => {}); // 12/09: '(인)' 자리에 사용인감, 글자와 겹치면 살짝 옮김
    } catch (e) { $e('[data-vhost]').innerHTML = `<div class="empty">${esc(/password|encrypt/i.test(e.message || e.name) ? '암호가 걸린 PDF는 올릴 수 없습니다' : 'PDF를 열지 못했습니다')}</div>`; bytes = null; fileMeta = null; drawLine(); }
  };
  const takePdf = async (f) => {
    if (!f) return;
    if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') return toast('PDF만 올릴 수 있습니다');
    if (f.size > SL_MAX) return toast('30MB 넘는 PDF는 올릴 수 없습니다');
    bytes = new Uint8Array(await f.arrayBuffer()); fileMeta = { name: f.name, size: f.size };
    marks.length = 0;
    $e('[data-fname]').textContent = f.name; $e('label[for=sl-pdf]').textContent = 'PDF 바꾸기';
    if (!form.elements.title.value.trim()) form.elements.title.value = f.name.replace(/\.pdf$/i, '');
    loadPdf(true);
  };
  $e('[data-pdf]').addEventListener('change', (e) => { takePdf(e.target.files[0]); e.target.value = ''; });
  const drop = $e('[data-drop]');
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); const fs = [...(e.dataTransfer?.files || [])]; const pdf = isCard() ? null : fs.find((f) => /\.pdf$/i.test(f.name) || f.type === 'application/pdf'); if (pdf) takePdf(pdf); const rest = fs.filter((f) => f !== pdf && f.size <= SL_MAX); if (rest.length) { atts = [...atts, ...rest]; showAtts(); } });
  const showAtts = () => { $e('[data-attn]').textContent = [...kept.map((a) => a.name), ...atts.map((f) => f.name)].join(', '); };
  $e('[data-att]').addEventListener('change', (e) => { atts = [...atts, ...[...e.target.files].filter((f) => f.size <= SL_MAX)]; e.target.value = ''; showAtts(); });
  form.elements.kind.addEventListener('change', () => { const wasP = slKind(F.kind).phys; F.kind = form.elements.kind.value; if (wasP && !slKind(F.kind).phys) { F.phys = false; F.noseal = !SL.img?.stamp; } if (slKind(F.kind).joint) F.mode = 'joint'; cardMode(); drawLine(); });
  form.elements.parent.addEventListener('change', () => { F.parent = form.elements.parent.checked; kindNote(); });
  form.addEventListener('click', (e) => {
    if (e.target.closest('[data-padd]')) { F.ph.docs.push({ t: '', n: 1, c: 0 }); pdDraw(); dirty = true; $e(`[data-pi="${F.ph.docs.length - 1}"] [data-pf="t"]`)?.focus(); return; }
    const pdel = e.target.closest('[data-pdel]'); if (pdel) { F.ph.docs.splice(+pdel.dataset.pdel, 1); pdDraw(); dirty = true; return; }
    const xpl = e.target.closest('[data-xplan]'); if (xpl) { planLoad(xpl); return; }
    if (e.target.closest('[data-iadd]')) { F.card.items.push({ n: '', q: 1, p: '' }); itemsDraw(); dirty = true; $e(`[data-i="${F.card.items.length - 1}"] [data-f="n"]`)?.focus(); return; }
    const idel = e.target.closest('[data-idel]'); if (idel) { F.card.items.splice(+idel.dataset.idel, 1); itemsDraw(); dirty = true; return; }
    const tx = e.target.closest('[data-tax]'); if (tx) { F.card.tax = tx.dataset.tax; sumDraw(); dirty = true; return; }
    const hw = e.target.closest('[data-how]'); if (hw) { F.card.how = hw.dataset.how; howDraw(); dirty = true; return; }
    if (e.target.closest('[data-aadd]')) { F.card.att.push({ g: '', w: '' }); attDraw(); dirty = true; $e(`[data-ai="${F.card.att.length - 1}"] [data-af="g"]`)?.focus(); return; }
    const adel = e.target.closest('[data-adel]'); if (adel) { F.card.att.splice(+adel.dataset.adel, 1); attDraw(); nSync(); dirty = true; return; }
    const ach = e.target.closest('[data-achip]');
    if (ach) {
      const i = ourRow(), a = F.card.att[i] || (F.card.att[0] = { g: '유니버스인베스트먼트', w: '' }), ns = slNames(a.w), p = ach.dataset.achip;
      a.w = (ns.includes(p) ? ns.filter((x) => x !== p) : [...ns, p]).join(', ');
      const row = $e(`[data-ai="${i}"]`); if (row) { row.querySelector('[data-af="w"]').value = a.w; row.querySelector('[data-an]').textContent = `${slNames(a.w).length}명`; }
      nSync(); dirty = true; return;
    }
    if (e.target.closest('[data-cards]')) { slCardEdit(() => { if (host.isConnected) ccDraw(); }); return; }
    const m = e.target.closest('[data-mode]');
    if (m && !m.disabled) {
      modeSet = true; const was = F.noseal; F.phys = m.dataset.mode === 'phys'; F.noseal = F.phys || m.dataset.mode === 'apv'; F.mode = m.dataset.mode === 'joint' ? 'joint' : 'seq'; dirty = true; drawLine();
      if (was && !F.noseal && viewer && !marks.length && !slKind(F.kind).block) viewer.autoSeal(SL_SIGNER).then(() => mkCount()).catch(() => {}); // 승인만을 풀면 '(인)' 자리를 다시 찾음
      return;
    }
    const pk = e.target.closest('[data-pick], .sl-slot');
    if (pk) { const k = pk.dataset.pick || pk.querySelector('[data-pick]')?.dataset.pick; if (k === 'rev') slPick(pk, revOpts(), (w) => { F.reviewer = w; F.cc = F.cc.filter((c) => mailId(c) !== mailId(w)); drawLine(); }); else if (k === 'co') slPick(pk, coOpts(), (w) => { F.cos = [...F.cos, w]; F.cc = F.cc.filter((c) => mailId(c) !== mailId(w)); drawLine(); }); else if (k === 'cc') slPick(pk, ccOpts(), (w) => { F.cc = [...F.cc, w]; dirty = true; drawLine(); }); return; }
    const un = e.target.closest('[data-unpick]'); if (un) { if (un.dataset.unpick === 'rev') F.reviewer = ''; else if (un.dataset.unpick === 'cc') { F.cc = F.cc.filter((x) => x !== un.dataset.m); dirty = true; } else F.cos = F.cos.filter((x) => x !== un.dataset.m); drawLine(); return; }
    const a = e.target.closest('[data-add]'); if (a && viewer) { viewer.place(a.dataset.add, a.dataset.who); host.querySelectorAll('[data-add]').forEach((b) => b.classList.toggle('on', b === a)); return; }
    if (e.target.closest('[data-boxpick]')) { slBoxPick(form.elements.box.value, (p) => { form.elements.box.value = p; dirty = true; }); return; }
    if (e.target.closest('[data-cancelw]')) { if ((dirty || (!tmpId && (bytes || form.elements.title.value.trim()))) && !confirm('작성 중인 내용을 버릴까요?')) return; history.length > 1 ? history.back() : slGo(tmpId ? 'tmp' : 'wait'); return; }
    if (e.target.closest('[data-tmp]')) { tmpSave(); return; }
    if (e.target.closest('[data-tdel]')) { tmpDel(); return; }
    if (e.target.closest('button[data-submit]') && e.target.closest('.sl-links')) { form.requestSubmit(); }
  });
  form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input')) e.preventDefault(); }); // 칸에서 Enter로 결재 요청이 나가지 않게
  form.addEventListener('input', () => { dirty = true; });
  form.addEventListener('change', () => { dirty = true; });
  // 임시저장: 날인.json drafts에만 넣음. 서버 기록(seal_log)과 결재선 알림(메일, 폰)은 결재 요청 때만
  // 문서함: 비우거나 요청 폴더면 '', 아니면 팀 파일함에 있는 폴더인지 확인
  const boxGet = async (id) => {
    const b = slBoxNorm(form.elements.box.value);
    if (!b || b === `${SL_DIR}/${id}`) return '';
    let j = null; try { j = await G.get(`${slUrl(b)}?$select=id,folder`); } catch (e) { if (e.status !== 404) throw e; }
    if (!j?.folder) { form.elements.box.focus(); throw new Error('문서함 폴더를 찾지 못했습니다'); }
    return b;
  };
  const tmpSave = async () => {
    if (slKind(F.kind).block) return;
    const title = form.elements.title.value.trim();
    if (isCard() && !title) { form.elements.title.focus(); return toast('제목을 적어 주세요'); }
    if (!bytes && !title) return toast('제목이나 PDF를 넣어 주세요');
    const bs = host.querySelectorAll('[data-tmp], [data-submit]'); bs.forEach((b) => { b.disabled = true; });
    const first = !tmpId, id = tmpId || slNewId(), dir = `${SL_DIR}/${id}`, st = slStamp();
    try {
      const box = await boxGet(id);
      let file = null;
      if (atts.length) { kept = [...kept, ...(await slUpAtts(dir, atts, 'replace'))]; atts = []; }
      const pdf = isCard() ? await cardPdf(id, tmpAt || st.at) : bytes, fm = isCard() ? { name: `${slSafeName(title)}.pdf`, size: pdf.byteLength, pages: 1 } : fileMeta;
      if (pdf) {
        const orig = await slSha(pdf.buffer.slice(pdf.byteOffset, pdf.byteOffset + pdf.byteLength));
        if (orig !== savedSha) await slPut(`${dir}/원본.pdf`, new Blob([pdf], { type: 'application/pdf' }), 'application/pdf', 'replace');
        savedSha = orig;
        file = { name: fm.name, size: fm.size, pages: fm.pages, orig, path: `${dir}/원본.pdf` };
      }
      const t = { id, title, kind: F.kind, party: partyV(), purpose: purpV(), memo: form.elements.memo.value.trim(), parent: F.parent, mode: F.mode,
        reviewer: F.reviewer, cos: [...F.cos], cc: ccNow(), mail: form.elements.mail.checked, by: me, at: tmpAt || st.at, upd: st.at, file, atts: kept, marks: marks.map(slMkOut), ...(F.noseal ? { noseal: true } : {}), ...(F.phys ? { phys: physOut() } : {}), ...(isCard() ? { card: cardOut() } : {}), ...(box ? { box } : {}), ...(pre?.from ? { from: pre.from } : {}) };
      await slSave((d) => {
        d.drafts ||= [];
        if (d.reqs.some((x) => x.id === id)) throw new Error('이미 결재 요청한 문서입니다');
        const i = d.drafts.findIndex((x) => x.id === id);
        if (i >= 0) { if (!isMe(d.drafts[i].by)) throw new Error('내 문서가 아닙니다'); d.drafts[i] = t; } else d.drafts.push(t);
      });
      tmpId = id; tmpAt = t.at; dirty = false;
      const dn = $e('[data-docno]'); if (dn) dn.textContent = id;
      host.querySelectorAll('[data-tdel]').forEach((b) => { b.hidden = false; });
      if (slSub() !== id) history.replaceState(history.state, '', `#seal/${id}`);
      SL.drawn = true; slSideDraw(); toast('임시저장했습니다');
    } catch (er) { if (first) slDelFolder(id); toast(errShow(er.message)); } finally { bs.forEach((b) => { b.disabled = false; }); kindNote(); }
  };
  const tmpDel = async () => {
    if (!tmpId || !confirm('임시저장한 문서를 지울까요?')) return;
    const id = tmpId;
    try {
      await slSave((d) => { d.drafts = (d.drafts || []).filter((x) => !(x.id === id && isMe(x.by))); });
      if (!SL.d.reqs.some((x) => x.id === id)) slDelFolder(id);
      dirty = false; toast('지웠습니다'); history.replaceState(history.state, '', '#seal/tmp'); if (slOn()) renderSeal(PAGE);
    } catch (er) { toast(errShow(er.message)); }
  };
  form.addEventListener('pointerup', () => { if (!host.querySelector('.sl-view.placing')) host.querySelectorAll('[data-add].on').forEach((b) => b.classList.remove('on')); });
  form.addEventListener('keydown', (e) => { if (e.key === 'Escape' && host.querySelector('.sl-view.placing')) { e.stopPropagation(); viewer.cancelPlace(); } }, true);
  form.onsubmit = async (e) => {
    e.preventDefault();
    const k = slKind(F.kind);
    if (k.block) return;
    if (isCard()) {
      const c = cardOut(), need = [['cdate', c.date, '사용일을 넣어 주세요'], ['cvendor', c.vendor, '사용처를 적어 주세요'], ['cuse', c.use, '사용 목적을 적어 주세요']].find((x) => !x[1]);
      if (need) { form.elements[need[0]].focus(); return toast(need[2]); }
      if (!slCardSum(c).sum) { if (c.how === 'pp') { form.elements[slNum(c.pp.p) ? 'ppn' : 'ppp'].focus(); return toast('단가와 인원을 넣어 주세요'); } $e('[data-f="n"]')?.focus(); return toast('구매 내역을 적어 주세요'); }
    } else if (!bytes) return toast('PDF를 골라 주세요');
    if (!form.elements.title.value.trim()) { form.elements.title.focus(); return toast('제목을 적어 주세요'); }
    if (isCard() && !kept.length && !atts.length && !confirm('증빙 없이 결재 요청할까요?')) return;
    const who = signers();
    if (F.mode === 'joint' && who.length < 2) return toast('서명자를 골라 주세요');
    const miss = F.noseal ? [] : who.filter((w) => !marks.some((m) => mailId(m.who) === mailId(w))); // 승인만(12/15): 날인 자리 검사 없음
    if (miss.length) return toast(miss.some((w) => mailId(w) === mailId(SL_SIGNER)) ? '사용인감이나 배청준 대표님 이름 서명 자리를 정해 주세요' : `${miss.map(slName).join(', ')} 날인 자리를 정해 주세요`);
    if (F.parent && !atts.length && !kept.length) return toast('모회사와의 거래는 이사회 승인 기록을 붙여 주세요');
    const subs = host.querySelectorAll('[data-submit], [data-tmp], [data-tdel]'); subs.forEach((b) => { b.disabled = true; }); const sb = $e('.sl-foot [data-submit]'); sb.textContent = '올리는 중…';
    const fromTmp = !!tmpId, id = tmpId || slNewId(), st = slStamp();
    try {
      const box = await boxGet(id);
      const pdf = isCard() ? await cardPdf(id, st.at) : bytes, fm = isCard() ? { name: `${slSafeName(form.elements.title.value.trim())}.pdf`, size: pdf.byteLength, pages: 1 } : fileMeta;
      const orig = await slSha(pdf.buffer.slice(pdf.byteOffset, pdf.byteOffset + pdf.byteLength));
      const dir = `${SL_DIR}/${id}`;
      if (!fromTmp || orig !== savedSha) await slPut(`${dir}/원본.pdf`, new Blob([pdf], { type: 'application/pdf' }), 'application/pdf', fromTmp ? 'replace' : 'fail');
      const aOut = [...kept]; // 임시저장분이나 기안복사한 앞 요청 첨부를 그대로 가리킴
      aOut.push(...(await slUpAtts(dir, atts, fromTmp ? 'replace' : 'fail')));
      // 12/09: 내 사용인감 사본을 요청 폴더에 붙임(최종 결재자 자리 도장). 승인 때 이 사본으로 날인본을 만듦. 승인만은 자리가 없어 붙이지 않음
      if (F.noseal) marks.length = 0;
      const imgs = [];
      for (const t of [...new Set(marks.filter((m) => m.t !== 'name' && (slIsSeal(m) || isMe(m.who))).map((m) => m.t))]) {
        let b; try { b = await slImgBytes(t); } catch (er) { throw new Error(er.status === 404 ? `내 도장에서 ${t === 'stamp' ? '사용인감' : '서명'} 이미지를 먼저 등록해 주세요` : er.message); }
        const path = `${dir}/${t === 'stamp' ? '사용인감' : `서명-${mailId(me)}`}.png`;
        await slPut(path, new Blob([b], { type: 'image/png' }), 'image/png', 'replace');
        const sha = await slSha(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
        marks.filter((m) => m.t === t && (slIsSeal(m) || isMe(m.who))).forEach((m) => { if (!imgs.some((x) => mailId(x.who) === mailId(m.who) && x.t === t)) imgs.push({ who: m.who, t, path, sha, by: me, at: st.at }); });
      }
      const line = [{ role: 'draft', who: me, st: 'done', at: st.at }];
      if (F.reviewer) line.push({ role: 'review', who: F.reviewer, st: 'wait' });
      if (F.mode === 'joint') who.filter((w) => mailId(w) !== mailId(SL_SIGNER)).forEach((w) => line.push({ role: 'cosign', who: w, st: 'wait' }));
      line.push({ role: 'sign', who: SL_SIGNER, st: 'wait' });
      const r = { id, title: form.elements.title.value.trim(), kind: F.kind, party: partyV(), purpose: purpV(), memo: form.elements.memo.value.trim(), parent: F.parent, mode: F.mode,
        by: me, at: st.at, file: { name: fm.name, size: fm.size, pages: fm.pages, orig, path: `${dir}/원본.pdf` }, atts: aOut,
        marks: marks.map(slMkOut), line, flow: 2, imgs, ...(ccNow().length ? { cc: ccNow() } : {}), ...(F.noseal ? { noseal: true } : {}), ...(F.phys ? { phys: physOut() } : {}), ...(isCard() ? { card: cardOut() } : {}), ...(box ? { box } : {}), ...(pre?.from ? { from: pre.from } : {}) };
      const srv = await slLog(id, 'submit', orig);
      if (srv) line[0].srv = srv.id;
      try { await slSave((d) => { if (!d.reqs.some((x) => x.id === id)) d.reqs.push(r); if (fromTmp) d.drafts = (d.drafts || []).filter((x) => x.id !== id); }); } catch (er) { if (!fromTmp) await slDelFolder(id); throw er; }
      dirty = false; tmpId = '';
      toast('결재 요청했습니다');
      await slNotify(r, 'next', { mail: form.elements.mail.checked });
      history.replaceState(history.state, '', `#seal/${slMyStep(r) ? 'wait' : slIsPre(r) ? 'pre' : 'prog'}`); if (slOn()) renderSeal(PAGE);
    } catch (er) { subs.forEach((b) => { b.disabled = false; }); sb.textContent = '결재 요청'; toast(errShow(er.message)); }
  };
  cardMode(); pdDraw(); itemsDraw(); ccDraw(); howDraw(); drawLine();
  if (bytes && !isCard()) loadPdf();
}

// ---------- 문서 보기(#seal/<요청 번호>, 하이웍스 문서 보기처럼 한 장) ----------
/* 위 글자 링크, 가운데 문서 종류 이름, 머리 표(결재 행과 공동 서명이면 서명 행), 제목과 본문, 별첨, PDF 미리보기, 회색 기록(의견, 이력).
   결재란 칸: 위에서부터 순번과 역할, 도장 자리, 이름. 처리했으면 원형 도장(기안, 승인, 날인)과 날짜, 반려는 빨강, 지금 차례면 강조 테두리, 내 차례면 '결재' 단추 */
const SL_APV = { draft: '기안', review: '승인', cosign: '서명', sign: '최종 날인' };
// 결재란 표(12/09 하이웍스 맞춤): 칸마다 [머리, 도장 칸, 이름]. 빈 칸으로 6칸까지 채워 줄 끝까지 같은 폭 격자. 작성 화면과 문서 보기가 같이 씀
const SL_APV_N = 7; // 하이웍스 결재란처럼 표 폭에 7칸 고정(넘치면 늘어남)
const slApvGrid = (cs) => { const n = Math.max(SL_APV_N, cs.length), all = [...cs, ...Array.from({ length: n - cs.length }, () => ['<th scope="col" class="sl-apv-e" aria-hidden="true"></th>', '<td class="sl-apv-e"></td>', '<td class="sl-apv-e"></td>'])];
  return `<div class="sl-apvw"><table class="sl-apv" style="--n:${n};--k:${cs.length}"><thead><tr>${all.map((c) => c[0]).join('')}</tr></thead><tbody><tr class="sl-apv-s">${all.map((c) => c[1]).join('')}</tr><tr class="sl-apv-n">${all.map((c) => c[2]).join('')}</tr></tbody></table></div>`; };
const slDone = (s, r) => (s.st === 'rej' ? '반려' : s.st !== 'done' ? '' : s.role === 'draft' ? '기안' : s.role === 'review' || (s.role === 'sign' && slV2(r)) ? '승인' : s.role === 'cosign' ? '서명' : '날인');
// 처리한 칸만 원형 도장과 날짜. 대기 칸은 비움(결재 단추는 위 글자 링크 줄). 12/09 하이웍스처럼 머리는 직위(SL_POS), 기안 칸 도장도 '승인'
function slApvHTML(r, my, idx) {
  const c = idx.map((i) => {
    const s = r.line[i], lab0 = slDone(s, r), lab = lab0 === '기안' ? '승인' : lab0, role = s.role === 'sign' && slV2(r) ? '최종 승인' : SL_APV[s.role];
    const seal = lab ? `<span class="sl-stamp${s.st === 'rej' ? ' rej' : ''}">${lab === '서명' && !slV2(r) ? '날인' : lab}</span><span class="sl-apv-d sl-n">${s.at ? ymd(new Date(s.at)).replace(/^(\d{4}-)/, '<span class="sl-apv-y">$1</span>') : ''}</span>` : '';
    return [`<th scope="col" title="${esc(role)}">${esc(slPos(s.who) || role)}</th>`,
      `<td class="${s.st === 'rej' ? 'rej' : ''}"${s.at ? ` title="${slWhen(s.at)}"` : ''}>${seal}${s.note ? `<span class="sl-apv-note" title="${esc(s.note)}">${esc(s.note)}</span>` : ''}</td>`,
      `<td>${esc(slName(s.who))}</td>`];
  });
  return slApvGrid(c);
}
/* 이력: 결재선(날인.json)과 서버 기록(seal_log, works-api seal-req)을 맞춰 시간순으로. 서버 기록과 맞으면 그 시각과 '서버 기록' 표시.
   결재선에 없는 서버 기록(저장 직전 겹쳐 다시 한 날인 등)도 사실이라 그대로 보임 */
const SL_ACT = { submit: '기안', approve: '승인', reject: '반려', sign: '날인', cancel: '취소', ext: '송부용 생성' };
function slHistItems(r, srv) {
  const rows = (srv || []).map((x) => ({ ...x, t: new Date(x.at).getTime() })), used = new Set();
  const match = (step, who, at) => {
    const t = at ? new Date(at).getTime() : NaN;
    let j = rows.findIndex((x, n) => !used.has(n) && x.step === step && mailId(x.owner) === mailId(who) && x.t === t);
    if (j < 0) j = rows.findIndex((x, n) => !used.has(n) && x.step === step && mailId(x.owner) === mailId(who));
    if (j >= 0) used.add(j);
    return j >= 0 ? rows[j] : null;
  };
  const it = [];
  for (const s of r.line) {
    if (s.st === 'wait') continue;
    const step = s.role === 'draft' ? 'submit' : s.st === 'rej' ? 'reject' : s.role === 'review' || slV2(r) ? 'approve' : 'sign'; // 새 방식은 승인과 서명 모두 approve, 날인본은 sign
    const m = match(step, s.who, s.at);
    it.push({ who: s.who, at: m ? m.at : s.at || (s.role === 'draft' ? r.at : ''), act: slDone(s, r), note: s.note || '', srv: !!m });
  }
  if (r.cancel) { const m = match('cancel', r.cancel.by, r.cancel.at); it.push({ who: r.cancel.by, at: m ? m.at : r.cancel.at, act: '취소', note: '', srv: !!m }); }
  rows.forEach((x, n) => { if (!used.has(n)) it.push({ who: x.owner, at: x.at, act: x.step === 'sign' && slV2(r) ? '날인본 생성' : SL_ACT[x.step] || x.step, note: '', srv: true }); });
  const tm = (x) => new Date(x.at).getTime() || 0;
  return it.sort((a, b) => tm(a) - tm(b));
}
/* 의견(12/09 하이웍스 의견달기): 결재할 때 남긴 의견(line[].note)과 언제든 다는 의견(comments[])을 시간순으로 한 목록에.
   결재선에 있는 사람(기안자, 승인자, 서명자, 최종 승인자)만 달고, 완료, 반려, 취소 문서에도 닮. 본인 것만 지움. 결재 기록이 아니라 seal_log에는 안 남김 */
const SL_CMT_MAX = 300;
const slCanCmt = (r) => isMe(r.by) || r.line.some((s) => isMe(s.who)) || slIsCc(r);
// 답글(12/27): 의견과 결재 의견 모두에 달림. key로 원댓글을 가리키고(re), 화면은 답글의 답글도 맨 위 의견 아래 한 단으로 모음. 알림은 그 의견을 쓴 사람에게(서버 seal_notify.ts)
const slNotes = (r) => [...r.line.flatMap((s, i) => (s.note ? [{ key: `line:${i}`, who: s.who, at: s.at, text: s.note, s }] : [])), ...(r.comments || []).map((c) => ({ key: c.id, re: c.re, who: c.who, at: c.at, text: c.text, c }))]
  .sort((a, b) => (new Date(a.at).getTime() || 0) - (new Date(b.at).getTime() || 0));
async function slCmtAdd(id, text, re) {
  const st = slStamp(), c = { id: uid().slice(0, 8), who: st.by, at: st.at, text: text.slice(0, SL_CMT_MAX), ...(re ? { re } : {}) };
  const x = await slSave((d) => { const y = d.reqs.find((q) => q.id === id); if (!y || !slCanCmt(y)) throw new Error('의견을 달 수 없는 문서입니다'); if (re && !slNotes(y).some((n) => n.key === re)) throw new Error('지워진 의견입니다'); (y.comments ||= []).push(c); return y; });
  slNotify(x, 'cmt', { cid: c.id }); // 기다리지 않음(실패하면 경고와 notifyFail)
  return x;
}
async function slCmtDel(id, cid) {
  return slSave((d) => { const y = d.reqs.find((q) => q.id === id), i = (y?.comments || []).findIndex((c) => c.id === cid); if (i < 0) return y; if (!isMe(y.comments[i].who)) throw new Error('본인 의견만 지울 수 있습니다'); if (y.comments.some((c) => c.re === cid)) throw new Error('답글이 있는 의견은 지울 수 없습니다'); y.comments.splice(i, 1); return y; });
}
const slAv = (m) => `<span class="sl-av" aria-hidden="true">${esc((slName(m) || '?').slice(0, 1))}</span>`;
function slRecHTML(r, srv, tab) {
  if (tab === 'note') {
    const ns = slNotes(r), can = slCanCmt(r), by = new Map(ns.map((n) => [n.key, n]));
    const root = (x) => { let y = x; for (let k = 0; y.re && by.has(y.re) && k < ns.length; k++) y = by.get(y.re); return y; };
    const li = (x) => `<li>${slAv(x.who)}<div class="sl-rc"><div class="sl-rh"><b>${esc(slName(x.who))}</b><span class="sl-n">${slWhen(x.at)}</span>${x.s ? `<span class="sl-ha${x.s.st === 'rej' ? ' rej' : ''}">${esc(slDone(x.s, r) || SL_APV[x.s.role])}</span>` : ''}${by.has(x.re) && by.get(x.re) !== root(x) ? `<span class="sl-n">${esc(slName(by.get(x.re).who))}님께</span>` : ''}${can ? `<button type="button" class="sl-lk sl-cre" data-cre="${esc(x.key)}">답글</button>` : ''}${x.c && isMe(x.who) && !ns.some((n) => n.re === x.key) ? `<button type="button" class="sl-lk sl-cdel" data-cdel="${esc(x.c.id)}">삭제</button>` : ''}</div><div class="sl-hn">${esc(x.text)}</div>${root(x) === x ? reps(x) : ''}</div></li>`;
    const reps = (x) => { const rs = ns.filter((n) => n !== x && root(n) === x); return rs.length ? `<ul class="sl-rep">${rs.map(li).join('')}</ul>` : ''; };
    return `${ns.length ? `<ul class="sl-rec">${ns.filter((n) => root(n) === n).map(li).join('')}</ul>` : '<div class="sl-rec-none">의견 없음</div>'}${can ? `<form class="sl-cmt" data-cmt><textarea class="area" name="t" rows="2" maxlength="${SL_CMT_MAX}" placeholder="댓글을 남겨주세요." aria-label="의견"></textarea><button type="submit" class="btn primary">등록</button></form>` : ''}`;
  }
  const it = slHistItems(r, srv);
  return it.length ? `<ul class="sl-rec">${it.map((x) => `<li>${slAv(x.who)}<div><div class="sl-rh"><b>${esc(slName(x.who))}</b><span class="sl-n">${slWhen(x.at)}</span><span class="sl-ha${x.act === '반려' ? ' rej' : ''}">${esc(x.act)}</span>${x.srv ? '<span class="sl-hs">서버 기록</span>' : ''}</div>${x.note ? `<div class="sl-hn">${esc(x.note)}</div>` : ''}</div></li>`).join('')}</ul>` : '<div class="sl-rec-none">기록 없음</div>';
}
// 문서함(머리 표): 이 문서가 있는 팀 파일함 경로. 누르면 SharePoint 폴더를 새 탭으로
const slBoxHTML = (r) => `<button type="button" class="sl-lk sl-box" data-boxopen title="SharePoint에서 열기">${esc(slBoxPath(r).split('/').join(' / '))}</button>`;
const SL_SEND_TIP = '외부 발송용, 감사 기록 쪽 없음';
const slDecKey = (id) => `sl:dec:${id}`; // 다시 로그인으로 화면을 떠나도 고른 처리와 의견이 남게
// 실물 날인 문서 보기: 대상 문서 표와 날인 상태
function slPhysHTML(r) {
  const b = slBookOf(r), ds = b?.docs || r.phys.docs, on = b && !slToSeal(b);
  return `<p><span class="sl-dk">사용 도장</span>${esc(r.phys.seal)} 실물 날인</p>${on ? `<p><span class="sl-dk">날인</span>${esc([yymd(b.date), b.sealBy, b.ret?.st ? '금고 반납' : '미반납'].filter(Boolean).join(', '))}</p>` : ''}
    <table class="sl-cit sl-pht"><thead><tr><th>문서명</th><th>날인 부수</th><th>${slCertL(r.phys.seal)}</th></tr></thead><tbody>${ds.map((x) => `<tr><td>${esc(x.t)}</td><td class="sl-n">${x.n}</td><td class="sl-n">${x.c}</td></tr>`).join('')}</tbody></table>`;
}
function slDoc(host, id) {
  const r = slFind(id);
  if (!r) { host.innerHTML = '<div class="empty">요청을 찾지 못했습니다</div>'; return; }
  const st = slStatus(r), my = slMyStep(r), [sl, sc] = SL_ST[st], k = slKind(r.kind);
  const canCancel = isMe(r.by) && ['wait', 'prog'].includes(st) && !r.work;
  const ns = slNoSeal(r), ap = r.approved; // 승인만(12/15): 날인본 대신 원본과 감사 기록
  const cv = slIsCard(r.kind) && !!r.card; // 12/16 지출결의서: 본문을 칸 내용으로 그리고 PDF 미리보기는 안 띄움(원본 받기로 PDF)
  const done = r.signed?.at || ap?.at || (st === 'rej' ? r.line.find((s) => s.st === 'rej')?.at : st === 'cancel' ? r.cancel?.at : '');
  const rowIdx = r.line.map((s, i) => [s, i]).filter(([s]) => s.role !== 'cosign').map(([, i]) => i), coIdx = r.line.map((s, i) => [s, i]).filter(([s]) => s.role === 'cosign').map(([, i]) => i);
  const lk = (attr, t) => `<button type="button" class="sl-lk" ${attr}>${t}</button>`;
  const tab = viewGet('seal.rec', slNotes(r).length ? 'note' : 'hist');
  const v2 = slV2(r), pre = v2 && !r.signed && !ap; // 새 방식 승인 전: 원본 위에 이미지를 겹쳐 보이기만, 날인된 PDF는 없음
  const sz = (b) => (b && typeof mailSize === 'function' ? `<span class="sl-sub0">${mailSize(b)}</span>` : '');
  const attLis = `${!v2 || (ns && ap) ? `<li><button type="button" class="sl-lk" data-dl="orig">${fileIcon(r.file.name, 'sm')}${esc(r.file.name)}</button><span class="sl-sub0">${r.file.pages}쪽</span><code class="sl-code" title="원본 SHA-256">${r.file.orig}</code></li>` : ''}
      ${ap?.audit ? `<li><button type="button" class="sl-lk" data-dl="audit">${fileIcon('a.pdf', 'sm')}${esc(r.title)}_감사기록.pdf</button>${sz(ap.audit.size)}<span class="sl-sub0">${esc(ap.no || '')}</span><code class="sl-code" title="감사 기록 SHA-256">${ap.audit.sha}</code></li>` : ''}
      ${r.signed ? `<li><button type="button" class="sl-lk" data-dl="signed">${fileIcon('a.pdf', 'sm')}${esc(r.title)}_날인본.pdf</button>${sz(r.signed.size)}<span class="sl-sub0">${esc(r.signed.no || '')}</span><code class="sl-code" title="날인본 SHA-256">${r.signed.sha}</code></li>` : ''}
      ${r.signed?.send ? `<li><button type="button" class="sl-lk" data-dl="send" title="${SL_SEND_TIP}">${fileIcon('a.pdf', 'sm')}${esc(r.title)}_${SL_SEND}</button>${sz(r.signed.send.size)}<code class="sl-code" title="송부용 SHA-256">${r.signed.send.sha}</code></li>` : ''}
      ${(r.atts || []).map((a, i) => `<li><button type="button" class="sl-lk" data-att="${i}">${fileIcon(a.name, 'sm')}${esc(a.name)}</button>${sz(a.size)}<code class="sl-code" title="SHA-256">${a.sha || ''}</code></li>`).join('')}`;
  const nNote = slNotes(r).length, stp = ['wait', 'prog'].includes(st) ? slStepTxt(r) : '';
  // 하이웍스 문서 보기 순서(12/09): 글자 링크, 큰 제목, 머리 표와 결재란, 본문(제목, 메모, 날인된 PDF 미리보기), 별첨(추가 첨부와 날인본), 의견과 이력 탭
  host.innerHTML = `<article class="sl-doc sl-dv${pre ? ' sl-pre' : ''}${cv ? ' sl-cardv' : ''}">
    <div class="sl-links">${my ? '<button type="button" class="btn primary sm sl-golink" data-apv>결재</button>' : ''}${isMe(r.by) ? lk('data-again', '기안복사') : ''}${lk('data-print', '인쇄')}${lk('data-dl="orig"', '원본 받기')}${ap?.audit ? lk('data-dl="audit"', '감사 기록 받기') : ''}${r.signed ? lk('data-dl="signed"', '날인본 받기') : ''}${r.signed?.send ? lk(`data-dl="send" title="${SL_SEND_TIP}"`, '송부용 받기') : r.signed ? lk(`data-sendmk title="${SL_SEND_TIP}"`, '송부용 만들기') : ''}${r.phys && ap ? (slToSeal(slBookOf(r)) ? '<button type="button" class="btn primary sm sl-golink" data-physrec>실물 날인 기록</button>' : lk('data-physrec', '실물 날인 기록')) : ''}${canCancel ? lk('data-cancel', '요청 취소') : ''}${isMe(r.by) && ['wait', 'prog'].includes(st) ? lk('data-renotify', '알림 다시 보내기') : ''}</div>
    ${isMe(r.by) && r.notifyFail?.length ? (() => { const f = r.notifyFail[r.notifyFail.length - 1]; return `<div class="sl-ok sl-nfail"><span class="chip red">알림 실패${r.notifyFail.length > 1 ? ` ${r.notifyFail.length}` : ''}</span><span class="sl-sub0">${slWhen(f.at)} ${esc(SL_EV[f.ev] || f.ev)}, ${esc(f.err)}</span></div>`; })() : ''}
    <h2 class="sl-dtitle">${esc(k.n)}</h2>
    <table class="sl-ft sl-dhead"><tbody>
      <tr><th>문서 종류</th><td>${esc(k.n)}</td><th>문서 번호</th><td><span class="sl-n">${esc(r.id)}</span><span class="chip ${sc} sl-dchip">${sl}</span>${ns && !cv ? `<span class="chip sl-dchip">${slApvL(r)}</span>` : ''}${r.phys && slToSeal(slBookOf(r)) ? '<span class="chip blue sl-dchip">날인 대기</span>' : ''}${stp ? `<span class="sl-sub0 sl-dstp">${esc(stp)}</span>` : ''}</td></tr>
      <tr><th>기안 부서</th><td>${esc(SL_DEPT)}</td><th>기안자</th><td>${esc(slName(r.by))}</td></tr>
      <tr><th>보존 연한</th><td>${esc(slKeep(k))}</td><th>문서함</th><td data-box>${slBoxHTML(r)}</td></tr>
      <tr><th>기안 일시</th><td><span class="sl-n">${slWhenS(r.at)}</span></td><th>완료 일시</th><td><span class="sl-n">${st === 'done' && done ? slWhenS(done) : ''}</span></td></tr>
      <tr class="sl-dline"><th>결재</th><td colspan="3">${slApvHTML(r, my, rowIdx)}</td></tr>
      ${coIdx.length ? `<tr class="sl-dline"><th>서명</th><td colspan="3">${slApvHTML(r, my, coIdx)}</td></tr>` : ''}
      ${r.cc?.length ? `<tr><th>참조</th><td colspan="3">${esc(r.cc.map(slName).join(', '))}</td></tr>` : ''}
    </tbody></table>
    <div class="sl-dbody"><h3 class="sl-rtitle"><svg class="sl-star" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 2.8l2.8 6 6.5.7-4.9 4.4 1.4 6.4L12 17l-5.8 3.3 1.4-6.4-4.9-4.4 6.5-.7z" fill="currentColor"/></svg><span>${esc(r.title)}</span></h3>
      ${cv ? slCardHTML(r) : `${r.party ? `<p><span class="sl-dk">상대방</span>${esc(r.party)}</p>` : ''}${r.purpose ? `<p><span class="sl-dk">용도</span>${esc(r.purpose)}</p>` : ''}${r.parent ? '<p><span class="sl-dk">모회사 거래</span>예</p>' : ''}${r.memo ? `<p class="sl-dmemo">${esc(r.memo)}</p>` : ''}${r.phys ? slPhysHTML(r) : ''}`}</div>
    ${cv ? '' : v2 ? `<div class="sl-vhead"><span class="sl-vh-n" title="원본 SHA-256 ${esc(r.file.orig)}">${fileIcon(r.file.name, 'sm')}${esc(r.file.name)}</span><span class="sl-sub0">${r.file.pages}쪽</span>${pre ? '<span class="chip">승인 전</span>' : ap ? `<span class="chip green">승인${ap.no ? ` ${esc(ap.no)}` : ''}</span>` : `<span class="chip green">날인본${r.signed.no ? ` ${esc(r.signed.no)}` : ''}</span>`}${ns && !r.phys ? '<span class="chip">날인 없음</span>' : ''}</div>
    <div class="sl-prnote">${pre ? `승인 전 문서, ${ns ? slApvL(r) : '날인본 없음'}` : ap ? `${slApvL(r)} ${esc(ap.no || '')}, 원본 SHA-256 ${esc(r.file.orig)}` : `날인본 ${esc(r.signed.no || '')} SHA-256 ${esc(r.signed.sha)}`}</div>` : ''}
    ${cv ? '' : `<div class="sl-dview${v2 ? ' sl-dview2' : ''}" data-vhost><div class="empty">쪽 그리는 중…</div></div>`}
    ${attLis.trim() ? `<div class="sl-att"><div class="sl-att-h">별첨</div><ul>${attLis}</ul></div>` : ''}
    <section class="sl-recbox"><div class="sl-rtabs" role="tablist" aria-label="기록">${[['note', '의견'], ['hist', '이력']].map(([t, l]) => `<button type="button" role="tab" data-rec="${t}" aria-selected="${tab === t}" class="${tab === t ? 'on' : ''}">${l}${t === 'note' && nNote ? ` ${nNote}` : ''}</button>`).join('')}</div><div class="sl-recin" data-rec-body>${slRecHTML(r, null, tab)}</div></section>
  </article>`;
  const art = host.querySelector('.sl-dv'), $e = (s) => art.querySelector(s);
  let srvRows = null;
  const pdfRel = r.signed?.path || r.work?.path || r.file.path;
  // 새 방식 승인 전: 요청에 붙은 이미지(사용인감, 서명)를 자리 위에 겹쳐 날인된 모습으로. 아직 안 붙은 서명자 자리는 틀과 이름
  const preImgs = pre && !cv ? Promise.all((r.imgs || []).map(async (x) => [x, URL.createObjectURL(new Blob([await slGetBytes(x.path)], { type: 'image/png' }))])).catch(() => []) : Promise.resolve([]);
  // 이름 서명: 이미 기안하거나 승인한 사람 자리에만 서명이 보이고, 나머지는 틀과 이름
  const preNms = pre && !cv ? Promise.all([...new Set(r.marks.filter((m) => m.t === 'name' && slNmStep(r, m.who)).map((m) => m.who))].map(async (w) => [{ who: w, t: 'name' }, URL.createObjectURL(new Blob([await slNmPng(w, slNmStep(r, w).at)], { type: 'image/png' }))])).catch(() => []) : Promise.resolve([]);
  if (!cv) Promise.all([slGetBytes(pdfRel), preImgs, preNms]).then(async ([b, im0, nms]) => {
    const ims = [...im0, ...nms];
    if (!art.isConnected) { ims.forEach(([, u]) => URL.revokeObjectURL(u)); return; }
    const imgSrc = (m) => ims.find(([x]) => mailId(x.who) === mailId(m.who) && x.t === m.t)?.[1] || '';
    const v = await slViewer($e('[data-vhost]'), b, { marks: r.signed ? [] : r.marks, edit: false, clean: pre, img: pre ? imgSrc : null, label: (m) => (slIsSeal(m) && v2 ? '사용인감' : m.t === 'name' ? `${slName(m.who)} 서명` : `${slName(m.who)} ${SL_MK[m.t]}`) });
    const d0 = v.destroy; v.destroy = () => { d0(); ims.forEach(([, u]) => URL.revokeObjectURL(u)); };
    if (art.isConnected) SL.view = v; else v.destroy();
  }).catch((e) => { if (art.isConnected) $e('[data-vhost]').innerHTML = `<div class="empty">${esc(errShow(e.message))}</div>`; });
  if (typeof worksApi === 'function' && WORKS_API) worksApi('seal-req', { req: r.id }).then((x) => { srvRows = x?.rows || []; const t = art.querySelector('[data-rec].on')?.dataset.rec; if (art.isConnected && t === 'hist') $e('[data-rec-body]').innerHTML = slRecHTML(r, srvRows, 'hist'); }).catch(() => { /* 서버가 없으면 결재선 기록만 */ });
  art.addEventListener('click', async (e) => {
    const rt = e.target.closest('[data-rec]');
    if (rt) { viewSet('seal.rec', rt.dataset.rec); art.querySelectorAll('[data-rec]').forEach((b) => { b.classList.toggle('on', b === rt); b.setAttribute('aria-selected', b === rt); }); $e('[data-rec-body]').innerHTML = slRecHTML(slFind(id) || r, srvRows, rt.dataset.rec); return; }
    const cd = e.target.closest('[data-cdel]');
    if (cd) {
      if (!confirm('의견을 지울까요?')) return;
      cd.disabled = true;
      try { const x = await slCmtDel(id, cd.dataset.cdel); if (art.isConnected) cmtDraw(x); } catch (er) { cd.disabled = false; toast(errShow(er.message)); }
      return;
    }
    const cr = e.target.closest('[data-cre]');
    if (cr) { // 답글 칸: 한 번에 하나, 다시 누르면 닫힘
      const k = cr.dataset.cre, o = art.querySelector('.sl-ref'), same = o?.dataset.re === k;
      if (o?.elements.t.value.trim() && !confirm('쓰던 답글을 지울까요?')) return;
      o?.remove();
      if (same) return;
      cr.closest('.sl-rec > li').querySelector('.sl-rc').insertAdjacentHTML('beforeend', `<form class="sl-cmt sl-ref" data-cmt data-re="${esc(k)}"><textarea class="area" name="t" rows="2" maxlength="${SL_CMT_MAX}" placeholder="답글을 남겨주세요." aria-label="답글"></textarea><button type="submit" class="btn primary">등록</button></form>`);
      art.querySelector('.sl-ref textarea').focus();
      return;
    }
    if (e.target.closest('[data-print]')) { window.print(); return; }
    const rn = e.target.closest('[data-renotify]');
    if (rn) {
      const x = slFind(id) || r, to = slOpenSteps(x).map(({ s }) => slName(s.who));
      if (!to.length || !confirm(`${to.join(', ')}님께 결재 요청 알림을 다시 보낼까요?`)) return;
      rn.disabled = true;
      const res = await slNotify(x, 'again');
      if (res) {
        toast(res.sent?.length ? '알림을 다시 보냈습니다' : '보낼 결재자가 없습니다');
        if (x.notifyFail?.length) { try { await slSave((d) => { const y = d.reqs.find((q) => q.id === id); if (y) delete y.notifyFail; }); } catch { /* 다음에 다시 */ } }
        if (slOn()) slDraw();
      } else rn.disabled = false;
      return;
    }
    if (e.target.closest('[data-boxopen]')) { slBoxOpen(slBoxPath(r)); return; }
    if (e.target.closest('[data-physrec]')) { const pb = slBookOf(slFind(id) || r); if (pb) slPhysEdit(pb.no); return; }
    const sm = e.target.closest('[data-sendmk]');
    if (sm) { // 송부용이 없는 문서(12/10 전 완료분): 날인본이 기록과 같은지 보고 마지막 감사 기록 쪽을 떼어 만듦
      const x = slFind(id) || r;
      if (x.signed?.send || !confirm('날인본에서 감사 기록 쪽을 뺀 송부용을 만들까요?')) return;
      sm.disabled = true;
      try { await slSendSave(x, await slVerify(x.signed.path, x.signed.sha)); toast('송부용을 만들었습니다'); if (slOn()) slDraw(); } catch (er) { sm.disabled = false; toast(errShow(er.message)); }
      return;
    }
    if (e.target.closest('[data-apv]')) { slDecide(r, my); return; }
    const dl = e.target.closest('[data-dl]'), at = e.target.closest('[data-att]');
    if (dl || at) {
      const a = at ? r.atts[+at.dataset.att] : null, k = dl?.dataset.dl;
      const rel = a ? a.path : k === 'signed' ? r.signed.path : k === 'send' ? r.signed.send.path : k === 'audit' ? r.approved.audit.path : r.file.path;
      const name = a ? a.name : k === 'signed' ? `${r.title}_날인본.pdf` : k === 'send' ? `${r.title}_${SL_SEND}` : k === 'audit' ? `${r.title}_감사기록.pdf` : r.file.name;
      try {
        const blob = await G.get(`${slUrl(rel)}/content`, { type: 'blob' }), url = URL.createObjectURL(new Blob([blob], { type: a ? blob.type : 'application/pdf' }));
        const x = document.createElement('a'); x.href = url; x.download = name; document.body.appendChild(x); x.click(); x.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      } catch (er) { toast(errShow(er.message)); }
      return;
    }
    if (e.target.closest('[data-cancel]')) {
      if (!confirm('요청을 취소할까요? 기록은 남습니다')) return;
      try { const s0 = slStamp(); await slSave((d) => { const x = d.reqs.find((y) => y.id === id); if (!x || x.work || x.signed || x.approved) throw new Error('이미 날인이 시작된 요청입니다'); x.cancel = { at: s0.at, by: s0.by }; }); slLog(id, 'cancel', r.file.orig); if (slOn()) slDraw(); toast('요청을 취소했습니다'); } catch (er) { toast(errShow(er.message)); }
      return;
    }
    if (e.target.closest('[data-again]')) {
      try {
        const b = await slGetBytes(r.file.path);
        SL.pre = { title: r.title, kind: r.kind, party: r.party, purpose: r.purpose, memo: r.memo, parent: r.parent, mode: r.mode, reviewer: r.line.find((s) => s.role === 'review')?.who || '', cos: r.line.filter((s) => s.role === 'cosign').map((s) => s.who), cc: r.cc || [], bytes: b, file: { name: r.file.name, size: r.file.size }, marks: r.marks, atts: r.atts, from: r.id, box: r.box || '', noseal: !!r.noseal, phys: r.phys, ...(r.card ? { card: r.card } : {}) };
        slGo('new');
      } catch (er) { toast(errShow(er.message)); }
    }
  });
  // 의견 등록(결재 차례와 상관없이). 다시 그릴 때 탭 숫자도 맞춤
  const cmtDraw = (x) => {
    const n = slNotes(x).length, b = $e('[data-rec="note"]');
    if (b) b.textContent = `의견${n ? ` ${n}` : ''}`;
    if ($e('[data-rec].on')?.dataset.rec === 'note') $e('[data-rec-body]').innerHTML = slRecHTML(x, srvRows, 'note');
  };
  art.addEventListener('submit', async (e) => {
    const f = e.target.closest('[data-cmt]'); if (!f) return;
    e.preventDefault();
    const t = f.elements.t.value.trim(), go = f.querySelector('[type=submit]');
    if (!t) { f.elements.t.focus(); return; }
    go.disabled = true;
    try { const re = f.dataset.re, x = await slCmtAdd(id, t, re); toast(re ? '답글을 남겼습니다' : '의견을 남겼습니다'); if (art.isConnected) cmtDraw(x); } catch (er) { go.disabled = false; toast(errShow(er.message)); }
  });
  // 다시 로그인하고 돌아왔으면 고르던 결재 창을 다시 띄움
  if (my && slReauthOk(id)) { let p = null; try { p = JSON.parse(sessionStorage.getItem(slDecKey(id)) || 'null'); } catch { p = null; } if (p) setTimeout(() => { if (art.isConnected) slDecide(r, my, p); }, 50); }
}
// 결재 창(하이웍스처럼 승인 또는 반려를 고르고 의견). 날인 차례면 '날인'
function slDecide(r, my, pre = {}) {
  if (document.querySelector('.sl-dec')) return;
  const v2 = slV2(r), okL = my.s.role === 'review' || (v2 && my.s.role === 'sign') ? '승인' : v2 ? '서명' : '날인', reauth = slReauthOk(r.id);
  openSheet(`<form class="sl-dec"><h3>결재</h3>
    <div class="sl-dec-r" role="radiogroup" aria-label="처리"><label><input type="radio" name="act" value="ok" ${pre.act !== 'rej' ? 'checked' : ''}>${okL}</label><label><input type="radio" name="act" value="rej" ${pre.act === 'rej' ? 'checked' : ''}>반려</label></div>
    ${my.s.role === 'review' || (v2 && my.s.role === 'sign') ? '' : '<div class="sl-sub0" data-imgchk></div>'}
    <div class="field"><label for="sl-dnote">의견</label><textarea class="area sl-notein" id="sl-dnote" rows="3" maxlength="300" data-note>${esc(pre.note || '')}</textarea></div>
    <label class="sl-chk"><input type="checkbox" data-mail ${pre.mail === false ? '' : 'checked'}>메일 알림</label>
    ${reauth ? '<div class="sl-ok"><span class="chip green">다시 로그인 확인됨</span></div>' : ''}
    <div class="sl-foot"><button type="submit" class="btn primary" data-go>확인</button><button type="button" class="btn" data-close>취소</button></div></form>`, (el, close) => {
    const f = el.querySelector('form'), $e = (s) => el.querySelector(s);
    const ic = $e('[data-imgchk]');
    if (ic) {
      const need = [...new Set(r.marks.filter((m) => isMe(m.who)).map((m) => m.t))];
      Promise.all(need.map((t) => G.get(`${slImgUrl(t)}?$select=id`).then(() => null, (e) => (e.status === 404 ? t : null)))).then((x) => {
        const miss = x.filter(Boolean); if (!miss.length || !ic.isConnected) return;
        ic.innerHTML = `<span class="chip red">${miss.map((t) => (t === 'stamp' ? '사용인감' : '서명')).join(', ')} 이미지 없음</span> <a href="#seal/mine" data-gomine>내 도장에서 등록</a>`;
      });
    }
    el.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) { try { sessionStorage.removeItem(slDecKey(r.id)); } catch { /* 없음 */ } close(); } if (e.target.closest('[data-gomine]')) close(); });
    f.onsubmit = async (e) => {
      e.preventDefault();
      const act = f.elements.act.value, note = $e('[data-note]').value.trim().slice(0, 300), mail = $e('[data-mail]').checked, go = $e('[data-go]');
      if (act === 'rej') {
        if (!note) { $e('[data-note]').focus(); return toast('반려 사유를 의견에 적어 주세요'); }
        go.disabled = true;
        try { await slRejectDo(r, my, note, mail); try { sessionStorage.removeItem(slDecKey(r.id)); } catch { /* 없음 */ } close(); if (slOn()) slDraw(); } catch (er) { go.disabled = false; toast(errShow(er.message)); }
        return;
      }
      if (!slReauthOk(r.id)) {
        try { sessionStorage.setItem(slDecKey(r.id), JSON.stringify({ act, note, mail })); } catch { /* 못 기억하면 다시 적음 */ }
        if (confirm('본인 확인을 위해 로그인 화면을 한 번 거칩니다. 돌아오면 이 결재 창이 다시 열립니다')) { close(); slReauthStart(r.id); }
        return;
      }
      go.disabled = true; go.textContent = my.s.role === 'review' || (v2 && my.s.role === 'cosign') || slNoSeal(r) ? '확인 중…' : '만드는 중…';
      try {
        if (my.s.role === 'review') await slApprove(r, my, mail, note);
        else if (v2 && my.s.role === 'cosign') await slCosign2(r, my, mail, note);
        else if (v2) await slFinal2(r, my, mail, note);
        else { const ok = await slSign(r, my, mail, note); if (!ok) { go.disabled = false; go.textContent = '확인'; return; } }
        try { sessionStorage.removeItem('sl:reauth'); sessionStorage.removeItem(slDecKey(r.id)); } catch { /* 없음 */ }
        close(); if (slOn()) slDraw();
      } catch (er) { go.disabled = false; go.textContent = '확인'; toast(errShow(er.message)); }
    };
  }, 'sl-dlg');
}
async function slVerify(rel, sha) {
  const b = await slGetBytes(rel), h = await slSha(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  if (h !== sha) throw new Error('파일이 올린 때와 다릅니다. 처리하지 않았습니다');
  return b;
}
async function slApprove(r, my, mail, note) {
  await slVerify(r.file.path, r.file.orig);
  const srv = await slLog(r.id, 'approve', r.file.orig), st = slStamp();
  const x2 = await slSave((d) => {
    const x = d.reqs.find((y) => y.id === r.id), s = x?.line[my.i];
    if (!x || !s || !isMe(s.who) || s.st !== 'wait' || slStatus(x) === 'rej') throw new Error('이미 처리된 요청입니다');
    Object.assign(s, { st: 'done', at: srv?.at || st.at, srv: srv?.id || null, mfa: srv?.mfa ?? (G.lastAuth?.mfa ?? null) }, note ? { note } : {});
    return x;
  });
  toast('승인했습니다');
  await slNotify(x2, 'next', { mail });
}
async function slRejectDo(r, my, why, mail) {
  const srv = await slLog(r.id, 'reject', r.file.orig), st = slStamp();
  await slSave((d) => { const x = d.reqs.find((y) => y.id === r.id), s = x?.line[my.i]; if (!x || !s || !isMe(s.who) || s.st !== 'wait') throw new Error('이미 처리된 요청입니다'); Object.assign(s, { st: 'rej', at: srv?.at || st.at, note: why, srv: srv?.id || null }); });
  toast('반려했습니다');
  await slNotify(r, 'rej', { mail });
}
// ---------- 새 방식(12/09): 공동 서명은 본인 이미지 사본만 붙이고, 최종 승인 때 한 번에 날인본 ----------
async function slCosign2(r, my, mail, note) {
  await slVerify(r.file.path, r.file.orig);
  const me = slMe(), dir = `${SL_DIR}/${r.id}`, add = [], at0 = new Date().toISOString();
  for (const t of [...new Set(r.marks.filter((m) => isMe(m.who)).map((m) => m.t))]) {
    let b; try { b = await slImgBytes(t); } catch (e) { throw new Error(e.status === 404 ? `내 도장에서 ${t === 'stamp' ? '사용인감' : '서명'} 이미지를 먼저 등록해 주세요` : e.message); }
    const path = `${dir}/${t === 'stamp' ? '도장' : '서명'}-${mailId(me)}.png`;
    await slPut(path, new Blob([b], { type: 'image/png' }), 'image/png', 'replace');
    add.push({ who: me, t, path, sha: await slSha(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), by: me, at: at0 });
  }
  const srv = await slLog(r.id, 'approve', r.file.orig), st = slStamp();
  const x2 = await slSave((d) => {
    const x = d.reqs.find((y) => y.id === r.id), s = x?.line[my.i];
    if (!x || !s || !isMe(s.who) || s.st !== 'wait' || ['rej', 'cancel', 'done'].includes(slStatus(x))) throw new Error('이미 처리된 요청입니다');
    Object.assign(s, { st: 'done', at: srv?.at || st.at, srv: srv?.id || null, mfa: srv?.mfa ?? (G.lastAuth?.mfa ?? null) }, note ? { note } : {});
    x.imgs = [...(x.imgs || []).filter((y) => !(mailId(y.who) === mailId(me) && add.some((a) => a.t === y.t))), ...add];
    return x;
  });
  toast('서명했습니다');
  await slNotify(x2, 'next', { mail }); // 이미 알린 결재자는 서버가 거름
}
// 최종 승인: 승인 기록(서버 시각, 2단계 인증) → 원본에 붙은 이미지를 얹고 감사 기록 쪽을 더한 날인본 → 저장, 대장 번호, 날인본 해시 기록 → 기안자에게 메일과 폰 알림
async function slFinal2(r0, my0, mail, note) {
  await slLoad(true);
  const r = slFind(r0.id), my = r && slMyStep(r);
  if (!r || !my || my.s.role !== 'sign' || r.signed || r.approved) throw new Error('이미 처리된 요청입니다');
  if (slNoSeal(r)) return slFinalApv(r, my, mail, note);
  const orig = await slVerify(r.file.path, r.file.orig);
  const ims = {}, nms = r.marks.filter((m) => m.t === 'name');
  if (nms.length) {
    const no = nms.find((m) => mailId(m.who) !== mailId(my.s.who) && !slNmStep(r, m.who)); // 승인하지 않은 사람 이름은 찍지 않음
    if (no) throw new Error(`${slName(no.who)} 승인 기록이 없어 서명을 넣을 수 없습니다`);
    await slNmFont();
  }
  for (const m of r.marks) {
    const im = slImgOf(r, m), k = `${mailId(m.who)}|${m.t}`;
    if (ims[k] || m.t === 'name') continue;
    if (!im) throw new Error(`${slIsSeal(m) ? '사용인감' : `${slName(m.who)} ${SL_MK[m.t]}`} 이미지가 요청에 없습니다`);
    const b = await slVerify(im.path, im.sha).catch(() => { throw new Error('붙인 이미지가 결재 요청 때와 다릅니다. 처리하지 않았습니다'); });
    ims[k] = b;
  }
  const srvA = await slLog(r.id, 'approve', r.file.orig);
  const at = srvA?.at || new Date().toISOString(), meta = { at, mfa: srvA?.mfa ?? (G.lastAuth?.mfa ?? null), srv: srvA?.id || null };
  for (const m of nms) ims[`${mailId(m.who)}|name`] ||= await slNmPng(m.who, mailId(m.who) === mailId(my.s.who) ? at : slNmStep(r, m.who).at);
  const out = await slStampPdf(r, orig, r.marks, my.s, true, meta, async (m) => ims[`${mailId(m.who)}|${m.t}`]);
  const sha = await slSha(out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength));
  const rel = `${SL_DIR}/${r.id}/날인본.pdf`;
  await slPut(rel, new Blob([out], { type: 'application/pdf' }), 'application/pdf', 'replace');
  const srvS = await slLog(r.id, 'sign', r.file.orig, sha);
  let x2;
  try {
    x2 = await slSave((d) => {
      const x = d.reqs.find((y) => y.id === r.id), s = x?.line[my.i];
      if (!x || !s || !isMe(s.who) || s.st !== 'wait' || x.signed || ['rej', 'cancel'].includes(slStatus(x))) throw new Error('이미 처리된 요청입니다');
      Object.assign(s, { st: 'done', at, srv: meta.srv, mfa: meta.mfa }, note ? { note } : {});
      let b = d.book.find((y) => y.req === x.id);
      if (!b) { b = { no: slNextNo(d, today()), kind: 'e', req: x.id, wby: s.who, wat: at }; d.book.push(b); }
      const seal = [...new Set(x.marks.map((m) => (slIsSeal(m) ? '사용인감(전자)' : m.t === 'name' ? '이름 서명(전자)' : `전자 ${SL_MK[m.t]}`)))].join(', ');
      Object.assign(b, { date: today(), title: x.title, party: x.party, seal, reqBy: x.by, appBy: s.who, sealBy: [...new Set([...(x.imgs || []).map((y) => slName(y.by)), ...(x.imgs?.length ? [] : x.marks.map((m) => slName(m.who)))])].join(', '), sha });
      x.signed = { path: rel, sha, size: out.byteLength, at, by: s.who, no: b.no, srv: srvS?.id || null };
      return x;
    });
  } catch (e) { G.del(slUrl(rel)).catch(() => {}); throw e; }
  // 12/09 문서함: 고른 폴더가 요청 폴더와 다르면 날인본을 거기에도 한 부(같은 이름이 있으면 이름 뒤에 번호)
  if (x2.box && slBoxPath(x2) !== `${SL_DIR}/${x2.id}`) {
    try {
      const cp = await slPut(`${slBoxPath(x2)}/${slSafeName(x2.title)}_날인본.pdf`, new Blob([out], { type: 'application/pdf' }), 'application/pdf', 'rename');
      const cpath = `${slBoxPath(x2)}/${cp?.name || `${slSafeName(x2.title)}_날인본.pdf`}`;
      x2 = await slSave((d) => { const x = d.reqs.find((y) => y.id === r.id); if (x?.signed) x.signed.copy = cpath; return x; });
    } catch (e) { toast(`문서함 복사 실패: ${errShow(e.message)}`); }
  }
  let sendErr = '';
  try { x2 = await slSendSave(x2, out); } catch (e) { sendErr = errShow(e.message); }
  toast(`승인했습니다. 날인본 ${x2.signed.no}${sendErr ? `, 송부용 실패: ${sendErr}` : ''}`);
  slXlSync().catch(() => {}); // 엑셀 전자서명대장에 한 줄. 못 적으면 다음 승인이나 기록을 열 때 채움
  await slNotify(x2, 'done', { mail });
}
/* 승인만(12/15): 승인 기록(서버 시각, 2단계 인증) → 감사 기록 한 쪽 PDF 저장 → 대장 번호(날인 '승인만', 해시는 원본) → 기안자에게 메일과 폰 알림.
   날인본과 송부용은 만들지 않음. 문서함을 따로 골랐으면 원본과 감사 기록을 거기에도 한 부씩 */
async function slFinalApv(r, my, mail, note) {
  const ob = await slVerify(r.file.path, r.file.orig);
  const srvA = await slLog(r.id, 'approve', r.file.orig);
  const at = srvA?.at || new Date().toISOString(), meta = { at, mfa: srvA?.mfa ?? (G.lastAuth?.mfa ?? null), srv: srvA?.id || null };
  const out = await slAuditPdf(r, my.s, meta);
  const sha = await slSha(out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength));
  const rel = `${SL_DIR}/${r.id}/감사기록.pdf`;
  await slPut(rel, new Blob([out], { type: 'application/pdf' }), 'application/pdf', 'replace');
  let x2;
  try {
    x2 = await slSave((d) => {
      const x = d.reqs.find((y) => y.id === r.id), s = x?.line[my.i];
      if (!x || !s || !isMe(s.who) || s.st !== 'wait' || x.signed || x.approved || ['rej', 'cancel'].includes(slStatus(x))) throw new Error('이미 처리된 요청입니다');
      Object.assign(s, { st: 'done', at, srv: meta.srv, mfa: meta.mfa }, note ? { note } : {});
      let no = ''; // 12/16 지출결의서는 날인이 아니라 날인 대장에 안 올림
      if (!slIsCard(x.kind)) {
        let b = d.book.find((y) => y.req === x.id);
        if (!b) { b = { no: slNextNo(d, today()), kind: x.phys ? 'p' : 'e', req: x.id, wby: s.who, wat: at }; d.book.push(b); }
        Object.assign(b, { date: today(), title: x.title, party: x.party, seal: '승인만', reqBy: x.by, appBy: s.who, sealBy: '', sha: x.file.orig });
        if (x.phys) Object.assign(b, { date: '', purpose: x.purpose, seal: x.phys.seal, docs: x.phys.docs, memo: '', ret: { st: false } }); // 12/22 찍기 전이라 날짜 없음(날인 대기)
        no = b.no;
      }
      x.approved = { at, by: s.who, no, srv: meta.srv, audit: { path: rel, sha, size: out.byteLength } };
      return x;
    });
  } catch (e) { G.del(slUrl(rel)).catch(() => {}); throw e; }
  if (x2.box && slBoxPath(x2) !== `${SL_DIR}/${x2.id}`) {
    try {
      const nm = slSafeName(x2.title), dir = slBoxPath(x2);
      const c1 = await slPut(`${dir}/${nm}.pdf`, new Blob([ob], { type: 'application/pdf' }), 'application/pdf', 'rename');
      const c2 = await slPut(`${dir}/${nm}_감사기록.pdf`, new Blob([out], { type: 'application/pdf' }), 'application/pdf', 'rename');
      const p1 = `${dir}/${c1?.name || `${nm}.pdf`}`, p2 = `${dir}/${c2?.name || `${nm}_감사기록.pdf`}`;
      x2 = await slSave((d) => { const x = d.reqs.find((y) => y.id === r.id); if (x?.approved) { x.approved.copy = p1; x.approved.audit.copy = p2; } return x; });
    } catch (e) { toast(`문서함 복사 실패: ${errShow(e.message)}`); }
  }
  toast(x2.approved.no ? `승인했습니다. 대장 ${x2.approved.no}` : '승인했습니다');
  if (x2.approved.no && !x2.phys) slXlSync().catch(() => {});
  await slNotify(x2, 'done', { mail });
}
async function slSign(r0, my0, mail, note) {
  for (let tries = 0; tries < 3; tries++) {
    if (tries) await slLoad(true);
    const r = slFind(r0.id), my = r && slMyStep(r);
    if (!r || !my || my.s.role === 'review') throw new Error('이미 처리된 요청입니다');
    const final = my.s.role === 'sign';
    const base = r.work ? { path: r.work.path, sha: r.work.sha } : { path: r.file.path, sha: r.file.orig };
    if (r.work) await slVerify(r.file.path, r.file.orig); // 원본도 그대로인지
    const baseBytes = await slVerify(base.path, base.sha);
    const mine = r.marks.filter((m) => isMe(m.who));
    const at = new Date().toISOString(), meta = { at, mfa: G.lastAuth?.mfa ?? null, srv: null };
    const out = await slStampPdf(r, baseBytes, mine, my.s, final, meta);
    const sha = await slSha(out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength));
    if (final && !(await slPreview(out, r))) return false;
    const n = (r.work?.n || 0) + 1, rel = final ? `${SL_DIR}/${r.id}/날인본.pdf` : `${SL_DIR}/${r.id}/단계본-${n}.pdf`;
    try { await slPut(rel, new Blob([out], { type: 'application/pdf' })); } catch (e) { if (e.status === 409 && !final) continue; throw e; }
    const srv = await slLog(r.id, 'sign', r.file.orig, sha);
    const RACE = '__race';
    try {
      const x2 = await slSave((d) => {
        const x = d.reqs.find((y) => y.id === r.id), s = x?.line[my.i];
        if (!x || !s || !isMe(s.who) || s.st !== 'wait' || ['rej', 'cancel'].includes(slStatus(x))) throw new Error('이미 처리된 요청입니다');
        if ((x.work?.sha || x.file.orig) !== base.sha) throw new Error(RACE);
        Object.assign(s, { st: 'done', at: srv?.at || at, srv: srv?.id || null, mfa: srv?.mfa ?? meta.mfa }, note ? { note } : {});
        x.work = { path: rel, sha, n };
        if (final) {
          let b = d.book.find((y) => y.req === x.id);
          if (!b) { b = { no: slNextNo(d, today()), kind: 'e', req: x.id, wby: s.who, wat: at }; d.book.push(b); }
          const kinds = [...new Set(x.marks.map((m) => m.t))].map((t) => `전자 ${SL_MK[t]}`).join(', ');
          Object.assign(b, { date: today(), title: x.title, party: x.party, seal: kinds, reqBy: x.by, appBy: s.who, sealBy: [...new Set(x.marks.map((m) => slName(m.who)))].join(', '), sha });
          x.signed = { path: rel, sha, size: out.byteLength, at, by: s.who, no: b.no };
        }
        return x;
      });
      let y2 = x2, sendErr = '';
      if (final) { try { y2 = await slSendSave(x2, out); } catch (e2) { sendErr = errShow(e2.message); } }
      toast(final ? `날인본을 만들었습니다 (${x2.signed.no})${sendErr ? `, 송부용 실패: ${sendErr}` : ''}` : '서명했습니다');
      await slNotify(y2, final ? 'done' : 'next', { mail });
      return true;
    } catch (e) {
      if (e.message !== RACE) { G.del(slUrl(rel)).catch(() => {}); throw e; }
      G.del(slUrl(rel)).catch(() => {});
    }
  }
  throw new Error('다른 분이 동시에 서명하고 있습니다. 잠시 후 다시 해 주세요');
}
// 최종 날인 전 날인본 미리보기(확정해야 올라감)
function slPreview(bytes, r) {
  return new Promise((res) => {
    let done = false, off = null;
    const close = openSheet(`<h3>날인본 확인</h3><div class="sl-kv"><span>문서</span><b>${esc(r.title)}</b><span>쪽수</span><b>${r.file.pages + 1}쪽</b></div>
      <div class="sl-pv"></div>
      <div class="sl-foot"><button type="button" class="btn" data-no>취소</button><button type="button" class="btn primary" data-yes>확정</button></div>`, (el, cl) => {
      el.querySelector('[data-no]').onclick = () => { done = true; cl(); res(false); };
      el.querySelector('[data-yes]').onclick = () => { done = true; cl(); res(true); };
      off = pdfShow(el.querySelector('.sl-pv'), bytes, '날인본 미리보기');
    }, 'sl-wide');
    const obs = new MutationObserver(() => { if (!document.querySelector('.sl-pv')) { obs.disconnect(); off?.(); if (!done) res(false); } });
    obs.observe(document.body, { childList: true });
    void close;
  });
}

// ---------- 묶기(목록, 날인 대장, 내 도장, 기록) ----------
function slBind(b) {
  b.querySelectorAll('[data-slxs]').forEach((x) => x.addEventListener('click', () => { viewSet('seal.xs', x.dataset.slxs); slDraw(); }));
  b.querySelector('[data-slxo]')?.addEventListener('click', () => slBoxOpen(SL_XL));
  b.querySelector('[data-slxd]')?.addEventListener('click', () => slXlDown().catch((e) => toast(errShow(e.message))));
  b.querySelectorAll('[data-slbf]').forEach((x) => x.addEventListener('click', () => { viewSet('seal.bf', x.dataset.slbf); slDraw(); }));
  b.querySelector('[data-slk]')?.addEventListener('change', (e) => { viewSet('seal.k', e.target.value); slDraw(); });
  let qt = 0;
  b.querySelectorAll('.sl-q').forEach((inp) => inp.addEventListener('input', () => { if (inp.dataset.composing) return; clearTimeout(qt); qt = setTimeout(() => { viewSet(inp.matches('[data-bq]') ? 'seal.bq' : 'seal.q', inp.value); const pos = inp.selectionStart; slDraw(); const n = $('#sl-body').querySelector(inp.matches('[data-bq]') ? '.sl-q[data-bq]' : '.sl-q'); n?.focus(); n?.setSelectionRange(pos, pos); }, 150); }));
  b.querySelector('[data-sl-phys]')?.addEventListener('click', () => slPhysEdit(''));
  b.querySelector('[data-sl-chk]')?.addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) slCheckFile(f).catch((er) => toast(errShow(er.message))); });
  b.querySelectorAll('[data-slo]').forEach((tr) => tr.addEventListener('click', (e) => { if (e.target.closest('a')) return; slGo(tr.dataset.slo); }));
  b.querySelectorAll('[data-slb]').forEach((tr) => tr.addEventListener('click', () => { const x = SL.d.book.find((y) => y.no === tr.dataset.slb); if (!x) return; if (x.kind === 'e' && x.req && slFind(x.req)) slGo(x.req); else slPhysEdit(x.no); }));
  b.querySelectorAll('[data-imgup]').forEach((inp) => inp.addEventListener('change', () => { const f = inp.files[0]; inp.value = ''; if (!f) return; if (f.size > 10 * 1024 * 1024) return toast('10MB 넘는 이미지는 올릴 수 없습니다'); const rd = new FileReader(); rd.onload = () => slImgSave(inp.dataset.imgup, rd.result, false); rd.readAsDataURL(f); }));
  b.querySelector('[data-imgdraw]')?.addEventListener('click', slDrawPad);
  b.querySelectorAll('[data-imgdel]').forEach((x) => x.addEventListener('click', async () => {
    if (!confirm('이미지를 지울까요?')) return;
    try { await G.del(slImgUrl(x.dataset.imgdel)); SL.imgAt = 0; slDraw(); toast('지웠습니다'); } catch (e) { toast(errShow(e.message)); }
  }));
}
navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data?.type === 'go' && typeof e.data.hash === 'string' && /^#seal(\/[A-Za-z0-9-]+)?$/.test(e.data.hash)) location.hash = e.data.hash; });
document.addEventListener('visibilitychange', () => { if (!document.hidden && S && slAllowed()) slBadge(); });

TAB_INFO.seal = {
  title: '전자서명',
  rows: [
    ['왼쪽 메뉴', ['작성하기: 날인 요청 쓰기', '대기: 지금 내 차례', '예정: 결재선에 있고 아직 차례 전', '진행: 내가 올렸거나 이미 처리했고 아직 안 끝난 요청', '완료, 반려, 참조, 전체: 문서함', '임시저장: 결재 요청 전에 저장한 내 문서, 나만 보임', '구분: 그 요청에서 내 역할(기안, 승인, 서명, 참조)']],
    ['작성하기', ['기본 설정: 문서 종류, 상대방, 용도, 모회사 거래, 결재 방식, 문서함', '결재선: 기안, 승인, 최종 승인(배청준 대표 고정), 공동 서명이면 서명 행', '참조: 결재 차례 없이 보고 알림만 받음, 유선열 대표 기안이면 탁지원 자동', '별첨: PDF 끌어다 놓기, 첨부 추가', '사용인감 자리: 내 도장의 사용인감이 그 자리에 얹힘, 결재 요청 때 요청에 붙음', '임시저장: 결재선 알림 없이 저장, 다시 열어 고친 뒤 결재 요청', '결재 방식: 순차 결재(승인 뒤 최종 승인), 승인만(날인 자리 없이 승인), 공동 서명(서명자 전원 뒤 최종 승인)', '실물 날인: 법인인감처럼 실제 도장을 찍는 문서를 찍기 전에 결재, 직인 자리와 이미지 없음, 문서마다 날인 부수와 인감증명서 부수', '등기, GP 등록, 은행과 관공서 서류는 실물 날인만', '엑셀 날인 예정 불러오기: 인감대장 비고가 날인 예정인 줄을 문서 목록으로', '승인만: 외부 전자계약처럼 이미 서명한 문서의 대표님 승인용, 사용인감 사본 안 붙음', '문서함: 팀 파일함 폴더 고르기나 경로 붙여 넣기, 비우면 _웍스/날인/문서 번호']],
    ['문서 보기', ['머리 표: 문서 종류, 문서 번호, 기안 부서, 기안자, 보존 연한, 문서함, 기안 일시, 완료 일시', '문서함: 누르면 SharePoint 폴더가 새 탭으로', '본문: PDF에 사용인감을 얹은 모습', '승인 전: 미리보기만, 날인본 없음', '결재란: 직위, 도장(승인, 서명, 반려)과 날짜, 이름', '내 차례면 내 칸의 결재 단추로 승인이나 서명, 반려와 의견(300자)', '승인과 서명 직전 다시 로그인', '의견: 결재선에 있는 사람이면 차례, 완료, 반려와 상관없이 등록, 본인 의견만 삭제, 다른 사람에게 메일과 폰 알림', '답글: 의견과 결재 의견마다 답글 단추, 그 의견을 쓴 사람에게 메일과 폰 알림, 답글이 달린 의견은 삭제 안 됨', '이력: 사람, 시각, 처리', '기안복사: 내가 올린 요청을 같은 내용으로 새로 작성']],
    ['날인본', ['최종 승인 때 만들어짐, 대장 번호 부여', '요청 폴더에 저장, 문서함을 따로 골랐으면 그 폴더에도 한 부', '기안자에게 메일과 폰 알림', '끝에 감사 기록 한 쪽: 원본 SHA-256, 결재 이력, 서버 기록 시각, 다시 로그인과 2단계 인증 여부', '날인본 SHA-256은 날인 대장과 웍스 서버 기록', '송부용: 감사 기록 쪽과 웍스 표시를 뺀 상대방 발송본, 날인본과 같은 폴더에 함께 저장', '송부용이 없는 문서는 문서 보기의 송부용 만들기']],
    ['승인만', ['최종 승인 때 날인본, 송부용 없이 감사 기록 한 쪽(감사기록.pdf)만 저장, 대장 번호 부여', '원본은 그대로, 문서함을 따로 골랐으면 원본과 감사 기록을 그 폴더에도 한 부씩', '대장 날인 칸 승인만, 해시는 원본', '기안자에게 메일과 폰 알림']],
    ['법인카드 지출결의서', ['문서 종류에서 고르면 PDF 대신 카드, 사용일, 사용처, 계정과목, 사용 목적, 지출 내역 칸', '카드: 목록에서 고르면 본문에 사용카드 법인(카드사) 끝 4자리', '카드 관리: 별칭, 카드사, 끝 4자리만 저장, 세 분 누구나 고침', '지출 내역: 구매 내역 또는 단가 × 인원, 복리후생비와 접대비를 고르면 단가 × 인원으로', '단가 × 인원: 참석자 이름을 넣으면 인원과 금액 자동, 이름 단추로 우리 회사 참석자 넣고 빼기, 소속 추가로 외부 참석자', '구매 내역: 품명, 수량, 단가, 금액은 자동 계산, 과세면 공급가액과 부가세를 합계에서 나눔', '증빙: 영수증, 카드 전표 첨부', '결재 방식은 승인만 고정, 임시저장과 결재 요청 때 칸 내용으로 원본 PDF 한 쪽을 만듦', '보존 연한 5년, 최종 승인해도 날인 대장에는 안 올라감']],
    ['날인 대장', ['실물과 전자 날인 한 번호 체계(연도-순번)', '날인 대기: 실물 날인 결재가 끝나고 아직 안 찍은 문서', '실물 날인: 찍은 뒤 줄을 눌러 날인일, 날인자, 부수, 금고 반납 기록, 엑셀 인감대장에 문서마다 한 줄', '엑셀에 날인 예정으로 적어 둔 같은 문서명 줄이 있으면 그 줄을 채움', '엑셀 열기, 엑셀 받기: 공용 폴더 인감계 엑셀', '파일로 확인: 받은 PDF의 SHA-256을 원본, 날인본, 서버 기록과 대조']],
    ['기록', ['공용 폴더 00. 회사 공통자료/02. 인감 관리의 인감계 엑셀에 있는 전자서명, 사용인감, 법인인감 대장', '전자서명: 최종 승인되면 엑셀 전자서명대장 시트에 자동으로 한 줄', '사용인감, 법인인감: 실물 날인 기록이 자동으로 한 줄(비고 앞 웍스 번호), 엑셀에 직접 적은 줄은 그대로', '엑셀 열기: 새 탭에서 엑셀 파일']],
    ['내 도장', ['본인 OneDrive SPACE WORKS/seal에 저장, 다른 사람은 못 읽음', '유선열 대표 사용인감: 팀 파일함 _웍스/날인/회사 사용인감.png', '결재 요청 때 사본이 그 요청 폴더에 붙음', '사용인감 이미지만 등록, 법인인감 이미지는 올리지 않음']],
    ['문서 종류별', { table: [['문서', '안내'], ...SL_KINDS.filter((k) => k.note).map((k) => [k.n, k.note]), ['공통', SL_COMMON]] }],
  ],
};
