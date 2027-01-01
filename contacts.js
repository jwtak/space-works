/* 연락처(#contacts, 2027-01-01 사용자 "연락처 (리멤버 연동) -> 각 증권사 IPO, LP 연락처 모으기 / VC 등 분류", "대표님 두 분도 보이실 수 있게")
   자료: data/contacts.json(명함 전부, 탁지원 OneDrive에만), data/contacts_team.json(대표님 두 분께 읽기 공유, 공유 대상인 사람만, 메모 없음),
   data/contacts_org.json(기관 대표번호). 대표님 화면은 뒤 두 파일만 읽고 보기만 한다.
   리멤버는 공식 API를 찾지 못해 내보낸 파일(엑셀, CSV, VCF)을 올리는 방식. 파일 읽기(ctReadFile)와 합치기(ctMerge)는 나눠 두어 다른 출처도 같은 행 모양이면 합쳐진다.
   이 저장소는 공개라 실제 이름, 번호, 이메일을 코드나 시험 자료에 넣지 않는다. */
const CT_CATS = [['ipo', '증권사 IPO'], ['sec', '증권사 기타'], ['lp', 'LP'], ['vc', 'VC'], ['pe', 'PE'], ['am', '자산운용'], ['corp', '기업'], ['pro', '회계와 법무'], ['gov', '기관'], ['fin', '그 밖의 금융'], ['etc', '기타']];
const CT_NAME = Object.fromEntries(CT_CATS);
const CT_SHARE0 = { ipo: true, sec: true, lp: true, vc: true, pe: true, am: false, corp: false, pro: false, gov: false, fin: false, etc: false };
// 세부 유형(회사), 업종(기업), 담당 업무(증권사, LP, 그 밖의 금융 사람)
const CT_SUB = {
  lp: ['은행', '보험', '캐피탈', '연기금과 공제회', '정책기관', '상호금융 중앙회', '지주와 기타'], vc: ['벤처캐피탈', '신기술금융사', '액셀러레이터', '기업 계열 VC'], pe: ['PEF 운용사', '해외 PE'], am: ['자산운용사', '투자자문사', '부동산 운용사'],
  fin: ['저축은행', '지역 조합과 금고', '할부와 대부', '카드', '보험 대리점', '핀테크', '기타'], pro: ['회계', '법률', '세무', '감정평가', '특허와 노무', '경영 컨설팅과 M&A 자문'], gov: ['공공기관', '대학과 연구소', '협회와 교육기관', '창업지원기관', '정부'], etc: ['언론', '기타', '확인 불가'],
};
const CT_BIZ = ['AI와 소프트웨어', '플랫폼과 커머스', '바이오와 의료', '화장품', '식품과 외식', '패션과 생활소비재', '반도체와 전자', '로봇과 기계', '모빌리티', '소재와 에너지', '우주와 방산', '건설과 부동산', '콘텐츠와 교육', '유통과 물류', '광고와 기업 서비스', '기타'];
const CT_ROLE_SEC = { ipo: 'IPO', ib: 'IB', inv: '투자', wm: '지점', rs: '리서치', other: '그 밖의 부서', unk: '부서 모름' }, CT_ROLE_LP = { inv: '투자 부서', other: '그 밖의 부서', unk: '부서 모름' };
const ctG = (cat) => (cat === 'ipo' ? 'sec' : cat); // 회사로 보면 증권사 하나
const ctRoles = (cat) => (ctG(cat) === 'sec' ? CT_ROLE_SEC : cat === 'lp' || cat === 'fin' ? CT_ROLE_LP : null);
// 첫 줄 큰 분류와 둘째 줄 세부 단추 [키, 이름, 맞는지]. 위에서부터 처음 맞는 칸에 든다. 기업은 단추 대신 업종 고르기
const CT_GROUPS = [['all', '전체', null], ['sec', '증권사', ['ipo', 'sec']], ['lp', 'LP', ['lp']], ['fund', 'VC와 PE', ['vc', 'pe', 'am']], ['corp', '기업', ['corp']], ['etc', '기관과 기타', ['pro', 'gov', 'fin', 'etc']]];
const CT_CHIP = {
  sec: [['ipo', 'IPO', (p) => p.cat === 'ipo'], ['ib', 'IB', (p) => p.role === 'ib'], ['inv', '투자', (p) => p.role === 'inv'], ['rest', '지점과 기타', () => true]],
  lp: [...['은행', '보험', '캐피탈', '연기금과 공제회', '정책기관'].map((t) => [t, t, (p) => p.sub === t]), ['rest', '그 밖', () => true]],
  fund: [['am', '자산운용', (p) => p.cat === 'am'], ['pe', 'PEF 운용사', (p) => p.cat === 'pe'], ...['신기술금융사', '액셀러레이터', '기업 계열 VC'].map((t) => [t, t, (p) => p.sub === t]), ['vc', '벤처캐피탈', () => true]],
  etc: [['acc', '회계', (p) => p.cat === 'pro' && p.sub === '회계'], ['law', '법률', (p) => p.cat === 'pro' && p.sub === '법률'], ['pro', '그 밖의 전문가', (p) => p.cat === 'pro'], ['edu', '대학과 협회', (p) => p.cat === 'gov' && /^(대학|협회)/.test(p.sub || '')], ['gov', '공공기관과 정부', (p) => p.cat === 'gov'], ['fin', '그 밖의 금융', (p) => p.cat === 'fin'], ['rest', '기타', () => true]],
};
const CT_CHIP_ORD = { fund: ['vc', '신기술금융사', '액셀러레이터', '기업 계열 VC', 'pe', 'am'], etc: ['acc', 'law', 'pro', 'gov', 'edu', 'fin', 'rest'] }; // 보이는 순서가 위와 다른 묶음
const ctChip = (g, p) => CT_CHIP[g]?.find((c) => c[2](p))[0];
// 표의 유형 칸: 증권사는 담당 업무, 기업은 업종, 나머지는 세부 유형
const ctType = (p) => (p.cat === 'ipo' ? '증권사 IPO' : p.cat === 'sec' ? `증권사${['ib', 'inv', 'wm', 'rs'].includes(p.role) ? ` ${CT_ROLE_SEC[p.role]}` : ''}` : p.cat === 'corp' ? p.biz || '기업' : (p.sub && !['기타', '확인 불가'].includes(p.sub) ? p.sub : CT_NAME[p.cat]));
const CT_F = ['name', 'company', 'dept', 'title', 'mobile', 'email', 'tel', 'fax', 'addr'];
const CT_LABEL = { name: '이름', company: '회사', dept: '부서', title: '직함', mobile: '휴대폰', email: '이메일', tel: '근무처 전화', fax: '팩스', addr: '주소' };
const CT_SRC = ['remember', 'google', 'manual'];

/* ---------- 값 다듬기 ---------- */
const ctStr = (v) => String(v ?? '').replace(/\u00a0/g, ' ').trim();
const ctDig = (v) => ctStr(v).replace(/\D/g, '');
// 전화번호: 엑셀이 숫자로 바꿔 빠진 맨 앞 0과 +82를 되살리고 하이픈을 맞춘다. 번호가 둘이거나 내선이 붙은 칸은 그대로 둔다
function ctPhone(v) {
  const raw = ctStr(v); if (!raw) return '';
  if (/[^\d\s().+\-]/.test(raw)) return raw;
  let d = ctDig(raw);
  if (/^\+/.test(raw) && !d.startsWith('82')) return raw; // 해외 번호
  if (/^82/.test(d) && /^820?(1[016789]|2|[3-6]\d|70|50\d)\d{7,8}$/.test(d)) d = d.replace(/^820?/, '0');
  if (/^1[016789]\d{7,8}$/.test(d) || /^2\d{7,8}$/.test(d) || /^(3[1-3]|4[1-4]|5[1-5]|6[1-4]|70|80)\d{7,8}$/.test(d) || /^50\d\d{7,8}$/.test(d)) d = `0${d}`;
  const m = /^(02|050\d|0\d\d)(\d{3,4})(\d{4})$/.exec(d);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  return /^1[5-9]\d{6}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4)}` : raw;
}
// 명함 받은 날: 엑셀 날짜 번호, 2025.3.1, 20250301, 2025년 3월 1일, 날짜 객체 → YYYY-MM-DD
function ctDate(v) {
  const two = (n) => String(n).padStart(2, '0');
  if (v instanceof Date) return Number.isNaN(+v) ? '' : `${v.getFullYear()}-${two(v.getMonth() + 1)}-${two(v.getDate())}`;
  const s = ctStr(v); if (!s) return '';
  if (/^\d{5}(\.\d+)?$/.test(s)) return new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(s)) * 864e5).toISOString().slice(0, 10);
  const m = /^(\d{4})(\d{2})(\d{2})(?:T|$)/.exec(s) || /(\d{4})\D{1,3}(\d{1,2})\D{1,3}(\d{1,2})/.exec(s);
  return m && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31 ? `${m[1]}-${two(m[2])}-${two(m[3])}` : '';
}
// 회사 이름 견주기용: (주), 주식회사, 빈칸, 기호를 뺀 소문자
const ctCo = (s) => ctStr(s).normalize('NFKC').replace(/\(주\)|\(유\)|\(사\)|\(재\)|주식회사|유한회사|유한책임회사|co\.?,?\s*ltd\.?|\binc\b\.?/gi, '').replace(/[^0-9a-z가-힣]/gi, '').toLowerCase();
const ctNm = (s) => ctStr(s).replace(/\s+/g, '').toLowerCase();

/* ---------- 자동 분류 ---------- */
const CT_PE_CO = /프라이빗에쿼티|사모투자|에쿼티|privateequity|equity|mbk|한앤컴퍼니|한앤코|hahn&?co|vig파트너스|vigpartners|스틱인베스트먼트|jkl|글랜우드|스카이레이크|어펄마|kkr|칼라일|carlyle|블랙스톤|blackstone|베인캐피탈|baincapital|tpg|cvc캐피탈|cvccapital|어피니티|affinity|유니슨캐피탈|큐캐피탈|케이스톤|웰투시|노앤파트너스|루하프|도미누스|오케스트라|센트로이드|키스톤|크레센도|프랙시스|아크앤파트너스|h&q|유니버스인베스트먼트|스페이스인베스트먼트/;
const CT_IPO_DEPT = /ipo|ecm|기업금융|(^|[^비])상장|기업공개|공모|주식발행|대표주관|equitycapitalmarket/i;
// 자산운용, 투자자문, 투자일임사인지(사용자 2027-01-01 "자산운용사는 LP 아님"). 은행, 보험, 공제회 이름이 앞에 붙은 운용사를 거른다. '공제회 자산운용본부'처럼 부서가 붙은 이름과 성장금융, 한국벤처투자는 아님
const ctAm = (c) => /자산운용(?!(사업|전략|기획|지원)?(본부|부문|부$|\d*부$|팀|실|그룹))|투자운용(?!(사업|전략|기획|지원)?(본부|부문|부$|\d*부$|팀|실|그룹))|투신운용|투자신탁|투자자문|투자일임|assetmanagement/.test(c) && !/성장금융|한국벤처투자/.test(c);
const CT_CENTRAL = /(신협|신용협동조합|농협|농업협동조합|수협|수산업협동조합|새마을금고|산림조합|저축은행|중소기업)중앙회/;
// 회사, 부서, 직함으로 분류 하나를 고른다(회사 분류표에 없을 때의 글자 규칙). 위에서부터 먼저 맞는 것
function ctCat(p, org) {
  const c = ctCo(p.company).replace(/&/g, ''), cRaw = ctStr(p.company).toLowerCase().replace(/\s+/g, ''), job = `${ctStr(p.dept)} ${ctStr(p.title)}`, am = ctAm(c);
  if (!c) return 'etc';
  const sec = org?.group === 'ipo' || (/증권|securities/.test(c) && !/증권(금융|신문|방송|거래소|연구|선물위|예탁|박물관|경제)/.test(c)) || /(신한|하나)금융투자$|미래에셋대우|골드만삭스|goldmansachs|모건스탠리|morganstanley|jp모간|jpmorgan|크레디트스위스|creditsuisse/.test(c);
  if (sec) return CT_IPO_DEPT.test(job.replace(/\s+/g, ' ')) || CT_IPO_DEPT.test(cRaw.replace(/^.*?증권/, '')) ? 'ipo' : 'sec';
  if (/회계법인|법무법인|법률사무소|세무|감정평가|감정원|특허법인|특허법률|노무법인|관세법인|법무사|변호사|회계사|김앤장|kimchang|pwc|kpmg|deloitte|딜로이트|어니스트앤영|lawfirm|accounting|llp$/.test(c) || /^ey(한영)?$/.test(c)) return 'pro';
  if (/신문|일보|뉴스|방송|미디어데일리|매거진|매일경제|한국경제$|머니투데이|이데일리|서울경제|아시아경제|파이낸셜|더벨|thebell|기자/.test(c) || /기자$/.test(ctStr(p.title))) return 'etc';
  if (/한국은행|금융위원회|금융감독원|거래소|예탁결제원|협회(?!장)|연합회|연수원|교육원|보험개발원|금융결제원|(보험|금융|은행)연구원/.test(c)) return 'gov'; // 이름에 은행이나 보험이 있어도 출자하는 곳이 아님
  if (!am && (org?.group === 'lp' || /한국벤처투자|모태펀드|성장금융|성장펀드/.test(c))) return 'lp';
  if (CT_PE_CO.test(c) || CT_PE_CO.test(cRaw) || /(^|[^a-z])pe$/.test(cRaw) || (!/은행|보험|생명|화재|캐피탈|공제회/.test(c) && /(^|[^a-z])pe([^a-z]|$)|사모투자|프라이빗|바이아웃/i.test(job) && /투자|인베스트|파트너스|자산운용|캐피탈|invest|partners|capital/.test(c))) return 'pe';
  if (/벤처투자|벤처스|벤처캐피|벤처파트너|ventures?|인베스트|invest|창업투자|창투|기술투자|투자파트너스|액셀러레이|엑셀러레이|accelerator|인큐베이|신기술금융/.test(c)) return 'vc';
  if (!am) {
    if (CT_CENTRAL.test(c)) return 'lp';
    if (/저축은행|보험대리|보험중개|보험서비스/.test(c)) return 'fin';
    if (/국민연금|연금공단|사학연금|공무원연금|공제회|공제조합|은행|생명(?!과학|공학|연구|윤리|자원|의료|나눔)|화재|손해보험|손보$|보험|증권금융|우정사업본부|한국투자공사|교직원|신용보증기금|기술보증기금|bank$|insurance/.test(c)) return 'lp';
    if (/신협|신용협동조합|농협|축협|수협|농업협동조합|축산업협동조합|새마을금고|캐피탈|카드$|할부금융|팩토링|(오토|산업|금융)리스$|대부(업|중개|금융)?$|금융지주|금융그룹|핀테크/.test(c)) return 'fin'; // 캐피탈은 이름만으로 LP로 보지 않는다(회사 분류표가 정함)
  }
  if (/파트너스|partners|capital/.test(c) && /심사역|투자|파트너|invest|partner|운용/i.test(job)) return 'vc';
  if (/(기획재정|산업통상자원|산업통상|중소벤처기업|과학기술정보통신|국토교통|국방|보건복지|환경|외교|통일|행정안전|고용노동|해양수산|농림축산식품|문화체육관광|교육|법무)부|위원회|진흥원|공단|공사$|협회|연구원|연구소$|시청|도청|구청|군청|[가-힣]{2,}청$|테크노파크|혁신센터|대학교|대학원|재단|국회|대사관|법원|코트라|kotra|학회|university|항공우주청/.test(c)) return 'gov';
  if (am) return 'am';
  return 'corp';
}

// 분류표에 없는 회사의 세부 유형(글자 규칙). 기업의 업종은 이름으로 알 수 없어 비운다
const CT_ORGK = { 연기금: '연기금과 공제회', 공제회: '연기금과 공제회', 은행: '은행', 보험: '보험', 캐피탈: '캐피탈', 정책기관: '정책기관' };
function ctSub(cat, company, org) {
  const c = ctCo(company), pick = (a, z) => (a.find(([re]) => re.test(c)) || [0, z])[1];
  if (cat === 'lp') return (org?.group === 'lp' && CT_ORGK[org.kind]) || pick([[CT_CENTRAL, '상호금융 중앙회'], [/벤처투자|모태|성장금융|성장펀드|보증기금|무역보험|투자공사|증권금융/, '정책기관'], [/연금|공제|교직원|우정사업/, '연기금과 공제회'], [/은행|bank/, '은행'], [/생명|화재|손보|보험|insurance/, '보험'], [/캐피탈/, '캐피탈']], '지주와 기타');
  if (cat === 'vc') return pick([[/신기술|기술금융/, '신기술금융사'], [/액셀러|엑셀러|accelerator|인큐베이/, '액셀러레이터']], '벤처캐피탈');
  if (cat === 'pe') return 'PEF 운용사';
  if (cat === 'am') return pick([[/자문|일임/, '투자자문사'], [/부동산|리츠/, '부동산 운용사']], '자산운용사');
  if (cat === 'fin') return pick([[/저축은행/, '저축은행'], [/보험/, '보험 대리점'], [/금융지주|금융그룹/, '기타'], [/신협|협동조합|농협|축협|수협|새마을금고/, '지역 조합과 금고'], [/카드/, '카드'], [/핀테크/, '핀테크'], [/캐피탈|할부|팩토링|리스|대부/, '할부와 대부']], '기타');
  if (cat === 'pro') return pick([[/회계|pwc|kpmg|딜로이트|deloitte|어니스트|^ey|accounting/, '회계'], [/세무/, '세무'], [/감정/, '감정평가'], [/특허|노무|관세/, '특허와 노무'], [/법무|법률|변호사|김앤장|kimchang|lawfirm|llp/, '법률']], '경영 컨설팅과 M&A 자문');
  if (cat === 'gov') return pick([[/대학|연구원|연구소|학회|university/, '대학과 연구소'], [/협회|연합회|연수원|교육원/, '협회와 교육기관'], [/테크노파크|혁신센터|진흥원|창업/, '창업지원기관'], [/부$|위원회|청$|국회|법원|대사관/, '정부']], '공공기관');
  return cat === 'etc' ? (/신문|일보|뉴스|방송|매거진|경제$|머니투데이|이데일리|파이낸셜|더벨|thebell/.test(c) ? '언론' : '기타') : '';
}
// 부서와 직함으로 담당 업무 하나. 부서가 비어 알 수 없으면 unk
const CT_IB = /(^|[^a-z])c?ib([^a-z]|$)|기업금융|투자금융|인수금융|구조화|프로젝트금융|부동산금융|커버리지|m&a|dcm|채권발행|신디케/i, CT_INV = /(^|[^a-z])(pi|pe|vc)([^a-z]|$)|자기자본|고유자산|신기술|벤처|직접투자|대체투자|투자조합|심사역/i;
function ctRole(cat, p) {
  const job = ctJob(p), g = ctG(cat);
  if (g === 'sec') return cat === 'ipo' ? 'ipo' : CT_INV.test(job) ? 'inv' : CT_IB.test(job) ? 'ib' : /리서치|애널리스트|투자전략/.test(job) ? 'rs' : /지점|(^|[^a-z])(pb|wm)([^a-z]|$)|리테일|자산관리|영업점|센터/i.test(job) ? 'wm' : p.dept ? 'other' : 'unk';
  if (g !== 'lp' && g !== 'fin') return '';
  return CT_INV.test(job) || CT_IB.test(job) || /출자|투자(?!자|상품|권유|정보|전략|지원|컨설팅)|(자금|자산|기금|증권)운용|펀드/.test(job) ? 'inv' : p.dept ? 'other' : 'unk';
}
/* 사람 하나의 분류 {cat, sub, biz, role}. 순서: 회사 분류표의 같은 직무(co[k].jobs) > 회사 분류표(co[k]) > 글자 규칙. 사용자가 정한 것은 ctSet이 지킨다.
   co = {ctCo(회사): {cat, sub, biz, what, conf, roles: {직무 글자: role}, jobs: {직무 글자: {cat, sub}}, by}}. 회사 명단은 개인 파일에만 두고 이 코드에는 넣지 않는다 */
const ctSq = (x) => ctStr(x).replace(/\s+/g, ''), ctAt = (m, job) => { const k = ctSq(job); const e = Object.entries(m || {}).find(([j]) => ctSq(j) === k); return e && e[1]; };
function ctClass(p, co, org) {
  const e = co?.[ctCo(p.company)], ok = e && CT_NAME[e.cat], job = ctJob(p), j = ok && ctAt(e.jobs, job);
  if (j && CT_NAME[j.cat]) return { cat: j.cat, sub: j.sub || ctSub(j.cat, '', null), biz: j.cat === 'corp' ? j.biz || e.biz || '' : '', role: ctRoles(j.cat) ? (ctG(j.cat) === 'sec' ? ctRole(j.cat, p) : 'inv') : '' };
  let cat = ok ? e.cat : ctCat(p, org), sub = ok ? e.sub || '' : ctSub(cat, p.company, org), biz = ok && cat === 'corp' ? e.biz || '' : '';
  if (cat === 'am' && /(^|[^a-z])pe([^a-z]|$)|사모투자|프라이빗에쿼티/i.test(job)) return { cat: 'pe', sub: 'PEF 운용사', biz: '', role: '' }; // 운용사의 PE 부서
  if (cat === 'corp' && /대체투자|자금운용|출자/.test(p.dept || '')) return { cat: 'lp', sub: '지주와 기타', biz: '', role: 'inv' }; // 일반 기업의 출자 부서
  let role = ok && ctRoles(cat) ? ctAt(e.roles, job) || (p.dept && Object.entries(e.roles || {}).find(([x]) => ctSq(x).startsWith(ctSq(p.dept)))?.[1]) : '';
  if (ctG(cat) === 'sec') {
    if (!role && ok) role = CT_IPO_DEPT.test(job) ? 'ipo' : '';
    if (ok) cat = role === 'ipo' ? 'ipo' : 'sec';
  } else if (role) role = role === 'ipo' || role === 'ib' ? 'inv' : role === 'wm' || role === 'rs' ? 'other' : role;
  if (!ctRoles(cat)?.[role]) role = ctRole(cat, p);
  return { cat, sub: ctG(cat) === 'sec' ? '' : sub, biz, role };
}
// 사람에게 분류를 적는다. 사용자가 정한 분류(catBy), 세부 유형과 업종(subBy), 담당 업무(roleBy)는 그대로 둔다
function ctSet(p, co, orgs) {
  const o = ctOrgFind(p.company, orgs), c = ctClass(p, co, o); p.orgKey = o?.key || '';
  const put = (k, v) => { if (v) p[k] = v; else delete p[k]; };
  if (p.catBy !== 'user') { p.cat = c.cat; if (p.subBy !== 'user') { put('sub', c.sub); put('biz', c.biz); } if (p.roleBy !== 'user') put('role', c.role); return p; }
  const same = ctG(c.cat) === ctG(p.cat), e = co?.[ctCo(p.company)], eSame = e && ctG(e.cat) === ctG(p.cat);
  if (p.subBy !== 'user') { put('sub', same ? c.sub : eSame ? e.sub : ctSub(p.cat, p.company, o)); put('biz', p.cat === 'corp' ? (same ? c.biz : eSame ? e.biz : '') : ''); }
  if (p.cat === 'ipo') p.role = 'ipo'; else if (p.roleBy !== 'user') put('role', !ctRoles(p.cat) ? '' : p.cat === 'sec' ? (c.role === 'ipo' ? 'other' : same ? c.role : ctRole('sec', p)) : same ? c.role : ctRole(p.cat, p));
  return p;
}
const ctReclass = (d, orgs) => { d.people.forEach((p) => ctSet(p, d.co, orgs)); return d; };
// 상세 창에서 손으로 고친 것 하나: cat, sub, biz, role 가운데 준 것만
function ctPin(d, id, v, orgs, at) {
  const p = d.people.find((x) => x.id === id); if (!p) return;
  if (v.cat) { p.cat = v.cat; p.catBy = 'user'; delete p.subBy; delete p.roleBy; }
  if (v.sub != null || v.biz != null) { p.catBy = 'user'; p.subBy = 'user'; if (v.sub != null) p.sub = v.sub; if (v.biz != null) p.biz = v.biz; }
  if (v.role) { if (ctG(p.cat) === 'sec') { p.cat = v.role === 'ipo' ? 'ipo' : 'sec'; p.catBy = 'user'; } p.role = v.role; p.roleBy = 'user'; }
  p.updatedAt = at; ctSet(p, d.co, orgs);
}
// 이 사람의 분류를 회사 전체에 적용한다. co에 by: user로 적어 자동 갱신이 덮지 않는다. 증권사 안에서 사람마다 정한 IPO와 기타, 담당 업무는 그대로
function ctPinCo(d, id, orgs, at) {
  const p = d.people.find((x) => x.id === id), k = p && ctCo(p.company); if (!k) return;
  const cat = ctG(p.cat); d.co[k] = { ...(d.co[k] || {}), cat, sub: p.sub || '', biz: p.biz || '', by: 'user' }; delete d.co[k].jobs;
  d.people.forEach((x) => { if (ctCo(x.company) !== k) return; if (!(cat === 'sec' && ctG(x.cat) === 'sec')) { x.catBy = 'auto'; delete x.subBy; } x.updatedAt = at; ctSet(x, d.co, orgs); });
}

/* ---------- 기관 맞추기 ---------- */
// 회사 이름으로 기관을 찾는다: 이름이 같으면 그 기관, 아니면 이름으로 시작하는 기관 가운데 가장 긴 것. 계열 운용사는 모회사 기관에 붙이지 않는다
function ctOrgFind(company, orgs) {
  const c = ctCo(company); if (!c || !orgs?.length) return null;
  const am = ctAm(c); let best = null, len = 0;
  for (const o of orgs) for (const n of o._n || (o._n = [o.name, ...(Array.isArray(o.alias) ? o.alias : [])].map(ctCo).filter(Boolean))) {
    if (n === c) return o;
    if (n.length >= 4 && n.length > len && c.startsWith(n) && (!am || ctAm(n))) { best = o; len = n.length; }
  }
  return best;
}

/* ---------- 합치기(파일 형식과 상관없음) ---------- */
// 이름이 둘 다 한글인데 다르면 대표 메일이나 물려받은 번호일 수 있어, 메일과 휴대폰이 둘 다 같을 때만 같은 사람
function ctSame(p, r) {
  const eq = (a, b) => !!a && a === b;
  const em = eq(ctStr(p.email).toLowerCase(), ctStr(r.email).toLowerCase()), mo = eq(ctDig(p.mobile), ctDig(r.mobile));
  const names = [p.name, p.edited?.name].filter(Boolean).map(ctNm), rn = ctNm(r.name);
  const bare = (x) => !x.email && !x.mobile && !ctCo(x.company); // 이름만 있는 명함끼리
  if (names.includes(rn)) return em || mo || (bare(p) && bare(r)) || [p.company, p.edited?.company, ...(p.prev || []).map((x) => x.company)].some((c) => eq(ctCo(c), ctCo(r.company)));
  const ko = (s) => /[가-힣]/.test(s);
  return ko(rn) && names.some(ko) ? em && mo : em || mo;
}
// 지운 사람(사용자 2027-01-01 "계속 빠져 있게"): contacts.json의 gone에 같은 사람인지 맞춰 볼 값만 남긴다. 모양은 ctSame이 보는 사람과 같다. 공유 파일에는 넣지 않는다
function ctGone(p, at) {
  const g = { id: p.id, name: p.name, at }; for (const f of ['company', 'email', 'mobile']) if (p[f]) g[f] = p[f];
  const pv = (p.prev || []).filter((x) => x.company).map((x) => ({ company: x.company })), ed = {}; for (const f of ['name', 'company']) if (p.edited?.[f]) ed[f] = p.edited[f];
  if (pv.length) g.prev = pv; if (Object.keys(ed).length) g.edited = ed;
  return g;
}
const ctDel = (d, p, at) => { d.people = d.people.filter((x) => x.id !== p.id); d.gone = [...d.gone.filter((g) => g.id !== p.id), ctGone(p, at)]; };
const ctUndel = (d, p) => { d.gone = d.gone.filter((g) => g.id !== p.id); if (!d.people.some((x) => x.id === p.id)) d.people.push(structuredClone(p)); };
const ctFree = (d, x) => { d.gone = d.gone.filter((g) => !ctSame(g, x)); }; // 직접 추가한 사람은 제외를 푼다
/* d(contacts.json 모양)에 rows([{이름 등 CT_F, cardAt, memo}])를 합친다. d를 바로 고치고 {added, updated, same, skip, news, changes, gone}을 돌려준다.
   지운 사람(d.gone)과 같은 사람이면 넣지 않고 gone에 [{ids, r}]로 알린다. back(되살릴 gone id)에 든 사람은 제외를 풀고 넣는다.
   빈 값은 기존 값을 지우지 않는다. 웍스에서 고친 칸(edited), 사용자가 정한 분류(catBy user), 메모, 공유 표시는 지킨다.
   회사가 바뀌면 옛 회사와 그 부서, 직함, 전화, 주소를 prev로 옮긴다 */
function ctMerge(d, rows, { src = 'remember', orgs = [], now = new Date().toISOString(), id = uid, back = null } = {}) {
  const key = (p) => JSON.stringify([...CT_F.map((f) => p[f] || ''), p.cardAt || '', p.cat, (p.prev || []).map((x) => ctCo(x.company))]);
  const mk = () => ({ e: new Map(), m: new Map(), n: new Map() }), ix = mk(), gx = mk();
  const put = (m, k, p) => { if (!k) return; const a = m.get(k); if (!a) m.set(k, [p]); else if (!a.includes(p)) a.push(p); };
  const add = (p, x = ix) => { put(x.e, ctStr(p.email).toLowerCase(), p); put(x.m, ctDig(p.mobile), p); [p.name, p.edited?.name].forEach((n) => put(x.n, ctNm(n), p)); };
  const near = (x, r) => [r.email && x.e.get(r.email.toLowerCase()), r.mobile && x.m.get(ctDig(r.mobile)), x.n.get(ctNm(r.name))];
  d.people.forEach((p) => add(p));
  if (back?.size) d.gone = d.gone.filter((g) => !back.has(g.id));
  (d.gone || []).forEach((g) => add(g, gx)); const gone = [];
  const before = new Map(), fresh = new Set(), seen = new Set(); let skip = 0;
  const list = rows.map((r) => { const x = { cardAt: ctDate(r.cardAt), memo: ctStr(r.memo) }; CT_F.forEach((f) => { x[f] = ['mobile', 'tel', 'fax'].includes(f) ? ctPhone(r[f]) : ctStr(r[f]); }); return x; })
    .sort((a, b) => a.cardAt.localeCompare(b.cardAt)); // 같은 사람의 명함이 둘이면 나중 것이 남게
  for (const r of list) {
    if (!r.name) { skip++; continue; }
    if (!r.mobile && /^01/.test(ctDig(r.tel))) { r.mobile = r.tel; r.tel = ''; }
    let p = near(ix, r).map((a) => (a || []).find((x) => ctSame(x, r))).find(Boolean);
    if (!p) {
      const ids = new Set(near(gx, r).flatMap((a) => (a || []).filter((g) => ctSame(g, r)).map((g) => g.id)));
      if (ids.size) { const o = gone.find((x) => [...ids].some((i) => x.ids.has(i))); if (o) { ids.forEach((i) => o.ids.add(i)); o.r = r; } else gone.push({ ids, r }); continue; }
      p = { id: id(), src: CT_SRC.includes(src) ? src : 'remember', cat: 'etc', catBy: 'auto', memo: r.memo, cardAt: r.cardAt };
      CT_F.forEach((f) => { p[f] = r[f]; });
      d.people.push(p); fresh.add(p);
    } else {
      if (!fresh.has(p) && !before.has(p)) before.set(p, [key(p), p.company]);
      // 웍스에서 고친 칸: 가져온 값이 고치기 전 그대로면 고친 값을 쓰고, 새 값이 왔으면 새 값으로
      for (const f of Object.keys(p.edited || {})) if (r[f]) { if (r[f] === p.edited[f]) r[f] = p[f]; }
      const old = !!(r.cardAt && p.cardAt && r.cardAt < p.cardAt), moved = !!r.company && !!p.company && ctCo(r.company) !== ctCo(p.company);
      const known = (p.prev || []).some((x) => ctCo(x.company) === ctCo(r.company));
      if (moved && (old || (known && !(r.cardAt > (p.cardAt || ''))))) { // 옛 명함: 전 회사로만 남긴다
        if (!known) (p.prev ||= []).push({ company: r.company, dept: r.dept, title: r.title, tel: r.tel, fax: r.fax, addr: r.addr, until: r.cardAt });
      } else {
        if (moved) {
          (p.prev ||= []).unshift({ company: p.company, dept: p.dept || '', title: p.title || '', tel: p.tel || '', fax: p.fax || '', addr: p.addr || '', until: p.cardAt || '' });
          for (const f of ['dept', 'title', 'tel', 'fax', 'addr']) { p[f] = ''; if (p.edited) delete p.edited[f]; }
          if (p.edited) delete p.edited.company;
          delete p.subBy; delete p.roleBy;
          p.prev = p.prev.filter((x) => ctCo(x.company) !== ctCo(r.company));
        }
        for (const f of CT_F) if (r[f] && (!old || !p[f]) && r[f] !== p[f]) { p[f] = r[f]; if (p.edited) delete p.edited[f]; }
        if (r.cardAt > (p.cardAt || '')) p.cardAt = r.cardAt;
      }
      if (p.edited && !Object.keys(p.edited).length) delete p.edited;
      if (p.prev && !p.prev.length) delete p.prev;
      if (!p.memo && r.memo) p.memo = r.memo;
    }
    ctSet(p, d.co, orgs);
    add(p); seen.add(p);
  }
  const ups = [...before].filter(([p, [k]]) => key(p) !== k);
  fresh.forEach((p) => { p.updatedAt = now; }); ups.forEach(([p]) => { p.updatedAt = now; });
  return { added: fresh.size, updated: ups.length, same: seen.size - fresh.size - ups.length, skip, gone, news: [...fresh], changes: ups.map(([p, [, co]]) => ({ p, from: ctCo(co) !== ctCo(p.company) ? co : '' })) };
}

/* ---------- 파일 읽기: 엑셀, CSV, VCF → 행 ---------- */
const CT_COLS = {
  name: ['이름', '성명', '표시이름', '전체이름', 'name', 'fullname', 'displayname'], last: ['성', 'lastname'], first: ['firstname'],
  mobile: ['휴대폰', '휴대폰번호', '휴대전화', '휴대전화번호', '핸드폰', 'mobilephone', 'mobile', 'cellphone'],
  company: ['회사', '회사명', '소속', 'company', 'organizationname', 'organization1name', 'organization'],
  dept: ['부서', '부서명', 'department', 'organizationdepartment', 'organization1department'],
  title: ['직함', '직책', '직위', '직급', 'jobtitle', 'organizationtitle', 'organization1title'],
  email: ['전자메일주소', '전자메일', '이메일', '이메일주소', '메일', 'emailaddress', 'email', 'email1value'],
  tel: ['근무처전화', '근무지전화', '회사전화', '유선전화', '전화', '전화번호', 'businessphone', 'phone', 'phone1value'],
  fax: ['근무처팩스', '근무지팩스', '회사팩스', '팩스', 'businessfax', 'fax'],
  addr: ['근무지주소번지', '근무지번지', '근무처주소', '회사주소', '주소', 'businessaddress', 'businessstreet', 'address', 'address1formatted'],
  cardAt: ['명함등록일', '명함받은날', '받은날', '등록일', 'createdat'], memo: ['메모', '비고', 'notes', 'note'],
};
// 표(2차원 배열) → 행. 머리줄은 처음 10줄 안에서 이름 칸과 아는 칸이 가장 많은 줄
function ctTable(aoa) {
  const norm = (s) => ctStr(s).toLowerCase().replace(/[^0-9a-z가-힣]/g, '');
  let head = -1, at = {}, top = 1;
  aoa.slice(0, 10).forEach((row, i) => {
    const cells = (row || []).map(norm), m = {};
    for (const [f, names] of Object.entries(CT_COLS)) for (const n of names) { const j = cells.indexOf(n); if (j >= 0) { m[f] = j; break; } }
    const n = Object.keys(m).length;
    if ((m.name != null || m.first != null) && n > top) { head = i; at = m; top = n; }
  });
  if (head < 0) return null;
  return aoa.slice(head + 1).filter((r) => r && r.some((c) => ctStr(c))).map((r) => {
    const x = {}; for (const f of Object.keys(at)) x[f] = r[at[f]] ?? '';
    if (at.last != null) { const l = ctStr(x.last), f = ctStr(at.first != null ? x.first : x.name); x.name = /[가-힣]/.test(l + f) ? l + f : [f, l].filter(Boolean).join(' '); } // 아웃룩 CSV는 성과 이름이 따로
    else if (at.name == null) x.name = x.first;
    x.email = ctStr(x.email).split(/[;,\s]+/)[0];
    return x;
  });
}
function ctCsv(text) {
  const out = []; let row = [], cell = '', q = false;
  const t = text.replace(/^\ufeff/, ''), sep = ((l) => (l.split('\t').length > l.split(',').length ? '\t' : l.split(';').length > l.split(',').length ? ';' : ','))(t.split(/\r?\n/, 1)[0]);
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"' && !cell) q = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cell); out.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); out.push(row); }
  return out;
}
// 글자 형식: UTF-8이 아니면 한국어 윈도(EUC-KR)로 읽는다
function ctText(bytes) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('euc-kr').decode(bytes); }
}
function ctVcf(text) {
  const qp = (s, cs) => { const b = []; for (let i = 0; i < s.length; i++) { const m = s[i] === '=' && /^[0-9a-f]{2}$/i.test(s.slice(i + 1, i + 3)); if (m) { b.push(parseInt(s.slice(i + 1, i + 3), 16)); i += 2; } else b.push(...new TextEncoder().encode(s[i])); } const u = new Uint8Array(b); if (!cs) return ctText(u); try { return new TextDecoder(cs).decode(u); } catch { return ctText(u); } };
  // 줄 잇기: 다음 줄이 빈칸으로 시작하면 앞줄에 붙이고, QUOTED-PRINTABLE은 줄 끝 '='로 이어진다
  const lines = [];
  for (const l of text.replace(/^\ufeff/, '').split(/\r\n|\n|\r/)) {
    const n = lines.length - 1;
    if (n >= 0 && /quoted-printable/i.test(lines[n].split(':')[0]) && lines[n].endsWith('=')) lines[n] = lines[n].slice(0, -1) + l.replace(/^[ \t]/, '');
    else if (n >= 0 && /^[ \t]/.test(l)) lines[n] += l.slice(1);
    else lines.push(l);
  }
  const un = (s) => s.replace(/\\n/gi, '\n').replace(/\\([,;:\\])/g, '$1').trim(), parts = (s) => s.split(/(?<!\\);/).map(un);
  const out = []; let x = null;
  for (const l of lines) {
    const k = l.indexOf(':'); if (k < 0) continue;
    const [nameRaw, ...par] = l.slice(0, k).split(';'), prop = nameRaw.split('.').pop().toUpperCase(), ps = par.join(';').toUpperCase();
    let v = l.slice(k + 1);
    if (prop === 'BEGIN') { if (/vcard/i.test(v)) x = { name: '' }; continue; }
    if (!x) continue;
    if (prop === 'END') { if (!x.name && x._n) x.name = x._n; delete x._n; out.push(x); x = null; continue; }
    if (/QUOTED-PRINTABLE/.test(ps)) v = qp(v, (/CHARSET=([\w-]+)/.exec(ps) || [])[1]);
    if (prop === 'FN') x.name = un(v);
    else if (prop === 'N') { const [l1, f1, m1] = parts(v); x._n = /[가-힣]/.test(v) ? [l1, m1, f1].filter(Boolean).join('') : [f1, m1, l1].filter(Boolean).join(' '); }
    else if (prop === 'ORG') { const [c, ...dp] = parts(v); x.company ||= c; x.dept ||= dp.filter(Boolean).join(' '); }
    else if (prop === 'TITLE') x.title ||= un(v);
    else if (prop === 'ROLE') x.title ||= un(v);
    else if (prop === 'EMAIL') x.email ||= un(v).replace(/^mailto:/i, '');
    else if (prop === 'TEL') { const t = un(v).replace(/^tel:/i, ''); if (/FAX/.test(ps)) x.fax ||= t; else if (/CELL|MOBILE|IPHONE/.test(ps) || /^(\+?82[\s-]?0?|0)?1[016789]/.test(t.replace(/[\s()]/g, '')) && ctDig(t).length >= 9) x.mobile ||= t; else x.tel ||= t; }
    else if (prop === 'ADR') x.addr ||= parts(v).filter(Boolean).join(' ');
    else if (prop === 'NOTE') x.memo ||= un(v);
  }
  return out;
}
async function ctReadFile(file) {
  const ext = fileExt(file.name), bytes = new Uint8Array(await file.arrayBuffer());
  let rows = null;
  if (ext === 'vcf' || ext === 'vcard') rows = ctVcf(ctText(bytes));
  else if (ext === 'csv' || ext === 'txt') rows = ctTable(ctCsv(ctText(bytes)));
  else if (['xlsx', 'xls', 'xlsm'].includes(ext)) {
    await csLoadXlsx();
    const wb = XLSX.read(bytes, { type: 'array' });
    for (const n of wb.SheetNames) { const t = ctTable(XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' })); if (t && t.length > (rows?.length || 0)) rows = t; }
  } else throw new Error('엑셀, CSV, VCF 파일만 넣을 수 있습니다');
  if (!rows?.length) throw new Error('파일에서 이름 칸을 찾지 못했습니다');
  return rows;
}

/* ---------- 공유: 대표님 두 분이 보는 사람 ---------- */
const ctShown = (p, share) => (typeof p.sh === 'boolean' ? p.sh : !!({ ...CT_SHARE0, ...share })[p.cat]);
const ctTeamOf = (d) => d.people.filter((p) => ctShown(p, d.share)).map((p) => { const x = { id: p.id }; CT_F.forEach((f) => { x[f] = p[f] || ''; }); x.cardAt = p.cardAt || ''; x.cat = p.cat; for (const f of ['sub', 'biz', 'role']) if (p[f]) x[f] = p[f]; return x; });
const ctShownN = (d) => d.people.reduce((n, p) => n + (ctShown(p, d.share) ? 1 : 0), 0);

// 읽은 파일을 화면이 쓰는 모양으로
function ctNorm(j) {
  const d = j && typeof j === 'object' && !Array.isArray(j) ? j : {};
  const sh = d.share || {}; d.v = 1; d.imports = Array.isArray(d.imports) ? d.imports : [];
  d.share = { ...CT_SHARE0, ...(sh.etc === true ? { am: true, fin: true } : {}), ...sh }; // 자산운용과 그 밖의 금융은 기타에서 갈라져 나와, 기타를 켜 두었으면 이어받는다
  d.co = d.co && typeof d.co === 'object' && !Array.isArray(d.co) ? d.co : {};
  d.people = (Array.isArray(d.people) ? d.people : []).filter((p) => p && p.id && p.name);
  d.people.forEach((p) => { if (!CT_NAME[p.cat]) p.cat = 'etc'; });
  d.gone = (Array.isArray(d.gone) ? d.gone : []).filter((g) => g && g.id && g.name);
  return d;
}

/* ---------- 읽기와 저장 ---------- */
const CT = { d: null, ver: null, org: [], team: { ver: null, text: '' }, at: 0, err: '', load: null, q: [], run: null, sel: new Set(), pick: false };
const CT_FILE = 'data/contacts.json', CT_TEAM = 'data/contacts_team.json', CT_ORG = 'data/contacts_org.json';
const ctAllowed = () => G.isOwner || (typeof slAllowed === 'function' && slAllowed()); // 세 분 계정만. 대표님 두 분은 보기만
const ctJson = (t) => (t ? JSON.parse(t) : null);
function ctLoad() {
  return CT.load ||= (async () => {
    try {
      const mine = G.isOwner, [a, t, o] = await Promise.all([
        mine ? STORE.readText(CT_FILE) : null,
        STORE.readText(CT_TEAM).catch((e) => { if (mine) return { text: '', version: null }; throw e; }),
        STORE.readText(CT_ORG).catch(() => null), // 기관 목록은 없어도 된다
      ]);
      try { const j = ctJson(o?.text); CT.org = (Array.isArray(j?.orgs) ? j.orgs : []).filter((x) => x && x.key && x.name); } catch { CT.org = []; }
      if (CT.q.length || CT.run) return; // 읽는 사이 고친 것이 있으면 그쪽이 먼저
      const src = mine ? a : t;
      CT.d = src.text ? ctNorm(ctJson(src.text)) : mine ? null : ctNorm({});
      CT.ver = mine ? a.version : null; CT.team = { ver: t.version, text: t.text }; CT.err = ''; CT.at = Date.now();
      if (mine && CT.d) ctReclass(CT.d, CT.org); else CT.d?.people.forEach((p) => { p.orgKey = ctOrgFind(p.company, CT.org)?.key || ''; }); // 두 분 파일에는 분류가 이미 적혀 있다
      if (mine && CT.d && CT.team.ver) ctTeamSave(); // 지난번에 공유 목록 저장만 실패했으면 맞춘다(같으면 아무것도 안 함)
    } catch (e) { CT.err = e instanceof SyntaxError ? '연락처 파일을 읽을 수 없습니다' : e.message; }
  })().finally(() => { CT.load = null; });
}
// 고치기 하나를 화면 자료에 바로 반영하고 줄 세워 저장한다. fn은 다시 불려도 같은 결과여야 한다(다른 기기와 겹치면 새로 읽은 자료에 다시 적용)
function ctCommit(fn) {
  CT.d ||= ctNorm({}); fn(CT.d); CT.q.push(fn);
  return CT.run ||= ctFlush().finally(() => { CT.run = null; });
}
async function ctFlush() {
  while (CT.q.length) {
    const ops = CT.q.slice();
    CT.d.updated = new Date().toISOString();
    try {
      for (let i = 0; ; i++) {
        try { CT.ver = await STORE.writeText(CT_FILE, JSON.stringify(CT.d), CT.ver, 'application/json; charset=utf-8'); break; }
        catch (e) {
          if (e.status !== 409 || i >= 2) throw e;
          const r = await STORE.readText(CT_FILE), d = ctReclass(ctNorm(ctJson(r.text)), CT.org); // 다른 기기에서 먼저 고쳤으면 그 위에 다시 얹는다
          CT.q.forEach((f) => f(d)); CT.d = d; CT.ver = r.version;
        }
      }
    } catch (e) { toast(e.status === 409 ? '저장하지 못했습니다. 다시 해 주세요' : e.message, { error: true, action: '다시 저장', onAction: () => { CT.run ||= ctFlush().finally(() => { CT.run = null; }); } }); return false; }
    CT.q.splice(0, ops.length); CT.at = Date.now();
  }
  return ctTeamSave();
}
// 두 분이 보는 파일은 늘 본인 파일에서 새로 만든다. 바뀐 게 없으면 쓰지 않는다
async function ctTeamSave() {
  const people = ctTeamOf(CT.d); let was = null;
  try { was = JSON.stringify(ctJson(CT.team.text)?.people || []); } catch { /* 깨졌으면 새로 쓴다 */ }
  if (was === JSON.stringify(people)) return true;
  const text = JSON.stringify({ v: 1, updated: new Date().toISOString(), people });
  try {
    for (let i = 0; ; i++) {
      try { CT.team = { ver: await STORE.writeText(CT_TEAM, text, CT.team.ver, 'application/json; charset=utf-8'), text }; return true; }
      catch (e) { if (e.status !== 409 || i) throw e; CT.team.ver = (await STORE.meta(CT_TEAM))?.eTag || null; }
    }
  } catch { toast('두 분께 보이는 목록을 저장하지 못했습니다', { error: true, action: '다시 저장', onAction: () => ctTeamSave() }); return false; }
}
window.addEventListener('beforeunload', (e) => { if (CT.q.length || CT.memo) { ctMemoFlush(); e.preventDefault(); e.returnValue = ''; } });

/* ---------- 화면 ---------- */
const CT_TEL = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6.5 4h3l1.5 4-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4 1.5v3A1.5 1.5 0 0 1 18.500 19 14 14 0 0 1 5 5.500 1.500 1.500 0 0 1 6.500 4z"/></svg>';
const ctTel = (t) => (!t ? '' : isMobile() ? `<a class="ct-a" href="tel:${esc(t.replace(/[^\d+]/g, ''))}">${esc(t)}</a>` : esc(t));
const ctMailA = (p) => (p.email ? `<button type="button" class="ct-a" data-ct-mail="${esc(p.id)}">${esc(p.email)}</button>` : '');
const ctJob = (p) => [p.dept, p.title].filter(Boolean).join(' ');
const ctDay = (s) => (s ? s.replace(/-/g, '.') : '');
const ctById = (id) => CT.d?.people.find((p) => p.id === id);
const ctV = () => {
  const g = viewGet('ct.g', 'all'), grp = CT_GROUPS.find((x) => x[0] === g) || CT_GROUPS[0], k = grp[0];
  let sub = viewGet('ct.sub', ''); if (k === 'corp' ? sub !== '-' && !CT_BIZ.includes(sub) : !CT_CHIP[k]?.some((c) => c[0] === sub)) sub = '';
  return { g: k, cats: grp[2], sub, inv: k === 'lp' ? viewGet('ct.inv.lp', true) : k === 'sec' ? viewGet('ct.inv.sec', false) : false, q: viewGet('ct.q', ''), sort: viewGet('ct.sort', 'day'), org: ['sec', 'lp'].includes(k) && viewGet('ct.view', 'man') === 'org', know: viewGet('ct.know', '') };
};
const ctUnk = (p) => !p.role || p.role === 'unk', ctInv = (p) => ['inv', 'ib', 'ipo'].includes(p.role) || ctUnk(p); // 투자 부서만 볼 때 남는 사람. 부서를 모르는 사람도 남긴다
// {a: 보이는 사람, hid: '투자 부서만'에 가려진 수, n: 세부 단추마다 수}
function ctList(v) {
  const q = ctNm(v.q), dg = /^[\d\s-]{4,}$/.test(v.q.trim()) ? ctDig(v.q) : '', n = {}; let hid = 0;
  const a = CT.d.people.filter((p) => {
    if (v.cats && !v.cats.includes(p.cat)) return false;
    const k = v.g === 'corp' ? p.biz || '-' : ctChip(v.g, p), see = !v.inv || ctInv(p); if (k && see) n[k] = (n[k] || 0) + 1;
    if (v.sub && k !== v.sub) return false;
    if (q && !ctNm([p.name, p.company, p.dept, p.title, p.email, ctType(p)].join('|')).includes(q) && !(dg && (ctDig(p.mobile) + '|' + ctDig(p.tel)).includes(dg))) return false;
    if (!see) hid++; return see;
  });
  const ko = (x, y) => String(x || '').localeCompare(String(y || ''), 'ko');
  const by = v.sort === 'name' ? (x, y) => ko(x.name, y.name) : v.sort === 'co' ? (x, y) => ko(ctCo(x.company) || '힣', ctCo(y.company) || '힣') || ko(x.name, y.name) : (x, y) => (y.cardAt || '').localeCompare(x.cardAt || '') || ko(x.name, y.name);
  return { a: a.sort(v.inv ? (x, y) => ctUnk(x) - ctUnk(y) || by(x, y) : by), hid, n };
}

function renderContacts(force) {
  const mine = G.isOwner;
  PAGE.innerHTML = `<div class="page-head ct-head"><h1>연락처</h1><div class="tools">${infoBtn('contacts')}${mine ? `<button class="btn" type="button" id="ct-share" hidden>공유</button><button class="btn" type="button" id="ct-imp">${ico('upload', 'sm')}가져오기</button><button class="btn primary" type="button" id="ct-new">${ico('plus', 'sm')}사람 추가</button>` : ''}</div></div><div id="ct-body"><section class="card"><div class="empty">불러오는 중…</div></section></div>`;
  if (mine) { $('#ct-imp').onclick = () => ctImportOpen(); $('#ct-new').onclick = () => ctEdit(null); $('#ct-share').onclick = ctShareOpen; }
  if (CT.d) ctDraw();
  if (!CT.at || force || CT.err || Date.now() - CT.at > 60e3) { const ver = CT.ver, tv = CT.team.ver; ctLoad().then(() => { if (route() === 'contacts' && (!CT.d || CT.err || ver !== CT.ver || tv !== CT.team.ver || !$('#ct-list'))) ctDraw(); }); } else if (!CT.d) ctDraw();
}
function ctDraw() {
  const host = $('#ct-body'); if (!host) return;
  const mine = G.isOwner;
  if (CT.err && !CT.d) { host.innerHTML = `<section class="card"><div class="empty">${esc(CT.err)}<br><button class="btn sm" type="button" id="ct-re">다시 읽기</button></div></section>`; $('#ct-re').onclick = () => renderContacts(true); ['ct-imp', 'ct-new'].forEach((k) => { const b = $(`#${k}`); if (b) b.disabled = true; }); return; } // 못 읽은 파일 위에 새로 저장하지 않게 막는다
  ['ct-imp', 'ct-new'].forEach((k) => { const b = $(`#${k}`); if (b) b.disabled = false; });
  if (!CT.d?.people.length && !CT.org.length) {
    host.innerHTML = mine ? `<section class="card ct-first">${ctDropHTML()}</section>` : '<section class="card"><div class="empty">연락처 없음</div></section>';
    if (mine) ctDropBind(host);
    return;
  }
  CT.d ||= ctNorm({});
  const sb = $('#ct-share'); if (sb) sb.hidden = !CT.d.people.length;
  const v = ctV(), n = {}; CT.d.people.forEach((p) => { n[p.cat] = (n[p.cat] || 0) + 1; });
  const cnt = (cats) => (cats ? cats.reduce((a, c) => a + (n[c] || 0), 0) : CT.d.people.length);
  const num = (x) => x.toLocaleString('ko-KR'), sn = CT_CHIP[v.g] || v.g === 'corp' ? ctList({ ...v, q: '', sub: '' }).n : {};
  const subs = v.org ? [['', '기관 전체'], ['y', '아는 사람 있음'], ['n', '아는 사람 없음']] : v.g === 'corp' ? [['', '업종 전체'], ...[...CT_BIZ, '-'].filter((k) => sn[k] || k === v.sub).map((k) => [k, `${k === '-' ? '업종 모름' : k} ${num(sn[k] || 0)}`])] : [], sv = v.org ? v.know : v.sub;
  const ord = CT_CHIP_ORD[v.g], chips = !CT_CHIP[v.g] || (v.org && v.g === 'sec') ? [] : (ord ? ord.map((k) => CT_CHIP[v.g].find((c) => c[0] === k)) : CT_CHIP[v.g]).filter(([k]) => sn[k] || k === v.sub || (v.org && k !== 'rest')); // 숫자는 data-n으로 그려 폰의 고른 조건 칩에 섞이지 않게
  host.innerHTML = `<div class="sub-row"><div class="deal-sub" role="tablist" aria-label="분류">${CT_GROUPS.map(([k, t, c]) => `<button type="button" role="tab" data-ct-g="${k}" aria-selected="${k === v.g}" class="${k === v.g ? 'on' : ''}">${t}<span class="ct-n">${cnt(c).toLocaleString('ko-KR')}</span></button>`).join('')}</div>
      ${['sec', 'lp'].includes(v.g) ? `<div class="seg" aria-label="보기">${[['man', '사람'], ['org', '기관']].map(([k, t]) => `<button type="button" data-ct-v="${k}" class="${(k === 'org') === v.org ? 'on' : ''}">${t}</button>`).join('')}</div>` : ''}</div>
    <section class="card ipo-page ct-card"><div class="ipo-filter"><div class="ipo-search"><span class="ipo-sic">${ico('search', 'sm')}</span><input class="input" id="ct-q" type="search" placeholder="${v.org ? '기관, 이름 검색' : '이름, 회사, 부서 검색'}" aria-label="연락처 검색" value="${esc(v.q)}" autocomplete="off"></div>
      ${subs.length ? `<select class="select" id="ct-sub" aria-label="나눠 보기">${subs.map(([k, t]) => `<option value="${k}" ${k === sv ? 'selected' : ''}>${t}</option>`).join('')}</select>` : ''}
      ${v.org ? '' : `<select class="select" id="ct-sort" aria-label="정렬">${[['day', '명함 받은 날 순'], ['name', '이름순'], ['co', '회사순']].map(([k, t]) => `<option value="${k}" ${k === v.sort ? 'selected' : ''}>${t}</option>`).join('')}</select>`}</div>
      ${chips.length ? `<div class="ipo-filter ct-chips"><div class="seg" aria-label="세부 유형">${[['', '전체'], ...chips].map(([k, t]) => `<button type="button" data-ct-s="${k}" class="${k === v.sub ? 'on' : ''}"${v.org ? '' : ` data-n="${num(k ? sn[k] || 0 : Object.values(sn).reduce((x, y) => x + y, 0))}"`}>${t}</button>`).join('')}</div></div>` : ''}
      <div id="ct-list"></div></section>`;
  host.querySelectorAll('[data-ct-g]').forEach((b) => b.addEventListener('click', () => { viewSet('ct.g', b.dataset.ctG); viewSet('ct.sub', ''); viewSet('ct.know', ''); CT.sel.clear(); ctDraw(); segFit(host.querySelector('.deal-sub')); host.querySelector('.deal-sub .on')?.focus({ preventScroll: true }); }));
  host.querySelectorAll('[data-ct-v]').forEach((b) => b.addEventListener('click', () => { viewSet('ct.view', b.dataset.ctV); CT.sel.clear(); ctDraw(); }));
  host.querySelectorAll('[data-ct-s]').forEach((b) => b.addEventListener('click', () => { viewSet('ct.sub', b.dataset.ctS); CT.sel.clear(); host.querySelectorAll('[data-ct-s]').forEach((x) => x.classList.toggle('on', x === b)); ctListDraw(); }));
  let t = 0; $('#ct-q').addEventListener('input', (e) => { viewSet('ct.q', e.target.value); clearTimeout(t); t = setTimeout(ctListDraw, 120); });
  $('#ct-sub')?.addEventListener('change', (e) => { viewSet(v.org ? 'ct.know' : 'ct.sub', e.target.value); ctListDraw(); });
  $('#ct-sort')?.addEventListener('change', (e) => { viewSet('ct.sort', e.target.value); ctListDraw(); });
  ctListDraw();
}
function ctListDraw() {
  const el = $('#ct-list'); if (!el || !CT.d) return;
  const v = ctV(); if (v.org) { ctOrgDraw(el, v); return; }
  const { a, hid } = ctList(v), sig = JSON.stringify([v, isMobile()]), mob = isMobile(), mine = G.isOwner, pick = mine && (!mob || CT.pick);
  const ids = new Set(a.map((p) => p.id)); CT.sel.forEach((i) => { if (!ids.has(i)) CT.sel.delete(i); }); // 안 보이는 사람이 골라진 채 바뀌지 않게
  const ck = (p) => (pick ? `<input type="checkbox" class="check" data-ct-ck="${esc(p.id)}" aria-label="${esc(p.name)} 선택" ${CT.sel.has(p.id) ? 'checked' : ''}>` : '');
  const row = mob
    ? (p) => `<li class="ct-li click" data-ct="${esc(p.id)}">${ck(p)}<div class="ct-t"><div class="l1"><b>${esc(p.name)}</b><span>${esc(p.title || '')}</span><em>${esc(ctType(p))}</em></div><div class="l2">${esc([p.company, p.dept].filter(Boolean).join(' ') || CT_NAME[p.cat])}</div></div>${p.mobile || p.tel ? `<a class="iconbtn ct-call" href="tel:${esc((p.mobile || p.tel).replace(/[^\d+]/g, ''))}" aria-label="${esc(p.name)} 전화">${CT_TEL}</a>` : ''}</li>`
    : (p) => `<tr class="row" data-ct="${esc(p.id)}">${pick ? `<td class="ck">${ck(p)}</td>` : ''}<td><span class="name">${esc(p.name)}</span></td><td>${esc(p.company)}</td><td>${esc(ctType(p))}</td><td>${esc(ctJob(p))}</td><td class="num">${esc(p.mobile)}</td><td class="ml">${ctMailA(p)}</td><td class="num">${ctDay(p.cardAt)}</td></tr>`;
  const head = `<div class="ct-bar"><span class="ct-cnt"><b>${a.length.toLocaleString('ko-KR')}</b>명${hid ? `, 다른 부서 <b>${hid.toLocaleString('ko-KR')}</b>명 가림` : ''}</span><span class="sp"></span>${ctInvBtn(v)}${mine && mob && a.length ? `<button type="button" class="btn sm" id="ct-pick">${CT.pick ? '선택 끝내기' : '선택'}</button>` : ''}</div><div id="ct-bulk"></div>`;
  const none = `<div class="empty">${v.q || v.sub || hid ? '조건에 맞는 사람 없음' : '연락처 없음'}</div>`;
  el.innerHTML = head + (!a.length ? none : mob ? `${pick ? `<label class="ct-all"><input type="checkbox" class="check" id="ct-all">모두 선택</label>` : ''}<ul class="ct-ul">${moreList('contacts', a, row, { sig })}</ul>`
    : `<table class="tbl ct-tbl${pick ? ' pk' : ''}"><colgroup>${pick ? '<col class="c0">' : ''}<col class="c1"><col><col class="c3"><col><col class="c4"><col class="c5"><col class="c6"></colgroup><thead><tr>${pick ? '<th class="ck"><input type="checkbox" class="check" id="ct-all" aria-label="모두 선택"></th>' : ''}<th>이름</th><th>회사</th><th>${v.g === 'corp' ? '업종' : '유형'}</th><th>부서와 직함</th><th>휴대폰</th><th class="ml">이메일</th><th>명함 받은 날</th></tr></thead><tbody>${moreList('contacts', a, row, { sig, tr: pick ? 8 : 7 })}</tbody></table>`);
  $('#ct-pick')?.addEventListener('click', () => { CT.pick = !CT.pick; CT.sel.clear(); ctListDraw(); });
  $('#ct-all')?.addEventListener('change', (e) => { CT.sel = new Set(e.target.checked ? a.map((p) => p.id) : []); el.querySelectorAll('[data-ct-ck]').forEach((c) => { c.checked = e.target.checked; }); ctBulkDraw(); });
  ctInvBind(el); ctBulkDraw();
}
// '투자 부서만' 켜고 끄기(증권사, LP). 켠 상태는 묶음마다 기억
const ctInvBtn = (v) => (v.g === 'lp' || (v.g === 'sec' && !v.org) ? `<button type="button" class="btn sm ct-inv${v.inv ? ' on' : ''}" aria-pressed="${!!v.inv}">투자 부서만</button>` : '');
const ctInvBind = (el) => el.querySelector('.ct-inv')?.addEventListener('click', () => { const v = ctV(); viewSet(`ct.inv.${v.g}`, !v.inv); CT.sel.clear(); ctDraw(); $('.ct-inv')?.focus({ preventScroll: true }); });
// 분류를 바꾸기 전 값과 되돌리기
const CT_K = ['cat', 'catBy', 'sub', 'subBy', 'biz', 'role', 'roleBy'], ctKeep = (p) => Object.fromEntries(CT_K.filter((k) => k in p).map((k) => [k, p[k]])), ctBack = (p, w) => { CT_K.forEach((k) => { delete p[k]; }); Object.assign(p, w); };
// 고른 사람들의 분류를 한꺼번에 바꾸는 줄. 바꾸기 전에 두 분께 보이는 사람 수를 보여 준다
function ctBulkDraw() {
  const el = $('#ct-bulk'); if (!el) return;
  const all = $('#ct-all'), n = CT.sel.size, tot = all ? ctList(ctV()).a.length : 0;
  if (all) { all.checked = n > 0 && n === tot; all.indeterminate = n > 0 && n < tot; }
  if (!n) { el.innerHTML = ''; return; }
  if (el.firstChild) { el.querySelector('b').textContent = n.toLocaleString('ko-KR'); el._n(); return; }
  el.innerHTML = `<div class="ct-bulk"><span class="ct-cnt"><b>${n.toLocaleString('ko-KR')}</b>명 선택</span><select class="select" aria-label="바꿀 분류"><option value="">분류 고르기</option>${CT_CATS.map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select><button type="button" class="btn primary" disabled>바꾸기</button><span class="ct-see"></span></div>`;
  const s = el.querySelector('select'), b = el.querySelector('.btn');
  el._n = () => { b.disabled = !s.value; el.querySelector('.ct-see').textContent = s.value ? `두 분께 보이는 사람 ${CT.d.people.reduce((k, p) => k + (ctShown(CT.sel.has(p.id) ? { ...p, cat: s.value } : p, CT.d.share) ? 1 : 0), 0).toLocaleString('ko-KR')}명` : ''; };
  s.addEventListener('change', el._n);
  b.addEventListener('click', () => {
    const ids = new Set(CT.sel), cat = s.value, was = new Map(CT.d.people.filter((p) => ids.has(p.id)).map((p) => [p.id, ctKeep(p)])), at = new Date().toISOString();
    ctCommit((d) => ids.forEach((i) => ctPin(d, i, { cat }, CT.org, at)));
    CT.sel.clear(); CT.pick = false; ctDraw();
    toast(`${ids.size.toLocaleString('ko-KR')}명의 분류를 바꿨습니다`, { action: '되돌리기', onAction: () => { ctCommit((d) => d.people.forEach((p) => { const w = was.get(p.id); if (w) ctBack(p, w); })); ctDraw(); } });
  });
}

/* ---------- 기관별 보기: 기관마다 아는 사람이 있는지 ---------- */
const ctOrgRows = (v) => {
  const g = v.g, sec = g === 'sec', rows = new Map(), lab = Object.fromEntries(CT_CHIP.lp.map((c) => [c[0], c[1]]));
  CT.org.filter((o) => o.group === (sec ? 'ipo' : 'lp')).forEach((o) => { const e = CT.d.co[ctCo(o.name)]; if (e && ctG(e.cat) !== g) return; rows.set(o.key, { k: o.key, name: o.name, o, ppl: [], etc: [], t: sec ? '' : ctChip('lp', { sub: e?.sub || ctSub('lp', o.name, o) }) }); }); // 분류표에서 LP가 아니라고 확인된 곳은 뺀다
  for (const p of CT.d.people) {
    if (ctG(p.cat) !== g) continue;
    const k = rows.has(p.orgKey) ? p.orgKey : `c:${ctCo(p.company)}`; if (k === 'c:') continue;
    if (!rows.has(k)) rows.set(k, { k, name: p.company, o: null, ppl: [], etc: [], t: sec ? '' : ctChip('lp', p) });
    rows.get(k)[(sec ? p.cat === 'ipo' : !v.inv || ctInv(p)) ? 'ppl' : 'etc'].push(p);
  }
  const day = (a, b) => (b.cardAt || '').localeCompare(a.cardAt || ''), at = (r) => CT_CHIP.lp.findIndex((c) => c[0] === r.t);
  return [...rows.values()].map((r) => { r.ppl.sort(day); r.etc.sort(day); r.tn = lab[r.t] || ''; return r; }).sort((a, b) => at(a) - at(b) || a.name.localeCompare(b.name, 'ko'));
};
const ctWho = (r) => (r.ppl.length ? `${esc(r.ppl.slice(0, 2).map((p) => p.name).join(', '))}${r.ppl.length > 2 ? ` 외 ${r.ppl.length - 2}명` : ''}` : `<span class="ct-none">없음${r.etc.length ? `, 다른 부서 ${r.etc.length}명` : ''}</span>`);
function ctOrgDraw(el, v) {
  const q = ctNm(v.q), all = ctOrgRows(v), mob = isMobile();
  const a = all.filter((r) => (!v.sub || v.g === 'sec' || r.t === v.sub) && (!v.know || (v.know === 'y') === !!r.ppl.length) && (!q || ctNm([r.name, ...(Array.isArray(r.o?.alias) ? r.o.alias : []), r.o?.dept, ...r.ppl.concat(r.etc).map((p) => p.name)].join('|')).includes(q)));
  const list = []; a.forEach((r, i) => { if (v.g === 'lp' && r.t !== a[i - 1]?.t) { const g = a.filter((x) => x.t === r.t); list.push({ h: r.tn, n: g.length, y: g.filter((x) => x.ppl.length).length }); } list.push(r); }); // 세부 유형마다 머리줄
  const hd = (r) => `<b>${r.h}</b> ${r.n}곳, 아는 사람 있음 ${r.y}곳`;
  const row = mob
    ? (r) => r.h ? `<li class="ct-gh">${hd(r)}</li>` : `<li class="ct-li click" data-ct-org="${esc(r.k)}"><div class="ct-t"><div class="l1"><b>${esc(r.name)}</b><span>${esc(r.o?.kind || r.tn)}</span></div><div class="l2">${ctWho(r)}</div></div>${r.o?.tel ? `<a class="iconbtn ct-call" href="tel:${esc(ctStr(r.o.tel).replace(/[^\d+]/g, ''))}" aria-label="${esc(r.name)} 대표번호 전화">${CT_TEL}</a>` : ''}</li>`
    : (r) => r.h ? `<tr class="ct-gh"><td colspan="6">${hd(r)}</td></tr>` : `<tr class="row" data-ct-org="${esc(r.k)}"><td><span class="name">${esc(r.name)}</span></td><td>${esc(r.o?.kind || r.tn)}</td><td>${esc(r.o?.dept || '')}</td><td class="num">${esc(r.o?.tel || '')}</td><td>${ctWho(r)}</td><td class="num">${ctDay(r.ppl[0]?.cardAt)}</td></tr>`;
  const sig = JSON.stringify([v, mob]);
  el.innerHTML = `<div class="ct-bar"><span class="ct-cnt">기관 <b>${a.length}</b>곳, 아는 사람 있음 <b>${a.filter((r) => r.ppl.length).length}</b>곳</span><span class="sp"></span>${ctInvBtn(v)}</div>` + (!a.length ? '<div class="empty">기관 없음</div>' : mob ? `<ul class="ct-ul">${moreList('contactsOrg', list, row, { sig, isRow: (r) => !r.h })}</ul>`
    : `<table class="tbl ct-tbl ct-otbl"><colgroup><col><col class="c6"><col><col class="c4"><col><col class="c6"></colgroup><thead><tr><th>기관</th><th>구분</th><th>부서</th><th>대표번호</th><th>아는 사람</th><th>최근 명함</th></tr></thead><tbody>${moreList('contactsOrg', list, row, { sig, tr: 6, isRow: (r) => !r.h })}</tbody></table>`);
  ctInvBind(el);
}
function ctOrgOpen(k) {
  const r = ctOrgRows(ctV()).find((x) => x.k === k); if (!r) return;
  const o = r.o || {}, url = (u) => (/^https?:\/\//i.test(u || '') ? u : ''), line = (t, h) => (h ? `<div class="r"><label>${t}</label><div class="v">${h}</div></div>` : '');
  const src = (Array.isArray(o.src) ? o.src : []).map((s) => (url(s?.u) ? `<a href="${esc(s.u)}" target="_blank" rel="noopener noreferrer">${esc(s.t || s.u)}</a>` : esc(s?.t || '')) + (s?.d ? ` ${esc(s.d)}` : '')).join('<br>');
  const ppl = (a) => `<ul class="ct-ul in">${a.map((p) => `<li class="ct-li click" data-ct="${esc(p.id)}"><div class="ct-t"><div class="l1"><b>${esc(p.name)}</b><span>${esc(ctJob(p))}</span></div><div class="l2">${esc(p.mobile || p.email || '')}</div></div></li>`).join('')}</ul>`;
  openSheet(`<h3>${esc(r.name)}</h3><div class="ev-form ev-view">${line('구분', esc(o.kind || ''))}${line('부서', esc(o.dept || ''))}${line('대표번호', ctTel(ctStr(o.tel)))}${line('홈페이지', url(o.url) ? `<a href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">${esc(o.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}</a>` : '')}${line('비고', esc(o.note || ''))}${line('출처', src)}</div>
    <h4 class="ct-h">아는 사람 ${r.ppl.length}명</h4>${r.ppl.length ? ppl(r.ppl) : '<div class="empty">없음</div>'}${r.etc.length ? `<h4 class="ct-h">다른 부서 ${r.etc.length}명</h4>${ppl(r.etc)}` : ''}`, (el, close) => {
    el.addEventListener('click', (e) => { const li = e.target.closest('[data-ct]'); if (li) { close(); setTimeout(() => ctOpen(li.dataset.ct), 60); } });
  }, 'wide');
}

/* ---------- 사람 상세, 추가, 수정, 삭제 ---------- */
// 메모는 치는 대로 두었다가 1초 쉬면 저장한다(창을 바로 닫아도 남는다)
function ctMemoFlush() { const m = CT.memo; if (!m) return; clearTimeout(m.t); CT.memo = null; ctCommit((d) => { const p = d.people.find((x) => x.id === m.id); if (p) { p.memo = m.v; p.updatedAt = m.at; } }); }
function ctOpen(id) {
  const p = ctById(id); if (!p) return;
  const mine = G.isOwner, line = (t, h) => (h ? `<div class="r"><label>${t}</label><div class="v">${h}</div></div>` : '');
  const prev = (p.prev || []).map((x) => esc([x.company, x.dept, x.title].filter(Boolean).join(' ')) + (x.until ? ` <span class="ct-none">${ctDay(x.until)}</span>` : '')).join('<br>');
  openSheet(`<h3>${esc(p.name)}</h3><div class="ev-form ev-view ct-view">${line('회사', esc(p.company))}${line('부서와 직함', esc(ctJob(p)))}${line('휴대폰', ctTel(p.mobile))}${line('이메일', ctMailA(p))}${line('근무처 전화', ctTel(p.tel))}${line('팩스', esc(p.fax || ''))}${line('주소', esc(p.addr || ''))}${line('명함 받은 날', ctDay(p.cardAt))}${line('전 회사', prev)}
    ${mine ? `${line('하는 일', esc(CT.d.co[ctCo(p.company)]?.what || ''))}<div id="ct-cls"></div>
    <div class="r"><label for="ct-sh">공유</label><label class="ck ct-shl"><input type="checkbox" class="check" id="ct-sh" ${ctShown(p, CT.d.share) ? 'checked' : ''}>대표님 두 분께 보이기</label></div>
    <div class="r"><label for="ct-memo">메모</label><textarea class="area" id="ct-memo">${esc(p.memo || '')}</textarea></div>` : line('분류', CT_NAME[p.cat]) + line(p.cat === 'corp' ? '업종' : '세부 유형', esc(p.cat === 'corp' ? p.biz || '' : p.sub || '')) + line('담당 업무', ctRoles(p.cat)?.[p.role] || '')}</div>
    ${mine || p.email ? `<div class="ev-actions">${mine ? '<button type="button" class="btn ghost danger" data-a="del">삭제</button>' : ''}<span class="sp"></span>${p.email ? '<button type="button" class="btn grey" data-a="mail">메일 쓰기</button>' : ''}${mine ? '<button type="button" class="btn primary" data-a="edit">수정</button>' : ''}</div>` : ''}`, (el, close) => {
    el.querySelectorAll('[data-a="mail"], [data-ct-mail]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); close(); ctMail(p); }));
    if (!mine) return;
    const sh = el.querySelector('#ct-sh');
    // 분류, 세부 유형(기업은 업종), 담당 업무. 바꾸면 바로 저장하고 아래 칸을 다시 그린다
    const cls = el.querySelector('#ct-cls'), now = () => new Date().toISOString();
    const clsDraw = (foc) => {
      const q = ctById(id); if (!q) return;
      const sel = (k, t, opts, v) => `<div class="r"><label for="ct-c-${k}">${t}</label><select class="select narrow" id="ct-c-${k}" data-c="${k}">${opts.some((o) => o[0] === (v || '')) ? '' : `<option value="" selected>${v ? esc(v) : '모름'}</option>`}${opts.map(([o, n]) => `<option value="${o}" ${o === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`, same = (a) => a.map((x) => [x, x]), rs = ctRoles(q.cat);
      cls.innerHTML = sel('cat', '분류', CT_CATS, q.cat) + (q.cat === 'corp' ? sel('biz', '업종', same(CT_BIZ), q.biz) : CT_SUB[q.cat] ? sel('sub', '세부 유형', same(CT_SUB[q.cat]), q.sub) : '') + (rs ? sel('role', '담당 업무', Object.entries(rs), q.role) : '')
        + (ctCo(q.company) ? '<div class="r"><span></span><div class="v"><button type="button" class="btn sm" data-c-all>이 회사 전체에 적용</button></div></div>' : '');
      if (foc) cls.querySelector(foc)?.focus();
    };
    clsDraw();
    cls.addEventListener('change', (e) => { const k = e.target.dataset.c, v = e.target.value, at = now(); if (!k || !v) return; ctCommit((d) => ctPin(d, id, { [k]: v }, CT.org, at)); clsDraw(`[data-c="${k}"]`); sh.checked = ctShown(ctById(id), CT.d.share); ctDraw(); });
    cls.addEventListener('click', (e) => {
      if (!e.target.closest('[data-c-all]')) return;
      const q = ctById(id), k = ctCo(q.company), had = CT.d.co[k] && structuredClone(CT.d.co[k]), was = new Map(CT.d.people.filter((x) => ctCo(x.company) === k).map((x) => [x.id, ctKeep(x)])), at = now();
      ctCommit((d) => ctPinCo(d, id, CT.org, at)); clsDraw('[data-c-all]'); sh.checked = ctShown(ctById(id), CT.d.share); ctDraw();
      toast(`${q.company} ${was.size.toLocaleString('ko-KR')}명에 적용했습니다`, { action: '되돌리기', onAction: () => { ctCommit((d) => { if (had) d.co[k] = structuredClone(had); else delete d.co[k]; d.people.forEach((x) => { const w = was.get(x.id); if (w) ctBack(x, w); }); }); if (cls.isConnected) clsDraw(); ctDraw(); } });
    });
    sh.addEventListener('change', () => { const on = sh.checked; ctCommit((d) => { const x = d.people.find((y) => y.id === id); if (x) x.sh = on; }); });
    el.querySelector('#ct-memo').addEventListener('input', (e) => { clearTimeout(CT.memo?.t); CT.memo = { id, v: e.target.value, at: new Date().toISOString(), t: setTimeout(ctMemoFlush, 1000) }; });
    el.querySelector('[data-a="edit"]').onclick = () => { ctMemoFlush(); close(); setTimeout(() => ctEdit(id), 60); };
    el.querySelector('[data-a="del"]').onclick = () => {
      if (CT.memo?.id === id) ctMemoFlush();
      const keep = structuredClone(ctById(id)), at = new Date().toISOString(); close();
      ctCommit((d) => ctDel(d, keep, at)); ctDraw();
      toast(`${keep.name}님을 지웠습니다`, { action: '되돌리기', onAction: () => { ctCommit((d) => ctUndel(d, keep)); ctDraw(); } });
    };
  }, 'wide');
}
function ctEdit(id) {
  const p = id ? ctById(id) : null; if (id && !p) return;
  const inp = (f, type = 'text') => `<div class="r"><label for="ct-f-${f}">${CT_LABEL[f]}</label><input class="input" id="ct-f-${f}" name="${f}" type="${type}" value="${esc(p?.[f] || '')}" autocomplete="off"></div>`;
  const cat0 = p && p.catBy === 'user' ? p.cat : '';
  openSheet(`<h3>${p ? '연락처 수정' : '사람 추가'}</h3><form class="ev-form" id="cf" novalidate>${inp('name')}${inp('company')}${inp('dept')}${inp('title')}${inp('mobile', 'tel')}${inp('email', 'email')}${inp('tel', 'tel')}${inp('fax', 'tel')}${inp('addr')}
    <div class="r"><label for="ct-f-day">명함 받은 날</label><input class="input" id="ct-f-day" name="cardAt" type="date" value="${esc(p ? p.cardAt || '' : today())}"></div>
    <div class="r"><label for="ct-f-cat">분류</label><select class="select" id="ct-f-cat" name="cat"><option value="">자동</option>${CT_CATS.map(([k, t]) => `<option value="${k}" ${k === cat0 ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    ${p?.prev?.length ? `<div class="r"><label>전 회사</label><div>${p.prev.map((x, i) => `<label class="ck ct-pv"><input type="checkbox" class="check" name="prev" value="${i}" checked>${esc([x.company, x.dept, x.title].filter(Boolean).join(' '))}</label>`).join('')}</div></div>` : ''}
    <div class="r"><span></span><span class="ct-see" id="ct-f-see"></span></div>
    <div class="ev-actions"><span class="sp"></span><button type="button" class="btn grey" data-a="no">취소</button><button type="submit" class="btn primary">저장</button></div></form>`, (el, close) => {
    const f = el.querySelector('#cf'), val = () => { const x = {}; CT_F.forEach((k) => { const v = ctStr(f.elements[k].value); x[k] = ['mobile', 'tel', 'fax'].includes(k) ? ctPhone(v) : v; }); x.cardAt = f.elements.cardAt.value; x.cat = f.elements.cat.value || ctClass(x, CT.d?.co, ctOrgFind(x.company, CT.org)).cat; return x; };
    const see = () => { const x = val(); el.querySelector('#ct-f-see').textContent = `${CT_NAME[x.cat]}, ${ctShown({ sh: p?.sh, cat: x.cat }, CT.d?.share) ? '두 분께 보임' : '나만 봄'}`; };
    f.addEventListener('input', see); see();
    el.querySelector('[data-a="no"]').onclick = () => close();
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const x = val(); if (!x.name) { toast('이름을 입력하세요'); f.elements.name.focus(); return; }
      const at = new Date().toISOString(), nid = id || uid(), user = !!f.elements.cat.value, keepPrev = p?.prev ? [...f.querySelectorAll('[name=prev]')].filter((c) => c.checked).map((c) => p.prev[+c.value]) : null;
      ctCommit((d) => {
        let q = d.people.find((y) => y.id === nid);
        if (!q) { if (id) return; q = { id: nid, src: 'manual', memo: '' }; d.people.push(q); ctFree(d, x); }
        else {
          if (keepPrev) q.prev = keepPrev.map((y) => ({ ...y }));
          if (q.company && x.company && ctCo(q.company) !== ctCo(x.company) && !(q.prev || []).some((y) => ctCo(y.company) === ctCo(q.company))) (q.prev ||= []).unshift({ company: q.company, dept: q.dept || '', title: q.title || '', tel: q.tel || '', fax: q.fax || '', addr: q.addr || '', until: q.cardAt || '' });
          if (q.src !== 'manual') for (const k of CT_F) if ((q[k] || '') !== x[k]) { const was = q.edited?.[k] ?? (q[k] || ''); if (was === x[k]) delete q.edited?.[k]; else (q.edited ||= {})[k] = was; } // 다음에 같은 파일을 올려도 고친 값이 남게
          if (q.prev && !q.prev.length) delete q.prev;
        }
        CT_F.forEach((k) => { q[k] = x[k]; });
        if (!user || q.cat !== x.cat) { delete q.subBy; delete q.roleBy; }
        Object.assign(q, { cardAt: x.cardAt, cat: x.cat, catBy: user ? 'user' : 'auto', updatedAt: at }); ctSet(q, d.co, CT.org);
      });
      close(); ctDraw(); toast('저장했습니다');
    });
  }, 'wide');
}
// 웍스 메일 쓰기 창을 받는 사람을 채워 연다. 보내기는 사용자가
async function ctMail(p) {
  ctMemoFlush();
  location.hash = '#mail';
  for (let i = 0; i < 40 && !(route() === 'mail' && $('#mail-pane')); i++) await new Promise((r) => setTimeout(r, 50));
  if (!$('#mail-pane')) return;
  const was = mailState().compose;
  await mailOpenCompose({ mode: 'new', box: 'me' });
  const c = mailState().compose; if (!c || c === was || c.mode !== 'new') return; // 쓰던 메일을 닫지 않기로 했으면 그대로
  c.to = `${p.name.replace(/[<>,;"]/g, '')} <${p.email}>`; c.base = mailBase(c);
  mailDrawCompose();
}

/* ---------- 가져오기 ---------- */
const ctDropHTML = () => `<div class="ct-drop" id="ct-drop"><b>리멤버 명함 파일</b><div class="ct-none">엑셀, CSV, VCF</div><label class="btn primary">${ico('upload', 'sm')}파일 고르기<input type="file" accept=".xlsx,.xls,.csv,.vcf" hidden></label></div>
  <dl class="ct-how"><dt>PC</dt><dd>명함첩에서 명함 선택, 파일로 내보내기, 파일 생성. 명함첩 위 띠에서 내려받기</dd><dt>앱</dt><dd>설정, 내 명함첩 파일로 내보내기, 파일 생성. 파일 관리에서 내려받기</dd></dl>`;
function ctDropBind(root, done) {
  const box = root.querySelector('#ct-drop'), inp = box.querySelector('input');
  const go = (f) => { if (f) { done?.(); ctImport(f); } };
  inp.addEventListener('change', () => { const f = inp.files[0]; inp.value = ''; go(f); });
  box.addEventListener('dragover', (e) => { e.preventDefault(); box.classList.add('on'); });
  box.addEventListener('dragleave', () => box.classList.remove('on'));
  box.addEventListener('drop', (e) => { e.preventDefault(); e.stopPropagation(); box.classList.remove('on'); go(e.dataTransfer.files[0]); });
}
function ctImportOpen() { openSheet(`<h3>가져오기</h3>${ctDropHTML()}`, (el, close) => ctDropBind(el, close), 'wide'); }
// 화면 아무 데나 파일을 놓아도 가져온다
PAGE.addEventListener('dragover', (e) => { if (document.body.dataset.route === 'contacts' && G.isOwner && [...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); });
PAGE.addEventListener('drop', (e) => { if (document.body.dataset.route !== 'contacts' || !G.isOwner || !e.dataTransfer?.files.length) return; e.preventDefault(); ctImport(e.dataTransfer.files[0]); });
// 분류별 공유 켜고 끄기 표. share를 바로 고치고 바뀔 때마다 두 분께 보이는 수를 다시 센다
const ctShareHTML = (d) => `<ul class="ct-shs">${CT_CATS.map(([k, t]) => { const n = d.people.filter((p) => p.cat === k).length; return `<li><label><input type="checkbox" class="check" data-sh="${k}" ${d.share[k] ? 'checked' : ''}><span>${t}</span><b>${n.toLocaleString('ko-KR')}명</b></label></li>`; }).join('')}</ul><div class="ct-see" data-see></div>`;
function ctShareBind(el, d) {
  const see = () => { el.querySelector('[data-see]').innerHTML = `두 분께 보이는 사람 <b>${ctShownN(d).toLocaleString('ko-KR')}</b>명`; };
  el.querySelectorAll('[data-sh]').forEach((c) => c.addEventListener('change', () => { d.share[c.dataset.sh] = c.checked; see(); })); see();
}
function ctShareOpen() {
  const d = { people: CT.d.people, share: { ...CT.d.share } };
  openSheet(`<h3>대표님 두 분께 공유</h3>${ctShareHTML(d)}<div class="ev-actions"><span class="sp"></span><button type="button" class="btn grey" data-a="no">취소</button><button type="button" class="btn primary" data-a="ok">저장</button></div>`, (el, close) => {
    ctShareBind(el, d);
    el.querySelector('[data-a="no"]').onclick = () => close();
    el.querySelector('[data-a="ok"]').onclick = async () => { close(); if (await ctCommit((x) => { x.share = { ...d.share }; })) toast('저장했습니다'); };
  });
}
// 올린 파일을 사본에 합쳐 미리 보여 주고, 저장을 누르면 그때 실제 자료에 합친다
async function ctImport(file) {
  if (CT.err && !CT.d) return;
  let rows;
  try { if (!CT.at) await ctLoad(); if (CT.err) throw new Error(CT.err); rows = await ctReadFile(file); } catch (e) { toast(e.message, { error: true }); return; }
  ctMemoFlush();
  const N = (n) => n.toLocaleString('ko-KR'), back = new Set(), share = { ...(CT.d || ctNorm({})).share }; let d, r;
  const calc = () => { d = structuredClone(CT.d || ctNorm({})); d.share = share; r = ctMerge(d, rows, { orgs: CT.org, back }); };
  calc(); const gone = r.gone, out = (x) => [...x.ids].some((i) => !back.has(i)), goneT = () => `지운 사람 ${N(gone.filter(out).length)}명 제외`; // 목록은 처음 것 그대로 두어 되살린 사람을 다시 뺄 수 있게
  const li = (p, sub) => `<li><b>${esc(p.name)}</b><span>${sub}</span></li>`;
  const list = (t, a, key, open) => (a.length ? `<details class="ct-dt" data-dt="${key}" ${open ? 'open' : ''}><summary><span>${t}</span>${ico('right', 'sm')}</summary><ul class="ct-pre">${moreList(key, a, (x) => x, { sig: uid(), n: 50 })}</ul></details>` : '');
  openSheet(`<h3>가져오기 미리보기</h3><div class="ct-sum" data-b="sum"></div><div data-b="ls"></div>
    ${list(goneT(), gone.map((x, i) => `<li class="ct-bk"><b>${esc(x.r.name)}</b><span>${esc(x.r.company)}</span><button type="button" class="btn sm" data-bk="${i}">되살리기</button></li>`), 'ctGone')}
    <h4 class="ct-h">대표님 두 분께 공유</h4><div data-b="sh"></div>
    <div class="ev-actions"><span class="sp"></span><button type="button" class="btn grey" data-a="no">취소</button><button type="button" class="btn primary" data-a="ok">저장</button></div>`, (el, close) => {
    const box = (k) => el.querySelector(`[data-b="${k}"]`), tile = (t, n, u = '명') => `<div><span>${t}</span><b>${N(n)}${u}</b></div>`;
    const draw = () => {
      const open = (k) => !!el.querySelector(`[data-dt="${k}"]`)?.open, oN = open('ctNews'), oC = open('ctChg');
      box('sum').innerHTML = tile('새 사람', r.added) + tile('바뀐 사람', r.updated) + tile('그대로', r.same) + (gone.length ? tile('지운 사람 제외', gone.filter(out).length) : '') + (r.skip ? tile('이름 없음', r.skip, '건') : '');
      box('ls').innerHTML = list(`새 사람 ${N(r.news.length)}명`, r.news.map((p) => li(p, esc([p.company, CT_NAME[p.cat]].filter(Boolean).join(', ')))), 'ctNews', oN) + list(`바뀐 사람 ${N(r.changes.length)}명`, r.changes.map(({ p, from }) => li(p, esc(from ? `${from}에서 ${p.company}` : p.company || ''))), 'ctChg', oC);
      box('sh').innerHTML = ctShareHTML(d); ctShareBind(box('sh'), d);
    };
    draw();
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-bk]'); if (!b) return;
      const x = gone[+b.dataset.bk], on = out(x); x.ids.forEach((i) => back[on ? 'add' : 'delete'](i));
      b.textContent = on ? '다시 제외' : '되살리기'; el.querySelector('[data-dt="ctGone"] summary span').textContent = goneT(); calc(); draw();
    });
    el.querySelector('[data-a="no"]').onclick = () => close();
    el.querySelector('[data-a="ok"]').onclick = async () => {
      const at = new Date().toISOString(), { added, updated } = r;
      close();
      const p = ctCommit((x) => { ctMerge(x, rows, { orgs: CT.org, now: at, back }); x.share = { ...share }; x.imports = [...x.imports.filter((i) => i.at !== at), { at, file: file.name, rows: rows.length, added, updated }].slice(-50); });
      ctDraw(); if (await p) toast(`새 사람 ${N(added)}명, 바뀐 사람 ${N(updated)}명을 저장했습니다`);
    };
  }, 'wide');
}

/* ---------- 목록 누르기 ---------- */
PAGE.addEventListener('click', (e) => {
  if (document.body.dataset.route !== 'contacts') return;
  const ck = e.target.closest('[data-ct-ck]');
  if (ck) { CT.sel[ck.checked ? 'add' : 'delete'](ck.dataset.ctCk); ctBulkDraw(); return; }
  if (e.target.closest('.ct-call, td.ck')) return;
  const m = e.target.closest('[data-ct-mail]'); if (m) { const p = ctById(m.dataset.ctMail); if (p) ctMail(p); return; }
  const o = e.target.closest('[data-ct-org]'); if (o) { ctOrgOpen(o.dataset.ctOrg); return; }
  const r = e.target.closest('[data-ct]'); if (r) ctOpen(r.dataset.ct);
});
document.addEventListener('more:add', (e) => { if (e.detail?.key === 'contacts') e.detail.box.querySelectorAll('[data-ct-ck]').forEach((c) => { c.checked = CT.sel.has(c.dataset.ctCk); }); }); // 모두 선택 뒤 더 보기로 나온 줄
matchMedia('(max-width: 760px)').addEventListener('change', () => { if (document.body.dataset.route === 'contacts') ctListDraw(); });

TAB_INFO.contacts = { title: '연락처', rows: [
  ['합치는 기준', ['이메일이 같으면 같은 사람, 다음은 휴대폰, 다음은 이름과 회사', '직접 고친 값과 분류, 메모는 다시 가져와도 그대로', '회사가 바뀌면 전 회사로 남김', '지운 사람은 다시 가져와도 빠지고, 미리보기에서 되살리거나 직접 추가하면 다시 들어옴']],
  ['분류', ['직접 정한 분류가 먼저, 다음은 회사마다 확인한 분류, 확인하지 않은 회사는 이름과 부서로 나눔', 'LP: 은행, 보험, 연기금과 공제회, 정책기관, 중앙회, 출자가 확인된 캐피탈', '기관과 기타: 저축은행, 지역 조합, 카드, 할부금융은 그 밖의 금융']],
  ['투자 부서만', ['IPO, IB, 투자와 출자, 자금 운용 부서', '부서를 모르는 사람은 목록 끝에 남김']],
  ['공유', ['대표님 두 분께는 공유를 켠 분류의 사람만 보임', '메모, 전 회사, 지운 사람 기록은 공유하지 않음']],
] };
