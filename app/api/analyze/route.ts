import { JD_MAX_CHARS, JD_MIN_CHARS, MAX_PDF_SIZE_BYTES } from '@/lib/constants';
import { GeminiAnalysisError, type AnalyzeOutputLanguage } from '@/lib/geminiAnalyzer';
import { runHybridAnalysis } from '@/lib/hybridScorer';
import { PdfParseError, parsePdf } from '@/lib/pdfParser';
import { saveAnalysis } from '@/lib/supabase';
import type { AnalyzeApiResponse, AnalyzeErrorCode } from '@/types/analysis';

const CV_TEXT_MAX_CHARS = 35_000;

/** Vercel Serverless / Fluid Compute için Gemini analiz zaman aşımı sınırı (saniye) */
export const maxDuration = 60;

function normalizeOutputLanguage(raw: FormDataEntryValue | null): AnalyzeOutputLanguage {
  if (raw === 'tr' || raw === 'en' || raw === 'auto') {
    return raw;
  }
  return 'auto';
}

/** Standart hata yanıtı üretir */
function errorResponse(code: AnalyzeErrorCode, message: string, status: number): Response {
  const payload: AnalyzeApiResponse = {
    ok: false,
    error: { code, message },
  };
  return Response.json(payload, { status });
}

/**
 * POST /api/analyze
 * multipart/form-data içinde `cv` (PDF dosyası) ve `jobDescription` (metin) alır,
 * deterministik + semantik hibrit analiz sonucunu döndürür.
 */
export async function POST(request: Request): Promise<Response> {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return errorResponse(
      'INVALID_INPUT',
      'İstek multipart/form-data formatında olmalıdır.',
      400,
    );
  }

  const cvEntry = formData.get('cv');
  const jdEntry = formData.get('jobDescription');
  const outputLanguage = normalizeOutputLanguage(formData.get('outputLanguage'));

  // 1. CV dosya doğrulaması
  if (!(cvEntry instanceof File) || cvEntry.size === 0) {
    return errorResponse('INVALID_INPUT', 'Lütfen boş olmayan bir PDF CV dosyası yükleyin.', 400);
  }

  if (cvEntry.size > MAX_PDF_SIZE_BYTES) {
    return errorResponse('INVALID_INPUT', 'PDF dosyası 5 MB sınırını aşıyor.', 400);
  }

  const fileName = cvEntry.name.toLowerCase();
  const allowedMime =
    cvEntry.type === '' ||
    cvEntry.type === 'application/pdf' ||
    cvEntry.type === 'application/octet-stream';
  if (!allowedMime && !fileName.endsWith('.pdf')) {
    return errorResponse('INVALID_INPUT', 'Yalnızca PDF formatındaki CV dosyaları desteklenir.', 400);
  }

  // 2. İş ilanı metin doğrulaması
  if (typeof jdEntry !== 'string') {
    return errorResponse('INVALID_INPUT', 'İş ilanı metni zorunludur.', 400);
  }

  const jobDescription = jdEntry.trim();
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

  // 3. PDF ayrıştırma
  let parsedPdf: Awaited<ReturnType<typeof parsePdf>>;
  try {
    const buffer = await cvEntry.arrayBuffer();
    parsedPdf = await parsePdf(buffer);
  } catch (error) {
    if (error instanceof PdfParseError) {
      return errorResponse('PDF_PARSE_FAILED', error.message, 422);
    }
    console.error('[POST /api/analyze] PDF ayrıştırma hatası:', error);
    return errorResponse('PDF_PARSE_FAILED', 'PDF dosyası işlenirken bir hata oluştu.', 422);
  }

  const cvText = parsedPdf.text.slice(0, CV_TEXT_MAX_CHARS);

  // 4. Hibrit puanlama (deterministik + Gemini Structured Output)
  try {
    const result = await runHybridAnalysis({
      cvText,
      jdText: jobDescription,
      links: parsedPdf.links,
      outputLanguage,
    });

    // Supabase yapılandırılmışsa sonucu kaydet; DB hatasında dahi kullanıcı yanıtını koru
    const saved = await saveAnalysis(result, jobDescription);
    if (saved) {
      result.id = saved.id;
    }

    const payload: AnalyzeApiResponse = {
      ok: true,
      data: result,
      extractedCv: {
        text: cvText,
        links: parsedPdf.links,
        fileName: cvEntry.name,
      },
    };
    return Response.json(payload, { status: 200 });
  } catch (error) {
    if (error instanceof GeminiAnalysisError) {
      console.error(`[POST /api/analyze] Gemini hatası (${error.code}):`, error.message);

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
        'Yapay zeka analizi şu anda tamamlanamadı. Lütfen kısa süre sonra tekrar deneyin.',
        502,
      );
    }

    console.error('[POST /api/analyze] Beklenmeyen hata:', error);
    return errorResponse(
      'INTERNAL_ERROR',
      'Analiz sırasında beklenmeyen bir sunucu hatası oluştu.',
      500,
    );
  }
}
