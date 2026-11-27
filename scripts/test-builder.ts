import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { POST as enhanceSectionPost } from '../app/api/build-cv/enhance/route';
import { POST as buildCvPost } from '../app/api/build-cv/route';
import {
  buildPrintableCvHtml,
  extractPlaceholders,
  serializeCvToMarkdown,
  serializeCvToPlainText,
} from '../lib/cvTextSerializer';
import { GeminiAnalysisError } from '../lib/geminiAnalyzer';
import {
  parseAndValidateBuildCvOutput,
  parseAndValidateEnhanceSectionOutput,
} from '../lib/geminiBuilder';
import type {
  BuildCvApiResponse,
  EnhanceSectionApiResponse,
} from '../types/builder';
import type { TailoredCvDocument } from '../types/tailor';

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

async function runUnitTests() {
  // 1. Öğrenci profili (experience: []) + diller + tiyo tekilleştirme testi
  const studentPayload = {
    cv: {
      language: 'tr',
      contact: {
        fullName: 'Zeynep Karahan',
        headline: 'Endüstri Mühendisliği Öğrencisi | İş Geliştirme Stajyeri',
        email: 'zeynep@example.com',
        phone: '+90 555 000 1122',
        location: 'İstanbul',
        linkedin: 'linkedin.com/in/zeynepkarahan',
        github: '',
        website: '',
      },
      summary:
        'Süreç analizi ve öğrenci kulübü organizasyonlarında aktif rol alan Endüstri Mühendisliği 3. sınıf öğrencisi.',
      experience: [],
      projects: [
        {
          name: 'Kampüs Yemek İsrafı Azaltma Projesi',
          techStack: 'Excel, Anket Analizi',
          link: '',
          bullets: [
            'Haftalık tüketim verilerini Excel ile analiz ederek israfı [%X] azaltacak ön sipariş akışı tasarladı.',
          ],
        },
      ],
      skillCategories: [
        { category: 'Analiz & Raporlama', items: ['Microsoft Excel', 'Veri Analizi', 'Excel'] },
        { category: 'İletişim & Koordinasyon', items: ['Sunum Teknikleri', 'Etkinlik Yönetimi'] },
      ],
      education: [
        {
          institution: 'Marmara Üniversitesi',
          degree: 'Endüstri Mühendisliği (Lisans)',
          period: '2023 - Devam Ediyor',
          details: 'GNO: 3.38 / 4.00',
        },
      ],
      languages: [
        { language: 'İngilizce', level: 'B2' },
        { language: 'İngilizce', level: 'C1' },
        { language: 'Almanca', level: 'A2' },
      ],
      certifications: ['İleri Excel ile Raporlama', 'İleri Excel ile Raporlama'],
    },
    coachSummary: 'Öğrenci profili için proje ve kulüp deneyimleri başarıyla öne çıkarıldı.',
    coachingTips: [
      {
        id: 't1',
        section: 'projects',
        priority: 'high',
        title: 'Anket katılımcı sayısını ekle',
        advice: 'Kaç öğrenciyle anket yaptığını belirtirsen çalışmanın ölçeği netleşir.',
        exampleSnippet: '320 öğrencinin katıldığı anket verisini Excel Pivot Tablo ile analiz ettim.',
      },
      {
        id: 't2',
        section: 'projects',
        priority: 'medium',
        title: 'Anket katılımcı sayısını ekle',
        advice: 'Tekrarlanan başlık filtrelenmelidir.',
        exampleSnippet: 'Tekrar',
      },
    ],
    skillBoosts: [
      {
        skill: 'Microsoft Excel',
        whyItMatters: 'Analitik staj ilanlarında Excel düzeyi en kritik filtrelerden biridir.',
        whatToSpecify: ['Pivot Tablo', 'XLOOKUP / DÜŞEYARA', 'Veri Görselleştirme'],
        sampleFraming: 'Excel (Pivot Tablo, DÜŞEYARA, Dashboard Raporlama)',
      },
    ],
  };

  const parsedStudent = parseAndValidateBuildCvOutput(
    `\`\`\`json\n${JSON.stringify(studentPayload)}\n\`\`\``,
  );
  assert.equal(parsedStudent.cv.experience.length, 0);
  assert.equal(parsedStudent.cv.languages?.length, 2);
  assert.equal(parsedStudent.cv.certifications.length, 1);
  assert.equal(parsedStudent.coachingTips.length, 1);
  assert.equal(parsedStudent.skillBoosts.length, 1);

  // 2. Geçersiz JSON hata kontrolü
  assert.throws(
    () => parseAndValidateBuildCvOutput('{bozuk-json'),
    (err) => err instanceof GeminiAnalysisError && err.code === 'INVALID_RESPONSE',
  );

  // 3. Tekil bölüm güçlendirme doğrulamaları
  const summaryEnhance = parseAndValidateEnhanceSectionOutput(
    JSON.stringify({
      improvedSummary: 'Güçlü ve ölçülebilir özet cümlesi.',
      explanation: 'Etki odaklı hale getirildi.',
      tips: [
        {
          id: 's1',
          section: 'summary',
          priority: 'bonus',
          title: 'Hedef alanı vurgula',
          advice: 'İlk cümlede hedef rolü geçirmek okuyucunun dikkatini toplar.',
          exampleSnippet: 'İş geliştirme stajı hedefleyen 3. sınıf öğrencisi.',
        },
      ],
    }),
    'summary',
  );
  assert.equal(summaryEnhance.improvedSummary, 'Güçlü ve ölçülebilir özet cümlesi.');

  const skillsEnhance = parseAndValidateEnhanceSectionOutput(
    JSON.stringify({
      improvedSkillCategories: [
        { category: 'Ofis & Analiz', items: ['Excel (Pivot Tablo)', 'SQL'] },
      ],
      explanation: 'Yetenekler gruplandı.',
      tips: [],
    }),
    'skills',
  );
  assert.equal(skillsEnhance.improvedSkillCategories?.length, 1);

  assert.throws(
    () =>
      parseAndValidateEnhanceSectionOutput(
        JSON.stringify({ improvedBullets: [], explanation: 'Boş', tips: [] }),
        'experience',
      ),
    (err) => err instanceof GeminiAnalysisError && err.code === 'INVALID_RESPONSE',
  );

  // 4. Serializer, dil bölümü, yer tutucu ve Classic / Modern şablon HTML testi
  const doc: TailoredCvDocument = parsedStudent.cv;
  const plain = serializeCvToPlainText(doc);
  assert.ok(plain.includes('YABANCI DİLLER'));
  assert.ok(plain.includes('İngilizce: B2'));

  const md = serializeCvToMarkdown(doc);
  assert.ok(md.includes('## YABANCI DİLLER'));
  assert.ok(md.includes('- **Almanca:** A2'));

  const placeholders = extractPlaceholders(doc);
  assert.deepEqual(placeholders, ['[%X]']);

  const classicHtml = buildPrintableCvHtml(doc, 'classic');
  const modernHtml = buildPrintableCvHtml(doc, 'modern');
  assert.ok(classicHtml.includes('YABANCI DİLLER'));
  assert.ok(modernHtml.includes('#4338ca'));
  assert.notEqual(classicHtml, modernHtml);

  console.log('✓ Builder birim testleri (parser, şema, diller, şablonlar) geçti');
}

async function runApiValidationTests() {
  // Boş ad soyad reddi
  const resNoName = await buildCvPost(
    new Request('http://localhost/api/build-cv', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        careerLevel: 'student',
        targetLanguage: 'tr',
        contact: { fullName: 'A', email: '', phone: '', location: '', linkedin: '', website: '', github: '' },
        skills: ['Excel'],
      }),
    }),
  );
  assert.equal(resNoName.status, 400);
  const jsonNoName = (await resNoName.json()) as BuildCvApiResponse;
  assert.equal(jsonNoName.ok, false);

  // İçeriksiz profil reddi
  const resNoContent = await buildCvPost(
    new Request('http://localhost/api/build-cv', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        careerLevel: 'student',
        targetLanguage: 'tr',
        contact: { fullName: 'Zeynep Karahan', email: '', phone: '', location: '', linkedin: '', website: '', github: '' },
        experience: [],
        projects: [],
        education: [],
        skills: [],
      }),
    }),
  );
  assert.equal(resNoContent.status, 400);

  // Geçersiz enhance bölüm tipi reddi
  const resBadSection = await enhanceSectionPost(
    new Request('http://localhost/api/build-cv/enhance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ section: 'unknown', language: 'tr' }),
    }),
  );
  assert.equal(resBadSection.status, 400);

  // Kısa summary reddi
  const resShortSummary = await enhanceSectionPost(
    new Request('http://localhost/api/build-cv/enhance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ section: 'summary', language: 'tr', summary: 'kısa' }),
    }),
  );
  assert.equal(resShortSummary.status, 400);
  const jsonShortSummary = (await resShortSummary.json()) as EnhanceSectionApiResponse;
  assert.equal(jsonShortSummary.ok, false);

  console.log('✓ Builder API doğrulama testleri geçti');
}

async function runOptionalLiveGeminiTest() {
  loadEnvLocal();
  if (process.env.SKIP_LIVE_GEMINI === '1' || !process.env.GEMINI_API_KEY?.trim()) {
    console.log('ℹ Canlı Gemini builder testi atlandı (SKIP_LIVE_GEMINI=1 veya API anahtarı yok)');
    return;
  }

  const res = await buildCvPost(
    new Request('http://localhost/api/build-cv', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        careerLevel: 'student',
        targetRole: 'İş Geliştirme Stajyeri',
        targetSector: 'Teknoloji',
        targetLanguage: 'tr',
        contact: {
          fullName: 'Zeynep Karahan',
          email: 'zeynep@example.com',
          phone: '+90 555 010 2030',
          location: 'İstanbul',
          linkedin: 'linkedin.com/in/zeynepkarahan',
          website: '',
          github: '',
        },
        aboutYou: 'Endüstri mühendisliği öğrencisiyim, veri analizi ve ürün yönetimi ilgimi çekiyor.',
        experience: [],
        projects: [
          {
            name: 'Yemek İsrafı Azaltma Çalışması',
            context: 'Üniversite Projesi',
            link: '',
            rawNotes: 'Anket yapıp Excel ile verileri inceledik ve öneri raporu sunduk.',
          },
        ],
        education: [
          {
            institution: 'Marmara Üniversitesi',
            degree: 'Endüstri Mühendisliği',
            period: '2023 - Devam Ediyor',
            details: 'GNO 3.38',
          },
        ],
        skills: ['Microsoft Excel', 'Veri Analizi', 'Sunum'],
        languages: [{ language: 'İngilizce', level: 'B2' }],
        certifications: [],
      }),
    }),
  );

  assert.equal(res.status, 200);
  const json = (await res.json()) as BuildCvApiResponse;
  assert.equal(json.ok, true);
  if (json.ok) {
    assert.ok(json.data.cv.summary.length > 20);
    assert.ok(json.data.coachingTips.length >= 1);
    console.log(
      `✓ Canlı Gemini builder testi geçti (${json.data.meta.model}, ${json.data.meta.latencyMs} ms, ${json.data.coachingTips.length} tiyo)`,
    );
  }
}

async function main() {
  console.log('=== CVLens Sıfırdan AI CV Oluşturucu Testleri ===');
  await runUnitTests();
  await runApiValidationTests();
  await runOptionalLiveGeminiTest();
  console.log('\n✓ Tüm builder testleri başarıyla tamamlandı');
}

main().catch((err) => {
  console.error('Test başarısız:', err);
  process.exit(1);
});
