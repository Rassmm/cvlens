import type { ScoreWeights } from '@/types/analysis';

/**
 * Hibrit puanlama katman ağırlıkları.
 * Toplamları 1.0 olmalıdır (0.4 + 0.6 = 1.0).
 */
export const SCORE_WEIGHTS: ScoreWeights = {
  deterministic: 0.4,
  semantic: 0.6,
};

/**
 * Deterministik katman alt bileşen ağırlıkları.
 * Toplamları 1.0 olmalıdır (0.5 + 0.3 + 0.2 = 1.0).
 */
export const DETERMINISTIC_SUB_WEIGHTS = {
  keywords: 0.5,
  metrics: 0.3,
  structure: 0.2,
} as const;

/**
 * Semantik katman alt boyut ağırlıkları.
 * Toplamları 1.0 olmalıdır (0.4 + 0.35 + 0.25 = 1.0).
 */
export const SEMANTIC_SUB_WEIGHTS = {
  experienceMatch: 0.4,
  projectRelevance: 0.35,
  technicalDepth: 0.25,
} as const;

/** Yüklenebilecek maksimum PDF dosya boyutu (5 MB) */
export const MAX_PDF_SIZE_BYTES = 5 * 1024 * 1024;

/** İş ilanı metni için minimum karakter sınırı */
export const JD_MIN_CHARS = 100;

/** İş ilanı metni için maksimum karakter sınırı */
export const JD_MAX_CHARS = 15000;
