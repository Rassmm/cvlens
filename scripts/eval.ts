import fs from 'node:fs';
import path from 'node:path';
import { EVAL_CASES } from '../fixtures/evalCases';
import { runHybridAnalysis } from '../lib/hybridScorer';
import type { AnalysisResult } from '../types/analysis';

interface EvalRowResult {
  id: string;
  name: string;
  expectedBand: 'high' | 'medium' | 'low';
  schemaOk: boolean;
  latencyMs: number;
  deterministicScore: number | null;
  semanticScore: number | null;
  totalScore: number | null;
  mustHaveCount: number;
  rewriteCount: number;
  model: string | null;
  error?: string;
}

/** Yerel testler için `.env.local` değişkenlerini (mevcut env değerlerini ezmeden) yükler */
function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;

  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Dönen hibrit sonucun temel şema ve aralık sözleşmesini doğrular */
function isResultValid(res: AnalysisResult): boolean {
  const validRange = (n: number) => Number.isFinite(n) && n >= 0 && n <= 100;
  return (
    validRange(res.totalScore) &&
    validRange(res.deterministic.score) &&
    validRange(res.semantic.score) &&
    res.semantic.summary.trim().length > 0 &&
    Array.isArray(res.keywordGaps.mustHave) &&
    Array.isArray(res.keywordGaps.niceToHave) &&
    Array.isArray(res.bulletRewrites)
  );
}

/** Sayı dizisinin medyanını hesaplar */
function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

async function main() {
  loadEnvLocal();
  console.log('=== CVLens Evaluation (5 Kontrollü CV-İlan Çifti) ===\n');

  const results: EvalRowResult[] = [];

  for (let i = 0; i < EVAL_CASES.length; i += 1) {
    const testCase = EVAL_CASES[i];
    const startedAt = performance.now();

    try {
      const analysis = await runHybridAnalysis({
        cvText: testCase.cvText,
        jdText: testCase.jdText,
        links: testCase.links,
      });

      const latencyMs = Math.round(performance.now() - startedAt);
      const schemaOk = isResultValid(analysis);

      results.push({
        id: testCase.id,
        name: testCase.name,
        expectedBand: testCase.expectedBand,
        schemaOk,
        latencyMs,
        deterministicScore: analysis.deterministic.score,
        semanticScore: analysis.semantic.score,
        totalScore: analysis.totalScore,
        mustHaveCount: analysis.keywordGaps.mustHave.length,
        rewriteCount: analysis.bulletRewrites.length,
        model: analysis.meta.model,
      });
    } catch (error) {
      const latencyMs = Math.round(performance.now() - startedAt);
      const message = error instanceof Error ? error.message : String(error);
      results.push({
        id: testCase.id,
        name: testCase.name,
        expectedBand: testCase.expectedBand,
        schemaOk: false,
        latencyMs,
        deterministicScore: null,
        semanticScore: null,
        totalScore: null,
        mustHaveCount: 0,
        rewriteCount: 0,
        model: null,
        error: message.slice(0, 140),
      });
    }

    // API hız sınırına takılmamak için çağrılar arasında kısa bekleme
    if (i < EVAL_CASES.length - 1) {
      await sleep(300);
    }
  }

  console.table(
    results.map((r) => ({
      Vaka: r.id,
      Beklenen: r.expectedBand,
      'Det (%40)': r.deterministicScore ?? '-',
      'Sem (%60)': r.semanticScore ?? '-',
      Toplam: r.totalScore ?? '-',
      Sema: r.schemaOk ? 'OK' : 'FAIL',
      MustHave: r.mustHaveCount,
      Diff: r.rewriteCount,
      'Sure (ms)': r.latencyMs,
    })),
  );

  const failedCases = results.filter((r) => !r.schemaOk);
  if (failedCases.length > 0) {
    console.log('\nBaşarısız vakalar:');
    for (const f of failedCases) {
      console.log(`- ${f.id}: ${f.error ?? 'Şema doğrulaması başarısız'}`);
    }
  }

  const total = results.length;
  const passed = total - failedCases.length;
  const successRate = Math.round((passed / total) * 100);

  const latencies = results.map((r) => r.latencyMs);
  const avgLatencyMs = Math.round(
    latencies.reduce((acc, v) => acc + v, 0) / latencies.length,
  );
  const medianLatencyMs = median(latencies);
  const minLatencyMs = Math.min(...latencies);
  const maxLatencyMs = Math.max(...latencies);
  const activeModel =
    results.find((r) => r.model)?.model ??
    process.env.GEMINI_MODEL ??
    'gemini-2.5-flash';

  const strong = results.find((r) => r.id === 'case-01-strong-fullstack')?.totalScore;
  const mismatch = results.find((r) => r.id === 'case-04-domain-mismatch')?.totalScore;
  const sparse = results.find((r) => r.id === 'case-05-sparse-frontend')?.totalScore;

  const rankingConsistent =
    typeof strong === 'number' &&
    typeof mismatch === 'number' &&
    typeof sparse === 'number' &&
    strong > mismatch &&
    strong > sparse;

  console.log('\n--- Özet Metrikler ---');
  console.log(`Model: ${activeModel}`);
  console.log(`JSON Şema Başarı Oranı: ${passed}/${total} (%${successRate})`);
  console.log(`Ortalama Yanıt Süresi: ${avgLatencyMs} ms`);
  console.log(
    `Medyan / Min / Max Yanıt Süresi: ${medianLatencyMs} ms / ${minLatencyMs} ms / ${maxLatencyMs} ms`,
  );
  console.log(
    `Skor Sıralama Tutarlılığı (Güçlü > Uyumsuz & Zayıf): ${
      rankingConsistent ? '✓ Tutarlı' : '✕ Tutarsız'
    }`,
  );

  if (passed < total) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('Eval çalıştırma hatası:', err);
  process.exitCode = 1;
});
