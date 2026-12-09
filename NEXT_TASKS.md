# NEXT_TASKS.md — 학교 PC 이어서 개발하기 (교실 투입 고도화 로드맵)

> **학교 PC에서 작업 재개 방법**: Antigravity(또는 Claude Code / Cursor)를 열고  
> **`"AGENTS.md와 NEXT_TASKS.md를 읽고 Step 1부터 순서대로 진행해줘"`** 라고 지시하면 집에서 검토한 진단 결과와 검증된 유튜브 영상 ID 목록을 그대로 이어받아 즉시 작업합니다.

---

## 0. 현재 완료 상태 (`v1.6.0` 완료 — Step 1 ~ Step 3 전 항목 반영 완료)

- **핵심 데이터**: 백과 `29종목`, Q&A `504건`, 퀴즈 `303문항`, 대회 `17개`, 교과·PAPS `18단원`, 검증 영상·슬롯 `27건`(`data/videos.json`, oEmbed 실측 검증 `23건` + 교사 연결 슬롯 `4건`) 검증 완료 (`npm run validate-data`, `npm test` 112/112, `e2e-integration-test.mjs` 전원 통과)
- **v1.6.0 완료 기능**:
  - [x] **Step 1 완료**: 중학생 눈높이 어휘 순화(70건), 3줄 초과 줄글 개조식 압축(126건), 백과 29종목·교과 18단원 상단 4단 수업 브리핑 카드(`classBriefing`) 탑재
  - [x] **Step 2 완료**: 해시 라우팅 및 모달 `뒤로가기` 앱 이탈 방지, 전역 오류 복구 배너·Wi-Fi 단절 오프라인 폴백, 1920×1080 전자칠판 집중 모드(사이드바 접기·22~26px 고대비), 모바일 접이식 목차 바, 외부 협회 링크 전수 HTTPS 전환
  - [x] **Step 3 완료**: `data/videos.json` 분리 및 `youtube-nocookie` 칠판 극장 플레이어(새 탭·추천 검색어·오프라인 모션 시범기 3중 폴백 버튼 상시 제공) 탑재
- **무서버 단독 실행 파일**: `PE_AI_SPORTS_TALK_단독실행용.html` (`v1.6.0` 기준 최신 빌드 완료)

---

## 1. 다음 진행할 3단계 작업 계획 (교실 수업 무중단 투입 기준)

### Step 1 — 중학생(중1~중3) 눈높이 어휘 순화 및 4단 수업 브리핑 구조화
1. **딱딱한 전문·행정 용어 56건 쉬운 한국어 순화** (`data/sports-wiki.json`, `data/sports-lab.json`, `data/qa-database.json` 직접 수정 — `scripts/build-*-data.mjs` 실행 금지):
   - `견갑골` → **날개뼈**, `고관절` → **엉덩관절(골반)**, `후두부` → **뒤통수**
   - `전도 사고` → **넘어져 다치는 사고**, `관절 가동 범위(ROM)` → **관절이 부드럽게 움직이는 범위**
   - `신전 반사` → **근육이 놀라 오히려 오그라드는 반사 작용**, `단일 수축` → **한 번에 힘을 내는 동작**
   - `성인병` → **생활습관병**, `비신사적 행위` → **스포츠 매너에 어긋나는 행동**, `배급/체류/이탈/삼갑니다` → **패스/머무름/벗어남/피합니다**
2. **3줄 초과 긴 줄글(103건) 개조식 압축**: 교실 화면에서 첫 2줄 안에 핵심 결론이 읽히도록 문장 분리.
3. **수업 브리핑 4단 카드 추가** (`종목 백과` 29종목 · `교과·PAPS` 18단원 상단):
   - ① 핵심 동작 포인트 (최대 3개)
   - ② 자주 하는 실수와 교정법
   - ③ 필수 안전 수칙
   - ④ 수업 확인 질문 (1~2개, 클릭 시 정답 표시)

### Step 2 — 기계적 안정화 및 1920×1080 교실 디스플레이 최적화
1. **브라우저/태블릿 `뒤로가기` 앱 이탈 방지**: `js/app.js`의 `navigateTo()`에 URL 해시(`#wiki`, `#game` 등) 및 `hashchange`/`popstate` 연동, 전체화면 퀴즈·영상 모달이 열려 있을 때 뒤로가기 시 모달만 닫히도록 처리.
2. **전역 에러 바운더리 및 오프라인 폴백**: `window` 전역 `error` / `unhandledrejection` 복구 안내 배너 추가, 학교 Wi-Fi 단절(`!navigator.onLine`) 시 영상 모달에서 즉시 내장 모션 시범기·새 탭·검색어 폴백 안내.
3. **1920×1080 전자칠판 수업 집중 모드**: `전자칠판` 토글 켜짐 시 좌측 사이드바 접기(본문 전체폭 확장) 및 핵심 포인트 `22~26px` 고대비 확대.
4. **소형 모바일(360~414px) 접이식 목차**: 모바일에서 백과·교과의 `.master-pane`이 상단 240px을 고정 차지하지 않도록 접이식 선택 바로 전환.
5. **외부 협회 링크 HTTPS 정리**: 비보안 `http://` 협회 링크 6건을 `https://` 또는 검증된 공식 경로로 정리.

### Step 3 — `data/videos.json` 데이터 분리 및 안전 유튜브 플레이어 탑재
- 컴포넌트 내 하드코딩을 제거하고 `data/videos.json`으로 분리 (`sw.js`, `scripts/build-standalone.mjs`의 `window.__PE_AI_PRELOADED_DATA__`, `scripts/validate-data.mjs`, `scripts/e2e-integration-test.mjs` 동시 반영).
- 필수 스키마: `id`, `sportId`, `topic`, `title`, `channel`, `youtubeId`, `startSec`, `endSec`, `durationLabel`, `teachingTip`, `searchQuery`, `status` (`"verified"` | `"needs_teacher_link"`), `verified` (`true` | `false`).
- 플레이어: `https://www.youtube-nocookie.com/embed/{youtubeId}?rel=0&modestbranding=1&start={startSec}&end={endSec}` + 하단 **`유튜브 새 탭에서 열기`** · **`추천 검색어로 바로 찾기`** · **`오프라인 모션 시범기`** 버튼 상시 제공.

---

## 2. YouTube `oEmbed` (`HTTP 200`) 실측 검증 완료 후보 영상 목록

아래 21개 영상은 모두 `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={ID}&format=json` 호출에서 **`HTTP 200 OK`(실존 + 공개 + 외부 임베드 허용 + 제목·채널 일치)**가 확인된 실제 영상입니다. (`oEmbed 401` 임베드 차단 영상 `9hS3jn7hEFY`, `SQDlItBkAQE`는 제외 완료)

| 슬롯 ID | `sportId` | 단원 / 주제 | `youtubeId` | 검증된 채널명 (`author_name`) | 검증된 실제 영상 제목 |
|---|---|---|---|---|---|
| `VID-WARMUP` | `lab` | 동적 준비운동 | `LtucMnBTXyo` | 부천시장애인종합복지관 | [국민체력 100] 유연성 운동 - 루틴 프로그램 (동적 스트레칭) |
| `VID-COOL` | `lab` | 정적 정리운동 | `NYs2U0Q1UlU` | 부천시장애인종합복지관 | [국민체력 100] 유연성운동 - 루틴 프로그램 (정적 스트레칭) |
| `VID-CPR` | `lab` | 심폐소생술 · AED | `kfVkY_hMKwM` | 질병관리청 아프지마TV | [생명을 살리는 심폐소생술] 11. 심폐소생술과 자동심장충격기(AED)의 적용 |
| `VID-AED` | `lab` | AED 사용법 | `b4XAPbxcEZk` | 질병관리청 아프지마TV | [생명을 살리는 심폐소생술] 6. 자동심장충격기(AED)는 이렇게 사용합니다. |
| `VID-PAPS` | `lab` | PAPS 왕복오래달리기 | `FcF1O1Edx6E` | P.E. TIME! 체육시간 | PAPS 심폐지구력 측정(1/2) - 왕복 오래달리기(셔틀런) |
| `VID-SOCCER-1` | `soccer` | 축구 수업 입문 | `bW81BHxx2Hc` | 학교체육진흥회 | [중학교 학교스포츠클럽 활동] 축구_01차시_학교스포츠클럽과 축구의 만남: 시작부터 즐기기 |
| `VID-SOCCER-2` | `soccer` | 인사이드 패스 | `fKlM-fdtcrY` | 소녀일우 | [체육온라인수업] 축구 1차시 \| 인사이드패스 \| 축구기본기 \| 체육수업 \| |
| `VID-SOCCER-3` | `soccer` | 오프사이드 규칙 | `k3X0dhsWgm4` | 쌤클라우드 ssaemcloud | [초등 5분 상식] 축구 ‘오프사이드’가 뭐예요? \| 그림으로 보는 스포츠 규칙 |
| `VID-BBALL` | `basketball` | 농구 레이업슛 | `pJiuiTUnAyo` | 학교체육tv | 농구 레이업과 골밑슛 정복하기, 체대입시 농구 Korean High school basketball class |
| `VID-VBALL` | `volleyball` | 배구 언더핸드 패스 | `70IRk53XpmE` | 도형주 | [2020 여의도중 온라인 체육수업] 배구 언더핸드패스 익히기 |
| `VID-BADM-1` | `badminton` | 배드민턴 하이클리어 | `dyTLJMoMFVM` | 학교체육진흥회 | [중학교 학교스포츠클럽 활동] 배드민턴_4주제_하이클리어 더 높고 더 경쾌하게 |
| `VID-BADM-2` | `badminton` | 하이클리어 스텝·타법 | `g2cQhv4Z1W4` | EBS 평생학교 | [#EBS평생학교] 3강 하이 클리어 스텝과 타법│박인호의 배워서 바로 써먹는 배드민턴 |
| `VID-TT` | `tabletennis` | 탁구 푸시·랠리 | `4mZaLyMUXwI` | 학교체육진흥회 | [중학교 학교스포츠클럽 활동] 탁구_7주제_배려 탁구4: 푸시 푸시 |
| `VID-PICKLE` | `pickleball` | 피클볼 경기규칙 | `-a_ISv6UFjE` | 훈쌤커버리 | [수업영상] 피클볼 경기방법 및 규칙 |
| `VID-TCHOUK` | `tchoukball` | 츄크볼 기초 규칙 | `D0fG6-D40yY` | 체육교사김정민 | 체육수업-츄크볼(추크볼) 경기 규칙 기초편[국제규정참고] |
| `VID-KINBALL` | `kinball` | 킨볼 규칙 총정리 | `7uGC0XgM3ck` | 훈쌤커버리 | [수업영상] 킨볼(Kinball). 영상 하나로 끝내기(경기방법&경기규칙) |
| `VID-TBALL` | `tball` | 티볼 경기 규칙 | `qbSVZyMLzXc` | 정규헌 선생님 | 온라인 학습[티볼]Ep 2. 티볼 규칙 알아보기 |
| `VID-DISC` | `flyingdisc` | 얼티밋 5분 규칙 | `rtugYR-8cdM` | 체인지정쌤 | 플라잉디스크 얼티미트 5분 정리 · 규칙·득점·턴오버·스피릿 |
| `VID-FLOOR` | `floorball` | 플로어볼 협회 규정 | `qvK5iF1fTJI` | 체육교사김정민 | 체육수업-플로어볼 경기 규칙(대한플로어볼협회규정 참고) |
| `VID-RELAY` | `track` | 육상 배턴 터치 | `m4wrvGRap8s` | 건강한신체활동연구소 | [달리기총정리] \| 육상프로그램 ep.4 배턴패스기술 |
| `VID-JUMP` | `jumprope` | 줄넘기 2중뛰기 | `MVV1huU1vYQ` | 체육은 영화처럼 | 개인 줄넘기 _ 2중 뛰기, 2중 뛰기 릴레이 |
| `VID-SWIM` | `swimming` | 생존수영 구명조끼 | `u1IKD5SAuCE` | 학교체육진흥회 | 교실에서 배우는 생존수영 - 3차시 '구명조끼 착용법' |
| `VID-JUDO` | `judo` | 유도 기본 낙법 | `tQFhdrQe4YE` | 동두천시 | 쉽게 배우는 기본낙법 2011 01 12 |

- **교사 직접 연결 슬롯 (`status: "needs_teacher_link"`, `verified: false`, `youtubeId: ""`)**: `futsal`(풋살), `handball`(핸드볼), `netball`(넷볼), `archery`(양궁) 등 임베드 검증 영상이 없는 슬롯은 가짜 ID를 절대 넣지 않고 URL 붙여넣기 슬롯으로 제공.
