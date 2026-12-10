import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const htmlTemplate = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');

const preloadedData = {
  wikiRes: JSON.parse(fs.readFileSync(path.join(ROOT, 'data/sports-wiki.json'), 'utf8')),
  eventRes: JSON.parse(fs.readFileSync(path.join(ROOT, 'data/sports-events.json'), 'utf8')),
  labRes: JSON.parse(fs.readFileSync(path.join(ROOT, 'data/sports-lab.json'), 'utf8')),
  qaRes: JSON.parse(fs.readFileSync(path.join(ROOT, 'data/qa-database.json'), 'utf8')),
  quizRes: JSON.parse(fs.readFileSync(path.join(ROOT, 'data/quiz-bank.json'), 'utf8')),
  videoRes: JSON.parse(fs.readFileSync(path.join(ROOT, 'data/videos.json'), 'utf8'))
};

// ES 모듈 import/export 문을 제거하여 단일 스크립트 블록으로 안전하게 인라인 결합
function stripModuleSyntax(code) {
  return code
    .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/\bexport\s+(const|function|class)\b/g, '$1');
}

const jsModules = [
  'js/config.js',
  'js/icons.js',
  'js/korean-search.js',
  'js/svg-diagrams.js',
  'js/qr-svg.js',
  'js/classroom-media.js',
  'js/arcade-games.js',
  'js/games.js',
  'js/live-quiz.js',
  'js/app.js'
].map(rel => `// --- ${rel} ---\n` + stripModuleSyntax(fs.readFileSync(path.join(ROOT, rel), 'utf8'))).join('\n\n');

// 단일 스크립트 병합 시 구문 오류 및 최상위 식별자 충돌 사전 검증
new Function(jsModules);

const safeJsonStr = JSON.stringify(preloadedData).replace(/<\/script/gi, '<\\/script');

let standaloneHtml = htmlTemplate
  .replace(/<link rel="manifest"[^>]*>\s*/i, '')
  .replace(/<link rel="stylesheet" href="\.\/css\/style\.css"\s*\/?>/i, `<style>\n${css}\n</style>`)
  .replace(
    /<script type="module" src="\.\/js\/app\.js"><\/script>/i,
    `<script>\nwindow.__PE_AI_PRELOADED_DATA__ = ${safeJsonStr};\n${jsModules}\n</script>`
  );

const outPath = path.join(ROOT, 'PE_AI_SPORTS_TALK_단독실행용.html');
fs.writeFileSync(outPath, standaloneHtml, 'utf8');
const kb = (Buffer.byteLength(standaloneHtml, 'utf8') / 1024).toFixed(1);
console.log(`Built standalone offline file: PE_AI_SPORTS_TALK_단독실행용.html (${kb} KB)`);
