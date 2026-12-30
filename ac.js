/* UNIVERSE WORKS — 투자업무 › 사후관리(#aftercare) 틀 (2026-12-30 사용자 "재무제표, 경영보고서, 손상 검토, 사용 실사 현황 등등 나중에 만들어야 할 기능들 다 만들어 놓는 게")
   설계와 자료 형식은 `CONTRACT_사후관리 기능.md`. 규정 내용은 코드에 넣지 않고 data/aftercare.json(rules.js)에서 읽는다
   주소: #aftercare(투자회사) | /sched(보고 일정) | /lp(출자자 보고), /lp/<id> | /guide(안내, rules.js) | /co/<회사 id>/<info|fin|rep|use|imp|docs>
   자료: data/aftercare_book.json 하나를 세 사람이 같이 고친다. 저장은 acSave, 합치기는 ac_engine.js acE.merge(같은 칸을 둘이 고치면 먼저 저장한 값을 두고 알림)
   회사 화면의 재무, 경영보고, 사용 실사, 손상 검토는 ac_fin.js, ac_use.js, ac_imp.js가 AC_TABS에 등록한다. 접두어 ac */
var AC_TABS = window.AC_TABS || (window.AC_TABS = {});

const AC_REL = 'data/aftercare_book.json';
const AC_DIR = '04. 펀드 결성/사후관리'; // 첨부가 쌓이는 팀 파일함 폴더(첫 업로드 때 생김)
const AC_TTL = 60000;
const AC_KIND = ['기관전용 사모펀드', '벤처투자조합', '신기술조합'];
const AC_INV = ['보통주', 'RCPS', 'CPS', 'CB', 'BW', '구주'];
const AC_VIEWS = [['', '투자회사'], ['sched', '보고 일정'], ['lp', '출자자 보고'], ['guide', '안내']];
const AC_CO = [['info', '개요'], ['fin', '재무'], ['rep', '경영보고'], ['use', '사용 실사'], ['imp', '손상 검토'], ['docs', '계약과 자료']];
const AC_LV = { 의무: 'must', 조건부: 'part', '확인 필요': 'part' };

// d 화면 자료, base 마지막으로 읽거나 저장한 것, version eTag, demo 예시 자료(메모리에만), seq와 fail 저장 순번
const acS = { d: null, base: null, version: null, at: 0, err: '', loading: null, demo: null, seq: 0, fail: 0, pend: 0, off: false, host: null };
let acQ = Promise.resolve();

/* ---------- 공용 조각(다른 사후관리 파일도 씀) ---------- */
const acArr = (v) => (Array.isArray(v) ? v : []);
const acNow = () => { const d = new Date(); return `${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
const acMe = () => (typeof ppMe === 'function' ? ppMe() : '') || '';
const acHol = () => (typeof HOLIDAYS === 'object' ? HOLIDAYS : {});
// 원 → 읽는 금액. 1억 이상은 억(소수 한 자리), 그 아래는 만 원
const acWon = (n) => { if (n == null || n === '' || !Number.isFinite(+n)) return ''; const v = +n, a = Math.abs(v); return a >= 1e8 ? `${(v / 1e8).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}억 원` : a >= 1e4 ? `${Math.round(v / 1e4).toLocaleString('ko-KR')}만 원` : `${v.toLocaleString('ko-KR')}원`; };
const acInt = (n) => (n == null || n === '' ? '' : (+n).toLocaleString('ko-KR', { maximumFractionDigits: 4 }));
const acPct = (n) => (n == null || n === '' || !Number.isFinite(+n) ? '' : `${(+n).toLocaleString('ko-KR', { maximumFractionDigits: 2 })}%`);
const acNum = (s) => { const t = String(s ?? '').replace(/[,\s원%주]/g, ''); return t === '' ? null : Number.isFinite(+t) ? +t : NaN; };
const acD = (s) => (acE.ok(s) ? yymd(s) : '');
const acNa = (t = '미입력') => `<span class="ac-na">${t}</span>`;
const acChip = (t, lv = '') => (t ? `<span class="ac-chip ${lv}">${esc(t)}</span>` : '');
// 표: heads [[이름, 너비 클래스]], rows [[칸 HTML]]. 좁으면 줄이 카드로 바뀌고 머리글이 칸 앞에 붙는다
const acTable = (heads, rows, o = {}) => `<table class="ac-t ${o.cls || ''}"><thead><tr>${heads.map(([h, c]) => `<th scope="col" class="${c || ''}">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r, i) => `<tr${o.attr ? ` ${o.attr(i)}` : ''}>${r.map((c, j) => `<td class="${heads[j]?.[1] || ''}" data-l="${esc(heads[j]?.[0] || '')}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const acCard = (t, body, act = '') => `<section class="card ac-card"><div class="card-head"><h2>${t}</h2>${act ? `<div class="act">${act}</div>` : ''}</div>${body}</section>`;
const acEmpty = (t, act = '') => `<div class="empty">${esc(t)}${act ? `<div class="ac-eact">${act}</div>` : ''}</div>`;
const acBtn = (act, t, o = {}) => `<button type="button" class="btn ${o.cls || 'sm'}" data-ac="${act}"${o.id != null ? ` data-id="${esc(o.id)}"` : ''}>${o.ico ? ico(o.ico, 'sm') : ''}${esc(t)}</button>`;
/* 입력 창. fields [{ k, l 이름, t: text|num|date|sel|area|check, o: 고를 것 [[값, 글]], req, half, ph, min }], onSave(값) → true면 닫힘. del: { t, fn }
   live(창): 창이 열린 뒤 한 번 부름(값이 바뀔 때 미리 보여 줄 것이 있을 때)
   num은 쉼표를 넣어 보이고 숫자로 돌려줌(빈 칸은 null), date는 'YYYY-MM-DD'나 '' */
function acForm(title, fields, vals, onSave, del, live) {
  const one = (f) => {
    const id = `acf-${f.k}`, v = vals[f.k], lab = `<label for="${id}">${esc(f.l)}</label>`;
    if (f.t === 'check') return `<div class="field ac-ck"><label><input type="checkbox" class="check" id="${id}"${v ? ' checked' : ''}>${esc(f.l)}</label></div>`;
    const inp = f.t === 'sel' ? `<select class="select" id="${id}">${f.o.map(([x, t]) => `<option value="${esc(x)}"${String(v ?? '') === String(x) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`
      : f.t === 'area' ? `<textarea class="input" id="${id}" rows="${f.rows || 4}">${esc(v ?? '')}</textarea>`
        : `<input class="input" id="${id}" type="${f.t === 'date' ? 'date' : 'text'}"${f.t === 'num' ? ' inputmode="decimal"' : ''} value="${esc(f.t === 'num' ? acInt(v) : v ?? '')}"${f.ph ? ` placeholder="${esc(f.ph)}"` : ''} autocomplete="off"${f.t === 'date' ? ' max="2099-12-31"' : ''}>`;
    return `<div class="field${f.half ? ' half' : ''}">${lab}${inp}</div>`;
  };
  return openSheet(`<h3>${esc(title)}</h3><form class="ac-form" novalidate>${fields.map(one).join('')}<p class="ac-ferr" role="alert" hidden></p>
    <div class="ac-fact">${del ? `<button type="button" class="btn danger" data-del>${esc(del.t)}</button>` : ''}<button type="submit" class="btn primary">저장</button></div></form>`, (el, close) => {
    const at = (k) => el.querySelector(`#acf-${k}`), err = el.querySelector('.ac-ferr'), bad = (t, k) => { err.textContent = t; err.hidden = false; at(k)?.focus(); };
    fields.filter((f) => f.t === 'num').forEach((f) => at(f.k).addEventListener('blur', () => { const n = acNum(at(f.k).value); if (n != null && !Number.isNaN(n)) at(f.k).value = acInt(n); }));
    let busy = false;
    const run = async (fn) => { if (busy) return; busy = true; const bs = el.querySelectorAll('button'); bs.forEach((b) => { b.disabled = true; }); try { if (await fn() !== false) close(); } catch (e) { bad(e.message || '저장하지 못했습니다', e.k); } finally { busy = false; bs.forEach((b) => { b.disabled = false; }); } };
    el.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault(); err.hidden = true;
      const out = {};
      for (const f of fields) {
        const n = at(f.k), v = f.t === 'check' ? n.checked : f.t === 'num' ? acNum(n.value) : n.value.trim();
        if (Number.isNaN(v)) { bad(`${f.l}: 숫자로 적어 주세요`, f.k); return; }
        if (f.t === 'num' && v != null && (v < (f.min ?? 0) || (f.max != null && v > f.max))) { bad(`${f.l}: 값을 확인해 주세요`, f.k); return; }
        if (n.validity?.badInput) { bad(`${f.l}: 날짜를 확인해 주세요`, f.k); return; }
        if (f.req && (v == null || v === '')) { bad(`${f.l}: 적어 주세요`, f.k); return; }
        out[f.k] = v;
      }
      run(() => onSave(out));
    });
    el.querySelector('[data-del]')?.addEventListener('click', () => run(() => del.fn()));
    if (live) live(el);
  });
}

/* ---------- 읽기와 저장 ---------- */
const acBook = () => acS.demo || acS.d;
// 빠진 칸을 빈 값으로. 모르는 칸은 그대로 둔다
function acNorm(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || (raw.cos != null && !Array.isArray(raw.cos))) throw new Error('사후관리 자료 형식이 올바르지 않습니다');
  const co = (c) => ({ ...c, inv: { ...c.inv }, fin: { ...c.fin, plan: acArr(c.fin?.plan), act: acArr(c.fin?.act) }, rep: acArr(c.rep),
    use: { ...c.use, plan: acArr(c.use?.plan), tx: acArr(c.use?.tx), target: acArr(c.use?.target), audits: acArr(c.use?.audits) }, imp: acArr(c.imp), docs: { ...c.docs, terms: acArr(c.docs?.terms), recv: acArr(c.docs?.recv) }, log: acArr(c.log) });
  return { ...raw, v: raw.v || 1, funds: acArr(raw.funds), cos: acArr(raw.cos).filter((c) => c && c.id).map(co), lp: acArr(raw.lp), done: raw.done && typeof raw.done === 'object' ? raw.done : {} };
}
async function acRead() {
  const r = await STORE.readText(AC_REL);
  let j = {}; if (r.text) { try { j = JSON.parse(r.text); } catch { throw new Error('사후관리 자료 형식이 올바르지 않습니다'); } }
  return { d: acNorm(j), version: r.version };
}
function acLoad(force) {
  if (acS.pend || (!force && acS.d && Date.now() - acS.at < AC_TTL)) return Promise.resolve();
  return (acS.loading ||= acRead().then((r) => {
    if (acS.pend) return; // 읽는 사이 저장을 시작했으면 저장 쪽이 맞춘다
    acS.d = r.d; acS.base = acE.clone(r.d); acS.version = r.version; acS.at = Date.now(); acS.err = '';
  }).catch((e) => { if (!acS.d) acS.err = errShow(e.message || '자료를 불러오지 못했습니다'); else toast(e.message, { error: true }); }).finally(() => { acS.loading = null; }));
}
// 저장하거나 올리는 동안에는 새 버전 자동 새로 고침을 미루고, 창을 닫으면 묻는다(files.js flUploading과 같은 표시)
const acHold = (p) => { window.flUploading = (window.flUploading || 0) + 1; return p.finally(() => { window.flUploading--; }); };
/* 고치기: fn(book)이 자료를 바꾸면 화면에 먼저 보이고 저장한다. → 저장됐으면 true. 저장에 실패하면 저장된 상태로 되돌리고 false(입력 창은 닫지 말 것)
   예시에서는 메모리만 바뀐다 */
function acSave(fn, msg = '') {
  const cur = acBook(); if (!cur) return Promise.resolve(false);
  const before = acE.clone(cur);
  try { fn(cur); } catch (e) { if (acS.demo) acS.demo = before; else acS.d = before; toast(e.message || '고치지 못했습니다', { error: true }); acDraw(); return Promise.resolve(false); }
  acE.stamp(before, cur, acNow(), acMe(), uid);
  if (acE.same(before, cur)) return Promise.resolve(true);
  if (acS.demo) { acDraw(); return Promise.resolve(true); }
  const seq = ++acS.seq; acS.pend++;
  acDraw();
  return (acQ = acHold(acQ.then(() => acFlush(seq, msg)).finally(() => { acS.pend--; })));
}
async function acFlush(seq, msg) {
  if (seq <= acS.fail) return false; // 앞 저장이 실패해 같이 되돌려진 것
  let conf = [];
  const back = (t) => { acS.d = acE.clone(acS.base); acS.fail = acS.seq; toast(t, { error: true }); acDraw(); return false; };
  for (let i = 0; i < 4; i++) {
    if (acE.same(acS.d, acS.base)) break; // 앞 저장에 같이 실려 갔거나, 합치고 나니 더 저장할 것이 없음
    const body = acE.clone(acS.d);
    try { acS.version = await STORE.writeText(AC_REL, JSON.stringify(body), acS.version, 'application/json; charset=utf-8'); acS.base = body; acS.at = Date.now(); break; } catch (e) {
      if (e.status !== 409) return back(e.status === 403 ? '편집 권한이 없습니다' : `저장하지 못했습니다. ${errShow(e.message || '')}`);
      if (i === 3) return back('다른 분이 동시에 고치고 있습니다. 잠시 후 다시 저장해 주세요');
      try {
        const r = await acRead(), m = acE.merge(acS.base, acS.d, r.d);
        acS.d = acNorm(m.data); acS.base = r.d; acS.version = r.version; conf.push(...m.conflicts);
      } catch (e2) { return back(`저장하지 못했습니다. ${errShow(e2.message || '')}`); }
      acDraw();
    }
  }
  if (conf.length) acConflict(conf); else if (msg) toast(msg);
  return true;
}
// 같은 칸을 둘이 고친 것 알림: 저장된 값(먼저 저장한 분)과 내가 쓴 값을 나란히
const AC_NAMES = { name: '이름', corp: 'DART 고유번호', biz: '사업', dealRef: '파이프라인 딜', fundId: '펀드', off: '목록에서 뺌', inv: '투자', date: '날짜', sign: '계약일', amount: '금액', shares: '주식 수', price: '단가', stake: '지분율', kind: '종류', listed: '상장일', terms: '계약 조항', fin: '재무', plan: '계획', act: '실적', rep: '경영보고', use: '사용 실사', tx: '집행내역', target: '대상거래', audits: '실사 기록', imp: '손상 검토', docs: '계약과 자료', recv: '받을 자료', got: '받은 기록', motae: '모태 출자', setup: '설립일', end: '만기일', closed: '해산일', total: '총액', fy: '결산월', gpFy: '운용사 결산월', done: '끝냄', lp: '출자자 보고', ov: '운용 경과', note: '메모' };
function acConflict(list) {
  const d = acS.d, names = Object.assign({}, AC_NAMES, ...Object.values(AC_TABS).map((t) => t.names || {}));
  const where = (p) => { let v = d; const out = []; p.forEach((k) => { v = Array.isArray(v) ? v.find((x) => x?.id === k) : v?.[k]; if (['cos', 'funds'].includes(k)) return; out.push(names[k] || (v && typeof v === 'object' ? v.name || v.t || v.p || v.half || '' : k)); }); return out.filter(Boolean).join(' › '); };
  const val = (v) => (v === undefined ? '지움' : v === null || v === '' ? '빈 칸' : typeof v === 'object' ? v.name || v.t || JSON.stringify(v).slice(0, 200) : String(v));
  openSheet(`<h3>다른 분이 먼저 고친 칸</h3><p class="ac-p">아래 칸은 먼저 저장한 값을 두었습니다. 나머지는 저장했습니다.</p>${acTable([['칸', ''], ['저장된 값', ''], ['내가 쓴 값', '']], list.map((c) => [esc(where(c.path)), esc(val(c.theirs)), esc(val(c.mine))]))}`, null, 'ac-wide');
}

/* ---------- 첨부: 팀 파일함 ---------- */
const acSafe = (s) => String(s).replace(/["*:<>?/\\|#%]/g, ' ').replace(/\s+/g, ' ').replace(/^[.\s]+|[.\s]+$/g, '').slice(0, 80) || '이름 없음';
const acUrl = (p) => `/drives/${CFG.teamDrive}/root:/${p.split('/').map(encodeURIComponent).join('/')}`;
// 파일을 회사 폴더 아래 sub에 올리고 경로를 돌려준다. 같은 이름이면 새 이름으로 저장(덮지 않음)
const acUpload = (co, file, sub) => acHold(acUpFile(co, file, sub));
async function acUpFile(co, file, sub = '') {
  if (acS.demo) { toast('예시에서는 파일을 올리지 않습니다'); return `예시/${file.name}`; }
  const dir = [AC_DIR, acSafe(co.name), ...String(sub).split('/').filter(Boolean).map(acSafe)].join('/'), to = `${acUrl(`${dir}/${acSafe(file.name)}`)}:`;
  let j;
  if (file.size <= 4e6) j = await G.put(`${to}/content?@microsoft.graph.conflictBehavior=rename`, file, { headers: { 'Content-Type': file.type || 'application/octet-stream' } });
  else {
    const s = await G.post(`${to}/createUploadSession`, { item: { '@microsoft.graph.conflictBehavior': 'rename' } }), step = 327680 * 16;
    for (let a = 0; a < file.size; a += step) {
      const b = Math.min(a + step, file.size); let r = null;
      for (let k = 0; k < 3 && !r?.ok; k++) { if (k) await new Promise((w) => setTimeout(w, 1500 * k)); try { r = await fetch(s.uploadUrl, { method: 'PUT', headers: { 'Content-Range': `bytes ${a}-${b - 1}/${file.size}` }, body: file.slice(a, b) }); } catch { r = null; } }
      if (!r?.ok) { fetch(s.uploadUrl, { method: 'DELETE' }).catch(() => {}); throw new Error('파일을 올리지 못했습니다'); }
      if (b === file.size) j = await r.json();
    }
  }
  return `${dir}/${j?.name || acSafe(file.name)}`;
}
async function acOpen(path) {
  if (path.startsWith('예시/')) { toast('예시 파일입니다'); return; }
  const w = window.open('', '_blank');
  try { const j = await G.get(`${acUrl(path)}:?$select=webUrl`); if (w) w.location = j.webUrl; else window.open(j.webUrl, '_blank', 'noopener'); } catch (e) { if (w) w.close(); toast(e.status === 404 ? '파일을 찾지 못했습니다' : e.message, { error: true }); }
}
const acFile = (p) => (p ? `<button type="button" class="ac-lnk" data-ac="open" data-id="${esc(p)}">${esc(p.split('/').pop())}</button>` : '');
const acPick = (accept = '') => new Promise((res) => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => res(i.files[0] || null); i.oncancel = () => res(null); i.click(); });

/* ---------- 다른 화면에 넘기는 것 ---------- */
const acCo = (id) => acBook()?.cos.find((c) => c.id === id) || null;
const acFund = (co) => acBook()?.funds.find((f) => f.id === co.fundId) || null;
const acApi = (co) => ({
  save: (fn, msg) => acSave((b) => { const c = b.cos.find((x) => x.id === co.id); if (!c) throw new Error('다른 분이 지운 회사입니다'); fn(c); if (msg) c.log = [{ id: uid(), at: acNow(), by: acMe(), t: msg }, ...c.log].slice(0, 200); }, msg),
  upload: (file, sub) => acUpload(co, file, sub), open: acOpen, pick: acPick, form: acForm, redraw: () => acDraw(),
  fund: acFund(co), demo: !!acS.demo, me: acMe(), today: today(), hol: acHol(),
});
// 탭의 한 줄 상태. 아직 없거나 오류면 빈 값
function acSum(k, co) { try { return { t: '', lv: '', due: '', ...(AC_TABS[k]?.sum?.(co) || {}) }; } catch (e) { console.error('사후관리', k, e); return { t: '', lv: '', due: '' }; } }
const acSched = () => acE.schedule(acBook(), today(), acHol());
// 회사의 다음 기한: 보고 일정과 탭이 알려 준 날 가운데 가장 이른 것(지난 것 포함)
function acNext(co, sched) {
  const l = sched.filter((x) => x.coId === co.id && x.due && !x.done).map((x) => ({ due: x.due, t: x.t }));
  AC_CO.forEach(([k, t]) => { const d = acSum(k, co).due; if (acE.ok(d)) l.push({ due: d, t }); });
  return l.sort((a, b) => a.due.localeCompare(b.due))[0] || null;
}
function acDueHtml(x) {
  if (!x) return acNa('없음');
  const n = diffDays(x.due, today());
  return `<span class="ac-due${n < 0 ? ' late' : n <= 30 ? ' near' : ''}">${acD(x.due)}</span><small>${n < 0 ? `${-n}일 지남` : n === 0 ? '오늘' : `${n}일 남음`}</small>`;
}

/* ---------- 예시 ---------- */
// 지어낸 이름의 펀드와 회사. 탭마다 demo(co, fund)가 자기 칸을 채운다. 메모리에만 있음
function acDemo() {
  const t = today(), at = (n) => acE.months(t, n), f = { id: 'demofund', name: '예시 1호 펀드', kind: AC_KIND[0], motae: true, setup: at(-14), total: 30000000000, fy: 12, gpFy: 12, end: at(70) };
  const mk = (id, name, biz, inv) => ({ id, name, corp: '', biz, dealRef: '', fundId: f.id, off: false, inv });
  const cos = [mk('demo', '예시 주식회사', '산업용 센서 제조', { date: at(-11), sign: acE.days(at(-11), -7), amount: 3000000000, shares: 60000, price: 50000, stake: 12.5, kind: 'RCPS', listed: '', terms: '' }),
    mk('demo2', '예시소프트 주식회사', '물류 소프트웨어', { date: at(-5), sign: acE.days(at(-5), -10), amount: 1500000000, shares: 30000, price: 50000, stake: 6, kind: 'CPS', listed: '', terms: '' })];
  const b = acNorm({ v: 1, funds: [f], cos, lp: [], done: {} });
  b.cos.forEach((c) => {
    c.docs.recv = [{ id: `${c.id}-r1`, name: '분기 재무제표와 경영보고서', cyc: '분기', days: 60, base: '투자계약서', got: [] }, { id: `${c.id}-r2`, name: '주주명부', cyc: '연', days: 90, base: '투자계약서', got: [] }];
    c.docs.terms = [{ id: `${c.id}-t1`, g: '날짜', t: '상환청구 가능일', date: acE.months(c.inv.date, 36), note: '' }, { id: `${c.id}-t2`, g: '동의', t: '정관 변경', date: '', note: '' }];
    c.log = [{ id: `${c.id}-l`, at: `${c.inv.date}T10:00:00`, by: '예시', t: '회사 추가' }];
    ['fin', 'rep', 'use', 'imp'].forEach((k) => { try { AC_TABS[k]?.demo?.(c, f); } catch (e) { console.error('사후관리 예시', k, e); } });
  });
  return acNorm(b);
}
function acDemoSet(on) { acS.demo = on ? acDemo() : null; viewSet('ac.demo', on); }

/* ---------- 틀 ---------- */
const acRoute = () => { const p = route().split('?')[0].split('/'); return { v: p[1] || '', id: p[2] || '', tab: AC_CO.some(([k]) => k === p[3]) ? p[3] : 'info' }; };
function acDraw() {
  const h = acS.host; if (!h?.isConnected) return;
  const { v, id, tab } = acRoute(), y = scrollY, b = acBook();
  const nav = v === 'co' ? '' : v;
  h.innerHTML = `${acS.demo ? `<div class="ac-demo"><span><b>예시</b> 저장되지 않음</span>${acBtn('demo-off', '예시 끝내기')}</div>` : ''}<div class="deal-sub ac-nav" role="group" aria-label="사후관리">${AC_VIEWS.map(([k, t]) => `<button type="button" data-ac="go" data-id="${k}" class="${k === nav ? 'on' : ''}" aria-pressed="${k === nav}">${t}</button>`).join('')}</div><div class="ac-body"></div>`;
  if (typeof segFit === 'function') segFit(h.querySelector('.ac-nav'));
  const body = h.querySelector('.ac-body');
  if (v === 'guide') { ruRender('aftercare', body); return; }
  if (!b) { body.innerHTML = `<section class="card">${acS.err ? acEmpty(acS.err, acBtn('reload', '다시 읽기')) : acEmpty('불러오는 중…')}</section>`; return; }
  if (v === 'co') acDrawCo(body, id, tab); else if (v === 'sched') acDrawSched(body); else if (v === 'lp') acDrawLp(body, id); else acDrawList(body);
  if (Math.abs(scrollY - y) > 1) scrollTo(0, y);
}
function renderAc() {
  PAGE.innerHTML = `<div class="page-head"><h1>${CRUMB.aftercare}</h1></div><div class="ac" id="ac-root"></div>`;
  const root = acS.host = $('#ac-root'), { v, id } = acRoute();
  if (!acS.demo && (viewGet('ac.demo', false) || (v === 'co' && /^demo/.test(id)))) acDemoSet(true); // 새로 고쳐도 예시 그대로
  root.addEventListener('click', acClick);
  root.addEventListener('change', (e) => { const c = e.target.closest('[data-ac-done]'); if (c) acDone(c.dataset.acDone, c.checked); });
  acDraw();
  if (v === 'guide') return null;
  const at = acS.at;
  return acLoad().then(() => { if (acS.host === root && root.isConnected && (acS.at !== at || acS.err) && !acS.demo && !DLG_STACK.length) acDraw(); });
}
const acGo = (p) => { location.hash = `#aftercare${p ? `/${p}` : ''}`; };
// 이 파일이 그린 단추(data-ac)만. 탭이 그린 것은 탭이 직접 처리한다
function acClick(e) {
  const b = e.target.closest('[data-ac]');
  if (!b) { const tr = e.target.closest('tr[data-href]'); if (tr && !e.target.closest('a,button,input,label') && !String(getSelection())) location.hash = tr.dataset.href; return; }
  const a = b.dataset.ac, id = b.dataset.id || '', { id: cid } = acRoute(), co = acCo(cid);
  if (a === 'go') acGo(id);
  else if (a === 'demo') { acDemoSet(true); acDraw(); }
  else if (a === 'demo-off') { acDemoSet(false); if (acRoute().id) acGo(''); else acDraw(); acLoad().then(acDraw); }
  else if (a === 'reload') acLoad(true).then(acDraw);
  else if (a === 'fund') acFundForm(id);
  else if (a === 'co-add') acCoForm(null);
  else if (a === 'co-edit') acCoForm(co);
  else if (a === 'co-off') { const off = !co.off; acApi(co).save((c) => { c.off = off; }, off ? '목록에서 뺌' : '목록에 다시 넣음'); }
  else if (a === 'offs') { acS.off = !acS.off; acDraw(); }
  else if (a === 'open') acOpen(id);
  else if (a === 'ref') acRef(id);
  else if (a === 'pre') acPreForm();
  else if (a === 'pre-undo') acPreUndo(id);
  else if (a.startsWith('doc-')) acDocClick(a, id, co, b);
  else if (a.startsWith('lp-')) acLpClick(a, id, b);
}
// 근거: 안내 항목을 창으로(내용은 data/aftercare.json)
async function acRef(id) {
  try { await ruLoad(RU.aftercare); } catch (e) { toast(e.message, { error: true }); return; }
  const x = RU.aftercare.data?.items.find((i) => i.id === id); if (!x) { toast('안내에서 항목을 찾지 못했습니다'); return; }
  openSheet(`<h3>${esc(x.q)}</h3><div class="ac-ref ru-r">${ruVd(x.vd)}<p class="ru-a">${esc(x.short)}</p><div class="ac-b">${ruBody(x)}</div></div>`, null, 'ac-wide');
}

/* ---------- 투자회사 목록 ---------- */
function acDrawList(body) {
  const b = acBook(), on = b.cos.filter((c) => !c.off), off = b.cos.filter((c) => c.off), l = acS.off ? b.cos : on, sched = acSched();
  const funds = acCard('펀드', b.funds.length ? `<div class="ac-pad">${acTable([['펀드', 'ac-w2'], ['종류'], ['설립일'], ['집합투자재산 총액'], ['모태 출자'], ['만기일']],
    b.funds.map((f) => [`<button type="button" class="ac-lnk" data-ac="fund" data-id="${esc(f.id)}">${esc(f.name)}</button>`, esc(f.kind), acD(f.setup) || acNa(), acWon(f.total) || acNa(), f.motae ? '있음' : '없음', acD(f.end) || acNa()]))}</div>` : acEmpty('펀드 없음'), acBtn('fund', '펀드 추가', { ico: 'plus' }));
  if (!b.cos.length) { body.innerHTML = `<section class="card">${acEmpty('투자회사 없음', `${acBtn('co-add', '투자회사 추가', { cls: 'primary', ico: 'plus' })}${acS.demo ? '' : acBtn('demo', '예시로 보기', { cls: '' })}`)}</section>${b.funds.length ? funds : ''}`; return; }
  const row = (c) => {
    const f = acFund(c), v = c.inv, s = (k) => { const x = acSum(k, c); return x.t ? (x.lv && x.lv !== 'ok' ? acChip(x.t, x.lv) : esc(x.t)) : acNa(); };
    return [`<a class="ac-nm" href="#aftercare/co/${esc(c.id)}/info">${esc(c.name)}</a>${c.off ? '<small>목록에서 뺌</small>' : ''}`, esc(f?.name || '') || acNa(), acD(v.date) || acNa(), acWon(v.amount) || acNa(), acPct(v.stake) || acNa(), esc(v.kind || '') || acNa(), s('fin'), s('use'), s('imp'), acDueHtml(acNext(c, sched))];
  };
  body.innerHTML = acCard(`투자회사<span class="n">${on.length}</span>`, `<div class="ac-pad">${acTable([['회사', 'ac-w2'], ['펀드', 'ac-w15'], ['투자일'], ['투자금액'], ['지분율'], ['투자 방식'], ['최근 재무', 'ac-ws'], ['사용 집행률', 'ac-ws'], ['손상 상태', 'ac-ws'], ['다음 기한']], l.map(row), { cls: 'ac-list', attr: (i) => `data-href="#aftercare/co/${esc(l[i].id)}/info"` })}</div>`,
    `${off.length ? acBtn('offs', acS.off ? '뺀 회사 숨기기' : `뺀 회사 ${off.length}`) : ''}${acBtn('co-add', '투자회사 추가', { ico: 'plus' })}`) + funds;
}
const AC_MON = Array.from({ length: 12 }, (_, i) => [i + 1, `${i + 1}월`]);
function acFundForm(id, after) {
  const f = acBook().funds.find((x) => x.id === id), used = f && (acBook().cos.some((c) => c.fundId === id) || acBook().lp.some((l) => l.fundId === id));
  acForm(f ? '펀드 고치기' : '펀드 추가', [{ k: 'name', l: '펀드 이름', req: true }, { k: 'kind', l: '종류', t: 'sel', o: AC_KIND.map((k) => [k, k]), half: true }, { k: 'setup', l: '설립일', t: 'date', half: true }, { k: 'total', l: '집합투자재산 총액(원)', t: 'num', half: true }, { k: 'end', l: '만기일', t: 'date', half: true },
    { k: 'fy', l: '펀드 결산월', t: 'sel', o: AC_MON, half: true }, { k: 'gpFy', l: '운용사 결산월', t: 'sel', o: AC_MON, half: true }, { k: 'closed', l: '해산일', t: 'date', half: true }, { k: 'motae', l: '모태펀드 출자', t: 'check' }], f || { kind: AC_KIND[0], fy: 12, gpFy: 12 }, async (v) => {
    if (v.setup && v.end && v.end <= v.setup) throw Object.assign(new Error('만기일이 설립일보다 빠릅니다'), { k: 'end' });
    if (acBook().funds.some((x) => x.id !== f?.id && x.name === v.name)) throw Object.assign(new Error('같은 이름의 펀드가 있습니다'), { k: 'name' });
    const nid = f?.id || uid(), p = { ...v, fy: +v.fy, gpFy: +v.gpFy };
    const r = await acSave((b) => { const x = b.funds.find((y) => y.id === nid); if (x) Object.assign(x, p); else b.funds.push({ id: nid, ...p }); }, f ? '펀드를 고쳤습니다' : '펀드를 추가했습니다');
    if (r && after) after(nid); return r;
  }, f && !used ? { t: '펀드 지우기', fn: () => confirm(`${f.name}을 지울까요?`) && acSave((b) => { b.funds = b.funds.filter((x) => x.id !== id); }, '펀드를 지웠습니다') } : null);
}
// 회사 추가와 고치기. 파이프라인 딜을 고르면 딜 화면으로 이어짐
async function acCoForm(co) {
  let deals = [];
  if (!acS.demo) try { deals = acArr((await STORE.readJSON('pipeline')).items).filter((x) => x && x.id && x.name && !x.deleted); } catch { /* 딜 목록 없이도 추가할 수 있다 */ }
  const v = co ? { ...co, ...Object.fromEntries(Object.entries(co.inv).map(([k, x]) => [`i_${k}`, x])) } : { fy: 12, i_kind: 'RCPS', fundId: acBook().funds.length === 1 ? acBook().funds[0].id : '' };
  acForm(co ? '투자회사 고치기' : '투자회사 추가', [{ k: 'name', l: '회사 이름', req: true }, { k: 'biz', l: '사업' },
    { k: 'fundId', l: '펀드', t: 'sel', o: [['', '고르지 않음'], ...acBook().funds.map((f) => [f.id, f.name])], half: true }, { k: 'dealRef', l: '파이프라인 딜', t: 'sel', o: [['', '고르지 않음'], ...deals.map((d) => [d.id, d.name]), ...(co?.dealRef && !deals.some((d) => d.id === co.dealRef) ? [[co.dealRef, '지금 연결된 딜']] : [])], half: true },
    { k: 'i_sign', l: '계약일', t: 'date', half: true }, { k: 'i_date', l: '투자일', t: 'date', half: true }, { k: 'i_amount', l: '투자금액(원)', t: 'num', half: true }, { k: 'i_kind', l: '투자 방식', t: 'sel', o: AC_INV.map((k) => [k, k]), half: true },
    { k: 'i_shares', l: '주식 수', t: 'num', half: true }, { k: 'i_price', l: '주당 단가(원)', t: 'num', half: true }, { k: 'i_stake', l: '지분율(%)', t: 'num', max: 100, half: true }, { k: 'i_listed', l: '상장일', t: 'date', half: true },
    { k: 'corp', l: 'DART 고유번호', half: true }, { k: 'fy', l: '결산월', t: 'sel', o: AC_MON, half: true }, { k: 'i_terms', l: '투자 조건', t: 'area', rows: 3 }], v, async (o) => {
    const inv = {}, top = {}; Object.entries(o).forEach(([k, x]) => { if (k.startsWith('i_')) inv[k.slice(2)] = x; else top[k] = x; }); top.fy = +top.fy || 12;
    if (inv.amount != null && !Number.isInteger(inv.amount)) throw Object.assign(new Error('투자금액(원): 원 단위로 적어 주세요'), { k: 'i_amount' });
    const same = acBook().cos.find((c) => c.id !== co?.id && !c.off && c.name === top.name && c.fundId === top.fundId); if (same) throw Object.assign(new Error('같은 펀드에 같은 이름의 회사가 있습니다'), { k: 'name' });
    if (co) return acApi(co).save((c) => { Object.assign(c, top); c.inv = { ...c.inv, ...inv }; }, '회사 정보 고침');
    const id = uid(), r = await acSave((b) => { b.cos.push(acNorm({ cos: [{ id, off: false, ...top, inv, log: [{ id: uid(), at: acNow(), by: acMe(), t: '회사 추가' }] }] }).cos[0]); }, '투자회사를 추가했습니다');
    if (r) setTimeout(() => acGo(`co/${id}/info`), 50); // 창이 닫히며 기록이 되돌아간 뒤에
    return r;
  });
}

/* ---------- 회사 화면 ---------- */
function acDrawCo(body, id, tab) {
  const co = acCo(id);
  if (!co) { body.innerHTML = `<section class="card">${acEmpty('투자회사를 찾지 못했습니다', acBtn('go', '투자회사 목록', { id: '' }))}</section>`; return; }
  const f = acFund(co);
  body.innerHTML = `<div class="ac-cohead"><button type="button" class="btn ghost sm" data-ac="go" data-id="">${ico('left', 'sm')}투자회사</button><h2>${esc(co.name)}</h2>${f ? `<span>${esc(f.name)}</span>` : ''}</div>
    <div class="deal-sub ac-cotabs" role="group" aria-label="${esc(co.name)}">${AC_CO.map(([k, t]) => `<button type="button" data-ac="go" data-id="co/${esc(co.id)}/${k}" class="${k === tab ? 'on' : ''}" aria-pressed="${k === tab}">${t}</button>`).join('')}</div><div class="ac-tab" id="ac-tab"></div>`;
  if (typeof segFit === 'function') segFit(body.querySelector('.ac-cotabs'));
  const h = body.querySelector('#ac-tab');
  if (tab === 'info') { acDrawInfo(h, co, f); return; }
  if (tab === 'docs') { acDrawDocs(h, co); return; }
  const t = AC_TABS[tab], fail = (e) => { console.error('사후관리', tab, e); h.innerHTML = `<section class="card">${acEmpty('화면을 그리지 못했습니다')}</section>`; };
  if (!t?.render) { h.innerHTML = `<section class="card">${acEmpty('준비 중')}</section>`; return; }
  try { Promise.resolve(t.render(h, co, acApi(co))).catch(fail); } catch (e) { fail(e); }
}
const acKv = (l) => `<dl class="ac-kv">${l.map(([k, v]) => `<div><dt>${k}</dt><dd>${v || acNa()}</dd></div>`).join('')}</dl>`;
function acDrawInfo(h, co, f) {
  const v = co.inv, next = acSched().filter((x) => x.coId === co.id && x.due && !x.done).slice(0, 5);
  const mis = v.amount && v.shares && v.price && Math.abs(v.shares * v.price - v.amount) >= Math.max(v.price, 1) ? `<p class="ac-warn">주식 수 곱하기 단가는 ${acWon(v.shares * v.price)}으로 투자금액과 다름</p>` : '';
  h.innerHTML = `${acCard('투자', `<div class="ac-pad">${acKv([['사업', esc(co.biz || '')], ['펀드', f ? `${esc(f.name)} (${esc(f.kind)})` : ''], ['계약일', acD(v.sign)], ['투자일', acD(v.date)], ['투자금액', acWon(v.amount)], ['투자 방식', esc(v.kind || '')], ['주식 수', v.shares != null ? `${acInt(v.shares)}주` : ''], ['주당 단가', v.price != null ? `${acInt(v.price)}원` : ''], ['지분율', acPct(v.stake)], ['상장일', acD(v.listed) || acNa('비상장')], ['DART 고유번호', esc(co.corp || '')], ['파이프라인', co.dealRef ? `<a class="ac-lnk" href="#pipeline/${esc(co.dealRef)}">딜 화면</a>` : acNa('연결 없음')]])}${mis}${v.terms ? `<p class="ac-p ac-pre">${esc(v.terms)}</p>` : ''}</div>`, `${acBtn('co-off', co.off ? '목록에 다시 넣기' : '목록에서 빼기')}${acBtn('co-edit', '고치기', { ico: 'pen' })}`)}
    ${acCard('상태', `<div class="ac-pad">${acTable([['항목'], ['상태'], ['기한']], [['fin', '재무'], ['rep', '경영보고'], ['use', '사용 실사'], ['imp', '손상 검토']].map(([k, t]) => { const s = acSum(k, co); return [`<a class="ac-nm" href="#aftercare/co/${esc(co.id)}/${k}">${t}</a>`, s.t ? (s.lv ? acChip(s.t, s.lv) : esc(s.t)) : acNa(), acE.ok(s.due) ? acDueHtml(s) : acNa('없음')]; }))}</div>`)}
    ${acCard('다음 기한', next.length ? `<div class="ac-pad">${acSchedTable(next, false)}</div>` : acEmpty('남은 기한 없음'))}
    ${acCard('기록', co.log.length ? `<ul class="ac-log">${co.log.slice(0, 20).map((x) => `<li><span>${acD(String(x.at).slice(0, 10))} ${esc(String(x.at).slice(11, 16))}</span><b>${esc(x.by || '')}</b>${esc(x.t)}</li>`).join('')}</ul>` : acEmpty('기록 없음'))}`;
}

/* ---------- 계약과 자료 ---------- */
const AC_TG = [['날짜', '권리와 날짜'], ['동의', '사전동의 사항'], ['협의', '협의 사항'], ['통지', '바로 통지받을 일'], ['조항', '계약서 조항 확인']];
function acDrawDocs(h, co) {
  const td = today(), recv = co.docs.recv, terms = co.docs.terms, per = (r) => acE.recvList(r, co, acE.days(td, 120));
  const rrow = (r) => {
    const l = per(r), over = l.filter((x) => !x.got && x.due && x.due < td), next = l.find((x) => !x.got && (!x.due || x.due >= td)), last = [...acArr(r.got)].sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
    return [`<button type="button" class="ac-lnk" data-ac="doc-recv" data-id="${esc(r.id)}">${esc(r.name)}</button>${r.base ? `<small>${esc(r.base)}</small>` : ''}`, `${esc(r.cyc)}${r.days != null ? `<small>${r.cyc === '수시' ? '요청' : '기간 끝'} 뒤 ${r.days}일</small>` : ''}`,
      last ? `${acD(last.date)}${last.p ? `<small>${esc(acE.CYC[r.cyc] ? acE.pname(last.p, acE.CYC[r.cyc], +co.fy || 12) : '')}</small>` : ''}` : acNa('없음'), over.length ? acChip(`${over.length}건 늦음`, 'bad') : next ? (next.due ? acDueHtml(next) : esc(next.name)) : acNa('없음'), last?.path ? acFile(last.path) : acNa('없음'), acBtn('doc-got', '받음 기록', { id: r.id })];
  };
  const groups = AC_TG.map(([g, t]) => { const l = terms.filter((x) => x.g === g); return l.length ? `<h3 class="ac-h3">${t}</h3>${acTable([['항목', 'ac-w2'], [g === '날짜' ? '날짜' : '확인'], ['메모', 'ac-w2']], l.map((x) => [`<button type="button" class="ac-lnk" data-ac="doc-term" data-id="${esc(x.id)}">${esc(x.t)}</button>`, g === '날짜' ? acDueHtml(acE.ok(x.date) ? { due: x.date } : null) : `<label class="ac-ckl"><input type="checkbox" class="check" data-ac="doc-ok" data-id="${esc(x.id)}"${x.ok ? ' checked' : ''}>계약서에 있음</label>`, esc(x.note || '') || acNa('없음')]))}` : ''; }).join('');
  const base = recv.some((r) => r.std) && terms.some((r) => r.std) ? '' : acBtn('doc-base', '기본 목록 불러오기');
  h.innerHTML = `${acCard('받을 자료', recv.length ? `<div class="ac-pad">${acTable([['자료', 'ac-w2'], ['주기'], ['최근 받은 날'], ['다음 기한'], ['파일'], ['', 'ac-b1']], recv.map(rrow))}</div>` : acEmpty('받을 자료 없음', base), `${recv.length ? base : ''}${acBtn('doc-recv', '자료 추가', { ico: 'plus' })}`)}
    ${acCard('계약 조항', groups ? `<div class="ac-pad">${groups}</div>` : acEmpty('계약 조항 없음'), acBtn('doc-term', '조항 추가', { ico: 'plus' }))}`;
}
// 안내의 docs-1～docs-4 표를 기본 목록으로. 이미 있는 이름은 건너뛴다. 권리 날짜는 이름만 만들고 날짜는 계약서를 보고 넣는다
async function acDocBase(co) {
  await ruLoad(RU.aftercare);
  const it = (id) => RU.aftercare.data?.items.find((x) => x.id === id), rows = (id) => it(id)?.table?.rows || [];
  const recv = rows('docs-1').map(([name, w, base]) => ({ name, ...acE.when(w), base: base || '', got: [], std: 1 }));
  const terms = [...['상환청구 가능일', '전환청구 가능일', '우선매수권', '공동매도권'].map((t) => ({ g: '날짜', t })), ...rows('docs-3').map(([g, t]) => ({ g: g === '협의' ? '협의' : '동의', t })), ...String(it('docs-2')?.short || '').split(/,\s*/).filter(Boolean).map((t) => ({ g: '통지', t })), ...rows('docs-4').map(([t, note]) => ({ g: '조항', t, note }))].map((x) => ({ date: '', note: '', ok: false, ...x, std: 1 }));
  if (!recv.length) throw new Error('안내 자료에서 기본 목록을 찾지 못했습니다');
  return acApi(co).save((c) => {
    c.docs.recv.push(...recv.filter((r) => !c.docs.recv.some((x) => x.name === r.name)));
    c.docs.terms.push(...terms.filter((r) => !c.docs.terms.some((x) => x.t === r.t && x.g === r.g)));
  }, '기본 목록 불러옴');
}
function acDocClick(a, id, co, btn) {
  if (!co) return;
  const api = acApi(co), recv = co.docs.recv.find((x) => x.id === id), term = co.docs.terms.find((x) => x.id === id);
  if (a === 'doc-base') { btn.disabled = true; acDocBase(co).catch((e) => toast(e.message, { error: true })).finally(() => { btn.disabled = false; }); }
  if (a === 'doc-ok') api.save((c) => { const x = c.docs.terms.find((y) => y.id === id); if (x) x.ok = !x.ok; });
  if (a === 'doc-recv') acForm(recv ? '받을 자료 고치기' : '받을 자료 추가', [{ k: 'name', l: '자료', req: true }, { k: 'cyc', l: '주기', t: 'sel', o: ['월', '분기', '반기', '연', '수시'].map((x) => [x, x]), half: true }, { k: 'days', l: '기간 끝 뒤 며칠', t: 'num', half: true, max: 366 }, { k: 'from', l: '받기 시작하는 날', t: 'date', half: true }, { k: 'base', l: '근거', half: true }], recv || { cyc: '분기', from: co.inv.date || '' },
    (v) => api.save((c) => { const x = c.docs.recv.find((y) => y.id === id); if (x) Object.assign(x, v); else c.docs.recv.push({ ...v, got: [] }); }, recv ? '받을 자료 고침' : '받을 자료 추가'),
    recv ? { t: '지우기', fn: () => confirm(`${recv.name}을 지울까요? 받은 기록도 지워집니다.`) && api.save((c) => { c.docs.recv = c.docs.recv.filter((x) => x.id !== id); }, '받을 자료 지움') } : null);
  if (a === 'doc-term') acForm(term ? '조항 고치기' : '조항 추가', [{ k: 'g', l: '구분', t: 'sel', o: AC_TG, half: true }, { k: 'date', l: '날짜', t: 'date', half: true }, { k: 't', l: '항목', req: true }, { k: 'note', l: '메모', t: 'area', rows: 3 }], term || { g: '날짜' },
    (v) => api.save((c) => { const x = c.docs.terms.find((y) => y.id === id); if (x) Object.assign(x, v); else c.docs.terms.push({ ...v, ok: false }); }, term ? '조항 고침' : '조항 추가'),
    term ? { t: '지우기', fn: () => confirm(`${term.t} 조항을 지울까요?`) && api.save((c) => { c.docs.terms = c.docs.terms.filter((x) => x.id !== id); }, '조항 지움') } : null);
  if (a === 'doc-got' && recv) {
    const l = acE.recvList(recv, co, acE.days(today(), 120)), miss = l.filter((x) => !x.got);
    acForm(`${recv.name} 받음 기록`, [...(l.length ? [{ k: 'p', l: '기간', t: 'sel', o: l.slice().reverse().map((x) => [x.p, `${x.name}${x.got ? ' (받음)' : ''}`]) }] : []), { k: 'date', l: '받은 날', t: 'date', req: true, half: true }, { k: 'file', l: '파일 올리기', t: 'check' }], { p: miss[0]?.p || '', date: today() }, async (v) => {
      let path = ''; if (v.file) { const f = await acPick(); if (!f) return false; path = await api.upload(f, '받은 자료'); }
      return api.save((c) => { const x = c.docs.recv.find((y) => y.id === id); if (!x) throw new Error('다른 분이 지운 자료입니다'); const g = v.p && x.got.find((y) => y.p === v.p); if (g) Object.assign(g, { date: v.date, ...(path ? { path } : {}) }); else x.got.push({ p: v.p || '', date: v.date, path }); }, `${recv.name} 받음`);
    });
  }
}

/* ---------- 보고 일정 ---------- */
const acQs = { q: '', fund: '', lv: '', ...(viewGet('ac.sched', null) || {}) };
if (typeof CD === 'object') CD.acsched = {
  v: () => acQs, self: true, apply: () => { viewSet('ac.sched', acQs); acSchedList(); }, cnt: () => (acBook() ? acSchedHit().length : null),
  get defs() { const f = acBook()?.funds || []; return [...(f.length > 1 ? [{ f: 'fund', l: '펀드', multi: true, o: f.map((x) => [x.id, x.name]) }] : []), { f: 'lv', l: '구분', multi: true, o: ['의무', '권고', '조건부', '계약', '확인 필요'].map((x) => [x, x]) }]; },
};
function acSchedHit() {
  const w = acQs.q.trim().split(/\s+/).filter(Boolean), fu = acQs.fund ? acQs.fund.split(',') : null, lv = acQs.lv ? acQs.lv.split(',') : null;
  return acSched().filter((x) => (!fu || !x.fundId || fu.includes(x.fundId)) && (!lv || lv.includes(x.lv)) && w.every((t) => `${x.t} ${x.who}`.includes(t)));
}
// 남은 날. 기한이 휴일이면 휴일도 적음(다음 영업일로 미루는 규칙은 근거가 없어 넣지 않음)
const acLeft = (x) => { const n = diffDays(x.due, today()), l = [x.off ? '휴일' : '', x.done ? '' : n < 0 ? `${-n}일 지남` : n ? `${n}일 남음` : '오늘'].filter(Boolean); return l.length ? `<small>${l.join(', ')}</small>` : ''; };
const acSchedTable = (l, who = true) => acTable([['기한'], ['할 일', 'ac-w3'], ...(who ? [['대상', 'ac-w15']] : []), ['구분'], ['근거'], ['끝냄']], l.map((x) => [
  x.due ? `<span class="ac-due${!x.done && x.due < today() ? ' late' : ''}">${acD(x.due)} (${WD[acE.wd(x.due)]})</span>${acLeft(x)}` : esc(x.when || '') || acNa('날짜 없음'),
  `${esc(x.t)}${x.check ? `<small>${esc(x.check)}</small>` : ''}`, ...(who ? [x.coId ? `<a class="ac-lnk" href="#aftercare/co/${esc(x.coId)}/info">${esc(x.who)}</a>` : esc(x.who)] : []), acChip(x.lv, AC_LV[x.lv]), x.ref ? `<button type="button" class="ac-lnk" data-ac="ref" data-id="${esc(x.ref)}">보기</button>` : acNa('투자계약서'),
  !x.due ? '' : x.done && !acBook().done[x.id] ? `<span class="ac-ok">기록됨${x.done.at ? ` ${acD(x.done.at.slice(0, 10))}` : ''}</span>` : `<label class="ac-ckl"><input type="checkbox" class="check" data-ac-done="${esc(x.id)}"${x.done ? ' checked' : ''} aria-label="${esc(x.t)} 끝냄">${x.done?.pre ? AC_PRE : x.done ? `${acD(String(x.done.at).slice(0, 10))} ${esc(x.done.by || '')}` : ''}</label>`]), { cls: 'ac-sched' });
function acSchedList() {
  const box = acS.host?.querySelector('.ac-slist'); if (!box) return;
  cdDraw('acsched');
  const l = acSchedHit(), td = today(), m1 = acE.days(td, 30), un = l.filter((x) => !x.done && x.due), open = new Set(viewGet('ac.sopen', []));
  const g = [['late', '지남', un.filter((x) => x.due < td), true], ['near', '30일 안', un.filter((x) => x.due >= td && x.due <= m1), true], ['far', '그 뒤', un.filter((x) => x.due > m1), true], ['evt', '일이 생기면', l.filter((x) => !x.due && !x.done), true],
    ['done', '끝냄', l.filter((x) => x.done && !x.done.pre).reverse(), open.has('done')], ['pre', AC_PRE, l.filter((x) => x.done?.pre).reverse(), open.has('pre')]].filter(([, , a]) => a.length);
  box.innerHTML = g.length ? g.map(([k, t, a, on]) => `<details class="ac-sg"${on ? ' open' : ''} data-g="${k}"><summary>${t}<span>${a.length}</span></summary>${k === 'late' ? `<div class="ac-sact">${acBtn('pre', '넣기 전 건 정리')}</div>` : k === 'pre' ? acPreHtml() : ''}${acSchedTable(a)}</details>`).join('') : acEmpty('맞는 일정 없음');
  box.querySelectorAll('[data-g="done"],[data-g="pre"]').forEach((d) => d.addEventListener('toggle', () => viewSet('ac.sopen', [...box.querySelectorAll('[data-g="done"][open],[data-g="pre"][open]')].map((x) => x.dataset.g))));
}
/* 웍스에 넣기 전 건: 이미 운영하던 펀드를 넣으면 지난 기한이 모두 '지남'으로 나온다. 고른 펀드에서 기준일 전 기한을 한 번에 끝냄으로 두되,
   실제로 보고했다는 표시와 섞이지 않게 done[일정 id]에 pre(한 번에 누른 묶음 이름)를 남긴다. 되돌리기는 그 묶음만 지운다 */
const AC_PRE = '웍스에 넣기 전 건';
const acPreKey = (x) => x.fundId || (x.coId ? '-co' : '-gp'); // 펀드가 없는 일정: 펀드를 안 고른 회사, 운용사
const acPreName = (k) => (k === '-gp' ? '운용사' : k === '-co' ? '펀드를 고르지 않은 회사' : acBook().funds.find((f) => f.id === k)?.name || '');
const acPreHits = (k, d) => acSched().filter((x) => x.due && x.due < d && x.due < today() && !x.done && acPreKey(x) === k);
function acPreForm() {
  const ks = [...new Set(acSched().filter((x) => x.due && x.due < today() && !x.done).map(acPreKey))]; if (!ks.length) { toast('지난 일정이 없습니다'); return; }
  let hits = [];
  acForm(`${AC_PRE} 정리`, [{ k: 'f', l: '펀드', t: 'sel', o: ks.map((k) => [k, acPreName(k)]), half: true }, { k: 'd', l: '이 날짜 전 기한', t: 'date', req: true, half: true }], { f: ks.includes(acQs.fund) ? acQs.fund : ks[0], d: today() }, async (v) => {
    if (v.d > today()) throw Object.assign(new Error('기준일은 오늘까지 고를 수 있습니다'), { k: 'd' });
    const ids = hits.map((x) => x.id), key = uid(); if (!ids.length) throw new Error('바뀌는 일정이 없습니다');
    let n = 0; const r = await acSave((b) => { const at = acNow(), by = acMe(); n = 0; ids.forEach((id) => { if (!b.done[id]) { b.done[id] = { at, by, pre: key }; n++; } }); });
    if (r) toast(`${n}건을 ${AC_PRE}으로 표시했습니다`, acS.demo ? {} : { action: '되돌리기', onAction: () => acPreUndo(key) });
    return r;
  }, null, (el) => {
    const box = document.createElement('div'), btn = el.querySelector('[type=submit]'); box.className = 'ac-prev'; el.querySelector('.ac-ferr').before(box);
    const show = () => {
      const k = el.querySelector('#acf-f').value, d = el.querySelector('#acf-d').value, m = new Map(); hits = acE.ok(d) ? acPreHits(k, d) : [];
      hits.forEach((x) => { const t = x.t.replace(/ \([^()]*\)$/, ''), o = m.get(t) || { n: 0, lv: x.lv }; o.n++; m.set(t, o); });
      box.innerHTML = `<p class="ac-p"><b>${hits.length}건</b>이 바뀝니다</p>${m.size ? `<ul>${[...m].map(([t, o]) => `<li><span>${esc(t)}</span>${acChip(o.lv, AC_LV[o.lv])}<b>${o.n}건</b></li>`).join('')}</ul>` : ''}`;
      btn.textContent = hits.length ? `${hits.length}건 표시` : '표시할 것 없음'; btn.disabled = !hits.length;
    };
    el.querySelector('form').addEventListener('input', show); show();
  });
}
// 묶음마다 언제 누가 몇 건 표시했는지와 되돌리기
function acPreHtml() {
  const m = new Map(), by = new Map(acSched().map((x) => [x.id, acPreKey(x)]));
  Object.entries(acBook().done).forEach(([id, v]) => { if (!v?.pre) return; const o = m.get(v.pre) || { n: 0, at: v.at, by: v.by, k: '' }; o.n++; o.k = o.k || by.get(id) || ''; m.set(v.pre, o); });
  return `<ul class="ac-pres">${[...m].sort((a, b) => String(b[1].at).localeCompare(String(a[1].at))).map(([k, o]) => `<li><span>${acD(String(o.at).slice(0, 10))} ${esc(o.by || '')}</span><b>${esc(acPreName(o.k))} ${o.n}건</b>${acBtn('pre-undo', '되돌리기', { id: k })}</li>`).join('')}</ul>`;
}
const acPreUndo = (key) => acSave((b) => { Object.entries(b.done).forEach(([id, v]) => { if (v?.pre === key) delete b.done[id]; }); }, '되돌렸습니다');
function acDrawSched(body) {
  if (!acBook().funds.length) { body.innerHTML = `<section class="card">${acEmpty('펀드 없음', `${acBtn('fund', '펀드 추가', { cls: 'primary', ico: 'plus' })}${acS.demo ? '' : acBtn('demo', '예시로 보기', { cls: '' })}`)}</section>`; return; }
  body.innerHTML = `<section class="card ac-card">${cdBar('acsched', { id: 'acsched-q', ph: '할 일, 대상', v: acQs.q })}<div class="ac-slist ac-pad"></div></section>`;
  let t = 0; body.querySelector('#acsched-q').addEventListener('input', (e) => { acQs.q = e.target.value; clearTimeout(t); t = setTimeout(() => CD.acsched.apply(), 200); });
  acSchedList();
}
const acDone = (id, on) => acSave((b) => { if (on) b.done[id] = { at: acNow(), by: acMe() }; else delete b.done[id]; }, on ? '끝냄으로 표시했습니다' : '끝냄을 풀었습니다');

/* ---------- 출자자 보고 ---------- */
const acLpFund = (l) => acBook().funds.find((f) => f.id === l.fundId);
/* 보고서 표 넷. 제공일을 적으면 그때 표를 snap에 남겨 뒤에 자료가 바뀌어도 제공한 내용 그대로 보인다.
   탭이 brief(co, 기간 끝)로 [[이름, 값 글자]]를 주면 그것을, 없으면 지금 상태 한 줄 */
function acLpData(l) {
  if (l.snap) return l.snap;
  const { to } = acE.half(l.half), cos = acBook().cos.filter((c) => c.fundId === l.fundId && !c.off && (!acE.ok(c.inv.date) || c.inv.date <= to));
  const part = (k) => {
    const rs = cos.map((c) => { let b = null; try { b = AC_TABS[k]?.brief?.(c, to); } catch (e) { console.error('사후관리', k, e); } return [c.name, Array.isArray(b) ? b : [['지금 상태', acSum(k, c).t]]]; }), hs = [...new Set(rs.flatMap(([, b]) => b.map(([h]) => h)))];
    return { head: ['회사', ...hs], rows: rs.map(([n, b]) => [n, ...hs.map((h) => String(b.find(([x]) => x === h)?.[1] ?? ''))]) };
  };
  return { inv: { head: ['회사', '사업', '투자일', '투자금액', '투자 방식', '지분율'], rows: cos.map((c) => [c.name, c.biz || '', acD(c.inv.date), acWon(c.inv.amount), c.inv.kind || '', acPct(c.inv.stake)]) }, fin: part('fin'), use: part('use'), imp: part('imp') };
}
const AC_LPT = [['inv', '투자회사 현황'], ['fin', '재무 요약'], ['use', '투자금 사용'], ['imp', '손상 검토']];
const acLpTbl = (t) => (t.rows.length ? acTable(t.head.map((h, i) => [esc(h), i ? '' : 'ac-w15']), t.rows.map((r) => r.map((c) => esc(c) || acNa()))) : '<p class="ac-p">투자회사 없음</p>');
const acLpFacts = (l) => { const f = acLpFund(l) || {}; return [['펀드', f.name || ''], ['종류', f.kind || ''], ['설립일', acD(f.setup)], ['만기일', acD(f.end)], ['집합투자재산 총액', acWon(f.total)], ['기준', acD(acE.half(l.half).to)]]; };
const acLpHtml = (l) => { const d = acLpData(l); return `${acKv(acLpFacts(l).map(([k, v]) => [k, esc(v)]))}${AC_LPT.map(([k, t]) => `<h3 class="ac-h3">${t}</h3>${acLpTbl(d[k])}`).join('')}${[['운용 경과', l.ov], ['앞으로 계획', l.plan]].map(([t, v]) => `<h3 class="ac-h3">${t}</h3><p class="ac-p ac-pre">${v ? esc(v) : acNa()}</p>`).join('')}`; };
function acDrawLp(body, id) {
  const b = acBook(), l = b.lp.find((x) => x.id === id);
  if (l) {
    body.innerHTML = `<div class="ac-cohead"><button type="button" class="btn ghost sm" data-ac="go" data-id="lp">${ico('left', 'sm')}출자자 보고</button><h2>${esc(acLpFund(l)?.name || '')} ${acE.half(l.half).name}</h2>${l.date ? acChip(`${acD(l.date)} 제공`, 'ok') : acChip('초안')}</div>
      ${acCard('보고서', `<div class="ac-pad">${acLpHtml(l)}</div>`, `${acBtn('lp-xlsx', '엑셀', { id, ico: 'file' })}${acBtn('lp-print', '인쇄', { id })}${acBtn('lp-edit', '고치기', { id, ico: 'pen' })}`)}
      ${acCard('제공과 설명 기록', `<div class="ac-pad">${acKv([['제공일', acD(l.date)], ['받은 출자자', esc(l.to || '')], ['설명 방법', esc(l.how || '')]])}</div>`, acBtn('lp-give', '기록', { id }))}`;
    return;
  }
  if (!b.funds.length) { body.innerHTML = `<section class="card">${acEmpty('펀드 없음', `${acBtn('fund', '펀드 추가', { cls: 'primary', ico: 'plus' })}${acS.demo ? '' : acBtn('demo', '예시로 보기', { cls: '' })}`)}</section>`; return; }
  const rs = [...b.lp].sort((x, y) => y.half.localeCompare(x.half));
  body.innerHTML = acCard('출자자 보고', rs.length ? `<div class="ac-pad">${acTable([['반기'], ['펀드', 'ac-w15'], ['제공일'], ['받은 출자자'], ['고친 사람']], rs.map((x) => [`<a class="ac-nm" href="#aftercare/lp/${esc(x.id)}">${acE.half(x.half).name}</a>`, esc(acLpFund(x)?.name || ''), acD(x.date) || acChip('초안'), esc(x.to || '') || acNa(), esc(x.by || '')]), { attr: (i) => `data-href="#aftercare/lp/${esc(rs[i].id)}"` })}</div>` : acEmpty('보고서 없음'), acBtn('lp-add', '보고서 만들기', { ico: 'plus' }));
}
function acLpClick(a, id, btn) {
  const b = acBook(), l = b.lp.find((x) => x.id === id), up = (p, msg) => acSave((d) => { const x = d.lp.find((y) => y.id === id); if (!x) throw new Error('다른 분이 지운 보고서입니다'); Object.assign(x, p); }, msg);
  if (a === 'lp-add') {
    const y = +today().slice(0, 4), hs = [y + 1, y, y - 1, y - 2].flatMap((n) => [`${n}-H2`, `${n}-H1`]).filter((h) => acE.half(h).from <= today());
    acForm('출자자 보고 만들기', [{ k: 'fundId', l: '펀드', t: 'sel', o: b.funds.map((f) => [f.id, f.name]) }, { k: 'half', l: '반기', t: 'sel', o: hs.map((h) => [h, acE.half(h).name]) }], { half: hs.find((h) => acE.half(h).to < today()) }, async (v) => {
      const old = b.lp.find((x) => x.fundId === v.fundId && x.half === v.half); if (old) { setTimeout(() => acGo(`lp/${old.id}`), 50); return true; }
      const nid = uid(), r = await acSave((d) => { d.lp.push({ id: nid, ...v, date: '', to: '', how: '', ov: '', plan: '' }); }, '보고서를 만들었습니다'); if (r) setTimeout(() => acGo(`lp/${nid}`), 50); return r;
    });
  }
  if (!l) return;
  if (a === 'lp-edit') acForm('보고서 고치기', [{ k: 'ov', l: '운용 경과', t: 'area', rows: 7 }, { k: 'plan', l: '앞으로 계획', t: 'area', rows: 5 }], l, (v) => up(v, '보고서를 고쳤습니다'), l.date ? null : { t: '보고서 지우기', fn: () => confirm('이 보고서를 지울까요?') && acSave((d) => { d.lp = d.lp.filter((x) => x.id !== id); }, '보고서를 지웠습니다').then((r) => { if (r) setTimeout(() => acGo('lp'), 50); return r; }) });
  if (a === 'lp-give') acForm('제공과 설명 기록', [{ k: 'date', l: '제공일', t: 'date', half: true }, { k: 'how', l: '설명 방법', half: true }, { k: 'to', l: '받은 출자자', t: 'area', rows: 3 }], l, (v) => up({ ...v, snap: v.date ? l.snap || acLpData(l) : null }, '기록했습니다'));
  if (a === 'lp-xlsx') xoRun(btn, () => { const d = acLpData(l), sh = (n, t) => ({ name: n, cols: t.head.map((h, i) => ({ h, w: i ? 16 : 24 })), rows: t.rows }); return xoSave(`출자자 보고 ${acE.half(l.half).name}`, [{ name: '펀드', cols: [{ h: '항목', w: 20 }, { h: '내용', w: 80 }], rows: [...acLpFacts(l), ['운용 경과', l.ov || ''], ['앞으로 계획', l.plan || '']] }, ...AC_LPT.map(([k, t]) => sh(t, d[k]))]); });
  if (a === 'lp-print') {
    const w = window.open('', '_blank'); if (!w) { toast('새 창이 막혀 있습니다. 팝업을 허용해 주세요'); return; }
    const css = ['fonts/pretendard.css', 'style.css', 'ac.css'].map((f) => `<link rel="stylesheet" href="${esc(new URL(f, location.href).href)}">`).join('');
    w.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>출자자 보고 ${esc(acE.half(l.half).name)}</title>${css}</head><body class="ac-print"><h1>${esc(acLpFund(l)?.name || '')} ${acE.half(l.half).name} 보고${acS.demo ? ' (예시)' : ''}</h1><div class="ac">${acLpHtml(l)}</div></body></html>`);
    w.document.close(); w.onload = () => w.print();
  }
}
