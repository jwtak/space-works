/* 투자업무 › 시장동향 — 시장 동향 화면과 공모주 통계.
   데이터: OneDrive data/market.json(00. 대시보드\market\collect_market.py, 평일 09:03), data/ipo_stats.json(같은 폴더 ipo_stats.py).
   탭: #market = 시장 지표, #market/preipo = Pre-IPO(회수 시간 /time, 심사 현황 /review, 공모가 /price, 상장 후 주가 /after. 옛 주소 #market/ipo는 여기로 넘김), #market/pe = PE 동향(딜레이더 bids.json 집계 + 공표 통계), #market/ma = M&A 거래(ma.js), #market/exit = 회수 사례(exit.js, 인사이트 칸 #market/exit/insight), #market/vc = 벤처투자(vc.js), #market/lp = LP 동향(lp.js), #market/gov = 정부 발표(gov.js), #market/policy = 정책자금(policy.js), #market/macro = 매크로(macro.js, 구역 주소 #market/macro/<구역>). 차트는 인라인 SVG(라이브러리 없음).
   국내 관행대로 상승은 빨강, 하락은 파랑. */
const MK_TTL = 600000;
const mkS = { market: null, ipo: null, yesim: null, bids: null, at: 0, loading: null, tab: 'market', dd: 10, rate: 3, stock: 'KOSPI', sector: 'us', more: false, ipoMk: 'ALL', ipoQ: '', ipoAll: false, ipoVal: null, valQ: '', valAll: false, preSub: 'time', mezz: null };
const MK_VIEW = ['dd', 'rate', 'stock', 'sector', 'more', 'ipoMk', 'ipoQ', 'ipoAll', 'bandEra', 'valQ', 'valAll', 'preSub', 'lockGrp', 'lockFlt', 'mzBar', 'mzType', 'mzAll', 'mzInv', 'tlYr', 'tlGrp']; // 사용자가 고른 것: 새로 고침 뒤에도 그대로
Object.assign(mkS, viewGet('mk', {}));

function mkLoad(force) {
  if (!force && mkS.at && Date.now() - mkS.at < MK_TTL) return Promise.resolve();
  const read = async (rel) => { try { const r = await STORE.readText(rel); return r.text ? JSON.parse(r.text) : null; } catch { return null; } };
  mkS.loading ||= Promise.all([read('data/market.json'), read('data/ipo_stats.json'), read('data/yesim.json'), read('data/bids.json'), read('data/ipo_val.json'), read('data/mezz.json'), read('data/algo_track.json')])
    .then(([m, i, y, b, v, z, a]) => { mkS.algo = a; mkS.market = m; mkS.ipo = i; mkS.yesim = y; mkS.bids = b; mkS.ipoVal = v; mkS.mezz = z; mkS.at = Date.now(); })
    .finally(() => { mkS.loading = null; });
  return mkS.loading;
}

// ---------- 포맷 ----------
const mkNum = (n, d = 2) => (n == null || Number.isNaN(+n) ? '-' : Number(n).toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d }));
const mkCls = (v) => (v == null ? '' : v > 0 ? 'up' : v < 0 ? 'dn' : '');
const mkSigned = (v, d = 2) => (v == null ? '-' : `${v > 0 ? '+' : ''}${mkNum(v, d)}%`);
const mkPct = (v, d = 1) => `<span class="${mkCls(v)}">${mkSigned(v, d)}</span>`;
const mkWon = (v) => { if (v == null) return '-'; const a = Math.abs(v); return a >= 1e12 ? `${mkNum(v / 1e12, 1)}조` : a >= 1e8 ? `${mkNum(v / 1e8, 0)}억` : mkNum(v, 0); };
const mkUsd = (v) => (v == null ? '-' : v >= 1e12 ? `$${mkNum(v / 1e12, 2)}T` : v >= 1e9 ? `$${mkNum(v / 1e9, 0)}B` : `$${mkNum(v, 0)}`);
const mkDays = (d) => { if (d == null) return '-'; if (d < 60) return `${d}일`; const y = Math.floor(d / 365), m = Math.round((d % 365) / 30); return y === 0 ? `${Math.round(d / 30)}개월` : m > 0 ? `${y}년 ${m}개월` : `${y}년`; };
// 1년은 연환산이 총수익률과 같아 아래 줄을 빼고, 2년 이상만 '연 …'을 붙인다
const mkRet = (r, k) => (r ? `${mkPct(r.total, 2)}${r.annualized != null && k !== '1y' ? `<small>연 ${mkSigned(r.annualized)}</small>` : ''}` : '<span class="mk-dim">-</span>');
// 보조 수치: '·'로 잇지 않고 라벨이 붙은 작은 칸으로 [[라벨, 값 HTML], ...]
const mkKv = (pairs) => pairs.filter((p) => p && p[1] != null && p[1] !== '').map(([l, v]) => `<span class="mk-kv"><i>${esc(l)}</i>${v}</span>`).join('');
// 일부 종목만 기간이 찬 칸: 숫자 아래 'n건 기준' 줄 대신 마우스를 올리면. 전체의 90% 미만일 때만 점선 밑줄(거의 다 찬 칸까지 밑줄이면 표가 시끄럽다)
const mkPart = (html, n, all) => `<span class="${all && n / all >= 0.9 ? '' : 'mk-part'}" title="${n}건 기준">${html}</span>`;
const MK_SHORT = [['1m', '1개월'], ['3m', '3개월'], ['6m', '6개월']];
const MK_LONG = [['1y', '1년'], ['3y', '3년'], ['5y', '5년'], ['10y', '10년'], ['20y', '20년']];
const mkSeg = (key, opts, cur) => `<div class="mk-seg">${opts.map(([v, l]) => `<button type="button" data-mk-seg="${key}" data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
const mkSec = (title, right, body, cls = '') => `<section class="card mk-sec ${cls}"><div class="card-head"><h2>${title}</h2>${right || ''}</div><div class="mk-body">${body}</div></section>`;

// ---------- 시계열: 수집기는 {start, freq: M|W|D, values}만 보낸다 ----------
const MK_DAY = 86400000;
function mkTimes(s) {
  const n = s.values.length;
  if (s.freq === 'M') { const [y, m] = s.start.split('-').map(Number); return Array.from({ length: n }, (_, i) => Date.UTC(y + Math.floor((m - 1 + i) / 12), (m - 1 + i) % 12, 1)); }
  const t0 = Date.parse(`${s.start}T00:00:00Z`), step = s.freq === 'W' ? 7 * MK_DAY : MK_DAY;
  return Array.from({ length: n }, (_, i) => t0 + i * step);
}
function mkWindow(s, years) {
  if (!s?.values?.length) return [];
  const ts = mkTimes(s), from = years ? ts[ts.length - 1] - years * 365.25 * MK_DAY : -Infinity;
  return ts.map((t, i) => ({ t, v: s.values[i] })).filter((p) => p.t >= from && p.v != null);
}
const mkNice = (raw) => { const p = 10 ** Math.floor(Math.log10(raw)), f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; };
function mkTicks(t0, t1) {
  const span = (t1 - t0) / (365.25 * MK_DAY), out = [];
  if (span >= 3) {
    const st = Math.max(1, Math.ceil(span / 5));
    for (let y = Math.ceil((new Date(t0).getUTCFullYear() + 1) / st) * st; Date.UTC(y, 0, 1) < t1; y += st) out.push({ t: Date.UTC(y, 0, 1), l: String(y) });
  } else {
    const st = Math.max(1, Math.ceil((span * 12) / 6)); let y = new Date(t0).getUTCFullYear(), m = new Date(t0).getUTCMonth() + 1;
    for (let g = 0; g < 60; g++) { const t = Date.UTC(y, m, 1); if (t >= t1) break; if (t > t0 && m % st === 0) out.push({ t, l: `${String(y).slice(2)}.${pad(m + 1)}` }); m += 1; if (m >= 12) { m = 0; y += 1; } }
  }
  return out;
}
const mkDate = (t, day = true) => { const d = new Date(t); return `${d.getUTCFullYear()}.${pad(d.getUTCMonth() + 1)}${day ? `.${pad(d.getUTCDate())}` : ''}`; };

/* series: [{name, color, freq, data:[{t,v}]}], mode 'line' | 'area'(낙폭: 0이 수면). 그린 뒤 마우스를 올리면 그 시점 값이 뜬다 */
const MK_CHARTS = [];
/* 더 쓰는 것(상대가치평가 주가 추이): 선마다 dash(점선), w(굵기). ticks [{t, l}] 가로 눈금을 직접, xfmt(t) 시점 글자(날짜가 아닌 축), near 마우스에서 이보다 먼 점은 안 보임, ref 가로 기준선 값, ends true면 값 눈금을 왼쪽에 두고 선 끝에 이름(s.end)을 붙임 */
function mkChart(series, { mode = 'line', h = 160, fmt = (v) => mkNum(v, 2), marker, zero = false, title = '', ticks, xfmt, near, ref, ends } = {}) { // zero: 값이 모두 0 이상이면 아래 축을 0에서 자른다(벤처투자 누적 추이)
  const all = series.flatMap((s) => s.data); if (!all.length) return '';
  const t0 = Math.min(...all.map((p) => p.t)), t1 = Math.max(...all.map((p) => p.t));
  let lo, hi, step;
  if (mode === 'area') { const r = Math.abs(Math.min(...all.map((p) => p.v), -5)); step = r <= 25 ? 5 : r <= 50 ? 10 : 20; lo = -Math.ceil(r / step) * step; hi = 0; }
  else { const rv = ref != null ? [ref] : [], a = Math.min(...all.map((p) => p.v), ...rv), b = Math.max(...all.map((p) => p.v), ...rv), padv = (b - a || Math.abs(b) || 1) * 0.08; step = mkNice((b - a + 2 * padv) / 4); lo = Math.floor((a - padv) / step) * step; hi = Math.ceil((b + padv) / step) * step; if (zero && a >= 0) lo = Math.max(lo, 0); }
  const W = 1000, H = 100, x = (t) => ((t - t0) / (t1 - t0 || 1)) * W, y = (v) => ((hi - v) / (hi - lo || 1)) * H;
  const grid = []; for (let g = hi; g >= lo - 1e-9; g -= step) grid.push(+g.toFixed(6));
  const id = MK_CHARTS.push({ series, t0, t1, fmt, xfmt, near }) - 1;
  const pts = (d) => d.map((p) => `${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`);
  const lines = series.map((s) => (mode === 'area'
    ? `<path d="M${x(s.data[0].t).toFixed(1)},${y(0)} L${pts(s.data).join(' L')} L${x(s.data[s.data.length - 1].t).toFixed(1)},${y(0)} Z" class="mk-area"/>`
    : `<polyline points="${pts(s.data).join(' ')}" fill="none" stroke="${s.color}" stroke-width="${s.w || 1.6}"${s.dash ? ` stroke-dasharray="${s.dash}"` : ''} stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`)).join('');
  const gl = grid.map((g) => `<line x1="0" x2="${W}" y1="${y(g)}" y2="${y(g)}" class="${g === 0 && mode === 'area' ? 'z' : ''}" vector-effect="non-scaling-stroke"/>`).join('');
  const rf = ref != null ? `<line x1="0" x2="${W}" y1="${y(ref)}" y2="${y(ref)}" class="rf" vector-effect="non-scaling-stroke"/>` : '';
  const ylab = grid.map((g) => `<span class="yl" style="top:${(y(g) / H) * 100}%">${esc(fmt(g))}</span>`).join('');
  const dots = series.map((s) => { const l = s.data[s.data.length - 1]; return `<i class="dot" style="left:${(x(l.t) / W) * 100}%;top:${(y(l.v) / H) * 100}%;background:${s.color}"></i>`; }).join('');
  const el = ends ? series.map((s) => ({ s, y: (y(s.data[s.data.length - 1].v) / H) * h })).sort((a, b) => a.y - b.y) : []; // 선 끝 이름: 18px보다 붙으면 아래로 벌리고, 넘치면 밑에서부터 올림
  el.forEach((e, i) => { e.y = Math.max(e.y, i ? el[i - 1].y + 18 : 6); });
  for (let i = el.length - 1; i >= 0; i--) el[i].y = Math.min(el[i].y, i === el.length - 1 ? h - 6 : el[i + 1].y - 18);
  const elab = el.map(({ s, y: t }) => `<span class="el${s.mine ? ' mine' : ''}" style="top:${t.toFixed(1)}px;color:${s.color}">${esc(s.end || s.name)}</span>`).join('');
  const mk = marker && marker.t >= t0 && marker.t <= t1 ? `<div class="mk-mark" style="left:${(x(marker.t) / W) * 100}%"><span class="${x(marker.t) / W > 0.65 ? 'r' : ''}">${esc(marker.label)}</span></div>` : '';
  const xt = (ticks || mkTicks(t0, t1).filter((k) => x(k.t) / W > 0.05 && x(k.t) / W < 0.95)).map( // 자동 눈금은 양 끝 5% 안은 빼서 글자가 겹치거나 잘리지 않게
(k) => `<span style="left:${(x(k.t) / W) * 100}%">${k.l}</span>`).join('');
  // 화면낭독기용 차트 이름(화면 글자는 그대로): 무엇의 추이인지, 기간, 마지막 값
  const day = !series.every((s) => s.freq === 'M'), when = xfmt || ((t) => mkDate(t, day)), last = series.map((s) => `${s.name} ${fmt(s.data[s.data.length - 1].v)}`).join(', ');
  const aria = `${title || series.map((s) => s.name).join(', ')} ${mode === 'area' ? '고점 대비 낙폭' : '추이'}, ${when(t0)}부터 ${when(t1)}까지. 마지막 ${last}${marker ? `. 최저 ${marker.label}` : ''}`;
  return `<div class="mk-chart${ends ? ' ends' : ''}" data-chart="${id}" role="img" aria-label="${esc(aria)}"><div class="plot" style="height:${h}px"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${gl}${rf}${lines}</svg>${ylab}${elab}${mk}${dots}<div class="hv" hidden></div><div class="tip" hidden></div></div><div class="xt">${xt}</div></div>`;
}
function mkChartHover(root) {
  root.querySelectorAll('.mk-chart').forEach((el) => {
    const c = MK_CHARTS[+el.dataset.chart], plot = el.querySelector('.plot'), hv = el.querySelector('.hv'), tip = el.querySelector('.tip');
    const show = (e) => {
      const b = plot.getBoundingClientRect(), r = Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)), t = c.t0 + r * (c.t1 - c.t0);
      const picks = c.series.map((s) => { let best = s.data[0]; for (const p of s.data) if (Math.abs(p.t - t) < Math.abs(best.t - t)) best = p; return { s, p: best }; }).filter((k) => !c.near || Math.abs(k.p.t - t) <= c.near);
      if (!picks.length) { hv.hidden = tip.hidden = true; return; }
      hv.hidden = tip.hidden = false; hv.style.left = `${r * 100}%`;
      tip.innerHTML = `<div class="d">${c.xfmt ? c.xfmt(picks[0].p.t) : mkDate(picks[0].p.t, c.series[0].freq !== 'M')}</div>${picks.map(({ s, p }) => `<div><i style="background:${s.color}"></i>${esc(s.name)}<b>${esc(c.fmt(p.v))}</b></div>`).join('')}`;
      const px = r * b.width, tw = tip.offsetWidth, right = px + 8 + tw <= b.width || px < b.width / 2; // 값 상자가 그림 밖으로 나가지 않게 폭을 재서 놓음
      tip.style.right = 'auto'; tip.style.left = `${Math.max(0, Math.min(b.width - tw, right ? px + 8 : px - 8 - tw))}px`;
    };
    plot.addEventListener('pointermove', show);
    plot.addEventListener('pointerdown', show); // 폰: 한 번 눌러도 값이 보이고, 손을 떼도 남음
    plot.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') hv.hidden = tip.hidden = true; });
  });
}
const mkLegend = (items) => `<div class="mk-legend">${items.map((i) => `<span><i style="background:${i.color}"></i>${esc(i.name)} <b>${esc(i.value)}</b></span>`).join('')}</div>`;

// ---------- 시장 지표 ----------
// 주요 지수와 업종 대표 ETF(head '업종', 이름 아래 ETF 이름, 가격은 원 단위)가 같은 표를 쓴다. bench 줄(코스피·코스닥)은 비교 기준이라 회색 바탕
function mkIndexTable(ix, head = '지수') {
  const rows = Object.entries(ix || {}).filter(([, v]) => v); if (!rows.length) return '';
  // 기준일은 지수마다 거의 같아 행마다 쓰지 않고 섹션 제목 옆 한 번(mkIndexDate), 다른 날짜인 지수만 이름에 마우스를 올리면
  const day = mkIndexDate(ix);
  return `<div class="mk-scroll"><table class="mk-tbl"><thead><tr><th class="st">${head}</th><th>종가</th><th>일간</th>${MK_SHORT.map(([, l]) => `<th>${l}</th>`).join('')}${MK_LONG.map(([k, l]) => `<th class="${k === '1y' ? 'bl' : ''}">${l}</th>`).join('')}</tr></thead><tbody>${rows.map(([n, d]) => `<tr${d.bench ? ' class="mk-bm"' : ''}>
    <td class="st"${d.latest_date && d.latest_date !== day ? ` title="${esc(d.latest_date)} 종가"` : ''}><b>${esc(n)}</b>${d.code || d.bench ? `<small>${esc(d.name || d.code)}</small>` : ''}</td><td class="strong">${mkNum(d.latest_close, d.code ? 0 : 2)}</td><td>${mkPct(d.daily_return, 2)}</td>
    ${MK_SHORT.map(([k]) => `<td>${mkPct(d.returns?.[k]?.total, 2)}</td>`).join('')}${MK_LONG.map(([k]) => `<td class="${k === '1y' ? 'bl' : ''}">${mkRet(d.returns?.[k], k)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function mkIndexDate(ix) {
  const c = {}; Object.values(ix || {}).forEach((d) => { if (d?.latest_date) c[d.latest_date] = (c[d.latest_date] || 0) + 1; });
  return Object.entries(c).sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]))[0]?.[0] || '';
}
// 제목 옆 기준 시점: 장중에 모았으면 '장중', 아니면 '종가'
const mkIndexWhen = (ix) => { const day = mkIndexDate(ix); if (!day) return ''; const live = Object.values(ix || {}).some((d) => d?.live && d.latest_date === day); return `<span class="mk-dim mk-hd">${esc(day)} ${live ? '장중' : '종가'}</span>`; };
function mkDrawdowns(dd) {
  const rows = Object.entries(dd || {}).filter(([, v]) => v); if (!rows.length) return '';
  const C = 'var(--mk-up)', years = mkS.dd;
  return `<div class="mk-grid2">${rows.map(([name, d]) => {
    const src = years == null ? d.dd_series : (d.dd_weekly || d.dd_series), data = mkWindow(src, years);
    const worst = data.length ? data.reduce((a, b) => (b.v < a.v ? b : a)) : null, ath = d.current_dd > -0.05;
    const athDay = d.ath_date ? `<span${d.days_since_ath > 0 ? ` title="${esc(mkDays(d.days_since_ath))} 전"` : ''}>${esc(String(d.ath_date).slice(2).replace(/-/g, '.'))}</span>` : '';
    return `<div class="mk-card"><div class="mk-card-h"><div><b>${esc(name)}</b><p class="mk-kvs">${mkKv([['직전 고점', mkNum(d.ath)], ['고점일', athDay]])}</p></div>
      <div class="mk-big"><small>고점 대비</small><strong class="${ath ? 'ath' : ''}">${ath ? '고점' : `${mkNum(d.current_dd)}%`}</strong></div></div>
      ${mkChart(data.length ? [{ name, color: C, freq: src.freq, data }] : [], { mode: 'area', h: 140, fmt: (v) => `${mkNum(v, 0)}%`, marker: worst && { t: worst.t, label: `${mkDate(worst.t, false)} ${mkNum(worst.v, 1)}%` } })}</div>`;
  }).join('')}</div>`;
}
const MK_US_COLORS = { '3개월': '#94A3B8', '13주': '#94A3B8', '5년': '#D97706', '10년': '#2563EB', '30년': '#7C3AED' };
const MK_KR_COLORS = { '국고채(3년)': '#2563EB', '회사채(3년)': '#DC2626', 'CD금리(91일)': '#D97706' };
function mkRates(d) {
  const y = mkS.rate, out = [];
  const us = Object.entries(d.us_bonds || {}).filter(([, v]) => v?.history).map(([l, v]) => ({ name: l, color: MK_US_COLORS[l] || '#2563EB', freq: 'W', data: mkWindow(v.history, y), last: v.yield })).filter((s) => s.data.length);
  const kr = Object.entries(d.kr_rates?.history || {}).map(([l, h]) => ({ name: l, color: MK_KR_COLORS[l] || '#2563EB', freq: 'D', data: mkWindow(h, y), last: h?.values?.[h.values.length - 1] })).filter((s) => s.data.length);
  const fx = d.fx?.USDKRW, fxd = mkWindow(fx?.history, y);
  if (us.length) out.push(`<div class="mk-card"><div class="mk-card-h"><b>미국 국채 수익률</b><span class="mk-dim">${esc(d.us_bonds[us[0].name]?.date || '')}</span></div>${mkChart(us, { fmt: (v) => `${mkNum(v, 1)}%`, title: '미국 국채 수익률' })}${mkLegend(us.map((s) => ({ name: s.name, color: s.color, value: `${mkNum(s.last, 3)}%` })))}</div>`);
  if (kr.length) out.push(`<div class="mk-card"><div class="mk-card-h"><b>국내 시장금리</b><span class="mk-dim">${y == null || y > 3 ? '최근 3년' : esc(d.kr_rates.date || '')}</span></div>${mkChart(kr, { fmt: (v) => `${mkNum(v, 2)}%`, title: '국내 시장금리' })}${mkLegend(kr.map((s) => ({ name: s.name, color: s.color, value: `${mkNum(s.last, 2)}%` })))}</div>`);
  if (fxd.length) out.push(`<div class="mk-card"><div class="mk-card-h"><b>원달러 환율</b><span class="mk-dim">${esc(fx.date || '')}</span></div>${mkChart([{ name: 'USD/KRW', color: '#2563EB', freq: 'W', data: fxd }], { fmt: (v) => mkNum(v, 0), title: '원달러 환율' })}
    <div class="mk-fx"><b>${mkNum(fx.rate)}원</b>${[['일간', fx.daily_return], ['1개월', fx['1m']], ['3개월', fx['3m']], ['연초 대비', fx.ytd], ['1년', fx['1y']]].map(([l, v]) => `<span>${l} ${mkPct(v, 2)}</span>`).join('')}</div></div>`);
  const tiles = (d.kr_rates?.rates || []).map((r) => mkTile(r.label, mkNum(r.rate, 2), '%', r.change != null ? mkKv([['전일 대비', `<span class="${mkCls(r.change)}">${r.change > 0 ? '+' : ''}${mkNum(r.change, 3)}</span>`]]) : '')).join('');
  return `${out.length ? `<div class="mk-grid3">${out.join('')}</div>` : ''}${tiles ? `<div class="mk-sub">시장금리 현황</div><div class="mk-tiles">${tiles}</div>` : ''}`;
}
const mkTile = (label, value, unit, sub) => `<div class="mk-tile"><small>${esc(label)}</small><strong>${value}<em>${unit}</em></strong>${sub ? `<p>${sub}</p>` : ''}</div>`;
function mkStocks(rows, usd) {
  if (!rows?.length) return '<div class="empty">데이터가 없습니다.</div>';
  return `<div class="mk-scroll"><table class="mk-tbl"><thead><tr><th class="st">종목</th><th>종가</th><th>일간</th><th>시총</th>${MK_LONG.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>
    <td class="st"><b>${esc(r.name)}</b><small>${esc(r.code || '')}</small></td><td class="strong">${mkNum(r.close ?? r.price, usd ? 2 : 0)}</td><td>${mkPct(r.daily_return, 2)}</td>
    <td class="mk-dim">${usd ? mkUsd(r.market_cap) : mkWon(r.market_cap)}</td>${MK_LONG.map(([k]) => `<td>${mkRet(r.returns?.[k], k)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
const MK_SECT = [['1d', '일간'], ['1w', '1주'], ['1m', '1개월'], ['3m', '3개월'], ['ytd', '연초 대비'], ['1y', '1년']];
const mkSectors = (rows) => (rows?.length ? `<div class="mk-scroll"><table class="mk-tbl"><thead><tr><th class="st">섹터</th>${MK_SECT.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr><td class="st"><b>${esc(r.name)}</b><small>${esc(r.code || '')}</small></td>${MK_SECT.map(([k]) => `<td>${mkPct(r[k], 2)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<div class="empty">데이터가 없습니다.</div>');

/* 섹션 제목 옆 '직전 값(M/D)': collect_market.py가 실패한 섹션을 직전 값으로 채우면 meta.carried_over에 키(통째) 또는 키.이름(일부)을 적는다.
   날짜는 meta.carried_since(그 값이 모인 때). 일부만 승계면 이름도 붙임(예: NIKKEI 직전 값(12/4)). 시장동향 노트 11-2절 */
function mkCarry(d, ...keys) {
  const co = d.meta?.carried_over || [], since = d.meta?.carried_since || {};
  const md = (k) => { const t = since[k] || since[k.split('.')[0]]; if (!t) return ''; const x = new Date(t); return Number.isNaN(+x) ? '' : `(${x.getMonth() + 1}/${x.getDate()})`; };
  const hit = co.filter((k) => keys.includes(k.split('.')[0]));
  if (!hit.length) return '';
  const whole = hit.find((k) => !k.includes('.'));
  const each = hit.map((k) => `${k.split('.').slice(1).join('.')} 직전 값${md(k)}`);
  const txt = whole ? `직전 값${md(whole)}` : each.length > 2 ? `${each.length}개 직전 값${md(hit[0])}` : each.join(', ');
  return ` <span class="chip amber mk-carry"${whole || each.length < 3 ? '' : ` title="${esc(each.join(', '))}"`}>${esc(txt)}</span>`;
}

/* 누적수익률 비교: data/algo_track.json(00. 대시보드\market\algo_track.py, 평일 아침). mine 선은 굵게 맨 위. 리포트(news/report.py _algo)와 같은 모양: 선 끝에 이름, 누적과 변동성은 아래 표(누적 높은 순). 폰은 선 끝 이름 없이 한 줄에 하나씩인 표. 이름과 각주(notes)는 자료에 있는 그대로.
   색 순서는 색각 이상 구분 검사를 통과한 것(2026-12-29), 선이 늘어도 돌려쓰지 않는다 */
const MK_ALGO_C = ['#2563EB', '#991B1B', '#D97706', '#0891B2', '#DB2777', '#4D7C0F', '#7C3AED'];
function mkAlgo() {
  const a = mkS.algo; if (!a?.dates?.length || a.dates.length < 2 || !a.series?.length) return '';
  const ts = a.dates.map((d) => Date.parse(`${d}T00:00:00Z`)), md = (d) => `${+d.slice(5, 7)}/${+d.slice(8)}`;
  const ss = a.series.slice(0, MK_ALGO_C.length).map((s, i) => ({ name: s.name, color: MK_ALGO_C[i], freq: 'D', mine: s.mine, vol: a.series[i].vol, end: s.mine ? s.name.replace(/^(\S+).*\((.+)\)$/, '$2($1)') : s.name, w: s.mine ? 3 : 1.4, data: s.values.map((v, k) => ({ t: ts[k], v })) }));
  const n = ts.length, st = Math.max(1, Math.ceil(n / (isMobile() ? 4 : 7))), short = ts[n - 1] - ts[0] < 180 * MK_DAY; // 반년까지는 날짜 눈금, 그 뒤는 월 눈금
  const ticks = short ? ts.map((t, k) => ({ t, l: md(a.dates[k]) })).filter((x, k) => k % st === 0 && k > 0 && k < n - 1) : undefined;
  const m = isMobile(), by = [...ss].sort((p, q) => q.data[n - 1].v - p.data[n - 1].v), cum = (s) => mkSigned(s.data[n - 1].v, 2), vol = (s) => (s.vol == null ? '-' : `${mkNum(s.vol, 1)}%`);
  const nm = (s) => `<i style="background:${s.color}"></i>${esc(s.name).replace(/ (\(.+\))$/, ' <span>$1</span>')}`, c = (s) => (s.mine ? ' class="mine"' : '');
  const tbl = m ? `<thead><tr><th></th><th>누적</th><th>변동성</th></tr></thead><tbody>${by.map((s) => `<tr${c(s)}><td>${nm(s)}</td><td>${cum(s)}</td><td>${vol(s)}</td></tr>`).join('')}</tbody>`
    : `<thead><tr><th></th>${by.map((s) => `<th${c(s)}>${nm(s)}</th>`).join('')}</tr></thead><tbody><tr><td>누적</td>${by.map((s) => `<td${c(s)}>${cum(s)}</td>`).join('')}</tr><tr><td>변동성</td>${by.map((s) => `<td${c(s)}>${vol(s)}</td>`).join('')}</tr></tbody>`;
  return mkSec('누적수익률 비교', `<span class="mk-dim mk-hd">${esc(a.base)} = 0%, ${esc(a.asof)} 종가</span>`,
    `${mkChart([...ss.filter((s) => !s.mine), ...ss.filter((s) => s.mine).reverse()], { h: 300, fmt: (v) => mkSigned(v, 1), title: '누적수익률 비교', ref: 0, ticks, ends: !m })}<div class="mk-scroll"><table class="mk-tbl mk-algo-t">${tbl}</table></div>${(a.notes || []).map((t) => `<p class="mk-algo-n">${esc(t)}</p>`).join('')}`, 'mk-algo');
}

function mkMarketHTML() {
  const d = mkS.market;
  if (!d) return '<div class="card"><div class="empty">아직 수집 전입니다. 평일 아침 7시 20분에 모읍니다.</div></div>';
  MK_CHARTS.length = 0;
  const DD = [[1, '1년'], [3, '3년'], [5, '5년'], [10, '10년'], [20, '20년'], ['null', '전체']], RT = [[1, '1년'], [3, '3년'], [5, '5년'], [10, '10년'], ['null', '전체']];
  const pol = (d.policy_rates || []).map((r) => mkTile(`${r.country} 기준금리`, mkNum(r.rate, 2), '%', esc(r.last_updated || ''))).join('')
    + Object.entries(d.cpi || {}).filter(([, v]) => v).map(([c, v]) => mkTile(`${c} 물가(전년비)`, mkNum(v.yoy, 2), '%', esc(v.date || ''))).join('');
  const parts = [
    mkSec(`주요 지수${mkCarry(d, 'indexes')}`, mkIndexWhen(d.indexes), mkIndexTable(d.indexes)),
    mkAlgo(),
    Object.keys(d.drawdowns || {}).length ? mkSec(`고점 대비 낙폭${mkCarry(d, 'drawdowns')}`, mkSeg('dd', DD, mkS.dd ?? 'null'), mkDrawdowns(d.drawdowns)) : '',
    mkSec(`금리·환율${mkCarry(d, 'us_bonds', 'kr_rates', 'fx')}`, mkSeg('rate', RT, mkS.rate ?? 'null'), mkRates(d)),
    pol ? mkSec(`기준금리·물가${mkCarry(d, 'policy_rates', 'cpi')}`, '', `<div class="mk-tiles">${pol}</div>`) : '',
    Object.keys(d.kr_industry || {}).length ? mkSec(`업종 대표 ETF${mkCarry(d, 'kr_industry')}`, mkIndexWhen(d.kr_industry), mkIndexTable(d.kr_industry, '업종')) : '',
  ];
  const more = mkS.more ? [
    mkSec(`국내 시가총액 TOP 10${mkCarry(d, 'top_stocks')}`, mkSeg('stock', [['KOSPI', '코스피'], ['KOSDAQ', '코스닥']], mkS.stock), mkStocks(d.top_stocks?.[mkS.stock])),
    d.top_us_stocks?.length ? mkSec(`미국 시가총액 TOP 10${mkCarry(d, 'top_us_stocks')}`, '', mkStocks(d.top_us_stocks, true)) : '',
    mkSec(`섹터별 수익률${mkCarry(d, 'us_sectors', 'kr_sectors')}`, mkSeg('sector', [['us', '미국'], ['kr', '국내']], mkS.sector), mkSectors(mkS.sector === 'us' ? d.us_sectors : d.kr_sectors)),
    d.top_etfs?.length ? mkSec(`국내 ETF 순자산 TOP 10${mkCarry(d, 'top_etfs')}`, '', mkStocks(d.top_etfs)) : '',
  ].join('') : '';
  return `${parts.join('')}${more}<button type="button" class="btn mk-more" data-mk-more>${mkS.more ? '접기' : '더보기'}</button>`;
}

// ---------- 공모주 통계 ----------
// 참고 통계(공표 수치): [항목, 기간, 수치, 출처 URL, 출처]. 2026-11-04 조사, 기관마다 집계 기준이 달라 직접 비교는 피한다
const MK_REF = [
  [
  "IPO 건수·공모금액",
  "2023 → 2024 → 2025",
  "82사 3.3조 → 77사 3.9조 → 76사 4.5조",
  "https://core.asiae.co.kr/article/2026030409524398778",
  "금감원(아시아경제)"
  ],
  [
  "상장일 시초가 / 종가 수익률",
  "2023 · 2024 · 2025",
  "82%/72% · 65%/42% · 92%/75%",
  "https://core.asiae.co.kr/article/2026030409524398778",
  "금감원, 종목 단순평균"
  ],
  [
  "상장 후 1개월 / 3개월 수익률",
  "2025",
  "약 57% / 27%",
  "https://news.bizwatch.co.kr/article/market/2026/03/04/0009",
  "금감원(비즈워치)"
  ],
  [
  "밴드 상단 초과 확정 비율",
  "2024 → 2025",
  "66% → 0% (2025 하반기 97% 상단 확정)",
  "https://www.mt.co.kr/stock/2026/03/04/2026030410445340662",
  "금감원(머니투데이)"
  ],
  [
  "기관 의무보유확약 비율(배정 기준)",
  "2023 · 2024 · 2025",
  "26.4% · 18.1% · 41%",
  "https://core.asiae.co.kr/article/2026030409524398778",
  "금감원, 2025.7 우선배정 제도 이후 상승"
  ],
  [
  "수요예측 경쟁률",
  "2023 · 2024",
  "925:1 · 775:1",
  "https://core.asiae.co.kr/article/2025021810315071462",
  "금감원"
  ],
  [
  "2026 상반기 신규상장",
  "2026.1~6",
  "17사, 1.13조(-48.7%), 특례 58.8%",
  "https://v.daum.net/v/20260705131403737",
  "IR큐더스, 스팩·재상장 제외"
  ],
  [
  "2026 상반기 상장분 공모가 하회",
  "6/30 기준",
  "17곳 중 13곳(약 76%)",
  "https://www.mt.co.kr/stock/2026/07/05/2026070317112071034",
  "KB증권"
  ],
  [
  "코스닥 예심 철회",
  "2024 / 2020~2024 평균",
  "102곳 중 34곳(33%) / 연 24%",
  "https://www.unicornfactory.co.kr/article/2025112015593198916",
  "언론 자체 집계"
  ],
  [
  "바이오 기술특례 예심 기간",
  "2024 → 2025",
  "112.1 → 76.9영업일(규정 45영업일)",
  "https://dailypharm.com/user/news/333391",
  "거래소(데일리팜)"
  ],
  [
  "예심 철회·미승인 사유",
  "2025~2026 상반기",
  "83%가 실적 관련",
  "https://www.heraldk.com/article/2026090719222849500",
  "삼정KPMG"
  ],
  [
  "기술특례 상장 수",
  "2021 · 2022 · 2023 · 2024 · 2025.10",
  "31곳 · 28곳 · 35곳 · 42곳 · 22곳",
  "https://dealsite.co.kr/articles/150647",
  "딜사이트"
  ],
  [
  "VC 회수 중 IPO 비중",
  "2022 → 2026 상반기",
  "24.3% → 37.9%",
  "https://www.heraldk.com/article/2026090719222849500",
  "삼정KPMG"
  ],
  [
  "코스닥 상장폐지 결정",
  "2022 · 2023 · 2024 · 2025",
  "16개사 · 8개사 · 20개사 · 38개사",
  "https://bizhankook.com/articles/31448.html",
  "거래소(비즈한국)"
  ],
  [
  "확약 우선배정 제도",
  "2025.7 시행",
  "기관 배정 40% 이상 확약 기관 우선, 미달 시 주관사 1% 6개월 보유",
  "https://www.fsc.go.kr/no010101/83895",
  "금융위"
  ],
  [
  "코너스톤 투자자 제도",
  "2026.11.13 시행",
  "코스피 20%·코스닥 30% 사전 배정, 보호예수 6~10개월",
  "https://www.fsc.go.kr/no010101/87440",
  "금융위, 최종 확정본 미확인"
  ]
  ];
const MK_IPO_COLS = [['n', '건수', (v) => (v ?? '-')], ['open_mean', '시초가 평균', (v) => mkPct(v)], ['open_median', '시초가 중앙값', (v) => mkPct(v)], ['open_win', '상승 비율', (v) => (v == null ? '-' : `${mkNum(v, 0)}%`)],
  ['close1_mean', '첫날 종가', (v) => mkPct(v)], ['m1_mean', '1개월', (v) => mkPct(v)], ['m3_mean', '3개월', (v) => mkPct(v)], ['m6_mean', '6개월', (v) => mkPct(v)],
  ['m6_below', '6개월 하회', (v) => (v == null ? '-' : `${mkNum(v, 0)}%`)], ['y1_mean', '1년', (v) => mkPct(v)], ['y1_below', '1년 하회', (v) => (v == null ? '-' : `${mkNum(v, 0)}%`)]];
function mkBucket(title, rows) {
  if (!rows?.length) return '';
  return mkSec(title, MK_ALLMK, `<div class="mk-scroll"><table class="mk-tbl"><thead><tr><th class="st">구간</th><th>건수</th><th>시초가 평균</th><th>6개월 평균</th><th>6개월 하회</th></tr></thead><tbody>${rows.map((r) => `<tr><td class="st"><b>${esc(r.bucket || r.label || '')}</b></td><td>${r.n ?? '-'}</td><td>${mkPct(r.open_mean)}</td><td>${mkPct(r.m6_mean)}</td><td>${r.m6_below == null ? '-' : `${mkNum(r.m6_below, 0)}%`}</td></tr>`).join('')}</tbody></table></div>`);
}
// 참고 통계 표: 기간·수치가 '·'나 '/'로 같은 개수씩 이어진 값(2023 · 2024 / 26.4% · 18.1%)은 '연도 값' 칸으로 나누고(→ 추세는 그대로), 출처의 ', 뒤 설명'은 마우스를 올리면
function mkRefVal(per, val) {
  for (const sep of [' · ', ' / ']) {
    const p = String(per).split(sep), v = String(val).split(sep);
    if (p.length < 2 || p.length !== v.length) continue;
    const yr = p.every((x) => /^\d{4}/.test(x)) && !p.some((x) => x.includes('~'));
    return { split: true, per: esc(yr ? `${p[0]}～${p[p.length - 1]}` : p.join(', ')), val: `<span class="mk-kvs">${mkKv(p.map((x, i) => [x, esc(v[i])]))}</span>` };
  }
  return { per: esc(per).replace(/~/g, '～'), val: esc(val).replace(/~/g, '～') };
}
function mkRefTbl(rows) {
  return `<div class="mk-scroll"><table class="mk-tbl mk-ref"><thead><tr><th class="st">항목</th><th>기간</th><th>수치</th><th>출처</th></tr></thead><tbody>${rows.map((r) => {
    const { split, per, val } = mkRefVal(r[1], r[2]), i = String(r[4] || '').indexOf(', '), src = i > 0 ? r[4].slice(0, i) : r[4] || '원문', note = i > 0 ? r[4].slice(i + 2) : '';
    return `<tr><td class="st"><b>${esc(r[0])}</b></td><td class="mk-dim${split ? ' dup' : ''}">${per}</td><td class="strong">${val}</td><td class="mk-dim"${note ? ` title="${esc(note)}"` : ''}>${r[3] ? `<a href="${esc(r[3])}" target="_blank" rel="noopener noreferrer">${esc(src)}</a>` : esc(src)}</td></tr>`;
  }).join('')}</tbody></table></div>`;
}
// 종목별 목록: 검색 칸은 그대로 두고 이 부분만 다시 그린다(mkListRedraw)
function mkIpoList() {
  const d = mkS.ipo;
  const q = mkS.ipoQ.trim().toLowerCase();
  const items = (d.items || []).filter((x) => !x.spac && !x.reit && !x.excluded && (mkS.ipoMk === 'ALL' || x.market === mkS.ipoMk) && (!q || `${x.name} ${x.code}`.toLowerCase().includes(q)))
    .sort((a, b) => String(b.listed).localeCompare(String(a.listed)));
  const shown = mkS.ipoAll || q ? items : items.slice(0, 20);
  return `<div class="mk-scroll"><table class="mk-tbl"><thead><tr><th class="st">회사</th><th>상장일</th><th>공모가</th><th>시초가</th><th>첫날 종가</th><th>1개월</th><th>3개월</th><th>6개월</th><th>1년</th><th>현재</th><th>확약</th><th>경쟁률</th></tr></thead><tbody>${shown.map((x) => `<tr>
    <td class="st" title="${x.market === 'KOSPI' ? '코스피' : '코스닥'}"><b>${esc(x.name)}</b>${x.track === '기술특례' ? '<small>기술특례</small>' : ''}</td><td class="mk-dim">${esc(String(x.listed || '').slice(2).replace(/-/g, '.'))}</td><td>${mkNum(x.offer, 0)}</td>
    <td>${mkPct(x.r_open)}</td><td>${mkPct(x.r_close1)}</td><td>${mkPct(x.r_1m)}</td><td>${mkPct(x.r_3m)}</td><td>${mkPct(x.r_6m)}</td><td>${mkPct(x.r_1y)}</td><td>${mkPct(x.r_now)}</td>
    <td class="mk-dim">${x.demand?.lockup == null ? '-' : `${mkNum(x.demand.lockup, 1)}%`}</td><td class="mk-dim">${x.demand?.comp == null ? '-' : `${mkNum(x.demand.comp, 0)}:1`}</td></tr>`).join('')}</tbody></table></div>
    ${!q && items.length > 20 ? `<button type="button" class="btn mk-more in" data-mk-ipoall>${mkS.ipoAll ? '최근 20건만' : `전체 ${items.length}건 보기`}</button>` : ''}`;
}
// Pre-IPO 네 칸의 시장 필터: 공모가·상장 후 주가는 맨 위 줄(mkIpoBar), 회수 시간은 필터가 먹는 'FI 락업 기간' 카드 머리에만. 필터가 안 먹는 카드는 머리에 '전체 시장'
const MK_NONE = '<div class="card"><div class="empty">아직 집계 전입니다.</div></div>';
const MK_ALLMK = '<span class="mk-dim mk-hd">전체 시장</span>';
const mkMarketSeg = () => mkSeg('ipoMk', [['ALL', '전체'], ['KOSPI', '코스피'], ['KOSDAQ', '코스닥']], mkS.ipoMk);
function mkIpoBar() {
  const gen = new Date(mkS.ipo?.generated);
  return `<div class="mk-ipo-bar">${mkMarketSeg()}${isNaN(gen) ? '' : `<span class="mk-dim">${gen.getMonth() + 1}/${gen.getDate()} 집계</span>`}</div>`;
}
function mkAfterHTML() { // 상장 후 주가
  const d = mkS.ipo;
  if (!d) return MK_NONE;
  const rows = (d.summary?.by_year || []).filter((r) => r.market === mkS.ipoMk).sort((a, b) => b.year - a.year);
  // 요약 칸: 기간이 다 찬 가장 최근 연도로(올해는 6개월·1년이 거의 비어 있다)
  const cur = rows[0], full = (nk) => rows.find((r) => r[nk] && r[nk] === r.n);
  const m6 = full('n_m6'), y1 = full('n_y1');
  const below = (v) => ['공모가 하회', v == null ? '-' : `${mkNum(v, 0)}%`];
  const tiles = cur ? [
    mkTile(`${cur.year}년 신규상장`, cur.n ?? '-', '건', ''),
    mkTile(`${cur.year}년 시초가 매도 평균`, mkSigned(cur.open_mean, 1).replace('%', ''), '%', mkKv([['중앙값', mkSigned(cur.open_median, 1)], ['상승', cur.open_win == null ? '-' : `${mkNum(cur.open_win, 0)}%`]])),
    m6 ? mkTile(`${m6.year}년 상장 6개월 보유`, mkSigned(m6.m6_mean, 1).replace('%', ''), '%', mkKv([['중앙값', mkSigned(m6.m6_median, 1)], below(m6.m6_below)])) : '',
    y1 ? mkTile(`${y1.year}년 상장 1년 보유`, mkSigned(y1.y1_mean, 1).replace('%', ''), '%', mkKv([['중앙값', mkSigned(y1.y1_median, 1)], below(y1.y1_below)])) : '',
  ].join('') : '';
  const table = rows.length ? `<div class="mk-scroll"><table class="mk-tbl"><thead><tr><th class="st">연도</th>${MK_IPO_COLS.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr><td class="st"><b>${r.year}</b></td>${MK_IPO_COLS.map(([k, , f]) => { const nk = { m1_mean: 'n_m1', m3_mean: 'n_m3', m6_mean: 'n_m6', m6_below: 'n_m6', y1_mean: 'n_y1', y1_below: 'n_y1' }[k], nn = nk ? r[nk] : null; return `<td>${nn != null && nn < r.n && r[k] != null ? mkPart(f(r[k]), nn, r.n) : f(r[k])}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>` : '<div class="empty">데이터가 없습니다.</div>';
  return `${mkIpoBar()}
    ${tiles ? `<div class="mk-tiles mk-tiles4">${tiles}</div>` : ''}
    ${mkSec('연도별 공모가 대비 수익률', '', table)}
    <div class="mk-pair">${mkBucket('의무보유확약 비율별', d.summary?.by_lockup)}${mkBucket('수요예측 경쟁률별', d.summary?.by_comp)}</div>
    ${mkLockupHTML()}${mkReleaseHTML()}
    ${mkSec('종목별', `<div class="nw-search mk-q"><span class="nw-sic">${ico('search', 'sm')}</span><input class="input" id="mk-q" type="search" placeholder="회사 검색" value="${esc(mkS.ipoQ)}"></div>`, `<div id="mk-ipo-list">${mkIpoList()}</div>`)}
    ${typeof MK_REF !== 'undefined' && MK_REF.length ? mkSec('참고 통계', MK_ALLMK, mkRefTbl(MK_REF)) : ''}`;
}
const mkPriceHTML = () => `${mkBandHTML()}${mkValHTML()}` ? `${mkIpoBar()}${mkBandHTML()}${mkValHTML()}` : MK_NONE; // 공모가
const mkTimeHTML = () => `${mkExitHTML()}${mkTimelineHTML()}` || MK_NONE; // 회수 시간
const MK_PRE = [['time', '회수 시간', mkTimeHTML], ['lock', '락업', () => mkLockHTML()], ['review', '심사 현황', () => mkYesimHTML() || MK_NONE], ['price', '공모가', mkPriceHTML], ['after', '상장 후 주가', mkAfterHTML]];
const mkPre = () => MK_PRE.find(([k]) => k === mkS.preSub) || MK_PRE[0];

// ---------- 보호예수 해제·공모가 확정 위치 ----------
/* Pre-IPO 탭 섹션 — 보호예수 해제일 전후 주가(mkLockupHTML, 상장 후 주가 칸), 공모가 확정 위치(mkBandHTML, 공모가 칸).
   데이터: mkS.ipo(data/ipo_stats.json)의 lockup_fx·band. market.js 도우미(mkSec·mkTile·mkPct·mkSigned·mkNum·mkNice·mkLegend·mkSeg·esc) 사용.
   시장 필터는 상단 mkS.ipoMk, 위치별 수익률 기간은 mkS.bandEra(mkSeg 'bandEra' → market.js 공통 클릭 처리). */
const LK_COLORS = { '1m': '#D97706', '3m': '#7C3AED', '6m': '#0D9488', '1y': '#64748B' };
const LK_BAND_COLORS = { above: 'var(--mk-up)', top: '#F59E9E', in: '#CBD5E1', bottom: '#93C5FD', below: 'var(--mk-dn)' };
const lkShare = (v) => (v == null ? '-' : `${mkNum(v, 0)}%`);
const lkTbl = (head, rows) => `<div class="mk-scroll"><table class="mk-tbl"><thead><tr>${head.map((h, i) => `<th${i ? '' : ' class="st"'}>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;

// 해제일 기준 D-10 ~ D+10 평균 누적 초과수익률. x축이 거래일 오프셋이라 mkChart(날짜 축) 대신 따로 그린다
function lkCurve(car, hs) {
  const ser = hs.filter(([h]) => car[h]?.mean?.length).map(([h, l]) => ({ h, l, v: car[h].mean, n: car[h].n }));
  if (!ser.length) return '';
  const len = ser[0].v.length, half = (len - 1) / 2, all = ser.flatMap((s) => s.v).concat(0);
  const a = Math.min(...all), b = Math.max(...all), padv = (b - a || 1) * 0.08, step = mkNice((b - a + 2 * padv) / 4);
  const lo = Math.floor((a - padv) / step) * step, hi = Math.ceil((b + padv) / step) * step;
  const W = 1000, H = 100, x = (i) => (i / (len - 1)) * W, y = (v) => ((hi - v) / (hi - lo || 1)) * H;
  const grid = []; for (let g = hi; g >= lo - 1e-9; g -= step) grid.push(+g.toFixed(6));
  const gl = grid.map((g) => `<line x1="0" x2="${W}" y1="${y(g)}" y2="${y(g)}" class="${Math.abs(g) < 1e-9 ? 'z' : ''}" vector-effect="non-scaling-stroke"/>`).join('');
  const dl = `<line x1="${x(half)}" x2="${x(half)}" y1="0" y2="${H}" class="d" vector-effect="non-scaling-stroke"/>`;
  const lines = ser.map((s) => `<polyline points="${s.v.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="${LK_COLORS[s.h]}" stroke-width="1.8" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`).join('');
  const off = (i) => (i === half ? '해제일' : `D${i > half ? '+' : '−'}${Math.abs(i - half)}`);
  const hit = Array.from({ length: len }, (_, i) => `<rect class="hit" x="${(x(i) - W / (len - 1) / 2).toFixed(1)}" y="0" width="${(W / (len - 1)).toFixed(1)}" height="${H}"><title>${esc(off(i))}\n${ser.map((s) => `${s.l} ${mkSigned(s.v[i], 1)}`).join('\n')}</title></rect>`).join('');
  const ylab = grid.map((g) => `<span class="yl" style="top:${(y(g) / H) * 100}%">${esc(`${mkNum(g, step < 1 ? 1 : 0)}%`)}</span>`).join('');
  const dots = ser.map((s) => `<i class="dot" style="left:100%;top:${(y(s.v[len - 1]) / H) * 100}%;background:${LK_COLORS[s.h]}"></i>`).join('');
  const xt = [0, half / 2, half, half * 1.5, len - 1].map((i) => `<span style="left:${(x(i) / W) * 100}%">${off(i)}</span>`).join('');
  const aria = `보호예수 해제일 앞뒤 평균 누적 초과수익률, ${off(0)}부터 ${off(len - 1)}까지. 해제일 ${ser.map((s) => `${s.l} ${mkSigned(s.v[Math.round(half)], 1)}`).join(', ')}. ${off(len - 1)} ${ser.map((s) => `${s.l} ${mkSigned(s.v[len - 1], 1)}`).join(', ')}`;
  return `<div class="lk-chart" role="img" aria-label="${esc(aria)}"><div class="plot" style="height:180px"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${gl}${dl}${lines}${hit}</svg>${ylab}${dots}</div><div class="xt">${xt}</div></div>
    ${mkLegend(ser.map((s) => ({ name: s.l, color: LK_COLORS[s.h], value: mkSigned(s.v[len - 1], 1) })))}`;
}

function mkLockupHTML() {
  const L = mkS.ipo?.lockup_fx, M = L?.markets?.[mkS.ipoMk];
  if (!M) return '';
  const hs = L.horizons || [['1m', '1개월'], ['3m', '3개월'], ['6m', '6개월'], ['1y', '1년']];
  const tiles = hs.map(([h, l]) => { const s = M.total?.[h]; return s?.n ? mkTile(`${l} 해제 초과수익률`, mkSigned(s.ex_mean, 1).replace('%', ''), '%', mkKv([['중앙값', mkSigned(s.ex_median, 1)], ['하락', lkShare(s.ex_down)]])) : ''; }).join('');
  const point = lkTbl(['시점', '건수', '수익률 평균', '수익률 중앙값', '하락 비율', '초과 평균', '초과 중앙값', '초과 하락'], hs.filter(([h]) => M.total?.[h]?.n).map(([h, l]) => { const s = M.total[h]; return `<tr><td class="st"><b>${l}</b></td><td>${s.n}</td><td>${mkPct(s.r_mean)}</td><td>${mkPct(s.r_median)}</td><td>${lkShare(s.r_down)}</td><td>${mkPct(s.ex_mean)}</td><td>${mkPct(s.ex_median)}</td><td>${lkShare(s.ex_down)}</td></tr>`; }));
  const cross = (first, rows, label) => lkTbl([first, ...hs.map(([, l]) => l)], rows.map((r) => `<tr><td class="st"><b>${esc(label(r))}</b></td>${hs.map(([h]) => { const s = r.h?.[h]; return `<td>${s?.n ? (s.n < r.n ? mkPart(mkPct(s.ex_mean), s.n, r.n) : mkPct(s.ex_mean)) : '-'}</td>`; }).join('')}</tr>`));
  const mk = { KOSPI: '코스피', KOSDAQ: '코스닥' };
  const body = `<div class="mk-tiles mk-tiles4">${tiles}</div>
    <div class="mk-sub">해제일 전후 누적 초과수익률</div>${lkCurve(M.car || {}, hs)}
    <div class="mk-sub">시점별</div>${point}
    <div class="mk-sub">연도별 초과수익률</div>${cross('상장 연도', M.by_year || [], (r) => r.year)}
    <div class="mk-pair in"><div><div class="mk-sub">확약 비율별 초과수익률</div>${cross('확약 비율', (M.by_lockup || []).filter((r) => r.n), (r) => r.bucket)}</div>
    ${mkS.ipoMk === 'ALL' && L.by_market?.length ? `<div><div class="mk-sub">시장별 초과수익률</div>${cross('시장', L.by_market, (r) => mk[r.market] || r.market)}</div>` : ''}</div>`;
  return mkSec('보호예수 해제 전후 주가', '', body);
}

// ---------- FI 락업 기간(투자 시점별) ----------
/* 데이터: mkS.ipoVal.fi_lock(ipo_val.json에 같이 실림, 원본 00. 대시보드\market\ipo_fi_lock.py). 시장 필터는 mkS.ipoMk.
   기간은 나눠 풀리면 전부 풀리는 가장 긴 기간(full). 주식 수 가중 평균(w_mean)은 평균 칸 툴팁. */
const fiMo = (v) => (v == null ? '-' : `${mkNum(v, 1)}개월`);
function fiRow(label, s, order, tip = '') {
  if (!s?.n) return '';
  return `<tr><td class="st"${tip ? ` title="${esc(tip)}"` : ''}><b>${esc(label)}</b></td><td>${s.n}</td><td title="주식 수 가중 평균 ${fiMo(s.w_mean)}">${fiMo(s.mean)}</td><td>${fiMo(s.median)}</td>${order.map(([k]) => `<td>${lkShare(s.dist?.[k])}</td>`).join('')}<td>${lkShare(s.ext)}</td></tr>`;
}
function mkFiLockHTML() {
  const F = mkS.ipoVal?.fi_lock, M = F?.markets?.[mkS.ipoMk];
  if (!F) return '';
  if (!M?.all?.n) return mkSec('FI 의무보유기간', '', `${lwFilt('시장', 'ipoMk', [['ALL', '전체'], ['KOSPI', '코스피'], ['KOSDAQ', '코스닥']], mkS.ipoMk)}<div class="empty">데이터가 없습니다.</div>`);
  const order = F.dist_order || [];
  const head = (first) => [first, '건수', '평균', '중앙값', ...order.map(([, l]) => l), '연장'];
  const tbl = (first, rows) => lkTbl(head(first), rows.filter(Boolean));
  const G = M.groups || [];
  const gTip = { y1: '예심 청구 전 1년 이내 제3자배정 신주 또는 최대주주 지분 취득. 코스닥 6개월, 기술특례 1년', lt2: '청구일 기준 투자기간 2년 미만 벤처금융, 전문투자자. 코스닥 1개월', none: '투자기간 2년 이상, 유가증권시장 FI, 자발적 확약만 있는 경우' };
  const tiles = [mkTile('FI 의무보유 중앙값', mkNum(M.all.median, 1), '개월', mkKv([['평균', fiMo(M.all.mean)], ['건수', `${M.all.n}`]])),
    ...G.map((g) => (g.n ? mkTile(g.label, mkNum(g.median, 1), '개월', mkKv([['평균', fiMo(g.mean)], ['건수', `${g.n}`]])) : ''))].join('');
  const o = M.other || {};
  const byG = tbl('투자 시점', [fiRow('전체', M.all, order), ...G.map((g) => fiRow(g.label, g, order, gTip[g.g]))]);
  const hold = (M.hold || []).filter((r) => r.n);
  const byHold = hold.length ? tbl('상장까지 보유', hold.map((r) => fiRow(r.label, r, order))) : '';
  const byYear = tbl('상장 연도', (M.by_year || []).map((r) => fiRow(String(r.year), r, order)));
  const dated = (M.hold || []).reduce((a, r) => a + (r.n || 0), 0);
  return mkSec('FI 의무보유기간', '', `${lwFilt('시장', 'ipoMk', [['ALL', '전체'], ['KOSPI', '코스피'], ['KOSDAQ', '코스닥']], mkS.ipoMk)}<div class="mk-tiles mk-tiles4">${tiles}</div>
    <div class="mk-sub">투자 시점별</div>${byG}
    <p class="mk-dim mk-foot">근거 미기재 ${o.unknown || 0}건, 상장주선인 투자분 ${o.uw || 0}건 제외. 코스닥 벤처금융, 전문투자자의 신주 취득분은 투자기간 2년 미만에 포함</p>
    ${byHold ? `<div class="mk-sub">상장까지 보유기간별</div>${byHold}<p class="mk-dim mk-foot">취득일 확인 ${dated}건(${mkNum(M.dated_share, 0)}%)</p>` : ''}
    <div class="mk-sub">상장 연도별</div>${byYear}`);
}

// ---------- 락업 풀릴 때 공모가 대비 주가 ----------
/* 데이터: mkS.ipoVal.fi_release(ipo_val.json, 원본 ipo_fi_lock.py release_stats). 회사당 한 건, 상장일 + 회사 FI 락업 날 종가 ÷ 공모가. 시장 필터는 mkS.ipoMk. */
function mkReleaseHTML() {
  const R = mkS.ipoVal?.fi_release, M = R?.markets?.[mkS.ipoMk];
  if (!M?.total?.n) return '';
  const row = (label, s) => (s?.n ? `<tr><td class="st"><b>${esc(String(label))}</b></td><td>${s.n}곳</td><td>${mkFew(mkPct(s.median), s.n)}</td><td>${mkFew(mkPct(s.mean), s.n)}</td><td>${mkFew(lkShare(s.below), s.n)}</td></tr>` : '');
  const tbl = (first, rows) => lkTbl([first, '회사 수', '공모가 대비 중앙값', '공모가 대비 평균', '공모가 하회'], rows);
  const o = M.out || {}, out = [['no_fi', 'FI 자료 없음'], ['no_basis', '근거 미기재'], ['future', '해제일 전'], ['delisted', '해제 전 상장폐지'], ['no_price', '시세 없음']].filter(([k]) => o[k]).map(([k, l]) => `${l} ${o[k]}곳`).join(', ');
  return mkSec('락업 풀릴 때 공모가 대비 주가', `<span class="mk-dim mk-hd">${esc(R.asof || '')} 종가까지</span>`, `<div class="mk-pair in"><div><div class="mk-sub">상장 연도별</div>${tbl('상장 연도', [row('전체', M.total), ...(M.by_year || []).map((r) => row(r.year, r))])}
    ${out ? `<p class="mk-dim mk-foot">${out} 제외</p>` : ''}</div>
    <div><div class="mk-sub">락업 기간별</div>${tbl('락업 기간', (M.by_lock || []).map((r) => row(r.label, r)))}</div></div>
    ${mkS.ipoMk === 'ALL' && R.by_market?.length ? `<div class="mk-sub">시장별</div>${tbl('시장', R.by_market.map((r) => row(r.market === 'KOSPI' ? '코스피' : '코스닥', r)))}` : ''}`);
}

function mkBandHTML() {
  const B = mkS.ipo?.band, M = B?.markets?.[mkS.ipoMk];
  if (!M) return '';
  const order = B.order || [['above', '상단 초과'], ['top', '상단'], ['in', '밴드 안'], ['bottom', '하단'], ['below', '하단 미만']];
  const years = (M.by_year || []).filter((r) => r.n);
  const stack = `<div class="lk-stack" role="img" aria-label="${esc(`상장 연도별 공모가 확정 위치 비중. ${years.map((r) => `${r.year}년 ${order.filter(([p]) => r.cnt?.[p]).map(([p, l]) => `${l} ${mkNum(r.pct[p], 1)}%`).join(', ')}`).join('. ')}`)}">${years.map((r) => `<div class="r"><b>${r.year}</b><div class="bar">${order.filter(([p]) => r.cnt?.[p]).map(([p, l]) => `<i style="width:${r.pct[p]}%;background:${LK_BAND_COLORS[p]}" title="${esc(`${l} ${r.cnt[p]}건 (${mkNum(r.pct[p], 1)}%)`)}"></i>`).join('')}</div></div>`).join('')}</div>
    ${mkLegend(order.map(([p, l]) => ({ name: l, color: LK_BAND_COLORS[p], value: lkShare(M.total?.pct?.[p]) })))}`;
  const dist = lkTbl(['상장 연도', '건수', ...order.map(([, l]) => l), '상단 초과폭'], years.map((r) => `<tr><td class="st"><b>${r.year}</b></td><td>${r.n}</td>${order.map(([p]) => `<td>${r.cnt?.[p] ? `<span title="${r.cnt[p]}건">${lkShare(r.pct[p])}</span>` : '-'}</td>`).join('')}<td>${mkPct(r.above_prem_mean)}</td></tr>`));
  const era = mkS.bandEra || 'all';
  const pos = (M.by_pos?.[era] || []).filter((r) => r.n);
  const part = (v, n, all) => (n != null && n < all && v != null ? mkPart(mkPct(v), n, all) : mkPct(v));
  const ret = pos.length ? lkTbl(['확정 위치', '건수', '시초가 평균', '시초가 중앙값', '1개월 평균', '6개월 평균', '6개월 하회'], pos.map((r) => `<tr><td class="st"><b>${esc(r.label)}</b></td><td>${r.n}</td><td>${mkPct(r.open_mean)}</td><td>${mkPct(r.open_median)}</td><td>${part(r.m1_mean, r.n_m1, r.n)}</td><td>${part(r.m6_mean, r.n_m6, r.n)}</td><td>${lkShare(r.m6_below)}</td></tr>`)) : '<div class="empty">데이터가 없습니다.</div>';
  return `${mkSec('공모가 확정 위치', '', `${stack}<div class="mk-sub">연도별 분포</div>${dist}`)}
    ${mkSec('확정 위치별 수익률', mkSeg('bandEra', [['all', '전체'], ['pre', '23.6 이전'], ['post', '23.6 이후']], era), ret)}`;
}

// ---------- 공모가 산정 멀티플 ----------
/* Pre-IPO 탭 › 공모가 › 공모가 산정 멀티플 — 증권신고서 '인수인의 의견'의 비교기업·멀티플·할인율·밴드.
   데이터: mkS.ipoVal = OneDrive data/ipo_val.json (00. 대시보드\market\ipo_val.py, 평일 19:10).
   market.js 도우미 사용: mkSec·mkTile·mkNum·mkPct·mkBars·esc. 시장 필터는 상단 mkS.ipoMk를 따른다.
   상태: mkS.valQ(종목 검색), mkS.valAll(전체 보기). */

const vlMed = (a, d = 1) => { const v = a.filter((x) => x != null && !Number.isNaN(+x)).map(Number).sort((x, y) => x - y); if (!v.length) return null; const m = v.length >> 1; return +(v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2).toFixed(d); };
const vlShare = (a) => { const v = a.filter((x) => x != null); return v.length ? Math.round((100 * v.filter(Boolean).length) / v.length) : null; };
const vlX = (v, d = 1) => (v == null ? '-' : `${mkNum(v, d)}배`);
const vlP = (v, d = 1) => (v == null ? '-' : `${mkNum(v, d)}%`);
const vlOk = (x) => !(x.flag && x.flag.includes('검증 불일치'));

function vlStat(g) {
  const per = g.filter((x) => x.method === 'PER'), ok = g.filter(vlOk);
  return {
    n: g.length, perN: per.length,
    per: vlMed(per.map((x) => x.peer_mult), 2),
    mult: vlMed(g.map((x) => x.peer_mult), 2),
    dlo: vlMed(ok.map((x) => x.disc_lo)), dhi: vlMed(ok.map((x) => x.disc_hi)),
    odisc: vlMed(ok.map((x) => x.offer_disc)),
    omult: vlMed(per.map((x) => x.offer_mult), 2),
    est: vlShare(g.map((x) => x.applied_metric?.est)),
    special: vlShare(g.map((x) => (x.track ? x.track === '기술특례' : null))),
    top: vlShare(g.map((x) => (x.offer_pos ? ['상단', '상단 초과'].includes(x.offer_pos) : null))),
    pv: vlMed(g.map((x) => x.applied_metric?.pv_rate)),
    open: vlMed(g.map((x) => x.r_open)),
  };
}
const vlGroup = (items, key) => { const m = new Map(); items.forEach((x) => { const k = key(x); if (k == null) return; if (!m.has(k)) m.set(k, []); m.get(k).push(x); }); return [...m.entries()]; };
const vlTbl = (head, rows) => `<div class="mk-scroll"><table class="mk-tbl vl-tbl"><thead><tr>${head.map((h, i) => `<th${i ? '' : ' class="st"'}>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
const vlRow = (label, s, cols) => `<tr><td class="st"><b>${esc(String(label))}</b></td>${cols.map((c) => `<td>${c(s)}</td>`).join('')}</tr>`;

function vlMetric(m) {
  if (!m) return '-';
  const ys = (m.years || []).map((v) => `'${String(v).slice(2)}`), y = ys.length > 1 ? `${ys[0]}～${ys[ys.length - 1]}` : ys[0] || '';
  const k = m.est == null ? '' : m.est ? '추정' : (m.kind || '실적');
  return `${esc([y, k].filter(Boolean).join(' ') || '-')}${m.pv_rate != null ? `<small>현가 ${mkNum(m.pv_rate, 0)}%</small>` : ''}`;
}

function mkValList() {
  const mk = mkS.ipoMk || 'ALL';
  const all = (mkS.ipoVal?.items || []).filter((x) => mk === 'ALL' || x.market === mk);
  const q = String(mkS.valQ || '').trim().toLowerCase();
  const rows = all.filter((x) => !q || `${x.name} ${x.code} ${(x.peers || []).join(' ')} ${x.method || ''} ${x.sector || ''}`.toLowerCase().includes(q))
    .sort((a, b) => String(b.listed).localeCompare(String(a.listed)));
  const shown = mkS.valAll || q ? rows : rows.slice(0, 20);
  return !shown.length ? '<div class="empty">검색 결과가 없습니다.</div>' : vlTbl(['회사', '방법', '비교기업', '멀티플', '적용 이익', '할인율', '밴드', '공모가', '시초가'], shown.map((x) => {
    const peers = (x.peers || []).join(', ');
    const sub = String(x.listed || '').slice(2).replace(/-/g, '.'), tip = [x.market === 'KOSPI' ? '코스피' : '코스닥', x.track === '기술특례' ? '기술특례' : ''].filter(Boolean).join(', ');
    const band = x.band_lo ? `${mkNum(x.band_lo, 0)}～${mkNum(x.band_hi, 0)}` : '-';
    return `<tr>
      <td class="st" title="${esc(tip)}"><a class="vl-co" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer"><b>${esc(x.name)}</b></a><small>${esc(sub)}</small></td>
      <td>${esc(x.method || '-')}</td>
      <td class="vl-peers" title="${esc(peers)}">${esc(peers || '-')}</td>
      <td class="${vlOk(x) ? '' : 'vl-flag'}"${x.flag ? ` title="${esc(x.flag)}"` : ''}>${vlX(x.peer_mult, 2)}</td>
      <td>${vlMetric(x.applied_metric)}</td>
      <td>${x.disc_lo == null ? '-' : `${mkNum(x.disc_lo, 1)}～${mkNum(x.disc_hi, 1)}%`}</td>
      <td>${band}</td>
      <td>${mkNum(x.offer, 0)}${x.offer_pos ? `<small>${esc(x.offer_pos)}</small>` : ''}</td>
      <td>${mkPct(x.r_open)}</td></tr>`;
  })) + (!q && rows.length > 20 ? `<button type="button" class="btn mk-more in" data-mk-valall>${mkS.valAll ? '최근 20건만' : `전체 ${rows.length}건 보기`}</button>` : '');
}
function mkValHTML() {
  const d = mkS.ipoVal;
  if (!d?.items?.length) return '';
  const mk = mkS.ipoMk || 'ALL';
  const all = d.items.filter((x) => mk === 'ALL' || x.market === mk);
  const base = all.filter((x) => x.method && x.peer_mult != null);
  if (!base.length) return '';
  const T = vlStat(base);
  const tiles = [
    mkTile('PER 중앙값', mkNum(T.per, 1), '배', `${T.perN}건`),
    mkTile('할인율 중앙값', `${mkNum(T.dlo, 1)}～${mkNum(T.dhi, 1)}`, '%', `공모가 ${vlP(T.odisc)}`),
    mkTile('확정가 PER 중앙값', mkNum(T.omult, 1), '배', ''),
    mkTile('기술특례 비중', T.special ?? '-', '%', `추정이익 ${vlP(T.est, 0)}`),
  ].join('');

  // PER 분포
  const B = [['～15', 0, 15], ['15', 15, 20], ['20', 20, 25], ['25', 25, 30], ['30', 30, 35], ['35', 35, 40], ['40～', 40, 1e9]];
  const pers = base.filter((x) => x.method === 'PER').map((x) => x.peer_mult);
  const dist = pers.length ? `<div class="mk-sub">PER 분포</div><div class="vl-dist">${mkBars(B.map(([l, a, b]) => [l, pers.filter((v) => v >= a && v < b).length]))}</div>` : '';

  const C = {
    n: (s) => s.n, per: (s) => vlX(s.per), mult: (s) => vlX(s.mult), dlo: (s) => vlP(s.dlo), dhi: (s) => vlP(s.dhi),
    odisc: (s) => vlP(s.odisc), omult: (s) => vlX(s.omult), est: (s) => vlP(s.est, 0), special: (s) => vlP(s.special, 0),
    top: (s) => vlP(s.top, 0), pv: (s) => vlP(s.pv, 0), open: (s) => mkPct(s.open), share: (s) => vlP(Math.round((100 * s.n) / base.length), 0),
  };
  const years = vlGroup(base, (x) => String(x.listed).slice(0, 4)).sort((a, b) => b[0].localeCompare(a[0]));
  const byYear = vlTbl(['연도', '건수', 'PER', '최소 할인율', '최대 할인율', '공모가 할인율', '확정가 PER', '추정이익', '기술특례', '상단 확정'],
    years.map(([y, g]) => vlRow(y, vlStat(g), [C.n, C.per, C.dlo, C.dhi, C.odisc, C.omult, C.est, C.special, C.top])));
  const meths = vlGroup(base, (x) => x.method).sort((a, b) => b[1].length - a[1].length);
  const byMethod = vlTbl(['방법', '건수', '비중', '멀티플', '최소 할인율', '최대 할인율', '공모가 할인율', '추정이익', '시초가'],
    meths.map(([m, g]) => vlRow(m, vlStat(g), [C.n, C.share, C.mult, C.dlo, C.dhi, C.odisc, C.est, C.open])));
  const tracks = vlGroup(base, (x) => x.track).sort((a, b) => b[1].length - a[1].length);
  const byTrack = vlTbl(['구분', '건수', 'PER', '최소 할인율', '최대 할인율', '공모가 할인율', '추정이익', '현가 할인율', '시초가'],
    tracks.map(([t, g]) => vlRow(t, vlStat(g), [C.n, C.per, C.dlo, C.dhi, C.odisc, C.est, C.pv, C.open])));
  const secs = vlGroup(base, (x) => x.sector || '기타').sort((a, b) => b[1].length - a[1].length);
  const bySector = vlTbl(['업종', '건수', 'PER 건수', 'PER', '멀티플', '최소 할인율', '최대 할인율', '확정가 PER', '시초가'],
    secs.map(([s, g]) => { const st = vlStat(g); return vlRow(s, st, [C.n, (z) => z.perN, C.per, C.mult, C.dlo, C.dhi, C.omult, C.open]); }));

  const search = `<div class="nw-search mk-q"><span class="nw-sic">${ico('search', 'sm')}</span><input class="input" id="mk-valq" type="search" placeholder="회사·비교기업 검색" value="${esc(mkS.valQ || '')}"></div>`;
  return `${mkSec('공모가 산정 멀티플', '', `<div class="mk-tiles mk-tiles4">${tiles}</div>${dist}
      <div class="mk-sub">연도별</div>${byYear}
      <div class="mk-sub">평가 방법별</div>${byMethod}
      <div class="mk-sub">상장 방식별</div>${byTrack}
      <div class="mk-sub">업종별</div>${bySector}`)}
    ${mkSec('종목별 공모가 산정', search, `<div id="mk-val-list">${mkValList()}</div>`)}`;
}

// ---------- PE 동향 ----------
// 공표 통계(2026-11-04 조사): [항목, 기간, 수치, 출처 URL, 출처]
const MK_PE_REF = [
  ['국내 M&A(완료 기준)', '2026 상반기', '46.98조, 244건 (전년 동기 28.39조, 222건)', 'https://v.daum.net/v/20260703053219409', '서울경제 시그널'],
  ['국내 M&A(발표 기준)', '2026 상반기', '20.06조 (전년 동기 9.33조)', 'https://v.daum.net/v/20260703053219409', '서울경제 시그널'],
  ['국내 M&A 중 PEF 비중', '2024 무렵', '50% 이상', 'https://www.bain.com/contentassets/9229ac35d4b04498b18b97057f878dd4/bain-251112--pef--20------final.pdf', 'Bain'],
  ['상장사 메자닌 발행액', '2024 / 2025 / 2026 상반기', '8.51조 / 10.73조 / 8조 초과', 'https://news.mtn.co.kr/news-detail/2026083115593299777', '예탁결제원(MTN)'],
  ['신규 벤처투자', '2025', '13.6조, 8,542건', 'https://www.etoday.co.kr/news/view/2556683', '중기부(이투데이)'],
  ['신규 벤처투자 중 업력 7년 초과', '2025', '54.4%(7.4조)', 'https://www.etoday.co.kr/news/view/2556683', '중기부(이투데이)'],
  ['VC 회수 중 IPO 비중', '2026.1~5', '40.6%', 'https://www.hankyung.com/article/2026071325041', '벤처캐피탈협회(한국경제)'],
  ['모태펀드 1차 정시 선정', '2026', '8,750억 출자, 60개 펀드 1.75조', 'https://www.newsis.com/view/NISX20260429_0003610980', '중기부(뉴시스)'],
  ['국민연금 국내 벤처 위탁', '2026', '4,000억, 최대 6곳 (예년 약 2,000억)', 'https://news.bizwatch.co.kr/article/finance/2026/04/03/0025', '비즈워치'],
  ['우정사업본부 PEF 출자', '2026', '2,450억 (루키 450억 이내)', 'https://dealsite.co.kr/articles/171281', '딜사이트'],
  ['글로벌 바이아웃 EV/EBITDA 중앙값', '최근', '약 12배 (국내 단독 공개치 없음)', 'https://www.bain.com/contentassets/9229ac35d4b04498b18b97057f878dd4/bain-251112--pef--20------final.pdf', 'Bain'],
];
// 금감원 기관전용 사모펀드 현황(2025년 말, 2026-06-17 발표)
const MK_PEF = [['신규 출자약정', '27.8', '조', '역대 최대, +44.8%'], ['미집행 약정', '43.2', '조', '2024년 말 36.1조'], ['신설 펀드', '211', '개', '2024년 173개'],
  ['투자 집행', '28.1', '조', '경영참여형 23.7조'], ['회수', '20.6', '조', '최종 회수 13.9조'], ['GP', '455', '곳', [['대형', '45'], ['중형', '163'], ['소형', '247']]]];
const mkBars = (rows) => { const mx = Math.max(1, ...rows.map((r) => r[1])); return `<div class="mk-bars">${rows.map(([l, v]) => `<div class="b"><span class="v">${v}</span><i style="height:${Math.round((v / mx) * 100)}%"></i><span class="l">${esc(l)}</span></div>`).join('')}</div>`; };
const mkMd = (s) => esc(String(s || '').slice(5).replace('-', '/'));
function mkYesimHTML() {
  const d = mkS.yesim; if (!d?.items) return '';
  const it = d.items.filter((x) => x.type !== '스팩합병');
  const months = []; for (let i = 11; i >= 0; i--) { const t = new Date(); t.setDate(1); t.setMonth(t.getMonth() - i); months.push(`${t.getFullYear()}-${pad(t.getMonth() + 1)}`); }
  const bars = months.map((m) => [`${+m.slice(5)}월`, it.filter((x) => String(x.filed).startsWith(m)).length]);
  const q3 = ymd(addDays(new Date(), -91)), y1 = ymd(addDays(new Date(), -365));
  const cnt = (s) => it.filter((x) => x.status === s).length;
  const W = d.timeline?.withdraw || {}; // 철회 칸도 철회율과 같은 18개월 청구 기준(목록 items는 철회·상장이 180일 안만 있음)
  const brk = {}; it.filter((x) => x.filed >= y1).forEach((x) => String(x.broker || '').split(/,\s*/).filter(Boolean).forEach((b) => { brk[b] = (brk[b] || 0) + 1; }));
  const top = Object.entries(brk).sort((a, b) => b[1] - a[1]).slice(0, 6);
  return mkSec('예비심사 파이프라인', `<a class="ipo-a" href="#deals/yesim">딜소싱 상장 준비${ico('right', 'sm')}</a>`, `
    <div class="mk-tiles mk-tiles4">${mkTile('심사 중', cnt('심사중'), '곳', '')}${mkTile('최근 3개월 청구', it.filter((x) => x.filed >= q3).length, '곳', '')}${mkTile('철회', W.withdrawn ?? '-', '건', mkKv([['승인', W.approved], ['상장', W.listed], ['기간', W.months ? `최근 ${W.months}개월 청구` : '']]))}${mkWdTile(W)}</div>
    <div class="mk-sub">월별 청구 건수</div>${mkBars(bars)}
    ${top.length ? `<div class="mk-sub">최근 1년 상장주선인</div><ul class="mk-rank mk-inline">${top.map(([n, v]) => `<li><span>${esc(n)}</span><b>${v}</b></li>`).join('')}</ul>` : ''}`);
}
/* 회수 시간표 — 진입 시점별 '상장까지 + 락업'. 값은 yesim.json timeline 중앙값을 더한 것(매일 바뀜), 옆 칸은 회사별 실측 timeline.fi_exit(상장일 - 청구일 + 그 회사 FI 락업 중앙값).
   표본이 MK_FEW곳보다 적은 값은 점선 밑줄(mk-part) */
const MK_FEW = 20;
// 철회율 = 철회 ÷ (승인 + 상장 + 철회). yesim.json timeline.withdraw(딜레이더 mandate.py)만 씀: 회수 시간과 심사 현황이 같은 값
const mkWdTile = (w) => mkTile('철회율', w?.rate == null ? '-' : mkNum(w.rate, 0), '%', w?.rate == null ? '' : mkKv([['분모', `${w.n}건`], ['기간', `최근 ${w.months}개월 청구`]]));
const mkFew = (html, n, tip) => (n < MK_FEW ? `<span class="mk-part" title="${esc(tip || `${n}곳 기준`)}">${html}</span>` : html);
function mkExitHTML() {
  const t = mkS.yesim?.timeline; if (!Array.isArray(t?.stages)) return '';
  // 주관사 선정 → 청구는 '상장까지 걸리는 기간'과 같은 값(증권신고서 대표주관계약 체결일, tl_hist r18). 없으면 기사 기준 yesim 값
  const hm = mkS.ipoVal?.tl_hist?.stages?.find?.((s) => s.key === 'mandate_filed')?.by?.r18;
  const st = (k) => t.stages.find((s) => s.key === k), M = hm?.median != null ? hm : st('mandate_filed'), F = st('filed_listed'), A = st('approved_listed');
  const rows = [['주관사 선정 직후', '', [['주관사 선정 → 청구', M], ['청구 → 상장', F]]], ['예심 청구 직전', '', [['청구 → 상장', F]]], ['승인 직후', '구주', [['승인 → 상장', A]]]]
    .filter(([, , p]) => p.every(([, s]) => s?.median != null));
  if (!rows.length) return '';
  const body = rows.map(([l, sub, p]) => {
    const sum = p.reduce((a, [, s]) => a + s.median, 0), n = Math.min(...p.map(([, s]) => s.n ?? 0)), tip = p.map(([k, s]) => `${k} ${mkNum(s.median, 1)}개월, ${s.n ?? 0}곳`).join('\n');
    return `<tr><td class="st" title="${esc(tip)}"><b>${l}</b>${sub ? `<small>${sub}</small>` : ''}</td>${[0, 1, 3, 6].map((m) => `<td class="strong">${mkFew(mkNum(sum + m, 1), n, tip)}</td>`).join('')}<td title="${esc(tip)}">${n}곳</td></tr>`;
  });
  const x = t.fi_exit, md = (s) => { const d = String(s || '').split('-'); return d.length === 3 ? `${+d[1]}/${+d[2]}` : ''; };
  const side = `${x?.median != null ? mkTile('청구 → FI 락업 해제 실측 중앙값', mkNum(x.median, 1), '개월', mkKv([x.p25 != null && ['보통', `${mkNum(x.p25, 1)}～${mkNum(x.p75, 1)}개월`], ['표본', `${x.n}곳`], ['락업 중앙값', x.lock_median == null ? '' : `${mkNum(x.lock_median, 1)}개월`], ['락업 기준일', md(x.lock_asof)]])) : ''}${t.withdraw?.rate != null ? mkWdTile(t.withdraw) : ''}`;
  const real = side ? `<div class="mk-tiles">${side}</div>` : '';
  return mkSec('회수 시간표', `<span class="mk-dim mk-hd">단위 개월, ${esc(t.asof || '')} 기준</span>`, `<div class="mk-ex2">${lkTbl(['들어가는 시점', '상장<wbr>까지', '락업 1개월', '락업 3개월', '락업 6개월', '표본'], body).replace('mk-tbl"', 'mk-tbl mk-ex"')}${real}</div>`);
}
/* 상장까지 걸리는 기간 — data/yesim.json timeline(딜레이더가 매일 09:10 계산, 형식은 딜레이더\CONTRACT.md).
   stages: [{key,label,n,median,p25,p75,mean}], pending: {n,over4m,median}, mandateCases: [{name,selected,filed,months}]. 표본 4곳 미만이면 범위는 '표본 부족' */
/* 연도별과 기술성 평가 구간 — mkS.ipoVal.tl_hist(00. 대시보드\market\ipo_timeline.py, ipo_val.py가 평일 19:10 싣음).
   stages: [{key,group,label,sub,total,by:{r18|연도: {n,median,p25,p75,mean}}}], tech: 기평 날짜를 찾은 곳 수. 연도는 상장 연도(철회는 철회 연도).
   연도 고르기(mkS.tlYr): 표가 이미 다섯 칸이라 연도를 열로 늘리면 폰에서 못 읽어서, 카드 안에서 한 해씩 바꿔 보게 함(2026-12-08) */
const MK_TL_GROUPS = ['단계별', '상장 방식별', '기술성 평가', '철회'];
/* 2026-12-08 오후: 주관사 선정일을 증권신고서 대표주관계약 체결일로(tl_hist mandate_*). 기사로 잡은 yesim mandate_filed(11곳 안팎)는 표본이 적고
   이미 청구한 회사만 잡혀 짧게 나와서, 최근 18개월도 주관사 선정·기평 구간은 tl_hist r18을 쓰고 나머지 단계(청구 → 승인 등)만 yesim 값 */
const MK_TL_OWN = (s) => s.group === '기술성 평가' || /^(mandate_|apply_result)/.test(s.key);
function mkTlStages(t, H, yr) {
  if (!H) return t?.stages || [];
  if (yr === 'r18') {
    const y = (k) => (t?.stages || []).find((s) => s.key === k);
    const own = H.stages.map((s) => (MK_TL_OWN(s) || !y(s.key) ? { ...s, ...(s.by?.r18 || { n: 0 }) } : { ...s, ...y(s.key) }));
    return [...own, ...(t?.stages || []).filter((s) => !H.stages.some((h) => h.key === s.key))];
  }
  return H.stages.map((s) => ({ ...s, ...(s.by?.[yr] || { n: 0 }) }));
}
/* 2026-12-08 사용자 '여기 UI 너무 가독/가시성 떨어져': 맨 위 경로 흐름(기평 신청 → 기평 결과 → 예심 청구 → 승인 → 상장, 칸 사이 중앙값, 오른쪽 합계),
   아래 표는 묶음 탭(mkS.tlGrp)으로 한 번에 한 묶음. 보통 범위는 탭 안 같은 축 막대, 평균은 행 툴팁.
   위 숫자 네 칸(청구 → 상장 등)은 흐름과 겹쳐 빼고, 흐름에 없는 '지금 심사 중'만 연도 줄 오른쪽에 남김 */
/* 같은 날 오후 사용자 '맨 왼쪽에 주관사 선정도, 기평 신청 → 기평 결과에도 n개월': 점 여섯 개(주관사 선정 → 기평 신청 → 기평 결과 → 예심 청구 → 승인 → 상장).
   기평을 안 거친 회사가 많아 위 괄호 두 줄(높은 줄 주관사 선정 → 청구, 낮은 줄 기평 신청 → 청구), 합계는 흐름 아래 한 줄. 표본 3곳 미만은 숫자 대신 '표본 부족' */
const mkTlOk = (s) => s && s.median != null && (s.n ?? 0) > 0;
const MK_TL_MIN = 3;
const MK_TL_GAP = { '주관사 선정>기평 신청': 'mandate_apply', '기평 신청>기평 결과': 'apply_result', '기평 결과>예심 청구': 'result_filed',
  '주관사 선정>예심 청구': 'mandate_filed', '예심 청구>승인': 'filed_approved', '승인>상장': 'approved_listed' };
function mkTlFlow(st, u, mo, tip) {
  const ok = (k) => mkTlOk(st(k)), tech = ok('result_filed') || ok('apply_filed'), man = ok('mandate_filed');
  const nodes = [...(man ? ['주관사 선정'] : []), ...(tech ? ['기평 신청', '기평 결과'] : []), '예심 청구', '승인', '상장'], N = nodes.length;
  const gaps = nodes.slice(1).map((n, i) => st(MK_TL_GAP[`${nodes[i]}>${n}`]));
  if (!gaps.some(mkTlOk)) return '';
  const fi = nodes.indexOf('예심 청구');
  const brs = [man && tech && [st('mandate_filed'), '주관사 선정 → 청구', 0], tech && ok('apply_filed') && [st('apply_filed'), '기평 신청 → 청구', nodes.indexOf('기평 신청')]].filter(Boolean);
  const few = (s) => !mkTlOk(s) || s.n < MK_TL_MIN;
  const val = (s) => (few(s) ? '<span class="mk-dim fx">표본 부족</span>' : `<span class="fv"><b>${mkFew(mo(s.median), s.n, tip(s))}</b><em>${esc(u)}</em></span><small>${s.n}곳</small>`);
  const R = brs.length;   // 괄호 줄 수만큼 아래 줄을 내림
  const h = `<div class="mk-fl-h" style="grid-template-columns: var(--mk-fl-nd) repeat(${N - 1}, minmax(0, 1fr) var(--mk-fl-nd)); grid-template-rows: ${'auto '.repeat(R)}auto 12px auto">
    ${brs.map(([s, l, a], r) => `<div class="br" style="grid-row: ${r + 1}; grid-column: ${2 * a + 1} / ${2 * fi + 2}"><span><i>${l}</i>${val(s)}</span></div>`).join('')}
    ${gaps.map((s, j) => `<div class="gv" style="grid-row: ${R + 1}; grid-column: ${2 * j + 2}">${val(s)}</div>`).join('')}<div class="ln" style="grid-row: ${R + 2}"></div>
    ${nodes.map((n, i) => `<i class="dt${i === N - 1 ? ' end' : ''}" style="grid-row: ${R + 2}; grid-column: ${2 * i + 1}"></i><span class="nm" style="grid-row: ${R + 3}; grid-column: ${2 * i + 1}">${n}</span>`).join('')}</div>`;
  const cum = brs.length ? `<span class="cum">${brs.map(([s, l]) => `<span><i>${esc(l.split(' → ')[0])}부터</i>${val(s)}</span>`).join('')}</span>` : '';
  const v = `<ol class="mk-fl-v">${nodes.map((n, i) => `${i === fi && cum ? `<li class="gp cm"><i class="k">예심 청구까지</i>${cum}</li>` : ''}<li class="nd${i === N - 1 ? ' end' : ''}"><i></i>${n}</li>${i < N - 1 ? `<li class="gp">${val(gaps[i])}</li>` : ''}`).join('')}</ol>`;
  const sums = [[man ? st('mandate_listed') : null, '주관사 선정 → 상장'], [tech ? st('apply_listed') : null, '기평 신청 → 상장'], [st('filed_listed'), '예심 청구 → 상장']].filter(([s]) => mkTlOk(s));
  const sum = sums.length ? `<div class="mk-fl-sum">${sums.map(([s, l]) => `<div><small>${l}</small>${few(s) ? '<strong class="mk-dim fx">표본 부족</strong>' : `<strong>${mkFew(mo(s.median), s.n, tip(s))}<em>${esc(u)}</em></strong><p>${s.n}곳</p>`}</div>`).join('')}</div>` : '';
  return `<div class="mk-fl${sum ? '' : ' one'}${N > 5 ? ' six' : ''}"><div class="mk-fl-p">${h}${v}</div>${sum}</div>`;
}
function mkTimelineHTML() {
  const t = mkS.yesim?.timeline, H = mkS.ipoVal?.tl_hist?.stages ? mkS.ipoVal.tl_hist : null;
  if (!(t?.stages?.length || H)) return '';
  const years = (H?.years || []).slice(0, 5), yr = years.includes(mkS.tlYr) && H ? mkS.tlYr : 'r18';
  const stages = mkTlStages(t, H, yr).sort((a, b) => MK_TL_GROUPS.indexOf(a.group) - MK_TL_GROUPS.indexOf(b.group));
  const u = t?.unit || H?.unit || '개월', mo = (v) => (v == null ? '-' : mkNum(v, 1));
  const st = (k) => stages.find((s) => s.key === k);
  const tip = (s) => [`${s.n ?? 0}곳 기준`, s.p25 != null && s.p75 != null ? `보통 ${mo(s.p25)}～${mo(s.p75)}${u}` : '', s.mean != null ? `평균 ${mo(s.mean)}${u}` : ''].filter(Boolean).join(', ');
  const p = t?.pending || {};
  const pend = yr === 'r18' && p.n != null ? `<span class="mk-kvs mk-tl-pend">${mkKv([['지금 심사 중', `<b>${p.n}곳</b>`], ['4개월 넘음', `${p.over4m ?? 0}곳`], ['중앙', p.median != null ? `${mo(p.median)}${esc(u)}째` : '']])}</span>` : '';
  // 묶음(group: 단계별 → 상장 방식별 → 기술성 평가 → 철회)마다 탭 하나. sub = 이름 아래 회색 설명, total = 합계 줄(위 선 + 굵게). 사용자 11/9 '아래 줄이 무엇인지 모르겠다'
  const groups = [];
  stages.forEach((s) => { const g = s.group || ''; let x = groups.find((y) => y.g === g); if (!x) groups.push(x = { g, rows: [] }); x.rows.push(s); });
  const cur = groups.find((x) => x.g === mkS.tlGrp) || groups[0], rows = cur?.rows || [];
  const tc = H?.tech, gtip = (g) => (g === '기술성 평가' && H ? `${H.tech_basis || ''}${tc ? `\n기술특례 ${tc.target}곳 중 신청일 ${tc.apply}곳, 결과 통지일 ${tc.result}곳(일까지 ${tc.result_day}곳)` : ''}` : '');
  const med = (s) => (s.median == null ? '-' : (s.n ?? 0) < MK_TL_MIN ? '<span class="mk-dim">표본 부족</span>' : `${mo(s.median)}${esc(u)}`);
  const mx = Math.max(2, Math.ceil(Math.max(...rows.map((s) => Math.max(s.p75 ?? 0, s.median ?? 0))) / 2) * 2), pc = (v) => +(v / mx * 100).toFixed(1);
  const rg = (s) => ((s.n ?? 0) < 4 || s.p25 == null || s.p75 == null ? '<span class="mk-dim">표본 부족</span>'
    : `<span class="mk-rg"><span class="n">${mo(s.p25)}～${mo(s.p75)}</span><span class="bar"><i style="left: ${pc(s.p25)}%; width: ${+(pc(s.p75) - pc(s.p25)).toFixed(1)}%"></i>${s.median != null ? `<b style="left: ${pc(s.median)}%"></b>` : ''}</span></span>`);
  const mtip = (s) => (s.mean == null ? '' : ` title="평균 ${mo(s.mean)}${esc(u)}"`);
  const tabs = groups.length ? `<div class="mk-tl-tabs" role="tablist">${groups.map(({ g }) => `<button type="button" role="tab" data-mk-seg="tlGrp" data-v="${esc(g)}" aria-selected="${g === cur.g}" class="${g === cur.g ? 'on' : ''}"${gtip(g) ? ` title="${esc(gtip(g))}"` : ''}>${esc(g || '전체')}</button>`).join('')}${yr === 'r18' ? '' : `<span class="mk-unit">${esc(yr)}년 ${cur.g === '철회' ? '철회' : '상장'}</span>`}</div>` : '';
  const table = `<div class="mk-scroll mk-tl-t"><table class="mk-tbl mk-tl"><thead><tr><th class="st">구간</th><th>중앙값</th><th>표본</th><th>보통 범위(25～75%)</th></tr></thead><tbody>${rows.map((s) => `<tr${s.total ? ' class="mk-tl-tot"' : ''}${mtip(s)}>
    <td class="st"><b>${esc(s.label)}</b>${s.sub ? `<small>${esc(s.sub)}</small>` : ''}</td><td class="strong">${med(s)}</td><td>${s.n ?? 0}곳</td><td>${rg(s)}</td></tr>`).join('')}</tbody></table></div>
    <div class="mk-tl-m">${rows.map((s) => `<div class="mk-tl-mr${s.total ? ' tot' : ''}"${mtip(s)}><div class="r1"><div class="l"><b>${esc(s.label)}</b>${s.sub ? `<small>${esc(s.sub)}</small>` : ''}</div>
      <div class="v"><b>${med(s)}</b><small>${s.n ?? 0}곳</small></div></div><div class="r2">${rg(s)}</div></div>`).join('')}</div>`;
  const note = tc && cur?.g === '기술성 평가' ? `<p class="mk-tl-note">기술성 평가는 기술특례 상장사 증권신고서 기재 기준, 결과 통지일이 월까지만 적힌 곳은 15일로 계산</p>` : '';
  const mc = yr === 'r18' && cur?.g === '단계별' && Array.isArray(t?.mandateCases) ? t.mandateCases.filter((c) => c && c.name) : [];
  const ym = (s) => esc(String(s || '').slice(2, 7).replace('-', '.')); // 해를 넘기는 사례가 많아 연·월로(24.11)
  const cases = mc.length ? `<div class="mk-sub">최근 기사로 본 주관사 선정 → 청구 사례</div><ul class="mk-rank mk-inline">${mc.map((c) => `<li><span>${esc(c.name)} <span class="mk-dim">${ym(c.selected)} → ${ym(c.filed)}</span></span><b>${mo(c.months)}${esc(u)}</b></li>`).join('')}</ul>` : '';
  const seg = years.length ? mkSeg('tlYr', [['r18', '최근 18개월'], ...years.map((y) => [y, y])], yr) : '';
  const asof = yr === 'r18' ? t?.asof : H?.asof;
  return mkSec('상장까지 걸리는 기간', asof ? `<span class="mk-dim mk-hd">${esc(asof)} 기준</span>` : '', `
    ${seg || pend ? `<div class="mz-subrow mk-tl-yr">${seg}${pend}</div>` : ''}${mkTlFlow(st, u, mo, tip)}${tabs}${table}${note}${cases}`);
}
function mkBidsHTML() {
  const d = mkS.bids; if (!d?.items) return '';
  const it = d.items, live = ['매각 추진', '주관사 선정', '예비입찰', '숏리스트', '본입찰', '우선협상'];
  const n = (f) => it.filter(f).length;
  const pick = it.filter((x) => x.fit === '상' || (x.fit === '중' && live.includes(x.stage))).sort((a, b) => String(b.last).localeCompare(String(a.last))).slice(0, 8);
  const adv = (d.advisors || []).map((a) => [a.name, (a.ids || []).length]).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return mkSec('바이아웃·입찰 딜', '', `
    <div class="mk-tiles mk-tiles4">${mkTile('진행 중 매각', n((x) => live.includes(x.stage)), '건', '')}${mkTile('계약·우선협상', n((x) => ['계약', '우선협상'].includes(x.stage)), '건', '')}${mkTile('회생 M&A', n((x) => x.stage === '회생 M&A'), '건', '')}${mkTile('우리가 낄 여지 상', n((x) => x.fit === '상'), '건', mkKv([['중', `${n((x) => x.fit === '중')}건`]]))}</div>
    ${pick.length ? `<div class="mk-sub">눈여겨볼 딜</div><div class="mk-scroll"><table class="mk-tbl"><thead><tr><th class="st">대상</th><th>단계</th><th>매각자</th><th>자문사</th><th>최근</th></tr></thead><tbody>${pick.map((x) => `<tr><td class="st"><b>${esc(x.name)}</b><small>${esc(x.sector || '')}</small></td><td>${esc(x.stage)}</td><td>${esc(x.seller || '-')}</td><td>${esc(x.advisor || '-')}</td><td class="mk-dim">${mkMd(x.last)}</td></tr>`).join('')}</tbody></table></div>` : ''}
    ${adv.length ? `<div class="mk-sub">자문사별 딜 수</div><ul class="mk-rank mk-inline">${adv.map(([a, v]) => `<li><span>${esc(a)}</span><b>${v}</b></li>`).join('')}</ul>` : ''}`);
}
/* PE 동향 › 메자닌 · 유상증자 — data/mezz.json(00. 대시보드\market\mezz.py, 평일 19:00)을 mkS.mezz로 읽어 그림.
   market.js 도우미(mkSec·mkTile·mkBars·mkSeg·mkNum·mkMd·esc)를 그대로 씀. 필터 상태는 mkS.mzBar·mzType·mzAll·mzInv
   (market.js의 [data-mk-seg] 클릭 처리가 mkS[key]=값 → mkDraw() 하므로 따로 핸들러가 필요 없음). */
const MZ_TYPES = [['all', '전체'], ['CB', 'CB'], ['BW', 'BW'], ['EB', 'EB'], ['유증', '유증']];
const MZ_INV = [['all', '전체'], ['pv', 'PEF·VC'], ['fund', '자산운용'], ['sec', '증권사']];
const mzEok = (v) => (v == null ? '-' : Math.abs(v) >= 10000 ? `${mkNum(v / 10000, 2)}조` : `${mkNum(v, 0)}억`);
const mzTileAmt = (label, v, n) => (v != null && Math.abs(v) >= 10000 ? mkTile(label, mkNum(v / 10000, 2), '조', `${n ?? 0}건`) : mkTile(label, mkNum(v, 0), '억', `${n ?? 0}건`));
const mzRate = (v) => (v == null ? '-' : `${mkNum(v, 1)}%`);

function mzInvShort(list) {
  if (!list?.length) return '';
  const g = {};
  list.forEach((i) => { const k = i.house || i.name; g[k] = (g[k] || 0) + (i.amt || 0) + 1e-6; });
  const names = Object.entries(g).sort((a, b) => b[1] - a[1]).map(([n]) => n);
  return `${names[0]}${names.length > 1 ? ` 외 ${names.length - 1}` : ''}`;
}
// 조건 칸: 큰 글씨 하나(채권은 만기이자율, 유증은 발행가) + 아래 작은 줄 하나. 나머지는 마우스를 올리면(mzCondFull). 유증 방식은 종류 칸에 이미 있다
function mzCond(x) {
  if (x.type === '유증') return x.conv_price ? `${mkNum(x.conv_price, 0)}원${x.pref ? '<small>우선주</small>' : ''}` : x.pref ? '우선주' : '<span class="mk-dim">-</span>';
  return `만기 ${mzRate(x.ytm)}<small>표면 ${mzRate(x.coupon)}</small>`;
}
function mzCondFull(x) {
  const a = x.type === '유증' ? [x.method, x.pref ? '우선주' : ''] : [`표면 ${mzRate(x.coupon)}`, `만기 ${mzRate(x.ytm)}`, x.type === 'EB' ? (x.ex?.self ? '자사주' : x.ex?.target || '') : x.refix_pct ? `하한 ${x.refix_pct}%` : ''];
  if (x.type !== '유증' && x.conv_price) a.push(`${x.type === 'CB' ? '전환가' : x.type === 'BW' ? '행사가' : '교환가'} ${mkNum(x.conv_price, 0)}원`);
  if (x.maturity) a.push(`만기일 ${x.maturity}`);
  if (x.pay) a.push(`납입 ${x.pay}`);
  if (x.ex?.shares) a.push(`교환대상 ${mkNum(x.ex.shares, 0)}주${x.ex.pct_calc ?? x.ex.pct ? ` ${mkNum(x.ex.pct_calc ?? x.ex.pct, 2)}%` : ''}`);
  return a.filter(Boolean).join(', ');
}

function mkMezzHTML() {
  const d = mkS.mezz; if (!d?.summary?.last3m) return '';
  const s = d.summary.last3m, bar = mkS.mzBar || 'mezz', ty = mkS.mzType || 'all', inv = mkS.mzInv || 'all';
  const tiles = [
    mzTileAmt('CB', s.cb, s.cb_n), mzTileAmt('BW', s.bw, s.bw_n), mzTileAmt('EB', s.eb, s.eb_n), mzTileAmt('제3자배정 유증', s.rights_3rd_ex ?? s.rights_3rd, s.rights_3rd_ex_n ?? s.rights_3rd_n),
    mkTile('사모 비중', s.private_pct == null ? '-' : mkNum(s.private_pct, 0), '%', ''),
    mkTile('평균 표면이자율', s.coupon_avg == null ? '-' : mkNum(s.coupon_avg, 2), '%', ''),
    mkTile('평균 만기이자율', s.ytm_avg == null ? '-' : mkNum(s.ytm_avg, 2), '%', ''),
    mkTile('리픽싱 70%', s.refix70_pct == null ? '-' : mkNum(s.refix70_pct, 0), '%', ''),
  ].join('');

  const months = (d.monthly || []).slice(-12);
  const [ay, am, ad] = String(d.asof || '').split('-').map(Number);   // 진행 중인 달은 'M/D까지'로(시장동향 노트 11-2절)
  const open = ad && ad < new Date(ay, am, 0).getDate() ? `${ay}-${pad(am)}` : '';
  const bars = months.map((m) => [m.ym === open ? `${am}/${ad}까지` : `${+m.ym.slice(5)}월`, +(((bar === 'r3' ? (m.rights_3rd_ex ?? m.rights_3rd) : m.mezz) || 0) / 10000).toFixed(1)]);

  const rows = (d.recent || []).filter((x) => ty === 'all' || x.type === ty);
  const shown = mkS.mzAll ? rows : rows.slice(0, 20);
  const table = rows.length ? `<div class="mk-scroll"><table class="mk-tbl mz-tbl"><thead><tr><th class="st">회사</th><th>종류</th><th>금액</th><th>조건</th><th>투자자</th><th>날짜</th></tr></thead><tbody>${shown.map((x) => `<tr>
    <td class="st"><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer"><b>${esc(x.corp)}</b></a><small>${esc(x.market || '')}</small></td>
    <td>${esc(x.type)}<small>${esc(x.method || '')}</small></td><td class="strong">${mzEok(x.amount)}</td>
    <td title="${esc(mzCondFull(x))}">${mzCond(x)}</td><td title="${esc((x.investors || []).map((i) => i.name).join(', '))}">${esc(mzInvShort(x.investors)) || '<span class="mk-dim">-</span>'}</td>
    <td class="mk-dim">${mkMd(x.filed || x.dt)}</td></tr>`).join('')}</tbody></table></div>
    ${rows.length > 20 ? `<button type="button" class="btn mk-more in" data-mk-seg="mzAll" data-v="${mkS.mzAll ? '' : '1'}">${mkS.mzAll ? '최근 20건만' : `전체 ${rows.length}건 보기`}</button>` : ''}` : '<div class="empty">공시가 없습니다.</div>';

  const pick = { all: () => true, pv: (a) => a.kind === 'PEF' || a.kind === '신기사·VC', fund: (a) => a.kind === '자산운용', sec: (a) => a.kind === '증권사' }[inv] || (() => true);
  const top = (d.top_investors || []).filter(pick).slice(0, 10);
  const mkt = (d.by_market || []).filter((m) => m.mezz_n || m.rights_3rd_n);
  const y = d.summary.last12m || {};

  return mkSec('메자닌·유상증자', '<span class="mk-dim mk-hd">DART 주요사항보고서</span>', `
    <div class="mk-sub">최근 3개월</div>
    <div class="mk-tiles mk-tiles4">${tiles}</div>
    <div class="mz-subrow"><div class="mk-sub">월별 발행액 <span class="mk-unit">조원</span></div>${mkSeg('mzBar', [['mezz', '메자닌'], ['r3', '제3자배정 유증']], bar)}</div>${mkBars(bars)}
    <div class="mz-subrow"><div class="mk-sub">최근 공시</div>${mkSeg('mzType', MZ_TYPES, ty)}</div>${table}
    <div class="mk-two">
      <div><div class="mz-subrow"><div class="mk-sub">최근 12개월 투자자</div>${mkSeg('mzInv', MZ_INV, inv)}</div>
        ${top.length ? `<ul class="mk-rank mz-rank">${top.map((a) => `<li><span class="nm">${esc(a.name)}<small>${esc(a.kind)}</small></span><span class="mz-v"><span>${a.n}건</span><b>${mzEok(a.amt)}</b></span></li>`).join('')}</ul>` : '<div class="empty">데이터가 없습니다.</div>'}</div>
      <div><div class="mz-subrow"><div class="mk-sub">최근 12개월 시장별</div></div>
        <div class="mk-scroll"><table class="mk-tbl mz-mkt"><thead><tr><th class="st">시장</th><th>메자닌</th><th>제3자배정</th></tr></thead><tbody>${[...mkt, { market: '합계', tot: true, ...y }].map((m) => `<tr${m.tot ? ' class="mk-tl-tot"' : ''}><td class="st"><b>${esc(m.market)}</b></td>
          <td class="strong">${mzEok(m.mezz)}<small>${m.mezz_n ?? 0}건</small></td><td class="strong">${mzEok(m.rights_3rd_ex ?? m.rights_3rd)}<small>${m.rights_3rd_ex_n ?? m.rights_3rd_n ?? 0}건</small></td></tr>`).join('')}</tbody></table></div></div>
    </div>`);
}

function mkPeHTML() {
  const pef = `<div class="mk-tiles mk-tiles3">${MK_PEF.map(([l, v, u, s]) => mkTile(l, v, u, Array.isArray(s) ? mkKv(s.map(([a, b]) => [a, esc(b)])) : esc(s))).join('')}</div>`;
  const ref = mkRefTbl(MK_PE_REF);
  return `${mkBidsHTML()}${mkMezzHTML()}
    ${mkSec('PEF 시장', '<a class="mk-dim mk-hd" href="https://core.asiae.co.kr/article/2026061710083948025" target="_blank" rel="noopener noreferrer" title="금감원 기관전용 사모펀드 현황">2025년 말 기준</a>', pef)}
    ${mkSec('M&A·벤처·출자 동향', '', ref)}`;
}

// ---------- 화면 설명(ⓘ) — 화면 아래 주석·제목 옆 출처 줄을 여기로 옮겼다(2026-11-15 사용자 '요소가 너무 많다') ----------
TAB_INFO.market = { title: '시장 지표', rows: [
  ['기준', ['지수와 낙폭은 배당 미반영 종가 기준, 종목과 ETF 수익률은 배당 재투자 기준입니다.', '2년 이상 기간의 수익률 아래 작은 글씨는 연환산 수익률입니다.', '낙폭 카드의 고점일에 마우스를 올리면 고점 뒤 지난 기간이 나옵니다.', '누적수익률 비교는 회사 설립일(2026-11-27) 종가를 0%로 두고 전 거래일 종가까지 나옵니다. 변동성은 설립일부터의 연환산 값입니다.']],
  ['갱신', '평일 아침 7시 20분에 모읍니다.'],
] };
// Pre-IPO는 칸마다 설명이 달라 고른 칸(mkS.preSub)의 것만 보여 준다
function mkPreInfo() {
  const t = mkS.yesim?.timeline, wd = t?.stages?.find?.((s) => s.key === 'filed_withdrawn'), th = mkS.ipoVal?.tl_hist;
  const part = '점선 밑줄이 있는 숫자는 기간이 다 차지 않아 일부 종목(90% 미만)으로만 계산한 값입니다. 숫자에 마우스를 올리면 몇 건 기준인지 나옵니다.';
  const few = `점선 밑줄이 있는 숫자는 표본이 ${MK_FEW}곳보다 적은 값입니다.`;
  const w = t?.withdraw;
  const wdRow = ['철회율', [`철회 ÷ (승인 + 상장 + 철회)입니다. KIND에서 최근 18개월${w?.from ? `(${w.from}～${w.to})` : ''} 안에 청구한 신규상장 가운데 결과가 난 건만 셉니다. 스팩, 재상장, 이전상장은 뺍니다.`, `철회는 심사 철회와 승인 뒤 공모 철회를 합친 것입니다. 심사 중과 미승인${w?.rejected != null ? `(${w.rejected}건)` : ''}은 분자와 분모 모두에서 뺍니다. 같은 회사가 다시 청구하면 따로 셉니다.`]];
  const rows = {
    time: [
      ['회수 시간표', ['구간별 중앙값을 더하고 락업 개월 수를 얹은 값입니다. 한 회사가 실제로 걸린 시간의 중앙값은 아닙니다.', '주관사 선정 직후는 주관사 선정 → 청구와 청구 → 상장, 예심 청구 직전은 청구 → 상장, 승인 직후는 승인 → 상장 중앙값으로 계산합니다. 승인 직후는 구주를 사는 경우입니다.', '주관사 선정 → 청구는 상장까지 걸리는 기간 카드와 같은 값(증권신고서 대표주관계약 체결일 기준)입니다.', `표본은 더한 구간 가운데 적은 쪽이고, 마우스를 올리면 구간마다 나옵니다. ${few}`]],
      ['청구 → FI 락업 해제', ['상장한 회사마다 청구일부터 상장일까지 걸린 기간에 그 회사 FI 락업을 더한 실측값의 중앙값입니다. 보통은 25～75% 범위입니다.', '회사의 FI 락업은 FI마다 전부 풀리는 기간을 구한 뒤 그 가운데 중앙값을 씁니다. 근거 미기재와 상장주선인 투자분은 뺍니다. 더 길게 묶인 FI도 있어 모든 FI가 풀리는 때는 이보다 늦습니다.']],
      wdRow,
      ['상장까지 걸리는 기간', [wd?.median != null ? `예심 청구 뒤 ${mkNum(wd.median, 1)}${t.unit || '개월'} 안팎에 철회가 많습니다. 청구하고 4개월이 넘도록 결과가 없으면 철회 위험 신호로 봅니다.` : '', th?.mandate ? String(t?.note || '').replace(/\.?\s*주관사 선정 → 청구는.*$/, '') : t?.note || '', t?.basis || '',
        '맨 위 흐름은 구간마다 중앙값입니다. 구간마다 두 날짜가 다 있는 회사만 세므로 표본이 다르고, 구간 중앙값을 더한 값과 합계(회사마다 실제로 걸린 기간의 중앙값)는 다를 수 있습니다. 표본이 3곳보다 적으면 숫자 대신 표본 부족으로 둡니다. 표의 평균은 줄에 마우스를 올리면 나옵니다.',
        th?.mandate ? `주관사 선정일은 증권신고서 평가 일정 표의 대표주관계약 체결일입니다. 계약을 여러 번 했으면 가장 이른 날을 쓰고, 청구 6년 전보다 이른 날은 뺍니다. 증권신고서 ${th.mandate.target}곳 가운데 ${th.mandate.found}곳에서 찾았습니다. 주관사 선정 → 기평 신청은 기술특례 회사 가운데 두 날짜가 다 있는 곳만 셉니다. 아래 사례는 기사로 본 최근 주관사 선정이라 날짜 기준이 다릅니다.` : '',
        th ? '연도를 고르면 그해 상장한 회사로 다시 셉니다. 철회는 철회한 해 기준이고, 지금 심사 중과 기사로 본 사례는 최근 18개월에만 있습니다.' : '',
        th?.tech ? `기술성 평가는 기술특례 상장사 증권신고서에 적힌 기술평가(사업모델 평가 포함) 신청일과 결과 통지일로 계산합니다. 두 날짜는 따로 셉니다. 기술특례 ${th.tech.target}곳 가운데 신청일은 ${th.tech.apply}곳, 결과 통지일은 ${th.tech.result}곳에서 찾았고, 결과 통지일이 월까지만 적힌 곳은 15일로 봅니다. 나머지는 성장성 추천처럼 기술평가 없이 상장했거나 신고서에 날짜가 없는 회사입니다.` : ''].filter(Boolean)],
      ['FI 의무보유기간', ['증권신고서 유통가능물량 표의 벤처금융, 전문투자자 집계. 분할 해제 시 최종 해제일 기준이며, 평균 칸에 마우스를 올리면 주식 수 가중평균 표시', '투자 시점은 의무보유 근거 조항으로 구분. 청구 전 1년 이내 취득은 코스닥 제26조① 2호, 3호와 유가 제27조① 3호, 4호, 투자기간 2년 미만은 코스닥 제26조① 4호, 나머지는 규정상 대상 아님', '연장은 규정상 기간을 초과해 설정한 비율. 보유기간별은 증권신고서에 취득일이 기재된 건만 집계']],
      ['시장 선택', '코스피, 코스닥 선택은 FI 의무보유기간에만 적용'],
    ],
    review: [
      ['대상', ['KIND 예비심사 목록에서 스팩과 재상장을 뺀 것입니다.', '월별 청구 건수와 상장주선인은 철회, 상장, 미승인의 경우 결과가 나온 지 180일 안인 회사만 들어 있어 앞쪽 달은 실제보다 적습니다.', '청구에서 승인까지 걸리는 기간은 회수 시간 칸에 있습니다.']],
      wdRow,
    ],
    price: [
      ['대상', '스팩, 리츠, 이전상장은 뺍니다.'],
      ['확정 위치', '38커뮤니케이션 공모희망가 밴드와 확정 공모가를 비교한 것입니다. 수익률은 공모가 대비이고, 점선 밑줄이 있는 숫자는 기간이 찬 종목으로만 계산한 값입니다.'],
      ['공모가 산정 멀티플', '2024년 이후 상장사 증권신고서의 비교기업, 멀티플, 할인율입니다. 멀티플에 점선 밑줄이 있으면 마우스를 올려 확인할 점을 볼 수 있습니다.'],
    ],
    after: [
      ['대상', ['스팩, 리츠, 이전상장은 뺍니다. 종목별 표의 회사 이름에 마우스를 올리면 시장이 나옵니다.', '머리에 전체 시장이라고 적힌 표에는 코스피, 코스닥 선택이 적용되지 않습니다.']],
      ['수익률', ['공모가 대비 수익률입니다. 시초가는 상장일 시가, 1개월·3개월·6개월·1년은 상장 후 약 20·60·120·250거래일 종가 기준입니다.', part]],
      ['의무보유확약 비율', ['수요예측에서 의무보유를 확약한 신청수량 ÷ 전체 신청수량입니다. 배정 기준 비율과 다릅니다.', '38커뮤니케이션 수요예측 목록 값을 쓰고, 목록이 빈 회사는 증권신고서(발행조건확정)의 확약 표로 계산합니다. 신고서로도 확인되지 않으면 빼고 셉니다.']],
      ['보호예수 해제', '해제일 D−5 종가에서 D+5 종가까지의 수익률이고, 초과수익률은 같은 기간 지수 대비입니다.'],
      ['락업 풀릴 때 공모가 대비 주가', ['회사마다 한 건으로 셉니다. 상장일에 그 회사 FI 락업을 더한 날의 종가를 공모가와 비교한 값이고, 투자 단가 대비 수익률이 아닙니다. 휴장이면 다음 거래일, 락업이 없으면 상장일 종가입니다.', '회사의 FI 락업은 FI마다 전부 풀리는 기간의 중앙값입니다. 근거 미기재와 상장주선인 투자분은 빼고 구합니다. 무상증자와 액면분할은 보정합니다.', `아직 해제일이 안 온 회사는 빠져 최근 연도는 락업이 짧은 회사 위주입니다. ${few}`]],
      ['참고 통계', '기관마다 집계 기준이 달라 직접 비교는 피합니다. 출처에 마우스를 올리면 집계 기준 메모가 나옵니다.'],
    ],
  };
  const cut = (k, t) => { const i = rows[k].findIndex((r) => r[0] === t); return i < 0 ? null : rows[k].splice(i, 1)[0]; };
  const fi = cut('time', 'FI 의무보유기간'), mkt = cut('time', '시장 선택'); // 락업 칸(lock.js)으로 옮긴 카드의 설명
  rows.lock = mkLockInfo(fi ? [fi[0], [...[].concat(fi[1]), ...(mkt ? [].concat(mkt[1]) : [])]] : null);
  return { title: `Pre-IPO ${mkPre()[1]}`, rows: rows[mkPre()[0]] };
}
function mkPeInfo() {
  return { title: 'PE 동향', rows: [
    ['출처', ['바이아웃·입찰 딜은 뉴스, DART, 법원 공고에서 모은 딜레이더 목록입니다.', '메자닌·유상증자는 DART 주요사항보고서를 집계한 것이고, 나머지는 발표 수치입니다.', 'PEF 시장은 금감원 기관전용 사모펀드 현황(2025년 말, 2026-06-17 발표)입니다.']],
    ['메자닌', '조건 칸은 채권이면 만기이자율과 표면이자율, 유상증자면 발행가입니다. 마우스를 올리면 리픽싱 하한, 전환가, 만기일, 납입일이 나옵니다.'],
  ] };
}
TAB_INFO['market/pe'] = mkPeInfo();
TAB_INFO['market/preipo'] = mkPreInfo();

// ---------- 화면 ----------
function mkDraw() {
  const host = $('#mk-host'); if (!host || ['ma', 'exit', 'vc', 'lp', 'gov', 'policy', 'macro'].includes(mkS.tab)) return; // M&A 거래·벤처투자 탭으로 옮긴 뒤 늦게 끝난 mkLoad가 덮어쓰지 않게
  viewSet('mk', Object.fromEntries(MK_VIEW.map((k) => [k, mkS[k]])));
  TAB_INFO['market/preipo'] = mkPreInfo();
  host.innerHTML = mkS.tab === 'preipo' ? mkPre()[2]() : mkS.tab === 'pe' ? mkPeHTML() : mkMarketHTML();
  mkTblW(host);
  mkChartHover(host);
  [['#mk-q', 'ipoQ', '#mk-ipo-list', mkIpoList], ['#mk-valq', 'valQ', '#mk-val-list', mkValList]].forEach(([sel, k, box, fn]) => {
    const q = $(sel, host); if (!q) return;
    let tm = 0;
    const go = () => { clearTimeout(tm); tm = setTimeout(() => { viewSet('mk', Object.fromEntries(MK_VIEW.map((x) => [x, mkS[x]]))); const b = $(box, host); if (b) { b.innerHTML = fn(); mkTblW(b); } }, 150); };
    q.addEventListener('input', (e) => { mkS[k] = q.value; if (!e.isComposing) go(); }); // 한글 조합 중엔 미루고 compositionend에서 한 번
    q.addEventListener('compositionend', go);
  });
}
// 표 열 폭: 값 칸은 같은 폭으로, 그러면 넘칠 때만 칸마다 내용 폭 + 고른 여백. 그래도 넘치면 카드 안에서 가로 스크롤(2027-01-01, 전에는 값 칸을 늘 104로 잡아 1440에서 오른쪽이 잘림)
function mkTblW(root) {
  const mob = isMobile(), g = document.createRange(); // 폰: 첫 열 104(market.css 폰 블록과 짝), 참고 통계 표는 세로로 쌓으니 폭 지정 없음
  const wid = (c) => { let l = 1e9, r = 0; const it = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); for (let x = it.nextNode(); x; x = it.nextNode()) { if (!x.textContent.trim()) continue; g.selectNodeContents(x); const b = g.getBoundingClientRect(); if (b.width) { l = Math.min(l, b.left); r = Math.max(r, b.right); } } return Math.max(0, r - l); }; // 칸 안 글자 폭
  root.querySelectorAll('.mk-tbl').forEach((t) => {
    const hs = [...t.tHead.rows[0].cells], n = hs.length - 1, ex = t.classList.contains('mk-ex'), own = ['mz-mkt', 'mk-tl', 'mk-ref'].some((c) => t.classList.contains(c));
    t.style.minWidth = t.classList.contains('mz-mkt') || ex ? '' : mob ? (t.classList.contains('mk-ref') ? '' : `${104 + n * 92}px`) : `${150 + n * 104}px`;
    if ((mob && ex) || own || !t.offsetParent) return;
    // PC(2026-12-08 사용자 '숫자 열 사이가 너무 벌어져'): 첫 열은 이름 길이에 맞춰 120～280, 값 칸은 176까지만 넓혀 칸이 적은 표도 숫자가 붙어 보이게
    hs.forEach((h) => { h.style.width = ''; }); t.style.maxWidth = '';
    const av = t.parentElement.clientWidth, fw = mob ? 104 : t.classList.contains('mk-algo-t') ? 72 : Math.min(280, Math.max(120, Math.ceil(Math.max(0, ...[...t.querySelectorAll('td.st')].map(wid))) + 32));
    hs[0].style.width = `${fw}px`;
    if (ex) { // 회수 시간표(12/08 1024 폭에서 숫자 잘림): 값 칸 최소는 가장 긴 머리글 + 좌우 여백, 표 칸이 그 아래로 줄면 실측 칸을 아래로(market.css .mk-ex2)
      const vm = Math.max(...hs.slice(1).map((c) => Math.ceil(wid(c)) + 26));
      t.parentElement.style.flexBasis = `${fw + n * vm}px`; t.style.minWidth = `${fw + n * vm}px`; t.style.maxWidth = `${fw + n * 176}px`; return;
    }
    const rows = [...t.rows].filter((r) => r.cells.length === n + 1 && [...r.cells].every((c) => c.colSpan === 1)), pd = mob ? 16 : 24, soft = (c) => c.matches('.vl-peers'); // 비교기업 이름은 길어 말줄임(툴팁)
    const w = hs.map((_, j) => (j ? Math.min(mob ? 160 : 200, Math.max(mob ? 48 : 64, Math.ceil(Math.max(...rows.map((r) => (soft(r.cells[j]) ? 112 : wid(r.cells[j]))))) + pd + 1)) : fw)), vm = Math.max(...w.slice(1)), sum = w.reduce((a, b) => a + b, 0);
    if (fw + n * vm <= av || vm <= 80) { t.style.minWidth = `${fw + n * vm}px`; if (!mob) t.style.maxWidth = `${fw + n * Math.max(176, vm)}px`; } else { // 같은 폭으로는 넘침: 칸마다 내용 폭에 남는 폭을 고르게
      const more = Math.max(0, (av - sum) / n); hs.forEach((h, j) => { if (j) h.style.width = `${w[j] + more}px`; }); t.style.minWidth = `${sum}px`;
    }
    if (!mob && [...t.querySelectorAll('td:not(.st):not(.vl-peers)')].some((c) => c.scrollWidth > c.clientWidth + 1)) t.style.maxWidth = ''; // 글자 칸(매각자, 투자자)이 잘리면 줄이지 않음
  });
}
// 위 줄 여섯 묶음, 아래 줄 그 묶음의 화면(12/24 사용자 "가로로 너무 많은 것도, 밑에 잘 안 보이는 것도"). 주소는 예전 그대로
const mkGroups = () => [
  ['idx', '시장 지표', 'chart', [['#market', '시장 지표']]],
  ['macro', '매크로', 'globe', [typeof renderMacro === 'function' && ['#market/macro', '매크로']].filter(Boolean)],
  ['pre', 'Pre-IPO', 'spark', MK_PRE.map(([k, t]) => [`#market/preipo/${k}`, t])],
  ['pema', 'PE·M&A', 'link', [['#market/pe', 'PE 동향'], typeof renderMa === 'function' && ['#market/ma', 'M&A 거래'], ...(typeof renderExit === 'function' ? [['#market/exit', '회수 사례'], ['#market/exit/insight', '회수 인사이트']] : [])].filter(Boolean)],
  ['vclp', 'VC·LP', 'box', [typeof renderVc === 'function' && ['#market/vc', '벤처투자'], typeof renderLp === 'function' && ['#market/lp', 'LP 동향']].filter(Boolean)],
  ['pol', '정책', 'bell', [typeof renderGov === 'function' && ['#market/gov', '정부 발표'], typeof renderPolicy === 'function' && ['#market/policy', '정책자금']].filter(Boolean)],
].filter((g) => g[3].length);
async function renderMarket() {
  let r = route();
  if (/^market\/(ipo|preipo)(\/|$)/.test(r)) { // 옛 주소 #market/ipo와 칸이 안 적힌 주소는 보던 칸(처음이면 회수 시간) 주소로 바꿔 둔다. 칸을 주소에 남겨 뒤로 가기로 전환
    const sub = r.split('/')[2];
    if (MK_PRE.some(([k]) => k === sub)) mkS.preSub = sub;
    mkS.preSub = mkPre()[0];
    if (r !== `market/preipo/${mkS.preSub}`) history.replaceState(history.state, '', `#market/preipo/${mkS.preSub}`);
    r = 'market/preipo'; TAB_INFO[r] = mkPreInfo();
  }
  mkS.tab = r === 'market/preipo' ? 'preipo' : r === 'market/pe' ? 'pe' : r === 'market/ma' && typeof renderMa === 'function' ? 'ma' : /^market\/exit(\/|$)/.test(r) && typeof renderExit === 'function' ? 'exit' : r === 'market/vc' && typeof renderVc === 'function' ? 'vc' : r === 'market/lp' && typeof renderLp === 'function' ? 'lp' : r === 'market/gov' && typeof renderGov === 'function' ? 'gov' : r === 'market/policy' && typeof renderPolicy === 'function' ? 'policy' : /^market\/macro(\/|$)/.test(r) && typeof renderMacro === 'function' ? 'macro' : 'market';
  const groups = mkGroups(), at = `#${r === 'market/preipo' ? `market/preipo/${mkS.preSub}` : mkS.tab === 'exit' ? (exView() === 'insight' ? 'market/exit/insight' : 'market/exit') : mkS.tab === 'market' ? 'market' : `market/${mkS.tab}`}`, grp = groups.find((g) => g[3].some(([h]) => h === at)) || groups[0];
  viewSet(`market.${grp[0]}`, at); // 묶음을 다시 누르면 마지막으로 본 화면으로
  PAGE.innerHTML = `<div class="page-head"><h1>시장동향</h1><span class="mk-hr"><span class="mk-upd" id="mk-upd"></span>${['ma', 'exit', 'vc', 'lp', 'gov', 'policy'].includes(mkS.tab) ? '' : infoBtn(mkS.tab === 'market' ? 'market' : `market/${mkS.tab}`)}</span></div>
    <div class="deal-seg mk-tabs" role="tablist" aria-label="묶음">${groups.map(([k, t, i]) => `<button type="button" role="tab" data-mg="${k}" aria-selected="${k === grp[0]}" class="${k === grp[0] ? 'on' : ''}">${ico(i)}${t}</button>`).join('')}</div>
    ${grp[3].length < 2 ? '' : `<div class="deal-sub" role="tablist" aria-label="${grp[1]} 화면">${grp[3].map(([h, t]) => `<button type="button" role="tab" data-mh="${h}" aria-selected="${h === at}" class="${h === at ? 'on' : ''}">${t}</button>`).join('')}</div>`}
    <div id="mk-host" class="mk"><div class="card"><div class="empty">불러오는 중…</div></div></div>`;
  PAGE.querySelectorAll('[data-mg]').forEach((x) => x.addEventListener('click', () => { const g = groups.find(([k]) => k === x.dataset.mg), last = viewGet(`market.${g[0]}`, ''); if (g !== grp) location.hash = g[3].some(([h]) => h === last) ? last : g[3][0][0]; }));
  PAGE.querySelectorAll('[data-mh]').forEach((x) => x.addEventListener('click', () => { if (x.dataset.mh !== at) location.hash = x.dataset.mh; }));
  $('#mk-host').addEventListener('click', (e) => {
    const s = e.target.closest('[data-mk-seg]');
    if (s) { const k = s.dataset.mkSeg, v = s.dataset.v; mkS[k] = v === 'null' ? null : ['dd', 'rate'].includes(k) ? +v : v; mkDraw(); return; }
    if (e.target.closest('[data-mk-more]')) { mkS.more = !mkS.more; mkDraw(); return; }
    if (e.target.closest('[data-mk-ipoall]')) { mkS.ipoAll = !mkS.ipoAll; mkDraw(); return; }
    if (e.target.closest('[data-mk-valall]')) { mkS.valAll = !mkS.valAll; mkDraw(); }
  });
  if (mkS.tab === 'ma') { renderMa($('#mk-host')); return; } // M&A 거래는 ma.js가 자기 자료(ma.json)만 읽는다
  if (mkS.tab === 'exit') { renderExit($('#mk-host')); return; } // 회수 사례는 exit.js가 자기 자료(exit_cases.json)만 읽는다
  if (mkS.tab === 'vc') { renderVc($('#mk-host')); return; } // 벤처투자는 vc.js가 자기 자료(vc_trend.json)만 읽는다
  if (mkS.tab === 'lp') { renderLp($('#mk-host')); return; } // LP 동향은 lp.js가 자기 자료(lp_deals.json)만 읽는다
  if (mkS.tab === 'gov') { renderGov($('#mk-host')); return; } // 정부 발표는 gov.js가 자기 자료(policy_news.json)만 읽는다
  if (mkS.tab === 'macro') { renderMacro($('#mk-host')); return; } // 매크로는 macro.js가 자기 자료(macro.json)만 읽는다
  if (mkS.tab === 'policy') { renderPolicy($('#mk-host')); return; } // 정책자금은 policy.js가 자기 자료 세 개만 읽는다
  try { await mkLoad(); } catch (e) { toast(e.message); }
  const u = mkS.market?.updated_at || mkS.market?.meta?.updated_at, t = u ? new Date(u) : null;
  if (t && !isNaN(t)) $('#mk-upd').textContent = `${t.getMonth() + 1}/${t.getDate()} ${pad(t.getHours())}:${pad(t.getMinutes())} 업데이트`;
  mkDraw();
}
