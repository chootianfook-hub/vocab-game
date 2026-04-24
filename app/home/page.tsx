'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { getStudentById, tryDailyCheckin, updateStudent } from '@/lib/supabase';
import { getRank, getTitle, levelFromXP, xpProgress, formatDuration } from '@/lib/gameLogic';
import type { Student } from '@/lib/types';

export default function HomePage() {
  const router = useRouter();
  const [student, setStudent] = useState<Student | null>(null);
  const [checkinResult, setCheckinResult] = useState<{
    isFirstOfDay: boolean;
    position: number;
    bonusXP: number;
    alreadyCheckedIn: boolean;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const id = localStorage.getItem('student_id');
      if (!id) {
        router.push('/');
        return;
      }
      try {
        const s = await getStudentById(id);
        if (!s) {
          localStorage.clear();
          router.push('/');
          return;
        }
        setStudent(s);

        const result = await tryDailyCheckin(id);
        setCheckinResult(result);

        if (!result.alreadyCheckedIn && result.bonusXP > 0) {
          const today = new Date().toISOString().slice(0, 10);
          const lastDate = s.last_played_date;
          let newStreak = 1;
          if (lastDate) {
            const yesterday = new Date();
            yesterday.setDate(yesterday.getDate() - 1);
            const yest = yesterday.toISOString().slice(0, 10);
            if (lastDate === yest) {
              newStreak = (s.current_streak || 0) + 1;
            } else if (lastDate === today) {
              newStreak = s.current_streak || 1;
            }
          }
          const newXP = s.total_xp + result.bonusXP;
          const newLevel = levelFromXP(newXP);
          const newTitle = getTitle(newLevel);
          await updateStudent(id, {
            total_xp: newXP,
            current_streak: newStreak,
            longest_streak: Math.max(s.longest_streak || 0, newStreak),
            last_played_date: today,
            title: newTitle,
          });
          setStudent({
            ...s,
            total_xp: newXP,
            current_streak: newStreak,
            longest_streak: Math.max(s.longest_streak || 0, newStreak),
            last_played_date: today,
            title: newTitle,
          });
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    })();
  }, [router]);

  function logout() {
    localStorage.clear();
    router.push('/');
  }

  if (loading || !student) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-2xl animate-pulse text-pink-600">Loading...</div>
      </div>
    );
  }

  const level = levelFromXP(student.total_xp);
  const rank = getRank(level);
  const progress = xpProgress(student.total_xp);
  const accuracy = student.total_questions_answered > 0
    ? Math.round((student.total_correct / student.total_questions_answered) * 100)
    : 0;

  return (
    <main className="min-h-screen p-4 pb-20 max-w-2xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-3xl shadow-xl p-6 mb-4"
        style={{ borderTop: `6px solid ${rank.color}` }}
      >
        <div className="flex items-center gap-4">
          <div className="text-5xl">{student.avatar_emoji}</div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black text-gray-800">{student.name}</h1>
              <button onClick={logout} className="text-xs text-gray-400 ml-auto hover:text-red-500">Logout</button>
            </div>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-2xl">{rank.emoji}</span>
              <span className="font-bold" style={{ color: rank.color }}>
                {rank.name} · Lv.{level}
              </span>
            </div>
            <div className="text-xs text-pink-600 font-medium">{student.title}</div>
          </div>
        </div>

        <div className="mt-4">
          <div className="flex justify-between text-xs text-gray-600 mb-1">
            <span>XP {progress.current} / {progress.needed}</span>
            <span>Total XP: {student.total_xp.toLocaleString()}</span>
          </div>
          <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progress.percent}%` }}
              transition={{ duration: 1, ease: 'easeOut' }}
              className="h-full bg-gradient-to-r from-pink-500 to-rose-500 rounded-full"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 mt-4">
          <Stat label="🔥 Streak" value={`${student.current_streak} days`} />
          <Stat label="✅ Correct" value={student.total_correct.toString()} />
          <Stat label="🎯 Accuracy" value={`${accuracy}%`} />
          <Stat label="⏱️ Total Time" value={formatDuration(student.total_time_seconds || 0)} />
        </div>
      </motion.div>

      {checkinResult && !checkinResult.alreadyCheckedIn && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          className={`rounded-2xl p-4 mb-4 text-white shadow-lg ${
            checkinResult.position === 1
              ? 'bg-gradient-to-r from-yellow-400 to-orange-500'
              : checkinResult.position === 2
              ? 'bg-gradient-to-r from-gray-300 to-gray-500'
              : checkinResult.position === 3
              ? 'bg-gradient-to-r from-orange-400 to-orange-600'
              : 'bg-gradient-to-r from-pink-400 to-rose-500'
          }`}
        >
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm opacity-90">Daily Check-in!</div>
              <div className="text-lg font-black">
                {checkinResult.position === 1 && '🥇 1st of the day!'}
                {checkinResult.position === 2 && '🥈 2nd to check in!'}
                {checkinResult.position === 3 && '🥉 3rd to check in!'}
                {checkinResult.position > 3 && `🐤 Check-in #${checkinResult.position} today`}
              </div>
            </div>
            <div className="text-3xl font-black">+{checkinResult.bonusXP} XP</div>
          </div>
        </motion.div>
      )}

      <Link href="/play">
        <motion.div
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className="bg-gradient-to-br from-pink-500 via-rose-500 to-fuchsia-500 rounded-3xl shadow-2xl p-8 mb-4 text-white text-center cursor-pointer btn-press"
        >
          <div className="text-5xl mb-2">🎮</div>
          <div className="text-2xl font-black">Start Practice</div>
          <div className="text-sm opacity-90 mt-1">10 questions · Earn XP & beat the clock</div>
        </motion.div>
      </Link>

      <div className="grid grid-cols-2 gap-3">
        <Link href="/leaderboard">
          <motion.div
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="bg-white rounded-2xl shadow-lg p-5 text-center btn-press"
          >
            <div className="text-3xl mb-1">🏆</div>
            <div className="font-bold text-gray-800">Leaderboard</div>
            <div className="text-xs text-gray-500">Day / Week / Month / Year</div>
          </motion.div>
        </Link>

        <Link href="/profile">
          <motion.div
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="bg-white rounded-2xl shadow-lg p-5 text-center btn-press"
          >
            <div className="text-3xl mb-1">🎖️</div>
            <div className="font-bold text-gray-800">My Profile</div>
            <div className="text-xs text-gray-500">Badges · Titles</div>
          </motion.div>
        </Link>
      </div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="mt-6 bg-gradient-to-r from-amber-100 to-yellow-100 border-2 border-amber-300 rounded-2xl p-4 text-center"
      >
        <div className="text-3xl mb-1">🎁</div>
        <div className="font-bold text-amber-900">Year-end Top 10</div>
        <div className="text-sm text-amber-800 mt-1">
          Private prize from teacher! Your XP counts toward the year leaderboard.
        </div>
      </motion.div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-pink-50 rounded-xl p-2 text-center">
      <div className="text-xs text-pink-600">{label}</div>
      <div className="font-black text-pink-900 text-sm">{value}</div>
    </div>
  );
}
