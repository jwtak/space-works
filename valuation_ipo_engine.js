// 가치평가 › 상장 밸류 JS 엔진. 파이썬 `05. 딜소싱\_자동화\가치평가\ipoval\calc.py`의 value(inp)를 줄 단위로 옮긴 것(같은 순서, 같은 덧셈 방식).
// 식의 정본은 calc.py. 고치면 파이썬, 엑셀(excel.py), 이 파일 세 곳을 같이 고치고 `ipoval\tests\js_parity.mjs`로 대조한다.
// 파이썬은 기본값을 그날 ipo_val.json에서 계산(defaults.for_track)하고, 이 파일은 그 결과(dflt)를 인자로 받는다(publish.py --ipoval이 같이 올림).
// 전역 이름: IPOV(공개 객체). 그 밖은 모두 ipv 접두사.

var IPOV = (function () {
  const SHARE_KEYS = ['existing', 'new', 'underwriter', 'options', 'warrants', 'other'];
  const SHARE_LABEL = { existing: '기발행 주식', new: '공모 신주', underwriter: '상장주선인 의무인수분', options: '주식매수선택권', warrants: '신주인수권(주관사 등)', other: '그 밖 희석' };
  const METHODS = ['PER', 'EV/EBITDA', 'PSR', 'PBR'];
  const METRIC_LABEL = { PER: '지배주주 순이익', PSR: '매출액', 'EV/EBITDA': 'EBITDA', PBR: '지배주주 자본' };
  const FORMULA = {
    PER: '적용 순이익 × 비교회사 PER ÷ 적용 주식수 × (1 − 할인율)',
    PSR: '적용 매출액 × 비교회사 PSR ÷ 적용 주식수 × (1 − 할인율)',
    'EV/EBITDA': '(적용 EBITDA × 비교회사 EV/EBITDA − 순차입금 − 비지배지분 + 공모 유입 자금) ÷ 적용 주식수 × (1 − 할인율)',
    PBR: '(적용 자본 × 비교회사 PBR + 공모 유입 자금) ÷ 적용 주식수 × (1 − 할인율)',
  };
  const LOO_WARN = 0.15, SPREAD_INFO = 2.0, TAX_LOW = 0.05;
  const DAY = 86400000;

  // ── 파이썬과 같은 작은 도구
  const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null); // _num: 숫자(불 제외)만
  const truthy = (v) => !(v == null || v === 0 || v === '' || v === false || (Array.isArray(v) && !v.length));
  const rhu = (x) => (x >= 0 ? Math.floor(x + 0.5) : -Math.floor(-x + 0.5)); // 원 단위 반올림(0.5는 올림)
  const floorUnit = (x, unit) => { const q = x / unit; return (q >= 0 ? Math.floor(q + 1e-9) : -Math.floor(-q + 1e-9)) * unit; };
  const roundEven = (x) => { const f = Math.floor(x), d = x - f; return d < 0.5 ? f : d > 0.5 ? f + 1 : (f % 2 === 0 ? f : f + 1); }; // 파이썬 round
  // 파이썬 sum(xs): 3.12부터 float 합은 Neumaier 보정 합
  function pySum(xs) {
    let s = 0, c = 0;
    for (const x of xs) { const t = s + x; if (Math.abs(s) >= Math.abs(x)) c += (s - t) + x; else c += (x - t) + s; s = t; }
    return c && Number.isFinite(c) ? s + c : s;
  }
  // 파이썬 math.fsum(정확한 합, CPython msum과 같은 마지막 반올림)
  function fsum(xs) {
    const p = [];
    for (let x of xs) {
      let i = 0;
      for (let j = 0; j < p.length; j++) {
        let y = p[j];
        if (Math.abs(x) < Math.abs(y)) { const t = x; x = y; y = t; }
        const hi = x + y, lo = y - (hi - x);
        if (lo) p[i++] = lo;
        x = hi;
      }
      p.length = i; p.push(x);
    }
    let n = p.length, hi = 0;
    if (n > 0) {
      let lo = 0; n--; hi = p[n];
      while (n > 0) { const x = hi; n--; const y = p[n]; hi = x + y; const yr = hi - x; lo = y - yr; if (lo !== 0) break; }
      if (n > 0 && ((lo < 0 && p[n - 1] < 0) || (lo > 0 && p[n - 1] > 0))) { const y = lo * 2, x = hi + y, yr = x - hi; if (y === yr) hi = x; }
    }
    return hi;
  }
  const fmean = (xs) => fsum(xs) / xs.length; // statistics.fmean
  const median = (xs) => { const s = [...xs].sort((a, b) => a - b), n = s.length, i = n >> 1; return n % 2 ? s[i] : (s[i - 1] + s[i]) / 2; };
  const firstBy = (xs, key, better) => xs.reduce((b, x) => (b === null || better(key(x), key(b)) ? x : b), null); // 파이썬 max, min(같으면 앞의 것)
  // 파이썬 서식
  const f0 = (x) => { const r = x - Math.floor(x) === 0.5 ? roundEven(x) : Math.round(x); return (Object.is(r, -0) ? 0 : r).toLocaleString('en-US'); }; // {:,.0f}
  const fx = (x, d) => x.toFixed(d); // {:.Nf}
  const fg = (x, p = 6) => String(Number(x.toPrecision(p))); // {:g}, {:.4g}
  const pctS = (x, d) => (x * 100).toFixed(d);
  const iso = (t) => new Date(t).toISOString().slice(0, 10);
  const dParse = (s) => { const [y, m, d] = String(s).split('-').map(Number); return Date.UTC(y, m - 1, d); };

  function defaultPvFrom(baseDate) { // 기준일에 공시가 끝난 가장 최근 분기말(분기 45일, 연말 90일 뒤)
    const b = dParse(baseDate), y = new Date(b).getUTCFullYear();
    let best = null;
    for (const yy of [y - 1, y]) for (const [m, d] of [[3, 31], [6, 30], [9, 30], [12, 31]]) {
      const q = Date.UTC(yy, m - 1, d), lag = m === 12 ? 90 : 45;
      if (q + lag * DAY <= b && (best === null || q > best)) best = q;
    }
    if (best === null) throw new Error('max() arg is an empty sequence');
    return best;
  }
  const nYears = (pvFrom, year) => roundEven(Math.round((Date.UTC(Math.trunc(year), 11, 31) - pvFrom) / DAY) / 365.25 * 4) / 4;

  function value(inp0, dflt0) {
    const inp = JSON.parse(JSON.stringify(inp0 || {}));
    const warnings = [], usedDef = {};
    const W = (level, code, msg) => warnings.push({ level, code, msg });
    const track = inp.track || 'kosdaq_general';
    const dflt = dflt0 && typeof dflt0 === 'object' ? dflt0 : { error: 'FileNotFoundError: 기본값 없음' };
    const dErr = 'error' in dflt;
    if (dErr) W('정보', 'defaults', `기본값 파일을 못 읽음: ${dflt.error}`);

    // ── 평가방법
    let method = String(inp.method || '').toUpperCase().replace(/ /g, '');
    if (!method) { method = dflt.method || 'PER'; usedDef.method = method; }
    if (!METHODS.includes(method)) throw new Error(`method 값: ${method} (${METHODS.join(', ')})`);

    // ── 1. 비교회사와 적용 배수
    const prow = (inp.peers || []).map((p) => {
      const m = num(p.mult);
      return { name: p.name ?? null, code: p.code ?? null, mult: m, use: ('use' in p ? truthy(p.use) : true) && m !== null, reason: p.reason ?? null };
    });
    const used = prow.filter((p) => p.use), mults = used.map((p) => p.mult);
    const pstat = { n: mults.length, mean: mults.length ? fmean(mults) : null, median: mults.length ? median(mults) : null,
      max: mults.length ? Math.max(...mults) : null, min: mults.length ? Math.min(...mults) : null };
    const pm = num(inp.peer_mult);
    let applied, multSrc;
    if (pm !== null) {
      applied = pm; multSrc = '입력 peer_mult';
      if (pstat.mean && Math.abs(pm / pstat.mean - 1) > 0.005) W('정보', 'peer_mult', `입력 배수 ${fx(pm, 4)}배가 피어 산술평균 ${fx(pstat.mean, 4)}배와 다름`);
    } else if (mults.length) { applied = pstat.mean; multSrc = `피어 ${mults.length}곳 산술평균`; }
    else throw new Error('peer_mult도 없고 use가 참인 피어 배수도 없음');
    if (pm === null && mults.length <= 2) W('경고', 'few_peers', `비교회사 ${mults.length}곳: 한 곳이 평균을 좌우함`);
    const loo = [];
    if (mults.length >= 2) {
      const s = pySum(mults);
      for (const p of used) { const ex = (s - p.mult) / (mults.length - 1); loo.push({ name: p.name, mult: ex, dev: ex / pstat.mean - 1 }); }
      const big = firstBy(loo, (x) => Math.abs(x.dev), (a, b) => a > b);
      if (mults.length >= 3 && Math.abs(big.dev) >= LOO_WARN) W('경고', 'loo', `${big.name} 한 곳을 빼면 평균 배수가 ${big.dev >= 0 ? '+' : ''}${(big.dev * 100).toFixed(1)}% 바뀜`);
      if (pstat.min && pstat.max / pstat.min >= SPREAD_INFO) W('정보', 'spread', `최고 배수(${fx(pstat.max, 2)}배)가 최저(${fx(pstat.min, 2)}배)의 ${(pstat.max / pstat.min).toFixed(1)}배`);
    }

    // ── 2. 적용 지표
    const mt = inp.metric || {};
    const kind = mt.kind || dflt.metric_kind || 'actual';
    const frows = [];
    let pvRate = null, metric;
    if (kind === 'actual') {
      metric = num(mt.value);
      if (metric === null) throw new Error('metric.value 없음');
    } else if (kind === 'forecast') {
      pvRate = num(mt.pv_rate);
      if (pvRate === null) {
        pvRate = dflt.pv_rate ?? null;
        if (pvRate === null && !dErr) pvRate = dflt.pv_rate_tech ?? null; // 파이썬: D.for_track('kosdaq_tech').pv_rate
        pvRate = pvRate !== null ? pvRate : 0.20;
        usedDef.pv_rate = pvRate;
      }
      if ((mt.combine || 'pv_then_mean') !== 'pv_then_mean') throw new Error(`metric.combine 값: ${mt.combine} (pv_then_mean만)`);
      const fc = mt.forecast || [];
      if (!fc.length) throw new Error('metric.forecast 비어 있음');
      let pvFrom = null;
      for (const f of fc) {
        let n = num(f.n), nAuto = false;
        if (n === null) {
          if (pvFrom === null) pvFrom = mt.pv_from ? dParse(mt.pv_from) : defaultPvFrom(inp.base_date);
          n = nYears(pvFrom, f.year); nAuto = true;
        }
        const v = num(f.value);
        if (v === null) throw new Error(`forecast value 없음: ${JSON.stringify(f)}`);
        const pv = v / (1 + pvRate) ** n;
        const tax = num(f.tax), pre = num(f.pretax);
        frows.push({ year: f.year ?? null, value: v, n, n_auto: nAuto, pv, tax, pretax: pre });
        if (tax !== null && (tax === 0 || (pre && pre > 0 && tax / pre < TAX_LOW))) W('경고', 'tax0', `${f.year}년 추정 법인세가 0이거나 거의 없음: 정상 세율 기준 값도 같이 볼 것(하단 미만 확정 3건이 모두 이 경우, 리서치 노트 5-2)`);
      }
      if (pvFrom !== null) W('정보', 'n_auto', `할인기간 n을 ${iso(pvFrom)}(공시 끝난 최근 분기말)부터 적용 연도 말까지로 계산`);
      metric = fmean(frows.map((r) => r.pv));
    } else throw new Error(`metric.kind 값: ${kind}`);
    if (metric <= 0) W('경고', 'metric_neg', '적용 지표가 0 이하');

    // ── 4. 적용 주식수
    const sh = inp.shares || {};
    const shv = Object.fromEntries(SHARE_KEYS.map((k) => [k, Math.trunc(num(sh[k]) || 0)]));
    const N = pySum(SHARE_KEYS.map((k) => shv[k]));
    if (N <= 0) throw new Error('적용 주식수 0');
    const postBasic = shv.existing + shv.new + shv.underwriter;
    const oldSale = Math.trunc(num(sh.old_sale) || 0);

    // ── 할인율, 밴드 입력
    const unit = num((inp.rounding || {}).band_unit) || 100;
    const bandIn = inp.band || {};
    const bLoIn = num(bandIn.lo), bHiIn = num(bandIn.hi);
    const discIn = inp.discount || {};
    let dLo = num(discIn.lo), dHi = num(discIn.hi);
    if ((bLoIn === null && dLo === null) || (bHiIn === null && dHi === null)) {
      const dd = dflt.disc || {};
      if (bLoIn === null && dLo === null) { dLo = dd.lo ?? null; usedDef.discount_lo = dLo; }
      if (bHiIn === null && dHi === null) { dHi = dd.hi ?? null; usedDef.discount_hi = dHi; }
      if ((bLoIn === null && dLo === null) || (bHiIn === null && dHi === null)) throw new Error('밴드도 할인율도 없고 기본값도 못 읽음');
    }

    // ── 3. 주주가치
    const br = inp.bridge || {};
    const nd = num(br.net_debt) || 0, nci = num(br.nci) || 0;
    const inf = br.inflow || {};
    const mode = inf.mode || 'none';
    if (!['add', 'in_net_debt', 'none'].includes(mode)) throw new Error(`inflow.mode 값: ${mode}`);
    const base = metric * applied;
    let adj0;
    if (method === 'EV/EBITDA') adj0 = -nd - nci;
    else { adj0 = 0; if (nd || nci) W('정보', 'bridge_ignored', `${method}라 순차입금, 비지배지분 입력은 쓰지 않음`); }
    if (mode === 'add' && (method === 'PER' || method === 'PSR')) W('정보', 'inflow_per', `${method}에 공모 유입 자금을 더함(신고서 관행은 PER, PSR에 더하지 않음)`);
    if (mode === 'in_net_debt' && method !== 'EV/EBITDA') W('정보', 'inflow_mode', 'in_net_debt는 순차입금이 있는 EV/EBITDA에서만 뜻이 있음');
    let mSh = Math.trunc(num(inf.new_shares) || 0) || shv.new;
    if (truthy(inf.include_underwriter)) mSh += shv.underwriter;
    const inflowOn = mode === 'add';
    const override = num(inf.amount_override);
    let loRaw = null, circ = false, inflow, how, bLoFor;
    if (!inflowOn) { inflow = 0; how = mode === 'in_net_debt' ? '순차입금 입력 안에 있음' : '더하지 않음'; bLoFor = null; }
    else if (override !== null) { inflow = override; how = '입력 금액(amount_override)'; bLoFor = null; }
    else if (bLoIn !== null) { inflow = bLoIn * mSh; how = '입력 밴드 하단 × 유입 대상 주식수'; bLoFor = bLoIn; }
    else {
      const k = 1 - dLo, den = N - k * mSh;
      if (den <= 0) throw new Error('순환 계산 분모가 0 이하(유입 대상 주식수가 너무 큼)');
      loRaw = k * (base + adj0) / den;
      bLoFor = floorUnit(loRaw, unit);
      inflow = bLoFor * mSh; how = '순환 계산(닫힌 식)으로 정한 밴드 하단 × 유입 대상 주식수'; circ = true;
    }
    const equity = base + adj0 + inflow;
    const vRaw = equity / N, v = rhu(vRaw);

    // ── 6. 밴드와 할인율
    let bLo, loSrc, bHi, hiSrc;
    if (bLoIn !== null) { bLo = bLoIn; loSrc = '입력'; }
    else if (circ) { bLo = bLoFor; loSrc = '순환 계산'; }
    else { bLo = floorUnit(v * (1 - dLo), unit); loSrc = '할인율로 계산'; }
    if (bHiIn !== null) { bHi = bHiIn; hiSrc = '입력'; }
    else { bHi = floorUnit(v * (1 - dHi), unit); hiSrc = '할인율로 계산'; }
    const discLo = 1 - bLo / v, discHi = 1 - bHi / v;
    if (bHi < bLo) W('경고', 'band_order', `밴드 상단(${f0(bHi)})이 하단(${f0(bLo)})보다 낮음`);
    if (!dErr && dflt.disc_lo_q1 != null) {
      for (const [nm, dv, q1, q3] of [['하단가', discLo, dflt.disc_lo_q1, dflt.disc_lo_q3], ['상단가', discHi, dflt.disc_hi_q1, dflt.disc_hi_q3]]) {
        if (!(q1 <= dv && dv <= q3)) W('정보', 'disc_range', `${nm} 기준 할인율 ${pctS(dv, 2)}%가 ${dflt.label} ${dflt.scope} 사분위 범위(${pctS(q1, 1)}%～${pctS(q3, 1)}%) 밖`);
      }
    }

    const mcap = { lo: { applied: bLo * N, post_basic: bLo * postBasic }, hi: { applied: bHi * N, post_basic: bHi * postBasic } };
    let offering = null;
    if (shv.new || oldSale) offering = Object.fromEntries([['lo', bLo], ['hi', bHi]].map(([s, b]) => [s, { total: b * (shv.new + oldSale), new: b * shv.new, old: b * oldSale }]));

    // ── 참고
    const adjRef = adj0 + inflow;
    const psv = (mult, met = metric) => (met * mult + adjRef) / N;
    const ref = { note: '참고 값은 본 계산의 유입 자금을 그대로 씀' };
    if (pstat.median !== null) {
      const r = psv(pstat.median);
      ref.ours = { label: '우리 방식(피어 배수 중앙값)', mult: pstat.median, per_share_value_raw: r, per_share_value: rhu(r), vs_main: rhu(r) / v - 1 };
    }
    if (loo.length) {
      const rows = loo.map((x) => ({ ...x, per_share_value: rhu(psv(x.mult)) }));
      const lo_ = firstBy(rows, (x) => x.per_share_value, (a, b) => a < b), hi_ = firstBy(rows, (x) => x.per_share_value, (a, b) => a > b);
      ref.loo = { rows, min: lo_.per_share_value, min_excluded: lo_.name, max: hi_.per_share_value, max_excluded: hi_.name };
    }
    if (kind === 'forecast') {
      let h = num(inp.haircut), hNote = '입력값';
      if (h === null) { h = dflt.haircut ?? 0.5; hNote = dflt.haircut_note || ''; }
      const vh = rhu(psv(applied, metric * h));
      ref.haircut = { haircut: h, note: hNote, metric: metric * h, per_share_value: vh,
        band: { lo: floorUnit(vh * (1 - discLo), unit), hi: floorUnit(vh * (1 - discHi), unit) }, vs_main: vh / v - 1 };
    }
    ref.sources = { base_date: inp.base_date ?? null, defaults_generated: dflt.generated ?? null, defaults_source: dflt.source ?? null, defaults_scope: dflt.scope ?? null,
      defaults_n: dflt.n ?? null, defaults_disc: dflt.disc ?? null,
      defaults_disc_iqr: { lo: [dflt.disc_lo_q1 ?? null, dflt.disc_lo_q3 ?? null], hi: [dflt.disc_hi_q1 ?? null, dflt.disc_hi_q3 ?? null] } };

    // ── 단계(화면이 그대로 그림)
    const ml = METRIC_LABEL[method];
    const steps = [{ key: 'mult', name: `적용 ${method}`, formula: multSrc, value: applied, unit: '배' }];
    if (kind === 'forecast') {
      for (const r of frows) steps.push({ key: `pv_${r.year}`, name: `${r.year}년 추정 ${ml} 현재가치`, formula: `${f0(r.value)} ÷ (1 + ${fg(pvRate, 4)})^${fg(r.n)}`, value: r.pv, unit: '원' });
      steps.push({ key: 'metric', name: `적용 ${ml}(현재가치 평균)`, formula: `${frows.length}개 연도 현재가치 단순평균`, value: metric, unit: '원' });
    } else steps.push({ key: 'metric', name: `적용 ${ml}`, formula: '실적', value: metric, unit: '원' });
    steps.push({ key: 'base', name: `${ml} × 배수`, formula: `${f0(metric)} × ${fx(applied, 4)}`, value: base, unit: '원' });
    if (method === 'EV/EBITDA') {
      steps.push({ key: 'net_debt', name: '(−) 순차입금', formula: '입력', value: -nd, unit: '원' });
      steps.push({ key: 'nci', name: '(−) 비지배지분', formula: '입력', value: -nci, unit: '원' });
    }
    if (inflowOn || method === 'EV/EBITDA' || method === 'PBR') steps.push({ key: 'inflow', name: '(+) 공모 유입 자금', formula: how, value: inflow, unit: '원' });
    steps.push(
      { key: 'equity', name: '주주가치(평가 시가총액)', formula: '위 합계', value: equity, unit: '원' },
      { key: 'shares', name: '적용 주식수', formula: SHARE_KEYS.filter((k) => shv[k]).map((k) => SHARE_LABEL[k]).join(' + '), value: N, unit: '주' },
      { key: 'psv', name: '주당 평가가액', formula: '주주가치 ÷ 적용 주식수, 원 단위 반올림', value: v, unit: '원' },
      { key: 'band_lo', name: '밴드 하단', formula: loSrc === '입력' ? loSrc : loSrc === '할인율로 계산' ? `주당 평가가액 × (1 − ${fx(dLo, 4)}), ${fg(unit)}원 내림` : '순환 계산 닫힌 식, 내림', value: bLo, unit: '원' },
      { key: 'band_hi', name: '밴드 상단', formula: hiSrc === '입력' ? hiSrc : `주당 평가가액 × (1 − ${fx(dHi, 4)}), ${fg(unit)}원 내림`, value: bHi, unit: '원' },
      { key: 'disc_lo', name: '할인율(하단가 기준)', formula: '1 − 밴드 하단 ÷ 주당 평가가액', value: discLo, unit: '비율' },
      { key: 'disc_hi', name: '할인율(상단가 기준)', formula: '1 − 밴드 상단 ÷ 주당 평가가액', value: discHi, unit: '비율' },
    );

    return {
      name: inp.name ?? null, track, method, base_date: inp.base_date ?? null, formula: FORMULA[method],
      per_share_value: v, per_share_value_raw: vRaw, disc_lo: discLo, disc_hi: discHi,
      equity_value: equity, shares_applied: N, shares_post_basic: postBasic,
      applied_mult: applied, mult_source: multSrc, metric_value: metric,
      metric: { kind, label: ml, pv_rate: pvRate, rows: frows },
      band: { lo: bLo, hi: bHi, lo_source: loSrc, hi_source: hiSrc, unit },
      disc: { lo: discLo, hi: discHi }, disc_input: { lo: dLo, hi: dHi },
      bridge: { base, net_debt: method === 'EV/EBITDA' ? nd : 0, nci: method === 'EV/EBITDA' ? nci : 0, inflow, equity },
      inflow: { on: inflowOn, mode, amount: inflow, shares: inflowOn ? mSh : 0, band_lo_used: bLoFor, lo_raw: loRaw, how },
      shares: { ...shv, old_sale: oldSale }, mcap, offering, peers: prow, peer_stats: pstat,
      steps, warnings, ref, defaults_used: usedDef,
    };
  }

  const TRACK_LABEL = { kosdaq_general: '코스닥 일반', kosdaq_tech: '코스닥 기술특례', kospi: '유가증권' };
  // 웹에는 기본값 파일 없이 result.json만 올라가므로, 그 계산에 쓴 기본값을 결과에서 다시 꺼냄(ref.sources, ref.haircut, 결과의 방법, 지표, 할인율)
  function dfltFromResult(res) {
    if (!res) return null;
    if ((res.warnings || []).some((w) => w.code === 'defaults')) return { error: (res.warnings.find((w) => w.code === 'defaults').msg || '').replace(/^기본값 파일을 못 읽음: /, '') };
    const s = res.ref?.sources || {}, iq = s.defaults_disc_iqr || {}, h = res.ref?.haircut;
    const du = res.defaults_used || {}, d = s.defaults_disc || {};
    return {
      label: TRACK_LABEL[res.track] || res.track, scope: s.defaults_scope ?? null, n: s.defaults_n ?? null, generated: s.defaults_generated ?? null, source: s.defaults_source ?? null,
      disc: { lo: 'discount_lo' in du ? du.discount_lo : d.lo ?? null, hi: 'discount_hi' in du ? du.discount_hi : d.hi ?? null },
      disc_lo_q1: iq.lo?.[0] ?? null, disc_lo_q3: iq.lo?.[1] ?? null, disc_hi_q1: iq.hi?.[0] ?? null, disc_hi_q3: iq.hi?.[1] ?? null,
      method: res.method, metric_kind: res.metric?.kind, pv_rate: res.metric?.pv_rate ?? null,
      haircut: h && h.note !== '입력값' ? h.haircut : 0.5, haircut_note: h && h.note !== '입력값' ? h.note : '',
    };
  }

  return { value, dfltFromResult, SHARE_KEYS, SHARE_LABEL, METRIC_LABEL, FORMULA, TRACK_LABEL, ready: true };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = IPOV;
