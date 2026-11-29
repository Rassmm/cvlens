import { SCORE_WEIGHTS, SEMANTIC_SUB_WEIGHTS } from '@/lib/constants';
import { scoreDeterministic } from '@/lib/deterministicScorer';
import { analyzeWithGemini, type AnalyzeOutputLanguage } from '@/lib/geminiAnalyzer';
import type {
  AnalysisMeta,
  AnalysisResult,
  DeterministicBreakdown,
  GeminiAnalysisOutput,
  SemanticAnalysis,
} from '@/types/analysis';

/** Hibrit analiz motorunun girdi parametreleri */
export interface HybridAnalysisInput {
  /** PDF'ten çıkarılmış temiz CV metni */
  cvText: string;
  /** Hedef iş ilanı metni */
  jdText: string;
  /** PDF içindeki gömülü bağlantılar (opsiyonel) */
  links?: string[];
  /** Rapor yorumları için hedef dil (auto = CV dili) */
  outputLanguage?: AnalyzeOutputLanguage;
}

/**
 * Gemini'den gelen üç alt boyut puanını kod tarafında ağırlıklı ortalamayla birleştirir.
 * Toplam semantik skorun LLM yerine deterministik formülle hesaplanması şeffaflık sağlar.
 */
export function buildSemanticAnalysis(output: GeminiAnalysisOutput): SemanticAnalysis {
  const score = Math.round(
    output.experienceMatch.score * SEMANTIC_SUB_WEIGHTS.experienceMatch +
      output.projectRelevance.score * SEMANTIC_SUB_WEIGHTS.projectRelevance +
      output.technicalDepth.score * SEMANTIC_SUB_WEIGHTS.technicalDepth,
  );

  return {
    score,
    experienceMatch: output.experienceMatch,
    projectRelevance: output.projectRelevance,
    technicalDepth: output.technicalDepth,
    summary: output.summary,
  };
}

/**
 * Deterministik (%40) ve semantik (%60) katman çıktılarını tek bir `AnalysisResult` nesnesinde birleştirir.
 */
export function combineScores(
  deterministic: DeterministicBreakdown,
  semanticOutput: GeminiAnalysisOutput,
  meta: AnalysisMeta,
): AnalysisResult {
  const semantic = buildSemanticAnalysis(semanticOutput);

  const totalScore = Math.round(
    deterministic.score * SCORE_WEIGHTS.deterministic +
      semantic.score * SCORE_WEIGHTS.semantic,
  );

  return {
    totalScore,
    weights: { ...SCORE_WEIGHTS },
    deterministic,
    semantic,
    keywordGaps: semanticOutput.keywordGaps,
    bulletRewrites: semanticOutput.bulletRewrites,
    meta,
  };
}

/**
 * Deterministik motoru ve Gemini Structured Output servisini çalıştırıp nihai hibrit analizi üretir.
 */
export async function runHybridAnalysis(
  input: HybridAnalysisInput,
): Promise<AnalysisResult> {
  const startedAt = performance.now();

  // İki katman birbirinden bağımsız çalışır; deterministik skor LLM'i yönlendirmek için prompt'a eklenmez
  const deterministic = scoreDeterministic(input.cvText, input.jdText, input.links ?? []);
  const { output: semanticOutput, model } = await analyzeWithGemini(
    input.cvText,
    input.jdText,
    input.outputLanguage ?? 'auto',
  );

  const latencyMs = Math.round(performance.now() - startedAt);

  const meta: AnalysisMeta = {
    model,
    latencyMs,
    cvWordCount: deterministic.structure.wordCount,
    createdAt: new Date().toISOString(),
  };

  return combineScores(deterministic, semanticOutput, meta);
}
