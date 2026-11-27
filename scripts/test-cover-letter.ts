import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { POST as coverLetterPost } from '../app/api/cover-letter/route';
import {
  buildPrintableCoverLetterHtml,
  countCoverLetterWords,
  extractCoverLetterPlaceholders,
  serializeCoverLetterToMarkdown,
  serializeCoverLetterToPlainText,
} from '../lib/coverLetterSerializer';
import { GeminiAnalysisError } from '../lib/geminiAnalyzer';
import { parseAndValidateCoverLetterOutput } from '../lib/geminiCoverLetter';
import type {
  CoverLetterApiResponse,
  CoverLetterDocument,
} from '../types/coverLetter';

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
  console.log('1) Ön Yazı birim ve serileştirme testleri çalıştırılıyor...');

  const sampleLetter: CoverLetterDocument = {
    language: 'tr',
    tone: 'professional',
    header: {
      fullName: 'Şahıs Örnek <script>alert(1)</script>',
      headline: 'Senior Full-Stack Yazılım Mühendisi',
      email: 'sahis@example.com',
      phone: '+90 555 000 00 00',
      location: 'İstanbul',
      linkedin: 'linkedin.com/in/sahis-ornek',
      github: 'github.com/sahisornek',
      website: 'javascript:alert(1)',
      recipientName: 'Mühendislik İşe Alım Ekibi',
      companyName: 'BulutTech A.Ş.',
      targetRole: 'Senior Full-Stack Software Engineer',
      dateLabel: '27 Kasım 2026',
    },
    subjectLine: 'Senior Full-Stack Software Engineer Başvurusu — Şahıs Örnek',
    salutation: 'Sayın Mühendislik İşe Alım Ekibi,',
    openingParagraph:
      'Yüksek trafikli web uygulamalarınızda Next.js ve Node.js mimarilerini ölçeklendirmek üzere ölçülebilir deneyimlerimi ekibinize taşımak için başvuruyorum.',
    bodyParagraphs: [
      'BulutTeknoloji A.Ş. bünyesinde SaaS yönetim panelinin sayfa yüklenme süresini %35 iyileştirdim ve 10K aktif kullanıcılı analiz panosunda API gecikmesini 120ms seviyesine indirdim.',
      'Benzer şekilde Redis önbellekleme katmanında teslimat hızını [%X] artırarak üretim ortamı kararlılığını güçlendirdim.',
    ],
    closingParagraph:
      'Ön yüz performansı ve veri tabanı optimizasyonu alanındaki deneyimlerimin BulutTech A.Ş. ekibine nasıl katkı sağlayacağını görüşmek isterim.',
    signOff: 'Saygılarımla,',
  };

  // (a) Kelime sayısı ve yer tutucu tespiti
  const wordCount = countCoverLetterWords(sampleLetter);
  assert.ok(wordCount > 40, 'Kelime sayısı sıfırdan büyük olmalı');
  assert.deepEqual(extractCoverLetterPlaceholders(sampleLetter), ['[%X]']);

  // (b) Düz metin ve Markdown serileştirme
  const plain = serializeCoverLetterToPlainText(sampleLetter);
  assert.ok(plain.includes('Konu: Senior Full-Stack Software Engineer Başvurusu'));
  assert.ok(plain.includes('Sayın Mühendislik İşe Alım Ekibi,'));
  assert.ok(plain.includes('Saygılarımla,'));

  const markdown = serializeCoverLetterToMarkdown(sampleLetter);
  assert.ok(markdown.includes('— Ön Yazı'));
  assert.ok(markdown.includes('**Konu:**'));

  // (c) HTML XSS koruması + Türkçe UTF-8 karakterler
  const html = buildPrintableCoverLetterHtml(sampleLetter);
  assert.ok(html.includes('Şahıs Örnek &lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('ölçülebilir'));
  assert.ok(!html.includes('href="javascript:alert(1)"'), 'Tehlikeli javascript: URL engellenmeli');
  assert.ok(html.includes('href="https://linkedin.com/in/sahis-ornek"'));

  // (d) Gemini şema doğrulama: boş dateLabel ve signOff fallback + max 6 evidenceHighlights
  const jsonWithFallbacks = JSON.stringify({
    letter: {
      ...sampleLetter,
      header: { ...sampleLetter.header, dateLabel: '' },
      signOff: '',
    },
    evidenceHighlights: Array.from({ length: 8 }, (_, idx) => ({
      jdRequirement: `Gereksinim ${idx + 1}`,
      cvEvidence: `Kanıt ${idx + 1}`,
      howUsed: `Kullanım ${idx + 1}`,
    })),
  });

  const validated = parseAndValidateCoverLetterOutput(jsonWithFallbacks);
  assert.ok(validated.letter.header.dateLabel.length > 0, 'Boş dateLabel otomatik dolmalı');
  assert.equal(validated.letter.signOff, 'Saygılarımla,');
  assert.equal(validated.evidenceHighlights.length, 6, 'evidenceHighlights en fazla 6 olmalı');

  // (e) Geçersiz JSON ve boş bodyParagraphs reddedilmeli
  assert.throws(
    () => parseAndValidateCoverLetterOutput('{bozuk'),
    (err: unknown) => err instanceof GeminiAnalysisError && err.code === 'INVALID_RESPONSE',
  );
  assert.throws(
    () =>
      parseAndValidateCoverLetterOutput(
        JSON.stringify({
          letter: { ...sampleLetter, bodyParagraphs: [] },
          evidenceHighlights: [],
        }),
      ),
    (err: unknown) => err instanceof GeminiAnalysisError && err.code === 'INVALID_RESPONSE',
  );

  console.log('   ✓ Birim ve serileştirme testleri geçti.\n');
}

async function runRouteHandlerValidationTests() {
  console.log('2) POST /api/cover-letter doğrulama testleri çalıştırılıyor...');

  // (a) Eksik CV -> 400 INVALID_INPUT
  const missingRes = await coverLetterPost(
    new Request('http://localhost/api/cover-letter', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ cvText: '', jobDescription: SAMPLE_JD }),
    }),
  );
  assert.equal(missingRes.status, 400);
  const missingJson = (await missingRes.json()) as CoverLetterApiResponse;
  assert.equal(missingJson.ok, false);
  if (!missingJson.ok) assert.equal(missingJson.error.code, 'INVALID_INPUT');

  // (b) Kısa iş ilanı -> 400 INVALID_INPUT
  const shortJdRes = await coverLetterPost(
    new Request('http://localhost/api/cover-letter', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ cvText: SAMPLE_CV, jobDescription: 'Çok kısa ilan' }),
    }),
  );
  assert.equal(shortJdRes.status, 400);
  const shortJdJson = (await shortJdRes.json()) as CoverLetterApiResponse;
  assert.equal(shortJdJson.ok, false);
  if (!shortJdJson.ok) assert.equal(shortJdJson.error.code, 'INVALID_INPUT');

  // (c) Geçersiz PDF -> 422 PDF_PARSE_FAILED
  const badPdfFd = new FormData();
  badPdfFd.append(
    'cv',
    new File([Buffer.from('not-a-pdf', 'utf8')], 'fake.pdf', { type: 'application/pdf' }),
  );
  badPdfFd.append('jobDescription', SAMPLE_JD);
  const badPdfRes = await coverLetterPost(
    new Request('http://localhost/api/cover-letter', { method: 'POST', body: badPdfFd }),
  );
  assert.equal(badPdfRes.status, 422);
  const badPdfJson = (await badPdfRes.json()) as CoverLetterApiResponse;
  assert.equal(badPdfJson.ok, false);
  if (!badPdfJson.ok) assert.equal(badPdfJson.error.code, 'PDF_PARSE_FAILED');

  console.log('   ✓ Route Handler doğrulama testleri geçti.\n');
}

async function runLiveCoverLetterTest() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.log('3) [ATLANDI] GEMINI_API_KEY tanımlı olmadığı için canlı Gemini testi atlandı.');
    return;
  }

  console.log('3) Canlı Gemini POST /api/cover-letter testi çalıştırılıyor...');
  const res = await coverLetterPost(
    new Request('http://localhost/api/cover-letter', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        cvText: SAMPLE_CV,
        cvLinks: ['https://github.com/ornekaday', 'https://linkedin.com/in/ahmetyilmaz'],
        jobDescription: SAMPLE_JD,
        companyName: 'BulutTech A.Ş.',
        recipientName: 'Mühendislik Ekibi',
        tone: 'confident',
        targetLanguage: 'tr',
        confirmedSkills: ['Redis'],
      }),
    }),
  );

  assert.equal(res.status, 200, `Beklenen 200, gelen ${res.status}`);
  const payload = (await res.json()) as CoverLetterApiResponse;
  if (!payload.ok) throw new Error(payload.error.message);
  assert.equal(payload.ok, true);

  const { data } = payload;
  assert.ok(data.letter.openingParagraph.length > 20, 'openingParagraph dolu olmalı');
  assert.ok(data.letter.bodyParagraphs.length >= 1, 'En az 1 gelişme paragrafı olmalı');
  assert.ok(data.evidenceHighlights.length >= 1, 'En az 1 kanıt eşleşmesi olmalı');
  assert.ok(data.meta.wordCount > 50, 'Kelime sayısı 50 üzerinde olmalı');

  const plain = serializeCoverLetterToPlainText(data.letter);
  assert.ok(
    data.letter.header.companyName.includes('BulutTech') || plain.includes('BulutTech'),
    'Şirket adı çıktıda yer almalı',
  );

  console.log(
    `   ✓ POST /api/cover-letter 200 OK (model=${data.meta.model}, latency=${data.meta.latencyMs}ms, words=${data.meta.wordCount}, highlights=${data.evidenceHighlights.length})`,
  );
}

async function main() {
  loadEnvLocal();
  console.log('=== CVLens İlana Özel Ön Yazı (Cover Letter) Test Paketi ===\n');
  runUnitTests();
  await runRouteHandlerValidationTests();
  await runLiveCoverLetterTest();
  console.log('\n✓ Tüm Ön Yazı testleri geçti');
}

main().catch((err) => {
  console.error('Cover Letter test hatası:', err);
  process.exitCode = 1;
});
