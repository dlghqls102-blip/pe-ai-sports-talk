# DATA_SCHEMA.md — 스포츠 지식 데이터베이스 스키마 명세

모든 데이터 파일은 `data/` 폴더 아래 UTF-8 JSON 배열 형식으로 관리됩니다.

---

## 1. 질문·답변 데이터 (`data/qa-database.json`)

챗봇(`SPORTS TALK`)과 통합 검색이 공유하는 핵심 지식 스키마입니다.

```json
{
  "id": "QA-0001",
  "sportId": "soccer",
  "sport": "축구",
  "category": "스포츠 종목별 규칙",
  "question": "축구에서 오프사이드가 뭐야?",
  "altQuestions": [
    "오프사이드 뜻 알려줘",
    "축구 옵사이드가 뭐임?"
  ],
  "keywords": ["오프사이드", "옵사이드", "옵사", "두번째수비수"],
  "shortAnswer": "핵심 요약 답변 (**굵은 강조** 지원)",
  "detailAnswer": "구체적인 판정 기준 및 예외 설명",
  "difficulty": "보통",
  "relatedIds": ["QA-0002", "QA-0003"],
  "source": "IFAB Laws of the Game 제11조, 대한축구협회",
  "verifiedDate": "2026-12-06",
  "verified": true
}
```

- **`category` 허용값**: `스포츠 종목별 규칙` | `운동 기술 및 전술` | `스포츠 역사 및 인물` | `스포츠 이벤트` | `건강 및 체력` | `안전 및 스포츠 윤리`
- **`verified`**: `true`인 항목만 학생용 검색 엔진 인덱스에 노출됩니다.

---

## 2. 체육 퀴즈 데이터 (`data/quiz-bank.json`)

```json
{
  "id": "QZ-0001",
  "type": "ox",
  "quizCategory": "종목별 경기 규칙 퀴즈",
  "sportId": "soccer",
  "sport": "축구",
  "difficulty": "쉬움",
  "question": "축구에서 스로인이나 코너킥을 직접 받을 때도 오프사이드 반칙이 적용된다.",
  "options": ["O (맞다)", "X (틀리다)"],
  "answerIndex": 1,
  "explanation": "골킥, 스로인, 코너킥에서 공을 직접 받을 때는 오프사이드가 적용되지 않습니다.",
  "source": "공인 경기규칙 및 중학교 체육 교과서",
  "verifiedDate": "2026-12-06",
  "verified": true
}
```

- **`type`**: `"ox"` (2지선다) 또는 `"mcq"` (4지선다 객관식)
- **`answerIndex`**: 0부터 시작하는 정답 인덱스 (`ox`일 때 `0` = O, `1` = X)

---

## 3. 스포츠 백과사전 (`data/sports-wiki.json`)

각 종목 객체는 아래 16개 필수 속성을 포함합니다.
- `id`, `name`, `englishName`, `group`(`구기 스포츠` | `뉴스포츠` | `기타 스포츠`), `icon`, `popularRank`
- `courtDiagramType`, `tacticDiagramType`
- `summary`, `history`, `players`, `courtSize`, `duration`
- `officialRules` (문자열 배열), `schoolRules` (학교 체육 변형 규칙 배열)
- `fouls`, `skills`, `tactics`, `equipment`
- `terms` (`[{ term, desc }]`), `safety`, `competitions`, `faqs` (`[{ q, a }]`)
- `source`, `verifiedDate`

---

## 4. 스포츠 이벤트 (`data/sports-events.json`) & 교과 학습 (`data/sports-lab.json`)

- **스포츠 이벤트**: `id`, `name`, `englishName`, `category`, `icon`, `cycle`, `organizer`, `history`, `hosts`, `format`, `teams`, `scheduleInfo`, `recentResults`, `records`, `nextEvent`, `officialUrl`, `source`, `lastUpdated`
- **체육 교과 학습**: `id`, `title`, `domain`, `gradeLevel`, `icon`, `visualType`, `summary`, `keyPoints`, `example`, `classBriefing`, `checkQuestion`(`{ q, options, answerIndex, explanation }`), `source`, `verifiedDate`
- **4단 수업 브리핑 (`classBriefing`)**: `sports-wiki.json`(29종목) 및 `sports-lab.json`(18단원) 공통 포함 — `{ actionPoints: string[], commonMistakes: string[], safetyRules: string[], checkQuestions: [{ q, a }] }`

---

## 5. 교실 수업 영상 카탈로그 (`data/videos.json`)

- **필수 속성**: `id`, `sportId`, `topic`, `title`, `channel`, `youtubeId`, `startSec`, `endSec`, `durationLabel`, `teachingTip`, `searchQuery`, `status` (`"verified"` | `"needs_teacher_link"`), `verified` (`true` | `false`)
- **선택 속성**: `category`, `motionPreset`, `officialName`, `officialUrl` (`https://` 필수)
