// 本地试玩模式 - 用 localStorage 模拟 Supabase
// 当 SUPABASE_URL 没设置时自动使用

import type { Student } from './types';

const KEY_STUDENTS = 'mock_students';
const KEY_SESSIONS = 'mock_sessions';
const KEY_CHECKINS = 'mock_checkins';
const KEY_ACHIEVEMENTS = 'mock_achievements';
const KEY_MASTERY = 'mock_mastery';

function read<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(key, JSON.stringify(value));
}

function uuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

// =========== Mock 操作 ===========

export const mockStorage = {
  async getOrCreateStudent(name: string): Promise<Student> {
    const trimmed = name.trim();
    const students = read<Student[]>(KEY_STUDENTS, []);
    const found = students.find((s) => s.name.toLowerCase() === trimmed.toLowerCase());
    if (found) return found;
    const newStudent: Student = {
      id: uuid(),
      name: trimmed,
      total_xp: 0,
      current_streak: 0,
      longest_streak: 0,
      last_played_date: null,
      total_questions_answered: 0,
      total_correct: 0,
      total_time_seconds: 0,
      best_speed_seconds: null,
      avatar_emoji: '🌸',
      title: 'Beginner',
      created_at: new Date().toISOString(),
    };
    students.push(newStudent);
    write(KEY_STUDENTS, students);
    return newStudent;
  },

  async getStudentById(id: string): Promise<Student | null> {
    const students = read<Student[]>(KEY_STUDENTS, []);
    const found = students.find((s) => s.id === id);
    if (!found) return null;
    // Migrate old data: ensure new fields exist
    return {
      ...found,
      total_time_seconds: found.total_time_seconds ?? 0,
      best_speed_seconds: found.best_speed_seconds ?? null,
      avatar_emoji: found.avatar_emoji ?? '🌸',
      title: found.title ?? 'Beginner',
    };
  },

  async updateStudent(id: string, updates: Partial<Student>) {
    const students = read<Student[]>(KEY_STUDENTS, []);
    const idx = students.findIndex((s) => s.id === id);
    if (idx >= 0) {
      students[idx] = { ...students[idx], ...updates };
      write(KEY_STUDENTS, students);
    }
  },

  async saveGameSession(session: {
    student_id: string;
    score: number;
    xp_earned: number;
    questions_count: number;
    correct_count: number;
    duration_seconds?: number;
  }) {
    const sessions = read<Array<typeof session & { id: string; played_at: string }>>(KEY_SESSIONS, []);
    sessions.push({ ...session, id: uuid(), played_at: new Date().toISOString() });
    write(KEY_SESSIONS, sessions);
  },

  async tryDailyCheckin(studentId: string) {
    const today = new Date().toISOString().slice(0, 10);
    const checkins = read<Array<{ student_id: string; checkin_date: string; checkin_time: string }>>(KEY_CHECKINS, []);
    const existing = checkins.find((c) => c.student_id === studentId && c.checkin_date === today);
    if (existing) {
      return { isFirstOfDay: false, position: 0, bonusXP: 0, alreadyCheckedIn: true };
    }
    const todayCount = checkins.filter((c) => c.checkin_date === today).length;
    const position = todayCount + 1;
    const isFirstOfDay = position === 1;
    let bonusXP = 20;
    if (position === 1) bonusXP = 100;
    else if (position === 2) bonusXP = 50;
    else if (position === 3) bonusXP = 30;
    checkins.push({
      student_id: studentId,
      checkin_date: today,
      checkin_time: new Date().toISOString(),
    });
    write(KEY_CHECKINS, checkins);
    return { isFirstOfDay, position, bonusXP, alreadyCheckedIn: false };
  },

  async getLeaderboard(type: 'today' | 'week' | 'month' | 'year', limit = 10) {
    const students = read<Student[]>(KEY_STUDENTS, []);
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay());
    const weekStartStr = weekStart.toISOString().slice(0, 10);
    const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;

    const allSessions = read<Array<{ student_id: string; xp_earned: number; questions_count: number; correct_count: number; duration_seconds: number; played_at: string }>>(KEY_SESSIONS, []);

    return students
      .map((s) => {
        let xp = 0;
        let questions = 0;
        let correct = 0;
        let total_time = 0;
        let games_played = 0;

        if (type === 'year') {
          xp = s.total_xp;
          questions = s.total_questions_answered;
          correct = s.total_correct;
          total_time = s.total_time_seconds || 0;
        } else {
          const filtered = allSessions.filter((sess) => {
            if (sess.student_id !== s.id) return false;
            const date = sess.played_at.slice(0, 10);
            if (type === 'today') return date === today;
            if (type === 'week') return date >= weekStartStr;
            if (type === 'month') return date >= monthStart;
            return false;
          });
          xp = filtered.reduce((sum, x) => sum + (x.xp_earned || 0), 0);
          questions = filtered.reduce((sum, x) => sum + (x.questions_count || 0), 0);
          correct = filtered.reduce((sum, x) => sum + (x.correct_count || 0), 0);
          total_time = filtered.reduce((sum, x) => sum + (x.duration_seconds || 0), 0);
          games_played = filtered.length;
        }
        return {
          id: s.id,
          name: s.name,
          avatar_emoji: s.avatar_emoji,
          title: s.title,
          xp,
          total_xp: s.total_xp,
          questions,
          correct,
          total_time,
          games_played,
          avg_time_per_q: questions > 0 ? Math.round((total_time / questions) * 10) / 10 : null,
          current_streak: s.current_streak,
          longest_streak: s.longest_streak,
        };
      })
      .filter((e) => e.xp > 0)
      .sort((a, b) => {
        if (b.xp !== a.xp) return b.xp - a.xp;
        return a.total_time - b.total_time; // tiebreaker: faster wins
      })
      .slice(0, limit);
  },

  async getUnlockedAchievements(studentId: string): Promise<string[]> {
    const data = read<Array<{ student_id: string; achievement_key: string }>>(KEY_ACHIEVEMENTS, []);
    return data.filter((d) => d.student_id === studentId).map((d) => d.achievement_key);
  },

  async unlockAchievement(studentId: string, key: string) {
    const data = read<Array<{ student_id: string; achievement_key: string; unlocked_at: string }>>(KEY_ACHIEVEMENTS, []);
    if (!data.some((d) => d.student_id === studentId && d.achievement_key === key)) {
      data.push({ student_id: studentId, achievement_key: key, unlocked_at: new Date().toISOString() });
      write(KEY_ACHIEVEMENTS, data);
    }
  },

  async updateVocabMastery(studentId: string, vocabId: number, isCorrect: boolean) {
    const data = read<Array<{
      student_id: string;
      vocab_id: number;
      times_seen: number;
      times_correct: number;
      mastery_level: number;
      last_seen: string;
    }>>(KEY_MASTERY, []);
    const idx = data.findIndex((d) => d.student_id === studentId && d.vocab_id === vocabId);
    if (idx >= 0) {
      data[idx] = {
        ...data[idx],
        times_seen: data[idx].times_seen + 1,
        times_correct: data[idx].times_correct + (isCorrect ? 1 : 0),
        mastery_level: Math.max(0, Math.min(5, data[idx].mastery_level + (isCorrect ? 1 : -1))),
        last_seen: new Date().toISOString(),
      };
    } else {
      data.push({
        student_id: studentId,
        vocab_id: vocabId,
        times_seen: 1,
        times_correct: isCorrect ? 1 : 0,
        mastery_level: isCorrect ? 1 : 0,
        last_seen: new Date().toISOString(),
      });
    }
    write(KEY_MASTERY, data);
  },

  async getRecentVocabIds(studentId: string, limit = 30): Promise<number[]> {
    const data = read<Array<{ student_id: string; vocab_id: number; last_seen: string }>>(KEY_MASTERY, []);
    return data
      .filter((d) => d.student_id === studentId)
      .sort((a, b) => b.last_seen.localeCompare(a.last_seen))
      .slice(0, limit)
      .map((d) => d.vocab_id);
  },

  async getMasteredCount(studentId: string): Promise<number> {
    const data = read<Array<{ student_id: string; mastery_level: number }>>(KEY_MASTERY, []);
    return data.filter((d) => d.student_id === studentId && d.mastery_level >= 3).length;
  },

  // ============ ADMIN ============

  async adminGetAllStudents() {
    const students = read<Student[]>(KEY_STUDENTS, []);
    const sessions = read<Array<{
      student_id: string; xp_earned: number; questions_count: number;
      correct_count: number; duration_seconds: number; played_at: string;
    }>>(KEY_SESSIONS, []);
    const achievements = read<Array<{ student_id: string; achievement_key: string }>>(KEY_ACHIEVEMENTS, []);
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const sevenDaysAgoStr = sevenDaysAgo.toISOString();

    return students.map((s) => {
      const studentSessions = sessions.filter((sess) => sess.student_id === s.id);
      const lastPlayed = studentSessions
        .map((x) => x.played_at)
        .sort()
        .reverse()[0] || null;
      const games_last_7d = studentSessions.filter((x) => x.played_at >= sevenDaysAgoStr).length;
      const ach_count = achievements.filter((a) => a.student_id === s.id).length;
      return {
        id: s.id,
        name: s.name,
        avatar_emoji: s.avatar_emoji,
        title: s.title,
        total_xp: s.total_xp,
        questions: s.total_questions_answered,
        correct: s.total_correct,
        total_time: s.total_time_seconds || 0,
        current_streak: s.current_streak,
        longest_streak: s.longest_streak,
        last_played_date: s.last_played_date,
        last_played_at: lastPlayed,
        created_at: s.created_at || '',
        total_games: studentSessions.length,
        games_last_7d,
        achievements_unlocked: ach_count,
        accuracy_pct: s.total_questions_answered > 0
          ? Math.round((s.total_correct / s.total_questions_answered) * 1000) / 10
          : null,
        archived_total_xp: s.archived_total_xp || 0,
        last_archive_at: s.last_archive_at || null,
      };
    }).sort((a, b) => b.total_xp - a.total_xp);
  },

  async adminDeleteStudent(studentId: string) {
    const students = read<Student[]>(KEY_STUDENTS, []);
    write(KEY_STUDENTS, students.filter((s) => s.id !== studentId));
    const sessions = read<Array<{ student_id: string }>>(KEY_SESSIONS, []);
    write(KEY_SESSIONS, sessions.filter((s) => s.student_id !== studentId));
    const checkins = read<Array<{ student_id: string }>>(KEY_CHECKINS, []);
    write(KEY_CHECKINS, checkins.filter((s) => s.student_id !== studentId));
    const ach = read<Array<{ student_id: string }>>(KEY_ACHIEVEMENTS, []);
    write(KEY_ACHIEVEMENTS, ach.filter((s) => s.student_id !== studentId));
    const mast = read<Array<{ student_id: string }>>(KEY_MASTERY, []);
    write(KEY_MASTERY, mast.filter((s) => s.student_id !== studentId));
  },

  async adminResetStudent(studentId: string) {
    const students = read<Student[]>(KEY_STUDENTS, []);
    const idx = students.findIndex((s) => s.id === studentId);
    if (idx >= 0) {
      students[idx] = {
        ...students[idx],
        total_xp: 0,
        total_questions_answered: 0,
        total_correct: 0,
        total_time_seconds: 0,
        current_streak: 0,
        longest_streak: 0,
        last_played_date: null,
        title: 'Beginner',
      };
      write(KEY_STUDENTS, students);
    }
    const sessions = read<Array<{ student_id: string }>>(KEY_SESSIONS, []);
    write(KEY_SESSIONS, sessions.filter((s) => s.student_id !== studentId));
    const checkins = read<Array<{ student_id: string }>>(KEY_CHECKINS, []);
    write(KEY_CHECKINS, checkins.filter((s) => s.student_id !== studentId));
    const ach = read<Array<{ student_id: string }>>(KEY_ACHIEVEMENTS, []);
    write(KEY_ACHIEVEMENTS, ach.filter((s) => s.student_id !== studentId));
    const mast = read<Array<{ student_id: string }>>(KEY_MASTERY, []);
    write(KEY_MASTERY, mast.filter((s) => s.student_id !== studentId));
  },

  async adminResetYearLeaderboard(yearLabel: string) {
    const KEY_YEAR_HISTORY = 'mock_year_history';
    const students = read<Student[]>(KEY_STUDENTS, []);
    const active = students.filter((s) => s.total_xp > 0).sort((a, b) => b.total_xp - a.total_xp);

    const history = read<Array<{
      id: string; student_id: string; student_name: string; year_label: string;
      final_rank: number; final_xp: number; total_questions: number;
      total_correct: number; total_time_seconds: number; archived_at: string;
    }>>(KEY_YEAR_HISTORY, []);

    active.forEach((s, idx) => {
      history.push({
        id: uuid(),
        student_id: s.id,
        student_name: s.name,
        year_label: yearLabel,
        final_rank: idx + 1,
        final_xp: s.total_xp,
        total_questions: s.total_questions_answered,
        total_correct: s.total_correct,
        total_time_seconds: s.total_time_seconds || 0,
        archived_at: new Date().toISOString(),
      });
    });
    write(KEY_YEAR_HISTORY, history);

    // Reset
    const updated = students.map((s) => ({
      ...s,
      archived_total_xp: (s.archived_total_xp || 0) + s.total_xp,
      archived_questions: (s.archived_questions || 0) + s.total_questions_answered,
      archived_correct: (s.archived_correct || 0) + s.total_correct,
      archived_time_seconds: (s.archived_time_seconds || 0) + (s.total_time_seconds || 0),
      last_archive_at: new Date().toISOString(),
      total_xp: 0,
      total_questions_answered: 0,
      total_correct: 0,
      total_time_seconds: 0,
      current_streak: 0,
      title: 'Beginner',
    }));
    write(KEY_STUDENTS, updated);

    // Clear sessions/checkins/etc
    write(KEY_SESSIONS, []);
    write(KEY_CHECKINS, []);
    write(KEY_ACHIEVEMENTS, []);
    write(KEY_MASTERY, []);
  },

  async adminGetYearHistory(yearLabel?: string) {
    const KEY_YEAR_HISTORY = 'mock_year_history';
    const history = read<Array<{
      id: string; student_id: string; student_name: string; year_label: string;
      final_rank: number; final_xp: number; total_questions: number;
      total_correct: number; total_time_seconds: number; archived_at: string;
    }>>(KEY_YEAR_HISTORY, []);
    const filtered = yearLabel ? history.filter((h) => h.year_label === yearLabel) : history;
    return filtered.sort((a, b) => a.final_rank - b.final_rank);
  },

  async adminGetYearLabels() {
    const KEY_YEAR_HISTORY = 'mock_year_history';
    const history = read<Array<{ year_label: string }>>(KEY_YEAR_HISTORY, []);
    return Array.from(new Set(history.map((h) => h.year_label))).sort().reverse();
  },

  async adminGetStudentVocabStats(studentId: string) {
    const data = read<Array<{
      student_id: string;
      vocab_id: number;
      times_seen: number;
      times_correct: number;
      mastery_level: number;
      last_seen: string;
    }>>(KEY_MASTERY, []);
    return data
      .filter((d) => d.student_id === studentId)
      .map((d) => ({
        vocab_id: d.vocab_id,
        times_seen: d.times_seen,
        times_correct: d.times_correct,
        times_wrong: d.times_seen - d.times_correct,
        accuracy: d.times_seen > 0 ? Math.round((d.times_correct / d.times_seen) * 100) : 0,
        mastery_level: d.mastery_level,
        last_seen: d.last_seen,
      }));
  },

  async adminGetStudentRecentSessions(studentId: string, limit = 20) {
    const data = read<Array<{
      id: string; student_id: string; score: number; xp_earned: number;
      questions_count: number; correct_count: number; duration_seconds: number;
      played_at: string;
    }>>(KEY_SESSIONS, []);
    return data
      .filter((d) => d.student_id === studentId)
      .sort((a, b) => b.played_at.localeCompare(a.played_at))
      .slice(0, limit);
  },

  async adminGetMonthlyLeaderboard(yearMonth: string) {
    const students = read<Student[]>(KEY_STUDENTS, []);
    const sessions = read<Array<{
      student_id: string; xp_earned: number; questions_count: number;
      correct_count: number; duration_seconds: number; played_at: string;
    }>>(KEY_SESSIONS, []);

    const startDate = `${yearMonth}-01`;
    const [y, m] = yearMonth.split('-').map(Number);
    const nextY = m === 12 ? y + 1 : y;
    const nextM = m === 12 ? 1 : m + 1;
    const endDate = `${nextY}-${String(nextM).padStart(2, '0')}-01`;

    return students
      .map((s) => {
        const monthSessions = sessions.filter((sess) => {
          if (sess.student_id !== s.id) return false;
          const date = sess.played_at.slice(0, 10);
          return date >= startDate && date < endDate;
        });
        const monthly_xp = monthSessions.reduce((sum, x) => sum + (x.xp_earned || 0), 0);
        const monthly_questions = monthSessions.reduce((sum, x) => sum + (x.questions_count || 0), 0);
        const monthly_correct = monthSessions.reduce((sum, x) => sum + (x.correct_count || 0), 0);
        const monthly_time = monthSessions.reduce((sum, x) => sum + (x.duration_seconds || 0), 0);
        return {
          id: s.id,
          name: s.name,
          avatar_emoji: s.avatar_emoji,
          title: s.title,
          total_xp: s.total_xp,
          monthly_xp,
          monthly_questions,
          monthly_correct,
          monthly_time,
          monthly_games: monthSessions.length,
          monthly_accuracy: monthly_questions > 0
            ? Math.round((monthly_correct / monthly_questions) * 1000) / 10
            : null,
          monthly_avg_speed: monthly_questions > 0
            ? Math.round((monthly_time / monthly_questions) * 10) / 10
            : null,
        };
      })
      .filter((r) => r.monthly_xp > 0)
      .sort((a, b) => {
        if (b.monthly_xp !== a.monthly_xp) return b.monthly_xp - a.monthly_xp;
        return a.monthly_time - b.monthly_time;
      });
  },
};

export const IS_MOCK_MODE = !process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL.includes('placeholder');
