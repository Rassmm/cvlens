import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { POST as tailorPost } from '../app/api/tailor/route';
import {
  buildPrintableCvHtml,
  extractContactLinks,
  extractPlaceholders,
  serializeCvToMarkdown,
  serializeCvToPlainText,
} from '../lib/cvTextSerializer';
import { scoreDeterministic } from '../lib/deterministicScorer';
import { GeminiAnalysisError } from '../lib/geminiAnalyzer';
import { parseAndValidateTailorOutput } from '../lib/geminiTailor';
import type { TailorApiResponse, TailoredCvDocument } from '../types/tailor';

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
• Next.js ve TypeScript kullanarak yönetim panelini geliştirdim ve sayfa açılış süresini %35 hızlandırdım.
• Node.js API katmanında ekip içi sprint hedeflerini destekledim ve kod kalitesini artırdım.
• PostgreSQL sorgularını optimize ettim ve Docker ile servisleri konteynerize ettim.

PROJELER
Akıllı Sipariş Platformu
• React ve Node.js kullanarak gerçek zamanlı sipariş akışı arayüzü geliştirdim.

YETENEKLER
Frontend: TypeScript, JavaScript, React, Next.js
Backend: Node.js, PostgreSQL, REST, Docker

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
  console.log('1) CV Uyarlama birim ve serileştirme testleri çalıştırılıyor...');

  const sampleDoc: TailoredCvDocument = {
    language: 'tr',
    contact: {
      fullName: 'Şahıs Örnek <script>alert(1)</script>',
      headline: 'Senior Full-Stack Yazılım Mühendisi',
      email: 'sahis@example.com',
      phone: '+90 555 000 00 00',
      location: 'İstanbul',
      linkedin: 'linkedin.com/in/sahis-ornek',
      github: 'github.com/sahisornek',
      website: 'javascript:alert(1)',
    },
    summary:
      'Ölçeklenebilir web uygulamaları ve ölçülebilir içerik geliştirme odaklı Full-Stack mühendis.',
    experience: [
      {
        company: 'BulutTeknoloji A.Ş.',
        role: 'Kıdemli Geliştirici',
        location: 'İstanbul',
        period: '2022 - 2025',
        bullets: [
          'Next.js ve TypeScript ile panel performansını [%X] oranında iyileştirdim.',
          'Node.js ve PostgreSQL servislerinde API yanıt süresini 120ms seviyesine indirdim.',
          'Docker ile kurulum ve dağıtım akışlarını otomatikleştirdim.',
        ],
      },
    ],
    projects: [
      {
        name: 'Sipariş Takip Sistemi',
        techStack: 'React, Node.js, PostgreSQL',
        link: 'github.com/sahisornek/orders',
        bullets: ['Günlük 2500 siparişi destekleyen arayüz bileşenlerini geliştirdim.'],
      },
    ],
    skillCategories: [
      { category: 'Frontend', items: ['React', 'TypeScript', 'Next.js'] },
      { category: 'Backend', items: ['Node.js', 'PostgreSQL', 'Docker'] },
    ],
    education: [
      {
        institution: 'İstanbul Teknik Üniversitesi',
        degree: 'Bilgisayar Mühendisliği Lisans',
        period: '2018 - 2022',
        details: 'Dağıtık web servisleri üzerine bitirme projesi.',
      },
    ],
    certifications: ['AWS Cloud Practitioner'],
  };

  // (a) Yer tutucu tespiti
  const placeholders = extractPlaceholders(sampleDoc);
  assert.deepEqual(placeholders, ['[%X]']);

  // (b) Serileştirme -> scoreDeterministic entegrasyonu ve metrik artış doğrulaması
  const plainBefore = serializeCvToPlainText(sampleDoc);
  const links = extractContactLinks(sampleDoc);
  const scoreBefore = scoreDeterministic(plainBefore, SAMPLE_JD, links);

  assert.equal(scoreBefore.structure.sectionsMissing.length, 0);
  assert.equal(scoreBefore.structure.hasEmail, true);
  assert.equal(scoreBefore.structure.hasLinkedIn, true);
  assert.equal(scoreBefore.structure.hasGitHub, true);

  const filledDoc: TailoredCvDocument = {
    ...sampleDoc,
    experience: [
      {
        ...sampleDoc.experience[0],
        bullets: [
          'Next.js ve TypeScript ile panel performansını %40 oranında iyileştirdim.',
          ...sampleDoc.experience[0].bullets.slice(1),
        ],
      },
    ],
  };
  assert.equal(extractPlaceholders(filledDoc).length, 0);
  const scoreAfter = scoreDeterministic(
    serializeCvToPlainText(filledDoc),
    SAMPLE_JD,
    extractContactLinks(filledDoc),
  );
  assert.ok(
    scoreAfter.metrics.score > scoreBefore.metrics.score,
    '[%X] -> %40 yapıldığında metrik yoğunluğu skoru artmalı',
  );

  // (c) Markdown ve HTML XSS / Türkçe karakter kontrolü
  const markdown = serializeCvToMarkdown(filledDoc);
  assert.ok(markdown.includes('## DENEYİM'));
  assert.ok(markdown.includes('AWS Cloud Practitioner'));

  const html = buildPrintableCvHtml(filledDoc);
  assert.ok(html.includes('Şahıs Örnek &lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('Ölçülebilir') || html.includes('ölçülebilir'));
  assert.ok(!html.includes('href="javascript:alert(1)"'), 'Tehlikeli javascript: URL engellenmeli');
  assert.ok(html.includes('href="https://linkedin.com/in/sahis-ornek"'));

  // (d) Gemini Tailor şema doğrulama ve confirmedSkills temizliği
  const validTailorJson = JSON.stringify({
    cv: filledDoc,
    changeNotes: [
      {
        section: 'Deneyim',
        change: 'İlk madde öne çıkarıldı.',
        reason: 'İlandaki Next.js beklentisiyle hizalandı.',
      },
    ],
    suggestedAdditions: {
      mustHave: ['Redis', 'redis', 'Kubernetes', 'GraphQL'],
      niceToHave: ['Kubernetes', 'Playwright', 'Playwright'],
    },
  });

  const validated = parseAndValidateTailorOutput(validTailorJson, ['Redis']);
  assert.deepEqual(validated.suggestedAdditions.mustHave, ['Kubernetes', 'GraphQL']);
  assert.deepEqual(validated.suggestedAdditions.niceToHave, ['Playwright']);
  assert.equal(validated.changeNotes.length, 1);

  assert.throws(
    () => parseAndValidateTailorOutput('{bozuk'),
    (err: unknown) => err instanceof GeminiAnalysisError && err.code === 'INVALID_RESPONSE',
  );
  assert.throws(
    () => parseAndValidateTailorOutput(JSON.stringify({ changeNotes: [] })),
    (err: unknown) => err instanceof GeminiAnalysisError && err.code === 'INVALID_RESPONSE',
  );

  console.log('   ✓ Birim ve serileştirme testleri geçti.\n');
}

async function runRouteHandlerValidationTests() {
  console.log('2) POST /api/tailor doğrulama testleri çalıştırılıyor...');

  // (a) Boş JSON gövdesi -> 400 INVALID_INPUT
  const missingRes = await tailorPost(
    new Request('http://localhost/api/tailor', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ cvText: '', jobDescription: SAMPLE_JD }),
    }),
  );
  assert.equal(missingRes.status, 400);
  const missingJson = (await missingRes.json()) as TailorApiResponse;
  assert.equal(missingJson.ok, false);
  if (!missingJson.ok) assert.equal(missingJson.error.code, 'INVALID_INPUT');

  // (b) Kısa iş ilanı -> 400 INVALID_INPUT
  const shortJdRes = await tailorPost(
    new Request('http://localhost/api/tailor', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ cvText: SAMPLE_CV, jobDescription: 'Kısa ilan' }),
    }),
  );
  assert.equal(shortJdRes.status, 400);
  const shortJdJson = (await shortJdRes.json()) as TailorApiResponse;
  assert.equal(shortJdJson.ok, false);
  if (!shortJdJson.ok) assert.equal(shortJdJson.error.code, 'INVALID_INPUT');

  // (c) Geçersiz PDF -> 422 PDF_PARSE_FAILED
  const badPdfFd = new FormData();
  badPdfFd.append(
    'cv',
    new File([Buffer.from('not-a-pdf', 'utf8')], 'fake.pdf', { type: 'application/pdf' }),
  );
  badPdfFd.append('jobDescription', SAMPLE_JD);
  const badPdfRes = await tailorPost(
    new Request('http://localhost/api/tailor', { method: 'POST', body: badPdfFd }),
  );
  assert.equal(badPdfRes.status, 422);
  const badPdfJson = (await badPdfRes.json()) as TailorApiResponse;
  assert.equal(badPdfJson.ok, false);
  if (!badPdfJson.ok) assert.equal(badPdfJson.error.code, 'PDF_PARSE_FAILED');

  console.log('   ✓ Route Handler doğrulama testleri geçti.\n');
}

async function runLiveTailorTest() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.log('3) [ATLANDI] GEMINI_API_KEY tanımlı olmadığı için canlı Gemini testi atlandı.');
    return;
  }

  console.log('3) Canlı Gemini POST /api/tailor testi çalıştırılıyor...');
  const res = await tailorPost(
    new Request('http://localhost/api/tailor', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        cvText: SAMPLE_CV,
        cvLinks: ['https://github.com/ornekaday', 'https://linkedin.com/in/ahmetyilmaz'],
        jobDescription: SAMPLE_JD,
        confirmedSkills: ['Redis'],
        targetLanguage: 'tr',
      }),
    }),
  );

  assert.equal(res.status, 200, `Beklenen 200, gelen ${res.status}`);
  const payload = (await res.json()) as TailorApiResponse;
  if (!payload.ok) throw new Error(payload.error.message);
  assert.equal(payload.ok, true);

  const { data } = payload;
  assert.ok(data.cv.contact.fullName.length > 0, 'fullName dolu olmalı');
  assert.ok(data.cv.experience.length > 0, 'experience en az 1 kayıt içermeli');
  assert.ok(data.cv.skillCategories.length > 0, 'skillCategories dolu olmalı');

  const serialized = serializeCvToPlainText(data.cv);
  assert.ok(
    serialized.toLowerCase().includes('redis'),
    'Onaylanan Redis yetkinliği üretilen CV içinde yer almalı',
  );

  const allSuggested = [
    ...data.suggestedAdditions.mustHave,
    ...data.suggestedAdditions.niceToHave,
  ].map((s) => s.toLowerCase());
  assert.ok(
    !allSuggested.includes('redis'),
    'Onaylanan Redis yetkinliği suggestedAdditions içinde tekrar önerilmemeli',
  );

  const liveScore = scoreDeterministic(
    serialized,
    SAMPLE_JD,
    extractContactLinks(data.cv),
  );
  console.log(
    `   ✓ POST /api/tailor 200 OK (model=${data.meta.model}, latency=${data.meta.latencyMs}ms, ATS ${data.originalDeterministic.score} -> ${liveScore.score})`,
  );
}

async function main() {
  loadEnvLocal();
  console.log('=== CVLens CV Düzenleyici (Tailor) Test Paketi ===\n');
  runUnitTests();
  await runRouteHandlerValidationTests();
  await runLiveTailorTest();
  console.log('\n✓ Tüm CV Düzenleyici testleri geçti');
}

main().catch((err) => {
  console.error('Tailor test hatası:', err);
  process.exitCode = 1;
});
