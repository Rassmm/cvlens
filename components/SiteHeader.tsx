'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { getActiveTools } from '@/lib/toolsRegistry';

interface SiteHeaderProps {
  /** Üst çubuğun sağ tarafında gösterilecek ek eylem alanı (örn. Geçmiş butonu) */
  rightSlot?: ReactNode;
}

/** Tüm CVLens sayfalarında ortak kullanılan mobil çekmeceli modüler üst gezinme çubuğu */
export function SiteHeader({ rightSlot }: SiteHeaderProps) {
  const pathname = usePathname();
  const activeTools = getActiveTools();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200/80 bg-white/95 backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-950/95">
      <div className="mx-auto flex min-h-[56px] max-w-7xl items-center justify-between gap-2 px-3.5 py-2.5 sm:min-h-[60px] sm:px-6">
        <div className="flex min-w-0 items-center gap-4 lg:gap-6">
          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="group flex shrink-0 items-center gap-2.5 sm:gap-3"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-xs font-bold text-white shadow-sm transition-transform group-hover:scale-105 sm:h-9 sm:w-9 sm:text-sm">
              CL
            </div>
            <div className="min-w-0">
              <span className="block text-sm font-bold tracking-tight text-zinc-900 sm:text-base dark:text-zinc-50">
                CVLens
              </span>
              <span className="hidden text-[11px] text-zinc-500 sm:block dark:text-zinc-400">
                Kariyer &amp; ATS Platformu
              </span>
            </div>
          </Link>

          <nav
            aria-label="Ana gezinme"
            className="hidden items-center gap-1 rounded-xl border border-zinc-200/80 bg-zinc-50/80 p-1 lg:flex dark:border-zinc-800 dark:bg-zinc-900/70"
          >
            <Link
              href="/"
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                pathname === '/'
                  ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              Ana Sayfa
            </Link>
            {activeTools.map((tool) => {
              const isActive = pathname === tool.href;
              return (
                <Link
                  key={tool.id}
                  href={tool.href}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                      : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  <span>{tool.navLabel}</span>
                  {tool.id === 'create' && (
                    <span className="rounded-full bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800 dark:bg-sky-950 dark:text-sky-300">
                      Yeni
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {rightSlot}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-site-nav"
            aria-label={mobileMenuOpen ? 'Gezinme menüsünü kapat' : 'Gezinme menüsünü aç'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-700 transition-colors hover:bg-zinc-100 lg:hidden dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            {mobileMenuOpen ? (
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
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            ) : (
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
                <line x1="4" y1="6" x2="20" y2="6" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <line x1="4" y1="18" x2="20" y2="18" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Mobil Gezinme Çekmecesi */}
      {mobileMenuOpen && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-x-0 bottom-0 top-[57px] z-30 bg-zinc-950/40 backdrop-blur-[1px] lg:hidden"
          />
          <nav
            id="mobile-site-nav"
            aria-label="Mobil gezinme"
            className="fixed inset-x-0 top-[57px] z-40 max-h-[calc(100dvh-57px)] overflow-y-auto border-b border-zinc-200 bg-white px-4 py-3 shadow-xl lg:hidden dark:border-zinc-800 dark:bg-zinc-950"
          >
            <div className="space-y-1.5 pb-safe">
              <Link
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className={`flex min-h-[44px] items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                  pathname === '/'
                    ? 'bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-200 dark:ring-indigo-800'
                    : 'text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-900'
                }`}
              >
                <span>Ana Sayfa</span>
                <span className="text-xs text-zinc-400">Ürün Merkezi</span>
              </Link>

              {activeTools.map((tool) => {
                const isActive = pathname === tool.href;
                return (
                  <Link
                    key={`mobile-${tool.id}`}
                    href={tool.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex min-h-[44px] items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                      isActive
                        ? 'bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-200 dark:ring-indigo-800'
                        : 'text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-900'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span>{tool.navLabel}</span>
                      {tool.id === 'create' && (
                        <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-800 dark:bg-sky-950 dark:text-sky-300">
                          Yeni
                        </span>
                      )}
                    </span>
                    <span className="text-xs font-normal text-zinc-500 dark:text-zinc-400">
                      {tool.badge}
                    </span>
                  </Link>
                );
              })}
            </div>
          </nav>
        </>
      )}
    </header>
  );
}
