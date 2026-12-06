/**
 * PE AI — SPORTS TALK 플래시게임 감성 HTML5 Canvas 스포츠 아케이드 5종
 * - 외부 엔진·라이브러리 없이 순수 Canvas 2D + Web Audio로 구현 (오프라인·전자칠판·태블릿·PC 완벽 지원)
 * - 1) 슬라임 배구 랠리 (1P AI 대결 / 2P 교실 대전 · 3회 터치 규칙 적용)
 * - 2) 농구 포물선 슈팅 챌린지 (입사각·뱅크샷·클린샷 물리 아케이드)
 * - 3) 양궁 바람 계산 텐링 챌린지 (풍향·풍속 보정 · 경계선 상위 점수 규칙 적용)
 * - 4) 축구 승부차기 심리전 (1P 공수 교대 / 2P 청팀·백팀 교실 승부차기 대전)
 * - 5) 육상 100m 허들 & 반응속도 레이스 (0.100초 부정출발 규정 · 허들 타이밍 도약)
 */

const arcEsc = (v) => String(v ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

let arcadeCleanupFns = [];
let arcadeAudioCtx = null;
let arcadeMuted = false;

export function stopActiveArcade() {
  for (const fn of arcadeCleanupFns) {
    try { fn(); } catch (_) { /* ignore */ }
  }
  arcadeCleanupFns = [];
}

function registerCleanup(fn) {
  arcadeCleanupFns.push(fn);
}

function playArcadeSfx(kind = 'hit') {
  if (arcadeMuted) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!arcadeAudioCtx || arcadeAudioCtx.state === 'closed') arcadeAudioCtx = new Ctx();
    if (arcadeAudioCtx.state === 'suspended') arcadeAudioCtx.resume().catch(() => {});

    const now = arcadeAudioCtx.currentTime;
    const osc = arcadeAudioCtx.createOscillator();
    const gain = arcadeAudioCtx.createGain();
    osc.connect(gain).connect(arcadeAudioCtx.destination);

    if (kind === 'hit') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(560, now + 0.08);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.start(now); osc.stop(now + 0.1);
    } else if (kind === 'score') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523, now);
      osc.frequency.setValueAtTime(659, now + 0.08);
      osc.frequency.setValueAtTime(784, now + 0.16);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.start(now); osc.stop(now + 0.31);
    } else if (kind === 'foul' || kind === 'miss') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(130, now + 0.22);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
      osc.start(now); osc.stop(now + 0.24);
    } else if (kind === 'gun') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.14);
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.start(now); osc.stop(now + 0.16);
    }
  } catch (_) { /* ignore */ }
}

export const ARCADE_CATALOG = [
  {
    id: 'slimevolley',
    badge: '1인 / 2인 대전',
    title: '슬라임 배구 랠리',
    desc: '고전 플래시 배구 감성의 실시간 물리 게임입니다. 배구 3회 터치 제한 규칙을 지키며 7점을 먼저 따내세요.',
    ruleTip: '배구 규칙 적용: 한 진영에서 4번째로 공에 닿으면 오버타임(포히트) 반칙으로 상대가 득점합니다.',
    bestLabel: (bs) => (bs.slimevolley ? `최다 승리 ${bs.slimevolley}회` : '7점 선취')
  },
  {
    id: 'hoopshot',
    badge: '물리 슈팅',
    title: '농구 포물선 자유투 · 3점슛',
    desc: '드래그로 발사 각도와 힘을 조절해 60초 동안 연속 득점에 도전합니다. 클린샷과 뱅크샷 물리 판정을 지원합니다.',
    ruleTip: '역학 원리: 농구 슛은 45°~52°의 높은 입사각으로 던질수록 림 통과 면적이 넓어져 성공률이 올라갑니다.',
    bestLabel: (bs) => `최고 ${bs.hoopshot || 0}점`
  },
  {
    id: 'archerywind',
    badge: '바람 · 조준',
    title: '양궁 바람 계산 텐링 챌린지',
    desc: '매 발 바뀌는 풍향·풍속을 계산해 오조준으로 6발(만점 60점)을 쏘며, 경계선 상위 점수 규정이 적용됩니다.',
    ruleTip: '양궁 규칙 적용: 화살대가 두 점수 구역의 경계선(라인)에 살짝이라도 닿으면 더 높은 점수로 인정됩니다.',
    bestLabel: (bs) => `최고 ${bs.archerywind || 0} / 60점`
  },
  {
    id: 'penaltykick',
    badge: '1인 / 2인 심리전',
    title: '축구 승부차기 대결',
    desc: '6구역 코너 조준과 파워 타이밍으로 골키퍼를 뚫거나, 교실 전자칠판에서 두 팀이 번갈아 차고 막으며 승부합니다.',
    ruleTip: '승부차기 규칙: 양 팀 5회씩 교대로 실시하며, 동점일 경우 한쪽이 앞설 때까지 1회씩 서든데스로 이어집니다.',
    bestLabel: (bs) => (bs.penaltykick ? `통산 ${bs.penaltykick}승` : '5라운드')
  },
  {
    id: 'hurdlesprint',
    badge: '반응속도 · 리듬',
    title: '육상 100m 허들 스프린트',
    desc: '총성 반응속도(0.100초 미만 부정출발 실격 규정)를 측정하고 5개의 허들을 타이밍 맞춰 넘어 최고 기록에 도전합니다.',
    ruleTip: '육상 규칙 적용: 신경 전달 시간상 총성 후 0.100초 미만의 반응은 예측 출발로 간주되어 부정출발이 선언됩니다.',
    bestLabel: (bs) => (bs.hurdlesprint ? `최고 ${(bs.hurdlesprint / 1000).toFixed(2)}초` : '기록 도전')
  }
];

function renderArcadeShell(stage, { title, ruleTip, onBack, rightControlsHtml = '' }) {
  stage.innerHTML = `
    <div class="panel-card arcade-stage-card">
      <div class="flex-between mb-xs">
        <button type="button" class="btn btn-sm btn-outline" id="arcQuitBtn">← 게임 목록</button>
        <div class="btn-row">
          ${rightControlsHtml}
          <button type="button" class="btn btn-sm btn-outline" id="arcMuteBtn">${arcadeMuted ? '효과음 꺼짐' : '효과음 켜짐'}</button>
        </div>
      </div>
      <div class="flex-between mb-xs">
        <h3 style="font-size:1.1rem;">${arcEsc(title)}</h3>
        <span class="muted-text" style="font-size:0.8rem;">키보드 · 마우스 · 터치 모두 지원</span>
      </div>
      <div id="arcBodyWrap"></div>
      <div class="rule-box mt-sm" style="padding:0.6rem 0.85rem;font-size:0.85rem;">
        <strong class="text-accent">체육 원리 · 규칙 포인트:</strong> ${arcEsc(ruleTip)}
      </div>
    </div>
  `;

  stage.querySelector('#arcQuitBtn').onclick = () => {
    stopActiveArcade();
    onBack();
  };
  stage.querySelector('#arcMuteBtn').onclick = (e) => {
    arcadeMuted = !arcadeMuted;
    e.currentTarget.textContent = arcadeMuted ? '효과음 꺼짐' : '효과음 켜짐';
  };
  return stage.querySelector('#arcBodyWrap');
}

export function launchArcadeGame(gameId, stage, { onBack, onRecordScore, bestScores }) {
  stopActiveArcade();
  const meta = ARCADE_CATALOG.find(g => g.id === gameId);
  if (!meta) return;

  if (gameId === 'slimevolley') startSlimeVolley(stage, meta, { onBack, onRecordScore, bestScores });
  else if (gameId === 'hoopshot') startHoopShot(stage, meta, { onBack, onRecordScore, bestScores });
  else if (gameId === 'archerywind') startArcheryWind(stage, meta, { onBack, onRecordScore, bestScores });
  else if (gameId === 'penaltykick') startPenaltyKick(stage, meta, { onBack, onRecordScore, bestScores });
  else if (gameId === 'hurdlesprint') startHurdleSprint(stage, meta, { onBack, onRecordScore, bestScores });
}

// ============================================================================
// 1. 슬라임 배구 랠리 (1인 AI 대결 / 2인 로컬 대전 · 3터치 규칙)
// ============================================================================
function startSlimeVolley(stage, meta, { onBack, onRecordScore, bestScores }) {
  let twoPlayer = false;

  const mount = () => {
    stopActiveArcade();
    const modeBtns = `
      <button type="button" class="btn btn-sm ${!twoPlayer ? 'btn-primary' : 'btn-outline'}" id="svMode1P">1인 (vs AI)</button>
      <button type="button" class="btn btn-sm ${twoPlayer ? 'btn-primary' : 'btn-outline'}" id="svMode2P">2인 교실 대전</button>
    `;
    const wrap = renderArcadeShell(stage, { title: meta.title, ruleTip: meta.ruleTip, onBack, rightControlsHtml: modeBtns });
    stage.querySelector('#svMode1P').onclick = () => { twoPlayer = false; mount(); };
    stage.querySelector('#svMode2P').onclick = () => { twoPlayer = true; mount(); };

    wrap.innerHTML = `
      <div class="arcade-canvas-wrap">
        <canvas id="svCanvas" width="720" height="380"></canvas>
      </div>
      <div class="arcade-touch-row mt-xs">
        <div class="arcade-pad-group">
          <span class="muted-text" style="font-size:0.76rem;">청팀 (A·D / W)</span>
          <div class="btn-row">
            <button type="button" class="btn btn-outline arcade-pad-btn" data-pad="p1L">◀</button>
            <button type="button" class="btn btn-primary arcade-pad-btn" data-pad="p1J">점프</button>
            <button type="button" class="btn btn-outline arcade-pad-btn" data-pad="p1R">▶</button>
          </div>
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="svResetMatchBtn">새 경기</button>
        ${twoPlayer ? `
          <div class="arcade-pad-group">
            <span class="muted-text" style="font-size:0.76rem;">백팀 (←·→ / ↑)</span>
            <div class="btn-row">
              <button type="button" class="btn btn-outline arcade-pad-btn" data-pad="p2L">◀</button>
              <button type="button" class="btn btn-secondary arcade-pad-btn" data-pad="p2J">점프</button>
              <button type="button" class="btn btn-outline arcade-pad-btn" data-pad="p2R">▶</button>
            </div>
          </div>
        ` : `<span class="muted-text" style="font-size:0.82rem;">7점 선취 · 내 진영 3회 이내 넘기기</span>`}
      </div>
    `;

    const canvas = wrap.querySelector('#svCanvas');
    const ctx = canvas.getContext('2d');
    const W = 720, H = 380, GROUND = 336, NET_X = 360, NET_TOP = 228;
    const WIN_SCORE = 7;

    const keys = {};
    const onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      keys[e.code] = true;
    };
    const onKeyUp = (e) => { keys[e.code] = false; };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    registerCleanup(() => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    });

    // 터치·마우스 홀드 패드 바인딩
    const padState = { p1L: false, p1R: false, p1J: false, p2L: false, p2R: false, p2J: false };
    wrap.querySelectorAll('[data-pad]').forEach(btn => {
      const k = btn.dataset.pad;
      const setOn = (e) => { e.preventDefault(); padState[k] = true; };
      const setOff = () => { padState[k] = false; };
      btn.addEventListener('pointerdown', setOn);
      btn.addEventListener('pointerup', setOff);
      btn.addEventListener('pointerleave', setOff);
      btn.addEventListener('pointercancel', setOff);
    });

    let scoreL = 0, scoreR = 0;
    let touchesL = 0, touchesR = 0;
    let bannerMsg = '서브 시작 — 3번 안에 상대 코트로 넘기세요';
    let pauseTimer = 0.9;
    let gameOver = false;
    let hitCooldownL = 0, hitCooldownR = 0;

    const p1 = { x: 170, y: GROUND, vx: 0, vy: 0, r: 36 };
    const p2 = { x: 550, y: GROUND, vx: 0, vy: 0, r: 36 };
    const ball = { x: 170, y: 150, vx: 0, vy: 0, r: 16 };

    const resetRound = (serverSide, msg) => {
      p1.x = 170; p1.y = GROUND; p1.vx = 0; p1.vy = 0;
      p2.x = 550; p2.y = GROUND; p2.vx = 0; p2.vy = 0;
      ball.x = serverSide === 'L' ? 180 : 540;
      ball.y = 148;
      ball.vx = 0;
      ball.vy = 0;
      touchesL = 0;
      touchesR = 0;
      bannerMsg = msg;
      pauseTimer = 1.0;
    };

    wrap.querySelector('#svResetMatchBtn').onclick = () => {
      scoreL = 0; scoreR = 0; gameOver = false;
      resetRound('L', '새 경기 시작');
    };

    const awardPoint = (winner, reason) => {
      if (winner === 'L') { scoreL++; playArcadeSfx('score'); }
      else { scoreR++; playArcadeSfx(twoPlayer ? 'score' : 'foul'); }

      if (scoreL >= WIN_SCORE || scoreR >= WIN_SCORE) {
        gameOver = true;
        if (scoreL >= WIN_SCORE && !twoPlayer) {
          onRecordScore('slimevolley', (bestScores.slimevolley || 0) + 1);
        }
        bannerMsg = `${scoreL >= WIN_SCORE ? '청팀' : (twoPlayer ? '백팀' : 'AI팀')} 7점 선취 승리 (${reason}) — [새 경기]를 눌러 다시 도전하세요`;
      } else {
        resetRound(winner, `${reason} → ${winner === 'L' ? '청팀' : (twoPlayer ? '백팀' : 'AI')} 득점`);
      }
    };

    let lastTs = performance.now();
    const step = (now) => {
      if (!canvas.isConnected) return;
      const dt = Math.min(0.033, (now - lastTs) / 1000);
      lastTs = now;

      if (!gameOver) {
        if (pauseTimer > 0) {
          pauseTimer = Math.max(0, pauseTimer - dt);
        } else {
          hitCooldownL = Math.max(0, hitCooldownL - dt);
          hitCooldownR = Math.max(0, hitCooldownR - dt);

          // 1P 조작
          const moveL = (keys.KeyA || (!twoPlayer && keys.ArrowLeft) || padState.p1L ? -1 : 0) +
                        (keys.KeyD || (!twoPlayer && keys.ArrowRight) || padState.p1R ? 1 : 0);
          p1.vx = moveL * 310;
          if ((keys.KeyW || (!twoPlayer && (keys.ArrowUp || keys.Space)) || padState.p1J) && p1.y >= GROUND - 1) {
            p1.vy = -520;
          }

          // 2P 또는 AI 조작
          if (twoPlayer) {
            const moveR = (keys.ArrowLeft || padState.p2L ? -1 : 0) + (keys.ArrowRight || padState.p2R ? 1 : 0);
            p2.vx = moveR * 310;
            if ((keys.ArrowUp || padState.p2J) && p2.y >= GROUND - 1) p2.vy = -520;
          } else {
            // 예측형 AI 슬라임
            let targetX = 560;
            if (ball.x > NET_X - 30 || ball.vx > 80) {
              targetX = Math.min(W - 44, Math.max(NET_X + 46, ball.x + 14));
              if (ball.x > NET_X + 10 && ball.y < 250 && Math.abs(ball.x - p2.x) < 52 && p2.y >= GROUND - 1) {
                p2.vy = -510;
              }
            }
            const diff = targetX - p2.x;
            p2.vx = Math.abs(diff) > 8 ? Math.sign(diff) * 275 : 0;
          }

          // 플레이어 물리 업데이트
          [p1, p2].forEach((p, idx) => {
            p.vy += 1280 * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (p.y > GROUND) { p.y = GROUND; p.vy = 0; }
            if (idx === 0) p.x = Math.max(p.r, Math.min(NET_X - p.r - 6, p.x));
            else p.x = Math.max(NET_X + p.r + 6, Math.min(W - p.r, p.x));
          });

          // 공 물리 업데이트
          ball.vy += 760 * dt;
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;

          // 좌우 벽·천장 반사
          if (ball.x < ball.r) { ball.x = ball.r; ball.vx = Math.abs(ball.vx) * 0.9; }
          if (ball.x > W - ball.r) { ball.x = W - ball.r; ball.vx = -Math.abs(ball.vx) * 0.9; }
          if (ball.y < ball.r) { ball.y = ball.r; ball.vy = Math.abs(ball.vy) * 0.85; }

          // 네트 기둥 & 상단 충돌
          if (ball.y + ball.r > NET_TOP && Math.abs(ball.x - NET_X) < ball.r + 5) {
            if (ball.y < NET_TOP + 10 && ball.vy > 0) {
              ball.y = NET_TOP - ball.r;
              ball.vy = -Math.abs(ball.vy) * 0.78;
            } else {
              ball.x = ball.x < NET_X ? NET_X - ball.r - 5 : NET_X + ball.r + 5;
              ball.vx = -ball.vx * 0.82;
            }
          }

          // 진영 넘어감 감지 시 반대편 터치 카운트 초기화
          if (ball.x > NET_X + 6 && touchesL > 0) touchesL = 0;
          if (ball.x < NET_X - 6 && touchesR > 0) touchesR = 0;

          // 반원 슬라임 충돌 판정
          const checkSlimeHit = (p, side) => {
            const dx = ball.x - p.x;
            const dy = ball.y - p.y;
            const dist = Math.hypot(dx, dy);
            if (dist < p.r + ball.r && ball.y <= p.y + 8) {
              const nx = dx / (dist || 1);
              const ny = dy / (dist || 1);
              ball.x = p.x + nx * (p.r + ball.r + 2);
              ball.y = p.y + ny * (p.r + ball.r + 2);
              const speed = 520;
              ball.vx = nx * speed + p.vx * 0.35;
              ball.vy = Math.min(-260, ny * speed + p.vy * 0.25);
              playArcadeSfx('hit');

              if (side === 'L' && hitCooldownL <= 0) {
                hitCooldownL = 0.18;
                touchesL++;
                touchesR = 0;
                if (touchesL > 3) awardPoint('R', '청팀 4회 접촉(오버타임) 반칙');
              } else if (side === 'R' && hitCooldownR <= 0) {
                hitCooldownR = 0.18;
                touchesR++;
                touchesL = 0;
                if (touchesR > 3) awardPoint('L', `${twoPlayer ? '백팀' : 'AI팀'} 4회 접촉(오버타임) 반칙`);
              }
            }
          };
          checkSlimeHit(p1, 'L');
          checkSlimeHit(p2, 'R');

          // 바닥 착지 득점 판정
          if (ball.y + ball.r >= GROUND) {
            if (ball.x < NET_X) awardPoint('R', '청팀 코트 낙하');
            else awardPoint('L', `${twoPlayer ? '백팀' : 'AI'} 코트 낙하`);
          }
        }
      }

      // 렌더링
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, W, H);
      // 코트 바닥 (청/백 구분)
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(0, GROUND, NET_X, H - GROUND);
      ctx.fillStyle = '#7c2d12';
      ctx.fillRect(NET_X, GROUND, NET_X, H - GROUND);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(0, GROUND - 3, W, 3);
      // 네트
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(NET_X - 4, NET_TOP, 8, GROUND - NET_TOP);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(NET_X - 5, NET_TOP, 10, 10);

      // 슬라임 그리기 함수
      const drawSlime = (p, bodyColor, eyeDir, label) => {
        ctx.fillStyle = bodyColor;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x + eyeDir * 13, p.y - 17, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(p.x + eyeDir * 15, p.y - 17, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '700 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, p.x, GROUND + 22);
      };
      drawSlime(p1, '#38bdf8', 1, `청팀 (터치 ${touchesL}/3)`);
      drawSlime(p2, '#fb923c', -1, `${twoPlayer ? '백팀' : 'AI팀'} (터치 ${touchesR}/3)`);

      // 배구공
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = 2;
      ctx.stroke();

      // 상단 스코어보드
      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      ctx.fillRect(230, 12, 260, 48);
      ctx.strokeStyle = '#334155';
      ctx.strokeRect(230, 12, 260, 48);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${scoreL}  :  ${scoreR}`, 360, 44);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 13px sans-serif';
      ctx.fillText(bannerMsg, 360, 82);
      ctx.textAlign = 'left';

      currentRaf = requestAnimationFrame(step);
    };
    let currentRaf = requestAnimationFrame(step);
    registerCleanup(() => cancelAnimationFrame(currentRaf));
  };

  mount();
}

// ============================================================================
// 2. 농구 포물선 슈팅 챌린지 (각도·파워 드래그 조준 · 60초 타임어택)
// ============================================================================
function startHoopShot(stage, meta, { onBack, onRecordScore }) {
  const wrap = renderArcadeShell(stage, { title: meta.title, ruleTip: meta.ruleTip, onBack });
  wrap.innerHTML = `
    <div class="arcade-canvas-wrap">
      <canvas id="hoopCanvas" width="720" height="380" style="touch-action:none;cursor:crosshair;"></canvas>
    </div>
    <div class="flex-between mt-xs">
      <span class="muted-text" style="font-size:0.84rem;" id="hoopStatusText">공 근처에서 화면을 누른 채 당겨 각도(45°~52° 권장)와 힘을 맞춘 뒤 놓으세요.</span>
      <button type="button" class="btn btn-outline btn-sm" id="hoopRestartBtn">다시 시작</button>
    </div>
  `;

  const canvas = wrap.querySelector('#hoopCanvas');
  const ctx = canvas.getContext('2d');
  const statusEl = wrap.querySelector('#hoopStatusText');
  const W = 720, H = 380, FLOOR = 344;

  let score = 0;
  let streak = 0;
  let makes = 0;
  let timeLeft = 60;
  let endAt = Date.now() + 60000;
  let finished = false;

  const shooter = { x: 135, y: 268 };
  const hoop = { x: 585, y: 158, baseY: 158, rimR: 28, dir: 1 };
  let ball = { x: shooter.x, y: shooter.y, vx: 0, vy: 0, r: 14, flying: false, touchedRim: false, touchedBoard: false, passedTop: false, scoredThisShot: false };
  let aiming = false;
  let aimVec = { vx: 420, vy: -520, deg: 51, pct: 74 };
  let lastJudge = '드래그하여 첫 슛을 던져 보세요';

  const resetBall = () => {
    ball = { x: shooter.x, y: shooter.y, vx: 0, vy: 0, r: 14, flying: false, touchedRim: false, touchedBoard: false, passedTop: false, scoredThisShot: false };
    if (makes >= 3) {
      hoop.baseY = 128 + (makes * 29) % 75;
    }
  };

  const restart = () => {
    score = 0; streak = 0; makes = 0;
    timeLeft = 60; endAt = Date.now() + 60000; finished = false;
    hoop.baseY = 158; hoop.y = 158;
    lastJudge = '새 라운드 시작';
    resetBall();
  };
  wrap.querySelector('#hoopRestartBtn').onclick = restart;

  const getCanvasPt = (e) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H
    };
  };

  const updateAimFromPt = (pt) => {
    // 공에서 마우스 방향(또는 슬링샷 반대 방향 둘 다 직관적이도록: 골대 쪽으로 그으면 전방 조준, 뒤로 당기면 새총 조준 모두 지원)
    let dx = pt.x - shooter.x;
    let dy = pt.y - shooter.y;
    if (dx < -15) { dx = -dx * 2.2; dy = -dy * 2.2; } // 뒤로 당기기(새총 방식)
    dx = Math.max(60, Math.min(340, dx));
    dy = Math.min(-60, Math.max(-360, dy));
    const power = Math.min(1, Math.max(0.38, Math.hypot(dx, dy) / 340));
    const spd = 420 + power * 430;
    const ang = Math.atan2(-dy, dx);
    aimVec = {
      vx: Math.cos(ang) * spd,
      vy: -Math.sin(ang) * spd,
      deg: Math.round((ang * 180) / Math.PI),
      pct: Math.round(power * 100)
    };
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (finished || ball.flying) return;
    aiming = true;
    canvas.setPointerCapture?.(e.pointerId);
    updateAimFromPt(getCanvasPt(e));
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!aiming) return;
    updateAimFromPt(getCanvasPt(e));
  });
  canvas.addEventListener('pointerup', () => {
    if (!aiming || ball.flying || finished) return;
    aiming = false;
    ball.flying = true;
    ball.vx = aimVec.vx;
    ball.vy = aimVec.vy;
    statusEl.textContent = `발사 각도 ${aimVec.deg}° · 파워 ${aimVec.pct}%`;
  });

  let lastTs = performance.now();
  const loop = (now) => {
    if (!canvas.isConnected) return;
    const dt = Math.min(0.033, (now - lastTs) / 1000);
    lastTs = now;

    if (!finished) {
      timeLeft = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      if (timeLeft <= 0 && !ball.flying) {
        finished = true;
        onRecordScore('hoopshot', score);
        lastJudge = `경기 종료 · 최종 ${score}점 (${makes}골 성공)`;
      }
    }

    // 6골 이상부터 골대 상하 무빙 챌린지
    if (makes >= 6 && !finished) {
      hoop.y += hoop.dir * 38 * dt;
      if (hoop.y < 105) { hoop.y = 105; hoop.dir = 1; }
      if (hoop.y > 215) { hoop.y = 215; hoop.dir = -1; }
    } else {
      hoop.y = hoop.baseY;
    }

    if (ball.flying) {
      const prevY = ball.y;
      ball.vy += 690 * dt;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;

      // 백보드 충돌 (x = hoop.x + hoop.rimR + 8)
      const boardX = hoop.x + hoop.rimR + 8;
      if (ball.x + ball.r > boardX && ball.x - ball.r < boardX + 10 && ball.y > hoop.y - 72 && ball.y < hoop.y + 18 && ball.vx > 0) {
        ball.x = boardX - ball.r;
        ball.vx = -Math.abs(ball.vx) * 0.68;
        ball.touchedBoard = true;
        playArcadeSfx('hit');
      }

      // 앞쪽·뒤쪽 림 끝점 원형 탄성 충돌
      const rimPts = [[hoop.x - hoop.rimR, hoop.y], [hoop.x + hoop.rimR, hoop.y]];
      for (const [rx, ry] of rimPts) {
        const dx = ball.x - rx;
        const dy = ball.y - ry;
        const d = Math.hypot(dx, dy);
        if (d < ball.r + 4) {
          const nx = dx / (d || 1), ny = dy / (d || 1);
          ball.x = rx + nx * (ball.r + 4.5);
          ball.y = ry + ny * (ball.r + 4.5);
          const dot = ball.vx * nx + ball.vy * ny;
          if (dot < 0) {
            ball.vx = (ball.vx - 1.65 * dot * nx) * 0.78;
            ball.vy = (ball.vy - 1.65 * dot * ny) * 0.78;
            ball.touchedRim = true;
            playArcadeSfx('hit');
          }
        }
      }

      // 림 위쪽에서 아래쪽으로 통과했는지 득점 판정
      if (ball.y < hoop.y && Math.abs(ball.x - hoop.x) < hoop.rimR - 3) {
        ball.passedTop = true;
      }
      if (!ball.scoredThisShot && ball.passedTop && prevY <= hoop.y + 4 && ball.y >= hoop.y && ball.vy > 0 && Math.abs(ball.x - hoop.x) < hoop.rimR - 4) {
        ball.scoredThisShot = true;
        makes++;
        streak++;
        const isSwish = !ball.touchedRim && !ball.touchedBoard;
        const pts = (isSwish ? 3 : 2) + Math.min(4, streak - 1);
        score += pts;
        onRecordScore('hoopshot', score);
        playArcadeSfx('score');
        lastJudge = isSwish
          ? `클린샷 성공 (+${pts}점 · ${streak}연속)`
          : (ball.touchedBoard ? `백보드 뱅크샷 성공 (+${pts}점 · ${streak}연속)` : `림인 득점 (+${pts}점 · ${streak}연속)`);
      }

      if (ball.y > FLOOR - ball.r || ball.x > W + 40 || ball.x < -40) {
        if (!ball.scoredThisShot) {
          streak = 0;
          playArcadeSfx('miss');
          lastJudge = `노골 (발사각 ${aimVec.deg}° — 45°~52° 포물선을 노려보세요)`;
        }
        resetBall();
      }
    }

    // 화면 렌더링
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(0, FLOOR, W, H - FLOOR);
    ctx.strokeStyle = '#fdba74';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, FLOOR); ctx.lineTo(W, FLOOR); ctx.stroke();

    // 슈터 캐릭터
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(shooter.x - 10, shooter.y + 8, 20, FLOOR - shooter.y - 8);
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(shooter.x, shooter.y - 8, 13, 0, Math.PI * 2); ctx.fill();

    // 조준 가이드 궤적 점선 (초반 0.45초 미리보기)
    if (!ball.flying && !finished) {
      ctx.fillStyle = aiming ? '#fde047' : 'rgba(148, 163, 184, 0.45)';
      for (let i = 1; i <= 9; i++) {
        const t = i * 0.05;
        const px = shooter.x + aimVec.vx * t;
        const py = shooter.y + aimVec.vy * t + 0.5 * 690 * t * t;
        ctx.beginPath(); ctx.arc(px, py, 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 12px sans-serif';
      ctx.fillText(`조준 각도 ${aimVec.deg}° · 힘 ${aimVec.pct}%`, shooter.x - 36, shooter.y - 32);
    }

    // 백보드 & 골대 기둥 & 림·그물
    const boardX = hoop.x + hoop.rimR + 8;
    ctx.fillStyle = '#475569';
    ctx.fillRect(boardX + 8, hoop.y - 30, 10, FLOOR - hoop.y + 30);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(boardX, hoop.y - 72, 8, 90);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(hoop.x - hoop.rimR, hoop.y);
    ctx.lineTo(hoop.x + hoop.rimR, hoop.y);
    ctx.stroke();
    // 그물
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.5;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(hoop.x + i * 11, hoop.y + 2);
      ctx.lineTo(hoop.x + i * 7, hoop.y + 34);
      ctx.stroke();
    }

    // 농구공
    ctx.fillStyle = '#f97316';
    ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 상단 정보판
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    ctx.fillRect(16, 12, 688, 42);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 15px sans-serif';
    ctx.fillText(`점수 ${score}점  |  연속 ${streak}골  |  남은 시간 ${timeLeft}초`, 30, 38);
    ctx.fillStyle = '#fde047';
    ctx.font = '600 13px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(lastJudge, 690, 38);
    ctx.textAlign = 'left';

    currentRaf = requestAnimationFrame(loop);
  };
  let currentRaf = requestAnimationFrame(loop);
  registerCleanup(() => cancelAnimationFrame(currentRaf));
}

// ============================================================================
// 3. 양궁 바람 계산 텐링 챌린지 (6발 1엔드 · 경계선 상위 점수 규칙)
// ============================================================================
function startArcheryWind(stage, meta, { onBack, onRecordScore }) {
  const wrap = renderArcadeShell(stage, { title: meta.title, ruleTip: meta.ruleTip, onBack });
  wrap.innerHTML = `
    <div class="arcade-canvas-wrap">
      <canvas id="archeryCanvas" width="720" height="380" style="touch-action:none;cursor:crosshair;"></canvas>
    </div>
    <div class="flex-between mt-xs">
      <span class="muted-text" style="font-size:0.84rem;" id="archeryInfoText">과녁 위에서 화면을 누른 채 바람 반대쪽으로 오조준한 뒤 손을 떼어 발사하세요.</span>
      <button type="button" class="btn btn-outline btn-sm" id="archeryResetBtn">1엔드 다시 쏘기</button>
    </div>
  `;

  const canvas = wrap.querySelector('#archeryCanvas');
  const ctx = canvas.getContext('2d');
  const infoEl = wrap.querySelector('#archeryInfoText');
  const W = 720, H = 380;
  const TX = 360, TY = 202, MAX_R = 140; // 10개 링 (반지름 14px 간격)

  let shots = []; // [{x, y, pts, lineCutter, isX10}]
  let wind = { x: 0, y: 0 };
  let drawing = false;
  let drawStart = 0;
  let pointer = { x: TX, y: TY };
  let sight = { x: TX, y: TY };
  let lastResult = '1발째 준비 — 상단 풍향·풍속을 확인하세요';

  const nextWind = () => {
    wind = {
      x: +((Math.random() * 7 - 3.5)).toFixed(1),
      y: +((Math.random() * 5 - 2.5)).toFixed(1)
    };
  };
  nextWind();

  const resetEnd = () => {
    shots = [];
    drawing = false;
    nextWind();
    lastResult = '새 엔드(6발) 시작';
    infoEl.textContent = '과녁 위에서 누른 채 바람 반대쪽으로 오조준 후 놓아 발사하세요.';
  };
  wrap.querySelector('#archeryResetBtn').onclick = resetEnd;

  const getPt = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (shots.length >= 6) return;
    drawing = true;
    drawStart = performance.now();
    pointer = getPt(e);
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    pointer = getPt(e);
  });
  canvas.addEventListener('pointerup', () => {
    if (!drawing || shots.length >= 6) return;
    drawing = false;
    // 바람 편차 적용 (1 m/s 당 18px 밀림)
    const hitX = sight.x + wind.x * 18;
    const hitY = sight.y + wind.y * 18;
    const centerDist = Math.hypot(hitX - TX, hitY - TY);
    const arrowShaftRadius = 3.2; // 화살대 반지름 — 경계선에 닿으면 상위 점수 인정!
    const effectiveDist = Math.max(0, centerDist - arrowShaftRadius);
    const rawRing = Math.ceil(centerDist / 14);
    const cutterRing = Math.ceil(effectiveDist / 14);

    let pts = effectiveDist === 0 ? 10 : Math.max(0, 11 - cutterRing);
    if (effectiveDist > MAX_R) pts = 0;
    const rawPts = centerDist === 0 ? 10 : (centerDist > MAX_R ? 0 : Math.max(0, 11 - rawRing));
    const lineCutter = pts > rawPts && pts > 0;
    const isX10 = effectiveDist <= 7;

    shots.push({ x: hitX, y: hitY, pts, lineCutter, isX10 });
    playArcadeSfx(pts >= 9 ? 'score' : (pts > 0 ? 'hit' : 'miss'));

    const total = shots.reduce((s, a) => s + a.pts, 0);
    lastResult = `${shots.length}발째: ${isX10 ? 'X-10 (정중앙)' : pts + '점'}${lineCutter ? ' [경계선 접촉 상위 점수 인정]' : ''}`;

    if (shots.length >= 6) {
      onRecordScore('archerywind', total);
      infoEl.textContent = `6발 종료 — 합계 ${total} / 60점 기록됨 ([1엔드 다시 쏘기]로 재도전)`;
    } else {
      nextWind();
    }
  });

  const RING_COLORS = ['#fde047', '#fde047', '#ef4444', '#ef4444', '#38bdf8', '#38bdf8', '#1e293b', '#1e293b', '#f8fafc', '#f8fafc'];

  const renderLoop = (now) => {
    if (!canvas.isConnected) return;
    const holdSec = drawing ? (now - drawStart) / 1000 : 0;
    const swayAmp = drawing ? (4 + Math.min(18, holdSec * 4.5)) : 2;
    sight.x = pointer.x + Math.sin(now * 0.0042) * swayAmp;
    sight.y = pointer.y + Math.cos(now * 0.0055) * swayAmp;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, W, H);

    // 10링 표적지 렌더링 (바깥 1점 -> 안쪽 10점)
    for (let rIdx = 9; rIdx >= 0; rIdx--) {
      const rad = (rIdx + 1) * 14;
      ctx.fillStyle = RING_COLORS[rIdx];
      ctx.beginPath(); ctx.arc(TX, TY, rad, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = rIdx >= 6 && rIdx <= 7 ? '#64748b' : '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    // X-10 십자선
    ctx.strokeStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(TX - 5, TY); ctx.lineTo(TX + 5, TY);
    ctx.moveTo(TX, TY - 5); ctx.lineTo(TX, TY + 5);
    ctx.stroke();

    // 기발사 탄착 화살 표시
    shots.forEach((s, idx) => {
      ctx.fillStyle = '#22c55e';
      ctx.beginPath(); ctx.arc(s.x, s.y, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 10px sans-serif';
      ctx.fillText(`${idx + 1}`, s.x + 6, s.y - 4);
    });

    // 조준기(사이트 핀)
    if (shots.length < 6) {
      ctx.strokeStyle = drawing ? '#22c55e' : 'rgba(250, 204, 21, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sight.x, sight.y, 13, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(sight.x - 18, sight.y); ctx.lineTo(sight.x + 18, sight.y);
      ctx.moveTo(sight.x, sight.y - 18); ctx.lineTo(sight.x, sight.y + 18);
      ctx.stroke();
    }

    // 좌측 상단 풍향·풍속 계기판
    ctx.fillStyle = 'rgba(30, 41, 59, 0.92)';
    ctx.fillRect(16, 16, 185, 118);
    ctx.strokeStyle = '#475569';
    ctx.strokeRect(16, 16, 185, 118);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 13px sans-serif';
    ctx.fillText('현재 사로 바람 정보', 28, 38);
    const wxTxt = wind.x === 0 ? '무풍' : (wind.x > 0 ? `우풍 → ${wind.x} m/s` : `← 좌풍 ${Math.abs(wind.x)} m/s`);
    const wyTxt = wind.y === 0 ? '수직 무풍' : (wind.y > 0 ? `하풍 ↓ ${wind.y} m/s` : `↑ 상풍 ${Math.abs(wind.y)} m/s`);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(wxTxt, 28, 66);
    ctx.fillStyle = '#fde047';
    ctx.fillText(wyTxt, 28, 90);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 11px sans-serif';
    ctx.fillText('바람이 부는 반대쪽으로 조준', 28, 118);

    // 우측 점수표
    const sum = shots.reduce((a, b) => a + b.pts, 0);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.92)';
    ctx.fillRect(524, 16, 180, 140);
    ctx.strokeStyle = '#475569';
    ctx.strokeRect(524, 16, 180, 140);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 14px sans-serif';
    ctx.fillText(`합계: ${sum} / 60점`, 538, 40);
    ctx.font = '600 12px sans-serif';
    for (let i = 0; i < 6; i++) {
      const sh = shots[i];
      ctx.fillStyle = sh ? '#e2e8f0' : '#64748b';
      ctx.fillText(`${i + 1}발: ${sh ? (sh.isX10 ? 'X10' : sh.pts + '점') : '-'}`, 538 + (i % 2) * 82, 68 + Math.floor(i / 2) * 26);
    }

    // 하단 판정 배너
    ctx.fillStyle = '#fde047';
    ctx.font = '700 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(lastResult, TX, 366);
    ctx.textAlign = 'left';

    currentRaf = requestAnimationFrame(renderLoop);
  };
  let currentRaf = requestAnimationFrame(renderLoop);
  registerCleanup(() => cancelAnimationFrame(currentRaf));
}

// ============================================================================
// 4. 축구 승부차기 심리전 (1인 AI 공수교대 / 2인 청·백 교실 대전)
// ============================================================================
function startPenaltyKick(stage, meta, { onBack, onRecordScore, bestScores }) {
  let twoPlayer = false;

  const ZONES = [
    { idx: 0, label: '좌상단', x: 225, y: 118 },
    { idx: 1, label: '중상단', x: 360, y: 118 },
    { idx: 2, label: '우상단', x: 495, y: 118 },
    { idx: 3, label: '좌하단', x: 225, y: 202 },
    { idx: 4, label: '정면 하단', x: 360, y: 202 },
    { idx: 5, label: '우하단', x: 495, y: 202 }
  ];

  const mount = () => {
    stopActiveArcade();
    const modeBtns = `
      <button type="button" class="btn btn-sm ${!twoPlayer ? 'btn-primary' : 'btn-outline'}" id="pk1PBtn">1인 (공수 교대)</button>
      <button type="button" class="btn btn-sm ${twoPlayer ? 'btn-primary' : 'btn-outline'}" id="pk2PBtn">2인 교실 대전</button>
    `;
    const wrap = renderArcadeShell(stage, { title: meta.title, ruleTip: meta.ruleTip, onBack, rightControlsHtml: modeBtns });
    stage.querySelector('#pk1PBtn').onclick = () => { twoPlayer = false; mount(); };
    stage.querySelector('#pk2PBtn').onclick = () => { twoPlayer = true; mount(); };

    let round = 1;
    let turnSide = 'A'; // A: 청팀(내 팀) 킥, B: 백팀/AI 킥
    let goalsA = 0, goalsB = 0;
    let kicksA = 0, kicksB = 0;
    let secretKickZone = null; // 2인 모드에서 키커가 먼저 고른 방향
    let anim = null; // { kickZone, diveZone, t, outcomeText }
    let matchDone = false;

    wrap.innerHTML = `
      <div class="arcade-canvas-wrap">
        <canvas id="pkCanvas" width="720" height="330"></canvas>
      </div>
      <div id="pkPromptBar" class="panel-card mt-xs" style="padding:0.75rem 1rem;"></div>
    `;

    const canvas = wrap.querySelector('#pkCanvas');
    const ctx = canvas.getContext('2d');
    const promptBar = wrap.querySelector('#pkPromptBar');

    const checkWinner = () => {
      // 정규 5라운드 내 잔여 기회로 역전 불가 판정 또는 서든데스 종료 판정
      if (kicksA <= 5 && kicksB <= 5) {
        const remA = 5 - kicksA;
        const remB = 5 - kicksB;
        if (goalsA > goalsB + remB) return 'A';
        if (goalsB > goalsA + remA) return 'B';
        if (kicksA === 5 && kicksB === 5 && goalsA !== goalsB) return goalsA > goalsB ? 'A' : 'B';
      } else if (kicksA === kicksB && goalsA !== goalsB) {
        return goalsA > goalsB ? 'A' : 'B';
      }
      return null;
    };

    const resolveKick = (kickZone, diveZone) => {
      const saved = kickZone === diveZone;
      const isGoal = !saved;
      if (turnSide === 'A') { kicksA++; if (isGoal) goalsA++; }
      else { kicksB++; if (isGoal) goalsB++; }

      playArcadeSfx(isGoal ? 'score' : 'foul');
      const kickerName = turnSide === 'A' ? '청팀' : (twoPlayer ? '백팀' : '상대 AI');
      anim = {
        kickZone,
        diveZone,
        startAt: performance.now(),
        text: isGoal ? `${kickerName} 골 성공 (${ZONES[kickZone].label})` : `골키퍼 완벽 선방 (${ZONES[diveZone].label})`
      };

      setTimeout(() => {
        if (!canvas.isConnected) return;
        const win = checkWinner();
        if (win) {
          matchDone = true;
          if (win === 'A' && !twoPlayer) {
            onRecordScore('penaltykick', (bestScores.penaltykick || 0) + 1);
          }
        } else {
          if (turnSide === 'B') round++;
          turnSide = turnSide === 'A' ? 'B' : 'A';
          secretKickZone = null;
        }
        renderControls();
      }, 950);
    };

    const renderControls = () => {
      if (matchDone) {
        const winLabel = goalsA > goalsB ? '청팀 최종 승리' : (twoPlayer ? '백팀 최종 승리' : 'AI 골키퍼 승리');
        promptBar.innerHTML = `
          <div class="flex-between">
            <strong>${winLabel} (최종 스코어 ${goalsA} : ${goalsB})</strong>
            <button type="button" class="btn btn-primary btn-sm" id="pkReplayBtn">다시 대결하기</button>
          </div>
        `;
        promptBar.querySelector('#pkReplayBtn').onclick = mount;
        return;
      }

      if (!twoPlayer) {
        const isMyKick = turnSide === 'A';
        promptBar.innerHTML = `
          <div class="mb-xs">
            <strong>${round > 5 ? `서든데스 ${round}라운드` : `${round}라운드`} · ${isMyKick ? '내 킥 차례: 슛할 구역을 선택하세요' : '골키퍼 수비 차례: 다이빙할 구역을 선택하세요'}</strong>
          </div>
          <div class="card-grid cols-3">
            ${ZONES.map(z => `<button type="button" class="btn ${isMyKick ? 'btn-primary' : 'btn-secondary'} btn-sm" data-pkz="${z.idx}">${z.label}</button>`).join('')}
          </div>
        `;
        promptBar.querySelectorAll('[data-pkz]').forEach(btn => {
          btn.onclick = () => {
            const pick = Number(btn.dataset.pkz);
            const aiPick = Math.floor(Math.random() * 6);
            promptBar.innerHTML = '<span class="muted-text">슈팅 진행 중...</span>';
            if (isMyKick) resolveKick(pick, aiPick);
            else resolveKick(aiPick, pick);
          };
        });
      } else {
        const attacker = turnSide === 'A' ? '청팀' : '백팀';
        const keeper = turnSide === 'A' ? '백팀' : '청팀';
        if (secretKickZone === null) {
          promptBar.innerHTML = `
            <div class="mb-xs">
              <strong>[${attacker} 키커 차례] ${keeper} 골키퍼는 잠시 뒤를 돌아봐 주세요. 슛 방향을 선택합니다.</strong>
            </div>
            <div class="card-grid cols-3">
              ${ZONES.map(z => `<button type="button" class="btn btn-primary btn-sm" data-pksecret="${z.idx}">${z.label} 선택</button>`).join('')}
            </div>
          `;
          promptBar.querySelectorAll('[data-pksecret]').forEach(btn => {
            btn.onclick = () => {
              secretKickZone = Number(btn.dataset.pksecret);
              renderControls();
            };
          });
        } else {
          promptBar.innerHTML = `
            <div class="mb-xs">
              <strong>[${keeper} 골키퍼 차례] 키커의 슈팅 방향이 입력되었습니다. 막아낼 곳으로 다이빙하세요.</strong>
            </div>
            <div class="card-grid cols-3">
              ${ZONES.map(z => `<button type="button" class="btn btn-secondary btn-sm" data-pkdive="${z.idx}">${z.label} 다이빙</button>`).join('')}
            </div>
          `;
          promptBar.querySelectorAll('[data-pkdive]').forEach(btn => {
            btn.onclick = () => {
              const dive = Number(btn.dataset.pkdive);
              promptBar.innerHTML = '<span class="muted-text">판정 중...</span>';
              resolveKick(secretKickZone, dive);
            };
          });
        }
      }
    };
    renderControls();

    const drawPk = (now) => {
      if (!canvas.isConnected) return;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 720, 330);
      ctx.fillStyle = '#15803d';
      ctx.fillRect(0, 232, 720, 98);

      // 골문 프레임
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 7;
      ctx.strokeRect(165, 76, 390, 160);
      // 6분할 점선 가이드
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(295, 76); ctx.lineTo(295, 236);
      ctx.moveTo(425, 76); ctx.lineTo(425, 236);
      ctx.moveTo(165, 158); ctx.lineTo(555, 158);
      ctx.stroke();

      let gkX = 360, gkY = 182;
      let ballX = 360, ballY = 294, ballR = 13;

      if (anim) {
        const p = Math.min(1, (now - anim.startAt) / 420);
        const kz = ZONES[anim.kickZone];
        const dz = ZONES[anim.diveZone];
        gkX = 360 + (dz.x - 360) * p;
        gkY = 182 + (dz.y - 182) * p;
        ballX = 360 + (kz.x - 360) * p;
        ballY = 294 + (kz.y - 294) * p - Math.sin(p * Math.PI) * 28;
        ballR = 13 - p * 3.5;
      }

      // 골키퍼
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.arc(gkX, gkY - 22, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(gkX - 24, gkY - 8, 48, 28);
      // 장갑
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(gkX - 30, gkY, 8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(gkX + 30, gkY, 8, 0, Math.PI * 2); ctx.fill();

      // 축구공
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(ballX, ballY, ballR, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.stroke();

      // 상단 전광판
      ctx.fillStyle = 'rgba(15,23,42,0.88)';
      ctx.fillRect(190, 12, 340, 44);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`청팀 ${goalsA} (${kicksA})  :  (${kicksB}) ${goalsB} ${twoPlayer ? '백팀' : 'AI'}`, 360, 40);
      if (anim) {
        ctx.fillStyle = '#fde047';
        ctx.font = '700 14px sans-serif';
        ctx.fillText(anim.text, 360, 266);
      }
      ctx.textAlign = 'left';

      currentRaf = requestAnimationFrame(drawPk);
    };
    let currentRaf = requestAnimationFrame(drawPk);
    registerCleanup(() => cancelAnimationFrame(currentRaf));
  };

  mount();
}

// ============================================================================
// 5. 육상 100m 허들 & 부정출발 반응속도 레이스 (0.100초 규정 적용)
// ============================================================================
function startHurdleSprint(stage, meta, { onBack, onRecordScore, bestScores }) {
  const wrap = renderArcadeShell(stage, { title: meta.title, ruleTip: meta.ruleTip, onBack });
  wrap.innerHTML = `
    <div class="arcade-canvas-wrap">
      <canvas id="sprintCanvas" width="720" height="320"></canvas>
    </div>
    <div class="arcade-touch-row mt-xs">
      <button type="button" class="btn btn-primary btn-lg" id="spRunBtn" style="flex:1;">출발 신호 대기 / 스텝 가속 (Space)</button>
      <button type="button" class="btn btn-secondary btn-lg" id="spJumpBtn" style="flex:1;">허들 도약 점프 (↑ 키)</button>
      <button type="button" class="btn btn-outline btn-sm" id="spResetBtn">재출발</button>
    </div>
  `;

  const canvas = wrap.querySelector('#sprintCanvas');
  const ctx = canvas.getContext('2d');
  const runBtn = wrap.querySelector('#spRunBtn');
  const jumpBtn = wrap.querySelector('#spJumpBtn');

  // 상태: ready -> set -> running -> finished / falsestart
  let phase = 'ready';
  let gunAt = 0;
  let gunTimeout = null;
  let reactionMs = null;
  let raceStartAt = 0;
  let finishMs = null;

  let distM = 0; // 0 ~ 100m
  let speed = 0; // m/s
  let runnerY = 0; // 점프 높이 (px)
  let runnerVy = 0;
  const HURDLES = [18, 34, 50, 66, 82].map(m => ({ m, hit: false, cleared: false }));
  let statusMsg = '[출발 신호 대기] 버튼을 누르면 "제자리에 → 차렷 → 총성"이 시작됩니다.';

  const clearGunTimer = () => {
    if (gunTimeout) { clearTimeout(gunTimeout); gunTimeout = null; }
  };
  registerCleanup(clearGunTimer);

  const resetRace = () => {
    clearGunTimer();
    phase = 'ready';
    reactionMs = null;
    finishMs = null;
    distM = 0;
    speed = 0;
    runnerY = 0;
    runnerVy = 0;
    HURDLES.forEach(h => { h.hit = false; h.cleared = false; });
    statusMsg = '[스텝 가속 / Space]를 눌러 크라우칭 스타트를 준비하세요.';
    runBtn.textContent = '크라우칭 스타트 준비 (Space)';
  };
  wrap.querySelector('#spResetBtn').onclick = resetRace;
  resetRace();

  const triggerStepOrStart = () => {
    if (phase === 'ready') {
      phase = 'set';
      statusMsg = '제자리에... 차렷... (총성이 울리기 전에 누르면 부정출발입니다)';
      runBtn.textContent = '총성 후 즉시 터치 / 연타 (Space)';
      const delay = 1300 + Math.random() * 1400;
      gunAt = performance.now() + delay;
      gunTimeout = setTimeout(() => {
        if (phase !== 'set') return;
        phase = 'gun';
        raceStartAt = performance.now();
        playArcadeSfx('gun');
        statusMsg = '탕 — 출발 (스텝 가속을 연타하고 허들 앞에서 점프하세요)';
      }, delay);
      return;
    }

    if (phase === 'set') {
      clearGunTimer();
      phase = 'falsestart';
      playArcadeSfx('foul');
      statusMsg = '부정출발 실격 — 총성이 울리기 전에 출발했습니다. [재출발]을 누르세요.';
      return;
    }

    if (phase === 'gun') {
      const rt = Math.round(performance.now() - raceStartAt);
      if (rt < 100) {
        phase = 'falsestart';
        playArcadeSfx('foul');
        statusMsg = `부정출발 판정 (반응속도 ${(rt / 1000).toFixed(3)}초 — 세계육상연맹 기준 0.100초 미만)`;
        return;
      }
      reactionMs = rt;
      phase = 'running';
      speed = 6.2;
      statusMsg = `정상 출발 (반응속도 ${(rt / 1000).toFixed(3)}초) — 리듬감 있게 가속하세요`;
      return;
    }

    if (phase === 'running') {
      speed = Math.min(11.4, speed + 0.95);
    }
  };

  const triggerJump = () => {
    if (phase === 'running' && runnerY <= 1) {
      runnerVy = 410;
      playArcadeSfx('hit');
    }
  };

  runBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); triggerStepOrStart(); });
  jumpBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); triggerJump(); });

  const onKeyDown = (e) => {
    if (e.repeat) return;
    if (e.code === 'Space') { e.preventDefault(); triggerStepOrStart(); }
    else if (e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); triggerJump(); }
  };
  window.addEventListener('keydown', onKeyDown);
  registerCleanup(() => window.removeEventListener('keydown', onKeyDown));

  let lastTs = performance.now();
  const loop = (now) => {
    if (!canvas.isConnected) return;
    const dt = Math.min(0.033, (now - lastTs) / 1000);
    lastTs = now;

    if (phase === 'running') {
      speed = Math.max(3.0, speed - 2.35 * dt);
      distM += speed * dt;

      if (runnerY > 0 || runnerVy > 0) {
        runnerY += runnerVy * dt;
        runnerVy -= 1150 * dt;
        if (runnerY < 0) { runnerY = 0; runnerVy = 0; }
      }

      for (const h of HURDLES) {
        if (!h.hit && !h.cleared && Math.abs(distM - h.m) < 0.75) {
          if (runnerY >= 28) {
            h.cleared = true;
          } else {
            h.hit = true;
            speed = Math.max(2.6, speed * 0.52);
            playArcadeSfx('foul');
            statusMsg = `${h.m}m 허들 걸림 감속 — 초록색 도약 구역에서 미리 점프하세요`;
          }
        }
      }

      if (distM >= 100) {
        distM = 100;
        phase = 'finished';
        finishMs = Math.round(now - raceStartAt);
        playArcadeSfx('score');
        const prevBest = bestScores.hurdlesprint;
        if (!prevBest || finishMs < prevBest) {
          onRecordScore('hurdlesprint', finishMs);
        }
        statusMsg = `결승선 통과 ${(finishMs / 1000).toFixed(2)}초 (스타트 반응 ${(reactionMs / 1000).toFixed(3)}초)`;
      }
    }

    // 렌더링 (카메라가 주자 distM을 따라 이동: 1m = 36px)
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 720, 320);
    ctx.fillStyle = '#9a3412';
    ctx.fillRect(0, 212, 720, 108);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 212); ctx.lineTo(720, 212); ctx.stroke();

    const runnerScreenX = 150;
    const pxPerM = 36;

    // 트랙 거리 표지 & 결승선
    for (let m = 0; m <= 100; m += 10) {
      const sx = runnerScreenX + (m - distM) * pxPerM;
      if (sx < -40 || sx > 760) continue;
      ctx.strokeStyle = m === 100 ? '#fde047' : 'rgba(255,255,255,0.35)';
      ctx.lineWidth = m === 100 ? 5 : 1.5;
      ctx.beginPath(); ctx.moveTo(sx, 212); ctx.lineTo(sx, 320); ctx.stroke();
      ctx.fillStyle = '#fed7aa';
      ctx.font = '700 11px sans-serif';
      ctx.fillText(m === 100 ? 'FINISH 100m' : `${m}m`, sx - 14, 304);
    }

    // 허들 및 권장 도약 구역 렌더링
    for (const h of HURDLES) {
      const hx = runnerScreenX + (h.m - distM) * pxPerM;
      if (hx < -60 || hx > 760) continue;
      // 권장 점프 발구름 구역 (허들 앞 2.5m ~ 0.8m)
      ctx.fillStyle = 'rgba(34, 197, 94, 0.35)';
      ctx.fillRect(hx - 90, 214, 62, 12);
      // 허들 본체
      ctx.strokeStyle = h.hit ? '#ef4444' : '#f8fafc';
      ctx.lineWidth = 5;
      ctx.beginPath();
      if (h.hit) {
        ctx.moveTo(hx, 232); ctx.lineTo(hx + 28, 226);
      } else {
        ctx.moveTo(hx, 232); ctx.lineTo(hx, 188);
        ctx.strokeStyle = '#ef4444';
        ctx.moveTo(hx - 6, 188); ctx.lineTo(hx + 6, 188);
      }
      ctx.stroke();
    }

    // 주자 렌더링
    const baseY = 228 - runnerY;
    const legSwing = phase === 'running' ? Math.sin(distM * 3.6) * 14 : 0;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(runnerScreenX, baseY - 26); ctx.lineTo(runnerScreenX, baseY - 54);
    ctx.moveTo(runnerScreenX, baseY - 26); ctx.lineTo(runnerScreenX - legSwing, baseY);
    ctx.moveTo(runnerScreenX, baseY - 26); ctx.lineTo(runnerScreenX + legSwing, baseY);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(runnerScreenX + 2, baseY - 64, 11, 0, Math.PI * 2); ctx.fill();

    // 상단 계기판
    const liveSec = phase === 'running' ? ((now - raceStartAt) / 1000).toFixed(2) : (finishMs ? (finishMs / 1000).toFixed(2) : '0.00');
    ctx.fillStyle = 'rgba(15,23,42,0.88)';
    ctx.fillRect(16, 12, 688, 52);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 16px sans-serif';
    ctx.fillText(`거리 ${distM.toFixed(1)}m / 100m   |   시간 ${liveSec}초   |   반응속도 ${reactionMs ? (reactionMs / 1000).toFixed(3) + '초' : '-'}`, 28, 36);
    ctx.fillStyle = phase === 'falsestart' ? '#fca5a5' : '#fde047';
    ctx.font = '600 12.5px sans-serif';
    ctx.fillText(statusMsg, 28, 56);

    currentRaf = requestAnimationFrame(loop);
  };
  let currentRaf = requestAnimationFrame(loop);
  registerCleanup(() => cancelAnimationFrame(currentRaf));
}
