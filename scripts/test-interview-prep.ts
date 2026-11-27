import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { POST as evaluateAnswerPost } from '../app/api/interview-prep/evaluate/route';
import { POST as interviewPrepPost } from '../app/api/interview-prep/route';
import { GeminiAnalysisError } from '../lib/geminiAnalyzer';
import {
  parseAndValidateAnswerEvaluationOutput,
  parseAndValidateInterviewPrepOutput,
} from '../lib/geminiInterviewPrep';
import {
  buildPrintableInterviewPrepHtml,
  extractInterviewPlaceholders,
  serializeInterviewPrepToMarkdown,
  serializeInterviewPrepToPlainText,
} from '../lib/interviewPrepSerializer';
import type {
  EvaluateAnswerApiResponse,
  InterviewAnswerEvaluation,
  InterviewPrepApiResponse,
  InterviewPrepSession,
} from '../types/interviewPrep';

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

const SAMPLE_CV = `
Ahmet Yılmaz
E-posta: ahmet.yilmaz@example.com | github.com/ornekaday | linkedin.com/in/ahmetyilmaz | İstanbul

ÖZET
React, TypeScript, Next.js ve PostgreSQL ile ölçeklenebilir web uygulamaları geliştiren Full-Stack Yazılım Mühendisi.

DENEYİM
Full-Stack Geliştirici — BulutTeknoloji A.Ş. (2022 - 2025)
• Next.js ve TypeScript kullanarak SaaS yönetim panelini baştan tasarladım ve sayfa yüklenme süresini %35 hızlandırdım.
• 10K aktif kullanıcılı analiz panosunda API yanıt gecikmesini 120ms seviyesine indirdim.
• PostgreSQL sorgularını optimize ettim ve Docker ile servisleri konteynerize ettim.

PROJELER
Akıllı Sipariş Platformu
• React ve Node.js kullanarak günlük 2500 siparişi işleyen arayüzü geliştirdim.

YETENEKLER
TypeScript, JavaScript, React, Next.js, Node.js, PostgreSQL, REST, Docker

EĞİTİM
Bilgisayar Mühendisliği Lisans — İstanbul Teknik Üniversitesi (2018 - 2022)
`;

const SAMPLE_JD = `
Senior Full-Stack Software Engineer
Aranan Yetkinlikler:
- React, TypeScript ve Next.js ile yüksek trafikli web uygulamaları geliştirme deneyimi
- Node.js ile ölçeklenebilir backend servis ve REST / GraphQL API tasarımı
- PostgreSQL veri modelleme ve Redis ile önbellekleme deneyimi
- Docker, Kubernetes ve CI/CD (GitHub Actions) ile üretim ortamı tecrübesi
`;

function runUnitTests() {
  console.log('1) Mülakat Simülatörü birim ve serileştirme testleri çalıştırılıyor...');

  const sampleSession: InterviewPrepSession = {
    language: 'tr',
    candidateName: 'Şahıs Örnek <script>alert(1)</script>',
    targetRole: 'Senior Full-Stack Engineer',
    focusMode: 'mixed',
    difficulty: 'deep',
    readinessSummary:
      'Next.js ve PostgreSQL alanlarında güçlü kanıtlar mevcut; Kubernetes tarafında köprü kurulmalı.',
    focusAreas: ['Next.js App Router', 'PostgreSQL Optimizasyonu', 'Redis & Caching'],
    questions: [
      {
        id: 'q-1',
        category: 'project_deep_dive',
        difficulty: 'hard',
        targetSkill: 'PostgreSQL & API Latency',
        question:
          '10K aktif kullanıcılı analiz panosunda API yanıt süresini 120ms seviyesine indirirken hangi darboğazları tespit ettiniz?',
        whyAsked: 'Gerçek üretim performans optimizasyonu deneyimini doğrular.',
        followUpPrompt: 'Trafik 10 kat artsaydı indeksleme ve önbellek stratejiniz nasıl değişirdi?',
        expectedSignals: ['EXPLAIN ANALYZE kullanımı', 'İndeks ve N+1 sorgu tespiti'],
        redFlags: ['Sadece donanım artırmaktan bahsetmek'],
        sampleAnswerOutline:
          'BulutTeknoloji A.Ş. panelinde sorgu planlarını inceleyip bileşik indeksler ekledim ve yanıt süresini 120ms seviyesine düşürdüm; ek önbellekleme ile [%X] iyileşme sağlanabilir.',
      },
      {
        id: 'q-2',
        category: 'gap_probe',
        difficulty: 'medium',
        targetSkill: 'Kubernetes',
        question:
          'Docker deneyiminizi Kubernetes üzerinde sıfır kesintili dağıtım (zero-downtime rollout) mimarisine nasıl taşırsınız?',
        whyAsked: 'İlandaki Kubernetes boşluğunu komşu Docker bilgisi üzerinden ölçer.',
        followUpPrompt: 'Readiness ve liveness probe ayarlarını nasıl tasarlarsınız?',
        expectedSignals: ['RollingUpdate stratejisi', 'Health check kavramı'],
        redFlags: ['Üretimde Kubernetes kullandığını iddia etmek'],
        sampleAnswerOutline:
          'Doğrudan üretim Kubernetes yönetimim bulunmuyor ancak Docker konteynerizasyonu tecrübemi Pod, Deployment ve readiness probe prensipleriyle hızla uyarlayabilirim.',
      },
    ],
    questionsToAskInterviewer: [
      {
        question: 'Ekibin şu anki en kritik ölçeklenebilirlik darboğazı nedir?',
        purpose: 'İlk 90 günde değer katılacak alanı anlamak.',
      },
    ],
  };

  const sampleAnswers: Record<string, string> = {
    'q-1': 'EXPLAIN ANALYZE ile N+1 sorgularını tespit edip composite index ekledim.',
  };

  const sampleEvals: Record<string, InterviewAnswerEvaluation> = {
    'q-1': {
      score: 84,
      verdict: 'strong',
      strengths: ['EXPLAIN ANALYZE ve indeksleme vurgusu net'],
      missingPoints: ['P95/P99 gecikme ölçümü belirtilebilir'],
      improvedAnswer:
        'EXPLAIN ANALYZE ile darboğazları bulup composite index ekledim ve P95 süreyi [N ms] düşürdüm.',
      followUpQuestion: 'Write-heavy tablolarda ek indeksin maliyetini nasıl dengelersiniz?',
    },
  };

  // (a) Yer tutucu çıkarımı
  assert.deepEqual(extractInterviewPlaceholders(sampleSession, sampleEvals), [
    '[%X]',
    '[N ms]',
  ]);

  // (b) Düz metin ve Markdown serileştirme
  const plain = serializeInterviewPrepToPlainText(sampleSession, sampleAnswers, sampleEvals);
  assert.ok(plain.includes('Teknik Mülakat Hazırlık Rehberi'));
  assert.ok(plain.includes('AI Değerlendirme Puanı: 84/100'));

  const markdown = serializeInterviewPrepToMarkdown(
    sampleSession,
    sampleAnswers,
    sampleEvals,
  );
  assert.ok(markdown.includes('# Teknik Mülakat Hazırlık Rehberi'));
  assert.ok(markdown.includes('## Mülakatçıya Sorabileceğiniz Sorular'));

  // (c) HTML XSS koruması ve Türkçe UTF-8 karakterler
  const html = buildPrintableInterviewPrepHtml(sampleSession, sampleAnswers, sampleEvals);
  assert.ok(html.includes('Şahıs Örnek &lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(!html.includes('<script>alert(1)</script>'), 'Script etiketi kaçışlanmalı');
  assert.ok(html.includes('Güçlendirilmiş Cevap'));

  // (d) Gemini oturum şema doğrulama + id fallback
  const sessionJson = JSON.stringify({
    session: {
      ...sampleSession,
      questions: sampleSession.questions.map((q) => ({ ...q, id: '' })),
    },
  });
  const validatedSession = parseAndValidateInterviewPrepOutput(sessionJson);
  assert.equal(validatedSession.session.questions.length, 2);
  assert.equal(validatedSession.session.questions[0].id, 'q-1');
  assert.equal(validatedSession.session.questions[1].id, 'q-2');

  // (e) Cevap değerlendirme şema doğrulama + skor-karar tutarlılığı
  const validatedEval = parseAndValidateAnswerEvaluationOutput(
    JSON.stringify({
      score: 91,
      verdict: 'needs_work', // Bilerek tutarsız gönderiliyor; skora göre 'strong' olmalı
      strengths: ['Somut örnek'],
      missingPoints: ['Cache invalidation'],
      improvedAnswer: 'Güçlendirilmiş cevap metni.',
      followUpQuestion: 'Cache stampede durumunu nasıl önlersiniz?',
    }),
  );
  assert.equal(validatedEval.score, 91);
  assert.equal(validatedEval.verdict, 'strong');

  // (f) Geçersiz JSON reddi
  assert.throws(
    () => parseAndValidateInterviewPrepOutput('{bozuk'),
    (err: unknown) => err instanceof GeminiAnalysisError && err.code === 'INVALID_RESPONSE',
  );
  assert.throws(
    () =>
      parseAndValidateAnswerEvaluationOutput(
        JSON.stringify({ score: 'bad', verdict: 'solid' }),
      ),
    (err: unknown) => err instanceof GeminiAnalysisError && err.code === 'INVALID_RESPONSE',
  );

  console.log('   ✓ Birim ve serileştirme testleri geçti.\n');
}

async function runRouteHandlerValidationTests() {
  console.log('2) Route Handler doğrulama testleri çalıştırılıyor...');

  // (a) Eksik CV -> 400 INVALID_INPUT
  const missingRes = await interviewPrepPost(
    new Request('http://localhost/api/interview-prep', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ cvText: '', jobDescription: SAMPLE_JD }),
    }),
  );
  assert.equal(missingRes.status, 400);
  const missingJson = (await missingRes.json()) as InterviewPrepApiResponse;
  assert.equal(missingJson.ok, false);
  if (!missingJson.ok) assert.equal(missingJson.error.code, 'INVALID_INPUT');

  // (b) Kısa iş ilanı -> 400 INVALID_INPUT
  const shortJdRes = await interviewPrepPost(
    new Request('http://localhost/api/interview-prep', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ cvText: SAMPLE_CV, jobDescription: 'Çok kısa ilan' }),
    }),
  );
  assert.equal(shortJdRes.status, 400);
  const shortJdJson = (await shortJdRes.json()) as InterviewPrepApiResponse;
  assert.equal(shortJdJson.ok, false);
  if (!shortJdJson.ok) assert.equal(shortJdJson.error.code, 'INVALID_INPUT');

  // (c) Geçersiz PDF -> 422 PDF_PARSE_FAILED
  const badPdfFd = new FormData();
  badPdfFd.append(
    'cv',
    new File([Buffer.from('not-a-pdf', 'utf8')], 'fake.pdf', { type: 'application/pdf' }),
  );
  badPdfFd.append('jobDescription', SAMPLE_JD);
  const badPdfRes = await interviewPrepPost(
    new Request('http://localhost/api/interview-prep', { method: 'POST', body: badPdfFd }),
  );
  assert.equal(badPdfRes.status, 422);
  const badPdfJson = (await badPdfRes.json()) as InterviewPrepApiResponse;
  assert.equal(badPdfJson.ok, false);
  if (!badPdfJson.ok) assert.equal(badPdfJson.error.code, 'PDF_PARSE_FAILED');

  // (d) Evaluate endpoint kısa cevap -> 400 INVALID_INPUT
  const shortAnsRes = await evaluateAnswerPost(
    new Request('http://localhost/api/interview-prep/evaluate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        questionId: 'q-1',
        question: 'Next.js App Router üzerinde SSR ve CSR farklarını anlatır mısınız?',
        candidateAnswer: 'Kısa',
      }),
    }),
  );
  assert.equal(shortAnsRes.status, 400);
  const shortAnsJson = (await shortAnsRes.json()) as EvaluateAnswerApiResponse;
  assert.equal(shortAnsJson.ok, false);
  if (!shortAnsJson.ok) assert.equal(shortAnsJson.error.code, 'INVALID_INPUT');

  // (e) Evaluate endpoint eksik soru -> 400 INVALID_INPUT
  const missingQuestionRes = await evaluateAnswerPost(
    new Request('http://localhost/api/interview-prep/evaluate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        questionId: 'q-1',
        question: '',
        candidateAnswer: 'Bu soru için yeterli uzunlukta bir örnek cevap metni.',
      }),
    }),
  );
  assert.equal(missingQuestionRes.status, 400);

  console.log('   ✓ Route Handler doğrulama testleri geçti.\n');
}

async function runLiveInterviewTests() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.log(
      '3) [ATLANDI] GEMINI_API_KEY tanımlı olmadığı için canlı Gemini testleri atlandı.',
    );
    return;
  }

  console.log('3) Canlı Gemini POST /api/interview-prep testi çalıştırılıyor...');
  const prepRes = await interviewPrepPost(
    new Request('http://localhost/api/interview-prep', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        cvText: SAMPLE_CV,
        cvLinks: ['https://github.com/ornekaday', 'https://linkedin.com/in/ahmetyilmaz'],
        jobDescription: SAMPLE_JD,
        focusMode: 'mixed',
        difficulty: 'deep',
        questionCount: 4,
        targetLanguage: 'tr',
        confirmedSkills: ['Redis'],
        missingSkills: ['Kubernetes', 'GraphQL'],
      }),
    }),
  );

  assert.equal(prepRes.status, 200, `Beklenen 200, gelen ${prepRes.status}`);
  const prepPayload = (await prepRes.json()) as InterviewPrepApiResponse;
  if (!prepPayload.ok) throw new Error(prepPayload.error.message);

  const { session, meta } = prepPayload.data;
  assert.ok(session.questions.length >= 3, 'En az 3 mülakat sorusu üretilmeli');
  assert.ok(session.readinessSummary.length > 15, 'Hazırlık özeti dolu olmalı');
  console.log(
    `   ✓ POST /api/interview-prep 200 OK (model=${meta.model}, latency=${meta.latencyMs}ms, questions=${meta.questionCount})`,
  );

  const firstQuestion = session.questions[0];
  console.log('4) Canlı Gemini POST /api/interview-prep/evaluate testi çalıştırılıyor...');
  const evalRes = await evaluateAnswerPost(
    new Request('http://localhost/api/interview-prep/evaluate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        questionId: firstQuestion.id,
        question: firstQuestion.question,
        category: firstQuestion.category,
        targetSkill: firstQuestion.targetSkill,
        expectedSignals: firstQuestion.expectedSignals,
        candidateAnswer:
          'BulutTeknoloji A.Ş. projemizde Next.js ve PostgreSQL kullandık. Öncelikle EXPLAIN ANALYZE ile yavaş sorguları bulup composite index ekledim, ardından sık erişilen özet veriler için önbellekleme kurgulayarak API yanıt süresini 120ms seviyesine düşürdüm.',
        cvText: SAMPLE_CV,
        jobDescription: SAMPLE_JD,
        language: session.language,
      }),
    }),
  );

  assert.equal(evalRes.status, 200, `Beklenen 200, gelen ${evalRes.status}`);
  const evalPayload = (await evalRes.json()) as EvaluateAnswerApiResponse;
  if (!evalPayload.ok) throw new Error(evalPayload.error.message);

  assert.ok(
    evalPayload.data.evaluation.score >= 0 && evalPayload.data.evaluation.score <= 100,
    'Değerlendirme skoru 0-100 aralığında olmalı',
  );
  assert.ok(evalPayload.data.evaluation.improvedAnswer.length > 20);
  assert.ok(evalPayload.data.evaluation.followUpQuestion.length > 10);
  console.log(
    `   ✓ POST /api/interview-prep/evaluate 200 OK (score=${evalPayload.data.evaluation.score}, verdict=${evalPayload.data.evaluation.verdict}, latency=${evalPayload.data.meta.latencyMs}ms)`,
  );
}

async function main() {
  loadEnvLocal();
  console.log('=== CVLens Teknik Mülakat Simülatörü Test Paketi ===\n');
  runUnitTests();
  await runRouteHandlerValidationTests();
  await runLiveInterviewTests();
  console.log('\n✓ Tüm Teknik Mülakat Simülatörü testleri geçti');
}

main().catch((err) => {
  console.error('Interview Prep test hatası:', err);
  process.exitCode = 1;
});
