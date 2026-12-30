/* 사후관리 › 재무, 경영보고 탭(2026-12-30). 틀은 ac.js(AC_TABS, acApi), 계산은 ac_fin_engine.js(AFE), 모양은 ac_fin.css. 접두어 af, 누르는 것은 data-af
   재무: 월, 분기, 연 실적과 계획. 직접 입력(afEdit), 표 붙여넣기와 엑셀(afImport). 표는 금액, 계획 대비, 전년 대비로 바꿔 봄
   경영보고: 받을 날과 받은 날, 파일, 요약(afRepEdit), 자료 요청 문구 복사(afAsk, 보내지 않음) */
var AC_TABS = window.AC_TABS || (window.AC_TABS = {});
const AF_K = [['m', '월'], ['q', '분기'], ['y', '연']], AF_MODE = [['amt', '금액'], ['plan', '계획 대비'], ['yoy', '전년 대비']], AF_T = { act: '실적', plan: '계획' };
const AF_SUM = [['good', '성과'], ['bad', '문제'], ['next', '다음 계획'], ['ask', '회사 요청']];
const afSeg = (key, l, on, label) => `<div class="seg" role="group" aria-label="${label}">${l.map(([k, t]) => `<button type="button" data-af="${key}" data-v="${k}" class="${String(k) === String(on) ? 'on' : ''}" aria-pressed="${String(k) === String(on)}">${t}</button>`).join('')}</div>`;
const afOpt = (l, on) => l.map(([k, t]) => `<option value="${esc(k)}"${String(k) === String(on ?? '') ? ' selected' : ''}>${esc(t)}</option>`).join('');
const afBtn = (a, t, o = {}) => `<button type="button" class="btn ${o.cls ?? 'sm'}" data-af="${a}"${o.p ? ` data-p="${esc(o.p)}"` : ''}>${o.ico ? ico(o.ico, 'sm') : ''}${esc(t)}</button>`;
const afFld = (l, body, cls = '') => `<div class="field ${cls}"><label>${esc(l)}</label>${body}</div>`;
const afPc = (v) => `${v.toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
// 보던 자리(회사마다)
const afView = (co) => ({ K: '', sc: '', mode: 'amt', off: 0, ...(viewGet(`af.${co.id}`, null) || {}) });
const afKeep = (co, v) => viewSet(`af.${co.id}`, v);

/* ---------- 재무 화면 ---------- */
function afFin(host, co, api) {
  const v = afView(co), set = AFE.setOf(co), fy = set.fy, act = co.fin?.act || [], plan = co.fin?.plan || [], td = api.today || today();
  if (!v.sc) v.sc = act.length ? AFE.mainSc(co) : (plan[0]?.sc || 's');
  const R = AFE.reader(act, v.sc, fy), P = AFE.reader(plan, v.sc, fy);
  if (!v.K) v.K = ['q', 'm', 'y'].sort((a, b) => R.periods(b).length - R.periods(a).length)[0];
  const root = document.createElement('div'); root.className = 'af'; host.replaceChildren(root);
  const tools = `${afBtn('paste', '표 붙여넣기')}${afBtn('xlsx', '엑셀 읽기', { ico: 'upload' })}${afBtn('edit', '직접 입력', { cls: 'sm primary', ico: 'plus' })}`;
  if (!act.length && !plan.length) {
    root.innerHTML = acCard('재무', acEmpty('재무 자료 없음', tools));
  } else {
    const mis = AFE.missing(co, v.sc, td), ck = AFE.checks(co, v.sc, td), all = afPeriods(R, P, v, mis, fy), n = isMobile() ? 3 : 6;
    v.off = Math.max(0, Math.min(v.off, all.length - n)); const show = all.slice(Math.max(0, all.length - n - v.off), all.length - v.off);
    root.innerHTML = `<div class="af-bar">${afSeg('K', AF_K, v.K, '기간')}${afSeg('sc', Object.entries(AFE.SC), v.sc, '재무제표 종류')}<div class="af-tools">${tools}</div></div>
      ${afKpi(R, P, v, fy)}
      ${ck.length ? acCard(`확인<span class="n">${ck.length}</span>`, `<ul class="af-ck">${ck.map((x) => `<li><span class="ac-chip warn">확인</span><b>${esc(x.t)}</b><span>${esc(x.d)}</span>${x.p ? afBtn('edit', x.id === 'miss' ? '입력' : '고치기', { p: x.p }) : ''}</li>`).join('')}</ul>`) : ''}
      <section class="card ac-card"><div class="card-head"><h2>실적</h2>${afSeg('mode', AF_MODE, v.mode, '보기')}<div class="act">${all.length > n ? `<button type="button" class="iconbtn" data-af="prev" aria-label="앞 기간"${all.length - n - v.off <= 0 ? ' disabled' : ''}>${ico('left', 'sm')}</button><button type="button" class="iconbtn" data-af="next" aria-label="뒤 기간"${v.off ? '' : ' disabled'}>${ico('right', 'sm')}</button>` : ''}</div></div>
        ${show.length ? afTable(R, P, v, show, mis, fy) : acEmpty(`${AF_K.find(([k]) => k === v.K)[1]} 자료 없음`)}</section>`;
  }
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-af]'); if (!b) return;
    const a = b.dataset.af, x = b.dataset.v, n = isMobile() ? 3 : 6;
    if (['K', 'sc', 'mode'].includes(a)) { v[a] = x; if (a !== 'mode') v.off = 0; afKeep(co, v); afFin(host, co, api); host.querySelector(`[data-af="${a}"][data-v="${x}"]`)?.focus({ preventScroll: true }); }
    else if (a === 'prev' || a === 'next') { v.off = Math.max(0, v.off + (a === 'prev' ? n : -n)); afKeep(co, v); afFin(host, co, api); }
    else if (a === 'edit') afEdit(co, api, { p: b.dataset.p || '', K: v.K, sc: v.sc, t: v.mode === 'plan' && b.closest('th') && !R.M.has(b.dataset.p) && P.M.has(b.dataset.p) ? 'plan' : 'act' });
    else if (a === 'paste') afImport(co, api, v.sc);
    else if (a === 'xlsx') afXlsx(co, api, v.sc);
  });
}
// 표에 놓을 기간: 값이 있는 기간과 빠진 기간. 계획 대비에서는 계획만 있는 기간도
function afPeriods(R, P, v, mis, fy) {
  return [...new Set([...R.periods(v.K), ...(v.mode === 'plan' ? P.periods(v.K) : []), ...mis.filter((p) => AFE.kind(p) === v.K)])].sort(AFE.byEnd(fy));
}
// 표에 같은 숫자가 없는 것만 위에 둔다
function afKpi(R, P, v, fy) {
  const last = R.periods(v.K).filter((p) => R.get(p, 'rev').v != null).pop(), ru = AFE.runway(R), l = [];
  if (ru) l.push(['현금으로 버틸 기간', ru.months != null ? `${ru.months.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}개월` : ru.st === 'in' ? '현금 줄지 않음' : acNa('계산할 값 없음'),
    ru.by ? `${AFE.name(ru.ym)} 기준, 최근 ${ru.n}개월 ${ru.by === 'cfo' ? '영업현금흐름' : '영업손익'} 월평균 ${AFE.won(Math.round(-ru.burn))}` : '영업현금흐름이나 영업이익 필요']);
  if (last) {
    const y = AFE.planYtd(R, P, v.K, last), prev = AFE.yearAgo(last, fy), g = AFE.growth(R.get(last, 'rev').v, R.get(prev, 'rev').v);
    l.push(['매출 계획 대비', y?.rate != null ? afPc(y.rate) : acNa('계획 없음'), y ? `${AFE.fyear(last, fy)}년 ${v.K === 'y' ? '' : `${y.n}개 ${v.K === 'q' ? '분기' : '월'} 합`}`.trim() : '']);
    l.push(['매출 전년 대비', g.v != null ? `${g.v > 0 ? '+' : ''}${afPc(g.v)}` : acNa(`${AFE.name(prev)} 매출 없음`), `${AFE.name(last)}`]);
  }
  return l.length ? `<section class="card ac-card"><dl class="af-kpi">${l.map(([t, x, s]) => `<div><dt>${t}</dt><dd>${x}</dd>${s ? `<dd class="s">${esc(s)}</dd>` : ''}</div>`).join('')}</dl></section>` : '';
}
function afTable(R, P, v, ps, mis, fy) {
  const all = R.periods(v.K), u = AFE.showUnit([...all, ...ps].flatMap((p) => AFE.KEYS.filter((x) => x.k !== 'head').flatMap(({ k }) => [R.get(p, k).v, P.get(p, k).v])));
  const S = (x, k) => (k === 'head' ? AFE.show(x, 1) : AFE.show(x, u));
  const cell = (p, k) => {
    const c = R.get(p, k), x = c.v;
    if (v.mode === 'plan') {
      const y = P.get(p, k).v; if (y == null) return ''; const r = AFE.rate(x, y);
      return `${x == null ? '' : r != null ? afPc(r) : `차이 ${S(x - y, k)}`}<small>계획 ${S(y, k)}</small>${x == null ? '' : `<small>실적 ${S(x, k)}</small>`}`;
    }
    if (v.mode === 'yoy') {
      const y = R.get(AFE.yearAgo(p, fy), k).v, g = AFE.growth(x, y, ['gp', 'op', 'ni', 'cfo'].includes(k)); if (x == null || y == null) return '';
      return `${g.v != null ? `${g.v > 0 ? '+' : ''}${afPc(g.v)}` : g.t || `차이 ${S(x - y, k)}`}<small>전년 ${S(y, k)}</small>`;
    }
    return c.s === 'only' ? `<small>누적 ${S(R.raw(p, k), k)}</small>` : S(x, k);
  };
  const ratio = (p, B) => AFE.debtRatio(B.get(p, 'liab').v, B.get(p, 'eq').v), rt = (r) => (r.v != null ? afPc(r.v) : r.t);
  const rows = AFE.KEYS.map(({ k, n }) => [n, ps.map((p) => cell(p, k))]);
  rows.splice(10, 0, ['부채비율', ps.map((p) => { const a = rt(ratio(p, R)); if (v.mode === 'amt') return a; const b = rt(v.mode === 'plan' ? ratio(p, P) : ratio(AFE.yearAgo(p, fy), R)); return b && a ? `${a}<small>${v.mode === 'plan' ? '계획' : '전년'} ${b}</small>` : ''; })]);
  // 머리글 아래 표시: 직접 넣지 않고 계산한 기간, 감사의견, 빠진 기간
  const tag = (p) => { const r = R.M.get(p); return mis.includes(p) ? '빠짐' : v.mode === 'plan' && !R.periods(v.K).includes(p) ? '실적 전' : !r && R.periods(v.K).includes(p) ? '계산한 값' : r?.aud ? r.aud : ''; };
  const body = rows.filter(([, c]) => c.some(Boolean));
  if (!body.length && v.mode !== 'amt') return acEmpty(v.mode === 'plan' ? '비교할 계획 없음' : '비교할 전년 자료 없음');
  return `<div class="af-tw"><table class="af-t" style="--n:${ps.length}"><thead><tr><th scope="col">${{ 1000: '천 원', 1000000: '백만 원', 100000000: '억 원' }[u]}</th>${ps.map((p) => `<th scope="col"><button type="button" class="ac-lnk" data-af="edit" data-p="${p}" aria-label="${AFE.name(p)} 고치기">${AFE.name(p)}</button>${tag(p) ? `<small class="${mis.includes(p) ? 'w' : ''}">${esc(tag(p))}</small>` : ''}</th>`).join('')}</tr></thead>
    <tbody>${body.map(([n, c]) => `<tr><th scope="row">${n}</th>${c.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

/* ---------- 기간 고르기(직접 입력, 경영보고 추가가 같이 씀) ---------- */
const afYears = (around) => { const y = +today().slice(0, 4), a = new Set(Array.from({ length: 12 }, (_, i) => y + 3 - i)); if (around) a.add(around); return [...a].sort((x, z) => z - x).map((x) => [x, `${x}년`]); };
const afNum = (K) => (K === 'm' ? Array.from({ length: 12 }, (_, i) => [pad(i + 1), `${i + 1}월`]) : [1, 2, 3, 4].map((x) => [x, `${x}분기`]));
const afP = (K, y, n) => (K === 'y' ? String(y) : K === 'q' ? `${y}Q${n}` : `${y}-${n}`);
const afSplit = (p) => ({ K: AFE.kind(p), y: +p.slice(0, 4), n: AFE.kind(p) === 'q' ? p[5] : AFE.kind(p) === 'm' ? p.slice(5) : '' });
const afRange = (p, fy) => (fy === 12 ? '' : `<p class="af-note">${yymd(AFE.start(p, fy))}부터 ${yymd(AFE.end(p, fy))}까지</p>`);

/* ---------- 직접 입력 ---------- */
function afEdit(co, api, o) {
  const set = AFE.setOf(co), fy = set.fy, mis = AFE.missing(co, o.sc, api.today || today());
  const p0 = o.p || mis.find((p) => AFE.kind(p) === o.K) || AFE.shift(AFE.having(o.K || 'q', today(), fy), -1, fy);
  const s = { t: o.t || 'act', sc: o.sc || 's', ...afSplit(p0), unit: 0, pl: false, cf: false, aud: '', src: '', val: {}, dirty: new Set(), old: null };
  const lastU = [...(co.fin?.act || []), ...(co.fin?.plan || [])].sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')))[0]?.u;
  const P = () => afP(s.K, s.y, s.n);
  // 고른 기간에 이미 있는 값을 불러온다. 손댄 칸은 그대로 둔다
  const load = () => {
    s.old = (co.fin?.[s.t] || []).find((r) => r.p === P() && (r.sc || 's') === s.sc) || null;
    const v = s.old?.v || {}, money = Object.entries(v).filter(([k, x]) => k !== 'head' && Number.isFinite(x)).map(([, x]) => x);
    if (!s.dirty.size) s.unit = s.old ? (money.every((x) => x % (s.old.u || 1) === 0) ? s.old.u || 1 : 1) : s.unit || lastU || 1e6;
    AFE.KEYS.forEach(({ k }) => { if (!s.dirty.has(k)) s.val[k] = Number.isFinite(v[k]) ? (k === 'head' ? v[k] : v[k] / s.unit).toLocaleString('ko-KR', { maximumFractionDigits: 8 }) : ''; });
    if (!s.dirty.has('pl')) s.pl = !!s.old?.cum?.some((k) => k !== 'cfo');
    if (!s.dirty.has('cf')) s.cf = !!s.old?.cum?.includes('cfo');
    if (!s.dirty.has('aud')) s.aud = s.old?.aud || ''; if (!s.dirty.has('src')) s.src = s.old?.src || '';
  };
  const val = (k) => { const t = String(s.val[k] ?? '').trim(); if (!t) return null; const x = AFE.num(t); if (x.n == null) return NaN; const n = Math.round(k === 'head' ? x.n : x.n * (x.m || s.unit)); return Number.isSafeInteger(n) ? n || 0 : NaN; };
  load();
  openSheet('<h3>재무 입력</h3><form class="af-form" novalidate></form>', (el, close) => {
    const f = el.querySelector('form');
    const live = () => {
      AFE.KEYS.forEach(({ k }) => { const x = val(k), n = f.querySelector(`[data-w="${k}"]`); if (n) { n.textContent = x == null ? '' : Number.isNaN(x) ? '숫자 확인' : k === 'head' ? `${x.toLocaleString('ko-KR')}명` : AFE.won(x); n.classList.toggle('e', Number.isNaN(x)); } });
      const [a, l, e] = ['assets', 'liab', 'eq'].map(val), d = a - l - e, n = f.querySelector('.af-bal'), on = [a, l, e].every((x) => Number.isFinite(x)) && Math.abs(d) > s.unit;
      n.hidden = !on; n.textContent = on ? `자산과 부채, 자본의 합이 ${AFE.won(Math.abs(d))} 차이` : '';
    };
    const draw = () => {
      f.innerHTML = `<div class="af-top">${afSeg('t', Object.entries(AF_T), s.t, '종류')}${afSeg('K', AF_K, s.K, '기간')}
          <select class="select" data-s="y" aria-label="연도">${afOpt(afYears(s.y), s.y)}</select>${s.K === 'y' ? '' : `<select class="select" data-s="n" aria-label="${s.K === 'q' ? '분기' : '월'}">${afOpt(afNum(s.K), s.n)}</select>`}
          <select class="select" data-s="sc" aria-label="재무제표 종류">${afOpt(Object.entries(AFE.SC), s.sc)}</select></div>${afRange(P(), fy)}
        <div class="af-g3">${afFld('단위', `<select class="select" data-s="unit" aria-label="단위">${afOpt(AFE.UNITS, s.unit)}</select>`)}${s.K === 'y' ? '' : afFld('손익', afSeg('pl', [[0, '당기값'], [1, '누적값']], +s.pl, '손익')) + afFld('현금흐름', afSeg('cf', [[0, '당기값'], [1, '누적값']], +s.cf, '현금흐름'))}</div>
        <div class="af-g3 af-in">${AFE.KEYS.map(({ k, n }) => `<div class="field"><label for="af-i-${k}">${n}</label><input class="input" id="af-i-${k}" data-k="${k}" inputmode="text" autocomplete="off" value="${esc(s.val[k])}"><small data-w="${k}"></small></div>`).join('')}</div>
        <p class="af-warn af-bal" hidden></p>
        <div class="af-g3">${s.K === 'y' && s.t === 'act' ? afFld('감사의견', `<select class="select" data-s="aud" aria-label="감사의견">${afOpt([['', '감사 전이거나 받지 않음'], ...AFE.AUD.map((x) => [x, x])], s.aud)}</select>`) : ''}<div class="field af-w2"><label for="af-src">출처</label><input class="input" id="af-src" data-s="src" value="${esc(s.src)}" maxlength="120" autocomplete="off"></div></div>
        <p class="ac-ferr" role="alert" hidden></p>
        <div class="ac-fact">${s.old ? '<button type="button" class="btn danger" data-af="del">지우기</button>' : ''}<button type="submit" class="btn primary">저장</button></div>`;
      live();
    };
    draw();
    f.addEventListener('input', (e) => { const k = e.target.dataset.k; if (k) { s.val[k] = e.target.value; s.dirty.add(k); live(); } else if (e.target.dataset.s === 'src') { s.src = e.target.value; s.dirty.add('src'); } });
    f.addEventListener('change', (e) => {
      const k = e.target.dataset.s; if (!k || k === 'src') return; const x = e.target.value;
      if (k === 'unit') { s.unit = +x; s.dirty.add('unit'); live(); return; }
      if (k === 'aud') { s.aud = x; s.dirty.add('aud'); return; }
      s[k] = k === 'y' ? +x : x; load(); draw(); f.querySelector(`[data-s="${k}"]`)?.focus();
    });
    let busy = false;
    const run = async (fn) => { if (busy) return; busy = true; const bs = f.querySelectorAll('button'); bs.forEach((b) => { b.disabled = true; }); let ok = false; try { ok = await fn(); } finally { busy = false; bs.forEach((b) => { b.disabled = false; }); } if (ok !== false) close(); };
    f.addEventListener('click', (e) => {
      const b = e.target.closest('[data-af]'); if (!b) return; const a = b.dataset.af, x = b.dataset.v;
      if (a === 'del') { const { t, sc } = s, p = P(); if (confirm(`${AFE.name(p)} ${AF_T[t]}을 지울까요?`)) run(() => api.save((c) => { c.fin[t] = c.fin[t].filter((r) => !(r.p === p && (r.sc || 's') === sc)); }, `${AFE.name(p)} ${AF_T[t]} 지움`)); return; }
      if (a === 'pl' || a === 'cf') { s[a] = x === '1'; s.dirty.add(a); } else if (a === 't') { s.t = x; load(); } else if (a === 'K') { const e0 = AFE.ym(AFE.endN(P(), fy)); s.K = x; Object.assign(s, afSplit(AFE.having(x, `${e0}-01`, fy))); load(); } else return;
      draw(); f.querySelector(`[data-af="${a}"][data-v="${x}"]`)?.focus();
    });
    f.addEventListener('submit', (e) => {
      e.preventDefault(); const err = f.querySelector('.ac-ferr'), v = {}, bad = (t, n) => { err.textContent = t; err.hidden = false; n?.focus(); };
      for (const { k, n } of AFE.KEYS) { const x = val(k); if (Number.isNaN(x)) { bad(`${n}: 숫자로 적어 주세요`, f.querySelector(`[data-k="${k}"]`)); return; } if (x != null) v[k] = x; }
      if (!Object.keys(v).length) { bad('값을 하나 이상 적어 주세요', f.querySelector('[data-k]')); return; }
      const p = P(), cum = s.K === 'y' ? [] : AFE.FLOW.filter((k) => k in v && (k === 'cfo' ? s.cf : s.pl)), row = { t: s.t, p, sc: s.sc, v, cum, u: s.unit, aud: s.K === 'y' && s.t === 'act' ? s.aud : '', src: s.src.trim() };
      afKeep(co, { ...afView(co), K: s.K, sc: s.sc, off: 0 });
      run(() => api.save((c) => { AFE.apply(c, [row], { full: 1 }); }, `${AFE.name(p)} ${AF_T[s.t]} 저장`));
    });
  }, 'ac-wide');
}

/* ---------- 표 붙여넣기와 엑셀 ---------- */
async function afXlsx(co, api, sc) {
  const file = await api.pick('.xlsx,.xls,.xlsm,.csv'); if (!file) return;
  try {
    await csLoadXlsx();
    const texty = /\.csv$/i.test(file.name), wb = texty ? await csReadBook(file) : XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: 'array', cellNF: true, codepage: 949 });
    const sheets = wb.SheetNames.map((n) => {
      const ws = wb.Sheets[n], rows = []; if (!ws?.['!ref']) return { n, rows };
      const g = XLSX.utils.decode_range(ws['!ref']); g.e.r = Math.min(g.e.r, g.s.r + 1999); g.e.c = Math.min(g.e.c, g.s.c + 79);
      for (let r = g.s.r; r <= g.e.r; r++) rows.push(Array.from({ length: g.e.c - g.s.c + 1 }, (_, i) => { const c = ws[XLSX.utils.encode_cell({ r, c: g.s.c + i })]; return AFE.cell(c, c?.t === 'n' && !!c.z && XLSX.SSF.is_date(c.z)); }));
      return { n, rows };
    }).filter((x) => x.rows.length);
    if (!sheets.length) { toast('빈 파일입니다'); return; }
    afImport(co, api, sc, { file: file.name, sheets });
  } catch (e) { toast(/도구/.test(e.message) ? e.message : '엑셀 파일을 읽지 못했습니다', { error: true }); }
}
// 붙여넣은 표나 엑셀 시트를 읽어 계정과 기간을 맞춰 보여 주고 저장. 단위를 모르면 고르기 전에는 저장하지 못한다
function afImport(co, api, sc, src) {
  const set = AFE.setOf(co), o = { t: 'act', sc, unit: 0, cumPl: false, cumCf: false, year: +today().slice(0, 4) };
  let si = 0, text = '', tb = null, own = false; // own: 단위를 직접 고름
  if (src) { const score = src.sheets.map((s) => AFE.read(s.rows, { year: o.year, fy: set.fy }).lines.filter((l) => l.k).length); si = score.indexOf(Math.max(...score)); }
  const read = () => { tb = AFE.read(src ? src.sheets[si].rows : AFE.grid(text), { year: o.year, fy: set.fy }); if (!own) o.unit = tb.unit || 0; };
  openSheet(`<h3>${src ? '엑셀 읽기' : '표 붙여넣기'}</h3><div class="af-imp">${src ? `<p class="af-note">${esc(src.file)}</p>${src.sheets.length > 1 ? afFld('시트', `<select class="select" data-s="si" aria-label="시트">${afOpt(src.sheets.map((s, i) => [i, s.n]), si)}</select>`) : ''}` : '<div class="field"><label for="af-paste">표</label><textarea class="input" id="af-paste" rows="5" spellcheck="false"></textarea></div>'}<div class="af-prev"></div></div>`, (el, close) => {
    const box = el.querySelector('.af-prev');
    const line = (l, i, cols) => `<tr><th scope="row"><span>${esc(l.name)}</span><select class="select" data-l="${i}" aria-label="${esc(l.name)} 계정">${afOpt([['', '쓰지 않음'], ...AFE.KEYS.map((x) => [x.k, l.part && l.k === x.k ? `${x.n}에 더함` : x.n])], l.k)}</select></th>${cols.map(([, j]) => { const x = l.vals[j]; return `<td>${x ? `${l.loss && x.n ? AFE.show(-Math.abs(x.n), 1) : x.n.toLocaleString('ko-KR')}${x.m ? { 1: '원', 1000: '천', 10000: '만', 1000000: '백만', 100000000: '억' }[x.m] : ''}` : ''}</td>`; }).join('')}</tr>`;
    const draw = () => {
      if (!tb || !tb.lines.length) { box.innerHTML = src || text.trim() ? '<p class="af-warn">읽을 수 있는 숫자가 없습니다</p>' : ''; return; }
      const used = tb.lines.map((l, i) => [l, i]).filter(([l]) => l.k), rest = tb.lines.map((l, i) => [l, i]).filter(([l]) => !l.k), cols = tb.cols.map((c, j) => [c, j]).filter(([, j]) => (used.length ? used : rest).some(([l]) => l.vals[j]));
      const b = AFE.build(tb, { ...o, unit: o.unit || 1 }), d = AFE.diff(co.fin, b.rows), warn = [];
      if (o.unit && b.rows.length) { // 저장한 뒤의 모습으로 미리 점검
        const key = (x) => x.id + x.d, td = api.today || today(), was = new Set(AFE.checks(co, o.sc, td).map(key)), next = AFE.apply({ ...co, fin: structuredClone(co.fin || {}) }, b.rows);
        AFE.checks(next, o.sc, td).filter((x) => x.id !== 'miss' && !was.has(key(x))).forEach((x) => warn.push(`${x.t}: ${x.d}`));
      }
      if (tb.bad) warn.push(`읽지 못한 칸 ${tb.bad}개`); if (b.dup) warn.push(`같은 기간과 계정에 다른 값 ${b.dup}개, 앞줄 값 사용`); if (b.big) warn.push(`너무 큰 값 ${b.big}개, 단위 확인`);
      const last = b.rows.slice().sort((x, y) => AFE.byEnd(set.fy)(y.p, x.p))[0], read1 = last && o.unit ? `${AFE.name(last.p)} ${['rev', 'assets', 'cash', 'op'].filter((k) => last.v[k] != null).slice(0, 2).map((k) => `${AFE.BY[k].n} ${AFE.won(last.v[k])}`).join(', ')}` : '';
      const head = `<thead><tr><th scope="col">계정</th>${cols.map(([c, j]) => `<th scope="col"><input class="input" data-c="${j}" value="${esc(AFE.name(c.p))}" placeholder="${esc(c.tx || '기간')}" aria-label="기간" autocomplete="off"${c.p ? '' : ' aria-invalid="true"'}><small>${[c.t ? AF_T[c.t] : '', c.cum ? '누적' : ''].filter(Boolean).join(', ')}</small></th>`).join('')}</tr></thead>`;
      const table = (l) => `<div class="af-tw"><table class="af-t af-pt" style="--n:${cols.length}">${head}<tbody>${l.map(([x, i]) => line(x, i, cols)).join('')}</tbody></table></div>`, open = box.querySelector('details')?.open || !used.length;
      box.innerHTML = `<div class="af-g3">${afFld('넣을 곳', afSeg('t', Object.entries(AF_T), o.t, '넣을 곳'))}${afFld('단위', `<select class="select" data-s="unit" aria-label="단위"${o.unit ? '' : ' aria-invalid="true"'}>${afOpt([...(o.unit ? [] : [[0, '고르기']]), ...AFE.UNITS], o.unit)}</select>`)}${afFld('재무제표', afSeg('sc', Object.entries(AFE.SC), o.sc, '재무제표'))}
          ${afFld('손익', afSeg('cumPl', [[0, '당기값'], [1, '누적값']], +o.cumPl, '손익'))}${afFld('현금흐름', afSeg('cumCf', [[0, '당기값'], [1, '누적값']], +o.cumCf, '현금흐름'))}${tb.noY ? afFld('연도', `<select class="select" data-s="year" aria-label="연도">${afOpt(afYears(o.year), o.year)}</select>`) : ''}</div>
        ${used.length ? table(used) : ''}${rest.length ? `<details class="af-rest"${open ? ' open' : ''}><summary>쓰지 않는 줄 ${rest.length}개</summary>${table(rest)}</details>` : ''}
        ${d.chg.length ? `<h4>바뀌는 값 ${d.chg.length}개</h4>${acTable([['기간'], ['계정'], ['지금'], ['새 값']], d.chg.slice(0, 8).map((x) => [`${AFE.name(x.p)}${x.t === 'plan' ? ' 계획' : ''}`, AFE.BY[x.k].n, ...[x.from, x.to].map((n) => (x.k === 'head' ? `${n}명` : AFE.won(n)))]))}` : ''}
        ${warn.map((x) => `<p class="af-warn">${esc(x)}</p>`).join('')}
        <div class="af-foot"><p>${b.rows.length ? `새 값 ${d.add}개, 바뀌는 값 ${d.chg.length}개, 같은 값 ${d.same}개` : '맞춘 기간과 계정 없음'}${read1 ? `<b>${esc(read1)}</b>` : o.unit ? '' : '<b>단위를 골라 주세요</b>'}</p><button type="button" class="btn primary" data-af="go"${o.unit && d.add + d.chg.length ? '' : ' disabled'}>저장</button></div>`;
    };
    if (src) { read(); draw(); }
    let t = 0;
    el.addEventListener('input', (e) => { if (e.target.id !== 'af-paste') return; text = e.target.value; clearTimeout(t); t = setTimeout(() => { read(); draw(); }, 200); });
    el.addEventListener('change', (e) => {
      const n = e.target, k = n.dataset.s; let sel = '';
      if (k === 'si') { si = +n.value; own = false; read(); } else if (k === 'unit') { o.unit = +n.value; own = true; sel = '[data-s="unit"]'; } else if (k === 'year') { o.year = +n.value; read(); sel = '[data-s="year"]'; }
      else if (n.dataset.l != null) { const l = tb.lines[+n.dataset.l], was = l.k; l.k = n.value; if (l.k !== was) { l.part = 0; l.loss = 0; l.w = 3; } sel = `[data-l="${n.dataset.l}"]`; }
      else if (n.dataset.c != null) { const c = tb.cols[+n.dataset.c], x = AFE.period(n.value, o.year); c.p = x?.p || ''; if (x?.t) c.t = x.t; if (x?.cum != null) c.cum = x.cum; sel = `[data-c="${n.dataset.c}"]`; if (!c.p && n.value.trim()) toast('기간을 26년 1분기처럼 적어 주세요', { error: true }); } else return;
      draw(); if (sel) box.querySelector(sel)?.focus({ preventScroll: true });
    });
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-af]'); if (!b || b.disabled) return; const a = b.dataset.af, x = b.dataset.v;
      if (a !== 'go') { o[a] = a.startsWith('cum') ? x === '1' : x; draw(); box.querySelector(`[data-af="${a}"][data-v="${x}"]`)?.focus({ preventScroll: true }); return; }
      const rows = AFE.build(tb, o).rows.map((r) => ({ ...r, ...(src ? { src: src.file.slice(0, 120) } : {}) })), K = rows.map((r) => AFE.kind(r.p)).sort((p, q) => rows.filter((r) => AFE.kind(r.p) === q).length - rows.filter((r) => AFE.kind(r.p) === p).length)[0];
      b.disabled = true; afKeep(co, { ...afView(co), K, sc: o.sc, off: 0 });
      const ok = await api.save((c) => { AFE.apply(c, rows); }, `재무 ${rows.length}개 기간 저장`);
      if (ok === false) b.disabled = false; else close();
    });
  }, 'ac-wide af-wide');
}

/* ---------- 경영보고 ---------- */
const AF_ST = { 받음: 'ok', '늦게 받음': 'warn', 늦음: 'warn', '받기 전': '' };
function afRep(host, co, api) {
  const l = AFE.reports(co, api.today || today()), wait = l.filter((x) => !x.got), root = document.createElement('div'); root.className = 'af'; host.replaceChildren(root);
  const row = (x) => [`<button type="button" class="ac-lnk" data-af="rep" data-p="${x.p}">${AFE.name(x.p)}</button>`, acD(x.due) || acNa('정하지 않음'), acD(x.got) || acNa('없음'), `${acChip(x.st, AF_ST[x.st])}${x.late ? `<small>${x.late}일${x.got ? '' : ' 지남'}</small>` : ''}`,
    x.files.map((f) => `<button type="button" class="ac-lnk af-file" data-af="open" data-p="${esc(f.path)}">${esc(f.name)}</button>`).join('') || acNa('없음'),
    AF_SUM.filter(([k]) => x.row?.[k]).map(([k, t]) => `<div class="af-s"><b>${t}</b><span>${esc(x.row[k])}</span></div>`).join('') || acNa('없음')];
  root.innerHTML = acCard('경영보고', l.length ? `<div class="ac-pad">${acTable([['기간'], ['받을 날'], ['받은 날'], ['상태'], ['파일', 'ac-w15'], ['요약', 'ac-w3']], l.map(row), { cls: 'af-rep' })}</div>` : acEmpty(co.inv?.date ? '아직 받을 보고서 없음' : '투자일을 넣으면 받을 기간이 나옵니다'),
    `${afBtn('set', '받는 기한')}${wait.length ? afBtn('ask', '자료 요청 문구') : ''}${afBtn('rep', '보고서 기록', { cls: 'sm primary', ico: 'plus' })}`);
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-af]'); if (!b) return; const a = b.dataset.af;
    if (a === 'rep') afRepEdit(co, api, b.dataset.p || wait[wait.length - 1]?.p || '', !b.dataset.p); else if (a === 'open') api.open(b.dataset.p); else if (a === 'ask') afAsk(co, wait); else if (a === 'set') afSet(co, api);
  });
}
// 기간 끝 뒤 며칠 안에 받을지. 기본값과 같으면 적어 두지 않아 계약과 자료에서 고친 일수를 그대로 따른다
function afSet(co, api) {
  const { set, ...fin } = co.fin || {}, base = AFE.setOf({ ...co, fin }).d;
  api.form('받는 기한', [['m', '월 자료'], ['q', '분기 자료'], ['y', '연 자료']].map(([k, l]) => ({ k, l: `${l}, 기간 끝 뒤 며칠`, t: 'num', min: 1, max: 366, ph: '받지 않음' })), AFE.setOf(co).d, (v) => {
    const d = Object.fromEntries(Object.entries(v).filter(([k, x]) => x !== base[k]).map(([k, x]) => [k, x == null ? null : Math.round(x)]));
    return api.save((c) => { c.fin.set = { ...c.fin.set, d }; }, '받는 기한 고침');
  });
}
function afRepEdit(co, api, p0, pick) {
  const set = AFE.setOf(co), s = { ...afSplit(p0 || AFE.shift(AFE.having('q', today(), set.fy), -1, set.fy)) }, P = () => afP(s.K, s.y, s.n);
  let row, cal, files, add;
  const load = () => { row = (co.rep || []).find((r) => r.p === P()) || null; cal = AFE.due(P(), set); files = (row?.files || []).map((f) => ({ ...f })); add = []; };
  load();
  openSheet('<h3>경영보고</h3><form class="af-form" novalidate></form>', (el, close) => {
    const f = el.querySelector('form');
    const list = () => { f.querySelector('.af-files').innerHTML = [...files.map((x, i) => [x.name, `old:${i}`]), ...add.map((x, i) => [x.name, `new:${i}`])].map(([n, k]) => `<li>${fileIcon(n)}<span>${esc(n)}</span><button type="button" class="iconbtn" data-af="rm" data-v="${k}" aria-label="${esc(n)} 빼기">${ico('trash', 'sm')}</button></li>`).join(''); };
    const draw = () => {
      const got = AFE.reports(co, today()).find((x) => x.p === P())?.got || '';
      f.innerHTML = `${pick ? `<div class="af-top">${afSeg('K', AF_K, s.K, '기간')}<select class="select" data-s="y" aria-label="연도">${afOpt(afYears(s.y), s.y)}</select>${s.K === 'y' ? '' : `<select class="select" data-s="n" aria-label="${s.K === 'q' ? '분기' : '월'}">${afOpt(afNum(s.K), s.n)}</select>`}</div>` : `<p class="af-pn">${AFE.name(P())}</p>`}${afRange(P(), set.fy)}
        <div class="af-g2"><div class="field"><label for="af-due">받을 날</label><input class="input" type="date" id="af-due" max="2099-12-31" value="${esc(row?.due || cal)}"></div><div class="field"><label for="af-got">받은 날</label><input class="input" type="date" id="af-got" max="2099-12-31" value="${esc(got)}"></div></div>
        <div class="field"><label>파일</label><ul class="af-files"></ul>${afBtn('file', '파일 추가', { ico: 'clip' })}</div>
        <div class="af-g2">${AF_SUM.map(([k, t]) => `<div class="field"><label for="af-${k}">${t}</label><textarea class="input" id="af-${k}" rows="3">${esc(row?.[k] || '')}</textarea></div>`).join('')}</div>
        <p class="ac-ferr" role="alert" hidden></p><div class="ac-fact">${row ? '<button type="button" class="btn danger" data-af="del">지우기</button>' : ''}<button type="submit" class="btn primary">저장</button></div>`;
      list();
    };
    draw();
    f.addEventListener('change', (e) => { const k = e.target.dataset.s; if (!k) return; s[k] = k === 'y' ? +e.target.value : e.target.value; load(); draw(); f.querySelector(`[data-s="${k}"]`)?.focus(); });
    let busy = false;
    const run = async (fn) => { if (busy) return; busy = true; const bs = f.querySelectorAll('button'), err = f.querySelector('.ac-ferr'); bs.forEach((b) => { b.disabled = true; }); try { if (await fn() !== false) close(); } catch (x) { err.textContent = x.message || '저장하지 못했습니다'; err.hidden = false; } finally { busy = false; bs.forEach((b) => { b.disabled = false; }); } };
    f.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-af]'); if (!b) return; const a = b.dataset.af, p = P();
      if (a === 'K') { s.K = b.dataset.v; Object.assign(s, afSplit(AFE.having(s.K, `${AFE.ym(AFE.endN(p, set.fy))}-01`, set.fy))); load(); draw(); }
      else if (a === 'file') { const x = await api.pick(); if (x) { add.push(x); list(); const g = f.querySelector('#af-got'); if (!g.value) g.value = today(); } }
      else if (a === 'rm') { const [w, i] = b.dataset.v.split(':'); (w === 'old' ? files : add).splice(+i, 1); list(); }
      else if (a === 'del' && confirm(`${AFE.name(p)} 경영보고 기록을 지울까요? 올린 파일은 팀 파일함에 남습니다.`)) run(() => api.save((c) => { c.rep = c.rep.filter((r) => r.p !== p); AFE.syncRecv(c, p, ''); }, `${AFE.name(p)} 경영보고 지움`));
    });
    f.addEventListener('submit', (e) => {
      e.preventDefault(); const p = P(), g = (id) => f.querySelector(`#af-${id}`), err = f.querySelector('.ac-ferr');
      const wrong = [['due', '받을 날'], ['got', '받은 날']].find(([k]) => g(k).validity.badInput); if (wrong) { err.textContent = `${wrong[1]}: 날짜를 확인해 주세요`; err.hidden = false; g(wrong[0]).focus(); return; }
      const v = { due: g('due').value === cal ? '' : g('due').value, got: g('got').value, ...Object.fromEntries(AF_SUM.map(([k]) => [k, g(k).value.trim()])) };
      run(async () => {
        while (add.length) { const x = add[0], path = await api.upload(x, '경영보고'); files.push({ id: uid(), name: path.split('/').pop(), path }); add.shift(); } // 저장이 실패해 다시 눌러도 두 번 올리지 않게
        const fs = files.map((x) => ({ ...x }));
        return api.save((c) => { let r = c.rep.find((x) => x.p === p); if (!r) c.rep.push(r = { id: `rep-${p}`, p }); Object.assign(r, v, { files: fs }); AFE.syncRecv(c, p, v.got, fs[0]?.path || ''); }, `${AFE.name(p)} 경영보고 저장`);
      });
    });
  }, 'ac-wide');
}
function afAsk(co, wait) {
  openSheet('<h3>자료 요청 문구</h3><div class="field"><textarea class="input af-ask" rows="14" aria-label="자료 요청 문구"></textarea></div><div class="ac-fact"><button type="button" class="btn primary" data-copy>복사</button></div>', (el) => {
    const t = el.querySelector('textarea'); t.value = AFE.request(co, wait);
    el.querySelector('[data-copy]').addEventListener('click', async () => { try { await navigator.clipboard.writeText(t.value); toast('복사했습니다'); } catch { t.select(); toast('복사하지 못했습니다', { error: true }); } });
  }, 'ac-wide');
}

/* ---------- 틀에 등록 ---------- */
const AF_NAMES = { ...Object.fromEntries(AFE.KEYS.map((x) => [x.k, x.n])), v: '값', cum: '누적 표시', u: '단위', aud: '감사의견', src: '출처', set: '기한 설정', d: '일수', due: '받을 날', files: '파일', good: '성과', bad: '문제', next: '다음 계획', ask: '회사 요청' };
AC_TABS.fin = {
  render: afFin, sum: (co) => AFE.sumFin(co, today()), names: AF_NAMES,
  brief: (co, to) => { const b = AFE.brief(co, to), w = (n) => (n == null ? '' : acWon(n)); return b ? [['기준', `${AFE.name(b.p)}, ${AFE.SC[b.sc]}`], ['매출 누계', w(b.rev)], ['영업이익 누계', w(b.op)], ['현금', w(b.cash)], ['부채비율', b.debt.v != null ? afPc(b.debt.v) : b.debt.t]] : [['기준', '자료 없음']]; },
  demo: (co) => { co.fin = AFE.demo(today(), /2$/.test(co.id) ? 1 : 0, co.inv?.date).fin; },
};
AC_TABS.rep = {
  render: afRep, sum: (co) => AFE.sumRep(co, today()), names: AF_NAMES,
  demo: (co) => { co.rep = AFE.demo(today(), /2$/.test(co.id) ? 1 : 0, co.inv?.date).rep; co.rep.forEach((r) => AFE.syncRecv(co, r.p, r.got)); },
};
