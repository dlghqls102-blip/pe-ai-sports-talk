import { TEACHER_CONFIG } from './config.js';
import { ICONS } from './icons.js';
import { SportsSearchEngine } from './korean-search.js';
import { renderCourtSVG, renderLabSVG } from './svg-diagrams.js';
import { generateQRCodeSVG } from './qr-svg.js';
import { renderGamesHub, stopActiveGame } from './games.js';
import { renderLiveQuizArena, stopActiveLiveQuiz } from './live-quiz.js';
import {
  renderClassroomMedia,
  stopActiveMedia,
  sanitizeTeacherVideo,
  setClassroomVideoCatalog,
  getVideosForSport,
  openYoutubeTheaterModal
} from './classroom-media.js';

const VALID_ROUTES = new Set(['home', 'talk', 'wiki', 'event', 'quiz', 'lab', 'media', 'game', 'teacher']);
let activeModalCloser = null;
let activeModalPushedHistory = false;
let suppressNextPopState = false;

const state = {
  route: 'home',
  wikiList: [],
  eventList: [],
  labList: [],
  videoList: [],
  baseQaList: [],
  baseQuizList: [],
  qaList: [],
  quizList: [],
  searchEngine: null,

  selectedWikiId: null,
  wikiGroupFilter: '전체',
  wikiSearchKeyword: '',
  wikiMobileTocOpen: false,
  eventCatFilter: '전체',
  selectedEventId: null,
  labDomainFilter: '전체',
  selectedLabId: null,
  labMobileTocOpen: false,

  chatMessages: [],
  quizSession: null,
  quizViewTab: 'solo', // 'solo' | 'race' | 'buzzer'
  liveJoinPin: '',
  liveAutoJoin: false,

  // 교사용 전광판 상태
  scoreboard: {
    teamA: '청팀',
    teamB: '백팀',
    scoreA: 0,
    scoreB: 0,
    period: 1,
    secondsLeft: 600,
    running: false,
    timerId: null,
    endAt: 0
  },
  teacherTab: 'class',

  customQA: [],
  customQuiz: [],
  customVideos: [],
  mediaPreset: 'warmup',
  mediaFilterSportId: 'all',
  teacherSettings: null,
  wrongQuizIds: [],
  completedLabIds: [],
  quizHistory: [],
  gameBestScores: {}
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatRichText(str) {
  return escapeHtml(str)
    .replace(/\*\*([\s\S]+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br/>');
}

// 4단 수업 브리핑 카드 렌더링 (① 핵심 동작 ② 실수·교정 ③ 안전 수칙 ④ 클릭형 확인 질문)
function renderClassBriefingHTML(briefing) {
  if (!briefing || typeof briefing !== 'object') return '';
  const actions = (briefing.actionPoints || []).slice(0, 3);
  const mistakes = briefing.commonMistakes || [];
  const safety = briefing.safetyRules || [];
  const questions = (briefing.checkQuestions || []).slice(0, 2);

  return `
    <section class="briefing-wrap" aria-label="4단 수업 브리핑">
      <div class="briefing-head">
        <strong>수업 핵심 브리핑 (4단 요약)</strong>
        <span class="pill-badge accent">수업 시작 3분 가이드</span>
      </div>
      <div class="briefing-grid">
        <div class="briefing-card">
          <div class="briefing-card-title"><span class="num-badge">1</span><span>핵심 동작 포인트</span></div>
          <ul class="bullet-list">
            ${actions.map(pt => `<li>${formatRichText(pt)}</li>`).join('')}
          </ul>
        </div>
        <div class="briefing-card">
          <div class="briefing-card-title"><span class="num-badge">2</span><span>자주 하는 실수와 교정법</span></div>
          <ul class="bullet-list">
            ${mistakes.map(m => `<li>${formatRichText(m)}</li>`).join('')}
          </ul>
        </div>
        <div class="briefing-card safety-card">
          <div class="briefing-card-title"><span class="num-badge">3</span><span>필수 안전 수칙</span></div>
          <ul class="bullet-list">
            ${safety.map(sf => `<li>${formatRichText(sf)}</li>`).join('')}
          </ul>
        </div>
        <div class="briefing-card">
          <div class="briefing-card-title"><span class="num-badge">4</span><span>수업 확인 질문 (누르면 정답 표시)</span></div>
          <div class="briefing-q-list">
            ${questions.map((item, idx) => `
              <div class="briefing-q-item">
                <button type="button" class="briefing-q-btn" data-brief-q="${idx}" aria-expanded="false">
                  <span>Q. ${escapeHtml(item.q)}</span>
                  <span class="pill-badge" data-brief-label="${idx}">정답 보기</span>
                </button>
                <div class="briefing-ans hidden" data-brief-ans="${idx}">
                  <strong>정답:</strong> ${formatRichText(item.a)}
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    </section>
  `;
}

function bindClassBriefingEvents(root) {
  if (!root) return;
  root.querySelectorAll('[data-brief-q]').forEach(btn => {
    btn.onclick = () => {
      const idx = btn.dataset.briefQ;
      const ans = root.querySelector(`[data-brief-ans="${idx}"]`);
      const lbl = root.querySelector(`[data-brief-label="${idx}"]`);
      if (!ans) return;
      const willShow = ans.classList.contains('hidden');
      ans.classList.toggle('hidden', !willShow);
      btn.setAttribute('aria-expanded', String(willShow));
      if (lbl) lbl.textContent = willShow ? '정답 닫기' : '정답 보기';
    };
  });
}

// Fisher-Yates 균등 셔플 (배열 복사본 반환)
function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// 객관식 보기 순서를 섞고 정답 번호를 다시 계산 (재도전 시 force=true로 보기 위치를 다시 섞음)
function prepareQuizQuestion(q, force = false) {
  if (!q || (q.__prepared && !force)) return q;
  if (q.type === 'ox' || !Array.isArray(q.options)) return { ...q, __prepared: true };
  const order = shuffleArray(q.options.map((_, i) => i));
  return { ...q, options: order.map(i => q.options[i]), answerIndex: order.indexOf(q.answerIndex), __prepared: true };
}

// localStorage 안전 입출력: 사생활 보호 모드·용량 초과·기관 정책으로 막혀도 앱이 멈추지 않게 함
function storeGetJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    return JSON.parse(raw);
  } catch (e) {
    console.warn('저장값 손상으로 초기화:', key, e);
    try { localStorage.removeItem(key); } catch (_) { /* 무시 */ }
    return fallback;
  }
}
function storeSet(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (e) {
    console.warn('브라우저 저장 실패:', key, e);
    return false;
  }
}
function storeGet(key) {
  try { return localStorage.getItem(key); } catch (_) { return null; }
}

// 가져온 파일·저장값 검증 (형식이 틀린 백업 파일 하나로 앱이 계속 먹통이 되는 문제 방지)
const SAFE_ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
const str = (v, max = 4000) => (typeof v === 'string' ? v : v == null ? '' : String(v)).slice(0, max);
function makeId(prefix) {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase();
}
function sanitizeTeacherSettings(obj) {
  const knownIds = new Set(state.wikiList.map(w => w.id));
  const featured = Array.isArray(obj?.featuredClassSports)
    ? obj.featuredClassSports.filter(id => typeof id === 'string' && (!knownIds.size || knownIds.has(id)))
    : [];
  return {
    featuredClassSports: featured.length ? featured.slice(0, 12) : [...TEACHER_CONFIG.featuredClassSports],
    classNotice: str(obj?.classNotice, 200).trim() || TEACHER_CONFIG.classNotice
  };
}
function sanitizeQA(item) {
  if (!item || typeof item !== 'object') return null;
  const question = str(item.question, 300).trim();
  const shortAnswer = str(item.shortAnswer, 2000).trim();
  if (!question || !shortAnswer) return null;
  return {
    id: SAFE_ID_RE.test(item.id || '') ? item.id : makeId('QA-T'),
    sportId: SAFE_ID_RE.test(item.sportId || '') ? item.sportId : 'lab',
    sport: str(item.sport, 60) || '공통',
    category: str(item.category, 40) || '스포츠 종목별 규칙',
    question,
    altQuestions: Array.isArray(item.altQuestions) ? item.altQuestions.map(a => str(a, 300)).filter(Boolean).slice(0, 10) : [],
    keywords: Array.isArray(item.keywords) ? item.keywords.map(k => str(k, 40)).filter(Boolean).slice(0, 20) : [],
    shortAnswer,
    detailAnswer: str(item.detailAnswer, 4000),
    difficulty: str(item.difficulty, 10) || '보통',
    relatedIds: Array.isArray(item.relatedIds) ? item.relatedIds.filter(r => SAFE_ID_RE.test(r || '')).slice(0, 6) : [],
    source: str(item.source, 200) || '교사 등록 자료',
    verifiedDate: /^\d{4}-\d{2}-\d{2}$/.test(item.verifiedDate || '') ? item.verifiedDate : new Date().toISOString().slice(0, 10),
    verified: item.verified !== false
  };
}
function sanitizeQuiz(item) {
  if (!item || typeof item !== 'object') return null;
  const type = item.type === 'ox' ? 'ox' : 'mcq';
  const options = type === 'ox'
    ? ['O (맞다)', 'X (틀리다)']
    : (Array.isArray(item.options) ? item.options.map(o => str(o, 300).trim()).filter(Boolean).slice(0, 6) : []);
  const answerIndex = Number(item.answerIndex);
  const question = str(item.question, 400).trim();
  if (!question || options.length < 2 || !Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex >= options.length) return null;
  return {
    id: SAFE_ID_RE.test(item.id || '') ? item.id : makeId('QZ-T'),
    type,
    quizCategory: str(item.quizCategory, 40) || '종목별 경기 규칙 퀴즈',
    sportId: SAFE_ID_RE.test(item.sportId || '') ? item.sportId : 'general',
    sport: str(item.sport, 60) || '공통',
    difficulty: ['쉬움', '보통', '어려움'].includes(item.difficulty) ? item.difficulty : '보통',
    question,
    options,
    answerIndex,
    explanation: str(item.explanation, 2000) || '교사 등록 해설',
    source: str(item.source, 200) || '교사 출제 문항',
    verifiedDate: /^\d{4}-\d{2}-\d{2}$/.test(item.verifiedDate || '') ? item.verifiedDate : new Date().toISOString().slice(0, 10),
    verified: item.verified !== false
  };
}
const sanitizeList = (arr, fn) => (Array.isArray(arr) ? arr.map(fn).filter(Boolean) : []);

function injectStaticIcons() {
  document.querySelectorAll('[data-icon]').forEach(el => {
    const key = el.dataset.icon;
    if (ICONS[key]) el.innerHTML = ICONS[key];
  });
}

function loadLocalData() {
  const keys = TEACHER_CONFIG.storageKeys;
  // 항목별로 따로 읽어 하나가 손상돼도 나머지는 유지 (손상된 값은 자동 삭제)
  const savedTheme = storeGet(keys.theme) === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);
  document.documentElement.setAttribute('data-whiteboard', String(storeGet(keys.whiteboard) === 'true'));

  const chat = storeGetJSON(keys.chatHistory, []);
  state.chatMessages = Array.isArray(chat) ? chat.filter(m => m && typeof m === 'object').slice(-40) : [];
  state.customQA = sanitizeList(storeGetJSON(keys.teacherCustomQA, []), sanitizeQA);
  state.customQuiz = sanitizeList(storeGetJSON(keys.teacherCustomQuiz, []), sanitizeQuiz);
  state.customVideos = sanitizeList(storeGetJSON(keys.teacherCustomVideos, []), sanitizeTeacherVideo);
  state.teacherSettings = sanitizeTeacherSettings(storeGetJSON(keys.teacherSettings, null));
  const wrong = storeGetJSON(keys.wrongNote, []);
  state.wrongQuizIds = Array.isArray(wrong) ? wrong.filter(id => typeof id === 'string') : [];
  const hist = storeGetJSON(keys.quizHistory, []);
  state.quizHistory = Array.isArray(hist) ? hist.filter(h => h && typeof h === 'object').slice(0, 20) : [];
  const studyObj = storeGetJSON(keys.studyProgress, {}) || {};
  state.completedLabIds = Array.isArray(studyObj.completedLabIds) ? studyObj.completedLabIds.filter(id => typeof id === 'string') : [];
  state.gameBestScores = studyObj.gameBestScores && typeof studyObj.gameBestScores === 'object' ? studyObj.gameBestScores : {};
}

function saveProgress() {
  storeSet(TEACHER_CONFIG.storageKeys.studyProgress, JSON.stringify({
    completedLabIds: state.completedLabIds,
    gameBestScores: state.gameBestScores
  }));
}

function rebuildMergedDatabases() {
  const qaMap = new Map(state.baseQaList.map(item => [item.id, item]));
  for (const custom of state.customQA) qaMap.set(custom.id, custom);
  state.qaList = [...qaMap.values()];

  const quizMap = new Map(state.baseQuizList.map(item => [item.id, item]));
  for (const cq of state.customQuiz) quizMap.set(cq.id, cq);
  state.quizList = [...quizMap.values()];

  state.searchEngine = new SportsSearchEngine({
    qaList: state.qaList,
    wikiList: state.wikiList,
    eventList: state.eventList,
    labList: state.labList,
    minScore: TEACHER_CONFIG.searchConfig.minConfidenceScore
  });

  const statsEl = document.getElementById('sidebarStatsText');
  if (statsEl) {
    statsEl.textContent = `수록 종목 ${state.wikiList.length}개 · 질의응답 ${state.qaList.length}건 · 퀴즈 ${state.quizList.length}문항`;
  }
}

function parseRouteFromHash() {
  const cleanHash = (location.hash || '').replace(/^#\/?/, '').trim();
  const liveMatch = cleanHash.match(/^(?:live=)?(\d{4,6})$/i);
  if (liveMatch) {
    state.quizViewTab = 'race';
    state.liveJoinPin = liveMatch[1];
    state.liveAutoJoin = true;
    state.quizSession = null;
    return 'quiz';
  }
  const raw = cleanHash.split(/[?:]/)[0].trim().toLowerCase();
  return VALID_ROUTES.has(raw) ? raw : null;
}

function showGlobalBanner(message, showRecoverBtn = false) {
  const banner = document.getElementById('globalAlertBanner');
  if (!banner) return;
  if (!message) {
    banner.classList.add('hidden');
    banner.innerHTML = '';
    return;
  }
  banner.innerHTML = `
    <span>${escapeHtml(message)}</span>
    <div class="btn-row">
      ${showRecoverBtn ? `<button type="button" class="btn btn-primary btn-sm" id="globalRecoverBtn">화면 복구</button>` : ''}
      <button type="button" class="btn btn-outline btn-sm" id="globalDismissBannerBtn">닫기</button>
    </div>
  `;
  banner.classList.remove('hidden');
  const recBtn = banner.querySelector('#globalRecoverBtn');
  if (recBtn) {
    recBtn.onclick = () => {
      banner.classList.add('hidden');
      const overlay = document.getElementById('fullscreenQuizOverlay');
      if (overlay) { overlay.innerHTML = ''; overlay.classList.add('hidden'); }
      activeModalCloser = null;
      navigateTo(state.route || 'home', { fromHistory: true });
    };
  }
  const closeBtn = banner.querySelector('#globalDismissBannerBtn');
  if (closeBtn) closeBtn.onclick = () => banner.classList.add('hidden');
}

function setupGlobalSafetyAndNetworkHandlers() {
  // 모달 열림/닫힘 히스토리 스택 보호 (브라우저·태블릿 뒤로가기 시 앱 이탈 대신 모달만 닫기)
  window.__PE_AI_REGISTER_MODAL_CLOSE__ = (closerFn) => {
    activeModalCloser = closerFn;
    try {
      history.pushState({ peModal: true, route: state.route }, '', location.hash || `#${state.route}`);
      activeModalPushedHistory = true;
    } catch (_) {
      activeModalPushedHistory = false;
    }
  };
  window.__PE_AI_CLEAR_MODAL_CLOSE__ = (fromPopState = false) => {
    activeModalCloser = null;
    if (!fromPopState && activeModalPushedHistory && history.state?.peModal) {
      activeModalPushedHistory = false;
      suppressNextPopState = true;
      try { history.back(); } catch (_) { suppressNextPopState = false; }
    } else {
      activeModalPushedHistory = false;
    }
  };
  window.__PE_AI_OPEN_MOTION_PRESET__ = (preset) => {
    state.mediaPreset = preset || 'warmup';
    navigateTo('media');
  };

  window.addEventListener('error', (ev) => {
    console.error('전역 런타임 오류 감지:', ev.error || ev.message);
    showGlobalBanner('일시적인 화면 오류가 감지되었습니다. [화면 복구]를 누르면 학습 기록을 유지한 채 안전하게 다시 불러옵니다.', true);
  });

  window.addEventListener('unhandledrejection', (ev) => {
    console.error('미처리 비동기 오류 감지:', ev.reason);
    showGlobalBanner('데이터 처리 중 일시적인 오류가 발생했습니다. [화면 복구]를 눌러 계속 진행하세요.', true);
  });

  const syncOfflineBanner = () => {
    if (navigator.onLine === false) {
      showGlobalBanner('현재 오프라인 상태입니다 — 백과·스포츠톡·퀴즈·게임·오프라인 모션 시범기는 인터넷 없이 모두 정상 작동합니다.', false);
    } else {
      const banner = document.getElementById('globalAlertBanner');
      if (banner && banner.textContent.includes('오프라인 상태')) showGlobalBanner('');
    }
  };
  window.addEventListener('offline', syncOfflineBanner);
  window.addEventListener('online', syncOfflineBanner);
  syncOfflineBanner();
}

async function initApp() {
  window.__PE_AI_APP_STARTED__ = true;
  setupGlobalSafetyAndNetworkHandlers();
  injectStaticIcons();
  loadLocalData();
  updateHeaderToggleLabels();

  let wikiRes, eventRes, labRes, qaRes, quizRes, videoRes;
  try {
    if (window.__PE_AI_PRELOADED_DATA__) {
      ({ wikiRes, eventRes, labRes, qaRes, quizRes, videoRes } = window.__PE_AI_PRELOADED_DATA__);
      videoRes = videoRes || [];
    } else {
      const getJSON = (url) => fetch(url).then(r => {
        if (!r.ok) throw new Error(`${url} (${r.status})`);
        return r.json();
      });
      [wikiRes, eventRes, labRes, qaRes, quizRes, videoRes] = await Promise.all([
        getJSON('./data/sports-wiki.json'),
        getJSON('./data/sports-events.json'),
        getJSON('./data/sports-lab.json'),
        getJSON('./data/qa-database.json'),
        getJSON('./data/quiz-bank.json'),
        getJSON('./data/videos.json')
      ]);
    }
  } catch (err) {
    console.error('학습 자료 불러오기 실패:', err);
    const isFile = location.protocol === 'file:';
    document.getElementById('appMain').innerHTML = `
      <div class="panel-card center-box">
        <h2>학습 자료를 불러오지 못했습니다</h2>
        <p class="muted-text mt-xs">${isFile
          ? 'index.html을 파일로 바로 열면 브라우저 보안 정책 때문에 자료를 읽을 수 없습니다. 같은 폴더의 <strong>PE_AI_SPORTS_TALK_단독실행용.html</strong>을 열거나, 배포된 웹 주소로 접속해 주세요.'
          : '인터넷 연결을 확인한 뒤 새로고침해 주세요. 문제가 계속되면 담당 선생님께 알려 주세요.'}</p>
        <button class="btn btn-primary mt-md" onclick="location.reload()">다시 시도</button>
      </div>
    `;
    return;
  }

  state.wikiList = wikiRes;
  // 위키 목록이 있어야 종목 ID를 검증할 수 있으므로 여기서 한 번 더 정리
  state.teacherSettings = sanitizeTeacherSettings(state.teacherSettings);
  state.eventList = eventRes;
  state.labList = labRes;
  state.videoList = Array.isArray(videoRes) ? videoRes : [];
  setClassroomVideoCatalog(state.videoList);
  state.baseQaList = qaRes;
  state.baseQuizList = quizRes;

  rebuildMergedDatabases();

  if (state.chatMessages.length === 0) {
    state.chatMessages.push({
      role: 'bot',
      type: 'welcome',
      text: '종목별 규칙, 반칙 판정 기준, 수행평가 기본기, PAPS 측정 요령을 질문해 보세요.',
      suggestions: [
        '축구에서 오프사이드가 뭐야?',
        '농구에서 트래블링은 어떤 반칙이야?',
        '피클볼은 어떻게 하는 거야?',
        '츄크볼과 핸드볼의 차이는 뭐야?',
        '운동하기 전에 준비운동을 왜 해야 해?'
      ]
    });
  }

  bindGlobalEvents();
  const initialRoute = parseRouteFromHash() || 'home';
  const initialHash = (initialRoute === 'quiz' && state.liveJoinPin) ? `#${state.liveJoinPin}` : `#${initialRoute}`;
  try {
    history.replaceState({ route: initialRoute }, '', initialHash);
  } catch (_) { /* file: 등 무시 */ }
  navigateTo(initialRoute, { fromHistory: true });

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

function updateHeaderToggleLabels() {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const isWb = document.documentElement.getAttribute('data-whiteboard') === 'true';
  const themeBtn = document.getElementById('themeToggleBtn');
  const wbBtn = document.getElementById('whiteboardToggleBtn');
  if (themeBtn) themeBtn.innerHTML = `${isDark ? ICONS.sun : ICONS.moon} <span>${isDark ? '라이트' : '다크'}</span>`;
  if (wbBtn) wbBtn.innerHTML = `${ICONS.monitor} <span>${isWb ? '칠판 켜짐' : '전자칠판'}</span>`;
}

// 검색 자동완성 연결 유틸리티
function attachSearchAutocomplete(inputEl, listEl) {
  if (!inputEl || !listEl) return;

  inputEl.addEventListener('input', () => {
    const kw = inputEl.value.trim().toLowerCase();
    if (!kw) {
      listEl.classList.add('hidden');
      listEl.innerHTML = '';
      return;
    }

    const wikiHits = state.wikiList
      .filter(w => w.name.toLowerCase().includes(kw) || w.englishName.toLowerCase().includes(kw))
      .slice(0, 2);

    const qaHits = state.qaList
      .filter(q => q.question.toLowerCase().includes(kw) || (q.keywords || []).some(k => k.toLowerCase().includes(kw)))
      .slice(0, 5);

    if (!wikiHits.length && !qaHits.length) {
      listEl.classList.add('hidden');
      return;
    }

    listEl.innerHTML = [
      ...wikiHits.map(w => `
        <button type="button" class="autocomplete-item" data-ac-wiki="${w.id}">
          <span><strong>${escapeHtml(w.name)}</strong> — ${escapeHtml(w.group)} 백과사전</span>
          <span class="pill-badge">백과</span>
        </button>
      `),
      ...qaHits.map(q => `
        <button type="button" class="autocomplete-item" data-ac-ask="${escapeHtml(q.question)}">
          <span>${escapeHtml(q.question)}</span>
          <span class="tag-chip">${escapeHtml(q.sport)}</span>
        </button>
      `)
    ].join('');

    listEl.classList.remove('hidden');

    listEl.querySelectorAll('[data-ac-wiki]').forEach(btn => {
      btn.onclick = () => {
        listEl.classList.add('hidden');
        inputEl.value = '';
        state.selectedWikiId = btn.dataset.acWiki;
        navigateTo('wiki');
      };
    });

    listEl.querySelectorAll('[data-ac-ask]').forEach(btn => {
      btn.onclick = () => {
        listEl.classList.add('hidden');
        inputEl.value = '';
        askChatbotAndOpen(btn.dataset.acAsk);
      };
    });
  });

  // 바깥 클릭 시 닫기는 bindGlobalEvents에서 한 번만 등록 (화면을 그릴 때마다 리스너가 쌓이던 문제 수정)
}

function bindGlobalEvents() {
  document.getElementById('brandHomeTrigger').onclick = () => navigateTo('home');

  document.querySelectorAll('#pcSidebarNav [data-route], #mobileBottomNav [data-route], #wbTopNav [data-route]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.selectedWikiId = null;
      navigateTo(btn.dataset.route);
    });
  });

  const drawer = document.getElementById('mobileDrawer');
  const closeMobileDrawer = (fromPopState = false) => {
    if (drawer.classList.contains('hidden')) return;
    drawer.classList.add('hidden');
    window.__PE_AI_CLEAR_MODAL_CLOSE__?.(fromPopState);
  };
  document.getElementById('mobileMoreBtn').onclick = () => {
    drawer.classList.remove('hidden');
    window.__PE_AI_REGISTER_MODAL_CLOSE__?.(() => closeMobileDrawer(true));
  };
  document.getElementById('closeDrawerBtn').onclick = () => closeMobileDrawer(false);
  drawer.addEventListener('click', (e) => {
    if (e.target === drawer) closeMobileDrawer(false);
  });
  document.querySelectorAll('[data-drawer-route]').forEach(btn => {
    btn.onclick = () => {
      closeMobileDrawer(false);
      navigateTo(btn.dataset.drawerRoute);
    };
  });

  // 브라우저·태블릿 뒤로가기(popstate / hashchange) 처리: 모달이 열려 있으면 모달만 닫고, 아니면 이전 탭으로 이동
  window.addEventListener('popstate', () => {
    if (suppressNextPopState) {
      suppressNextPopState = false;
      return;
    }
    if (typeof activeModalCloser === 'function') {
      const closer = activeModalCloser;
      activeModalCloser = null;
      activeModalPushedHistory = false;
      closer();
      return;
    }
    const overlay = document.getElementById('fullscreenQuizOverlay');
    if (overlay && !overlay.classList.contains('hidden')) {
      overlay.innerHTML = '';
      overlay.classList.add('hidden');
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      return;
    }
    if (drawer && !drawer.classList.contains('hidden')) {
      drawer.classList.add('hidden');
      return;
    }
    const targetRoute = parseRouteFromHash() || 'home';
    if (targetRoute !== state.route) {
      navigateTo(targetRoute, { fromHistory: true });
    }
  });

  window.addEventListener('hashchange', () => {
    if (activeModalCloser) return;
    const prevPin = state.liveJoinPin;
    const targetRoute = parseRouteFromHash();
    if (targetRoute && (targetRoute !== state.route || (targetRoute === 'quiz' && state.liveJoinPin && state.liveJoinPin !== prevPin))) {
      navigateTo(targetRoute, { fromHistory: true });
    }
  });

  document.addEventListener('click', (e) => {
    document.querySelectorAll('.autocomplete-list:not(.hidden)').forEach(list => {
      const wrap = list.closest('.autocomplete-wrap') || list.parentElement;
      if (!wrap.contains(e.target)) list.classList.add('hidden');
    });
  });

  const globalInput = document.getElementById('globalSearchInput');
  const globalAc = document.getElementById('headerAutocomplete');
  attachSearchAutocomplete(globalInput, globalAc);

  document.getElementById('globalSearchForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = globalInput.value.trim();
    if (!q) return;
    globalInput.value = '';
    globalAc.classList.add('hidden');
    askChatbotAndOpen(q);
  });

  document.getElementById('themeToggleBtn').onclick = () => {
    const cur = document.documentElement.getAttribute('data-theme');
    const next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    storeSet(TEACHER_CONFIG.storageKeys.theme, next);
    updateHeaderToggleLabels();
  };

  document.getElementById('whiteboardToggleBtn').onclick = () => {
    const cur = document.documentElement.getAttribute('data-whiteboard') === 'true';
    document.documentElement.setAttribute('data-whiteboard', String(!cur));
    storeSet(TEACHER_CONFIG.storageKeys.whiteboard, String(!cur));
    updateHeaderToggleLabels();
  };

  // '/' 단축키로 상단 통합 검색창 즉시 포커스
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
      e.preventDefault();
      globalInput?.focus();
    }
  });
}

function navigateTo(route, options = {}) {
  const safeRoute = VALID_ROUTES.has(route) ? route : 'home';
  if (state.quizSession?.timerId) {
    clearInterval(state.quizSession.timerId);
    state.quizSession.timerId = null;
  }
  // 게임·모션 시범기·실시간 퀴즈 소켓은 메뉴를 떠나면 정리 (전광판 타이머는 수업 중 다른 메뉴를 봐도 계속 진행)
  stopActiveGame();
  stopActiveMedia();
  stopActiveLiveQuiz();
  const prevRoute = state.route;
  state.route = safeRoute;

  const desiredHash = (safeRoute === 'quiz' && state.liveJoinPin) ? `#${state.liveJoinPin}` : `#${safeRoute}`;
  if (!options.fromHistory && (location.hash !== desiredHash || prevRoute !== safeRoute)) {
    try {
      history.pushState({ route: safeRoute }, '', desiredHash);
    } catch (_) {
      location.hash = desiredHash.slice(1);
    }
  }

  document.querySelectorAll('[data-route]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.route === safeRoute);
  });

  const main = document.getElementById('appMain');
  window.scrollTo({ top: 0, behavior: 'instant' });

  switch (safeRoute) {
    case 'home': renderHome(main); break;
    case 'talk': renderTalk(main); break;
    case 'wiki': renderWiki(main); break;
    case 'event': renderEvents(main); break;
    case 'quiz': renderQuiz(main); break;
    case 'lab': renderLab(main); break;
    case 'media':
      renderClassroomMedia(main, {
        wikiList: state.wikiList,
        videoCatalog: state.videoList,
        customVideos: state.customVideos,
        initialPreset: state.mediaPreset || 'warmup',
        filterSportId: state.mediaFilterSportId || 'all',
        onAddVideo: (vid) => {
          state.customVideos.unshift(vid);
          storeSet(TEACHER_CONFIG.storageKeys.teacherCustomVideos, JSON.stringify(state.customVideos));
        },
        onDeleteVideo: (vidId) => {
          state.customVideos = state.customVideos.filter(v => v.id !== vidId);
          storeSet(TEACHER_CONFIG.storageKeys.teacherCustomVideos, JSON.stringify(state.customVideos));
        }
      });
      break;
    case 'game':
      renderGamesHub(main, {
        quizList: state.quizList,
        bestScores: state.gameBestScores,
        onRecordScore: (gameKey, val) => {
          if (typeof val === 'string') {
            state.gameBestScores[gameKey] = val;
          } else if (gameKey === 'matching' || gameKey === 'hurdlesprint') {
            const prev = state.gameBestScores[gameKey];
            if (!prev || val < prev) state.gameBestScores[gameKey] = val;
          } else {
            state.gameBestScores[gameKey] = Math.max(state.gameBestScores[gameKey] || 0, val);
          }
          saveProgress();
        }
      });
      break;
    case 'teacher': renderTeacherMode(main); break;
    default: renderHome(main);
  }
}

function askChatbotAndOpen(questionText) {
  processUserChatQuestion(questionText);
  navigateTo('talk');
}

// ============================================================================
// ① 홈 화면 (마케팅 히어로·중복 메뉴 카드 제거 -> 즉시 탐색 가능한 2단 워크스페이스)
// ============================================================================
function renderHome(container) {
  const now = new Date();
  const daySeed = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000) + now.getFullYear();
  const dailyTipQA = state.qaList[(daySeed * 7) % state.qaList.length];
  const dailyQuiz = prepareQuizQuestion(state.quizList[(daySeed * 11) % state.quizList.length]);

  const featuredIds = state.teacherSettings?.featuredClassSports || TEACHER_CONFIG.featuredClassSports;
  const featuredSports = featuredIds.map(id => state.wikiList.find(w => w.id === id)).filter(Boolean);
  const previewEvents = state.eventList.slice(0, 5);

  const quickQueries = [
    { label: '축구 오프사이드', q: '축구에서 오프사이드가 뭐야?' },
    { label: '농구 트래블링', q: '농구에서 트래블링은 어떤 반칙이야?' },
    { label: '배구 경기 인원', q: '배구는 몇 명이서 해?' },
    { label: '피클볼 규칙', q: '피클볼은 어떻게 하는 거야?' },
    { label: '츄크볼·핸드볼 차이', q: '츄크볼과 핸드볼의 차이는 뭐야?' },
    { label: '준비운동 이유', q: '운동하기 전에 준비운동을 왜 해야 해?' },
    { label: '왕복오래달리기 요령', q: 'PAPS 왕복오래달리기 잘 뛰는 요령이 있어?' }
  ];

  container.innerHTML = `
    <div class="notice-strip">
      <div style="display:flex;align-items:center;">
        <span class="notice-dot"></span>
        <span>${escapeHtml(state.teacherSettings?.classNotice || TEACHER_CONFIG.classNotice)}</span>
      </div>
      <div class="btn-row">
        <form id="homeQuickJoinForm" class="btn-row" style="gap:4px;">
          <input
            type="text"
            id="homeQuickPinInput"
            class="search-input"
            inputmode="numeric"
            maxlength="6"
            placeholder="방 번호 4자리"
            aria-label="실시간 퀴즈 방 번호 4자리 입력"
            style="width:120px;padding:5px 8px;font-weight:700;text-align:center;"
          />
          <button type="submit" class="btn btn-primary btn-sm">퀴즈 입장</button>
        </form>
        <button type="button" class="btn btn-outline btn-sm" id="homeOpenLiveRaceBtn">선생님 방 열기</button>
        <button type="button" class="btn btn-outline btn-sm" id="homeOpenScoreboardBtn">경기 전광판</button>
        <button type="button" class="btn btn-outline btn-sm" data-goto="media">모션 시범기</button>
      </div>
    </div>

    <div class="toolbar-bar">
      <div class="btn-row" style="flex:1;">
        <span class="muted-text" style="font-size:0.78rem;font-weight:600;margin-right:4px;">자주 찾는 질문</span>
        ${quickQueries.map(item => `<button type="button" class="prompt-chip" data-ask="${escapeHtml(item.q)}">${escapeHtml(item.label)}</button>`).join('')}
      </div>
      <button type="button" class="btn btn-primary btn-sm" data-goto="talk">질문 입력</button>
    </div>

    <div class="split-workspace equal-2">
      <!-- 좌측 열: 학기 수업 종목 리스트 & 주요 대회 -->
      <div class="form-grid">
        <section>
          <div class="section-header">
            <h2>학기 수업 종목</h2>
            <button type="button" class="btn btn-outline btn-sm" data-goto="wiki">전체 ${state.wikiList.length}종목</button>
          </div>
          <div class="row-list">
            ${featuredSports.map(s => `
              <div class="row-item clickable" data-open-wiki="${s.id}">
                <div class="row-main">
                  <div class="row-title">
                    <span>${escapeHtml(s.name)}</span>
                    <span class="pill-badge">${escapeHtml(s.group.replace(' 스포츠', ''))}</span>
                  </div>
                  <div class="row-sub">${escapeHtml(s.players.split(',')[0])} · ${escapeHtml(s.duration.split(',')[0])}</div>
                </div>
                <div class="row-right">
                  <button type="button" class="btn btn-outline btn-sm" data-home-sport-quiz="${s.id}">퀴즈</button>
                </div>
              </div>
            `).join('')}
          </div>
        </section>

        <section>
          <div class="section-header">
            <h2>주요 스포츠 대회</h2>
            <button type="button" class="btn btn-outline btn-sm" data-goto="event">전체 ${state.eventList.length}개</button>
          </div>
          <div class="row-list">
            ${previewEvents.map(ev => `
              <div class="row-item clickable" data-open-event="${ev.id}">
                <div class="row-main">
                  <div class="row-title"><span>${escapeHtml(ev.name)}</span></div>
                  <div class="row-sub">${escapeHtml(ev.nextEvent)}</div>
                </div>
                <div class="row-right">
                  <span class="pill-badge">${escapeHtml(ev.cycle.split('(')[0].trim())}</span>
                </div>
              </div>
            `).join('')}
          </div>
        </section>
      </div>

      <!-- 우측 열: 오늘의 확인 문제 & 오늘의 규칙 요약 -->
      <div class="form-grid">
        <section class="panel-card" id="homeDailyQuizBox">
          <div class="panel-head">
            <h3>오늘의 확인 문제</h3>
            <span class="pill-badge">${escapeHtml(dailyQuiz.sport)} · ${escapeHtml(dailyQuiz.difficulty)}</span>
          </div>
          <p style="font-weight:600;font-size:0.95rem;">${escapeHtml(dailyQuiz.question)}</p>
          <div class="option-grid mt-sm">
            ${dailyQuiz.options.map((opt, idx) => `
              <button type="button" class="quiz-option-btn" data-daily-idx="${idx}">${escapeHtml(opt)}</button>
            `).join('')}
          </div>
          <div id="homeDailyQuizResult" class="mt-xs"></div>
        </section>

        <section class="panel-card">
          <div class="panel-head">
            <h3>오늘의 규칙 요약</h3>
            <span class="pill-badge">${escapeHtml(dailyTipQA.sport)}</span>
          </div>
          <strong style="font-size:0.94rem;display:block;">${escapeHtml(dailyTipQA.question)}</strong>
          <p class="mt-xs" style="font-size:0.89rem;color:var(--text-secondary);">${formatRichText(dailyTipQA.shortAnswer)}</p>
          <div class="btn-row mt-sm">
            <button type="button" class="btn btn-outline btn-sm" data-ask="${escapeHtml(dailyTipQA.question)}">상세 설명</button>
            <button type="button" class="btn btn-outline btn-sm" data-goto="game">실기 · 판정 게임</button>
          </div>
        </section>
      </div>
    </div>
  `;

  container.querySelector('#homeQuickJoinForm').onsubmit = (e) => {
    e.preventDefault();
    const pinVal = container.querySelector('#homeQuickPinInput').value.replace(/\D/g, '');
    if (pinVal.length < 4 || pinVal.length > 6) {
      alert('칠판에 안내된 4자리 방 번호(예: 1001)를 입력해 주세요.');
      container.querySelector('#homeQuickPinInput').focus();
      return;
    }
    state.quizSession = null;
    state.quizViewTab = 'race';
    state.liveJoinPin = pinVal;
    state.liveAutoJoin = true;
    navigateTo('quiz');
  };

  container.querySelector('#homeOpenLiveRaceBtn').onclick = () => {
    state.quizSession = null;
    state.quizViewTab = 'race';
    state.liveJoinPin = '';
    state.liveAutoJoin = false;
    navigateTo('quiz');
  };

  container.querySelector('#homeOpenScoreboardBtn').onclick = () => {
    state.teacherTab = 'scoreboard';
    navigateTo('teacher');
  };

  container.querySelectorAll('[data-ask]').forEach(btn => {
    btn.onclick = () => askChatbotAndOpen(btn.dataset.ask);
  });

  container.querySelectorAll('[data-goto]').forEach(el => {
    el.onclick = () => navigateTo(el.dataset.goto);
  });

  container.querySelectorAll('[data-home-sport-quiz]').forEach(btn => {
    btn.onclick = (e) => {
      e.stopPropagation();
      startCustomSportQuiz(btn.dataset.homeSportQuiz);
    };
  });

  container.querySelectorAll('[data-open-wiki]').forEach(el => {
    el.onclick = () => {
      state.selectedWikiId = el.dataset.openWiki;
      navigateTo('wiki');
    };
  });

  container.querySelectorAll('[data-open-event]').forEach(el => {
    el.onclick = () => {
      state.selectedEventId = el.dataset.openEvent;
      navigateTo('event');
    };
  });

  container.querySelectorAll('[data-daily-idx]').forEach(btn => {
    btn.onclick = () => {
      container.querySelectorAll('[data-daily-idx]').forEach(b => (b.disabled = true));
      const idx = Number(btn.dataset.dailyIdx);
      const ok = idx === dailyQuiz.answerIndex;
      btn.classList.add(ok ? 'correct' : 'wrong');
      if (!ok) {
        const rightBtn = container.querySelector(`[data-daily-idx="${dailyQuiz.answerIndex}"]`);
        if (rightBtn) rightBtn.classList.add('correct');
      }
      container.querySelector('#homeDailyQuizResult').innerHTML = `
        <div class="feedback-banner ${ok ? 'is-correct' : 'is-wrong'} mt-xs">
          <strong>${ok ? '정답' : '오답'}</strong> — ${escapeHtml(dailyQuiz.explanation)}
        </div>
      `;
    };
  });
}

// ============================================================================
// ② 스포츠 톡 — 지식 검색형 챗봇
// ============================================================================
function processUserChatQuestion(rawText) {
  const cleanUserText = rawText.trim();
  if (!cleanUserText) return;

  const result = state.searchEngine.search(cleanUserText);

  const safeDisplayUserText = result.status === 'safety_blocked' && result.safetyAlert.type === 'privacy_warning'
    ? '[개인정보 보호를 위해 입력 내용이 가려졌습니다]'
    : cleanUserText;

  state.chatMessages.push({ role: 'user', text: safeDisplayUserText });

  if (result.status === 'safety_blocked') {
    state.chatMessages.push({
      role: 'bot',
      type: 'safety',
      title: result.safetyAlert.title,
      text: result.safetyAlert.message
    });
  } else if (result.status === 'not_found' || !result.bestMatch) {
    state.chatMessages.push({
      role: 'bot',
      type: 'not_found',
      text: '등록된 체육 자료에서 알맞은 답을 찾지 못했습니다. 종목 이름과 궁금한 점을 함께 적어 보세요. (예: "배구 리베로 규칙")',
      related: (result.relatedMatches || []).length
        ? result.relatedMatches.map(r => r.question)
        : ['축구에서 오프사이드가 뭐야?', '배구는 몇 명이서 해?', '운동하기 전에 준비운동을 왜 해야 해?'],
      wikiId: result.wikiShortcut?.id || null,
      wikiName: result.wikiShortcut?.name || null
    });
  } else if (result.status === 'ambiguous_sport') {
    state.chatMessages.push({
      role: 'bot',
      type: 'ambiguous',
      text: '종목마다 경기 인원과 코트 규격이 다릅니다. 확인하려는 종목을 선택해 주세요.',
      sportChoices: [
        '축구는 한 팀에 몇 명이 뛰어?',
        '풋살은 몇 명이서 경기해?',
        '농구 경기 인원은 몇 명이야?',
        '배구는 몇 명이서 해?',
        '피클볼은 어떻게 하는 거야?',
        '킨볼은 왜 세 팀이 동시에 경기하고 점수는 어떻게 올라가?'
      ]
    });
  } else {
    const doc = result.bestMatch;
    state.chatMessages.push({
      role: 'bot',
      type: 'answer',
      wasTypoCorrected: result.queryInfo.wasTypoCorrected,
      keywords: result.queryInfo.correctedTokens || [],
      qaId: doc.id,
      sport: doc.sport,
      sportId: doc.sportId,
      matchedQuestion: doc.question,
      shortAnswer: doc.shortAnswer,
      detailAnswer: doc.detailAnswer,
      source: doc.source,
      verifiedDate: doc.verifiedDate,
      related: (result.relatedMatches || []).map(r => r.question),
      wikiName: result.wikiShortcut?.name || null
    });
  }

  state.chatMessages = state.chatMessages.slice(-40);
  storeSet(TEACHER_CONFIG.storageKeys.chatHistory, JSON.stringify(state.chatMessages));
}

function renderTalk(container) {
  container.innerHTML = `
    <div class="chat-container">
      <div class="chat-notice-bar">
        <span>공인 경기규칙과 체육 교과 자료 기반 검색 서비스입니다. (이름·연락처 등 개인정보는 입력하지 마세요)</span>
        <button class="btn btn-sm btn-outline" id="clearChatBtn">대화 비우기</button>
      </div>

      <div class="chat-messages" id="chatMessagesBox" aria-live="polite">
        ${state.chatMessages.map(renderChatMessageHTML).join('')}
      </div>

      <form class="chat-input-bar" id="chatInputForm">
        <input
          type="text"
          id="chatInputField"
          class="search-input"
          placeholder="궁금한 체육 규칙이나 운동 방법을 입력하세요"
          aria-label="질문 입력창"
          autocomplete="off"
        />
        <button type="submit" class="btn btn-primary">질문</button>
      </form>
    </div>
  `;

  const msgBox = container.querySelector('#chatMessagesBox');
  msgBox.scrollTop = msgBox.scrollHeight;

  const inputField = container.querySelector('#chatInputField');
  if (window.matchMedia && window.matchMedia('(pointer: fine)').matches) inputField.focus();

  container.querySelector('#chatInputForm').onsubmit = (e) => {
    e.preventDefault();
    const val = inputField.value.trim();
    if (!val) return;
    inputField.value = '';
    processUserChatQuestion(val);
    renderTalk(container);
  };

  container.querySelector('#clearChatBtn').onclick = () => {
    state.chatMessages = [{
      role: 'bot',
      type: 'welcome',
      text: '대화 내역을 비웠습니다. 궁금한 내용을 입력하거나 예시 질문을 눌러보세요.',
      suggestions: [
        '축구에서 오프사이드가 뭐야?',
        '배구는 몇 명이서 해?',
        '피클볼은 어떻게 하는 거야?',
        '수영 개인혼영이랑 혼계영 순서 차이',
        '체력을 기르려면 어떤 운동을 해야 해?'
      ]
    }];
    storeSet(TEACHER_CONFIG.storageKeys.chatHistory, JSON.stringify(state.chatMessages));
    renderTalk(container);
  };

  container.querySelectorAll('[data-chat-ask]').forEach(btn => {
    btn.onclick = () => {
      processUserChatQuestion(btn.dataset.chatAsk);
      renderTalk(container);
    };
  });

  container.querySelectorAll('[data-chat-wiki]').forEach(btn => {
    btn.onclick = () => {
      state.selectedWikiId = btn.dataset.chatWiki;
      navigateTo('wiki');
    };
  });

  container.querySelectorAll('[data-chat-quiz]').forEach(btn => {
    btn.onclick = () => startCustomSportQuiz(btn.dataset.chatQuiz);
  });
}

function renderChatMessageHTML(msg) {
  if (msg.role === 'user') {
    return `
      <div class="msg-row user">
        <div class="msg-avatar">질문</div>
        <div class="msg-bubble">${escapeHtml(msg.text)}</div>
      </div>
    `;
  }

  if (msg.type === 'welcome') {
    return `
      <div class="msg-row bot">
        <div class="msg-avatar">ST</div>
        <div class="msg-bubble">
          <div>${formatRichText(msg.text)}</div>
          <div class="chip-row mt-sm">
            ${(msg.suggestions || []).map(s => `<button class="prompt-chip surface" data-chat-ask="${escapeHtml(s)}">${escapeHtml(s)}</button>`).join('')}
          </div>
        </div>
      </div>
    `;
  }

  if (msg.type === 'safety') {
    return `
      <div class="msg-row bot">
        <div class="msg-avatar">안내</div>
        <div class="msg-bubble">
          <strong class="text-accent">${escapeHtml(msg.title)}</strong>
          <div class="mt-xs">${formatRichText(msg.text)}</div>
        </div>
      </div>
    `;
  }

  if (msg.type === 'ambiguous') {
    return `
      <div class="msg-row bot">
        <div class="msg-avatar">ST</div>
        <div class="msg-bubble">
          <div>${formatRichText(msg.text)}</div>
          <div class="chip-row mt-sm">
            ${msg.sportChoices.map(s => `<button class="prompt-chip surface" data-chat-ask="${escapeHtml(s)}">${escapeHtml(s)}</button>`).join('')}
          </div>
        </div>
      </div>
    `;
  }

  if (msg.type === 'not_found') {
    return `
      <div class="msg-row bot">
        <div class="msg-avatar">ST</div>
        <div class="msg-bubble">
          <div>${formatRichText(msg.text)}</div>
          <div class="source-meta-bar">
            <span>참고: 대한체육회(sports.or.kr) 및 종목별 경기단체 규정집</span>
          </div>
          ${msg.wikiId ? `<div class="btn-row mt-sm"><button class="btn btn-sm btn-outline" data-chat-wiki="${escapeHtml(msg.wikiId)}">${escapeHtml(msg.wikiName)} 백과 보기</button></div>` : ''}
          ${msg.related?.length ? `
            <div class="mt-sm">
              <strong style="font-size:0.83rem;">연관 질문</strong>
              <div class="chip-row mt-xs">
                ${msg.related.map(r => `<button class="prompt-chip surface" data-chat-ask="${escapeHtml(r)}">${escapeHtml(r)}</button>`).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  return `
    <div class="msg-row bot">
      <div class="msg-avatar">ST</div>
      <div class="msg-bubble">
        <div class="flex-between mb-sm">
          <span class="tag-chip">${escapeHtml(msg.sport)} · ${escapeHtml(msg.matchedQuestion)}</span>
          ${msg.wasTypoCorrected ? `<span class="pill-badge">오타 자동 보정</span>` : ''}
        </div>
        <div>${formatRichText(msg.shortAnswer)}</div>
        ${msg.detailAnswer ? `<div class="answer-detail-box">${formatRichText(msg.detailAnswer)}</div>` : ''}

        <div class="source-meta-bar">
          <span>출처: ${escapeHtml(msg.source)}</span>
          <span>· 자료 기준일: ${escapeHtml(msg.verifiedDate)}</span>
        </div>

        <div class="btn-row mt-sm">
          ${msg.wikiName ? `<button class="btn btn-sm btn-outline" data-chat-wiki="${escapeHtml(msg.sportId)}">${escapeHtml(msg.wikiName)} 백과 보기</button>` : ''}
          ${msg.sportId && msg.sportId !== 'event' ? `<button class="btn btn-sm btn-outline" data-chat-quiz="${escapeHtml(msg.sportId)}">관련 퀴즈 풀기</button>` : ''}
        </div>

        ${msg.related?.length ? `
          <div class="mt-sm">
            <span class="muted-text" style="font-size:0.79rem;font-weight:700;">함께 보면 좋은 질문</span>
            <div class="chip-row mt-xs">
              ${msg.related.map(r => `<button class="prompt-chip surface" data-chat-ask="${escapeHtml(r)}">${escapeHtml(r)}</button>`).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

// ============================================================================
// ③ 종목 백과 (29종목 — 좌측 목록 + 우측 상세 2단 워크스페이스, 이모지 배제)
// ============================================================================
function renderWiki(container) {
  const groups = ['전체', '구기 스포츠', '뉴스포츠', '기타 스포츠'];
  const getFiltered = () => state.wikiList.filter(s => {
    const matchGroup = state.wikiGroupFilter === '전체' || s.group === state.wikiGroupFilter;
    const kw = state.wikiSearchKeyword.trim().toLowerCase();
    const matchKw = !kw || s.name.toLowerCase().includes(kw) || s.englishName.toLowerCase().includes(kw) || s.summary.toLowerCase().includes(kw);
    return matchGroup && matchKw;
  });

  const initialFiltered = getFiltered();
  if (!state.selectedWikiId || !state.wikiList.some(w => w.id === state.selectedWikiId)) {
    state.selectedWikiId = (initialFiltered[0] || state.wikiList[0])?.id || null;
  }

  container.innerHTML = `
    <div class="section-header no-print">
      <h2>종목 백과</h2>
      <span class="pill-badge" id="wikiCountBadge">${initialFiltered.length} / ${state.wikiList.length}종목</span>
    </div>

    <div class="split-workspace">
      <aside class="master-pane no-print ${state.wikiMobileTocOpen ? 'is-open' : ''}" id="wikiMasterPane" aria-label="종목 목록">
        <button type="button" class="mobile-toc-toggle" id="wikiMobileTocBtn" aria-expanded="${state.wikiMobileTocOpen}">
          <span id="wikiMobileTocLabel">종목 선택</span>
          <span class="pill-badge" id="wikiMobileTocArrow">${state.wikiMobileTocOpen ? '목차 닫기' : '목차 열기'}</span>
        </button>
        <div class="master-pane-head">
          <input
            type="search"
            id="wikiFilterInput"
            class="search-input"
            placeholder="종목명 · 영문명 검색"
            value="${escapeHtml(state.wikiSearchKeyword)}"
          />
          <div class="chip-row" style="margin-top:0;">
            ${groups.map(g => `
              <button type="button" class="prompt-chip ${state.wikiGroupFilter === g ? 'active' : ''}" data-wiki-group="${g}">${g.replace(' 스포츠', '')}</button>
            `).join('')}
          </div>
        </div>
        <div class="master-list" id="wikiMasterList"></div>
      </aside>

      <div id="wikiDetailPane"></div>
    </div>
  `;

  const paneEl = container.querySelector('#wikiMasterPane');
  const tocBtn = container.querySelector('#wikiMobileTocBtn');
  const tocLabel = container.querySelector('#wikiMobileTocLabel');
  const tocArrow = container.querySelector('#wikiMobileTocArrow');
  const listEl = container.querySelector('#wikiMasterList');
  const detailEl = container.querySelector('#wikiDetailPane');
  const countEl = container.querySelector('#wikiCountBadge');

  const syncWikiTocBar = (sportName) => {
    paneEl.classList.toggle('is-open', state.wikiMobileTocOpen);
    tocBtn.setAttribute('aria-expanded', String(state.wikiMobileTocOpen));
    tocLabel.textContent = sportName ? `선택 종목: ${sportName}` : '종목 선택';
    tocArrow.textContent = state.wikiMobileTocOpen ? '목차 닫기' : '목차 변경';
  };

  tocBtn.onclick = () => {
    state.wikiMobileTocOpen = !state.wikiMobileTocOpen;
    const curSport = state.wikiList.find(w => w.id === state.selectedWikiId);
    syncWikiTocBar(curSport?.name || '');
  };

  const updateListAndDetail = (scrollDetailOnMobile = false) => {
    const filtered = getFiltered();
    countEl.textContent = `${filtered.length} / ${state.wikiList.length}종목`;

    if (filtered.length === 0) {
      syncWikiTocBar('검색 결과 없음');
      listEl.innerHTML = `<div class="empty-state" style="border:none;border-radius:0;">일치하는 종목이 없습니다.</div>`;
      detailEl.innerHTML = `
        <div class="empty-state">
          <p>검색 조건과 일치하는 종목이 없습니다.</p>
          <button type="button" class="btn btn-outline btn-sm mt-sm" id="resetWikiFilterBtn">필터 초기화</button>
        </div>
      `;
      detailEl.querySelector('#resetWikiFilterBtn').onclick = () => {
        state.wikiGroupFilter = '전체';
        state.wikiSearchKeyword = '';
        renderWiki(container);
      };
      return;
    }

    if (!filtered.some(w => w.id === state.selectedWikiId)) {
      state.selectedWikiId = filtered[0].id;
    }

    listEl.innerHTML = filtered.map(s => `
      <button type="button" class="master-item ${s.id === state.selectedWikiId ? 'active' : ''}" data-select-sport="${s.id}">
        <span>${escapeHtml(s.name)}</span>
        <span class="muted-text" style="font-size:0.74rem;">${escapeHtml(s.group.replace(' 스포츠', ''))}</span>
      </button>
    `).join('');

    listEl.querySelectorAll('[data-select-sport]').forEach(btn => {
      btn.onclick = () => {
        state.selectedWikiId = btn.dataset.selectSport;
        state.wikiMobileTocOpen = false;
        updateListAndDetail(true);
      };
    });

    const activeSport = state.wikiList.find(w => w.id === state.selectedWikiId) || filtered[0];
    syncWikiTocBar(activeSport.name);
    renderWikiDetail(detailEl, activeSport);
    if (scrollDetailOnMobile && window.innerWidth <= 920) {
      detailEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  container.querySelectorAll('[data-wiki-group]').forEach(btn => {
    btn.onclick = () => {
      state.wikiGroupFilter = btn.dataset.wikiGroup;
      container.querySelectorAll('[data-wiki-group]').forEach(b => b.classList.toggle('active', b.dataset.wikiGroup === state.wikiGroupFilter));
      updateListAndDetail(false);
    };
  });

  // 한글 자모 조합(IME)이 깨지지 않도록 전체 컨테이너를 다시 그리지 않고 목록만 갱신
  const filterInput = container.querySelector('#wikiFilterInput');
  filterInput.addEventListener('input', (e) => {
    state.wikiSearchKeyword = e.target.value;
    updateListAndDetail(false);
  });

  updateListAndDetail(false);
}

function renderWikiDetail(container, s) {
  const relatedQuizCount = state.quizList.filter(q => q.sportId === s.id).length;
  const sportVideos = getVideosForSport(s.id, state.customVideos);

  container.innerHTML = `
    <article class="panel-card">
      <div class="panel-head">
        <div>
          <div class="btn-row">
            <span class="pill-badge">${escapeHtml(s.group)}</span>
            <span class="muted-text" style="font-size:0.76rem;">출처: ${escapeHtml(s.source)} · 기준일 ${escapeHtml(s.verifiedDate)}</span>
          </div>
          <h2 class="mt-xs" style="font-size:1.25rem;">${escapeHtml(s.name)} <span class="muted-text" style="font-weight:500;font-size:0.95rem;">${escapeHtml(s.englishName)}</span></h2>
        </div>
        <div class="btn-row no-print">
          <button type="button" class="btn btn-primary btn-sm" id="playSportQuizBtn">종목 퀴즈 (${relatedQuizCount})</button>
          <button type="button" class="btn btn-outline btn-sm" id="openSportVideoBtn">${ICONS.video} <span>수업 영상</span></button>
          <button type="button" class="btn btn-outline btn-sm" id="askSportChatBtn">질문</button>
          <button type="button" class="btn btn-outline btn-sm" id="printWikiBtn">${ICONS.printer} <span>인쇄</span></button>
        </div>
      </div>

      <p style="font-size:0.93rem;color:var(--text-secondary);">${formatRichText(s.summary)}</p>

      ${renderClassBriefingHTML(s.classBriefing)}

      <div class="data-table-wrap mt-sm">
        <table class="data-table">
          <tbody>
            <tr><th style="width:110px;">경기 인원</th><td>${formatRichText(s.players)}</td></tr>
            <tr><th>경기장 규격</th><td>${formatRichText(s.courtSize)}</td></tr>
            <tr><th>시간 · 세트</th><td>${formatRichText(s.duration)}</td></tr>
          </tbody>
        </table>
      </div>

      <div class="mt-md">
        <h3 style="font-size:0.95rem;">경기장 규격 도식</h3>
        <div class="mt-xs">${renderCourtSVG(s.courtDiagramType)}</div>
      </div>

      <div class="mt-md">
        <h3 style="font-size:0.95rem;">공인 규칙 vs 학교 수업 변형 규칙</h3>
        <div class="rules-compare-grid">
          <div class="rule-box official">
            <strong>공인 경기 규칙</strong>
            <ul class="bullet-list">
              ${s.officialRules.map(r => `<li>${escapeHtml(r)}</li>`).join('')}
            </ul>
          </div>
          <div class="rule-box school">
            <strong>학교 수업 변형 규칙</strong>
            <ul class="bullet-list">
              ${s.schoolRules.map(r => `<li>${escapeHtml(r)}</li>`).join('')}
            </ul>
          </div>
        </div>
      </div>

      <div class="card-grid cols-2 mt-md">
        <div class="rule-box">
          <strong>주요 반칙</strong>
          <ul class="bullet-list">
            ${s.fouls.map(f => `<li>${escapeHtml(f)}</li>`).join('')}
          </ul>
        </div>
        <div class="rule-box">
          <strong>안전수칙</strong>
          <ul class="bullet-list">
            ${s.safety.map(sf => `<li>${escapeHtml(sf)}</li>`).join('')}
          </ul>
        </div>
      </div>

      <div class="card-grid cols-2 mt-md">
        <div class="rule-box">
          <strong>기본 기술</strong>
          <ul class="bullet-list">
            ${s.skills.map(sk => `<li>${escapeHtml(sk)}</li>`).join('')}
          </ul>
        </div>
        <div class="rule-box">
          <strong>주요 전술</strong>
          <ul class="bullet-list">
            ${s.tactics.map(tc => `<li>${escapeHtml(tc)}</li>`).join('')}
          </ul>
        </div>
      </div>

      <div class="data-table-wrap mt-md">
        <table class="data-table">
          <thead>
            <tr><th style="width:150px;">용어</th><th>뜻풀이</th></tr>
          </thead>
          <tbody>
            ${s.terms.map(t => `
              <tr>
                <td><strong>${escapeHtml(t.term)}</strong></td>
                <td>${escapeHtml(t.desc)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>

      <div class="card-grid cols-2 mt-md">
        <div class="rule-box">
          <strong>유래 · 역사</strong>
          <p class="mt-xs" style="font-size:0.86rem;color:var(--text-secondary);">${formatRichText(s.history)}</p>
        </div>
        <div class="rule-box">
          <strong>필요 장비 및 대표 대회</strong>
          <div class="chip-row">${s.equipment.map(e => `<span class="pill-badge">${escapeHtml(e)}</span>`).join('')}</div>
          <div class="chip-row mt-xs">${s.competitions.map(c => `<span class="pill-badge accent">${escapeHtml(c)}</span>`).join('')}</div>
        </div>
      </div>

      ${(sportVideos.custom.length > 0 || sportVideos.curated.length > 0) ? `
        <div class="mt-md no-print">
          <h3 style="font-size:0.95rem;">수업 영상 · 관찰 포인트</h3>
          <div class="row-list mt-xs">
            ${sportVideos.custom.map(v => `
              <div class="row-item">
                <div class="row-main">
                  <div class="row-title"><span>${escapeHtml(v.title)}</span><span class="pill-badge accent">교사 등록</span></div>
                  ${v.note ? `<div class="row-sub">${escapeHtml(v.note)}</div>` : ''}
                </div>
                <div class="row-right">
                  <button type="button" class="btn btn-primary btn-sm" data-wiki-play-tv="${escapeHtml(v.id)}">극장 재생</button>
                </div>
              </div>
            `).join('')}
            ${sportVideos.curated.map(cv => {
              const isVerified = cv.status === 'verified' && cv.verified && cv.youtubeId;
              return `
                <div class="row-item">
                  <div class="row-main">
                    <div class="row-title">
                      <span>${escapeHtml(cv.title)}</span>
                      <span class="pill-badge ${isVerified ? 'accent' : ''}">${escapeHtml(cv.durationLabel || cv.topic)}</span>
                    </div>
                    <div class="row-sub">${escapeHtml(cv.teachingTip || '')}</div>
                  </div>
                  <div class="row-right">
                    ${isVerified ? `<button type="button" class="btn btn-primary btn-sm" data-wiki-play-curated="${escapeHtml(cv.id)}">칠판 재생</button>` : `<button type="button" class="btn btn-outline btn-sm" data-wiki-connect-slot="${escapeHtml(cv.sportId)}">링크 연결</button>`}
                    <a href="https://www.youtube.com/results?search_query=${encodeURIComponent(cv.searchQuery || cv.topic)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">추천 검색</a>
                    ${cv.officialUrl ? `<a href="${escapeHtml(cv.officialUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">${escapeHtml(cv.officialName || '공식 자료')}</a>` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      ` : ''}

      <div class="mt-md">
        <h3 style="font-size:0.95rem;">자주 묻는 질문</h3>
        <div class="row-list mt-xs">
          ${s.faqs.map(fq => `
            <div class="row-item">
              <div class="row-main">
                <div class="row-title">Q. ${escapeHtml(fq.q)}</div>
                <div class="row-sub" style="color:var(--text-secondary);margin-top:4px;">A. ${formatRichText(fq.a)}</div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    </article>
  `;

  bindClassBriefingEvents(container);
  container.querySelector('#playSportQuizBtn').onclick = () => startCustomSportQuiz(s.id);
  container.querySelector('#openSportVideoBtn').onclick = () => {
    state.mediaFilterSportId = s.id;
    const presetMap = { volleyball: 'tactics:volleyball', pickleball: 'tactics:pickleball', soccer: 'tactics:offside', basketball: 'tactics:picknroll' };
    state.mediaPreset = presetMap[s.id] || 'warmup';
    navigateTo('media');
  };
  container.querySelectorAll('[data-wiki-play-tv]').forEach(btn => {
    btn.onclick = () => {
      const v = state.customVideos.find(x => x.id === btn.dataset.wikiPlayTv);
      if (v) openYoutubeTheaterModal(v);
    };
  });
  container.querySelectorAll('[data-wiki-play-curated]').forEach(btn => {
    btn.onclick = () => {
      const cv = state.videoList.find(x => x.id === btn.dataset.wikiPlayCurated);
      if (cv) openYoutubeTheaterModal(cv);
    };
  });
  container.querySelectorAll('[data-wiki-connect-slot]').forEach(btn => {
    btn.onclick = () => {
      state.mediaFilterSportId = btn.dataset.wikiConnectSlot;
      navigateTo('media');
    };
  });
  container.querySelector('#askSportChatBtn').onclick = () => askChatbotAndOpen(`${s.name}의 공식 경기 규칙과 학교 체육 수업 변형 규칙은 어떻게 달라?`);
  container.querySelector('#printWikiBtn').onclick = () => window.print();
}

// ============================================================================
// ④ 주요 대회 (3열 카드 나열 제거 -> 비교 테이블 + 선택 상세 시트)
// ============================================================================
function renderEvents(container) {
  const categories = ['전체', ...new Set(state.eventList.map(e => e.category))];
  const filtered = state.eventList.filter(e => state.eventCatFilter === '전체' || e.category === state.eventCatFilter);
  const activeEvent = state.selectedEventId
    ? state.eventList.find(e => e.id === state.selectedEventId)
    : null;

  container.innerHTML = `
    <div class="section-header">
      <h2>주요 스포츠 대회</h2>
      <span class="pill-badge">${filtered.length}개 대회</span>
    </div>

    <div class="toolbar-bar">
      <div class="chip-row" style="margin-top:0;">
        ${categories.map(c => `
          <button type="button" class="prompt-chip ${state.eventCatFilter === c ? 'active' : ''}" data-ev-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>
        `).join('')}
      </div>
      <span class="muted-text" style="font-size:0.78rem;">행을 누르면 대회 방식과 최근 결과를 확인합니다</span>
    </div>

    ${activeEvent ? `
      <article class="panel-card mb-md">
        <div class="panel-head">
          <div>
            <span class="pill-badge accent">${escapeHtml(activeEvent.category)}</span>
            <h3 style="display:inline;margin-left:6px;font-size:1.1rem;">${escapeHtml(activeEvent.name)} <span class="muted-text" style="font-weight:500;">${escapeHtml(activeEvent.englishName)}</span></h3>
          </div>
          <div class="btn-row">
            <a href="${escapeHtml(activeEvent.officialUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">
              <span>공식 사이트</span> ${ICONS.external}
            </a>
            <button type="button" class="btn btn-outline btn-sm" id="closeEventDetailBtn">닫기</button>
          </div>
        </div>
        <p style="font-size:0.9rem;color:var(--text-secondary);">${escapeHtml(activeEvent.history)}</p>
        <div class="data-table-wrap mt-sm">
          <table class="data-table">
            <tbody>
              <tr><th style="width:125px;">주기 · 주관</th><td>${escapeHtml(activeEvent.cycle)} · ${escapeHtml(activeEvent.organizer)}</td></tr>
              <tr><th>개최지 흐름</th><td>${escapeHtml(activeEvent.hosts)}</td></tr>
              <tr><th>진행 방식</th><td>${formatRichText(activeEvent.format)} (${escapeHtml(activeEvent.teams)})</td></tr>
              <tr><th>최근 결과 · 기록</th><td>${formatRichText(activeEvent.recentResults)}<br/><span class="muted-text">· ${escapeHtml(activeEvent.records)}</span></td></tr>
              <tr><th>일정 · 차기 대회</th><td>${escapeHtml(activeEvent.scheduleInfo)} · <strong>${escapeHtml(activeEvent.nextEvent)}</strong></td></tr>
            </tbody>
          </table>
        </div>
        <div class="source-meta-bar">
          <span>출처: ${escapeHtml(activeEvent.source)} · 기준일 ${escapeHtml(activeEvent.lastUpdated)}</span>
        </div>
      </article>
    ` : ''}

    <div class="data-table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>대회명</th>
            <th>분류</th>
            <th>개최 주기</th>
            <th>차기 일정 · 시즌</th>
          </tr>
        </thead>
        <tbody>
          ${filtered.map(ev => `
            <tr class="clickable ${activeEvent?.id === ev.id ? 'is-selected' : ''}" data-pick-ev="${ev.id}">
              <td><strong>${escapeHtml(ev.name)}</strong></td>
              <td><span class="pill-badge">${escapeHtml(ev.category)}</span></td>
              <td>${escapeHtml(ev.cycle.split('(')[0].trim())}</td>
              <td class="muted-text">${escapeHtml(ev.nextEvent)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;

  container.querySelectorAll('[data-ev-cat]').forEach(btn => {
    btn.onclick = () => {
      state.eventCatFilter = btn.dataset.evCat;
      renderEvents(container);
    };
  });

  container.querySelectorAll('[data-pick-ev]').forEach(row => {
    row.onclick = () => {
      state.selectedEventId = state.selectedEventId === row.dataset.pickEv ? null : row.dataset.pickEv;
      renderEvents(container);
    };
  });

  const closeBtn = container.querySelector('#closeEventDetailBtn');
  if (closeBtn) {
    closeBtn.onclick = () => {
      state.selectedEventId = null;
      renderEvents(container);
    };
  }
}

// ============================================================================
// ⑤ 체육 퀴즈 (단일 Primary CTA + 수치 우측 정렬 기록 테이블)
// ============================================================================
function startCustomSportQuiz(sportId) {
  state.quizViewTab = 'solo';
  state.liveJoinPin = '';
  const pool = state.quizList.filter(q => q.sportId === sportId);
  const questions = shuffleArray(pool.length ? pool : state.quizList).slice(0, 5);
  state.quizSession = {
    title: `${pool[0]?.sport || '스포츠'} 퀴즈`,
    questions,
    currentIndex: 0,
    score: 0,
    correctCount: 0,
    streak: 0,
    maxStreak: 0,
    timedMode: false,
    timeLeft: TEACHER_CONFIG.quizScoring.timeLimitSeconds,
    timerId: null,
    answeredCurrent: false,
    wrongItems: []
  };
  navigateTo('quiz');
}

function renderQuiz(container) {
  if (state.quizSession) {
    stopActiveLiveQuiz();
    renderActiveQuizSession(container);
    return;
  }

  if (state.quizViewTab === 'race' || state.quizViewTab === 'buzzer') {
    const clearLivePinState = () => {
      state.liveJoinPin = '';
      state.liveAutoJoin = false;
      if (/^#(?:live=)?\d{4,6}$/i.test(location.hash)) {
        try { history.replaceState({ route: 'quiz' }, '', '#quiz'); } catch (_) {}
      }
    };
    renderLiveQuizArena(container, {
      quizList: state.quizList,
      wikiList: state.wikiList,
      featuredSportIds: state.teacherSettings?.featuredClassSports || TEACHER_CONFIG.featuredClassSports,
      initialTab: state.quizViewTab,
      initialPin: state.liveJoinPin,
      autoJoin: state.liveAutoJoin,
      onClearPin: clearLivePinState,
      onSwitchToSolo: () => {
        state.quizViewTab = 'solo';
        clearLivePinState();
        renderQuiz(container);
      }
    });
    return;
  }

  const quizModes = [
    '전체 랜덤 퀴즈',
    '스포츠 상식 퀴즈',
    '종목별 경기 규칙 퀴즈',
    'OX 퀴즈',
    '객관식 퀴즈',
    '스포츠 역사 퀴즈',
    '운동과 건강 퀴즈',
    '스포츠 안전 퀴즈',
    '올림픽 및 월드컵 퀴즈'
  ];

  container.innerHTML = `
    <div class="section-header">
      <h2>체육 퀴즈</h2>
      <span class="pill-badge">수록 ${state.quizList.length}문항</span>
    </div>

    <div class="toolbar-bar">
      <div class="chip-row" style="margin-top:0;">
        <button type="button" class="prompt-chip active" data-qtab="solo">개인 퀴즈 학습</button>
        <button type="button" class="prompt-chip" data-qtab="race">실시간 스피드 레이스 (노트북 · 링크)</button>
        <button type="button" class="prompt-chip" data-qtab="buzzer">전자칠판 터치 버저 대결 (오프라인)</button>
      </div>
      <span class="muted-text" style="font-size:0.78rem;">개인 복습 또는 카훗형 실시간 반별 스피드 대결</span>
    </div>

    <div class="split-workspace equal-2">
      <section class="panel-card">
        <div class="panel-head">
          <h3>출제 설정</h3>
          <span class="muted-text" style="font-size:0.76rem;">기록은 브라우저에만 저장</span>
        </div>
        <div class="form-grid">
          <div class="form-field">
            <label for="quizModeSelect">출제 영역</label>
            <select id="quizModeSelect">
              ${quizModes.map(m => `<option value="${m}">${m}</option>`).join('')}
            </select>
          </div>
          <div class="card-grid cols-2">
            <div class="form-field">
              <label for="quizCountSelect">문항 수</label>
              <select id="quizCountSelect">
                <option value="5">5문항</option>
                <option value="10" selected>10문항</option>
                <option value="20">20문항</option>
              </select>
            </div>
            <div class="form-field">
              <label for="quizDiffSelect">난이도</label>
              <select id="quizDiffSelect">
                <option value="전체" selected>전체 혼합</option>
                <option value="쉬움">쉬움</option>
                <option value="보통">보통</option>
                <option value="어려움">어려움</option>
              </select>
            </div>
          </div>
          <label style="display:flex;align-items:center;gap:8px;font-weight:500;cursor:pointer;font-size:0.88rem;">
            <input type="checkbox" id="quizTimedCheck" />
            문항당 ${TEACHER_CONFIG.quizScoring.timeLimitSeconds}초 시간 제한
          </label>
          <button type="button" class="btn btn-primary full-width mt-xs" id="startQuizBtn">퀴즈 시작</button>
        </div>
      </section>

      <section class="panel-card">
        <div class="panel-head">
          <h3>오답 노트 · 풀이 기록</h3>
          ${state.wrongQuizIds.length > 0
            ? `<button type="button" class="btn btn-outline btn-sm" id="retryWrongNoteBtn">오답 복습 (${state.wrongQuizIds.length})</button>`
            : `<span class="pill-badge">오답 0건</span>`}
        </div>

        ${state.quizHistory.length === 0 ? `
          <div class="empty-state" style="padding:20px 12px;">
            완료한 퀴즈 기록이 없습니다. 좌측에서 영역을 선택해 시작하세요.
          </div>
        ` : `
          <div class="data-table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>날짜</th>
                  <th>영역</th>
                  <th class="num-col">점수</th>
                  <th class="num-col">정답률</th>
                </tr>
              </thead>
              <tbody>
                ${state.quizHistory.slice(0, 8).map(h => `
                  <tr>
                    <td class="muted-text">${escapeHtml(h.date)}</td>
                    <td>${escapeHtml(h.mode)}</td>
                    <td class="num-col"><strong>${h.score}점</strong></td>
                    <td class="num-col">${h.accuracy}%</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `}
      </section>
    </div>
  `;

  container.querySelectorAll('[data-qtab]').forEach(btn => {
    btn.onclick = () => {
      const nextTab = btn.dataset.qtab;
      if (nextTab === 'solo') return;
      state.quizViewTab = nextTab;
      state.liveJoinPin = '';
      renderQuiz(container);
    };
  });

  container.querySelector('#startQuizBtn').onclick = () => {
    const mode = container.querySelector('#quizModeSelect').value;
    const count = Number(container.querySelector('#quizCountSelect').value);
    const diff = container.querySelector('#quizDiffSelect').value;
    const timed = container.querySelector('#quizTimedCheck').checked;

    let pool = [...state.quizList];
    if (mode === 'OX 퀴즈') pool = pool.filter(q => q.type === 'ox');
    else if (mode === '객관식 퀴즈') pool = pool.filter(q => q.type === 'mcq');
    else if (mode !== '전체 랜덤 퀴즈') pool = pool.filter(q => q.quizCategory === mode);

    if (diff !== '전체') {
      const diffFiltered = pool.filter(q => q.difficulty === diff);
      if (diffFiltered.length >= 3) pool = diffFiltered;
    }

    const selected = shuffleArray(pool).slice(0, Math.min(count, pool.length));
    state.quizSession = {
      title: mode,
      questions: selected,
      currentIndex: 0,
      score: 0,
      correctCount: 0,
      streak: 0,
      maxStreak: 0,
      timedMode: timed,
      timeLeft: TEACHER_CONFIG.quizScoring.timeLimitSeconds,
      timerId: null,
      answeredCurrent: false,
      wrongItems: []
    };
    renderQuiz(container);
  };

  const retryWrongBtn = container.querySelector('#retryWrongNoteBtn');
  if (retryWrongBtn) {
    retryWrongBtn.onclick = () => {
      const wrongPool = state.quizList.filter(q => state.wrongQuizIds.includes(q.id));
      if (!wrongPool.length) return;
      state.quizSession = {
        title: '오답 복습',
        questions: shuffleArray(wrongPool).slice(0, 20).map(item => prepareQuizQuestion(item, true)),
        currentIndex: 0,
        score: 0,
        correctCount: 0,
        streak: 0,
        maxStreak: 0,
        timedMode: false,
        timeLeft: TEACHER_CONFIG.quizScoring.timeLimitSeconds,
        timerId: null,
        answeredCurrent: false,
        wrongItems: []
      };
      renderQuiz(container);
    };
  }
}

function renderActiveQuizSession(container) {
  const qs = state.quizSession;
  if (qs.timerId) {
    clearInterval(qs.timerId);
    qs.timerId = null;
  }

  if (qs.currentIndex >= qs.questions.length) {
    const total = qs.questions.length;
    const accuracy = total ? Math.round((qs.correctCount / total) * 100) : 0;

    if (!qs.savedHistory) {
      qs.savedHistory = true;
      state.quizHistory.unshift({
        date: new Date().toLocaleDateString('ko-KR'),
        mode: qs.title,
        score: qs.score,
        accuracy
      });
      state.quizHistory = state.quizHistory.slice(0, 20);
      storeSet(TEACHER_CONFIG.storageKeys.quizHistory, JSON.stringify(state.quizHistory));
      storeSet(TEACHER_CONFIG.storageKeys.wrongNote, JSON.stringify(state.wrongQuizIds));
    }

    const reviewSportIds = [...new Set(qs.wrongItems.map(w => w.sportId).filter(id => id && id !== 'general' && id !== 'lab' && id !== 'event'))];

    container.innerHTML = `
      <div class="panel-card center-box">
        <span class="pill-badge accent">${escapeHtml(qs.title)} 완료</span>
        <h2 class="mt-xs">점수 ${qs.score}점 · 정답률 ${accuracy}%</h2>
        <p class="muted-text">총 ${total}문항 중 <strong>${qs.correctCount}문항 정답</strong> · 최대 연속 정답 <strong>${qs.maxStreak}회</strong></p>

        <div class="btn-row justify-center mt-md">
          ${qs.wrongItems.length > 0 ? `<button class="btn btn-secondary" id="retrySessionWrongBtn">틀린 ${qs.wrongItems.length}문항 다시 풀기</button>` : ''}
          <button class="btn btn-primary" id="newQuizSetupBtn">퀴즈 목록으로</button>
        </div>

        ${reviewSportIds.length > 0 ? `
          <div class="mt-md">
            <strong style="font-size:0.9rem;">복습 추천 종목</strong>
            <div class="chip-row justify-center mt-xs">
              ${reviewSportIds.map(sid => {
                const w = state.wikiList.find(x => x.id === sid);
                return w ? `<button class="prompt-chip surface" data-review-wiki="${w.id}">${escapeHtml(w.name)} 백과 보기</button>` : '';
              }).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    `;

    container.querySelector('#newQuizSetupBtn').onclick = () => {
      state.quizSession = null;
      renderQuiz(container);
    };

    const retryBtn = container.querySelector('#retrySessionWrongBtn');
    if (retryBtn) {
      retryBtn.onclick = () => {
        state.quizSession = {
          title: '틀린 문항 복습',
          questions: shuffleArray(qs.wrongItems).map(item => prepareQuizQuestion(item, true)),
          currentIndex: 0,
          score: 0,
          correctCount: 0,
          streak: 0,
          maxStreak: 0,
          timedMode: false,
          timeLeft: TEACHER_CONFIG.quizScoring.timeLimitSeconds,
          timerId: null,
          answeredCurrent: false,
          wrongItems: []
        };
        renderQuiz(container);
      };
    }

    container.querySelectorAll('[data-review-wiki]').forEach(btn => {
      btn.onclick = () => {
        state.quizSession = null;
        state.selectedWikiId = btn.dataset.reviewWiki;
        navigateTo('wiki');
      };
    });
    return;
  }

  // 보기 순서를 섞어 '정답은 대부분 2번' 같은 찍기 요령이 통하지 않게 함
  qs.questions[qs.currentIndex] = prepareQuizQuestion(qs.questions[qs.currentIndex]);
  const curQ = qs.questions[qs.currentIndex];
  qs.answeredCurrent = false;
  qs.timeLeft = TEACHER_CONFIG.quizScoring.timeLimitSeconds;

  container.innerHTML = `
    <div class="panel-card">
      <div class="flex-between mb-sm">
        <button class="btn btn-sm btn-outline" id="exitQuizBtn">나가기</button>
        <div class="btn-row">
          <span class="pill-badge">${qs.currentIndex + 1} / ${qs.questions.length}</span>
          <span class="pill-badge accent">${qs.score}점 (${qs.streak}연속)</span>
          ${qs.timedMode ? `<span class="pill-badge" id="quizTimerBadge">${qs.timeLeft}초</span>` : ''}
        </div>
      </div>

      ${qs.timedMode ? `<div class="timer-track"><div class="timer-fill" id="quizTimerFill" style="width:100%;"></div></div>` : ''}

      <div class="mb-sm">
        <span class="tag-chip">${escapeHtml(curQ.sport)}</span>
        <span class="pill-badge">${escapeHtml(curQ.difficulty)} · ${escapeHtml(curQ.quizCategory)}</span>
      </div>

      <h3 style="font-size:1.18rem;">Q${qs.currentIndex + 1}. ${escapeHtml(curQ.question)}</h3>

      <div class="option-grid ${curQ.type === 'ox' ? 'cols-2' : ''} mt-md">
        ${curQ.options.map((opt, idx) => `
          <button class="quiz-option-btn ${curQ.type === 'ox' ? 'ox-big-btn' : ''}" data-qopt="${idx}">
            ${curQ.type === 'mcq' ? `${idx + 1}. ` : ''}${escapeHtml(opt)}
          </button>
        `).join('')}
      </div>

      <div id="quizStepFeedback" class="mt-md"></div>
    </div>
  `;

  const submitAnswer = (pickedIdx) => {
    if (qs.answeredCurrent) return;
    qs.answeredCurrent = true;
    if (qs.timerId) {
      clearInterval(qs.timerId);
      qs.timerId = null;
    }

    container.querySelectorAll('[data-qopt]').forEach(b => (b.disabled = true));
    const isCorrect = pickedIdx === curQ.answerIndex;
    const scCfg = TEACHER_CONFIG.quizScoring;
    const basePts = curQ.difficulty === '어려움' ? scCfg.basePointsHard : curQ.difficulty === '보통' ? scCfg.basePointsMedium : scCfg.basePointsEasy;

    if (isCorrect) {
      qs.correctCount++;
      qs.streak++;
      qs.maxStreak = Math.max(qs.maxStreak, qs.streak);
      const bonus = Math.min(scCfg.maxStreakBonus, (qs.streak - 1) * scCfg.streakBonusPerHit);
      qs.score += basePts + bonus;
      state.wrongQuizIds = state.wrongQuizIds.filter(id => id !== curQ.id);
      storeSet(TEACHER_CONFIG.storageKeys.wrongNote, JSON.stringify(state.wrongQuizIds));

      const pickedBtn = container.querySelector(`[data-qopt="${pickedIdx}"]`);
      if (pickedBtn) pickedBtn.classList.add('correct');

      container.querySelector('#quizStepFeedback').innerHTML = `
        <div class="feedback-banner is-correct">
          <strong>정답 (+${basePts}점${bonus > 0 ? `, 연속 보너스 +${bonus}점` : ''})</strong>
          <p class="mt-xs">${escapeHtml(curQ.explanation)}</p>
          <button class="btn btn-primary btn-sm mt-sm" id="nextQuizQBtn">${qs.currentIndex + 1 < qs.questions.length ? '다음 문항' : '결과 보기'}</button>
        </div>
      `;
    } else {
      qs.streak = 0;
      qs.wrongItems.push(curQ);
      if (!state.wrongQuizIds.includes(curQ.id)) state.wrongQuizIds.push(curQ.id);
      // 중간에 나가도 오답노트가 남도록 답할 때마다 저장
      storeSet(TEACHER_CONFIG.storageKeys.wrongNote, JSON.stringify(state.wrongQuizIds));

      if (pickedIdx >= 0) {
        const wrongBtn = container.querySelector(`[data-qopt="${pickedIdx}"]`);
        if (wrongBtn) wrongBtn.classList.add('wrong');
      }
      const rightBtn = container.querySelector(`[data-qopt="${curQ.answerIndex}"]`);
      if (rightBtn) rightBtn.classList.add('correct');

      container.querySelector('#quizStepFeedback').innerHTML = `
        <div class="feedback-banner is-wrong">
          <strong>${pickedIdx === -1 ? '시간 초과' : '오답'} — 정답: ${escapeHtml(curQ.options[curQ.answerIndex])}</strong>
          <p class="mt-xs">${escapeHtml(curQ.explanation)}</p>
          <button class="btn btn-primary btn-sm mt-sm" id="nextQuizQBtn">${qs.currentIndex + 1 < qs.questions.length ? '다음 문항' : '결과 보기'}</button>
        </div>
      `;
    }

    container.querySelector('#nextQuizQBtn').onclick = () => {
      qs.currentIndex++;
      renderActiveQuizSession(container);
    };
  };

  container.querySelector('#exitQuizBtn').onclick = () => {
    state.quizSession = null;
    renderQuiz(container);
  };

  container.querySelectorAll('[data-qopt]').forEach(btn => {
    btn.onclick = () => submitAnswer(Number(btn.dataset.qopt));
  });

  if (qs.timedMode) {
    const badge = container.querySelector('#quizTimerBadge');
    const fill = container.querySelector('#quizTimerFill');
    // 실제 경과 시간 기준 (탭 전환·절전으로 setInterval이 늦어져도 제한 시간이 늘어나지 않음)
    const limit = TEACHER_CONFIG.quizScoring.timeLimitSeconds;
    const endAt = Date.now() + limit * 1000;
    qs.timerId = setInterval(() => {
      if (!container.isConnected) { clearInterval(qs.timerId); qs.timerId = null; return; }
      qs.timeLeft = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      if (badge) badge.textContent = `${qs.timeLeft}초`;
      if (fill) fill.style.width = `${Math.max(0, ((endAt - Date.now()) / (limit * 1000)) * 100)}%`;
      if (qs.timeLeft <= 0) submitAnswer(-1);
    }, 250);
  }
}

// ============================================================================
// ⑥ 교과 · PAPS (2단 목차-상세 워크스페이스 + 심박수·BMI 계산기)
// ============================================================================
function renderLab(container) {
  const domains = ['전체', ...new Set(state.labList.map(l => l.domain))];
  const filtered = state.labList.filter(l => state.labDomainFilter === '전체' || l.domain === state.labDomainFilter);
  if (!state.selectedLabId || !filtered.some(l => l.id === state.selectedLabId)) {
    state.selectedLabId = (filtered[0] || state.labList[0])?.id || null;
  }
  const activeItem = filtered.find(l => l.id === state.selectedLabId) || filtered[0];
  const progressPct = Math.round((state.completedLabIds.length / state.labList.length) * 100);

  container.innerHTML = `
    <div class="section-header">
      <h2>교과 · PAPS</h2>
      <div class="btn-row">
        <button type="button" class="btn btn-outline btn-sm" id="openLabSimBtn">${ICONS.video} <span>모션 시범기</span></button>
        <span class="pill-badge accent">완료 ${state.completedLabIds.length}/${state.labList.length} (${progressPct}%)</span>
      </div>
    </div>

    <section class="panel-card mb-md">
      <div class="flex-between">
        <strong style="font-size:0.9rem;">심박수 · BMI 계산</strong>
        <span class="muted-text" style="font-size:0.75rem;">입력값은 저장되지 않음</span>
      </div>
      <div class="card-grid cols-4 mt-xs">
        <div class="form-field">
          <label for="calcAge">나이 (세)</label>
          <input type="number" id="calcAge" min="10" max="80" value="14" />
        </div>
        <div class="form-field">
          <label for="calcHeight">신장 (cm)</label>
          <input type="number" id="calcHeight" min="100" max="220" step="0.1" placeholder="160" />
        </div>
        <div class="form-field">
          <label for="calcWeight">체중 (kg)</label>
          <input type="number" id="calcWeight" min="20" max="180" step="0.1" placeholder="51.2" />
        </div>
        <div class="form-field" style="display:flex;align-items:flex-end;">
          <button type="button" class="btn btn-outline full-width" id="runFitnessCalcBtn">계산</button>
        </div>
      </div>
      <div id="fitnessCalcOutput" class="mt-xs muted-text" style="font-size:0.82rem;"></div>
    </section>

    <div class="split-workspace">
      <aside class="master-pane ${state.labMobileTocOpen ? 'is-open' : ''}" id="labMasterPane" aria-label="교과 단원 목차">
        <button type="button" class="mobile-toc-toggle" id="labMobileTocBtn" aria-expanded="${state.labMobileTocOpen}">
          <span>선택 단원: ${escapeHtml(activeItem?.title.split('(')[0].trim() || '단원 선택')}</span>
          <span class="pill-badge">${state.labMobileTocOpen ? '목차 닫기' : '단원 변경'}</span>
        </button>
        <div class="master-pane-head">
          <div class="chip-row" style="margin-top:0;">
            ${domains.map(d => `
              <button type="button" class="prompt-chip ${state.labDomainFilter === d ? 'active' : ''}" data-lab-dom="${escapeHtml(d)}">${escapeHtml(d)}</button>
            `).join('')}
          </div>
        </div>
        <div class="master-list">
          ${filtered.map(item => {
            const done = state.completedLabIds.includes(item.id);
            return `
              <button type="button" class="master-item ${item.id === activeItem?.id ? 'active' : ''}" data-pick-lab="${item.id}">
                <span>${escapeHtml(item.title)}</span>
                ${done ? `<span class="pill-badge accent">완료</span>` : `<span class="muted-text" style="font-size:0.72rem;">${escapeHtml(item.domain)}</span>`}
              </button>
            `;
          }).join('')}
        </div>
      </aside>

      <div id="labDetailPane">
        ${activeItem ? (() => {
          const isDone = state.completedLabIds.includes(activeItem.id);
          return `
            <article class="panel-card">
              <div class="panel-head">
                <div>
                  <span class="pill-badge">${escapeHtml(activeItem.domain)} · ${escapeHtml(activeItem.gradeLevel)}</span>
                  <h3 class="mt-xs" style="font-size:1.15rem;">${escapeHtml(activeItem.title)}</h3>
                </div>
                <button type="button" class="btn btn-sm ${isDone ? 'btn-primary' : 'btn-outline'}" data-toggle-lab="${activeItem.id}">
                  ${isDone ? '완료됨' : '완료 표시'}
                </button>
              </div>

              <p style="font-weight:600;font-size:0.93rem;">${formatRichText(activeItem.summary)}</p>

              ${renderClassBriefingHTML(activeItem.classBriefing)}

              <div class="mt-sm">${renderLabSVG(activeItem.visualType)}</div>

              <ul class="bullet-list mt-sm">
                ${activeItem.keyPoints.map(kp => `<li>${formatRichText(kp)}</li>`).join('')}
              </ul>

              <div class="rule-box school mt-sm">
                <strong>적용 예시:</strong> ${formatRichText(activeItem.example)}
              </div>

              ${(() => {
                const labVidMap = {
                  'warmup-cooldown': ['VID-WARMUP', 'VID-COOL'],
                  flexibility: ['VID-WARMUP', 'VID-COOL'],
                  'injury-prevention': ['VID-CPR', 'VID-AED'],
                  'sports-safety': ['VID-CPR', 'VID-AED'],
                  paps: ['VID-PAPS'],
                  'cardio-endurance': ['VID-PAPS'],
                  'health-fitness': ['VID-PAPS', 'VID-WARMUP']
                };
                const targetIds = labVidMap[activeItem.id] || [];
                const matchedCurated = targetIds.map(id => state.videoList.find(v => v.id === id)).filter(Boolean);
                const matchedCustom = state.customVideos.filter(v => v.sportId === 'lab');
                if (!matchedCurated.length && !matchedCustom.length) return '';
                return `
                  <div class="mt-sm no-print">
                    <strong style="font-size:0.9rem;">연관 수업 영상 · 모션 시범</strong>
                    <div class="row-list mt-xs">
                      ${matchedCustom.map(tv => `
                        <div class="row-item">
                          <div class="row-main">
                            <div class="row-title"><span>${escapeHtml(tv.title)}</span><span class="pill-badge accent">교사 등록</span></div>
                            ${tv.note ? `<div class="row-sub">${escapeHtml(tv.note)}</div>` : ''}
                          </div>
                          <div class="row-right">
                            <button type="button" class="btn btn-primary btn-sm" data-lab-play-tv="${escapeHtml(tv.id)}">극장 재생</button>
                          </div>
                        </div>
                      `).join('')}
                      ${matchedCurated.map(cv => `
                        <div class="row-item">
                          <div class="row-main">
                            <div class="row-title"><span>${escapeHtml(cv.title)}</span><span class="pill-badge accent">${escapeHtml(cv.durationLabel)}</span></div>
                            <div class="row-sub">${escapeHtml(cv.teachingTip)}</div>
                          </div>
                          <div class="row-right">
                            <button type="button" class="btn btn-primary btn-sm" data-lab-play-curated="${escapeHtml(cv.id)}">칠판 재생</button>
                            ${cv.motionPreset ? `<button type="button" class="btn btn-outline btn-sm" data-lab-jump-motion="${escapeHtml(cv.motionPreset)}">모션 시범</button>` : ''}
                          </div>
                        </div>
                      `).join('')}
                    </div>
                  </div>
                `;
              })()}

              <div class="rule-box mt-sm" data-lab-quiz-box="${activeItem.id}">
                <strong>확인 문제: ${escapeHtml(activeItem.checkQuestion.q)}</strong>
                <div class="option-grid cols-2 mt-xs">
                  ${activeItem.checkQuestion.options.map((opt, idx) => `
                    <button type="button" class="quiz-option-btn btn-sm" data-lab-id="${activeItem.id}" data-lab-opt="${idx}">${idx + 1}. ${escapeHtml(opt)}</button>
                  `).join('')}
                </div>
                <div class="lab-q-feedback mt-xs"></div>
              </div>

              <div class="source-meta-bar">
                <span>출처: ${escapeHtml(activeItem.source)} · 기준일 ${escapeHtml(activeItem.verifiedDate)}</span>
              </div>
            </article>
          `;
        })() : ''}
      </div>
    </div>
  `;

  container.querySelector('#runFitnessCalcBtn').onclick = () => {
    const age = Number(container.querySelector('#calcAge').value) || 14;
    const hCm = Number(container.querySelector('#calcHeight').value);
    const wKg = Number(container.querySelector('#calcWeight').value);
    const maxHr = 220 - age;
    const zoneLow = Math.round(maxHr * 0.6);
    const zoneHigh = Math.round(maxHr * 0.8);

    let bmiText = '신장·체중 입력 시 BMI 산출';
    if (hCm >= 100 && wKg >= 20) {
      const hM = hCm / 100;
      const bmi = (wKg / (hM * hM)).toFixed(1);
      bmiText = `BMI <strong>${bmi} kg/m²</strong> (${wKg} ÷ ${hM.toFixed(2)}²)`;
    }

    container.querySelector('#fitnessCalcOutput').innerHTML = `
      <div class="rule-box official" style="color:var(--text-primary);margin-top:6px;">
        최대심박수 <strong>${maxHr}회/분</strong> · 유산소 권장(60~80%) <strong>${zoneLow}~${zoneHigh}회/분</strong> · ${bmiText}
      </div>
    `;
  };

  bindClassBriefingEvents(container);

  const labTocBtn = container.querySelector('#labMobileTocBtn');
  if (labTocBtn) {
    labTocBtn.onclick = () => {
      state.labMobileTocOpen = !state.labMobileTocOpen;
      renderLab(container);
    };
  }

  container.querySelectorAll('[data-lab-dom]').forEach(btn => {
    btn.onclick = () => {
      state.labDomainFilter = btn.dataset.labDom;
      renderLab(container);
    };
  });

  container.querySelectorAll('[data-pick-lab]').forEach(btn => {
    btn.onclick = () => {
      state.selectedLabId = btn.dataset.pickLab;
      state.labMobileTocOpen = false;
      renderLab(container);
      if (window.innerWidth <= 920) {
        container.querySelector('#labDetailPane')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };
  });

  const labSimBtn = container.querySelector('#openLabSimBtn');
  if (labSimBtn) {
    labSimBtn.onclick = () => {
      state.mediaPreset = 'shuttlerun';
      state.mediaFilterSportId = 'lab';
      navigateTo('media');
    };
  }

  container.querySelectorAll('[data-lab-play-curated]').forEach(btn => {
    btn.onclick = () => {
      const cv = state.videoList.find(x => x.id === btn.dataset.labPlayCurated);
      if (cv) openYoutubeTheaterModal(cv);
    };
  });
  container.querySelectorAll('[data-lab-play-tv]').forEach(btn => {
    btn.onclick = () => {
      const tv = state.customVideos.find(x => x.id === btn.dataset.labPlayTv);
      if (tv) openYoutubeTheaterModal(tv);
    };
  });
  container.querySelectorAll('[data-lab-jump-motion]').forEach(btn => {
    btn.onclick = () => {
      state.mediaPreset = btn.dataset.labJumpMotion || 'warmup';
      state.mediaFilterSportId = 'lab';
      navigateTo('media');
    };
  });

  container.querySelectorAll('[data-toggle-lab]').forEach(btn => {
    btn.onclick = () => {
      const id = btn.dataset.toggleLab;
      if (state.completedLabIds.includes(id)) {
        state.completedLabIds = state.completedLabIds.filter(x => x !== id);
      } else {
        state.completedLabIds.push(id);
      }
      saveProgress();
      renderLab(container);
    };
  });

  container.querySelectorAll('[data-lab-opt]').forEach(btn => {
    btn.onclick = () => {
      const labId = btn.dataset.labId;
      const optIdx = Number(btn.dataset.labOpt);
      const labObj = state.labList.find(l => l.id === labId);
      const box = container.querySelector(`[data-lab-quiz-box="${labId}"]`);
      box.querySelectorAll('[data-lab-opt]').forEach(b => (b.disabled = true));
      const ok = optIdx === labObj.checkQuestion.answerIndex;
      btn.classList.add(ok ? 'correct' : 'wrong');
      if (!ok) {
        const right = box.querySelector(`[data-lab-opt="${labObj.checkQuestion.answerIndex}"]`);
        if (right) right.classList.add('correct');
      }
      if (ok && !state.completedLabIds.includes(labId)) {
        state.completedLabIds.push(labId);
        saveProgress();
      }
      box.querySelector('.lab-q-feedback').innerHTML = `
        <div class="feedback-banner ${ok ? 'is-correct' : 'is-wrong'}">
          <strong>${ok ? '정답' : '오답'}</strong> — ${escapeHtml(labObj.checkQuestion.explanation)}
        </div>
      `;
    };
  });
}

// ============================================================================
// ⑧ 교사 도구
// ============================================================================
function renderTeacherMode(container, activeTab = state.teacherTab || 'class') {
  state.teacherTab = activeTab;

  container.innerHTML = `
    <div class="section-header no-print">
      <h2>교사 도구</h2>
      <span class="muted-text" style="font-size:0.78rem;">이 기기 브라우저 저장 · JSON 백업 지원</span>
    </div>

    <div class="toolbar-bar no-print">
      <div class="chip-row" style="margin-top:0;">
        <button type="button" class="prompt-chip ${activeTab === 'class' ? 'active' : ''}" data-t-tab="class">수업 설정</button>
        <button type="button" class="prompt-chip ${activeTab === 'scoreboard' ? 'active' : ''}" data-t-tab="scoreboard">전광판 · 타이머</button>
        <button type="button" class="prompt-chip ${activeTab === 'qa' ? 'active' : ''}" data-t-tab="qa">질문 편집 (${state.customQA.length})</button>
        <button type="button" class="prompt-chip ${activeTab === 'quiz' ? 'active' : ''}" data-t-tab="quiz">퀴즈 · 파일</button>
        <button type="button" class="prompt-chip ${activeTab === 'qrprint' ? 'active' : ''}" data-t-tab="qrprint">QR · 인쇄</button>
      </div>
    </div>

    <div id="teacherTabBody"></div>
  `;

  container.querySelectorAll('[data-t-tab]').forEach(btn => {
    btn.onclick = () => renderTeacherMode(container, btn.dataset.tTab);
  });

  const body = container.querySelector('#teacherTabBody');
  if (activeTab === 'class') renderTeacherClassTab(body);
  if (activeTab === 'scoreboard') renderTeacherScoreboardTab(body);
  if (activeTab === 'qa') renderTeacherQATab(body, () => renderTeacherMode(container, 'qa'));
  if (activeTab === 'quiz') renderTeacherQuizTab(body, () => renderTeacherMode(container, 'quiz'));
  if (activeTab === 'qrprint') renderTeacherQrPrintTab(body);
}

const fmtClock = (sec) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

let scoreboardWakeLock = null;
async function setScoreboardWakeLock(on) {
  try {
    if (on && 'wakeLock' in navigator && !scoreboardWakeLock) {
      scoreboardWakeLock = await navigator.wakeLock.request('screen');
      scoreboardWakeLock.addEventListener?.('release', () => { scoreboardWakeLock = null; });
    } else if (!on && scoreboardWakeLock) {
      await scoreboardWakeLock.release();
      scoreboardWakeLock = null;
    }
  } catch (_) { /* 지원하지 않는 브라우저는 무시 */ }
}

// 경기 종료 알림음 (외부 음원 없이 Web Audio로 생성)
function playBuzzer() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    [0, 0.45, 0.9].forEach(t => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.25, ctx.currentTime + t);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + t);
      osc.stop(ctx.currentTime + t + 0.36);
    });
    setTimeout(() => ctx.close(), 1600);
  } catch (_) { /* 소리 재생 불가 환경 무시 */ }
}

function updateHeaderScoreboardPill(leftSec) {
  let pill = document.getElementById('headerScoreboardPill');
  if (!state.scoreboard.running) {
    if (pill) pill.remove();
    return;
  }
  if (!pill) {
    const actions = document.querySelector('.header-actions');
    if (!actions) return;
    pill = document.createElement('button');
    pill.id = 'headerScoreboardPill';
    pill.type = 'button';
    pill.className = 'btn btn-primary btn-sm';
    pill.title = '진행 중인 수업 전광판으로 이동';
    pill.onclick = () => {
      state.teacherTab = 'scoreboard';
      navigateTo('teacher');
    };
    actions.prepend(pill);
  }
  pill.textContent = `전광판 ${fmtClock(leftSec)}`;
}

function stopScoreboardTimer() {
  const sb = state.scoreboard;
  if (sb.timerId) clearInterval(sb.timerId);
  sb.timerId = null;
  if (sb.running) sb.secondsLeft = Math.max(0, Math.ceil((sb.endAt - Date.now()) / 1000));
  sb.running = false;
  setScoreboardWakeLock(false);
  updateHeaderScoreboardPill(0);
}

// 실제 시각 기준 카운트다운: 화면이 꺼지거나 다른 탭을 봐도 시간이 밀리지 않음
function startScoreboardTimer() {
  const sb = state.scoreboard;
  if (sb.running || sb.secondsLeft <= 0) return;
  sb.running = true;
  sb.endAt = Date.now() + sb.secondsLeft * 1000;
  setScoreboardWakeLock(true);
  updateHeaderScoreboardPill(sb.secondsLeft);
  sb.timerId = setInterval(() => {
    const left = Math.max(0, Math.ceil((sb.endAt - Date.now()) / 1000));
    const disp = document.getElementById('sbTimerDisplay');
    if (disp) disp.textContent = fmtClock(left);
    updateHeaderScoreboardPill(left);
    if (left <= 0) {
      clearInterval(sb.timerId);
      sb.timerId = null;
      sb.running = false;
      sb.secondsLeft = 0;
      setScoreboardWakeLock(false);
      updateHeaderScoreboardPill(0);
      playBuzzer();
      const body = document.getElementById('teacherTabBody');
      if (body && state.route === 'teacher' && state.teacherTab === 'scoreboard') {
        renderTeacherScoreboardTab(body);
        document.getElementById('sbTimerDisplay')?.classList.add('is-finished');
      }
    }
  }, 250);
}

function renderTeacherScoreboardTab(body) {
  const sb = state.scoreboard;
  const shownSeconds = sb.running ? Math.max(0, Math.ceil((sb.endAt - Date.now()) / 1000)) : sb.secondsLeft;

  body.innerHTML = `
    <div class="scoreboard-panel">
      <div class="flex-between mb-sm">
        <span class="pill-badge" style="background:#1f2937;color:#e5e7eb;border-color:#374151;">체육관 · 운동장 수업 전광판</span>
        <div class="btn-row">
          <button class="btn btn-sm btn-outline" data-set-min="3">3분</button>
          <button class="btn btn-sm btn-outline" data-set-min="5">5분</button>
          <button class="btn btn-sm btn-outline" data-set-min="10">10분</button>
          <button class="btn btn-sm btn-outline" data-set-min="15">15분</button>
          <button class="btn btn-sm btn-danger" id="sbResetAllBtn">점수 초기화</button>
        </div>
      </div>

      <div class="timer-num" id="sbTimerDisplay">${fmtClock(shownSeconds)}</div>
      <div class="btn-row justify-center mt-xs mb-md">
        <button class="btn btn-primary btn-sm" id="sbStartPauseBtn">${sb.running ? '일시정지' : '타이머 시작'}</button>
        <button class="btn btn-outline btn-sm" id="sbPeriodBtn">${sb.period}세트 / 쿼터 (+1)</button>
      </div>

      <div class="card-grid cols-2">
        <div class="panel-card" style="background:#1f2937;border-color:#374151;color:#fff;">
          <input type="text" id="sbTeamAInput" aria-label="왼쪽 팀 이름" value="${escapeHtml(sb.teamA)}" style="background:transparent;border:none;color:#93c5fd;font-size:1.25rem;font-weight:800;text-align:center;width:100%;" />
          <div class="score-num mt-xs mb-sm" id="sbScoreAText">${sb.scoreA}</div>
          <div class="btn-row justify-center">
            <button class="btn btn-outline btn-sm" data-delta-a="-1">-1</button>
            <button class="btn btn-secondary" data-delta-a="1">+1</button>
            <button class="btn btn-secondary btn-sm" data-delta-a="2">+2</button>
            <button class="btn btn-secondary btn-sm" data-delta-a="3">+3</button>
          </div>
        </div>

        <div class="panel-card" style="background:#1f2937;border-color:#374151;color:#fff;">
          <input type="text" id="sbTeamBInput" aria-label="오른쪽 팀 이름" value="${escapeHtml(sb.teamB)}" style="background:transparent;border:none;color:#fca5a5;font-size:1.25rem;font-weight:800;text-align:center;width:100%;" />
          <div class="score-num mt-xs mb-sm" id="sbScoreBText">${sb.scoreB}</div>
          <div class="btn-row justify-center">
            <button class="btn btn-outline btn-sm" data-delta-b="-1">-1</button>
            <button class="btn btn-primary" data-delta-b="1">+1</button>
            <button class="btn btn-primary btn-sm" data-delta-b="2">+2</button>
            <button class="btn btn-primary btn-sm" data-delta-b="3">+3</button>
          </div>
        </div>
      </div>
      <p class="muted-text mt-sm" style="font-size:0.8rem;color:#9ca3af;">시간이 끝나면 알림음이 울립니다. 타이머가 도는 동안 다른 메뉴를 봐도 시간은 계속 흐릅니다.</p>
    </div>
  `;

  body.querySelector('#sbTeamAInput').onchange = (e) => { sb.teamA = e.target.value.trim() || '청팀'; };
  body.querySelector('#sbTeamBInput').onchange = (e) => { sb.teamB = e.target.value.trim() || '백팀'; };

  body.querySelectorAll('[data-delta-a]').forEach(btn => {
    btn.onclick = () => {
      sb.scoreA = Math.max(0, sb.scoreA + Number(btn.dataset.deltaA));
      body.querySelector('#sbScoreAText').textContent = sb.scoreA;
    };
  });
  body.querySelectorAll('[data-delta-b]').forEach(btn => {
    btn.onclick = () => {
      sb.scoreB = Math.max(0, sb.scoreB + Number(btn.dataset.deltaB));
      body.querySelector('#sbScoreBText').textContent = sb.scoreB;
    };
  });
  body.querySelectorAll('[data-set-min]').forEach(btn => {
    btn.onclick = () => {
      stopScoreboardTimer();
      sb.secondsLeft = Number(btn.dataset.setMin) * 60;
      renderTeacherScoreboardTab(body);
    };
  });
  body.querySelector('#sbPeriodBtn').onclick = () => {
    sb.period = (sb.period % 5) + 1;
    renderTeacherScoreboardTab(body);
  };
  body.querySelector('#sbResetAllBtn').onclick = () => {
    if (!confirm('점수·세트·타이머를 모두 처음으로 되돌릴까요?')) return;
    stopScoreboardTimer();
    sb.scoreA = 0; sb.scoreB = 0; sb.period = 1; sb.secondsLeft = 600;
    renderTeacherScoreboardTab(body);
  };
  body.querySelector('#sbStartPauseBtn').onclick = () => {
    if (sb.running) stopScoreboardTimer();
    else {
      if (sb.secondsLeft <= 0) sb.secondsLeft = 600;
      startScoreboardTimer();
    }
    renderTeacherScoreboardTab(body);
  };
}

function renderTeacherClassTab(body) {
  const featured = new Set(state.teacherSettings.featuredClassSports);
  body.innerHTML = `
    <div class="card-grid cols-2">
      <section class="panel-card">
        <h3>학기 수업 종목 및 안내 문구 설정</h3>
        <div class="form-field mt-sm">
          <label for="tNoticeInput">메인 배너 안내 문구</label>
          <input type="text" id="tNoticeInput" value="${escapeHtml(state.teacherSettings.classNotice)}" />
        </div>
        <div class="form-field mt-sm">
          <label>홈 화면 수업 종목 선택 (3~6개 권장)</label>
          <div class="chip-row">
            ${state.wikiList.map(w => `
              <label class="pill-badge" style="cursor:pointer;">
                <input type="checkbox" value="${w.id}" class="feat-sport-chk" ${featured.has(w.id) ? 'checked' : ''} />
                ${escapeHtml(w.name)}
              </label>
            `).join('')}
          </div>
        </div>
        <button class="btn btn-primary mt-md" id="saveClassConfigBtn">설정 저장</button>
        <span id="saveClassMsg" class="text-accent" style="margin-left:0.6rem;font-weight:700;"></span>
      </section>

      <section class="panel-card">
        <h3>교실 전자칠판 전체화면 퀴즈</h3>
        <p class="muted-text mt-xs">교실 TV·전자칠판에 문항을 크게 띄우고 모둠 대항전 형식으로 정답을 공개하며 수업할 수 있습니다.</p>
        <div class="form-grid mt-sm">
          <div class="form-field">
            <label for="wbSportSelect">출제 범위</label>
            <select id="wbSportSelect">
              <option value="all">전 종목 통합 출제</option>
              ${state.wikiList.map(w => `<option value="${w.id}">${escapeHtml(w.name)}</option>`).join('')}
              <option value="lab">체육교과 · PAPS · 안전</option>
            </select>
          </div>
          <div class="form-field">
            <label for="wbCountSelect">문항 수</label>
            <select id="wbCountSelect">
              <option value="5">5문항</option>
              <option value="10" selected>10문항</option>
              <option value="15">15문항</option>
            </select>
          </div>
          <button class="btn btn-outline btn-lg full-width" id="launchFullscreenQuizBtn">전체화면 퀴즈 (교사 진행)</button>
          <div class="card-grid cols-2">
            <button type="button" class="btn btn-primary" id="launchTeacherLiveRaceBtn">실시간 QR 스피드 레이스</button>
            <button type="button" class="btn btn-outline" id="launchTeacherBuzzerBtn">칠판 터치 버저 대결</button>
          </div>
        </div>
      </section>
    </div>
  `;

  body.querySelector('#saveClassConfigBtn').onclick = () => {
    const selected = [...body.querySelectorAll('.feat-sport-chk:checked')].map(c => c.value);
    state.teacherSettings = {
      featuredClassSports: selected.length ? selected : ['soccer', 'basketball', 'volleyball'],
      classNotice: body.querySelector('#tNoticeInput').value.trim() || TEACHER_CONFIG.classNotice
    };
    storeSet(TEACHER_CONFIG.storageKeys.teacherSettings, JSON.stringify(state.teacherSettings));
    body.querySelector('#saveClassMsg').textContent = '저장됨';
  };

  body.querySelector('#launchTeacherLiveRaceBtn').onclick = () => {
    state.quizSession = null;
    state.quizViewTab = 'race';
    state.liveJoinPin = '';
    navigateTo('quiz');
  };

  body.querySelector('#launchTeacherBuzzerBtn').onclick = () => {
    state.quizSession = null;
    state.quizViewTab = 'buzzer';
    state.liveJoinPin = '';
    navigateTo('quiz');
  };

  body.querySelector('#launchFullscreenQuizBtn').onclick = () => {
    const sp = body.querySelector('#wbSportSelect').value;
    const cnt = Number(body.querySelector('#wbCountSelect').value);
    let pool = sp === 'all' ? [...state.quizList] : state.quizList.filter(q => q.sportId === sp);
    if (!pool.length) pool = [...state.quizList];
    const picked = shuffleArray(pool).slice(0, cnt).map(prepareQuizQuestion);
    openFullscreenWhiteboardQuiz(picked);
  };
}

function openFullscreenWhiteboardQuiz(questions) {
  const overlay = document.getElementById('fullscreenQuizOverlay');
  overlay.classList.remove('hidden');
  if (document.documentElement.requestFullscreen) {
    document.documentElement.requestFullscreen().catch(() => {});
  }

  let idx = 0;
  let revealed = false;
  let closed = false;

  // 키보드·프레젠터 리모컨: → / Space / PageDown 다음, ← / PageUp 이전, Enter 정답 공개, Esc 종료
  const closeOverlay = (fromPopState = false) => {
    if (closed) return;
    closed = true;
    overlay.innerHTML = '';
    overlay.classList.add('hidden');
    document.removeEventListener('keydown', onKey);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    window.__PE_AI_CLEAR_MODAL_CLOSE__?.(fromPopState);
  };
  window.__PE_AI_REGISTER_MODAL_CLOSE__?.(() => closeOverlay(true));
  const onKey = (e) => {
    if (overlay.classList.contains('hidden')) { document.removeEventListener('keydown', onKey); return; }
    if (['ArrowRight', 'PageDown', ' '].includes(e.key)) {
      e.preventDefault();
      if (!revealed) { revealed = true; renderSlide(); }
      else if (idx + 1 < questions.length) { idx++; revealed = false; renderSlide(); }
    } else if (['ArrowLeft', 'PageUp'].includes(e.key)) {
      e.preventDefault();
      if (idx > 0) { idx--; revealed = false; renderSlide(); }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      revealed = !revealed; renderSlide();
    } else if (e.key === 'Escape') {
      closeOverlay(false);
    }
  };
  document.addEventListener('keydown', onKey);

  const renderSlide = () => {
    const q = questions[idx];
    overlay.innerHTML = `
      <div class="flex-between">
        <div>
          <span class="pill-badge accent" style="font-size:1rem;">수업 퀴즈 · ${idx + 1} / ${questions.length}</span>
          <span class="pill-badge" style="font-size:1rem;margin-left:0.4rem;">${escapeHtml(q.sport)} · ${escapeHtml(q.difficulty)}</span>
        </div>
        <button class="btn btn-danger" id="closeWbOverlayBtn">종료</button>
      </div>

      <div style="margin:auto 0;padding:1.5rem 0;">
        <h2>Q${idx + 1}. ${escapeHtml(q.question)}</h2>
        <div class="option-grid cols-2 mt-md">
          ${q.options.map((opt, oi) => `
            <div class="fullscreen-opt ${revealed && oi === q.answerIndex ? 'reveal-answer' : ''}">
              <strong>${q.type === 'mcq' ? `${oi + 1}.` : ''}</strong> ${escapeHtml(opt)}
            </div>
          `).join('')}
        </div>

        ${revealed ? `
          <div class="panel-card mt-md" style="background:#064e3b;color:#ecfdf5;border-color:#22c55e;font-size:1.2rem;">
            <strong>정답: ${escapeHtml(q.options[q.answerIndex])}</strong>
            <p class="mt-xs">${escapeHtml(q.explanation)}</p>
          </div>
        ` : ''}
      </div>

      <div class="flex-between">
        <button class="btn btn-outline btn-lg" id="prevWbBtn" ${idx === 0 ? 'disabled' : ''}>이전 문항</button>
        <button class="btn btn-primary btn-lg" id="revealWbBtn">${revealed ? '정답 숨기기' : '정답 및 해설 공개'}</button>
        <button class="btn btn-secondary btn-lg" id="nextWbBtn">${idx + 1 < questions.length ? '다음 문항' : '마치기'}</button>
      </div>
      <p style="text-align:center;opacity:0.6;font-size:0.85rem;margin-top:0.6rem;">키보드·리모컨: → 정답 공개/다음 · ← 이전 · Esc 종료</p>
    `;

    overlay.querySelector('#closeWbOverlayBtn').onclick = () => closeOverlay(false);
    overlay.querySelector('#prevWbBtn').onclick = () => {
      if (idx > 0) { idx--; revealed = false; renderSlide(); }
    };
    overlay.querySelector('#revealWbBtn').onclick = () => {
      revealed = !revealed;
      renderSlide();
    };
    overlay.querySelector('#nextWbBtn').onclick = () => {
      if (idx + 1 < questions.length) {
        idx++;
        revealed = false;
        renderSlide();
      } else {
        closeOverlay();
      }
    };
  };

  renderSlide();
}

function renderTeacherQATab(body, refresh) {
  body.innerHTML = `
    <div class="card-grid cols-2">
      <section class="panel-card">
        <h3>질문·답변 추가 및 수정</h3>
        <form id="teacherQaForm" class="form-grid mt-sm">
          <input type="hidden" id="editQaId" value="" />
          <div class="card-grid cols-2">
            <div class="form-field">
              <label for="qaSportSelect">종목</label>
              <select id="qaSportSelect">
                ${state.wikiList.map(w => `<option value="${w.id}" data-sname="${escapeHtml(w.name)}">${escapeHtml(w.name)}</option>`).join('')}
                <option value="lab" data-sname="체육교과학습">체육교과학습</option>
                <option value="event" data-sname="스포츠 이벤트">스포츠 이벤트</option>
              </select>
            </div>
            <div class="form-field">
              <label for="qaCatSelect">분류</label>
              <select id="qaCatSelect">
                <option value="스포츠 종목별 규칙">스포츠 종목별 규칙</option>
                <option value="운동 기술 및 전술">운동 기술 및 전술</option>
                <option value="건강 및 체력">건강 및 체력</option>
                <option value="안전 및 스포츠 윤리">안전 및 스포츠 윤리</option>
                <option value="스포츠 역사 및 인물">스포츠 역사 및 인물</option>
                <option value="스포츠 이벤트">스포츠 이벤트</option>
              </select>
            </div>
          </div>
          <div class="form-field">
            <label for="qaQuestionInput">대표 질문</label>
            <input type="text" id="qaQuestionInput" required placeholder="예: 학교 체육대회 줄다리기 반칙 기준은?" />
          </div>
          <div class="form-field">
            <label for="qaKeywordsInput">검색 키워드 (쉼표로 구분)</label>
            <input type="text" id="qaKeywordsInput" placeholder="예: 줄다리기, 체육대회" />
          </div>
          <div class="form-field">
            <label for="qaShortInput">핵심 답변</label>
            <textarea id="qaShortInput" rows="2" required placeholder="요약 답변을 입력하세요."></textarea>
          </div>
          <div class="form-field">
            <label for="qaDetailInput">상세 설명</label>
            <textarea id="qaDetailInput" rows="3" placeholder="보충 설명이나 유의사항을 입력하세요."></textarea>
          </div>
          <div class="form-field">
            <label for="qaSourceInput">출처</label>
            <input type="text" id="qaSourceInput" value="체육과 수업 안내 자료" required />
          </div>
          <button type="submit" class="btn btn-primary">저장</button>
        </form>
      </section>

      <section class="panel-card">
        <h3>기존 답변 불러오기</h3>
        <input type="search" id="teacherSearchExistingQa" class="search-input mt-xs" placeholder="기존 질문 검색 (예: 오프사이드)" />
        <div id="existingQaResults" class="form-grid mt-sm">
          ${state.qaList.slice(0, 5).map(q => `
            <div class="rule-box flex-between">
              <span style="font-size:0.87rem;"><strong>[${escapeHtml(q.sport)}]</strong> ${escapeHtml(q.question)}</span>
              <button class="btn btn-sm btn-outline" data-load-qa="${q.id}">선택</button>
            </div>
          `).join('')}
        </div>
      </section>
    </div>
  `;

  const bindLoadBtns = () => {
    body.querySelectorAll('[data-load-qa]').forEach(btn => {
      btn.onclick = () => {
        const item = state.qaList.find(x => x.id === btn.dataset.loadQa);
        if (!item) return;
        body.querySelector('#editQaId').value = item.id;
        body.querySelector('#qaSportSelect').value = item.sportId || 'soccer';
        body.querySelector('#qaCatSelect').value = item.category;
        body.querySelector('#qaQuestionInput').value = item.question;
        body.querySelector('#qaKeywordsInput').value = (item.keywords || []).join(', ');
        body.querySelector('#qaShortInput').value = item.shortAnswer;
        body.querySelector('#qaDetailInput').value = item.detailAnswer || '';
        body.querySelector('#qaSourceInput').value = item.source;
      };
    });
  };
  bindLoadBtns();

  body.querySelector('#teacherSearchExistingQa').oninput = (e) => {
    const kw = e.target.value.trim().toLowerCase();
    const matches = state.qaList.filter(q => !kw || q.question.toLowerCase().includes(kw) || q.sport.toLowerCase().includes(kw)).slice(0, 6);
    body.querySelector('#existingQaResults').innerHTML = matches.map(q => `
      <div class="rule-box flex-between">
        <span style="font-size:0.87rem;"><strong>[${escapeHtml(q.sport)}]</strong> ${escapeHtml(q.question)}</span>
        <button class="btn btn-sm btn-outline" data-load-qa="${q.id}">선택</button>
      </div>
    `).join('');
    bindLoadBtns();
  };

  body.querySelector('#teacherQaForm').onsubmit = (e) => {
    e.preventDefault();
    const sel = body.querySelector('#qaSportSelect');
    const sportId = sel.value;
    const sportName = sel.options[sel.selectedIndex].dataset.sname || '공통';
    const existingId = body.querySelector('#editQaId').value;
    const id = SAFE_ID_RE.test(existingId) ? existingId : makeId('QA-T');

    const newItem = {
      id,
      sportId,
      sport: sportName,
      category: body.querySelector('#qaCatSelect').value,
      question: body.querySelector('#qaQuestionInput').value.trim(),
      altQuestions: [],
      keywords: body.querySelector('#qaKeywordsInput').value.split(',').map(s => s.trim()).filter(Boolean),
      shortAnswer: body.querySelector('#qaShortInput').value.trim(),
      detailAnswer: body.querySelector('#qaDetailInput').value.trim(),
      difficulty: '보통',
      relatedIds: [],
      source: body.querySelector('#qaSourceInput').value.trim(),
      verifiedDate: new Date().toISOString().slice(0, 10),
      verified: true
    };

    const cleanItem = sanitizeQA(newItem);
    if (!cleanItem) { alert('대표 질문과 핵심 답변을 입력해 주세요.'); return; }
    state.customQA = state.customQA.filter(x => x.id !== id).concat(cleanItem);
    storeSet(TEACHER_CONFIG.storageKeys.teacherCustomQA, JSON.stringify(state.customQA));
    rebuildMergedDatabases();
    alert('질문·답변이 저장되었습니다.');
    refresh();
  };
}

function renderTeacherQuizTab(body, refresh) {
  body.innerHTML = `
    <div class="card-grid cols-2">
      <section class="panel-card">
        <h3>퀴즈 문항 등록</h3>
        <form id="teacherQuizForm" class="form-grid mt-sm">
          <div class="card-grid cols-2">
            <div class="form-field">
              <label for="tqType">문항 유형</label>
              <select id="tqType">
                <option value="ox">OX 문항</option>
                <option value="mcq">4지선다 객관식</option>
              </select>
            </div>
            <div class="form-field">
              <label for="tqSport">종목</label>
              <select id="tqSport">
                ${state.wikiList.map(w => `<option value="${w.id}" data-sname="${escapeHtml(w.name)}">${escapeHtml(w.name)}</option>`).join('')}
                <option value="lab" data-sname="체육교과학습">체육교과학습</option>
              </select>
            </div>
          </div>
          <div class="form-field">
            <label for="tqQuestion">문제 지문</label>
            <input type="text" id="tqQuestion" required placeholder="출제할 문항을 입력하세요" />
          </div>
          <div id="tqMcqOptionsWrap" class="form-grid hidden">
            <input type="text" id="tqOpt0" placeholder="보기 1번" />
            <input type="text" id="tqOpt1" placeholder="보기 2번" />
            <input type="text" id="tqOpt2" placeholder="보기 3번" />
            <input type="text" id="tqOpt3" placeholder="보기 4번" />
          </div>
          <div class="form-field">
            <label for="tqAnswerIdx">정답 지정</label>
            <select id="tqAnswerIdx">
              <option value="0">O (맞다) / 객관식 1번</option>
              <option value="1">X (틀리다) / 객관식 2번</option>
              <option value="2">객관식 3번</option>
              <option value="3">객관식 4번</option>
            </select>
          </div>
          <div class="form-field">
            <label for="tqExp">해설</label>
            <textarea id="tqExp" rows="2" required placeholder="정답 및 오답 해설을 입력하세요."></textarea>
          </div>
          <button type="submit" class="btn btn-primary">문항 추가</button>
        </form>
      </section>

      <section class="panel-card">
        <h3>엑셀(CSV) 및 JSON 파일 관리</h3>
        <p class="muted-text mt-xs">엑셀·한셀·스프레드시트에서 편집 가능한 CSV 양식과 전체 설정 백업용 JSON 입출력을 지원합니다.</p>
        <div class="form-grid mt-md">
          <button class="btn btn-outline full-width" id="exportQuizCsvBtn">CSV 내보내기 (${state.quizList.length}문항)</button>
          <button class="btn btn-outline full-width" id="exportAllJsonBtn">백업 저장 (JSON)</button>

          <div class="rule-box mt-sm">
            <label for="importDataFile" style="font-weight:700;display:block;margin-bottom:0.35rem;">CSV 또는 JSON 파일 불러오기</label>
            <input type="file" id="importDataFile" accept=".json,.csv" />
          </div>
        </div>
      </section>
    </div>
  `;

  const typeSel = body.querySelector('#tqType');
  const mcqWrap = body.querySelector('#tqMcqOptionsWrap');
  typeSel.onchange = () => mcqWrap.classList.toggle('hidden', typeSel.value !== 'mcq');

  body.querySelector('#teacherQuizForm').onsubmit = (e) => {
    e.preventDefault();
    const qType = typeSel.value;
    const spSel = body.querySelector('#tqSport');
    const options = qType === 'ox'
      ? ['O (맞다)', 'X (틀리다)']
      : [0, 1, 2, 3].map(i => body.querySelector(`#tqOpt${i}`).value.trim() || `보기 ${i + 1}`);

    const newQuiz = {
      id: makeId('QZ-T'),
      type: qType,
      quizCategory: '종목별 경기 규칙 퀴즈',
      sportId: spSel.value,
      sport: spSel.options[spSel.selectedIndex].dataset.sname || '공통',
      difficulty: '보통',
      question: body.querySelector('#tqQuestion').value.trim(),
      options,
      answerIndex: Math.min(options.length - 1, Number(body.querySelector('#tqAnswerIdx').value)),
      explanation: body.querySelector('#tqExp').value.trim(),
      source: '교사 출제 문항',
      verifiedDate: new Date().toISOString().slice(0, 10),
      verified: true
    };

    const cleanQuiz = sanitizeQuiz(newQuiz);
    if (!cleanQuiz) { alert('문제 지문·보기·정답을 확인해 주세요.'); return; }
    state.customQuiz.push(cleanQuiz);
    storeSet(TEACHER_CONFIG.storageKeys.teacherCustomQuiz, JSON.stringify(state.customQuiz));
    rebuildMergedDatabases();
    alert('퀴즈 문항이 등록되었습니다.');
    refresh();
  };

  body.querySelector('#exportQuizCsvBtn').onclick = () => {
    const header = ['ID', '유형', '카테고리', '종목', '난이도', '문제', '보기1', '보기2', '보기3', '보기4', '정답번호(1부터)', '해설', '종목ID'];
    const csvEscape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = state.quizList.map(q => [
      q.id, q.type, q.quizCategory, q.sport, q.difficulty, q.question,
      q.options[0] || '', q.options[1] || '', q.options[2] || '', q.options[3] || '',
      q.answerIndex + 1, q.explanation, q.sportId
    ].map(csvEscape).join(','));
    const blob = new Blob(['\uFEFF' + [header.join(','), ...rows].join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    triggerDownload(blob, `SPORTS_TALK_퀴즈목록_${state.quizList.length}문항.csv`);
  };

  body.querySelector('#exportAllJsonBtn').onclick = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      teacherSettings: state.teacherSettings,
      customQA: state.customQA,
      customQuiz: state.customQuiz,
      customVideos: state.customVideos
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8;' });
    triggerDownload(blob, 'SPORTS_TALK_교사용백업.json');
  };

  body.querySelector('#importDataFile').onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await readTextFileSmart(file);
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.json')) {
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== 'object') throw new Error('JSON 백업 형식이 아닙니다.');
        const qaIn = sanitizeList(parsed.customQA, sanitizeQA);
        const quizIn = sanitizeList(parsed.customQuiz, sanitizeQuiz);
        const videoIn = sanitizeList(parsed.customVideos, sanitizeTeacherVideo);
        const skipped = (Array.isArray(parsed.customQA) ? parsed.customQA.length - qaIn.length : 0) +
          (Array.isArray(parsed.customQuiz) ? parsed.customQuiz.length - quizIn.length : 0) +
          (Array.isArray(parsed.customVideos) ? parsed.customVideos.length - videoIn.length : 0);
        if (!confirm(`백업 파일을 불러오면 이 기기의 교사 추가 자료가 백업 내용으로 바뀝니다.\n질문·답변 ${qaIn.length}건, 퀴즈 ${quizIn.length}문항, 수업 영상 ${videoIn.length}개${skipped ? ` (형식 오류 ${skipped}건 제외)` : ''}\n계속할까요?`)) return;
        state.customQA = qaIn;
        state.customQuiz = quizIn;
        state.customVideos = videoIn;
        if (parsed.teacherSettings) state.teacherSettings = sanitizeTeacherSettings(parsed.teacherSettings);
        storeSet(TEACHER_CONFIG.storageKeys.teacherCustomQA, JSON.stringify(state.customQA));
        storeSet(TEACHER_CONFIG.storageKeys.teacherCustomQuiz, JSON.stringify(state.customQuiz));
        storeSet(TEACHER_CONFIG.storageKeys.teacherCustomVideos, JSON.stringify(state.customVideos));
        storeSet(TEACHER_CONFIG.storageKeys.teacherSettings, JSON.stringify(state.teacherSettings));
        rebuildMergedDatabases();
        alert('JSON 백업 파일을 불러왔습니다.');
        refresh();
      } else if (lower.endsWith('.csv')) {
        const rows = parseCsv(text).filter(r => r.some(c => c.trim()));
        const nameToId = new Map(state.wikiList.map(w => [w.name, w.id]));
        const baseById = new Map(state.baseQuizList.map(q => [q.id, q]));
        let added = 0, updated = 0, unchanged = 0, skipped = 0;
        const errors = [];
        for (let i = 1; i < rows.length; i++) {
          const cols = rows[i].map(c => c.trim());
          if (!cols[5]) { skipped++; continue; }
          const typeRaw = (cols[1] || '').toLowerCase();
          const isOx = typeRaw === 'ox' || typeRaw === 'o/x' || typeRaw === 'ox퀴즈';
          const ans = parseAnswerCell(cols[10], isOx);
          const base = baseById.get(cols[0]);
          const sportId = SAFE_ID_RE.test(cols[12] || '') ? cols[12]
            : (nameToId.get(cols[3]) || base?.sportId || (cols[3] === '체육교과학습' ? 'lab' : 'general'));
          const item = sanitizeQuiz({
            id: cols[0], type: isOx ? 'ox' : 'mcq', quizCategory: cols[2], sportId, sport: cols[3], difficulty: cols[4],
            question: cols[5], options: isOx ? null : [cols[6], cols[7], cols[8], cols[9]],
            answerIndex: ans, explanation: cols[11], source: base?.source || 'CSV 가져오기'
          });
          if (!item) { skipped++; if (errors.length < 3) errors.push(`${i + 1}행`); continue; }
          // 원본 문항과 내용이 같으면 저장하지 않음 (내보낸 CSV를 그대로 다시 넣어도 저장 공간이 늘지 않음)
          if (base && base.question === item.question && base.answerIndex === item.answerIndex &&
              JSON.stringify(base.options) === JSON.stringify(item.options) && base.explanation === item.explanation) {
            unchanged++; continue;
          }
          const existingIdx = state.customQuiz.findIndex(q => q.id === item.id);
          if (existingIdx >= 0) { state.customQuiz[existingIdx] = item; updated++; }
          else { state.customQuiz.push(item); added++; }
        }
        if (!storeSet(TEACHER_CONFIG.storageKeys.teacherCustomQuiz, JSON.stringify(state.customQuiz))) {
          alert('브라우저 저장 공간이 부족하거나 저장이 막혀 있어 일부 내용이 저장되지 않았을 수 있습니다.');
        }
        rebuildMergedDatabases();
        alert(`CSV 불러오기 완료\n· 새 문항 ${added}개 · 수정 ${updated}개 · 변경 없음 ${unchanged}개${skipped ? `\n· 형식 오류로 건너뜀 ${skipped}개 (${errors.join(', ')}${skipped > errors.length ? ' 등' : ''})` : ''}\n\n정답 칸에는 객관식은 1~4, OX는 O 또는 X를 적어 주세요.`);
        refresh();
      } else {
        alert('.csv 또는 .json 파일만 불러올 수 있습니다.');
      }
    } catch (err) {
      alert('파일 형식을 확인해 주세요: ' + err.message);
    } finally {
      e.target.value = '';
    }
  };
}

// 정답 칸 해석: 객관식 1~4 / OX는 O·X·○·×·1·2 모두 허용
function parseAnswerCell(cell, isOx) {
  const v = String(cell ?? '').trim().toUpperCase();
  if (isOx) {
    if (['O', '○', '1', '맞다', 'TRUE', 'T'].includes(v) || v.startsWith('O ')) return 0;
    if (['X', '×', '2', '틀리다', 'FALSE', 'F'].includes(v) || v.startsWith('X ')) return 1;
    return NaN;
  }
  const n = parseInt(v, 10);
  return Number.isInteger(n) ? n - 1 : NaN;
}

// 한글 엑셀 기본 저장(CP949/EUC-KR)과 UTF-8을 모두 읽기
async function readTextFileSmart(file) {
  const buf = await file.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^﻿/, '');
  } catch (_) {
    try { return new TextDecoder('euc-kr').decode(buf); } catch (__) { return new TextDecoder().decode(buf); }
  }
}

function renderTeacherQrPrintTab(body) {
  const isWeb = location.href.startsWith('http');
  const defaultUrl = isWeb ? location.href.split('#')[0] : (TEACHER_CONFIG.publicDeployUrl || '');
  body.innerHTML = `
    <div class="card-grid cols-2">
      <section class="panel-card center-box">
        <h3>학생 접속용 짧은 주소 · QR코드</h3>
        <div class="rule-box school mt-xs">
          <span class="muted-text" style="font-size:0.8rem;">학생 노트북 주소창 입력용 초간단 주소</span>
          <div style="font-size:1.55rem;font-weight:900;color:var(--brand-primary);user-select:all;">v.gd/petalk</div>
        </div>
        <div class="form-field mt-sm" style="text-align:left;">
          <label for="qrUrlInput">QR 생성 대상 주소(URL)</label>
          <input type="url" id="qrUrlInput" value="${escapeHtml(defaultUrl)}" placeholder="https://v.gd/petalk" />
        </div>
        <div id="qrPreviewBox" class="mt-md">${defaultUrl ? generateQRCodeSVG(defaultUrl, 200) : '<p class="muted-text">배포한 웹 주소를 위 칸에 입력하면 QR코드가 만들어집니다.</p>'}</div>
        <button class="btn btn-outline btn-sm mt-sm" id="printQrSheetBtn">${ICONS.printer} <span>QR 인쇄</span></button>
      </section>

      <section class="panel-card">
        <h3>종목별 수업 유인물 인쇄</h3>
        <p class="muted-text mt-xs">우천 시 실내 이론 수업이나 수행평가 사전 안내 자료로 A4 인쇄할 수 있습니다.</p>
        <div class="form-field mt-sm">
          <label for="printSportSelect">종목 선택</label>
          <select id="printSportSelect">
            ${state.wikiList.map(w => `<option value="${w.id}">${escapeHtml(w.name)}</option>`).join('')}
          </select>
        </div>
        <button class="btn btn-primary full-width mt-sm" id="goPrintWikiBtn">학습지 인쇄</button>
      </section>
    </div>
  `;

  const qrInput = body.querySelector('#qrUrlInput');
  const qrBox = body.querySelector('#qrPreviewBox');
  qrInput.oninput = () => {
    const url = qrInput.value.trim() || defaultUrl;
    qrBox.innerHTML = url
      ? generateQRCodeSVG(url, 200)
      : '<p class="muted-text">배포한 웹 주소를 위 칸에 입력하면 QR코드가 만들어집니다.</p>';
  };
  body.querySelector('#printQrSheetBtn').onclick = () => {
    const url = qrInput.value.trim() || defaultUrl;
    if (!url || !qrBox.querySelector('svg')) {
      alert('먼저 유효한 접속 주소(URL)를 입력해 QR코드를 생성해 주세요.');
      qrInput.focus();
      return;
    }
    window.print();
  };
  body.querySelector('#goPrintWikiBtn').onclick = () => {
    state.selectedWikiId = body.querySelector('#printSportSelect').value;
    navigateTo('wiki');
    setTimeout(() => window.print(), 250);
  };
}

// RFC 4180 방식 CSV 파서: 셀 안 줄바꿈(엑셀 Alt+Enter)·따옴표·쉼표 처리
function parseCsv(text) {
  const rows = [];
  let row = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else cur += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cur); rows.push(row); row = []; cur = '';
    } else cur += ch;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // 바로 해제하면 일부 브라우저(사파리 등)에서 다운로드가 실패함
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

initApp();
