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

/** Madde işareti (yaygın Unicode ve Word PDF glifleri dahil) ile başlayan satırları yakalar */
const BULLET_PREFIX_REGEX =
  /^(?:[•◦▪▫●○■□◆◇▸▹►▻‣⁃➢➤➔→✓✔★✦❖\-–—*·\uF0B7\uF0A7\uF076\uF0D8\uF0FC]+)\s+/;

/** E-posta, LinkedIn ve GitHub kontrol kalıpları */
const EMAIL_REGEX = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const LINKEDIN_REGEX = /linkedin\.com\/in\//i;
const GITHUB_REGEX = /github\.com\/[A-Za-z0-9_-]+/i;

/** Türkçe/İngilizce bölüm başlığı eşanlamlıları (normalize edilmiş biçimde) */
const SECTION_SYNONYMS: Record<string, string[]> = {
  experience: [
    'experience',
    'work experience',
    'professional experience',
    'employment',
    'employment history',
    'work history',
    'career history',
    'internships',
    'deneyim',
    'deneyimler',
    'deneyimlerim',
    'is deneyimi',
    'is deneyimleri',
    'is tecrubesi',
    'tecrube',
    'staj',
    'stajlar',
    'staj deneyimi',
  ],
  education: [
    'education',
    'academic background',
    'academic history',
    'egitim',
    'egitim bilgileri',
    'ogrenim',
    'ogrenim bilgileri',
    'akademik gecmis',
  ],
  skills: [
    'skills',
    'technical skills',
    'core competencies',
    'competencies',
    'tech stack',
    'technologies',
    'tools',
    'yetenekler',
    'beceriler',
    'yetkinlikler',
    'teknik beceriler',
    'teknik yetenekler',
    'teknik yetkinlikler',
  ],
  projects: [
    'projects',
    'selected projects',
    'key projects',
    'personal projects',
    'academic projects',
    'projeler',
    'projelerim',
    'proje',
    'secili projeler',
  ],
};

/** Bölüm başlığı kontrolü sırasında diğer yaygın alt başlıkları da ayırmak için ek başlıklar */
const EXTRA_HEADER_SYNONYMS = [
  'summary',
  'professional summary',
  'profile',
  'about',
  'about me',
  'ozet',
  'profesyonel ozet',
  'hakkimda',
  'languages',
  'yabanci diller',
  'diller',
  'certifications',
  'certificates',
  'sertifikalar',
  'awards',
  'oduller',
  'publications',
  'yayinlar',
  'references',
  'referanslar',
];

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
  aliasRegexes: [
    ...entry.aliases.map(
      (alias) => new RegExp(`(?<![a-z0-9])${escapeRegExp(alias)}(?![a-z0-9+#])`),
    ),
    ...(entry.customNormalizedPatterns ?? []),
  ],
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

/** Tek bir satırı veya sütun parçasını bölüm başlığı karşılaştırması için temizler */
function cleanHeadingCandidate(raw: string): string {
  let cleaned = normalizeText(raw)
    .replace(/^[•\-*▪●◦–—·►✓■□◆◇★❖|>#\d.)\s]+/, '')
    .replace(/[:\-—•|*#\s]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();

  // "e x p e r i e n c e" gibi harf aralıklı PDF başlıklarını tek kelimeye daralt
  if (/^(?:[a-z]\s+){3,}[a-z]$/.test(cleaned)) {
    cleaned = cleaned.replace(/\s+/g, '');
  }
  return cleaned;
}

/** Satırı hem bütün olarak hem de çok sütunlu ayırıcılarla parçalayarak başlık adaylarını döndürür */
function extractHeadingSegments(line: string): string[] {
  const segments = [line];
  const splitParts = line.split(/\s{3,}|\s*[|·•]\s*/);
  if (splitParts.length > 1) {
    for (const part of splitParts) {
      if (part.trim()) segments.push(part);
    }
  }
  return segments.map(cleanHeadingCandidate).filter((s) => s.length > 0 && s.length <= 55);
}

function matchesSynonym(segment: string, synonym: string): boolean {
  if (segment === synonym) return true;
  if (!segment.startsWith(synonym)) return false;
  const nextChar = segment.slice(synonym.length, synonym.length + 1);
  return /^[\s:&/\-—(]$/.test(nextChar);
}

function isSectionHeaderLine(line: string): boolean {
  const segments = extractHeadingSegments(line);
  if (segments.length === 0) return false;
  const allSynonyms = [
    ...Object.values(SECTION_SYNONYMS).flat(),
    ...EXTRA_HEADER_SYNONYMS,
  ];
  return segments.some((seg) =>
    allSynonyms.some((syn) => matchesSynonym(seg, syn)),
  );
}

const DATE_HEADER_REGEX =
  /(?:\b(?:19|20)\d{2}\s*[–\-—]\s*(?:(?:19|20)\d{2}|present|current|now|devam(?:\s+ediyor)?)\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|oca|sub|mar|nis|may|haz|tem|agu|eyl|eki|kas|ara)[a-z]*\s+(?:19|20)\d{2}\b|\b\d{1,2}[./]\d{4}\s*[–\-—])/i;

function isMetadataOrTitleLine(line: string): boolean {
  if (EMAIL_REGEX.test(line)) return true;
  if (DATE_HEADER_REGEX.test(line) && countWords(line) <= 18) return true;
  if (/\|/.test(line) && countWords(line) <= 16) return true;
  return false;
}

/** PDF'te satır sonlarından bölünen maddeleri tek mantıksal madde halinde birleştirir */
function extractLogicalBullets(cvText: string): string[] {
  const lines = splitLines(cvText);
  const bulletStartCount = lines.filter((line) => BULLET_PREFIX_REGEX.test(line)).length;

  if (bulletStartCount >= 3) {
    const logicalBullets: string[] = [];
    let current: string | null = null;
    let lastLineWasCompleteSentence = false;

    for (const line of lines) {
      if (BULLET_PREFIX_REGEX.test(line)) {
        if (current) logicalBullets.push(current);
        current = line.replace(BULLET_PREFIX_REGEX, '').trim();
        lastLineWasCompleteSentence = /[.!?]$/.test(current);
        continue;
      }

      if (current !== null) {
        const isHeaderOrMeta =
          isSectionHeaderLine(line) ||
          isMetadataOrTitleLine(line) ||
          (lastLineWasCompleteSentence &&
            /^[A-ZÇĞİÖŞÜ][^:]{1,35}:\s/.test(line)) ||
          (lastLineWasCompleteSentence &&
            countWords(line) <= 8 &&
            !/[.,;:!?]$/.test(line));

        if (isHeaderOrMeta) {
          logicalBullets.push(current);
          current = null;
          lastLineWasCompleteSentence = false;
        } else {
          // Tire ile bölünmüş satır sonu kelimelerini ("AI-\nassisted") birleştir
          if (current.endsWith('-') && /^[a-zçğıöşü]/i.test(line)) {
            current = `${current}${line}`;
          } else {
            current = `${current} ${line}`;
          }
          lastLineWasCompleteSentence = /[.!?]$/.test(line);
        }
      }
    }

    if (current) logicalBullets.push(current);
    return logicalBullets.filter((b) => countWords(b) >= 3);
  }

  // Madde işareti olmayan PDF'lerde bölüm başlıklarını ve iletişim satırlarını ayıklayıp satır kırılmalarını birleştir
  const mergedLines: string[] = [];
  let buffer = '';

  for (const line of lines) {
    if (isSectionHeaderLine(line) || isMetadataOrTitleLine(line)) {
      if (buffer) {
        mergedLines.push(buffer);
        buffer = '';
      }
      continue;
    }

    if (!buffer) {
      buffer = line;
    } else if (!/[.!?;:]$/.test(buffer) && countWords(buffer) < 40) {
      buffer =
        buffer.endsWith('-') && /^[a-zçğıöşü]/i.test(line)
          ? `${buffer}${line}`
          : `${buffer} ${line}`;
    } else {
      mergedLines.push(buffer);
      buffer = line;
    }
  }
  if (buffer) mergedLines.push(buffer);

  return mergedLines.filter((line) => {
    const wc = countWords(line);
    return wc >= 6 && wc <= 80;
  });
}

/** Birim/yüzde/para içeren kesin metrik kalıpları */
const STRONG_METRIC_PATTERNS: RegExp[] = [
  // Yüzdeler (örn. 40%, %35, ~40%)
  /(?:[~≈<>+]\s*)?\d+(?:[.,]\d+)?\s?%|%\s?\d+(?:[.,]\d+)?/gi,
  // Para tutarları (örn. $120K, 5000 TL)
  /[$€₺£]\s?\d+(?:,\d{3})*(?:[.,]\d+)?(?:\s?[kmb])?|\b\d+(?:,\d{3})*(?:[.,]\d+)?\s?(?:tl|usd|eur)(?![a-zçğıöşü0-9])/gi,
  // Birimli teknik veya ürün metrikleri (örn. 120ms, ~100 ms/frame, 60 FPS, 20+ FPS, +~12 pts, 10K kullanıcı)
  /(?:[~≈<>+]\s*)*\b\d+(?:,\d{3})*(?:[.,]\d+)?\+?\s?(?:ms\/frame|ms|sn|sec|s|fps|hz|khz|mhz|ghz|k|m|b|x|kb|mb|gb|tb|rps|qps|tps|req\/s|pts|pp|users|kullanici|kullanıcı|saat|hours|gün|days|images|görsel|gorsel|samples|records|orders|sipariş|siparis|clients|müşteri|musteri|projects|proje|kişi|kisi|members|engineers)(?![a-zçğıöşü0-9])/gi,
  // Çarpanlar (örn. 3x, 2.5x)
  /\b\d+(?:[.,]\d+)?x(?![a-zçğıöşü0-9])/gi,
  // Makine öğrenmesi / değerlendirme metrik skorları (örn. mAP@0.5 ≈ 0.85, F1: 0.91)
  /\b(?:map(?:@[\d.]+)?|f1|auc|iou|bleu|rouge|r2)\s*[≈=~:]?\s*0?\.\d+\b/gi,
  // Artı ekli adet/ölçek göstergeleri (örn. 500+, 10,000+)
  /\b\d+(?:,\d{3})*\+(?=\s|$|[,.)])/g,
];

/** Telefon numaraları ve tarih aralıkları çıplak sayı kontrolünden önce maskelenir */
const PHONE_PATTERN_REGEX =
  /(?:\+\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2})/g;
const DATE_PATTERN_REGEX =
  /\b\d{1,2}[./]\d{4}\b|\b(?:19|20)\d{2}\s*[–\-—]\s*(?:(?:19|20)\d{2}|present|current|now|devam(?:\s+ediyor)?)\b/gi;

/** Virgüllü binlik sayılar (örn. 6,000) ve çıplak 2+ basamaklı sayılar */
const BARE_NUMBER_REGEX = /(?<![v/])\b(?:\d{1,3}(?:,\d{3})+|\d{2,})\b/g;

/** Tek bir madde satırından ölçülebilir metrik ifadelerini çıkarır */
function extractLineMetrics(line: string): string[] {
  const sanitized = line
    .replace(PHONE_PATTERN_REGEX, ' ')
    .replace(DATE_PATTERN_REGEX, ' ');
  const matches: string[] = [];

  for (const pattern of STRONG_METRIC_PATTERNS) {
    pattern.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = pattern.exec(sanitized)) !== null) {
      const token = m[0].trim();
      const numericOnly = Number(token.replace(/[^\d]/g, ''));
      // 1950–2039 arası yıllar "2024+" gibi ifadelerde metrik olarak sayılmaz
      if (/^\d{4}\+$/.test(token) && numericOnly >= 1950 && numericOnly <= 2039) {
        continue;
      }
      matches.push(token);
    }
  }

  // Güçlü metrik zaten varsa çıplak sayı aramaya gerek yok; yoksa yıl/tarih hariç 2+ basamaklı sayıya bak
  if (matches.length === 0) {
    BARE_NUMBER_REGEX.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = BARE_NUMBER_REGEX.exec(sanitized)) !== null) {
      const rawToken = m[0];
      const value = Number(rawToken.replace(/,/g, ''));
      // 1950–2039 arası sayılar deneyim/eğitim yılı kabul edilip metrik sayılmaz
      if (value >= 1950 && value <= 2039) {
        continue;
      }
      matches.push(rawToken);
    }
  }

  return matches;
}

/** CV maddelerinde ölçülebilir metrik kullanım yoğunluğunu puanlar */
export function scoreMetricDensity(cvText: string): MetricDensityDetail {
  const candidates = extractLogicalBullets(cvText);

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

  const lines = splitLines(cvText);
  const candidateSegments = lines.flatMap((line) => extractHeadingSegments(line));
  const sectionsFound: string[] = [];
  const sectionsMissing: string[] = [];

  for (const [sectionKey, synonyms] of Object.entries(SECTION_SYNONYMS)) {
    const found = candidateSegments.some((seg) =>
      synonyms.some((syn) => matchesSynonym(seg, syn)),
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
