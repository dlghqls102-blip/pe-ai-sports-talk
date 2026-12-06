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

// 3. 소스코드 내 외부 유료 AI API 호출 및 인증 키 노출 점검
const codeFiles = [
  'index.html',
  'js/config.js',
  'js/icons.js',
  'js/korean-search.js',
  'js/classroom-media.js',
  'js/arcade-games.js',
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
}

console.log(`[DATA & SECURITY VALIDATION] QA=${qa.length}, Quiz=${quiz.length}, Wiki=${wiki.length}, Events=${events.length}, Lab=${lab.length}, Errors=${errors}`);
if (errors > 0) process.exit(1);
