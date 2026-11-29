'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BulletDiffList } from '@/components/BulletDiffList';
import { CvUploadZone } from '@/components/CvUploadZone';
import { HistoryPanel } from '@/components/HistoryPanel';
import { KeywordGapsCard } from '@/components/KeywordGapsCard';
import { ScoreBreakdown } from '@/components/ScoreBreakdown';
import { SiteHeader } from '@/components/SiteHeader';
import { JD_MAX_CHARS, JD_MIN_CHARS } from '@/lib/constants';
import type { AnalyzeOutputLanguage } from '@/lib/geminiAnalyzer';
import { saveTailorHandoff } from '@/lib/sessionHandoff';
import type {
  AnalysisRecord,
  AnalysisResult,
  AnalyzeApiResponse,
  ExtractedCvPayload,
} from '@/types/analysis';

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

interface HistoryApiResponse {
  ok: boolean;
  configured?: boolean;
  data?: AnalysisRecord[];
}

/** Tek sayfalık CVLens hibrit analiz çalışma alanı */
export function CvLensWorkspace() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [jobDescription, setJobDescription] = useState('');
  const [outputLanguage, setOutputLanguage] = useState<AnalyzeOutputLanguage>('auto');
  const [analyzedJobDescription, setAnalyzedJobDescription] = useState('');
  const [extractedCv, setExtractedCv] = useState<ExtractedCvPayload | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);

  const [history, setHistory] = useState<AnalysisRecord[]>([]);
  const [historyConfigured, setHistoryConfigured] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(true);

  const resultsRef = useRef<HTMLDivElement>(null);

  const fetchHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await fetch('/api/history?limit=15', { cache: 'no-store' });
      const json = (await res.json()) as HistoryApiResponse;
      if (json.ok) {
        setHistoryConfigured(json.configured ?? true);
        setHistory(json.data ?? []);
      }
    } catch {
      // Geçmiş yüklenemezse ana arayüz akışını kesme
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function loadInitialHistory() {
      try {
        const res = await fetch('/api/history?limit=15', { cache: 'no-store' });
        const json = (await res.json()) as HistoryApiResponse;
        if (active && json.ok) {
          setHistoryConfigured(json.configured ?? true);
          setHistory(json.data ?? []);
        }
      } catch {
        // Sessizce geç
      } finally {
        if (active) {
          setHistoryLoading(false);
        }
      }
    }
    void loadInitialHistory();
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) {
      setError('Lütfen analiz etmek için bir PDF CV dosyası seçin.');
      return;
    }

    const trimmedJd = jobDescription.trim();
    if (trimmedJd.length < JD_MIN_CHARS) {
      setError(`İş ilanı metni en az ${JD_MIN_CHARS} karakter olmalıdır.`);
      return;
    }
    if (trimmedJd.length > JD_MAX_CHARS) {
      setError(`İş ilanı metni en fazla ${JD_MAX_CHARS} karakter olabilir.`);
      return;
    }

    setError(null);
    setAnalyzing(true);

    try {
      const formData = new FormData();
      formData.append('cv', file);
      formData.append('jobDescription', trimmedJd);
      formData.append('outputLanguage', outputLanguage);

      const response = await fetch('/api/analyze', {
        method: 'POST',
        body: formData,
      });

      const payload = (await response.json().catch(() => null)) as AnalyzeApiResponse | null;
      if (!payload) {
        setError('Sunucu yanıtı okunamadı. Lütfen tekrar deneyin.');
        return;
      }
      if (!payload.ok) {
        setError(payload.error.message);
        return;
      }

      setResult(payload.data);
      setExtractedCv(payload.extractedCv ?? null);
      setAnalyzedJobDescription(trimmedJd);
      void fetchHistory();

      window.requestAnimationFrame(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } catch {
      setError('Sunucuya bağlanırken bir hata oluştu. Lütfen tekrar deneyin.');
    } finally {
      setAnalyzing(false);
    }
  }

  function handleReset() {
    setFile(null);
    setJobDescription('');
    setOutputLanguage('auto');
    setAnalyzedJobDescription('');
    setExtractedCv(null);
    setError(null);
    setResult(null);
  }

  function handleSelectHistory(record: AnalysisRecord) {
    if (!record.result) return;
    setResult({
      ...record.result,
      id: record.id,
    });
    setExtractedCv(null);
    setAnalyzedJobDescription('');
    setError(null);
    window.requestAnimationFrame(() => {
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function handleHandoffTo(
    targetPath: '/tailor' | '/cover-letter' | '/interview-prep',
  ) {
    if (!result) return;
    saveTailorHandoff({
      cvText: extractedCv?.text ?? '',
      links: extractedCv?.links ?? [],
      fileName: extractedCv?.fileName ?? '',
      jobDescription: analyzedJobDescription || jobDescription.trim(),
      keywordGaps: result.keywordGaps,
      originalScore: result.deterministic.score,
      createdAt: result.meta.createdAt,
    });
    router.push(targetPath);
  }

  const jdLength = jobDescription.trim().length;
  const canSubmit = Boolean(file) && jdLength >= JD_MIN_CHARS && !analyzing;

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50">
      <SiteHeader
        rightSlot={
          <a
            href="#history-panel"
            className="inline-flex min-h-[38px] items-center rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 sm:px-3 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Geçmiş ({history.length})
          </a>
        }
      />

      <main className="mx-auto max-w-6xl space-y-6 px-3.5 py-5 sm:space-y-8 sm:px-6 sm:py-8">
        {/* Girdi Formu */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="grid gap-5 sm:gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <CvUploadZone
                file={file}
                onFileChange={setFile}
                disabled={analyzing}
              />
            </div>

            <div className="flex flex-col gap-2 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="job-description"
                  className="text-sm font-medium text-zinc-800 dark:text-zinc-200"
                >
                  Hedef İş İlanı Metni
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1.5 text-xs">
                    <label
                      htmlFor="analyze-language"
                      className="font-medium text-zinc-500 dark:text-zinc-400"
                    >
                      Rapor Dili:
                    </label>
                    <select
                      id="analyze-language"
                      disabled={analyzing}
                      value={outputLanguage}
                      onChange={(e) =>
                        setOutputLanguage(e.target.value as AnalyzeOutputLanguage)
                      }
                      className="rounded-lg border border-zinc-300 bg-white px-2 py-1 text-xs font-medium text-zinc-800 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
                    >
                      <option value="auto">Otomatik (CV dili)</option>
                      <option value="tr">Türkçe</option>
                      <option value="en">İngilizce</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    disabled={analyzing}
                    onClick={() => setJobDescription(SAMPLE_JOB_DESCRIPTION)}
                    className="text-xs font-medium text-indigo-600 hover:text-indigo-700 disabled:opacity-50 dark:text-indigo-400 dark:hover:text-indigo-300"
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
                id="job-description"
                rows={7}
                disabled={analyzing}
                maxLength={JD_MAX_CHARS}
                value={jobDescription}
                onChange={(event) => setJobDescription(event.target.value)}
                placeholder="Hedef iş ilanının gereksinimlerini ve sorumluluklarını buraya yapıştırın (en az 100 karakter)..."
                className="min-h-[160px] w-full resize-y rounded-xl border border-zinc-300 bg-zinc-50/50 p-3.5 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:bg-white focus:outline-none disabled:opacity-60 sm:min-h-[188px] dark:border-zinc-700 dark:bg-zinc-950/40 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-indigo-400 dark:focus:bg-zinc-950"
              />
            </div>
          </div>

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
              Minimum {JD_MIN_CHARS} karakter ilan metni gerekir. PDF metni sunucuda işlenir.
            </p>

            <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row sm:items-center sm:gap-3">
              <button
                type="button"
                disabled={analyzing}
                onClick={handleReset}
                className="min-h-[44px] w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-50 sm:w-auto dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Temizle
              </button>

              <button
                type="submit"
                disabled={!canSubmit}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              >
                {analyzing && (
                  <span
                    className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
                    aria-hidden="true"
                  />
                )}
                {analyzing
                  ? 'PDF okunuyor ve Gemini AI değerlendiriyor...'
                  : 'Hibrit Analizi Başlat'}
              </button>
            </div>
          </div>
        </form>

        {/* Sonuç Raporu */}
        {result && (
          <div ref={resultsRef} className="space-y-6 scroll-mt-20">
            <ScoreBreakdown result={result} />

            {/* CV Düzenleyiciye Aktarım Kartı */}
            <section className="flex flex-col justify-between gap-4 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50/90 via-white to-indigo-50/70 p-4 shadow-xs sm:flex-row sm:items-center sm:p-5 dark:border-emerald-800/60 dark:from-emerald-950/40 dark:via-zinc-900 dark:to-indigo-950/30">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 dark:bg-emerald-900/70">
                    Sonraki Adım
                  </span>
                  <span>İlana Göre CV Düzenleyici</span>
                </div>
                <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                  Bu İş İlanına Göre CV&apos;nizi Uyarlayın
                </h3>
                <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {extractedCv
                    ? `Çıkarılan CV metniniz (${extractedCv.fileName}), ilan metni ve tespit edilen ${
                        result.keywordGaps.mustHave.length + result.keywordGaps.niceToHave.length
                      } eksik yetkinlik CV Düzenleyici Stüdyosu'na tek tıkla aktarılır.`
                    : 'Geçmiş kayıttan açılan raporlarda ham CV metni güvenlik nedeniyle saklanmaz; Düzenleyici sayfasında PDF dosyanızı yükleyerek eksik yetkinlik önerileriyle devam edebilirsiniz.'}
                </p>
              </div>

              <div className="grid w-full grid-cols-1 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-2.5">
                <button
                  type="button"
                  onClick={() => handleHandoffTo('/tailor')}
                  className="inline-flex min-h-[42px] w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 sm:w-auto"
                >
                  <span>
                    {extractedCv ? "CV Düzenleyici'de Aç" : 'Düzenleyiciye Git'}
                  </span>
                  <span aria-hidden="true">→</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleHandoffTo('/cover-letter')}
                  className="inline-flex min-h-[42px] w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-amber-700 sm:w-auto"
                >
                  <span>Ön Yazı Oluştur</span>
                  <span aria-hidden="true">→</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleHandoffTo('/interview-prep')}
                  className="inline-flex min-h-[42px] w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-violet-700 sm:w-auto"
                >
                  <span>Mülakat Simülasyonu</span>
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            </section>

            <KeywordGapsCard
              keywordGaps={result.keywordGaps}
              matchedKeywords={result.deterministic.keywords.matched}
            />
            <BulletDiffList rewrites={result.bulletRewrites} />
          </div>
        )}

        {/* Geçmiş Analizler */}
        <HistoryPanel
          records={history}
          loading={historyLoading}
          configured={historyConfigured}
          activeId={result?.id}
          onSelect={handleSelectHistory}
          onRefresh={() => void fetchHistory()}
        />
      </main>
    </div>
  );
}
