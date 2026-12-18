/* 모회사 의견(2026-12-18): 모회사와 같이 쓰는 텔레그램 방에서 나온 회사 의견.
   수집과 정리는 00. 대시보드\parent-chat(매일 아침), 자료는 내 OneDrive data/parent_views.json(대표님 읽기 공유, CFG.shared).
   형식 {updated, chat, companies: [{name, aliases, views: [{date, who, points, msgs: [{id, who, at, text}]}]}]}, views는 최신순.
   딜과 맞추기는 화면이 이름으로 한다(pcoKeys, parent-chat 파이썬과 같은 규칙). 그래서 나중에 생긴 딜, 팩트시트에도 저절로 붙는다.
   파이프라인 딜 단독 화면은 '팩트시트' 다음, 팩트시트 단독 화면은 '투자 판단' 다음에 의견이 있을 때만 묶음을 넣는다(pcoSecs) */
const PCO_FILE = 'data/parent_views.json';
const PCO_TTL = 5 * 60 * 1000;
const pcoS = { at: 0, text: '', list: [], busy: null, cbs: new Set() };

// 이름 키: 소문자, (주) ㈜ 주식회사 (유) 유한회사를 지우고 빈칸과 - _ . , · 괄호 [] 를 지운 것. 괄호 앞, 괄호 안, 괄호 뺀 전체 셋(2글자 이상)
function pcoKeys(name) {
  const s = String(name || '').toLowerCase().replace(/\(주\)|㈜|주식회사|\(유\)|유한회사/g, '');
  const k = (v) => v.replace(/[\s\-_.,·()[\]（）]/g, '');
  const out = new Set([k(s.split(/[(（]/)[0]), k(s)]);
  for (const m of s.matchAll(/[(（]([^)）]*)[)）]/g)) out.add(k(m[1]));
  return [...out].filter((v) => v.length >= 2);
}

/* 읽기: 5분 안에는 받아 둔 것. 다 읽었는데 내용이 바뀌었으면 기다리던 cb를 부른다(그 화면이 다시 그림). 실패, 빈 파일, 깨진 파일은 조용히 없음 */
function pcoLoad(cb) {
  if (cb) pcoS.cbs.add(cb);
  if (pcoS.busy || Date.now() - pcoS.at < PCO_TTL) return pcoS.busy || Promise.resolve();
  pcoS.busy = (async () => {
    let text = '';
    try { text = (await STORE.readText(PCO_FILE)).text || ''; } catch { text = pcoS.text; }
    pcoS.at = Date.now();
    if (text === pcoS.text) return;
    pcoS.text = text;
    let list = [];
    try { const d = JSON.parse(text || '{}'); list = Array.isArray(d.companies) ? d.companies : []; } catch { list = []; }
    pcoS.list = list.filter((c) => c && c.name && Array.isArray(c.views) && c.views.length)
      .map((c) => ({ ...c, keys: new Set([c.name, ...(Array.isArray(c.aliases) ? c.aliases : [])].flatMap(pcoKeys)) }));
    const cbs = [...pcoS.cbs]; pcoS.cbs.clear();
    cbs.forEach((f) => { try { f(); } catch { /* 화면이 이미 바뀜 */ } });
  })().finally(() => { pcoS.busy = null; });
  return pcoS.busy;
}

// 이 이름(딜, 팩트시트 회사)에 맞는 의견, 최신순
function pcoFor(name) {
  const ks = pcoKeys(name); if (!ks.length || !pcoS.list.length) return [];
  const out = [];
  pcoS.list.forEach((c) => { if (ks.some((x) => c.keys.has(x))) c.views.forEach((v) => out.push({ ...v, co: c.name })); });
  return out.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}

// 묶음 목록에 '모회사 의견'을 after 묶음 다음에 넣는다(의견이 있을 때만)
function pcoSecs(secs, after, name) {
  if (!pcoFor(name).length) return secs;
  const i = secs.findIndex(([k]) => k === after);
  const out = secs.slice(); out.splice(i < 0 ? out.length : i + 1, 0, ['pco', '모회사 의견']);
  return out;
}

const pcoMD = (d) => { const m = String(d || '').match(/^\d{4}-(\d\d)-(\d\d)/); return m ? `${+m[1]}/${+m[2]}` : String(d || ''); };
const pcoHM = (t) => { const m = String(t || '').match(/^\d{4}-(\d\d)-(\d\d)[T ](\d\d:\d\d)/); return m ? `${+m[1]}/${+m[2]} ${m[3]}` : pcoMD(t); };

function pcoHtml(views) {
  if (!views || !views.length) return '';
  const cos = new Set(views.map((v) => v.co));
  const rows = views.map((v) => {
    const pts = (Array.isArray(v.points) ? v.points : []).filter(Boolean);
    const msgs = (Array.isArray(v.msgs) ? v.msgs : []).filter((m) => m && m.text);
    return `<li class="pco-it">
      <div class="pco-h"><span class="pco-d">${esc(pcoMD(v.date))}</span><b class="pco-who">${esc(v.who || '')}</b>${cos.size > 1 ? `<span class="pco-co">${esc(v.co)}</span>` : ''}</div>
      ${pts.length ? `<ul class="pco-pts">${pts.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
      ${msgs.length ? `<details class="pco-raw"><summary>원문</summary><div class="pco-msgs">${msgs.map((m) => `<div class="pco-m"><div class="pco-mh"><b>${esc(m.who || '')}</b><span>${esc(pcoHM(m.at))}</span></div><p>${esc(m.text)}</p></div>`).join('')}</div></details>` : ''}
    </li>`;
  }).join('');
  return `<div class="pco"><p class="pco-tag">개인 의견, 참고용</p><ul class="pco-list">${rows}</ul></div>`;
}
