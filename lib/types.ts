// 游戏类型定义

export interface VocabItem {
  id: number;
  simple: string;
  advanced_raw: string;
  advanced: string[];
}

export interface Student {
  id: string;
  name: string;
  total_xp: number;
  current_streak: number;
  longest_streak: number;
  last_played_date: string | null;
  total_questions_answered: number;
  total_correct: number;
  total_time_seconds: number;
  best_speed_seconds: number | null;
  archived_total_xp?: number;
  archived_questions?: number;
  archived_correct?: number;
  archived_time_seconds?: number;
  last_archive_at?: string | null;
  avatar_emoji: string;
  title: string;
  created_at?: string;
}

export interface AdminStudentRow {
  id: string;
  name: string;
  avatar_emoji: string;
  title: string;
  total_xp: number;
  questions: number;
  correct: number;
  total_time: number;
  current_streak: number;
  longest_streak: number;
  last_played_date: string | null;
  last_played_at: string | null;
  created_at: string;
  total_games: number;
  games_last_7d: number;
  achievements_unlocked: number;
  accuracy_pct: number | null;
  archived_total_xp?: number;
  last_archive_at?: string | null;
}

export interface YearHistoryRow {
  id?: string;
  student_id: string;
  student_name: string;
  year_label: string;
  final_rank: number;
  final_xp: number;
  total_questions: number;
  total_correct: number;
  total_time_seconds: number;
  archived_at?: string;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  avatar_emoji: string;
  title: string;
  xp: number;
  total_xp?: number;
  questions: number;
  correct: number;
  total_time: number;
  games_played?: number;
  avg_time_per_q: number | null;
  current_streak?: number;
  longest_streak?: number;
}

export interface GameSession {
  id?: string;
  student_id: string;
  score: number;
  xp_earned: number;
  questions_count: number;
  correct_count: number;
  duration_seconds?: number;
  played_at?: string;
}

export interface DailyCheckin {
  id?: string;
  student_id: string;
  checkin_date: string;
  checkin_time?: string;
  is_first_of_day: boolean;
  bonus_xp: number;
}

export interface Achievement {
  key: string;
  name: string;
  description: string;
  emoji: string;
  xp_reward: number;
}

export type QuestionType =
  | 'mcq_s2a'      // 简单字 → 选厉害字
  | 'mcq_a2s'      // 厉害字 → 选简单字
  | 'fill_in'      // 看句子填厉害字
  | 'matching'     // 5对配对
  | 'spelling';    // 拼写题

export interface Question {
  type: QuestionType;
  vocabIds: number[];           // 涉及哪些vocab
  prompt: string;                // 题目
  hint?: string;                 // 提示（如首字母）
  options?: string[];            // 选项（MCQ用）
  correctAnswer: string | string[]; // 答案
  pairs?: { left: string; right: string }[]; // 配对题用
}

export interface GameResult {
  question: Question;
  userAnswer: string | string[];
  isCorrect: boolean;
  xpEarned: number;
  timeSpent: number;
}

export interface Rank {
  key: string;
  name: string;
  emoji: string;
  minLevel: number;
  color: string;
}

export interface TitleLevel {
  minLevel: number;
  title: string;
}
