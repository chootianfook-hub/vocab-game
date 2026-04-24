'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { getOrCreateStudent, IS_MOCK_MODE } from '@/lib/supabase';

export default function LoginPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const saved = localStorage.getItem('student_name');
    if (saved) setName(saved);
  }, []);

  async function handleStart() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter your name');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const student = await getOrCreateStudent(trimmed);
      localStorage.setItem('student_id', student.id);
      localStorage.setItem('student_name', student.name);
      router.push('/home');
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Login failed';
      setError(`Login failed: ${msg}`);
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-8"
      >
        <div className="text-center mb-8">
          <motion.div
            animate={{ rotate: [0, -10, 10, -10, 0] }}
            transition={{ duration: 2, repeat: Infinity, repeatDelay: 3 }}
            className="text-6xl mb-3"
          >
            🌸
          </motion.div>
          <h1 className="text-3xl font-black bg-gradient-to-r from-pink-500 to-rose-500 bg-clip-text text-transparent">
            Senior 3 Vocab Game
          </h1>
          <p className="text-sm text-pink-600 mt-2">Yi Er Shan Tuition · Daily Check-in 🏆</p>
        </div>

        <div className="bg-gradient-to-br from-pink-50 to-rose-50 rounded-2xl p-4 mb-6">
          <h2 className="font-bold text-pink-900 mb-2">🎮 How to play</h2>
          <ul className="text-sm text-pink-800 space-y-1">
            <li>✨ Practice 137 advanced essay words</li>
            <li>🎯 5 question types: MCQ / Fill / Match / Spell</li>
            <li>⚡ Speed bonus — answer fast, earn more XP</li>
            <li>🔥 Daily check-in +20 XP, 1st of day +100 XP</li>
            <li>👑 Level up, earn titles, top yearly leaderboard</li>
          </ul>
        </div>

        <div className="space-y-3">
          <label className="block text-sm font-bold text-gray-700">
            Enter your name to start:
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleStart()}
            placeholder="e.g. John Tan"
            maxLength={20}
            className="w-full px-4 py-3 rounded-2xl border-2 border-pink-200 focus:border-pink-500 focus:outline-none text-lg text-gray-800"
            disabled={loading}
          />

          {error && (
            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className="text-red-500 text-sm bg-red-50 rounded-lg p-2"
            >
              {error}
            </motion.div>
          )}

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleStart}
            disabled={loading}
            className="w-full bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 text-white font-bold py-4 rounded-2xl shadow-lg disabled:opacity-50"
          >
            {loading ? 'Loading...' : '🚀 Start Game'}
          </motion.button>

          <p className="text-xs text-gray-400 text-center">
            First time auto-registers · Same name to continue next time
          </p>
        </div>

        {IS_MOCK_MODE && (
          <div className="mt-4 bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800">
            <div className="font-bold mb-1">🧪 Local Demo Mode</div>
            <div>Data is only saved on this browser. Set up Supabase to enable cross-student leaderboards.</div>
          </div>
        )}
      </motion.div>
    </main>
  );
}
