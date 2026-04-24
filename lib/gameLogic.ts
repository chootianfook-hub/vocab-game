// Game core logic: levels, ranks, titles, achievements, XP

import type { Achievement, Rank, TitleLevel, Student } from './types';

// ============ Level System ============
export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  let total = 0;
  for (let i = 1; i < level; i++) {
    total += i * 50;
  }
  return total;
}

export function levelFromXP(xp: number): number {
  let level = 1;
  while (xpForLevel(level + 1) <= xp && level < 100) {
    level++;
  }
  return level;
}

export function xpProgress(xp: number): { level: number; current: number; needed: number; percent: number } {
  const level = levelFromXP(xp);
  const currentLevelXP = xpForLevel(level);
  const nextLevelXP = xpForLevel(level + 1);
  const current = xp - currentLevelXP;
  const needed = nextLevelXP - currentLevelXP;
  return {
    level,
    current,
    needed,
    percent: Math.min(100, Math.round((current / needed) * 100)),
  };
}

// ============ Rank System ============
export const RANKS: Rank[] = [
  { key: 'bronze',   name: 'Bronze',   emoji: '🥉', minLevel: 1,  color: '#FB7185' }, // pink-rose
  { key: 'silver',   name: 'Silver',   emoji: '🥈', minLevel: 10, color: '#F472B6' },
  { key: 'gold',     name: 'Gold',     emoji: '🥇', minLevel: 20, color: '#EC4899' },
  { key: 'platinum', name: 'Platinum', emoji: '💎', minLevel: 35, color: '#DB2777' },
  { key: 'diamond',  name: 'Diamond',  emoji: '👑', minLevel: 50, color: '#BE185D' },
  { key: 'master',   name: 'Master',   emoji: '🔥', minLevel: 70, color: '#9D174D' },
];

export function getRank(level: number): Rank {
  let rank = RANKS[0];
  for (const r of RANKS) {
    if (level >= r.minLevel) rank = r;
  }
  return rank;
}

// ============ Title System ============
export const TITLES: TitleLevel[] = [
  { minLevel: 1,   title: 'Beginner' },
  { minLevel: 5,   title: 'Word Hunter' },
  { minLevel: 10,  title: 'Vocab Apprentice' },
  { minLevel: 15,  title: 'Vocab Pro' },
  { minLevel: 20,  title: 'Essay Rookie' },
  { minLevel: 25,  title: 'Essay Crafter' },
  { minLevel: 35,  title: 'Wordsmith' },
  { minLevel: 45,  title: 'Eloquent Writer' },
  { minLevel: 55,  title: 'Top Scholar' },
  { minLevel: 70,  title: 'Literary Master' },
  { minLevel: 85,  title: 'Vocab Legend' },
  { minLevel: 100, title: 'Word God' },
];

export function getTitle(level: number): string {
  let title = TITLES[0].title;
  for (const t of TITLES) {
    if (level >= t.minLevel) title = t.title;
  }
  return title;
}

// ============ Achievements ============
export const ACHIEVEMENTS: Record<string, Achievement> = {
  first_game:        { key: 'first_game',        name: 'First Steps',       description: 'Finish your first game',          emoji: '🎮', xp_reward: 20 },
  perfect_score:     { key: 'perfect_score',     name: 'Perfectionist',     description: 'Score 10/10 in a game',            emoji: '💯', xp_reward: 50 },
  answer_100:        { key: 'answer_100',        name: 'Studious',          description: 'Answer 100 questions correctly',   emoji: '📚', xp_reward: 100 },
  answer_500:        { key: 'answer_500',        name: 'Vocab Pro',         description: 'Answer 500 questions correctly',   emoji: '🎓', xp_reward: 300 },
  answer_1000:       { key: 'answer_1000',       name: 'Vocab Master',      description: 'Answer 1000 questions correctly',  emoji: '👑', xp_reward: 500 },
  streak_7:          { key: 'streak_7',          name: '7-Day Streak',      description: 'Check in 7 days in a row',         emoji: '🔥', xp_reward: 100 },
  streak_30:         { key: 'streak_30',         name: 'Monthly Grind',     description: 'Check in 30 days in a row',        emoji: '🔥🔥', xp_reward: 500 },
  streak_100:        { key: 'streak_100',        name: 'Centurion',         description: 'Check in 100 days in a row',       emoji: '🔥🔥🔥', xp_reward: 2000 },
  early_bird:        { key: 'early_bird',        name: 'Early Bird',        description: 'Be the first to check in today',   emoji: '🐤', xp_reward: 50 },
  combo_10:          { key: 'combo_10',          name: 'Combo King',        description: '10 correct in a row in one game',  emoji: '⚡', xp_reward: 80 },
  spell_master_50:   { key: 'spell_master_50',   name: 'Spelling Bee',      description: 'Spell 50 words correctly',         emoji: '✏️', xp_reward: 200 },
  speed_demon:       { key: 'speed_demon',       name: 'Speed Demon',       description: 'Answer in under 3 seconds',        emoji: '🚀', xp_reward: 50 },
  lightning:         { key: 'lightning',         name: 'Lightning',         description: 'Finish a game in under 60 seconds',emoji: '⚡', xp_reward: 100 },
  night_owl:         { key: 'night_owl',         name: 'Night Owl',         description: 'Play between 2-5 AM',              emoji: '🦉', xp_reward: 30 },
  all_types:         { key: 'all_types',         name: 'Versatile',         description: 'Play all 5 question types',        emoji: '🎯', xp_reward: 50 },
  vocab_conqueror:   { key: 'vocab_conqueror',   name: 'Conqueror',         description: 'Master all 137 words',             emoji: '🏆', xp_reward: 1000 },
  level_10:          { key: 'level_10',          name: 'Silver Path',       description: 'Reach Level 10 (Silver)',          emoji: '🥈', xp_reward: 100 },
  level_25:          { key: 'level_25',          name: 'Golden Glory',      description: 'Reach Level 25',                   emoji: '🥇', xp_reward: 200 },
  level_50:          { key: 'level_50',          name: 'Diamond Shine',     description: 'Reach Level 50 (Diamond)',         emoji: '👑', xp_reward: 500 },
  level_70:          { key: 'level_70',          name: 'Master Peak',       description: 'Reach Level 70 (Master)',          emoji: '🔥', xp_reward: 1000 },
};

// ============ XP Calculation ============
export const XP_PER_QUESTION: Record<string, number> = {
  mcq_s2a:  10,
  mcq_a2s:  10,
  fill_in:  15,
  matching: 30,
  spelling: 25,
};

export const FIRST_OF_DAY_BONUS = [100, 50, 30];
export const DAILY_FIRST_PLAY_BONUS = 20;

// Speed bonus per question
export function speedBonus(seconds: number): number {
  if (seconds < 3) return 5;
  if (seconds < 6) return 3;
  if (seconds < 10) return 1;
  return 0;
}

export function speedLabel(seconds: number): string {
  if (seconds < 3) return '⚡⚡⚡ Lightning!';
  if (seconds < 6) return '⚡⚡ Fast!';
  if (seconds < 10) return '⚡ Quick!';
  return '';
}

export function calculateGameXP(opts: {
  correctCount: number;
  questionsCount: number;
  questionType?: string;
  maxStreak: number;
  isPerfect: boolean;
}): number {
  const baseXP = (XP_PER_QUESTION[opts.questionType || 'mcq_s2a'] || 10) * opts.correctCount;
  const streakBonus = opts.maxStreak >= 5 ? opts.maxStreak * 5 : 0;
  const perfectBonus = opts.isPerfect ? 50 : 0;
  return baseXP + streakBonus + perfectBonus;
}

export function getRankBadge(position: number): { emoji: string; color: string } {
  if (position === 1) return { emoji: '🥇', color: '#FFD700' };
  if (position === 2) return { emoji: '🥈', color: '#C0C0C0' };
  if (position === 3) return { emoji: '🥉', color: '#CD7F32' };
  if (position <= 10) return { emoji: '⭐', color: '#EC4899' };
  return { emoji: '', color: '#999' };
}

// Format duration (seconds → "1m 23s" or "45s")
export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m < 60) return s > 0 ? `${m}m ${s}s` : `${m}m`;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return mm > 0 ? `${h}h ${mm}m` : `${h}h`;
}

// ============ Achievement Check ============
export function checkAchievements(
  student: Student,
  unlockedKeys: Set<string>,
  context: {
    isPerfect?: boolean;
    maxStreak?: number;
    minTimeSeconds?: number;
    sessionDurationSeconds?: number;
    isEarlyBird?: boolean;
    isNightOwl?: boolean;
    typesPlayed?: Set<string>;
    spellingCorrectTotal?: number;
    masteredVocabCount?: number;
  }
): Achievement[] {
  const newlyUnlocked: Achievement[] = [];
  const level = levelFromXP(student.total_xp);

  const tryUnlock = (key: string, condition: boolean) => {
    if (condition && !unlockedKeys.has(key)) {
      newlyUnlocked.push(ACHIEVEMENTS[key]);
    }
  };

  tryUnlock('first_game',     student.total_questions_answered > 0);
  tryUnlock('perfect_score',  context.isPerfect === true);
  tryUnlock('answer_100',     student.total_correct >= 100);
  tryUnlock('answer_500',     student.total_correct >= 500);
  tryUnlock('answer_1000',    student.total_correct >= 1000);
  tryUnlock('streak_7',       student.current_streak >= 7);
  tryUnlock('streak_30',      student.current_streak >= 30);
  tryUnlock('streak_100',     student.current_streak >= 100);
  tryUnlock('early_bird',     context.isEarlyBird === true);
  tryUnlock('combo_10',       (context.maxStreak ?? 0) >= 10);
  tryUnlock('spell_master_50',(context.spellingCorrectTotal ?? 0) >= 50);
  tryUnlock('speed_demon',    (context.minTimeSeconds ?? 999) < 3);
  tryUnlock('lightning',      (context.sessionDurationSeconds ?? 9999) < 60);
  tryUnlock('night_owl',      context.isNightOwl === true);
  tryUnlock('all_types',      (context.typesPlayed?.size ?? 0) >= 5);
  tryUnlock('vocab_conqueror',(context.masteredVocabCount ?? 0) >= 137);
  tryUnlock('level_10',       level >= 10);
  tryUnlock('level_25',       level >= 25);
  tryUnlock('level_50',       level >= 50);
  tryUnlock('level_70',       level >= 70);

  return newlyUnlocked;
}
