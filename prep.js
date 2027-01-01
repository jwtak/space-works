/* 준비서류 체크(2026-11-12): 공통업무 > 법인 설립(#corp)·금감원 면담(#fss).
   목록과 체크 상태는 팀 파일함 '_웍스/준비서류.json' 하나를 세 사람이 같이 쓴다(누구나 체크, 누가 언제 했는지 남김).
   { lists: { corp|fss: { title, event, date, src, folder, personFolders?, people[], roles{}, owners[],
       sections[{ title, kind: 'people'|'company', note, items[{ id, title, detail, due, na?[사람], owner? }] }] } },
     state: { <항목 id>: 사람 서류면 { <사람>: { s: 'todo'|'done'|'na', by, at } }, 회사 서류면 { owner, s, by, at } },
     memos: { <항목 id>: { t, by, at } } }  — 서류 줄마다 메모 하나(누구나 쓰고 고친다, 비우면 지움). 섹션의 folderLabel은 폴더 단추 글자(없으면 '회사 서류 폴더')
   하위 서류(2026-11-26 사용자 「각 항목 누르면 어떤 서류 준비해야 되는지 네모 체크」): 회사 일 항목에 subs[{ id, title, detail }]를 두면
     제목 옆 '서류 n/m' 단추와 줄 클릭으로 펼친다(펼침은 viewGet prep.subopen). 하위 체크는 state[<하위 id>] = { s, by, at } 자기 줄만,
     다 체크돼도 상위 항목은 자동으로 체크하지 않는다. 담당과 마감은 상위 것을 따른다. 완료 숨기기를 켜면 체크된 하위 줄도 숨긴다
   날짜별 보기(2026-11-23, 법인 설립): L.byDate가 true면 '날짜별'과 '서류별'을 오간다(마지막 보기는 기기별 localStorage, 처음은 날짜별).
     자료는 그대로 섹션 하나이고, 날짜별은 항목의 due와 when('오전', '10시', '이후' 같은 때 표시)으로 묶어 그린다. due가 없으면 맨 끝 묶음.
     사람 서류 섹션 항목은 날짜 묶음 안에서도 사람마다 칸. 다 끝난 지난 날짜는 '지난 일정'으로 접고(펼침은 viewGet), 오늘 묶음은 파란 테두리, 오늘 뒤 첫 날짜는 '다음'.
   인감 날인(2026-12-28 사용자 「서류 준비랑 인감 날인이랑 구분」): 항목에 seal('법인인감' 같은 도장 이름)이 있으면 '서류 준비' 옆에 '인감 날인' 칸이 따로 생긴다.
     날인 체크는 state['<항목 id>.seal']에 서류 준비와 같은 꼴로 담고, 둘 다 돼야 끝난 항목이다. sealNa[사람]은 날인이 필요 없는 사람(없으면 na를 따름)
   체크 → 엑셀(12/28 사용자 「여기 체크하면 엑셀에도 반영되게」): 항목의 xl[{ no, e?, m?, mp?, todo?, hold?, done? }]이 엑셀 첫 시트의 줄을 가리킨다(no 번호, e 준비 방법에 든 글자, todo·hold·done은 준비 전, 날인 전, 끝난 뒤 '완료 여부' 문구).
     체크하면 그 줄의 '완료 여부'를 다시 정하고, '남은 날인' 칸에서 m(날인)이나 mp(준비)가 든 줄, 사람 서류면 그 사람 이름이 든 줄을 ☐/☑로 바꾼다. 다른 칸은 건드리지 않는다
   asks(12/28, 금감원 면담): 있으면 '남은 서류' 보기가 생기고 맨 먼저 열린다. 항목의 now, sealNow는 prLeftHtml 위 설명
   xlsx, fileDir(12/28, 금감원 면담): 엑셀 보기와 번호별 파일 보기가 읽을 엑셀 경로와 제출본 폴더
   서류 목록은 공개 저장소에 두지 않으려고 코드에 없다 — 목록을 바꿀 땐 그 파일을 고친다.
   저장은 할 일 맡기기(app.js ttSave)처럼 eTag로 충돌을 막고, 겹치면 다시 읽어 다시 적용한다 */
const PR_PATH = '_웍스/준비서류.json';
const PR = { d: null, etag: null, loaded: false, at: 0, gen: 0, busy: 0, q: Promise.resolve(), err: '', edit: null, draft: '', dedit: null, ddue: '', dwhen: '' }; // edit: 메모를 쓰고 있는 항목 id, dedit: 날짜를 고치고 있는 항목 id(ddue·dwhen은 고치기 전 값)
const prUrl = () => `/drives/${CFG.teamDrive}/root:/${PR_PATH.split('/').map(encodeURIComponent).join('/')}:`;
const prOn = () => ['corp', 'fss'].includes(route());

// inSave: prSave 안에서 부를 때. 밖에서 부른 읽기는 저장 중이거나 그사이 저장이 있었으면 버린다(false)
async function prLoad(inSave) {
  const g = PR.gen;
  let d = null, etag = null;
  try {
    const meta = await G.get(`${prUrl()}?$select=eTag`);
    d = JSON.parse((await G.get(`${prUrl()}/content`, { type: 'text' })) || '{}'); etag = meta.eTag;
  } catch (e) { if (e.status !== 404) throw e; } // 404 = 아직 목록 파일이 없음
  if (inSave !== true && (g !== PR.gen || PR.busy)) return false;
  PR.d = d && typeof d === 'object' ? d : {}; PR.d.lists ||= {}; PR.d.state ||= {}; PR.d.memos ||= {};
  PR.etag = etag; PR.loaded = true; PR.at = Date.now(); PR.err = '';
  return true;
}
async function prSave(fn) {
  PR.gen++;
  try {
    if (!PR.loaded) await prLoad(true);
    for (let i = 0; i < 4; i++) {
      if (i) await prLoad(true);
      fn(PR.d);
      try {
        const r = await G.put(`${prUrl()}/content${PR.etag ? '' : '?@microsoft.graph.conflictBehavior=fail'}`, JSON.stringify(PR.d, null, 1),
          { headers: { 'Content-Type': 'application/json', ...(PR.etag ? { 'If-Match': PR.etag } : {}) } });
        PR.etag = r?.eTag || null;
        return i > 0;
      } catch (e) { if (![409, 412].includes(e.status)) throw e; }
    }
    throw new Error('다른 분이 동시에 고치고 있습니다. 잠시 후 다시 해 주세요');
  } finally { PR.gen++; }
}
// 화면에 먼저 적용하고 저장은 줄을 세운다. 실패하면 다시 읽어 저장 안 된 변경을 걷어낸다. fn은 여러 번 적용돼도 같은 결과여야 한다
function prAct(fn) {
  fn(PR.d); PR.busy++; PR.gen++; prDraw();
  PR.q = PR.q.then(async () => {
    let redraw = false;
    try { redraw = await prSave(fn); } catch (e) { toast(e.message); PR.loaded = false; await prLoad(true).catch(() => {}); redraw = true; }
    finally { PR.busy--; }
    if (redraw && prOn() && !prTyping()) prDraw();
  });
}

/* 체크 → 엑셀 반영. 잇달아 누르면 1.2초 모아 한 번에 쓴다. 못 쓰면(엑셀이 잠김, 연결 끊김) 항목 id를 이 기기에 남겨 두고 다음 체크나 화면을 열 때 다시 쓴다 */
const PRX = { t: 0, q: Promise.resolve() };
const prXlPend = () => { try { return JSON.parse(localStorage.getItem('prep.xlpend')) || []; } catch { return []; } };
const prXlKeep = (a) => { try { localStorage.setItem('prep.xlpend', JSON.stringify(a)); } catch { /* 기억 못 하면 이번에만 */ } };
function prXlMark(key, id) {
  const it = (PR.d.lists[key]?.sections || []).flatMap((s) => s.items).find((x) => x.id === id);
  if (!PR.d.lists[key]?.xlsx || !it?.xl?.length) return;
  prXlKeep([...new Set([...prXlPend(), id])]);
  clearTimeout(PRX.t); PRX.t = setTimeout(() => prXlFlush(key), 1200);
}
function prXlFlush(key) { return (PRX.q = PRX.q.then(() => PR.q).then(() => prXlSync(key))); }
// 줄 하나에 걸린 항목들로 '완료 여부'와 '남은 날인'을 정한다
function prXlRow(L, hits, cur) {
  const each = (it, f) => (it.kind === 'people' ? L.people.every((p) => f(it.it, p).s !== 'todo') : null);
  const prep = (h) => each(h, prCell) ?? prCo(h.it).s === 'done', seal = (h) => !h.it.seal || (each(h, prSCell) ?? prSCo(h.it).s !== 'todo');
  const wait = hits.find((h) => !prep(h));
  const st = wait ? wait.x.todo || '준비 필요' : !hits.every(seal) ? hits.find((h) => !seal(h)).x.hold || '날인 필요' : hits.find((h) => h.x.done)?.x.done || (hits.some((h) => h.it.seal) ? '날인 완료' : '완료');
  const mark = (line, c) => { const t = line.replace(/^[☐☑]\s*/, '').replace(/\s*\(\d+\/\d+ 완료\)$/, ''), d = c.at ? new Date(c.at) : null; return c.s === 'done' ? `☑ ${t}${d ? ` (${d.getMonth() + 1}/${d.getDate()} 완료)` : ''}` : `☐ ${t}`; };
  const memo = String(cur || '').split('\n').map((line) => {
    if (!/^[☐☑]/.test(line)) return line;
    for (const h of hits) {
      if (h.x.mp && line.includes(h.x.mp)) return mark(line, prCo(h.it));
      if (!h.it.seal || (h.x.m && !line.includes(h.x.m))) continue;
      if (h.kind !== 'people') { if (h.x.m) return mark(line, prSCo(h.it)); continue; }
      const p = L.people.find((x) => line.includes(x)); if (p && prSCell(h.it, p).s !== 'na') return mark(line, prSCell(h.it, p));
    }
    return line;
  }).join('\n');
  return { st, memo };
}
async function prXlSync(key) {
  const L = PR.d?.lists?.[key], ids = prXlPend(); if (!L?.xlsx || !ids.length) return;
  const all = L.sections.flatMap((s) => s.items.map((it) => ({ it, kind: prKind(s) }))).flatMap((o) => (o.it.xl || []).map((x) => ({ ...o, x })));
  const hit = (h, r) => String(h.x.no) === r.no && (!h.x.e || r.e.includes(h.x.e));
  try {
    const f = await G.get(`${prDrv(L.xlsx)}?$select=id`), ws = (await G.get(`/drives/${CFG.teamDrive}/items/${f.id}/workbook/worksheets?$select=name,position`)).value.sort((a, b) => a.position - b.position)[0].name, u = slXlUrl(f, ws);
    let n = 0;
    await slXlSes(f, async (H) => {
      const r = await G.get(`${u}/usedRange(valuesOnly=true)?$select=address,values`, H), at = r.address.split('!').pop().match(/([A-Z]+)(\d+)/), c0 = at[1].charCodeAt(0) - 65, r0 = Number(at[2]);
      const v = r.values.map((x) => x.map((y) => String(y ?? ''))), hd = v.find((x) => x.some((y) => /^no\.?$/i.test(y.trim())) && x.includes('완료 여부')); if (!hd) throw new Error('엑셀에서 표를 찾지 못했습니다');
      const c = { no: hd.findIndex((y) => /^no\.?$/i.test(y.trim())), e: hd.indexOf('준비 방법'), st: hd.indexOf('완료 여부'), m: hd.indexOf('남은 날인') };
      const put = async (ci, ri, val) => { await G.patch(`${u}/range(address='${String.fromCharCode(65 + c0 + ci)}${r0 + ri}')`, { values: [[val]] }, H); n++; };
      for (let i = 0; i < v.length; i++) {
        const row = { no: v[i][c.no].trim(), e: c.e < 0 ? '' : v[i][c.e] }, hits = /^\d+$/.test(row.no) ? all.filter((h) => hit(h, row)) : [];
        if (!hits.some((h) => ids.includes(h.it.id))) continue;
        const w = prXlRow(L, hits, c.m < 0 ? '' : v[i][c.m]);
        await put(c.st, i, w.st); // 방금 쓴 값이 몇 초 동안 옛 값으로 읽힐 때가 있어 비교하지 않고 늘 쓴다
        if (c.m >= 0 && w.memo) await put(c.m, i, w.memo);
      }
    });
    prXlKeep(prXlPend().filter((x) => !ids.includes(x)));
    if (n) { PX.at = 0; toast('엑셀에 반영했습니다'); }
  } catch (e) { toast(`엑셀에는 아직 반영하지 못했습니다. 엑셀을 닫고 이 화면을 다시 열면 반영됩니다${e.status ? ` (${e.status})` : ''}`); }
}

const prTyping = () => !!PR.edit || !!PR.dedit || !!document.activeElement?.matches('select');
const prMe = () => personName(G.account?.username);
const prStamp = () => ({ by: (G.account?.username || '').toLowerCase(), at: new Date().toISOString() });
const prMD = (s) => { const d = parse(s); return `${d.getMonth() + 1}/${d.getDate()}(${WD[d.getDay()]})`; };
const prWhen = (iso) => { const d = new Date(iso); return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const prFolder = (p) => `#files/${p.split('/').map(encodeURIComponent).join('/')}`;
// 사람 서류 한 칸의 상태: 기록이 없으면 그 사람이 해당 없음(na) 목록에 있는지로 정한다
const prCell = (it, p) => PR.d.state[it.id]?.[p] || { s: (it.na || []).includes(p) ? 'na' : 'todo' };
// 인감 날인 칸: 사람 서류는 사람마다, 회사 서류는 하나
const prSk = (it) => `${it.id}.seal`;
const prSCell = (it, p) => (!it.seal ? { s: 'na' } : PR.d.state[prSk(it)]?.[p] || { s: (it.sealNa || it.na || []).includes(p) ? 'na' : 'todo' });
const prSCo = (it) => (!it.seal ? { s: 'na' } : { s: 'todo', ...(PR.d.state[prSk(it)] || {}) });
const prPDone = (it, p) => prCell(it, p).s !== 'todo' && prSCell(it, p).s !== 'todo';
const prCoDone = (it) => prCo(it).s === 'done' && prSCo(it).s !== 'todo';
const prCo = (it) => ({ owner: it.owner || '', s: 'todo', ...(PR.d.state[it.id] || {}) });
function prMemo(it) {
  if (PR.edit === it.id) return `<div class="pr-medit"><textarea class="area" data-mtext rows="2" maxlength="500" aria-label="메모" placeholder="예: 11/12 하임에 원본 요청함, 다음 주 수령">${esc(PR.draft)}</textarea>
    <div class="pr-mbtns"><span>Ctrl+Enter 저장, 비우고 저장하면 지움</span><button type="button" class="btn sm ghost" data-mcancel>취소</button><button type="button" class="btn sm primary" data-msave="${esc(it.id)}">저장</button></div></div>`;
  const m = PR.d.memos[it.id];
  return m?.t ? `<button type="button" class="pr-memo" data-medit="${esc(it.id)}" title="눌러서 고치기"><span class="pr-mt">${esc(m.t)}</span><span class="pr-mw">${esc(personName(m.by))} ${prWhen(m.at)}</span></button>` : '';
}
const prMemoBtn = (it) => (PR.edit === it.id || PR.d.memos[it.id]?.t ? '' : `<button type="button" class="pr-madd" data-medit="${esc(it.id)}">${ico('plus', 'sm')}메모</button>`);
const PR_NEXT = { todo: 'done', done: 'na', na: 'todo' };
const PR_LABEL = { todo: '미준비', done: '준비됨', na: '해당 없음' };
const PR_SLABEL = { todo: '날인 전', done: '날인 완료', na: '해당 없음' };

const prKind = (sec) => sec.kind;
// 한 항목이 끝났는지: 사람 칸은 모두 준비됨이나 해당 없음, 회사 일은 준비됨
const prItemDone = (L, sec, it) => (prKind(sec) === 'people' ? L.people.every((p) => prPDone(it, p)) : prCoDone(it));
function prCount(L) {
  const per = Object.fromEntries(L.people.map((p) => [p, { n: 0, done: 0, sn: 0, sd: 0 }])), co = { n: 0, done: 0, mine: 0, sn: 0, sd: 0 };
  for (const sec of L.sections) for (const it of sec.items) {
    if (prKind(sec) === 'people') for (const p of L.people) { const s = prCell(it, p).s; if (s !== 'na') { per[p].n++; if (s === 'done') per[p].done++; } const k = prSCell(it, p).s; if (k !== 'na') { per[p].sn++; if (k === 'done') per[p].sd++; } }
    else { const c = prCo(it); co.n++; if (c.s === 'done') co.done++; const k = prSCo(it).s; if (k !== 'na') { co.sn++; if (k === 'done') co.sd++; } if (c.owner && c.owner === prMe() && !prCoDone(it)) co.mine++; }
  }
  return { per, co };
}
// 위쪽 카드의 숫자: 날인이 있는 목록이면 '서류 준비'와 '인감 날인' 두 줄, 없으면 전처럼 큰 숫자 하나
const prNums = (x, seal) => (seal ? `<div class="pr-two">${[['서류<i> 준비</i>', x.done, x.n], ['<i>인감 </i>날인', x.sd, x.sn]].map(([t, d, n]) => `<div><span>${t}</span><b>${n ? `${d}/${n}` : '–'}</b>${prBar(d, n)}</div>`).join('')}</div>`
  : `<div class="pr-who-n"><b>${x.done}</b> / ${x.n}${x.n && x.done === x.n ? '<span class="chip green">완료</span>' : ''}</div>${prBar(x.done, x.n)}`);
const prBar = (done, n) => `<span class="pr-bar"><i style="width:${n ? Math.round((done / n) * 100) : 0}%"></i></span>`;
// 항목 날짜: 누르면 고치는 버튼. 날짜가 없거나 날짜별 보기(grp, 날짜는 묶음 제목에 있음)면 '날짜' 버튼(PC는 행에 올렸을 때만)
function prDue(it, done, grp) {
  if (PR.dedit === it.id) return '';
  const due = it.due, when = it.when;
  if (!due || grp) return `<button type="button" class="pr-madd pr-dadd ${grp ? 'grp' : ''}" data-dedit="${esc(it.id)}" aria-label="${esc(`${it.title} 날짜`)}">${ico('cal', 'sm')}날짜</button>`;
  const d = diffDays(due, today()), cls = done ? '' : d < 0 ? 'red' : d <= 3 ? 'amber' : '', md = `${prMD(due)}${when ? ` ${when}` : ''}`;
  return `<button type="button" class="pr-due ${cls}" data-dedit="${esc(it.id)}" title="${esc(md)}" aria-label="${esc(`${it.title} 날짜 ${md}`)}">${!done && d < 0 ? `${-d}일 지남` : esc(md)}</button>`;
}
const PR_WHENS = ['오전', '9시', '10시', '11시', '12시', '13시', '14시', '15시', '16시', '17시', '18시', '오후', '이후'];
function prDueEdit(it) {
  if (PR.dedit !== it.id) return '';
  const ws = [...new Set([...PR_WHENS, ...(it.when ? [it.when] : [])])];
  return `<div class="pr-dedit"><input class="input" type="date" data-ddate value="${esc(it.due || '')}" aria-label="날짜">
    <select class="select" data-dwhen aria-label="때"><option value="">때 없음</option>${ws.map((w) => `<option ${w === (it.when || '') ? 'selected' : ''}>${esc(w)}</option>`).join('')}</select>
    <button type="button" class="btn sm ghost" data-dcancel>취소</button><button type="button" class="btn sm primary" data-dsave="${esc(it.id)}">저장</button></div>`;
}

// 사람 서류 칸 하나(표와 날짜 묶음이 같이 쓴다)
function prPCell(it, p, seal) {
  const c = seal ? prSCell(it, p) : prCell(it, p), LB = seal ? PR_SLABEL : PR_LABEL;
  return `<button type="button" class="pr-cell s-${c.s}" data-id="${esc(it.id)}" ${seal ? 'data-seal="1" ' : ''}data-p="${esc(p)}" aria-label="${esc(`${p} ${it.title}${seal ? ' 인감 날인' : ''}: ${LB[c.s]}`)}"
    title="${esc(`${p}: ${LB[c.s]}${c.by ? ` (${personName(c.by)} ${prWhen(c.at)})` : ''} · 누르면 ${LB[PR_NEXT[c.s]]}`)}">${c.s === 'done' ? ico('done', 'sm') : c.s === 'na' ? '–' : ''}</button>`;
}
// 회사 일 한 줄: 체크, 내용, 담당
const prSubOpen = () => new Set(viewGet('prep.subopen', []));
const prSubDone = (sb) => PR.d.state[sb.id]?.s === 'done';
// 하위 서류: 제목 옆 '서류 n/m' 단추(펼치기)와 펼친 목록
function prSubs(it) {
  const subs = it.subs || []; if (!subs.length) return { btn: '', list: '', open: false };
  const open = prSubOpen().has(it.id), n = subs.filter(prSubDone).length, show = PR.hideNow ? subs.filter((sb) => !prSubDone(sb)) : subs;
  const btn = `<button type="button" class="pr-sopen ${n === subs.length ? 'all' : ''}" data-subopen="${esc(it.id)}" aria-expanded="${open}" aria-label="${esc(`${it.title} 서류 ${n}/${subs.length}`)}">서류 ${n}/${subs.length}${ico('right', 'sm')}</button>`;
  const list = !open ? '' : `<div class="pr-subs" role="list">${show.map((sb) => {
    const d = prSubDone(sb), st = PR.d.state[sb.id];
    return `<div class="pr-sub ${d ? 'done' : ''}" role="listitem"><button type="button" class="pr-cell s-${d ? 'done' : 'todo'}" data-sub="${esc(sb.id)}" aria-label="${esc(`${sb.title}: ${d ? '준비됨' : '미준비'}`)}"
      title="${esc(d && st?.by ? `준비됨 (${personName(st.by)} ${prWhen(st.at)})` : '누르면 준비됨')}">${d ? ico('done', 'sm') : ''}</button>
      <div class="pr-doc"><div class="pr-t">${esc(sb.title)}</div>${sb.detail ? `<div class="pr-det">${esc(sb.detail)}</div>` : ''}</div></div>`;
  }).join('') || '<div class="pr-sub pr-snone">남은 서류 없음</div>'}</div>`;
  return { btn, list, open };
}
function prCoLi(L, it, me, noDue, two) {
  const c = prCo(it), k = prSCo(it), fin = prCoDone(it), opts = [...new Set([...(L.owners || []), ...(c.owner ? [c.owner] : [])])], sb = prSubs(it);
  return `<li class="${fin ? 'done' : ''}${two ? ' pr-tw' : ''}${sb.btn ? ' pr-has' : ''}${sb.open ? ' open' : ''}" data-pr-item="${esc(it.id)}">
    <button type="button" class="pr-cell s-${c.s === 'done' ? 'done' : 'todo'}" data-co="${esc(it.id)}" aria-label="${esc(`${it.title}: ${c.s === 'done' ? '준비됨' : '미준비'}`)}"
      title="${esc(c.s === 'done' && c.by ? `준비됨 (${personName(c.by)} ${prWhen(c.at)})` : '누르면 준비됨')}">${c.s === 'done' ? ico('done', 'sm') : ''}</button>${!two ? '' : !it.seal ? '<span class="pr-cell s-na" title="날인 없음">–</span>' : `
    <button type="button" class="pr-cell s-${k.s === 'done' ? 'done' : 'todo'}" data-coseal="${esc(it.id)}" aria-label="${esc(`${it.title} 인감 날인: ${PR_SLABEL[k.s]}`)}"
      title="${esc(k.s === 'done' && k.by ? `날인 완료 (${personName(k.by)} ${prWhen(k.at)})` : `${it.seal}, 누르면 날인 완료`)}">${k.s === 'done' ? ico('done', 'sm') : ''}</button>`}
    <div class="pr-doc"><div class="pr-t">${esc(it.title)}${sb.btn}${prDue(it, fin, noDue)}${prMemoBtn(it)}</div>${it.detail ? `<div class="pr-det">${esc(it.detail)}</div>` : ''}${prDueEdit(it)}${prMemo(it)}${sb.list}</div>
    <select class="select pr-own ${c.owner ? '' : 'none'} ${c.owner && c.owner === me ? 'me' : ''}" data-own="${esc(it.id)}" aria-label="담당">
      <option value="">담당 미정</option>${opts.map((o) => `<option ${o === c.owner ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>
  </li>`;
}
// 날짜 묶음 안의 사람별 항목: 사람 아이콘, 내용, 사람마다 칸
function prPpLi(L, it, me) {
  const done = L.people.every((p) => prPDone(it, p));
  return `<li class="pr-pp ${done ? 'done' : ''}">
    <span class="pr-pi" title="사람별 체크">${ico('user', 'sm')}</span>
    <div class="pr-doc"><div class="pr-t">${esc(it.title)}${prDue(it, done, true)}${prMemoBtn(it)}</div>${it.detail ? `<div class="pr-det">${esc(it.detail)}</div>` : ''}${prDueEdit(it)}${prMemo(it)}</div>
    <div class="pr-ppl">${L.people.map((p) => `<span class="pr-pw ${p === me ? 'me' : ''}"><small>${esc(p)}</small>${prPCell(it, p)}</span>`).join('')}</div>
  </li>`;
}
// 같은 날 안의 순서: 때 표시 없음, 오전, n시, 오후, 이후
const prWhenRank = (w) => { if (!w) return '0'; if (w === '오전') return '1'; const h = /(\d+)\s*시/.exec(w); if (h) return `2${pad(+h[1])}`; return w === '오후' ? '5' : '9'; };
const prDayTitle = (g) => (g.date ? `${prMD(g.date)}${g.when ? ` ${g.when}` : ''}` : g.when || '날짜 미정');
function prDays(L, me, hide) {
  const t = today(), map = new Map();
  for (const sec of L.sections) for (const it of sec.items) {
    const k = it.due ? `${it.due}|${prWhenRank(it.when)}|${it.when || ''}` : `~|${it.when || ''}`;
    if (!map.has(k)) map.set(k, { k, date: it.due || null, when: it.when || '', rows: [] });
    map.get(k).rows.push({ sec, it });
  }
  const groups = [...map.values()].sort((a, b) => (a.k < b.k ? -1 : 1));
  for (const g of groups) g.rows.sort((a, b) => (prKind(a.sec) === 'people') - (prKind(b.sec) === 'people')); // 회사 일 먼저, 사람별 항목은 뒤
  const next = groups.map((g) => g.date).filter((d) => d && d > t).sort()[0];
  const left = (g) => g.rows.filter((r) => !prItemDone(L, r.sec, r.it)).length;
  const one = (g) => {
    const n = left(g), d = g.date ? diffDays(g.date, t) : null;
    const cls = d === 0 ? 'today' : d != null && d < 0 ? 'past' : g.date && g.date === next ? 'next' : '';
    const tag = !n ? '<span class="chip green">완료</span>' : d === 0 ? '<span class="chip blue">오늘</span>' : d == null ? '' : d < 0 ? `<span class="chip red">${n}건 남음</span>`
      : g.date === next ? `<span class="chip line">다음 D-${d}</span>` : `<span class="meta">D-${d}</span>`;
    const rows = hide ? g.rows.filter((r) => !prItemDone(L, r.sec, r.it)) : g.rows;
    return `<section class="card pr-sec pr-day ${cls}">
      <div class="card-head"><h2>${esc(prDayTitle(g))}</h2>${tag}<span class="pr-dn">${g.rows.length - n}/${g.rows.length}</span></div>
      <ul class="pr-co">${rows.map(({ sec, it }) => (prKind(sec) === 'people' ? prPpLi(L, it, me) : prCoLi(L, it, me, true))).join('')}</ul>
    </section>`;
  };
  // 지난 날짜 가운데 다 끝난 묶음만 접는다. 남은 일이 있으면 지나도 펼쳐 둔다
  const fold = groups.filter((g) => g.date && g.date < t && !left(g)), rest = groups.filter((g) => !fold.includes(g));
  const open = viewGet('prep.past', false);
  const foldHtml = fold.length ? `<button type="button" class="pr-fold ${open ? 'open' : ''}" data-fold aria-expanded="${open}"><b>지난 일정</b><span>${fold.map(prDayTitle).join(', ')} 완료</span>${ico('right', 'sm')}</button>${open ? fold.map(one).join('') : ''}` : '';
  return foldHtml + (hide ? rest.filter((g) => left(g)) : rest).map(one).join(''); // 완료 숨기기: 다 끝난 묶음은 묶음째
}
// 완료 숨기기(2026-11-26 사용자 「서류 준비된 건 안 보이게」): 목록마다 기억, 처음은 꺼짐. 위쪽 사람별 카드와 막대, 지난 일정 줄은 그대로
const prHideOn = (key) => viewGet(`prep.hide.${key}`, false) === true;
// 보기(날짜별, 서류별)는 기기마다 기억한다
const prViewGet = (key) => { try { return localStorage.getItem(`prep.view.${key}`) || 'date'; } catch { return 'date'; } };
const prViewSet = (key, v) => { try { localStorage.setItem(`prep.view.${key}`, v); } catch { /* 기억 못 해도 된다 */ } };

/* 엑셀 보기와 번호별 파일(2026-12-28 사용자 「그 엑셀도 볼 수 있게」, 「파일 넘버링 한 현황도」): 목록에 xlsx(엑셀 경로)나 fileDir(번호 붙인 제출본 폴더)이 있으면 위에 보기 단추가 생긴다.
   둘 다 팀 파일함 원본을 열 때마다 읽어 그리므로 따로 맞출 것이 없다. 엑셀은 첫 시트만, 'No.' 머리글이 있는 줄을 표의 시작으로 본다. 파일은 이름 앞 'no.6' 번호로 묶는다 */
const PX = { at: 0, busy: null, err: '', secs: [], etc: [], nums: [], files: [], meta: null };
const PR_FVIEWS = [['left', '남은 서류'], ['list', '체크리스트'], ['xl', '엑셀 보기'], ['file', '번호별 파일']];
const prFv = (L) => { const v = viewGet('prep.fview2', 'left'); return (v === 'left' && L.asks) || (v === 'xl' && L.xlsx) || (v === 'file' && L.fileDir) ? v : 'list'; };
const prDrv = (p) => `/drives/${CFG.teamDrive}/root:/${p.split('/').map(encodeURIComponent).join('/')}:`;
// 시트 → 묶음(제목, 줄)과 표 밖 메모. 열은 머리글이 있고 값이 하나라도 있는 것만
function prXlParse(ws) {
  const R = XLSX.utils.decode_range(ws['!ref']), A = XLSX.utils.encode_cell, secs = [], etc = [], cols = new Map();
  const v = (r, c) => { const x = ws[A({ r, c })]; return x && x.v != null && !(x.v === 0 && x.w == null) ? String(x.w ?? x.v).trim() : ''; }; // 계산 전 수식(0)은 빈칸
  const row = (r) => { const o = {}; for (let c = R.s.c; c <= R.e.c; c++) { const t = v(r, c); if (t) o[c] = t; } return o; };
  const hide = (c) => !!ws['!cols']?.[c]?.hidden;
  let title = '', cur = null, base = -1;
  for (let r = R.s.r; r <= R.e.r; r++) {
    const o = row(r), ks = Object.keys(o).map(Number); if (!ks.length) continue;
    const h = ks.find((c) => /^no\.?$/i.test(o[c]));
    if (h != null) { base = h; ks.forEach((c) => { if (!hide(c) && !cols.has(c)) cols.set(c, o[c]); }); cur = { title, rows: [] }; secs.push(cur); continue; }
    if (ks.length === 1 && (base < 0 || ks[0] === base) && !/^\d+$/.test(o[ks[0]])) { title = o[ks[0]]; continue; }
    if (cur && /^\d+$/.test(o[base] || '')) cur.rows.push(o); else etc.push(ks.filter((c) => !hide(c)).map((c) => o[c]));
  }
  const all = secs.flatMap((s) => s.rows), use = [...cols].filter(([c]) => all.some((o) => o[c])).sort((a, b) => a[0] - b[0]).map(([c, n]) => ({ c, n }));
  const col = (re) => use.find((x) => re.test(x.n))?.c, cd = col(/제출 ?서류/), cs = col(/완료/), nums = new Map();
  for (const o of all) { const n = Number(o[base]); if (!nums.has(n)) nums.set(n, { n, docs: [], st: [] }); const q = nums.get(n); if (o[cd] && !q.docs.includes(o[cd])) q.docs.push(o[cd]); if (o[cs] && !q.st.includes(o[cs])) q.st.push(o[cs]); }
  return { cols: use, secs, etc, nums: [...nums.values()].sort((a, b) => a.n - b.n), cs };
}
function prXlLoad(L) {
  return (PX.busy ||= (async () => {
    const xl = async () => {
      if (!L.xlsx) return;
      const [meta, blob] = await Promise.all([G.get(`${prDrv(L.xlsx)}?$select=name,webUrl,lastModifiedDateTime,lastModifiedBy`), G.get(`${prDrv(L.xlsx)}/content`, { type: 'blob' }), csLoadXlsx()]);
      const wb = XLSX.read(new Uint8Array(await blob.arrayBuffer()), { type: 'array', cellStyles: true });
      Object.assign(PX, prXlParse(wb.Sheets[wb.SheetNames[0]]), { meta });
    };
    const fl = async () => {
      if (!L.fileDir) return;
      const out = []; let url = `${prDrv(L.fileDir)}/children?$select=id,name,size,folder,file,webUrl,lastModifiedDateTime,parentReference&$top=200`;
      while (url) { const j = await G.get(url); out.push(...j.value); url = j['@odata.nextLink'] || null; }
      PX.files = out.filter((x) => !x.folder).sort((a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true }));
    };
    try { await Promise.all([xl(), fl()]); PX.at = Date.now(); PX.err = ''; } catch (e) { PX.err = e.message; } finally { PX.busy = null; }
  })());
}
const prStChip = (s) => (s ? `<span class="chip ${/요청|진행|대기/.test(s) ? 'line' : /완료|보유/.test(s) ? 'green' : /필요/.test(s) ? 'amber' : 'line'}">${esc(s)}</span>` : '');
function prXlHtml() {
  // 열 폭(2027-01-01): 짧은 값 열은 정한 폭, 글이 가장 긴 필요사항이 남는 폭(0, 적어도 290). 요청사항 칸을 닫으면 한 화면에 다 보임
  const W = [[/^no/i, 56], [/담당/, 76], [/제출 ?서류/, 172], [/준비 ?방법/, 170], [/비고/, 120], [/필요사항/, 0], [/완료/, 96], [/날인/, 140]];
  // 보는 순서: 상태를 먼저(번호, 제출 서류, 완료 여부, 남은 날인, 필요사항), 나머지는 엑셀 순서대로 뒤에
  const O = [/^no/i, /제출 ?서류/, /완료/, /날인/, /필요사항/], rk = (n) => { const i = O.findIndex((re) => re.test(n)); return i < 0 ? 9 : i; };
  const cols = [...PX.cols].sort((a, b) => rk(a.n) - rk(b.n) || a.c - b.c);
  const w = (n) => (W.find(([re]) => re.test(n)) || [, 140])[1], sum = cols.reduce((a, x) => a + (w(x.n) || 290), 0);
  const cell = (x, o) => (x.c === PX.cs ? prStChip(o[x.c]) : `<div class="pr-xc">${esc(o[x.c] || '')}</div>`);
  return PX.secs.map((s) => `<section class="card pr-sec"><div class="card-head"><h2>${esc(s.title)}</h2><span class="pr-dn">${s.rows.length}건</span></div>
      <div class="pr-scroll"><table class="pr-x pr-xl" style="min-width:${sum}px"><colgroup>${cols.map((x) => `<col${w(x.n) ? ` style="width:${w(x.n)}px"` : ''}>`).join('')}</colgroup>
        <thead><tr>${cols.map((x) => `<th>${esc(x.n)}</th>`).join('')}</tr></thead>
        <tbody>${s.rows.map((o) => `<tr>${cols.map((x) => `<td>${cell(x, o)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`).join('')
    + (PX.etc.length ? `<section class="card pr-sec"><div class="card-head"><h2>표 아래 메모</h2></div><ul class="pr-xe">${PX.etc.map((a) => `<li>${a.map((t) => `<span>${esc(t)}</span>`).join('')}</li>`).join('')}</ul></section>` : '');
}
function prFileHtml() {
  const by = new Map(), rest = [];
  PX.files.forEach((f, i) => { const m = /^no\.?\s*(\d+)\s*/i.exec(f.name); if (!m) { rest.push(i); return; } const n = Number(m[1]); by.set(n, [...(by.get(n) || []), i]); });
  const btn = (i) => `<button type="button" class="pr-f" data-pf="${i}">${ico('file', 'sm')}<span>${esc(PX.files[i].name.replace(/^no\.?\s*\d+\s*/i, ''))}</span></button>`;
  const nums = [...PX.nums, ...[...by.keys()].filter((n) => !PX.nums.some((x) => x.n === n)).map((n) => ({ n, docs: [], st: [] }))].sort((a, b) => a.n - b.n);
  const have = nums.filter((x) => by.has(x.n)).length;
  return `<section class="card pr-sec"><div class="card-head"><h2>번호별 파일</h2><span class="pr-dn">파일 있는 번호 ${have}/${nums.length}, 파일 ${PX.files.length}개</span></div>
    <div class="pr-scroll"><table class="pr-x pr-xf"><colgroup><col style="width:72px"><col style="width:30%"><col style="width:140px"><col></colgroup>
      <thead><tr><th>번호</th><th>제출 서류</th><th>완료 여부</th><th>제출본 파일</th></tr></thead>
      <tbody>${nums.map((x) => `<tr><td>${x.n}</td><td>${x.docs.map(esc).join('<br>') || '–'}</td><td><div class="pr-sts">${x.st.map(prStChip).join('')}</div></td><td>${(by.get(x.n) || []).map(btn).join('') || '<span class="pr-nof">파일 없음</span>'}</td></tr>`).join('')}
      ${rest.length ? `<tr><td>–</td><td>번호 없는 파일</td><td></td><td>${rest.map(btn).join('')}</td></tr>` : ''}</tbody></table></div></section>`;
}
// 남은 서류(12/28 사용자 「표로 정리해서 그 형식으로」): 없는 서류, 날인 남은 서류, 확인 필요를 표 셋으로. 체크리스트와 같은 자료라 체크하면 표에서 빠진다
//   항목의 now { doc, seal }은 '지금 상태' 글(없으면 detail), sealNow는 서류가 다 안 모여도 먼저 받을 날인이 있다는 표시. L.asks[{ id, no, title, q, now }]는 답을 받을 질문
const prNo = (it) => [...new Set((it.xl || []).map((x) => x.no))].join(', ') || '–';
const prNow = (it, k) => it.now?.[k] || (it.detail || '').replace(/^\d+번(, \d+번)*\.\s*/, '');
function prLeftRows(L) {
  const miss = [], seal = [];
  for (const sec of L.sections) for (const it of sec.items) {
    if (prKind(sec) === 'people') for (const p of L.people) {
      const no = prCell(it, p).s === 'todo';
      if (no) miss.push({ it, who: p, now: prNow(it, 'doc'), btn: prPCell(it, p) });
      if (prSCell(it, p).s === 'todo' && (!no || it.sealNow)) seal.push({ it, who: p, now: prNow(it, 'seal'), btn: prPCell(it, p, true) });
    } else {
      const c = prCo(it), no = c.s !== 'done', b = (a, l) => `<button type="button" class="pr-cell s-todo" ${a}="${esc(it.id)}" aria-label="${esc(`${it.title}: ${l}`)}" title="누르면 완료"></button>`;
      if (no) miss.push({ it, who: c.owner, now: prNow(it, 'doc'), btn: b('data-co', '미준비') });
      if (prSCo(it).s === 'todo' && (!no || it.sealNow)) seal.push({ it, who: '회사', now: prNow(it, 'seal'), btn: b('data-coseal', '날인 전') });
    }
  }
  const n = (r) => Math.min(...(r.it.xl || []).map((x) => x.no), 99);
  return { miss: miss.sort((a, b) => n(a) - n(b)), seal: seal.sort((a, b) => (a.who === '회사' ? 0 : 1) - (b.who === '회사' ? 0 : 1) || (a.who === '회사' ? n(a) - n(b) : L.people.indexOf(a.who) - L.people.indexOf(b.who) || n(a) - n(b))) };
}
function prLeftHtml(L) {
  const { miss, seal } = prLeftRows(L), ad = (a) => PR.d.state[a.id]?.s === 'done', asks = [...(L.asks || [])].sort((a, b) => ad(a) - ad(b));
  const card = (t, cnt, heads, rows, none) => `<section class="card pr-sec"><div class="card-head"><h2>${t}</h2><span class="pr-dn">${cnt}건</span></div>${rows.length ? `
      <div class="pr-scroll"><table class="pr-x pr-xf pr-lf"><colgroup><col style="width:72px"><col style="width:30%"><col style="width:120px"><col><col style="width:80px"></colgroup>
        <thead><tr>${heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>` : `<div class="empty">${none}</div>`}</section>`;
  const tr = (r) => `<tr><td>${prNo(r.it)}</td><td class="pr-lt">${esc(r.it.title)}</td><td>${esc(r.who || '미정')}</td><td>${esc(r.now)}</td><td>${r.btn}</td></tr>`;
  return card('아직 없는 서류', miss.length, ['번호', '서류', '담당', '지금 상태', '준비'], miss.map(tr), '모두 준비됨')
    + card('날인이 남은 서류', seal.length, ['번호', '서류', '대상', '남은 날인', '날인'], seal.map(tr), '모두 날인 완료')
    + (asks.length ? card('에이펙스 확인 필요', asks.filter((a) => !ad(a)).length, ['번호', '서류', '문의', '확인할 내용', '답변'], asks.map((a) => {
      const d = ad(a), st = PR.d.state[a.id];
      return `<tr class="${d ? 'done' : ''}"><td>${esc(a.no)}</td><td class="pr-lt">${esc(a.title)}</td><td>${d ? '답변 받음' : esc(a.now || '')}</td><td>${esc(a.q)} ${prMemoBtn(a)}${prMemo(a)}</td>
        <td><button type="button" class="pr-cell s-${d ? 'done' : 'todo'}" data-ask="${esc(a.id)}" aria-label="${esc(`${a.title}: ${d ? '답변 받음' : '답변 대기'}`)}" title="${esc(d && st?.by ? `답변 받음 (${personName(st.by)} ${prWhen(st.at)})` : '누르면 답변 받음')}">${d ? ico('done', 'sm') : ''}</button></td></tr>`;
    }), '') : '');
}
function prFvBody(L, fv) {
  if (!PX.at) return `<section class="card pr-sec"><div class="empty">${esc(PX.err || '불러오는 중…')}</div></section>`;
  const m = PX.meta, bar = `<div class="pr-xbar"><span>${m ? `엑셀 수정 ${prWhen(m.lastModifiedDateTime)}${m.lastModifiedBy?.user?.displayName ? ` ${esc(m.lastModifiedBy.user.displayName.split('/')[0])}` : ''}` : ''}</span>
    ${m ? `<a class="btn sm" href="${esc(m.webUrl)}" target="_blank" rel="noopener noreferrer">${ico('ext', 'sm')}<span>엑셀 열기</span></a>` : ''}${L.fileDir ? `<a class="btn sm" href="${esc(prFolder(L.fileDir))}">${ico('folder', 'sm')}<span>제출본 폴더</span></a>` : ''}</div>`;
  return `${PX.err ? `<div class="pr-src">${esc(PX.err)}</div>` : ''}${bar}${fv === 'xl' ? prXlHtml() : prFileHtml()}`;
}
const prFvBar = (L, fv) => (L.xlsx || L.fileDir ? `<div class="deal-sub pr-fv" role="group" aria-label="보기">${PR_FVIEWS.filter(([k]) => k === 'list' || (k === 'left' ? L.asks : k === 'xl' ? L.xlsx : L.fileDir)).map(([k, n]) => `<button type="button" data-fv="${k}" class="${k === fv ? 'on' : ''}" aria-pressed="${k === fv}">${n}</button>`).join('')}</div>` : '');
// 보기 단추와 파일 단추. 엑셀, 파일 보기는 받은 지 30초가 지났으면 다시 읽어 그린다
function prFvWire(root, L, fv) {
  root.querySelectorAll('[data-fv]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.fv === fv || (prDirty() && !confirm('쓰던 내용이 저장되지 않습니다. 이동할까요?'))) return;
    PR.edit = null; PR.draft = ''; PR.dedit = null; viewSet('prep.fview2', b.dataset.fv); prDraw(); $(`[data-fv="${b.dataset.fv}"]`, $('#pr-root'))?.focus({ preventScroll: true });
  }));
  if (fv === 'list' || fv === 'left') return;
  root.querySelectorAll('[data-pf]').forEach((b) => b.addEventListener('click', () => { const f = PX.files[b.dataset.pf]; if (flKind(f)) flPreview(f); else window.open(f.webUrl, '_blank', 'noopener'); }));
  if (!PX.busy && Date.now() - PX.at > 30000 && !(PX.err && Date.now() - (PX.tryAt || 0) < 30000)) { PX.tryAt = Date.now(); prXlLoad(L).then(() => { if (prOn() && $('#pr-root')?.dataset.key === root.dataset.key) prDraw(); }); }
}

function renderPrep(host, key) {
  host.innerHTML = `<div id="pr-root" data-key="${key}"><div class="page-head"><h1>${esc(CRUMB[key])}</h1></div><section class="card"><div class="empty">불러오는 중…</div></section></div>`;
  if (PR.loaded) prDraw();
  if (!PR.loaded || Date.now() - PR.at > 10000) prLoad().then((ok) => { if (ok && prOn()) prDraw(); if (ok && prXlPend().length) prXlFlush(key); }).catch((e) => { PR.err = e.message; if (prOn()) prDraw(); });
}

function prDraw() {
  const root = $('#pr-root'); if (!root) return;
  const key = root.dataset.key, L = PR.d?.lists?.[key];
  if (!L) {
    root.innerHTML = `<div class="page-head"><h1>${esc(CRUMB[key])}</h1></div><section class="card"><div class="empty">${esc(PR.err || (PR.loaded ? '준비서류 목록이 아직 없습니다. 탁지원 대리에게 알려 주세요.' : '불러오는 중…'))}</div></section>`;
    return;
  }
  const me = prMe(), { per, co } = prCount(L), dd = L.date ? diffDays(L.date, today()) : null, byDay = !!L.byDate && prViewGet(key) === 'date', seal = L.sections.some((x) => x.items.some((it) => it.seal));
  const sum = `<section class="pr-sum">
    ${L.people.map((p) => `<div class="pr-who ${p === me ? 'me' : ''}">
      <div class="pr-who-h"><b title="${esc(L.roles?.[p] || '')}">${esc(p)}</b><span class="pr-role">${esc(L.roles?.[p] || '')}</span>${L.personFolders?.[p] ? `<a class="pr-fd" href="${esc(prFolder(L.personFolders[p]))}" title="${esc(p)} 서류 폴더">${ico('folder', 'sm')}</a>` : ''}</div>
      ${prNums(per[p], seal)}</div>`).join('')}
    <div class="pr-who co"><div class="pr-who-h"><b>회사 서류</b>${co.mine ? `<span>내 담당 ${co.mine}건 남음</span>` : ''}</div>
      ${prNums(co, seal)}</div>
  </section>`;
  const hide = prHideOn(key), fv = prFv(L); PR.hideNow = hide;
  let secs = byDay ? prDays(L, me, hide) : L.sections.map((sec, si) => {
    const items = hide ? sec.items.filter((it) => !prItemDone(L, sec, it)) : sec.items;
    if (hide && !items.length) return '';
    const two = sec.items.some((it) => it.seal);
    if (sec.kind === 'people') {
      const need = sec.items.reduce((a, it) => a + L.people.filter((p) => prCell(it, p).s !== 'na').length, 0), done = sec.items.reduce((a, it) => a + L.people.filter((p) => prCell(it, p).s === 'done').length, 0);
      const kn = sec.items.reduce((a, it) => a + L.people.filter((p) => prSCell(it, p).s !== 'na').length, 0), kd = sec.items.reduce((a, it) => a + L.people.filter((p) => prSCell(it, p).s === 'done').length, 0);
      return `<section class="card pr-sec">
        <div class="card-head"><h2>${esc(sec.title)}</h2>${sec.note ? `<span class="meta">${esc(sec.note)}</span>` : ''}</div>
        <div class="pr-scroll"><table class="pr-tbl">
          <thead><tr><th class="pr-doc">서류</th>${two ? '<th class="pr-kd">구분</th>' : ''}${L.people.map((p) => `<th class="${p === me ? 'me' : ''}">${esc(p)}</th>`).join('')}</tr></thead>
          <tbody>${items.map((it) => `<tr class="${it.seal ? 'pr-r1' : ''}">
            <td class="pr-doc"${it.seal ? ' rowspan="2"' : ''}><div class="pr-t">${esc(it.title)}${prDue(it, L.people.every((p) => prPDone(it, p)))}${prMemoBtn(it)}</div>${it.detail ? `<div class="pr-det">${esc(it.detail)}</div>` : ''}${prDueEdit(it)}${prMemo(it)}</td>
            ${two ? '<td class="pr-kd">서류 준비</td>' : ''}${L.people.map((p) => `<td class="${p === me ? 'me' : ''}">${prPCell(it, p)}</td>`).join('')}
          </tr>${it.seal ? `<tr><td class="pr-kd" title="${esc(it.seal)}">인감 날인</td>${L.people.map((p) => `<td class="${p === me ? 'me' : ''}">${prPCell(it, p, true)}</td>`).join('')}</tr>` : ''}`).join('')}</tbody>
        </table></div>
        <div class="pr-foot">${two ? `서류 준비 ${done}/${need}, 인감 날인 ${kd}/${kn}` : `서류 준비 ${done}/${need}`}</div>
      </section>`;
    }
    return `<section class="card pr-sec">
      <div class="card-head"><h2>${esc(sec.title)}</h2>${sec.note ? `<span class="meta">${esc(sec.note)}</span>` : ''}${sec.folder ? `<a class="btn sm act" href="${esc(prFolder(sec.folder))}">${ico('folder', 'sm')}<span>${esc(sec.folderLabel || '회사 서류 폴더')}</span></a>` : ''}</div>
      ${two ? '<div class="pr-twh"><span><i>서류 </i>준비</span><span><i>인감 </i>날인</span><span>서류</span><span>담당</span></div>' : ''}<ul class="pr-co">${items.map((it) => prCoLi(L, it, me, false, two)).join('')}</ul>
    </section>`;
  }).join('');
  if (hide && !/class="card pr-sec/.test(secs)) secs += '<section class="card pr-sec"><div class="empty">남은 서류 없음</div></section>';
  const view = L.byDate && fv === 'list' ? `<div class="${L.xlsx || L.fileDir ? 'seg' : 'deal-sub'} pr-view" role="group" aria-label="보기">${[['date', '날짜별'], ['doc', '서류별']].map(([k, l]) => `<button type="button" data-view="${k}" class="${(byDay ? 'date' : 'doc') === k ? 'on' : ''}" aria-pressed="${(byDay ? 'date' : 'doc') === k}">${l}</button>`).join('')}</div>` : '';
  // 위 한 줄(2027-01-01): 왼쪽은 보기, 오른쪽은 D-day와 도구. GP 등록 탭 바로 아래에 보기 단추가 오게
  root.innerHTML = `<div class="pr-top">${prFvBar(L, fv)}${view}<div class="tools">
      ${L.date ? `<span class="chip ${dd < 0 ? '' : dd <= 14 ? 'red' : 'blue'}"><span class="pr-ev">${esc(L.event || '')}</span>&nbsp;${prMD(L.date)}${dd > 0 ? ` D-${dd}` : dd === 0 ? ' 오늘' : ''}</span>` : ''}
      ${fv === 'list' ? `<button type="button" class="btn sm pr-hide" data-hide aria-pressed="${hide}">완료 숨기기</button>` : ''}${L.folder ? `<a class="btn sm pr-dir" aria-label="서류 폴더" href="${esc(prFolder(L.folder))}">${ico('folder', 'sm')}<span>서류 폴더</span></a>` : ''}</div></div>
    ${fv === 'list' ? sum + secs : fv === 'left' ? sum + prLeftHtml(L) : prFvBody(L, fv)}
    ${L.src && fv === 'list' ? `<div class="pr-src">목록 근거: ${esc(L.src)}</div>` : ''}`;
  prFvWire(root, L, fv);
  root.querySelectorAll('.pr-top > .deal-sub').forEach(segFit);
  root.querySelectorAll('.pr-xl tbody tr').forEach((tr) => tr.addEventListener('click', () => { if (isMobile() && !String(getSelection())) tr.classList.toggle('open'); })); // 폰: 네 줄로 줄인 칸을 눌러 모두 보기

  root.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => { prViewSet(key, b.dataset.view); prDraw(); }));
  $('[data-hide]', root)?.addEventListener('click', () => { viewSet(`prep.hide.${key}`, !hide); prDraw(); $('[data-hide]', root)?.focus({ preventScroll: true }); });
  const subToggle = (id) => { const o = prSubOpen(); if (o.has(id)) o.delete(id); else o.add(id); viewSet('prep.subopen', [...o]); prDraw(); root.querySelector(`[data-subopen="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }); };
  root.querySelectorAll('[data-subopen]').forEach((b) => b.addEventListener('click', () => subToggle(b.dataset.subopen)));
  root.querySelectorAll('.pr-co li.pr-has').forEach((li) => li.addEventListener('click', (e) => { // 줄의 빈 곳을 눌러도 펼치고 접기(체크, 담당, 날짜, 메모, 하위 목록은 빼고)
    if (e.target.closest('button, a, select, input, textarea, .pr-subs, .pr-medit, .pr-dedit, .pr-memo')) return;
    subToggle(li.dataset.prItem);
  }));
  root.querySelectorAll('[data-sub]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.sub, it = CSS.escape(b.closest('li')?.dataset.prItem || ''), to = PR.d.state[id]?.s === 'done' ? 'todo' : 'done', st = { s: to, ...prStamp() };
    prAct((d) => { d.state[id] = st; });
    // 다시 그린 뒤 같은 칸으로(완료 숨기기로 사라졌으면 같은 항목의 다음 칸, 없으면 '서류 n/m' 단추)
    (root.querySelector(`[data-sub="${CSS.escape(id)}"]`) || root.querySelector(`li[data-pr-item="${it}"] [data-sub]`) || root.querySelector(`[data-subopen="${it}"]`))?.focus({ preventScroll: true });
  }));
  $('[data-fold]', root)?.addEventListener('click', () => { viewSet('prep.past', !viewGet('prep.past', false)); prDraw(); });
  root.querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.id, p = b.dataset.p, it = L.sections.flatMap((s) => s.items).find((x) => x.id === id); if (!it) return;
    const sl = !!b.dataset.seal, k = sl ? prSk(it) : id, to = PR_NEXT[(sl ? prSCell : prCell)(it, p).s], st = { s: to, ...prStamp() };
    prAct((d) => { (d.state[k] ||= {})[p] = st; }); prXlMark(key, id);
  }));
  root.querySelectorAll('[data-co]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.co, it = L.sections.flatMap((s) => s.items).find((x) => x.id === id); if (!it) return;
    const to = prCo(it).s === 'done' ? 'todo' : 'done', st = { s: to, ...prStamp() };
    prAct((d) => { d.state[id] = { owner: it.owner || '', ...(d.state[id] || {}), ...st }; }); prXlMark(key, id);
  }));
  root.querySelectorAll('[data-coseal]').forEach((b) => b.addEventListener('click', () => {
    const it = L.sections.flatMap((s) => s.items).find((x) => x.id === b.dataset.coseal); if (!it) return;
    const st = { s: prSCo(it).s === 'done' ? 'todo' : 'done', ...prStamp() };
    prAct((d) => { d.state[prSk(it)] = st; }); prXlMark(key, it.id);
  }));
  root.querySelectorAll('[data-ask]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.ask, st = { s: PR.d.state[id]?.s === 'done' ? 'todo' : 'done', ...prStamp() };
    prAct((d) => { d.state[id] = st; });
  }));
  if (fv === 'left') root.querySelectorAll('[data-co], [data-coseal], [data-p]').forEach((b) => b.addEventListener('click', () => toast('완료로 바꿨습니다. 되돌리기는 체크리스트에서')));
  root.querySelectorAll('[data-own]').forEach((sel) => sel.addEventListener('change', () => {
    const id = sel.dataset.own, it = L.sections.flatMap((s) => s.items).find((x) => x.id === id); if (!it) return;
    const owner = sel.value;
    prAct((d) => { d.state[id] = { s: 'todo', ...(d.state[id] || {}), owner }; });
  }));
  root.querySelectorAll('[data-medit]').forEach((b) => b.addEventListener('click', () => {
    if (PR.edit && PR.draft.trim() !== (PR.d.memos[PR.edit]?.t || '') && !confirm('쓰던 메모를 버리고 다른 메모를 열까요?')) return;
    PR.edit = b.dataset.medit; PR.draft = PR.d.memos[PR.edit]?.t || ''; prDraw();
    const ta = $('[data-mtext]', root); ta?.focus(); ta?.setSelectionRange(ta.value.length, ta.value.length);
  }));
  const ta = $('[data-mtext]', root);
  if (ta) {
    ta.addEventListener('input', () => { PR.draft = ta.value; });
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.isComposing) { e.preventDefault(); $('[data-msave]', root)?.click(); }
      if (e.key === 'Escape') { e.preventDefault(); if (prDirty() && !confirm('쓰던 메모를 버릴까요?')) return; $('[data-mcancel]', root)?.click(); }
    });
  }
  $('[data-mcancel]', root)?.addEventListener('click', () => { PR.edit = null; PR.draft = ''; prDraw(); });
  // 항목 날짜 고치기: 목록 자료(lists)의 due·when을 바꾼다. 날짜를 비우면 날짜별 보기에서 맨 끝 묶음
  root.querySelectorAll('[data-dedit]').forEach((b) => b.addEventListener('click', () => {
    const it = L.sections.flatMap((s) => s.items).find((x) => x.id === b.dataset.dedit); if (!it) return;
    if (PR.dedit && PR.dedit !== it.id && prDDirty() && !confirm('고치던 날짜를 버리고 다른 항목을 열까요?')) return;
    PR.dedit = it.id; PR.ddue = it.due || ''; PR.dwhen = it.when || ''; prDraw();
    $('[data-ddate]', root)?.focus();
  }));
  const de = $('.pr-dedit', root);
  if (de) {
    de.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing && e.target.matches('input')) { e.preventDefault(); $('[data-dsave]', de)?.click(); }
      if (e.key === 'Escape') { e.preventDefault(); if (prDDirty() && !confirm('고치던 날짜를 버릴까요?')) return; $('[data-dcancel]', de)?.click(); }
    });
    $('[data-dcancel]', de).addEventListener('click', () => { const id = PR.dedit; PR.dedit = null; prDraw(); root.querySelector(`[data-dedit="${CSS.escape(id)}"]`)?.focus(); });
    $('[data-dsave]', de).addEventListener('click', (e) => {
      const id = e.currentTarget.dataset.dsave, due = $('[data-ddate]', de).value, when = $('[data-dwhen]', de).value;
      if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) { toast('날짜를 확인하세요'); return; }
      PR.dedit = null;
      if (due === PR.ddue && when === PR.dwhen) { prDraw(); return; }
      prAct((d) => {
        const it = (d.lists?.[key]?.sections || []).flatMap((s) => s.items || []).find((x) => x.id === id); if (!it) return;
        if (due) it.due = due; else delete it.due;
        if (when) it.when = when; else delete it.when;
      });
      root.querySelector(`[data-dedit="${CSS.escape(id)}"]`)?.focus();
    });
  }
  $('[data-msave]', root)?.addEventListener('click', (e) => {
    const id = e.currentTarget.dataset.msave, t = PR.draft.trim(), m = t ? { t, ...prStamp() } : null;
    PR.edit = null; PR.draft = '';
    if (t === (PR.d.memos[id]?.t || '')) { prDraw(); return; }
    prAct((d) => { if (m) d.memos[id] = m; else delete d.memos[id]; });
  });
}
// 쓰던 메모(저장된 글과 다를 때)나 아직 저장 중인 변경이 있으면 새로 고침, 탭 닫기, 메뉴 이동 전에 묻는다
const prDDirty = () => { const de = document.querySelector('#pr-root .pr-dedit'); return !!PR.dedit && !!de && (de.querySelector('[data-ddate]').value !== PR.ddue || de.querySelector('[data-dwhen]').value !== PR.dwhen); };
const prDirty = () => (!!PR.edit && PR.draft.trim() !== (PR.d?.memos?.[PR.edit]?.t || '')) || prDDirty();
window.addEventListener('beforeunload', (e) => { if (prDirty() || PR.busy) { e.preventDefault(); e.returnValue = ''; } });
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href^="#"], [data-dt]'); if (!a || !prOn() || !prDirty()) return;
  const to = a.getAttribute('href') || a.dataset.dt; if (!to || to === location.hash) return;
  if (confirm('쓰던 내용이 저장되지 않습니다. 이동할까요?')) { PR.edit = null; PR.draft = ''; PR.dedit = null; return; }
  e.preventDefault(); e.stopImmediatePropagation();
}, true);
// 다른 창에서 돌아오면 다른 분이 바꾼 체크를 다시 읽는다
window.addEventListener('focus', () => {
  if (!prOn() || PR.busy || Date.now() - PR.at < 5000 || prTyping()) return;
  prLoad().then((ok) => { if (ok && prOn()) prDraw(); }).catch(() => {});
});
