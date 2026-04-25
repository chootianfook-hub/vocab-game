'use client';

import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  adminGetAllStudents,
  adminDeleteStudent,
  adminResetStudent,
  adminResetYearLeaderboard,
  adminGetYearHistory,
  adminGetYearLabels,
  adminGetStudentVocabStats,
  adminGetStudentRecentSessions,
  adminGetMonthlyLeaderboard,
  type VocabStat,
  type MonthlyLeaderboardRow,
} from '@/lib/supabase';
import { getRank, levelFromXP, formatDuration } from '@/lib/gameLogic';
import { VOCAB } from '@/lib/questionGenerator';
import type { AdminStudentRow, YearHistoryRow } from '@/lib/types';

// Default password — teacher should change in env var or here
const DEFAULT_ADMIN_PASSWORD = process.env.NEXT_PUBLIC_ADMIN_PASSWORD || 'teacher2026';

type SortKey = 'xp' | 'name' | 'questions' | 'accuracy' | 'last_played' | 'streak' | 'games_7d';
type SortDir = 'asc' | 'desc';
type ActivityFilter = 'all' | 'active_7d' | 'inactive_7d' | 'never_played';

export default function AdminPage() {
  const [authed, setAuthed] = useState(false);
  const [pwInput, setPwInput] = useState('');
  const [pwError, setPwError] = useState('');

  const [students, setStudents] = useState<AdminStudentRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>('xp');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [filter, setFilter] = useState<ActivityFilter>('all');
  const [search, setSearch] = useState('');

  const [showResetYearConfirm, setShowResetYearConfirm] = useState(false);
  const [yearLabel, setYearLabel] = useState(`${new Date().getFullYear()}`);
  const [resetting, setResetting] = useState(false);

  const [showStudentMenu, setShowStudentMenu] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [historyData, setHistoryData] = useState<YearHistoryRow[]>([]);
  const [historyYears, setHistoryYears] = useState<string[]>([]);
  const [selectedYear, setSelectedYear] = useState<string>('');

  // Student detail modal
  const [detailStudent, setDetailStudent] = useState<AdminStudentRow | null>(null);
  const [detailVocabStats, setDetailVocabStats] = useState<VocabStat[]>([]);
  const [detailSessions, setDetailSessions] = useState<Array<{
    id: string; score: number; xp_earned: number; questions_count: number;
    correct_count: number; duration_seconds: number; played_at: string;
  }>>([]);
  const [detailLoading, setDetailLoading] = useState(false);

  // Monthly leaderboard modal
  const [showMonthly, setShowMonthly] = useState(false);
  const [monthlyData, setMonthlyData] = useState<MonthlyLeaderboardRow[]>([]);
  const [monthlyLoading, setMonthlyLoading] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });

  // Check saved auth
  useEffect(() => {
    if (typeof window !== 'undefined' && sessionStorage.getItem('admin_authed') === '1') {
      setAuthed(true);
    }
  }, []);

  useEffect(() => {
    if (authed) loadData();
  }, [authed]);

  async function loadData() {
    setLoading(true);
    try {
      const data = await adminGetAllStudents();
      setStudents(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  function handleLogin() {
    if (pwInput === DEFAULT_ADMIN_PASSWORD) {
      sessionStorage.setItem('admin_authed', '1');
      setAuthed(true);
      setPwError('');
    } else {
      setPwError('Wrong password');
    }
  }

  function logout() {
    sessionStorage.removeItem('admin_authed');
    setAuthed(false);
    setPwInput('');
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Delete student "${name}"? This cannot be undone.`)) return;
    await adminDeleteStudent(id);
    setShowStudentMenu(null);
    await loadData();
  }

  async function handleReset(id: string, name: string) {
    if (!confirm(`Reset all stats for "${name}"? They keep their account but XP/games are cleared.`)) return;
    await adminResetStudent(id);
    setShowStudentMenu(null);
    await loadData();
  }

  async function handleResetYear() {
    if (!yearLabel.trim()) return;
    setResetting(true);
    try {
      await adminResetYearLeaderboard(yearLabel.trim());
      setShowResetYearConfirm(false);
      await loadData();
      alert(`✅ Year "${yearLabel}" leaderboard archived. All XP reset to 0.`);
    } catch (e) {
      alert(`Error: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setResetting(false);
    }
  }

  async function openHistory() {
    setShowHistory(true);
    const labels = await adminGetYearLabels();
    setHistoryYears(labels);
    if (labels.length > 0) {
      setSelectedYear(labels[0]);
      const hist = await adminGetYearHistory(labels[0]);
      setHistoryData(hist);
    }
  }

  async function changeHistoryYear(label: string) {
    setSelectedYear(label);
    const hist = await adminGetYearHistory(label);
    setHistoryData(hist);
  }

  async function openMonthly(month?: string) {
    setShowMonthly(true);
    const m = month || selectedMonth;
    setSelectedMonth(m);
    setMonthlyLoading(true);
    try {
      const data = await adminGetMonthlyLeaderboard(m);
      setMonthlyData(data);
    } finally {
      setMonthlyLoading(false);
    }
  }

  async function changeMonth(month: string) {
    setSelectedMonth(month);
    setMonthlyLoading(true);
    try {
      const data = await adminGetMonthlyLeaderboard(month);
      setMonthlyData(data);
    } finally {
      setMonthlyLoading(false);
    }
  }

  function exportMonthlyCSV() {
    const headers = ['Rank', 'Name', 'Monthly XP', 'Games', 'Questions', 'Correct', 'Accuracy %', 'Avg Speed (s)', 'Total Time (s)', 'Lifetime Total XP'];
    const rows = monthlyData.map((s, idx) => [
      idx + 1,
      s.name,
      s.monthly_xp,
      s.monthly_games,
      s.monthly_questions,
      s.monthly_correct,
      s.monthly_accuracy ?? '',
      s.monthly_avg_speed ?? '',
      s.monthly_time,
      s.total_xp,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `monthly-leaderboard-${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function openStudentDetail(s: AdminStudentRow) {
    setDetailStudent(s);
    setDetailLoading(true);
    setShowStudentMenu(null);
    try {
      const [vocabStats, sessions] = await Promise.all([
        adminGetStudentVocabStats(s.id),
        adminGetStudentRecentSessions(s.id, 20),
      ]);
      setDetailVocabStats(vocabStats);
      setDetailSessions(sessions as typeof detailSessions);
    } finally {
      setDetailLoading(false);
    }
  }

  function exportCSV() {
    const headers = [
      'Name', 'Total XP', 'Level', 'Title', 'Questions', 'Correct', 'Accuracy %',
      'Total Time (s)', 'Current Streak', 'Best Streak',
      'Total Games', 'Games (Last 7d)', 'Achievements',
      'Last Played', 'Created'
    ];
    const rows = students.map(s => {
      const level = levelFromXP(s.total_xp);
      return [
        s.name,
        s.total_xp,
        level,
        s.title,
        s.questions,
        s.correct,
        s.accuracy_pct ?? '',
        s.total_time,
        s.current_streak,
        s.longest_streak,
        s.total_games,
        s.games_last_7d,
        s.achievements_unlocked,
        s.last_played_at ? new Date(s.last_played_at).toLocaleString() : 'Never',
        s.created_at ? new Date(s.created_at).toLocaleDateString() : '',
      ];
    });
    const csv = [headers, ...rows]
      .map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `students-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Filter & sort
  const visibleStudents = useMemo(() => {
    let list = [...students];

    // Search
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(s => s.name.toLowerCase().includes(q));
    }

    // Filter by activity
    const now = Date.now();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    if (filter === 'active_7d') {
      list = list.filter(s => s.last_played_at && (now - new Date(s.last_played_at).getTime()) < sevenDaysMs);
    } else if (filter === 'inactive_7d') {
      list = list.filter(s => !s.last_played_at || (now - new Date(s.last_played_at).getTime()) >= sevenDaysMs);
    } else if (filter === 'never_played') {
      list = list.filter(s => s.total_games === 0);
    }

    // Sort
    list.sort((a, b) => {
      let v: number;
      switch (sortKey) {
        case 'xp':           v = a.total_xp - b.total_xp; break;
        case 'questions':    v = a.questions - b.questions; break;
        case 'accuracy':     v = (a.accuracy_pct ?? -1) - (b.accuracy_pct ?? -1); break;
        case 'last_played':  v = new Date(a.last_played_at || 0).getTime() - new Date(b.last_played_at || 0).getTime(); break;
        case 'streak':       v = a.current_streak - b.current_streak; break;
        case 'games_7d':     v = a.games_last_7d - b.games_last_7d; break;
        case 'name':         return sortDir === 'asc' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name);
      }
      return sortDir === 'asc' ? v : -v;
    });

    return list;
  }, [students, sortKey, sortDir, filter, search]);

  function toggleSort(k: SortKey) {
    if (sortKey === k) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(k);
      setSortDir(k === 'name' ? 'asc' : 'desc');
    }
  }

  // ============ LOGIN SCREEN ============
  if (!authed) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-sm bg-white rounded-3xl shadow-2xl p-8"
        >
          <div className="text-center mb-6">
            <div className="text-5xl mb-2">🔐</div>
            <h1 className="text-2xl font-black text-gray-800">Teacher Admin</h1>
            <p className="text-sm text-gray-500 mt-1">Enter password to continue</p>
          </div>
          <input
            type="password"
            value={pwInput}
            onChange={(e) => setPwInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
            placeholder="Password"
            className="w-full px-4 py-3 rounded-2xl border-2 border-pink-200 focus:border-pink-500 focus:outline-none mb-3"
            autoFocus
          />
          {pwError && <div className="text-red-500 text-sm mb-3">{pwError}</div>}
          <button
            onClick={handleLogin}
            className="w-full bg-gradient-to-r from-pink-500 to-rose-500 text-white font-bold py-3 rounded-2xl shadow"
          >
            Login
          </button>
          <Link href="/" className="block text-center text-xs text-gray-400 mt-4 hover:text-pink-600">
            ← Back to game
          </Link>
        </motion.div>
      </main>
    );
  }

  // ============ MAIN ADMIN ============
  const total = students.length;
  const activeWeek = students.filter(s => s.games_last_7d > 0).length;
  const totalXP = students.reduce((sum, s) => sum + s.total_xp, 0);
  const totalGames = students.reduce((sum, s) => sum + s.total_games, 0);

  return (
    <main className="min-h-screen p-4 max-w-6xl mx-auto pb-20">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-black bg-gradient-to-r from-pink-500 to-rose-500 bg-clip-text text-transparent">
            🔐 Teacher Admin Panel
          </h1>
          <div className="text-xs text-gray-500">Yi Er Shan Tuition Centre</div>
        </div>
        <div className="flex gap-2">
          <Link href="/" className="text-sm text-gray-500 hover:text-pink-600 px-3 py-2">← Game</Link>
          <button onClick={logout} className="text-sm text-gray-400 hover:text-red-500 px-3 py-2">Logout</button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <SummaryCard icon="👥" label="Total Students" value={total.toString()} />
        <SummaryCard icon="🔥" label="Active (7 days)" value={`${activeWeek} / ${total}`} highlight />
        <SummaryCard icon="🎮" label="Total Games" value={totalGames.toLocaleString()} />
        <SummaryCard icon="✨" label="Total XP" value={totalXP.toLocaleString()} />
      </div>

      {/* Action buttons */}
      <div className="flex flex-wrap gap-2 mb-4">
        <button
          onClick={loadData}
          disabled={loading}
          className="bg-pink-500 text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-pink-600 disabled:opacity-50"
        >
          🔄 Refresh
        </button>
        <button
          onClick={exportCSV}
          className="bg-green-500 text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-green-600"
        >
          📥 Export CSV
        </button>
        <button
          onClick={() => openMonthly()}
          className="bg-purple-500 text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-purple-600"
        >
          📊 Monthly Rewards
        </button>
        <button
          onClick={openHistory}
          className="bg-blue-500 text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-blue-600"
        >
          📜 Year History
        </button>
        <button
          onClick={() => setShowResetYearConfirm(true)}
          className="bg-red-500 text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-red-600 ml-auto"
        >
          🔄 Reset Year Leaderboard
        </button>
      </div>

      {/* Search & filters */}
      <div className="bg-white rounded-2xl shadow p-3 mb-4 flex flex-wrap gap-2 items-center">
        <input
          type="text"
          placeholder="🔍 Search student name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-pink-200 focus:border-pink-500 focus:outline-none text-sm"
        />
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value as ActivityFilter)}
          className="px-3 py-2 rounded-xl border border-pink-200 text-sm bg-white"
        >
          <option value="all">All students</option>
          <option value="active_7d">Active (last 7 days)</option>
          <option value="inactive_7d">Inactive (no play 7+ days)</option>
          <option value="never_played">Never played</option>
        </select>
        <span className="text-xs text-gray-500">
          Showing {visibleStudents.length} of {total}
        </span>
      </div>

      {/* Students table */}
      {loading ? (
        <div className="text-center py-12 text-gray-400">Loading...</div>
      ) : visibleStudents.length === 0 ? (
        <div className="bg-white rounded-2xl shadow p-12 text-center text-gray-400">
          <div className="text-5xl mb-3">📭</div>
          <div>No students found</div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow overflow-hidden">
          {/* Header row */}
          <div className="bg-gradient-to-r from-pink-50 to-rose-50 grid grid-cols-12 gap-2 p-3 text-xs font-bold text-gray-700 border-b">
            <div className="col-span-3">
              <SortHeader k="name" label="Name" current={sortKey} dir={sortDir} onClick={toggleSort} />
            </div>
            <div className="col-span-1 text-right">
              <SortHeader k="xp" label="XP" current={sortKey} dir={sortDir} onClick={toggleSort} />
            </div>
            <div className="col-span-1 text-right">
              <SortHeader k="questions" label="Q's" current={sortKey} dir={sortDir} onClick={toggleSort} />
            </div>
            <div className="col-span-1 text-right">
              <SortHeader k="accuracy" label="Acc%" current={sortKey} dir={sortDir} onClick={toggleSort} />
            </div>
            <div className="col-span-1 text-right">
              <SortHeader k="streak" label="Streak" current={sortKey} dir={sortDir} onClick={toggleSort} />
            </div>
            <div className="col-span-1 text-right">
              <SortHeader k="games_7d" label="7d games" current={sortKey} dir={sortDir} onClick={toggleSort} />
            </div>
            <div className="col-span-2 text-right">
              <SortHeader k="last_played" label="Last Played" current={sortKey} dir={sortDir} onClick={toggleSort} />
            </div>
            <div className="col-span-2 text-right">Actions</div>
          </div>

          {/* Rows */}
          {visibleStudents.map((s, idx) => {
            const level = levelFromXP(s.total_xp);
            const rank = getRank(level);
            const lastPlayedTxt = s.last_played_at
              ? formatTimeAgo(new Date(s.last_played_at))
              : 'Never';
            const isInactive = !s.last_played_at || (Date.now() - new Date(s.last_played_at).getTime()) > 7 * 24 * 60 * 60 * 1000;
            const isNeverPlayed = s.total_games === 0;
            const rowClass = isNeverPlayed
              ? 'bg-red-50'
              : isInactive
              ? 'bg-amber-50'
              : idx % 2 === 0
              ? 'bg-white'
              : 'bg-pink-50/30';

            return (
              <div key={s.id} className={`grid grid-cols-12 gap-2 p-3 text-sm items-center border-b border-pink-100 ${rowClass}`}>
                <div className="col-span-3 flex items-center gap-2">
                  <span className="text-xl">{s.avatar_emoji}</span>
                  <div>
                    <div className="font-bold text-gray-800 truncate">{s.name}</div>
                    <div className="text-xs text-gray-500">
                      {rank.emoji} Lv.{level} · {s.title}
                    </div>
                  </div>
                </div>
                <div className="col-span-1 text-right font-mono font-bold text-pink-700">{s.total_xp.toLocaleString()}</div>
                <div className="col-span-1 text-right text-gray-700">{s.questions}</div>
                <div className="col-span-1 text-right">
                  <span className={
                    s.accuracy_pct === null ? 'text-gray-400' :
                    s.accuracy_pct >= 80 ? 'text-green-600 font-bold' :
                    s.accuracy_pct >= 60 ? 'text-amber-600' :
                    'text-red-600'
                  }>
                    {s.accuracy_pct !== null ? `${s.accuracy_pct}%` : '-'}
                  </span>
                </div>
                <div className="col-span-1 text-right text-gray-700">
                  {s.current_streak > 0 ? `🔥${s.current_streak}` : '-'}
                </div>
                <div className="col-span-1 text-right">
                  <span className={s.games_last_7d === 0 ? 'text-red-500' : s.games_last_7d > 5 ? 'text-green-600 font-bold' : 'text-gray-700'}>
                    {s.games_last_7d}
                  </span>
                </div>
                <div className="col-span-2 text-right text-xs text-gray-500">
                  {lastPlayedTxt}
                </div>
                <div className="col-span-2 text-right relative flex justify-end gap-1">
                  <button
                    onClick={() => openStudentDetail(s)}
                    className="text-xs px-2 py-1 rounded bg-pink-100 text-pink-700 hover:bg-pink-200 font-bold"
                  >
                    🔍 View
                  </button>
                  <button
                    onClick={() => setShowStudentMenu(showStudentMenu === s.id ? null : s.id)}
                    className="text-xs px-2 py-1 rounded bg-gray-100 hover:bg-pink-100"
                  >
                    ⋯
                  </button>
                  {showStudentMenu === s.id && (
                    <div className="absolute right-0 top-8 mt-1 bg-white border-2 border-pink-200 rounded-xl shadow-lg z-10 w-40">
                      <button
                        onClick={() => handleReset(s.id, s.name)}
                        className="w-full text-left px-3 py-2 text-sm hover:bg-amber-50 text-amber-700"
                      >
                        🔄 Reset Stats
                      </button>
                      <button
                        onClick={() => handleDelete(s.id, s.name)}
                        className="w-full text-left px-3 py-2 text-sm hover:bg-red-50 text-red-600 border-t border-pink-100"
                      >
                        🗑️ Delete Student
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reset Year confirmation modal */}
      <AnimatePresence>
        {showResetYearConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
            onClick={() => !resetting && setShowResetYearConfirm(false)}
          >
            <motion.div
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl p-6 max-w-md w-full"
            >
              <div className="text-center mb-4">
                <div className="text-5xl mb-2">⚠️</div>
                <h3 className="text-xl font-black text-gray-800">Reset Year Leaderboard?</h3>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm text-amber-800 mb-4 space-y-1">
                <div>This will:</div>
                <div>📦 <b>Archive</b> current top students under year label</div>
                <div>🔄 <b>Reset</b> all student XP / games / streaks to 0</div>
                <div>📜 You can <b>view archived results</b> in Year History</div>
                <div className="pt-1 font-bold">⚠️ This cannot be undone!</div>
              </div>
              <label className="block text-sm font-bold text-gray-700 mb-1">Year label (e.g. 2026):</label>
              <input
                type="text"
                value={yearLabel}
                onChange={(e) => setYearLabel(e.target.value)}
                disabled={resetting}
                className="w-full px-4 py-2 rounded-xl border-2 border-pink-200 focus:border-pink-500 focus:outline-none mb-4"
              />
              <div className="flex gap-2">
                <button
                  onClick={handleResetYear}
                  disabled={resetting || !yearLabel.trim()}
                  className="flex-1 bg-red-500 hover:bg-red-600 text-white font-bold py-3 rounded-2xl disabled:opacity-50"
                >
                  {resetting ? 'Resetting...' : 'Yes, Reset'}
                </button>
                <button
                  onClick={() => setShowResetYearConfirm(false)}
                  disabled={resetting}
                  className="flex-1 bg-gray-100 text-gray-700 font-bold py-3 rounded-2xl"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Student Detail Modal */}
      <AnimatePresence>
        {detailStudent && (
          <StudentDetailModal
            student={detailStudent}
            vocabStats={detailVocabStats}
            sessions={detailSessions}
            loading={detailLoading}
            onClose={() => setDetailStudent(null)}
          />
        )}
      </AnimatePresence>

      {/* Monthly Rewards Modal */}
      <AnimatePresence>
        {showMonthly && (
          <MonthlyRewardsModal
            month={selectedMonth}
            data={monthlyData}
            loading={monthlyLoading}
            onChangeMonth={changeMonth}
            onExport={exportMonthlyCSV}
            onClose={() => setShowMonthly(false)}
          />
        )}
      </AnimatePresence>

      {/* History modal */}
      <AnimatePresence>
        {showHistory && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
            onClick={() => setShowHistory(false)}
          >
            <motion.div
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl p-6 max-w-2xl w-full max-h-[80vh] overflow-auto"
            >
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-black text-gray-800">📜 Year History (Archived Top Students)</h3>
                <button onClick={() => setShowHistory(false)} className="text-gray-400 hover:text-gray-700">✕</button>
              </div>
              {historyYears.length === 0 ? (
                <div className="text-center text-gray-400 py-12">
                  No archived years yet. Reset year leaderboard to create archive.
                </div>
              ) : (
                <>
                  <div className="flex gap-2 mb-3">
                    {historyYears.map(y => (
                      <button
                        key={y}
                        onClick={() => changeHistoryYear(y)}
                        className={`px-3 py-1 rounded-full text-sm font-bold ${
                          selectedYear === y
                            ? 'bg-pink-500 text-white'
                            : 'bg-pink-100 text-pink-700'
                        }`}
                      >
                        {y}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-1">
                    {historyData.map(h => (
                      <div key={h.id} className="flex items-center gap-3 p-2 rounded-xl bg-pink-50">
                        <div className="text-lg font-black w-10 text-center">
                          {h.final_rank === 1 ? '🥇' : h.final_rank === 2 ? '🥈' : h.final_rank === 3 ? '🥉' : `#${h.final_rank}`}
                        </div>
                        <div className="flex-1">
                          <div className="font-bold">{h.student_name}</div>
                          <div className="text-xs text-gray-500">
                            {h.total_questions} Q · {h.total_correct} correct · {formatDuration(h.total_time_seconds)}
                          </div>
                        </div>
                        <div className="font-black text-pink-700">{h.final_xp.toLocaleString()} XP</div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

function SummaryCard({ icon, label, value, highlight }: { icon: string; label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`rounded-2xl shadow p-3 text-center ${highlight ? 'bg-gradient-to-br from-pink-100 to-rose-100' : 'bg-white'}`}>
      <div className="text-2xl">{icon}</div>
      <div className="text-xs text-gray-500">{label}</div>
      <div className={`font-black ${highlight ? 'text-pink-700' : 'text-gray-800'}`}>{value}</div>
    </div>
  );
}

function SortHeader({
  k, label, current, dir, onClick,
}: {
  k: SortKey; label: string; current: SortKey; dir: SortDir; onClick: (k: SortKey) => void;
}) {
  const active = current === k;
  return (
    <button onClick={() => onClick(k)} className={`hover:text-pink-700 ${active ? 'text-pink-700' : 'text-gray-700'}`}>
      {label} {active && (dir === 'asc' ? '↑' : '↓')}
    </button>
  );
}

function formatTimeAgo(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const min = Math.floor(diffMs / 60000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 30) return `${day}d ago`;
  const month = Math.floor(day / 30);
  return `${month}mo ago`;
}

// ============ Student Detail Modal ============
function StudentDetailModal({
  student,
  vocabStats,
  sessions,
  loading,
  onClose,
}: {
  student: AdminStudentRow;
  vocabStats: VocabStat[];
  sessions: Array<{
    id: string; score: number; xp_earned: number; questions_count: number;
    correct_count: number; duration_seconds: number; played_at: string;
  }>;
  loading: boolean;
  onClose: () => void;
}) {
  const level = levelFromXP(student.total_xp);
  const rank = getRank(level);

  // Enrich vocab stats with vocab words
  const enriched = vocabStats.map(s => {
    const v = VOCAB.find(v => v.id === s.vocab_id);
    return { ...s, vocab: v };
  }).filter(s => s.vocab);

  // WEAK: seen >= 2 AND wrong at least once, sorted by wrong count
  const weakVocabs = enriched
    .filter(s => s.times_seen >= 2 && s.times_wrong > 0)
    .sort((a, b) => {
      // Most wrong first, then lowest accuracy
      if (b.times_wrong !== a.times_wrong) return b.times_wrong - a.times_wrong;
      return a.accuracy - b.accuracy;
    })
    .slice(0, 15);

  // STRONG: mastery_level >= 4 OR (seen >= 3 AND 100% correct)
  const strongVocabs = enriched
    .filter(s => s.mastery_level >= 4 || (s.times_seen >= 3 && s.times_correct === s.times_seen))
    .sort((a, b) => b.times_correct - a.times_correct)
    .slice(0, 10);

  // NEVER seen
  const seenIds = new Set(vocabStats.map(s => s.vocab_id));
  const neverSeenCount = VOCAB.filter(v => !seenIds.has(v.id)).length;

  // Calculate session avg
  const avgScore = sessions.length > 0
    ? Math.round(sessions.reduce((sum, s) => sum + (s.correct_count / s.questions_count), 0) / sessions.length * 100)
    : 0;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl p-6 max-w-4xl w-full max-h-[90vh] overflow-auto"
      >
        {/* Header */}
        <div className="flex items-center gap-3 mb-4 pb-4 border-b border-pink-100">
          <div className="text-5xl">{student.avatar_emoji}</div>
          <div className="flex-1">
            <h2 className="text-2xl font-black text-gray-800">{student.name}</h2>
            <div className="text-sm text-gray-600">
              {rank.emoji} {rank.name} · Lv.{level} · {student.title}
            </div>
            <div className="text-xs text-gray-400">
              Joined: {student.created_at ? new Date(student.created_at).toLocaleDateString() : '-'}
              {student.last_played_at && ` · Last played: ${formatTimeAgo(new Date(student.last_played_at))}`}
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700 text-2xl">✕</button>
        </div>

        {/* Stats grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-5">
          <MiniStat label="Total XP" value={student.total_xp.toLocaleString()} icon="✨" />
          <MiniStat label="Total Games" value={student.total_games.toString()} icon="🎮" />
          <MiniStat label="Questions" value={student.questions.toString()} icon="📝" />
          <MiniStat label="Accuracy" value={student.accuracy_pct !== null ? `${student.accuracy_pct}%` : '-'} icon="🎯" />
          <MiniStat label="Correct" value={student.correct.toString()} icon="✅" />
          <MiniStat label="Total Time" value={formatDuration(student.total_time)} icon="⏱️" />
          <MiniStat label="Streak" value={`${student.current_streak} days`} icon="🔥" />
          <MiniStat label="Best Streak" value={`${student.longest_streak} days`} icon="🏅" />
        </div>

        {loading ? (
          <div className="text-center py-12 text-gray-400">Loading vocab stats...</div>
        ) : (
          <>
            {/* Vocab progress summary */}
            <div className="bg-gradient-to-r from-pink-50 to-rose-50 rounded-2xl p-4 mb-4">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div>
                  <div className="text-2xl font-black text-red-600">{weakVocabs.length}</div>
                  <div className="text-xs text-gray-600">Struggling words</div>
                </div>
                <div>
                  <div className="text-2xl font-black text-green-600">{strongVocabs.length}</div>
                  <div className="text-xs text-gray-600">Mastered words</div>
                </div>
                <div>
                  <div className="text-2xl font-black text-gray-500">{neverSeenCount}</div>
                  <div className="text-xs text-gray-600">Never seen ({VOCAB.length} total)</div>
                </div>
              </div>
            </div>

            {/* Weak vocab list */}
            <div className="mb-5">
              <h3 className="text-lg font-black text-red-700 mb-2">
                ❌ Top Struggling Words ({weakVocabs.length})
              </h3>
              {weakVocabs.length === 0 ? (
                <div className="text-sm text-gray-400 italic">
                  {vocabStats.length === 0
                    ? 'No vocab data yet — student hasn\'t played'
                    : 'No struggling words! All seen vocabs are answered correctly.'}
                </div>
              ) : (
                <div className="space-y-1">
                  {weakVocabs.map(s => (
                    <div key={s.vocab_id} className="bg-red-50 border border-red-200 rounded-xl p-3 flex items-center gap-3">
                      <div className="text-center">
                        <div className="text-2xl font-black text-red-700">{s.times_wrong}×</div>
                        <div className="text-xs text-red-500">wrong</div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-bold text-gray-800">
                          {s.vocab!.simple}
                        </div>
                        <div className="text-xs text-gray-600 truncate">
                          → {s.vocab!.advanced.slice(0, 3).join(' / ')}
                          {s.vocab!.advanced.length > 3 && ` ...`}
                        </div>
                      </div>
                      <div className="text-right text-xs">
                        <div className="font-bold text-red-700">{s.accuracy}%</div>
                        <div className="text-gray-400">{s.times_correct}/{s.times_seen}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Strong vocab list */}
            <div className="mb-5">
              <h3 className="text-lg font-black text-green-700 mb-2">
                ✅ Top Mastered Words ({strongVocabs.length})
              </h3>
              {strongVocabs.length === 0 ? (
                <div className="text-sm text-gray-400 italic">No mastered words yet</div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-1">
                  {strongVocabs.map(s => (
                    <div key={s.vocab_id} className="bg-green-50 border border-green-200 rounded-xl p-2 flex items-center gap-2">
                      <div className="text-xl">⭐</div>
                      <div className="flex-1 min-w-0 text-sm">
                        <div className="font-bold text-gray-800 truncate">{s.vocab!.simple}</div>
                        <div className="text-xs text-gray-500 truncate">{s.vocab!.advanced[0]}</div>
                      </div>
                      <div className="text-xs font-bold text-green-700">{s.times_correct}/{s.times_seen}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent games */}
            <div>
              <h3 className="text-lg font-black text-gray-800 mb-2">
                🎮 Recent Games (last {sessions.length})
              </h3>
              {sessions.length === 0 ? (
                <div className="text-sm text-gray-400 italic">No games played yet</div>
              ) : (
                <>
                  <div className="text-xs text-gray-500 mb-2">
                    Average score: <span className="font-bold text-pink-700">{avgScore}%</span>
                  </div>
                  <div className="space-y-1 max-h-64 overflow-y-auto">
                    {sessions.map(g => {
                      const pct = Math.round((g.correct_count / g.questions_count) * 100);
                      return (
                        <div key={g.id} className="grid grid-cols-12 gap-2 items-center text-sm bg-pink-50/50 rounded-xl p-2">
                          <div className="col-span-3 text-xs text-gray-600">
                            {formatTimeAgo(new Date(g.played_at))}
                          </div>
                          <div className="col-span-3 font-bold">
                            {g.correct_count}/{g.questions_count}
                            <span className={`ml-2 text-xs ${pct === 100 ? 'text-green-600' : pct >= 80 ? 'text-amber-600' : 'text-red-600'}`}>
                              {pct}%
                            </span>
                          </div>
                          <div className="col-span-3 text-xs text-gray-600">
                            ⏱ {formatDuration(g.duration_seconds || 0)}
                          </div>
                          <div className="col-span-3 text-right font-bold text-pink-700">
                            +{g.xp_earned} XP
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </motion.div>
    </motion.div>
  );
}

function MiniStat({ label, value, icon }: { label: string; value: string; icon: string }) {
  return (
    <div className="bg-pink-50 rounded-xl p-2 text-center">
      <div className="text-xs text-gray-600">{icon} {label}</div>
      <div className="font-black text-pink-900 text-sm">{value}</div>
    </div>
  );
}

// ============ Monthly Rewards Modal ============
function MonthlyRewardsModal({
  month,
  data,
  loading,
  onChangeMonth,
  onExport,
  onClose,
}: {
  month: string;
  data: MonthlyLeaderboardRow[];
  loading: boolean;
  onChangeMonth: (m: string) => void;
  onExport: () => void;
  onClose: () => void;
}) {
  // Generate last 24 months as options
  const monthOptions: { value: string; label: string }[] = [];
  const now = new Date();
  for (let i = 0; i < 24; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { year: 'numeric', month: 'long' });
    monthOptions.push({ value, label });
  }

  // Stats
  const totalXP = data.reduce((sum, s) => sum + s.monthly_xp, 0);
  const totalGames = data.reduce((sum, s) => sum + s.monthly_games, 0);
  const totalQuestions = data.reduce((sum, s) => sum + s.monthly_questions, 0);
  const top10 = data.slice(0, 10);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl p-6 max-w-4xl w-full max-h-[90vh] overflow-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-pink-100">
          <div>
            <h2 className="text-2xl font-black text-gray-800">📊 Monthly Rewards Leaderboard</h2>
            <p className="text-xs text-gray-500 mt-1">
              View any month&apos;s ranking · Lifetime totals stay intact (not reset)
            </p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700 text-2xl">✕</button>
        </div>

        {/* Month selector + actions */}
        <div className="flex flex-wrap gap-2 items-center mb-4">
          <label className="text-sm font-bold text-gray-700">Select month:</label>
          <select
            value={month}
            onChange={(e) => onChangeMonth(e.target.value)}
            disabled={loading}
            className="px-3 py-2 rounded-xl border-2 border-pink-200 focus:border-pink-500 focus:outline-none text-sm bg-white"
          >
            {monthOptions.map(o => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
          <button
            onClick={onExport}
            disabled={loading || data.length === 0}
            className="bg-green-500 hover:bg-green-600 text-white px-3 py-2 rounded-xl text-sm font-bold disabled:opacity-50 ml-auto"
          >
            📥 Export CSV
          </button>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-3 gap-2 mb-4">
          <div className="bg-purple-50 rounded-xl p-3 text-center">
            <div className="text-xs text-gray-600">👥 Active Students</div>
            <div className="font-black text-purple-700 text-lg">{data.length}</div>
          </div>
          <div className="bg-purple-50 rounded-xl p-3 text-center">
            <div className="text-xs text-gray-600">🎮 Total Games</div>
            <div className="font-black text-purple-700 text-lg">{totalGames.toLocaleString()}</div>
          </div>
          <div className="bg-purple-50 rounded-xl p-3 text-center">
            <div className="text-xs text-gray-600">✨ Total XP Earned</div>
            <div className="font-black text-purple-700 text-lg">{totalXP.toLocaleString()}</div>
          </div>
        </div>

        {data.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-4 text-sm text-amber-800">
            🏆 <b>Top 10 highlighted</b> — give them rewards! Total questions answered this month: <b>{totalQuestions.toLocaleString()}</b>
          </div>
        )}

        {/* Leaderboard */}
        {loading ? (
          <div className="text-center py-12 text-gray-400">Loading...</div>
        ) : data.length === 0 ? (
          <div className="bg-gray-50 rounded-2xl p-12 text-center text-gray-400">
            <div className="text-5xl mb-3">📭</div>
            <div className="font-bold">No activity in {monthOptions.find(o => o.value === month)?.label}</div>
            <div className="text-sm mt-1">No students played this month</div>
          </div>
        ) : (
          <div className="space-y-1.5">
            {data.map((s, idx) => {
              const inTop10 = idx < 10;
              const rankBadge = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
              const bgClass = idx === 0 ? 'bg-gradient-to-r from-yellow-100 to-amber-100 border-2 border-yellow-400'
                : idx === 1 ? 'bg-gradient-to-r from-gray-100 to-slate-100 border-2 border-gray-300'
                : idx === 2 ? 'bg-gradient-to-r from-orange-100 to-amber-100 border-2 border-orange-300'
                : inTop10 ? 'bg-purple-50 border border-purple-200'
                : 'bg-white border border-gray-200';
              return (
                <div key={s.id} className={`rounded-xl p-3 ${bgClass}`}>
                  <div className="flex items-center gap-3">
                    <div className={`w-12 text-center font-black text-lg ${idx < 3 ? '' : inTop10 ? 'text-purple-700' : 'text-gray-500'}`}>
                      {rankBadge}
                    </div>
                    <div className="text-2xl">{s.avatar_emoji}</div>
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-gray-800 truncate">{s.name}</div>
                      <div className="text-xs text-gray-500 truncate">{s.title}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-black text-purple-700 text-lg leading-tight">{s.monthly_xp.toLocaleString()}</div>
                      <div className="text-xs text-gray-400">monthly XP</div>
                    </div>
                  </div>
                  <div className="grid grid-cols-5 gap-1 mt-2 pt-2 border-t border-purple-100 text-xs text-center">
                    <div>
                      <div className="text-gray-500">Games</div>
                      <div className="font-bold text-gray-700">{s.monthly_games}</div>
                    </div>
                    <div>
                      <div className="text-gray-500">Q&apos;s</div>
                      <div className="font-bold text-gray-700">{s.monthly_questions}</div>
                    </div>
                    <div>
                      <div className="text-gray-500">Correct</div>
                      <div className="font-bold text-gray-700">{s.monthly_correct}</div>
                    </div>
                    <div>
                      <div className="text-gray-500">Acc%</div>
                      <div className={`font-bold ${
                        (s.monthly_accuracy ?? 0) >= 80 ? 'text-green-600' :
                        (s.monthly_accuracy ?? 0) >= 60 ? 'text-amber-600' :
                        'text-red-600'
                      }`}>
                        {s.monthly_accuracy !== null ? `${s.monthly_accuracy}%` : '-'}
                      </div>
                    </div>
                    <div>
                      <div className="text-gray-500">Avg/Q</div>
                      <div className="font-bold text-gray-700">
                        {s.monthly_avg_speed !== null ? `${s.monthly_avg_speed}s` : '-'}
                      </div>
                    </div>
                  </div>
                  <div className="mt-1 text-xs text-gray-400 text-right">
                    Lifetime total: {s.total_xp.toLocaleString()} XP
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
