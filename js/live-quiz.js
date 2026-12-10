/**
 * PE AI — SPORTS TALK 실시간 스피드 퀴즈 아레나 (카훗형 QR 레이스 + 오프라인 전자칠판 터치 버저 대결)
 * - 유료 API·백엔드 서버 비용 0원 (순수 브라우저 WebSocket MQTT 3.1.1 릴레이 + BroadcastChannel 이중화)
 * - 학생 실명·학번·연락처 수집 0건 (자동 생성 스포츠 별명 + 등번호 방식)
 * - 시작 신호 후 각자 빠르게 완주하며 전자칠판에 실시간 점수·진행률·순위가 갱신되는 레이스 모드
 * - 인터넷·학생 기기가 전혀 없을 때도 전자칠판 한 화면에서 2~4모둠이 0.01초 반응속도로 겨루는 터치 버저 대결 탑재
 */

import { TEACHER_CONFIG } from './config.js';
import { ICONS } from './icons.js';
import { generateQRCodeSVG } from './qr-svg.js';

const lqEsc = (v) => String(v ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

// 학교 네트워크 TLS 실측 통과 공개 WSS 브로커
const LQ_BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt'
];

// 사전 개통 완료된 영구 초간단 단축 주소 (301 즉시 리다이렉트, 학교 방화벽 통과 검증 완료)
const LQ_PRESET_SHORT_URLS = {
  '1001': 'https://v.gd/pe1001',
  '1002': 'https://v.gd/pe1002',
  '1003': 'https://v.gd/pe1003',
  '1004': 'https://v.gd/pe1004',
  '1005': 'https://v.gd/pe1005',
  '1006': 'https://v.gd/pe1006',
  '1007': 'https://v.gd/pe1007',
  '1008': 'https://v.gd/pe1008',
  '1009': 'https://v.gd/pe1009',
  '1010': 'https://v.gd/pe1010'
};

async function resolveShortRoomUrl(pin, fullJoinUrl) {
  if (LQ_PRESET_SHORT_URLS[pin]) return LQ_PRESET_SHORT_URLS[pin];
  try {
    const res1 = await fetch(`https://v.gd/create.php?format=json&shorturl=pe${encodeURIComponent(pin)}&url=${encodeURIComponent(fullJoinUrl)}`);
    const data1 = await res1.json();
    if (data1?.shorturl) {
      LQ_PRESET_SHORT_URLS[pin] = data1.shorturl;
      return data1.shorturl;
    }
    const res2 = await fetch(`https://v.gd/create.php?format=json&url=${encodeURIComponent(fullJoinUrl)}`);
    const data2 = await res2.json();
    if (data2?.shorturl) {
      LQ_PRESET_SHORT_URLS[pin] = data2.shorturl;
      return data2.shorturl;
    }
  } catch (_) { /* 오프라인 등 무시 */ }
  return '';
}

const LQ_ADJECTIVES = [
  '번개', '강철', '질풍', '불꽃', '독수리', '호랑이', '치타', '태풍',
  '민첩한', '정확한', '침착한', '무적의', '날쌘', '슬기로운', '끈기있는', '황금발'
];

const LQ_ROLES = [
  '스트라이커', '리베로', '세터', '슈터', '플레이메이커', '에이스',
  '올라운더', '스프린터', '슬러거', '포인트가드', '스위퍼', '캡틴'
];

export function generateRandomSportsNickname() {
  const adj = LQ_ADJECTIVES[Math.floor(Math.random() * LQ_ADJECTIVES.length)];
  const role = LQ_ROLES[Math.floor(Math.random() * LQ_ROLES.length)];
  const backNum = String(Math.floor(Math.random() * 99) + 1).padStart(2, '0');
  return `${adj} ${role} #${backNum}`;
}

export function sanitizeSportsNickname(raw) {
  const clean = String(raw || '').replace(/[<>"'&]/g, '').trim().slice(0, 26);
  // 전화번호나 긴 숫자열(학번 오입력 등) 방지
  if (!clean || /\d{4,}/.test(clean)) return generateRandomSportsNickname();
  return clean;
}

// 카훗형 속도 + 정확도 + 연속콤보 점수 공식
// - 정답 기본 1,000점 + 속도 보너스 최대 500점(1초 이내 만점, maxWindowMs 동안 선형 감소) + 콤보 보너스(최대 300점)
export function calculateSpeedScore(elapsedMs, streak = 1, maxWindowMs = 15000) {
  const base = 1000;
  const clampedElapsed = Math.max(0, Number(elapsedMs) || 0);
  const graceMs = 1000;
  const ratio = clampedElapsed <= graceMs
    ? 1
    : Math.max(0, 1 - (clampedElapsed - graceMs) / Math.max(1000, maxWindowMs - graceMs));
  const speedBonus = Math.round(500 * ratio);
  const comboBonus = streak >= 4 ? 300 : streak === 3 ? 200 : streak === 2 ? 100 : 0;
  return {
    totalGain: base + speedBonus + comboBonus,
    base,
    speedBonus,
    comboBonus
  };
}

function lqShuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function lqPrepareQuestion(q) {
  if (!q) return null;
  if (q.type === 'ox' || !Array.isArray(q.options)) {
    return {
      id: q.id,
      type: 'ox',
      sport: q.sport || '공통',
      q: q.question,
      opts: ['O (맞다)', 'X (틀리다)'],
      ans: Number(q.answerIndex) || 0,
      exp: q.explanation || ''
    };
  }
  const order = lqShuffle(q.options.map((_, i) => i));
  return {
    id: q.id,
    type: 'mcq',
    sport: q.sport || '공통',
    q: q.question,
    opts: order.map(i => q.options[i]),
    ans: order.indexOf(q.answerIndex),
    exp: q.explanation || ''
  };
}

// 효과음 합성기 (외부 오디오 파일 불필요)
let lqAudioCtx = null;
let lqSoundMuted = false;

function lqPlaySound(kind) {
  if (lqSoundMuted || typeof window === 'undefined') return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!lqAudioCtx || lqAudioCtx.state === 'closed') lqAudioCtx = new Ctx();
    if (lqAudioCtx.state === 'suspended') lqAudioCtx.resume().catch(() => {});
    const now = lqAudioCtx.currentTime;

    const notes = kind === 'join'
      ? [[660, 0, 0.08], [880, 0.08, 0.1]]
      : kind === 'tick'
      ? [[520, 0, 0.09]]
      : kind === 'go'
      ? [[523, 0, 0.08], [659, 0.08, 0.08], [784, 0.16, 0.08], [1046, 0.24, 0.22]]
      : kind === 'correct'
      ? [[659, 0, 0.07], [880, 0.07, 0.14]]
      : kind === 'wrong'
      ? [[240, 0, 0.16]]
      : kind === 'finish'
      ? [[523, 0, 0.1], [659, 0.1, 0.1], [784, 0.2, 0.1], [1046, 0.3, 0.3]]
      : [];

    for (const [freq, delay, dur] of notes) {
      const osc = lqAudioCtx.createOscillator();
      const gain = lqAudioCtx.createGain();
      osc.type = kind === 'wrong' ? 'sawtooth' : 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.18, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(gain).connect(lqAudioCtx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    }
  } catch (_) { /* 오디오 미지원 무시 */ }
}

// ============================================================================
// 순수 JS 경량 MQTT 3.1.1 over WebSocket + BroadcastChannel 하이브리드 릴레이
// ============================================================================
const lqEnc = new TextEncoder();
const lqDec = new TextDecoder();

function lqEncodeVarLen(len) {
  const bytes = [];
  do {
    let d = len % 128;
    len = Math.floor(len / 128);
    if (len > 0) d |= 0x80;
    bytes.push(d);
  } while (len > 0);
  return bytes;
}

function lqDecodeVarLen(buf, offset) {
  let mult = 1;
  let val = 0;
  let idx = offset;
  let d = 0;
  do {
    if (idx >= buf.length) return null;
    d = buf[idx++];
    val += (d & 127) * mult;
    mult *= 128;
    if (mult > 128 * 128 * 128) return null;
  } while ((d & 128) !== 0);
  return { value: val, nextOffset: idx };
}

function lqEncodeStr(s) {
  const b = lqEnc.encode(s);
  const out = new Uint8Array(2 + b.length);
  out[0] = (b.length >> 8) & 0xff;
  out[1] = b.length & 0xff;
  out.set(b, 2);
  return out;
}

function lqConcatBytes(...arrays) {
  const total = arrays.reduce((acc, a) => acc + a.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const a of arrays) {
    out.set(a, off);
    off += a.length;
  }
  return out;
}

class LiveRoomTransport {
  constructor({ pin, subTopic, onMessage, onStatus }) {
    this.pin = pin;
    this.subTopic = subTopic;
    this.onMessage = onMessage;
    this.onStatus = onStatus;
    this.sockets = [];
    this.bc = null;
    this.pingTimer = null;
    this.reconnectTimers = [];
    this.closed = false;
    this.readyBrokers = new Set();
    this.outbox = [];
    this.seenIds = new Set();
    this.baseClientId = `peai-${pin}-${Math.random().toString(36).slice(2, 8)}`;
  }

  get ready() {
    return this.readyBrokers.size > 0;
  }

  connect() {
    // 1) 동일 기기 다중 탭/오프라인 즉시 동기화용 BroadcastChannel
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.bc = new BroadcastChannel(`pe_ai_live_${this.pin}`);
        this.bc.onmessage = (ev) => {
          const pkt = ev.data;
          if (pkt && pkt.topic === this.subTopic && pkt.payload) {
            this._deliver(pkt.payload);
          }
        };
      } catch (_) { /* 무시 */ }
    }

    // 2) 기본·예비 WSS 브로커 동시 미러링 연결 (어떤 4자리 방 번호든 무손실 도달 + _mid 중복 자동 제거)
    if (typeof WebSocket === 'undefined') return;
    if (navigator.onLine === false) {
      this.onStatus?.('offline');
      return;
    }
    this.onStatus?.('connecting');
    LQ_BROKERS.forEach((url, idx) => this._openBrokerSocket(url, idx));
    this._startPing();
  }

  _openBrokerSocket(brokerUrl, idx) {
    if (this.closed || typeof WebSocket === 'undefined' || navigator.onLine === false) return;

    let ws;
    try {
      ws = new WebSocket(brokerUrl, 'mqtt');
    } catch (_) {
      return;
    }
    this.sockets[idx] = ws;
    ws.binaryType = 'arraybuffer';
    let rxCarry = new Uint8Array(0);

    ws.onopen = () => {
      if (this.closed) { ws.close(); return; }
      const proto = lqEncodeStr('MQTT');
      const header = new Uint8Array([4, 0x02, 0, 45]);
      const cid = lqEncodeStr(`${this.baseClientId}-${idx}`);
      const body = lqConcatBytes(proto, header, cid);
      ws.send(lqConcatBytes(new Uint8Array([0x10, ...lqEncodeVarLen(body.length)]), body));
    };

    ws.onmessage = (ev) => {
      if (this.closed) return;
      const chunk = new Uint8Array(ev.data);
      const buf = rxCarry.length ? lqConcatBytes(rxCarry, chunk) : chunk;
      let pos = 0;

      while (pos < buf.length) {
        const type = buf[pos] >> 4;
        const rem = lqDecodeVarLen(buf, pos + 1);
        if (!rem) break;
        const pktEnd = rem.nextOffset + rem.value;
        if (pktEnd > buf.length) break;

        if (type === 2) {
          const subBody = lqConcatBytes(new Uint8Array([0, 1]), lqEncodeStr(this.subTopic), new Uint8Array([0]));
          ws.send(lqConcatBytes(new Uint8Array([0x82, ...lqEncodeVarLen(subBody.length)]), subBody));
        } else if (type === 9) {
          const wasReady = this.ready;
          this.readyBrokers.add(idx);
          if (!wasReady) this.onStatus?.('connected');
          while (this.outbox.length > 0) {
            const next = this.outbox.shift();
            this._broadcastWsPublish(next.topic, next.obj);
          }
        } else if (type === 3) {
          const flags = buf[pos] & 0x0f;
          const qos = (flags >> 1) & 0x03;
          let cursor = rem.nextOffset;
          const tLen = (buf[cursor] << 8) | buf[cursor + 1];
          cursor += 2 + tLen;
          if (qos > 0) cursor += 2;
          try {
            const jsonStr = lqDec.decode(buf.subarray(cursor, pktEnd));
            this._deliver(JSON.parse(jsonStr));
          } catch (_) { /* 손상 패킷 무시 */ }
        }
        pos = pktEnd;
      }
      rxCarry = pos < buf.length ? buf.slice(pos) : new Uint8Array(0);
    };

    ws.onerror = () => {
      if (!this.closed && !this.ready) this.onStatus?.('connecting');
    };

    ws.onclose = () => {
      this.readyBrokers.delete(idx);
      if (!this.closed) {
        if (!this.ready) this.onStatus?.('reconnecting');
        clearTimeout(this.reconnectTimers[idx]);
        this.reconnectTimers[idx] = setTimeout(() => this._openBrokerSocket(brokerUrl, idx), 2000);
      }
    };
  }

  _deliver(obj) {
    if (!obj || typeof obj !== 'object') return;
    if (obj._mid) {
      if (this.seenIds.has(obj._mid)) return;
      this.seenIds.add(obj._mid);
      if (this.seenIds.size > 600) {
        const first = this.seenIds.values().next().value;
        this.seenIds.delete(first);
      }
    }
    this.onMessage?.(obj);
  }

  _broadcastWsPublish(topic, obj) {
    const packet = lqConcatBytes(
      new Uint8Array([0x30]),
      (() => {
        const body = lqConcatBytes(lqEncodeStr(topic), lqEnc.encode(JSON.stringify(obj)));
        return lqConcatBytes(new Uint8Array(lqEncodeVarLen(body.length)), body);
      })()
    );
    this.sockets.forEach((ws, idx) => {
      if (ws && ws.readyState === WebSocket.OPEN && this.readyBrokers.has(idx)) {
        try { ws.send(packet); } catch (_) { /* 무시 */ }
      }
    });
  }

  publish(topic, payloadObj) {
    const wrapped = {
      ...payloadObj,
      _mid: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
    };
    if (this.bc) {
      try { this.bc.postMessage({ topic, payload: wrapped }); } catch (_) { /* 무시 */ }
    }
    if (this.ready) {
      this._broadcastWsPublish(topic, wrapped);
    } else {
      this.outbox.push({ topic, obj: wrapped });
      if (this.outbox.length > 30) this.outbox.shift();
    }
  }

  _startPing() {
    this._stopPing();
    this.pingTimer = setInterval(() => {
      this.sockets.forEach((ws) => {
        if (ws?.readyState === WebSocket.OPEN) {
          try { ws.send(new Uint8Array([0xc0, 0x00])); } catch (_) { /* 무시 */ }
        }
      });
    }, 20000);
  }

  _stopPing() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  close() {
    this.closed = true;
    this.readyBrokers.clear();
    this._stopPing();
    this.reconnectTimers.forEach(t => clearTimeout(t));
    this.reconnectTimers = [];
    if (this.bc) {
      try { this.bc.close(); } catch (_) { /* 무시 */ }
      this.bc = null;
    }
    this.sockets.forEach((ws) => {
      try { ws?.close(); } catch (_) { /* 무시 */ }
    });
    this.sockets = [];
  }
}

// ============================================================================
// 전역 클린업 핸들러 (탭 이동 시 소켓·타이머 즉시 정리)
// ============================================================================
let activeCleanupFn = null;

export function stopActiveLiveQuiz() {
  if (typeof activeCleanupFn === 'function') {
    activeCleanupFn();
    activeCleanupFn = null;
  }
}

const fmtSec = (ms) => `${(Math.max(0, ms) / 1000).toFixed(1)}초`;
const fmtClockMmSs = (sec) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

// ============================================================================
// 메인 진입점: 실시간 스피드 레이스 & 오프라인 전자칠판 버저 대결
// ============================================================================
export function renderLiveQuizArena(container, {
  quizList,
  wikiList,
  featuredSportIds = [],
  initialTab = 'race',
  initialPin = '',
  autoJoin = false,
  onClearPin,
  onSwitchToSolo
}) {
  stopActiveLiveQuiz();

  let subTab = initialTab === 'buzzer' ? 'buzzer' : 'race';
  let activePin = String(initialPin || '').replace(/\D/g, '').slice(0, 6);
  let shouldAutoJoin = Boolean(autoJoin && activePin.length >= 4);

  const renderArenaShell = () => {
    stopActiveLiveQuiz();

    // 학생이 선생님이 보낸 직접 링크(#1234)나 홈 빠른 입장으로 들어온 경우 상단 복잡한 탭 없이 즉시 대기실로 직행!
    if (subTab === 'race' && shouldAutoJoin && activePin.length >= 4) {
      container.innerHTML = `
        <div class="section-header">
          <h2>실시간 스피드 퀴즈</h2>
          <button type="button" class="btn btn-outline btn-sm" id="lqMuteBtn">${lqSoundMuted ? '효과음 꺼짐' : '효과음 켜짐'}</button>
        </div>
        <div id="lqArenaBody"></div>
      `;
      container.querySelector('#lqMuteBtn').onclick = () => {
        lqSoundMuted = !lqSoundMuted;
        container.querySelector('#lqMuteBtn').textContent = lqSoundMuted ? '효과음 꺼짐' : '효과음 켜짐';
      };
      const body = container.querySelector('#lqArenaBody');
      mountStudentLiveRace(body, {
        pin: activePin,
        nickname: generateRandomSportsNickname(),
        onLeave: () => {
          shouldAutoJoin = false;
          activePin = '';
          onClearPin?.();
          renderArenaShell();
        }
      });
      return;
    }

    container.innerHTML = `
      <div class="section-header">
        <h2>체육 퀴즈</h2>
        <div class="btn-row">
          <button type="button" class="btn btn-outline btn-sm" id="lqMuteBtn">${lqSoundMuted ? '효과음 꺼짐' : '효과음 켜짐'}</button>
          <span class="pill-badge">수록 ${quizList.length}문항</span>
        </div>
      </div>

      <div class="toolbar-bar">
        <div class="chip-row" style="margin-top:0;">
          <button type="button" class="prompt-chip" id="lqGoSoloTabBtn">개인 퀴즈 학습</button>
          <button type="button" class="prompt-chip ${subTab === 'race' ? 'active' : ''}" id="lqGoRaceTabBtn">실시간 스피드 레이스 (노트북 · 링크)</button>
          <button type="button" class="prompt-chip ${subTab === 'buzzer' ? 'active' : ''}" id="lqGoBuzzerTabBtn">전자칠판 터치 버저 대결 (오프라인)</button>
        </div>
        <span class="muted-text" style="font-size:0.78rem;">실명 입력 없이 속도와 정확도로 순위를 겨룹니다</span>
      </div>

      <div id="lqArenaBody"></div>
    `;

    container.querySelector('#lqMuteBtn').onclick = () => {
      lqSoundMuted = !lqSoundMuted;
      container.querySelector('#lqMuteBtn').textContent = lqSoundMuted ? '효과음 꺼짐' : '효과음 켜짐';
    };
    container.querySelector('#lqGoSoloTabBtn').onclick = () => {
      stopActiveLiveQuiz();
      onClearPin?.();
      onSwitchToSolo?.();
    };
    container.querySelector('#lqGoRaceTabBtn').onclick = () => {
      subTab = 'race';
      renderArenaShell();
    };
    container.querySelector('#lqGoBuzzerTabBtn').onclick = () => {
      subTab = 'buzzer';
      activePin = '';
      shouldAutoJoin = false;
      onClearPin?.();
      renderArenaShell();
    };

    const body = container.querySelector('#lqArenaBody');
    if (subTab === 'race') {
      mountQrSpeedRaceSetup(body, { quizList, wikiList, featuredSportIds, prefilledPin: activePin, onClearPin });
    } else {
      mountOfflineBuzzerBattle(body, { quizList, wikiList, featuredSportIds });
    }
  };

  renderArenaShell();
}

// ============================================================================
// [모드 1] 카훗형 실시간 스피드 레이스 (노트북 초간단 링크 #1234 & 4자리 방 번호 지원)
// ============================================================================
function mountQrSpeedRaceSetup(body, { quizList, wikiList, featuredSportIds, prefilledPin, onClearPin }) {
  let myNickname = generateRandomSportsNickname();
  let savedFixedPin = '1001';
  try {
    const stored = localStorage.getItem('pe_ai_sportstalk_v1_fixed_pin');
    if (stored !== null) savedFixedPin = stored;
  } catch (_) {}

  const renderSetup = () => {
    body.innerHTML = `
      <div class="split-workspace equal-2">
        <!-- 학생 참가 카드 (학교 노트북·태블릿 4자리 숫자 입력) -->
        <section class="panel-card">
          <div class="panel-head">
            <h3>학생 참여하기 (학교 노트북 · 태블릿)</h3>
            <span class="pill-badge accent">개인정보 미수집</span>
          </div>
          <div class="form-grid">
            <div class="form-field">
              <label for="lqJoinPinInput">칠판 4자리 방 번호 입력 (또는 선생님이 보낸 링크 클릭)</label>
              <input
                type="text"
                id="lqJoinPinInput"
                inputmode="numeric"
                maxlength="6"
                placeholder="예: 1001"
                value="${lqEsc(prefilledPin)}"
                style="font-size:1.35rem;font-weight:800;letter-spacing:0.16em;text-align:center;"
              />
            </div>

            <div class="form-field">
              <label>내 익명 스포츠 별명 (대기실에서도 변경 가능)</label>
              <div class="rule-box flex-between" style="background:var(--bg-accent-soft);border-color:var(--accent-border);">
                <strong id="lqNickPreview" style="font-size:1.02rem;color:var(--brand-primary);">${lqEsc(myNickname)}</strong>
                <button type="button" class="btn btn-outline btn-sm" id="lqRerollNickBtn">별명 다시 뽑기</button>
              </div>
            </div>

            <button type="button" class="btn btn-primary btn-lg full-width" id="lqStudentJoinBtn">바로 방 입장하기 (Enter)</button>
            <span id="lqJoinError" class="muted-text" style="color:var(--danger);"></span>
          </div>
        </section>

        <!-- 선생님 방 만들기 카드 (전자칠판 · 교사 노트북 호스트) -->
        <section class="panel-card">
          <div class="panel-head">
            <h3>선생님 실시간 레이스 방 열기</h3>
            <span class="pill-badge">클릭 한 번 입장 링크</span>
          </div>
          <div class="form-grid">
            <div class="form-field">
              <label for="lqHostScopeSelect">출제 범위</label>
              <select id="lqHostScopeSelect">
                <option value="all">전 종목 통합 랜덤 (${quizList.length}문항)</option>
                <option value="featured">이번 학기 수업 종목 집중 출제</option>
                <option value="ox">스피드 OX 퀴즈 전용</option>
                <option value="lab">체육교과 · PAPS · 안전</option>
                ${wikiList.map(w => `<option value="sport:${w.id}">${lqEsc(w.name)}</option>`).join('')}
              </select>
            </div>

            <div class="card-grid cols-2">
              <div class="form-field">
                <label for="lqHostCountSelect">레이스 문항 수</label>
                <select id="lqHostCountSelect">
                  <option value="5">5문항 (단기전)</option>
                  <option value="10" selected>10문항 (표준 수업용)</option>
                  <option value="15">15문항 (종합 복습)</option>
                </select>
              </div>
              <div class="form-field">
                <label for="lqHostLimitSelect">전체 제한 시간</label>
                <select id="lqHostLimitSelect">
                  <option value="60">60초 (1분)</option>
                  <option value="90" selected>90초 (1분 30초)</option>
                  <option value="120">120초 (2분)</option>
                  <option value="180">180초 (3분)</option>
                </select>
              </div>
            </div>

            <div class="form-field">
              <label for="lqCustomPinInput">학급 방 번호 (1001~1010번은 초간단 주소 <strong>v.gd/pe번호</strong> 즉시 사용!)</label>
              <div class="btn-row">
                <input
                  type="text"
                  id="lqCustomPinInput"
                  inputmode="numeric"
                  maxlength="4"
                  placeholder="비워두면 4자리 랜덤"
                  value="${lqEsc(savedFixedPin)}"
                  style="max-width:140px;font-weight:800;text-align:center;"
                />
                <button type="button" class="prompt-chip" data-pin-preset="1001">1반(1001)</button>
                <button type="button" class="prompt-chip" data-pin-preset="1002">2반(1002)</button>
                <button type="button" class="prompt-chip" data-pin-preset="1003">3반(1003)</button>
                <button type="button" class="prompt-chip" data-pin-preset="1004">4반(1004)</button>
                <button type="button" class="prompt-chip" data-pin-preset="1005">5반(1005)</button>
                <button type="button" class="prompt-chip" data-pin-preset="1006">6반(1006)</button>
                <button type="button" class="prompt-chip" data-pin-preset="">랜덤</button>
              </div>
            </div>

            <button type="button" class="btn btn-primary btn-lg full-width" id="lqCreateHostRoomBtn">실시간 레이스 방 만들기</button>
          </div>
        </section>
      </div>
    `;

    body.querySelector('#lqRerollNickBtn').onclick = () => {
      myNickname = generateRandomSportsNickname();
      body.querySelector('#lqNickPreview').textContent = myNickname;
    };

    const customPinEl = body.querySelector('#lqCustomPinInput');
    body.querySelectorAll('[data-pin-preset]').forEach(btn => {
      btn.onclick = () => {
        customPinEl.value = btn.dataset.pinPreset;
      };
    });

    const joinPinEl = body.querySelector('#lqJoinPinInput');
    const triggerJoin = () => {
      const pin = joinPinEl.value.replace(/\D/g, '');
      if (pin.length < 4 || pin.length > 6) {
        body.querySelector('#lqJoinError').textContent = '선생님이 안내한 4자리 방 번호(예: 1001)를 입력해 주세요.';
        joinPinEl.focus();
        return;
      }
      mountStudentLiveRace(body, {
        pin,
        nickname: myNickname,
        onLeave: () => {
          prefilledPin = '';
          onClearPin?.();
          renderSetup();
        }
      });
    };

    body.querySelector('#lqStudentJoinBtn').onclick = triggerJoin;
    joinPinEl.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); triggerJoin(); } };

    body.querySelector('#lqCreateHostRoomBtn').onclick = () => {
      const scope = body.querySelector('#lqHostScopeSelect').value;
      const qCount = Number(body.querySelector('#lqHostCountSelect').value) || 10;
      const limitSec = Number(body.querySelector('#lqHostLimitSelect').value) || 90;
      const customPin = customPinEl.value.replace(/\D/g, '');
      const chosenPin = customPin.length === 4 ? customPin : '';
      try {
        localStorage.setItem('pe_ai_sportstalk_v1_fixed_pin', chosenPin);
      } catch (_) {}

      mountHostLiveRace(body, {
        quizList,
        wikiList,
        featuredSportIds,
        scope,
        qCount,
        limitSec,
        fixedPin: chosenPin,
        onCloseRoom: () => renderSetup()
      });
    };
  };

  renderSetup();
}

function buildQuestionPool(quizList, scope, featuredSportIds, count) {
  let pool = [...quizList];
  if (scope === 'featured' && featuredSportIds.length) {
    const fSet = new Set(featuredSportIds);
    const filtered = pool.filter(q => fSet.has(q.sportId));
    if (filtered.length >= 4) pool = filtered;
  } else if (scope === 'ox') {
    pool = pool.filter(q => q.type === 'ox');
  } else if (scope === 'lab') {
    pool = pool.filter(q => q.sportId === 'lab');
  } else if (scope.startsWith('sport:')) {
    const sid = scope.slice(6);
    const filtered = pool.filter(q => q.sportId === sid);
    if (filtered.length >= 3) pool = filtered;
  }
  return lqShuffle(pool).slice(0, Math.min(count, pool.length)).map(lqPrepareQuestion).filter(Boolean);
}

// ----------------------------------------------------------------------------
// 교사 전자칠판 호스트 컨트롤러 (대기실 -> 3초 카운트다운 -> 실시간 레이스 중계판 -> 시상대 & 오답 TOP 3)
// ----------------------------------------------------------------------------
function mountHostLiveRace(body, { quizList, wikiList, featuredSportIds, scope, qCount, limitSec, fixedPin = '', onCloseRoom }) {
  stopActiveLiveQuiz();

  const pin = /^\d{4,6}$/.test(fixedPin) ? fixedPin : String(Math.floor(1000 + Math.random() * 9000));
  let showQr = false;
  let phase = 'lobby'; // 'lobby' | 'countdown' | 'racing' | 'finished'
  let connState = 'connecting';
  let countdownNum = 3;
  let raceLeftSec = limitSec;
  let raceEndAt = 0;
  let raceId = `R-${Date.now().toString(36)}`;
  let questions = buildQuestionPool(quizList, scope, featuredSportIds, qCount);
  const players = new Map(); // pid -> { pid, nick, score, solved, correct, streak, done, timeMs, wrongIds, joinedAt }

  let mainTimer = null;
  let rankBroadcastTimer = null;
  let transport = null;

  const h2cTopic = () => `pe-ai-st-v1/${pin}/h2c`;
  const c2hTopic = () => `pe-ai-st-v1/${pin}/c2h`;

  const getSortedPlayers = () => {
    return [...players.values()].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.correct !== a.correct) return b.correct - a.correct;
      if (a.done && b.done) return a.timeMs - b.timeMs;
      if (a.done !== b.done) return a.done ? -1 : 1;
      return b.solved - a.solved;
    });
  };

  const broadcastRanks = () => {
    if (!transport) return;
    const sorted = getSortedPlayers();
    const ranks = {};
    sorted.forEach((p, idx) => { ranks[p.pid] = idx + 1; });
    transport.publish(h2cTopic(), {
      t: 'ranks',
      raceId,
      phase,
      leftSec: raceLeftSec,
      totalPlayers: sorted.length,
      ranks
    });
  };

  const handleStudentMsg = (msg) => {
    if (!msg || !msg.pid) return;
    const safeNick = sanitizeSportsNickname(msg.nick);

    if (msg.t === 'join') {
      const isNew = !players.has(msg.pid);
      const existing = players.get(msg.pid);
      players.set(msg.pid, existing || {
        pid: msg.pid,
        nick: safeNick,
        score: 0,
        solved: 0,
        correct: 0,
        streak: 0,
        done: false,
        timeMs: 0,
        wrongIds: [],
        joinedAt: Date.now()
      });
      if (existing) existing.nick = safeNick;
      if (isNew) lqPlaySound('join');

      transport.publish(h2cTopic(), {
        t: 'welcome',
        targetPid: msg.pid,
        phase,
        raceId,
        rosterCount: players.size,
        limitSec: phase === 'racing' ? Math.max(5, Math.ceil((raceEndAt - Date.now()) / 1000)) : limitSec,
        questions: phase === 'racing' ? questions : undefined
      });
      if (phase === 'lobby') renderHostView();
      else updateLiveLeaderboardDOM();
    } else if (msg.t === 'prog' && msg.raceId === raceId) {
      const p = players.get(msg.pid) || {
        pid: msg.pid,
        nick: safeNick,
        joinedAt: Date.now()
      };
      p.nick = safeNick;
      p.score = Math.max(0, Math.min(50000, Number(msg.score) || 0));
      p.solved = Math.max(0, Math.min(questions.length, Number(msg.solved) || 0));
      p.correct = Math.max(0, Math.min(questions.length, Number(msg.correct) || 0));
      p.streak = Math.max(0, Number(msg.streak) || 0);
      p.done = Boolean(msg.done);
      p.timeMs = Math.max(0, Number(msg.timeMs) || 0);
      p.wrongIds = Array.isArray(msg.wrongIds) ? msg.wrongIds.slice(0, 20) : [];
      players.set(msg.pid, p);

      if (phase === 'racing') {
        updateLiveLeaderboardDOM();
        // 모든 참가자가 완주했으면 즉시 시상대로 전환!
        if (players.size > 0 && [...players.values()].every(x => x.done)) {
          finishRace();
        }
      }
    }
  };

  const connectHostTransport = () => {
    if (transport) transport.close();
    transport = new LiveRoomTransport({
      pin,
      subTopic: c2hTopic(),
      onMessage: handleStudentMsg,
      onStatus: (st) => {
        connState = st;
        const badge = body.querySelector('#lqHostConnBadge');
        if (badge) {
          badge.textContent = st === 'connected' ? '실시간 서버 연결됨'
            : st === 'offline' ? '오프라인 (같은 기기 탭만 가능)'
            : '실시간 채널 연결 중...';
        }
      }
    });
    transport.connect();
  };

  const startRaceCountdown = () => {
    if (phase !== 'lobby') return;
    phase = 'countdown';
    countdownNum = 3;
    lqPlaySound('tick');
    renderHostView();

    clearInterval(mainTimer);
    mainTimer = setInterval(() => {
      countdownNum--;
      if (countdownNum > 0) {
        lqPlaySound('tick');
        const cdEl = body.querySelector('#lqBigCountdown');
        if (cdEl) cdEl.textContent = countdownNum;
      } else {
        clearInterval(mainTimer);
        beginRacing();
      }
    }, 900);
  };

  const beginRacing = () => {
    phase = 'racing';
    raceLeftSec = limitSec;
    raceEndAt = Date.now() + limitSec * 1000;
    lqPlaySound('go');

    transport.publish(h2cTopic(), {
      t: 'start',
      raceId,
      limitSec,
      questions
    });

    renderHostView();

    clearInterval(mainTimer);
    mainTimer = setInterval(() => {
      raceLeftSec = Math.max(0, Math.ceil((raceEndAt - Date.now()) / 1000));
      const clockEl = body.querySelector('#lqRaceClock');
      if (clockEl) clockEl.textContent = fmtClockMmSs(raceLeftSec);
      if (raceLeftSec <= 3 && raceLeftSec > 0) lqPlaySound('tick');
      if (raceLeftSec <= 0) finishRace();
    }, 250);

    clearInterval(rankBroadcastTimer);
    rankBroadcastTimer = setInterval(broadcastRanks, 1200);
  };

  const finishRace = () => {
    if (phase === 'finished') return;
    phase = 'finished';
    clearInterval(mainTimer);
    clearInterval(rankBroadcastTimer);
    lqPlaySound('finish');
    broadcastRanks();
    transport.publish(h2cTopic(), { t: 'finish', raceId });
    renderHostView();
  };

  const restartWithNewQuestions = () => {
    raceId = `R-${Date.now().toString(36)}`;
    questions = buildQuestionPool(quizList, scope, featuredSportIds, qCount);
    for (const p of players.values()) {
      p.score = 0;
      p.solved = 0;
      p.correct = 0;
      p.streak = 0;
      p.done = false;
      p.timeMs = 0;
      p.wrongIds = [];
    }
    phase = 'lobby';
    transport.publish(h2cTopic(), { t: 'reset_lobby', raceId, rosterCount: players.size });
    renderHostView();
  };

  const updateLiveLeaderboardDOM = () => {
    const boardEl = body.querySelector('#lqLiveTrackBoard');
    const summaryEl = body.querySelector('#lqRaceFinishSummary');
    if (!boardEl) return;

    const sorted = getSortedPlayers();
    const doneCount = sorted.filter(p => p.done).length;
    if (summaryEl) summaryEl.textContent = `완주 ${doneCount} / ${sorted.length}명`;

    if (sorted.length === 0) {
      boardEl.innerHTML = `<div class="empty-state">아직 입장한 학생이 없습니다. 학생 스마트폰으로 방 번호 <strong>${pin}</strong>에 입장하면 실시간 순위가 여기에 표시됩니다.</div>`;
      return;
    }

    boardEl.innerHTML = sorted.map((p, idx) => {
      const pct = Math.round((p.solved / Math.max(1, questions.length)) * 100);
      const rankLabel = idx === 0 ? '1위' : idx === 1 ? '2위' : idx === 2 ? '3위' : `${idx + 1}위`;
      return `
        <div class="lq-track-row ${idx < 3 ? 'is-top3' : ''}">
          <div class="lq-rank-cell">
            <span class="pill-badge ${idx === 0 ? 'accent' : ''}">${rankLabel}</span>
          </div>
          <div class="lq-name-cell">
            <strong>${lqEsc(p.nick)}</strong>
            ${p.streak >= 2 ? `<span class="pill-badge accent">${p.streak}연속</span>` : ''}
          </div>
          <div class="lq-bar-cell">
            <div class="lq-progress-track">
              <div class="lq-progress-fill" style="width:${pct}%;"></div>
            </div>
            <span class="muted-text" style="font-size:0.76rem;">${p.solved}/${questions.length}문항 (정답 ${p.correct})</span>
          </div>
          <div class="lq-score-cell">
            <strong>${p.score.toLocaleString()}점</strong>
            <div class="muted-text" style="font-size:0.75rem;">${p.done ? `${fmtSec(p.timeMs)} 완주` : '풀이 중'}</div>
          </div>
        </div>
      `;
    }).join('');
  };

  const publicBase = TEACHER_CONFIG.publicDeployUrl || 'https://dlghqls102-blip.github.io/pe-ai-sports-talk/';
  const publicJoinUrl = `${publicBase}#${pin}`;
  let shortJoinUrl = LQ_PRESET_SHORT_URLS[pin] || '';
  if (!shortJoinUrl) {
    resolveShortRoomUrl(pin, publicJoinUrl).then((resolved) => {
      if (resolved && phase === 'lobby') {
        shortJoinUrl = resolved;
        renderHostView();
      }
    });
  }

  const renderHostView = () => {
    const baseUrl = location.href.startsWith('http') && !location.hostname.includes('localhost') && !location.hostname.includes('127.0.0.1')
      ? location.href.split('#')[0]
      : publicBase;
    const joinUrl = `${baseUrl}#${pin}`;
    const displayShort = (shortJoinUrl || joinUrl).replace(/^https?:\/\//i, '');
    const copyTargetUrl = shortJoinUrl || joinUrl;

    if (phase === 'lobby') {
      const pList = [...players.values()];
      body.innerHTML = `
        <div class="panel-card">
          <div class="panel-head">
            <div class="btn-row">
              <span class="pill-badge accent" id="lqHostConnBadge">${connState === 'connected' ? '실시간 서버 연결됨' : '실시간 채널 연결 중...'}</span>
              <span class="pill-badge">${questions.length}문항 · 제한 시간 ${limitSec}초</span>
            </div>
            <button type="button" class="btn btn-danger btn-sm" id="lqCloseHostBtn">방 닫기</button>
          </div>

          <div class="split-workspace equal-2">
            <!-- 좌측: 학교 노트북 11글자 초간단 주소 + 원클릭 복사 -->
            <div class="rule-box official center-box">
              <span class="muted-text" style="font-weight:700;">학생 노트북 크롬·엣지 주소창에 아래 짧은 주소만 입력!</span>
              <div class="rule-box school mt-xs" style="padding:14px 10px;">
                <div style="font-size:clamp(1.65rem, 3vw, 2.35rem);font-weight:900;color:var(--brand-primary);letter-spacing:0.02em;user-select:all;">
                  ${lqEsc(displayShort)}
                </div>
              </div>

              <div class="mt-sm">
                <button type="button" class="btn btn-primary btn-lg full-width" id="lqCopyJoinLinkBtn">
                  짧은 입장 링크 복사 (${lqEsc(displayShort)})
                </button>
              </div>
              <div id="lqCopyNotice" class="text-accent mt-xs" style="font-size:0.82rem;font-weight:700;min-height:1.2em;"></div>

              <div class="rule-box mt-xs" style="text-align:left;font-size:0.83rem;background:var(--bg-surface);">
                <strong>학생 입장 안내 (방 번호: ${lqEsc(pin)})</strong>
                <ul class="bullet-list">
                  <li><strong>주소창 직접 입력</strong>: 크롬 주소창에 <strong>${lqEsc(displayShort)}</strong> 치고 Enter → 즉시 입장!</li>
                  <li><strong>기본 사이트에서 입장</strong>: <strong>v.gd/petalk</strong> 접속 후 상단 방 번호에 <strong>${lqEsc(pin)}</strong> 입력!</li>
                </ul>
              </div>

              <div class="mt-xs">
                <button type="button" class="btn btn-outline btn-sm" id="lqToggleQrBtn">${showQr ? 'QR코드 접기' : '태블릿·폰용 QR코드 보기'}</button>
              </div>
              ${showQr ? `<div class="mt-sm" style="display:flex;justify-content:center;">${generateQRCodeSVG(copyTargetUrl, 185)}</div>` : ''}
            </div>

            <!-- 우측: 입장 현황 및 출발 버튼 -->
            <div class="form-grid">
              <div class="rule-box">
                <div class="flex-between mb-xs">
                  <strong>입장한 참가자 (${pList.length}명)</strong>
                  <span class="muted-text" style="font-size:0.76rem;">익명 스포츠 별명 자동 부여</span>
                </div>
                ${pList.length === 0 ? `
                  <div class="empty-state" style="padding:22px 12px;">
                    학생들이 <strong>${lqEsc(displayShort)}</strong> 로 접속하면 여기에 별명이 실시간으로 뜹니다.
                  </div>
                ` : `
                  <div class="chip-row" style="max-height:220px;overflow-y:auto;">
                    ${pList.map(p => `<span class="pill-badge accent" style="font-size:0.88rem;padding:5px 10px;">${lqEsc(p.nick)}</span>`).join('')}
                  </div>
                `}
              </div>

              <button type="button" class="btn btn-primary btn-lg full-width" id="lqStartRaceNowBtn">
                레이스 출발! (${pList.length}명 참여 중)
              </button>
            </div>
          </div>
        </div>
      `;

      body.querySelector('#lqCloseHostBtn').onclick = () => {
        stopActiveLiveQuiz();
        onCloseRoom?.();
      };
      body.querySelector('#lqCopyJoinLinkBtn').onclick = () => {
        const noticeEl = body.querySelector('#lqCopyNotice');
        if (navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(copyTargetUrl).then(() => {
            if (noticeEl) noticeEl.textContent = `복사 완료! (${copyTargetUrl}) — 채팅창이나 클래스룸에 붙여넣기 하세요.`;
          }).catch(() => {
            if (noticeEl) noticeEl.textContent = `위 초록 박스의 ${displayShort} 를 복사해 주세요.`;
          });
        } else if (noticeEl) {
          noticeEl.textContent = `위 초록 박스의 ${displayShort} 를 복사해 주세요.`;
        }
      };
      body.querySelector('#lqToggleQrBtn').onclick = () => {
        showQr = !showQr;
        renderHostView();
      };
      body.querySelector('#lqStartRaceNowBtn').onclick = startRaceCountdown;
      return;
    }

    if (phase === 'countdown') {
      body.innerHTML = `
        <div class="panel-card center-box" style="padding:56px 20px;">
          <span class="pill-badge accent">방 번호 ${pin} · ${questions.length}문항 스피드 레이스</span>
          <div style="font-size:4.5rem;font-weight:900;margin:16px 0;" id="lqBigCountdown">${countdownNum}</div>
          <p class="muted-text">스마트폰 화면을 주목하세요! 빠르고 정확하게 풀수록 점수가 높습니다.</p>
        </div>
      `;
      return;
    }

    if (phase === 'racing') {
      body.innerHTML = `
        <div class="scoreboard-panel mb-md" style="padding:14px 20px;">
          <div class="flex-between">
            <div style="text-align:left;">
              <span class="pill-badge" style="background:#1f2937;color:#e5e7eb;border-color:#374151;">방 번호 ${pin}</span>
              <strong style="margin-left:8px;font-size:1.05rem;" id="lqRaceFinishSummary">완주 0 / ${players.size}명</strong>
            </div>
            <div class="timer-num" id="lqRaceClock" style="font-size:2.1rem;">${fmtClockMmSs(raceLeftSec)}</div>
            <button type="button" class="btn btn-danger btn-sm" id="lqForceFinishBtn">지금 종료 · 결과 발표</button>
          </div>
        </div>

        <section class="panel-card">
          <div class="panel-head">
            <h3>실시간 스피드 레이스 순위표</h3>
            <span class="muted-text" style="font-size:0.78rem;">정답 점수 + 응답 속도 보너스 실시간 반영</span>
          </div>
          <div id="lqLiveTrackBoard" class="form-grid"></div>
        </section>
      `;

      body.querySelector('#lqForceFinishBtn').onclick = finishRace;
      updateLiveLeaderboardDOM();
      return;
    }

    // phase === 'finished': 시상대 TOP 3 + 전체 순위표 + 우리 반 오답률 TOP 3 공동 복습
    const sorted = getSortedPlayers();
    const wrongTallies = new Map();
    for (const p of players.values()) {
      for (const qid of p.wrongIds || []) {
        wrongTallies.set(qid, (wrongTallies.get(qid) || 0) + 1);
      }
    }
    const hardestQuestions = [...wrongTallies.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([qid, cnt]) => ({ qObj: questions.find(q => q.id === qid), wrongCount: cnt }))
      .filter(x => x.qObj);

    body.innerHTML = `
      <section class="panel-card mb-md">
        <div class="panel-head">
          <div>
            <span class="pill-badge accent">레이스 종료</span>
            <h3 style="display:inline;margin-left:8px;font-size:1.15rem;">최종 스피드 레이스 시상대 (참가 ${sorted.length}명)</h3>
          </div>
          <div class="btn-row">
            <button type="button" class="btn btn-primary btn-sm" id="lqRematchSameRoomBtn">같은 방에서 새 문제로 재경기</button>
            <button type="button" class="btn btn-outline btn-sm" id="lqExitFinishedHostBtn">나가기</button>
          </div>
        </div>

        ${sorted.length > 0 ? `
          <div class="lq-podium-grid mb-md">
            ${sorted.slice(0, 3).map((p, idx) => `
              <div class="lq-podium-card rank-${idx + 1}">
                <span class="pill-badge ${idx === 0 ? 'accent' : ''}">${idx + 1}위</span>
                <strong style="font-size:1.12rem;display:block;margin-top:6px;">${lqEsc(p.nick)}</strong>
                <div class="lq-podium-score">${p.score.toLocaleString()}점</div>
                <div class="muted-text" style="font-size:0.8rem;">
                  정답 ${p.correct}/${questions.length} · ${p.done ? `${fmtSec(p.timeMs)} 완주` : `${p.solved}문항 풀이`}
                </div>
              </div>
            `).join('')}
          </div>

          <div class="data-table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th style="width:70px;">순위</th>
                  <th>스포츠 별명</th>
                  <th class="num-col">정답 수</th>
                  <th class="num-col">완주 기록</th>
                  <th class="num-col">최종 점수</th>
                </tr>
              </thead>
              <tbody>
                ${sorted.map((p, idx) => `
                  <tr>
                    <td><strong>${idx + 1}위</strong></td>
                    <td>${lqEsc(p.nick)}</td>
                    <td class="num-col">${p.correct} / ${questions.length}</td>
                    <td class="num-col">${p.done ? fmtSec(p.timeMs) : '시간 종료'}</td>
                    <td class="num-col"><strong>${p.score.toLocaleString()}점</strong></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : `<div class="empty-state">참가 기록이 없습니다.</div>`}
      </section>

      ${hardestQuestions.length > 0 ? `
        <section class="panel-card">
          <div class="panel-head">
            <h3>우리 반 많이 틀린 문제 공동 복습 (TOP ${hardestQuestions.length})</h3>
            <span class="pill-badge">수업 마무리 해설</span>
          </div>
          <div class="form-grid">
            ${hardestQuestions.map(({ qObj, wrongCount }) => `
              <div class="rule-box">
                <div class="flex-between">
                  <strong>[${lqEsc(qObj.sport)}] ${lqEsc(qObj.q)}</strong>
                  <span class="pill-badge" style="color:var(--danger);">${wrongCount}명 오답</span>
                </div>
                <div class="mt-xs" style="color:var(--brand-primary);font-weight:700;">정답: ${lqEsc(qObj.opts[qObj.ans])}</div>
                <p class="mt-xs muted-text" style="color:var(--text-secondary);">${lqEsc(qObj.exp)}</p>
              </div>
            `).join('')}
          </div>
        </section>
      ` : ''}
    `;

    body.querySelector('#lqRematchSameRoomBtn').onclick = restartWithNewQuestions;
    body.querySelector('#lqExitFinishedHostBtn').onclick = () => {
      stopActiveLiveQuiz();
      onCloseRoom?.();
    };
  };

  activeCleanupFn = () => {
    clearInterval(mainTimer);
    clearInterval(rankBroadcastTimer);
    if (transport) {
      transport.close();
      transport = null;
    }
  };

  connectHostTransport();
  renderHostView();
}

// ----------------------------------------------------------------------------
// 학생 학교 노트북 · 태블릿 참가자 컨트롤러 (원클릭 자동 입장 · 대기 중 별명 변경 · 키보드 1~4 단축키 지원)
// ----------------------------------------------------------------------------
function mountStudentLiveRace(body, { pin, nickname, onLeave }) {
  stopActiveLiveQuiz();

  let currentNick = nickname || generateRandomSportsNickname();
  const pid = `P-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const h2cTopic = `pe-ai-st-v1/${pin}/h2c`;
  const c2hTopic = `pe-ai-st-v1/${pin}/c2h`;

  let phase = 'waiting'; // 'waiting' | 'racing' | 'done'
  let raceId = '';
  let questions = [];
  let qIdx = 0;
  let score = 0;
  let correctCount = 0;
  let streak = 0;
  let wrongItems = [];
  let myRank = null;
  let totalPlayers = 1;
  let leftSec = 90;
  let raceStartPerf = 0;
  let questionStartPerf = 0;
  let totalFinishMs = 0;
  let lockedChoice = false;
  let studentTimer = null;
  let joinRetryTimer = null;
  let welcomed = false;

  const pushProgress = (isDone = false) => {
    transport.publish(c2hTopic, {
      t: 'prog',
      raceId,
      pid,
      nick: currentNick,
      score,
      solved: qIdx,
      correct: correctCount,
      streak,
      done: isDone,
      timeMs: isDone ? totalFinishMs : Math.round(performance.now() - raceStartPerf),
      wrongIds: wrongItems.map(w => w.id)
    });
  };

  const startStudentRace = (incomingRaceId, incomingQuestions, limitSeconds) => {
    if (phase === 'racing' && raceId === incomingRaceId) return;
    welcomed = true;
    clearInterval(joinRetryTimer);
    raceId = incomingRaceId;
    questions = incomingQuestions || [];
    qIdx = 0;
    score = 0;
    correctCount = 0;
    streak = 0;
    wrongItems = [];
    lockedChoice = false;
    leftSec = Number(limitSeconds) || 90;
    const endAt = Date.now() + leftSec * 1000;
    raceStartPerf = performance.now();
    questionStartPerf = performance.now();
    phase = 'racing';
    lqPlaySound('go');

    clearInterval(studentTimer);
    studentTimer = setInterval(() => {
      leftSec = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      const el = body.querySelector('#lqStuClock');
      if (el) el.textContent = fmtClockMmSs(leftSec);
      if (leftSec <= 0 && phase === 'racing') {
        totalFinishMs = Math.round(performance.now() - raceStartPerf);
        phase = 'done';
        clearInterval(studentTimer);
        pushProgress(false);
        renderStudentView();
      }
    }, 250);

    renderStudentView();
  };

  const transport = new LiveRoomTransport({
    pin,
    subTopic: h2cTopic,
    onStatus: (st) => {
      if (st === 'connected') {
        transport.publish(c2hTopic, { t: 'join', pid, nick: currentNick });
      }
      const stEl = body.querySelector('#lqStuConnText');
      if (stEl && !welcomed) {
        stEl.textContent = st === 'connected'
          ? '방 연결됨 · 선생님 전자칠판 대기실 확인 중... (선생님이 아직 방을 열지 않았다면 열자마자 자동 입장됩니다)'
          : '방 서버 연결 중...';
      }
    },
    onMessage: (msg) => {
      if (!msg) return;
      if (msg.t === 'welcome' && (!msg.targetPid || msg.targetPid === pid)) {
        welcomed = true;
        clearInterval(joinRetryTimer);
        totalPlayers = msg.rosterCount || totalPlayers;
        if (msg.phase === 'racing' && Array.isArray(msg.questions)) {
          startStudentRace(msg.raceId, msg.questions, msg.limitSec);
        } else {
          renderStudentView();
        }
      } else if (msg.t === 'start' && Array.isArray(msg.questions)) {
        startStudentRace(msg.raceId, msg.questions, msg.limitSec);
      } else if (msg.t === 'ranks') {
        totalPlayers = msg.totalPlayers || totalPlayers;
        if (msg.ranks && msg.ranks[pid]) {
          myRank = msg.ranks[pid];
          const rkEl = body.querySelector('#lqStuRankBadge');
          if (rkEl) rkEl.textContent = `현재 ${myRank}위 / ${totalPlayers}명`;
        }
      } else if (msg.t === 'finish' && msg.raceId === raceId && phase === 'racing') {
        totalFinishMs = Math.round(performance.now() - raceStartPerf);
        phase = 'done';
        clearInterval(studentTimer);
        renderStudentView();
      } else if (msg.t === 'reset_lobby') {
        clearInterval(studentTimer);
        phase = 'waiting';
        myRank = null;
        totalPlayers = msg.rosterCount || totalPlayers;
        renderStudentView();
      }
    }
  });

  // 학교 노트북 키보드 숫자키 1~4 (OX는 1·2 또는 O·X) 즉시 선택 지원
  const onStudentKey = (e) => {
    if (phase !== 'racing' || lockedChoice) return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    const k = e.key.toLowerCase();
    let idx = -1;
    if (k === '1' || k === 'o') idx = 0;
    else if (k === '2' || k === 'x') idx = 1;
    else if (k === '3') idx = 2;
    else if (k === '4') idx = 3;
    if (idx >= 0) {
      const targetBtn = body.querySelector(`[data-stu-opt="${idx}"]`);
      if (targetBtn && !targetBtn.disabled) {
        e.preventDefault();
        targetBtn.click();
      }
    }
  };
  document.addEventListener('keydown', onStudentKey);

  const renderStudentView = () => {
    if (phase === 'waiting') {
      body.innerHTML = `
        <div class="panel-card center-box" style="padding:36px 20px;max-width:580px;margin:0 auto;">
          <span class="pill-badge accent">방 번호 ${lqEsc(pin)} 대기실</span>
          <h3 class="mt-sm" style="font-size:1.35rem;">내 별명: <span class="text-accent" id="lqWaitNickText">${lqEsc(currentNick)}</span></h3>
          <p class="muted-text mt-xs" id="lqStuConnText">
            ${welcomed ? `선생님 칠판에 내 별명이 올라갔습니다! (현재 ${totalPlayers}명 입장) — 시작 신호가 울리면 문제가 자동으로 열립니다.` : '방 연결 중입니다. 선생님이 방을 열면 자동으로 입장됩니다...'}
          </p>
          <p class="muted-text mt-xs" style="font-size:0.8rem;">노트북 키보드 숫자키 <strong>1 · 2 · 3 · 4</strong> 또는 마우스 클릭으로 빠르게 답할 수 있습니다.</p>
          <div class="btn-row justify-center mt-md">
            <button type="button" class="btn btn-secondary btn-sm" id="lqWaitRerollBtn">별명 다시 뽑기</button>
            <button type="button" class="btn btn-outline btn-sm" id="lqStuLeaveBtn">방 나가기</button>
          </div>
        </div>
      `;
      body.querySelector('#lqWaitRerollBtn').onclick = () => {
        currentNick = generateRandomSportsNickname();
        const nkEl = body.querySelector('#lqWaitNickText');
        if (nkEl) nkEl.textContent = currentNick;
        transport.publish(c2hTopic, { t: 'join', pid, nick: currentNick });
      };
      body.querySelector('#lqStuLeaveBtn').onclick = () => {
        stopActiveLiveQuiz();
        onLeave?.();
      };
      return;
    }

    if (phase === 'racing') {
      const curQ = questions[qIdx];
      if (!curQ) {
        phase = 'done';
        renderStudentView();
        return;
      }

      body.innerHTML = `
        <div class="panel-card">
          <div class="flex-between mb-sm">
            <div class="btn-row">
              <span class="pill-badge">${qIdx + 1} / ${questions.length}</span>
              <span class="pill-badge accent">${score.toLocaleString()}점</span>
              ${streak >= 2 ? `<span class="pill-badge accent">${streak}연속</span>` : ''}
            </div>
            <div class="btn-row">
              <span class="pill-badge" id="lqStuRankBadge">${myRank ? `현재 ${myRank}위 / ${totalPlayers}명` : lqEsc(currentNick)}</span>
              <strong id="lqStuClock" style="font-variant-numeric:tabular-nums;">${fmtClockMmSs(leftSec)}</strong>
            </div>
          </div>

          <span class="tag-chip">${lqEsc(curQ.sport)}</span>
          <h3 class="mt-xs" style="font-size:1.16rem;">Q${qIdx + 1}. ${lqEsc(curQ.q)}</h3>

          <div class="option-grid ${curQ.type === 'ox' ? 'cols-2' : ''} mt-md">
            ${curQ.opts.map((opt, idx) => `
              <button type="button" class="quiz-option-btn ${curQ.type === 'ox' ? 'ox-big-btn' : ''}" data-stu-opt="${idx}" style="min-height:52px;font-size:0.98rem;">
                <strong>[${idx + 1}]</strong> ${lqEsc(opt)}
              </button>
            `).join('')}
          </div>

          <div id="lqStuInstantFeedback" class="mt-sm"></div>
        </div>
      `;

      body.querySelectorAll('[data-stu-opt]').forEach(btn => {
        btn.onclick = () => {
          if (lockedChoice) return;
          lockedChoice = true;
          const picked = Number(btn.dataset.stuOpt);
          const elapsed = performance.now() - questionStartPerf;
          const isOk = picked === curQ.ans;

          body.querySelectorAll('[data-stu-opt]').forEach(b => (b.disabled = true));
          btn.classList.add(isOk ? 'correct' : 'wrong');
          if (!isOk) {
            body.querySelector(`[data-stu-opt="${curQ.ans}"]`)?.classList.add('correct');
          }

          let fbHtml = '';
          if (isOk) {
            correctCount++;
            streak++;
            const gain = calculateSpeedScore(elapsed, streak, 15000);
            score += gain.totalGain;
            lqPlaySound('correct');
            fbHtml = `<div class="feedback-banner is-correct"><strong>정답! +${gain.totalGain.toLocaleString()}점</strong> (속도 보너스 +${gain.speedBonus}${gain.comboBonus ? ` · 콤보 +${gain.comboBonus}` : ''})</div>`;
          } else {
            streak = 0;
            wrongItems.push(curQ);
            lqPlaySound('wrong');
            fbHtml = `<div class="feedback-banner is-wrong"><strong>오답</strong> — 정답: ${lqEsc(curQ.opts[curQ.ans])}</div>`;
          }

          body.querySelector('#lqStuInstantFeedback').innerHTML = fbHtml;

          qIdx++;
          const finishedAll = qIdx >= questions.length;
          if (finishedAll) {
            totalFinishMs = Math.round(performance.now() - raceStartPerf);
          }
          pushProgress(finishedAll);

          setTimeout(() => {
            if (phase !== 'racing') return;
            lockedChoice = false;
            if (finishedAll) {
              phase = 'done';
              clearInterval(studentTimer);
              lqPlaySound('finish');
            } else {
              questionStartPerf = performance.now();
            }
            renderStudentView();
          }, isOk ? 520 : 1200);
        };
      });
      return;
    }

    // phase === 'done'
    body.innerHTML = `
      <div class="panel-card center-box">
        <span class="pill-badge accent">${lqEsc(currentNick)} 완주 결과</span>
        <h2 class="mt-xs">${score.toLocaleString()}점</h2>
        <p class="mt-xs" style="font-weight:700;font-size:1.05rem;" id="lqStuRankBadge">
          ${myRank ? `현재 ${myRank}위 / ${totalPlayers}명` : '전자칠판에서 최종 순위를 확인하세요'}
        </p>
        <p class="muted-text mt-xs">
          정답 <strong>${correctCount} / ${questions.length}문항</strong> · 기록 <strong>${fmtSec(totalFinishMs)}</strong>
        </p>
        <p class="muted-text mt-xs" style="font-size:0.8rem;">선생님이 [재경기]를 누르면 이 화면에서 바로 다음 라운드가 시작됩니다.</p>
        <div class="mt-md">
          <button type="button" class="btn btn-outline btn-sm" id="lqStuExitDoneBtn">방 나가기</button>
        </div>
      </div>

      ${wrongItems.length > 0 ? `
        <section class="panel-card mt-md">
          <div class="panel-head">
            <h3>내가 틀린 문항 바로 복습 (${wrongItems.length})</h3>
          </div>
          <div class="form-grid">
            ${wrongItems.map(w => `
              <div class="rule-box">
                <strong>${lqEsc(w.q)}</strong>
                <div class="mt-xs text-accent" style="font-weight:700;">정답: ${lqEsc(w.opts[w.ans])}</div>
                <div class="mt-xs muted-text">${lqEsc(w.exp)}</div>
              </div>
            `).join('')}
          </div>
        </section>
      ` : ''}
    `;

    body.querySelector('#lqStuExitDoneBtn').onclick = () => {
      stopActiveLiveQuiz();
      onLeave?.();
    };
  };

  activeCleanupFn = () => {
    document.removeEventListener('keydown', onStudentKey);
    clearInterval(studentTimer);
    clearInterval(joinRetryTimer);
    transport.close();
  };

  transport.connect();
  // 선생님이 학생보다 몇 초 늦게 방을 열더라도 자동으로 연결되도록 대기 중 3초 간격으로 입장 신호 전송 (최대 40회 = 2분)
  let tries = 0;
  joinRetryTimer = setInterval(() => {
    if (welcomed || tries++ >= 40) {
      clearInterval(joinRetryTimer);
      return;
    }
    transport.publish(c2hTopic, { t: 'join', pid, nick: currentNick });
  }, 3000);

  renderStudentView();
}

// ============================================================================
// [모드 2] 오프라인 전자칠판 터치 버저 대결 (학생 기기·인터넷 불필요, 2~4모둠 동시 반응속도 대결)
// ============================================================================
function mountOfflineBuzzerBattle(body, { quizList, wikiList, featuredSportIds }) {
  stopActiveLiveQuiz();

  let teamCount = 2;
  let scope = 'all';
  let totalRounds = 7;
  let teamNames = ['1모둠 (청팀)', '2모둠 (백팀)', '3모둠 (녹팀)', '4모둠 (황팀)'];

  const renderBuzzerSetup = () => {
    stopActiveLiveQuiz();
    body.innerHTML = `
      <section class="panel-card">
        <div class="panel-head">
          <h3>전자칠판 한 화면 터치 버저 대결 (2~4모둠)</h3>
          <span class="pill-badge accent">인터넷 · 학생 폰 불필요</span>
        </div>
        <p class="muted-text mb-sm">
          모둠 대표 학생들이 전자칠판 앞에 나란히 서서 문제를 읽고 <strong>자기 모둠 패드의 정답 번호를 가장 먼저 터치</strong>하면 기본 1,000점 + 반응속도 보너스(최대 +500점)를 획득합니다! (오답 터치 시 해당 문항 잠금)
        </p>

        <div class="card-grid cols-3">
          <div class="form-field">
            <label for="bzTeamCountSelect">참여 모둠 수</label>
            <select id="bzTeamCountSelect">
              <option value="2" ${teamCount === 2 ? 'selected' : ''}>2개 팀 대결 (좌 · 우 분할 + 키보드 지원)</option>
              <option value="3" ${teamCount === 3 ? 'selected' : ''}>3개 모둠 대결</option>
              <option value="4" ${teamCount === 4 ? 'selected' : ''}>4개 모둠 대결</option>
            </select>
          </div>
          <div class="form-field">
            <label for="bzScopeSelect">출제 범위</label>
            <select id="bzScopeSelect">
              <option value="all">전 종목 통합 랜덤</option>
              <option value="featured">이번 학기 수업 종목</option>
              <option value="ox">OX 스피드 대결</option>
              <option value="lab">체육교과 · PAPS · 안전</option>
              ${wikiList.map(w => `<option value="sport:${w.id}">${lqEsc(w.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label for="bzRoundSelect">문항 수</label>
            <select id="bzRoundSelect">
              <option value="5">5문항</option>
              <option value="7" selected>7문항</option>
              <option value="10">10문항</option>
            </select>
          </div>
        </div>

        <button type="button" class="btn btn-primary btn-lg full-width mt-md" id="bzStartBtn">전자칠판 스피드 버저 대결 시작</button>
      </section>
    `;

    body.querySelector('#bzStartBtn').onclick = () => {
      teamCount = Number(body.querySelector('#bzTeamCountSelect').value) || 2;
      scope = body.querySelector('#bzScopeSelect').value;
      totalRounds = Number(body.querySelector('#bzRoundSelect').value) || 7;
      runBuzzerMatch();
    };
  };

  const runBuzzerMatch = () => {
    stopActiveLiveQuiz();
    const questions = buildQuestionPool(quizList, scope, featuredSportIds, totalRounds);
    const teams = Array.from({ length: teamCount }, (_, i) => ({
      idx: i,
      name: teamNames[i],
      score: 0,
      hits: 0,
      lockedOut: false
    }));

    let qIdx = 0;
    let roundResolved = false;
    let roundWinnerText = '';
    let qOpenPerf = performance.now();

    const onKeyDown = (e) => {
      if (roundResolved || qIdx >= questions.length) return;
      // 2팀 모드 키보드 단축키: 왼쪽 팀(Q,W,E,R 또는 1,2,3,4) vs 오른쪽 팀(U,I,O,P 또는 7,8,9,0)
      const leftMap = { '1': 0, '2': 1, '3': 2, '4': 3, q: 0, w: 1, e: 2, r: 3 };
      const rightMap = { '7': 0, '8': 1, '9': 2, '0': 3, u: 0, i: 1, o: 2, p: 3 };
      const k = e.key.toLowerCase();
      if (k in leftMap) handleTeamTap(0, leftMap[k]);
      else if (teamCount >= 2 && (k in rightMap)) handleTeamTap(1, rightMap[k]);
    };
    document.addEventListener('keydown', onKeyDown);
    activeCleanupFn = () => document.removeEventListener('keydown', onKeyDown);

    const handleTeamTap = (tIdx, optIdx) => {
      const curQ = questions[qIdx];
      if (!curQ || roundResolved || optIdx >= curQ.opts.length) return;
      const team = teams[tIdx];
      if (!team || team.lockedOut) return;

      const elapsedMs = performance.now() - qOpenPerf;
      if (optIdx === curQ.ans) {
        roundResolved = true;
        const gain = calculateSpeedScore(elapsedMs, 1, 12000);
        team.score += gain.totalGain;
        team.hits++;
        lqPlaySound('correct');
        roundWinnerText = `${team.name} ${(elapsedMs / 1000).toFixed(2)}초 만에 정답! (+${gain.totalGain.toLocaleString()}점)`;
        renderRound();
      } else {
        team.lockedOut = true;
        lqPlaySound('wrong');
        if (teams.every(t => t.lockedOut)) {
          roundResolved = true;
          roundWinnerText = '모든 모둠이 오답을 선택해 득점 없이 정답을 공개합니다.';
        }
        renderRound();
      }
    };

    const renderRound = () => {
      if (qIdx >= questions.length) {
        stopActiveLiveQuiz();
        lqPlaySound('finish');
        const ranked = [...teams].sort((a, b) => b.score - a.score);
        body.innerHTML = `
          <section class="panel-card center-box">
            <span class="pill-badge accent">버저 대결 종료</span>
            <h2 class="mt-xs">우승: ${lqEsc(ranked[0].name)} (${ranked[0].score.toLocaleString()}점)</h2>
            <div class="lq-podium-grid mt-md mb-md">
              ${ranked.map((t, i) => `
                <div class="lq-podium-card rank-${i + 1}">
                  <span class="pill-badge ${i === 0 ? 'accent' : ''}">${i + 1}위</span>
                  <strong style="display:block;margin-top:6px;font-size:1.08rem;">${lqEsc(t.name)}</strong>
                  <div class="lq-podium-score">${t.score.toLocaleString()}점</div>
                  <div class="muted-text">선착순 정답 ${t.hits}회</div>
                </div>
              `).join('')}
            </div>
            <div class="btn-row justify-center">
              <button type="button" class="btn btn-primary" id="bzReplayBtn">새 문제로 다시 대결</button>
              <button type="button" class="btn btn-outline" id="bzBackSetupBtn">설정으로</button>
            </div>
          </section>
        `;
        body.querySelector('#bzReplayBtn').onclick = runBuzzerMatch;
        body.querySelector('#bzBackSetupBtn').onclick = renderBuzzerSetup;
        return;
      }

      const curQ = questions[qIdx];
      body.innerHTML = `
        <section class="panel-card mb-sm">
          <div class="flex-between mb-xs">
            <div class="btn-row">
              <span class="pill-badge accent">문항 ${qIdx + 1} / ${questions.length}</span>
              <span class="tag-chip">${lqEsc(curQ.sport)}</span>
            </div>
            <button type="button" class="btn btn-outline btn-sm" id="bzQuitBtn">대결 종료</button>
          </div>

          <h2 style="font-size:1.32rem;margin:8px 0 12px;">Q${qIdx + 1}. ${lqEsc(curQ.q)}</h2>

          <div class="card-grid cols-2">
            ${curQ.opts.map((opt, oi) => `
              <div class="rule-box ${roundResolved && oi === curQ.ans ? 'school' : ''}" style="font-size:1.02rem;font-weight:600;">
                <span class="num-badge" style="margin-right:6px;">${curQ.type === 'ox' ? (oi === 0 ? 'O' : 'X') : oi + 1}</span>
                ${lqEsc(opt)}
              </div>
            `).join('')}
          </div>

          ${roundResolved ? `
            <div class="feedback-banner is-correct mt-sm flex-between">
              <div>
                <strong>${lqEsc(roundWinnerText)}</strong>
                <div class="mt-xs">정답: <strong>${lqEsc(curQ.opts[curQ.ans])}</strong> — ${lqEsc(curQ.exp)}</div>
              </div>
              <button type="button" class="btn btn-primary" id="bzNextQBtn">${qIdx + 1 < questions.length ? '다음 문제 출발' : '최종 순위 발표'}</button>
            </div>
          ` : ''}
        </section>

        <div class="card-grid" style="grid-template-columns:repeat(${teamCount}, minmax(0, 1fr));">
          ${teams.map((t, ti) => `
            <section class="panel-card ${t.lockedOut ? 'is-locked-team' : ''}" style="text-align:center;">
              <div class="flex-between mb-xs">
                <strong>${lqEsc(t.name)}</strong>
                <span class="pill-badge accent">${t.score.toLocaleString()}점</span>
              </div>
              ${teamCount === 2 ? `<div class="muted-text mb-xs" style="font-size:0.73rem;">키보드: ${ti === 0 ? '1·2·3·4 (또는 Q·W·E·R)' : '7·8·9·0 (또는 U·I·O·P)'}</div>` : ''}
              <div class="card-grid cols-2">
                ${curQ.opts.map((_, oi) => `
                  <button
                    type="button"
                    class="btn ${roundResolved && oi === curQ.ans ? 'btn-primary' : 'btn-outline'} btn-lg"
                    data-bz-team="${ti}"
                    data-bz-opt="${oi}"
                    ${roundResolved || t.lockedOut ? 'disabled' : ''}
                    style="min-height:58px;font-size:1.15rem;font-weight:800;"
                  >
                    ${curQ.type === 'ox' ? (oi === 0 ? 'O' : 'X') : `${oi + 1}번`}
                  </button>
                `).join('')}
              </div>
              ${t.lockedOut && !roundResolved ? `<div class="muted-text mt-xs" style="color:var(--danger);font-weight:700;">오답 잠금 (다른 팀 기회)</div>` : ''}
            </section>
          `).join('')}
        </div>
      `;

      body.querySelector('#bzQuitBtn').onclick = renderBuzzerSetup;
      body.querySelectorAll('[data-bz-team]').forEach(btn => {
        btn.onclick = () => handleTeamTap(Number(btn.dataset.bzTeam), Number(btn.dataset.bzOpt));
      });
      const nextBtn = body.querySelector('#bzNextQBtn');
      if (nextBtn) {
        nextBtn.onclick = () => {
          qIdx++;
          roundResolved = false;
          roundWinnerText = '';
          teams.forEach(t => { t.lockedOut = false; });
          qOpenPerf = performance.now();
          lqPlaySound('go');
          renderRound();
        };
      }
    };

    lqPlaySound('go');
    renderRound();
  };

  renderBuzzerSetup();
}
