/* SPACE WORKS — 회사 계정 로그인(MSAL)과 Microsoft Graph 호출, 회사 OneDrive 데이터 저장소
   회사(spaceinve.com) 계정이면 누구나 로그인하고, 할 일·기록·메일·일정은 각자 계정 안의 것만 본다.
   단, 팀 회의록·팀 할 일(맡기기)은 팀 파일함, 팀 캘린더는 owner 보조 캘린더에 세 사람이 같이 쓴다(2026-11-12).
   딜소싱 수집 자료(events.json·ipo.json)만 만든 사람(owner) OneDrive에서 읽기 전용 공유로 읽는다. 서버는 거치지 않는다. */

/* 숫자 글자 만들기 빠르게(2026-11-26 렉 점검): n.toLocaleString('ko-KR', {…})은 부를 때마다 Intl 형식기를 새로 만들어 한 번에 13µs쯤 든다.
   표 하나에 수천 번 불러 화면을 열 때마다 40ms 넘게 걸렸으므로, 같은 옵션의 형식기를 한 번만 만들어 다시 씀(결과 글자는 같음) */
(() => {
  const orig = Number.prototype.toLocaleString, cache = new Map();
  Number.prototype.toLocaleString = function (loc, opt) {
    if (loc !== 'ko-KR' || (opt != null && typeof opt !== 'object')) return orig.call(this, loc, opt);
    const k = opt ? JSON.stringify(opt) : '';
    let f = cache.get(k);
    if (!f) { try { f = new Intl.NumberFormat('ko-KR', opt || undefined); } catch { return orig.call(this, loc, opt); } cache.set(k, f); }
    return f.format(this);
  };
})();
const CFG = {
  clientId: '2c67e04d-64be-427a-a651-4fbc5f7bdb22',
  authority: 'https://login.microsoftonline.com/7ab0e21f-beca-4d6d-8954-f7decc63ceb3',
  tenantId: '7ab0e21f-beca-4d6d-8954-f7decc63ceb3',
  // .Shared = 공유받은 팀 캘린더 읽기, Files.ReadWrite.All = 공유받은 딜소싱 자료 읽기·같이 쓰는 표시 저장
  // Mail.*.Shared = contact@ 공유 사서함 읽기·보내기(2026-11-12, 회사 전체 동의에 이미 있음)
  scopes: ['User.Read', 'Calendars.ReadWrite', 'Calendars.ReadWrite.Shared', 'Mail.ReadWrite', 'Mail.Send', 'Mail.ReadWrite.Shared', 'Mail.Send.Shared', 'Files.ReadWrite', 'Files.ReadWrite.All', 'People.Read'],
  owner: 'jw.tak@universeinvest.co.kr', // 수집 자료·팀 캘린더 주인
  shared: { // owner OneDrive의 딜소싱 파일. 수집 목록은 읽기 공유, ☆·연락 상태·메모는 세 사람이 같이 쓰도록 편집 공유
    drive: 'b!AOIm8WyRCEaHEz8d3nPj0QdQF2d_uLpKsXlm4s6pxDjlwjQDNFTyT7sRaG1Hqr9v',
    files: {
      'data/events.json': '012DPUXZQFZYHRAN7BNVG2IILT52OAVGS5', 'data/ipo.json': '012DPUXZU5TGCSCOXN4ZBZVZDWZC2NNGOE',
      'data/event_marks.json': '012DPUXZVI2AS22PVZMJGZP7MQLZDQU6F7', 'data/ipo_marks.json': '012DPUXZTFV2MMH3PHJRDYVR6J6BGIVZCX',
      'data/ipo_contact.xlsx': '012DPUXZUK5SFDL7IV5JAKFMWLNTENY6FT', 'data/news.json': '012DPUXZSPICTCTSCMJVD3JB5NCM76N4F5',
      'data/news_marks.json': '012DPUXZTBIISWY6YANNCKXELXPL2NBMBW',
      'data/market.json': '012DPUXZROBDNFJYXI3VG3QIZRL4S2I5DH', 'data/ipo_stats.json': '012DPUXZVUHEKAVTHCMRCLJGM44IF7HEEV',
      'data/ipo_val.json': '012DPUXZQTH3IDYV2WAFHZMVB53P4LZQTS', 'data/mezz.json': '012DPUXZSBLSSVAAWIBRH2XZBK7AWBOMA3',
      'data/yesim.json': '012DPUXZWWL22CBPSYSBA3XS2FB3BVIU2H', 'data/sell.json': '012DPUXZQAQ6AGF5IJ7FFZRG5HNXHNK7RQ', 'data/bids.json': '012DPUXZVKMFAPJTGSHZC23BOOZBRVFXU5',
      'data/radar_marks.json': '012DPUXZWTHA6HQIME4ZGIHECXSV3PWRC3', 'data/pipeline.json': '012DPUXZTPUBOUN7QMQBFL2L2UQUI4IRBO',
      'data/delist.json': '012DPUXZR4AS3D6N7LWBCYIUY5JS6LQZCW',
      'data/pe.json': '012DPUXZTXPXUP42OXLVD32JRDCOQNMVM5', 'data/kmx.json': '012DPUXZWV6BIDA7PUMRHJI2J7C24L5SDX',
      'data/rounds.json': '012DPUXZVGMMDGXGYAGVDIZARWP562ZDQJ', 'data/prenew.json': '012DPUXZWWGUYGUSLZLZCI6OEWI3CVLKJB', // 투자 라운드 전체·이번 주 새로 걸린 후보(11/18)
      'data/fs.json': '012DPUXZTNLXQS6J6EJJD2I3XLZCAZ7UXY', 'data/fs_req.json': '012DPUXZWVBO5ZR2BFXBEIM3UO467SUFP3',
      'data/sector_pe.json': '012DPUXZSJSMCLO52GF5C32Q5X43PEM3WI', 'data/sector_map.json': '012DPUXZRZ4KSMVLV4PFHYW6ICCMVXGA65',
      'data/ma.json': '012DPUXZVVWOQ4QWXD7RDZ6RBUMUVLDIII', 'data/ma.xlsx': '012DPUXZW3QDQDHYF4KVGKALEWDJGHNRO6',
      'data/exit_cases.json': '012DPUXZRQAD6CDVRXPREYBKMZ2GSDAGGZ', // 시장동향 › 회수 사례와 홈 카드(2026-12-16)
      'data/exit_insights.json': '012DPUXZWI6X2S62DDJZAJYMYTE2PAKH57', // 회수 사례 › 시사점(2026-12-16)
      'data/exit_cands.json': '012DPUXZWEPAMYYXKJFNCIPIH4N3OWOLLI', // 회수 사례 › 후보(2026-12-16)
      'data/exit_sector_timing.json': '012DPUXZV2YEDOFUUVR5EZQINYAJKRVRUX', // 회수 사례 › 인사이트(2026-12-18, 시장동향 담당이 같은 경로 덮어쓰기)
      'data/valuation.json': '012DPUXZTZUD3SWKGSUZG3GPIDXX2CH6JA', 'data/valuation_market.json': '012DPUXZVY6OSBOPWUEFDYQOCQWAEYZM6Y',
      'data/valuation_per_hist.json': '012DPUXZX74MCL552JGJH2TFDBTY25OOAZ', 'data/valuation_dcf.json': '012DPUXZTPVPA2IAKCA5FLG7EAHMSZUXBD',
      'data/valuation_v3.json': '012DPUXZRW4QPHTTTK4JFYSMZPAVU5SQRC', 'data/valuation_fin.json': '012DPUXZTLSKH76PO5MNDLLJBNZ5P6OKBK', 'data/valuation_ind_hist.json': '012DPUXZTSD3M67ZOBWBE3VQEVUEEE6WCG',
      'data/valuation_sector_fin.json': '012DPUXZTOO5MQ7XRKHVBLEFVFRH2X752I', // 가치평가 › 업종 실적(2026-11-26)
      'data/peer_sets.json': '012DPUXZQZ5V5XX2S7QBAJDS5F6BKTL3CF', 'data/peer_ipo.json': '012DPUXZWFAVWJLRQVE5GJDEIG7CCJQYVF', // 상대가치평가 › 주가 추이: 타깃별 Peer 목록(세 분 편집 공유), 상장 후 90일 종가(2026-12-03)
      'data/consumer.json': '012DPUXZTOA7RBJFZL35FII6EUQITISIKX', // 딜소싱 › 타깃 › 소비재(2026-11-16)
      'data/deeptech.json': '012DPUXZWNZKHMU42RDNC2CULHR547V3PI', // 딜소싱 › 타깃 › 딥테크(2026-11-16)
      'data/vc_trend.json': '012DPUXZVERNQZAJLLA5G3RWOAT7QVAI3O', // 시장동향 › 벤처투자(DIVA, 2026-11-17)
      'data/lp_deals.json': '012DPUXZURVLIX4ZNRB5GYW3EOSXQ5IU3I', // 시장동향 › LP 동향(2026-12-17, 시장동향 담당이 같은 경로 덮어쓰기)
      'data/lp_trend.json': '012DPUXZRNUEMMW473P5DYIFWDXFM2JXWR', // 시장동향 › LP 동향 추이와 기관별(2027-01-02, 시장동향 담당이 같은 경로 덮어쓰기)
      'data/policy_news.json': '012DPUXZQM2JLOEZ7SKJCJTKA7LDA76BW6', // 시장동향 › 정부 발표(2026-12-18, 시장동향 담당이 같은 경로 덮어쓰기)
      'data/macro.json': '012DPUXZSI37LHYYVFGNDLHRCY73BCFGVA', // 시장동향 › 매크로(2026-12-28, 시장동향 담당이 같은 경로 덮어쓰기)
      'data/policy_fund.json': '012DPUXZSFBWNCMHTJSNG2ET3BTMYHNRZP', 'data/fund_maturity.json': '012DPUXZQAF5SAVTDGO5HKP4NAD4Y2HVVD', 'data/kosdaq_factcheck.json': '012DPUXZWZ6JLGHPBZUBF2P6DOUXFHIFKC', // 시장동향 › 정책자금(2026-11-27)
      'data/si_targets.json': '012DPUXZXFEUXZ22JC3NG3DFKAUMJMJZPE', // 딜소싱 › 타깃 › SI 타깃(2026-11-18)
      'data/fund_calls.json': '012DPUXZSOSPROT2AYJ5HYWND6GKAEXVQQ', // 펀드·출자 › 출자사업(2026-11-25, 12/06 딜소싱에서 옮김)
      'data/fund_hist_marks.json': '012DPUXZQ6PFITLGLWNJE3CGKPJZZLTWT7', // 출자사업 선정 이력 확인·고친 값(세 분 편집 공유, 2026-11-25)
      'data/space_cands.json': '012DPUXZW5ALVCHXAVWNDJMVZVODLS4YKG', // 스페이스테크 › 기업 › 우주·방산 후보, 다른 탭 우주·방산 표시(2026-11-25)
      'data/space_funds.json': '012DPUXZW5AKT7CHMPYZFKG6CM2AGCWFHP', // 스페이스테크 › 우주 펀드(2026-12-05)
      'data/space_report.json': '012DPUXZWYXYX2MVGEBVEZCA5GRF3USAOM', // 스페이스테크 › 동향 › 리포트 초안(2026-12-06, 도구\works_push.py)
      'data/cogp_cases.json': '012DPUXZRMY6W4J72COBFIKRVSQHNDC5XL', // 출자사업 › Co-GP 첫 블라인드 사례(2026-12-17, 시장동향 담당)
      'data/cvc.json': '012DPUXZUEMVF2XJ5RRJFL6M72ZS4RS3IU', // 딜소싱 › 타깃 › CVC(2026-12-17, 딜소싱 담당이 같은 경로 덮어쓰기)
      'data/parent_views.json': '012DPUXZQILGDNCLQ65ZD2PPTANLOPZ2NF', // 파이프라인, 팩트시트 › 모회사 의견(2026-12-18, parent-chat 수집기가 같은 경로 덮어쓰기)
      'data/sell_pe.json': '012DPUXZVYOE7HTET53RCZRKZXWR2URQEP', // 딜소싱 › 세컨더리 › 펀드 만기 › PE 앵글(2026-11-25, 12/22 매물에서 옮김)
      'data/co_invest.json': '012DPUXZUHICPPQBLA5FG25CBCHVIH2LGS', // 펀드 만기 › 공동 투자, 투자 라운드 '주요 투자사 n'(2026-11-25)
      'data/sell_early.json': '012DPUXZTW7PG7QAM6ENCLWUFY5N7X3YMV', // 펀드 만기 › 조기 신호, 운용사별(2026-12-24, 딜레이더 sell_early.py가 같은 경로 덮어쓰기)
      'data/contacts_team.json': '012DPUXZQKQPEDHFZBVBCKUYAIIKMTHHK2', 'data/contacts_org.json': '012DPUXZS755BTXF4LKBA3SP7OIWVCV24O', // 연락처: 두 분께 보이는 사람, 기관 대표번호(2027-01-01). 명함 전부가 든 contacts.json은 공유하지 않아 여기 넣지 않음
      'data/logo.json': '012DPUXZRZL7SX2SSJ3RG3CZKBWKBSUPRF', // 개발 › 로고(2026-12-28, 09. 어드민\로고\make_works.py가 같은 경로 덮어쓰기)
      'data/secondary.json': '012DPUXZVVA5PYVJ45KBBKRR5NX5J37TPQ', // 딜소싱 › 세컨더리 › 세컨더리 펀드(2026-12-22, 딜레이더 secondary.py가 같은 경로 덮어쓰기)
      'data/fund_rules.json': '012DPUXZSS2N2UX4ZS7NELC5GCTCTJQ63K', 'data/aftercare.json': '012DPUXZSSRUQVHMUT2ZC3FUOS5EIUCCKF', 'data/aftercare_book.json': '012DPUXZVM22SGTDOVQBHIZODJK3GEWAZT', // 펀드·출자 › 펀드 규정, 사후관리(2026-12-30, market\rules_push.py가 같은 경로 덮어쓰기)
      'data/fund_space.json': '012DPUXZX36QFJDZWEUBALSZ7PPCC763HG', // 펀드·출자 › 우주·방산 분석(2027-01-01)
      'data/funds_all.json': '012DPUXZTEX4YEHRLIX5HYTV44LGWOW4J3', // 펀드·출자 › 펀드 찾기(2026-12-29, 딜레이더 funds_all.py가 같은 경로 덮어쓰기)
      'data/algo_track.json': '012DPUXZQTFV6BRZDI3REI26ZR75Z4DJDE', // 시장동향 › 시장 지표 › 누적수익률 비교(2026-12-29, market\algo_track.py가 같은 경로 덮어쓰기)
    },
    folders: { 'data/cash/': '012DPUXZRJRGMBOJNZ2VHLDUVHP6OEM7VQ' /* 자금 메뉴 계좌·거래·계획, 대표님 두 분 읽기 공유(2026-12-10) */, 'data/valuation/': '012DPUXZTFWV4ARG2NLRAIGXW24GJWPVDA', 'data/peer_px/': '012DPUXZX375TLREZQSZHIZYIGHAVNBNHG' /* 주가 추이: 전 상장사 최근 1년 종가 조각 32개 */, 'data/ipoval/': '012DPUXZXD2ZOLT3OKVND3GJFBPVUFFB5A' /* 평가 결과 › 상장 밸류: index.json과 사례별 파일(2026-12-07) */, 'data/industry/': '012DPUXZTRNDMIUZGVNZFKRCNBQDUFTR7T' /* 산업 리서치: index.json과 산업별 <key>.json(2026-12-22, 00. 대시보드\industry\ind_weekly.py) */ },// 가치평가 엑셀(사례마다 파일이 늘어 폴더째 읽기 공유, 2026-11-16)
    writable: ['data/event_marks.json', 'data/ipo_marks.json', 'data/news_marks.json', 'data/radar_marks.json', 'data/pipeline.json', 'data/fs_req.json', 'data/fund_hist_marks.json', 'data/peer_sets.json', 'data/aftercare_book.json'], // 수집기는 같은 파일을 덮어쓰므로 id가 바뀌지 않는다
  },
  teamDrive: 'b!j-FPAIUPjU6AnBcIJNprMgAfPOR1jCVOvR6mVssjMWkyr34wYSj7Rp-_wJU9Subr', // 팀 '스페이스인베스트먼트' 파일함(공용 폴더) — 팀원이면 누구나 읽고 쓴다
  teamCalendarId: 'AAMkAGY5ZWRkMzlmLTNmYjUtNDE3NC04YTUxLTliZjgyYjU0Yjc1NQBGAAAAAAB2D1ON4THdQYUFMZAr45FEBwA217gkwboaRqzQAV2p_lEqAAAAAAEGAAA217gkwboaRqzQAV2p_lEqAAAAE7aBAAA=',
  root: 'SPACE WORKS',        // 회사 OneDrive 안 앱 폴더
  teamCalendar: '유니버스인베스트먼트', // 2026-11-10 이름 변경(옛 이름 '스페이스인베스트먼트'도 인정)
};
const APP_URL = location.origin + location.pathname.replace(/[^/]*$/, ''); // 앱 폴더 주소 = 로그인 리디렉션 주소

// 서비스워커가 홈페이지 미리보기 파일을 읽을 때 토큰을 달라고 하면 넘겨준다(sw.js hpToken)
navigator.serviceWorker?.addEventListener('message', async (e) => {
  if (e.data?.type !== 'need-token' || !e.ports[0]) return;
  try { const r = await MS.acquireTokenSilent({ scopes: CFG.scopes, account: G.account, forceRefresh: !!e.data.force }); e.ports[0].postMessage({ token: r.accessToken, exp: r.expiresOn.getTime() }); } catch { e.ports[0].postMessage(null); }
});
const MS = new msal.PublicClientApplication({
  auth: { clientId: CFG.clientId, authority: CFG.authority, redirectUri: APP_URL, postLogoutRedirectUri: APP_URL, navigateToLoginRequestUrl: false },
  cache: { cacheLocation: 'localStorage' },
});

const G = {
  account: null,
  wrongAccount: null,
  lastAuth: null,

  async init() {
    await MS.initialize();
    const res = await MS.handleRedirectPromise();
    if (res?.account && res.account.tenantId !== CFG.tenantId) { G.wrongAccount = res.account.username; return false; } // 회사 밖 계정으로 방금 로그인
    // 방금 로그인 화면을 거쳐 왔으면 그 시각과 2단계 인증 여부(전자서명 승인 전 다시 로그인, seal.js slReauthOk)
    if (res?.accessToken) { let amr = []; try { amr = JSON.parse(atob(res.accessToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).amr || []; } catch { /* 못 읽으면 모름 */ } G.lastAuth = { at: Date.now(), mfa: amr.includes('mfa') }; }
    const act = MS.getActiveAccount();
    const acc = res?.account || (act?.tenantId === CFG.tenantId ? act : null) || MS.getAllAccounts().find((a) => a.tenantId === CFG.tenantId) || null;
    if (acc) MS.setActiveAccount(acc); // 한 브라우저에 여러 계정이 있어도 마지막에 고른 계정으로 연다
    G.account = acc;
    return !!acc;
  },
  get isOwner() { return [CFG.owner, 'jw.tak@spaceinve.com'].includes((G.account?.username || '').toLowerCase()); },
  login() {
    const go = () => MS.loginRedirect({ scopes: CFG.scopes, prompt: 'select_account' });
    // 앞선 로그인이 끝나지 않고 멈추면 그 탭에 '진행 중' 표시가 남아 버튼이 막힌다(11/5 실제 발생). 사용자가 직접 누른 것이니 표시를 지우고 한 번 더 연다
    return go().catch((e) => {
      if (e.errorCode !== 'interaction_in_progress') throw e;
      for (const st of [sessionStorage, localStorage]) Object.keys(st).filter((k) => k.endsWith('interaction.status')).forEach((k) => st.removeItem(k));
      return go();
    });
  },
  async logout() { await STORE.dcClear(); return MS.logoutRedirect({ account: G.account || undefined }); }, // 기기에 둔 자료 사본도 지운다

  async token(force) {
    try {
      return (await MS.acquireTokenSilent({ scopes: CFG.scopes, account: G.account, forceRefresh: !!force })).accessToken;
    } catch (e) {
      if (e instanceof msal.InteractionRequiredAuthError || /interaction_required|login_required|consent_required|no_tokens_found|monitor_window_timeout|timed_out|token_renewal/i.test(e.errorCode || '')) {
        G.relogin();
        const err = new Error('로그인이 만료되었습니다. 위쪽 "다시 로그인"을 눌러 주세요.'); err.status = 401; throw err;
      }
      throw e;
    }
  },
  // 다시 로그인 배너(한 번만). 누르면 쓰던 기록을 저장하고 로그인 화면으로
  relogin() {
    if (document.querySelector('.relogin')) return;
    const b = document.createElement('div');
    b.className = 'relogin'; b.setAttribute('role', 'alert');
    b.innerHTML = '<span>로그인이 만료되었습니다</span><button type="button" class="btn sm primary">다시 로그인</button>';
    b.querySelector('button').onclick = async () => {
      try { if (typeof flushNote === 'function') await flushNote(); } catch { /* 저장 못 해도 로그인은 진행 */ }
      // 로그인하고 오면 주소의 #가 비니, 보던 화면(받은 폴더 링크 등)을 기억해 두고 app.js start()가 되돌린다(2026-12-02)
      if (location.hash.length > 1 && !authHash(location.hash)) try { sessionStorage.setItem('worksNext', location.hash); } catch { /* 못 기억하면 대시보드로 */ }
      // 사명 변경 전에 로그인한 계정은 저장된 주소가 @spaceinve.com이고, 그 주소로는 이제 로그인이 안 된다(11/13 확인). 새 주소를 채워 연다
      const u = G.account?.username || '';
      if (/@spaceinve\.com$/i.test(u)) MS.acquireTokenRedirect({ scopes: CFG.scopes, loginHint: u.replace(/@spaceinve\.com$/i, '@universeinvest.co.kr') });
      else MS.acquireTokenRedirect({ scopes: CFG.scopes, account: G.account });
    };
    document.body.appendChild(b);
  },

  /* 동시 요청 줄 세우기: Graph는 앱 하나가 한 메일함에 동시에 4개까지만 받는다(MailboxConcurrency).
     같은 앱으로 PC·폰이 함께 붙으므로 기기마다 3개로 묶는다. */
  busy: 0, waiting: [],
  async slot(fn) {
    if (G.busy >= 3) await new Promise((res) => G.waiting.push(res)); else G.busy++;
    try { return await fn(); } finally { const next = G.waiting.shift(); if (next) next(); else G.busy--; }
  },

  // 파일(OneDrive·팀 파일함)은 메일함 동시 한도와 상관없어 줄을 세우지 않는다(2026-11-26: 첫 화면 자료 9개가 3개씩 기다렸다)
  isDrive: (url) => /^https:\/\/graph\.microsoft\.com\/v1\.0\/(me\/drives?\/|drives\/|sites\/|users\/[^/]+\/drives?\/)/.test(url),

  /* type: 'json'(기본) | 'text' | 'blob' | 'none' */
  async raw(method, path, { body, headers = {}, type = 'json' } = {}) {
    const url = path.startsWith('https://') ? path : `https://graph.microsoft.com/v1.0${path}`;
    if (!url.startsWith('https://graph.microsoft.com/')) throw new Error('허용되지 않은 주소입니다'); // 토큰은 Graph에만 보낸다(nextLink 포함)
    const h = { Authorization: `Bearer ${await G.token()}`, ...headers };
    let b = body;
    if (body !== undefined && typeof body !== 'string' && !(body instanceof Blob)) {
      b = JSON.stringify(body);
      h['Content-Type'] = h['Content-Type'] || 'application/json';
    }
    // 429(요청 과다)는 서버가 알려 준 시간만큼 기다렸다 다시(최대 4번). 502·503·504는 GET만 다시 —
    // 메일 보내기·일정 만들기 같은 요청은 서버가 이미 처리했을 수 있어 두 번 보내지 않는다. 401은 토큰을 새로 받아 한 번만 다시.
    const again = method === 'GET' ? [429, 502, 503, 504] : [429];
    const ms = type === 'blob' ? 0 : b !== undefined ? 120000 : 45000; // 응답 없는 요청이 자리를 계속 차지하지 않게
    let r, renewed = false;
    for (let i = 0; ; i++) {
      const go = () => fetch(url, { method, headers: h, body: b, signal: ms && AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined });
      try { r = await (G.isDrive(url) ? go() : G.slot(go)); }
      catch (e) {
        // 응답 없음, 네트워크 끊김('Failed to fetch' 같은 영어 원문을 그대로 띄우지 않는다)
        const t = e.name === 'TimeoutError' || e.name === 'AbortError';
        const err = new Error(t ? '응답이 없습니다. 네트워크를 확인한 뒤 다시 시도해 주세요.' : '네트워크 연결이 끊겼습니다. 연결을 확인한 뒤 다시 해 주세요.');
        err.status = 0; err.code = t ? 'Timeout' : 'Network'; err.raw = String(e.message || e.name || ''); ERRLOG.note(err, method, url);
        throw err;
      }
      if (r.status === 401 && !renewed) { renewed = true; h.Authorization = `Bearer ${await G.token(true)}`; continue; }
      if (!again.includes(r.status) || i >= 4) break;
      const wait = Math.min(Number(r.headers.get('Retry-After')) || 2 ** i, 20) * 1000 + Math.random() * 400;
      await new Promise((res) => setTimeout(res, wait));
    }
    if (!r.ok) {
      // 화면에는 한국어 한 줄(ERRLOG.ko), 영어 원문과 코드는 err.raw·err.code와 오류 기록에
      let code = '', raw = '';
      try { const j = await r.json(); code = j.error?.code || ''; raw = j.error?.message || ''; } catch { /* 본문 없음 */ }
      const err = new Error(ERRLOG.ko(r.status, code, raw, method, url));
      err.status = r.status; err.code = code; err.raw = raw;
      ERRLOG.note(err, method, url, r.headers.get('request-id'), body);
      throw err;
    }
    if (r.status === 204 || type === 'none') return null;
    if (type === 'text') return r.text();
    if (type === 'blob') return r.blob();
    const t = await r.text();
    return t ? JSON.parse(t) : null;
  },
  get: (p, o) => G.raw('GET', p, o),
  post: (p, body, o) => G.raw('POST', p, { ...o, body }),
  patch: (p, body, o) => G.raw('PATCH', p, { ...o, body }),
  put: (p, body, o) => G.raw('PUT', p, { ...o, body }),
  del: (p, o) => G.raw('DELETE', p, o),
  KST: { Prefer: 'outlook.timezone="Korea Standard Time"' },
};

/* ---------- Graph 오류: 화면 문구와 오류 기록 ----------
   2026-11-23 메일 담당이 Graph로 만든 답장 초안 두 개 중 하나를 지운 사이 웍스에서 그 초안을 열어 'The specified object was not found in the store., …'(ErrorItemNotFound)가
   영어 그대로 토스트에 떴다. 화면에는 한국어 한 줄만, 영어 원문·코드·요청 경로는 이 기기 localStorage에 최근 50건(메뉴 '오류 기록'에서 보기·복사).
   요청 경로는 쿼리 값·메일 주소를 빼고 긴 id는 끝 8자만 남긴다. 메일 본문·받는 사람은 남기지 않는다. */
// 로그인하고 돌아온 주소(#code=…&state=… 등)인지. 이 주소에는 로그인 코드가 들어 있어 기록하거나 기억하지 않는다(app.js errShow, start와 아래 worksNext, ERRLOG.list)
const authHash = (h) => /^#?(code|state|session_state|client_info|id_token|access_token|error|error_description|error_uri|correlation_id)=/.test(String(h || ''));
const ERRLOG = {
  KEY: 'works.errlog', MAX: 50,
  recent: [], // 방금 난 Graph 오류(토스트 문구와 짝지어 기록)
  ko(status, code, raw, method, url) {
    const c = String(code || ''), p = String(url || '').split('?')[0];
    const mail = /\/messages(\/|$)|\/mailFolders\//i.test(p), ev = /\/events(\/|$)|\/calendars?\//i.test(p), drive = /\/drives?\/|\/drive\//i.test(p);
    const draft = mail && (method === 'PATCH' || /\/(send|attachments|createUploadSession)$/i.test(p));
    if (status === 429 || /concurrency|throttl/i.test(c + raw)) return '요청이 많아 잠시 지연되고 있습니다. 잠시 후 새로고침해 주세요.';
    if (status === 401) return '로그인이 만료되었습니다. 위쪽 "다시 로그인"을 눌러 주세요.';
    if (/^ErrorSendAsDenied$/i.test(c)) return 'contact@ 이름으로 보낼 권한이 없습니다.';
    if (/^Error(InvalidRecipients|InvalidRecipient|RecipientNotFound)$/i.test(c)) return '받는 사람 주소 가운데 잘못된 것이 있습니다. 주소를 확인해 주세요.';
    if (status === 413 || /^Error(MessageSizeExceeded|AttachmentSizeLimitExceeded)$|TooLarge/i.test(c)) return '메일이나 첨부가 너무 큽니다. 큰 파일은 OneDrive 링크로 넣어 주세요.';
    if (/^(ErrorQuotaExceeded|quotaLimitReached|insufficientStorage)$/i.test(c) || status === 507) return '저장 공간이 부족합니다.';
    if (/^ErrorInvalidIdMalformed$/i.test(c)) return '항목 번호가 맞지 않습니다. 목록을 새로 고친 뒤 다시 열어 주세요.';
    if (status === 404 || /^(ErrorItemNotFound|itemNotFound|ResourceNotFound)$/i.test(c)) {
      if (draft) return '초안이 이미 다른 곳에서 보내졌거나 지워졌습니다. 쓴 내용을 복사해 두고 목록을 새로 고쳐 주세요.';
      if (mail) return '메일이 이미 지워졌거나 다른 폴더로 옮겨졌습니다. 목록을 새로 고친 뒤 다시 열어 주세요.';
      if (ev) return '일정이 이미 지워졌거나 옮겨졌습니다. 새로 고친 뒤 다시 해 주세요.';
      if (drive) return '파일이나 폴더를 찾지 못했습니다. 이미 지워졌거나 옮겨졌을 수 있습니다.';
      return '찾는 항목이 없습니다. 이미 지워졌거나 옮겨졌을 수 있습니다.';
    }
    if (status === 403 || /^(ErrorAccessDenied|accessDenied|Authorization_RequestDenied)$/i.test(c)) return '이 작업을 할 권한이 없습니다.';
    if (/^nameAlreadyExists$/i.test(c)) return '같은 이름의 파일이 이미 있습니다.';
    if (status === 409 || status === 412 || /^(ErrorIrresolvableConflict|resourceModified|conflict)$/i.test(c)) return '다른 곳에서 먼저 바뀌었습니다. 새로 고친 뒤 다시 해 주세요.';
    if (/^(ErrorMailboxStoreUnavailable|MailboxNotEnabledForRESTAPI|ErrorMailboxMoveInProgress)$/i.test(c)) return '메일함에 잠시 연결할 수 없습니다. 잠시 후 다시 해 주세요.';
    if (status >= 500) return `Microsoft 서버가 잠시 응답하지 않습니다(${status}). 잠시 후 다시 해 주세요.`;
    return `처리 중 오류가 났습니다(오류 코드 ${c || status}).`;
  },
  // 어떤 동작이었는지: 요청 방식과 경로로 짐작
  act(method, url, body) {
    const p = String(url || '').split('?')[0];
    const has = (re) => re.test(p);
    if (has(/\/send$/)) return '메일 보내기';
    if (has(/\/createReply(All)?$/)) return '답장 초안 만들기';
    if (has(/\/createForward$/)) return '전달 초안 만들기';
    if (has(/\/createUploadSession$/)) return '큰 첨부 올리기';
    if (has(/\/messages\/[^/]+\/attachments/)) return method === 'POST' ? '첨부 올리기' : method === 'DELETE' ? '첨부 빼기' : '첨부 읽기';
    if (has(/\/\$value$/)) return '메일 원문 받기';
    if (has(/\/move$/)) return '메일 옮기기';
    if (has(/\/markAsNotJunk$/)) return '스팸 해제';
    if (has(/\/markAsJunk$/)) return '스팸 신고';
    if (has(/\/copy$/)) return '메일 복사';
    if (has(/\/messages\/[^/]+$/)) {
      if (method === 'PATCH') return body && typeof body === 'object' && Object.keys(body).every((k) => ['isRead', 'flag'].includes(k)) ? '읽음 표시' : '초안 저장';
      return method === 'DELETE' ? '메일 삭제' : '메일 열기';
    }
    if (has(/\/messages$/)) return method === 'POST' ? '초안 만들기' : '메일 목록';
    if (has(/\/mailFolders/)) return '메일 폴더';
    if (has(/\/people$/)) return '주소 찾기';
    if (has(/\/events|\/calendar/)) return { GET: '일정 읽기', POST: '일정 만들기', PATCH: '일정 고치기', DELETE: '일정 삭제' }[method] || '일정';
    if (has(/\/drives?\/|\/drive\//)) return { GET: '파일 읽기', PUT: '파일 저장', PATCH: '파일 옮기기', DELETE: '파일 삭제', POST: '파일 만들기' }[method] || '파일';
    if (has(/\$batch$/)) return '여러 요청 한꺼번에';
    return `${method} 요청`;
  },
  // 개인 정보를 뺀 요청 경로: 쿼리는 이름만, 메일 주소는 {주소}, 긴 id는 끝 8자
  path(url) {
    const s = String(url || '');
    if (!s.startsWith('https://graph.microsoft.com/')) { try { return `(${new URL(s).hostname})`; } catch { return ''; } }
    const [p, q] = s.replace(/^https:\/\/graph\.microsoft\.com\/(v1\.0|beta)/, '').split('?');
    const seg = p.split('/').map((x) => { let d = x; try { d = decodeURIComponent(x); } catch { /* 그대로 */ } return d; })
      .map((d) => d.replace(/[^\s/@'"]+@[^\s/'"]+\.[a-z]{2,}/gi, '{주소}'))
      .map((d) => (d.length > 24 && /^[A-Za-z0-9_\-=+!]+$/.test(d) ? `…${d.slice(-8)}` : d));
    const qs = q ? `?${q.split('&').map((kv) => decodeURIComponent(kv.split('=')[0])).join('&')}` : '';
    return (seg.join('/') + qs).slice(0, 200);
  },
  note(err, method, url, rid, body) {
    ERRLOG.recent.unshift({ at: Date.now(), err, method, url, rid: rid || '', act: ERRLOG.act(method, url, body) });
    ERRLOG.recent.length = Math.min(ERRLOG.recent.length, 20);
  },
  // 화면 이름 자리에 로그인 주소가 들어간 옛 기록은 읽을 때 '로그인'으로 바꿔 다시 저장한다(2027-01-01)
  list() {
    try {
      const v = JSON.parse(localStorage.getItem(ERRLOG.KEY) || '[]'); if (!Array.isArray(v)) return [];
      const old = v.filter((x) => authHash(x?.screen));
      if (old.length) { old.forEach((x) => { x.screen = '로그인'; }); localStorage.setItem(ERRLOG.KEY, JSON.stringify(v)); }
      return v;
    } catch { return []; }
  },
  add(x) { try { localStorage.setItem(ERRLOG.KEY, JSON.stringify([x, ...ERRLOG.list()].slice(0, ERRLOG.MAX))); } catch { /* 못 남겨도 화면은 그대로 */ } },
  clear() { try { localStorage.removeItem(ERRLOG.KEY); } catch { /* 없음 */ } },
  // 토스트 문구를 받아 화면에 띄울 문구를 돌려준다. 방금 난 Graph 오류와 같은 문구면 그 요청을, 한글이 없는 영어 문구면 원문을 기록하고 한국어로 바꾼다
  shown(msg, screen) {
    const s = String(msg ?? '');
    const hit = ERRLOG.recent.find((x) => Date.now() - x.at < 120000 && x.err.message && s.includes(x.err.message));
    const base = { t: new Date().toISOString(), screen: screen || '', msg: s };
    if (hit) {
      if (hit.logged && Date.now() - hit.logged < 1500) return s; // 같은 오류를 두 번 띄우면 한 번만
      hit.logged = Date.now();
      ERRLOG.add({ ...base, act: hit.act, req: `${hit.method} ${ERRLOG.path(hit.url)}`, status: hit.err.status ?? '', code: hit.err.code || '', raw: ERRLOG.clean(hit.err.raw), rid: hit.rid });
      return s;
    }
    if (s.trim() && !/[가-힣]/.test(s)) {
      const out = '처리 중 오류가 났습니다.';
      ERRLOG.add({ ...base, msg: out, act: '', req: '', status: '', code: '', raw: ERRLOG.clean(s), rid: '' });
      return out;
    }
    return s;
  },
  clean: (raw) => String(raw || '').replace(/[^\s<>()'",;]+@[^\s<>()'",;]+\.[a-z]{2,}/gi, '{주소}').slice(0, 400),
};

/* ---------- 회사 OneDrive 저장소: /SPACE WORKS/data/*.json, /SPACE WORKS/업무일지/*.txt ---------- */
const STORE = {
  // owner가 아니면 공유받은 딜소싱 파일은 owner OneDrive의 그 파일로(같이 쓰는 표시도 같은 파일에 저장)
  sharedItem: (rel) => {
    if (G.isOwner) return null;
    if (CFG.shared.files[rel]) return `/drives/${CFG.shared.drive}/items/${CFG.shared.files[rel]}`;
    const f = Object.keys(CFG.shared.folders || {}).find((k) => rel.startsWith(k));
    return f ? `/drives/${CFG.shared.drive}/items/${CFG.shared.folders[f]}:/${rel.slice(f.length).split('/').map(encodeURIComponent).join('/')}:` : null;
  },
  // '팀/'으로 시작하면 팀 파일함 맨 위부터(팀 회의록), 아니면 내 OneDrive의 SPACE WORKS 아래
  path: (rel) => (rel.startsWith('팀/') ? `/drives/${CFG.teamDrive}/root:/${rel.slice(2).split('/').map(encodeURIComponent).join('/')}`
    : `/me/drive/root:/${[CFG.root, ...rel.split('/')].map(encodeURIComponent).join('/')}`),

  /* 기기 사본(2026-11-15 사용자: 새로 고칠 때 느림): 파일 내용을 eTag와 함께 Cache Storage 'works-data'에 둔다.
     정보(eTag) 한 번 물어 같으면 사본을 쓰고, 다르면 정보에 딸려 온 다운로드 주소로 바로 받는다(예전: 정보 → /content → SharePoint 세 번).
     로그인 계정별로 나누고, 로그아웃하면 지운다. 서비스워커는 이 캐시를 지우지 않는다(sw.js activate) */
  DC: 'works-data',
  dcKey: (rel) => `${location.origin}/__works_data__/${encodeURIComponent((G.account?.username || '').toLowerCase())}/${encodeURIComponent(rel)}`,
  async dcGet(rel, etag) {
    if (!etag || typeof caches === 'undefined') return null;
    try { const r = await (await caches.open(STORE.DC)).match(STORE.dcKey(rel)); return r && r.headers.get('x-etag') === etag ? await r.text() : null; } catch { return null; }
  },
  async dcPut(rel, etag, text) {
    if (!etag || typeof caches === 'undefined') return;
    try { await (await caches.open(STORE.DC)).put(STORE.dcKey(rel), new Response(text, { headers: { 'x-etag': etag, 'Content-Type': 'text/plain; charset=utf-8' } })); } catch { /* 사본이 없어도 된다 */ }
  },
  dcClear: () => (typeof caches === 'undefined' ? Promise.resolve() : Promise.all([STORE.DC, 'works-hp'].map((k) => caches.delete(k))).catch(() => {})),

  async meta(rel) {
    try { return await G.get(`${STORE.sharedItem(rel) || STORE.path(rel)}?select=id,name,eTag,lastModifiedDateTime,size,@microsoft.graph.downloadUrl` /* $select로는 다운로드 주소가 안 온다 */); }
    catch (e) {
      if (STORE.sharedItem(rel) && (e.status === 403 || (e.status === 404 && CFG.shared.files[rel]))) { /* 공유 폴더 안에 아직 없는 파일(404)은 그냥 없음 */ const err = new Error('공유받은 딜소싱 자료를 열 수 없습니다. 탁지원 대리에게 알려 주세요.'); err.status = e.status; throw err; }
      if (e.status === 404) return null;
      throw e;
    }
  },
  async readText(rel) {
    const m = await STORE.meta(rel);
    if (!m) return { text: '', version: null, mtime: null };
    let text = await STORE.dcGet(rel, m.eTag);
    if (text == null) {
      const dl = m['@microsoft.graph.downloadUrl'];
      if (dl) try { const r = await fetch(dl, { cache: 'no-store', signal: AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined }); if (r.ok) text = await r.text(); } catch { /* 늦거나 실패하면 아래 /content로 */ }
      if (text == null) { const sh = STORE.sharedItem(rel); text = await G.get(sh ? `${sh}/content` : `${STORE.path(rel)}:/content`, { type: 'text' }); }
      STORE.dcPut(rel, m.eTag, text);
    }
    return { text, version: m.eTag, mtime: Date.parse(m.lastModifiedDateTime) / 1000 };
  },
  /* version 이 있으면 그 버전일 때만 덮어쓴다(다른 기기·Claude Code가 먼저 고쳤으면 409로 알림). 없으면 새 파일만 만든다. */
  async writeText(rel, text, version, contentType = 'text/plain; charset=utf-8') {
    const sh = STORE.sharedItem(rel);
    if (sh && !CFG.shared.writable.includes(rel)) throw new Error('공유받은 자료는 읽기 전용입니다');
    const headers = { 'Content-Type': contentType };
    if (version) headers['If-Match'] = version;
    const q = version ? '' : '?@microsoft.graph.conflictBehavior=fail';
    try {
      const r = await G.put(sh ? `${sh}/content` : `${STORE.path(rel)}:/content${q}`, text, { headers });
      return r.eTag;
    } catch (e) {
      if (e.status === 412 || e.status === 409 || (version && e.status === 404) /* 그사이 다른 곳에서 이름을 바꿨다 */) { const err = new Error('다른 기기에서 먼저 수정되었습니다. 최신 내용을 다시 불러옵니다.'); err.status = 409; throw err; }
      throw e;
    }
  },

  async readJSON(name) {
    const r = await STORE.readText(`data/${name}.json`);
    return { items: r.text ? JSON.parse(r.text) : [], version: r.version };
  },
  async writeJSON(name, items, version) {
    return STORE.writeText(`data/${name}.json`, JSON.stringify(items, null, 2), version, 'application/json; charset=utf-8');
  },

  listNotes: (prev = []) => STORE.notesIn('업무일지', '/me/drive', '', prev),
  // 팀 회의록: 팀 파일함 맨 위 '회의록' 폴더(공용 폴더에서도 보인다). 이름 앞에 '팀/'을 붙여 내 기록과 구분한다
  listTeamNotes: (prev = []) => STORE.notesIn(`팀/${STORE.TEAM_NOTES}`, `/drives/${CFG.teamDrive}`, '팀/', prev).then((a) => a.map((n) => ({ ...n, team: true }))),
  TEAM_NOTES: '회의록',
  async notesIn(dir, drive, prefix, prev) {
    let kids = [];
    try {
      let url = `${STORE.path(dir)}:/children?$select=id,name,eTag,lastModifiedDateTime,size&$top=200`;
      while (url) { const j = await G.get(url); kids.push(...j.value); url = j['@odata.nextLink'] || null; }
    } catch (e) { if (e.status !== 404) throw e; }
    return STORE.notesFrom(kids, drive, prefix, prev);
  },
  async notesFrom(kids, drive, prefix, prev) {
    const files = kids.filter((k) => !k.folder && /\.(txt|md)$/i.test(k.name) && !k.name.startsWith('~$'));
    const known = new Map(prev.map((n) => [n.name, n]));
    const previews = await Promise.all(files.map((f) => (known.get(prefix + f.name)?.version === f.eTag ? Promise.resolve(known.get(prefix + f.name).preview)
      : STORE.dcGet(`np/${f.id}`, f.eTag).then((c) => (c != null ? c : G.get(`${drive}/items/${f.id}/content`, { type: 'text' }).then((t) => { const p = t.slice(0, 400); STORE.dcPut(`np/${f.id}`, f.eTag, p); return p; }).catch(() => ''))))));
    return files.map((f, i) => ({ name: prefix + f.name, id: f.id, version: f.eTag, mtime: Date.parse(f.lastModifiedDateTime) / 1000, preview: previews[i] }))
      .sort((a, b) => b.mtime - a.mtime);
  },
  /* 딜 노트(2026-11-19 사용자 요청): 파이프라인 딜 폴더(팀 파일함 pipeline.json folder)의 '02. 작성자료' 맨 위 글 파일(.txt·.md).
     딜 폴더 표준(_지도 schema.md)에서 우리가 쓴 자료 자리라 검토 노트, 자료와 한 폴더에 모인다. 이름 = '딜/<딜 폴더>/<파일>'.
     딜 폴더가 여럿이라 $batch 한 번(20개씩)으로 목록을 읽는다.
     2026-12-07 작성자료를 하위 폴더(01～06)로 나눠 그 안 글 파일도 한 단계 더 읽는다(md·이전 버전 같은 보관 폴더는 뺌).
     하위 폴더 목록도 $batch 20개씩 한 번에. 이름 = '딜/<딜 폴더>/02. 작성자료/<하위 폴더>/<파일>'. 새 딜 노트는 지금처럼 맨 위 */
  DEAL_NOTES: '02. 작성자료',
  DEAL_SUB: /^0[1-9]\. /,
  async listDealNotes(folders, prev = []) {
    const list = [...new Set(folders.filter(Boolean))], out = [], subs = [], drive = `/drives/${CFG.teamDrive}`;
    const sel = '$select=id,name,eTag,lastModifiedDateTime,size,folder&$top=200';
    const batch = async (reqs, each) => {
      for (let i = 0; i < reqs.length; i += 20) {
        const part = reqs.slice(i, i + 20);
        const j = await G.post('/$batch', { requests: part.map((q, k) => ({ id: String(k), method: 'GET', url: q.url })) });
        await Promise.all((j.responses || []).map((r) => each(part[Number(r.id)], r)));
      }
    };
    const add = async (f, kids, pre) => out.push(...(await STORE.notesFrom(kids, drive, pre, prev)).map((n) => ({ ...n, team: true, deal: f })));
    await batch(list.map((f) => ({ f, url: `${drive}/root:/${[...f.split('/'), STORE.DEAL_NOTES].map(encodeURIComponent).join('/')}:/children?${sel}` })), async ({ f }, r) => {
      if (r.status === 404) return; // 02. 작성자료가 아직 없다
      if (r.status !== 200) { out.push(...prev.filter((n) => n.deal === f)); return; } // 잠깐 못 읽으면 지난 목록 그대로
      const kids = r.body?.value || [];
      kids.filter((k) => k.folder && STORE.DEAL_SUB.test(k.name)).forEach((k) => subs.push({ f, pre: `딜/${f}/${STORE.DEAL_NOTES}/${k.name}/`, url: `${drive}/items/${k.id}/children?${sel}` }));
      await add(f, kids, `딜/${f}/`);
    });
    await batch(subs, async ({ f, pre }, r) => {
      if (r.status !== 200) { out.push(...prev.filter((n) => n.name.startsWith(pre))); return; }
      await add(f, r.body?.value || [], pre);
    });
    return out;
  },
  // 하위 폴더 노트는 이름에 '02. 작성자료/'가 들어 있어 그대로 팀 파일함 경로
  dealRel: (name) => { const s = name.slice(2); if (s.includes(`/${STORE.DEAL_NOTES}/`)) return `팀/${s}`; const k = s.lastIndexOf('/'); return `팀/${s.slice(0, k)}/${STORE.DEAL_NOTES}/${s.slice(k + 1)}`; },
  // Claude 세션이 LF로 쓴 .md는 LF 그대로 저장(lf), 그 밖은 업무일지처럼 CRLF
  async readDealNote(name) {
    const r = await STORE.readText(STORE.dealRel(name));
    return { name, text: r.text.replace(/\r\n/g, '\n'), version: r.version, lf: !!r.text && !r.text.includes('\r\n') };
  },
  writeDealNote(name, text, version, lf) {
    const t = text.replace(/\r\n/g, '\n');
    return STORE.writeText(STORE.dealRel(name), lf ? t : t.replace(/\n/g, '\r\n'), version);
  },
  noteRel: (name) => (name.startsWith('딜/') ? STORE.dealRel(name) : name.startsWith('팀/') ? `팀/${STORE.TEAM_NOTES}/${name.slice(2)}` : `업무일지/${name}`),
  /* 제목 고치기 = 파일 이름 바꾸기. version(eTag)이 같을 때만 바꾼다: 그사이 다른 분이 고쳤으면 412로 알리고,
     바꾼 뒤 eTag가 달라져 옛 이름으로 저장하던 다른 기기는 충돌로 멈춘다(writeText 404·412) */
  async renameNote(name, file, version) {
    try {
      const r = await G.patch(STORE.path(STORE.noteRel(name)), { name: file }, { headers: version ? { 'If-Match': version } : {} });
      return r.eTag;
    } catch (e) {
      const err = new Error(e.status === 409 ? '같은 이름의 기록이 이미 있습니다' : e.status === 412 ? '다른 곳에서 먼저 수정되었습니다. 다시 연 뒤 제목을 고쳐 주세요.' : e.message);
      err.status = e.status; throw err;
    }
  },
  async readNote(name) {
    const r = await STORE.readText(`업무일지/${name}`);
    return { name, text: r.text.replace(/\r\n/g, '\n'), version: r.version };
  },
  async writeNote(name, text, version) {
    return STORE.writeText(`업무일지/${name}`, text.replace(/\r\n/g, '\n').replace(/\n/g, '\r\n'), version);
  },
  // name = '팀/파일명'
  async readTeamNote(name) {
    const r = await STORE.readText(`팀/${STORE.TEAM_NOTES}/${name.slice(2)}`);
    return { name, text: r.text.replace(/\r\n/g, '\n'), version: r.version };
  },
  async writeTeamNote(name, text, version) {
    if (!version) await STORE.teamNoteDir();
    return STORE.writeText(`팀/${STORE.TEAM_NOTES}/${name.slice(2)}`, text.replace(/\r\n/g, '\n').replace(/\n/g, '\r\n'), version);
  },
  teamNoteDir() { // 처음 만들 때 한 번: 폴더가 없으면 만든다(이미 있으면 409)
    return (STORE.tnd ||= G.post(`/drives/${CFG.teamDrive}/root/children`, { name: STORE.TEAM_NOTES, folder: {}, '@microsoft.graph.conflictBehavior': 'fail' })
      .catch((e) => { if (e.status !== 409) { STORE.tnd = null; throw e; } }));
  },
};

/* ---------- 캘린더: 기본(내 일정) + 팀 캘린더(owner의 '유니버스인베스트먼트', 대표님께 편집 공유) ---------- */
const OUTLOOK = {
  ids: null, idsP: null,
  teamWritable: false, // 팀 캘린더를 열 수 있으면 누구나 추가·수정(2026-11-12 대표님 편집 권한). 권한이 없으면 쓸 때 403 — calendarIds()가 정한다
  /* 반환: { me: 캘린더 경로, team: 캘린더 경로 } — calendarView·events는 이 경로 뒤에 붙인다 */
  calendarIds() {
    if (OUTLOOK.ids) return Promise.resolve(OUTLOOK.ids);
    return (OUTLOOK.idsP ||= OUTLOOK.loadIds().finally(() => { OUTLOOK.idsP = null; }));
  },
  async loadIds() {
    const ids = {};
    let temporary = false;
    for (const c of (await G.get('/me/calendars?$select=id,name,isDefaultCalendar')).value) {
      if (c.isDefaultCalendar) ids.me = `/me/calendars/${c.id}`;
      else if (G.isOwner && [CFG.teamCalendar, '스페이스인베스트먼트'].includes(c.name.trim())) ids.team = `/me/calendars/${c.id}`;
    }
    if (!G.isOwner) { // 공유받은 캘린더는 주인 사서함 쪽 경로로 읽고 쓴다(Outlook에 추가했는지와 무관)
      const p = `/users/${CFG.owner}/calendars/${CFG.teamCalendarId}`;
      try { await G.get(`${p}?$select=id`); ids.team = p; } catch (e) { if (![403, 404].includes(e.status)) temporary = true; /* 403·404 = 공유 안 됨: 내 일정만 */ }
    }
    OUTLOOK.teamWritable = !!ids.team;
    if (!temporary) OUTLOOK.ids = ids; // 네트워크 오류 한 번으로 팀 캘린더가 계속 빠지지 않게
    return ids;
  },
  // 일정 하나의 주소: 대표님이 팀 캘린더 일정을 고칠 때는 owner 사서함 쪽
  evUrl: (id, cal) => `${cal === 'team' && !G.isOwner ? `/users/${CFG.owner}` : '/me'}/events/${encodeURIComponent(id)}`,
  // 팀 캘린더에 쓰다 403이면 권한 안내로 바꾼다(개인 캘린더로 대신 넣지 않는다)
  async teamTry(cal, fn) {
    try { return await fn(); } catch (e) {
      if (cal === 'team' && e.status === 403) { const err = new Error('팀 캘린더 편집 권한이 아직 없습니다'); err.status = 403; throw err; }
      throw e;
    }
  },
  /* 회사 캘린더에 연결한 사본(2026-11-23): Teams 회의·참석자 있는 회의·첨부 있는 일정은 원래 것을 지우면 회의가 취소되거나 링크가 바뀌어
     옮기지 않고 회사 캘린더에 같은 내용의 사본을 만든다. 사본에 원래 일정 iCalUId를 이 속성으로 남기고,
     목록에서는 사본이 있는 원래 일정을 빼서 한 번만 보인다(원래 일정은 Outlook에 그대로).
     calendarView는 확장 속성 $expand를 조용히 무시하고, 목록 조회의 속성 값은 255자에서 잘려(11/23 실계정 확인) 값은 iCalUId만 넣고
     연결 사본 목록은 /events $filter로 따로 읽는다. 사본의 Teams 참가 주소는 내용(bodyPreview)의 '참가:' 주소 */
  LINK_PROP: 'String {6a1f7d2e-3c4b-4e59-9b8a-2f0c5d7e1a93} Name WorksLink',
  async linkedIds(cid, fromIso) {
    const P = OUTLOOK.LINK_PROP, map = {};
    const f = `singleValueExtendedProperties/Any(ep: ep/id eq '${P}' and ep/value ne null) and end/dateTime ge '${fromIso}'`;
    let url = `${cid}/events?${new URLSearchParams({ $filter: f, $select: 'id', $top: '200', $expand: `singleValueExtendedProperties($filter=id eq '${P}')` })}`;
    while (url) {
      const j = await G.get(url);
      for (const e of j.value) { const v = e.singleValueExtendedProperties?.[0]?.value; if (v) map[e.id] = v; }
      url = j['@odata.nextLink'] || null;
    }
    return map;
  },
  async events(start, end) {
    const sel = 'id,iCalUId,subject,start,end,isAllDay,location,onlineMeeting,organizer,isOrganizer,attendees,webLink,isCancelled,bodyPreview,categories';
    const kst = (t) => (/[zZ]|[+-]\d\d:?\d\d$/.test(t) ? t : `${t}+09:00`); // 시간대가 없으면 Graph가 UTC로 읽어 오전 9시 전 일정이 빠진다
    const q = new URLSearchParams({ startDateTime: kst(start), endDateTime: kst(end), $top: '200', $orderby: 'start/dateTime', $select: sel });
    const out = [], cals = Object.entries(await OUTLOOK.calendarIds());
    let failed = 0, lastErr = null;
    for (const [cal, cid] of cals) {
      let url = `${cid}/calendarView?${q}`;
      const lp = cal === 'team' ? OUTLOOK.linkedIds(cid, new Date(kst(start)).toISOString().slice(0, 19)).catch(() => ({})) : null; // 못 읽어도 일정은 보이게(두 번 보일 뿐)
      try { while (url) {
        const j = await G.get(url, { headers: G.KST });
        const links = lp ? await lp : {};
        for (const e of j.value) {
          const lu = links[e.id] || '';
          out.push({
            id: e.id, cal, organizer_me: !!e.isOrganizer, uid: e.iCalUId || '', linkUid: lu,
            editable: !!e.isOrganizer && !(e.attendees || []).length && (cal !== 'team' || OUTLOOK.teamWritable), // 참석자 없는 내 일정만 (수정 시 상대에게 알림이 가지 않게)
            subject: e.subject || '(제목 없음)', start: e.start.dateTime.slice(0, 16), end: e.end.dateTime.slice(0, 16),
            allDay: !!e.isAllDay, location: e.location?.displayName || '',
            join: e.onlineMeeting?.joinUrl || (lu && (/https:\/\/teams\.microsoft\.com\/[^\s<>"]+/.exec(e.bodyPreview || '') || [])[0]) || '',
            organizer: e.organizer?.emailAddress?.name || '', link: e.webLink || '', cancelled: !!e.isCancelled, categories: e.categories || [],
          });
        }
        url = j['@odata.nextLink'] || null;
      } } catch (e) { failed++; lastErr = e; } // 팀 캘린더 하나가 막혀도 내 일정은 보여 준다
    }
    if (failed && failed === cals.length) throw lastErr;
    const linked = new Map(out.filter((x) => x.linkUid).map((x) => [x.linkUid, x]));
    for (const x of out) { const c = x.cal === 'me' && linked.get(x.uid); if (c && x.join) c.join = x.join; } // 원래 일정이 보이면 그 참가 주소를 쓴다
    const res = out.filter((x) => x.cal === 'team' || !linked.has(x.uid)).sort((a, b) => a.start.localeCompare(b.start) || (a.cal === 'team' ? -1 : 1));
    res.partial = failed > 0; // 캘린더 하나가 빠진 결과는 기기에 남기지 않는다(eventsSafe)
    return res;
  },
  /* 장애 대비(2026-11-14, 11/13 저녁 일정 API 502가 이어져 일정 칸이 비었음): 성공한 조회를 이 기기 localStorage에만 남기고,
     네트워크 오류·5xx면 요청 범위와 겹치는 저장분을 읽기 전용으로 돌려준다(배열.stale = 받은 시각 ms). 401·403·404는 그대로 던진다.
     저장 { cov: [[시작, 끝, 받은 시각]], ev: [일정] } — 시각은 'YYYY-MM-DDTHH:MM'(KST) 문자열. 오늘 앞 5주 ~ 뒤 10주만 남긴다.
     실패한 뒤 1분 동안은 서버를 다시 부르지 않고 저장분을 바로 보여 준다(GET 502 재시도로 15초씩 기다리지 않게). '다시 시도'는 force */
  downAt: 0,
  cacheKey: () => `worksCal:${(G.account?.username || '').toLowerCase()}`,
  cacheHit: (x, s, e) => x.start < e && (x.end > s || x.start >= s),
  cacheRead() {
    try { const c = JSON.parse(localStorage.getItem(OUTLOOK.cacheKey()) || 'null'); if (c && Array.isArray(c.cov) && Array.isArray(c.ev)) return c; } catch { /* 없거나 깨짐 */ }
    return { cov: [], ev: [] };
  },
  cacheWrite(s, e, events) {
    const c = OUTLOOK.cacheRead(), day = (n) => { const x = new Date(); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}T00:00`; };
    const lo = day(-35), hi = day(70);
    let cov = [];
    for (const [a, b, t] of c.cov) { if (b <= s || a >= e) cov.push([a, b, t]); else { if (a < s) cov.push([a, s, t]); if (b > e) cov.push([e, b, t]); } }
    cov.push([s, e, Date.now()]);
    cov = cov.map(([a, b, t]) => [a < lo ? lo : a, b > hi ? hi : b, t]).filter(([a, b]) => a < b);
    const ev = [...c.ev.filter((x) => !OUTLOOK.cacheHit(x, s, e)), ...events].filter((x) => cov.some(([a, b]) => OUTLOOK.cacheHit(x, a, b)));
    try { localStorage.setItem(OUTLOOK.cacheKey(), JSON.stringify({ cov, ev })); } catch { /* 저장 못 해도 화면은 그대로 */ }
  },
  cacheGet(s, e) {
    const c = OUTLOOK.cacheRead(), part = c.cov.filter(([a, b]) => a < e && b > s);
    if (!part.length) return null;
    const ev = c.ev.filter((x) => OUTLOOK.cacheHit(x, s, e)).map((x) => ({ ...x, editable: false, stale: true }))
      .sort((a, b) => a.start.localeCompare(b.start) || (a.cal === 'team' ? -1 : 1));
    ev.stale = Math.min(...part.map((p) => p[2]));
    return ev;
  },
  async eventsSafe(start, end, force) {
    const s = start.slice(0, 16), e = end.slice(0, 16);
    if (!force && Date.now() - OUTLOOK.downAt < 60000) { const old = OUTLOOK.cacheGet(s, e); if (old) return old; }
    try {
      const out = await OUTLOOK.events(start, end);
      OUTLOOK.downAt = 0;
      if (!out.partial) OUTLOOK.cacheWrite(s, e, out);
      return out;
    } catch (err) {
      if (err.status >= 400 && err.status < 500) throw err; // 401(다시 로그인)·권한 문제는 원래대로
      OUTLOOK.downAt = Date.now();
      const old = OUTLOOK.cacheGet(s, e);
      if (!old) throw err;
      return old;
    }
  },
  /* 할 일 마감 일정(app.js tcRun): 내 기본 캘린더에 종일·한가함·알림 없음. 분류는 비워 담당자 분류(app.js evOwners)와 섞이지 않게.
     고칠 때는 제목·날짜만 바꾼다(Outlook에서 켠 알림·적은 내용은 둔다) */
  TODO_PREFIX: '[할 일] ',
  todoBody: (w) => ({ ...OUTLOOK.body({ subject: `${OUTLOOK.TODO_PREFIX}${w.title}`, startDate: w.due, allDay: true, reminder: '', note: `UNIVERSE WORKS 할 일\n${APP_URL}#todos` }), showAs: 'free' }),
  todoCreate: (w) => G.post('/me/events', OUTLOOK.todoBody(w), { headers: G.KST }),
  todoUpdate(id, w) {
    const { subject, isAllDay, start, end } = OUTLOOK.todoBody(w);
    return G.patch(`/me/events/${encodeURIComponent(id)}`, { subject, isAllDay, start, end }, { headers: G.KST });
  },
  todoRemove: (id) => G.del(`/me/events/${encodeURIComponent(id)}`).catch((e) => { if (e.status !== 404) throw e; }), // 이미 지워졌으면 된 것
  body(b) {
    const subject = (b.subject || '').trim();
    if (!subject) throw new Error('제목을 입력하세요');
    const sd = b.startDate, ed = b.endDate || b.startDate, KST = 'Korea Standard Time';
    let s, e;
    if (b.allDay) {
      const end = new Date(`${ed}T00:00:00`); end.setDate(end.getDate() + 1); // 종일 일정의 끝은 다음 날 0시
      s = `${sd}T00:00:00`; e = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}T00:00:00`;
    } else { s = `${sd}T${b.startTime}:00`; e = `${ed}T${b.endTime}:00`; }
    if (e <= s) throw new Error('끝나는 시간이 시작보다 늦어야 합니다');
    const out = { subject, isAllDay: !!b.allDay, start: { dateTime: s, timeZone: KST }, end: { dateTime: e, timeZone: KST }, location: { displayName: (b.location || '').trim() } };
    if ('important' in b) out.importance = b.important ? 'high' : 'normal';
    if ('categories' in b) out.categories = b.categories; // 담당자 이름을 Outlook 분류로 저장
    if ('note' in b) out.body = { contentType: 'text', content: b.note || '' };
    if ('reminder' in b) { // '' = 알림 없음, 숫자 = 시작 몇 분 전
      out.isReminderOn = b.reminder !== '';
      if (b.reminder !== '') out.reminderMinutesBeforeStart = Number(b.reminder);
    }
    if (b.repeat) { // 반복: 시작일 기준, 끝 없음
      const d = new Date(`${sd}T00:00:00`), WDN = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
      const pattern = {
        daily: { type: 'daily', interval: 1 },
        weekly: { type: 'weekly', interval: 1, daysOfWeek: [WDN[d.getDay()]], firstDayOfWeek: 'sunday' },
        monthly: { type: 'absoluteMonthly', interval: 1, dayOfMonth: d.getDate() },
        yearly: { type: 'absoluteYearly', interval: 1, dayOfMonth: d.getDate(), month: d.getMonth() + 1 },
      }[b.repeat];
      if (pattern) out.recurrence = { pattern, range: { type: 'noEnd', startDate: sd } };
    }
    return out;
  },
  // cal: 그 일정이 있는 캘린더('team' | 'me'). 목록 일정의 e.cal을 넘긴다
  async detail(id, cal) { // 수정 창에 채울 내용·중요·알림·반복
    return G.get(`${OUTLOOK.evUrl(id, cal)}?$select=body,importance,isReminderOn,reminderMinutesBeforeStart,recurrence,type,attendees,hasAttachments`, { headers: { Prefer: 'outlook.timezone="Korea Standard Time", outlook.body-content-type="text"' } });
  },
  async checkEditable(id, cal) {
    const e = await G.get(`${OUTLOOK.evUrl(id, cal)}?$select=isOrganizer,attendees`);
    if (!e.isOrganizer || (e.attendees || []).length) throw new Error('참석자가 있는 회의·받은 초대는 Outlook에서 수정하세요');
  },
  async create(b) {
    const ids = await OUTLOOK.calendarIds();
    const cal = b.calendar === 'team' ? 'team' : 'me', cid = ids[cal];
    if (!cid) throw new Error(cal === 'team' ? '팀 캘린더를 열 수 없습니다. 잠시 후 다시 해 주세요' : '내 캘린더를 열 수 없습니다');
    return OUTLOOK.teamTry(cal, () => G.post(`${cid}/events`, OUTLOOK.body(b), { headers: G.KST }));
  },
  async update(id, b, cal) { await OUTLOOK.checkEditable(id, cal); return OUTLOOK.teamTry(cal, () => G.patch(OUTLOOK.evUrl(id, cal), OUTLOOK.body(b), { headers: G.KST })); },
  async remove(id, cal) { await OUTLOOK.checkEditable(id, cal); return OUTLOOK.teamTry(cal, () => G.del(OUTLOOK.evUrl(id, cal))); },
  // 다른 캘린더로 옮기기: Graph에 옮기기가 없어 새 캘린더에 만들고 원래 것을 지운다(만들기가 실패하면 원래 것은 그대로)
  async move(id, b, from) {
    await OUTLOOK.checkEditable(id, from);
    await OUTLOOK.create(b);
    try { await OUTLOOK.teamTry(from, () => G.del(OUTLOOK.evUrl(id, from))); } catch (e) {
      const err = new Error(`옮긴 캘린더에 추가했지만 원래 일정을 지우지 못했습니다. 원래 일정을 지워 주세요 (${e.message})`);
      err.moved = true; throw err;
    }
  },
  // 회사 캘린더에 연결: 원래 일정(o: 목록 항목)은 건드리지 않고 사본만 만든다. 알림은 원래 일정이 울리니 사본은 끈다
  async link(o, b) {
    if (!o.uid) throw new Error('이 일정은 회사 캘린더에 연결할 수 없습니다');
    const ids = await OUTLOOK.calendarIds();
    if (!ids.team) throw new Error('팀 캘린더를 열 수 없습니다. 잠시 후 다시 해 주세요');
    const note = b.note || '', join = o.join && !/https:\/\/teams\.microsoft\.com\//.test(note) ? `Microsoft Teams 모임\n참가: ${o.join}\n\n` : ''; // 참가 주소가 내용 앞쪽(bodyPreview)에 있어야 대표님 화면에도 참가 버튼
    const body = OUTLOOK.body({ ...b, note: join + note, reminder: '' });
    delete body.recurrence;
    body.singleValueExtendedProperties = [{ id: OUTLOOK.LINK_PROP, value: o.uid }];
    return OUTLOOK.teamTry('team', () => G.post(`${ids.team}/events`, body, { headers: G.KST }));
  },
  /* 연결한 사본을 내 일정으로 되돌리기: 내 캘린더에 원래 일정이 있으면 사본만 지운다(원래 일정이 다시 보임).
     없으면(다른 사람이 연결했거나 원래 것을 지움) 보통 옮기기처럼 내 일정에 만들고 사본을 지운다 */
  async unlink(c, b) {
    const r = await G.get(`/me/events?$filter=${encodeURIComponent(`iCalUId eq '${c.linkUid}'`)}&$select=id&$top=1`).catch(() => ({ value: [] }));
    if (!r.value?.length) return OUTLOOK.move(c.id, b, 'team');
    await OUTLOOK.checkEditable(c.id, 'team');
    return OUTLOOK.teamTry('team', () => G.del(OUTLOOK.evUrl(c.id, 'team')));
  },
  async removeMeeting(id, cal) { // 내가 연 회의는 참석자에게 취소 알림을 보내며 지우고, 받은 초대는 내 캘린더에서만 지운다
    const p = OUTLOOK.evUrl(id, cal);
    const e = await G.get(`${p}?$select=isOrganizer`);
    return OUTLOOK.teamTry(cal, () => (e.isOrganizer ? G.post(`${p}/cancel`, { comment: '' }) : G.del(p)));
  },
};
