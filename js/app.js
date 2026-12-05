import { TEACHER_CONFIG } from './config.js';
import { SportsSearchEngine } from './korean-search.js';
import { renderCourtSVG, renderLabSVG } from './svg-diagrams.js';
import { generateQRCodeSVG } from './qr-svg.js';
import { renderGamesHub } from './games.js';

// ============================================================================
// 전역 애플리케이션 상태 (외부 서버 전송 없음 · 브라우저 LocalStorage 전용)
// ============================================================================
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

  // 백과·교과·이벤트 선택 상태
  selectedWikiId: null,
  wikiGroupFilter: '전체',
  wikiSearchKeyword: '',
  eventCatFilter: '전체',
  selectedEventId: null,
  labDomainFilter: '전체',

  // 챗봇 대화 내역
  chatMessages: [],

  // 퀴즈 진행 상태
  quizSession: null,

  // 로컬 저장 데이터
  customQA: [],
  customQuiz: [],
  teacherSettings: null,
  wrongQuizIds: [],
  completedLabIds: [],
  quizHistory: [],
  gameBestScores: {}
};

// 안전한 HTML 이스케이프 및 마크다운 굵은 글씨(**텍스트**) 변환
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
    console.warn('LocalStorage 초기화 중 기본값 사용:', e);
  }
}

function saveProgress() {
  const keys = TEACHER_CONFIG.storageKeys;
  localStorage.setItem(keys.studyProgress, JSON.stringify({
    completedLabIds: state.completedLabIds,
    gameBestScores: state.gameBestScores
  }));
}

// 기본 JSON 데이터와 교사용 로컬 추가/수정 데이터를 병합
function rebuildMergedDatabases() {
  const qaMap = new Map(state.baseQaList.map(item => [item.id, item]));
  for (const custom of state.customQA) {
    qaMap.set(custom.id, custom);
  }
  state.qaList = [...qaMap.values()];

  const quizMap = new Map(state.baseQuizList.map(item => [item.id, item]));
  for (const cq of state.customQuiz) {
    quizMap.set(cq.id, cq);
  }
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
    statsEl.textContent = `지식 ${state.qaList.length}개 · 퀴즈 ${state.quizList.length}문항 · 종목 ${state.wikiList.length}개`;
  }
}

async function initApp() {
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

  // 초기 환영 챗봇 메시지 세팅
  if (state.chatMessages.length === 0) {
    state.chatMessages.push({
      role: 'bot',
      type: 'welcome',
      text: '안녕하세요! 중학교 체육·스포츠 전문 지식 파트너 **SPORTS TALK**입니다.\n궁금한 종목 규칙, 반칙 기준, 수행평가 꿀팁, PAPS 체력 운동법을 자연스러운 문장으로 질문해 보세요!',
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

  // PWA 서비스 워커 등록
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

function updateHeaderToggleLabels() {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const isWb = document.documentElement.getAttribute('data-whiteboard') === 'true';
  const themeBtn = document.getElementById('themeToggleBtn');
  const wbBtn = document.getElementById('whiteboardToggleBtn');
  if (themeBtn) themeBtn.textContent = isDark ? '☀️ 라이트' : '🌙 다크';
  if (wbBtn) wbBtn.textContent = isWb ? '🖥️ 칠판모드 ON' : '🖥️ 칠판모드';
}

function bindGlobalEvents() {
  document.getElementById('brandHomeTrigger').onclick = () => navigateTo('home');

  document.querySelectorAll('#pcSidebarNav [data-route], #mobileBottomNav [data-route]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.selectedWikiId = null;
      navigateTo(btn.dataset.route);
    });
  });

  // 모바일 전체 메뉴 드로어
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

  // 상단 통합 검색 → SPORTS TALK 즉시 답변 연결
  document.getElementById('globalSearchForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('globalSearchInput');
    const q = input.value.trim();
    if (!q) return;
    input.value = '';
    askChatbotAndOpen(q);
  });

  // 테마 토글
  document.getElementById('themeToggleBtn').onclick = () => {
    const cur = document.documentElement.getAttribute('data-theme');
    const next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(TEACHER_CONFIG.storageKeys.theme, next);
    updateHeaderToggleLabels();
  };

  // 전자칠판 토글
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
// ① HOME — 메인 화면
// ============================================================================
function renderHome(container) {
  const daySeed = new Date().getDate();
  const dailyTipQA = state.qaList[(daySeed * 7) % state.qaList.length];
  const dailyQuiz = state.quizList[(daySeed * 11) % state.quizList.length];

  const featuredIds = state.teacherSettings?.featuredClassSports || TEACHER_CONFIG.featuredClassSports;
  const featuredSports = featuredIds
    .map(id => state.wikiList.find(w => w.id === id))
    .filter(Boolean);
  const popularSports = [...state.wikiList].sort((a, b) => a.popularRank - b.popularRank).slice(0, 8);
  const previewEvents = state.eventList.slice(0, 4);

  const recommendedPrompts = [
    '축구에서 오프사이드가 뭐야?',
    '농구에서 트래블링은 어떤 반칙이야?',
    '배구는 몇 명이서 해?',
    '피클볼은 어떻게 하는 거야?',
    '츄크볼과 핸드볼의 차이는 뭐야?',
    '올림픽은 왜 4년마다 열려?',
    '운동하기 전에 준비운동을 왜 해야 해?',
    'PAPS 왕복오래달리기 잘 뛰는 요령이 있어?'
  ];

  container.innerHTML = `
    <section class="hero-banner">
      <span class="hero-eyebrow">⚡ PE AI — SPORTS TALK · ${escapeHtml(TEACHER_CONFIG.slogan)}</span>
      <h1>궁금한 스포츠 규칙과 체육 상식,<br/>기다림 없이 바로 물어보세요!</h1>
      <p>${escapeHtml(state.teacherSettings?.classNotice || TEACHER_CONFIG.classNotice)}</p>

      <form class="hero-search-bar" id="heroSearchForm">
        <input
          type="text"
          id="heroSearchInput"
          placeholder="예: 축구 옵사이드가 뭐임? / 피클볼 키친 규칙 / 배드민턴 서브 위치"
          aria-label="메인 스포츠 질문 검색"
          autocomplete="off"
        />
        <button type="submit" class="btn btn-primary">바로 질문 →</button>
      </form>

      <div class="chip-row" aria-label="추천 질문">
        ${recommendedPrompts.map(q => `<button type="button" class="prompt-chip" data-ask="${escapeHtml(q)}">💬 ${escapeHtml(q)}</button>`).join('')}
      </div>
    </section>

    <!-- 오늘의 스포츠 상식 & 오늘의 원터치 퀴즈 -->
    <div class="card-grid cols-2 mb-md">
      <section class="panel-card">
        <div class="card-top-row">
          <span class="pill-badge accent">💡 오늘의 스포츠 상식</span>
          <span class="tag-chip">${escapeHtml(dailyTipQA.sport)}</span>
        </div>
        <h3>${escapeHtml(dailyTipQA.question)}</h3>
        <p class="mt-xs">${formatRichText(dailyTipQA.shortAnswer)}</p>
        <div class="btn-row mt-sm">
          <button class="btn btn-sm btn-outline" data-ask="${escapeHtml(dailyTipQA.question)}">상세 해설 &amp; 연관 질문 보기</button>
        </div>
      </section>

      <section class="panel-card" id="homeDailyQuizBox">
        <div class="card-top-row">
          <span class="pill-badge accent">🎯 오늘의 1분 체육 퀴즈</span>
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

    <!-- 이번 학기 중점 체육 수업 종목 바로가기 -->
    <section class="mb-md">
      <div class="section-header">
        <div>
          <span class="eyebrow-badge">CLASS FOCUS SPORTS</span>
          <h2>이번 학기 중점 수업 종목 바로가기</h2>
        </div>
        <button class="btn btn-sm btn-outline" data-goto="wiki">전체 ${state.wikiList.length}개 종목 백과 보기 →</button>
      </div>
      <div class="card-grid cols-3">
        ${featuredSports.map(s => `
          <article class="feature-card interactive-card" data-open-wiki="${s.id}">
            <div class="card-top-row">
              <span class="sport-emoji">${s.icon}</span>
              <span class="pill-badge">${escapeHtml(s.group)}</span>
            </div>
            <h3>${escapeHtml(s.name)}</h3>
            <p class="muted-text mt-xs">${escapeHtml(s.summary.slice(0, 58))}...</p>
          </article>
        `).join('')}
      </div>
    </section>

    <!-- 학습 메뉴 바로가기 -->
    <section class="mb-md">
      <div class="section-header">
        <div>
          <span class="eyebrow-badge">LEARNING HUB</span>
          <h2>핵심 학습 메뉴 바로가기</h2>
        </div>
      </div>
      <div class="card-grid cols-4">
        <div class="feature-card interactive-card" data-goto="talk">
          <div class="sport-emoji mb-sm">💬</div>
          <h3>SPORTS TALK</h3>
          <p class="muted-text">오타·줄임말도 알아듣는 체육 전문 지식 챗봇 (${state.qaList.length}개 답변)</p>
        </div>
        <div class="feature-card interactive-card" data-goto="quiz">
          <div class="sport-emoji mb-sm">🎯</div>
          <h3>SPORTS QUIZ</h3>
          <p class="muted-text">OX·객관식·타이머·오답노트 (${state.quizList.length}문항 수록)</p>
        </div>
        <div class="feature-card interactive-card" data-goto="lab">
          <div class="sport-emoji mb-sm">🧬</div>
          <h3>SPORTS LAB</h3>
          <p class="muted-text">2022 개정 교육과정 · PAPS · RICE 안전 (${state.completedLabIds.length}/${state.labList.length} 완료)</p>
        </div>
        <div class="feature-card interactive-card" data-goto="game">
          <div class="sport-emoji mb-sm">🎮</div>
          <h3>SPORTS GAME</h3>
          <p class="muted-text">심판 판정 · 전술 보드 · 월드컵 · 스피드 퀴즈 등 9종 완비</p>
        </div>
      </div>
    </section>

    <!-- 인기 종목 & 주요 스포츠 이벤트 -->
    <div class="card-grid cols-2">
      <section class="panel-card">
        <div class="flex-between mb-sm">
          <h3>🔥 인기 스포츠 종목</h3>
          <button class="btn btn-sm btn-outline" data-goto="wiki">더보기</button>
        </div>
        <div class="chip-row">
          ${popularSports.map(s => `
            <button class="prompt-chip surface" data-open-wiki="${s.id}">${s.icon} ${escapeHtml(s.name)}</button>
          `).join('')}
        </div>
      </section>

      <section class="panel-card">
        <div class="flex-between mb-sm">
          <h3>🏆 주요 국제·프로 스포츠 이벤트</h3>
          <button class="btn btn-sm btn-outline" data-goto="event">전체 17개 대회</button>
        </div>
        <div class="chip-row">
          ${previewEvents.map(ev => `
            <button class="prompt-chip surface" data-open-event="${ev.id}">${ev.icon} ${escapeHtml(ev.name)}</button>
          `).join('')}
        </div>
      </section>
    </div>
  `;

  // 이벤트 바인딩
  container.querySelector('#heroSearchForm').onsubmit = (e) => {
    e.preventDefault();
    const val = container.querySelector('#heroSearchInput').value.trim();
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

  // 오늘의 1분 퀴즈 채점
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
          <strong>${ok ? '정답입니다! 👏' : '아쉬워요! 해설을 확인해 보세요.'}</strong>
          <p>${escapeHtml(dailyQuiz.explanation)}</p>
        </div>
      `;
    };
  });
}

// ============================================================================
// ② SPORTS TALK — 자체 스포츠 지식 검색형 체육 전문 챗봇
// ============================================================================
function processUserChatQuestion(rawText) {
  const cleanUserText = rawText.trim();
  if (!cleanUserText) return;

  const result = state.searchEngine.search(cleanUserText);

  // 개인정보가 포함된 입력은 로컬 히스토리에도 원문 전화번호 등을 남기지 않도록 마스킹!
  const safeDisplayUserText = result.status === 'safety_blocked' && result.safetyAlert.type === 'privacy_warning'
    ? '[개인정보 보호를 위해 입력 문구가 자동 마스킹되었습니다]'
    : cleanUserText;

  state.chatMessages.push({ role: 'user', text: safeDisplayUserText });

  if (result.status === 'safety_blocked') {
    state.chatMessages.push({
      role: 'bot',
      type: 'safety',
      elapsedMs: result.elapsedMs,
      title: result.safetyAlert.title,
      text: result.safetyAlert.message
    });
  } else if (result.status === 'not_found' || !result.bestMatch) {
    state.chatMessages.push({
      role: 'bot',
      type: 'not_found',
      elapsedMs: result.elapsedMs,
      keywords: result.queryInfo.correctedTokens || [],
      text: '현재 PE AI의 검증된 스포츠 지식 데이터베이스에서 질문하신 내용과 충분히 일치하는 공식 답변을 찾지 못했습니다.\n(확인되지 않은 추측성 답변을 생성하지 않는 안전 원칙을 지키고 있습니다.)',
      related: (result.relatedMatches || []).map(r => r.question),
      wikiId: result.wikiShortcut?.id || null,
      wikiName: result.wikiShortcut?.name || null
    });
  } else if (result.status === 'ambiguous_sport') {
    state.chatMessages.push({
      role: 'bot',
      type: 'ambiguous',
      elapsedMs: result.elapsedMs,
      text: '종목마다 경기 인원과 코트 규격이 서로 달라요! 아래에서 궁금한 **종목을 선택**하시면 정확한 규칙을 바로 알려드릴게요.',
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
      elapsedMs: result.elapsedMs,
      confidence: result.confidence,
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

  // 최근 40개 메시지만 로컬 저장
  state.chatMessages = state.chatMessages.slice(-40);
  localStorage.setItem(TEACHER_CONFIG.storageKeys.chatHistory, JSON.stringify(state.chatMessages));
}

function renderTalk(container) {
  container.innerHTML = `
    <div class="chat-container">
      <div class="chat-notice-bar">
        <span>🛡️ <strong>투명성 안내:</strong> 외부 생성형 AI가 아닌 <strong>공식 경기규칙 기반 자체 검증 지식 검색 서비스</strong>입니다 (유료 API 0원 · 개인정보 입력 금지)</span>
        <button class="btn btn-sm btn-outline" id="clearChatBtn">대화 초기화</button>
      </div>

      <div class="chat-messages" id="chatMessagesBox" aria-live="polite">
        ${state.chatMessages.map(renderChatMessageHTML).join('')}
      </div>

      <form class="chat-input-bar" id="chatInputForm">
        <input
          type="text"
          id="chatInputField"
          class="search-input"
          placeholder="체육 질문 입력 (예: 축구 옵사 걸리는 이유 / 배드민턴 단식 복식 라인 차이 / 준비운동 이유)"
          aria-label="챗봇 질문 입력창"
          autocomplete="off"
        />
        <button type="submit" class="btn btn-primary">전송</button>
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
      text: '대화 내역을 초기화했습니다! 다시 궁금한 스포츠 질문을 입력하거나 아래 예시를 눌러보세요.',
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
    btn.onclick = () => {
      startCustomSportQuiz(btn.dataset.chatQuiz);
    };
  });
}

function renderChatMessageHTML(msg) {
  if (msg.role === 'user') {
    return `
      <div class="msg-row user">
        <div class="msg-avatar">나</div>
        <div class="msg-bubble">${escapeHtml(msg.text)}</div>
      </div>
    `;
  }

  if (msg.type === 'welcome') {
    return `
      <div class="msg-row bot">
        <div class="msg-avatar">PE</div>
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
        <div class="msg-avatar">🛡️</div>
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
        <div class="msg-avatar">PE</div>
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
        <div class="msg-avatar">🔎</div>
        <div class="msg-bubble">
          <div>${formatRichText(msg.text)}</div>
          <div class="source-meta-bar">
            <span>⚡ 검색 응답 ${msg.elapsedMs}ms</span>
            <span>• 공식 확인처: 대한체육회(sports.or.kr) · 종목별 협회 규정집</span>
          </div>
          ${msg.related?.length ? `
            <div class="mt-sm">
              <strong style="font-size:0.84rem;">추천 검증 질문:</strong>
              <div class="chip-row mt-xs">
                ${msg.related.map(r => `<button class="prompt-chip surface" data-chat-ask="${escapeHtml(r)}">${escapeHtml(r)}</button>`).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  // 정상 지식 검색 답변
  return `
    <div class="msg-row bot">
      <div class="msg-avatar">PE</div>
      <div class="msg-bubble">
        <div class="flex-between mb-sm">
          <span class="tag-chip">${escapeHtml(msg.sport)} · ${escapeHtml(msg.matchedQuestion)}</span>
          <span class="pill-badge">⚡ ${msg.elapsedMs}ms ${msg.wasTypoCorrected ? '· 오타 자동보정' : ''}</span>
        </div>
        <div>${formatRichText(msg.shortAnswer)}</div>
        ${msg.detailAnswer ? `<div class="answer-detail-box">${formatRichText(msg.detailAnswer)}</div>` : ''}

        <div class="source-meta-bar">
          <span>📌 출처: ${escapeHtml(msg.source)}</span>
          <span>• 확인일: ${escapeHtml(msg.verifiedDate)}</span>
          ${msg.keywords?.length ? `<span>• 키워드: #${msg.keywords.slice(0, 4).map(escapeHtml).join(' #')}</span>` : ''}
        </div>

        <div class="btn-row mt-sm">
          ${msg.wikiName ? `<button class="btn btn-sm btn-outline" data-chat-wiki="${escapeHtml(msg.sportId)}">📘 ${escapeHtml(msg.wikiName)} 백과사전 보기</button>` : ''}
          ${msg.sportId && msg.sportId !== 'event' ? `<button class="btn btn-sm btn-outline" data-chat-quiz="${escapeHtml(msg.sportId)}">🎯 관련 퀴즈 풀기</button>` : ''}
        </div>

        ${msg.related?.length ? `
          <div class="mt-sm">
            <span class="muted-text" style="font-size:0.8rem;font-weight:700;">이어서 많이 묻는 연관 질문:</span>
            <div class="chip-row mt-xs">
              ${msg.related.map(r => `<button class="prompt-chip surface" data-chat-ask="${escapeHtml(r)}">↪ ${escapeHtml(r)}</button>`).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

// ============================================================================
// ③ SPORTS WIKI — 스포츠 백과사전 (29개 전 종목 + 공식 vs 학교 변형 규칙 + SVG 도식)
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
        <span class="eyebrow-badge">VERIFIED SPORTS ENCYCLOPEDIA</span>
        <h2>스포츠 백과사전 (SPORTS WIKI · 총 ${state.wikiList.length}종목)</h2>
        <p class="muted-text">공식 경기 규칙과 학교 체육 수업 변형 규칙, 경기장 SVG 규격 도식, 핵심 기술과 안전수칙을 한눈에 학습하세요.</p>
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
          style="max-width:260px;"
          placeholder="종목명 빠른 찾기..."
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
          <div class="mt-sm" style="font-size:0.82rem;color:var(--brand-primary);font-weight:700;">
            👥 ${escapeHtml(s.players.split(',')[0])} → 상세 학습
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
      <button class="btn btn-outline btn-sm" id="backWikiListBtn">← 전체 종목 목록으로</button>
      <div class="btn-row">
        <button class="btn btn-primary btn-sm" id="playSportQuizBtn">🎯 ${escapeHtml(s.name)} 퀴즈 풀기 (${relatedQuizCount}문항)</button>
        <button class="btn btn-outline btn-sm" id="askSportChatBtn">💬 챗봇에 질문하기</button>
        <button class="btn btn-outline btn-sm" id="printWikiBtn">🖨️ 학습자료 인쇄</button>
      </div>
    </div>

    <article class="panel-card mb-md">
      <div class="flex-between">
        <div>
          <span class="pill-badge accent">${escapeHtml(s.group)}</span>
          <h2 class="mt-xs">${s.icon} ${escapeHtml(s.name)} (${escapeHtml(s.englishName)})</h2>
        </div>
        <span class="muted-text" style="font-size:0.8rem;">출처: ${escapeHtml(s.source)} · 확인일: ${escapeHtml(s.verifiedDate)}</span>
      </div>
      <p class="mt-sm" style="font-size:1.03rem;">${escapeHtml(s.summary)}</p>

      <div class="card-grid cols-3 mt-md">
        <div class="rule-box"><strong>👥 경기 인원</strong><p class="mt-xs" style="font-size:0.92rem;">${escapeHtml(s.players)}</p></div>
        <div class="rule-box"><strong>📏 경기장 규격</strong><p class="mt-xs" style="font-size:0.92rem;">${escapeHtml(s.courtSize)}</p></div>
        <div class="rule-box"><strong>⏱️ 경기 시간·세트</strong><p class="mt-xs" style="font-size:0.92rem;">${escapeHtml(s.duration)}</p></div>
      </div>

      <!-- 자체 제작 SVG 경기장 규격 및 전술 도식 -->
      <div class="mt-md">
        <h3>📐 경기장 규격 및 전술 핵심 도식 (SVG)</h3>
        <div class="mt-xs">${renderCourtSVG(s.courtDiagramType)}</div>
      </div>

      <!-- 스포츠의 역사 -->
      <div class="mt-md">
        <h3>📜 스포츠의 역사와 유래</h3>
        <p class="mt-xs">${escapeHtml(s.history)}</p>
      </div>

      <!-- 공식 규칙 vs 학교 체육 변형 규칙 명확 구분 -->
      <div class="mt-md">
        <h3>⚖️ 공식 경기 규칙 vs 학교 체육 수업 변형 규칙</h3>
        <div class="rules-compare-grid">
          <div class="rule-box official">
            <strong>🏅 공인 국제·협회 경기 규칙</strong>
            <ul class="bullet-list">
              ${s.officialRules.map(r => `<li>${escapeHtml(r)}</li>`).join('')}
            </ul>
          </div>
          <div class="rule-box school">
            <strong>🏫 학교 체육 수업 변형 규칙 (안전·전원참여)</strong>
            <ul class="bullet-list">
              ${s.schoolRules.map(r => `<li>${escapeHtml(r)}</li>`).join('')}
            </ul>
          </div>
        </div>
      </div>

      <!-- 주요 반칙 & 안전수칙 -->
      <div class="card-grid cols-2 mt-md">
        <div class="rule-box">
          <h3>🚫 주요 반칙 (파울·바이올레이션)</h3>
          <ul class="bullet-list">
            ${s.fouls.map(f => `<li>${escapeHtml(f)}</li>`).join('')}
          </ul>
        </div>
        <div class="rule-box">
          <h3>🛡️ 수업 안전수칙</h3>
          <ul class="bullet-list">
            ${s.safety.map(sf => `<li>${escapeHtml(sf)}</li>`).join('')}
          </ul>
        </div>
      </div>

      <!-- 기본 기술 & 주요 전술 -->
      <div class="card-grid cols-2 mt-md">
        <div class="rule-box">
          <h3>⚡ 기본 기술</h3>
          <ul class="bullet-list">
            ${s.skills.map(sk => `<li>${escapeHtml(sk)}</li>`).join('')}
          </ul>
        </div>
        <div class="rule-box">
          <h3>🧭 주요 전술</h3>
          <ul class="bullet-list">
            ${s.tactics.map(tc => `<li>${escapeHtml(tc)}</li>`).join('')}
          </ul>
        </div>
      </div>

      <!-- 필요 장비 & 대표 국제대회 -->
      <div class="card-grid cols-2 mt-md">
        <div class="rule-box">
          <h3>🎒 필요 장비 및 용구</h3>
          <p class="mt-xs">${s.equipment.map(e => `<span class="pill-badge" style="margin:0.18rem;">${escapeHtml(e)}</span>`).join('')}</p>
        </div>
        <div class="rule-box">
          <h3>🏆 대표적인 국내외 대회</h3>
          <p class="mt-xs">${s.competitions.map(c => `<span class="pill-badge accent" style="margin:0.18rem;">${escapeHtml(c)}</span>`).join('')}</p>
        </div>
      </div>

      <!-- 주요 스포츠 용어 -->
      <div class="mt-md">
        <h3>📖 주요 스포츠 용어 사전</h3>
        <div class="card-grid cols-3 mt-xs">
          ${s.terms.map(t => `
            <div class="rule-box">
              <strong class="text-accent">${escapeHtml(t.term)}</strong>
              <p class="mt-xs" style="font-size:0.9rem;">${escapeHtml(t.desc)}</p>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- 자주 묻는 질문 -->
      <div class="mt-md">
        <h3>❓ 학생들이 자주 묻는 핵심 질문 (FAQ)</h3>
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
// ④ SPORTS EVENT — 국내외 주요 스포츠 이벤트 (17개 대회·리그)
// ============================================================================
function renderEvents(container) {
  const categories = ['전체', ...new Set(state.eventList.map(e => e.category))];
  const filtered = state.eventList.filter(e => state.eventCatFilter === '전체' || e.category === state.eventCatFilter);
  const activeEvent = state.selectedEventId ? state.eventList.find(e => e.id === state.selectedEventId) : null;

  container.innerHTML = `
    <div class="section-header">
      <div>
        <span class="eyebrow-badge">GLOBAL &amp; KOREAN SPORTS EVENTS</span>
        <h2>주요 스포츠 이벤트 (SPORTS EVENT · 총 ${state.eventList.length}개)</h2>
        <p class="muted-text">올림픽·패럴림픽·월드컵부터 국내외 프로리그까지 개최 주기, 진행 방식, 검증된 기록과 공식 사이트를 안내합니다.</p>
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
      <article class="panel-card mb-md" style="border:2px solid var(--brand-primary);">
        <div class="flex-between">
          <div>
            <span class="pill-badge accent">${escapeHtml(activeEvent.category)}</span>
            <h3 class="mt-xs" style="font-size:1.35rem;">${activeEvent.icon} ${escapeHtml(activeEvent.name)} (${escapeHtml(activeEvent.englishName)})</h3>
          </div>
          <button class="btn btn-sm btn-outline" id="closeEventDetailBtn">닫기 ✕</button>
        </div>
        <p class="mt-sm">${escapeHtml(activeEvent.history)}</p>
        <div class="card-grid cols-2 mt-md">
          <div class="rule-box"><strong>🔄 개최 주기 &amp; 주관</strong><p class="mt-xs">${escapeHtml(activeEvent.cycle)} / ${escapeHtml(activeEvent.organizer)}</p></div>
          <div class="rule-box"><strong>🌍 개최 국가·도시 흐름</strong><p class="mt-xs">${escapeHtml(activeEvent.hosts)}</p></div>
          <div class="rule-box"><strong>⚙️ 대회 진행 방식</strong><p class="mt-xs">${formatRichText(activeEvent.format)}</p></div>
          <div class="rule-box"><strong>👥 참가 국가 및 팀 규모</strong><p class="mt-xs">${escapeHtml(activeEvent.teams)}</p></div>
          <div class="rule-box"><strong>🏅 대회 결과 &amp; 주요 기록</strong><p class="mt-xs">${formatRichText(activeEvent.recentResults)}<br/>• ${escapeHtml(activeEvent.records)}</p></div>
          <div class="rule-box"><strong>📅 주요 일정 &amp; 다음 대회</strong><p class="mt-xs">${escapeHtml(activeEvent.scheduleInfo)}<br/>• 차기 안내: <strong>${escapeHtml(activeEvent.nextEvent)}</strong></p></div>
        </div>
        <div class="flex-between mt-md">
          <span class="muted-text" style="font-size:0.8rem;">📌 출처: ${escapeHtml(activeEvent.source)} · 마지막 업데이트 확인일: ${escapeHtml(activeEvent.lastUpdated)} (미확인 경기 일정·결과 임의 생성 금지 준수)</span>
          <a href="${escapeHtml(activeEvent.officialUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-secondary">🌐 공식 사이트에서 실시간 일정 확인 ↗</a>
        </div>
      </article>
    ` : ''}

    <div class="card-grid cols-3">
      ${filtered.map(ev => `
        <article class="feature-card interactive-card" data-pick-ev="${ev.id}">
          <div class="card-top-row">
            <span class="sport-emoji">${ev.icon}</span>
            <span class="pill-badge">${escapeHtml(ev.cycle.split('(')[0].trim())}</span>
          </div>
          <h3>${escapeHtml(ev.name)}</h3>
          <p class="muted-text mt-xs">${escapeHtml(ev.format.replace(/\*\*/g, '').slice(0, 68))}...</p>
          <div class="mt-sm" style="font-size:0.8rem;color:var(--brand-primary);font-weight:700;">
            다음 대회·상세 방식 보기 → (확인일: ${escapeHtml(ev.lastUpdated)})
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
// ⑤ SPORTS QUIZ — 체육 퀴즈 (8개 카테고리 · 난이도 · 타이머 · 연속보너스 · 오답노트)
// ============================================================================
function startCustomSportQuiz(sportId) {
  const pool = state.quizList.filter(q => q.sportId === sportId);
  const questions = (pool.length >= 5 ? pool : state.quizList).sort(() => Math.random() - 0.5).slice(0, Math.min(5, pool.length || 5));
  state.quizSession = {
    title: `${pool[0]?.sport || '스포츠'} 집중 퀴즈`,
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
        <span class="eyebrow-badge">GAMIFIED PE ASSESSMENT</span>
        <h2>체육 퀴즈 (SPORTS QUIZ · 총 ${state.quizList.length}문항)</h2>
        <p class="muted-text">원하는 주제와 문항 수, 난이도, 시간 제한을 선택해 도전하세요. 개인 기록은 내 브라우저에만 안전하게 저장됩니다.</p>
      </div>
    </div>

    <div class="card-grid cols-2 mb-md">
      <section class="panel-card">
        <h3>⚙️ 새 퀴즈 게임 설정</h3>
        <div class="form-grid mt-sm">
          <div class="form-field">
            <label for="quizModeSelect">퀴즈 종류 선택</label>
            <select id="quizModeSelect">
              ${quizModes.map(m => `<option value="${m}">${m}</option>`).join('')}
            </select>
          </div>
          <div class="card-grid cols-2">
            <div class="form-field">
              <label for="quizCountSelect">출제 문제 수</label>
              <select id="quizCountSelect">
                <option value="5">5문제 (빠른 학습)</option>
                <option value="10" selected>10문제 (표준 도전)</option>
                <option value="20">20문제 (마스터 도전)</option>
              </select>
            </div>
            <div class="form-field">
              <label for="quizDiffSelect">난이도</label>
              <select id="quizDiffSelect">
                <option value="전체" selected>전체 난이도 혼합</option>
                <option value="쉬움">쉬움 (기초 탄탄)</option>
                <option value="보통">보통 (수행·필기 대비)</option>
                <option value="어려움">어려움 (심화 규칙)</option>
              </select>
            </div>
          </div>
          <label style="display:flex;align-items:center;gap:0.5rem;font-weight:700;cursor:pointer;">
            <input type="checkbox" id="quizTimedCheck" />
            ⏱️ 시간 제한 모드 켜기 (문항당 ${TEACHER_CONFIG.quizScoring.timeLimitSeconds}초 스릴 모드!)
          </label>
          <button class="btn btn-primary btn-lg full-width mt-xs" id="startQuizBtn">🚀 퀴즈 시작하기</button>
        </div>
      </section>

      <section class="panel-card">
        <h3>📊 나의 최근 학습 기록 &amp; 오답 복습</h3>
        <p class="muted-text mt-xs">저장된 오답 노트 문항: <strong>${state.wrongQuizIds.length}문항</strong></p>
        ${state.wrongQuizIds.length > 0 ? `
          <button class="btn btn-secondary full-width mt-sm" id="retryWrongNoteBtn">📝 틀렸던 문제만 다시 풀기 (${state.wrongQuizIds.length}문항)</button>
        ` : `<div class="rule-box mt-sm">아직 누적된 오답 문제가 없거나 모두 복습 완료했어요!</div>`}

        <div class="mt-md">
          <strong style="font-size:0.9rem;">최근 완료 기록 (최대 5회)</strong>
          ${state.quizHistory.length === 0 ? `<p class="muted-text mt-xs">첫 퀴즈에 도전해 보세요!</p>` : `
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
        title: '오답노트 집중 복습',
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

  // 종료 화면
  if (qs.currentIndex >= qs.questions.length) {
    const total = qs.questions.length;
    const accuracy = Math.round((qs.correctCount / total) * 100);

    // 기록 저장 (중복 방지 플래그)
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

    // 틀린 문제 종목 기반 복습 추천
    const reviewSportIds = [...new Set(qs.wrongItems.map(w => w.sportId).filter(id => id && id !== 'general' && id !== 'lab' && id !== 'event'))];

    container.innerHTML = `
      <div class="panel-card center-box">
        <div class="big-emoji">${accuracy >= 80 ? '🏆' : accuracy >= 50 ? '👍' : '🌱'}</div>
        <span class="pill-badge accent">${escapeHtml(qs.title)} 결과 리포트</span>
        <h2 class="mt-xs">최종 점수 ${qs.score}점 · 정답률 ${accuracy}%</h2>
        <p class="muted-text">총 ${total}문항 중 <strong>${qs.correctCount}문항 정답</strong> · 최대 연속 정답 <strong>🔥 ${qs.maxStreak}콤보</strong></p>

        <div class="btn-row justify-center mt-md">
          ${qs.wrongItems.length > 0 ? `<button class="btn btn-secondary" id="retrySessionWrongBtn">틀린 ${qs.wrongItems.length}문제 바로 다시 풀기</button>` : ''}
          <button class="btn btn-primary" id="newQuizSetupBtn">다른 퀴즈 설정하기</button>
        </div>

        ${reviewSportIds.length > 0 ? `
          <div class="mt-md">
            <strong>📘 추천 복습 스포츠 백과사전:</strong>
            <div class="chip-row justify-center mt-xs">
              ${reviewSportIds.map(sid => {
                const w = state.wikiList.find(x => x.id === sid);
                return w ? `<button class="prompt-chip surface" data-review-wiki="${w.id}">${w.icon} ${escapeHtml(w.name)} 규칙 복습하기</button>` : '';
              }).join('')}
            </div>
          </div>
        ` : `<p class="mt-md text-accent"><strong>완벽해요! 체육 교과 학습(SPORTS LAB)에서 심화 원리도 확인해 보세요.</strong></p>`}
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
          title: '방금 틀린 문제 복습',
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
        <button class="btn btn-sm btn-outline" id="exitQuizBtn">✕ 종료</button>
        <div class="btn-row">
          <span class="pill-badge">문항 ${qs.currentIndex + 1} / ${qs.questions.length}</span>
          <span class="pill-badge accent">점수 ${qs.score}점 (🔥 ${qs.streak}연속)</span>
          ${qs.timedMode ? `<span class="pill-badge" id="quizTimerBadge">⏱️ ${qs.timeLeft}초</span>` : ''}
        </div>
      </div>

      ${qs.timedMode ? `<div class="timer-track"><div class="timer-fill" id="quizTimerFill" style="width:100%;"></div></div>` : ''}

      <div class="mb-sm">
        <span class="tag-chip">${escapeHtml(curQ.sport)}</span>
        <span class="pill-badge">${escapeHtml(curQ.difficulty)} · ${escapeHtml(curQ.quizCategory)}</span>
      </div>

      <h3 style="font-size:1.22rem;">Q${qs.currentIndex + 1}. ${escapeHtml(curQ.question)}</h3>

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
      const gained = basePts + bonus;
      qs.score += gained;
      state.wrongQuizIds = state.wrongQuizIds.filter(id => id !== curQ.id);

      const pickedBtn = container.querySelector(`[data-qopt="${pickedIdx}"]`);
      if (pickedBtn) pickedBtn.classList.add('correct');

      container.querySelector('#quizStepFeedback').innerHTML = `
        <div class="feedback-banner is-correct">
          <strong>⭕ 정답입니다! (+${basePts}점 ${bonus > 0 ? `+ 연속보너스 ${bonus}점` : ''})</strong>
          <p class="mt-xs">${escapeHtml(curQ.explanation)}</p>
          <button class="btn btn-primary btn-sm mt-sm" id="nextQuizQBtn">${qs.currentIndex + 1 < qs.questions.length ? '다음 문제 →' : '최종 결과 보기 →'}</button>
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
          <strong>❌ ${pickedIdx === -1 ? '시간 초과!' : '오답입니다!'} 정답: [${escapeHtml(curQ.options[curQ.answerIndex])}]</strong>
          <p class="mt-xs">${escapeHtml(curQ.explanation)}</p>
          <button class="btn btn-primary btn-sm mt-sm" id="nextQuizQBtn">${qs.currentIndex + 1 < qs.questions.length ? '다음 문제 →' : '최종 결과 보기 →'}</button>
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
      if (badge) badge.textContent = `⏱️ ${qs.timeLeft}초`;
      if (fill) fill.style.width = `${Math.max(0, (qs.timeLeft / TEACHER_CONFIG.quizScoring.timeLimitSeconds) * 100)}%`;
      if (qs.timeLeft <= 0) {
        submitAnswer(-1);
      }
    }, 1000);
  }
}

// ============================================================================
// ⑥ SPORTS LAB — 2022 개정 체육과 교육과정 & PAPS 교과 학습 (18개 영역)
// ============================================================================
function renderLab(container) {
  const domains = ['전체', ...new Set(state.labList.map(l => l.domain))];
  const filtered = state.labList.filter(l => state.labDomainFilter === '전체' || l.domain === state.labDomainFilter);
  const progressPct = Math.round((state.completedLabIds.length / state.labList.length) * 100);

  container.innerHTML = `
    <div class="section-header">
      <div>
        <span class="eyebrow-badge">2022 REVISED PE CURRICULUM &amp; PAPS</span>
        <h2>체육 교과 학습 (SPORTS LAB · 18개 핵심 개념)</h2>
        <p class="muted-text">중학교 수행평가·필기평가 대비 건강체력, 운동체력, 운동 처방(FITT), RICE 응급처치, 스포츠 윤리, PAPS를 학습합니다.</p>
      </div>
      <span class="pill-badge accent">학습 완료 진도: ${state.completedLabIds.length} / ${state.labList.length} (${progressPct}%)</span>
    </div>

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
                <h3 class="mt-xs">${item.icon} ${escapeHtml(item.title)}</h3>
              </div>
              <button class="btn btn-sm ${isDone ? 'btn-primary' : 'btn-outline'}" data-toggle-lab="${item.id}">
                ${isDone ? '✅ 학습 완료됨' : '☐ 학습 완료 체크'}
              </button>
            </div>

            <p class="mt-sm" style="font-weight:600;">${formatRichText(item.summary)}</p>

            <div class="mt-sm">${renderLabSVG(item.visualType)}</div>

            <ul class="bullet-list mt-sm">
              ${item.keyPoints.map(kp => `<li>${formatRichText(kp)}</li>`).join('')}
            </ul>

            <div class="rule-box school mt-sm">
              <strong>💡 학교 수업·일상 예시:</strong> ${escapeHtml(item.example)}
            </div>

            <!-- 단원별 즉석 확인 문제 -->
            <div class="rule-box mt-sm" data-lab-quiz-box="${item.id}">
              <strong>✍️ 개념 확인 문제: ${escapeHtml(item.checkQuestion.q)}</strong>
              <div class="option-grid cols-2 mt-xs">
                ${item.checkQuestion.options.map((opt, idx) => `
                  <button class="quiz-option-btn btn-sm" data-lab-id="${item.id}" data-lab-opt="${idx}">${idx + 1}. ${escapeHtml(opt)}</button>
                `).join('')}
              </div>
              <div class="lab-q-feedback mt-xs"></div>
            </div>

            <div class="source-meta-bar">
              <span>📌 검증 출처: ${escapeHtml(item.source)} · 확인일: ${escapeHtml(item.verifiedDate)}</span>
            </div>
          </article>
        `;
      }).join('')}
    </div>
  `;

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
          <strong>${ok ? '정답입니다! 자동으로 단원 학습 완료 체크되었습니다.' : '오답입니다! 핵심 개념을 다시 확인해 보세요.'}</strong>
          <p>${escapeHtml(labObj.checkQuestion.explanation)}</p>
        </div>
      `;
    };
  });
}

// ============================================================================
// ⑧ TEACHER MODE — 교사용 수업 관리 · 콘텐츠 편집 · 전자칠판 퀴즈쇼 · QR · 인쇄 · CSV/JSON
// ============================================================================
function renderTeacherMode(container, activeTab = 'class') {
  container.innerHTML = `
    <div class="section-header no-print">
      <div>
        <span class="eyebrow-badge">PE TEACHER CLASSROOM CONSOLE</span>
        <h2>교사용 관리 기능 (TEACHER MODE)</h2>
        <p class="muted-text">코드 수정 없이 수업 종목 지정, 질문·퀴즈 추가/편집, 전자칠판 전체화면 퀴즈쇼, QR코드 생성, 엑셀(CSV)·JSON 연동을 수행합니다.</p>
      </div>
    </div>

    <div class="panel-card mb-md no-print">
      <div class="flex-between">
        <div class="chip-row" style="margin-top:0;">
          <button class="prompt-chip surface ${activeTab === 'class' ? 'active' : ''}" data-t-tab="class">🖥️ 수업 설정 &amp; 전자칠판 퀴즈쇼</button>
          <button class="prompt-chip surface ${activeTab === 'qa' ? 'active' : ''}" data-t-tab="qa">💬 질문·답변 추가/수정 (${state.customQA.length}건 편집됨)</button>
          <button class="prompt-chip surface ${activeTab === 'quiz' ? 'active' : ''}" data-t-tab="quiz">🎯 퀴즈 등록 &amp; 엑셀/JSON 내보내기</button>
          <button class="prompt-chip surface ${activeTab === 'qrprint' ? 'active' : ''}" data-t-tab="qrprint">📱 접속 QR코드 &amp; 학습지 인쇄</button>
        </div>
      </div>
      <p class="muted-text mt-xs" style="font-size:0.8rem;">🔒 보안 안내: 비인증 학생이나 외부 사용자가 공용 원본 데이터를 임의로 훼손할 수 없도록, 웹 편집본은 교사 PC 브라우저에 우선 저장되며 [JSON 내보내기]를 통해 검증된 GitHub 저장소에 안전하게 반영하는 구조입니다.</p>
    </div>

    <div id="teacherTabBody"></div>
  `;

  container.querySelectorAll('[data-t-tab]').forEach(btn => {
    btn.onclick = () => renderTeacherMode(container, btn.dataset.tTab);
  });

  const body = container.querySelector('#teacherTabBody');
  if (activeTab === 'class') renderTeacherClassTab(body);
  if (activeTab === 'qa') renderTeacherQATab(body, () => renderTeacherMode(container, 'qa'));
  if (activeTab === 'quiz') renderTeacherQuizTab(body, () => renderTeacherMode(container, 'quiz'));
  if (activeTab === 'qrprint') renderTeacherQrPrintTab(body);
}

function renderTeacherClassTab(body) {
  const featured = new Set(state.teacherSettings.featuredClassSports);
  body.innerHTML = `
    <div class="card-grid cols-2">
      <section class="panel-card">
        <h3>🏫 수업 종목 선택 및 안내 문구 설정</h3>
        <div class="form-field mt-sm">
          <label for="tNoticeInput">메인 화면 상단 수업 안내 문구</label>
          <input type="text" id="tNoticeInput" value="${escapeHtml(state.teacherSettings.classNotice)}" />
        </div>
        <div class="form-field mt-sm">
          <label>홈 화면 중점 수업 종목 체크 (권장 3~6개)</label>
          <div class="chip-row">
            ${state.wikiList.map(w => `
              <label class="pill-badge" style="cursor:pointer;">
                <input type="checkbox" value="${w.id}" class="feat-sport-chk" ${featured.has(w.id) ? 'checked' : ''} />
                ${w.icon} ${escapeHtml(w.name)}
              </label>
            `).join('')}
          </div>
        </div>
        <button class="btn btn-primary mt-md" id="saveClassConfigBtn">수업 설정 즉시 적용</button>
        <span id="saveClassMsg" class="text-accent" style="margin-left:0.6rem;font-weight:700;"></span>
      </section>

      <section class="panel-card">
        <h3>🎬 교실 전자칠판 전체화면 랜덤 퀴즈쇼</h3>
        <p class="muted-text mt-xs">체육관이나 교실 TV·전자칠판에 문제를 큼직하게 띄우고 모둠별 거수·화이트보드 대항전을 진행할 수 있습니다.</p>
        <div class="form-grid mt-sm">
          <div class="form-field">
            <label for="wbSportSelect">출제 범위 종목 선택</label>
            <select id="wbSportSelect">
              <option value="all">전 종목 통합 랜덤 출제</option>
              ${state.wikiList.map(w => `<option value="${w.id}">${w.icon} ${escapeHtml(w.name)} 전용</option>`).join('')}
              <option value="lab">🧬 체육교과학습·PAPS·안전 전용</option>
            </select>
          </div>
          <div class="form-field">
            <label for="wbCountSelect">문항 수</label>
            <select id="wbCountSelect">
              <option value="5">5문항 (도입 5분 퀴즈)</option>
              <option value="10" selected>10문항 (모둠 대항전)</option>
              <option value="15">15문항 (단원 총정리)</option>
            </select>
          </div>
          <button class="btn btn-secondary btn-lg full-width" id="launchFullscreenQuizBtn">🖥️ 전체화면 전자칠판 퀴즈쇼 시작</button>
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
    body.querySelector('#saveClassMsg').textContent = '✓ 저장 완료!';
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
          <span class="pill-badge accent" style="font-size:1rem;">🖥️ 전자칠판 수업 퀴즈 모드 · ${idx + 1} / ${questions.length}</span>
          <span class="pill-badge" style="font-size:1rem;margin-left:0.4rem;">${escapeHtml(q.sport)} · ${escapeHtml(q.difficulty)}</span>
        </div>
        <button class="btn btn-danger" id="closeWbOverlayBtn">전체화면 종료 ✕</button>
      </div>

      <div style="margin:auto 0;padding:1.5rem 0;">
        <h2>Q${idx + 1}. ${escapeHtml(q.question)}</h2>
        <div class="option-grid cols-2 mt-md">
          ${q.options.map((opt, oi) => `
            <div class="fullscreen-opt ${revealed && oi === q.answerIndex ? 'reveal-answer' : ''}">
              <strong>${q.type === 'mcq' ? `${oi + 1}번.` : ''}</strong> ${escapeHtml(opt)}
            </div>
          `).join('')}
        </div>

        ${revealed ? `
          <div class="panel-card mt-md" style="background:#064e3b;color:#ecfdf5;border-color:#10b981;font-size:1.25rem;">
            <strong>✅ 정답: ${escapeHtml(q.options[q.answerIndex])}</strong>
            <p class="mt-xs">${escapeHtml(q.explanation)}</p>
          </div>
        ` : ''}
      </div>

      <div class="flex-between">
        <button class="btn btn-outline btn-lg" id="prevWbBtn" ${idx === 0 ? 'disabled' : ''}>← 이전 문제</button>
        <button class="btn btn-primary btn-lg" id="revealWbBtn">${revealed ? '정답 숨기기' : '🔔 정답 및 해설 공개!'}</button>
        <button class="btn btn-secondary btn-lg" id="nextWbBtn">${idx + 1 < questions.length ? '다음 문제 →' : '퀴즈쇼 마침 🎉'}</button>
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
        <h3>➕ 새 질문·답변(Q&amp;A) 추가 또는 기존 ID 수정</h3>
        <form id="teacherQaForm" class="form-grid mt-sm">
          <input type="hidden" id="editQaId" value="" />
          <div class="card-grid cols-2">
            <div class="form-field">
              <label for="qaSportSelect">종목 선택</label>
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
            <input type="text" id="qaQuestionInput" required placeholder="예: 우리 학교 체육대회 줄다리기 로컬 규칙은 뭐야?" />
          </div>
          <div class="form-field">
            <label for="qaKeywordsInput">검색 키워드 (쉼표로 구분)</label>
            <input type="text" id="qaKeywordsInput" placeholder="예: 줄다리기, 체육대회, 로컬룰" />
          </div>
          <div class="form-field">
            <label for="qaShortInput">핵심 답변</label>
            <textarea id="qaShortInput" rows="2" required placeholder="핵심 요약 답변을 입력하세요."></textarea>
          </div>
          <div class="form-field">
            <label for="qaDetailInput">상세 설명</label>
            <textarea id="qaDetailInput" rows="3" placeholder="추가 설명이나 주의사항을 입력하세요."></textarea>
          </div>
          <div class="form-field">
            <label for="qaSourceInput">공식 출처</label>
            <input type="text" id="qaSourceInput" value="학교 체육과 수업 안내 자료" required />
          </div>
          <button type="submit" class="btn btn-primary">검증 데이터로 저장 및 검색엔진 즉시 반영</button>
        </form>
      </section>

      <section class="panel-card">
        <h3>✏️ 기존 답변 검색 후 불러와 수정하기</h3>
        <input type="search" id="teacherSearchExistingQa" class="search-input mt-xs" placeholder="수정할 기존 질문 키워드 입력 (예: 오프사이드)" />
        <div id="existingQaResults" class="form-grid mt-sm">
          ${state.qaList.slice(0, 5).map(q => `
            <div class="rule-box flex-between">
              <span style="font-size:0.88rem;"><strong>[${escapeHtml(q.sport)}]</strong> ${escapeHtml(q.question)}</span>
              <button class="btn btn-sm btn-outline" data-load-qa="${q.id}">불러오기</button>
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
        <span style="font-size:0.88rem;"><strong>[${escapeHtml(q.sport)}]</strong> ${escapeHtml(q.question)}</span>
        <button class="btn btn-sm btn-outline" data-load-qa="${q.id}">불러오기</button>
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
    alert(`저장 완료! 이제 챗봇과 검색창에서 "${newItem.question}" 질문을 바로 검색할 수 있습니다.`);
    refresh();
  };
}

function renderTeacherQuizTab(body, refresh) {
  body.innerHTML = `
    <div class="card-grid cols-2">
      <section class="panel-card">
        <h3>🎯 새 퀴즈 문항 직접 등록</h3>
        <form id="teacherQuizForm" class="form-grid mt-sm">
          <div class="card-grid cols-2">
            <div class="form-field">
              <label for="tqType">문항 유형</label>
              <select id="tqType">
                <option value="ox">OX 퀴즈</option>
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
            <input type="text" id="tqQuestion" required placeholder="퀴즈 문제를 입력하세요" />
          </div>
          <div id="tqMcqOptionsWrap" class="form-grid hidden">
            <input type="text" id="tqOpt0" placeholder="보기 1번" />
            <input type="text" id="tqOpt1" placeholder="보기 2번" />
            <input type="text" id="tqOpt2" placeholder="보기 3번" />
            <input type="text" id="tqOpt3" placeholder="보기 4번" />
          </div>
          <div class="form-field">
            <label for="tqAnswerIdx">정답 선택 (OX: 0=O, 1=X / 객관식: 0=1번 ~ 3=4번)</label>
            <select id="tqAnswerIdx">
              <option value="0">O (맞다) / 객관식 1번</option>
              <option value="1">X (틀리다) / 객관식 2번</option>
              <option value="2">객관식 3번</option>
              <option value="3">객관식 4번</option>
            </select>
          </div>
          <div class="form-field">
            <label for="tqExp">정답 및 오답 해설</label>
            <textarea id="tqExp" rows="2" required placeholder="학생들에게 보여줄 해설을 적어주세요."></textarea>
          </div>
          <button type="submit" class="btn btn-primary">퀴즈 은행에 즉시 추가</button>
        </form>
      </section>

      <section class="panel-card">
        <h3>📂 엑셀(CSV) 및 JSON 데이터 내보내기 · 가져오기</h3>
        <p class="muted-text mt-xs">학교 행정 업무 및 학기별 백업을 위해 엑셀에서 바로 열리는 UTF-8 BOM CSV 파일과 전체 JSON 데이터 입출력을 지원합니다.</p>
        <div class="form-grid mt-md">
          <button class="btn btn-outline full-width" id="exportQuizCsvBtn">📊 전체 퀴즈 엑셀(CSV) 파일 다운로드 (${state.quizList.length}문항)</button>
          <button class="btn btn-outline full-width" id="exportAllJsonBtn">💾 교사용 전체 지식·퀴즈 통합 JSON 백업 다운로드</button>

          <div class="rule-box mt-sm">
            <label for="importDataFile" style="font-weight:700;display:block;margin-bottom:0.35rem;">📥 퀴즈 CSV 또는 교사용 JSON 파일 가져오기</label>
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
      source: '교사 직접 출제 문항',
      verifiedDate: new Date().toISOString().slice(0, 10),
      verified: true
    };

    state.customQuiz.push(newQuiz);
    localStorage.setItem(TEACHER_CONFIG.storageKeys.teacherCustomQuiz, JSON.stringify(state.customQuiz));
    rebuildMergedDatabases();
    alert('새 퀴즈 문항이 등록되었습니다!');
    refresh();
  };

  // CSV 내보내기 (엑셀 한글 깨짐 방지 BOM '\uFEFF' 포함)
  body.querySelector('#exportQuizCsvBtn').onclick = () => {
    const header = ['ID', '유형', '카테고리', '종목', '난이도', '문제', '보기1', '보기2', '보기3', '보기4', '정답번호(1부터)', '해설'];
    const csvEscape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = state.quizList.map(q => [
      q.id, q.type, q.quizCategory, q.sport, q.difficulty, q.question,
      q.options[0] || '', q.options[1] || '', q.options[2] || '', q.options[3] || '',
      q.answerIndex + 1, q.explanation
    ].map(csvEscape).join(','));
    const blob = new Blob(['\uFEFF' + [header.join(','), ...rows].join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    triggerDownload(blob, `PE_AI_퀴즈은행_${state.quizList.length}문항.csv`);
  };

  // JSON 내보내기
  body.querySelector('#exportAllJsonBtn').onclick = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      teacherSettings: state.teacherSettings,
      customQA: state.customQA,
      customQuiz: state.customQuiz
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8;' });
    triggerDownload(blob, 'PE_AI_교사용백업데이터.json');
  };

  // JSON / CSV 가져오기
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
        alert('JSON 데이터 가져오기가 완료되었습니다!');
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
        alert(`CSV에서 ${added}개의 퀴즈 문항을 성공적으로 가져왔습니다!`);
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
        <h3>📱 수업 접속용 QR코드 즉시 생성 (오프라인 자체 생성)</h3>
        <p class="muted-text mt-xs">학생 스마트폰·태블릿 카메라로 스캔해 로그인 없이 바로 접속하도록 전자칠판에 띄우거나 인쇄하세요.</p>
        <div class="form-field mt-sm" style="text-align:left;">
          <label for="qrUrlInput">배포 주소(URL) 입력</label>
          <input type="url" id="qrUrlInput" value="${escapeHtml(defaultUrl)}" />
        </div>
        <div id="qrPreviewBox" class="mt-md">${generateQRCodeSVG(defaultUrl, 210)}</div>
        <button class="btn btn-outline btn-sm mt-sm" id="printQrSheetBtn">🖨️ QR 안내문 &amp; 학습지 인쇄</button>
      </section>

      <section class="panel-card">
        <h3>📄 수업용 종목 핵심 요약 학습지 인쇄</h3>
        <p class="muted-text mt-xs">수행평가 전 체육관 게시판 부착용이나 우천 시 교실 수업 유인물로 바로 인쇄할 수 있습니다.</p>
        <div class="form-field mt-sm">
          <label for="printSportSelect">인쇄할 종목 선택</label>
          <select id="printSportSelect">
            ${state.wikiList.map(w => `<option value="${w.id}">${w.icon} ${escapeHtml(w.name)}</option>`).join('')}
          </select>
        </div>
        <button class="btn btn-primary full-width mt-sm" id="goPrintWikiBtn">선택 종목 학습지 열기 및 인쇄</button>
      </section>
    </div>
  `;

  const qrInput = body.querySelector('#qrUrlInput');
  const qrBox = body.querySelector('#qrPreviewBox');
  qrInput.oninput = () => {
    qrBox.innerHTML = generateQRCodeSVG(qrInput.value.trim() || defaultUrl, 210);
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
