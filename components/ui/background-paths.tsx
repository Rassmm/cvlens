import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface FloatingPathDef {
  key: string;
  d: string;
  width: number;
  opacity: number;
  duration: number;
  delay: string;
}

function buildPaths(position: number, count = 18): FloatingPathDef[] {
  return Array.from({ length: count }, (_, i) => {
    const step = i * 2;
    const duration = 22 + ((i * 5 + (position > 0 ? 3 : 11)) % 16);
    const delaySeconds = (i * 3.7 + (position > 0 ? 0 : 9.5)) % duration;

    return {
      key: `${position}-${i}`,
      d: `M-${380 - step * 5 * position} -${189 + step * 6}C-${
        380 - step * 5 * position
      } -${189 + step * 6} -${312 - step * 5 * position} ${216 - step * 6} ${
        152 - step * 5 * position
      } ${343 - step * 6}C${616 - step * 5 * position} ${470 - step * 6} ${
        684 - step * 5 * position
      } ${875 - step * 6} ${684 - step * 5 * position} ${875 - step * 6}`,
      width: 0.5 + step * 0.025,
      opacity: Number((0.05 + i * 0.01).toFixed(3)),
      duration,
      delay: `-${delaySeconds.toFixed(2)}s`,
    };
  });
}

function renderPathElements(paths: FloatingPathDef[]) {
  return paths.map((path) => (
    <path
      key={path.key}
      d={path.d}
      pathLength={1}
      stroke="currentColor"
      strokeWidth={path.width}
      strokeOpacity={path.opacity}
      className="cvlens-floating-path"
      style={{
        animationDuration: `${path.duration}s`,
        animationDelay: path.delay,
      }}
    />
  ));
}

/**
 * 21st.dev `kokonutd/background-paths` SVG akış çizgileri (tek yönlü).
 * Sıfır-JS saf CSS animasyonu ve deterministik negatif gecikme ile çalışır.
 */
export function FloatingPaths({
  position,
  className,
}: {
  position: number;
  className?: string;
}) {
  const paths = buildPaths(position);

  return (
    <div
      className={cn('pointer-events-none absolute inset-0', className)}
      style={{ contain: 'strict' }}
    >
      <svg
        className="h-full w-full text-slate-950 dark:text-white"
        viewBox="0 0 696 316"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <title>Background Paths</title>
        {renderPathElements(paths)}
      </svg>
    </div>
  );
}

/**
 * Çift yönlü akış eğrilerini tek bir izole SVG katmanında birleştirerek
 * tarayıcı compositor maliyetini en aza indiren arka plan sahnesi.
 */
export function FloatingPathsScene({ className }: { className?: string }) {
  const paths = [...buildPaths(1), ...buildPaths(-1)];

  return (
    <div
      className={cn('pointer-events-none absolute inset-0', className)}
      style={{ contain: 'strict' }}
    >
      <svg
        className="h-full w-full text-slate-950 dark:text-white"
        viewBox="0 0 696 316"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <title>Background Paths</title>
        {renderPathElements(paths)}
      </svg>
    </div>
  );
}

/** 21st.dev `BackgroundPaths` tam sahne kahraman bileşeni */
export function BackgroundPaths({
  title = 'Background Paths',
  ctaLabel = 'Discover Excellence',
  ctaHref,
}: {
  title?: string;
  ctaLabel?: string;
  ctaHref?: string;
}) {
  const words = title.split(' ');

  const buttonContent = (
    <>
      <span className="opacity-95 transition-opacity group-hover:opacity-100">
        {ctaLabel}
      </span>
      <span className="ml-3 opacity-75 transition-transform duration-300 group-hover:translate-x-1.5 group-hover:opacity-100">
        →
      </span>
    </>
  );

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-white dark:bg-zinc-950">
      <FloatingPathsScene />

      <div className="container relative z-10 mx-auto px-4 text-center md:px-6">
        <div className="mx-auto max-w-4xl">
          <h1 className="mb-8 py-1 text-5xl font-bold leading-[1.12] tracking-tighter sm:text-7xl md:text-8xl">
            {words.map((word, wordIndex) => (
              <span key={wordIndex} className="mr-4 inline-block last:mr-0">
                <span className="inline-block bg-gradient-to-r from-zinc-900 to-zinc-700/90 bg-clip-text text-transparent dark:from-white dark:to-white/80">
                  {word}
                </span>
              </span>
            ))}
          </h1>

          <div className="group relative inline-block">
            {ctaHref ? (
              <Button
                asChild
                className="h-auto rounded-2xl bg-zinc-900 px-8 py-6 text-lg font-semibold text-white shadow-md transition-all duration-200 group-hover:-translate-y-0.5 hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-100"
              >
                <Link href={ctaHref}>{buttonContent}</Link>
              </Button>
            ) : (
              <Button className="h-auto rounded-2xl bg-zinc-900 px-8 py-6 text-lg font-semibold text-white shadow-md transition-all duration-200 group-hover:-translate-y-0.5 hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-100">
                {buttonContent}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
