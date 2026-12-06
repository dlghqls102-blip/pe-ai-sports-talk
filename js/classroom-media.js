/**
 * PE AI — SPORTS TALK 교실 수업 영상관 · 오프라인 모션 교본 모듈
 * 1) 인터넷 없이도 교실 전자칠판에서 즉시 작동하는 60fps 모션 시범기 4종 (준비운동·셔틀런·CPR·전술 로테이션)
 * 2) 종목·단원별 공식 교육 영상 큐레이션 및 시청 전 학생 관찰 발문
 * 3) 교사가 직접 등록한 유튜브 링크의 프라이버시 보호형(youtube-nocookie, 클릭 시 로드) 칠판 극장 플레이어
 */

import { ICONS } from './icons.js';

const mediaEsc = (v) => String(v ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

let activeMediaRaf = null;
let activeMediaTimer = null;
let activeMediaAudioCtx = null;

export function stopActiveMedia() {
  if (activeMediaRaf) {
    cancelAnimationFrame(activeMediaRaf);
    activeMediaRaf = null;
  }
  if (activeMediaTimer) {
    clearInterval(activeMediaTimer);
    activeMediaTimer = null;
  }
  if (activeMediaAudioCtx) {
    try { activeMediaAudioCtx.close(); } catch (_) { /* ignore */ }
    activeMediaAudioCtx = null;
  }
}

function playMediaBeep(freq = 880, duration = 0.12, type = 'sine', muted = false) {
  if (muted) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!activeMediaAudioCtx || activeMediaAudioCtx.state === 'closed') {
      activeMediaAudioCtx = new Ctx();
    }
    if (activeMediaAudioCtx.state === 'suspended') {
      activeMediaAudioCtx.resume().catch(() => {});
    }
    const osc = activeMediaAudioCtx.createOscillator();
    const gain = activeMediaAudioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.2, activeMediaAudioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, activeMediaAudioCtx.currentTime + duration);
    osc.connect(gain).connect(activeMediaAudioCtx.destination);
    osc.start();
    osc.stop(activeMediaAudioCtx.currentTime + duration + 0.01);
  } catch (_) { /* 오디오 미지원 환경 무시 */ }
}

// 유튜브 주소에서 11자리 영상 ID 추출 (watch?v=, youtu.be/, shorts/, embed/ 지원)
export function extractYoutubeId(rawUrl) {
  const str = String(rawUrl || '').trim();
  if (!str) return null;
  if (/^[A-Za-z0-9_-]{11}$/.test(str)) return str;
  try {
    const u = new URL(str);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const seg = u.pathname.split('/').filter(Boolean)[0] || '';
      return /^[A-Za-z0-9_-]{11}$/.test(seg) ? seg : null;
    }
    if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
      const v = u.searchParams.get('v');
      if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
      const parts = u.pathname.split('/').filter(Boolean);
      const idx = parts.findIndex(p => ['shorts', 'embed', 'live'].includes(p));
      if (idx >= 0 && /^[A-Za-z0-9_-]{11}$/.test(parts[idx + 1] || '')) return parts[idx + 1];
    }
  } catch (_) { /* 잘못된 URL */ }
  return null;
}

export function sanitizeTeacherVideo(item) {
  if (!item || typeof item !== 'object') return null;
  const videoId = extractYoutubeId(item.url || item.videoId);
  const title = String(item.title ?? '').trim().slice(0, 120);
  if (!videoId || !title) return null;
  const startSec = Math.max(0, Math.min(36000, parseInt(item.startSec, 10) || 0));
  return {
    id: String(item.id || `TV-${Date.now()}`).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) || `TV-${Date.now()}`,
    title,
    sportId: String(item.sportId || 'general').slice(0, 40),
    category: String(item.category || '교사 등록 영상').slice(0, 40),
    videoId,
    url: `https://www.youtube.com/watch?v=${videoId}`,
    startSec,
    note: String(item.note ?? '').trim().slice(0, 300)
  };
}

// 종목·단원별 공식 기관 영상 자료 및 교육 검색 큐레이션 (가짜 영상 ID 없이 검증된 공공 포털·정확한 검색어 연결)
export const CURATED_CLASSROOM_VIDEOS = [
  {
    id: 'CV-WARMUP',
    sportId: 'lab',
    category: '안전 · 준비운동',
    title: '국민체력100 표준 동적 준비운동 · 정리운동 루틴',
    duration: '약 5분',
    motionPreset: 'warmup',
    points: [
      '정적 스트레칭보다 가벼운 관절 가동(동적 스트레칭)을 먼저 시작하는 이유 확인하기',
      '심장에서 먼 손목·발목부터 몸통 중심 순으로 체온을 올리는 순서 따라 하기'
    ],
    officialName: '국민체력100 운동처방 영상실',
    officialUrl: 'https://nfa.kspo.or.kr/',
    ytQuery: '국민체력100 준비운동 동적 스트레칭'
  },
  {
    id: 'CV-CPR',
    sportId: 'lab',
    category: '안전 · 응급처치',
    title: '심폐소생술(CPR) 가슴압박 30회 및 자동심장충격기(AED) 사용법',
    duration: '약 4분',
    motionPreset: 'cpr',
    points: [
      '어깨를 두드리며 반응 확인 후 특정인을 지목해 119 신고와 AED를 요청하는 절차 보기',
      '성인 기준 깊이 5~6cm, 분당 100~120회 속도와 패드 부착 위치 두 곳 익히기'
    ],
    officialName: '대한심폐소생협회 교육자료실',
    officialUrl: 'https://www.kacpr.org/',
    ytQuery: '질병관리청 대한심폐소생협회 표준 심폐소생술 AED 교육영상'
  },
  {
    id: 'CV-PAPS',
    sportId: 'lab',
    category: 'PAPS · 체력측정',
    title: 'PAPS 왕복오래달리기 · 제자리멀리뛰기 · 악력 측정 바른 자세',
    duration: '약 6분',
    motionPreset: 'shuttlerun',
    points: [
      '왕복오래달리기에서 신호음이 울리기 전에 출발선을 밟고 기다려야 하는 규칙 확인하기',
      '제자리멀리뛰기 출발선 침범 주의와 발뒤꿈치 기준 착지 계측 위치 살펴보기'
    ],
    officialName: '학생건강정보센터 PAPS 안내',
    officialUrl: 'https://www.schoolhealth.kr/',
    ytQuery: '중학교 PAPS 왕복오래달리기 제자리멀리뛰기 측정 요령'
  },
  {
    id: 'CV-SOCCER',
    sportId: 'soccer',
    category: '구기 스포츠',
    title: '축구 인사이드 패스 · 트래핑 기본기와 오프사이드 판정 장면',
    duration: '약 5분',
    motionPreset: 'tactics:offside',
    points: [
      '인사이드 패스 시 디딤발 위치와 발목 90도 고정 자세 관찰하기',
      '공을 받는 순간이 아니라 동료의 발에서 공이 떠나는 순간 수비라인 위치 비교하기'
    ],
    officialName: '대한축구협회(KFA)',
    officialUrl: 'https://www.kfa.or.kr/',
    ytQuery: '중학교 체육 축구 인사이드 패스 오프사이드 규칙 설명'
  },
  {
    id: 'CV-FUTSAL',
    sportId: 'futsal',
    category: '구기 스포츠',
    title: '풋살 발바닥 컨트롤(솔 트래핑)과 4초 규칙 · 킥인 시범',
    duration: '약 4분',
    points: [
      '바운드가 적은 풋살공을 발바닥으로 멈추는 솔 컨트롤 동작 익히기',
      '터치라인 아웃 시 스로인이 아닌 4초 이내 킥인으로 재개하는 방식 확인하기'
    ],
    officialName: '한국풋살연맹',
    officialUrl: 'https://www.kfk.or.kr/',
    ytQuery: '풋살 규칙 킥인 발바닥 트래핑 기초'
  },
  {
    id: 'CV-BASKETBALL',
    sportId: 'basketball',
    category: '구기 스포츠',
    title: '농구 레이업 슛 스텝 · 피벗 동작과 트래블링 반칙 구분',
    duration: '약 5분',
    motionPreset: 'tactics:picknroll',
    points: [
      '오른손 레이업 시 오른발-왼발 스텝 리듬과 백보드 네모 상단 조준점 확인하기',
      '공을 잡은 뒤 축발(피벗 풋)이 바닥에서 끌리거나 떨어지면 트래블링이 되는 순간 보기'
    ],
    officialName: '대한민국농구협회',
    officialUrl: 'https://www.koreabasketball.or.kr/',
    ytQuery: '중학교 체육 농구 오른손 레이업슛 트래블링 피벗'
  },
  {
    id: 'CV-VOLLEYBALL',
    sportId: 'volleyball',
    category: '구기 스포츠',
    title: '배구 언더핸드 · 오버핸드 패스 자세와 6인 시계방향 로테이션',
    duration: '약 5분',
    motionPreset: 'tactics:volleyball',
    points: [
      '언더핸드 리시브 시 팔을 휘두르지 않고 무릎 반동으로 공을 보내는 원리 확인하기',
      '상대 서브권을 가져왔을 때 시계방향으로 한 자리씩 이동하는 순서 익히기'
    ],
    officialName: '대한배구협회',
    officialUrl: 'https://www.kva.or.kr/',
    ytQuery: '중학교 체육 배구 언더핸드 오버핸드 패스 로테이션 규칙'
  },
  {
    id: 'CV-BADMINTON',
    sportId: 'badminton',
    category: '구기 스포츠',
    title: '배드민턴 하이클리어 · 서비스 규칙 및 2027 BWF 15점제 안내',
    duration: '약 5분',
    points: [
      '포핸드 그립(악수하듯 쥐기)과 임팩트 순간 팔꿈치를 펴 높은 타점 만들기',
      '짝수 점수 오른쪽·홀수 점수 왼쪽 대각선 서브 구역과 단·복식 엔드라인 차이 비교하기'
    ],
    officialName: '대한배드민턴협회',
    officialUrl: 'https://www.koreabadminton.org/',
    ytQuery: '중학교 체육 배드민턴 하이클리어 서브 규칙 단식 복식 라인'
  },
  {
    id: 'CV-PICKLEBALL',
    sportId: 'pickleball',
    category: '뉴스포츠',
    title: '피클볼 입문 — 투 바운드 룰(4구 발리)과 논발리존(키친) 규칙',
    duration: '약 4분',
    motionPreset: 'tactics:pickleball',
    points: [
      '서브 리턴(2구)과 서버 팀 첫 타구(3구)까지 바운드시킨 뒤 4구부터 발리가 가능한 순서 보기',
      '네트 앞 2.13m 키친 라인을 밟거나 공중 타격 후 관성으로 들어서면 폴트가 되는 장면 확인하기'
    ],
    officialName: '대한피클볼협회',
    officialUrl: 'https://www.pickleballkorea.org/',
    ytQuery: '피클볼 경기 규칙 투바운드룰 키친 입문 교육'
  },
  {
    id: 'CV-TCHOUKBALL',
    sportId: 'tchoukball',
    category: '뉴스포츠',
    title: '츄크볼 경기 방법 — 무접촉 수비 원칙과 바운드 네트 공격',
    duration: '약 4분',
    points: [
      '상대 패스를 가로채거나 진로를 막지 않고 네트에 맞고 튀어나온 공만 수비하는 규칙 이해하기',
      '3초·3걸음·3패스 이내에 양쪽 어느 네트로든 공격할 수 있는 특징 살펴보기'
    ],
    officialName: '한국츄크볼협회',
    officialUrl: 'https://www.fitb.org/',
    ytQuery: '중학교 뉴스포츠 츄크볼 경기 규칙 방법'
  },
  {
    id: 'CV-KINBALL',
    sportId: 'kinball',
    category: '뉴스포츠',
    title: '킨볼 3팀 동시 경기 방식과 옴니킨 콜 · 4인 협동 히트',
    duration: '약 4분',
    points: [
      '핑크·그레이·블랙 3개 팀이 코트에 함께 들어가 1위 또는 동점 팀을 호명하는 전술 이해하기',
      '타격 순간 팀원 4명 모두가 공에 신체를 접촉해야 인정되는 협동 규칙 확인하기'
    ],
    officialName: '한국킨볼협회',
    officialUrl: 'https://www.kin-ball.kr/',
    ytQuery: '뉴스포츠 킨볼 경기 규칙 옴니킨 수업'
  },
  {
    id: 'CV-TBALL',
    sportId: 'tball',
    category: '뉴스포츠',
    title: '티볼 안전한 배트 스윙(배트 던지기 금지)과 전원 타격제 규칙',
    duration: '약 4분',
    points: [
      '타격 후 배트를 던지지 않고 지정 구역에 내려놓은 뒤 1루로 전력 질주하는 안전 습관 익히기',
      '투수 없이 배팅티 위 공을 치므로 도루와 번트가 금지되는 이유 이해하기'
    ],
    officialName: '한국티볼연맹',
    officialUrl: 'http://www.ktbf.or.kr/',
    ytQuery: '중학교 체육 티볼 규칙 타격 자세 배트 던지기 안전'
  },
  {
    id: 'CV-FLYINGDISC',
    sportId: 'flyingdisc',
    category: '뉴스포츠',
    title: '플라잉디스크 백핸드 스로우와 얼티밋 자율 심판(SOTG) 문화',
    duration: '약 4분',
    points: [
      '원반을 지면과 수평으로 유지하며 손목 스냅으로 회전력을 주는 백핸드 자세 보기',
      '심판 없이 선수끼리 반칙을 선언하고 존중하며 해결하는 스피릿 오브 더 게임 이해하기'
    ],
    officialName: '대한민국플라잉디스크연맹',
    officialUrl: 'http://www.kfdf.or.kr/',
    ytQuery: '플라잉디스크 얼티밋 백핸드 패스 경기 규칙'
  },
  {
    id: 'CV-FLOORBALL',
    sportId: 'floorball',
    category: '뉴스포츠',
    title: '플로어볼 안전한 스틱 조작(하이스틱 금지) 및 드리블·패스',
    duration: '약 4분',
    points: [
      '스틱 블레이드를 허리(무릎~골반) 높이 이상 들지 않는 안전 규칙 숙지하기',
      '상대 스틱을 치거나 발을 걸지 않고 공만 컨트롤하는 비접촉 수비 확인하기'
    ],
    officialName: '대한플로어볼협회',
    officialUrl: 'http://www.floorball.or.kr/',
    ytQuery: '중학교 뉴스포츠 플로어볼 규칙 하이스틱 기초 기술'
  },
  {
    id: 'CV-TABLETENNIS',
    sportId: 'tabletennis',
    category: '구기 스포츠',
    title: '탁구 올바른 오픈 서브(16cm 토스)와 포핸드 랠리·복식 교대 타구',
    duration: '약 4분',
    points: [
      '손바닥을 편 상태에서 공을 수직으로 16cm 이상 띄워 내 코트 → 상대 코트로 넣는 서브 보기',
      '복식에서 서브는 오른쪽 대각선으로 넣고 파트너와 번갈아 공을 쳐야 하는 순서 익히기'
    ],
    officialName: '대한탁구협회',
    officialUrl: 'http://www.koreatta.or.kr/',
    ytQuery: '체육 수업 탁구 서브 규칙 복식 순서 포핸드 랠리'
  },
  {
    id: 'CV-TRACK',
    sportId: 'track',
    category: '기타 스포츠',
    title: '육상 크라우칭 스타트 · 이어달리기 테이크오버존 배턴 터치 · 허들링',
    duration: '약 5분',
    points: [
      '총성 후 0.100초 미만 반응이 왜 부정출발로 판정되는지 과학적 근거 이해하기',
      '이어달리기 30m 테이크오버존 안에서 속도를 살려 배턴을 주고받는 타이밍 관찰하기'
    ],
    officialName: '대한육상연맹',
    officialUrl: 'http://www.kaaf.or.kr/',
    ytQuery: '중학교 체육 육상 이어달리기 배턴터치 크라우칭 스타트 허들'
  },
  {
    id: 'CV-JUMPROPE',
    sportId: 'jumprope',
    category: '기타 스포츠',
    title: '줄넘기 2중뛰기(쌩쌩이) 손목 회전 요령과 음악줄넘기 박자 맞추기',
    duration: '약 4분',
    points: [
      '팔 전체를 크게 벌리지 않고 겨드랑이를 붙인 채 손목 스냅으로 빠르게 돌리는 자세 보기',
      '8박자 단위 음악 카운트에 맞춰 모둠 대형과 스텝을 동시에 전환하는 호흡 익히기'
    ],
    officialName: '대한민국줄넘기협회',
    officialUrl: 'http://www.krf.or.kr/',
    ytQuery: '중학교 체육 줄넘기 2중뛰기 요령 음악줄넘기 기본 스텝'
  },
  {
    id: 'CV-SWIMMING',
    sportId: 'swimming',
    category: '기타 스포츠',
    title: '수영 영법 기초 및 수상 안전 생존수영(잎새뜨기·구명조끼 착용법)',
    duration: '약 5분',
    points: [
      '구명조끼 착용 시 다리 사이 생명줄을 반드시 채워야 조끼가 벗겨지지 않는 이유 확인하기',
      '물에 빠졌을 때 힘을 빼고 턱을 들어 코와 입을 수면 위로 유지하는 잎새뜨기 자세 보기'
    ],
    officialName: '대한수영연맹',
    officialUrl: 'https://www.korswim.co.kr/',
    ytQuery: '학교 생존수영 잎새뜨기 구명조끼 착용법 교육영상'
  },
  {
    id: 'CV-COMBAT',
    sportId: 'judo',
    category: '기타 스포츠',
    title: '유도 · 태권도 매트 안전 낙법(후방·측방낙법)과 2025 유도 점수 체계',
    duration: '약 4분',
    points: [
      '후방낙법 시 뒤통수가 매트에 닿지 않도록 턱을 당겨 배꼽을 바라보며 두 팔로 매트 치기',
      '유도 한판·절반(2개 합산 한판)·유효(2025 부활) 점수의 차이와 예절 숙지하기'
    ],
    officialName: '대한유도회',
    officialUrl: 'https://judo.sports.or.kr/',
    ytQuery: '중학교 체육 유도 후방낙법 측방낙법 안전 자세'
  },
  {
    id: 'CV-ARCHERY',
    sportId: 'archery',
    category: '기타 스포츠',
    title: '양궁 기본 사법 8단계와 사로 안전수칙 · 경계선 점수 판정',
    duration: '약 4분',
    points: [
      '모두 발사를 마치고 수거 신호가 난 뒤에야 표적지로 이동하는 절대 안전 원칙 확인하기',
      '화살대가 두 점수 구역의 경계선에 닿아 있을 때 상위 점수로 인정하는 규칙 살펴보기'
    ],
    officialName: '대한양궁협회',
    officialUrl: 'https://www.archery.or.kr/',
    ytQuery: '양궁 경기 규칙 기본 자세 안전수칙 교육'
  }
];

export function getVideosForSport(sportId, customVideos = []) {
  const custom = (customVideos || []).filter(v => v.sportId === sportId);
  const curated = CURATED_CLASSROOM_VIDEOS.filter(v => v.sportId === sportId);
  return { custom, curated };
}

// ============================================================================
// 칠판 극장 유튜브 모달 (클릭 시에만 youtube-nocookie 로드, 개인정보 안내 표시)
// ============================================================================
export function openYoutubeTheaterModal(video) {
  const overlay = document.getElementById('fullscreenQuizOverlay');
  if (!overlay || !video?.videoId) return;
  overlay.classList.remove('hidden');

  const startParam = video.startSec > 0 ? `&start=${Number(video.startSec)}` : '';
  const embedSrc = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.videoId)}?rel=0&modestbranding=1${startParam}`;
  const watchUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(video.videoId)}${video.startSec > 0 ? `&t=${Number(video.startSec)}s` : ''}`;

  const closeModal = () => {
    overlay.innerHTML = '';
    overlay.classList.add('hidden');
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (e) => {
    if (e.key === 'Escape') closeModal();
  };
  document.addEventListener('keydown', onKey);

  overlay.innerHTML = `
    <div class="flex-between mb-sm">
      <div>
        <span class="pill-badge accent">${mediaEsc(video.category || '수업 영상')}</span>
        <strong style="margin-left:0.5rem;font-size:1.15rem;">${mediaEsc(video.title)}</strong>
      </div>
      <div class="btn-row">
        <a href="${mediaEsc(watchUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="color:#f8fafc;border-color:#475569;">
          <span>유튜브 새 탭으로 열기</span> ${ICONS.external}
        </a>
        <button type="button" class="btn btn-danger btn-sm" id="closeTheaterModalBtn">닫기 (Esc)</button>
      </div>
    </div>

    <div class="theater-frame-wrap">
      <iframe
        src="${embedSrc}"
        title="${mediaEsc(video.title)}"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        allowfullscreen
        referrerpolicy="strict-origin-when-cross-origin"
      ></iframe>
    </div>

    ${video.note ? `
      <div class="panel-card mt-sm" style="background:#0f172a;color:#e2e8f0;border-color:#334155;padding:0.75rem 1rem;">
        <strong>시청 포인트:</strong> ${mediaEsc(video.note)}
      </div>
    ` : ''}
    <p style="font-size:0.8rem;opacity:0.68;margin-top:0.4rem;">
      쿠키 최소화(youtube-nocookie) 모드로 재생됩니다. 게시자가 외부 삽입을 제한한 영상은 우측 상단 [유튜브 새 탭으로 열기]를 눌러 시청하세요.
    </p>
  `;

  overlay.querySelector('#closeTheaterModalBtn').onclick = closeModal;
}

// ============================================================================
// 메인 렌더링: 수업 영상관 · 모션 교본 화면
// ============================================================================
export function renderClassroomMedia(container, { wikiList, customVideos, onAddVideo, onDeleteVideo, initialPreset = 'warmup', filterSportId = 'all' }) {
  stopActiveMedia();

  let currentPreset = initialPreset || 'warmup';
  let currentFilter = filterSportId || 'all';
  let muted = false;

  const renderPage = () => {
    stopActiveMedia();

    const sportNameOf = (sid) => {
      if (sid === 'lab') return '교과 · 안전 · PAPS';
      if (sid === 'general') return '공통';
      return wikiList.find(w => w.id === sid)?.name || sid;
    };

    const filteredCustom = customVideos.filter(v => currentFilter === 'all' || v.sportId === currentFilter);
    const filteredCurated = CURATED_CLASSROOM_VIDEOS.filter(v => {
      if (currentFilter === 'all') return true;
      if (currentFilter === 'lab') return v.sportId === 'lab';
      if (currentFilter === 'newsports') return ['pickleball', 'tchoukball', 'kinball', 'tball', 'flyingdisc', 'floorball'].includes(v.sportId);
      if (currentFilter === 'ball') return ['soccer', 'futsal', 'basketball', 'volleyball', 'badminton', 'tabletennis'].includes(v.sportId);
      if (currentFilter === 'other') return ['track', 'jumprope', 'swimming', 'judo', 'archery'].includes(v.sportId);
      return v.sportId === currentFilter;
    });

    const presetBase = currentPreset.split(':')[0];

    container.innerHTML = `
      <div class="section-header">
        <div>
          <h2>교실 수업 영상 · 모션 교본</h2>
          <p class="muted-text">우천·미세먼지 실내 수업이나 실기 전 규칙 안내에 바로 활용하는 오프라인 모션 시범기와 공식 영상 자료실입니다.</p>
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="mediaMuteToggleBtn">
          ${muted ? '신호음 꺼짐 (켜기)' : '신호음 켜짐 (끄기)'}
        </button>
      </div>

      <!-- 1. 오프라인 즉시 실행 인터랙티브 모션 시범기 -->
      <section class="panel-card mb-md">
        <div class="flex-between mb-sm">
          <div>
            <span class="pill-badge accent">오프라인 내장 시범기</span>
            <h3 class="mt-xs">전자칠판 모션 시범 & 실기 리듬 가이드</h3>
          </div>
          <span class="muted-text" style="font-size:0.82rem;">인터넷 연결 없이 즉시 동작</span>
        </div>

        <div class="chip-row" style="margin-top:0;margin-bottom:0.85rem;">
          <button type="button" class="prompt-chip surface ${presetBase === 'warmup' ? 'active' : ''}" data-preset="warmup">교실 준비운동 · 서킷 따라하기</button>
          <button type="button" class="prompt-chip surface ${presetBase === 'shuttlerun' ? 'active' : ''}" data-preset="shuttlerun">PAPS 왕복오래달리기 페이스메이커</button>
          <button type="button" class="prompt-chip surface ${presetBase === 'cpr' ? 'active' : ''}" data-preset="cpr">심폐소생술 110 BPM 압박 리듬</button>
          <button type="button" class="prompt-chip surface ${presetBase === 'tactics' ? 'active' : ''}" data-preset="tactics:volleyball">구기 로테이션 · 핵심 규칙 모션</button>
        </div>

        <div id="motionSimulatorStage"></div>
      </section>

      <!-- 2. 교사용 수업 영상 플레이리스트 (등록된 유튜브 영상 칠판 극장 재생) -->
      <section class="panel-card mb-md">
        <div class="flex-between">
          <div>
            <h3>우리 반 맞춤 수업 영상 (${customVideos.length}개)</h3>
            <p class="muted-text mt-xs">선생님이 수업에 사용할 유튜브 영상 주소를 등록하면 전자칠판 극장 모드로 깔끔하게 재생됩니다.</p>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="toggleAddVideoFormBtn">+ 수업 영상 등록</button>
        </div>

        <form id="addCustomVideoForm" class="rule-box mt-sm hidden">
          <div class="card-grid cols-2">
            <div class="form-field">
              <label for="cvTitleInput">영상 제목</label>
              <input type="text" id="cvTitleInput" placeholder="예: 배드민턴 하이클리어 타점 슬로모션" required />
            </div>
            <div class="form-field">
              <label for="cvUrlInput">유튜브 주소 (URL)</label>
              <input type="url" id="cvUrlInput" placeholder="https://youtu.be/... 또는 https://www.youtube.com/watch?v=..." required />
            </div>
            <div class="form-field">
              <label for="cvSportSelect">연결 단원 · 종목</label>
              <select id="cvSportSelect">
                <option value="lab">교과 · 안전 · PAPS</option>
                ${wikiList.map(w => `<option value="${w.id}">${mediaEsc(w.name)}</option>`).join('')}
                <option value="general">기타 공통</option>
              </select>
            </div>
            <div class="form-field">
              <label for="cvStartInput">시작 위치(초, 선택)</label>
              <input type="number" id="cvStartInput" min="0" max="36000" value="0" placeholder="0" />
            </div>
          </div>
          <div class="form-field mt-xs">
            <label for="cvNoteInput">학생 시청 전 질문 · 관찰 포인트 (선택)</label>
            <input type="text" id="cvNoteInput" placeholder="예: 라켓을 맞히는 순간 팔꿈치가 펴져 있는지 살펴보세요." />
          </div>
          <div class="btn-row mt-sm">
            <button type="submit" class="btn btn-primary btn-sm">저장하기</button>
            <span id="cvFormError" class="muted-text" style="color:#dc2626;font-size:0.84rem;"></span>
          </div>
        </form>

        ${filteredCustom.length > 0 ? `
          <div class="card-grid cols-3 mt-sm">
            ${filteredCustom.map(v => `
              <article class="feature-card">
                <div class="card-top-row">
                  <span class="tag-chip">${mediaEsc(sportNameOf(v.sportId))}</span>
                  ${v.startSec > 0 ? `<span class="pill-badge">${v.startSec}초부터</span>` : '<span class="pill-badge">유튜브</span>'}
                </div>
                <h4 class="mt-xs">${mediaEsc(v.title)}</h4>
                ${v.note ? `<p class="muted-text mt-xs" style="font-size:0.85rem;">관찰: ${mediaEsc(v.note)}</p>` : ''}
                <div class="btn-row mt-sm">
                  <button type="button" class="btn btn-primary btn-sm" data-play-tv="${mediaEsc(v.id)}">${ICONS.play} <span>칠판 극장 재생</span></button>
                  <button type="button" class="btn btn-outline btn-sm" data-del-tv="${mediaEsc(v.id)}">삭제</button>
                </div>
              </article>
            `).join('')}
          </div>
        ` : `
          <p class="muted-text mt-sm" style="font-size:0.88rem;">아직 등록된 맞춤 영상이 없습니다. [+ 수업 영상 등록] 버튼을 눌러 수업에 쓸 유튜브 주소를 추가해 두세요.</p>
        `}
      </section>

      <!-- 3. 단원·종목별 공식 교육 영상 가이드 & 시청 발문 -->
      <section class="panel-card">
        <div class="flex-between mb-sm">
          <div>
            <h3>단원 · 종목별 추천 교육 영상 가이드</h3>
            <p class="muted-text mt-xs">시청 전 학생들에게 던질 핵심 관찰 질문과 공식 기관 자료실·교육 영상 검색을 바로 연결합니다.</p>
          </div>
        </div>

        <div class="chip-row" style="margin-top:0;margin-bottom:0.9rem;">
          <button type="button" class="prompt-chip surface ${currentFilter === 'all' ? 'active' : ''}" data-vfilter="all">전체 보기</button>
          <button type="button" class="prompt-chip surface ${currentFilter === 'lab' ? 'active' : ''}" data-vfilter="lab">안전 · 응급 · PAPS</button>
          <button type="button" class="prompt-chip surface ${currentFilter === 'ball' ? 'active' : ''}" data-vfilter="ball">구기 스포츠</button>
          <button type="button" class="prompt-chip surface ${currentFilter === 'newsports' ? 'active' : ''}" data-vfilter="newsports">뉴스포츠</button>
          <button type="button" class="prompt-chip surface ${currentFilter === 'other' ? 'active' : ''}" data-vfilter="other">육상 · 수영 · 투기 · 기타</button>
        </div>

        <div class="card-grid cols-2">
          ${filteredCurated.map(cv => `
            <article class="feature-card">
              <div class="card-top-row">
                <span class="pill-badge accent">${mediaEsc(cv.category)}</span>
                <span class="pill-badge">권장 ${mediaEsc(cv.duration)}</span>
              </div>
              <h3 class="mt-xs" style="font-size:1.03rem;">${mediaEsc(cv.title)}</h3>
              <div class="rule-box mt-xs" style="padding:0.65rem 0.8rem;">
                <strong style="font-size:0.82rem;color:var(--brand-primary);">수업 전 관찰 발문</strong>
                <ul class="bullet-list mt-xs" style="font-size:0.86rem;">
                  ${cv.points.map(pt => `<li>${mediaEsc(pt)}</li>`).join('')}
                </ul>
              </div>
              <div class="btn-row mt-sm">
                <a href="https://www.youtube.com/results?search_query=${encodeURIComponent(cv.ytQuery)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">
                  ${ICONS.video} <span>교육 영상 검색 열기</span>
                </a>
                <a href="${mediaEsc(cv.officialUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">
                  <span>${mediaEsc(cv.officialName)}</span> ${ICONS.external}
                </a>
                ${cv.motionPreset ? `<button type="button" class="btn btn-secondary btn-sm" data-jump-preset="${mediaEsc(cv.motionPreset)}">모션 시범 보기</button>` : ''}
              </div>
            </article>
          `).join('')}
        </div>
      </section>
    `;

    container.querySelector('#mediaMuteToggleBtn').onclick = () => {
      muted = !muted;
      container.querySelector('#mediaMuteToggleBtn').textContent = muted ? '신호음 꺼짐 (켜기)' : '신호음 켜짐 (끄기)';
    };

    container.querySelectorAll('[data-preset]').forEach(btn => {
      btn.onclick = () => {
        currentPreset = btn.dataset.preset;
        renderPage();
      };
    });

    container.querySelectorAll('[data-jump-preset]').forEach(btn => {
      btn.onclick = () => {
        currentPreset = btn.dataset.jumpPreset;
        renderPage();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      };
    });

    container.querySelectorAll('[data-vfilter]').forEach(btn => {
      btn.onclick = () => {
        currentFilter = btn.dataset.vfilter;
        renderPage();
      };
    });

    const addForm = container.querySelector('#addCustomVideoForm');
    container.querySelector('#toggleAddVideoFormBtn').onclick = () => {
      addForm.classList.toggle('hidden');
    };

    addForm.onsubmit = (e) => {
      e.preventDefault();
      const title = addForm.querySelector('#cvTitleInput').value.trim();
      const url = addForm.querySelector('#cvUrlInput').value.trim();
      const sportId = addForm.querySelector('#cvSportSelect').value;
      const startSec = Number(addForm.querySelector('#cvStartInput').value) || 0;
      const note = addForm.querySelector('#cvNoteInput').value.trim();
      const sanitized = sanitizeTeacherVideo({ title, url, sportId, startSec, note });
      if (!sanitized) {
        addForm.querySelector('#cvFormError').textContent = '유효한 유튜브 주소(watch?v=... 또는 youtu.be/...)와 제목을 입력해 주세요.';
        return;
      }
      onAddVideo(sanitized);
      renderPage();
    };

    container.querySelectorAll('[data-play-tv]').forEach(btn => {
      btn.onclick = () => {
        const target = customVideos.find(v => v.id === btn.dataset.playTv);
        if (target) openYoutubeTheaterModal(target);
      };
    });

    container.querySelectorAll('[data-del-tv]').forEach(btn => {
      btn.onclick = () => {
        onDeleteVideo(btn.dataset.delTv);
        renderPage();
      };
    });

    const simStage = container.querySelector('#motionSimulatorStage');
    if (presetBase === 'warmup') mountWarmupSimulator(simStage, () => muted);
    else if (presetBase === 'shuttlerun') mountShuttleRunSimulator(simStage, () => muted);
    else if (presetBase === 'cpr') mountCprSimulator(simStage, () => muted);
    else mountTacticsMotionSimulator(simStage, currentPreset.split(':')[1] || 'volleyball');
  };

  renderPage();
}

// ============================================================================
// 모션 시범기 1: 교실 준비운동 · 서킷 루틴 따라 하기 (6단계 관절 모션)
// ============================================================================
function mountWarmupSimulator(stage, isMuted) {
  const STEPS = [
    { name: '1단계 · 어깨 · 팔 크게 원 그리기', sec: 20, cue: '양발을 어깨너비로 벌리고 팔꿈치를 편 채 앞에서 뒤로 크게 원을 그리며 견갑골을 풀어 줍니다.', mode: 'armCircle' },
    { name: '2단계 · 몸통 좌우 회전 스트레칭', sec: 20, cue: '골반은 정면을 유지하고 상체와 팔을 좌우로 부드럽게 비틀어 척추와 옆구리 긴장을 완화합니다.', mode: 'twist' },
    { name: '3단계 · 맨몸 스쿼트 (하체 예열)', sec: 25, cue: '무릎이 발끝 방향과 일치하도록 엉덩이를 뒤로 빼며 허벅지가 지면과 수평에 가깝게 앉았다 일어납니다.', mode: 'squat' },
    { name: '4단계 · 제자리 무릎 높이 들기', sec: 25, cue: '상체를 세우고 양팔을 앞뒤로 경쾌하게 흔들며 무릎을 골반 높이까지 가볍게 들어 심박수를 올립니다.', mode: 'highKnee' },
    { name: '5단계 · 팔벌려뛰기 (전신 협응)', sec: 25, cue: '앞꿈치로 사뿐히 착지해 층간 소음과 무릎 충격을 줄이면서 팔과 다리를 리듬감 있게 벌렸다 모읍니다.', mode: 'jumpingJack' },
    { name: '6단계 · 심호흡 및 발목·손목 정리', sec: 20, cue: '코로 깊게 들이마시며 두 팔을 머리 위로 올리고 입으로 길게 내쉬며 호흡을 안정시킵니다.', mode: 'breathe' }
  ];

  let stepIdx = 0;
  let running = true;
  let leftSec = STEPS[0].sec;
  let endAt = Date.now() + leftSec * 1000;

  stage.innerHTML = `
    <div class="motion-sim-grid">
      <div class="motion-canvas-box">
        <canvas id="warmupCanvas" width="520" height="270"></canvas>
      </div>
      <div class="motion-info-box">
        <span class="pill-badge" id="wuStepBadge">${STEPS[0].name}</span>
        <div class="motion-big-timer mt-xs" id="wuTimerText">${leftSec}초</div>
        <p class="mt-xs" id="wuCueText" style="line-height:1.55;">${STEPS[0].cue}</p>
        <div class="btn-row mt-md">
          <button type="button" class="btn btn-primary btn-sm" id="wuPlayPauseBtn">일시정지</button>
          <button type="button" class="btn btn-outline btn-sm" id="wuPrevBtn">이전 동작</button>
          <button type="button" class="btn btn-outline btn-sm" id="wuNextBtn">다음 동작</button>
        </div>
      </div>
    </div>
  `;

  const canvas = stage.querySelector('#warmupCanvas');
  const ctx = canvas.getContext('2d');
  const updateLabels = () => {
    const s = STEPS[stepIdx];
    stage.querySelector('#wuStepBadge').textContent = `${s.name} (${stepIdx + 1}/${STEPS.length})`;
    stage.querySelector('#wuCueText').textContent = s.cue;
    stage.querySelector('#wuTimerText').textContent = `${leftSec}초`;
    stage.querySelector('#wuPlayPauseBtn').textContent = running ? '일시정지' : '이어하기';
  };

  const goToStep = (nextIdx) => {
    stepIdx = (nextIdx + STEPS.length) % STEPS.length;
    leftSec = STEPS[stepIdx].sec;
    endAt = Date.now() + leftSec * 1000;
    playMediaBeep(740, 0.14, 'triangle', isMuted());
    updateLabels();
  };

  stage.querySelector('#wuPlayPauseBtn').onclick = () => {
    if (running) {
      leftSec = Math.max(1, Math.ceil((endAt - Date.now()) / 1000));
      running = false;
    } else {
      running = true;
      endAt = Date.now() + leftSec * 1000;
    }
    updateLabels();
  };
  stage.querySelector('#wuPrevBtn').onclick = () => goToStep(stepIdx - 1);
  stage.querySelector('#wuNextBtn').onclick = () => goToStep(stepIdx + 1);

  activeMediaTimer = setInterval(() => {
    if (!stage.isConnected) { stopActiveMedia(); return; }
    if (!running) return;
    const rem = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
    if (rem !== leftSec) {
      leftSec = rem;
      if (leftSec <= 3 && leftSec > 0) playMediaBeep(660, 0.08, 'sine', isMuted());
      const tEl = stage.querySelector('#wuTimerText');
      if (tEl) tEl.textContent = `${leftSec}초`;
    }
    if (leftSec <= 0) {
      goToStep(stepIdx + 1);
    }
  }, 200);

  const drawFrame = (now) => {
    if (!stage.isConnected) return;
    const t = (running ? now : 0) * 0.004;
    const mode = STEPS[stepIdx].mode;

    ctx.clearRect(0, 0, 520, 270);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 520, 270);
    // 바닥 매트
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 224, 520, 46);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(140, 222, 240, 6);

    const cx = 260;
    let hipY = 148;
    let shoulderY = 92;
    let headY = 66;
    let lHand = [cx - 46, 132], rHand = [cx + 46, 132];
    let lFoot = [cx - 26, 220], rFoot = [cx + 26, 220];
    let lKnee = [cx - 24, 184], rKnee = [cx + 24, 184];

    if (mode === 'armCircle') {
      const ang = t * 1.4;
      lHand = [cx - 18 - Math.cos(ang) * 44, shoulderY + Math.sin(ang) * 44];
      rHand = [cx + 18 + Math.cos(ang) * 44, shoulderY + Math.sin(ang) * 44];
    } else if (mode === 'twist') {
      const sw = Math.sin(t * 1.2) * 38;
      lHand = [cx + sw - 28, shoulderY + 14];
      rHand = [cx + sw + 28, shoulderY + 14];
    } else if (mode === 'squat') {
      const dip = (Math.sin(t * 1.1) + 1) * 0.5; // 0 ~ 1
      hipY = 144 + dip * 36;
      shoulderY = 92 + dip * 32;
      headY = 66 + dip * 32;
      lKnee = [cx - 36, 184 + dip * 6];
      rKnee = [cx + 36, 184 + dip * 6];
      lFoot = [cx - 32, 220];
      rFoot = [cx + 32, 220];
      lHand = [cx - 38, shoulderY + 6 - dip * 14];
      rHand = [cx + 38, shoulderY + 6 - dip * 14];
    } else if (mode === 'highKnee') {
      const phase = Math.sin(t * 2.6);
      const liftL = Math.max(0, phase) * 38;
      const liftR = Math.max(0, -phase) * 38;
      lKnee = [cx - 22, 184 - liftL];
      lFoot = [cx - 22, 220 - liftL * 0.85];
      rKnee = [cx + 22, 184 - liftR];
      rFoot = [cx + 22, 220 - liftR * 0.85];
      lHand = [cx - 34, 118 + phase * 18];
      rHand = [cx + 34, 118 - phase * 18];
    } else if (mode === 'jumpingJack') {
      const open = (Math.sin(t * 2.2) + 1) * 0.5;
      const bounce = open * 10;
      hipY -= bounce; shoulderY -= bounce; headY -= bounce;
      const spread = 14 + open * 34;
      lFoot = [cx - spread, 220 - bounce * 0.5];
      rFoot = [cx + spread, 220 - bounce * 0.5];
      lKnee = [cx - spread * 0.7, 184 - bounce * 0.7];
      rKnee = [cx + spread * 0.7, 184 - bounce * 0.7];
      lHand = [cx - 46 + open * 24, shoulderY + 34 - open * 74];
      rHand = [cx + 46 - open * 24, shoulderY + 34 - open * 74];
    } else if (mode === 'breathe') {
      const br = (Math.sin(t * 0.75) + 1) * 0.5;
      lHand = [cx - 42, shoulderY + 36 - br * 62];
      rHand = [cx + 42, shoulderY + 36 - br * 62];
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, 120, 46 + br * 22, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 스틱 캐릭터 렌더링
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 7;
    // 다리
    ctx.beginPath(); ctx.moveTo(cx - 8, hipY); ctx.lineTo(lKnee[0], lKnee[1]); ctx.lineTo(lFoot[0], lFoot[1]); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 8, hipY); ctx.lineTo(rKnee[0], rKnee[1]); ctx.lineTo(rFoot[0], rFoot[1]); ctx.stroke();
    // 몸통
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(cx, shoulderY); ctx.lineTo(cx, hipY); ctx.stroke();
    // 팔
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 6.5;
    ctx.beginPath(); ctx.moveTo(cx - 14, shoulderY + 4); ctx.lineTo(lHand[0], lHand[1]); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 14, shoulderY + 4); ctx.lineTo(rHand[0], rHand[1]); ctx.stroke();
    // 머리
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(cx, headY, 16, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 12px sans-serif';
    ctx.fillText('전자칠판 모션 가이드 · 동작 속도에 맞춰 호흡하세요', 18, 26);

    activeMediaRaf = requestAnimationFrame(drawFrame);
  };
  activeMediaRaf = requestAnimationFrame(drawFrame);
}

// ============================================================================
// 모션 시범기 2: PAPS 20m 왕복오래달리기 공식 단계별 신호음 시뮬레이터
// ============================================================================
function mountShuttleRunSimulator(stage, isMuted) {
  // 20m 왕복오래달리기 표준 단계별 속도 및 1회 왕복 제한 시간(초)
  const LEVELS = [
    { lv: 1, kmh: 8.5, secPerLap: 9.0, lapsInLv: 7 },
    { lv: 2, kmh: 9.0, secPerLap: 8.0, lapsInLv: 8 },
    { lv: 3, kmh: 9.5, secPerLap: 7.58, lapsInLv: 8 },
    { lv: 4, kmh: 10.0, secPerLap: 7.2, lapsInLv: 9 },
    { lv: 5, kmh: 10.5, secPerLap: 6.86, lapsInLv: 9 },
    { lv: 6, kmh: 11.0, secPerLap: 6.55, lapsInLv: 10 },
    { lv: 7, kmh: 11.5, secPerLap: 6.26, lapsInLv: 10 },
    { lv: 8, kmh: 12.0, secPerLap: 6.0, lapsInLv: 11 }
  ];

  let lvIdx = 0;
  let lapInLv = 1;
  let totalLaps = 0;
  let dir = 1; // 1: A->B, -1: B->A
  let running = false;
  let lapStartAt = 0;

  stage.innerHTML = `
    <div class="motion-sim-grid">
      <div class="motion-canvas-box">
        <canvas id="shuttleCanvas" width="520" height="250"></canvas>
      </div>
      <div class="motion-info-box">
        <div class="flex-between">
          <span class="pill-badge accent" id="srLevelBadge">1단계 (8.5 km/h)</span>
          <span class="pill-badge" id="srLapBadge">누적 0회</span>
        </div>
        <div class="motion-big-timer mt-xs" id="srPaceText">1회당 9.00초</div>
        <p class="muted-text mt-xs" style="font-size:0.86rem;">
          초반 1~2단계에서 너무 빨리 뛰어 먼저 도착하면 체력이 급격히 소모됩니다. 화면 속 주자와 같은 일정한 속도로 신호음에 맞춰 발을 짚는 연습을 해 보세요.
        </p>
        <div class="form-field mt-xs">
          <label for="srStartLvSelect">연습 시작 단계 선택</label>
          <select id="srStartLvSelect">
            ${LEVELS.map((l, i) => `<option value="${i}">${l.lv}단계 · ${l.kmh} km/h (1회 ${l.secPerLap}초)</option>`).join('')}
          </select>
        </div>
        <div class="btn-row mt-sm">
          <button type="button" class="btn btn-primary btn-sm" id="srToggleBtn">출발 신호음 시작</button>
          <button type="button" class="btn btn-outline btn-sm" id="srResetBtn">초기화</button>
        </div>
      </div>
    </div>
  `;

  const canvas = stage.querySelector('#shuttleCanvas');
  const ctx = canvas.getContext('2d');
  const lvSelect = stage.querySelector('#srStartLvSelect');

  const syncInfo = () => {
    const cur = LEVELS[lvIdx];
    stage.querySelector('#srLevelBadge').textContent = `${cur.lv}단계 (${cur.kmh} km/h)`;
    stage.querySelector('#srLapBadge').textContent = `누적 ${totalLaps}회`;
    stage.querySelector('#srPaceText').textContent = `1회당 ${cur.secPerLap.toFixed(2)}초`;
    stage.querySelector('#srToggleBtn').textContent = running ? '일시정지' : '출발 신호음 시작';
  };

  lvSelect.onchange = () => {
    running = false;
    lvIdx = Number(lvSelect.value);
    lapInLv = 1;
    totalLaps = 0;
    dir = 1;
    syncInfo();
  };

  stage.querySelector('#srToggleBtn').onclick = () => {
    if (!running) {
      running = true;
      lapStartAt = performance.now();
      playMediaBeep(920, 0.22, 'square', isMuted());
    } else {
      running = false;
    }
    syncInfo();
  };

  stage.querySelector('#srResetBtn').onclick = () => {
    running = false;
    lvIdx = Number(lvSelect.value);
    lapInLv = 1;
    totalLaps = 0;
    dir = 1;
    syncInfo();
  };

  const drawShuttle = (now) => {
    if (!stage.isConnected) return;
    const cur = LEVELS[lvIdx];
    let progress = 0;

    if (running) {
      const elapsed = (now - lapStartAt) / 1000;
      if (elapsed >= cur.secPerLap) {
        totalLaps++;
        dir *= -1;
        lapInLv++;
        if (lapInLv > cur.lapsInLv && lvIdx + 1 < LEVELS.length) {
          lvIdx++;
          lapInLv = 1;
          playMediaBeep(1180, 0.28, 'sawtooth', isMuted()); // 단계 상승 알림음
        } else {
          playMediaBeep(880, 0.18, 'square', isMuted()); // 왕복 도착 신호음
        }
        lapStartAt = now;
        syncInfo();
        progress = 0;
      } else {
        progress = elapsed / cur.secPerLap;
      }
    }

    ctx.clearRect(0, 0, 520, 250);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 520, 250);

    // 트랙 레인
    ctx.fillStyle = '#9a3412';
    ctx.fillRect(46, 118, 428, 76);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(68, 110); ctx.lineTo(68, 202);
    ctx.moveTo(452, 110); ctx.lineTo(452, 202);
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.font = '700 13px sans-serif';
    ctx.fillText('A 라인 (0m)', 38, 100);
    ctx.fillText('B 라인 (20m)', 410, 100);

    const x = dir === 1 ? 68 + progress * (452 - 68) : 452 - progress * (452 - 68);
    // 주자 마커
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.arc(x, 156, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(dir === 1 ? '→' : '←', x, 160);
    ctx.textAlign = 'left';

    // 상단 타이밍 게이지 바
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(68, 42, 384, 18);
    ctx.fillStyle = progress > 0.85 ? '#f59e0b' : '#22c55e';
    ctx.fillRect(68, 42, 384 * progress, 18);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 12px sans-serif';
    ctx.fillText(running ? `남은 시간 ${(cur.secPerLap * (1 - progress)).toFixed(1)}초 안에 반대편 선을 밟으세요` : '시작 버튼을 누르면 실제 PAPS 신호음 간격으로 주자가 출발합니다', 68, 32);

    activeMediaRaf = requestAnimationFrame(drawShuttle);
  };
  activeMediaRaf = requestAnimationFrame(drawShuttle);
}

// ============================================================================
// 모션 시범기 3: 심폐소생술(CPR) 110 BPM 압박 리듬 & AED 시범기
// ============================================================================
function mountCprSimulator(stage, isMuted) {
  let running = false;
  let count = 0;
  const intervalMs = Math.round(60000 / 110); // 110 BPM (약 545ms)
  let lastBeatAt = performance.now();

  stage.innerHTML = `
    <div class="motion-sim-grid">
      <div class="motion-canvas-box">
        <canvas id="cprCanvas" width="520" height="250"></canvas>
      </div>
      <div class="motion-info-box">
        <span class="pill-badge accent">권장 속도 100~120회/분 (110 BPM)</span>
        <div class="motion-big-timer mt-xs" id="cprCountText">압박 0 / 30회</div>
        <p class="muted-text mt-xs" style="font-size:0.86rem;">
          양손 깍지를 끼고 팔꿈치를 곧게 편 채 체중을 실어 가슴뼈 아래쪽 절반을 <strong>5~6cm 깊이</strong>로 수직 압박하고, 압박 후에는 가슴이 원래 높이로 완전히 올라오게 이완합니다.
        </p>
        <div class="btn-row mt-sm">
          <button type="button" class="btn btn-primary btn-sm" id="cprToggleBtn">110 BPM 박자음 시작</button>
          <button type="button" class="btn btn-outline btn-sm" id="cprResetBtn">카운트 초기화</button>
        </div>
      </div>
    </div>
  `;

  const canvas = stage.querySelector('#cprCanvas');
  const ctx = canvas.getContext('2d');

  stage.querySelector('#cprToggleBtn').onclick = () => {
    running = !running;
    if (running) {
      lastBeatAt = performance.now();
      playMediaBeep(780, 0.07, 'triangle', isMuted());
    }
    stage.querySelector('#cprToggleBtn').textContent = running ? '박자음 일시정지' : '110 BPM 박자음 시작';
  };

  stage.querySelector('#cprResetBtn').onclick = () => {
    running = false;
    count = 0;
    stage.querySelector('#cprCountText').textContent = '압박 0 / 30회';
    stage.querySelector('#cprToggleBtn').textContent = '110 BPM 박자음 시작';
  };

  const drawCpr = (now) => {
    if (!stage.isConnected) return;
    let phase = 0;
    if (running) {
      const diff = now - lastBeatAt;
      if (diff >= intervalMs) {
        lastBeatAt = now - (diff % intervalMs);
        count = (count % 30) + 1;
        playMediaBeep(count === 30 ? 1040 : 780, 0.07, 'triangle', isMuted());
        const cEl = stage.querySelector('#cprCountText');
        if (cEl) cEl.textContent = `압박 ${count} / 30회`;
      }
      phase = Math.sin(((now - lastBeatAt) / intervalMs) * Math.PI); // 0 -> 1 -> 0
    }

    const pressPx = phase * 26; // 5~6cm 깊이 시각화

    ctx.clearRect(0, 0, 520, 250);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 520, 250);

    // 좌측: 가슴압박 단면 시뮬레이션
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(24, 198, 250, 26);
    // 환자 흉곽
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(54, 138 + pressPx, 190, 60 - pressPx, 18);
    ctx.fill();
    // 기준선 (원래 가슴 높이 vs 5~6cm 목표선)
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = '#94a3b8';
    ctx.beginPath(); ctx.moveTo(42, 138); ctx.lineTo(260, 138); ctx.stroke();
    ctx.strokeStyle = '#22c55e';
    ctx.beginPath(); ctx.moveTo(42, 164); ctx.lineTo(260, 164); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#22c55e';
    ctx.font = '600 11px sans-serif';
    ctx.fillText('5~6cm 압박 목표선', 44, 180);

    // 구조자 수직 팔
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(132, 46 + pressPx * 0.6); ctx.lineTo(149, 136 + pressPx);
    ctx.moveTo(166, 46 + pressPx * 0.6); ctx.lineTo(149, 136 + pressPx);
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 12px sans-serif';
    ctx.fillText('팔꿈치 수직 고정 (90°)', 88, 34);

    // 우측: AED 패드 부착 위치 안내 도식
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.strokeRect(302, 26, 194, 198);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 12px sans-serif';
    ctx.fillText('AED 패드 부착 위치 2곳', 332, 48);
    // 상체 윤곽
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(399, 76, 16, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeRect(354, 98, 90, 104);
    // 패드 1 (우측 쇄골 아래 - 화면상 좌측 상단)
    ctx.fillStyle = '#f97316';
    ctx.fillRect(362, 108, 24, 30);
    // 패드 2 (좌측 젖꼭지 아래 겨드랑이선 - 화면상 우측 하단)
    ctx.fillRect(416, 152, 24, 30);
    ctx.fillStyle = '#fde047';
    ctx.font = '600 10.5px sans-serif';
    ctx.fillText('① 우측 쇄골 아래', 312, 214);
    ctx.fillText('② 좌측 옆구리 아래', 404, 214);

    activeMediaRaf = requestAnimationFrame(drawCpr);
  };
  activeMediaRaf = requestAnimationFrame(drawCpr);
}

// ============================================================================
// 모션 시범기 4: 움직이는 구기 핵심 규칙 · 로테이션 보드
// ============================================================================
function mountTacticsMotionSimulator(stage, initialSub = 'volleyball') {
  let sub = initialSub;
  let stepProgress = 0;

  stage.innerHTML = `
    <div>
      <div class="chip-row" style="margin-top:0;margin-bottom:0.65rem;">
        <button type="button" class="pill-badge ${sub === 'volleyball' ? 'accent' : ''}" style="cursor:pointer;" data-tacsub="volleyball">배구 6인 시계방향 로테이션</button>
        <button type="button" class="pill-badge ${sub === 'pickleball' ? 'accent' : ''}" style="cursor:pointer;" data-tacsub="pickleball">피클볼 투 바운드 룰 (1~4구)</button>
        <button type="button" class="pill-badge ${sub === 'offside' ? 'accent' : ''}" style="cursor:pointer;" data-tacsub="offside">축구 온사이드 침투 vs 오프사이드</button>
        <button type="button" class="pill-badge ${sub === 'picknroll' ? 'accent' : ''}" style="cursor:pointer;" data-tacsub="picknroll">농구 2대2 픽앤롤 전술</button>
      </div>
      <div class="motion-canvas-box">
        <canvas id="tacMotionCanvas" width="640" height="250"></canvas>
      </div>
      <p class="muted-text mt-xs" id="tacMotionDesc" style="font-size:0.88rem;"></p>
    </div>
  `;

  stage.querySelectorAll('[data-tacsub]').forEach(btn => {
    btn.onclick = () => {
      stopActiveMedia();
      mountTacticsMotionSimulator(stage, btn.dataset.tacsub);
    };
  });

  const canvas = stage.querySelector('#tacMotionCanvas');
  const ctx = canvas.getContext('2d');
  const descEl = stage.querySelector('#tacMotionDesc');

  const DESCS = {
    volleyball: '리시브 팀이 랠리에서 이겨 서브권을 가져오면(사이드아웃), 6명의 선수가 시계방향(2번→1번 서버 자리)으로 한 자리씩 이동합니다.',
    pickleball: '1구(서브) → 2구(리턴 바운드 필수) → 3구(서버팀 바운드 필수)까지는 반드시 땅에 튀긴 뒤 쳐야 하며, 4구부터 노바운드 발리가 가능합니다(키친 구역 안 발리는 계속 금지).',
    offside: '위쪽 공격수(초록)는 패스 순간 최종 수비수보다 뒤에서 출발해 온사이드이고, 아래쪽 공격수(빨강)는 패스 순간 이미 수비수보다 앞에 서 있어 오프사이드입니다.',
    picknroll: '스크리너(5번)가 드리블러(1번)의 수비수를 정지 스크린(Pick)으로 막아준 뒤, 곧바로 골밑 빈 공간으로 돌아 들어가(Roll) 패스를 받습니다.'
  };
  descEl.textContent = DESCS[sub] || DESCS.volleyball;

  const lerp = (a, b, t) => a + (b - a) * t;

  const drawTac = (now) => {
    if (!stage.isConnected) return;
    stepProgress = ((now * 0.00035) % 1);

    ctx.clearRect(0, 0, 640, 250);

    if (sub === 'volleyball') {
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(0, 0, 640, 250);
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(140, 22, 360, 206);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.strokeRect(140, 22, 360, 206);
      // 상단 네트 & 어택라인
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(130, 26); ctx.lineTo(510, 26); ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(140, 96); ctx.lineTo(500, 96); ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.font = '700 12px sans-serif';
      ctx.fillText('네트 방향 (전위 4 · 3 · 2번)', 245, 16);

      // 배구 포지션 좌표 (4좌전, 3중전, 2우전, 1우후, 6중후, 5좌후) -> 시계방향 이동
      const slots = [
        [205, 64],  // 4번
        [320, 64],  // 3번
        [435, 64],  // 2번
        [435, 174], // 1번 (서브 위치)
        [320, 174], // 6번
        [205, 174]  // 5번
      ];
      const ease = Math.min(1, stepProgress * 1.6);
      slots.forEach((from, i) => {
        const to = slots[(i + 1) % 6];
        const px = lerp(from[0], to[0], ease);
        const py = lerp(from[1], to[1], ease);
        ctx.fillStyle = i === 2 ? '#fde047' : '#ffffff';
        ctx.beginPath(); ctx.arc(px, py, 16, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.font = '700 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`P${i + 1}`, px, py + 4);
      });
      ctx.textAlign = 'left';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText('노란색 선수(2번→1번)가 후위 오른쪽으로 내려와 다음 서브를 넣습니다', 14, 242);
    } else if (sub === 'pickleball') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 640, 250);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(80, 28, 480, 184);
      // 양쪽 키친(논발리존)
      ctx.fillStyle = '#0369a1';
      ctx.fillRect(262, 28, 116, 184);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(80, 28, 480, 184);
      ctx.beginPath();
      ctx.moveTo(320, 22); ctx.lineTo(320, 218); // 네트
      ctx.moveTo(262, 28); ctx.lineTo(262, 212);
      ctx.moveTo(378, 28); ctx.lineTo(378, 212);
      ctx.stroke();

      ctx.fillStyle = '#fde047';
      ctx.font = '700 11px sans-serif';
      ctx.fillText('키친 (발리 금지)', 276, 124);

      // 4단계 랠리 애니메이션
      const stageIdx = Math.floor(stepProgress * 4); // 0,1,2,3
      const localT = (stepProgress * 4) % 1;
      const rally = [
        { from: [96, 178], bounce: [430, 68], to: [534, 64], label: '1구 대각선 언더핸드 서브 (바운드)' },
        { from: [534, 64], bounce: [170, 152], to: [104, 160], label: '2구 서브 리턴 (바운드 후 타격 필수)' },
        { from: [104, 160], bounce: [445, 148], to: [520, 150], label: '3구 서버팀 타구 (바운드 후 타격 필수)' },
        { from: [520, 150], bounce: null, to: [236, 94], label: '4구부터 키친 밖에서 노바운드 발리 허용' }
      ][stageIdx];

      let bx, by;
      if (rally.bounce) {
        if (localT < 0.6) {
          bx = lerp(rally.from[0], rally.bounce[0], localT / 0.6);
          by = lerp(rally.from[1], rally.bounce[1], localT / 0.6);
        } else {
          bx = lerp(rally.bounce[0], rally.to[0], (localT - 0.6) / 0.4);
          by = lerp(rally.bounce[1], rally.to[1], (localT - 0.6) / 0.4);
          ctx.strokeStyle = '#fde047';
          ctx.beginPath(); ctx.arc(rally.bounce[0], rally.bounce[1], 10, 0, Math.PI * 2); ctx.stroke();
        }
      } else {
        bx = lerp(rally.from[0], rally.to[0], localT);
        by = lerp(rally.from[1], rally.to[1], localT);
      }

      ctx.fillStyle = '#bef264';
      ctx.beginPath(); ctx.arc(bx, by, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 13px sans-serif';
      ctx.fillText(rally.label, 80, 234);
    } else if (sub === 'offside') {
      ctx.fillStyle = '#14532d';
      ctx.fillRect(0, 0, 640, 250);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(24, 18, 592, 214);
      // 골키퍼 + 최종 수비수 오프사이드 기준선 (x=420)
      const defX = 420;
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = '#fde047';
      ctx.beginPath(); ctx.moveTo(defX, 18); ctx.lineTo(defX, 232); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#fde047';
      ctx.font = '700 11px sans-serif';
      ctx.fillText('두 번째 최종 수비수 기준선', defX - 68, 36);

      // 수비수 2명 + 골키퍼
      [[592, 125], [defX, 82], [defX, 172]].forEach(([dx, dy], i) => {
        ctx.fillStyle = i === 0 ? '#facc15' : '#60a5fa';
        ctx.beginPath(); ctx.arc(dx, dy, 12, 0, Math.PI * 2); ctx.fill();
      });

      // 패스 순간 (t=0.25에 발에서 공 출발)
      const passMoment = 0.25;
      const afterPass = Math.max(0, (stepProgress - passMoment) / (1 - passMoment));
      // 패서
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(170, 125, 12, 0, Math.PI * 2); ctx.fill();

      // 위쪽 공격수: 패스 순간 x=395(뒤) -> 이후 침투(온사이드!)
      const onsideX = stepProgress < passMoment ? lerp(355, 395, stepProgress / passMoment) : lerp(395, 515, afterPass);
      ctx.fillStyle = '#22c55e';
      ctx.beginPath(); ctx.arc(onsideX, 74, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#dcfce7';
      ctx.fillText('온사이드 (패스 후 돌파)', onsideX - 48, 54);

      // 아래쪽 공격수: 패스 순간 이미 x=468(앞) -> 오프사이드!
      const offsideX = lerp(462, 515, afterPass);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(offsideX, 186, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fecaca';
      ctx.fillText('오프사이드 (패스 전 월선)', offsideX - 54, 214);

      // 공 이동 (온사이드 선수에게 연결)
      const ballX = stepProgress < passMoment ? 184 : lerp(184, 510, afterPass);
      const ballY = stepProgress < passMoment ? 125 : lerp(125, 74, afterPass);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(ballX, ballY, 7, 0, Math.PI * 2); ctx.fill();
    } else {
      // 농구 2대2 픽앤롤
      ctx.fillStyle = '#7c2d12';
      ctx.fillRect(0, 0, 640, 250);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(120, 18, 400, 214);
      ctx.beginPath(); ctx.arc(320, 42, 11, 0, Math.PI * 2); ctx.stroke(); // 림

      // 0~0.4: 5번이 올라와 스크린(Pick), 0.4~1.0: 1번 돌파 + 5번 골밑 롤인(Roll) & 패스
      const p1 = Math.min(1, stepProgress / 0.4);
      const p2 = Math.max(0, (stepProgress - 0.4) / 0.6);

      const guardX = lerp(250, 378, p2);
      const guardY = lerp(186, 128, p2);
      const screenerX = stepProgress < 0.4 ? lerp(360, 286, p1) : lerp(286, 316, p2);
      const screenerY = stepProgress < 0.4 ? lerp(126, 168, p1) : lerp(168, 68, p2);

      // 수비수 (스크린에 걸림)
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath(); ctx.arc(lerp(262, 282, p1), 164, 12, 0, Math.PI * 2); ctx.fill();

      // 공격 1번 & 5번
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.arc(guardX, guardY, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(screenerX, screenerY, 14, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.font = '700 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('1번', guardX, guardY + 4);
      ctx.fillText('5번', screenerX, screenerY + 4);
      ctx.textAlign = 'left';

      // 패스 공
      const bx = p2 > 0.65 ? lerp(guardX, screenerX, (p2 - 0.65) / 0.35) : guardX + 10;
      const by = p2 > 0.65 ? lerp(guardY, screenerY, (p2 - 0.65) / 0.35) : guardY - 6;
      ctx.fillStyle = '#fb923c';
      ctx.beginPath(); ctx.arc(bx, by, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffedd5';
      ctx.font = '700 12px sans-serif';
      ctx.fillText(stepProgress < 0.4 ? '1단계: 5번 선수가 발을 고정해 정지 스크린(Pick) 설치' : '2단계: 수비가 걸린 사이 골밑으로 회전 침투(Roll) 후 패스 연결', 132, 222);
    }

    activeMediaRaf = requestAnimationFrame(drawTac);
  };
  activeMediaRaf = requestAnimationFrame(drawTac);
}
