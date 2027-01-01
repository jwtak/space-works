/* SPACE WORKS 서비스워커: 앱 화면 파일만 캐시(오프라인에서도 열리게). 메일·일정·파일 같은 데이터는 캐시하지 않는다. */
const VERSION = 'works-1798813041';
const SHELL = ['./', 'index.html', 'style.css', 'mail.css', 'holidays.js', 'graph.js', 'app.js', 'mail.js', 'push.js', 'events.js', 'events.css', 'ipo.js', 'ipo.css', 'radar.js', 'radar.css', 'fsq.js', 'pipeline.js', 'pipeline.css', 'facts.js', 'fsx.js', 'facts.css', 'pco.js', 'pco.css', 'delist.js', 'lowpbr.js', 'delist.css', 'pe.js', 'pe.css', 'kmx.js', 'kmx.css', 'secondary.js', 'secondary.css', 'ffind.js', 'ffind.css', 'rules.js', 'rules.css', 'ac_engine.js', 'ac_fin_engine.js', 'ac_use_engine.js', 'ac_imp_engine.js', 'ac.js', 'ac_fin.js', 'ac_use.js', 'ac_imp.js', 'ac.css', 'ac_fin.css', 'ac_use.css', 'sector.js', 'sector.css', 'cond.js', 'cond.css', 'tgt.js', 'tgt.css', 'files.js', 'files.css', 'prep.js', 'prep.css', 'news.js', 'news.css', 'market.js', 'lock.js', 'market.css', 'ma.js', 'ma.css', 'exit.js', 'exit.css', 'vc.js', 'vc.css', 'lp.js', 'lp.css', 'gov.js', 'gov.css', 'policy.js', 'policy.css', 'macro.js', 'macro.css', 'valuation.js', 'valuation.css', 'valuation_sf.js', 'valuation_cfo.js', 'valuation_px.js', 'valuation_sf.css', 'valuation_cfo.css', 'valuation_fin.js', 'valuation_fin.css', 'valuation_dcf.js', 'valuation_dcf.css', 'valuation_v3_engine.js', 'valuation_v3.js', 'valuation_v3.css', 'valuation_ipo_engine.js', 'valuation_ipo_xlsx.js', 'valuation_ipo.js', 'valuation_ipo.css', 'valuation_ipodoc.js', 'valuation_ipodoc.css', 'feedback.js', 'feedback.css', 'guide.js', 'guide.css', 'mobile.css', 'round.js', 'round.css', 'si.js', 'si.css', 'cvc.js', 'cvc.css', 'fav.js', 'fav.css', 'filt.js', 'filt.css', 'space.js', 'space.css', 'fund.js', 'fund.css', 'sfund.js', 'sfund.css', 'spr.js', 'spr.css', 'indrep.js', 'indrep.css', 'industry.js', 'industry.css', 'cash.js', 'cashinv.js', 'cashxfer_engine.js', 'cashxfer.js', 'cashequip.js', 'cashcard.js', 'cash.css', 'seal.js', 'seal.css', 'room.js', 'contacts.js', 'contacts.css', 'room.css', 'logo.js', 'logo.css', 'comp.js', 'comp.css', 'mbrief.js', 'mbrief.css', 'home.js', 'home.css', 'heal.js', 'vendor/msal-browser.min.js', 'manifest.webmanifest', 'icons/icon-192.png'];

// index.html은 css·js를 '?v=<VERSION>'으로 부른다(배포 때 sw.js·index.html의 works-숫자를 같이 바꾼다). 캐시 열쇠도 같은 주소로
const vUrl = (u) => (/\.(css|js)$/.test(u) ? `${u}?v=${VERSION}` : u);
// 설치 때 이 버전 화면 파일을 서버에서 새로 받아 둔다(cache:'reload' — 브라우저 캐시를 건너뜀).
// 배포 직후 GitHub Pages가 아직 옛 파일을 섞어 주면 설치를 멈추고 다음 방문 때 다시 받는다:
// index.html에 이 버전 주소(?v=)가 없거나, 파일들의 Last-Modified(Pages는 배포 때 모든 파일을 같은 시각으로 올림)가 5분 넘게 벌어지면
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const got = await Promise.all(SHELL.map(async (u) => {
      const q = new Request(vUrl(u), { cache: 'reload' }), r = await fetch(q);
      if (!r.ok) throw new Error(`${u} ${r.status}`);
      return [q, r];
    }));
    const idx = got.find(([q]) => q.url.endsWith('/index.html'));
    if (idx && !(await idx[1].clone().text()).includes(`?v=${VERSION}`)) throw new Error('index.html이 아직 옛 버전');
    const t = got.map(([, r]) => Date.parse(r.headers.get('Last-Modified') || '')).filter(Number.isFinite);
    if (t.length === got.length && Math.max(...t) - Math.min(...t) > 300e3) throw new Error('옛 파일이 섞임');
    const c = await caches.open(VERSION);
    await Promise.all(got.map(([q, r]) => c.put(q, r)));
    await self.skipWaiting();
  })().catch(async (err) => { await caches.delete(VERSION).catch(() => {}); throw err; }));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== 'works-data' && k !== HP_CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
/* 홈페이지 미리보기: ./hp/… 요청은 팀 파일함 '_홈페이지 미리보기' 폴더의 빌드 결과를 Graph로 읽어 돌려준다.
   공개 주소 없이, 웍스에 로그인한 사람(팀 구성원)만 볼 수 있다. 빌드 주소의 '/__hp__/'는 여기서 실제 경로로 바꾼다. */
const HP = { drive: 'b!j-FPAIUPjU6AnBcIJNprMgAfPOR1jCVOvR6mVssjMWkyr34wYSj7Rp-_wJU9Subr', dir: '_홈페이지 미리보기', base: '/__hp__/' };
const HP_MIME = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', json: 'application/json', svg: 'image/svg+xml',
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif', gif: 'image/gif', ico: 'image/x-icon', woff2: 'font/woff2', woff: 'font/woff', txt: 'text/plain; charset=utf-8', xml: 'application/xml',
  mp4: 'video/mp4', webm: 'video/webm' };
const HP_TEXT = /^(text\/|image\/svg\+xml|application\/(json|xml))/; // '/__hp__/'를 바꿔 쓰는 형식(나머지는 그대로 흘려보냄)
const HP_CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'self'; base-uri 'self'; form-action 'none'";
// 2026-12-29: 쪽을 열 때마다 글꼴, CSS, 사진까지 파일함에서 다시 받아 1초쯤 걸리던 것. 이 기기에 담아 두고 바로 준다. 메뉴를 열면 다른 쪽도 미리 받아 누르는 즉시 넘어간다.
// _astro(이름에 해시)와 글꼴은 그대로 쓰고, 사진과 아이콘은 담아 둔 것을 먼저 준 뒤 뒤에서 새로 받아 다음 번에 바뀐다. 로그아웃하면 graph.js dcClear가 지움
const HP_CACHE = 'works-hp', HP_KEEP = /\.(css|woff2?|png|jpe?g|webp|avif|gif|svg|ico)$/i, HP_FIXED = /^(_astro|fonts)\//;
const hpFly = new Map(); // 지금 받는 중인 파일(주소 → 응답). 미리 받는 중에 누르면 새로 묻지 않고 그 응답을 기다린다
const hpIsPage = (rel) => !rel || rel.endsWith('/');
// 새로 받아 담는다. at: 받은 시각
function hpLoad(key) {
  if (hpFly.has(key)) return hpFly.get(key).then((r) => r.clone());
  const p = (async () => {
    const r = await hpServe(new Request(key));
    if (r.status !== 200) return r;
    const h = new Headers(r.headers); h.set('x-at', String(Date.now()));
    const out = new Response(await r.arrayBuffer(), { status: 200, headers: h });
    await caches.open(HP_CACHE).then((c) => c.put(key, out.clone())).catch(() => {});
    return out;
  })().finally(() => hpFly.delete(key));
  hpFly.set(key, p);
  return p.then((r) => r.clone());
}
// 이 쪽에 걸린 다른 쪽과 그 안의 사진을 미리 받는다. fresh: 메뉴를 새로 열었으면 담아 둔 쪽도 다시 받는다
async function hpAhead(html, self0, fresh) {
  const c = await caches.open(HP_CACHE), base = hpPath(), org = self.location.origin;
  const pick = (t, rx) => [...new Set([...t.matchAll(rx)].map((m) => m[1].split('#')[0]))].filter((u) => u.startsWith(base)).map((u) => org + u);
  const imgs = async (t) => { for (const k of pick(t, /<img[^>]*?\ssrc="([^"]+)"/g)) if (!(await c.match(k))) await hpLoad(k).catch(() => {}); };
  await Promise.all(pick(html, /<a[^>]*?\shref="([^"#]+)/g).filter((k) => k !== self0 && hpIsPage(k.slice((org + base).length))).map(async (k) => {
    const hit = await c.match(k);
    if (!fresh && hit && Date.now() - hit.headers.get('x-at') < HP_PAGE_MS) return;
    const r = await hpLoad(k).catch(() => null);
    if (r?.status === 200) await imgs(await r.text());
  }));
}
const HP_PAGE_MS = 600e3; // 쪽은 10분까지만 담아 둔 것을 쓴다
async function hpCached(e) {
  const url = new URL(e.request.url), rel = url.pathname.slice(hpPath().length), page = hpIsPage(rel);
  if ((!page && !HP_KEEP.test(rel)) || e.request.headers.has('Range')) return hpServe(e.request);
  const c = await caches.open(HP_CACHE).catch(() => null), key = url.origin + url.pathname;
  const hit = c && await c.match(key).catch(() => null);
  if (page) {
    // 홈페이지 안에서 누른 이동만 담아 둔 쪽을 준다. 웍스 메뉴로 열거나 새로 고치면 늘 새로 받는다(고친 글이 바로 보이게)
    const inside = !!e.request.referrer && new URL(e.request.referrer).pathname.startsWith(hpPath()) && e.request.cache !== 'no-cache' && e.request.cache !== 'reload';
    const r = inside && !hpFly.has(key) && hit && Date.now() - hit.headers.get('x-at') < HP_PAGE_MS ? hit : await hpLoad(key);
    if (r.status === 200) { const t = r.clone().text(); e.waitUntil(t.then((h) => hpAhead(h, key, !inside)).catch(() => {})); }
    return r;
  }
  if (!hit) return hpLoad(key);
  if (!HP_FIXED.test(rel) && Date.now() - (hit.headers.get('x-at') || 0) > HP_PAGE_MS) e.waitUntil(hpLoad(key).catch(() => {}));
  return hit;
}
let hpTok = null, hpTokReq = null; // { t, exp } — 웍스 화면이 넘겨준 Graph 토큰(메모리에만). hpTokReq: 진행 중인 토큰 요청(동시에 여러 파일을 읽어도 한 번만 묻는다)
self.addEventListener('message', (e) => { if (e.data?.type === 'token') hpTok = { t: e.data.token, exp: e.data.exp }; });
function hpToken(force) {
  if (!force && hpTok && hpTok.exp - 60000 > Date.now()) return Promise.resolve(hpTok.t);
  return (hpTokReq ||= (async () => {
    const wins = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter((c) => !new URL(c.url).pathname.startsWith(hpPath()));
    for (const c of wins) {
      const r = await new Promise((res) => { const ch = new MessageChannel(); ch.port1.onmessage = (ev) => res(ev.data); c.postMessage({ type: 'need-token', force: !!force }, [ch.port2]); setTimeout(() => res(null), 4000); });
      if (r?.token) { hpTok = { t: r.token, exp: r.exp }; return r.token; }
    }
    return null;
  })().finally(() => { hpTokReq = null; }));
}
const hpPath = () => new URL('./hp/', self.registration.scope).pathname;
async function hpServe(req) {
  const url = new URL(req.url);
  let rel = url.pathname.slice(hpPath().length);
  const txt = (s, status) => new Response(s, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  // 끝에 /가 없는 폴더 주소(확장자 없음)는 /를 붙여 다시 연다(그 안의 상대 경로 링크가 맞게 풀리도록)
  if (rel && !rel.endsWith('/') && !/\.[a-z0-9]+$/i.test(rel.split('/').pop())) { url.pathname += '/'; return Response.redirect(url.href, 302); }
  if (!rel || rel.endsWith('/')) rel += 'index.html';
  const ext = (/\.([a-z0-9]+)$/i.exec(rel) || [, ''])[1].toLowerCase(), type = HP_MIME[ext] || 'application/octet-stream', isText = HP_TEXT.test(type);
  const range = isText ? null : req.headers.get('Range'); // 글 형식은 바꿔 쓰므로 통째로 받는다
  let segs; try { segs = rel.split('/').map((s) => decodeURIComponent(s)); } catch { return txt('없는 페이지입니다.', 404); }
  const p = [HP.dir, ...segs].map(encodeURIComponent).join('/');
  const get = (tok, rg) => fetch(`https://graph.microsoft.com/v1.0/drives/${HP.drive}/root:/${p}:/content`, { headers: { Authorization: `Bearer ${tok}`, ...(rg ? { Range: rg } : {}) } });
  let r;
  try {
    let tok = await hpToken();
    if (!tok) return txt('웍스에 로그인한 뒤 다시 열어 주세요.', 401);
    r = await get(tok, range);
    if (r.status === 401) { hpTok = null; tok = await hpToken(true); if (!tok) return txt('웍스에 로그인한 뒤 다시 열어 주세요.', 401); r = await get(tok, range); } // 토큰이 막 만료됐으면 새로 받아 한 번만 다시
    if (r.status === 206 && !r.headers.get('Content-Range')) r = await get(tok); // 범위 정보를 못 읽으면 통째로
  } catch { return txt('불러오지 못했습니다. 네트워크를 확인해 주세요.', 502); }
  if (r.status === 416) return new Response(null, { status: 416, headers: r.headers.get('Content-Range') ? { 'Content-Range': r.headers.get('Content-Range') } : {} });
  if (!r.ok) return txt(r.status === 404 ? '없는 페이지입니다.' : `불러오지 못했습니다 (${r.status})`, r.status === 404 ? 404 : 502);
  const headers = { 'Content-Type': type, 'Content-Security-Policy': HP_CSP, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' };
  if (isText) {
    try { return new Response((await r.text()).split(HP.base).join(hpPath()), { headers }); } catch { return txt('불러오지 못했습니다. 네트워크를 확인해 주세요.', 502); }
  }
  headers['Accept-Ranges'] = 'bytes';
  if (r.status === 206) headers['Content-Range'] = r.headers.get('Content-Range');
  return new Response(r.body, { status: r.status === 206 ? 206 : 200, headers });
}

/* 폰 푸시(push.js·works-api): 본문 {t, title=보낸 사람, body=메일 제목, preview=본문 미리보기, id=메일 id}. 본문은 이 기기 키로만 풀린다
   Outlook 앱 알림처럼 제목 줄은 보낸 사람, 본문은 '메일 제목 • 미리보기' */
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'UNIVERSE WORKS', {
    body: [d.body, d.preview].filter(Boolean).join(' • '), tag: d.tag || d.id || d.t || 'works', icon: 'icons/icon-192.png', data: { id: d.id || '', go: typeof d.go === 'string' && /^#(seal(\/[A-Za-z0-9-]+)?|rq\/[a-z0-9-]{1,30})$/.test(d.go) ? d.go : '' },
  }));
});
// 알림을 누르면: 열린 웍스 창이 있으면 그 창에서 메일을 열고, 없으면 새로 연다(로그인을 거쳐도 push.js가 이어서 연다)
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const id = e.notification.data?.id || '', go = e.notification.data?.go || ''; // go: 전자서명 알림(#seal/<요청 번호>), 요청사항 알림(#rq/<화면>)
  e.waitUntil((async () => {
    const wins = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
      .filter((c) => c.frameType !== 'nested' && !new URL(c.url).pathname.startsWith(hpPath()));
    const w = wins.find((c) => c.focused) || wins[0];
    if (w) {
      await w.focus().catch(() => {});
      if (go) w.postMessage({ type: 'go', hash: go });
      else if (id) w.postMessage({ type: 'open-mail', id });
      return;
    }
    // 요청사항(#rq/<화면>)은 새 창에서 ?rq=1#<화면>으로(feedback.js가 요청사항 칸을 엶)
    await self.clients.openWindow(new URL(go.startsWith('#rq/') ? `./?rq=1#${go.slice(4)}` : go ? `./${go}` : id ? `./?mail=${encodeURIComponent(id)}#mail` : './', self.registration.scope).href);
  })());
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Graph·로그인 요청은 건드리지 않음
  if (url.pathname === hpPath().slice(0, -1)) { url.pathname += '/'; e.respondWith(Response.redirect(url.href, 302)); return; }
  if (url.pathname.startsWith(hpPath())) { e.respondWith(hpCached(e)); return; }
  // 페이지(index.html)는 서버 우선(3초 안에 안 오면 이 버전 캐시): 배포 직후 F5 한 번에 새 버전 주소(?v=)를 받는다
  if (e.request.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const r = await Promise.race([fetch(url.href, { cache: 'no-cache', credentials: 'same-origin' }), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 3000))]);
        if (r.redirected) return Response.redirect(r.url, 302); // 페이지 요청에는 따라간 응답을 그대로 못 돌려준다
        if (r.ok) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put('index.html', copy)).catch(() => {}); }
        return r;
      } catch {
        const c = await caches.open(VERSION).catch(() => null);
        return (c && ((await c.match('index.html')) || (await c.match('./')))) || (await caches.match('index.html', { ignoreSearch: true })) || fetch(e.request);
      }
    })());
    return;
  }
  // 화면 파일(css·js는 ?v=버전 주소): 이 버전 캐시에 있으면 바로(2026-11-15: 파일마다 서버에 묻느라 시작이 수 초 걸리던 것), 없으면 서버에서 받는다.
  // 이 버전 주소만 담는다(페이지와 서비스워커 버전이 다를 때 남의 버전 파일을 섞어 담지 않게).
  // 서버에서도 못 받으면 아무 캐시의 같은 파일, 그것도 없으면 한 번 더 받는다(2026-11-19: 빈 응답으로 app.js가 안 떠 화면이 비었음)
  const ver = url.searchParams.get('v');
  e.respondWith((async () => {
    let c = null;
    try { c = await caches.open(VERSION); const hit = await c.match(e.request); if (hit) return hit; } catch { c = null; }
    try {
      const r = await fetch(e.request, { cache: 'no-cache' });
      if (c && r.ok && (!ver || ver === VERSION)) c.put(e.request, r.clone()).catch(() => {});
      return r;
    } catch {
      return (await caches.match(e.request, { ignoreSearch: true }).catch(() => null)) || fetch(e.request, { cache: 'reload' });
    }
  })());
});
