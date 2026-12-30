/* 사후관리 › 사용 실사 계산(2026-12-30). 화면은 ac_use.js, 시험은 _ac_use_test.mjs. 브라우저 API를 쓰지 않는다.
   점검표 엑셀(팀 파일함 `04. 펀드 결성/투자금 사용내역 점검표.xlsx`)의 수식과 같은 답을 내야 한다. 수식을 바꾸면 여기 calc와 cells도 같이 고칠 것.
   근거와 확인 필요 사항은 `투자 사후관리 노트.md` 7장. 모태 자펀드가 아니면 기한은 계약에 정한 경우에만 둔다.
   co.use = { cfg{ min, pct, burn, m1, m2, clause('있음'|''), asof, bank, hasT('있음'|'없음'|'') }, op{ scope, limit, view, bad },
     plan[{ id, item, ic, ct, why }], tx[{ id, d, item, to, memo, amt, rel, lp, ev }], target[{ id, d, kind, to, rel, amt, src, ok, rep, memo }],
     audits[{ id, kind('1차 실사'|'재실사'), date, firm, used, view, rep, next, files[{ name, path }] }], selfs[자체 점검, 모양은 audits와 같음] }
   audits는 회계법인 실사만 둔다. 보고 일정(ac_engine.js schedule)이 이 배열의 날짜로 끝났는지 본다. 금액은 원 단위 정수, 읽지 못한 금액은 글자 그대로 두고 '확인'에 올린다 */
const AUE = (() => {
  const DEF = { min: 10000000, pct: 0.05, burn: 0.7, m1: 12, m2: 24 };
  const REL = ['해당 없음', '이해관계인', '특수관계인'], AUD = ['1차 실사', '재실사'], TK = ['자금 대여', '주식 매입'], TS = ['투자금', '자체 자금', '기타'];
  const LIM = { plan: 40, tx: 500, target: 30, who: 200 }; // 점검표에 있는 줄 수
  const isN = (v) => typeof v === 'number' && Number.isFinite(v);
  const n0 = (v) => (isN(v) ? v : 0);
  const arr = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
  const blank = (v) => v == null || v === '';
  // 엑셀 TRIM과 같게: 앞뒤 빈칸을 떼고 사이 빈칸은 하나로. 대소문자는 SUMIFS처럼 가리지 않는다
  const trim = (s) => String(s ?? '').replace(/ {2,}/g, ' ').replace(/^ | $/g, '');
  const key = (s) => trim(s).toLowerCase();
  const r2 = (x) => Math.sign(x) * Math.round(Math.abs(x) * 100 + 1e-6) / 100; // 엑셀 ROUND(x, 2)
  // 같은 거래처의 다른 표기 찾기: 회사 형태, 빈칸, 문장부호를 뺀 이름
  const norm = (s) => String(s ?? '').normalize('NFKC').replace(/\((주|유|재|사)\)|주식회사|유한회사|유한책임회사/g, '').replace(/[\s(),.\-_·&'"/]/g, '').toLowerCase();

  /* ---------- 날짜 ---------- */
  const p2 = (n) => String(n).padStart(2, '0');
  const mk = (y, m, d) => { const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? `${y}-${p2(m)}-${p2(d)}` : ''; };
  const utc = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  const isD = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !!mk(+s.slice(0, 4), +s.slice(5, 7), +s.slice(8, 10));
  const serial = (s) => Math.round(utc(s) / 864e5) + 25569;
  const unserial = (n) => { const t = new Date((Math.floor(n) - 25569) * 864e5); return `${t.getUTCFullYear()}-${p2(t.getUTCMonth() + 1)}-${p2(t.getUTCDate())}`; };
  const days = (a, b) => Math.round((utc(a) - utc(b)) / 864e5);
  // 엑셀 EDATE와 같게: 없는 날이면 그 달 말일
  function edate(s, m) {
    if (!isD(s)) return '';
    const t = +s.slice(0, 4) * 12 + (+s.slice(5, 7) - 1) + Math.trunc(m), y = Math.floor(t / 12), mo = t - y * 12;
    return `${y}-${p2(mo + 1)}-${p2(Math.min(+s.slice(8, 10), new Date(Date.UTC(y, mo + 1, 0)).getUTCDate()))}`;
  }
  // 다음 날부터 센 n영업일째. holi는 { 'YYYY-MM-DD': 이름 }(holidays.js)
  function bizAdd(s, n, holi) {
    if (!isD(s)) return '';
    let t = serial(s), k = 0;
    while (k < n) { t++; const d = unserial(t), w = new Date(utc(d)).getUTCDay(); if (w && w !== 6 && !(holi && holi[d])) k++; }
    return unserial(t);
  }
  // 엑셀 일련번호, 2026-01-02, 2026.1.2, 20260102, 26/01/02, 2026년 1월 2일. 못 읽으면 ''
  function toD(v) {
    if (v instanceof Date) return Number.isNaN(+v) ? '' : `${v.getFullYear()}-${p2(v.getMonth() + 1)}-${p2(v.getDate())}`;
    if (isN(v)) return v >= 20000 && v < 80000 ? unserial(v) : v >= 19000101 && v <= 21001231 ? toD(String(v)) : '';
    const s = String(v ?? '').trim(); let m;
    if ((m = /^(\d{4})(\d{2})(\d{2})$/.exec(s))) return mk(+m[1], +m[2], +m[3]);
    if ((m = /^(\d{4}|\d{2})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})(?!\d)/.exec(s))) return mk(+m[1] < 100 ? 2000 + +m[1] : +m[1], +m[2], +m[3]);
    return '';
  }
  // 1,000,000원, (1,000), △1,000 → 수. 빈 칸은 '', 못 읽으면 글자 그대로
  function toN(v) {
    if (isN(v)) return Math.round(v);
    const s = String(v ?? '').trim(); if (!s) return '';
    const neg = /^\(.*\)$/.test(s) || /^[-−△▲]/.test(s), t = s.replace(/^\(|\)$/g, '').replace(/^[-−△▲]\s*/, '').replace(/[₩\\,\s]/g, '').replace(/원$/, '');
    return /^\d+(\.\d+)?$/.test(t) ? Math.round(+t) * (neg ? -1 : 1) || 0 : s;
  }

  /* ---------- 자료 ---------- */
  // 빠진 칸을 채운 사용 실사 자료. 원본은 고치지 않는다
  function norm0(use) {
    const u = use && typeof use === 'object' ? use : {}, c = u.cfg && typeof u.cfg === 'object' ? u.cfg : {}, cfg = { clause: '', asof: '', bank: '', hasT: '', ...c };
    Object.keys(DEF).forEach((k) => { if (!isN(c[k]) || c[k] <= 0) cfg[k] = DEF[k]; });
    return { cfg, op: { scope: '', limit: '', view: '', bad: '', ...(u.op || {}) }, plan: arr(u.plan), tx: arr(u.tx), target: arr(u.target), audits: arr(u.audits), selfs: arr(u.selfs) };
  }
  const byDate = (a, b) => (a.d || '9999').localeCompare(b.d || '9999');

  /* 점검표 다섯 시트의 계산. 줄 순서는 날짜순(잔액과 누적 집행률이 날짜를 따라감), 날짜가 없는 줄은 끝 */
  function calc(co, today) {
    const U = norm0(co?.use), c = U.cfg, inv = co?.inv || {}, has = isN(inv.amount), A = n0(inv.amount), start = isD(inv.date) ? inv.date : '';
    const tx = U.tx.map((x, i) => [x, i]).sort((a, b) => byDate(a[0], b[0]) || a[1] - b[1]).map(([x]) => x);
    const items = new Set(U.plan.map((p) => key(p.item)).filter(Boolean));
    const sAll = new Map(), sItem = new Map(), sPlan = new Map(), add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);
    tx.forEach((x) => { const v = n0(x.amt), k = key(x.to), i = key(x.item); add(sAll, k, v); add(sItem, `${k}\n${i}`, v); add(sPlan, i, v); });
    const pctMin = A > 0 ? r2(A * c.pct) : null, must = (v) => v >= c.min || (pctMin != null && v >= pctMin);
    let cum = 0;
    const rows = tx.map((x, i) => {
      const f = !blank(x.amt), k = key(x.to), it = key(x.item);
      cum += n0(x.amt);
      const inItem = f && k ? sItem.get(`${k}\n${it}`) : null, all = f && k ? sAll.get(k) : null, top = [x.amt, inItem, all].filter(isN);
      let chk = '';
      if (!f) chk = [x.d, x.item, x.to, x.memo].some((v) => !blank(v)) ? '금액 없음' : '';
      else if (!isN(x.amt)) chk = '금액이 숫자가 아님';
      else if (!it || !k || !x.d) chk = '날짜, 비목, 거래처 확인';
      else if (!items.has(it)) chk = '① 에 없는 비목';
      else if (start && x.d < start) chk = '집행일보다 앞섬';
      else if (!trim(x.ev)) chk = '증빙 없음';
      return { ...x, no: f ? i + 1 : null, left: f && has ? A - cum : null, cum: f && A ? cum / A : null, inItem, all, must: f ? must(top.length ? Math.max(...top) : 0) : null, chk };
    });
    const used = cum, rate = A ? used / A : null, ok = rate == null ? null : used >= r2(A * c.burn);
    const plan = U.plan.map((p) => {
      const on = !!trim(p.item), u = on ? sPlan.get(key(p.item)) || 0 : null, ct = n0(p.ct), same = on ? n0(p.ic) === ct && u <= ct : null;
      return { ...p, used: u, diff: on ? u - ct : null, pct: on && ct ? u / ct : null, same, need: same === false && !trim(p.why) };
    });
    const tot = plan.reduce((t, p) => ({ ic: t.ic + n0(p.ic), ct: t.ct + n0(p.ct), used: t.used + n0(p.used), diff: t.diff + n0(p.diff) }), { ic: 0, ct: 0, used: 0, diff: 0 });
    tot.pct = tot.ct ? tot.used / tot.ct : null;
    const W = new Map();
    tx.forEach((x) => {
      const k = key(x.to); if (!k || blank(x.amt)) return;
      const w = W.get(k) || W.set(k, { name: trim(x.to), n: 0, amt: 0, rel: 0, lp: 0 }).get(k);
      w.n++; w.amt += n0(x.amt);
    });
    tx.forEach((x) => { const w = W.get(key(x.to)); if (!w) return; if (/관계인$/.test(x.rel || '')) w.rel++; if (x.lp === '예') w.lp++; }); // 점검표처럼 금액이 빈 줄도 셈
    const who = [...W.values()].map((w) => ({ ...w, pct: A ? w.amt / A : null, must: must(w.amt) }));
    // 표기만 다른 거래처: 합치면 기준에 닿는지까지 본다(점검표는 이름이 다르면 다른 곳으로 셈)
    const G = new Map(); who.forEach((w) => { const k = norm(w.name); if (k) (G.get(k) || G.set(k, []).get(k)).push(w); });
    const alias = [...G.values()].filter((l) => l.length > 1).map((l) => { const amt = l.reduce((s, w) => s + w.amt, 0); return { names: l.map((w) => w.name), amt, hid: must(amt) && l.some((w) => !w.must) }; });
    const target = U.target.map((t) => ({ ...t, pct: isN(t.amt) && A ? t.amt / A : null })), tN = target.filter((t) => t.kind).length;
    const d1 = start ? edate(start, c.m1) : '', d2 = start ? edate(start, c.m2) : '', asof = isD(c.asof) ? c.asof : today || '';
    return { cfg: c, op: U.op, audits: U.audits, selfs: U.selfs, has, amt: A, start, asof, rows, used, left: has ? A - used : null, rate, ok, d1, d2, dday: d1 && asof ? days(d1, asof) : null, mustN: rows.filter((r) => r.must).length, chkN: rows.filter((r) => r.chk).length,
      gap: isN(c.bank) && has ? c.bank - (A - used) : null, plan, tot, who, alias, target, tN, hasTChk: c.hasT === '없음' && tN ? '아래 거래가 있어 있음으로 수정' : c.hasT === '있음' && !tN ? '거래 내용 기재' : c.hasT ? '' : '유무 선택' };
  }

  // 화면 '확인할 것'. 계산은 하되 막지 않는다
  function issues(R) {
    const o = [], put = (t, lv = 'warn') => o.push({ t, lv }), cnt = {};
    if (!R.start) put('투자일 없음'); if (!R.amt) put('투자금액 없음'); else if (R.amt < 0) put('투자금액이 음수', 'bad');
    if (R.amt > 0 && R.used > R.amt) put(`사용금액이 투자금액을 ${won(R.used - R.amt)} 넘음`, 'bad');
    if (R.gap) put(`계좌 잔액과 ${won(Math.abs(R.gap))} 차이`);
    if (R.amt > 0 && R.plan.length && R.tot.ct !== R.amt) put(`계약서 용도 합계와 투자금액이 ${won(Math.abs(R.tot.ct - R.amt))} 차이`);
    const seen = new Set(); R.plan.forEach((p) => { const k = key(p.item); if (k && seen.has(k)) put(`같은 비목 두 번: ${trim(p.item)}`); seen.add(k); });
    const why = R.plan.filter((p) => p.need).length; if (why) put(`용도 불일치 사유 없음 ${why}건`);
    R.rows.forEach((r) => { if (r.chk) cnt[r.chk.replace('① 에 없는 비목', '용도별 표에 없는 비목')] = (cnt[r.chk.replace('① 에 없는 비목', '용도별 표에 없는 비목')] || 0) + 1; });
    const no = R.rows.filter((r) => r.ev === '없음' && !r.chk).length; if (no) cnt['증빙 없음'] = (cnt['증빙 없음'] || 0) + no; // 점검표 수식은 빈 칸만 잡고 '없음'은 지나침
    Object.entries(cnt).forEach(([k, n]) => put(`${k} ${n}건`));
    const neg = R.rows.filter((r) => isN(r.amt) && r.amt < 0).length; if (neg) put(`음수 금액 ${neg}건`);
    R.alias.forEach((a) => put(`같은 곳으로 보이는 거래처: ${a.names.join(', ')}${a.hid ? `. 합치면 ${won(a.amt)}으로 필수 기재` : ''}`));
    if (R.tN && R.hasTChk) put(`대상거래 유무 확인: ${R.hasTChk}`); else if (R.cfg.hasT === '있음' && R.hasTChk) put('대상거래 내용 없음');
    return o;
  }
  const won = (n) => `${Math.round(n || 0).toLocaleString('ko-KR')}원`;
  const pctT = (x) => (x == null ? '' : `${Math.floor(x * 1000 + 1e-9) / 10}%`); // 69.96%가 70%로 보이지 않게 내림

  /* 기한과 상태. fund를 안 주면(목록) 모태 여부를 모르므로 계약 조항이 있을 때만 기한을 둔다.
     basis: motae 가이드라인 권고, contract 계약에 실사 조항, none 계약에 정한 경우만 */
  function status(co, fund, today, holi, R0) {
    const R = R0 || calc(co, today), basis = fund?.motae ? 'motae' : R.cfg.clause === '있음' ? 'contract' : 'none', live = basis !== 'none';
    const last = (k) => R.audits.filter((a) => a.kind === k && isD(a.date)).sort((x, y) => x.date.localeCompare(y.date)).pop() || null;
    const rt = (a) => (isN(a?.used) && R.amt > 0 ? a.used / R.amt : R.rate), pass = (a) => (isN(a?.used) && R.amt > 0 ? a.used >= r2(R.amt * R.cfg.burn) : R.ok === true);
    const a1 = last('1차 실사'), a2 = last('재실사');
    const st = { basis, old: co?.inv?.kind === '구주', a1, a2, r1: a1 ? rt(a1) : null, r2: a2 ? rt(a2) : null, step: '', due: '', lv: '', rep: false };
    if (a2) { st.step = pass(a2) ? '실사 마침' : '추후 재실사'; if (!pass(a2) && isD(a2.next)) st.due = a2.next; }
    else if (a1) { st.step = pass(a1) ? '실사 마침' : '재실사 전'; if (!pass(a1)) st.due = R.d2; }
    else { st.step = '1차 실사 전'; st.due = R.d1; }
    const lastA = a2 || a1; st.rep = !!lastA && !pass(lastA) && !isD(lastA.rep); // 기준 미만이면 미소진 사유와 계획을 보고
    if (!live && !a1 && !a2) { st.step = ''; st.due = ''; }
    // 모태 자펀드의 대상거래 수시보고: 사유 발생일부터 3영업일
    st.tdue = fund?.motae ? R.target.filter((t) => t.kind && isD(t.d) && !isD(t.rep)).map((t) => ({ id: t.id, due: bizAdd(t.d, 3, holi) })) : [];
    const dues = [st.due, ...st.tdue.map((t) => t.due)].filter(Boolean).sort();
    st.next = dues[0] || '';
    if (st.next && today) st.lv = st.next < today ? 'bad' : st.next <= edate(today, 2) ? 'warn' : ''; // 10개월째 자료 요청(노트 6장)
    if (!st.lv && R.amt > 0 && R.used > R.amt) st.lv = 'warn';
    if (!st.lv && st.step === '실사 마침') st.lv = 'ok';
    return st;
  }
  function sum(co, fund, today, holi) {
    const R = calc(co, today), s = status(co, fund, today, holi, R), over = s.due && today && s.due < today;
    if (!R.rows.length && !R.audits.length) return { t: s.old ? '구주 인수' : s.due ? (over ? '실사 기한 지남' : '집행내역 없음') : '입력 전', lv: s.lv, due: s.next };
    return { t: [R.rate == null ? '투자금액 없음' : `집행 ${pctT(R.rate)}`, over ? '실사 기한 지남' : s.step].filter(Boolean).join(', '), lv: s.lv, due: s.next };
  }

  /* ---------- 점검표 엑셀 ---------- */
  const SH = { a: '기준과 요약', b: '① 사용목적 비교', c: '② 집행내역', d: '③ 대상거래', e: '④ 거래처별 누적' };
  // 시트별 입력 칸과 수식 칸의 값. 엑셀을 다시 계산하지 않는 미리보기에서도 값이 보이게 수식의 답도 넣는다
  function cells(co, fund, today) {
    const R = calc(co, today), c = R.cfg, inv = co?.inv || {}, D = (s) => (isD(s) ? { d: serial(s) } : ''), nn = (v) => (v == null ? '' : v);
    const S = { [SH.a]: {}, [SH.b]: {}, [SH.c]: {}, [SH.d]: {}, [SH.e]: {} }, a = S[SH.a], b = S[SH.b], t = S[SH.c], g = S[SH.d], e = S[SH.e];
    const judge = R.ok == null ? '' : R.ok ? '기준 이상. 1차 실사로 종료' : '기준 미만. 1차 실사 뒤 재실사';
    Object.assign(a, { B5: co?.name || '', B6: fund?.name || '', B7: D(R.start), B8: R.has ? R.amt : '', B9: inv.kind || '', B10: D(R.asof), B13: c.min, B14: c.pct, B15: c.burn, B16: c.m1, B17: c.m2, B29: isN(c.bank) ? c.bank : '',
      B34: R.op.scope, B35: R.op.limit, B36: R.op.view, B37: R.op.bad, B20: R.used, B21: nn(R.left), B22: nn(R.rate), B23: judge, B24: D(R.d1), B25: D(R.d2), B26: nn(R.dday), B27: R.mustN, B28: nn(R.gap), B30: R.tN, B31: R.chkN ? `${R.chkN}건 확인` : '이상 없음' });
    R.plan.forEach((p, i) => { const r = i + 7; Object.assign(b, { [`A${r}`]: trim(p.item), [`B${r}`]: nn(p.ic), [`C${r}`]: nn(p.ct), [`H${r}`]: p.why || '', [`D${r}`]: nn(p.used), [`E${r}`]: nn(p.diff), [`F${r}`]: nn(p.pct), [`G${r}`]: p.same == null ? '' : p.same ? '일치' : '불일치', [`I${r}`]: p.need ? '사유 기재' : '' }); });
    Object.assign(b, { B47: R.tot.ic, C47: R.tot.ct, D47: R.tot.used, E47: R.tot.diff, F47: nn(R.tot.pct) });
    Object.assign(t, { C4: R.has ? R.amt : '', E4: R.used, G4: nn(R.rate), I4: judge });
    const ord = new Map();
    R.rows.forEach((x, i) => {
      const r = i + 9, k = key(x.to), first = k && !blank(x.amt) && !ord.has(k); if (first) ord.set(k, ord.size + 1);
      Object.assign(t, { [`A${r}`]: nn(x.no), [`B${r}`]: D(x.d), [`C${r}`]: x.item || '', [`D${r}`]: x.to || '', [`E${r}`]: x.memo || '', [`F${r}`]: nn(x.amt), [`G${r}`]: x.rel || '', [`H${r}`]: x.lp || '', [`N${r}`]: x.ev || '',
        [`I${r}`]: nn(x.left), [`J${r}`]: nn(x.cum), [`K${r}`]: nn(x.inItem), [`L${r}`]: nn(x.all), [`M${r}`]: x.must == null ? '' : x.must ? '필수' : '보관', [`O${r}`]: trim(x.item), [`P${r}`]: x.chk, [`Q${r}`]: trim(x.to), [`R${r}`]: first ? ord.get(k) : '' });
    });
    Object.assign(g, { B4: c.hasT || '', C4: R.hasTChk, E37: R.target.reduce((s, x) => s + n0(x.amt), 0) });
    R.target.forEach((x, i) => { const r = i + 7; Object.assign(g, { [`A${r}`]: D(x.d), [`B${r}`]: x.kind || '', [`C${r}`]: x.to || '', [`D${r}`]: x.rel || '', [`E${r}`]: nn(x.amt), [`F${r}`]: nn(x.pct), [`G${r}`]: x.src || '', [`H${r}`]: x.ok || '', [`I${r}`]: D(x.rep), [`J${r}`]: x.memo || '' }); });
    const W = R.who.slice(0, LIM.who), ws = W.reduce((s, w) => s + w.amt, 0);
    Object.assign(e, { B3: `${W.length}곳`, C3: W.reduce((s, w) => s + w.n, 0), D3: ws, E3: ws === R.used ? '② 합계와 일치' : '② 합계와 다름, 거래처 이름 확인' });
    W.forEach((w, i) => { const r = i + 6; Object.assign(e, { [`A${r}`]: i + 1, [`B${r}`]: w.name, [`C${r}`]: w.n, [`D${r}`]: w.amt, [`E${r}`]: nn(w.pct), [`F${r}`]: w.must ? '필수' : '보관', [`G${r}`]: w.rel, [`H${r}`]: w.lp }); });
    return S;
  }
  const span = (cols, a, b) => (ad) => { const m = /^([A-Z]+)(\d+)$/.exec(ad); return !!m && cols.includes(m[1]) && +m[2] >= a && +m[2] <= b; };
  const INP = { [SH.a]: (ad) => /^B([5-9]|10|1[3-7]|29|3[4-7])$/.test(ad), [SH.b]: span(['A', 'B', 'C', 'H'], 7, 46), [SH.c]: span(['B', 'C', 'D', 'E', 'F', 'G', 'H', 'N'], 9, 508), [SH.d]: (ad) => ad === 'B4' || span(['A', 'B', 'C', 'D', 'E', 'G', 'H', 'I', 'J'], 7, 36)(ad), [SH.e]: () => false };
  // eslint-disable-next-line no-control-regex
  const xe = (s) => String(s).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').slice(0, 32000).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  // 시트 xml 한 장에 값을 채운다. 모양과 수식은 그대로 두고 입력 칸은 비우거나 채운다
  const fillXml = (xml, V, inp) => xml.replace(/<c r="([A-Z]+\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, (all, ad, at, body) => {
    const f = /<f[\s>][\s\S]*?<\/f>|<f[^>]*\/>/.exec(body || '')?.[0] || '';
    if (!f && !inp(ad)) return all;
    let v = V[ad]; if (v && typeof v === 'object') v = v.d;
    const s = at.replace(/\s+t="[^"]*"/, '');
    if (isN(v)) return `<c r="${ad}"${s}>${f}<v>${v}</v></c>`;
    if (f) return `<c r="${ad}"${s} t="str">${f}<v>${xe(v ?? '')}</v></c>`;
    return blank(v) ? `<c r="${ad}"${s}/>` : `<c r="${ad}"${s} t="inlineStr"><is><t xml:space="preserve">${xe(v)}</t></is></c>`;
  });
  // 점검표 양식(바이트)에 채운 새 파일. CFB는 XLSX.CFB
  function toXlsx(CFB, tpl, co, fund, today) {
    const U = norm0(co?.use), over = [['plan', '용도'], ['tx', '집행내역'], ['target', '대상거래']].find(([k]) => U[k].length > LIM[k]);
    if (over) throw new Error(`점검표 양식은 ${over[1]} ${LIM[over[0]]}줄까지입니다`);
    const z = CFB.read(tpl, { type: 'array' }), at = (p) => z.FileIndex[z.FullPaths.findIndex((x) => x.replace(/^[^/]*\//, '') === p)], dec = (e) => new TextDecoder().decode(new Uint8Array(e.content));
    const put = (e, s) => { e.content = new TextEncoder().encode(s); e.size = e.content.length; };
    const wbE = at('xl/workbook.xml'), relE = at('xl/_rels/workbook.xml.rels'); if (!wbE || !relE) throw new Error('점검표 양식이 아닙니다');
    const wb = dec(wbE), rel = dec(relE), V = cells(co, fund, today);
    Object.keys(V).forEach((n) => {
      const id = new RegExp(`<sheet [^>]*name="${n}"[^>]*r:id="([^"]+)"`).exec(wb)?.[1], r = id && [...rel.matchAll(/<Relationship [^>]*>/g)].map((m) => m[0]).find((x) => x.includes(`Id="${id}"`)), e = r && at(`xl/${/Target="([^"]+)"/.exec(r)[1].replace(/^\/?xl\//, '')}`);
      if (!e) throw new Error(`점검표 양식에 '${n}' 시트가 없습니다`);
      put(e, fillXml(dec(e), V[n], INP[n]));
    });
    // 열 때 다시 계산하게 하고, 양식을 만든 PC의 폴더 경로는 뺀다
    put(wbE, wb.replace(/<mc:AlternateContent[\s\S]*?<\/mc:AlternateContent>/, '').replace(/<calcPr[^>]*\/>/, '<calcPr calcId="191029" fullCalcOnLoad="1"/>'));
    return new Uint8Array(CFB.write(z, { fileType: 'zip', type: 'array', compression: true }));
  }
  // 점검표 엑셀(SheetJS 통합문서) → 자료. 점검표가 아니면 null
  function fromBook(wb) {
    const find = (n) => wb.Sheets[wb.SheetNames.find((x) => x.replace(/\s/g, '') === n.replace(/\s/g, ''))], a = find(SH.a), b = find(SH.b), c = find(SH.c), d = find(SH.d);
    if (!a || !b || !c) return null;
    const v = (s, ad) => s?.[ad]?.v ?? '', st = (s, ad) => String(v(s, ad)).trim(), any = (o, ks) => ks.some((k) => !blank(o[k])), range = (n, m) => Array.from({ length: m - n + 1 }, (_, i) => n + i), num = (x) => (isN(x) ? x : '');
    const cfg = {}; [['min', 13], ['pct', 14], ['burn', 15], ['m1', 16], ['m2', 17]].forEach(([k, r]) => { const x = v(a, `B${r}`); if (isN(x) && x > 0) cfg[k] = x; });
    Object.assign(cfg, { asof: toD(v(a, 'B10')), bank: num(toN(v(a, 'B29'))), hasT: ['있음', '없음'].includes(st(d, 'B4')) ? st(d, 'B4') : '' });
    return { info: { name: st(a, 'B5'), fund: st(a, 'B6'), date: toD(v(a, 'B7')), amount: num(toN(v(a, 'B8'))), kind: st(a, 'B9') }, cfg, op: { scope: st(a, 'B34'), limit: st(a, 'B35'), view: st(a, 'B36'), bad: st(a, 'B37') },
      plan: range(7, 46).map((r) => ({ item: trim(v(b, `A${r}`)), ic: toN(v(b, `B${r}`)), ct: toN(v(b, `C${r}`)), why: st(b, `H${r}`) })).filter((x) => any(x, ['item', 'ic', 'ct', 'why'])),
      tx: range(9, 508).map((r) => ({ d: toD(v(c, `B${r}`)), item: trim(v(c, `C${r}`)), to: trim(v(c, `D${r}`)), memo: st(c, `E${r}`), amt: toN(v(c, `F${r}`)), rel: st(c, `G${r}`), lp: st(c, `H${r}`), ev: st(c, `N${r}`) })).filter((x) => any(x, ['d', 'item', 'to', 'memo', 'amt'])),
      target: d ? range(7, 36).map((r) => ({ d: toD(v(d, `A${r}`)), kind: st(d, `B${r}`), to: st(d, `C${r}`), rel: st(d, `D${r}`), amt: toN(v(d, `E${r}`)), src: st(d, `G${r}`), ok: st(d, `H${r}`), rep: toD(v(d, `I${r}`)), memo: st(d, `J${r}`) })).filter((x) => any(x, ['d', 'kind', 'to', 'amt', 'memo'])) : [] };
  }

  /* ---------- 표 붙여넣기, 일반 엑셀 ---------- */
  // 엑셀에서 복사한 글(탭, 따옴표로 묶인 여러 줄 칸) → 칸 배열
  function tsv(text) {
    const out = [[]]; let cell = '', q = false; const s = String(text ?? '').replace(/\r\n?/g, '\n');
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (q) { if (ch === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; } else if (ch === '"' && !cell) q = true;
      else if (ch === '\t') { out[out.length - 1].push(cell); cell = ''; } else if (ch === '\n') { out[out.length - 1].push(cell); cell = ''; out.push([]); } else cell += ch;
    }
    out[out.length - 1].push(cell);
    return out.filter((r) => r.some((x) => String(x).trim()));
  }
  const HD = [['amt', /^(사용|집행|지급|지출|출금|찾으신|이체)?금액|^출금(액)?$|^찾으신|^지급액|^사용액/], ['d', /날짜|일자|일시|^거래일|^집행일|^지급일|^사용일|^date/i], ['to', /거래처|상대방|받는|수취|예금주|업체|공급자|가맹점/], ['item', /비목|용도|계정|분류|항목|구분/], ['memo', /내용|적요|품목|내역|비고|메모/], ['rel', /관계인|관계$/], ['lp', /^lp/i], ['ev', /증빙|영수증|세금계산서/]];
  /* 칸 배열 → 집행내역 줄. 머리글이 있으면 이름으로, 없으면 날짜와 금액을 찾고 나머지 글자 칸을 비목, 거래처, 내용 차례로 본다.
     합계 줄과 출금이 없는 줄(통장 입금)은 빼고 몇 줄 뺐는지 돌려준다 */
  function table(rows) {
    const L = (rows || []).filter((r) => Array.isArray(r) && r.some((x) => !blank(x) && String(x).trim())), hn = (x) => String(x ?? '').replace(/\s|\(.*?\)|\[.*?\]/g, '');
    const map = (r) => { const m = {}; HD.forEach(([k, re]) => { const j = r.findIndex((x, i) => typeof x === 'string' && !Object.values(m).includes(i) && re.test(hn(x)) && toD(x) === '' && !isN(toN(x))); if (j >= 0) m[k] = j; }); return m; };
    let h = -1, m = {};
    for (let i = 0; i < Math.min(L.length, 30); i++) { const x = map(L[i]); if (x.amt != null && Object.keys(x).length >= 2 && Object.keys(x).length > Object.keys(m).length) { h = i; m = x; } }
    if (h < 0) {
      const w = Math.max(0, ...L.map((r) => r.length)), rate = (j, f) => L.filter((r) => f(r[j])).length / (L.length || 1), js = Array.from({ length: w }, (_, j) => j);
      const d = js.find((j) => rate(j, (x) => !!toD(x)) > 0.5), nums = js.filter((j) => j !== d && rate(j, (x) => isN(toN(x))) > 0.5), max = (j) => Math.max(...L.map((r) => Math.abs(n0(toN(r[j])))));
      if (!nums.length) return { rows: [], skip: 0, head: false, err: '금액 칸을 찾지 못했습니다' };
      m.amt = nums.sort((x, y) => max(y) - max(x))[0]; if (d != null) m.d = d;
      const tx = js.filter((j) => j !== d && !nums.includes(j) && L.some((r) => !blank(r[j]))); (tx.length === 1 ? ['to'] : ['item', 'to', 'memo']).forEach((k, i) => { if (tx[i] != null) m[k] = tx[i]; });
    }
    const out = [], bank = h >= 0 && /출금|찾으신|지급금액|이체금액/.test(hn(L[h][m.amt])); let skip = 0;
    L.slice(h + 1).forEach((r) => {
      const g = (k) => (m[k] == null ? '' : r[m[k]] ?? ''), amt = toN(g('amt')), s = (k) => trim(String(g(k)).replace(/\s+/g, ' ')), d = toD(g('d'));
      const x = { d, item: s('item'), to: s('to'), memo: s('memo'), amt, rel: REL.find((v) => v === s('rel')) || '', lp: /^(예|y|o|있음)$/i.test(s('lp')) ? '예' : s('lp') ? '아니오' : '', ev: /^(있음|y|o|예)$/i.test(s('ev')) ? '있음' : /^(없음|n|x|아니오)$/i.test(s('ev')) ? '없음' : s('ev') ? '있음' : '' };
      if ((!d && r.some((c) => /^(합\s*계|총\s*계|소\s*계|누\s*계|계)$/.test(String(c ?? '').trim()))) || (bank && !amt) || (blank(amt) && !x.to && !x.item)) { skip++; return; }
      out.push(x);
    });
    return { rows: out, skip, head: h >= 0, err: '' };
  }
  const txKey = (x) => [x.d || '', key(x.to), key(x.memo), String(x.amt ?? '')].join('|');
  // 이미 있는 줄과 겹치는지. 같은 날 같은 곳 같은 금액이 여러 번이면 그 수만큼만 겹친 것으로 본다
  function dup(old, rows) {
    const c = new Map(); arr(old).forEach((x) => c.set(txKey(x), (c.get(txKey(x)) || 0) + 1));
    return rows.map((x) => { const k = txKey(x), n = c.get(k) || 0; if (n) c.set(k, n - 1); return n > 0; });
  }
  // 점검표를 읽어 바꿀 때 내용이 같은 줄은 id를 이어 쓴다(다른 분이 고친 줄과 합쳐지게)
  function keepIds(old, rows, f, uid) {
    const m = new Map(); arr(old).forEach((x) => { const k = f(x); (m.get(k) || m.set(k, []).get(k)).push(x); });
    return rows.map((x) => { const o = m.get(f(x))?.shift(); return o ? { ...o, ...x } : { id: uid(), ...x }; });
  }
  return { DEF, REL, AUD, TK, TS, LIM, SH, calc, issues, status, sum, cells, toXlsx, fromBook, table, tsv, dup, keepIds, txKey, norm0, norm, trim, key, toD, toN, isD, isN, edate, bizAdd, days, serial, unserial, won, pctT };
})();
if (typeof module !== 'undefined') module.exports = AUE;
