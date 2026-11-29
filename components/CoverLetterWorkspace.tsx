'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { CoverLetterEditor } from '@/components/CoverLetterEditor';
import { CoverLetterPreview } from '@/components/CoverLetterPreview';
import { CvUploadZone } from '@/components/CvUploadZone';
import { SiteHeader } from '@/components/SiteHeader';
import { JD_MAX_CHARS, JD_MIN_CHARS } from '@/lib/constants';
import {
  countCoverLetterWords,
  downloadCoverLetterMarkdown,
  extractCoverLetterPlaceholders,
  printCoverLetterAsPdf,
  serializeCoverLetterToPlainText,
} from '@/lib/coverLetterSerializer';
import { clearTailorHandoff, loadTailorHandoff } from '@/lib/sessionHandoff';
import type { KeywordGaps } from '@/types/analysis';
import type {
  CoverLetterApiResponse,
  CoverLetterDocument,
  CoverLetterLanguage,
  CoverLetterResult,
  CoverLetterTone,
} from '@/types/coverLetter';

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

const TONE_OPTIONS: Array<{
  value: CoverLetterTone;
  label: string;
  hint: string;
}> = [
  {
    value: 'professional',
    label: 'Kurumsal & Dengeli',
    hint: '~220–320 kelime · Dengeli ve kanıt odaklı',
  },
  {
    value: 'confident',
    label: 'İddialı & Etki Odaklı',
    hint: '~200–300 kelime · Güçlü sahiplik ve sonuç vurgusu',
  },
  {
    value: 'concise',
    label: 'Kısa & Öz',
    hint: '~140–210 kelime · Doğrudan ve yoğun',
  },
];

/** İlana özel, kanıt odaklı ön yazı üretme ve düzenleme stüdyosu */
export function CoverLetterWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [handoffCvText, setHandoffCvText] = useState('');
  const [handoffLinks, setHandoffLinks] = useState<string[]>([]);
  const [handoffFileName, setHandoffFileName] = useState('');
  const [prefillGaps, setPrefillGaps] = useState<KeywordGaps | null>(null);
  const [confirmedSkills, setConfirmedSkills] = useState<string[]>([]);

  const [jobDescription, setJobDescription] = useState('');
  const [activeJobDescription, setActiveJobDescription] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [tone, setTone] = useState<CoverLetterTone>('professional');
  const [targetLanguage, setTargetLanguage] = useState<CoverLetterLanguage>('auto');

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CoverLetterResult | null>(null);
  const [letter, setLetter] = useState<CoverLetterDocument | null>(null);

  const [showPdfWarning, setShowPdfWarning] = useState(false);
  const [copiedPlainText, setCopiedPlainText] = useState(false);
  const [mobilePane, setMobilePane] = useState<'editor' | 'preview'>('editor');

  const studioRef = useRef<HTMLDivElement>(null);
  const lastAppliedHandoffRef = useRef<string | null>(null);

  // `/analyze` veya `/tailor` ekranından gelen oturum aktarımını hydration ve Activity geçişlerinde güvenli biçimde yükle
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
      setResult(null);
      setLetter(null);
      setActiveJobDescription('');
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

  const liveWordCount = useMemo(() => {
    if (!letter) return 0;
    return countCoverLetterWords(letter);
  }, [letter]);

  const placeholders = useMemo(() => {
    if (!letter) return [];
    return extractCoverLetterPlaceholders(letter);
  }, [letter]);

  const confirmedSkillKeys = useMemo(
    () => new Set(confirmedSkills.map((s) => s.toLocaleLowerCase('tr-TR'))),
    [confirmedSkills],
  );

  const uniquePrefillSkills = useMemo(() => {
    if (!prefillGaps) return [];
    const seen = new Set<string>();
    const list: string[] = [];
    for (const raw of [...prefillGaps.mustHave, ...prefillGaps.niceToHave]) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      const key = trimmed.toLocaleLowerCase('tr-TR');
      if (seen.has(key)) continue;
      seen.add(key);
      list.push(trimmed);
    }
    return list;
  }, [prefillGaps]);

  function toggleSkill(skill: string) {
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

  async function requestCoverLetter(options?: {
    overrideTone?: CoverLetterTone;
    overrideCvText?: string;
    overrideLinks?: string[];
    overrideJd?: string;
  }) {
    const selectedTone = options?.overrideTone ?? tone;
    const trimmedJd = (options?.overrideJd ?? jobDescription).trim();
    const useCvText = options?.overrideCvText ?? handoffCvText;
    const useLinks = options?.overrideLinks ?? handoffLinks;

    if (!file && !useCvText.trim()) {
      setError('Lütfen ön yazı üretmek için bir PDF CV dosyası yükleyin.');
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
    setGenerating(true);
    setShowPdfWarning(false);

    try {
      let response: Response;

      if (file && !options?.overrideCvText) {
        const formData = new FormData();
        formData.append('cv', file);
        formData.append('jobDescription', trimmedJd);
        formData.append('companyName', companyName.trim());
        formData.append('recipientName', recipientName.trim());
        formData.append('tone', selectedTone);
        formData.append('targetLanguage', targetLanguage);
        formData.append('confirmedSkills', JSON.stringify(confirmedSkills));

        response = await fetch('/api/cover-letter', {
          method: 'POST',
          body: formData,
        });
      } else {
        response = await fetch('/api/cover-letter', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            cvText: useCvText,
            cvLinks: useLinks,
            jobDescription: trimmedJd,
            companyName: companyName.trim(),
            recipientName: recipientName.trim(),
            tone: selectedTone,
            targetLanguage,
            confirmedSkills,
          }),
        });
      }

      const payload = (await response.json().catch(() => null)) as CoverLetterApiResponse | null;
      if (!payload) {
        setError('Sunucu yanıtı okunamadı. Lütfen tekrar deneyin.');
        return;
      }
      if (!payload.ok) {
        setError(payload.error.message);
        return;
      }

      setTone(selectedTone);
      setResult(payload.data);
      setLetter(payload.data.letter);
      setActiveJobDescription(trimmedJd);

      window.requestAnimationFrame(() => {
        studioRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } catch {
      setError('Sunucuya bağlanırken bir hata oluştu. Lütfen tekrar deneyin.');
    } finally {
      setGenerating(false);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void requestCoverLetter();
  }

  function handleReset() {
    clearTailorHandoff();
    lastAppliedHandoffRef.current = null;
    setFile(null);
    setHandoffCvText('');
    setHandoffLinks([]);
    setHandoffFileName('');
    setPrefillGaps(null);
    setConfirmedSkills([]);
    setJobDescription('');
    setActiveJobDescription('');
    setCompanyName('');
    setRecipientName('');
    setTone('professional');
    setTargetLanguage('auto');
    setResult(null);
    setLetter(null);
    setError(null);
    setShowPdfWarning(false);
  }

  function handlePdfClick() {
    if (!letter) return;
    if (placeholders.length > 0) {
      setShowPdfWarning(true);
      return;
    }
    printCoverLetterAsPdf(letter);
  }

  async function handleCopyPlainText() {
    if (!letter) return;
    try {
      await navigator.clipboard.writeText(serializeCoverLetterToPlainText(letter));
      setCopiedPlainText(true);
      window.setTimeout(() => setCopiedPlainText(false), 2000);
    } catch {
      // Pano izni yoksa sessizce geç
    }
  }

  const jdLength = jobDescription.trim().length;
  const hasCvSource = Boolean(file) || Boolean(handoffCvText.trim());
  const canGenerate = hasCvSource && jdLength >= JD_MIN_CHARS && !generating;

  const wordStatus =
    liveWordCount >= 140 && liveWordCount <= 380
      ? {
          label: '✓ İdeal Uzunluk',
          cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800',
        }
      : liveWordCount < 140
        ? {
            label: 'Kısa Taslak',
            cls: 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800',
          }
        : {
            label: 'Uzun · Kısaltılabilir',
            cls: 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800',
          };

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50">
      <SiteHeader />

      <main className="mx-auto max-w-7xl space-y-6 px-3.5 py-5 sm:space-y-8 sm:px-6 sm:py-8">
        {/* Girdi ve Özelleştirme Formu */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-4 dark:border-zinc-800">
            <div>
              <h1 className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                İlana Özel Ön Yazı (Cover Letter) Stüdyosu
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                CV kanıtlarınız ile iş ilanındaki problemleri eşleştiren, klişeden uzak ve sıfır
                halüsinasyonlu ön yazı oluşturucu
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <label
                htmlFor="cover-letter-language"
                className="font-medium text-zinc-600 dark:text-zinc-400"
              >
                Dil:
              </label>
              <select
                id="cover-letter-language"
                disabled={generating}
                value={targetLanguage}
                onChange={(e) =>
                  setTargetLanguage(e.target.value as CoverLetterLanguage)
                }
                className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 focus:border-amber-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
              >
                <option value="auto">Otomatik (İlan dili)</option>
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
                      CV Kaynağı (Oturumdan Aktarıldı)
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
                        Önceki modülden aktarılan CV metni ve {handoffLinks.length} bağlantı ön
                        yazı kanıt çıkarımı için hazır.
                      </p>
                      {confirmedSkills.length > 0 && (
                        <p className="mt-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                          ✓ Onaylı ek yetkinlikler: {confirmedSkills.join(', ')}
                        </p>
                      )}
                    </div>
                    <div className="border-t border-emerald-200/70 pt-3 dark:border-emerald-800/40">
                      <button
                        type="button"
                        disabled={generating}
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
                  disabled={generating}
                />
              )}
            </div>

            <div className="flex flex-col gap-2 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="cl-job-description"
                  className="text-sm font-medium text-zinc-800 dark:text-zinc-200"
                >
                  Hedef İş İlanı Metni
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={generating}
                    onClick={() => setJobDescription(SAMPLE_JOB_DESCRIPTION)}
                    className="text-xs font-medium text-amber-700 hover:text-amber-800 disabled:opacity-50 dark:text-amber-400"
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
                id="cl-job-description"
                rows={8}
                disabled={generating}
                maxLength={JD_MAX_CHARS}
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Başvuracağınız iş ilanının sorumluluk ve beklentilerini buraya yapıştırın (en az 100 karakter)..."
                className="min-h-[188px] w-full resize-y rounded-xl border border-zinc-300 bg-zinc-50/50 p-3.5 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-amber-500 focus:bg-white focus:outline-none disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950/40 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-amber-400 dark:focus:bg-zinc-950"
              />
            </div>
          </div>

          {/* Şirket, Alıcı ve Ton Ayarları */}
          <div className="mt-5 grid gap-4 border-t border-zinc-100 pt-5 lg:grid-cols-12 dark:border-zinc-800">
            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-5">
              <div>
                <label
                  htmlFor="cl-company"
                  className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Şirket Adı (opsiyonel)
                </label>
                <input
                  id="cl-company"
                  type="text"
                  disabled={generating}
                  maxLength={120}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Örn. BulutTech A.Ş."
                  className="w-full rounded-xl border border-zinc-300 bg-zinc-50/50 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-amber-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/40 dark:text-zinc-100"
                />
              </div>

              <div>
                <label
                  htmlFor="cl-recipient"
                  className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Alıcı / Departman (opsiyonel)
                </label>
                <input
                  id="cl-recipient"
                  type="text"
                  disabled={generating}
                  maxLength={120}
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Örn. Mühendislik İşe Alım Ekibi"
                  className="w-full rounded-xl border border-zinc-300 bg-zinc-50/50 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-amber-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/40 dark:text-zinc-100"
                />
              </div>
            </div>

            <div className="lg:col-span-7">
              <span className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Anlatım Tonu
              </span>
              <div className="grid gap-2 sm:grid-cols-3">
                {TONE_OPTIONS.map((opt) => {
                  const selected = tone === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={generating}
                      onClick={() => setTone(opt.value)}
                      className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                        selected
                          ? 'border-amber-500 bg-amber-50/80 ring-1 ring-amber-300 dark:border-amber-500 dark:bg-amber-950/40 dark:ring-amber-700'
                          : 'border-zinc-200 bg-zinc-50/60 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950/40 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <span className="block text-xs font-bold text-zinc-900 dark:text-zinc-100">
                        {opt.label}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-zinc-500 dark:text-zinc-400">
                        {opt.hint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Önceki Analizden Gelen Eksik Yetkinlik Onayı */}
          {prefillGaps &&
            (prefillGaps.mustHave.length > 0 || prefillGaps.niceToHave.length > 0) && (
              <div className="mt-5 rounded-xl border border-zinc-200 bg-zinc-50/80 p-4 dark:border-zinc-800 dark:bg-zinc-950/50">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wide text-zinc-700 dark:text-zinc-300">
                      Ön Yazıda Vurgulanabilecek Eksik Yetkinlikler (&ldquo;Bende var, ekle&rdquo;)
                    </h2>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Gerçekten sahip olduğunuz yetkinlikleri seçerseniz ön yazı bu becerileri de
                      dikkate alır.
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    {confirmedSkills.length} seçili
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {uniquePrefillSkills.map((skill) => {
                    const selected = confirmedSkillKeys.has(
                      skill.toLocaleLowerCase('tr-TR'),
                    );
                    return (
                      <button
                        key={`cl-skill-${skill}`}
                        type="button"
                        onClick={() => toggleSkill(skill)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                          selected
                            ? 'border-emerald-500 bg-emerald-600 text-white'
                            : 'border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300'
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
              CV&apos;nizdeki gerçek proje ve metriklerden klişesiz başvuru mektubu üretilir.
            </p>

            <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row sm:items-center sm:gap-3">
              <button
                type="button"
                disabled={generating}
                onClick={handleReset}
                className="min-h-[44px] w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-50 sm:w-auto dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Temizle
              </button>

              <button
                type="submit"
                disabled={!canGenerate}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              >
                {generating && (
                  <span
                    className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
                    aria-hidden="true"
                  />
                )}
                {generating
                  ? 'Gemini AI ön yazıyı hazırlıyor...'
                  : result
                    ? 'Ön Yazıyı Yeniden Üret'
                    : 'İlana Özel Ön Yazı Oluştur'}
              </button>
            </div>
          </div>
        </form>

        {/* Stüdyo Sonucu */}
        {result && letter && (
          <div ref={studioRef} className="space-y-6 scroll-mt-20">
            {/* Canlı Durum, Ton Geçişi & Dışa Aktarma Çubuğu */}
            <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                      Canlı Ölçümler
                    </span>
                    <span className="rounded-md bg-zinc-100 px-2.5 py-1 text-xs font-bold text-zinc-800 dark:bg-zinc-800 dark:text-zinc-100">
                      {liveWordCount} kelime
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${wordStatus.cls}`}
                    >
                      {wordStatus.label}
                    </span>
                    {placeholders.length > 0 ? (
                      <span className="rounded-md bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800">
                        ⚠ {placeholders.length} yer tutucu ({placeholders[0]})
                      </span>
                    ) : (
                      <span className="rounded-md bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800">
                        ✓ Gönderime hazır
                      </span>
                    )}
                  </div>

                  {/* Tek tıkla farklı tonda yeniden üret */}
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="mr-1 font-medium text-zinc-500 dark:text-zinc-400">
                      Tonla Yeniden Üret:
                    </span>
                    {TONE_OPTIONS.map((opt) => (
                      <button
                        key={`quick-tone-${opt.value}`}
                        type="button"
                        disabled={generating}
                        onClick={() =>
                          void requestCoverLetter({
                            overrideTone: opt.value,
                            overrideCvText: result.originalCvText,
                            overrideLinks: result.originalLinks,
                            overrideJd: activeJobDescription || jobDescription.trim(),
                          })
                        }
                        className={`rounded-lg border px-2.5 py-1 font-medium transition-colors disabled:opacity-50 ${
                          letter.tone === opt.value
                            ? 'border-amber-500 bg-amber-50 text-amber-800 dark:border-amber-500 dark:bg-amber-950/50 dark:text-amber-200'
                            : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Dışa Aktarma Butonları */}
                <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-2.5">
                  <button
                    type="button"
                    onClick={handlePdfClick}
                    className="col-span-2 inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-amber-700 sm:col-span-1"
                  >
                    <span>A4 PDF İndir</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadCoverLetterMarkdown(letter)}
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
                </div>
              </div>

              {showPdfWarning && placeholders.length > 0 && (
                <div
                  role="alert"
                  className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200"
                >
                  <p>
                    Ön yazınızda henüz doldurulmamış{' '}
                    <strong>{placeholders.length} yer tutucu</strong> ({placeholders.slice(0, 3).join(', ')})
                    bulunuyor. PDF indirmeden önce düzenlemeniz önerilir.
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
                        printCoverLetterAsPdf(letter);
                      }}
                      className="rounded-lg bg-amber-700 px-3 py-1.5 font-semibold text-white hover:bg-amber-800"
                    >
                      Yine de PDF İndir
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* Kanıt Eşleşmeleri Kartı */}
            {result.evidenceHighlights.length > 0 && (
              <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                      CV Kanıt ↔ İlan Gereksinimi Eşleşmeleri
                    </h2>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Ön yazının hangi gerçek proje, metrik ve sorumluluklara dayandırıldığı
                    </p>
                  </div>
                  <span className="rounded-md bg-zinc-100 px-2.5 py-1 font-mono text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                    {result.meta.model} · {result.meta.latencyMs} ms
                  </span>
                </div>

                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {result.evidenceHighlights.map((item, idx) => (
                    <div
                      key={`ev-${idx}`}
                      className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/50"
                    >
                      <p className="font-bold text-amber-700 dark:text-amber-300">
                        İlan: {item.jdRequirement}
                      </p>
                      <p className="mt-1.5 font-medium text-zinc-800 dark:text-zinc-200">
                        CV Kanıtı: {item.cvEvidence}
                      </p>
                      <p className="mt-1 text-zinc-500 dark:text-zinc-400">
                        {item.howUsed}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Yapışkan Mobil Sekme Geçişi */}
            <div className="sticky top-[57px] z-20 -mx-3.5 flex gap-2 border-b border-zinc-200/80 bg-zinc-50/95 px-3.5 py-2 backdrop-blur-sm lg:hidden dark:border-zinc-800 dark:bg-zinc-950/95">
              <button
                type="button"
                onClick={() => setMobilePane('editor')}
                className={`min-h-[40px] flex-1 rounded-xl py-2 text-xs font-semibold transition-colors ${
                  mobilePane === 'editor'
                    ? 'bg-amber-600 text-white shadow-xs'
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
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'border border-zinc-200 bg-white text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300'
                }`}
              >
                Canlı Önizleme
              </button>
            </div>

            {/* 2 Sütunlu Editör + Önizleme */}
            <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
              <div
                className={`lg:col-span-6 ${
                  mobilePane === 'editor' ? 'block' : 'hidden lg:block'
                }`}
              >
                <CoverLetterEditor letter={letter} onChange={setLetter} />
              </div>

              <div
                className={`lg:col-span-6 lg:sticky lg:top-20 ${
                  mobilePane === 'preview' ? 'block' : 'hidden lg:block'
                }`}
              >
                <CoverLetterPreview doc={letter} />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
