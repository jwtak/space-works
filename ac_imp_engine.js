/* 사후관리 › 손상 검토 계산(2026-12-30). 화면은 ac_imp.js, 시험은 _ac_use_test.mjs. 브라우저 API를 쓰지 않는다.
   신호 목록은 안내 trouble-2, trouble-3과 `규정 원문`의 손상차손 가이드라인(2025). 근거 본문은 코드에 넣지 않고 안내(aftercare.json)에서 보여 준다.
   자동 표시는 '검토 필요'까지만. 손상인지와 금액은 사람이 고른 결론과 회수가능액으로만 정한다.
   co.imp = [{ id, date, who, sig{ 신호: 'y'|'n' }, note{ 신호: 글 }, est(설립일), cap(자본금), book, m('round'|'nav'|'direct'), round{ date, name, price, shares, ok }, nav{ asof, equity, stake }, direct, lim(취득원가 한도, 기본 켬),
     why, concl, reason, next, meet{ date, who, t }, files[{ name, path }], rec, loss, pct(저장할 때의 계산값) }]  금액은 원 단위 정수, 지분율은 % */
const AIE = (() => {
  const GRP = { a: '영업정지에 준하는 상태', b: '그 밖의 손상사건', c: '세 가지를 모두 채울 때' };
  const SIG = [['a1', '부도'], ['a2', '휴업, 폐업'], ['a3', '당좌거래 정지'], ['a4', '청산'], ['a5', '조업 중단 3개월 이상'], ['a6', '자산 10% 이상 압류, 강제집행'], ['a7', '세금 납기 전 납부고지'], ['a8', '파산 신청'], ['a9', '회생 신청 기각, 폐지, 불인가'], ['a10', '그 밖에 사업을 잇기 어려운 사건'],
    ['b1', '자본전액잠식'], ['b2', '감사의견 비적정'], ['b3', '원금 연체 1일 이상'], ['b4', '이자 연체 90일 이상'], ['b5', '임금 체불 3개월 이상'], ['b6', '기한이익 상실'], ['b7', '회생 신청이나 진행'], ['b8', '워크아웃, 채권단 자율협약'], ['b9', '채무 재조정'], ['b10', '재무약정 등 제한적 신용공여'], ['b11', '거액 소송 패소'], ['b12', '재무 악화로 시장성 상실'], ['b13', '비정상 금리 채무증권 취득'], ['b14', '지난 손상 사유가 계속됨'], ['b15', '그 밖에 준하는 사유'],
    ['c1', '자본잠식률 50% 이상'], ['c2', '2년 연속 영업손실'], ['c3', '2년 연속 매출 감소']].map(([k, t]) => ({ k, t, g: k[0] }));
  const METH = { round: '최근 거래가', nav: '순자산 지분 몫', direct: '직접 입력' }, CONCL = ['손상 없음', '손상 인식', '추가 확인'], MEMO = 1000; // 비망가액
  const isN = (v) => typeof v === 'number' && Number.isFinite(v), arr = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
  const isD = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s), p2 = (n) => String(n).padStart(2, '0');
  const lastD = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  const addM = (s, n) => { const t = +s.slice(0, 4) * 12 + +s.slice(5, 7) - 1 + n, y = Math.floor(t / 12), m = t - y * 12 + 1; return `${y}-${p2(m)}-${p2(Math.min(+s.slice(8, 10), lastD(y, m)))}`; };
  // 날짜가 든 사업연도의 마지막 날. fy는 결산월
  const fyEnd = (s, fy = 12) => { const y = +s.slice(0, 4) + (+s.slice(5, 7) > fy ? 1 : 0); return `${y}-${p2(fy)}-${p2(lastD(y, fy))}`; };
  const eok = (n) => { const a = Math.abs(n); return a >= 1e8 ? `${(Math.round(n / 1e7) / 10).toLocaleString('ko-KR')}억 원` : a >= 1e4 ? `${Math.round(n / 1e4).toLocaleString('ko-KR')}만 원` : `${Math.round(n).toLocaleString('ko-KR')}원`; };
  const pctT = (x) => (x == null ? '' : `${Math.round(x * 1000) / 10}%`);

  const list = (co) => arr(co?.imp).slice().sort((a, b) => (a.date || '').localeCompare(b.date || '') || String(a.at || '').localeCompare(String(b.at || '')));
  // 지금 검토(rv)보다 앞선 검토. 새 검토면 맨 끝 것
  const prevOf = (co, rv) => list(co).filter((x) => x.id !== rv?.id && (!isD(rv?.date) || (x.date || '') <= rv.date)).pop() || null;

  /* 숫자로 알 수 있는 신호 → { 신호: { v: true|false|null(자료 없음), why } }
     잠식률의 자본금은 검토에 직접 넣은 값이 먼저. 2년 연속은 투자일이 든 사업연도와 그다음 연도부터 센다(ac_fin_engine.js signals와 같은 기준) */
  function autos(co, rv) {
    const Y = fin(co), o = {}, L = Y.last, n = Y.years.length, a = Y.years[n - 1], b = Y.years[n - 2], c = Y.years[n - 3], tag = Y.sc === 'c' ? ', 연결 기준' : '', no = { v: null, why: '' };
    const lbl = (e) => `${e.slice(0, 4)}년 ${+e.slice(5, 7)}월`, next = (p, q) => !!p && !!q && addM(`${p.end.slice(0, 7)}-01`, 12).slice(0, 7) === q.end.slice(0, 7);
    o.b1 = L ? { v: L.eq <= 0, why: `${lbl(L.end)} 자본총계 ${eok(L.eq)}${tag}` } : no;
    o.b2 = Y.aud ? { v: ['한정', '부적정', '의견거절'].includes(Y.aud.v), why: `${Y.aud.end.slice(0, 4)}년 ${Y.aud.v}` } : no; // 초도감사 한정은 뺌
    const E = a && isN(a.eq) ? a : L, cap = isN(rv?.cap) ? rv.cap : E?.cap;
    if (E && isN(cap) && cap > 0) { const r = (cap - E.eq) / cap; o.c1 = { v: r >= 0.5, why: `${lbl(E.end)} 자본잠식률 ${pctT(Math.max(0, r))}${tag}` }; } else o.c1 = no;
    const inR = next(b, a) && (!isD(co?.inv?.date) || b.end >= fyEnd(co.inv.date, Y.fy));
    o.c2 = inR && isN(a.op) && isN(b.op) ? { v: a.op < 0 && b.op < 0, why: `영업이익 ${b.end.slice(0, 4)}년 ${eok(b.op)}, ${a.end.slice(0, 4)}년 ${eok(a.op)}${tag}` } : no;
    o.c3 = inR && next(c, b) && [a, b, c].every((x) => isN(x.rev)) ? { v: a.rev < b.rev && b.rev < c.rev, why: `매출 ${[c, b, a].map((x) => `${x.end.slice(0, 4)}년 ${eok(x.rev)}`).join(', ')}${tag}` } : no;
    return o;
  }
  // 신호 모으기: 사람이 고른 값이 먼저, 안 골랐으면 숫자로 본 값
  function signals(co, rv) {
    const A = autos(co, rv), S = SIG.map((s) => { const m = rv?.sig?.[s.k] || '', a = A[s.k] || null; return { ...s, m, auto: a, on: m ? m === 'y' : a?.v === true, by: m ? 'hand' : a?.v === true ? 'auto' : '' }; });
    const on = (g) => S.filter((s) => s.g === g && s.on), all3 = on('c').length === 3;
    const hits = [...on('a'), ...on('b'), ...(all3 ? on('c') : [])];
    return { list: S, hits, a: on('a').length > 0, b: on('b').length > 0, c: all3, need: hits.length > 0, left: S.filter((s) => !s.m && s.auto?.v == null).length };
  }
  // 모태 기준에서 따로 정한 사정. 신호를 지우지 않고 알리기만 한다
  function tags(co, rv, fund, sg) {
    const o = [], d = rv?.date, v = co?.inv || {};
    if (isD(d) && isD(v.date) && d <= fyEnd(v.date, +fund?.fy || 12) && (sg.b || sg.c)) o.push('투자한 사업연도 안. 모태 기준은 그 밖의 손상사건을 다음 사업연도부터 검토');
    if (isD(d) && isD(rv?.est) && d <= addM(rv.est, 60) && sg.b) o.push('업력 5년 이내. 모태 기준은 그 밖의 손상사건을 검토하지 않음');
    if (sg.a || sg.list.find((s) => s.k === 'b1').on) o.push(`모태 기준 회수가능액은 ${MEMO.toLocaleString('ko-KR')}원${sg.a ? ', 명백한 반증이 있으면 제외' : ''}`);
    if (['CB', 'BW'].includes(v.kind)) o.push('전환 전 채권은 일반 회사채 가치로 평가. 회수가능액 직접 입력');
    return o;
  }

  // 회수가능액. raw 계산값, rec 취득원가 한도를 넣은 값, cut 한도에 걸렸는지, miss 빠진 칸
  function recover(co, rv) {
    const inv = co?.inv || {}, m = rv?.m, bad = (miss) => ({ raw: null, rec: null, cut: false, miss }); let raw;
    if (m === 'round') { const p = rv.round?.price, n = rv.round?.shares ?? inv.shares; if (!isN(p) || p < 0) return bad('주당 가격'); if (!isN(n) || n <= 0) return bad('보유 주식 수'); raw = p * n; }
    else if (m === 'nav') { const e = rv.nav?.equity, s = rv.nav?.stake ?? inv.stake; if (!isN(e)) return bad('순자산'); if (!isN(+s) || s === '' || s == null || +s <= 0 || +s > 100) return bad('지분율'); raw = e <= 0 ? MEMO : e * +s / 100; }
    else if (m === 'direct') { if (!isN(rv.direct) || rv.direct < 0) return bad('회수가능액'); raw = rv.direct; } else return bad('계산 방법');
    raw = Math.round(raw);
    const cost = isN(inv.amount) && inv.amount > 0 ? inv.amount : null, cut = rv.lim !== false && cost != null && raw > cost;
    return { raw, rec: cut ? cost : raw, cut, miss: '' };
  }
  // 손상 금액 = 장부금액에서 회수가능액을 뺀 값, 음수면 0
  function loss(book, rec) {
    if (!isN(book) || book < 0 || !isN(rec)) return { loss: null, pct: null };
    const l = Math.max(0, book - rec); return { loss: l, pct: book > 0 ? l / book : null };
  }
  // 새 검토의 장부금액 기본값: 지난 검토에서 손상을 인식했으면 그때 회수가능액, 아니면 그때 장부금액, 첫 검토는 투자금액
  const bookOf = (co, prev) => (prev && isN(prev.book) ? (prev.concl === '손상 인식' && isN(prev.rec) ? Math.min(prev.rec, prev.book) : prev.book) : isN(co?.inv?.amount) ? co.inv.amount : '');

  function review(co, rv, fund) {
    const sg = signals(co, rv), r = recover(co, rv), l = loss(rv?.book, r.rec), warn = [];
    if (rv?.concl === '손상 없음' && l.loss > 0) warn.push('회수가능액이 장부금액보다 작은데 결론은 손상 없음');
    if (rv?.concl === '손상 인식' && !(l.loss > 0)) warn.push(l.loss == null ? '손상 금액이 비어 있음' : '손상 금액이 0원인데 결론은 손상 인식');
    if (rv?.concl === '손상 없음' && sg.need && !String(rv.reason || '').trim()) warn.push('신호가 있는데 판단 이유가 비어 있음');
    if (rv?.concl && !String(rv.why || '').trim() && rv.m) warn.push('회수가능액 근거가 비어 있음');
    if (isN(rv?.book) && rv.book < 0) warn.push('장부금액이 음수');
    return { sg, tags: tags(co, rv, fund, sg), ...r, ...l, warn, state: rv?.concl || (sg.need ? '검토 필요' : '결론 전') };
  }
  // 지난 검토와 비교. 새로 생긴 신호와 없어진 신호는 사람이 고른 것과 그때 숫자로 본 것(hit에 저장)으로
  function compare(cur, prev) {
    const row = (t, k, f) => ({ t, k, a: prev?.[k] ?? null, b: cur?.[k] ?? null, d: f && isN(prev?.[k]) && isN(cur?.[k]) ? cur[k] - prev[k] : null }), H = (x) => new Set(arr0(x?.hit)), p = H(prev), c = H(cur), nm = (k) => SIG.find((s) => s.k === k)?.t || k;
    return { rows: [row('장부금액', 'book', 1), row('회수가능액', 'rec', 1), row('손상 금액', 'loss', 1), row('손상 비율', 'pct', 1), row('결론', 'concl')], add: [...c].filter((k) => !p.has(k)).map(nm), gone: [...p].filter((k) => !c.has(k)).map(nm) };
  }
  const arr0 = (v) => (Array.isArray(v) ? v : typeof v === 'string' && v ? v.split(',') : []);

  // 목록과 개요의 한 줄. 마지막 검토 때 없던 신호가 재무에 새로 보이면 다시 '검토 필요'
  function sum(co, today) {
    const L = list(co), x = L[L.length - 1];
    if (!x) { const s = signals(co, null); return { t: s.need ? '검토 필요' : '검토 전', lv: s.need ? 'warn' : '', due: '' }; }
    const due = isD(x.next) ? x.next : '', late = !!due && !!today && due < today, s = signals(co, { cap: x.cap }), seen = new Set(arr0(x.hit)), fresh = s.hits.some((h) => !seen.has(h.k) && x.sig?.[h.k] !== 'n');
    let t, lv;
    if (fresh) { t = '검토 필요'; lv = 'warn'; } else if (x.concl === '손상 인식') { t = x.pct == null ? '손상 인식' : `손상 인식 ${pctT(x.pct)}`; lv = 'bad'; } else if (x.concl === '추가 확인') { t = '추가 확인'; lv = 'warn'; } else if (x.concl === '손상 없음') { t = '손상 없음'; lv = 'ok'; }
    else { t = signals(co, x).need ? '검토 필요' : '결론 전'; lv = 'warn'; } // 결론 전이면 검토 화면(review)처럼 지금 신호로
    return { t: late ? `${t}, 검토일 지남` : t, lv: late && lv !== 'bad' ? 'warn' : lv, due };
  }

  /* 재무 화면의 자료(ac_fin_engine.js AFE) → { years[{ end, rev, op, eq, cap }] 연도순, last{ end, eq, cap } 가장 최근 자본, aud{ end, v } 최근 감사의견, sc, fy }.
     기준은 별도재무제표, 별도가 없으면 연결. AFE가 없으면 빈 값 */
  const F = typeof AFE !== 'undefined' ? AFE : typeof require === 'function' ? require('./ac_fin_engine.js') : null;
  function fin(co) {
    const none = { years: [], last: null, aud: null, sc: 's', fy: 12 }; if (!F || !arr(co?.fin?.act).length) return none;
    const fy = F.setOf(co).fy, s = F.reader(co.fin.act, 's', fy), sc = s.M.size ? 's' : 'c', R = sc === 's' ? s : F.reader(co.fin.act, 'c', fy), g = (p, k) => R.get(p, k).v;
    const years = R.periods('y').map((p) => ({ end: F.end(p, fy), rev: g(p, 'rev'), op: g(p, 'op'), eq: g(p, 'eq'), cap: g(p, 'cap') })).sort((a, b) => a.end.localeCompare(b.end));
    const eqs = ['y', 'q', 'm'].flatMap((k) => R.periods(k)).filter((p) => isN(g(p, 'eq'))).map((p) => ({ end: F.end(p, fy), eq: g(p, 'eq'), cap: g(p, 'cap') })).sort((a, b) => a.end.localeCompare(b.end)), last = eqs.pop() || null;
    if (last && !isN(last.cap)) last.cap = [...eqs].reverse().find((x) => isN(x.cap))?.cap ?? null;
    const au = arr(co.fin.act).filter((r) => r.aud && F.kind(r.p) === 'y').sort((a, b) => b.p.localeCompare(a.p))[0];
    return { years, last, aud: au ? { end: F.end(au.p, fy), v: au.aud } : null, sc, fy };
  }
  return { GRP, SIG, METH, CONCL, MEMO, list, prevOf, autos, signals, tags, recover, loss, bookOf, review, compare, sum, fin, fyEnd, addM, eok, pctT, isN, isD, hitOf: (co, rv) => signals(co, rv).hits.map((s) => s.k).join(',') };
})();
if (typeof module !== 'undefined') module.exports = AIE;
