/* 가치평가 › 평가 결과 › 상장 밸류 '엑셀' 받기(2026-12-30). 화면에서 바꾼 값까지 담아 수식이 살아 있는 엑셀을 만든다.
   앞의 일곱 시트는 05. 딜소싱\_자동화\가치평가\ipoval\excel.py write()와 칸, 수식, 표시 형식이 같음. 다른 곳은 1_요약의 줄 순서(시가총액 먼저)와 5_평가가액 B20 이름뿐.
   한쪽을 고치면 다른 쪽도 볼 것. 대조: works\_ipo_xlsx_test.mjs, _ipo_xlsx_test.py
   수식 칸에는 계산된 값도 같이 넣어 폰 미리보기처럼 다시 계산하지 않는 곳에서도 보임.
   뒤에 8_시나리오(한 회사에 시나리오가 둘 이상일 때), 9_상장후주가(주가 자료가 있을 때)를 값으로 붙임.
   IPOX.sheets(inp, r, extra) → 시트 목록, IPOX.book(CFB, sheets) → xlsx 바이트. 화면과 붙는 곳은 valuation_ipo.js ipXlsx */
const IPOX = (() => {
  const NOTE = '당사 추정 상장 밸류, 공모가 아님';
  const WON = '#,##0', MULT = '0.00', PCT = '0.00%', CNT = '#,##0', W2 = '#,##0.00';
  const TRACK = { kosdaq_general: '코스닥 일반', kosdaq_tech: '코스닥 기술특례', kospi: '유가증권', kosdaq_tech_foreign: '코스닥 외국기업 기술특례(기본값은 기술특례 묶음)' };
  const isN = (v) => typeof v === 'number' && Number.isFinite(v);
  const col = (c) => String.fromCharCode(64 + c); // 시트마다 26칸 안
  const down = (x) => Math.trunc(x + (x >= 0 ? 1e-9 : -1e-9)); // 엑셀 ROUNDDOWN(x, 0). 엔진 floorUnit과 같은 여유
  const rnd = (x) => (x >= 0 ? Math.floor(x + 0.5) : -Math.floor(-x + 0.5));
  const F = (f, v) => ({ f, v }); // 수식과 계산된 값

  class Sheet {
    constructor(name) { this.name = name; this.cells = []; this.widths = []; this.dv = []; }
    set(r, c, v, st = {}) {
      if (v == null && !st.keep) return;
      const i = this.cells.findIndex((x) => x.r === r && x.c === c), o = { r, c, v: v ?? null, st };
      if (i < 0) this.cells.push(o); else this.cells[i] = o;
    }
    top(t, sub) { this.set(1, 1, t, { font: 't' }); this.set(2, 1, NOTE, { font: 'red' }); if (sub) this.set(3, 1, sub, { font: 'note' }); }
    head(r, labs) { labs.forEach((l, i) => this.set(r, i + 1, l, { font: 'b', line: 1 })); }
    row(r, lab, v, fmt, o = {}) {
      this.set(r, 1, lab, { font: o.bold ? 'b' : '' });
      this.set(r, 2, v, { fmt, font: o.inp ? 'in' : o.bold ? 'b' : '', keep: 1 });
      if (o.note) this.set(r, 3, o.note, { font: 'note' });
    }
  }

  function sheets(inp, r, extra = {}) {
    const names = [], nm = (n, s, rr, c = 2) => names.push([n, `'${s.name}'!$${col(c)}$${rr}`]);
    const method = r.method, ml = IPOV.METRIC_LABEL[method], src = r.ref?.sources || {}, du = r.defaults_used || {}, band = inp.band || {};
    const N = r.shares_applied, V = r.per_share_value, M = r.metric_value, B = r.band, sh = r.shares, POST = r.shares_post_basic, st = r.peer_stats || {}, nz = (v) => (isN(v) ? v : '');
    const [s1, s2, s3, s4, s5, s6, s7] = ['1_요약', '2_비교회사', '3_적용이익', '4_주식수', '5_평가가액', '6_할인율과밴드', '7_참고'].map((n) => new Sheet(n));

    // ── 2. 비교회사와 배수
    const peers = r.peers?.length ? r.peers : [{ name: null, code: null, mult: null, use: false, reason: null }];
    const r0 = 6, r1 = r0 + peers.length - 1, E = `I${r0}:I${r1}`;
    const byF = (p) => [p.price, p.shares, p.metric, p.mult].every(isN) && !!p.metric && !!p.mult && Math.abs(p.price * p.shares / p.metric / p.mult - 1) <= 1e-9;
    const nF = peers.filter(byF).length;
    s2.top(`2. 비교회사와 ${method}`, `기준일 ${r.base_date}. 대표값은 반올림 전 배수의 산술평균(신고서 방식), 중앙값은 참고${nF ? `. 시가총액 = 기준주가 × 상장주식수, 배수 = 시가총액 ÷ 이익(수식 ${nF}곳)` : ''}`);
    s2.head(5, ['회사', '종목코드', '기준주가(원)', '상장주식수(주)', '시가총액(원)', method === 'PER' ? `LTM ${ml}(원)` : `${ml}(원)`, `${method}(배)`, '적용(예/아니오)', '평균에 넣는 배수', '사유, 출처']);
    const pv = peers.map((p, i) => { // 줄마다 평균에 넣는 배수(없으면 null)
      const rr = r0 + i, f = byF(p), g = f ? p.price * p.shares / p.metric : p.mult;
      s2.set(rr, 1, p.name, { font: 'in' }); s2.set(rr, 2, p.code, { font: 'in' });
      if (f) {
        s2.set(rr, 3, p.price, { font: 'in', fmt: W2 }); s2.set(rr, 4, p.shares, { font: 'in', fmt: CNT }); s2.set(rr, 6, p.metric, { font: 'in', fmt: WON });
        s2.set(rr, 5, F(`C${rr}*D${rr}`, p.price * p.shares), { fmt: WON });
        s2.set(rr, 7, F(`IFERROR(E${rr}/F${rr},"")`, g), { fmt: MULT });
      } else s2.set(rr, 7, p.mult, { font: 'in', fmt: MULT });
      s2.set(rr, 8, p.use ? '예' : '아니오', { font: 'in' });
      const v = p.use && isN(g) ? g : null;
      s2.set(rr, 9, F(`IF(AND(H${rr}="예",ISNUMBER(G${rr})),G${rr},"")`, v ?? ''), { fmt: MULT });
      s2.set(rr, 10, p.reason);
      return v;
    });
    s2.dv.push([`H${r0}:H${r1}`, '"예,아니오"']);
    const used = pv.filter(isN), q = r1 + 2, ovr = isN(inp.peer_mult) ? inp.peer_mult : null;
    s2.row(q, '산술평균(적용 피어)', F(`IFERROR(AVERAGE(${E}),"")`, nz(st.mean)), MULT, { bold: 1 }); nm('P_MEAN', s2, q);
    s2.row(q + 1, '중앙값(참고, 우리 방식)', F(`IFERROR(MEDIAN(${E}),"")`, nz(st.median)), MULT); nm('P_MED', s2, q + 1);
    s2.row(q + 2, '적용 피어 수', F(`COUNT(${E})`, used.length), '0'); nm('P_N', s2, q + 2);
    s2.row(q + 3, '최대', F(`IF(P_N>0,MAX(${E}),"")`, used.length ? Math.max(...used) : ''), MULT);
    s2.row(q + 4, '최소', F(`IF(P_N>0,MIN(${E}),"")`, used.length ? Math.min(...used) : ''), MULT);
    s2.row(q + 5, '입력 적용 배수(peer_mult, 비면 평균)', ovr, MULT, { inp: 1, note: ovr === null ? '신고서에 적힌 적용 배수를 그대로 쓸 때만' : r.mult_source }); nm('P_OVR', s2, q + 5);
    s2.row(q + 6, '적용 배수', F('IF(ISNUMBER(P_OVR),P_OVR,P_MEAN)', r.applied_mult), MULT, { bold: 1 }); nm('MULT', s2, q + 6);
    s2.widths = [26, 12, 14, 16, 20, 20, 12, 14, 16, 70];

    // ── 3. 적용 이익
    const mt = r.metric;
    s3.top(`3. 적용 ${ml}`, '추정이면 해마다 ÷ (1 + 현가 할인율)^n 한 뒤 단순평균(신고서 방식). n은 기준 분기말에서 적용 연도 말까지 0.25년 단위');
    if (mt.kind === 'actual') {
      s3.row(5, '구분', mt.is_estimate ? '실적(우리 추정 이익)' : '실적');
      s3.row(6, `적용 ${ml}(원)`, M, WON, { inp: 1, note: inp.metric?.label }); nm('METRIC', s3, 6);
    } else {
      s3.row(5, '구분', '추정 이익 현재가치');
      s3.row(6, '현가 할인율(연)', mt.pv_rate, PCT, { inp: 1, note: 'pv_rate' in du ? '기본값(ipo_val.json)' : null }); nm('PV_RATE', s3, 6);
      const byT = (f) => isN(f.tax) && isN(f.pretax) && Math.abs(f.pretax - f.tax - f.value) < 0.5, tx = mt.rows.some(byT);
      s3.head(8, ['연도', `추정 ${ml}(원)`, '할인기간 n(년)', '현재가치(원)', tx ? '법인세(원)' : '법인세(원, 참고)', tx ? '세전이익(원)' : '세전이익(원, 참고)']);
      mt.rows.forEach((f, i) => {
        const rr = 9 + i, t = byT(f), val = t ? f.pretax - f.tax : f.value;
        s3.set(rr, 1, f.year, { font: 'in' });
        s3.set(rr, 2, t ? F(`F${rr}-E${rr}`, val) : val, { fmt: WON, font: t ? '' : 'in' });
        s3.set(rr, 3, f.n, { font: 'in', fmt: MULT });
        s3.set(rr, 4, F(`B${rr}/(1+PV_RATE)^C${rr}`, val / (1 + mt.pv_rate) ** f.n), { fmt: WON });
        s3.set(rr, 5, f.tax, { font: 'in', fmt: WON }); s3.set(rr, 6, f.pretax, { font: 'in', fmt: WON });
      });
      const e = 9 + mt.rows.length - 1;
      s3.row(e + 2, `적용 ${ml}(현재가치 평균, 원)`, F(`AVERAGE(D9:D${e})`, M), WON, { bold: 1 }); nm('METRIC', s3, e + 2);
      if (mt.pv_from) s3.row(e + 4, '할인기간 n 시작점(자동 n에 씀)', mt.pv_from, null, { note: { filing_date: `가상 신고일 ${r.filing_date}에 공시가 끝난 최근 분기말`, base_date: `평가기준일 ${r.base_date}에 공시가 끝난 최근 분기말`, pv_from: '입력 pv_from' }[mt.pv_from_src] });
      if (r.filing_date) s3.row(e + 5, '가상 신고일(filing_date)', r.filing_date, null, { inp: 1, note: '비교회사 시세 기준일과 별개' });
    }
    s3.widths = [30, 20, 16, 20, 18, 18];

    // ── 4. 적용 주식수
    const K = IPOV.SHARE_KEYS, od = r.offer_dilution, ua = r.underwriter_auto, e4 = 6 + K.length - 1, SN = { existing: 'SH_EXIST', new: 'SH_NEW', underwriter: 'SH_UW' };
    s4.top('4. 적용 주식수', '신고서 제출일 현재 발행주식 + 공모 신주 + 상장주선인 의무인수분 + 희석 가능 주식');
    s4.head(5, ['구분', '주식수(주)']);
    K.forEach((k, i) => { s4.row(6 + i, IPOV.SHARE_LABEL[k], sh[k], CNT, { inp: 1 }); if (SN[k]) nm(SN[k], s4, 6 + i); });
    s4.row(e4 + 1, '적용 주식수', F(`SUM(B6:B${e4})`, N), CNT, { bold: 1 }); nm('SH_N', s4, e4 + 1);
    s4.row(e4 + 3, '공모 후 발행주식수(희석 제외)', F('SH_EXIST+SH_NEW+SH_UW', POST), CNT, { note: '밴드별 상장 시가총액에 씀' }); nm('SH_POST', s4, e4 + 3);
    s4.row(e4 + 4, '구주매출 주식수(적용 주식수에 안 넣음)', sh.old_sale, CNT, { inp: 1 }); nm('SH_OLD', s4, e4 + 4);
    let k4 = e4 + 6;
    if (od) {
      s4.set(k4, 1, '공모 신주 계산', { font: 'b' });
      s4.row(k4 + 1, '공모 희석률(공모 신주 ÷ (기발행 + 공모 신주))', od.rate, PCT, { inp: 1, note: '공모 후 기준, 의무인수분과 희석 주식 제외' }); nm('OFFER_DIL', s4, k4 + 1);
      s4.set(7, 2, F('ROUND(SH_EXIST*OFFER_DIL/(1-OFFER_DIL),0)', sh.new), { fmt: CNT });
      s4.set(7, 3, '기발행 × 희석률 ÷ (1 − 희석률), 반올림', { font: 'note' });
      k4 += 3;
    }
    if (ua) {
      const lo = ua.price_basis === 'lo', pl = lo ? '밴드 하단' : '밴드 상단', off = ua.base === 'offer', base = off ? sh.new + sh.old_sale : sh.new, side = band[ua.price_basis];
      const byR = down(base * ua.rate), byC = isN(ua.price) && ua.price > 0 && ua.cap > 0 ? down(ua.cap / ua.price) : byR;
      s4.set(k4, 1, '상장주선인 의무인수분 계산', { font: 'b' }); s4.set(k4, 3, ua.note, { font: 'note' });
      s4.row(k4 + 1, '의무인수 비율', ua.rate, PCT, { inp: 1 }); nm('UW_RATE', s4, k4 + 1);
      s4.row(k4 + 2, '의무인수 한도 금액(원)', ua.cap, WON, { inp: 1 }); nm('UW_CAP', s4, k4 + 2);
      s4.row(k4 + 3, off ? '공모주식(신주 + 구주매출)' : '공모주식(신주)', F(off ? 'SH_NEW+SH_OLD' : 'SH_NEW', base), CNT); nm('UW_BASE', s4, k4 + 3);
      s4.row(k4 + 4, '비율로 계산한 주식수(내림)', F('ROUNDDOWN(UW_BASE*UW_RATE,0)', byR), CNT); nm('UW_BY_RATE', s4, k4 + 4);
      if (isN(side)) s4.row(k4 + 5, `한도 계산 가격(${pl}, 원)`, F(lo ? 'BAND_LO_IN' : 'BAND_HI_IN', side), WON, { note: '입력 밴드' });
      else s4.row(k4 + 5, `한도 계산 가격(${pl} 수렴값, 원)`, ua.price, WON, { inp: 1, note: `${pl}이 주식수에 달려 순환하므로 반복 수렴값(${ua.iter}회)을 값으로 넣음. 아래 확인 칸이 0이어야 함` });
      nm('UW_PRICE', s4, k4 + 5);
      s4.row(k4 + 6, '한도로 계산한 주식수(내림)', F('IF(AND(ISNUMBER(UW_PRICE),UW_PRICE>0,UW_CAP>0),ROUNDDOWN(UW_CAP/UW_PRICE,0),UW_BY_RATE)', byC), CNT); nm('UW_BY_CAP', s4, k4 + 6);
      s4.row(k4 + 7, `확인: ${pl} − 한도 계산 가격(0이어야 함)`, F(`IF(ISNUMBER(UW_PRICE),${lo ? 'BAND_LO' : 'BAND_HI'}-UW_PRICE,"")`, isN(ua.price) ? B[lo ? 'lo' : 'hi'] - ua.price : ''), WON);
      s4.set(8, 2, F('IF(OR(UW_RATE=0,UW_CAP=0),0,MIN(UW_BY_RATE,UW_BY_CAP))', sh.underwriter), { fmt: CNT });
      s4.set(8, 3, 'Min(공모주식 × 비율, 한도 금액 ÷ 가격), 각각 내림', { font: 'note' });
    }
    s4.widths = [44, 18, 80];

    // ── 5. 주당 평가가액
    const br = inp.bridge || {}, inf = br.inflow || {}, ev = method === 'EV/EBITDA', nd = ev ? r.bridge.net_debt : br.net_debt || 0, nci = ev ? r.bridge.nci : br.nci || 0, adj0 = ev ? 0 - nd - nci : 0;
    const iNew = Math.trunc(inf.new_shares || 0), iUw = !!inf.include_underwriter, iSh = (iNew > 0 ? iNew : sh.new) + (iUw ? sh.underwriter : 0), iOv = isN(inf.amount_override) ? inf.amount_override : null;
    const dl = r.disc_input.lo, unit = B.unit, circ = r.inflow.mode === 'add' && iOv === null && !isN(band.lo);
    const loRaw = circ ? (1 - dl) * (r.bridge.base + adj0) / (N - (1 - dl) * iSh) : '', bloInf = isN(band.lo) ? band.lo : circ ? down(loRaw / unit) * unit : '';
    s5.top('5. 주당 평가가액', IPOV.FORMULA[method]);
    s5.row(5, '평가방법', method, null, { inp: 1 }); nm('METHOD', s5, 5);
    s5.row(6, `적용 ${ml}(원)`, F('METRIC', M), WON);
    s5.row(7, `적용 ${method}(배)`, F('MULT', r.applied_mult), MULT);
    s5.row(8, `${ml} × 배수(원)`, F('METRIC*MULT', r.bridge.base), WON); nm('BASE', s5, 8);
    s5.row(9, '순차입금(원, EV/EBITDA만)', nd, WON, { inp: 1 }); nm('ND', s5, 9);
    s5.row(10, '비지배지분(원, EV/EBITDA만)', nci, WON, { inp: 1 }); nm('NCI', s5, 10);
    s5.row(11, '(−) 순차입금과 비지배지분(원)', F('IF(METHOD="EV/EBITDA",-ND-NCI,0)', adj0), WON); nm('ADJ0', s5, 11);
    s5.row(12, '유입 자금 방식(add, in_net_debt, none)', r.inflow.mode, null, { inp: 1, note: 'add만 더함. in_net_debt는 순차입금 입력에 이미 들어 있다는 뜻' }); nm('MODE', s5, 12);
    s5.row(13, '유입 대상 신주(비면 공모 신주)', iNew, CNT, { inp: 1 }); nm('INF_NEW', s5, 13);
    s5.row(14, '의무인수분 포함(예/아니오)', iUw ? '예' : '아니오', null, { inp: 1 }); nm('INF_UW', s5, 14);
    s5.dv.push(['B5', '"PER,EV/EBITDA,PSR,PBR"'], ['B12', '"add,in_net_debt,none"'], ['B14', '"예,아니오"']);
    s5.row(15, '유입 대상 주식수', F('IF(INF_NEW>0,INF_NEW,SH_NEW)+IF(INF_UW="예",SH_UW,0)', iSh), CNT); nm('INF_SH', s5, 15);
    s5.row(16, '입력 유입 금액(비면 계산)', iOv, WON, { inp: 1 }); nm('INF_OVR', s5, 16);
    s5.row(17, '순환 계산 밴드 하단(내림 전)', F('IF(AND(MODE="add",NOT(ISNUMBER(INF_OVR)),NOT(ISNUMBER(BAND_LO_IN))),(1-DLO)*(BASE+ADJ0)/(SH_N-(1-DLO)*INF_SH),"")', loRaw), W2,
      { note: '하단 = (1 − 하단 할인율) × 유입 전 주주가치 ÷ (적용 주식수 − (1 − 하단 할인율) × 유입 대상 주식수)' }); nm('LO_RAW', s5, 17);
    s5.row(18, '유입 자금에 쓰는 밴드 하단', F('IF(ISNUMBER(BAND_LO_IN),BAND_LO_IN,IF(ISNUMBER(LO_RAW),ROUNDDOWN(LO_RAW/UNIT,0)*UNIT,""))', bloInf), WON); nm('BLO_INF', s5, 18);
    s5.row(19, '(+) 공모 유입 자금(원)', F('IF(MODE<>"add",0,IF(ISNUMBER(INF_OVR),INF_OVR,BLO_INF*INF_SH))', r.bridge.inflow), WON); nm('INFLOW', s5, 19);
    s5.row(20, '주주가치(희석 포함, 원)', F('BASE+ADJ0+INFLOW', r.bridge.equity), WON, { bold: 1 }); nm('EQUITY', s5, 20);
    s5.row(21, '적용 주식수(주)', F('SH_N', N), CNT);
    s5.row(22, '주당 평가가액(반올림 전, 원)', F('EQUITY/SH_N', r.bridge.equity / N), W2); nm('V_RAW', s5, 22);
    s5.row(23, '주당 평가가액(원)', F('ROUND(V_RAW,0)', V), WON, { bold: 1 }); nm('V', s5, 23);
    s5.widths = [40, 22, 80];

    // ── 6. 할인율과 밴드
    const dn = `기본값: ipo_val.json(${src.defaults_generated}) ${src.defaults_scope} 트랙 중앙값`, dcLo = 1 - B.lo / V, dcHi = 1 - B.hi / V, OFF = sh.new + sh.old_sale;
    s6.top('6. 할인율과 희망 공모가 밴드', '밴드를 넣으면 할인율 역산, 안 넣으면 주당 평가가액 × (1 − 할인율)을 밴드 단위로 내림');
    s6.row(5, '밴드 단위(원)', unit, WON, { inp: 1 }); nm('UNIT', s6, 5);
    s6.row(6, '입력 할인율(하단가 기준)', dl, PCT, { inp: 1, note: 'discount_lo' in du ? dn : null }); nm('DLO', s6, 6);
    s6.row(7, '입력 할인율(상단가 기준)', r.disc_input.hi, PCT, { inp: 1, note: 'discount_hi' in du ? dn : null }); nm('DHI', s6, 7);
    s6.row(8, '입력 밴드 하단(원)', band.lo, WON, { inp: 1 }); nm('BAND_LO_IN', s6, 8);
    s6.row(9, '입력 밴드 상단(원)', band.hi, WON, { inp: 1 }); nm('BAND_HI_IN', s6, 9);
    s6.row(10, '주당 평가가액(원)', F('V', V), WON);
    s6.row(11, '밴드 하단(원)', F('IF(ISNUMBER(BAND_LO_IN),BAND_LO_IN,IF(ISNUMBER(LO_RAW),BLO_INF,ROUNDDOWN(V*(1-DLO)/UNIT,0)*UNIT))', B.lo), WON, { bold: 1 }); nm('BAND_LO', s6, 11);
    s6.row(12, '밴드 상단(원)', F('IF(ISNUMBER(BAND_HI_IN),BAND_HI_IN,ROUNDDOWN(V*(1-DHI)/UNIT,0)*UNIT)', B.hi), WON, { bold: 1 }); nm('BAND_HI', s6, 12);
    s6.row(13, '할인율(하단가 기준)', F('1-BAND_LO/V', dcLo), PCT, { bold: 1 }); nm('DISC_LO', s6, 13);
    s6.row(14, '할인율(상단가 기준)', F('1-BAND_HI/V', dcHi), PCT, { bold: 1 }); nm('DISC_HI', s6, 14);
    s6.row(15, '밴드 폭(상단 ÷ 하단 − 1)', F('BAND_HI/BAND_LO-1', B.hi / B.lo - 1), PCT);
    s6.head(17, ['밴드별 금액(원)', '하단', '상단']);
    [['공모 시가총액(적용 주식수, 희석 포함)', 'SH_N', 'MCAP', N], ['공모 시가총액(공모 후 발행주식수, 희석 제외)', 'SH_POST', 'MCAPB', POST], ['공모금액(신주 + 구주매출)', '(SH_NEW+SH_OLD)', 'OFFER', OFF],
      ['  신주분', 'SH_NEW', '', sh.new], ['  구주매출분', 'SH_OLD', '', sh.old_sale]].forEach(([lab, f, n, x], i) => {
      s6.set(18 + i, 1, lab);
      [[2, 'LO', B.lo], [3, 'HI', B.hi]].forEach(([c, t, b]) => { s6.set(18 + i, c, F(`BAND_${t}*${f}`, b * x), { fmt: WON }); if (n) nm(`${n}_${t}`, s6, 18 + i, c); });
    });
    s6.widths = [44, 22, 22, 60];

    // ── 7. 참고
    const adj = adj0 + r.bridge.inflow, ours = isN(st.median) ? rnd((M * st.median + adj) / N) : '', le = 12 + peers.length - 1, C7 = `C12:C${le}`, A7 = `A12:A${le}`, sum = used.reduce((a, b) => a + b, 0);
    s7.top('7. 참고(우리 방식, 한 곳씩 뺀 결과, 보수 줄, 기준일과 출처)', r.ref?.note);
    s7.row(5, '본 계산의 조정 합계(순차입금, 비지배지분, 유입 자금, 원)', F('ADJ0+INFLOW', adj), WON); nm('ADJ_REF', s7, 5);
    s7.row(7, '우리 방식 배수(피어 중앙값)', F('P_MED', nz(st.median)), MULT, { bold: 1 });
    s7.row(8, '우리 방식 주당 평가가액(원)', F('IF(ISNUMBER(P_MED),ROUND((METRIC*P_MED+ADJ_REF)/SH_N,0),"")', ours), WON, { bold: 1 }); nm('REF_OURS', s7, 8);
    s7.row(9, '본 계산 대비', F('IF(ISNUMBER(REF_OURS),REF_OURS/V-1,"")', ours === '' ? '' : ours / V - 1), PCT);
    s7.head(11, ['한 곳씩 뺀 결과: 뺀 회사', '남은 피어 평균 배수', '주당 평가가액(원)']);
    const loo = peers.map((p, i) => {
      const rr = 12 + i, pr = r0 + i, m = isN(pv[i]) && used.length >= 2 ? (sum - pv[i]) / (used.length - 1) : '', x = m === '' ? '' : rnd((M * m + adj) / N);
      s7.set(rr, 1, F(`'2_비교회사'!A${pr}`, p.name ?? 0));
      s7.set(rr, 2, F(`IF(AND(ISNUMBER('2_비교회사'!I${pr}),P_N>=2),(SUM('2_비교회사'!${E})-'2_비교회사'!I${pr})/(P_N-1),"")`, m), { fmt: MULT });
      s7.set(rr, 3, F(`IF(ISNUMBER(B${rr}),ROUND((METRIC*B${rr}+ADJ_REF)/SH_N,0),"")`, x), { fmt: WON });
      return { name: p.name, x };
    });
    const lx = loo.filter((a) => isN(a.x)), lmin = lx.length ? Math.min(...lx.map((a) => a.x)) : '', lmax = lx.length ? Math.max(...lx.map((a) => a.x)) : '';
    [['최소(원)', 'MIN', lmin], ['최대(원)', 'MAX', lmax]].forEach(([lab, f, v], i) => {
      const rr = le + 1 + i;
      s7.row(rr, lab, F(`IF(COUNT(${C7})>0,${f}(${C7}),"")`, v), WON); nm(`LOO_${f}`, s7, rr);
      s7.set(rr, 3, F(`IF(ISNUMBER(LOO_${f}),INDEX(${A7},MATCH(LOO_${f},${C7},0))&" 뺄 때","")`, v === '' ? '' : `${lx.find((a) => a.x === v).name ?? ''} 뺄 때`));
    });
    let k7 = le + 4, hv = null;
    const hc = r.ref?.haircut;
    if (hc) {
      hv = rnd((M * hc.haircut * r.applied_mult + adj) / N);
      const hb = (d) => down(hv * (1 - d) / unit) * unit;
      s7.set(k7, 1, '보수 줄(추정 이익 × haircut)', { font: 'b' });
      s7.row(k7 + 1, 'haircut', hc.haircut, PCT, { inp: 1, note: hc.note }); nm('HAIRCUT', s7, k7 + 1);
      s7.row(k7 + 2, `보수 적용 ${ml}(원)`, F('METRIC*HAIRCUT', M * hc.haircut), WON);
      s7.row(k7 + 3, '보수 주당 평가가액(원)', F('ROUND((METRIC*HAIRCUT*MULT+ADJ_REF)/SH_N,0)', hv), WON, { bold: 1 }); nm('HC_V', s7, k7 + 3);
      s7.row(k7 + 4, '보수 밴드 하단(본 계산 할인율, 원)', F('ROUNDDOWN(HC_V*(1-DISC_LO)/UNIT,0)*UNIT', hb(dcLo)), WON); nm('HC_LO', s7, k7 + 4);
      s7.row(k7 + 5, '보수 밴드 상단(본 계산 할인율, 원)', F('ROUNDDOWN(HC_V*(1-DISC_HI)/UNIT,0)*UNIT', hb(dcHi)), WON); nm('HC_HI', s7, k7 + 5);
      s7.row(k7 + 6, '본 계산 대비', F('HC_V/V-1', hv / V - 1), PCT);
      k7 += 8;
    }
    const p1 = (x) => (isN(x) ? `${(x * 100).toFixed(1)}%` : '-'), dd = src.defaults_disc || {}, iq = src.defaults_disc_iqr || {}, iqr = (a) => `${p1(a?.[0])}～${p1(a?.[1])}`;
    const info = [['평가기준일', src.base_date], ['기본값 원천', src.defaults_source], ['기본값 기준일(ipo_val.json generated)', src.defaults_generated],
      ['기본값 표본', `${TRACK[r.track] || r.track}, ${src.defaults_scope} ${src.defaults_n}건`], ['트랙 할인율 중앙값(하단가, 상단가)', `${p1(dd.lo)}, ${p1(dd.hi)}`],
      ['트랙 할인율 사분위(하단가 기준)', iqr(iq.lo)], ['트랙 할인율 사분위(상단가 기준)', iqr(iq.hi)],
      ['기본값으로 채운 입력', Object.entries(du).map(([k, v]) => `${k} ${v}`).join(', ') || '없음'], ['식의 근거', '상장 밸류 리서치 노트(2026-12-07) 2, 5절, 가치평가 로직 노트 28장']];
    s7.set(k7, 1, '기준일과 출처', { font: 'b' });
    info.forEach(([k, v], i) => { s7.set(k7 + 1 + i, 1, k); s7.set(k7 + 1 + i, 2, v); });
    const memo = (s, rr) => {
      s.set(rr, 1, '점검 메모', { font: 'b' });
      (r.warnings?.length ? r.warnings : [{ level: '', msg: '없음' }]).forEach((w, i) => { s.set(rr + 1 + i, 1, w.level || null); s.set(rr + 1 + i, 2, w.msg); });
    };
    memo(s7, k7 + info.length + 2);
    s7.widths = [46, 22, 60];

    // ── 1. 요약(시가총액 먼저)
    s1.top(`상장 밸류 추정: ${r.name}`, `평가기준일 ${r.base_date}${r.filing_date ? `, 가상 신고일 ${r.filing_date}` : ''}, ${TRACK[r.track] || r.track}, 상대가치법 ${method}${extra.changed ? '. 웍스 화면에서 바꾼 값으로 계산' : ''}`);
    s1.row(4, '산식', IPOV.FORMULA[method]);
    s1.head(6, ['항목', '값', '단위, 비고']);
    const S = [
      ['평가 시가총액(희석 제외)', 'V*SH_POST', V * POST, WON, '원, 주당 평가가액 × 공모 후 발행주식수', 1],
      ['공모 시가총액 하단(희석 제외)', 'MCAPB_LO', B.lo * POST, WON, '원, 밴드 × 공모 후 발행주식수', 1],
      ['공모 시가총액 상단(희석 제외)', 'MCAPB_HI', B.hi * POST, WON, '원', 1],
      ['할인율(하단가 기준)', 'DISC_LO', dcLo, PCT],
      ['할인율(상단가 기준)', 'DISC_HI', dcHi, PCT],
      [`적용 ${ml}`, 'METRIC', M, WON, `원${mt.kind === 'forecast' ? ', 추정 이익 현재가치 평균' : ', 실적'}`],
      [`적용 ${method}`, 'MULT', r.applied_mult, MULT, `배, ${r.mult_source}`],
      ['주주가치(희석 포함)', 'EQUITY', r.bridge.equity, WON, '원'],
      ['적용 주식수', 'SH_N', N, CNT, '주, 희석 포함'],
      ['주당 평가가액', 'V', V, WON, '원'],
      ['희망 공모가 밴드 하단', 'BAND_LO', B.lo, WON, '원'],
      ['희망 공모가 밴드 상단', 'BAND_HI', B.hi, WON, '원'],
      ['공모 시가총액 하단(희석 포함)', 'MCAP_LO', B.lo * N, WON, '원, 적용 주식수 기준'],
      ['공모 시가총액 상단(희석 포함)', 'MCAP_HI', B.hi * N, WON, '원'],
      ['공모금액 하단', 'OFFER_LO', B.lo * OFF, WON, '원, 신주 + 구주매출'],
      ['공모금액 상단', 'OFFER_HI', B.hi * OFF, WON, '원'],
      ['참고: 우리 방식(중앙값 배수) 주당', 'REF_OURS', ours, WON, '원'],
      ['참고: 한 곳씩 뺀 주당 최소', 'LOO_MIN', lmin, WON, '원'],
      ['참고: 한 곳씩 뺀 주당 최대', 'LOO_MAX', lmax, WON, '원'],
    ];
    if (hc) S.push(['참고: 보수 줄 주당(추정 이익 × haircut)', 'HC_V', hv, WON, '원']);
    S.forEach(([lab, f, v, fmt, note, bold], i) => s1.row(7 + i, lab, F(f, v), fmt, { bold, note }));
    memo(s1, 7 + S.length + 1);
    s1.widths = [40, 22, 60];

    const out = [s1, s2, s3, s4, s5, s6, s7];

    // ── 8. 시나리오 비교(값만). 항목이 줄, 시나리오가 칸
    const X = extra.scenarios || [];
    if (X.length > 1) {
      const s = new Sheet('8_시나리오'), post = (x) => x.r.shares_post_basic;
      s.top('8. 시나리오 비교', '값만 넣은 표. 1～7번 시트의 입력을 바꿔도 따라 바뀌지 않음');
      s.head(5, ['항목', ...X.map((x) => x.name)]);
      [['평가 시가총액(희석 제외, 원)', (x) => x.r.per_share_value * post(x), WON, 1], ['공모 시가총액 하단(희석 제외, 원)', (x) => x.r.band.lo * post(x), WON, 1], ['공모 시가총액 상단(희석 제외, 원)', (x) => x.r.band.hi * post(x), WON, 1],
        ['할인율(하단가 기준)', (x) => x.r.disc.lo, PCT], ['할인율(상단가 기준)', (x) => x.r.disc.hi, PCT], ['방법', (x) => x.r.method], ['이익 구분', (x) => (x.r.metric.kind === 'forecast' ? '추정' : '실적')],
        ['적용 이익(원)', (x) => x.r.metric_value, WON], ['적용 배수(배)', (x) => x.r.applied_mult, MULT], ['적용 주식수(희석 포함, 주)', (x) => x.r.shares_applied, CNT], ['공모 후 발행주식수(희석 제외, 주)', post, CNT],
        ['공모금액 하단(원)', (x) => x.r.offering?.lo?.total, WON], ['공모금액 상단(원)', (x) => x.r.offering?.hi?.total, WON], ['평가기준일', (x) => x.r.base_date], ['화면에서 바꾼 값', (x) => (x.changed ? '있음' : '없음')],
      ].forEach(([lab, f, fmt, b], i) => { const font = b ? 'b' : ''; s.set(6 + i, 1, lab, { font }); X.forEach((x, j) => s.set(6 + i, 2 + j, f(x), { fmt, font })); });
      s.widths = [40, ...X.map(() => 22)];
      out.push(s);
    }

    // ── 9. 유사기업 상장 후 주가(값, 중앙값만 수식)
    const A = extra.after;
    if (A?.rows?.length) {
      const s = new Sheet('9_상장후주가'), H = ['시초가', '1개월', '3개월', '6개월', '12개월', '24개월', '지금'], e = 6 + A.rows.length - 1;
      s.top('9. 유사기업 상장 후 주가', `공모가 대비 수익률, ${A.asof} 종가. 빈칸은 아직 그 시점이 안 됐거나 상장폐지로 값이 없는 곳`);
      s.head(5, ['회사', '종목코드', '상장일', '공모가(원)', ...H]);
      A.rows.forEach((x, i) => {
        [x.name, x.code, x.listed].forEach((v, j) => s.set(6 + i, 1 + j, v));
        s.set(6 + i, 4, x.offer, { fmt: WON });
        x.v.forEach((v, j) => s.set(6 + i, 5 + j, isN(v) ? v : null, { fmt: PCT }));
      });
      s.set(e + 1, 1, '중앙값', { font: 'b' });
      H.forEach((_, j) => {
        const v = A.rows.map((x) => x.v[j]).filter(isN).sort((a, b) => a - b), n = v.length, c = col(5 + j), R = `${c}6:${c}${e}`;
        s.set(e + 1, 5 + j, F(`IF(COUNT(${R})>0,MEDIAN(${R}),"")`, n ? (n % 2 ? v[n >> 1] : (v[n / 2 - 1] + v[n / 2]) / 2) : ''), { fmt: PCT, font: 'b' });
      });
      s.widths = [26, 12, 14, 14, ...H.map(() => 12)];
      out.push(s);
    }
    out.names = names;
    return out;
  }

  // ---------- 파일 쓰기(XLSX.CFB로 zip만 묶음)
  // eslint-disable-next-line no-control-regex
  const xe = (s) => String(s).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g, '').slice(0, 32000).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const FONT = { '': [10, 0], in: [10, 0, '0000FF'], b: [10, 1], t: [13, 1], note: [9, 0, '808080'], red: [10, 1, 'C00000'] }, FK = Object.keys(FONT);
  function book(CFB, list) {
    const CT = 'application/vnd.openxmlformats-officedocument.spreadsheetml', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006', M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
    const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', fmts = [], xfs = [null]; // 0번 서식은 기본
    const sid = (st) => {
      const k = `${st.font || ''}|${st.fmt || ''}|${st.line || ''}`, i = xfs.indexOf(k);
      if (i > 0) return i;
      if (st.fmt && !fmts.includes(st.fmt)) fmts.push(st.fmt);
      return xfs.push(k) - 1;
    };
    const cell = ({ r, c, v, st }) => {
      const at = `<c r="${col(c)}${r}" s="${sid(st)}"`, f = v !== null && typeof v === 'object' ? `<f>${xe(v.f)}</f>` : '', x = f ? v.v : v;
      if (isN(x)) return `${at}>${f}<v>${x}</v></c>`;
      if (f) return `${at} t="str">${f}<v>${xe(x ?? '')}</v></c>`;
      return x === null || x === '' ? `${at}/>` : `${at} t="inlineStr"><is><t xml:space="preserve">${xe(x)}</t></is></c>`;
    };
    const xml = list.map((s, i) => {
      const rows = new Map();
      [...s.cells].sort((a, b) => a.r - b.r || a.c - b.c).forEach((c) => rows.set(c.r, (rows.get(c.r) || '') + cell(c)));
      const dv = s.dv.map(([a, l]) => `<dataValidation type="list" allowBlank="1" sqref="${a}"><formula1>${xe(l)}</formula1></dataValidation>`).join('');
      return `${H}<worksheet xmlns="${M}"><sheetViews><sheetView showGridLines="0"${i ? '' : ' tabSelected="1"'} workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/>`
        + `<cols>${s.widths.map((w, j) => `<col min="${j + 1}" max="${j + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${[...rows].map(([r, cs]) => `<row r="${r}">${cs}</row>`).join('')}</sheetData>`
        + `${dv ? `<dataValidations count="${s.dv.length}">${dv}</dataValidations>` : ''}<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape"/></worksheet>`;
    });
    const xf = (k) => {
      if (k === null) return '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>';
      const [f, n, l] = k.split('|');
      return `<xf numFmtId="${n ? 164 + fmts.indexOf(n) : 0}" fontId="${FK.indexOf(f)}" fillId="0" borderId="${l ? 1 : 0}" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>`;
    };
    const styles = `${H}<styleSheet xmlns="${M}"><numFmts count="${fmts.length}">${fmts.map((f, i) => `<numFmt numFmtId="${164 + i}" formatCode="${xe(f)}"/>`).join('')}</numFmts>`
      + `<fonts count="${FK.length}">${FK.map((k) => { const [z, b, c] = FONT[k]; return `<font>${b ? '<b/>' : ''}<sz val="${z}"/>${c ? `<color rgb="FF${c}"/>` : ''}<name val="맑은 고딕"/><family val="3"/><charset val="129"/></font>`; }).join('')}</fonts>`
      + '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>'
      + '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color auto="1"/></bottom><diagonal/></border></borders>'
      + `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.map(xf).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
    const nms = [...list.names].sort((a, b) => (a[0] < b[0] ? -1 : 1));
    const files = [
      ['[Content_Types].xml', `${H}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${CT}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${CT}.styles+xml"/>${list.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${CT}.worksheet+xml"/>`).join('')}</Types>`],
      ['_rels/.rels', `${H}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `${H}<workbook xmlns="${M}" xmlns:r="${R}"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${list.map((s, i) => `<sheet name="${xe(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><definedNames>${nms.map(([n, a]) => `<definedName name="${n}">${xe(a)}</definedName>`).join('')}</definedNames></workbook>`],
      ['xl/_rels/workbook.xml.rels', `${H}<Relationships xmlns="${P}/relationships">${list.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${list.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', styles],
      ...xml.map((t, i) => [`xl/worksheets/sheet${i + 1}.xml`, t]),
    ];
    const z = CFB.utils.cfb_new(), enc = new TextEncoder();
    files.forEach(([p, t]) => CFB.utils.cfb_add(z, p, enc.encode(t)));
    return new Uint8Array(CFB.write(z, { fileType: 'zip', type: 'array', compression: true }));
  }
  return { sheets, book };
})();
