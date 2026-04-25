// Supabase客户端 + 所有数据库操作
// 如果没设置 NEXT_PUBLIC_SUPABASE_URL，自动使用 localStorage mock（本地试玩）

import { createClient } from '@supabase/supabase-js';
import type { Student, GameSession, AdminStudentRow, YearHistoryRow } from './types';
import { mockStorage, IS_MOCK_MODE } from './localMock';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder';

export const supabase = createClient(supabaseUrl, supabaseKey);
export { IS_MOCK_MODE };

// ============ 学生操作 ============
export async function getOrCreateStudent(name: string): Promise<Student> {
  if (IS_MOCK_MODE) return mockStorage.getOrCreateStudent(name);

  const trimmed = name.trim();
  if (!trimmed) throw new Error('名字不能为空');

  const { data: existing } = await supabase
    .from('students')
    .select('*')
    .ilike('name', trimmed)
    .maybeSingle();

  if (existing) return existing as Student;

  const { data, error } = await supabase
    .from('students')
    .insert({ name: trimmed })
    .select()
    .single();

  if (error) throw error;
  return data as Student;
}

export async function updateStudent(id: string, updates: Partial<Student>) {
  if (IS_MOCK_MODE) return mockStorage.updateStudent(id, updates);

  const { error } = await supabase
    .from('students')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}

export async function getStudentById(id: string): Promise<Student | null> {
  if (IS_MOCK_MODE) return mockStorage.getStudentById(id);

  const { data } = await supabase
    .from('students')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  return data as Student | null;
}

// ============ 游戏记录 ============
export async function saveGameSession(session: Omit<GameSession, 'id' | 'played_at'>) {
  if (IS_MOCK_MODE) return mockStorage.saveGameSession(session);

  const { error } = await supabase.from('game_sessions').insert(session);
  if (error) throw error;
}

// ============ 每日打卡 ============
export async function tryDailyCheckin(studentId: string): Promise<{
  isFirstOfDay: boolean;
  position: number;
  bonusXP: number;
  alreadyCheckedIn: boolean;
}> {
  if (IS_MOCK_MODE) return mockStorage.tryDailyCheckin(studentId);

  const today = new Date().toISOString().slice(0, 10);

  const { data: existing } = await supabase
    .from('daily_checkins')
    .select('*')
    .eq('student_id', studentId)
    .eq('checkin_date', today)
    .maybeSingle();

  if (existing) {
    return { isFirstOfDay: false, position: 0, bonusXP: 0, alreadyCheckedIn: true };
  }

  const { count } = await supabase
    .from('daily_checkins')
    .select('*', { count: 'exact', head: true })
    .eq('checkin_date', today);

  const position = (count || 0) + 1;
  const isFirstOfDay = position === 1;

  let bonusXP = 20;
  if (position === 1) bonusXP = 100;
  else if (position === 2) bonusXP = 50;
  else if (position === 3) bonusXP = 30;

  await supabase.from('daily_checkins').insert({
    student_id: studentId,
    checkin_date: today,
    is_first_of_day: isFirstOfDay,
    bonus_xp: bonusXP,
  });

  return { isFirstOfDay, position, bonusXP, alreadyCheckedIn: false };
}

// ============ 排行榜 ============
export type LeaderboardType = 'today' | 'week' | 'month' | 'year';

export async function getLeaderboard(type: LeaderboardType, limit = 10) {
  if (IS_MOCK_MODE) return mockStorage.getLeaderboard(type, limit);

  const view = `leaderboard_${type}`;
  const { data, error } = await supabase.from(view).select('*').limit(limit);
  if (error) throw error;
  return data || [];
}

// ============ 成就 ============
export async function getUnlockedAchievements(studentId: string): Promise<string[]> {
  if (IS_MOCK_MODE) return mockStorage.getUnlockedAchievements(studentId);

  const { data } = await supabase
    .from('achievements')
    .select('achievement_key')
    .eq('student_id', studentId);
  return (data || []).map((d: { achievement_key: string }) => d.achievement_key);
}

export async function unlockAchievement(studentId: string, key: string) {
  if (IS_MOCK_MODE) return mockStorage.unlockAchievement(studentId, key);

  await supabase
    .from('achievements')
    .insert({ student_id: studentId, achievement_key: key })
    .select();
}

// ============ 词汇掌握度 ============
export async function updateVocabMastery(studentId: string, vocabId: number, isCorrect: boolean) {
  if (IS_MOCK_MODE) return mockStorage.updateVocabMastery(studentId, vocabId, isCorrect);

  const { data: existing } = await supabase
    .from('vocab_mastery')
    .select('*')
    .eq('student_id', studentId)
    .eq('vocab_id', vocabId)
    .maybeSingle();

  if (existing) {
    await supabase
      .from('vocab_mastery')
      .update({
        times_seen: existing.times_seen + 1,
        times_correct: existing.times_correct + (isCorrect ? 1 : 0),
        mastery_level: Math.min(5, existing.mastery_level + (isCorrect ? 1 : -1)),
        last_seen: new Date().toISOString(),
      })
      .eq('id', existing.id);
  } else {
    await supabase.from('vocab_mastery').insert({
      student_id: studentId,
      vocab_id: vocabId,
      times_seen: 1,
      times_correct: isCorrect ? 1 : 0,
      mastery_level: isCorrect ? 1 : 0,
    });
  }
}

export async function getRecentVocabIds(studentId: string, limit = 30): Promise<number[]> {
  if (IS_MOCK_MODE) return mockStorage.getRecentVocabIds(studentId, limit);

  const { data } = await supabase
    .from('vocab_mastery')
    .select('vocab_id')
    .eq('student_id', studentId)
    .order('last_seen', { ascending: false })
    .limit(limit);
  return (data || []).map((d: { vocab_id: number }) => d.vocab_id);
}

export async function getMasteredCount(studentId: string): Promise<number> {
  if (IS_MOCK_MODE) return mockStorage.getMasteredCount(studentId);

  const { count } = await supabase
    .from('vocab_mastery')
    .select('*', { count: 'exact', head: true })
    .eq('student_id', studentId)
    .gte('mastery_level', 3);
  return count || 0;
}

// ============================================
// ADMIN FUNCTIONS (teacher dashboard)
// ============================================

export async function adminGetAllStudents(): Promise<AdminStudentRow[]> {
  if (IS_MOCK_MODE) return mockStorage.adminGetAllStudents();

  const { data, error } = await supabase
    .from('admin_student_overview')
    .select('*');
  if (error) throw error;
  return (data || []) as AdminStudentRow[];
}

export async function adminDeleteStudent(studentId: string) {
  if (IS_MOCK_MODE) return mockStorage.adminDeleteStudent(studentId);

  const { error } = await supabase.from('students').delete().eq('id', studentId);
  if (error) throw error;
}

export async function adminResetStudent(studentId: string) {
  if (IS_MOCK_MODE) return mockStorage.adminResetStudent(studentId);

  // Reset stats but keep the student record & name
  await supabase
    .from('students')
    .update({
      total_xp: 0,
      total_questions_answered: 0,
      total_correct: 0,
      total_time_seconds: 0,
      current_streak: 0,
      longest_streak: 0,
      last_played_date: null,
      title: 'Beginner',
    })
    .eq('id', studentId);
  // Also clear sessions, achievements, mastery (foreign keys cascade)
  await supabase.from('game_sessions').delete().eq('student_id', studentId);
  await supabase.from('achievements').delete().eq('student_id', studentId);
  await supabase.from('vocab_mastery').delete().eq('student_id', studentId);
  await supabase.from('daily_checkins').delete().eq('student_id', studentId);
}

export async function adminResetYearLeaderboard(yearLabel: string) {
  if (IS_MOCK_MODE) return mockStorage.adminResetYearLeaderboard(yearLabel);

  // 1. Snapshot current leaderboard into year_history
  const { data: students } = await supabase
    .from('students')
    .select('*')
    .gt('total_xp', 0)
    .order('total_xp', { ascending: false });

  if (students && students.length > 0) {
    const records: Omit<YearHistoryRow, 'id' | 'archived_at'>[] = students.map((s, idx) => ({
      student_id: s.id,
      student_name: s.name,
      year_label: yearLabel,
      final_rank: idx + 1,
      final_xp: s.total_xp,
      total_questions: s.total_questions_answered,
      total_correct: s.total_correct,
      total_time_seconds: s.total_time_seconds || 0,
    }));
    await supabase.from('year_history').insert(records);

    // 2. Move current totals → archived, reset active counters
    for (const s of students) {
      await supabase
        .from('students')
        .update({
          archived_total_xp: (s.archived_total_xp || 0) + s.total_xp,
          archived_questions: (s.archived_questions || 0) + s.total_questions_answered,
          archived_correct: (s.archived_correct || 0) + s.total_correct,
          archived_time_seconds: (s.archived_time_seconds || 0) + (s.total_time_seconds || 0),
          last_archive_at: new Date().toISOString(),
          // reset
          total_xp: 0,
          total_questions_answered: 0,
          total_correct: 0,
          total_time_seconds: 0,
          current_streak: 0,
          // keep: longest_streak, name, avatar, etc.
          title: 'Beginner',
        })
        .eq('id', s.id);
    }
  }
}

export async function adminGetYearHistory(yearLabel?: string): Promise<YearHistoryRow[]> {
  if (IS_MOCK_MODE) return mockStorage.adminGetYearHistory(yearLabel);

  let query = supabase.from('year_history').select('*').order('final_rank', { ascending: true });
  if (yearLabel) query = query.eq('year_label', yearLabel);
  const { data, error } = await query;
  if (error) throw error;
  return (data || []) as YearHistoryRow[];
}

export async function adminGetYearLabels(): Promise<string[]> {
  if (IS_MOCK_MODE) return mockStorage.adminGetYearLabels();

  const { data } = await supabase
    .from('year_history')
    .select('year_label');
  const labels = new Set((data || []).map((d: { year_label: string }) => d.year_label));
  return Array.from(labels).sort().reverse();
}

// Get student's vocab stats — what they got wrong / right most
export interface VocabStat {
  vocab_id: number;
  times_seen: number;
  times_correct: number;
  times_wrong: number;
  accuracy: number;
  mastery_level: number;
  last_seen: string;
}

export async function adminGetStudentVocabStats(studentId: string): Promise<VocabStat[]> {
  if (IS_MOCK_MODE) return mockStorage.adminGetStudentVocabStats(studentId);

  const { data } = await supabase
    .from('vocab_mastery')
    .select('*')
    .eq('student_id', studentId);

  return (data || []).map((d: {
    vocab_id: number;
    times_seen: number;
    times_correct: number;
    mastery_level: number;
    last_seen: string;
  }) => ({
    vocab_id: d.vocab_id,
    times_seen: d.times_seen,
    times_correct: d.times_correct,
    times_wrong: d.times_seen - d.times_correct,
    accuracy: d.times_seen > 0 ? Math.round((d.times_correct / d.times_seen) * 100) : 0,
    mastery_level: d.mastery_level,
    last_seen: d.last_seen,
  }));
}

export async function adminGetStudentRecentSessions(studentId: string, limit = 20) {
  if (IS_MOCK_MODE) return mockStorage.adminGetStudentRecentSessions(studentId, limit);

  const { data } = await supabase
    .from('game_sessions')
    .select('*')
    .eq('student_id', studentId)
    .order('played_at', { ascending: false })
    .limit(limit);

  return data || [];
}

// ============================================
// Monthly leaderboard (any past or current month)
// ============================================
export interface MonthlyLeaderboardRow {
  id: string;
  name: string;
  avatar_emoji: string;
  title: string;
  monthly_xp: number;
  monthly_questions: number;
  monthly_correct: number;
  monthly_time: number;
  monthly_games: number;
  monthly_accuracy: number | null;
  monthly_avg_speed: number | null;
  total_xp: number; // lifetime accumulated (NOT reset)
}

// yearMonth format: 'YYYY-MM' e.g. '2026-04'
export async function adminGetMonthlyLeaderboard(yearMonth: string): Promise<MonthlyLeaderboardRow[]> {
  if (IS_MOCK_MODE) return mockStorage.adminGetMonthlyLeaderboard(yearMonth);

  const startDate = `${yearMonth}-01`;
  const [y, m] = yearMonth.split('-').map(Number);
  const nextY = m === 12 ? y + 1 : y;
  const nextM = m === 12 ? 1 : m + 1;
  const endDate = `${nextY}-${String(nextM).padStart(2, '0')}-01`;

  // Fetch all students (so we know names/avatars/total_xp)
  const { data: students } = await supabase
    .from('students')
    .select('id, name, avatar_emoji, title, total_xp');

  // Fetch all sessions in this month
  const { data: sessions } = await supabase
    .from('game_sessions')
    .select('student_id, xp_earned, questions_count, correct_count, duration_seconds')
    .gte('played_at', startDate)
    .lt('played_at', endDate);

  const studentMap = new Map<string, MonthlyLeaderboardRow>();
  (students || []).forEach((s: { id: string; name: string; avatar_emoji: string; title: string; total_xp: number }) => {
    studentMap.set(s.id, {
      id: s.id,
      name: s.name,
      avatar_emoji: s.avatar_emoji,
      title: s.title,
      total_xp: s.total_xp,
      monthly_xp: 0,
      monthly_questions: 0,
      monthly_correct: 0,
      monthly_time: 0,
      monthly_games: 0,
      monthly_accuracy: null,
      monthly_avg_speed: null,
    });
  });

  (sessions || []).forEach((sess: { student_id: string; xp_earned: number; questions_count: number; correct_count: number; duration_seconds: number }) => {
    const row = studentMap.get(sess.student_id);
    if (!row) return;
    row.monthly_xp += sess.xp_earned || 0;
    row.monthly_questions += sess.questions_count || 0;
    row.monthly_correct += sess.correct_count || 0;
    row.monthly_time += sess.duration_seconds || 0;
    row.monthly_games += 1;
  });

  const result = Array.from(studentMap.values())
    .filter((r) => r.monthly_xp > 0)
    .map((r) => ({
      ...r,
      monthly_accuracy: r.monthly_questions > 0
        ? Math.round((r.monthly_correct / r.monthly_questions) * 1000) / 10
        : null,
      monthly_avg_speed: r.monthly_questions > 0
        ? Math.round((r.monthly_time / r.monthly_questions) * 10) / 10
        : null,
    }))
    .sort((a, b) => {
      if (b.monthly_xp !== a.monthly_xp) return b.monthly_xp - a.monthly_xp;
      return a.monthly_time - b.monthly_time;
    });

  return result;
}
