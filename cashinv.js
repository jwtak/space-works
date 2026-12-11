/* 자금 › 세금계산서(2026-12-11 사용자 "내 계정 or tax@로 세금계산서 들어오는 건 자금 탭에 '세금계산서'로 해서 쌓아둬야").
   탁지원이 자금 메뉴를 열 때와 '새로 받기'를 누를 때 이 브라우저에서 Graph로 내 메일함과 tax@ 공유 메일함을 훑는다(예약 작업 없음).
   대표님 계정은 훑지 않고 파일만 읽는다(보기 전용, cash.js csRO).
   자료: 내 OneDrive SPACE WORKS/data/cash/invoices.json(cash 폴더째 대표님께 읽기 공유). 금액은 이 파일에만 두고 코드에는 두지 않는다.
   invoices.json { bizno(우리 사업자번호, 홈택스 보안메일 비밀번호), last{ me, tax }(그 시각 뒤에 받은 메일만 다시 봄), at(마지막으로 받은 시각),
     items[{ id, key(승인번호, 없으면 'm:'+internetMessageId), ano, box[], mid{me,tax}, web{me,tax}, subj, from, rcv, date, sup, supNo, item, amt, tax, tot, tc,
             st: '미지급'|'지급 예정'|'지급 완료', due, paid, memo, need(금액 확인 필요) }], del[](지운 줄의 key, 다시 받지 않음) }
   홈택스 메일: 첨부 NTS_eTaxInvoice.html이 보안메일이다. idCriHeader(base64, 바이트마다 XOR 0x6b)에 알고리즘(2 = SEED, 1 = AES)과 HashKey,
   본문과 첨부 XML은 SEED-128-CBC(IV 0, PKCS7), 키 = MD5(받는 쪽 사업자번호 10자리). HashKey를 풀면 키의 16진 글자가 나와 비밀번호를 확인할 수 있다.
   첨부 XML은 국세청 표준 TaxInvoice(UTF-8 base64): IssueID(승인번호 24자리), IssueDateTime(작성일자), InvoicerParty ID/NameText(공급자),
   TaxInvoiceTradeLineItem NameText(품목), ChargeTotalAmount/TaxTotalAmount/GrandTotalAmount. 2026-12-11 법무사 이훈구 사무소 건으로 맞춤.
   대행 업체(스마트빌, 더존 Bill36524 등) 메일은 표본이 없어 잡기만 하고 금액은 '금액 확인 필요'로 두고 손으로 고친다. 첨부가 XML이면 같은 방식으로 읽는다 */
const CI_BOX = { me: { root: '/me', name: '내 메일' }, tax: { root: '/users/tax@universeinvest.co.kr', name: 'tax@' } };
const CI_START = '2026-11-27T00:00:00Z'; // 개업일. 처음 받을 때 여기부터
const CI_ST = ['미지급', '지급 예정', '지급 완료'];
const CI_VENDOR = /hometax\.go\.kr|smartbill|bill36524|wehago|barobill|popbill|sendbill|esero|taxbill|webcash|ecount|trusbill|unipost|e-?tax/i;
const CI_SUBJ = /전자\s*(세금)?\s*계산서/;
const CI = { busy: false, at: 0, tax: '', err: '', op: new Set() }; // op: 펼친 줄(다시 그려도 유지) // tax: '' 모름, 'ok', 'off'(연결 전)

// ---------- 암호: MD5, SEED(KISA, RFC 4269) ----------
function ciMd5(bytes) {
  const K = [], S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0;
  const n = bytes.length, len = ((n + 8) >>> 6) + 1, M = new Uint32Array(len * 16);
  for (let i = 0; i < n; i++) M[i >> 2] |= bytes[i] << ((i % 4) * 8);
  M[n >> 2] |= 0x80 << ((n % 4) * 8); M[len * 16 - 2] = n * 8;
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  for (let o = 0; o < M.length; o += 16) {
    let a = a0, b = b0, c = c0, d = d0;
    for (let i = 0; i < 64; i++) {
      let f, g; const r = i >> 4;
      if (r === 0) { f = (b & c) | (~b & d); g = i; } else if (r === 1) { f = (d & b) | (~d & c); g = (5 * i + 1) % 16; } else if (r === 2) { f = b ^ c ^ d; g = (3 * i + 5) % 16; } else { f = c ^ (b | ~d); g = (7 * i) % 16; }
      const t = d; d = c; c = b;
      const x = (a + f + K[i] + M[o + g]) >>> 0, s = S[r * 4 + (i % 4)];
      b = (b + ((x << s) | (x >>> (32 - s)))) >>> 0; a = t;
    }
    a0 = (a0 + a) >>> 0; b0 = (b0 + b) >>> 0; c0 = (c0 + c) >>> 0; d0 = (d0 + d) >>> 0;
  }
  const out = new Uint8Array(16); [a0, b0, c0, d0].forEach((w, i) => { for (let j = 0; j < 4; j++) out[i * 4 + j] = (w >>> (j * 8)) & 255; });
  return out;
}
const CI_SEED = (() => {
  const hx = (s) => Uint8Array.from(s.match(/../g), (h) => parseInt(h, 16));
  const S1 = hx('a985d6d3541dac255d43181e51fcca632844209de0e2c817a58f037bbb13d2ee708c3fa832ddf674ec950b575c5bbd01241c739810ccf2d92ce772839bd186c96050a3eb0db69e4fb75ac678a612afd561c3b441527d8d081f9900190453f7e1fd762f27b08b0eaba26e934d697c090abfeff3c58714fe64de2e4b1a06216b6602f5928a0cb37ed07a4796e52680addfa13037ae36152238f4a7454c81e9849735cbce3c7111c78975fbdaf8945982c4ff493967c0cfd7b80f8e4223916cdba434f148c26f3d2d40be3ebcc1aaba4e553bdc687f9cd84a5677a0ed46b52b65fae3b9b19f5ef9e6b231ea6d5fe4f0cd88163a58d462290733e81b0579906a2a9a');
  const S2 = hx('38e82da6cfdeb3b8af6055c7446f6b5bc36233b529a0e2a7d39111061cbc364bef886ca817c416f4c245e1d63f3d8e98284ef63ea5f90ddfd82b667a272ff17242d441c07367ac8bf7ad801fca2caa34d20beee95d9418f857ae08c513cd86b9ff7dc131f58a6ab1d120d7022204687107db9d9961bee659dd5190dc9aa3abd0810f471ae3ec8dbf967b5ca2a163234dc89e9c3a0c2eba6e9f5af292f34978cc15fb70757f351003646dc674d5b4ea097619fe4012e0bd05fa01f02a5ea956438514899bb0e5487997fc1e82218c1b5f7754b21d254f0046ed5852eb7edac9fd3095653cb6e4bb7c0e5039263284699337e724a4cb530a87d94c838fce3b4ab7');
  const m = [0xfc, 0xf3, 0xcf, 0x3f], tb = (S, a, b, c, d) => Uint32Array.from(S, (y) => (((y & m[a]) << 24) | ((y & m[b]) << 16) | ((y & m[c]) << 8) | (y & m[d])) >>> 0);
  const T = [tb(S1, 3, 2, 1, 0), tb(S2, 0, 3, 2, 1), tb(S1, 1, 0, 3, 2), tb(S2, 2, 1, 0, 3)];
  const G = (x) => (T[3][(x >>> 24) & 255] ^ T[2][(x >>> 16) & 255] ^ T[1][(x >>> 8) & 255] ^ T[0][x & 255]) >>> 0;
  const KC = Array.from({ length: 16 }, (_, i) => (i ? ((0x9e3779b9 << i) | (0x9e3779b9 >>> (32 - i))) >>> 0 : 0x9e3779b9));
  const keys = (k) => { // k: 16바이트 → 라운드 키 16쌍
    const w = [0, 4, 8, 12].map((i) => ((k[i] << 24) | (k[i + 1] << 16) | (k[i + 2] << 8) | k[i + 3]) >>> 0);
    let [a, b, c, d] = w; const R = [];
    for (let i = 0; i < 16; i++) {
      R.push([G((a + c - KC[i]) >>> 0), G((b - d + KC[i]) >>> 0)]);
      if (i % 2 === 0) { const t = a; a = ((a >>> 8) | (b << 24)) >>> 0; b = ((b >>> 8) | (t << 24)) >>> 0; } else { const t = c; c = ((c << 8) | (d >>> 24)) >>> 0; d = ((d << 8) | (t >>> 24)) >>> 0; }
    }
    return R;
  };
  const block = (R, L0, L1, R0, R1) => { // 복호화: 라운드 키를 거꾸로
    for (let i = 15; i >= 0; i--) {
      const [k0, k1] = R[i];
      let t0 = (R0 ^ k0) >>> 0, t1 = (R1 ^ k1) >>> 0;
      t1 = G((t1 ^ t0) >>> 0); t0 = G((t0 + t1) >>> 0); t1 = G((t1 + t0) >>> 0); t0 = (t0 + t1) >>> 0;
      const n0 = (L0 ^ t0) >>> 0, n1 = (L1 ^ t1) >>> 0; L0 = R0; L1 = R1; R0 = n0; R1 = n1;
    }
    return [R0, R1, L0, L1];
  };
  // CBC(IV 0) 복호화, PKCS7 패딩 떼기. 키가 틀려 패딩이 깨지면 null
  return (key, data) => {
    if (!data.length || data.length % 16) return null;
    const R = keys(key), out = new Uint8Array(data.length), rd = (i) => ((data[i] << 24) | (data[i + 1] << 16) | (data[i + 2] << 8) | data[i + 3]) >>> 0;
    let p = [0, 0, 0, 0];
    for (let o = 0; o < data.length; o += 16) {
      const c = [rd(o), rd(o + 4), rd(o + 8), rd(o + 12)], x = block(R, ...c);
      for (let j = 0; j < 4; j++) { const v = (x[j] ^ p[j]) >>> 0; out[o + j * 4] = v >>> 24; out[o + j * 4 + 1] = (v >>> 16) & 255; out[o + j * 4 + 2] = (v >>> 8) & 255; out[o + j * 4 + 3] = v & 255; }
      p = c;
    }
    const pad = out[out.length - 1];
    if (pad < 1 || pad > 16 || out.slice(out.length - pad).some((b) => b !== pad)) return null;
    return out.slice(0, out.length - pad);
  };
})();
const ciB64 = (s) => { const t = atob(String(s).replace(/\s+/g, '')); return Uint8Array.from(t, (c) => c.charCodeAt(0)); };
const ciHex = (u) => [...u].map((b) => b.toString(16).padStart(2, '0')).join('');
async function ciDec(alg, key, b64) {
  const data = ciB64(b64);
  if (alg === 2) return CI_SEED(key, data);
  if (alg === 1) { try { const k = await crypto.subtle.importKey('raw', key, 'AES-CBC', false, ['decrypt']); return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-CBC', iv: new Uint8Array(16) }, k, data)); } catch { return null; } }
  return null;
}

// ---------- 홈택스 보안메일과 표준 XML ----------
// 성공하면 TaxInvoice XML 글, 비밀번호가 틀리거나 형식이 다르면 null
async function ciOpenHometax(html, bizno) {
  const val = (id) => html.match(new RegExp(`id="${id}"\\s+value="([^"]+)"`))?.[1];
  const h = val('idCriHeader'); if (!h || !bizno) return null;
  const head = new TextDecoder('latin1').decode(ciB64(h).map((b) => b ^ 0x6b));
  const hv = (k) => head.match(new RegExp(`${k}:([^\\r\\n]*)`))?.[1]?.trim() || '';
  const alg = Number(hv('ContentEncryptionAlgorithm')), key = ciMd5(new TextEncoder().encode(bizno));
  const hk = await ciDec(alg, key, hv('HashKey'));
  if (!hk || new TextDecoder().decode(hk) !== ciHex(key)) return null;
  for (let i = 0; i < 10; i++) {
    const a = val(`idCriAttachContents${i}`); if (!a) break;
    const p = await ciDec(alg, key, a); if (!p) continue;
    let t = new TextDecoder().decode(p).trim();
    if (!t.startsWith('<')) { try { t = new TextDecoder().decode(ciB64(t)); } catch { continue; } }
    if (/<TaxInvoice[\s>]/.test(t)) return t;
  }
  return null;
}
const ciKids = (el, name) => [...(el?.children || [])].filter((c) => c.localName === name);
const ciKid = (el, ...path) => path.reduce((e, n) => (e ? ciKids(e, n)[0] : null), el);
const ciTx = (el) => (el?.textContent || '').trim();
const ciYmd = (s) => (/^\d{8}/.test(s || '') ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : '');
function ciParseXml(xml) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const r = doc.documentElement; if (!r || r.localName !== 'TaxInvoice') return null;
  const dc = ciKid(r, 'TaxInvoiceDocument'), st = ciKid(r, 'TaxInvoiceTradeSettlement'), sup = ciKid(st, 'InvoicerParty'), sm = ciKid(st, 'SpecifiedMonetarySummation');
  const lines = ciKids(r, 'TaxInvoiceTradeLineItem').map((l) => ciTx(ciKid(l, 'NameText'))).filter(Boolean);
  const num = (n) => { const v = Number(ciTx(ciKid(sm, n)).replace(/[^\d.-]/g, '')); return Number.isFinite(v) ? Math.round(v) : 0; };
  const out = { ano: ciTx(ciKid(dc, 'IssueID')), tc: ciTx(ciKid(dc, 'TypeCode')), date: ciYmd(ciTx(ciKid(dc, 'IssueDateTime'))), sup: ciTx(ciKid(sup, 'NameText')), supNo: ciTx(ciKid(sup, 'ID')),
    item: lines.length > 1 ? `${lines[0]} 외 ${lines.length - 1}건` : lines[0] || '', amt: num('ChargeTotalAmount'), tax: num('TaxTotalAmount'), tot: num('GrandTotalAmount') };
  if (!out.tot && (out.amt || out.tax)) out.tot = out.amt + out.tax;
  return out.ano && out.tot ? out : null;
}
const ciAno = (a) => (/^\d{24}$/.test(a || '') ? `${a.slice(0, 8)}-${a.slice(8, 16)}-${a.slice(16)}` : a || '');
const ciBiz = (s) => (/^\d{10}$/.test(s || '') ? `${s.slice(0, 3)}-${s.slice(3, 5)}-${s.slice(5)}` : s || '');

// ---------- 메일 훑기 ----------
// 제목 '(공급자->받는 곳)'에서 공급자 이름(홈택스 형식)
const ciSupOf = (m) => m.subject?.match(/\(([^()]*(?:\([^()]*\)[^()]*)*)->/)?.[1]?.trim() || m.from?.emailAddress?.name || '';
const ciIsInv = (m) => {
  const a = (m.from?.emailAddress?.address || '').toLowerCase();
  if (/@(universeinvest\.co\.kr|spaceinve\.com)$/.test(a)) return false; // 우리가 보낸 메일(보낸편지함, 답장)은 빼고
  return CI_VENDOR.test(a) || CI_SUBJ.test(m.subject || '') || CI_SUBJ.test(m.bodyPreview || '');
};
async function ciReadMail(box, m, bizno) {
  const root = CI_BOX[box].root, base = { box: [box], mid: { [box]: m.id }, web: { [box]: m.webLink || '' }, subj: m.subject || '', from: m.from?.emailAddress?.address || '', rcv: m.receivedDateTime || '' };
  const miss = { ...base, key: `m:${m.internetMessageId || m.id}`, ano: '', date: (m.receivedDateTime || '').slice(0, 10), sup: ciSupOf(m), supNo: '', item: '', amt: 0, tax: 0, tot: 0, need: true };
  if (!m.hasAttachments) return miss;
  try {
    const mp = `${root}/messages/${encodeURIComponent(m.id)}`;
    const atts = (await G.get(`${mp}/attachments?$select=id,name,contentType,size`)).value || [];
    for (const a of atts.filter((x) => /\.(html?|xml)$/i.test(x.name || '') && (x.size || 0) < 3e6)) {
      const t = await G.get(`${mp}/attachments/${encodeURIComponent(a.id)}/$value`, { type: 'text' });
      const xml = /idCriHeader/.test(t) ? await ciOpenHometax(t, bizno) : /<TaxInvoice[\s>]/.test(t) ? t : null;
      const p = xml && ciParseXml(xml);
      if (p) return { ...base, ...p, key: p.ano, need: false };
    }
  } catch { /* 첨부를 못 읽으면 금액 확인 필요로 둔다 */ }
  return miss;
}
async function ciListMail(box, since) {
  const out = [];
  let url = `${CI_BOX[box].root}/messages?$filter=${encodeURIComponent(`receivedDateTime ge ${since}`)}&$orderby=receivedDateTime asc&$top=100&$select=id,subject,from,receivedDateTime,hasAttachments,bodyPreview,webLink,internetMessageId`;
  for (let i = 0; url && i < 30; i++) { const r = await G.get(url); out.push(...(r.value || [])); url = r['@odata.nextLink'] || ''; }
  return out;
}
// 두 메일함을 훑어 새 세금계산서를 invoices.json에 더한다. 탁지원 계정에서만
async function ciScan(manual) {
  if (csRO() || CI.busy || !CS.loaded) return;
  CI.busy = true; CI.err = ''; ciPaintHead();
  const d0 = CS.f.inv.d, start = new Date(Date.now() - 120000).toISOString(), recs = [], last = {};
  try {
    for (const box of Object.keys(CI_BOX)) {
      let ms;
      try { ms = await ciListMail(box, d0.last?.[box] || CI_START); }
      catch (e) {
        if (box === 'tax' && [403, 404].includes(e.status)) { CI.tax = 'off'; continue; } // 공유 메일함 연결 전
        if (box === 'tax') { CI.tax = 'err'; continue; }
        throw e;
      }
      if (box === 'tax') CI.tax = 'ok';
      last[box] = start;
      const have = new Set([...(d0.items || []).flatMap((x) => [x.key, ...Object.values(x.mid || {})]), ...(d0.del || [])]);
      for (const m of ms.filter(ciIsInv)) {
        if (have.has(m.id) || have.has(`m:${m.internetMessageId || m.id}`)) continue;
        recs.push(await ciReadMail(box, m, d0.bizno));
      }
    }
    // 홈택스 메일인데 금액을 못 읽은 줄(사업자번호를 나중에 넣은 경우 등)은 다시 열어 본다
    for (const x of (d0.items || []).filter((y) => y.need && /hometax\.go\.kr$/i.test(y.from || ''))) {
      const box = (x.box || []).find((b) => x.mid?.[b] && (b !== 'tax' || CI.tax === 'ok')); if (!box) continue;
      const r = await ciReadMail(box, { id: x.mid[box], hasAttachments: true, subject: x.subj, from: { emailAddress: { address: x.from } }, receivedDateTime: x.rcv, webLink: x.web?.[box] }, d0.bizno);
      if (!r.need) recs.push({ ...r, old: x.key, box: x.box, mid: x.mid, web: x.web });
    }
    CI.at = Date.now(); CI.busy = false;
    const at = new Date().toISOString();
    if (recs.length || Object.keys(last).length) csAct('inv', (d) => ciMerge(d, recs, last, at), csOn() && csTab() === 'inv');
    if (manual) toast(recs.length ? `세금계산서 ${recs.length}건을 받았습니다` : '새 세금계산서 없음');
  } catch (e) { CI.err = e.message || '받지 못했습니다'; if (manual) toast(CI.err); }
  finally { CI.busy = false; ciPaintHead(); if (csOn() && csTab() === 'inv' && !(CS.f.inv.d.items || []).length && !csTyping()) csDraw(); }
}
// 다시 적용해도 같은 결과(저장 충돌 때 csAct가 다시 부름)
function ciMerge(d, recs, last, at) {
  d.items ||= []; d.del ||= []; d.last ||= {};
  for (const { old, ...r } of recs) {
    if (d.del.includes(r.key)) continue;
    if (old) {
      const y = d.items.find((z) => z.key === old); if (!y || !y.need) continue;
      const { st, due, paid, memo, id } = y; Object.assign(y, r, { st, due, paid, memo, id });
      const z = d.items.find((w) => w !== y && w.key === y.key); // 두 메일함에서 따로 들어온 같은 세금계산서는 한 줄로
      if (z) { for (const b of y.box) if (!z.box.includes(b)) z.box.push(b); z.mid = { ...y.mid, ...z.mid }; z.web = { ...y.web, ...z.web }; if (z.st === '미지급' && y.st !== '미지급') Object.assign(z, { st: y.st, due: y.due, paid: y.paid }); if (!z.memo) z.memo = y.memo; d.items = d.items.filter((w) => w !== y); }
      continue;
    }
    const x = d.items.find((y) => y.key === r.key);
    if (x) { for (const b of r.box) if (!x.box.includes(b)) x.box.push(b); Object.assign(x.mid, r.mid); Object.assign(x.web, r.web); continue; }
    d.items.push({ id: uid(), ...r, st: '미지급', due: '', paid: '', memo: '' });
  }
  for (const [b, t] of Object.entries(last)) if (!d.last[b] || t > d.last[b]) d.last[b] = t;
  d.at = at;
}
// 자금 메뉴를 열면 한 번(10분 안에 다시 열면 건너뜀)
function ciAuto() { if (!csRO() && CS.loaded && Date.now() - CI.at > 600000) ciScan(false); }

/* 2단계(2026-12-11 사용자 "세금계산서를 거래와 맞춰보거나 자금계획에 반영하는 거 함 해바").
   거래 짝: invoices.json 항목 tx(tx.json 거래 id). 짝 후보는 출금이 합계와 같고 날짜가 작성일자 10일 전부터 60일 뒤 사이인 거래, 거래처가 공급자와 비슷하면 앞으로.
     확정하면 지급 완료(지급일 = 거래일), 풀면 예정일이 있으면 지급 예정, 없으면 미지급. 예정일이 지났는데 짝이 없으면 '지급 지연'.
   증빙 확인: 은행 출금 3만 원 초과, 짝 세금계산서 없음, 급여, 세금과 공과, 4대보험, 자본금, 계좌 이체, 카드대금, 보증금, 출자가 아닌 거래(법인세법 제116조, 적격증빙 없으면 2% 가산세).
     tx.json 거래 noev(사유)로 끔.
   계획 연결: 항목 pid(plan.json items id, '-' = 연결 안 함). 연결된 계획 항목은 그 달 값을 세금계산서 합계로 바꾸고(cash.js csForecast),
     연결이 없고 지급 완료가 아닌 세금계산서는 화면 계산 때만 미지급금 줄로 더한다(ciWcVirt, plan.json wc에는 안 씀) */
const CI_NOEV = /급여|세금|공과|4대보험|원천|보증금|출자|자본금|이체|카드대금|국세|지방세|건강보험|국민연금|고용보험|산재보험/;
const ciLive = () => (CS.f.inv?.d?.items || []).filter((x) => !x.need && Number(x.tot) > 0);
const ciTxs = () => CS.f.tx?.d?.items || [];
const ciPlanOf = (x) => (x.pid && x.pid !== '-' ? (CS.f.plan.d?.items || []).find((p) => p.id === x.pid) || null : null);
const ciPayYm = (x) => csYm((x.st === '지급 완료' && x.paid) || x.due || x.date || today()); // 돈이 나가는 달
const ciDelay = (x) => x.st === '지급 예정' && x.due && x.due < today() && !x.tx;
const ciNm = (s) => String(s || '').replace(/\(주\)|㈜|주식회사|\(유\)|유한회사|사무소|\s|[(),.\-·]/g, '').toLowerCase();
function ciByTx() { const m = new Map(); for (const x of CS.f.inv?.d?.items || []) if (x.tx) m.set(x.tx, x); return m; }
function ciCands(x) {
  if (x.tx || x.need || !(Number(x.tot) > 0) || !x.date) return [];
  const used = ciByTx(), d0 = x.date, lo = csYmdAdd(d0, -10), hi = csYmdAdd(d0, 60), sn = ciNm(x.sup);
  return ciTxs().filter((t) => !t.pay && (t.out || 0) === Number(x.tot) && t.date >= lo && t.date <= hi && !used.has(t.id))
    .map((t) => { const dn = ciNm(`${t.desc || ''}${t.desc2 || ''}`); return { t, s: sn.length >= 2 && dn && (dn.includes(sn) || sn.includes(dn) || (sn.length >= 3 && dn.includes(sn.slice(0, 3)))) ? 1 : 0 }; })
    .sort((a, b) => b.s - a.s || Math.abs(diffDays(a.t.date, d0)) - Math.abs(diffDays(b.t.date, d0))).map((c) => c.t);
}
const csYmdAdd = (d, n) => { const t = new Date(`${d}T00:00:00`); t.setDate(t.getDate() + n); return ymd(t); };
// 거래 쪽: 증빙 확인이 필요한지
function ciNeedEv(t, by) {
  if (t.pay || t.src !== 'bank' || !((t.out || 0) > 30000) || t.noev || (by || ciByTx()).has(t.id)) return false;
  if (csCatType(t.cat) === '제외') return false;
  return !CI_NOEV.test(`${t.cat || ''} ${t.desc || ''} ${t.desc2 || ''}`);
}
function ciTxChip(t, by) {
  const x = by.get(t.id);
  if (x) return '<span class="chip line ci-tchip">세금계산서</span>';
  if (ciNeedEv(t, by)) return '<span class="chip amber ci-tchip">증빙 확인</span>';
  return '';
}
function ciTxDetHTML(t, by) {
  const x = by.get(t.id), ev = !x && ciNeedEv(t, by);
  if (!x && !ev && !t.noev) return '';
  const body = x ? `<dl><dt>세금계산서</dt><dd>${esc(x.sup || '')}, ${csWon(x.tot)}원</dd><dt>승인번호</dt><dd class="cs-n">${esc(ciAno(x.ano) || '없음')}</dd></dl><div class="ci-btns"><button type="button" class="btn sm" data-iunpair="${esc(x.id)}">짝 풀기</button></div>`
    : ev ? `<dl><dt>증빙</dt><dd>세금계산서 없음</dd></dl><div class="ci-btns"><button type="button" class="btn sm" data-noev="${esc(t.id)}">증빙 필요 없음</button></div>`
      : `<dl><dt>증빙 필요 없음</dt><dd>${esc(t.noev)}</dd></dl><div class="ci-btns"><button type="button" class="btn sm" data-noev-undo="${esc(t.id)}">되돌리기</button></div>`;
  return `<tr class="cs-adet" data-tdet="${esc(t.id)}"${CI.op.has(`t:${t.id}`) ? '' : ' hidden'}><td colspan="7"><div class="cs-adet-in">${body}</div></td></tr>`;
}
const ciEvCount = (L) => { const by = ciByTx(); return L.filter((t) => ciNeedEv(t, by)).length; };
// 계획 항목 제안: 금액이 같으면 3, 공급자와 품목 낱말이 항목 이름, 메모, 분류에 있으면 하나에 2(최대 4), 임차료와 관리비는 3
function ciPlanSug(x) {
  const words = `${x.sup || ''} ${x.item || ''}`.replace(/\(주\)|㈜|주식회사/g, ' ').split(/[\s(),·/]+/).filter((w) => w.length >= 2 && !/^(사무소|외|\d+건)$/.test(w));
  const txt = `${x.sup || ''} ${x.item || ''}`;
  let best = null, tie = false;
  for (const p of (CS.f.plan.d?.items || []).filter((q) => q.type !== '수입')) {
    const hay = `${p.name} ${p.memo || ''} ${p.cat || ''}`;
    let s = Number(p.amt) === Number(x.tot) ? 3 : 0;
    s += Math.min(4, words.filter((w) => hay.includes(w)).length * 2);
    if (/임대|임차|월세/.test(txt) && (p.cat === '임차료' || /임차|임대|월세/.test(p.name))) s += 3;
    if (/관리비/.test(txt) && (p.cat === '관리비' || /관리비/.test(p.name))) s += 3;
    if (s < 3) continue;
    if (!best || s > best.s) { best = { p, s }; tie = false; } else if (s === best.s) tie = true;
  }
  return best && !tie ? best.p : null;
}
/* cash.js csForecast가 쓰는 값. m: 계획 id → 달 → 세금계산서 금액, paid: 이번 달 거래로 이미 나간 연결 세금계산서 금액(거래 분류별).
   이번 달에 거래 짝까지 맞춘 세금계산서는 잔고에 이미 반영돼 계획 값 0, 그 거래 금액은 기존 '이미 오간 금액 빼기'에서 다시 빼지 않게 used로 넘긴다 */
function ciPlanMap() {
  const m = new Map(), paid = new Map(), ym0 = csThisYm(), txs = new Map(ciTxs().map((t) => [t.id, t]));
  for (const x of ciLive()) {
    const p = ciPlanOf(x); if (!p) continue;
    const ym = ciPayYm(x), t = x.tx ? txs.get(x.tx) : null, done = !!t && x.st === '지급 완료' && csYm(t.date) === ym0 && ym === ym0;
    const mm = m.get(p.id) || new Map(); mm.set(ym, (mm.get(ym) || 0) + (done ? 0 : Number(x.tot))); m.set(p.id, mm);
    if (done && csCatType(t.cat) === '지출') paid.set(t.cat, (paid.get(t.cat) || 0) + Number(x.tot));
  }
  return { m, paid };
}
// 계획 연결이 없고 지급 완료가 아닌 세금계산서 → 미지급금 줄(화면 계산용)
const ciWcVirt = () => ciLive().filter((x) => !ciPlanOf(x) && x.st !== '지급 완료').map((x) => ({ id: `inv:${x.id}`, inv: x.id, name: `세금계산서 미지급(${x.sup || '공급자'})`, type: '줄 돈', amt: Number(x.tot), due: x.due || '', memo: [x.item, ciAno(x.ano)].filter(Boolean).join(', ') }));
function ciLinkDl(x) {
  const ro = csRO(), out = [];
  if (!x.need) {
    const t = x.tx ? ciTxs().find((y) => y.id === x.tx) : null;
    if (x.tx) out.push(`<dt>거래</dt><dd><span class="ci-pick">${t ? `<span class="cs-n">${yymd(t.date)}</span> ${esc(t.desc || t.desc2 || '')} <span class="cs-n">${csWon(t.out)}</span>` : '연결된 거래가 지워짐'}${ro ? '' : `<button type="button" class="btn sm" data-iunpair="${esc(x.id)}">짝 풀기</button>`}</span></dd>`);
    else {
      const C = ciCands(x);
      out.push(`<dt>거래</dt><dd>${C.length ? C.slice(0, 5).map((c) => `<span class="ci-pick"><span class="cs-n">${yymd(c.date)}</span> ${esc(c.desc || c.desc2 || '')} <span class="cs-n">${csWon(c.out)}</span>${ro ? '' : `<button type="button" class="btn sm" data-ipair="${esc(x.id)}|${esc(c.id)}">${C.length === 1 ? '짝 확정' : '이 거래로'}</button>`}</span>`).join('') : '맞는 출금 없음'}</dd>`);
    }
  }
  const p = ciPlanOf(x), its = (CS.f.plan.d?.items || []).filter((q) => q.type !== '수입');
  let pv;
  if (p) pv = `<span class="ci-pick">${esc(p.name)}${ro ? '' : `<button type="button" class="btn sm" data-ipid="${esc(x.id)}|">연결 풀기</button>`}</span>`;
  else if (x.pid === '-') pv = `<span class="ci-pick">연결 안 함${ro ? '' : `<button type="button" class="btn sm" data-ipid="${esc(x.id)}|">되돌리기</button>`}</span>`;
  else {
    const s = x.need ? null : ciPlanSug(x);
    pv = ro ? (s ? `<span class="ci-sugt">제안 ${esc(s.name)}</span>` : '없음')
      : `<span class="ci-pick">${s ? `<span class="ci-sugt">제안 ${esc(s.name)}</span><button type="button" class="btn sm" data-ipid="${esc(x.id)}|${esc(s.id)}">연결</button>` : ''}<select class="select ci-psel" data-ipsel="${esc(x.id)}" aria-label="계획 항목"><option value="">${s ? '다른 항목' : '고르기'}</option>${its.map((q) => `<option value="${esc(q.id)}">${esc(q.name)}</option>`).join('')}<option value="-">연결 안 함</option></select></span>`;
  }
  out.push(`<dt>계획 항목</dt><dd>${pv}</dd>`);
  return out.join('');
}
const ciPairChip = (x) => {
  if (x.need || x.tx) return '';
  if (ciDelay(x)) return '<span class="chip red">지급 지연</span>';
  if (x.st === '지급 완료') return '';
  const n = ciCands(x).length;
  return n === 1 ? '<span class="chip ci-sug">짝 제안</span>' : n > 1 ? `<span class="chip ci-sug">짝 후보 ${n}</span>` : '';
};
function ciPair(id, txId) {
  const t = ciTxs().find((y) => y.id === txId); if (!t) return;
  csAct('inv', (d) => { const x = (d.items || []).find((y) => y.id === id); if (x) Object.assign(x, { tx: txId, st: '지급 완료', paid: t.date }); });
}
function ciUnpair(id) { csAct('inv', (d) => { const x = (d.items || []).find((y) => y.id === id); if (x) Object.assign(x, { tx: '', st: x.due ? '지급 예정' : '미지급', paid: '' }); }); }
function ciSetPid(id, pid) { csAct('inv', (d) => { const x = (d.items || []).find((y) => y.id === id); if (x) x.pid = pid; }); }
function ciNoEv(txId) {
  openSheet(`<h3>증빙 필요 없음</h3><form class="cs-form"><div class="field"><label>사유</label><input class="input" name="why" maxlength="120" required autocomplete="off"></div>
    <div class="cs-foot"><button type="button" class="btn" data-close>취소</button><button type="submit" class="btn primary">저장</button></div></form>`, (el, close) => {
    const f = el.querySelector('form'); csSheetGuard(el, close); f.why.focus();
    f.querySelector('[data-close]').onclick = () => close();
    f.addEventListener('submit', (e) => { e.preventDefault(); const why = f.why.value.trim(); if (!why) return; close(); csAct('tx', (d) => { const t = d.items.find((y) => y.id === txId); if (t) t.noev = why; }); });
  });
}

// ---------- 화면 ----------
const ciTot = (L) => L.reduce((s, x) => s + (Number(x.tot) || 0), 0);
const ciStChip = (x) => {
  if (x.st === '지급 완료') return `<span class="chip green">지급 완료</span>`;
  if (x.st === '지급 예정') return `<span class="chip blue">지급 예정${x.due ? ` ${yymd(x.due).slice(3)}` : ''}</span>`;
  return '<span class="chip line">미지급</span>';
};
function ciHeadMeta() {
  const d = CS.f.inv.d, bits = [];
  if (CI.busy) bits.push('받는 중…');
  else if (CI.err) bits.push(CI.err);
  else if (d.at) bits.push(`${csWhen(d.at)} 받음`);
  if (CI.tax === 'off') bits.push('tax@ 메일함 연결 전');
  else if (CI.tax === 'err') bits.push('tax@ 메일함 받지 못함');
  return bits.join(', ');
}
function ciPaintHead() { const m = $('#ci-meta'); if (m) m.textContent = ciHeadMeta(); const b = $('[data-ci-scan]'); if (b) b.disabled = CI.busy; }
function csInvHTML() {
  const d = CS.f.inv.d, L = [...(d.items || [])].sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.rcv || '').localeCompare(a.rcv || ''));
  const ym = csThisYm(), yr = ym.slice(0, 4), real = L.filter((x) => !x.need);
  const mon = real.filter((x) => (x.date || '').startsWith(ym)), year = real.filter((x) => (x.date || '').startsWith(yr)), unpaid = real.filter((x) => x.st !== '지급 완료'), need = L.filter((x) => x.need).length;
  const tiles = `<div class="tiles cs-tiles">${csTile('이번 달', csV(ciTot(mon)), 'blue', `${mon.length}건`)}${csTile('올해', csV(ciTot(year)), 'violet', `${year.length}건`)}${csTile('미지급', csV(ciTot(unpaid)), unpaid.length ? 'red' : 'green', `${unpaid.length}건`)}${need ? csTile('금액 확인 필요', `${need}<small>건</small>`, 'amber') : ''}</div>`;
  const amt = (x, k) => (x.need ? '' : `<span class="cs-n">${csWon(x[k])}</span>`);
  const rows = L.map((x) => `<tr class="row" data-irow="${esc(x.id)}" aria-expanded="${CI.op.has(x.id)}">${csTd('작성일자', `<span class="cs-n">${x.date ? yymd(x.date) : ''}</span>`)}${csTd('공급자', csFoldName(x.sup || '확인 필요'))}${csTd('품목', esc(x.item || ''))}${csTd('공급가액', amt(x, 'amt'))}${csTd('세액', amt(x, 'tax'))}${csTd('합계', x.need ? '<span class="cs-warn">금액 확인 필요</span>' : `<b class="cs-n">${csWon(x.tot)}</b>`)}${csTd('상태', `<span class="ci-chips">${ciStChip(x)}${ciPairChip(x)}</span>`)}${csTd('받은 곳', esc((x.box || []).map((b) => CI_BOX[b]?.name || b).join(', ')))}</tr>
      <tr class="cs-adet" data-idet="${esc(x.id)}"${CI.op.has(x.id) ? '' : ' hidden'}><td colspan="8"><div class="cs-adet-in"><dl>
        <dt>승인번호</dt><dd class="cs-n">${esc(ciAno(x.ano) || '없음')}</dd><dt>공급자 사업자번호</dt><dd class="cs-n">${esc(ciBiz(x.supNo) || '없음')}</dd>
        ${x.st === '지급 완료' && x.paid ? `<dt>지급일</dt><dd class="cs-n">${yymd(x.paid)}</dd>` : ''}${ciLinkDl(x)}<dt>메일</dt><dd>${esc(x.subj || '')}</dd><dt>메모</dt><dd>${esc(x.memo || '없음')}</dd></dl>
        <div class="ci-btns">${csRO() ? '' : Object.entries(x.web || {}).filter(([, u]) => /^https:\/\/outlook\.office(365)?\.com\//.test(u)).map(([b, u]) => `<a class="btn sm" href="${esc(u)}" target="_blank" rel="noopener">${Object.keys(x.web).length > 1 ? `${CI_BOX[b]?.name} ` : '메일 '}원문</a>`).join('')}<button type="button" class="btn sm" data-iedit="${esc(x.id)}">고치기</button></div></div></td></tr>`).join('');
  return `${tiles}<section class="card ci-card"><div class="card-head"><h2>세금계산서<span class="n">${L.length}</span></h2><span class="meta" id="ci-meta">${esc(ciHeadMeta())}</span><div class="act"><span class="cs-unit">단위: 원</span><button type="button" class="btn sm" data-ci-scan${CI.busy ? ' disabled' : ''}>${ico('refresh', 'sm')}새로 받기</button></div></div>
    ${L.length ? `<table class="tbl cs-tbl cs-fold ci-tbl"><thead><tr><th>작성일자</th><th>공급자</th><th>품목</th><th>공급가액</th><th>세액</th><th>합계</th><th class="chip-col">상태</th><th>받은 곳</th></tr></thead><tbody>${rows}</tbody></table>` : `<div class="empty">${CI.busy ? '받는 중…' : '받은 세금계산서 없음'}</div>`}</section>`;
}
function csInvEdit(id) {
  const x = (CS.f.inv.d.items || []).find((y) => y.id === id); if (!x) return;
  const mv = (v) => (v === '' || v == null ? '' : csWon(v));
  openSheet(`<h3>세금계산서 수정</h3><form class="cs-form">
    <div class="cs-pair"><div class="field"><label>공급자</label><input class="input" name="sup" value="${esc(x.sup || '')}" maxlength="60" required autocomplete="off"></div>
      <div class="field"><label>공급자 사업자번호</label><input class="input" name="supNo" value="${esc(ciBiz(x.supNo))}" maxlength="12" inputmode="numeric" autocomplete="off"></div></div>
    <div class="cs-pair"><div class="field"><label>작성일자</label><input class="input" type="date" name="date" value="${esc(x.date || '')}" required></div>
      <div class="field"><label>품목</label><input class="input" name="item" value="${esc(x.item || '')}" maxlength="80" autocomplete="off"></div></div>
    <div class="ci-three"><div class="field"><label>공급가액</label><input class="input cs-money" name="amt" value="${x.need && !x.amt ? '' : mv(x.amt)}" inputmode="numeric" autocomplete="off"></div>
      <div class="field"><label>세액</label><input class="input cs-money" name="tax" value="${x.need && !x.tax ? '' : mv(x.tax)}" inputmode="numeric" autocomplete="off"></div>
      <div class="field"><label>합계</label><input class="input cs-money" name="tot" value="${x.need && !x.tot ? '' : mv(x.tot)}" inputmode="numeric" placeholder="비우면 공급가액 + 세액" autocomplete="off"></div></div>
    <div class="cs-pair"><div class="field"><label>상태</label><select class="select" name="st">${CI_ST.map((t) => `<option ${t === (x.st || '미지급') ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="field" data-ci-dw><label data-ci-dl>${x.st === '지급 완료' ? '지급일' : '지급 예정일'}</label><input class="input" type="date" name="day" value="${esc((x.st === '지급 완료' ? x.paid : x.due) || '')}"></div></div>
    <div class="field"><label>승인번호</label><input class="input" name="ano" value="${esc(ciAno(x.ano))}" maxlength="30" autocomplete="off"></div>
    <div class="field"><label>메모</label><input class="input" name="memo" value="${esc(x.memo || '')}" maxlength="200" autocomplete="off"></div>
    <div class="cs-foot"><button type="button" class="btn ghost cs-del" data-del>삭제</button><button type="button" class="btn" data-close>취소</button><button type="submit" class="btn primary">저장</button></div></form>`, (el, close) => {
    const f = el.querySelector('form'); csMoneyInputs(f); csSheetGuard(el, close);
    const sync = () => { const s = f.st.value; el.querySelector('[data-ci-dw]').hidden = s === '미지급'; el.querySelector('[data-ci-dl]').textContent = s === '지급 완료' ? '지급일' : '지급 예정일'; };
    sync(); f.st.addEventListener('change', () => { if (f.st.value === '지급 완료' && !f.day.value) f.day.value = today(); sync(); });
    f.querySelector('[data-close]').onclick = () => close();
    f.querySelector('[data-del]').onclick = () => {
      if (!confirm(`${x.sup || '이'} 세금계산서를 지울까요? 같은 메일은 다시 받지 않습니다.`)) return;
      close(); csAct('inv', (d) => { d.items = (d.items || []).filter((y) => y.id !== x.id); d.del ||= []; if (!d.del.includes(x.key)) d.del.push(x.key); });
    };
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(f)), amt = csNum(v.amt), tax = csNum(v.tax), tot = v.tot.trim() ? csNum(v.tot) : amt + tax, day = fixYmd(v.day) || '';
      const ano = v.ano.replace(/\D/g, '') || x.ano || '';
      const rec = { sup: v.sup.trim(), supNo: v.supNo.replace(/\D/g, ''), date: fixYmd(v.date) || x.date, item: v.item.trim(), amt, tax, tot, need: !tot, st: v.st, due: v.st === '지급 예정' ? day : '', paid: v.st === '지급 완료' ? day : '', ano, memo: v.memo.trim() };
      close(); csAct('inv', (d) => { const y = (d.items || []).find((z) => z.id === x.id); if (y) Object.assign(y, rec); });
    });
  });
}

document.addEventListener('click', (e) => {
  if (!csOn() || !e.target.closest('#cs-root')) return;
  const t = e.target;
  if (t.closest('[data-ci-scan]')) { if (!csRO()) ciScan(true); return; }
  const ie = t.closest('[data-iedit]'); if (ie) { if (!csRO()) csInvEdit(ie.dataset.iedit); return; }
  if (t.closest('a[href]')) return;
  const ivg = t.closest('[data-ivgo]'); if (ivg) { CI.op.add(ivg.dataset.ivgo); location.hash = '#cash/inv'; return; }
  if (!csRO()) {
    const pr = t.closest('[data-ipair]'); if (pr) { const [a, b] = pr.dataset.ipair.split('|'); ciPair(a, b); return; }
    const up = t.closest('[data-iunpair]'); if (up) { ciUnpair(up.dataset.iunpair); return; }
    const pd = t.closest('[data-ipid]'); if (pd) { const [a, b] = pd.dataset.ipid.split('|'); ciSetPid(a, b); return; }
    const ne = t.closest('[data-noev]'); if (ne) { ciNoEv(ne.dataset.noev); return; }
    const nu = t.closest('[data-noev-undo]'); if (nu) { const id = nu.dataset.noevUndo; csAct('tx', (d) => { const x = d.items.find((y) => y.id === id); if (x) delete x.noev; }); return; }
  }
  if (t.closest('select,input,button,.ci-psel')) return;
  const tr = t.closest('[data-trow]'); if (tr) { const dt = document.querySelector(`[data-tdet="${CSS.escape(tr.dataset.trow)}"]`); if (dt) { dt.hidden = !dt.hidden; tr.setAttribute('aria-expanded', String(!dt.hidden)); CI.op[dt.hidden ? 'delete' : 'add'](`t:${tr.dataset.trow}`); } return; }
  const ir = t.closest('[data-irow]'); if (ir) { const dt = document.querySelector(`[data-idet="${CSS.escape(ir.dataset.irow)}"]`); if (dt) { dt.hidden = !dt.hidden; ir.setAttribute('aria-expanded', String(!dt.hidden)); CI.op[dt.hidden ? 'delete' : 'add'](ir.dataset.irow); } }
});
document.addEventListener('change', (e) => {
  if (!csOn() || csRO() || !e.target.matches?.('#cs-root [data-ipsel]')) return;
  if (e.target.value) ciSetPid(e.target.dataset.ipsel, e.target.value);
});
