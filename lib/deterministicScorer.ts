import { DETERMINISTIC_SUB_WEIGHTS } from '@/lib/constants';
import { TECH_KEYWORDS } from '@/lib/techKeywords';
import { countWords, escapeRegExp, normalizeText, splitLines } from '@/lib/textUtils';
import type {
  DeterministicBreakdown,
  KeywordMatchDetail,
  MetricDensityDetail,
  StructureCheckDetail,
} from '@/types/analysis';

/** Tam metrik puanı (100) için hedeflenen metrikli madde oranı (%50) */
const TARGET_METRIC_RATIO = 0.5;

/** 1-2 sayfalık dengeli bir CV için ideal kelime sayısı aralığı */
const WORD_COUNT_RANGE = { min: 350, max: 1200 } as const;

/** Madde işareti ile başlayan satırları yakalar */
const BULLET_PREFIX_REGEX = /^[•\-*▪●◦–·►✓]\s*/;

/** E-posta, LinkedIn ve GitHub kontrol kalıpları */
const EMAIL_REGEX = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const LINKEDIN_REGEX = /linkedin\.com\/in\//i;
const GITHUB_REGEX = /github\.com\/[A-Za-z0-9-]+/i;

/** Türkçe/İngilizce bölüm başlığı eşanlamlıları (normalize edilmiş biçimde) */
const SECTION_SYNONYMS: Record<string, string[]> = {
  experience: [
    'experience',
    'work experience',
    'professional experience',
    'employment',
    'deneyim',
    'is deneyimi',
    'tecrube',
  ],
  education: ['education', 'egitim', 'ogrenim'],
  skills: [
    'skills',
    'technical skills',
    'yetenekler',
    'beceriler',
    'yetkinlikler',
    'teknik beceriler',
  ],
  projects: ['projects', 'projeler', 'proje'],
};

interface CompiledKeyword {
  canonical: string;
  aliasRegexes: RegExp[];
  caseSensitiveRegexes: RegExp[];
}

/**
 * Modül yüklendiğinde tüm teknik terim regex'lerini bir kez derler.
 * Kelime sınırı lookaround'ları sayesinde `java` terimi `javascript` içinde
 * eşleşmezken `c++` ve `.net` gibi özel karakterli terimler yakalanır.
 */
const COMPILED_KEYWORDS: CompiledKeyword[] = TECH_KEYWORDS.map((entry) => ({
  canonical: entry.canonical,
  aliasRegexes: entry.aliases.map(
    (alias) => new RegExp(`(?<![a-z0-9])${escapeRegExp(alias)}(?![a-z0-9+#])`),
  ),
  caseSensitiveRegexes: (entry.caseSensitiveAliases ?? []).map(
    (alias) => new RegExp(`(?<![A-Za-z0-9])${escapeRegExp(alias)}(?![A-Za-z0-9+#])`),
  ),
}));

/** Metinde geçen teknik anahtar kelimeleri sözlük sırasıyla ve benzersiz döndürür */
export function extractTechKeywords(text: string): string[] {
  const normalized = normalizeText(text);
  const found: string[] = [];

  for (const item of COMPILED_KEYWORDS) {
    const matchedNormalized = item.aliasRegexes.some((re) => re.test(normalized));
    const matchedCaseSensitive = item.caseSensitiveRegexes.some((re) => re.test(text));
    if (matchedNormalized || matchedCaseSensitive) {
      found.push(item.canonical);
    }
  }

  return found;
}

/** İş ilanındaki teknik anahtar kelimelerin CV'de karşılanma oranını puanlar */
export function scoreKeywords(cvText: string, jdText: string): KeywordMatchDetail {
  const jdKeywords = extractTechKeywords(jdText);
  const cvSet = new Set(extractTechKeywords(cvText));

  const matched = jdKeywords.filter((kw) => cvSet.has(kw));
  const missing = jdKeywords.filter((kw) => !cvSet.has(kw));
  const totalJdKeywords = jdKeywords.length;

  // İlanda sözlükten tanınan teknik terim yoksa adayı cezalandırmamak için nötr 50 puan verilir
  const score =
    totalJdKeywords === 0 ? 50 : Math.round((matched.length / totalJdKeywords) * 100);

  return {
    score,
    matched,
    missing,
    totalJdKeywords,
  };
}

/** Birim/yüzde/para içeren kesin metrik kalıpları */
const STRONG_METRIC_PATTERNS: RegExp[] = [
  // Yüzdeler (örn. 40%, %35)
  /\d+(?:[.,]\d+)?\s?%|%\s?\d+(?:[.,]\d+)?/gi,
  // Para tutarları (örn. $120K, 5000 TL)
  /[$€₺£]\s?\d+(?:[.,]\d+)?|\b\d+(?:[.,]\d+)?\s?(?:tl|usd|eur)(?![a-zçğıöşü0-9])/gi,
  // Birimli teknik veya ürün metrikleri (örn. 120ms, 60 FPS, 10K kullanıcı)
  /\b\d+(?:[.,]\d+)?\s?(?:ms|sn|s|fps|k|m|b|x|kb|mb|gb|tb|rps|qps|req\/s|users|kullanici|kullanıcı|saat|hours|gün|days)(?![a-zçğıöşü0-9])/gi,
  // Çarpanlar (örn. 3x, 2.5x)
  /\b\d+(?:[.,]\d+)?x(?![a-zçğıöşü0-9])/gi,
];

/** Tarih kalıpları (örn. 03/2022, 11.2023) çıplak sayı kontrolünden önce maskelenir */
const DATE_PATTERN_REGEX = /\b\d{1,2}[./]\d{4}\b/g;

/** Çıplak 2+ basamaklı sayılar */
const BARE_NUMBER_REGEX = /\b\d{2,}\b/g;

/** Tek bir madde satırından ölçülebilir metrik ifadelerini çıkarır */
function extractLineMetrics(line: string): string[] {
  const matches: string[] = [];

  for (const pattern of STRONG_METRIC_PATTERNS) {
    pattern.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = pattern.exec(line)) !== null) {
      matches.push(m[0].trim());
    }
  }

  // Güçlü metrik zaten varsa çıplak sayı aramaya gerek yok; yoksa yıl/tarih hariç 2+ basamaklı sayıya bak
  if (matches.length === 0) {
    const withoutDates = line.replace(DATE_PATTERN_REGEX, ' ');
    BARE_NUMBER_REGEX.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = BARE_NUMBER_REGEX.exec(withoutDates)) !== null) {
      const value = Number(m[0]);
      // 1950–2039 arası sayılar deneyim/eğitim yılı kabul edilip metrik sayılmaz
      if (value >= 1950 && value <= 2039) {
        continue;
      }
      matches.push(m[0]);
    }
  }

  return matches;
}

/** CV maddelerinde ölçülebilir metrik kullanım yoğunluğunu puanlar */
export function scoreMetricDensity(cvText: string): MetricDensityDetail {
  const lines = splitLines(cvText);
  const bulletLines = lines.filter((line) => BULLET_PREFIX_REGEX.test(line));

  // PDF satır kayması madde işaretlerini bölebileceği için sezgisel fallback uygulanır
  const candidates =
    bulletLines.length >= 3
      ? bulletLines
      : lines.filter((line) => {
          const wc = countWords(line);
          return wc >= 6 && wc <= 60;
        });

  const bulletCount = candidates.length;
  if (bulletCount === 0) {
    return {
      score: 0,
      bulletCount: 0,
      bulletsWithMetrics: 0,
      examples: [],
    };
  }

  let bulletsWithMetrics = 0;
  const examples: string[] = [];
  const seenExamples = new Set<string>();

  for (const line of candidates) {
    const lineMetrics = extractLineMetrics(line);
    if (lineMetrics.length > 0) {
      bulletsWithMetrics += 1;
      for (const metric of lineMetrics) {
        if (!seenExamples.has(metric) && examples.length < 8) {
          seenExamples.add(metric);
          examples.push(metric);
        }
      }
    }
  }

  const ratio = bulletsWithMetrics / bulletCount;
  const score = Math.min(100, Math.round((ratio / TARGET_METRIC_RATIO) * 100));

  return {
    score,
    bulletCount,
    bulletsWithMetrics,
    examples,
  };
}

/** İletişim bilgileri, kelime dengesi ve temel CV bölümlerini kontrol eder */
export function scoreStructure(
  cvText: string,
  links: string[] = [],
): StructureCheckDetail {
  // İkon arkasına gizlenmiş gömülü PDF bağlantıları da kontrole dahil edilir
  const searchable = `${cvText}\n${links.join('\n')}`;

  const hasEmail = EMAIL_REGEX.test(searchable);
  const hasLinkedIn = LINKEDIN_REGEX.test(searchable);
  const hasGitHub = GITHUB_REGEX.test(searchable);

  const wordCount = countWords(cvText);
  const wordCountOk =
    wordCount >= WORD_COUNT_RANGE.min && wordCount <= WORD_COUNT_RANGE.max;

  const lines = splitLines(cvText).map((line) => normalizeText(line));
  const sectionsFound: string[] = [];
  const sectionsMissing: string[] = [];

  for (const [sectionKey, synonyms] of Object.entries(SECTION_SYNONYMS)) {
    const found = lines.some(
      (line) =>
        line.length > 0 &&
        line.length < 40 &&
        synonyms.some((syn) => line.startsWith(syn)),
    );
    if (found) {
      sectionsFound.push(sectionKey);
    } else {
      sectionsMissing.push(sectionKey);
    }
  }

  const rawScore =
    (hasEmail ? 20 : 0) +
    (hasLinkedIn ? 15 : 0) +
    (hasGitHub ? 15 : 0) +
    (wordCountOk ? 20 : 0) +
    30 * (sectionsFound.length / Object.keys(SECTION_SYNONYMS).length);

  return {
    score: Math.round(rawScore),
    hasEmail,
    hasLinkedIn,
    hasGitHub,
    wordCount,
    wordCountOk,
    sectionsFound,
    sectionsMissing,
  };
}

/** Tüm deterministik kontrolleri çalıştırıp ağırlıklı alt toplamı hesaplar */
export function scoreDeterministic(
  cvText: string,
  jdText: string,
  links: string[] = [],
): DeterministicBreakdown {
  const keywords = scoreKeywords(cvText, jdText);
  const metrics = scoreMetricDensity(cvText);
  const structure = scoreStructure(cvText, links);

  const score = Math.round(
    keywords.score * DETERMINISTIC_SUB_WEIGHTS.keywords +
      metrics.score * DETERMINISTIC_SUB_WEIGHTS.metrics +
      structure.score * DETERMINISTIC_SUB_WEIGHTS.structure,
  );

  return {
    score,
    keywords,
    metrics,
    structure,
  };
}
