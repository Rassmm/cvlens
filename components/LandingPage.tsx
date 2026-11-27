import Link from 'next/link';
import { SiteHeader } from '@/components/SiteHeader';
import { FloatingPathsScene } from '@/components/ui/background-paths';
import { Button } from '@/components/ui/button';
import { CVLENS_TOOLS, type CvLensToolAccent, type CvLensToolItem } from '@/lib/toolsRegistry';

const ACCENT_STYLES: Record<
  CvLensToolAccent,
  {
    badge: string;
    iconBg: string;
    cta: string;
    ring: string;
    stepNum: string;
  }
> = {
  sky: {
    badge:
      'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:ring-sky-800',
    iconBg: 'bg-sky-600 text-white',
    cta: 'bg-sky-600 text-white hover:bg-sky-700',
    ring: 'hover:border-sky-300 dark:hover:border-sky-700',
    stepNum: 'text-sky-600/30 dark:text-sky-400/25',
  },
  indigo: {
    badge:
      'bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-800',
    iconBg: 'bg-indigo-600 text-white',
    cta: 'bg-indigo-600 text-white hover:bg-indigo-700',
    ring: 'hover:border-indigo-300 dark:hover:border-indigo-700',
    stepNum: 'text-indigo-600/30 dark:text-indigo-400/25',
  },
  emerald: {
    badge:
      'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800',
    iconBg: 'bg-emerald-600 text-white',
    cta: 'bg-emerald-600 text-white hover:bg-emerald-700',
    ring: 'hover:border-emerald-300 dark:hover:border-emerald-700',
    stepNum: 'text-emerald-600/30 dark:text-emerald-400/25',
  },
  amber: {
    badge:
      'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800',
    iconBg: 'bg-amber-600 text-white',
    cta: 'bg-amber-600 text-white hover:bg-amber-700',
    ring: 'hover:border-amber-300 dark:hover:border-amber-700',
    stepNum: 'text-amber-600/30 dark:text-amber-400/25',
  },
  violet: {
    badge:
      'bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:ring-violet-800',
    iconBg: 'bg-violet-600 text-white',
    cta: 'bg-violet-600 text-white hover:bg-violet-700',
    ring: 'hover:border-violet-300 dark:hover:border-violet-700',
    stepNum: 'text-violet-600/30 dark:text-violet-400/25',
  },
};

function ToolCardIcon({ id }: { id: string }) {
  if (id === 'create') {
    return (
      <svg
        className="h-5 w-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="12" y1="18" x2="12" y2="12" />
        <line x1="9" y1="15" x2="15" y2="15" />
      </svg>
    );
  }
  if (id === 'analyze') {
    return (
      <svg
        className="h-5 w-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M3 3v18h18" />
        <path d="m19 9-5 5-4-4-3 3" />
      </svg>
    );
  }
  if (id === 'tailor') {
    return (
      <svg
        className="h-5 w-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
      </svg>
    );
  }
  if (id === 'cover-letter') {
    return (
      <svg
        className="h-5 w-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
      </svg>
    );
  }
  return (
    <svg
      className="h-5 w-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}

function ToolModuleCard({
  tool,
  index,
}: {
  tool: CvLensToolItem;
  index: number;
}) {
  const styles = ACCENT_STYLES[tool.accent];
  const isComingSoon = tool.status === 'coming_soon';
  const orderLabel = String(index + 1).padStart(2, '0');

  return (
    <article
      className={`flex flex-col justify-between rounded-2xl border p-6 transition-all duration-200 ${
        isComingSoon
          ? 'border-dashed border-zinc-300 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-900/40'
          : `border-zinc-200 bg-white shadow-sm hover:-translate-y-0.5 hover:shadow-md ${styles.ring} dark:border-zinc-800 dark:bg-zinc-900`
      }`}
    >
      <div>
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl ${styles.iconBg}`}
            >
              <ToolCardIcon id={tool.id} />
            </div>
            <span className={`font-mono text-xl font-black tracking-tight ${styles.stepNum}`}>
              {orderLabel}
            </span>
          </div>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${styles.badge}`}
          >
            {tool.badge}
          </span>
        </div>

        <h3 className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          {tool.title}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
          {tool.description}
        </p>

        <ul className="mt-4 space-y-2 border-t border-zinc-100 pt-4 dark:border-zinc-800">
          {tool.highlights.map((item) => (
            <li
              key={item}
              className="flex items-start gap-2 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300"
            >
              <span
                className={`mt-0.5 font-bold ${
                  isComingSoon
                    ? 'text-zinc-400 dark:text-zinc-500'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
                aria-hidden="true"
              >
                {isComingSoon ? '•' : '✓'}
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-6 pt-2">
        {isComingSoon ? (
          <span
            aria-disabled="true"
            className="inline-flex w-full items-center justify-center rounded-xl bg-zinc-100 px-4 py-2.5 text-xs font-semibold text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
          >
            {tool.ctaLabel}
          </span>
        ) : (
          <Link
            href={tool.href}
            className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold shadow-xs transition-colors ${styles.cta}`}
          >
            <span>{tool.ctaLabel}</span>
            <span aria-hidden="true">→</span>
          </Link>
        )}
      </div>
    </article>
  );
}

/** CVLens 21st.dev BackgroundPaths destekli Modüler Landing Page & Ürün Merkezi */
export function LandingPage() {
  const activeTools = CVLENS_TOOLS.filter((tool) => tool.status === 'active');
  const upcomingTools = CVLENS_TOOLS.filter((tool) => tool.status === 'coming_soon');

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50">
      <SiteHeader />

      {/* Hero Bölümü — Sıfır-JS İzole FloatingPathsScene Arka Planı */}
      <section className="relative overflow-hidden border-b border-zinc-200/80 bg-white dark:border-zinc-800 dark:bg-zinc-950">
        <FloatingPathsScene className="opacity-90" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/60 via-white/25 to-white/85 dark:from-zinc-950/65 dark:via-zinc-950/25 dark:to-zinc-950/90"
        />

        <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-8 px-4 py-10 sm:gap-10 sm:px-6 sm:py-14 lg:grid-cols-12 lg:py-20">
          <div className="min-w-0 space-y-5 sm:space-y-6 lg:col-span-7">
            <Link
              href="/create"
              className="group inline-flex max-w-full items-center gap-2 rounded-full border border-sky-200/90 bg-sky-50/95 px-3 py-1.5 text-[11px] font-semibold text-sky-800 shadow-xs transition-colors hover:border-sky-300 hover:bg-sky-100/90 sm:px-3.5 sm:text-xs dark:border-sky-800/80 dark:bg-zinc-900 dark:text-sky-300 dark:hover:border-sky-700"
            >
              <span className="h-2 w-2 shrink-0 rounded-full bg-sky-500" />
              <span className="truncate sm:whitespace-normal">
                Yeni Modül · Sıfırdan AI CV Oluşturucu &amp; Koç Yayında
              </span>
              <span
                aria-hidden="true"
                className="shrink-0 transition-transform group-hover:translate-x-0.5"
              >
                →
              </span>
            </Link>

            <h1 className="py-0.5 text-3xl font-extrabold tracking-tight text-zinc-900 sm:py-1 sm:text-5xl sm:leading-[1.12] dark:text-zinc-50">
              CV&apos;nizi sıfırdan{' '}
              <span className="inline-block bg-gradient-to-r from-sky-600 via-indigo-600 to-emerald-600 bg-clip-text py-0.5 text-transparent sm:py-1 dark:from-sky-400 dark:via-indigo-400 dark:to-emerald-400">
                oluşturun, ölçün
              </span>{' '}
              ve mülakata hazırlanın.
            </h1>

            <p className="max-w-2xl text-sm leading-relaxed text-zinc-600 sm:text-lg dark:text-zinc-300">
              CVLens; ham bilgilerinizden koçluk tiyolarıyla sıfırdan CV oluşturur, deterministik
              ATS kuralları ve Gemini ile ilan uyumunu puanlar, ön yazı üretir ve teknik mülakat
              simülasyonuyla cevaplarınızı değerlendirir.
            </p>

            <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
              <Button
                asChild
                className="group h-auto min-h-[46px] w-full justify-center rounded-xl bg-zinc-900 px-6 py-3.5 text-sm font-semibold text-white shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:bg-zinc-800 sm:w-auto dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-100"
              >
                <Link href="/create">
                  <span>Sıfırdan CV Oluştur</span>
                  <span
                    aria-hidden="true"
                    className="ml-1 opacity-80 transition-transform duration-200 group-hover:translate-x-1 group-hover:opacity-100"
                  >
                    →
                  </span>
                </Link>
              </Button>

              <div className="grid grid-cols-2 gap-2.5 sm:flex sm:w-auto sm:items-center sm:gap-3">
                <Link
                  href="/analyze"
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-indigo-300 bg-indigo-50 px-3 py-2.5 text-center text-xs font-semibold text-indigo-800 transition-colors hover:bg-indigo-100 sm:px-4 sm:py-3 sm:text-sm dark:border-indigo-700/70 dark:bg-indigo-950/80 dark:text-indigo-200 dark:hover:bg-indigo-900/80"
                >
                  <span>Hibrit CV Analizi</span>
                </Link>

                <Link
                  href="/interview-prep"
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-violet-300 bg-violet-50 px-3 py-2.5 text-center text-xs font-semibold text-violet-800 transition-colors hover:bg-violet-100 sm:px-4 sm:py-3 sm:text-sm dark:border-violet-700/70 dark:bg-violet-950/80 dark:text-violet-200 dark:hover:bg-violet-900/80"
                >
                  <span>Mülakat Simülatörü</span>
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-2 pt-2 text-[11px] font-medium text-zinc-600 sm:flex sm:flex-wrap sm:gap-x-5 sm:text-xs dark:text-zinc-400">
              <span>✓ %40 Kural + %60 AI Şeffaf Skor</span>
              <span>✓ [%X] Sıfır Halüsinasyon</span>
              <span>✓ Canlı Mülakat Puanlama</span>
              <span>✓ Vektörel Türkçe A4 PDF</span>
            </div>
          </div>

          {/* Sağ Ürün Önizleme Kartı */}
          <div className="min-w-0 lg:col-span-5">
            <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-lg sm:p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200/80 pb-3 dark:border-zinc-800">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 sm:text-xs dark:text-zinc-400">
                    Canlı Kariyer Akışı Etkisi
                  </p>
                  <p className="truncate text-sm font-bold text-zinc-900 dark:text-zinc-100">
                    Senior Full-Stack Engineer
                  </p>
                </div>
                <span className="shrink-0 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800">
                  +32 ATS Puanı
                </span>
              </div>

              {/* Skor karşılaştırma çubukları */}
              <div className="space-y-3 rounded-xl border border-zinc-200/80 bg-zinc-50/80 p-4 dark:border-zinc-800 dark:bg-zinc-950/70">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-500 dark:text-zinc-400">
                    Önceki Deterministik Skor
                  </span>
                  <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                    54 / 100
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-zinc-200/70 dark:bg-zinc-800">
                  <div className="h-full w-[54%] rounded-full bg-amber-500" />
                </div>

                <div className="flex items-center justify-between pt-1 text-xs">
                  <span className="font-medium text-emerald-700 dark:text-emerald-300">
                    Uyarlanmış ATS Skoru
                  </span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-300">
                    86 / 100
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-zinc-200/70 dark:bg-zinc-800">
                  <div className="h-full w-[86%] rounded-full bg-emerald-500" />
                </div>
              </div>

              {/* Eksik yetkinlik, yer tutucu ve mülakat simülasyonu önizlemesi */}
              <div className="mt-4 space-y-2.5 text-xs">
                <div className="rounded-xl border border-zinc-200/80 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-950/70">
                  <p className="mb-1.5 font-semibold text-zinc-700 dark:text-zinc-300">
                    Onaylanan Eksik Yetkinlikler
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800">
                      ✓ Redis (Eklendi)
                    </span>
                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800">
                      ✓ GraphQL (Eklendi)
                    </span>
                    <span className="rounded-md border border-dashed border-zinc-300 px-2 py-0.5 text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
                      + Kubernetes
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/20 dark:text-amber-200">
                  <p className="font-semibold">Akıllı Metrik Yer Tutucu</p>
                  <p className="mt-1 text-[11px] leading-relaxed">
                    &ldquo;API önbellekleme mimarisini kurgulayarak sorgu yanıt süresini{' '}
                    <span className="rounded bg-amber-200/80 px-1 font-mono font-semibold text-amber-950 dark:bg-amber-900 dark:text-amber-100">
                      [%X]
                    </span>{' '}
                    iyileştirdim.&rdquo;
                  </p>
                </div>

                <div className="rounded-xl border border-violet-200 bg-violet-50/75 p-3 text-violet-950 dark:border-violet-500/30 dark:bg-violet-950/25 dark:text-violet-200">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold">
                      Canlı Mülakat Simülatörü · Sistem Tasarımı &amp; Boşluk Savunması
                    </p>
                  </div>
                  <p className="mt-1 text-[11px] font-medium text-violet-700 dark:text-violet-300">
                    AI Cevap Puanı: 88/100 · STAR Uyumlu · Takip Sorusu Hazır
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-7xl space-y-12 px-4 py-10 sm:space-y-16 sm:px-6 sm:py-14">
        {/* Araç Merkezi Grid'i */}
        <section id="tools" className="space-y-6 sm:space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-zinc-900 sm:text-2xl dark:text-zinc-50">
                CVLens Araç Merkezi
              </h2>
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                Analizden CV uyarlamaya, ön yazıdan canlı teknik mülakat provasına kadar tüm
                modüller tek merkezde.
              </p>
            </div>
            <span className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              {activeTools.length} Aktif Modül
              {upcomingTools.length > 0 ? ` · ${upcomingTools.length} Yakında` : ''}
            </span>
          </div>

          <div className="grid gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
            {activeTools.map((tool, idx) => (
              <ToolModuleCard key={tool.id} tool={tool} index={idx} />
            ))}
          </div>

          {upcomingTools.length > 0 && (
            <div className="space-y-4 pt-2">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Yakında Eklenecek Modüller
              </h3>
              <div className="grid gap-6 md:grid-cols-2">
                {upcomingTools.map((tool, idx) => (
                  <ToolModuleCard
                    key={tool.id}
                    tool={tool}
                    index={activeTools.length + idx}
                  />
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 5 Adımda Uçtan Uca Kariyer Akışı */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-8 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-5 sm:mb-6">
            <h2 className="text-lg font-bold tracking-tight text-zinc-900 sm:text-xl dark:text-zinc-50">
              5 Adımda Sıfırdan Mülakata Tam Hazırlık
            </h2>
            <p className="mt-1 text-xs text-zinc-600 sm:text-sm dark:text-zinc-400">
              Oturum aktarımı sayesinde CV ve iş ilanını tekrar yüklemeden tüm modüller arasında
              kesintisiz geçiş yapın
            </p>
          </div>

          <div className="grid gap-3.5 sm:gap-5 md:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-xl border border-zinc-100 bg-zinc-50/70 p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-950/50">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-sky-600 text-xs font-bold text-white">
                1
              </span>
              <h3 className="mt-3 text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Sıfırdan CV Oluştur
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                Ham bilgilerinizi girin; AI cümlelerinizi profesyonelleştirsin, bölüm ve beceri
                tiyoları sunsun.
              </p>
            </div>

            <div className="rounded-xl border border-zinc-100 bg-zinc-50/70 p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-950/50">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
                2
              </span>
              <h3 className="mt-3 text-sm font-bold text-zinc-900 dark:text-zinc-100">
                PDF Yükle &amp; Analiz Et
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                Özgeçmişinizi ve hedef ilanı yükleyin. %40 kural tabanlı ATS skoru ile %60
                Gemini değerlendirmesi anında çıkarılır.
              </p>
            </div>

            <div className="rounded-xl border border-zinc-100 bg-zinc-50/70 p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-950/50">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-xs font-bold text-white">
                3
              </span>
              <h3 className="mt-3 text-sm font-bold text-zinc-900 dark:text-zinc-100">
                İlana Göre CV Uyarla
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                Onayladığınız eksikleri ekleyin, <code className="font-mono">[%X]</code>{' '}
                yer tutucularını gerçek sayılarla doldurup Türkçe A4 PDF indirin.
              </p>
            </div>

            <div className="rounded-xl border border-zinc-100 bg-zinc-50/70 p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-950/50">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-amber-600 text-xs font-bold text-white">
                4
              </span>
              <h3 className="mt-3 text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Kanıt Odaklı Ön Yazı
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                CV başarılarınızı ilandaki problemlere bağlayan klişesiz, seçilebilir tonda ön
                yazı taslağınızı oluşturun.
              </p>
            </div>

            <div className="rounded-xl border border-zinc-100 bg-zinc-50/70 p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-950/50">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-violet-600 text-xs font-bold text-white">
                5
              </span>
              <h3 className="mt-3 text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Mülakatı Simüle Et
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                Rolünüze ve boşluk alanlarınıza özel soruları cevaplayın, AI mülakatçıdan puan,
                eksik nokta ve takip sorusu geri bildirimi alın.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-200 bg-white py-6 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mx-auto flex max-w-7xl flex-col items-start gap-3 px-4 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 dark:text-zinc-400">
          <p>CVLens — Deterministik Kurallar (%40) + Gemini Structured Output (%60)</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {activeTools.map((tool) => (
              <Link
                key={`footer-${tool.id}`}
                href={tool.href}
                className="hover:text-zinc-900 dark:hover:text-zinc-100"
              >
                {tool.navLabel}
              </Link>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
