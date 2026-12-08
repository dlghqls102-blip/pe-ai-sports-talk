# AGENTS.md — AI 코딩 에이전트 협업 가이드

이 문서는 Antigravity, Claude Code, Cursor, Codex 등 다른 AI 코딩 도구가 **PE AI — SPORTS TALK** 프로젝트를 이어받아 개발할 때 반드시 지켜야 할 원칙과 기술 규칙을 정의합니다.

## 1. 절대 준수 원칙 (Guardrails)

1. **유료 AI API 호출 절대 금지**: 런타임에 OpenAI, Gemini, Anthropic 등 외부 생성형 AI API나 유료 스포츠 데이터 API를 호출하는 코드를 절대 추가하지 마십시오. 운영 토큰 비용은 항상 **0원**이어야 합니다.
2. **학생 개인정보 수집·전송 금지**: 학생의 이름, 학번, 전화번호, 주소, 학교명을 입력받거나 외부 서버·분석 도구(Google Analytics 등)로 전송하지 마십시오.
3. **타 프로젝트와 완전 분리**: 기존 `HOBIN DESK` 및 다른 프로젝트의 저장소·파일·`localStorage` 키를 건드리지 마십시오. 본 프로젝트는 `pe_ai_sportstalk_v1_*` 전용 키만 사용합니다.
4. **환각 및 미검증 사실 생성 금지**: 확인되지 않은 경기 결과나 규칙을 임의로 작성하지 마십시오. 모든 지식 항목은 `verified: true`, `source`, `verifiedDate`를 포함해야 합니다.
5. **프론트엔드 직관성 유지**: 복잡한 번들러나 백엔드 서버 없이 정적 호스팅(GitHub Pages 등)에서 즉시 동작하는 Vanilla ES Modules + JSON 구조를 유지하십시오.

## 2. 핵심 모듈 수정 가이드

- **교사용 학기 설정 변경**: `js/config.js` 상단의 `TEACHER_CONFIG` 객체만 수정하면 기본 추천 종목, 공지, 퀴즈 배점이 전체 반영됩니다.
- **동의어·줄임말·종목 판별 추가**: `js/korean-search.js`의 `SYNONYM_MAP` 및 `SPORT_DETECTORS` 배열에 정규식/키워드를 추가한 뒤 반드시 `npm test`를 실행해 기존 112개 케이스 회귀 오류가 없는지 확인하십시오.
- **데이터 수정 주의**: v1.3.0부터 `data/*.json`을 직접 수정했습니다. `scripts/build-*-data.mjs`·`expand-phase2-data.mjs`·`polish-natural-tone.mjs`에는 덮어쓰기 방지 가드가 걸려 있으니 강제 실행하지 마십시오.
- **새 종목 경기장 도식 추가**: `js/svg-diagrams.js`의 `renderCourtSVG(type)` 스위치에 `viewBox="0 0 420 250"` 규격의 인라인 SVG를 추가하고 `data/sports-wiki.json`의 `courtDiagramType`에 연결하십시오.

## 3. 코드 변경 후 필수 검증 명령어

모든 수정 작업 후 커밋 전에 아래 세 명령어가 모두 `exit code 0`으로 통과해야 합니다.

```powershell
npm run validate-data
npm test
node scripts/e2e-integration-test.mjs
```

## 4. 집 ↔ 학교 PC 이어서 개발하기

현재 진행 중인 차기 작업 계획과 사전 검증된 교육용 유튜브 영상 ID 목록은 루트의 **`NEXT_TASKS.md`** 및 **`PROJECT_STATUS.md`**에 기록되어 있습니다. 새 PC에서 저장소를 클론한 뒤 작업을 이어갈 때는 먼저 `NEXT_TASKS.md`를 확인하십시오.
