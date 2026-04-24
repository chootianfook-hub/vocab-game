'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  generateQuestions,
  checkAnswer,
} from '@/lib/questionGenerator';
import {
  getStudentById,
  updateStudent,
  saveGameSession,
  getRecentVocabIds,
  updateVocabMastery,
  getUnlockedAchievements,
  unlockAchievement,
} from '@/lib/supabase';
import {
  XP_PER_QUESTION,
  speedBonus,
  speedLabel,
  checkAchievements,
  levelFromXP,
  getTitle,
  formatDuration,
} from '@/lib/gameLogic';
import type { Question, Student, Achievement } from '@/lib/types';

const QUESTION_COUNT = 10;

type GameState = 'loading' | 'playing' | 'result';

export default function PlayPage() {
  const router = useRouter();
  const [student, setStudent] = useState<Student | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [gameState, setGameState] = useState<GameState>('loading');
  const [answers, setAnswers] = useState<{ correct: boolean; xp: number; time: number; speedBonus: number }[]>([]);
  const [showFeedback, setShowFeedback] = useState<null | { correct: boolean; correctAnswer: string; speedBonus: number; speedMsg: string }>(null);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [unlockedAchievements, setUnlockedAchievements] = useState<Achievement[]>([]);
  const [showQuitConfirm, setShowQuitConfirm] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);
  const startTimeRef = useRef<number>(Date.now());
  const sessionStartRef = useRef<number>(Date.now());

  // Timer for per-question elapsed
  useEffect(() => {
    if (gameState !== 'playing' || showFeedback) return;
    const interval = setInterval(() => {
      setElapsedTime(Math.floor((Date.now() - startTimeRef.current) / 1000));
    }, 100);
    return () => clearInterval(interval);
  }, [gameState, showFeedback, currentIdx]);

  useEffect(() => {
    (async () => {
      const id = localStorage.getItem('student_id');
      if (!id) {
        router.push('/');
        return;
      }
      const s = await getStudentById(id);
      if (!s) {
        router.push('/');
        return;
      }
      setStudent(s);

      const recentIds = await getRecentVocabIds(id, 30);
      const qs = generateQuestions({
        count: QUESTION_COUNT,
        excludeVocabIds: recentIds,
      });
      setQuestions(qs);
      setGameState('playing');
      sessionStartRef.current = Date.now();
      startTimeRef.current = Date.now();
    })();
  }, [router]);

  async function handleAnswer(userAnswer: string | string[]) {
    if (!student || showFeedback) return;
    const q = questions[currentIdx];
    const isCorrect = checkAnswer(q, userAnswer);
    const timeSpent = Math.round((Date.now() - startTimeRef.current) / 1000);
    const speed = isCorrect ? speedBonus(timeSpent) : 0;
    const speedMsg = isCorrect ? speedLabel(timeSpent) : '';

    let xp = 0;
    if (isCorrect) {
      xp = XP_PER_QUESTION[q.type] || 10;
      xp += speed;
      const newStreak = streak + 1;
      setStreak(newStreak);
      setMaxStreak(Math.max(maxStreak, newStreak));
      if (newStreak >= 5) xp += 5;
    } else {
      setStreak(0);
    }

    if (isCorrect) {
      confetti({
        particleCount: speed > 0 ? 80 : 40,
        spread: 60,
        origin: { y: 0.6 },
        colors: ['#ec4899', '#f472b6', '#fbcfe8', '#f9a8d4'],
      });
    }
    // Format the correct answer display nicely
    let correctAnswerDisplay: string;
    if (q.type === 'spelling' && Array.isArray(q.correctAnswer)) {
      // Show all accepted answers, separated by " / "
      correctAnswerDisplay = q.correctAnswer.length > 4
        ? q.correctAnswer.slice(0, 4).join(' / ') + ` ...(${q.correctAnswer.length} total)`
        : q.correctAnswer.join(' / ');
    } else if (Array.isArray(q.correctAnswer)) {
      correctAnswerDisplay = q.correctAnswer.join(', ');
    } else {
      correctAnswerDisplay = q.correctAnswer;
    }
    setShowFeedback({
      correct: isCorrect,
      correctAnswer: correctAnswerDisplay,
      speedBonus: speed,
      speedMsg,
    });

    for (const vid of q.vocabIds) {
      await updateVocabMastery(student.id, vid, isCorrect);
    }

    const newAnswers = [...answers, { correct: isCorrect, xp, time: timeSpent, speedBonus: speed }];
    setAnswers(newAnswers);

    setTimeout(() => {
      setShowFeedback(null);
      if (currentIdx < QUESTION_COUNT - 1) {
        setCurrentIdx(currentIdx + 1);
        startTimeRef.current = Date.now();
        setElapsedTime(0);
      } else {
        finishGame(newAnswers);
      }
    }, 1800);
  }

  async function finishGame(allAnswers: { correct: boolean; xp: number; time: number; speedBonus: number }[]) {
    if (!student) return;
    const correctCount = allAnswers.filter(a => a.correct).length;
    const baseXP = allAnswers.reduce((sum, a) => sum + a.xp, 0);
    const isPerfect = correctCount === QUESTION_COUNT;
    const finalXP = baseXP + (isPerfect ? 50 : 0);
    const minTime = Math.min(...allAnswers.map(a => a.time));
    const duration = Math.round((Date.now() - sessionStartRef.current) / 1000);
    const hour = new Date().getHours();
    const isNightOwl = hour >= 2 && hour < 5;
    const typesPlayed = new Set(questions.map(q => q.type));

    await saveGameSession({
      student_id: student.id,
      score: correctCount,
      xp_earned: finalXP,
      questions_count: QUESTION_COUNT,
      correct_count: correctCount,
      duration_seconds: duration,
    });

    const newTotalXP = student.total_xp + finalXP;
    const newLevel = levelFromXP(newTotalXP);
    const newTitle = getTitle(newLevel);
    const newTotalTime = (student.total_time_seconds || 0) + duration;
    const newBestSpeed = student.best_speed_seconds == null
      ? minTime
      : Math.min(student.best_speed_seconds, minTime);

    const updatedStudent: Student = {
      ...student,
      total_xp: newTotalXP,
      total_questions_answered: student.total_questions_answered + QUESTION_COUNT,
      total_correct: student.total_correct + correctCount,
      total_time_seconds: newTotalTime,
      best_speed_seconds: newBestSpeed,
      title: newTitle,
    };
    await updateStudent(student.id, {
      total_xp: newTotalXP,
      total_questions_answered: updatedStudent.total_questions_answered,
      total_correct: updatedStudent.total_correct,
      total_time_seconds: newTotalTime,
      best_speed_seconds: newBestSpeed,
      title: newTitle,
    });

    const unlockedKeys = new Set(await getUnlockedAchievements(student.id));
    const spellingCount = answers.filter((a, i) => a.correct && questions[i]?.type === 'spelling').length;
    const newAchievements = checkAchievements(updatedStudent, unlockedKeys, {
      isPerfect,
      maxStreak,
      minTimeSeconds: minTime,
      sessionDurationSeconds: duration,
      isNightOwl,
      typesPlayed,
      spellingCorrectTotal: spellingCount,
    });

    let bonusFromAchievements = 0;
    for (const ach of newAchievements) {
      await unlockAchievement(student.id, ach.key);
      bonusFromAchievements += ach.xp_reward;
    }
    if (bonusFromAchievements > 0) {
      await updateStudent(student.id, { total_xp: newTotalXP + bonusFromAchievements });
      updatedStudent.total_xp = newTotalXP + bonusFromAchievements;
    }

    setStudent(updatedStudent);
    setUnlockedAchievements(newAchievements);

    if (isPerfect) {
      confetti({
        particleCount: 200,
        spread: 100,
        origin: { y: 0.5 },
        colors: ['#ec4899', '#f472b6', '#fbcfe8'],
      });
    }

    setGameState('result');
  }

  function quitGame() {
    router.push('/home');
  }

  if (gameState === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-2xl animate-pulse text-pink-600">Generating questions...</div>
      </div>
    );
  }

  if (gameState === 'result') {
    const correctCount = answers.filter(a => a.correct).length;
    const totalXP = answers.reduce((s, a) => s + a.xp, 0) + (correctCount === QUESTION_COUNT ? 50 : 0);
    const totalTime = Math.round((Date.now() - sessionStartRef.current) / 1000);
    const avgTime = Math.round(answers.reduce((s, a) => s + a.time, 0) / answers.length * 10) / 10;
    return (
      <ResultScreen
        correct={correctCount}
        total={QUESTION_COUNT}
        xp={totalXP}
        totalTime={totalTime}
        avgTime={avgTime}
        achievements={unlockedAchievements}
        onPlayAgain={() => window.location.reload()}
        onHome={() => router.push('/home')}
      />
    );
  }

  return (
    <main className="min-h-screen p-4 max-w-2xl mx-auto">
      <ProgressBar
        current={currentIdx + 1}
        total={QUESTION_COUNT}
        streak={streak}
        elapsedTime={elapsedTime}
        onQuit={() => setShowQuitConfirm(true)}
      />
      <QuestionCard
        question={questions[currentIdx]}
        onAnswer={handleAnswer}
        feedback={showFeedback}
        questionNumber={currentIdx + 1}
      />

      <AnimatePresence>
        {showQuitConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
            onClick={() => setShowQuitConfirm(false)}
          >
            <motion.div
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl p-6 max-w-sm w-full text-center"
            >
              <div className="text-5xl mb-3">🤔</div>
              <h3 className="text-xl font-black text-gray-800 mb-2">Quit this game?</h3>
              <p className="text-sm text-gray-600 mb-6">
                Your progress will be lost. No XP will be saved for this session.
              </p>
              <div className="space-y-2">
                <button
                  onClick={quitGame}
                  className="w-full bg-red-500 hover:bg-red-600 text-white font-bold py-3 rounded-2xl"
                >
                  Yes, quit
                </button>
                <button
                  onClick={() => setShowQuitConfirm(false)}
                  className="w-full bg-pink-100 hover:bg-pink-200 text-pink-800 font-bold py-3 rounded-2xl"
                >
                  Keep playing
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

function ProgressBar({
  current,
  total,
  streak,
  elapsedTime,
  onQuit,
}: {
  current: number;
  total: number;
  streak: number;
  elapsedTime: number;
  onQuit: () => void;
}) {
  const timeColor = elapsedTime < 3 ? 'text-green-500' : elapsedTime < 6 ? 'text-yellow-500' : elapsedTime < 10 ? 'text-orange-500' : 'text-red-500';
  return (
    <div className="bg-white rounded-2xl shadow p-3 mb-4">
      <div className="flex justify-between items-center mb-2">
        <button
          onClick={onQuit}
          className="text-sm font-bold text-gray-400 hover:text-red-500 px-2 py-1 rounded"
        >
          ✕ Quit
        </button>
        <span className="text-sm font-bold text-gray-700">Q {current} / {total}</span>
        <div className="flex items-center gap-2">
          {streak >= 2 && (
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="text-sm font-black text-orange-500">
              🔥 {streak}
            </motion.span>
          )}
          <span className={`text-sm font-mono font-bold ${timeColor}`}>
            ⏱️ {elapsedTime}s
          </span>
        </div>
      </div>
      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
        <motion.div
          animate={{ width: `${(current / total) * 100}%` }}
          className="h-full bg-gradient-to-r from-pink-500 to-rose-500"
        />
      </div>
    </div>
  );
}

function QuestionCard({
  question,
  onAnswer,
  feedback,
  questionNumber,
}: {
  question: Question;
  onAnswer: (a: string | string[]) => void;
  feedback: { correct: boolean; correctAnswer: string; speedBonus: number; speedMsg: string } | null;
  questionNumber: number;
}) {
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={questionNumber}
        initial={{ opacity: 0, x: 50 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -50 }}
        transition={{ duration: 0.3 }}
        className="bg-white rounded-3xl shadow-2xl p-6"
      >
        <div className="inline-block px-3 py-1 rounded-full bg-pink-100 text-pink-700 text-xs font-bold mb-3">
          {typeLabel(question.type)}
        </div>

        <h2 className="text-lg font-bold text-gray-800 mb-5 leading-relaxed">
          {question.prompt}
        </h2>

        {question.hint && (
          <div className="mb-4 bg-yellow-50 border border-yellow-200 rounded-xl p-3 text-center">
            <div className="text-xs text-yellow-700 mb-1">Hint</div>
            <div className="font-mono text-2xl font-bold text-yellow-900 tracking-widest">{question.hint}</div>
          </div>
        )}

        {question.type === 'matching' ? (
          <MatchingQuestion question={question} onAnswer={onAnswer} disabled={!!feedback} />
        ) : question.type === 'spelling' ? (
          <SpellingInput onAnswer={onAnswer} disabled={!!feedback} />
        ) : (
          <MCQOptions question={question} onAnswer={onAnswer} feedback={feedback} />
        )}

        <AnimatePresence>
          {feedback && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className={`mt-4 rounded-2xl p-4 text-center font-bold ${
                feedback.correct
                  ? 'bg-green-100 text-green-800 bubble-correct'
                  : 'bg-red-100 text-red-800 bubble-wrong'
              }`}
            >
              {feedback.correct ? (
                <div>
                  <div className="text-2xl">✅ Correct!</div>
                  {feedback.speedBonus > 0 && (
                    <div className="text-sm mt-1 text-pink-600 font-black speed-glow">
                      {feedback.speedMsg} +{feedback.speedBonus} speed bonus
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <div className="text-2xl">❌ Wrong</div>
                  <div className="text-sm mt-2 font-normal">
                    Answer: <span className="font-bold">{feedback.correctAnswer}</span>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </AnimatePresence>
  );
}

function MCQOptions({
  question,
  onAnswer,
  feedback,
}: {
  question: Question;
  onAnswer: (a: string) => void;
  feedback: { correct: boolean; correctAnswer: string } | null;
}) {
  return (
    <div className="space-y-2">
      {question.options?.map((opt, i) => {
        const isCorrect = opt === question.correctAnswer;
        const showResult = feedback !== null;
        let className = 'bg-white border-2 border-gray-200 hover:border-pink-400 hover:bg-pink-50';
        if (showResult) {
          if (isCorrect) className = 'bg-green-100 border-2 border-green-500';
          else className = 'bg-gray-50 border-2 border-gray-200 opacity-60';
        }
        return (
          <motion.button
            key={i}
            whileTap={{ scale: showResult ? 1 : 0.97 }}
            onClick={() => !showResult && onAnswer(opt)}
            disabled={showResult}
            className={`w-full text-left p-4 rounded-xl font-medium transition-all ${className}`}
          >
            <span className="inline-block w-7 h-7 rounded-full bg-pink-100 text-pink-700 text-sm font-bold mr-3 text-center leading-7">
              {String.fromCharCode(65 + i)}
            </span>
            {opt}
          </motion.button>
        );
      })}
    </div>
  );
}

function SpellingInput({ onAnswer, disabled }: { onAnswer: (a: string) => void; disabled: boolean }) {
  const [val, setVal] = useState('');
  return (
    <div className="space-y-3">
      <input
        type="text"
        value={val}
        onChange={(e) => setVal(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && val.trim() && onAnswer(val)}
        placeholder="Type the word here..."
        disabled={disabled}
        autoFocus
        autoComplete="off"
        spellCheck={false}
        className="w-full px-4 py-3 rounded-xl border-2 border-pink-200 focus:border-pink-500 focus:outline-none text-lg text-gray-800"
      />
      <button
        onClick={() => val.trim() && onAnswer(val)}
        disabled={disabled || !val.trim()}
        className="w-full bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 text-white font-bold py-3 rounded-xl shadow disabled:opacity-50"
      >
        Submit
      </button>
    </div>
  );
}

function MatchingQuestion({
  question,
  onAnswer,
  disabled,
}: {
  question: Question;
  onAnswer: (a: string[]) => void;
  disabled: boolean;
}) {
  const lefts = useMemo(() => question.pairs?.map(p => p.left) || [], [question]);
  const rights = useMemo(() => {
    const arr = question.pairs?.map(p => p.right) || [];
    return [...arr].sort(() => Math.random() - 0.5);
  }, [question]);

  const [matches, setMatches] = useState<Record<string, string>>({});
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);

  function toggleLeft(left: string) {
    if (disabled) return;
    setSelectedLeft(selectedLeft === left ? null : left);
  }

  function chooseRight(right: string) {
    if (disabled || !selectedLeft) return;
    const newMatches = { ...matches };
    for (const k of Object.keys(newMatches)) {
      if (newMatches[k] === right) delete newMatches[k];
    }
    newMatches[selectedLeft] = right;
    setMatches(newMatches);
    setSelectedLeft(null);
  }

  const allMatched = Object.keys(matches).length === lefts.length;

  function submit() {
    const result = lefts.map(l => `${l}|${matches[l]}`);
    onAnswer(result);
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <div className="text-xs font-bold text-pink-600 mb-1">Simple</div>
          {lefts.map((l, i) => (
            <button
              key={i}
              onClick={() => toggleLeft(l)}
              disabled={disabled}
              className={`w-full text-left p-3 rounded-xl border-2 text-sm font-medium ${
                selectedLeft === l
                  ? 'border-pink-500 bg-pink-100'
                  : matches[l]
                  ? 'border-green-300 bg-green-50'
                  : 'border-gray-200 bg-white'
              }`}
            >
              {l}
              {matches[l] && <div className="text-xs text-green-700 mt-1">→ {matches[l]}</div>}
            </button>
          ))}
        </div>
        <div className="space-y-2">
          <div className="text-xs font-bold text-rose-600 mb-1">Advanced</div>
          {rights.map((r, i) => {
            const isUsed = Object.values(matches).includes(r);
            return (
              <button
                key={i}
                onClick={() => chooseRight(r)}
                disabled={disabled || !selectedLeft}
                className={`w-full text-left p-3 rounded-xl border-2 text-sm font-medium ${
                  isUsed
                    ? 'border-green-300 bg-green-50 opacity-60'
                    : selectedLeft
                    ? 'border-rose-300 bg-rose-50 hover:border-rose-500'
                    : 'border-gray-200 bg-white opacity-50'
                }`}
              >
                {r}
              </button>
            );
          })}
        </div>
      </div>
      <button
        onClick={submit}
        disabled={!allMatched || disabled}
        className="w-full bg-gradient-to-r from-pink-500 to-rose-500 text-white font-bold py-3 rounded-xl shadow disabled:opacity-50"
      >
        {allMatched ? 'Submit Match' : `${lefts.length - Object.keys(matches).length} left to match`}
      </button>
    </div>
  );
}

function typeLabel(t: string): string {
  switch (t) {
    case 'mcq_s2a': return '🌸 MCQ: Upgrade';
    case 'mcq_a2s': return '🌷 MCQ: Find Origin';
    case 'fill_in': return '🌹 Fill-in';
    case 'matching': return '💗 Matching';
    case 'spelling': return '✏️ Spelling';
    default: return 'Question';
  }
}

function ResultScreen({
  correct,
  total,
  xp,
  totalTime,
  avgTime,
  achievements,
  onPlayAgain,
  onHome,
}: {
  correct: number;
  total: number;
  xp: number;
  totalTime: number;
  avgTime: number;
  achievements: Achievement[];
  onPlayAgain: () => void;
  onHome: () => void;
}) {
  const percent = Math.round((correct / total) * 100);
  const grade = percent === 100 ? 'PERFECT!' : percent >= 80 ? 'EXCELLENT!' : percent >= 60 ? 'GOOD!' : 'KEEP TRYING!';
  const emoji = percent === 100 ? '🏆' : percent >= 80 ? '🌟' : percent >= 60 ? '👍' : '💪';
  return (
    <main className="min-h-screen p-4 max-w-md mx-auto flex flex-col justify-center">
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white rounded-3xl shadow-2xl p-8 text-center"
      >
        <div className="text-7xl mb-3">{emoji}</div>
        <div className="text-3xl font-black text-gray-800 mb-1">{grade}</div>
        <div className="text-gray-500 mb-6">{correct} / {total} correct</div>

        <div className="bg-gradient-to-br from-pink-100 to-rose-100 rounded-2xl p-6 mb-4">
          <div className="text-sm text-pink-700 font-bold">YOU EARNED</div>
          <div className="text-5xl font-black bg-gradient-to-r from-pink-500 to-rose-500 bg-clip-text text-transparent">
            +{xp} XP
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 mb-4">
          <div className="bg-pink-50 rounded-xl p-3">
            <div className="text-xs text-pink-600">⏱️ Total Time</div>
            <div className="font-black text-pink-900">{formatDuration(totalTime)}</div>
          </div>
          <div className="bg-pink-50 rounded-xl p-3">
            <div className="text-xs text-pink-600">⚡ Avg/Q</div>
            <div className="font-black text-pink-900">{avgTime}s</div>
          </div>
        </div>

        {achievements.length > 0 && (
          <div className="mb-4">
            <div className="text-sm font-bold text-amber-700 mb-2">🎉 NEW ACHIEVEMENTS!</div>
            <div className="space-y-2">
              {achievements.map(a => (
                <motion.div
                  key={a.key}
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="bg-gradient-to-r from-amber-100 to-yellow-100 border-2 border-amber-300 rounded-xl p-3 flex items-center gap-3"
                >
                  <div className="text-3xl">{a.emoji}</div>
                  <div className="text-left flex-1">
                    <div className="font-bold text-amber-900">{a.name}</div>
                    <div className="text-xs text-amber-700">{a.description}</div>
                  </div>
                  <div className="font-black text-amber-700">+{a.xp_reward}</div>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2">
          <button
            onClick={onPlayAgain}
            className="w-full bg-gradient-to-r from-pink-500 to-rose-500 text-white font-bold py-4 rounded-2xl shadow-lg btn-press"
          >
            🎮 Play Again
          </button>
          <button
            onClick={onHome}
            className="w-full bg-gray-100 text-gray-700 font-bold py-3 rounded-2xl btn-press"
          >
            🏠 Home
          </button>
        </div>
      </motion.div>
    </main>
  );
}
