/**
 * ============================================================================
 * [교사용 상단 설정 영역] PE AI — SPORTS TALK 환경 설정
 * ============================================================================
 * 선생님께서 매 학기 수업 종목이나 기본 점수 배점, 공지 문구 등을 수정하실 때는
 * 아래 CONFIG 객체의 값만 변경하시면 전체 앱에 즉시 반영됩니다.
 * (웹 화면의 [교사 모드]에서도 코드 수정 없이 변경 및 JSON 백업이 가능합니다.)
 * ============================================================================
 */

export const TEACHER_CONFIG = {
  // 1. 서비스 기본 정보
  projectName: 'PE AI',
  serviceName: 'SPORTS TALK',
  slogan: '스포츠를 배우고 즐기는 새로운 방법',
  version: '1.7.2',
  lastVerifiedDate: '2026-12-10',
  publicDeployUrl: 'https://dlghqls102-blip.github.io/pe-ai-sports-talk/',
  shortMainUrl: 'https://v.gd/petalk',

  // 2. 이번 학기 중점 수업 종목 ID (홈 화면 상단 '이번 주 체육 수업 종목'에 우선 노출)
  // 사용 가능 ID 예시: 'soccer', 'basketball', 'volleyball', 'badminton', 'pickleball', 'tchoukball', 'kinball', 'tball', 'flyingdisc', 'jumprope', 'track'
  featuredClassSports: ['soccer', 'basketball', 'volleyball', 'pickleball', 'badminton', 'tchoukball'],

  // 3. 학급/수업 안내 배너 문구 (비워두면 기본 슬로건 표시)
  classNotice: '수행평가 전 종목별 공인 규칙과 학교 수업 변형 규칙·안전수칙을 확인하세요.',

  // 4. 퀴즈 점수 및 게임 배점 설정
  quizScoring: {
    basePointsEasy: 10,       // 쉬움 기본 배점
    basePointsMedium: 15,     // 보통 기본 배점
    basePointsHard: 20,       // 어려움 기본 배점
    streakBonusPerHit: 3,     // 연속 정답 시 추가 보너스 점수
    maxStreakBonus: 15,       // 최대 연속 정답 보너스 상한
    timeLimitSeconds: 20      // 시간 제한 모드 문항당 제한 시간(초)
  },

  // 5. 검색 엔진 임계값 설정 (0~100 기준)
  searchConfig: {
    minConfidenceScore: 22,   // 이 점수 미만이면 억지 답변을 하지 않고 관련 질문/공식 자료 안내
    highConfidenceScore: 55,  // 높은 정확도 배지 기준
    maxRelatedResults: 4      // 함께 추천할 연관 질문 수
  },

  // 6. 로컬 저장소 키 (기존 HOBIN DESK 등 타 프로젝트와 충돌 방지를 위해 전용 네임스페이스 사용)
  storageKeys: {
    theme: 'pe_ai_sportstalk_v1_theme',
    whiteboard: 'pe_ai_sportstalk_v1_whiteboard',
    chatHistory: 'pe_ai_sportstalk_v1_chat_history',
    quizHistory: 'pe_ai_sportstalk_v1_quiz_history',
    wrongNote: 'pe_ai_sportstalk_v1_wrong_note',
    studyProgress: 'pe_ai_sportstalk_v1_study_progress',
    teacherCustomQA: 'pe_ai_sportstalk_v1_teacher_qa',
    teacherCustomQuiz: 'pe_ai_sportstalk_v1_teacher_quiz',
    teacherCustomVideos: 'pe_ai_sportstalk_v1_teacher_videos',
    teacherSettings: 'pe_ai_sportstalk_v1_teacher_settings'
  }
};
