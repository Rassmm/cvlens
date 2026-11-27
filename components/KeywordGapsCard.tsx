'use client';

import type { KeywordGaps } from '@/types/analysis';

interface KeywordGapsCardProps {
  keywordGaps: KeywordGaps;
  matchedKeywords: string[];
}

/** Kritik (Must-Have), Artı Sağlayacak (Nice-to-Have) ve Eşleşen anahtar kelimeler kartı */
export function KeywordGapsCard({
  keywordGaps,
  matchedKeywords,
}: KeywordGapsCardProps) {
  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-4 sm:mb-5">
        <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
          Anahtar Kelime Analizi
        </h3>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          İlandaki gereksinimlerin CV&apos;deki önceliklendirilmiş karşılığı
        </p>
      </div>

      <div className="grid gap-4 sm:gap-5 md:grid-cols-2">
        {/* Kritik Eksikler */}
        <div className="rounded-xl border border-rose-200/80 bg-rose-50/50 p-3.5 sm:p-4 dark:border-rose-500/20 dark:bg-rose-950/20">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-rose-800 dark:text-rose-300">
              Kritik Eksikler (Must-Have)
            </h4>
            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-700 dark:bg-rose-900/50 dark:text-rose-300">
              {keywordGaps.mustHave.length}
            </span>
          </div>
          {keywordGaps.mustHave.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {keywordGaps.mustHave.map((kw) => (
                <span
                  key={kw}
                  className="rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-zinc-900 dark:text-rose-300"
                >
                  {kw}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-rose-700/80 dark:text-rose-300/80">
              Kritik eksik tespit edilmedi.
            </p>
          )}
        </div>

        {/* Artı Sağlayacaklar */}
        <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-3.5 sm:p-4 dark:border-amber-500/20 dark:bg-amber-950/20">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-amber-800 dark:text-amber-300">
              Artı Sağlayacaklar (Nice-to-Have)
            </h4>
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-900/50 dark:text-amber-300">
              {keywordGaps.niceToHave.length}
            </span>
          </div>
          {keywordGaps.niceToHave.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {keywordGaps.niceToHave.map((kw) => (
                <span
                  key={kw}
                  className="rounded-lg border border-amber-200 bg-white px-2.5 py-1 text-xs font-medium text-amber-700 dark:border-amber-500/30 dark:bg-zinc-900 dark:text-amber-300"
                >
                  {kw}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-amber-700/80 dark:text-amber-300/80">
              Ek tercih sebebi eksiği yok.
            </p>
          )}
        </div>
      </div>

      {/* Eşleşen Teknik Terimler Şeridi */}
      <div className="mt-5 border-t border-zinc-100 pt-4 dark:border-zinc-800">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Eşleşen Teknik Terimler (Deterministik Sözlük)
          </h4>
          <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
            {matchedKeywords.length} eşleşme
          </span>
        </div>
        {matchedKeywords.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {matchedKeywords.map((kw) => (
              <span
                key={kw}
                className="rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800"
              >
                ✓ {kw}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            İlandaki teknik terimlerle deterministik sözlükte doğrudan eşleşme bulunamadı.
          </p>
        )}
      </div>
    </section>
  );
}
