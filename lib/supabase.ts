import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { normalizeText } from '@/lib/textUtils';
import type { AnalysisRecord, AnalysisResult } from '@/types/analysis';

interface SupabaseConfig {
  url: string;
  key: string;
}

/** Sunucu tarafı Supabase yapılandırmasını okur (yoksa null döner) */
function getSupabaseConfig(): SupabaseConfig | null {
  const url = process.env.SUPABASE_URL?.trim();
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!url || !key) {
    return null;
  }

  return { url, key };
}

/** İstek başına oturum tutmayan hafif sunucu istemcisi oluşturur */
function createServerSupabaseClient(): SupabaseClient | null {
  const config = getSupabaseConfig();
  if (!config) {
    return null;
  }

  return createClient(config.url, config.key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/** Supabase ortam değişkenlerinin tanımlı olup olmadığını bildirir */
export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

const GENERIC_JD_HEADERS = new Set([
  'is ilani hakkinda',
  'ilan hakkinda',
  'ilan detayi',
  'is tanimi',
  'pozisyon hakkinda',
  'genel nitelikler',
  'aranan nitelikler',
  'hakkimizda',
  'job description',
  'about the job',
  'about the role',
  'about us',
  'overview',
  'role overview',
  'requirements',
  'responsibilities',
]);

/** İş ilanı metninin ilk anlamlı satırından kısa bir pozisyon başlığı çıkarır */
export function extractJobTitle(jdText: string): string | null {
  const lines = jdText.split(/\r?\n/);
  let firstFallback: string | null = null;

  for (const rawLine of lines) {
    const cleaned = rawLine
      .replace(/^[#•\-*▪●◦–·_~>\s]+/, '')
      .replace(/[*_~`]+/g, '')
      .replace(/[:\-–—\s]+$/, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (cleaned.length < 3) continue;
    if (!firstFallback) {
      firstFallback = cleaned.slice(0, 120);
    }

    const normalized = normalizeText(cleaned);
    if (GENERIC_JD_HEADERS.has(normalized)) {
      continue;
    }

    return cleaned.slice(0, 120);
  }

  return firstFallback;
}

/**
 * Tamamlanan analizi Supabase `analyses` tablosuna kaydeder.
 * Veritabanı erişilemezse veya hata verirse ana analiz akışını bozmamak için `null` döner.
 */
export async function saveAnalysis(
  result: AnalysisResult,
  jdText: string,
): Promise<AnalysisRecord | null> {
  const client = createServerSupabaseClient();
  if (!client) {
    return null;
  }

  const jobTitle = extractJobTitle(jdText);

  try {
    const { data, error } = await client
      .from('analyses')
      .insert({
        job_title: jobTitle,
        total_score: result.totalScore,
        result,
      })
      .select('id, created_at, job_title, total_score, result')
      .single();

    if (error) {
      console.error('[Supabase] Analiz kaydedilemedi:', error.message);
      return null;
    }

    return data as AnalysisRecord;
  } catch (error) {
    console.error('[Supabase] Kayıt sırasında beklenmeyen hata:', error);
    return null;
  }
}

/**
 * En son yapılan analizleri yeniden eskiye sıralı biçimde getirir.
 */
export async function listRecentAnalyses(limit = 15): Promise<AnalysisRecord[]> {
  const client = createServerSupabaseClient();
  if (!client) {
    return [];
  }

  const safeLimit = Math.min(30, Math.max(1, Math.floor(limit)));

  try {
    const { data, error } = await client
      .from('analyses')
      .select('id, created_at, job_title, total_score, result')
      .order('created_at', { ascending: false })
      .limit(safeLimit);

    if (error) {
      console.error('[Supabase] Geçmiş analizler okunamadı:', error.message);
      return [];
    }

    return (data ?? []) as AnalysisRecord[];
  } catch (error) {
    console.error('[Supabase] Okuma sırasında beklenmeyen hata:', error);
    return [];
  }
}
