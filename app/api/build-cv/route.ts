import { GeminiAnalysisError } from '@/lib/geminiAnalyzer';
import { buildCvWithGemini } from '@/lib/geminiBuilder';
import type {
  BuildCvApiResponse,
  BuildCvErrorCode,
  CareerLevel,
  CvBuilderContactInput,
  CvBuilderEducationInput,
  CvBuilderExperienceInput,
  CvBuilderLanguageInput,
  CvBuilderProjectInput,
  CvBuilderRequestPayload,
} from '@/types/builder';
import type { CvDocumentLanguage } from '@/types/tailor';

/** Vercel Serverless / Fluid Compute için Gemini CV oluşturma zaman aşımı sınırı (saniye) */
export const maxDuration = 60;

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
  const payload: BuildCvApiResponse = {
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

function sanitizeStringList(
  input: unknown,
  maxItems: number,
  maxLength: number,
): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of input) {
    const cleaned = cleanText(item, maxLength);
    if (!cleaned) continue;
    const key = cleaned.toLocaleLowerCase('tr-TR');
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
    if (result.length >= maxItems) break;
  }

  return result;
}

function sanitizeContact(raw: unknown): CvBuilderContactInput {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  return {
    fullName: cleanText(obj.fullName, 120),
    email: cleanText(obj.email, 160),
    phone: cleanText(obj.phone, 60),
    location: cleanText(obj.location, 120),
    linkedin: cleanText(obj.linkedin, 240),
    website: cleanText(obj.website, 240),
    github: cleanText(obj.github, 240),
  };
}

function sanitizeExperience(raw: unknown): CvBuilderExperienceInput[] {
  if (!Array.isArray(raw)) return [];
  const items: CvBuilderExperienceInput[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const row = entry as Record<string, unknown>;
    const item: CvBuilderExperienceInput = {
      role: cleanText(row.role, 140),
      company: cleanText(row.company, 140),
      period: cleanText(row.period, 80),
      location: cleanText(row.location, 120),
      rawNotes: cleanText(row.rawNotes, 3000),
    };
    if (!item.role && !item.company && !item.rawNotes) continue;
    items.push(item);
    if (items.length >= 12) break;
  }
  return items;
}

function sanitizeProjects(raw: unknown): CvBuilderProjectInput[] {
  if (!Array.isArray(raw)) return [];
  const items: CvBuilderProjectInput[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const row = entry as Record<string, unknown>;
    const item: CvBuilderProjectInput = {
      name: cleanText(row.name, 160),
      context: cleanText(row.context, 200),
      link: cleanText(row.link, 240),
      rawNotes: cleanText(row.rawNotes, 2500),
    };
    if (!item.name && !item.rawNotes) continue;
    items.push(item);
    if (items.length >= 12) break;
  }
  return items;
}

function sanitizeEducation(raw: unknown): CvBuilderEducationInput[] {
  if (!Array.isArray(raw)) return [];
  const items: CvBuilderEducationInput[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const row = entry as Record<string, unknown>;
    const item: CvBuilderEducationInput = {
      institution: cleanText(row.institution, 180),
      degree: cleanText(row.degree, 180),
      period: cleanText(row.period, 80),
      details: cleanText(row.details, 600),
    };
    if (!item.institution && !item.degree) continue;
    items.push(item);
    if (items.length >= 8) break;
  }
  return items;
}

function sanitizeLanguages(raw: unknown): CvBuilderLanguageInput[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const items: CvBuilderLanguageInput[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const row = entry as Record<string, unknown>;
    const language = cleanText(row.language, 80);
    const level = cleanText(row.level, 80);
    if (!language) continue;
    const key = language.toLocaleLowerCase('tr-TR');
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({ language, level });
    if (items.length >= 10) break;
  }
  return items;
}

/**
 * POST /api/build-cv
 * Kullanıcının ham profil bilgilerini alır; profesyonel CV belgesi, bölüm bazlı koçluk
 * tiyoları ve beceri öne çıkarma rehberi üretir.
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

  const rawLevel = cleanText(body.careerLevel, 30) as CareerLevel;
  const careerLevel: CareerLevel = VALID_CAREER_LEVELS.has(rawLevel) ? rawLevel : 'student';
  const targetLanguage: CvDocumentLanguage = body.targetLanguage === 'en' ? 'en' : 'tr';
  const targetRole = cleanText(body.targetRole, 140);
  const targetSector = cleanText(body.targetSector, 120);
  const aboutYou = cleanText(body.aboutYou, 2500);

  const contact = sanitizeContact(body.contact);
  const experience = sanitizeExperience(body.experience);
  const projects = sanitizeProjects(body.projects);
  const education = sanitizeEducation(body.education);
  const skills = sanitizeStringList(body.skills, 40, 80);
  const languages = sanitizeLanguages(body.languages);
  const certifications = sanitizeStringList(body.certifications, 15, 160);

  if (contact.fullName.length < 2) {
    return errorResponse('INVALID_INPUT', 'Lütfen Ad Soyad bilginizi girin.', 400);
  }

  const hasContent =
    aboutYou.length >= 15 ||
    experience.length > 0 ||
    projects.length > 0 ||
    education.length > 0 ||
    skills.length > 0;

  if (!hasContent) {
    return errorResponse(
      'INVALID_INPUT',
      'CV oluşturmak için en azından eğitim, deneyim, proje, yetenek veya kısa özet alanlarından birini doldurun.',
      400,
    );
  }

  const payloadInput: CvBuilderRequestPayload = {
    careerLevel,
    targetRole: targetRole || undefined,
    targetSector: targetSector || undefined,
    targetLanguage,
    contact,
    aboutYou: aboutYou || undefined,
    experience,
    projects,
    education,
    skills,
    languages,
    certifications,
  };

  const startedAt = performance.now();

  try {
    const { output, model } = await buildCvWithGemini(payloadInput);
    const latencyMs = Math.round(performance.now() - startedAt);

    const responsePayload: BuildCvApiResponse = {
      ok: true,
      data: {
        ...output,
        meta: {
          model,
          latencyMs,
          createdAt: new Date().toISOString(),
        },
      },
    };

    return Response.json(responsePayload, { status: 200 });
  } catch (error) {
    if (error instanceof GeminiAnalysisError) {
      console.error(`[POST /api/build-cv] Gemini hatası (${error.code}):`, error.message);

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
        'Yapay zeka CV oluşturma şu anda tamamlanamadı. Lütfen kısa süre sonra tekrar deneyin.',
        502,
      );
    }

    console.error('[POST /api/build-cv] Beklenmeyen hata:', error);
    return errorResponse(
      'INTERNAL_ERROR',
      'CV oluşturulurken beklenmeyen bir sunucu hatası oluştu.',
      500,
    );
  }
}
