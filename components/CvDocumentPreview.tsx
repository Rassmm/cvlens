'use client';

import type { ReactNode } from 'react';
import type { CvDocumentLanguage, CvTemplateId, TailoredCvDocument } from '@/types/tailor';

interface CvDocumentPreviewProps {
  doc: TailoredCvDocument;
  template?: CvTemplateId;
}

const HEADINGS_BY_LANG: Record<
  CvDocumentLanguage,
  {
    summary: string;
    experience: string;
    projects: string;
    skills: string;
    education: string;
    languages: string;
    certifications: string;
  }
> = {
  tr: {
    summary: 'ÖZET',
    experience: 'DENEYİM',
    projects: 'PROJELER',
    skills: 'YETENEKLER',
    education: 'EĞİTİM',
    languages: 'YABANCI DİLLER',
    certifications: 'SERTİFİKALAR',
  },
  en: {
    summary: 'SUMMARY',
    experience: 'EXPERIENCE',
    projects: 'PROJECTS',
    skills: 'SKILLS',
    education: 'EDUCATION',
    languages: 'LANGUAGES',
    certifications: 'CERTIFICATIONS',
  },
};

const PLACEHOLDER_SPLIT_REGEX = /(\[[^\[\]\n]{1,40}\])/g;
const PLACEHOLDER_EXACT_REGEX = /^\[[^\[\]\n]{1,40}\]$/;

/** Metin içindeki `[%X]` benzeri yer tutucuları kehribar rozet olarak vurgular */
function renderWithPlaceholders(text: string): ReactNode {
  const parts = text.split(PLACEHOLDER_SPLIT_REGEX);
  return parts.map((part, idx) => {
    if (PLACEHOLDER_EXACT_REGEX.test(part)) {
      return (
        <mark
          key={`${idx}-${part}`}
          className="mx-0.5 rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px] font-semibold text-amber-900 ring-1 ring-amber-300"
        >
          {part}
        </mark>
      );
    }
    return <span key={`${idx}-${part.slice(0, 8)}`}>{part}</span>;
  });
}

/** Tek sütunlu, beyaz A4 ATS özgeçmiş canlı önizlemesi */
export function CvDocumentPreview({ doc, template = 'classic' }: CvDocumentPreviewProps) {
  const headings = HEADINGS_BY_LANG[doc.language] ?? HEADINGS_BY_LANG.tr;
  const isModern = template === 'modern';

  const contactItems = [
    doc.contact.email,
    doc.contact.phone,
    doc.contact.location,
    doc.contact.linkedin,
    doc.contact.github,
    doc.contact.website,
  ]
    .map((item) => item.trim())
    .filter(Boolean);

  const visibleSkills = doc.skillCategories
    .map((group) => ({
      category: group.category.trim(),
      items: group.items.map((item) => item.trim()).filter(Boolean),
    }))
    .filter((group) => group.items.length > 0);

  const visibleLanguages = (doc.languages ?? [])
    .map((item) => ({
      language: item.language.trim(),
      level: item.level.trim(),
    }))
    .filter((item) => item.language.length > 0);

  const visibleCerts = doc.certifications.map((c) => c.trim()).filter(Boolean);

  const sectionHeadingClass = isModern
    ? 'border-b border-indigo-200 pb-1 text-xs font-bold tracking-wider text-indigo-950'
    : 'border-b border-zinc-300 pb-1 text-xs font-bold tracking-wider text-zinc-900';

  return (
    <div className="rounded-2xl border border-zinc-200 bg-zinc-100/80 p-2.5 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900/70">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-1 sm:mb-3">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 sm:text-xs dark:text-zinc-400">
          Canlı A4 ATS Önizleme
        </span>
        <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-zinc-600 ring-1 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700">
          {isModern ? 'Modern' : 'Klasik'} · {doc.language.toUpperCase()}
        </span>
      </div>

      {/* Gerçek beyaz kağıt yüzeyi (karanlık modda dahi PDF çıktısını doğru yansıtır) */}
      <article className="mx-auto max-w-[760px] overflow-hidden break-words rounded-lg bg-white p-4 text-[12.5px] leading-relaxed text-zinc-900 shadow-md ring-1 ring-zinc-200 sm:p-8 sm:text-[13px]">
        {/* Başlık ve İletişim */}
        <header
          className={
            isModern
              ? 'border-b-2 border-indigo-800 border-l-4 border-l-indigo-600 pl-3.5 pb-3'
              : 'border-b-2 border-zinc-900 pb-3'
          }
        >
          <h2
            className={`text-lg font-bold tracking-tight sm:text-xl ${
              isModern ? 'text-indigo-950' : 'text-zinc-900'
            }`}
          >
            {doc.contact.fullName.trim() || 'Ad Soyad'}
          </h2>
          {doc.contact.headline.trim() && (
            <p
              className={`mt-0.5 text-xs font-semibold sm:text-sm ${
                isModern ? 'text-indigo-700' : 'text-zinc-700'
              }`}
            >
              {doc.contact.headline.trim()}
            </p>
          )}
          {contactItems.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-x-2 gap-y-1 text-[11px] text-zinc-600 sm:gap-x-2.5 sm:text-xs">
              {contactItems.map((item, idx) => (
                <span key={`${idx}-${item}`} className="inline-flex max-w-full items-center gap-1.5 break-all sm:gap-2">
                  {idx > 0 && <span aria-hidden="true">·</span>}
                  <span>{item}</span>
                </span>
              ))}
            </div>
          )}
        </header>

        {/* Özet */}
        {doc.summary.trim() && (
          <section className="mt-4">
            <h3 className={sectionHeadingClass}>
              {headings.summary}
            </h3>
            <p className="mt-2 text-zinc-800">{renderWithPlaceholders(doc.summary.trim())}</p>
          </section>
        )}

        {/* Deneyim */}
        {doc.experience.length > 0 && (
          <section className="mt-4">
            <h3 className={sectionHeadingClass}>
              {headings.experience}
            </h3>
            <div className="mt-2.5 space-y-3">
              {doc.experience.map((item, idx) => {
                const title = [item.role.trim(), item.company.trim()]
                  .filter(Boolean)
                  .join(' — ');
                const meta = [item.period.trim(), item.location.trim()]
                  .filter(Boolean)
                  .join(' · ');
                const bullets = item.bullets.map((b) => b.trim()).filter(Boolean);
                return (
                  <div key={`${idx}-${item.company}-${item.role}`}>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-bold text-zinc-900">{title || 'Pozisyon'}</p>
                      {meta && <p className="text-xs text-zinc-600">{meta}</p>}
                    </div>
                    {bullets.length > 0 && (
                      <ul className="mt-1 list-disc space-y-1 pl-5 text-zinc-800">
                        {bullets.map((bullet, bIdx) => (
                          <li key={`${bIdx}-${bullet.slice(0, 16)}`}>
                            {renderWithPlaceholders(bullet)}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Projeler */}
        {doc.projects.length > 0 && (
          <section className="mt-4">
            <h3 className={sectionHeadingClass}>
              {headings.projects}
            </h3>
            <div className="mt-2.5 space-y-3">
              {doc.projects.map((proj, idx) => {
                const bullets = proj.bullets.map((b) => b.trim()).filter(Boolean);
                return (
                  <div key={`${idx}-${proj.name}`}>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-bold text-zinc-900">
                        {proj.name.trim() || 'Proje'}{' '}
                        {proj.techStack.trim() && (
                          <span className="font-normal text-zinc-600">
                            ({proj.techStack.trim()})
                          </span>
                        )}
                      </p>
                      {proj.link.trim() && (
                        <p className="break-all text-xs text-indigo-700">{proj.link.trim()}</p>
                      )}
                    </div>
                    {bullets.length > 0 && (
                      <ul className="mt-1 list-disc space-y-1 pl-5 text-zinc-800">
                        {bullets.map((bullet, bIdx) => (
                          <li key={`${bIdx}-${bullet.slice(0, 16)}`}>
                            {renderWithPlaceholders(bullet)}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Yetenekler */}
        {visibleSkills.length > 0 && (
          <section className="mt-4">
            <h3 className={sectionHeadingClass}>
              {headings.skills}
            </h3>
            <div className="mt-2 space-y-1 text-zinc-800">
              {visibleSkills.map((group, idx) => (
                <p key={`${idx}-${group.category}`}>
                  {group.category ? (
                    <>
                      <strong className="font-semibold text-zinc-900">{group.category}:</strong>{' '}
                    </>
                  ) : null}
                  {group.items.join(', ')}
                </p>
              ))}
            </div>
          </section>
        )}

        {/* Eğitim */}
        {doc.education.length > 0 && (
          <section className="mt-4">
            <h3 className={sectionHeadingClass}>
              {headings.education}
            </h3>
            <div className="mt-2 space-y-2">
              {doc.education.map((edu, idx) => {
                const title = [edu.degree.trim(), edu.institution.trim()]
                  .filter(Boolean)
                  .join(' — ');
                return (
                  <div key={`${idx}-${edu.institution}`}>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-bold text-zinc-900">{title || 'Eğitim'}</p>
                      {edu.period.trim() && (
                        <p className="text-xs text-zinc-600">{edu.period.trim()}</p>
                      )}
                    </div>
                    {edu.details.trim() && (
                      <p className="mt-0.5 text-xs text-zinc-700">
                        {renderWithPlaceholders(edu.details.trim())}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Yabancı Diller */}
        {visibleLanguages.length > 0 && (
          <section className="mt-4">
            <h3 className={sectionHeadingClass}>
              {headings.languages}
            </h3>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-zinc-800">
              {visibleLanguages.map((lang, idx) => (
                <p key={`${idx}-${lang.language}`}>
                  <strong className="font-semibold text-zinc-900">{lang.language}</strong>
                  {lang.level ? ` (${lang.level})` : ''}
                </p>
              ))}
            </div>
          </section>
        )}

        {/* Sertifikalar */}
        {visibleCerts.length > 0 && (
          <section className="mt-4">
            <h3 className={sectionHeadingClass}>
              {headings.certifications}
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-zinc-800">
              {visibleCerts.map((cert, idx) => (
                <li key={`${idx}-${cert.slice(0, 16)}`}>{renderWithPlaceholders(cert)}</li>
              ))}
            </ul>
          </section>
        )}
      </article>
    </div>
  );
}
