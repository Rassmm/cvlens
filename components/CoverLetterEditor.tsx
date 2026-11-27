'use client';

import { useState } from 'react';
import type {
  CoverLetterDocLanguage,
  CoverLetterDocument,
  CoverLetterHeader,
} from '@/types/coverLetter';

interface CoverLetterEditorProps {
  letter: CoverLetterDocument;
  onChange: (next: CoverLetterDocument) => void;
}

type EditorTab = 'content' | 'header';

const PLACEHOLDER_CHECK_REGEX = /\[[^\[\]\n]{1,40}\]/;

function countTextPlaceholders(text: string): number {
  const matches = text.match(/\[[^\[\]\n]{1,40}\]/g);
  return matches ? matches.length : 0;
}

function moveItem<T>(list: T[], fromIdx: number, toIdx: number): T[] {
  if (toIdx < 0 || toIdx >= list.length) return list;
  const copy = [...list];
  const [removed] = copy.splice(fromIdx, 1);
  copy.splice(toIdx, 0, removed);
  return copy;
}

const INPUT_CLASS =
  'w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-amber-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-amber-400';

/** İnteraktif ön yazı içerik ve başlık/alıcı editörü */
export function CoverLetterEditor({ letter, onChange }: CoverLetterEditorProps) {
  const [activeTab, setActiveTab] = useState<EditorTab>('content');

  const contentPlaceholders =
    countTextPlaceholders(letter.subjectLine) +
    countTextPlaceholders(letter.salutation) +
    countTextPlaceholders(letter.openingParagraph) +
    letter.bodyParagraphs.reduce((sum, p) => sum + countTextPlaceholders(p), 0) +
    countTextPlaceholders(letter.closingParagraph);

  const headerPlaceholders =
    countTextPlaceholders(letter.header.companyName) +
    countTextPlaceholders(letter.header.recipientName);

  function updateHeader(field: keyof CoverLetterHeader, value: string) {
    onChange({
      ...letter,
      header: {
        ...letter.header,
        [field]: value,
      },
    });
  }

  function updateLanguage(language: CoverLetterDocLanguage) {
    onChange({ ...letter, language });
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-4 py-3.5 sm:px-5 sm:py-4 dark:border-zinc-800">
        <div>
          <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            İnteraktif Ön Yazı Editörü
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Metindeki her düzenleme canlı kelime sayacını ve A4 önizlemesini anında günceller
          </p>
        </div>

        <div className="flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 p-1 text-xs dark:border-zinc-700 dark:bg-zinc-950">
          <span className="px-1.5 text-zinc-500 dark:text-zinc-400">Etiket Dili:</span>
          {(['tr', 'en'] as const).map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => updateLanguage(lang)}
              className={`min-h-[30px] rounded-md px-2.5 py-1 font-semibold uppercase transition-colors ${
                letter.language === lang
                  ? 'bg-amber-600 text-white'
                  : 'text-zinc-600 hover:bg-zinc-200/70 dark:text-zinc-400 dark:hover:bg-zinc-800'
              }`}
            >
              {lang}
            </button>
          ))}
        </div>
      </div>

      {/* Sekme Seçici */}
      <div className="no-scrollbar flex flex-nowrap gap-2 overflow-x-auto border-b border-zinc-200 bg-zinc-50/70 px-3.5 py-2.5 sm:flex-wrap sm:px-4 sm:py-3 dark:border-zinc-800 dark:bg-zinc-950/40">
        <button
          type="button"
          onClick={() => setActiveTab('content')}
          className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            activeTab === 'content'
              ? 'bg-amber-600 text-white shadow-xs'
              : 'bg-white text-zinc-700 ring-1 ring-zinc-200 hover:bg-zinc-100 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-800'
          }`}
        >
          <span>Mektup İçeriği</span>
          {contentPlaceholders > 0 && (
            <span
              className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                activeTab === 'content'
                  ? 'bg-amber-200 text-amber-950'
                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
              }`}
            >
              {contentPlaceholders}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('header')}
          className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            activeTab === 'header'
              ? 'bg-amber-600 text-white shadow-xs'
              : 'bg-white text-zinc-700 ring-1 ring-zinc-200 hover:bg-zinc-100 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-800'
          }`}
        >
          <span>Başlık &amp; Alıcı</span>
          {headerPlaceholders > 0 && (
            <span className="rounded-full bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] text-amber-800">
              {headerPlaceholders}
            </span>
          )}
        </button>
      </div>

      <div className="p-4 sm:p-5">
        {activeTab === 'content' ? (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Konu Satırı (Subject)
                </label>
                <input
                  type="text"
                  value={letter.subjectLine}
                  onChange={(e) => onChange({ ...letter, subjectLine: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Hitap
                </label>
                <input
                  type="text"
                  value={letter.salutation}
                  onChange={(e) => onChange({ ...letter, salutation: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Giriş Paragrafı
              </label>
              <textarea
                rows={3}
                value={letter.openingParagraph}
                onChange={(e) =>
                  onChange({ ...letter, openingParagraph: e.target.value })
                }
                className={`${INPUT_CLASS} leading-relaxed ${
                  PLACEHOLDER_CHECK_REGEX.test(letter.openingParagraph)
                    ? 'border-amber-400 ring-1 ring-amber-200 dark:border-amber-500/70'
                    : ''
                }`}
              />
            </div>

            {/* Gelişme Paragrafları */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Kanıt ve Değer Katkısı Paragrafları
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...letter,
                      bodyParagraphs: [...letter.bodyParagraphs, ''],
                    })
                  }
                  className="min-h-[34px] rounded-lg border border-dashed border-zinc-300 px-2.5 py-1 text-xs font-medium text-amber-700 hover:border-amber-400 dark:border-zinc-700 dark:text-amber-300"
                >
                  + Paragraf Ekle
                </button>
              </div>

              {letter.bodyParagraphs.map((paragraph, idx) => {
                const hasPlaceholder = PLACEHOLDER_CHECK_REGEX.test(paragraph);
                return (
                  <div
                    key={`body-p-${idx}`}
                    className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/40"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                        Paragraf #{idx + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() =>
                            onChange({
                              ...letter,
                              bodyParagraphs: moveItem(letter.bodyParagraphs, idx, idx - 1),
                            })
                          }
                          className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-xs text-zinc-700 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                          title="Yukarı taşı"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={idx === letter.bodyParagraphs.length - 1}
                          onClick={() =>
                            onChange({
                              ...letter,
                              bodyParagraphs: moveItem(letter.bodyParagraphs, idx, idx + 1),
                            })
                          }
                          className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-xs text-zinc-700 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                          title="Aşağı taşı"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          disabled={letter.bodyParagraphs.length <= 1}
                          onClick={() =>
                            onChange({
                              ...letter,
                              bodyParagraphs: letter.bodyParagraphs.filter(
                                (_, i) => i !== idx,
                              ),
                            })
                          }
                          className="rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs text-rose-700 disabled:opacity-40 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300"
                        >
                          Sil
                        </button>
                      </div>
                    </div>

                    <textarea
                      rows={4}
                      value={paragraph}
                      onChange={(e) => {
                        const next = letter.bodyParagraphs.map((p, i) =>
                          i === idx ? e.target.value : p,
                        );
                        onChange({ ...letter, bodyParagraphs: next });
                      }}
                      className={`${INPUT_CLASS} text-xs leading-relaxed ${
                        hasPlaceholder
                          ? 'border-amber-400 ring-1 ring-amber-200 dark:border-amber-500/70'
                          : ''
                      }`}
                    />
                    {hasPlaceholder && (
                      <p className="mt-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                        Köşeli parantez içindeki yer tutucuyu gerçek ölçümünüzle güncelleyin.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Kapanış Paragrafı
              </label>
              <textarea
                rows={3}
                value={letter.closingParagraph}
                onChange={(e) =>
                  onChange({ ...letter, closingParagraph: e.target.value })
                }
                className={`${INPUT_CLASS} leading-relaxed ${
                  PLACEHOLDER_CHECK_REGEX.test(letter.closingParagraph)
                    ? 'border-amber-400 ring-1 ring-amber-200 dark:border-amber-500/70'
                    : ''
                }`}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                İmza Kapanışı
              </label>
              <input
                type="text"
                value={letter.signOff}
                onChange={(e) => onChange({ ...letter, signOff: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Ad Soyad
              </label>
              <input
                type="text"
                value={letter.header.fullName}
                onChange={(e) => updateHeader('fullName', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Unvan / Başlık
              </label>
              <input
                type="text"
                value={letter.header.headline}
                onChange={(e) => updateHeader('headline', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Hedef Şirket
              </label>
              <input
                type="text"
                value={letter.header.companyName}
                onChange={(e) => updateHeader('companyName', e.target.value)}
                placeholder="Şirket adı"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Alıcı / Departman
              </label>
              <input
                type="text"
                value={letter.header.recipientName}
                onChange={(e) => updateHeader('recipientName', e.target.value)}
                placeholder="Örn. İşe Alım Ekibi"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Hedef Pozisyon
              </label>
              <input
                type="text"
                value={letter.header.targetRole}
                onChange={(e) => updateHeader('targetRole', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Tarih Etiketi
              </label>
              <input
                type="text"
                value={letter.header.dateLabel}
                onChange={(e) => updateHeader('dateLabel', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                E-posta
              </label>
              <input
                type="email"
                value={letter.header.email}
                onChange={(e) => updateHeader('email', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Telefon
              </label>
              <input
                type="text"
                value={letter.header.phone}
                onChange={(e) => updateHeader('phone', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Konum
              </label>
              <input
                type="text"
                value={letter.header.location}
                onChange={(e) => updateHeader('location', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                LinkedIn URL
              </label>
              <input
                type="text"
                value={letter.header.linkedin}
                onChange={(e) => updateHeader('linkedin', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                GitHub URL
              </label>
              <input
                type="text"
                value={letter.header.github}
                onChange={(e) => updateHeader('github', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Web Sitesi / Portföy
              </label>
              <input
                type="text"
                value={letter.header.website}
                onChange={(e) => updateHeader('website', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
