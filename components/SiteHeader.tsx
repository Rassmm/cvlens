'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { getActiveTools } from '@/lib/toolsRegistry';

interface SiteHeaderProps {
  /** Üst çubuğun sağ tarafında gösterilecek ek eylem alanı (örn. Geçmiş butonu) */
  rightSlot?: ReactNode;
}

/** Tüm CVLens sayfalarında ortak kullanılan modüler üst gezinme çubuğu */
export function SiteHeader({ rightSlot }: SiteHeaderProps) {
  const pathname = usePathname();
  const activeTools = getActiveTools();

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/95 dark:border-zinc-800 dark:bg-zinc-950/95">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="group flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white shadow-sm transition-transform group-hover:scale-105">
              CL
            </div>
            <div>
              <span className="block text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                CVLens
              </span>
              <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">
                Kariyer &amp; ATS Platformu
              </span>
            </div>
          </Link>

          <nav
            aria-label="Ana gezinme"
            className="hidden items-center gap-1 rounded-xl border border-zinc-200/80 bg-zinc-50/80 p-1 md:flex dark:border-zinc-800 dark:bg-zinc-900/70"
          >
            <Link
              href="/"
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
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
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                      : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  <span>{tool.navLabel}</span>
                  {tool.id === 'interview-prep' && (
                    <span className="rounded-full bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold text-violet-800 dark:bg-violet-950 dark:text-violet-300">
                      Yeni
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {rightSlot}
          <div className="flex flex-wrap items-center gap-1 md:hidden">
            {activeTools.map((tool) => {
              const isActive = pathname === tool.href;
              return (
                <Link
                  key={tool.id}
                  href={tool.href}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    isActive
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-200'
                      : 'border-zinc-200 bg-white text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300'
                  }`}
                >
                  {tool.navLabel}
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </header>
  );
}
