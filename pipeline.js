/* SPACE WORKS — 딜소싱 › 파이프라인: 개인 소개 딜과 다른 탭(신규상장·상장 준비·펀드 만기·입찰딜 등)에서 올린 딜을 단계별로 관리하는 보드
   데이터: 회사 OneDrive SPACE WORKS/data/pipeline.json — 탁지원·대표님 두 분, 세 사람이 같이 고친다.
   항목 형식은 05. 딜소싱\_자동화\딜레이더\CONTRACT.md 의 pipeline (매일 엑셀 통합 작업도 같은 파일을 읽는다).
   진입: renderPipeline(host) — host 안에만 그린다. 딜 하나 단독 화면은 renderPipelineSolo(#pipeline/<id>, 맨 아래). 홈 카드: pipeHomeBlock(). 다른 탭 상세 버튼: pipeHas(ref)·pipeAdd({...}), '있음' 링크에 data-pp-ref="<ref>"를 달면 그 딜 단독 화면으로 간다.
   app.js 전역($, esc, pad, ymd, parse, today, addDays, diffDays, md, ico, toast, G, PEOPLE, openSheet, fixYmd)과 graph.js 의 STORE 를 쓴다.
   컨택 플랜(펼친 행 아래)·전화할 곳 목록(2026-11-14): fs.json cp를 읽고, 메일 초안은 mail.js mailLoadSig·MAIL_FONT를 쓴다. 아래 '컨택 플랜' 묶음 참고. */

const PP_STAGES = ['발굴', '검토', '미팅', '실사', '투자심의', '완료', '드롭'];
const PP_END = ['완료', '드롭'];            // '진행 중'에서 빼는 단계
const PP_HOT = ['미팅', '실사', '투자심의'];  // 목록 칩을 파랑으로
const PP_SRCS = ['소개', '투자 라운드', '신규상장', '상장 준비', '펀드 만기', '입찰딜', '행사·IR', '상폐 위험·CB', '오너기업', '중복상장', '소비재', '딥테크', 'SI 타깃', '산업 리서치', '기타'];
// 분류(type, 2026-12-06 사용자 "1. 바이아웃 2. Pre-IPO 3. Growth Cap 4. 상장 딜(CB, EB 등)"). 비면 미분류.
// 옛 유형 경영권·프리IPO는 새 이름으로 보고, 메자닌·구주·기타는 미분류로 본다(다른 탭 pipeAdd가 옛 이름을 넘겨도 ppCreate가 바꿔 저장)
const PP_TYPES = ['바이아웃', 'Pre-IPO', 'Growth Cap', '상장 딜'];
const PP_TYPE_OLD = { 경영권: '바이아웃', 프리IPO: 'Pre-IPO' };
const PP_NOCLS = '미분류';
const ppType = (x) => { const t = PP_TYPE_OLD[x?.type] || x?.type; return PP_TYPES.includes(t) ? t : ''; };
// 구분(kind) = 주간회의 '진행중인 딜' 회사 옆 칸 값. 딜 폴더 이름 '번호. 회사명(구분)'에 들어간다(2026-11-20, 12/18부터 '01. 진행중인 딜' 아래)
const PP_KINDS = ['Buyout', 'Bolt-on', 'Growth Cap.', 'Pre-IPO', 'Series-A', 'Series-B', 'Series-C'];
const ppKindsEl = () => { if (!document.getElementById('pp-kinds')) document.body.insertAdjacentHTML('beforeend', `<datalist id="pp-kinds">${PP_KINDS.map((k) => `<option value="${k}">`).join('')}</datalist>`); };
const PP_SORTS = [['next', '다음 연락일순'], ['at', '최근 수정순'], ['created', '등록일순']];

// 머리줄 ⓘ 설명(app.js infoOpen)
TAB_INFO['deals/pipeline'] = { title: '파이프라인', rows: [
  ['무엇인가', '실제로 검토하는 딜을 한곳에서 관리하는 목록입니다. 소개받은 딜과 다른 탭에서 \'파이프라인에 올리기\'로 넘긴 딜이 같이 들어옵니다.'],
  ['왜 보나', '누가 어떤 딜을 어디까지 봤고 다음에 무엇을 할지를 세 사람이 같이 봅니다.'],
  ['어떻게 보나', [
    '단계: 발굴 → 검토 → 미팅 → 실사 → 투자심의 → 완료(그만 보면 드롭).',
    '딜마다 분류(바이아웃, Pre-IPO, Growth Cap, 상장 딜), 소개자, 담당, 다음 할 일과 날짜를 적습니다. 분류는 딜 화면 진행 묶음에서 고르고, 고르지 않은 딜은 미분류입니다.',
    '목록 위 분류 칩으로 네 분류와 미분류를 나눠 봅니다.',
    '다음 할 일 날짜가 7일 안이거나 지난 딜은 대시보드 홈 카드에도 뜹니다.',
    '발굴, 검토 단계 딜은 하루 두 번 컨택 플랜이 자동으로 만들어집니다. 딜 화면의 컨택 플랜 묶음에 키맨, 연락 루트, 메일 초안, 전화 순서가 보입니다.',
    '단계는 목록의 단계 칸을 눌러 바꿉니다. 드롭이나 완료로 바꾼 딜은 목록에서 빠지고 위의 드롭, 완료 칸에서 볼 수 있습니다.',
    '회사를 누르면 그 딜 화면이 브라우저 새 탭으로 열립니다. 진행, 팩트시트, 검토 노트, 컨택 플랜, 딜 노트, 자료가 위에서 아래로 이어집니다.',
    '진행 중 목록은 많이 진행된 단계부터 묶여 있습니다. 회사 이름 아래 날짜는 마지막으로 기록하거나 고친 날입니다.',
    '검토 노트, 딜 노트, 자료는 공용 폴더 06. 진행중인 딜 안의 딜 폴더 하나에 모입니다.',
    '주간회의 진행중인 딜은 01. 진행중인 딜 폴더에 \'번호. 회사명(분류)\'로 있습니다. 분류는 M&A, Pre-IPO, Growth Cap 셋이고, 번호는 주간회의 순서입니다. 주간회의에 아직 없는 딜은 00. 발굴 단계 폴더에 올린 순서 번호로, 그만 본 딜은 99. DROP 폴더에 번호 없이 있습니다.',
    '딜 폴더 번호와 자리는 매주 화요일 오후 1시에 자동으로 정리됩니다.',
    '딜 노트는 그 폴더의 02. 작성자료에 저장되고 업무일지·회의록 목록에도 \'딜\' 표시로 함께 보입니다.',
    '파이프라인에 올린 딜은 팩트시트를 자동으로 요청합니다. 오전 11시와 오후 4시에 만들어집니다.',
    '새로 올린 딜은 PC가 첫 검토를 자동으로 합니다. 공개정보 조사, 검토 노트와 미팅 질문지, 1차 RFI, 기업분석보고서가 공용 폴더 05. 딜소싱의 07. 파이프라인 검토에 쌓이고, 딜 화면 자료 묶음에 진행 상태와 함께 보입니다. 딜 폴더를 만들면 그 폴더로 옮겨집니다.',
    '자료 묶음 맨 위에는 팩트시트에 쓰인 기사와 자료 링크가 모여 있습니다.',
    '모회사와 함께 쓰는 텔레그램 방에서 그 회사 얘기가 나오면 딜 화면 팩트시트 아래에 모회사 의견 묶음이 생깁니다. 날짜, 말한 분, 요지가 보이고 원문을 펼쳐 볼 수 있습니다. 매일 아침 정리됩니다.',
  ]],
  ['그래서 할 일', [
    '소개받은 딜은 \'새 딜\'로 바로 넣습니다.',
    '미팅·실사가 끝날 때마다 단계와 다음 할 일 날짜를 고칩니다. 날짜와 할 일은 다음 연락 칸을 눌러 바로 고치고, 나머지는 딜 화면 진행 묶음의 \'정보 고치기\'에서 고칩니다.',
    '메일을 보내거나 전화한 뒤에는 목록의 컨택 칸에서 골라 주세요. 메일과 전화는 다음 연락일과 다음 할 일이 채워지고, 남긴 메모는 메모 칸에 보입니다. 다음 할 일은 딜 화면의 진행 묶음에 있습니다.',
    '\'전화할 곳\'을 누르면 전화할 회사와 번호, 찾을 부서가 한 목록으로 나옵니다.',
    '직접 만들고 싶으시면 \'프롬프트 복사\'를 눌러 Claude나 ChatGPT에 붙여 넣으세요. 회사 공용 프롬프트는 공용 폴더 05. 딜소싱의 \'컨택 플랜 프롬프트\'이고, 고치면 자동 작성에도 반영됩니다.',
    '검토를 시작한 딜은 딜 화면 검토 노트 묶음에서 \'폴더 만들기\'를 누르고, IR이나 재무 자료는 그 폴더에 올려 주세요. 검토 내용은 검토 노트 묶음에서 바로 고칠 수 있습니다.',
    '그만 볼 딜은 지우지 말고 드롭으로 둡니다. 나중에 같은 딜이 다시 와도 이력이 남습니다.',
  ]],
] };
// ref 앞부분 → 그 딜이 있는 탭
const PP_TABS = { ipo: ['#deals/ipo', '신규상장'], yesim: ['#deals/yesim', '상장 준비'], sell: ['#deals/sell', '펀드 만기'], bids: ['#deals/bids', '입찰딜'], events: ['#deals/events', '행사·IR'], facts: ['#deals/facts', '팩트시트'], delist: ['#deals/delist', '상폐 위험·CB'], lowpbr: ['#deals/lowpbr', '저PBR 우량'], heir: ['#deals/heir', '오너기업'], dup: ['#deals/dup', '중복상장'], cons: ['#deals/cons', '소비재'], deep: ['#deals/deep', '딥테크'], round: ['#deals/round', '투자 라운드'], si: ['#deals/si', 'SI 타깃'], space: ['#deals/space', '우주·방산'] };
// ref → 탭. PE 쪽 ref(pe:heir:… · pe:dup:…)는 오너기업·중복상장 탭으로
const ppTabOf = (ref) => { const p = String(ref || '').split(':'); if (p[0] === 'ind') return [`#industry/${p[1]}/ipick`, '산업 리서치']; /* 산업 리서치 › 주목 기업 ind:<산업>:<이름>(industry.js, 12/22) */ return PP_TABS[p[0] === 'pe' ? (p[1] === 'dup' ? 'dup' : 'heir') : p[0]]; };
const PP_HASH = '#deals/pipeline';
const PP_TTL = 5 * 60000;
const PP_WD = '일월화수목금토';

// 새로 고친 뒤에도 보던 검색어·단계·정렬을 이어 보게 창마다 기억한다(app.js viewGet·viewSet). 지워진 딜 id는 그리지 않을 뿐이다
const PP_VIEW = viewGet('pp', null) || {};
const ppS = {
  items: [], version: null, at: 0, loading: null, dirty: new Map(), saving: Promise.resolve(), host: null,
  q: typeof PP_VIEW.q === 'string' ? PP_VIEW.q : '', stage: typeof PP_VIEW.stage === 'string' ? PP_VIEW.stage : 'live',
  sort: typeof PP_VIEW.sort === 'string' ? PP_VIEW.sort : 'next', solo: null, // solo: 단독 화면 #pipeline/<id>의 딜 id
  cls: [...PP_TYPES, PP_NOCLS].includes(PP_VIEW.cls) ? PP_VIEW.cls : '', // 분류 칩('' = 전체)
  focus: null, field: null, ime: false, redraw: false,
  view: PP_VIEW.view === 'call' ? 'call' : 'list', // 'call' = 전화할 곳 목록
  cp: null, cpAt: 0, cpLoading: null, cpErr: '', cpCo: {}, cpMore: new Set(), cpDraft: {}, cpBusy: new Set(), cpMail: new Set(), edit: new Set(), // 컨택 플랜(fs.json)
};
const ppViewSave = () => viewSet('pp', { q: ppS.q, stage: ppS.stage, sort: ppS.sort, view: ppS.view, cls: ppS.cls });

/* ---------- 데이터 ---------- */
// 파일은 배열이어야 한다. 다른 모양이거나 깨졌으면 덮어쓰지 않도록 읽기부터 멈춘다
const PP_BAD = '파이프라인 자료 형식이 올바르지 않습니다';
// 옛 출처 이름은 읽을 때 새 이름으로(다음 저장 때 파일에도 반영).
// 출처: 11/17 매각희망 → FI 회수, 11/18 FI 회수 → 구주 매물, 11/25 구주 매물 → 펀드 만기, 예심청구 → 상장 준비, 옛 PE 앵글 탭 → 오너기업·중복상장.
// 펀드 만기 안의 새 'PE 앵글' 보기(ref sell:pe:…)는 출처를 '펀드 만기'로 저장하므로 옛 'PE 앵글' 출처 고침(ppFixOld)과 겹치지 않는다.
// 딜 폴더(folder): 11/20 공용 06. 진행중인 딜로 옮기며 pipeline.json 값을 바로 고침. 12/18부터 그 아래 00. 발굴 단계, 01. 진행중인 딜(번호), 99. DROP 세 갈래.
// 번호, 구분, 갈래 옮기기는 deal_order.py(05. 딜소싱 _자동화 딜 폴더 순서)가 매주 화요일 13:00 예약 작업 '유니버스 딜 폴더 정리'로 맞추고 folder 값도 고친다
const PP_SRC_OLD = { 매각희망: '펀드 만기', 'FI 회수': '펀드 만기', '구주 매물': '펀드 만기', 예심청구: '상장 준비' };
function ppFixOld(x) {
  if (!x) return;
  if (PP_SRC_OLD[x.src]) x.src = PP_SRC_OLD[x.src];
  else if (x.src === 'PE 앵글') x.src = String(x.ref || '').startsWith('pe:dup:') ? '중복상장' : '오너기업';
}
const ppArr = (v) => { if (!Array.isArray(v)) throw new Error(PP_BAD); v.forEach(ppFixOld); return v; };
const ppRead = () => STORE.readJSON('pipeline').catch((e) => { throw e instanceof SyntaxError ? new Error(PP_BAD) : e; });

function pipeLoad(force) {
  if (!force && ppS.at && Date.now() - ppS.at < PP_TTL) return Promise.resolve();
  if (!ppS.loading) {
    ppS.loading = (async () => {
      // 저장 대기 중에 읽으면 대기 변경이 덮이므로 저장이 끝난 뒤 읽고, 아직 못 보낸 변경은 다시 얹는다
      let r, s;
      do {
        s = ppS.saving; await s.catch(() => {});
        r = await ppRead();
      } while (s !== ppS.saving);
      ppS.items = ppApplyDirty(ppArr(r.items));
      ppS.version = r.version;
      ppS.at = Date.now();
    })().finally(() => { ppS.loading = null; });
  }
  return ppS.loading;
}

// 파일 수정자 표시 이름에서 이름만("탁지원/대리/…" → "탁지원"). 딜 노트 머리 '누가 수정'에 쓴다
const ppPerson = (s) => (typeof dispName === 'function' ? dispName(s) : String(s || '').split('/')[0].trim());
const ppNow = () => { const d = new Date(); return `${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
// 로그인한 사람 이름: 담당 목록(PEOPLE)과 같은 표기로(app.js 일정 담당자와 같은 방식)
const ppMe = () => {
  const n = typeof myName === 'function' ? myName() : String(G.account?.name || '').split('/')[0].replace(/\s*\(.*\)$/, '').trim();
  return (typeof PEOPLE !== 'undefined' && Array.isArray(PEOPLE) && PEOPLE.find((p) => n.includes(p))) || n;
};
const ppKey = (s) => String(s || '').replace(/\(주\)|㈜|주식회사|\s/g, '').toLowerCase();
const ppOk = (x) => !!x && typeof x === 'object' && !!x.id && !!x.name && !x.deleted;
const ppStage = (x) => (PP_STAGES.includes(x.stage) ? x.stage : '발굴');
const ppLive = (x) => !PP_END.includes(ppStage(x));
const ppNext = (x) => (/^\d{4}-\d{2}-\d{2}$/.test(x.next || '') ? x.next : '');
// 목록 '다음 연락' 칸: 날짜와 남은 날. 날짜가 없고 할 일이 '멈춤'이면 멈춤(컨택 횟수를 채움, ppCpLog)
function ppNextHTML(x, nx = ppNext(x)) {
  if (nx) { const [rel, c] = ppRel(nx); return [`<span class="pp-d">${ppMd(nx)}</span><div class="ipo-sub">${rel}</div>`, c ? ` ${c}` : '']; }
  return String(x.action || '').startsWith('멈춤') ? ['<span class="pp-d">멈춤</span>', ' none'] : [ppDash, ' none'];
}
// 목록과 딜 화면의 '다음 연락' 칸: 누르면 날짜와 할 일을 고치는 창(ppNextSheet). 비었으면 흐린 '날짜 정하기'
function ppNextCell(x) {
  const [h, c] = ppNextHTML(x), set = h !== ppDash;
  return `<div class="pp-c-next${set ? c.replace(' none', '') : ''}"><button type="button" class="pp-nx${set ? '' : ' pp-nx0'}" data-pp-nx aria-label="${esc(x.name)} 다음 연락">${set ? h : '날짜 정하기'}</button></div>`;
}
// 목록 회사 칸의 마지막 기록일: 컨택 기록과 딜을 고친 날 가운데 늦은 날
function ppLastDay(x) {
  const d = [ppClLast(x)[0]?.d, String(x.at || '').slice(0, 10)].filter((v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '')).sort().pop();
  return d ? `${diffDays(today(), d) < 300 ? md(d) : yymd(d)} 기록` : '';
}
const ppFind = (id) => ppS.items.find((x) => ppOk(x) && x.id === id);

/* 저장: pipeline.json 은 세 사람이 같이 쓴다(편집 공유). ipo.js 표시 저장과 같은 방식.
   dirty = 아직 저장 안 된 변경 {id → {patch(바뀐 필드만, 새 딜은 전부), seq, base(되돌릴 원본, 새 딜은 null), isNew, at, by}}.
   다른 사람이 먼저 저장했으면(409) 최신본을 다시 읽고 바뀐 필드만 얹어 한 번 더 저장한다 — 동시에 추가한 새 딜도 합쳐진다.
   삭제는 deleted: true 로만 표시한다(실제로 빼면 합칠 때 되살아난다). 409가 아닌 실패는 화면을 저장 전으로 되돌린다. */
let ppSeq = 0;

function ppApplyDirty(items) {
  ppS.dirty.forEach((e, id) => {
    const k = items.findIndex((x) => x && x.id === id);
    // 같은 딜(ref)을 다른 분이 먼저 올렸으면 내 새 딜은 버린다(pipeAdd가 그 딜을 돌려준다)
    if (k < 0 && e.isNew && e.patch.ref && items.some((x) => x && !x.deleted && x.ref === e.patch.ref)) { ppS.dirty.delete(id); return; }
    if (k < 0 && !e.isNew) { ppS.dirty.delete(id); return; } // 파일에서 아예 빠진 딜(앱 밖에서 지움)은 고친 칸만으로 되살리지 않는다
    const m = { ...(k >= 0 ? items[k] : null), ...e.patch, id, at: e.at, by: e.by };
    if (k >= 0) items[k] = m; else items.push(m);
  });
  return items;
}

function ppRollback(msg) {
  ppS.dirty.forEach((e, id) => {
    const items = ppS.items, k = items.findIndex((x) => x && x.id === id);
    if (e.base) { if (k >= 0) items[k] = e.base; else items.push(e.base); } else if (k >= 0) items.splice(k, 1);
  });
  ppS.dirty.clear();
  toast(msg);
  ppDraw();
}

function ppSave() {
  let merged = false;
  const gone = [];
  ppS.saving = ppS.saving.catch(() => {}).then(async () => {
    for (let i = 0; i < 3; i++) {
      if (!ppS.dirty.size) return;
      const sent = new Map([...ppS.dirty].map(([id, e]) => [id, { seq: e.seq, patch: { ...e.patch } }]));
      const body = ppS.items.map((x) => (x && typeof x === 'object' ? { ...x } : x));
      try {
        ppS.version = await STORE.writeJSON('pipeline', body, ppS.version);
        // 보내는 동안 또 바뀐 딜은 남겨 두고 다음 저장에 태운다. 이때 방금 저장된 상태를 되돌릴 기준(base)으로, 그 뒤에 바뀐 칸만 patch로 둔다
        // (안 그러면 다음 저장이 실패할 때 이미 저장된 칸까지 되돌린 채 다음 저장이 서버를 덮고, 409 때는 이미 저장한 칸을 다시 얹어 다른 분 변경을 덮는다)
        sent.forEach((s, id) => {
          const d = ppS.dirty.get(id); if (!d) return;
          if (d.seq === s.seq) { ppS.dirty.delete(id); return; }
          const b = body.find((m) => m && m.id === id);
          d.base = b ? { ...b } : null; d.isNew = false;
          d.patch = Object.fromEntries(Object.entries(d.patch).filter(([k, v]) => !(k in s.patch) || s.patch[k] !== v));
        });
        return;
      } catch (e) {
        if (e.status !== 409) { ppRollback(e.status === 403 ? '편집 권한이 없습니다.' : '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.'); return; }
        try {
          const r = await ppRead();
          const items = ppArr(r.items);
          ppS.dirty.forEach((d, id) => {
            const x = items.find((m) => m && m.id === id);
            d.base = x ? { ...x } : null;
            if (x?.deleted && !d.patch.deleted) gone.push(id); // 고치는 사이 다른 분이 지웠다
          });
          ppS.items = ppApplyDirty(items); ppS.version = r.version;
          merged = true;
        } catch (e2) { ppRollback(e2.message === PP_BAD ? `저장하지 못했습니다. ${PP_BAD}.` : '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.'); return; } // 그사이 파일이 깨졌으면 덮어쓰지 않는다
      }
    }
    ppRollback('다른 분이 동시에 수정 중입니다. 잠시 후 다시 시도해 주세요.');
  }).finally(() => {
    if (gone.length) toast('다른 분이 삭제한 딜입니다.');
    if (merged) ppDraw(); // 다른 분이 바꾼 내용도 화면에 반영
  });
  return ppS.saving;
}

function ppTouch(id, patch) {
  const m = ppS.items.find((x) => x && x.id === id); if (!m) return null;
  const prev = ppS.dirty.get(id);
  const e = { patch: { ...prev?.patch, ...patch }, seq: ++ppSeq, base: prev ? prev.base : { ...m }, isNew: !!prev?.isNew, at: ppNow(), by: ppMe() };
  Object.assign(m, patch, { at: e.at, by: e.by });
  ppS.dirty.set(id, e);
  return m;
}

// 새 딜도 patch(전체 필드)로 dirty에 둔다 — 다른 분이 동시에 추가한 딜과 합쳐진다. id = 시각 + 난수
function ppCreate(f) {
  const at = ppNow(), by = ppMe();
  let id;
  do { id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`; } while (ppS.items.some((x) => x && x.id === id));
  const item = {
    id, name: f.name, src: f.src || '기타', ref: f.ref || '', type: ppType(f), kind: f.kind || '', introducer: f.introducer || '',
    stage: PP_STAGES.includes(f.stage) ? f.stage : '발굴', owner: f.owner ?? by, next: f.next || '', action: f.action || '', note: f.note || '', created: at,
  };
  ppS.items.push({ ...item, at, by });
  ppS.dirty.set(id, { patch: item, seq: ++ppSeq, base: null, isNew: true, at, by });
  return id;
}

function ppSet(id, patch) {
  const x = ppFind(id); if (!x) return;
  const p = {};
  Object.keys(patch).forEach((k) => { if ((x[k] ?? '') !== patch[k]) p[k] = patch[k]; });
  if (!Object.keys(p).length) return;
  ppTouch(id, p);
  ppPaint(id);
  ppSave();
}

/* ---------- 다른 탭에서 부르는 것 ---------- */
// 로드 전이면 false. 지운 딜은 없는 것으로 본다
function pipeHas(ref) {
  return !!ref && ppS.at > 0 && ppS.items.some((x) => x && !x.deleted && x.ref === ref);
}

// 같은 ref(ref가 비었으면 같은 이름+출처)가 이미 있으면 그 딜을, 아니면 새로 올린 딜을 돌려준다. 저장 실패면 null
async function pipeAdd({ name, src, ref, type, introducer } = {}) {
  const nm = String(name || '').trim(); if (!nm) return null;
  try { await pipeLoad(Date.now() - ppS.at > 30000); } catch (e) { toast(e.message); return null; }
  const rf = String(ref || '').trim(), sc = String(src || '').trim() || '기타';
  const same = (x) => x && !x.deleted && (rf ? x.ref === rf : ppKey(x.name) === ppKey(nm) && (x.src || '') === sc);
  const dup = ppS.items.find(same);
  if (dup) { toast('이미 파이프라인에 있습니다'); return { ...dup }; }
  const id = ppCreate({ name: nm, src: sc, ref: rf, type: String(type || '').trim(), introducer: String(introducer || '').trim() });
  ppDraw();
  try { await ppSave(); } catch { /* ppSave가 되돌리고 알린다 */ }
  const mine = ppS.items.find((x) => x && x.id === id && !x.deleted);
  if (mine) { toast('파이프라인에 올렸습니다'); return { ...mine }; }
  const other = rf ? ppS.items.find(same) : null;
  if (other) { toast('이미 파이프라인에 있습니다'); ppDraw(); return { ...other }; }
  return null;
}

/* ---------- 표시 형식 ---------- */
const ppDay = (s) => yymd(s);
const ppMd = (s) => `${yymd(s)} (${PP_WD[parse(s).getDay()]})`;
const ppRel = (s) => { const n = diffDays(s, today()); return n < 0 ? [`${-n}일 지남`, 'over'] : n === 0 ? ['오늘', 'today'] : n === 1 ? ['내일', ''] : [`D-${n}`, '']; };
const ppBy = (x) => (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(x.at || '') ? `${esc(x.by || '')} ${esc(ppDay(x.at.slice(0, 10)))} ${esc(x.at.slice(11, 16))}` : '');
// 목록 줄 단계: 칩 모양 고르는 칸(2026-11-16 사용자: 단계는 목록에서 바꾸고 펼친 칸 위는 탭만)
const ppStSel = (x) => { const st = ppStage(x);
  return `<select class="pp-stsel ipo-st${PP_HOT.includes(st) ? ' s-1' : st === '완료' ? ' pp-done' : st === '드롭' ? ' pp-drop' : ''}" data-pp-stsel aria-label="${esc(x.name)} 단계">${PP_STAGES.map((s) => `<option${s === st ? ' selected' : ''}>${s}</option>`).join('')}</select>`; };
const ppChip = (st) => `<span class="ipo-st${PP_HOT.includes(st) ? ' s-1' : st === '완료' ? ' pp-done' : st === '드롭' ? ' pp-drop' : ''}">${esc(st)}</span>`;
const ppDash = '<span class="muted">–</span>';
const ppPeople = () => [...new Set([...(typeof PEOPLE !== 'undefined' && Array.isArray(PEOPLE) ? PEOPLE : []), ppMe()].filter(Boolean))];

function ppOpts(list, cur, blank) {
  const v = cur || '', all = [...list, ...(v && !list.includes(v) ? [v] : [])];
  return (blank != null ? `<option value=""${v ? '' : ' selected'}>${blank}</option>` : '')
    + all.map((o) => `<option value="${esc(o)}"${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('');
}

/* ---------- 목록 ---------- */
const ppCls = (x) => ppType(x) || PP_NOCLS;
// cls: 분류 칩('' = 전체). 칩 건수는 단계·검색만 건 목록(ppList(''))에서 센다
function ppList(cls = ppS.cls) {
  const q = ppS.q.trim().toLowerCase();
  const list = ppS.items.filter((x) => ppOk(x) && (ppS.stage === 'live' ? ppLive(x) : ppStage(x) === ppS.stage) && (!cls || ppCls(x) === cls)
    && (!q || [x.name, x.src, x.introducer, ppCls(x), x.kind, x.owner, x.action, x.note, ppStage(x)].join(' ').toLowerCase().includes(q)));
  const s = (v) => String(v || '');
  const by = {
    next: (a, b) => (ppNext(a) || '9999').localeCompare(ppNext(b) || '9999') || s(b.at).localeCompare(s(a.at)),
    at: (a, b) => s(b.at).localeCompare(s(a.at)) || s(b.created).localeCompare(s(a.created)),
    created: (a, b) => s(b.created).localeCompare(s(a.created)),
  }[ppS.sort] || (() => 0);
  return list.sort(by);
}
function ppClsHtml() {
  const base = ppList(''), n = (k) => base.filter((x) => ppCls(x) === k).length;
  return [['', '전체', base.length], ...[...PP_TYPES, PP_NOCLS].map((k) => [k, k, n(k)])]
    .map(([k, l, c]) => `<button type="button" data-pp-cls="${esc(k)}" class="${ppS.cls === k ? 'on' : ''}" aria-pressed="${ppS.cls === k}">${esc(l)}<span class="n">${c}</span></button>`).join('');
}

// 머리글 칸도 같은 이름표를 달아 좁은 폭에서 값 칸과 함께 숨긴다. 단계 머리글은 칩 안 글자 시작선(10)에 맞춘다
const PP_HEAD = `<div class="ipo-head pp-cols"><div class="pp-c-next">다음 연락</div><div class="pp-c-name">회사</div><div class="pp-c-st">단계</div>
  <div class="pp-c-src">출처</div><div class="pp-c-own">담당</div><div class="pp-c-cl">컨택</div><div class="pp-c-memo">메모</div><div class="pp-c-chev"></div></div>`;

/* 목록 '컨택' 칸: 단계 칩처럼 고르는 칩(2026-11-16 사용자 "컨택을 여기서 선택"). 칩 글자는 마지막 기록(날짜 순, 같은 날이면 나중에 단 것),
   고르면 오늘 날짜로 기록하고(ppCpLog와 같이 다음 연락일·할 일도) 메모 창을 띄운다. 메모는 옆 '메모' 칸(ppMemoCell).
   회사가 여럿인 딜(컨택 플랜 cos)은 회사별 묶음으로 고른다 */
function ppClCell(x) {
  const all = Array.isArray(x.cl) ? x.cl.filter((l) => l && typeof l === 'object' && /^\d{4}-\d{2}-\d{2}$/.test(l.d || '')) : [];
  const l = all.map((m, i) => [m, i]).sort((a, b) => a[0].d.localeCompare(b[0].d) || a[1] - b[1]).pop()?.[0];
  const cos = (ppS.cpAt ? ppCpState(x).cos.map((c) => c.co) : []).filter(Boolean);
  const multi = cos.length > 1 || new Set(all.map((m) => m.co).filter(Boolean)).size > 1;
  const opt = (co) => Object.entries(PP_CL).map(([k, t]) => `<option value="${esc(k)}|${esc(co)}">${esc(t)}</option>`).join('');
  const opts = cos.length > 1 ? cos.map((co) => `<optgroup label="${esc(co)}">${opt(co)}</optgroup>`).join('') : opt(cos[0] || x.name);
  const label = l ? `${mdw(l.d)} ${PP_CL_S[l.k] || l.k || ''}` : '기록';
  return `<div class="pp-c-cl"><select class="pp-clsel ipo-st${l ? '' : ' pp-cl0'}" data-pp-clsel aria-label="${esc(x.name)} 컨택 기록"><option value="" selected hidden>${esc(label)}</option>${opts}</select></div>`;
}
// 목록 '메모' 칸(다음 할 일 자리, 2026-11-16 사용자): 마지막 컨택 기록의 메모. 없으면 회사가 여럿일 때 그 기록의 회사 이름
// 누르면 메모 창(ppMemoSheet). 메모가 없으면 흐린 '+ 메모 추가'
function ppMemoCell(x) {
  const [l] = ppClLast(x), m = l ? String(l.memo || '').trim() : '';
  return `<div class="pp-c-memo"><button type="button" class="pp-memo-btn" data-pp-memo title="${m ? '메모 고치기' : '메모 추가'}">${m ? esc(m) : '<span class="pp-memo-add">+ 메모 추가</span>'}</button></div>`;
}
// 마지막 컨택 기록과 그 위치(ppCl 배열 안). 날짜 순, 같은 날이면 나중에 단 것. 없으면 [null, -1]
function ppClLast(x) {
  const r = ppCl(x).map((l, i) => [l, i]).filter(([l]) => /^\d{4}-\d{2}-\d{2}$/.test(l.d || ''))
    .sort((a, b) => a[0].d.localeCompare(b[0].d) || a[1] - b[1]).pop();
  return r || [null, -1];
}
// 목록 메모 칸에서 쓰기: 마지막 기록의 메모를 쓰거나 고친다. 기록이 없는 딜이면 오늘 '기타' 기록으로 남긴다
function ppMemoSheet(id, at) {
  const x = ppFind(id); if (!x || typeof openSheet !== 'function') return;
  const [l, n] = at == null ? ppClLast(x) : [ppCl(x)[at] || null, at]; // at: 딜 화면 컨택 기록에서 고른 기록
  if (at != null && !l) return;
  const what = l ? `${mdw(l.d)} ${PP_CL[l.k] || l.k || ''}${l.co && l.co !== x.name ? ` (${l.co})` : ''} 기록에 붙는 메모` : `오늘 기타 기록으로 남는 메모`;
  openSheet(`<h3>메모</h3><p class="pp-cf-name">${esc(x.name)}<br><span class="muted">${esc(what)}</span></p>
    <textarea class="area pp-clmemo" maxlength="300" placeholder="메모" aria-label="메모">${esc(l?.memo || '')}</textarea>
    <div class="pp-cf-act"><button type="button" class="btn grey" data-cancel>취소</button><button type="button" class="btn primary" data-ok>저장</button></div>`, (el, close) => {
    const ta = el.querySelector('textarea');
    setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 50);
    el.querySelector('[data-cancel]').onclick = close;
    el.querySelector('[data-ok]').onclick = () => {
      const v = ta.value.trim();
      if (l) ppCpMemo(id, n, v);
      else if (v) ppSet(id, { cl: [...ppCl(x), { d: today(), k: 'etc', by: ppMe(), co: x.name, memo: v }] });
      ppCpPaint(id);
      close();
    };
  }, 'pp-sheet');
}

// 다음 연락 칸에서 날짜와 할 일을 바로 고치는 창
function ppNextSheet(id) {
  const x = ppFind(id); if (!x || typeof openSheet !== 'function') return;
  openSheet(`<h3>다음 연락</h3><p class="pp-cf-name">${esc(x.name)}</p>
    <div class="pp-nxf"><div class="field"><label for="pp-nx-d">다음 연락일</label><input class="input" type="date" id="pp-nx-d" value="${ppNext(x)}"></div>
    <div class="field"><label for="pp-nx-a">다음 할 일</label><input class="input" id="pp-nx-a" maxlength="200" autocomplete="off" value="${esc(x.action || '')}"></div></div>
    <div class="pp-cf-act"><button type="button" class="btn grey" data-cancel>취소</button><button type="button" class="btn primary" data-ok>저장</button></div>`, (el, close) => {
    const d = el.querySelector('#pp-nx-d'), a = el.querySelector('#pp-nx-a');
    setTimeout(() => d.focus(), 50);
    el.querySelector('[data-cancel]').onclick = close;
    el.querySelector('[data-ok]').onclick = () => {
      const v = typeof fixYmd === 'function' ? fixYmd(d.value) : d.value;
      const p = { next: /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '', action: a.value.trim() };
      ppSet(id, p); ppFormSync(id, p); close();
    };
  }, 'pp-sheet');
}

function ppLine(x) {
  return `<div class="pp-line pp-cols">
    ${ppNextCell(x)}
    <div class="pp-c-name"><a class="ipo-ttl pp-go" href="${ppSoloHref(x.id)}" target="_blank" rel="noopener" title="${esc(x.name)}">${esc(x.name)}</a><div class="ipo-sub"><span>${esc(ppCls(x))}</span><span>${ppLastDay(x)}</span></div></div>
    <div class="pp-c-st">${ppStSel(x)}</div>
    <div class="pp-c-src">${x.src ? esc(x.src) : ppDash}${x.introducer ? `<div class="ipo-sub">${esc(x.introducer)}</div>` : ''}</div>
    <div class="pp-c-own">${x.owner ? esc(x.owner) : ppDash}</div>
    ${ppClCell(x)}
    ${ppMemoCell(x)}
    <div class="pp-c-chev"><span class="ipo-chev" aria-hidden="true">${ico('right', 'sm')}</span></div>
  </div>`;
}

// 줄을 누르면 그 딜 단독 화면 #pipeline/<id>를 브라우저 새 탭으로(12/04 사용자 "이 파이프라인도 클릭하면 새로운 페이지로"). 목록 안 펼침은 없앰
const ppSoloHref = (id) => `#pipeline/${encodeURIComponent(id)}`;
function ppRow(x) {
  return `<div class="ipo-row pp-row" data-id="${esc(x.id)}">${ppLine(x)}</div>`;
}

// 진행 묶음의 읽는 칸: 다음 할 일과 메모(날짜, 담당, 단계, 컨택은 위 카드에)
const ppRunView = (x) => `${ppKv('다음 할 일', esc(x.action || ''))}${ppKv('메모', esc(x.note || ''))}`;
// 진행 묶음: 읽는 칸과 '정보 고치기'로 여닫는 입력 칸. 입력 칸은 접혀 있어도 화면에 남아 저장과 맞춤(ppCommit, ppFormSync)이 그대로 돈다
function ppRunInner(x) {
  const open = ppS.edit.has(x.id);
  return `<div class="pp-runv"${open ? ' hidden' : ''}>${ppRunView(x)}</div>${ppRunForm(x, open)}
    <button type="button" class="btn sm pp-edit" data-pp-edit aria-expanded="${open}">${open ? '접기' : '정보 고치기'}</button>`;
}
function ppRunForm(x, open) {
  const fid = (f) => esc(`pp-${x.id}-${f}`);
  const fld = (f, label, ctl, cls = '') => `<div class="field${cls}"><label for="${fid(f)}">${label}</label>${ctl}</div>`;
  const inp = (f, max) => `<input class="input" id="${fid(f)}" data-pp-f="${f}" value="${esc(x[f] || '')}" maxlength="${max}" autocomplete="off">`;
  const sel = (f, list, blank) => `<select class="select" id="${fid(f)}" data-pp-f="${f}">${ppOpts(list, x[f], blank)}</select>`;
  ppKindsEl();
  return `<div class="pp-form"${open ? '' : ' hidden'}>
      ${fld('next', '다음 연락일', `<input class="input" type="date" id="${fid('next')}" data-pp-f="next" value="${ppNext(x)}">`)}
      ${fld('action', '다음 할 일', inp('action', 200), ' w2')}
      ${fld('owner', '담당', sel('owner', ppPeople(), '선택'))}
      ${fld('name', '회사명', inp('name', 100))}
      ${fld('type', '분류', `<select class="select" id="${fid('type')}" data-pp-f="type">${ppOpts(PP_TYPES, ppType(x), PP_NOCLS)}</select>`)}
      ${fld('kind', '구분', `<input class="input" id="${fid('kind')}" data-pp-f="kind" value="${esc(x.kind || '')}" maxlength="40" autocomplete="off" list="pp-kinds">`)}
      ${fld('src', '출처', sel('src', PP_SRCS, x.src ? null : '선택'))}
      ${fld('introducer', '소개자', inp('introducer', 100))}
      ${fld('note', '메모', `<textarea class="area" id="${fid('note')}" data-pp-f="note" rows="4" maxlength="4000">${esc(x.note || '')}</textarea>`, ' wall')}
    </div>`;
}

/* ---------- 딜 상세 탭: 진행 · 검토 노트 · 자료 (2026-11-16 사용자: 딜 자료를 어디서 볼지 애매) ----------
   딜 폴더 = 팀 파일함 경로 x.folder(예 '06. 진행중인 딜/01. 진행중인 딜/07. TCMS(Series-C)'). 경로는 늘 이 값으로 찾는다(번호와 갈래가 주마다 바뀔 수 있음).
   폴더 이름 규칙(11/20 사용자, 12/18 세 갈래): 주간회의 진행중인 딜은 '01. 진행중인 딜/번호. 회사명(구분)'(번호 = 주간회의 순서),
   주간회의에 없는 딜은 '00. 발굴 단계/번호. 회사명(구분)'(올린 순서 고정 번호, 12/25), 그만 본 딜은 '99. DROP/회사명(구분)'.
   폴더가 없으면 '폴더 만들기'로 PP_DEAL_DIR/<회사명(구분)>과 빈 검토 노트를 만든다. 번호 붙이기와 옮기기는 deal_order.py 몫(매주 화요일 13:00 예약).
   검토 노트 = 그 폴더 맨 위에서 이름이 '검토 노트.md'로 끝나는 파일('회사명 검토 노트.md'). 웍스에서 읽고 고친다(eTag로 덮어쓰기 충돌 확인).
   Claude 세션은 PC 동기화 폴더의 같은 파일을 고친다. 노트 원본은 이 파일 하나 */
const PP_DEAL_DIR = '06. 진행중인 딜/00. 발굴 단계';
const PP_NOTE_RE = /검토 노트\.md$/;
const ppT = { files: new Map(), note: new Map(), edit: null, sec: '' }; // sec: 단독 화면을 열 때 내려갈 묶음(딜 노트 링크 등)
const ppDtInner = (x, t) => (t === 'run' ? ppRunInner(x) : t === 'cp' ? `<section class="pp-cp" data-cp="${esc(x.id)}">${ppCpInner(x)}</section>` : t === 'fs' ? ppFsInner(x) : t === 'note' ? ppNoteInner(x) : t === 'dn' ? ppDnInner(x) : ppFilesInner(x));

/* 팩트시트 탭(2026-11-16 사용자: 파이프라인에 올린 딜은 무조건 팩트시트, 검토 노트 앞에).
   키 = 다른 탭에서 올린 딜은 그 탭 키(ref, 팩트시트를 같이 씀), 직접 넣은 딜은 'pp:<딜 id>'. 내용·요청은 fsq.js(fqBox),
   팩트시트도 요청도 없는 딜은 ppFsAuto가 요청 목록(fs_req.json)에 얹어 PC가 다음 처리(11:00·16:00)에 만든다 */
const PP_FS_REFS = ['yesim:', 'ipo:', 'sell:', 'bids:', 'pe:heir:', 'pe:dup:', 'delist:', 'lowpbr:', 'cons:', 'deep:', 'round:', 'space:', 'ind:']; // fs_req.py ANGLES와 같게(round:, space: 12/04, lowpbr: 12/22 추가)
// 올린 탭 키에 팩트시트가 있거나 요청돼 있으면 그것. 전에 파이프라인 키(pp:)로 이미 만든 딜은 그대로 두어 다시 요청하지 않는다(12/04, 스페이스솔루션이 pp:로 한 벌 더 만들어진 일)
const ppFsHas = (k) => typeof fqS === 'object' && fqS.at && (!!fqS.out?.items?.[k] || fqS.req.some((r) => r.key === k));
const ppFsKey = (x) => {
  const pk = `pp:${x.id}`, ref = String(x.ref || '');
  if (!PP_FS_REFS.some((p) => ref.startsWith(p))) return pk;
  if (ref.startsWith('ind:') && !ppFsHas(ref) && !ppFsHas(pk) && typeof indFsKey === 'function') return indFsKey(ref, x.name); // 산업 리서치: 다른 화면에서 만든 같은 회사 팩트시트를 같이 씀(12/22)
  return ppFsHas(ref) || !ppFsHas(pk) ? ref : pk;
};
const ppFsLabel = (x) => (ppFsKey(x) === x.ref ? ppTabOf(x.ref)?.[1] || '파이프라인' : '파이프라인');
const ppFsHint = (x) => { try { return JSON.stringify({ 회사: x.name, 분류: ppType(x), 출처: x.src, 소개자: x.introducer, 다음할일: x.action, 메모: x.note }).slice(0, 3000); } catch { return ''; } };
function ppFsInner(x) {
  if (typeof fqBox !== 'function') return '<div class="empty">팩트시트를 불러오지 못했습니다.</div>';
  const k = ppFsKey(x), html = fqBox(k, { name: x.name }, ppFsLabel(x));
  const c = fqS.ctx.get(k); if (c) c.hint = () => ppFsHint(x);
  return `<div class="pp-fs">${html}</div>`;
}
let ppFsKeys = '';
function ppFsAuto() {
  if (typeof fqEnsure !== 'function') return;
  const list = ppS.items.filter((x) => ppOk(x) && ppStage(x) !== '드롭');
  const sig = list.map((x) => `${x.id}:${x.name}`).join('|'); if (sig === ppFsKeys) return;
  ppFsKeys = sig;
  fqLoad().then(() => fqEnsure(list.map((x) => ({ key: ppFsKey(x), name: x.name, label: ppFsLabel(x), hint: ppFsHint(x) })))).catch(() => {}); // 키는 요청 목록을 읽은 뒤에 정한다(ppFsHas)
}
const ppSafe = (v) => String(v || '').replace(/[\\/:*?"<>|#%]/g, ' ').replace(/\s+/g, ' ').trim();
// 새 딜 폴더 = 00. 발굴 단계/회사명(분류). 회사명은 딜 이름에서 괄호 부분을 뺀 것(여신티켓(패스트레인) → 여신티켓)
// 폴더 괄호 = M&A, Pre-IPO, Growth Cap(12/25 사용자). 분류를 따르고 비면 구분으로 정함. deal_order.py category와 같은 규칙
const ppDirCat = (x) => {
  const t = ppType(x), k = String(x.kind || ''); if (!k) return '';
  if (t) return t === '바이아웃' ? 'M&A' : t;
  return /buy ?-?out|bolt|m&a|바이아웃|볼트온/i.test(k) ? 'M&A' : /pre-?ipo/i.test(k) ? 'Pre-IPO' : /growth|series|시리즈/i.test(k) ? 'Growth Cap' : k;
};
const ppDealDir = (x) => {
  const co = ppSafe(String(x.name || '').replace(/\([^)]*\)/g, ' ')) || ppSafe(x.name), k = ppSafe(ppDirCat(x)).replace(/[()]/g, '');
  return `${PP_DEAL_DIR}/${co}${k ? `(${k})` : ''}`;
};
// 딜 폴더 이름에서 회사명만(검토 노트, 딜 노트 파일 이름): 앞 번호(01. 02-1.)와 옛 (섹터)를 빼고, 구분이 있으면 끝의 (구분)도 뺀다
const ppDealCo = (dir, kind) => {
  const last = String(dir || '').split('/').pop();
  let s = last.replace(/^\([^)]*\)\s*/, '').replace(/^\d+(?:-\d+)?\.\s*/, '');
  if (kind) s = s.replace(/\s*\([^()]*\)$/, '');
  return s.trim() || last;
};
const ppFolderUrl = (p) => `/drives/${flDrive()}/root:/${flEnc(p)}:`;
/* 딜 노트 탭(2026-11-19): 딜 폴더 02. 작성자료의 글 파일. 목록은 업무일지·회의록이 읽어 둔 것(app.js load → S.notes의 deal),
   누르면 업무일지·회의록 화면에서 열고, 새로 쓰기는 app.js newDealNote */
const ppDnList = (x) => (x.folder && typeof S !== 'undefined' && S?.notes ? S.notes.filter((n) => n.deal === x.folder) : []);
function ppDnInner(x) {
  const list = ppDnList(x);
  const head = `<div class="pp-nhead"><span class="muted">${esc(`${x.folder || ppDealDir(x)}/${STORE.DEAL_NOTES}`)}</span><button type="button" class="btn sm" data-pp-dnew>${ico('plus', 'sm')}딜 노트</button></div>`;
  if (!list.length) return `${head}<div class="pp-dempty"><p>아직 쓴 딜 노트가 없습니다.</p></div>`;
  return `${head}<ul class="pp-files">${list.map((n) => `<li><button type="button" class="pp-file" data-pp-dnote="${esc(n.name)}">${flIcon({ name: noteFile(n.name), file: {} })}<span class="nm">${esc(noteTitle(n.name))}</span>
    <span class="dt">${flDate(new Date(n.mtime * 1000).toISOString())}</span></button></li>`).join('')}</ul>`;
}
// 단독 화면의 검토 노트, 딜 노트, 자료 묶음을 다시 그린다(진행 칸과 컨택 플랜은 ppPaint·ppCpPaint 몫, 고치는 중인 검토 노트는 그대로)
function ppDtPaint(id) {
  const h = ppS.host, x = ppFind(id); if (!h || !x || ppS.solo !== id) return;
  h.querySelectorAll('[data-pp-sbody]').forEach((bd) => {
    const t = bd.dataset.ppSbody;
    if (t === 'note' && ppT.edit?.id === id && bd.querySelector('[data-pp-note]')) return;
    bd.innerHTML = ppDtInner(x, t);
  });
  ppSoloCounts(x);
}
function ppDtEnsure(id) {
  const x = ppFind(id); if (!x || !ppDir(x)) return;
  const f = ppT.files.get(id);
  if (!f) { ppFilesLoad(id); return; }
  if (f.items && !ppT.note.has(id)) ppNoteLoad(id);
}
async function ppFilesLoad(id, force) {
  const x = ppFind(id), dir = x && ppDir(x); if (!dir) return;
  const cur = ppT.files.get(id);
  if (cur?.loading || (cur && !force && cur.dir === dir && Date.now() - cur.at < 60000)) return;
  ppT.files.set(id, { ...(cur || {}), loading: true, at: Date.now() });
  let next;
  try {
    const items = []; let url = `${ppFolderUrl(dir)}/children?$select=${FL_SEL}&$top=200`;
    while (url) { const j = await G.get(url); items.push(...j.value); url = j['@odata.nextLink'] || null; }
    next = { dir, items: items.sort((a, b) => (!!b.folder - !!a.folder) || a.name.localeCompare(b.name, 'ko')), at: Date.now() };
  } catch (e) { next = { dir, err: e.status === 404 ? '폴더를 찾을 수 없습니다. 공용 폴더에서 옮기거나 이름을 바꿨는지 확인해 주세요.' : e.message, at: Date.now() }; }
  ppT.files.set(id, next);
  const nf = next.items?.find((i) => !i.folder && PP_NOTE_RE.test(i.name)), old = ppT.note.get(id);
  if (old && ppT.edit?.id !== id && (old.none ? !!nf : old.itemId && (!nf || nf.eTag !== old.ver))) ppT.note.delete(id); // 다른 곳에서 고쳤으면 다시 읽는다
  ppDtPaint(id); ppDtEnsure(id);
}
async function ppNoteLoad(id) {
  const f = ppT.files.get(id), it = f?.items?.find((i) => !i.folder && PP_NOTE_RE.test(i.name));
  if (!it) { ppT.note.set(id, { none: true }); ppDtPaint(id); return; }
  ppT.note.set(id, { loading: true });
  try {
    const text = await G.get(`/drives/${flDrive()}/items/${it.id}/content`, { type: 'text' });
    ppT.note.set(id, { text, ver: it.eTag, itemId: it.id, name: it.name, mtime: it.lastModifiedDateTime, by: ppPerson(it.lastModifiedBy?.user?.displayName) });
  } catch (e) { ppT.note.set(id, { err: e.message }); }
  ppDtPaint(id);
}
function ppNoFolder(x) {
  return `<div class="pp-dempty"><p>이 딜의 폴더가 아직 없습니다.</p>
    <div class="pp-dact"><button type="button" class="btn primary sm" data-pp-mkdir>폴더 만들기</button><span class="muted">${esc(ppDealDir(x))}</span></div></div>`;
}
const ppWhen = (s) => { if (!s) return ''; const d = new Date(s); return `${md(ymd(d))} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
function ppNoteInner(x) {
  if (!ppDir(x)) return ppNoFolder(x);
  const n = ppT.note.get(x.id), f = ppT.files.get(x.id);
  if (f?.err) return `<div class="pp-dempty"><p>${esc(f.err)}</p></div>`;
  if (!n || n.loading) return '<div class="empty">불러오는 중…</div>';
  if (n.err) return `<div class="pp-dempty"><p>${esc(n.err)}</p><div class="pp-dact"><button type="button" class="btn sm" data-pp-nref>다시 시도</button></div></div>`;
  if (n.none) return `<div class="pp-dempty"><p>폴더에 검토 노트가 없습니다.</p><div class="pp-dact"><button type="button" class="btn primary sm" data-pp-mkdir>검토 노트 만들기</button></div></div>`;
  const e = ppT.edit?.id === x.id ? ppT.edit : null, when = ppWhen(n.mtime);
  const head = `<div class="pp-nhead"><span class="muted">${esc(n.name)}${when ? `, ${esc(n.by)} ${when} 수정` : ''}</span>
    ${e ? '<button type="button" class="btn sm" data-pp-ncancel>취소</button><button type="button" class="btn primary sm" data-pp-nsave>저장</button>'
      : '<button type="button" class="btn sm" data-pp-nedit>고치기</button>'}</div>`;
  return head + (e ? `<textarea class="area pp-nedit" data-pp-note spellcheck="false" aria-label="검토 노트">${esc(e.text)}</textarea>` : `<div class="pp-md">${ppMdHtml(n.text)}</div>`);
}
/* 자동 첫 검토(12/04 사용자 "파이프라인에 올리면 그냥 바로 그렇게 되는 걸로"): PC 예약 작업 pp_review.py(05. 딜소싱 _자동화 파이프라인 검토, 30분마다)가
   새로 올린 딜마다 deal-review 첫 검토(공개정보 조사, 검토 노트와 미팅 질문지, 1차 RFI, 기업분석보고서)를 돌린다. 딜 폴더가 없으면 팀 파일함
   PP_RV_DIR/<회사명(구분)>(딜 폴더와 같은 안쪽 구조)에 쓴다. 상태 = 같은 폴더 '_검토 상태.json' {since, items{딜 id: {status 대기|검토 중|완료|실패, dir, reason, started, ended}}}.
   딜 폴더가 없는 동안 자료와 검토 노트 묶음은 그 검토 폴더를 보여 주고, '폴더 만들기'는 검토 폴더를 딜 폴더 자리로 통째로 옮긴다(Graph 이동) */
const PP_RV_DIR = '05. 딜소싱/07. 파이프라인 검토';
const PP_RV_TTL = 60000;
const ppRvS = { at: 0, data: null, loading: null };
function ppRvLoad(force) {
  if (!force && ppRvS.at && Date.now() - ppRvS.at < PP_RV_TTL) return Promise.resolve();
  if (!ppRvS.loading) {
    ppRvS.loading = G.get(`${ppFolderUrl(`${PP_RV_DIR}/_검토 상태.json`)}/content`, { type: 'text' })
      .then((t) => { let d = null; try { d = JSON.parse(t); } catch { d = null; } ppRvS.data = d && d.items && typeof d.items === 'object' ? d : null; })
      .catch(() => { ppRvS.data = null; })
      .finally(() => {
        ppRvS.at = Date.now(); ppRvS.loading = null;
        const x = ppS.solo && ppFind(ppS.solo); if (!x) return;
        const f = ppT.files.get(x.id), dir = ppDir(x);
        if (dir && (!f || (f.dir && f.dir !== dir))) ppFilesLoad(x.id, true); else ppDtPaint(x.id);
      });
  }
  return ppRvS.loading;
}
// 그 딜의 검토 상태. 기록이 없어도 자동 실행을 켠 뒤(since) 올린 진행 중 딜이면 '대기'
function ppRv(x) {
  const d = ppRvS.data; if (!d) return null;
  const e = d.items[x.id]; if (e && typeof e === 'object') return e;
  return d.since && String(x.created || '') >= d.since && !['드롭', '완료'].includes(ppStage(x)) ? { status: '대기' } : null;
}
// 자료와 검토 노트를 읽을 폴더: 딜 폴더, 없으면 검토 폴더
const ppDir = (x) => { if (x.folder) return x.folder; const r = ppRv(x); return r?.dir && r.status !== '대기' ? r.dir : ''; };
const PP_RV_CLS = { 대기: '', '검토 중': ' s-1', 완료: ' pp-done', 실패: ' pp-fail' };
function ppRvUse(r) {
  if (!['완료', '실패'].includes(r.status)) return '';
  const m = r.secs ? `${Math.max(1, Math.round(r.secs / 60))}분` : '', c = r.cost != null ? `$${Number(r.cost).toFixed(2)}` : '';
  return [m, c].filter(Boolean).map((v) => `<span class="pp-rv-t">${esc(v)}</span>`).join('');
}
function ppRvLine(x) {
  const r = ppRv(x); if (!r) return '';
  const when = r.status === '검토 중' ? `${ppWhen(r.started)} 시작` : ['완료', '실패'].includes(r.status) ? ppWhen(r.ended) : '';
  return `<div class="pp-rv"><span class="pp-rv-l">자동 검토</span><span class="ipo-st${PP_RV_CLS[r.status] ?? ''}">${esc(r.status || '대기')}</span>${when ? `<span class="pp-rv-t">${esc(when)}</span>` : ''}${ppRvUse(r)}${r.status === '실패' && r.reason ? `<span class="pp-rv-why">${esc(r.reason)}</span>` : ''}</div>`;
}
// 기사·자료 링크: 이 딜 팩트시트의 출처 주소(fs.json sources, fs_req.py)
const ppHost = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
function ppSrcList(x) {
  const fs = typeof fqS === 'object' ? fqS.out?.items?.[ppFsKey(x)] : null, seen = new Set();
  const list = (Array.isArray(fs?.sources) ? fs.sources : []).filter((o) => o && o.label && /^https?:\/\//i.test(String(o.url || '')) && !seen.has(o.url) && seen.add(o.url));
  if (!list.length) return '';
  return `<div class="pp-src"><h3>기사·자료 링크<span class="n">${list.length}</span></h3><ul>${list.map((o) => `<li><a href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">${esc(o.label)}</a><span class="dm">${esc(ppHost(o.url))}</span></li>`).join('')}</ul></div>`;
}
// '폴더 만들기' 때 검토 폴더를 딜 폴더 자리로 옮긴다. 옮겼으면 true, 검토 폴더가 없거나 같은 이름 폴더가 이미 있으면 false
async function ppRvMove(from, to) {
  try {
    const it = await G.get(`${ppFolderUrl(from)}?$select=id`), i = to.lastIndexOf('/');
    await G.patch(`/drives/${flDrive()}/items/${it.id}`, { parentReference: { path: `/drives/${flDrive()}/root:/${to.slice(0, i)}` }, name: to.slice(i + 1) });
    return true;
  } catch (e) { if (e.status === 404 || e.status === 409) return false; throw e; }
}
function ppFilesInner(x) {
  const top = ppRvLine(x) + ppSrcList(x), dir = ppDir(x);
  if (!dir) return `${top}<div class="pp-dempty"><p>아직 딜 폴더가 없습니다.</p></div>`;
  const f = ppT.files.get(x.id);
  const head = `${top}<div class="pp-nhead"><span class="muted">${esc(dir)}</span>${x.folder ? '' : '<button type="button" class="btn sm" data-pp-mkdir>폴더 만들기</button>'}<a class="ipo-a" href="#files/${encodeURIComponent(dir)}">공용 폴더에서 열기${ico('right', 'sm')}</a></div>`;
  if (!f || (f.loading && !f.items && !f.err)) return `${head}<div class="empty">불러오는 중…</div>`;
  if (f.err) return `${head}<div class="pp-dempty"><p>${esc(f.err)}</p></div>`;
  if (!f.items.length) return `${head}<div class="pp-dempty"><p>아직 올린 자료가 없습니다.</p></div>`;
  return `${head}<ul class="pp-files">${f.items.map((it, i) => `<li><button type="button" class="pp-file" data-pp-file="${i}">${flIcon(it)}<span class="nm" title="${esc(it.name)}">${esc(it.name)}</span>
    <span class="sz">${it.folder ? '' : flSize(it)}</span><span class="dt">${flDate(it.lastModifiedDateTime)}</span></button></li>`).join('')}</ul>`;
}
function ppFileOpen(id, i) {
  const x = ppFind(id), it = ppT.files.get(id)?.items?.[i]; if (!x || !it) return;
  if (it.folder) { location.hash = `#files/${encodeURIComponent(`${ppDir(x)}/${it.name}`)}`; return; }
  if (PP_NOTE_RE.test(it.name)) { ppSoloGo('note'); return; }
  flOpen(it);
}
async function ppMkdir(id) {
  const x = ppFind(id); if (!x) return;
  const dir = x.folder || ppDealDir(x), co = ppDealCo(dir, x.kind), name = `${co} 검토 노트.md`;
  // 틀: 대표님 주간회의 틀(11/18 사용자)
  const text = `# ${co} 검토 노트\n\n- 시작 ${today()}\n\n## 1. 사업\n\n## 2. 실적\n\n## 3. 구조\n\n## 4. 상황\n\n## 5. 다음 할 일\n`;
  const rv = x.folder ? null : ppRv(x), rvDir = String(rv?.dir || '');
  try {
    // 자동 검토 폴더가 있으면 통째로 딜 폴더 자리로(검토 노트와 산출물이 같이 감). 검토 중이면 새로 만들고, 끝난 뒤 pp_review.py가 옮겨 합친다
    let moved = false;
    if (rvDir.startsWith(`${PP_RV_DIR}/`)) {
      if (rv.status === '검토 중') toast('자동 검토가 끝나면 그 결과가 이 폴더로 옮겨집니다');
      else moved = await ppRvMove(rvDir, dir);
    }
    // 경로로 올리면 없는 폴더(딜·회사명)까지 같이 만든다. 같은 이름 노트가 이미 있으면 409
    if (!moved) {
      await G.put(`${ppFolderUrl(`${dir}/${name}`)}/content?@microsoft.graph.conflictBehavior=fail`, text, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } })
        .catch((e) => { if (e.status !== 409) throw e; });
    }
    if (!x.folder) ppSet(id, { folder: dir });
    ppT.files.delete(id); ppT.note.delete(id);
    const bd = ppS.host?.querySelector(`[data-pp-dbody="${CSS.escape(id)}"]`); if (bd) bd.innerHTML = '';
    ppDtPaint(id); ppFilesLoad(id, true);
  } catch (e) { toast(e.message); }
}
function ppNoteEdit(id) {
  const n = ppT.note.get(id); if (!n?.itemId) return;
  ppT.edit = { id, text: n.text, dirty: false };
  const bd = ppS.host?.querySelector(`[data-pp-dbody="${CSS.escape(id)}"]`); if (bd) bd.innerHTML = '';
  ppDtPaint(id);
  const ta = ppS.host?.querySelector(`[data-pp-dbody="${CSS.escape(id)}"] [data-pp-note]`);
  if (ta) { ta.focus({ preventScroll: true }); ta.setSelectionRange(0, 0); }
}
function ppNoteCancel(id) {
  if (ppT.edit?.dirty && !confirm('고친 내용을 버릴까요?')) return;
  ppT.edit = null;
  const bd = ppS.host?.querySelector(`[data-pp-dbody="${CSS.escape(id)}"]`); if (bd) bd.innerHTML = '';
  ppDtPaint(id);
}
async function ppNoteSave(id) {
  const e = ppT.edit, n = ppT.note.get(id); if (!e || e.id !== id || !n?.itemId) return;
  const btn = ppS.host?.querySelector(`[data-pp-dbody="${CSS.escape(id)}"] [data-pp-nsave]`); if (btn) btn.disabled = true;
  try {
    const r = await G.put(`/drives/${flDrive()}/items/${n.itemId}/content`, e.text, { headers: { 'Content-Type': 'text/markdown; charset=utf-8', 'If-Match': n.ver } });
    ppT.note.set(id, { ...n, text: e.text, ver: r.eTag, mtime: r.lastModifiedDateTime, by: ppPerson(r.lastModifiedBy?.user?.displayName) || n.by });
    ppT.edit = null; toast('검토 노트를 저장했습니다');
    const bd = ppS.host?.querySelector(`[data-pp-dbody="${CSS.escape(id)}"]`); if (bd) bd.innerHTML = '';
    ppDtPaint(id); ppFilesLoad(id, true);
  } catch (err) {
    toast(err.status === 412 || err.status === 409 ? '다른 곳에서 먼저 고쳤습니다. 쓴 내용을 복사해 두고 취소한 뒤 다시 고쳐 주세요.' : err.message);
    if (btn) btn.disabled = false;
  }
}
window.addEventListener('beforeunload', (e) => { if (ppT.edit?.dirty) { e.preventDefault(); e.returnValue = ''; } });

/* 검토 노트 마크다운: 제목(#~####), 목록(들여쓰기 2칸마다 한 단계, - * 1.), 표, 인용(>), 구분선(---), 굵게, 코드, 링크 */
function ppMdHtml(src) {
  const inl = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a class="ipo-a" href="$2" target="_blank" rel="noopener">$1</a>');
  const lines = String(src || '').replace(/\r\n/g, '\n').split('\n');
  let out = '', para = [];
  const stack = []; // 열린 목록 [{ind, tag}]
  const flushP = () => { if (para.length) { out += `<p>${para.map(inl).join('<br>')}</p>`; para = []; } };
  const closeAbove = (ind) => { while (stack.length && stack[stack.length - 1].ind > ind) out += `</li></${stack.pop().tag}>`; };
  const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i], li = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(l);
    if (li && !/^\s*(-{3,}|\*{3,})\s*$/.test(l)) {
      flushP();
      const ind = li[1].replace(/\t/g, '  ').length, tag = /\d/.test(li[2]) ? 'ol' : 'ul';
      closeAbove(ind);
      const top = stack[stack.length - 1];
      if (top && top.ind === ind) out += '</li><li>';
      else { stack.push({ ind, tag }); out += `<${tag}><li>`; }
      out += inl(li[3]); continue;
    }
    if (stack.length && /^\s+\S/.test(l)) { out += `<br>${inl(l.trim())}`; continue; } // 목록 항목을 이어 쓴 줄
    closeAbove(-1);
    const h = /^(#{1,4})\s+(.*)$/.exec(l);
    if (h) { flushP(); out += `<h${h[1].length + 1}>${inl(h[2])}</h${h[1].length + 1}>`; continue; }
    if (/^\s*\|.*\|\s*$/.test(l) && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1] || '')) {
      flushP();
      const head = cells(l), rows = [];
      i += 2;
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) rows.push(cells(lines[i++]));
      i--;
      out += `<div class="pp-mdt"><table><thead><tr>${head.map((c) => `<th>${inl(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${head.map((_, k) => `<td>${inl(r[k] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
      continue;
    }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(l)) { flushP(); out += '<hr>'; continue; }
    const q = /^>\s?(.*)$/.exec(l);
    if (q) { flushP(); out += `<blockquote>${inl(q[1])}</blockquote>`; continue; }
    if (!l.trim()) { flushP(); continue; }
    para.push(l.trim());
  }
  flushP(); closeAbove(-1);
  return out || '<div class="empty">내용이 없습니다.</div>';
}

/* ---------- 컨택 플랜 (2026-11-14) ----------
   fs.json cp{딜 id → {name, made, madeAt, cos[]}}·cpFail{딜 id → {at, n, err}} — PC cp_req.py가 팩트시트와 같은 시각(fs.json slots)에 만든다.
   형식은 딜레이더\CONTRACT_fs.md 「컨택 플랜」. 딜에 쓰는 필드: cpReq(다시 만들기 누른 시각), cl[{d, k: mail·call·reply, by, co}](컨택 기록).
   메일 본문은 화면이 짠다(보내는 사람 = 담당). 초안은 담당 본인이 열었을 때만 Graph로 만든다(/me 임시 보관함) */
const PP_CP_STAGES = ['발굴', '검토']; // cp_req.py STAGES: 요청 없이 자동으로 만드는 단계
const PP_CP_TRIES = 3;                 // cp_req.py TRIES: 이만큼 실패하면 다시 만들기를 누를 때까지 멈춘다
const PP_CL = { mail: '메일 보냄', call: '전화함', reply: '답 받음', etc: '기타' }; // 기타 = 미팅·문자·자료 전달 등. 다음 연락일·할 일은 그대로
const PP_CL_S = { mail: '메일', call: '전화', reply: '답장', etc: '기타' };
const PP_TITLE = { 탁지원: '대리', 유선열: '대표', 배청준: '대표' };
const PP_MAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

function ppCpLoad(force) {
  if (!force && ppS.cpAt && Date.now() - ppS.cpAt < PP_TTL) return Promise.resolve();
  if (!ppS.cpLoading) {
    ppS.cpLoading = STORE.readText('data/fs.json').then((o) => {
      let d = null;
      try { d = o.text ? JSON.parse(o.text) : null; } catch { d = null; }
      ppS.cp = d && typeof d === 'object' ? d : {}; ppS.cpErr = '';
    }).catch((e) => { ppS.cpErr = e.message || '컨택 플랜을 불러오지 못했습니다'; })
      .finally(() => { ppS.cpAt = Date.now(); ppS.cpLoading = null; ppCpPaint(); });
  }
  return ppS.cpLoading;
}

const ppStr = (v) => (typeof v === 'string' ? v.trim() : '');
const ppObjs = (v) => (Array.isArray(v) ? v.filter((o) => o && typeof o === 'object') : []);
const ppStrs = (v) => (Array.isArray(v) ? v.map(ppStr).filter(Boolean) : []);
const ppCl = (x) => ppObjs(x.cl);

// 회사 하나(cos[]): 빠진 칸은 빈 값으로. co가 비면 딜 이름
function ppCo(c, x) {
  const m = c.mail && typeof c.mail === 'object' ? c.mail : {};
  return {
    co: ppStr(c.co) || x.name, ceo: ppStr(c.ceo), investors: ppStr(c.investors), addr: ppStr(c.addr),
    keymen: ppObjs(c.keymen), routes: ppObjs(c.routes).sort((a, b) => (Number(a.rank) || 9) - (Number(b.rank) || 9)), steps: ppStrs(c.steps),
    pitch: ppStr(c.pitch), timing: ppStr(c.timing), cautions: ppStr(c.cautions), avoid: ppStrs(c.avoid), sources: ppStrs(c.sources),
    mail: { to: ppStr(m.to), subject: ppStr(m.subject), greet: ppStr(m.greet), hook: ppStr(m.hook), us: ppStr(m.us), ask: ppStr(m.ask) },
    calls: ppObjs(c.calls).map((k) => ({ when: ppStr(k.when), tel: ppStr(k.tel), ask: ppStr(k.ask), note: ppStr(k.note) })),
    // 12/08 cp_req.py 메일 자동 점검(회사명 불일치, GP 등록 전 표현). ok가 false일 때만 표시
    chk: c.chk && typeof c.chk === 'object' && c.chk.ok === false ? ppStrs(c.chk.why) : null,
  };
}

// plan = 만든 플랜, wait = 다음 처리 때 만든다, auto = 요청 없이 자동 대상이라서, stopped = 3번 실패해 멈춤 (cp_req.py pending과 같은 판단)
function ppCpState(x) {
  const raw = ppS.cp?.cp?.[x.id], f = ppS.cp?.cpFail?.[x.id], req = String(x.cpReq || '');
  const plan = raw && typeof raw === 'object' ? raw : null, madeAt = plan ? String(plan.madeAt || `${plan.made || ''}T00:00`) : '';
  const wait = plan ? plan.name !== x.name || req > madeAt : !!req || PP_CP_STAGES.includes(ppStage(x));
  const stopped = wait && !!f && f.n >= PP_CP_TRIES && req <= String(f.at || '');
  return { plan, cos: plan ? ppObjs(plan.cos).map((c) => ppCo(c, x)) : [], f, wait, stopped, auto: !plan && !req };
}

function ppCpNext() {
  const s = ppS.cp?.slots, slots = Array.isArray(s) && s.length ? s : ['11:00', '16:00'];
  const d = new Date(), hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`, t = slots.find((v) => v > hm);
  return t ? `오늘 ${t}` : `내일 ${slots[0]}`;
}

/* 메일·전화 문구. 담당 = 보내는 사람 */
const ppWho = (o) => (o ? `${o}${PP_TITLE[o] ? ` ${PP_TITLE[o]}` : ''}` : '');
// 소개 줄 '유니버스인베스트먼트 유선열 대표입니다.'(사용자 11/14 양식)
const ppIntro = (o) => `유니버스인베스트먼트${o ? ` ${ppWho(o)}` : ''}입니다.`;
const ppSubject = (c) => c.mail.subject || '[투자 제안] 유니버스인베스트먼트';
/* 사용자 11/14 양식: 인사·소개 / [회사를 좋게 본 점] / [우리 회사 소개] / [연락드린 이유와 미팅 요청] / 감사합니다. <이름> 드림. 문단 사이 한 줄 */
function ppMailText(x, c) {
  const m = c.mail, paras = [m.hook, m.us, m.ask].filter(Boolean);
  return [`${m.greet || `${c.ceo ? `${c.ceo} ` : ''}대표님`}, 안녕하십니까.\n${ppIntro(x.owner)}`, ...paras, `감사합니다.${x.owner ? `\n${x.owner} 드림` : ''}`].join('\n\n');
}
const ppSent = (x, co) => ppCl(x).filter((l) => l.k === 'mail' && l.co === co && /^\d{4}-\d{2}-\d{2}$/.test(l.d || '')).pop();
function ppCallScript(x, c) {
  const who = ppWho(x.owner), me = `안녕하십니까, 유니버스인베스트먼트${who ? ` ${who}` : ''}입니다.`, ceo = c.ceo ? `${c.ceo} 대표님` : '대표님';
  const sent = ppSent(x, c.co), ask = c.calls[0]?.ask;
  if (!sent) return `${me} ${ceo}께 투자 관련 미팅을 요청드리려고 연락드렸습니다. 메일로 소개 자료를 먼저 보내 드려도 될까요?`;
  const d = parse(sent.d);
  return `${me} ${d.getMonth() + 1}월 ${d.getDate()}일 ${ceo} 앞으로 투자 관련 미팅 요청 메일을 드렸는데, 잘 전달되었는지 여쭤보려고 연락드렸습니다. ${ask ? `${ask} 쪽으로` : '담당하시는 분께'} 연결해 주실 수 있을까요?`;
}

/* 그리기 */
const ppBox = (t, body, sub = '') => `<section class="ipo-box"><div class="ipo-box-h">${t}${sub ? `<span class="muted">${sub}</span>` : ''}</div><div class="ipo-box-b">${body}</div></section>`;
const ppKv = (k, v) => (v ? `<div class="ipo-kv"><div class="k">${k}</div><div class="v">${v}</div></div>` : '');
// 전화번호 칸에 설명 문장이 든 자료가 있어, 번호로 시작하는 값만 전화 링크로
const ppTelHead = (t) => String(t || '').match(/^\s*[+(]?\d[\d\s).-]{6,}\d/)?.[0] || '';
const ppTelNo = (t) => ppTelHead(t).replace(/[^\d+]/g, '');
// 번호 뒤 설명은 링크 밖 회색으로. short(전화할 곳 목록)면 확인 안 된 번호라는 것만
function ppTel(t, short) {
  const h = ppTelHead(t); if (!h) return '';
  const rest = String(t).slice(h.length).trim(), sub = short ? (/확인|추정/.test(rest) ? '확인 필요' : '') : rest;
  return `<a class="ipo-tel pp-tel" href="tel:${esc(ppTelNo(t))}"${short && rest ? ` title="${esc(t)}"` : ''}>${esc(h.trim())}</a>${sub ? ` <span class="muted">${esc(sub)}</span>` : ''}`;
}
const ppUl = (a, tag = 'ul') => `<${tag} class="ipo-${tag}">${a.map((v) => `<li>${/^https?:\/\/\S+$/.test(v) ? `<a class="ipo-a pp-src" href="${esc(v)}" target="_blank" rel="noopener">${esc(v)}</a>` : esc(v)}</li>`).join('')}</${tag}>`;
const PP_NONE = '<p class="ipo-p muted">없음</p>';
const ppCpKey = (id, co) => `${id}\n${co}`;

function ppCpInner(x) {
  const bar = (msg, btn = '') => `<div class="fq-bar"><span class="fq-t">컨택 플랜</span>${msg ? `<span class="muted">${msg}</span>` : ''}${btn}</div>`;
  if (!ppS.cpAt) { if (!ppS.cpLoading) ppCpLoad(); return bar('불러오는 중…'); }
  if (!ppS.cpLoading && Date.now() - ppS.cpAt > PP_TTL) ppCpLoad(); // 열어 둔 화면도 5분이 지나면 다시 읽는다
  if (ppS.cpErr) return bar(esc(ppS.cpErr));
  // 프롬프트 복사: 대표님이 직접 Claude·ChatGPT로 만들 때 쓰는 회사 공용 프롬프트(cp_req.py도 같은 파일을 읽는다)
  const pb = `<span class="pp-cp-pr"><button type="button" class="btn ghost sm" data-cp-prompt>프롬프트 복사</button><button type="button" class="pp-qi" data-info="pp-cp-prompt" aria-label="프롬프트 설명">${ico('info', 'sm')}</button></span>`;
  const st = ppCpState(x), btn = (l, cls = '') => `<span class="pp-cp-acts">${pb}${l ? `<button type="button" class="btn sm${cls}" data-cp-req>${l}</button>` : ''}</span>`;
  let head;
  if (st.stopped) head = bar(`만들지 못했습니다${st.f.err ? `: ${esc(String(st.f.err).slice(0, 80))}` : ''}`, btn('다시 만들기'));
  else if (st.wait) head = bar(`${ppCpNext()}에 ${st.auto ? '자동으로 ' : ''}만듭니다`, btn(''));
  else if (st.plan) head = bar(/^\d{4}-\d{2}-\d{2}/.test(st.plan.made || '') ? `작성 ${esc(yymd(st.plan.made))}` : '', btn('다시 만들기'));
  else head = bar('', btn('컨택 플랜 만들기', ' primary'));
  if (!st.cos.length) return head;
  let i = ppS.cpCo[x.id] || 0;
  if (i >= st.cos.length) i = 0;
  const tabs = st.cos.length > 1 ? `<div class="seg pp-cp-tabs" role="group" aria-label="회사">${st.cos.map((c, k) => `<button type="button" class="${k === i ? 'on' : ''}" aria-pressed="${k === i}" data-cp-tab="${k}">${esc(c.co)}</button>`).join('')}</div>` : '';
  return `${head}${tabs}${ppCpCompany(x, st.cos[i])}`;
}

function ppCpCompany(x, c) {
  const key = ppCpKey(x.id, c.co), mine = !!x.owner && ppMe() === x.owner, busy = ppS.cpBusy.has(key), link = ppS.cpDraft[key];
  const hint = mine ? '' : x.owner ? `담당(${esc(x.owner)})이 열면 초안을 만들 수 있습니다` : '담당을 정하면 초안을 만들 수 있습니다';
  const chk = c.chk ? `<p class="pp-cp-chk">점검 필요: ${esc(c.chk.join(', ') || '사유 없음')}</p>` : '';
  const sent = ppSent(x, c.co), mOpen = !sent || ppS.cpMail.has(key); // 보낸 기록(컨택 기록 '메일 보냄')이 있으면 본문은 접어 둔다
  const mBtn = sent ? `<button type="button" class="btn sm" data-cp-mail aria-expanded="${mOpen}">${mOpen ? '접기' : '본문 보기'}</button>` : '';
  const mail = ppBox('메일', !mOpen ? mBtn : `${chk}${ppKv('받는 사람', c.mail.to ? esc(c.mail.to) : '<span class="muted">공식 메일 확인 불가</span>')}${ppKv('제목', esc(ppSubject(c)))}
      <div class="pp-cp-mail">${esc(ppMailText(x, c))}</div>
      <div class="pp-cp-act"><button type="button" class="btn sm primary" data-cp-draft${mine && !busy ? '' : ' disabled'}>${busy ? '만드는 중…' : 'Outlook 초안 만들기'}</button>
        <button type="button" class="btn sm" data-cp-copy>본문 복사</button>${link ? `<a class="ipo-a" href="${esc(link)}" target="_blank" rel="noopener">임시 보관함에서 열기${ico('ext', 'sm')}</a>` : ''}</div>
      ${hint ? `<p class="pp-cp-hint">${hint}</p>` : ''}${mBtn ? `<div class="pp-cp-act">${mBtn}</div>` : ''}`, sent ? `${esc(mdw(sent.d))} 보냄` : '');
  const calls = c.calls.length ? `<ul class="pp-cp-calls">${c.calls.map((k) => `<li>
        <div class="pp-cp-tl">${ppTel(k.tel) || `<span class="muted">${esc(k.tel || '번호 확인 불가')}</span>`}${k.when ? `<span class="chip">${esc(k.when)}</span>` : ''}</div>
        ${k.ask ? `<div><span class="muted">찾을 곳</span> ${esc(k.ask)}</div>` : ''}${k.note ? `<div class="muted">${esc(k.note)}</div>` : ''}</li>`).join('')}</ul>
      <div class="pp-cp-k">통화 스크립트</div><p class="pp-cp-script">${esc(ppCallScript(x, c))}</p>` : PP_NONE;
  const logs = ppCl(x).map((l, n) => [l, n]).filter(([l]) => !l.co || l.co === c.co).reverse();
  const log = ppBox('컨택 기록', `<div class="pp-cp-logbtn">${Object.entries(PP_CL).map(([k, l]) => `<button type="button" class="btn sm" data-cp-log="${k}">${l}</button>`).join('')}</div>
      ${logs.length ? `<ul class="pp-cp-log">${logs.map(([l, n]) => `<li><span class="d">${/^\d{4}-\d{2}-\d{2}$/.test(l.d || '') ? esc(mdw(l.d)) : ''}</span><span>${esc(PP_CL[l.k] || l.k || '')}</span><span class="muted">${esc(l.by || '')}</span>
        <button type="button" class="btn ghost sm pp-cp-unlog" data-cp-unlog="${n}" aria-label="이 기록 지우기">${ico('trash', 'sm')}</button>
        <button type="button" class="pp-cp-memo${l.memo ? '' : ' none'}" data-cp-memo="${n}">${l.memo ? esc(l.memo) : '+ 메모 추가'}</button></li>`).join('')}</ul>` : ''}`);
  const routes = c.routes.length ? ppBox('루트 맵', `<table class="ipo-tbl pp-cp-routes"><thead><tr><th>순위</th><th>루트</th><th>대상</th><th>채널</th><th>활용 방법</th></tr></thead><tbody>${c.routes.map((r) => `<tr>
      <td class="rk">${r.rank ? `${esc(r.rank)}순위` : ''}</td><td data-k="루트">${esc(ppStr(r.kind))}</td><td data-k="대상">${esc(ppStr(r.target))}</td><td data-k="채널">${esc(ppStr(r.channel))}</td><td data-k="활용">${esc(ppStr(r.how))}</td></tr>`).join('')}</tbody></table>`, `${c.routes.length}곳`) : '';
  const more = ppS.cpMore.has(x.id);
  const keymen = c.keymen.length ? `<ul class="ipo-ul">${c.keymen.map((k) => `<li><b>${esc([ppStr(k.role), ppStr(k.name)].filter(Boolean).join(' '))}</b>${ppStr(k.note) ? ` ${esc(ppStr(k.note))}` : ''}</li>`).join('')}</ul>` : PP_NONE;
  const point = `${ppKv('피칭 포인트', esc(c.pitch))}${ppKv('타이밍', esc(c.timing))}${ppKv('주의사항', esc(c.cautions))}`;
  const etc = `${ppKv('기존 투자자', esc(c.investors))}${ppKv('친전 서신', esc(c.addr))}${c.avoid.length ? ppKv('쓰지 말 채널', ppUl(c.avoid)) : ''}`;
  const detail = more ? `<div class="ipo-two-col">${ppBox('키맨', keymen)}${ppBox('권장 순서', c.steps.length ? ppUl(c.steps, 'ol') : PP_NONE)}</div>
      <div class="ipo-two-col">${ppBox('접근 포인트', point || PP_NONE)}${ppBox('기존 투자자와 주소', etc || PP_NONE)}</div>
      ${c.sources.length ? ppBox('출처', ppUl(c.sources)) : ''}` : '';
  return `<div class="pp-cp-co ipo-stack" data-cp-id="${esc(x.id)}" data-cp-c="${esc(c.co)}">
    ${mOpen ? `<div class="ipo-two-col">${mail}<div class="ipo-stack">${ppBox('전화', calls)}${log}</div></div>` : `<div class="ipo-two-col"><div class="ipo-stack">${log}${mail}</div>${ppBox('전화', calls)}</div>`}
    ${routes}
    <button type="button" class="btn sm pp-cp-more" data-cp-more aria-expanded="${more}">${more ? '접기' : '자세히'}${ico('right', 'sm')}</button>
    ${detail}</div>`;
}

/* 줄·칸을 outerHTML·innerHTML로 갈아 끼우면 그 안에 있던 포커스가 body로 빠진다. 갈아 끼우기 전에 포커스 자리(태그와 data-* 이름, 없으면 class, 같은 것 중 몇 번째)를 적어 두고
   새 요소에서 같은 자리로 되돌린다(vc.js 펼침 단추와 같은 방식). 키보드로 쓰던 분이 처음부터 Tab을 다시 누르지 않게 */
const PP_FK_STATE = new Set(['on', 'open', 'sel', 'pp-cl0', 'pp-done', 'pp-drop', 's-1']);
function ppFocusKey(box) {
  const a = document.activeElement; if (!a || !box || !box.contains(a)) return null;
  if (a === box) return { self: true };
  const d = [...a.attributes].filter((t) => t.name.startsWith('data-')).map((t) => `[${t.name}]`).join('');
  const sel = a.tagName.toLowerCase() + (d || [...a.classList].filter((c) => !PP_FK_STATE.has(c)).map((c) => `.${CSS.escape(c)}`).join(''));
  return { sel, n: [...box.querySelectorAll(sel)].indexOf(a) };
}
function ppFocusBack(box, k) {
  if (!k || !box || !box.isConnected) return;
  const all = k.self ? [box] : box.querySelectorAll(k.sel), el = all[k.self ? 0 : k.n] || all[0];
  if (el && document.activeElement !== el) el.focus({ preventScroll: true });
}

// 화면에 있는 컨택 플랜 칸(id가 있으면 그것만)과 전화할 곳 목록을 다시 그린다
function ppCpPaint(id) {
  const h = ppS.host; if (!h || !h.isConnected) return;
  if (ppS.view === 'call' && !ppS.solo) { ppDraw(); return; }
  h.querySelectorAll('.pp-cp[data-cp]').forEach((s) => { if (id && s.dataset.cp !== id) return; const x = ppFind(s.dataset.cp); if (!x) return; const fk = ppFocusKey(s); s.innerHTML = ppCpInner(x); ppFocusBack(s, fk); });
  // 목록 '컨택' 칩도: 플랜을 불러오기 전에 그린 줄은 회사가 여럿인 딜도 회사별로 안 나뉘어 있다
  h.querySelectorAll('.pp-row[data-id] > .pp-line > .pp-c-cl').forEach((c) => { const rid = c.closest('.pp-row').dataset.id; if (id && rid !== id) return; const x = ppFind(rid); if (!x) return; const fk = ppFocusKey(c), ln = c.parentElement; c.outerHTML = ppClCell(x); ppFocusBack(ln?.querySelector(':scope > .pp-c-cl'), fk); });
  ppCallN();
}

/* 기록: 메일·전화는 회사별 연락 횟수로 다음 연락일을 정한다(05. 딜소싱\컨택 플랜 프롬프트.md 「원칙」, 2026-12-05).
   콜드 3주 4번: 첫날, 3일, 11일, 21일 무렵. 소개(출처 '소개') 2주 3번: 첫날, 5일, 14일 무렵. 날짜는 첫 연락일 기준.
   횟수를 채우면 다음 연락일을 비우고 할 일 '멈춤'. 답 받음 = 미팅 일정 잡기(다음 연락일 그대로), 답을 받은 회사는 이후 메일·전화로 날짜를 바꾸지 않음.
   48시간 안에 두 번 연락하지 않게 다음 연락일은 오늘부터 2일 뒤보다 앞서지 않음. 주말이면 월요일 */
const PP_CAD = { cold: [[3, '확인 전화'], [11, '정보 메일'], [21, '정리 메일']], intro: [[5, '후속 메일이나 전화'], [14, '정리 메일']] };
function ppBizDay(n, from = today()) { const d = addDays(parse(from), n), w = d.getDay(); return ymd(w === 6 ? addDays(d, 2) : w === 0 ? addDays(d, 1) : d); }
function ppCpLog(id, co, k) {
  const x = ppFind(id); if (!x || !PP_CL[k]) return;
  const c = ppCpState(x).cos.find((m) => m.co === co), tel = c?.calls.map((m) => m.tel).find((t) => /^[\d\s()+-]{7,}$/.test(t || '')) || '';
  const p = { cl: [...ppCl(x), { d: today(), k, by: ppMe(), co }] };
  const mine = p.cl.filter((l) => (l.co || x.name) === co && /^\d{4}-\d{2}-\d{2}$/.test(l.d || ''));
  if ((k === 'mail' || k === 'call') && !mine.some((l) => l.k === 'reply')) {
    const out = mine.filter((l) => l.k === 'mail' || l.k === 'call').map((l) => l.d).sort(), step = PP_CAD[x.src === '소개' ? 'intro' : 'cold'][out.length - 1];
    if (step) { const t = ppBizDay(step[0], out[0]), min = ppBizDay(2); p.next = t > min ? t : min; p.action = `${step[1]} ${co}${step[1] === '확인 전화' && tel ? ` ${tel}` : ''}`; }
    else { p.next = ''; p.action = `멈춤 ${co}`; }
  } else if (k === 'reply') p.action = `미팅 일정 잡기 ${co}`;
  ppSet(id, p);
  ppFormSync(id, p);
  ppCpPaint(id);
  toast(`기록했습니다${p.next ? `. 다음 연락일 ${mdw(p.next)}` : p.action?.startsWith('멈춤') ? '. 연락 멈춤' : ''}`);
}
// 목록 칩과 딜 화면 단추에서 고른 기록: 기록한 뒤 메모 창(건너뛰어도 기록은 남는다)
function ppClQuick(id, co, k) {
  ppCpLog(id, co, k);
  const x = ppFind(id); if (!x || typeof openSheet !== 'function') return;
  const n = ppCl(x).length - 1;
  openSheet(`<h3>${esc(mdw(today()))} ${esc(PP_CL[k])}</h3><p class="pp-cf-name">${esc(co)}</p>
    <textarea class="area pp-clmemo" maxlength="300" placeholder="메모(선택)" aria-label="기록 메모"></textarea>
    <div class="pp-cf-act"><button type="button" class="btn grey" data-cancel>건너뛰기</button><button type="button" class="btn primary" data-ok>저장</button></div>`, (el, close) => {
    const ta = el.querySelector('textarea');
    setTimeout(() => ta.focus(), 50);
    el.querySelector('[data-cancel]').onclick = close;
    el.querySelector('[data-ok]').onclick = () => { ppCpMemo(id, n, ta.value.trim()); ppCpPaint(id); close(); };
  }, 'pp-sheet');
}
// 기록 메모 저장(메모 창 ppMemoSheet, ppClQuick에서. 목록 '컨택' 칸도 같이 바뀐다)
function ppCpMemo(id, n, v) {
  const x = ppFind(id); if (!x) return;
  const cl = ppCl(x); if (!cl[n] || String(cl[n].memo || '') === v) return;
  ppSet(id, { cl: cl.map((l, k) => (k === n ? (v ? { ...l, memo: v } : (({ memo, ...r }) => r)(l)) : l)) });
}
function ppCpUnlog(id, n) {
  const x = ppFind(id); if (!x) return;
  const cl = ppCl(x); if (!cl[n]) return;
  ppSet(id, { cl: cl.filter((_, k) => k !== n) });
  ppCpPaint(id);
}
// 컨택 기록 휴지통: 공유 기록이라 지우기 전에 묻는다(딜 삭제 ppAskDelete와 같은 창)
function ppAskUnlog(id, n) {
  const x = ppFind(id), l = x && ppCl(x)[n]; if (!l) return;
  const what = [/^\d{4}-\d{2}-\d{2}$/.test(l.d || '') ? mdw(l.d) : '', PP_CL[l.k] || l.k || '', l.co && l.co !== x.name ? l.co : ''].filter(Boolean).join(' ');
  const was = JSON.stringify(l), go = () => { const now = ppFind(id); if (now && JSON.stringify(ppCl(now)[n]) === was) ppCpUnlog(id, n); }; // 그사이 다른 분 저장으로 순서가 바뀌었으면 지우지 않음
  if (typeof openSheet !== 'function') { if (confirm(`${what} 기록을 지울까요?`)) go(); return; }
  openSheet(`<h3>이 기록을 지울까요?</h3><p class="pp-cf-name">${esc(x.name)}<br><span class="muted">${esc(what)}</span></p>
    <div class="pp-cf-act"><button type="button" class="btn grey" data-cancel>취소</button><button type="button" class="btn pp-danger" data-ok>삭제</button></div>`, (el, close) => {
    el.querySelector('[data-cancel]').onclick = close;
    el.querySelector('[data-ok]').onclick = () => { close(); go(); };
  }, 'pp-sheet');
}
// 기록 버튼이 바꾼 다음 연락일·할 일을 펼친 칸 입력에도(쓰고 있는 칸은 그대로)
function ppFormSync(id, p) {
  const row = ppS.host?.querySelector(`.pp-row[data-id="${CSS.escape(id)}"]`); if (!row) return;
  ['next', 'action'].forEach((f) => {
    const el = f in p && row.querySelector(`[data-pp-f="${f}"]`);
    if (el && document.activeElement !== el) { el.value = p[f]; el.defaultValue = p[f]; }
  });
}

function ppCpReq(id) {
  if (!ppFind(id)) return;
  ppSet(id, { cpReq: ppNow() });
  ppCpPaint(id);
  toast(`${ppCpNext()}에 컨택 플랜을 만듭니다`);
}

async function ppCpDraft(id, co) {
  const x = ppFind(id), c = x && ppCpState(x).cos.find((m) => m.co === co), key = ppCpKey(id, co);
  if (!c || !x.owner || ppMe() !== x.owner || ppS.cpBusy.has(key)) return;
  ppS.cpBusy.add(key); ppCpPaint(id);
  try {
    const sig = typeof mailLoadSig === 'function' ? await mailLoadSig() : '';
    const font = typeof MAIL_FONT === 'string' ? MAIL_FONT : "Pretendard,'Malgun Gothic',sans-serif";
    const lines = ppMailText(x, c).split('\n').map((l) => `<div>${esc(l) || '<br>'}</div>`).join('');
    const to = c.mail.to.split(/[,;\s]+/).filter((a) => PP_MAIL_RE.test(a)).map((address) => ({ emailAddress: { address } }));
    const msg = { subject: ppSubject(c), body: { contentType: 'HTML', content: `<div style="font-family:${font};font-size:14px;line-height:1.6;color:#111827">${lines}<div><br></div>${sig ? `<div data-sig="1">${sig}</div>` : ''}</div>` } };
    if (to.length) msg.toRecipients = to;
    const d = await G.post('/me/messages', msg);
    ppS.cpDraft[key] = /^https:\/\//.test(d?.webLink || '') ? d.webLink : '';
    toast('Outlook 임시 보관함에 넣었습니다');
  } catch (e) { toast(e.status === 403 ? '메일 권한이 없습니다.' : '초안을 만들지 못했습니다. 잠시 후 다시 시도해 주세요.'); }
  finally { ppS.cpBusy.delete(key); ppCpPaint(id); }
}

/* 회사 공용 프롬프트(팀 파일함 05. 딜소싱/컨택 플랜 프롬프트.md)의 '프롬프트 시작' 아래를 회사 이름·보내는 사람·참고 자료를 채워 복사한다.
   회사는 보고 있는 회사 탭, 플랜이 없으면 딜 이름. 보내는 사람은 담당(없으면 나) */
const PP_PROMPT = '팀/05. 딜소싱/컨택 플랜 프롬프트.md';
TAB_INFO['pp-cp-prompt'] = { title: '컨택 플랜 프롬프트', rows: [
  ['무엇인가', '컨택 플랜을 만들 때 쓰는 회사 공용 지침입니다. 연락 원칙, 조사 방법, 메일 양식, 우리 회사 소개가 들어 있습니다.'],
  ['왜 있나', [
    '자동으로 만들어지기를 기다리지 않고 바로 만들어 보실 때 씁니다.',
    '누가 만들어도 같은 원칙과 같은 메일 양식으로 나오게 하려는 것입니다. 자동 작성도 이 파일을 그대로 읽습니다.',
  ]],
  ['쓰는 법', [
    '프롬프트 복사를 누르면 회사 이름과 보내는 사람(담당)이 채워진 채로 복사됩니다.',
    'Claude나 ChatGPT에서 웹 검색을 켜고 붙여 넣으시면 됩니다.',
  ]],
  ['고칠 때', '공용 폴더 05. 딜소싱의 \'컨택 플랜 프롬프트\' 파일을 고치시면 다음 자동 작성부터 반영됩니다. \'## \'로 시작하는 제목 줄 이름은 그대로 두세요.'],
] };
async function ppCpPrompt(id) {
  const x = ppFind(id); if (!x) return;
  try {
    const raw = String((await STORE.readText(PP_PROMPT)).text || ''), mark = '===== 프롬프트 시작 =====';
    if (!raw.includes(mark)) throw new Error('형식');
    const cos = ppCpState(x).cos, co = cos.length ? cos[Math.min(ppS.cpCo[id] || 0, cos.length - 1)].co : x.name;
    const ref = [x.introducer && `소개해 준 분 ${x.introducer}`, x.note].filter(Boolean).join(' / ').replace(/\s+/g, ' ');
    const text = raw.split(mark)[1].replace(/^\s+/, '')
      .replace(/^\[회사 이름\]:.*$/m, `[회사 이름]: ${co}`)
      .replace(/^\[보내는 사람\]:.*$/m, `[보내는 사람]: ${ppWho(x.owner || ppMe())}`)
      .replace(/^\[참고 자료\]:.*$/m, `[참고 자료]: ${ref}`);
    await navigator.clipboard.writeText(text);
    toast(`${co} 프롬프트를 복사했습니다`);
  } catch (e) { toast(e.message === '형식' ? '프롬프트 파일 형식이 바뀌었습니다' : '프롬프트를 복사하지 못했습니다'); }
}

async function ppCpCopy(id, co) {
  const x = ppFind(id), c = x && ppCpState(x).cos.find((m) => m.co === co); if (!c) return;
  try { await navigator.clipboard.writeText(ppMailText(x, c)); toast('본문을 복사했습니다'); } catch { toast('복사하지 못했습니다'); }
}

/* ---------- 전화할 곳: 진행 중 딜 중 컨택 플랜에 전화가 있는 회사. 연락일이 오늘이거나 지난 곳, 메일 보낸 곳, 나머지 순 ---------- */
function ppCalls() {
  if (!ppS.cpAt || ppS.cpErr) return [];
  const q = ppS.q.trim().toLowerCase(), td = today(), out = [];
  ppS.items.forEach((x) => {
    if (!ppOk(x) || !ppLive(x)) return;
    const st = ppCpState(x);
    st.cos.forEach((c) => {
      if (!c.calls.length) return;
      if (q && ![x.name, c.co, x.owner, ...c.calls.map((k) => `${k.tel} ${k.ask}`)].join(' ').toLowerCase().includes(q)) return;
      const logs = ppCl(x).filter((l) => l.co === c.co || (!l.co && st.cos.length === 1)), nx = ppNext(x);
      const last = logs.filter((l) => /^\d{4}-\d{2}-\d{2}$/.test(l.d || '')).sort((a, b) => a.d.localeCompare(b.d)).pop();
      out.push({ x, c, last, g: nx && nx <= td ? 0 : logs.some((l) => l.k === 'mail') ? 1 : 2 });
    });
  });
  return out.sort((a, b) => a.g - b.g || (ppNext(a.x) || '9999').localeCompare(ppNext(b.x) || '9999') || a.c.co.localeCompare(b.c.co, 'ko'));
}
function ppCallN() {
  const n = ppS.host?.querySelector('#pp-calls-n'); if (n) n.textContent = ppS.cpAt && !ppS.cpErr ? String(ppCalls().length || '') : '';
}

const PP_KHEAD = `<div class="ipo-head pp-kcols"><div class="pp-k-next">다음 연락</div><div class="pp-k-name">회사</div><div class="pp-k-own">담당</div><div class="pp-k-tel">번호</div>
  <div class="pp-k-ask">누구 찾기</div><div class="pp-k-when">언제</div><div class="pp-k-last">마지막 기록</div><div class="pp-k-act"></div></div>`;

// 지금 차례인 전화 한 곳: 번호가 있는 곳만 번호마다 한 번, 전화한 횟수만큼 다음 차례로. 나머지는 딜 화면 컨택 플랜에
function ppCallNow(x, c) {
  const seen = new Set(), no = c.calls.filter((k) => { const t = ppTelNo(k.tel); return t && !seen.has(t) && seen.add(t); }), a = no.length ? no : c.calls.slice(0, 1);
  const done = ppCl(x).filter((l) => l.k === 'call' && (!l.co || l.co === c.co)).length;
  return [a[Math.min(done, a.length - 1)], a.length - 1];
}
function ppCallRow({ x, c, last }) {
  const nx = ppNext(x);
  const [next, cls] = ppNextHTML(x, nx);
  const [k, rest] = ppCallNow(x, c);
  return `<div class="pp-call pp-kcols" data-cp-id="${esc(x.id)}" data-cp-c="${esc(c.co)}">
    <div class="pp-k-next pp-c-next${cls}">${next}</div>
    <div class="pp-k-name"><a class="ipo-ttl" href="${ppSoloHref(x.id)}" target="_blank" rel="noopener">${esc(c.co)}</a>${c.co !== x.name ? `<div class="ipo-sub">${esc(x.name)}</div>` : ''}</div>
    <div class="pp-k-own${x.owner ? '' : ' none'}">${x.owner ? esc(x.owner) : ppDash}</div>
    <div class="pp-k-tel">${ppTel(k.tel, true) || `<span class="muted" title="${esc(k.tel || '')}">번호 없음</span>`}${rest ? `<div class="ipo-sub">외 ${rest}곳</div>` : ''}${k.ask || k.when ? `<span class="pp-k-sub">${k.ask ? `<span>${esc(k.ask)}</span>` : ''}${k.when ? `<span class="w">${esc(k.when)}</span>` : ''}</span>` : ''}</div>
    <div class="pp-k-ask${k.ask ? '' : ' none'}">${k.ask ? esc(k.ask) : ppDash}</div>
    <div class="pp-k-when${k.when ? '' : ' none'}">${k.when ? esc(k.when) : ppDash}</div>
    <div class="pp-k-last${last ? '' : ' none'}">${last ? `${esc(PP_CL_S[last.k] || '')} ${esc(md(last.d))}` : ppDash}</div>
    <div class="pp-k-act"><button type="button" class="btn sm" data-cp-log="call">전화함</button></div>
  </div>`;
}

function ppCallBody() {
  if (!ppS.cpAt) { if (!ppS.cpLoading) ppCpLoad(); return '<div class="empty">불러오는 중…</div>'; }
  if (ppS.cpErr) return `<div class="empty">${esc(ppS.cpErr)}</div>`;
  const a = ppCalls();
  if (!a.length) return `<div class="empty">${ppS.q.trim() ? '조건에 맞는 곳이 없습니다.' : '전화할 곳이 없습니다. 진행 중 딜에 컨택 플랜이 만들어지면 여기에 모입니다.'}</div>`;
  return PP_KHEAD + a.map(ppCallRow).join('');
}

function ppSummary() {
  if (!ppS.at) return '';
  const td = today(), d = new Date(), end = ymd(addDays(d, 6 - ((d.getDay() + 6) % 7))); // 이번 주 = 일요일까지
  const live = ppS.items.filter((x) => ppOk(x) && ppLive(x));
  const week = live.filter((x) => ppNext(x) && ppNext(x) >= td && ppNext(x) <= end).length;
  const over = live.filter((x) => ppNext(x) && ppNext(x) < td).length;
  return `<span>진행 중 <b>${live.length}</b></span><span>이번 주 연락 <b>${week}</b></span><span class="${over ? 'pp-over' : 'pp-zero'}">연락일 지남 <b>${over}</b></span>`;
}

function ppBody() {
  if (ppS.view === 'call') return ppCallBody();
  if (!ppS.items.some(ppOk)) return '<div class="empty">아직 등록된 딜이 없습니다.</div>';
  const list = ppList();
  if (!list.length) return '<div class="empty">조건에 맞는 딜이 없습니다.</div>';
  if (ppS.stage !== 'live') return PP_HEAD + list.map(ppRow).join('');
  // 진행 중은 단계별 묶음(많이 진행된 단계부터). 묶음 안은 고른 정렬 순서 그대로
  return PP_HEAD + PP_STAGES.filter((s) => !PP_END.includes(s)).reverse().map((s) => { const a = list.filter((x) => ppStage(x) === s); return a.length ? `<div class="rd-grp pp-grp"><b>${s}</b><span>${a.length}</span></div>${a.map(ppRow).join('')}` : ''; }).join('');
}

/* 다시 그릴 때 쓰던 칸을 지키기: 포커스·커서·아직 저장 안 한 입력·늘린 메모 높이 (다른 분 변경이 합쳐져 다시 그려도 입력이 날아가지 않게)
   다시 그리는 동안(ppDrawing) 지워지는 칸의 change·focusout(Chromium은 이때도 낸다)으로는 저장하지 않는다 — 쓰던 값은 되살린 칸에 남고,
   저장이 계속 실패할 때 되돌림 → 다시 그리기 → 저장 → 실패가 끝없이 돌지 않게. 그 행이 목록에서 빠져 되살릴 칸이 없으면 쓰던 값을 저장한다 */
const ppSel = (el, k) => { try { return el[k]; } catch { return null; } };
let ppDrawing = false;
function ppKeep(root, fn) {
  const a = document.activeElement;
  const st = a && root.contains(a) && a.matches('[data-pp-f]') ? {
    id: a.closest('.pp-row')?.dataset.id, f: a.dataset.ppF, v: a.value, typed: a.tagName !== 'SELECT' ? a.value !== a.defaultValue : !!a.dataset.pend, // 선택 상자는 키보드로 바꾸고 아직 반영 안 한 값(ppSelKey)
    s: ppSel(a, 'selectionStart'), e: ppSel(a, 'selectionEnd'),
  } : null;
  const hs = [...root.querySelectorAll('textarea[data-pp-f]')].filter((t) => t.style.height).map((t) => [t.closest('.pp-row')?.dataset.id, t.style.height]);
  ppDrawing = true;
  try { fn(); } finally { ppDrawing = false; }
  hs.forEach(([id, h]) => { const t = id && root.querySelector(`.pp-row[data-id="${CSS.escape(id)}"] textarea[data-pp-f]`); if (t) t.style.height = h; });
  if (!st?.id) return;
  const el = root.querySelector(`.pp-row[data-id="${CSS.escape(st.id)}"] [data-pp-f="${st.f}"]`);
  if (!el) { if (st.typed) ppCommit(a); return; } // 지워진 칸(a)에 쓰던 값이 남아 있다. 지운 딜이면 ppCommit이 건너뛴다
  if (st.typed) { el.value = st.v; if (el.tagName === 'SELECT') { el.dataset.pend = '1'; el.dataset.kb = '1'; } }
  el.focus({ preventScroll: true });
  if (st.s != null) { try { el.setSelectionRange(st.s, st.e); } catch { /* 날짜 칸 */ } }
}

/* 보기 링크로 펼친 행을 보여 줄 때: 행이 보이는 높이(스크롤 칸에서 폰 아래 탭 막대를 뺀 높이)에 다 들어가면 행 전체를 가운데에,
   길면 머리 줄이 맨 위(8 띄움)에 오게 — radar.js rdReveal·ipo.js ipoReveal과 같은 방식 */
function ppReveal(r) {
  const sc = r.closest('.scroll');
  if (!sc) { r.scrollIntoView({ block: r.offsetHeight <= innerHeight ? 'center' : 'start' }); return; }
  const tb = document.querySelector('.tabbar'), vis = sc.clientHeight - (tb ? tb.offsetHeight : 0), h = r.offsetHeight;
  const top = r.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop;
  sc.scrollTop = h <= vis ? top - (vis - h) / 2 : top - 8;
}

function ppDraw() {
  if (ppS.solo) { ppSoloDraw(); return; }
  const h = ppS.host, b = h && h.querySelector('#pp-body'); if (!b || !ppS.at) return;
  // 한글 조합 중에 칸을 바꾸면 글자가 깨지므로 조합이 끝나거나 칸을 벗어날 때 그린다
  if (ppS.ime && b.contains(document.activeElement)) { ppS.redraw = true; return; }
  if (document.activeElement?.matches?.('[data-pp-note]') && b.contains(document.activeElement)) { ppS.redraw = true; return; } // 검토 노트를 쓰는 중
  ppS.redraw = false;
  ppKeep(b, () => { b.innerHTML = ppBody(); });
  const s = h.querySelector('#pp-sum'); if (s) s.innerHTML = ppSummary();
  const cg = h.querySelector('#pp-cls'); if (cg) cg.innerHTML = ppClsHtml();
  h.querySelectorAll('[data-pp-stage]').forEach((x) => { const on = x.dataset.ppStage === ppS.stage; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
  const call = ppS.view === 'call', cb = h.querySelector('#pp-calls');
  h.querySelector('.pp-card')?.classList.toggle('pp-callmode', call);
  if (cb) { cb.classList.toggle('on', call); cb.setAttribute('aria-pressed', call); }
  ppCallN();
  ppNavN();
  ppViewSave();
  ppFsAuto();
  if (ppS.focus) {
    const r = b.querySelector(`.pp-row[data-id="${CSS.escape(ppS.focus)}"]`);
    ppS.focus = null;
    if (r) ppReveal(r);
  }
}

// 한 칸을 고친 뒤: 목록 줄·수정자·단계 버튼·요약만 바꾼다(펼친 칸의 입력·포커스는 그대로).
// 마우스를 누르는 사이(칸을 벗어나며 저장된 경우)에 줄을 바꾸면 그 클릭이 사라지므로 손을 뗀 뒤에 바꾼다
let ppPressed = 0;
const ppPending = new Set();
// 목록 줄을 누를 때만 미룬다(선택 상자는 누르면 목록이 떠서 mouseup이 페이지로 오지 않는다)
document.addEventListener('mousedown', (e) => { ppPressed = e.target.closest?.('.pp-line') && !e.target.closest('select') ? Date.now() : 0; }, true);
document.addEventListener('mouseup', () => setTimeout(() => { ppPressed = 0; const ids = [...ppPending]; ppPending.clear(); ids.forEach(ppPaint); }, 0), true);
/* 행을 갈아 끼울 때 보던 자리를 지킨다 — .ipo-page는 브라우저 스크롤 고정을 꺼 두었으므로(ipo.css) 직접 맞춘다.
   기준 행은 key 행이 화면에 조금이라도 보이면 그 행, 아니면 머리가 화면 안에 있는 맨 위 행(없으면 화면 맨 위에 걸친 행).
   재는 자리는 기준 행 바로 위(앞에 보이는 형제의 아래 바깥 여백 끝, 없으면 자기 위 바깥 여백 끝)라, 기준 행 자신이 펼쳐지며 생기는 여백·테두리는 그대로 두고
   그 위에서 바뀐 높이만 .scroll로 되돌린다(위 행이 접혀도 보던 줄이 그대로). 바뀐 것이 없으면 scrollTop을 쓰지 않는다(하던 스크롤이 끊기지 않게) */
function ppHold(b, key, fn) {
  const sc = b && b.closest('.scroll'); if (!sc) return fn();
  const tb = document.querySelector('.tabbar'), t = sc.getBoundingClientRect().top, e = t + sc.clientHeight - (tb ? tb.offsetHeight : 0);
  const rows = [...b.querySelectorAll('.pp-row[data-id]')], at = (r) => r.getBoundingClientRect(), k = key == null ? null : rows.find((r) => r.dataset.id === key);
  const pin = (k && at(k).bottom > t && at(k).top < e ? k : null) || rows.find((r) => at(r).top >= t && at(r).top < e) || rows.find((r) => at(r).top < t && at(r).bottom > t);
  if (!pin) return fn();
  const up = (r) => { let p = r.previousElementSibling; while (p && !p.getClientRects().length) p = p.previousElementSibling;
    return p ? at(p).bottom + (parseFloat(getComputedStyle(p).marginBottom) || 0) : at(r).top - (parseFloat(getComputedStyle(r).marginTop) || 0); };
  const id = pin.dataset.id, y0 = up(pin), out = fn();
  const now = [...b.querySelectorAll('.pp-row[data-id]')].find((r) => r.dataset.id === id), dy = now ? up(now) - y0 : 0;
  if (Math.abs(dy) >= 0.5) sc.scrollTop += dy;
  return out;
}

function ppPaint(id) {
  if (ppPressed && Date.now() - ppPressed < 2000) { ppPending.add(id); return; }
  const h = ppS.host; if (!h) return;
  const x = ppFind(id), row = h.querySelector(`.pp-row[data-id="${CSS.escape(id)}"]`);
  // 줄이 화면 위 가장자리보다 위에서 시작하면 그 줄 아래 끝이 움직인 만큼 .scroll을 되돌린다(.ipo-page는 스크롤 고정을 꺼 둠, 맨 아래에서 브라우저가 이미 당긴 만큼은 빼지 않음).
  // 재는 것은 모든 쓰기를 마친 뒤 한 번 — WebKit은 .pp-by·#pp-sum을 바꿀 때 맨 아래에서 한 번 더 당긴다
  let sc = null, above = false, b0 = 0;
  if (row && x) {
    const ln = row.querySelector('.pp-line');
    if (ln) {
      sc = ln.closest('.scroll'); above = !!sc && ln.getBoundingClientRect().top < sc.getBoundingClientRect().top; b0 = ln.getBoundingClientRect().bottom;
      const fk = ppFocusKey(ln);
      ln.outerHTML = ppS.solo === id ? ppSoloLine(x) : ppLine(x);
      ppFocusBack(row.querySelector(':scope > .pp-line'), fk);
    }
    const by = row.querySelector('.pp-by'); if (by) by.innerHTML = ppBy(x);
    const rv = row.querySelector('.pp-runv'); if (rv) rv.innerHTML = ppRunView(x);
  }
  const s = h.querySelector('#pp-sum'); if (s) s.innerHTML = ppSummary();
  ppNavN();
  const nl = above && row.querySelector('.pp-line'), dy = nl ? nl.getBoundingClientRect().bottom - b0 : 0;
  if (Math.abs(dy) >= 0.5) sc.scrollTop += dy;
}

// 새 딜이나 다른 탭 '파이프라인에 있음'으로 온 딜이 지금 필터에 걸려 안 보이면 필터를 풀고 그 줄로
function ppShow(id) {
  const x = ppFind(id); if (!x) return;
  ppS.view = 'list';
  if (!(ppS.stage === 'live' ? ppLive(x) : ppStage(x) === ppS.stage)) ppS.stage = ppLive(x) ? 'live' : ppStage(x);
  if (ppS.cls && ppCls(x) !== ppS.cls) ppS.cls = '';
  if (!ppList().some((m) => m.id === id)) { ppS.q = ''; const q = ppS.host?.querySelector('#pp-q'); if (q) q.value = ''; }
  ppS.focus = id;
  ppDraw();
}

// 메뉴 '파이프라인' 숫자(home.js): 단계나 다음 연락일을 고치면 바로 다시 센다
function ppNavN() { if (ppS.at && typeof hbSet === 'function' && typeof hbPipeN === 'function') hbSet('pipeline', ...hbPipeN()); }

/* ---------- 입력 저장 ---------- */
function ppCommit(el) {
  const row = el.closest('.pp-row'); if (!row) return;
  const id = row.dataset.id, f = el.dataset.ppF, x = ppFind(id); if (!x || !f) return;
  let v = String(el.value || '');
  const typing = document.activeElement === el;
  if (f === 'next') {
    // 연도를 치는 중(0002·20261…)이면 기다렸다가 칸을 벗어날 때 고쳐서 저장. 끝까지 틀리면 원래 날짜로 되돌린다
    const fixed = typeof fixYmd === 'function' ? fixYmd(v) : v;
    if (typing && fixed !== v) return;
    v = fixed;
    if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) { if (!typing) { el.value = ppNext(x); el.defaultValue = ppNext(x); } return; }
  } else v = v.trim();
  if (f === 'name' && !v) { el.value = x.name; el.defaultValue = x.name; return; } // 회사명은 비울 수 없다
  if (el.tagName !== 'SELECT') { if (el.value !== v && !typing) el.value = v; el.defaultValue = v; }
  ppSet(id, { [f]: v });
}

// 날짜 칸은 키보드로 고치면 칸마다 change가 나서 잠시 모았다 저장(칸을 벗어나면 바로)
let ppDateT = null, ppDateEl = null;
function ppDateLater(el) { clearTimeout(ppDateT); ppDateEl = el; ppDateT = setTimeout(() => ppDateNow(), 700); }
function ppDateNow() { if (!ppDateEl) return; clearTimeout(ppDateT); const el = ppDateEl; ppDateEl = null; ppDateT = null; ppCommit(el); }

// 입력 중에 다른 메뉴로 옮기거나 앱을 내리면 칸이 사라져도 쓰던 내용은 저장한다
function ppFlush() {
  if (ppDateEl) ppDateNow();
  const el = ppS.field;
  if (el && el.tagName !== 'SELECT' && el.value !== el.defaultValue) ppCommit(el);
}
window.addEventListener('hashchange', ppFlush);
document.addEventListener('visibilitychange', () => { if (document.hidden) ppFlush(); else if (ppS.cpAt) ppCpLoad(); }); // 돌아오면 5분 지난 컨택 플랜은 다시 읽는다
// 새로 고침·창 닫기: 저장은 비동기라 페이지가 내려가면 끊긴다. 쓰던 칸을 저장에 태우고, 아직 저장 중이면 묻는다
window.addEventListener('beforeunload', (e) => { ppFlush(); if (ppS.dirty.size) { e.preventDefault(); e.returnValue = ''; } });

/* ---------- 새 딜·삭제 ---------- */
function ppNewSheet() {
  if (typeof openSheet !== 'function' || document.querySelector('#pp-nf')) return;
  ppKindsEl();
  const r = (id, label, ctl) => `<div class="r"><label for="${id}">${label}</label>${ctl}</div>`;
  openSheet(`<h3>새 딜</h3>
    <form class="ev-form" id="pp-nf" autocomplete="off">
      ${r('pp-nf-co', '회사명', '<input class="input" id="pp-nf-co" name="company" maxlength="100" placeholder="회사명을 입력하세요.">')}
      ${r('pp-nf-src', '출처', `<select class="select narrow" id="pp-nf-src" name="src">${ppOpts(PP_SRCS, '소개')}</select>`)}
      ${r('pp-nf-in', '소개자', '<input class="input" id="pp-nf-in" name="introducer" maxlength="100">')}
      ${r('pp-nf-ty', '분류', `<select class="select narrow" id="pp-nf-ty" name="type">${ppOpts(PP_TYPES, ppType({ type: ppS.cls }), PP_NOCLS)}</select>`)}
      ${r('pp-nf-kd', '구분', '<input class="input narrow" id="pp-nf-kd" name="kind" maxlength="40" list="pp-kinds">')}
      ${r('pp-nf-st', '단계', `<select class="select narrow" id="pp-nf-st" name="stage">${ppOpts(PP_STAGES, '발굴')}</select>`)}
      ${r('pp-nf-ow', '담당', `<select class="select narrow" id="pp-nf-ow" name="owner">${ppOpts(ppPeople(), ppMe(), '선택')}</select>`)}
      ${r('pp-nf-nx', '다음 연락일', '<input class="input narrow" type="date" id="pp-nf-nx" name="next">')}
      ${r('pp-nf-ac', '다음 할 일', '<input class="input" id="pp-nf-ac" name="todo" maxlength="200">')}
      ${r('pp-nf-no', '메모', '<textarea class="area" id="pp-nf-no" name="note" maxlength="4000"></textarea>')}
      <div class="ev-actions"><span class="sp"></span><button type="button" class="btn grey" data-cancel>취소</button><button type="submit" class="btn primary" data-save disabled>저장</button></div>
    </form>`, (el, close) => {
    const f = el.querySelector('#pp-nf'), save = f.querySelector('[data-save]'), co = f.querySelector('#pp-nf-co');
    let busy = false;
    const sync = () => { save.disabled = busy || !co.value.trim(); };
    co.addEventListener('input', sync);
    setTimeout(() => co.focus(), 50);
    f.querySelector('[data-cancel]').onclick = close;
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const v = Object.fromEntries(new FormData(f)), name = String(v.company || '').trim();
      if (!name || busy) return;
      busy = true; sync();
      try {
        await pipeLoad();
        const nx = (typeof fixYmd === 'function' ? fixYmd(v.next) : v.next) || '';
        const id = ppCreate({
          name, src: v.src, ref: '', type: v.type, kind: String(v.kind || '').trim(), introducer: String(v.introducer || '').trim(), stage: v.stage, owner: v.owner,
          next: /^\d{4}-\d{2}-\d{2}$/.test(nx) ? nx : '', action: String(v.todo || '').trim(), note: String(v.note || '').trim(),
        });
        ppShow(id);
        await ppSave();
        if (ppFind(id)) { close(); toast('추가했습니다'); } // 저장 못 하면 창을 그대로 두어 쓴 내용을 잃지 않게
      } catch (e) { toast(e.message); }
      busy = false; sync();
    });
  }, 'wide pp-sheet');
}

function ppAskDelete(id) {
  const x = ppFind(id); if (!x) return;
  const go = async () => {
    ppTouch(id, { deleted: true });
    ppDraw();
    try { await ppSave(); } catch { /* ppSave가 되돌리고 알린다 */ }
    if (ppS.items.find((m) => m && m.id === id)?.deleted) toast('삭제했습니다');
  };
  if (typeof openSheet !== 'function') { if (confirm(`"${x.name}" 딜을 삭제할까요?`)) go(); return; }
  openSheet(`<h3>이 딜을 삭제할까요?</h3><p class="pp-cf-name">${esc(x.name)}</p>
    <div class="pp-cf-act"><button type="button" class="btn grey" data-cancel>취소</button><button type="button" class="btn pp-danger" data-ok>삭제</button></div>`, (el, close) => {
    el.querySelector('[data-cancel]').onclick = close;
    el.querySelector('[data-ok]').onclick = () => { close(); go(); };
  }, 'pp-sheet');
}

// 출처 탭으로 갈 때 그 딜을 펼쳐 둔다(이동은 링크 주소로). 신규상장은 ipo.js 의 ipoFocus(검색어·필터를 풀고 펼침, 없으면 펼침만), 예심청구·매각희망·입찰딜은 radar.js 의 radarFocus
function ppGoTab(ref) {
  const [k, ...rest] = String(ref || '').split(':'), key = rest.join(':');
  if (k === 'ipo' && key) {
    if (typeof ipoFocus === 'function') ipoFocus(key);
    else if (typeof ipoState === 'object' && ipoState?.open instanceof Set) { ipoState.focus = key; ipoState.open.add(key); }
  } else if (['yesim', 'sell', 'bids'].includes(k) && key && typeof radarFocus === 'function') radarFocus(ref);
  else if (k === 'facts' && key && typeof factsFocus === 'function') factsFocus(key);
  else if ((k === 'delist' || k === 'lowpbr') && key && typeof delistFocus === 'function') delistFocus(ref); // lowpbr: 상폐 위험·CB 탭의 저PBR 우량 보기(12/22)
  else if (k === 'pe' && key && typeof peFocus === 'function') peFocus(ref);
  else if ((k === 'cons' || k === 'deep') && key && typeof tgtFocus === 'function') tgtFocus(ref);
  else if (k === 'round' && key && typeof roundFocus === 'function') roundFocus(ref); // 투자 라운드(round.js, 2026-11-18)
  else if (k === 'si' && key && typeof siFocus === 'function') siFocus(ref); // SI 타깃(si.js, 2026-11-18)
  else if (k === 'space' && key && typeof spaceFocus === 'function') spaceFocus(ref); // 우주·방산 후보(space.js, 2026-11-25)
  else if (k === 'ind' && key && typeof indFocus === 'function') indFocus(ref); // 산업 리서치 › 주목 기업(industry.js, 2026-12-22)
  else if (k === 'events' && key && typeof evState === 'object') evState.focus = key; // 행사: 그 행사를 펼치고 그 자리로(events.js)
  else if (k === 'kmx' && key && typeof kmxS === 'object') { // 매물장터: 매도/매수 쪽을 맞추고 펼침
    const it = kmxS.data?.items?.find((x) => x.id === key);
    if (it && it.side !== kmxS.side) { kmxS.side = it.side; viewSet('kmx.side', it.side); }
    kmxS.open.add(key);
  }
}

async function ppRefresh(btn) {
  btn.disabled = true;
  try { await Promise.all([pipeLoad(true), ppCpLoad(true), typeof fqLoad === 'function' ? fqLoad(true) : null]); ppDraw(); } catch (e) { toast(e.message); } finally { btn.disabled = false; }
}

/* 목록 단계·컨택 칩과 펼친 칸의 선택 상자(출처·유형·담당 등 data-pp-f): Windows 크롬·엣지는 닫힌 칸에서 화살표·글자 키마다 change를 낸다.
   키보드로 바꾼 값은 Enter나 칸을 벗어날 때 한 번만 반영하고(Esc는 되돌림), 마우스로 고른 것과 목록을 열고(Space·F4·Alt+화살표) 고른 것은 바로 */
const PP_SEL = '[data-pp-stsel], [data-pp-clsel], select[data-pp-f]';
const PP_SEL_NAV = /^(Arrow(Up|Down|Left|Right)|Home|End|PageUp|PageDown)$/;
function ppSelApply(el) {
  if (el.matches('[data-pp-f]')) { if (ppDrawing) return; delete el.dataset.pend; delete el.dataset.kb; ppCommit(el); return; } // 다시 그리는 중이면 ppKeep이 새 칸에 넘긴다
  delete el.dataset.pend; delete el.dataset.kb;
  const id = el.closest('.pp-row')?.dataset.id; if (!id) return;
  if (el.matches('[data-pp-clsel]')) { const [k, ...co] = el.value.split('|'); el.value = ''; if (PP_CL[k]) ppClQuick(id, co.join('|'), k); return; }
  if (!PP_STAGES.includes(el.value)) return;
  const x = ppFind(id), was = x && ppStage(x);
  ppSet(id, { stage: el.value });
  if (was) ppMoved(id, was);
}
/* 단계를 바꿔 지금 보는 단계 칸에서 빠지는 딜은 목록에서 바로 뺀다(12/24 사용자 "드랍하면 안 보이게"). 잘못 골랐을 때 찾아가지 않게 알림에 되돌리기를 단다 */
function ppMoved(id, was) {
  const x = ppFind(id); if (!x || ppS.solo) return;
  const st = ppStage(x); if (st === was) return;
  const stay = ppS.stage === 'live' ? ppLive(x) : st === ppS.stage;
  ppHold(ppS.host?.querySelector('#pp-body'), stay ? id : null, ppDraw); // 단계 묶음이 바뀌면 줄 자리도 옮긴다
  if (stay) return;
  toast(`${x.name}, ${st} 칸으로 옮겼습니다`, { action: '되돌리기', onAction: () => { ppSet(id, { stage: was }); ppDraw(); } });
}
function ppSelKey(ev) {
  const el = ev.target; if (!el.matches?.(PP_SEL)) return;
  if (ev.key === 'Enter') { delete el.dataset.kb; if (el.dataset.pend) { ev.preventDefault(); ppSelApply(el); } return; }
  if (ev.key === 'Escape') {
    if (!el.dataset.pend) return;
    delete el.dataset.pend; delete el.dataset.kb;
    const x = ppFind(el.closest('.pp-row')?.dataset.id);
    if (el.matches('[data-pp-f]')) { el.value = x ? String((el.dataset.ppF === 'type' ? ppType(x) : x[el.dataset.ppF]) ?? '') : el.value; return; }
    el.value = el.matches('[data-pp-clsel]') || !x ? '' : ppStage(x);
    return;
  }
  if (ev.altKey || ev.key === ' ' || ev.key === 'F4') { delete el.dataset.kb; return; }
  if (PP_SEL_NAV.test(ev.key) || (ev.key.length === 1 && !ev.ctrlKey && !ev.metaKey)) el.dataset.kb = '1';
}

// '정보 고치기': 입력 칸과 읽는 칸을 번갈아 보인다. 접기 전에 쓰던 칸을 저장
function ppEditTgl(b) {
  const row = b.closest('.pp-row'), id = row?.dataset.id; if (!id) return;
  const open = !ppS.edit.has(id);
  if (open) ppS.edit.add(id); else { ppFlush(); ppS.edit.delete(id); }
  row.querySelector('.pp-form').hidden = !open; row.querySelector('.pp-runv').hidden = open;
  b.textContent = open ? '접기' : '정보 고치기'; b.setAttribute('aria-expanded', String(open));
  if (open) row.querySelector('.pp-form .input')?.focus({ preventScroll: true });
}

function ppBind(root) {
  root.addEventListener('click', (ev) => {
    const t = ev.target;
    const mb = t.closest('[data-pp-memo]');
    if (mb) { const id = mb.closest('.pp-row')?.dataset.id; if (id) ppMemoSheet(id); return; }
    const nb = t.closest('[data-pp-nx]');
    if (nb) { const id = nb.closest('.pp-row')?.dataset.id; if (id) ppNextSheet(id); return; }
    const eb = t.closest('[data-pp-edit]');
    if (eb) { ppEditTgl(eb); return; }
    const fs = t.closest('[data-pp-stage]');
    if (fs) { ppS.stage = fs.dataset.ppStage; ppDraw(); return; }
    const fc = t.closest('[data-pp-cls]');
    if (fc) { ppS.cls = fc.dataset.ppCls; ppDraw(); return; }
    if (t.closest('#pp-ref')) { ppRefresh(t.closest('#pp-ref')); return; }
    if (t.closest('#pp-new')) { ppNewSheet(); return; }
    if (t.closest('#pp-calls')) { ppS.view = ppS.view === 'call' ? 'list' : 'call'; ppDraw(); return; }
    // 컨택 플랜 칸·전화할 곳 줄: 딜 id는 [data-cp-id], 회사는 [data-cp-c]
    const cw = t.closest('[data-cp-c]'), cpId = cw?.dataset.cpId || t.closest('[data-cp]')?.dataset.cp;
    const lg = t.closest('[data-cp-log]');
    if (lg && cw) { (ppS.solo ? ppClQuick : ppCpLog)(cw.dataset.cpId, cw.dataset.cpC, lg.dataset.cpLog); return; }
    const me = t.closest('[data-cp-memo]');
    if (me && cw) { ppMemoSheet(cw.dataset.cpId, Number(me.dataset.cpMemo)); return; }
    if (t.closest('[data-cp-mail]') && cw) { const k = ppCpKey(cw.dataset.cpId, cw.dataset.cpC); if (!ppS.cpMail.delete(k)) ppS.cpMail.add(k); ppCpPaint(cw.dataset.cpId); return; }
    const ul = t.closest('[data-cp-unlog]');
    if (ul && cw) { ppAskUnlog(cw.dataset.cpId, Number(ul.dataset.cpUnlog)); return; }
    if (t.closest('[data-cp-draft]') && cw) { ppCpDraft(cw.dataset.cpId, cw.dataset.cpC); return; }
    if (t.closest('[data-cp-copy]') && cw) { ppCpCopy(cw.dataset.cpId, cw.dataset.cpC); return; }
    if (t.closest('[data-cp-req]') && cpId) { ppCpReq(cpId); return; }
    if (t.closest('[data-cp-prompt]') && cpId) { ppCpPrompt(cpId); return; }
    const ct = t.closest('[data-cp-tab]');
    if (ct && cpId) { ppS.cpCo[cpId] = Number(ct.dataset.cpTab); ppCpPaint(cpId); return; }
    if (t.closest('[data-cp-more]') && cpId) { if (ppS.cpMore.has(cpId)) ppS.cpMore.delete(cpId); else ppS.cpMore.add(cpId); ppCpPaint(cpId); return; }
    if (t.closest('[data-pp-del]')) { ppAskDelete(t.closest('.pp-row').dataset.id); return; }
    const tl = t.closest('[data-pp-tab]');
    if (tl) { ppGoTab(tl.dataset.ppTab); return; }
    // 단독 화면 목차, 검토 노트·딜 노트·자료
    const tc = t.closest('[data-fs-toc]');
    if (tc) { ppSoloGo(tc.dataset.fsToc, true); return; }
    const rid = t.closest('.pp-row')?.dataset.id;
    if (t.closest('[data-pp-mkdir]') && rid) { ppMkdir(rid); return; }
    if (t.closest('[data-pp-dnew]') && rid) { newDealNote(rid); return; }
    const dnb = t.closest('[data-pp-dnote]');
    if (dnb) { ui.note = dnb.dataset.ppDnote; ui.noteQ = ''; ui.noteOpen = true; location.hash = '#notes'; return; }
    if (t.closest('[data-pp-nedit]') && rid) { ppNoteEdit(rid); return; }
    if (t.closest('[data-pp-ncancel]') && rid) { ppNoteCancel(rid); return; }
    if (t.closest('[data-pp-nsave]') && rid) { ppNoteSave(rid); return; }
    if (t.closest('[data-pp-nref]') && rid) { ppT.note.delete(rid); ppT.files.delete(rid); ppDtPaint(rid); ppDtEnsure(rid); return; }
    const fb = t.closest('[data-pp-file]');
    if (fb && rid) { ppFileOpen(rid, Number(fb.dataset.ppFile)); return; }
  });
  root.addEventListener('input', (ev) => {
    if (ev.target.id === 'pp-q') { ppS.q = ev.target.value; ppDraw(); return; }
    if (ev.target.matches('[data-pp-note]') && ppT.edit) { ppT.edit.text = ev.target.value; ppT.edit.dirty = true; }
  });
  root.addEventListener('keydown', (ev) => { // 검토 노트 고치는 칸: Ctrl+S 저장
    if (!ev.target.matches?.('[data-pp-note]') || !(ev.ctrlKey || ev.metaKey) || ev.key.toLowerCase() !== 's') return;
    ev.preventDefault(); const id = ev.target.closest('.pp-row')?.dataset.id; if (id) ppNoteSave(id);
  });
  root.addEventListener('keydown', ppSelKey);
  root.addEventListener('pointerdown', (ev) => { const el = ev.target.closest?.(PP_SEL); if (el) delete el.dataset.kb; });
  root.addEventListener('focusout', (ev) => { const el = ev.target; if (el.matches?.(PP_SEL) && el.dataset.pend) ppSelApply(el); });
  root.addEventListener('change', (ev) => {
    const el = ev.target;
    if (el.id === 'pp-sort') { ppS.sort = el.value; ppDraw(); return; }
    if (el.matches(PP_SEL)) { if (el.dataset.kb) el.dataset.pend = '1'; else ppSelApply(el); return; }
    if (!el.matches('[data-pp-f]') || ppDrawing) return;
    if (el.type === 'date') ppDateLater(el); else ppCommit(el);
  });
  root.addEventListener('focusin', (ev) => { if (ev.target.matches?.('[data-pp-f]')) ppS.field = ev.target; });
  const later = () => setTimeout(() => { if (ppS.redraw && !ppS.ime) ppDraw(); }, 0);
  root.addEventListener('compositionstart', () => { ppS.ime = true; });
  root.addEventListener('compositionend', () => { ppS.ime = false; later(); });
  root.addEventListener('focusout', (ev) => { if (ev.target.matches?.('[data-pp-note]')) later(); }); // 고치던 노트 칸을 벗어나면 미룬 다시 그리기
  // 칸을 벗어날 때: change가 안 난 경우(다시 그리며 되살린 입력)도 저장 안 된 값이면 저장
  root.addEventListener('focusout', (ev) => {
    const el = ev.target; if (!el.matches?.('[data-pp-f]')) return;
    ppS.ime = false;
    if (ppDrawing) return; // 다시 그리며 지워지는 칸: 쓰던 값은 ppKeep이 되살리거나 저장한다
    if (el.type === 'date' && ppDateEl) ppDateNow();
    if (el.tagName !== 'SELECT' && el.value !== el.defaultValue) ppCommit(el);
    if (ppS.field === el) ppS.field = null;
    later();
  });
}

async function renderPipeline(host) {
  ppS.host = host; ppS.solo = null;
  host.innerHTML = `<div class="ipo-page pp-page" id="pp-root">
    <div class="ipo-top"><div class="ipo-sumrow" id="pp-sum"></div>
      ${infoBtn('deals/pipeline')}
      <button class="btn ghost" type="button" id="pp-ref" aria-label="새로고침">${ico('refresh', 'sm')}<span class="pp-txt">새로고침</span></button>
      <button class="btn primary" type="button" id="pp-new">${ico('plus', 'sm')}새 딜</button></div>
    <section class="card ipo-card pp-card">
      <div class="ipo-filter pp-filter">
        <div class="ipo-search"><span class="ipo-sic">${ico('search', 'sm')}</span><input class="input" id="pp-q" type="search" placeholder="회사·소개자·메모 검색" value="${esc(ppS.q)}" autocomplete="off" aria-label="검색"></div>
        <button type="button" class="btn pp-callbtn${ppS.view === 'call' ? ' on' : ''}" id="pp-calls" aria-pressed="${ppS.view === 'call'}">전화할 곳<span class="n" id="pp-calls-n"></span></button>
        <div class="seg pp-seg" role="group" aria-label="단계">${[['live', '진행 중'], ...PP_STAGES.map((s) => [s, s])].map(([k, l]) => `<button type="button" data-pp-stage="${k}" class="${ppS.stage === k ? 'on' : ''}" aria-pressed="${ppS.stage === k}">${l}</button>`).join('')}</div>
        <select class="select" id="pp-sort" aria-label="정렬">${PP_SORTS.map(([k, l]) => `<option value="${k}"${ppS.sort === k ? ' selected' : ''}>${l}</option>`).join('')}</select>
        <div class="pp-cls" id="pp-cls" role="group" aria-label="분류"></div>
      </div>
      <div class="pp-body" id="pp-body"><div class="empty">불러오는 중…</div></div>
    </section></div>`;
  ppBind(host.querySelector('#pp-root'));
  ppCpLoad();
  try { await pipeLoad(); }
  catch (e) {
    const b = host.querySelector('#pp-body');
    if (b) b.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
    return;
  }
  if (ppS.host === host && host.isConnected) ppDraw();
}

/* 홈 카드: 다음 연락일이 지났거나 7일 안인 진행 중 딜(최대 5개). 없거나 못 읽으면 '' */
async function pipeHomeBlock() {
  try { await pipeLoad(); } catch { return ''; }
  const lim = ymd(addDays(new Date(), 7));
  const list = ppS.items.filter((x) => ppOk(x) && ppLive(x) && ppNext(x) && ppNext(x) <= lim)
    .sort((a, b) => ppNext(a).localeCompare(ppNext(b)) || String(a.name).localeCompare(String(b.name)));
  if (!list.length) return '';
  const li = (x) => {
    const n = diffDays(ppNext(x), today()), when = n < 0 ? `${-n}일 지남` : n === 0 ? '오늘' : n === 1 ? '내일' : ppMd(ppNext(x));
    const meta = x.action || ''; // 한 줄에 하나만: 다음 할 일(담당은 파이프라인 목록에)
    return `<li class="click" data-pp-go="${esc(x.id)}"><span class="time${n < 0 ? ' pp-over' : n === 0 ? ' pp-today' : ''}">${esc(when)}</span>
      <div class="t"><div class="ttl">${esc(x.name)}</div>${meta ? `<div class="meta">${esc(meta)}</div>` : ''}</div>${ppChip(ppStage(x))}</li>`;
  };
  return `<section class="card pp-home">
    <div class="card-head"><h2>파이프라인 연락 <span class="n">${list.length}</span></h2><a class="btn sm act" href="${PP_HASH}">전체 보기</a></div>
    <div class="card-body"><ul class="list">${list.slice(0, 5).map(li).join('')}</ul></div></section>`;
}

// 홈 카드에서 딜을 누르면 그 딜 단독 화면으로
document.addEventListener('click', (ev) => {
  const li = ev.target.closest('[data-pp-go]'); if (!li) return;
  location.hash = ppSoloHref(li.dataset.ppGo);
});

// 업무일지·회의록의 딜 노트 머리에서 딜 이름을 누르면 그 딜 단독 화면의 딜 노트 묶음으로
document.addEventListener('click', (ev) => {
  const id = ev.target.closest('a[data-pp-dn]')?.dataset.ppDn, x = id && ppFind(id); if (!x) return;
  ev.preventDefault(); ppT.sec = 'dn'; location.hash = ppSoloHref(id);
});

// 다른 탭의 '파이프라인에 있음'(data-pp-ref = ref)을 누르면 같은 ref 딜 단독 화면으로. 딜을 못 찾으면 링크 주소(목록) 그대로
document.addEventListener('click', (ev) => {
  const ref = ev.target.closest('a[data-pp-ref]')?.dataset.ppRef; if (!ref) return;
  const x = ppS.items.find((m) => ppOk(m) && m.ref === ref); if (!x) return;
  ev.preventDefault(); location.hash = ppSoloHref(x.id);
});

/* ---------- 딜 단독 화면 #pipeline/<id> (12/04, 목록 줄을 누르면 브라우저 새 탭) ----------
   팩트시트 단독 화면(facts.js renderFactsSolo)과 같은 틀: 사이드바·위 띠 없이(app.js body.fs-solo-on), 탭 없이 묶음을 다 펼치고 PC는 왼쪽 목차, 폰은 위 가로 칩.
   예전 펼친 행의 진행, 컨택 플랜, 팩트시트, 검토 노트, 딜 노트, 자료 탭을 묶음으로. 고치는 칸과 저장은 목록과 같은 함수(ppBind, ppCommit, ppSet)를 쓰려고
   전체를 .pp-row[data-id] 하나로 감싸고, 머리 줄은 .pp-line(ppPaint가 ppSoloLine으로 바꿔 그림), 컨택 칩은 그 바로 아래 .pp-c-cl(ppCpPaint) */
const PP_SECS = [['run', '진행'], ['fs', '팩트시트'], ['note', '검토 노트'], ['cp', '컨택 플랜'], ['dn', '딜 노트'], ['files', '자료']]; // 팩트시트는 검토 노트 앞(11/16 사용자), 컨택 플랜은 그 뒤(2027-01-01)
const ppSoloFs = (x) => { const k = ppFsKey(x); return typeof fqState === 'function' && typeof fqS === 'object' && fqS.at && fqState(k).fs ? `#facts/${encodeURIComponent(k)}` : ''; };
function ppSoloLine(x) {
  const tab = ppTabOf(x.ref), fs = ppSoloFs(x);
  const sub = [ppCls(x), x.kind, [x.src, x.introducer].filter(Boolean).join(' ')].filter(Boolean);
  return `<div class="pp-line pp-sline">
    <div class="pp-s-t"><h1>${esc(x.name)}</h1>${sub.length ? `<p class="fs-sh-sub">${esc(sub.join(', '))}</p>` : ''}<p class="fs-sh-meta"><span class="pp-by">${ppBy(x)}</span></p></div>
    <div class="pp-s-acts"><a class="ipo-a pp-tolist" href="${PP_HASH}">파이프라인 목록</a>${tab ? `<a class="ipo-a" href="${tab[0]}" data-pp-tab="${esc(x.ref)}">${tab[1]}에서 보기${ico('right', 'sm')}</a>` : ''}${fs ? `<a class="btn" href="${fs}" target="_blank" rel="noopener">팩트시트 보기</a>` : ''}</div>
    <div class="pp-c-st">${ppStSel(x)}</div>
    ${ppNextCell(x)}
    <div class="pp-c-own">${x.owner ? esc(x.owner) : ppDash}</div>
    ${ppClCell(x)}
    ${ppMemoCell(x)}
  </div>`;
}
const ppSoloN = (x, k) => {
  if (k === 'dn') return ppDnList(x).length;
  if (k === 'files') { const f = ppT.files.get(x.id); return f?.items ? f.items.filter((i) => !i.folder).length : 0; }
  return 0;
};
function ppSoloCounts(x) {
  ppS.host?.querySelectorAll('[data-pp-scount]').forEach((el) => { const n = ppSoloN(x, el.dataset.ppScount); el.textContent = n ? String(n) : ''; });
}
function ppSoloHtml(x) {
  const n = (k) => (k === 'dn' || k === 'files' ? `<span class="n" data-pp-scount="${k}">${ppSoloN(x, k) || ''}</span>` : '');
  const SECS = typeof pcoSecs === 'function' ? pcoSecs(PP_SECS, 'fs', x.name) : PP_SECS; // 모회사 의견(pco.js)은 의견이 있을 때만
  const secs = SECS.map(([k, t]) => `<section class="fs-sec pp-ssec" id="fs-sec-${k}" data-sec="${k}"><h2>${t}${n(k)}</h2>
    <div class="pp-sbox"${['note', 'dn', 'files'].includes(k) ? ` data-pp-sbody="${k}"` : ''}${k === 'note' ? ` data-pp-dbody="${esc(x.id)}"` : ''}>${k === 'pco' ? pcoHtml(pcoFor(x.name)) : ppDtInner(x, k)}</div></section>`).join('');
  return `<div class="pp-row pp-srow" data-id="${esc(x.id)}">${ppSoloLine(x)}
    <div class="fs-solo-grid"><div class="pp-bar"><a class="pp-back" href="${PP_HASH}" aria-label="파이프라인 목록">${ico('left')}</a><nav class="fs-toc" aria-label="목차">${SECS.map(([k, t], i) => `<button type="button" data-fs-toc="${k}" class="${i ? '' : 'on'}" aria-current="${!i}">${t}</button>`).join('')}</nav></div>
      <div class="fs-secs">${secs}<div class="pp-dfoot"><button type="button" class="btn ghost sm pp-del" data-pp-del>${ico('trash', 'sm')}삭제</button></div></div></div></div>`;
}
// 목차에서 고른 묶음으로 이동. 지금 보는 묶음 표시는 facts.js fsSoloToc
function ppSoloGo(k, smooth) {
  ppS.host?.querySelector(`#fs-sec-${CSS.escape(k)}`)?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
}
function ppSoloDraw() {
  const h = ppS.host, root = h && h.querySelector('#pp-root'); if (!root || !root.isConnected || !ppS.at) return;
  if (ppS.ime && root.contains(document.activeElement)) { ppS.redraw = true; return; }
  if (document.activeElement?.matches?.('[data-pp-note]') && root.contains(document.activeElement)) { ppS.redraw = true; return; } // 검토 노트를 쓰는 중
  ppS.redraw = false;
  const x = ppFind(ppS.solo);
  if (!x) { root.innerHTML = '<div class="card"><div class="empty">이 딜을 찾지 못했습니다.</div></div>'; document.title = '파이프라인 - UNIVERSE WORKS'; return; }
  ppKeep(root, () => { root.innerHTML = ppSoloHtml(x); });
  document.title = `${x.name} - UNIVERSE WORKS`;
  ppFsAuto();
  ppRvLoad();
  if (typeof pcoLoad === 'function') pcoLoad(ppSoloDraw);
  if (ppDir(x)) { if (!ppT.files.has(x.id)) ppFilesLoad(x.id); else ppDtEnsure(x.id); }
  if (typeof fsSoloToc === 'function') fsSoloToc(root);
  if (ppT.sec) { const k = ppT.sec; ppT.sec = ''; setTimeout(() => ppSoloGo(k), 0); }
}
async function renderPipelineSolo(host, key) {
  let id = key; try { id = decodeURIComponent(key); } catch { /* 그대로 */ }
  ppS.host = host; ppS.solo = id;
  host.innerHTML = `<div class="ipo-page pp-page pp-solo" id="pp-root"><div class="card"><div class="empty">불러오는 중…</div></div></div>`;
  const root = host.querySelector('#pp-root');
  ppBind(root);
  const sc = document.querySelector('.scroll'), onScroll = () => { if (!root.isConnected) { sc?.removeEventListener('scroll', onScroll); return; } if (typeof fsSoloToc === 'function') fsSoloToc(root); };
  sc?.addEventListener('scroll', onScroll, { passive: true });
  ppCpLoad();
  if (typeof fqLoad === 'function') fqLoad().then(() => { if (root.isConnected && ppS.solo === id && ppS.at) ppDraw(); }).catch(() => {}); // 팩트시트 묶음 키와 '팩트시트 보기' 링크
  try { await pipeLoad(); } catch (e) { if (root.isConnected) root.innerHTML = `<div class="card"><div class="empty">${esc(e.message)}</div></div>`; return; }
  if (ppS.host === host && host.isConnected) ppDraw();
}
