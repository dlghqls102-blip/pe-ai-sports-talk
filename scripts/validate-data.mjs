import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');

const qa = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'qa-database.json'), 'utf8'));
const quiz = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'quiz-bank.json'), 'utf8'));
const wiki = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'sports-wiki.json'), 'utf8'));
const events = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'sports-events.json'), 'utf8'));
const lab = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'sports-lab.json'), 'utf8'));
const videos = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'videos.json'), 'utf8'));

let errors = 0;

// 1. 고유 ID 및 필수 필드 검증
const qaIds = new Set();
const qaQuestions = new Set();
for (const item of qa) {
  if (!item.id || qaIds.has(item.id)) { console.error('Duplicate/missing QA id:', item.id); errors++; }
  qaIds.add(item.id);
  if (qaQuestions.has(item.question)) { console.error('Duplicate QA question:', item.question); errors++; }
  qaQuestions.add(item.question);
  for (const field of ['sport', 'category', 'question', 'shortAnswer', 'source', 'verifiedDate']) {
    if (!item[field]) { console.error(`Missing field ${field} in ${item.id}`); errors++; }
  }
  if (item.verified !== true) { console.error(`Unverified QA item exposed: ${item.id}`); errors++; }
}

// 2. 퀴즈 무결성
const qzIds = new Set();
for (const q of quiz) {
  if (!q.id || qzIds.has(q.id)) { console.error('Duplicate/missing Quiz id:', q.id); errors++; }
  qzIds.add(q.id);
  if (!Array.isArray(q.options) || q.options.length < 2 || q.answerIndex < 0 || q.answerIndex >= q.options.length) {
    console.error('Invalid options/answerIndex in quiz:', q.id);
    errors++;
  }
}

// 3. 4단 수업 브리핑(classBriefing) 및 수업 영상(videos.json) 무결성 검증
for (const w of wiki) {
  const cb = w.classBriefing;
  if (!cb || !Array.isArray(cb.actionPoints) || cb.actionPoints.length === 0 || cb.actionPoints.length > 3 ||
      !Array.isArray(cb.commonMistakes) || !cb.commonMistakes.length ||
      !Array.isArray(cb.safetyRules) || !cb.safetyRules.length ||
      !Array.isArray(cb.checkQuestions) || !cb.checkQuestions.length) {
    console.error('Invalid/missing classBriefing in wiki:', w.id);
    errors++;
  }
}
for (const l of lab) {
  const cb = l.classBriefing;
  if (!cb || !Array.isArray(cb.actionPoints) || cb.actionPoints.length === 0 || cb.actionPoints.length > 3 ||
      !Array.isArray(cb.commonMistakes) || !cb.commonMistakes.length ||
      !Array.isArray(cb.safetyRules) || !cb.safetyRules.length ||
      !Array.isArray(cb.checkQuestions) || !cb.checkQuestions.length) {
    console.error('Invalid/missing classBriefing in lab:', l.id);
    errors++;
  }
}

const vidIds = new Set();
const reqVideoFields = ['id', 'sportId', 'topic', 'title', 'channel', 'durationLabel', 'teachingTip', 'searchQuery', 'status'];
for (const v of videos) {
  if (!v.id || vidIds.has(v.id)) { console.error('Duplicate/missing video id:', v.id); errors++; }
  vidIds.add(v.id);
  for (const f of reqVideoFields) {
    if (!v[f]) { console.error(`Missing field ${f} in video ${v.id}`); errors++; }
  }
  if (typeof v.startSec !== 'number' || typeof v.endSec !== 'number' || typeof v.verified !== 'boolean') {
    console.error(`Invalid numeric/boolean fields in video ${v.id}`);
    errors++;
  }
  if (v.status === 'verified') {
    if (v.verified !== true || !/^[A-Za-z0-9_-]{11}$/.test(v.youtubeId)) {
      console.error(`Invalid verified video entry ${v.id}: youtubeId=${v.youtubeId}`);
      errors++;
    }
  } else if (v.status === 'needs_teacher_link') {
    if (v.verified !== false || v.youtubeId !== '') {
      console.error(`Invalid teacher slot entry ${v.id}`);
      errors++;
    }
  } else {
    console.error(`Unknown video status in ${v.id}: ${v.status}`);
    errors++;
  }
  if (v.officialUrl && !v.officialUrl.startsWith('https://')) {
    console.error(`Non-HTTPS officialUrl in ${v.id}: ${v.officialUrl}`);
    errors++;
  }
}

// 4. 소스코드 내 외부 유료 AI API 호출, 인증 키 노출, 비보안 http:// 외부 링크 점검
const codeFiles = [
  'index.html',
  'js/config.js',
  'js/icons.js',
  'js/korean-search.js',
  'js/classroom-media.js',
  'js/arcade-games.js',
  'js/live-quiz.js',
  'js/app.js',
  'js/games.js',
  'js/svg-diagrams.js',
  'js/qr-svg.js'
];
const forbiddenPatterns = [/api\.openai\.com/i, /generativelanguage\.googleapis\.com/i, /api\.anthropic\.com/i, /sk-[a-zA-Z0-9]{20,}/, /AIza[0-9A-Za-z-_]{35}/];
for (const rel of codeFiles) {
  const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  for (const pat of forbiddenPatterns) {
    if (pat.test(content)) {
      console.error(`Security check failed in ${rel}: matched ${pat}`);
      errors++;
    }
  }
  const insecureUrls = (content.match(/http:\/\/[^\s"'<>]+/g) || []).filter(u => !u.startsWith('http://www.w3.org/') && !u.startsWith('http://localhost') && !u.startsWith('http://127.0.0.1'));
  if (insecureUrls.length > 0) {
    console.error(`Insecure http:// link found in ${rel}:`, insecureUrls);
    errors++;
  }
}

console.log(`[DATA & SECURITY VALIDATION] QA=${qa.length}, Quiz=${quiz.length}, Wiki=${wiki.length}, Events=${events.length}, Lab=${lab.length}, Videos=${videos.length}, Errors=${errors}`);
if (errors > 0) process.exit(1);
