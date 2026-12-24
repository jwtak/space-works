/* 시장동향 › Pre-IPO › 락업(#market/preipo/lock) — 상장 전 투자자의 의무보유 규정, 거래소 기준, 실제 기간, 사례, 기사.
   데이터: mkS.ipoVal.lock_watch(규정·기준·사례·기사, 원본 market\ipo_lock_watch.py 매주 월 + 사람이 확인한 market\lock_base.json),
           mkS.ipoVal.float(상장일 유통비율, market\ipo_float.py 평일),
           mkS.ipoVal.fi_lock.kq4·kq4_lead(코스닥 투자기간 2년 미만 통계, market\ipo_fi_lock.py 평일).
   market.js 도우미(mkSec·mkSeg·mkLegend·mkNum·lkShare·lkTbl·mkFiLockHTML·MK_NONE) 사용. */
const LW_BAR = { rule: '#1F4C9E', krx: '#8FB8F3' };
const LW_RAMP = { 0: '#CBD5E1', 1: '#8FB8F3', 2: '#6496E6', 3: '#3A70CC', 6: '#1F4C9E', 7: '#122C5E' }; // 기간은 순서가 있는 값이라 한 색을 옅은 데서 짙은 데로
const lwDart = (r) => `https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${encodeURIComponent(r)}`;
const lwA = (u, t) => (/^https:\/\//.test(u || '') ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>` : esc(t));
const lwD = (d) => String(d || '').replace(/-/g, '.').replace(/^20(\d\d)/, '$1');
// 필터 줄: 카드 제목 옆 작은 세그먼트 대신 이름표 + 단추를 카드 첫 줄에(2026-12-24 사용자 '필터가 보기 쉽지 않음')
const lwFilt = (label, key, opts, cur) => `<div class="lw-filt" role="group" aria-label="${esc(label)}"><span>${esc(label)}</span>${opts.map(([v, l]) => `<button type="button" data-mk-seg="${key}" data-v="${v}" aria-pressed="${String(cur) === String(v)}" class="${String(cur) === String(v) ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>`;
const lwGrp = (t, body) => (body ? `<h2 class="lw-h">${t}</h2>${body}` : '');
const lwMo = (n) => (n ? `${n}개월` : '없음');

function lwChanges(W) {
  if (!W.changes?.length) return '';
  return mkSec('바뀐 것', '', `<div class="lw-news">${W.changes.map((c) => `<div class="r"><span class="d">${lwD(c.date)}</span><span class="k">${esc(c.kind)} ${esc(c.state)}</span><div class="b"><b>${esc(c.what)}</b><small>${lwA(c.url, c.source)}</small></div></div>`).join('')}</div>`, 'lw-chg');
}
function lwBands(W) {
  const B = W.bands || []; if (!B.length) return '';
  const max = Math.max(...B.map((b) => b.rule + b.krx), 1), w = (n) => (n / max) * 100;
  const seg = (n, k, l) => (n ? `<i style="width:${w(n)}%;background:${LW_BAR[k]}" title="${esc(`${l} ${n}개월`)}" class="${k === 'rule' ? 'w' : ''}"><u>${esc(l)}</u> ${n}개월</i>` : '');
  const rows = B.map((b) => `<div class="r"><b>${esc(b.label)}</b><div class="bar">${seg(b.rule, 'rule', '규정')}${seg(b.krx, 'krx', '거래소 기준')}</div><strong>${lwMo(b.rule + b.krx)}</strong></div>`).join('');
  const flow = `<div class="lw-flow" role="img" aria-label="투자기간은 투자일부터 예심 청구일까지, 락업은 상장일부터 셉니다"><b>투자</b><span class="on">투자기간</span><b>예심 청구</b><span></span><b>상장</b><span class="on">락업</span><b>매도 가능</b></div>`;
  const sum = esc(W.summary || '').replace(/\[([^\]]+)\]\((\d{14})\)/g, (_, t, r) => `<a href="${lwDart(r)}" target="_blank" rel="noopener">${t}</a>`); // [회사](접수번호) → 신고서 링크
  const c = (W.cites || []).map((x) => lwA(lwDart(x.rcept), x.name)).join(', ');
  return mkSec('코스닥 신주 락업', `<span class="mk-dim mk-hd">벤처금융(기관전용 PEF 포함)</span>`, `${flow}<div class="lw-bars" role="img" aria-label="${esc(`투자기간별 락업. ${B.map((b) => `${b.label} ${lwMo(b.rule + b.krx)}`).join(', ')}`)}"><div class="r h"><span>투자기간</span><span></span><span>합계</span></div>${rows}</div>
    <div class="mk-legend lw-mleg"><span><i style="background:${LW_BAR.rule}"></i>규정</span><span><i style="background:${LW_BAR.krx}"></i>거래소 기준</span></div>
    ${sum ? `<p class="lw-sum">${sum}</p>` : ''}
    ${c ? `<p class="lw-src"><span>같은 기준이 적힌 증권신고서</span>${c}</p>` : ''}`);
}
function lwWays(W) {
  const T = W.ways; if (!T?.rows?.length) return '';
  const cls = (v) => (v === '없음' ? 'mk-dim' : '');
  return mkSec('들어가는 방법별 규정 락업', `<span class="mk-dim mk-hd">벤처금융(기관전용 PEF 포함)</span>`, `<div class="mk-scroll"><table class="mk-tbl mk-ref lw-ways"><thead><tr><th class="st">방법</th>${T.cols.map((c) => `<th>${esc(c)}</th>`).join('')}<th>근거</th></tr></thead><tbody>${T.rows.map((r) => `<tr><td class="st"><b>${esc(r.t)}</b>${r.s ? `<small>${esc(r.s)}</small>` : ''}</td>${r.v.map(([v, s], i) => `<td data-h="${esc(T.cols[i])}"><span class="v ${cls(v)}">${esc(v)}</span>${s ? `<small>${esc(s)}</small>` : ''}</td>`).join('')}<td class="why" data-h="근거">${String(r.b || '').split('\n').map((x) => `<small>${esc(x)}</small>`).join('')}</td></tr>`).join('')}</tbody></table></div>`);
}
function lwPoints(W) {
  if (!W.points?.length) return '';
  return mkSec('알아둘 규정', '', `<div class="lw-pts">${W.points.map((p) => `<div class="r"><b>${esc(p.t)}</b><div><p>${esc(p.d)}</p><small>${esc(p.b)}${p.u ? `, ${lwA(p.u, p.ul || '원문')}` : ''}</small></div></div>`).join('')}</div>`);
}
function lwActual() {
  const F = mkS.ipoVal?.fi_lock, K = F?.kq4; if (!K) return '';
  const g = K[mkS.lockGrp] ? mkS.lockGrp : 'all', order = (F.dist_order || []).map(([k, l]) => [k, l]);
  const ys = (K[g] || []).filter((r) => r.n); if (!ys.length) return '';
  const used = order.filter(([k]) => ys.some((r) => r.dist?.[k]));
  const bars = ys.map((r) => `<div class="r"><b>${esc(String(r.year))}</b><div class="bar">${used.filter(([k]) => r.dist?.[k]).map(([k, l]) => `<i style="width:${r.dist[k]}%;background:${LW_RAMP[k] || LW_RAMP[7]}" title="${esc(`${l} ${mkNum(r.dist[k], 1)}%`)}" class="${+k >= 3 ? 'w' : ''}${r.dist[k] < 18 ? ' s' : ''}">${r.dist[k] >= 8 ? lkShare(r.dist[k]) : ''}</i>`).join('')}</div><strong>${mkNum(r.median, 0)}개월</strong><span>${r.n}건</span></div>`).join('');
  const last = ys.reduce((a, r) => (r.year > a.year ? r : a), ys[0]);
  const L = (F.kq4_lead?.rows || []);
  const cols = [['1', '1개월'], ['2', '2개월'], ['3', '3개월'], ['x', '4개월 이상']];
  const pct = (r, k) => (k === 'x' ? order.filter(([o]) => +o >= 4).reduce((a, [o]) => a + (r.dist?.[o] || 0), 0) : r.dist?.[k]);
  return mkSec('투자기간 2년 미만 투자자가 실제로 건 기간', '<span class="mk-dim mk-hd">코스닥, 벤처금융과 전문투자자</span>', `${lwFilt('상장 방식', 'lockGrp', [['all', '전체'], ['tech', '기술특례']], g)}<div class="lk-stack lw-stack" role="img" aria-label="${esc(ys.map((r) => `${r.year}년 중앙값 ${r.median}개월, ${r.n}건`).join('. '))}"><div class="r h"><span>상장</span><span>락업 기간별 비율</span><span>중앙값</span><span>건수</span></div>${bars}</div>
    <div class="mk-legend">${used.map(([k, l]) => `<span><i style="background:${LW_RAMP[k] || LW_RAMP[7]}"></i>${esc(l)}</span>`).join('')}</div>
    ${L.length ? `<div class="mk-sub">${esc(String(F.kq4_lead.year || last.year))}년 주관사별</div>${lkTbl(['주관사', '회사', '건수', '중앙값', ...cols.map(([, l]) => l)], L.map((r) => `<tr><td class="st"><b>${esc(r.lead)}</b></td><td>${r.cos}곳</td><td>${r.n}건</td><td>${mkNum(r.median, 0)}개월</td>${cols.map(([k]) => `<td>${lkShare(pct(r, k) || 0)}</td>`).join('')}</tr>`))}` : ''}`);
}
// 상장일 유통비율: 막대 전체 = 증권신고서의 유통가능물량, 짙은 칸 = 기관 확약을 뺀 비율(market\ipo_float.py)
function lwFloat(W) {
  const Y = mkS.ipoVal?.float?.years; if (!Y?.all?.length) return '';
  const g = Y[mkS.lockFlt]?.length ? mkS.lockFlt : 'all', ys = Y[g], p = (n) => `${mkNum(n, 1)}%`, max = Math.max(...Y.all.map((y) => y.mean), ...(Y.tech || []).map((y) => y.mean));
  const rows = ys.map((y) => `<div class="r"><b>${y.year}</b><div class="bar"><i class="w" style="width:${(y.net_mean / max) * 100}%;background:${LW_BAR.rule}" title="${esc(`기관 확약 제외 ${p(y.net_mean)}`)}">${p(y.net_mean)}</i><i style="width:${((y.mean - y.net_mean) / max) * 100}%;background:${LW_BAR.krx}" title="${esc(`기관 확약 ${p(y.mean - y.net_mean)}`)}"></i></div><strong>${p(y.mean)}</strong><span>${y.n}곳</span></div>`).join('');
  const c = ys[0], who = g === 'tech' ? '코스닥 기술특례 상장사' : '코스닥 상장사';
  return mkSec('상장일 유통비율', '<span class="mk-dim mk-hd">코스닥, 상장예정주식수 대비 평균</span>', `${lwFilt('상장 방식', 'lockFlt', [['all', '전체'], ['tech', '기술특례']], g)}<div class="lk-stack lw-stack lw-float" role="img" aria-label="${esc(ys.map((y) => `${y.year}년 증권신고서 기준 ${p(y.mean)}, 기관 확약 제외 ${p(y.net_mean)}`).join(', '))}"><div class="r h"><span>상장</span><span></span><span>신고서</span><span>회사</span></div>${rows}</div>
    <div class="mk-legend"><span><i style="background:${LW_BAR.rule}"></i>기관 확약을 뺀 비율</span><span><i style="background:${LW_BAR.krx}"></i>공모 때 기관이 확약한 몫</span></div>
    <p class="lw-sum">${c.year}년 ${who} ${c.n}곳은 상장일에 팔 수 있는 주식이 증권신고서 기준 평균 ${p(c.mean)}이고, 공모 때 기관이 확약한 몫을 빼면 ${p(c.net_mean)}입니다. 확약을 빼고 25% 이하인 곳은 ${mkNum(c.net_le25, 0)}%입니다. ${esc(W.float_note || '')}</p>`);
}
function lwCases(W) {
  if (!W.cases?.length) return '';
  const days = (d) => (d.length > 1 ? `${Math.min(...d)}～${Math.max(...d)}일` : `${d[0]}일`);
  const rows = W.cases.flatMap((c) => c.locks.map((l, i) => `<tr><td class="st"><b>${lwA(lwDart(c.rcept), c.name)}</b></td><td>${days(l.days)}</td><td>${l.months.join(', ')}개월</td><td>${lwD(c.listed)}</td><td>${esc(c.lead || '-')}</td><td class="n">${i ? '' : esc(c.note || '')}</td></tr>`));
  return mkSec('예심 청구 1년 안에 신주로 들어간 사례', '<span class="mk-dim mk-hd">2026년 코스닥 상장</span>', `<div class="mk-scroll"><table class="mk-tbl lw-case"><thead><tr><th class="st">회사</th><th>투자 → 청구</th><th>락업</th><th>상장일</th><th>주관사</th><th class="n">비고</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`);
}
function lwNews(W) {
  const N = W.news || []; if (!N.length) return '';
  const all = String(mkS.lockNews) === '1', L = all ? N : N.slice(0, 8);
  return mkSec('기사', W.web_at ? `<span class="mk-dim mk-hd">${lwD(W.web_at.slice(0, 10))} 검색</span>` : '', `<div class="lw-news">${L.map((n) => `<div class="r"><span class="d">${lwD(n.date)}</span><span class="k">${esc(n.kind)}</span><div class="b"><b>${lwA(n.url, n.title)}</b><small>${esc(n.source)}. ${esc(n.summary)}</small></div></div>`).join('')}</div>
    ${N.length > 8 ? `<button class="btn ghost lw-more" type="button" data-mk-seg="lockNews" data-v="${all ? 0 : 1}">${all ? '접기' : `${N.length - 8}건 더 보기`}</button>` : ''}`);
}
function mkLockHTML() {
  const W = mkS.ipoVal?.lock_watch || {};
  return `${lwChanges(W)}${lwGrp('규정', `${lwBands(W)}${lwWays(W)}${lwPoints(W)}`)}${lwGrp('통계', `${lwActual()}${lwFloat(W)}${mkFiLockHTML()}`)}${lwGrp('사례와 기사', `${lwCases(W)}${lwNews(W)}`)}` || MK_NONE;
}

// 화면 설명(ⓘ). 규정 해석은 05. 딜소싱\Pre-IPO 리서치 노트 2-2절이 원본
function mkLockInfo(fiRowInfo) {
  const W = mkS.ipoVal?.lock_watch, R = W?.rules || {};
  return [
    ['기준', [W ? `코스닥 상장규정 ${R.kosdaq}, 시행세칙 ${R.kosdaq_sub}, 유가증권 상장규정 ${R.kospi} 개정본으로 ${lwD(W.checked)}에 확인했습니다.` : '',
      '거래소 기준은 원문이 공개돼 있지 않습니다. 증권신고서에 인용된 내용으로 정리했고, 2026년 1월부터 적용된 것으로 적혀 있습니다. 권고라서 회사와 주관사, 투자자 협의로 정해집니다.',
      '투자기간은 예심 청구일까지 센 기간이고, 락업은 상장일부터 셉니다.'].filter(Boolean)],
    ['누가 얼마나 묶이나', [
      { table: [
        ['대상', '코스닥', '유가증권'],
        ['최대주주 등', '6개월(기술성장기업, 신속이전기업 1년)', '6개월(최대주주가 사모집합투자기구면 1년)'],
        ['청구 전 1년 안에 최대주주 등에게서 산 구주', '6개월(기술성장 1년)', '6개월'],
        ['청구 전 1년 안에 받은 제3자배정 신주', '6개월(기술성장 1년). 벤처금융, 전문투자자는 세칙 제23조④로 제외', '발행일부터 1년, 상장 후 최소 6개월'],
        ['벤처금융, 전문투자자의 투자기간 2년 미만 지분', '1개월. 벤처금융 합계와 전문투자자 합계 각각 자본금 10% 한도. 대형법인이면 제외(세칙 제23조⑤2호)', '조항 없음'],
        ['상장주선인이 상장 전 취득', '6개월, 공모가 괴리율 30% 미만이면 3개월', '조항 없음'],
        ['거래소가 필요하다고 인정하는 주주 등', '2년 이내', '2년 이내'],
      ] },
      '최대주주 등의 임원에는 업무집행지시자도 들어갑니다. 복수의결권주식을 발행한 회사는 최다의결권자 등도 포함됩니다.']],
    ['신주와 구주', ['코스닥에서 1개월만 묶이는 것은 벤처금융이 신주를 직접 받아 청구일까지 들고 있는 경우입니다. 실무서는 이미 발행된 주식을 중간에 산 경우를 빼 주지 않는다고 해석합니다.', '최대주주가 아닌 주주의 구주도 그 주식이 청구 전 1년 안에 제3자배정으로 발행된 것이면 6개월(기술특례 1년)일 수 있습니다.', '구주에 대한 거래소 기준은 검토안이 기사로 나왔지만 시행됐는지는 확인하지 못했습니다.']],
    ['CB와 BW', '코스닥은 사채를 취득한 날, 유가증권은 사채가 발행된 날로 판단합니다. 청구 1년 전보다 먼저 확보한 CB는 1년 안에 전환해도 신주 6개월 대상이 아닙니다. 최대주주에게서 산 CB나 투자기간 2년 미만인 벤처금융 지분은 다른 조항이 적용될 수 있습니다.'],
    ['투자기간 2년 미만 투자자가 실제로 건 기간', '증권신고서에서 코스닥 규정 제26조①4호(투자기간 2년 미만 벤처금융, 전문투자자)로 묶인 투자자만 셉니다. 나눠 풀리면 전부 풀리는 가장 긴 기간입니다. 막대에 마우스를 올리면 비율이 나옵니다. 주관사는 올해 3곳 이상 상장시킨 곳만 있습니다.'],
    ['상장일 유통비율', '증권신고서의 상장 직후 유통가능물량을 상장예정주식수로 나눈 값입니다. 신고서는 공모주를 모두 팔 수 있는 물량으로 적으므로, 증권발행실적보고서에 나온 기관 확약 배정분을 뺀 비율을 함께 냅니다. 두 자료를 모두 확인한 회사만 넣었고, 스팩과 리츠는 뺍니다.'],
    ['신주 사례', '투자일과 락업 기간이 증권신고서에 함께 적힌 회사만 있습니다. 회사 이름을 누르면 신고서가 열립니다. 주관사가 직접 투자한 지분은 뺍니다.'],
    ['수요예측 확약', '상장 전 투자자의 의무보유와는 다른 제도입니다. 공모 때 기관이 스스로 거는 확약이고, 상장 후 주가 칸의 의무보유확약 비율이 이것입니다.'],
    ...(fiRowInfo ? [fiRowInfo] : []),
    ['갱신', '매주 월요일 오전에 새 증권신고서와 기사, 규정과 거래소 기준이 바뀌었는지를 찾습니다. 바뀐 것이 나오면 맨 위에 뜨고, 표의 기간은 원문을 확인한 뒤 고칩니다. 통계는 평일 저녁에 다시 계산합니다.'],
  ];
}
