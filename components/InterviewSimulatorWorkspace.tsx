'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { CvUploadZone } from '@/components/CvUploadZone';
import { InterviewSessionStudio } from '@/components/InterviewSessionStudio';
import { SiteHeader } from '@/components/SiteHeader';
import { JD_MAX_CHARS, JD_MIN_CHARS } from '@/lib/constants';
import { clearTailorHandoff, loadTailorHandoff } from '@/lib/sessionHandoff';
import type { KeywordGaps } from '@/types/analysis';
import type {
  InterviewAnswerEvaluation,
  InterviewDifficulty,
  InterviewFocusMode,
  InterviewPrepApiResponse,
  InterviewPrepLanguage,
  InterviewPrepResult,
} from '@/types/interviewPrep';

const SAMPLE_JOB_DESCRIPTION = `Senior Full-Stack Software Engineer
Aranan Nitelikler:
- React, TypeScript ve Next.js (App Router) ile üretim seviyesinde web uygulamaları geliştirme deneyimi
- Node.js veya Go ile ölçeklenebilir backend servis ve REST / GraphQL API tasarımı
- PostgreSQL veri modelleme, sorgu optimizasyonu ve Redis ile önbellekleme
- Docker ve Kubernetes üzerinde bulut (AWS veya GCP) dağıtım süreçlerine hakimiyet
- CI/CD boru hatları (GitHub Actions) ve otomatik test (Jest / Playwright) kültürü

Tercih Sebepleri:
- LLM API'leri ile Structured Output ve RAG mimarileri geliştirme deneyimi
- Performans izleme (Web Vitals, OpenTelemetry) ve sistem tasarımı bilgisi`;

const FOCUS_OPTIONS: Array<{
  value: InterviewFocusMode;
  label: string;
  hint: string;
}> = [
  {
    value: 'mixed',
    label: 'Karma Mülakat',
    hint: 'Teknik + Proje + Tasarım + STAR',
  },
  {
    value: 'technical',
    label: 'Derin Teknik & Kod',
    hint: 'Dil, runtime, DB & boşluk sorgusu',
  },
  {
    value: 'architecture',
    label: 'Sistem Tasarımı',
    hint: 'Ölçek, önbellek & trade-off',
  },
  {
    value: 'behavioral',
    label: 'STAR & Liderlik',
    hint: 'Sahiplik, kriz ve ekip iletişimi',
  },
];

const DIFFICULTY_OPTIONS: Array<{
  value: InterviewDifficulty;
  label: string;
}> = [
  { value: 'standard', label: 'Standart' },
  { value: 'deep', label: 'Derin Teknik' },
  { value: 'pressure', label: 'Zorlayıcı (Senior)' },
];

const QUESTION_COUNT_OPTIONS = [5, 6, 8] as const;

/** CV ve iş ilanına özel Teknik Mülakat Simülatörü çalışma alanı */
export function InterviewSimulatorWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [handoffCvText, setHandoffCvText] = useState('');
  const [handoffLinks, setHandoffLinks] = useState<string[]>([]);
  const [handoffFileName, setHandoffFileName] = useState('');
  const [prefillGaps, setPrefillGaps] = useState<KeywordGaps | null>(null);
  const [confirmedSkills, setConfirmedSkills] = useState<string[]>([]);

  const [jobDescription, setJobDescription] = useState('');
  const [activeJobDescription, setActiveJobDescription] = useState('');
  const [focusMode, setFocusMode] = useState<InterviewFocusMode>('mixed');
  const [difficulty, setDifficulty] = useState<InterviewDifficulty>('deep');
  const [questionCount, setQuestionCount] = useState<number>(6);
  const [targetLanguage, setTargetLanguage] = useState<InterviewPrepLanguage>('auto');

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<InterviewPrepResult | null>(null);

  const [answersByQuestionId, setAnswersByQuestionId] = useState<Record<string, string>>(
    {},
  );
  const [evaluationsByQuestionId, setEvaluationsByQuestionId] = useState<
    Record<string, InterviewAnswerEvaluation>
  >({});

  const studioRef = useRef<HTMLDivElement>(null);
  const lastAppliedHandoffRef = useRef<string | null>(null);

  // `/analyze` veya `/tailor` ekranından gelen oturum aktarımını hydration ve Activity geçişlerinde güvenli biçimde yükle
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const handoff = loadTailorHandoff();
      if (!handoff) return;

      const fingerprint = `${handoff.createdAt}|${handoff.fileName}|${handoff.cvText.length}|${handoff.jobDescription.length}`;
      if (lastAppliedHandoffRef.current === fingerprint) return;
      lastAppliedHandoffRef.current = fingerprint;

      setFile(null);
      setResult(null);
      setActiveJobDescription('');
      setAnswersByQuestionId({});
      setEvaluationsByQuestionId({});
      setError(null);

      if (handoff.cvText.trim()) {
        setHandoffCvText(handoff.cvText);
        setHandoffLinks(handoff.links);
        setHandoffFileName(handoff.fileName);
      } else {
        setHandoffCvText('');
        setHandoffLinks([]);
        setHandoffFileName('');
      }
      setJobDescription(handoff.jobDescription);
      setPrefillGaps(handoff.keywordGaps ?? null);
      setConfirmedSkills(handoff.confirmedSkills ?? []);
    });
    return () => {
      active = false;
    };
  });

  const confirmedSkillKeys = useMemo(
    () => new Set(confirmedSkills.map((s) => s.toLocaleLowerCase('tr-TR'))),
    [confirmedSkills],
  );

  const uniquePrefillSkills = useMemo(() => {
    if (!prefillGaps) return [];
    const seen = new Set<string>();
    const list: string[] = [];
    for (const raw of [...prefillGaps.mustHave, ...prefillGaps.niceToHave]) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      const key = trimmed.toLocaleLowerCase('tr-TR');
      if (seen.has(key)) continue;
      seen.add(key);
      list.push(trimmed);
    }
    return list;
  }, [prefillGaps]);

  // Analizden gelen eksiklerden kullanıcının onaylamadıkları "gerçek eksik" (gap_probe odağı) olur
  const missingSkills = useMemo(() => {
    return uniquePrefillSkills.filter(
      (skill) => !confirmedSkillKeys.has(skill.toLocaleLowerCase('tr-TR')),
    );
  }, [uniquePrefillSkills, confirmedSkillKeys]);

  function toggleSkill(skill: string) {
    const trimmed = skill.trim();
    if (!trimmed) return;
    const key = trimmed.toLocaleLowerCase('tr-TR');
    setConfirmedSkills((prev) => {
      const exists = prev.some((s) => s.toLocaleLowerCase('tr-TR') === key);
      if (exists) {
        return prev.filter((s) => s.toLocaleLowerCase('tr-TR') !== key);
      }
      return [...prev, trimmed];
    });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedJd = jobDescription.trim();

    if (!file && !handoffCvText.trim()) {
      setError('Lütfen simülasyon başlatmak için bir PDF CV dosyası yükleyin.');
      return;
    }

    if (trimmedJd.length < JD_MIN_CHARS) {
      setError(`İş ilanı metni en az ${JD_MIN_CHARS} karakter olmalıdır.`);
      return;
    }
    if (trimmedJd.length > JD_MAX_CHARS) {
      setError(`İş ilanı metni en fazla ${JD_MAX_CHARS} karakter olabilir.`);
      return;
    }

    setError(null);
    setGenerating(true);

    try {
      let response: Response;

      if (file) {
        const formData = new FormData();
        formData.append('cv', file);
        formData.append('jobDescription', trimmedJd);
        formData.append('focusMode', focusMode);
        formData.append('difficulty', difficulty);
        formData.append('questionCount', String(questionCount));
        formData.append('targetLanguage', targetLanguage);
        formData.append('confirmedSkills', JSON.stringify(confirmedSkills));
        formData.append('missingSkills', JSON.stringify(missingSkills));

        response = await fetch('/api/interview-prep', {
          method: 'POST',
          body: formData,
        });
      } else {
        response = await fetch('/api/interview-prep', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            cvText: handoffCvText,
            cvLinks: handoffLinks,
            jobDescription: trimmedJd,
            focusMode,
            difficulty,
            questionCount,
            targetLanguage,
            confirmedSkills,
            missingSkills,
          }),
        });
      }

      const payload = (await response.json().catch(() => null)) as InterviewPrepApiResponse | null;
      if (!payload) {
        setError('Sunucu yanıtı okunamadı. Lütfen tekrar deneyin.');
        return;
      }
      if (!payload.ok) {
        setError(payload.error.message);
        return;
      }

      setResult(payload.data);
      setActiveJobDescription(trimmedJd);
      setAnswersByQuestionId({});
      setEvaluationsByQuestionId({});

      window.requestAnimationFrame(() => {
        studioRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } catch {
      setError('Sunucuya bağlanırken bir hata oluştu. Lütfen tekrar deneyin.');
    } finally {
      setGenerating(false);
    }
  }

  function handleReset() {
    clearTailorHandoff();
    lastAppliedHandoffRef.current = null;
    setFile(null);
    setHandoffCvText('');
    setHandoffLinks([]);
    setHandoffFileName('');
    setPrefillGaps(null);
    setConfirmedSkills([]);
    setJobDescription('');
    setActiveJobDescription('');
    setFocusMode('mixed');
    setDifficulty('deep');
    setQuestionCount(6);
    setTargetLanguage('auto');
    setResult(null);
    setAnswersByQuestionId({});
    setEvaluationsByQuestionId({});
    setError(null);
  }

  const jdLength = jobDescription.trim().length;
  const hasCvSource = Boolean(file) || Boolean(handoffCvText.trim());
  const canGenerate = hasCvSource && jdLength >= JD_MIN_CHARS && !generating;

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50">
      <SiteHeader />

      <main className="mx-auto max-w-7xl space-y-6 px-3.5 py-5 sm:space-y-8 sm:px-6 sm:py-8">
        {/* Kurulum Formu */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-4 dark:border-zinc-800">
            <div>
              <h1 className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                Teknik Mülakat Simülatörü
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                CV kanıtlarınıza, ilan gereksinimlerine ve eksik yetkinlik alanlarınıza özel
                canlı mülakat provası ve AI puanlama
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <label
                htmlFor="interview-language"
                className="font-medium text-zinc-600 dark:text-zinc-400"
              >
                Dil:
              </label>
              <select
                id="interview-language"
                disabled={generating}
                value={targetLanguage}
                onChange={(e) =>
                  setTargetLanguage(e.target.value as InterviewPrepLanguage)
                }
                className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 focus:border-violet-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
              >
                <option value="auto">Otomatik (İlan dili)</option>
                <option value="tr">Türkçe</option>
                <option value="en">İngilizce</option>
              </select>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              {handoffCvText && !file ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                      CV Kaynağı (Oturumdan Aktarıldı)
                    </span>
                    <span className="text-xs font-medium text-violet-600 dark:text-violet-400">
                      Hazır
                    </span>
                  </div>
                  <div className="flex min-h-[188px] flex-col justify-between rounded-xl border border-violet-200 bg-violet-50/60 p-4 dark:border-violet-700/40 dark:bg-violet-950/20">
                    <div>
                      <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {handoffFileName || 'Aktarılan Özgeçmiş'}
                      </p>
                      <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                        Önceki modülden aktarılan CV metni ve {handoffLinks.length} bağlantı
                        mülakat soruları üretimi için hazır.
                      </p>
                      {confirmedSkills.length > 0 && (
                        <p className="mt-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                          ✓ Onaylı ek yetkinlikler: {confirmedSkills.join(', ')}
                        </p>
                      )}
                    </div>
                    <div className="border-t border-violet-200/70 pt-3 dark:border-violet-800/40">
                      <button
                        type="button"
                        disabled={generating}
                        onClick={() => {
                          setHandoffCvText('');
                          setHandoffLinks([]);
                          setHandoffFileName('');
                        }}
                        className="text-xs font-semibold text-violet-700 hover:underline dark:text-violet-300"
                      >
                        Bunun yerine yeni PDF yükle
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <CvUploadZone
                  file={file}
                  onFileChange={setFile}
                  disabled={generating}
                />
              )}
            </div>

            <div className="flex flex-col gap-2 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="interview-job-description"
                  className="text-sm font-medium text-zinc-800 dark:text-zinc-200"
                >
                  Hedef İş İlanı Metni
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={generating}
                    onClick={() => setJobDescription(SAMPLE_JOB_DESCRIPTION)}
                    className="text-xs font-medium text-violet-700 hover:text-violet-800 disabled:opacity-50 dark:text-violet-400"
                  >
                    Örnek İlan Doldur
                  </button>
                  <span
                    className={`text-xs ${
                      jdLength > 0 && jdLength < JD_MIN_CHARS
                        ? 'font-medium text-amber-600 dark:text-amber-400'
                        : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    {jdLength} / {JD_MAX_CHARS}
                  </span>
                </div>
              </div>

              <textarea
                id="interview-job-description"
                rows={8}
                disabled={generating}
                maxLength={JD_MAX_CHARS}
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Mülakata hazırlanacağınız pozisyonun ilan metnini buraya yapıştırın (en az 100 karakter)..."
                className="min-h-[188px] w-full resize-y rounded-xl border border-zinc-300 bg-zinc-50/50 p-3.5 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-violet-500 focus:bg-white focus:outline-none disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950/40 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-violet-400 dark:focus:bg-zinc-950"
              />
            </div>
          </div>

          {/* Odak Modu, Zorluk ve Soru Sayısı */}
          <div className="mt-5 grid gap-5 border-t border-zinc-100 pt-5 lg:grid-cols-12 dark:border-zinc-800">
            <div className="lg:col-span-7">
              <span className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Mülakat Odak Modu
              </span>
              <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                {FOCUS_OPTIONS.map((opt) => {
                  const selected = focusMode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={generating}
                      onClick={() => setFocusMode(opt.value)}
                      className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                        selected
                          ? 'border-violet-500 bg-violet-50/80 ring-1 ring-violet-300 dark:border-violet-500 dark:bg-violet-950/40 dark:ring-violet-700'
                          : 'border-zinc-200 bg-zinc-50/60 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950/40 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <span className="block text-xs font-bold text-zinc-900 dark:text-zinc-100">
                        {opt.label}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-zinc-500 dark:text-zinc-400">
                        {opt.hint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-5">
              <div>
                <span className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Zorluk Seviyesi
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {DIFFICULTY_OPTIONS.map((opt) => {
                    const selected = difficulty === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={generating}
                        onClick={() => setDifficulty(opt.value)}
                        className={`min-h-[42px] rounded-xl border px-1.5 py-2 text-center text-[11px] font-semibold leading-tight transition-colors sm:px-2 sm:text-xs ${
                          selected
                            ? 'border-violet-500 bg-violet-600 text-white'
                            : 'border-zinc-200 bg-zinc-50/60 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-zinc-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Soru Sayısı
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {QUESTION_COUNT_OPTIONS.map((count) => {
                    const selected = questionCount === count;
                    return (
                      <button
                        key={count}
                        type="button"
                        disabled={generating}
                        onClick={() => setQuestionCount(count)}
                        className={`rounded-xl border px-2 py-2.5 text-center text-xs font-semibold transition-colors ${
                          selected
                            ? 'border-violet-500 bg-violet-600 text-white'
                            : 'border-zinc-200 bg-zinc-50/60 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-zinc-300'
                        }`}
                      >
                        {count} Soru
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Analizden Gelen Eksik Yetkinlikler */}
          {prefillGaps &&
            (prefillGaps.mustHave.length > 0 || prefillGaps.niceToHave.length > 0) && (
              <div className="mt-5 rounded-xl border border-zinc-200 bg-zinc-50/80 p-4 dark:border-zinc-800 dark:bg-zinc-950/50">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wide text-zinc-700 dark:text-zinc-300">
                      Yetkinlik Durumu (&ldquo;Bende var, ekle&rdquo; / Boşluk Odağı)
                    </h2>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Seçmedikleriniz eksik yetkinlik (gap_probe) sorularına odaklanır;
                      seçtikleriniz ise bildiğiniz beceriler olarak sorgulanır.
                    </p>
                  </div>
                  <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-semibold text-violet-700 dark:bg-violet-950/60 dark:text-violet-300">
                    {confirmedSkills.length} bildiğim · {missingSkills.length} eksik odak
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {uniquePrefillSkills.map((skill) => {
                    const selected = confirmedSkillKeys.has(
                      skill.toLocaleLowerCase('tr-TR'),
                    );
                    return (
                      <button
                        key={`ip-skill-${skill}`}
                        type="button"
                        onClick={() => toggleSkill(skill)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                          selected
                            ? 'border-emerald-500 bg-emerald-600 text-white'
                            : 'border-amber-200 bg-white text-amber-800 hover:bg-amber-50 dark:border-amber-800/60 dark:bg-zinc-900 dark:text-amber-300'
                        }`}
                      >
                        {selected ? `✓ ${skill} (Bende var)` : `? ${skill} (Boşluk Odağı)`}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-300"
            >
              {error}
            </div>
          )}

          <div className="mt-5 flex flex-col-reverse gap-3 border-t border-zinc-100 pt-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between dark:border-zinc-800">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Sorular yalnızca CV&apos;nizdeki projeler ve ilandaki gerçek gereksinimlere göre
              üretilir; sahte deneyim uydurulmaz.
            </p>

            <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row sm:items-center sm:gap-3">
              <button
                type="button"
                disabled={generating}
                onClick={handleReset}
                className="min-h-[44px] w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-50 sm:w-auto dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Temizle
              </button>

              <button
                type="submit"
                disabled={!canGenerate}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              >
                {generating && (
                  <span
                    className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
                    aria-hidden="true"
                  />
                )}
                {generating
                  ? 'Gemini AI mülakat oturumunu hazırlıyor...'
                  : result
                    ? 'Yeni Simülasyon Başlat'
                    : 'Mülakat Simülasyonunu Başlat'}
              </button>
            </div>
          </div>
        </form>

        {/* Simülasyon Stüdyosu */}
        {result && (
          <div ref={studioRef} className="scroll-mt-20">
            <InterviewSessionStudio
              key={result.meta.createdAt}
              result={result}
              activeJobDescription={activeJobDescription}
              answersByQuestionId={answersByQuestionId}
              evaluationsByQuestionId={evaluationsByQuestionId}
              onAnswerChange={(questionId, answer) =>
                setAnswersByQuestionId((prev) => ({ ...prev, [questionId]: answer }))
              }
              onEvaluationSaved={(questionId, evaluation) =>
                setEvaluationsByQuestionId((prev) => ({
                  ...prev,
                  [questionId]: evaluation,
                }))
              }
            />
          </div>
        )}
      </main>
    </div>
  );
}
