/* UNIVERSE WORKS — 시장동향 › 매크로 (#market/macro, 2026-12-28)
   자료: 회사 OneDrive SPACE WORKS/data/macro.json(읽기만). 수집기가 조각(지표, 견해, 기관 전망, 주장 검증, 전망 장부)을 합쳐 같은 경로로 덮어쓴다.
     {asof, updated, updated_parts, summary, flow, dash[], views[], outlooks[], claims[], calls[], calendar[]} — 칸 뜻은 자료 폴더의 CONTRACT_macro.md
   사람 이름, 채널 이름, 글은 모두 자료에서만 읽는다(저장소가 공개라 코드에 적지 않음).
   구역 주소: #market/macro(시장 흐름), /dash, /views, /outlooks, /claims, /calls, /calendar. 주장 하나는 /claims/<id>.
   진입: renderMacro(host) — market.js 묶음 줄 아래 #mk-host 안에만 그린다. 큰 그림은 market.js mkChart. */

const MC_FILE = 'data/macro.json';
const MC_TTL = 5 * 60000;
const MC_SECS = [['flow', '시장 흐름', '흐름'], ['dash', '지표', '지표'], ['views', '견해 비교', '견해'], ['outlooks', '기관 전망', '기관 전망'], ['claims', '주장 검증', '주장 검증'], ['calls', '전망 장부', '전망 장부'], ['calendar', '앞으로 볼 날짜', '일정']];
// 요약(summary)은 자료에 있을 때만 맨 앞. #market/macro는 늘 맨 앞 구역, 나머지는 뒤에 이름이 붙는다
const mcSecs = () => (mcS.data?.sum ? [['sum', '요약', '요약'], ...MC_SECS] : MC_SECS);
const mcFirst = () => mcSecs()[0][0];
const MC_GROUPS = ['성장과 물가', '금리', '유동성', '시장'];
const MC_TOPICS = [['eq', '증시', ['한국 증시', '코스닥', '미국 증시']], ['rate', '금리와 유동성', ['금리와 연준', '유동성', '물가']], ['fx', '환율과 산업', ['환율과 달러', 'AI와 반도체', '원자재']]];
const MC_ITEMS = [['kr', '한국', [['한국 성장률', '성장률'], ['한국 물가', '물가'], ['한국 기준금리', '기준금리']]], ['us', '미국', [['미국 성장률', '성장률'], ['미국 물가', '물가'], ['미국 기준금리', '기준금리']]], ['mkt', '시장', [['코스피', '코스피'], ['S&P500', 'S&P500'], ['원달러 환율', '원달러 환율']]]];
const MC_KINDS = ['중앙은행', '국제기구', '정부와 연구기관', '국내 증권사', '해외 투자은행'];
const MC_VERDICTS = [['맞음', 'ok'], ['일부 맞음', 'part'], ['다름', 'no'], ['확인 불가', 'na']];
const MC_STATUS = [['열림', 'open'], ['맞음', 'ok'], ['일부 맞음', 'part'], ['틀림', 'no']];
const MC_COLORS = ['#2563EB', '#D97706', '#0D9488', '#7C3AED']; // 여러 선일 때 순서 고정(색약 구분 검사 통과)

const mcS = (() => {
  const v = viewGet('macro', null) || {}, s = (k, d) => (typeof v[k] === 'string' ? v[k] : d);
  return {
    data: null, err: '', at: 0, loading: null, host: null, sec: '',
    f: { grp: s('grp', MC_GROUPS[0]), topic: s('topic', 'eq'), item: s('item', ''), verdict: s('verdict', ''), cwho: s('cwho', ''), status: s('status', '열림'), lwho: s('lwho', '') },
    open: new Set(Array.isArray(v.open) ? v.open : []), rng: {},
  };
})();
const mcSave = () => viewSet('macro', { ...mcS.f, open: [...mcS.open].slice(-30) });

/* ---------- 자료 ---------- */
const mcStr = (v) => (v == null || typeof v === 'object' ? '' : String(v).trim());
const mcN = (v) => (v == null || v === '' || typeof v === 'boolean' || !Number.isFinite(+v) ? null : +v);
const mcArr = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const mcWho = (v) => (Array.isArray(v) ? v.map(mcStr).filter(Boolean) : mcStr(v) ? [mcStr(v)] : []);
const mcDay = (v) => { const s = mcStr(v); return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : ''; };
const mcMon = (v) => mcDay(v) || (/^\d{4}-\d{2}$/.test(mcStr(v)) ? mcStr(v) : '');
const mcHttp = (v) => { const s = mcStr(v); return /^https?:\/\/[^\s"'<>]+$/i.test(s) ? s : ''; };
// 원문 링크 글: 영상이면 말한 시각까지
const mcSay = (c) => (c.t && !/^[0:]+$/.test(c.t) ? `영상 ${esc(c.t)}` : /youtu\.?be/.test(c.url) ? '영상' : '원문');
// 영상 주소에 말한 시각을 붙인다('16:15' → t=975s). 이미 시각이 있거나 유튜브가 아니면 그대로
function mcAt(url, t) {
  const u = mcHttp(url), m = /^(?:(\d+):)?(\d{1,3}):(\d{2})$/.exec(mcStr(t)); if (!u || !m) return u;
  try { const x = new URL(u); if (!/(^|\.)(youtube\.com|youtu\.be)$/.test(x.hostname) || x.searchParams.has('t')) return u; x.searchParams.set('t', `${(+m[1] || 0) * 3600 + +m[2] * 60 + +m[3]}s`); return x.href; } catch { return u; }
}
// 자료를 화면이 쓰는 꼴로 고른다. 빠졌거나 꼴이 다른 칸은 빈 값으로 두어 구역 하나가 비어도 나머지는 그려지게
function mcNorm(r) {
  const fl = r.flow && typeof r.flow === 'object' ? r.flow : {};
  const side = (s) => (s && typeof s === 'object' ? { who: mcWho(s.who), text: mcStr(s.text) } : { who: [], text: '' });
  const pt = (p) => (typeof p === 'string' ? { text: p, src: '', url: '' } : p && typeof p === 'object' ? { text: mcStr(p.text), src: mcStr(p.src), url: mcHttp(p.url) } : { text: '' });
  return {
    asof: mcDay(r.asof), upd: mcStr(r.updated), parts: r.updated_parts && typeof r.updated_parts === 'object' ? r.updated_parts : {},
    flow: { head: mcStr(fl.headline), points: (Array.isArray(fl.points) ? fl.points : []).map(pt).filter((p) => p.text), change: (Array.isArray(fl.change) ? fl.change : mcStr(fl.change).split('\n')).map(mcStr).filter(Boolean),
      split: mcArr(fl.split).map((s) => ({ topic: mcStr(s.topic), a: side(s.a), b: side(s.b) })).filter((s) => s.topic && (s.a.text || s.b.text)) },
    sum: mcSumNorm(r.summary),
    dash: mcArr(r.dash).map((d) => ({ key: mcStr(d.key), group: mcStr(d.group) || '그 밖', name: mcStr(d.name), v: mcN(d.value), unit: mcStr(d.unit), prev: mcN(d.prev), prevAt: mcDay(d.prev_asof), asof: mcDay(d.asof), src: mcStr(d.src), url: mcHttp(d.url), read: mcStr(d.read),
      s: (Array.isArray(d.series) ? d.series : []).filter((p) => Array.isArray(p) && mcDay(p[0]) && mcN(p[1]) != null).map((p) => ({ t: Date.parse(`${mcDay(p[0])}T00:00:00Z`), v: +p[1] })).sort((a, b) => a.t - b.t) })).filter((d) => d.key && d.name),
    views: mcArr(r.views).map((v) => ({ who: mcStr(v.who), where: mcStr(v.where), url: mcHttp(v.url), asof: mcDay(v.asof), head: mcStr(v.headline),
      topics: mcArr(v.topics).map((t) => ({ topic: mcStr(t.topic), stance: mcStr(t.stance), when: mcStr(t.when), text: mcStr(t.text), url: mcAt(t.url, t.t), t: mcStr(t.t) })).filter((t) => t.topic && t.text),
      latest: mcArr(v.latest).map((l) => ({ date: mcDay(l.date), title: mcStr(l.title), url: mcHttp(l.url) })).filter((l) => l.title),
      rec: v.record && typeof v.record === 'object' ? { n: mcN(v.record.n), rate: mcN(v.record.rate), note: mcStr(v.record.note), url: mcHttp(v.record.url) } : null })).filter((v) => v.who),
    outs: mcArr(r.outlooks).map((o) => ({ org: mcStr(o.org), kind: mcStr(o.kind), item: mcStr(o.item), basis: mcStr(o.basis), y26: mcN(o.y2026), y27: mcN(o.y2027), low: mcN(o.low), high: mcN(o.high), unit: mcStr(o.unit), prev: mcN(o.prev), prevAt: mcMon(o.prev_date), date: mcMon(o.date), title: mcStr(o.title), url: mcHttp(o.url), note: mcStr(o.note) })).filter((o) => o.org && o.item),
    claims: mcArr(r.claims).map((c, i) => ({ id: mcStr(c.id) || `c${i}`, who: mcStr(c.who), date: mcDay(c.date), claim: mcStr(c.claim), title: mcStr(c.title), url: mcAt(c.url, c.t), t: mcStr(c.t), verdict: mcStr(c.verdict) || '확인 불가', result: mcStr(c.result), method: mcStr(c.method), caveat: mcStr(c.caveat),
      table: c.table && Array.isArray(c.table.head) && Array.isArray(c.table.rows) && c.table.rows.length ? c.table : null, chart: c.chart && Array.isArray(c.chart.x) && c.chart.x.length && mcArr(c.chart.series).length ? c.chart : null,
      src: mcArr(c.src).map((s) => ({ title: mcStr(s.title), url: mcHttp(s.url) })).filter((s) => s.title || s.url) })).filter((c) => c.claim),
    calls: mcArr(r.calls).map((c) => ({ fid: mcStr(c.fid), who: mcStr(c.who), date: mcDay(c.date), text: mcStr(c.text), by: mcDay(c.check_by), how: mcStr(c.how), status: mcStr(c.status) || '열림', note: mcStr(c.note), url: mcHttp(c.url) })).filter((c) => c.text),
    cal: mcArr(r.calendar).map((c) => ({ date: mcDay(c.date), text: mcStr(c.text), who: mcWho(c.who), url: mcHttp(c.url) })).filter((c) => c.date && c.text).sort((a, b) => a.date.localeCompare(b.date)),
  };
}
// 요약 칸 고르기. 쓸 내용이 하나도 없으면 null(구역을 숨김)
function mcSumNorm(s) {
  if (!s || typeof s !== 'object') return null;
  const o = {
    at: mcStr(s.at), head: mcStr(s.headline), orgs: mcN(s.orgs),
    ahead: mcArr(s.ahead).map((a) => ({ when: mcStr(a.when), short: mcStr(a.short), dirs: mcArr(a.dirs).map((d) => ({ what: mcStr(d.what), dir: mcStr(d.dir) })).filter((d) => d.what && MC_ARROW[d.dir]), claims: (Array.isArray(a.claims) ? a.claims : []).map(mcStr).filter(Boolean), text: mcStr(a.text), who: mcWho(a.who), people: mcArr(a.people).map((p) => ({ who: mcStr(p.who), view: mcStr(p.view), grounds: mcArr(p.grounds).map((g) => ({ text: mcStr(g.text), claim: mcStr(g.claim), fid: mcStr(g.fid), quote: mcStr(g.quote), url: mcHttp(g.url) })).filter((g) => g.text) })).filter((p) => p.who && p.grounds.length) })).filter((a) => a.text),
    people: mcArr(s.people).map((p) => { const checks = mcArr(p.checks).map((c) => ({ id: mcStr(c.id), v: mcStr(c.verdict), title: mcStr(c.title), text: mcStr(c.text) })).filter((c) => c.text || c.v), n = p.checked && typeof p.checked === 'object' ? p.checked : null;
      return { who: mcStr(p.who), text: mcStr(p.text), past: p.past && mcN(p.past.n) ? { n: mcN(p.past.n), ok: mcN(p.past.ok), rate: mcN(p.past.rate) } : null, checks, n: MC_VERDICTS.map(([k]) => [k, n ? mcN(n[k]) || 0 : checks.filter((c) => c.v === k).length]).filter((x) => x[1]) }; }).filter((p) => p.who && p.text),
    agree: mcArr(s.agree).map((a) => ({ text: mcStr(a.text), who: mcWho(a.who) })).filter((a) => a.text),
    nums: mcArr(s.numbers).map((n) => ({ item: mcStr(n.item), basis: mcStr(n.basis), unit: mcStr(n.unit), ref: n.ref && mcN(n.ref.v) != null ? { label: mcStr(n.ref.label), v: mcN(n.ref.v), at: mcDay(n.ref.asof) } : null, mid: mcN(n.mid), low: mcN(n.low), high: mcN(n.high), n: mcN(n.n) })).filter((n) => n.item && n.mid != null),
  };
  return o.head || o.ahead.length || o.people.length || o.nums.length ? o : null;
}
// macro.json 읽기. 파일이 아직 없으면 오류가 아니라 '준비 중'
function mcLoad(force) {
  if (!force && mcS.at && Date.now() - mcS.at < MC_TTL) return Promise.resolve();
  mcS.loading ||= (async () => {
    let d = null, err = '';
    try {
      const r = await STORE.readText(MC_FILE);
      if (r.text) {
        let raw = null; try { raw = JSON.parse(r.text); } catch { /* 아래에서 알림 */ }
        if (raw && typeof raw === 'object' && !Array.isArray(raw)) d = mcNorm(raw); else err = '매크로 자료 형식이 올바르지 않습니다';
      }
    } catch (e) { if (e.status !== 404) err = e.message || '자료를 읽지 못했습니다'; }
    mcS.data = d; mcS.err = err; mcS.at = Date.now();
  })().finally(() => { mcS.loading = null; });
  return mcS.loading;
}

/* ---------- 표시 ---------- */
const MC_NA = '<span class="mk-dim">-</span>';
const mcNum = (v, min = 0, max = 2) => v.toLocaleString('ko-KR', { minimumFractionDigits: min, maximumFractionDigits: max });
// 값과 단위: %는 소수 한 자리 이상, 1만 억이 넘으면 조로
function mcVal(v, unit) {
  if (v == null) return '-';
  if (/^억/.test(unit) && Math.abs(v) >= 10000) return `${mcNum(v / 10000)}조${unit.slice(1)}`;
  return /^%/.test(unit) ? `${mcNum(v, 1, 3)}${unit}` : `${mcNum(v)}${unit}`; // 기준금리 4.125%처럼 셋째 자리까지
}
const mcBand = (lo, hi, unit) => (/^%/.test(unit) ? `${mcNum(lo, 1, 3)}～${mcNum(hi, 1, 3)}${unit}` : `${mcVal(lo, '')}～${mcVal(hi, unit)}`); // 범위는 단위를 끝에 한 번
// 직전 값과의 차이 [글자, 'up'|'dn'|'']. 금리와 비율, 금액은 차이로, 지수와 가격은 비율로
function mcDiff(v, prev, unit, abs) {
  if (v == null || prev == null) return ['', ''];
  const d = +(v - prev).toFixed(4); if (!d) return ['변화 없음', ''];
  const sg = d > 0 ? '+' : '', cls = d > 0 ? 'up' : 'dn';
  if (/^%/.test(unit)) return [`${sg}${mcNum(d, 1, 3)}%p`, cls];
  return [abs || /^[억조]/.test(unit) || prev <= 0 || v <= 0 ? `${sg}${mcVal(d, unit)}` : `${sg}${mcNum((d / prev) * 100, 1)}%`, cls];
}
const mcLink = (url, html, cls = '') => (url ? `<a class="mc-a ${cls}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${html}</a>` : `<span class="${cls}">${html}</span>`);
const mcDt = (s) => (s.length === 7 ? `${s.slice(2, 4)}.${s.slice(5)}` : s ? yymd(s) : ''); // 달만 아는 날짜(2026-08)는 26.08
const mcToday = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const mcLeft = (s) => Math.round((Date.parse(`${s}T00:00:00Z`) - Date.parse(`${mcToday()}T00:00:00Z`)) / 86400000);
const mcDd = (s) => { const n = mcLeft(s); return n === 0 ? '오늘' : n > 0 ? `${n.toLocaleString('ko-KR')}일 남음` : `${(-n).toLocaleString('ko-KR')}일 지남`; };
const mcWd = (s) => '일월화수목금토'[new Date(`${s}T00:00:00Z`).getUTCDay()];
// 판정, 상태 칩: 색과 글자를 같이
const mcChip = (list, v) => `<span class="mc-chip ${list.find(([k]) => k === v)?.[1] || 'na'}">${esc(v)}</span>`;
// 견해 방향: 가격 색(빨강, 파랑)과 섞이지 않게 모양과 글자로
const MC_ARROW = { 상승: ['up', 'M2 10.5 6 6.5 8.5 9 14 3.5M10 3.5h4v4'], 하락: ['down', 'M2 5.5 6 9.5 8.5 7 14 12.5M10 12.5h4v-4'], 중립: ['flat', 'M2 8h12M11 5l3 3-3 3'], 혼조: ['mix', 'M2 8l3-4 3.5 8 3-8 2.5 4'] };
const mcStance = (s) => { const a = MC_ARROW[s]; return s ? `<span class="mc-st ${a ? a[0] : 'flat'}">${a ? `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${a[1]}"/></svg>` : ''}${esc(s)}</span>` : ''; };
const mcTabs = (attr, opts, cur, label) => `<div class="deal-sub mc-tabs" aria-label="${label}" role="group">${opts.map(([k, l, n]) => `<button type="button" data-${attr}="${esc(k)}" class="${k === cur ? 'on' : ''}" aria-pressed="${k === cur}">${esc(l)}${n != null ? `<span class="mc-n">${n}</span>` : ''}</button>`).join('')}</div>`;
const mcSel = (id, list, cur, label) => (list.length < 2 ? '' : `<select class="select mc-sel" id="${id}" aria-label="${label}"><option value="">모든 사람</option>${list.map((w) => `<option value="${esc(w)}"${w === cur ? ' selected' : ''}>${esc(w)}</option>`).join('')}</select>`);
const mcWait = '<div class="empty">준비 중</div>';
const mcDtY = (s) => { const [y, m, d] = s.split('-').map(Number); return `${y}년 ${m}월${d ? ` ${d}일` : ''}`; };
const mcUniq = (l) => [...new Set(l.filter(Boolean))];
// 조각이 이틀 넘게 묵었으면 그 구역 제목 옆에 자료 날짜
function mcOld(k) {
  const p = mcDay(mcS.data?.parts?.[k]), u = mcDay(mcS.data?.upd) || mcS.data?.asof; if (!p || !u) return '';
  return Date.parse(u) - Date.parse(p) >= 2 * 86400000 ? `<span class="meta">${mcDt(p)} 자료</span>` : '';
}

/* ---------- 0. 요약 ---------- */
// 누르면 펼쳐지는 한 줄(12/29 사용자 "주장을 먼저 써놓고, 그 주장을 누르면 그게 맞는지 틀리는지가 나와야"). 줄에는 주장만, 판정과 근거는 펼친 칸에
const MC_DIRW = { '연준 금리': { 상승: '인상', 하락: '인하', 보합: '동결' }, 유동성: { 상승: '증가', 하락: '감소', 보합: '유지' } };
const mcDir = (d) => { const a = MC_ARROW[d.dir]; return `<span class="mc-st ${a[0]}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="${a[1]}"/></svg>${esc(d.what)} ${esc(MC_DIRW[d.what]?.[d.dir] || d.dir)}</span>`; };
function mcAc(id, head, body) {
  const open = mcS.open.has(id);
  return `<div class="mc-ac${open ? ' open' : ''}"><button type="button" class="mc-ac-h" data-mc-ac="${esc(id)}" aria-expanded="${open}"><span class="tx">${head}</span>${ico('right', 'sm')}</button><div class="mc-ac-b"${open ? '' : ' hidden'}>${body}</div></div>`;
}
// 주장 하나의 확인 결과 한 줄(요약 checks의 짧은 글, 없으면 주장 검증의 결과)
const mcCheckOf = (id) => { const c = mcS.data.claims.find((x) => x.id === id); if (!c) return null; const k = (mcS.data.sum?.people || []).flatMap((p) => p.checks).find((x) => x.id === id); return { ...c, short: k?.text || c.result }; };
const mcFull = (c) => `<a class="mc-full" href="#market/macro/claims/${esc(encodeURIComponent(c.id))}" data-mc-claim="${esc(c.id)}">그림과 계산 방법</a>`;
// 전망을 펼치면 사람별 근거만, 근거를 누르면 맞는지(12/29 사용자 "각 사람의 근거만 놓고, 그 근거를 눌렀을 때 맞는지 틀린지 팩트체크")
const mcEv = (c) => `<div class="mc-ev">${mcChip(MC_VERDICTS, c.verdict)}<div><p>${esc(c.short)}</p>${mcFull(c)}</div></div>`;
function mcGround(a, p, g) {
  const c = g.claim && mcCheckOf(g.claim), f = g.fid && mcS.data.calls.find((x) => x.fid === g.fid), src = mcLink(g.url, '원문', 'mc-full');
  const body = c ? mcEv(c)
    : f && f.status !== '열림' ? `<div class="mc-ev">${mcChip(MC_STATUS, f.status)}<div><p>${esc(f.note || f.text)}</p>${src}</div></div>`
      : `<div class="mc-ev"><span class="mc-chip na">확인 전</span><div><p>${f && f.by ? `${mcDtY(f.by)} 확인 예정${f.how ? `<br>${esc(f.how)}` : ''}` : esc(g.quote || g.text)}</p>${f?.note ? `<p class="by">${esc(f.note)}</p>` : ''}${src}</div></div>`;
  return mcAc(`g:${a.when}:${p.who}:${g.claim || g.fid || g.text}`, `<b>${esc(g.text)}</b>`, body);
}
function mcAheadRow(a) {
  // 사람별 근거가 없는 옛 자료는 확인한 주장을 사람별로 묶음
  const ppl = a.people.length ? a.people : mcUniq(a.claims.map((id) => mcCheckOf(id)?.who)).map((who) => ({ who, view: '', grounds: a.claims.map(mcCheckOf).filter((c) => c?.who === who).map((c) => ({ text: c.title || c.claim, claim: c.id })) }));
  return mcAc(`a:${a.when}`, `<small>${esc(a.when)}</small><b>${esc(a.short || a.text)}</b>${a.dirs.length ? `<span class="mc-dirs">${a.dirs.map(mcDir).join('')}</span>` : ''}`,
    ppl.map((p) => `<section class="mc-gr"><h4>${esc(p.who)}</h4>${p.view ? `<p>${esc(p.view)}</p>` : ''}<div class="mc-acs">${p.grounds.map((g) => mcGround(a, p, g)).join('')}</div></section>`).join('') || `<p>${esc(a.text)}</p>`);
}
const mcClaimRow = (id) => { const c = mcCheckOf(id); return c ? mcAc(`q:${id}`, `<b>${esc(c.title || c.claim)}</b><small>${esc(c.who)}</small>`, mcEv(c)) : ''; };
function mcSumHtml() {
  const s = mcS.data.sum; if (!s) return mcWait;
  const ppl = s.people.length || mcS.data.views.length, by = [ppl ? `해설자 ${ppl}명` : '', s.orgs ? `기관 ${s.orgs}곳` : ''].filter(Boolean).join('과 ');
  const t = mcToday(), next = mcS.data.cal.filter((c) => c.date >= t).slice(0, 3), who = (l) => l.map(esc).join(', ');
  const has = (i) => mcS.data.outs.some((o) => o.item === i), ref = mcUniq(s.nums.map((n) => n.ref?.label)), rl = ref.includes('지금') || ref.length !== 1 ? '지금' : ref[0];
  const val = (v, u) => (/^%/.test(u) || Math.abs(v) < 100 ? mcVal(v, u) : `${mcNum(v, 0, 0)}${u}`), at = mcUniq(s.nums.map((n) => n.ref?.at)).sort(); // 지수와 환율은 정수로
  // 과거 주장은 전망의 근거로 이미 나온 것을 뺀 나머지에서 다섯, 전체는 주장 검증 구역에
  const used = new Set(s.ahead.flatMap((a) => a.claims)), cl = mcS.data.claims, five = [...cl.filter((c) => !used.has(c.id)), ...cl.filter((c) => used.has(c.id))].slice(0, 5);
  const left = `${s.ahead.length ? `<h3 class="mc-h3">앞으로의 전망</h3><div class="mc-acs">${s.ahead.map(mcAheadRow).join('')}</div>` : ''}
      ${five.length ? `<h3 class="mc-h3">과거 데이터로 확인한 주장</h3><div class="mc-acs">${five.map((c) => mcClaimRow(c.id)).join('')}</div>${cl.length > five.length ? `<a class="btn ghost sm mc-all" href="${mcHash('claims')}" data-mc-go="claims">주장 ${cl.length}개 전체${ico('right', 'sm')}</a>` : ''}` : ''}`;
  const right = `${s.nums.length ? `<h3 class="mc-h3">2027년 숫자</h3><table class="mc-t mc-st2 mc-sn"><thead><tr><th class="nm">항목</th><th>${esc(rl)}</th><th>중간값</th><th class="rg">범위</th></tr></thead><tbody>${s.nums.map((n) => {
    const sm = [n.basis, n.n ? `${n.n}곳` : ''].filter(Boolean).join(', '), nm = `<b>${esc(n.item)}</b>${sm ? `<small>${esc(sm)}</small>` : ''}`;
    return `<tr${has(n.item) ? ` class="can" data-mc-num="${esc(n.item)}"` : ''}><td class="nm">${has(n.item) ? `<a class="mc-a" href="${mcHash('outlooks')}">${nm}</a>` : nm}</td><td>${n.ref ? `${esc(val(n.ref.v, n.unit))}${n.ref.label && n.ref.label !== rl ? `<small>${esc(n.ref.label)}</small>` : ''}` : MC_NA}</td><td><strong>${esc(val(n.mid, n.unit))}</strong></td><td class="rg">${n.low != null && n.high != null ? esc(mcBand(n.low, n.high, /^%/.test(n.unit) ? n.unit : '')) : MC_NA}</td></tr>`;
  }).join('')}</tbody></table>${at.length ? `<p class="mc-foot">지금 값은 ${mcUniq([at[0], at[at.length - 1]]).map(mcDt).join('에서 ')} 기준</p>` : ''}` : ''}
      ${s.agree.length ? `<h3 class="mc-h3">같이 보는 것</h3><ul class="mc-ul">${s.agree.map((a) => `<li>${esc(a.text)}${a.who.length ? `<span class="mc-src">${who(a.who)}</span>` : ''}</li>`).join('')}</ul>` : ''}
      ${next.length ? `<h3 class="mc-h3">다음 일정</h3><ul class="mc-nx">${next.map((c) => `<li><span>${mcDt(c.date)} ${mcWd(c.date)}</span>${esc(c.text)}</li>`).join('')}</ul>` : ''}`;
  const L = s.ahead.length || five.length, R = s.nums.length || s.agree.length || next.length;
  return `${s.head ? `<p class="mc-lead">${esc(s.head)}</p>` : ''}${by ? `<p class="mc-by">${by}의 전망을 묶음</p>` : ''}
    <div class="mc-sum${L && R ? ' two' : ''}">${L ? `<div>${left}</div>` : ''}${R ? `<div>${right}</div>` : ''}</div>`;
}

/* ---------- 1. 시장 흐름 ---------- */
function mcFlowHtml() {
  const f = mcS.data.flow; if (!f.head && !f.points.length) return mcWait;
  return `${f.head ? `<p class="mc-lead">${esc(f.head)}</p>` : ''}
    <div class="mc-flow${f.change.length && f.points.length ? ' two' : ''}">
      ${f.points.length ? `<div><h3>지금</h3><ul class="mc-ul">${f.points.map((p) => `<li>${esc(p.text)}${p.src ? mcLink(p.url, esc(p.src), 'mc-src') : ''}</li>`).join('')}</ul></div>` : ''}
      ${f.change.length ? `<div><h3>지난주와 달라진 점</h3>${f.change.length > 1 ? `<ul class="mc-ul">${f.change.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : `<p class="mc-p">${esc(f.change[0])}</p>`}</div>` : ''}
    </div>`;
}

/* ---------- 2. 지표 ---------- */
// 표 안 작은 추이. 점이 많으면 80개로 솎아 그린다
function mcSpark(s) {
  if (s.length < 2) return MC_NA;
  const st = Math.max(1, Math.ceil(s.length / 80)), p = s.filter((_, i) => i % st === 0 || i === s.length - 1);
  const t0 = p[0].t, t1 = p[p.length - 1].t, lo = Math.min(...p.map((x) => x.v)), hi = Math.max(...p.map((x) => x.v));
  const x = (t) => 2 + ((t - t0) / (t1 - t0 || 1)) * 112, y = (v) => 29 - ((v - lo) / (hi - lo || 1)) * 26, l = p[p.length - 1];
  return `<svg class="mc-spark" viewBox="0 0 120 32" aria-hidden="true"><polyline points="${p.map((q) => `${x(q.t).toFixed(1)},${y(q.v).toFixed(1)}`).join(' ')}"/><circle cx="${x(l.t).toFixed(1)}" cy="${y(l.v).toFixed(1)}" r="3"/></svg>`;
}
const mcTog = (open, label) => `<button type="button" class="mc-tog" aria-expanded="${open}" aria-label="${label}">${ico('right', 'sm')}</button>`;
function mcDashHtml() {
  const all = mcS.data.dash; if (!all.length) return mcWait;
  const gs = [...MC_GROUPS, ...mcUniq(all.map((d) => d.group)).filter((g) => !MC_GROUPS.includes(g))].filter((g) => all.some((d) => d.group === g));
  if (!gs.includes(mcS.f.grp)) mcS.f.grp = gs[0];
  const row = (d) => {
    const [t, c] = mcDiff(d.v, d.prev, d.unit), open = mcS.open.has(`d:${d.key}`);
    return `<tr class="mc-r can${open ? ' open' : ''}" data-mc-row="d:${esc(d.key)}">
      <td class="nm"><b>${esc(d.name)}</b>${d.read ? `<small>${esc(d.read)}</small>` : ''}</td>
      <td class="v" data-h="지금"><strong>${esc(mcVal(d.v, d.unit))}</strong><small>${mcDt(d.asof)}</small></td>
      <td class="v" data-h="직전">${esc(mcVal(d.prev, d.unit))}<small>${mcDt(d.prevAt)}</small></td>
      <td class="v" data-h="변화">${t ? `<span class="${c}">${esc(t)}</span>` : MC_NA}</td>
      <td class="sp">${mcSpark(d.s)}</td><td class="x">${mcTog(open, `${esc(d.name)} 큰 그림`)}</td></tr>${open ? mcDashMore(d) : ''}`;
  };
  return `${gs.length > 1 ? mcTabs('mc-grp', gs.map((g) => [g, g]), mcS.f.grp, '지표 묶음') : ''}
    <table class="mc-t mc-dash"><thead><tr><th>지표</th><th class="v">지금 값</th><th class="v">직전 값</th><th class="v">변화</th><th class="sp">추이</th><th class="x"></th></tr></thead><tbody>${all.filter((d) => d.group === mcS.f.grp).map(row).join('')}</tbody></table>`;
}
// 지표 줄을 펼친 큰 그림: 기간 단추, 추이, 출처
function mcDashMore(d) {
  const yrs = d.s.length > 1 ? (d.s[d.s.length - 1].t - d.s[0].t) / (365.25 * 86400000) : 0;
  const opts = [['1', '1년'], ['3', '3년'], ['5', '5년']].filter(([k]) => +k < yrs - 0.2), cur = opts.some(([k]) => k === mcS.rng[d.key]) ? mcS.rng[d.key] : '';
  const from = cur ? d.s[d.s.length - 1].t - +cur * 365.25 * 86400000 : -Infinity, data = d.s.filter((p) => p.t >= from);
  const jo = /^억/.test(d.unit) && Math.max(...data.map((p) => Math.abs(p.v))) >= 10000;
  let ch = '';
  if (data.length > 1) {
    ch = mkChart([{ name: d.name, color: MC_COLORS[0], w: 2, data }], { h: 240, title: d.name, fmt: (v) => (jo ? `${mcNum(v / 10000)}조` : /^%/.test(d.unit) ? `${mcNum(v)}%` : mcNum(v)) });
    MK_CHARTS[MK_CHARTS.length - 1].fmt = (v) => mcVal(v, d.unit); // 눈금은 짧게, 마우스 값은 단위까지
  }
  return `<tr class="mc-x"><td colspan="6"><div class="mc-xb">
      ${opts.length ? `<div class="mk-seg" role="group" aria-label="기간">${[...opts, ['', '전체']].map(([k, l]) => `<button type="button" data-mc-rng="${k}" data-key="${esc(d.key)}" class="${k === cur ? 'on' : ''}">${l}</button>`).join('')}</div>` : ''}
      ${ch || '<p class="mc-p">추이 자료 없음</p>'}
      ${d.src ? `<p class="mc-foot">출처 ${mcLink(d.url, esc(d.src))}</p>` : ''}</div></td></tr>`;
}

/* ---------- 3. 견해 비교 ---------- */
function mcSplitHtml() {
  const l = mcS.data.flow.split; if (!l.length) return '';
  const side = (s) => `<div>${s.who.length ? `<b>${s.who.map(esc).join(', ')}</b>` : ''}<p>${esc(s.text) || MC_NA}</p></div>`;
  return `<h3 class="mc-h3">견해가 갈리는 주제</h3><div class="mc-split">${l.map((s) => `<div class="r"><div class="tp">${esc(s.topic)}</div>${side(s.a)}${side(s.b)}</div>`).join('')}</div>`;
}
function mcViewsHtml() {
  const vs = mcS.data.views, split = mcSplitHtml(); if (!vs.some((v) => v.topics.length)) return split || mcWait;
  const has = new Set(vs.flatMap((v) => v.topics.map((t) => t.topic))), known = MC_TOPICS.flatMap((g) => g[2]), rest = [...has].filter((t) => !known.includes(t));
  const gs = [...MC_TOPICS, ...(rest.length ? [['etc', '그 밖', rest]] : [])].map(([k, l, t]) => [k, l, t.filter((x) => has.has(x))]).filter((g) => g[2].length);
  const g = gs.find((x) => x[0] === mcS.f.topic) || gs[0], ppl = vs.filter((v) => v.topics.some((t) => g[2].includes(t.topic)));
  const cell = (v, tp) => {
    const ts = v.topics.filter((t) => t.topic === tp);
    return `<td data-h="${esc(tp)}"${ts.length ? '' : ' class="none"'}>${ts.map((t) => { const inn = `<span class="mc-vh">${mcStance(t.stance)}${t.when ? `<i>${esc(t.when)}</i>` : ''}</span><span class="tx">${esc(t.text)}</span>${t.url ? `<span class="go">${mcSay(t)}</span>` : ''}`; return t.url ? `<a class="mc-vc" href="${esc(t.url)}" target="_blank" rel="noopener noreferrer">${inn}</a>` : `<div class="mc-vc">${inn}</div>`; }).join('') || MC_NA}</td>`;
  };
  const late = vs.flatMap((v) => v.latest.map((l) => ({ ...l, who: v.who }))).sort((a, b) => b.date.localeCompare(a.date));
  return `${split}${split ? '<h3 class="mc-h3">사람별 견해</h3>' : ''}${gs.length > 1 ? mcTabs('mc-topic', gs.map(([k, l]) => [k, l]), g[0], '주제') : ''}
    <table class="mc-t mc-views"><thead><tr><th class="nm">사람</th>${g[2].map((t) => `<th>${esc(t)}</th>`).join('')}</tr></thead><tbody>${ppl.map((v) => `<tr class="mc-r">
      <td class="nm">${mcLink(v.url, esc(v.who), 'mc-b')}<small>${[esc(v.where), mcDt(v.asof)].filter(Boolean).map((x) => `<span>${x}</span>`).join('')}</small>${v.head ? `<p>${esc(v.head)}</p>` : ''}</td>${g[2].map((t) => cell(v, t)).join('')}</tr>`).join('')}</tbody></table>
    ${late.length ? `<h3 class="mc-h3">최근 영상과 글</h3><table class="mc-t mc-late"><thead><tr><th class="v">날짜</th><th class="w">사람</th><th>제목</th></tr></thead><tbody>${moreList('mc-late', late, (l) => `<tr class="mc-r"><td class="v">${mcDt(l.date) || MC_NA}</td><td class="w">${esc(l.who)}</td><td class="tt">${mcLink(l.url, esc(l.title))}</td></tr>`, { n: 6, tr: 3 })}</tbody></table>` : ''}`;
}

/* ---------- 4. 기관 전망 ---------- */
const mcMid = (l) => { const s = [...l].sort((a, b) => a - b), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
// 한 해의 값 목록 [{org, lo, hi, v}]. 값 없이 범위로만 낸 곳은 가운데 값을 대표값으로(값이 있으면 그 기관 안의 시나리오 범위는 세지 않음)
function mcYear(list, y) {
  return list.map((o) => { const v = o[y], band = v == null && y === 'y27' && o.low != null && o.high != null; return v == null && !band ? null : { org: o.org, v: band ? (o.low + o.high) / 2 : v, lo: band ? o.low : v, hi: band ? o.high : v, band }; }).filter(Boolean);
}
// 범위 그림: 가장 낮은 곳, 중간값, 가장 높은 곳과 기관마다 점 하나
function mcRange(label, pts, dom, unit) {
  if (pts.length < 2) return '';
  const lo = pts.reduce((a, b) => (b.lo < a.lo ? b : a)), hi = pts.reduce((a, b) => (b.hi > a.hi ? b : a)), mid = mcMid(pts.map((p) => p.v)), x = (v) => ((v - dom[0]) / (dom[1] - dom[0] || 1)) * 100;
  if (lo.lo === hi.hi) return `<div class="mc-rg"><h4>${label}<span>${pts.length}곳</span></h4><div class="mc-rg3"><div><small>모두 같음</small><strong>${esc(mcVal(lo.lo, unit))}</strong></div></div></div>`;
  const tie = (k, w) => { const n = pts.filter((p) => p[k] === w[k]); return `${esc(w.org)}${n.length > 1 ? ` 외 ${n.length - 1}` : ''}`; };
  const seen = [], dots = [...pts].sort((a, b) => a.v - b.v).map((p) => { const px = x(p.v); let lv = 0; while (seen.some((s) => s[1] === lv && Math.abs(s[0] - px) < 2.4)) lv += 1; seen.push([px, lv]); return { p, px, lv }; });
  const top = Math.min(6, Math.max(...dots.map((d) => d.lv)));
  return `<div class="mc-rg"><h4>${label}<span>${pts.length}곳</span></h4>
    <div class="mc-rg3"><div><small>가장 낮은 곳</small><strong>${esc(mcVal(lo.lo, unit))}</strong><span>${tie('lo', lo)}</span></div><div><small>중간값</small><strong>${esc(mcVal(+mid.toFixed(3), unit))}</strong></div><div><small>가장 높은 곳</small><strong>${esc(mcVal(hi.hi, unit))}</strong><span>${tie('hi', hi)}</span></div></div>
    <div class="mc-strip" style="height:${32 + top * 12}px" role="img" aria-label="${esc(`${label} 전망 ${pts.length}곳, ${mcVal(lo.lo, unit)}에서 ${mcVal(hi.hi, unit)}, 중간값 ${mcVal(+mid.toFixed(3), unit)}`)}">
      <i class="ax"></i><i class="sp" style="left:${x(lo.lo).toFixed(1)}%;width:${(x(hi.hi) - x(lo.lo)).toFixed(1)}%"></i><i class="md" style="left:${x(mid).toFixed(1)}%"></i>
      ${dots.map(({ p, px, lv }) => `<b style="left:${px.toFixed(1)}%;bottom:${8 + Math.min(lv, 6) * 12}px" data-tip="${esc(`${p.org} ${p.band ? mcBand(p.lo, p.hi, unit) : mcVal(p.v, unit)}`)}"></b>`).join('')}<em class="tip" hidden></em></div></div>`;
}
function mcOutHtml() {
  const all = mcS.data.outs; if (!all.length) return mcWait;
  const has = mcUniq(all.map((o) => o.item)), known = MC_ITEMS.flatMap((r) => r[2].map((i) => i[0])), rest = has.filter((i) => !known.includes(i));
  const rs = [...MC_ITEMS, ...(rest.length ? [['etc', '그 밖', rest.map((i) => [i, i])]] : [])].map(([k, l, it]) => [k, l, it.filter((i) => has.includes(i[0]))]).filter((r) => r[2].length);
  if (!has.includes(mcS.f.item)) mcS.f.item = rs[0][2][0][0];
  const r = rs.find((x) => x[2].some((i) => i[0] === mcS.f.item));
  const latest = new Map(); // 같은 기관이 같은 기준으로 여러 번 냈으면 가장 최근 것만
  all.filter((o) => o.item === mcS.f.item).forEach((o) => { const k = `${o.org}|${o.basis}`, p = latest.get(k); if (!p || o.date > p.date) latest.set(k, o); });
  // 기준(연평균과 연말, PCE와 CPI)이 둘 이상이면 중간값이 섞이지 않게 기준마다 따로. 많이 낸 기준부터
  const cnt = {}; latest.forEach((o) => { cnt[o.basis] = (cnt[o.basis] || 0) + 1; });
  const bases = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a] || a.localeCompare(b, 'ko')), many = bases.length > 1;
  const kd = (o) => { const i = MC_KINDS.indexOf(o.kind); return i < 0 ? 9 : i; }, list = [...latest.values()].sort((a, b) => bases.indexOf(a.basis) - bases.indexOf(b.basis) || kd(a) - kd(b) || b.date.localeCompare(a.date) || a.org.localeCompare(b.org, 'ko'));
  const unit = list.find((o) => o.unit)?.unit || '', a = mcYear(list, 'y26'), b = mcYear(list, 'y27'), ext = [...a, ...b].flatMap((p) => [p.lo, p.hi]);
  const lo = Math.min(...ext), hi = Math.max(...ext), padv = (hi - lo || Math.abs(hi) * 0.1 || 1) * 0.06, dom = [lo - padv, hi + padv];
  const rg = bases.map((s) => { const l = list.filter((o) => o.basis === s), n = many && s ? ` ${esc(s)}` : ''; return [mcRange(`2026년${n}`, mcYear(l, 'y26'), dom, unit), mcRange(`2027년${n}`, mcYear(l, 'y27'), dom, unit)]; }).filter((p) => p[0] || p[1]);
  const y26 = rg.some((p) => p[0]), y27 = rg.some((p) => p[1]), two = (y26 && y27) || rg.length > 1, gap = '<div class="mc-rg gap"></div>';
  const row = (o) => {
    const now = o.y27 ?? o.y26, [t, c] = mcDiff(now, o.prev, o.unit, true), band = o.low != null && o.high != null ? mcBand(o.low, o.high, o.unit) : '';
    return `<tr class="mc-r"><td class="nm"><b>${esc(o.org)}</b>${o.basis ? `<i>${esc(o.basis)}</i>` : ''}${o.kind ? `<small>${esc(o.kind)}</small>` : ''}</td>
      ${a.length ? `<td class="v" data-h="2026년">${o.y26 != null ? esc(mcVal(o.y26, o.unit)) : MC_NA}</td>` : ''}
      <td class="v" data-h="2027년">${o.y27 != null ? `<strong>${esc(mcVal(o.y27, o.unit))}</strong>${band ? `<small>${esc(band)}</small>` : ''}` : band ? `<strong>${esc(band)}</strong>` : MC_NA}</td>
      <td class="v" data-h="직전 전망">${o.prev != null ? `${esc(mcVal(o.prev, o.unit))}<small>${mcDt(o.prevAt)}</small>` : MC_NA}</td>
      <td class="v" data-h="변화">${t ? `<span class="${c}">${esc(t)}</span>` : MC_NA}</td>
      <td class="v" data-h="발표일">${mcDt(o.date) || MC_NA}</td>
      <td class="tt">${o.title || o.url ? mcLink(o.url, esc(o.title || '원문')) : ''}${o.note ? `<small>${esc(o.note)}</small>` : ''}</td></tr>`;
  };
  return `<div class="sub-row mc-sr">${mcTabs('mc-reg', rs.map(([k, l]) => [k, l]), r[0], '나라와 시장')}${r[2].length > 1 ? `<div class="seg" role="group" aria-label="항목">${r[2].map(([k, l]) => `<button type="button" data-mc-item="${esc(k)}" class="${k === mcS.f.item ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>` : ''}</div>
    ${rg.length ? `<div class="mc-rgs${two ? ' two' : ''}">${rg.map((p) => (y26 && y27 ? p.map((h) => h || gap).join('') : p.join(''))).join('')}</div>` : ''}
    <table class="mc-t mc-out" style="--c:${a.length ? 5 : 4}"><thead><tr><th class="nm">기관</th>${a.length ? '<th class="v">2026년</th>' : ''}<th class="v">2027년</th><th class="v">직전 전망</th><th class="v">변화</th><th class="v">발표일</th><th>자료</th></tr></thead><tbody>${list.map(row).join('')}</tbody></table>`;
}

/* ---------- 5. 주장 검증 ---------- */
// 주장 검증 그림: 선은 mkChart(날짜 축이 아니면 순서 축), 막대는 mcBars
function mcChart(c) {
  const x = c.x.map((v) => (v == null ? '' : String(v))), unit = mcStr(c.unit), ser = mcArr(c.series).slice(0, 4).map((s, i) => ({ name: mcStr(s.name), color: MC_COLORS[i], d: (Array.isArray(s.data) ? s.data : []).map(mcN) })).filter((s) => s.d.some((v) => v != null));
  if (!ser.length) return '';
  const leg = ser.length > 1 ? `<div class="mk-legend">${ser.map((s) => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('')}</div>` : ser[0].name ? `<p class="mc-ct">${esc(ser[0].name)}</p>` : '';
  if (c.type === 'bar') return `<div class="mc-ch">${leg}${mcBars(x, ser, unit)}</div>`;
  const ds = x.map((v) => (/^\d{4}(-\d{2}){0,2}$/.test(v) ? Date.parse(`${v}${v.length === 4 ? '-01-01' : v.length === 7 ? '-01' : ''}T00:00:00Z`) : NaN)), day = ds.every(Number.isFinite), mon = x.every((v) => v.length < 10);
  const st = Math.max(1, Math.ceil(x.length / 6)), o = day ? {} : { ticks: x.map((l, i) => ({ t: i, l: esc(l) })).filter((_, i) => i % st === 0), xfmt: (t) => x[Math.round(t)] || '' };
  const html = mkChart(ser.map((s) => ({ name: s.name || '값', color: s.color, w: 2, freq: mon ? 'M' : 'D', data: s.d.map((v, i) => ({ t: day ? ds[i] : i, v })).filter((p) => p.v != null) })), { h: 240, fmt: (v) => `${mcNum(v)}${/^%/.test(unit) ? unit : ''}`, ref: ser.some((s) => s.d.some((v) => v < 0)) ? 0 : undefined, ...o });
  MK_CHARTS[MK_CHARTS.length - 1].fmt = (v) => mcVal(v, unit);
  return `<div class="mc-ch">${leg}${html}</div>`;
}
// 막대: 0을 기준으로 위아래. 막대가 여덟 개 이하면 값을 적고, 많으면 위아래 끝 눈금만. 해와 달 이름은 띄엄띄엄 한 줄로
function mcBars(x, ser, unit) {
  const vs = ser.flatMap((s) => s.d).filter((v) => v != null), hi = Math.max(0, ...vs), lo = Math.min(0, ...vs), sp = hi - lo || 1, up = (hi / sp) * 100, few = x.length * ser.length <= 8;
  const tm = x.every((v) => /^\d{4}(-\d{2}){0,2}$/.test(v)), st = x.length > 9 ? Math.ceil(x.length / 7) : 1, lb = (l) => esc(tm && l.length > 4 ? mcDt(l) : l);
  return `<div class="mc-bars${lo < 0 ? ' neg' : ''}${few ? '' : ' ax'}" style="--n:${x.length}"><div class="pl"><i class="z" style="top:${up.toFixed(1)}%"></i>${few ? '' : `${hi ? `<u style="top:0">${esc(mcVal(hi, unit))}</u>` : ''}${lo ? `<u style="top:100%">${esc(mcVal(lo, unit))}</u>` : ''}`}${x.map((l, i) => `<div class="g">${ser.map((s) => { const v = s.d[i]; if (v == null) return '<span></span>'; const h = (Math.abs(v) / sp) * 100, t = mcVal(v, unit); return `<span title="${esc(`${tm && l.length > 4 ? mcDt(l) : l}${s.name ? ` ${s.name}` : ''} ${t}`)}"><b class="${v < 0 ? 'm' : ''}" style="background:${s.color};height:${h.toFixed(1)}%;${v < 0 ? `top:${up.toFixed(1)}%` : `bottom:${(100 - up).toFixed(1)}%`}">${few ? `<em>${esc(t)}</em>` : ''}</b></span>`; }).join('')}</div>`).join('')}</div>
    <div class="xl${tm || st > 1 ? ' tm' : ''}">${x.map((l, i) => `<span>${i % st ? '' : lb(l)}</span>`).join('')}</div></div>`;
}
function mcClaimMore(c) {
  const cell = (v) => (typeof v === 'number' ? mcNum(v) : esc(mcStr(v)) || '-'), n = c.table ? c.table.head.length : 0;
  const tbl = c.table ? `<div class="mk-scroll"><table class="mc-t mc-st2" style="min-width:${120 + (n - 1) * 88}px"><thead><tr>${c.table.head.map((h) => `<th>${esc(mcStr(h))}</th>`).join('')}</tr></thead><tbody>${c.table.rows.filter(Array.isArray).map((r) => `<tr>${Array.from({ length: n }, (_, i) => `<td>${cell(r[i])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '';
  const ch = c.chart ? mcChart(c.chart) : '', line = (h, t) => (t ? `<dt>${h}</dt><dd>${t}</dd>` : '');
  return `<tr class="mc-x"><td colspan="3"><div class="mc-xb">
      <div class="mc-vd">${mcChip(MC_VERDICTS, c.verdict)}<p>${esc(c.result)}</p></div>${c.title ? `<p class="mc-ct">원래 주장: ${esc(c.claim)}</p>` : ''}
      ${tbl || ch ? `<div class="mc-two${tbl && ch && n < 6 ? ' two' : ''}">${ch}${tbl}</div>` : ''}
      <dl class="mc-dl">${line('방법', esc(c.method))}${line('한계', esc(c.caveat))}${line('출처', c.src.map((s) => mcLink(s.url, esc(s.title || s.url))).join(''))}${line('발언', c.url ? mcLink(c.url, mcSay(c)) : '')}</dl>
      <button type="button" class="btn sm" data-mc-copy="claims/${esc(encodeURIComponent(c.id))}">${ico('link', 'sm')}이 주장 링크 복사</button></div></td></tr>`;
}
function mcClaimsHtml() {
  const all = mcS.data.claims; if (!all.length) return mcWait;
  const ppl = mcUniq(all.map((c) => c.who)); if (!ppl.includes(mcS.f.cwho)) mcS.f.cwho = '';
  const base = all.filter((c) => !mcS.f.cwho || c.who === mcS.f.cwho), vs = MC_VERDICTS.map(([k]) => [k, k, base.filter((c) => c.verdict === k).length]).filter((v) => v[2]);
  if (!vs.some((v) => v[0] === mcS.f.verdict)) mcS.f.verdict = '';
  const list = base.filter((c) => !mcS.f.verdict || c.verdict === mcS.f.verdict);
  const row = (c) => {
    const open = mcS.open.has(`c:${c.id}`);
    return `<tr class="mc-r can${open ? ' open' : ''}" data-mc-row="c:${esc(c.id)}"><td class="cl"><b>${esc(c.title || c.claim)}</b></td><td class="w">${esc(c.who)}<small>${mcDt(c.date)}</small></td><td class="x">${mcTog(open, '확인 내용')}</td></tr>${open ? mcClaimMore(c) : ''}`;
  };
  return `<div class="sub-row mc-sr">${mcTabs('mc-ver', [['', '전체', base.length], ...vs], mcS.f.verdict, '판정')}${mcSel('mc-cwho', ppl, mcS.f.cwho, '주장한 사람')}</div>
    <table class="mc-t mc-claims"><thead><tr><th>주장</th><th class="w">누가</th><th class="x"></th></tr></thead><tbody>${moreList('mc-claims', list, row, { n: 20, tr: 3, sig: `${mcS.f.verdict}|${mcS.f.cwho}`, focus: mcS.want ? (c) => c.id === mcS.want : undefined })}</tbody></table>`;
}

/* ---------- 6. 전망 장부 ---------- */
// 사람별 적중: 장부의 판정 건수와 자료에 든 지난 채점(record)
function mcScoreHtml() {
  const { calls, views } = mcS.data, ppl = mcUniq([...views.map((v) => v.who), ...calls.map((c) => c.who)]);
  const rows = ppl.map((w) => { const l = calls.filter((c) => c.who === w), rec = views.find((v) => v.who === w)?.rec; return { w, n: Object.fromEntries(MC_STATUS.map(([k]) => [k, l.filter((c) => c.status === k).length])), all: l.length, rec: rec && (rec.n || rec.note) ? rec : null }; }).filter((r) => r.all || r.rec);
  if (!rows.length) return '';
  const hasRec = rows.some((r) => r.rec), n = (v) => (v ? v.toLocaleString('ko-KR') : MC_NA);
  return `<h3 class="mc-h3">사람별 적중</h3><table class="mc-t mc-score"><thead><tr><th class="nm">사람</th><th class="v">맞음</th><th class="v">일부 맞음</th><th class="v">틀림</th><th class="v">열림</th>${hasRec ? '<th>지난 채점</th>' : ''}</tr></thead><tbody>${rows.map((r) => `<tr class="mc-r"><td class="nm"><b>${esc(r.w)}</b></td>${['맞음', '일부 맞음', '틀림', '열림'].map((k) => `<td class="v" data-h="${k}">${n(r.n[k])}</td>`).join('')}${hasRec ? `<td class="tt" data-h="지난 채점">${r.rec ? `${r.rec.n ? `<span>${r.rec.n.toLocaleString('ko-KR')}건${r.rec.rate != null ? ` 적중률 ${mcNum(r.rec.rate)}%` : ''}</span>` : ''}${r.rec.note ? `<small>${mcLink(r.rec.url, esc(r.rec.note))}</small>` : ''}` : '<span class="mk-dim">채점 기록 없음</span>'}</td>` : ''}</tr>`).join('')}</tbody></table>`;
}
function mcCallsHtml() {
  const all = mcS.data.calls, score = mcScoreHtml(); if (!all.length) return score || mcWait;
  const ppl = mcUniq(all.map((c) => c.who)); if (!ppl.includes(mcS.f.lwho)) mcS.f.lwho = '';
  const base = all.filter((c) => !mcS.f.lwho || c.who === mcS.f.lwho), st = MC_STATUS.map(([k]) => [k, k, base.filter((c) => c.status === k).length]);
  const f = mcS.f.status, closed = f && f !== '열림';
  const list = base.filter((c) => !f || c.status === f).sort((a, b) => (closed ? (b.by || '').localeCompare(a.by || '') : (a.by || '9').localeCompare(b.by || '9')));
  const row = (c) => `<tr class="mc-r"><td class="v" data-h="확인">${c.by ? `${mcDt(c.by)}<small${c.status === '열림' && mcLeft(c.by) < 0 ? ' class="late"' : ''}>${c.status === '열림' ? mcDd(c.by) : ''}</small>` : MC_NA}</td>
      <td class="cl">${mcLink(c.url, esc(c.text), 'mc-b')}${c.how ? `<small>확인 방법: ${esc(c.how)}</small>` : ''}${c.note ? `<small>${esc(c.note)}</small>` : ''}</td><td class="w">${esc(c.who)}<small>${mcDt(c.date)}</small></td><td class="ch">${mcChip(MC_STATUS, c.status)}</td></tr>`;
  return `${score}<h3 class="mc-h3">전망 목록</h3><div class="sub-row mc-sr">${mcTabs('mc-stat', [...st, ['', '전체', base.length]], f, '상태')}${mcSel('mc-lwho', ppl, mcS.f.lwho, '전망한 사람')}</div>
    ${list.length ? `<table class="mc-t mc-calls"><thead><tr><th class="v">확인 날짜</th><th>전망</th><th class="w">누가</th><th class="ch">상태</th></tr></thead><tbody>${moreList('mc-calls', list, row, { n: 15, tr: 4, sig: `${f}|${mcS.f.lwho}` })}</tbody></table>` : '<div class="empty">해당하는 전망 없음</div>'}`;
}

/* ---------- 7. 앞으로 볼 날짜 ---------- */
function mcCalHtml() {
  const t = mcToday(), l = mcS.data.cal.filter((c) => c.date >= t); if (!l.length) return mcWait;
  return `<table class="mc-t mc-cal"><thead><tr><th class="v">날짜</th><th>볼 것</th><th class="w">언급한 사람</th></tr></thead><tbody>${moreList('mc-cal', l, (c) => `<tr class="mc-r"><td class="v">${mcDt(c.date)} ${mcWd(c.date)}<small>${mcDd(c.date)}</small></td><td class="cl">${mcLink(c.url, esc(c.text))}</td><td class="w${c.who.length ? '' : ' none'}">${c.who.map(esc).join(', ') || MC_NA}</td></tr>`, { n: 15, tr: 3 })}</tbody></table>`;
}

/* ---------- 그리기와 이동 ---------- */
const MC_DRAW = { sum: mcSumHtml, flow: mcFlowHtml, dash: mcDashHtml, views: mcViewsHtml, outlooks: mcOutHtml, claims: mcClaimsHtml, calls: mcCallsHtml, calendar: mcCalHtml };
// 구역 하나를 다시 그린다. 자료가 뜻밖의 꼴이라 그리다 멈춰도 그 구역만 '준비 중'
function mcPaint(k) {
  const el = mcS.host?.querySelector(`#mc-${k} .mc-b0`); if (!el) return;
  const fk = typeof focKeep === 'function' ? focKeep(el) : null;
  let html; try { html = MC_DRAW[k](); } catch (e) { console.warn('macro', k, e); html = mcWait; }
  el.innerHTML = html; mkChartHover(el); el.querySelectorAll('.deal-sub').forEach(segFit);
  if (fk) focBack(el, fk);
  mcSave();
}
const mcHash = (k) => `#market/macro${k === mcFirst() ? '' : `/${k}`}`;
// 보고 있는 구역을 단추 줄과 주소에 남긴다(새로 고쳐도, 링크를 보내도 그 구역)
function mcMark(k, rest) {
  const h = mcS.host; if (!h || !h.isConnected) return;
  if (k !== mcS.sec || rest) {
    mcS.sec = k; const nav = h.querySelector('.mc-nav');
    nav.querySelectorAll('a').forEach((a) => { const on = a.dataset.mcGo === k; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    segFit(nav);
  }
  const to = `${mcHash(k)}${rest ? `/${rest}` : ''}`;
  if (location.hash !== to && /^#market\/macro(\/|$)/.test(location.hash)) { history.replaceState(history.state, '', to); hRoute = route(); }
}
function mcGo(k, rest) {
  const el = mcS.host?.querySelector(`#mc-${k}`), sc = el?.closest('.scroll'); if (!el || !sc) return;
  const row = rest ? [...el.querySelectorAll('[data-mc-row]')].find((r) => r.dataset.mcRow === `c:${rest}`) : null, bar = mcS.host.querySelector('.mc-bar').offsetHeight;
  mcS.hold = Date.now() + 200; // 옮기는 동안의 스크롤 알림은 넘긴다
  if (k === mcFirst()) sc.scrollTop = 0; else sc.scrollTop += (row || el).getBoundingClientRect().top - sc.getBoundingClientRect().top - bar - 8;
  mcMark(k, row ? encodeURIComponent(rest) : '');
}
// 스크롤 위치로 지금 구역을 정한다. 맨 아래에 닿으면 마지막 구역
function mcSpy(sc) {
  let q = 0;
  sc.addEventListener('scroll', () => {
    if (q) return;
    q = requestAnimationFrame(() => {
      q = 0; const h = mcS.host; if (!h || !h.isConnected || !h.querySelector('.mc-nav') || Date.now() < mcS.hold) return;
      const line = sc.getBoundingClientRect().top + h.querySelector('.mc-bar').offsetHeight + 80; const secs = mcSecs(); let cur = secs[0][0];
      secs.forEach(([k]) => { const e = h.querySelector(`#mc-${k}`); if (e && e.getBoundingClientRect().top <= line) cur = k; });
      if (sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 2 && sc.scrollTop > 0) cur = secs[secs.length - 1][0];
      if (cur !== mcS.sec) mcMark(cur);
    });
  }, { passive: true });
}
async function mcCopy(path) {
  try { await navigator.clipboard.writeText(`${location.origin}${location.pathname}${path}`); toast('링크를 복사했습니다'); } catch { toast('링크를 복사하지 못했습니다', { error: true }); }
}
// 지표와 주장 줄 펼치고 접기. 표를 다시 그리지 않고 아래 줄만 넣고 뺀다
function mcToggle(tr) {
  const id = tr.dataset.mcRow, open = !mcS.open.has(id), key = id.slice(2);
  if (open) mcS.open.add(id); else mcS.open.delete(id);
  tr.classList.toggle('open', open); tr.querySelector('.mc-tog')?.setAttribute('aria-expanded', String(open));
  if (tr.nextElementSibling?.classList.contains('mc-x')) tr.nextElementSibling.remove();
  if (open) {
    const x = id[0] === 'd' ? mcS.data.dash.find((d) => d.key === key) : mcS.data.claims.find((c) => c.id === key);
    if (x) { tr.insertAdjacentHTML('afterend', id[0] === 'd' ? mcDashMore(x) : mcClaimMore(x)); mkChartHover(tr.nextElementSibling); }
  }
  mcSave();
}
function mcBind(root) {
  const pick = { mcGrp: ['grp', 'dash'], mcTopic: ['topic', 'views'], mcItem: ['item', 'outlooks'], mcVer: ['verdict', 'claims'], mcStat: ['status', 'calls'] };
  root.addEventListener('click', (e) => {
    const go = e.target.closest('[data-mc-go]');
    if (go) { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); mcGo(go.dataset.mcGo); return; }
    const ac = e.target.closest('[data-mc-ac]');
    if (ac) {
      const id = ac.dataset.mcAc, open = !mcS.open.has(id); if (open) mcS.open.add(id); else mcS.open.delete(id);
      ac.setAttribute('aria-expanded', String(open)); ac.parentElement.classList.toggle('open', open); ac.nextElementSibling.hidden = !open; mcSave(); return;
    }
    const jump = e.target.closest('[data-mc-claim], [data-mc-cwho], [data-mc-num]');
    if (jump) {
      if (e.ctrlKey || e.metaKey || e.shiftKey || String(getSelection())) return; e.preventDefault();
      const d = jump.dataset;
      if (d.mcNum) { mcS.f.item = d.mcNum; mcPaint('outlooks'); mcGo('outlooks'); return; }
      mcS.f.verdict = ''; mcS.f.cwho = d.mcCwho || ''; if (d.mcClaim) { mcS.want = d.mcClaim; mcS.open.add(`c:${d.mcClaim}`); }
      mcPaint('claims'); mcS.want = ''; mcGo('claims', d.mcClaim || ''); return;
    }
    const cp = e.target.closest('[data-mc-copy]'); if (cp) { mcCopy(cp.dataset.mcCopy ? `#market/macro/${cp.dataset.mcCopy}` : mcHash(mcS.sec)); return; }
    const b = e.target.closest('button');
    if (b) {
      const k = Object.keys(pick).find((x) => x in b.dataset);
      if (k) { mcS.f[pick[k][0]] = b.dataset[k]; mcPaint(pick[k][1]); return; }
      if ('mcReg' in b.dataset) { const r = MC_ITEMS.find((x) => x[0] === b.dataset.mcReg), has = (i) => mcS.data.outs.some((o) => o.item === i); mcS.f.item = r ? r[2].map((i) => i[0]).find(has) : mcS.data.outs.map((o) => o.item).find((i) => !MC_ITEMS.some((x) => x[2].some((y) => y[0] === i))); mcPaint('outlooks'); return; }
      if ('mcRng' in b.dataset) {
        const d = mcS.data.dash.find((x) => x.key === b.dataset.key), x = b.closest('.mc-x'), tr = x?.previousElementSibling; if (!d || !tr) return;
        mcS.rng[d.key] = b.dataset.mcRng; x.remove(); tr.insertAdjacentHTML('afterend', mcDashMore(d)); mkChartHover(tr.nextElementSibling);
        tr.nextElementSibling.querySelector(`[data-mc-rng="${mcS.rng[d.key]}"]`)?.focus({ preventScroll: true }); return;
      }
    }
    if (e.target.closest('a, select, input, .mc-x') || (b && !b.classList.contains('mc-tog'))) return;
    const tr = e.target.closest('[data-mc-row]'); if (tr && !String(getSelection())) mcToggle(tr);
  });
  root.addEventListener('change', (e) => { const k = { 'mc-cwho': ['cwho', 'claims'], 'mc-lwho': ['lwho', 'calls'] }[e.target.id]; if (k) { mcS.f[k[0]] = e.target.value; mcPaint(k[1]); } });
  // 범위 그림의 점: 마우스나 손가락이 가장 가까운 기관 이름과 값
  root.addEventListener('pointermove', (e) => {
    const s = e.target.closest?.('.mc-strip'); if (!s) return;
    const r = s.getBoundingClientRect(), tip = s.querySelector('.tip'); let best = null, bd = 1e9;
    s.querySelectorAll('b').forEach((d) => { const q = d.getBoundingClientRect(), dd = Math.hypot(q.left + 6 - e.clientX, q.top + 6 - e.clientY); if (dd < bd) { bd = dd; best = d; } });
    s.querySelectorAll('b.on').forEach((d) => d.classList.remove('on')); if (!best || bd > 60) { tip.hidden = true; return; }
    best.classList.add('on'); tip.hidden = false; tip.textContent = best.dataset.tip; const px = (parseFloat(best.style.left) / 100) * r.width; tip.style.left = `${Math.min(Math.max(px, tip.offsetWidth / 2), r.width - tip.offsetWidth / 2)}px`;
  });
  root.addEventListener('pointerout', (e) => { const s = e.target.closest?.('.mc-strip'); if (s && !s.contains(e.relatedTarget)) { s.querySelector('.tip').hidden = true; s.querySelectorAll('b.on').forEach((d) => d.classList.remove('on')); } });
}
// 시장동향 › 매크로 진입(market.js renderMarket). 주소에 구역이 있으면 그 구역으로
async function renderMacro(host) {
  mcS.host = host; mcS.sec = ''; mcS.want = '';
  const m = /^market\/macro(?:\/(\w+))?(?:\/(.+))?$/.exec(route()) || [];
  let id = ''; try { id = m[1] === 'claims' && m[2] ? decodeURIComponent(m[2]) : ''; } catch { /* 깨진 주소는 구역까지만 */ }
  try { await mcLoad(); } catch (e) { mcS.err = e.message || '자료를 읽지 못했습니다'; }
  if (mcS.host !== host || !host.isConnected || !/^market\/macro(\/|$)/.test(route())) return;
  if (mcS.err || !mcS.data) { host.innerHTML = `<section class="card"><div class="empty">${mcS.err ? esc(mcS.err) : '자료 준비 중입니다.'}</div></section>`; return; }
  const secs = mcSecs(), sec = secs.some(([k]) => k === m[1]) ? m[1] : mcFirst();
  if (id && mcS.data.claims.some((c) => c.id === id)) { mcS.want = id; mcS.f.verdict = ''; mcS.f.cwho = ''; mcS.open.add(`c:${id}`); } else id = '';
  const t = new Date(mcS.data.upd), u = $('#mk-upd'); if (u && mcS.data.upd && !isNaN(t)) u.textContent = `${t.getMonth() + 1}/${t.getDate()} ${pad(t.getHours())}:${pad(t.getMinutes())} 업데이트`;
  host.innerHTML = `<div class="mc" id="mc-root"><div class="mc-bar"><nav class="mc-nav" aria-label="매크로 구역">${secs.map(([k, , s]) => `<a href="${mcHash(k)}" data-mc-go="${k}">${s}</a>`).join('')}</nav><button type="button" class="btn ghost sm mc-copy" data-mc-copy="" title="지금 보는 구역을 바로 여는 링크">${ico('link', 'sm')}<span>링크 복사</span></button></div>
    ${secs.map(([k, l]) => `<section class="card mc-sec" id="mc-${k}" aria-label="${l}"><div class="card-head"><h2>${l}</h2>${mcOld(k)}</div><div class="mc-b0"></div></section>`).join('')}</div>`;
  mcBind(host.querySelector('#mc-root'));
  secs.forEach(([k]) => mcPaint(k));
  mcS.want = '';
  const sc = host.closest('.scroll'); if (sc && !sc.dataset.mcSpy) { sc.dataset.mcSpy = '1'; mcSpy(sc); }
  if (sec === mcFirst()) mcMark(sec); else mcGo(sec, id);
}

/* ---------- 화면 설명(ⓘ) ---------- */
TAB_INFO['market/macro'] = {
  title: '매크로',
  rows: [
    ['무엇인가', [
      '공개 통계와 시장 해설, 기관 전망을 한 화면에 모은 자료입니다. 숫자마다 기준일과 출처가 있습니다.',
      '견해와 전망은 말한 사람과 기관의 것입니다. 회사 의견이나 투자 권유가 아닙니다.',
    ]],
    ['요약', ['해설자와 기관이 말한 것을 묶은 자료입니다. 2027년 숫자는 기관 전망 구역의 중간값과 같습니다.', '전망이나 주장을 누르면 그 근거가 과거 데이터에서도 맞았는지 나옵니다. 전망 자체가 맞았는지는 날짜가 지난 뒤 전망 장부에서 채점합니다.']],
    ['지표', '변화는 직전 값과의 차이입니다. 비율과 금리는 %p, 지수와 가격은 %로 적습니다. 오르면 빨강, 내리면 파랑입니다.'],
    ['견해 비교', '상승, 중립, 하락, 혼조는 그 주제가 움직이는 방향입니다. 금리는 오르면 상승, 유동성은 늘어나면 상승입니다.'],
    ['기관 전망', ['기관마다 가장 최근 전망 하나만 셉니다.', '연평균과 연말, PCE와 CPI처럼 기준이 다르면 중간값을 따로 냅니다.', '범위로만 낸 곳은 가운데 값으로 중간값에 넣었습니다.', '직전 전망은 같은 기관이 바로 앞에 낸 값입니다.']],
    ['주장 검증', '주장을 누르면 판정과 근거가 나옵니다. 공개된 시계열로 다시 계산해 맞음, 일부 맞음, 다름으로 나눴습니다. 자료를 구하지 못하면 확인 불가입니다.'],
    ['전망 장부', '확인 날짜가 지나면 결과를 맞춰 보고 맞음, 일부 맞음, 틀림으로 바꿉니다. 지난 채점은 예전 발언을 따로 채점한 기록입니다.'],
  ],
};
