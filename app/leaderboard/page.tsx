'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { getLeaderboard, type LeaderboardType } from '@/lib/supabase';
import { getRank, levelFromXP, formatDuration } from '@/lib/gameLogic';
import type { LeaderboardEntry } from '@/lib/types';

const TABS: { key: LeaderboardType; label: string; emoji: string }[] = [
  { key: 'today', label: 'Today', emoji: '📅' },
  { key: 'week',  label: 'Week',  emoji: '📆' },
  { key: 'month', label: 'Month', emoji: '🗓️' },
  { key: 'year',  label: 'Year',  emoji: '🏆' },
];

type SortMode = 'xp' | 'speed' | 'accuracy';

export default function LeaderboardPage() {
  const [activeTab, setActiveTab] = useState<LeaderboardType>('today');
  const [data, setData] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [myId, setMyId] = useState<string | null>(null);
  const [sortMode, setSortMode] = useState<SortMode>('xp');

  useEffect(() => {
    setMyId(localStorage.getItem('student_id'));
  }, []);

  useEffect(() => {
    setLoading(true);
    getLeaderboard(activeTab, 50)
      .then((d) => setData(d as LeaderboardEntry[]))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [activeTab]);

  // Sort the data based on mode
  const sortedData = [...data].sort((a, b) => {
    if (sortMode === 'xp') {
      if (b.xp !== a.xp) return b.xp - a.xp;
      return a.total_time - b.total_time; // tiebreak by speed
    }
    if (sortMode === 'speed') {
      const aAvg = a.avg_time_per_q ?? 999;
      const bAvg = b.avg_time_per_q ?? 999;
      if (aAvg !== bAvg) return aAvg - bAvg;
      return b.xp - a.xp;
    }
    if (sortMode === 'accuracy') {
      const aAcc = a.questions > 0 ? a.correct / a.questions : 0;
      const bAcc = b.questions > 0 ? b.correct / b.questions : 0;
      if (bAcc !== aAcc) return bAcc - aAcc;
      return b.xp - a.xp;
    }
    return 0;
  });

  return (
    <main className="min-h-screen p-4 max-w-2xl mx-auto pb-20">
      <div className="flex items-center mb-4">
        <Link href="/home" className="text-pink-600 font-bold">← Back</Link>
        <h1 className="flex-1 text-center text-2xl font-black bg-gradient-to-r from-pink-500 to-rose-500 bg-clip-text text-transparent">
          🏆 Leaderboard
        </h1>
        <div className="w-12" />
      </div>

      {/* Time period tabs */}
      <div className="bg-white rounded-2xl shadow p-1 mb-3 flex gap-1">
        {TABS.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex-1 py-2 rounded-xl font-bold text-sm transition-all ${
              activeTab === tab.key
                ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-lg'
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            {tab.emoji} {tab.label}
          </button>
        ))}
      </div>

      {/* Sort mode */}
      <div className="bg-white rounded-2xl shadow p-1 mb-4 flex gap-1">
        <SortBtn current={sortMode} mode="xp"       label="🏆 By XP"       onClick={setSortMode} />
        <SortBtn current={sortMode} mode="speed"    label="⚡ By Speed"    onClick={setSortMode} />
        <SortBtn current={sortMode} mode="accuracy" label="🎯 By Accuracy" onClick={setSortMode} />
      </div>

      {activeTab === 'year' && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gradient-to-r from-amber-100 to-yellow-100 border-2 border-amber-300 rounded-2xl p-3 mb-4 text-center"
        >
          <div className="font-bold text-amber-900">🎁 Year Top 10 — Private prize from teacher!</div>
          <div className="text-xs text-amber-700">Practice every day to climb the ranks</div>
        </motion.div>
      )}

      {loading ? (
        <div className="text-center py-12 text-gray-400">Loading...</div>
      ) : sortedData.length === 0 ? (
        <div className="bg-white rounded-2xl shadow p-12 text-center text-gray-400">
          <div className="text-5xl mb-3">📭</div>
          <div>No one on the board yet</div>
          <div className="text-sm mt-2">Be the first!</div>
        </div>
      ) : (
        <div className="space-y-2">
          {sortedData.map((entry, idx) => {
            const isMe = entry.id === myId;
            const level = levelFromXP(entry.total_xp || entry.xp);
            const rank = getRank(level);
            const acc = entry.questions > 0 ? Math.round((entry.correct / entry.questions) * 100) : 0;

            let bgClass = 'bg-white';
            let badgeClass = 'bg-gray-200 text-gray-600';
            if (idx === 0) {
              bgClass = 'bg-gradient-to-r from-yellow-100 to-amber-100 border-2 border-yellow-400';
              badgeClass = 'bg-gradient-to-br from-yellow-400 to-amber-500 text-white';
            } else if (idx === 1) {
              bgClass = 'bg-gradient-to-r from-gray-100 to-slate-100 border-2 border-gray-300';
              badgeClass = 'bg-gradient-to-br from-gray-300 to-gray-500 text-white';
            } else if (idx === 2) {
              bgClass = 'bg-gradient-to-r from-orange-100 to-amber-100 border-2 border-orange-300';
              badgeClass = 'bg-gradient-to-br from-orange-400 to-amber-600 text-white';
            } else if (idx < 10) {
              bgClass = 'bg-pink-50 border border-pink-200';
              badgeClass = 'bg-pink-200 text-pink-700';
            }

            if (isMe) bgClass += ' ring-2 ring-pink-500';

            return (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.02 }}
                className={`rounded-2xl shadow p-3 ${bgClass}`}
              >
                {/* Top row: rank, avatar, name, XP */}
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center font-black ${badgeClass}`}>
                    {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : idx + 1}
                  </div>
                  <div className="text-3xl">{entry.avatar_emoji}</div>
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-gray-800 truncate">
                      {entry.name}
                      {isMe && <span className="ml-1 text-xs text-pink-600">(YOU)</span>}
                    </div>
                    <div className="text-xs text-gray-500">
                      {rank.emoji} {rank.name} · {entry.title}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-black text-pink-700 text-lg leading-tight">{entry.xp.toLocaleString()}</div>
                    <div className="text-xs text-gray-400">XP</div>
                  </div>
                </div>

                {/* Stats row */}
                <div className="grid grid-cols-4 gap-1 mt-2 pt-2 border-t border-pink-100 text-xs">
                  <StatMini label="Questions" value={entry.questions.toString()} />
                  <StatMini label="Correct"   value={entry.correct.toString()} />
                  <StatMini label="Accuracy"  value={`${acc}%`} highlight={sortMode === 'accuracy'} />
                  <StatMini label="Avg Time"  value={entry.avg_time_per_q !== null ? `${entry.avg_time_per_q}s` : '-'} highlight={sortMode === 'speed'} />
                </div>
                <div className="mt-1 text-xs text-gray-400 text-center">
                  ⏱️ Total play time: {formatDuration(entry.total_time)}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </main>
  );
}

function SortBtn({
  current,
  mode,
  label,
  onClick,
}: {
  current: SortMode;
  mode: SortMode;
  label: string;
  onClick: (m: SortMode) => void;
}) {
  return (
    <button
      onClick={() => onClick(mode)}
      className={`flex-1 py-1.5 rounded-xl font-bold text-xs transition-all ${
        current === mode
          ? 'bg-pink-500 text-white shadow'
          : 'text-gray-500 hover:bg-pink-50'
      }`}
    >
      {label}
    </button>
  );
}

function StatMini({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`text-center rounded ${highlight ? 'bg-pink-100' : ''}`}>
      <div className="text-gray-500">{label}</div>
      <div className={`font-bold ${highlight ? 'text-pink-700' : 'text-gray-700'}`}>{value}</div>
    </div>
  );
}
