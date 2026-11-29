'use client';

import { useMemo, useState, type ReactNode } from 'react';
import {
  downloadInterviewPrepMarkdown,
  extractInterviewPlaceholders,
  printInterviewPrepAsPdf,
  serializeInterviewPrepToPlainText,
} from '@/lib/interviewPrepSerializer';
import type {
  AnswerVerdict,
  EvaluateAnswerApiResponse,
  InterviewAnswerEvaluation,
  InterviewPrepResult,
  InterviewQuestion,
  InterviewQuestionCategory,
} from '@/types/interviewPrep';

interface InterviewSessionStudioProps {
  result: InterviewPrepResult;
  activeJobDescription: string;
  answersByQuestionId: Record<string, string>;
  evaluationsByQuestionId: Record<string, InterviewAnswerEvaluation>;
  onAnswerChange: (questionId: string, answer: string) => void;
  onEvaluationSaved: (questionId: string, evaluation: InterviewAnswerEvaluation) => void;
}

type StudioViewMode = 'simulation' | 'guide';

const CATEGORY_META: Record<
  InterviewQuestionCategory,
  { label: string; badgeClass: string }
> = {
  technical: {
    label: 'Derin Teknik',
    badgeClass:
      'bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:ring-violet-800',
  },
  project_deep_dive: {
    label: 'CV Proje Sorgusu',
    badgeClass:
      'bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-800',
  },
  system_design: {
    label: 'Sistem Tasarımı',
    badgeClass:
      'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:ring-sky-800',
  },
  gap_probe: {
    label: 'Boşluk Savunması',
    badgeClass:
      'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800',
  },
  behavioral_star: {
    label: 'STAR Davranışsal',
    badgeClass:
      'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800',
  },
};

const VERDICT_META: Record<AnswerVerdict, { label: string; cls: string }> = {
  strong: {
    label: 'Güçlü Cevap',
    cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800',
  },
  solid: {
    label: 'İyi Temel · Derinleştirilebilir',
    cls: 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800',
  },
  needs_work: {
    label: 'Geliştirilmeli',
    cls: 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-800',
  },
};

const PLACEHOLDER_SPLIT_REGEX = /(\[[^\[\]\n]{1,40}\])/g;
const PLACEHOLDER_EXACT_REGEX = /^\[[^\[\]\n]{1,40}\]$/;

function renderWithPlaceholders(text: string): ReactNode {
  const parts = text.split(PLACEHOLDER_SPLIT_REGEX);
  return parts.map((part, idx) => {
    if (PLACEHOLDER_EXACT_REGEX.test(part)) {
      return (
        <mark
          key={`${idx}-${part}`}
          className="mx-0.5 rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px] font-semibold text-amber-900 ring-1 ring-amber-300 dark:bg-amber-900/60 dark:text-amber-100 dark:ring-amber-700"
        >
          {part}
        </mark>
      );
    }
    return <span key={`${idx}-${part.slice(0, 8)}`}>{part}</span>;
  });
}

/** Üretilen mülakat oturumunun canlı simülasyon ve çalışma rehberi stüdyosu */
export function InterviewSessionStudio({
  result,
  activeJobDescription,
  answersByQuestionId,
  evaluationsByQuestionId,
  onAnswerChange,
  onEvaluationSaved,
}: InterviewSessionStudioProps) {
  const { session } = result;
  const [viewMode, setViewMode] = useState<StudioViewMode>('simulation');
  const [selectedQuestionIdx, setSelectedQuestionIdx] = useState(0);
  const [categoryFilter, setCategoryFilter] = useState<'all' | InterviewQuestionCategory>(
    'all',
  );
  const [showHints, setShowHints] = useState(false);
  const [showOutline, setShowOutline] = useState(false);
  const [evaluatingId, setEvaluatingId] = useState<string | null>(null);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [copiedPlainText, setCopiedPlainText] = useState(false);
  const [showPdfWarning, setShowPdfWarning] = useState(false);

  const safeIdx = Math.min(
    Math.max(0, selectedQuestionIdx),
    Math.max(0, session.questions.length - 1),
  );
  const activeQuestion: InterviewQuestion | undefined = session.questions[safeIdx];

  const answeredCount = useMemo(
    () =>
      session.questions.filter(
        (q) =>
          Boolean(answersByQuestionId[q.id]?.trim()) ||
          Boolean(evaluationsByQuestionId[q.id]),
      ).length,
    [session.questions, answersByQuestionId, evaluationsByQuestionId],
  );

  const averageScore = useMemo(() => {
    const scores = session.questions
      .map((q) => evaluationsByQuestionId[q.id]?.score)
      .filter((s): s is number => typeof s === 'number');
    if (scores.length === 0) return null;
    const sum = scores.reduce((acc, s) => acc + s, 0);
    return Math.round(sum / scores.length);
  }, [session.questions, evaluationsByQuestionId]);

  const placeholders = useMemo(
    () => extractInterviewPlaceholders(session, evaluationsByQuestionId),
    [session, evaluationsByQuestionId],
  );

  const filteredQuestions = useMemo(() => {
    if (categoryFilter === 'all') return session.questions;
    return session.questions.filter((q) => q.category === categoryFilter);
  }, [session.questions, categoryFilter]);

  async function handleEvaluateCurrent() {
    if (!activeQuestion) return;
    const answerText = (answersByQuestionId[activeQuestion.id] ?? '').trim();
    if (answerText.length < 15) {
      setEvalError('Değerlendirme için lütfen en az 15 karakterlik bir cevap yazın.');
      return;
    }

    setEvalError(null);
    setEvaluatingId(activeQuestion.id);

    try {
      const response = await fetch('/api/interview-prep/evaluate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          questionId: activeQuestion.id,
          question: activeQuestion.question,
          category: activeQuestion.category,
          targetSkill: activeQuestion.targetSkill,
          expectedSignals: activeQuestion.expectedSignals,
          candidateAnswer: answerText,
          cvText: result.originalCvText,
          jobDescription: activeJobDescription,
          language: session.language,
        }),
      });

      const payload = (await response.json().catch(() => null)) as EvaluateAnswerApiResponse | null;
      if (!payload) {
        setEvalError('Sunucu yanıtı okunamadı. Lütfen tekrar deneyin.');
        return;
      }
      if (!payload.ok) {
        setEvalError(payload.error.message);
        return;
      }

      onEvaluationSaved(activeQuestion.id, payload.data.evaluation);
    } catch {
      setEvalError('Sunucuya bağlanırken bir hata oluştu. Lütfen tekrar deneyin.');
    } finally {
      setEvaluatingId(null);
    }
  }

  function handleSelectQuestion(index: number) {
    setSelectedQuestionIdx(index);
    setEvalError(null);
  }

  function handlePdfClick() {
    if (placeholders.length > 0) {
      setShowPdfWarning(true);
      return;
    }
    printInterviewPrepAsPdf(session, answersByQuestionId, evaluationsByQuestionId);
  }

  async function handleCopyPlainText() {
    try {
      await navigator.clipboard.writeText(
        serializeInterviewPrepToPlainText(
          session,
          answersByQuestionId,
          evaluationsByQuestionId,
        ),
      );
      setCopiedPlainText(true);
      window.setTimeout(() => setCopiedPlainText(false), 2000);
    } catch {
      // Pano izni yoksa sessizce geç
    }
  }

  const currentAnswer = activeQuestion ? answersByQuestionId[activeQuestion.id] ?? '' : '';
  const currentEvaluation = activeQuestion
    ? evaluationsByQuestionId[activeQuestion.id]
    : undefined;

  return (
    <div className="space-y-6">
      {/* Üst Özet, İlerleme ve Dışa Aktarma Çubuğu */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-violet-50 px-2.5 py-1 text-xs font-bold text-violet-700 ring-1 ring-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:ring-violet-800">
                {session.targetRole}
              </span>
              <span className="rounded-md bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                Cevaplanan: {answeredCount} / {session.questions.length}
              </span>
              {averageScore !== null && (
                <span className="rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800">
                  Ortalama Mülakat Puanı: {averageScore} / 100
                </span>
              )}
              <span className="rounded-md bg-zinc-100 px-2 py-1 font-mono text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                {result.meta.model} · {result.meta.latencyMs} ms
              </span>
            </div>

            <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
              {session.readinessSummary}
            </p>

            {session.focusAreas.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  Odak Alanları:
                </span>
                {session.focusAreas.map((area) => (
                  <span
                    key={area}
                    className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                  >
                    {area}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex w-full flex-col items-stretch gap-3 lg:w-auto lg:items-end">
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
              <button
                type="button"
                onClick={handlePdfClick}
                className="col-span-2 inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-violet-700 sm:col-span-1"
              >
                <span>A4 Hazırlık PDF İndir</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadInterviewPrepMarkdown(
                    session,
                    answersByQuestionId,
                    evaluationsByQuestionId,
                  )
                }
                className="min-h-[38px] rounded-xl border border-zinc-300 bg-white px-3 py-2 text-center text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Markdown (.md)
              </button>
              <button
                type="button"
                onClick={() => void handleCopyPlainText()}
                className="min-h-[38px] rounded-xl border border-zinc-300 bg-white px-3 py-2 text-center text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                {copiedPlainText ? 'Kopyalandı ✓' : 'Metni Kopyala'}
              </button>
            </div>

            <div className="grid w-full grid-cols-2 rounded-xl border border-zinc-200 bg-zinc-50 p-1 text-xs lg:inline-flex lg:w-auto dark:border-zinc-800 dark:bg-zinc-950">
              <button
                type="button"
                onClick={() => setViewMode('simulation')}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 font-semibold transition-colors ${
                  viewMode === 'simulation'
                    ? 'bg-violet-600 text-white shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                Canlı Simülasyon
              </button>
              <button
                type="button"
                onClick={() => setViewMode('guide')}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 font-semibold transition-colors ${
                  viewMode === 'guide'
                    ? 'bg-violet-600 text-white shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                Çalışma Rehberi
              </button>
            </div>
          </div>
        </div>

        {showPdfWarning && placeholders.length > 0 && (
          <div
            role="alert"
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200"
          >
            <p>
              Örnek cevap taslaklarında henüz kendi metriklerinizle doldurabileceğiniz{' '}
              <strong>{placeholders.length} yer tutucu</strong> ({placeholders.slice(0, 3).join(', ')})
              yer alıyor. Yine de hazırlık PDF&apos;ini indirebilirsiniz.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowPdfWarning(false)}
                className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-zinc-900 dark:text-amber-200"
              >
                Kapat
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPdfWarning(false);
                  printInterviewPrepAsPdf(
                    session,
                    answersByQuestionId,
                    evaluationsByQuestionId,
                  );
                }}
                className="rounded-lg bg-amber-700 px-3 py-1.5 font-semibold text-white hover:bg-amber-800"
              >
                PDF&apos;i İndir
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Mod 1: Canlı Simülasyon */}
      {viewMode === 'simulation' && activeQuestion && (
        <div className="grid gap-5 lg:grid-cols-12 lg:items-start lg:gap-6">
          {/* Mobil Yatay Soru Şeridi */}
          <div className="no-scrollbar flex flex-nowrap gap-2 overflow-x-auto pb-1 lg:hidden">
            {session.questions.map((q, idx) => {
              const isSelected = idx === safeIdx;
              const evalItem = evaluationsByQuestionId[q.id];
              const hasDraft = Boolean(answersByQuestionId[q.id]?.trim());
              return (
                <button
                  key={`mob-q-${q.id}`}
                  type="button"
                  onClick={() => handleSelectQuestion(idx)}
                  className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                    isSelected
                      ? 'border-violet-600 bg-violet-600 text-white shadow-xs'
                      : 'border-zinc-200 bg-white text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300'
                  }`}
                >
                  <span>Soru {idx + 1}</span>
                  {evalItem ? (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      }`}
                    >
                      {evalItem.score}p
                    </span>
                  ) : hasDraft ? (
                    <span
                      className={`h-2 w-2 rounded-full ${
                        isSelected ? 'bg-amber-300' : 'bg-amber-500'
                      }`}
                      aria-label="Taslak"
                    />
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* Masaüstü Soru Listesi */}
          <aside className="hidden rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm lg:col-span-4 lg:block dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="mb-3 text-xs font-bold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              Mülakat Akışı ({session.questions.length} Soru)
            </h2>
            <div className="space-y-2">
              {session.questions.map((q, idx) => {
                const isSelected = idx === safeIdx;
                const evalItem = evaluationsByQuestionId[q.id];
                const hasDraft = Boolean(answersByQuestionId[q.id]?.trim());
                const catMeta = CATEGORY_META[q.category];

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => handleSelectQuestion(idx)}
                    className={`w-full rounded-xl border p-3 text-left transition-colors ${
                      isSelected
                        ? 'border-violet-500 bg-violet-50/75 ring-1 ring-violet-300 dark:border-violet-500 dark:bg-violet-950/40 dark:ring-violet-700'
                        : 'border-zinc-200 bg-zinc-50/60 hover:bg-zinc-100/80 dark:border-zinc-800 dark:bg-zinc-950/40 dark:hover:bg-zinc-800/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-zinc-800 dark:text-zinc-100">
                        Soru {idx + 1} · {catMeta.label}
                      </span>
                      {evalItem ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          {evalItem.score}p
                        </span>
                      ) : hasDraft ? (
                        <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-[10px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                          Taslak
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-zinc-600 dark:text-zinc-400">
                      {q.question}
                    </p>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Aktif Soru ve Cevap Alanı */}
          <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:space-y-5 sm:p-6 lg:col-span-8 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-4 dark:border-zinc-800">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-violet-700 dark:text-violet-300">
                  Soru {safeIdx + 1} / {session.questions.length}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${
                    CATEGORY_META[activeQuestion.category].badgeClass
                  }`}
                >
                  {CATEGORY_META[activeQuestion.category].label}
                </span>
                <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                  {activeQuestion.difficulty === 'hard' ? 'Zor' : 'Orta'}
                </span>
                <span className="rounded-md border border-zinc-200 px-2 py-0.5 text-xs font-medium text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">
                  {activeQuestion.targetSkill}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safeIdx === 0}
                  onClick={() => handleSelectQuestion(safeIdx - 1)}
                  className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                >
                  ← Önceki
                </button>
                <button
                  type="button"
                  disabled={safeIdx >= session.questions.length - 1}
                  onClick={() => handleSelectQuestion(safeIdx + 1)}
                  className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                >
                  Sonraki Soru →
                </button>
              </div>
            </div>

            <h3 className="text-base font-bold leading-snug text-zinc-900 sm:text-lg dark:text-zinc-50">
              {activeQuestion.question}
            </h3>

            {/* Açılır/Kapanır Mülakatçı İpucu */}
            <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-950/50">
              <button
                type="button"
                onClick={() => setShowHints((prev) => !prev)}
                className="flex w-full items-center justify-between px-4 py-2.5 text-left text-xs font-semibold text-zinc-700 dark:text-zinc-300"
              >
                <span>İpucu: Mülakatçı Neyi Ölçüyor?</span>
                <span className="text-violet-600 dark:text-violet-400">
                  {showHints ? 'Gizle ▲' : 'Göster ▼'}
                </span>
              </button>
              {showHints && (
                <div className="space-y-3 border-t border-zinc-200/80 px-4 py-3 text-xs dark:border-zinc-800">
                  <p className="text-zinc-700 dark:text-zinc-300">
                    <strong className="text-zinc-900 dark:text-zinc-100">Amaç:</strong>{' '}
                    {activeQuestion.whyAsked}
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <p className="mb-1 font-bold text-emerald-700 dark:text-emerald-300">
                        Beklenen Sinyaller
                      </p>
                      <ul className="space-y-1 text-zinc-600 dark:text-zinc-400">
                        {activeQuestion.expectedSignals.map((sig) => (
                          <li key={sig}>✓ {sig}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="mb-1 font-bold text-rose-700 dark:text-rose-300">
                        Kırmızı Bayraklar
                      </p>
                      <ul className="space-y-1 text-zinc-600 dark:text-zinc-400">
                        {activeQuestion.redFlags.map((flag) => (
                          <li key={flag}>! {flag}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <p className="text-zinc-600 dark:text-zinc-400">
                    <strong className="text-zinc-800 dark:text-zinc-200">
                      Beklenen Takip Sorusu:
                    </strong>{' '}
                    {activeQuestion.followUpPrompt}
                  </p>
                </div>
              )}
            </div>

            {/* Cevap Yazma Alanı */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="interview-answer-box"
                  className="text-xs font-semibold uppercase tracking-wide text-zinc-600 dark:text-zinc-400"
                >
                  Simülasyon Cevabınız
                </label>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  {currentAnswer.trim().length} / 5000
                </span>
              </div>

              <textarea
                id="interview-answer-box"
                rows={6}
                maxLength={5000}
                disabled={evaluatingId === activeQuestion.id}
                value={currentAnswer}
                onChange={(e) => onAnswerChange(activeQuestion.id, e.target.value)}
                placeholder="Mülakatta nasıl yanıt vereceğinizi yazın; teknik gerekçe, trade-off ve varsa gerçek proje metriklerinizi ekleyin..."
                className="w-full resize-y rounded-xl border border-zinc-300 bg-zinc-50/50 p-3.5 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-violet-500 focus:bg-white focus:outline-none disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950/50 dark:text-zinc-100 dark:focus:border-violet-400"
              />
            </div>

            {evalError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-300"
              >
                {evalError}
              </div>
            )}

            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
              <button
                type="button"
                onClick={() => setShowOutline((prev) => !prev)}
                className="min-h-[42px] w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-center text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 sm:w-auto dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                {showOutline
                  ? 'Örnek Cevap Rehberini Gizle'
                  : 'Örnek Cevap Rehberini Göster'}
              </button>

              <button
                type="button"
                disabled={evaluatingId === activeQuestion.id}
                onClick={() => void handleEvaluateCurrent()}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              >
                {evaluatingId === activeQuestion.id && (
                  <span
                    className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
                    aria-hidden="true"
                  />
                )}
                <span>
                  {evaluatingId === activeQuestion.id
                    ? 'AI Mülakatçı Cevabı İnceliyor...'
                    : 'Cevabımı Değerlendir (AI Mülakatçı)'}
                </span>
              </button>
            </div>

            {showOutline && (
              <div className="rounded-xl border border-violet-200 bg-violet-50/60 p-4 text-xs leading-relaxed text-zinc-800 dark:border-violet-800/60 dark:bg-violet-950/25 dark:text-zinc-200">
                <p className="mb-1.5 font-bold text-violet-800 dark:text-violet-300">
                  CV Kanıtlarına Dayalı Güçlü Cevap Taslağı
                </p>
                <p className="whitespace-pre-line">
                  {renderWithPlaceholders(activeQuestion.sampleAnswerOutline)}
                </p>
              </div>
            )}

            {/* AI Değerlendirme Kartı */}
            {currentEvaluation && (
              <div className="space-y-4 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-5 dark:border-zinc-800 dark:bg-zinc-950/60">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-lg font-extrabold text-zinc-900 dark:text-zinc-50">
                      {currentEvaluation.score} / 100
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${
                        VERDICT_META[currentEvaluation.verdict].cls
                      }`}
                    >
                      {VERDICT_META[currentEvaluation.verdict].label}
                    </span>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-emerald-200/80 bg-white p-3.5 text-xs dark:border-emerald-900/60 dark:bg-zinc-900">
                    <p className="mb-1.5 font-bold text-emerald-700 dark:text-emerald-300">
                      Güçlü Yönler
                    </p>
                    <ul className="space-y-1 text-zinc-700 dark:text-zinc-300">
                      {currentEvaluation.strengths.map((s) => (
                        <li key={s}>✓ {s}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl border border-amber-200/80 bg-white p-3.5 text-xs dark:border-amber-900/60 dark:bg-zinc-900">
                    <p className="mb-1.5 font-bold text-amber-800 dark:text-amber-300">
                      Eksik Kalan Noktalar
                    </p>
                    <ul className="space-y-1 text-zinc-700 dark:text-zinc-300">
                      {currentEvaluation.missingPoints.map((m) => (
                        <li key={m}>• {m}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="rounded-xl border border-violet-200 bg-white p-4 text-xs dark:border-violet-800/60 dark:bg-zinc-900">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-violet-800 dark:text-violet-300">
                      Güçlendirilmiş Cevap Önerisi
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        onAnswerChange(activeQuestion.id, currentEvaluation.improvedAnswer)
                      }
                      className="rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-700 hover:bg-violet-100 dark:border-violet-800 dark:bg-violet-950/60 dark:text-violet-300"
                    >
                      Cevap Alanına Kopyala
                    </button>
                  </div>
                  <p className="whitespace-pre-line leading-relaxed text-zinc-800 dark:text-zinc-200">
                    {renderWithPlaceholders(currentEvaluation.improvedAnswer)}
                  </p>
                </div>

                <div className="rounded-xl border border-zinc-200 bg-white p-3.5 text-xs dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="font-bold text-zinc-800 dark:text-zinc-200">
                    Mülakatçının Takip Sorusu (Follow-up)
                  </p>
                  <p className="mt-1 text-zinc-600 dark:text-zinc-400">
                    {currentEvaluation.followUpQuestion}
                  </p>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Mod 2: Tüm Sorular & Çalışma Rehberi */}
      {viewMode === 'guide' && (
        <div className="space-y-6">
          <div className="no-scrollbar flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                categoryFilter === 'all'
                  ? 'border-violet-600 bg-violet-600 text-white'
                  : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300'
              }`}
            >
              Tümü ({session.questions.length})
            </button>
            {(Object.keys(CATEGORY_META) as InterviewQuestionCategory[]).map((cat) => {
              const count = session.questions.filter((q) => q.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    categoryFilter === cat
                      ? 'border-violet-600 bg-violet-600 text-white'
                      : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300'
                  }`}
                >
                  {CATEGORY_META[cat].label} ({count})
                </button>
              );
            })}
          </div>

          <div className="space-y-4">
            {filteredQuestions.map((q) => {
              const globalIdx = session.questions.findIndex((item) => item.id === q.id);
              const catMeta = CATEGORY_META[q.category];

              return (
                <article
                  key={`guide-${q.id}`}
                  className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-violet-700 dark:text-violet-300">
                        Soru {globalIdx + 1}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${catMeta.badgeClass}`}
                      >
                        {catMeta.label}
                      </span>
                      <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                        {q.targetSkill}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedQuestionIdx(globalIdx >= 0 ? globalIdx : 0);
                        setViewMode('simulation');
                      }}
                      className="rounded-lg bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700 transition-colors hover:bg-violet-100 dark:bg-violet-950/60 dark:text-violet-300 dark:hover:bg-violet-900/70"
                    >
                      Simülasyonda Cevapla →
                    </button>
                  </div>

                  <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                    {q.question}
                  </h3>
                  <p className="mt-1.5 text-xs text-zinc-600 dark:text-zinc-400">
                    <strong>Neden sorulur:</strong> {q.whyAsked}
                  </p>

                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-zinc-100 bg-zinc-50/70 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/50">
                      <p className="mb-1 font-bold text-emerald-700 dark:text-emerald-300">
                        Beklenen Sinyaller
                      </p>
                      <ul className="space-y-1 text-zinc-600 dark:text-zinc-400">
                        {q.expectedSignals.map((sig) => (
                          <li key={sig}>✓ {sig}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-xl border border-zinc-100 bg-zinc-50/70 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/50">
                      <p className="mb-1 font-bold text-rose-700 dark:text-rose-300">
                        Kırmızı Bayraklar
                      </p>
                      <ul className="space-y-1 text-zinc-600 dark:text-zinc-400">
                        {q.redFlags.map((flag) => (
                          <li key={flag}>! {flag}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <p className="mt-3 text-xs text-zinc-600 dark:text-zinc-400">
                    <strong>Takip Sorusu:</strong> {q.followUpPrompt}
                  </p>

                  <div className="mt-3 rounded-xl border border-violet-200/80 bg-violet-50/50 p-3.5 text-xs leading-relaxed text-zinc-800 dark:border-violet-900/50 dark:bg-violet-950/20 dark:text-zinc-200">
                    <p className="mb-1 font-bold text-violet-800 dark:text-violet-300">
                      Güçlü Cevap Taslağı
                    </p>
                    <p className="whitespace-pre-line">
                      {renderWithPlaceholders(q.sampleAnswerOutline)}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>

          {session.questionsToAskInterviewer.length > 0 && (
            <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                Mülakat Sonunda Sizin Sorabileceğiniz Sorular
              </h2>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Ekibin mühendislik olgunluğunu ve beklentilerini ölçmek için seçilmiş sorular
              </p>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                {session.questionsToAskInterviewer.map((item, idx) => (
                  <div
                    key={`rev-${idx}`}
                    className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4 text-xs dark:border-zinc-800 dark:bg-zinc-950/50"
                  >
                    <p className="font-bold text-zinc-900 dark:text-zinc-100">
                      {item.question}
                    </p>
                    <p className="mt-1.5 text-zinc-600 dark:text-zinc-400">{item.purpose}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
