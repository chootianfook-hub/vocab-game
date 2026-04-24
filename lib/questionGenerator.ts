// Question generator - all English prompts
// MCQ: smart distractors (similar length/ending) — make wrong answers tempting
// Spelling: accept ANY advanced word from the vocab entry (no length restriction)

import vocabData from './vocab.json';
import type { Question, QuestionType, VocabItem } from './types';

const VOCAB: VocabItem[] = (vocabData as VocabItem[]).map(v => ({
  ...v,
  advanced: Array.isArray(v.advanced) ? v.advanced : [v.advanced_raw],
}));

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pickRandom<T>(arr: T[], n: number): T[] {
  return shuffle(arr).slice(0, n);
}

function pickOne<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function cleanWord(text: string): string {
  return text.replace(/\s*\([^)]+\)\s*/g, '').trim();
}

function isShortPhrase(text: string): boolean {
  const cleaned = cleanWord(text);
  return cleaned.length <= 25 && !cleaned.includes('.') && cleaned.split(' ').length <= 4;
}

// ============ Smart distractor picker ============
// Score candidate distractors by similarity to the correct answer:
// - similar length (-|diff|)
// - matching last 3 chars (+8) or last 2 (+5)
// - same number of words (+3)
// - same starting letter (+2)
// - similar word category (single word vs phrase) (+5)
// Then take top candidates and randomize among them.
function pickSimilarDistractors(correctAnswer: string, candidates: string[], n: number): string[] {
  const target = cleanWord(correctAnswer).toLowerCase();
  const targetWords = target.split(/\s+/).length;
  const targetIsPhrase = targetWords > 1;
  const targetLast3 = target.slice(-3);
  const targetLast2 = target.slice(-2);
  const targetFirst = target[0];

  // Filter out exact matches (same as answer)
  const pool = candidates
    .map(cleanWord)
    .filter(c => c.toLowerCase() !== target);

  // Deduplicate
  const seen = new Set<string>();
  const uniqPool: string[] = [];
  for (const c of pool) {
    const key = c.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      uniqPool.push(c);
    }
  }

  const scored = uniqPool.map(c => {
    const cl = c.toLowerCase();
    const cWords = cl.split(/\s+/).length;
    const cIsPhrase = cWords > 1;
    let score = -Math.abs(c.length - target.length) * 0.3;
    if (cl.slice(-3) === targetLast3) score += 8;
    else if (cl.slice(-2) === targetLast2) score += 5;
    if (cWords === targetWords) score += 3;
    if (cIsPhrase === targetIsPhrase) score += 5;
    if (cl[0] === targetFirst) score += 2;
    score += Math.random() * 2; // tiny random spice
    return { c, score };
  });

  scored.sort((a, b) => b.score - a.score);
  // Take top 12 candidates, then shuffle and pick n
  const top = scored.slice(0, Math.max(12, n * 4)).map(x => x.c);
  return shuffle(top).slice(0, n);
}

// ============ 1. Simple → Advanced (MCQ with tempting distractors) ============
function generateMCQ_S2A(targetVocab: VocabItem, allVocab: VocabItem[]): Question {
  const correctAnswer = pickOne(targetVocab.advanced);

  // Gather all advanced phrases from other vocab as distractor candidates
  const candidates: string[] = [];
  for (const v of allVocab) {
    if (v.id === targetVocab.id) continue;
    for (const a of v.advanced) {
      candidates.push(a);
    }
  }
  // ALSO include OTHER advanced answers from the same vocab as REALLY tempting distractors
  // (Wait - no! these would be correct too. Don't include same vocab's other answers.)

  const distractors = pickSimilarDistractors(correctAnswer, candidates, 3);
  const options = shuffle([correctAnswer, ...distractors]);

  return {
    type: 'mcq_s2a',
    vocabIds: [targetVocab.id],
    prompt: `Choose the advanced version of: "${cleanWord(targetVocab.simple)}"`,
    options,
    correctAnswer,
  };
}

// ============ 2. Advanced → Simple (MCQ) ============
function generateMCQ_A2S(targetVocab: VocabItem, allVocab: VocabItem[]): Question {
  const advanced = pickOne(targetVocab.advanced);
  const correctAnswer = cleanWord(targetVocab.simple);

  const candidates = allVocab
    .filter(v => v.id !== targetVocab.id)
    .map(v => cleanWord(v.simple));

  const distractors = pickSimilarDistractors(correctAnswer, candidates, 3);
  const options = shuffle([correctAnswer, ...distractors]);

  return {
    type: 'mcq_a2s',
    vocabIds: [targetVocab.id],
    prompt: `Which simple word/phrase means: "${advanced}"?`,
    options,
    correctAnswer,
  };
}

// ============ 3. Fill-in (MCQ format) ============
const SENTENCE_TEMPLATES = [
  (simple: string) => `Replace "${simple}" with a more advanced word/phrase:`,
  (simple: string) => `Upgrade this word for your essay: "${simple}"`,
  (simple: string) => `Pick the best academic replacement for "${simple}":`,
];

function generateFillIn(targetVocab: VocabItem, allVocab: VocabItem[]): Question {
  const correctAnswer = pickOne(targetVocab.advanced);
  const template = pickOne(SENTENCE_TEMPLATES);

  const candidates: string[] = [];
  for (const v of allVocab) {
    if (v.id === targetVocab.id) continue;
    for (const a of v.advanced) candidates.push(a);
  }

  const distractors = pickSimilarDistractors(correctAnswer, candidates, 3);
  const options = shuffle([correctAnswer, ...distractors]);

  return {
    type: 'fill_in',
    vocabIds: [targetVocab.id],
    prompt: template(cleanWord(targetVocab.simple)),
    options,
    correctAnswer,
  };
}

// ============ 4. Matching (5 pairs) ============
function generateMatching(allVocab: VocabItem[]): Question {
  const shortVocabs = allVocab.filter(v =>
    isShortPhrase(v.simple) && v.advanced.some(a => isShortPhrase(a))
  );
  const picked = pickRandom(shortVocabs, 5);

  const pairs = picked.map(v => ({
    left: cleanWord(v.simple),
    right: cleanWord(pickOne(v.advanced.filter(a => isShortPhrase(a)))),
  }));

  return {
    type: 'matching',
    vocabIds: picked.map(v => v.id),
    prompt: 'Match each simple word with its advanced version:',
    pairs,
    correctAnswer: pairs.map(p => `${p.left}|${p.right}`),
  };
}

// ============ 5. Spelling (accept ANY advanced answer) ============
function generateSpelling(targetVocab: VocabItem): Question {
  // Accept ANY advanced answer that is reasonably typeable (length <= 40)
  const acceptable = targetVocab.advanced
    .map(a => cleanWord(a))
    .filter(a => a.length >= 3 && a.length <= 40);

  if (acceptable.length === 0) {
    // Fallback: just accept whatever the first advanced is
    acceptable.push(cleanWord(targetVocab.advanced[0]));
  }

  // Pick the shortest as the hint (easiest target)
  const sorted = [...acceptable].sort((a, b) => a.length - b.length);
  const hintWord = sorted[0];

  // Hint format: first letter only (NO length count, NO blanks for full word)
  // For phrase: show first letter of each word
  let hintText: string;
  if (hintWord.includes(' ')) {
    // Phrase: show first letter of each word + word count
    const initials = hintWord.split(/\s+/).map(w => w[0]).join('. ');
    hintText = `Starts with: ${initials}...`;
  } else {
    // Single word: show first 1-2 letters
    const showChars = hintWord.length > 6 ? 2 : 1;
    hintText = `Starts with: ${hintWord.slice(0, showChars)}...`;
  }

  const acceptCount = acceptable.length;
  const exampleHint = acceptCount > 1
    ? `${hintText}  (${acceptCount} possible answers)`
    : hintText;

  return {
    type: 'spelling',
    vocabIds: [targetVocab.id],
    prompt: `Spell ANY advanced version of: "${cleanWord(targetVocab.simple)}"`,
    hint: exampleHint,
    correctAnswer: acceptable.map(a => a.toLowerCase()),
  };
}

// ============ Main generator ============
export interface GenerateOptions {
  count: number;
  excludeVocabIds?: number[];
  types?: QuestionType[];
}

export function generateQuestions(opts: GenerateOptions): Question[] {
  const allTypes: QuestionType[] = opts.types || ['mcq_s2a', 'mcq_a2s', 'fill_in', 'matching', 'spelling'];

  let pool = VOCAB.filter(v => v.advanced.length > 0);
  if (opts.excludeVocabIds && opts.excludeVocabIds.length > 0) {
    const excludeSet = new Set(opts.excludeVocabIds);
    const filtered = pool.filter(v => !excludeSet.has(v.id));
    if (filtered.length >= opts.count * 2) {
      pool = filtered;
    }
  }

  const questions: Question[] = [];
  const usedIds = new Set<number>();

  for (let i = 0; i < opts.count; i++) {
    const type = pickOne(allTypes);

    if (type === 'matching') {
      const q = generateMatching(VOCAB);
      q.vocabIds.forEach(id => usedIds.add(id));
      questions.push(q);
    } else {
      const available = pool.filter(v => !usedIds.has(v.id));
      const targetPool = available.length > 0 ? available : pool;
      const target = pickOne(targetPool);
      usedIds.add(target.id);

      let q: Question;
      switch (type) {
        case 'mcq_s2a':  q = generateMCQ_S2A(target, VOCAB); break;
        case 'mcq_a2s':  q = generateMCQ_A2S(target, VOCAB); break;
        case 'fill_in':  q = generateFillIn(target, VOCAB); break;
        case 'spelling': q = generateSpelling(target); break;
        default:         q = generateMCQ_S2A(target, VOCAB);
      }
      questions.push(q);
    }
  }

  return questions;
}

// ============ Answer checking ============
export function checkAnswer(question: Question, userAnswer: string | string[]): boolean {
  if (question.type === 'matching') {
    if (!Array.isArray(userAnswer) || !Array.isArray(question.correctAnswer)) return false;
    if (userAnswer.length !== question.correctAnswer.length) return false;
    const correctSet = new Set(question.correctAnswer);
    return userAnswer.every(a => correctSet.has(a));
  }

  if (typeof userAnswer !== 'string') return false;

  if (question.type === 'spelling') {
    const input = userAnswer.trim().toLowerCase().replace(/\s+/g, ' ');
    if (Array.isArray(question.correctAnswer)) {
      return question.correctAnswer.some(c => c.toLowerCase().replace(/\s+/g, ' ') === input);
    }
    return input === question.correctAnswer.toLowerCase();
  }

  if (typeof question.correctAnswer !== 'string') return false;
  return userAnswer === question.correctAnswer;
}

export { VOCAB };
