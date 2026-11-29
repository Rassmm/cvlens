/** Mülakat oturumu üretiminde seçilebilecek hedef dil */
export type InterviewPrepLanguage = 'auto' | 'tr' | 'en';

/** Üretilen mülakat oturumu belgesinin kesin dili */
export type InterviewDocLanguage = 'tr' | 'en';

/** Mülakat simülasyonu odak modu */
export type InterviewFocusMode = 'mixed' | 'technical' | 'architecture' | 'behavioral';

/** Mülakat derinlik / zorluk modu */
export type InterviewDifficulty = 'standard' | 'deep' | 'pressure';

/** Tek bir mülakat sorusunun kategorisi */
export type InterviewQuestionCategory =
  | 'technical'
  | 'project_deep_dive'
  | 'system_design'
  | 'gap_probe'
  | 'behavioral_star';

/** Soru zorluk derecesi */
export type InterviewQuestionDifficulty = 'medium' | 'hard';

/** Üretilen tekil teknik veya davranışsal mülakat sorusu */
export interface InterviewQuestion {
  id: string;
  category: InterviewQuestionCategory;
  difficulty: InterviewQuestionDifficulty;
  targetSkill: string;
  question: string;
  whyAsked: string;
  followUpPrompt: string;
  expectedSignals: string[];
  redFlags: string[];
  sampleAnswerOutline: string;
}

/** Adayın mülakat sonunda mülakatçıya yöneltebileceği stratejik soru */
export interface ReverseInterviewQuestion {
  question: string;
  purpose: string;
}

/** Tüm mülakat hazırlık ve simülasyon oturumu modeli */
export interface InterviewPrepSession {
  language: InterviewDocLanguage;
  candidateName: string;
  targetRole: string;
  focusMode: InterviewFocusMode;
  difficulty: InterviewDifficulty;
  readinessSummary: string;
  focusAreas: string[];
  questions: InterviewQuestion[];
  questionsToAskInterviewer: ReverseInterviewQuestion[];
}

/** Gemini Structured Output'tan dönen ham mülakat oturumu çıktısı */
export interface GeminiInterviewPrepOutput {
  session: InterviewPrepSession;
}

/** `/api/interview-prep` endpoint'inden dönen tam oturum sonucu */
export interface InterviewPrepResult {
  session: InterviewPrepSession;
  originalCvText: string;
  originalLinks: string[];
  meta: {
    model: string;
    latencyMs: number;
    questionCount: number;
    createdAt: string;
  };
}

/** Aday cevabının AI değerlendirme kararı */
export type AnswerVerdict = 'strong' | 'solid' | 'needs_work';

/** Tekil cevaba verilen yapılandırılmış AI mülakatçı değerlendirmesi */
export interface InterviewAnswerEvaluation {
  score: number;
  verdict: AnswerVerdict;
  strengths: string[];
  missingPoints: string[];
  improvedAnswer: string;
  followUpQuestion: string;
}

/** `/api/interview-prep/evaluate` endpoint'inden dönen tam değerlendirme sonucu */
export interface EvaluateAnswerResult {
  questionId: string;
  candidateAnswer: string;
  evaluation: InterviewAnswerEvaluation;
  meta: {
    model: string;
    latencyMs: number;
    evaluatedAt: string;
  };
}

/** Mülakat simülatörü API hata kodları */
export type InterviewPrepErrorCode =
  | 'INVALID_INPUT'
  | 'PDF_PARSE_FAILED'
  | 'RATE_LIMITED'
  | 'LLM_FAILED'
  | 'INTERNAL_ERROR';

/** `/api/interview-prep` standart API yanıt sözleşmesi */
export type InterviewPrepApiResponse =
  | { ok: true; data: InterviewPrepResult }
  | { ok: false; error: { code: InterviewPrepErrorCode; message: string } };

/** `/api/interview-prep/evaluate` standart API yanıt sözleşmesi */
export type EvaluateAnswerApiResponse =
  | { ok: true; data: EvaluateAnswerResult }
  | { ok: false; error: { code: InterviewPrepErrorCode; message: string } };
