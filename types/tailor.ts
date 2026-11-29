import type { DeterministicBreakdown, KeywordGaps } from '@/types/analysis';

/** Kullanıcının CV uyarlama sırasında seçebileceği hedef dil seçeneği */
export type TailorLanguage = 'auto' | 'tr' | 'en';

/** Üretilen yapılandırılmış CV belgesinin dili */
export type CvDocumentLanguage = 'tr' | 'en';

/** Yapılandırılmış CV iletişim bilgileri */
export interface TailoredCvContact {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  github: string;
  website: string;
}

/** Yapılandırılmış CV iş deneyimi kalemi */
export interface TailoredCvExperienceItem {
  company: string;
  role: string;
  location: string;
  period: string;
  bullets: string[];
}

/** Yapılandırılmış CV proje kalemi */
export interface TailoredCvProjectItem {
  name: string;
  techStack: string;
  link: string;
  bullets: string[];
}

/** Kategori bazlı teknik yetenek grubu */
export interface TailoredCvSkillCategory {
  category: string;
  items: string[];
}

/** Yapılandırılmış CV eğitim kalemi */
export interface TailoredCvEducationItem {
  institution: string;
  degree: string;
  period: string;
  details: string;
}

/** Yapılandırılmış CV yabancı dil kalemi */
export interface TailoredCvLanguageItem {
  language: string;
  level: string;
}

/** Tek sütunlu A4 CV görsel şablon seçeneği */
export type CvTemplateId = 'classic' | 'modern';

/** İnteraktif editör ve ATS PDF motorunun ortak CV belge modeli */
export interface TailoredCvDocument {
  language: CvDocumentLanguage;
  contact: TailoredCvContact;
  summary: string;
  experience: TailoredCvExperienceItem[];
  projects: TailoredCvProjectItem[];
  skillCategories: TailoredCvSkillCategory[];
  education: TailoredCvEducationItem[];
  certifications: string[];
  languages?: TailoredCvLanguageItem[];
}

/** AI uyarlama sırasında yapılan değişikliğin gerekçeli özeti */
export interface TailorChangeNote {
  section: string;
  change: string;
  reason: string;
}

/** Adayın sahip olması halinde CV'ye ekleyebileceği ilandaki eksik yetkinlikler */
export interface SuggestedSkillAdditions {
  mustHave: string[];
  niceToHave: string[];
}

/** Gemini Structured Output'tan dönen ham CV uyarlama çıktısı */
export interface GeminiTailorOutput {
  cv: TailoredCvDocument;
  changeNotes: TailorChangeNote[];
  suggestedAdditions: SuggestedSkillAdditions;
}

/** `/api/tailor` endpoint'inden dönen tam CV uyarlama sonucu */
export interface TailorResult {
  cv: TailoredCvDocument;
  changeNotes: TailorChangeNote[];
  suggestedAdditions: SuggestedSkillAdditions;
  originalDeterministic: DeterministicBreakdown;
  originalCvText: string;
  originalLinks: string[];
  meta: {
    model: string;
    latencyMs: number;
    createdAt: string;
  };
}

/** `/api/tailor` hata kodları */
export type TailorErrorCode =
  | 'INVALID_INPUT'
  | 'PDF_PARSE_FAILED'
  | 'RATE_LIMITED'
  | 'LLM_FAILED'
  | 'INTERNAL_ERROR';

/** `/api/tailor` standart API yanıt sözleşmesi */
export type TailorApiResponse =
  | { ok: true; data: TailorResult }
  | { ok: false; error: { code: TailorErrorCode; message: string } };

/** `/analyze` ve `/tailor` sayfalarından sonraki modüllere aktarılan oturum verisi */
export interface TailorSessionHandoff {
  cvText: string;
  links: string[];
  fileName: string;
  jobDescription: string;
  keywordGaps?: KeywordGaps;
  confirmedSkills?: string[];
  originalScore?: number;
  createdAt: string;
}
