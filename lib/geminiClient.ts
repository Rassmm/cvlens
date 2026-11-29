import { GoogleGenAI, ThinkingLevel, type Schema } from '@google/genai';

/** Varsayılan ana Gemini modeli (analiz, uyarlama, mülakat paketi, sıfırdan CV) */
export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

/** Düşük gecikmeli görevler için varsayılan hızlı Gemini modeli (ön yazı, bölüm cilalama, cevap puanlama) */
export const DEFAULT_FAST_GEMINI_MODEL = 'gemini-3-flash-preview';

/** Probed çalışan hibrit yedek model havuzu (kota / 429 / 503 durumunda sırayla devreye girer) */
const VERIFIED_STANDARD_POOL = [
  'gemini-2.5-flash',
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite-preview',
  'gemini-flash-lite-latest',
] as const;

const VERIFIED_FAST_POOL = [
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite-preview',
  'gemini-flash-lite-latest',
] as const;

export type GeminiTaskTier = 'standard' | 'fast';

/** Gemini analiz/üretim katmanı hata kodları */
export type GeminiErrorCode =
  | 'MISSING_API_KEY'
  | 'RATE_LIMITED'
  | 'INVALID_RESPONSE'
  | 'API_ERROR';

/** Gemini API veya şema doğrulama aşamalarında fırlatılan özel hata sınıfı */
export class GeminiAnalysisError extends Error {
  readonly code: GeminiErrorCode;

  constructor(code: GeminiErrorCode, message: string) {
    super(message);
    this.name = 'GeminiAnalysisError';
    this.code = code;
  }
}

type FailureKind =
  | 'RATE_LIMITED'
  | 'NOT_FOUND'
  | 'OVERLOADED'
  | 'BAD_REQUEST'
  | 'AUTH'
  | 'UNKNOWN';

interface ClassifiedError {
  kind: FailureKind;
  cooldownMs: number;
  message: string;
}

/** Sunucu süreci boyunca geçici olarak hız sınırına veya hataya düşen modelleri soğutmaya alır */
const modelCooldownUntil = new Map<string, number>();

/** Testler ve tanılama araçları için model soğutma durumunu sıfırlar */
export function resetGeminiModelCooldowns(): void {
  modelCooldownUntil.clear();
}

/** Aktif soğutma durumundaki modelleri ve kalan sürelerini döndürür */
export function getGeminiModelPoolStatus(): Array<{
  model: string;
  coolingDown: boolean;
  cooldownRemainingMs: number;
}> {
  const now = Date.now();
  return VERIFIED_STANDARD_POOL.map((model) => {
    const until = modelCooldownUntil.get(model) ?? 0;
    const remaining = Math.max(0, until - now);
    return {
      model,
      coolingDown: remaining > 0,
      cooldownRemainingMs: remaining,
    };
  });
}

function parseExtraFallbackModels(): string[] {
  const raw = process.env.GEMINI_FALLBACK_MODELS?.trim();
  if (!raw) return [];
  return raw
    .split(',')
    .map((m) => m.trim().replace(/^models\//, ''))
    .filter(Boolean);
}

/** Görev katmanı ve ortam değişkenlerine göre öncelik sırasıyla aday Gemini modellerini döndürür */
export function getCandidateModels(tier: GeminiTaskTier): string[] {
  const configuredMain = process.env.GEMINI_MODEL?.trim().replace(/^models\//, '');
  const configuredFast = process.env.GEMINI_FAST_MODEL?.trim().replace(/^models\//, '');
  const hybridOff = process.env.GEMINI_HYBRID_ROUTING?.trim().toLowerCase() === 'off';
  const extraFallbacks = parseExtraFallbackModels();

  const rawList: string[] = [];

  if (hybridOff) {
    if (configuredMain) rawList.push(configuredMain);
    rawList.push(...VERIFIED_STANDARD_POOL);
  } else if (tier === 'fast') {
    if (configuredFast) {
      rawList.push(configuredFast);
    } else {
      rawList.push(DEFAULT_FAST_GEMINI_MODEL);
    }
    rawList.push('gemini-3.1-flash-lite');
    if (configuredMain) rawList.push(configuredMain);
    rawList.push(...VERIFIED_FAST_POOL);
  } else {
    if (configuredMain) rawList.push(configuredMain);
    rawList.push(...VERIFIED_STANDARD_POOL);
  }

  rawList.push(...extraFallbacks);

  const seen = new Set<string>();
  const unique: string[] = [];
  for (const name of rawList) {
    if (!name || seen.has(name)) continue;
    seen.add(name);
    unique.push(name);
  }
  return unique;
}

/** Model ailesine uygun thinkingConfig üretir; desteklemeyen modellere parametre göndermez */
export function buildThinkingConfig(model: string): Record<string, unknown> {
  if (/gemini-2\.5-flash/i.test(model)) {
    return { thinkingConfig: { thinkingBudget: 0 } };
  }
  if (/gemini-3(\.\d+)?-flash/i.test(model)) {
    return { thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } };
  }
  return {};
}

/** API hatasını sınıflandırır ve uygun soğutma süresi belirler */
export function classifyGeminiError(error: unknown): ClassifiedError {
  const status =
    error && typeof error === 'object' && 'status' in error
      ? Number((error as { status?: unknown }).status)
      : NaN;
  const rawMessage = error instanceof Error ? error.message : String(error);
  const lower = rawMessage.toLowerCase();

  if (
    status === 401 ||
    status === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied')
  ) {
    return { kind: 'AUTH', cooldownMs: 0, message: rawMessage };
  }

  if (
    status === 429 ||
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('too many requests')
  ) {
    const isDailyOrZero =
      lower.includes('perday') ||
      lower.includes('daily') ||
      lower.includes('limit: 0');
    return {
      kind: 'RATE_LIMITED',
      cooldownMs: isDailyOrZero ? 5 * 60_000 : 60_000,
      message: rawMessage,
    };
  }

  if (
    status === 404 ||
    lower.includes('not_found') ||
    lower.includes('no longer available') ||
    lower.includes('is not found for api version')
  ) {
    return {
      kind: 'NOT_FOUND',
      cooldownMs: 30 * 60_000,
      message: rawMessage,
    };
  }

  if (status === 400 || lower.includes('invalid_argument')) {
    return {
      kind: 'BAD_REQUEST',
      cooldownMs: 10 * 60_000,
      message: rawMessage,
    };
  }

  if (
    status === 503 ||
    status === 500 ||
    status === 502 ||
    status === 504 ||
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('aborted') ||
    lower.includes('timeout')
  ) {
    return {
      kind: 'OVERLOADED',
      cooldownMs: 15_000,
      message: rawMessage,
    };
  }

  return {
    kind: 'UNKNOWN',
    cooldownMs: 15_000,
    message: rawMessage,
  };
}

function orderModelsByHealth(candidates: string[]): string[] {
  const now = Date.now();
  const healthy: string[] = [];
  const cooling: Array<{ model: string; until: number }> = [];

  for (const model of candidates) {
    const until = modelCooldownUntil.get(model) ?? 0;
    if (until <= now) {
      healthy.push(model);
    } else {
      cooling.push({ model, until });
    }
  }

  cooling.sort((a, b) => a.until - b.until);
  return [...healthy, ...cooling.map((item) => item.model)];
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface GeminiClientLike {
  models: {
    generateContent: (params: {
      model: string;
      contents: string;
      config: Record<string, unknown>;
    }) => Promise<{ text?: string }>;
  };
}

export interface RunGeminiJsonWithFallbackOptions<T> {
  tier: GeminiTaskTier;
  systemInstruction: string;
  prompt: string;
  responseSchema: Schema;
  temperature: number;
  maxOutputTokens: number;
  timeoutMs: number;
  errorLabel: string;
  parseAndValidate: (rawText: string) => T;
  overrideModels?: string[];
  clientFactory?: (apiKey: string) => GeminiClientLike;
}

export interface GeminiRunWithFallbackResult<T> {
  output: T;
  model: string;
  fallbackUsed: boolean;
}

/**
 * Görev katmanına uygun birincil Gemini modelini çağırır; 429 kota aşımı, 503 yoğunluk,
 * zaman aşımı veya model uyumsuzluğu durumunda otomatik olarak çalışan yedek modellere geçer.
 */
export async function runGeminiJsonWithFallback<T>(
  options: RunGeminiJsonWithFallbackOptions<T>,
): Promise<GeminiRunWithFallbackResult<T>> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiAnalysisError(
      'MISSING_API_KEY',
      'GEMINI_API_KEY ortam değişkeni tanımlı değil.',
    );
  }

  const ai: GeminiClientLike = options.clientFactory
    ? options.clientFactory(apiKey)
    : new GoogleGenAI({ apiKey, apiVersion: 'v1beta' });

  const baseCandidates =
    options.overrideModels && options.overrideModels.length > 0
      ? options.overrideModels
      : getCandidateModels(options.tier);
  const orderedModels = orderModelsByHealth(baseCandidates);
  const primaryModel = orderedModels[0];

  let lastError: unknown;
  let lastInvalidResponse: GeminiAnalysisError | null = null;
  let invalidResponseAttempts = 0;
  let rateLimitedCount = 0;
  let apiFailureCount = 0;

  for (let idx = 0; idx < orderedModels.length; idx += 1) {
    const model = orderedModels[idx];
    const cooldownUntil = modelCooldownUntil.get(model) ?? 0;
    if (cooldownUntil > Date.now() && idx > 0) {
      await sleep(400);
    }

    try {
      const response = await ai.models.generateContent({
        model,
        contents: options.prompt,
        config: {
          systemInstruction: options.systemInstruction,
          temperature: options.temperature,
          maxOutputTokens: options.maxOutputTokens,
          ...buildThinkingConfig(model),
          responseMimeType: 'application/json',
          responseSchema: options.responseSchema,
          abortSignal: AbortSignal.timeout(options.timeoutMs),
        },
      });

      const rawText = response.text ?? '';
      const output = options.parseAndValidate(rawText);
      modelCooldownUntil.delete(model);

      return {
        output,
        model,
        fallbackUsed: model !== primaryModel,
      };
    } catch (error) {
      if (error instanceof GeminiAnalysisError) {
        if (error.code === 'MISSING_API_KEY') {
          throw error;
        }
        lastInvalidResponse = error;
        invalidResponseAttempts += 1;
        console.warn(
          `[Gemini] ${model} geçersiz JSON şeması döndürdü (${error.message}); yedek model deneniyor.`,
        );
        if (invalidResponseAttempts >= 2 || idx === orderedModels.length - 1) {
          throw error;
        }
        continue;
      }

      const classified = classifyGeminiError(error);
      lastError = error;

      if (classified.kind === 'AUTH') {
        throw new GeminiAnalysisError(
          'API_ERROR',
          `${options.errorLabel}: API anahtarı geçersiz veya yetkisiz (${classified.message})`,
        );
      }

      apiFailureCount += 1;
      if (classified.kind === 'RATE_LIMITED') {
        rateLimitedCount += 1;
      }

      if (classified.cooldownMs > 0) {
        modelCooldownUntil.set(model, Date.now() + classified.cooldownMs);
      }

      if (idx < orderedModels.length - 1) {
        console.warn(
          `[Gemini] ${model} başarısız (${classified.kind}); sonraki model deneniyor (${orderedModels[idx + 1]}).`,
        );
      }
    }
  }

  if (apiFailureCount > 0 && rateLimitedCount === apiFailureCount) {
    throw new GeminiAnalysisError(
      'RATE_LIMITED',
      'Tüm Gemini modellerinde istek limiti (429) doldu. Lütfen kısa süre bekleyip tekrar deneyin.',
    );
  }

  if (lastInvalidResponse) {
    throw lastInvalidResponse;
  }

  const detail = lastError instanceof Error ? lastError.message : String(lastError);
  throw new GeminiAnalysisError('API_ERROR', `${options.errorLabel}: ${detail}`);
}
