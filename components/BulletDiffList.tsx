'use client';

import { useState } from 'react';
import type { BulletRewrite } from '@/types/analysis';

interface BulletDiffListProps {
  rewrites: BulletRewrite[];
}

/** Diff görünümlü ve tek tıkla kopyalanabilir CV madde iyileştirme kartları */
export function BulletDiffList({ rewrites }: BulletDiffListProps) {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  async function handleCopy(text: string, index: number) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIndex(index);
      window.setTimeout(() => {
        setCopiedIndex((current) => (current === index ? null : current));
      }, 2000);
    } catch {
      // Pano izni yoksa sessizce yoksay
    }
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-4 sm:mb-5">
        <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
          Madde İyileştirme Önerileri (Diff Görünümü)
        </h3>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Zayıf veya metriksiz maddeler için aksiyon ve ölçülebilir etki odaklı yeniden yazımlar
        </p>
      </div>

      {rewrites.length === 0 ? (
        <p className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-zinc-400">
          Bu CV için ek madde yeniden yazımı önerilmedi.
        </p>
      ) : (
        <div className="space-y-4">
          {rewrites.map((item, idx) => {
            const copied = copiedIndex === idx;
            return (
              <article
                key={`${idx}-${item.original.slice(0, 24)}`}
                className="overflow-hidden break-words rounded-xl border border-zinc-200 dark:border-zinc-800"
              >
                <div className="grid md:grid-cols-2">
                  {/* Mevcut Hali */}
                  <div className="border-b border-zinc-200 bg-rose-50/60 p-3.5 sm:p-4 md:border-r md:border-b-0 dark:border-zinc-800 dark:bg-rose-950/20">
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
                      <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-rose-200/80 font-mono text-[11px] dark:bg-rose-900/60">
                        -
                      </span>
                      Mevcut Hali
                    </div>
                    <p className="text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
                      {item.original}
                    </p>
                  </div>

                  {/* Önerilen Hali */}
                  <div className="bg-emerald-50/60 p-3.5 sm:p-4 dark:bg-emerald-950/20">
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-emerald-200/80 font-mono text-[11px] dark:bg-emerald-900/60">
                          +
                        </span>
                        Metrik Odaklı Önerilen Hali
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(item.improved, idx)}
                        className="min-h-[34px] shrink-0 rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-xs font-medium text-emerald-700 transition-colors hover:bg-emerald-50 dark:border-emerald-700 dark:bg-zinc-900 dark:text-emerald-300 dark:hover:bg-emerald-950"
                      >
                        {copied ? 'Kopyalandı ✓' : 'Kopyala'}
                      </button>
                    </div>
                    <p className="text-sm leading-relaxed text-zinc-900 dark:text-zinc-100">
                      {item.improved}
                    </p>
                  </div>
                </div>

                {/* Neden şeridi */}
                <div className="border-t border-zinc-200 bg-zinc-50 px-4 py-2.5 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950/50 dark:text-zinc-400">
                  <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                    Neden:{' '}
                  </span>
                  {item.reason}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
