/* UNIVERSE WORKS — 팩트시트 엑셀 받기 (2026-12-15 사용자 "팩트시트에 엑셀로 다운받기 기능 만들어줘")
   딜레이더 fs_xlsx.py가 팀 파일함 05. 딜소싱/06. 팩트시트에 만드는 엑셀과 같은 양식: 요약 시트 + 회사별 시트, 같은 열과 칸, 같은 서식.
   fs_xlsx.py를 고치면 여기도 같이 고친다(칸 이름과 순서, 서식, fxClean·fxNosrc 규칙, 행 높이 계산).
   제품 사진(images, 2026-12-15 사용자 "팩트시트 라인업에 제품 사진 최대한 넣어두면 좋을 듯"): 2-1절 표 뒤 3장씩, 그림은 drawing xml을 직접 써서 넣는다.
   SheetJS 무료판은 글꼴, 칸 색, 테두리를 못 쓰므로 시트 xml을 직접 쓰고 zip만 XLSX.CFB(vendor/xlsx.full.min.js)로 묶는다.
   진입: fsxList(btn) 팩트시트 탭 목록(facts.js fsListItems 순서), fsxOne(x, btn) 한 회사(facts.js 단독 화면), fsxRef(ref, btn) 다른 화면에 끼운 칸(fsq.js).
   x = facts.js fsAll 줄(요청 팩트시트는 fsFromReq로 옮긴 것, 엑스포 목록은 factsheets.json 그대로). 우주·방산 후보(data/space_cands.json)에 있는 회사만 0절과 갈래 등 칸을 채운다. */

const FX_YEARS = ['2023', '2024', '2025'];
const FX_NA = '확인 불가';
const FX_BLANK = Symbol('blank'); // 표에서 일부러 비워 두는 칸(제목 없는 열, 손익 표 비고). fs_xlsx.py BLANK와 같음
const FX_NUM = '#,##0.0';

/* ---------- fs_xlsx.py 값 규칙 ---------- */
// 칸 값: 빈 값이면 '확인 불가', '확인 필요'로 시작하면 '확인 불가'로, 반각 물결표는 전각
function fxClean(v) {
  if (Array.isArray(v)) v = v.map((x) => String(x ?? '').trim()).filter(Boolean).join('\n'); // 서술 칸 문장 배열(12/18 fs_req.py LIST_K): 한 줄에 한 문장
  let s = String(v ?? '').replace(/[ \t]+/g, ' ').trim();
  if (!s || s === '-' || s === 'null' || s === 'None') return !s || s === 'null' || s === 'None' ? FX_NA : s;
  if (s.startsWith('확인 필요')) s = FX_NA + s.slice(5);
  return s.replace(/~/g, '～');
}
// 요약 칸: [출처] 괄호를 떼고 n자까지
function fxNosrc(v, n) {
  const s = fxClean(v).replace(/\s*\[[^\]]*\]/g, '').replace(/^[ ,/]+|[ ,/]+$/g, '') || FX_NA;
  const a = [...s];
  return !n || a.length <= n ? s : `${a.slice(0, n - 1).join('')}…`;
}
const fxIsNum = (v) => typeof v === 'number' && Number.isFinite(v);
// 파이썬 format과 같게: 정확히 .5면 짝수 쪽으로(76.5 → 76), 음수는 0이 되어도 '-0.0'
function fxFix(v, d) {
  let s = d === 0 && Math.abs(v % 1) === 0.5 ? String(2 * Math.round(v / 2)) : v.toFixed(d);
  if ((v < 0 || Object.is(v, -0)) && !s.startsWith('-')) s = `-${s}`;
  return s;
}
const fxObj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const fxArr = (v) => (Array.isArray(v) ? v : []);
function fxFinRow(v, name) {
  const rows = fxArr(v.fin);
  return rows.find((f) => f && f.co === name) || rows[0] || null;
}
function fxPeople(v) {
  const m = /(\d[\d,]*)\s*명/.exec(String(fxObj(v.overview)['기업 형태'] || ''));
  return m ? parseInt(m[1].replace(/,/g, ''), 10) || null : null;
}
const fxShortBr = (br) => String(br ?? '').replace(/^(\d)\. (부품: )?/, '$1. ');
// 행 높이 계산용 줄 수(한글 등 넓은 글자는 2칸)
function fxLines(text, w) {
  let n = 0;
  String(text ?? 'None').split('\n').forEach((part) => {
    let c = 0; for (const ch of part) c += ch.codePointAt(0) > 0x2E80 ? 2 : 1;
    n += Math.max(1, Math.ceil(c / Math.max(w, 1)));
  });
  return n;
}

/* ---------- 시트 모형: 칸, 병합, 행 높이, 링크 ---------- */
// 서식 번호(fxStyles cellXfs 순서)
const FXS = { base: 1, num: 2, int: 3, head: 4, link: 5, title: 6, note: 7, sec: 8, secFill: 9, lab: 10, box: 11, th: 12, back: 13 };
const fxCol = (c) => { let s = ''; for (let n = c; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };
class FxSheet {
  constructor(name) { this.name = name; this.cells = new Map(); this.merges = []; this.hts = new Map(); this.links = []; this.cols = []; this.r = 1; this.grid = true; this.freeze = ''; this.filter = ''; this.pics = []; }
  set(r, c, v, st) { this.cells.set(`${r},${c}`, { r, c, v, st }); }
  merge(r1, c1, r2, c2) { this.merges.push(`${fxCol(c1)}${r1}:${fxCol(c2)}${r2}`); }
}

/* ---------- 요약 ---------- */
const FX_SUM = [['No', 6], ['갈래', 20], ['회사', 20], ['상장 여부', 20], ['주력 제품', 20], ['주요 고객', 20],
  ...FX_YEARS.map((y) => [`매출 ${y}(억원)`, 20]), ...FX_YEARS.map((y) => [`영업이익 ${y}(억원)`, 20]),
  ['인원(명)', 20], ['대표', 20], ['최대주주(지분)', 20], ['설립', 20], ['지역', 20], ['투자 이력', 20],
  ['나라스페이스 관계', 20], ['딜 앵글', 20], ['한 줄 판단', 20], ['방산업체 지정', 20], ['검증 등급', 20], ['출처', 20]];

function fxSumRow(no, x, v) {
  const ov = fxObj(v.overview), inv = fxObj(v.invest), sh = fxObj(v.shareholders), df = fxObj(v.defense);
  const f = fxFinRow(v, x.name) || {}, ys = fxObj(f.years);
  const rev = FX_YEARS.map((y) => fxArr(ys[y])[0]), op = FX_YEARS.map((y) => fxArr(ys[y])[1]);
  const top = fxArr(sh.rows).length ? fxObj(sh.rows[0]) : null;
  const holder = top ? `${fxNosrc(top.name)} (${fxNosrc(top.pct)})` : FX_NA;
  const buyers = df['주요 납품처'] || '';
  const cust = buyers && !String(buyers).startsWith('확인') ? fxNosrc(buyers, 220) : fxNosrc(x.cust);
  const addr = fxNosrc(ov['본사 소재지']);
  const region = addr !== FX_NA ? addr.split(/\s+/).slice(0, 2).join(' ') : fxNosrc(x.region);
  const dart = fxObj(sh.dart);
  const src = [f.src, Object.keys(dart).length ? `주주 DART 감사보고서 ${dart.fy ?? ''} 주석` : '', v.made != null ? `웍스 팩트시트 ${v.made}` : '웍스 팩트시트 ']
    .filter(Boolean).join('; ');
  const vf = fxObj(v.verification);
  return [no, fxShortBr(x.br), x.name, ov['상장 여부'] ? fxNosrc(ov['상장 여부']) : x.listed ?? null,
    Object.keys(fxObj(v.business)).length ? fxNosrc(v.business['주요 제품'], 300) : x.product ?? null, cust,
    ...rev.map((n) => (fxIsNum(n) ? n : FX_NA)), ...op.map((n) => (fxIsNum(n) ? n : FX_NA)),
    fxPeople(v) || FX_NA, fxNosrc(ov['대표자'], 80), holder, fxNosrc(ov['설립'], 60), region,
    fxNosrc(inv.summary, 300), fxClean(x.nara), fxClean(x.angle), fxClean(x.why),
    fxNosrc(df['방산업체 지정'], 200), [...fxClean(vf.grade)].slice(0, 200).join(''), src];
}

function fxSummary(rows) {
  const s = new FxSheet('요약');
  FX_SUM.forEach(([h, w], i) => { s.set(1, i + 1, h, FXS.head); s.cols.push(w); });
  rows.forEach(([vals, sheet], k) => {
    const r = k + 2;
    let lines = 1;
    vals.forEach((val, i) => {
      const num = fxIsNum(val) && i > 0;
      s.set(r, i + 1, val, num ? (FX_SUM[i][0].startsWith('인원') ? FXS.int : FXS.num) : FXS.base);
      lines = Math.max(lines, fxLines(val, FX_SUM[i][1] - 2));
    });
    s.cells.get(`${r},3`).st = FXS.link;
    s.links.push([`C${r}`, `'${sheet}'!A1`]);
    s.hts.set(r, Math.min(150, 14 * lines + 4));
  });
  s.hts.set(1, 30);
  s.freeze = 'D2';
  s.filter = `A1:${fxCol(FX_SUM.length)}${rows.length + 1}`;
  return s;
}

/* ---------- 회사별 시트 ---------- */
const FX_WID = { A: 23, B: 17, C: 17, D: 17, E: 20, F: 38 };
const FX_BODY = FX_WID.B + FX_WID.C + FX_WID.D + FX_WID.E + FX_WID.F - 6;
class FxCo extends FxSheet {
  constructor(name) { super(name); this.cols = Object.values(FX_WID); this.grid = false; }
  title(text, note) {
    this.set(1, 1, text, FXS.title); this.merge(1, 1, 1, 6); this.hts.set(1, 26);
    this.set(2, 1, note, FXS.note); this.merge(2, 1, 2, 6); this.hts.set(2, Math.min(120, 12 * fxLines(note, 120) + 4));
    this.r = 4;
  }
  sec(text) {
    this.set(this.r, 1, text, FXS.sec);
    for (let c = 2; c <= 6; c++) this.set(this.r, c, null, FXS.secFill);
    this.merge(this.r, 1, this.r, 6);
    this.r += 1;
  }
  kv(label, value) {
    const r = this.r, val = fxClean(value);
    this.set(r, 1, label, FXS.lab); this.set(r, 2, val, FXS.base);
    for (let c = 3; c <= 6; c++) this.set(r, c, null, FXS.box);
    this.merge(r, 2, r, 6);
    this.hts.set(r, Math.max(18, 13.5 * fxLines(val, FX_BODY) + 4));
    this.r += 1;
  }
  table(heads, rows, numCols = []) {
    heads.forEach((h, i) => this.set(this.r, i + 1, h, FXS.th));
    this.r += 1;
    rows.forEach((row) => {
      let lines = 1;
      row.forEach((val, i) => {
        const v = val === FX_BLANK ? '' : fxIsNum(val) ? val : fxClean(val);
        this.set(this.r, i + 1, val === FX_BLANK ? null : v, fxIsNum(v) && numCols.includes(i + 1) ? FXS.num : FXS.base);
        lines = Math.max(lines, fxLines(v, FX_WID[fxCol(i + 1)] - 2));
      });
      this.hts.set(this.r, Math.max(18, 13.5 * lines + 4));
      this.r += 1;
    });
  }
  // 제품 사진 3장씩: 사진 줄(높이 147) + 캡션 줄. 그림은 fxBook이 받아 넣는다(pics: 파일, 0 기준 열과 줄)
  photos(imgs) {
    for (let i = 0; i < imgs.length; i += 3) {
      const pr = this.r, cr = this.r + 1;
      let lines = 1;
      this.hts.set(pr, 147);
      imgs.slice(i, i + 3).forEach((im, j) => {
        const c = FX_PIC[j], cap = fxClean(im.caption);
        this.pics.push({ file: im.file, col: c - 1, row: pr - 1 });
        this.set(cr, c, cap, FXS.note); this.merge(cr, c, cr, c + 1);
        lines = Math.max(lines, fxLines(cap, FX_WID[fxCol(c)] + FX_WID[fxCol(c + 1)] - 2));
      });
      this.hts.set(cr, Math.max(18, 13.5 * lines + 4));
      this.r += 2;
    }
  }
  gap() { this.r += 1; }
}
const FX_PIC = [1, 3, 5];   // 사진 칸 자리 A:B, C:D, E:F
const FX_PIC_BOX = 180, FX_PIC_PAD = 4, FX_EMU = 9525;

/* 수주잔고 표 줄과 메모. facts.js fsBacklog, fs_xlsx.py backlog_rows와 같은 규칙(바꾸면 거기도) */
function fxBacklog(v) {
  const b = fxObj(v.backlog), list = fxArr(b.rows).filter((r) => r && fxIsNum(r.amount));
  const amt = (r) => { const t = `${r.amount.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}억`; return r.cond === '약' ? `약 ${t}` : `${t} ${r.cond || ''}`.trim(); };
  return { rows: list.map((r) => [r.asof, amt(r), fxIsNum(r.mul) ? `${r.mul.toFixed(1)}배 (${r.mulY || ''})` : '–', r.scope || '–', r.src, FX_BLANK]),
    note: !list.length && /^해당 없음/.test(b.note || '') ? '' : b.note || '' };
}
function fxCompany(sheet, x, v, pics = new Map()) {
  const s = new FxCo(sheet);
  const [ov, bz, sh, inv, ct, km, vf, df] = ['overview', 'business', 'shareholders', 'invest', 'contact', 'keyman', 'verification', 'defense'].map((k) => fxObj(v[k]));
  const space = !!x._space, fins = fxArr(v.fin).filter((f) => f && typeof f === 'object');
  const dart = fxObj(sh.dart), hasDart = Object.keys(dart).length > 0;
  const by = v._kb ? 'K-Beauty Expo 2026 참가기업 조사' : `${v.made ?? ''} 조사, 딜레이더 fs_req.py, 화면 ${v.src ?? ''}`;
  const note = `출처: 웍스 팩트시트(${by}) / 손익 ${fins.map((f) => f.src ?? '').join(', ') || FX_NA}`
    + (hasDart ? ` / 주주 DART 감사보고서 ${dart.fy ?? ''} 주석` : '')
    + (space ? ' / 우주·방산 후보 목록(리서치 노트 2026-11-25)' : '') + '. 숫자는 억원. 값 끝 [ ]는 출처.';
  s.title(`PE 딜소싱 Fact Sheet  |  ${fxClean(v.title || x.name)}`, note);
  s.set(1, 7, '요약으로', FXS.back);
  s.links.push(['G1', "'요약'!A1"]);

  if (space) {
    s.sec('0. 우주·방산 후보 정보 (리서치 노트)');
    s.kv('갈래', x.br); s.kv('나라스페이스 관계', x.nara); s.kv('딜 앵글', x.angle); s.kv('한 줄 판단', x.why);
    s.gap();
  }
  s.sec('1. 기업 개요');
  ['기업명', '산업군 / 섹터', '대표자', '설립', '본사 소재지', '사업자등록번호', '상장 여부', '기업 형태', '홈페이지'].forEach((k) => s.kv(k, ov[k]));
  s.gap();

  s.sec('2. 사업 개요 · 경쟁력');
  ['사업 정의', '주요 제품', '핵심 경쟁력 / 차별점', '시장 전망'].forEach((k) => s.kv(k, bz[k]));
  const prods = fxArr(v.products).filter((p) => p && typeof p === 'object');
  const imgs = fxImgList(v).filter((im) => pics.has(im.file));   // 못 받은 그림은 캡션까지 뺌(fs_xlsx.py pic_data와 같게)
  if (prods.length || imgs.length) {
    s.gap();
    s.sec('2-1. 대표 제품 라인업');
    if (prods.length) s.table(['제품명', '구분', '규격', '가격', '특징 / 비고', ''], prods.map((p) => [p.name, p.category, p.size || '-', p.price || '-', p.note, FX_BLANK]));
    s.photos(imgs);
  }
  s.gap();

  s.sec('3. 재무 현황 (단위: 억원)');
  if (fins.length) {
    fins.forEach((f) => {
      const yrs = fxObj(f.years), ys = Object.keys(yrs).sort().slice(-4), pad = (n) => Array(4 - ys.length).fill(n);
      if (fins.length > 1) s.kv('회사', f.co);
      const head = ['구분', ...ys, ...pad(''), '비고'];
      const cell = (y, i) => [...fxArr(yrs[y]), null, null, null][i];
      const rows = ['매출액', '영업이익', '당기순이익'].map((lab, i) => [lab, ...ys.map((y) => (fxIsNum(cell(y, i)) ? cell(y, i) : '–')), ...pad(FX_BLANK),
        i === 0 ? `${f.basis || ''} ${f.src || ''}`.trim() : FX_BLANK]);
      rows.push(['영업이익률 (OPM)', ...ys.map((y) => { const rv = cell(y, 0), op = cell(y, 1); return fxIsNum(op) && op < 0 ? '적자' : fxIsNum(rv) && fxIsNum(op) && rv ? `${fxFix(op / rv * 100, 1)}%` : '–'; }), ...pad(FX_BLANK), FX_BLANK]);
      s.table(head, rows, [2, 3, 4, 5]);
    });
  } else s.kv('손익', '확인 불가 (DART 감사보고서, 사람인 기업정보(NICE), 기사에서 못 찾음)');
  const bl = fxBacklog(v);
  if (bl.rows.length) s.table(['수주잔고 기준', '금액', '직전 연매출 대비', '범위', '출처', ''], bl.rows);
  if (bl.note) s.kv(bl.rows.length ? '수주잔고 메모' : '수주잔고', bl.note);
  s.kv('성장 요약', v.growth);
  s.kv('재무 비고', v.fin_note);
  s.gap();

  s.sec('4. 주주 현황 · 지분구조');
  s.kv('발행주식 총수 (주)', [fxClean(sh.total_shares), String(sh.total_shares_note || '')].filter(Boolean).join(' '));
  const hold = fxArr(sh.rows).filter((h) => h && typeof h === 'object');
  if (hold.length) s.table(['주주명', '관계 · 구분', '주식수 (주)', '지분율', '취득 / 발행시기', '비고'], hold.map((h) => [h.name, h.relation, h.shares, h.pct, h.acquired, h.note]));
  else s.kv('주주', FX_NA);
  s.kv('RCPS / CB / BW', sh.mezz); s.kv('기관투자 (FI) 이력', sh.fi_history); s.kv('지분 관련 특이사항', sh.special);
  s.gap();

  s.sec('5. 투자 현황 · 딜 상황');
  s.kv('투자 단계', inv.stage);
  s.kv('누적 외부 투자', (fxIsNum(inv.total) ? `${fxFix(inv.total, 0).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}억` : FX_NA) + (inv.total_note ? ` (${inv.total_note})` : ''));
  s.kv('투자 이력 요약', inv.summary);
  const rounds = fxArr(inv.rounds).filter((r) => r && typeof r === 'object');
  if (rounds.length) s.table(['시기', '라운드', '금액', '투자자', '출처', ''], rounds.map((r) => [r.date, r.round, r.amount, r.investors, r.source, FX_BLANK]));
  [['current_fi', '현재 FI'], ['mezz', '메자닌 이력'], ['deal', '지금 딜 상황'], ['valuation', '최근 기업가치'], ['plan', '회사 계획'], ['checked', '확인한 출처']]
    .forEach(([k, lab]) => s.kv(lab, inv[k]));
  s.gap();

  if (Object.keys(df).length) {
    s.sec('6. 방산 항목 (공개 자료로 확인한 사실)');
    ['방산업체 지정', '주요 납품처', '수출 허가', '국방 R&D 과제', '국방 보안 요건'].forEach((k) => s.kv(k, df[k]));
    s.gap();
  }
  s.sec('7. 핵심 투자 포인트');
  (fxArr(v.points).length ? v.points : [FX_NA]).forEach((p, i) => s.kv(`Point ${i + 1}`, p));
  s.gap();
  s.sec('8. 리스크 · 실사 체크리스트');
  (fxArr(v.risks).length ? v.risks : [FX_NA]).forEach((p, i) => s.kv(`Risk ${i + 1}`, p));
  s.gap();
  s.sec('9. 검증 등급 · 출처');
  s.kv('검증 등급', vf.grade); s.kv('데이터 출처', vf.sources);
  s.gap();
  s.sec('10. 컨택 정보 · 접촉 경로');
  ['대표 연락처', '대표 이메일', '본사 주소', '홈페이지 · 문의채널', 'IR · 재무 담당', '권장 접촉 경로'].forEach((k) => s.kv(k, ct[k]));
  s.gap();
  s.sec('11. 키맨 직접 콘택 전략');
  ['1순위 키맨 (대표)', '재무 키맨 (CFO급)', '기존 투자자 (레버리지)', '직접 채널', '웜 인트로 경로', '권장 콘택 순서', '피칭 포인트', '타이밍 · 트리거', '주의사항'].forEach((k) => s.kv(k, km[k]));
  return s;
}

/* ---------- xlsx 파일 쓰기 ---------- */
const fxEsc = (s) => String(s).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F￾￿]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const FX_FONT = (sz, ex = '') => `<font>${ex}<sz val="${sz}"/><name val="맑은 고딕"/><family val="3"/><charset val="129"/></font>`;
const FX_FILL = (rgb) => `<fill><patternFill patternType="solid"><fgColor rgb="FF${rgb}"/><bgColor indexed="64"/></patternFill></fill>`;
function fxStyles() {
  const fonts = ['<font><sz val="11"/><name val="Calibri"/><family val="2"/></font>',
    FX_FONT(10), FX_FONT(10, '<b/><color rgb="FFFFFFFF"/>'), FX_FONT(10, '<b/>'), FX_FONT(15, '<b/><color rgb="FF1F3864"/>'),
    FX_FONT(9, '<color rgb="FF595959"/>'), FX_FONT(10, '<u/><color rgb="FF0563C1"/>')];
  const fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>', FX_FILL('1F3A5A'), FX_FILL('4472C4'), FX_FILL('F2F2F2'), FX_FILL('D9E1F2')];
  const side = (t) => `<${t} style="thin"><color rgb="FFD9D9D9"/></${t}>`;
  const borders = ['<border><left/><right/><top/><bottom/><diagonal/></border>', `<border>${side('left')}${side('right')}${side('top')}${side('bottom')}<diagonal/></border>`];
  const L = '<alignment horizontal="left" vertical="top" wrapText="1"/>', LC = '<alignment horizontal="left" vertical="center" wrapText="1"/>';
  const xf = (font, fill, border, nf, al) => `<xf numFmtId="${nf}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0"${font ? ' applyFont="1"' : ''}${fill ? ' applyFill="1"' : ''}${border ? ' applyBorder="1"' : ''}${nf ? ' applyNumberFormat="1"' : ''}${al ? ` applyAlignment="1">${al}</xf>` : '/>'}`;
  // FXS 순서: 0 기본, base, num, int, head, link, title, note, sec, secFill, lab, box, th, back
  const xfs = [xf(0, 0, 0, 0), xf(1, 0, 1, 0, L), xf(1, 0, 1, 164, L), xf(1, 0, 1, 3, L), xf(2, 2, 1, 0, LC), xf(6, 0, 1, 0, L), xf(4, 0, 0, 0), xf(5, 0, 0, 0, L),
    xf(2, 3, 0, 0, LC), xf(0, 3, 0, 0), xf(3, 4, 1, 0, LC), xf(0, 0, 1, 0), xf(3, 5, 1, 0, LC), xf(6, 0, 0, 0)];
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="${FX_NUM}"/></numFmts>`
    + `<fonts count="${fonts.length}">${fonts.join('')}</fonts><fills count="${fills.length}">${fills.join('')}</fills><borders count="${borders.length}">${borders.join('')}</borders>`
    + `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs>`
    + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
}
function fxSheetXml(s, first) {
  const rows = new Map();
  s.cells.forEach((c) => { if (!rows.has(c.r)) rows.set(c.r, []); rows.get(c.r).push(c); });
  [...s.hts.keys()].forEach((r) => { if (!rows.has(r)) rows.set(r, []); });
  const data = [...rows.keys()].sort((a, b) => a - b).map((r) => {
    const ht = s.hts.get(r);
    const cs = rows.get(r).sort((a, b) => a.c - b.c).map(({ c, v, st }) => {
      const ref = `${fxCol(c)}${r}`, sa = st ? ` s="${st}"` : '';
      if (v == null || v === '') return `<c r="${ref}"${sa}/>`;
      if (fxIsNum(v)) return `<c r="${ref}"${sa}><v>${v}</v></c>`;
      return `<c r="${ref}"${sa} t="inlineStr"><is><t xml:space="preserve">${fxEsc(v)}</t></is></c>`;
    }).join('');
    return `<row r="${r}"${ht != null ? ` ht="${ht}" customHeight="1"` : ''}>${cs}</row>`;
  }).join('');
  let view = `<sheetView${s.grid ? '' : ' showGridLines="0"'}${first ? ' tabSelected="1"' : ''} workbookViewId="0"`;
  if (s.freeze) {
    const m = /^([A-Z]+)(\d+)$/.exec(s.freeze), xs = m[1].charCodeAt(0) - 65, ysp = +m[2] - 1;
    view += `><pane xSplit="${xs}" ySplit="${ysp}" topLeftCell="${s.freeze}" activePane="bottomRight" state="frozen"/><selection pane="topRight"/><selection pane="bottomLeft"/><selection pane="bottomRight" activeCell="${s.freeze}" sqref="${s.freeze}"/></sheetView>`;
  } else view += '/>';
  const cols = s.cols.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
    + `<sheetViews>${view}</sheetViews><sheetFormatPr defaultRowHeight="15"/>${cols ? `<cols>${cols}</cols>` : ''}<sheetData>${data}</sheetData>`
    + (s.filter ? `<autoFilter ref="${s.filter}"/>` : '')
    + (s.merges.length ? `<mergeCells count="${s.merges.length}">${s.merges.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : '')
    + (s.links.length ? `<hyperlinks>${s.links.map(([ref, loc]) => `<hyperlink ref="${ref}" location="${fxEsc(loc)}" display="${fxEsc(loc)}"/>`).join('')}</hyperlinks>` : '')
    + '<pageMargins left="0.75" right="0.75" top="1" bottom="1" header="0.5" footer="0.5"/>'
    + (s.drawing ? '<drawing r:id="rId1"/>' : '') + '</worksheet>';
}
// 사진 한 장: 180x180 상자에 비율 맞춤, 칸 왼쪽 위에서 4px 안쪽(fs_xlsx.py와 같은 oneCellAnchor)
function fxAnchor(p, id) {
  const sc = Math.min(FX_PIC_BOX / p.w, FX_PIC_BOX / p.h), cx = Math.trunc(p.w * sc) * FX_EMU, cy = Math.trunc(p.h * sc) * FX_EMU;
  const off = FX_PIC_PAD * FX_EMU;
  return `<xdr:oneCellAnchor><xdr:from><xdr:col>${p.col}</xdr:col><xdr:colOff>${off}</xdr:colOff><xdr:row>${p.row}</xdr:row><xdr:rowOff>${off}</xdr:rowOff></xdr:from><xdr:ext cx="${cx}" cy="${cy}"/>`
    + `<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${id + 1}" name="Image ${id}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>`
    + `<xdr:blipFill><a:blip r:embed="rId${id}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>`
    + `<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`;
}
// sheets → xlsx 바이트(Uint8Array). XLSX.CFB로 zip만 묶는다. imgs: 파일 → {bytes, w, h, ext}(fxImgs)
function fxBook(sheets, imgs = new Map()) {
  const CT = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const RELS = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const media = [], draws = [];
  sheets.forEach((s, i) => {
    const ps = s.pics.filter((p) => imgs.get(p.file)).map((p) => ({ ...p, ...imgs.get(p.file) }));
    if (!ps.length) return;
    const n = draws.length + 1;
    s.drawing = n;
    const rels = ps.map((p, k) => { media.push(p); return `<Relationship Id="rId${k + 1}" Type="${R}/image" Target="../media/image${media.length}.${p.ext}"/>`; });
    draws.push({ n, sheet: i + 1,
      xml: `${XML}<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${R}">${ps.map((p, k) => fxAnchor(p, k + 1)).join('')}</xdr:wsDr>`,
      rels: `${XML}<Relationships xmlns="${RELS}">${rels.join('')}</Relationships>` });
  });
  const files = {
    '[Content_Types].xml': `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${[...new Set(media.map((p) => p.ext))].map((e) => `<Default Extension="${e}" ContentType="image/${e}"/>`).join('')}<Override PartName="/xl/workbook.xml" ContentType="${CT}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${CT}.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${CT}.worksheet+xml"/>`).join('')}${draws.map((d) => `<Override PartName="/xl/drawings/drawing${d.n}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${sheets.map((s, i) => `<sheet name="${fxEsc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>`
      + `${sheets[0]?.filter ? `<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${fxEsc(sheets[0].name)}'!${sheets[0].filter.replace(/([A-Z]+)(\d+)/g, '$$$1$$$2')}</definedName></definedNames>` : ''}</workbook>`,
    'xl/_rels/workbook.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': fxStyles(),
  };
  sheets.forEach((s, i) => { files[`xl/worksheets/sheet${i + 1}.xml`] = fxSheetXml(s, i === 0); });
  draws.forEach((d) => {
    files[`xl/drawings/drawing${d.n}.xml`] = d.xml;
    files[`xl/drawings/_rels/drawing${d.n}.xml.rels`] = d.rels;
    files[`xl/worksheets/_rels/sheet${d.sheet}.xml.rels`] = `${XML}<Relationships xmlns="${RELS}"><Relationship Id="rId1" Type="${R}/drawing" Target="../drawings/drawing${d.n}.xml"/></Relationships>`;
  });
  const CFB = XLSX.CFB, z = CFB.utils.cfb_new(), enc = new TextEncoder();
  Object.entries(files).forEach(([p, t]) => CFB.utils.cfb_add(z, p, enc.encode(t)));
  media.forEach((p, i) => CFB.utils.cfb_add(z, `xl/media/image${i + 1}.${p.ext}`, p.bytes));
  return new Uint8Array(CFB.write(z, { fileType: 'zip', type: 'array', compression: true }));
}

/* ---------- 회사 줄 → fs_xlsx.py 입력 꼴 ---------- */
// 우주·방산 후보(fs_xlsx.py _cands와 같은 자료, 이름으로 찾음). 못 읽으면 빈 목록
const fxC = { at: 0, map: null };
async function fxCands() {
  if (fxC.map && Date.now() - fxC.at < 10 * 60000) return fxC.map;
  const m = new Map();
  try {
    const t = (await STORE.readText('data/space_cands.json')).text;
    fxArr(t ? JSON.parse(t).items : []).forEach((c) => { if (c && c.name && !m.has(c.name)) m.set(c.name, c); });
  } catch { /* 후보 칸 없이 */ }
  fxC.map = m; fxC.at = Date.now();
  return m;
}
// x = facts.js fsAll 줄. 요청 팩트시트는 finList(손익 목록), 엑스포 목록은 fin {연도: [매출, 영업이익, 순이익]}
function fxV(x) {
  if (Array.isArray(x.finList)) return { ...x, fin: x.finList };
  const yrs = fxObj(x.fin), has = Object.keys(yrs).length;
  return { ...x, _kb: true, fin: has ? [{ co: x.name, basis: '', src: x.fin_src || '', years: yrs }] : [], fin_note: x.fin_note || x.fin_src };
}
// 팩트시트 내용이 있는 줄만 엑셀에 넣는다(처리 대기로 아직 없는 요청은 뺌)
const fxHas = (x) => !!x && ['overview', 'business', 'invest', 'shareholders'].some((k) => typeof fsHas === 'function' && fsHas(x[k])) || fxArr(x?.finList).length > 0;
async function fxBuild(list) {
  const cands = await fxCands();
  const vs = list.map(fxV);
  const pics = await fxImgs(vs.flatMap((v) => fxImgList(v).map((im) => im.file)));
  const rows = [], cos = [];
  list.forEach((x, i) => {
    const no = i + 1, c = cands.get(x.name);
    const cx = c ? { ...c, _space: true } : { name: x.name, br: '-', nara: '-', angle: '-', why: '-' };
    const v = vs[i], sheet = `${no}. ${x.name}`.replace(/[[\]:*?/\\]/g, ' ').slice(0, 31);
    rows.push([fxSumRow(no, cx, v), sheet]);
    cos.push(fxCompany(sheet, cx, v, pics));
  });
  return fxBook([fxSummary(rows), ...cos], pics);
}
const fxImgList = (v) => fxArr(v.images).filter((im) => im && typeof im === 'object' && im.file).map((im) => ({ ...im, file: String(im.file) }));
// 제품 사진 바이트와 크기(facts.js fsPaintImgs와 같은 자리). 6장씩 동시에, 못 받은 그림은 빼고 엑셀은 그대로 만든다
async function fxImgs(files) {
  const out = new Map(), todo = [...new Set(files)];
  const one = async (f) => {
    try {
      const b = await G.get(`${fsUrl(`${FS_DIR}/${f}`)}/content`, { type: 'blob' });
      const bytes = new Uint8Array(await b.arrayBuffer());
      const bm = await createImageBitmap(b, { imageOrientation: 'none' }), w = bm.width, h = bm.height;   // 원본 픽셀(PIL .size와 같게)
      bm.close?.();
      if (w > 0 && h > 0) out.set(f, { bytes, w, h, ext: bytes[0] === 0x89 && bytes[1] === 0x50 ? 'png' : 'jpeg' });
    } catch { /* 이 그림은 캡션까지 뺌 */ }
  };
  const run = async () => { while (todo.length) await one(todo.shift()); };
  await Promise.all(Array.from({ length: Math.min(6, todo.length) }, run));
  return out;
}

/* ---------- 받기 ---------- */
async function fxLoadXlsx() {
  if (window.XLSX) return;
  const v = (/[?&]v=([^&]+)/.exec(document.querySelector('script[src*="app.js"]')?.src || '') || [])[1];
  await new Promise((res, rej) => { const s = document.createElement('script'); s.src = `vendor/xlsx.full.min.js${v ? `?v=${v}` : ''}`; s.onload = res; s.onerror = () => rej(new Error('엑셀 도구를 불러오지 못했습니다')); document.head.appendChild(s); });
}
const fxDay = () => { const d = new Date(); return `${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}`; };
const fxFile = (s) => String(s).replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim();
async function fxSave(list, name, btn) {
  if (btn?.disabled) return;
  const a = list.filter(fxHas);
  if (!a.length) { toast('받을 팩트시트가 없습니다.'); return; }
  if (btn) btn.disabled = true;
  try {
    await fxLoadXlsx();
    if (a.length > 1 && a.some((x) => fxArr(x.images).length)) toast('제품 사진을 받아 엑셀을 만드는 중입니다.');
    const bytes = await fxBuild(a);
    const el = document.createElement('a');
    el.href = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    el.download = `${fxDay()}_${fxFile(name)}.xlsx`;
    document.body.appendChild(el); el.click(); el.remove();
    setTimeout(() => URL.revokeObjectURL(el.href), 30000);
    if (a.length < list.length) toast(`팩트시트가 아직 없는 ${list.length - a.length}곳은 뺐습니다.`);
  } catch (e) { toast(e?.message || '엑셀을 만들지 못했습니다'); } finally { if (btn) btn.disabled = false; }
}
// 팩트시트 탭: 지금 거른 목록을 보이는 순서대로(관심 없음 묶음은 맨 뒤). 요청자 필터가 걸려 있으면 파일 이름에 요청자
function fsxList(btn) {
  const all = fsListItems();
  const [a, skip] = typeof fvSplit === 'function' ? fvSplit(all, (x) => fsRefs(x).find((r) => fvSkip(r)) || fsRef(x)) : [all, []];
  return fxSave([...a, ...skip], fsS.fl.who ? `${fsS.fl.who} 요청 팩트시트` : '팩트시트', btn);
}
const fsxOne = (x, btn) => fxSave([x], `${x.name} 팩트시트`, btn);
// 다른 화면에 끼운 팩트시트 칸(fsq.js fqInner)
function fsxRef(ref, btn) {
  const c = fqS.ctx.get(ref) || {}, fs = fqState(ref, c.legacy).fs;
  let x = null;
  try { x = fs ? fsFromReq(ref, fs, c.name || fs.name) : null; } catch { x = null; }
  if (!x) { toast('받을 팩트시트가 없습니다.'); return Promise.resolve(); }
  return fsxOne(x, btn);
}
