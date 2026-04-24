'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { getStudentById, getUnlockedAchievements } from '@/lib/supabase';
import { ACHIEVEMENTS, getRank, getTitle, levelFromXP, xpProgress, RANKS, TITLES, formatDuration } from '@/lib/gameLogic';
import type { Student } from '@/lib/types';

const AVATARS = ['🌸', '🌷', '🌹', '🌻', '💐', '🌺', '😎', '🤓', '🥳', '🤩', '🦊', '🐱', '🐶', '🐼', '🦁', '🐯', '🐧', '🦄', '🐙', '🌟', '🚀', '👑'];

export default function ProfilePage() {
  const router = useRouter();
  const [student, setStudent] = useState<Student | null>(null);
  const [unlocked, setUnlocked] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);

  useEffect(() => {
    (async () => {
      const id = localStorage.getItem('student_id');
      if (!id) {
        router.push('/');
        return;
      }
      const s = await getStudentById(id);
      if (!s) { router.push('/'); return; }
      setStudent(s);
      const ach = await getUnlockedAchievements(id);
      setUnlocked(new Set(ach));
      setLoading(false);
    })();
  }, [router]);

  async function changeAvatar(emoji: string) {
    if (!student) return;
    const { updateStudent } = await import('@/lib/supabase');
    await updateStudent(student.id, { avatar_emoji: emoji });
    setStudent({ ...student, avatar_emoji: emoji });
    setShowAvatarPicker(false);
  }

  if (loading || !student) {
    return <div className="min-h-screen flex items-center justify-center"><div className="animate-pulse text-pink-600">Loading...</div></div>;
  }

  const level = levelFromXP(student.total_xp);
  const rank = getRank(level);
  const progress = xpProgress(student.total_xp);
  const accuracy = student.total_questions_answered > 0
    ? Math.round((student.total_correct / student.total_questions_answered) * 100)
    : 0;
  const avgSpeed = student.total_questions_answered > 0
    ? Math.round((student.total_time_seconds || 0) / student.total_questions_answered * 10) / 10
    : 0;

  const allAchievements = Object.values(ACHIEVEMENTS);
  const unlockedCount = allAchievements.filter(a => unlocked.has(a.key)).length;

  return (
    <main className="min-h-screen p-4 max-w-2xl mx-auto pb-20">
      <div className="flex items-center mb-4">
        <Link href="/home" className="text-pink-600 font-bold">← Back</Link>
        <h1 className="flex-1 text-center text-2xl font-black bg-gradient-to-r from-pink-500 to-rose-500 bg-clip-text text-transparent">
          🎖️ My Profile
        </h1>
        <div className="w-12" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-3xl shadow-xl p-6 mb-4"
        style={{ borderTop: `6px solid ${rank.color}` }}
      >
        <div className="flex items-center gap-4">
          <button
            onClick={() => setShowAvatarPicker(!showAvatarPicker)}
            className="text-6xl hover:scale-110 transition-transform"
          >
            {student.avatar_emoji}
          </button>
          <div className="flex-1">
            <h2 className="text-2xl font-black text-gray-800">{student.name}</h2>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xl">{rank.emoji}</span>
              <span className="font-bold" style={{ color: rank.color }}>
                {rank.name} · Lv.{level}
              </span>
            </div>
            <div className="text-sm text-pink-600 font-medium mt-1">「{student.title}」</div>
          </div>
        </div>

        {showAvatarPicker && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mt-4 grid grid-cols-9 gap-2 p-3 bg-pink-50 rounded-xl"
          >
            {AVATARS.map(a => (
              <button
                key={a}
                onClick={() => changeAvatar(a)}
                className={`text-3xl hover:scale-125 transition-transform p-1 rounded ${
                  student.avatar_emoji === a ? 'bg-pink-200' : ''
                }`}
              >
                {a}
              </button>
            ))}
          </motion.div>
        )}

        <div className="mt-4">
          <div className="flex justify-between text-xs text-gray-600 mb-1">
            <span>Next level in {progress.needed - progress.current} XP</span>
            <span>Total XP: {student.total_xp.toLocaleString()}</span>
          </div>
          <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progress.percent}%` }}
              transition={{ duration: 1 }}
              className="h-full bg-gradient-to-r from-pink-500 to-rose-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 mt-4">
          <Stat label="🔥 Current Streak" value={`${student.current_streak} days`} />
          <Stat label="🏅 Best Streak"    value={`${student.longest_streak} days`} />
          <Stat label="📝 Total Questions" value={student.total_questions_answered.toString()} />
          <Stat label="✅ Correct"         value={student.total_correct.toString()} />
          <Stat label="🎯 Accuracy"        value={`${accuracy}%`} />
          <Stat label="⏱️ Total Play Time" value={formatDuration(student.total_time_seconds || 0)} />
          <Stat label="⚡ Avg Speed"       value={avgSpeed > 0 ? `${avgSpeed}s/Q` : '-'} />
          <Stat label="🎖️ Achievements"   value={`${unlockedCount}/${allAchievements.length}`} />
        </div>
      </motion.div>

      <div className="bg-white rounded-3xl shadow-xl p-6 mb-4">
        <h3 className="font-black text-lg mb-3">🏆 Rank Path</h3>
        <div className="space-y-2">
          {RANKS.map(r => {
            const achieved = level >= r.minLevel;
            return (
              <div
                key={r.key}
                className={`flex items-center gap-3 p-3 rounded-xl ${
                  achieved ? 'bg-gradient-to-r from-pink-50 to-rose-50 border-2' : 'bg-gray-50 opacity-50'
                }`}
                style={achieved ? { borderColor: r.color } : {}}
              >
                <div className="text-3xl">{r.emoji}</div>
                <div className="flex-1">
                  <div className="font-bold" style={{ color: achieved ? r.color : undefined }}>{r.name}</div>
                  <div className="text-xs text-gray-500">Unlock at Lv.{r.minLevel}</div>
                </div>
                {achieved && <div className="text-green-600 font-bold">✓</div>}
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-white rounded-3xl shadow-xl p-6 mb-4">
        <h3 className="font-black text-lg mb-3">📜 Titles</h3>
        <div className="grid grid-cols-2 gap-2">
          {TITLES.map(t => {
            const achieved = level >= t.minLevel;
            const isCurrent = getTitle(level) === t.title;
            return (
              <div
                key={t.title}
                className={`p-3 rounded-xl text-center text-sm ${
                  isCurrent
                    ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white font-bold'
                    : achieved
                    ? 'bg-pink-50 text-pink-800 font-medium'
                    : 'bg-gray-100 text-gray-400'
                }`}
              >
                {achieved ? '✨' : '🔒'} {t.title}
                <div className={`text-xs mt-0.5 ${isCurrent ? 'text-pink-100' : 'text-gray-400'}`}>
                  Lv.{t.minLevel}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-white rounded-3xl shadow-xl p-6">
        <h3 className="font-black text-lg mb-3">🎖️ Achievements ({unlockedCount}/{allAchievements.length})</h3>
        <div className="grid grid-cols-2 gap-2">
          {allAchievements.map(a => {
            const got = unlocked.has(a.key);
            return (
              <motion.div
                key={a.key}
                whileHover={{ scale: got ? 1.05 : 1 }}
                className={`p-3 rounded-xl border-2 ${
                  got
                    ? 'bg-gradient-to-br from-amber-50 to-yellow-50 border-amber-300'
                    : 'bg-gray-50 border-gray-200 opacity-50'
                }`}
              >
                <div className={`text-3xl mb-1 ${got ? '' : 'grayscale'}`}>{got ? a.emoji : '🔒'}</div>
                <div className={`font-bold text-sm ${got ? 'text-amber-900' : 'text-gray-500'}`}>{a.name}</div>
                <div className="text-xs text-gray-500 mt-0.5">{a.description}</div>
                <div className="text-xs font-bold text-pink-600 mt-1">+{a.xp_reward} XP</div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-pink-50 rounded-xl p-3 text-center">
      <div className="text-xs text-pink-600">{label}</div>
      <div className="font-black text-pink-900 text-sm">{value}</div>
    </div>
  );
}
