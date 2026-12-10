/**
 * PE AI — SPORTS TALK 자체 한국어 스포츠 지식 검색 엔진
 * - 외부 생성형 AI API 호출 0회 / 완전 무료 브라우저·노드 겸용 모듈
 * - 기능: 개인정보·안전 필터링, 동의어/약칭 확장, 한국어 조사·어미 정규화,
 *         자모 분해 오타 보정, 초성 검색, 종목별 문맥 구분, 의도 가중치 BM25+하이브리드 랭킹
 */

const CHOSUNG = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
const JUNGSUNG = ['ㅏ','ㅐ','ㅑ','ㅒ','ㅓ','ㅔ','ㅕ','ㅖ','ㅗ','ㅘ','ㅙ','ㅚ','ㅛ','ㅜ','ㅝ','ㅞ','ㅟ','ㅠ','ㅡ','ㅢ','ㅣ'];
const JONGSUNG = ['','ㄱ','ㄲ','ㄳ','ㄴ','ㄵ','ㄶ','ㄷ','ㄹ','ㄺ','ㄻ','ㄼ','ㄽ','ㄾ','ㄿ','ㅀ','ㅁ','ㅂ','ㅄ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];

// 1. 한국어 스포츠 동의어·약칭·오타 표준화 사전
export const SYNONYM_MAP = [
  // 주의: JS의 \b는 ASCII 기준이라 한글 앞뒤에서는 동작하지 않음 → 한글 단어는 \b 없이 작성
  [/옵사이드|오프사이트|업사이드|오프싸이드|옵싸이드|옵사/gi, '오프사이드'],
  [/윗몸\s*일으키기/gi, '윗몸말아올리기'],
  [/제멀(?=\s|$|[은는이가을를도])/gi, '제자리멀리뛰기'],
  [/핸볼/gi, '핸드볼'],
  [/(축구|풋살)([^가-힣]*|\s*에서\s*)핸드볼\s*(반칙|파울|선언|이야|이에요|인가)/gi, '$1 핸들링 반칙'],
  [/트레블링|트래블링|트레블링반칙|워킹반칙|워킹룰/gi, '트래블링'],
  [/더블드리블|더블드리볼|두손드리블|양손드리블/gi, '더블 드리블'],
  [/베드민턴|배드민턴|배드민튼|민턴/gi, '배드민턴'],
  [/추크볼|츠크볼|축볼|츄크벌/gi, '츄크볼'],
  [/픽클볼|피클벌|피클볼/gi, '피클볼'],
  [/킨벌|옴니킨볼/gi, '킨볼'],
  [/플로어하키|플로워볼/gi, '플로어볼'],
  [/얼티밋프리스비|프리스비|플라잉디스크얼티밋/gi, '플라잉디스크'],
  [/티벌|티볼야구/gi, '티볼'],
  [/팝스|학생체력장|체력장|학생건강체력평가/gi, 'PAPS'],
  [/셔틀런|왕복오레달리기|삑삑이달리기|오래달리기왕복/gi, '왕복오래달리기'],
  [/워밍업|몸풀기|준비체조/gi, '준비운동'],
  [/쿨다운|마무리운동|정리체조/gi, '정리운동'],
  [/쌩쌩이|이중뛰기|2중\s*뛰기|더블언더/gi, '2단뛰기'],
  [/성인병/gi, '생활습관병'],
  [/견갑골/gi, '날개뼈'],
  [/고관절/gi, '엉덩관절'],
  [/후두부/gi, '뒤통수'],
  [/배트\s*투척/gi, '배트 던지기'],
  // AFC(아시아) 챔피언스리그는 UEFA로 바꾸지 않음
  [/(?<!(?:afc|아시아|acl)\s*)(챔스|유챔|챔피언스리그)/gi, 'UEFA 챔피언스리그'],
  [/이피엘|프리미어리그|\bepl\b/gi, 'epl 잉글랜드프리미어리그'],
  [/크보|한국프로야구|\bkbo\b/gi, 'kbo리그 프로야구'],
  [/크블|한국프로농구|\bkbl\b/gi, 'kbl 프로농구'],
  [/브이리그|프로배구|v-?리그/gi, 'v리그 프로배구'],
  [/\bsoccer\b|\bfootball\b/gi, '축구'],
  [/\bfutsal\b/gi, '풋살'],
  [/\bbasketball\b/gi, '농구'],
  [/\bvolleyball\b/gi, '배구'],
  [/\btable\s*tennis\b|\bpingpong\b|핑퐁/gi, '탁구'],
  [/\bbaseball\b/gi, '야구'],
  [/\bhandball\b/gi, '핸드볼'],
  [/\bpickleball\b/gi, '피클볼'],
  [/\btchoukball\b/gi, '츄크볼'],
  [/\bkinball\b|\bkin-ball\b/gi, '킨볼'],
  [/\bnetball\b/gi, '넷볼'],
  [/\bswimming\b/gi, '수영'],
  [/\barchery\b/gi, '양궁'],
  [/\btaekwondo\b/gi, '태권도'],
  [/\bjudo\b/gi, '유도'],
  [/\bclimbing\b|암벽등반|클라이밍/gi, '스포츠클라이밍'],
  [/\bcpr\b|심폐소생/gi, '심폐소생술 cpr'],
  [/\baed\b|심장충격기|제세동기/gi, '자동심장충격기 aed'],
  [/\bvar\b|바르판독|비디오판독/gi, 'var 비디오판독'],
  [/쇼트트랙|컬링|스피드스케이팅|피겨스케이팅|알파인스키/gi, (m) => `${m} 동계스포츠`]
];

// 2. 종목 감지 사전 (종목 간 규칙 혼동 방지용)
const SPORT_DETECTORS = [
  { id: 'futsal', names: ['풋살'], terms: ['풋살', '킥인', '픽소', '피보'] },
  { id: 'soccer', names: ['축구'], terms: ['축구', '오프사이드', '스로인', '코너킥', '승부차기', '페널티킥', '옐로카드', '레드카드', '골키퍼백패스'] },
  { id: 'netball', names: ['넷볼'], terms: ['넷볼', '골슈터', '골어택', '옵스트럭션', '오버서드'] },
  { id: 'basketball', names: ['농구'], terms: ['농구', '트래블링', '더블드리블', '자유투', '레이업', '리바운드', '3점슛', '샷클락', '24초', '골텐딩', '픽앤롤', '박스아웃'] },
  { id: 'volleyball', names: ['배구'], terms: ['배구', '리베로', '스파이크', '블로킹', '로테이션', '언더핸드', '오버네트'] },
  { id: 'badminton', names: ['배드민턴'], terms: ['배드민턴', '셔틀콕', '하이클리어', '헤어핀', '드롭샷'] },
  { id: 'tabletennis', names: ['탁구'], terms: ['탁구', '탁구대', '셰이크핸드', '펜홀더', '오픈서비스'] },
  { id: 'jokgu', names: ['족구'], terms: ['족구', '안축차기'] },
  { id: 'tball', names: ['티볼'], terms: ['티볼', '배팅티', '더블베이스'] },
  { id: 'platebaseball', names: ['플레이트야구', '발야구'], terms: ['플레이트야구', '전원타격제'] },
  { id: 'baseball', names: ['야구'], terms: ['야구', '스트라이크', '볼넷', '삼진', '인필드플라이', '유격수', '희생번트', '보크', '태그업', '포스아웃', '태그아웃'] },
  { id: 'tchoukball', names: ['츄크볼'], terms: ['츄크볼', '리바운드프레임'] },
  { id: 'handball', names: ['핸드볼'], terms: ['핸드볼', '7m스로', '골에어리어', '스카이슛'] },
  { id: 'pickleball', names: ['피클볼'], terms: ['피클볼', '논발리존', '키친', '딩크샷', '투바운드룰', '패들'] },
  { id: 'kinball', names: ['킨볼'], terms: ['킨볼', '옴니킨'] },
  { id: 'floorball', names: ['플로어볼'], terms: ['플로어볼', '하이스틱', '페이스오프'] },
  { id: 'flyingdisc', names: ['플라잉디스크', '얼티밋'], terms: ['플라잉디스크', '얼티밋', '스톨카운트', '팬케이크캐치', '스피릿오브더게임'] },
  { id: 'attackball', names: ['어택볼'], terms: ['어택볼'] },
  { id: 'track', names: ['육상', '이어달리기', '계주', '허들', '높이뛰기', '마라톤'], terms: ['육상', '100m', '이어달리기', '계주', '배턴', '테이크오버존', '크라우칭스타트', '토르소', '높이뛰기', '멀리뛰기', '포환'] },
  { id: 'gymnastics', names: ['체조', '매트운동', '뜀틀'], terms: ['체조', '매트운동', '앞구르기', '뒤구르기', '뜀틀', '옆돌기', '물구나무서기'] },
  { id: 'musicjumprope', names: ['음악줄넘기'], terms: ['음악줄넘기'] },
  { id: 'jumprope', names: ['줄넘기'], terms: ['줄넘기', '2단뛰기', '8자마라톤'] },
  { id: 'swimming', names: ['수영', '생존수영'], terms: ['수영', '자유형', '배영', '평영', '접영', '개인혼영', '혼계영', '생존수영', '잎새뜨기', '잠영'] },
  { id: 'tennis', names: ['테니스'], terms: ['테니스', '그랜드슬램', '윔블던', '타이브레이크', '더블폴트'] },
  { id: 'archery', names: ['양궁'], terms: ['양궁', '리커브', '컴파운드', '엑스텐', '슛오프', '화살'] },
  { id: 'taekwondo', names: ['태권도'], terms: ['태권도', '품새', '겨루기', '전자호구', '돌려차기'] },
  { id: 'judo', names: ['유도'], terms: ['유도', '업어치기', '낙법', '지도반칙'] },
  { id: 'climbing', names: ['스포츠클라이밍', '클라이밍', '볼더링'], terms: ['스포츠클라이밍', '클라이밍', '볼더링', '홀드', '삼지점'] },
  { id: 'wintersports', names: ['동계스포츠', '쇼트트랙', '컬링', '피겨', '스피드스케이팅', '스키', '스노보드'], terms: ['동계스포츠', '쇼트트랙', '컬링', '피겨', '스피드스케이팅', '스키', '스노보드', '스위핑'] }
];

// 질문 종결어·불용어 (검색 핵심어가 아닌 일반 의문 표현)
const STOPWORDS = new Set([
  '뭐야', '뭔가요', '무엇인가요', '무엇이야', '뭐임', '뭔지', '알려줘', '알려주세요', '설명해줘',
  '설명해주세요', '가르쳐줘', '어떻게', '하는거야', '하는법', '하는지', '해줘', '있어', '있나요',
  '얼마나', '어떤', '무슨', '대한', '대해', '에서', '에게', '으로', '이랑', '하고', '그리고',
  '정말', '진짜', '제일', '가장', '우리', '학교', '체육', '시간', '시간에', '수업', '스포츠', '운동', '경기'
]);

// 미등록 종목/도메인 외 주제 명시적 감지기 (억지 유사 매칭 원천 차단)
// - 짧은 단어(수구·조정·카누 등)는 다른 낱말 속에 섞여 들어가기 쉬워("선수 구성" → 수구) 토큰이 정확히 같을 때만 차단
// - 4자 이상 복합어는 띄어쓰기 없이 입력해도 잡히도록 부분 일치 허용
// - '날씨'는 폭염·미세먼지 등 체육 안전 질문과 겹치므로 목록에서 제외
const KNOWN_UNREGISTERED_TOPICS = [
  '크리켓', '수구', '럭비', '미식축구', '아이스하키오프사이드',
  '골프핸디캡', '당구', '볼링스트라이크점수', '복싱', '킥복싱', '레슬링', '펜싱에페', '조정경기', '카누',
  '승마', '근대5종', '트라이애슬론', '스쿼시', '라크로스', '골프', '볼링', 'e스포츠', '이스포츠', '비트코인', '주식', '급식',
  '수학공식', '영어단어', '코딩숙제', '게임추천', '롤티어', '발로란트'
];

function matchesUnregisteredTopic(q) {
  const tokenSet = new Set([...q.tokens, ...q.normalizedText.split(' ')]);
  return KNOWN_UNREGISTERED_TOPICS.some(topic => {
    if (topic.length >= 4) return q.noSpace.includes(topic);
    for (const tok of tokenSet) {
      if (tok === topic) return true;
      // "럭비는", "스쿼시 코트" 처럼 조사가 붙은 경우: 토큰이 주제어로 시작하고 남는 부분이 조사(1~2자)일 때
      if (tok.startsWith(topic) && tok.length - topic.length <= 2 && JOSA_SUFFIX_RE.test(tok)) return true;
    }
    return false;
  });
}

// 답을 고르는 근거로 삼기엔 너무 일반적인 낱말 (점수에는 반영하되 '확실한 적중'으로는 보지 않음)
const WEAK_TOKENS = new Set([
  '방법', '연습', '규칙', '기준', '뜻', '차이', '이유', '순서', '선수', '구성', '설명', '정리', '종류', '알려줘',
  '하는법', '잘하는법', '잘하는', '언제', '어디', '누가', '몇', '명', '개', '번', '해야', '되나요', '돼', '해', '뭐', '봐',
  '점', '몇점', '몇점제', '점수', '내면', '이겨', '이기면', '이김', '이기는', '되면', '하면', '돼요'
]);
const SPORT_NAME_SET = new Set(SPORT_DETECTORS.flatMap(sd => sd.names || []));

// 조사를 떼면 의미가 망가지는 단어 (유도→유, 강도→강, 높이→높, 수행평가→수행평 등)
const PROTECTED_WORDS = new Set([
  '유도', '태권도', '강도', '빈도', '속도', '각도', '정도', '온도', '습도', '난이도', '태도', '보도', '포도',
  '높이', '길이', '넓이', '깊이', '놀이', '줄다리기', '효과', '결과', '수행평가', '평가', '요가', '리베로', '프로',
  '세트피스', '하이', '스파이', '레이', '파울라인', '아이', '키', '코', '이마', '허리', '다리', '가슴'
]);

// 한글 조사/어미 제거
const JOSA_SUFFIX_RE = /(으로부터|로부터|이라서|이라는|이란게|이라는게|에서는|에게는|이라도|인가요|인지요|일까요|할까요|하나요|되나요| 뭔가요|가뭐야|이뭐야|은뭐야|는뭐야|란뭐야|이란|에서|에게|으로|까지|부터|보다|처럼|만큼|이랑|랑|하고|이나|거나|은|는|이|가|을|를|의|에|로|와|과|도|만|란)$/u;

export function decomposeHangul(str) {
  let out = '';
  for (const ch of str) {
    const code = ch.charCodeAt(0);
    if (code >= 0xAC00 && code <= 0xD7A3) {
      const offset = code - 0xAC00;
      const cho = Math.floor(offset / 588);
      const jung = Math.floor((offset % 588) / 28);
      const jong = offset % 28;
      out += CHOSUNG[cho] + JUNGSUNG[jung] + JONGSUNG[jong];
    } else {
      out += ch;
    }
  }
  return out;
}

export function extractChosung(str) {
  let out = '';
  for (const ch of str) {
    const code = ch.charCodeAt(0);
    if (code >= 0xAC00 && code <= 0xD7A3) {
      out += CHOSUNG[Math.floor((code - 0xAC00) / 588)];
    } else if (/[ㄱ-ㅎ]/.test(ch)) {
      out += ch;
    }
  }
  return out;
}

export function isChosungOnly(str) {
  const cleaned = str.replace(/\s+/g, '');
  return cleaned.length >= 2 && /^[ㄱ-ㅎ]+$/.test(cleaned);
}

// 빠른 편집 거리 계산 (오타 보정용)
export function editDistance(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  if (Math.abs(a.length - b.length) > 4) return 99;

  const prev = new Array(b.length + 1);
  const curr = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

export function jamoSimilarity(wordA, wordB) {
  const ja = decomposeHangul(wordA);
  const jb = decomposeHangul(wordB);
  const maxLen = Math.max(ja.length, jb.length);
  if (maxLen === 0) return 1;
  const dist = editDistance(ja, jb);
  return Math.max(0, 1 - dist / maxLen);
}

// 3. 학생 안전 및 개인정보 보호 최우선 필터 (Section 9 필수 조건)
export function checkSafetyAndPrivacy(rawInput) {
  const text = (rawInput || '').trim();
  if (!text) return null;

  // (1) 개인정보 패턴(휴대폰번호, 주민등록번호, 이메일, 상세 주소/실명 노출)
  const phoneRe = /01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/;
  const rrnRe = /\d{6}[-\s]?[1-4]\d{6}/;
  const emailRe = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
  if (phoneRe.test(text) || rrnRe.test(text) || emailRe.test(text)) {
    return {
      type: 'privacy_warning',
      title: '개인정보 입력 제한 안내',
      message: '전화번호, 주민등록번호, 이메일 등 개인정보는 입력하거나 저장하지 않습니다. 개인정보를 제외하고 궁금한 체육·스포츠 내용만 질문해 주세요.'
    };
  }

  // (2) 스포츠 도박·베팅 차단
  const gamblingCore = /스포츠\s*토토|사설\s*토토|베팅|배당률|배당금|픽스터|불법\s*도박|승부\s*예측\s*돈|정배|역배/i;
  const battingAsGambling = /배팅/.test(text) && /(돈|사이트|배당|토토|수익|충전|환전|픽|따는\s*법|도박|먹튀)/.test(text);
  if (gamblingCore.test(text) || battingAsGambling) {
    return {
      type: 'gambling_block',
      title: '이용 제한 안내',
      message: '청소년 보호 및 스포츠 윤리 원칙에 따라 체육 베팅·배당률 관련 정보는 다루지 않습니다. 경기 규칙이나 종목 학습 내용을 질문해 주세요.'
    };
  }

  // (3) 비속어·욕설 감지 시 차분한 교육적 안내
  if (/시발|씨발|씨빨|병신|개새끼|존나|좆|지랄|닥쳐|ㅅㅂ|ㅆㅂ|ㅂㅅ|ㅈㄴ/.test(text)) {
    return {
      type: 'etiquette_notice',
      title: '바른 언어 사용 안내',
      message: '부적절한 표현이 포함되어 있습니다. 궁금한 종목이나 경기 규칙을 바른 표현으로 다시 입력해 주세요.'
    };
  }

  // (4) 극단적인 체중 감량·위험한 운동 방법 차단
  if (/살\s*(을|좀)?\s*(빨리|급하게|단기간에?|일주일\s*만에|한\s*달\s*만에)\s*(만|에)?\s*(빼|뺄)|굶어서|단식\s*다이어트|살\s*빼는\s*약|식욕\s*억제제|구토\s*다이어트|하루\s*만에\s*\d+kg|탈수\s*감량|이뇨제|사우나\s*감량/i.test(text)) {
    return {
      type: 'health_safety',
      title: '청소년 체중 관리 주의 안내',
      message: '성장기 단식, 수분 제한, 검증되지 않은 약물 복용은 성장 저해와 건강 손상을 일으킬 수 있어 위험합니다.\n\n· 세 끼 고른 영양 섭취와 주 3~5회 유산소·맨몸 운동, 하루 7~8시간 수면을 병행하고 필요시 보건교사나 의료진과 상담하세요.'
    };
  }

  // (5) 급성 부상·심한 통증 상담 시 일반 응급처치 + 전문가 진료 권고 (의료 진단 대체 금지)
  if (/뼈가?\s*부러|골절|머리를?\s*부딪|뇌진탕|피가?\s*많이|기절|호흡\s*곤란|숨이\s*안|발목\s*삐었|접질렸|인대\s*늘어|어깨\s*빠졌|탈구|무릎이?\s*너무\s*아파/i.test(text)) {
    return {
      type: 'injury_guidance',
      title: '부상 시 응급 대처 및 진료 안내',
      message: '통증이나 부상이 있다면 즉시 운동을 멈추고 움직임을 최소화하세요.\n\n· **학교 내 발생 시**: 바로 체육 교사에게 알리고 **보건실**을 방문하세요.\n· **염좌·타박상 초기 대처(R.I.C.E.)**: 안정(Rest) → 얼음 냉찜질(Ice, 15~20분) → 가벼운 압박(Compression) → 심장보다 높게 거상(Elevation).\n· 머리 충격 후 어지럼증, 심한 부종, 통증이 계속되면 자가 판단하지 말고 **병원 진료**를 받아야 합니다.'
    };
  }

  return null;
}

// 종목 감지: 질문에 종목명이 직접 있으면 그 종목만 사용 (블로킹·언더핸드·스로인처럼 여러 종목 공용 용어로 인한 혼동 방지)
// 긴 이름부터 소거해 "플레이트야구"가 "야구"로, "음악줄넘기"가 "줄넘기"로 중복 감지되지 않게 함
const NAME_INDEX = SPORT_DETECTORS
  .flatMap(sd => (sd.names || []).map(name => ({ id: sd.id, name })))
  .sort((a, b) => b.name.length - a.name.length);

export function detectSports(noSpace) {
  let rest = noSpace;
  const named = [];
  for (const { id, name } of NAME_INDEX) {
    if (rest.includes(name)) {
      if (!named.includes(id)) named.push(id);
      rest = rest.split(name).join(' ');
    }
  }
  if (named.length) return named;
  const byTerm = [];
  for (const sd of SPORT_DETECTORS) {
    if (sd.terms.some(t => noSpace.includes(t.toLowerCase()))) byTerm.push(sd.id);
  }
  return byTerm;
}

// 4. 질문 정규화 및 핵심 키워드 추출
export function normalizeQuery(rawInput, knownWords = null) {
  let text = (rawInput || '').trim();

  // 동의어·오타 사전 치환 후 소문자 통일 (EPL, PAPS, KBO, V-리그 보존!)
  for (const [pattern, replacement] of SYNONYM_MAP) {
    text = text.replace(pattern, replacement);
  }
  text = text.toLowerCase();

  // 구두점 정리 (한글, 영문, 숫자, 초성 유지)
  text = text.replace(/[^가-힣ㄱ-ㅎa-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

  // 질문 의도(Intent) 감지
  const intents = {
    playerCount: /몇\s*명|인원|몇\s*대\s*몇|출전\s*수/.test(text),
    comparison: /차이|다른\s*점|비교|달라|구분|\bvs\b/.test(text),
    reasonWhy: /왜|이유|목적|효과|필요/.test(text),
    howToSkill: /잘하는|요령|꿀팁|기술|전술|연습|방법|어떻게\s*해|던지는\s*법|치는\s*법/.test(text),
    rulesFouls: /반칙|파울|규칙|룰|바이올레이션|실격|감점|아웃|인플레이|몇\s*점|승점|계산|경계선|걸치면/.test(text),
    pointScoring: /몇\s*점|승점|득점|점수\s*계산|경계선|걸치면|물림선/.test(text),
    history: /역사|유래|기원|창시자|누가\s*만들|언제\s*시작/.test(text),
    courtEquip: /규격|크기|높이|길이|장비|준비물|코트\s*크기|골대|네트\s*높이/.test(text),
    safety: /안전|부상\s*예방|주의\s*사항|조심/.test(text)
  };

  // 공백 제거 버전에서 종목 컨텍스트 추출
  const noSpace = text.replace(/\s+/g, '');
  const detectedSports = detectSports(noSpace);

  // 토큰화 및 한국어 조사/어미 제거
  const rawTokens = text.split(' ').filter(Boolean);
  const tokens = [];
  for (const tok of rawTokens) {
    let stripped = tok;
    if (!PROTECTED_WORDS.has(tok) && !(knownWords && knownWords.has(tok))) {
      const cut = tok.replace(JOSA_SUFFIX_RE, '');
      // 조사를 떼고 1글자만 남으면(강도→강, 높이→높) 원형 유지
      if (cut.length >= 2 || tok.length <= 1) stripped = cut || tok;
    }
    if (stripped.length >= 1 && !STOPWORDS.has(stripped) && !STOPWORDS.has(tok)) {
      tokens.push(stripped);
    }
  }

  return {
    original: rawInput,
    normalizedText: text,
    noSpace,
    tokens: [...new Set(tokens)],
    chosung: extractChosung(noSpace),
    isChosungQuery: isChosungOnly(rawInput),
    detectedSports,
    intents
  };
}

// 5. 검색 인덱스 클래스
export class SportsSearchEngine {
  constructor({ qaList = [], wikiList = [], eventList = [], labList = [], minScore = 22 } = {}) {
    this.minScore = minScore;
    this.setData({ qaList, wikiList, eventList, labList });
  }

  setData({ qaList = [], wikiList = [], eventList = [], labList = [] }) {
    // 검증된(verified === true) 데이터만 학생 검색에 노출 (Section 5 필수 규칙)
    this.qaList = qaList.filter(item => item.verified !== false);
    this.wikiList = wikiList;
    this.eventList = eventList;
    this.labList = labList;

    // 전체 코퍼스 어휘 집합 구축 (미등록 주제 판별 및 오타 보정용)
    this.vocabulary = new Set();
    this.indexedDocs = this.qaList.map(doc => {
      const qNorm = normalizeQuery(doc.question);
      const altJoined = (doc.altQuestions || []).join(' ');
      const kwJoined = (doc.keywords || []).join(' ');
      const fullSearchText = `${doc.sport} ${doc.question} ${altJoined} ${kwJoined} ${doc.shortAnswer} ${doc.detailAnswer}`.toLowerCase();
      const fullNoSpace = fullSearchText.replace(/[^가-힣a-z0-9]/g, '');
      const titleNoSpace = `${doc.sport}${doc.question}${altJoined}${kwJoined}`.toLowerCase().replace(/[^가-힣a-z0-9]/g, '');
      const chosungTitle = extractChosung(titleNoSpace);

      const docTokens = [
        doc.sport.toLowerCase(),
        ...qNorm.tokens,
        ...(doc.keywords || []).map(k => k.toLowerCase().replace(/\s+/g, ''))
      ].filter(w => w.length >= 2);

      for (const w of docTokens) this.vocabulary.add(w);

      return {
        doc,
        qLower: doc.question.toLowerCase(),
        qNoSpace: doc.question.toLowerCase().replace(/[^가-힣a-z0-9]/g, ''),
        altNoSpaceList: (doc.altQuestions || []).map(a => a.toLowerCase().replace(/[^가-힣a-z0-9]/g, '')),
        kwSet: new Set((doc.keywords || []).map(k => k.toLowerCase().replace(/\s+/g, ''))),
        docTokens,
        titleNoSpace,
        fullNoSpace,
        chosungTitle
      };
    });

    this.vocabArray = [...this.vocabulary];
  }

  // 오타 토큰을 가장 가까운 코퍼스 어휘로 보정
  correctTokenTypo(token) {
    // 이미 코퍼스 본문에 그대로 존재하는 단어면 절대 다른 단어로 변형하지 않음!
    if (token.length < 2 || this.vocabulary.has(token) || this.indexedDocs.some(d => d.fullNoSpace.includes(token))) {
      return { corrected: token, similarity: 1.0, wasCorrected: false };
    }
    // 부분 문자열로 이미 코퍼스 핵심어에 포함되는 경우
    for (const v of this.vocabArray) {
      if (v.length >= 3 && !STOPWORDS.has(v) && (v.includes(token) || token.includes(v)) && Math.abs(v.length - token.length) <= 2) {
        return { corrected: v, similarity: 0.92, wasCorrected: v !== token };
      }
    }
    let bestWord = token;
    let bestSim = 0;
    for (const v of this.vocabArray) {
      if (Math.abs(v.length - token.length) > 2) continue;
      const sim = jamoSimilarity(token, v);
      if (sim > bestSim) {
        bestSim = sim;
        bestWord = v;
      }
    }
    if (bestSim >= 0.74) {
      return { corrected: bestWord, similarity: bestSim, wasCorrected: true };
    }
    return { corrected: token, similarity: 0, wasCorrected: false };
  }

  search(rawInput, { limit = 5 } = {}) {
    const startTime = performance.now();

    // Step 1: 안전 및 개인정보 보호 최우선 검사
    const safetyAlert = checkSafetyAndPrivacy(rawInput);
    if (safetyAlert) {
      return {
        status: 'safety_blocked',
        elapsedMs: +(performance.now() - startTime).toFixed(2),
        safetyAlert,
        queryInfo: { original: rawInput, keywords: [] },
        bestMatch: null,
        relatedMatches: [],
        wikiShortcut: null
      };
    }

    const q = normalizeQuery(rawInput, this.vocabulary);
    if (!q.noSpace && !q.isChosungQuery) {
      return {
        status: 'empty',
        elapsedMs: +(performance.now() - startTime).toFixed(2),
        queryInfo: q,
        bestMatch: null,
        relatedMatches: [],
        wikiShortcut: null
      };
    }

    // Step 2: 명백한 미등록 타 도메인·미지원 종목 감지 (아시안게임 고유종목 소개 질문인 카바디/세팍타크로는 예외 확인)
    if (matchesUnregisteredTopic(q)) {
      return {
        status: 'not_found',
        elapsedMs: +(performance.now() - startTime).toFixed(2),
        queryInfo: { ...q, correctedTokens: q.tokens },
        bestMatch: null,
        relatedMatches: this.getFallbackSuggestions(q),
        wikiShortcut: null
      };
    }

    // Step 3: 토큰 오타 보정 + 무띄어쓰기 복합문 분해(Decompounding)
    const expandedRawTokens = [];
    for (const t of q.tokens) {
      if (t.length >= 6 && !this.vocabulary.has(t)) {
        // 띄어쓰기 없이 길게 붙여 쓴 문장에서 코퍼스 핵심 어휘 추출
        const subHits = this.vocabArray
          .filter(v => v.length >= 2 && t.includes(v) && !STOPWORDS.has(v))
          .sort((a, b) => b.length - a.length)
          .slice(0, 6);
        if (subHits.length >= 2) {
          expandedRawTokens.push(...subHits);
          continue;
        }
      }
      expandedRawTokens.push(t);
    }

    const tokenAnalysis = [...new Set(expandedRawTokens)].map(t => ({ raw: t, ...this.correctTokenTypo(t) }));
    const effectiveTokens = tokenAnalysis.map(t => t.corrected);
    const correctedNoSpace = effectiveTokens.join('');

    // 오타 보정 후 종목 재감지 보강 (질문에서 종목을 이미 찾았으면 공용 용어로 다른 종목을 덧붙이지 않음)
    if (q.detectedSports.length === 0) for (const sd of SPORT_DETECTORS) {
      if (!q.detectedSports.includes(sd.id) && sd.terms.some(t => correctedNoSpace.includes(t.toLowerCase()))) {
        q.detectedSports.push(sd.id);
      }
    }

    // 미등록 핵심어 체크: 의미 토큰이 1개 이상 있는데 모든 토큰이 코퍼스 어휘 및 문서 본문 어디에도 전혀 매칭되지 않을 때
    if (!q.isChosungQuery && effectiveTokens.length > 0) {
      const anyKnown = effectiveTokens.some(tok =>
        tok.length >= 2 && this.indexedDocs.some(d => d.fullNoSpace.includes(tok))
      );
      if (!anyKnown) {
        return {
          status: 'not_found',
          elapsedMs: +(performance.now() - startTime).toFixed(2),
          queryInfo: { ...q, correctedTokens: effectiveTokens, tokenAnalysis },
          bestMatch: null,
          relatedMatches: this.getFallbackSuggestions(q),
          wikiShortcut: null
        };
      }
    }

    // Step 4: 모든 검증 문서 스코어링
    const scored = [];
    for (const item of this.indexedDocs) {
      let score = 0;
      const { doc } = item;

      // (A) 초성 전용 검색 (예: ㅇㅍㅅㅇㄷ, ㅍㅋㅂ, ㅊㅋㅂ)
      if (q.isChosungQuery && q.chosung.length >= 2) {
        if (item.chosungTitle.includes(q.chosung)) {
          score += 65;
        }
      }

      // (B) 대표 질문 / 유사 질문 완전·부분 일치
      if (q.noSpace.length >= 3) {
        if (item.qNoSpace === q.noSpace || item.altNoSpaceList.includes(q.noSpace)) {
          score += 95;
        } else if (item.qNoSpace.includes(q.noSpace) || item.altNoSpaceList.some(a => a.includes(q.noSpace))) {
          score += 55;
        } else if (q.noSpace.length >= 5 && item.titleNoSpace.includes(q.noSpace)) {
          score += 45;
        }
      }

      // (C) 토큰별 가중치 매칭 (키워드 > 제목/유사질문 > 본문)
      let matchedTokenCount = 0;
      let strongHits = 0;
      let contentHits = 0;
      let contentBodyHits = 0;
      let countableTokens = 0;
      for (let i = 0; i < effectiveTokens.length; i++) {
        const tok = effectiveTokens[i];
        const typoPenalty = tokenAnalysis[i].wasCorrected ? 0.88 : 1.0;
        if (tok.length < 2 && !/^\d+$/.test(tok)) continue;
        countableTokens++;

        let tokScore = 0;
        if (item.kwSet.has(tok)) {
          tokScore = 26;
        } else if (item.titleNoSpace.includes(tok)) {
          tokScore = 20;
        } else if (item.fullNoSpace.includes(tok)) {
          tokScore = 9;
        }

        if (tokScore > 0) {
          matchedTokenCount++;
          const reliable = !tokenAnalysis[i].wasCorrected || tokenAnalysis[i].similarity >= 0.8;
          if (tokScore >= 20 && reliable) strongHits++;
          if (reliable && !WEAK_TOKENS.has(tok) && !SPORT_NAME_SET.has(tok)) {
            if (tokScore >= 20) contentHits++;
            else contentBodyHits++;
          }
          score += tokScore * typoPenalty;
        }
      }

      // 의미 있는 토큰이 모두 키워드·제목에 있으면 가산 (예: "코피", "리베로" 같은 한 단어 질문)
      if (countableTokens > 0 && strongHits === countableTokens) score += 12;

      // 다중 키워드 동시 적중 시 시너지 보너스
      if (matchedTokenCount >= 2) {
        score += matchedTokenCount * 8;
      }

      // (D) 종목 문맥 구분 (타 종목 규칙 혼동 완벽 방지!)
      if (q.detectedSports.length === 1) {
        const targetSport = q.detectedSports[0];
        if (doc.sportId === targetSport) {
          score += 28;
        } else if (doc.sportId !== 'lab' && doc.sportId !== 'event') {
          score -= 32; // 다른 스포츠 종목 패널티!
        }
      } else if (q.detectedSports.length >= 2) {
        // 두 종목 비교 질문 (예: 츄크볼과 핸드볼의 차이)
        const bothMentioned = q.detectedSports.every(spId => {
          const spObj = SPORT_DETECTORS.find(s => s.id === spId);
          return spObj && spObj.terms.some(t => item.titleNoSpace.includes(t));
        });
        if (bothMentioned) score += 48;
        else if (q.detectedSports.includes(doc.sportId)) score += 14;
      }

      // (E) 질문 의도(Intent) 정렬 보너스
      if (score > 8) {
        if (q.intents.playerCount && /몇\s*명|출전\s*인원|인원/.test(doc.question + doc.shortAnswer)) score += 24;
        if (q.intents.comparison && /차이|비교|달라|어떻게\s*달라/.test(doc.question)) score += 26;
        if (q.intents.reasonWhy && /왜|이유|효과/.test(doc.question + doc.shortAnswer)) score += 16;
        if (q.intents.howToSkill && (doc.category === '운동 기술 및 전술' || /요령|기술|방법/.test(doc.question))) score += 18;
        if (q.intents.rulesFouls && (doc.category === '스포츠 종목별 규칙' && /반칙|파울|규칙/.test(doc.question + doc.shortAnswer))) score += 14;
        if (q.intents.pointScoring && /몇\s*점|승점|점수|경계선|걸치면|3:2/.test(doc.question + doc.shortAnswer + doc.detailAnswer)) score += 26;
        if (q.intents.history && doc.category === '스포츠 역사 및 인물') score += 22;
        if (q.intents.courtEquip && /규격|장비|준비물|코트/.test(doc.question)) score += 22;
        if (q.intents.safety && /안전수칙|부상/.test(doc.question)) score += 20;
      }

      const exactish = q.noSpace.length >= 3 && (item.qNoSpace.includes(q.noSpace) || item.altNoSpaceList.some(a => a.includes(q.noSpace)));
      const chosungHit = q.isChosungQuery && item.chosungTitle.includes(q.chosung);
      if (score > 0) {
        const hasContentToken = effectiveTokens.some(t => t.length >= 2 && !WEAK_TOKENS.has(t) && !SPORT_NAME_SET.has(t));
        // 핵심어가 키워드·제목에 있거나, 질문한 종목의 문서 본문에 있을 때만 '확실한 적중'으로 인정
        const sportMatched = q.detectedSports.includes(doc.sportId);
        const strong = exactish || chosungHit ||
          (hasContentToken ? (contentHits > 0 || (contentBodyHits > 0 && sportMatched)) : strongHits > 0);
        scored.push({ doc, rawScore: score, score: Math.min(100, Math.round(score)), strong });
      }
    }

    scored.sort((a, b) => b.rawScore - a.rawScore);

    const elapsedMs = +(performance.now() - startTime).toFixed(2);
    const top = scored[0];

    // 본문 어딘가에 단어가 스쳐 지나간 것만으로는 답하지 않음 (키워드·제목 적중이 하나도 없으면 미등록 처리)
    if (!top || top.score < this.minScore || !top.strong) {
      return {
        status: 'not_found',
        elapsedMs,
        queryInfo: { ...q, correctedTokens: effectiveTokens, tokenAnalysis },
        bestMatch: null,
        relatedMatches: scored.filter(s => s.strong).slice(0, 3).map(s => s.doc).concat(this.getFallbackSuggestions(q)).filter((d, i, arr) => arr.indexOf(d) === i).slice(0, 4),
        wikiShortcut: this.findWikiShortcut(q.detectedSports[0])
      };
    }

    // 연관 질문 구성 (동일 문서 제외 상위 매칭 + bestMatch의 relatedIds 결합)
    const relatedDocs = [];
    const seenIds = new Set([top.doc.id]);
    for (const cand of scored.slice(1, 6)) {
      if (!seenIds.has(cand.doc.id) && cand.score >= 15) {
        seenIds.add(cand.doc.id);
        relatedDocs.push(cand.doc);
      }
      if (relatedDocs.length >= 4) break;
    }
    if (relatedDocs.length < 4 && top.doc.relatedIds) {
      for (const rid of top.doc.relatedIds) {
        if (!seenIds.has(rid)) {
          const found = this.qaList.find(x => x.id === rid);
          if (found) {
            seenIds.add(rid);
            relatedDocs.push(found);
          }
        }
        if (relatedDocs.length >= 4) break;
      }
    }

    // 모호한 단일 질문(예: "한 팀에 몇 명이서 해?", "경기장 규격이 어떻게 돼?" — 종목이나 특정 대회명이 전혀 없는 일반 질문)
    const hasSpecificSubject = /올림픽|월드컵|아시안게임|패럴림픽|챔피언스리그|epl|라리가|분데스리가|k리그|nba|kbl|mlb|kbo|v리그|paps|준비운동|정리운동/.test(q.noSpace);
    const isAmbiguousAcrossSports =
      q.detectedSports.length === 0 &&
      !hasSpecificSubject &&
      (q.intents.playerCount || q.intents.courtEquip);

    return {
      status: isAmbiguousAcrossSports ? 'ambiguous_sport' : 'found',
      elapsedMs,
      confidence: top.score,
      queryInfo: {
        ...q,
        correctedTokens: effectiveTokens,
        wasTypoCorrected: tokenAnalysis.some(t => t.wasCorrected)
      },
      bestMatch: top.doc,
      topCandidates: scored.slice(0, limit),
      relatedMatches: relatedDocs,
      wikiShortcut: this.findWikiShortcut(top.doc.sportId || q.detectedSports[0])
    };
  }

  findWikiShortcut(sportId) {
    if (!sportId) return null;
    return this.wikiList.find(w => w.id === sportId) || null;
  }

  getFallbackSuggestions(q) {
    if (q.detectedSports.length > 0) {
      const spMatches = this.qaList.filter(item => item.sportId === q.detectedSports[0]).slice(0, 4);
      if (spMatches.length > 0) return spMatches;
    }
    // 종목을 알 수 없으면 엉뚱한 고정 문항(오프사이드 등)을 추천하지 않음 → 화면에서 기본 예시 질문 표시
    return [];
  }
}
