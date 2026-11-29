/** Ön yazı üretimi sırasında seçilebilecek hedef dil */
export type CoverLetterLanguage = 'auto' | 'tr' | 'en';

/** Üretilen ön yazı belgesinin kesin dili */
export type CoverLetterDocLanguage = 'tr' | 'en';

/** Ön yazı ton seçimi */
export type CoverLetterTone = 'professional' | 'confident' | 'concise';

/** Ön yazı üst başlık ve alıcı bilgileri */
export interface CoverLetterHeader {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  github: string;
  website: string;
  recipientName: string;
  companyName: string;
  targetRole: string;
  dateLabel: string;
}

/** İlan beklentisi ile CV'deki somut kanıt arasındaki eşleşme açıklaması */
export interface CoverLetterEvidenceHighlight {
  jdRequirement: string;
  cvEvidence: string;
  howUsed: string;
}

/** İnteraktif ön yazı editörü ve A4 PDF motorunun ortak belge modeli */
export interface CoverLetterDocument {
  language: CoverLetterDocLanguage;
  tone: CoverLetterTone;
  header: CoverLetterHeader;
  subjectLine: string;
  salutation: string;
  openingParagraph: string;
  bodyParagraphs: string[];
  closingParagraph: string;
  signOff: string;
}

/** Gemini Structured Output'tan dönen ham ön yazı çıktısı */
export interface GeminiCoverLetterOutput {
  letter: CoverLetterDocument;
  evidenceHighlights: CoverLetterEvidenceHighlight[];
}

/** `/api/cover-letter` endpoint'inden dönen tam sonuç */
export interface CoverLetterResult {
  letter: CoverLetterDocument;
  evidenceHighlights: CoverLetterEvidenceHighlight[];
  originalCvText: string;
  originalLinks: string[];
  meta: {
    model: string;
    latencyMs: number;
    wordCount: number;
    createdAt: string;
  };
}

/** `/api/cover-letter` hata kodları */
export type CoverLetterErrorCode =
  | 'INVALID_INPUT'
  | 'PDF_PARSE_FAILED'
  | 'RATE_LIMITED'
  | 'LLM_FAILED'
  | 'INTERNAL_ERROR';

/** `/api/cover-letter` standart API yanıt sözleşmesi */
export type CoverLetterApiResponse =
  | { ok: true; data: CoverLetterResult }
  | { ok: false; error: { code: CoverLetterErrorCode; message: string } };
