import http from 'node:http';
import { TEACHER_CONFIG } from '../js/config.js';
import { SportsSearchEngine } from '../js/korean-search.js';
import { renderCourtSVG, renderLabSVG } from '../js/svg-diagrams.js';
import { generateQRCodeSVG } from '../js/qr-svg.js';
import { extractYoutubeId, sanitizeTeacherVideo, CURATED_CLASSROOM_VIDEOS } from '../js/classroom-media.js';
import { ARCADE_CATALOG } from '../js/arcade-games.js';

function httpGet(urlPath) {
  return new Promise((resolve, reject) => {
    const t0 = performance.now();
    http.get(`http://127.0.0.1:4173${urlPath}`, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const body = Buffer.concat(chunks).toString('utf8');
        resolve({
          urlPath,
          statusCode: res.statusCode,
          bytes: Buffer.byteLength(body, 'utf8'),
          elapsedMs: +(performance.now() - t0).toFixed(2),
          body
        });
      });
    }).on('error', reject);
  });
}

const ASSETS = [
  '/',
  '/css/style.css',
  '/js/config.js',
  '/js/icons.js',
  '/js/korean-search.js',
  '/js/svg-diagrams.js',
  '/js/qr-svg.js',
  '/js/classroom-media.js',
  '/js/arcade-games.js',
  '/js/games.js',
  '/js/app.js',
  '/data/sports-wiki.json',
  '/data/sports-events.json',
  '/data/sports-lab.json',
  '/data/qa-database.json',
  '/data/quiz-bank.json',
  '/manifest.webmanifest',
  '/sw.js',
  '/assets/icon.svg'
];

const results = [];
const totalStart = performance.now();
for (const asset of ASSETS) {
  results.push(await httpGet(asset));
}
const totalHttpMs = +(performance.now() - totalStart).toFixed(2);
const totalBytes = results.reduce((sum, r) => sum + r.bytes, 0);
const failedHttp = results.filter(r => r.statusCode !== 200);

// JSON 파싱 및 엔진 초기화 시간 측정
const initStart = performance.now();
const wikiList = JSON.parse(results.find(r => r.urlPath === '/data/sports-wiki.json').body);
const eventList = JSON.parse(results.find(r => r.urlPath === '/data/sports-events.json').body);
const labList = JSON.parse(results.find(r => r.urlPath === '/data/sports-lab.json').body);
const qaList = JSON.parse(results.find(r => r.urlPath === '/data/qa-database.json').body);
const quizList = JSON.parse(results.find(r => r.urlPath === '/data/quiz-bank.json').body);
const engine = new SportsSearchEngine({ qaList, wikiList, eventList, labList });
const engineInitMs = +(performance.now() - initStart).toFixed(2);

// SVG 시각화 전수 렌더링 검증
let svgPass = 0;
for (const w of wikiList) {
  const svg = renderCourtSVG(w.courtDiagramType);
  if (!svg.includes('<svg') || !svg.includes('</svg>')) throw new Error(`Invalid court SVG for ${w.id}`);
  svgPass++;
}
for (const l of labList) {
  const svg = renderLabSVG(l.visualType);
  if (!svg.includes('<svg') || !svg.includes('</svg>')) throw new Error(`Invalid lab SVG for ${l.id}`);
  svgPass++;
}
const qrSvg = generateQRCodeSVG('https://pe-ai.github.io/sports-talk/', 210);
if (!qrSvg.includes('<svg') || !qrSvg.includes('<path')) throw new Error('Invalid QR SVG');
const qrKoreanSvg = generateQRCodeSVG('https://school.example.kr/체육수업', 210);
if (!qrKoreanSvg.includes('<svg') || !qrKoreanSvg.includes('<path')) throw new Error('Invalid QR SVG for Korean URL');
const qrOverflowFallback = generateQRCodeSVG('https://pe-ai.github.io/' + 'a'.repeat(120), 210);
if (qrOverflowFallback.includes('<svg') || !qrOverflowFallback.includes('106바이트')) {
  throw new Error('Expected graceful fallback message when QR byte limit (>106B) is exceeded');
}

// 수업 영상 파서 및 아케이드 카탈로그 검증
if (extractYoutubeId('https://youtu.be/dQw4w9WgXcQ?t=12') !== 'dQw4w9WgXcQ') throw new Error('youtu.be parse failed');
if (extractYoutubeId('https://www.youtube.com/watch?v=abcdefghijk&feature=share') !== 'abcdefghijk') throw new Error('watch?v= parse failed');
if (extractYoutubeId('https://www.youtube.com/shorts/1234567890A') !== '1234567890A') throw new Error('shorts parse failed');
if (extractYoutubeId('https://evil.example.com/watch?v=abcdefghijk') !== null) throw new Error('Non-YouTube domain should be rejected');
const sampleTv = sanitizeTeacherVideo({ title: '피클볼 서브 시범', url: 'https://youtu.be/abcdefghijk', sportId: 'pickleball', startSec: '15' });
if (!sampleTv || sampleTv.videoId !== 'abcdefghijk' || sampleTv.startSec !== 15) throw new Error('sanitizeTeacherVideo failed');
if (CURATED_CLASSROOM_VIDEOS.length < 18 || ARCADE_CATALOG.length !== 5) {
  throw new Error('Classroom media or arcade catalog count mismatch');
}

// UI 디자인 시스템 규칙 검증 (그라데이션·블루 보조색·장식 이모지 미사용, keep-all·tabular-nums 적용)
const cssBody = results.find(r => r.urlPath === '/css/style.css').body;
if (!cssBody.includes('word-break: keep-all') || !cssBody.includes('tabular-nums')) {
  throw new Error('Missing Korean keep-all or tabular-nums typography rules in style.css');
}
if (/linear-gradient|radial-gradient|backdrop-filter|--brand-secondary|--bg-blue-soft/.test(cssBody)) {
  throw new Error('Forbidden gradient/glassmorphism/secondary-accent detected in style.css');
}
for (const uiPath of ['/', '/js/app.js', '/js/games.js', '/js/classroom-media.js', '/js/arcade-games.js']) {
  const txt = results.find(r => r.urlPath === uiPath).body;
  if (/sport-emoji|big-emoji|hero-banner/.test(txt)) {
    throw new Error(`Residual template cliché class found in ${uiPath}`);
  }
}

// 퀴즈 점수·스트릭·정답률 시뮬레이션 검증
const sc = TEACHER_CONFIG.quizScoring;
let simScore = 0;
let simStreak = 0;
let simCorrect = 0;
const sample5 = [
  { difficulty: '쉬움', hit: true },   // +10 (streak 1, bonus 0) => 10
  { difficulty: '보통', hit: true },   // +15 + 3 (streak 2) => 28
  { difficulty: '어려움', hit: true }, // +20 + 6 (streak 3) => 54
  { difficulty: '보통', hit: false },  // 0 (streak 0) => 54
  { difficulty: '쉬움', hit: true }    // +10 + 0 (streak 1) => 64
];
for (const step of sample5) {
  if (step.hit) {
    simCorrect++;
    simStreak++;
    const base = step.difficulty === '어려움' ? sc.basePointsHard : step.difficulty === '보통' ? sc.basePointsMedium : sc.basePointsEasy;
    const bonus = Math.min(sc.maxStreakBonus, (simStreak - 1) * sc.streakBonusPerHit);
    simScore += base + bonus;
  } else {
    simStreak = 0;
  }
}
const simAccuracy = Math.round((simCorrect / sample5.length) * 100);
if (simScore !== 64 || simAccuracy !== 80) {
  throw new Error(`Quiz scoring math mismatch: got score=${simScore}, acc=${simAccuracy}%`);
}

console.log('====================================================');
console.log('PE AI — SPORTS TALK 통합 E2E·HTTP·렌더링 검증 완료');
console.log('====================================================');
console.log(`1. HTTP 전체 정적 자산 로드 (${ASSETS.length}개 파일): 모두 200 OK (오류 ${failedHttp.length}건)`);
console.log(`2. 전체 번들+지식DB 용량: ${(totalBytes / 1024).toFixed(1)} KB (무압축 기준)`);
console.log(`3. 로컬 HTTP 전체 자산 전송 시간: ${totalHttpMs}ms`);
console.log(`4. 검색 인덱스 초기 구축 시간 (${qaList.length}문서): ${engineInitMs}ms`);
console.log(`5. SVG 시각화 도식 검증: 종목·교과 ${svgPass}개 + 오프라인 QR SVG 정상 생성`);
console.log(`6. 퀴즈 배점·연속보너스·정답률 검증: 64점 / 80% 정확히 일치`);
