-- ============================================
-- Senior 3 Vocabulary Game - Supabase Schema
-- Run this in Supabase Dashboard → SQL Editor
-- ============================================

-- 1. Students
CREATE TABLE IF NOT EXISTS students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  total_xp INTEGER DEFAULT 0,
  current_streak INTEGER DEFAULT 0,
  longest_streak INTEGER DEFAULT 0,
  last_played_date DATE,
  total_questions_answered INTEGER DEFAULT 0,
  total_correct INTEGER DEFAULT 0,
  total_time_seconds INTEGER DEFAULT 0,
  best_speed_seconds INTEGER,
  -- Archived stats (after a yearly reset)
  archived_total_xp INTEGER DEFAULT 0,
  archived_questions INTEGER DEFAULT 0,
  archived_correct INTEGER DEFAULT 0,
  archived_time_seconds INTEGER DEFAULT 0,
  last_archive_at TIMESTAMPTZ,
  avatar_emoji TEXT DEFAULT '🌸',
  title TEXT DEFAULT 'Beginner',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Game sessions
CREATE TABLE IF NOT EXISTS game_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  score INTEGER NOT NULL,
  xp_earned INTEGER NOT NULL,
  questions_count INTEGER NOT NULL,
  correct_count INTEGER NOT NULL,
  duration_seconds INTEGER,
  played_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Daily check-ins
CREATE TABLE IF NOT EXISTS daily_checkins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  checkin_date DATE NOT NULL,
  checkin_time TIMESTAMPTZ DEFAULT NOW(),
  is_first_of_day BOOLEAN DEFAULT FALSE,
  bonus_xp INTEGER DEFAULT 0,
  UNIQUE(student_id, checkin_date)
);

-- 4. Achievement unlocks
CREATE TABLE IF NOT EXISTS achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  achievement_key TEXT NOT NULL,
  unlocked_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(student_id, achievement_key)
);

-- 5. Vocab mastery
CREATE TABLE IF NOT EXISTS vocab_mastery (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  vocab_id INTEGER NOT NULL,
  times_seen INTEGER DEFAULT 0,
  times_correct INTEGER DEFAULT 0,
  mastery_level INTEGER DEFAULT 0,
  last_seen TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(student_id, vocab_id)
);

-- 6. Year history (snapshots after each year-end reset)
CREATE TABLE IF NOT EXISTS year_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  student_name TEXT,
  year_label TEXT NOT NULL,
  final_rank INTEGER,
  final_xp INTEGER NOT NULL,
  total_questions INTEGER,
  total_correct INTEGER,
  total_time_seconds INTEGER,
  archived_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- Indexes
-- ============================================
CREATE INDEX IF NOT EXISTS idx_students_total_xp ON students(total_xp DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_student_date ON game_sessions(student_id, played_at DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_played_at ON game_sessions(played_at DESC);
CREATE INDEX IF NOT EXISTS idx_checkins_date ON daily_checkins(checkin_date, checkin_time);
CREATE INDEX IF NOT EXISTS idx_year_history_year ON year_history(year_label);

-- ============================================
-- Row Level Security
-- ============================================
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE game_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE vocab_mastery ENABLE ROW LEVEL SECURITY;
ALTER TABLE year_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read students" ON students;
DROP POLICY IF EXISTS "Public insert students" ON students;
DROP POLICY IF EXISTS "Public update students" ON students;
DROP POLICY IF EXISTS "Public delete students" ON students;
CREATE POLICY "Public read students" ON students FOR SELECT USING (true);
CREATE POLICY "Public insert students" ON students FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update students" ON students FOR UPDATE USING (true);
CREATE POLICY "Public delete students" ON students FOR DELETE USING (true);

DROP POLICY IF EXISTS "Public read sessions" ON game_sessions;
DROP POLICY IF EXISTS "Public insert sessions" ON game_sessions;
CREATE POLICY "Public read sessions" ON game_sessions FOR SELECT USING (true);
CREATE POLICY "Public insert sessions" ON game_sessions FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public read checkins" ON daily_checkins;
DROP POLICY IF EXISTS "Public insert checkins" ON daily_checkins;
CREATE POLICY "Public read checkins" ON daily_checkins FOR SELECT USING (true);
CREATE POLICY "Public insert checkins" ON daily_checkins FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public read achievements" ON achievements;
DROP POLICY IF EXISTS "Public insert achievements" ON achievements;
CREATE POLICY "Public read achievements" ON achievements FOR SELECT USING (true);
CREATE POLICY "Public insert achievements" ON achievements FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public read mastery" ON vocab_mastery;
DROP POLICY IF EXISTS "Public insert mastery" ON vocab_mastery;
DROP POLICY IF EXISTS "Public update mastery" ON vocab_mastery;
CREATE POLICY "Public read mastery" ON vocab_mastery FOR SELECT USING (true);
CREATE POLICY "Public insert mastery" ON vocab_mastery FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update mastery" ON vocab_mastery FOR UPDATE USING (true);

DROP POLICY IF EXISTS "Public read history" ON year_history;
DROP POLICY IF EXISTS "Public insert history" ON year_history;
CREATE POLICY "Public read history" ON year_history FOR SELECT USING (true);
CREATE POLICY "Public insert history" ON year_history FOR INSERT WITH CHECK (true);

-- ============================================
-- Leaderboard views
-- ============================================
DROP VIEW IF EXISTS leaderboard_today;
CREATE VIEW leaderboard_today AS
SELECT
  s.id, s.name, s.avatar_emoji, s.title, s.total_xp,
  COALESCE(SUM(gs.xp_earned), 0) AS xp,
  COALESCE(SUM(gs.questions_count), 0) AS questions,
  COALESCE(SUM(gs.correct_count), 0) AS correct,
  COALESCE(SUM(gs.duration_seconds), 0) AS total_time,
  COUNT(gs.id) AS games_played,
  CASE
    WHEN SUM(gs.questions_count) > 0
    THEN ROUND(SUM(gs.duration_seconds)::numeric / SUM(gs.questions_count), 1)
    ELSE NULL
  END AS avg_time_per_q
FROM students s
LEFT JOIN game_sessions gs ON gs.student_id = s.id AND DATE(gs.played_at) = CURRENT_DATE
GROUP BY s.id
HAVING COALESCE(SUM(gs.xp_earned), 0) > 0
ORDER BY xp DESC, total_time ASC;

DROP VIEW IF EXISTS leaderboard_week;
CREATE VIEW leaderboard_week AS
SELECT
  s.id, s.name, s.avatar_emoji, s.title, s.total_xp,
  COALESCE(SUM(gs.xp_earned), 0) AS xp,
  COALESCE(SUM(gs.questions_count), 0) AS questions,
  COALESCE(SUM(gs.correct_count), 0) AS correct,
  COALESCE(SUM(gs.duration_seconds), 0) AS total_time,
  COUNT(gs.id) AS games_played,
  CASE
    WHEN SUM(gs.questions_count) > 0
    THEN ROUND(SUM(gs.duration_seconds)::numeric / SUM(gs.questions_count), 1)
    ELSE NULL
  END AS avg_time_per_q
FROM students s
LEFT JOIN game_sessions gs ON gs.student_id = s.id
  AND gs.played_at >= DATE_TRUNC('week', CURRENT_DATE)
GROUP BY s.id
HAVING COALESCE(SUM(gs.xp_earned), 0) > 0
ORDER BY xp DESC, total_time ASC;

DROP VIEW IF EXISTS leaderboard_month;
CREATE VIEW leaderboard_month AS
SELECT
  s.id, s.name, s.avatar_emoji, s.title, s.total_xp,
  COALESCE(SUM(gs.xp_earned), 0) AS xp,
  COALESCE(SUM(gs.questions_count), 0) AS questions,
  COALESCE(SUM(gs.correct_count), 0) AS correct,
  COALESCE(SUM(gs.duration_seconds), 0) AS total_time,
  COUNT(gs.id) AS games_played,
  CASE
    WHEN SUM(gs.questions_count) > 0
    THEN ROUND(SUM(gs.duration_seconds)::numeric / SUM(gs.questions_count), 1)
    ELSE NULL
  END AS avg_time_per_q
FROM students s
LEFT JOIN game_sessions gs ON gs.student_id = s.id
  AND gs.played_at >= DATE_TRUNC('month', CURRENT_DATE)
GROUP BY s.id
HAVING COALESCE(SUM(gs.xp_earned), 0) > 0
ORDER BY xp DESC, total_time ASC;

DROP VIEW IF EXISTS leaderboard_year;
CREATE VIEW leaderboard_year AS
SELECT
  s.id, s.name, s.avatar_emoji, s.title, s.total_xp AS xp,
  s.total_xp,
  s.total_questions_answered AS questions,
  s.total_correct AS correct,
  s.total_time_seconds AS total_time,
  s.current_streak, s.longest_streak,
  CASE
    WHEN s.total_questions_answered > 0
    THEN ROUND(s.total_time_seconds::numeric / s.total_questions_answered, 1)
    ELSE NULL
  END AS avg_time_per_q
FROM students s
WHERE s.total_xp > 0
ORDER BY s.total_xp DESC, s.total_time_seconds ASC;

-- ============================================
-- Admin view: ALL students (incl. inactive)
-- ============================================
DROP VIEW IF EXISTS admin_student_overview;
CREATE VIEW admin_student_overview AS
SELECT
  s.id, s.name, s.avatar_emoji, s.title,
  s.total_xp, s.total_questions_answered AS questions, s.total_correct AS correct,
  s.total_time_seconds AS total_time,
  s.current_streak, s.longest_streak,
  s.last_played_date, s.created_at, s.updated_at,
  s.archived_total_xp, s.last_archive_at,
  (SELECT COUNT(*) FROM game_sessions gs WHERE gs.student_id = s.id) AS total_games,
  (SELECT MAX(gs.played_at) FROM game_sessions gs WHERE gs.student_id = s.id) AS last_played_at,
  (SELECT COUNT(*) FROM game_sessions gs WHERE gs.student_id = s.id AND gs.played_at >= NOW() - INTERVAL '7 days') AS games_last_7d,
  (SELECT COUNT(*) FROM achievements a WHERE a.student_id = s.id) AS achievements_unlocked,
  CASE
    WHEN s.total_questions_answered > 0
    THEN ROUND(s.total_correct::numeric * 100 / s.total_questions_answered, 1)
    ELSE NULL
  END AS accuracy_pct
FROM students s
ORDER BY s.total_xp DESC NULLS LAST;
