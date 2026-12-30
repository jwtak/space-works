/* UNIVERSE WORKS — 사후관리 계산(ac.js가 씀, 2026-12-30). 화면과 떼어 둔 순수 함수. node 시험은 _ac_engine_test.mjs
   1) 합치기 acE.merge: 세 사람이 같은 파일을 고칠 때 줄(id)과 칸 단위로 합침
   2) 날짜 acE.months, legal, biz: 달 더하기, 기간 끝, 영업일
   3) 보고 일정 acE.schedule: 펀드와 투자회사로 기한 목록. 기준은 `투자 사후관리 노트.md`, 근거 본문은 화면이 aftercare.json에서 ref로 찾음
   날짜는 모두 'YYYY-MM-DD' 글자. 오늘 날짜와 공휴일은 부르는 쪽이 넘김 */
const acE = (() => {
  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  // 칸 순서와 상관없이 같은지. undefined 칸은 없는 것으로 봄
  function same(a, b) {
    if (a === b) return true;
    if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i]));
    if (!isObj(a) || !isObj(b)) return false;
    const ks = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...ks].every((k) => same(a[k], b[k]));
  }

  /* ---------- 합치기 ---------- */
  const rowsOf = (a) => Array.isArray(a) && a.length > 0 && a.every((x) => isObj(x) && x.id);
  const isRows = (...l) => l.some(rowsOf) && l.every((a) => a === undefined || (Array.isArray(a) && (!a.length || rowsOf(a))));
  const STAMP = ['at', 'by']; // 고친 때와 사람은 부딪혀도 알리지 않음
  /* base 마지막으로 읽거나 저장한 것, mine 내 화면, theirs 지금 서버. 한쪽만 고친 칸은 고친 쪽, 둘 다 다르게 고친 칸은 서버(먼저 저장한 쪽)를 두고 conflicts에 남김
     → { data, conflicts: [{ path: [칸이나 줄 id], mine, theirs }] } */
  function merge(base, mine, theirs) {
    const conflicts = [];
    const go = (b, m, t, path) => {
      if (same(m, t) || same(m, b)) return clone(t);
      if (same(t, b)) return clone(m);
      if (isObj(m) && isObj(t)) {
        const o = {}, bb = isObj(b) ? b : {};
        new Set([...Object.keys(t), ...Object.keys(m)]).forEach((k) => {
          const v = STAMP.includes(k) ? (String(m[k] ?? '') > String(t[k] ?? '') && k === 'at' ? m[k] : k === 'by' ? (String(m.at ?? '') > String(t.at ?? '') ? m.by : t.by) : t[k]) : go(bb[k], m[k], t[k], [...path, k]);
          if (v !== undefined) o[k] = v;
        });
        return o;
      }
      if (isRows(b, m, t)) {
        const at = (l) => new Map((l || []).map((x) => [x.id, x])), B = at(b), M = at(m), T = at(t), out = [];
        [...(t || []), ...(m || []).filter((x) => !T.has(x.id))].forEach(({ id }) => { const v = go(B.get(id), M.get(id), T.get(id), [...path, id]); if (v !== undefined) out.push(v); });
        return out;
      }
      conflicts.push({ path, mine: clone(m), theirs: clone(t) });
      return clone(t);
    };
    return { data: go(base, mine, theirs, []), conflicts };
  }
  /* 고친 줄에 id, at, by를 채움. 배열 안의 묶음(줄) 가운데 새로 생겼거나 바뀐 것만. 안쪽 줄이 바뀌면 바깥 줄에도 */
  function stamp(before, after, at, by, newId) {
    const go = (b, a) => {
      if (Array.isArray(a)) {
        const old = new Map((Array.isArray(b) ? b : []).filter((x) => isObj(x) && x.id).map((x) => [x.id, x]));
        a.forEach((x) => { if (!isObj(x)) return; if (!x.id) x.id = newId(); const o = old.get(x.id); if (same(o, x)) return; go(o, x); x.at = at; x.by = by; });
      } else if (isObj(a)) Object.keys(a).forEach((k) => { if (a[k] && typeof a[k] === 'object' && !same(b?.[k], a[k])) go(b?.[k], a[k]); });
    };
    go(before, after);
    return after;
  }

  /* ---------- 날짜 ---------- */
  const p2 = (n) => String(n).padStart(2, '0');
  const ymd = (y, m, d) => `${y}-${p2(m)}-${p2(d)}`;
  const parts = (s) => s.split('-').map(Number);
  const ok = (s) => { if (!/^\d{4}-\d\d-\d\d$/.test(s || '')) return false; const [y, m, d] = parts(s); return m >= 1 && m <= 12 && d >= 1 && d <= last(y, m); };
  function last(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
  const days = (s, n) => { const [y, m, d] = parts(s), x = new Date(Date.UTC(y, m - 1, d + n)); return ymd(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate()); };
  // n달 뒤 같은 날. 그달에 없으면 말일(엑셀 EDATE와 같음, 점검표의 1년과 2년)
  const months = (s, n) => { const [y, m, d] = parts(s), t = y * 12 + m - 1 + n, yy = Math.floor(t / 12), mm = (t % 12 + 12) % 12 + 1; return ymd(yy, mm, Math.min(d, last(yy, mm))); };
  // 기준일부터 n개월 이내의 마지막 날. 기준일 다음 날부터 세므로 6월 30일의 1개월은 7월 31일
  const legal = (s, n) => { const a = days(s, 1), [y, m, d] = parts(a), t = y * 12 + m - 1 + n, yy = Math.floor(t / 12), mm = t % 12 + 1; return d > last(yy, mm) ? ymd(yy, mm, last(yy, mm)) : days(ymd(yy, mm, d), -1); };
  const wd = (s) => { const [y, m, d] = parts(s); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
  const off = (s, hol = {}) => wd(s) % 6 === 0 || !!hol[s]; // 토요일, 일요일, 공휴일
  // s 다음 날부터 영업일 n일째. n이 음수면 거꾸로
  const biz = (s, n, hol) => { let d = s; const k = n < 0 ? -1 : 1; for (let i = Math.abs(n); i;) { d = days(d, k); if (!off(d, hol)) i--; } return d; };
  const gap = (a, b) => Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 864e5);
  // from부터 to까지 끝나는 기간의 마지막 날. n 기간의 달 수(1, 3, 6, 12), fy 결산월
  function ends(from, to, n, fy = 12) {
    const out = []; if (!ok(from) || !ok(to)) return out;
    const [y0, m0] = parts(from), [y1, m1] = parts(to);
    for (let t = y0 * 12 + m0 - 1; t <= y1 * 12 + m1 - 1; t++) {
      const y = Math.floor(t / 12), m = t % 12 + 1; if (((m - fy) % n + n) % n) continue;
      const e = ymd(y, m, last(y, m)); if (e >= from && e <= to) out.push(e);
    }
    return out;
  }
  // 기간 이름: 12개월 '2027년', 6개월 '2027년 상반기', 3개월 '2027년 1분기', 1개월 '2027년 3월'. 결산월이 12월이 아니면 끝나는 달로
  function pname(end, n, fy = 12) {
    const [y, m] = parts(end);
    if (n === 1) return `${y}년 ${m}월`;
    if (fy !== 12) return `${y}년 ${m}월 말 ${n === 12 ? '결산' : n === 6 ? '반기' : '분기'}`;
    return n === 12 ? `${y}년` : n === 6 ? `${y}년 ${m === 6 ? '상' : '하'}반기` : `${y}년 ${m / 3}분기`;
  }

  /* ---------- 받을 자료 ---------- */
  const CYC = { 월: 1, 분기: 3, 반기: 6, 연: 12 };
  // 안내 표의 '받는 때' 글을 주기와 일수로(docs-1). 모르는 글은 수시로 두고 글을 그대로 남김
  function when(t) {
    const s = String(t || ''), n = /(\d+)\s*일/.exec(s), d = n ? +n[1] : null;
    if (/요청일/.test(s)) return { cyc: '수시', days: d };
    if (/회계연도/.test(s)) return { cyc: '연', days: d };
    if (/반기/.test(s)) return { cyc: '반기', days: d ?? 0 };
    if (/분기 시작/.test(s)) return { cyc: '분기', days: d };
    if (/매월/.test(s)) return { cyc: '월', days: d };
    if (/분기/.test(s)) return { cyc: '분기', days: d };
    if (/연 1회|매년/.test(s)) return { cyc: '연', days: d };
    return { cyc: '수시', days: d };
  }
  // 한 자료의 받을 때 목록. '다음 분기 시작 뒤 60일'은 시작일을 첫날로 세어 기간 끝 + 60일. 일수가 없으면 기한 없이 기간만
  function recvList(r, co, to) {
    const n = CYC[r.cyc], from = r.from || co.inv?.date; if (!n || !ok(from)) return [];
    return ends(from, to, n, +co.fy || 12).map((e) => {
      const got = (r.got || []).find((g) => g.p === e);
      return { p: e, name: pname(e, n, +co.fy || 12), due: r.days == null ? '' : days(e, +r.days), got: got || null };
    });
  }

  /* ---------- 보고 일정 ----------
     lv: 의무 | 권고 | 조건부 | 계약 | 확인 필요. ref: aftercare.json 항목 id(근거). check: 화면에 붙일 확인할 점
     → [{ id, due('' 는 날짜 없음), t, who, lv, ref, check, fundId, coId, auto(기록으로 끝난 것) }] 기한 순
     past: 며칠 전 기한까지 만들지(기본은 시작부터 모두), ahead: 며칠 뒤까지 */
  const PEF = '기관전용 사모펀드', VC = '벤처투자조합', SGI = '신기술조합';
  const EOK100 = 10000000000;
  function schedule(book, today, hol = {}, ahead = 400) {
    const out = [], to = days(today, ahead), seen = new Set();
    const put = (x) => { if (x.due && x.due > to) return; if (seen.has(x.id)) return; seen.add(x.id); out.push({ check: '', fundId: '', coId: '', auto: null, ...x }); };
    const done = book.done || {};
    (book.funds || []).forEach((f) => {
      const F = { who: f.name, fundId: f.id }, s = f.setup, fy = +f.fy || 12;
      const run = (key, n, fn, y = 12) => { if (ok(s)) ends(s, to, n, y).forEach((e) => { const x = fn(e); if (x) put({ ...F, id: `${key}:${f.id}:${e}`, ...x }); }); };
      if (!ok(s)) { put({ ...F, id: `setup:${f.id}`, due: '', t: '펀드 설립일 입력', lv: '확인 필요', ref: '' }); }
      if (f.kind === PEF) {
        if (ok(s)) put({ ...F, id: `reg:${f.id}`, due: days(s, 14), t: '펀드 설립보고', lv: '의무', ref: 'law-3' });
        const big = +f.total >= EOK100, unk = !(+f.total > 0);
        run('fsc', 6, (e) => { const half = e.slice(5, 7) === '06'; return half && !big && !unk ? null : { due: legal(e, 1), t: `금융위원회 정기보고 (${pname(e, 6)} 말 기준)`, lv: half && unk ? '확인 필요' : '의무', ref: 'law-1', check: half && unk ? '집합투자재산 총액에 따라 해당 여부가 달라짐' : '' }; });
        // 출자자 설명: 설립일부터 6개월씩. 그 기간 안에 제공하고 설명한 기록(lp)이 있으면 끝난 것
        if (ok(s)) for (let k = 1, a = s; ; k++) {
          const e = months(s, 6 * k); if (e > to) break;
          const lo = a, hit = (book.lp || []).find((l) => l.fundId === f.id && ok(l.date) && l.date > lo && l.date <= e); a = e;
          put({ ...F, id: `lp:${f.id}:${e}`, due: e, t: '출자자에게 재무제표 제공과 설명', lv: '의무', ref: 'law-2', auto: hit ? { at: hit.date, by: hit.by || '' } : null });
        }
        run('gpfs', 12, (e) => ({ id: `gpfs:${e}`, fundId: '', who: '운용사', due: days(e, 45), t: `운용사 재무제표 제출 (${e.slice(0, 4)}년 결산)`, lv: '의무', ref: 'law-5' }), +f.gpFy || 12);
        put({ ...F, id: `evt:${f.id}`, due: '', t: '한도 초과, 부실자산 등 특정 사유 보고', lv: '의무', ref: 'law-4', when: '사유 발생일부터 3영업일' });
        put({ ...F, id: `chg:${f.id}`, due: '', t: '펀드 변경보고', lv: '의무', ref: 'law-3', when: '변경일부터 2주, 경미한 변경은 분기 다음 달 10일' });
      }
      if (f.kind === VC) {
        run('vcm', 1, (e) => ({ due: days(e, 7), t: `월별 업무운영상황 보고 (${pname(e, 1)})`, lv: '의무', ref: 'law-12' }));
        run('vcy', 12, (e) => ({ due: legal(e, 3), t: `결산서 제출 (${pname(e, 12, fy)})`, lv: '의무', ref: 'law-12' }), fy);
        run('vcp', 12, (e) => ({ due: legal(e, 4), t: `정기공시 (${pname(e, 12, fy)})`, lv: '의무', ref: 'law-12' }), fy);
      }
      if (f.kind === SGI) put({ ...F, id: `sgi:${f.id}`, due: '', t: '신기술조합 보고', lv: '확인 필요', ref: 'law-13', check: '조합 단위 보고 조문을 찾지 못함' });
      if (f.motae) {
        run('mm', 1, (e) => ({ due: days(e, 7), t: `모태 월별 보고 (${pname(e, 1)})`, lv: '권고', ref: 'law-14' }));
        run('mj', 6, (e) => ({ due: days(e, 7), t: `모태 고용 현황 (${pname(e, 6)})`, lv: '권고', ref: 'law-14' }));
        run('mh', 6, (e) => { const y = (+e.slice(5, 7) - fy) % 12 === 0; return { due: legal(e, y ? 3 : 2), t: `모태 영업보고서와 재무제표 (${pname(e, y ? 12 : 6, fy)}${y && fy === 12 ? ' 결산' : ''})`, lv: '권고', ref: 'law-14' }; }, fy);
        run('mv', 6, (e) => { const h = e.slice(5, 7) === '06', y = +e.slice(0, 4); return { due: h ? `${y}-09-30` : `${y + 1}-04-30`, t: `모태 가치평가 (${pname(e, 6)} 말 기준)`, lv: '권고', ref: 'law-14' }; });
        put({ ...F, id: `mevt:${f.id}`, due: '', t: '모태 수시보고', lv: '권고', ref: 'law-14', when: '사유 발생일부터 3영업일' });
      }
      if (ok(f.end)) {
        put({ ...F, id: `end1:${f.id}`, due: months(f.end, -12), t: '만기 1년 전, 남은 투자자산 정리', lv: '권고', ref: 'time-10' });
        if (f.motae) put({ ...F, id: `end2:${f.id}`, due: days(f.end, -180), t: '구주유통망 등록', lv: '권고', ref: 'time-10' });
        if (f.motae) put({ ...F, id: `end3:${f.id}`, due: days(f.end, -30), t: '해산실사와 해산 계획 협의', lv: '권고', ref: 'time-10' });
      }
      if (ok(f.closed) && f.kind === PEF) put({ ...F, id: `cls:${f.id}`, due: days(f.closed, 30), t: '해산 보고', lv: '의무', ref: 'time-10' });
    });
    (book.cos || []).filter((c) => !c.off).forEach((c) => {
      const f = (book.funds || []).find((x) => x.id === c.fundId), v = c.inv || {}, C = { who: c.name, coId: c.id, fundId: c.fundId || '' }, st = v.stake == null || v.stake === '' ? null : +v.stake;
      if (f?.motae && ok(v.sign)) put({ ...C, id: `sign:${c.id}`, due: days(v.sign, 30), t: '모태 투자계약서 제출', lv: '권고', ref: 'law-14' });
      if (f?.kind === PEF && ok(v.date) && st >= 10) put({ ...C, id: `ctrl:${c.id}`, due: days(v.date, 14), t: '경영권 참여 보고', lv: '의무', ref: 'law-6', check: '의결권 있는 지분 기준' });
      if (f?.motae && ok(v.date)) {
        const old = v.kind === '구주', lv = old ? '확인 필요' : '권고', ck = old ? '구주 인수는 사용 실사 대상인지 확인' : '';
        // 기한은 사용 실사 화면의 기준값(use.cfg.m1, m2)을 따르고, 끝났는지는 실사 기록의 구분(1차 실사, 재실사)으로 본다. 자체 점검(use.selfs)은 세지 않음. ac_use_engine.js status와 같은 기준
        const g = c.use?.cfg || {}, mon = (x, d) => (Number.isFinite(x) && x > 0 ? x : d), m1 = mon(g.m1, 12), m2 = mon(g.m2, 24), burn = mon(g.burn, 0.7);
        const hit = (k) => { const a = (c.use?.audits || []).filter((x) => x.kind === k && ok(x.date)).sort((x, y) => x.date.localeCompare(y.date)).pop(); return a ? { at: a.date, by: a.by || '' } : null; }, a1 = hit('1차 실사'), a2 = hit('재실사');
        put({ ...C, id: `use0:${c.id}`, due: months(v.date, Math.max(0, m1 - 2)), t: '사용 내역과 증빙 요청', lv, ref: 'time-6', check: ck, auto: a1 });
        put({ ...C, id: `use1:${c.id}`, due: months(v.date, m1), t: '투자금 사용 실사', lv, ref: 'use-3', check: [ck, !a1 && a2 ? '재실사 기록만 있고 1차 실사 기록이 없음' : ''].filter(Boolean).join(', '), auto: a1 });
        // 1차 실사가 집행률 기준 이상이면 재실사는 해당 없음이라 넣지 않는다. 판정은 사용 실사 화면의 계산을 그대로 씀(재실사 기록이 있으면 끝낸 일로 남김)
        const pass1 = !!a1 && !a2 && typeof AUE !== 'undefined' && AUE.status(c, f, today, hol).step === '실사 마침';
        if (!pass1) put({ ...C, id: `use2:${c.id}`, due: months(v.date, m2), t: '투자금 사용 재실사', lv: old ? lv : '조건부', ref: 'use-5', check: ck || `${m1 === 12 ? '1년째' : `${m1}개월째`} 사용률이 ${+(burn * 100).toFixed(2)}% 미만일 때`, auto: a2 });
      }
      if (ok(v.listed)) {
        const hc = Object.keys(hol).some((k) => k.startsWith(v.listed.slice(0, 4))) ? '' : ', 그해 공휴일 목록이 없어 날짜 다시 확인';
        if (st == null || st >= 5) put({ ...C, id: `l5:${c.id}`, due: biz(v.listed, 5, hol), t: '상장사 지분 5% 보고', lv: st == null ? '확인 필요' : '의무', ref: 'law-9', check: `상장 뒤 지분율과 특별관계자 합산 확인${hc}` });
        if (st == null || st >= 10) put({ ...C, id: `l10:${c.id}`, due: biz(v.listed, 5, hol), t: '임원, 주요주주 소유상황 보고', lv: st == null ? '확인 필요' : '의무', ref: 'law-10', check: `상장 뒤 지분율 확인${hc}` });
      }
      (c.docs?.recv || []).forEach((r) => recvList(r, c, to).forEach((x) => { if (x.due) put({ ...C, id: `recv:${c.id}:${r.id}:${x.p}`, due: x.due, t: `${r.name} 수령 (${x.name})`, lv: '계약', ref: 'docs-1', auto: x.got ? { at: x.got.date || '', by: x.got.by || '' } : null }); }));
      (c.docs?.terms || []).forEach((r) => { if (ok(r.date)) put({ ...C, id: `term:${c.id}:${r.id}`, due: r.date, t: r.t, lv: '계약', ref: '', check: r.note || '' }); });
    });
    return out.map((x) => ({ ...x, done: done[x.id] || x.auto || null, off: !!x.due && off(x.due, hol) }))
      .sort((a, b) => (a.due || '9').localeCompare(b.due || '9') || a.t.localeCompare(b.t, 'ko'));
  }
  // 'YYYY-H1' 반기의 처음과 끝
  const half = (k) => { const [y, h] = k.split('-H'); return h === '1' ? { from: `${y}-01-01`, to: `${y}-06-30`, name: `${y}년 상반기` } : { from: `${y}-07-01`, to: `${y}-12-31`, name: `${y}년 하반기` }; };

  return { clone, same, merge, stamp, ok, last, days, months, legal, wd, off, biz, gap, ends, pname, CYC, when, recvList, schedule, half };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = acE;
