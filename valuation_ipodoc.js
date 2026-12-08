/* 가치평가 › 상장 밸류 '상세'(2026-12-08). 증권신고서 '인수인의 의견' 공모가격 산정 부분처럼 읽히는 문서 보기. 당사 추정이고 실제 신고서가 아님.
   진입: window.ipoDocOpen(id, ov). id는 상장 밸류 항목 id(ipS.id), ov는 바꿔 보기 값(생략하면 ipS.ov[id]).
   숫자는 화면 카드와 같은 계산(valuation_ipo.js ipCalc)에서 읽음. 그 파일 전역 ipS, ipGroups, ipScSort, ipScName, ipCoName, ipDoc, ipCalc, ipInput을 씀.
   비교회사 선정 과정 표는 올린 파일의 screen(publish.py가 딜 폴더 peers_screen.json에서 붙임)이 있을 때만. 인쇄는 window.print, 머리글은 thead로 쪽마다 반복 */
const IPD_TRACK = { kosdaq_general: '코스닥시장 일반', kosdaq_tech: '코스닥시장 기술특례', kosdaq_tech_foreign: '코스닥시장 외국기업 기술특례', kospi: '유가증권시장' };
const IPD_NO = '①②③④⑤⑥⑦⑧⑨';
const ipdMil = (v) => (v == null || !Number.isFinite(+v) ? '-' : vaNum(v / 1e6));
const ipdX = (v, d = 2) => (v == null ? '-' : `${vaNum(v, d)}배`);
const ipdPct = (v, d = 1) => (v == null ? '-' : `${vaNum(v * 100, d)}%`);
const ipdSh = (v) => (v == null ? '-' : `${vaNum(v)}주`);
const ipdBand = (b) => `${vaNum(b.lo)}원～${vaNum(b.hi)}원`;

// 표: no '2-1', head [{t, w}], rows [[셀, …]] 셀은 문자열 또는 {v, c}. 열 5개 이상은 폰에서 줄마다 머리:값으로 쌓음
function ipdTbl(no, title, unit, head, rows, notes = []) {
  const st = head.length >= 5 ? ' st' : '';
  const col = `<colgroup>${head.map((h) => `<col${h.w ? ` style="width:${h.w}"` : ''}>`).join('')}</colgroup>`;
  const th = `<thead><tr>${head.map((h) => `<th>${h.t}</th>`).join('')}</tr></thead>`;
  const tb = rows.map((r) => {
    const cls = r.cls ? ` class="${r.cls}"` : '';
    return `<tr${cls}>${r.map((c, i) => { const o = c && typeof c === 'object' ? c : { v: c }; return `<td data-h="${esc(String(head[i].t).replace(/<[^>]+>/g, ''))}"${o.c ? ` class="${o.c}"` : ''}>${o.v ?? '-'}</td>`; }).join('')}</tr>`;
  }).join('');
  const ns = notes.filter(Boolean);
  return `<figure class="ipd-fig"><figcaption><b>[표 ${no}] ${title}</b>${unit ? `<span>(단위: ${unit})</span>` : ''}</figcaption>
    <table class="ipd-t${st}">${col}${th}<tbody>${tb}</tbody></table>${ns.length ? `<ul class="ipd-note">${ns.map((n, i) => `<li>주${ns.length > 1 ? i + 1 : ''}) ${n}</li>`).join('')}</ul>` : ''}</figure>`;
}
const ipdRow = (cells, cls) => Object.assign(cells, { cls });
const ipdP = (t) => `<p>${t}</p>`;
const ipdJ = (w, a, b) => { const ch = String(w).charCodeAt(String(w).length - 1), has = ch >= 0xAC00 && ch <= 0xD7A3 ? (ch - 0xAC00) % 28 > 0 : /[013678LMNR]$/i.test(w); return `${w}${has ? a : b}`; }; // 받침에 맞는 조사

// 비교회사 선정 사유 문구 나누기: '사업 설명. KIND 주요제품: … | KSIC C5822 (일치) | 2026 3분기 LTM'
function ipdReason(s) {
  const parts = String(s || '').split(' | ');
  const head = parts[0] || '';
  const ksic = (parts.find((x) => /^KSIC /.test(x)) || '').replace(/^KSIC\s*/, '').replace(/\s*\(.*$/, '');
  const per = (parts.find((x) => /LTM|온기/.test(x)) || '').trim();
  const i = head.search(/\s*KIND 주요제품/), biz = i < 0 ? head : head.slice(0, i);
  const prod = i < 0 ? '' : head.slice(i).replace(/^.*KIND 주요제품:\s*/, '');
  return { biz: biz.replace(/\.\s*$/, '').trim(), prod: prod.trim(), ksic, per, raw: s || '' };
}
// 제외 사유 묶음
function ipdWhy(reason) {
  const t = String(reason || '').split(';')[0].replace(/^\[[^\]]*\]/, '').trim();
  if (/^결산월/.test(t)) return '12월 결산 아님';
  if (/^감사의견/.test(t)) return '감사의견 적정 아님';
  if (/거래정지/.test(t)) return '최근 거래정지';
  if (/주요사항보고서/.test(t)) return '합병 등 주요사항';
  if (/관리종목/.test(t)) return '관리종목';
  const m = t.match(/([\d.]+)배,\s*([\d.]+)배 미만 또는 ([\d.]+)배 초과/);
  if (m) return +m[1] < +m[2] ? `${m[2]}배 미만` : `${m[3]}배 초과`;
  if (/정기보고서 재무 없음/.test(t)) return '기준일 재무 공시 없음';
  if (/값 없음/.test(t)) return '재무 값 없음';
  return t.replace(/\s*\(.*$/, '');
}
function ipdRule(stage, sc, method) {
  const o = sc.options || {};
  if (stage === '업종' && o.ksic?.length) return `한국표준산업분류 ${o.ksic.join(', ')}에 속한 유가증권시장, 코스닥시장 상장사`;
  if (stage === '재무') return '12월 결산, 감사의견 적정, 직전 사업연도와 최근 4개 분기 영업이익과 지배주주 순이익 흑자';
  if (stage === '일반') return `상장 후 ${o.seasoned ?? 6}개월 경과, 최근 ${o.event_months ?? 6}개월 관리종목 지정, 거래정지, 합병 등 주요사항 없음`;
  if (stage === '배수 컷') return o.cut ? `${method} ${vaNum(o.cut[0])}배 미만, ${vaNum(o.cut[1])}배 초과 제외` : '배수 제한 없음';
  return '';
}
const IPD_STG = { 업종: '업종', 재무: '재무', 일반: '일반', '배수 컷': '배수' };

// ---------- 절
function ipdS1(c) {
  const { r, co, inp } = c, m = r.metric, fc = m.kind === 'forecast', lab = m.label, meth = r.method;
  const yrs = fc ? m.rows.map((x) => `${x.year}년`).join(', ') : '';
  const sum = ipdTbl('1-1', '공모가 산정 요약', '', [{ t: '구분', w: '28%' }, { t: '내용' }], [
    ['평가방법', '상대가치법'], ['평가모형', meth], ['적용 재무수치', fc ? `추정치(${yrs})` : '실적'],
    ['적용산식', esc(r.formula || '')],
    [`${IPD_NO[0]} 적용 ${esc(lab)}`, `${ipdMil(r.metric_value)}백만원`],
    [`${IPD_NO[1]} 비교회사 ${meth}`, ipdX(r.applied_mult)],
    [`${IPD_NO[2]} 적용 주식수`, ipdSh(r.shares_applied)],
    ipdRow(['주당 평가가액', vaWon(r.per_share_value)], 'k'),
    [`${IPD_NO[3]} 할인율`, `${ipdPct(r.disc.lo, 2)}～${ipdPct(r.disc.hi, 2)}`],
    ipdRow(['희망 공모가액 밴드', ipdBand(r.band)], 'k'),
  ]);
  const why = {
    PER: '이익을 내는 기업의 가치를 시장에서 가장 널리 비교하는 지표이고 비교회사와 견주기 쉬워',
    'EV/EBITDA': '감가상각비 비중과 자본구조 차이에 따른 순이익 왜곡을 줄이기 위해',
    PSR: '동사와 비교회사의 이익 규모가 작거나 변동이 커 순이익 비교가 어려워',
    PBR: '자산 규모가 가치의 중심이 되는 업종 특성을 반영하기 위해',
  }[meth] || '';
  const t = [
    ipdP(`본 자료는 ${esc(co)}의 ${IPD_TRACK[r.track] || esc(r.track)} 상장을 가정하고, 증권신고서 '인수인의 의견(분석기관의 평가의견)' 중 공모가격 산정 방식을 따라 당사가 추정한 결과입니다. 본 자료에서 '당사'는 유니버스인베스트먼트, '동사'는 ${esc(ipdJ(co, '을', '를'))} 말합니다.`),
    ipdP(`절대가치 평가방법(현금흐름할인법, 본질가치법)은 장기 추정과 할인율 가정에 따라 결과가 크게 달라져 적용하지 아니하였으며, 상대가치법 중 ${meth} 방식을 적용하였습니다.${why ? ` ${meth} 방식은 ${why} 채택하였습니다.` : ''}`),
    fc ? ipdP(`동사는 상장 후 이익 창출이 본격화되는 단계로 보아 ${yrs} 추정 ${esc(lab)}의 현재가치에 비교회사 평균 ${meth} 배수를 적용하였습니다. 추정치 근거는 ${esc(inp.metric?.label || '-')}입니다.`)
      : ipdP(`동사의 실적 기준 ${esc(lab)}에 비교회사 평균 ${meth} 배수를 적용하였습니다.${inp.metric?.label && inp.metric.label !== lab ? ` 적용 이익 근거는 ${esc(inp.metric.label)}입니다.` : ''}`),
  ];
  return `<h2>1. 공모가격 산정 개요</h2>${t.join('')}${sum}`;
}

function ipdS2(c) {
  const { r, sc, used } = c, meth = r.method, rows = [];
  let body = '';
  if (sc?.funnel?.length) {
    const exBy = {};
    for (const e of sc.excluded || []) (exBy[e.stage] ||= []).push(e);
    const fn = sc.funnel.filter((f) => f.stage !== '사업 유사성');
    let prev = null;
    fn.forEach((f, i) => {
      const ex = exBy[f.stage] || [], cnt = {};
      for (const e of ex) { const k = ipdWhy(e.reason); cnt[k] = (cnt[k] || 0) + 1; }
      const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${esc(k)} ${vaNum(n)}곳`).join(', ');
      rows.push([`${i + 1}차 ${IPD_STG[f.stage] || esc(f.stage)}`, { v: esc(ipdRule(f.stage, sc, meth) || f.rule || ''), c: 'tx' }, `${vaNum(f.n)}곳`, prev == null ? '-' : `${vaNum(prev - f.n)}곳`, { v: top || '-', c: 'tx' }]);
      prev = f.n;
    });
    const pool = sc.pool || [], inPool = used.filter((p) => pool.includes(p.name)), outPool = used.filter((p) => !pool.includes(p.name));
    rows.push(ipdRow([`${fn.length + 1}차 사업 유사성`, { v: '주요 제품, 사업 구조, 매출 형태가 동사와 유사한 회사를 당사가 선정', c: 'tx' }, `${vaNum(used.length)}곳`, prev == null ? '-' : `${vaNum(Math.max(prev - inPool.length, 0))}곳`, { v: '사업 내용 상이', c: 'tx' }], 'k'));
    const notes = [sc.base_date && sc.base_date !== r.base_date ? `선정 과정은 ${esc(sc.base_date)} 기준` : '',
      outPool.length ? `${outPool.map((p) => esc(p.name)).join(', ')}은 자동 선정 밖에서 당사가 추가` : ''];
    body += ipdP(`비교회사는 업종, 재무, 일반, 배수, 사업 유사성 순으로 걸러 선정하였습니다. ${vaNum(sc.funnel[0].n)}곳에서 시작하여 최종 ${vaNum(used.length)}곳을 비교회사로 선정하였습니다.`);
    body += ipdTbl('2-1', '비교회사 선정 과정', '', [{ t: '단계', w: '15%' }, { t: '선정 기준', w: '33%' }, { t: '대상 회사' }, { t: '제외' }, { t: '주요 제외 사유', w: '26%' }], rows, notes);
  } else {
    body += ipdP(`비교회사는 사업 유사성을 검토하여 ${vaNum(used.length)}곳을 선정하였습니다. 단계별 선정 결과는 이 평가 자료에 남아 있지 않아 최종 선정 회사만 기재하였습니다.`);
  }
  const rs = used.map((p) => ipdReason(p.reason));
  const hasK = rs.some((x) => x.ksic || x.prod);
  const fin = hasK
    ? ipdTbl('2-2', '최종 비교회사', '', [{ t: '회사', w: '18%' }, { t: '사업 유사성', w: '42%' }, { t: '주요 제품', w: '26%' }, { t: '업종 코드' }],
      used.map((p, i) => [esc(p.name), { v: esc(rs[i].biz || '-'), c: 'tx' }, { v: esc(rs[i].prod || '-'), c: 'tx' }, esc(rs[i].ksic || '-')]))
    : ipdTbl('2-2', '최종 비교회사', '', [{ t: '회사', w: '24%' }, { t: '종목코드', w: '16%' }, { t: '비고' }],
      used.map((p) => [esc(p.name), esc(p.code || '-'), { v: esc(p.reason || '-'), c: 'tx' }]));
  return `<h2>2. 비교회사 선정 과정</h2>${body}${fin}`;
}

function ipdS3(c) {
  const { r, used, off } = c, meth = r.method, st = r.peer_stats || {}, isPer = meth === 'PER';
  const hasPx = used.some((p) => p.mcap != null && p.metric != null);
  const pmIn = r.mult_source === '입력 peer_mult';
  let tbl;
  if (hasPx) {
    const rows = used.map((p) => [esc(p.name), ipdMil(p.mcap), ipdMil(p.metric), esc(ipdReason(p.reason).per || '-'), ipdX(p.mult)]);
    rows.push(ipdRow(['산술평균', '', '', '', ipdX(st.mean)], 'sub'));
    rows.push(ipdRow([`적용 ${meth}`, '', '', '', `${ipdX(r.applied_mult)}${pmIn ? ' (원문 적용 값)' : ''}`], 'sub k'));
    tbl = ipdTbl('3-1', `비교회사 ${meth} 산출`, '백만원, 배', [{ t: '회사', w: '20%' }, { t: isPer ? '시가총액' : '기업가치' }, { t: isPer ? '지배주주 순이익' : esc(r.metric?.label || '지표') }, { t: '기준 기간' }, { t: meth }], rows,
      [isPer ? '시가총액 = 기준주가 × 기준일 상장주식총수. 기준주가는 평가기준일 종가, 최근 1주일 종가 평균, 최근 1개월 종가 평균 중 가장 낮은 값' : '', '각종 비율을 적용하여 표기함에 따라 합계 등에서 발생하는 단수차이는 무시하였습니다.']);
  } else {
    const rows = used.map((p) => [esc(p.name), esc(p.code || '-'), ipdX(p.mult)]);
    rows.push(ipdRow(['산술평균', '', ipdX(st.mean)], 'sub'));
    rows.push(ipdRow([`적용 ${meth}`, '', `${ipdX(r.applied_mult)}${pmIn ? ' (원문 적용 값)' : ''}`], 'sub k'));
    tbl = ipdTbl('3-1', `비교회사 ${meth} 산출`, '배', [{ t: '회사', w: '40%' }, { t: '종목코드' }, { t: meth }], rows, ['비교회사 시가총액과 이익 원자료가 없어 원문 표시 배수를 그대로 적용']);
  }
  const t = ipdP(`비교회사의 ${meth} 배수는 평가기준일(${esc(r.base_date || '-')}) 기준으로 산출하였으며, 최근 4개 분기 합산 ${isPer ? '지배주주 순이익' : '실적'}을 조정 없이 적용하였습니다. 개별 배수의 산술평균 ${ipdX(r.applied_mult)}를 적용 배수로 산정하였습니다.${off.length ? ` 바꿔 보기에서 ${off.map((p) => esc(p.name)).join(', ')}을 비교회사에서 제외하였습니다.` : ''}`);
  return `<h2>3. 비교회사 ${meth} 산출</h2>${t}${tbl}`;
}

function ipdS4(c) {
  const { r, inp, o } = c, m = r.metric, lab = esc(m.label), s = r.ref?.sources || {};
  if (m.kind !== 'forecast') {
    return `<h2>4. 평가 대상 회사의 이익</h2>${ipdP(`동사의 실적 기준 ${lab} ${ipdMil(r.metric_value)}백만원을 적용하였습니다.${m.is_estimate ? ' 본 실적은 공시 전 당사 추정치입니다.' : ''}`)}`
      + ipdTbl('4-1', `적용 ${lab}`, '백만원', [{ t: '구분', w: '40%' }, { t: '금액' }], [ipdRow([`적용 ${lab}`, ipdMil(r.metric_value)], 'k')]);
  }
  const hasTax = m.rows.some((x) => x.pretax != null);
  const head = [{ t: '연도', w: '12%' }, ...(hasTax ? [{ t: '법인세차감전이익' }, { t: '법인세' }] : []), { t: `추정 ${lab}` }, { t: '할인기간' }, { t: '현가 할인율' }, { t: '현재가치' }];
  const rows = m.rows.map((x) => [`${x.year}년`, ...(hasTax ? [ipdMil(x.pretax), ipdMil(x.tax)] : []), ipdMil(x.value), `${vaNum(x.n, 2)}년`, ipdPct(m.pv_rate, 1), ipdMil(x.pv)]);
  rows.push(ipdRow([`적용 ${lab}`, ...(hasTax ? ['', ''] : []), '', '', '', ipdMil(r.metric_value)], 'sub k'));
  const pvSrc = o.pv != null ? '바꿔 보기에서 넣은 값을' : r.defaults_used?.pv_rate != null ? `당사 집계 신규상장사 기본값(${esc(s.defaults_scope || '-')}, ${vaNum(s.defaults_n)}건)을` : '입력값을';
  const t = [
    ipdP(`동사가 흑자를 낼 것으로 예상되는 ${m.rows.map((x) => `${x.year}년`).join(', ')} 추정 ${lab}을 현재가치로 할인하여 적용 이익으로 산정하였습니다.${m.rows.length > 1 ? ' 연도별로 현재가치를 구한 뒤 단순평균하였습니다.' : ''}`),
    ipdP(`현가 할인율은 연 ${ipdPct(m.pv_rate, 1)}로 ${pvSrc} 적용하였으며, 할인기간은 ${esc(m.pv_from || '평가기준일')}부터 적용 연도 말까지로 산정하였습니다. 다만, 동 현가 할인율은 당사의 주관적인 판단요소가 반영되어 있으므로 이에 유의하시기 바랍니다.`),
  ];
  return `<h2>4. 평가 대상 회사의 이익</h2>${t.join('')}${ipdTbl('4-1', `추정 ${lab}의 현재가치`, '백만원', head, rows, [`추정 근거: ${esc(inp.metric?.label || '-')}`, m.is_estimate ? '추정 이익은 회사 계획 등을 바탕으로 당사가 추정한 값으로 검증되지 않았습니다.' : ''])}`;
}

function ipdS5(c) {
  const { r } = c, s = r.shares, N = r.shares_applied, b = r.bridge || {}, lab = esc(r.metric.label), meth = r.method;
  const note = { new: r.offer_dilution ? `공모 희석률 ${ipdPct(r.offer_dilution.rate, 0)} 가정` : '', underwriter: esc(r.underwriter_auto?.note || '') };
  const srows = IPOV.SHARE_KEYS.filter((k) => s[k]).map((k) => [IPOV.SHARE_LABEL[k], ipdSh(s[k]), { v: note[k] || '', c: 'tx' }]);
  srows.push(ipdRow(['적용 주식수', ipdSh(N), ''], 'sub k'));
  if (r.shares_post_basic && r.shares_post_basic !== N) srows.push(ipdRow(['상장 후 발행주식수(희석 제외)', ipdSh(r.shares_post_basic), ''], 'sub'));
  if (s.old_sale) srows.push(ipdRow(['구주매출', ipdSh(s.old_sale), '적용 주식수에 넣지 않음'], 'sub'));
  const t1 = ipdTbl('5-1', '적용 주식수 산출', '주', [{ t: '구분', w: '34%' }, { t: '주식수', w: '26%' }, { t: '비고' }], srows);
  let k = 0;
  const no = () => IPD_NO[k++];
  const a = no(), m = no(), base = no();
  const rows = [[`${a} 적용 ${lab}`, `${ipdMil(r.metric_value)}백만원`, '표 4-1'], [`${m} 적용 ${meth}`, ipdX(r.applied_mult, 4), '표 3-1'],
    [`${base} ${meth === 'PER' ? '평가 시가총액' : '기업가치'}`, `${ipdMil(b.base)}백만원`, `${a} × ${m}`]];
  const adj = [];
  if (b.net_debt) { const x = no(); adj.push(`− ${x}`); rows.push([`${x} (−) 순차입금`, `${ipdMil(b.net_debt)}백만원`, '']); }
  if (b.nci) { const x = no(); adj.push(`− ${x}`); rows.push([`${x} (−) 비지배지분`, `${ipdMil(b.nci)}백만원`, '']); }
  if (b.inflow) { const x = no(); adj.push(`+ ${x}`); rows.push([`${x} (+) 공모 유입 자금`, `${ipdMil(b.inflow)}백만원`, esc(r.inflow?.how || '')]); }
  let eq = base;
  if (adj.length) { eq = no(); rows.push(ipdRow([`${eq} 주주가치`, `${ipdMil(b.equity)}백만원`, [base, ...adj].join(' ')], 'sub')); }
  const sh = no(), ps = no();
  rows.push([`${sh} 적용 주식수`, ipdSh(N), '표 5-1']);
  rows.push(ipdRow([`${ps} 주당 평가가액`, vaWon(r.per_share_value), `${eq} ÷ ${sh}, 원 단위 반올림`], 'k'));
  const t2 = ipdTbl('5-2', '주당 평가가액 산출', '', [{ t: '구분', w: '36%' }, { t: '금액', w: '28%' }, { t: '산식' }], rows.map((x) => { const y = [x[0], x[1], { v: x[2], c: 'tx' }]; return x.cls ? ipdRow(y, x.cls) : y; }));
  const t = ipdP(`적용 ${lab}에 적용 ${meth} 배수를 곱한 ${adj.length ? '값에 순차입금 등을 조정한 주주가치를' : '평가 시가총액을'} 적용 주식수로 나누어 주당 평가가액 ${vaWon(r.per_share_value)}을 산정하였습니다. 적용 주식수는 기발행 주식에 공모 신주와 희석 주식을 더한 값입니다.`);
  return `<h2>5. 주당 평가가액 산출</h2>${t}${t1}${t2}`;
}

function ipdS6(c) {
  const { r, o } = c, s = r.ref?.sources || {}, iq = s.defaults_disc_iqr || {}, off = r.offering, du = r.defaults_used || {};
  const inBand = r.band.lo_source === '입력' || r.band.hi_source === '입력';
  let src;
  if (inBand) src = '희망 공모가액 밴드는 입력값이며, 할인율은 밴드에서 역산한 값입니다.';
  else if (o.dlo != null || o.dhi != null) src = '할인율은 바꿔 보기에서 넣은 값을 적용하였습니다.';
  else if (du.discount_lo != null || du.discount_hi != null) src = `할인율은 ${esc(s.defaults_scope || '-')} 같은 트랙 신규상장사 ${vaNum(s.defaults_n)}건의 평가액 대비 할인율 중앙값(하단가 기준 ${ipdPct(s.defaults_disc?.lo, 0)}, 상단가 기준 ${ipdPct(s.defaults_disc?.hi, 0)})을 적용하였습니다.`;
  else src = '할인율은 입력값을 적용하였습니다.';
  const iqr = !inBand && iq.lo?.[0] != null ? ` 같은 표본의 사분위 범위는 하단가 기준 ${ipdPct(iq.lo[0])}～${ipdPct(iq.lo[1])}, 상단가 기준 ${ipdPct(iq.hi[0])}～${ipdPct(iq.hi[1])}입니다.` : '';
  const unit = r.band.unit && !inBand ? `밴드는 ${vaNum(r.band.unit)}원 단위로 내림하였습니다.` : '';
  const row = (k, lab) => [lab, vaWon(r.per_share_value), ipdPct(r.disc[k], 2), vaWon(r.band[k]), `${ipdMil(r.mcap[k].post_basic)}`, off ? ipdMil(off[k].total) : '-'];
  const t = [
    ipdP(`주당 평가가액 ${vaWon(r.per_share_value)}에 ${ipdPct(r.disc.lo, 2)}～${ipdPct(r.disc.hi, 2)}의 할인율을 적용하여 희망 공모가액 밴드를 ${ipdBand(r.band)}으로 산정하였습니다. ${src}${iqr} ${unit}`),
  ];
  const notes = [`공모 시가총액 = 희망 공모가액 × 상장 후 발행주식수(${vaNum(r.shares_post_basic)}주, 희석 제외)`, off ? '공모금액 = 희망 공모가액 × (공모 신주 + 구주매출)' : '',
    r.disc_input && !inBand ? `할인율 입력값은 하단가 ${ipdPct(r.disc_input.lo, 2)}, 상단가 ${ipdPct(r.disc_input.hi, 2)}이며, 표의 할인율은 밴드를 내림한 뒤의 실제 값입니다.` : ''];
  return `<h2>6. 할인율 적용과 희망 공모가 밴드</h2>${t.join('')}${ipdTbl('6-1', '희망 공모가액 산정', '원, 백만원', [{ t: '구분', w: '12%' }, { t: '주당 평가가액' }, { t: '할인율' }, { t: '희망 공모가액' }, { t: '공모 시가총액' }, { t: '공모금액' }], [row('lo', '하단'), row('hi', '상단')], notes)}`;
}

function ipdS7(c, scs) {
  const { r, inp, it } = c, hc = r.ref?.haircut, parts = [];
  let n = 0;
  if (hc?.band) {
    n++;
    const post = r.shares_post_basic;
    parts.push(`<h3>(${n}) 보수 시나리오</h3>`
      + ipdP(`추정 이익의 달성 가능성을 감안하여 적용 이익에 ${ipdPct(1 - hc.haircut, 0)}를 덜어 낸 보수 시나리오(haircut ${ipdPct(hc.haircut, 0)})를 함께 제시합니다.`)
      + ipdTbl('7-1', '보수 시나리오 비교', '백만원, 원', [{ t: '구분', w: '22%' }, { t: '적용 이익' }, { t: '주당 평가가액' }, { t: '희망 공모가액' }, { t: '공모 시가총액' }], [
        [c.scn ? `${esc(c.scn)} 시나리오` : '기준', ipdMil(r.metric_value), vaWon(r.per_share_value), ipdBand(r.band), `${ipdMil(r.mcap.lo.post_basic)}～${ipdMil(r.mcap.hi.post_basic)}`],
        ipdRow([`보수(haircut ${ipdPct(hc.haircut, 0)})`, ipdMil(hc.metric), vaWon(hc.per_share_value), ipdBand(hc.band), `${ipdMil(hc.band.lo * post)}～${ipdMil(hc.band.hi * post)}`], 'k'),
      ], [hc.note ? `haircut 근거: ${esc(hc.note)}` : '']));
  }
  if (scs.length > 1) {
    n++;
    parts.push(`<h3>(${n}) 시나리오별 결과</h3>` + ipdTbl(`7-${hc?.band ? 2 : 1}`, '시나리오별 결과', '백만원, 원', [{ t: '시나리오', w: '16%' }, { t: '적용 이익' }, { t: '주당 평가가액' }, { t: '희망 공모가액' }, { t: '공모 시가총액' }],
      scs.map((x) => { const y = x.r; const cells = [esc(x.name), ipdMil(y.metric_value), vaWon(y.per_share_value), ipdBand(y.band), `${ipdMil(y.mcap.lo.post_basic)}～${ipdMil(y.mcap.hi.post_basic)}`]; return x.id === it.id ? ipdRow(cells, 'k') : cells; }),
      [scs.some((x) => x.js) ? '바꿔 보기 값을 넣은 시나리오는 그 값으로 다시 계산한 결과' : '']));
  }
  if (r.warnings?.length) {
    n++;
    const ws = [...r.warnings].sort((a, b) => (a.level === '경고' ? 0 : 1) - (b.level === '경고' ? 0 : 1));
    parts.push(`<h3>(${n}) 확인할 사항</h3><ul class="ipd-list">${ws.map((w) => `<li>${esc(w.msg)}</li>`).join('')}</ul>`);
  }
  const sents = String(inp.src?.note || '').split(/\.\s+/).map((x) => x.trim().replace(/\.$/, '')).filter((x) => x && !/공모가 아님/.test(x));
  const unk = sents.filter((x) => /확인 불가|미확인|모름/.test(x)), asm = sents.filter((x) => !unk.includes(x));
  const DU = { method: '평가방법', pv_rate: '현가 할인율', discount_lo: '하단가 할인율', discount_hi: '상단가 할인율' };
  const du = Object.keys(r.defaults_used || {});
  if (du.length) asm.push(`${du.map((k) => DU[k] || k).join(', ')}은 당사 집계 기본값으로 채움`);
  if (!c.sc?.funnel?.length) unk.push('비교회사 단계별 선정 결과');
  n++;
  parts.push(`<h3>(${n}) 확인 불가 항목과 가정</h3>${unk.length ? `<p class="ipd-lab">확인 불가</p><ul class="ipd-list">${unk.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ipdP('확인 불가로 남은 항목은 이 평가 자료에 적혀 있지 않습니다.')}${asm.length ? `<p class="ipd-lab">가정</p><ul class="ipd-list">${asm.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}`);
  return `<h2>7. 보수 시나리오와 확인 불가 항목</h2>${parts.join('')}`;
}

// ---------- 그리기
const ipd = { id: null, ov: null, wrap: null };
async function ipdDraw() {
  const w = ipd.wrap; if (!w?.isConnected) return;
  const body = w.querySelector('.ipd-body');
  const items = ipS.idx?.items || [];
  const it = items.find((x) => x.id === ipd.id);
  if (!it) { body.innerHTML = '<div class="empty">항목을 찾지 못했습니다.</div>'; return; }
  const g = ipGroups().find((x) => x.items.includes(it));
  const xs = ipScSort(g.items);
  w.querySelector('.ipd-sc').innerHTML = xs.length > 1 ? xs.map((x) => `<button type="button" data-ipd-id="${esc(x.id)}" class="${x.id === it.id ? 'on' : ''}">${esc(ipScName(x))}</button>`).join('') : '';
  let doc, scs = [];
  try {
    doc = await ipDoc(it);
    scs = await Promise.all(xs.map(async (x) => { const d = await ipDoc(x), oo = x.id === ipd.ov0 && ipd.ov ? ipd.ov : ipS.ov[x.id]; const q = ipCalc(d, oo || {}); return { id: x.id, name: ipScName(x), r: q.r, js: q.js }; }));
  } catch (e) { body.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  if (!w.isConnected || ipd.id !== it.id) return;
  const o = (ipd.ov && ipd.id === ipd.ov0) ? ipd.ov : ipS.ov[it.id] || {};
  const { r, js } = ipCalc(doc, o);
  const inp = { ...ipInput(doc), src: doc.case?.src || doc.result?.input?.src }, co = g.sample ? g.name : ipCoName(it), sc = doc.screen || null;
  const used = (r.peers || []).filter((p) => p.use), off = (r.peers || []).filter((p) => !p.use);
  const scn = ipScName(it), c = { r, inp, it, co, sc, used, off, o, scn: g.items.length > 1 ? scn : '' };
  const gen = String(doc.result?.generated || '').slice(0, 10);
  const meta = [['시나리오', g.items.length > 1 ? scn : '-'], ['평가기준일', r.base_date || '-'], ['상장 트랙', IPD_TRACK[r.track] || r.track], ['작성일', gen || '-']];
  const html = `<table class="ipd-pg"><thead><tr><td><div class="ipd-run"><span>${esc(co)} 공모가격 산정</span><b>당사 추정, 실제 증권신고서 아님</b></div></td></tr></thead><tbody><tr><td>
    <article class="ipd-doc">
      <div class="ipd-warn" role="note"><b>당사 추정 자료이며 실제 증권신고서가 아닙니다</b><span>유니버스인베스트먼트가 증권신고서 '인수인의 의견' 서식을 빌려 추정한 상장 밸류입니다. 주관회사의 의견이나 공모가 제시가 아니며 투자 권유 자료로 쓰지 않습니다.</span></div>
      <p class="ipd-kick">IV. 인수인의 의견(분석기관의 평가의견) 형식 준용</p>
      <h1>${esc(co)} 공모가격 산정</h1>
      <dl class="ipd-meta">${meta.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      ${js ? '<p class="ipd-js">바꿔 보기에서 넣은 값으로 다시 계산한 결과입니다.</p>' : ''}
      ${ipdS1(c)}${ipdS2(c)}${ipdS3(c)}${ipdS4(c)}${ipdS5(c)}${ipdS6(c)}${ipdS7(c, scs)}
      <p class="ipd-end">본 자료는 당사가 공개 자료와 회사 제시 자료로 추정한 결과이며, 실제 증권신고서, 투자설명서, 주관회사의 평가의견이 아닙니다. 상장 일정, 공모 구조, 시장 상황에 따라 결과는 크게 달라질 수 있습니다.</p>
    </article></td></tr></tbody></table>`;
  body.innerHTML = html;
  body.scrollTop = 0;
}
function ipoDocOpen(a, b, c) {
  if (typeof ipS !== 'object' || typeof ipCalc !== 'function') { toast('상장 밸류를 먼저 불러와 주세요.'); return; }
  let id = a, ov = b;
  if (typeof b === 'string') { const it = (ipS.idx?.items || []).find((x) => ipGrpKey(x) === a && ipScName(x) === b); id = it?.id || `${a}/${b}`; ov = c; }
  ipd.id = id; ipd.ov = ov || null; ipd.ov0 = id;
  ipd.wrap?.remove();
  const wrap = document.createElement('div');
  wrap.className = 'ipd-wrap';
  wrap.innerHTML = `<div class="ipd" role="dialog" aria-modal="true" aria-label="상장 밸류 상세">
    <div class="ipd-bar"><h3>상세</h3><div class="mk-seg ipd-sc"></div>
      <button type="button" class="btn sm" data-ipd="print">인쇄</button>
      <button type="button" class="iconbtn" data-ipd="x" aria-label="닫기"><svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
    <div class="ipd-body" tabindex="-1"><div class="empty">불러오는 중…</div></div></div>`;
  document.body.appendChild(wrap);
  ipd.wrap = wrap;
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const close = (viaBack) => { if (!wrap.isConnected) return; wrap.remove(); if (ipd.wrap === wrap) ipd.wrap = null; document.removeEventListener('keydown', onKey); if (viaBack !== true) off(); };
  const off = typeof pushLayer === 'function' ? pushLayer(() => close(true), () => close(true)) : () => {};
  document.addEventListener('keydown', onKey);
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap || e.target.closest('[data-ipd="x"]')) { close(); return; }
    if (e.target.closest('[data-ipd="print"]')) { window.print(); return; }
    const s = e.target.closest('[data-ipd-id]'); if (s && s.dataset.ipdId !== ipd.id) { ipd.id = s.dataset.ipdId; ipdDraw(); }
  });
  wrap.querySelector('.ipd-body').focus({ preventScroll: true });
  ipdDraw();
}
window.ipoDocOpen = ipoDocOpen;
