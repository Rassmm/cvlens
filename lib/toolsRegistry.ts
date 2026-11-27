export type CvLensToolStatus = 'active' | 'coming_soon';
export type CvLensToolAccent = 'sky' | 'indigo' | 'emerald' | 'amber' | 'violet';

/** CVLens modül merkezinde yer alan araç/özellik tanımı */
export interface CvLensToolItem {
  id: string;
  href: string;
  title: string;
  navLabel: string;
  badge: string;
  description: string;
  highlights: string[];
  ctaLabel: string;
  status: CvLensToolStatus;
  accent: CvLensToolAccent;
}

/**
 * CVLens ürün ailesindeki tüm modüllerin tek doğruluk kaynağı.
 * Yeni bir modül eklendiğinde buraya yeni bir kayıt eklenmesi Landing Page ve üst menüyü günceller.
 */
export const CVLENS_TOOLS: CvLensToolItem[] = [
  {
    id: 'create',
    href: '/create',
    title: 'AI CV Oluşturucu',
    navLabel: 'CV Oluştur',
    badge: 'Yeni · Sıfırdan CV',
    description:
      'Henüz hazır CV’si olmayan öğrenciler ve tüm meslekler için ham bilgilerinizi profesyonel CV’ye dönüştürür; cümleleri güzelleştirir ve sizi öne çıkaracak özel koçluk tiyoları verir.',
    highlights: [
      'Günlük dille girilen notları profesyonel ve etkileyici CV maddelerine çevirir',
      '"Bu becerinde şunu belirt" & bölüm bazlı AI koçluk tiyoları',
      'Klasik ATS / Modern şablon, TR/EN dil ve diğer modüllere tek tık aktarım',
    ],
    ctaLabel: 'Sıfırdan CV Oluştur',
    status: 'active',
    accent: 'sky',
  },
  {
    id: 'analyze',
    href: '/analyze',
    title: 'Hibrit CV ↔ İlan Analizi',
    navLabel: 'Hibrit Analiz',
    badge: '%40 Kural + %60 AI',
    description:
      'PDF özgeçmişinizi hedef iş ilanıyla karşılaştırır; deterministik ATS sinyallerini Gemini anlamsal değerlendirmesiyle birleştirerek şeffaf uyum skoru ve eksikler çıkarır.',
    highlights: [
      'Anahtar kelime, metrik yoğunluğu ve yapı kontrolleri',
      'Must-Have / Nice-to-Have eksik yetkinlik önceliklendirmesi',
      'Supabase geçmiş kayıtları ve tek tıkla Düzenleyici aktarımı',
    ],
    ctaLabel: 'Analiz Motorunu Aç',
    status: 'active',
    accent: 'indigo',
  },
  {
    id: 'tailor',
    href: '/tailor',
    title: 'İlana Göre CV Düzenleyici',
    navLabel: 'CV Düzenleyici',
    badge: 'Yeni · ATS PDF',
    description:
      'Özgeçmişinizi hedef iş ilanının önceliklerine göre gerçeğe sadık biçimde yeniden düzenler, eksik yetkinlikleri onayınızla ekler ve canlı ATS skoruyla A4 PDF üretir.',
    highlights: [
      'Sıfır halüsinasyon: sahte deneyim yok, metrikler için [%X] yer tutucu',
      '"Bende var, ekle" çipleri ve anlık Önce → Şimdi ATS skoru',
      'Bölüm bazlı interaktif editör, ATS PDF ve Markdown çıktısı',
    ],
    ctaLabel: 'CV Düzenleyiciyi Başlat',
    status: 'active',
    accent: 'emerald',
  },
  {
    id: 'cover-letter',
    href: '/cover-letter',
    title: 'İlana Özel Ön Yazı (Cover Letter)',
    navLabel: 'Ön Yazı',
    badge: 'Yeni · Kanıt Odaklı',
    description:
      'Analiz edilen CV kanıtlarınızı ve ilandaki kritik problemleri baz alarak şirkete özel, klişeden uzak ve kısa ön yazı taslakları üretir.',
    highlights: [
      'CV başarıları ↔ ilan gereksinimi kanıt eşleştirme',
      'Kurumsal, İddialı ve Kısa ton + TR/EN dil seçimi',
      'Canlı editör, A4 PDF, Markdown ve e-posta kopyalama',
    ],
    ctaLabel: 'Ön Yazı Stüdyosunu Aç',
    status: 'active',
    accent: 'amber',
  },
  {
    id: 'interview-prep',
    href: '/interview-prep',
    title: 'Teknik Mülakat Simülatörü',
    navLabel: 'Mülakat Simülatörü',
    badge: 'Yeni · Canlı Simülasyon',
    description:
      'İlan gereksinimleri, CV projeleriniz ve eksik yetkinlik alanlarınıza odaklanan hedefli teknik, sistem tasarımı ve STAR mülakat simülasyonu yapar; cevaplarınızı anlık puanlar.',
    highlights: [
      'Teknik derinlik, sistem tasarımı ve CV-ilan boşluk (gap) soruları',
      'Canlı simülasyon: cevabınızı yazın, AI mülakatçıdan anlık puan ve STAR geri bildirimi alın',
      'Güçlü cevap taslakları, kırmızı bayraklar ve A4 PDF / Markdown hazırlık rehberi',
    ],
    ctaLabel: 'Mülakat Simülatörünü Başlat',
    status: 'active',
    accent: 'violet',
  },
];

/** Üst navigasyonda ve aktif modül listelerinde gösterilecek kullanıma hazır araçlar */
export function getActiveTools(): CvLensToolItem[] {
  return CVLENS_TOOLS.filter((tool) => tool.status === 'active');
}
