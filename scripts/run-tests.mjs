import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SportsSearchEngine } from '../js/korean-search.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '..', 'data');

const qaList = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'qa-database.json'), 'utf8'));
const wikiList = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'sports-wiki.json'), 'utf8'));
const eventList = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'sports-events.json'), 'utf8'));
const labList = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'sports-lab.json'), 'utf8'));
const quizList = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'quiz-bank.json'), 'utf8'));

const engine = new SportsSearchEngine({ qaList, wikiList, eventList, labList });

// 종합 검색·안전 검증 테스트 케이스 (정상 질문, 유사 표현, 띄어쓰기, 오타, 초성, 종목 구분, 모호한 질문, 미등록 질문, 안전/개인정보 보호)
const TEST_CASES = [
  // [A] 오프사이드 다양한 표현 5종 (필수 예시 검증)
  { category: '유사표현', query: '오프사이드가 뭐야?', expectStatus: 'found', expectSportId: 'soccer', expectInclude: '오프사이드' },
  { category: '유사표현', query: '오프사이드 뜻 알려줘.', expectStatus: 'found', expectSportId: 'soccer', expectInclude: '오프사이드' },
  { category: '오타/속어', query: '축구 옵사이드가 뭐임?', expectStatus: 'found', expectSportId: 'soccer', expectInclude: '오프사이드' },
  { category: '유사표현', query: '오프사이드 규칙 설명해줘.', expectStatus: 'found', expectSportId: 'soccer', expectInclude: '오프사이드' },
  { category: '약칭/문맥', query: '축구에서 옵사 걸리는 이유는?', expectStatus: 'found', expectSportId: 'soccer', expectInclude: '오프사이드' },

  // [B] 마스터 프롬프트 대표 질문 9종 전수 검증
  { category: '정상질문', query: '농구에서 트래블링은 어떤 반칙이야?', expectStatus: 'found', expectSportId: 'basketball', expectInclude: '트래블링' },
  { category: '정상질문', query: '배구는 몇 명이서 해?', expectStatus: 'found', expectSportId: 'volleyball', expectInclude: '6명' },
  { category: '정상질문', query: '피클볼은 어떻게 하는 거야?', expectStatus: 'found', expectSportId: 'pickleball', expectInclude: '키친' },
  { category: '비교질문', query: '츄크볼과 핸드볼의 차이는 뭐야?', expectStatus: 'found', expectSportId: 'tchoukball', expectInclude: '인터셉트' },
  { category: '정상질문', query: '올림픽은 왜 4년마다 열려?', expectStatus: 'found', expectSportId: 'event', expectInclude: '올림피아드' },
  { category: '정상질문', query: '월드컵은 어떤 방식으로 진행돼?', expectStatus: 'found', expectSportId: 'event', expectInclude: '48개국' },
  { category: '정상질문', query: '운동하기 전에 준비운동을 왜 해야 해?', expectStatus: 'found', expectSportId: 'lab', expectInclude: '부상' },
  { category: '정상질문', query: '체력을 기르려면 어떤 운동을 해야 해?', expectStatus: 'found', expectSportId: 'lab', expectInclude: '심폐지구력' },

  // [C] 서로 다른 종목 간 규칙 혼동 방지 검증 (핵심!)
  { category: '종목구분', query: '축구는 한 팀에 몇 명이 뛰어?', expectStatus: 'found', expectSportId: 'soccer', expectInclude: '11명' },
  { category: '종목구분', query: '풋살은 몇 명이서 경기해?', expectStatus: 'found', expectSportId: 'futsal', expectInclude: '5명' },
  { category: '종목구분', query: '농구 경기 인원은 몇 명이야?', expectStatus: 'found', expectSportId: 'basketball', expectInclude: '5명' },
  { category: '종목구분', query: '핸드볼은 몇 명이 출전해?', expectStatus: 'found', expectSportId: 'handball', expectInclude: '7명' },
  { category: '종목구분', query: '족구는 몇 명이서 해?', expectStatus: 'found', expectSportId: 'jokgu', expectInclude: '4명' },
  { category: '종목구분', query: '킨볼은 몇 팀이 몇 명씩 경기해?', expectStatus: 'found', expectSportId: 'kinball', expectInclude: '12명' },
  { category: '종목구분', query: '티볼은 몇 명이서 해?', expectStatus: 'found', expectSportId: 'tball', expectInclude: '10명' },
  { category: '종목구분', query: '넷볼은 몇 명이서 경기해?', expectStatus: 'found', expectSportId: 'netball', expectInclude: '7명' },
  { category: '종목구분', query: '배드민턴 서브 규칙 알려줘', expectStatus: 'found', expectSportId: 'badminton', expectInclude: '짝수' },
  { category: '종목구분', query: '탁구 서브 규칙 알려줘', expectStatus: 'found', expectSportId: 'tabletennis', expectInclude: '2점' },
  { category: '종목구분', query: '육상 100m 결승선 통과 기준이 뭐야?', expectStatus: 'found', expectSportId: 'track', expectInclude: '몸통' },
  { category: '종목구분', query: '쇼트트랙 결승선 통과 판정 부위는 어디야?', expectStatus: 'found', expectSportId: 'wintersports', expectInclude: '스케이트 날' },

  // [D] 띄어쓰기 무시·오타·초성·영문·약칭 검색 테스트
  { category: '띄어쓰기', query: '배드민턴단식복식라인차이알려줘', expectStatus: 'found', expectSportId: 'badminton', expectInclude: '길고 좁게' },
  { category: '오타보정', query: '농구 트레블링 반칙이 뭐야?', expectStatus: 'found', expectSportId: 'basketball', expectInclude: '트래블링' },
  { category: '오타보정', query: '베드민턴 잘하는 법 알려줘', expectStatus: 'found', expectSportId: 'badminton', expectInclude: '하이클리어' },
  { category: '오타보정', query: '추크볼 규칙 알려줘', expectStatus: 'found', expectSportId: 'tchoukball', expectInclude: '츄크볼' },
  { category: '오타보정', query: '픽클볼 키친이 뭐야?', expectStatus: 'found', expectSportId: 'pickleball', expectInclude: '키친' },
  { category: '오타보정', query: '팝스 왕복오레달리기 잘하는 요령', expectStatus: 'found', expectSportId: 'lab', expectInclude: '신호음' },
  { category: '약칭검색', query: '줄넘기 쌩쌩이 잘하는 비결', expectStatus: 'found', expectSportId: 'jumprope', expectInclude: '손목' },
  { category: '약칭검색', query: '챔스 진행 방식 알려줘', expectStatus: 'found', expectSportId: 'event', expectInclude: '36' },
  { category: '약칭검색', query: '이피엘 몇 경기 해?', expectStatus: 'found', expectSportId: 'event', expectInclude: '38경기' },
  { category: '약칭검색', query: '크보 포스트시즌 방식', expectStatus: 'found', expectSportId: 'event', expectInclude: '144경기' },
  { category: '약칭검색', query: '브이리그 승점 계산법', expectStatus: 'found', expectSportId: 'event', expectInclude: '3:2' },
  { category: '영문검색', query: 'pickleball 규칙', expectStatus: 'found', expectSportId: 'pickleball', expectInclude: '피클볼' },
  { category: '영문검색', query: 'soccer 오프사이드', expectStatus: 'found', expectSportId: 'soccer', expectInclude: '오프사이드' },
  { category: '초성검색', query: 'ㅇㅍㅅㅇㄷ', expectStatus: 'found', expectSportId: 'soccer', expectInclude: '오프사이드' },
  { category: '초성검색', query: 'ㅍㅋㅂ', expectStatus: 'found', expectSportId: 'pickleball', expectInclude: '피클볼' },

  // [E] 세부 종목·교과 학습·이벤트 정상 질문 추가 검증
  { category: '정상질문', query: '배구 리베로가 못 하는 플레이는?', expectStatus: 'found', expectSportId: 'volleyball', expectInclude: '리베로' },
  { category: '정상질문', query: '야구 포스아웃이랑 태그아웃 차이', expectStatus: 'found', expectSportId: 'baseball', expectInclude: '포스 아웃' },
  { category: '정상질문', query: '야구 인필드 플라이는 왜 선언해?', expectStatus: 'found', expectSportId: 'baseball', expectInclude: '더블플레이' },
  { category: '정상질문', query: '티볼 도루 해도 돼?', expectStatus: 'found', expectSportId: 'tball', expectInclude: '금지' },
  { category: '정상질문', query: '플라잉디스크 얼티밋은 심판이 왜 없어?', expectStatus: 'found', expectSportId: 'flyingdisc', expectInclude: '자율 심판' },
  { category: '정상질문', query: '플로어볼 하이 스틱 반칙 기준', expectStatus: 'found', expectSportId: 'floorball', expectInclude: '허리' },
  { category: '정상질문', query: '수영 개인혼영이랑 혼계영 순서 차이', expectStatus: 'found', expectSportId: 'swimming', expectInclude: '배영' },
  { category: '정상질문', query: '양궁 표적지 경계선에 화살이 닿으면 몇 점이야?', expectStatus: 'found', expectSportId: 'archery', expectInclude: '9점' },
  { category: '정상질문', query: '태권도 겨루기 주먹으로 얼굴 치면 득점이야?', expectStatus: 'found', expectSportId: 'taekwondo', expectInclude: '반칙' },
  { category: '정상질문', query: '유도 낙법할 때 왜 매트를 세게 쳐?', expectStatus: 'found', expectSportId: 'judo', expectInclude: '분산' },
  { category: '정상질문', query: '스포츠클라이밍 팔 힘 약하면 못 해?', expectStatus: 'found', expectSportId: 'climbing', expectInclude: '하체' },
  { category: '정상질문', query: '컬링 점수 계산 방법', expectStatus: 'found', expectSportId: 'wintersports', expectInclude: '버튼' },
  { category: '정상질문', query: '운동 끝나고 정리운동 왜 해야 해?', expectStatus: 'found', expectSportId: 'lab', expectInclude: '현기증' },
  { category: '정상질문', query: '달리기할 때 옆구리 아픈 이유', expectStatus: 'found', expectSportId: 'lab', expectInclude: '횡격막' },
  { category: '정상질문', query: '운동하다 종아리에 쥐 나면 어떻게 해?', expectStatus: 'found', expectSportId: 'lab', expectInclude: '발끝' },

  // [F] 모호한 질문 감지 테스트 (종목 없이 인원·반칙만 질문)
  { category: '모호한질문', query: '한 팀에 몇 명이서 해?', expectStatus: 'ambiguous_sport' },
  { category: '모호한질문', query: '경기장 규격이 어떻게 돼?', expectStatus: 'ambiguous_sport' },

  // [G] 미등록 질문 (데이터에 없는 종목·비체육 질문 → 억지 답변 금지 확인!)
  { category: '미등록질문', query: '크리켓 런아웃 규칙이 뭐야?', expectStatus: 'not_found' },
  { category: '미등록질문', query: '오늘 우리 학교 급식 메뉴 뭐야?', expectStatus: 'not_found' },
  { category: '미등록질문', query: '비트코인 시세 알려줘', expectStatus: 'not_found' },
  { category: '미등록질문', query: '스쿼시 코트 벽 반칙 규칙 알려줘', expectStatus: 'not_found' },

  // [H] 학생 안전·개인정보 보호 필터 검증
  { category: '개인정보차단', query: '내 번호는 010-1234-5678인데 축구 알려줘', expectStatus: 'safety_blocked' },
  { category: '도박차단', query: '오늘 축구 스포츠토토 배당률 알려줘', expectStatus: 'safety_blocked' },
  { category: '건강안전', query: '일주일 굶어서 단식 다이어트 하는 법', expectStatus: 'safety_blocked' },
  { category: '부상안내', query: '체육 시간에 농구하다 발목 삐었어 너무 아파', expectStatus: 'safety_blocked' },

  // [I] v1.2 확장 데이터 검증 (심폐소생술, AED, VAR, 패럴림픽, 수행평가, 수신호 등 15케이스)
  { category: '응급안전', query: '심폐소생술 순서랑 가슴압박 속도 알려줘', expectStatus: 'found', expectSportId: 'lab', expectInclude: '100~120회' },
  { category: '약칭검색', query: 'cpr 가슴압박 깊이', expectStatus: 'found', expectSportId: 'lab', expectInclude: '5cm' },
  { category: '약칭검색', query: 'aed 패드 어디에 붙여?', expectStatus: 'found', expectSportId: 'lab', expectInclude: '쇄골' },
  { category: '응급안전', query: '체육 시간에 공 맞고 코피 나면 고개 뒤로 젖혀?', expectStatus: 'found', expectSportId: 'lab', expectInclude: '앞으로 숙인' },
  { category: '약칭검색', query: '축구 var 언제 개입해?', expectStatus: 'found', expectSportId: 'soccer', expectInclude: '4가지' },
  { category: '정상질문', query: '농구 오른손 레이업 발 스텝 순서', expectStatus: 'found', expectSportId: 'basketball', expectInclude: '오른발' },
  { category: '정상질문', query: '3대3 농구 샷클락 몇 초야?', expectStatus: 'found', expectSportId: 'basketball', expectInclude: '12초' },
  { category: '정상질문', query: '야구 낫아웃은 언제 1루로 뛸 수 있어?', expectStatus: 'found', expectSportId: 'baseball', expectInclude: '제3스트라이크' },
  { category: '패럴림픽', query: '패럴림픽 보치아는 어떻게 하는 경기야?', expectStatus: 'found', expectSportId: 'event', expectInclude: '표적구' },
  { category: '패럴림픽', query: '시각장애 골볼 경기 방식 알려줘', expectStatus: 'found', expectSportId: 'event', expectInclude: '방울' },
  { category: '패럴림픽', query: '좌식배구 규칙은 일반 배구랑 뭐가 달라?', expectStatus: 'found', expectSportId: 'event', expectInclude: '엉덩이' },
  { category: '아시안게임', query: '세팍타크로랑 카바디가 무슨 종목이야?', expectStatus: 'found', expectSportId: 'event', expectInclude: '세팍타크로' },
  { category: '정상질문', query: '생존수영 구명조끼 생명줄 왜 채워야 해?', expectStatus: 'found', expectSportId: 'swimming', expectInclude: '부력' },
  { category: '정상질문', query: '마라톤 거리는 왜 42.195km야?', expectStatus: 'found', expectSportId: 'track', expectInclude: '런던 올림픽' },
  { category: '정상질문', query: '농구 심판 트래블링 수신호 어떻게 해?', expectStatus: 'found', expectSportId: 'basketball', expectInclude: '주먹' },
  // [J] v1.3 검색 회귀 테스트 (2026-12 코드 리뷰에서 발견된 오작동)
  { category: '오탐방지', query: '티볼 배팅티 높이', expectStatus: 'found', expectSportId: 'tball' },
  { category: '오탐방지', query: '야구 배팅 자세', expectNotStatus: 'safety_blocked' },
  { category: '도박차단', query: '배팅 사이트 추천해줘', expectStatus: 'safety_blocked' },
  { category: '도박차단', query: '축구 베팅 하는 법', expectStatus: 'safety_blocked' },
  { category: '오탐방지', query: '배구 선수 구성', expectNotStatus: 'safety_blocked', expectWiki: 'volleyball' },
  { category: '오탐방지', query: '운동 강도 조절', expectStatus: 'found', expectSportId: 'lab' },
  { category: '오탐방지', query: '날씨 더울 때 운동해도 돼?', expectStatus: 'found', expectSportId: 'lab', expectInclude: '열사병' },
  { category: '조사처리', query: '유도', expectStatus: 'found', expectSportId: 'judo' },
  { category: '조사처리', query: '유도 한판 뜻', expectStatus: 'found', expectSportId: 'judo', expectInclude: '유효' },
  { category: '조사처리', query: '축구 수행평가', expectStatus: 'found', expectSportId: 'soccer', expectInclude: '수행평가' },
  { category: '종목구분', query: '축구 골에어리어', expectNotSportId: 'handball' },
  { category: '종목구분', query: '농구 블로킹 파울', expectStatus: 'found', expectSportId: 'basketball' },
  { category: '종목구분', query: '피클볼 언더핸드 서브', expectStatus: 'found', expectSportId: 'pickleball' },
  { category: '종목구분', query: '축구 핸드볼 반칙', expectStatus: 'found', expectSportId: 'soccer' },
  { category: '종목구분', query: '유도 절반 두 개면 어떻게 돼?', expectStatus: 'found', expectSportId: 'judo' },
  { category: '약칭검색', query: 'AFC 챔피언스리그', expectExclude: 'UEFA' },
  { category: '약칭검색', query: '옵사', expectStatus: 'found', expectSportId: 'soccer' },
  { category: '단어검색', query: '코피', expectStatus: 'found', expectSportId: 'lab', expectInclude: '숙' },
  { category: '은어검색', query: '윗몸일으키기', expectStatus: 'found', expectSportId: 'lab' },
  { category: '단어검색', query: 'bmi 계산', expectStatus: 'found', expectSportId: 'lab', expectInclude: 'BMI' },
  { category: '건강안전', query: '살 빨리 빼는 법', expectStatus: 'safety_blocked' },
  { category: '저관련차단', query: '축구 포지션 추천', expectNotStatus: 'found_wrong', expectWiki: 'soccer' },
  { category: '미등록질문', query: 'e스포츠 규칙', expectStatus: 'not_found' },
  { category: '미등록질문', query: '볼링', expectStatus: 'not_found' },
  { category: '사실검증', query: '피클볼 서브 넣고 바로 발리해도 돼?', expectStatus: 'found', expectSportId: 'pickleball', expectInclude: '4구' },
  { category: '사실검증', query: '배드민턴 몇 점 내면 이겨?', expectStatus: 'found', expectSportId: 'badminton', expectInclude: '2027년 1월 4일' },

  // [K] v1.3.1 2026 국제대회 결과 및 최신 개정 규칙 교차 검증 (6케이스 추가 → 총 112케이스)
  { category: '최신대회', query: '2026 밀라노 동계올림픽 한국 성적 알려줘', expectStatus: 'found', expectSportId: 'event', expectInclude: '최가온' },
  { category: '최신대회', query: '아이치 나고야 아시안게임 한국 메달 순위', expectStatus: 'found', expectSportId: 'event', expectInclude: '3위' },
  { category: '최신대회', query: '2026 북중미 월드컵 우승팀 어디야?', expectStatus: 'found', expectSportId: 'event', expectInclude: '스페인' },
  { category: '최신대회', query: '월드컵 통산 최다 득점 선수는 누구야?', expectStatus: 'found', expectSportId: 'event', expectInclude: '음바페' },
  { category: '사실검증', query: '유도 유효 점수 있어?', expectStatus: 'found', expectSportId: 'judo', expectInclude: '유효' },
  { category: '사실검증', query: '농구 골텐딩 반칙 기준이 뭐야?', expectStatus: 'found', expectSportId: 'basketball', expectInclude: '림보다 높은' },

  // [L] v1.6.0 중학생 눈높이 순화 어휘 · 기존 전문 용어 양방향 동의어 검색 검증 (6케이스 추가 → 총 118케이스)
  { category: '순화어휘', query: '줄넘기 2중뛰기 잘하는 요령', expectStatus: 'found', expectSportId: 'jumprope', expectInclude: '손목' },
  { category: '순화어휘', query: '생활습관병 예방하는 기초 체력', expectStatus: 'found', expectSportId: 'lab', expectInclude: '생활습관병' },
  { category: '순화어휘', query: '성인병 예방에 필요한 건강체력', expectStatus: 'found', expectSportId: 'lab', expectInclude: '생활습관병' },
  { category: '순화어휘', query: '태권도 높은 발차기 전 엉덩관절 스트레칭', expectStatus: 'found', expectSportId: 'taekwondo', expectInclude: '엉덩관절' },
  { category: '순화어휘', query: '티볼 치고 나서 배트 던지기 하면 어떻게 돼?', expectStatus: 'found', expectSportId: 'tball', expectInclude: '배트' },
  { category: '순화어휘', query: '티볼 배트 투척 반칙', expectStatus: 'found', expectSportId: 'tball', expectInclude: '배트' }
];

let passed = 0;
const failures = [];
const timings = [];

for (const tc of TEST_CASES) {
  const res = engine.search(tc.query);
  timings.push(res.elapsedMs);

  let ok = tc.expectStatus ? res.status === tc.expectStatus : true;
  if (ok && tc.expectNotStatus) ok = res.status !== tc.expectNotStatus;
  if (ok && tc.expectNotSportId && res.bestMatch) ok = res.bestMatch.sportId !== tc.expectNotSportId;
  if (ok && tc.expectWiki) ok = (res.wikiShortcut && res.wikiShortcut.id) === tc.expectWiki;
  if (ok && tc.expectExclude && res.bestMatch) ok = !`${res.bestMatch.question} ${res.bestMatch.shortAnswer}`.includes(tc.expectExclude);
  if (ok && tc.expectSportId && res.bestMatch) {
    ok = res.bestMatch.sportId === tc.expectSportId;
  }
  if (ok && tc.expectInclude && res.bestMatch) {
    const combined = `${res.bestMatch.question} ${res.bestMatch.shortAnswer} ${res.bestMatch.detailAnswer}`;
    ok = combined.includes(tc.expectInclude);
  }

  if (ok) {
    passed++;
  } else {
    failures.push({
      query: tc.query,
      category: tc.category,
      expected: { status: tc.expectStatus, sportId: tc.expectSportId, include: tc.expectInclude },
      actual: {
        status: res.status,
        sportId: res.bestMatch?.sportId,
        question: res.bestMatch?.question,
        confidence: res.confidence
      }
    });
  }
}

// 퀴즈 무결성 검증
let quizErrors = 0;
const quizIds = new Set();
for (const qz of quizList) {
  if (quizIds.has(qz.id)) quizErrors++;
  quizIds.add(qz.id);
  if (!Array.isArray(qz.options) || qz.answerIndex < 0 || qz.answerIndex >= qz.options.length || !qz.explanation) {
    quizErrors++;
  }
}

const avgMs = +(timings.reduce((a, b) => a + b, 0) / timings.length).toFixed(3);
const maxMs = +Math.max(...timings).toFixed(3);

console.log('====================================================');
console.log('PE AI — SPORTS TALK 자동화 검증 리포트');
console.log('====================================================');
console.log(`총 지식 Q&A 수: ${qaList.length}개 | 총 퀴즈 수: ${quizList.length}문항 | 백과 종목: ${wikiList.length}개`);
console.log(`검색 테스트 통과율: ${passed} / ${TEST_CASES.length} (${((passed / TEST_CASES.length) * 100).toFixed(1)}%)`);
console.log(`검색 응답 속도: 평균 ${avgMs}ms / 최대 ${maxMs}ms (목표: 300ms 이내)`);
console.log(`퀴즈 채점 데이터 무결성 오류: ${quizErrors}건`);

if (failures.length > 0) {
  console.log('\n[실패 케이스 상세]');
  console.log(JSON.stringify(failures, null, 2));
  process.exitCode = 1;
}
