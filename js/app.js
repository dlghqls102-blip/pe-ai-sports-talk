import { TEACHER_CONFIG } from './config.js';
import { ICONS } from './icons.js';
import { SportsSearchEngine } from './korean-search.js';
import { renderCourtSVG, renderLabSVG } from './svg-diagrams.js';
import { generateQRCodeSVG } from './qr-svg.js';
import { renderGamesHub } from './games.js';

const state = {
  route: 'home',
  wikiList: [],
  eventList: [],
  labList: [],
  baseQaList: [],
  baseQuizList: [],
  qaList: [],
  quizList: [],
  searchEngine: null,

  selectedWikiId: null,
  wikiGroupFilter: '전체',
  wikiSearchKeyword: '',
  eventCatFilter: '전체',
  selectedEventId: null,
  labDomainFilter: '전체',

  chatMessages: [],
  quizSession: null,

  // 교사용 전광판 상태
  scoreboard: {
    teamA: '청팀',
    teamB: '백팀',
    scoreA: 0,
    scoreB: 0,
    period: 1,
    secondsLeft: 600,
    running: false,
    timerId: null
  },

  customQA: [],
  customQuiz: [],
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
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br/>');
}

function injectStaticIcons() {
  document.querySelectorAll('[data-icon]').forEach(el => {
    const key = el.dataset.icon;
    if (ICONS[key]) el.innerHTML = ICONS[key];
  });
}

function loadLocalData() {
  const keys = TEACHER_CONFIG.storageKeys;
  try {
    const savedTheme = localStorage.getItem(keys.theme) || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);

    const savedWb = localStorage.getItem(keys.whiteboard) === 'true';
    document.documentElement.setAttribute('data-whiteboard', String(savedWb));

    state.chatMessages = JSON.parse(localStorage.getItem(keys.chatHistory) || '[]');
    state.customQA = JSON.parse(localStorage.getItem(keys.teacherCustomQA) || '[]');
    state.customQuiz = JSON.parse(localStorage.getItem(keys.teacherCustomQuiz) || '[]');
    state.teacherSettings = JSON.parse(localStorage.getItem(keys.teacherSettings) || 'null') || {
      featuredClassSports: [...TEACHER_CONFIG.featuredClassSports],
      classNotice: TEACHER_CONFIG.classNotice
    };
    state.wrongQuizIds = JSON.parse(localStorage.getItem(keys.wrongNote) || '[]');
    state.quizHistory = JSON.parse(localStorage.getItem(keys.quizHistory) || '[]');
    const studyObj = JSON.parse(localStorage.getItem(keys.studyProgress) || '{}');
    state.completedLabIds = studyObj.completedLabIds || [];
    state.gameBestScores = studyObj.gameBestScores || {};
  } catch (e) {
    console.warn('저장소 초기화 기본값 적용:', e);
  }
}

function saveProgress() {
  localStorage.setItem(TEACHER_CONFIG.storageKeys.studyProgress, JSON.stringify({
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

async function initApp() {
  injectStaticIcons();
  loadLocalData();
  updateHeaderToggleLabels();

  let wikiRes, eventRes, labRes, qaRes, quizRes;
  if (window.__PE_AI_PRELOADED_DATA__) {
    ({ wikiRes, eventRes, labRes, qaRes, quizRes } = window.__PE_AI_PRELOADED_DATA__);
  } else {
    [wikiRes, eventRes, labRes, qaRes, quizRes] = await Promise.all([
      fetch('./data/sports-wiki.json').then(r => r.json()),
      fetch('./data/sports-events.json').then(r => r.json()),
      fetch('./data/sports-lab.json').then(r => r.json()),
      fetch('./data/qa-database.json').then(r => r.json()),
      fetch('./data/quiz-bank.json').then(r => r.json())
    ]);
  }

  state.wikiList = wikiRes;
  state.eventList = eventRes;
  state.labList = labRes;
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
  navigateTo('home');

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

function updateHeaderToggleLabels() {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const isWb = document.documentElement.getAttribute('data-whiteboard') === 'true';
  const themeBtn = document.getElementById('themeToggleBtn');
  const wbBtn = document.getElementById('whiteboardToggleBtn');
  if (themeBtn) themeBtn.innerHTML = `${isDark ? ICONS.sun : ICONS.moon} <span>${isDark ? '라이트' : '다크모드'}</span>`;
  if (wbBtn) wbBtn.innerHTML = `${ICONS.monitor} <span>${isWb ? '전자칠판 켜짐' : '전자칠판'}</span>`;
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

  document.addEventListener('click', (e) => {
    if (!inputEl.contains(e.target) && !listEl.contains(e.target)) {
      listEl.classList.add('hidden');
    }
  });
}

function bindGlobalEvents() {
  document.getElementById('brandHomeTrigger').onclick = () => navigateTo('home');

  document.querySelectorAll('#pcSidebarNav [data-route], #mobileBottomNav [data-route]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.selectedWikiId = null;
      navigateTo(btn.dataset.route);
    });
  });

  const drawer = document.getElementById('mobileDrawer');
  document.getElementById('mobileMoreBtn').onclick = () => drawer.classList.remove('hidden');
  document.getElementById('closeDrawerBtn').onclick = () => drawer.classList.add('hidden');
  drawer.addEventListener('click', (e) => {
    if (e.target === drawer) drawer.classList.add('hidden');
  });
  document.querySelectorAll('[data-drawer-route]').forEach(btn => {
    btn.onclick = () => {
      drawer.classList.add('hidden');
      navigateTo(btn.dataset.drawerRoute);
    };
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
    localStorage.setItem(TEACHER_CONFIG.storageKeys.theme, next);
    updateHeaderToggleLabels();
  };

  document.getElementById('whiteboardToggleBtn').onclick = () => {
    const cur = document.documentElement.getAttribute('data-whiteboard') === 'true';
    document.documentElement.setAttribute('data-whiteboard', String(!cur));
    localStorage.setItem(TEACHER_CONFIG.storageKeys.whiteboard, String(!cur));
    updateHeaderToggleLabels();
  };
}

function navigateTo(route) {
  if (state.quizSession?.timerId) {
    clearInterval(state.quizSession.timerId);
    state.quizSession.timerId = null;
  }
  state.route = route;

  document.querySelectorAll('[data-route]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.route === route);
  });

  const main = document.getElementById('appMain');
  window.scrollTo({ top: 0, behavior: 'instant' });

  switch (route) {
    case 'home': renderHome(main); break;
    case 'talk': renderTalk(main); break;
    case 'wiki': renderWiki(main); break;
    case 'event': renderEvents(main); break;
    case 'quiz': renderQuiz(main); break;
    case 'lab': renderLab(main); break;
    case 'game':
      renderGamesHub(main, {
        quizList: state.quizList,
        bestScores: state.gameBestScores,
        onRecordScore: (gameKey, val) => {
          if (typeof val === 'string') {
            state.gameBestScores[gameKey] = val;
          } else if (gameKey === 'matching') {
            const prev = state.gameBestScores.matching;
            if (!prev || val < prev) state.gameBestScores.matching = val;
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
// ① 홈 화면
// ============================================================================
function renderHome(container) {
  const daySeed = new Date().getDate();
  const dailyTipQA = state.qaList[(daySeed * 7) % state.qaList.length];
  const dailyQuiz = state.quizList[(daySeed * 11) % state.quizList.length];

  const featuredIds = state.teacherSettings?.featuredClassSports || TEACHER_CONFIG.featuredClassSports;
  const featuredSports = featuredIds.map(id => state.wikiList.find(w => w.id === id)).filter(Boolean);
  const popularSports = [...state.wikiList].sort((a, b) => a.popularRank - b.popularRank).slice(0, 8);
  const previewEvents = state.eventList.slice(0, 5);

  const recommendedPrompts = [
    '축구에서 오프사이드가 뭐야?',
    '농구에서 트래블링은 어떤 반칙이야?',
    '배구는 몇 명이서 해?',
    '피클볼은 어떻게 하는 거야?',
    '츄크볼과 핸드볼의 차이는 뭐야?',
    '운동하기 전에 준비운동을 왜 해야 해?',
    'PAPS 왕복오래달리기 잘 뛰는 요령이 있어?'
  ];

  container.innerHTML = `
    <section class="hero-banner">
      <span class="hero-eyebrow">${escapeHtml(TEACHER_CONFIG.slogan)}</span>
      <h1>체육 수업 규칙부터 종목 백과까지 한곳에서 찾아보세요</h1>
      <p>${escapeHtml(state.teacherSettings?.classNotice || TEACHER_CONFIG.classNotice)}</p>

      <form class="hero-search-bar" id="heroSearchForm">
        <div class="autocomplete-wrap" style="display:flex;flex:1;">
          <input
            type="text"
            id="heroSearchInput"
            placeholder="질문 입력 (예: 축구 옵사 걸리는 이유, 배드민턴 서브 위치, 심폐소생술 순서)"
            aria-label="메인 스포츠 질문 검색"
            autocomplete="off"
          />
          <div id="heroAutocomplete" class="autocomplete-list hidden" style="color:var(--text-primary);"></div>
        </div>
        <button type="submit" class="btn btn-primary">질문하기</button>
      </form>

      <div class="chip-row" aria-label="자주 찾는 질문">
        ${recommendedPrompts.map(q => `<button type="button" class="prompt-chip" data-ask="${escapeHtml(q)}">${escapeHtml(q)}</button>`).join('')}
      </div>
    </section>

    <div class="card-grid cols-2 mb-md">
      <section class="panel-card">
        <div class="card-top-row">
          <span class="pill-badge accent">오늘의 체육 상식</span>
          <span class="tag-chip">${escapeHtml(dailyTipQA.sport)}</span>
        </div>
        <h3>${escapeHtml(dailyTipQA.question)}</h3>
        <p class="mt-xs">${formatRichText(dailyTipQA.shortAnswer)}</p>
        <div class="btn-row mt-sm">
          <button class="btn btn-sm btn-outline" data-ask="${escapeHtml(dailyTipQA.question)}">자세히 보기</button>
        </div>
      </section>

      <section class="panel-card" id="homeDailyQuizBox">
        <div class="card-top-row">
          <span class="pill-badge accent">오늘의 확인 문제</span>
          <span class="tag-chip">${escapeHtml(dailyQuiz.sport)} · ${escapeHtml(dailyQuiz.difficulty)}</span>
        </div>
        <h3>${escapeHtml(dailyQuiz.question)}</h3>
        <div class="option-grid mt-sm">
          ${dailyQuiz.options.map((opt, idx) => `
            <button class="quiz-option-btn btn-sm" data-daily-idx="${idx}">${escapeHtml(opt)}</button>
          `).join('')}
        </div>
        <div id="homeDailyQuizResult" class="mt-xs"></div>
      </section>
    </div>

    <section class="mb-md">
      <div class="section-header">
        <div>
          <h2>이번 학기 수업 종목</h2>
        </div>
        <button class="btn btn-sm btn-outline" data-goto="wiki">전체 ${state.wikiList.length}개 종목 보기</button>
      </div>
      <div class="card-grid cols-3">
        ${featuredSports.map(s => `
          <article class="feature-card interactive-card" data-open-wiki="${s.id}">
            <div class="card-top-row">
              <span class="sport-emoji">${s.icon}</span>
              <span class="pill-badge">${escapeHtml(s.group)}</span>
            </div>
            <h3>${escapeHtml(s.name)}</h3>
            <p class="muted-text mt-xs">${escapeHtml(s.summary.slice(0, 62))}...</p>
          </article>
        `).join('')}
      </div>
    </section>

    <section class="mb-md">
      <div class="section-header">
        <h2>학습 메뉴</h2>
      </div>
      <div class="card-grid cols-4">
        <div class="feature-card interactive-card" data-goto="talk">
          <div class="num-badge mb-sm">${ICONS.chat}</div>
          <h3>스포츠 톡</h3>
          <p class="muted-text mt-xs">줄임말·오타까지 찾아주는 체육 질의응답 (${state.qaList.length}건)</p>
        </div>
        <div class="feature-card interactive-card" data-goto="quiz">
          <div class="num-badge mb-sm">${ICONS.checkCircle}</div>
          <h3>체육 퀴즈</h3>
          <p class="muted-text mt-xs">주제별 OX·객관식 문제 풀이와 오답 복습 (${state.quizList.length}문항)</p>
        </div>
        <div class="feature-card interactive-card" data-goto="lab">
          <div class="num-badge mb-sm">${ICONS.activity}</div>
          <h3>교과 · PAPS</h3>
          <p class="muted-text mt-xs">체력 운동 원리, 응급처치, 심박수·BMI 계산 (${state.completedLabIds.length}/${state.labList.length})</p>
        </div>
        <div class="feature-card interactive-card" data-goto="game">
          <div class="num-badge mb-sm">${ICONS.gamepad}</div>
          <h3>체육 게임</h3>
          <p class="muted-text mt-xs">심판 판정, 경기장 구역, 포지션 전술, 스피드 퀴즈 9종</p>
        </div>
      </div>
    </section>

    <div class="card-grid cols-2">
      <section class="panel-card">
        <div class="flex-between mb-sm">
          <h3>자주 찾는 종목</h3>
          <button class="btn btn-sm btn-outline" data-goto="wiki">백과사전</button>
        </div>
        <div class="chip-row">
          ${popularSports.map(s => `
            <button class="prompt-chip surface" data-open-wiki="${s.id}">${escapeHtml(s.name)}</button>
          `).join('')}
        </div>
      </section>

      <section class="panel-card">
        <div class="flex-between mb-sm">
          <h3>국내외 주요 대회</h3>
          <button class="btn btn-sm btn-outline" data-goto="event">전체 대회</button>
        </div>
        <div class="chip-row">
          ${previewEvents.map(ev => `
            <button class="prompt-chip surface" data-open-event="${ev.id}">${escapeHtml(ev.name)}</button>
          `).join('')}
        </div>
      </section>
    </div>
  `;

  const heroInput = container.querySelector('#heroSearchInput');
  const heroAc = container.querySelector('#heroAutocomplete');
  attachSearchAutocomplete(heroInput, heroAc);

  container.querySelector('#heroSearchForm').onsubmit = (e) => {
    e.preventDefault();
    const val = heroInput.value.trim();
    if (val) askChatbotAndOpen(val);
  };

  container.querySelectorAll('[data-ask]').forEach(btn => {
    btn.onclick = () => askChatbotAndOpen(btn.dataset.ask);
  });

  container.querySelectorAll('[data-goto]').forEach(el => {
    el.onclick = () => navigateTo(el.dataset.goto);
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
          <strong>${ok ? '정답입니다.' : '오답입니다. 해설을 확인해 보세요.'}</strong>
          <p>${escapeHtml(dailyQuiz.explanation)}</p>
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
      text: '현재 등록된 체육 지식 자료에서 일치하는 내용을 찾지 못했습니다. 아래 관련 질문을 선택하거나 다른 키워드로 검색해 보세요.',
      related: (result.relatedMatches || []).map(r => r.question)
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
  localStorage.setItem(TEACHER_CONFIG.storageKeys.chatHistory, JSON.stringify(state.chatMessages));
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
  inputField.focus();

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
    localStorage.setItem(TEACHER_CONFIG.storageKeys.chatHistory, JSON.stringify(state.chatMessages));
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
          <span>· 확인일: ${escapeHtml(msg.verifiedDate)}</span>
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
// ③ 종목 백과 (29종목)
// ============================================================================
function renderWiki(container) {
  if (state.selectedWikiId) {
    const sport = state.wikiList.find(w => w.id === state.selectedWikiId);
    if (sport) {
      renderWikiDetail(container, sport);
      return;
    }
  }

  const groups = ['전체', '구기 스포츠', '뉴스포츠', '기타 스포츠'];
  const filtered = state.wikiList.filter(s => {
    const matchGroup = state.wikiGroupFilter === '전체' || s.group === state.wikiGroupFilter;
    const kw = state.wikiSearchKeyword.trim().toLowerCase();
    const matchKw = !kw || s.name.toLowerCase().includes(kw) || s.englishName.toLowerCase().includes(kw) || s.summary.toLowerCase().includes(kw);
    return matchGroup && matchKw;
  });

  container.innerHTML = `
    <div class="section-header">
      <div>
        <h2>스포츠 백과사전</h2>
        <p class="muted-text">총 ${state.wikiList.length}개 종목의 공인 경기 규칙, 학교 수업 변형 규칙, 경기장 규격과 기본기를 정리했습니다.</p>
      </div>
    </div>

    <div class="panel-card mb-md">
      <div class="flex-between">
        <div class="chip-row" style="margin-top:0;">
          ${groups.map(g => `
            <button class="prompt-chip surface ${state.wikiGroupFilter === g ? 'active' : ''}" data-wiki-group="${g}">${g}</button>
          `).join('')}
        </div>
        <input
          type="search"
          id="wikiFilterInput"
          class="search-input"
          style="max-width:250px;"
          placeholder="종목명 검색"
          value="${escapeHtml(state.wikiSearchKeyword)}"
        />
      </div>
    </div>

    <div class="card-grid cols-3">
      ${filtered.map(s => `
        <article class="feature-card interactive-card" data-select-sport="${s.id}">
          <div class="card-top-row">
            <span class="sport-emoji">${s.icon}</span>
            <span class="pill-badge">${escapeHtml(s.group)}</span>
          </div>
          <h3>${escapeHtml(s.name)} <small class="muted-text" style="font-weight:500;">${escapeHtml(s.englishName)}</small></h3>
          <p class="muted-text mt-xs">${escapeHtml(s.summary)}</p>
          <div class="mt-sm" style="font-size:0.81rem;color:var(--brand-primary);font-weight:700;">
            ${escapeHtml(s.players.split(',')[0])} · 상세 보기
          </div>
        </article>
      `).join('')}
    </div>
  `;

  container.querySelectorAll('[data-wiki-group]').forEach(btn => {
    btn.onclick = () => {
      state.wikiGroupFilter = btn.dataset.wikiGroup;
      renderWiki(container);
    };
  });

  const filterInput = container.querySelector('#wikiFilterInput');
  filterInput.oninput = (e) => {
    state.wikiSearchKeyword = e.target.value;
    renderWiki(container);
    const el = container.querySelector('#wikiFilterInput');
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  };

  container.querySelectorAll('[data-select-sport]').forEach(card => {
    card.onclick = () => {
      state.selectedWikiId = card.dataset.selectSport;
      renderWiki(container);
    };
  });
}

function renderWikiDetail(container, s) {
  const relatedQuizCount = state.quizList.filter(q => q.sportId === s.id).length;

  container.innerHTML = `
    <div class="flex-between mb-sm no-print">
      <button class="btn btn-outline btn-sm" id="backWikiListBtn">← 종목 목록</button>
      <div class="btn-row">
        <button class="btn btn-primary btn-sm" id="playSportQuizBtn">${escapeHtml(s.name)} 퀴즈 (${relatedQuizCount}문항)</button>
        <button class="btn btn-outline btn-sm" id="askSportChatBtn">질문하기</button>
        <button class="btn btn-outline btn-sm" id="printWikiBtn">${ICONS.printer} <span>인쇄</span></button>
      </div>
    </div>

    <article class="panel-card mb-md">
      <div class="flex-between">
        <div>
          <span class="pill-badge accent">${escapeHtml(s.group)}</span>
          <h2 class="mt-xs">${escapeHtml(s.name)} (${escapeHtml(s.englishName)})</h2>
        </div>
        <span class="muted-text" style="font-size:0.79rem;">출처: ${escapeHtml(s.source)} · 확인일: ${escapeHtml(s.verifiedDate)}</span>
      </div>
      <p class="mt-sm" style="font-size:1.01rem;">${escapeHtml(s.summary)}</p>

      <div class="card-grid cols-3 mt-md">
        <div class="rule-box"><strong>경기 인원</strong><p class="mt-xs" style="font-size:0.91rem;">${escapeHtml(s.players)}</p></div>
        <div class="rule-box"><strong>경기장 규격</strong><p class="mt-xs" style="font-size:0.91rem;">${escapeHtml(s.courtSize)}</p></div>
        <div class="rule-box"><strong>경기 시간 · 세트</strong><p class="mt-xs" style="font-size:0.91rem;">${escapeHtml(s.duration)}</p></div>
      </div>

      <div class="mt-md">
        <h3>경기장 규격 및 전술 도식</h3>
        <div class="mt-xs">${renderCourtSVG(s.courtDiagramType)}</div>
      </div>

      <div class="mt-md">
        <h3>유래와 역사</h3>
        <p class="mt-xs">${escapeHtml(s.history)}</p>
      </div>

      <div class="mt-md">
        <h3>공식 경기 규칙과 학교 수업 변형 규칙</h3>
        <div class="rules-compare-grid">
          <div class="rule-box official">
            <strong>공인 경기 규칙</strong>
            <ul class="bullet-list">
              ${s.officialRules.map(r => `<li>${escapeHtml(r)}</li>`).join('')}
            </ul>
          </div>
          <div class="rule-box school">
            <strong>학교 체육 변형 규칙</strong>
            <ul class="bullet-list">
              ${s.schoolRules.map(r => `<li>${escapeHtml(r)}</li>`).join('')}
            </ul>
          </div>
        </div>
      </div>

      <div class="card-grid cols-2 mt-md">
        <div class="rule-box">
          <h3>주요 반칙</h3>
          <ul class="bullet-list">
            ${s.fouls.map(f => `<li>${escapeHtml(f)}</li>`).join('')}
          </ul>
        </div>
        <div class="rule-box">
          <h3>수업 안전수칙</h3>
          <ul class="bullet-list">
            ${s.safety.map(sf => `<li>${escapeHtml(sf)}</li>`).join('')}
          </ul>
        </div>
      </div>

      <div class="card-grid cols-2 mt-md">
        <div class="rule-box">
          <h3>기본 기술</h3>
          <ul class="bullet-list">
            ${s.skills.map(sk => `<li>${escapeHtml(sk)}</li>`).join('')}
          </ul>
        </div>
        <div class="rule-box">
          <h3>주요 전술</h3>
          <ul class="bullet-list">
            ${s.tactics.map(tc => `<li>${escapeHtml(tc)}</li>`).join('')}
          </ul>
        </div>
      </div>

      <div class="card-grid cols-2 mt-md">
        <div class="rule-box">
          <h3>필요 장비</h3>
          <p class="mt-xs">${s.equipment.map(e => `<span class="pill-badge" style="margin:0.16rem;">${escapeHtml(e)}</span>`).join('')}</p>
        </div>
        <div class="rule-box">
          <h3>대표 대회</h3>
          <p class="mt-xs">${s.competitions.map(c => `<span class="pill-badge accent" style="margin:0.16rem;">${escapeHtml(c)}</span>`).join('')}</p>
        </div>
      </div>

      <div class="mt-md">
        <h3>주요 용어</h3>
        <div class="card-grid cols-3 mt-xs">
          ${s.terms.map(t => `
            <div class="rule-box">
              <strong class="text-accent">${escapeHtml(t.term)}</strong>
              <p class="mt-xs" style="font-size:0.89rem;">${escapeHtml(t.desc)}</p>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="mt-md">
        <h3>자주 묻는 질문</h3>
        <div class="form-grid mt-xs">
          ${s.faqs.map(fq => `
            <div class="rule-box">
              <strong>Q. ${escapeHtml(fq.q)}</strong>
              <p class="mt-xs">A. ${escapeHtml(fq.a)}</p>
            </div>
          `).join('')}
        </div>
      </div>
    </article>
  `;

  container.querySelector('#backWikiListBtn').onclick = () => {
    state.selectedWikiId = null;
    renderWiki(container);
  };
  container.querySelector('#playSportQuizBtn').onclick = () => startCustomSportQuiz(s.id);
  container.querySelector('#askSportChatBtn').onclick = () => askChatbotAndOpen(`${s.name}의 공식 경기 규칙과 학교 체육 수업 변형 규칙은 어떻게 달라?`);
  container.querySelector('#printWikiBtn').onclick = () => window.print();
}

// ============================================================================
// ④ 주요 대회
// ============================================================================
function renderEvents(container) {
  const categories = ['전체', ...new Set(state.eventList.map(e => e.category))];
  const filtered = state.eventList.filter(e => state.eventCatFilter === '전체' || e.category === state.eventCatFilter);
  const activeEvent = state.selectedEventId ? state.eventList.find(e => e.id === state.selectedEventId) : null;

  container.innerHTML = `
    <div class="section-header">
      <div>
        <h2>국내외 주요 스포츠 대회</h2>
        <p class="muted-text">올림픽, 패럴림픽, 월드컵과 주요 프로리그의 개최 방식·역사·기록을 안내합니다.</p>
      </div>
    </div>

    <div class="panel-card mb-md">
      <div class="chip-row" style="margin-top:0;">
        ${categories.map(c => `
          <button class="prompt-chip surface ${state.eventCatFilter === c ? 'active' : ''}" data-ev-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>
        `).join('')}
      </div>
    </div>

    ${activeEvent ? `
      <article class="panel-card mb-md" style="border:1.5px solid var(--brand-primary);">
        <div class="flex-between">
          <div>
            <span class="pill-badge accent">${escapeHtml(activeEvent.category)}</span>
            <h3 class="mt-xs" style="font-size:1.3rem;">${escapeHtml(activeEvent.name)} (${escapeHtml(activeEvent.englishName)})</h3>
          </div>
          <button class="btn btn-sm btn-outline" id="closeEventDetailBtn">닫기</button>
        </div>
        <p class="mt-sm">${escapeHtml(activeEvent.history)}</p>
        <div class="card-grid cols-2 mt-md">
          <div class="rule-box"><strong>개최 주기 · 주관</strong><p class="mt-xs">${escapeHtml(activeEvent.cycle)} / ${escapeHtml(activeEvent.organizer)}</p></div>
          <div class="rule-box"><strong>개최지 흐름</strong><p class="mt-xs">${escapeHtml(activeEvent.hosts)}</p></div>
          <div class="rule-box"><strong>진행 방식</strong><p class="mt-xs">${formatRichText(activeEvent.format)}</p></div>
          <div class="rule-box"><strong>참가 규모</strong><p class="mt-xs">${escapeHtml(activeEvent.teams)}</p></div>
          <div class="rule-box"><strong>주요 결과 및 기록</strong><p class="mt-xs">${formatRichText(activeEvent.recentResults)}<br/>· ${escapeHtml(activeEvent.records)}</p></div>
          <div class="rule-box"><strong>일정 및 차기 대회</strong><p class="mt-xs">${escapeHtml(activeEvent.scheduleInfo)}<br/>· 다음 대회: <strong>${escapeHtml(activeEvent.nextEvent)}</strong></p></div>
        </div>
        <div class="flex-between mt-md">
          <span class="muted-text" style="font-size:0.79rem;">출처: ${escapeHtml(activeEvent.source)} · 기준일: ${escapeHtml(activeEvent.lastUpdated)}</span>
          <a href="${escapeHtml(activeEvent.officialUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-secondary">
            <span>공식 홈페이지</span> ${ICONS.external}
          </a>
        </div>
      </article>
    ` : ''}

    <div class="card-grid cols-3">
      ${filtered.map(ev => `
        <article class="feature-card interactive-card" data-pick-ev="${ev.id}">
          <div class="card-top-row">
            <span class="pill-badge accent">${escapeHtml(ev.category)}</span>
            <span class="muted-text" style="font-size:0.78rem;">${escapeHtml(ev.cycle.split('(')[0].trim())}</span>
          </div>
          <h3>${escapeHtml(ev.name)}</h3>
          <p class="muted-text mt-xs">${escapeHtml(ev.format.replace(/\*\*/g, '').slice(0, 68))}...</p>
          <div class="mt-sm" style="font-size:0.8rem;color:var(--brand-primary);font-weight:700;">
            상세 정보 보기
          </div>
        </article>
      `).join('')}
    </div>
  `;

  container.querySelectorAll('[data-ev-cat]').forEach(btn => {
    btn.onclick = () => {
      state.eventCatFilter = btn.dataset.evCat;
      renderEvents(container);
    };
  });

  container.querySelectorAll('[data-pick-ev]').forEach(card => {
    card.onclick = () => {
      state.selectedEventId = card.dataset.pickEv;
      renderEvents(container);
      window.scrollTo({ top: 0, behavior: 'smooth' });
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
// ⑤ 체육 퀴즈
// ============================================================================
function startCustomSportQuiz(sportId) {
  const pool = state.quizList.filter(q => q.sportId === sportId);
  const questions = (pool.length >= 5 ? pool : state.quizList).sort(() => Math.random() - 0.5).slice(0, Math.min(5, pool.length || 5));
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
    renderActiveQuizSession(container);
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
      <div>
        <h2>체육 퀴즈</h2>
        <p class="muted-text">총 ${state.quizList.length}문항 중에서 주제와 문항 수를 골라 점검해 보세요. 풀이 기록은 현재 브라우저에만 남습니다.</p>
      </div>
    </div>

    <div class="card-grid cols-2 mb-md">
      <section class="panel-card">
        <h3>퀴즈 설정</h3>
        <div class="form-grid mt-sm">
          <div class="form-field">
            <label for="quizModeSelect">주제 선택</label>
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
          <label style="display:flex;align-items:center;gap:0.5rem;font-weight:600;cursor:pointer;font-size:0.92rem;">
            <input type="checkbox" id="quizTimedCheck" />
            제한 시간 적용 (문항당 ${TEACHER_CONFIG.quizScoring.timeLimitSeconds}초)
          </label>
          <button class="btn btn-primary btn-lg full-width mt-xs" id="startQuizBtn">퀴즈 시작</button>
        </div>
      </section>

      <section class="panel-card">
        <h3>오답 복습 및 최근 기록</h3>
        <p class="muted-text mt-xs">보관된 오답 문항: <strong>${state.wrongQuizIds.length}문항</strong></p>
        ${state.wrongQuizIds.length > 0 ? `
          <button class="btn btn-secondary full-width mt-sm" id="retryWrongNoteBtn">틀린 문제 다시 풀기 (${state.wrongQuizIds.length}문항)</button>
        ` : `<div class="rule-box mt-sm">현재 보관된 오답 문항이 없습니다.</div>`}

        <div class="mt-md">
          <strong style="font-size:0.88rem;">최근 풀이 기록</strong>
          ${state.quizHistory.length === 0 ? `<p class="muted-text mt-xs">아직 완료한 기록이 없습니다.</p>` : `
            <ul class="bullet-list mt-xs">
              ${state.quizHistory.slice(0, 5).map(h => `
                <li>${escapeHtml(h.date)} · <strong>${escapeHtml(h.mode)}</strong> — ${h.score}점 (정답률 ${h.accuracy}%)</li>
              `).join('')}
            </ul>
          `}
        </div>
      </section>
    </div>
  `;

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

    const selected = pool.sort(() => Math.random() - 0.5).slice(0, Math.min(count, pool.length));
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
        questions: wrongPool.slice(0, 20),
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
    const accuracy = Math.round((qs.correctCount / total) * 100);

    if (!qs.savedHistory) {
      qs.savedHistory = true;
      state.quizHistory.unshift({
        date: new Date().toLocaleDateString('ko-KR'),
        mode: qs.title,
        score: qs.score,
        accuracy
      });
      state.quizHistory = state.quizHistory.slice(0, 20);
      localStorage.setItem(TEACHER_CONFIG.storageKeys.quizHistory, JSON.stringify(state.quizHistory));
      localStorage.setItem(TEACHER_CONFIG.storageKeys.wrongNote, JSON.stringify(state.wrongQuizIds));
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
          questions: [...qs.wrongItems],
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
    qs.timerId = setInterval(() => {
      qs.timeLeft--;
      if (badge) badge.textContent = `${qs.timeLeft}초`;
      if (fill) fill.style.width = `${Math.max(0, (qs.timeLeft / TEACHER_CONFIG.quizScoring.timeLimitSeconds) * 100)}%`;
      if (qs.timeLeft <= 0) submitAnswer(-1);
    }, 1000);
  }
}

// ============================================================================
// ⑥ 교과 · PAPS (심박수 · BMI 즉석 계산기 포함)
// ============================================================================
function renderLab(container) {
  const domains = ['전체', ...new Set(state.labList.map(l => l.domain))];
  const filtered = state.labList.filter(l => state.labDomainFilter === '전체' || l.domain === state.labDomainFilter);
  const progressPct = Math.round((state.completedLabIds.length / state.labList.length) * 100);

  container.innerHTML = `
    <div class="section-header">
      <div>
        <h2>체육 교과 및 PAPS 학습</h2>
        <p class="muted-text">2022 개정 체육과 교육과정의 체력·운동 원리·응급처치·스포츠 윤리와 PAPS 평가 기준을 다룹니다.</p>
      </div>
      <span class="pill-badge accent">학습 진도 ${state.completedLabIds.length} / ${state.labList.length} (${progressPct}%)</span>
    </div>

    <!-- 실용 계산 도구: 목표 심박수 & BMI 즉석 계산기 (저장 없음) -->
    <section class="panel-card mb-md">
      <div class="flex-between">
        <h3>유산소 목표 심박수 · 체질량지수(BMI) 계산기</h3>
        <span class="muted-text" style="font-size:0.78rem;">입력 수치는 계산에만 쓰이며 어디에도 저장되지 않습니다</span>
      </div>
      <div class="card-grid cols-4 mt-sm">
        <div class="form-field">
          <label for="calcAge">나이 (세)</label>
          <input type="number" id="calcAge" min="10" max="80" value="14" />
        </div>
        <div class="form-field">
          <label for="calcHeight">신장 (cm)</label>
          <input type="number" id="calcHeight" min="100" max="220" step="0.1" placeholder="예: 160" />
        </div>
        <div class="form-field">
          <label for="calcWeight">체중 (kg)</label>
          <input type="number" id="calcWeight" min="20" max="180" step="0.1" placeholder="예: 51.2" />
        </div>
        <div class="form-field" style="display:flex;align-items:flex-end;">
          <button type="button" class="btn btn-primary full-width" id="runFitnessCalcBtn">계산하기</button>
        </div>
      </div>
      <div id="fitnessCalcOutput" class="mt-sm muted-text">나이와 키·몸무게를 입력하면 적정 유산소 운동 심박수 구간과 BMI 수치를 바로 확인할 수 있습니다.</div>
    </section>

    <div class="panel-card mb-md">
      <div class="chip-row" style="margin-top:0;">
        ${domains.map(d => `
          <button class="prompt-chip surface ${state.labDomainFilter === d ? 'active' : ''}" data-lab-dom="${escapeHtml(d)}">${escapeHtml(d)}</button>
        `).join('')}
      </div>
    </div>

    <div class="form-grid">
      ${filtered.map(item => {
        const isDone = state.completedLabIds.includes(item.id);
        return `
          <article class="panel-card">
            <div class="flex-between">
              <div>
                <span class="tag-chip">${escapeHtml(item.domain)} · ${escapeHtml(item.gradeLevel)}</span>
                <h3 class="mt-xs">${escapeHtml(item.title)}</h3>
              </div>
              <button class="btn btn-sm ${isDone ? 'btn-primary' : 'btn-outline'}" data-toggle-lab="${item.id}">
                ${isDone ? '학습 완료' : '완료 표시'}
              </button>
            </div>

            <p class="mt-sm" style="font-weight:600;">${formatRichText(item.summary)}</p>
            <div class="mt-sm">${renderLabSVG(item.visualType)}</div>

            <ul class="bullet-list mt-sm">
              ${item.keyPoints.map(kp => `<li>${formatRichText(kp)}</li>`).join('')}
            </ul>

            <div class="rule-box school mt-sm">
              <strong>수업·일상 예시:</strong> ${escapeHtml(item.example)}
            </div>

            <div class="rule-box mt-sm" data-lab-quiz-box="${item.id}">
              <strong>확인 문제: ${escapeHtml(item.checkQuestion.q)}</strong>
              <div class="option-grid cols-2 mt-xs">
                ${item.checkQuestion.options.map((opt, idx) => `
                  <button class="quiz-option-btn btn-sm" data-lab-id="${item.id}" data-lab-opt="${idx}">${idx + 1}. ${escapeHtml(opt)}</button>
                `).join('')}
              </div>
              <div class="lab-q-feedback mt-xs"></div>
            </div>

            <div class="source-meta-bar">
              <span>출처: ${escapeHtml(item.source)} · 확인일: ${escapeHtml(item.verifiedDate)}</span>
            </div>
          </article>
        `;
      }).join('')}
    </div>
  `;

  container.querySelector('#runFitnessCalcBtn').onclick = () => {
    const age = Number(container.querySelector('#calcAge').value) || 14;
    const hCm = Number(container.querySelector('#calcHeight').value);
    const wKg = Number(container.querySelector('#calcWeight').value);
    const maxHr = 220 - age;
    const zoneLow = Math.round(maxHr * 0.6);
    const zoneHigh = Math.round(maxHr * 0.8);

    let bmiText = '신장(cm)과 체중(kg)을 함께 입력하면 BMI가 계산됩니다.';
    if (hCm >= 100 && wKg >= 20) {
      const hM = hCm / 100;
      const bmi = (wKg / (hM * hM)).toFixed(1);
      bmiText = `산출 BMI: <strong>${bmi} kg/m²</strong> (공식: ${wKg} ÷ ${hM.toFixed(2)}²)`;
    }

    container.querySelector('#fitnessCalcOutput').innerHTML = `
      <div class="rule-box official" style="color:var(--text-primary);">
        · 추정 최대심박수(220 - ${age}): <strong>분당 ${maxHr}회</strong> / 권장 유산소 운동 강도(60~80%): <strong>분당 ${zoneLow}~${zoneHigh}회</strong><br/>
        · ${bmiText}
      </div>
    `;
  };

  container.querySelectorAll('[data-lab-dom]').forEach(btn => {
    btn.onclick = () => {
      state.labDomainFilter = btn.dataset.labDom;
      renderLab(container);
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
          <strong>${ok ? '정답입니다.' : '오답입니다.'}</strong>
          <p>${escapeHtml(labObj.checkQuestion.explanation)}</p>
        </div>
      `;
    };
  });
}

// ============================================================================
// ⑧ 교사 도구 (수업 전광판·타이머 + 전자칠판 퀴즈쇼 + Q&A/퀴즈 관리 + QR/인쇄)
// ============================================================================
function renderTeacherMode(container, activeTab = 'class') {
  if (state.scoreboard.timerId && activeTab !== 'scoreboard') {
    clearInterval(state.scoreboard.timerId);
    state.scoreboard.timerId = null;
    state.scoreboard.running = false;
  }

  container.innerHTML = `
    <div class="section-header no-print">
      <div>
        <h2>교사 수업 도구</h2>
        <p class="muted-text">수업 종목 설정, 전체화면 퀴즈, 경기 전광판·타이머, 문항 편집 및 엑셀(CSV)·QR 인쇄를 관리합니다.</p>
      </div>
    </div>

    <div class="panel-card mb-md no-print">
      <div class="chip-row" style="margin-top:0;">
        <button class="prompt-chip surface ${activeTab === 'class' ? 'active' : ''}" data-t-tab="class">수업 설정 · 전체화면 퀴즈</button>
        <button class="prompt-chip surface ${activeTab === 'scoreboard' ? 'active' : ''}" data-t-tab="scoreboard">경기 전광판 · 타이머</button>
        <button class="prompt-chip surface ${activeTab === 'qa' ? 'active' : ''}" data-t-tab="qa">질문·답변 편집 (${state.customQA.length}건)</button>
        <button class="prompt-chip surface ${activeTab === 'quiz' ? 'active' : ''}" data-t-tab="quiz">퀴즈 등록 · CSV/JSON</button>
        <button class="prompt-chip surface ${activeTab === 'qrprint' ? 'active' : ''}" data-t-tab="qrprint">QR코드 · 학습지 인쇄</button>
      </div>
      <p class="muted-text mt-xs" style="font-size:0.79rem;">편집 내용은 현재 기기 브라우저에 바로 저장되며, 다른 교실 기기로 옮길 때는 JSON 백업 파일을 내보내어 불러오세요.</p>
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

function renderTeacherScoreboardTab(body) {
  const sb = state.scoreboard;
  const fmtTime = (sec) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  body.innerHTML = `
    <div class="scoreboard-panel">
      <div class="flex-between mb-sm">
        <span class="pill-badge" style="background:#1f2937;color:#e5e7eb;border-color:#374151;">체육관 · 운동장 수업 전광판</span>
        <div class="btn-row">
          <button class="btn btn-sm btn-outline" data-set-min="5">5분</button>
          <button class="btn btn-sm btn-outline" data-set-min="10">10분</button>
          <button class="btn btn-sm btn-outline" data-set-min="15">15분</button>
          <button class="btn btn-sm btn-danger" id="sbResetAllBtn">점수 초기화</button>
        </div>
      </div>

      <div class="timer-num" id="sbTimerDisplay">${fmtTime(sb.secondsLeft)}</div>
      <div class="btn-row justify-center mt-xs mb-md">
        <button class="btn btn-primary btn-sm" id="sbStartPauseBtn">${sb.running ? '일시정지' : '타이머 시작'}</button>
        <button class="btn btn-outline btn-sm" id="sbPeriodBtn">${sb.period}세트 / 쿼터 (+1)</button>
      </div>

      <div class="card-grid cols-2">
        <div class="panel-card" style="background:#1f2937;border-color:#374151;color:#fff;">
          <input type="text" id="sbTeamAInput" value="${escapeHtml(sb.teamA)}" style="background:transparent;border:none;color:#93c5fd;font-size:1.25rem;font-weight:800;text-align:center;width:100%;" />
          <div class="score-num mt-xs mb-sm" id="sbScoreAText">${sb.scoreA}</div>
          <div class="btn-row justify-center">
            <button class="btn btn-outline btn-sm" data-delta-a="-1">-1</button>
            <button class="btn btn-secondary" data-delta-a="1">+1</button>
            <button class="btn btn-secondary btn-sm" data-delta-a="2">+2</button>
            <button class="btn btn-secondary btn-sm" data-delta-a="3">+3</button>
          </div>
        </div>

        <div class="panel-card" style="background:#1f2937;border-color:#374151;color:#fff;">
          <input type="text" id="sbTeamBInput" value="${escapeHtml(sb.teamB)}" style="background:transparent;border:none;color:#fca5a5;font-size:1.25rem;font-weight:800;text-align:center;width:100%;" />
          <div class="score-num mt-xs mb-sm" id="sbScoreBText">${sb.scoreB}</div>
          <div class="btn-row justify-center">
            <button class="btn btn-outline btn-sm" data-delta-b="-1">-1</button>
            <button class="btn btn-primary" data-delta-b="1">+1</button>
            <button class="btn btn-primary btn-sm" data-delta-b="2">+2</button>
            <button class="btn btn-primary btn-sm" data-delta-b="3">+3</button>
          </div>
        </div>
      </div>
    </div>
  `;

  body.querySelector('#sbTeamAInput').onchange = (e) => { sb.teamA = e.target.value || '청팀'; };
  body.querySelector('#sbTeamBInput').onchange = (e) => { sb.teamB = e.target.value || '백팀'; };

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
      if (sb.timerId) { clearInterval(sb.timerId); sb.timerId = null; sb.running = false; }
      sb.secondsLeft = Number(btn.dataset.setMin) * 60;
      renderTeacherScoreboardTab(body);
    };
  });
  body.querySelector('#sbPeriodBtn').onclick = () => {
    sb.period = (sb.period % 5) + 1;
    renderTeacherScoreboardTab(body);
  };
  body.querySelector('#sbResetAllBtn').onclick = () => {
    if (sb.timerId) { clearInterval(sb.timerId); sb.timerId = null; }
    sb.scoreA = 0; sb.scoreB = 0; sb.period = 1; sb.running = false; sb.secondsLeft = 600;
    renderTeacherScoreboardTab(body);
  };
  body.querySelector('#sbStartPauseBtn').onclick = () => {
    if (sb.running) {
      clearInterval(sb.timerId);
      sb.timerId = null;
      sb.running = false;
      renderTeacherScoreboardTab(body);
    } else {
      sb.running = true;
      body.querySelector('#sbStartPauseBtn').textContent = '일시정지';
      sb.timerId = setInterval(() => {
        if (sb.secondsLeft > 0) {
          sb.secondsLeft--;
          const disp = body.querySelector('#sbTimerDisplay');
          if (disp) disp.textContent = fmtTime(sb.secondsLeft);
        } else {
          clearInterval(sb.timerId);
          sb.timerId = null;
          sb.running = false;
          renderTeacherScoreboardTab(body);
        }
      }, 1000);
    }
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
        <button class="btn btn-primary mt-md" id="saveClassConfigBtn">설정 적용</button>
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
          <button class="btn btn-secondary btn-lg full-width" id="launchFullscreenQuizBtn">전체화면 퀴즈 열기</button>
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
    localStorage.setItem(TEACHER_CONFIG.storageKeys.teacherSettings, JSON.stringify(state.teacherSettings));
    body.querySelector('#saveClassMsg').textContent = '저장됨';
  };

  body.querySelector('#launchFullscreenQuizBtn').onclick = () => {
    const sp = body.querySelector('#wbSportSelect').value;
    const cnt = Number(body.querySelector('#wbCountSelect').value);
    let pool = sp === 'all' ? [...state.quizList] : state.quizList.filter(q => q.sportId === sp);
    if (!pool.length) pool = [...state.quizList];
    const picked = pool.sort(() => Math.random() - 0.5).slice(0, cnt);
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
    `;

    overlay.querySelector('#closeWbOverlayBtn').onclick = () => {
      overlay.classList.add('hidden');
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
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
        overlay.classList.add('hidden');
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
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
          <button type="submit" class="btn btn-primary">저장하기</button>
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
    const id = existingId || `QA-T${Date.now().toString().slice(-5)}`;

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

    state.customQA = state.customQA.filter(x => x.id !== id).concat(newItem);
    localStorage.setItem(TEACHER_CONFIG.storageKeys.teacherCustomQA, JSON.stringify(state.customQA));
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
          <button class="btn btn-outline full-width" id="exportQuizCsvBtn">퀴즈 전체 엑셀(CSV) 다운로드 (${state.quizList.length}문항)</button>
          <button class="btn btn-outline full-width" id="exportAllJsonBtn">교사 설정·추가 문항 JSON 백업 저장</button>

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
      id: `QZ-T${Date.now().toString().slice(-5)}`,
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

    state.customQuiz.push(newQuiz);
    localStorage.setItem(TEACHER_CONFIG.storageKeys.teacherCustomQuiz, JSON.stringify(state.customQuiz));
    rebuildMergedDatabases();
    alert('퀴즈 문항이 등록되었습니다.');
    refresh();
  };

  body.querySelector('#exportQuizCsvBtn').onclick = () => {
    const header = ['ID', '유형', '카테고리', '종목', '난이도', '문제', '보기1', '보기2', '보기3', '보기4', '정답번호(1부터)', '해설'];
    const csvEscape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = state.quizList.map(q => [
      q.id, q.type, q.quizCategory, q.sport, q.difficulty, q.question,
      q.options[0] || '', q.options[1] || '', q.options[2] || '', q.options[3] || '',
      q.answerIndex + 1, q.explanation
    ].map(csvEscape).join(','));
    const blob = new Blob(['\uFEFF' + [header.join(','), ...rows].join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    triggerDownload(blob, `SPORTS_TALK_퀴즈목록_${state.quizList.length}문항.csv`);
  };

  body.querySelector('#exportAllJsonBtn').onclick = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      teacherSettings: state.teacherSettings,
      customQA: state.customQA,
      customQuiz: state.customQuiz
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8;' });
    triggerDownload(blob, 'SPORTS_TALK_교사용백업.json');
  };

  body.querySelector('#importDataFile').onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    try {
      if (file.name.endsWith('.json')) {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed.customQA)) state.customQA = parsed.customQA;
        if (Array.isArray(parsed.customQuiz)) state.customQuiz = parsed.customQuiz;
        if (parsed.teacherSettings) state.teacherSettings = parsed.teacherSettings;
        localStorage.setItem(TEACHER_CONFIG.storageKeys.teacherCustomQA, JSON.stringify(state.customQA));
        localStorage.setItem(TEACHER_CONFIG.storageKeys.teacherCustomQuiz, JSON.stringify(state.customQuiz));
        localStorage.setItem(TEACHER_CONFIG.storageKeys.teacherSettings, JSON.stringify(state.teacherSettings));
        rebuildMergedDatabases();
        alert('JSON 백업 파일을 불러왔습니다.');
        refresh();
      } else if (file.name.endsWith('.csv')) {
        const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim());
        let added = 0;
        for (let i = 1; i < lines.length; i++) {
          const cols = parseCsvLine(lines[i]);
          if (cols.length >= 11 && cols[5]) {
            const qType = cols[1] === 'ox' ? 'ox' : 'mcq';
            const opts = qType === 'ox' ? ['O (맞다)', 'X (틀리다)'] : [cols[6], cols[7], cols[8], cols[9]].filter(Boolean);
            state.customQuiz.push({
              id: cols[0] || `QZ-CSV-${i}`,
              type: qType,
              quizCategory: cols[2] || '스포츠 상식 퀴즈',
              sportId: 'general',
              sport: cols[3] || '공통',
              difficulty: cols[4] || '보통',
              question: cols[5],
              options: opts,
              answerIndex: Math.max(0, Number(cols[10]) - 1),
              explanation: cols[11] || '교사 등록 해설',
              source: 'CSV 가져오기',
              verifiedDate: new Date().toISOString().slice(0, 10),
              verified: true
            });
            added++;
          }
        }
        localStorage.setItem(TEACHER_CONFIG.storageKeys.teacherCustomQuiz, JSON.stringify(state.customQuiz));
        rebuildMergedDatabases();
        alert(`CSV 파일에서 ${added}문항을 불러왔습니다.`);
        refresh();
      }
    } catch (err) {
      alert('파일 형식을 확인해 주세요: ' + err.message);
    }
  };
}

function renderTeacherQrPrintTab(body) {
  const defaultUrl = location.href.startsWith('http') ? location.href.split('#')[0] : 'https://username.github.io/pe-ai-sports-talk/';
  body.innerHTML = `
    <div class="card-grid cols-2">
      <section class="panel-card center-box">
        <h3>학생 접속용 QR코드 생성</h3>
        <p class="muted-text mt-xs">태블릿·스마트폰 카메라로 스캔해 바로 접속할 수 있도록 전자칠판에 띄우거나 인쇄할 수 있습니다.</p>
        <div class="form-field mt-sm" style="text-align:left;">
          <label for="qrUrlInput">접속 주소(URL)</label>
          <input type="url" id="qrUrlInput" value="${escapeHtml(defaultUrl)}" />
        </div>
        <div id="qrPreviewBox" class="mt-md">${generateQRCodeSVG(defaultUrl, 200)}</div>
        <button class="btn btn-outline btn-sm mt-sm" id="printQrSheetBtn">${ICONS.printer} <span>QR 안내문 인쇄</span></button>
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
        <button class="btn btn-primary full-width mt-sm" id="goPrintWikiBtn">종목 학습지 열기 및 인쇄</button>
      </section>
    </div>
  `;

  const qrInput = body.querySelector('#qrUrlInput');
  const qrBox = body.querySelector('#qrPreviewBox');
  qrInput.oninput = () => {
    qrBox.innerHTML = generateQRCodeSVG(qrInput.value.trim() || defaultUrl, 200);
  };
  body.querySelector('#printQrSheetBtn').onclick = () => window.print();
  body.querySelector('#goPrintWikiBtn').onclick = () => {
    state.selectedWikiId = body.querySelector('#printSportSelect').value;
    navigateTo('wiki');
    setTimeout(() => window.print(), 250);
  };
}

function parseCsvLine(line) {
  const res = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else cur += ch;
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ',') { res.push(cur); cur = ''; }
      else cur += ch;
    }
  }
  res.push(cur);
  return res;
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

initApp();
