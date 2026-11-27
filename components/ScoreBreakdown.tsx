'use client';

import type { AnalysisResult } from '@/types/analysis';

interface ScoreBreakdownProps {
  result: AnalysisResult;
}

/** Skor seviyesine göre renk sınıflarını döndürür */
function getScoreTone(score: number) {
  if (score >= 75) {
    return {
      label: 'Güçlü Uyum',
      text: 'text-emerald-600 dark:text-emerald-400',
      stroke: 'stroke-emerald-500',
      bar: 'bg-emerald-500',
      badge:
        'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800',
    };
  }
  if (score >= 50) {
    return {
      label: 'Orta Uyum',
      text: 'text-amber-600 dark:text-amber-400',
      stroke: 'stroke-amber-500',
      bar: 'bg-amber-500',
      badge:
        'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800',
    };
  }
  return {
    label: 'Geliştirme Gerekli',
    text: 'text-rose-600 dark:text-rose-400',
    stroke: 'stroke-rose-500',
    bar: 'bg-rose-500',
    badge:
      'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-800',
  };
}

/** Bölüm anahtarlarını kullanıcı dostu Türkçe etiketlere çevirir */
const SECTION_LABELS: Record<string, string> = {
  experience: 'Deneyim',
  education: 'Eğitim',
  skills: 'Yetenekler',
  projects: 'Projeler',
};

/** Dairesel hibrit skor halkası + deterministik ve semantik şeffaf kırılım kartları */
export function ScoreBreakdown({ result }: ScoreBreakdownProps) {
  const tone = getScoreTone(result.totalScore);
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const clampedScore = Math.max(0, Math.min(100, result.totalScore));
  const strokeDashoffset = circumference - (clampedScore / 100) * circumference;

  const detWeightPct = Math.round(result.weights.deterministic * 100);
  const semWeightPct = Math.round(result.weights.semantic * 100);

  const deterministicBars = [
    {
      label: 'Teknik Anahtar Kelime',
      weight: '%50',
      score: result.deterministic.keywords.score,
      hint: `${result.deterministic.keywords.matched.length}/${result.deterministic.keywords.totalJdKeywords} terim`,
    },
    {
      label: 'Metrik Yoğunluğu',
      weight: '%30',
      score: result.deterministic.metrics.score,
      hint: `${result.deterministic.metrics.bulletsWithMetrics}/${result.deterministic.metrics.bulletCount} madde`,
    },
    {
      label: 'Yapı ve Bağlantılar',
      weight: '%20',
      score: result.deterministic.structure.score,
      hint: `${result.deterministic.structure.wordCount} kelime`,
    },
  ];

  const semanticDimensions = [
    {
      label: 'Deneyim Uyumu',
      weight: '%40',
      data: result.semantic.experienceMatch,
    },
    {
      label: 'Proje Alaka Düzeyi',
      weight: '%35',
      data: result.semantic.projectRelevance,
    },
    {
      label: 'Teknik Derinlik',
      weight: '%25',
      data: result.semantic.technicalDepth,
    },
  ];

  const structureChecks = [
    { label: 'E-posta', ok: result.deterministic.structure.hasEmail },
    { label: 'GitHub', ok: result.deterministic.structure.hasGitHub },
    { label: 'LinkedIn', ok: result.deterministic.structure.hasLinkedIn },
    {
      label: `Kelime Dengesi (${result.deterministic.structure.wordCount})`,
      ok: result.deterministic.structure.wordCountOk,
    },
  ];

  return (
    <section className="space-y-5 sm:space-y-6">
      {/* Üst Özet Kartı */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-col gap-5 sm:gap-6 md:flex-row md:items-center">
          {/* SVG Dairesel Skor Halkası */}
          <div className="flex shrink-0 items-center gap-4 sm:gap-5">
            <div className="relative h-24 w-24 sm:h-32 sm:w-32">
              <svg className="h-24 w-24 -rotate-90 sm:h-32 sm:w-32" viewBox="0 0 120 120" aria-hidden="true">
                <circle
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="none"
                  strokeWidth="10"
                  className="stroke-zinc-100 dark:stroke-zinc-800"
                />
                <circle
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="none"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className={`${tone.stroke} transition-all duration-500`}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className={`text-2xl font-bold tracking-tight sm:text-3xl ${tone.text}`}>
                  {result.totalScore}
                </span>
                <span className="text-[11px] font-medium text-zinc-500 sm:text-xs dark:text-zinc-400">
                  / 100
                </span>
              </div>
            </div>

            <div className="space-y-1.5 md:hidden">
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${tone.badge}`}
              >
                {tone.label}
              </span>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                %{detWeightPct} Kural + %{semWeightPct} AI
              </p>
            </div>
          </div>

          {/* Özet ve Meta Rozetleri */}
          <div className="flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                Hibrit Uyum Raporu
              </h2>
              <span
                className={`hidden items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 md:inline-flex ${tone.badge}`}
              >
                {tone.label}
              </span>
            </div>

            <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
              {result.semantic.summary}
            </p>

            <div className="flex flex-wrap gap-2 pt-1 text-xs text-zinc-600 dark:text-zinc-400">
              <span className="rounded-md bg-zinc-100 px-2.5 py-1 font-medium dark:bg-zinc-800">
                Ağırlık: %{detWeightPct} Kural + %{semWeightPct} AI
              </span>
              <span className="rounded-md bg-zinc-100 px-2.5 py-1 font-mono dark:bg-zinc-800">
                {result.meta.model}
              </span>
              <span className="rounded-md bg-zinc-100 px-2.5 py-1 dark:bg-zinc-800">
                {result.meta.latencyMs} ms
              </span>
              <span className="rounded-md bg-zinc-100 px-2.5 py-1 dark:bg-zinc-800">
                {result.meta.cvWordCount} kelime
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2 Sütunlu Şeffaf Kırılım */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Sol Sütun: Deterministik Katman (%40) */}
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
            <div>
              <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Deterministik Katman
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Kural tabanlı, tekrarlanabilir kontrol (%{detWeightPct} ağırlık)
              </p>
            </div>
            <span className="shrink-0 rounded-lg bg-indigo-50 px-3 py-1 text-sm font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
              {result.deterministic.score} / 100
            </span>
          </div>

          <div className="space-y-4">
            {deterministicBars.map((bar) => {
              const barTone = getScoreTone(bar.score);
              return (
                <div key={bar.label} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                    <span className="font-medium text-zinc-800 dark:text-zinc-200">
                      {bar.label}{' '}
                      <span className="text-zinc-400 dark:text-zinc-500">
                        ({bar.weight})
                      </span>
                    </span>
                    <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                      {bar.score}/100 · {bar.hint}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${barTone.bar}`}
                      style={{ width: `${Math.max(0, Math.min(100, bar.score))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Tespit edilen metrik örnekleri */}
          <div className="mt-5 border-t border-zinc-100 pt-4 dark:border-zinc-800">
            <p className="mb-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Bulunan Ölçülebilir Metrikler
            </p>
            {result.deterministic.metrics.examples.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {result.deterministic.metrics.examples.map((metric) => (
                  <span
                    key={metric}
                    className="rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                  >
                    {metric}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                CV maddelerinde sayısal metrik bulunamadı.
              </p>
            )}
          </div>

          {/* Yapısal Kontroller ve Bölümler */}
          <div className="mt-4 border-t border-zinc-100 pt-4 dark:border-zinc-800">
            <p className="mb-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Yapı ve Bağlantı Kontrolleri
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {structureChecks.map((check) => (
                <div
                  key={check.label}
                  className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300"
                >
                  <span
                    className={`font-bold ${
                      check.ok
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-500 dark:text-rose-400'
                    }`}
                  >
                    {check.ok ? '✓' : '✕'}
                  </span>
                  <span>{check.label}</span>
                </div>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {result.deterministic.structure.sectionsFound.map((sec) => (
                <span
                  key={sec}
                  className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                >
                  ✓ {SECTION_LABELS[sec] ?? sec}
                </span>
              ))}
              {result.deterministic.structure.sectionsMissing.map((sec) => (
                <span
                  key={sec}
                  className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                >
                  ✕ {SECTION_LABELS[sec] ?? sec}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Sağ Sütun: Semantik Katman (%60) */}
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
            <div>
              <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Semantik Katman
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Gemini Flash anlamsal değerlendirme (%{semWeightPct} ağırlık)
              </p>
            </div>
            <span className="shrink-0 rounded-lg bg-indigo-50 px-3 py-1 text-sm font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
              {result.semantic.score} / 100
            </span>
          </div>

          <div className="space-y-4">
            {semanticDimensions.map((dim) => {
              const dimTone = getScoreTone(dim.data.score);
              return (
                <div
                  key={dim.label}
                  className="rounded-xl border border-zinc-100 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/40"
                >
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1 text-xs">
                    <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                      {dim.label}{' '}
                      <span className="font-normal text-zinc-400 dark:text-zinc-500">
                        ({dim.weight})
                      </span>
                    </span>
                    <span className={`font-bold ${dimTone.text}`}>
                      {dim.data.score} / 100
                    </span>
                  </div>
                  <div className="mb-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${dimTone.bar}`}
                      style={{
                        width: `${Math.max(0, Math.min(100, dim.data.score))}%`,
                      }}
                    />
                  </div>
                  <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {dim.data.rationale}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
