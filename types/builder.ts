import type {
  CvDocumentLanguage,
  TailoredCvDocument,
  TailoredCvExperienceItem,
  TailoredCvProjectItem,
  TailoredCvSkillCategory,
} from '@/types/tailor';

/** Kullanıcının kariyer seviyesi */
export type CareerLevel = 'student' | 'fresh_grad' | 'mid' | 'senior';

/** CV sihirbazı iletişim bilgileri girdisi */
export interface CvBuilderContactInput {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  website: string;
  github: string;
}

/** CV sihirbazı ham iş/staj deneyimi girdisi */
export interface CvBuilderExperienceInput {
  role: string;
  company: string;
  period: string;
  location: string;
  rawNotes: string;
}

/** CV sihirbazı ham proje / gönüllülük / ders çalışması girdisi */
export interface CvBuilderProjectInput {
  name: string;
  context: string;
  link: string;
  rawNotes: string;
}

/** CV sihirbazı eğitim girdisi */
export interface CvBuilderEducationInput {
  institution: string;
  degree: string;
  period: string;
  details: string;
}

/** CV sihirbazı yabancı dil girdisi */
export interface CvBuilderLanguageInput {
  language: string;
  level: string;
}

/** `POST /api/build-cv` istek gövdesi */
export interface CvBuilderRequestPayload {
  careerLevel: CareerLevel;
  targetRole?: string;
  targetSector?: string;
  targetLanguage: CvDocumentLanguage;
  contact: CvBuilderContactInput;
  aboutYou?: string;
  experience: CvBuilderExperienceInput[];
  projects: CvBuilderProjectInput[];
  education: CvBuilderEducationInput[];
  skills: string[];
  languages: CvBuilderLanguageInput[];
  certifications: string[];
}

export type CoachTipSection =
  | 'summary'
  | 'experience'
  | 'projects'
  | 'skills'
  | 'education'
  | 'general';

export type CoachTipPriority = 'high' | 'medium' | 'bonus';

/** AI koçunun bölüm bazlı iyileştirme / öne çıkarma tavsiyesi */
export interface CvCoachingTip {
  id: string;
  section: CoachTipSection;
  priority: CoachTipPriority;
  title: string;
  advice: string;
  exampleSnippet: string;
}

/** Kullanıcının girdiği bir beceriyi daha güçlü sunmak için detay önerisi */
export interface CvSkillBoost {
  skill: string;
  whyItMatters: string;
  whatToSpecify: string[];
  sampleFraming: string;
}

/** Gemini Structured Output'tan dönen tam sıfırdan CV + koçluk çıktısı */
export interface GeminiBuildCvOutput {
  cv: TailoredCvDocument;
  coachSummary: string;
  coachingTips: CvCoachingTip[];
  skillBoosts: CvSkillBoost[];
}

/** `/api/build-cv` başarılı sonuç verisi */
export interface BuildCvResult extends GeminiBuildCvOutput {
  meta: {
    model: string;
    latencyMs: number;
    createdAt: string;
  };
}

export type BuildCvErrorCode =
  | 'INVALID_INPUT'
  | 'RATE_LIMITED'
  | 'LLM_FAILED'
  | 'INTERNAL_ERROR';

/** `/api/build-cv` standart API yanıt sözleşmesi */
export type BuildCvApiResponse =
  | { ok: true; data: BuildCvResult }
  | { ok: false; error: { code: BuildCvErrorCode; message: string } };

/** Tekil bölüm güçlendirme türü */
export type EnhanceSectionType = 'summary' | 'experience' | 'project' | 'skills';

/** `POST /api/build-cv/enhance` istek gövdesi */
export interface EnhanceSectionRequestPayload {
  section: EnhanceSectionType;
  language: CvDocumentLanguage;
  careerLevel?: CareerLevel;
  targetRole?: string;
  targetSector?: string;
  summary?: string;
  experienceItem?: TailoredCvExperienceItem;
  projectItem?: TailoredCvProjectItem;
  skillCategories?: TailoredCvSkillCategory[];
  userGoal?: string;
}

/** Gemini bölüm güçlendirme yapılandırılmış çıktısı */
export interface GeminiEnhanceSectionOutput {
  improvedSummary?: string;
  improvedBullets?: string[];
  improvedSkillCategories?: TailoredCvSkillCategory[];
  explanation: string;
  tips: CvCoachingTip[];
}

/** `/api/build-cv/enhance` başarılı sonuç verisi */
export interface EnhanceSectionResult extends GeminiEnhanceSectionOutput {
  meta: {
    model: string;
    latencyMs: number;
  };
}

/** `/api/build-cv/enhance` standart API yanıt sözleşmesi */
export type EnhanceSectionApiResponse =
  | { ok: true; data: EnhanceSectionResult }
  | { ok: false; error: { code: BuildCvErrorCode; message: string } };
