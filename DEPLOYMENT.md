# DEPLOYMENT.md — 무료 배포 및 운영 가이드

**PE AI — SPORTS TALK**는 별도의 백엔드 서버나 데이터베이스 서버, API 환경변수가 전혀 필요 없는 **100% 정적 웹앱(Static PWA)** 이므로 **GitHub Pages**, **Cloudflare Pages**, **Netlify** 등에서 영구 무료(월 0원)로 호스팅할 수 있습니다.

> ⚠️ **중요**: 외부 공개 배포 및 GitHub 원격 저장소 생성·푸시는 반드시 선생님의 최종 확인 및 승인 후 진행합니다.

---

## 1. 로컬 PC·전자칠판에서 실행하기 (2가지 방법)

### 방법 A — USB 파일 하나만으로 무서버 실행 (가장 간편!)
폴더 안의 **`PE_AI_SPORTS_TALK_단독실행용.html`** 파일 하나만 USB나 메신저로 교실 전자칠판 PC에 옮긴 뒤 **더블클릭**하면 인터넷이나 Node.js 설치 없이도 모든 챗봇·백과·퀴즈·게임·교사모드가 100% 똑같이 작동합니다!
*(데이터 수정 후 단독 실행 파일을 다시 만들 때는 `npm run build-standalone` 실행)*

### 방법 B — 로컬 개발 서버로 실행 (PWA 점검용)
```powershell
cd "c:\Users\dlghq\Desktop\체육 챗봇 개발"
npm start
```
브라우저에서 **`http://localhost:4173`** 으로 접속합니다.

---

## 2. GitHub Pages 무료 자동 배포 절차 (GitHub Actions 연동 완료 · 월 비용 0원)

현재 폴더에는 이미 독립 로컬 Git 저장소(`main` 브랜치)와 자동 검증·배포 워크플로(`.github/workflows/deploy.yml`)가 준비되어 있습니다! 기존 `HOBIN DESK` 등 다른 프로젝트와 완전히 분리된 **새 빈 저장소**(예: `pe-ai-sports-talk`)만 GitHub 웹에서 만든 뒤 아래 두 줄만 실행하시면 됩니다.

```powershell
# 1. GitHub에서 새 빈 저장소(예: pe-ai-sports-talk) 생성 후 원격 주소 연결 및 푸시
git remote add origin https://github.com/dlghqls102-blip/pe-ai-sports-talk.git
git push -u origin main
```

2. GitHub 저장소 상단 **`Settings`** → 좌측 **`Pages`** 메뉴로 이동합니다.
3. **Build and deployment** → **Source** 를 **`GitHub Actions`** 로 선택합니다.
4. 이제 코드를 푸시할 때마다 자동으로 데이터·보안 검증(`validate-data` + `112케이스 검색 테스트`)을 거친 뒤 **`https://dlghqls102-blip.github.io/pe-ai-sports-talk/`** 주소로 무료 배포됩니다!
6. 발급된 주소를 앱 내 **`[TEACHER · 교사모드] → [접속 QR코드 & 학습지 인쇄]`** 에 입력하면 학생들이 스마트폰으로 스캔해 홈 화면에 앱처럼 추가(PWA)할 수 있는 QR코드가 즉시 만들어집니다.

---

## 3. 집 ↔ 학교 PC에서 GitHub로 이어서 개발하기

외부 패키지(`npm install`)가 전혀 없는 순수 Node.js + Vanilla JS 구조이므로, 학교 PC에 **Git**과 **Node.js(v18 이상)**만 있으면 1분 안에 똑같은 개발 환경이 복원됩니다.

### ① 학교 PC에서 처음 내려받을 때 (최초 1회)
```powershell
git clone https://github.com/dlghqls102-blip/pe-ai-sports-talk.git
cd pe-ai-sports-talk
npm start
```
- AI 코딩 도구(Antigravity, Claude Code, Cursor 등)를 열고 **`"AGENTS.md와 NEXT_TASKS.md를 읽고 이어서 진행해줘"`** 라고 입력하면 집에서 검토하던 작업 맥락과 검증된 데이터 목록을 그대로 이어받아 개발합니다.

### ② 작업이 끝날 때 (집 또는 학교에서 퇴근 전)
```powershell
npm run build-standalone
npm run validate-data
npm test
git add -A
git commit -m "작업 요약"
git push
```

### ③ 다른 장소에 도착해 작업을 시작할 때
```powershell
git pull
npm start
```

---

## 4. 예상 운영 비용 산출

| 항목 | 사용 기술 | 월 예상 비용 |
|---|---|---:|
| AI 질의응답 토큰 비용 | 브라우저 내장 `SportsSearchEngine` (외부 AI 호출 0회) | **0원** |
| 웹 호스팅 및 트래픽 | GitHub Pages 정적 호스팅 (학생 동시 접속 시에도 AI 서버 병목 없음) | **0원** |
| 데이터베이스 서버 | 정적 JSON + 사용자 브라우저 `localStorage` | **0원** |
| QR 생성 및 아이콘/도식 | 자체 내장 SVG 모듈 | **0원** |
| **총 예상 운영 비용** | | **연간 0원** |
