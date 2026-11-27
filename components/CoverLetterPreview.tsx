'use client';

import type { ReactNode } from 'react';
import type { CoverLetterDocument } from '@/types/coverLetter';

interface CoverLetterPreviewProps {
  doc: CoverLetterDocument;
}

const PLACEHOLDER_SPLIT_REGEX = /(\[[^\[\]\n]{1,40}\])/g;
const PLACEHOLDER_EXACT_REGEX = /^\[[^\[\]\n]{1,40}\]$/;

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

const TONE_LABELS: Record<CoverLetterDocument['tone'], string> = {
  professional: 'Kurumsal & Dengeli',
  confident: 'İddialı & Etki',
  concise: 'Kısa & Öz',
};

/** Tek sayfalık beyaz A4 ön yazı canlı önizlemesi */
export function CoverLetterPreview({ doc }: CoverLetterPreviewProps) {
  const contactItems = [
    doc.header.email,
    doc.header.phone,
    doc.header.location,
    doc.header.linkedin,
    doc.header.github,
    doc.header.website,
  ]
    .map((item) => item.trim())
    .filter(Boolean);

  const recipientItems = [
    doc.header.recipientName.trim(),
    doc.header.companyName.trim(),
    doc.header.targetRole.trim(),
  ].filter(Boolean);

  const paragraphs = [
    doc.openingParagraph.trim(),
    ...doc.bodyParagraphs.map((p) => p.trim()),
    doc.closingParagraph.trim(),
  ].filter(Boolean);

  const subjectLabel = doc.language === 'en' ? 'Subject' : 'Konu';
  const signOff = doc.signOff.trim();
  const fullName = doc.header.fullName.trim();
  const showNameBelowSignOff =
    Boolean(fullName) && !signOff.toLowerCase().includes(fullName.toLowerCase());

  return (
    <div className="rounded-2xl border border-zinc-200 bg-zinc-100/80 p-2.5 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900/70">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-1 sm:mb-3">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 sm:text-xs dark:text-zinc-400">
          Canlı A4 Ön Yazı Önizlemesi
        </span>
        <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-zinc-600 ring-1 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700">
          {TONE_LABELS[doc.tone]} · {doc.language.toUpperCase()}
        </span>
      </div>

      {/* Beyaz kırtasiye kağıdı (karanlık modda dahi PDF çıktısıyla birebir) */}
      <article className="mx-auto max-w-[740px] overflow-hidden break-words rounded-lg bg-white p-4 text-[12.5px] leading-relaxed text-zinc-900 shadow-md ring-1 ring-zinc-200 sm:p-9 sm:text-[13.5px]">
        <header className="border-b-2 border-zinc-900 pb-3.5">
          <h2 className="text-lg font-bold tracking-tight text-zinc-900 sm:text-xl">
            {fullName || 'Ad Soyad'}
          </h2>
          {doc.header.headline.trim() && (
            <p className="mt-0.5 text-xs font-semibold text-zinc-700 sm:text-sm">
              {doc.header.headline.trim()}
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

        {(recipientItems.length > 0 || doc.header.dateLabel.trim()) && (
          <div className="mt-5 flex flex-wrap items-start justify-between gap-4 text-xs">
            <div className="space-y-0.5 font-semibold text-zinc-800">
              {recipientItems.map((line, idx) => (
                <p key={`${idx}-${line}`}>{renderWithPlaceholders(line)}</p>
              ))}
            </div>
            {doc.header.dateLabel.trim() && (
              <p className="text-zinc-500">{doc.header.dateLabel.trim()}</p>
            )}
          </div>
        )}

        {doc.subjectLine.trim() && (
          <div className="mt-4 border-l-4 border-zinc-900 bg-zinc-50 px-3 py-2 text-xs text-zinc-900">
            <span className="font-bold">{subjectLabel}: </span>
            {renderWithPlaceholders(doc.subjectLine.trim())}
          </div>
        )}

        {doc.salutation.trim() && (
          <p className="mt-5 font-semibold text-zinc-900">
            {renderWithPlaceholders(doc.salutation.trim())}
          </p>
        )}

        <div className="mt-3.5 space-y-3.5 text-zinc-800">
          {paragraphs.map((paragraph, idx) => (
            <p key={`p-${idx}`}>{renderWithPlaceholders(paragraph)}</p>
          ))}
        </div>

        {(signOff || fullName) && (
          <div className="mt-6 space-y-1 text-zinc-900">
            {signOff && <p>{signOff}</p>}
            {showNameBelowSignOff && <p className="font-semibold">{fullName}</p>}
          </div>
        )}
      </article>
    </div>
  );
}
