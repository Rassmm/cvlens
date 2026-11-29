'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  createEmptyBuilderDraft,
  CvBuilderWizard,
} from '@/components/CvBuilderWizard';
import { CvCoachPanel } from '@/components/CvCoachPanel';
import { CvDocumentPreview } from '@/components/CvDocumentPreview';
import {
  CvTailorEditor,
  type EditorSectionKey,
} from '@/components/CvTailorEditor';
import { SiteHeader } from '@/components/SiteHeader';
import {
  downloadMarkdownFile,
  extractContactLinks,
  extractPlaceholders,
  printTailoredCvAsPdf,
  serializeCvToPlainText,
} from '@/lib/cvTextSerializer';
import { saveTailorHandoff } from '@/lib/sessionHandoff';
import type {
  BuildCvApiResponse,
  CvBuilderRequestPayload,
  CvCoachingTip,
  CvSkillBoost,
  EnhanceSectionApiResponse,
  EnhanceSectionResult,
  EnhanceSectionType,
} from '@/types/builder';
import type { CvTemplateId, TailoredCvDocument } from '@/types/tailor';

const DRAFT_STORAGE_KEY = 'cvlens:builder-draft:v1';

interface PendingEnhancement {
  section: EnhanceSectionType;
  targetIndex?: number;
  result: EnhanceSectionResult;
}

function addSkillIntoCv(doc: TailoredCvDocument, skill: string): TailoredCvDocument {
  const trimmed = skill.trim();
  if (!trimmed) return doc;
  const targetKey = trimmed.toLocaleLowerCase('tr-TR');

  const exists = doc.skillCategories.some((g) =>
    g.items.some((item) => item.trim().toLocaleLowerCase('tr-TR') === targetKey),
  );
  if (exists) return doc;

  const extraLabel = doc.language === 'en' ? 'Highlighted Skills' : 'Öne Çıkan Detaylar';
  const existingIdx = doc.skillCategories.findIndex(
    (g) => g.category.trim().toLocaleLowerCase('tr-TR') === extraLabel.toLocaleLowerCase('tr-TR'),
  );

  if (existingIdx >= 0) {
    return {
      ...doc,
      skillCategories: doc.skillCategories.map((g, i) =>
        i === existingIdx ? { ...g, items: [...g.items, trimmed] } : g,
      ),
    };
  }

  return {
    ...doc,
    skillCategories: [...doc.skillCategories, { category: extraLabel, items: [trimmed] }],
  };
}

/** Sıfırdan AI CV Oluşturucu ve Koçluk Çalışma Alanı (`/create`) */
export function CvBuilderWorkspace() {
  const router = useRouter();
  const [draft, setDraft] = useState<CvBuilderRequestPayload>(createEmptyBuilderDraft);
  const [mode, setMode] = useState<'wizard' | 'studio'>('wizard');

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [cv, setCv] = useState<TailoredCvDocument | null>(null);
  const [coachSummary, setCoachSummary] = useState('');
  const [coachingTips, setCoachingTips] = useState<CvCoachingTip[]>([]);
  const [skillBoosts, setSkillBoosts] = useState<CvSkillBoost[]>([]);
  const [lastMeta, setLastMeta] = useState<{
    model: string;
    latencyMs: number;
    createdAt: string;
  } | null>(null);

  const [template, setTemplate] = useState<CvTemplateId>('classic');
  const [activeEditorTab, setActiveEditorTab] = useState<EditorSectionKey>('summary');
  const [enhancingKey, setEnhancingKey] = useState<string | null>(null);
  const [enhanceError, setEnhanceError] = useState<string | null>(null);
  const [pendingEnhancement, setPendingEnhancement] = useState<PendingEnhancement | null>(null);

  const [copiedPlainText, setCopiedPlainText] = useState(false);
  const [showPdfWarning, setShowPdfWarning] = useState(false);
  const [mobilePane, setMobilePane] = useState<'editor' | 'preview'>('editor');

  const studioRef = useRef<HTMLDivElement>(null);
  const draftLoadedRef = useRef(false);

  // Taslağı hydration sonrası `sessionStorage` içinden güvenli biçimde yükle
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active || typeof window === 'undefined') return;
      try {
        const raw = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<CvBuilderRequestPayload>;
          if (parsed && typeof parsed === 'object' && parsed.contact) {
            setDraft((prev) => ({
              ...prev,
              ...parsed,
              contact: { ...prev.contact, ...parsed.contact },
              experience: Array.isArray(parsed.experience) ? parsed.experience : prev.experience,
              projects: Array.isArray(parsed.projects) ? parsed.projects : prev.projects,
              education: Array.isArray(parsed.education) ? parsed.education : prev.education,
              skills: Array.isArray(parsed.skills) ? parsed.skills : prev.skills,
              languages: Array.isArray(parsed.languages) ? parsed.languages : prev.languages,
              certifications: Array.isArray(parsed.certifications)
                ? parsed.certifications
                : prev.certifications,
            }));
          }
        }
      } catch {
        // Depolama okunamazsa varsayılan taslakla devam et
      } finally {
        draftLoadedRef.current = true;
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!draftLoadedRef.current || typeof window === 'undefined') return;
    try {
      window.sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // Depolama kotası doluysa sessizce geç
    }
  }, [draft]);

  const placeholders = useMemo(() => {
    if (!cv) return [];
    return extractPlaceholders(cv);
  }, [cv]);

  async function handleGenerateCv() {
    if (draft.contact.fullName.trim().length < 2) {
      setError('Lütfen 1. adımda Ad Soyad bilginizi girin.');
      return;
    }

    const hasAnyContent =
      (draft.aboutYou?.trim().length ?? 0) >= 15 ||
      draft.experience.some((e) => e.role.trim() || e.company.trim() || e.rawNotes.trim()) ||
      draft.projects.some((p) => p.name.trim() || p.rawNotes.trim()) ||
      draft.education.some((e) => e.institution.trim() || e.degree.trim()) ||
      draft.skills.length > 0;

    if (!hasAnyContent) {
      setError(
        'CV oluşturmak için eğitim, deneyim, proje, yetenek veya kısa özet alanlarından en az birini doldurun.',
      );
      return;
    }

    setError(null);
    setEnhanceError(null);
    setPendingEnhancement(null);
    setGenerating(true);

    try {
      const response = await fetch('/api/build-cv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      const json = (await response.json().catch(() => null)) as BuildCvApiResponse | null;

      if (!json || !response.ok || !json.ok) {
        const message =
          json && !json.ok
            ? json.error.message
            : 'CV oluşturulurken bir hata oluştu.';
        setError(message);
        return;
      }

      setCv(json.data.cv);
      setCoachSummary(json.data.coachSummary);
      setCoachingTips(json.data.coachingTips);
      setSkillBoosts(json.data.skillBoosts);
      setLastMeta({
        model: json.data.meta.model,
        latencyMs: json.data.meta.latencyMs,
        createdAt: json.data.meta.createdAt,
      });
      setShowPdfWarning(false);
      setActiveEditorTab(json.data.cv.experience.length > 0 ? 'experience' : 'summary');
      setMode('studio');

      window.setTimeout(() => {
        studioRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    } catch {
      setError('Sunucuya ulaşılamadı. Lütfen bağlantınızı kontrol edip tekrar deneyin.');
    } finally {
      setGenerating(false);
    }
  }

  async function requestSectionEnhancement(
    section: EnhanceSectionType,
    key: string,
    targetIndex?: number,
  ) {
    if (!cv) return;
    setEnhanceError(null);
    setEnhancingKey(key);

    try {
      const response = await fetch('/api/build-cv/enhance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          section,
          language: cv.language,
          careerLevel: draft.careerLevel,
          targetRole: draft.targetRole,
          targetSector: draft.targetSector,
          summary: section === 'summary' ? cv.summary : undefined,
          experienceItem:
            section === 'experience' && targetIndex !== undefined
              ? cv.experience[targetIndex]
              : undefined,
          projectItem:
            section === 'project' && targetIndex !== undefined
              ? cv.projects[targetIndex]
              : undefined,
          skillCategories: section === 'skills' ? cv.skillCategories : undefined,
        }),
      });

      const json = (await response.json().catch(() => null)) as EnhanceSectionApiResponse | null;
      if (!json || !response.ok || !json.ok) {
        const msg =
          json && !json.ok
            ? json.error.message
            : 'Bölüm iyileştirmesi şu anda tamamlanamadı.';
        setEnhanceError(msg);
        return;
      }

      setPendingEnhancement({
        section,
        targetIndex,
        result: json.data,
      });
    } catch {
      setEnhanceError('Bölüm iyileştirme isteği gönderilemedi.');
    } finally {
      setEnhancingKey(null);
    }
  }

  function applyPendingEnhancement() {
    if (!cv || !pendingEnhancement) return;
    const { section, targetIndex, result } = pendingEnhancement;

    if (section === 'summary' && result.improvedSummary) {
      setCv({ ...cv, summary: result.improvedSummary });
    } else if (
      section === 'experience' &&
      targetIndex !== undefined &&
      result.improvedBullets
    ) {
      setCv({
        ...cv,
        experience: cv.experience.map((item, idx) =>
          idx === targetIndex ? { ...item, bullets: result.improvedBullets ?? item.bullets } : item,
        ),
      });
    } else if (
      section === 'project' &&
      targetIndex !== undefined &&
      result.improvedBullets
    ) {
      setCv({
        ...cv,
        projects: cv.projects.map((item, idx) =>
          idx === targetIndex ? { ...item, bullets: result.improvedBullets ?? item.bullets } : item,
        ),
      });
    } else if (section === 'skills' && result.improvedSkillCategories) {
      setCv({ ...cv, skillCategories: result.improvedSkillCategories });
    }

    if (result.tips.length > 0) {
      setCoachingTips((prev) => {
        const existingTitles = new Set(prev.map((t) => t.title.toLocaleLowerCase('tr-TR')));
        const additions = result.tips.filter(
          (t) => !existingTitles.has(t.title.toLocaleLowerCase('tr-TR')),
        );
        return [...additions, ...prev].slice(0, 8);
      });
    }

    setPendingEnhancement(null);
  }

  async function handleCopyPlainText() {
    if (!cv) return;
    try {
      await navigator.clipboard.writeText(serializeCvToPlainText(cv));
      setCopiedPlainText(true);
      window.setTimeout(() => setCopiedPlainText(false), 1800);
    } catch {
      // Pano erişimi yoksa sessizce geç
    }
  }

  function handlePdfClick() {
    if (!cv) return;
    if (placeholders.length > 0) {
      setShowPdfWarning(true);
      return;
    }
    printTailoredCvAsPdf(cv, template);
  }

  function handleHandoffToModule(targetPath: '/tailor' | '/cover-letter' | '/interview-prep') {
    if (!cv) return;
    saveTailorHandoff({
      cvText: serializeCvToPlainText(cv),
      links: extractContactLinks(cv),
      fileName: `${cv.contact.fullName.trim() || 'cvlens-cv'}.pdf`,
      jobDescription: '',
      createdAt: new Date().toISOString(),
    });
    router.push(targetPath);
  }

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50">
      <SiteHeader
        rightSlot={
          cv && mode === 'studio' ? (
            <button
              type="button"
              onClick={() => setMode('wizard')}
              className="min-h-[38px] rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 sm:px-3 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
            >
              ← Düzenle
            </button>
          ) : undefined
        }
      />

      <main className="mx-auto max-w-7xl space-y-6 px-3.5 py-5 sm:space-y-8 sm:px-6 sm:py-8">
        {/* Başlık Alanı */}
        <header className="space-y-2">
          <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-[11px] font-semibold text-sky-800 sm:gap-2 sm:text-xs dark:border-sky-800/70 dark:bg-sky-950/60 dark:text-sky-200">
            <span>AI CV Oluşturucu &amp; Kariyer Koçu</span>
            <span aria-hidden="true">·</span>
            <span>Öğrenciler &amp; Tüm Meslekler</span>
          </div>
          <h1 className="text-xl font-extrabold tracking-tight text-zinc-900 sm:text-3xl dark:text-zinc-50">
            Sıfırdan Profesyonel CV Oluşturun
          </h1>
          <p className="max-w-3xl text-xs leading-relaxed text-zinc-600 sm:text-sm dark:text-zinc-400">
            Hazır bir CV’niz olmasa bile bilgilerinizi kendi cümlelerinizle girin; yapay zekâ hem cümlelerinizi profesyonel hale getirsin hem de hangi becerinizde neleri vurgulamanız gerektiğine dair size özel tiyolar versin.
          </p>
        </header>

        {mode === 'wizard' || !cv ? (
          <CvBuilderWizard
            draft={draft}
            onChange={setDraft}
            onSubmit={handleGenerateCv}
            loading={generating}
            error={error}
            hasGeneratedCv={Boolean(cv)}
            onReturnToStudio={() => setMode('studio')}
          />
        ) : (
          <div ref={studioRef} className="space-y-5 scroll-mt-20 sm:space-y-6">
            {/* Üst Stüdyo Araç Çubuğu */}
            <div className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-xs sm:p-4 lg:flex-row lg:items-center lg:justify-between dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMode('wizard')}
                  className="min-h-[38px] rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 sm:px-3.5 sm:py-2 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
                >
                  ← Bilgileri Düzenle
                </button>
                <button
                  type="button"
                  disabled={generating}
                  onClick={handleGenerateCv}
                  className="min-h-[38px] rounded-xl border border-sky-300 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100 disabled:opacity-50 sm:px-3.5 sm:py-2 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-200"
                >
                  {generating ? 'Yeniden Üretiliyor...' : '↻ Yeniden Oluştur'}
                </button>
                {lastMeta && (
                  <span className="hidden text-[11px] text-zinc-500 sm:inline dark:text-zinc-400">
                    {lastMeta.model} · {(lastMeta.latencyMs / 1000).toFixed(1)}s
                  </span>
                )}
              </div>

              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center lg:w-auto">
                {/* Şablon Seçici */}
                <div className="flex w-full items-center justify-between gap-1 rounded-xl border border-zinc-200 bg-zinc-50 p-1 text-xs sm:w-auto dark:border-zinc-700 dark:bg-zinc-950">
                  <span className="px-2 text-zinc-500 dark:text-zinc-400">Şablon:</span>
                  <div className="flex items-center gap-1">
                    {(['classic', 'modern'] as const).map((tpl) => (
                      <button
                        key={tpl}
                        type="button"
                        onClick={() => setTemplate(tpl)}
                        className={`rounded-lg px-2.5 py-1.5 font-semibold transition-colors ${
                          template === tpl
                            ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950'
                            : 'text-zinc-600 hover:bg-zinc-200/70 dark:text-zinc-400'
                        }`}
                      >
                        {tpl === 'classic' ? 'Klasik ATS' : 'Modern'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
                  <button
                    type="button"
                    onClick={handlePdfClick}
                    className="col-span-2 min-h-[42px] rounded-xl bg-indigo-600 px-4 py-2 text-center text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 sm:col-span-1"
                  >
                    A4 PDF İndir
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadMarkdownFile(cv)}
                    className="min-h-[38px] rounded-xl border border-zinc-300 bg-white px-3 py-2 text-center text-xs font-semibold text-zinc-700 hover:bg-zinc-50 sm:px-3.5 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
                  >
                    Markdown (.md)
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyPlainText}
                    className="min-h-[38px] rounded-xl border border-zinc-300 bg-white px-3 py-2 text-center text-xs font-semibold text-zinc-700 hover:bg-zinc-50 sm:px-3.5 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
                  >
                    {copiedPlainText ? 'Kopyalandı ✓' : 'Metni Kopyala'}
                  </button>
                </div>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/40 dark:text-rose-200"
              >
                {error}
              </div>
            )}

            {/* Yer Tutucu Uyarısı */}
            {placeholders.length > 0 && showPdfWarning ? (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200"
              >
                <p>
                  CV’nizde henüz doldurulmamış{' '}
                  <strong>{placeholders.length} yer tutucu</strong> (
                  <code className="font-mono">{placeholders.slice(0, 3).join(', ')}</code>) bulunuyor.
                  PDF indirmeden önce editörde gerçek sayılarınızla değiştirmeniz önerilir.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowPdfWarning(false)}
                    className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-zinc-900 dark:text-amber-200"
                  >
                    Düzenlemeye Dön
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowPdfWarning(false);
                      printTailoredCvAsPdf(cv, template);
                    }}
                    className="rounded-lg bg-amber-700 px-3 py-1.5 font-semibold text-white hover:bg-amber-800"
                  >
                    Yine de PDF İndir
                  </button>
                </div>
              </div>
            ) : placeholders.length > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-200">
                <span>
                  CV içinde kendi gerçek verinizle doldurabileceğiniz{' '}
                  <strong>{placeholders.length} adet metrik yer tutucusu</strong>{' '}
                  (<code className="font-mono">{placeholders.slice(0, 3).join(', ')}</code>) bulunuyor.
                </span>
              </div>
            ) : null}

            {/* Sonraki Adım: Diğer CVLens Modüllerine Aktarım */}
            <div className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-xs sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-4 sm:py-3 dark:border-zinc-800 dark:bg-zinc-900">
              <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                CV’niz hazır! Başvuracağınız ilana göre bir sonraki adıma geçebilirsiniz:
              </p>
              <div className="grid w-full grid-cols-1 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
                <button
                  type="button"
                  onClick={() => handleHandoffToModule('/tailor')}
                  className="min-h-[40px] rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-center text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200"
                >
                  İlana Göre Uyarla →
                </button>
                <button
                  type="button"
                  onClick={() => handleHandoffToModule('/cover-letter')}
                  className="min-h-[40px] rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-center text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200"
                >
                  Ön Yazı Oluştur →
                </button>
                <button
                  type="button"
                  onClick={() => handleHandoffToModule('/interview-prep')}
                  className="min-h-[40px] rounded-xl border border-violet-300 bg-violet-50 px-3 py-1.5 text-center text-xs font-semibold text-violet-800 hover:bg-violet-100 dark:border-violet-700 dark:bg-violet-950/60 dark:text-violet-200"
                >
                  Mülakat Provası →
                </button>
              </div>
            </div>

            {/* Yapışkan Mobil Görünüm Seçici */}
            <div className="sticky top-[57px] z-20 -mx-3.5 flex gap-2 border-b border-zinc-200/80 bg-zinc-50/95 px-3.5 py-2 backdrop-blur-sm xl:hidden dark:border-zinc-800 dark:bg-zinc-950/95">
              {(['editor', 'preview'] as const).map((pane) => (
                <button
                  key={pane}
                  type="button"
                  onClick={() => setMobilePane(pane)}
                  className={`min-h-[40px] flex-1 rounded-xl border py-2 text-xs font-semibold transition-colors ${
                    mobilePane === pane
                      ? 'border-sky-500 bg-sky-600 text-white shadow-xs dark:border-sky-500'
                      : 'border-zinc-200 bg-white text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'
                  }`}
                >
                  {pane === 'editor' ? 'Koç & Editör' : 'Canlı A4 Önizleme'}
                </button>
              ))}
            </div>

            {/* Ana Çalışma Alanı: Sol Koç + Editör | Sağ Canlı A4 Önizleme */}
            <div className="grid gap-6 xl:grid-cols-12">
              <div
                className={`space-y-6 xl:col-span-7 ${
                  mobilePane === 'preview' ? 'hidden xl:block' : ''
                }`}
              >
                <CvCoachPanel
                  cv={cv}
                  coachSummary={coachSummary}
                  coachingTips={coachingTips}
                  skillBoosts={skillBoosts}
                  onAddSkillDetail={(detail) => setCv((prev) => (prev ? addSkillIntoCv(prev, detail) : prev))}
                  onJumpToSection={(section) => setActiveEditorTab(section)}
                />

                {enhanceError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/40 dark:text-rose-200"
                  >
                    {enhanceError}
                  </div>
                )}

                {pendingEnhancement && (
                  <section className="rounded-2xl border border-sky-300 bg-sky-50/70 p-4 shadow-sm dark:border-sky-700 dark:bg-sky-950/30">
                    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wide text-sky-800 dark:text-sky-300">
                          ✨ AI Bölüm Güçlendirme Önerisi Hazır
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-700 dark:text-zinc-300">
                          {pendingEnhancement.result.explanation}
                        </p>
                      </div>
                      <div className="flex w-full items-center gap-2 sm:w-auto">
                        <button
                          type="button"
                          onClick={() => setPendingEnhancement(null)}
                          className="min-h-[40px] flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 sm:flex-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                        >
                          Vazgeç
                        </button>
                        <button
                          type="button"
                          onClick={applyPendingEnhancement}
                          className="min-h-[40px] flex-1 rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 sm:flex-none"
                        >
                          ✓ Öneriyi Uygula
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 rounded-xl border border-sky-200 bg-white p-3 text-xs text-zinc-800 dark:border-sky-800/60 dark:bg-zinc-900 dark:text-zinc-200">
                      {pendingEnhancement.result.improvedSummary && (
                        <p className="leading-relaxed">{pendingEnhancement.result.improvedSummary}</p>
                      )}
                      {pendingEnhancement.result.improvedBullets && (
                        <ul className="list-disc space-y-1 pl-4">
                          {pendingEnhancement.result.improvedBullets.map((b, i) => (
                            <li key={`enh-b-${i}`}>{b}</li>
                          ))}
                        </ul>
                      )}
                      {pendingEnhancement.result.improvedSkillCategories && (
                        <div className="space-y-1">
                          {pendingEnhancement.result.improvedSkillCategories.map((g, i) => (
                            <p key={`enh-s-${i}`}>
                              <strong>{g.category}:</strong> {g.items.join(', ')}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  </section>
                )}

                <CvTailorEditor
                  key={lastMeta?.createdAt ?? 'builder-editor'}
                  cv={cv}
                  onChange={setCv}
                  activeSection={activeEditorTab}
                  onActiveSectionChange={setActiveEditorTab}
                  subtitle="Düzenlemeleriniz canlı A4 önizlemeyi anında günceller; istediğiniz bölümü ✨ AI ile Güçlendir ile yeniden yazdırabilirsiniz"
                  sectionActions={{
                    enhancingKey,
                    onEnhanceSummary: () => requestSectionEnhancement('summary', 'summary'),
                    onEnhanceExperience: (index) =>
                      requestSectionEnhancement('experience', `experience-${index}`, index),
                    onEnhanceProject: (index) =>
                      requestSectionEnhancement('project', `project-${index}`, index),
                    onEnhanceSkills: () => requestSectionEnhancement('skills', 'skills'),
                  }}
                />
              </div>

              <div
                className={`xl:col-span-5 ${
                  mobilePane === 'editor' ? 'hidden xl:block' : ''
                }`}
              >
                <div className="xl:sticky xl:top-20">
                  <CvDocumentPreview doc={cv} template={template} />
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
