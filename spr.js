/* UNIVERSE WORKS — 딜소싱 › 출자사업 › 스페이스 리포트(#deals/spr) (2026-12-06, 스페이스 리포트 기획 노트 2-1, 2-5)
   자료: data/space_report.json(09. 어드민\스페이스 리포트\도구\works_push.py가 초안 폴더를 묶어 올림. 초안이 없으면 견본).
   웍스 저장소가 공개라 초안 본문과 config.json(경쟁사, 제외 회사)은 코드에 넣지 않고 OneDrive 자료로만 읽는다. 파일은 대표님 두 분께만 읽기 공유.
   이 화면은 읽기만: 목록(글, 종류, 기준일, 검사, 승인), 펼치면 검사 차단·경고 줄, 링크드인 문안과 복사, 본문 미리보기(겹 창).
   승인 버튼은 없다. 승인은 도구\approve.py가 초안 폴더에 approved.json을 남기고, 다음 올리기 때 승인 칸에 보인다.
   본문은 이 파일의 srMd가 그린다(글자는 전부 esc, 링크는 http(s)만, 그림은 자료에 실린 data: 주소만).
   목록과 펼친 행은 ipo.css, 묶음 표시는 pe.css(.pe-gn), 새것만 spr.css. 접두어 sr */

const SR_FILE = 'data/space_report.json';
const SR_TTL = 5 * 60000;
const SR_KINDS = [['', '전체'], ['daily', '데일리'], ['monthly', '월간'], ['quarterly', '분기']];
const SR_KIND_L = { daily: '데일리', monthly: '월간', quarterly: '분기' };
const SR_FILE_L = { web: '홈페이지', linkedin: '링크드인', mail: '메일' };

const srS = (() => {
  const v = viewGet('spr', null) || {};
  return { kind: SR_KINDS.some(([k]) => k === v.kind) ? v.kind : '', data: null, at: 0, loading: null, host: null, err: '', open: new Set() };
})();
const srSave = () => viewSet('spr', { kind: srS.kind });

/* ---------- 자료 ---------- */
const srStr = (v) => (v == null || typeof v === 'object' ? '' : String(v));
const srArr = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const srImg = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([, u]) => /^data:image\/(svg\+xml|png|jpeg|webp);base64,/.test(srStr(u))));
function srNorm(raw) {
  const items = srArr(raw.items).filter((x) => srStr(x.name)).map((x) => {
    const c = x.check && typeof x.check === 'object' ? x.check : {};
    const hits = srArr(c.hits).map((h) => ({ lv: h.lv === '차단' ? '차단' : '경고', rule: srStr(h.rule), desc: srStr(h.desc), text: srStr(h.text), file: srStr(h.file) }));
    const files = srArr(c.files).map((f) => ({ file: srStr(f.file), kind: srStr(f.kind), block: Number(f.block) || 0, warn: Number(f.warn) || 0 }));
    const a = x.approved && typeof x.approved === 'object' ? x.approved : null;
    return {
      name: srStr(x.name), kind: SR_KIND_L[x.kind] ? x.kind : '', title: srStr(x.title) || srStr(x.name), date: srStr(x.date), summary: srStr(x.summary), src: srStr(x.src), updated: srStr(x.updated),
      md: srStr(x.md), img: srImg(x.img), linkedin: srStr(x.linkedin), linkedinPng: srImg({ p: x.linkedinPng }).p || '',
      status: srStr(c.status), head: (Array.isArray(c.head) ? c.head : []).map(srStr).filter(Boolean), memo: (Array.isArray(c.memo) ? c.memo : []).map(srStr).filter(Boolean), excluded: srStr(c.excluded),
      files, hits, block: files.reduce((s, f) => s + f.block, 0) || hits.filter((h) => h.lv === '차단').length, warn: files.reduce((s, f) => s + f.warn, 0) || hits.filter((h) => h.lv === '경고').length,
      checked: !!(files.length || srStr(c.status)), approved: a,
    };
  });
  return { generated: srStr(raw.generated), source: srStr(raw.source), items };
}
function srLoad(force) {
  if (!force && srS.at && Date.now() - srS.at < SR_TTL) return Promise.resolve();
  if (!srS.loading) {
    srS.loading = (async () => {
      let d;
      try { d = await STORE.readText(SR_FILE); } catch (e) { if (e.status === 404) { srS.data = null; srS.at = Date.now(); return; } throw e; }
      let raw = null;
      if (d.text) { try { raw = JSON.parse(d.text); } catch { throw new Error('스페이스 리포트 자료 형식이 올바르지 않습니다'); } }
      srS.data = raw && typeof raw === 'object' ? srNorm(raw) : null; srS.at = Date.now();
    })().finally(() => { srS.loading = null; });
  }
  return srS.loading;
}

/* ---------- 본문 그리기(마크다운 일부: 제목, 문단, 굵게, 링크, 목록, 표, 그림, 인용, 각주) ---------- */
function srInline(s, fn) {
  return esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[\^([^\]\s]+)\]/g, (m, k) => (fn.has(k) ? `<sup class="sr-fn">${esc(k)}</sup>` : m))
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
}
function srMd(md, img) {
  const body = md.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
  const lines = body.split(/\r?\n/), fn = new Map();
  const rest = lines.filter((l) => { const m = l.match(/^\[\^([^\]\s]+)\]:\s*(.*)$/); if (m) { fn.set(m[1], m[2]); return false; } return true; });
  const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  let html = '', para = [], i = 0;
  const flush = () => { if (para.length) { html += `<p>${srInline(para.join(' '), fn)}</p>`; para = []; } };
  while (i < rest.length) {
    const l = rest[i];
    if (!l.trim()) { flush(); i++; continue; }
    const h = l.match(/^(#{1,4})\s+(.*)$/);
    if (h) { flush(); const n = Math.min(h[1].length + 1, 5); html += `<h${n}>${srInline(h[2], fn)}</h${n}>`; i++; continue; }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(l)) { flush(); html += '<hr>'; i++; continue; }
    const im = l.match(/^!\[([^\]]*)\]\(\s*(\S+?)(?:\s+"([^"]*)")?\s*\)\s*$/);
    if (im) {
      flush();
      const u = img[im[2]];
      html += `<figure class="sr-fig">${u ? `<img src="${esc(u)}" alt="${esc(im[1])}" loading="lazy">` : `<div class="sr-noimg">${esc(im[1] || im[2])}</div>`}${im[3] ? `<figcaption>${srInline(im[3], fn)}</figcaption>` : ''}</figure>`;
      i++; continue;
    }
    if (/^\s*\|/.test(l) && /^\s*\|?\s*:?-{2,}/.test(rest[i + 1] || '')) {
      flush();
      const hd = cells(l), rows = [];
      i += 2;
      while (i < rest.length && /^\s*\|/.test(rest[i])) rows.push(cells(rest[i++]));
      html += `<div class="sr-tw"><table class="sr-tbl" style="--sr-n:${hd.length}"><thead><tr>${hd.map((c) => `<th scope="col">${srInline(c, fn)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${hd.map((_, k) => `<td>${srInline(r[k] || '', fn)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
      continue;
    }
    const li = l.match(/^\s*([-*]|\d+\.)\s+(.*)$/);
    if (li) {
      flush();
      const ol = /\d/.test(li[1]), items = [];
      while (i < rest.length) { const m = rest[i].match(/^\s*([-*]|\d+\.)\s+(.*)$/); if (!m) break; items.push(m[2]); i++; }
      html += `<${ol ? 'ol' : 'ul'}>${items.map((t) => `<li>${srInline(t, fn)}</li>`).join('')}</${ol ? 'ol' : 'ul'}>`;
      continue;
    }
    if (/^\s*>/.test(l)) {
      flush();
      const q = [];
      while (i < rest.length && /^\s*>/.test(rest[i])) q.push(rest[i++].replace(/^\s*>\s?/, ''));
      html += `<blockquote>${srInline(q.join(' '), fn)}</blockquote>`;
      continue;
    }
    para.push(l.trim()); i++;
  }
  flush();
  if (fn.size) html += `<ol class="sr-fns">${[...fn].map(([k, t]) => `<li value="${/^\d+$/.test(k) ? k : ''}">${srInline(t, fn)}</li>`).join('')}</ol>`;
  return html;
}

/* ---------- 목록 ---------- */
const SR_NA = '<span class="muted">–</span>';
const srDay = (d) => (/^\d{4}-\d{2}-\d{2}/.test(d) ? yymd(d) : d);
const srWhen = (t) => (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(t) ? `${yymd(t)} ${t.slice(11, 16)}` : srDay(t));
const srChev = () => `<span class="ipo-chev" aria-hidden="true">${ico('right', 'sm')}</span>`;
const srKv = (k, v) => (v ? `<div class="ipo-kv"><div class="k">${k}</div><div class="v">${v}</div></div>` : '');
const srBox = (t, body, cls = '') => (body ? `<section class="ipo-box"><div class="ipo-box-h">${t}</div><div class="ipo-box-b${cls}">${body}</div></section>` : '');
function srCheckTxt(x) {
  if (!x.checked) return SR_NA;
  if (x.block) return `<span class="sr-bad">차단 ${x.block}</span>${x.warn ? `<span class="sr-sub">경고 ${x.warn}</span>` : ''}`;
  return `통과${x.warn ? `<span class="sr-sub">경고 ${x.warn}</span>` : ''}`;
}
function srApprTxt(x, long) {
  const a = x.approved;
  if (!a) return long ? '승인 전, approve.py로 승인' : '<span class="muted">승인 전</span>';
  const by = srStr(a.approved_by || a.by), at = srStr(a.approved_at || a.at); // approve.py: approved_by, approved_at
  return `<span class="sr-ok">승인</span>${[by, at && srWhen(at)].filter(Boolean).length ? `<span class="sr-sub">${esc([by, at && srWhen(at)].filter(Boolean).join(', '))}</span>` : ''}`;
}
const SR_HEAD = '<div class="ipo-head ipo-cols sr-cols"><div>글</div><div>종류</div><div>기준일</div><div>검사</div><div>승인</div><div></div></div>';
function srRow(x) {
  const open = srS.open.has(x.name);
  return `<div class="ipo-row${open ? ' open' : ''}" data-id="${esc(x.name)}">
    <div class="ipo-line ipo-cols sr-cols">
      <div class="ipo-c-name"><button type="button" class="ipo-ttl" aria-expanded="${open}">${esc(x.title)}</button>${x.src === '견본' ? '<span class="rd-fs-tag sr-grey">견본</span>' : ''}
        <div class="rd-pair"><span>${esc(SR_KIND_L[x.kind] || '')}</span><span>${esc(srDay(x.date))}</span><span>${srCheckTxt(x)}</span></div></div>
      <div class="rd-mh">${esc(SR_KIND_L[x.kind] || '') || SR_NA}</div>
      <div class="rd-mh">${esc(srDay(x.date)) || SR_NA}</div>
      <div class="rd-mh">${srCheckTxt(x)}</div>
      <div class="rd-mh">${srApprTxt(x)}</div>
      <div class="ipo-c-st">${srChev()}</div>
    </div>${open ? srDetail(x) : ''}</div>`;
}
function srHits(x) {
  const hs = [...x.hits.filter((h) => h.lv === '차단'), ...x.hits.filter((h) => h.lv === '경고')];
  if (!hs.length) return x.checked ? '<div class="sr-none">걸린 표현 없음</div>' : '<div class="sr-none">검사 기록 없음</div>';
  const rows = hs.map((h) => `<tr class="${h.lv === '차단' ? 'sr-blk' : ''}"><td>${h.lv}</td><td>${esc(h.rule)}</td><td>${esc(h.desc)}</td><td>${esc(h.text)}</td><td>${esc(SR_FILE_L[x.files.find((f) => f.file === h.file)?.kind] || h.file)}</td></tr>`);
  return `<div class="sr-tw"><table class="sr-tbl sr-ck" style="--sr-n:5"><thead><tr><th scope="col">구분</th><th scope="col">규칙</th><th scope="col">내용</th><th scope="col">걸린 글</th><th scope="col">판</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}
function srDetail(x) {
  const memo = x.memo.length ? `<ul class="sr-memo">${x.memo.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : '';
  const li = x.linkedin ? `<div class="sr-li-act"><button type="button" class="btn sm" data-sr-copy="${esc(x.name)}">${ico('clip', 'sm')}문안 복사</button><span class="muted">${x.linkedin.length.toLocaleString('ko-KR')}자</span></div><div class="sr-li">${esc(x.linkedin)}</div>${x.linkedinPng ? `<img class="sr-li-img" src="${esc(x.linkedinPng)}" alt="링크드인 그림">` : ''}` : '';
  const info = `${srKv('글 이름', esc(x.name))}${srKv('자료', esc(x.src))}${srKv('만든 때', esc(srWhen(x.updated)))}${srKv('승인', srApprTxt(x, true))}${srKv('파이프라인 제외', esc(x.excluded))}${x.head.length ? srKv('검사 기록', x.head.map(esc).join('<br>')) : ''}`;
  return `<div class="ipo-detail"><div class="ipo-dhead">${x.summary ? `<p class="ipo-sum1">${esc(x.summary)}</p>` : '<p></p>'}<div class="ipo-acts"><button type="button" class="btn sm primary" data-sr-doc="${esc(x.name)}">${ico('file', 'sm')}본문 보기</button></div></div>
    <div class="ipo-pane sr-pane"><div class="ipo-stack">${srBox(`검사 <span class="muted">${x.block ? `차단 ${x.block}, ` : ''}경고 ${x.warn}</span>`, srHits(x) + memo, ' sr-tb')}
      <div class="ipo-two-col"><div class="ipo-stack">${srBox('링크드인', li || '<div class="sr-none">링크드인 문안 없음</div>')}</div><div class="ipo-stack">${srBox('초안', info)}</div></div></div></div></div>`;
}
function srDoc(x) {
  openSheet(`<div class="info-head"><h3>${esc(x.title)}</h3></div><div class="sr-docmeta">${esc([SR_KIND_L[x.kind], srDay(x.date), x.src].filter(Boolean).join(', '))}</div><article class="sr-doc">${srMd(x.md, x.img)}</article>`, null, 'wide sr-sheet');
}

function srList() { return (srS.data?.items || []).filter((x) => !srS.kind || x.kind === srS.kind); }
function srBody() {
  if (srS.err) return `<div class="empty">${esc(srS.err)}</div>`;
  if (!srS.data) return '<div class="empty">아직 올라온 스페이스 리포트 초안이 없습니다.</div>';
  const l = srList();
  return l.length ? SR_HEAD + l.map(srRow).join('') : '<div class="empty">이 종류의 초안이 없습니다.</div>';
}
function srSummary() { // 초안, 차단, 승인 전 수는 위 최신 초안 띠(srLead)에
  const d = srS.data; if (!d) return '';
  return `${/^\d{4}-\d{2}-\d{2}/.test(d.generated) ? `<span>${esc(srWhen(d.generated))} 갱신</span>` : ''}${d.source === '견본' ? '<span>견본</span>' : ''}`;
}
// 맨 위 띠(12/06): 가장 최근 초안 한 편과 그 상태, 본문 보기. 오른쪽은 승인 전, 차단 수
function srLead() {
  const all = srS.data?.items || []; if (!all.length) return '';
  const x = [...all].sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.updated || '').localeCompare(a.updated || ''))[0];
  const nb = all.filter((y) => y.block).length, na = all.filter((y) => !y.approved).length;
  const k = (l, v, cls = '') => `<div class="sp-k${cls}"><span class="l">${l}</span><b class="v">${v}</b></div>`;
  return `<section class="sr-lead"><div class="sr-lead-t"><div class="sr-lead-k">최신 초안</div><div class="sr-lead-h">${esc(x.title)}</div>
      <div class="sr-lead-m"><span>${esc(SR_KIND_L[x.kind] || '')}</span><span>${esc(srDay(x.date))}</span><span>${srCheckTxt(x)}</span><span>${srApprTxt(x)}</span></div></div>
    <div class="sp-kpis">${k('승인 전', na)}${k('차단', nb, nb ? ' bad' : '')}</div>
    <button type="button" class="btn primary" data-sr-doc="${esc(x.name)}">${ico('file', 'sm')}본문 보기</button></section>`;
}
function srKindHtml() {
  const n = (k) => (srS.data?.items || []).filter((x) => !k || x.kind === k).length;
  return `<div class="seg" role="tablist">${SR_KINDS.map(([k, l]) => `<button type="button" role="tab" data-sr-kind="${k}" class="${srS.kind === k ? 'on' : ''}" aria-selected="${srS.kind === k}">${l}${srS.data ? `<span class="pe-gn">${n(k)}</span>` : ''}</button>`).join('')}</div>`;
}
function srDraw() {
  const h = srS.host; if (!h || !h.isConnected) return;
  h.querySelector('#sr-lead').innerHTML = srLead();
  h.querySelector('#sr-kind').innerHTML = srKindHtml();
  h.querySelector('#sr-sum').innerHTML = srSummary();
  h.querySelector('#sr-body').innerHTML = srBody();
  srSave();
}
function srBind(root) {
  root.addEventListener('click', async (ev) => {
    const t = ev.target;
    const kb = t.closest('[data-sr-kind]');
    if (kb) { if (srS.kind !== kb.dataset.srKind) { srS.kind = kb.dataset.srKind; srDraw(); } return; }
    const find = (n) => srS.data?.items.find((x) => x.name === n);
    const cp = t.closest('[data-sr-copy]');
    if (cp) { const x = find(cp.dataset.srCopy); if (!x) return; try { await navigator.clipboard.writeText(x.linkedin); toast('링크드인 문안을 복사했습니다'); } catch { toast('복사하지 못했습니다'); } return; }
    const dc = t.closest('[data-sr-doc]');
    if (dc) { const x = find(dc.dataset.srDoc); if (x) srDoc(x); return; }
    if (t.closest('#sr-ref')) { srLoad(true).then(srDraw).catch((e) => toast(e.message)); return; }
    if (t.closest('a, input, select, button:not(.ipo-ttl), .ipo-detail')) return;
    const row = t.closest('.ipo-row'); if (!row) return;
    const x = find(row.dataset.id); if (!x) return;
    const kbd = row.contains(document.activeElement) && document.activeElement.matches('.ipo-ttl');
    if (srS.open.has(x.name)) srS.open.delete(x.name); else srS.open.add(x.name);
    row.outerHTML = srRow(x);
    if (kbd) [...root.querySelectorAll('.ipo-row')].find((r) => r.dataset.id === x.name)?.querySelector('.ipo-ttl')?.focus({ preventScroll: true });
  });
}

async function renderSpr(host) {
  srS.host = host; srS.err = '';
  host.innerHTML = `<div class="ipo-page rd-page sr-page" id="sr-root">
    <div id="sr-lead"></div>
    <div class="ipo-top"><div class="pe-grp" id="sr-kind">${srKindHtml()}</div><div class="ipo-sumrow" id="sr-sum"></div>${infoBtn('deals/spr')}
      <button class="btn ghost" type="button" id="sr-ref">${ico('refresh', 'sm')}새로고침</button></div>
    <section class="card ipo-card"><div class="ipo-body" id="sr-body"><div class="empty">불러오는 중…</div></div></section></div>`;
  srBind(host.querySelector('#sr-root'));
  try { await srLoad(); } catch (e) { srS.err = e.message; }
  if (srS.host === host && host.isConnected) srDraw();
}

TAB_INFO['deals/spr'] = {
  title: '스페이스 리포트',
  asof: '초안 09. 어드민\\스페이스 리포트\\초안, 기준 같은 폴더 스페이스 리포트 기획 노트',
  rows: [
    ['무엇인가', [
      '스페이스 리포트 데일리, 월간, 분기 초안을 검수하는 화면입니다. 생성기가 만든 초안을 올리면 여기에 보입니다.',
      '초안이 아직 없으면 견본 세 편이 보이고 견본 표시가 붙습니다.',
    ]],
    ['검사', [
      '검사는 규정 점검 기준의 금지 표현 검사기 결과입니다. 차단이 하나라도 있으면 게시할 수 없고, 경고는 사람이 읽고 판단합니다.',
      '펼치면 걸린 규칙, 걸린 글, 홈페이지판인지 링크드인판인지가 나옵니다. 차단 줄은 빨간색입니다.',
    ]],
    ['승인과 게시', [
      '이 화면에는 승인 버튼이 없습니다. 승인은 approve.py로 하고, 승인한 사람과 시각이 승인 칸에 남습니다.',
      '링크드인은 문안 복사로 옮겨 사람이 직접 올립니다. 홈페이지 게시와 메일 발송은 주간회의 승인 뒤에 엽니다.',
    ]],
  ],
};
