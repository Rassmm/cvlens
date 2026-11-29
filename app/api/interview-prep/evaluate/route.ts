import { JD_MAX_CHARS } from '@/lib/constants';
import { GeminiAnalysisError } from '@/lib/geminiAnalyzer';
import { evaluateInterviewAnswerWithGemini } from '@/lib/geminiInterviewPrep';
import type {
  EvaluateAnswerApiResponse,
  InterviewDocLanguage,
  InterviewPrepErrorCode,
  InterviewQuestionCategory,
} from '@/types/interviewPrep';

const QUESTION_MIN_CHARS = 10;
const QUESTION_MAX_CHARS = 1000;
const ANSWER_MIN_CHARS = 15;
const ANSWER_MAX_CHARS = 5000;
const CV_TEXT_MAX_CHARS = 35_000;

/** Vercel Serverless / Fluid Compute için Gemini cevap değerlendirme zaman aşımı sınırı (saniye) */
export const maxDuration = 60;

const VALID_CATEGORIES = new Set<InterviewQuestionCategory>([
  'technical',
  'project_deep_dive',
  'system_design',
  'gap_probe',
  'behavioral_star',
]);

function errorResponse(
  code: InterviewPrepErrorCode,
  message: string,
  status: number,
): Response {
  const payload: EvaluateAnswerApiResponse = {
    ok: false,
    error: { code, message },
  };
  return Response.json(payload, { status });
}

function sanitizeSignals(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of input) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim().slice(0, 220);
    if (!trimmed) continue;
    const key = trimmed.toLocaleLowerCase('tr-TR');
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
    if (result.length >= 8) break;
  }

  return result;
}

/**
 * POST /api/interview-prep/evaluate
 * Adayın tekil bir mülakat sorusuna verdiği cevabı Gemini değerlendiricisiyle puanlar.
 */
export async function POST(request: Request): Promise<Response> {
  let body: Record<string, unknown>;
  try {
    const parsed = (await request.json()) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return errorResponse('INVALID_INPUT', 'Geçersiz JSON istek gövdesi.', 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return errorResponse(
      'INVALID_INPUT',
      'İstek gövdesi geçerli application/json formatında olmalıdır.',
      400,
    );
  }

  const questionId =
    typeof body.questionId === 'string' && body.questionId.trim()
      ? body.questionId.trim().slice(0, 40)
      : 'q-1';
  const question =
    typeof body.question === 'string' ? body.question.trim() : '';
  const candidateAnswer =
    typeof body.candidateAnswer === 'string'
      ? body.candidateAnswer.replace(/\u0000/g, '').trim()
      : '';

  if (question.length < QUESTION_MIN_CHARS || question.length > QUESTION_MAX_CHARS) {
    return errorResponse(
      'INVALID_INPUT',
      `Mülakat sorusu ${QUESTION_MIN_CHARS} ile ${QUESTION_MAX_CHARS} karakter arasında olmalıdır.`,
      400,
    );
  }

  if (candidateAnswer.length < ANSWER_MIN_CHARS) {
    return errorResponse(
      'INVALID_INPUT',
      `Değerlendirme için cevabınız en az ${ANSWER_MIN_CHARS} karakter olmalıdır.`,
      400,
    );
  }

  if (candidateAnswer.length > ANSWER_MAX_CHARS) {
    return errorResponse(
      'INVALID_INPUT',
      `Cevabınız en fazla ${ANSWER_MAX_CHARS} karakter olabilir.`,
      400,
    );
  }

  const category: InterviewQuestionCategory =
    typeof body.category === 'string' &&
    VALID_CATEGORIES.has(body.category as InterviewQuestionCategory)
      ? (body.category as InterviewQuestionCategory)
      : 'technical';

  const language: InterviewDocLanguage = body.language === 'en' ? 'en' : 'tr';
  const targetSkill =
    typeof body.targetSkill === 'string' && body.targetSkill.trim()
      ? body.targetSkill.trim().slice(0, 120)
      : language === 'en'
        ? 'General Technical Skill'
        : 'Genel Teknik Yetkinlik';

  const expectedSignals = sanitizeSignals(body.expectedSignals);
  const cvText =
    typeof body.cvText === 'string'
      ? body.cvText.replace(/\u0000/g, '').trim().slice(0, CV_TEXT_MAX_CHARS)
      : '';
  const jdText =
    typeof body.jobDescription === 'string'
      ? body.jobDescription.replace(/\u0000/g, '').trim().slice(0, JD_MAX_CHARS)
      : '';

  const startedAt = performance.now();

  try {
    const { evaluation, model } = await evaluateInterviewAnswerWithGemini({
      question,
      category,
      targetSkill,
      expectedSignals,
      candidateAnswer,
      cvText,
      jdText,
      language,
    });

    const latencyMs = Math.round(performance.now() - startedAt);

    const payload: EvaluateAnswerApiResponse = {
      ok: true,
      data: {
        questionId,
        candidateAnswer,
        evaluation,
        meta: {
          model,
          latencyMs,
          evaluatedAt: new Date().toISOString(),
        },
      },
    };

    return Response.json(payload, { status: 200 });
  } catch (error) {
    if (error instanceof GeminiAnalysisError) {
      console.error(
        `[POST /api/interview-prep/evaluate] Gemini hatası (${error.code}):`,
        error.message,
      );

      if (error.code === 'MISSING_API_KEY') {
        return errorResponse(
          'LLM_FAILED',
          'Sunucu tarafında Gemini API anahtarı yapılandırılmamış.',
          500,
        );
      }

      if (error.code === 'RATE_LIMITED') {
        return errorResponse('RATE_LIMITED', error.message, 429);
      }

      return errorResponse(
        'LLM_FAILED',
        'Yapay zeka cevap değerlendirmesi şu anda tamamlanamadı. Lütfen tekrar deneyin.',
        502,
      );
    }

    console.error('[POST /api/interview-prep/evaluate] Beklenmeyen hata:', error);
    return errorResponse(
      'INTERNAL_ERROR',
      'Cevap değerlendirilirken beklenmeyen bir sunucu hatası oluştu.',
      500,
    );
  }
}
