'use client'

import { useState, useEffect, useCallback } from 'react'

// Types
interface Question {
  id: number
  original_num: number
  unit: string
  question: string
  options: Record<string, string>
  correct_answer: string | null
  page: number
}

interface UserProgress {
  answered: Record<number, string>  // questionId -> selected option
  bookmarked: number[]              // questionIds
  stats: {
    totalAnswered: number
    correctCount: number
    byUnit: Record<string, { answered: number; correct: number }>
  }
}

type ViewMode = 'home' | 'quiz' | 'bookmarks' | 'stats'
type QuizMode = 'sequential' | 'random'
type QuizFilter = 'all' | 'wrong' | 'unanswered'

// Storage helpers
const STORAGE_KEY = 'ap_wh_progress'

function loadProgress(): UserProgress {
  if (typeof window === 'undefined') {
    return { answered: {}, bookmarked: [], stats: { totalAnswered: 0, correctCount: 0, byUnit: {} } }
  }
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) return JSON.parse(stored)
  } catch {}
  return { answered: {}, bookmarked: [], stats: { totalAnswered: 0, correctCount: 0, byUnit: {} } }
}

function saveProgress(progress: UserProgress) {
  if (typeof window === 'undefined') return
  localStorage.setItem(STORAGE_KEY, JSON.stringify(progress))
}

// Unit display names and colors
const UNIT_COLORS: Record<string, string> = {
  'Unit 1': 'bg-amber-500',
  'Unit 3': 'bg-rose-500',
  'Unit 4': 'bg-emerald-500',
  'Unit 5': 'bg-violet-500',
  'Unit 6': 'bg-cyan-500',
  'Unit 7': 'bg-orange-500',
  'Unit 8': 'bg-indigo-500',
  'Unit 9': 'bg-teal-500',
}

const UNIT_BG: Record<string, string> = {
  'Unit 1': 'bg-amber-50',
  'Unit 3': 'bg-rose-50',
  'Unit 4': 'bg-emerald-50',
  'Unit 5': 'bg-violet-50',
  'Unit 6': 'bg-cyan-50',
  'Unit 7': 'bg-orange-50',
  'Unit 8': 'bg-indigo-50',
  'Unit 9': 'bg-teal-50',
}

const UNIT_BORDER: Record<string, string> = {
  'Unit 1': 'border-amber-200',
  'Unit 3': 'border-rose-200',
  'Unit 4': 'border-emerald-200',
  'Unit 5': 'border-violet-200',
  'Unit 6': 'border-cyan-200',
  'Unit 7': 'border-orange-200',
  'Unit 8': 'border-indigo-200',
  'Unit 9': 'border-teal-200',
}

function getUnitKey(unit: string): string {
  const match = unit.match(/Unit \d+/)
  return match ? match[0] : 'Unit 1'
}

export default function Home() {
  const [questions, setQuestions] = useState<Question[]>([])
  const [progress, setProgress] = useState<UserProgress>(loadProgress())
  const [view, setView] = useState<ViewMode>('home')
  const [loading, setLoading] = useState(true)

  // Quiz state
  const [selectedUnit, setSelectedUnit] = useState<string | null>(null)
  const [quizMode, setQuizMode] = useState<QuizMode>('sequential')
  const [quizFilter, setQuizFilter] = useState<QuizFilter>('all')
  const [quizQuestions, setQuizQuestions] = useState<Question[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [selectedOption, setSelectedOption] = useState<string | null>(null)
  const [showResult, setShowResult] = useState(false)
  const [showFinish, setShowFinish] = useState(false)

  // Load questions
  useEffect(() => {
    fetch('/questions.json')
      .then(res => res.json())
      .then((data: Question[]) => {
        setQuestions(data)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  // Recalculate stats from answered map
  const recalcStats = useCallback((prog: UserProgress, qs: Question[]): UserProgress => {
    const stats = { totalAnswered: 0, correctCount: 0, byUnit: {} as Record<string, { answered: number; correct: number }> }
    for (const [qId, selected] of Object.entries(prog.answered)) {
      const q = qs.find(qq => qq.id === Number(qId))
      if (!q) continue
      stats.totalAnswered++
      if (!stats.byUnit[q.unit]) stats.byUnit[q.unit] = { answered: 0, correct: 0 }
      stats.byUnit[q.unit].answered++
      if (q.correct_answer && selected === q.correct_answer) {
        stats.correctCount++
        stats.byUnit[q.unit].correct++
      }
    }
    return { ...prog, stats }
  }, [])

  // Save progress whenever it changes
  useEffect(() => {
    saveProgress(progress)
  }, [progress])

  // Get unique units
  const units = [...new Set(questions.map(q => q.unit))].sort()

  // Get questions for a unit
  const getUnitQuestions = useCallback((unit: string) => {
    return questions.filter(q => q.unit === unit && q.correct_answer)
  }, [questions])

  // Start quiz
  const startQuiz = useCallback((unit: string, mode: QuizMode, filter: QuizFilter = 'all') => {
    let qs = getUnitQuestions(unit)
    if (filter === 'wrong') {
      qs = qs.filter(q => progress.answered[q.id] && progress.answered[q.id] !== q.correct_answer)
    } else if (filter === 'unanswered') {
      qs = qs.filter(q => !progress.answered[q.id])
    }
    if (mode === 'random') {
      qs = [...qs].sort(() => Math.random() - 0.5)
    }
    setQuizQuestions(qs)
    setSelectedUnit(unit)
    setQuizMode(mode)
    setQuizFilter(filter)
    setCurrentIndex(0)
    setSelectedOption(null)
    setShowResult(false)
    setShowFinish(false)
    setView('quiz')
  }, [getUnitQuestions, progress])

  // Current question
  const currentQuestion = quizQuestions[currentIndex]

  // Derive bookmark status directly from progress (no effect needed)
  const isBookmarked = currentQuestion ? progress.bookmarked.includes(currentQuestion.id) : false

  // Handle option selection
  const handleSelect = useCallback((option: string) => {
    if (showResult || !currentQuestion) return
    setSelectedOption(option)
    setShowResult(true)

    // Update progress
    setProgress(prev => {
      const newAnswered = { ...prev.answered, [currentQuestion.id]: option }
      const newProg = { ...prev, answered: newAnswered }
      return recalcStats(newProg, questions)
    })
  }, [showResult, currentQuestion, questions, recalcStats])

  // Next question
  const handleNext = useCallback(() => {
    if (currentIndex < quizQuestions.length - 1) {
      setCurrentIndex(i => i + 1)
      setSelectedOption(null)
      setShowResult(false)
    }
  }, [currentIndex, quizQuestions.length])

  // Finish quiz (show results)
  const handleFinish = useCallback(() => {
    setShowFinish(true)
  }, [])

  // Previous question
  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex(i => i - 1)
      setSelectedOption(null)
      setShowResult(false)
    }
  }, [currentIndex])

  // Toggle bookmark
  const toggleBookmark = useCallback(() => {
    if (!currentQuestion) return
    setProgress(prev => {
      const isBm = prev.bookmarked.includes(currentQuestion.id)
      return {
        ...prev,
        bookmarked: isBm
          ? prev.bookmarked.filter(id => id !== currentQuestion.id)
          : [...prev.bookmarked, currentQuestion.id]
      }
    })
  }, [currentQuestion])

  // Reset progress
  const resetProgress = useCallback(() => {
    const empty: UserProgress = { answered: {}, bookmarked: [], stats: { totalAnswered: 0, correctCount: 0, byUnit: {} } }
    setProgress(empty)
  }, [])

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-slate-50 to-slate-100">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-slate-200 border-t-slate-600 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-500 text-sm">Loading questions...</p>
        </div>
      </div>
    )
  }

  // ============ HOME VIEW ============
  if (view === 'home') {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100">
        {/* Header */}
        <div className="bg-white border-b border-slate-200 sticky top-0 z-10">
          <div className="max-w-lg mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-xl font-bold text-slate-800">AP World History</h1>
                <p className="text-xs text-slate-500 mt-0.5">Modern · MCQ Practice</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setView('bookmarks')}
                  className="p-2 rounded-lg hover:bg-slate-100 transition-colors"
                  title="Bookmarks"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-5 h-5 text-slate-600">
                    <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                  </svg>
                </button>
                <button
                  onClick={() => setView('stats')}
                  className="p-2 rounded-lg hover:bg-slate-100 transition-colors"
                  title="Statistics"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-5 h-5 text-slate-600">
                    <path d="M18 20V10M12 20V4M6 20v-6" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Overall Stats Banner */}
        <div className="max-w-lg mx-auto px-4 mt-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-slate-600">Overall Progress</span>
              <span className="text-sm text-slate-400">{progress.stats.totalAnswered} / {questions.filter(q => q.correct_answer).length}</span>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-2.5">
              <div
                className="h-2.5 rounded-full bg-gradient-to-r from-emerald-400 to-emerald-500 transition-all duration-500"
                style={{ width: `${Math.min(100, (progress.stats.totalAnswered / Math.max(1, questions.filter(q => q.correct_answer).length)) * 100)}%` }}
              />
            </div>
            <div className="flex justify-between mt-2">
              <span className="text-xs text-emerald-600 font-medium">
                {progress.stats.totalAnswered > 0 ? Math.round(progress.stats.correctCount / progress.stats.totalAnswered * 100) : 0}% accuracy
              </span>
              <span className="text-xs text-slate-400">{progress.bookmarked.length} bookmarked</span>
            </div>
          </div>
        </div>

        {/* Quick Start - Random Mix */}
        <div className="max-w-lg mx-auto px-4 mt-4">
          <button
            onClick={() => {
              const allWithAnswers = questions.filter(q => q.correct_answer)
              const shuffled = [...allWithAnswers].sort(() => Math.random() - 0.5).slice(0, 30)
              setQuizQuestions(shuffled)
              setSelectedUnit('All Units')
              setQuizMode('random')
              setQuizFilter('all')
              setCurrentIndex(0)
              setSelectedOption(null)
              setShowResult(false)
              setShowFinish(false)
              setView('quiz')
            }}
            className="w-full bg-gradient-to-r from-slate-800 to-slate-700 text-white rounded-xl p-4 shadow-sm hover:shadow-md transition-all active:scale-[0.98]"
          >
            <div className="flex items-center justify-center gap-3">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-5 h-5">
                <path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
              </svg>
              <div className="text-left">
                <div className="font-semibold">Random Mix</div>
                <div className="text-xs text-slate-300">30 random questions from all units</div>
              </div>
            </div>
          </button>
        </div>

        {/* Unit Cards */}
        <div className="max-w-lg mx-auto px-4 mt-6 pb-8">
          <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3 px-1">Choose a Unit</h2>
          <div className="space-y-3">
            {units.map(unit => {
              const unitQs = getUnitQuestions(unit)
              const unitKey = getUnitKey(unit)
              const unitStats = progress.stats.byUnit[unit]
              const answeredCount = unitStats?.answered || 0
              const correctCount = unitStats?.correct || 0
              const accuracy = answeredCount > 0 ? Math.round(correctCount / answeredCount * 100) : 0
              const unansweredCount = unitQs.filter(q => !progress.answered[q.id]).length
              const wrongCount = unitQs.filter(q => progress.answered[q.id] && progress.answered[q.id] !== q.correct_answer).length

              return (
                <div
                  key={unit}
                  className={`rounded-xl border ${UNIT_BORDER[unitKey] || 'border-slate-200'} ${UNIT_BG[unitKey] || 'bg-white'} overflow-hidden shadow-sm`}
                >
                  <div className="p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold text-white ${UNIT_COLORS[unitKey] || 'bg-slate-500'} mb-1`}>
                          {unitKey}
                        </span>
                        <h3 className="text-sm font-semibold text-slate-700">{unit.replace(/Unit \d+: /, '')}</h3>
                      </div>
                      <span className="text-xs text-slate-400 ml-2 shrink-0">{unitQs.length} Q</span>
                    </div>

                    {/* Progress bar */}
                    <div className="w-full bg-white/60 rounded-full h-1.5 mb-3">
                      <div
                        className="h-1.5 rounded-full bg-emerald-400 transition-all duration-500"
                        style={{ width: `${Math.min(100, (answeredCount / Math.max(1, unitQs.length)) * 100)}%` }}
                      />
                    </div>

                    <div className="flex items-center gap-2 text-xs text-slate-500 mb-3">
                      <span>{answeredCount}/{unitQs.length} done</span>
                      {answeredCount > 0 && <span>· {accuracy}% correct</span>}
                      {wrongCount > 0 && <span>· {wrongCount} wrong</span>}
                    </div>

                    {/* Action buttons */}
                    <div className="flex gap-2">
                      <button
                        onClick={() => startQuiz(unit, 'sequential', 'all')}
                        className="flex-1 py-2 px-3 bg-white/80 hover:bg-white rounded-lg text-sm font-medium text-slate-700 transition-colors active:scale-[0.97]"
                      >
                        Start
                      </button>
                      <button
                        onClick={() => startQuiz(unit, 'random', 'all')}
                        className="py-2 px-3 bg-white/80 hover:bg-white rounded-lg text-sm text-slate-600 transition-colors active:scale-[0.97]"
                        title="Random order"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
                          <path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
                        </svg>
                      </button>
                      {unansweredCount > 0 && (
                        <button
                          onClick={() => startQuiz(unit, 'sequential', 'unanswered')}
                          className="py-2 px-3 bg-emerald-50 hover:bg-emerald-100 rounded-lg text-sm text-emerald-700 transition-colors active:scale-[0.97]"
                          title={`${unansweredCount} unanswered`}
                        >
                          New
                        </button>
                      )}
                      {wrongCount > 0 && (
                        <button
                          onClick={() => startQuiz(unit, 'random', 'wrong')}
                          className="py-2 px-3 bg-rose-50 hover:bg-rose-100 rounded-lg text-sm text-rose-700 transition-colors active:scale-[0.97]"
                          title={`${wrongCount} wrong answers`}
                        >
                          Retry
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    )
  }

  // ============ QUIZ VIEW ============
  if (view === 'quiz' && currentQuestion) {
    const isCorrect = selectedOption === currentQuestion.correct_answer
    const optionLetters = Object.keys(currentQuestion.options).sort()

    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 flex flex-col">
        {/* Quiz Header */}
        <div className="bg-white border-b border-slate-200 sticky top-0 z-10">
          <div className="max-w-lg mx-auto px-4 py-3">
            <div className="flex items-center justify-between mb-2">
              <button
                onClick={() => setView('home')}
                className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors -ml-1.5"
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-5 h-5 text-slate-600">
                  <path d="M19 12H5M12 19l-7-7 7-7" />
                </svg>
              </button>
              <div className="text-center">
                <span className="text-xs text-slate-400">{selectedUnit}</span>
                <div className="text-sm font-semibold text-slate-700">
                  {currentIndex + 1} / {quizQuestions.length}
                </div>
              </div>
              <button
                onClick={toggleBookmark}
                className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors -mr-1.5"
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill={isBookmarked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} className={`w-5 h-5 ${isBookmarked ? 'text-amber-500' : 'text-slate-400'}`}>
                  <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                </svg>
              </button>
            </div>
            {/* Progress bar */}
            <div className="w-full bg-slate-100 rounded-full h-1">
              <div
                className="h-1 rounded-full bg-emerald-400 transition-all duration-300"
                style={{ width: `${((currentIndex + 1) / quizQuestions.length) * 100}%` }}
              />
            </div>
          </div>
        </div>

        {/* Question Content */}
        <div className="flex-1 max-w-lg mx-auto w-full px-4 py-5 overflow-y-auto">
          {/* Question Number Badge */}
          <div className="flex items-center gap-2 mb-3">
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-slate-800 text-white text-xs font-bold">
              {currentIndex + 1}
            </span>
            {currentQuestion.correct_answer && (
              <span className={`text-xs px-2 py-0.5 rounded-full ${UNIT_BG[getUnitKey(currentQuestion.unit)] || 'bg-slate-100'} ${UNIT_BORDER[getUnitKey(currentQuestion.unit)] || 'border-slate-200'} border`}>
                {currentQuestion.unit}
              </span>
            )}
          </div>

          {/* Question Text */}
          <div className="mb-6">
            <p className="text-[15px] leading-relaxed text-slate-800 whitespace-pre-wrap">
              {currentQuestion.question}
            </p>
          </div>

          {/* Options */}
          <div className="space-y-2.5">
            {optionLetters.map(letter => {
              const isSelected = selectedOption === letter
              const isCorrectOption = letter === currentQuestion.correct_answer
              const wasAnswered = progress.answered[currentQuestion.id] === letter && !showResult

              let optionStyle = 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98]'

              if (showResult) {
                if (isCorrectOption) {
                  optionStyle = 'bg-emerald-50 border-emerald-400 ring-1 ring-emerald-400'
                } else if (isSelected && !isCorrectOption) {
                  optionStyle = 'bg-rose-50 border-rose-400 ring-1 ring-rose-400'
                } else {
                  optionStyle = 'bg-white border-slate-200 opacity-60'
                }
              } else if (isSelected) {
                optionStyle = 'bg-slate-100 border-slate-400 ring-1 ring-slate-400'
              }

              return (
                <button
                  key={letter}
                  onClick={() => handleSelect(letter)}
                  disabled={showResult}
                  className={`w-full text-left p-3.5 rounded-xl border-2 transition-all duration-200 ${optionStyle}`}
                >
                  <div className="flex gap-3">
                    <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full shrink-0 text-sm font-bold transition-colors ${
                      showResult && isCorrectOption
                        ? 'bg-emerald-500 text-white'
                        : showResult && isSelected && !isCorrectOption
                        ? 'bg-rose-500 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}>
                      {letter}
                    </span>
                    <span className={`text-sm leading-relaxed pt-0.5 ${
                      showResult && isCorrectOption
                        ? 'text-emerald-800 font-medium'
                        : showResult && isSelected && !isCorrectOption
                        ? 'text-rose-800'
                        : 'text-slate-700'
                    }`}>
                      {currentQuestion.options[letter]}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>

          {/* Result Feedback */}
          {showResult && (
            <div className={`mt-4 p-3 rounded-xl ${isCorrect ? 'bg-emerald-50 border border-emerald-200' : 'bg-rose-50 border border-rose-200'}`}>
              <div className="flex items-center gap-2">
                {isCorrect ? (
                  <>
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="w-5 h-5 text-emerald-500">
                      <path d="M20 6L9 17l-5-5" />
                    </svg>
                    <span className="text-sm font-semibold text-emerald-700">Correct!</span>
                  </>
                ) : (
                  <>
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="w-5 h-5 text-rose-500">
                      <path d="M18 6L6 18M6 6l12 12" />
                    </svg>
                    <span className="text-sm font-semibold text-rose-700">Incorrect</span>
                  </>
                )}
              </div>
              {!isCorrect && currentQuestion.correct_answer && (
                <p className="text-xs text-rose-600 mt-1 ml-7">
                  The correct answer is ({currentQuestion.correct_answer}) {currentQuestion.options[currentQuestion.correct_answer]}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Bottom Navigation */}
        <div className="bg-white border-t border-slate-200 pb-safe">
          <div className="max-w-lg mx-auto px-4 py-3 flex gap-3">
            <button
              onClick={handlePrev}
              disabled={currentIndex === 0}
              className="flex-1 py-2.5 rounded-xl text-sm font-medium bg-slate-100 text-slate-600 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-200 transition-colors active:scale-[0.97]"
            >
              Previous
            </button>
            {showResult && currentIndex < quizQuestions.length - 1 && (
              <button
                onClick={handleNext}
                className="flex-1 py-2.5 rounded-xl text-sm font-medium bg-slate-800 text-white hover:bg-slate-700 transition-colors active:scale-[0.97]"
              >
                Next
              </button>
            )}
            {showResult && currentIndex >= quizQuestions.length - 1 && (
              <button
                onClick={handleFinish}
                className="flex-1 py-2.5 rounded-xl text-sm font-medium bg-emerald-600 text-white hover:bg-emerald-700 transition-colors active:scale-[0.97]"
              >
                View Results
              </button>
            )}
            {!showResult && (
              <div className="flex-1 py-2.5 rounded-xl text-sm font-medium bg-slate-100 text-slate-400 text-center">
                Select an answer
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  // ============ QUIZ FINISHED ============
  if (view === 'quiz' && showFinish) {
    const correct = quizQuestions.filter(q => progress.answered[q.id] === q.correct_answer).length
    const total = quizQuestions.length

    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 flex items-center justify-center p-4">
        <div className="max-w-sm w-full bg-white rounded-2xl border border-slate-200 p-6 shadow-lg text-center">
          <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-4">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-8 h-8 text-emerald-500">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <path d="M22 4L12 14.01l-3-3" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-slate-800 mb-1">Session Complete!</h2>
          <p className="text-sm text-slate-500 mb-4">{selectedUnit}</p>

          <div className="bg-slate-50 rounded-xl p-4 mb-4">
            <div className="text-3xl font-bold text-emerald-600 mb-1">
              {Math.round(correct / total * 100)}%
            </div>
            <p className="text-sm text-slate-500">{correct} of {total} correct</p>
          </div>

          <div className="flex gap-2 mb-3">
            <button
              onClick={() => {
                const wrongQs = quizQuestions.filter(q => progress.answered[q.id] && progress.answered[q.id] !== q.correct_answer)
                if (wrongQs.length > 0) {
                  setQuizQuestions([...wrongQs].sort(() => Math.random() - 0.5))
                  setCurrentIndex(0)
                  setSelectedOption(null)
                  setShowResult(false)
                  setShowFinish(false)
                }
              }}
              className="flex-1 py-2.5 rounded-xl text-sm font-medium bg-rose-50 text-rose-700 hover:bg-rose-100 transition-colors active:scale-[0.97]"
            >
              Retry Wrong
            </button>
            <button
              onClick={() => {
                setQuizQuestions([...quizQuestions].sort(() => Math.random() - 0.5))
                setCurrentIndex(0)
                setSelectedOption(null)
                setShowResult(false)
                setShowFinish(false)
              }}
              className="flex-1 py-2.5 rounded-xl text-sm font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors active:scale-[0.97]"
            >
              Shuffle All
            </button>
          </div>

          <button
            onClick={() => setView('home')}
            className="w-full py-2.5 rounded-xl text-sm font-medium bg-slate-800 text-white hover:bg-slate-700 transition-colors active:scale-[0.97]"
          >
            Back to Home
          </button>
        </div>
      </div>
    )
  }

  // ============ BOOKMARKS VIEW ============
  if (view === 'bookmarks') {
    const bookmarkedQuestions = questions.filter(q => progress.bookmarked.includes(q.id) && q.correct_answer)

    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100">
        <div className="bg-white border-b border-slate-200 sticky top-0 z-10">
          <div className="max-w-lg mx-auto px-4 py-4">
            <div className="flex items-center gap-3">
              <button onClick={() => setView('home')} className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-5 h-5 text-slate-600">
                  <path d="M19 12H5M12 19l-7-7 7-7" />
                </svg>
              </button>
              <h1 className="text-lg font-bold text-slate-800">Bookmarked Questions</h1>
            </div>
          </div>
        </div>

        <div className="max-w-lg mx-auto px-4 py-4 pb-8">
          {bookmarkedQuestions.length === 0 ? (
            <div className="text-center py-12">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-12 h-12 text-slate-300 mx-auto mb-3">
                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
              </svg>
              <p className="text-slate-400 text-sm">No bookmarked questions yet</p>
              <p className="text-slate-300 text-xs mt-1">Tap the bookmark icon during a quiz to save questions for later</p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm text-slate-500">{bookmarkedQuestions.length} questions</span>
                <button
                  onClick={() => {
                    const shuffled = [...bookmarkedQuestions].sort(() => Math.random() - 0.5)
                    setQuizQuestions(shuffled)
                    setSelectedUnit('Bookmarked')
                    setQuizMode('random')
                    setCurrentIndex(0)
                    setSelectedOption(null)
                    setShowResult(false)
                    setShowFinish(false)
                    setView('quiz')
                  }}
                  className="px-3 py-1.5 bg-slate-800 text-white rounded-lg text-xs font-medium hover:bg-slate-700 transition-colors active:scale-[0.97]"
                >
                  Practice All
                </button>
              </div>
              <div className="space-y-2">
                {bookmarkedQuestions.map(q => {
                  const wasWrong = progress.answered[q.id] && progress.answered[q.id] !== q.correct_answer
                  return (
                    <div
                      key={q.id}
                      onClick={() => {
                        setQuizQuestions([q])
                        setSelectedUnit('Bookmarked')
                        setQuizMode('sequential')
                        setCurrentIndex(0)
                        setSelectedOption(null)
                        setShowResult(false)
                        setShowFinish(false)
                        setView('quiz')
                      }}
                      className="bg-white rounded-xl border border-slate-200 p-3 shadow-sm cursor-pointer hover:bg-slate-50 transition-colors active:scale-[0.98]"
                    >
                      <div className="flex items-start gap-2">
                        <span className={`inline-flex items-center justify-center w-5 h-5 rounded-full shrink-0 text-[10px] font-bold text-white ${wasWrong ? 'bg-rose-400' : 'bg-slate-400'}`}>
                          {q.id}
                        </span>
                        <p className="text-sm text-slate-700 line-clamp-2 flex-1">{q.question}</p>
                      </div>
                      <div className="flex items-center gap-2 mt-1.5 ml-7">
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">{q.unit}</span>
                        {wasWrong && <span className="text-[10px] text-rose-500">Wrong</span>}
                      </div>
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </div>
      </div>
    )
  }

  // ============ STATS VIEW ============
  if (view === 'stats') {
    const totalQs = questions.filter(q => q.correct_answer).length
    const overallAccuracy = progress.stats.totalAnswered > 0
      ? Math.round(progress.stats.correctCount / progress.stats.totalAnswered * 100)
      : 0

    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100">
        <div className="bg-white border-b border-slate-200 sticky top-0 z-10">
          <div className="max-w-lg mx-auto px-4 py-4">
            <div className="flex items-center gap-3">
              <button onClick={() => setView('home')} className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-5 h-5 text-slate-600">
                  <path d="M19 12H5M12 19l-7-7 7-7" />
                </svg>
              </button>
              <h1 className="text-lg font-bold text-slate-800">Statistics</h1>
            </div>
          </div>
        </div>

        <div className="max-w-lg mx-auto px-4 py-4 pb-8">
          {/* Overall Stats */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm mb-4">
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="text-3xl font-bold text-emerald-600">{overallAccuracy}%</div>
                <div className="text-xs text-slate-400 mt-0.5">Overall Accuracy</div>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold text-slate-800">{progress.stats.totalAnswered}</div>
                <div className="text-xs text-slate-400 mt-0.5">of {totalQs} answered</div>
              </div>
            </div>

            <div className="w-full bg-slate-100 rounded-full h-3">
              <div className="flex h-3 rounded-full overflow-hidden">
                <div
                  className="bg-emerald-400 transition-all duration-500"
                  style={{ width: `${(progress.stats.correctCount / Math.max(1, totalQs)) * 100}%` }}
                />
                <div
                  className="bg-rose-300 transition-all duration-500"
                  style={{ width: `${((progress.stats.totalAnswered - progress.stats.correctCount) / Math.max(1, totalQs)) * 100}%` }}
                />
              </div>
            </div>
            <div className="flex justify-between mt-1.5 text-xs text-slate-400">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400" /> Correct: {progress.stats.correctCount}</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-300" /> Wrong: {progress.stats.totalAnswered - progress.stats.correctCount}</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-slate-200" /> Remaining: {totalQs - progress.stats.totalAnswered}</span>
            </div>
          </div>

          {/* Per-Unit Breakdown */}
          <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3 px-1">By Unit</h2>
          <div className="space-y-2">
            {units.map(unit => {
              const unitQs = getUnitQuestions(unit)
              const unitKey = getUnitKey(unit)
              const stats = progress.stats.byUnit[unit]
              const answered = stats?.answered || 0
              const correct = stats?.correct || 0
              const acc = answered > 0 ? Math.round(correct / answered * 100) : 0

              return (
                <div key={unit} className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-sm">
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${UNIT_COLORS[unitKey] || 'bg-slate-400'}`} />
                      <span className="text-sm font-medium text-slate-700">{unit}</span>
                    </div>
                    <span className="text-xs text-slate-400">{answered}/{unitQs.length}</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2">
                    <div className="flex h-2 rounded-full overflow-hidden">
                      <div className="bg-emerald-400 transition-all" style={{ width: `${(correct / Math.max(1, unitQs.length)) * 100}%` }} />
                      <div className="bg-rose-300 transition-all" style={{ width: `${((answered - correct) / Math.max(1, unitQs.length)) * 100}%` }} />
                    </div>
                  </div>
                  {answered > 0 && (
                    <div className="text-xs text-slate-400 mt-1">{acc}% accuracy</div>
                  )}
                </div>
              )
            })}
          </div>

          {/* Reset Button */}
          <div className="mt-6 pt-6 border-t border-slate-200">
            <button
              onClick={() => {
                if (window.confirm('Are you sure you want to reset all progress? This cannot be undone.')) {
                  resetProgress()
                }
              }}
              className="w-full py-2.5 rounded-xl text-sm font-medium bg-slate-100 text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors"
            >
              Reset All Progress
            </button>
          </div>
        </div>
      </div>
    )
  }

  // Fallback
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-slate-50 to-slate-100">
      <button onClick={() => setView('home')} className="px-4 py-2 bg-slate-800 text-white rounded-xl">
        Go Home
      </button>
    </div>
  )
}
