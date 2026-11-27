'use client';

import type { AnalysisRecord } from '@/types/analysis';

interface HistoryPanelProps {
  records: AnalysisRecord[];
  loading: boolean;
  configured: boolean;
  activeId?: string;
  onSelect: (record: AnalysisRecord) => void;
  onRefresh: () => void;
}

/** Skor değerine göre küçük rozet renk sınıfı döndürür */
function getBadgeClass(score: number): string {
  if (score >= 75) {
    return 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800';
  }
  if (score >= 50) {
    return 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800';
  }
  return 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-800';
}

function formatDateTr(iso: string): string {
  try {
    return new Intl.DateTimeFormat('tr-TR', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

/** Supabase `analyses` tablosundan okunan geçmiş analiz kayıtları paneli */
export function HistoryPanel({
  records,
  loading,
  configured,
  activeId,
  onSelect,
  onRefresh,
}: HistoryPanelProps) {
  return (
    <section
      id="history-panel"
      className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Geçmiş Analizler
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Supabase üzerinde saklanan son analiz kayıtları (tıklayarak raporu açabilirsiniz)
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="min-h-[36px] shrink-0 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
        >
          {loading ? 'Yükleniyor...' : 'Yenile'}
        </button>
      </div>

      {!configured ? (
        <p className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-zinc-400">
          Supabase ortam değişkenleri henüz yapılandırılmamış; analiz geçmişi kaydı şu an pasif.
        </p>
      ) : loading && records.length === 0 ? (
        <p className="py-4 text-xs text-zinc-500 dark:text-zinc-400">
          Geçmiş kayıtlar yükleniyor...
        </p>
      ) : records.length === 0 ? (
        <p className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-zinc-400">
          Henüz kaydedilmiş bir analiz yok. İlk CV analizini yukarıdan başlatabilirsiniz.
        </p>
      ) : (
        <div className="divide-y divide-zinc-100 overflow-hidden rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {records.map((record) => {
            const isActive = activeId === record.id;
            return (
              <button
                key={record.id}
                type="button"
                onClick={() => onSelect(record)}
                className={`flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors ${
                  isActive
                    ? 'bg-indigo-50/70 dark:bg-indigo-950/30'
                    : 'bg-white hover:bg-zinc-50 dark:bg-zinc-900 dark:hover:bg-zinc-800/60'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    {record.job_title || 'Adsız İş İlanı'}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    {formatDateTr(record.created_at)} ·{' '}
                    {record.result?.meta?.model ?? 'gemini-flash'}
                  </p>
                </div>

                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${getBadgeClass(
                    record.total_score,
                  )}`}
                >
                  {record.total_score} / 100
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
