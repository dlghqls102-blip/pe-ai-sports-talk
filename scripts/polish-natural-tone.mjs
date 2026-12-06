import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

if (process.env.FORCE_OVERWRITE_SEED_DATA !== '1') {
  console.error('[차단됨] v1.3.0 이후 data/*.json을 직접 검수·수정했으므로 초기 시드 스크립트 실행을 차단합니다. (AGENTS.md 참고)');
  process.exit(1);
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '..', 'data');

// 과도한 느낌표 남발(AI 번역·요약 특유의 말투)을 차분한 마침표 문체로 정돈
function calmTone(str) {
  if (typeof str !== 'string') return str;
  return str
    // 감탄형 단답 첫머리("아니요! ", "네! ", "없습니다! ") 차분하게 정리
    .replace(/^(아니요|아닙니다|네|맞습니다|없습니다|금지입니다|실격입니다|반칙입니다|노골입니다)!\s*/g, '$1, ')
    .replace(/니다!/g, '니다.')
    .replace(/다!/g, '다.')
    .replace(/요!/g, '요.')
    .replace(/음!\)/g, '음)')
    .replace(/허용!\)/g, '허용)')
    .replace(/금지!\)/g, '금지)')
    .replace(/적용!\)/g, '적용)')
    .replace(/특징이 있음!\)/g, '특징)')
    .replace(/유도!\)/g, '유도)')
    .replace(/도입!\)/g, '도입)')
    .replace(/수립!/g, '수립')
    .replace(/출전!/g, '출전')
    .replace(/심판 없음\(전원 자율 심판\)!/g, '심판 없음 (전원 자율 심판)')
    .replace(/,\s*,/g, ',');
}

// 1. sports-wiki.json 다듬기
const wikiPath = path.join(DATA_DIR, 'sports-wiki.json');
const wiki = JSON.parse(fs.readFileSync(wikiPath, 'utf8')).map(w => ({
  ...w,
  players: calmTone(w.players),
  duration: calmTone(w.duration),
  officialRules: w.officialRules.map(calmTone),
  schoolRules: w.schoolRules.map(calmTone),
  safety: w.safety.map(calmTone),
  faqs: w.faqs.map(f => ({ q: f.q, a: calmTone(f.a) }))
}));
fs.writeFileSync(wikiPath, JSON.stringify(wiki, null, 2), 'utf8');

// 2. sports-events.json 다듬기
const evPath = path.join(DATA_DIR, 'sports-events.json');
const events = JSON.parse(fs.readFileSync(evPath, 'utf8')).map(e => ({
  ...e,
  format: calmTone(e.format),
  recentResults: calmTone(e.recentResults),
  records: calmTone(e.records)
}));
fs.writeFileSync(evPath, JSON.stringify(events, null, 2), 'utf8');

// 3. sports-lab.json 다듬기
const labPath = path.join(DATA_DIR, 'sports-lab.json');
const lab = JSON.parse(fs.readFileSync(labPath, 'utf8')).map(l => ({
  ...l,
  keyPoints: l.keyPoints.map(calmTone),
  example: calmTone(l.example),
  checkQuestion: {
    ...l.checkQuestion,
    explanation: calmTone(l.checkQuestion.explanation)
  }
}));
fs.writeFileSync(labPath, JSON.stringify(lab, null, 2), 'utf8');

// 4. qa-database.json 다듬기 (기계적인 수행평가 템플릿 문구도 종목 성격별로 자연스럽게 재작성)
const qaPath = path.join(DATA_DIR, 'qa-database.json');
const wikiMap = new Map(wiki.map(w => [w.id, w]));
const qa = JSON.parse(fs.readFileSync(qaPath, 'utf8')).map(item => {
  let q = item.question.replace(/알려줘!$/, '알려줘').replace(/뭐야\?$/, '뭐야?');
  let shortAns = calmTone(item.shortAnswer);
  let detailAns = calmTone(item.detailAnswer);

  // 반복 패턴이던 수행평가 문항을 실제 체육교사 조언 문체로 자연스럽게 개선
  if (q.includes('수행평가나 학급 리그전에서 높은 평가를 받는 실전 포인트')) {
    const w = wikiMap.get(item.sportId);
    q = `${item.sport} 수행평가와 수업 경기에서 중요하게 보는 기준은?`;
    if (w) {
      const s0 = w.skills[0].split(':')[0];
      const f0 = w.fouls[0].split(':')[0];
      if (w.group === '구기 스포츠') {
        shortAns = `${item.sport} 수업에서는 개인 득점보다 **${s0}의 정확한 기본 자세**, **${f0} 등 핵심 규칙 숙지**, 그리고 빈 공간으로 움직이며 동료에게 기회를 만들어 주는 팀플레이를 중점적으로 평가합니다.`;
      } else if (w.group === '뉴스포츠') {
        shortAns = `${item.sport}은(는) 모든 학생의 고른 참여가 목적인 종목이므로 **${s0} 기초 기능**과 함께 **${f0} 규칙 준수**, 남녀·수준별 배려 패스와 공정한 판정 태도가 중요한 평가 기준입니다.`;
      } else {
        shortAns = `${item.sport} 수행평가에서는 기록 수치만이 아니라 **준비·마무리 자세(${s0})의 정확성**, **본인의 이전 기록 대비 향상도**, 그리고 **안전수칙 준수 태도**를 함께 봅니다.`;
      }
      detailAns = `· 기본기 포인트: ${w.skills.slice(0, 2).join(' / ')}\n· 경기 운영: ${w.tactics[0]}\n· 안전 유의사항: ${w.safety[0]}`;
    }
  }

  return {
    ...item,
    question: q,
    shortAnswer: shortAns,
    detailAnswer: detailAns
  };
});
fs.writeFileSync(qaPath, JSON.stringify(qa, null, 2), 'utf8');

// 5. quiz-bank.json 다듬기
const qzPath = path.join(DATA_DIR, 'quiz-bank.json');
const quizzes = JSON.parse(fs.readFileSync(qzPath, 'utf8')).map(q => ({
  ...q,
  explanation: calmTone(q.explanation)
}));
fs.writeFileSync(qzPath, JSON.stringify(quizzes, null, 2), 'utf8');

console.log('Polished natural Korean tone across wiki, events, lab, QA (504), and quizzes (303).');
