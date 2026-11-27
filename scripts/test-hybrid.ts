import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { POST as analyzePost } from '../app/api/analyze/route';
import { SCORE_WEIGHTS, SEMANTIC_SUB_WEIGHTS } from '../lib/constants';
import { scoreDeterministic } from '../lib/deterministicScorer';
import {
  GeminiAnalysisError,
  parseAndValidateGeminiOutput,
} from '../lib/geminiAnalyzer';
import {
  buildSemanticAnalysis,
  combineScores,
  runHybridAnalysis,
} from '../lib/hybridScorer';
import type { AnalyzeApiResponse, GeminiAnalysisOutput } from '../types/analysis';

/** Yerel testler için `.env.local` dosyasını (mevcut env değerlerini ezmeden) yükler */
function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;

  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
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

/** Test amaçlı bellek içinde minimal ve geçerli PDF belgesi üretir */
function buildMinimalPdf(lines: string[]): Uint8Array {
  const esc = (s: string) =>
    s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const content =
    'BT /F1 11 Tf 14 TL 40 780 Td ' +
    lines.map((l) => `(${esc(l)}) Tj T*`).join(' ') +
    ' ET';
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf +=
    `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` +
    offsets.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new TextEncoder().encode(pdf);
}

const SAMPLE_CV = `
Ahmet Yılmaz
E-posta: ahmet.yilmaz@example.com | github.com/ornekaday | İstanbul, Türkiye

ÖZET
Ölçeklenebilir web uygulamaları geliştiren Full-Stack Yazılım Mühendisi. React, TypeScript, Next.js ve PostgreSQL ile 4 yıllık üretim deneyimi.

DENEYİM
Frontend & Full-Stack Geliştirici — BulutTeknoloji A.Ş. (2021 - 2024)
• Next.js ve TypeScript kullanarak SaaS yönetim panelini geliştirdim ve sayfa yüklenme süresini %35 hızlandırdım.
• 10K aktif kullanıcılı panoda API yanıt süresini 120ms seviyesine düşürdüm.
• Ekip içi kod incelemelerine katıldım ve ürün ekibiyle birlikte çalıştım.
• Docker konteyner yapısı kurarak yerel ortamları standart hale getirdim.

PROJELER
Akıllı Sipariş Platformu
• React ve Node.js ile sipariş takip arayüzünü sıfırdan yazdım.
• PostgreSQL sorgularını düzenleyerek raporlama ekranlarını iyileştirdim.

YETENEKLER
TypeScript, JavaScript, React, Next.js, Node.js, PostgreSQL, REST, Docker, Jest, Git

EĞİTİM
Bilgisayar Mühendisliği Lisans — İstanbul Teknik Üniversitesi (2017 - 2021)
`;

const SAMPLE_JD = `
Senior Full-Stack Software Engineer
Aranan Yetkinlikler:
- React, TypeScript ve Next.js ile yüksek trafikli web uygulamaları geliştirme deneyimi
- Node.js veya Java ile ölçeklenebilir backend servis geliştirme
- GraphQL ve REST API tasarımı, PostgreSQL veri modelleme
- AWS bulut altyapısı, Docker ve Kubernetes ile üretim ortamı deneyimi
- CI/CD boru hatları (GitHub Actions) ve otomatik test kültürü (Playwright / Jest)
Tercih Sebepleri:
- Redis önbellekleme ve sistem tasarımı deneyimi
`;

function runUnitTests() {
  console.log('1) Saf birim testleri çalıştırılıyor...');

  // Şema doğrulama, 0-100 sınırlandırma (clamp) ve mükerrer temizleme kontrolü
  const validJson = JSON.stringify({
    experienceMatch: { score: 112, rationale: 'Güçlü deneyim uyumu.' },
    projectRelevance: { score: -5, rationale: 'Projeler doğrudan örtüşmüyor.' },
    technicalDepth: { score: 74.6, rationale: 'İyi teknik temel.' },
    summary: 'Genel olarak uygun bir aday.',
    keywordGaps: {
      mustHave: ['AWS', 'aws', 'Kubernetes', '  '],
      niceToHave: ['aws', 'Redis', 'Redis'],
    },
    bulletRewrites: [
      {
        original: 'Ürün ekibiyle çalıştım.',
        improved: 'Ürün ekibiyle çalışarak sprint teslim hızını [%X] artırdım.',
        reason: 'Ölçülebilir etki eklendi.',
      },
    ],
  });

  const parsed: GeminiAnalysisOutput = parseAndValidateGeminiOutput(validJson);
  assert.equal(parsed.experienceMatch.score, 100);
  assert.equal(parsed.projectRelevance.score, 0);
  assert.equal(parsed.technicalDepth.score, 75);
  assert.deepEqual(parsed.keywordGaps.mustHave, ['AWS', 'Kubernetes']);
  assert.deepEqual(parsed.keywordGaps.niceToHave, ['Redis']);
  assert.equal(parsed.bulletRewrites.length, 1);

  // Bozuk JSON reddedilmeli
  assert.throws(
    () => parseAndValidateGeminiOutput('{bozuk json'),
    (err: unknown) => err instanceof GeminiAnalysisError && err.code === 'INVALID_RESPONSE',
  );

  // Semantik alt ağırlık ve %40 / %60 hibrit birleştirme matematiği
  const semantic = buildSemanticAnalysis(parsed);
  const expectedSemantic = Math.round(
    100 * SEMANTIC_SUB_WEIGHTS.experienceMatch +
      0 * SEMANTIC_SUB_WEIGHTS.projectRelevance +
      75 * SEMANTIC_SUB_WEIGHTS.technicalDepth,
  );
  assert.equal(semantic.score, expectedSemantic);

  const det = scoreDeterministic(SAMPLE_CV, SAMPLE_JD);
  const combined = combineScores(det, parsed, {
    model: 'mock-model',
    latencyMs: 100,
    cvWordCount: det.structure.wordCount,
    createdAt: new Date().toISOString(),
  });
  const expectedTotal = Math.round(
    det.score * SCORE_WEIGHTS.deterministic + semantic.score * SCORE_WEIGHTS.semantic,
  );
  assert.equal(combined.totalScore, expectedTotal);
  console.log('   ✓ Birim testleri geçti.\n');
}

async function runLiveHybridTest() {
  console.log('2) Canlı Gemini Flash + Hibrit Skor testi çalıştırılıyor...');
  const result = await runHybridAnalysis({
    cvText: SAMPLE_CV,
    jdText: SAMPLE_JD,
  });

  console.table([
    {
      Katman: 'Deterministik (kural tabanlı)',
      Skor: result.deterministic.score,
      Agirlik: result.weights.deterministic,
      Katki: Number((result.deterministic.score * result.weights.deterministic).toFixed(2)),
    },
    {
      Katman: 'Semantik (Gemini Flash)',
      Skor: result.semantic.score,
      Agirlik: result.weights.semantic,
      Katki: Number((result.semantic.score * result.weights.semantic).toFixed(2)),
    },
    {
      Katman: 'TOPLAM HİBRİT SKOR',
      Skor: result.totalScore,
      Agirlik: 1,
      Katki: result.totalScore,
    },
  ]);

  console.log('Model / Latency:', result.meta.model, `${result.meta.latencyMs}ms`);
  console.log('Semantik Alt Boyutlar:', {
    experienceMatch: result.semantic.experienceMatch,
    projectRelevance: result.semantic.projectRelevance,
    technicalDepth: result.semantic.technicalDepth,
  });
  console.log('Özet:', result.semantic.summary);
  console.log('Eksik Anahtar Kelimeler:', result.keywordGaps);
  console.log('İlk Madde Önerisi:', result.bulletRewrites[0]);

  assert.ok(result.totalScore >= 0 && result.totalScore <= 100);
  assert.ok(result.semantic.summary.length > 10);
  assert.ok(result.keywordGaps.mustHave.length > 0, 'En az bir mustHave eksik kelime beklenir');
  assert.ok(result.bulletRewrites.length > 0, 'En az bir bulletRewrite önerisi beklenir');
  console.log('   ✓ Canlı hibrit analiz geçti.\n');
}

async function runRouteHandlerTests() {
  console.log('3) POST /api/analyze Route Handler testleri çalıştırılıyor...');

  // (a) Kısa iş ilanı -> HTTP 400 INVALID_INPUT
  const shortFd = new FormData();
  shortFd.append(
    'cv',
    new File([Buffer.from(buildMinimalPdf(['Line 1']))], 'cv.pdf', { type: 'application/pdf' }),
  );
  shortFd.append('jobDescription', 'Çok kısa ilan');
  const shortRes = await analyzePost(
    new Request('http://localhost/api/analyze', { method: 'POST', body: shortFd }),
  );
  assert.equal(shortRes.status, 400);
  const shortJson = (await shortRes.json()) as AnalyzeApiResponse;
  assert.equal(shortJson.ok, false);
  if (!shortJson.ok) assert.equal(shortJson.error.code, 'INVALID_INPUT');

  // (b) Geçersiz PDF -> HTTP 422 PDF_PARSE_FAILED
  const badPdfFd = new FormData();
  badPdfFd.append(
    'cv',
    new File([Buffer.from('not a pdf', 'utf8')], 'fake.pdf', { type: 'application/pdf' }),
  );
  badPdfFd.append('jobDescription', SAMPLE_JD);
  const badPdfRes = await analyzePost(
    new Request('http://localhost/api/analyze', { method: 'POST', body: badPdfFd }),
  );
  assert.equal(badPdfRes.status, 422);
  const badPdfJson = (await badPdfRes.json()) as AnalyzeApiResponse;
  assert.equal(badPdfJson.ok, false);
  if (!badPdfJson.ok) assert.equal(badPdfJson.error.code, 'PDF_PARSE_FAILED');

  // (c) Geçerli minimal PDF + geçerli iş ilanı -> HTTP 200 ok:true
  const validPdfBytes = buildMinimalPdf([
    'Jane Doe - Full-Stack Engineer',
    'Email: jane@example.com | github.com/janedoe',
    'EXPERIENCE',
    '- Built React and Next.js web applications with TypeScript',
    '- Reduced API latency by 40% using PostgreSQL and Docker',
    '- Worked closely with product managers on sprint tasks',
    'SKILLS: React, TypeScript, Next.js, Node.js, PostgreSQL, Docker, REST',
    'EDUCATION: BSc Computer Science',
  ]);
  const okFd = new FormData();
  okFd.append(
    'cv',
    new File([Buffer.from(validPdfBytes)], 'jane-cv.pdf', { type: 'application/pdf' }),
  );
  okFd.append('jobDescription', SAMPLE_JD);
  const okRes = await analyzePost(
    new Request('http://localhost/api/analyze', { method: 'POST', body: okFd }),
  );
  assert.equal(okRes.status, 200);
  const okJson = (await okRes.json()) as AnalyzeApiResponse;
  assert.equal(okJson.ok, true);
  if (okJson.ok) {
    assert.ok(okJson.data.totalScore >= 0 && okJson.data.totalScore <= 100);
    console.log(
      `   ✓ POST /api/analyze 200 OK (totalScore=${okJson.data.totalScore}, latency=${okJson.data.meta.latencyMs}ms)`,
    );
  }
}

async function main() {
  loadEnvLocal();
  console.log('=== CVLens Faz 3: Gemini Structured Output & Hibrit API Testi ===\n');
  runUnitTests();
  await runLiveHybridTest();
  await runRouteHandlerTests();
  console.log('\n✓ Tüm Faz 3 testleri geçti');
}

main().catch((err) => {
  console.error('Faz 3 test hatası:', err);
  process.exitCode = 1;
});
