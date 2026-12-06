# PE AI — SPORTS TALK

> **슬로건**: 스포츠를 배우고 즐기는 새로운 방법  
> **대상**: 대한민국 중학교 1~3학년 학생 및 체육교사  
> **운영 비용**: **0원** (유료 생성형 AI API 호출 0회 · 별도 API 키 불필요 · 로그인/개인정보 수집 없음)

---

## 1. 프로젝트 소개

**PE AI — SPORTS TALK**는 중학교 체육 수업(체육관·운동장·교실)과 학생 자기주도 학습에서 즉시 활용할 수 있도록 설계된 **반응형 스포츠 교육 웹 플랫폼(PWA)** 입니다.

외부 유료 생성형 AI API에 의존하지 않고, 공인 경기규칙과 2022 개정 체육과 교육과정·PAPS 매뉴얼을 바탕으로 검증된 **자체 스포츠 지식 데이터베이스**와 **한국어 특화 스포츠 검색 엔진**으로 브라우저 내에서 1ms 내외의 초고속 응답을 제공합니다.

## 2. 8대 핵심 메뉴 구성

1. **HOME (메인 화면)**: 통합 검색창, 추천 질문, 오늘의 스포츠 상식, 오늘의 1분 퀴즈, 이번 학기 중점 수업 종목, 인기 종목·대회 바로가기
2. **SPORTS TALK (체육 전문 챗봇)**: 띄어쓰기·오타·초성·줄임말 보정 자연어 검색, 종목 문맥 구분, 핵심·상세 답변, 공식 출처·확인일 표시, 개인정보·도박·부상 안전 가이드라인 탑재
3. **SPORTS WIKI (스포츠 백과사전)**: 구기(10)·뉴스포츠(8)·기타(11) 총 **29개 종목** 전수 수록, **공식 규칙 vs 학교 체육 변형 규칙** 비교, 29종목 전체 전용 **SVG 경기장·전술 도식**
4. **SPORTS EVENT (스포츠 이벤트)**: 올림픽·패럴림픽·아시안게임·월드컵·EPL·K리그·NBA·KBL·MLB·KBO·V리그 등 **17개 대회** 정보 및 공식 링크
5. **SPORTS QUIZ (체육 퀴즈)**: **303문항**(OX 100 + 4지선다 203), 8개 카테고리, 난이도·문항 수·20초 타이머·연속 정답 보너스·오답노트 복습
6. **SPORTS LAB (체육 교과 학습)**: 2022 개정 체육과 교육과정 및 PAPS **18개 핵심 학습 단원**, SVG 인포그래픽, 단원별 즉석 확인 문제
7. **SPORTS GAME (체육 학습 게임)**: 종목 추리, 규칙 OX 서바이벌, 용어 카드 매칭, 축구 오프사이드 판정, 농구 반칙 판정, 경기장 위치 맞히기, 전술 배치 시뮬레이터, 스포츠 월드컵 16강, 60초 스피드 퀴즈 **9종 전수 구현**
8. **TEACHER MODE (교사용 관리 기능)**: 수업 종목 설정, Q&A·퀴즈 코드 수정 없는 추가/편집, **전자칠판 전체화면 퀴즈쇼**, **오프라인 QR코드 생성**, 학습지 A4 인쇄, **엑셀(CSV)·JSON 입출력**

## 3. 기술 스택 선정 배경

React/Vite 및 Fuse.js/MiniSearch 등 후보 기술을 검토한 결과, 학교 현장의 유지보수 편의성·제로 빌드 배포·초경량 로딩·한국어 조사/초성 처리 정확도를 극대화하기 위해 다음 구조를 채택했습니다.

- **프론트엔드**: Semantic HTML5 + Modern CSS3(CSS Variables, Grid/Flexbox, Light/Dark/Whiteboard/Print 테마) + Vanilla ES Modules JavaScript
- **한국어 검색 엔진**: 자체 구현 `SportsSearchEngine` (`js/korean-search.js` — 동의어 사전 + 조사 제거 + 무띄어쓰기 복합문 분해 + 한글 자모 편집거리 오타 보정 + 초성 검색 + 종목 문맥 가중치)
- **데이터베이스**: 정적 검증 JSON (`data/*.json`) + 브라우저 `localStorage` 전용 네임스페이스 (`pe_ai_sportstalk_v1_*`)
- **시각화 및 유틸리티**: 인라인 벡터 SVG 도식 (`js/svg-diagrams.js`) + 순수 JS ISO QR 코드 생성기 (`js/qr-svg.js`) + PWA 오프라인 캐시 (`sw.js`)

## 4. 빠른 실행 방법

Node.js(v18 이상)가 설치된 환경에서 별도의 외부 패키지(`npm install`) 설치 없이 바로 실행됩니다.

```powershell
# 1. 로컬 개발 서버 실행 (http://localhost:4173)
npm start

# 2. 112개 한국어 검색 정확도·안전 필터 테스트 실행
npm test

# 3. 데이터 스키마 및 보안(API 키 미포함) 무결성 검증
npm run validate-data

# 4. 서버 없이 USB·전자칠판에서 더블클릭만으로 실행되는 단일 HTML 파일 생성
npm run build-standalone
```

## 5. 디렉터리 구조

```text
pe-ai-sports-talk/
├── index.html                 # 반응형 앱 메인 셸 (PC 사이드바 + 모바일 하단 탭)
├── PE_AI_SPORTS_TALK_단독실행용.html # 무서버 USB·전자칠판 오프라인 단일 실행 파일
├── manifest.webmanifest       # 스마트폰 홈 화면 추가용 PWA 매니페스트
├── sw.js                      # 오프라인 학습·검색 지원 서비스 워커
├── css/
│   └── style.css              # 스포츠 테마 디자인 시스템 (라이트·다크·전자칠판·인쇄)
├── js/
│   ├── config.js              # [교사용 상단 설정] 수업 종목, 배점, 공지 문구 설정
│   ├── icons.js               # 자체 내장 선형 벡터 아이콘 모음
│   ├── korean-search.js       # 한국어 스포츠 검색 엔진 및 학생 안전·개인정보 필터
│   ├── svg-diagrams.js        # 종목별 경기장 규격·전술 및 체육교과 SVG 도식
│   ├── qr-svg.js              # 외부 API 전송 없는 자체 QR 코드 SVG 생성기
│   ├── games.js               # 교육용 인터랙티브 체육 게임 9종
│   └── app.js                 # 8대 핵심 메뉴 상태 관리 및 UI 컨트롤러
├── data/
│   ├── sports-wiki.json       # 29개 스포츠 종목 백과사전 데이터
│   ├── sports-events.json     # 17개 국내외 스포츠 이벤트 데이터
│   ├── sports-lab.json        # 18개 체육 교과·PAPS 학습 데이터
│   ├── qa-database.json       # 504개 핵심 질문·답변 데이터
│   └── quiz-bank.json         # 303개 체육 퀴즈 은행 데이터
└── scripts/
    ├── dev-server.mjs         # 로컬 정적 웹 서버
    ├── build-standalone.mjs   # 오프라인 단독 실행 HTML 번들 생성기
    ├── run-tests.mjs          # 112케이스 검색 정확도·응답 속도 테스트
    ├── validate-data.mjs      # 데이터 스키마 및 보안 점검 스크립트
    └── e2e-integration-test.mjs # HTTP·SVG·QR·퀴즈 통합 검증 스크립트
```
