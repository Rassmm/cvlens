import { GeminiAnalysisError } from '@/lib/geminiAnalyzer';
import { enhanceCvSectionWithGemini } from '@/lib/geminiBuilder';
import type {
  BuildCvErrorCode,
  CareerLevel,
  EnhanceSectionApiResponse,
  EnhanceSectionRequestPayload,
  EnhanceSectionType,
} from '@/types/builder';
import type {
  CvDocumentLanguage,
  TailoredCvExperienceItem,
  TailoredCvProjectItem,
  TailoredCvSkillCategory,
} from '@/types/tailor';

/** Vercel Serverless / Fluid Compute için tekil bölüm AI iyileştirme zaman aşımı sınırı (saniye) */
export const maxDuration = 60;

const VALID_SECTIONS = new Set<EnhanceSectionType>([
  'summary',
  'experience',
  'project',
  'skills',
]);

const VALID_CAREER_LEVELS = new Set<CareerLevel>([
  'student',
  'fresh_grad',
  'mid',
  'senior',
]);

function errorResponse(
  code: BuildCvErrorCode,
  message: string,
  status: number,
): Response {
  const payload: EnhanceSectionApiResponse = {
    ok: false,
    error: { code, message },
  };
  return Response.json(payload, { status });
}

function cleanText(raw: unknown, maxLength: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/\u0000/g, '')
    .replace(/\r\n/g, '\n')
    .trim()
    .slice(0, maxLength);
}

function sanitizeExperienceItem(raw: unknown): TailoredCvExperienceItem | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const bullets = Array.isArray(obj.bullets)
    ? obj.bullets.map((b) => cleanText(b, 600)).filter(Boolean).slice(0, 12)
    : [];
  const item: TailoredCvExperienceItem = {
    company: cleanText(obj.company, 140),
    role: cleanText(obj.role, 140),
    location: cleanText(obj.location, 120),
    period: cleanText(obj.period, 80),
    bullets,
  };
  if (!item.company && !item.role && item.bullets.length === 0) return null;
  return item;
}

function sanitizeProjectItem(raw: unknown): TailoredCvProjectItem | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const bullets = Array.isArray(obj.bullets)
    ? obj.bullets.map((b) => cleanText(b, 600)).filter(Boolean).slice(0, 12)
    : [];
  const item: TailoredCvProjectItem = {
    name: cleanText(obj.name, 160),
    techStack: cleanText(obj.techStack, 200),
    link: cleanText(obj.link, 240),
    bullets,
  };
  if (!item.name && item.bullets.length === 0) return null;
  return item;
}

function sanitizeSkillCategories(raw: unknown): TailoredCvSkillCategory[] {
  if (!Array.isArray(raw)) return [];
  const groups: TailoredCvSkillCategory[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const obj = entry as Record<string, unknown>;
    const category = cleanText(obj.category, 80);
    const items = Array.isArray(obj.items)
      ? obj.items.map((i) => cleanText(i, 80)).filter(Boolean).slice(0, 30)
      : [];
    if (items.length === 0) continue;
    groups.push({ category, items });
    if (groups.length >= 12) break;
  }
  return groups;
}

/**
 * POST /api/build-cv/enhance
 * Editördeki seçili tek bir bölümü (özet, deneyim, proje veya yetenekler)
 * AI ile yeniden yazar ve bölüm bazlı kısa tiyolar döndürür.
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

  const section = cleanText(body.section, 30) as EnhanceSectionType;
  if (!VALID_SECTIONS.has(section)) {
    return errorResponse(
      'INVALID_INPUT',
      'Geçersiz bölüm tipi. Desteklenen değerler: summary, experience, project, skills.',
      400,
    );
  }

  const language: CvDocumentLanguage = body.language === 'en' ? 'en' : 'tr';
  const rawLevel = cleanText(body.careerLevel, 30) as CareerLevel;
  const careerLevel = VALID_CAREER_LEVELS.has(rawLevel) ? rawLevel : undefined;
  const targetRole = cleanText(body.targetRole, 140) || undefined;
  const targetSector = cleanText(body.targetSector, 120) || undefined;
  const userGoal = cleanText(body.userGoal, 300) || undefined;

  const payloadInput: EnhanceSectionRequestPayload = {
    section,
    language,
    careerLevel,
    targetRole,
    targetSector,
    userGoal,
  };

  if (section === 'summary') {
    const summary = cleanText(body.summary, 2500);
    if (summary.length < 15) {
      return errorResponse(
        'INVALID_INPUT',
        'Özet iyileştirmesi için en az 15 karakterlik bir metin gönderin.',
        400,
      );
    }
    payloadInput.summary = summary;
  } else if (section === 'experience') {
    const experienceItem = sanitizeExperienceItem(body.experienceItem);
    if (!experienceItem) {
      return errorResponse(
        'INVALID_INPUT',
        'Güçlendirilecek deneyim kaydı eksik veya boş.',
        400,
      );
    }
    payloadInput.experienceItem = experienceItem;
  } else if (section === 'project') {
    const projectItem = sanitizeProjectItem(body.projectItem);
    if (!projectItem) {
      return errorResponse(
        'INVALID_INPUT',
        'Güçlendirilecek proje kaydı eksik veya boş.',
        400,
      );
    }
    payloadInput.projectItem = projectItem;
  } else if (section === 'skills') {
    const skillCategories = sanitizeSkillCategories(body.skillCategories);
    if (skillCategories.length === 0) {
      return errorResponse(
        'INVALID_INPUT',
        'Düzenlenecek en az bir yetenek grubu gönderin.',
        400,
      );
    }
    payloadInput.skillCategories = skillCategories;
  }

  const startedAt = performance.now();

  try {
    const { output, model } = await enhanceCvSectionWithGemini(payloadInput);
    const latencyMs = Math.round(performance.now() - startedAt);

    const responsePayload: EnhanceSectionApiResponse = {
      ok: true,
      data: {
        ...output,
        meta: {
          model,
          latencyMs,
        },
      },
    };

    return Response.json(responsePayload, { status: 200 });
  } catch (error) {
    if (error instanceof GeminiAnalysisError) {
      console.error(
        `[POST /api/build-cv/enhance] Gemini hatası (${error.code}):`,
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
        'Bölüm AI iyileştirmesi şu anda tamamlanamadı. Lütfen tekrar deneyin.',
        502,
      );
    }

    console.error('[POST /api/build-cv/enhance] Beklenmeyen hata:', error);
    return errorResponse(
      'INTERNAL_ERROR',
      'Bölüm iyileştirilirken beklenmeyen bir sunucu hatası oluştu.',
      500,
    );
  }
}
