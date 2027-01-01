/* 가치평가 › 업종 실적의 재무비율(2026-12-24 사용자 "CFO가 체크할만한 것들", "딜 회사 비교까지 쭉").
   ① 업종별 표의 보기: 실적(valuation_sf.js) 옆에 비용 구조, 운전자본, 안정성, 현금과 수익률. 업종마다 회사 값의 중앙값, 아래 작은 글씨는 25～75%.
   ② 회사 비교: 회사 한 곳(상장사, 감사보고서가 있는 비상장사, 직접 입력)을 고른 업종의 상장사 분포와 맞춰 보고, 차이가 큰 항목과 물어볼 것을 보여 줌.
   자료: data/valuation/sector_cfo.json(가치평가 폴더 sector_cfo.py. 회사별 원자료 억원, 비율은 여기 CF_M 식으로 계산), 직접 입력은 팀 파일함 CF_MY(세 분 같이 씀).
   valuation_sf.js 전역(vaS.sf, sfHas, sfOk, sfName, sfSeg, sfFinRow)과 valuation.js(vaNum, vaDraw, vaCode, vaSec)를 쓴다. */
const CF_FILE = 'data/valuation/sector_cfo.json', CF_MY = '팀/_웍스/업종 비교/비교 회사.json';
const CF_MIN = 50; // 억원. 매출이 이보다 작은 상장사는 업종 값에서 뺌(비율이 크게 튐)
const CF_FEW = 5; // 회사 수가 이보다 적으면 업종 값을 안 냄
const CF_TAX = 0.25; // ROIC 세율 가정
const cfDiv = (a, b) => (a == null || b == null || !(b > 0) ? null : a / b);
const cfP = (a, b) => { const v = cfDiv(a, b); return v == null ? null : v * 100; };
const cfDay = (a, b) => { const v = cfDiv(a, b); return v == null ? null : v * 365; };
const cfEb = (x) => (x.op != null && x.da != null ? x.op + x.da : null);
const cfRent = (x) => x.rentn ?? x.rent ?? null;
const cfFix = (x) => (x.lab != null && x.da != null ? x.lab + x.da + (cfRent(x) || 0) : null);
const cfFcf = (x) => (x.cfo != null && x.capex != null ? x.cfo - x.capex : null);
const cfInv0 = (x) => (x.rev > 0 && x.ar != null && x.ap != null && (x.inv != null || x.ta != null) ? x.ar + (x.inv || 0) - x.ap : null);
/* [키, 이름, 묶음, 단위(% | 일 | 배 | 억 | 백만원), 식, 좋은 쪽(1 높을수록, -1 낮을수록, 0 정하지 않음), 뜻, 높을 때 물어볼 것, 낮을 때 물어볼 것]. 질문이 없으면 '차이가 큰 항목'에 안 올림(다른 지표와 겹침) */
const CF_M = [
  ['growth', '매출 성장률', 'pl', '%', (x) => (x.rev != null && x.prev > 0 ? (x.rev / x.prev - 1) * 100 : null), 1, '전년 대비 매출 증가율', '성장을 이끈 제품과 고객, 단가와 물량으로 나눈 증가분', '매출이 업종보다 덜 늘어난 이유, 제품별과 고객별 최근 3년 매출'],
  ['gpm', '매출총이익률', 'pl', '%', (x) => (x.cogs == null ? null : cfP(x.rev - x.cogs, x.rev)), 1, '(매출 − 매출원가) ÷ 매출', '', ''],
  ['opm', '영업이익률', 'pl', '%', (x) => cfP(x.op, x.rev), 1, '영업이익 ÷ 매출', '높은 이익률이 이어질 수 있는 근거(판매가 조건, 일회성 이익, 고객 집중도)', '손익분기 매출과 흑자 전환 계획, 일회성 비용 내역'],
  ['ebitdam', 'EBITDA 마진', 'pl', '%', (x) => cfP(cfEb(x), x.rev), 1, '(영업이익 + 감가상각비) ÷ 매출', '', ''],
  ['npm', '순이익률', 'pl', '%', (x) => cfP(x.ni, x.rev), 1, '순이익 ÷ 매출', '', ''],
  ['cogsr', '매출원가율', 'cost', '%', (x) => cfP(x.cogs, x.rev), -1, '매출원가 ÷ 매출. 원가를 따로 적지 않는 회사는 뺌', '매출원가 명세(재료비, 노무비, 외주비, 경비)와 제품별 원가율', '원가로 잡지 않고 판관비에 넣은 비용이 있는지, 제품별 원가율'],
  ['sgar', '판관비율', 'cost', '%', (x) => (x.cogs == null ? null : cfP(x.sga, x.rev)), -1, '판매비와관리비 ÷ 매출. 원가를 따로 적지 않는 회사는 영업비용이 모두 판관비라 뺌', '판관비 계정별 3년 내역과 줄일 수 있는 항목', '판관비가 적은 이유(대표 급여, 특수관계인 부담 비용, 자산으로 잡은 비용)'],
  ['labr', '인건비율', 'cost', '%', (x) => cfP(x.lab, x.rev), -1, '전체 인건비(생산직 포함) ÷ 매출. 사업보고서 주석에 비용을 성격별로 적은 회사만', '부서별 인원과 급여, 채용 계획, 외주로 바꿀 수 있는 업무', '외주와 파견 인력 규모, 임원 급여가 시장 수준인지'],
  ['dar', '감가상각비율', 'cost', '%', (x) => cfP(x.da, x.rev), -1, '유형, 무형자산 감가상각비 ÷ 매출', '설비 목록과 남은 내용연수, 가동률', '설비가 낡았는지, 곧 필요한 교체 투자'],
  ['rndr', '연구개발비율', 'cost', '%', (x) => cfP(x.rnd, x.rev), 0, '판관비 안 연구개발비 ÷ 매출. 이 항목을 따로 적은 회사만', '연구개발 과제별 지출과 매출로 이어질 시점, 정부 지원금', '연구개발 인력과 비용을 어디에 기록하는지(원가, 자산화)'],
  ['adr', '광고비율', 'cost', '%', (x) => cfP(x.ad, x.rev), 0, '광고선전비 ÷ 매출. 이 항목을 따로 적은 회사만', '채널별 광고비와 광고를 줄였을 때 매출 변화', '광고 없이 매출이 유지되는 이유, 판매수수료로 나가는 비용'],
  ['fixr', '고정비율(추정)', 'cost', '%', (x) => cfP(cfFix(x), x.rev), -1, '(전체 인건비 + 감가상각비 + 임차료) ÷ 매출. 고정비는 공시 항목이 아니라 추정', '고정비와 변동비를 나눈 자료, 손익분기 매출', ''],
  ['dso', '매출채권 일수', 'wc', '일', (x) => cfDay(x.ar, x.rev), -1, '연말 매출채권 ÷ 매출 × 365. 팔고 돈을 받기까지', '매출채권 나이표, 상위 거래처별 결제 조건, 대손충당금', '매출채권을 팔거나 할인한 금액, 선수금 조건'],
  ['dio', '재고 일수', 'wc', '일', (x) => cfDay(x.inv, x.rev), -1, '연말 재고 ÷ 매출 × 365. 원가가 아니라 매출 기준', '재고 나이표, 1년 넘은 재고와 평가충당금', '재고가 적은 이유(주문 생산, 위탁 재고)와 납기 문제'],
  ['dpo', '매입채무 일수', 'wc', '일', (x) => cfDay(x.ap, x.rev), 0, '연말 매입채무 ÷ 매출 × 365. 거래처에 돈을 주기까지', '밀린 매입대금이 있는지, 주요 매입처별 결제 조건', '매입처 결제 조건을 늘릴 여지, 선급금 규모'],
  ['ccc', '현금 묶이는 기간', 'wc', '일', (x) => cfDay(cfInv0(x), x.rev), -1, '매출채권 일수 + 재고 일수 − 매입채무 일수', '', ''],
  ['debtr', '부채비율', 'safe', '%', (x) => cfP(x.tl, x.eq), -1, '부채 ÷ 자본. 자본이 0 이하면 비움', '차입금 명세(은행, 금리, 만기, 담보)와 부채로 잡힌 우선주', ''],
  ['cr', '유동비율', 'safe', '%', (x) => cfP(x.ca, x.cl), 1, '유동자산 ÷ 유동부채', '쓰지 않는 현금과 단기 투자자산의 쓰임', '1년 안에 갚을 돈의 내역과 갚을 계획'],
  ['icr', '이자보상배율', 'safe', '배', (x) => (x.intr > 0 && x.op != null ? x.op / x.intr : null), 1, '영업이익 ÷ 이자비용. 이자비용이 없으면 비움', '', '이자를 영업이익으로 감당하는지, 만기 연장 조건과 재무약정'],
  ['nde', '순차입금/EBITDA', 'safe', '배', (x) => (cfEb(x) > 0 && x.ndebt != null ? x.ndebt / cfEb(x) : null), -1, '(차입금 − 현금성 자산) ÷ EBITDA. 0보다 작으면 현금이 더 많음. EBITDA가 0 이하면 비움', '차입금 상환 일정과 앞으로 3년 현금흐름 계획', ''],
  ['cfor', '영업현금흐름률', 'cash', '%', (x) => cfP(x.cfo, x.rev), 1, '영업활동 현금흐름 ÷ 매출', '선수금이나 예수금처럼 일시적으로 들어온 현금이 있는지', '이익과 현금흐름이 다른 이유, 운전자본 증감 내역'],
  ['capr', 'CAPEX 비율', 'cash', '%', (x) => cfP(x.capex, x.rev), 0, '유형, 무형자산 취득액 ÷ 매출', '투자 항목별 금액과 끝나는 시점, 유지에 필요한 투자 규모', '앞으로 3년 설비투자 계획, 미뤄 둔 투자'],
  ['fcfr', '잉여현금흐름률', 'cash', '%', (x) => cfP(cfFcf(x), x.rev), 1, '(영업활동 현금흐름 − CAPEX) ÷ 매출', '', ''],
  ['roe', 'ROE', 'cash', '%', (x) => cfP(x.ni, x.eq), 1, '순이익 ÷ 연말 자본', '', ''],
  ['roic', 'ROIC', 'cash', '%', (x) => (x.op == null || x.eq == null || x.ndebt == null ? null : cfP(x.op * (1 - CF_TAX), x.eq + x.ndebt)), 1, '영업이익 × (1 − 세율 25% 가정) ÷ (자본 + 순차입금)', '', ''],
  ['revp', '1인당 매출', 'cash', '억', (x) => cfDiv(x.srev ?? (x.fs === 'CFS' ? null : x.rev), x.emp), 1, '별도 매출 ÷ 직원 수. 직원 현황 공시가 별도 기준', '외주와 파견 인력을 포함한 인원', '부서별 인원과 생산성 개선 계획'],
  ['payp', '1인당 급여', 'cash', '백만원', (x) => { const v = cfDiv(x.pay, x.emp); return v == null ? null : v * 100; }, 0, '연간 급여 총액 ÷ 직원 수', '', ''],
];
const CF_IX = Object.fromEntries(CF_M.map((m) => [m[0], m]));
const CF_PV = [['pl', '실적'], ['cost', '비용 구조'], ['wc', '운전자본'], ['safe', '안정성'], ['cash', '현금과 수익률']];
const CF_IN = [ // 직접 입력 칸(억원, 인원은 명)
  ['손익', [['rev', '매출'], ['prev', '전년 매출'], ['cogs', '매출원가'], ['sga', '판관비'], ['op', '영업이익'], ['ni', '순이익'], ['intr', '이자비용']]],
  ['비용 내역', [['lab', '전체 인건비'], ['da', '감가상각비'], ['rentn', '임차료'], ['rnd', '연구개발비'], ['ad', '광고선전비']]],
  ['재무상태', [['ar', '매출채권'], ['inv', '재고자산'], ['ap', '매입채무'], ['ca', '유동자산'], ['cl', '유동부채'], ['ta', '자산총계'], ['tl', '부채총계'], ['eq', '자본총계'], ['ndebt', '순차입금']]],
  ['현금과 인원', [['cfo', '영업현금흐름'], ['capex', 'CAPEX'], ['srev', '별도 매출'], ['emp', '직원 수(명)'], ['pay', '연간 급여 총액']]],
];
const CF_KEYS = CF_IN.flatMap(([, f]) => f.map(([k]) => k));
vaS.sf = { mode: 'tbl', pv: 'pl', cmp: {}, ...vaS.sf };
if (!vaS.sf.cmp || typeof vaS.sf.cmp !== 'object') vaS.sf.cmp = {};

function cfLoad() {
  if (vaS.cfAt && Date.now() - vaS.cfAt < VA_TTL) return Promise.resolve();
  vaS.cfLoading ||= Promise.all([
    STORE.readText(CF_FILE).then((r) => {
      const d = r.text ? JSON.parse(r.text) : null;
      if (d) d.by = new Map(d.rows.map((x) => [x[0], Object.fromEntries(d.cols.map((k, i) => [k, x[i]]))]));
      vaS.cfd = d; vaS.cfErr = ''; vaS.cfMemo = {};
    }).catch((e) => { vaS.cfd = null; vaS.cfErr = e instanceof SyntaxError ? '재무비율 파일을 읽지 못했습니다.' : e.message; }),
    cfLoadMy(),
  ]).then(() => { vaS.cfAt = Date.now(); }).finally(() => { vaS.cfLoading = null; });
  return vaS.cfLoading;
}
const cfLoadMy = () => STORE.readText(CF_MY).then((r) => { vaS.cfMy = { items: r.text ? JSON.parse(r.text).items || [] : [], v: r.version }; }).catch((e) => { vaS.cfMy = { items: [], v: null, err: e.message }; });

const cfDig = (u, v) => (u === '배' || u === '억' ? 1 : u === '일' || u === '백만원' ? 0 : Math.abs(v) >= 1000 ? 0 : 1);
const cfFmt = (m, v, sign) => { if (v == null || !Number.isFinite(v)) return '-'; const d = cfDig(m[3], v), r = +v.toFixed(d) || 0; return `${sign && r > 0 ? '+' : ''}${vaNum(r, d)}${sign && m[3] === '%' ? '%p' : m[3]}`; };
const cfQ = (a, p) => { const i = p * (a.length - 1), l = Math.floor(i); return a[l] + (a[Math.min(a.length - 1, l + 1)] - a[l]) * (i - l); }; // a 는 오름차순

function cfPool(lv, name, band) { // 업종 회사들의 원자료. lv 'all'이면 전체. band [아래, 위]면 매출이 그 안인 회사만
  const d = vaS.sfd, c = vaS.cfd;
  if (!d || !c) return [];
  return d.list.filter((y) => !sfFinRow(y) && sfOk(y) && (lv === 'all' || sfHas(y, lv, name))).map((y) => c.by.get(y.code)).filter((x) => x && x.rev >= CF_MIN && (!band || (x.rev >= band[0] && x.rev <= band[1])));
}
function cfStat(lv, name, k, band) { // 업종 값: 중앙값, 25%, 75%, 회사 수
  const id = [lv, name, k, sfXl() ? 1 : 0, band ? band.join('-') : ''].join('|'), M = (vaS.cfMemo ||= {});
  if (id in M) return M[id];
  const pid = [lv, name, 'pool', sfXl() ? 1 : 0, band ? band.join('-') : ''].join('|'), pool = (M[pid] ||= cfPool(lv, name, band));
  const a = pool.map(CF_IX[k][4]).filter((v) => v != null && Number.isFinite(v)).sort((p, q) => p - q);
  return (M[id] = a.length < CF_FEW ? { n: a.length, med: null } : { n: a.length, med: cfQ(a, 0.5), lo: cfQ(a, 0.25), hi: cfQ(a, 0.75), a });
}

/* ---------- 업종별 표: 실적 말고 다른 보기의 열. valuation_sf.js 가 부름 ---------- */
const cfCols = (pv) => CF_M.filter((m) => m[2] === pv).map((m) => [m[0], m[1], 'cf', true, m[6]]);
const cfGv = (g, k) => (g.financial ? null : cfStat(g.level, g.name, k).med);
const cfYv = (y, k) => { const x = vaS.cfd?.by.get(y.code); return x && !sfFinRow(y) ? CF_IX[k][4](x) : null; };
function cfCell(fin, k, v, g) {
  if (fin) return '<td class="sf-na">해당 없음</td>';
  const m = CF_IX[k];
  if (!g) return `<td>${cfFmt(m, v)}</td>`;
  const s = cfStat(g.level, g.name, k);
  if (s.med == null) return `<td class="sf-na" title="값이 있는 회사가 ${s.n}곳뿐">-</td>`;
  return `<td title="${vaNum(s.n)}곳 기준">${cfFmt(m, s.med)}<small>${cfFmt(m, s.lo).replace(/(%|일|배|억|백만원)$/, '')}～${cfFmt(m, s.hi)}</small></td>`;
}

/* ---------- 회사 비교 ---------- */
const cfKey = (s) => String(s || '').replace(/주식회사|㈜|\(주\)|\s/g, '').toLowerCase();
function cfCos() { // 고를 수 있는 회사: 직접 입력 → 비상장(파이프라인 먼저) → 상장사
  const d = vaS.cfd, my = vaS.cfMy?.items || [], priv = d?.priv || [];
  const out = my.map((x) => ({ t: 'my', name: x.name, x }));
  for (const p of priv) if (!my.some((m) => cfKey(m.name) === cfKey(p.name))) out.push({ t: 'priv', name: p.name, x: p });
  for (const y of vaS.sfd?.list || []) if (d?.by.has(y.code) && !sfFinRow(y)) out.push({ t: 'list', name: y.name, code: y.code, y, x: d.by.get(y.code) });
  return out;
}
function cfPick() { // 지금 비교하는 회사. 주소 ?cmp= → 고른 이름 → 위 회사 줄의 상장사
  const c = vaS.sf.cmp, all = cfCos(), code = vaCode();
  if (c.isNew) return { t: 'new', name: c.name || '', x: c.v || {} };
  const by = c.name ? all.find((o) => cfKey(o.name) === cfKey(c.name) || o.code === c.name) : null;
  return by || (code && all.find((o) => o.code === code)) || null;
}
function cfGrpOf(o) { // 비교 업종 기본값: 고른 것 → 저장된 것 → 자료의 추천 → 상장사는 FnGuide 소분류(5곳 미만이면 중분류) → 전체
  const c = vaS.sf.cmp, ok = (g) => Array.isArray(g) && (g[0] === 'all' || (vaS.sfd?.groups || []).some((q) => q.level === g[0] && q.name === g[1] && !q.financial));
  if (ok(c.ind)) return c.ind;
  if (ok(o?.x?.ind)) return o.x.ind;
  if (o?.y) for (const lv of ['industry', 'industryGroup']) { const g = (vaS.sfd.groups || []).find((q) => q.level === lv && q.name === o.y[lv]); if (g && g.n >= 8 && !sfNone(g.name)) return [lv, g.name]; }
  return ['all', ''];
}
const CF_LVN = { theme: '테마', industry: '소분류', industryGroup: '중분류', sector: '대분류' };
const cfGLabel = (g) => (g[0] === 'all' ? '전체 상장사' : `${sfName(g[1])} (${CF_LVN[g[0]]})`);
const cfGroups = () => [['all', ''], ...['theme', 'industry', 'industryGroup', 'sector'].flatMap((lv) => (vaS.sfd?.groups || []).filter((g) => g.level === lv && !g.financial && !sfNone(g.name)).map((g) => [lv, g.name]))];

function cfRows(o, g, band) { // 지표마다 회사 값, 업종 값, 차이, 업종 안 위치(낮은 쪽부터 %)
  return CF_M.map((m) => {
    const v = m[4](o.x), s = cfStat(g[0], g[1], m[0], band);
    if (v == null || !Number.isFinite(v) || s.med == null) return { m, v, s };
    const below = s.a.filter((q) => q < v).length, same = s.a.filter((q) => q === v).length;
    const pct = ((below + same / 2) / s.a.length) * 100, diff = v - s.med, out = v < s.lo || v > s.hi;
    const rev = o.x.rev, won = m[3] === '%' && !['debtr', 'cr', 'growth', 'roe', 'roic'].includes(m[0]) ? (diff / 100) * rev : m[3] === '일' ? (diff / 365) * rev : null;
    return { m, v, s, pct, diff, out, won, bad: m[5] !== 0 && Math.sign(diff) !== m[5] && out, good: m[5] !== 0 && Math.sign(diff) === m[5] && out };
  });
}
const cfAsk = (r) => (r.diff > 0 ? r.m[7] : r.m[8]);
const cfTop = (rows) => rows.filter((r) => r.out && cfAsk(r)).sort((a, b) => (b.bad ? 1 : 0) - (a.bad ? 1 : 0) || Math.abs(b.pct - 50) - Math.abs(a.pct - 50) || Math.abs(b.won || 0) - Math.abs(a.won || 0)).slice(0, 8);
const cfWon = (v) => (v == null || !Number.isFinite(v) ? '-' : `${v > 0 ? '+' : ''}${vaNum(Math.abs(v) >= 10 ? Math.round(v) : +v.toFixed(1), Math.abs(v) >= 10 ? 0 : 1)}억`);
const cfPos = (r) => { if (r.pct == null) return '-'; const p = Math.min(98, Math.max(2, r.pct)), t = r.pct >= 50 ? `높은 쪽 ${Math.max(1, Math.round(100 - r.pct))}%` : `낮은 쪽 ${Math.max(1, Math.round(r.pct))}%`; return `<span class="rcmp-pos" title="${esc(`업종 ${vaNum(r.s.n)}곳 가운데 ${t}. 회색 칸은 25～75%`)}"><i style="left:${p.toFixed(1)}%" class="${r.bad ? 'bad' : ''}"></i></span><small>${t}</small>`; };
const cfAskText = (o, g, rows) => cfTop(rows).map((r, i) => `${i + 1}. ${r.m[1]} ${cfFmt(r.m, r.v)}(${g[0] === 'all' ? '상장사' : `${sfName(g[1])} 상장사`} 중앙값 ${cfFmt(r.m, r.s.med)}): ${cfAsk(r)}`).join('\n');

function cfSrc(o) { // 이 회사 숫자의 출처 한 줄
  const x = o.x, fs = { CFS: '연결', OFS: '별도' }[x.fs] || '';
  if (o.t === 'list') return `${esc(String(x.end || '').slice(0, 4))}년 ${fs}, 사업보고서`;
  if (o.t === 'priv') return `${esc(String(x.fy || ''))}년 ${fs}, <a href="https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${encodeURIComponent(x.rcept || '')}" target="_blank" rel="noopener">감사보고서</a>`;
  return o.t === 'my' ? `직접 입력${x.y ? `, ${esc(x.y)}년` : ''}${x.by ? `, ${esc(x.by)} ${esc(String(x.at || '').slice(5, 10).replace('-', '/'))}` : ''}` : '저장 전';
}
function cfForm(o) {
  const x = o.x, f = ([k, l]) => `<label class="rcmp-f"><span>${l}</span><input type="text" inputmode="decimal" data-cf-in="${k}" value="${x[k] == null ? '' : esc(vaNum(x[k], Number.isInteger(+x[k]) ? 0 : 1))}"></label>`;
  return `<details class="rcmp-form"${vaS.sf.cmp.form || o.t === 'new' ? ' open' : ''}><summary>재무 숫자 고치기 <span class="meta">단위 억원</span></summary>
    <div class="rcmp-fr"><label class="rcmp-f"><span>회사 이름</span><input type="text" data-cf-in="name" value="${esc(o.name)}"></label><label class="rcmp-f"><span>결산 연도</span><input type="text" inputmode="numeric" data-cf-in="y" value="${esc(String(x.y || x.fy || String(x.end || '').slice(0, 4) || ''))}"></label></div>
    ${CF_IN.map(([t, fs]) => `<h4>${t}</h4><div class="rcmp-fr">${fs.map(f).join('')}</div>`).join('')}
    <div class="rcmp-act"><button type="button" class="btn primary sm" data-cf-save>저장</button>${o.t === 'my' ? '<button type="button" class="btn sm" data-cf-del>저장한 숫자 지우기</button>' : ''}<span class="meta">저장하면 세 분이 같이 봅니다</span></div></details>`;
}

function cfCmp() { // 회사 비교 화면
  const d = vaS.cfd, c = vaS.sf.cmp;
  if (!d || !vaS.sfd) return `<div class="card"><div class="empty">${esc(vaS.cfErr || vaS.sfErr || '재무비율 자료가 아직 없습니다.')}</div></div>`;
  const all = cfCos(), o = cfPick(), g = cfGrpOf(o);
  const opt = (a) => a.map((q) => `<option value="${esc(q)}"></option>`).join('');
  const pick = `<div class="rcmp-pick"><label class="rcmp-f w"><span>회사</span><input type="text" list="cf-cos" data-cf-co value="${esc(o && o.t !== 'new' ? o.name : '')}" placeholder="회사 이름"></label>
    <datalist id="cf-cos">${opt([...new Set(all.map((q) => q.name))])}</datalist>
    <label class="rcmp-f w"><span>비교 업종</span><input type="text" list="cf-inds" data-cf-ind value="${esc(cfGLabel(g))}"></label><datalist id="cf-inds">${opt(cfGroups().map(cfGLabel))}</datalist>
    <button type="button" class="btn sm" data-cf-new>직접 입력</button></div>`;
  const quick = (d.priv || []).filter((p) => p.pipe).map((p) => p.name);
  const chips = quick.length ? `<div class="rcmp-chips"><span class="va-lab">파이프라인</span>${quick.map((n) => `<button type="button" data-cf-go="${esc(n)}" class="${o && cfKey(o.name) === cfKey(n) ? 'on' : ''}">${esc(n)}</button>`).join('')}</div>` : '';
  if (!o) return vaSec('회사 비교', '', `${pick}${chips}<div class="empty">회사를 고르면 업종 상장사와 재무를 맞춰 봅니다.</div>`, 'sf');
  const near = o.x.rev > 0 ? [o.x.rev / 3, o.x.rev * 3] : null, nN = near ? cfPool(g[0], g[1], near).length : 0, canN = nN >= 8, band = c.sz === 'near' && canN ? near : null;
  const pool = cfPool(g[0], g[1], band).length, rows = cfRows(o, g, band), top = cfTop(rows);
  const szSeg = near ? sfSegCf('sz', [['all', '모든 회사'], ['near', `매출 비슷한 회사 ${vaNum(nN)}곳`, !canN]], band ? 'near' : 'all') : '';
  const line = `<div class="rcmp-line"><b>${esc(o.name || '새 회사')}</b><span class="meta">${cfSrc(o)}${o.x.rev != null ? `, 매출 ${vaNum(Math.round(o.x.rev))}억` : ''}</span>${szSeg}</div>`;
  const th = (a) => `<thead><tr>${a.map((t, i) => `<th${i ? '' : ' class="st"'}>${t}</th>`).join('')}</tr></thead>`;
  const gm = g[0] === 'all' ? '상장사 중앙값' : '업종 중앙값';
  const tr = (r, ask) => `<tr><td class="st" title="${esc(r.m[6])}"><b>${r.m[1]}</b></td><td data-l="회사">${cfFmt(r.m, r.v)}</td><td data-l="중앙값">${cfFmt(r.m, r.s.med)}</td><td data-l="차이" class="${r.bad ? 'rcmp-bad' : ''}">${r.diff == null ? '-' : cfFmt(r.m, r.diff, true)}</td><td data-l="금액 차이">${cfWon(r.won)}</td><td class="rcmp-pc">${cfPos(r)}</td>${ask ? `<td class="rcmp-ask">${esc(cfAsk(r))}</td>` : ''}</tr>`;
  const none = o.x.rev > 0 ? '업종 상장사의 가운데 절반(25～75%)을 벗어난 항목이 없습니다.' : '매출을 넣으면 비교가 시작됩니다.';
  const warn = o.x.eq != null && o.x.eq <= 0 ? '<p class="rcmp-note">자본이 0 이하(완전자본잠식)라 부채비율과 ROE는 비웠습니다.</p>' : '';
  const t1 = top.length ? `<div class="mk-scroll"><table class="mk-tbl rcmp-tbl ask">${th(['지표', '회사', gm, '차이', '금액 차이', '업종 안 위치', '물어볼 것'])}<tbody>${top.map((r) => tr(r, true)).join('')}</tbody></table></div>` : `<div class="empty">${none}</div>`;
  const t2 = CF_PV.map(([p, t]) => { const xs = rows.filter((r) => r.m[2] === p && r.v != null); return xs.length ? `<tr class="rcmp-gh"><td colspan="6">${p === 'pl' ? '성장과 이익률' : t}</td></tr>${xs.map((r) => tr(r)).join('')}` : ''; }).join('');
  return vaSec(`회사 비교 <span class="meta">${esc(cfGLabel(g))} ${vaNum(pool)}곳, ${esc(String(d.fy))}년 결산</span>`, '', `${pick}${chips}${line}${warn}`, 'sf')
    + vaSec('차이가 큰 항목', top.length ? '<button type="button" class="btn sm" data-cf-copy>질문 복사</button>' : '', t1, 'sf')
    + vaSec('전체 지표', '', `${t2 ? `<div class="mk-scroll"><table class="mk-tbl rcmp-tbl">${th(['지표', '회사', gm, '차이', '금액 차이', '업종 안 위치'])}<tbody>${t2}</tbody></table></div>` : ''}${cfForm(o)}`, 'sf');
}
const sfSegCf = (key, opts, cur) => `<div class="mk-seg">${opts.map(([v, l, off]) => `<button type="button" data-cf-seg="${key}" data-v="${v}" class="${cur === v ? 'on' : ''}"${off ? ' disabled title="8곳보다 적어 비교하지 않음"' : ''}>${esc(l)}</button>`).join('')}</div>`;

const cfNum = (s) => { const t = String(s).replace(/[,\s억명]/g, '').replace(/^[△▲(]([\d.]+)\)?$/, '-$1'); return t === '' || !Number.isFinite(+t) ? null : +t; };
function cfFromForm(host) { // 입력 칸 → 값
  const v = {};
  host.querySelectorAll('[data-cf-in]').forEach((el) => { const k = el.dataset.cfIn; if (k === 'name' || k === 'y') { v[k] = el.value.trim(); return; } const n = cfNum(el.value); if (n != null) v[k] = n; });
  return v;
}
function cfUrl() { // 비교하는 회사를 주소에(#valuation/sf?cmp=이름). 복사해 보내면 같은 비교가 열림
  if (vaS.sf.mode !== 'cmp') return '';
  const c = vaS.sf.cmp, n = c.isNew ? '' : cfPick()?.name || c.name || '';
  return `cmp=${encodeURIComponent(n)}`;
}
function cfReadUrl() { // 주소에 cmp 가 있으면 회사 비교로 엶
  const p = new URLSearchParams(location.hash.split('?')[1] || '');
  if (!p.has('cmp')) return;
  const n = p.get('cmp'), c = vaS.sf.cmp;
  vaS.sf.mode = 'cmp';
  if (n && cfKey(n) !== cfKey(c.name)) vaS.sf.cmp = { name: n, sz: c.sz };
}
async function cfSave(host, del) {
  const v = cfFromForm(host), o = cfPick(), name = v.name || o?.name || '';
  if (!name) { toast('회사 이름을 넣어 주세요'); return; }
  if (!del && !(v.rev > 0)) { toast('매출을 넣어 주세요'); return; }
  if (del && !confirm(`${name}에 저장한 숫자를 지울까요?`)) return;
  await cfLoadMy(); // 다른 분이 그사이 저장했을 수 있어 새로 읽고 합침
  if (vaS.cfMy.err) { toast(`저장하지 못했습니다. ${vaS.cfMy.err}`); return; }
  const keep = vaS.cfMy.items.filter((q) => cfKey(q.name) !== cfKey(name) && !(o?.t === 'my' && cfKey(q.name) === cfKey(o.name)));
  const g = cfGrpOf(o), who = (typeof ppMe === 'function' ? ppMe() : '') || '';
  const items = del ? keep : [{ ...v, name, ind: g[0] === 'all' ? null : g, by: who, at: new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 16) }, ...keep];
  try {
    vaS.cfMy.v = await STORE.writeText(CF_MY, JSON.stringify({ items }, null, 1), vaS.cfMy.v, 'application/json; charset=utf-8');
    vaS.cfMy.items = items; vaS.sf.cmp = { name, ind: del ? null : g, sz: vaS.sf.cmp.sz };
    toast(del ? '지웠습니다' : '저장했습니다'); vaDraw(); vaUrl();
  } catch (e) { toast(`저장하지 못했습니다. ${e.message}`); }
}
function cfBind(host) {
  const set = (c) => { vaS.sf.cmp = c; vaDraw(); vaUrl(); };
  host.addEventListener('click', (e) => {
    if (vaS.vt !== 'sf') return;
    const c = vaS.sf.cmp, md = e.target.closest('[data-cf-mode]');
    if (md) { vaS.sf.mode = md.dataset.cfMode; vaDraw(); vaUrl(); host.querySelector(`[data-cf-mode="${vaS.sf.mode}"]`)?.focus({ preventScroll: true }); return; }
    const go = e.target.closest('[data-cf-go]');
    if (go) { set({ name: go.dataset.cfGo, sz: c.sz }); return; }
    const sg = e.target.closest('[data-cf-seg]');
    if (sg) { c[sg.dataset.cfSeg] = sg.dataset.v; vaDraw(); return; }
    if (e.target.closest('[data-cf-new]')) { set({ isNew: true, v: {}, name: '', ind: c.ind, sz: c.sz }); host.querySelector('[data-cf-in="name"]')?.focus(); return; }
    if (e.target.closest('[data-cf-save]')) { cfSave(host, false); return; }
    if (e.target.closest('[data-cf-del]')) { cfSave(host, true); return; }
    if (e.target.closest('[data-cf-copy]')) {
      const o = cfPick(), g = cfGrpOf(o), near = [o.x.rev / 3, o.x.rev * 3], band = c.sz === 'near' && cfPool(g[0], g[1], near).length >= 8 ? near : null;
      navigator.clipboard.writeText(cfAskText(o, g, cfRows(o, g, band))).then(() => toast('질문을 복사했습니다'), () => toast('복사하지 못했습니다'));
    }
  });
  host.addEventListener('change', (e) => {
    if (vaS.vt !== 'sf' || vaS.sf.mode !== 'cmp') return;
    const c = vaS.sf.cmp, t = e.target;
    if (t.matches('[data-cf-co]')) {
      const n = t.value.trim();
      if (!n) { set({ sz: c.sz }); return; }
      if (cfCos().some((o) => cfKey(o.name) === cfKey(n) || o.code === n)) set({ name: n, sz: c.sz }); else toast(`'${n}' 자료가 없습니다. 직접 입력으로 넣을 수 있습니다`);
    } else if (t.matches('[data-cf-ind]')) {
      const g = cfGroups().find((q) => cfGLabel(q) === t.value.trim()) || cfGroups().find((q) => q[1] === t.value.trim());
      if (g) { c.ind = g; vaDraw(); } else { toast('목록에 있는 업종을 골라 주세요'); t.value = cfGLabel(cfGrpOf(cfPick())); }
    } else if (t.matches('[data-cf-in]')) { // 저장 전에도 바로 다시 계산. 저장하지 않은 숫자는 이 화면에만
      const v = cfFromForm(host), g = cfGrpOf(cfPick()), k = t.dataset.cfIn;
      vaS.sf.cmp = { isNew: true, v: { ...v, ind: g }, name: v.name, ind: g, sz: c.sz, form: true }; vaDraw();
      const fs = [...host.querySelectorAll('[data-cf-in]')], i = fs.findIndex((q) => q.dataset.cfIn === k); fs[i + 1]?.focus({ preventScroll: true });
    }
  });
  host.addEventListener('focusin', (e) => { if (e.target.matches?.('[data-cf-co], [data-cf-ind]')) e.target.select(); });
  host.addEventListener('toggle', (e) => { if (e.target.matches?.('.rcmp-form')) vaS.sf.cmp.form = e.target.open; }, true);
}
