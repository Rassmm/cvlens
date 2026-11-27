import { isSupabaseConfigured, listRecentAnalyses } from '@/lib/supabase';

/**
 * GET /api/history
 * Supabase `analyses` tablosundan son yapılan analiz kayıtlarını döndürür.
 */
export async function GET(request: Request): Promise<Response> {
  // `request.url` erişimi try/catch dışında tutulur; böylece Next.js 16 prerender
  // bailout sinyali (NEXT_PRERENDER_INTERRUPTED) yakalanıp log gürültüsü üretmez.
  const url = new URL(request.url);
  const rawLimit = Number(url.searchParams.get('limit') ?? '15');
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? rawLimit : 15;

  try {
    const configured = isSupabaseConfigured();
    const records = await listRecentAnalyses(limit);

    return Response.json(
      {
        ok: true,
        configured,
        data: records,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error('[GET /api/history] Beklenmeyen hata:', error);
    return Response.json(
      {
        ok: false,
        error: 'Geçmiş analizler yüklenemedi.',
      },
      { status: 500 },
    );
  }
}
