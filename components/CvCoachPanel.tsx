'use client';

import { useState } from 'react';
import type { EditorSectionKey } from '@/components/CvTailorEditor';
import { extractPlaceholders } from '@/lib/cvTextSerializer';
import type { CoachTipPriority, CoachTipSection, CvCoachingTip, CvSkillBoost } from '@/types/builder';
import type { TailoredCvDocument } from '@/types/tailor';

interface CvCoachPanelProps {
  cv: TailoredCvDocument;
  coachSummary: string;
  coachingTips: CvCoachingTip[];
  skillBoosts: CvSkillBoost[];
  onAddSkillDetail: (skillDetail: string) => void;
  onJumpToSection: (section: EditorSectionKey) => void;
}

const PRIORITY_STYLE: Record<
  CoachTipPriority,
  { label: string; badge: string }
> = {
  high: {
    label: 'Yüksek Etki',
    badge:
      'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-800',
  },
  medium: {
    label: 'Önerilen',
    badge:
      'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800',
  },
  bonus: {
    label: 'Seni Öne Çıkarır',
    badge:
      'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800',
  },
};

const SECTION_LABELS: Record<CoachTipSection, string> = {
  summary: 'Özet',
  experience: 'Deneyim',
  projects: 'Projeler',
  skills: 'Yetenekler',
  education: 'Eğitim',
  general: 'Genel',
};

function mapTipSectionToEditorTab(section: CoachTipSection): EditorSectionKey {
  if (section === 'general') return 'summary';
  return section;
}

interface ReadinessItem {
  label: string;
  ok: boolean;
  points: number;
  maxPoints: number;
}

function evaluateCvReadiness(cv: TailoredCvDocument): {
  score: number;
  items: ReadinessItem[];
} {
  const hasContact =
    cv.contact.fullName.trim().length >= 2 &&
    Boolean(cv.contact.email.trim() || cv.contact.phone.trim());
  const summaryWords = cv.summary.trim().split(/\s+/).filter(Boolean).length;
  const hasSummary = summaryWords >= 15;
  const hasBodyItems =
    cv.experience.some((e) => e.bullets.some((b) => b.trim().length > 0)) ||
    cv.projects.some((p) => p.bullets.some((b) => b.trim().length > 0));
  const totalSkills = cv.skillCategories.reduce((sum, g) => sum + g.items.length, 0);
  const hasSkills = totalSkills >= 4;
  const hasEduOrLang =
    cv.education.length > 0 || (cv.languages ?? []).length > 0 || cv.certifications.length > 0;
  const placeholdersLeft = extractPlaceholders(cv).length;
  const allBullets = [
    ...cv.experience.flatMap((e) => e.bullets),
    ...cv.projects.flatMap((p) => p.bullets),
  ].filter((b) => b.trim().length > 0);
  const hasConcreteNumbers = allBullets.some((b) => /\d/.test(b));
  const impactOk = placeholdersLeft === 0 && (hasConcreteNumbers || allBullets.length === 0);

  const items: ReadinessItem[] = [
    { label: 'İletişim & Başlık', ok: hasContact, points: hasContact ? 15 : 5, maxPoints: 15 },
    { label: 'Profesyonel Özet', ok: hasSummary, points: hasSummary ? 20 : 8, maxPoints: 20 },
    { label: 'Deneyim / Proje Kanıtı', ok: hasBodyItems, points: hasBodyItems ? 25 : 0, maxPoints: 25 },
    { label: 'Yetenek Grupları', ok: hasSkills, points: hasSkills ? 15 : totalSkills > 0 ? 8 : 0, maxPoints: 15 },
    { label: 'Eğitim / Dil / Sertifika', ok: hasEduOrLang, points: hasEduOrLang ? 15 : 0, maxPoints: 15 },
    {
      label: placeholdersLeft > 0 ? `${placeholdersLeft} Yer Tutucu Bekliyor` : 'Metrik & Netlik',
      ok: impactOk,
      points: impactOk ? 10 : 4,
      maxPoints: 10,
    },
  ];

  const score = items.reduce((sum, item) => sum + item.points, 0);
  return { score, items };
}

/** AI koç değerlendirmesi, beceri öne çıkarma ve bölüm bazlı tiyo paneli */
export function CvCoachPanel({
  cv,
  coachSummary,
  coachingTips,
  skillBoosts,
  onAddSkillDetail,
  onJumpToSection,
}: CvCoachPanelProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(true);

  const readiness = evaluateCvReadiness(cv);
  const allSkillKeys = new Set(
    cv.skillCategories
      .flatMap((g) => g.items)
      .map((item) => item.trim().toLocaleLowerCase('tr-TR')),
  );

  async function handleCopySnippet(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Pano erişimi engellenirse sessizce geç
    }
  }

  return (
    <section className="rounded-2xl border border-sky-200/90 bg-white shadow-sm dark:border-sky-800/60 dark:bg-zinc-900">
      {/* Üst Koç Özeti ve Hazırlık Skoru */}
      <div className="flex flex-col gap-3 border-b border-zinc-200 px-4 py-3.5 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:gap-4 sm:px-5 sm:py-4 dark:border-zinc-800">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold text-sky-800 dark:bg-sky-950 dark:text-sky-300">
              AI CV Koçu &amp; Tiyolar
            </span>
            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              Hazırlık Puanı: <strong className="text-zinc-900 dark:text-zinc-100">{readiness.score} / 100</strong>
            </span>
          </div>
          <p className="break-words text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
            {coachSummary}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="min-h-[36px] self-start rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
        >
          {expanded ? 'Tiyoları Gizle' : `Tiyoları Göster (${coachingTips.length + skillBoosts.length})`}
        </button>
      </div>

      {/* Canlı Hazırlık Kontrol Çubuğu */}
      <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto border-b border-zinc-100 bg-zinc-50/70 px-4 py-2.5 sm:flex-wrap sm:px-5 dark:border-zinc-800/80 dark:bg-zinc-950/40">
        {readiness.items.map((item) => (
          <span
            key={item.label}
            className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${
              item.ok
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800'
                : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800'
            }`}
          >
            <span aria-hidden="true">{item.ok ? '✓' : '!'}</span>
            <span>{item.label}</span>
          </span>
        ))}
      </div>

      {expanded && (
        <div className="space-y-5 p-4 sm:p-5">
          {/* Beceri Öne Çıkarma Rehberi */}
          {skillBoosts.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Bu Becerilerde Şunları Belirtmen Seni Öne Çıkarır
              </h3>
              <div className="grid gap-3 md:grid-cols-2">
                {skillBoosts.map((boost) => (
                  <article
                    key={boost.skill}
                    className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5 dark:border-emerald-800/50 dark:bg-emerald-950/20"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-emerald-950 dark:text-emerald-200">
                        {boost.skill}
                      </p>
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:bg-emerald-900/70 dark:text-emerald-200">
                        Öne Çıkar
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                      {boost.whyItMatters}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {boost.whatToSpecify.map((detail) => {
                        const alreadyAdded = allSkillKeys.has(
                          detail.trim().toLocaleLowerCase('tr-TR'),
                        );
                        return (
                          <button
                            key={detail}
                            type="button"
                            disabled={alreadyAdded}
                            onClick={() => onAddSkillDetail(detail)}
                            className={`rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                              alreadyAdded
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                                : 'border border-dashed border-emerald-400 bg-white text-emerald-900 hover:bg-emerald-50 dark:border-emerald-700 dark:bg-zinc-900 dark:text-emerald-200'
                            }`}
                          >
                            {alreadyAdded ? `✓ ${detail}` : `+ Ekle: ${detail}`}
                          </button>
                        );
                      })}
                    </div>
                    {boost.sampleFraming && (
                      <p className="mt-2 rounded-lg bg-white/80 px-2.5 py-1.5 text-[11px] italic text-zinc-700 dark:bg-zinc-900/70 dark:text-zinc-300">
                        Örnek ifade: &ldquo;{boost.sampleFraming}&rdquo;
                      </p>
                    )}
                  </article>
                ))}
              </div>
            </div>
          )}

          {/* Bölüm Bazlı Tiyolar */}
          {coachingTips.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                CV’ni Güçlendirecek Koçluk Tiyoları ({coachingTips.length})
              </h3>
              <div className="space-y-2.5">
                {coachingTips.map((tip) => {
                  const pStyle = PRIORITY_STYLE[tip.priority] ?? PRIORITY_STYLE.medium;
                  return (
                    <article
                      key={tip.id}
                      className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/50"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${pStyle.badge}`}
                          >
                            {pStyle.label}
                          </span>
                          <span className="rounded-md bg-zinc-200/80 px-2 py-0.5 text-[10px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                            {SECTION_LABELS[tip.section] ?? 'Genel'}
                          </span>
                          <h4 className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                            {tip.title}
                          </h4>
                        </div>

                        <button
                          type="button"
                          onClick={() => onJumpToSection(mapTipSectionToEditorTab(tip.section))}
                          className="text-[11px] font-semibold text-sky-700 hover:underline dark:text-sky-400"
                        >
                          Editörde Git →
                        </button>
                      </div>

                      <p className="mt-1.5 break-words text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                        {tip.advice}
                      </p>

                      {tip.exampleSnippet && (
                        <div className="mt-2 flex flex-col items-start gap-2 rounded-lg border border-zinc-200/80 bg-white px-3 py-2 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-900">
                          <p className="min-w-0 flex-1 break-words text-[11px] text-zinc-700 dark:text-zinc-300">
                            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                              Örnek:
                            </span>{' '}
                            {tip.exampleSnippet}
                          </p>
                          <button
                            type="button"
                            onClick={() => handleCopySnippet(tip.id, tip.exampleSnippet)}
                            className="min-h-[34px] w-full shrink-0 rounded-md border border-zinc-200 px-2.5 py-1 text-center text-[11px] font-semibold text-zinc-700 hover:bg-zinc-100 sm:w-auto sm:text-[10px] dark:border-zinc-700 dark:text-zinc-300"
                          >
                            {copiedId === tip.id ? 'Kopyalandı ✓' : 'Örneği Kopyala'}
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
