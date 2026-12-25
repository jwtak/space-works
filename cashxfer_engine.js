/* 자금 › 이체 요청 공통 엔진(2026-12-16 사용자 "매월 25일 1주일 전에 우리가 이체 필요한 상황 파악하고 메일 쓸 수 있도록 웍스 탭이랑 자동화 만들어주고(임시메일 저장까지만)").
   웍스 화면(cashxfer.js)과 이 PC 예약 작업(00. 대시보드\cash-xfer\run.mjs)이 같은 코드로 목록을 모으고 메일 초안을 만든다. 브라우저 API를 쓰지 않는다.
   배경: 법인카드 자동이체를 뺀 계좌이체는 매월 모회사 자금 일정(25일)에 나라스페이스 자금팀이 이체함(12/16 메일 6번).
   2026-12-18부터 1주일 전 유선열 대표님께 비용집계표 엑셀(대표님 양식)을 붙여 보내고 대표님이 모회사 자금팀에 전달. 그 전에는 모회사 팀장 앞으로 직접 보냈음.
   비용집계표의 급여 줄은 대표님과 회계법인이 채움(보수 금액은 웍스에 두지 않음).
   지출일 = 그 달 25일, 주말·공휴일이면 전 영업일. 요청일 = 18일, 주말·공휴일이면 전 영업일(01. 법인 설립\자금 운용 노트 8-1).
   xfer.json { mail{ to[], cc[], greet(첫 인사, 없으면 '팀장님, 매니저님, 안녕하세요.'), note }, acct{ <받는 곳 열쇠>: { to, bank, no, basis } }, mons{ 'YYYY-MM': { rows{ <ref>: { amt, off, st, desc, basis, memo, paid(출금일), tx(맞춘 통장 거래) } }, paidp{ 'p:'계획 id: { dt, tx } }(자동이체와 카드 고정비 출금, 00. 대시보드\cash-bal\match.mjs가 넣음),
             add[{ id, to, bank, no, amt, desc, basis, st, memo }], draft{ id, conv, at, by: 'auto'|'hand', n, tot, sent }, auto(자동 실행한 시각) } } }
   ref: 'i:'세금계산서 id, 'p:'계획 항목 id, 'w:'운전자본 id, 'a:'직접 더한 줄. 받는 곳 열쇠: 세금계산서는 'n:'공급자 이름, 계획 'p:'id, 운전자본 'w:'id. 계좌는 한 번 넣으면 다음 달에도 씀
   공개 저장소라 이름, 계좌, 금액은 코드에 두지 않는다(xfer.json에만) */
const XFE = (() => {
  const ST = ['요청 전', '요청함', '이체 완료'];
  // 공휴일은 공용 목록 holidays.js(달력과 같이 씀). 브라우저는 앞서 불러온 HOLIDAYS, node(run.mjs)는 require
  const HOLI = new Set(Object.keys(typeof HOLIDAYS !== 'undefined' ? HOLIDAYS : require('./holidays.js')));
  const p2 = (n) => String(n).padStart(2, '0');
  const ymd = (t) => `${t.getFullYear()}-${p2(t.getMonth() + 1)}-${p2(t.getDate())}`;
  const dt = (s) => new Date(`${s}T00:00:00`);
  const ym = (s) => String(s || '').slice(0, 7);
  const ymAdd = (m, n) => { const [y, mo] = m.split('-').map(Number), t = new Date(y, mo - 1 + n, 1); return `${t.getFullYear()}-${p2(t.getMonth() + 1)}`; };
  const ymDiff = (a, b) => { const [y1, m1] = a.split('-').map(Number), [y2, m2] = b.split('-').map(Number); return (y2 - y1) * 12 + (m2 - m1); };
  const isBiz = (s) => { const w = dt(s).getDay(); return w !== 0 && w !== 6 && !HOLI.has(s); };
  const prevBiz = (s) => { const t = dt(s); while (!isBiz(ymd(t))) t.setDate(t.getDate() - 1); return ymd(t); };
  const payDay = (m) => prevBiz(`${m}-25`);
  const reqDay = (m) => prevBiz(`${m}-18`);
  // 지금 준비할 달: 이번 달 지출일이 아직 안 지났으면 이번 달, 지났으면 다음 달
  const target = (today) => (today <= payDay(ym(today)) ? ym(today) : ymAdd(ym(today), 1));
  const WD = '일월화수목금토';
  const md = (s) => `${Number(s.slice(5, 7))}월 ${Number(s.slice(8, 10))}일(${WD[dt(s).getDay()]})`;
  const won = (n) => Math.round(Number(n) || 0).toLocaleString('ko-KR');
  const norm = (s) => String(s || '').replace(/\(주\)|㈜|주식회사|\(유\)|유한회사|\s|[(),.\-·]/g, '').toLowerCase();
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const occurs = (p, m) => {
    const st = p.start || m; if (m < st || (p.end && m > p.end)) return false;
    const n = ymDiff(st, m);
    return { 매월: true, 분기: n % 3 === 0, 반기: n % 6 === 0, 매년: n % 12 === 0, '한 번': n === 0 }[p.freq || '매월'] ?? false;
  };
  // 이 목록에 넣지 않는 계획 항목: 법인카드 결제, 월세(매월 1일 자동이체), 급여와 4대보험, 세금(다음 달 10일 납부라 따로)
  const planSkip = (p) => p.type === '수입' || p.pay === '카드' || /월세/.test(p.name) || /자동이체/.test(p.memo || '') || ['급여', '4대보험', '세금과공과'].includes(p.cat) || /인건비|급여/.test(p.name);

  /* 세금계산서(cashinv.js와 같은 기준): 확인 필요, 발신 의심, 취소, 수정 줄(당초 건에 더함)은 빼고 금액은 수정분까지 더함 */
  const invOff = (x) => x.st === '취소' || x.kind === '취소';
  const invMods = (L, x) => (x.ano ? L.filter((y) => y.kind === '수정' && y.org === x.ano && y.st !== '취소' && !y.need) : []);
  const invOrg = (L, x) => (x.kind === '수정' && x.org ? L.find((y) => y.ano === x.org && y !== x) || null : null);
  const invAmt = (L, x) => Number(x.tot || 0) + invMods(L, x).reduce((s, y) => s + Number(y.tot || 0), 0);
  const invLive = (L) => L.filter((x) => !x.need && !x.warn && !invOff(x) && !invOrg(L, x) && invAmt(L, x) > 0);
  const anoTxt = (a) => (/^\d{24}$/.test(a || '') ? `${a.slice(0, 8)}-${a.slice(8, 16)}-${a.slice(16)}` : a || '');

  /* D = { plan, inv, xf }(각 json), m = 'YYYY-MM', today = 'YYYY-MM-DD'. 돌려주는 줄:
     { ref, src, key(받는 곳 열쇠), to, bank, no, amt, amt0(자동 금액), desc, basis, st, off, memo, inv(세금계산서 id), mid{me,tax}, need(계좌 없음) } */
  function gather(D, m, today) {
    const P = D.plan || {}, L = D.inv?.items || [], X = D.xf || {}, mon = X.mons?.[m] || {}, R = mon.rows || {}, A = X.acct || {}, tgt = target(today);
    const out = [];
    // 세금계산서가 어느 달 목록에 들어가는지: 이미 요청한 달이 있으면 그 달, 지급 완료면 지급한 달, 예정일이 있으면 그 달,
    // 없으면 작성일이 그 달 요청일 전이면 그 달, 늦으면 다음 달. 지난 달에 못 낸 것은 지금 준비하는 달까지 이어서 보임
    const home = (x) => {
      const hit = Object.keys(X.mons || {}).sort().reverse().find((k) => ['요청함', '이체 완료'].includes(X.mons[k].rows?.[`i:${x.id}`]?.st) && !X.mons[k].rows[`i:${x.id}`].off);
      if (hit) return { m: hit, fixed: true };
      if (x.st === '지급 완료') return { m: ym(x.paid || x.due || x.date), fixed: true };
      if (x.due) return { m: ym(x.due), fixed: false };
      const d = x.date || today, dm = ym(d);
      return { m: d <= reqDay(dm) ? dm : ymAdd(dm, 1), fixed: false };
    };
    const live = invLive(L), invM = new Map();
    for (const x of live) {
      const h = home(x); invM.set(x.id, h.m);
      if (!(h.m === m || (!h.fixed && h.m < m && m <= tgt))) continue;
      const ref = `i:${x.id}`, r = R[ref] || {}, key = `n:${norm(x.sup)}`, a = A[key] || {};
      out.push({ ref, src: 'inv', key, to: a.to || x.sup || '', bank: a.bank || '', no: a.no || '', amt0: invAmt(L, x), desc: r.desc ?? x.item ?? '', basis: r.basis ?? `세금계산서 ${anoTxt(x.ano)}`.trim(),
        st: x.st === '지급 완료' ? '이체 완료' : r.st || '요청 전', off: !!r.off, memo: r.memo || '', inv: x.id, mid: x.mid || {}, from: x.from || '', amt: r.amt ?? invAmt(L, x) });
    }
    for (const p of P.items || []) {
      if (planSkip(p) || !occurs(p, m)) continue;
      const linked = live.filter((x) => x.pid === p.id);
      if (linked.some((x) => invM.get(x.id) === m) || ((p.freq || '매월') === '한 번' && linked.length)) continue; // 세금계산서 줄이 대신함
      const ref = `p:${p.id}`, r = R[ref] || {}, key = `p:${p.id}`, a = A[key] || {};
      out.push({ ref, src: 'plan', key, to: a.to || '', bank: a.bank || '', no: a.no || '', amt0: Number(p.amt) || 0, amt: r.amt ?? (Number(p.amt) || 0), desc: r.desc ?? p.name, basis: r.basis ?? a.basis ?? '', st: r.st || '요청 전', off: !!r.off, memo: r.memo || '', paid: r.paid || '' });
    }
    for (const w of P.wc || []) {
      if (!['줄 돈', '보증금', '출자 약정'].includes(w.type) || !w.due || ym(w.due) !== m) continue;
      const ref = `w:${w.id}`, r = R[ref] || {}, key = `w:${w.id}`, a = A[key] || {};
      out.push({ ref, src: 'wc', key, to: a.to || '', bank: a.bank || '', no: a.no || '', amt0: Number(w.amt) || 0, amt: r.amt ?? (Number(w.amt) || 0), desc: r.desc ?? w.name, basis: r.basis ?? a.basis ?? '', st: r.st || '요청 전', off: !!r.off, memo: r.memo || '', due: w.due, paid: r.paid || '' });
    }
    for (const x of mon.add || []) out.push({ ref: `a:${x.id}`, src: 'add', key: '', to: x.to || '', bank: x.bank || '', no: x.no || '', amt0: Number(x.amt) || 0, amt: Number(x.amt) || 0, desc: x.desc || '', basis: x.basis || '', st: x.st || '요청 전', off: false, memo: x.memo || '', paid: x.paid || '' });
    for (const r of out) r.need = !(r.to && r.bank && r.no);
    return out;
  }
  // 메일에 넣는 줄: 뺀 줄과 이미 이체 완료된 줄을 뺀 것
  const sendRows = (rows) => rows.filter((r) => !r.off && r.st !== '이체 완료' && Number(r.amt) > 0);

  /* 서명: 사용자가 보낸 메일 본문 HTML에서 '드림' 뒤 첫 표(안에 표가 겹쳐 있어도 짝을 맞춤). 없으면 '' */
  function sigFrom(html) {
    const h = String(html || ''), i = h.search(/드림/); if (i < 0) return '';
    const s = h.toLowerCase().indexOf('<table', i); if (s < 0 || !/UNIVERSE\s*INVESTMENT/i.test(h.slice(s))) return '';
    const re = /<\/?table\b/gi; re.lastIndex = s; let depth = 0, mt;
    while ((mt = re.exec(h))) { depth += mt[0][1] === '/' ? -1 : 1; if (depth === 0) { const e = h.indexOf('>', mt.index); return h.slice(s, e + 1); } }
    return '';
  }

  /* 비용집계표 엑셀(대표님 양식 '[유니버스] 비용집계표_26년 11,12월.xlsx'과 같은 모양). 시트 1 이름과 B2는 지출일, 3행 머리글(B:H), 4행부터 한 줄씩,
     시트 2 '지출일 증빙'은 빈 시트(개인지출 증빙용). 합계 줄과 급여 줄 없음. 우리가 채운 칸(D:H)은 양식처럼 노란 칸.
     라이브러리 없이 xml을 무압축 zip으로 묶음(브라우저, node 공용). 돌려줌 Uint8Array */
  const XNS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const xe = (v) => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const xlName = (m) => `[유니버스] 비용집계표_${m.slice(2, 4)}년 ${Number(m.slice(5))}월.xlsx`;
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (u) => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(files) {
    const enc = new TextEncoder(), parts = [], cen = [], now = new Date();
    const tm = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1), dd = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    let off = 0;
    for (const [name, txt] of files) {
      const nm = enc.encode(name), data = enc.encode(txt), crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30));
      [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [8, 0, 2], [10, tm, 2], [12, dd, 2], [14, crc, 4], [18, data.length, 4], [22, data.length, 4], [26, nm.length, 2], [28, 0, 2]]
        .forEach(([o, v, n]) => (n === 4 ? h.setUint32(o, v, true) : h.setUint16(o, v, true)));
      const c = new DataView(new ArrayBuffer(46));
      [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [10, 0, 2], [12, tm, 2], [14, dd, 2], [16, crc, 4], [20, data.length, 4], [24, data.length, 4], [28, nm.length, 2], [30, 0, 2], [32, 0, 2], [34, 0, 2], [36, 0, 2], [38, 0, 4], [42, off, 4]]
        .forEach(([o, v, n]) => (n === 4 ? c.setUint32(o, v, true) : c.setUint16(o, v, true)));
      parts.push(new Uint8Array(h.buffer), nm, data); cen.push(new Uint8Array(c.buffer), nm);
      off += 30 + nm.length + data.length;
    }
    const cs = cen.reduce((t, u) => t + u.length, 0), e = new DataView(new ArrayBuffer(22));
    [[0, 0x06054b50, 4], [4, 0, 2], [6, 0, 2], [8, files.length, 2], [10, files.length, 2], [12, cs, 4], [16, off, 4], [20, 0, 2]]
      .forEach(([o, v, n]) => (n === 4 ? e.setUint32(o, v, true) : e.setUint16(o, v, true)));
    const all = [...parts, ...cen, new Uint8Array(e.buffer)], out = new Uint8Array(all.reduce((t, u) => t + u.length, 0));
    let p = 0; for (const u of all) { out.set(u, p); p += u.length; }
    return out;
  }
  const b64 = (u) => {
    if (typeof Buffer !== 'undefined') return Buffer.from(u).toString('base64');
    let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  };
  function costSheet(m, rows) {
    const L = sendRows(rows), pd = payDay(m), serial = Math.round((Date.UTC(+pd.slice(0, 4), +pd.slice(5, 7) - 1, +pd.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 864e5);
    // 스타일 번호: 1 기본(10), 2 지출일, 3 머리글, 4 항목, 5 번호, 6 금액(노란 칸), 7 글자(노란 칸)
    const S = (ref, st, v) => (v === '' || v === undefined || v === null ? `<c r="${ref}" s="${st}"/>`
      : typeof v === 'number' ? `<c r="${ref}" s="${st}"><v>${v}</v></c>` : `<c r="${ref}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${xe(v)}</t></is></c>`);
    const head = ['번호', '항목', '금액(원)', '비고', '수신인', '수신인 계좌 은행', '수신인 계좌번호'];
    const body = L.map((r, i) => {
      const n = i + 4, amt = Math.round(Number(r.amt) || 0), note = [r.basis, r.memo].map((t) => String(t || '').trim()).filter(Boolean).join(', ');
      return `<row r="${n}">${S(`B${n}`, 5, i + 1)}${S(`C${n}`, 4, r.desc || '')}${S(`D${n}`, 6, amt || '')}${S(`E${n}`, 7, note)}${S(`F${n}`, 7, r.to || '')}${S(`G${n}`, 7, r.bank || '')}${S(`H${n}`, 7, r.no || '')}</row>`;
    }).join('');
    const W = [5.75, 11.5, 21.625, 18.75, 35.75, 17.25, 14.375, 28.625];
    const sh1 = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet ${XNS}><sheetPr><tabColor rgb="FF000000"/></sheetPr><dimension ref="B2:H${Math.max(3, L.length + 3)}"/>`
      + '<sheetViews><sheetView showGridLines="0" tabSelected="1" zoomScale="115" zoomScaleNormal="115" workbookViewId="0"><pane xSplit="1" ySplit="3" topLeftCell="B4" activePane="bottomRight" state="frozen"/><selection pane="topRight" activeCell="B1" sqref="B1"/><selection pane="bottomLeft" activeCell="A4" sqref="A4"/><selection pane="bottomRight" activeCell="B4" sqref="B4"/></sheetView></sheetViews>'
      + '<sheetFormatPr defaultColWidth="8.625" defaultRowHeight="13.5"/>'
      + `<cols>${W.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" style="1" customWidth="1"/>`).join('')}<col min="9" max="16384" width="8.625" style="1"/></cols>`
      + `<sheetData><row r="2">${S('B2', 2, serial)}</row><row r="3">${head.map((t, i) => S(`${'BCDEFGH'[i]}3`, 3, t)).join('')}</row>${body}</sheetData>`
      + '<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/></worksheet>';
    const sh2 = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet ${XNS}><dimension ref="A1"/><sheetViews><sheetView workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="16.5"/><sheetData/><pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/></worksheet>`;
    const font = (b, sz, rgb) => `<font>${b ? '<b/>' : ''}<sz val="${sz}"/><color rgb="${rgb}"/><name val="맑은 고딕"/><family val="3"/><charset val="129"/></font>`;
    const hair = '<border><left/><right/><top/><bottom style="hair"><color indexed="64"/></bottom><diagonal/></border>';
    const xf = (o) => `<xf numFmtId="${o.n || 0}" fontId="${o.f || 0}" fillId="${o.fill || 0}" borderId="${o.b || 0}" xfId="0"${o.n ? ' applyNumberFormat="1"' : ''} applyFont="1"${o.fill ? ' applyFill="1"' : ''}${o.b ? ' applyBorder="1"' : ''} applyAlignment="1"><alignment${o.c ? ' horizontal="center"' : ''} vertical="center"/></xf>`;
    const sty = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">`
      + '<numFmts count="1"><numFmt numFmtId="41" formatCode="_-* #,##0_-;\\-* #,##0_-;_-* &quot;-&quot;_-;_-@_-"/></numFmts>'
      + `<fonts count="4">${font(false, 11, 'FF000000')}${font(false, 10, 'FF000000')}${font(true, 10, 'FF000000')}${font(true, 10, 'FFFFFFFF')}</fonts>`
      + '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF000000"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFFF00"/><bgColor indexed="64"/></patternFill></fill></fills>'
      + `<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>${hair}</borders>`
      + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"><alignment vertical="center"/></xf></cellStyleXfs>'
      + `<cellXfs count="8">${[{}, { f: 1 }, { n: 14, f: 2, c: 1 }, { f: 3, fill: 2, c: 1 }, { f: 1, b: 1 }, { f: 1, b: 1, c: 1 }, { n: 41, f: 1, fill: 3, b: 1 }, { f: 1, fill: 3, b: 1 }].map(xf).join('')}</cellXfs>`
      + '<cellStyles count="1"><cellStyle name="표준" xfId="0" builtinId="0"/></cellStyles><dxfs count="0"/><tableStyles count="0"/></styleSheet>';
    const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', CT = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
    return zip([
      ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${CT}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${CT}.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="${CT}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${CT}.styles+xml"/></Types>`],
      ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook ${XNS}><bookViews><workbookView/></bookViews><sheets><sheet name="${xe(pd)}" sheetId="1" r:id="rId1"/><sheet name="${xe(`${pd} 증빙`)}" sheetId="2" r:id="rId2"/></sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${R}/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
      ['xl/worksheets/sheet1.xml', sh1], ['xl/worksheets/sheet2.xml', sh2], ['xl/styles.xml', sty],
    ]);
  }

  /* 초안 내용. opt: { sig(서명 HTML), att[](첨부 이름, 비용집계표 먼저), inv(세금계산서 첨부 수) }. 첫 인사는 xfer.json mail.greet */
  function mail(D, m, rows, opt = {}) {
    const L = sendRows(rows), pd = payDay(m), sh = pd !== `${m}-25`, tot = L.reduce((s, r) => s + Number(r.amt || 0), 0), greet = D.xf?.mail?.greet;
    const F = "font-family:Pretendard,'Malgun Gothic','맑은 고딕',sans-serif; font-size:14px; line-height:1.6; color:#111827";
    const th = 'border:1px solid #D1D5DB; padding:6px 10px; background:#F3F4F6; text-align:left; font-weight:600; white-space:nowrap';
    const td = 'border:1px solid #D1D5DB; padding:6px 10px; text-align:left; vertical-align:top';
    const miss = '<span style="color:#DC2626">확인 필요</span>';
    const cell = (v, x = '') => `<td style="${td}${x}">${v}</td>`;
    const tbl = `<table border="1" cellpadding="0" cellspacing="0" style="border-collapse:collapse; ${F}; margin:8px 0"><thead><tr>${['받는 곳', '은행', '계좌번호', '금액(원)', '내용', '근거'].map((t) => `<th style="${th}">${t}</th>`).join('')}</tr></thead><tbody>
${L.map((r) => `<tr>${cell(r.to ? esc(r.to) : miss)}${cell(r.bank ? esc(r.bank) : miss)}${cell(r.no ? esc(r.no) : miss, '; white-space:nowrap')}${cell(won(r.amt), '; white-space:nowrap; font-variant-numeric:tabular-nums')}${cell(esc(r.desc))}${cell(esc(r.basis))}</tr>`).join('\n')}
<tr>${cell('<b>합계</b>')}${cell('')}${cell('')}${cell(`<b>${won(tot)}</b>`, '; white-space:nowrap; font-variant-numeric:tabular-nums')}${cell(`${L.length}건`)}${cell('')}</tr></tbody></table>`;
    const what = '이체가 필요한 건을 첨부한 비용집계표와 같이 정리하여 송부 드립니다.';
    const lines = [
      greet || '팀장님, 매니저님, 안녕하세요.', greet ? '탁지원 대리입니다.' : '유니버스인베스트먼트 탁지원 대리입니다.', '',
      sh ? `${Number(m.slice(5))}월 25일이 휴일이라, 전 영업일인 ${md(pd)} 자금 집행일에 ${what}` : `${md(pd)} 자금 집행일에 ${what}`,
    ];
    const after = [
      ...(opt.inv ? ['세금계산서도 첨부한 파일과 같이 송부 드리며, 열람 비밀번호는 당사 사업자등록번호입니다.'] : []),
      '확인 후 자금팀에 전달 부탁드리겠습니다.', '', '감사합니다.', '탁지원 드림',
      ...(opt.att?.length ? ['', '* 첨부', ...opt.att.map((n, i) => `${i + 1}. ${n}`)] : []),
    ];
    const div = (t) => `<div>${t ? esc(t) : '<br>'}</div>`;
    const html = `<div style="${F}">${lines.map(div).join('')}${tbl}${after.map(div).join('')}</div>${opt.sig ? `<br>${opt.sig}` : ''}`;
    const text = [...lines, '', ...L.map((r) => `- ${r.to || '받는 곳 확인 필요'} / ${r.bank || '은행 확인 필요'} ${r.no || '계좌 확인 필요'} / ${won(r.amt)}원 / ${r.desc} / ${r.basis}`), `합계 ${won(tot)}원, ${L.length}건`, '', ...after].join('\n');
    return { subject: `[유니버스인베스트먼트] ${Number(m.slice(5))}월 자금 이체 요청의 건`, html, text, tot, n: L.length, miss: L.filter((r) => r.need).length };
  }

  /* 초안 만들기(화면, 예약 작업 공용). api = { get(path), post(path, body), del(path) }(Graph 상대 경로, JSON).
     첨부: 비용집계표 엑셀(costSheet)과 세금계산서 원본 메일의 첨부(홈택스 NTS_eTaxInvoice.html 등 html, pdf, xml)를 붙임. 못 받으면 목록만.
     이미 만든 초안이 임시보관함에 있으면 그것을 먼저 지우고 새로 만듦(두 초안이 같이 있지 않게). 돌려줌 { id, conv, web, subject, n, tot, miss, att[] } */
  const BOX = { me: '/me', tax: '/users/tax@universeinvest.co.kr' };
  async function draft(api, D, m, today, opt = {}) {
    const X = D.xf || {}, rows = gather(D, m, today), L = sendRows(rows);
    if (!L.length) throw new Error('이체할 건이 없습니다');
    const to = X.mail?.to || [], cc = X.mail?.cc || [];
    if (!to.length) throw new Error('받는 사람이 없습니다');
    let sig = opt.sig || '';
    if (!sig) try {
      const r = await api.get("/me/mailFolders('sentitems')/messages?$top=10&$orderby=sentDateTime desc&$select=body");
      for (const x of r.value || []) { sig = sigFrom(x.body?.content); if (sig) break; }
    } catch { /* 서명 없이 */ }
    const xn = xlName(m), atts = [{ '@odata.type': '#microsoft.graph.fileAttachment', name: xn, contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', contentBytes: b64(costSheet(m, rows)) }], names = [xn];
    let size = 0;
    for (const r of L.filter((y) => y.src === 'inv')) {
      const b = Object.keys(BOX).find((k) => r.mid?.[k]); if (!b) continue;
      try {
        const base = `${BOX[b]}/messages/${encodeURIComponent(r.mid[b])}/attachments`;
        const list = (await api.get(`${base}?$select=id,name,contentType,size`)).value || [];
        for (const a of list.filter((y) => /\.(html?|pdf|xml)$/i.test(y.name || '') && (y.size || 0) < 3e6).slice(0, 2)) {
          if (size + (a.size || 0) > 1e7) break;
          const f = await api.get(`${base}/${encodeURIComponent(a.id)}`); if (!f?.contentBytes) continue;
          const ext = (a.name.match(/\.[a-z]+$/i) || ['.html'])[0], nm = `세금계산서_${String(r.to).replace(/[\\/:*?"<>|]/g, '')}_${(r.basis.match(/\d{8}/) || [''])[0]}${ext}`;
          atts.push({ '@odata.type': '#microsoft.graph.fileAttachment', name: nm, contentType: a.contentType || 'application/octet-stream', contentBytes: f.contentBytes });
          names.push(nm); size += a.size || 0;
        }
      } catch { /* 첨부 없이 */ }
    }
    const M = mail(D, m, rows, { sig, att: names, inv: names.length - 1 });
    const old = X.mons?.[m]?.draft?.id;
    if (old) {
      let isDraft = false;
      try { isDraft = !!(await api.get(`/me/messages/${encodeURIComponent(old)}?$select=isDraft`))?.isDraft; } catch { /* 이미 없음 */ }
      if (isDraft) await api.del(`/me/messages/${encodeURIComponent(old)}`);
    }
    const msg = { subject: M.subject, body: { contentType: 'HTML', content: M.html },
      toRecipients: to.map((a) => ({ emailAddress: a })), ccRecipients: cc.map((a) => ({ emailAddress: a })), attachments: atts };
    const r = await api.post('/me/messages', msg);
    return { id: r.id, conv: r.conversationId || '', web: r.webLink || '', subject: M.subject, html: M.html, text: M.text, n: M.n, tot: M.tot, miss: M.miss, att: names, to, cc };
  }

  return { ST, HOLI, isBiz, prevBiz, payDay, reqDay, target, md, won, norm, occurs, planSkip, gather, sendRows, sigFrom, mail, draft, ymAdd, costSheet, xlName };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = XFE;
