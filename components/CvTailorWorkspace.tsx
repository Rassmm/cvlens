'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CvDocumentPreview } from '@/components/CvDocumentPreview';
import { CvTailorEditor } from '@/components/CvTailorEditor';
import { CvUploadZone } from '@/components/CvUploadZone';
import { SiteHeader } from '@/components/SiteHeader';
import { JD_MAX_CHARS, JD_MIN_CHARS } from '@/lib/constants';
import {
  downloadMarkdownFile,
  extractContactLinks,
  extractPlaceholders,
  printTailoredCvAsPdf,
  serializeCvToPlainText,
} from '@/lib/cvTextSerializer';
import { scoreDeterministic } from '@/lib/deterministicScorer';
import {
  clearTailorHandoff,
  loadTailorHandoff,
  saveTailorHandoff,
} from '@/lib/sessionHandoff';
import type { KeywordGaps } from '@/types/analysis';
import type {
  TailorApiResponse,
  TailorLanguage,
  TailorResult,
  TailoredCvDocument,
} from '@/types/tailor';

const SAMPLE_JOB_DESCRIPTION = `Senior Full-Stack Software Engineer
Aranan Nitelikler:
- React, TypeScript ve Next.js (App Router) ile üretim seviyesinde web uygulamaları geliştirme deneyimi
- Node.js veya Go ile ölçeklenebilir backend servis ve REST / GraphQL API tasarımı
- PostgreSQL veri modelleme, sorgu optimizasyonu ve Redis ile önbellekleme
- Docker ve Kubernetes üzerinde bulut (AWS veya GCP) dağıtım süreçlerine hakimiyet
- CI/CD boru hatları (GitHub Actions) ve otomatik test (Jest / Playwright) kültürü

Tercih Sebepleri:
- LLM API'leri ile Structured Output ve RAG mimarileri geliştirme deneyimi
- Performans izleme (Web Vitals, OpenTelemetry) ve sistem tasarımı bilgisi`;

/** Kullanıcının onayladığı eksik yetkinliği CV belgesinin yetenek kategorilerine güvenli biçimde ekler */
function addSkillToCvDocument(doc: TailoredCvDocument, skill: string): TailoredCvDocument {
  const trimmed = skill.trim();
  if (!trimmed) return doc;
  const targetKey = trimmed.toLocaleLowerCase('tr-TR');

  const alreadyExists = doc.skillCategories.some((group) =>
    group.items.some((item) => item.trim().toLocaleLowerCase('tr-TR') === targetKey),
  );
  if (alreadyExists) return doc;

  const extraLabel = doc.language === 'en' ? 'Additional Skills' : 'Ek Yetkinlikler';
  if (doc.skillCategories.length === 0) {
    return {
      ...doc,
      skillCategories: [{ category: extraLabel, items: [trimmed] }],
    };
  }

  const existingExtraIdx = doc.skillCategories.findIndex((group) => {
    const lower = group.category.trim().toLocaleLowerCase('tr-TR');
    return lower === 'ek yetkinlikler' || lower === 'additional skills';
  });

  if (existingExtraIdx >= 0) {
    return {
      ...doc,
      skillCategories: doc.skillCategories.map((group, idx) =>
        idx === existingExtraIdx
          ? { ...group, items: [...group.items, trimmed] }
          : group,
      ),
    };
  }

  return {
    ...doc,
    skillCategories: [
      ...doc.skillCategories,
      { category: extraLabel, items: [trimmed] },
    ],
  };
}

/** İlan bazlı CV düzenleme, canlı ATS skor kıyası ve PDF dışa aktarma stüdyosu */
export function CvTailorWorkspace() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [handoffCvText, setHandoffCvText] = useState('');
  const [handoffLinks, setHandoffLinks] = useState<string[]>([]);
  const [handoffFileName, setHandoffFileName] = useState('');
  const [prefillGaps, setPrefillGaps] = useState<KeywordGaps | null>(null);

  const [jobDescription, setJobDescription] = useState('');
  const [activeJobDescription, setActiveJobDescription] = useState('');
  const [targetLanguage, setTargetLanguage] = useState<TailorLanguage>('auto');

  const [confirmedSkills, setConfirmedSkills] = useState<string[]>([]);
  const [customSkillInput, setCustomSkillInput] = useState('');
  const [pendingAiReweave, setPendingAiReweave] = useState(false);

  const [tailoring, setTailoring] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tailorResult, setTailorResult] = useState<TailorResult | null>(null);
  const [cv, setCv] = useState<TailoredCvDocument | null>(null);

  const [showChangeNotes, setShowChangeNotes] = useState(false);
  const [showPdfWarning, setShowPdfWarning] = useState(false);
  const [copiedPlainText, setCopiedPlainText] = useState(false);
  const [mobilePane, setMobilePane] = useState<'editor' | 'preview'>('editor');

  const studioRef = useRef<HTMLDivElement>(null);
  const lastAppliedHandoffRef = useRef<string | null>(null);

  // `/analyze` sayfasından gelen oturum aktarımını hydration ve Next.js Activity geçişlerinde güvenli biçimde uygula
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const handoff = loadTailorHandoff();
      if (!handoff) return;

      const fingerprint = `${handoff.createdAt}|${handoff.fileName}|${handoff.cvText.length}|${handoff.jobDescription.length}`;
      if (lastAppliedHandoffRef.current === fingerprint) return;
      lastAppliedHandoffRef.current = fingerprint;

      setFile(null);
      setTailorResult(null);
      setCv(null);
      setActiveJobDescription('');
      setPendingAiReweave(false);
      setError(null);
      setShowPdfWarning(false);

      if (handoff.cvText.trim()) {
        setHandoffCvText(handoff.cvText);
        setHandoffLinks(handoff.links);
        setHandoffFileName(handoff.fileName);
      } else {
        setHandoffCvText('');
        setHandoffLinks([]);
        setHandoffFileName('');
      }
      setJobDescription(handoff.jobDescription);
      setPrefillGaps(handoff.keywordGaps ?? null);
      setConfirmedSkills(handoff.confirmedSkills ?? []);
    });
    return () => {
      active = false;
    };
  });

  const jdForScoring = activeJobDescription || jobDescription.trim();

  const liveDeterministic = useMemo(() => {
    if (!cv || !jdForScoring) return null;
    return scoreDeterministic(
      serializeCvToPlainText(cv),
      jdForScoring,
      extractContactLinks(cv),
    );
  }, [cv, jdForScoring]);

  const placeholders = useMemo(() => {
    if (!cv) return [];
    return extractPlaceholders(cv);
  }, [cv]);

  const confirmedSkillKeys = useMemo(
    () => new Set(confirmedSkills.map((s) => s.toLocaleLowerCase('tr-TR'))),
    [confirmedSkills],
  );

  const cvSkillKeys = useMemo(() => {
    const keys = new Set<string>();
    if (!cv) return keys;
    for (const group of cv.skillCategories) {
      for (const item of group.items) {
        const trimmed = item.trim();
        if (trimmed) keys.add(trimmed.toLocaleLowerCase('tr-TR'));
      }
    }
    return keys;
  }, [cv]);

  function togglePreGenerationSkill(skill: string) {
    const trimmed = skill.trim();
    if (!trimmed) return;
    const key = trimmed.toLocaleLowerCase('tr-TR');
    setConfirmedSkills((prev) => {
      const exists = prev.some((s) => s.toLocaleLowerCase('tr-TR') === key);
      if (exists) {
        return prev.filter((s) => s.toLocaleLowerCase('tr-TR') !== key);
      }
      return [...prev, trimmed];
    });
  }

  function handleAddCustomSkill() {
    const trimmed = customSkillInput.trim();
    if (!trimmed) return;
    const key = trimmed.toLocaleLowerCase('tr-TR');
    if (!confirmedSkillKeys.has(key)) {
      setConfirmedSkills((prev) => [...prev, trimmed]);
    }
    if (cv) {
      setCv((prev) => (prev ? addSkillToCvDocument(prev, trimmed) : prev));
      setPendingAiReweave(true);
    }
    setCustomSkillInput('');
  }

  function handleConfirmSuggestedSkillInStudio(skill: string) {
    const trimmed = skill.trim();
    if (!trimmed || !cv) return;
    const key = trimmed.toLocaleLowerCase('tr-TR');

    if (!confirmedSkillKeys.has(key)) {
      setConfirmedSkills((prev) => [...prev, trimmed]);
    }
    setCv((prev) => (prev ? addSkillToCvDocument(prev, trimmed) : prev));
    setPendingAiReweave(true);
  }

  async function requestTailor(options?: {
    overrideCvText?: string;
    overrideLinks?: string[];
    overrideJd?: string;
  }) {
    const trimmedJd = (options?.overrideJd ?? jobDescription).trim();
    const useCvText = options?.overrideCvText ?? handoffCvText;
    const useLinks = options?.overrideLinks ?? handoffLinks;

    if (!file && !useCvText.trim()) {
      setError('Lütfen düzenlemek için bir PDF CV dosyası yükleyin.');
      return;
    }

    if (trimmedJd.length < JD_MIN_CHARS) {
      setError(`İş ilanı metni en az ${JD_MIN_CHARS} karakter olmalıdır.`);
      return;
    }
    if (trimmedJd.length > JD_MAX_CHARS) {
      setError(`İş ilanı metni en fazla ${JD_MAX_CHARS} karakter olabilir.`);
      return;
    }

    setError(null);
    setTailoring(true);
    setShowPdfWarning(false);

    try {
      let response: Response;

      if (file && !options?.overrideCvText) {
        const formData = new FormData();
        formData.append('cv', file);
        formData.append('jobDescription', trimmedJd);
        formData.append('confirmedSkills', JSON.stringify(confirmedSkills));
        formData.append('targetLanguage', targetLanguage);

        response = await fetch('/api/tailor', {
          method: 'POST',
          body: formData,
        });
      } else {
        response = await fetch('/api/tailor', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            cvText: useCvText,
            cvLinks: useLinks,
            jobDescription: trimmedJd,
            confirmedSkills,
            targetLanguage,
          }),
        });
      }

      const payload = (await response.json().catch(() => null)) as TailorApiResponse | null;
      if (!payload) {
        setError('Sunucu yanıtı okunamadı. Lütfen tekrar deneyin.');
        return;
      }
      if (!payload.ok) {
        setError(payload.error.message);
        return;
      }

      setTailorResult(payload.data);
      setCv(payload.data.cv);
      setActiveJobDescription(trimmedJd);
      setPendingAiReweave(false);

      window.requestAnimationFrame(() => {
        studioRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } catch {
      setError('Sunucuya bağlanırken bir hata oluştu. Lütfen tekrar deneyin.');
    } finally {
      setTailoring(false);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void requestTailor();
  }

  function handleReset() {
    clearTailorHandoff();
    lastAppliedHandoffRef.current = null;
    setFile(null);
    setHandoffCvText('');
    setHandoffLinks([]);
    setHandoffFileName('');
    setPrefillGaps(null);
    setJobDescription('');
    setActiveJobDescription('');
    setConfirmedSkills([]);
    setPendingAiReweave(false);
    setTailorResult(null);
    setCv(null);
    setError(null);
    setShowPdfWarning(false);
  }

  function handlePdfClick() {
    if (!cv) return;
    if (placeholders.length > 0) {
      setShowPdfWarning(true);
      return;
    }
    printTailoredCvAsPdf(cv);
  }

  async function handleCopyPlainText() {
    if (!cv) return;
    try {
      await navigator.clipboard.writeText(serializeCvToPlainText(cv));
      setCopiedPlainText(true);
      window.setTimeout(() => setCopiedPlainText(false), 2000);
    } catch {
      // Pano izni yoksa sessizce geç
    }
  }

  function handleOpenInCoverLetter() {
    if (!cv) return;
    saveTailorHandoff({
      cvText: serializeCvToPlainText(cv),
      links: extractContactLinks(cv),
      fileName: handoffFileName || file?.name || 'tailored-cv.pdf',
      jobDescription: jdForScoring,
      keywordGaps: tailorResult?.suggestedAdditions,
      confirmedSkills,
      originalScore: liveDeterministic?.score,
      createdAt: new Date().toISOString(),
    });
    router.push('/cover-letter');
  }

  function handleOpenInInterviewPrep() {
    if (!cv) return;
    saveTailorHandoff({
      cvText: serializeCvToPlainText(cv),
      links: extractContactLinks(cv),
      fileName: handoffFileName || file?.name || 'tailored-cv.pdf',
      jobDescription: jdForScoring,
      keywordGaps: tailorResult?.suggestedAdditions,
      confirmedSkills,
      originalScore: liveDeterministic?.score,
      createdAt: new Date().toISOString(),
    });
    router.push('/interview-prep');
  }

  const jdLength = jobDescription.trim().length;
  const hasCvSource = Boolean(file) || Boolean(handoffCvText.trim());
  const canGenerate = hasCvSource && jdLength >= JD_MIN_CHARS && !tailoring;

  const scoreDelta =
    tailorResult && liveDeterministic
      ? liveDeterministic.score - tailorResult.originalDeterministic.score
      : 0;

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50">
      <SiteHeader />

      <main className="mx-auto max-w-7xl space-y-6 px-3.5 py-5 sm:space-y-8 sm:px-6 sm:py-8">
        {/* Başlık ve Kurulum Formu */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-4 dark:border-zinc-800">
            <div>
              <h1 className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                İlana Göre CV Düzenleyici Stüdyosu
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Gerçeğe sadık AI uyarlama, onaylı yetkinlik ekleme, canlı ATS skoru ve A4 PDF
                dışa aktarım
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <label
                htmlFor="tailor-language"
                className="font-medium text-zinc-600 dark:text-zinc-400"
              >
                CV Dili:
              </label>
              <select
                id="tailor-language"
                disabled={tailoring}
                value={targetLanguage}
                onChange={(e) => setTargetLanguage(e.target.value as TailorLanguage)}
                className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
              >
                <option value="auto">Otomatik (CV dili)</option>
                <option value="tr">Türkçe</option>
                <option value="en">İngilizce</option>
              </select>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              {handoffCvText && !file ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                      CV Kaynağı (Analizden Aktarıldı)
                    </span>
                    <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      Hazır
                    </span>
                  </div>
                  <div className="flex min-h-[188px] flex-col justify-between rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-700/40 dark:bg-emerald-950/20">
                    <div>
                      <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {handoffFileName || 'Aktarılan Özgeçmiş'}
                      </p>
                      <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                        Hibrit Analiz ekranından çıkarılan temiz CV metni ve{' '}
                        {handoffLinks.length} gömülü bağlantı kullanıma hazır.
                      </p>
                    </div>
                    <div className="flex items-center justify-between border-t border-emerald-200/70 pt-3 dark:border-emerald-800/40">
                      <button
                        type="button"
                        disabled={tailoring}
                        onClick={() => {
                          setHandoffCvText('');
                          setHandoffLinks([]);
                          setHandoffFileName('');
                        }}
                        className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-300"
                      >
                        Bunun yerine yeni PDF yükle
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <CvUploadZone
                  file={file}
                  onFileChange={setFile}
                  disabled={tailoring}
                />
              )}
            </div>

            <div className="flex flex-col gap-2 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="tailor-job-description"
                  className="text-sm font-medium text-zinc-800 dark:text-zinc-200"
                >
                  Hedef İş İlanı Metni
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={tailoring}
                    onClick={() => setJobDescription(SAMPLE_JOB_DESCRIPTION)}
                    className="text-xs font-medium text-indigo-600 hover:text-indigo-700 disabled:opacity-50 dark:text-indigo-400 dark:hover:text-indigo-300"
                  >
                    Örnek İlan Doldur
                  </button>
                  <span
                    className={`text-xs ${
                      jdLength > 0 && jdLength < JD_MIN_CHARS
                        ? 'font-medium text-amber-600 dark:text-amber-400'
                        : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    {jdLength} / {JD_MAX_CHARS}
                  </span>
                </div>
              </div>

              <textarea
                id="tailor-job-description"
                rows={8}
                disabled={tailoring}
                maxLength={JD_MAX_CHARS}
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="CV'nizin uyarlanacağı iş ilanını buraya yapıştırın (en az 100 karakter)..."
                className="min-h-[188px] w-full resize-y rounded-xl border border-zinc-300 bg-zinc-50/50 p-3.5 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:bg-white focus:outline-none disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950/40 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-indigo-400 dark:focus:bg-zinc-950"
              />
            </div>
          </div>

          {/* Üretim Öncesi Eksik Yetkinlik Seçimi */}
          {(prefillGaps || confirmedSkills.length > 0) && !tailorResult && (
            <div className="mt-5 rounded-xl border border-zinc-200 bg-zinc-50/80 p-4 dark:border-zinc-800 dark:bg-zinc-950/50">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wide text-zinc-700 dark:text-zinc-300">
                    Gerçekten Sahip Olduğunuz Eksik Yetkinlikleri Seçin (&ldquo;Bende var,
                    ekle&rdquo;)
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Yalnızca gerçekten bildiğiniz teknolojileri işaretleyin; AI bunları CV&apos;ye
                    doğal biçimde dahil eder.
                  </p>
                </div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  {confirmedSkills.length} seçili
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {prefillGaps?.mustHave.map((skill) => {
                  const selected = confirmedSkillKeys.has(skill.toLocaleLowerCase('tr-TR'));
                  return (
                    <button
                      key={`pre-must-${skill}`}
                      type="button"
                      onClick={() => togglePreGenerationSkill(skill)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                        selected
                          ? 'border-emerald-500 bg-emerald-600 text-white'
                          : 'border-rose-200 bg-white text-rose-700 hover:bg-rose-50 dark:border-rose-800/60 dark:bg-zinc-900 dark:text-rose-300'
                      }`}
                    >
                      {selected ? `✓ ${skill}` : `+ ${skill} (Kritik)`}
                    </button>
                  );
                })}
                {prefillGaps?.niceToHave.map((skill) => {
                  const selected = confirmedSkillKeys.has(skill.toLocaleLowerCase('tr-TR'));
                  return (
                    <button
                      key={`pre-nice-${skill}`}
                      type="button"
                      onClick={() => togglePreGenerationSkill(skill)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                        selected
                          ? 'border-emerald-500 bg-emerald-600 text-white'
                          : 'border-amber-200 bg-white text-amber-700 hover:bg-amber-50 dark:border-amber-800/60 dark:bg-zinc-900 dark:text-amber-300'
                      }`}
                    >
                      {selected ? `✓ ${skill}` : `+ ${skill}`}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-300"
            >
              {error}
            </div>
          )}

          <div className="mt-5 flex flex-col-reverse gap-3 border-t border-zinc-100 pt-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between dark:border-zinc-800">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              AI mevcut deneyimlerinizi silmez; olmayan metrikleri <code className="font-mono">[%X]</code>{' '}
              yer tutucusuyla işaretler.
            </p>

            <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row sm:items-center sm:gap-3">
              <button
                type="button"
                disabled={tailoring}
                onClick={handleReset}
                className="min-h-[44px] w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-50 sm:w-auto dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Temizle
              </button>

              <button
                type="submit"
                disabled={!canGenerate}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              >
                {tailoring && (
                  <span
                    className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
                    aria-hidden="true"
                  />
                )}
                {tailoring
                  ? 'Gemini AI CV taslağını hazırlıyor...'
                  : tailorResult
                    ? "CV'yi Yeniden Uyarla"
                    : "İlana Göre CV'yi Düzenle"}
              </button>
            </div>
          </div>
        </form>

        {/* Düzenleyici Stüdyosu */}
        {tailorResult && cv && liveDeterministic && (
          <div ref={studioRef} className="space-y-6 scroll-mt-20">
            {/* Üst Canlı Etki & Dışa Aktarma Çubuğu */}
            <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                {/* Önce -> Şimdi ATS Skoru */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                      Canlı Deterministik ATS Skoru
                    </span>
                    <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                      Önce: {tailorResult.originalDeterministic.score}
                    </span>
                    <span aria-hidden="true" className="text-zinc-400">
                      →
                    </span>
                    <span className="rounded-md bg-emerald-50 px-2.5 py-0.5 text-sm font-bold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800">
                      Şimdi: {liveDeterministic.score} / 100
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                        scoreDelta > 0
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200'
                          : scoreDelta < 0
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-200'
                            : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                      }`}
                    >
                      {scoreDelta > 0 ? `+${scoreDelta}` : scoreDelta} puan
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                    <span className="rounded-md bg-zinc-50 px-2.5 py-1 ring-1 ring-zinc-200 dark:bg-zinc-950 dark:ring-zinc-800">
                      Anahtar Kelime:{' '}
                      <strong className="text-zinc-900 dark:text-zinc-100">
                        {tailorResult.originalDeterministic.keywords.score} →{' '}
                        {liveDeterministic.keywords.score}
                      </strong>
                    </span>
                    <span className="rounded-md bg-zinc-50 px-2.5 py-1 ring-1 ring-zinc-200 dark:bg-zinc-950 dark:ring-zinc-800">
                      Metrik Yoğunluğu:{' '}
                      <strong className="text-zinc-900 dark:text-zinc-100">
                        {tailorResult.originalDeterministic.metrics.score} →{' '}
                        {liveDeterministic.metrics.score}
                      </strong>
                    </span>
                    <span className="rounded-md bg-zinc-50 px-2.5 py-1 ring-1 ring-zinc-200 dark:bg-zinc-950 dark:ring-zinc-800">
                      Yapı &amp; Bağlantılar:{' '}
                      <strong className="text-zinc-900 dark:text-zinc-100">
                        {tailorResult.originalDeterministic.structure.score} →{' '}
                        {liveDeterministic.structure.score}
                      </strong>
                    </span>
                    {placeholders.length > 0 ? (
                      <span className="rounded-md bg-amber-50 px-2.5 py-1 font-medium text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800">
                        ⚠ {placeholders.length} yer tutucu kaldı ({placeholders[0]})
                      </span>
                    ) : (
                      <span className="rounded-md bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800">
                        ✓ Tüm metrikler tamamlandı
                      </span>
                    )}
                  </div>
                </div>

                {/* Dışa Aktarma Butonları */}
                <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-2.5">
                  <button
                    type="button"
                    onClick={handlePdfClick}
                    className="col-span-2 inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 sm:col-span-1"
                  >
                    <span>ATS Uyumlu PDF İndir</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadMarkdownFile(cv)}
                    className="min-h-[38px] rounded-xl border border-zinc-300 bg-white px-3 py-2 text-center text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 sm:px-3.5 sm:py-2.5 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    Markdown (.md)
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyPlainText()}
                    className="min-h-[38px] rounded-xl border border-zinc-300 bg-white px-3 py-2 text-center text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 sm:px-3.5 sm:py-2.5 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    {copiedPlainText ? 'Kopyalandı ✓' : 'Metni Kopyala'}
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenInCoverLetter}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-3 py-2 text-center text-xs font-semibold text-white shadow-xs transition-colors hover:bg-amber-700 sm:px-3.5 sm:py-2.5"
                  >
                    <span>Ön Yazı Oluştur</span>
                    <span aria-hidden="true">→</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenInInterviewPrep}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-3 py-2 text-center text-xs font-semibold text-white shadow-xs transition-colors hover:bg-violet-700 sm:px-3.5 sm:py-2.5"
                  >
                    <span>Mülakat Provası</span>
                    <span aria-hidden="true">→</span>
                  </button>
                </div>
              </div>

              {/* Yer tutucu uyarısı (yalnızca kullanıcı PDF'e bastığında placeholder varsa açılır) */}
              {showPdfWarning && placeholders.length > 0 && (
                <div
                  role="alert"
                  className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200"
                >
                  <p>
                    CV&apos;nizde henüz doldurulmamış{' '}
                    <strong>{placeholders.length} yer tutucu</strong> ({placeholders.slice(0, 3).join(', ')})
                    bulunuyor. PDF indirmeden önce bunları gerçek sayılarınızla değiştirmeniz önerilir.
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
                        printTailoredCvAsPdf(cv);
                      }}
                      className="rounded-lg bg-amber-700 px-3 py-1.5 font-semibold text-white hover:bg-amber-800"
                    >
                      Yine de PDF İndir
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* Üretim Sonrası "Bende var, ekle" Paneli */}
            {(tailorResult.suggestedAdditions.mustHave.length > 0 ||
              tailorResult.suggestedAdditions.niceToHave.length > 0 ||
              pendingAiReweave) && (
              <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                      İlandaki Eksik Yetkinlikler (&ldquo;Bende var, ekle&rdquo;)
                    </h2>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Sahip olduğunuz bir yetkinliğe tıkladığınızda CV yeteneklerinize anında
                      eklenir ve canlı ATS skorunuz yükselir.
                    </p>
                  </div>

                  {pendingAiReweave && (
                    <button
                      type="button"
                      disabled={tailoring}
                      onClick={() =>
                        void requestTailor({
                          overrideCvText: tailorResult.originalCvText,
                          overrideLinks: tailorResult.originalLinks,
                          overrideJd: jdForScoring,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:opacity-50"
                    >
                      <span>Seçili Yetkinliklerle AI Metnini Yeniden Uyarla</span>
                    </button>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {tailorResult.suggestedAdditions.mustHave.map((skill) => {
                    const added =
                      cvSkillKeys.has(skill.toLocaleLowerCase('tr-TR')) ||
                      confirmedSkillKeys.has(skill.toLocaleLowerCase('tr-TR'));
                    return (
                      <button
                        key={`post-must-${skill}`}
                        type="button"
                        disabled={added}
                        onClick={() => handleConfirmSuggestedSkillInStudio(skill)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                          added
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'border-rose-200 bg-rose-50/70 text-rose-700 hover:bg-rose-100 dark:border-rose-800/60 dark:bg-rose-950/30 dark:text-rose-300'
                        }`}
                      >
                        {added ? `✓ ${skill} (Eklendi)` : `+ ${skill} · Kritik`}
                      </button>
                    );
                  })}

                  {tailorResult.suggestedAdditions.niceToHave.map((skill) => {
                    const added =
                      cvSkillKeys.has(skill.toLocaleLowerCase('tr-TR')) ||
                      confirmedSkillKeys.has(skill.toLocaleLowerCase('tr-TR'));
                    return (
                      <button
                        key={`post-nice-${skill}`}
                        type="button"
                        disabled={added}
                        onClick={() => handleConfirmSuggestedSkillInStudio(skill)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                          added
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'border-amber-200 bg-amber-50/70 text-amber-800 hover:bg-amber-100 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-300'
                        }`}
                      >
                        {added ? `✓ ${skill} (Eklendi)` : `+ ${skill}`}
                      </button>
                    );
                  })}
                </div>

                {/* Özel yetkinlik ekleme */}
                <div className="mt-3 flex max-w-md gap-2">
                  <input
                    type="text"
                    value={customSkillInput}
                    onChange={(e) => setCustomSkillInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomSkill();
                      }
                    }}
                    placeholder="Listede olmayan başka bir yetkinliğiniz varsa ekleyin..."
                    className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomSkill}
                    className="min-h-[38px] shrink-0 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                  >
                    + Ekle
                  </button>
                </div>
              </section>
            )}

            {/* Açılır/Kapanır AI Uyarlama Özeti */}
            {tailorResult.changeNotes.length > 0 && (
              <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <button
                  type="button"
                  onClick={() => setShowChangeNotes((prev) => !prev)}
                  className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3.5 text-left sm:px-5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                      {tailorResult.changeNotes.length} Değişiklik Notu
                    </span>
                    <span className="text-xs font-semibold text-zinc-900 sm:text-sm dark:text-zinc-100">
                      AI Uyarlama Özeti ({tailorResult.meta.model} · {tailorResult.meta.latencyMs} ms)
                    </span>
                  </div>
                  <span className="shrink-0 text-xs font-medium text-indigo-600 dark:text-indigo-400">
                    {showChangeNotes ? 'Gizle ▲' : 'Detayları Gör ▼'}
                  </span>
                </button>

                {showChangeNotes && (
                  <div className="grid gap-3 border-t border-zinc-100 p-4 sm:p-5 md:grid-cols-2 dark:border-zinc-800">
                    {tailorResult.changeNotes.map((note, idx) => (
                      <div
                        key={`note-${idx}`}
                        className="rounded-xl border border-zinc-100 bg-zinc-50/70 p-3.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/50"
                      >
                        <p className="font-bold text-indigo-700 dark:text-indigo-300">
                          {note.section}
                        </p>
                        <p className="mt-1 font-medium text-zinc-800 dark:text-zinc-200">
                          {note.change}
                        </p>
                        <p className="mt-1 text-zinc-500 dark:text-zinc-400">
                          {note.reason}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Yapışkan Mobil Editör / Önizleme Sekmesi */}
            <div className="sticky top-[57px] z-20 -mx-3.5 flex gap-2 border-b border-zinc-200/80 bg-zinc-50/95 px-3.5 py-2 backdrop-blur-sm lg:hidden dark:border-zinc-800 dark:bg-zinc-950/95">
              <button
                type="button"
                onClick={() => setMobilePane('editor')}
                className={`min-h-[40px] flex-1 rounded-xl py-2 text-xs font-semibold transition-colors ${
                  mobilePane === 'editor'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'border border-zinc-200 bg-white text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300'
                }`}
              >
                Editör
              </button>
              <button
                type="button"
                onClick={() => setMobilePane('preview')}
                className={`min-h-[40px] flex-1 rounded-xl py-2 text-xs font-semibold transition-colors ${
                  mobilePane === 'preview'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'border border-zinc-200 bg-white text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300'
                }`}
              >
                Canlı Önizleme
              </button>
            </div>

            {/* 2 Sütunlu Editör + Canlı Önizleme */}
            <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
              <div
                className={`lg:col-span-6 ${
                  mobilePane === 'editor' ? 'block' : 'hidden lg:block'
                }`}
              >
                <CvTailorEditor
                  key={tailorResult.meta.createdAt}
                  cv={cv}
                  onChange={setCv}
                />
              </div>

              <div
                className={`lg:col-span-6 lg:sticky lg:top-20 ${
                  mobilePane === 'preview' ? 'block' : 'hidden lg:block'
                }`}
              >
                <CvDocumentPreview doc={cv} />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
