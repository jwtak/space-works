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

// 이름표 + 본문 + 출처 줄. 본문의 [회사](접수번호)는 증권신고서 링크, 줄바꿈은 그대로
const lwMd = (t) => esc(t || '').replace(/\[([^\]]+)\]\((\d{14})\)/g, (_, n, r) => `<a href="${lwDart(r)}" target="_blank" rel="noopener">${n}</a>`).replace(/\n/g, '<br>');
const lwDef = (L, cls = '') => (Array.isArray(L) && L.length ? `<div class="lw-pts${cls}">${L.map((p) => `<div class="r"><b>${esc(p.t)}</b><div><p>${lwMd(p.d)}</p>${p.b || p.u ? `<small>${[p.u ? lwA(p.u, p.ul || '원문') : '', esc(p.b || '')].filter(Boolean).join(', ')}</small>` : ''}</div></div>`).join('')}</div>` : '');

function lwChanges(W) {
  if (!W.changes?.length) return '';
  return mkSec('개정 및 변경 사항', '', `<div class="lw-news">${W.changes.map((c) => `<div class="r"><span class="d">${lwD(c.date)}</span><span class="k">${esc(c.kind)} ${esc(c.state)}</span><div class="b"><b>${esc(c.what)}</b><small>${lwA(c.url, c.source)}</small></div></div>`).join('')}</div>`, 'lw-chg');
}
function lwBands(W) {
  const B = W.bands || []; if (!B.length) return '';
  const max = Math.max(...B.map((b) => Math.max(b.rule + b.krx, b.vol?.[1] || 0)), 1), w = (n) => (n / max) * 100;
  const seg = (n, k, l) => (n ? `<i style="width:${w(n)}%;background:${LW_BAR[k]}" title="${esc(`${l} ${n}개월`)}" class="${k === 'rule' ? 'w' : ''}"><u>${esc(l)}</u> ${n}개월</i>` : '');
  const tot = (b) => (b.vol ? `${b.vol.join('～')}개월` : lwMo(b.rule + b.krx));
  const vol = (b) => (b.vol ? `<i style="width:${w(b.vol[1])}%" class="v" title="${esc(`규정상 대상 아님, 자발적 확약 통상 ${tot(b)}`)}"><u>규정상 대상 아님, 자발적 확약</u> ${tot(b)}</i>` : '');
  const rows = B.map((b) => `<div class="r"><b>${esc(b.label)}</b><div class="bar">${seg(b.rule, 'rule', '상장규정')}${seg(b.krx, 'krx', '거래소 가이드라인')}${vol(b)}</div><strong>${tot(b)}</strong></div>`).join('');
  const flow = `<div class="lw-flow" role="img" aria-label="투자기간은 투자일부터 예심 청구일까지, 의무보유기간은 상장일부터 산정"><b>투자</b><span class="on">투자기간</span><b>예심 청구</b><span></span><b>상장</b><span class="on">의무보유</span><b>매각 가능</b></div>`;
  return mkSec('투자기간별 의무보유기간', '<span class="mk-dim mk-hd">코스닥 신주, 벤처금융(기관전용 PEF 포함)</span>', `${flow}<div class="lw-bars" role="img" aria-label="${esc(`투자기간별 의무보유기간. ${B.map((b) => `${b.label} ${b.vol ? '규정상 대상 아님, 자발적 확약 ' : ''}${tot(b)}`).join(', ')}`)}"><div class="r h"><span>투자기간</span><span></span><span>합계</span></div>${rows}</div>
    <div class="mk-legend lw-mleg"><span><i style="background:${LW_BAR.rule}"></i>상장규정</span><span><i style="background:${LW_BAR.krx}"></i>거래소 가이드라인</span>${B.some((b) => b.vol) ? '<span><i class="v"></i>자발적 확약(규정상 대상 아님)</span>' : ''}</div>
    ${lwDef(W.summary, ' lw-note')}`);
}
// 거래소 가이드라인: 신주는 증권신고서 인용, 기술특례 구주는 2025년 검토안 보도(lock_base.json guide)
function lwGuide(W) {
  const G = W.guide; if (!G?.rows?.length) return '';
  const cls = (v) => (/^(대상 아님|확인 불가|면제)/.test(v) ? 'mk-dim' : ''), C = G.cols;
  const cites = (W.cites || []).map((x) => lwA(lwDart(x.rcept), x.name)).join(', ');
  const th = C.map((c, i) => `<th>${esc(c)}${G.subs?.[i] ? `<small>${esc(G.subs[i])}</small>` : ''}</th>`).join('');
  const rows = G.rows.map((r) => `<tr><td class="st"><b>${esc(r.t)}</b></td>${r.v.map(([v, s], i) => `<td data-h="${esc(C[i] + (G.subs?.[i] ? `(${G.subs[i]})` : ''))}"><span class="v ${cls(v)}">${esc(v)}</span>${s ? `<small>${esc(s)}</small>` : ''}</td>`).join('')}<td class="why" data-h="${esc(C[C.length - 1])}">${lwMd(r.c)}</td></tr>`).join('');
  return mkSec('거래소 가이드라인', '<span class="mk-dim mk-hd">투자기간에 따른 의무보호예수기간 차등화 가이드라인, 코스닥</span>', `<div class="mk-scroll"><table class="mk-tbl mk-ref lw-ways lw-guide"><thead><tr><th class="st">투자기간</th>${th}</tr></thead><tbody>${rows}</tbody></table></div>
    ${lwDef(G.points, ' lw-note')}
    ${cites ? `<p class="lw-src"><span>인용 증권신고서</span>${cites}</p>` : ''}`);
}
function lwWays(W) {
  const T = W.ways; if (!T?.rows?.length) return '';
  const cls = (v) => (v === '대상 아님' ? 'mk-dim' : '');
  return mkSec('취득 유형별 의무보유기간', '<span class="mk-dim mk-hd">상장규정 기준, 벤처금융(기관전용 PEF 포함)</span>', `<div class="mk-scroll"><table class="mk-tbl mk-ref lw-ways"><thead><tr><th class="st">취득 유형</th>${T.cols.map((c) => `<th>${esc(c)}</th>`).join('')}<th>근거</th></tr></thead><tbody>${T.rows.map((r) => `<tr><td class="st"><b>${esc(r.t)}</b>${r.s ? `<small>${esc(r.s)}</small>` : ''}</td>${r.v.map(([v, s], i) => `<td data-h="${esc(T.cols[i])}"><span class="v ${cls(v)}">${esc(v)}</span>${s ? `<small>${esc(s)}</small>` : ''}</td>`).join('')}<td class="why" data-h="근거">${String(r.b || '').split('\n').map((x) => `<small>${esc(x)}</small>`).join('')}</td></tr>`).join('')}</tbody></table></div>`);
}
function lwPoints(W) {
  return W.points?.length ? mkSec('세부 적용 기준', '', lwDef(W.points)) : '';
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
  return mkSec('의무보유기간 분포', '<span class="mk-dim mk-hd">코스닥, 투자기간 2년 미만 벤처금융 및 전문투자자</span>', `${lwFilt('상장 방식', 'lockGrp', [['all', '전체'], ['tech', '기술특례']], g)}<div class="lk-stack lw-stack" role="img" aria-label="${esc(ys.map((r) => `${r.year}년 중앙값 ${r.median}개월, ${r.n}건`).join('. '))}"><div class="r h"><span>연도</span><span>기간별 비중</span><span>중앙값</span><span>건수</span></div>${bars}</div>
    <div class="mk-legend">${used.map(([k, l]) => `<span><i style="background:${LW_RAMP[k] || LW_RAMP[7]}"></i>${esc(l)}</span>`).join('')}</div>
    ${L.length ? `<div class="mk-sub">${esc(String(F.kq4_lead.year || last.year))}년 주관사별</div>${lkTbl(['주관사', '회사', '건수', '중앙값', ...cols.map(([, l]) => l)], L.map((r) => `<tr><td class="st"><b>${esc(r.lead)}</b></td><td>${r.cos}곳</td><td>${r.n}건</td><td>${mkNum(r.median, 0)}개월</td>${cols.map(([k]) => `<td>${lkShare(pct(r, k) || 0)}</td>`).join('')}</tr>`))}` : ''}`);
}
// 상장일 유통비율: 막대 전체 = 증권신고서의 유통가능물량, 짙은 칸 = 기관 확약을 뺀 비율(market\ipo_float.py)
function lwFloat(W) {
  const Y = mkS.ipoVal?.float?.years; if (!Y?.all?.length) return '';
  const g = Y[mkS.lockFlt]?.length ? mkS.lockFlt : 'all', ys = Y[g], p = (n) => `${mkNum(n, 1)}%`, max = Math.max(...Y.all.map((y) => y.mean), ...(Y.tech || []).map((y) => y.mean));
  const rows = ys.map((y) => `<div class="r"><b>${y.year}</b><div class="bar"><i class="w" style="width:${(y.net_mean / max) * 100}%;background:${LW_BAR.rule}" title="${esc(`확약 차감 후 ${p(y.net_mean)}`)}">${p(y.net_mean)}</i><i style="width:${((y.mean - y.net_mean) / max) * 100}%;background:${LW_BAR.krx}" title="${esc(`확약 배정분 ${p(y.mean - y.net_mean)}`)}"></i></div><strong>${p(y.mean)}</strong><span>${y.n}곳</span></div>`).join('');
  const c = ys[0], who = g === 'tech' ? '코스닥 기술특례 신규상장' : '코스닥 신규상장';
  return mkSec('상장일 유통가능물량 비율', '<span class="mk-dim mk-hd">코스닥, 상장예정주식수 대비 평균</span>', `${lwFilt('상장 방식', 'lockFlt', [['all', '전체'], ['tech', '기술특례']], g)}<div class="lk-stack lw-stack lw-float" role="img" aria-label="${esc(ys.map((y) => `${y.year}년 증권신고서 기준 ${p(y.mean)}, 확약 차감 후 ${p(y.net_mean)}`).join(', '))}"><div class="r h"><span>연도</span><span></span><span>신고서</span><span>회사</span></div>${rows}</div>
    <div class="mk-legend"><span><i style="background:${LW_BAR.rule}"></i>기관 의무보유확약 차감 후</span><span><i style="background:${LW_BAR.krx}"></i>기관 의무보유확약 배정분</span></div>
    ${lwDef([{ t: `${c.year}년 평균`, d: `증권신고서 기준 ${p(c.mean)}, 기관 의무보유확약 차감 후 ${p(c.net_mean)}. 차감 후 25% 이하 비중 ${mkNum(c.net_le25, 0)}%`, b: `${who} ${c.n}개사, 증권신고서 및 증권발행실적보고서` }, ...(Array.isArray(W.float_note) ? W.float_note : [])], ' lw-note')}`);
}
function lwCases(W) {
  if (!W.cases?.length) return '';
  const days = (d) => (d.length > 1 ? `${Math.min(...d)}～${Math.max(...d)}일` : `${d[0]}일`);
  const rows = W.cases.flatMap((c) => c.locks.map((l, i) => `<tr><td class="st"><b>${lwA(lwDart(c.rcept), c.name)}</b></td><td>${days(l.days)}</td><td>${l.months.join(', ')}개월</td><td>${lwD(c.listed)}</td><td>${esc(c.lead || '-')}</td><td class="n">${i ? '' : esc(c.note || '')}</td></tr>`));
  return mkSec('예심 청구 전 1년 이내 신주 취득 사례', '<span class="mk-dim mk-hd">2026년 코스닥 상장</span>', `<div class="mk-scroll"><table class="mk-tbl lw-case"><thead><tr><th class="st">회사</th><th>투자기간</th><th>의무보유기간</th><th>상장일</th><th>주관사</th><th class="n">비고</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`);
}
function lwNews(W) {
  const N = W.news || []; if (!N.length) return '';
  const all = String(mkS.lockNews) === '1', L = all ? N : N.slice(0, 8);
  return mkSec('관련 기사', W.web_at ? `<span class="mk-dim mk-hd">${lwD(W.web_at.slice(0, 10))} 기준</span>` : '', `<div class="lw-news">${L.map((n) => `<div class="r"><span class="d">${lwD(n.date)}</span><span class="k">${esc(n.kind)}</span><div class="b"><b>${lwA(n.url, n.title)}</b><small>${esc(n.source)}. ${esc(n.summary)}</small></div></div>`).join('')}</div>
    ${N.length > 8 ? `<button class="btn ghost lw-more" type="button" data-mk-seg="lockNews" data-v="${all ? 0 : 1}">${all ? '접기' : `${N.length - 8}건 더 보기`}</button>` : ''}`);
}
function mkLockHTML() {
  const W = mkS.ipoVal?.lock_watch || {};
  return `${lwChanges(W)}${lwGrp('의무보유 규정', `${lwBands(W)}${lwGuide(W)}${lwWays(W)}${lwPoints(W)}`)}${lwGrp('통계', `${lwActual()}${lwFloat(W)}${mkFiLockHTML()}`)}${lwGrp('사례 및 기사', `${lwCases(W)}${lwNews(W)}`)}` || MK_NONE;
}

// 화면 설명(ⓘ). 규정 해석은 05. 딜소싱\Pre-IPO 리서치 노트 2-2절이 원본
function mkLockInfo(fiRowInfo) {
  const W = mkS.ipoVal?.lock_watch, R = W?.rules || {};
  return [
    ['적용 기준', [W ? `코스닥시장 상장규정(${R.kosdaq} 개정), 시행세칙(${R.kosdaq_sub} 개정), 유가증권시장 상장규정(${R.kospi} 개정). ${lwD(W.checked)} 확인` : '',
      '거래소 가이드라인은 원문 비공개로 증권신고서 인용 내용 기준. 2026년 1월 시행, 권고 사항으로 회사, 주관사, 투자자 협의에 따라 결정'].filter(Boolean)],
    ['규정상 의무보유 대상', [
      { table: [
        ['대상', '코스닥', '유가증권'],
        ['최대주주 등', '6개월(기술성장기업, 신속이전기업 1년)', '6개월(최대주주가 사모집합투자기구인 경우 1년)'],
        ['예심 청구 전 1년 이내 최대주주 등으로부터 취득한 구주', '6개월(기술성장기업 1년)', '6개월'],
        ['예심 청구 전 1년 이내 취득한 제3자배정 신주', '6개월(기술성장기업 1년). 벤처금융, 전문투자자는 제외(세칙 제23조④)', '발행일부터 1년, 상장일부터 최소 6개월'],
        ['벤처금융, 전문투자자의 투자기간 2년 미만 보유분', '1개월. 벤처금융, 전문투자자 각각 자본금 10% 한도. 대형법인 면제(세칙 제23조⑤ 2호)', '해당 조항 없음'],
        ['상장주선인의 상장 전 취득분', '6개월(공모가 괴리율 30% 미만 시 3개월)', '해당 조항 없음'],
        ['거래소가 필요하다고 인정하는 주주 등', '2년 이내', '2년 이내'],
      ] },
      '최대주주 등의 임원에는 업무집행지시자 포함. 복수의결권주식 발행 회사는 최다의결권자 등 포함']],
    ['신주와 구주', ['코스닥 1개월은 벤처금융이 신주를 직접 취득해 예심 청구일까지 보유한 경우에 적용. 기발행 주식을 양수한 경우는 면제 대상이 아닌 것으로 해석(거래소 상장심사 실무서)', '최대주주 외 주주의 구주도 예심 청구 전 1년 이내 제3자배정으로 발행된 주식이면 6개월(기술특례 1년) 적용 가능', '구주 대상 거래소 가이드라인은 검토안 보도만 있고 시행 여부 미확인']],
    ['CB와 BW', '취득 시점은 코스닥은 사채 취득일, 유가증권은 사채 발행일 기준. 예심 청구 1년 전 이전에 취득한 CB는 이후 전환해도 신주 6개월 대상에서 제외. 최대주주로부터 취득한 CB, 투자기간 2년 미만 벤처금융 보유분은 별도 조항 적용 가능'],
    ['의무보유기간 분포', '코스닥시장 상장규정 제26조① 4호에 해당하는 벤처금융, 전문투자자 집계. 분할 해제 시 최종 해제일 기준. 주관사별은 당해 연도 3개사 이상 주관한 증권사'],
    ['상장일 유통가능물량 비율', '증권신고서의 상장 직후 유통가능물량을 상장예정주식수로 나눈 비율. 확약 차감 후는 증권발행실적보고서의 기관 의무보유확약 배정분을 제외한 값. 두 자료가 모두 확인된 회사 대상, 스팩과 리츠 제외'],
    ['신주 취득 사례', '취득일과 의무보유기간이 증권신고서에 함께 기재된 회사 대상. 투자기간은 취득일부터 예심 청구일까지. 상장주선인 직접 투자분 제외'],
    ['수요예측 의무보유확약', '공모 시 기관투자자가 제출하는 확약으로 기존 투자자의 의무보유와 별개 제도'],
    ...(fiRowInfo ? [fiRowInfo] : []),
    ['갱신 주기', '규정, 가이드라인, 사례, 기사는 매주 월요일, 통계는 평일 저녁. 규정과 가이드라인 변경은 원문 확인 후 반영'],
  ];
}
