import { JD_MAX_CHARS, JD_MIN_CHARS, MAX_PDF_SIZE_BYTES } from '@/lib/constants';
import { GeminiAnalysisError } from '@/lib/geminiAnalyzer';
import { generateInterviewPrepWithGemini } from '@/lib/geminiInterviewPrep';
import { PdfParseError, parsePdf } from '@/lib/pdfParser';
import type {
  InterviewDifficulty,
  InterviewFocusMode,
  InterviewPrepApiResponse,
  InterviewPrepErrorCode,
  InterviewPrepLanguage,
} from '@/types/interviewPrep';

const CV_TEXT_MIN_CHARS = 50;
const CV_TEXT_MAX_CHARS = 35_000;
const MAX_SKILLS_LIST = 25;

/** Vercel Serverless / Fluid Compute için Gemini mülakat oturumu zaman aşımı sınırı (saniye) */
export const maxDuration = 60;

function errorResponse(
  code: InterviewPrepErrorCode,
  message: string,
  status: number,
): Response {
  const payload: InterviewPrepApiResponse = {
    ok: false,
    error: { code, message },
  };
  return Response.json(payload, { status });
}

function sanitizeStringList(input: unknown, maxItems: number, maxLength: number): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of input) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim().slice(0, maxLength);
    if (!trimmed) continue;
    const key = trimmed.toLocaleLowerCase('tr-TR');
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
    if (result.length >= maxItems) break;
  }

  return result;
}

function parseJsonStringArray(
  raw: FormDataEntryValue | null,
  maxItems: number,
  maxLength: number,
): string[] {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    return sanitizeStringList(JSON.parse(raw), maxItems, maxLength);
  } catch {
    return [];
  }
}

function normalizeLanguage(raw: unknown): InterviewPrepLanguage {
  if (raw === 'tr' || raw === 'en' || raw === 'auto') {
    return raw;
  }
  return 'auto';
}

function normalizeFocusMode(raw: unknown): InterviewFocusMode {
  if (
    raw === 'mixed' ||
    raw === 'technical' ||
    raw === 'architecture' ||
    raw === 'behavioral'
  ) {
    return raw;
  }
  return 'mixed';
}

function normalizeDifficulty(raw: unknown): InterviewDifficulty {
  if (raw === 'standard' || raw === 'deep' || raw === 'pressure') {
    return raw;
  }
  return 'deep';
}

function normalizeQuestionCount(raw: unknown): number {
  const parsed = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(parsed)) return 6;
  return Math.min(8, Math.max(4, Math.floor(parsed)));
}

function sanitizePlainCvText(raw: string): string {
  return raw
    .replace(/\u0000/g, '')
    .replace(/\r\n/g, '\n')
    .trim();
}

/**
 * POST /api/interview-prep
 * `multipart/form-data` (PDF veya `cvText`) ya da `application/json` kabul eder
 * ve CV + ilana özel yapılandırılmış teknik mülakat simülasyon oturumu döndürür.
 */
export async function POST(request: Request): Promise<Response> {
  const contentType = request.headers.get('content-type')?.toLowerCase() ?? '';

  let cvText = '';
  let cvLinks: string[] = [];
  let jobDescription = '';
  let focusMode: InterviewFocusMode = 'mixed';
  let difficulty: InterviewDifficulty = 'deep';
  let questionCount = 6;
  let targetLanguage: InterviewPrepLanguage = 'auto';
  let confirmedSkills: string[] = [];
  let missingSkills: string[] = [];

  if (contentType.includes('multipart/form-data')) {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return errorResponse('INVALID_INPUT', 'Multipart form verisi okunamadı.', 400);
    }

    const cvEntry = formData.get('cv');
    const cvTextEntry = formData.get('cvText');
    const jdEntry = formData.get('jobDescription');

    jobDescription = typeof jdEntry === 'string' ? jdEntry.trim() : '';
    focusMode = normalizeFocusMode(formData.get('focusMode'));
    difficulty = normalizeDifficulty(formData.get('difficulty'));
    questionCount = normalizeQuestionCount(formData.get('questionCount'));
    targetLanguage = normalizeLanguage(formData.get('targetLanguage'));
    confirmedSkills = parseJsonStringArray(
      formData.get('confirmedSkills'),
      MAX_SKILLS_LIST,
      80,
    );
    missingSkills = parseJsonStringArray(
      formData.get('missingSkills'),
      MAX_SKILLS_LIST,
      80,
    );

    if (cvEntry instanceof File && cvEntry.size > 0) {
      if (cvEntry.size > MAX_PDF_SIZE_BYTES) {
        return errorResponse('INVALID_INPUT', 'PDF dosyası 5 MB sınırını aşıyor.', 400);
      }
      const fileName = cvEntry.name.toLowerCase();
      const allowedMime =
        cvEntry.type === '' ||
        cvEntry.type === 'application/pdf' ||
        cvEntry.type === 'application/octet-stream';
      if (!allowedMime && !fileName.endsWith('.pdf')) {
        return errorResponse(
          'INVALID_INPUT',
          'Yalnızca PDF formatındaki CV dosyaları desteklenir.',
          400,
        );
      }

      try {
        const buffer = await cvEntry.arrayBuffer();
        const parsedPdf = await parsePdf(buffer);
        cvText = parsedPdf.text;
        cvLinks = parsedPdf.links;
      } catch (error) {
        if (error instanceof PdfParseError) {
          return errorResponse('PDF_PARSE_FAILED', error.message, 422);
        }
        console.error('[POST /api/interview-prep] PDF ayrıştırma hatası:', error);
        return errorResponse(
          'PDF_PARSE_FAILED',
          'PDF dosyası işlenirken bir hata oluştu.',
          422,
        );
      }
    } else if (typeof cvTextEntry === 'string' && cvTextEntry.trim().length > 0) {
      cvText = sanitizePlainCvText(cvTextEntry);
      cvLinks = parseJsonStringArray(formData.get('cvLinks'), 20, 300);
    } else {
      return errorResponse(
        'INVALID_INPUT',
        'Lütfen bir PDF CV dosyası yükleyin veya çıkarılmış CV metni gönderin.',
        400,
      );
    }
  } else {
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
        'İstek multipart/form-data veya geçerli application/json formatında olmalıdır.',
        400,
      );
    }

    if (typeof body.cvText !== 'string' || !body.cvText.trim()) {
      return errorResponse('INVALID_INPUT', 'CV metni zorunludur.', 400);
    }

    cvText = sanitizePlainCvText(body.cvText);
    cvLinks = sanitizeStringList(body.cvLinks, 20, 300);
    jobDescription = typeof body.jobDescription === 'string' ? body.jobDescription.trim() : '';
    focusMode = normalizeFocusMode(body.focusMode);
    difficulty = normalizeDifficulty(body.difficulty);
    questionCount = normalizeQuestionCount(body.questionCount);
    targetLanguage = normalizeLanguage(body.targetLanguage);
    confirmedSkills = sanitizeStringList(body.confirmedSkills, MAX_SKILLS_LIST, 80);
    missingSkills = sanitizeStringList(body.missingSkills, MAX_SKILLS_LIST, 80);
  }

  if (cvText.length < CV_TEXT_MIN_CHARS) {
    return errorResponse(
      'INVALID_INPUT',
      `CV metni en az ${CV_TEXT_MIN_CHARS} karakter olmalıdır.`,
      400,
    );
  }

  if (cvText.length > CV_TEXT_MAX_CHARS) {
    return errorResponse(
      'INVALID_INPUT',
      `CV metni en fazla ${CV_TEXT_MAX_CHARS} karakter olabilir.`,
      400,
    );
  }

  if (jobDescription.length < JD_MIN_CHARS) {
    return errorResponse(
      'INVALID_INPUT',
      `İş ilanı metni en az ${JD_MIN_CHARS} karakter olmalıdır.`,
      400,
    );
  }

  if (jobDescription.length > JD_MAX_CHARS) {
    return errorResponse(
      'INVALID_INPUT',
      `İş ilanı metni en fazla ${JD_MAX_CHARS} karakter olabilir.`,
      400,
    );
  }

  const startedAt = performance.now();

  try {
    const { output, model } = await generateInterviewPrepWithGemini({
      cvText,
      cvLinks,
      jdText: jobDescription,
      focusMode,
      difficulty,
      questionCount,
      targetLanguage,
      confirmedSkills,
      missingSkills,
    });

    const latencyMs = Math.round(performance.now() - startedAt);

    const payload: InterviewPrepApiResponse = {
      ok: true,
      data: {
        session: output.session,
        originalCvText: cvText,
        originalLinks: cvLinks,
        meta: {
          model,
          latencyMs,
          questionCount: output.session.questions.length,
          createdAt: new Date().toISOString(),
        },
      },
    };

    return Response.json(payload, { status: 200 });
  } catch (error) {
    if (error instanceof GeminiAnalysisError) {
      console.error(`[POST /api/interview-prep] Gemini hatası (${error.code}):`, error.message);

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
        'Yapay zeka mülakat oturumu şu anda oluşturulamadı. Lütfen kısa süre sonra tekrar deneyin.',
        502,
      );
    }

    console.error('[POST /api/interview-prep] Beklenmeyen hata:', error);
    return errorResponse(
      'INTERNAL_ERROR',
      'Mülakat simülasyonu hazırlanırken beklenmeyen bir sunucu hatası oluştu.',
      500,
    );
  }
}
