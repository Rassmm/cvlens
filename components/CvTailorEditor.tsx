'use client';

import { useState } from 'react';
import type {
  CvDocumentLanguage,
  TailoredCvContact,
  TailoredCvDocument,
  TailoredCvEducationItem,
  TailoredCvExperienceItem,
  TailoredCvLanguageItem,
  TailoredCvProjectItem,
} from '@/types/tailor';

export type EditorSectionKey =
  | 'contact'
  | 'summary'
  | 'experience'
  | 'projects'
  | 'skills'
  | 'education';

export interface CvEditorSectionActions {
  onEnhanceSummary?: () => void;
  onEnhanceExperience?: (index: number) => void;
  onEnhanceProject?: (index: number) => void;
  onEnhanceSkills?: () => void;
  enhancingKey?: string | null;
}

interface CvTailorEditorProps {
  cv: TailoredCvDocument;
  onChange: (next: TailoredCvDocument) => void;
  activeSection?: EditorSectionKey;
  onActiveSectionChange?: (section: EditorSectionKey) => void;
  sectionActions?: CvEditorSectionActions;
  subtitle?: string;
}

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
  'w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-indigo-400';

function AiEnhanceButton({
  loading,
  disabled,
  onClick,
  label = 'AI ile Güçlendir',
}: {
  loading: boolean;
  disabled: boolean;
  onClick: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-800 transition-colors hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-sky-700/70 dark:bg-sky-950/60 dark:text-sky-200 dark:hover:bg-sky-900/70"
    >
      <span aria-hidden="true">{loading ? '⏳' : '✨'}</span>
      <span>{loading ? 'Güçlendiriliyor...' : label}</span>
    </button>
  );
}

/** Bölüm bazlı interaktif CV düzenleme editörü */
export function CvTailorEditor({
  cv,
  onChange,
  activeSection: controlledSection,
  onActiveSectionChange,
  sectionActions,
  subtitle,
}: CvTailorEditorProps) {
  const [internalSection, setInternalSection] = useState<EditorSectionKey>('experience');
  const activeSection = controlledSection ?? internalSection;

  function setActiveSection(next: EditorSectionKey) {
    onActiveSectionChange?.(next);
    if (controlledSection === undefined) {
      setInternalSection(next);
    }
  }

  const [skillDraftByGroup, setSkillDraftByGroup] = useState<Record<number, string>>({});
  const [certDraft, setCertDraft] = useState('');
  const [langNameDraft, setLangNameDraft] = useState('');
  const [langLevelDraft, setLangLevelDraft] = useState('B2');
  const anyEnhancing = Boolean(sectionActions?.enhancingKey);

  const summaryPlaceholders = countTextPlaceholders(cv.summary);
  const experiencePlaceholders = cv.experience.reduce(
    (sum, item) =>
      sum + item.bullets.reduce((bSum, b) => bSum + countTextPlaceholders(b), 0),
    0,
  );
  const projectPlaceholders = cv.projects.reduce(
    (sum, item) =>
      sum + item.bullets.reduce((bSum, b) => bSum + countTextPlaceholders(b), 0),
    0,
  );
  const educationPlaceholders =
    cv.education.reduce((sum, item) => sum + countTextPlaceholders(item.details), 0) +
    (cv.languages ?? []).reduce(
      (sum, item) => sum + countTextPlaceholders(item.language) + countTextPlaceholders(item.level),
      0,
    ) +
    cv.certifications.reduce((sum, cert) => sum + countTextPlaceholders(cert), 0);

  const tabs: Array<{
    key: EditorSectionKey;
    label: string;
    placeholderCount: number;
  }> = [
    { key: 'contact', label: 'İletişim', placeholderCount: 0 },
    { key: 'summary', label: 'Özet', placeholderCount: summaryPlaceholders },
    { key: 'experience', label: 'Deneyim', placeholderCount: experiencePlaceholders },
    { key: 'projects', label: 'Projeler', placeholderCount: projectPlaceholders },
    { key: 'skills', label: 'Yetenekler', placeholderCount: 0 },
    { key: 'education', label: 'Eğitim', placeholderCount: educationPlaceholders },
  ];

  function updateContact(field: keyof TailoredCvContact, value: string) {
    onChange({
      ...cv,
      contact: {
        ...cv.contact,
        [field]: value,
      },
    });
  }

  function updateLanguage(language: CvDocumentLanguage) {
    onChange({ ...cv, language });
  }

  function updateExperience(index: number, patch: Partial<TailoredCvExperienceItem>) {
    const next = cv.experience.map((item, idx) =>
      idx === index ? { ...item, ...patch } : item,
    );
    onChange({ ...cv, experience: next });
  }

  function updateProject(index: number, patch: Partial<TailoredCvProjectItem>) {
    const next = cv.projects.map((item, idx) =>
      idx === index ? { ...item, ...patch } : item,
    );
    onChange({ ...cv, projects: next });
  }

  function updateEducation(index: number, patch: Partial<TailoredCvEducationItem>) {
    const next = cv.education.map((item, idx) =>
      idx === index ? { ...item, ...patch } : item,
    );
    onChange({ ...cv, education: next });
  }

  function handleAddSkillToGroup(groupIndex: number) {
    const raw = (skillDraftByGroup[groupIndex] ?? '').trim();
    if (!raw) return;
    const additions = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (additions.length === 0) return;

    const nextGroups = cv.skillCategories.map((group, idx) => {
      if (idx !== groupIndex) return group;
      const existingLower = new Set(group.items.map((i) => i.toLocaleLowerCase('tr-TR')));
      const merged = [...group.items];
      for (const item of additions) {
        const key = item.toLocaleLowerCase('tr-TR');
        if (!existingLower.has(key)) {
          existingLower.add(key);
          merged.push(item);
        }
      }
      return { ...group, items: merged };
    });

    onChange({ ...cv, skillCategories: nextGroups });
    setSkillDraftByGroup((prev) => ({ ...prev, [groupIndex]: '' }));
  }

  function handleAddCertification() {
    const trimmed = certDraft.trim();
    if (!trimmed) return;
    onChange({
      ...cv,
      certifications: [...cv.certifications, trimmed],
    });
    setCertDraft('');
  }

  function updateLanguageItem(index: number, patch: Partial<TailoredCvLanguageItem>) {
    const current = cv.languages ?? [];
    onChange({
      ...cv,
      languages: current.map((item, idx) => (idx === index ? { ...item, ...patch } : item)),
    });
  }

  function handleAddLanguage() {
    const language = langNameDraft.trim();
    const level = langLevelDraft.trim();
    if (!language) return;
    onChange({
      ...cv,
      languages: [...(cv.languages ?? []), { language, level }],
    });
    setLangNameDraft('');
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      {/* Üst Başlık ve Belge Dili Seçimi */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-4 py-3.5 sm:px-5 sm:py-4 dark:border-zinc-800">
        <div>
          <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            İnteraktif CV Editörü
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {subtitle ?? 'Yaptığınız her değişiklik canlı ATS skorunu ve A4 önizlemesini anında günceller'}
          </p>
        </div>

        <div className="flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 p-1 text-xs dark:border-zinc-700 dark:bg-zinc-950">
          <span className="px-1.5 text-zinc-500 dark:text-zinc-400">Başlık Dili:</span>
          {(['tr', 'en'] as const).map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => updateLanguage(lang)}
              className={`min-h-[30px] rounded-md px-2.5 py-1 font-semibold uppercase transition-colors ${
                cv.language === lang
                  ? 'bg-indigo-600 text-white'
                  : 'text-zinc-600 hover:bg-zinc-200/70 dark:text-zinc-400 dark:hover:bg-zinc-800'
              }`}
            >
              {lang}
            </button>
          ))}
        </div>
      </div>

      {/* Bölüm Sekmeleri */}
      <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto border-b border-zinc-200 bg-zinc-50/70 px-3.5 py-2.5 sm:flex-wrap sm:px-4 sm:py-3 dark:border-zinc-800 dark:bg-zinc-950/40">
        {tabs.map((tab) => {
          const isActive = activeSection === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveSection(tab.key)}
              className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-white text-zinc-700 ring-1 ring-zinc-200 hover:bg-zinc-100 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-800 dark:hover:bg-zinc-800'
              }`}
            >
              <span>{tab.label}</span>
              {tab.placeholderCount > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                    isActive
                      ? 'bg-amber-300 text-amber-950'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                  }`}
                  title="Doldurulacak metrik yer tutucusu sayısı"
                >
                  {tab.placeholderCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Aktif Bölüm İçeriği */}
      <div className="p-4 sm:p-5">
        {activeSection === 'contact' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Ad Soyad
              </label>
              <input
                type="text"
                value={cv.contact.fullName}
                onChange={(e) => updateContact('fullName', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Hedef Pozisyon Başlığı (Headline)
              </label>
              <input
                type="text"
                value={cv.contact.headline}
                onChange={(e) => updateContact('headline', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                E-posta
              </label>
              <input
                type="email"
                value={cv.contact.email}
                onChange={(e) => updateContact('email', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Telefon
              </label>
              <input
                type="text"
                value={cv.contact.phone}
                onChange={(e) => updateContact('phone', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Konum
              </label>
              <input
                type="text"
                value={cv.contact.location}
                onChange={(e) => updateContact('location', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                LinkedIn URL
              </label>
              <input
                type="text"
                value={cv.contact.linkedin}
                onChange={(e) => updateContact('linkedin', e.target.value)}
                placeholder="linkedin.com/in/kullanici"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                GitHub URL (opsiyonel)
              </label>
              <input
                type="text"
                value={cv.contact.github}
                onChange={(e) => updateContact('github', e.target.value)}
                placeholder="github.com/kullanici (varsa)"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Web Sitesi / Portföy
              </label>
              <input
                type="text"
                value={cv.contact.website}
                onChange={(e) => updateContact('website', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>
        )}

        {activeSection === 'summary' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Profesyonel Özet
              </label>
              <div className="flex items-center gap-2">
                {summaryPlaceholders > 0 && (
                  <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                    {summaryPlaceholders} yer tutucu içeriyor
                  </span>
                )}
                {sectionActions?.onEnhanceSummary && (
                  <AiEnhanceButton
                    loading={sectionActions.enhancingKey === 'summary'}
                    disabled={anyEnhancing}
                    onClick={sectionActions.onEnhanceSummary}
                  />
                )}
              </div>
            </div>
            <textarea
              rows={5}
              value={cv.summary}
              onChange={(e) => onChange({ ...cv, summary: e.target.value })}
              className={`${INPUT_CLASS} leading-relaxed ${
                PLACEHOLDER_CHECK_REGEX.test(cv.summary)
                  ? 'border-amber-400 ring-1 ring-amber-200 dark:border-amber-500/70 dark:ring-amber-900/50'
                  : ''
              }`}
            />
          </div>
        )}

        {activeSection === 'experience' && (
          <div className="space-y-5">
            {cv.experience.map((item, idx) => (
              <div
                key={`exp-${idx}`}
                className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-3.5 sm:p-4 dark:border-zinc-800 dark:bg-zinc-950/40"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                    Deneyim #{idx + 1}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {sectionActions?.onEnhanceExperience && (
                      <AiEnhanceButton
                        loading={sectionActions.enhancingKey === `experience-${idx}`}
                        disabled={anyEnhancing}
                        onClick={() => sectionActions.onEnhanceExperience?.(idx)}
                      />
                    )}
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() =>
                        onChange({
                          ...cv,
                          experience: moveItem(cv.experience, idx, idx - 1),
                        })
                      }
                      className="rounded border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                      title="Yukarı taşı"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={idx === cv.experience.length - 1}
                      onClick={() =>
                        onChange({
                          ...cv,
                          experience: moveItem(cv.experience, idx, idx + 1),
                        })
                      }
                      className="rounded border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                      title="Aşağı taşı"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...cv,
                          experience: cv.experience.filter((_, i) => i !== idx),
                        })
                      }
                      className="rounded border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300"
                    >
                      Sil
                    </button>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={item.role}
                    onChange={(e) => updateExperience(idx, { role: e.target.value })}
                    placeholder="Pozisyon / Rol"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={item.company}
                    onChange={(e) => updateExperience(idx, { company: e.target.value })}
                    placeholder="Şirket"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={item.period}
                    onChange={(e) => updateExperience(idx, { period: e.target.value })}
                    placeholder="Dönem (örn. 2022 - 2024)"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={item.location}
                    onChange={(e) => updateExperience(idx, { location: e.target.value })}
                    placeholder="Konum (opsiyonel)"
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="mt-3 space-y-2">
                  <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Başarı ve Sorumluluk Maddeleri
                  </p>
                  {item.bullets.map((bullet, bIdx) => {
                    const hasPlaceholder = PLACEHOLDER_CHECK_REGEX.test(bullet);
                    return (
                      <div key={`exp-${idx}-b-${bIdx}`} className="flex items-start gap-2">
                        <div className="flex-1 space-y-1">
                          <textarea
                            rows={2}
                            value={bullet}
                            onChange={(e) => {
                              const nextBullets = item.bullets.map((b, i) =>
                                i === bIdx ? e.target.value : b,
                              );
                              updateExperience(idx, { bullets: nextBullets });
                            }}
                            className={`${INPUT_CLASS} text-xs leading-relaxed ${
                              hasPlaceholder
                                ? 'border-amber-400 ring-1 ring-amber-200 dark:border-amber-500/70 dark:ring-amber-900/40'
                                : ''
                            }`}
                          />
                          {hasPlaceholder && (
                            <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                              Köşeli parantez içindeki yer tutucuyu gerçek ölçümünüzle değiştirin.
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            updateExperience(idx, {
                              bullets: item.bullets.filter((_, i) => i !== bIdx),
                            })
                          }
                          className="mt-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-500 hover:bg-rose-50 hover:text-rose-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400"
                          title="Maddeyi sil"
                        >
                          ✕
                        </button>
                      </div>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() =>
                      updateExperience(idx, { bullets: [...item.bullets, ''] })
                    }
                    className="rounded-lg border border-dashed border-zinc-300 px-3 py-1.5 text-xs font-medium text-indigo-600 hover:border-indigo-400 hover:bg-indigo-50/50 dark:border-zinc-700 dark:text-indigo-400 dark:hover:bg-indigo-950/30"
                  >
                    + Madde Ekle
                  </button>
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={() =>
                onChange({
                  ...cv,
                  experience: [
                    ...cv.experience,
                    { company: '', role: '', location: '', period: '', bullets: [''] },
                  ],
                })
              }
              className="w-full rounded-xl border border-dashed border-zinc-300 py-2.5 text-xs font-semibold text-zinc-700 hover:border-indigo-400 hover:text-indigo-600 dark:border-zinc-700 dark:text-zinc-300 dark:hover:text-indigo-400"
            >
              + Yeni Deneyim Ekle
            </button>
          </div>
        )}

        {activeSection === 'projects' && (
          <div className="space-y-5">
            {cv.projects.map((proj, idx) => (
              <div
                key={`proj-${idx}`}
                className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-3.5 sm:p-4 dark:border-zinc-800 dark:bg-zinc-950/40"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                    Proje #{idx + 1}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {sectionActions?.onEnhanceProject && (
                      <AiEnhanceButton
                        loading={sectionActions.enhancingKey === `project-${idx}`}
                        disabled={anyEnhancing}
                        onClick={() => sectionActions.onEnhanceProject?.(idx)}
                      />
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...cv,
                          projects: cv.projects.filter((_, i) => i !== idx),
                        })
                      }
                      className="rounded border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300"
                    >
                      Sil
                    </button>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={proj.name}
                    onChange={(e) => updateProject(idx, { name: e.target.value })}
                    placeholder="Proje / Çalışma Adı"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={proj.techStack}
                    onChange={(e) => updateProject(idx, { techStack: e.target.value })}
                    placeholder="Kullanılan Araçlar / Yöntemler / Rol (opsiyonel)"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={proj.link}
                    onChange={(e) => updateProject(idx, { link: e.target.value })}
                    placeholder="Proje Linki (opsiyonel)"
                    className={`${INPUT_CLASS} sm:col-span-2`}
                  />
                </div>

                <div className="mt-3 space-y-2">
                  {proj.bullets.map((bullet, bIdx) => {
                    const hasPlaceholder = PLACEHOLDER_CHECK_REGEX.test(bullet);
                    return (
                      <div key={`proj-${idx}-b-${bIdx}`} className="flex items-start gap-2">
                        <textarea
                          rows={2}
                          value={bullet}
                          onChange={(e) => {
                            const nextBullets = proj.bullets.map((b, i) =>
                              i === bIdx ? e.target.value : b,
                            );
                            updateProject(idx, { bullets: nextBullets });
                          }}
                          className={`${INPUT_CLASS} flex-1 text-xs leading-relaxed ${
                            hasPlaceholder
                              ? 'border-amber-400 ring-1 ring-amber-200 dark:border-amber-500/70'
                              : ''
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateProject(idx, {
                              bullets: proj.bullets.filter((_, i) => i !== bIdx),
                            })
                          }
                          className="mt-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-500 hover:bg-rose-50 hover:text-rose-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400"
                        >
                          ✕
                        </button>
                      </div>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() =>
                      updateProject(idx, { bullets: [...proj.bullets, ''] })
                    }
                    className="rounded-lg border border-dashed border-zinc-300 px-3 py-1.5 text-xs font-medium text-indigo-600 hover:border-indigo-400 dark:border-zinc-700 dark:text-indigo-400"
                  >
                    + Madde Ekle
                  </button>
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={() =>
                onChange({
                  ...cv,
                  projects: [
                    ...cv.projects,
                    { name: '', techStack: '', link: '', bullets: [''] },
                  ],
                })
              }
              className="w-full rounded-xl border border-dashed border-zinc-300 py-2.5 text-xs font-semibold text-zinc-700 hover:border-indigo-400 hover:text-indigo-600 dark:border-zinc-700 dark:text-zinc-300"
            >
              + Yeni Proje Ekle
            </button>
          </div>
        )}

        {activeSection === 'skills' && (
          <div className="space-y-4">
            {sectionActions?.onEnhanceSkills && cv.skillCategories.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200/80 bg-sky-50/70 px-3.5 py-2.5 dark:border-sky-800/60 dark:bg-sky-950/30">
                <span className="text-xs text-sky-900 dark:text-sky-200">
                  Yeteneklerinizi sektörünüze göre gruplamak ve öne çıkaracak öneriler almak ister misiniz?
                </span>
                <AiEnhanceButton
                  loading={sectionActions.enhancingKey === 'skills'}
                  disabled={anyEnhancing}
                  onClick={sectionActions.onEnhanceSkills}
                  label="Yetenekleri AI ile Düzenle"
                />
              </div>
            )}
            {cv.skillCategories.map((group, idx) => (
              <div
                key={`skill-group-${idx}`}
                className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-4 dark:border-zinc-800 dark:bg-zinc-950/40"
              >
                <div className="mb-3 flex items-center gap-2">
                  <input
                    type="text"
                    value={group.category}
                    onChange={(e) => {
                      const next = cv.skillCategories.map((g, i) =>
                        i === idx ? { ...g, category: e.target.value } : g,
                      );
                      onChange({ ...cv, skillCategories: next });
                    }}
                    placeholder="Kategori adı (örn. Backend & Veri)"
                    className={`${INPUT_CLASS} flex-1 font-semibold`}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...cv,
                        skillCategories: cv.skillCategories.filter((_, i) => i !== idx),
                      })
                    }
                    className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300"
                  >
                    Sil
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {group.items.map((skill, sIdx) => (
                    <span
                      key={`${idx}-${skill}-${sIdx}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                    >
                      <span>{skill}</span>
                      <button
                        type="button"
                        onClick={() => {
                          const next = cv.skillCategories.map((g, i) =>
                            i === idx
                              ? { ...g, items: g.items.filter((_, k) => k !== sIdx) }
                              : g,
                          );
                          onChange({ ...cv, skillCategories: next });
                        }}
                        className="text-zinc-400 hover:text-rose-600"
                        aria-label={`${skill} yeteneğini kaldır`}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>

                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={skillDraftByGroup[idx] ?? ''}
                    onChange={(e) =>
                      setSkillDraftByGroup((prev) => ({
                        ...prev,
                        [idx]: e.target.value,
                      }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddSkillToGroup(idx);
                      }
                    }}
                    placeholder="Yeni yetenek ekle (virgülle ayırabilirsiniz)..."
                    className={`${INPUT_CLASS} min-w-0 flex-1 text-xs`}
                  />
                  <button
                    type="button"
                    onClick={() => handleAddSkillToGroup(idx)}
                    className="min-h-[38px] shrink-0 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                  >
                    Ekle
                  </button>
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={() =>
                onChange({
                  ...cv,
                  skillCategories: [
                    ...cv.skillCategories,
                    { category: 'Yeni Kategori', items: [] },
                  ],
                })
              }
              className="w-full rounded-xl border border-dashed border-zinc-300 py-2.5 text-xs font-semibold text-zinc-700 hover:border-indigo-400 hover:text-indigo-600 dark:border-zinc-700 dark:text-zinc-300"
            >
              + Yeni Yetenek Kategorisi Ekle
            </button>
          </div>
        )}

        {activeSection === 'education' && (
          <div className="space-y-6">
            <div className="space-y-4">
              {cv.education.map((edu, idx) => (
                <div
                  key={`edu-${idx}`}
                  className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-4 dark:border-zinc-800 dark:bg-zinc-950/40"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                      Eğitim #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...cv,
                          education: cv.education.filter((_, i) => i !== idx),
                        })
                      }
                      className="rounded border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300"
                    >
                      Sil
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      value={edu.degree}
                      onChange={(e) => updateEducation(idx, { degree: e.target.value })}
                      placeholder="Bölüm / Derece"
                      className={INPUT_CLASS}
                    />
                    <input
                      type="text"
                      value={edu.institution}
                      onChange={(e) =>
                        updateEducation(idx, { institution: e.target.value })
                      }
                      placeholder="Okul / Üniversite"
                      className={INPUT_CLASS}
                    />
                    <input
                      type="text"
                      value={edu.period}
                      onChange={(e) => updateEducation(idx, { period: e.target.value })}
                      placeholder="Yıllar (örn. 2017 - 2021)"
                      className={INPUT_CLASS}
                    />
                    <input
                      type="text"
                      value={edu.details}
                      onChange={(e) => updateEducation(idx, { details: e.target.value })}
                      placeholder="Not / Detay (opsiyonel)"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...cv,
                    education: [
                      ...cv.education,
                      { institution: '', degree: '', period: '', details: '' },
                    ],
                  })
                }
                className="w-full rounded-xl border border-dashed border-zinc-300 py-2.5 text-xs font-semibold text-zinc-700 hover:border-indigo-400 hover:text-indigo-600 dark:border-zinc-700 dark:text-zinc-300"
              >
                + Yeni Eğitim Ekle
              </button>
            </div>

            {/* Yabancı Diller */}
            <div className="border-t border-zinc-200 pt-5 dark:border-zinc-800">
              <p className="mb-2.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Yabancı Diller
              </p>
              <div className="space-y-2.5">
                {(cv.languages ?? []).map((lang, idx) => (
                  <div
                    key={`lang-${idx}`}
                    className="grid grid-cols-[1fr_auto] gap-2 sm:flex sm:items-center"
                  >
                    <input
                      type="text"
                      value={lang.language}
                      onChange={(e) => updateLanguageItem(idx, { language: e.target.value })}
                      placeholder="Dil (örn. İngilizce)"
                      className={`${INPUT_CLASS} min-w-0 flex-1 text-xs`}
                    />
                    <input
                      type="text"
                      value={lang.level}
                      onChange={(e) => updateLanguageItem(idx, { level: e.target.value })}
                      placeholder="Seviye (örn. B2 / İleri)"
                      className={`${INPUT_CLASS} col-span-2 w-full text-xs sm:col-span-1 sm:w-36`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...cv,
                          languages: (cv.languages ?? []).filter((_, i) => i !== idx),
                        })
                      }
                      className="col-start-2 row-start-1 min-h-[38px] shrink-0 rounded-lg border border-zinc-200 px-2.5 py-2 text-xs text-zinc-500 hover:text-rose-600 dark:border-zinc-700"
                      aria-label="Dili sil"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
              <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={langNameDraft}
                  onChange={(e) => setLangNameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddLanguage();
                    }
                  }}
                  placeholder="Yeni dil ekle (örn. İngilizce)..."
                  className={`${INPUT_CLASS} min-w-0 w-full text-xs sm:flex-1`}
                />
                <input
                  type="text"
                  value={langLevelDraft}
                  onChange={(e) => setLangLevelDraft(e.target.value)}
                  placeholder="Seviye (B2)"
                  className={`${INPUT_CLASS} w-full text-xs sm:w-32`}
                />
                <button
                  type="button"
                  onClick={handleAddLanguage}
                  className="min-h-[40px] w-full shrink-0 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-800 sm:w-auto dark:bg-zinc-100 dark:text-zinc-900"
                >
                  Ekle
                </button>
              </div>
            </div>

            {/* Sertifikalar */}
            <div className="border-t border-zinc-200 pt-5 dark:border-zinc-800">
              <p className="mb-2.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Sertifikalar
              </p>
              <div className="space-y-2">
                {cv.certifications.map((cert, idx) => (
                  <div key={`cert-${idx}`} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={cert}
                      onChange={(e) => {
                        const next = cv.certifications.map((c, i) =>
                          i === idx ? e.target.value : c,
                        );
                        onChange({ ...cv, certifications: next });
                      }}
                      className={`${INPUT_CLASS} min-w-0 flex-1 text-xs`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...cv,
                          certifications: cv.certifications.filter((_, i) => i !== idx),
                        })
                      }
                      className="min-h-[38px] shrink-0 rounded-lg border border-zinc-200 px-2.5 py-2 text-xs text-zinc-500 hover:text-rose-600 dark:border-zinc-700"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
              <div className="mt-2.5 flex gap-2">
                <input
                  type="text"
                  value={certDraft}
                  onChange={(e) => setCertDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCertification();
                    }
                  }}
                  placeholder="Yeni sertifika ekle..."
                  className={`${INPUT_CLASS} min-w-0 flex-1 text-xs`}
                />
                <button
                  type="button"
                  onClick={handleAddCertification}
                  className="min-h-[38px] shrink-0 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
                >
                  Ekle
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
