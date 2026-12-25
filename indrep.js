/* UNIVERSE WORKS — 산업보고서 딥다이브판 그리기(2026-12-22 사용자 "퍼즐이랑 여신티켓 기업분석보고서에 들어가는 산업분석, SMIC 리포트 느낌으로 딥다이브하게").
   자료: data/industry/<key>.json report.sections[].blocks. 형식과 글 기준은 05. 딜소싱\03. 섹터 리서치\산업보고서 작성 기준.md, 검사와 합치기는 00. 대시보드\industry\ind_report.py.
   문단은 왼쪽 여백에 요지, 굵은 결론 한 문장, 근거 순. 도표는 번호와 출처를 붙이고 폭에 맞춰 SVG로 그림(라이브러리 없음). PDF(industry\ind_pdf.py)도 이 파일을 그대로 씀.
   차트 색은 색각 검증을 통과한 순서(dataviz validate_palette, 흰 바탕). 두 축은 겹치지 않고 위아래 두 칸으로 나눠 그림 */
const IR_C = ['#2563EB', '#D97706', '#0891B2', '#BE185D', '#65840F', '#7C3AED'];
const irE = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const irS = { figs: [], print: false, src: null }; // src(파일 이름) → 사진 주소(약속도 됨). 웍스는 industry.js, PDF는 ind_report.py가 넣음
const irCol = (i, s) => (s?.rest ? '#A3ABB8' : IR_C[i % IR_C.length]);

/* ---------- 숫자와 글자 ---------- */
const irJo = (u) => u === '억원' || u === '억 원';
function irFmt(v, unit = '', max = 0) {
  if (v == null) return '';
  const a = Math.abs(v), m = Math.max(a, max);
  if (irJo(unit) && m >= 10000) return a < 0.05 ? '0' : `${(v / 10000).toLocaleString('ko-KR', { maximumFractionDigits: m >= 100000 ? 1 : 2 })}조`;
  return v.toLocaleString('ko-KR', { maximumFractionDigits: a >= 1000 ? 0 : a >= 100 ? 1 : 2 });
}
const irVal = (v, unit) => (v == null ? '–' : `${irFmt(v, unit)}${irJo(unit) ? (Math.abs(v) >= 10000 ? '' : '억') : /^(%|배|%p|곳|건|명|회|기)$/.test(unit) ? unit : ''}`);
function irTicks(lo, hi, n = 4) {
  if (lo === hi) hi = lo + 1;
  const raw = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= raw - 1e-9);
  const out = []; for (let v = Math.floor(lo / s + 1e-9) * s; v <= Math.ceil(hi / s - 1e-9) * s + s / 1e6; v += s) out.push(+v.toFixed(10));
  return out;
}
const irW = (s, fs = 13) => [...String(s)].reduce((a, c) => a + (/[ㄱ-힣一-龥]/.test(c) ? .92 : /[A-Z%W]/.test(c) ? .68 : /[ .,:;'()il|]/.test(c) ? .32 : .56), 0) * fs; // 글자 폭 어림
function irWrap(s, w, fs = 13) {
  const out = []; let cur = '';
  String(s).split(/(?<=[\s,])/).forEach((t) => { if (cur && irW(cur + t.trimEnd(), fs) > w) { out.push(cur.trim()); cur = t; } else cur += t; });
  if (cur.trim()) out.push(cur.trim());
  return out;
}
const irT = (x, y, s, o = {}) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}"${o.a ? ` text-anchor="${o.a}"` : ''} class="${o.c || 'ir-tx'}">${irE(s)}</text>`;
// 도표 번호는 그릴 때 붙으니 뒤 조사도 번호 읽는 소리에 맞춤(12/22 '도표 1가')
const irJosa = (n, j) => { if (!j) return ''; const c = String(n).slice(-1); if (j === '로' || j === '으로') return /[036]/.test(c) ? '으로' : '로'; const p = ['이가', '은는', '을를', '과와'].find((x) => x.includes(j)); return /[013678]/.test(c) ? p[0] : p[1]; };
const irRich = (s, ids) => irE(s).replace(/\((\{\{[\w-]+\}\})\)/g, '<span class="ir-nb">($1)</span>').replace(/\{\{([\w-]+)\}\}(?:(이|가|은|는|을|를|과|와|으로|로)(?![가-힣]))?/g, (_, k, j) => (ids[k] ? `<button type="button" class="ir-ref" data-ir-go="${ids[k]}">도표 ${ids[k]}</button>${irJosa(ids[k], j)}` : `도표${irJosa(2, j)}`))
  .replace(/\[([^\]]{2,160})\]/g, '<span class="ir-cite">[$1]</span>').replace(/\((계산|판단|회사 주장)([^)]{0,40})\)/g, '<span class="ir-cite">($1$2)</span>');

/* ---------- 차트 ---------- */
// 세로 막대, 선, 누적 막대. 오른쪽 축(axis r)은 위 칸에 따로
function irCols(f, W) {
  const n = f.x.length, est = new Set((f.est || []).map(String)), ss = f.series.map((s, i) => ({ ...s, i }));
  const rs = ss.filter((s) => s.axis === 'r'), ls = ss.filter((s) => s.axis !== 'r');
  const time = f.x.every((t) => /\d{2}/.test(t)); // 가로축이 회사나 품목 이름이면 이어 그리지 않고 막대로
  const isL = (s) => time && (f.kind === 'line' || s.type === 'line' || s.axis === 'r');
  const panels = []; if (rs.length) panels.push({ s: rs, unit: f.unitR || '', h: ls.length ? 92 : 220 }); if (ls.length) panels.push({ s: ls, unit: f.unit || '', h: f.half ? 200 : 232 });
  const mx = panels.map((p) => {
    const bars = p.s.filter((s) => !isL(s)), stack = f.kind === 'stack' && bars.length > 1;
    const vs = p.s.flatMap((s) => s.data).filter((v) => v != null);
    const tot = f.x.map((_, k) => [bars.reduce((a, s) => a + Math.max(0, s.data[k] || 0), 0), bars.reduce((a, s) => a + Math.min(0, s.data[k] || 0), 0)]);
    let hi = Math.max(...vs, ...(stack ? tot.map((t) => t[0]) : [])), lo = Math.min(...vs, ...(stack ? tot.map((t) => t[1]) : []));
    if (bars.length || lo > 0 && lo < hi * .5) lo = Math.min(0, lo); if (bars.length) hi = Math.max(0, hi);
    const tk = irTicks(lo, hi, p.h < 120 ? 2 : 4);
    return { ...p, bars, lines: p.s.filter(isL), stack, tot, tk, lo: tk[0], hi: tk[tk.length - 1], max: Math.max(Math.abs(hi), Math.abs(lo)) };
  });
  const L = Math.max(...mx.flatMap((p) => p.tk.map((t) => irW(irFmt(t, p.unit, p.max), 12)))) + 12;
  const endOf = (s) => [...s.data].reverse().find((v) => v != null), endT = (p, s) => `${W >= 560 ? `${s.name.replace(/\(.*\)$/, '')} ` : ''}${irFmt(endOf(s), p.unit, p.max)}`; // 선이 셋 이상이면 오른쪽 끝에 이름과 값
  const R = Math.max(14, ...mx.filter((p) => p.lines.length > 2).flatMap((p) => p.lines.map((s) => irW(endT(p, s)) + 6)));
  const W0 = W; if (!time && !irS.print) W = Math.max(W, Math.ceil(L + R + n * (Math.max(...f.x.map((t) => irW(irWrap(t, 56).reduce((a, b) => (irW(b) > irW(a) ? b : a), '')))) + 8))); // 이름이 겹칠 만큼 좁으면 넓게 그리고 옆으로 밀어 봄
  const bw = (W - L - R) / n, lw = Math.max(...f.x.map((t) => irW(t)));
  const step = lw + 6 > bw && f.x.every((t) => /^\D{0,2}\d/.test(t) && String(t).length < 10) ? Math.ceil((lw + 8) / bw) : 1;
  const labs = f.x.map((t) => (step > 1 ? [t] : irWrap(t, bw - 4))), ln = Math.min(3, Math.max(...labs.map((l) => l.length)));
  const share = f.kind === 'stack' && mx.every((p) => p.tot.every((t) => Math.abs(t[0] - 100) < 1.5)); // 합이 100인 누적은 합계 글자를 뺌
  let y = 8, g = ''; const X = (k) => L + bw * (k + .5), hit = [];
  mx.forEach((p, pi) => {
    const top = y + (pi ? 32 : panels.length > 1 ? 28 : 14), H = p.h, Y = (v) => top + H - (v - p.lo) / (p.hi - p.lo) * H;
    if (panels.length > 1) g += irT(0, y + 11, `${p.s.map((s) => s.name).join(', ')}${p.unit ? ` (${p.unit})` : ''}`, { c: 'ir-tx b' });
    p.tk.forEach((t) => { g += `<line x1="${L}" x2="${W - R}" y1="${Y(t).toFixed(1)}" y2="${Y(t).toFixed(1)}" class="${t === 0 ? 'ir-ax' : 'ir-gr'}"/>${irT(L - 8, Y(t) + 4, irFmt(t, p.unit, p.max), { a: 'end', c: 'ir-tk' })}`; });
    const nb = p.stack ? 1 : p.bars.length, w = Math.min(44, bw * .68 / Math.max(1, nb) - 2), g0 = (k) => X(k) - (w + 2) * nb / 2 + 1;
    const bar = (x, a, b, c, o, r) => { const y1 = Math.min(Y(a), Y(b)), h = Math.max(1, Math.abs(Y(a) - Y(b))), q = r ? Math.min(3, h, w / 2) : 0, up = b >= a; return `<path d="${up ? `M${x},${y1 + h}V${y1 + q}Q${x},${y1} ${x + q},${y1}H${x + w - q}Q${x + w},${y1} ${x + w},${y1 + q}V${y1 + h}Z` : `M${x},${y1}V${y1 + h - q}Q${x},${y1 + h} ${x + q},${y1 + h}H${x + w - q}Q${x + w},${y1 + h} ${x + w},${y1 + h - q}V${y1}Z`}" fill="${c}"${o ? ' opacity=".45"' : ''}/>`; };
    const lab = (k, v, x, ok) => { const s = irFmt(v, p.unit, p.max); return ok ? irT(x, v >= 0 ? Y(v) - 6 : Y(v) + 15, s, { a: 'middle', c: 'ir-tx v' }) : ''; };
    if (p.stack) f.x.forEach((_, k) => {
      let u = 0, d = 0;
      p.bars.forEach((s, j) => { const v = s.data[k]; if (!v) return; const a = v > 0 ? u : d, b = a + v; if (v > 0) u = b; else d = b; const gap = Math.abs(Y(a) - Y(b)) > 4 && a !== 0 ? 2 / H * (p.hi - p.lo) * Math.sign(v) : 0; g += bar(g0(k), a + gap, b, irCol(s.i, s), est.has(String(f.x[k])), j === p.bars.length - 1); });
      if (u && !share) g += lab(k, u, X(k), bw >= irW(irFmt(u, p.unit, p.max), 13) + 4);
    });
    const wide = Math.max(0, ...p.bars.flatMap((s) => s.data).filter((v) => v != null).map((v) => irW(irFmt(v, p.unit, p.max), 13))), ev = nb === 1 && n > 8 && bw < wide + 8 ? Math.ceil((wide + 8) / bw) : 1; // 숫자가 붙으면 마지막 해부터 건너뛰며 적음
    if (!p.stack) p.bars.forEach((s, j) => s.data.forEach((v, k) => {
      if (v == null) return; const x = g0(k) + j * (w + 2);
      g += bar(x, 0, v, irCol(s.i), est.has(String(f.x[k])), true) + lab(k, v, x + w / 2, ev > 2 ? k === n - 1 : ev > 1 ? (n - 1 - k) % 2 === 0 : (nb === 1 ? bw : w + 2) >= irW(irFmt(v, p.unit, p.max), 13) + 2);
    }));
    const boxes = [], many = p.lines.length > 2, ey = {};
    if (many) { // 끝 글자가 겹치지 않게 위에서부터 15씩 벌림
      const o = p.lines.map((s) => [s.i, Y(endOf(s)) + 4]).sort((a, b) => a[1] - b[1]);
      for (let j = 1; j < o.length; j++) o[j][1] = Math.max(o[j][1], o[j - 1][1] + 15);
      for (let j = o.length - 1, m = top + H + 4; j >= 0; j--) { o[j][1] = Math.min(o[j][1], m); m = o[j][1] - 15; }
      o.forEach(([k, v]) => { ey[k] = v; });
    }
    p.lines.forEach((s) => {
      let d = '', on = false; s.data.forEach((v, k) => { if (v == null) { on = false; return; } d += `${on ? 'L' : 'M'}${X(k).toFixed(1)},${Y(v).toFixed(1)}`; on = true; });
      g += `<path d="${d}" fill="none" stroke="${irCol(s.i)}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
      const ks = s.data.map((v, k) => (v == null ? -1 : k)).filter((k) => k >= 0); if (!ks.length) return;
      ks.forEach((k) => { g += `<circle cx="${X(k).toFixed(1)}" cy="${Y(s.data[k]).toFixed(1)}" r="${n > 16 ? 0 : 3.5}" fill="${irCol(s.i)}" stroke="#fff" stroke-width="1.5"/>`; });
      if (many) { g += irT(X(ks[ks.length - 1]) + 8, ey[s.i], endT(p, s), { c: 'ir-tx v' }); return; }
      const show = p.lines.length === 1 && !p.bars.length && bw >= 40 ? ks : [ks[0], ks[ks.length - 1]]; // 선 하나면 모두, 여럿이면 처음과 끝만
      [...new Set(show)].forEach((k) => {
        const t = irFmt(s.data[k], p.unit, p.max), tw = irW(t, 13), yy = [Y(s.data[k]) - 9, Y(s.data[k]) + 19].find((q) => q > top - 12 && q < top + H + 4 && !boxes.some((b) => Math.abs(b[0] - X(k)) < (b[2] + tw) / 2 + 2 && Math.abs(b[1] - q) < 14));
        if (yy == null || p.bars.length && nb === 1 && !p.s.some((q) => q.axis === 'r')) return; boxes.push([X(k), yy, tw]); g += irT(Math.min(W - tw / 2, X(k)), yy, t, { a: 'middle', c: 'ir-tx v' });
      });
    });
    y = top + H;
    if (pi < mx.length - 1) y += 10;
  });
  f.x.forEach((_, k) => { if ((n - 1 - k) % step === 0) labs[k].slice(0, 3).forEach((t, j) => { g += irT(X(k), y + 18 + j * 16, t, { a: 'middle' }); }); hit.push(`<rect x="${(L + bw * k).toFixed(1)}" y="0" width="${bw.toFixed(1)}" height="${y}" fill="transparent" data-ir-k="${k}"/>`); });
  const Hh = y + 10 + ln * 16;
  const svg = `<svg width="${W}" height="${Hh}" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${irE(f.title)}">${g}${irS.print ? '' : hit.join('')}</svg>`;
  return W > W0 ? `<div class="ir-sx" tabindex="0">${svg}</div>` : svg;
}
// 가로 막대는 글자가 길어도 되게 HTML로
function irBars(f, W) {
  const vs = f.series.flatMap((s) => s.data).filter((v) => v != null), hi = Math.max(0, ...vs), lo = Math.min(0, ...vs), sp = hi - lo || 1, mx = Math.max(hi, -lo);
  const nw = Math.min(W * .36, Math.max(...f.x.map((t) => irW(t, 14))) + 6), vw = Math.max(...vs.map((v) => irW(irFmt(v, f.unit, mx), 14))) + 8, est = new Set((f.est || []).map(String));
  return `<div class="ir-hb" style="--nw:${Math.ceil(nw)}px;--vw:${Math.ceil(vw)}px">${f.x.map((t, k) => `<div class="ir-hb-r" data-ir-k="${k}"><span class="n">${irE(t)}</span><span class="g">${f.series.map((s, i) => { const v = s.data[k]; return `<span class="b"><span class="t"><i style="left:${((Math.min(0, v || 0) - lo) / sp * 100).toFixed(2)}%;width:${v == null ? 0 : Math.max(.4, Math.abs(v) / sp * 100).toFixed(2)}%;background:${irCol(i)}${est.has(String(t)) ? ';opacity:.45' : ''}"></i>${lo < 0 ? `<u style="left:${(-lo / sp * 100).toFixed(2)}%"></u>` : ''}</span><span class="v">${v == null ? '–' : irFmt(v, f.unit, mx)}</span></span>`; }).join('')}</span></div>`).join('')}</div>`;
}
function irScatter(f, W) {
  const P = f.points.filter((p) => p.x != null && p.y != null), gs = [...new Set(P.map((p) => p.g || ''))], H = f.half ? 260 : 340;
  const pad = (a) => { const lo = Math.min(...a), hi = Math.max(...a), d = (hi - lo || 1) * .06; return [lo >= 0 ? Math.max(0, lo - d) : lo - d, hi + d]; };
  const tx = irTicks(...pad(P.map((p) => p.x)), W < 480 ? 4 : 6), ty = irTicks(...pad(P.map((p) => p.y)), 5);
  const L = Math.max(...ty.map((t) => irW(irFmt(t), 12))) + 12, R = 16, T = 26, B = H + T;
  const X = (v) => L + (v - tx[0]) / (tx[tx.length - 1] - tx[0]) * (W - L - R), Y = (v) => B - (v - ty[0]) / (ty[ty.length - 1] - ty[0]) * H;
  let g = irT(0, 12, f.yLabel || '', { c: 'ir-tx b' });
  ty.forEach((t) => { g += `<line x1="${L}" x2="${W - R}" y1="${Y(t).toFixed(1)}" y2="${Y(t).toFixed(1)}" class="${t === 0 ? 'ir-ax' : 'ir-gr'}"/>${irT(L - 8, Y(t) + 4, irFmt(t), { a: 'end', c: 'ir-tk' })}`; });
  tx.forEach((t) => { g += `${t === 0 && tx[0] < 0 ? `<line x1="${X(0).toFixed(1)}" x2="${X(0).toFixed(1)}" y1="${T}" y2="${B}" class="ir-ax"/>` : ''}${irT(X(t), B + 18, irFmt(t), { a: 'middle', c: 'ir-tk' })}`; });
  g += irT(W - R, B + 38, f.xLabel || '', { a: 'end', c: 'ir-tx b' });
  const bx = P.map((p) => [X(p.x) - 7, Y(p.y) - 7, X(p.x) + 7, Y(p.y) + 7]);
  P.forEach((p, i) => { g += `<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="5.5" fill="${irCol(gs.indexOf(p.g || ''))}" stroke="#fff" stroke-width="2" data-ir-k="${i}"/>`; });
  P.forEach((p) => {
    const w = irW(p.name, 13), x = X(p.x), y = Y(p.y);
    const c = [[x + 9, y + 4, 'start'], [x - 9, y + 4, 'end'], [x, y - 11, 'middle'], [x, y + 20, 'middle'], [x + 8, y - 8, 'start'], [x + 8, y + 16, 'start']].find(([a, b, k]) => { const l = k === 'start' ? a : k === 'end' ? a - w : a - w / 2, q = [l, b - 11, l + w, b + 3]; if (l < L || l + w > W || b < T - 8 || b > B) return false; if (bx.some((o) => q[0] < o[2] && q[2] > o[0] && q[1] < o[3] && q[3] > o[1])) return false; bx.push(q); return true; });
    if (c) g += irT(c[0], c[1], p.name, { a: c[2] });
  });
  return `<svg width="${W}" height="${B + 46}" viewBox="0 0 ${W} ${B + 46}" role="img" aria-label="${irE(f.title)}">${g}</svg>`;
}
const irMark = (v) => (/^[○◎△×]$/.test(String(v).trim()) ? `<b class="ir-mk ${{ '◎': 'o', '○': 'o', '△': 't', '×': 'x' }[String(v).trim()]}">${irE(v)}</b>` : irE(v == null || v === '' ? '–' : v));
// 칸 폭: 낱말이 중간에 꺾이지 않을 최소 폭을 먼저 주고 남는 폭을 글 길이대로 나눔. 최소 합이 화면보다 넓으면 옆으로 밀어 봄
function irTable(head, rows, W, hl = []) {
  const col = head.map((h, i) => [h, ...rows.map((r) => String(r[i] ?? ''))]), full = col.map((c) => Math.max(...c.map((t) => irW(t, 15))) + 20);
  const min = col.map((c, i) => Math.min(full[i], Math.max(...c.map((t) => Math.max(...t.split(/[\s/]+|,\s/).map((x) => Math.min(150, irW(x, 15))))), full[i] > 320 ? 190 : full[i] > 150 ? 96 : 0) + 22));
  const ms = min.reduce((a, b) => a + b, 0), need = full.map((f, i) => Math.max(1, Math.min(f, 520) - min[i])), ns = need.reduce((a, b) => a + b, 0);
  const sum = Math.max(W, ms), w = min.map((m, i) => m + (sum - ms) * need[i] / ns);
  return `<div class="ir-tw"><table class="ir-tb" style="min-width:${Math.floor(sum)}px"><colgroup>${w.map((x) => `<col style="width:${(x / sum * 100).toFixed(1)}%">`).join('')}</colgroup><thead><tr>${head.map((h) => `<th scope="col">${irE(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r, i) => `<tr${hl.includes(i) ? ' class="hl"' : ''}>${r.map((c) => `<td>${irMark(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
const irData = (f, W) => (f.kind === 'scatter' ? irTable(['이름', f.xLabel || 'x', f.yLabel || 'y'], f.points.map((p) => [p.name, irFmt(p.x), irFmt(p.y)]), W)
  : irTable(['구분', ...f.series.map((s) => `${s.name}${s.axis === 'r' && f.unitR ? ` (${f.unitR})` : ''}`)], f.x.map((x, k) => [x, ...f.series.map((s) => irFmt(s.data[k]))]), W));
/* ---------- 뜯어보기 그림(draw), 갈래 밸류체인(chain), 한 건의 일생(life). 2판(2026-12-22) ---------- */
const IR_TAG = new Set('svg g path rect circle ellipse line polyline polygon text tspan'.split(' '));
const IR_ATT = new Set('x y x1 y1 x2 y2 cx cy r rx ry dx dy d points width height transform fill stroke stroke-width stroke-linecap stroke-linejoin stroke-dasharray opacity fill-opacity stroke-opacity text-anchor dominant-baseline font-size font-weight'.split(' '));
const IR_COL = /^(none|currentcolor|#[0-9a-f]{3,8}|[a-z]+|var\(--[\w-]+\))$/i;
// 자료에 든 svg를 허용한 태그와 속성만 남겨 새로 씀(on*, href, style, script는 빠짐). 번호 묶음(g.n)은 동그라미 가운데에 숫자를 맞춤. irBody가 부름
function irSvg(src, label) {
  const root = new DOMParser().parseFromString(String(src || ''), 'text/html').querySelector('svg');
  const vb = (root?.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
  if (vb.length !== 4 || !vb.every(Number.isFinite) || vb[2] <= 0 || vb[3] <= 0) throw new Error('viewBox');
  const kids = (el) => [...el.childNodes].map((n) => (n.nodeType === 3 ? (/^(text|tspan)$/.test(el.localName) ? irE(n.data) : '') : n.nodeType === 1 ? out(n) : '')).join('');
  const att = (el) => [...el.attributes].filter((a) => IR_ATT.has(a.name) && !/url\(|:|&/i.test(a.value) && (!/^(fill|stroke)$/.test(a.name) || IR_COL.test(a.value.trim()))).map((a) => ` ${a.name}="${irE(a.value)}"`).join('');
  const out = (el) => {
    const t = el.localName; if (el.namespaceURI !== 'http://www.w3.org/2000/svg' || t === 'svg' || !IR_TAG.has(t)) return '';
    if (t === 'g' && el.classList.contains('n')) {
      const c = el.querySelector('circle'), x = +c?.getAttribute('cx') || 0, y = +c?.getAttribute('cy') || 0;
      return `<g class="n"${att(el)}><circle cx="${x}" cy="${y}" r="12"/><text x="${x}" y="${y}">${irE(el.textContent.trim())}</text></g>`;
    }
    return `<${t}${att(el)}${t === 'text' && !el.closest('[fill]') ? ' fill="var(--ink)"' : ''}>${kids(el)}</${t}>`;
  };
  return `<svg viewBox="${vb.join(' ')}" data-vw="${vb[2]}" role="img" aria-label="${irE(label)}">${kids(root)}</svg>`;
}
const irSpec = (s) => `${s.text ? `<p>${irE(s.text)}</p>` : ''}${s.who ? `<span>${irE(s.who)}</span>` : ''}${s.money ? `<em>${irE(s.money).replace(/\([^()]{1,16}\)/g, '<wbr><span class="ir-nb">$&</span>')}</em>` : ''}`; // 하는 일, 업체, 값
function irDrawing(f, W) {
  return `<div class="ir-dr${W >= 720 && f.items.length <= 6 ? ' beside' : ''}${W >= 620 ? ' w' : ''}"><div class="pic">${irSvg(f.svg, f.title)}</div>
    <ol>${f.items.map((s) => `<li><i>${irE(s.n)}</i><div><b>${irE(s.title)}</b>${irSpec(s)}</div></li>`).join('')}</ol></div>`;
}
// 그림이 줄어도 글자는 13, 번호는 반지름 10 아래로 안 내려가게 키움. 키운 글자가 겹치거나 칸을 넘으면 그림을 넓힘(옆 배치 → 위아래 배치 → 옆으로 밀어 보기). irDraw가 그린 뒤 부름
function irFit(box) {
  const pic = box.querySelector('.pic'), svg = pic?.querySelector('svg'); if (!svg) return;
  const vw = +svg.dataset.vw, tx = [...svg.querySelectorAll('text,tspan')].filter((t) => !t.closest('.n')), nums = [...svg.querySelectorAll('.n')];
  const fs = tx.map((t) => parseFloat(t.getAttribute('font-size')) || (t.localName === 'text' ? 14 : 0)), leaf = tx.filter((t) => !t.querySelector('tspan'));
  const shapes = [...svg.querySelectorAll('rect,circle,ellipse,path,polygon')].filter((s) => !s.closest('.n')), rc = (e) => e.getBoundingClientRect(), eps = 1.5;
  const inn = (a, b) => a.left >= b.left - eps && a.right <= b.right + eps && a.top >= b.top - eps && a.bottom <= b.bottom + eps, hit = (a, b) => a.left < b.right - eps && b.left < a.right - eps && a.top < b.bottom - eps && b.top < a.bottom - eps;
  const set = (w) => { // 그림 폭 w(px)에서 글자와 번호 크기
    svg.style.width = w ? `${w}px` : ''; svg.style.maxWidth = w ? 'none' : ''; const k = rc(svg).width / vw;
    tx.forEach((t, i) => { if (fs[i]) t.style.fontSize = `${Math.max(fs[i], 13 / k).toFixed(2)}px`; });
    nums.forEach((g) => { const r = Math.max(12, 10 / k); g.firstChild.setAttribute('r', r.toFixed(1)); g.lastChild.style.fontSize = `${(r * 1.15).toFixed(1)}px`; });
  };
  let home = null;
  const bad = () => {
    const b = leaf.map(rc), n = nums.map((g) => rc(g.firstChild)), s = shapes.map(rc), v = rc(svg);
    home ||= b.map((r) => s.map((q, j) => [q, j]).filter(([q]) => inn(r, q)).sort((x, y) => x[0].width * x[0].height - y[0].width * y[0].height)[0]?.[1] ?? -1); // 글자가 원래 들어 있던 칸
    return b.reduce((a, r, i) => a + (inn(r, v) ? 0 : 1) + (home[i] >= 0 && !inn(r, s[home[i]]) ? 1 : 0) + b.slice(i + 1).filter((q) => hit(r, q)).length + n.filter((q) => hit(r, q)).length, 0)
      + n.reduce((a, r, i) => a + n.slice(i + 1).filter((q) => hit(r, q)).length, 0);
  };
  const side = box.classList.contains('beside'); box.classList.remove('beside');
  set(vw); const base = bad(), full = Math.ceil(vw * 13 / 14); // 원래 크기에서 이미 겹친 것은 그대로 둠
  if (side) { box.classList.add('beside'); set(0); if (bad() <= base) return; box.classList.remove('beside'); }
  set(0); const W = pic.clientWidth; if (bad() <= base || irS.print) return;
  pic.classList.add('ir-sx'); pic.tabIndex = 0;
  for (const w of [1.2, 1.4, 1.6].map((k) => Math.round(W * k)).filter((w) => w < full)) { set(w); if (bad() <= base) return; }
  set(Math.max(W, full));
}
function irChain(f, W) {
  const n = f.cols.length, v = (W - 36 * (n - 1)) / n < 136; // 칸이 너무 좁으면 위에서 아래로
  return `<div class="ir-ch${v ? ` v${W >= 620 ? ' w' : ''}` : ''}" style="--n:${n}">${f.cols.map((c) => `<div class="col"><div class="t">${irE(c.title)}</div><ul>${c.boxes.map((b) => `<li${b.hl ? ' class="hl"' : ''}><div><b>${irE(b.title)}</b>${irSpec(b)}</div></li>`).join('')}</ul></div>`).join('')}</div>`;
}
function irLife(f, W) {
  const has = (k) => f.steps.some((s) => s[k]), wd = (k, h, mx) => Math.ceil(Math.min(mx, Math.max(irW(h, 15), ...f.steps.map((s) => irW(s[k] || '', 15))) + 4)), pay = has('pay'), dur = has('dur');
  return `<div class="ir-lf${W < 620 ? ' m' : ''}" style="--c:20px ${wd('when', '시점', 136)}px ${dur ? `${wd('dur', '기간', 112)}px ` : ''}minmax(0, 1fr)${pay ? ` ${Math.max(112, wd('pay', '대금 수취', 208))}px` : ''}">
    <div class="hd"><span></span><span>시점</span>${dur ? '<span>기간</span>' : ''}<span>내용</span>${pay ? '<span>대금 수취</span>' : ''}</div>
    <ol>${f.steps.map((s) => `<li${s.pay && !/^(0원?|없음|[-–])/.test(s.pay) ? ' class="pay"' : ''}><i></i><span class="w">${irE(s.when)}</span>${dur ? `<span class="d">${irE(s.dur)}</span>` : ''}<div><b>${irE(s.title)}</b>${s.text ? `<p>${irE(s.text)}</p>` : ''}</div>${pay ? `<em>${irE(s.pay)}</em>` : ''}</li>`).join('')}</ol></div>`;
}
// 실제 사진(photo, 2026-12-25 사용자 "실제 사진들 있으면 좋을 듯"): 한 줄에 1～3장. 자리는 비율로 먼저 잡고, 그림은 화면에 가까워지면 irPhotos가 받아 넣음
function irPhoto(f) {
  return `<div class="ir-ph n${Math.min(3, f.items.length)}">${f.items.map((s) => `<div><div class="im${s.fit === 'contain' ? ' ct' : ''}" data-ir-img="${irE(s.file)}" data-alt="${irE(s.title)}"></div><p><b>${irE(s.title)}</b>${s.text ? ` ${irE(s.text)}` : ''}</p></div>`).join('')}</div>`;
}
function irPhotos(el) {
  const put = async (b) => {
    const im = new Image(); im.alt = b.dataset.alt;
    try { im.src = await irS.src(b.dataset.irImg); await im.decode(); b.replaceChildren(im); } catch { b.textContent = '사진을 불러오지 못했습니다'; }
  };
  const l = [...el.querySelectorAll('[data-ir-img]')]; if (!l.length || !irS.src) return;
  if (irS.print) { l.forEach((b) => { b.innerHTML = `<img src="${irE(irS.src(b.dataset.irImg))}" alt="">`; }); return; }
  const ob = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { ob.unobserve(e.target); put(e.target); } }), { rootMargin: '600px' });
  l.forEach((b) => ob.observe(b));
}
function irBody(f, W) {
  if (f.kind === 'photo') return irPhoto(f);
  if (f.kind === 'table') return irTable(f.head, f.rows, W, f.hl);
  if (f.kind === 'flow') return `<ol class="ir-flow">${f.steps.map((s) => `<li${s.hl ? ' class="hl"' : ''}><b>${irE(s.title)}</b><span>${irE(s.who)}</span><em>${irE(s.money)}</em></li>`).join('')}</ol>`;
  if (f.kind === 'timeline') return `<ol class="ir-tl${f.items.length > 5 && W > 640 ? ' two' : ''}" style="--r:${Math.ceil(f.items.length / 2)}">${f.items.map((s) => `<li${s.hl ? ' class="hl"' : ''}><span>${irE(s.date)}</span><p>${irE(s.text)}</p></li>`).join('')}</ol>`;
  if (f.kind === 'draw') return irDrawing(f, W);
  if (f.kind === 'chain') return irChain(f, W);
  if (f.kind === 'life') return irLife(f, W);
  if (f.tbl) return irData(f, W);
  if (f.kind === 'scatter') return irScatter(f, W);
  const lw = Math.max(...f.x.map((t) => Math.max(...String(t).split(/\s/).map((p) => irW(p))))), time = f.x.every((t) => /\d{2}/.test(t) && String(t).length < 9);
  if (f.kind === 'hbar' || f.kind === 'bar' && !time && lw > (W - 50) / f.x.length && !f.series.some((s) => s.type === 'line' || s.axis === 'r')) return irBars(f, W); // 항목 이름이 길면 눕힘
  return irCols(f, W);
}
function irLegend(f) {
  const l = f.kind === 'scatter' ? [...new Set(f.points.map((p) => p.g || ''))].filter(Boolean) : (f.series || []).map((s) => s.name), rest = (i) => f.kind !== 'scatter' && f.series[i], two = f.series?.some((s) => s.axis === 'r');
  const est = f.est?.length ? '<span class="e">옅은 색은 전망</span>' : '';
  if (f.tbl || l.length < 2 || two && f.series.length === 2) return est && !f.tbl ? `<div class="ir-lg">${est}</div>` : '';
  return `<div class="ir-lg">${l.map((n, i) => `<span><i style="background:${irCol(i, rest(i))}"></i>${irE(n)}</span>`).join('')}${est}</div>`;
}

/* ---------- 본문 ---------- */
// 보고서 전체에서 도표 번호를 이어 붙이고 id → 번호 표를 만듦. 화면을 새로 그릴 때마다 한 번
function irFold(f) {
  const amt = (s) => Math.abs([...s.data].reverse().find((v) => v != null) || 0), keep = new Set([...f.series].sort((a, b) => amt(b) - amt(a)).slice(0, 5));
  const rest = f.series.filter((s) => !keep.has(s)); if (f.kind === 'line') return;
  f.series = [...f.series.filter((s) => keep.has(s)), { name: '그 밖', rest: true, data: f.x.map((_, k) => +rest.reduce((a, s) => a + (s.data[k] || 0), 0).toFixed(2)) }];
  f.note = [f.note, `그 밖은 ${rest.map((s) => s.name).join(', ')}`].filter(Boolean).join('. ');
}
// 장 번호(2판): 묶음(part)이 있는 장은 로마 숫자, 부록은 번호 없이 '부록.'. part가 없으면 빈 값. industry.js 목차와 PDF가 같이 부름
function irChap(secs) {
  const R = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']], rom = (n) => R.reduce((s, [v, c]) => { while (n >= v) { s += c; n -= v; } return s; }, ''); let n = 0;
  return secs.map((s) => ({ part: s.part || '', no: !s.part ? '' : s.part === '부록' ? '부록' : rom(++n), title: s.part ? String(s.title).replace(/^(부록|[IVX]+)[.]?\s+/, '') : s.title }));
}
function irPrep(secs) {
  irS.figs = []; const ids = {};
  secs.forEach((s) => (s.blocks || []).forEach((b) => { if (b.t === 'fig' && b.series?.length > 6) irFold(b); }));
  secs.forEach((s) => (s.blocks || []).forEach((b) => { if (b.t === 'fig') { irS.figs.push(b); b.no = irS.figs.length; if (b.id) ids[b.id] = b.no; } }));
  return ids;
}
const irChart = (f) => ['bar', 'line', 'stack', 'hbar', 'scatter'].includes(f.kind);
function irFig(f) {
  const u = f.unit && irChart(f) && f.kind !== 'scatter' && !f.series.some((s) => s.axis === 'r') ? `<span class="u">단위 ${irE(f.unit)}</span>` : '';
  return `<figure class="ir-fig" id="ir-f${f.no}"><figcaption><b>도표 ${f.no}. ${irE(f.title)}</b>${u}${irChart(f) && !irS.print ? `<button type="button" class="ir-tg" data-ir-tb="${f.no}" aria-pressed="false">표로 보기</button>` : ''}</figcaption>
    <div class="ir-b" data-ir="${f.no}"></div><p class="ir-src">${f.kind === 'photo' ? '사진' : '자료'}: ${irE(f.source)}${f.note ? `<br>${irE(f.note)}` : ''}</p></figure>`;
}
function irSection(s, ids) {
  const o = []; let two = [];
  const flush = () => { if (two.length === 1) { o.push(two[0]); two = []; } if (two.length) { o.push(`<div class="ir-two">${two.join('')}</div>`); two = []; } };
  (s.blocks || []).forEach((b) => {
    if (b.t === 'fig' && b.half) { two.push(irFig(b)); if (two.length === 2) flush(); return; }
    flush();
    if (b.t === 'h') o.push(`<div class="ir-h"><h3>${irE(b.title)}</h3>${b.sub ? `<p>${irE(b.sub)}</p>` : ''}</div>`);
    else if (b.t === 'p') o.push(`<div class="ir-p"><div class="s">${irE(b.side || '')}</div><p><b>${irRich(b.lead, ids)}</b> ${irRich(b.text, ids)}</p></div>`);
    else if (b.t === 'terms') o.push(`<div class="ir-p"><div class="s">용어</div><dl class="ir-dl">${(b.items || []).map((x) => `<div><dt>${irE(x.term)}</dt><dd>${irE(x.desc)}</dd></div>`).join('')}</dl></div>`);
    else if (b.t === 'fig') o.push(irFig(b));
  });
  flush();
  return `<div class="ir">${s.sub ? `<p class="ir-sub">${irE(s.sub)}</p>` : ''}${o.join('')}</div>`;
}
function irDraw(root, force) {
  root.querySelectorAll('[data-ir]').forEach((el) => {
    const f = irS.figs[+el.dataset.ir - 1], W = Math.floor(el.clientWidth); if (!f || !W || !force && +el.dataset.w === W) return;
    if (f.kind === 'photo' && el.dataset.w && !irS.print) return; // 사진 폭은 CSS가 맞춤
    el.dataset.w = W;
    try { el.innerHTML = irLegend(f) + irBody(f, W); if (f.kind === 'draw') irFit(el.firstElementChild); if (f.kind === 'photo') irPhotos(el); } catch { el.innerHTML = '<p class="ir-src">도표 자료 형식이 올바르지 않습니다</p>'; }
  });
}
// PDF 쪽 나눔(ind_report.py pdf만 부름): 쪽 높이 H로 어디서 넘어갈지 어림해, 도표가 안 들어가 쪽 아래가 비면 그 도표 뒤 문단을 앞으로 당겨 채움. 소제목은 넘지 않음. 쪽의 반이 넘는 표만 줄 사이에서 나눔
function irPages(main, H) {
  const LN = 28, top = (e) => e.getBoundingClientRect().top, bot = (e) => e.getBoundingClientRect().bottom, isP = (e) => e?.matches('.ir-p'), isF = (e) => e?.matches('.ir-fig, .ir-two');
  main.querySelectorAll('.ir-fig').forEach((e) => { if (e.querySelector('.ir-tw') && bot(e) - top(e) > H * .5) e.classList.add('brk'); });
  const step = () => {
    const l = [...main.querySelectorAll('.sec > h2, .ir > *')]; let ps = top(l[0]);
    for (let i = 0; i < l.length; i++) {
      const e = l[i]; if (!isP(e) && !isF(e)) continue;
      let g = i; while (g > 0 && !isP(l[g - 1]) && !isF(l[g - 1])) g--;
      if (bot(e) - ps <= H) continue;
      const room = H - (top(e) - ps);
      if (isP(e)) {
        const n = Math.round((bot(e) - top(e)) / LN), k = Math.min(Math.floor(room / LN), n - 3);
        ps = k >= 3 ? top(e) + k * LN : top(l[g]); continue;
      }
      if (e.classList.contains('brk') && room > 200) { ps += H; continue; }
      if (room >= LN * 4) { let q = e.nextElementSibling; while (isF(q)) q = q.nextElementSibling; if (isP(q)) { e.before(q); return true; } }
      ps = top(l[g]);
    }
    return false;
  };
  for (let i = 0; i < 200 && step(); i++);
}
// 화면 연결: 폭이 바뀌면 다시 그리고, 표로 보기와 도표 번호 누르기, 값 풍선을 받음
function irBind(root) {
  irDraw(root);
  const ro = new ResizeObserver(() => { if (!root.isConnected) { ro.disconnect(); tip.remove(); return; } irDraw(root); }); ro.observe(root);
  const tip = document.createElement('div'); tip.className = 'ir-tip'; tip.hidden = true; root.append(tip);
  root.addEventListener('click', (ev) => {
    const t = ev.target.closest('[data-ir-tb]');
    if (t) { const f = irS.figs[+t.dataset.irTb - 1]; f.tbl = !f.tbl; t.textContent = f.tbl ? '차트로 보기' : '표로 보기'; t.setAttribute('aria-pressed', String(!!f.tbl)); const el = root.querySelector(`[data-ir="${f.no}"]`); el.dataset.w = ''; irDraw(root); return; }
    const g = ev.target.closest('[data-ir-go]'); if (g) root.querySelector(`#ir-f${g.dataset.irGo}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  const hide = () => { tip.hidden = true; };
  root.addEventListener('pointermove', (ev) => {
    const k = ev.target.closest?.('[data-ir-k]'), f = k && irS.figs[+k.closest('[data-ir]').dataset.ir - 1]; if (!f) { hide(); return; }
    const i = +k.dataset.irK, row = (c, n, v) => `<div>${c ? `<i style="background:${c}"></i>` : ''}<span>${irE(n)}</span><b>${irE(v)}</b></div>`;
    if (f.kind === 'scatter') { const p = f.points.filter((q) => q.x != null && q.y != null)[i]; tip.innerHTML = `<strong>${irE(p.name)}</strong>${row('', f.xLabel || 'x', irFmt(p.x))}${row('', f.yLabel || 'y', irFmt(p.y))}`; }
    else tip.innerHTML = `<strong>${irE(f.x[i])}${(f.est || []).map(String).includes(String(f.x[i])) ? ' 전망' : ''}</strong>${f.series.map((s, j) => row(irCol(j, s), s.name, irVal(s.data[i], s.axis === 'r' ? f.unitR || '' : f.unit || ''))).join('')}`;
    tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight; tip.style.left = `${Math.min(innerWidth - w - 8, Math.max(8, ev.clientX + 14))}px`; tip.style.top = `${ev.clientY + h + 20 > innerHeight ? ev.clientY - h - 12 : ev.clientY + 16}px`;
  });
  root.addEventListener('pointerleave', hide);
  document.addEventListener('scroll', hide, { capture: true, passive: true });
}
