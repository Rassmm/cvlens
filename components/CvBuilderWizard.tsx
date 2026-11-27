'use client';

import { useState } from 'react';
import type { CareerLevel, CvBuilderRequestPayload } from '@/types/builder';

interface CvBuilderWizardProps {
  draft: CvBuilderRequestPayload;
  onChange: (next: CvBuilderRequestPayload) => void;
  onSubmit: () => void;
  loading: boolean;
  error: string | null;
  hasGeneratedCv?: boolean;
  onReturnToStudio?: () => void;
}

type WizardStepKey = 'profile' | 'education' | 'experience' | 'projects' | 'skills';

const WIZARD_STEPS: Array<{
  key: WizardStepKey;
  title: string;
  shortTitle: string;
}> = [
  { key: 'profile', title: '1. Profil & Hedef', shortTitle: 'Profil' },
  { key: 'education', title: '2. Eğitim & Diller', shortTitle: 'Eğitim' },
  { key: 'experience', title: '3. Deneyim & Staj', shortTitle: 'Deneyim' },
  { key: 'projects', title: '4. Projeler & Kulüpler', shortTitle: 'Projeler' },
  { key: 'skills', title: '5. Yetenekler & Özet', shortTitle: 'Yetenekler' },
];

const CAREER_LEVEL_OPTIONS: Array<{
  value: CareerLevel;
  label: string;
  hint: string;
}> = [
  {
    value: 'student',
    label: 'Öğrenci / Stajyer',
    hint: 'Üniversite öğrencisi, staj veya ilk iş başvurusu',
  },
  {
    value: 'fresh_grad',
    label: 'Yeni Mezun',
    hint: '0–2 yıl deneyim, eğitim ve proje odaklı',
  },
  {
    value: 'mid',
    label: 'Deneyimli Uzman',
    hint: '2–6 yıl profesyonel iş deneyimi',
  },
  {
    value: 'senior',
    label: 'Kıdemli / Yönetici',
    hint: '6+ yıl deneyim, liderlik ve stratejik etki',
  },
];

const GENERAL_SKILL_SUGGESTIONS = [
  'Microsoft Excel',
  'PowerPoint & Sunum',
  'Proje Yönetimi',
  'Veri Analizi',
  'Canva',
  'Müşteri İlişkileri',
  'Python',
  'SQL',
  'Dijital Pazarlama',
  'Ekip Liderliği',
  'Problem Çözme',
  'Raporlama',
];

const LANGUAGE_LEVEL_OPTIONS = [
  'Anadil',
  'C2 (İleri / Yetkin)',
  'C1 (İleri)',
  'B2 (Orta-Üstü)',
  'B1 (Orta)',
  'A2 (Temel)',
  'A1 (Başlangıç)',
];

const INPUT_CLASS =
  'w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-sky-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-sky-400';

export function createEmptyBuilderDraft(): CvBuilderRequestPayload {
  return {
    careerLevel: 'student',
    targetRole: '',
    targetSector: '',
    targetLanguage: 'tr',
    contact: {
      fullName: '',
      email: '',
      phone: '',
      location: '',
      linkedin: '',
      website: '',
      github: '',
    },
    aboutYou: '',
    experience: [],
    projects: [],
    education: [
      {
        institution: '',
        degree: '',
        period: '',
        details: '',
      },
    ],
    skills: [],
    languages: [{ language: 'İngilizce', level: 'B2 (Orta-Üstü)' }],
    certifications: [],
  };
}

const STUDENT_SAMPLE_DRAFT: CvBuilderRequestPayload = {
  careerLevel: 'student',
  targetRole: 'İş Geliştirme / Ürün Yönetimi Stajyeri',
  targetSector: 'Teknoloji / SaaS',
  targetLanguage: 'tr',
  contact: {
    fullName: 'Zeynep Karahan',
    email: 'zeynep.karahan@example.com',
    phone: '+90 555 010 2030',
    location: 'İstanbul, Türkiye',
    linkedin: 'linkedin.com/in/zeynepkarahan',
    website: '',
    github: '',
  },
  aboutYou:
    'Endüstri Mühendisliği 3. sınıf öğrencisiyim. Girişimcilik kulübünde etkinlik koordinatörlüğü yaptım, veri analizi ve ürün geliştirme alanlarında staj arıyorum.',
  experience: [],
  projects: [
    {
      name: 'Kampüs İçi Yemek İsrafı Azaltma Projesi',
      context: 'Bitirme Ön Çalışması · Veri Analizi & Anket',
      link: '',
      rawNotes:
        'Okul yemekhanesinde öğrencilere anket yaptık ve haftalık porsiyon verilerini Excel ile inceledik. İsrafı azaltmak için ön sipariş sistemi fikri tasarlayıp bölüm hocalarına sunduk.',
    },
    {
      name: 'Üniversite Kariyer Zirvesi Organizasyonu',
      context: 'Girişimcilik Kulübü · Koordinasyon',
      link: '',
      rawNotes:
        'Şirketlerle sponsorluk görüşmeleri yaptım, konuşmacıları davet ettim ve 12 kişilik gönüllü ekiple kayıt masasını yönettim.',
    },
  ],
  education: [
    {
      institution: 'Marmara Üniversitesi',
      degree: 'Endüstri Mühendisliği (Lisans, 3. Sınıf)',
      period: '2023 - Devam Ediyor',
      details: 'GNO: 3.38 / 4.00 · İstatistik, Yöneylem Araştırması, Süreç Analizi',
    },
  ],
  skills: [
    'Microsoft Excel',
    'PowerPoint & Sunum',
    'Veri Analizi',
    'SQL',
    'Süreç İyileştirme',
    'Etkinlik Yönetimi',
    'İkna & İletişim',
  ],
  languages: [
    { language: 'İngilizce', level: 'B2 (Orta-Üstü)' },
    { language: 'Almanca', level: 'A2 (Temel)' },
  ],
  certifications: ['Google Proje Yönetimi Temelleri', 'İleri Excel ile Raporlama'],
};

const MARKETING_SAMPLE_DRAFT: CvBuilderRequestPayload = {
  careerLevel: 'mid',
  targetRole: 'Dijital Pazarlama & Büyüme Uzmanı',
  targetSector: 'E-Ticaret / Perakende',
  targetLanguage: 'tr',
  contact: {
    fullName: 'Mert Aydın',
    email: 'mert.aydin@example.com',
    phone: '+90 532 011 4455',
    location: 'Ankara, Türkiye',
    linkedin: 'linkedin.com/in/mertaydin',
    website: 'mertaydin.me',
    github: '',
  },
  aboutYou:
    '3 yıldır e-ticaret markalarının dijital reklam, içerik stratejisi ve dönüşüm optimizasyonu süreçlerini yönetiyorum.',
  experience: [
    {
      role: 'Dijital Pazarlama Uzmanı',
      company: 'ModaLine E-Ticaret',
      period: '2023 - 2026',
      location: 'Ankara',
      rawNotes:
        'Meta ve Google reklamlarını yönettim, aylık bütçeyi planladım. Ürün sayfalarının metinlerini ve kampanya görsellerini hazırlayıp satışları artırdım. Haftalık satış ve trafik raporlarını Excel ve Looker Studio ile yönetime sundum.',
    },
    {
      role: 'Sosyal Medya & İçerik Sorumlusu',
      company: 'Kreatif Ajans',
      period: '2021 - 2023',
      location: 'Ankara',
      rawNotes:
        '5 farklı müşteri hesabının içerik takvimini yönettim, influencer iş birlikleri kurdum ve etkileşimi büyüttüm.',
    },
  ],
  projects: [
    {
      name: 'Sezon Sonu Sepet Kurtarma E-posta Akışı',
      context: 'CRM & E-posta Otomasyonu',
      link: '',
      rawNotes:
        'Sepette ürün bırakan kullanıcılar için 3 adımlı e-posta senaryosu kurguladım ve A/B testi ile açılma oranlarını iyileştirdim.',
    },
  ],
  education: [
    {
      institution: 'Hacettepe Üniversitesi',
      degree: 'İşletme Lisans',
      period: '2017 - 2021',
      details: 'Pazarlama ve Tüketici Davranışları odak alanı',
    },
  ],
  skills: [
    'Google Ads',
    'Meta Ads',
    'SEO & İçerik Stratejisi',
    'Google Analytics 4',
    'Microsoft Excel',
    'E-posta Pazarlama',
    'A/B Testi',
  ],
  languages: [{ language: 'İngilizce', level: 'C1 (İleri)' }],
  certifications: ['Google Analytics (GA4) Sertifikası', 'Meta Blueprint Medya Planlama'],
};

/** Her sektörden kullanıcı ve öğrenciler için adım adım sıfırdan CV toplama sihirbazı */
export function CvBuilderWizard({
  draft,
  onChange,
  onSubmit,
  loading,
  error,
  hasGeneratedCv = false,
  onReturnToStudio,
}: CvBuilderWizardProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [skillInput, setSkillInput] = useState('');
  const [certInput, setCertInput] = useState('');
  const [langNameInput, setLangNameInput] = useState('');
  const [langLevelInput, setLangLevelInput] = useState('B2 (Orta-Üstü)');

  const activeStep = WIZARD_STEPS[stepIdx];
  const isStudentOrFresh =
    draft.careerLevel === 'student' || draft.careerLevel === 'fresh_grad';

  function updateContact(field: keyof CvBuilderRequestPayload['contact'], value: string) {
    onChange({
      ...draft,
      contact: {
        ...draft.contact,
        [field]: value,
      },
    });
  }

  function addSkillsFromString(raw: string) {
    const parts = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    const seen = new Set(draft.skills.map((s) => s.toLocaleLowerCase('tr-TR')));
    const next = [...draft.skills];
    for (const part of parts) {
      const key = part.toLocaleLowerCase('tr-TR');
      if (!seen.has(key)) {
        seen.add(key);
        next.push(part);
      }
    }
    onChange({ ...draft, skills: next });
  }

  function handleAddSkillInput() {
    if (!skillInput.trim()) return;
    addSkillsFromString(skillInput);
    setSkillInput('');
  }

  function handleAddCertInput() {
    const trimmed = certInput.trim();
    if (!trimmed) return;
    const exists = draft.certifications.some(
      (c) => c.toLocaleLowerCase('tr-TR') === trimmed.toLocaleLowerCase('tr-TR'),
    );
    if (!exists) {
      onChange({ ...draft, certifications: [...draft.certifications, trimmed] });
    }
    setCertInput('');
  }

  function handleAddLanguage() {
    const language = langNameInput.trim();
    if (!language) return;
    const exists = draft.languages.some(
      (l) => l.language.toLocaleLowerCase('tr-TR') === language.toLocaleLowerCase('tr-TR'),
    );
    if (!exists) {
      onChange({
        ...draft,
        languages: [...draft.languages, { language, level: langLevelInput }],
      });
    }
    setLangNameInput('');
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Üst Örnek Persona & Hızlı Doldurma Çubuğu */}
      <div className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-xs sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="space-y-0.5">
          <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Bilgilerinizi günlük dille girin, yapay zekâ profesyonel CV’ye dönüştürsün
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Cümle kurmakta zorlanmayın — kısa notlar yazmanız yeterli. İsterseniz örnek profillerle hemen deneyin:
          </p>
        </div>

        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
          {hasGeneratedCv && onReturnToStudio && (
            <button
              type="button"
              onClick={onReturnToStudio}
              className="col-span-2 min-h-[40px] rounded-xl border border-sky-300 bg-sky-50 px-3 py-1.5 text-center text-xs font-semibold text-sky-800 hover:bg-sky-100 sm:col-span-1 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-200"
            >
              Oluşturulan CV’ye Dön →
            </button>
          )}
          <button
            type="button"
            onClick={() => onChange(STUDENT_SAMPLE_DRAFT)}
            className="min-h-[38px] rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:border-sky-300 hover:bg-sky-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
          >
            🎓 Öğrenci Örneği
          </button>
          <button
            type="button"
            onClick={() => onChange(MARKETING_SAMPLE_DRAFT)}
            className="min-h-[38px] rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:border-sky-300 hover:bg-sky-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
          >
            💼 Pazarlama Örneği
          </button>
          <button
            type="button"
            onClick={() => {
              onChange(createEmptyBuilderDraft());
              setStepIdx(0);
            }}
            className="col-span-2 min-h-[38px] rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-800 sm:col-span-1 dark:border-zinc-700 dark:text-zinc-400"
          >
            Temizle
          </button>
        </div>
      </div>

      {/* Adım İlerleme Çubuğu */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between px-0.5 text-xs sm:hidden">
          <span className="font-semibold text-sky-700 dark:text-sky-300">
            Adım {stepIdx + 1} / {WIZARD_STEPS.length}
          </span>
          <span className="font-medium text-zinc-500 dark:text-zinc-400">
            {activeStep.shortTitle}
          </span>
        </div>

        <nav
          aria-label="CV Oluşturma Adımları"
          className="no-scrollbar flex flex-nowrap gap-2 overflow-x-auto pb-1 sm:grid sm:grid-cols-5 sm:overflow-visible sm:pb-0"
        >
          {WIZARD_STEPS.map((step, idx) => {
            const isActive = idx === stepIdx;
            const isCompleted = idx < stepIdx;
            return (
              <button
                key={step.key}
                type="button"
                onClick={() => setStepIdx(idx)}
                className={`flex min-h-[40px] shrink-0 items-center justify-between gap-2 whitespace-nowrap rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-all sm:shrink ${
                  isActive
                    ? 'border-sky-500 bg-sky-50 text-sky-900 shadow-xs dark:border-sky-400 dark:bg-sky-950/60 dark:text-sky-100'
                    : isCompleted
                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:text-emerald-300'
                      : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'
                }`}
              >
                <span>{step.title}</span>
                {isCompleted && <span aria-hidden="true">✓</span>}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Aktif Adım Kartı */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
        {activeStep.key === 'profile' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                1. Kariyer Seviyesi, Hedef ve İletişim Bilgileri
              </h2>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Kariyer seviyenize ve (isterseniz) hedeflediğiniz alana göre yapay zekâ hem CV yapısını hem de koçluk tiyolarını özelleştirir.
              </p>
            </div>

            {/* Kariyer Seviyesi */}
            <div>
              <p className="mb-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Şu anki durumunuz
              </p>
              <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                {CAREER_LEVEL_OPTIONS.map((opt) => {
                  const selected = draft.careerLevel === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onChange({ ...draft, careerLevel: opt.value })}
                      className={`rounded-xl border p-3 text-left transition-all ${
                        selected
                          ? 'border-sky-500 bg-sky-50/80 ring-1 ring-sky-500 dark:border-sky-400 dark:bg-sky-950/50'
                          : 'border-zinc-200 bg-zinc-50/60 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950/40'
                      }`}
                    >
                      <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                        {opt.label}
                      </p>
                      <p className="mt-1 text-[11px] leading-snug text-zinc-500 dark:text-zinc-400">
                        {opt.hint}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Opsiyonel Hedef Pozisyon, Sektör & Dil */}
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Hedef Pozisyon <span className="text-zinc-400">(opsiyonel)</span>
                </label>
                <input
                  type="text"
                  value={draft.targetRole ?? ''}
                  onChange={(e) => onChange({ ...draft, targetRole: e.target.value })}
                  placeholder="Örn. Pazarlama Stajyeri, Finans Analisti"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Sektör / Alan <span className="text-zinc-400">(opsiyonel)</span>
                </label>
                <input
                  type="text"
                  value={draft.targetSector ?? ''}
                  onChange={(e) => onChange({ ...draft, targetSector: e.target.value })}
                  placeholder="Örn. E-ticaret, Bankacılık, Sağlık"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  CV Dili
                </label>
                <div className="grid grid-cols-2 gap-2 rounded-xl border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-700 dark:bg-zinc-950">
                  {(['tr', 'en'] as const).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => onChange({ ...draft, targetLanguage: lang })}
                      className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                        draft.targetLanguage === lang
                          ? 'bg-sky-600 text-white shadow-xs'
                          : 'text-zinc-600 hover:bg-zinc-200/70 dark:text-zinc-400'
                      }`}
                    >
                      {lang === 'tr' ? 'Türkçe' : 'English'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* İletişim Bilgileri */}
            <div className="border-t border-zinc-200 pt-5 dark:border-zinc-800">
              <p className="mb-3 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                İletişim Bilgileri
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Ad Soyad <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={draft.contact.fullName}
                    onChange={(e) => updateContact('fullName', e.target.value)}
                    placeholder="Örn. Ayşe Yılmaz"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    E-posta
                  </label>
                  <input
                    type="email"
                    value={draft.contact.email}
                    onChange={(e) => updateContact('email', e.target.value)}
                    placeholder="ayse@example.com"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Telefon
                  </label>
                  <input
                    type="text"
                    value={draft.contact.phone}
                    onChange={(e) => updateContact('phone', e.target.value)}
                    placeholder="+90 5xx xxx xx xx"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Şehir / Konum
                  </label>
                  <input
                    type="text"
                    value={draft.contact.location}
                    onChange={(e) => updateContact('location', e.target.value)}
                    placeholder="Örn. İstanbul, Türkiye"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    LinkedIn <span className="text-zinc-400">(opsiyonel)</span>
                  </label>
                  <input
                    type="text"
                    value={draft.contact.linkedin}
                    onChange={(e) => updateContact('linkedin', e.target.value)}
                    placeholder="linkedin.com/in/kullanici"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Portföy / Web Sitesi / GitHub{' '}
                    <span className="text-zinc-400">(opsiyonel)</span>
                  </label>
                  <input
                    type="text"
                    value={draft.contact.website || draft.contact.github}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val.toLowerCase().includes('github.com')) {
                        onChange({
                          ...draft,
                          contact: { ...draft.contact, github: val, website: '' },
                        });
                      } else {
                        onChange({
                          ...draft,
                          contact: { ...draft.contact, website: val, github: '' },
                        });
                      }
                    }}
                    placeholder="Behance, kişisel site veya GitHub bağlantısı"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {activeStep.key === 'education' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                2. Eğitim, Yabancı Diller ve Sertifikalar
              </h2>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Özellikle öğrenciyseniz aldığınız öne çıkan dersleri, not ortalamanızı veya burs/derece bilgilerini detay kutusuna ekleyin.
              </p>
            </div>

            {/* Eğitim Kayıtları */}
            <div className="space-y-4">
              {draft.education.map((edu, idx) => (
                <div
                  key={`edu-step-${idx}`}
                  className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/40"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                      Eğitim #{idx + 1}
                    </span>
                    {draft.education.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          onChange({
                            ...draft,
                            education: draft.education.filter((_, i) => i !== idx),
                          })
                        }
                        className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300"
                      >
                        Sil
                      </button>
                    )}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      value={edu.institution}
                      onChange={(e) => {
                        const next = draft.education.map((item, i) =>
                          i === idx ? { ...item, institution: e.target.value } : item,
                        );
                        onChange({ ...draft, education: next });
                      }}
                      placeholder="Okul / Üniversite (örn. İstanbul Üniversitesi)"
                      className={INPUT_CLASS}
                    />
                    <input
                      type="text"
                      value={edu.degree}
                      onChange={(e) => {
                        const next = draft.education.map((item, i) =>
                          i === idx ? { ...item, degree: e.target.value } : item,
                        );
                        onChange({ ...draft, education: next });
                      }}
                      placeholder="Bölüm & Derece (örn. İşletme Lisans, 3. Sınıf)"
                      className={INPUT_CLASS}
                    />
                    <input
                      type="text"
                      value={edu.period}
                      onChange={(e) => {
                        const next = draft.education.map((item, i) =>
                          i === idx ? { ...item, period: e.target.value } : item,
                        );
                        onChange({ ...draft, education: next });
                      }}
                      placeholder="Dönem (örn. 2022 - Devam Ediyor)"
                      className={INPUT_CLASS}
                    />
                    <input
                      type="text"
                      value={edu.details}
                      onChange={(e) => {
                        const next = draft.education.map((item, i) =>
                          i === idx ? { ...item, details: e.target.value } : item,
                        );
                        onChange({ ...draft, education: next });
                      }}
                      placeholder="GNO, ilgili dersler, burs veya onur derecesi (opsiyonel)"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...draft,
                    education: [
                      ...draft.education,
                      { institution: '', degree: '', period: '', details: '' },
                    ],
                  })
                }
                className="w-full rounded-xl border border-dashed border-zinc-300 py-2.5 text-xs font-semibold text-zinc-700 hover:border-sky-400 hover:text-sky-700 dark:border-zinc-700 dark:text-zinc-300"
              >
                + Yeni Eğitim Ekle
              </button>
            </div>

            {/* Yabancı Diller */}
            <div className="border-t border-zinc-200 pt-5 dark:border-zinc-800">
              <p className="mb-2.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Yabancı Diller
              </p>
              <div className="mb-3 flex flex-wrap gap-2">
                {draft.languages.map((lang, idx) => (
                  <span
                    key={`wiz-lang-${idx}-${lang.language}`}
                    className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-800 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
                  >
                    <span>
                      <strong>{lang.language}</strong>
                      {lang.level ? ` · ${lang.level}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...draft,
                          languages: draft.languages.filter((_, i) => i !== idx),
                        })
                      }
                      className="text-zinc-400 hover:text-rose-600"
                      aria-label={`${lang.language} dilini kaldır`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={langNameInput}
                  onChange={(e) => setLangNameInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddLanguage();
                    }
                  }}
                  placeholder="Dil adı (örn. İngilizce, Almanca)"
                  className={`${INPUT_CLASS} min-w-0 flex-1`}
                />
                <select
                  value={langLevelInput}
                  onChange={(e) => setLangLevelInput(e.target.value)}
                  className={`${INPUT_CLASS} w-full sm:w-48`}
                >
                  {LANGUAGE_LEVEL_OPTIONS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAddLanguage}
                  className="min-h-[42px] w-full shrink-0 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 sm:w-auto dark:bg-zinc-100 dark:text-zinc-900"
                >
                  Dil Ekle
                </button>
              </div>
            </div>

            {/* Sertifikalar / Kurslar */}
            <div className="border-t border-zinc-200 pt-5 dark:border-zinc-800">
              <p className="mb-2.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Sertifikalar, Kurslar veya Eğitimler <span className="text-zinc-400">(opsiyonel)</span>
              </p>
              {draft.certifications.length > 0 && (
                <div className="mb-3 flex flex-wrap gap-2">
                  {draft.certifications.map((cert, idx) => (
                    <span
                      key={`wiz-cert-${idx}-${cert}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-800 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
                    >
                      <span>{cert}</span>
                      <button
                        type="button"
                        onClick={() =>
                          onChange({
                            ...draft,
                            certifications: draft.certifications.filter((_, i) => i !== idx),
                          })
                        }
                        className="text-zinc-400 hover:text-rose-600"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={certInput}
                  onChange={(e) => setCertInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCertInput();
                    }
                  }}
                  placeholder="Örn. Google Dijital Pazarlama Sertifikası, İleri Excel..."
                  className={`${INPUT_CLASS} min-w-0 flex-1`}
                />
                <button
                  type="button"
                  onClick={handleAddCertInput}
                  className="min-h-[42px] shrink-0 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
                >
                  Ekle
                </button>
              </div>
            </div>
          </div>
        )}

        {activeStep.key === 'experience' && (
          <div className="space-y-5">
            <div>
              <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                3. İş, Staj veya Part-Time Deneyimleri
              </h2>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Profesyonel cümle kurmanıza gerek yok; neler yaptığınızı kendi cümlelerinizle yazın, AI sizin yerinize güçlü CV maddelerine çevirsin.
              </p>
            </div>

            {isStudentOrFresh && draft.experience.length === 0 && (
              <div className="rounded-xl border border-sky-200 bg-sky-50/80 p-4 text-xs leading-relaxed text-sky-900 dark:border-sky-800/60 dark:bg-sky-950/30 dark:text-sky-200">
                <strong>Henüz iş veya staj deneyiminiz yoksa hiç sorun değil!</strong> Bu adımı boş bırakıp sonraki adımda okul projelerinizi, kulüp görevlerinizi veya gönüllü çalışmalarınızı ekleyebilirsiniz.
              </div>
            )}

            {draft.experience.map((exp, idx) => (
              <div
                key={`wiz-exp-${idx}`}
                className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/40"
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                    Deneyim #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...draft,
                        experience: draft.experience.filter((_, i) => i !== idx),
                      })
                    }
                    className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300"
                  >
                    Sil
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={exp.role}
                    onChange={(e) => {
                      const next = draft.experience.map((item, i) =>
                        i === idx ? { ...item, role: e.target.value } : item,
                      );
                      onChange({ ...draft, experience: next });
                    }}
                    placeholder="Pozisyon / Görev (örn. Pazarlama Stajyeri)"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={exp.company}
                    onChange={(e) => {
                      const next = draft.experience.map((item, i) =>
                        i === idx ? { ...item, company: e.target.value } : item,
                      );
                      onChange({ ...draft, experience: next });
                    }}
                    placeholder="Şirket / Kurum"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={exp.period}
                    onChange={(e) => {
                      const next = draft.experience.map((item, i) =>
                        i === idx ? { ...item, period: e.target.value } : item,
                      );
                      onChange({ ...draft, experience: next });
                    }}
                    placeholder="Tarih aralığı (örn. Haz 2025 - Eyl 2025)"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={exp.location}
                    onChange={(e) => {
                      const next = draft.experience.map((item, i) =>
                        i === idx ? { ...item, location: e.target.value } : item,
                      );
                      onChange({ ...draft, experience: next });
                    }}
                    placeholder="Şehir / Uzaktan (opsiyonel)"
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="mt-3">
                  <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Neler yaptınız? (Günlük dille kısa notlar yazın)
                  </label>
                  <textarea
                    rows={3}
                    value={exp.rawNotes}
                    onChange={(e) => {
                      const next = draft.experience.map((item, i) =>
                        i === idx ? { ...item, rawNotes: e.target.value } : item,
                      );
                      onChange({ ...draft, experience: next });
                    }}
                    placeholder="Örn. Müşteri maillerine baktım, Excel ile haftalık satış tablosu hazırladım ve kampanya dönemlerinde ekibe destek oldum."
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={() =>
                onChange({
                  ...draft,
                  experience: [
                    ...draft.experience,
                    { role: '', company: '', period: '', location: '', rawNotes: '' },
                  ],
                })
              }
              className="w-full rounded-xl border border-dashed border-zinc-300 py-3 text-xs font-semibold text-zinc-700 hover:border-sky-400 hover:text-sky-700 dark:border-zinc-700 dark:text-zinc-300"
            >
              + İş veya Staj Deneyimi Ekle
            </button>
          </div>
        )}

        {activeStep.key === 'projects' && (
          <div className="space-y-5">
            <div>
              <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                4. Projeler, Ders Çalışmaları, Kulüp &amp; Gönüllülük
              </h2>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Bitirme tezi, ders projesi, öğrenci kulübü etkinliği, gönüllü çalışma veya yürüttüğünüz bir kampanyayı ekleyebilirsiniz.
              </p>
            </div>

            {draft.projects.map((proj, idx) => (
              <div
                key={`wiz-proj-${idx}`}
                className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/40"
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                    Çalışma / Proje #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...draft,
                        projects: draft.projects.filter((_, i) => i !== idx),
                      })
                    }
                    className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300"
                  >
                    Sil
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={proj.name}
                    onChange={(e) => {
                      const next = draft.projects.map((item, i) =>
                        i === idx ? { ...item, name: e.target.value } : item,
                      );
                      onChange({ ...draft, projects: next });
                    }}
                    placeholder="Proje / Etkinlik Adı"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={proj.context}
                    onChange={(e) => {
                      const next = draft.projects.map((item, i) =>
                        i === idx ? { ...item, context: e.target.value } : item,
                      );
                      onChange({ ...draft, projects: next });
                    }}
                    placeholder="Rol / Araçlar (örn. Kulüp Etkinliği, Excel, Python)"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={proj.link}
                    onChange={(e) => {
                      const next = draft.projects.map((item, i) =>
                        i === idx ? { ...item, link: e.target.value } : item,
                      );
                      onChange({ ...draft, projects: next });
                    }}
                    placeholder="Varsa bağlantı (sunum, portföy, GitHub — opsiyonel)"
                    className={`${INPUT_CLASS} sm:col-span-2`}
                  />
                </div>

                <div className="mt-3">
                  <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Kısaca ne yaptınız ve ne sonuç çıktı?
                  </label>
                  <textarea
                    rows={3}
                    value={proj.rawNotes}
                    onChange={(e) => {
                      const next = draft.projects.map((item, i) =>
                        i === idx ? { ...item, rawNotes: e.target.value } : item,
                      );
                      onChange({ ...draft, projects: next });
                    }}
                    placeholder="Örn. 4 kişilik ekip ile şirketlerin müşteri memnuniyeti verisini analiz edip iyileştirme raporu sunduk."
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={() =>
                onChange({
                  ...draft,
                  projects: [
                    ...draft.projects,
                    { name: '', context: '', link: '', rawNotes: '' },
                  ],
                })
              }
              className="w-full rounded-xl border border-dashed border-zinc-300 py-3 text-xs font-semibold text-zinc-700 hover:border-sky-400 hover:text-sky-700 dark:border-zinc-700 dark:text-zinc-300"
            >
              + Proje, Ders Çalışması veya Kulüp Faaliyeti Ekle
            </button>
          </div>
        )}

        {activeStep.key === 'skills' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                5. Yetenekler ve Kendinizi Kısaca Anlatın
              </h2>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Bildiğiniz programları, teknik veya sosyal becerilerinizi ekleyin. AI bunları gruplayacak ve her beceriyi CV’de nasıl daha güçlü vurgulayacağınıza dair özel tiyolar verecek.
              </p>
            </div>

            {/* Yetenek Etiket Girişi */}
            <div>
              <label className="mb-2 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Yetenekleriniz ({draft.skills.length})
              </label>

              {draft.skills.length > 0 && (
                <div className="mb-3 flex flex-wrap gap-2">
                  {draft.skills.map((skill, idx) => (
                    <span
                      key={`wiz-skill-${idx}-${skill}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-900 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200"
                    >
                      <span>{skill}</span>
                      <button
                        type="button"
                        onClick={() =>
                          onChange({
                            ...draft,
                            skills: draft.skills.filter((_, i) => i !== idx),
                          })
                        }
                        className="text-sky-600 hover:text-rose-600 dark:text-sky-300"
                        aria-label={`${skill} yeteneğini çıkar`}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className="flex gap-2">
                <input
                  type="text"
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSkillInput();
                    }
                  }}
                  placeholder="Virgülle ayırarak yazın (örn. Excel, Sunum Teknikleri, AutoCAD, SQL)..."
                  className={`${INPUT_CLASS} min-w-0 flex-1`}
                />
                <button
                  type="button"
                  onClick={handleAddSkillInput}
                  className="min-h-[42px] shrink-0 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
                >
                  Ekle
                </button>
              </div>

              <div className="mt-3">
                <p className="mb-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  Hızlı ekle (size uyanlara tıklayın):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {GENERAL_SKILL_SUGGESTIONS.map((item) => {
                    const added = draft.skills.some(
                      (s) => s.toLocaleLowerCase('tr-TR') === item.toLocaleLowerCase('tr-TR'),
                    );
                    if (added) return null;
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => addSkillsFromString(item)}
                        className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50 px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:border-sky-400 hover:bg-sky-50 hover:text-sky-800 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                      >
                        + {item}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Kendinden Kısaca Bahset */}
            <div className="border-t border-zinc-200 pt-5 dark:border-zinc-800">
              <label className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Kendinizi birkaç cümleyle anlatın <span className="text-zinc-400">(opsiyonel)</span>
              </label>
              <textarea
                rows={4}
                value={draft.aboutYou ?? ''}
                onChange={(e) => onChange({ ...draft, aboutYou: e.target.value })}
                placeholder="Örn. İletişimi güçlü, yeni şeyler öğrenmeye açık bir 3. sınıf öğrencisiyim. Yaz dönemi için pazarlama veya iş geliştirme alanında staj arıyorum."
                className={INPUT_CLASS}
              />
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/40 dark:text-rose-200"
          >
            {error}
          </div>
        )}

        {/* Alt Gezinme & Oluştur Butonu */}
        <div className="mt-6 flex flex-col-reverse gap-2.5 border-t border-zinc-200 pt-5 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
          <button
            type="button"
            disabled={stepIdx === 0 || loading}
            onClick={() => setStepIdx((prev) => Math.max(0, prev - 1))}
            className="min-h-[44px] w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-center text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 sm:w-auto dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
          >
            ← Önceki Adım
          </button>

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5">
            {stepIdx < WIZARD_STEPS.length - 1 ? (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setStepIdx((prev) => Math.min(WIZARD_STEPS.length - 1, prev + 1))
                  }
                  className="min-h-[44px] w-full rounded-xl bg-zinc-900 px-5 py-2.5 text-center text-xs font-semibold text-white hover:bg-zinc-800 sm:order-2 sm:w-auto dark:bg-white dark:text-zinc-950"
                >
                  Sonraki Adım →
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={onSubmit}
                  className="min-h-[42px] w-full rounded-xl border border-sky-300 bg-sky-50 px-4 py-2.5 text-center text-xs font-semibold text-sky-800 hover:bg-sky-100 disabled:opacity-50 sm:order-1 sm:w-auto dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-200"
                >
                  {loading ? 'Hazırlanıyor...' : '✨ Şimdiki Bilgilerle CV Oluştur'}
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={loading}
                onClick={onSubmit}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-sky-700 disabled:opacity-50 sm:w-auto"
              >
                <span aria-hidden="true">{loading ? '⏳' : '✨'}</span>
                <span>{loading ? 'AI CV ve Tiyolar Hazırlanıyor...' : 'AI ile CV’mi Oluştur'}</span>
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
