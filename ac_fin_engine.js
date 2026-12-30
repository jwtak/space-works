/* 사후관리 › 재무, 경영보고 계산(2026-12-30). 화면(ac_fin.js)과 시험(_ac_fin_test.mjs)이 같이 쓰는 순수 함수. 브라우저 API를 쓰지 않는다.
   형식은 `CONTRACT_사후관리 기능.md`, 기준값은 같은 폴더 `투자 사후관리 노트.md`(6장 분기와 연 1회, 8장, 10장)에 있는 것만 쓴다.
   co.fin { plan[], act[], set{ d{ m, q, y } 받을 기한 일수(없으면 받지 않음) } }, co.fy 결산월(없으면 12)
   줄 { id, p 기간('2026-03' | '2026Q1' | '2026'), sc 's' 별도 'c' 연결, v{ 계정: 원 단위 정수 }, cum[ 누적값인 계정 ], u 입력 단위, aud 감사의견(연), src 출처, at, by }
   연도는 회계연도가 끝나는 해. 분기도 그 회계연도의 분기. 누적값은 넣은 그대로 두고 여기서 당기값으로 바꾼다
   co.rep[] { id, p, due 계약서 기한(비면 계산), got, files[{ name, path }], good, bad, next, ask, at, by } */
const AFE = (() => {
  // f: 1 기간 금액(손익, 현금흐름), 0 기말 잔액
  const KEYS = [['rev', '매출', 1], ['gp', '매출총이익', 1], ['op', '영업이익', 1], ['ni', '순이익', 1], ['cfo', '영업현금흐름', 1],
    ['cash', '현금', 0], ['debt', '차입금', 0], ['assets', '자산', 0], ['liab', '부채', 0], ['eq', '자본', 0], ['cap', '자본금', 0], ['head', '인원', 0]].map(([k, n, f]) => ({ k, n, f }));
  const BY = Object.fromEntries(KEYS.map((x) => [x.k, x])), FLOW = KEYS.filter((x) => x.f).map((x) => x.k);
  const UNITS = [[1, '원'], [1e3, '천 원'], [1e6, '백만 원'], [1e8, '억 원']];
  const AUD = ['적정', '한정', '한정(초도감사)', '부적정', '의견거절'];
  const SC = { s: '별도', c: '연결' };
  // 받을 기한 기본값: 표준계약서 분기 60일, 연차 90일(노트 8장). 월 자료는 정한 기한이 없어 비움
  const DUE = { m: null, q: 60, y: 90 };
  const pad = (n) => String(n).padStart(2, '0');
  const fin = (x) => typeof x === 'number' && Number.isFinite(x);
  const arr = (x) => (Array.isArray(x) ? x : []);
  const isRep = (r) => /경영보고|월 결산/.test(r?.name || ''); // 계약과 자료의 받을 자료 가운데 경영보고 탭과 같은 것
  // 결산월은 co.fy(틀), 받을 기한은 여기서 정한 것, 계약과 자료의 받을 자료에 적은 일수, 표준계약서 순서로
  function setOf(co) {
    const fy = Number(co?.fy), d = { ...DUE };
    arr(co?.docs?.recv).forEach((r) => { const k = { 월: 'm', 분기: 'q', 연: 'y' }[r?.cyc]; if (k && isRep(r) && Number(r.days) > 0) d[k] = Number(r.days); });
    return { fy: fy >= 1 && fy <= 12 ? fy : 12, d: { ...d, ...(co?.fin?.set?.d || {}) } };
  }

  /* ---------- 기간 ---------- */
  const kind = (p) => (/^\d{4}-(0[1-9]|1[0-2])$/.test(p) ? 'm' : /^\d{4}Q[1-4]$/.test(p) ? 'q' : /^\d{4}$/.test(p) ? 'y' : '');
  const day = (y, m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10); // m은 0부터, 넘치면 다음 달로
  const addD = (s, n) => { const [y, m, d] = s.split('-').map(Number); return day(y, m - 1, d + n); };
  const gapD = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 86400000);
  // 기간의 마지막 달을 1년 1월 = 12부터 센 번호로
  const endN = (p, fy) => { const k = kind(p), y = Number(p.slice(0, 4)); return k === 'm' ? y * 12 + Number(p.slice(5)) - 1 : y * 12 + fy - 1 - (k === 'q' ? 12 - 3 * Number(p[5]) : 0); };
  const LEN = { m: 1, q: 3, y: 12 };
  const ym = (n) => `${Math.floor(n / 12)}-${pad((n % 12) + 1)}`;
  const idx = (p, fy) => (((endN(p, fy) % 12) - fy + 12) % 12) + 1; // 회계연도 안에서 몇 번째 달에 끝나나(1부터 12)
  const fyear = (p, fy) => { const n = endN(p, fy); return Math.floor((n + 12 - fy) / 12); };
  // 마지막 달 번호로 그 종류의 기간. 분기나 연의 끝 달이 아니면 빈 값
  function at(k, n, fy) {
    const i = idx(ym(n), fy), y = fyear(ym(n), fy);
    return k === 'm' ? ym(n) : k === 'q' ? (i % 3 ? '' : `${y}Q${i / 3}`) : i === 12 ? String(y) : '';
  }
  const shift = (p, by, fy) => at(kind(p), endN(p, fy) + by * LEN[kind(p)], fy);
  const start = (p, fy) => `${ym(endN(p, fy) - LEN[kind(p)] + 1)}-01`;
  const end = (p, fy) => { const n = endN(p, fy); return day(Math.floor(n / 12), (n % 12) + 1, 0); };
  // 날짜가 든 기간
  const having = (k, date, fy) => { let n = Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1; for (let i = 0; i < 12; i++, n++) { const p = at(k, n, fy); if (p) return p; } return ''; };
  const name = (p) => { const k = kind(p); return k === 'y' ? `${p}년` : k === 'q' ? `${p.slice(2, 4)}년 ${p[5]}분기` : k === 'm' ? `${p.slice(2, 4)}년 ${Number(p.slice(5))}월` : ''; };
  // 받을 날: 다음 기간 첫날부터 N일 안. 첫날 0시에 시작하는 기간이라 첫날도 셈(민법 제157조 단서)
  const due = (p, set) => { const n = set.d[kind(p)]; return fin(n) && n > 0 ? addD(end(p, set.fy), n) : ''; };
  const byEnd = (fy) => (a, b) => endN(a, fy) - endN(b, fy) || LEN[kind(a)] - LEN[kind(b)];

  /* ---------- 값 읽기: 누적은 당기로, 빈 기간은 월 합이나 연에서 1분기부터 3분기를 뺀 값으로 ---------- */
  function reader(rows, sc, fy) {
    const M = new Map(), memo = new Map();
    arr(rows).forEach((r) => { if (r && kind(r.p) && (r.sc || 's') === sc) M.set(r.p, r); });
    const raw = (p, k) => { const v = M.get(p)?.v?.[k]; return fin(v) ? v : null; };
    const isCum = (p, k) => BY[k].f === 1 && kind(p) !== 'y' && arr(M.get(p)?.cum).includes(k);
    const first = (p) => idx(p, fy) === LEN[kind(p)];
    // 회계연도 처음부터 p까지 합
    function ytd(p, k) {
      const v = raw(p, k);
      if (v != null && (isCum(p, k) || first(p) || kind(p) === 'y')) return v;
      const a = get(p, k).v; if (a == null || first(p)) return a;
      const b = ytd(shift(p, -1, fy), k);
      return b == null ? null : a + b;
    }
    function calc(p, k) {
      const K = kind(p), f = BY[k].f, v = raw(p, k);
      if (v != null) {
        if (!isCum(p, k) || first(p)) return { v, s: '' };
        const b = ytd(shift(p, -1, fy), k);
        if (b != null) return { v: v - b, s: 'cum' };
      }
      if (K === 'q') {
        const n = endN(p, fy), ms = [2, 1, 0].map((i) => ym(n - i));
        if (!f) { const m = raw(ms[2], k); if (m != null) return { v: m, s: 'sum' }; } else { const a = ms.map((m) => get(m, k).v); if (a.every((x) => x != null)) return { v: a[0] + a[1] + a[2], s: 'sum' }; }
        if (p[5] === '4') {
          const y = raw(p.slice(0, 4), k);
          if (y != null && !f) return { v: y, s: 'year' };
          const b = y != null ? ytd(shift(p, -1, fy), k) : null;
          if (b != null) return { v: y - b, s: 'year' };
        }
      }
      if (K === 'y') { const q = `${p}Q4`, a = f ? ytd(q, k) : get(q, k).v ?? raw(ym(endN(p, fy)), k); if (a != null) return { v: a, s: 'sum' }; const m = f ? ytd(ym(endN(p, fy)), k) : null; if (m != null) return { v: m, s: 'sum' }; }
      return { v: null, s: v != null ? 'only' : '' }; // only: 앞 기간이 없어 누적값만 있음
    }
    function get(p, k) { const id = `${p}|${k}`; if (!memo.has(id)) memo.set(id, calc(p, k)); return memo.get(id); }
    // 그 종류로 보여 줄 수 있는 기간(오래된 것부터)
    function periods(K) {
      const s = new Set();
      M.forEach((r, p) => {
        const k = kind(p), n = endN(p, fy);
        if (k === K) s.add(p);
        else if (LEN[k] < LEN[K]) s.add(having(K, `${ym(n)}-01`, fy));
        else if (k === 'y' && K === 'q') s.add(`${p}Q4`);
      });
      return [...s].filter((p) => KEYS.some(({ k }) => { const c = get(p, k); return c.v != null || c.s === 'only'; })).sort(byEnd(fy));
    }
    return { M, raw, get, ytd, periods, fy, sc };
  }

  /* ---------- 비율: 뜻이 없는 경우는 숫자를 만들지 않는다 ---------- */
  const rate = (a, b) => (fin(a) && fin(b) && b > 0 ? (a / b) * 100 : null); // 계획 대비. 계획이 0이거나 적자면 비율 없음
  function growth(cur, prev, profit) {
    if (!fin(cur) || !fin(prev)) return { v: null, t: '' };
    if (prev > 0 && !(profit && cur < 0)) return { v: ((cur - prev) / prev) * 100, t: '' };
    if (!profit) return { v: null, t: '' };
    return { v: null, t: prev < 0 ? (cur < 0 ? '적자 지속' : cur > 0 ? '흑자 전환' : '') : cur < 0 ? '적자 전환' : '' };
  }
  const debtRatio = (liab, eq) => (!fin(liab) || !fin(eq) ? { v: null, t: '' } : eq <= 0 ? { v: null, t: '자본잠식' } : { v: (liab / eq) * 100, t: '' });
  const erosion = (cap, eq) => (fin(cap) && fin(eq) && cap > 0 ? ((cap - eq) / cap) * 100 : null); // 자본잠식률
  const yearAgo = (p, fy) => shift(p, { m: -12, q: -4, y: -1 }[kind(p)], fy);

  // 현금으로 버틸 개월: 가장 최근 현금 / 한 달에 줄어드는 돈. 영업현금흐름이 없으면 영업손실로 어림. 몇 개월이면 위험하다는 기준은 노트에 없어 숫자만
  function runway(R) {
    let E = -1; ['m', 'q', 'y'].forEach((K) => R.periods(K).forEach((p) => { if (R.get(p, 'cash').v != null) E = Math.max(E, endN(p, R.fy)); }));
    if (E < 0) return null;
    const P = { m: ym(E), q: at('q', E, R.fy), y: at('y', E, R.fy) }, cash = ['m', 'q', 'y'].map((K) => (P[K] ? R.get(P[K], 'cash').v : null)).find((v) => v != null);
    const months = (k) => { const a = []; for (let i = 0; i < 3; i++) { const v = R.get(ym(E - i), k).v; if (v == null) break; a.push(v); } return a; };
    for (const k of ['cfo', 'op']) {
      const m = months(k), q = P.q ? R.get(P.q, k).v : null, y = P.y ? R.get(P.y, k).v : null;
      const x = m.length === 3 ? [m, 3] : q != null ? [[q], 3] : m.length ? [m, m.length] : y != null ? [[y], 12] : null;
      if (!x) continue;
      const flow = x[0].reduce((s, v) => s + v, 0) / x[1];
      return { ym: ym(E), cash, by: k, n: x[1], burn: -flow, months: flow >= 0 ? null : Math.max(0, cash) / -flow, st: flow >= 0 ? 'in' : 'out' };
    }
    return { ym: ym(E), cash, by: '', n: 0, burn: null, months: null, st: 'none' };
  }
  // 올해 들어 계획 대비: 실적과 계획이 둘 다 있는 기간끼리만 더한다
  function planYtd(A, P, K, p, k = 'rev') {
    let a = 0, b = 0, n = 0;
    for (let q = p; q && fyear(q, A.fy) === fyear(p, A.fy); q = shift(q, -1, A.fy)) { const x = A.get(q, k).v, y = P.get(q, k).v; if (x != null && y != null) { a += x; b += y; n++; } }
    return n ? { act: a, plan: b, n, rate: rate(a, b) } : null;
  }

  /* ---------- 받을 기간과 빠진 기간 ---------- */
  // 투자일(없으면 첫 자료)이 든 기간부터 이미 끝난 기간까지. 정리한 회사는 받을 것이 없다
  function expected(co, today, only) {
    const set = setOf(co); if (co?.off) return [];
    const have = [...arr(co?.fin?.act), ...arr(co?.rep)].map((r) => r?.p).filter((p) => kind(p)).map((p) => start(p, set.fy)).sort()[0];
    const from = /^\d{4}-\d\d-\d\d$/.test(co?.inv?.date || '') ? co.inv.date : have, out = [];
    if (!from) return [];
    (only || ['m', 'q', 'y']).forEach((K) => {
      if (!due(having(K, from, set.fy), set)) return;
      for (let p = having(K, from, set.fy), i = 0; i < 240 && end(p, set.fy) < today; i++, p = shift(p, 1, set.fy)) out.push(p);
    });
    return out;
  }
  // 받을 날이 지났는데 어느 기준으로도 숫자가 없는 기간, 그리고 넣은 기간 사이의 빈 곳
  function missing(co, sc, today) {
    const set = setOf(co), R = { s: reader(co?.fin?.act, 's', set.fy), c: reader(co?.fin?.act, 'c', set.fy) }, out = new Set();
    const has = (r, p) => KEYS.some(({ k }) => { const c = r.get(p, k); return c.v != null || c.s === 'only'; });
    expected(co, today).forEach((p) => { if (due(p, set) < today && !has(R.s, p) && !has(R.c, p)) out.add(p); });
    ['m', 'q', 'y'].forEach((K) => {
      const own = [...R[sc].M.keys()].filter((p) => kind(p) === K).sort(byEnd(set.fy)); if (own.length < 2) return;
      for (let p = shift(own[0], 1, set.fy); p !== own[own.length - 1]; p = shift(p, 1, set.fy)) if (!has(R[sc], p)) out.add(p);
    });
    return [...out].sort(byEnd(set.fy));
  }

  /* ---------- 확인할 것: 모두 '확인' 수준. 손상이나 의무로 단정하지 않는다 ---------- */
  const names = (l) => l.map(name).join(', ');
  const LESS = (a, n = 4) => (a.length > n ? `${names(a.slice(0, n))} 외 ${a.length - n}개` : names(a));
  function checks(co, sc, today) {
    const set = setOf(co), fy = set.fy, out = [], add = (id, t, d, p = '') => out.push({ id, t, d, p });
    const R = reader(co?.fin?.act, sc, fy), P = reader(co?.fin?.plan, sc, fy);
    [[R, ''], [P, '계획 ']].forEach(([r, pre]) => r.M.forEach((row, p) => {
      const [a, l, e] = ['assets', 'liab', 'eq'].map((k) => r.raw(p, k)), u = row.u || 1;
      if (a != null && l != null && e != null && Math.abs(a - l - e) > u) add(`bal${pre ? 'p' : ''}:${p}`, `${pre}대차 불일치`, `${name(p)} 자산과 부채, 자본의 합이 ${won(Math.abs(a - l - e))} 차이`, p);
    }));
    const lone = [], part = [], neg = [], big = [];
    R.M.forEach((row, p) => {
      const K = kind(p);
      if (FLOW.some((k) => R.get(p, k).s === 'only')) lone.push(p);
      ['cash', 'debt', 'assets', 'liab', 'cap', 'head'].forEach((k) => { if (R.raw(p, k) < 0) neg.push(`${name(p)} ${BY[k].n}`); });
      if (R.get(p, 'rev').v < 0) neg.push(`${name(p)} 매출`);
      if (R.raw(p, 'assets') != null && R.raw(p, 'cash') > R.raw(p, 'assets')) big.push(`${name(p)} 현금이 자산보다 큼`);
      if (R.raw(p, 'liab') != null && R.raw(p, 'debt') > R.raw(p, 'liab')) big.push(`${name(p)} 차입금이 부채보다 큼`);
      if (K === 'm') return;
      // 분기는 세 달 합, 연은 네 분기 합과 맞는지. 단위를 반올림한 만큼은 봐줌
      const subs = K === 'q' ? [2, 1, 0].map((i) => ym(endN(p, fy) - i)) : [1, 2, 3, 4].map((i) => `${p}Q${i}`);
      const u = Math.max(row.u || 1, ...subs.map((s) => R.M.get(s)?.u || 1));
      const off = FLOW.filter((k) => { const v = R.raw(p, k) == null ? null : R.get(p, k).v, a = subs.map((s) => R.get(s, k).v); return v != null && a.every((x) => x != null) && Math.abs(v - a.reduce((x, y) => x + y, 0)) > 3 * u; });
      if (off.length) part.push(`${name(p)} ${off.map((k) => BY[k].n).join(', ')} (${K === 'q' ? '월' : '분기'} 합계와 차이)`);
    });
    if (part.length) add('part', '합계 불일치', part.join(', '));
    if (lone.length) add('only', '앞 기간 없는 누적값', `${LESS(lone)}. 앞 기간을 넣으면 당기값으로 계산`, lone[0]);
    if (neg.length) add('neg', '음수 값', neg.join(', '));
    if (big.length) add('big', '크기가 맞지 않는 값', big.join(', '));
    // 이어진 기간의 매출이나 자산이 100배 넘게 다르면 단위를 잘못 고른 것일 수 있음(입력 점검이지 투자 기준이 아님)
    const jump = [];
    ['m', 'q', 'y'].forEach((K) => { const l = R.periods(K); l.forEach((p, i) => { if (i && ['rev', 'assets'].some((k) => far(R.get(l[i - 1], k).v, R.get(p, k).v))) jump.push(p); }); });
    if (jump.length) add('unit', '단위 확인', `${LESS([...new Set(jump)])} 값이 앞 기간과 100배 넘게 차이`, jump[0]);
    const mis = missing(co, sc, today);
    if (mis.length) add('miss', '빠진 기간', LESS(mis), mis[0]);
    signals(co).forEach((x) => add(x.id, x.t, x.d, x.p));
    return out;
  }
  const far = (a, b) => a > 0 && b > 0 && (a / b >= 100 || b / a >= 100);

  // 숫자로 알 수 있는 손상 신호와 외부감사 기준(노트 8장, 10장. 원문 손상차손 가이드라인 4쪽과 5쪽: 별도재무제표 기준). 손상 검토 화면도 같이 쓸 수 있다
  function signals(co) {
    const set = setOf(co), fy = set.fy, S = reader(co?.fin?.act, 's', fy), sc = S.M.size ? 's' : 'c', R = sc === 's' ? S : reader(co?.fin?.act, 'c', fy);
    const tag = sc === 'c' ? ' (연결 기준)' : '', out = [];
    const last = ['y', 'q', 'm'].flatMap((K) => R.periods(K)).filter((p) => R.get(p, 'eq').v != null).sort(byEnd(fy)).pop();
    if (last && R.get(last, 'eq').v <= 0) out.push({ id: 'sig:eq', t: '자본전액잠식', d: `${name(last)} 자본 ${won(R.get(last, 'eq').v)}${tag}`, p: last });
    const ys = R.periods('y'), Y = ys[ys.length - 1];
    if (Y) {
      const y1 = shift(Y, -1, fy), y2 = shift(Y, -2, fy), g = (p, k) => R.get(p, k).v, er = erosion(g(Y, 'cap'), g(Y, 'eq'));
      const inv = /^\d{4}-\d\d/.test(co?.inv?.date || '') ? Number(having('y', co.inv.date, fy)) : null; // 투자일이 든 사업연도와 그다음 연도부터 봄
      if ((inv == null || Number(Y) > inv) && er >= 50 && g(Y, 'op') < 0 && g(y1, 'op') < 0 && g(Y, 'op') != null && g(y1, 'op') != null && [Y, y1, y2].every((p) => g(p, 'rev') != null) && g(Y, 'rev') < g(y1, 'rev') && g(y1, 'rev') < g(y2, 'rev'))
        out.push({ id: 'sig:three', t: '손상 신호 세 가지 해당', d: `${name(Y)} 자본잠식률 ${er.toFixed(1)}%, 2년 연속 영업손실과 매출 감소${tag}`, p: Y });
      const audY = [...R.M.values(), ...arr(co?.fin?.act)].filter((r) => r && kind(r.p) === 'y' && r.aud).sort((a, b) => b.p.localeCompare(a.p))[0];
      if (audY && ['한정', '부적정', '의견거절'].includes(audY.aud)) out.push({ id: 'sig:aud', t: '감사의견 비적정', d: `${name(audY.p)} ${audY.aud}`, p: audY.p });
      if (!(audY && audY.p === Y)) {
        const a = g(Y, 'assets'), l = g(Y, 'liab'), r = g(Y, 'rev'), h = g(Y, 'head'), two = [[a >= 120e8, '자산 120억 원'], [l >= 70e8, '부채 70억 원'], [r >= 100e8, '매출 100억 원'], [h >= 100, '종업원 100명']].filter((x) => x[0]).map((x) => x[1]);
        const hit = a >= 500e8 ? '자산 500억 원' : r >= 500e8 ? '매출 500억 원' : two.length >= 2 ? two.join(', ') : '';
        if (hit) out.push({ id: 'ext', t: '외부감사 대상 여부', d: `${name(Y)} ${hit} 이상${tag}. 주식회사 기준`, p: Y });
      }
    }
    return out;
  }

  /* ---------- 경영보고 ---------- */
  // 계약과 자료 화면의 받을 자료 가운데 같은 주기의 경영보고서 줄. 받은 날을 두 화면에서 두 번 적지 않게 서로 맞춘다
  const recvOf = (co, p) => arr(co?.docs?.recv).filter((r) => isRep(r) && { 월: 'm', 분기: 'q', 연: 'y' }[r.cyc] === kind(p));
  const recvGot = (co, p) => { const e = end(p, setOf(co).fy); return recvOf(co, p).map((r) => arr(r.got).find((g) => g?.p === e && g.date)).find(Boolean) || null; };
  function syncRecv(co, p, date, path = '') {
    const e = end(p, setOf(co).fy);
    recvOf(co, p).forEach((r) => {
      r.got = arr(r.got); const g = r.got.find((x) => x?.p === e);
      if (!date) { if (g) r.got = r.got.filter((x) => x !== g); } else if (g) { g.date = date; if (path) g.path = path; } else r.got.push({ id: `got-${p}`, p: e, date, path });
    });
  }
  // 기록한 것과 받을 것을 합친 목록(최근 것부터). st: 받음 | 늦게 받음 | 늦음 | 받기 전
  function reports(co, today) {
    const set = setOf(co), M = new Map(arr(co?.rep).filter((r) => r && kind(r.p)).map((r) => [r.p, r]));
    return [...new Set([...expected(co, today), ...M.keys()])].sort(byEnd(set.fy)).reverse().map((p) => {
      const row = M.get(p) || null, d = row?.due || due(p, set), got = row?.got || recvGot(co, p)?.date || '';
      const late = d ? Math.max(0, gapD(got || today, d)) : 0;
      return { p, k: kind(p), row, due: d, got, late, st: got ? (late ? '늦게 받음' : '받음') : late ? '늦음' : '받기 전', files: arr(row?.files) };
    });
  }
  // 자료 이름은 표준계약서 연차보고 네 가지와 분기보고 두 가지(노트 8장)
  const DOCS = { m: ['월 결산 자료'], q: ['분기 재무제표', '분기 경영보고서'], y: ['감사받은 재무제표', '연간 경영보고서', '주주명부', '세무조정계산서'] };
  // 아직 못 받은 기간의 자료 요청 문구. 복사만 하고 보내지 않는다
  function request(co, list) {
    const l = list.filter((x) => !x.got); if (!l.length) return '';
    const md = (s) => { const [, m, d] = s.split('-').map(Number); return `${m}월 ${d}일`; };
    const late = l.some((x) => x.late), body = l.slice().reverse().map((x) => `* ${name(x.p)}: ${DOCS[x.k].join(', ')}${x.due ? ` (${x.late ? '기한' : '받을 날'} ${md(x.due)})` : ''}`);
    return ['안녕하세요, 유니버스인베스트먼트입니다.', '', `${co?.name ? `${co.name} ` : ''}정기 보고 자료를 요청드립니다.`, late ? '기한이 지난 자료가 있어 확인 부탁드립니다.' : '', '', ...body, '', '준비되신 자료부터 먼저 보내 주셔도 됩니다.', '일정 조정이 필요하시면 가능하신 날짜를 말씀 주시면 감사하겠습니다.', '', '감사합니다.'].filter((x, i, a) => x || a[i - 1]).join('\n');
  }

  // 반기 보고서에 넣을 요약: to까지 끝난 가장 최근 기간. 매출과 영업이익은 그 회계연도 처음부터의 합
  function brief(co, to) {
    const fy = setOf(co).fy, sc = mainSc(co), R = reader(co?.fin?.act, sc, fy), last = (K) => R.periods(K).filter((p) => end(p, fy) <= to).pop();
    const p = ['q', 'y', 'm'].map(last).filter(Boolean).sort((a, b) => endN(b, fy) - endN(a, fy))[0]; if (!p) return null;
    const g = (k) => R.get(p, k).v;
    return { p, sc, rev: R.ytd(p, 'rev'), op: R.ytd(p, 'op'), cash: g('cash'), debt: debtRatio(g('liab'), g('eq')) };
  }

  /* ---------- 목록과 개요에 쓸 한 줄 ---------- */
  const mainSc = (co) => { const fy = setOf(co).fy, e = (s) => Math.max(-1, ...arr(co?.fin?.act).filter((r) => r && kind(r.p) && (r.sc || 's') === s).map((r) => endN(r.p, fy))); return e('c') > e('s') ? 'c' : 's'; };
  function sumFin(co, today) {
    const fy = setOf(co).fy, l = arr(co?.fin?.act).map((r) => r?.p).filter((p) => kind(p)).sort(byEnd(fy)), p = l[l.length - 1], n = checks(co, mainSc(co), today).length;
    return { t: p ? `${name(p)}${n ? `, 확인 ${n}` : ''}` : n ? '자료 없음, 확인 필요' : '자료 없음', lv: n ? 'warn' : p ? 'ok' : '', due: '', asof: p ? ym(endN(p, fy)) : '' };
  }
  function sumRep(co, today) {
    const l = reports(co, today), wait = l.filter((x) => !x.got && x.due), late = wait.filter((x) => x.late), got = l.find((x) => x.got), set = setOf(co);
    // 다음 기한: 못 받은 것 가운데 빠른 날, 없으면 지금 기간이 끝난 뒤 받을 날
    const next = co?.off || (!l.length && !co?.inv?.date) ? [] : ['m', 'q', 'y'].map((K) => having(K, today, set.fy)).filter((p) => !l.some((x) => x.p === p && x.got)).map((p) => due(p, set)).filter(Boolean);
    return { t: late.length ? `늦음 ${late.length}` : got ? `${name(got.p)} 받음` : wait.length ? '받기 전' : '기록 없음', lv: late.length ? 'warn' : got ? 'ok' : '', due: wait.map((x) => x.due).sort()[0] || next.sort()[0] || '' };
  }

  /* ---------- 표 읽기(붙여넣기, 엑셀) ---------- */
  // 엑셀 칸(SheetJS) → 화면에 보이는 크기의 값. 끝에 쉼표를 붙여 천이나 백만으로 줄여 보이는 서식이면 그만큼 나눈다(머리글의 단위는 보이는 숫자 기준이라)
  function cell(c, isDate) {
    if (!c || c.v == null) return '';
    if (c.t === 'e') return c.w || '#ERR';
    if (c.t !== 'n') return c.v instanceof Date ? c.v : String(c.v);
    const z = String(c.z || '').split(';')[0].replace(/"[^"]*"|\\.|\[[^\]]*\]/g, '');
    if (z.includes('%')) return `${c.v * 100}%`;
    if (isDate) return new Date(Math.round((c.v - 25569) * 86400000)).toISOString().slice(0, 10);
    const m = /[0#?](,+)(?![0#?,])/.exec(z);
    return m ? c.v / 1000 ** m[1].length : c.v;
  }
  const nf = (s) => String(s ?? '').normalize('NFKC').trim();
  // 칸 하나 → { n 숫자, m 칸에 적힌 단위 } | { e 빈 칸 } | { bad 읽지 못함 }
  const MUL = { 원: 1, 천원: 1e3, 만원: 1e4, 백만원: 1e6, 억원: 1e8, 억: 1e8 };
  function num(x) {
    if (typeof x === 'number') return Number.isFinite(x) ? { n: x } : { bad: 1 };
    let s = nf(x).replace(/\s/g, ''), g = 1;
    if (!s || /^[-‐‑–—―.]+$/.test(s) || /^(n\/?a|해당없음|미정)$/i.test(s) || /%$/.test(s)) return { e: 1 };
    if (/^\(.+\)$/.test(s)) { g = -1; s = s.slice(1, -1); }
    if (/^[-−–△▲▵▽▼]/.test(s)) { g = -1; s = s.slice(1); }
    s = s.replace(/^[₩\\]/, '');
    const m = /^(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(원|천원|만원|백만원|억원|억|명)?$/.exec(s);
    return m ? { n: g * Number(m[1].replace(/,/g, '')) || 0, ...(MUL[m[2]] ? { m: MUL[m[2]] } : {}) } : { bad: 1 };
  }
  const unitOf = (s) => { const m = /단위[:은는]?\(?(백만|천|억)?원/.exec(nf(s).replace(/\s/g, '')); return m ? { 백만: 1e6, 천: 1e3, 억: 1e8 }[m[1]] || 1 : null; };
  // 계정 이름: 번호, 주석 표시, 괄호를 떼고 정확히 같은 이름만 맞춘다('현금의 증가' 같은 줄이 현금으로 들어가지 않게)
  const ACCT = {
    rev: '매출액|매출|영업수익|매출합계|총매출|총매출액|순매출액|revenue|sales|netsales', gp: '매출총이익|매출총손익|grossprofit', op: '영업이익|영업손익|operatingprofit|operatingincome|ebit',
    ni: '당기순이익|순이익|당기순손익|순손익|분기순이익|반기순이익|연결당기순이익|연결분기순이익|netincome|netprofit',
    cfo: '영업활동현금흐름|영업활동으로인한현금흐름|영업현금흐름|영업활동순현금흐름|영업활동으로부터의현금흐름|영업에서창출된현금흐름|cfo|operatingcashflow',
    cash: '현금및현금성자산|현금과현금성자산|현금|현금성자산|현금잔액|현금및예금|기말현금|기말의현금|기말현금및현금성자산|기말의현금및현금성자산|기말현금잔액|cash', debt: '차입금|총차입금|차입금합계|차입금총계|이자부부채|이자부차입금|debt',
    assets: '자산총계|총자산|자산합계|자산총액|자산|totalassets', liab: '부채총계|총부채|부채합계|부채총액|부채|totalliabilities', eq: '자본총계|자기자본|총자본|자본합계|자본총액|순자산|자본|totalequity', cap: '자본금|납입자본금|자본금합계',
    head: '인원|인원수|임직원수|임직원|종업원수|직원수|상시근로자수|고용인원|총인원|headcount',
  };
  const WEAK = new Set(['자산', '부채', '자본', '현금및예금']); // 총계 줄이 따로 있으면 그쪽을 씀
  const NAME = new Map(Object.entries(ACCT).flatMap(([k, s]) => s.split('|').map((n) => [n, { k, w: WEAK.has(n) ? 1 : 2 }])));
  '영업손실:op|당기순손실:ni|순손실:ni|분기순손실:ni|매출총손실:gp'.split('|').forEach((s) => { const [n, k] = s.split(':'); NAME.set(n, { k, w: 2, loss: 1 }); });
  '단기차입금|장기차입금|유동성장기차입금|유동성장기부채|유동성사채|사채|전환사채|신주인수권부사채|교환사채'.split('|').forEach((n) => NAME.set(n, { k: 'debt', w: 0, part: 1 })); // 차입금 합계가 없으면 더함
  '보통주자본금|우선주자본금'.split('|').forEach((n) => NAME.set(n, { k: 'cap', w: 0, part: 1 }));
  function acct(label) {
    let s = nf(label).toLowerCase().replace(/\s/g, '').replace(/^수익\(매출액\)$/, '매출액');
    s = s.replace(/^(?:[ivx]+|\d{1,2}|[가-하])[.)]/, '').replace(/^[(\[]\d{1,2}[)\]]/, '').replace(/[(\[][^)\]]*[)\]]/g, '').replace(/[·*:.,'"_\-\s]/g, '');
    return NAME.get(s) || null;
  }
  // 머리글 칸 → { p 기간, mo 월로 읽음, t 'plan'|'act'|'', cum, q 연도 없는 분기나 월, w 숫자만 있어 약함 } | null
  const Y4 = (y) => (y.length === 2 ? 2000 + Number(y) : Number(y)), okY = (y) => y >= 2000 && y <= 2099;
  const SKIP = /달성|증감|차이|비중|구성비|전년|전기|전월|성장률|증가율|비율|yoy|qoq|%/i;
  function period(x, baseY) {
    if (typeof x === 'number') {
      if (Number.isInteger(x) && okY(x)) return { p: String(x), w: 1 };
      if (Number.isInteger(x) && x > 36526 && x < 73050) return { p: new Date((x - 25569) * 86400000).toISOString().slice(0, 7), mo: 1, w: 1 }; // 엑셀 날짜
      if (Number.isInteger(x) && x >= 200001 && x <= 20991231) return { ...period(String(x)), w: 1 };
      return null;
    }
    let s = nf(x).replace(/\s/g, ''); if (!s || s.length > 24 || SKIP.test(s)) return null;
    const r = { p: '', t: /계획|예산|목표|plan|budget/i.test(s) ? 'plan' : /실적|actual/i.test(s) ? 'act' : '' };
    if (/누적|누계|ytd/i.test(s)) r.cum = true; else if (/3개월|당분기/.test(s)) r.cum = false;
    s = s.replace(/사업계획|계획|예산|목표|실적|누적|누계|3개월|당분기|plan|budget|actual|ytd|회계연도|fy|['’()\[\]]/gi, '');
    let m;
    const est = (c) => { if (c && !r.t) r.t = /a/i.test(c) ? 'act' : 'plan'; };
    const Q = (y, q) => { r.p = `${y}Q${q}`; return okY(y) ? r : null; }, M = (y, n) => { r.p = `${y}-${pad(n)}`; r.mo = 1; return okY(y) && n >= 1 && n <= 12 ? r : null; };
    if ((m = /^(\d{4}|\d{2})[년.\-/]?([1-4])(?:분기|q)([aefp])?$/i.exec(s))) { est(m[3]); return Q(Y4(m[1]), m[2]); }
    if ((m = /^([1-4])q(\d{4}|\d{2})([aefp])?$/i.exec(s))) { est(m[3]); return Q(Y4(m[2]), m[1]); }
    if ((m = /^(\d{4}|\d{2})[.\-/]?q([1-4])([aefp])?$/i.exec(s))) { est(m[3]); return Q(Y4(m[1]), m[2]); }
    if ((m = /^(?:(\d{4}|\d{2})년?)?(?:상반기|반기)$/.exec(s))) { r.cum = true; if (m[1]) return Q(Y4(m[1]), 2); r.q = 1; return baseY ? Q(baseY, 2) : r; } // 반기 누적 = 2분기 누적
    if ((m = /^([1-4])(?:분기|q)$/i.exec(s))) { r.q = 1; r.n = `Q${m[1]}`; return baseY ? Q(baseY, m[1]) : r; }
    if ((m = /^(\d{4}|\d{2})[년.\-/]?(\d{1,2})월(?:말|\d{1,2}일)?$/.exec(s))) return M(Y4(m[1]), Number(m[2]));
    if ((m = /^(\d{1,2})월(?:말)?$/.exec(s))) { r.q = 1; r.n = m[1]; return baseY ? M(baseY, Number(m[1])) : r; }
    if ((m = /^(\d{4})[.\-/](\d{1,2})(?:[.\-/](\d{1,2}))?\.?$/.exec(s))) { if (m[3]) r.dd = 1; return M(Number(m[1]), Number(m[2])); }
    if ((m = /^(\d{4})(\d{2})(\d{2})?$/.exec(s))) { r.w = 1; if (m[3]) r.dd = 1; return M(Number(m[1]), Number(m[2])); }
    if ((m = /^(\d{2})[.\-/](\d{2})$/.exec(s))) { r.w = 1; return M(Y4(m[1]), Number(m[2])); }
    if ((m = /^(\d{4})(년|년도)?([aefp])?$/i.exec(s))) { est(m[3]); r.p = m[1]; if (!m[2] && !m[3] && !/fy/i.test(nf(x))) r.w = 1; return okY(Number(m[1])) ? r : null; }
    if ((m = /^(\d{2})(년|년도)?([aefp])?$/i.exec(s)) && (m[2] || m[3] || /fy|['’]/i.test(nf(x)))) { est(m[3]); r.p = String(Y4(m[1])); return r; }
    return s || (!r.t && r.cum == null) ? null : r; // '계획', '누적'처럼 종류만 적힌 칸
  }
  // 붙여넣은 글 → 칸. 탭이 기본, 없으면 세로줄이나 두 칸 넘는 띄어쓰기
  function grid(text) {
    const t = String(text || '').replace(/\r\n?/g, '\n');
    if (t.includes('\t')) {
      const rows = [[]]; let c = '', q = false;
      for (let i = 0; i < t.length; i++) {
        const ch = t[i];
        if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch === '\n' ? ' ' : ch; } else if (ch === '"' && !c) q = true;
        else if (ch === '\t' || ch === '\n') { rows[rows.length - 1].push(c); c = ''; if (ch === '\n') rows.push([]); } else c += ch;
      }
      rows[rows.length - 1].push(c);
      return rows.filter((r) => r.some((x) => x.trim()));
    }
    return t.split('\n').filter((l) => l.trim() && !/^[\s|:\-]+$/.test(l)).map((l) => (l.includes('|') ? l.trim().replace(/^\||\|$/g, '').split('|') : l.trim().split(/\s{2,}/)).map((x) => x.trim()));
  }
  const HEAD = /^(구분|과목|계정|계정과목|항목|기간|내역|단위.*|\(단위.*|연도|년도|회계연도|결산기|)$/;
  // 칸 → { cols[{ p, t, cum, tx }], lines[{ name, k, part, loss, w, vals{ 열 번호: 숫자 } }], unit, bad, flip, noY 연도를 골라야 함 }
  function read(rows, o = {}) {
    let R = arr(rows).map((r) => Array.from(arr(r), (x) => (x instanceof Date ? ym(x.getFullYear() * 12 + x.getMonth()) : x ?? '')));
    const n = Math.max(0, ...R.map((r) => r.length)); let unit = null;
    R.forEach((r) => r.forEach((x) => { if (unit == null && typeof x === 'string' && x.includes('단위')) unit = unitOf(x); }));
    // 계정이 가로로 놓인 표는 뒤집는다
    const down = R.filter((r) => r.slice(0, 3).some((x) => typeof x === 'string' && acct(x))).length, across = Math.max(0, ...R.map((r) => r.filter((x) => typeof x === 'string' && acct(x)).length));
    const flip = across >= 2 && across > down; if (flip) R = Array.from({ length: n }, (_, j) => R.map((r) => r[j] ?? ''));
    const cols = [], lines = []; let H = null, yrs = null, bad = 0, noY = false;
    const colId = (c) => { const i = cols.findIndex((x) => x.p === c.p && x.t === c.t && x.cum === c.cum && (c.p || x.tx === c.tx)); return i >= 0 ? i : cols.push(c) - 1; };
    R.forEach((r) => {
      const lab = r.findIndex((x) => typeof x === 'string' && acct(x)), txt = nf(r.find((x) => nf(x) !== ''));
      if (lab < 0) {
        const c0 = r.map((x) => period(x)), hit = c0.filter(Boolean), headish = HEAD.test(nf(r[0]).replace(/\s/g, ''));
        if (hit.length && (hit.some((x) => !x.w) || headish || !nf(r[0]))) {
          // 두 줄 머리글: 위에 연도나 기간(합친 칸), 아래에 분기나 계획, 실적, 누적
          const up = (j, f) => { for (let i = j; i >= 0; i--) if (yrs?.[i]) return f(yrs[i]) ? yrs[i] : null; return null; };
          H = r.map((x, j) => {
            const c = c0[j]; if (!c) return typeof x === 'string' && SKIP.test(nf(x)) ? { skip: 1 } : null;
            if (c.p) return { ...c, tx: nf(x) };
            if (c.q) { const u = up(j, (y) => kind(y.p) === 'y'), y = u ? Number(u.p) : o.year; if (!u) noY = true; return { ...(period(x, y) || {}), t: c.t || u?.t || '', tx: nf(x), p: y ? period(x, y)?.p || '' : '' }; }
            const u = up(j, (y) => y.p); return { ...(u || { p: '' }), t: c.t || u?.t || '', cum: c.cum ?? u?.cum, tx: [u?.tx, nf(x)].filter(Boolean).join(' ') };
          });
          yrs = H.map((x) => (x && !x.skip && x.p ? x : null));
          return;
        }
        if (!r.some((x, j) => j && num(x).n != null)) return;
      }
      const nm = lab >= 0 ? nf(r[lab]) : txt, a = lab >= 0 ? acct(nm) : null, from = lab >= 0 ? lab + 1 : r.findIndex((x) => nf(x) !== '') + 1, vals = {};
      if (lab < 0 && (!nm || num(nm).n != null)) return;
      let any = false;
      for (let j = from; j < r.length; j++) {
        const h = H?.[j]; if (h?.skip || (H && !h)) continue; // 주석 번호나 증감 열
        const v = num(r[j]); if (v.e) continue;
        if (v.bad) { if (a) bad++; continue; }
        any = true; vals[colId(h ? { p: h.p || '', t: h.t || '', cum: h.cum, mo: h.mo, dd: h.dd, tx: h.tx } : { p: '', t: '', cum: undefined, tx: `${j + 1}번째 칸` })] = v;
      }
      if (any) lines.push({ name: nm, k: a?.k || '', part: a?.part || 0, loss: a?.loss || 0, w: a?.w ?? 2, vals });
    });
    // 월로 적힌 날짜가 분기 말이나 결산월뿐이면 분기, 연으로 읽는다. 화면에서 칸마다 고칠 수 있다
    const fy = o.fy || 12, mo = cols.filter((c) => c.mo && c.p), id = mo.map((c) => idx(c.p, fy));
    const K = !mo.length ? '' : id.every((i) => i === 12) && (new Set(mo.map((c) => c.p)).size > 1 || mo.every((c) => c.dd)) ? 'y' : id.every((i) => i % 3 === 0) && (new Set(mo.map((c) => c.p)).size > 1 || mo.every((c) => c.dd)) ? 'q' : '';
    if (K) mo.forEach((c) => { c.p = at(K, endN(c.p, fy), fy); });
    return { cols, lines, unit, bad, flip, noY };
  }
  // 읽은 표와 고른 조건 → 저장할 줄. 같은 기간과 계정이 둘이면 총계 이름, 당기값, 먼저 나온 줄 순서로 하나만 쓰고 dup에 센다
  // o { t 기본 종류, sc, unit, cumPl 손익 누적, cumCf 현금흐름 누적 }
  function build(tb, o) {
    const slot = new Map(), out = new Map(); let dup = 0, big = 0;
    tb.lines.map((l, i) => ({ l, i })).filter((x) => x.l.k && BY[x.l.k]).forEach(({ l, i }) => Object.entries(l.vals).forEach(([j, x]) => {
      const c = tb.cols[j]; if (!kind(c.p)) return;
      const f = BY[l.k].f, t = c.t || o.t, cum = !!f && kind(c.p) !== 'y' && (c.cum ?? (l.k === 'cfo' ? o.cumCf : o.cumPl)) === true;
      let v = l.k === 'head' ? x.n : x.n * (x.m || o.unit); if (l.loss) v = -Math.abs(v);
      v = Math.round(v) || 0; if (!Number.isSafeInteger(v)) { big++; return; }
      const id = `${t}|${c.p}|${l.k}`, list = slot.get(id) || []; list.push({ v, cum, part: l.part, w: l.w, i }); slot.set(id, list);
    }));
    slot.forEach((list, id) => {
      const [t, p, k] = id.split('|'), tot = list.filter((x) => !x.part).sort((a, b) => b.w - a.w || a.cum - b.cum || a.i - b.i), parts = list.filter((x) => x.part);
      let v, cum;
      if (tot.length) { ({ v, cum } = tot[0]); dup += tot.slice(1).filter((x) => x.w === tot[0].w && x.cum === cum && x.v !== v).length; } else { v = parts.reduce((s, x) => s + x.v, 0); cum = parts[0].cum; }
      const key = `${t}|${p}`; if (!out.has(key)) out.set(key, { t, p, sc: o.sc, v: {}, cum: [], u: o.unit });
      const r = out.get(key); r.v[k] = v; if (cum) r.cum.push(k);
    });
    return { rows: [...out.values()], dup, big };
  }
  const find = (f, r) => arr(f?.[r.t]).find((x) => x && x.p === r.p && (x.sc || 's') === r.sc);
  // 지금 자료와 견줘 새로 들어가는 값, 바뀌는 값
  function diff(f, rows) {
    const chg = []; let add = 0, same = 0;
    rows.forEach((r) => { const old = find(f, r); Object.entries(r.v).forEach(([k, v]) => { const b = old?.v?.[k]; if (!fin(b)) add++; else if (b === v && arr(old.cum).includes(k) === r.cum.includes(k)) same++; else chg.push({ t: r.t, p: r.p, k, from: b, to: v }); }); });
    return { add, same, chg };
  }
  // 저장: 적은 계정만 덮고 나머지는 둔다. 틀이 다시 읽은 자료에 한 번 더 불러도 결과가 같다. full이면 그 기간을 통째로 바꾼다(직접 입력)
  function apply(co, rows, meta = {}) {
    const f = co.fin && typeof co.fin === 'object' ? co.fin : (co.fin = {}); f.plan = arr(f.plan); f.act = arr(f.act);
    rows.forEach((r) => {
      let x = find(f, r); if (!x) f[r.t].push(x = { id: `${r.t}-${r.p}-${r.sc}`, p: r.p, sc: r.sc, v: {} });
      const keep = meta.full ? [] : arr(x.cum).filter((k) => !(k in r.v));
      x.v = meta.full ? { ...r.v } : { ...x.v, ...r.v };
      x.cum = [...keep, ...arr(r.cum)]; x.u = meta.full ? r.u || 1 : Math.max(x.u || 1, r.u || 1);
      if (r.aud !== undefined) { if (r.aud) x.aud = r.aud; else delete x.aud; }
      if (r.src !== undefined) x.src = r.src;
      if (meta.at) x.at = meta.at; if (meta.by) x.by = meta.by;
    });
    return co;
  }

  /* ---------- 보여 주기 ---------- */
  const cm = (n) => Math.abs(n).toLocaleString('ko-KR');
  // 단위를 잘못 골랐는지 눈으로 알 수 있게 읽는 금액: 12억 3,400만 원
  function won(n) {
    if (!fin(n)) return ''; const s = n < 0 ? '-' : ''; let a = Math.abs(n);
    if (a < 1e4) return `${s}${cm(a)}원`;
    a = Math.round(a / 1e4) * 1e4; // 만 원 아래 반올림
    const jo = Math.floor(a / 1e12), eok = Math.floor((a % 1e12) / 1e8), man = Math.floor((a % 1e8) / 1e4);
    return `${s}${[jo && `${cm(jo)}조`, eok && `${cm(eok)}억`, man && !jo && `${cm(man)}만`].filter(Boolean).join(' ')} 원`;
  }
  // 표 단위: 가장 큰 값이 1억 원 아래면 천 원, 1조 원부터 억 원, 그 사이 백만 원
  const showUnit = (vals) => { const m = Math.max(0, ...vals.filter(fin).map(Math.abs)); return m >= 1e12 ? 1e8 : m >= 1e8 || !m ? 1e6 : 1e3; };
  const show = (v, u) => { if (!fin(v)) return ''; const n = Math.round(v / u); return `${n < 0 ? '-' : ''}${cm(n)}`; };

  // '예시로 보기'용 지어낸 자료. 받을 날이 지난 기간까지 8개 분기와 계획, 경영보고. i는 예시 회사 순서(둘째 회사는 최근 분기를 아직 못 받음)
  function demo(today, i = 0, from = '') {
    const act = [], plan = [], rep = [], set = { fy: 12, d: DUE }, z = i ? 0.4 : 1, r6 = (v) => Math.round(v * z) * 1e6;
    let last = shift(having('q', today, 12), -1, 12); if (due(last, set) >= today) last = shift(last, -1, 12);
    for (let n = 0; n < 8; n++) {
      const p = shift(last, n - 7, 12), miss = i && n === 7, rev = r6(620 + n * 45 + (n % 4 === 3 ? 90 : 0)), gp = r6((620 + n * 45) * 0.42), op = gp - r6(430 + n * 12), assets = r6(6400 - n * 90), liab = r6(2100 + n * 60);
      const x = { p, sc: 's', u: 1e6, cum: [] };
      if (!miss) act.push({ id: `act-${p}-s`, ...x, v: { rev, gp, op, ni: op - r6(15), cfo: r6(-210), cash: r6(3900 - n * 210), debt: r6(1200), assets, liab, eq: assets - liab, cap: r6(500), head: Math.round((31 + n) * z) } });
      if (n > 3) plan.push({ id: `plan-${p}-s`, ...x, v: { rev: r6(700 + n * 40), op: r6(-120 + n * 6), cash: r6(3950 - n * 205), head: Math.round((32 + n) * z) } });
      if (!miss && n > 3 && (!from || end(p, 12) >= from)) rep.push({ id: `rep-${p}`, p, due: '', got: addD(due(p, set), n === 6 ? 5 : -6), files: [], good: '신규 고객 2곳 계약', bad: n === 6 ? '주요 부품 납기 지연' : '', next: '양산 설비 도입', ask: n === 7 ? '후속 투자 일정 협의' : '' });
    }
    return { fin: { act, plan }, rep };
  }

  return { KEYS, BY, FLOW, UNITS, AUD, SC, DUE, DOCS, setOf, kind, start, end, having, shift, name, due, idx, fyear, byEnd: (fy) => byEnd(fy), ym, endN, reader, rate, growth, debtRatio, erosion, yearAgo, runway, planYtd, expected, missing, checks, signals, reports, recvOf, syncRecv, request, brief, cell,
    mainSc, sumFin, sumRep, num, unitOf, acct, period, grid, read, build, diff, apply, won, showUnit, show, demo, far, addD, gapD };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = AFE;
