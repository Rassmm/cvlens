/** Algılanan belge dili */
export type DetectedLanguage = 'tr' | 'en';

/**
 * Metni karşılaştırmalar için normalize eder.
 * Türkçe 'İ'.toLowerCase() çağrısı birleşik nokta (\u0307) ürettiği için
 * önce NFD ayrıştırması ile aksan/birleşik işaretler temizlenir,
 * ardından noktasız 'ı' harfi 'i'ye çevrilir.
 */
export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i');
}

/** Düzenli ifade (RegExp) özel karakterlerini güvenli biçimde kaçırır */
export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Metindeki toplam kelime sayısını döndürür */
export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

/** Metni satırlara böler, kenar boşluklarını temizler ve boş satırları atar */
export function splitLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

const TURKISH_STOPWORDS = new Set([
  've',
  'ile',
  'icin',
  'olarak',
  'bir',
  'bu',
  'da',
  'de',
  'olan',
  'veya',
  'gibi',
  'kadar',
  'uzere',
  'hakkinda',
  'deneyim',
  'deneyimi',
  'egitim',
  'yetenekler',
  'beceriler',
  'yetkinlikler',
  'projeler',
  'ozet',
  'aranan',
  'nitelikler',
  'sorumluluklar',
  'tercih',
  'sebepleri',
  'gelistirme',
  'gelistirici',
  'muhendisi',
  'muhendisligi',
  'lisans',
  'universitesi',
  'sirket',
  'calisma',
  'surec',
  'surecleri',
  'yonetim',
  'yonetimi',
  'kullanarak',
  'gelistirdim',
  'sagladim',
  'yaptim',
  'ettim',
  'kurdum',
  'ekip',
  'takim',
  'aday',
  'ilan',
  'ilani',
  'pozisyon',
  'staj',
  'stajyeri',
  'yillik',
  'seviyesinde',
  'alaninda',
  'uzerinde',
  'hakimiyet',
  'olceklenebilir',
  'uretim',
]);

const ENGLISH_STOPWORDS = new Set([
  'the',
  'and',
  'with',
  'for',
  'that',
  'this',
  'from',
  'into',
  'using',
  'across',
  'about',
  'who',
  'where',
  'which',
  'experience',
  'education',
  'skills',
  'projects',
  'summary',
  'requirements',
  'responsibilities',
  'qualifications',
  'preferred',
  'developed',
  'built',
  'engineered',
  'designed',
  'implemented',
  'managed',
  'led',
  'created',
  'improved',
  'reduced',
  'increased',
  'student',
  'university',
  'computer',
  'software',
  'engineering',
  'engineer',
  'developer',
  'seeking',
  'proficient',
  'languages',
  'native',
  'internship',
  'intern',
  'remote',
  'pipeline',
  'pipelines',
  'workflows',
  'familiarity',
  'hands-on',
  'present',
  'expected',
  'team',
  'role',
  'work',
  'works',
  'apply',
  'applying',
  'strong',
  'year',
  'years',
]);

const TURKISH_DIACRITIC_REGEX = /[çğıöşüÇĞİÖŞÜ]/;

/**
 * CV veya iş ilanı metninin baskın dilini ('tr' | 'en') belirler.
 * İngilizce CV içinde geçen şehir/kurum adları ("Düzce, Türkiye", "Çelik Kubbe")
 * gibi tekil özel isimlerin dili yanlışlıkla Türkçe seçmesini engellemek için
 * kelime frekansı ağırlıklı puanlama uygular.
 */
export function detectDocumentLanguage(text: string): DetectedLanguage {
  const rawTokens = text.toLocaleLowerCase('tr-TR').match(/[\p{L}-]+/gu) ?? [];
  if (rawTokens.length === 0) return 'tr';

  let trScore = 0;
  let enScore = 0;
  const seenTurkishDiacriticWords = new Set<string>();

  for (const rawToken of rawTokens) {
    const norm = normalizeText(rawToken);
    if (!norm || norm.length < 2) continue;

    if (TURKISH_STOPWORDS.has(norm)) {
      trScore += 2;
    }
    if (ENGLISH_STOPWORDS.has(norm)) {
      enScore += 2;
    }

    if (TURKISH_DIACRITIC_REGEX.test(rawToken) && !seenTurkishDiacriticWords.has(norm)) {
      seenTurkishDiacriticWords.add(norm);
      trScore += 0.5;
    }
  }

  return enScore > trScore ? 'en' : 'tr';
}
