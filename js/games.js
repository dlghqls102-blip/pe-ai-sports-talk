import { ARCADE_CATALOG, launchArcadeGame, stopActiveArcade } from './arcade-games.js';

// ---------------------------------------------------------------------------
// 공통 유틸: HTML 이스케이프(교사·CSV 등록 문항 안전 표시), 고른 섞기, 실행 중 게임 타이머 정리
// ---------------------------------------------------------------------------
const esc = (v) => String(v ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// 무작위 키 정렬 방식의 고른 섞기 (sort(() => Math.random() - 0.5)는 순서가 한쪽으로 치우침)
const randomOrder = (x) => [Math.random(), x];
const byKey = (a, b) => a[0] - b[0];
const unwrap = (p) => p[1];

// 객관식 보기 순서를 섞고 정답 번호를 다시 계산 (OX는 순서 유지)
function withShuffledOptions(q) {
  if (q.type === 'ox' || !Array.isArray(q.options)) return q;
  const order = q.options.map((_, i) => i).map(randomOrder).sort(byKey).map(unwrap);
  return { ...q, options: order.map(i => q.options[i]), answerIndex: order.indexOf(q.answerIndex) };
}

const activeTimers = new Set();
// 다른 메뉴로 이동하거나 다른 게임을 시작할 때 남아 있는 타이머와 캔버스 루프를 모두 정리
export function stopActiveGame() {
  for (const t of activeTimers) clearInterval(t);
  activeTimers.clear();
  stopActiveArcade();
}

/**
 * PE AI — SPORTS TALK 체육 학습 게임(SPORTS GAME) 인터랙티브 모듈
 * 1. 스포츠 종목 단서 맞히기
 * 2. 경기 규칙 OX 생존 서바이벌
 * 3. 스포츠 용어 카드 매칭
 * 4. 축구 오프사이드 판정 심판 시뮬레이터 (SVG)
 */

const GUESS_SPORT_RIDDLES = [
  {
    answer: '츄크볼',
    options: ['핸드볼', '츄크볼', '피클볼', '넷볼'],
    clues: [
      '단서 1: 스위스의 생물학자 헤르만 브란트 박사가 부상 없는 평화의 스포츠로 고안했습니다.',
      '단서 2: 상대 팀의 패스를 가로채거나 몸으로 진로를 막는 수비가 100% 금지됩니다.',
      '단서 3: 양쪽 끝에 놓인 경사 바운드 네트 어디에든 공을 던져 튕겨 나온 공이 바닥에 닿으면 득점합니다.'
    ],
    tip: '공이 네트에 맞을 때 나는 "축(Tchouk)" 소리에서 이름이 유래한 비접촉 뉴스포츠입니다.'
  },
  {
    answer: '킨볼',
    options: ['킨볼', '배구', '어택볼', '족구'],
    clues: [
      '단서 1: 지름 1.22m, 무게 약 1kg의 초대형 공을 사용합니다.',
      '단서 2: 코트에 두 팀이 아니라 핑크·그레이·블랙 세 팀(총 12명)이 동시에 들어갑니다.',
      '단서 3: 팀원 4명 전원이 공에 손을 댄 채 "옴니킨 + 상대 색상"을 외치고 타격합니다.'
    ],
    tip: '호명된 수비 팀이 실수하면 나머지 두 팀에게 동시에 1점씩 올라가는 협동 뉴스포츠입니다.'
  },
  {
    answer: '피클볼',
    options: ['배드민턴', '탁구', '피클볼', '테니스'],
    clues: [
      '단서 1: 배드민턴 복식 코트와 같은 크기에서 낮은 네트를 두고 경기합니다.',
      '단서 2: 구멍이 뚫린 플라스틱 공과 단단한 패들을 사용하며 대각선 서비스 코트로 서브합니다.',
      '단서 3: 네트 앞 양쪽 각 2.13m 구역을 키친(논발리존)이라 부르며 이 안에서는 노바운드 발리 공격이 금지됩니다.'
    ],
    tip: '서브 리턴(2구)과 세 번째 타구(3구)는 바운드 후 쳐야 하고 4구부터 발리가 가능한 투 바운드 룰이 핵심입니다.'
  },
  {
    answer: '플라잉디스크 (얼티밋)',
    options: ['티볼', '플라잉디스크 (얼티밋)', '플로어볼', '양궁'],
    clues: [
      '단서 1: 세계선수권대회에서도 심판이 없으며 선수들 스스로 반칙을 선언하고 대화로 해결합니다.',
      '단서 2: 도구를 잡은 순간 달릴 수 없고 축발을 고정한 채 10초(스톨 카운트) 이내에 패스해야 합니다.',
      '단서 3: 175g 회전 원반을 패스로 연결해 상대 엔드존 안에서 동료가 잡으면 득점합니다.'
    ],
    tip: '스피릿 오브 더 게임(SOTG)이라는 최고의 페어플레이 가치를 배우는 종목입니다.'
  },
  {
    answer: '배드민턴',
    options: ['배드민턴', '테니스', '탁구', '스쿼시'],
    clues: [
      '단서 1: 인도의 전통 놀이 푸나(Poona)에서 유래해 영국 장원 이름을 따 발전했습니다.',
      '단서 2: 3게임 2선승 랠리 포인트제(2027년 1월 4일부터 BWF 공식 15점제 시행)이며 내 점수가 짝수면 오른쪽, 홀수면 왼쪽에서 서브합니다.',
      '단서 3: 16개의 깃털이 달린 셔틀콕을 사용하며 하이클리어·드롭샷·헤어핀 기술을 구사합니다.'
    ],
    tip: '임팩트 순간 셔틀콕 전체가 바닥에서 1.15m 이하여야 서비스 폴트에 걸리지 않습니다.'
  },
  {
    answer: '수영',
    options: ['육상', '체조', '수영', '유도'],
    clues: [
      '단서 1: 출발 및 턴 직후 물속 잠영은 머리 기준 15m 이내로만 허용됩니다.',
      '단서 2: 개인혼영은 [접-배-평-자] 순서이지만 4인 단체 혼계영은 [배-평-접-자] 순서로 진행됩니다.',
      '단서 3: 위급 상황 시 힘을 빼고 하늘을 보며 물 위에 누워 구조대를 기다리는 잎새뜨기 생존 기술을 함께 배웁니다.'
    ],
    tip: '평영과 접영에서는 턴과 결승선 골인 시 반드시 두 손으로 동시에 벽을 터치해야 합니다.'
  },
  {
    answer: '넷볼',
    options: ['농구', '넷볼', '핸드볼', '풋살'],
    clues: [
      '단서 1: 3.05m 높이의 링에 공을 넣지만 농구와 달리 백보드(뒤판)가 없습니다.',
      '단서 2: 공을 잡고 바닥에 튀기는 드리블이 전면 금지되며 3초 이내에 패스해야 합니다.',
      '단서 3: 코트가 3등분되어 7개 포지션마다 갈 수 있는 구역이 정해져 있고 GS·GA만 슛할 수 있습니다.'
    ],
    tip: '공을 든 상대에게 90cm 이내로 다가서서 막으면 옵스트럭션 반칙이 선언됩니다.'
  },
  {
    answer: '유도',
    options: ['태권도', '유도', '스포츠클라이밍', '체조'],
    clues: [
      '단서 1: "부드러움이 강함을 제압한다(유능제강)"는 원리를 바탕으로 상대의 균형을 무너뜨립니다.',
      '단서 2: 대련을 배우기 전 턱을 당기고 팔로 매트를 강하게 쳐 충격을 분산하는 낙법을 가장 먼저 배웁니다.',
      '단서 3: 등 전체가 닿도록 메치거나 20초 누르기를 성공하면 한판승, 절반 2개를 모으면 합산 한판승이 됩니다.'
    ],
    tip: '2025년 IJF 규칙부터 절반 아래 점수인 유효가 다시 도입되었으며, 지도(Shido) 3회 누적 시 반칙패 처리됩니다.'
  }
];

const OFFSIDE_SCENARIOS = [
  {
    title: '상황 1: 최종 수비수 뒤편 침투 (일반 패스)',
    passType: '일반 전진 패스',
    passerX: 215, passerY: 165,
    receiverX: 338, receiverY: 92,
    gkX: 382, gkY: 120,
    lastDefX: 300, lastDefY: 145,
    isOffside: true,
    reason: '오프사이드입니다. 패스하는 순간 공격수가 상대 진영에서 공과 두 번째 마지막 수비수(파란 수비수)보다 상대 골라인에 더 가까이 있었고, 그 패스를 받아 플레이에 관여했습니다.'
  },
  {
    title: '상황 2: 최종 수비수와 동일선상 뒤에서 출발!',
    passType: '스루 패스',
    passerX: 205, passerY: 150,
    receiverX: 288, receiverY: 85,
    gkX: 382, gkY: 120,
    lastDefX: 305, lastDefY: 135,
    isOffside: false,
    reason: '온사이드입니다. 패스가 발을 떠나는 순간 공격수는 최종 수비수보다 뒤쪽에 있었고, 패스가 나간 뒤에 뛰어 들어갔습니다. 판정 기준은 받는 순간이 아니라 패스 순간입니다.'
  },
  {
    title: '상황 3: 터치라인 스로인(Throw-in) 직접 수령!',
    passType: '터치라인 스로인',
    passerX: 290, passerY: 15,
    receiverX: 350, receiverY: 75,
    gkX: 382, gkY: 120,
    lastDefX: 312, lastDefY: 105,
    isOffside: false,
    reason: '온사이드입니다(예외 규칙). 공격수가 수비수보다 앞에 있어도 골킥·스로인·코너킥에서 공을 직접 받을 때는 오프사이드가 적용되지 않습니다.'
  },
  {
    title: '상황 4: 우리 팀 진영(하프라인 전)에서 출발!',
    passType: '역습 롱패스',
    passerX: 135, passerY: 160,
    receiverX: 188, receiverY: 78,
    gkX: 382, gkY: 120,
    lastDefX: 165, lastDefY: 125,
    isOffside: false,
    reason: '온사이드입니다. 상대 수비 라인이 하프라인 가까이 올라와 있어도, 패스 순간 공격수가 자기 진영 안에 있었으므로 오프사이드가 아닙니다.'
  },
  {
    title: '상황 5: 공보다 뒤쪽에 있는 동료에게 옆·뒤 패스(컷백)!',
    passType: '골문 앞 컷백 패스',
    passerX: 355, passerY: 62,
    receiverX: 338, receiverY: 132,
    gkX: 384, gkY: 120,
    lastDefX: 310, lastDefY: 155,
    isOffside: false,
    reason: '온사이드입니다. 받는 공격수가 수비수보다는 앞에 있지만 **공을 가진 패서보다 뒤쪽**에 있으므로 오프사이드가 아닙니다. 공과 두 번째 마지막 수비수 둘 다보다 앞서야 오프사이드입니다.'
  }
];

export function renderGamesHub(container, { quizList, onRecordScore, bestScores, initialTab = 'all' }) {
  let activeTab = initialTab;

  const renderHubBody = () => {
    const showArcade = activeTab === 'all' || activeTab === 'arcade';
    const showBrain = activeTab === 'all' || activeTab === 'brain';

    container.innerHTML = `
      <div class="section-header">
        <div>
          <h2>체육 학습 · 아케이드 게임</h2>
          <p class="muted-text">직접 조작하는 플래시 감성 실기 아케이드 5종과 규칙·심판 판정 게임 9종으로 체육 원리를 익힙니다.</p>
        </div>
      </div>

      <div class="panel-card mb-md" id="gameTabFilterCard">
        <div class="chip-row" style="margin-top:0;">
          <button type="button" class="prompt-chip surface ${activeTab === 'all' ? 'active' : ''}" data-gtab="all">전체 게임 (14종)</button>
          <button type="button" class="prompt-chip surface ${activeTab === 'arcade' ? 'active' : ''}" data-gtab="arcade">플래시형 실기 아케이드 (5종 · 1~2인)</button>
          <button type="button" class="prompt-chip surface ${activeTab === 'brain' ? 'active' : ''}" data-gtab="brain">규칙 · 심판 · 전술 게임 (9종)</button>
        </div>
      </div>

      <div id="gameSelectorGrid">
        ${showArcade ? `
          <div class="mb-md">
            <div class="flex-between mb-sm">
              <h3>플래시형 스포츠 아케이드 (실시간 물리 · 타이밍 조작)</h3>
              <span class="pill-badge accent">전자칠판 · 태블릿 · 키보드 호환</span>
            </div>
            <div class="card-grid cols-3">
              ${ARCADE_CATALOG.map((ag, idx) => `
                <article class="feature-card interactive-card arcade-highlight-card" data-arcade="${ag.id}">
                  <div class="card-top-row">
                    <span class="pill-badge accent">${esc(ag.badge)}</span>
                    <span class="pill-badge">${esc(ag.bestLabel(bestScores))}</span>
                  </div>
                  <h3>${esc(ag.title)}</h3>
                  <p class="muted-text mt-xs">${esc(ag.desc)}</p>
                  <button type="button" class="btn btn-primary btn-sm full-width mt-sm">게임 실행 (A0${idx + 1})</button>
                </article>
              `).join('')}
            </div>
          </div>
        ` : ''}

        ${showBrain ? `
          <div>
            <div class="flex-between mb-sm">
              <h3>규칙 · 심판 판정 · 전술 두뇌 게임</h3>
              <span class="pill-badge">수행평가 · 필기 대비</span>
            </div>
            <div class="card-grid cols-3">
              <article class="feature-card interactive-card" data-game="guess">
                <div class="card-top-row">
                  <span class="num-badge">01</span>
                  <span class="pill-badge">최고 ${bestScores.guess || 0}점</span>
                </div>
                <h3>종목 단서 맞히기</h3>
                <p class="muted-text mt-xs">단계별 규칙 단서를 보고 어떤 종목인지 적은 힌트로 맞힙니다.</p>
                <button class="btn btn-outline btn-sm full-width mt-sm">시작하기</button>
              </article>

              <article class="feature-card interactive-card" data-game="oxsurvival">
                <div class="card-top-row">
                  <span class="num-badge">02</span>
                  <span class="pill-badge">최다 ${bestScores.oxsurvival || 0}연속</span>
                </div>
                <h3>경기 규칙 OX 서바이벌</h3>
                <p class="muted-text mt-xs">기회 3번 안에 헷갈리는 종목별 규칙 OX를 연속으로 해결합니다.</p>
                <button class="btn btn-outline btn-sm full-width mt-sm">시작하기</button>
              </article>

              <article class="feature-card interactive-card" data-game="matching">
                <div class="card-top-row">
                  <span class="num-badge">03</span>
                  <span class="pill-badge">${bestScores.matching ? '최단 ' + bestScores.matching + '회' : '미기록'}</span>
                </div>
                <h3>스포츠 용어 카드 매칭</h3>
                <p class="muted-text mt-xs">핵심 스포츠 용어 6개와 뜻풀이 카드를 빠르게 짝지웁니다.</p>
                <button class="btn btn-outline btn-sm full-width mt-sm">시작하기</button>
              </article>

              <article class="feature-card interactive-card" data-game="offside">
                <div class="card-top-row">
                  <span class="num-badge">04</span>
                  <span class="pill-badge">최고 ${bestScores.offside || 0}점</span>
                </div>
                <h3>축구 오프사이드 판정</h3>
                <p class="muted-text mt-xs">패스 순간의 선수·공 위치를 보고 온사이드와 오프사이드를 판정합니다.</p>
                <button class="btn btn-outline btn-sm full-width mt-sm">시작하기</button>
              </article>

              <article class="feature-card interactive-card" data-game="bballjudge">
                <div class="card-top-row">
                  <span class="num-badge">05</span>
                  <span class="pill-badge">최고 ${bestScores.bballjudge || 0}점</span>
                </div>
                <h3>농구 반칙 심판 판정</h3>
                <p class="muted-text mt-xs">피벗, 차징, 골텐딩, 백코트 바이올레이션 상황을 구분합니다.</p>
                <button class="btn btn-outline btn-sm full-width mt-sm">시작하기</button>
              </article>

              <article class="feature-card interactive-card" data-game="courtspot">
                <div class="card-top-row">
                  <span class="num-badge">06</span>
                  <span class="pill-badge">최고 ${bestScores.courtspot || 0}점</span>
                </div>
                <h3>경기장 핵심 구역 맞히기</h3>
                <p class="muted-text mt-xs">경기장 도식에 표시된 주요 구역의 명칭과 규칙을 확인합니다.</p>
                <button class="btn btn-outline btn-sm full-width mt-sm">시작하기</button>
              </article>

              <article class="feature-card interactive-card" data-game="tactics">
                <div class="card-top-row">
                  <span class="num-badge">07</span>
                  <span class="pill-badge">최고 ${bestScores.tactics || 0}점</span>
                </div>
                <h3>전술 배치 시뮬레이터</h3>
                <p class="muted-text mt-xs">축구 4-3-3, 풋살 다이아몬드, 농구 2-3 지역방어 역할을 익힙니다.</p>
                <button class="btn btn-outline btn-sm full-width mt-sm">시작하기</button>
              </article>

              <article class="feature-card interactive-card" data-game="worldcup">
                <div class="card-top-row">
                  <span class="num-badge">08</span>
                  <span class="pill-badge">${bestScores.worldcupChamp ? '선호: ' + esc(bestScores.worldcupChamp) : '16강'}</span>
                </div>
                <h3>체육 종목 16강 토너먼트</h3>
                <p class="muted-text mt-xs">16개 수업 종목 중 가장 관심 있는 종목을 고르고 특징을 살펴봅니다.</p>
                <button class="btn btn-outline btn-sm full-width mt-sm">시작하기</button>
              </article>

              <article class="feature-card interactive-card" data-game="speedquiz">
                <div class="card-top-row">
                  <span class="num-badge">09</span>
                  <span class="pill-badge">최고 ${bestScores.speedquiz || 0}점</span>
                </div>
                <h3>60초 스피드 퀴즈</h3>
                <p class="muted-text mt-xs">제한 시간 60초 동안 최대한 많은 체육 상식 문항을 풀어봅니다.</p>
                <button class="btn btn-outline btn-sm full-width mt-sm">시작하기</button>
              </article>
            </div>
          </div>
        ` : ''}
      </div>

      <div id="activeGameStage" class="game-stage hidden"></div>
    `;

    const stage = container.querySelector('#activeGameStage');
    const grid = container.querySelector('#gameSelectorGrid');
    const filterCard = container.querySelector('#gameTabFilterCard');

    container.querySelectorAll('[data-gtab]').forEach(btn => {
      btn.onclick = () => {
        stopActiveGame();
        activeTab = btn.dataset.gtab;
        renderHubBody();
      };
    });

    const backToHub = () => {
      stopActiveGame();
      renderHubBody();
    };

    grid.querySelectorAll('[data-arcade]').forEach(card => {
      card.addEventListener('click', () => {
        stopActiveGame();
        filterCard.classList.add('hidden');
        grid.classList.add('hidden');
        stage.classList.remove('hidden');
        launchArcadeGame(card.dataset.arcade, stage, { onBack: backToHub, onRecordScore, bestScores });
      });
    });

    grid.querySelectorAll('[data-game]').forEach(card => {
      card.addEventListener('click', () => {
        const gameType = card.dataset.game;
        stopActiveGame();
        filterCard.classList.add('hidden');
        grid.classList.add('hidden');
        stage.classList.remove('hidden');
        if (gameType === 'guess') startGuessSportGame(stage, { onBack: backToHub, onRecordScore });
        if (gameType === 'oxsurvival') startOxSurvivalGame(stage, { quizList, onBack: backToHub, onRecordScore });
        if (gameType === 'matching') startTermMatchingGame(stage, { onBack: backToHub, onRecordScore });
        if (gameType === 'offside') startOffsideJudgeGame(stage, { onBack: backToHub, onRecordScore });
        if (gameType === 'bballjudge') startBasketballJudgeGame(stage, { onBack: backToHub, onRecordScore });
        if (gameType === 'courtspot') startCourtSpotGame(stage, { onBack: backToHub, onRecordScore });
        if (gameType === 'tactics') startTacticsSimulator(stage, { onBack: backToHub, onRecordScore });
        if (gameType === 'worldcup') startSportsWorldCup(stage, { onBack: backToHub, onRecordScore });
        if (gameType === 'speedquiz') startSpeedQuizGame(stage, { quizList, onBack: backToHub, onRecordScore });
      });
    });
  };

  renderHubBody();
}

function startGuessSportGame(stage, { onBack, onRecordScore }) {
  const pool = [...GUESS_SPORT_RIDDLES]
    .map(randomOrder).sort(byKey).map(unwrap)
    .slice(0, 5)
    .map(r => ({ ...r, options: r.options.map(randomOrder).sort(byKey).map(unwrap) }));
  let idx = 0;
  let score = 0;
  let clueLevel = 1;
  let answered = false;

  const renderRound = () => {
    if (idx >= pool.length) {
      onRecordScore('guess', score);
      stage.innerHTML = `
        <div class="panel-card center-box">
          <span class="pill-badge accent">종목 단서 맞히기 완료</span>
          <h3 class="mt-xs">최종 점수 ${score}점 / 150점</h3>
          <p class="muted-text">핵심 규칙 단서만으로 종목의 특징을 파악했습니다.</p>
          <div class="btn-row justify-center mt-md">
            <button class="btn btn-primary" id="retryGuessBtn">다시 하기</button>
            <button class="btn btn-outline" id="backHubBtn">게임 목록</button>
          </div>
        </div>
      `;
      stage.querySelector('#retryGuessBtn').onclick = () => startGuessSportGame(stage, { onBack, onRecordScore });
      stage.querySelector('#backHubBtn').onclick = onBack;
      return;
    }

    const cur = pool[idx];
    const possiblePts = clueLevel === 1 ? 30 : clueLevel === 2 ? 20 : 10;

    stage.innerHTML = `
      <div class="panel-card">
        <div class="flex-between mb-sm">
          <button class="btn btn-sm btn-outline" id="quitGameBtn">← 게임 목록</button>
          <span class="pill-badge">라운드 ${idx + 1} / ${pool.length} · 현재 점수 ${score}점</span>
        </div>
        <h3>이 스포츠 종목은 무엇일까요? <span class="text-accent">(현재 배점 +${possiblePts}점)</span></h3>
        <div class="clue-list mt-sm">
          ${cur.clues.slice(0, clueLevel).map(c => `<div class="clue-item">${c}</div>`).join('')}
        </div>
        ${!answered && clueLevel < 3 ? `<button class="btn btn-sm btn-secondary mt-sm" id="nextClueBtn">힌트 단서 하나 더 보기 (배점 -10점)</button>` : ''}
        <div class="option-grid cols-2 mt-md">
          ${cur.options.map(opt => `
            <button class="quiz-option-btn" data-opt="${opt}" ${answered ? 'disabled' : ''}>${opt}</button>
          `).join('')}
        </div>
        <div id="roundFeedback" class="mt-md"></div>
      </div>
    `;

    stage.querySelector('#quitGameBtn').onclick = onBack;
    const nextClueBtn = stage.querySelector('#nextClueBtn');
    if (nextClueBtn) {
      nextClueBtn.onclick = () => {
        clueLevel++;
        renderRound();
      };
    }

    stage.querySelectorAll('.quiz-option-btn').forEach(btn => {
      btn.onclick = () => {
        if (answered) return;
        answered = true;
        const chosen = btn.dataset.opt;
        const correct = chosen === cur.answer;
        if (correct) {
          score += possiblePts;
          btn.classList.add('correct');
        } else {
          btn.classList.add('wrong');
          stage.querySelectorAll('.quiz-option-btn').forEach(b => {
            if (b.dataset.opt === cur.answer) b.classList.add('correct');
          });
        }
        const fb = stage.querySelector('#roundFeedback');
        fb.innerHTML = `
          <div class="feedback-banner ${correct ? 'is-correct' : 'is-wrong'}">
            <strong>${correct ? `정답입니다 (+${possiblePts}점)` : `오답입니다 — 정답: ${esc(cur.answer)}`}</strong>
            <p>${esc(cur.tip)}</p>
            <button class="btn btn-primary btn-sm mt-xs" id="nextRoundBtn">${idx + 1 < pool.length ? '다음 문제' : '결과 확인'}</button>
          </div>
        `;
        stage.querySelector('#nextRoundBtn').onclick = () => {
          idx++;
          clueLevel = 1;
          answered = false;
          renderRound();
        };
      };
    });
  };

  renderRound();
}

function startOxSurvivalGame(stage, { quizList, onBack, onRecordScore }) {
  const oxPool = quizList.filter(q => q.type === 'ox').map(randomOrder).sort(byKey).map(unwrap);
  let idx = 0;
  let lives = 3;
  let streak = 0;
  let maxStreak = 0;

  const renderStep = () => {
    if (lives <= 0 || idx >= oxPool.length) {
      onRecordScore('oxsurvival', maxStreak);
      stage.innerHTML = `
        <div class="panel-card center-box">
          <span class="pill-badge accent">OX 서바이벌 종료</span>
          <h3 class="mt-xs">${lives > 0 ? '전체 문항 완주' : '기록 종료'}</h3>
          <p class="score-highlight">최다 연속 정답: <strong>${maxStreak}회</strong></p>
          <div class="btn-row justify-center mt-md">
            <button class="btn btn-primary" id="retryOxBtn">다시 하기</button>
            <button class="btn btn-outline" id="backOxBtn">게임 목록</button>
          </div>
        </div>
      `;
      stage.querySelector('#retryOxBtn').onclick = () => startOxSurvivalGame(stage, { quizList, onBack, onRecordScore });
      stage.querySelector('#backOxBtn').onclick = onBack;
      return;
    }

    const q = oxPool[idx];
    stage.innerHTML = `
      <div class="panel-card">
        <div class="flex-between mb-sm">
          <button class="btn btn-sm btn-outline" id="quitOxBtn">← 게임 목록</button>
          <div>
            <span class="pill-badge">남은 기회 ${lives} / 3</span>
            <span class="pill-badge accent">${streak}연속 정답</span>
          </div>
        </div>
        <span class="tag-chip">${esc(q.sport)}</span>
        <h3 class="mt-xs">${esc(q.question)}</h3>
        <div class="option-grid cols-2 mt-md">
          <button class="quiz-option-btn ox-big-btn" data-idx="0">O (맞다)</button>
          <button class="quiz-option-btn ox-big-btn" data-idx="1">X (틀리다)</button>
        </div>
        <div id="oxFeedback" class="mt-md"></div>
      </div>
    `;

    stage.querySelector('#quitOxBtn').onclick = onBack;
    stage.querySelectorAll('.ox-big-btn').forEach(btn => {
      btn.onclick = () => {
        stage.querySelectorAll('.ox-big-btn').forEach(b => (b.disabled = true));
        const pick = Number(btn.dataset.idx);
        const isCorrect = pick === q.answerIndex;
        if (isCorrect) {
          streak++;
          maxStreak = Math.max(maxStreak, streak);
          btn.classList.add('correct');
        } else {
          lives--;
          streak = 0;
          btn.classList.add('wrong');
        }
        stage.querySelector('#oxFeedback').innerHTML = `
          <div class="feedback-banner ${isCorrect ? 'is-correct' : 'is-wrong'}">
            <strong>${isCorrect ? '정답입니다' : '오답입니다 (남은 기회 -1)'}</strong>
            <p>${esc(q.explanation)}</p>
            <button class="btn btn-primary btn-sm mt-xs" id="nextOxBtn">${lives > 0 ? '다음 문제' : '최종 기록 보기'}</button>
          </div>
        `;
        stage.querySelector('#nextOxBtn').onclick = () => {
          idx++;
          renderStep();
        };
      };
    });
  };

  renderStep();
}

function startTermMatchingGame(stage, { onBack, onRecordScore }) {
  const pairs = [
    { id: 'p1', term: '키친 (피클볼)', def: '네트 앞 2.13m 공중 발리 금지 구역' },
    { id: 'p2', term: '리베로 (배구)', def: '서브·블로킹 없이 후위 수비만 전담하는 선수' },
    { id: 'p3', term: '트래블링 (농구)', def: '드리블 없이 공 잡고 3보 이상 걷는 반칙' },
    { id: 'p4', term: '옴니킨 (킨볼)', def: '4명 전원 접촉 후 타격 직전 외치는 구호' },
    { id: 'p5', term: '토르소 (육상)', def: '결승선 통과 판정 기준이 되는 몸통 부위' },
    { id: 'p6', term: 'R.I.C.E. (안전)', def: '안정·냉찜질·압박·거상 초기 응급처치' },
    { id: 'p7', term: '낙법 (유도)', def: '턱을 당기고 팔로 매트를 쳐 충격 분산' },
    { id: 'p8', term: '해머 (컬링)', def: '엔드 마지막 8번째 스톤을 던지는 후공 권리' }
  ].map(randomOrder).sort(byKey).map(unwrap).slice(0, 6);

  const cards = [
    ...pairs.map(p => ({ uid: `${p.id}-t`, pairId: p.id, kind: '용어', text: p.term })),
    ...pairs.map(p => ({ uid: `${p.id}-d`, pairId: p.id, kind: '뜻풀이', text: p.def }))
  ].map(randomOrder).sort(byKey).map(unwrap);

  let selected = null;
  const matched = new Set();
  let attempts = 0;
  let locked = false;

  const renderBoard = () => {
    if (matched.size === pairs.length) {
      onRecordScore('matching', attempts);
      stage.innerHTML = `
        <div class="panel-card center-box">
          <span class="pill-badge accent">카드 매칭 완료</span>
          <h3 class="mt-xs">스포츠 용어 6쌍 매칭 완료</h3>
          <p class="score-highlight">총 시도 횟수: <strong>${attempts}회</strong> (최소 6회)</p>
          <div class="btn-row justify-center mt-md">
            <button class="btn btn-primary" id="retryMatchBtn">다시 하기</button>
            <button class="btn btn-outline" id="backMatchBtn">게임 목록</button>
          </div>
        </div>
      `;
      stage.querySelector('#retryMatchBtn').onclick = () => startTermMatchingGame(stage, { onBack, onRecordScore });
      stage.querySelector('#backMatchBtn').onclick = onBack;
      return;
    }

    stage.innerHTML = `
      <div class="panel-card">
        <div class="flex-between mb-sm">
          <button class="btn btn-sm btn-outline" id="quitMatchBtn">← 게임 목록</button>
          <span class="pill-badge">성공 ${matched.size} / 6쌍 · 시도 ${attempts}회</span>
        </div>
        <h3>알맞은 [스포츠 용어]와 [뜻풀이] 카드를 차례로 선택해 짝지어 보세요</h3>
        <div class="match-card-grid mt-md">
          ${cards.map(c => {
            const isDone = matched.has(c.pairId);
            const isSel = selected && selected.uid === c.uid;
            return `
              <button class="match-card ${isDone ? 'is-matched' : ''} ${isSel ? 'is-selected' : ''}" data-uid="${c.uid}" ${isDone ? 'disabled' : ''}>
                <span class="match-kind">${c.kind}</span>
                <strong>${c.text}</strong>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;

    stage.querySelector('#quitMatchBtn').onclick = onBack;
    stage.querySelectorAll('.match-card').forEach(btn => {
      btn.onclick = () => {
        if (locked) return;
        const card = cards.find(c => c.uid === btn.dataset.uid);
        if (!card || matched.has(card.pairId)) return;
        if (!selected) {
          selected = card;
          renderBoard();
          return;
        }
        if (selected.uid === card.uid) {
          selected = null;
          renderBoard();
          return;
        }
        attempts++;
        if (selected.pairId === card.pairId) {
          matched.add(card.pairId);
          selected = null;
          renderBoard();
        } else {
          btn.classList.add('is-mismatch');
          locked = true;
          setTimeout(() => {
            locked = false;
            selected = null;
            if (stage.isConnected) renderBoard();
          }, 480);
        }
      };
    });
  };

  renderBoard();
}

function startOffsideJudgeGame(stage, { onBack, onRecordScore }) {
  let idx = 0;
  let score = 0;
  let judged = false;

  const renderScene = () => {
    if (idx >= OFFSIDE_SCENARIOS.length) {
      onRecordScore('offside', score);
      stage.innerHTML = `
        <div class="panel-card center-box">
          <span class="pill-badge accent">오프사이드 판정 완료</span>
          <h3 class="mt-xs">최종 점수 ${score}점 / 100점</h3>
          <p class="muted-text">일반 패스, 스로인 예외, 자기 진영 위치, 컷백 패스 기준을 모두 확인했습니다.</p>
          <div class="btn-row justify-center mt-md">
            <button class="btn btn-primary" id="retryOffBtn">다시 하기</button>
            <button class="btn btn-outline" id="backOffBtn">게임 목록</button>
          </div>
        </div>
      `;
      stage.querySelector('#retryOffBtn').onclick = () => startOffsideJudgeGame(stage, { onBack, onRecordScore });
      stage.querySelector('#backOffBtn').onclick = onBack;
      return;
    }

    const sc = OFFSIDE_SCENARIOS[idx];
    stage.innerHTML = `
      <div class="panel-card">
        <div class="flex-between mb-sm">
          <button class="btn btn-sm btn-outline" id="quitOffBtn">← 게임 목록</button>
          <span class="pill-badge">판정 ${idx + 1} / ${OFFSIDE_SCENARIOS.length} · 점수 ${score}점</span>
        </div>
        <h3>${sc.title} <span class="tag-chip">${sc.passType}</span></h3>
        <p class="muted-text mb-sm">빨간 팀이 오른쪽 골문(→)으로 공격합니다. 패서가 공을 차는 순간 별표(★) 공격수에게 연결되면 오프사이드일까요?</p>
        <svg viewBox="0 0 400 220" class="diagram-svg" role="img" aria-label="축구 오프사이드 판정 시뮬레이션 화면">
          <rect x="10" y="10" width="380" height="200" rx="6" fill="#15803d" stroke="#ffffff" stroke-width="2"/>
          <line x1="200" y1="10" x2="200" y2="210" stroke="#ffffff" stroke-width="2"/>
          <circle cx="200" cy="110" r="28" fill="none" stroke="#ffffff" stroke-width="1.8"/>
          <rect x="332" y="55" width="58" height="110" fill="none" stroke="#ffffff" stroke-width="2"/>
          <!-- 수비 기준선 (판정 후 강조) -->
          ${judged ? `<line x1="${sc.lastDefX}" y1="10" x2="${sc.lastDefX}" y2="210" stroke="#fde047" stroke-width="2.5" stroke-dasharray="5 3"/>` : ''}
          <!-- 패스 점선 -->
          <line x1="${sc.passerX}" y1="${sc.passerY}" x2="${sc.receiverX}" y2="${sc.receiverY}" stroke="#ffffff" stroke-width="2" stroke-dasharray="4 3"/>
          <!-- GK 및 최종 수비수(파랑) -->
          <circle cx="${sc.gkX}" cy="${sc.gkY}" r="9" fill="#facc15" stroke="#0f172a" stroke-width="1.5"/>
          <text x="${sc.gkX}" y="${sc.gkY + 3}" text-anchor="middle" font-size="7.5" font-weight="800">GK</text>
          <circle cx="${sc.lastDefX}" cy="${sc.lastDefY}" r="9.5" fill="#38bdf8" stroke="#0f172a" stroke-width="1.5"/>
          <text x="${sc.lastDefX}" y="${sc.lastDefY + 21}" text-anchor="middle" fill="#e0f2fe" font-size="9" font-weight="700">최종수비</text>
          <!-- 공격 패서 및 받는 선수(빨강) -->
          <circle cx="${sc.passerX}" cy="${sc.passerY}" r="9.5" fill="#ef4444" stroke="#ffffff" stroke-width="1.5"/>
          <circle cx="${sc.passerX + 9}" cy="${sc.passerY - 4}" r="4.5" fill="#ffffff" stroke="#0f172a"/>
          <text x="${sc.passerX}" y="${sc.passerY + 21}" text-anchor="middle" fill="#fecdd3" font-size="9" font-weight="700">패서(공)</text>
          <circle cx="${sc.receiverX}" cy="${sc.receiverY}" r="10.5" fill="#f43f5e" stroke="#fde047" stroke-width="2"/>
          <text x="${sc.receiverX}" y="${sc.receiverY + 4}" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="900">★</text>
          <text x="${sc.receiverX}" y="${sc.receiverY - 14}" text-anchor="middle" fill="#fef08a" font-size="9.5" font-weight="800">받는 공격수</text>
        </svg>

        <div class="option-grid cols-2 mt-md">
          <button class="quiz-option-btn" data-ans="false" ${judged ? 'disabled' : ''}>온사이드 (정상 진행)</button>
          <button class="quiz-option-btn" data-ans="true" ${judged ? 'disabled' : ''}>오프사이드 반칙</button>
        </div>
        <div id="offsideFeedback" class="mt-md"></div>
      </div>
    `;

    stage.querySelector('#quitOffBtn').onclick = onBack;
    stage.querySelectorAll('.quiz-option-btn').forEach(btn => {
      btn.onclick = () => {
        if (judged) return;
        judged = true;
        const userSaidOffside = btn.dataset.ans === 'true';
        const correct = userSaidOffside === sc.isOffside;
        if (correct) score += 20;
        renderScene();
        const fb = stage.querySelector('#offsideFeedback');
        fb.innerHTML = `
          <div class="feedback-banner ${correct ? 'is-correct' : 'is-wrong'}">
            <strong>${correct ? '정답입니다 (+20점)' : `오답입니다 — 정답: ${sc.isOffside ? '오프사이드 반칙' : '온사이드(정상 진행)'}`}</strong>
            <p>${esc(sc.reason).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')}</p>
            <button class="btn btn-primary btn-sm mt-xs" id="nextSceneBtn">${idx + 1 < OFFSIDE_SCENARIOS.length ? '다음 장면' : '최종 점수 보기'}</button>
          </div>
        `;
        stage.querySelector('#nextSceneBtn').onclick = () => {
          idx++;
          judged = false;
          renderScene();
        };
      };
    });
  };

  renderScene();
}

// ============================================================================
// 5. 농구 반칙(바이올레이션 · 파울 · 골텐딩) 심판 판정 게임
// ============================================================================
function startBasketballJudgeGame(stage, { onBack, onRecordScore }) {
  const cases = [
    {
      situation: '공격수 A가 드리블을 멈추고 두 손으로 공을 잡았습니다. 수비수가 바짝 붙자 왼발(축발)은 바닥에 붙인 채 오른발만 앞뒤로 세 번 옮기며 패스할 곳을 찾은 뒤 패스했습니다.',
      options: ['트래블링 바이올레이션', '더블 드리블 바이올레이션', '정상 플레이 (정당한 피벗)', '수비자 파울'],
      answerIndex: 2,
      exp: '축발(중심발)인 왼발이 바닥에서 떨어지거나 끌리지 않았다면 다른 발을 여러 번 회전해 옮기는 것은 합법적인 피벗(Pivot) 동작입니다.'
    },
    {
      situation: '수비수 B가 골밑 노차징 반원 밖에서 두 발을 바닥에 먼저 고정하고 정당한 수비 자세로 서 있었습니다. 드리블하던 공격수 A가 방향을 바꾸지 않고 B의 가슴 정면을 그대로 들이받았습니다.',
      options: ['공격자 파울 (오펜스 차징)', '수비자 블로킹 파울', '3초 바이올레이션', '정상 플레이'],
      answerIndex: 0,
      exp: '수비수가 미리 두 발로 적법한 수비 위치를 선점한 상태에서 공격수가 몸통으로 밀고 들어가면 공격자 반칙(차징)이 선언됩니다.'
    },
    {
      situation: '공격수가 던진 중거리 슛이 포물선 정점을 지나 아직 림보다 높은 곳에서 림을 향해 내려오고 있는 순간, 장신 센터가 점프해 공을 손바닥으로 쳐냈습니다.',
      options: ['정상 블록슛 (인플레이 속행)', '골텐딩 바이올레이션 (득점 인정)', '공격자 파울', '24초 바이올레이션'],
      answerIndex: 1,
      exp: '공 전체가 림보다 높은 위치에서 최고점을 지나 하강하는 슛이나 백보드에 먼저 맞은 공을 건드리면 골텐딩 반칙으로 득점이 인정됩니다.'
    },
    {
      situation: '우리 팀이 하프라인을 넘어 상대 코트(프런트코트)에서 패스를 돌리다가 압박이 심해지자 하프라인 뒤쪽(백코트)에 있던 우리 팀 가드에게 백패스를 넘겼고 가드가 공을 잡았습니다.',
      options: ['정상 빌드업 플레이', '하프코트(백코트) 바이올레이션', '8초 바이올레이션', '테크니컬 파울'],
      answerIndex: 1,
      exp: '프런트코트로 넘어간 공을 같은 팀이 다시 백코트로 보내 잡으면 하프코트(백코트) 바이올레이션으로 상대에게 공격권이 넘어갑니다.'
    },
    {
      situation: '공격수 센터가 공을 받지 않은 상태로 상대 골밑 직사각형 페인트존 안에 계속 서서 패스가 오기를 5초째 기다리고 있습니다.',
      options: ['3초 바이올레이션', '5초 스로인 반칙', '수비자 파울', '정상 자리싸움'],
      answerIndex: 0,
      exp: '공격 팀 선수는 공 소유 여부와 상관없이 상대 페인트존(제한구역) 안에 연속으로 3초를 초과해 머무를 수 없습니다.'
    }
  ].map(withShuffledOptions);

  let idx = 0;
  let score = 0;
  const renderCase = () => {
    if (idx >= cases.length) {
      onRecordScore('bballjudge', score);
      stage.innerHTML = `
        <div class="panel-card center-box">
          <span class="pill-badge accent">농구 판정 완료</span>
          <h3 class="mt-xs">최종 점수 ${score}점 / 100점</h3>
          <div class="btn-row justify-center mt-md">
            <button class="btn btn-primary" id="retryBbBtn">다시 하기</button>
            <button class="btn btn-outline" id="backBbBtn">게임 목록</button>
          </div>
        </div>
      `;
      stage.querySelector('#retryBbBtn').onclick = () => startBasketballJudgeGame(stage, { onBack, onRecordScore });
      stage.querySelector('#backBbBtn').onclick = onBack;
      return;
    }

    const c = cases[idx];
    stage.innerHTML = `
      <div class="panel-card">
        <div class="flex-between mb-sm">
          <button class="btn btn-sm btn-outline" id="quitBbBtn">← 게임 목록</button>
          <span class="pill-badge">판정 ${idx + 1} / ${cases.length} · 점수 ${score}점</span>
        </div>
        <h3>심판 판정 상황 #${idx + 1}</h3>
        <div class="rule-box official mt-sm" style="font-size:1.01rem;">${esc(c.situation)}</div>
        <div class="option-grid cols-2 mt-md">
          ${c.options.map((o, oi) => `<button class="quiz-option-btn" data-oi="${oi}">${oi + 1}. ${esc(o)}</button>`).join('')}
        </div>
        <div id="bbJudgeFb" class="mt-md"></div>
      </div>
    `;

    stage.querySelector('#quitBbBtn').onclick = onBack;
    stage.querySelectorAll('[data-oi]').forEach(btn => {
      btn.onclick = () => {
        stage.querySelectorAll('[data-oi]').forEach(b => (b.disabled = true));
        const pick = Number(btn.dataset.oi);
        const ok = pick === c.answerIndex;
        if (ok) score += 20;
        btn.classList.add(ok ? 'correct' : 'wrong');
        if (!ok) stage.querySelector(`[data-oi="${c.answerIndex}"]`).classList.add('correct');
        stage.querySelector('#bbJudgeFb').innerHTML = `
          <div class="feedback-banner ${ok ? 'is-correct' : 'is-wrong'}">
            <strong>${ok ? '정답입니다 (+20점)' : '오답입니다 — 판정 기준을 확인하세요'}</strong>
            <p>${esc(c.exp)}</p>
            <button class="btn btn-primary btn-sm mt-xs" id="nextBbBtn">${idx + 1 < cases.length ? '다음 장면' : '결과 확인'}</button>
          </div>
        `;
        stage.querySelector('#nextBbBtn').onclick = () => { idx++; renderCase(); };
      };
    });
  };
  renderCase();
}

// ============================================================================
// 6. 스포츠 경기장 핵심 구역 맞히기 (SVG 공간 시각 게임)
// ============================================================================
function startCourtSpotGame(stage, { onBack, onRecordScore }) {
  const spots = [
    {
      sport: '피클볼',
      svg: `<svg viewBox="0 0 380 180" class="diagram-svg"><rect x="20" y="15" width="340" height="150" fill="#1d4ed8" stroke="#fff" stroke-width="2"/><rect x="135" y="15" width="110" height="150" fill="#f97316" stroke="#fde047" stroke-width="3"/><line x1="190" y1="10" x2="190" y2="170" stroke="#fff" stroke-width="4"/><text x="190" y="96" text-anchor="middle" fill="#fff" font-size="18" font-weight="900">★ 이 주황색 구역은?</text></svg>`,
      options: ['페인트존 (3초 구역)', '논발리존 (키친 Kitchen)', '테이크오버 존', '엔드존'],
      answerIndex: 1,
      exp: '피클볼 네트 앞 양쪽 각 2.13m 구역은 논발리존(별칭: 키친)으로, 이 안을 밟고 공중 노바운드 발리 공격을 하면 반칙입니다.'
    },
    {
      sport: '배구',
      svg: `<svg viewBox="0 0 380 180" class="diagram-svg"><rect x="30" y="15" width="320" height="150" fill="#2563eb" stroke="#fff" stroke-width="2"/><line x1="190" y1="10" x2="190" y2="170" stroke="#fde047" stroke-width="4"/><line x1="136" y1="15" x2="136" y2="165" stroke="#fb7185" stroke-width="4"/><line x1="244" y1="15" x2="244" y2="165" stroke="#fb7185" stroke-width="4"/><text x="136" y="95" text-anchor="middle" fill="#fef08a" font-size="14" font-weight="900">★ 센터라인 앞 3m 선</text></svg>`,
      options: ['어택라인 (Attack Line, 3m 라인)', '호그라인 (Hog Line)', '3점슛 라인', '오프사이드 라인'],
      answerIndex: 0,
      exp: '배구 네트 중앙선에서 3m 떨어진 전위·후위 경계선은 어택라인입니다. 후위 선수는 이 선을 밟지 않고 뒤에서 점프해야 백어택 스파이크를 할 수 있습니다.'
    },
    {
      sport: '핸드볼',
      svg: `<svg viewBox="0 0 380 180" class="diagram-svg"><rect x="20" y="15" width="340" height="150" fill="#0284c7" stroke="#fff" stroke-width="2"/><path d="M20 42 A50 50 0 0 1 78 90 A50 50 0 0 1 20 138 Z" fill="#f43f5e" stroke="#fde047" stroke-width="3"/><text x="52" y="95" text-anchor="middle" fill="#fff" font-size="13" font-weight="900">★ 6m 구역</text></svg>`,
      options: ['슈팅 서클', '6m 골 에어리어 (골키퍼 전용 구역)', '더블 베이스', '서비스 박스'],
      answerIndex: 1,
      exp: '핸드볼 골문 앞 반경 6m 골 에어리어 바닥은 오직 골키퍼만 밟을 수 있습니다(필드 선수는 6m 밖 도약 후 공중 슛만 가능).'
    },
    {
      sport: '육상 계주',
      svg: `<svg viewBox="0 0 380 180" class="diagram-svg"><rect x="20" y="35" width="340" height="110" rx="10" fill="#c2410c" stroke="#fff" stroke-width="2"/><rect x="110" y="55" width="160" height="70" fill="rgba(250,204,21,0.35)" stroke="#fde047" stroke-width="3" stroke-dasharray="6 3"/><text x="190" y="95" text-anchor="middle" fill="#fff" font-size="14" font-weight="900">★ 배턴 전달 30m 구간</text></svg>`,
      options: ['페널티 에어리어', '테이크오버 존 (배턴 터치 존)', '크래시 패드 구역', '키친 구역'],
      answerIndex: 1,
      exp: '육상 4×100m 이어달리기에서 배턴이 전달되어야 하는 30m 구간을 테이크오버 존이라 하며, 이 밖에서 전달하면 실격입니다.'
    },
    {
      sport: '컬링',
      svg: `<svg viewBox="0 0 380 180" class="diagram-svg"><rect x="20" y="15" width="340" height="150" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/><circle cx="240" cy="90" r="56" fill="#2563eb"/><circle cx="240" cy="90" r="38" fill="#fff"/><circle cx="240" cy="90" r="20" fill="#ef4444"/><circle cx="240" cy="90" r="8" fill="#facc15"/><text x="110" y="95" text-anchor="middle" fill="#0f172a" font-size="13" font-weight="900">★ 동심원 정중앙 지점 →</text></svg>`,
      options: ['피벗(Pivot)', '하우스 정중앙 버튼(Button / 티)', '엑스텐(X-10)', '홈플레이트'],
      answerIndex: 1,
      exp: '컬링의 동심원 표적 전체는 하우스(House), 그 정가운데 중심점은 버튼(Button / Tee)이라 부릅니다.'
    }
  ].map(withShuffledOptions);

  let idx = 0;
  let score = 0;
  const renderSpot = () => {
    if (idx >= spots.length) {
      onRecordScore('courtspot', score);
      stage.innerHTML = `
        <div class="panel-card center-box">
          <span class="pill-badge accent">구역 맞히기 완료</span>
          <h3 class="mt-xs">최종 점수 ${score}점 / 100점</h3>
          <div class="btn-row justify-center mt-md">
            <button class="btn btn-primary" id="retrySpotBtn">다시 하기</button>
            <button class="btn btn-outline" id="backSpotBtn">게임 목록</button>
          </div>
        </div>
      `;
      stage.querySelector('#retrySpotBtn').onclick = () => startCourtSpotGame(stage, { onBack, onRecordScore });
      stage.querySelector('#backSpotBtn').onclick = onBack;
      return;
    }

    const s = spots[idx];
    stage.innerHTML = `
      <div class="panel-card">
        <div class="flex-between mb-sm">
          <button class="btn btn-sm btn-outline" id="quitSpotBtn">← 게임 목록</button>
          <span class="pill-badge">${esc(s.sport)} · ${idx + 1} / ${spots.length} · ${score}점</span>
        </div>
        <h3>도식에 표시된 [★] 구역의 공식 명칭은 무엇일까요?</h3>
        <div class="mt-sm">${s.svg}</div>
        <div class="option-grid cols-2 mt-md">
          ${s.options.map((o, oi) => `<button class="quiz-option-btn" data-si="${oi}">${esc(o)}</button>`).join('')}
        </div>
        <div id="spotFb" class="mt-md"></div>
      </div>
    `;

    stage.querySelector('#quitSpotBtn').onclick = onBack;
    stage.querySelectorAll('[data-si]').forEach(btn => {
      btn.onclick = () => {
        stage.querySelectorAll('[data-si]').forEach(b => (b.disabled = true));
        const pick = Number(btn.dataset.si);
        const ok = pick === s.answerIndex;
        if (ok) score += 20;
        btn.classList.add(ok ? 'correct' : 'wrong');
        if (!ok) stage.querySelector(`[data-si="${s.answerIndex}"]`).classList.add('correct');
        stage.querySelector('#spotFb').innerHTML = `
          <div class="feedback-banner ${ok ? 'is-correct' : 'is-wrong'}">
            <strong>${ok ? '정답입니다 (+20점)' : '오답입니다 — 구역 명칭과 규칙을 확인하세요'}</strong>
            <p>${esc(s.exp)}</p>
            <button class="btn btn-primary btn-sm mt-xs" id="nextSpotBtn">${idx + 1 < spots.length ? '다음 경기장' : '결과 보기'}</button>
          </div>
        `;
        stage.querySelector('#nextSpotBtn').onclick = () => { idx++; renderSpot(); };
      };
    });
  };
  renderSpot();
}

// ============================================================================
// 7. 스포츠 전술 배치 시뮬레이터 (포지션 탐색 + 전술 빈칸 미션)
// ============================================================================
function startTacticsSimulator(stage, { onBack, onRecordScore }) {
  const formations = [
    {
      name: '축구 4-3-3 공격 전술',
      bg: '#15803d',
      nodes: [
        { label: 'GK', x: 35, y: 110, role: '골키퍼: 최후방 방어 및 수비 라인 조율·빌드업 시작점' },
        { label: 'LB', x: 105, y: 40, role: '왼쪽 풀백: 상대 측면 윙어 수비 및 오버래핑 크로스 지원' },
        { label: 'CB', x: 95, y: 88, role: '센터백: 중앙 골문 방어, 공중볼 경합 및 안정적 패스 배급' },
        { label: 'CB', x: 95, y: 132, role: '센터백: 파트너와 간격을 유지하며 침투 패스 차단' },
        { label: 'RB', x: 105, y: 180, role: '오른쪽 풀백: 측면 수비와 공수 전환 기점' },
        { label: 'CM', x: 195, y: 65, role: '중앙 미드필더: 공수 연결고리 및 공간 패스 공급' },
        { label: '★?', x: 175, y: 110, isQuiz: true, answer: '수비형 미드필더 (앵커/볼란치)', options: ['수비형 미드필더 (앵커/볼란치)', '리베로 세터', '외야 중견수', '골어택(GA)'], role: '포백 수비진 바로 앞을 보호하고 양 측면·전방으로 공을 배급하는 팀의 심장 역할입니다!' },
        { label: 'CM', x: 195, y: 155, role: '중앙 미드필더: 전방 압박과 세컨드볼 탈취' },
        { label: 'LW', x: 295, y: 48, role: '왼쪽 윙포워드: 빠른 측면 돌파 후 컷백 패스 또는 안쪽 슈팅' },
        { label: 'ST', x: 315, y: 110, role: '스트라이커: 수비 뒷공간 침투 및 골 결정 마무리' },
        { label: 'RW', x: 295, y: 172, role: '오른쪽 윙포워드: 반대편 크로스 마무리 및 전방 압박' }
      ]
    },
    {
      name: '풋살 1-2-1 다이아몬드 전술',
      bg: '#0f766e',
      nodes: [
        { label: 'GK', x: 45, y: 110, role: '골레이로(GK): 좁은 골문 각도를 좁혀 방어하고 빠른 스로로 역습 시작' },
        { label: '픽소', x: 120, y: 110, role: '픽소(Fixo): 최후방 수비 조율 및 패스 분배 사령관' },
        { label: '알라', x: 205, y: 50, role: '좌측 알라(Ala): 쉼 없는 측면 돌파와 공수 가담' },
        { label: '알라', x: 205, y: 170, role: '우측 알라(Ala): 반대 측면 공간 침투 및 슈팅' },
        { label: '★?', x: 295, y: 110, isQuiz: true, answer: '피보 (Pivo · 최전방 타깃)', options: ['피보 (Pivo · 최전방 타깃)', '유격수', '골디펜스', '리베로'], role: '최전방에서 등지고 공을 지킨 뒤 알라에게 내주거나 반박자 빠른 토킥으로 득점하는 포지션입니다!' }
      ]
    },
    {
      name: '농구 2-3 지역방어 (Zone Defense)',
      bg: '#c2410c',
      nodes: [
        { label: 'G', x: 245, y: 78, role: '앞선 가드 수비: 외곽 3점슛 견제 및 돌파 1차 저지, 속공 선두 출발' },
        { label: 'G', x: 245, y: 142, role: '앞선 가드 수비: 패스 길목 차단(스틸) 및 외곽 슛 체크' },
        { label: 'F', x: 320, y: 55, role: '측면 포워드 수비: 45도·코너 슛 견제 및 리바운드 가담' },
        { label: '★?', x: 332, y: 110, isQuiz: true, answer: '골밑 센터 (페인트존 보호 & 박스아웃 리바운드)', options: ['골밑 센터 (페인트존 보호 & 박스아웃 리바운드)', '하프라인 키커', '배팅 티 타자', '베이스라인 심판'], role: '2-3 지역방어의 핵심 축으로 골밑 침투를 블록하고 박스아웃으로 수비 리바운드를 책임집니다!' },
        { label: 'F', x: 320, y: 165, role: '측면 포워드 수비: 베이스라인 돌파 차단 및 박스아웃' }
      ]
    }
  ];

  let fIdx = 0;
  let score = 0;
  let solvedSet = new Set();
  let activeRoleInfo = '포지션 원(●)을 눌러 각 자리의 역할을 확인하고 [★?] 포지션 과제를 해결하세요.';

  formations.forEach(f => {
    const qn = f.nodes.find(n => n.isQuiz);
    if (qn) qn.options = qn.options.map(randomOrder).sort(byKey).map(unwrap);
  });

  const renderTactic = () => {
    const cur = formations[fIdx];
    const quizNode = cur.nodes.find(n => n.isQuiz);
    const isSolved = solvedSet.has(fIdx);

    stage.innerHTML = `
      <div class="panel-card">
        <div class="flex-between mb-sm">
          <button class="btn btn-sm btn-outline" id="quitTacBtn">← 게임 목록</button>
          <span class="pill-badge accent">전술 점수 ${score}점 (${solvedSet.size}/${formations.length} 완료)</span>
        </div>

        <div class="chip-row mb-sm" style="margin-top:0;">
          ${formations.map((f, i) => `
            <button class="prompt-chip surface ${i === fIdx ? 'active' : ''}" data-fidx="${i}">${f.name}${solvedSet.has(i) ? ' · 완료' : ''}</button>
          `).join('')}
        </div>

        <svg viewBox="0 0 380 220" class="diagram-svg" id="tacticBoardSvg">
          <rect x="12" y="12" width="356" height="196" rx="8" fill="${cur.bg}" stroke="#ffffff" stroke-width="2.5"/>
          <line x1="190" y1="12" x2="190" y2="208" stroke="rgba(255,255,255,0.65)" stroke-width="2"/>
          <circle cx="190" cy="110" r="28" fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="2"/>
          ${cur.nodes.map((n, ni) => `
            <g class="tac-node" data-ni="${ni}" style="cursor:pointer;">
              <circle cx="${n.x}" cy="${n.y}" r="${n.isQuiz ? 15 : 13}" fill="${n.isQuiz ? (isSolved ? '#10b981' : '#facc15') : '#38bdf8'}" stroke="#0f172a" stroke-width="2"/>
              <text x="${n.x}" y="${n.y + 4}" text-anchor="middle" fill="${n.isQuiz && !isSolved ? '#0f172a' : '#ffffff'}" font-size="9.5" font-weight="900">${n.isQuiz && isSolved ? '완료' : n.label}</text>
            </g>
          `).join('')}
        </svg>

        <div class="rule-box school mt-sm" id="roleDescBox">
          <strong>포지션 역할:</strong> ${esc(activeRoleInfo)}
        </div>

        ${!isSolved ? `
          <div class="rule-box mt-sm">
            <strong>전술 배치 과제: 노란색 [★?] 자리에 들어갈 핵심 포지션은?</strong>
            <div class="option-grid cols-2 mt-xs">
              ${quizNode.options.map(opt => `<button class="quiz-option-btn btn-sm" data-tac-opt="${esc(opt)}">${esc(opt)}</button>`).join('')}
            </div>
          </div>
        ` : `<div class="feedback-banner is-correct mt-sm"><strong>${esc(quizNode.answer)} 배치 완료</strong><p>${esc(quizNode.role.replace(/!$/, '.'))}</p></div>`}
      </div>
    `;

    stage.querySelector('#quitTacBtn').onclick = onBack;
    stage.querySelectorAll('[data-fidx]').forEach(b => {
      b.onclick = () => {
        fIdx = Number(b.dataset.fidx);
        activeRoleInfo = '포지션 원(●)을 눌러 역할을 확인하고 [★?] 과제를 해결하세요.';
        renderTactic();
      };
    });

    stage.querySelectorAll('.tac-node').forEach(g => {
      g.onclick = () => {
        const node = cur.nodes[Number(g.dataset.ni)];
        activeRoleInfo = node.role;
        renderTactic();
      };
    });

    stage.querySelectorAll('[data-tac-opt]').forEach(btn => {
      btn.onclick = () => {
        if (btn.dataset.tacOpt === quizNode.answer) {
          solvedSet.add(fIdx);
          score = solvedSet.size * 35;
          onRecordScore('tactics', score);
          activeRoleInfo = quizNode.role;
          renderTactic();
        } else {
          btn.classList.add('wrong');
          btn.disabled = true;
        }
      };
    });
  };
  renderTactic();
}

// ============================================================================
// 8. 나의 최애 스포츠 월드컵 16강 토너먼트
// ============================================================================
function startSportsWorldCup(stage, { onBack, onRecordScore }) {
  let roundPool = [
    { name: '축구', icon: '⚽', desc: '11대11 전 세계 최고 인기 필드 구기 · 오프사이드와 팀 빌드업의 묘미' },
    { name: '농구', icon: '🏀', desc: '5대5 코트 위 빠른 공수 전환 · 레이업과 3점슛, 픽앤롤 전술' },
    { name: '배구', icon: '🏐', desc: '6대6 네트 너머 리시브-토스-스파이크 3단 협동의 정수' },
    { name: '배드민턴', icon: '🏸', desc: '스매시와 헤어핀! 누구나 쉽게 시작해 깊게 빠져드는 라켓 스포츠' },
    { name: '피클볼', icon: '🎾', desc: '배드민턴·탁구·테니스의 장점을 모은 키친 전술 뉴스포츠' },
    { name: '츄크볼', icon: '🎯', desc: '몸싸움·가로채기 제로! 양방향 바운드 네트 평화의 뉴스포츠' },
    { name: '킨볼', icon: '🟣', desc: '1.22m 초대형 공! 핑크·그레이·블랙 3팀 동시 협동 스포츠' },
    { name: '플로어볼', icon: '🏑', desc: '체육관 마루 위에서 안전하고 박진감 넘치게 즐기는 실내 하키' },
    { name: '플라잉디스크', icon: '🥏', desc: '심판 없는 자율 심판(SOTG)! 엔드존을 향한 짜릿한 원반 패스' },
    { name: '티볼', icon: '🏏', desc: '투수 없이 배팅 티 위 공을 호쾌하게 타격하는 학교 체육 인기 구기' },
    { name: '풋살', icon: '🥅', desc: '5대5 좁은 코트 위 현란한 발바닥 컨트롤과 쉼 없는 슈팅' },
    { name: '탁구', icon: '🏓', desc: '0.1초 순발력과 스핀 회전 승부! 11점 랠리의 짜릿함' },
    { name: '양궁', icon: '🏹', desc: '흔들림 없는 집중력으로 70m 노란 과녁 X10을 꿰뚫는 효자 종목' },
    { name: '스포츠클라이밍', icon: '🧗', desc: '삼지점 균형과 두뇌 루트 파인딩으로 정상 홀드를 완등하는 도전' },
    { name: '쇼트트랙·컬링', icon: '⛷️', desc: '짜릿한 코너 추월 레이스와 빙판 위의 체스 두뇌 전략' },
    { name: '음악줄넘기', icon: '🎵', desc: '신나는 비트 위 모둠원 전원이 호흡을 맞추는 리듬 체육' }
  ].map(randomOrder).sort(byKey).map(unwrap);

  let nextRound = [];
  let matchIdx = 0;

  const renderMatch = () => {
    if (roundPool.length === 1) {
      const champ = roundPool[0];
      onRecordScore('worldcupChamp', champ.name);
      stage.innerHTML = `
        <div class="panel-card center-box">
          <div class="big-emoji">${champ.icon}</div>
          <span class="pill-badge accent">체육 종목 16강 토너먼트 최종 선택</span>
          <h2 class="mt-xs">${esc(champ.name)}</h2>
          <p class="mt-xs">${esc(champ.desc.replace(/!/g, ' ·'))}</p>
          <p class="muted-text mt-sm">[종목 백과]와 [체육 퀴즈]에서 ${esc(champ.name)}의 공식 규칙과 학교 수업 변형 규칙을 확인해 보세요.</p>
          <div class="btn-row justify-center mt-md">
            <button class="btn btn-primary" id="retryWcBtn">다시 하기</button>
            <button class="btn btn-outline" id="backWcBtn">게임 목록</button>
          </div>
        </div>
      `;
      stage.querySelector('#retryWcBtn').onclick = () => startSportsWorldCup(stage, { onBack, onRecordScore });
      stage.querySelector('#backWcBtn').onclick = onBack;
      return;
    }

    const roundTitle = roundPool.length === 16 ? '16강' : roundPool.length === 8 ? '8강' : roundPool.length === 4 ? '준결승 (4강)' : '결승전';
    const left = roundPool[matchIdx * 2];
    const right = roundPool[matchIdx * 2 + 1];

    stage.innerHTML = `
      <div class="panel-card">
        <div class="flex-between mb-sm">
          <button class="btn btn-sm btn-outline" id="quitWcBtn">← 게임 목록</button>
          <span class="pill-badge accent">${roundTitle} (${matchIdx + 1} / ${roundPool.length / 2})</span>
        </div>
        <h3 style="text-align:center;">체육 시간에 더 배우고 싶은 종목을 선택하세요</h3>
        <div class="card-grid cols-2 mt-md">
          <button class="feature-card interactive-card center-box" id="pickLeftBtn" style="border:2px solid var(--border-color);">
            <div class="big-emoji">${left.icon}</div>
            <h3>${esc(left.name)}</h3>
            <p class="muted-text mt-xs">${esc(left.desc.replace(/!/g, ' ·'))}</p>
          </button>
          <button class="feature-card interactive-card center-box" id="pickRightBtn" style="border:2px solid var(--border-color);">
            <div class="big-emoji">${right.icon}</div>
            <h3>${esc(right.name)}</h3>
            <p class="muted-text mt-xs">${esc(right.desc.replace(/!/g, ' ·'))}</p>
          </button>
        </div>
      </div>
    `;

    stage.querySelector('#quitWcBtn').onclick = onBack;
    const choose = (winner) => {
      nextRound.push(winner);
      matchIdx++;
      if (matchIdx * 2 >= roundPool.length) {
        roundPool = nextRound;
        nextRound = [];
        matchIdx = 0;
      }
      renderMatch();
    };
    stage.querySelector('#pickLeftBtn').onclick = () => choose(left);
    stage.querySelector('#pickRightBtn').onclick = () => choose(right);
  };
  renderMatch();
}

// ============================================================================
// 9. 스포츠 상식 60초 스피드 퀴즈 (타임어택)
// ============================================================================
function startSpeedQuizGame(stage, { quizList, onBack, onRecordScore }) {
  const pool = [...quizList].map(randomOrder).sort(byKey).map(unwrap).map(withShuffledOptions);
  let idx = 0;
  let score = 0;
  let correctCnt = 0;
  let timeLeft = 60;
  let timer = null;

  const stopTimer = () => {
    if (timer) { clearInterval(timer); activeTimers.delete(timer); timer = null; }
  };

  const finishSpeed = () => {
    stopTimer();
    onRecordScore('speedquiz', score);
    stage.innerHTML = `
      <div class="panel-card center-box">
        <span class="pill-badge accent">60초 스피드 퀴즈 종료</span>
        <h3 class="mt-xs">최종 점수 ${score}점 (정답 ${correctCnt}문항)</h3>
        <div class="btn-row justify-center mt-md">
          <button class="btn btn-primary" id="retrySpdBtn">다시 하기</button>
          <button class="btn btn-outline" id="backSpdBtn">게임 목록</button>
        </div>
      </div>
    `;
    stage.querySelector('#retrySpdBtn').onclick = () => startSpeedQuizGame(stage, { quizList, onBack, onRecordScore });
    stage.querySelector('#backSpdBtn').onclick = onBack;
  };

  const renderFastQ = () => {
    const q = pool[idx % pool.length];
    stage.innerHTML = `
      <div class="panel-card">
        <div class="flex-between mb-sm">
          <button class="btn btn-sm btn-outline" id="quitSpdBtn">← 중단</button>
          <div>
            <span class="pill-badge" id="spdTimeBadge">남은 시간 ${timeLeft}초</span>
            <span class="pill-badge accent">${score}점 (${correctCnt}정답)</span>
          </div>
        </div>
        <span class="tag-chip">${esc(q.sport)}</span>
        <h3 class="mt-xs">${esc(q.question)}</h3>
        <div class="option-grid ${q.type === 'ox' ? 'cols-2' : ''} mt-md">
          ${q.options.map((o, oi) => `<button class="quiz-option-btn" data-spdoi="${oi}">${esc(o)}</button>`).join('')}
        </div>
      </div>
    `;

    stage.querySelector('#quitSpdBtn').onclick = () => { stopTimer(); onBack(); };
    stage.querySelectorAll('[data-spdoi]').forEach(btn => {
      btn.onclick = () => {
        const pick = Number(btn.dataset.spdoi);
        if (pick === q.answerIndex) {
          score += 15;
          correctCnt++;
        } else {
          score = Math.max(0, score - 5);
        }
        idx++;
        renderFastQ();
      };
    });
  };

  renderFastQ();
  // 탭 전환·화면 꺼짐으로 setInterval이 늦어져도 실제 경과 시간 기준으로 계산
  const endAt = Date.now() + timeLeft * 1000;
  timer = setInterval(() => {
    if (!stage.isConnected) { stopTimer(); return; }
    timeLeft = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
    const badge = stage.querySelector('#spdTimeBadge');
    if (badge) badge.textContent = `남은 시간 ${timeLeft}초`;
    if (timeLeft <= 0) finishSpeed();
  }, 250);
  activeTimers.add(timer);
}

