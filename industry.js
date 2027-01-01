/* UNIVERSE WORKS — 사이드바 산업 리서치(#industry/<산업>/<화면>, 2026-12-22 사용자 "스페이스테크를 '산업 리서치' 뭐 이렇게 한 다음에 산업별로 좀 나눠놓으면",
   1순위 스페이스테크, 2순위 보안. "산업보고서(밸류체인, 서플라이체인), 주목할 만한 기업, 일주일에 한 번씩 업뎃")
   자료: data/industry/index.json(산업 목록과 순서), data/industry/<key>.json. 형식은 05. 딜소싱\03. 섹터 리서치\CONTRACT_industry.md.
   만드는 쪽은 리서치 담당(deal-sourcing), 주간 갱신과 올리기는 00. 대시보드\industry\ind_weekly.py(예약 매주 월). 폴더째 대표님 두 분 읽기 공유(graph.js CFG.shared.folders).
   이 화면은 읽기만. 묶음과 주소는 app.js(IND_HEAD, indGroups, indSub), 화면 키 ireport(산업보고서), ipick(주목 기업), inews(동향, 스페이스테크는 옛 동향 묶음).
   본문 마크다운은 spr.js srMd(제목, 문단, 표, 목록, 인용, 각주)와 spr.css .sr-doc를 그대로 씀. 목록과 펼친 칸은 ipo.css, 표는 sfund.css .uf-tbl */
const IN_DEF = [{ key: 'space', name: '스페이스테크', order: 1 }, { key: 'security', name: '보안', order: 2 }]; // index.json이 없을 때
const IN_TTL = 5 * 60 * 1000;
const inS = { list: null, listAt: 0, listLoading: null, d: {}, open: new Set(viewGet('in.rsn', [])), vc: {}, q: '', ls: '', ag: '', gp: '', nq: '', tag: '', host: null, focus: '' };

/* ---------- 자료 ---------- */
const inStr = (v) => (v == null || typeof v === 'object' ? '' : String(v).trim());
const inArr = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const inNum = (v) => { if (typeof v === 'number') return Number.isFinite(v) ? v : null; const s = inStr(v).replace(/,/g, ''); return s && Number.isFinite(+s) ? +s : null; };
const inUrl = (v) => (/^https?:\/\//.test(inStr(v)) ? inStr(v) : '');
const inNames = (v) => (Array.isArray(v) ? v.map((x) => (typeof x === 'object' && x ? inStr(x.name) : inStr(x))).filter(Boolean) : inStr(v) ? [inStr(v)] : []);
const inSrcs = (l) => inArr(l).map((s) => ({ title: inStr(s.title), org: inStr(s.org), date: inStr(s.date), url: inUrl(s.url) })).filter((s) => s.title || s.url);
const inDesc = (a, b) => (b || '').localeCompare(a || '');
// 산업 목록: index.json order 순(없으면 IN_DEF). app.js indOk, indCur가 부름
function indList() { return (inS.list || IN_DEF).slice().sort((a, b) => (a.order ?? 99) - (b.order ?? 99)); }
function inLoadList(force) {
  if (!force && inS.listAt && Date.now() - inS.listAt < IN_TTL) return Promise.resolve();
  inS.listLoading ||= (async () => {
    try {
      const r = await STORE.readText('data/industry/index.json');
      const raw = r.text ? JSON.parse(r.text) : null;
      const l = inArr(raw?.industries).map((x) => ({ key: inStr(x.key), name: inStr(x.name) || inStr(x.key), order: inNum(x.order), updated: inStr(x.updated), sub: inStr(x.sub), cos: (Array.isArray(x.cos) ? x.cos : []).filter((c) => Array.isArray(c) && inStr(c[0])).map((c) => [inStr(c[0]), inStr(c[1]), +c[2] || 0]) })).filter((x) => /^[\w-]+$/.test(x.key));
      if (l.length) inS.list = l;
    } catch { /* 목록을 못 읽으면 기본 두 산업 */ }
    inS.listAt = Date.now();
  })().finally(() => { inS.listLoading = null; });
  return inS.listLoading;
}
/* 산업 고르기(2027-01-01 사용자 "잘 보일 수 있게 보여놓아야"): PC는 검색창과 전체 산업 단추를 묶음 이름 옆에 늘 펼쳐 둠. 폰은 지금 산업 이름의 단추를 누르면 아래로 펼쳐짐(12/28까지는 PC도 단추 하나였음).
   산업은 묶음 뒤에 숨기지 않고 하나씩 따로(12/22 "그냥 다 따로"). 주요 분야(index.json sub)는 PC에서 마우스를 올리면, 폰에서는 이름 아래. 검색은 산업과 회사(index.json cos: 이름, 단계, 1 주목 2 밸류체인 3 관찰).
   app.js renderDeals가 부르고, 목록을 처음 읽어 산업이 늘었으면 다시 그림. 새 산업은 IN_GRP에 키를 더함(없으면 맨 끝 '그 밖') */
const IN_GRP = [['종합', ['lead']], ['우주와 방산', ['space', 'defense']], ['반도체와 AI', ['fabless', 'semi', 'ai_infra', 'ai', 'security', 'optics', 'quantum']], ['에너지와 조선', ['ess', 'power', 'dcpower', 'nuclear', 'ship']], ['로봇과 헬스케어', ['robot', 'dhealth']], ['소재', ['battery', 'material']], ['소비재', ['kbeauty', 'kfood']]];
const IN_ORD = IN_GRP.flatMap((g) => g[1]);
function indSegHtml(cur) {
  const l = indList(), at = (k) => l.find((x) => x.key === k);
  if (!inS.listAt) inLoadList().then(() => { if (route().startsWith('industry') && (indList().map((x) => x.key + x.name + (x.sub || '')).join() !== l.map((x) => x.key + x.name + (x.sub || '')).join() || !indOk(cur))) render(); });
  const gs = [...IN_GRP.map(([t, ks]) => [t, ks.map(at).filter(Boolean)]), ['그 밖', l.filter((x) => !IN_ORD.includes(x.key))]].filter((g) => g[1].length);
  const b = (x) => `<button type="button" data-dt="#industry/${esc(x.key)}" class="${x.key === cur ? 'on' : ''}"${x.key === cur ? ' aria-current="true"' : ''}${x.sub ? ` title="${esc(x.sub)}"` : ''}><b>${esc(x.name)}</b>${x.sub ? `<span>${esc(x.sub)}</span>` : ''}</button>`;
  return `<div class="in-ind"><button type="button" class="in-cur" aria-expanded="false" aria-controls="in-all" aria-label="산업 고르기, 지금 ${esc(at(cur)?.name || '')}"><span>산업</span><b>${esc(at(cur)?.name || '')}</b>${ico('right', 'sm')}</button>
    <div class="in-find"><span class="ipo-sic">${ico('search', 'sm')}</span><input class="input" id="in-find" type="search" placeholder="산업, 회사 검색" autocomplete="off" aria-label="산업, 회사 검색" aria-controls="in-hits"><div class="in-hits" id="in-hits" hidden></div></div>
    <div class="in-all" id="in-all">${gs.map(([t, xs]) => `<div role="group" aria-label="${esc(t)}"><h3>${esc(t)}</h3>${xs.map(b).join('')}</div>`).join('')}</div></div>`;
}
// 검색 결과: 산업(이름, 주요 분야) 먼저, 회사는 이름이 맞는 것, 분야가 맞는 것 순에 주목 기업 먼저 30곳까지
function inHitsHtml(q) {
  const n = (s) => String(s || '').toLowerCase().replace(/\s+/g, ''), k = n(q), l = indList();
  const ind = l.filter((x) => n(x.name + x.sub).includes(k));
  const cos = l.flatMap((x) => (x.cos || []).filter((c) => n(c[0]).includes(k) || n(c[1]).includes(k)).map((c) => ({ x, c, r: n(c[0]).startsWith(k) ? 0 : n(c[0]).includes(k) ? 1 : 2 }))).sort((a, b) => a.r - b.r || a.c[2] - b.c[2] || a.c[0].localeCompare(b.c[0], 'ko'));
  if (!ind.length && !cos.length) return '<p class="in-none" role="status">검색 결과 없음</p>';
  const row = (at, t, s) => `<button type="button" data-in-hit="${esc(at)}"><b>${esc(t)}</b><span>${esc(s)}</span></button>`;
  return `${ind.length ? `<h3>산업</h3>${ind.map((x) => row(x.key, x.name, x.sub || '')).join('')}` : ''}${cos.length ? `<h3>회사 ${cos.length}곳</h3>${cos.slice(0, 30).map(({ x, c }) => row(`${x.key}|${c[0]}|${c[1]}|${c[2]}`, c[0], [x.name, c[2] === 1 ? '주목 기업' : c[2] === 3 ? '관찰 기업' : '', inStg(c[1])].filter(Boolean).join(', '))).join('')}` : ''}`;
}
// 검색 결과 누르기: 산업은 그 산업, 주목 기업은 그 회사를 펼친 주목 기업, 밸류체인 업체는 그 단계를 펼친 산업보고서, 관찰 기업은 주목 기업 화면
async function inHitGo(v) {
  const [key, name, stage, kind] = v.split('|'); let to = `#industry/${key}`;
  if (kind === '1') to = indFocus(`ind:${key}:${name}`);
  else if (kind === '3') to = `#industry/${key}/ipick`;
  else if (kind) { await inLoad(key); const i = inS.d[key]?.data?.vc.findIndex((s) => s.stage === stage); if (i >= 0) inS.vc[key] = i; to = `#industry/${key}/ireport`; inS.toVc = i >= 0; }
  if (location.hash === to) render(); else location.hash = to;
}
function inFind() {
  const i = document.getElementById('in-find'), h = document.getElementById('in-hits'); if (!i || !h) return;
  const q = i.value.trim(); h.hidden = !q; h.innerHTML = q ? inHitsHtml(q) : '';
}
const inHitsHide = () => { const h = document.getElementById('in-hits'); if (h) h.hidden = true; };
// 폰의 산업 펼침과 접힘: 단추, 바깥 누르기, Esc, 지금 산업 다시 누르기. 다른 산업을 누르면 app.js가 주소를 옮기며 새로 그림. 검색칸은 늘 보임(12/28 사용자)
function indPan(open) {
  const p = document.getElementById('in-all'); if (!p) return;
  p.classList.toggle('open', open); document.querySelector('.in-cur')?.setAttribute('aria-expanded', String(open));
}
document.addEventListener('click', (ev) => {
  const p = document.getElementById('in-all'); if (!p) return;
  const h = ev.target.closest('[data-in-hit]'); if (h) { inHitsHide(); inHitGo(h.dataset.inHit); return; }
  if (ev.target.closest('.in-find')) { indPan(false); inFind(); return; }
  inHitsHide();
  if (ev.target.closest('.in-cur')) indPan(!p.classList.contains('open')); else if (!p.contains(ev.target) || ev.target.closest('.on')) indPan(false);
});
document.addEventListener('input', (ev) => { if (ev.target.id === 'in-find') inFind(); });
document.addEventListener('keydown', (ev) => {
  const p = document.getElementById('in-all'); if (!p) return;
  if (ev.key === 'Escape') { inHitsHide(); if (p.classList.contains('open')) { indPan(false); document.querySelector('.in-cur')?.focus(); } return; }
  if (ev.target.id !== 'in-find' || ev.isComposing) return;
  const first = document.querySelector('#in-hits:not([hidden]) button');
  if (ev.key === 'Enter' && first) { ev.preventDefault(); first.click(); } else if (ev.key === 'ArrowDown' && first) { ev.preventDefault(); first.focus(); }
});
// 주목 기업의 창업자(founder)와 상장 준비(ipo_prep) 칸을 '이유 보기' 한 줄 글로(형식은 CONTRACT_industry.md 「창업자와 상장 준비」). 값이 없으면 빈 글
const inKnown = (v) => { const t = inNames(v).join(', ') || inStr(v); return /^(확인 ?불가|null)$/.test(t) ? '' : t; };
function inFounder(f) {
  if (!f || typeof f !== 'object') return '';
  const age = inNum(f.age), fa = inNum(f.found_age);
  const who = [inKnown(f.name), age != null ? `${age}세` : ''].filter(Boolean).join(' ');
  return [[who, fa != null ? `${fa}세 창업` : '', f.tech === true ? '기술 창업자' : ''].filter(Boolean).join(', '), inKnown(f.bg)].filter(Boolean).join('. ');
}
function inPrep(p) {
  if (!p || typeof p !== 'object') return '';
  const st = inKnown(p.stage), tg = inKnown(p.target), ld = inKnown(p.lead); if (!st && !tg && !ld) return '';
  return [st, tg ? `목표 ${tg}` : '', ld ? `주관사 ${ld}` : '', inKnown(p.track), inStr(p.at) ? `${inDay(inStr(p.at))} 확인` : ''].filter(Boolean).join(', ');
}
function inNorm(raw, key) {
  const r = raw.report && typeof raw.report === 'object' ? raw.report : null, c = raw.chain && typeof raw.chain === 'object' ? raw.chain : {};
  const doc = r?.doc && typeof r.doc === 'object' ? r.doc : {};
  const picks = inArr(raw.picks).map((x) => ({
    name: inStr(x.name), listed: inStr(x.listed), ticker: inStr(x.ticker), stage: inStr(x.stage), group: inStr(x.group), why: inStr(x.why), numbers: inStr(x.numbers), angle: inStr(x.angle),
    risk: inStr(x.risk), score: inNum(x.score), ipo: inStr(x.ipo), factsheet: inStr(x.factsheet), round: inStr(x.round), roundAt: inStr(x.round_at), raised: inNum(x.raised_eok), fin: x.fin && typeof x.fin === 'object' && !Array.isArray(x.fin) ? x.fin : {}, founder: inFounder(x.founder), prep: inPrep(x.ipo_prep), added: inStr(x.added), changed: inStr(x.changed), sources: inSrcs(x.sources),
  })).filter((x) => x.name).sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || (a.score == null ? 0 : a.name.localeCompare(b.name, 'ko'))); // 점수가 없으면 자료에 적힌 순서(산업 순위의 연락 순서)
  const rv = raw.rivals && typeof raw.rivals === 'object' ? raw.rivals : null;
  const rivals = rv ? { title: inStr(rv.title), asof: inStr(rv.asof), basis: (Array.isArray(rv.basis) ? rv.basis : []).map(inStr).filter(Boolean),
    rows: inArr(rv.rows).map((x) => ({ name: inStr(x.name), listed: inStr(x.listed), level: inStr(x.level), areas: inNames(x.areas), what: inStr(x.what), why: inStr(x.why), note: inStr(x.note), sources: inSrcs(x.sources) })).filter((x) => x.name) } : null;
  const rk = raw.rank && typeof raw.rank === 'object' ? { asof: inStr(raw.rank.asof), note: inStr(raw.rank.note), rows: inArr(raw.rank.rows).map((x) => ({ no: inStr(x.no), name: inStr(x.name), tier: inStr(x.tier), item: inStr(x.item), group: inStr(x.group), why: inStr(x.why), con: inStr(x.con), exp: inNum(x.exp), vol: inNum(x.vol), p6: inNum(x.p6), p12: inNum(x.p12), up: inNum(x.up) })).filter((x) => x.name) } : null;
  return {
    rank: rk?.rows.length ? rk : null, rivals, groups: (Array.isArray(raw.groups) ? raw.groups : []).map(inStr).filter(Boolean), key, name: inStr(raw.name), updated: inStr(raw.updated), scope: inStr(raw.scope),
    report: r ? {
      title: inStr(r.title), asof: inStr(r.asof), version: inStr(r.version), summary: (Array.isArray(r.summary) ? r.summary : []).map(inStr).filter(Boolean), heads: (Array.isArray(r.heads) ? r.heads : []).map(inStr), // heads = 요약 문단마다 짧은 결론(ind_weekly.py heads)
     
      sections: inArr(r.sections).map((x, i) => ({ id: (inStr(x.id) || `s${i}`).replace(/[^\w-]/g, '') || `s${i}`, part: inStr(x.part), title: inStr(x.title), sub: inStr(x.sub), md: inStr(x.md), blocks: inArr(x.blocks) })).filter((x) => x.title || x.md),
      sources: inSrcs(r.sources), doc: { md: inStr(doc.md), pdf: inStr(doc.pdf), web: inUrl(doc.web_url), team: inStr(doc.team) },
    } : null,
    vc: inArr(c.valuechain).map((x) => ({ stage: inStr(x.stage), desc: inStr(x.desc), margin: inStr(x.margin), players: inArr(x.players).map((p) => ({ name: inStr(p.name), listed: inStr(p.listed), ticker: inStr(p.ticker), note: inStr(p.note) })).filter((p) => p.name) })).filter((x) => x.stage),
    supply: inArr(c.supply).map((x) => ({ tier: inStr(x.tier), item: inStr(x.item), korea: inNames(x.korea), global: inNames(x.global), dep: inStr(x.dependency) })).filter((x) => x.tier || x.item),
    segments: inArr(raw.segments).map((x) => ({ name: inStr(x.name), size: inNum(x.size_krw_eok), cagr: inNum(x.cagr), cagrT: inStr(x.cagr), asof: inStr(x.asof), source: inStr(x.source), note: inStr(x.note) })).filter((x) => x.name),
    picks, watch: inArr(raw.watch).map((x) => ({ name: inStr(x.name), why: inStr(x.why) })).filter((x) => x.name),
    news: inArr(raw.news).map((x) => ({ date: inStr(x.date), title: inStr(x.title), url: inUrl(x.url), source: inStr(x.source), tag: inStr(x.tag), company: inStr(x.company) })).filter((x) => x.title).sort((a, b) => inDesc(a.date, b.date)),
    changelog: inArr(raw.changelog).map((x) => ({ date: inStr(x.date), text: inStr(x.text) })).filter((x) => x.text).sort((a, b) => inDesc(a.date, b.date)),
  };
}
function inLoad(key, force) {
  const e = (inS.d[key] ||= { data: null, at: 0, loading: null, err: '' });
  if (!force && e.at && Date.now() - e.at < IN_TTL) return Promise.resolve(e);
  e.loading ||= (async () => {
    e.err = '';
    try {
      const r = await STORE.readText(`data/industry/${key}.json`);
      let raw = null;
      if (r.text) { try { raw = JSON.parse(r.text); } catch { throw new Error('산업 리서치 자료 형식이 올바르지 않습니다'); } }
      e.data = raw && typeof raw === 'object' ? inNorm(raw, key) : null;
    } catch (er) { e.err = er.message || '자료를 불러오지 못했습니다'; }
    e.at = Date.now();
    return e;
  })().finally(() => { e.loading = null; });
  return e.loading;
}

/* ---------- 공용 조각 ---------- */
const IN_NA = '<span class="muted">–</span>';
const inDay = (d) => (/^\d{4}-\d{2}-\d{2}/.test(d) ? yymd(d) : /^\d{4}-\d{2}$/.test(d) ? `${d.slice(2, 4)}.${d.slice(5, 7)}` : d);
const inCell = (v) => (v ? `<span class="rd-clamp">${esc(v)}</span>` : IN_NA);
const inKv = (k, v) => (v ? `<div class="ipo-kv"><div class="k">${k}</div><div class="v">${v}</div></div>` : '');
const inBox = (t, body) => (body ? `<section class="ipo-box"><div class="ipo-box-h">${t}</div><div class="ipo-box-b">${body}</div></section>` : '');
// 단계 이름: 자료의 '여덟 칸 밖(드론)' 같은 분류 말은 화면에서만 괄호 안 값으로. 주목 기업, 산업 순위, 핵심 기업 줄이 부름
const inStg = (s) => String(s || '').replace(/^여덟 칸 밖\((.+)\)$/, '$1');
const inChev = () => `<span class="ipo-chev" aria-hidden="true">${ico('right', 'sm')}</span>`;
const inTable = (heads, rows, cls = '') => `<div class="uf-tw"><table class="uf-tbl${cls}" style="--uf-n:${heads.length}"><thead><tr>${heads.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
const inSrcHtml = (l) => (l.length ? `<div class="uf-srcs">${l.map((s) => { const t = [s.title, s.org, inDay(s.date)].filter(Boolean).join(', ') || s.url; return s.url ? `<a class="uf-src" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" title="${esc(t)}">${esc(t)}</a>` : `<span class="uf-src">${esc(t)}</span>`; }).join('')}</div>` : '');
const inEok = (v) => (v == null ? '' : v >= 10000 ? `${(v / 10000).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}조` : `${v.toLocaleString('ko-KR', { maximumFractionDigits: 0 })}억`);
const inPct = (s) => (s.cagr != null ? `${s.cagr.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}%` : s.cagrT);
// 원문 자리: 웹 주소면 링크, 팀 파일함 경로면 공용 폴더 화면의 그 폴더로(파일 이름만 보임), 그 밖(개인 PC 경로)은 이름만
function inDocLink(p, label) {
  if (!p) return '';
  if (/^https?:\/\//.test(p)) return `<a class="btn ghost sm" href="${esc(p)}" target="_blank" rel="noopener noreferrer">${ico('ext', 'sm')}${esc(label)}</a>`;
  const n = p.replace(/\\/g, '/'), m = /스페이스인베스트먼트 - 문서\/(.+)\/[^/]+$/.exec(n) || /^(_웍스\/.+)\/[^/]+$/.exec(n);
  return m ? `<a class="btn ghost sm" href="#files/${esc(m[1])}" title="${esc(n.split('/').pop())}">${ico('file', 'sm')}${esc(label)}</a>` : '';
}
// 보고서 pdf는 팀 파일함. SharePoint 보기 화면으로(창을 먼저 열어 팝업 차단을 피함, exit.js exPdf와 같음)
async function inPdf(dir) {
  const w = window.open('', '_blank');
  try {
    const j = await G.get(`/drives/${CFG.teamDrive}/root:/${`${dir}/산업보고서.pdf`.split('/').map(encodeURIComponent).join('/')}:?$select=webUrl`);
    if (w) w.location = j.webUrl; else window.open(j.webUrl, '_blank', 'noopener');
  } catch (e) { if (w) w.close(); toast(e.status === 404 ? 'PDF를 찾지 못했습니다' : e.message); }
}
const inEmpty = (t) => `<section class="card"><div class="empty">${esc(t)}</div></section>`;
async function inMount(host, key, id, info, draw) {
  inS.host = host;
  host.innerHTML = `<div class="ipo-page in-page" id="${id}"><div class="empty">불러오는 중…</div></div>`;
  const e = await inLoad(key);
  if (inS.host !== host || !host.isConnected) return;
  const root = host.firstElementChild;
  if (e.err) { root.innerHTML = inEmpty(e.err); return; }
  root.innerHTML = draw(e.data);
  root.addEventListener('click', async (ev) => { // 새로고침(다시 그려도 단추가 살아 있게 root에서 받음)
    const rb = ev.target.closest('.in-ref'); if (!rb || rb.disabled) return;
    rb.disabled = true; await inLoad(key, true);
    if (inS.host === host && host.isConnected) { root.innerHTML = inS.d[key].err ? inEmpty(inS.d[key].err) : draw(inS.d[key].data); if (root.querySelector('[data-ir]')) irBind(root); }
  });
  return root;
}
const inTop = (sum, info, extra = '') => `<div class="ipo-top"><div class="ipo-sumrow">${sum}</div>${infoBtn(info)}${extra}<button class="btn ghost in-ref" type="button">${ico('refresh', 'sm')}<span>새로고침</span></button></div>`;

/* ---------- 산업보고서 ---------- */
// 밸류체인 지도: 단계마다 수익성과 대표 업체를 바로 보이고, 주목 기업은 파랗게. 단계를 누르면 아래에 주요 사업과 업체 비고(폰은 세로)
const inKey = (n) => n.replace(/\(.*?\)|\s/g, '');
function inVcHtml(d) {
  if (!d.vc.length) return '';
  const sel = inS.vc[d.key] ?? -1, st = d.vc[sel], pk = new Set(d.picks.map((x) => inKey(x.name)));
  const flow = d.vc.map((x, i) => `<button type="button" class="in-vc-st${i === sel ? ' on' : ''}" data-in-vc="${i}" aria-expanded="${i === sel}">
      <span class="in-vc-h">${esc(x.stage)}</span>
      <span class="in-vc-p">${x.players.map((p) => `<span${pk.has(inKey(p.name)) ? ' class="pk"' : ''}>${esc(p.name)}</span>`).join('')}</span></button>`).join('');
  const pane = st ? `<div class="in-vc-pane"><h3>${esc(st.stage)}</h3>${inKv('주요 사업', esc(st.desc))}${inKv('수익성', esc(st.margin))}
    ${st.players.length ? inTable(['업체', '상장', '비고'], st.players.map((p) => `<tr><td>${pk.has(inKey(p.name)) ? `<button type="button" class="in-lnk" data-in-pick="${esc(inKey(p.name))}">${esc(p.name)}</button>` : esc(p.name)}</td><td>${p.listed ? esc(p.listed) : IN_NA}</td><td>${p.note ? esc(p.note) : IN_NA}</td></tr>`), ' in-tbl-vc') : ''}</div>` : '';
  return `<div class="in-vc" role="group" aria-label="밸류체인 단계">${flow}</div>${pane}`;
}
// 세부 시장 막대: 이름이 '세계 …', '국내 …'로 나뉘면 두 묶음, 막대 길이는 묶음 안에서 견줌
function inBarHtml(d) {
  const l = d.segments.filter((x) => x.size != null).sort((a, b) => b.size - a.size); if (l.length < 2) return '';
  const g = [['세계', l.filter((x) => /^세계/.test(x.name))], ['국내', l.filter((x) => /^국내/.test(x.name))]].filter(([, v]) => v.length > 1);
  const sets = g.length === 2 ? g : [['', l]];
  const src = [...new Set(l.map((x) => x.source).filter(Boolean))].join(', ');
  return `<div class="in-bars${sets.length > 1 ? ' two' : ''}">${sets.map(([t, v]) => {
    const max = Math.max(...v.map((x) => x.size)), gr = v.some((x) => inPct(x));
    return `<div class="in-bar-g">${t ? `<h3>${t}</h3>` : ''}${v.map((x) => `<div class="in-bar${gr ? '' : ' nog'}"${x.note ? ` title="${esc(x.note)}"` : ''}><span class="in-bar-n">${esc(t ? x.name.slice(t.length).replace(/^\s+/, '') : x.name)}</span><span class="in-bar-t"><i style="width:${Math.max(1, x.size / max * 100).toFixed(1)}%"></i></span><span class="in-bar-v">${esc(inEok(x.size))}</span>${gr ? `<span class="in-bar-c">${inPct(x) ? `연 ${esc(inPct(x))}` : ''}</span>` : ''}</div>`).join('')}</div>`;
  }).join('')}</div>${src ? `<p class="in-bar-src">${esc([...new Set(l.map((x) => inDay(x.asof)).filter(Boolean))].join(', '))} 기준, ${esc(src)}</p>` : ''}`;
}
const inMd = (md) => { const t = md.replace(/^(#+\s*)\d+-\d+[.)]?\s*/gm, '$1'); return `<div class="sr-doc in-doc">${typeof srMd === 'function' ? srMd(t, {}) : `<p>${esc(t)}</p>`}</div>`; }; // 소제목 앞 '2-1.' 번호는 뗌
// 본문 장: 제목 앞 번호는 떼고, 위쪽에 이미 있는 요약과 주목 기업 탭에 있는 표는 빼고, 세부 시장 막대는 시장 규모 장에 넣음
function inParts(d, r) {
  const deep = r.sections.some((s) => s.blocks.length), ids = deep ? irPrep(r.sections) : {}; // 딥다이브판(blocks)은 indrep.js가 그림
  const parts = [], bar = deep ? '' : inBarHtml(d); let barIn = false, base = '';
  const ch = new Map(irChap(r.sections).map((c, i) => [r.sections[i], c])), v2 = r.sections.some((s) => s.part); // 2판: 묶음과 로마 숫자
  for (const s of r.sections) {
    const t = s.title.replace(/^\d+[.)]\s*/, '') || '본문';
    if (s.blocks.length) { const c = ch.get(s); parts.push([s.id, s.part ? c.title : t, irSection(s, ids), c]); continue; }
    if (s.id === 'picks' || t === '주목 기업') continue;
    if (s.id === 'summary' || t === '요약') { base = s.md.split(/\r?\n\s*\r?\n/)[0]; continue; } // 요약 장에서는 첫 덩어리(근거, 단위, 이해상충)만 '작성 기준'으로
    const mk = !barIn && bar && (s.id === 'market' || /시장 규모/.test(t)); if (mk) barIn = true;
    parts.push([s.id, t, `${mk ? bar : ''}${inMd(s.md)}`]);
  }
  if (bar && !barIn) parts.unshift(['seg', '세부 시장', bar]);
  if (!deep && d.supply.length && !r.sections.some((s) => /공급망/.test(s.title))) parts.push(['sup', '공급망', inTable(['구분', '품목', '국내', '해외', '의존과 병목'], d.supply.map((x) => `<tr><td>${x.tier ? esc(x.tier) : IN_NA}</td><td>${x.item ? esc(x.item) : IN_NA}</td><td>${x.korea.length ? esc(x.korea.join(', ')) : IN_NA}</td><td>${x.global.length ? esc(x.global.join(', ')) : IN_NA}</td><td>${x.dep ? esc(x.dep) : IN_NA}</td></tr>`))]);
  if (d.scope || base) parts.push(['base', '작성 기준', `${d.scope ? `<div class="sr-doc in-doc"><p>${esc(d.scope)}</p></div>` : ''}${base ? inMd(base) : ''}`]);
  if (r.sources.length) parts.push(['src', '출처', `<div class="in-srcs">${inSrcHtml(r.sources)}</div>`]);
  if (d.changelog.length) parts.push(['log', '갱신 기록', `<ul class="in-log">${d.changelog.map((x) => `<li><span class="in-log-d">${esc(inDay(x.date))}</span><span>${esc(x.text)}</span></li>`).join('')}</ul>`]);
  if (v2) parts.forEach((p) => { p[3] ||= { part: '부록', no: '' }; }); // 작성 기준, 출처, 갱신 기록은 부록 묶음에
  return parts;
}
/* 산업 순위표(2027-01-01 사용자 "글만 있고 그래프, 표 등이 없으니까"): 자료의 rank가 있는 산업(lead)만 핵심 요약과 주목 기업 대신 맨 위에. 줄을 누르면 근거, 반대 근거, 연락 후보 회사.
   막대는 수출 150%, 주가 50%에서 끝나고 넘는 값은 끝을 끊어 표시 */
const inRkP = (v, sign = true) => (v == null ? IN_NA : `${sign && v > 0 ? '+' : ''}${(Math.abs(v) >= 99.95 ? Math.round(v) : v.toFixed(1)).toLocaleString('ko-KR')}%`);
const inUd = (v) => (v == null ? '' : v > 0 ? ' fs-up' : v < 0 ? ' fs-dn' : '');
const inRkBar = (v, max, cls = '') => `<span class="in-rk-v${inUd(v)}">${inRkP(v)}</span><span class="in-rk-b${cls}${v != null && Math.abs(v) > max ? ' cut' : ''}" aria-hidden="true">${v == null ? '' : `<i class="${v < 0 ? 'dn' : 'up'}" style="width:${Math.min(100, Math.abs(v) / max * 100).toFixed(1)}%"></i>`}</span>`;
function inRankHtml(d) {
  const cos = (g) => (g ? d.picks.filter((p) => p.group === g) : []), fin = (p) => { const [a, b] = ['2025', '2024'].map((y) => (Array.isArray(p.fin[y]) ? p.fin[y] : [])); return { rev: a[0], g: a[0] && b[0] > 0 ? (a[0] / b[0] - 1) * 100 : null, m: a[0] && a[1] != null ? a[1] / a[0] * 100 : null }; };
  const row = (x, i) => {
    const l = cos(x.group), id = `in-rk-${i}`;
    return `<tr class="in-rk-r" data-in-rk="${i}"><td class="no">${esc(x.no)}</td><td class="nm"><button type="button" aria-expanded="false" aria-controls="${id}"><b>${esc(x.name)}</b>${x.item ? `<span>${esc(x.item)}</span>` : ''}</button></td><td class="tr"><span class="in-rk-t ${{ 우선: 'a', 별도: 'b', 보류: 'd' }[x.tier] || 'c'}">${esc(x.tier)}</span></td>
      <td class="ex"><div>${inRkBar(x.exp, 150)}</div></td><td class="sm${inUd(x.vol)}">${inRkP(x.vol)}</td><td class="p6"><div>${inRkBar(x.p6, 50)}</div></td><td class="sm${inUd(x.p12)}">${inRkP(x.p12)}</td><td class="sm">${inRkP(x.up, false)}</td><td class="sm">${l.length ? `${l.length}곳` : IN_NA}</td><td class="cv">${ico('right', 'sm')}</td></tr>
    <tr class="in-rk-d" id="${id}" hidden><td colspan="10"><dl class="in-rk-kv"><div class="mo"><dt>물량</dt><dd class="${inUd(x.vol).trim()}">${inRkP(x.vol)}</dd></div><div class="mo"><dt>주가 12개월</dt><dd class="${inUd(x.p12).trim()}">${inRkP(x.p12)}</dd></div><div class="mo"><dt>이익 증가 상장사</dt><dd>${inRkP(x.up, false)}</dd></div>
      ${x.why ? `<div><dt>근거</dt><dd>${esc(x.why)}</dd></div>` : ''}${x.con ? `<div><dt>반대 근거</dt><dd>${esc(x.con)}</dd></div>` : ''}</dl>
      ${l.length ? `<div class="in-rk-cos"><div class="h"><span>연락 후보</span><span>사업</span><span>25년 매출</span><span>증가율</span><span>영업이익률</span></div>${l.map((p) => { const f = fin(p); return `<button type="button" data-in-pick="${esc(inKey(p.name))}"><b>${esc(p.name)}</b><span class="w">${esc(inStg(p.stage))}</span><span data-l="매출">${f.rev != null ? `${Math.round(f.rev).toLocaleString('ko-KR')}억` : IN_NA}</span><span data-l="증가율">${inRkP(f.g)}</span><span data-l="이익률">${inRkP(f.m, false)}</span></button>`; }).join('')}</div>` : ''}</td></tr>`;
  };
  return `<section class="card in-rk"><div class="card-head"><h2>산업 순위</h2>${d.rank.asof ? `<span class="meta">${esc(d.rank.asof)}</span>` : ''}${d.picks.length ? `<button type="button" class="btn ghost sm act" data-in-pick="">연락 후보 ${d.picks.length}곳${ico('right', 'sm')}</button>` : ''}</div>
    <table class="in-rk-tb"><thead><tr><th scope="col" class="no">순위</th><th scope="col" class="nm">산업</th><th scope="col" class="tr">판정</th><th scope="col" class="ex">수출 3개월</th><th scope="col" class="sm">수출 물량</th><th scope="col" class="p6">주가 6개월</th><th scope="col" class="sm">주가 12개월</th><th scope="col" class="sm">이익 증가<br>상장사</th><th scope="col" class="sm">연락 후보</th><th class="cv"></th></tr></thead><tbody>${d.rank.rows.map(row).join('')}</tbody></table>
    ${d.rank.note ? `<p class="in-rk-n">${esc(d.rank.note)}</p>` : ''}</section>`;
}
function inReportHtml(d) {
  if (!d || (!d.report && !d.vc.length && !d.supply.length)) return inEmpty('자료 준비 중');
  const r = d.report || { title: '', asof: '', version: '', summary: [], sections: [], sources: [], doc: {} };
  const parts = inParts(d, r), top = d.picks.slice(0, 5);
  const docs = [inDocLink(r.doc.web, '웹에서 열기'), inDocLink(r.doc.pdf, 'PDF'), inDocLink(r.doc.md, 'MD')].filter(Boolean).join('')
    || (r.doc.team ? `<button type="button" class="btn ghost" data-in-pdf="${esc(r.doc.team)}">${ico('file', 'sm')}PDF 보기</button><a class="btn ghost" href="#files/${esc(r.doc.team)}">${ico('folder', 'sm')}원문 폴더</a>` : '');
  const day = r.asof || (/^\d{4}-\d{2}-\d{2}/.test(d.updated) ? d.updated : '');
  const toc = parts.map(([id, t, , c], i) => ({ id, t, no: c?.no && c.no !== '부록' ? c.no : '', part: c?.part || '', first: !!c?.part && c.part !== parts[i - 1]?.[3]?.part })), v2 = toc.some((x) => x.part);
  const pick = v2 ? `<select class="select in-tocs" aria-label="목차">${[...new Set(toc.map((x) => x.part))].map((g) => `<optgroup label="${esc(g)}">${toc.filter((x) => x.part === g).map((x) => `<option value="${esc(x.id)}">${x.no ? `${x.no}. ` : ''}${esc(x.t)}</option>`).join('')}</optgroup>`).join('')}</select>` : ''; // 폭이 좁으면 묶음 목차 대신 고르기 칸
  return `${d.rank ? inRankHtml(d) : `<div class="in-hero${top.length && r.summary.length ? '' : ' one'}">
      ${r.summary.length ? `<section class="card"><div class="card-head"><h2>핵심 요약</h2>${day ? `<span class="meta">${esc(inDay(day))} 기준</span>` : ''}</div><div class="in-sum">${r.summary.map((s, i) => accRow(`in:${d.key || indCur()}:${i}`, `<b>${esc((r.heads?.length === r.summary.length && r.heads[i]) || s.split(/(?<=[가-힣)])\.\s/)[0])}</b>`, `<p>${esc(s)}</p>`)).join('')}</div></section>` : ''}
      ${top.length ? `<section class="card"><div class="card-head"><h2>주목 기업</h2><button type="button" class="btn ghost sm act" data-in-pick="">${d.picks.length}곳 전체${ico('right', 'sm')}</button></div>
        <div class="in-top5">${top.map((x) => `<button type="button" data-in-pick="${esc(inKey(x.name))}"><b>${esc(x.name)}</b><span>${esc(inStg(x.stage))}</span><span>${esc(x.angle)}</span><em>${x.score != null ? esc(String(x.score)) : ''}</em></button>`).join('')}</div></section>` : ''}
    </div>`}
    ${d.vc.length ? `<section class="card in-vcard"><div class="card-head"><h2>밸류체인</h2>${d.picks.length ? '<span class="meta in-lg">주목 기업</span>' : ''}</div><div class="card-body" id="in-vcb">${inVcHtml(d)}</div></section>` : ''}
    <div class="in-rep">
      <nav class="in-toc${v2 ? ' v2' : ''}" aria-label="목차">${pick}<ol>${toc.map((x, i) => `${x.first ? `<li class="g">${esc(x.part)}</li>` : ''}<li><button type="button" data-in-go="${esc(x.id)}"${i ? '' : ' class="on"'}>${x.no ? `<i>${x.no}.</i>` : ''}${v2 ? `<span>${esc(x.t)}</span>` : esc(x.t)}</button></li>`).join('')}</ol>
        <div class="in-acts">${docs}${infoBtn('industry/report')}<button class="btn ghost in-ref" type="button">${ico('refresh', 'sm')}<span>새로고침</span></button></div></nav>
      <article class="card in-main">${parts.map(([id, t, body, c]) => `<section class="in-sec" id="in-${esc(id)}"><h2>${c?.no ? `${c.no}. ` : ''}${esc(t)}</h2>${body}</section>`).join('')}</article>
    </div>`;
}
// 보고서 사진: 팀 파일함 '_웍스/산업 리서치/<산업>/사진'에서 받아 blob 주소로(한 번 받은 것은 다시 안 받음)
const inPh = new Map();
function inPhoto(key, f) {
  const dir = inS.d[key]?.data?.report?.doc?.team; if (!dir) return Promise.reject(new Error('사진 자리 없음'));
  const p = `${dir}/사진/${f}`;
  if (!inPh.has(p)) { const q = G.get(`/drives/${CFG.teamDrive}/root:/${p.split('/').map(encodeURIComponent).join('/')}:/content`, { type: 'blob' }).then((b) => URL.createObjectURL(b)); q.catch(() => inPh.delete(p)); inPh.set(p, q); }
  return inPh.get(p);
}
async function renderIndReport(host, key) {
  irS.src = (f) => inPhoto(key, f);
  const root = await inMount(host, key, 'in-rep-root', 'industry/report', inReportHtml);
  if (!root) return;
  if (root.querySelector('[data-ir]')) irBind(root);
  if (inS.toVc) { inS.toVc = false; root.querySelector('#in-vcb')?.scrollIntoView({ block: 'center' }); }
  let hold = 0; // 목차를 눌러 내려가는 동안은 누른 장을 고른 채로
  const mark = (id) => root.querySelectorAll('[data-in-go]').forEach((b) => { const on = b.dataset.inGo === id; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); if (on) { const s = root.querySelector('.in-tocs'); if (s) s.value = id; } });
  const spy = () => {
    if (!root.isConnected) { document.removeEventListener('scroll', spy, true); return; }
    if (Date.now() < hold) return;
    const l = [...root.querySelectorAll('.in-sec')]; if (!l.length) return;
    mark((l.filter((s) => s.getBoundingClientRect().top < 200).pop() || l[0]).id.slice(3));
  };
  document.addEventListener('scroll', spy, { capture: true, passive: true });
  const go = (id) => { hold = Date.now() + 900; mark(id); root.querySelector(`#in-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  root.addEventListener('change', (ev) => { if (ev.target.matches('.in-tocs')) go(ev.target.value); });
  root.addEventListener('click', (ev) => {
    const g = ev.target.closest('[data-in-go]');
    if (g) { go(g.dataset.inGo); return; }
    const pf = ev.target.closest('[data-in-pdf]');
    if (pf) { inPdf(pf.dataset.inPdf); return; }
    const d = inS.d[key]?.data; if (!d) return;
    const p = ev.target.closest('[data-in-pick]');
    if (p) { const x = d.picks.find((y) => inKey(y.name) === p.dataset.inPick); location.hash = x ? indFocus(inRef(key, x)) : `#industry/${key}/ipick`; return; }
    const rk = ev.target.closest('[data-in-rk]');
    if (rk) { const x = rk.nextElementSibling; x.hidden = !x.hidden; rk.classList.toggle('on', !x.hidden); rk.querySelector('button').setAttribute('aria-expanded', String(!x.hidden)); return; }
    const v = ev.target.closest('[data-in-vc]');
    if (v) {
      const i = +v.dataset.inVc; inS.vc[key] = inS.vc[key] === i ? -1 : i;
      const b = root.querySelector('#in-vcb'), x = b?.querySelector('.in-vc')?.scrollLeft || 0; if (b) { b.innerHTML = inVcHtml(d); b.querySelector('.in-vc').scrollLeft = x; }
      root.querySelector(`[data-in-vc="${i}"]`)?.focus({ preventScroll: true });
    }
  });
}

/* ---------- 주목 기업 ---------- */
const IN_LS = [['', '전체'], ['un', '비상장'], ['li', '상장']];
const inLsOk = (x) => !inS.ls || (inS.ls === 'un' ? /비상장/.test(x.listed) : x.listed && !/비상장/.test(x.listed));
const inRef = (key, x) => `ind:${key}:${x.name}`;
/* 주목 기업 표와 펼친 칸은 팩트시트 양식(12/22 사용자 "팩트시트 양식으로 통일해주고, 주목기업은 팩트시트도 자동으로 만들어지게").
   열과 스타일은 팩트시트 목록(facts.js fsRow, facts.css .fs-cols) 그대로이고 요청 칸 자리에 투자 방식과 점수. 값은 팩트시트가 있으면 팩트시트, 없으면 picks의 fin, round, raised_eok.
   팩트시트 키: 자료의 factsheet → ind:<산업>:<이름> → 다른 화면에서 이미 만든 같은 이름 회사(fs_req.py pick_requests와 같은 이름 대조) 순. 요청은 ind_weekly.py 올리기와 fs_req.py가 자동으로 넣음 */
function indFsKey(ref, name, given) {
  if (typeof fqS !== 'object' || !fqS.at || fqS.err) return given && !/[\\/]|\.xlsx?$/i.test(given) ? given : ref;
  const it = fqS.out?.items || {}, has = (k) => !!k && (!!it[k] || fqS.req.some((r) => r.key === k));
  if (has(given)) return given;
  if (has(ref)) return ref;
  const n = fsNm(name), made = Object.keys(it).filter((k) => fsNm(it[k]?.name) === n).sort((a, b) => String(it[b].madeAt || '').localeCompare(String(it[a].madeAt || '')))[0];
  return made || fqS.req.find((r) => fsNm(r.name) === n)?.key || ref;
}
function inPickVals(key, x) {
  const ref = inRef(key, x), k = indFsKey(ref, x.name, x.factsheet), st = typeof fqState === 'function' && fqS.at && !fqS.err ? fqState(k) : null;
  let f = null; try { f = st?.fs ? fsFromReq(k, st.fs, x.name) : null; } catch { f = null; }
  const own = fsReqNums({ finList: [{ years: x.fin }] }), fsn = f ? fsReqNums(f) : null, n = own.r25 != null || !fsn ? own : fsn; // 표는 리서치 값(DART로 맞춘 것) 먼저, 없으면 팩트시트
  const round = x.round ? `${x.round}${/^\d{4}-\d{2}/.test(x.roundAt) ? ` (${x.roundAt.slice(2, 7).replace('-', '.')})` : ''}` : '';
  // 팩트시트가 투자 이력을 못 찾았는데 리서치에 라운드가 있으면 리서치 값(예: 솔탑, 11월 팩트시트 뒤에 난 투자 기사)
  const fst = f?.stage && !fsIsNA(f.stage) ? f.stage : '', blank = !fst || (!f.rounds?.length && round && !/^외부 투자/.test(x.round) && /없음|미확인|확인 ?필요|확인 ?불가/.test(fst));
  return { ...n, ref, k, st, has: !!st?.fs, stage: blank ? round || fst : fst, inv: !!(f?.rounds?.length || x.raised), total: x.raised != null ? x.raised : f?.total ?? null };
}
const IN_PHEAD = '<div class="ipo-head fs-cols in-pk"><div>No.</div><div>회사</div><div class="fs-c-by">투자 방식</div><div class="in-c-sc">점수</div><div class="fs-c-rev">최근 매출</div><div class="fs-c-opm">OPM</div><div class="fs-c-grow">매출 성장</div><div class="fs-c-stage">투자 단계</div><div class="fs-c-total">누적 투자</div><div></div></div>';
// 투자 단계는 짧게(12/22 사용자 "시리즈B 완료 이 정도만"), 자세한 말은 '이유 보기'와 팩트시트에
function inStageShort(x, v) {
  if (x.listed && !/비상장/.test(x.listed)) return `${x.listed.replace(/ ?상장사?$/, '')} 상장`;
  const r = String(x.round || v.stage || '').replace(/\([^)]*\)/g, '').trim();
  if (/외부 투자 확인 안/.test(r)) return '확인 안 됨';
  if (/외부 투자 없음/.test(r)) return '외부 투자 없음';
  const m = /^(시드|시리즈 ?[A-Z]\d?|프리 ?IPO|Pre-?IPO)/i.exec(r);
  return m ? `${m[1].replace(/^(프리 ?|Pre-?)IPO$/i, 'Pre-IPO').replace('시리즈 ', '시리즈')} 완료` : r.split(/[,.(]/)[0].trim();
}
function inPickRow(key, x, no) {
  const id = inRef(key, x), open = inS.open.has(id), v = inPickVals(key, x), stt = fsReqState(v.st), rv = inRival(inS.d[key]?.data, x.name), sc = x.score != null ? x.score.toLocaleString('ko-KR', { maximumFractionDigits: 1 }) : '';
  const fy = v.fy && v.fy !== '2025' && v.r25 != null ? v.fy : '', by = x.angle || '–', st = inStageShort(x, v);
  return `<div class="ipo-row${open ? ' open' : ''}" data-id="${esc(id)}" data-no="${no}">
    <div class="ipo-line fs-cols in-pk">
      <div class="fs-c-no">${no}</div>
      <div class="fs-c-name"><div class="fs-name-l"><a class="ipo-ttl fs-go" href="#facts/${encodeURIComponent(v.k)}" target="_blank" rel="noopener">${esc(x.name)}</a></div><div class="ipo-sub">${x.changed ? '<span class="rd-fs-tag in-new" title="이번 주 바뀐 점 있음">바뀜</span>' : ''}${rv ? `<span class="rd-fs-tag rd-coi" title="${esc(rv.why)}">${esc(rv.level)}</span>` : ''}${esc(inStg(x.stage))}</div>
        <dl class="fs-mg">${sc ? `<div><dt>점수</dt><dd>${sc}</dd></div>` : ''}<div><dt>${fy ? `${fy} ` : ''}매출</dt><dd>${fsEok(v.r25)}</dd></div>${st ? `<div class="st"><dd>${esc(st)}</dd></div>` : ''}</dl></div>
      <div class="fs-c-by">${esc(by)}</div>
      <div class="in-c-sc">${sc || '–'}</div>
      <div class="fs-c-rev">${fsEok(v.r25)}${fy ? `<span class="in-fy">${fy}</span>` : ''}</div>
      <div class="fs-c-opm">${fsOpm(v)}</div>
      <div class="fs-c-grow"><span class="${v.cagr > 0 ? 'fs-up' : v.cagr < 0 ? 'fs-dn' : ''}">${fsPct(v.cagr, true)}</span></div>
      <div class="fs-c-stage">${st ? esc(st) : '<span class="muted">–</span>'}${stt ? `<div class="ipo-sub">팩트시트 ${stt}</div>` : ''}</div>
      <div class="fs-c-total">${fsTotal(v.total)}</div>
      <div class="fs-c-chev"><button type="button" class="btn sm in-rsn-b${open ? ' on' : ''}" data-in-rsn aria-expanded="${open}">${open ? '접기' : '이유 보기'}</button></div>
    </div>${open ? inPickDetail(key, x, v) : ''}</div>`;
}
function inPipeHtml(key, x) {
  if (typeof pipeAdd !== 'function') return '';
  const ref = inRef(key, x);
  let has = false; try { has = typeof pipeHas === 'function' && !!pipeHas(ref); } catch { /* 모르면 올리기 버튼 */ }
  return has ? `<a class="ipo-a rd-pipe" href="#deals/pipeline" data-pp-ref="${esc(ref)}">${ico('done', 'sm')}파이프라인에 있음</a>`
    : `<button type="button" class="btn sm rd-pipe" data-in-pipe>${ico('plus', 'sm')}파이프라인에 올리기</button>`;
}
// '이유 보기': 주목 이유와 자세한 투자 단계, 위험만 짧게. 나머지는 줄을 누르면 새 창으로 뜨는 팩트시트에(12/22 사용자). 좁은 폭에서 줄에 안 보이는 값은 맨 위(.in-mo)
function inPickDetail(key, x, v = inPickVals(key, x)) {
  const full = [v.stage, x.round && !String(v.stage || '').includes(x.round) ? `리서치 표기 ${x.round}${x.roundAt ? ` ${x.roundAt}` : ''}` : ''].filter(Boolean).join(' / ');
  return `<div class="ipo-detail in-rsn"><div class="in-rsn-l">${inKv('주목 이유', esc(x.why))}<div class="in-mo">${inKv('투자 방식', esc(x.angle))}${inKv('OPM', fsOpm(v))}</div><div class="in-mo gr">${inKv('매출 성장', `<span class="${v.cagr > 0 ? 'fs-up' : v.cagr < 0 ? 'fs-dn' : ''}">${fsPct(v.cagr, true)}</span>`)}</div><div class="in-mo">${inKv('누적 투자', fsTotal(v.total))}</div>${inKv('투자 단계', full ? fsT(full) : '')}${inKv('창업자', esc(x.founder))}${inKv('상장 준비', esc(x.prep))}${inKv('숫자', esc(x.numbers))}${inKv('위험', esc(x.risk))}${inKv('상장 일정', esc(x.ipo))}${inKv('바뀐 점', esc(x.changed))}${inKv('출처', inSrcHtml(x.sources))}</div>
    <div class="in-pacts">${inPipeHtml(key, x)}</div></div>`;
}
const inAgs = (d) => { const m = new Map(); d.picks.forEach((x) => { if (x.angle) m.set(x.angle, (m.get(x.angle) || 0) + 1); }); return [...m].sort((p, q) => q[1] - p[1]).map(([k]) => k); };
// 구분(뷰티 브랜드, 향수, 용기 등): 자료의 groups 순서, 목록에 없는 구분은 뒤에. 회사가 있는 구분만
const inGps = (d) => { const m = new Map(d.groups.map((g) => [g, 0])); d.picks.forEach((x) => { if (x.group) m.set(x.group, (m.get(x.group) || 0) + 1); }); return [...m].filter(([, n]) => n); };
function inPicksBody(d) {
  if (!d || !d.picks.length) return '<div class="empty">자료 준비 중</div>';
  const q = inS.q.toLowerCase().replace(/\s+/g, '');
  const l = d.picks.filter((x) => inLsOk(x) && (!inS.gp || x.group === inS.gp) && (!inS.ag || x.angle === inS.ag) && (!q || [x.name, x.stage, x.group, x.why, x.angle, x.listed, x.round, x.founder, x.prep].join(' ').toLowerCase().replace(/\s+/g, '').includes(q)));
  return l.length ? IN_PHEAD + l.map((x, i) => inPickRow(d.key, x, i + 1)).join('') : '<div class="empty">조건에 맞는 회사가 없습니다.</div>';
}
function inPicksHtml(d) {
  if (!d || !d.picks.length) return inEmpty('자료 준비 중');
  const un = d.picks.filter((x) => /비상장/.test(x.listed)).length, ch = d.picks.filter((x) => x.changed).length;
  if (inS.ag && !inAgs(d).includes(inS.ag)) inS.ag = '';
  const gps = inGps(d); if (inS.gp && !gps.some(([g]) => g === inS.gp)) inS.gp = '';
  const sum = `<span>주목 <b>${d.picks.length}</b></span><span>비상장 <b>${un}</b></span>${ch ? `<span>이번 주 바뀜 <b>${ch}</b></span>` : ''}${/^\d{4}-\d{2}-\d{2}/.test(d.updated) ? `<span>${esc(inDay(d.updated))} 기준</span>` : ''}`;
  return `${inTop(sum, 'industry/picks')}
    <section class="card ipo-card"><div class="ipo-filter"><div class="ipo-search"><span class="ipo-sic">${ico('search', 'sm')}</span><input class="input" id="in-q" type="search" placeholder="회사, 분야, 이유로 검색" value="${esc(inS.q)}" autocomplete="off" aria-label="검색"></div>
    </div>
      <div class="ipo-filter rd-finf"><div class="rd-fing"><span class="rd-finl">투자 방식</span><div class="seg" role="group">${['', ...inAgs(d)].map((v) => `<button type="button" data-in-ag="${esc(v)}" class="${inS.ag === v ? 'on' : ''}" aria-pressed="${inS.ag === v}">${v ? esc(v) : '전체'}</button>`).join('')}</div></div>
        <div class="rd-fing"><span class="rd-finl">상장 여부</span><div class="seg" role="group">${IN_LS.map(([v, t]) => `<button type="button" data-in-ls="${v}" class="${inS.ls === v ? 'on' : ''}" aria-pressed="${inS.ls === v}">${t}</button>`).join('')}</div></div></div>
      ${gps.length > 1 ? `<div class="in-gps" role="group" aria-label="구분">${[['', 0], ...gps].map(([v, n]) => `<button type="button" data-in-gp="${esc(v)}" class="${inS.gp === v ? 'on' : ''}" aria-pressed="${inS.gp === v}">${v ? `${esc(v)} <span>${n}</span>` : '전체'}</button>`).join('')}</div>` : ''}
      <div class="ipo-body" id="in-pbody">${inPicksBody(d)}</div></section>
    ${d.watch.length ? `<section class="card in-watch"><div class="card-head"><h2>관찰</h2><span class="meta">${d.watch.length}곳</span></div><div class="card-body">${inTable(['회사', '관찰 이유'], d.watch.map((x) => `<tr><td>${esc(x.name)}</td><td>${x.why ? `<div class="in-wt" title="${esc(x.why)}">${esc(x.why)}</div>` : IN_NA}</td></tr>`), ' in-tbl-1')}</div></section>` : ''}`;
}
async function renderIndPicks(host, key) {
  const root = await inMount(host, key, 'in-pk-root', 'industry/picks', inPicksHtml);
  if (!root) return;
  root.classList.add('fs-page');
  const body = () => root.querySelector('#in-pbody'), data = () => inS.d[key]?.data;
  const redraw = () => { const b = body(); if (b) b.innerHTML = inPicksBody(data()); };
  root.addEventListener('input', (ev) => { if (ev.target.id === 'in-q') { inS.q = ev.target.value; redraw(); } });
  root.addEventListener('click', async (ev) => {
    const t = ev.target, ls = t.closest('[data-in-ls]');
    if (ls) { inS.ls = ls.dataset.inLs; root.querySelectorAll('[data-in-ls]').forEach((b) => { b.classList.toggle('on', b === ls); b.setAttribute('aria-pressed', b === ls); }); redraw(); return; }
    const gp = t.closest('[data-in-gp]');
    if (gp) { inS.gp = gp.dataset.inGp; root.querySelectorAll('[data-in-gp]').forEach((b) => { b.classList.toggle('on', b === gp); b.setAttribute('aria-pressed', b === gp); }); redraw(); return; }
    const ag = t.closest('[data-in-ag]');
    if (ag) { inS.ag = ag.dataset.inAg; root.querySelectorAll('[data-in-ag]').forEach((b) => { b.classList.toggle('on', b === ag); b.setAttribute('aria-pressed', b === ag); }); redraw(); return; }
    const pb = t.closest('[data-in-pipe]');
    if (pb) {
      const row = pb.closest('.ipo-row'), x = data()?.picks.find((p) => inRef(key, p) === row?.dataset.id); if (!x || pb.disabled) return;
      pb.disabled = true;
      const type = /바이아웃/.test(x.angle) ? '바이아웃' : /성장/.test(x.angle) ? 'Growth Cap' : /pre-?ipo/i.test(x.angle) ? 'Pre-IPO' : x.listed && !/비상장/.test(x.listed) ? '상장 딜' : '';
      try { await pipeAdd({ src: '산업 리서치', ref: inRef(key, x), name: x.name, type }); } catch (er) { toast(er?.message || '파이프라인에 올리지 못했습니다.'); }
      const n = document.createElement('template'); n.innerHTML = inPickRow(key, x, +row.dataset.no || 1); row.replaceWith(n.content.firstElementChild);
      return;
    }
    const wt = t.closest('.in-watch tr')?.querySelector('.in-wt'); if (wt) { wt.classList.toggle('on'); return; }
    const row = t.closest('[data-in-rsn]')?.closest('.ipo-row'); if (!row) return; // 줄은 링크(팩트시트 새 창), 펼침은 '이유 보기'만(12/22 사용자)
    const id = row.dataset.id, x = data()?.picks.find((p) => inRef(key, p) === id); if (!x) return;
    if (inS.open.has(id)) inS.open.delete(id); else inS.open.add(id);
    viewSet('in.rsn', inS.open);
    const n = document.createElement('template'); n.innerHTML = inPickRow(key, x, +row.dataset.no || 1); const nr = n.content.firstElementChild; row.replaceWith(nr);
    nr.querySelector('[data-in-rsn]')?.focus({ preventScroll: true });
  });
  if (typeof fqLoad === 'function' && !fqS.at) await fqLoad().then(() => { if (root.isConnected) redraw(); }).catch(() => {}); // 팩트시트 자료가 오면 표 값을 채움
  if (inS.focus) { const r = [...root.querySelectorAll('.ipo-row')].find((e) => e.dataset.id === inS.focus); inS.focus = ''; r?.scrollIntoView({ block: 'center' }); }
}
// 파이프라인 '원래 탭으로'(pipeline.js ppGoTab): ref ind:<산업>:<이름> → 그 산업 주목 기업에서 그 회사를 펼침
function indFocus(ref) {
  const m = /^ind:([\w-]+):(.+)$/.exec(String(ref || '')); if (!m) return '';
  Object.assign(inS, { q: '', ls: '', ag: '', gp: '', focus: ref }); inS.open.add(ref); viewSet('in.rsn', inS.open);
  ui.indKey = m[1]; viewSet('ind.key', m[1]);
  return `#industry/${m[1]}/ipick`;
}

/* ---------- 경쟁사(12/22): rivals 칸. 이름, 기준 문구, 근거는 전부 자료에서(저장소가 공개) ---------- */
const inRival = (d, name) => d?.rivals?.rows.find((r) => inKey(r.name) === inKey(name)) || null;
// 경쟁사로 본 근거를 짧은 구분 값으로(글 전체는 펼친 칸). inRivalsHtml이 부름
const inRvBy = (s) => (/대표님/.test(s) ? '대표님 지정' : /^증권신고서/.test(s) ? '증권신고서' : /^우리 판단/.test(s) ? '우리 판단' : '근거');
function inRivalsHtml(d) {
  const rv = d?.rivals; if (!rv || !rv.rows.length) return inEmpty('자료 준비 중');
  // 나누는 기준은 자료에 있어 읽은 뒤 화면 설명에 넣음
  TAB_INFO['industry/rivals'].rows = [...(rv.basis.length ? [[rv.title || '나누는 기준', rv.basis]] : []), ...IN_RV_INFO];
  const kr = rv.rows.filter((r) => r.listed !== '해외'), lv = [...new Set(kr.map((r) => r.level))];
  const sets = [...lv.map((k) => [k, kr.filter((r) => r.level === k)]), ['해외', rv.rows.filter((r) => r.listed === '해외')]].filter(([, l]) => l.length);
  const row = (r) => `<tr><td><b class="in-rv-n">${esc(r.name)}</b><span class="in-rv-s">${esc(r.listed)}</span></td><td class="in-rv-a">${esc(r.areas.join(', '))}</td><td class="in-rv-w"><span>${esc(r.what)}</span></td><td class="in-rv-y"><details><summary>${esc(inRvBy(r.why))}${inChev()}</summary><p>${esc(r.why)}</p>${inSrcHtml(r.sources)}</details></td><td class="in-rv-o${r.note ? '' : ' in-rv-x'}">${r.note ? esc(r.note) : IN_NA}</td></tr>`;
  const sum = sets.map(([k, l]) => `<span>${esc(k)} <b>${l.length}</b></span>`).join('') + (rv.asof ? `<span>${esc(inDay(rv.asof))} 기준</span>` : '');
  return `${inTop(sum, 'industry/rivals')}
    ${sets.map(([k, l]) => `<section class="card in-watch"><div class="card-head"><h2>${esc(k)}</h2><span class="meta">${l.length}곳</span></div><div class="card-body">${inTable(['회사', '겹치는 사업', '하는 일', '근거', '우리 쪽 상태'], l.map(row), ' in-tbl-rv')}</div></section>`).join('')}`;
}
async function renderIndRivals(host, key) { await inMount(host, key, 'in-rv-root', 'industry/rivals', inRivalsHtml); }

/* ---------- 동향(스페이스테크 밖 산업): news 칸 ---------- */
const IN_NHEAD = '<div class="ipo-head ipo-cols in-nw"><div>날짜</div><div>분류</div><div>제목</div><div>회사</div><div>출처</div></div>';
function inNewsBody(d) {
  if (!d || !d.news.length) return '<div class="empty">자료 준비 중</div>';
  const q = inS.nq.toLowerCase().replace(/\s+/g, '');
  const l = d.news.filter((x) => (!inS.tag || x.tag === inS.tag) && (!q || [x.title, x.company, x.source].join(' ').toLowerCase().replace(/\s+/g, '').includes(q)));
  if (!l.length) return '<div class="empty">조건에 맞는 소식이 없습니다.</div>';
  return IN_NHEAD + moreList(`in-nw-${d.key}`, l, (x) => `<div class="ipo-row in-nwr"><div class="ipo-line ipo-cols in-nw">
    <div class="in-nw-d">${x.date ? esc(inDay(x.date)) : IN_NA}</div><div class="rd-mh">${inCell(x.tag)}</div>
    <div class="ipo-c-name">${x.url ? `<a class="in-nw-t" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a>` : `<span class="in-nw-t">${esc(x.title)}</span>`}
      <div class="rd-pair"><span>${esc([x.tag, x.company, x.source].filter(Boolean).join(', '))}</span></div></div>
    <div class="rd-mh">${inCell(x.company)}</div><div class="rd-mh">${inCell(x.source)}</div></div></div>`, { sig: `${inS.tag}|${q}` });
}
function inNewsHtml(d) {
  if (!d || !d.news.length) return inEmpty('자료 준비 중');
  const tags = [...new Set(d.news.map((x) => x.tag).filter(Boolean))];
  if (inS.tag && !tags.includes(inS.tag)) inS.tag = '';
  const sum = `<span>최근 90일 <b>${d.news.length}</b></span>${/^\d{4}-\d{2}-\d{2}/.test(d.updated) ? `<span>${esc(inDay(d.updated))} 기준</span>` : ''}`;
  return `${inTop(sum, 'industry/news')}
    <section class="card ipo-card"><div class="ipo-filter"><div class="ipo-search"><span class="ipo-sic">${ico('search', 'sm')}</span><input class="input" id="in-nq" type="search" placeholder="제목, 회사로 검색" value="${esc(inS.nq)}" autocomplete="off" aria-label="검색"></div>
      ${tags.length > 1 ? `<div class="seg">${[['', '전체'], ...tags.map((t) => [t, t])].map(([v, t]) => `<button type="button" data-in-tag="${esc(v)}" class="${inS.tag === v ? 'on' : ''}" aria-pressed="${inS.tag === v}">${esc(t)}</button>`).join('')}</div>` : ''}</div>
      <div class="ipo-body" id="in-nbody">${inNewsBody(d)}</div></section>`;
}
async function renderIndNews(host, key) {
  const root = await inMount(host, key, 'in-nw-root', 'industry/news', inNewsHtml);
  if (!root) return;
  const redraw = () => { const b = root.querySelector('#in-nbody'); if (b) b.innerHTML = inNewsBody(inS.d[key]?.data); };
  root.addEventListener('input', (ev) => { if (ev.target.id === 'in-nq') { inS.nq = ev.target.value; redraw(); } });
  root.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-in-tag]'); if (!b) return;
    inS.tag = b.dataset.inTag; root.querySelectorAll('[data-in-tag]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); redraw();
  });
}

TAB_INFO['industry/report'] = {
  title: '산업보고서',
  asof: '자료 data/industry/<산업>.json(딜소싱 담당 조사, 매주 월요일 아침 갱신). 원문은 05. 딜소싱\\03. 섹터 리서치\\<산업>\\산업보고서',
  rows: [
    ['무엇인가', ['산업별 시장 규모와 성장 요인, 수요처, 부문별 수익성, 경쟁 구도를 도표와 함께 분석한 보고서입니다. 맨 위 줄은 핵심 요약입니다.']],
    ['어떻게 보나', [
      '문단마다 굵은 첫 문장이 결론이고 뒤가 근거입니다. 왼쪽 여백의 요지만 읽어도 흐름이 이어집니다.',
      '왼쪽 목차를 누르면 그 장으로 갑니다. 밸류체인은 단계를 누르면 주요 사업과 대표 업체가 아래에 펼쳐집니다.',
      'PDF 보기를 누르면 같은 내용을 인쇄용 보고서로 봅니다.',
      '도표에 마우스를 올리면 값이 나오고, 표로 보기를 누르면 숫자를 표로 봅니다. 본문의 도표 번호를 누르면 그 도표로 갑니다. 옅은 색 막대는 전망입니다.',
      '숫자는 출처와 기준 시점을 같이 적었고, 못 찾은 값은 확인 불가로 둡니다. 회사가 낸 숫자는 회사 주장으로 표시합니다.',
      '갱신 기록에 주마다 바뀐 것이 쌓입니다.',
    ]],
  ],
};
TAB_INFO['industry/picks'] = {
  title: '주목 기업',
  asof: '자료 data/industry/<산업>.json picks, watch(딜소싱 담당이 고름, 매주 월요일 갱신)',
  rows: [
    ['무엇인가', ['그 산업에서 우리 투자 방식(Pre-IPO, 시리즈B 이상 성장투자, 구주, 메자닌, 바이아웃)에 맞는 회사를 점수 높은 순으로 모은 것입니다. 관찰은 아직 점수를 매기지 않고 지켜보는 회사입니다.']],
    ['어떻게 보나', [
      '회사를 누르면 팩트시트가 새 창으로 열립니다. 이유 보기를 누르면 주목 이유, 자세한 투자 단계, 창업자, 상장 준비, 위험, 출처가 그 자리에 펼쳐집니다.',
      '필터에서 투자 방식과 상장 여부를 고릅니다. K뷰티는 검색 아래 줄에서 뷰티 브랜드, 향수, 용기 같은 구분으로도 고릅니다.',
      '매출과 누적 투자는 공시로 맞춰 본 리서치 값이고, 없으면 팩트시트 값입니다. 매출은 2025년 기준이고 다른 해면 연도를 붙입니다.',
      '주목 기업에 새로 오른 회사는 팩트시트가 자동으로 요청되고 매일 11:00, 16:00에 만들어집니다. 바뀜 표시는 이번 갱신에서 내용이 바뀐 회사입니다.',
      '파이프라인에 올리기를 누르면 출처 산업 리서치로 파이프라인에 올라갑니다.',
    ]],
  ],
};
const IN_RV_INFO = [['어떻게 보나', ['투자를 검토하기 전에 이해상충을 볼 회사 목록입니다. 근거를 누르면 자세한 내용과 출처가 펼쳐집니다.', '주목 기업에 같은 회사가 있으면 그 회사 줄에 겹침 표시가 붙습니다.']]];
TAB_INFO['industry/rivals'] = {
  title: '경쟁사',
  asof: '자료 data/industry/<산업>.json rivals(매주 월요일 갱신 때 같이 확인)',
  rows: IN_RV_INFO,
};
TAB_INFO['industry/news'] = {
  title: '동향',
  asof: '자료 data/industry/<산업>.json news(최근 90일, 매주 월요일 갱신)',
  rows: [['어떻게 보나', ['최신순입니다. 제목을 누르면 기사 원문이 새 창으로 열립니다. 분류 단추로 투자, M&A, 정책, 실적, 기술, 상장 소식만 골라 봅니다.']]],
};
