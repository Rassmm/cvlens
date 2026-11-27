import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { POST as analyzePost } from '../app/api/analyze/route';
import { GET as historyGet } from '../app/api/history/route';
import { isSupabaseConfigured } from '../lib/supabase';
import type { AnalysisRecord, AnalyzeApiResponse } from '../types/analysis';

/** Yerel test için `.env.local` değişkenlerini yükler */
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

const SAMPLE_JD = `Senior Full-Stack Software Engineer
Aranan Yetkinlikler:
- React, TypeScript ve Next.js ile modern web uygulamaları geliştirme deneyimi
- Node.js ve PostgreSQL ile ölçeklenebilir backend servisleri ve REST API tasarımı
- Docker, Kubernetes ve CI/CD süreçlerinde üretim ortamı tecrübesi
- Jest veya Playwright ile otomatik test yazma alışkanlığı`;

async function main() {
  loadEnvLocal();
  console.log('=== CVLens Faz 4: Uçtan Uca Analiz + Supabase Geçmiş Testi ===\n');

  assert.equal(isSupabaseConfigured(), true, 'Supabase ortam değişkenleri tanımlı olmalı');

  const pdfBytes = buildMinimalPdf([
    'Ahmet Yilmaz - Senior Full-Stack Engineer',
    'Email: ahmet@example.com | github.com/ahmetyilmaz',
    'EXPERIENCE',
    '- Built React and Next.js dashboards with TypeScript serving 15K users',
    '- Reduced PostgreSQL query latency by 45% and containerized services with Docker',
    '- Collaborated with product teams on weekly sprint deliveries',
    'SKILLS: TypeScript, JavaScript, React, Next.js, Node.js, PostgreSQL, Docker, REST',
    'EDUCATION: BSc Computer Engineering',
  ]);

  const formData = new FormData();
  formData.append(
    'cv',
    new File([Buffer.from(pdfBytes)], 'demo-cv.pdf', { type: 'application/pdf' }),
  );
  formData.append('jobDescription', SAMPLE_JD);

  // 1. POST /api/analyze -> Hibrit skor + Supabase INSERT
  const analyzeRes = await analyzePost(
    new Request('http://localhost/api/analyze', { method: 'POST', body: formData }),
  );
  assert.equal(analyzeRes.status, 200);
  const analyzeJson = (await analyzeRes.json()) as AnalyzeApiResponse;
  assert.equal(analyzeJson.ok, true);
  if (!analyzeJson.ok) throw new Error('Analiz başarısız');

  assert.ok(analyzeJson.data.id, 'Analiz sonucu Supabase UUID id ile dönmeli');
  console.log(
    `1) POST /api/analyze 200 OK -> id=${analyzeJson.data.id}, totalScore=${analyzeJson.data.totalScore}, latency=${analyzeJson.data.meta.latencyMs}ms`,
  );

  // 2. GET /api/history -> Az önce eklenen kaydın SELECT ile dönmesi
  const historyRes = await historyGet(
    new Request('http://localhost/api/history?limit=10', { method: 'GET' }),
  );
  assert.equal(historyRes.status, 200);
  const historyJson = (await historyRes.json()) as {
    ok: boolean;
    configured: boolean;
    data: AnalysisRecord[];
  };
  assert.equal(historyJson.ok, true);
  assert.equal(historyJson.configured, true);

  const found = historyJson.data.find((item) => item.id === analyzeJson.data.id);
  assert.ok(found, 'Kaydedilen analiz GET /api/history sonucunda yer almalı');
  assert.equal(found.total_score, analyzeJson.data.totalScore);
  console.log(
    `2) GET /api/history 200 OK -> ${historyJson.data.length} kayıt listelendi, yeni kayıt doğrulandı (job_title="${found.job_title}")`,
  );

  console.log('\n✓ Tüm Faz 4 Supabase & API testleri geçti');
}

main().catch((err) => {
  console.error('Faz 4 test hatası:', err);
  process.exitCode = 1;
});
