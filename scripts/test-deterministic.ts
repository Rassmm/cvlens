import assert from 'node:assert/strict';
import { DETERMINISTIC_SUB_WEIGHTS } from '../lib/constants';
import {
  extractTechKeywords,
  scoreDeterministic,
  scoreMetricDensity,
  scoreStructure,
} from '../lib/deterministicScorer';
import { PdfParseError, parsePdf } from '../lib/pdfParser';
import { countWords, normalizeText } from '../lib/textUtils';

/** Örnek CV: ~400 kelime, Türkçe/İngilizce karışık, GitHub var ama LinkedIn yok */
const SAMPLE_CV = `
Ahmet Yılmaz
E-posta: ahmet.yilmaz@example.com | github.com/ornekaday | İstanbul, Türkiye

ÖZET
Ölçeklenebilir web uygulamaları ve yüksek performanslı kullanıcı arayüzleri geliştiren Senior Frontend ve Full-Stack Yazılım Mühendisi. Modern React mimarileri, tip güvenli TypeScript geliştirme, erişilebilir tasarım sistemleri ve veri tabanı optimizasyonu alanlarında 5 yılı aşkın üretim deneyimi. Ürün ekipleriyle yakın çalışarak kullanıcı deneyimini ve mühendislik kalitesini ölçülebilir hedeflerle iyileştirmeye odaklanır.

DENEYİM

Kıdemli Frontend Geliştirici — BulutTeknoloji A.Ş. (2021 - 2023)
• Next.js ve TypeScript kullanarak şirketin ana SaaS yönetim panelini baştan tasarladım ve sayfa yüklenme süresini %35 oranında hızlandırdım.
• 10K kullanıcı tarafından aktif olarak kullanılan gerçek zamanlı analiz panosunda API yanıt gecikmesini 120ms seviyesine indirdim.
• Canlı grafik ve veri görselleştirme bileşenlerini optimize ederek tarayıcıda kararlı 60 FPS akıcılığı sağladım.
• Sunucu tarafı önbellekleme ve sorgu iyileştirmeleri sayesinde veritabanı okuma verimliliğini 3x artırdım.
• Ekip içi kod inceleme süreçlerini yönettim, teknik borç temizliğini planladım ve haftalık mimari toplantılarda kararları koordine ettim.
• Yeni katılan geliştiriciler için kapsamlı onboarding dokümanları hazırlayarak uyum sürecini standart hale getirdim.

Full-Stack Geliştirici — DijitalÇözümler Ltd. (2019 - 2021)
• Node.js ve PostgreSQL tabanlı kurumsal servislerin geliştirilmesinde, veri modellemesinde ve bakımında aktif rol aldım.
• Jest ile kapsamlı birim ve entegrasyon testleri yazarak üretim ortamındaki kritik hata oranını %45 düşürdüm.
• Docker konteyner yapısı kurarak yerel geliştirme ve test ortamlarını tüm ekip için standart hale getirdim.
• Ürün yöneticileri ve tasarımcılarla yakın çalışarak müşteri taleplerini haftalık sprint hedeflerine dönüştürdüm.

PROJELER

Akıllı Sipariş Takip Platformu
• React ve JavaScript tabanlı sipariş takip arayüzünü sıfırdan geliştirerek günlük 2500 aktif sipariş akışını kesintisiz destekledim.
• REST API uç noktalarını ve PostgreSQL indeksleme stratejilerini düzenleyerek raporlama ekranlarındaki bekleme süresini önemli ölçüde azalttım.

Açık Kaynak Bileşen Kütüphanesi
• Erişilebilir form, modal ve veri tablosu bileşenlerinden oluşan açık kaynaklı bir arayüz paketi yayınladım ve örnek dokümantasyonunu hazırladım.
• Geliştirici topluluğundan gelen geri bildirimlere ve hata bildirimlerine göre sürüm notlarını, erişilebilirlik etiketlerini ve örnek şablonları düzenli olarak güncelledim.

YETENEKLER
Diller: TypeScript, JavaScript, SQL
Frontend: React, Next.js, Tailwind CSS, HTML, CSS
Backend ve Veri: Node.js, PostgreSQL, REST
Araçlar ve Test: Docker, Jest, Git

EĞİTİM
Bilgisayar Mühendisliği Lisans — İstanbul Teknik Üniversitesi (2015 - 2019)
Bitirme projesi kapsamında dağıtık web servislerinin performans karşılaştırması ve yüksek eşzamanlı yük altındaki davranışları üzerine çalıştım; elde edilen bulguları bölüm seminerinde sundum.
`;

/** Örnek İş İlanı */
const SAMPLE_JD = `
Senior Full-Stack Software Engineer
Aranan Yetkinlikler:
- React, TypeScript ve Next.js ile modern web uygulamaları geliştirme deneyimi
- Backend servislerde Node.js veya Java deneyimi
- API katmanında GraphQL ve REST mimarilerine hakimiyet
- AWS üzerinde bulut altyapısı, Docker ve Kubernetes orkestrasyonu
- CI/CD boru hatları kurma ve otomatik test kültürü
`;

/** Test için bellek içinde geçerli, minimal bir PDF belgesi üretir */
function buildMinimalPdf(lines: string[]): Uint8Array {
  const esc = (s: string) =>
    s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const content =
    'BT /F1 12 Tf 14 TL 50 780 Td ' +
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

async function main() {
  console.log('=== CVLens Faz 2: Deterministik Motor & PDF Parser Testi ===\n');
  console.log(`Örnek CV kelime sayısı: ${countWords(SAMPLE_CV)}`);

  const breakdown = scoreDeterministic(SAMPLE_CV, SAMPLE_JD);

  console.table([
    {
      Bilesen: 'Anahtar Kelime (keywords)',
      Skor: breakdown.keywords.score,
      Agirlik: DETERMINISTIC_SUB_WEIGHTS.keywords,
      Katki: Number((breakdown.keywords.score * DETERMINISTIC_SUB_WEIGHTS.keywords).toFixed(2)),
    },
    {
      Bilesen: 'Metrik Yogunlugu (metrics)',
      Skor: breakdown.metrics.score,
      Agirlik: DETERMINISTIC_SUB_WEIGHTS.metrics,
      Katki: Number((breakdown.metrics.score * DETERMINISTIC_SUB_WEIGHTS.metrics).toFixed(2)),
    },
    {
      Bilesen: 'Yapi ve Linkler (structure)',
      Skor: breakdown.structure.score,
      Agirlik: DETERMINISTIC_SUB_WEIGHTS.structure,
      Katki: Number((breakdown.structure.score * DETERMINISTIC_SUB_WEIGHTS.structure).toFixed(2)),
    },
    {
      Bilesen: 'TOPLAM DETERMINISTIK',
      Skor: breakdown.score,
      Agirlik: 1,
      Katki: breakdown.score,
    },
  ]);

  console.log('Eşleşen terimler:', breakdown.keywords.matched);
  console.log('Eksik terimler:', breakdown.keywords.missing);
  console.log(
    `Metrik oranı: ${breakdown.metrics.bulletsWithMetrics}/${breakdown.metrics.bulletCount} madde`,
  );
  console.log('Metrik örnekleri:', breakdown.metrics.examples);
  console.log('Bulunan bölümler:', breakdown.structure.sectionsFound);
  console.log('Eksik bölümler:', breakdown.structure.sectionsMissing);
  console.log('Link/İletişim:', {
    hasEmail: breakdown.structure.hasEmail,
    hasLinkedIn: breakdown.structure.hasLinkedIn,
    hasGitHub: breakdown.structure.hasGitHub,
    wordCount: breakdown.structure.wordCount,
    wordCountOk: breakdown.structure.wordCountOk,
  });

  // (a) JavaScript içinde Java yanlış pozitif üretmemeli
  const jsOnly = extractTechKeywords('Senior JavaScript developer');
  assert.ok(jsOnly.includes('JavaScript'), 'JavaScript tespit edilmeli');
  assert.ok(!jsOnly.includes('Java'), 'JavaScript içinde Java eşleşmemeli');

  // (b) Özel karakterli ve çok kelimeli terimler yakalanmalı
  const specialKeys = extractTechKeywords('C++ ve .NET Core, CI/CD');
  assert.ok(specialKeys.includes('C++'), 'C++ tespit edilmeli');
  assert.ok(specialKeys.includes('.NET'), '.NET tespit edilmeli');
  assert.ok(specialKeys.includes('CI/CD'), 'CI/CD tespit edilmeli');

  // (c) Türkçe Unicode normalizasyonu
  assert.equal(normalizeText('DENEYİM'), 'deneyim');

  // (d) Örnek CV yapısal beklentileri
  assert.equal(breakdown.structure.hasLinkedIn, false);
  assert.equal(breakdown.structure.hasGitHub, true);
  assert.equal(breakdown.structure.sectionsMissing.length, 0);

  // (e) Tarih/yıl aralıkları metrik olarak sayılmamalı
  const metricEdge = scoreMetricDensity(
    '• 2019 - 2021 arası çalıştım ve ekip ile iş yaptım\n' +
      '• React ile arayüz geliştirdim ve bakımını yaptım\n' +
      '• Sayfa yüklenmesini %40 hızlandırdım ve iyileştirdim',
  );
  assert.equal(metricEdge.bulletsWithMetrics, 1);

  // (f) İlandaki eksik kritik terimler doğru bulunmalı
  assert.ok(breakdown.keywords.missing.includes('Java'));
  assert.ok(breakdown.keywords.missing.includes('Kubernetes'));
  assert.ok(breakdown.keywords.missing.includes('GraphQL'));

  // (g) PDF'ten gelen gömülü LinkedIn bağlantısı yapı kontrolünde tanınmalı
  assert.equal(
    scoreStructure('x', ['https://www.linkedin.com/in/test']).hasLinkedIn,
    true,
  );

  // PDF Parser testleri: geçerli minimal PDF ve geçersiz girdi
  const pdfBytes = buildMinimalPdf([
    'Jane Doe - Software Engineer',
    'Email: jane@example.com',
    'Built React dashboards used by 5000 users',
    'Reduced API latency by 40% with Redis caching',
  ]);
  const parsed = await parsePdf(pdfBytes);
  assert.equal(parsed.pageCount, 1);
  assert.ok(parsed.text.includes('React'), 'PDF metni React içermeli');
  assert.ok(parsed.text.includes('Redis'), 'PDF metni Redis içermeli');

  await assert.rejects(
    () => parsePdf(new TextEncoder().encode('merhaba')),
    (err: unknown) => err instanceof PdfParseError,
  );

  console.log('\n✓ Tüm testler geçti');
}

main().catch((err) => {
  console.error('Test hatası:', err);
  process.exitCode = 1;
});
