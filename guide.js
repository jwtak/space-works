/* 사용 안내(둘러보기): 처음 로그인한 사람에게 한 번 — 메뉴를 하나씩 밝게 짚으며 짧게 설명한다.
   계정마다 한 번만 자동으로 뜨고, 다시 보기는 오른쪽 위 이름 메뉴의 '사용 안내'. */
/* 본 기록(나중에·건너뛰기·끝까지 포함)은 이 기기 localStorage와 내 OneDrive data/guide_seen.json 둘 다에 남긴다(11/14 사용자: 한 번 넘긴 사람은 다시 안 띄움).
   기기·브라우저를 바꿔도 OneDrive 기록을 보고 안 띄운다. 옛 주소(@spaceinve.com)로 남은 계정도 같은 사람으로 본다. */
const GD_KEY = () => `guide1:${(G.account?.username || '').toLowerCase().replace(/@spaceinve\.com$/, '@universeinvest.co.kr')}`;
const GD_STEPS = [
  { t: '대시보드', d: '이번 달 일정과 할 일을 한 화면에서 봅니다. 오른쪽 위에 오늘·내일 일정과 기한이 가까운 할 일이 먼저 보이고, 휴대폰은 첫 화면 맨 위에 오늘 일정과 할 일이 있습니다. 아침 브리핑 카드는 평일 아침 메일, 일정, 회의록, 노트를 맞춰 본 놓치면 안 되는 일과 아직 지키지 않은 약속을 보여 드리며, 탁지원 대리 계정에만 뜹니다. 날짜 칸을 누르면 바로 일정을 추가할 수 있고, 딜 뉴스 카드 맨 위에는 오늘 챙길 시사점이 정리됩니다. 이번 주 새로 걸린 Pre-IPO 후보 카드를 누르면 그 회사가 있는 딜소싱 화면으로 갑니다. 팀 캘린더와 회의록은 세 분이 함께 쓰고, 일정 창에서 캘린더를 바꾸면 내 일정과 팀 캘린더 사이로 옮기며 Teams 회의도 링크가 바뀌지 않습니다. 할 일은 업무일지처럼 한 장에 적는 메모입니다. 줄 맨 앞에 [ ]를 치면 체크 칸이 되고, 체크한 줄은 다음 날 아래 완료 묶음으로 옮겨집니다. 줄 안에 12/15처럼 날짜를 쓰면 기한 있는 할 일로 대시보드와 달력에 뜨고, 매월 10일처럼 쓰면 매달 그 날짜가 다가올 때 뜹니다. 업무일지·회의록 제목은 글 위 제목을 눌러 바로 고칩니다.', pc: '.nav [data-r="home"]', m: '.mh-it[href="#calendar"]' },
  { t: '메일', d: '회사 메일을 그대로 읽고 씁니다. 옆 숫자는 안 읽은 메일 수이고, PC에서는 새 메일이 오면 알림이 뜹니다. 휴대폰은 이름 메뉴의 ‘폰 알림 켜기’로 알림을 받을 수 있습니다. 받는 사람, 참조, 숨은참조 칸에 이름이나 주소 일부를 치면 주고받은 적 있는 주소가 최근 순으로 뜨고, 방향키와 Enter나 클릭으로 고릅니다. 넣은 주소는 PC에서 두 번 누르거나 휴대폰에서 한 번 누르면 고칠 수 있고, Enter로 마치고 Esc로 취소합니다. 메일 쓰기에서 넣은 표는 오른쪽 끝 선을 끌어 너비를 줄이거나, 표 안을 누르면 나오는 단추로 내용에 맞춤과 전체 너비를 고를 수 있습니다. 본문에 넣거나 붙여 넣은 그림은 누른 뒤 모서리를 끌어 크기를 바꿀 수 있습니다. 예약 발송한 메일은 보낸편지함 맨 위에 예약으로 표시되고, 줄 오른쪽 바로 보내기를 누르면 바로 나가고 취소를 누르면 예약이 풀리고 지운편지함으로 옮겨집니다. 검색 칸에 글자를 치면 전체, 보낸 사람, 받는 사람, 제목, 본문 키워드 가운데 찾을 곳을 고를 수 있고, 그냥 Enter면 전체에서 찾습니다. 상세검색에서는 기간, 메일함, 첨부, 보낸 사람, 받는 사람, 제목을 함께 걸 수 있습니다.', pc: '.nav [data-r="mail"]', m: '.mh-it[href="#mail"]' },
  { t: '딜 뉴스', d: '딜 뉴스를 매일 아침 모읍니다. 분류는 제목 바로 아래 탭에서 고르고, 아침 메일과 같이 Pre-IPO, 우주·항공·방산, Others(정책자금, M&A, 일반 딜 뉴스), 상장사 메자닌으로 나뉩니다. 이름 옆 숫자는 고른 기간의 건수입니다. 같은 사건을 다룬 기사는 한 줄로 묶이고, 아래 ‘관련 기사 n건’을 누르면 나머지 기사가 펼쳐집니다. 맨 위에 주요 기사 1~5위와 우리가 할 일(시사점)을 정리하고, ☆로 체크한 기사는 기간이 지나도 ‘중요’에 남습니다. Pre-IPO에는 비상장 회사의 시리즈B 이상 투자 유치와 주관사 선정, 기술성평가 신청, 상장 추진 기사만 모읍니다. 이미 상장한 회사, 해외 회사, 예심 청구 이후 기사는 빠지고, 상장 준비나 투자 라운드, 펀드 만기, 팩트시트, 파이프라인에 이미 있는 회사는 기사 아래에 표시됩니다. 상장사 메자닌 맨 위 투자 기회에는 아직 투자자가 필요한 상장사(발행 추진, 투자자 이탈, 리파이낸싱, 세컨더리, 경영권 수반 신호)를 점수순으로 모으고, 회사와 신호, 기회인 이유, 시총과 실적, 근거 공시와 기사를 보여 드립니다. 주관하거나 인수한 증권사가 있으면 IB 창구로 함께 적습니다. 증권사가 인수해 기관에 나눠 파는 건이 많아 텀싯을 받을 수 있는 곳입니다. 그 아래에는 상장사 CB, EB, BW, 3자배정 기사가 모이고, 탭 옆 숫자는 기회와 기사 건수를 더한 값입니다. 아래 최근 발행 사례를 펼치면 최근 1개월 인수 상위 증권사, 운용사, 조합·펀드와 CB, EB, BW 발행 공시의 조건, 주관과 인수인을 볼 수 있습니다. 당사 및 모회사 기사 탭에는 유니버스인베스트먼트와 나라스페이스 투자 기사가 10분마다 메일로 온 그대로 쌓이고, 최근에 잡은 기사가 맨 위이고, 알림 메일의 전체 보기 링크를 누르면 이 탭이 바로 열립니다. 엑셀 다운로드로 전체를 받고, 팀 파일함 00. 회사 공통자료의 언론 보도 폴더 엑셀에도 같은 목록이 쌓입니다.', pc: '.nav [data-r="news"]', m: '.mh-it[href="#deals/news"]' },
  { t: '시장동향', d: '주요 지수·업종 대표 ETF·고점 대비 낙폭·금리·환율과, 2021년 이후 공모주 통계를 매일 갱신합니다. Pre-IPO 탭은 네 칸입니다. 회수 시간에서 주관사 선정부터 기평, 예심 청구, 승인, 상장까지 단계별 기간, 들어가는 시점별로 상장과 락업 해제까지 걸리는 기간과 철회율, 투자 시점별 FI 락업 기간을, 심사 현황에서 예비심사 청구 흐름과 철회율을, 공모가에서 공모가 확정 위치와 증권신고서의 비교기업·PER·할인율을, 상장 후 주가에서 연도·시장별 수익률, 보호예수 해제 전후 주가, 락업이 풀릴 때 공모가 대비 주가를 보고 회사별 기록도 찾을 수 있습니다. PE 동향 탭에는 입찰 딜, 상장사 CB·BW·EB·유상증자 발행과 투자자, PEF 시장 통계를 모았습니다. M&A 거래 탭에서는 최근 7년 국내 경영권 거래의 금액, 추정 EV, EV/EBITDA와 최근 5년 거래로 낸 업종별 중앙값을 보고 엑셀로 받을 수 있습니다. 벤처투자 탭에서는 DIVA 수시공시로 모은 벤처캐피탈의 투자금액과 업종, 업력, 지역별 비중을 공시월마다 봅니다. 정책자금 탭에서는 연도별 정책자금과 펀드 결성, 만기 규모, 과거 코스닥 정책 랠리를 모아 코스닥 붐 주장을 출처와 함께 확인하고, 국민성장펀드가 승인한 건과 간접투자 운용사 목록을 보고 엑셀로 받을 수 있습니다.', pc: '.nav [data-r="market"]', m: '.mh-it[href="#market"]' },
  { t: '딜소싱', d: '연락할 회사를 네 묶음으로 봅니다. 행사에는 콥데이·기업설명회·전시회 일정이 있고, 참가사를 보고 만날 자리를 고릅니다. 상장에는 업종과 관계없이 투자 라운드를 돌았거나 도는 비상장 회사(투자 라운드, PE가 소수지분으로 들어가는 라운드는 PE 참여로 표시), 주관사를 뽑았거나 예비심사를 청구한 회사(상장 준비), 신규상장 회사가 있습니다. 매물에는 입찰딜, 다른 PE·VC가 펀드 만기를 앞두고 지분을 팔아야 하는 펀드 만기 신호, 한국M&A거래소 매물장터(참고용, 일주일에 한 번 갱신)가 있습니다. 펀드 만기는 세 보기로 나뉩니다. VC 앵글은 벤처 조합 만기와 예심 철회로 FI가 팔아야 하는 회사이고, 실적 좋은 Pre-IPO 후보를 표시하며 기사 투자사로 이은 조합은 출처: 기사, 운용사로 추정한 조합은 조합 추정으로 표시합니다. PE 앵글은 PE가 경영권을 인수한 지 3년에서 7년 된 포트폴리오 회사이고, DART 최대주주로 아직 들고 있는지와 매각 추진 기사가 났는지를 함께 보여 드립니다. 공동 투자는 이름 있는 VC·PE 두 곳 이상이 같이 들어간 시리즈A 이상 비상장사이고, 투자 라운드 탭과 VC 앵글 행에도 주요 투자사 수를 표시합니다. 타깃에는 승계 시점의 비상장 오너기업, IPO가 막힌 상장사 자회사(중복상장), 상장폐지 시총 요건에 걸릴 수 있지만 실적이 좋은 회사(상폐 위험·CB, 맨 위에 Claude AI 추천), 어느 업종을 볼지 정하는 섹터, 소비재, 딥테크, SI 타깃이 있습니다. 소비재는 화장품, 향수, 방향제처럼 영업이익을 20억 원 넘게 내는 소비재 회사 목록입니다. 딥테크는 젊은 창업자가 세운 반도체, 우주항공 같은 딥테크 스타트업 중 시리즈 B 이상인 곳의 목록입니다. SI 타깃은 SI(전략적 인수자)에게 들고 갈 만한 회사를 SI별로 모은 목록이고, 사내 딜은 맨 위에 고정됩니다. 회의에서 들은 내용이 들어간 회사는 사내 대화로 표시되고 엑셀 다운로드에서 빠집니다. 섹터의 PE 딜에서 조달을 추진하는 소수지분 딜은 라운드 참여 후보로 표시되고, 투자 라운드나 파이프라인으로 바로 넘길 수 있습니다. 이번 주에 새로 걸린 후보는 대시보드 카드와 아침 딜 뉴스 메일 맨 위에 모아 보여 드립니다. 컨택 상태는 목록의 컨택 상태 칸에서 바로 고르고, 상태와 메모는 세 분이 함께 봅니다. 검토 완료로 둔 회사는 진한 회색으로 남습니다. 이미 봤거나 관심 없는 회사는 같은 칸에서 ‘관심 없음’을 고르면 내 화면에서만 목록 맨 아래로 접힙니다. 행사는 펼쳐서 ‘관심 없음’을 누릅니다. 필터는 한 줄에 한 묶음씩 늘 펼쳐 있고, 매출·영업이익·매출 성장은 막대를 끌어 ‘몇 억 이상’, ‘몇 % 이상’으로 고릅니다. 고른 필터는 위에 모여 한 번에 초기화합니다. 펀드 만기의 VC 앵글은 만기 가까운 순, PE 앵글은 매각 신호가 있는 회사 먼저 인수한 지 오래된 순으로 보입니다. 팩트시트 탭의 엑셀 다운로드는 팀 파일함 팩트시트 엑셀과 같은 양식(요약 시트와 회사별 시트)으로 받고, 팩트시트 화면 위 엑셀을 누르면 그 회사 하나만 받습니다. 출자사업은 스페이스테크로 옮겼습니다.', pc: '.nav [data-r="deals"]', m: '.mh-it[href^="#deals/events"], .mh-it[href^="#deals/listing"], .mh-it[href^="#deals/offer"], .mh-it[href^="#deals/target"]' },
  { t: '스페이스테크', d: '우주 쪽 일을 동향, 펀드·출자, 기업 세 묶음으로 봅니다. 동향에는 리포트, 뉴스, 행사가 있습니다. 리포트에서는 스페이스 리포트 데일리, 월간, 분기 초안마다 금지 표현 검사 결과와 링크드인 문안, 본문 미리보기를 봅니다. 차단 줄은 빨간색이고, 링크드인 문안은 복사해서 올립니다. 승인은 이 화면이 아니라 approve.py로 합니다. 뉴스는 딜 뉴스 가운데 우주·항공·방산 기사만, 행사는 우주·방산 행사와 해외 우주 행사만 모은 것이고, 딜 뉴스와 딜소싱 행사에도 그대로 있습니다. 펀드·출자에는 우주 펀드와 출자사업이 있습니다. 우주 펀드에는 우주가 주목적이거나 이름에 스페이스가 들어가는 투자조합과 그 조합이 투자한 회사가 있습니다. 조합을 누르면 투자기업이, 투자기업을 누르면 조합별 투자 시기와 출처가 펼쳐지고, 둘 이상 조합이 함께 투자한 회사는 중복 보기에서 회사와 조합을 엮은 표로 봅니다. 파이프라인, 관심 기업, 팩트시트, 딥테크, 우주·방산 후보에 이미 있는 회사는 우리와 겹침으로 표시됩니다. 출자사업에는 우주항공과 방산 쪽 펀드 출자 공고가 다가오는 접수순으로 있고, 기관전용 PEF와 Co-GP로 지원할 수 있는지, 2027 일정, 출자기관 게시판에서 받은 새 공고를 함께 봅니다. 지난 선정 이력은 회차, 사업, 연도, 운용사별로 묶어 보고, 운용사별에서는 선정 횟수와 최근 선정일을 봅니다. 단계 결과가 나온 사업은 접수, 1차 통과, 서류 탈락, 본심 탈락, 최종 선정이 붙고, 선정 횟수는 최종 선정만 셉니다. 출자사업 맨 위 Co-GP 제안 대상에는 최근 12개월 출자사업에서 떨어진 GP와 새로 선정된 신생 GP가 있고, 우주, 방산, 딥테크 분야가 겹치는 GP가 먼저 나옵니다. 공제회와 노란우산처럼 공고가 없는 곳은 기사에서 모은 명단이라 확인 전이 붙고, 사업 이름을 누르면 그 기사가 열립니다. 우주 펀드와 출자사업 모두 엑셀 다운로드로 전체 자료를 시트별로 받습니다. 기업에는 우주·방산, 상장, 딜이 있습니다. 우주·방산은 섹터 리서치로 고른 위성, 발사체, 방산 RF, 방산 전자, 드론, 항공 부품 회사 목록이고, 사업이 겹쳐 이해상충을 먼저 볼 회사는 이해상충 확인으로 표시됩니다. 상장은 상장 준비와 신규상장 가운데 우주 전업, 항공우주 겸업 회사만 봅니다. 전업은 파란 표시, 겸업은 회색 표시이고 원래 상장 준비와 신규상장 화면에도 같은 표시가 붙습니다. 딜은 투자 라운드, 상장 준비, 펀드 만기, 오너기업, 매물장터에서 우주·방산 표시가 붙은 회사만 원래 화면별로 봅니다. 원래 화면에서는 필터 맨 위 테마에서 우주·방산만 골라 볼 수 있습니다.', pc: '.nav [data-r="spacetech"]', m: '.mh-it[href="#spacetech"]' },
  { t: '파이프라인', d: '어느 화면에서든 ‘파이프라인에 올리기’로 챙길 딜을 모아 단계와 다음 연락일을 관리합니다. 목록 위 분류 칩으로 바이아웃, Pre-IPO, Growth Cap, 상장 딜을 나눠 보고, 분류는 딜 화면 진행 묶음에서 고릅니다. 회사를 누르면 그 딜 화면이 브라우저 새 탭으로 열리고, 진행, 컨택 플랜, 팩트시트, 검토 노트, 딜 노트, IR 등 자료를 한 화면에서 보고 세 분이 함께 고칩니다. 새로 올린 딜은 PC가 공개정보 조사, 검토 노트와 미팅 질문지, 1차 RFI, 기업분석보고서까지 첫 검토를 자동으로 하고, 결과는 딜 화면 자료 묶음에 진행 상태, 기사·자료 링크와 함께 보입니다. 딜 자료는 공용 폴더 ‘06. 진행중인 딜’에 주간회의 순서대로 번호가 붙은 딜 폴더로 모입니다. 딜 노트는 업무일지·회의록의 ‘딜 노트’ 버튼으로도 씁니다. 옆 팩트시트 탭에는 요청한 회사와 엑스포 목록 회사의 팩트시트가 최신 요청순으로 한 목록에 모여 있고, 요청자와 매출, OPM, 매출 성장, 투자 단계로 거를 수 있습니다. 팩트시트 글 끝의 출처를 누르면 원문 기사나 자료가 열리고, 사업 칸에서 사업영역별 매출 구성을, 제품 칸에서 제품 사진을 봅니다. 딜소싱 화면에서 회사를 펼쳐 ☆관심을 누르면 관심 기업 탭에 나만 보는 목록으로 모입니다.', pc: '.nav [data-r="pipeline"]', m: '.mh-it[href="#deals/pipeline"]' },
  { t: '가치평가', d: 'PER 시장, 업종 실적, 재무분석, 평가 결과 네 탭이고 평가 결과 안에 요약, 상대가치평가, 절대가치평가, 상장 밸류가 있습니다. 처음에는 회사를 고르지 않은 상태라 PER 시장에서 전 상장사 PER 분포, 코스피와 코스닥 PER 추이, 업종별 PER 비교(처음엔 세부 업종, 줄을 누르면 업종 안 분포와 업종 PER 추이)를 봅니다. 업종 실적에서는 테마, 대분류, 중분류, 소분류마다 매출, 영업이익, EBITDA, 순이익의 중앙값과 영업이익률, EBITDA 마진, 순이익률을 맨 위 전체 상장사와 견주고, 머리글을 눌러 정렬하고 업종 줄을 눌러 그 업종 회사들을 펼쳐 봅니다. 금액은 평균이나 합계로도 바꿔 볼 수 있고, 업종이 없는 신규상장 회사는 맨 아래 업종 미지정 줄에 모입니다. 「적자 제외」를 켜면 영업적자 회사를 뺀 값을 보고, 「차트」로 바꾸면 업종별 이익률 막대와 막대를 누른 업종의 회사별 매출과 이익률 점 분포를 봅니다. 회사를 검색하거나 평가한 회사 단추를 누르면 모든 탭이 그 회사를 함께 보고, PER 시장에는 그 회사 위치가 표시됩니다. 비상장 회사는 이름 옆에 「비상장」이 붙고, 현재가 대신 최근 투자 라운드(예: 시리즈 C) 주당 가격과 그 가격 대비 상승여력을 봅니다. 비상장 회사의 상대가치평가는 비슷한 업종 상장사 배수와 유사거래(M&A) 배수를 상장 직전 해 이익에 곱한 뒤 지금 시점으로 할인한 값입니다. 평가 결과 › 요약에서는 결합 목표주가, 풋볼필드, 상대가치평가와 절대가치평가 핵심 값을 한 화면에 봅니다. 재무분석에서는 성장성, 수익성, 효율성, 안정성 지표를 비교기업 평균과 견주고 5년 추세를 봅니다. 상대가치평가에서는 비교기업을 넣고 빼거나 범위, 기준 기간, 배수 조정을 바꿔 적정 주가를 다시 계산하고 같은 계산이 담긴 엑셀을 받습니다. 상대가치평가 안의 「주가 추이」에서는 타깃마다 Peer를 골라 상장 후 90일 수익률(공모가 대비)과 최근 주가를 겹쳐 보고, 고른 Peer와 유사성 메모는 세 분이 같은 목록으로 봅니다. 절대가치평가에서는 사업부별 매출부터 비용, 재투자, 할인율까지 15단계로 가정을 바꿔 DCF 적정 주가를 다시 계산하고, 연도별 재무제표와 민감도, 시나리오, 리버스 DCF 보고서를 봅니다. 상장 밸류에서는 증권신고서 주관사 방식(비교회사 배수 산술평균, 희석 포함 주식수, 평가액 대비 할인율)으로 추정한 평가 시가총액을 맨 위에 크게, 주당 평가가액을 그 아래에 보고, 공모 시가총액 밴드와 주당 밴드를 함께 봅니다. 추정 이익을 쓰는 회사는 회사 계획과 보수 두 줄을 같이 봅니다. 할인율, 비교회사 체크, 현가 할인율, haircut을 바꾸면 바로 다시 계산되며, 당사 추정 값이라 공모가가 아닙니다. 상세를 누르면 같은 숫자를 증권신고서 공모가격 산정 부분처럼 비교회사 선정 과정, 주당 평가가액 산출, 희망 공모가 밴드, 보수 시나리오 순서의 문서로 보고 인쇄하거나 PDF로 저장합니다. 「상세」를 누르면 증권신고서 형식으로 평가 과정을 봅니다. 「유사기업 상장 후 주가」에서는 주가 추이에 같은 이름으로 저장한 Peer와 비교회사 가운데 최근 3년 안에 상장한 회사(모자라면 같은 트랙, 같은 업종 최근 상장사)의 공모가 대비 수익률을 상장 후 24개월까지 선으로 겹쳐 보고, 시초가와 1, 3, 6, 12, 24개월, 지금 수익률과 중앙값을 표로 봅니다. 범례를 누르면 그 선만 진하게 보입니다. 할인율 단계의 선택지별 WACC 표에서는 베타, 무위험이자율, 주식위험프리미엄 선택에 따라 WACC가 얼마나 달라지는지 봅니다. 매출, 원가, 판관비 단계 표의 오른쪽 두 열은 과거와 추정 CAGR이고, 접힌 과거 연도는 표 왼쪽 위 「이전 연도 펴기」로 봅니다. 가정마다 평균에 넣을 해를 켜고 끌 수 있고, 상대가치 결합 단계에서는 사업부별 합산 가치를 봅니다.', pc: '.nav [data-r="valuation"]', m: '.mh-it[href="#valuation"]' },
  { t: '주간회의와 공용 폴더', d: '팀 파일함입니다. 파일을 끌어다 놓으면 올라가고, PPT·엑셀은 누르면 바로 열립니다. ‘링크 복사’로 폴더 주소를 보내면 받는 분은 그 폴더가 바로 열립니다.', pc: '.nav [data-r="weekly"], .nav [data-r="files"]', m: '.mh-it[href="#weekly"], .mh-it[href="#files"]' },
  { t: 'GP 등록', d: '법인 설립, 금감원 면담, 컴플 및 법률을 위쪽 탭으로 오갑니다. 법인 설립은 탭 아래에서 날짜별과 서류별 보기를 고르고, 금감원 면담은 준비서류를 체크합니다. 날짜별에서는 오늘 할 일이 파란 테두리로 보이고, 다 끝난 지난 날짜는 접혀 있습니다. 두 보기의 체크는 같습니다. ‘서류 3/12’가 붙은 항목은 눌러서 펼치면 준비할 서류를 하나씩 체크합니다. ‘완료 숨기기’를 켜면 준비가 끝난 항목과 다 끝난 날짜 묶음이 숨겨집니다. 항목 날짜를 누르면 날짜와 때를 고칠 수 있습니다. 사람별 칸을 누르면 미준비, 준비됨, 해당 없음 순으로 바뀌고, 회사 일은 담당을 정해 체크합니다. 진행 상황을 ‘메모’에 남기면 세 분이 같이 봅니다.', pc: '.nav [data-r="gp"]', m: '.mh-it[href="#gp"]' },
  { t: 'GP 등록 › 컴플 및 법률', d: '안쪽 탭은 오늘 점검, GP 등록 전 외부 표기, 내부통제, 펀드 관리, 리스크 판정선, 설립 후 결의·서류, 기한표, 월간 리포트입니다. 오늘 점검은 평일 아침 8시에 기한, 인감증명서 같은 서류의 제출 기한, 금융위와 금감원 보도자료와 제재 공시, 국회 계류 법안, 법령 개정을 자동으로 보고 이상 있는 것만 모읍니다. 없으면 이상 없음으로 보입니다. 외부 표기 탭에서는 등록 전 표기 기준과 보낸 기록을 보고, 비고의 메일 열기로 보낸 메일을 엽니다. 내부통제에서 상태가 미정인 줄은 붉게 보입니다. 설립 후 결의·서류에서는 회의마다 올릴 안건과 만들 서류, 진행 상태를 시점별로 봅니다. 월간 리포트는 매월 첫 영업일에 생기고, 열어서 확인 세 줄을 직접 체크합니다.', pc: '.nav [data-r="gp"]', m: '.mh-it[href="#gp"]' },
  { t: '전자서명', d: '하이웍스 전자결재처럼 왼쪽 메뉴의 작성하기로 날인 요청을 씁니다. 결재선은 기안, 승인 유선열 대표님, 최종 승인 배청준 대표님이 기본으로 들어가고 유선열 대표님 칸은 빼거나 바꿀 수 있습니다. PDF를 별첨에 끌어다 놓고 사용인감 자리를 정하면 내 도장에 등록한 사용인감이 그 자리에 얹히고, 결재 요청 때 이 사용인감이 문서에 붙습니다. 외부 전자계약처럼 이미 서명한 문서를 대표님 승인만 받을 때는 결재 방식을 승인만으로 고르면 날인 자리 없이 결재 요청이 나가고, 최종 승인 때 날인본 대신 감사 기록 한 장만 남으며 날인 대장에는 승인만으로 적힙니다. 문서함에 딜 폴더 같은 팀 파일함 폴더를 고르면 최종 승인 때 날인본이 그 폴더에도 한 부 저장되고, 문서 보기의 문서함 경로를 누르면 그 폴더가 열립니다. 바로 올리지 않을 문서는 임시저장하면 결재선 알림 없이 문서함의 임시저장에 나만 보이게 남습니다. 의사록처럼 여러 분이 서명해야 하면 결재 방식을 공동 서명으로 고릅니다. 진행 중인 문서는 대기(지금 내 차례), 예정(아직 차례 전), 진행(올렸거나 처리했고 진행 중)으로, 끝난 문서는 문서함의 완료, 반려, 전체에서 봅니다. 문서를 열면 본문에 사용인감이 찍힌 모습의 PDF가 보이고, 승인 전에는 보기만 되고 날인본 파일은 없습니다. 내 차례면 위쪽 결재 단추로 승인이나 반려를 고르고 의견을 남기며, 승인 직전에는 로그인을 한 번 더 거칩니다. 결재 알림 메일은 누가 처리하든 기안자 메일 계정으로 나가고, 기안자는 문서 보기의 알림 다시 보내기로 지금 차례인 분께 한 번 더 알릴 수 있습니다. 최종 승인 때 끝에 감사 기록 쪽이 붙은 보관용 날인본과 감사 기록이 없는 송부용이 함께 만들어지고 기안자에게 메일과 폰 알림이 가며, 상대방에게는 송부용 받기로 받은 파일을 보냅니다. 송부용이 없는 예전 문서는 송부용 만들기로 만듭니다. 맨 아래 의견 탭에는 결재선에 있는 분이면 차례와 상관없이 언제든 의견을 남길 수 있고, 남기면 결재선의 다른 분께 메일과 폰 알림이 갑니다. 이력 탭에서는 처리 기록을 보고, 기안복사로 같은 내용을 다시 씁니다. 사용인감 이미지만 내 도장에 올리고 법인인감 이미지는 올리지 않습니다. 날인 대장에는 전자 날인과 실물 날인이 한 번호로 쌓이고, 파일로 확인에서 받은 PDF가 날인본과 같은지 봅니다.', pc: '.nav [data-r="seal"]', m: '.mh-it[href="#seal"]', when: () => typeof slAllowed === 'function' && slAllowed() },
  { t: '회의실', d: '나라스페이스 11층 1109호 회의실 예약을 일정 화면처럼 월 달력으로 봅니다. 오른쪽 위 예약 단추나 날짜 칸을 눌러 제목과 시간을 넣으면 빈 시간인지 바로 확인하고 예약 초대가 가며, 제목 앞에는 예약한 사람 이름이 붙습니다. 우리 예약은 파란색이고 회의실이 받아들이면 수락으로 바뀝니다. 내 예약은 눌러서 취소합니다.', pc: '.nav [data-r="room"]', m: '.mh-it[href="#room"]', when: () => typeof roomAllowed === 'function' && roomAllowed() },
  { t: '자금', d: '자금계획과 계좌 잔고, 수입·지출을 봅니다. 자금계획 탭 맨 위에서 항목별 현금 유입과 유출, 기말 현금, 자본금 대비 증감을 월별이나 분기별로 보고, 그 아래 운용 배분에서 통장, 상품별 금액과 만기, 세후 이자를 보고, 그 아래에서 항목을 고칩니다. 항목마다 결제 수단(카드, 계좌이체)을 정해 두면 매월 나가는 지출을 결제 수단별 월 합계와 월세, 인건비를 뺀 합계로 봅니다. 비용 절감 표에는 고정비와 세금에서 아낄 방법을 모아 두고 상태를 바꿔 가며 챙깁니다. 계좌 탭에 통장과 CMA를 등록하고, 수입·지출 탭에 은행 거래내역이나 법인카드 이용내역 엑셀을 올리면 거래가 쌓여 분류별 월 합계가 나옵니다. 같은 거래를 다시 올려도 한 번만 들어가고, 같은 거래처는 지난번 분류를 제안합니다. 급여 거래는 받는 분과 건별 금액 없이 달별 합계 한 줄로만 저장됩니다. 자금계획 탭에 매달 나가는 고정비와 수입을 넣으면 기말 현금, 런웨이, 계획 대비 실적, 순운전자본을 봅니다. 세금계산서 탭에는 내 메일함과 tax@ 메일함으로 온 전자세금계산서가 쌓이고, 공급자와 금액, 지급 상태를 봅니다. 홈택스와 스마트빌, 바로빌, 팝빌 같은 발행 업체 메일에서 금액을 읽고, 수정세금계산서는 당초 건에 더하며, 발행 취소 안내가 오면 그 건을 취소로 바꿉니다. 같은 금액의 출금 거래가 있으면 짝으로 맞춰 지급 완료로 바꾸고, 계획 항목에 연결하면 그 달 계획 값이 세금계산서 금액으로 바뀝니다. 연결하지 않은 미지급 세금계산서는 자금계획의 미지급금에 들어갑니다. 이체 요청 탭에는 매월 25일 지출일에 나라스페이스 재무팀이 이체할 건이 모입니다. 미지급 세금계산서와 계좌이체로 나가는 고정비가 자동으로 들어오고, 항목을 더하거나 빼고 금액과 계좌를 고칠 수 있습니다. 메일 초안을 누르면 목록과 세금계산서를 담은 메일이 내 임시보관함에 저장되고, 매월 18일(휴일이면 전 영업일) 아침에는 자동으로 저장된 뒤 알림 메일이 옵니다. 보낸 것이 확인되면 요청함으로, 이체 완료로 바꾸면 세금계산서도 지급 완료로 바뀝니다.', pc: '.nav [data-r="cash"]', m: '.mh-it[href="#cash"]', when: () => typeof csAllowed === 'function' && csAllowed() },
  { t: '개발', d: '프로그램과 홈페이지 미리보기입니다. 묶음 제목을 누르면 펼쳐집니다.', pc: '.nav [data-r="homepage"], .nav [data-grp="dev"]', when: () => G.isOwner },
  { t: '요청사항', d: '불편한 점이나 있었으면 하는 기능을 화면마다 남겨 주세요. 반영하면 그 아래에 답을 달아 드립니다. 새 요청과 의견은 메일과 폰 알림으로 전해집니다. 오류가 떴으면 이름 메뉴의 오류 기록을 캡처해 같이 남겨 주세요.', pc: '#req:not([hidden])', m: '#me', mt: '요청사항, 오류 기록 (이름 메뉴 안)' },
  { t: '앱으로 설치', install: true },
];
// 앱 설치: Chrome·Edge는 설치 창을 바로 띄울 수 있다(beforeinstallprompt), 아이폰은 Safari 공유 → 홈 화면에 추가
let gdInstall = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); gdInstall = e; });
addEventListener('appinstalled', () => { gdInstall = null; });
const gdStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const gdIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function gdInstallText() {
  if (gdIOS()) return 'Safari 아래쪽 공유 버튼을 누른 뒤 ‘홈 화면에 추가’를 고르면 휴대폰에서 앱처럼 바로 열립니다.';
  if (isMobile()) return '브라우저 오른쪽 위 메뉴(⋮)에서 ‘홈 화면에 추가’ 또는 ‘앱 설치’를 누르면 휴대폰에서 앱처럼 바로 열립니다.';
  return '설치하면 바탕화면·작업 표시줄에서 앱처럼 바로 열립니다. 주소창 오른쪽의 ‘앱 설치’ 아이콘을 눌러도 됩니다.';
}
const gd = { i: -1, steps: [], el: null, off: null, untrap: null };

function gdTargets(step) {
  const sel = isMobile() ? step.m : step.pc;
  return sel ? [...document.querySelectorAll(sel)].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden') : [];
}

async function gdOpen(force) {
  if (!S || document.querySelector('.gd')) return;
  if (!force) {
    try { const v = localStorage.getItem(GD_KEY()); if (v) { if (v !== '2') gdSeen(); return; } } catch { return; } // '1' = 예전에 이 기기에서만 남긴 기록: OneDrive에도 옮긴다
    try { if ((await STORE.readJSON('guide_seen')).items?.seen) { try { localStorage.setItem(GD_KEY(), '1'); } catch { /* 없어도 됨 */ } return; } } catch { return; } // 못 읽으면 띄우지 않는다
    if (!S || document.querySelector('.gd')) return;
  }
  if (isMobile() && route() !== 'home') location.hash = '#home'; // 폰은 첫 화면 메뉴 모음에서 짚는다
  gd.steps = GD_STEPS.filter((s) => !(s.install && gdStandalone()) && (!s.when || s.when())); gd.i = -1; // 이미 앱으로 쓰고 있으면 설치 안내는 뺀다
  gd.el = document.createElement('div');
  gd.el.className = 'gd'; gd.el.setAttribute('role', 'dialog'); gd.el.setAttribute('aria-modal', 'true'); gd.el.setAttribute('aria-label', '사용 안내');
  gd.el.innerHTML = '<div class="gd-hole" hidden></div><div class="gd-card"></div>';
  document.body.appendChild(gd.el);
  gd.untrap = dlgTrap(gd.el, { focus: false }); // Tab은 안내 카드 안에서만, 닫으면 원래 자리로
  gd.el.addEventListener('click', gdClick);
  document.addEventListener('keydown', gdKey);
  addEventListener('resize', gdPlace);
  gd.off = pushLayer(() => gdClose(true), () => gdClose(true));
  setTimeout(gdDraw, isMobile() ? 400 : 0);
}

// 본 기록 남기기: OneDrive 파일은 없을 때만 만든다(이미 있으면 409로 끝, 그래도 본 것으로 친다). 실패하면 이 기기에만 '1'로 두고 다음에 다시
function gdSeen() {
  try { localStorage.setItem(GD_KEY(), '1'); } catch { /* 없어도 됨 */ }
  STORE.writeJSON('guide_seen', { seen: new Date().toISOString() }).then(() => true, (e) => e.status === 409 || e.status === 412)
    .then((ok) => { if (ok) try { localStorage.setItem(GD_KEY(), '2'); } catch { /* 없어도 됨 */ } });
}
function gdClose(viaBack) {
  if (!gd.el) return;
  gd.el.remove(); gd.el = null; gd.untrap?.(); gd.untrap = null;
  document.removeEventListener('keydown', gdKey); removeEventListener('resize', gdPlace);
  try { if (localStorage.getItem(GD_KEY()) !== '2') gdSeen(); } catch { /* 다음에 또 떠도 된다 */ }
  if (viaBack !== true) gd.off?.();
  gd.off = null;
}

function gdDraw() {
  if (!gd.el) return;
  const card = gd.el.querySelector('.gd-card'), n = gd.steps.length;
  if (gd.i < 0) { // 첫 인사
    gd.el.querySelector('.gd-hole').hidden = true;
    card.className = 'gd-card center';
    card.innerHTML = `<div class="gd-mark">UNIVERSE WORKS</div><h2>${esc(myName())} 님, 반갑습니다</h2><p>주요 메뉴를 1분 안에 안내해 드립니다.</p>
      <div class="gd-act"><button type="button" class="btn grey" data-gd="skip">나중에</button><button type="button" class="btn primary" data-gd="next">둘러보기</button></div>`;
    dlgLabel(gd.el);
    card.querySelector('[data-gd="next"]').focus();
    return;
  }
  const s = gd.steps[gd.i], last = gd.i === n - 1;
  card.className = 'gd-card';
  card.innerHTML = `<div class="gd-step">${gd.i + 1} / ${n}</div><h3>${esc(isMobile() && s.mt ? s.mt : s.t)}</h3><p>${esc(s.install ? gdInstallText() : s.d)}</p>
    ${s.install && gdInstall ? `<button type="button" class="btn gd-inst" data-gd="install">${ico('ext', 'sm')}지금 앱으로 설치</button>` : ''}
    <div class="gd-act"><button type="button" class="gd-skip" data-gd="skip">건너뛰기</button><span class="gd-sp"></span>
      ${gd.i > 0 ? '<button type="button" class="btn" data-gd="prev">이전</button>' : ''}<button type="button" class="btn primary" data-gd="next">${last ? '시작하기' : '다음'}</button></div>`;
  if (s.install) { gd.el.querySelector('.gd-hole').hidden = true; card.classList.add('center'); card.style.left = card.style.top = ''; }
  else gdPlace();
  dlgLabel(gd.el);
  card.querySelector('[data-gd="next"]').focus();
}

// 짚을 메뉴 둘레를 밝히고, 설명 카드는 그 옆(자리 없으면 아래·위)에 둔다
function gdPlace() {
  if (!gd.el || gd.i < 0 || gd.steps[gd.i]?.install) return;
  const hole = gd.el.querySelector('.gd-hole'), card = gd.el.querySelector('.gd-card');
  const els = gdTargets(gd.steps[gd.i]);
  if (!els.length) { hole.hidden = true; card.classList.add('center'); card.style.left = card.style.top = ''; return; }
  els[0].scrollIntoView({ block: 'nearest' });
  const rs = els.map((e) => e.getBoundingClientRect()), pad = 6;
  const x = Math.min(...rs.map((r) => r.left)) - pad, y = Math.min(...rs.map((r) => r.top)) - pad;
  const w = Math.max(...rs.map((r) => r.right)) - x + pad, h = Math.max(...rs.map((r) => r.bottom)) - y + pad;
  Object.assign(hole.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` }); hole.hidden = false;
  card.classList.remove('center');
  const cw = card.offsetWidth, ch = card.offsetHeight, W = innerWidth, H = innerHeight, gap = 14;
  let left, top;
  if (x + w + gap + cw <= W - 12) { left = x + w + gap; top = y; } // 오른쪽
  else if (x - gap - cw >= 12) { left = x - gap - cw; top = y; } // 왼쪽
  else { left = Math.min(Math.max(12, x), W - cw - 12); top = y + h + gap + ch <= H - 12 ? y + h + gap : y - gap - ch; } // 아래·위
  card.style.left = `${Math.round(left)}px`;
  card.style.top = `${Math.round(Math.min(Math.max(12, top), H - ch - 12))}px`;
}

function gdGo(d) {
  gd.i += d;
  while (gd.i >= 0 && gd.i < gd.steps.length && !gd.steps[gd.i].install && !gdTargets(gd.steps[gd.i]).length && !(isMobile() && gd.steps[gd.i].m)) gd.i += d || 1; // 이 화면에 없는 메뉴는 건너뜀
  if (gd.i >= gd.steps.length) return gdClose();
  if (gd.i < -1) gd.i = -1;
  gdDraw();
}
function gdClick(e) {
  const b = e.target.closest('[data-gd]'); if (!b) return;
  ({ next: () => gdGo(1), prev: () => gdGo(-1), skip: () => gdClose(),
    install: async () => { const p = gdInstall; if (!p) return; gdInstall = null; p.prompt(); const r = await p.userChoice.catch(() => null); if (r?.outcome === 'accepted') toast('앱으로 설치했습니다'); gdDraw(); } })[b.dataset.gd]();
}
function gdKey(e) {
  if (e.key === 'Escape') gdClose();
  else if (e.key === 'ArrowRight') gdGo(1);
  else if (e.key === 'ArrowLeft' && gd.i > -1) gdGo(-1);
}
