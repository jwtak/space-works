/* SPACE WORKS — 딜소싱 › 상장 준비·펀드 만기(옛 매각희망·FI 회수·구주 매물, 11/25부터 VC 앵글과 PE 앵글)·입찰딜 = 딜레이더
   매일 09:10 PC 작업(05. 딜소싱\_자동화\딜레이더\run_radar.py)이 회사 OneDrive SPACE WORKS/data/ 에
   yesim.json·sell.json·bids.json 을 올린다(이 화면은 읽기만, 형식은 딜레이더\CONTRACT.md).
   컨택 상태·메모는 세 탭이 data/radar_marks.json 하나를 같이 쓴다(key = yesim:<id> · sell:<id> · bids:<id>, 탁지원·대표님 두 분 편집 공유).
   예심청구 화면의 주관사 선정 회사(yesim.json mandates, id = mandate:<정규화 이름>)는 key·파이프라인 ref = yesim:mandate:<정규화 이름>, 팩트시트 요청일은 그 항목의 fs.
   관심 없음(fav.js, 사람별 favs.json)은 같은 key(rdKey)로 세 탭 목록에서 떼어 맨 아래 접힌 묶음(fvSkipTail)으로 보낸다. 옛 '가리기'(radar_marks hide)는 2026-11-21에 없앴고 남은 hide 값은 읽지 않는다.
   진입: renderYesim(host) · renderSell(host) · renderBids(host) — host 안에만 그린다. 다른 화면에서 한 건을 펼쳐 열 때: radarFocus(ref).
   app.js 전역($, esc, pad, ymd, parse, today, addDays, diffDays, md, ico, toast, G)과 graph.js 의 STORE, ipo.css 클래스를 쓴다.
   엑셀은 ipo.js 의 ipoDownload(통합 엑셀), 파이프라인은 pipeline.js 의 pipeAdd·pipeHas·pipeLoad(있을 때만 버튼이 보인다). */

const RD_STATUS = ['미접촉', '연락함', '미팅', '보류', '검토 완료'];
const RD_DONE = RD_STATUS[4];
// 검토 완료는 제자리에서 진한 회색 행(.ct-done), 연락함·미팅·보류만 맨 아래 '컨택한 곳'으로(사용자 2026-11-16)
const rdLowSt = (st) => st !== RD_STATUS[0] && st !== RD_DONE;
const rdDoneCls = (st) => (st === RD_DONE ? ' ct-done' : '');
const RD_TTL = 5 * 60000;
const RD_TAB = {
  yesim: { file: 'data/yesim.json', label: '상장 준비', unit: '곳' },
  sell: { file: 'data/sell.json', label: '펀드 만기', unit: '건' }, // 11/17 매각희망 → FI 회수, 11/18 구주 매물, 11/25 펀드 만기(주소 #deals/sell·키 sell은 그대로)
  bids: { file: 'data/bids.json', label: '입찰딜', unit: '건' },
};
// 펀드 만기 두 보기(2026-11-25 사용자 "구주 매물을 펀드 만기로 수정한 다음 VC 앵글, PE 앵글로 나눠서"). VC 앵글 = sell.json 전부(조합 만기·철회·뉴스),
// PE 앵글 = PE가 경영권을 인수한 지 3～7년 된 회사(딜레이더 sell_pe.py → data/sell_pe.json, CONTRACT.md). PE 행 id는 'pe:<고유번호>'라 컨택·파이프라인 키는 sell:pe:<…>
const RD_PE_FILE = 'data/sell_pe.json';
// 공동 투자(2026-11-25 사용자 "이름 있는 SV인베 등등 해서 2군데가 동시 투자한 기업 있으면 볼 수 있게", 같은 날 "시리즈A 완료하면 시리즈B 라운드니까"로 시리즈A 이상) =
// 주요 투자사 목록(딜레이더 major_investors.json)의 VC·PE 두 곳 이상이 라운드나 주주 명단에 같이 있는 시리즈A 이상 비상장사(co_invest.py → data/co_invest.json). 행 id 'co:<고유번호>', 컨택 키 sell:co:<…>
const RD_CO_FILE = 'data/co_invest.json';
// 조기 신호·운용사별(2026-12-24): 조합 만기보다 먼저 오는 구주 신호(딜레이더 sell_early.py → data/sell_early.json). 행 id 'er:<고유번호>'.
// 운용사별은 같은 목록을 운용사로 묶은 것(파일 따로 없음), 행 id 'gp:<운용사>'. 컨택 키는 sell:er:<…>, sell:gp:<…>
const RD_ER_FILE = 'data/sell_early.json';
const RD_ANG = [['er', '조기 신호'], ['gp', '운용사별'], ['vc', 'VC 앵글'], ['pe', 'PE 앵글'], ['co', '공동 투자']];
const rdIsEr = (id) => String(id).startsWith('er:');
const rdIsGp = (id) => String(id).startsWith('gp:');
const RD_ER_K = [['', '전체'], ['모집', '모집 중'], ['라운드', '라운드 직후'], ['주주', '주주 변동'], ['지연', '상장 지연'], ['4년', '4년 넘은 조합']];
const RD_ER_KL = Object.fromEntries(RD_ER_K);
const RD_ER_HOT = '<span class="rd-fs-tag">지금 연락</span>'; // 모집 기사나 라운드 마감이 3개월 안(sell_early.py hot)
const RD_ER_OK = [['', '전체'], ['1', '매출 100억 이상 흑자']];
const RD_ER_MUL = [['', '전체'], ['1', '2개 이상']];
const RD_GP_AGAIN = 90; // 운용사는 분기마다 다시 물으므로 연락한 지 이 날수가 지나면 '컨택한 곳'에서 위로 올림
const rdIsPe = (id) => String(id).startsWith('pe:');
const rdIsCo = (id) => String(id).startsWith('co:');
const RD_CO_STG = [['', '전체'], ['a', '시리즈A'], ['b', '시리즈B'], ['c', '시리즈C 이상'], ['est', '추정']];
const RD_CO_SAME = [['', '전체'], ['1', '같은 라운드']];
const RD_CO_VC = [['', '전체'], ['1', '2곳 이상']]; // VC 앵글·투자 라운드의 '주요 투자사' 필터
const rdCoStg = (x) => (x.est ? 'est' : x.stageN == null ? '' : x.stageN >= 3 ? 'c' : x.stageN === 2 ? 'b' : 'a');
const RD_PE_F = [['all', '전체'], ['sig', '매각 신호'], ['hold', '보유 중'], ['check', '확인 필요'], ['done', '회수 끝']];
const RD_PE_ST = { hold: '보유 중', check: '확인 필요', done: '회수 끝' };
const RD_PE_YR = [['', '전체'], ['5', '5년 이상']];
const RD_PE_LST = [['', '전체'], ['n', '비상장'], ['y', '상장']];
const RD_YS_F = [['all', '전체'], ['mandate', '주관사 선정'], ['review', '심사 중'], ['ok', '승인'], ['drop', '철회·미승인'], ['new', '새 소식']];
// 재무 필터(최근 연도 기준): 매출·영업이익은 공용 슬라이더(filt.js ffOk, 2026-11-24). 고르면 재무가 없는 회사('확인 불가')는 '값 없음'을 켜야 남는다
// 주관사 필터(2026-11-15 사용자): 대표·공동 주관사 어느 쪽이든. 이름은 (주)·주식회사·띄어쓰기를 빼고 비교
const rdBrNorm = (n) => rdStr(n).replace(/\(주\)|㈜|주식회사/g, '').replace(/\s+/g, '');
const rdBrs = (x) => (x.mn ? [...x.lead, ...x.co] : rdSplit(x.broker)).map(rdBrNorm).filter(Boolean);
// 우주·방산 테마(space.js). 상장 준비 = 이름 + DART 업종 + 주요 제품(주관사 선정은 기사 한 줄·팩트시트 사업), 펀드 만기 VC 앵글 = 이름 + 조합 이름(회사 설명 칸이 없음)
const RD_SP_IN = {
  yesim: (x) => ({ name: x.name, names: [x.dartName], ind: x.sector, text: [x.product, x.line, x.fs?.biz, x.fs?.product] }),
  sell: (x) => ({ name: x.name, fund: [x.fund?.name, x.seller].filter(Boolean).join(' ') }),
  // 펀드 만기 PE 앵글·공동 투자: 스페이스테크 › 기업 › 딜에서만 거른다(원래 화면에는 테마 묶음이 없음)
  spe: (x) => ({ name: x.name, sector: x.sector === 'defense' ? '방산·항공우주' : '', text: [x.sub], fund: x.fund }),
  sco: (x) => ({ name: x.name, sector: x.sector, text: [x.line] }),
  ser: (x) => ({ name: x.name, sector: x.sector, ind: x.biz, text: [x.line], fund: x.holders.map((h) => h.fund).join(' ') }),
};
const rdSp = (tab, x) => (typeof spOf === 'function' && RD_SP_IN[tab] ? spOf(x, RD_SP_IN[tab]) : { sp: false, coi: false });
// 스페이스테크 › 기업 › 상장(spClsOk 우주 분류)·딜(spOnly 테마 우주·방산) 안이면 그 회사만. 목록, 요약 숫자, 칩·묶음 숫자가 같은 기준을 쓴다
const rdSpIn = (t, x) => (t !== 'yesim' || typeof spClsOk !== 'function' || spClsOk(x)) && !(typeof spOnly === 'function' && spOnly() && RD_SP_IN[t] && !rdSp(t, x).sp);
const rdSpB = (tab, x) => (typeof spBadge === 'function' ? spBadge(rdSp(tab, x)) : '');
// 테마 묶음 단추 옆 수: 상장 준비 = 청구 회사 + 청구 전 주관사 선정, 펀드 만기 = VC 앵글 전체 행
const rdSpN = (t) => { const d = rdS[t]?.data; if (!d) return null; const l = t === 'yesim' ? [...d.items, ...d.mandates.filter((m) => m.pre)] : d.items; return l.filter((x) => rdSp(t, x).sp).length; };
function rdFinOk(x, s) {
  if ((s.sp || (typeof spOnly === 'function' && spOnly())) && !rdSp('yesim', x).sp) return false; // spOnly: 스페이스테크 › 기업 › 딜
  if (typeof spClsOk === 'function' && !spClsOk(x)) return false; // 스페이스테크 › 기업 › 상장: 우주 분류 전업·겸업만
  if (s.br && !rdBrs(x).includes(s.br)) return false;
  if (!s.rev && !s.op) return true;
  const f = x.fy ? x.fin.years[x.fy] : null;
  return typeof ffOk !== 'function' || ffOk(s, { rev: f ? rdNum(f[0]) : null, op: f ? rdNum(f[1]) : null });
}
const RD_YS_SORT = [['filed', '청구일순'], ['decided', '결과일순'], ['rev', '매출순'], ['broker', '주관사순']];
const RD_YS_ORDER = ['주관사선정', '심사중', '승인', '상장', '미승인', '철회']; // 전체 보기 묶음 순서 = 진행 순서
const RD_KINDS = ['철회', '만기', '뉴스'];
// 펀드 만기 VC 앵글 실적 필터(2026-11-18 사용자 "후보 기준을 좁히지 말고 다 리스트업한 뒤 필터로"). 고르면 실적이 없는 회사는 빠진다
const RD_SELL_PROF = [['', '전체'], ['turn', '흑자 전환']]; // 흑자(영업이익 0억 이상)는 영업이익 슬라이더로
const RD_SELL_PRE = [['', '전체'], ['1', 'Pre-IPO 후보만']];
const RD_SELL_IPO = [['', '전체'], ['1', '있음']];
// 근거(2026-11-18 저녁, CONTRACT.md 만기 행 src·est): 감사보고서 근거만 = 기사 투자사로 이은 행·조합 추정 행 빼기
// 만기까지 남은 기간(2026-12-28): 구주는 만기 6개월쯤 전에는 물어야 해 5개월(150일)에서 1년 남은 조합이 문의 시기
const RD_SELL_ASK = [150, 365];
const rdExpK = (dd) => (dd < 0 ? 'past' : dd < RD_SELL_ASK[0] ? 'soon' : dd <= RD_SELL_ASK[1] ? 'ask' : 'far');
const RD_SELL_EXP = [['', '전체'], ['ask', '5개월에서 1년'], ['far', '1년 이상'], ['soon', '5개월 안'], ['past', '만기 지남']];
const RD_SELL_AUDIT = [['', '전체'], ['1', '감사보고서 근거만']];
const RD_STAGES = ['매각 추진', '주관사 선정', '예비입찰', '숏리스트', '본입찰', '우선협상', '계약', '무산', '공시 검토', '회생 M&A'];
const RD_FITS = ['상', '중']; // 하는 bids.json에 넣지 않음
const RD_BIDS_DONE = ['우선협상', '계약', '무산']; // 인수자가 정해졌거나 끝난 단계 — 목록 아래로

// 머리줄 ⓘ 설명(app.js infoOpen)
Object.assign(TAB_INFO, {
  'deals/yesim': { title: '상장 준비', asof: '기준 2026-11-09 · 규정 원문 대조: KRX 법무포털(rule.krx.co.kr) 현행 코스닥·유가증권 상장규정(2026.9.23 개정)·시행세칙(2026.10.2 개정), 금투협 인수업무규정(2025.9.3 시행). 실무 해석: 거래소 「2026 코스닥 상장심사 이해와 실무」(K26)·「2025 유가증권시장 상장심사 가이드북」(Y25). 통계는 언론·증권사 집계. \'판단\'이라고 쓴 곳은 자료가 아닌 해석입니다.', rows: [
    ['무엇인가', [
      '비상장 회사가 상장하려고 거래소에 상장예비심사를 신청한 것입니다. 청구 사실은 KIND에 공개되고, 청구서에 주주 구성과 재무가 들어 있습니다.',
      '청구하면 회사가 몇 달 안에 상장하겠다고 공식적으로 밝힌 것과 같습니다. 이 탭의 회사들은 상장 일정의 막바지에 있습니다.',
      '청구 전 단계인 주관사 선정도 함께 봅니다. 주관사 선정(기사로 확인) → 청구(심사 중) → 승인 순서로 진행됩니다. 신주 Pre-IPO는 주관사 선정부터 청구 전까지 가능하고, 청구 뒤에는 제3자배정 신주가 예심 효력 불인정 사유라 사실상 구주만 살 수 있습니다(코스닥 세칙 제13조①1호).',
      { table: [
        ['단계', '규정·실무', '근거'],
        ['대표주관계약', '지정감사 신청 때 상장 추진을 입증하는 서류(대표주관계약서, 이사회 의사록 등)로 냄', 'K26 p.22'],
        ['지정감사', '결산일 3개월 전까지 금감원에 신청(12월 결산이면 9월 말)', 'K26 p.22(실무 안내)'],
        ['기술성평가', '결과를 통보받고 6개월 안에 예심을 신청해야 평가 효력 인정', '코스닥 세칙 제11조④'],
        ['예심', '결과 통지 기한 45영업일(연기 가능). 실제로는 60~120영업일이 흔함', '코스닥 규정 제6조④, K26 p.10'],
        ['승인 효력', '결과 통보 후 6개월 안에 상장신청을 하지 않으면 효력 불인정 사유. 거래소가 승인하면 6개월 안에서 연장', '코스닥 규정 제8조①5호'],
        ['청구~상장', '약 4개월(가이드북 안내치, 법정 기한 아님)', 'Y25 p.21'],
      ] },
    ]],
    ['왜 보나', [
      '청구한 뒤에는 신주 투자가 사실상 막힙니다. 예심 신청일부터 상장 전날까지 제3자배정으로 주식등을 발행하면 거래소가 예심 결과의 효력을 인정하지 않을 수 있습니다(코스닥 규정 제8조①7호·세칙 제13조①1호, 유가 규정 제23조①1호바목·세칙 제17조②1호). 자동 상실은 아니고 거래소 재량이지만, 신주 Pre-IPO는 청구 전에 끝나야 합니다.',
      '그래서 이 탭은 회사가 상장 일정의 어디에 있는지 보여 주는 지도이고, 실제 기회는 단계마다 다릅니다.',
      { table: [
        ['회사 단계', '현실적인 투자', '우리가 할 일'],
        ['주관사 선정 전후, 상장 1~2년 전', 'RCPS·CPS·CB·구주, 공모가 70% 리픽싱', '신주 Pre-IPO 검토(청구 전 신호)'],
        ['주관사 선정 후~청구 전', '막차 라운드, 증권사 PI, 자본잠식 해소용 증자', '잔여 라운드 확인'],
        ['청구 후~승인(심사 중)', '신주는 사실상 불가', '기존 FI 구주 매입 여지'],
        ['승인 후~상장', '공모 참여, 코너스톤(2026.11.13~)', '신규상장 탭에서 공모·블록딜 관점'],
        ['철회·연기 후', '밸류 리셋 라운드, FI 지분 세컨더리', '낮아진 밸류로 진입 검토'],
      ] },
      '판단: 회수 목표가 투자 후 1~1.5년이면 가장 맞는 진입 구간은 주관사 선정 이후~청구 직전입니다. 심사 중 구주는 상장까지 짧아 수익이 기간보다 할인 폭에서 나옵니다.',
    ]],
    ['어떻게 보나', [
      '필터: 전체, 주관사 선정, 심사 중, 승인, 철회·미승인, 새 소식(최근 상태가 바뀐 회사). 정렬: 청구일순, 결과일순, 매출순, 주관사순.',
      '전체는 진행 순서대로 주관사 선정 → 심사 중 → 승인 → 상장 → 미승인 → 철회로 묶어 보여 줍니다. 주관사순은 대표주관사별로 묶고, 많이 맡은 주관사가 위에 옵니다.',
      '주관사 선정은 주관사를 정했다는 기사가 난 청구 전 회사이고 선정일 최근순입니다. 이미 청구한 회사는 펼친 칸 \'진행\'에 주관사 선정일이 나옵니다.',
      '주관사 선정 회사는 가장 최근 상장 관련 기사가 1년 안이면 목록에 남습니다. 선정일이 1년 넘게 지났어도 후속 기사가 있으면 남고, 선정일 아래 기사 날짜가 그 마지막 기사일입니다. 기사는 2년 치까지 찾습니다.',
      '매출 칸과 재무 필터는 감사보고서 재무를 쓰고, 재무가 없으면 Pre-IPO 후보 판정에 쓴 실적(최근 두 해)으로 채웁니다.',
      '컨택 상태는 목록 맨 오른쪽 칸에서 바로 고릅니다. 이미 본 회사나 볼 필요 없는 회사는 같은 칸에서 \'관심 없음\'을 고릅니다. 목록 맨 아래 접힌 \'관심 없음\' 묶음으로 내려가고, 사람마다 따로 기억합니다. 다시 누르면 원래 자리로 돌아옵니다.',
      '회사를 펼치면 3개년 매출·영업이익·순이익, 주관사, 기술특례 여부, 주요 주주(VC·조합은 FI 표시), 대표 연락처, 관련 기사, KIND·DART 원문 링크가 나옵니다.',
      '목록 위 \'청구 전 신호\'는 아직 청구 전인데 기술성평가·주관사 선정·프리IPO·상장 추진 기사가 난 회사입니다. KIND 목록이나 주관사 선정 목록에 이미 있는 회사는 뺍니다.',
      '스팩과 재상장은 뺐습니다. 자료는 매일 09:10에 KIND·DART·딜 뉴스에서 새로 받습니다.',
    ]],
    ['그래서 할 일', [
      '매일: \'새 소식\'으로 새로 청구·승인·철회된 회사를 훑습니다.',
      '주관사 선정이나 청구 전 신호가 새로 뜨면 우선순위 1번입니다. 회사나 주관사 쪽에 라운드가 열려 있는지 확인합니다.',
      '더 볼 회사는 펼친 칸 맨 위 \'팩트시트 요청\'을 누릅니다. 요청은 매일 11:00·16:00에 처리되고, 만든 팩트시트는 그 칸과 팩트시트 탭 \'요청한 회사\'에서 봅니다.',
      '심사 중 회사: 주주 목록의 FI 조합을 보고, 그 조합이 펀드 만기 탭 \'만기\'에도 있으면 구주 매입을 제안합니다. 만기가 가까운 조합은 상장 뒤 락업과 블록딜 할인을 기다리기보다 지금 넘길 이유가 있습니다.',
      '철회 회사: 밸류를 낮춘 라운드나 FI 지분 세컨더리를 봅니다. 같은 회사가 펀드 만기 탭에 \'철회\'로도 뜹니다.',
      '승인 회사: 이 탭에서는 정리하고 신규상장 탭에서 공모·락업 관점으로 봅니다.',
      '연락하면 상태(연락함·미팅·보류)와 메모를 남기고, 진행할 딜은 \'파이프라인에 올리기\'로 넘깁니다. 대표님 두 분도 같은 기록을 봅니다.',
    ]],
    ['락업(의무보유)', '의무보유 규정, 거래소 가이드라인, 의무보유기간 통계와 사례는 시장동향 › Pre-IPO › 락업 칸에 있습니다.'],
    ['언제 사면 언제 팔 수 있나 (예시)', [
      '아래는 청구~상장 약 4개월을 가정한 계산입니다. 실제 심사가 길어지면 그만큼 늦어집니다.',
      { table: [
        ['진입', '락업', '팔 수 있는 때(투자 시점부터)'],
        ['청구 3개월 전 신주, 코스닥(벤처금융과 전문투자자가 아닌 곳)', '상장 후 6개월', '약 13개월'],
        ['청구 3개월 전 신주, 코스닥 PEF', '규정 1개월, 거래소 기준까지 3개월', '약 8개월, 거래소 기준이면 약 10개월'],
        ['청구 3개월 전 신주, 코스닥 대형법인 PEF', '규정상 없음', '약 7개월'],
        ['청구 3개월 전 신주, 유가증권', '발행일부터 1년(상장 후 최소 6개월)', '약 13개월'],
        ['청구 1년 넘게 전에 신주·CB', '최대주주 등이 아니면 1년 규정은 없음. 코스닥 벤처금융·전문투자자는 투자기간 2년 미만이면 1개월', '약 1년 4개월 이상'],
        ['상장 후 블록딜·장내', '규정상 없음', '바로'],
      ] },
    ]],
    ['락업을 줄이는 구조', [
      '청구 1년 전보다 먼저 들어갑니다. 신주·최대주주 구주에 걸리는 1년 규정 밖입니다(코스닥 벤처금융은 투자기간 2년 미만이면 1개월은 남음). 다만 상장까지 기간이 길어집니다.',
      'CB·BW로 들어갑니다. 코스닥은 사채를 산 날, 유가증권은 발행 시점이 기준이라 청구 1년 전보다 먼저 확보한 CB는 그 뒤 전환해도 신주 6개월 규정 대상이 아닙니다.',
      '코스닥 막차 라운드는 기관전용 PEF로 신주를 직접 받고 청구일까지 보유합니다. 6개월이 1개월로 줄어듭니다. 청구 전 6개월 안이면 거래소 기준으로 2개월이 더 붙어 보통 3개월입니다. 판단: 같은 막차라도 구주보다 신주가 유리합니다.',
      '코스닥 대형법인(자기자본 1,000억원 또는 기준시가총액 2,000억원 이상)에 들어갑니다. 규정상 벤처금융 1개월도 없고(디티에스는 자발적으로 3개월 확약), 최대주주가 아닌 FI의 구주를 사도 규정상 락업이 없습니다. 최대주주 쪽 구주는 6개월입니다.',
      '상장 뒤 블록딜로 삽니다. 의무보유는 없지만 공모가 대비 할인 여지가 줄어듭니다.',
    ]],
    ['막힌 길', [
      '청구 뒤 제3자배정 신주: 예심 결과 효력 불인정 사유입니다(거래소 재량, 주관사 의무인수분 제외).',
      '유가증권: 2025.7.10 이후 예심 신청분부터, 청구 전 1년 안에 제3자배정으로 받거나 최대주주 등에게서 산 지분은 공모 구주매출로 팔아도 의무보유가 면제되지 않습니다(유가 세칙 제21조②2호가목 삭제).',
      '코스닥: 투자기간 2년 미만 벤처금융 지분 중 의무보유 대상분은 구주매출을 허용하지 않습니다(거래소 심사 실무, K26 p.158).',
      '회사 명의의 원금·수익 보장 약정은 주주평등원칙 위반으로 무효입니다(대법원 2020.8.13 2018다236241). 보장이 필요하면 최대주주나 대표 개인이 지게 해야 합니다. 다만 차등 취급을 정당화할 특별한 사정이 있으면 사전동의권 등은 허용됩니다(대법원 2023.7.13 2021다293213).',
    ]],
    ['함께 알아둘 제도', [
      '주관사 지분 제한(금투협 인수업무규정 제6조·제15조): 증권사와 이해관계인이 합쳐 5% 이상이면 공동주관해야 하고, 단독 5% 또는 합산 10% 이상이면 주관할 수 없습니다(중소·벤처·일부 중견·신성장 기업은 10%·10%·15%). 예심 신청 전에 취득하고 상장일부터 6개월 의무보유를 확약한 지분은 계산에서 빠집니다. 창투조합·신기술조합 등 펀드 지분은 출자비율만큼만 출자자 지분으로 봅니다. 판단: 우리 펀드 LP에 증권사가 있으면 그 증권사가 포트폴리오사 주관을 맡을 수 있는지에 영향을 줍니다.',
      '코너스톤투자자 제도(개정 자본시장법 2026.11.13 시행 예정, 시행령 11.3 국무회의 의결, 11월 중 공포 예정): 배정분의 50%는 6개월, 30%는 8개월, 20%는 10개월 보호예수. 대주주·특수관계인 등 이해관계 있는 기관은 참여할 수 없습니다. 배정 한도는 잔여 기관 배정물량 기준 코스피 전체 20%·개별 10%, 코스닥 전체 30%·개별 20%입니다. 참여하려면 사전수요예측 자격에 더해 사전 청약 물량의 20배 이상 자기자본(고유재산으로 참여) 또는 위탁재산(위탁재산으로 참여)이 있어야 합니다(금융위 보도자료 기준).',
      '사전수요예측(코너스톤과 같은 2026.11.13 시행 예정): 희망 공모가 밴드를 정하기 전에 주관사가 기관투자자 수요를 미리 파악하는 절차입니다. 주관사는 참여 기관과 비밀유지계약을 맺고 정보 제공 일시·상대방·내용을 기록해야 합니다. 일반 사모운용사·투자일임업자는 총 위탁재산 300억원 이상이어야 참여할 수 있습니다(금융위 2026.7.30 입법예고 기준).',
      '중복상장 규제(2026.8.3 시행): 상장사 자회사 상장은 원칙 금지, 예외 허용입니다. 물적분할·영업양도·현물출자로 세운 자회사는 모회사 주주 동의가 필수이고, 그 밖의 자회사는 동의를 받으면 주주보호 노력을 한 것으로 추정합니다. FI 회수만을 위한 상장은 심사에서 불리하게 작용할 수 있습니다(가이드라인 해석).',
      'AI·에너지·우주 업종별 질적심사기준(2025.12.31 시행, 코스닥 세칙 별표7): 우주는 위성·발사체 및 구성부품 제조, 지상국, 위성서비스 기업 중 거래소가 인정한 곳에 적용합니다. 별도 특례 트랙이 아니라 심사기준입니다.',
      '기술평가 개편 추진(거래소 2026.10.19 설명회, 보도 기준): 기술모듈 4개→7개(반도체 설계·IP, 사이버보안, 우주항공, 로보틱스 신설), 12월 운영지침 개정, 2027년 2분기 이후 적용 예정. 의무보유·예심 기간은 바뀌지 않습니다.',
      '2026.7.2 이후 예심 신청분부터: 기술성장기업이 상장 후 5년 안에 사업목적을 바꾸면 상장적격성 실질심사 사유가 되고, 특례상장기업의 매출·손실 관리종목 면제는 기업가치 제고 계획을 공시해야 받습니다.',
      '벤처투자법 개정(2027.3.30 시행, 시행 후 새로 맺는 계약부터): 벤처투자조합 운용사가 맺는 계약에서 IPO 실패를 이유로 시행령 범위를 넘는 가격조정 등을 무효로 합니다. 표준계약서 IPO 조항 완화는 법과 별개로 2026.6.30 나온 권고안입니다. 판단: 기관전용 PEF는 법문상 적용 대상이 아닙니다.',
    ]],
    ['시장 숫자', [
      '2024년 코스닥 예심 청구 102곳 중 34곳이 자진 철회했습니다(언론 집계). 2025년~2026년 상반기 철회·미승인 기업의 83%가 실적 관련 이슈였습니다(삼정KPMG). 심사 중 회사라도 상장이 확정된 것은 아닙니다.',
      '2026년 하반기 코스닥 예심을 통과한 39곳의 평균 심사 기간은 63.8영업일로, 상반기 24곳의 78.5영업일보다 14.7영업일 줄었습니다(거래소 자료, CBC뉴스 2026.11.5 보도).',
      '2026년 상반기 신규상장 17곳(공모 규모 -48.7%) 중 13곳이 공모가를 밑돌았습니다(신영증권 집계, 6/30 종가 기준).',
      '공모가가 Pre-IPO 단가보다 낮았던 사례: 지아이이노베이션 -64%, 오가노이드사이언스 -31%.',
    ]],
    ['딜 전에 확인할 것', [
      '청구 뒤에 기존 FI 구주를 사면 의무보유가 걸리는지, 심사에 영향이 있는지(주관사·거래소). 심사 중 신주 발행은 승인 전에도 불리하게 반영될 수 있습니다(해석상 주의).',
      'SPC를 거쳐 투자해도 코스닥 벤처금융으로 인정되는지(거래소 사전 확인).',
      '기관전용 PEF가 사전수요예측·수요예측·코너스톤에 참여할 수 있는지(입법예고 자격 요건에 기관전용 PEF는 따로 적혀 있지 않음), 시행령 공포 여부.',
      '규정은 매번 바뀔 수 있습니다. 딜 뉴스에 \'상장 규정\' 태그 기사가 뜨거나 실무서 새 판이 나오면 이 설명을 고칩니다.',
    ]],
  ] },
  'deals/sell': { title: '펀드 만기', rows: [
    ['무엇인가', '다른 PE·VC가 펀드 만기를 앞두고 지분을 팔아야 하거나 팔려는 신호를 모은 목록입니다. VC 앵글은 벤처 조합 만기와 FI 소수지분, 조기 신호와 운용사별은 만기 전에 먼저 물어볼 회사와 운용사, PE 앵글은 PE가 경영권을 가진 포트폴리오 회사, 공동 투자는 이름 있는 VC·PE 두 곳 이상이 같이 들어간 회사입니다. 상장 주식 블록은 사지 않으므로 지분 축소 공시, 락업 해제, 타법인 EB는 넣지 않습니다.'],
    ['왜 보나', '파는 쪽이 급할수록 구주·세컨더리를 할인된 값에 살 수 있습니다. 신생 GP가 딜을 얻는 현실적인 경로입니다.'],
    ['조기 신호', [
      '조합 만기보다 먼저 오는 신호입니다. 만기가 가까워진 뒤에는 구주가 이미 돌고 난 경우가 많아 따로 모읍니다.',
      '모집 중: 시리즈B 이상이나 프리IPO 투자 유치를 추진하고 있다는 기사가 6개월 안에 나온 회사입니다. 신주 라운드가 끝나자마자 구주가 도는 일이 있어 마감 전에 묻습니다. 단계가 안 나온 기사는 매출 100억 이상 흑자 회사만 넣습니다.',
      '주주 변동: 감사보고서 두 해를 비교해 FI가 빠졌거나 지분이 줄어든 회사입니다. 신주 발행으로 다 같이 희석된 것은 뺍니다.',
      '상장 지연: 기사에 나온 상장 목표 연도가 됐는데 아직 상장하지 않았거나 목표가 뒤로 밀린 회사입니다.',
      '라운드 직후: 시리즈B 이상이나 프리IPO를 마친 지 6개월 안인 회사입니다. 새 투자자가 들어올 때 기존 주주 구주가 같이 돕니다.',
      '4년 넘은 조합: 결성한 지 4년이 넘은 조합이 주주인 회사입니다.',
      '지금 연락: 모집 기사나 라운드 마감이 3개월 안인 회사입니다. 펼친 칸의 먼저 물을 곳은 이번 라운드 전부터 들고 있던 투자사입니다.',
      '최근 매출 100억 이상 영업흑자인 회사가 먼저 나오고, 그 안에서 지금 연락할 회사, 신호가 많은 순, FI 지분이 큰 순입니다. 예심 심사 중이거나 상장한 회사는 뺍니다.',
      '지분은 최근 감사보고서 기준이라 그 뒤에 이미 팔렸을 수 있습니다. 매도 의사는 확인하지 않은 목록입니다.',
    ]],
    ['운용사별', [
      '조기 신호 회사를 들고 있는 운용사로 묶은 목록입니다. 심사역 한 분에게 여러 회사를 한 번에 물을 때 봅니다.',
      '지분 칸에 라운드 이름이 있으면 기사에 나온 투자사라 지금도 들고 있는지 먼저 확인합니다.',
      '연락함, 미팅, 보류로 남긴 운용사는 90일이 지나면 \'다시 연락\' 표시와 함께 위로 올라옵니다.',
    ]],
    ['VC 앵글', [
      '만기: 만기가 1년 안에 지났거나 2년 안에 오는 투자조합과 그 조합이 가진 회사입니다. 매도 후보는 그 조합입니다.',
      '구주는 만기 6개월쯤 전에는 문의해야 합니다. 그래서 만기가 5개월에서 1년 남은 회사가 맨 위에 나옵니다. 5개월 안으로 들어온 조합은 매각이 이미 진행됐을 수 있습니다.',
      '근거의 \'예심 주주\'는 예심을 청구한 회사의 주주, \'투자설명서 주주\'는 상장했거나 상장 직전인 회사의 주주, \'감사보고서\'는 비상장 외감 회사 감사보고서 주석에 적힌 주요 주주입니다.',
      '감사보고서에 주주 표가 없는 회사는 기사와 THE VC의 투자사로 조합을 잇고 \'출처: 기사\'로 표시합니다. 기사에 조합 이름이 없으면 운용사와 투자 시점으로 조합을 추정해 \'조합 추정\'으로 표시하니, 컨택 전에 실제 보유를 확인합니다.',
      '철회: 예심을 철회해 FI 회수가 늦어진 회사입니다. 매도 후보는 그 회사의 FI입니다.',
      '뉴스: 매각 기사 중 우선협상 전이고 우리가 낄 여지(입찰딜 적합도 상·중)가 있는 것만 남깁니다.',
      '정렬은 문의 시기(만기 5개월에서 1년 전), 1년 이상 남은 조합, 5개월 안, 이미 지난 만기, 만기가 없는 철회와 뉴스 순이고 그 안에서는 만기가 가까운 순입니다. Pre-IPO 후보(비상장, 최근 매출 100억 이상, 영업흑자, 매출 20% 이상 성장 또는 흑자 전환)는 회사 이름 옆에 표시하고 필터로도 고릅니다.',
      '행마다 감사보고서 기준 최근 매출, 영업이익, 매출 성장률이 보이고, 흑자 전환과 상장 목표(상장 준비 목록에 있는 회사)도 표시합니다. 매출 3,000억 이상은 대형으로 표시만 하고 거르지 않습니다.',
      '필터는 만기까지 남은 기간, 최근 매출, 영업이익(금액 또는 이익률), 매출 성장과 추가 조건의 흑자 전환, Pre-IPO 후보, 상장 목표, 근거(감사보고서 근거만 고르면 기사로 이은 행과 조합 추정 행은 빠짐)입니다. 매출이나 이익 조건을 걸면 실적이 없는 회사는 빠지고, 값 없는 회사 포함을 켜면 남습니다.',
      '신규는 이번 주에 처음 Pre-IPO 후보에 들어온 회사이고, 대시보드 홈 카드와 아침 딜 뉴스 메일 맨 위에도 나옵니다.',
      '펼치면 근거 한 줄, 매도 후보, 조합, 주요 손익, 상장 준비 진행, 원문 링크가 나옵니다.',
    ]],
    ['PE 앵글', [
      'PE가 경영권을 인수한 지 3년에서 7년 된 회사입니다. 프로젝트 펀드는 5년 안팎, 블라인드 펀드는 7년에서 10년이면 만기가 와서 이 무렵 회수 매각이 나옵니다.',
      '출발점은 시장동향 M&A 거래 자료에서 최근 7년 사이 PE가 경영권을 인수해 완료한 거래이고, 그 가운데 인수 후 3년이 지난 회사만 남깁니다.',
      '최대주주는 DART 최신 감사보고서나 사업보고서 기준입니다. PE나 인수용 회사 이름이면 보유 중, 다른 이름이거나 못 읽었으면 확인 필요로 표시합니다. 홀딩스처럼 PE 이름이 드러나지 않는 인수용 회사는 SPC 추정으로 표시하니 컨택 전에 실제 주주를 확인해 주세요.',
      '인수 뒤 다른 곳이 사 간 회사는 회수 끝으로 맨 아래에 흐리게 둡니다.',
      '매각 추진, 주관사 선정, 원매자, 펀드 만기 같은 말이 나온 기사가 있으면 매각 신호로 표시하고 위로 올립니다. 그다음은 인수한 지 오래된 순입니다.',
      '필터는 상태, 최근 매출, 영업이익, 매출 성장, 인수 후 5년 이상, 상장 여부입니다.',
    ]],
    ['공동 투자', [
      '주요 투자사 목록에 있는 VC·PE 가운데 두 곳 이상이 같은 회사에 들어가 있는 시리즈A 이상 비상장사입니다. 시리즈A를 마친 회사는 다음이 시리즈B라 미리 봐 둘 만합니다.',
      '주요 투자사는 DIVA 조합현황(2026년 9월 공시)에서 만기 전 조합 약정총액이 큰 VC 30곳에 SV인베스트먼트, 하나벤처스, 아주IB투자, 알토스벤처스와 그로스 투자를 하는 PE(IMM PE, 스틱인베스트먼트, 스카이레이크 등)를 더한 목록입니다. 같은 그룹(IMM인베스트먼트와 IMM PE 등)은 한 곳으로 셉니다.',
      '같은 라운드에 같이 들어간 경우뿐 아니라 감사보고서, 예심, 투자설명서 주주 명단에 같이 있거나 운용사 분기보고서의 조합 투자 회사로 잡힌 경우도 넣습니다. 같은 라운드에 두 곳 이상이 들어간 회사는 \'같은 라운드\'로 표시합니다.',
      '산업은행, IBK, 한국성장금융, 신용보증기금 같은 정책금융은 펼친 칸에 따로 보여 주고 두 곳 세는 데는 넣지 않습니다.',
      '단계는 기사에 나온 라운드 이름 기준입니다. 라운드 이름을 모르는 회사는 외감 대상이거나 누적 투자가 200억 이상이면 \'추정\'으로 넣으니 컨택 전에 단계를 확인합니다.',
      '정렬은 주요 투자사 수가 많은 순, 그다음 최근 라운드 순입니다. 필터는 단계(시리즈A, 시리즈B, 시리즈C 이상, 추정), 투자사, 같은 라운드, 최근 매출, 영업이익, 매출 성장입니다.',
      '투자 라운드 탭과 VC 앵글 행에도 \'주요 투자사 n\' 표시가 붙고, 그 표시로 거르는 필터가 있습니다.',
    ]],
    ['그래서 할 일', [
      '매도 후보(조합 운용사, 철회 회사의 FI)에 지분 매입 의사를 타진합니다.',
      'PE 앵글 회사는 그 PE나 매각 주관사에 매각 일정과 조건을 묻고, 공동 인수나 일부 지분 인수 여지를 봅니다.',
      '공동 투자 회사는 들어가 있는 투자사에 다음 라운드 일정과 구주 매각 여지를 묻습니다. 조합 만기가 1년 안이면 그 운용사부터 연락합니다.',
      '만기가 5개월에서 1년 남은 조합의 운용사에 먼저 연락합니다. 만기가 지난 조합은 연장 기간이라 남은 지분이 있는지 확인합니다.',
      '예심을 청구한 회사의 구주를 사면 의무보유가 걸리는지 주관사에 먼저 확인합니다.',
      '연락하면 상태와 메모를 남기고, 진행할 딜은 파이프라인에 올립니다.',
    ]],
  ] },
  'deals/bids': { title: '입찰딜', rows: [
    ['무엇인가', '회계법인·증권사가 매각 주관을 맡아 여러 인수 후보에게 입찰을 받는 딜입니다. 법원 회생 M&A 공고와 회사가 매각을 검토 중이라고 답한 공시도 들어 있습니다. 대기업 대형 거래, 부동산 매각처럼 우리가 낄 여지가 없는 딜(적합도 하)은 넣지 않습니다.'],
    ['왜 보나', '혼자 사기 어려운 딜도 SI(전략적 투자자) 공동투자, 메자닌, 소수지분으로 들어갈 여지가 있습니다. 매각 자문사와 관계를 쌓는 통로이기도 합니다.'],
    ['어떻게 보나', [
      '단계: 매각 추진 → 주관사 선정 → 예비입찰 → 숏리스트 → 본입찰 → 우선협상 → 계약. 공시 검토(회사가 검토 중이라고 답한 것)와 회생 M&A는 따로 묶습니다.',
      '적합도 상·중은 우리가 낄 여지(메자닌·구주·소수지분·SI 공동투자)입니다.',
      '정렬: 아직 들어갈 수 있는 딜이 위, 우선협상·계약 단계와 입찰 일정(인수의향서 마감·본입찰)이 다 지난 딜이 아래입니다. 같은 묶음 안에서는 적합도 상, 최근 소식 순입니다.',
      '\'자문사별\'로 바꾸면 어느 자문사가 어떤 딜을 맡았는지 봅니다.',
      '출처는 기사, DART 조회공시 답변, 법원 공고입니다.',
    ]],
    ['그래서 할 일', [
      '적합도가 상·중이고 예비입찰 전이면 자문사에 자료(티저·IM)를 요청하고, 함께 들어갈 SI 후보를 찾습니다.',
      '우선협상·계약 단계나 최대주주 지분 매각처럼 인수자가 정해지는 딜은 인수자에게 공동투자나 인수 자금(CB 등 메자닌)을 제안할 수 있는지 봅니다.',
      '회생 M&A는 공고의 입찰 마감일을 확인하고, 인수 의향이 있는 SI와 함께 들어갈지 봅니다.',
      '연락하면 상태와 메모를 남기고, 진행할 딜은 파이프라인에 올립니다.',
    ]],
  ] },
});

// 새로 고친 뒤에도 보던 검색어·필터·정렬·펼친 행을 이어 보게 창마다 기억한다(app.js viewGet·viewSet). 자료에 없는 id는 그리지 않을 뿐이다
const RD_VIEW = { yesim: ['q', 'f', 'sort', 'rev', 'op', 'opMode', 'nn', 'br', 'sp'], sell: ['q', 'f', 'rev', 'op', 'opMode', 'gr', 'nn', 'prof', 'pre', 'ipo', 'audit', 'exp', 'sp', 'ang', 'pf', 'yr', 'lst', 'cst', 'csame', 'cinv', 'cof', 'ek', 'eok', 'emul'], bids: ['q', 'view', 'fit', 'stage'] };
const rdView = (tab, s) => {
  const v = viewGet(`rd:${tab}`, null) || {}; RD_VIEW[tab].forEach((k) => { if (typeof v[k] === 'string') s[k] = v[k]; }); s.open = new Set(Array.isArray(v.open) ? v.open : []);
  if (tab === 'yesim' && !RD_YS_F.some(([k]) => k === s.f)) s.f = 'all'; // 없앤 '가린 회사'(hidden) 등 기억된 옛 필터
  // 11/24 칩 → 슬라이더: 옛 영업이익률 칩(opm '0' 흑자, '5' 5%+)과 구주 매물 '흑자'(prof black)는 영업이익 슬라이더 값으로
  if (tab === 'yesim' && typeof v.opm === 'string' && v.opm && !s.op) s.op = v.opm === '0' ? 'a:0' : `m:${v.opm}`;
  if (tab === 'sell' && s.prof === 'black') { s.prof = ''; if (!s.op) s.op = 'a:0'; }
  if (tab === 'sell' && !RD_ANG.some(([k]) => k === s.ang)) s.ang = 'er';
  ['rev', 'gr'].forEach((k) => { if (k in s && s[k] && !Number.isFinite(+s[k])) s[k] = ''; });
  return s;
};
const rdViewSave = (tab) => { const s = rdS[tab]; viewSet(`rd:${tab}`, Object.fromEntries([...RD_VIEW[tab].map((k) => [k, s[k]]), ['open', [...s.open]]])); };
const rdS = {
  tab: null, host: null, field: null, // field = 쓰고 있는 메모 칸 {el, tab}
  marks: { items: [], version: null }, dirty: new Map(), saving: Promise.resolve(),
  yesim: rdView('yesim', { data: null, at: 0, loading: null, q: '', f: 'all', sort: 'filed', rev: '', op: '', opMode: 'a', nn: '', br: '', sp: '', open: new Set(), focus: null }),
  sell: rdView('sell', { data: null, at: 0, loading: null, q: '', f: 'all', rev: '', op: '', opMode: 'a', gr: '', nn: '', prof: '', pre: '', ipo: '', audit: '', exp: '', sp: '', ang: 'er', pf: 'all', yr: '', lst: '', cst: '', csame: '', cinv: '', cof: '', ek: '', eok: '', emul: '', open: new Set(), focus: null }),
  bids: rdView('bids', { data: null, at: 0, loading: null, q: '', view: 'deal', fit: '', stage: '', open: new Set(), focus: null }),
};

/* ---------- 데이터 ---------- */
function rdLoad(tab, force) {
  const s = rdS[tab];
  if (!force && s.at && Date.now() - s.at < RD_TTL) return Promise.resolve();
  if (!s.loading) {
    s.loading = (async () => {
      // 저장 대기 중에 읽으면 대기 변경이 덮이므로 저장이 끝난 뒤 읽고, 아직 못 보낸 변경은 다시 얹는다
      let d, mk, sv, pd, ed;
      do {
        sv = rdS.saving; await sv.catch(() => {});
        [d, mk, , pd, , ed] = await Promise.all([STORE.readText(RD_TAB[tab].file), rdReadMarks(), typeof spLoad === 'function' && tab !== 'bids' ? spLoad(force) : null,
          tab === 'sell' ? STORE.readText(RD_PE_FILE).catch(() => ({ text: '' })) : null, tab === 'sell' ? coLoad(force) : null,
          tab === 'sell' ? STORE.readText(RD_ER_FILE).catch(() => ({ text: '' })) : null]); // PE 앵글·공동 투자 자료는 없거나 못 읽어도 VC 앵글은 그린다
      } while (sv !== rdS.saving);
      let raw = null;
      if (d.text) { try { raw = JSON.parse(d.text); } catch { throw new Error(`${RD_TAB[tab].label} 자료 형식이 올바르지 않습니다`); } }
      s.data = raw && typeof raw === 'object' ? RD_NORM[tab](raw) : null;
      if (tab === 'sell') {
        let pr = null;
        try { pr = pd?.text ? JSON.parse(pd.text) : null; } catch { pr = null; }
        const pe = pr && typeof pr === 'object' ? rdNormPe(pr) : null;
        let er = null;
        try { er = ed?.text ? JSON.parse(ed.text) : null; } catch { er = null; }
        er = er && typeof er === 'object' ? rdNormEr(er) : null;
        if (!s.data && (pe || CO.data || er)) s.data = { generated: '', sources: null, items: [], funds: [] };
        if (s.data) { s.data.pe = pe; s.data.co = CO.data; s.data.er = er; }
      }
      rdS.marks = { items: rdApplyDirty(mk.items), version: mk.version };
      s.at = Date.now();
    })().finally(() => { s.loading = null; });
  }
  return s.loading;
}

/* 수집 결과는 칸이 비거나 형식이 어긋날 수 있어 화면에 쓰기 전에 한 번 고른다 */
const rdStr = (v) => (v == null || typeof v === 'object' ? '' : String(v).trim());
const rdArr = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const rdNum = (v) => {
  if (v == null || v === '' || typeof v === 'boolean' || typeof v === 'object') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/[,%\s]/g, ''));
  return Number.isFinite(n) ? n : null;
};
const rdDay = (v) => { const s = rdStr(v).slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; };
const rdHttp = (u) => /^https?:\/\/\S+$/i.test(u || '');
// 홈페이지는 'www.회사.co.kr'처럼 주소만 오기도 해 http:// 를 붙인다. 그 밖의 형식(javascript: 등)은 버린다
const rdUrl = (u) => { const s = rdStr(u); return rdHttp(s) ? s : /^[\w-]+(\.[\w-]+)+([/?#:]\S*)?$/.test(s) ? `http://${s}` : ''; };
const rdSplit = (s) => rdStr(s).split(/\s*[,，、/·]\s*/).filter(Boolean);
const rdFlag = (v) => (v === true ? '해당' : v === false ? '' : rdStr(v));
const rdQ = (...a) => a.flat().map(rdStr).join(' ').toLowerCase();
const rdMoney = (v) => { const n = typeof v === 'number' ? v : null; return n != null && Number.isFinite(n) ? `${n.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}억` : rdStr(v); };
const rdUniq = (list) => { const seen = new Set(); return list.filter((x) => !seen.has(x.id) && seen.add(x.id)); };

const rdNewsN = (a) => rdArr(a).filter((n) => rdStr(n.title))
  .map((n) => ({ dt: rdDay(n.dt), src: rdStr(n.src), title: rdStr(n.title), url: rdHttp(rdStr(n.url)) ? rdStr(n.url) : '' }))
  .sort((a, b) => b.dt.localeCompare(a.dt));

function rdHost(u) {
  let h = '';
  try { h = new URL(u).hostname.replace(/^www\./, ''); } catch { return '원문'; }
  if (/(^|\.)dart\.fss\.or\.kr$/.test(h)) return 'DART 원문';
  if (/(^|\.)kind\.krx\.co\.kr$/.test(h)) return 'KIND';
  if (/(^|\.)scourt\.go\.kr$/.test(h)) return '법원 공고';
  return h;
}
// 링크는 {label, url} 또는 주소 문자열. http(s)만 남긴다
const rdLinksN = (a) => (Array.isArray(a) ? a : [])
  .map((l) => (typeof l === 'string' ? { label: '', url: l.trim() } : l && typeof l === 'object' ? { label: rdStr(l.label), url: rdStr(l.url) } : null))
  .filter((l) => l && rdHttp(l.url)).map((l) => ({ url: l.url, label: l.label || rdHost(l.url) }));

const RD_YS_LABEL = { 심사중: '심사 중' };
const rdYsLabel = (s) => RD_YS_LABEL[s] || s;

// 재무(fin)·주주(holders)는 예심 items와 주관사 선정 mandates가 같은 형식
function rdFinN(x) {
  const fin = x.fin && typeof x.fin === 'object' && x.fin.years && typeof x.fin.years === 'object' ? x.fin : null;
  const years = fin ? Object.keys(fin.years).filter((y) => Array.isArray(fin.years[y])).sort() : [];
  const fy = [...years].reverse().find((y) => rdNum(fin.years[y][0]) != null) || '';
  return { fin, years, fy, rev: fy ? rdNum(fin.years[fy][0]) : null };
}
/* 실적 묶음 perf(2026-11-18, CONTRACT.md 「11/18 변경」): sell items·yesim mandates·rounds items가 같은 모양
   {fy, src, basis, rev, revPrev, op, opPrev, ni, cash, growth, opm, turn}. 없으면 null → 화면은 빈 칸.
   주요 손익 표(rdPnl)용으로 두 해(fy-1, fy)짜리 fin도 만든다 */
function rdPerfN(v) {
  const o = v && typeof v === 'object' && !Array.isArray(v) ? v : null;
  if (!o) return null;
  const n = (k) => rdNum(o[k]), fy = rdStr(o.fy);
  const p = { fy, src: rdStr(o.src), basis: rdStr(o.basis), rev: n('rev'), revPrev: n('revPrev'), op: n('op'), opPrev: n('opPrev'), ni: n('ni'), cash: n('cash'), gr: n('growth'), opm: n('opm'), turn: o.turn === true };
  if (p.gr == null && p.rev != null && p.revPrev > 0) p.gr = Math.round((p.rev / p.revPrev - 1) * 1000) / 10;
  if (p.rev == null && p.op == null) return null;
  p.black = p.op != null && p.op > 0;
  const years = {};
  if (/^\d{4}$/.test(fy)) {
    if (p.revPrev != null || p.opPrev != null) years[String(+fy - 1)] = [p.revPrev, p.opPrev, null];
    years[fy] = [p.rev, p.op, p.ni];
  }
  p.fin = Object.keys(years).length ? { basis: p.basis, src: p.src, years } : null;
  p.years = Object.keys(years).sort();
  return p;
}
const RD_P0 = { rev: null, op: null, gr: null, turn: false, black: false, fin: null, years: [] }; // perf 없는 행(정렬·필터용 빈 값)
// 상장 준비 연결(sell items ipo): 같은 회사가 주관사 선정 목록에 있으면 {broker, selected, last, stage, target}
function rdIpoN(v) {
  if (!v || typeof v !== 'object') return null;
  const o = { broker: rdStr(v.broker), selected: rdDay(v.selected), last: rdDay(v.last), stage: rdStr(v.stage), target: rdStr(v.target) };
  return o.broker || o.selected || o.stage || o.target ? o : null;
}
const rdHoldersN = (a) => rdArr(a).filter((h) => rdStr(h.name)).map((h) => ({ name: rdStr(h.name), pct: rdNum(h.pct), fi: h.fi === true }))
  .sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1));
// 회사 이름 비교용: 수집기 base.norm_name과 같은 규칙(mandate id 뒷부분과 같은 값)
const rdCo = (s) => rdStr(s).replace(/\(주\)|㈜|주식회사|\(유\)|유한회사|\(사\)/g, '').replace(/[\s·.,\-()[\]]/g, '').toLowerCase();
const rdIsMn = (id) => String(id).startsWith('mandate:');
// 팩트시트(mandates[].fs): 수집기가 요청된 회사만 만든다. 없으면 null
function rdFsN(f) {
  if (!f || typeof f !== 'object') return null;
  const ss = (a) => (Array.isArray(a) ? a : []).map(rdStr).filter(Boolean);
  return {
    made: rdDay(f.made), biz: rdStr(f.biz), product: rdStr(f.product), stage: rdStr(f.stage), total: rdNum(f.total), totalNote: rdStr(f.totalNote),
    fi: rdStr(f.fi), preIpo: rdStr(f.preIpo), valuation: rdStr(f.valuation), deal: rdStr(f.deal), plan: rdStr(f.plan),
    rounds: rdArr(f.rounds).map((r) => ({ when: rdStr(r.when), round: rdStr(r.round), amount: typeof r.amount === 'number' ? rdEok(r.amount) : rdStr(r.amount), investors: rdStr(r.investors) }))
      .filter((r) => r.when || r.round || r.amount || r.investors),
    contact: rdArr(f.contact).map((c) => ({ who: rdStr(c.who), how: rdStr(c.how) })).filter((c) => c.who || c.how),
    points: ss(f.points), risks: ss(f.risks), sources: ss(f.sources),
    // 주요 손익(2026-11-16): fin = [{co, basis, src, years{연도: [매출, 영업이익, 순이익]}}], DART 먼저·없으면 웹. rdPnl로 그린다
    fin: rdArr(f.fin).map((p) => rdFinN({ fin: p })).filter((p) => p.fin && p.years.length),
  };
}

function rdNormYesim(raw) {
  const d7 = ymd(addDays(new Date(), -7));
  const items = rdArr(raw.items).filter((x) => rdStr(x.name)).map((x) => {
    const filed = rdDay(x.filed), decided = rdDay(x.decided), changedAt = rdDay(x.changedAt), news = rdNewsN(x.news);
    const { fin, years, fy, rev } = rdFinN(x), holders = rdHoldersN(x.holders);
    // 주주 목록이 없으면 KIND 최대주주(topHolder) 한 줄이라도 보여 준다. 상장 뒤에는 종목코드(code)·상장일(listed)이 온다
    const th = x.topHolder && typeof x.topHolder === 'object' && rdStr(x.topHolder.name) ? { name: rdStr(x.topHolder.name), pct: rdNum(x.topHolder.pct), fi: x.topHolder.fi === true, top: true } : null;
    const o = {
      id: rdStr(x.id) || `${rdStr(x.name)}|${filed}`, name: rdStr(x.name), type: rdStr(x.type), market: rdStr(x.market),
      filed, decided, changedAt, status: rdStr(x.status).replace(/\s+/g, ''), broker: rdStr(x.broker), techSpecial: rdFlag(x.techSpecial),
      sector: rdStr(x.sector), product: rdStr(x.product), ceo: rdStr(x.ceo), founded: rdStr(x.founded), addr: rdStr(x.addr),
      phone: rdStr(x.phone), home: rdStr(x.home), fin, years, fy, rev,
      holders: holders.length ? holders : th ? [th] : [], code: rdStr(x.code), listed: rdDay(x.listed),
      dartUrl: rdStr(x.dartUrl), kindUrl: rdStr(x.kindUrl), news,
      space_cls: rdStr(x.space_cls), space_seg: rdStr(x.space_seg), space_check: rdStr(x.space_check), // 우주 분류(12/06)
    };
    o.isNew = [filed, decided, changedAt, ...news.map((n) => n.dt)].some((t) => t && t >= d7);
    o.q = rdQ(o.name, o.sector, o.product, o.broker, o.ceo, o.addr, o.market, o.type, rdYsLabel(o.status), o.techSpecial, holders.map((h) => h.name));
    return o;
  });
  // 주관사 선정(mandates): pre = 아직 청구 전('주관사 선정' 단계)이라 주관사 선정 필터에 보이는 회사. 이미 청구한 회사는 yesimId로 예심 행에 선정일을 붙인다
  const strs = (v) => (Array.isArray(v) ? v : [v]).map(rdStr).filter(Boolean);
  const mandates = rdUniq(rdArr(raw.mandates).filter((x) => rdStr(x.name)).map((x) => {
    const name = rdStr(x.name), id = rdStr(x.id), stage = rdStr(x.stage), yesimId = rdStr(x.yesimId), holders = rdHoldersN(x.holders);
    let lead = strs(x.lead), co = strs(x.co);
    if (!lead.length && !co.length) { const b = rdSplit(x.broker); lead = b.slice(0, 1); co = b.slice(1); }
    const o = {
      id: rdIsMn(id) ? id : `mandate:${id || rdCo(name)}`, mn: true, name, selected: rdDay(x.selected), broker: rdStr(x.broker), lead, co,
      market: rdStr(x.market), target: rdStr(x.target), tech: x.tech === true ? '해당' : x.tech === false ? '해당 없음' : '', line: rdStr(x.line),
      stage, pre: stage ? stage.replace(/\s+/g, '') === '주관사선정' : !yesimId, yesimId, filed: rdDay(x.filed),
      sector: rdStr(x.sector), ceo: rdStr(x.ceo), addr: rdStr(x.addr), phone: rdStr(x.phone), home: rdStr(x.home), founded: rdStr(x.founded),
      ...rdFinN(x), finNote: rdStr(x.finNote), holders, last: rdDay(x.last), isNewC: x.isNew === true, dartUrl: rdStr(x.dartUrl), dartName: rdStr(x.dartName), news: rdNewsN(x.news), fs: rdFsN(x.fs),
      space_cls: rdStr(x.space_cls), space_seg: rdStr(x.space_seg), space_check: rdStr(x.space_check),
    };
    // 11/18: 재무가 fin에 없으면 perf(감사보고서 두 해)로 채운다 — 매출 칸·재무 필터·주요 손익이 같이 쓴다
    const pf = rdPerfN(x.perf);
    if (!o.fin && pf?.fin) Object.assign(o, { fin: pf.fin, years: pf.years, fy: pf.fy, rev: pf.rev });
    o.q = rdQ(o.name, o.dartName, o.sector, o.broker, lead, co, o.ceo, o.addr, o.market, o.target, o.line, '주관사 선정', holders.map((h) => h.name),
      o.fs ? ['팩트시트', o.fs.biz, o.fs.product, o.fs.fi] : []);
    return o;
  }));
  const byYs = new Map(mandates.filter((m) => m.yesimId && m.selected).map((m) => [m.yesimId, m.selected]));
  items.forEach((x) => { x.mnDay = byYs.get(x.id) || ''; });
  // 청구 전 신호 중 주관사 선정 기사는 같은 회사가 주관사 선정 목록에 있으면 뺀다
  const mnCo = new Set(mandates.flatMap((m) => [rdCo(m.name), m.id.slice(8), ...(m.dartName ? [rdCo(m.dartName)] : [])]));
  const signals = rdArr(raw.signals).filter((x) => rdStr(x.name) || rdStr(x.title)).map((x) => {
    const o = { id: rdStr(x.id), name: rdStr(x.name), dt: rdDay(x.dt), kind: rdStr(x.kind), title: rdStr(x.title), src: rdStr(x.src), url: rdHttp(rdStr(x.url)) ? rdStr(x.url) : '' };
    o.q = rdQ(o.name, o.kind, o.title, o.src);
    return o;
  }).filter((x) => !(x.kind.replace(/\s+/g, '') === '주관사선정' && x.name && mnCo.has(rdCo(x.name))))
    .sort((a, b) => b.dt.localeCompare(a.dt));
  return { generated: raw.generated, sources: raw.sources, items: rdUniq(items), signals, mandates, hasMn: Array.isArray(raw.mandates) };
}

function rdNormSell(raw) {
  const td = today();
  const items = rdArr(raw.items).filter((x) => rdStr(x.name)).map((x) => {
    const f = x.fund && typeof x.fund === 'object' ? x.fund : null;
    const fund = f ? { name: rdStr(f.name), gp: rdStr(f.gp), formed: rdStr(f.formed), expiry: rdStr(f.expiry), size: rdMoney(f.size) } : null;
    const o = {
      id: rdStr(x.id) || `${rdStr(x.kind)}|${rdStr(x.name)}`, kind: rdStr(x.kind), name: rdStr(x.name), code: rdStr(x.code), seller: rdStr(x.seller),
      date: rdDay(x.date), pct: rdNum(x.pct), detail: rdStr(x.detail), fund, links: rdLinksN(x.links), news: rdNewsN(x.news),
      p: rdPerfN(x.perf) || RD_P0, ipo: rdIpoN(x.ipo), pre: x.pre === true, isNew: x.isNew === true, newAt: rdDay(x.newAt),
      art: rdStr(x.src) === '기사', est: x.est === true, // 만기 행: 기사·THE VC 투자사로 이은 행, 운용사·투자 시점으로 조합을 추정한 행
    };
    o.dd = o.date ? diffDays(o.date, td) : null;
    o.q = rdQ(o.name, o.code, o.seller, o.kind, o.detail, fund ? [fund.name, fund.gp] : [], o.ipo ? [o.ipo.broker, o.ipo.target, '상장 목표'] : [], o.pre ? 'Pre-IPO 후보' : '', o.art ? '출처 기사' : '', o.est ? '조합 추정' : '');
    return o;
  }); // 다가오는 만기는 자료에 있는 2년까지 다 보인다(2026-12-28, 전에는 6개월 안만)
  // 조합 행에는 운용 단계(stage: 투자중·회수중·청산중 등)·출처 원문(url)·보유 회사(companies)가 함께 올 수 있다
  // 순서: 다가오는 만기를 가까운 순으로 먼저, 이미 지난 조합은 그 아래에 최근에 지난 순으로
  const funds = rdArr(raw.funds).filter((f) => rdStr(f.name)).map((f) => {
    const o = { name: rdStr(f.name), gp: rdStr(f.gp), formed: rdStr(f.formed), expiry: rdStr(f.expiry), size: rdMoney(f.size), src: rdStr(f.src),
      stage: rdStr(f.stage), url: rdHttp(rdStr(f.url)) ? rdStr(f.url) : '', companies: (Array.isArray(f.companies) ? f.companies : []).map(rdStr).filter(Boolean) };
    o.q = rdQ(o.name, o.gp, o.src, o.stage, o.companies);
    return o;
  }).sort((a, b) => {
    const x = rdDay(a.expiry) || '9999', y = rdDay(b.expiry) || '9999', px = x < td, py = y < td;
    return px !== py ? (px ? 1 : -1) : px ? y.localeCompare(x) : x.localeCompare(y);
  });
  return { generated: raw.generated, sources: raw.sources, items: rdUniq(items), funds };
}

function rdNormBids(raw) {
  const items = rdUniq(rdArr(raw.items).filter((x) => rdStr(x.name)).map((x) => {
    const o = {
      id: rdStr(x.id) || rdStr(x.name), name: rdStr(x.name), seller: rdStr(x.seller), advisor: rdStr(x.advisor), stage: rdStr(x.stage),
      schedule: rdStr(x.schedule), size: rdMoney(x.size), sector: rdStr(x.sector), fit: rdStr(x.fit), summary: rdStr(x.summary),
      first: rdDay(x.first), last: rdDay(x.last), src: (Array.isArray(x.src) ? x.src : [x.src]).map(rdStr).filter(Boolean),
      bidders: (Array.isArray(x.bidders) ? x.bidders : []).map(rdStr).filter(Boolean), // 인수 후보(우선협상대상자 등)
      links: rdLinksN(x.links), news: rdNewsN(x.news),
      guess: x.guess === true, // 분류 전 임시 카드: 분류 뒤 id가 바뀔 수 있어 컨택 상태·파이프라인을 남기지 않는다
    };
    o.q = rdQ(o.name, o.seller, o.advisor, o.sector, o.stage, o.summary, o.size, o.schedule, o.bidders);
    return o;
  }));
  let advisors = rdArr(raw.advisors).filter((a) => rdStr(a.name)).map((a) => ({ name: rdStr(a.name), ids: (Array.isArray(a.ids) ? a.ids : []).map(rdStr) }));
  if (!advisors.length) { // 자문사 목록이 없으면 딜의 자문사 칸으로 묶는다
    const m = new Map();
    items.forEach((x) => rdSplit(x.advisor).forEach((n) => { if (!m.has(n)) m.set(n, []); m.get(n).push(x.id); }));
    advisors = [...m].map(([name, ids]) => ({ name, ids }));
  }
  return { generated: raw.generated, sources: raw.sources, items, advisors };
}

// PE 앵글(sell_pe.json). st: hold 보유 중 · check 확인 필요 · done 회수 끝
function rdNormPe(raw) {
  const ob = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
  const url = (v) => (rdHttp(rdStr(v)) ? rdStr(v) : '');
  const items = rdUniq(rdArr(raw.items).filter((x) => rdStr(x.name)).map((x) => {
    const h = ob(x.hold), e = ob(x.exit), g = ob(x.signal), id = rdStr(x.id).replace(/^pe:/, '') || rdCo(x.name);
    const o = {
      id: `pe:${id}`, isPe: true, name: rdStr(x.name), cc: rdStr(x.cc), code: rdStr(x.code), listed: x.listed === true,
      gp: rdStr(x.pe), seller: rdStr(x.seller), acq: rdDay(x.acq), acqText: rdStr(x.acqText), years: rdNum(x.years),
      amount: rdNum(x.amount), stake: rdNum(x.stake), sub: rdStr(x.sub), fund: rdStr(x.fund), type: rdStr(x.type),
      st: RD_PE_ST[rdStr(x.st)] ? rdStr(x.st) : 'check',
      hold: h && rdStr(h.name) ? { name: rdStr(h.name), pct: rdNum(h.pct), kind: rdStr(h.kind), basis: rdStr(h.basis), url: url(h.url) } : null,
      exit: e && (rdStr(e.buyer) || rdDay(e.dt)) ? { dt: rdDay(e.dt), buyer: rdStr(e.buyer), stage: rdStr(e.stage), title: rdStr(e.title), url: url(e.url) } : null,
      sig: g && rdStr(g.kind) ? { kind: rdStr(g.kind), dt: rdDay(g.dt), title: rdStr(g.title), src: rdStr(g.src), url: url(g.url) } : null,
      news: rdNewsN(x.news), p: rdPerfN(x.perf) || RD_P0, links: rdLinksN(x.links), why: rdStr(x.why),
    };
    o.q = rdQ(o.name, o.code, o.gp, o.seller, o.sub, o.fund, o.hold ? [o.hold.name, o.hold.kind] : [], o.sig ? [o.sig.kind, '매각 신호'] : [], RD_PE_ST[o.st], o.exit ? o.exit.buyer : '');
    return o;
  }));
  return { generated: rdStr(raw.generated), sources: raw.sources, items };
}

// 조기 신호(sell_early.json). sigs[].k = 모집|라운드|주주|지연|4년, gps = 물어볼 운용사(src 주주 = 조합 지분 확인, 기사 = 라운드 기사 투자사)
function rdNormEr(raw) {
  const ob = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null), ls = (v) => (Array.isArray(v) ? v : []).map(rdStr).filter(Boolean);
  const items = rdUniq(rdArr(raw.items).filter((x) => rdStr(x.name) && rdIsEr(rdStr(x.id))).map((x) => {
    const ipo = ob(x.ipo);
    const o = {
      id: rdStr(x.id), isEr: true, name: rdStr(x.name), cc: rdStr(x.cc), biz: rdStr(x.biz), sector: rdStr(x.sector), line: rdStr(x.line), ok: x.ok === true, hot: x.hot === true,
      sigs: rdArr(x.sigs).filter((g) => RD_ER_KL[rdStr(g.k)]).map((g) => ({ k: rdStr(g.k), dt: rdDay(g.dt), t: rdStr(g.t), url: rdHttp(rdStr(g.url)) ? rdStr(g.url) : '', hist: ls(g.hist),
        moved: rdArr(g.moved).map((m) => ({ name: rdStr(m.name), from: rdNum(m.from), to: rdNum(m.to) })) })),
      holders: rdArr(x.holders).map((h) => ({ fund: rdStr(h.fund), gp: ls(h.gp), pct: rdNum(h.pct), formed: rdDay(h.formed), expiry: rdDay(h.expiry), basis: rdStr(h.basis) })),
      fi: rdNum(x.fi), gps: rdArr(x.gps).filter((g) => rdStr(g.gp)).map((g) => ({ gp: rdStr(g.gp), pct: rdNum(g.pct), funds: ls(g.funds), src: rdStr(g.src), round: rdStr(g.round), ask: g.ask === true })),
      round: rdStr(x.round), roundDt: rdDay(x.roundDt), ipo: ipo ? { broker: rdStr(ipo.broker), target: rdStr(ipo.target), selected: rdDay(ipo.selected) } : null,
      p: rdPerfN(x.perf) || RD_P0, rid: rdStr(x.rid), sid: rdStr(x.sid), links: [],
    };
    o.q = rdQ(o.name, o.biz, o.sector, o.line, o.gps.map((g) => g.gp), o.holders.map((h) => h.fund), o.sigs.map((g) => RD_ER_KL[g.k]), o.ipo ? [o.ipo.broker, '상장'] : '');
    return o;
  }).filter((x) => x.sigs.length));
  return { generated: rdStr(raw.generated), sources: raw.sources, items, gp: new Map() };
}
// 회사 목록 → 운용사별 묶음. 매출 100억 이상 흑자 회사가 많은 운용사 먼저
function rdGpGroup(list) {
  const by = new Map();
  list.forEach((x) => x.gps.forEach((g) => {
    let o = by.get(g.gp);
    if (!o) by.set(g.gp, o = { id: `gp:${g.gp}`, isGp: true, name: g.gp, cos: [], links: [] });
    const hs = x.holders.filter((h) => g.funds.includes(h.fund));
    o.cos.push({ x, g, hs, formed: hs.map((h) => h.formed).filter(Boolean).sort()[0] || '', expiry: hs.map((h) => h.expiry).filter(Boolean).sort()[0] || '' });
  }));
  const out = [...by.values()];
  out.forEach((o) => {
    o.cos.sort((a, b) => b.x.ok - a.x.ok || b.x.hot - a.x.hot || (b.g.src === '주주') - (a.g.src === '주주') || b.x.sigs.length - a.x.sigs.length || (b.g.pct ?? 0) - (a.g.pct ?? 0) || a.x.name.localeCompare(b.x.name, 'ko'));
    o.okN = o.cos.filter((c) => c.x.ok).length;
    o.mulN = o.cos.filter((c) => c.x.sigs.length > 1).length;
    o.formed = o.cos.map((c) => c.formed).filter(Boolean).sort()[0] || '';
  });
  return out.sort((a, b) => b.okN - a.okN || b.cos.length - a.cos.length || a.name.localeCompare(b.name, 'ko'));
}
// 공동 투자(co_invest.json). 투자 라운드(round.js)와 VC 앵글 행의 '주요 투자사 n' 표시도 이 자료를 rid(rounds id)·sids(sell 만기 행 id)로 찾는다
const CO = { data: null, at: 0, loading: null };
function rdNormCo(raw) {
  const ob = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
  const dk = (v) => { const t = rdStr(v); return /^\d{4}-\d{2}(-\d{2})?/.exec(t)?.[0] || ''; };
  const items = rdUniq(rdArr(raw.items).filter((x) => rdStr(x.name)).map((x) => {
    const f = ob(x.fund), sm = ob(x.same);
    const inv = rdArr(x.investors).filter((i) => rdStr(i.name)).map((i) => ({ name: rdStr(i.name), kind: rdStr(i.kind),
      src: (Array.isArray(i.src) ? i.src : []).map(rdStr).filter(Boolean), basis: (Array.isArray(i.basis) ? i.basis : []).map(rdStr).filter(Boolean) }));
    const o = {
      id: rdIsCo(rdStr(x.id)) ? rdStr(x.id) : `co:${rdStr(x.cc) || rdCo(x.name)}`, isCo: true, name: rdStr(x.name), cc: rdStr(x.cc),
      sector: rdStr(x.sector), line: rdStr(x.line), round: rdStr(x.round), stageN: rdNum(x.stageN), est: x.est === true, estWhy: rdStr(x.estWhy),
      dt: dk(x.dt), n: rdNum(x.n) || 0, inv, vp: inv.filter((i) => i.kind !== '정책').map((i) => i.name), pol: inv.filter((i) => i.kind === '정책').map((i) => i.name),
      same: sm && rdNum(sm.n) ? { round: rdStr(sm.round), dt: dk(sm.dt), n: rdNum(sm.n) } : null,
      amt: rdNum(x.inv), amtBasis: rdStr(x.invBasis), val: rdNum(x.val), valTxt: rdStr(x.valTxt), p: rdPerfN(x.perf) || RD_P0,
      fund: f && rdDay(f.expiry) ? { name: rdStr(f.name), gp: rdStr(f.gp), expiry: rdDay(f.expiry) } : null,
      rid: rdStr(x.rid), sids: (Array.isArray(x.sids) ? x.sids : []).map(rdStr).filter(Boolean), links: rdLinksN(x.links),
    };
    o.q = rdQ(o.name, o.sector, o.line, o.round, inv.map((i) => i.name), o.fund ? [o.fund.name, o.fund.gp] : [], o.same ? '같은 라운드' : '', o.est ? '추정' : '');
    return o;
  }));
  const byRid = new Map(), bySid = new Map(), cnt = new Map();
  items.forEach((x) => { if (x.rid) byRid.set(x.rid, x); x.sids.forEach((i) => bySid.set(i, x)); x.vp.forEach((n) => cnt.set(n, (cnt.get(n) || 0) + 1)); });
  return { generated: rdStr(raw.generated), sources: raw.sources, items, byRid, bySid, cnt };
}
function coLoad(force) {
  if (!force && CO.at && Date.now() - CO.at < RD_TTL) return Promise.resolve();
  if (!CO.loading) {
    CO.loading = STORE.readText(RD_CO_FILE).then((d) => {
      let raw = null;
      try { raw = d?.text ? JSON.parse(d.text) : null; } catch { raw = null; }
      CO.data = raw && typeof raw === 'object' ? rdNormCo(raw) : null; CO.at = Date.now();
    }).catch(() => {}).finally(() => { CO.loading = null; });
  }
  return CO.loading;
}
// 투자 라운드 행(id·예전 id) → 공동 투자 행, VC 앵글 행 id → 공동 투자 행
const coOfRound = (ids) => (CO.data ? ids.map((i) => CO.data.byRid.get(i)).find(Boolean) || null : null);
const coOfSell = (id) => CO.data?.bySid.get(id) || null;
const coBadge = (c) => (c ? `<span class="rd-fs-tag" title="${esc(c.vp.join(', '))}">주요 투자사 ${c.n}</span>` : '');

const RD_NORM = { yesim: rdNormYesim, sell: rdNormSell, bids: rdNormBids };

/* ---------- 컨택 상태·메모 (radar_marks.json, 세 탭 공용) ----------
   dirty = 아직 저장 안 된 변경 {key → {patch(서버에 아직 없는 바뀐 필드만), seq, base(되돌릴 원본 = 서버에 있는 그 항목, 없으면 null), tab, name, at, by}}.
   다른 사람이 먼저 저장했으면(409) 최신본을 다시 읽고 바뀐 필드만 얹어 한 번 더 저장한다.
   그 밖의 실패는 화면을 저장 전으로 되돌린다. */
const rdKey = (tab, id) => `${tab}:${id}`;
// 관심 없음(fav.js, 사람별): ref = rdKey. fav.js가 없으면 아무것도 떼지 않는다
const rdIsSkip = (tab, id) => typeof fvSkip === 'function' && fvSkip(rdKey(tab, id));
const rdSplitSkip = (tab, list) => (typeof fvSplit === 'function' ? fvSplit(list, (x) => (x.grp != null ? null : rdKey(tab, x.id))) : [list, []]);
const rdSkipTail = (tab, skip, rowFn) => (skip.length && typeof fvSkipTail === 'function' ? fvSkipTail(skip, tab, rowFn) : '');
// 예심청구 화면의 주관사 선정 행(id = mandate:…)은 mandates에서 찾는다. key는 rdKey 그대로 yesim:mandate:… 라 예심 행 key와 겹치지 않는다
const rdFind = (tab, id) => (tab === 'yesim' && rdIsMn(id) ? rdS.yesim.data?.mandates : tab === 'sell' && rdIsPe(id) ? rdS.sell.data?.pe?.items : tab === 'sell' && rdIsCo(id) ? rdS.sell.data?.co?.items : tab === 'sell' && rdIsEr(id) ? rdS.sell.data?.er?.items : tab === 'sell' && rdIsGp(id) ? rdGpAll() : rdS[tab].data?.items)?.find((x) => x.id === id);
// 운용사 행은 마지막으로 그린 묶음에서(필터에 걸러진 회사 수 그대로), 거기 없으면 전체에서
const rdGpAll = () => { const d = rdS.sell.data?.er; return d ? [...d.gp.values(), ...rdGpGroup(d.items).filter((g) => !d.gp.has(g.id))] : []; };
// 표시 찾기는 key → 항목 Map으로(행마다 수백 건을 훑지 않게). 표시 목록이 새 배열이 되거나 길이가 바뀌면 다시 만들고, 제자리에서 바꾸는 되돌리기(rdRollback)는 직접 비운다
let rdMarkIx = { src: null, len: -1, map: null };
const rdMark = (key) => {
  const a = rdS.marks.items;
  if (rdMarkIx.src !== a || rdMarkIx.len !== a.length) {
    const map = new Map(); a.forEach((m) => { if (m && m.key != null && !map.has(m.key)) map.set(m.key, m); });
    rdMarkIx = { src: a, len: a.length, map };
  }
  return rdMarkIx.map.get(key);
};
const rdSt = (key) => { const s = rdMark(key)?.status; return RD_STATUS.includes(s) ? s : '미접촉'; };
const rdNow = () => { const d = new Date(); return `${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
let rdSeq = 0;

// 표시 파일은 배열이다. 깨졌거나 배열이 아니면(객체·null) 빈 목록으로 보고 저장하면 다른 분 표시가 지워지므로 읽기를 멈추고 짧은 오류만 낸다(bad)
const RD_MARKS_BAD = '컨택 상태 자료 형식이 올바르지 않습니다';
async function rdReadMarks() {
  let r;
  try { r = await STORE.readJSON('radar_marks'); } catch (e) { if (!(e instanceof SyntaxError)) throw e; r = null; }
  if (!r || !Array.isArray(r.items)) { const err = new Error(RD_MARKS_BAD); err.bad = true; throw err; }
  return r;
}

function rdApplyDirty(items) {
  rdS.dirty.forEach((e, key) => {
    const k = items.findIndex((x) => x && x.key === key);
    const m = { ...(k >= 0 ? items[k] : { key, status: '미접촉', note: '' }), ...e.patch, tab: e.tab, name: e.name, at: e.at, by: e.by };
    if (k >= 0) items[k] = m; else items.push(m);
  });
  return items;
}

function rdRollback(msg) {
  rdS.dirty.forEach((e, key) => {
    const items = rdS.marks.items, k = items.findIndex((x) => x && x.key === key);
    if (e.base) { if (k >= 0) items[k] = e.base; else items.push(e.base); } else if (k >= 0) items.splice(k, 1);
  });
  rdMarkIx.src = null;
  rdS.dirty.clear();
  toast(msg);
  rdDraw();
}

function rdSaveMarks() {
  let merged = false;
  rdS.saving = rdS.saving.catch(() => {}).then(async () => {
    for (let i = 0; i < 3; i++) {
      if (!rdS.dirty.size) return;
      const sent = new Map([...rdS.dirty].map(([key, e]) => [key, e.seq]));
      const body = rdS.marks.items.filter((m) => m && typeof m === 'object').map((m) => ({ ...m }));
      try {
        rdS.marks.version = await STORE.writeJSON('radar_marks', body, rdS.marks.version);
        // 보내는 동안 또 바뀐 항목은 남겨 두고 다음 저장에 태운다. 이때 방금 보낸 그 항목을 되돌릴 원본(base)으로, 그 뒤에 바뀐 필드만 patch로 둔다
        // (안 그러면 다음 저장이 실패할 때 이미 저장된 값까지 되돌린 채 다음 저장이 서버를 덮고, 409 때는 이미 저장한 필드를 다시 얹어 다른 분 변경을 덮는다)
        sent.forEach((seq, key) => {
          const d = rdS.dirty.get(key); if (!d) return;
          if (d.seq === seq) { rdS.dirty.delete(key); return; }
          const b = body.find((m) => m.key === key);
          d.base = b ? { ...b } : null;
          d.patch = Object.fromEntries(Object.entries(d.patch).filter(([f, v]) => !b || b[f] !== v));
        });
        return;
      } catch (e) {
        if (e.status !== 409) { rdRollback(e.status === 403 ? '편집 권한이 없습니다.' : '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.'); return; }
        try {
          const r = await rdReadMarks(), items = r.items;
          rdS.dirty.forEach((d, key) => { const x = items.find((m) => m && m.key === key); d.base = x ? { ...x } : null; });
          rdS.marks = { items: rdApplyDirty(items), version: r.version };
          merged = true;
        } catch (e2) { rdRollback(e2.bad ? `저장하지 못했습니다. ${RD_MARKS_BAD}.` : '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.'); return; }
      }
    }
    rdRollback('다른 분이 동시에 수정 중입니다. 잠시 후 다시 시도해 주세요.');
  }).finally(() => { if (merged) rdDraw(); }); // 다른 분이 바꾼 내용도 화면에 반영
  return rdS.saving;
}

function rdTouch(tab, id, patch) {
  const x = rdFind(tab, id); if (!x || x.guess) return false;
  const key = rdKey(tab, id);
  let m = rdMark(key);
  const prev = rdS.dirty.get(key);
  const base = prev ? prev.base : (m ? { ...m } : null);
  if (!m) { m = { key, tab, name: x.name, status: '미접촉', note: '' }; rdS.marks.items.push(m); }
  const e = { patch: { ...prev?.patch, ...patch }, seq: ++rdSeq, base, tab, name: x.name, at: rdNow(), by: myName() };
  Object.assign(m, patch, { tab, name: e.name, at: e.at, by: e.by });
  rdS.dirty.set(key, e);
  return true;
}

// 검토 완료를 한 번 더 누르면 미접촉으로 되돌리고 토스트로 알린다(다른 상태는 그대로)
function rdSetStatus(tab, id, status) {
  if (!RD_STATUS.includes(status)) return;
  let undo = false;
  if (rdSt(rdKey(tab, id)) === status) { if (status !== RD_DONE) return; status = RD_STATUS[0]; undo = true; }
  if (!rdTouch(tab, id, { status })) return;
  if (undo) toast('검토 완료를 해제했습니다');
  rdRefreshRow(tab, id);
  rdSumDraw();
  rdSaveMarks();
}

function rdSetNote(tab, id, v) {
  const note = String(v || '').trim().slice(0, 300), key = rdKey(tab, id);
  if ((rdMark(key)?.note || '') === note) return;
  if (!rdTouch(tab, id, { note })) return;
  const by = rdS.tab === tab && rdS.host && rdRowEl(rdS.host, id)?.querySelector('.ipo-by');
  if (by) by.textContent = rdByText(rdMark(key));
  rdSaveMarks();
}

/* ---------- 표시 형식 ---------- */
// 이름 칸(회사·매도 후보·조합·운용사·주주·주관사·자문사·인수 후보·대표): Firefox·WebKit은 keep-all에서 '·'·'-' 뒤를 줄바꿈 자리로 보지 않아
// 긴 이름을 음절 가운데서 꺾으므로, Chromium이 줄을 바꾸는 자리('·' 뒤 한글·한자, '-' 뒤 한글·한자·영문·여는 괄호, 영문·숫자 뒤 '-' 다음 숫자)에만 <wbr>
const rdNm = (s) => esc(s).replace(/[A-Za-z0-9]-(?=\d)|-(?=[A-Za-z(가-힣ㄱ-ㅣ一-鿿])|·(?=[가-힣ㄱ-ㅣ一-鿿])/g, '$&<wbr>');
const RD_NA = '<span class="muted">–</span>';
// 목록 날짜: 늘 26.07.31 — 신규상장·파이프라인과 같은 형식 (상세는 YYYY-MM-DD)
const rdMd = (s) => { const d = rdDay(s); return d ? yymd(d) : ''; };
const rdYmd = (s) => rdDay(s) || rdStr(s);
const rdEok = (v) => { const n = rdNum(v); return n == null ? '–' : `${n.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}억`; };
const rdPct = (v) => { const n = rdNum(v); return n == null ? '' : `${n.toLocaleString('ko-KR', { maximumFractionDigits: 2 })}%`; };
const rdTel = (t) => (t ? `<a class="ipo-tel" href="tel:${esc(String(t).replace(/[^\d+]/g, ''))}">${esc(t)}</a>` : '');
// 다가오는 날은 D-n(2주 안은 주황), 지난 날은 n일 전(두 달까지)
function rdDday(s) {
  const d = rdDay(s); if (!d) return '';
  const n = diffDays(d, today());
  if (n > 0) return `<span class="${n <= 14 ? 'ipo-soon' : ''}">D-${n}</span>`;
  if (n === 0) return '<span class="ipo-soon">오늘</span>';
  return -n <= 60 ? `${-n}일 전` : '';
}
// 조합 만기: 지난 만기는 기간 제한 없이 n일 지남, 다가오는 만기는 rdDday와 같게
const rdExp = (s) => { const d = rdDay(s); if (!d) return ''; const n = diffDays(d, today()); return n < 0 ? `${-n}일 지남` : rdDday(d); };
const rdByText = (m) => (m && typeof m.at === 'string' && m.at ? `${rdStr(m.by)} ${rdMd(m.at.slice(0, 10))} ${m.at.slice(11, 16)}`.trim() : '');
// 목록 행의 컨택 상태 칩: 미접촉(기본값)은 그리지 않는다 — 컨택한 곳은 '컨택한 곳' 묶음으로 내려가 칩만 보면 된다(2026-11-15 요소 줄이기)
const rdChip = (st) => (st === RD_STATUS[0] ? '' : `<span class="ipo-st s-${RD_STATUS.indexOf(st)}">${esc(st)}</span>`);
// 목록 칸에서 바로 고르는 칸(fav.js ctSel, 2026-11-24). 분류 전 임시 카드는 칩만
const rdStSel = (tab, x, st) => (x.guess || typeof ctSel !== 'function' ? rdChip(st) : ctSel('rd', x.id, st, rdKey(tab, x.id), tab));
// 폰 목록 둘째 줄: 값을 '·'로 잇지 않고 자리를 고정한 칸으로(첫 칸들은 폭 고정 cls, 마지막 칸은 남은 폭). 빈 값은 '–'로 자리를 지킨다
const rdPair = (cells) => `<div class="rd-pair">${cells.map(([v, cls = '']) => `<span class="${cls}">${v || RD_NA}</span>`).join('')}</div>`;
const rdChev = () => `<span class="ipo-chev" aria-hidden="true">${ico('right', 'sm')}</span>`;
const rdClamp = (t, f = esc) => (t ? `<div class="rd-clamp">${f(t)}</div>` : RD_NA);

/* 묶음 = 제목 줄 + 본문의 라운드 박스 (ipo.js ipoBox와 같은 모양) */
// sub: 제목 옆 흐린 글. 배열이면 값마다 따로 띄워 둔다('·'로 잇지 않게)
const rdBox = (t, body, sub = '') => `<section class="ipo-box"><div class="ipo-box-h">${t}${[].concat(sub).filter(Boolean).map((s) => `<span class="muted">${s}</span>`).join('')}</div><div class="ipo-box-b">${body}</div></section>`;
const RD_NONE = '<p class="ipo-p muted">없음</p>';
const rdKv = (k, v) => (v ? `<div class="ipo-kv"><div class="k">${k}</div><div class="v">${v}</div></div>` : '');

function rdLinkRow(list) {
  const a = list.filter((l) => l.url).map((l) => `<a class="ipo-a" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.label)}${ico('ext', 'sm')}</a>`).join('');
  return a ? `<div class="ipo-links">${a}</div>` : '';
}

function rdNewsTbl(ns) {
  if (!ns.length) return RD_NONE;
  return `<table class="ipo-tbl rd-tbl-n"><thead><tr><th>날짜</th><th>기사</th><th>매체</th></tr></thead><tbody>${ns.map((n) => `<tr>
    <td>${esc(n.dt) || '–'}</td><td>${n.url ? `<a class="rd-link" href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">${esc(n.title)}</a>` : esc(n.title)}</td><td>${esc(n.src)}</td></tr>`).join('')}</tbody></table>`;
}
const rdNewsBox = (ns) => rdBox('관련 기사', rdNewsTbl(ns), ns.length ? `${ns.length}건` : '');

/* 주요 손익: ipo.js 연락처 탭 표와 같은 모양(억 원, 숫자만 오른쪽 정렬). 연도는 자료에 있는 최근 3개 */
function rdPnl(fin, years, keep = 3) { // n = 보일 칸 수(팩트시트는 연간 3개년 + 반기·분기 한 칸)
  const ys = years.slice(-keep), cols = ys.map((y) => [y, ...fin.years[y].slice(0, 3).map(rdNum)]);
  if (!cols.some((c) => c.slice(1).some((v) => v != null))) return '';
  const n = (v) => (v == null ? '–' : v.toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
  const pct = (a, b) => (a == null || !b ? '–' : `${(a / b * 100).toFixed(1)}%`);
  const row = (k, f, cls = '') => `<tr class="${cls}"><td>${k}</td>${cols.map((c) => { const t = f(c); return `<td${t.startsWith('-') ? ' class="neg"' : ''}>${t}</td>`; }).join('')}</tr>`;
  return rdBox('주요 손익', `<table class="ipo-pnl"><thead><tr><th>억 원</th>${cols.map((c) => `<th>${esc(c[0])}</th>`).join('')}</tr></thead><tbody>
    ${row('매출액', (c) => n(c[1]))}
    ${row('영업이익', (c) => n(c[2]))}
    ${row('OPM', (c) => pct(c[2], c[1]), 'r')}
    ${row('당기순이익', (c) => n(c[3]))}
    ${row('NPM', (c) => pct(c[3], c[1]), 'r')}
    </tbody></table>`, [fin.basis, fin.src].map(rdStr).filter(Boolean).map(esc));
}

/* 펼친 행 머리: 요약 한 줄 + 컨택 상태 + 메모 + 작성자(+ extra = 주관사 선정 행의 팩트시트 요청), 그리고 파이프라인(좁으면 요약 줄 오른쪽) */
function rdDhead(tab, x, sum, extra = '') {
  const key = rdKey(tab, x.id), m = rdMark(key), st = rdSt(key);
  const off = x.guess ? ' disabled' : ''; // 분류 전 임시 카드는 컨택 상태·메모를 막는다
  return `<div class="ipo-dhead">
      ${sum ? `<p class="ipo-sum1">${esc(sum)}</p>` : '<p></p>'}
      <div class="ipo-acts"${x.guess ? ' title="분류가 끝난 뒤 남길 수 있습니다"' : ''}><div class="seg ipo-seg">${RD_STATUS.map((s) => `<button type="button" class="${s === st ? 'on' : ''}" aria-pressed="${s === st}" data-rd-st="${s}"${off}>${s}</button>`).join('')}</div>
        <input class="input ipo-note" data-rd-note placeholder="메모" maxlength="300" value="${esc(m?.note || '')}" aria-label="메모"${off}>
        <span class="ipo-by">${esc(rdByText(m))}</span>${extra}${x.guess || x.isGp ? '' : fqHead(key, x)}</div>${rdPipe(tab, x)}
    </div>`;
}

const RD_PIPE_SRC = { yesim: '상장 준비', sell: '펀드 만기', bids: '입찰딜' };
// '있음' 링크의 data-pp-ref = 파이프라인 화면이 그 딜을 펼쳐 보여 줄 때 쓰는 ref. 분류 전 임시 카드는 올리기 버튼이 없다
function rdPipe(tab, x) {
  if (typeof pipeAdd !== 'function' || x.isGp) return '';
  const ref = rdKey(tab, x.id);
  let has = false;
  try { has = typeof pipeHas === 'function' && !!pipeHas(ref); } catch { /* 모르면 올리기 버튼 */ }
  return has ? `<a class="ipo-a rd-pipe" href="#deals/pipeline" data-pp-ref="${esc(ref)}">${ico('done', 'sm')}파이프라인에 있음</a>`
    : x.guess ? '' : `<button type="button" class="btn sm rd-pipe" data-rd-pipe>${ico('plus', 'sm')}파이프라인에 올리기</button>`;
}

// 다시 그린 조각이 지금과 같으면 그대로 둔다 — WebKit은 화면 위쪽 밖에서 같은 것으로 갈아 끼워도 스크롤 자리를 밀어, 보기 링크로 맞춘 자리가 어긋난다.
// 다르면 바꾸되, 조각이 화면 위 가장자리보다 위에서 시작하면 그 행 아래 끝이 움직인 만큼 .scroll을 되돌려 보던 줄을 그대로 둔다('올리기' 버튼과 '있음' 링크는 높이가 다르다.
// 높이 차가 아니라 아래 끝 위치를 재므로, 스크롤 맨 아래에서 브라우저가 이미 당긴 만큼은 다시 빼지 않는다)
function rdSwap(el, html) {
  const t = document.createElement('template'); t.innerHTML = html.trim();
  const n = t.content.firstElementChild;
  if (n && n.isEqualNode(el)) return;
  const sc = el.closest('.scroll'), row = el.closest('.ipo-row');
  const above = sc && row && el.getBoundingClientRect().top < sc.getBoundingClientRect().top, b0 = above ? row.getBoundingClientRect().bottom : 0;
  if (n) el.replaceWith(n); else el.remove();
  const dy = above ? row.getBoundingClientRect().bottom - b0 : 0;
  if (Math.abs(dy) >= 0.5) sc.scrollTop += dy;
}

/* 행을 갈아 끼울 때 보던 자리를 지킨다 — .ipo-page는 브라우저 스크롤 고정을 꺼 두었으므로(ipo.css) 직접 맞춘다.
   기준 행은 key 행이 화면에 조금이라도 보이면 그 행, 아니면 머리가 화면 안에 있는 맨 위 행(없으면 화면 맨 위에 걸친 행).
   재는 자리는 기준 행 바로 위(앞에 보이는 형제의 아래 바깥 여백 끝, 없으면 자기 위 바깥 여백 끝)라, 기준 행 자신이 펼쳐지며 생기는 여백·테두리는 그대로 두고
   그 위에서 바뀐 높이만 .scroll로 되돌린다(위 행이 접혀도 보던 줄이 그대로). 바뀐 것이 없으면 scrollTop을 쓰지 않는다(하던 스크롤이 끊기지 않게) */
function rdHold(b, key, fn) {
  const sc = b && b.closest('.scroll'); if (!sc) return fn();
  const tb = document.querySelector('.tabbar'), t = sc.getBoundingClientRect().top, e = t + sc.clientHeight - (tb ? tb.offsetHeight : 0);
  const rows = [...b.querySelectorAll('.ipo-row[data-id]')], at = (r) => r.getBoundingClientRect(), k = key == null ? null : rows.find((r) => r.dataset.id === key);
  const pin = (k && at(k).bottom > t && at(k).top < e ? k : null) || rows.find((r) => at(r).top >= t && at(r).top < e) || rows.find((r) => at(r).top < t && at(r).bottom > t);
  if (!pin) return fn();
  const up = (r) => { let p = r.previousElementSibling; while (p && !p.getClientRects().length) p = p.previousElementSibling;
    return p ? at(p).bottom + (parseFloat(getComputedStyle(p).marginBottom) || 0) : at(r).top - (parseFloat(getComputedStyle(r).marginTop) || 0); };
  const id = pin.dataset.id, y0 = up(pin), out = fn();
  const now = [...b.querySelectorAll('.ipo-row[data-id]')].find((r) => r.dataset.id === id), dy = now ? up(now) - y0 : 0;
  if (Math.abs(dy) >= 0.5) sc.scrollTop += dy;
  return out;
}

// 펼친 행의 파이프라인 버튼만 다시 그린다(행을 통째로 다시 그리면 그사이 같은 행에 치던 메모가 사라진다). id가 없으면 펼친 행 전부
function rdPipeDraw(tab, id) {
  if (rdS.tab !== tab || !rdS.host || !rdS.host.isConnected) return;
  rdS.host.querySelectorAll('#rd-body .ipo-row.open[data-id]').forEach((r) => {
    if (id != null && r.dataset.id !== id) return;
    const x = rdFind(tab, r.dataset.id), p = r.querySelector('.ipo-dhead > .rd-pipe');
    if (x && p) rdSwap(p, rdPipe(tab, x)); // 화면 위에 걸치거나 위 밖이면 rdSwap이 그 행 아래 끝이 움직인 만큼 되돌린다
  });
}

async function rdPipeAdd(tab, btn) {
  const id = btn.closest('.ipo-row')?.dataset.id, x = id != null ? rdFind(tab, id) : null;
  if (!x || x.guess || btn.disabled || typeof pipeAdd !== 'function') return;
  btn.disabled = true;
  try { await pipeAdd({ src: RD_PIPE_SRC[tab], ref: rdKey(tab, x.id), name: x.name }); }
  catch (e) { toast(e?.message || '파이프라인에 올리지 못했습니다.'); }
  rdPipeDraw(tab, x.id);
}

/* ---------- 예심청구 ---------- */
// 진행 칸: 상태 + (상장은 상장일, 결과가 났으면 결과일, 심사 중이면 청구 후 며칠째)
function rdYsProg(x) {
  const st = x.status, n = st === '심사중' && x.filed ? diffDays(today(), x.filed) + 1 : 0;
  const d = st === '상장' && x.listed ? x.listed : x.decided;
  return {
    label: rdYsLabel(st), cls: st === '승인' ? 'rd-ok' : st === '철회' || st === '미승인' ? 'rd-off' : '',
    sub: d ? rdMd(d) : n > 0 ? `${n}일째` : '',
  };
}

// 대표주관사(주관사순 묶음 기준)
const rdLead = (x) => (x.mn ? x.lead[0] : rdSplit(x.broker)[0]) || '';
// 목록을 묶음 머리({grp, n}) + 행으로 펼친다. order: 묶음 이름 정렬
function rdGroups(list, keyOf, order) {
  const m = new Map();
  list.forEach((x) => { const k = keyOf(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); });
  return [...m.keys()].sort((a, b) => order(a, b, m)).flatMap((k) => [{ grp: k, n: m.get(k).length }, ...m.get(k)]);
}

/* 전체: 주관사 선정(청구 전)도 함께, 진행 순서 묶음으로. 주관사순은 어느 필터에서든 대표주관사 묶음(맡은 곳이 많은 순).
   주관사 선정 행의 날짜는 선정일이라 청구일순·결과일순에서는 선정일로 비교한다 */
function rdYsList() {
  const s = rdS.yesim, d = s.data; if (!d) return [];
  const q = s.q.trim().toLowerCase();
  const keep = (x) => (!q || x.q.includes(q)) && rdFinOk(x, s);
  const mns = d.mandates.filter((x) => x.pre && keep(x)), its = d.items.filter(keep);
  const pick = { review: (x) => x.status === '심사중', ok: (x) => x.status === '승인', drop: (x) => x.status === '철회' || x.status === '미승인', new: (x) => x.isNew }[s.f];
  const mixed = s.f === 'all';
  const list = s.f === 'mandate' ? mns : mixed ? [...mns, ...its] : its.filter(pick || (() => true));
  const day = (x) => (x.mn ? x.selected : x.filed);
  const byDay = (a, b) => day(b).localeCompare(day(a)) || a.name.localeCompare(b.name, 'ko');
  list.sort({
    decided: (a, b) => (b.decided || day(b)).localeCompare(a.decided || day(a)) || byDay(a, b),
    rev: (a, b) => (b.rev ?? -1e15) - (a.rev ?? -1e15) || byDay(a, b),
  }[s.sort] || byDay);
  if (s.sort === 'broker') return rdGroups(list, (x) => rdLead(x) || '주관사 미정', (a, b, m) => (a === '주관사 미정') - (b === '주관사 미정') || m.get(b).length - m.get(a).length || a.localeCompare(b, 'ko'));
  if (!mixed) return list;
  const rank = (k) => { const i = RD_YS_ORDER.indexOf(k); return i < 0 ? RD_YS_ORDER.length : i; };
  return rdGroups(list, (x) => (x.mn ? '주관사선정' : x.status || '기타'), (a, b) => rank(a) - rank(b) || a.localeCompare(b, 'ko'));
}
const rdGrpRow = (x) => `<div class="rd-grp"><b>${esc(x.grp === '주관사선정' ? '주관사 선정' : rdYsLabel(x.grp))}</b><span>${x.n}곳</span></div>`;
/* 행에 단계명을 쓸지: 묶음 제목(전체의 진행 순서 묶음)이나 필터(주관사 선정·심사 중·승인)가 이미 단계를 말하면 쓰지 않는다.
   단계가 섞이는 곳(새 소식·철회·미승인, 주관사순 묶음, 맨 아래 '컨택한 곳'·'관심 없음' 묶음)만 쓴다 */
function rdYsStageOn(x) {
  const s = rdS.yesim;
  if (s.f === 'new' || s.f === 'drop' || s.sort === 'broker') return true;
  return rdSt(rdKey('yesim', x.id)) !== RD_STATUS[0] || rdIsSkip('yesim', x.id);
}
// 진행 칸: 단계를 쓰면 단계 + 보조 줄(경과·결과일), 아니면 경과 한 줄(결과일은 단계와 함께 — 날짜만 두면 무슨 날인지 모른다)
function rdProgCell(x, p) {
  if (rdYsStageOn(x)) return `${p.label ? `<span class="${p.cls || ''}">${esc(p.label)}</span>` : RD_NA}${p.sub ? `<div class="ipo-sub">${esc(p.sub)}</div>` : ''}`;
  if (!p.sub) return RD_NA;
  return /(일|개월)째$/.test(p.sub) ? esc(p.sub) : `<span class="${p.cls || ''}">${esc(p.label)}</span> ${esc(p.sub)}`;
}
// 폰 둘째 줄: 주관사 | 업종. 주관사순 묶음(제목이 주관사)이면 주관사 대신 단계
const rdYsPair = (x, lead, sector) => rdPair([[rdS.yesim.sort === 'broker' ? esc(x.mn ? '주관사 선정' : rdYsProg(x).label) : lead ? rdNm(lead) : '', 'rd-w1'], [esc(sector)]]);

/* 목록 칸은 값 한 줄씩(회사 칸만 업종 보조 줄). 시장·공동주관사·영업이익·대표 이름은 펼친 칸에 있다.
   카드가 좁으면 최근 매출·대표전화를 접는다(주관사는 필터로 쓸 만큼 중요해 남긴다) */
const RD_YS_HEAD = '<div class="ipo-head ipo-cols"><div>청구일</div><div>회사</div><div>진행</div><div>주관사</div><div class="rd-c2">최근 매출</div><div class="rd-c2">대표전화</div><div class="rd-h-st">컨택 상태</div></div>';

function rdYsRow(x) {
  const open = rdS.yesim.open.has(x.id), st = rdSt(rdKey('yesim', x.id)), p = rdYsProg(x), br = rdSplit(x.broker);
  return `<div class="ipo-row${open ? ' open' : ''}${rdDoneCls(st)}" data-id="${esc(x.id)}">
    <div class="ipo-line ipo-cols">
      <div>${rdMd(x.filed) || RD_NA}</div>
      <div class="ipo-c-name"><button type="button" class="ipo-ttl" aria-expanded="${open}">${rdNm(x.name)}</button>${rdSpB('yesim', x)}${typeof spClsTag === 'function' ? spClsTag(x) : ''}<div class="ipo-sub">${esc(x.product || x.sector)}</div>${rdYsPair(x, br[0], x.product || x.sector)}</div>
      <div class="rd-mh">${rdProgCell(x, p)}</div>
      <div class="rd-mh">${br.length ? rdNm(br[0]) : RD_NA}</div>
      <div class="rd-mh rd-c2">${x.rev != null ? rdEok(x.rev) : RD_NA}</div>
      <div class="rd-mh rd-c2">${x.phone ? esc(x.phone) : RD_NA}</div>
      <div class="ipo-c-st">${rdStSel('yesim', x, st)}${rdChev()}</div>
    </div>${open ? rdYsDetail(x) : ''}</div>`;
}

function rdYsDetail(x) {
  const p = rdYsProg(x), sum = x.product || x.sector;
  const links = rdLinkRow([{ url: rdUrl(x.home), label: '홈페이지' }, { url: rdHttp(x.kindUrl) ? x.kindUrl : '', label: 'KIND' }, { url: rdHttp(x.dartUrl) ? x.dartUrl : '', label: 'DART 원문' }]);
  const contact = `${x.ceo ? `<div class="ipo-lead"><div class="ipo-lead-k">대표이사</div><div class="ipo-lead-v">${rdNm(x.ceo)}</div></div>` : ''}
      ${rdKv('대표전화', rdTel(x.phone))}${rdKv('주소', esc(x.addr))}${rdKv('주관사', rdNm(x.broker))}${rdKv('설립', esc(rdYmd(x.founded)))}${links}`;
  // 상장한 회사는 신규상장 탭에서 그 회사를 펼쳐 보여 준다(ipo.js data-ipo-go). 신규상장 자료를 이미 읽었으면 그 목록에 있는 회사만
  const ipoItems = typeof ipoState === 'object' && Array.isArray(ipoState.data?.items) ? ipoState.data.items : null;
  const toIpo = x.code && typeof renderIpo === 'function' && (!ipoItems || ipoItems.some((i) => i.code === x.code)) ? `<div class="ipo-links"><a class="ipo-a" href="#deals/ipo" data-ipo-go="${esc(x.code)}">신규상장에서 보기${ico('right', 'sm')}</a></div>` : '';
  const flow = `${rdKv('상태', p.label ? rdDateDd(p.label, esc(p.sub)) : '')}${x.product && x.sector && x.product !== x.sector ? rdKv('업종', esc(x.sector)) : ''}${rdKv('주관사 선정', x.mnDay ? rdDateDd(x.mnDay, rdMnGap(x.mnDay, x.filed)) : '')}${rdKv('청구일', esc(x.filed))}${rdKv('결과일', esc(x.decided))}${rdKv('상장일', esc(x.listed))}${rdKv('종목코드', esc(x.code))}
      ${rdKv('상태 변경', esc(x.changedAt))}${rdKv('상장 유형', esc(x.type))}${rdKv('시장', esc(x.market))}${rdKv('기술특례', esc(x.techSpecial))}${toIpo}`;
  return `<div class="ipo-detail">${rdDhead('yesim', x, sum)}
    <div class="ipo-pane"><div class="ipo-stack">${fqBox(rdKey('yesim', x.id), x, '상장 준비')}
      <div class="ipo-two-col">
        <div class="ipo-stack">${rdBox('컨택 포인트', contact.trim() ? contact : RD_NONE)}${rdBox('진행', flow.trim() ? flow : RD_NONE)}</div>
        <div class="ipo-stack">${x.fin ? rdPnl(x.fin, x.years) : ''}${rdHoldersBox(x.holders)}</div>
      </div>
      ${rdNewsBox(x.news)}
    </div></div>
  </div>`;
}

function rdHoldersBox(hs) {
  const fi = hs.filter((h) => h.fi), fiPct = fi.filter((h) => h.pct != null);
  const fiSub = fi.length ? [`FI ${fi.length}곳`, fiPct.length ? rdPct(Math.round(fiPct.reduce((a, h) => a + h.pct, 0) * 100) / 100) : ''] : '';
  const holders = hs.length ? `<table class="ipo-tbl rd-tbl-h"><thead><tr><th>주주</th><th>지분율</th><th>구분</th></tr></thead><tbody>${hs.map((h) => `<tr><td>${rdNm(h.name)}</td><td>${h.pct != null ? rdPct(h.pct) : '–'}</td><td>${h.top ? '최대주주' : h.fi ? 'FI' : ''}</td></tr>`).join('')}</tbody></table>` : RD_NONE;
  return rdBox('주주·FI', holders, fiSub);
}

/* ---------- 주관사 선정(예심청구 화면 '주관사 선정' 필터) ---------- */
// a부터 b까지 꽉 찬 개월 수(YYYY-MM-DD)
const rdMonths = (a, b) => { const [y1, m1, d1] = a.split('-').map(Number), [y2, m2, d2] = b.split('-').map(Number); return (y2 - y1) * 12 + m2 - m1 - (d2 < d1 ? 1 : 0); };
// 예심 행 진행 상자: 주관사 선정일부터 청구일까지(한 달이 안 되면 일수)
function rdMnGap(sel, filed) {
  const n = filed ? diffDays(filed, sel) : -1;
  if (n < 0) return '';
  const m = rdMonths(sel, filed);
  return m >= 1 ? `청구까지 ${m}개월` : `청구까지 ${n}일`;
}
// 진행 칸: 선정일부터 n개월째(선정한 달 = 1개월째)
function rdMnProg(x) {
  const n = x.selected && x.selected <= today() ? rdMonths(x.selected, today()) + 1 : 0;
  return { label: '주관사 선정', sub: n > 0 ? `${n}개월째` : '' };
}

const RD_MN_HEAD = RD_YS_HEAD.replace('청구일', '선정일');

function rdMnRow(x) {
  const open = rdS.yesim.open.has(x.id), st = rdSt(rdKey('yesim', x.id)), p = rdMnProg(x);
  return `<div class="ipo-row${open ? ' open' : ''}${rdDoneCls(st)}" data-id="${esc(x.id)}">
    <div class="ipo-line ipo-cols">
      <div>${rdMd(x.selected) || RD_NA}${x.last && x.last !== x.selected ? `<div class="ipo-sub" title="마지막 기사일">기사 ${esc(rdMd(x.last))}</div>` : ''}</div>
      <div class="ipo-c-name"><button type="button" class="ipo-ttl" aria-expanded="${open}">${rdNm(x.name)}</button>${x.isNewC ? '<span class="rd-fs-tag">신규</span>' : ''}${x.fs ? '<span class="rd-fs-tag">팩트시트</span>' : ''}${rdSpB('yesim', x)}${typeof spClsTag === 'function' ? spClsTag(x) : ''}<div class="ipo-sub">${esc(x.sector)}</div>${rdYsPair(x, x.lead[0], x.sector)}</div>
      <div class="rd-mh">${rdProgCell(x, p)}</div>
      <div class="rd-mh">${x.lead.length ? rdClamp(x.lead.join(', '), rdNm) : RD_NA}</div>
      <div class="rd-mh rd-c2">${x.rev != null ? rdEok(x.rev) : '<span class="muted">확인 불가</span>'}</div>
      <div class="rd-mh rd-c2">${x.phone ? esc(x.phone) : RD_NA}</div>
      <div class="ipo-c-st">${rdStSel('yesim', x, st)}${rdChev()}</div>
    </div>${open ? rdMnDetail(x) : ''}</div>`;
}

// 팩트시트 값 끝의 출처('[한국경제 2026.03]')는 흐리게
const rdFsT = (s) => esc(s).replace(/\[[^[\]]{1,40}\]/g, '<span class="muted">$&</span>');
const rdFsKv = (k, v) => rdKv(k, v ? rdFsT(v) : '');
const rdFsUl = (a) => `<ul class="ipo-ul">${a.map((s) => `<li>${rdFsT(s)}</li>`).join('')}</ul>`;

/* 펼친 칸 맨 위 팩트시트 묶음: 사업·제품 / 투자 현황 / 라운드 / 컨택 경로 / 포인트·리스크 / 출처 */
function rdFsGroup(f, head = true) { // head=false: 머리는 부르는 쪽(fsq.js 팩트시트 칸)이 그린다
  const total = f.total != null ? (f.total === 0 ? '없음' : rdEok(f.total)) : '';
  const inv = `${rdFsKv('딜 상황', f.deal)}${rdFsKv('투자 단계', f.stage)}${rdKv('누적 투자', [esc(total), f.totalNote ? `<span class="muted">${rdFsT(f.totalNote)}</span>` : ''].filter(Boolean).join(' '))}${rdFsKv('최근 밸류', f.valuation)}
      ${rdFsKv('Pre-IPO', f.preIpo)}${rdFsKv('주요 FI', f.fi)}${rdFsKv('계획', f.plan)}`;
  const biz = `${rdFsKv('사업', f.biz)}${rdFsKv('주요 제품', f.product)}`;
  const rounds = f.rounds.length ? rdBox('투자 라운드', `<table class="ipo-tbl rd-tbl-r"><thead><tr><th>시기</th><th>라운드</th><th>금액</th><th>투자자</th></tr></thead><tbody>${f.rounds.map((r) => `<tr>
    <td>${rdFsT(r.when) || '–'}</td><td>${rdFsT(r.round) || '–'}</td><td>${rdFsT(r.amount) || '–'}</td><td>${rdFsT(r.investors) || '–'}</td></tr>`).join('')}</tbody></table>`, `${f.rounds.length}건`) : '';
  const contact = f.contact.length ? `<ul class="ipo-ul">${f.contact.map((c) => `<li>${c.who ? `<span class="rd-strong">${rdFsT(c.who)}</span>${c.how ? '<br>' : ''}` : ''}${rdFsT(c.how)}</li>`).join('')}</ul>` : RD_NONE;
  const pnls = (f.fin || []).map((p) => rdPnl(p.fin, p.years, 4)).filter(Boolean);
  const pnl = pnls.length > 1 ? `<div class="ipo-two-col">${pnls.join('')}</div>` : pnls.join('');
  const pr = [['포인트', f.points], ['리스크', f.risks]].filter(([, a]) => a.length).map(([k, a]) => `<div class="rd-fs-k">${k}</div>${rdFsUl(a)}`).join('');
  return `${head ? `<div class="rd-fsh">팩트시트${f.made ? `<span class="muted">작성 ${esc(f.made)}</span>` : ''}</div>` : ''}
      <div class="ipo-two-col">${rdBox('사업·제품', biz.trim() ? biz : RD_NONE)}${rdBox('투자 현황', inv.trim() ? inv : RD_NONE)}</div>
      ${pnl}${rounds}
      <div class="ipo-two-col">${rdBox('컨택 경로', contact)}${rdBox('포인트·리스크', pr || RD_NONE)}</div>
      ${f.sources.length ? rdBox('출처', rdFsUl(f.sources)) : ''}
      <div class="rd-fsh">회사 정보</div>`;
}

function rdMnDetail(x) {
  const p = rdMnProg(x);
  const links = rdLinkRow([{ url: rdUrl(x.home), label: '홈페이지' }, { url: rdHttp(x.dartUrl) ? x.dartUrl : '', label: 'DART 원문' }]);
  // 기사 속 이름과 DART 법인명이 다르면 법인명을 맨 위에
  const contact = `${x.dartName && x.dartName !== x.name ? rdKv('DART 법인명', rdNm(x.dartName)) : ''}${x.ceo ? `<div class="ipo-lead"><div class="ipo-lead-k">대표이사</div><div class="ipo-lead-v">${rdNm(x.ceo)}</div></div>` : ''}
      ${rdKv('대표전화', rdTel(x.phone))}${rdKv('주소', esc(x.addr))}${rdKv('설립', esc(rdYmd(x.founded)))}${links}`;
  const flow = `${rdKv('선정일', x.selected ? rdDateDd(x.selected, p.sub) : '')}${rdKv('마지막 기사', esc(x.last))}${rdKv('대표주관사', x.lead.map(rdNm).join(', '))}${rdKv('공동주관사', x.co.map(rdNm).join(', '))}
      ${rdKv('목표 시장', esc(x.market))}${rdKv('목표 시기', esc(x.target))}${rdKv('기술특례', esc(x.tech))}${rdKv('내용', esc(x.line))}`;
  const pnl = (x.fin && rdPnl(x.fin, x.years)) || rdBox('주요 손익', `<p class="ipo-p muted">${esc(x.finNote || '확인 불가')}</p>`);
  return `<div class="ipo-detail">${rdDhead('yesim', x, x.sector)}
    <div class="ipo-pane"><div class="ipo-stack">${fqBox(rdKey('yesim', x.id), x, '주관사 선정')}
      <div class="ipo-two-col">
        <div class="ipo-stack">${rdBox('컨택 포인트', contact.trim() ? contact : RD_NONE)}${rdBox('진행', flow.trim() ? flow : RD_NONE)}</div>
        <div class="ipo-stack">${pnl}${x.holders.length ? rdHoldersBox(x.holders) : ''}</div>
      </div>
      ${rdNewsBox(x.news)}
    </div></div>
  </div>`;
}

/* 목록 아래: KIND 목록에 아직 없는 회사의 청구 전 신호(뉴스) */
function rdSignals() {
  const s = rdS.yesim, d = s.data;
  if (!d || !d.signals.length || !['all', 'new'].includes(s.f)) return '';
  const q = s.q.trim().toLowerCase(), d7 = ymd(addDays(new Date(), -7));
  const list = d.signals.filter((x) => (!q || x.q.includes(q)) && (s.f !== 'new' || (x.dt && x.dt >= d7)));
  const row = (x) => `<div class="ipo-row rd-static rd-sig"><div class="ipo-line ipo-cols">
      <div>${rdMd(x.dt) || RD_NA}${x.kind ? `<div class="ipo-sub rd-mi rd-alt">${esc(x.kind)}</div>` : ''}${x.src ? `<div class="ipo-sub rd-mi">${esc(x.src)}</div>` : ''}</div>
      <div class="ipo-c-name"><span class="rd-strong">${rdNm(x.name) || RD_NA}</span></div>
      <div class="rd-mh rd-c2">${esc(x.kind) || RD_NA}</div>
      <div class="rd-span3">${x.url ? `<a class="rd-link" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a>` : esc(x.title) || RD_NA}</div>
      <div class="rd-mh">${esc(x.src) || RD_NA}</div>
    </div></div>`;
  return `<section class="card ipo-card rd-card2"><div class="card-head"><h2>청구 전 신호 <span class="n">${list.length}</span></h2></div>
    ${list.length ? `<div class="ipo-head ipo-cols"><div>날짜</div><div>회사</div><div class="rd-c2">신호</div><div class="rd-span3">기사</div><div>매체</div></div>${moreList('rd-sig', list, row, { sig: JSON.stringify([s.q, s.f]) })}` : '<div class="empty">조건에 맞는 신호가 없습니다.</div>'}</section>`;
}

/* ---------- 펀드 만기 › VC 앵글(옛 이름 매각희망, FI 회수, 구주 매물) ---------- */
function rdSellOk(x, s) {
  const p = x.p;
  if ((s.sp || (typeof spOnly === 'function' && spOnly())) && !rdSp('sell', x).sp) return false;
  if (typeof ffOk === 'function' && !ffOk(s, { rev: p.rev, op: p.op, gr: p.gr })) return false;
  if (s.prof === 'turn' && !p.turn) return false;
  if (s.pre && !x.pre) return false;
  if (s.ipo && !x.ipo) return false;
  if (s.audit && (x.art || x.est)) return false;
  if (s.exp && !(x.kind === '만기' && x.dd != null && rdExpK(x.dd) === s.exp)) return false;
  if (s.cof && !coOfSell(x.id)) return false;
  return true;
}
function rdSellList() {
  const s = rdS.sell, d = s.data; if (!d) return [];
  const q = s.q.trim().toLowerCase();
  let list = d.items.filter((x) => (!q || x.q.includes(q)) && rdSellOk(x, s));
  if (s.f !== 'all') list = list.filter((x) => x.kind === s.f);
  // 물어볼 때 순(2026-12-28, 구주는 만기 6개월쯤 전에는 물어야 함). 그 안에서는 만기 가까운 순.
  // ① 문의 시기(5개월에서 1년 남음) ② 1년 이상 남음 ③ 5개월 안(이미 돌고 난 경우가 많음) ④ 지난 만기(최근에 지난 순) ⑤ 만기가 없는 철회·뉴스(최근 날짜순).
  // 묶음 머리 없이 한 목록, 나머지 조건은 필터로
  const RK = { ask: 0, far: 1, soon: 2, past: 3 };
  const rank = (x) => (x.kind === '만기' && x.dd != null ? RK[rdExpK(x.dd)] : 4);
  const key = (x) => (rank(x) < 3 ? x.dd : rank(x) === 3 ? -x.dd : 0);
  return list.sort((a, b) => rank(a) - rank(b) || key(a) - key(b) || String(b.date || '').localeCompare(String(a.date || '')) || a.name.localeCompare(b.name, 'ko'));
}

// 칸(2026-11-18): 날짜(신호·때) | 회사(상장 목표) | 매도 후보(지분율) | 매출 | 영업이익 | 성장률 | 컨택 상태. 근거 한 줄은 펼친 칸 머리에.
// 카드가 좁으면 매도 후보를 접는다(radar.css .rd-sell). 종목코드는 펼친 칸에
const RD_SELL_HEAD = '<div class="ipo-head ipo-cols"><div>날짜</div><div>회사</div><div class="rd-c2">매도 후보</div><div>매출</div><div>영업이익</div><div>성장률</div><div class="rd-h-st">컨택 상태</div></div>';
const rdGr = (v) => (v == null ? '' : `<span class="${v > 0 ? 'pe-up' : v < 0 ? 'pe-dn' : ''}">${v > 0 ? '+' : ''}${v.toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%</span>`);
const rdOp = (v) => (v == null ? '' : v < 0 ? `<span class="pe-dn">${rdEok(v)}</span>` : rdEok(v));
const RD_TURN = '<span class="rd-turn">흑자 전환</span>';
const RD_EST_TIP = '운용사 이름으로 추정한 조합, 컨택 전 실제 보유 확인 필요';
const rdArtTags = (x) => `${x.art ? '<span class="rd-fs-tag rd-art" title="감사보고서 주주 표 없음, 기사·THE VC 투자사로 연결">출처: 기사</span>' : ''}${x.est ? `<span class="rd-fs-tag rd-est" title="${RD_EST_TIP}">조합 추정</span>` : ''}`;
const RD_BIG = 3000; // 매출 3,000억 이상은 '대형' 표시만(거르지 않음, CONTRACT.md 11/18)

// 날짜 보조 줄: 만기는 지난 만기도 기간 제한 없이 n일 지남(만기 임박 조합과 같은 기준)
// 펼친 행 날짜 + D-day: 사이에 줄바꿈 자리(<wbr>)를 두고 간격 8은 날짜 쪽 오른쪽 여백으로 — 칸이 좁으면 D-day만 한 덩어리로 다음 줄 첫머리에(radar.css .rd-dt·.rd-dd)
const rdDateDd = (d, dd) => (dd ? `<span class="rd-dt">${esc(d)}</span><wbr><span class="rd-dd">${dd}</span>` : esc(d));
const rdSellDd = (x) => (x.kind === '만기' ? rdExp(x.date) : rdDday(x.date));

function rdSellRow(x) {
  const open = rdS.sell.open.has(x.id), st = rdSt(rdKey('sell', x.id)), pct = rdPct(x.pct), p = x.p;
  // 폰 둘째 줄: 신호·때(만기 D-13, 철회 17일 전) | 매출·영업이익. 신호는 필터로 하나를 골랐으면 뺀다. 매도 후보는 펼친 칸에
  const dd = rdSellDd(x), kind = rdS.sell.f === 'all' ? esc(x.kind) : '';
  const when = [kind && `<span class="rd-lb">${kind}</span>`, dd || esc(rdMd(x.date))].filter(Boolean).join(' ');
  const perf = [p.rev != null ? `<span class="rd-lb">매출</span> ${rdEok(p.rev)}` : '', p.op != null ? `<span class="rd-lb">영업이익</span> ${rdOp(p.op)}` : ''].filter(Boolean).join(' ');
  const ipoT = x.ipo ? x.ipo.target || (x.ipo.broker ? `주관사 ${x.ipo.broker}` : x.ipo.stage) : '';
  const tags = `${x.pre ? '<span class="rd-fs-tag">Pre-IPO 후보</span>' : ''}${x.isNew ? '<span class="rd-fs-tag">신규</span>' : ''}${p.rev != null && p.rev >= RD_BIG ? '<span class="rd-fs-tag rd-big">대형</span>' : ''}${rdArtTags(x)}${rdSpB('sell', x)}${coBadge(coOfSell(x.id))}`;
  return `<div class="ipo-row${open ? ' open' : ''}${rdDoneCls(st)}" data-id="${esc(x.id)}">
    <div class="ipo-line ipo-cols">
      <div>${rdMd(x.date) || RD_NA}<div class="ipo-sub">${kind ? `${kind} ` : ''}${dd}</div></div>
      <div class="ipo-c-name"><button type="button" class="ipo-ttl" aria-expanded="${open}">${rdNm(x.name)}</button>${tags}${ipoT ? `<div class="ipo-sub">상장 목표 ${esc(ipoT)}</div>` : ''}${rdPair([[when, 'rd-w2'], [perf || esc(pct)]])}</div>
      <div class="rd-mh rd-c2">${rdClamp(x.seller, rdNm)}${pct ? `<div class="ipo-sub">지분 ${esc(pct)}</div>` : ''}</div>
      <div class="rd-mh">${p.rev != null ? rdEok(p.rev) : RD_NA}${p.fy ? `<div class="ipo-sub">${esc(p.fy)}년</div>` : ''}</div>
      <div class="rd-mh">${p.op != null ? rdOp(p.op) : RD_NA}${p.turn ? `<div class="ipo-sub">${RD_TURN}</div>` : ''}</div>
      <div class="rd-mh">${p.gr != null ? rdGr(p.gr) : RD_NA}</div>
      <div class="ipo-c-st">${rdStSel('sell', x, st)}${rdChev()}</div>
    </div>${open ? rdSellDetail(x) : ''}</div>`;
}

function rdSellDetail(x) {
  const f = x.fund, dd = rdSellDd(x), p = x.p;
  const ev = `${rdKv('신호', esc(x.kind))}${rdKv('날짜', x.date ? rdDateDd(x.date, dd) : '')}
      ${rdKv('매도 후보', rdNm(x.seller))}${rdKv('지분율', esc(rdPct(x.pct)))}${rdKv('종목코드', esc(x.code))}${rdKv('출처', x.art || x.est ? rdArtTags(x) : '')}${rdLinkRow(x.links)}`;
  const fdd = f ? rdExp(f.expiry) : '';
  const fb = f ? `${rdKv('조합명', rdNm(f.name))}${rdKv('운용사', rdNm(f.gp))}${rdKv('결성일', esc(rdYmd(f.formed)))}${rdKv('만기일', f.expiry ? rdDateDd(rdYmd(f.expiry), fdd) : '')}${rdKv('결성액', esc(f.size))}` : '';
  const base = rdBox('근거', ev.trim() ? ev : RD_NONE);
  const pnl = p.fin ? rdPnl(p.fin, p.years) : '';
  const i = x.ipo, ib = i ? `${rdKv('단계', esc(i.stage))}${rdKv('주관사', rdNm(i.broker))}${rdKv('선정일', esc(i.selected))}${rdKv('최근 기사', esc(i.last))}${rdKv('상장 목표', esc(i.target))}
      <div class="ipo-links"><a class="ipo-a" href="#deals/yesim" data-rd-ys="${esc(x.name)}">상장 준비에서 보기${ico('right', 'sm')}</a></div>` : '';
  const right = [pnl, ib ? rdBox('상장 준비', ib) : ''].join('');
  const left = fb ? `<div class="ipo-stack">${base}${rdBox('조합', fb)}</div>` : base;
  return `<div class="ipo-detail">${rdDhead('sell', x, x.detail)}
    <div class="ipo-pane"><div class="ipo-stack">${fqBox(rdKey('sell', x.id), x, '펀드 만기')}
      ${right ? `<div class="ipo-two-col">${left}<div class="ipo-stack">${right}</div></div>` : fb ? `<div class="ipo-two-col">${base}${rdBox('조합', fb)}</div>` : base}
      ${rdNewsBox(x.news)}
    </div></div>
  </div>`;
}

/* ---------- 펀드 만기 › PE 앵글 ---------- */
function rdPeOk(x, s) {
  const p = x.p;
  if (!rdSpIn('spe', x)) return false;
  if (typeof ffOk === 'function' && !ffOk(s, { rev: p.rev, op: p.op, gr: p.gr })) return false;
  if (s.yr && !(x.years >= +s.yr)) return false;
  if (s.lst === 'n' ? x.listed : s.lst === 'y' ? !x.listed : false) return false;
  return true;
}
// 정렬: 회수 끝은 맨 뒤, 매각 신호 있음 먼저, 그다음 인수 후 연수 큰 순(2026-11-25 지시)
function rdPeList() {
  const s = rdS.sell, d = s.data?.pe; if (!d) return [];
  const q = s.q.trim().toLowerCase();
  let list = d.items.filter((x) => (!q || x.q.includes(q)) && rdPeOk(x, s));
  if (s.pf === 'sig') list = list.filter((x) => x.sig && x.st !== 'done');
  else if (s.pf !== 'all') list = list.filter((x) => x.st === s.pf);
  return list.sort((a, b) => (a.st === 'done') - (b.st === 'done') || !!b.sig - !!a.sig || (b.years ?? -1) - (a.years ?? -1) || a.name.localeCompare(b.name, 'ko'));
}
// 칸: 인수일(인수 후 연수) | 회사 | PE | 최대주주 | 매출 | 영업이익 | 컨택 상태. 카드가 좁으면 최대주주를 접는다(.rd-c2)
const RD_PE_HEAD = '<div class="ipo-head ipo-cols"><div>인수일</div><div>회사</div><div>PE</div><div class="rd-c2">최대주주</div><div>매출</div><div>영업이익</div><div class="rd-h-st">컨택 상태</div></div>';
const rdYrs = (v) => (v == null ? '' : `${v.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}년`);
const rdPeSig = (x) => (x.sig && x.st !== 'done' ? `<span class="rd-fs-tag" title="${esc([x.sig.dt, x.sig.title].filter(Boolean).join(' '))}">${esc(x.sig.kind)}</span>` : '');
const rdPeHoldSub = (h) => (h ? [rdPct(h.pct), h.kind].filter(Boolean).map(esc).join(' ') : '');

function rdPeRow(x) {
  const open = rdS.sell.open.has(x.id), st = rdSt(rdKey('sell', x.id)), p = x.p, h = x.hold;
  const perf = [p.rev != null ? `<span class="rd-lb">매출</span> ${rdEok(p.rev)}` : '', p.op != null ? `<span class="rd-lb">영업이익</span> ${rdOp(p.op)}` : ''].filter(Boolean).join(' ');
  const tags = `${rdPeSig(x)}${x.st !== 'hold' ? `<span class="rd-fs-tag rd-art">${RD_PE_ST[x.st]}</span>` : ''}${x.listed ? '<span class="rd-fs-tag rd-art">상장</span>' : ''}`;
  return `<div class="ipo-row${open ? ' open' : ''}${rdDoneCls(st)}${x.st === 'done' ? ' rd-pe-out' : ''}" data-id="${esc(x.id)}">
    <div class="ipo-line ipo-cols">
      <div>${rdMd(x.acq) || RD_NA}<div class="ipo-sub">${rdYrs(x.years)}</div></div>
      <div class="ipo-c-name"><button type="button" class="ipo-ttl" aria-expanded="${open}">${rdNm(x.name)}</button>${tags}${x.sub ? `<div class="ipo-sub">${esc(x.sub)}</div>` : ''}${rdPair([[`<span class="rd-lb">인수</span> ${rdYrs(x.years) || esc(rdMd(x.acq))}`, 'rd-w2'], [perf || rdNm(x.gp)]])}</div>
      <div class="rd-mh">${rdClamp(x.gp, rdNm)}${x.fund ? `<div class="ipo-sub">${esc(x.fund)} 펀드</div>` : ''}</div>
      <div class="rd-mh rd-c2">${h ? rdClamp(h.name, rdNm) : RD_NA}${h ? `<div class="ipo-sub">${rdPeHoldSub(h)}</div>` : ''}</div>
      <div class="rd-mh">${p.rev != null ? rdEok(p.rev) : RD_NA}${p.fy ? `<div class="ipo-sub">${esc(p.fy)}년</div>` : ''}</div>
      <div class="rd-mh">${p.op != null ? rdOp(p.op) : RD_NA}${p.turn ? `<div class="ipo-sub">${RD_TURN}</div>` : ''}</div>
      <div class="ipo-c-st">${rdStSel('sell', x, st)}${rdChev()}</div>
    </div>${open ? rdPeDetail(x) : ''}</div>`;
}

function rdPeDetail(x) {
  const h = x.hold, e = x.exit, g = x.sig, p = x.p;
  const lk = (o) => (o.url ? `<a class="rd-link" href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">${esc(o.title || o.basis || rdHost(o.url))}</a>` : esc(o.title || o.basis || ''));
  const acq = `${rdKv('PE', rdNm(x.gp))}${rdKv('인수일', esc(x.acqText || rdYmd(x.acq)))}${rdKv('인수 후', esc(rdYrs(x.years)))}${rdKv('지분', esc(rdPct(x.stake)))}
      ${rdKv('인수가', x.amount != null ? esc(rdEok(x.amount)) : '')}${rdKv('원 매도자', rdNm(x.seller))}${rdKv('펀드', esc(x.fund))}${rdKv('업종', esc(x.sub))}${rdKv('종목코드', esc(x.code))}`;
  const hb = h ? `${rdKv('이름', rdNm(h.name))}${rdKv('지분율', esc(rdPct(h.pct)))}${rdKv('구분', esc(h.kind))}${rdKv('근거', lk(h))}` : '<p class="ipo-p muted">확인 필요</p>';
  const gb = g ? rdBox('매각 신호', `${rdKv('신호', esc(g.kind))}${rdKv('날짜', esc(g.dt))}${rdKv('기사', lk(g))}${rdKv('매체', esc(g.src))}`) : '';
  const eb = e ? rdBox('회수', `${rdKv('날짜', esc(e.dt))}${rdKv('인수자', rdNm(e.buyer))}${rdKv('단계', esc(e.stage))}${rdKv('기사', lk(e))}`) : '';
  const left = `<div class="ipo-stack">${rdBox('인수', acq.trim() ? acq : RD_NONE)}${rdBox('최대주주', hb)}</div>`;
  const right = [gb, eb, p.fin ? rdPnl(p.fin, p.years) : ''].join('');
  return `<div class="ipo-detail">${rdDhead('sell', x, x.why)}
    <div class="ipo-pane"><div class="ipo-stack">${fqBox(rdKey('sell', x.id), x, '펀드 만기')}
      ${right ? `<div class="ipo-two-col">${left}<div class="ipo-stack">${right}</div></div>` : left}
      ${rdLinkRow(x.links)}${rdNewsBox(x.news)}
    </div></div>
  </div>`;
}

/* ---------- 펀드 만기 › 공동 투자 ---------- */
function rdCoOk(x, s) {
  const p = x.p;
  if (!rdSpIn('sco', x)) return false;
  if (typeof ffOk === 'function' && !ffOk(s, { rev: p.rev, op: p.op, gr: p.gr })) return false;
  if (s.cst && rdCoStg(x) !== s.cst) return false;
  if (s.csame && !x.same) return false;
  if (s.cinv && !x.vp.includes(s.cinv)) return false;
  return true;
}
// 정렬: 주요 투자사 수 많은 순, 그다음 최근 라운드 순(라운드를 모르는 회사는 뒤)
function rdCoList() {
  const s = rdS.sell, d = s.data?.co; if (!d) return [];
  const q = s.q.trim().toLowerCase();
  const dk = (v) => (v.length === 7 ? `${v}-00` : v);
  return d.items.filter((x) => (!q || x.q.includes(q)) && rdCoOk(x, s))
    .sort((a, b) => b.n - a.n || !!b.dt - !!a.dt || dk(b.dt).localeCompare(dk(a.dt)) || a.name.localeCompare(b.name, 'ko'));
}
// 칸: 최근 라운드 | 회사 | 주요 투자사 | 누적 투자 | 매출 | 영업이익 | 조합 만기 | 컨택 상태(radar.css .rd-co). 카드가 좁으면 누적 투자·조합 만기를 접는다(.rd-c2)
const RD_CO_HEAD = '<div class="ipo-head ipo-cols rd-co"><div>최근 라운드</div><div>회사</div><div>주요 투자사</div><div class="rd-c2">누적 투자</div><div>매출</div><div>영업이익</div><div class="rd-c2">조합 만기</div><div class="rd-h-st">컨택 상태</div></div>';
const rdCoDt = (d) => (d.length === 7 ? `${d.slice(2, 4)}.${d.slice(5, 7)}` : rdMd(d));
const rdCoRd = (x) => (x.round ? esc(x.round) : x.est ? '<span class="muted">추정</span>' : '');
const rdCoSame = (x) => (x.same ? `<span class="rd-fs-tag" title="${esc([x.same.round, rdCoDt(x.same.dt)].filter(Boolean).join(' '))}">같은 라운드</span>` : '');

function rdCoRow(x) {
  const open = rdS.sell.open.has(x.id), st = rdSt(rdKey('sell', x.id)), p = x.p, f = x.fund, names = x.vp.join(', ');
  const sub = [x.sector, x.line].filter(Boolean).join(', ');
  const rd = x.round || (x.est ? '추정' : '') || rdCoDt(x.dt); // 폰 둘째 줄은 폭이 좁아 라운드 이름만
  return `<div class="ipo-row${open ? ' open' : ''}${rdDoneCls(st)}" data-id="${esc(x.id)}">
    <div class="ipo-line ipo-cols rd-co">
      <div>${rdCoRd(x) || RD_NA}<div class="ipo-sub"${x.est ? ` title="${esc(x.estWhy)}"` : ''}>${x.est && x.round ? '추정 ' : ''}${esc(rdCoDt(x.dt))}</div></div>
      <div class="ipo-c-name"><button type="button" class="ipo-ttl" aria-expanded="${open}">${rdNm(x.name)}</button>${rdCoSame(x)}${sub ? `<div class="ipo-sub">${esc(sub)}</div>` : ''}${rdPair([[esc(rd), 'rd-w2'], [`<span class="rd-lb">${x.n}곳</span> ${rdNm(names)}`]])}</div>
      <div class="rd-mh"><div class="rd-clamp" title="${esc(names)}">${rdNm(names)}</div><div class="ipo-sub">${x.n}곳</div></div>
      <div class="rd-mh rd-c2">${x.amt != null ? `<span title="${esc(x.amtBasis)}">${rdEok(x.amt)}</span>` : RD_NA}${x.val != null ? `<div class="ipo-sub">기업가치 ${rdEok(x.val)}</div>` : ''}</div>
      <div class="rd-mh">${p.rev != null ? rdEok(p.rev) : RD_NA}${p.fy ? `<div class="ipo-sub">${esc(p.fy)}년</div>` : ''}</div>
      <div class="rd-mh">${p.op != null ? rdOp(p.op) : RD_NA}${p.turn ? `<div class="ipo-sub">${RD_TURN}</div>` : ''}</div>
      <div class="rd-mh rd-c2">${f ? `<span title="${esc([f.name, f.gp].filter(Boolean).join(', '))}">${rdMd(f.expiry)}</span><div class="ipo-sub">${rdExp(f.expiry)}</div>` : RD_NA}</div>
      <div class="ipo-c-st">${rdStSel('sell', x, st)}${rdChev()}</div>
    </div>${open ? rdCoDetail(x) : ''}</div>`;
}

function rdCoDetail(x) {
  const p = x.p, f = x.fund;
  const tr = (i) => `<tr><td>${rdNm(i.name)}</td><td>${esc(i.kind)}</td><td>${i.basis.map(esc).join('<br>') || '–'}</td></tr>`;
  const tbl = rdBox('주요 투자사', `<table class="ipo-tbl rd-tbl-h rd-tbl-co"><thead><tr><th>투자사</th><th>구분</th><th>근거</th></tr></thead><tbody>${x.inv.map(tr).join('')}</tbody></table>`, `${x.n}곳`);
  const iv = `${rdKv('최근 라운드', esc([x.round, rdCoDt(x.dt)].filter(Boolean).join(' ')))}${rdKv('단계', x.est ? esc(`추정, ${x.estWhy}`) : '')}
      ${rdKv('같은 라운드', x.same ? esc([x.same.round, rdCoDt(x.same.dt), `${x.same.n}곳`].filter(Boolean).join(' ')) : '')}
      ${rdKv('누적 투자', x.amt != null ? esc(`${rdEok(x.amt)}, ${x.amtBasis}`) : '')}${rdKv('기업가치', esc(x.valTxt || (x.val != null ? rdEok(x.val) : '')))}
      ${rdKv('정책금융', esc(x.pol.join(', ')))}${rdKv('업종', esc(x.sector))}${rdKv('내용', esc(x.line))}`;
  const fb = f ? rdBox('가장 가까운 조합 만기', `${rdKv('조합명', rdNm(f.name))}${rdKv('운용사', rdNm(f.gp))}${rdKv('만기일', rdDateDd(f.expiry, rdExp(f.expiry)))}`) : '';
  const go = `${x.rid && typeof roundFocus === 'function' ? `<a class="ipo-a" href="#deals/round" data-rd-rn="${esc(x.rid)}">투자 라운드에서 보기${ico('right', 'sm')}</a>` : ''}${x.sids.length ? `<a class="ipo-a" href="#deals/sell" data-rd-tovc="${esc(x.sids[0])}">VC 앵글에서 보기${ico('right', 'sm')}</a>` : ''}`;
  const right = [p.fin ? rdPnl(p.fin, p.years) : '', fb].join('');
  return `<div class="ipo-detail">${rdDhead('sell', x, x.line)}
    <div class="ipo-pane"><div class="ipo-stack">${fqBox(rdKey('sell', x.id), x, '펀드 만기')}${tbl}
      ${right ? `<div class="ipo-two-col"><div class="ipo-stack">${rdBox('투자', iv.trim() || RD_NONE)}</div><div class="ipo-stack">${right}</div></div>` : rdBox('투자', iv.trim() || RD_NONE)}
      ${go ? `<div class="ipo-links">${go}</div>` : ''}${rdLinkRow(x.links)}
    </div></div>
  </div>`;
}

/* ---------- 펀드 만기 › 조기 신호 ---------- */
function rdErOk(x, s) {
  const p = x.p;
  if (!rdSpIn('ser', x)) return false;
  if (typeof ffOk === 'function' && !ffOk(s, { rev: p.rev, op: p.op, gr: p.gr })) return false;
  if (s.ek && !x.sigs.some((g) => g.k === s.ek)) return false;
  if (s.eok && !x.ok) return false;
  return !(s.emul && x.sigs.length < 2);
}
// 정렬은 자료 순서 그대로: 매출 100억 이상 흑자 먼저, 지금 연락할 곳 먼저, 신호 많은 순, FI 지분 큰 순(sell_early.py)
function rdErList() {
  const s = rdS.sell, d = s.data?.er; if (!d) return [];
  const q = s.q.trim().toLowerCase();
  return d.items.filter((x) => (!q || x.q.includes(q)) && rdErOk(x, s));
}
// 칸: 신호 | 회사 | 운용사 | FI 지분 | 매출 | 영업이익 | 조합 만기 | 컨택 상태(공동 투자와 같은 폭 .rd-co)
const RD_ER_HEAD = '<div class="ipo-head ipo-cols rd-co"><div>신호</div><div>회사</div><div>운용사</div><div class="rd-c2">FI 지분</div><div>매출</div><div>영업이익</div><div class="rd-c2">조합 만기</div><div class="rd-h-st">컨택 상태</div></div>';
const rdErKs = (x) => x.sigs.map((g) => RD_ER_KL[g.k]);
const rdErExp = (x) => x.holders.map((h) => h.expiry).filter(Boolean).sort()[0] || '';

function rdErRow(x) {
  const open = rdS.sell.open.has(x.id), st = rdSt(rdKey('sell', x.id)), p = x.p, names = x.gps.map((g) => g.gp).join(', '), ex = rdErExp(x), ks = rdErKs(x);
  return `<div class="ipo-row${open ? ' open' : ''}${rdDoneCls(st)}" data-id="${esc(x.id)}">
    <div class="ipo-line ipo-cols rd-co">
      <div class="rd-er-k">${ks.map((k) => `<div>${k}</div>`).join('')}</div>
      <div class="ipo-c-name"><button type="button" class="ipo-ttl" aria-expanded="${open}">${rdNm(x.name)}</button>${x.hot ? RD_ER_HOT : ''}${x.line || x.biz ? `<div class="ipo-sub">${esc(x.line || x.biz)}</div>` : ''}${rdPair([[ks[0] + (ks.length > 1 ? ` 외 ${ks.length - 1}` : ''), 'rd-w2'], [p.rev != null ? `<span class="rd-lb">매출</span> ${rdEok(p.rev)}` : rdNm(names)]])}</div>
      <div class="rd-mh">${names ? `<div class="rd-clamp" title="${esc(names)}">${rdNm(names)}</div>` : RD_NA}</div>
      <div class="rd-mh rd-c2">${x.fi != null ? esc(rdPct(x.fi)) : RD_NA}</div>
      <div class="rd-mh">${p.rev != null ? rdEok(p.rev) : RD_NA}${p.fy ? `<div class="ipo-sub">${esc(p.fy)}년</div>` : ''}</div>
      <div class="rd-mh">${p.op != null ? rdOp(p.op) : RD_NA}${p.turn ? `<div class="ipo-sub">${RD_TURN}</div>` : ''}</div>
      <div class="rd-mh rd-c2">${ex ? `${rdMd(ex)}${diffDays(ex, today()) <= 730 ? `<div class="ipo-sub">${rdExp(ex)}</div>` : ''}` : RD_NA}</div>
      <div class="ipo-c-st">${rdStSel('sell', x, st)}${rdChev()}</div>
    </div>${open ? rdErDetail(x) : ''}</div>`;
}

function rdErDetail(x) {
  const p = x.p;
  const sig = (g) => `<tr><td>${RD_ER_KL[g.k]}</td><td>${[g.moved.length ? '' : esc(g.t), ...g.moved.map((m) => `${rdNm(m.name)} ${rdPct(m.from)}에서 ${m.to ? rdPct(m.to) : '빠짐'}`), ...g.hist.map((h) => `<span class="muted">${esc(h)}</span>`)].filter(Boolean).join('<br>')}</td>
    <td>${esc(g.dt) || '–'}${g.url ? ` <a class="rd-link" href="${esc(g.url)}" target="_blank" rel="noopener noreferrer">${/dart\.fss/.test(g.url) ? '감사보고서' : '기사'}</a>` : ''}</td></tr>`;
  const sb = rdBox('신호', `<table class="ipo-tbl rd-tbl-h rd-tbl-er"><thead><tr><th>신호</th><th>내용</th><th>날짜</th></tr></thead><tbody>${x.sigs.map(sig).join('')}</tbody></table>`);
  const hb = x.holders.length ? rdBox('들고 있는 조합', `<table class="ipo-tbl rd-tbl-h rd-tbl-er5"><thead><tr><th>조합</th><th>운용사</th><th>지분</th><th>결성</th><th>만기</th></tr></thead><tbody>${x.holders.map((h) => `<tr><td>${rdNm(h.fund)}</td><td>${rdNm(h.gp.join(', '))}</td><td>${esc(rdPct(h.pct))}</td><td>${rdMd(h.formed) || '–'}</td><td>${rdMd(h.expiry) || '–'}</td></tr>`).join('')}</tbody></table>`, esc(x.holders[0].basis)) : '';
  const nw = x.gps.filter((g) => g.src === '기사'), ask = x.gps.filter((g) => g.ask);
  const iv = `${rdKv('업종', esc(x.biz || x.sector))}${rdKv('내용', esc(x.line))}${rdKv('최근 라운드', esc([x.round, rdMd(x.roundDt)].filter(Boolean).join(' ')))}${rdKv('기사 투자사', rdNm(nw.map((g) => g.gp).join(', ')))}${rdKv('먼저 물을 곳', rdNm(ask.map((g) => g.gp + (g.pct != null ? ` ${rdPct(g.pct)}` : '')).join(', ')))}
      ${x.ipo ? `${rdKv('주관사', rdNm(x.ipo.broker))}${rdKv('상장 목표', esc(x.ipo.target))}` : ''}`;
  const go = `${x.rid && typeof roundFocus === 'function' ? `<a class="ipo-a" href="#deals/round" data-rd-rn="${esc(x.rid.replace(/^round:/, ''))}">투자 라운드에서 보기${ico('right', 'sm')}</a>` : ''}${x.sid ? `<a class="ipo-a" href="#deals/sell" data-rd-tovc="${esc(x.sid)}">VC 앵글에서 보기${ico('right', 'sm')}</a>` : ''}`;
  const pn = p.fin ? rdPnl(p.fin, p.years) : '', cb = iv.trim() ? rdBox('회사', iv) : '';
  return `<div class="ipo-detail">${rdDhead('sell', x, x.line || x.biz)}
    <div class="ipo-pane"><div class="ipo-stack">${fqBox(rdKey('sell', x.id), x, '펀드 만기')}${sb}${hb}
      ${pn && cb ? `<div class="ipo-two-col"><div class="ipo-stack">${cb}</div><div class="ipo-stack">${pn}</div></div>` : cb + pn}
      ${go ? `<div class="ipo-links">${go}</div>` : ''}
    </div></div>
  </div>`;
}

/* ---------- 펀드 만기 › 운용사별: 조기 신호 목록(같은 필터)을 운용사로 묶어 한 번에 여러 회사를 묻게 ---------- */
function rdGpList() {
  const s = rdS.sell, d = s.data?.er; if (!d) return [];
  const q = s.q.trim().toLowerCase();
  const base = d.items.filter((x) => !rdIsSkip('sell', x.id) && rdErOk(x, s));
  const out = rdGpGroup(base).filter((g) => !q || g.name.toLowerCase().includes(q) || g.cos.some((c) => c.x.q.includes(q)));
  d.gp = new Map(out.map((g) => [g.id, g]));
  return out;
}
const rdGpAgain = (x) => { const m = x.isGp ? rdMark(rdKey('sell', x.id)) : null; return !!m && rdLowSt(rdSt(m.key)) && !!m.at && diffDays(today(), m.at.slice(0, 10)) >= RD_GP_AGAIN; };
// 칸: 회사 수 | 운용사 | 물어볼 회사 | 매출 100억 이상 흑자 | 신호 2개 이상 | 가장 오래된 조합 | 컨택 상태
const RD_GP_HEAD = '<div class="ipo-head ipo-cols"><div>회사 수</div><div>운용사</div><div>물어볼 회사</div><div>100억 이상 흑자</div><div>신호 2개 이상</div><div class="rd-c2">첫 조합 결성</div><div class="rd-h-st">컨택 상태</div></div>';
function rdGpRow(x) {
  const open = rdS.sell.open.has(x.id), st = rdSt(rdKey('sell', x.id)), names = x.cos.map((c) => c.x.name).join(', ');
  return `<div class="ipo-row${open ? ' open' : ''}${rdDoneCls(st)}" data-id="${esc(x.id)}">
    <div class="ipo-line ipo-cols">
      <div>${x.cos.length}곳</div>
      <div class="ipo-c-name"><button type="button" class="ipo-ttl" aria-expanded="${open}">${rdNm(x.name)}</button>${rdGpAgain(x) ? '<span class="rd-fs-tag">다시 연락</span>' : ''}${rdPair([[`${x.cos.length}곳`, 'rd-w3'], [rdNm(names)]])}</div>
      <div class="rd-mh"><div class="rd-clamp" title="${esc(names)}">${rdNm(names)}</div></div>
      <div class="rd-mh">${x.okN ? `${x.okN}곳` : RD_NA}</div>
      <div class="rd-mh">${x.mulN ? `${x.mulN}곳` : RD_NA}</div>
      <div class="rd-mh rd-c2">${rdMd(x.formed) || RD_NA}</div>
      <div class="ipo-c-st">${rdStSel('sell', x, st)}${rdChev()}</div>
    </div>${open ? rdGpDetail(x) : ''}</div>`;
}
function rdGpDetail(x) {
  const tr = ({ x: c, g, formed, expiry }) => `<tr><td><a class="rd-link" href="#deals/sell" data-rd-toer="${esc(c.id)}">${rdNm(c.name)}</a>${c.hot ? RD_ER_HOT : ''}</td><td>${rdErKs(c).join(', ')}</td><td>${c.p.rev != null ? rdEok(c.p.rev) : '–'}</td><td>${c.p.op != null ? rdOp(c.p.op) : '–'}</td>
    <td>${g.src === '기사' ? `<span class="muted">${esc(g.round || '기사')}</span>` : esc(rdPct(g.pct))}</td><td>${rdMd(formed) || '–'}</td><td>${rdMd(expiry) || '–'}</td></tr>`;
  return `<div class="ipo-detail">${rdDhead('sell', x, x.okN ? `매출 100억 이상 흑자 ${x.okN}곳` : '매출 100억 이상 흑자 회사 없음')}
    <div class="ipo-pane"><div class="ipo-stack">${rdBox('물어볼 회사', `<div class="rd-gp-sc"><table class="ipo-tbl rd-tbl-h rd-tbl-gp"><thead><tr><th>회사</th><th>신호</th><th>매출</th><th>영업이익</th><th>지분</th><th>조합 결성</th><th>조합 만기</th></tr></thead><tbody>${x.cos.map(tr).join('')}</tbody></table></div>`, `${x.cos.length}곳`)}</div></div>
  </div>`;
}

/* 목록 아래: 만기 2년 안 조합(참고). 전체·만기 보기에서만 */
function rdFunds() {
  const s = rdS.sell, d = s.data;
  if (!d || !d.funds.length || !['all', '만기'].includes(s.f)) return '';
  const q = s.q.trim().toLowerCase(), list = d.funds.filter((x) => !q || x.q.includes(q));
  return `<section class="card ipo-card rd-card2"><div class="card-head"><h2>만기 임박 조합 <span class="n">${list.length}</span></h2></div>
    ${list.length ? `<div class="ipo-head ipo-cols rd-g6"><div>만기일</div><div>조합</div><div>운용사</div><div class="rd-c2">결성일</div><div>결성액</div><div class="rd-c2">출처</div></div>${moreList('rd-funds', list, rdFundRow, { sig: s.q })}` : '<div class="empty">조건에 맞는 조합이 없습니다.</div>'}</section>`;
}
function rdFundRow(x) {
  // 출처는 '·'로 이어 온 원문(DIVA 조합현황 · 모태 출자 · …) 중 첫 출처만 칸에, 전체는 마우스를 올리면. 단계(stage)는 보유 회사가 없을 때만 보조 줄에
  const src = x.src || (x.url ? rdHost(x.url) : ''), src1 = src.split(/\s+·\s+/)[0];
  const sub = x.companies.length ? `보유 ${x.companies.join(', ')}` : x.stage;
  const subH = x.companies.length ? `보유 ${x.companies.map(rdNm).join(', ')}` : esc(x.stage); // 보이는 글(이름 칸 <wbr>)
  const tip = [x.stage, sub].filter((t, i, a) => t && a.indexOf(t) === i).join('\n');
  return `<div class="ipo-row rd-static"><div class="ipo-line ipo-cols rd-g6">
    <div>${rdMd(x.expiry) || esc(x.expiry) || RD_NA}<div class="ipo-sub">${rdExp(x.expiry)}</div></div>
    <div class="ipo-c-name"><span class="rd-strong">${rdNm(x.name)}</span>${rdPair([[rdExp(x.expiry) || esc(rdMd(x.expiry)), 'rd-w3'], [esc(x.size), 'rd-w4'], [rdNm(x.gp)]])}${sub ? `<div class="ipo-sub" title="${esc(tip)}">${subH}</div>` : ''}</div>
    <div class="rd-mh">${rdNm(x.gp) || RD_NA}</div>
    <div class="rd-mh rd-c2">${esc(rdMd(x.formed) || x.formed) || RD_NA}</div>
    <div class="rd-mh">${esc(x.size) || RD_NA}${x.formed ? `<div class="ipo-sub rd-alt">결성 ${esc(rdMd(x.formed) || x.formed)}</div>` : ''}</div>
    <div class="rd-mh rd-c2">${!src ? RD_NA : x.url ? `<a class="rd-link rd-clamp" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer" title="${esc(src)}">${esc(src1)}</a>` : `<div class="rd-clamp" title="${esc(src)}">${esc(src1)}</div>`}</div>
  </div></div>`;
}

/* ---------- 입찰딜 ---------- */
// 아래로: 인수자가 정해진 단계, 또는 일정의 입찰 날짜(인수의향서 마감·예비입찰·본입찰)가 모두 지난 딜
function rdBidsShut(x) {
  const td = today(), ds = [...x.schedule.matchAll(/(\d{4}-\d{2}-\d{2}) (?:인수의향서 마감|예비입찰|본입찰)/g)].map((m) => m[1]);
  return RD_BIDS_DONE.includes(x.stage) || (ds.length > 0 && ds.every((d) => d < td));
}
// 딜별 보기 묶음: 적합도 상 / 적합도 중 / 입찰 마감(목록 순서 그대로 — 마감은 맨 아래). 적합도는 묶음 제목에 있으니 행에서는 마감·컨택한 곳 묶음에서만 표시
const RD_BIDS_SHUT = '입찰 마감';
const rdBidsGrp = (x) => (rdBidsShut(x) ? RD_BIDS_SHUT : `적합도 ${x.fit || '–'}`);
const rdBidsGroups = (list) => rdGroups(list, rdBidsGrp, (a, b) => (a === RD_BIDS_SHUT) - (b === RD_BIDS_SHUT) || a.localeCompare(b, 'ko'));
function rdBidsList() {
  const s = rdS.bids, d = s.data; if (!d) return [];
  const q = s.q.trim().toLowerCase();
  const shut = rdBidsShut;
  return d.items.filter((x) => (!q || x.q.includes(q)) && (!s.fit || x.fit === s.fit) && (!s.stage || x.stage === s.stage))
    .sort((a, b) => shut(a) - shut(b) || RD_FITS.indexOf(a.fit) - RD_FITS.indexOf(b.fit)
      || b.last.localeCompare(a.last) || a.name.localeCompare(b.name, 'ko'));
}

const RD_BIDS_HEAD = '<div class="ipo-head ipo-cols"><div>최근일</div><div>대상</div><div>단계</div><div>매도자</div><div class="rd-c2">규모</div><div class="rd-h-st">컨택 상태</div></div>';

// go = 자문사별 보기의 행(누르면 딜별 보기에서 그 딜을 펼친다)
function rdBidsRow(x, go) {
  const open = !go && rdS.bids.open.has(x.id), st = rdSt(rdKey('bids', x.id)), adv = rdSplit(x.advisor);
  // 적합도는 '상'만 이름 옆 표시(중은 기본값이라 뺀다). 출처·공동 자문사는 펼친 칸에. 폰 둘째 줄: 단계 | 업종(없으면 매도자)
  // 단계 아래 일정은 날짜를 짧게, 자문사는 있는 딜이 드물어 칸 대신 업종 옆에
  const sch = x.schedule.replace(/\b20(\d\d)-(\d\d)-(\d\d)/g, '$1.$2.$3'), sub = [!go && adv.length ? `자문사 ${adv.join(', ')}` : '', x.sector].filter(Boolean).join(', ');
  const fit = x.fit === '상' && (go || rdBidsShut(x) || rdLowSt(st) || rdIsSkip('bids', x.id)) ? '<span class="rd-fs-tag">적합도 상</span>' : '';
  return `<div class="ipo-row${open ? ' open' : ''}${rdDoneCls(st)}" ${go ? 'data-rd-go' : 'data-id'}="${esc(x.id)}">
    <div class="ipo-line ipo-cols">
      <div>${rdMd(x.last) || RD_NA}</div>
      <div class="ipo-c-name"><button type="button" class="ipo-ttl"${go ? '' : ` aria-expanded="${open}"`}>${rdNm(x.name)}</button>${fit}<div class="ipo-sub" title="${esc(sub)}">${esc(sub)}</div>${rdPair([[esc(x.stage), 'rd-w2'], [x.sector ? esc(x.sector) : rdNm(x.seller)]])}</div>
      <div class="rd-mh">${esc(x.stage) || RD_NA}<div class="ipo-sub" title="${esc(x.schedule)}">${esc(sch)}</div></div>
      <div class="rd-mh">${rdClamp(x.seller, rdNm)}</div>
      <div class="rd-mh rd-c2">${esc(x.size) || RD_NA}</div>
      <div class="ipo-c-st">${go ? rdChip(st) : rdStSel('bids', x, st)}${rdChev()}</div>
    </div>${open ? rdBidsDetail(x) : ''}</div>`;
}

function rdBidsDetail(x) {
  const ov = `${rdKv('매도자', rdNm(x.seller))}${rdKv('자문사', rdNm(x.advisor))}${rdKv('인수 후보', x.bidders.map(rdNm).join(', '))}${rdKv('단계', esc(x.stage))}${rdKv('일정', esc(x.schedule))}
      ${rdKv('규모', esc(x.size))}${rdKv('업종', esc(x.sector))}${rdKv('적합도', esc(x.fit))}`;
  const src = `${rdKv('출처', esc(x.src.join(', ')))}${rdKv('처음 포착', esc(x.first))}${rdKv('최근 소식', esc(x.last))}${rdLinkRow(x.links)}`;
  const base = rdBox('딜 개요', ov.trim() ? ov : RD_NONE);
  return `<div class="ipo-detail">${rdDhead('bids', x, x.summary)}
    <div class="ipo-pane"><div class="ipo-stack">${fqBox(rdKey('bids', x.id), x, '입찰딜')}
      ${src.trim() ? `<div class="ipo-two-col">${base}${rdBox('출처', src)}</div>` : base}
      ${rdNewsBox(x.news)}
    </div></div>
  </div>`;
}

// skip = 관심 없음(맨 아래 접힌 묶음, 누르면 딜별 보기에서 펼친다)
function rdAdvBody(list, skip) {
  const groups = rdS.bids.data.advisors.map((a) => { const ids = new Set(a.ids); return { name: a.name, items: list.filter((x) => ids.has(x.id)) }; })
    .filter((g) => g.items.length).sort((a, b) => b.items.length - a.items.length || a.name.localeCompare(b.name, 'ko'));
  const tail = rdSkipTail('bids', skip, (x) => rdBidsRow(x, true));
  if (!groups.length && !tail) return '<div class="empty">조건에 맞는 자문사가 없습니다.</div>';
  return RD_BIDS_HEAD + groups.map((g) => `<div class="rd-grp"><b>${rdNm(g.name)}</b><span>${g.items.length}건</span></div>${g.items.map((x) => rdBidsRow(x, true)).join('')}`).join('') + tail;
}

// 단계 선택지: 자료에 있는 단계만, 정해 둔 순서대로
function rdStageOpts() {
  const have = new Set((rdS.bids.data?.items || []).map((x) => x.stage).filter(Boolean));
  return [['', '단계 전체'], ...RD_STAGES.filter((k) => have.has(k)), ...[...have].filter((k) => !RD_STAGES.includes(k)).sort()].map((k) => (Array.isArray(k) ? k : [k, k]));
}

/* ---------- 그리기 ---------- */
const RD_LIST = { yesim: rdYsList, sell: () => (rdS.sell.ang === 'pe' ? rdPeList() : rdS.sell.ang === 'co' ? rdCoList() : rdS.sell.ang === 'er' ? rdErList() : rdS.sell.ang === 'gp' ? rdGpList() : rdSellList()), bids: rdBidsList };
const RD_ROW = { yesim: (x) => (x.grp != null ? rdGrpRow(x) : x.mn ? rdMnRow(x) : rdYsRow(x)), sell: (x) => (x.isPe ? rdPeRow(x) : x.isCo ? rdCoRow(x) : x.isEr ? rdErRow(x) : x.isGp ? rdGpRow(x) : rdSellRow(x)), bids: (x) => (x.grp != null ? `<div class="rd-grp"><b>${esc(x.grp)}</b><span>${x.n}건</span></div>` : rdBidsRow(x, false)) };
const RD_HEAD = { yesim: RD_YS_HEAD, sell: RD_SELL_HEAD, bids: RD_BIDS_HEAD };
// 컨택한 곳(연락함·미팅·보류)은 맨 아래 '컨택한 곳' 묶음으로 내리고 흐리게(사용자 2026-11-10). 검토 완료는 제자리에 진한 회색으로 둔다(11-16).
// 묶음 머리가 있는 목록(예심청구 전체·주관사순, 구주 매물 우선순)은 남은 행 수로 머리를 다시 세고, 다 빠진 묶음은 지운다(관심 없음을 뗀 뒤에도)
function rdRecount(list) {
  const out = [];
  let head = null;
  list.forEach((x) => {
    if (x.grp != null) { head = { ...x, n: 0 }; return; }
    if (head) { if (!head.n) out.push(head); head.n++; }
    out.push(x);
  });
  return out;
}
function rdSink(tab, list) {
  const low = list.filter((x) => x.grp == null && rdLowSt(rdSt(rdKey(tab, x.id))) && !rdGpAgain(x));
  if (!low.length) return rdRecount(list);
  return [...rdRecount(list.filter((x) => !low.includes(x))), { grp: '__low', n: low.length }, ...low];
}
const rdLowRow = (x) => `<div class="rd-grp rd-low"><b>컨택한 곳</b><span>${x.n}곳</span></div>`;
const rdRowEl = (root, id) => [...root.querySelectorAll('.ipo-row[data-id]')].find((r) => r.dataset.id === id);

function rdSummary(tab) {
  const pe = tab === 'sell' && rdS.sell.ang === 'pe', co = tab === 'sell' && rdS.sell.ang === 'co', gp = tab === 'sell' && rdS.sell.ang === 'gp', er = gp || (tab === 'sell' && rdS.sell.ang === 'er'), d = pe ? rdS.sell.data?.pe : co ? rdS.sell.data?.co : er ? rdS.sell.data?.er : rdS[tab].data;
  if (!d) return '';
  const cls = (x) => rdSpIn(pe ? 'spe' : co ? 'sco' : er ? 'ser' : tab, x); // 스페이스테크 › 기업 › 상장·딜은 거른 회사만 센다
  const g = d.generated ? new Date(d.generated) : null, ok = g && !isNaN(g), it = d.items.filter(cls);
  const gl = ok ? `${ymd(g) === today() ? '오늘' : `${g.getMonth() + 1}/${g.getDate()}`} ${pad(g.getHours())}:${pad(g.getMinutes())} 수집` : '';
  const n = (f) => it.filter(f).length;
  const mn = tab === 'yesim' ? d.mandates.filter((x) => x.pre && cls(x)) : []; // 주관사 선정(청구 전)은 items 밖이라 따로 센다
  const parts = {
    yesim: () => [...(d.hasMn ? [['주관사 선정', mn.length]] : []), ['심사 중', n((x) => x.status === '심사중')], ['승인', n((x) => x.status === '승인')], ['새 소식', n((x) => x.isNew)]],
    // 보기 단추와 분류 줄에 이미 있는 수는 되풀이하지 않는다. '회수 끝'은 PE 앵글 단추 수(뺀 것)와 목록 수(넣은 것)의 차이
    sell: () => (pe ? [['매각 신호', n((x) => x.sig && x.st !== 'done')], ['회수 끝', n((x) => x.st === 'done')]]
      : er ? [['매출 100억 이상 흑자', n((x) => x.ok)]]
      : co ? [['같은 라운드', n((x) => x.same)]]
      : it.some((x) => x.pre) ? [['Pre-IPO 후보', n((x) => x.pre)]] : []),
    // 아래 '적합도 상' 묶음과 같은 수: 입찰 마감, 관심 없음, 컨택한 곳으로 내려간 딜은 빼고 셈(2027-01-01)
    bids: () => [['적합도 상', n((x) => x.fit === '상' && !rdBidsShut(x) && !rdIsSkip('bids', x.id) && !rdLowSt(rdSt(rdKey('bids', x.id))))], ['자문사', d.advisors.length]],
  }[tab]();
  const done = (gp ? rdGpAll() : [...it, ...mn]).filter((x) => rdSt(rdKey(tab, x.id)) !== '미접촉').length;
  // 실패한 출처만 이름으로. 분류(Claude 단계)는 출처가 아니라 뺀다(sheets.py와 같은 기준), '출처 · 운용사' 같은 세부 출처는 앞 이름으로 묶고, 실패 원문은 싣지 않는다
  const fails = d.sources && typeof d.sources === 'object'
    ? [...new Set(Object.entries(d.sources).filter(([k, v]) => k !== '분류' && /^실패/.test(rdStr(v))).map(([k]) => k.split(' · ')[0]))] : [];
  return `${gl ? `<span class="ipo-gen${ok && Date.now() - g > 36 * 3600000 ? ' ipo-stale' : ''}">${gl}</span>` : ''}${tab === 'sell' ? '' : `<span class="rd-sc">${it.length}${RD_TAB[tab].unit}</span>`}`
    + `${parts.map(([l, v]) => `<span class="rd-sc">${l} <b>${v}</b></span>`).join('')}<span>컨택 <b>${done}</b></span>`
    + fails.map((k) => `<span class="ipo-stale">${esc(k)} 실패</span>`).join('');
}

function rdSumDraw() {
  const el = rdS.host && rdS.tab && rdS.host.querySelector('#rd-sum');
  if (el) el.innerHTML = rdSummary(rdS.tab);
  const ag = rdS.tab === 'sell' && rdS.host.querySelector('#rd-ang');
  if (ag) { const h = rdAngHtml(); if (ag.innerHTML !== h) ag.innerHTML = h; }
  if (rdS.tab === 'yesim') { rdFcDraw(); const b = rdS.host.querySelector('#rd-br'), h = rdBrOpts(); if (b && b.dataset.h !== h) { b.innerHTML = h; b.dataset.h = h; } }
}
// 주관사 선택 상자: 관심 없음을 뺀 회사(주관사 선정 + 예심) 기준으로 맡은 곳이 많은 순, 고른 값은 자료에 없어도 남긴다
function rdBrList() {
  const s = rdS.yesim, d = s.data, n = new Map();
  if (d) [...d.mandates.filter((x) => x.pre), ...d.items].filter((x) => !rdIsSkip('yesim', x.id) && (typeof spClsOk !== 'function' || spClsOk(x)) && !(typeof spOnly === 'function' && spOnly() && !rdSp('yesim', x).sp)).forEach((x) => new Set(rdBrs(x)).forEach((b) => n.set(b, (n.get(b) || 0) + 1)));
  if (s.br && !n.has(s.br)) n.set(s.br, 0);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko'));
}
function rdBrOpts() {
  const s = rdS.yesim, list = rdBrList();
  return `<option value="">주관사 전체</option>${list.map(([b, c]) => `<option value="${esc(b)}"${b === s.br ? ' selected' : ''}>${esc(b)} ${c}</option>`).join('')}`;
}
/* 상장 준비 칩 옆 개수(폰): 지금 검색어·재무 필터를 그대로 따르고, 칩을 눌렀을 때 나올 회사 수(rdYsList와 같은 기준, 맨 아래 접힌 관심 없음은 뺀다) */
function rdFcDraw() {
  const s = rdS.yesim, d = s.data, root = rdS.host; if (!d || !root) return;
  const q = s.q.trim().toLowerCase();
  const keep = (x) => (!q || x.q.includes(q)) && !rdIsSkip('yesim', x.id) && rdFinOk(x, s);
  const mns = d.mandates.filter((x) => x.pre && keep(x)), its = d.items.filter(keep);
  const c = {
    all: mns.length + its.length, mandate: mns.length,
    review: its.filter((x) => x.status === '심사중').length, ok: its.filter((x) => x.status === '승인').length,
    drop: its.filter((x) => x.status === '철회' || x.status === '미승인').length, new: its.filter((x) => x.isNew).length,
  };
  root.querySelectorAll('.rd-fc[data-fc]').forEach((e) => { const v = c[e.dataset.fc]; e.textContent = v != null ? String(v) : ''; });
}

function rdBody(tab) {
  const s = rdS[tab];
  if (!s.data) return `<div class="empty">아직 수집된 ${RD_TAB[tab].label} 데이터가 없습니다.</div>`;
  // 관심 없음(사람별)은 떼어 '컨택한 곳' 뒤 맨 아래 접힌 묶음으로
  const [raw, skip] = rdSplitSkip(tab, RD_LIST[tab]());
  if (tab === 'bids' && s.view === 'adv') return rdAdvBody(raw, skip);
  const list = rdSink(tab, tab === 'bids' ? rdBidsGroups(raw) : raw), tail = rdSkipTail(tab, skip, RD_ROW[tab]);
  const pe = tab === 'sell' && s.ang === 'pe', co = tab === 'sell' && s.ang === 'co', gp = tab === 'sell' && s.ang === 'gp', er = tab === 'sell' && s.ang === 'er';
  if (pe && !s.data.pe) return '<div class="empty">PE 앵글 자료를 준비하고 있습니다.</div>';
  if ((er || gp) && !s.data.er) return '<div class="empty">조기 신호 자료를 준비하고 있습니다.</div>';
  if (co && !s.data.co) return '<div class="empty">공동 투자 자료를 준비하고 있습니다.</div>';
  if (!list.length && !tail) return `<div class="empty">조건에 맞는 ${gp ? '운용사가' : tab === 'yesim' || pe || co || er ? '회사가' : tab === 'sell' ? '신호가' : '딜이'} 없습니다.</div>`;
  // 예심청구 전체는 주관사 선정(선정일)과 예심(청구일)이 섞이므로 첫 칸 머리를 '날짜'로
  const head = pe ? RD_PE_HEAD : co ? RD_CO_HEAD : er ? RD_ER_HEAD : gp ? RD_GP_HEAD : tab !== 'yesim' ? RD_HEAD[tab] : s.f === 'mandate' ? RD_MN_HEAD : s.f === 'all' ? RD_YS_HEAD.replace('청구일', '날짜') : RD_HEAD[tab];
  // 위 목록은 100건씩(펀드 만기 VC 앵글이 1,400곳 넘어 한 번에 그리면 화면을 열 때마다 0.2초 넘게 멈춤). 더 보기는 다시 그리지 않고 아래에 붙임. 보기 링크로 온 회사가 뒤쪽이면 그 회사까지
  const li = list.findIndex((x) => x.grp === '__low'), main = li < 0 ? list : list.slice(0, li), low = li < 0 ? [] : list.slice(li), row = (x) => (x.grp === '__low' ? rdLowRow(x) : RD_ROW[tab](x));
  return (rdCdOn(tab) ? rdCdHead(tab, head) : head) + moreList(`rd-${tab}`, main, row, { sig: JSON.stringify(RD_VIEW[tab].map((k) => s[k])), isRow: (x) => x.grp == null, focus: s.focus != null ? (x) => x.grp == null && String(x.id) === String(s.focus) : null })
    + low.map(row).join('') + tail;
}

/* 다시 그릴 때(다른 분 저장 합치기·저장 실패 되돌리기 등) 쓰고 있던 메모 칸을 지킨다 — ipo.js ipoDraw와 같은 방식.
   그 행이 목록에서 빠져 되살릴 칸이 없으면 쓰던 메모를 저장한다(Safari·Firefox는 칸이 지워질 때 change를 내지 않는다).
   다시 그리는 동안(rdDrawing) 빠지는 칸의 change·focusout(Chromium은 이때도 낸다)으로는 저장하지 않는다 — 쓰던 값은 되살린 칸에 남고,
   저장이 계속 실패할 때 되돌림 → 다시 그리기 → 저장 → 실패가 끝없이 돌지 않게 */
let rdDrawing = false;
function rdKeepNote(scope) {
  const ae = document.activeElement;
  return ae && ae.matches && ae.matches('[data-rd-note]') && scope.contains(ae) ? { id: ae.closest('.ipo-row')?.dataset.id, v: ae.value, a: ae.selectionStart, z: ae.selectionEnd } : null;
}
function rdKeepBack(tab, keep) {
  if (!keep || keep.id == null) return;
  const i = rdRowEl(rdS.host, keep.id)?.querySelector('[data-rd-note]');
  if (!i) { rdSetNote(tab, keep.id, keep.v); return; }
  i.value = keep.v; i.focus({ preventScroll: true });
  try { i.setSelectionRange(keep.a, keep.z); } catch { /* 커서 위치는 못 지켜도 됨 */ }
}

/* 메모 칸에서 한글을 조합하는 중(compositionstart~compositionend)에 칸을 갈아 끼우면 글자는 남아도 조합이 끊긴다.
   그 칸을 지우는 다시 그리기는 조합이 끝난 뒤로 미룬다(같은 일은 한 번만) */
const rdIme = { el: null, todo: new Map() };
function rdImeWait(scope, key, fn) {
  const el = rdIme.el;
  if (!el || !el.isConnected || document.activeElement !== el || !scope.contains(el)) return false;
  rdIme.todo.set(key, fn);
  return true;
}
function rdImeDone() {
  rdIme.el = null;
  setTimeout(() => { // 조합이 마무리된 뒤에. 그사이 다음 글자 조합이 시작됐으면 그것이 끝날 때
    if (rdIme.el) return;
    const todo = [...rdIme.todo.values()]; rdIme.todo.clear();
    todo.forEach((f) => f());
  });
}

/* 보기 링크로 펼친 행을 보여 줄 때: 행이 보이는 높이(스크롤 칸에서 폰 아래 탭 막대를 뺀 높이)에 다 들어가면 행 전체를 가운데에,
   길면 머리 줄이 맨 위(8 띄움)에 오게 — ipo.js ipoReveal·pipeline.js ppReveal과 같은 방식 */
function rdReveal(r) {
  const sc = r.closest('.scroll');
  if (!sc) { r.scrollIntoView({ block: r.offsetHeight <= innerHeight ? 'center' : 'start' }); return; }
  const go = () => {
    const tb = document.querySelector('.tabbar'), vis = sc.clientHeight - (tb ? tb.offsetHeight : 0), h = r.offsetHeight;
    const top = r.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop;
    sc.scrollTop = h <= vis ? top - (vis - h) / 2 : top - 8;
  };
  go();
  // 접힌 행은 화면 근처에 와야 그려진다(radar.css content-visibility). 옮긴 뒤 위쪽 행이 제 높이로 그려지면 한 번 더 맞춘다
  requestAnimationFrame(() => requestAnimationFrame(() => { if (r.isConnected) go(); }));
}

function rdDraw() {
  const tab = rdS.tab, host = rdS.host;
  if (!tab || !host || !host.isConnected) return;
  const b = host.querySelector('#rd-body'); if (!b) return;
  if (rdImeWait(b, 'draw', rdDraw)) return;
  const s = rdS[tab];
  const keep = rdKeepNote(b);
  if (tab === 'bids') {
    const sel = host.querySelector('#rd-stage'), opts = rdStageOpts();
    if (s.stage && !opts.some(([k]) => k === s.stage)) s.stage = '';
    if (sel) { sel.innerHTML = opts.map(([k, l]) => `<option value="${esc(k)}">${esc(l)}</option>`).join(''); sel.value = s.stage; }
  }
  if (tab === 'yesim') {
    // 보기 링크로 온 주관사 선정 회사가 그사이 청구했으면 그 예심 행을 펼친다. 자료에 mandates가 없으면 주관사 선정 필터를 숨긴다
    const m = s.focus != null && rdIsMn(s.focus) ? rdFind('yesim', s.focus) : null;
    if (m && !m.pre && m.yesimId) { s.open.add(m.yesimId); s.focus = m.yesimId; s.f = 'all'; }
    if (s.data && !s.data.hasMn && s.f === 'mandate') s.f = 'all';
    host.querySelectorAll('[data-rd-f]').forEach((bt) => {
      const on = bt.dataset.rdF === s.f;
      bt.classList.toggle('on', on); bt.setAttribute('aria-pressed', on);
      if (bt.dataset.rdF === 'mandate') bt.hidden = !!s.data && !s.data.hasMn;
    });
  }
  if (s.focus != null && rdIsSkip(tab, s.focus)) viewSet(`fv.sk.${tab}`, true); // 보기 링크로 온 회사가 관심 없음이면 맨 아래 묶음을 펼쳐 둔다
  if (tab === 'sell') { const rt = host.querySelector('#rd-root'); if (rt) rt.dataset.ang = s.ang; } // 앵글마다 칸 폭이 달라서(radar.css .rd-sell[data-ang])
  rdDrawing = true;
  try {
    b.innerHTML = rdBody(tab);
    const ex = host.querySelector('#rd-extra');
    if (ex) ex.innerHTML = tab === 'yesim' ? rdSignals() : tab === 'sell' && s.ang === 'vc' ? rdFunds() : '';
  } finally { rdDrawing = false; }
  rdSumDraw();
  if (rdCdOn(tab)) cdDraw(`rd-${tab}`);
  rdKeepBack(tab, keep);
  rdViewSave(tab);
  if (s.focus != null) {
    const r = rdRowEl(b, s.focus);
    s.focus = null;
    if (r) rdReveal(r);
  }
}

function rdRefreshRow(tab, id) {
  const x = rdFind(tab, id);
  if (!x || rdS.tab !== tab || !rdS.host || !rdS.host.isConnected) return;
  const b = rdS.host.querySelector('#rd-body'), r = b && rdRowEl(b, id); if (!r) return;
  if (rdImeWait(r, `row:${id}`, () => rdRefreshRow(tab, id))) return;
  const keep = rdKeepNote(r), fk = keep ? null : rdFocusKey(r);
  rdDrawing = true;
  try { rdHold(b, id, () => { r.outerHTML = RD_ROW[tab](x); }); } finally { rdDrawing = false; }
  rdKeepBack(tab, keep);
  rdFocusBack(rdRowEl(b, id), fk);
}

/* 행을 outerHTML로 갈아 끼우면 누른 단추의 포커스가 body로 빠진다. 갈아 끼우기 전에 포커스 자리(태그와 data-* 이름, 없으면 class, 같은 것 중 몇 번째)를 적어 두고
   새 행에서 같은 자리로 되돌린다(vc.js 펼침 단추와 같은 방식). 메모 칸은 rdKeepNote·rdKeepBack이 따로 지킨다 */
const RD_FK_STATE = new Set(['on', 'open', 'sel']);
function rdFocusKey(box) {
  const a = document.activeElement; if (!a || !box || !box.contains(a)) return null;
  if (a === box) return { self: true };
  const d = [...a.attributes].filter((t) => t.name.startsWith('data-')).map((t) => `[${t.name}]`).join('');
  const sel = a.tagName.toLowerCase() + (d || [...a.classList].filter((c) => !RD_FK_STATE.has(c)).map((c) => `.${CSS.escape(c)}`).join(''));
  return { sel, n: [...box.querySelectorAll(sel)].indexOf(a) };
}
function rdFocusBack(box, k) {
  if (!k || !box || !box.isConnected) return;
  const all = k.self ? [box] : box.querySelectorAll(k.sel), el = all[k.self ? 0 : k.n] || all[0];
  if (el && document.activeElement !== el) el.focus({ preventScroll: true });
}

/* 조건 줄(cond.js, 12/28): 상장 준비와 펀드 만기. 늘 보이던 진행, 신호, 상태, 단계 묶음은 위 분류 줄(row), 나머지는 조건 단추.
   펀드 만기는 보기(앵글)마다 조건이 다르고 정렬은 보기마다 하나뿐이라 고르는 칸이 없다. 입찰딜은 조건이 둘뿐이라 전 모양 그대로 */
const rdCdOn = (tab) => tab !== 'bids' && cdUse();
const RD_NN = ['nn', '값 없는 회사 포함'];
const RD_DD = {
  er: { row: { f: 'ek', l: '신호', o: RD_ER_K.slice(1) }, defs: [cdRev('최근 매출'), cdOp(), cdGr(), cdMore([['eok', '매출 100억 이상 흑자'], ['emul', '신호 2개 이상'], RD_NN])] },
  vc: { row: { f: 'f', l: '구분', z: 'all', o: RD_KINDS.map((k) => [k, k]) }, defs: [{ f: 'exp', l: '만기까지', o: RD_SELL_EXP.slice(1) }, cdRev('최근 매출'), cdOp(), cdGr(),
    cdMore([['prof', '흑자 전환', 'turn'], ['pre', 'Pre-IPO 후보'], ['ipo', '상장 목표 있음'], ['audit', RD_SELL_AUDIT[1][1]], ['cof', '주요 투자사 2곳 이상'], ['sp', '우주·방산'], RD_NN])] },
  pe: { row: { f: 'pf', l: '상태', z: 'all', o: RD_PE_F.slice(1) }, defs: [cdRev('최근 매출'), cdOp(), cdGr(), { f: 'lst', l: '상장 여부', o: RD_PE_LST.slice(1) }, cdMore([['yr', '인수 후 5년 이상', '5'], RD_NN])] },
  co: { row: { f: 'cst', l: '단계', o: RD_CO_STG.slice(1) }, defs: [
    { f: 'cinv', l: '투자사', get o() { const m = new Map(rdS.sell.data?.co?.cnt || []); if (rdS.sell.cinv && !m.has(rdS.sell.cinv)) m.set(rdS.sell.cinv, 0); return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko')).map(([k]) => [k, k]); } },
    cdRev('최근 매출'), cdOp(), cdGr(), cdMore([['csame', '같은 라운드에 투자'], RD_NN])] },
};
RD_DD.gp = RD_DD.er;
// 지금 목록의 수(관심 없음을 뺀 행). 운용사별은 세는 동안 바뀌는 묶음(d.gp)을 되돌린다
function rdCdCnt(tab) {
  const s = rdS[tab], er = tab === 'sell' ? s.data?.er : null, g = er?.gp;
  if (!s.data || (tab === 'sell' && s.ang !== 'vc' && !s.data[s.ang === 'gp' ? 'er' : s.ang])) return null;
  try { return rdSplitSkip(tab, RD_LIST[tab]())[0].filter((x) => x.grp == null).length; } finally { if (er) er.gp = g; }
}
CD['rd-yesim'] = {
  v: () => rdS.yesim, self: true, apply: () => rdDraw(), cnt: () => rdCdCnt('yesim'), sort: { f: 'sort', l: '정렬', o: RD_YS_SORT },
  get row() { const d = rdS.yesim.data; return { f: 'f', l: '진행', z: 'all', o: RD_YS_F.slice(1).filter(([k]) => k !== 'mandate' || !d || d.hasMn) }; },
  defs: [{ f: 'br', l: '주관사', get o() { return rdBrList().map(([k]) => [k, k]); } }, cdRev('최근 매출'), cdOp(), cdMore([['sp', '우주·방산'], RD_NN])],
};
CD['rd-sell'] = { v: () => rdS.sell, self: true, apply: () => rdDraw(), cnt: () => rdCdCnt('sell'), get row() { return RD_DD[rdS.sell.ang].row; }, get defs() { return RD_DD[rdS.sell.ang].defs; } };
const RD_PH = { er: '회사, 운용사, 조합', gp: '운용사, 회사', vc: '회사, 매도 후보, 조합', pe: '회사, PE, 최대주주', co: '회사, 투자사, 조합' };
const rdCdHtml = (tab) => cdRow(`rd-${tab}`) + cdBar(`rd-${tab}`, { id: 'rd-q', ph: tab === 'yesim' ? '회사, 업종, 주관사, 주주' : RD_PH[rdS.sell.ang], v: rdS[tab].q });
const rdCdHead = (tab, head) => { const n = cdCnt(`rd-${tab}`), l = tab === 'sell' && rdS.sell.ang === 'gp' ? '운용사' : '회사'; return n ? `<div class="cd-cnt">${l}${n}</div>${head.replace(`<div>${l}</div>`, `<div>${l}${n}</div>`)}` : head; };

function rdFilterHtml(tab) {
  const s = rdS[tab] || {};
  const search = (ph) => `<div class="ipo-search"><span class="ipo-sic">${ico('search', 'sm')}</span><input class="input" id="rd-q" type="search" placeholder="${ph}" value="${esc(s.q)}" autocomplete="off" aria-label="검색"></div>`;
  const seg = (attr, opts, cur) => `<div class="seg">${opts.map(([k, l]) => `<button type="button" data-${attr}="${esc(k)}" class="${cur === k ? 'on' : ''}" aria-pressed="${cur === k}">${esc(l)}</button>`).join('')}</div>`;
  const sel = (id, label, opts, cur) => `<select class="select" id="${id}" aria-label="${label}">${opts.map(([k, l]) => `<option value="${esc(k)}"${cur === k ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  if (tab === 'yesim') return search('회사·업종·주관사·주주 검색') + `<select class="select" id="rd-br" aria-label="주관사">${rdBrOpts()}</select>` + seg('rd-f', RD_YS_F, s.f).replace(/(data-rd-f="([a-z]+)"[^>]*>)([^<]+)</g, '$1$3<span class="rd-fc" data-fc="$2"></span><') + sel('rd-sort', '정렬', RD_YS_SORT, s.sort); // 칩 옆 개수 자리(폰에서만 보임, rdFcDraw)
  const rg = (k, l) => (typeof ffRangeHtml === 'function' ? ffRangeHtml(`rd-${tab.split('-')[0]}`, k, l) : '');
  if (tab.endsWith('-fin') && typeof FF_RG === 'object') { const t = tab.split('-')[0]; FF_RG[`rd-${t}`] = { st: () => rdS[t], apply: () => { rdViewSave(t); rdDraw(); }, spN: () => rdSpN(t) }; }
  if (tab === 'yesim-fin') return rg('sp', '테마') + rg('rev', '최근 매출') + rg('op', '영업이익') + rg('nn', '값 없음');
  if (tab === 'sell' && s.ang === 'pe') return search('회사·PE·최대주주 검색') + seg('rd-pf', RD_PE_F, s.pf);
  if (tab === 'sell' && s.ang === 'co') {
    const cnt = rdS.sell.data?.co?.cnt || new Map();
    if (s.cinv && !cnt.has(s.cinv)) cnt.set(s.cinv, 0);
    const invs = [['', '투자사 전체'], ...[...cnt].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko')).map(([k, n]) => [k, `${k} ${n}`])];
    return search('회사·투자사·조합 검색') + seg('rd-cst', RD_CO_STG, s.cst) + sel('rd-cinv', '투자사', invs, s.cinv);
  }
  if (tab === 'sell' && (s.ang === 'er' || s.ang === 'gp')) return search(s.ang === 'gp' ? '운용사·회사 검색' : '회사·운용사·조합 검색') + seg('rd-ek', RD_ER_K, s.ek);
  if (tab === 'sell-fin' && ['er', 'gp'].includes(rdS.sell.ang)) return `<div class="rd-fing"><span class="rd-finl">실적</span>${seg('rd-eok', RD_ER_OK, rdS.sell.eok)}</div>`
    + `<div class="rd-fing"><span class="rd-finl">신호 수</span>${seg('rd-emul', RD_ER_MUL, rdS.sell.emul)}</div>` + rg('rev', '최근 매출') + rg('op', '영업이익') + rg('gr', '매출 성장') + rg('nn', '값 없음');
  if (tab === 'sell-fin' && rdS.sell.ang === 'co') return rg('rev', '최근 매출') + rg('op', '영업이익') + rg('gr', '매출 성장')
    + `<div class="rd-fing"><span class="rd-finl">같이 투자</span>${seg('rd-csame', RD_CO_SAME, rdS.sell.csame)}</div>` + rg('nn', '값 없음');
  if (tab === 'sell-fin' && rdS.sell.ang === 'pe') return rg('rev', '최근 매출') + rg('op', '영업이익') + rg('gr', '매출 성장')
    + `<div class="rd-fing"><span class="rd-finl">인수 후</span>${seg('rd-yr', RD_PE_YR, rdS.sell.yr)}</div>`
    + `<div class="rd-fing"><span class="rd-finl">상장</span>${seg('rd-lst', RD_PE_LST, rdS.sell.lst)}</div>` + rg('nn', '값 없음');
  if (tab === 'sell') return search('회사·매도 후보·조합 검색') + seg('rd-f', [['all', '전체'], ...RD_KINDS.map((k) => [k, k])], s.f); // 정렬은 만기 가까운 순 하나라 고르는 칸 없음(11/24)
  if (tab === 'sell-fin') return `<div class="rd-fing"><span class="rd-finl">만기까지</span>${seg('rd-exp', RD_SELL_EXP, rdS.sell.exp)}</div>` + rg('sp', '테마') + rg('rev', '최근 매출') + rg('op', '영업이익') + rg('gr', '매출 성장')
    + `<div class="rd-fing"><span class="rd-finl">흑자 전환</span>${seg('rd-prof', RD_SELL_PROF, rdS.sell.prof)}</div>`
    + `<div class="rd-fing"><span class="rd-finl">Pre-IPO</span>${seg('rd-pre', RD_SELL_PRE, rdS.sell.pre)}</div>`
    + `<div class="rd-fing"><span class="rd-finl">상장 목표</span>${seg('rd-ipo', RD_SELL_IPO, rdS.sell.ipo)}</div>`
    + `<div class="rd-fing"><span class="rd-finl">근거</span>${seg('rd-audit', RD_SELL_AUDIT, rdS.sell.audit)}</div>`
    + `<div class="rd-fing"><span class="rd-finl">주요 투자사</span>${seg('rd-cof', RD_CO_VC, rdS.sell.cof)}</div>` + rg('nn', '값 없음');
  return search('대상·매도자·자문사 검색') + seg('rd-view', [['deal', '딜별'], ['adv', '자문사별']], s.view)
    + sel('rd-fit', '적합도', [['', '적합도 전체'], ...RD_FITS.map((k) => [k, `적합도 ${k}`])], s.fit) + sel('rd-stage', '단계', rdStageOpts(), s.stage);
}

function rdBind(root, tab) {
  const s = rdS[tab];
  const segOn = (sel, on) => root.querySelectorAll(sel).forEach((b) => { b.classList.toggle('on', b === on); b.setAttribute('aria-pressed', b === on); });
  root.addEventListener('click', (ev) => {
    const t = ev.target;
    const fb = t.closest('[data-rd-f]');
    if (fb) { s.f = fb.dataset.rdF; segOn('[data-rd-f]', fb); rdDraw(); return; }
    const ab = t.closest('[data-rd-ang]');
    if (ab) { if (s.ang !== ab.dataset.rdAng) { s.ang = ab.dataset.rdAng; rdAngSwitch(root); } return; }
    const pf = t.closest('[data-rd-pf]');
    if (pf) { s.pf = pf.dataset.rdPf; segOn('[data-rd-pf]', pf); rdDraw(); return; }
    const rb = t.closest('[data-rd-prof], [data-rd-pre], [data-rd-ipo], [data-rd-audit], [data-rd-exp], [data-rd-yr], [data-rd-lst], [data-rd-cst], [data-rd-csame], [data-rd-cof], [data-rd-ek], [data-rd-eok], [data-rd-emul]');
    if (rb) { const k = ['prof', 'pre', 'ipo', 'audit', 'exp', 'yr', 'lst', 'cst', 'csame', 'cof', 'ek', 'eok', 'emul'].find((f) => `rd${f[0].toUpperCase()}${f.slice(1)}` in rb.dataset); s[k] = rb.dataset[`rd${k[0].toUpperCase()}${k.slice(1)}`]; segOn(`[data-rd-${k}]`, rb); rdDraw(); return; }
    const rl = t.closest('[data-rd-rn]');
    if (rl) { ev.preventDefault(); location.hash = roundFocus(`round:${rl.dataset.rdRn}`) || '#deals/round'; return; }
    const vl = t.closest('[data-rd-tovc]');
    if (vl) { ev.preventDefault(); radarFocus(`sell:${vl.dataset.rdTovc}`); rdAngSwitch(root); return; } // 같은 탭 안 보기 전환이라 주소는 그대로
    const el = t.closest('[data-rd-toer]');
    if (el) { ev.preventDefault(); radarFocus(`sell:${el.dataset.rdToer}`); rdAngSwitch(root); return; }
    const yl = t.closest('[data-rd-ys]');
    if (yl) { const y = rdS.yesim; Object.assign(y, { q: yl.dataset.rdYs, f: 'all', rev: '', opm: '', br: '' }); rdViewSave('yesim'); return; } // 링크(#deals/yesim)가 옮긴다
    const vb = t.closest('[data-rd-view]');
    if (vb) { if (s.view !== vb.dataset.rdView) { s.view = vb.dataset.rdView; segOn('[data-rd-view]', vb); rdDraw(); } return; }
    if (t.closest('#rd-ref')) {
      rdLoad(tab, true).then(rdDraw).catch((e) => toast(e.message));
      if (typeof pipeLoad === 'function') pipeLoad(true).then(() => rdPipeDraw(tab)).catch(() => {}); // 다른 분이 그사이 올린 딜도 '있음'으로
      return;
    }
    const xb = t.closest('#rd-xlsx');
    if (xb) { if (typeof ipoDownload === 'function') ipoDownload(xb); return; }
    const sb = t.closest('[data-rd-st]');
    if (sb) { rdSetStatus(tab, sb.closest('.ipo-row').dataset.id, sb.dataset.rdSt); return; }
    const pb = t.closest('[data-rd-pipe]');
    if (pb) { rdPipeAdd(tab, pb); return; }
    if (t.closest('a, input, select, .ipo-detail')) return;
    const go = t.closest('[data-rd-go]');
    if (go) { // 자문사별 → 딜별 보기에서 그 딜을 펼쳐 보여 준다
      const id = go.dataset.rdGo;
      s.view = 'deal'; s.open.add(id); s.focus = id;
      segOn('[data-rd-view]', root.querySelector('[data-rd-view="deal"]'));
      rdDraw(); return;
    }
    const row = t.closest('.ipo-row[data-id]');
    if (row) {
      const id = row.dataset.id;
      if (s.open.has(id)) s.open.delete(id); else s.open.add(id);
      rdViewSave(tab);
      rdRefreshRow(tab, id);
    }
  });
  // 검색: 150ms 모아서 한 번 그린다. 한글 조합 중에는 미루고 조합이 끝나면(compositionend) 그린다
  let qT = 0;
  const qSoon = (el) => { clearTimeout(qT); qT = setTimeout(() => { if (!el.isConnected) return; s.q = el.value; rdDraw(); }, 150); };
  root.addEventListener('input', (ev) => { if (ev.target.id === 'rd-q' && !ev.isComposing) qSoon(ev.target); });
  root.addEventListener('compositionend', (ev) => { if (ev.target.id === 'rd-q') qSoon(ev.target); });
  root.addEventListener('change', (ev) => {
    const t = ev.target;
    if (t.id === 'rd-sort') { s.sort = t.value; rdDraw(); }
    if (t.id === 'rd-br') { s.br = t.value; rdDraw(); }
    if (t.id === 'rd-fit') { s.fit = t.value; rdDraw(); }
    if (t.id === 'rd-stage') { s.stage = t.value; rdDraw(); }
    if (t.id === 'rd-cinv') { s.cinv = t.value; rdDraw(); }
    if (t.matches('[data-rd-note]') && !rdDrawing) rdSetNote(tab, t.closest('.ipo-row').dataset.id, t.value);
  });
  // 메모를 쓰다가 다른 분 저장으로 칸이 다시 그려졌으면 change가 안 올 수 있어 칸을 떠날 때도 저장한다
  root.addEventListener('focusout', (ev) => {
    const t = ev.target; if (!t.matches || !t.matches('[data-rd-note]') || !t.isConnected) return;
    if (rdIme.el === t) rdImeDone(); // 조합을 마치지 않고 떠나도 미룬 다시 그리기는 한다
    if (!rdDrawing) rdSetNote(tab, t.closest('.ipo-row').dataset.id, t.value);
    if (rdS.field?.el === t) rdS.field = null;
  });
  root.addEventListener('focusin', (ev) => { if (ev.target.matches?.('[data-rd-note]')) rdS.field = { el: ev.target, tab }; });
  root.addEventListener('compositionstart', (ev) => { if (ev.target.matches?.('[data-rd-note]')) rdIme.el = ev.target; });
  root.addEventListener('compositionend', (ev) => { if (rdIme.el === ev.target) rdImeDone(); });
}

// 메모 칸을 떠나지 않은 채 뒤로 가기·주소 이동으로 옮기거나 앱을 내릴 때도 쓰던 메모를 저장한다(pipeline.js ppFlush와 같은 방식).
// Safari·Firefox는 칸이 사라질 때 focusout을 내지 않고, app.js가 hashchange에서 먼저 화면을 갈아 끼워 rdS.tab도 바뀌어 있으므로 focusin 때 기억한 칸·탭을 쓴다
function rdFlush(leave) {
  const f = rdS.field; if (!f) return;
  if (leave || !f.el.isConnected) rdS.field = null; // 사라진 칸은 한 번만 저장
  const id = f.el.closest('.ipo-row')?.dataset.id;
  if (id != null) rdSetNote(f.tab, id, f.el.value);
}
window.addEventListener('hashchange', () => rdFlush(true));
document.addEventListener('visibilitychange', () => { if (document.hidden) rdFlush(false); });
// 새로 고침·창 닫기: 저장은 비동기라 페이지가 내려가면 끊긴다. 쓰던 메모를 저장에 태우고, 아직 저장 중이면 묻는다(pipeline.js와 같이)
window.addEventListener('beforeunload', (e) => { rdFlush(false); if (rdS.dirty.size) { e.preventDefault(); e.returnValue = ''; } });
// 관심 없음 표시가 바뀌거나 처음 읽혔으면(fav.js) 열려 있는 탭 목록을 다시 그린다. 쓰던 메모·한글 조합은 rdDraw가 지킨다
window.addEventListener('fv-change', () => { if (rdS.tab && rdS[rdS.tab].data) rdDraw(); });

async function rdRender(tab, host) {
  rdS.host = host; rdS.tab = tab;
  rdIme.el = null; rdIme.todo.clear(); // 화면을 새로 그리므로 미뤄 둔 다시 그리기는 버린다
  host.innerHTML = `<div class="ipo-page rd-page rd-${tab}${rdCdOn(tab) ? ' rd-cd' : ''}" id="rd-root">
    ${tab === 'sell' ? `<div class="pe-grp" id="rd-ang">${rdAngHtml()}</div>` : ''}
    <div class="ipo-top"><div class="ipo-sumrow" id="rd-sum"></div>
      ${infoBtn(`deals/${tab}`)}
      ${typeof ipoDownload === 'function' ? `<button class="btn ghost" type="button" id="rd-xlsx">${ico('file', 'sm')}엑셀 다운로드</button>` : ''}
      <button class="btn ghost" type="button" id="rd-ref">${ico('refresh', 'sm')}새로고침</button></div>
    <section class="card ipo-card">
      ${rdCdOn(tab) ? `<div id="rd-filter">${rdCdHtml(tab)}</div>` : `<div class="ipo-filter" id="rd-filter">${rdFilterHtml(tab)}</div>`}
      ${(tab === 'yesim' || tab === 'sell') && !rdCdOn(tab) ? `<div class="ipo-filter rd-finf" id="rd-finf">${rdFilterHtml(`${tab}-fin`)}</div>` : ''}
      <div class="ipo-body" id="rd-body"><div class="empty">불러오는 중…</div></div>
    </section>
    <div id="rd-extra"></div></div>`;
  rdBind(host.querySelector('#rd-root'), tab);
  if (typeof segFit === 'function') segFit(host.querySelector('.tg-indr'));
  try { await rdLoad(tab); }
  catch (e) {
    const b = rdS.host === host && rdS.tab === tab && host.querySelector('#rd-body');
    if (b) b.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
    return;
  }
  if (rdS.host === host && rdS.tab === tab && host.isConnected) {
    rdDraw();
    const g = host.querySelector('.ff-rg[data-ff-k="sp"]'); // 테마 단추 옆 수는 자료를 읽은 뒤에 안다
    if (g && typeof ffRangeHtml === 'function') g.outerHTML = ffRangeHtml(`rd-${tab}`, 'sp', '테마');
  }
  // '파이프라인에 있음' 표시가 처음부터 맞게 미리 읽고, 다 읽으면 펼친 행의 버튼만 다시 그림(ipo.js와 같이)
  if (typeof pipeLoad === 'function') pipeLoad().then(() => { if (rdS.host === host && rdS.tab === tab) rdPipeDraw(tab); }).catch(() => {});
}

// 펀드 만기 보기 전환(VC 앵글 n | PE 앵글 n, 출자사업·PE 묶음 전환과 같은 모양). 수는 관심 없음·회수 끝을 뺀 행
function rdAngHtml() {
  const s = rdS.sell, d = s.data;
  const n = { vc: d ? d.items.filter((x) => !rdIsSkip('sell', x.id) && rdSpIn('sell', x)).length : null, pe: d?.pe ? d.pe.items.filter((x) => x.st !== 'done' && !rdIsSkip('sell', x.id) && rdSpIn('spe', x)).length : null,
    co: d?.co ? d.co.items.filter((x) => !rdIsSkip('sell', x.id) && rdSpIn('sco', x)).length : null,
    er: d?.er ? d.er.items.filter((x) => !rdIsSkip('sell', x.id) && rdSpIn('ser', x)).length : null };
  return `<div class="seg" role="tablist">${RD_ANG.map(([k, l]) => `<button type="button" role="tab" data-rd-ang="${k}" class="${s.ang === k ? 'on' : ''}" aria-selected="${s.ang === k}">${l}${n[k] != null ? `<span class="pe-gn">${n[k]}</span>` : ''}</button>`).join('')}</div>`;
}
function rdAngSwitch(root) {
  const s = rdS.sell;
  root.querySelector('#rd-ang').innerHTML = rdAngHtml();
  if (rdCdOn('sell')) { root.querySelector('#rd-filter').innerHTML = rdCdHtml('sell'); if (typeof segFit === 'function') segFit(root.querySelector('.tg-indr')); rdDraw(); return; }
  root.querySelector('#rd-filter').innerHTML = rdFilterHtml('sell');
  root.querySelector('#rd-finf').innerHTML = rdFilterHtml('sell-fin');
  const g = root.querySelector('.ff-rg[data-ff-k="sp"]');
  if (g && s.data && typeof ffRangeHtml === 'function') g.outerHTML = ffRangeHtml('rd-sell', 'sp', '테마');
  rdDraw();
}

function renderYesim(host) { return rdRender('yesim', host); }
function renderSell(host) { return rdRender('sell', host); }
function renderBids(host) { return rdRender('bids', host); }

/* 다른 화면(파이프라인 등)에서 ref('yesim:<id>' 등)로 한 건을 펼쳐 보여 줄 때: 탭 열기 전에 부르고 돌려준 주소로 이동 */
function radarFocus(ref) {
  const m = /^(yesim|sell|bids):(.+)$/.exec(String(ref || ''));
  if (!m) return '';
  const s = rdS[m[1]];
  s.q = ''; // 검색·필터에 걸려 목록에서 빠져 있으면 펼칠 수 없으므로 풀어 둔다
  if (m[1] === 'bids') { s.view = 'deal'; s.fit = ''; s.stage = ''; } else s.f = m[1] === 'yesim' && rdIsMn(m[2]) ? 'mandate' : 'all';
  if (m[1] === 'yesim') { s.rev = ''; s.op = ''; s.sp = ''; }
  if (m[1] === 'sell') { s.rev = ''; s.op = ''; s.gr = ''; s.prof = ''; s.pre = ''; s.ipo = ''; s.audit = ''; s.exp = ''; s.sp = ''; s.ang = rdIsPe(m[2]) ? 'pe' : rdIsCo(m[2]) ? 'co' : rdIsEr(m[2]) ? 'er' : rdIsGp(m[2]) ? 'gp' : 'vc'; s.pf = 'all'; s.yr = ''; s.lst = ''; s.cst = ''; s.csame = ''; s.cinv = ''; s.cof = ''; s.ek = ''; s.eok = ''; s.emul = ''; }
  s.open.add(m[2]); s.focus = m[2];
  rdViewSave(m[1]);
  return `#deals/${m[1]}`;
}
