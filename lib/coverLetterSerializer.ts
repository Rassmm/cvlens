import {
  downloadTextFile,
  escapeHtml,
  normalizeHref,
  printHtmlDocumentAsPdf,
} from '@/lib/cvTextSerializer';
import { countWords } from '@/lib/textUtils';
import type { CoverLetterDocument } from '@/types/coverLetter';

const PLACEHOLDER_REGEX = /\[[^\[\]\n]{1,40}\]/g;

/** Ön yazı belgesinin mektup gövdesindeki toplam kelime sayısını döndürür */
export function countCoverLetterWords(doc: CoverLetterDocument): number {
  const parts = [
    doc.salutation,
    doc.openingParagraph,
    ...doc.bodyParagraphs,
    doc.closingParagraph,
    doc.signOff,
    doc.header.fullName,
  ]
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length === 0) return 0;
  return countWords(parts.join(' '));
}

/** Ön yazı alanlarında kullanıcı tarafından doldurulması gereken `[...]` yer tutucularını çıkarır */
export function extractCoverLetterPlaceholders(doc: CoverLetterDocument): string[] {
  const texts = [
    doc.subjectLine,
    doc.salutation,
    doc.openingParagraph,
    ...doc.bodyParagraphs,
    doc.closingParagraph,
    doc.header.companyName,
    doc.header.recipientName,
  ];

  const found: string[] = [];
  for (const text of texts) {
    if (!text) continue;
    const matches = text.match(PLACEHOLDER_REGEX);
    if (matches) {
      found.push(...matches);
    }
  }
  return found;
}

function formatSignatureLines(doc: CoverLetterDocument): string[] {
  const signOff = doc.signOff.trim();
  const fullName = doc.header.fullName.trim();
  const lines: string[] = [];
  if (signOff) lines.push(signOff);
  if (fullName && !signOff.toLowerCase().includes(fullName.toLowerCase())) {
    lines.push(fullName);
  }
  return lines;
}

/** E-posta ve başvuru formlarına doğrudan yapıştırılabilir düz metin üretir */
export function serializeCoverLetterToPlainText(doc: CoverLetterDocument): string {
  const blocks: string[] = [];
  const subjectLabel = doc.language === 'en' ? 'Subject' : 'Konu';

  if (doc.subjectLine.trim()) {
    blocks.push(`${subjectLabel}: ${doc.subjectLine.trim()}`);
  }

  const recipientParts = [
    doc.header.dateLabel.trim(),
    [doc.header.recipientName.trim(), doc.header.companyName.trim()]
      .filter(Boolean)
      .join(' · '),
  ].filter(Boolean);
  if (recipientParts.length > 0) {
    blocks.push(recipientParts.join('\n'));
  }

  if (doc.salutation.trim()) {
    blocks.push(doc.salutation.trim());
  }

  if (doc.openingParagraph.trim()) {
    blocks.push(doc.openingParagraph.trim());
  }

  for (const paragraph of doc.bodyParagraphs) {
    const clean = paragraph.trim();
    if (clean) blocks.push(clean);
  }

  if (doc.closingParagraph.trim()) {
    blocks.push(doc.closingParagraph.trim());
  }

  const signatureLines = formatSignatureLines(doc);
  const contactLine = [
    doc.header.email,
    doc.header.phone,
    doc.header.linkedin,
    doc.header.github,
    doc.header.website,
  ]
    .map((v) => v.trim())
    .filter(Boolean)
    .join(' | ');

  if (signatureLines.length > 0 || contactLine) {
    blocks.push([...signatureLines, contactLine].filter(Boolean).join('\n'));
  }

  return blocks.join('\n\n').trim();
}

/** Ön yazı belgesini temiz Markdown formatına dönüştürür */
export function serializeCoverLetterToMarkdown(doc: CoverLetterDocument): string {
  const titleSuffix = doc.language === 'en' ? 'Cover Letter' : 'Ön Yazı';
  const subjectLabel = doc.language === 'en' ? 'Subject' : 'Konu';
  const blocks: string[] = [];

  const fullName =
    doc.header.fullName.trim() || (doc.language === 'en' ? 'Candidate' : 'Aday');
  const headerLines = [`# ${fullName} — ${titleSuffix}`];
  if (doc.header.headline.trim()) {
    headerLines.push(`**${doc.header.headline.trim()}**`);
  }

  const contactItems = [
    doc.header.email,
    doc.header.phone,
    doc.header.location,
    doc.header.linkedin,
    doc.header.github,
    doc.header.website,
  ]
    .map((v) => v.trim())
    .filter(Boolean);
  if (contactItems.length > 0) {
    headerLines.push(contactItems.join(' · '));
  }
  blocks.push(headerLines.join('\n\n'));

  const metaLines: string[] = [];
  if (doc.header.dateLabel.trim()) metaLines.push(`_${doc.header.dateLabel.trim()}_`);
  const recipient = [doc.header.recipientName.trim(), doc.header.companyName.trim()]
    .filter(Boolean)
    .join(' — ');
  if (recipient) metaLines.push(recipient);
  if (doc.subjectLine.trim()) {
    metaLines.push(`**${subjectLabel}:** ${doc.subjectLine.trim()}`);
  }
  if (metaLines.length > 0) {
    blocks.push(metaLines.join('\n\n'));
  }

  if (doc.salutation.trim()) blocks.push(doc.salutation.trim());
  if (doc.openingParagraph.trim()) blocks.push(doc.openingParagraph.trim());
  for (const p of doc.bodyParagraphs) {
    if (p.trim()) blocks.push(p.trim());
  }
  if (doc.closingParagraph.trim()) blocks.push(doc.closingParagraph.trim());

  const sig = formatSignatureLines(doc);
  if (sig.length > 0) blocks.push(sig.join('  \n'));

  return blocks.join('\n\n').trim() + '\n';
}

function renderLinkOrText(value: string, type: 'email' | 'url'): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  const href = normalizeHref(trimmed, type);
  const safeText = escapeHtml(trimmed);
  if (!href) return `<span>${safeText}</span>`;
  return `<a href="${escapeHtml(href)}">${safeText}</a>`;
}

/**
 * `buildPrintableCvHtml` ile görsel olarak bütünleşen, tek sayfalık beyaz A4 iş mektubu
 * HTML belgesi üretir (Türkçe UTF-8 uyumlu, XSS kaçışlı).
 */
export function buildPrintableCoverLetterHtml(doc: CoverLetterDocument): string {
  const fallbackTitle = doc.language === 'en' ? 'Cover Letter' : 'Ön Yazı';
  const fullName = escapeHtml(doc.header.fullName.trim() || fallbackTitle);
  const headline = doc.header.headline.trim()
    ? `<p class="headline">${escapeHtml(doc.header.headline.trim())}</p>`
    : '';

  const contactTokens: string[] = [];
  if (doc.header.email.trim()) {
    contactTokens.push(renderLinkOrText(doc.header.email, 'email'));
  }
  if (doc.header.phone.trim()) {
    contactTokens.push(`<span>${escapeHtml(doc.header.phone.trim())}</span>`);
  }
  if (doc.header.location.trim()) {
    contactTokens.push(`<span>${escapeHtml(doc.header.location.trim())}</span>`);
  }
  if (doc.header.linkedin.trim()) {
    contactTokens.push(renderLinkOrText(doc.header.linkedin, 'url'));
  }
  if (doc.header.github.trim()) {
    contactTokens.push(renderLinkOrText(doc.header.github, 'url'));
  }
  if (doc.header.website.trim()) {
    contactTokens.push(renderLinkOrText(doc.header.website, 'url'));
  }

  const recipientParts = [
    doc.header.recipientName.trim(),
    doc.header.companyName.trim(),
    doc.header.targetRole.trim(),
  ]
    .filter(Boolean)
    .map((item) => escapeHtml(item));

  const dateHtml = doc.header.dateLabel.trim()
    ? `<div class="date">${escapeHtml(doc.header.dateLabel.trim())}</div>`
    : '';

  const metaBlock =
    recipientParts.length > 0 || dateHtml
      ? `<div class="meta-row">
          <div class="recipient">${recipientParts.map((r) => `<div>${r}</div>`).join('')}</div>
          ${dateHtml}
        </div>`
      : '';

  const subjectLabel = doc.language === 'en' ? 'Subject' : 'Konu';
  const subjectHtml = doc.subjectLine.trim()
    ? `<p class="subject"><strong>${escapeHtml(subjectLabel)}:</strong> ${escapeHtml(doc.subjectLine.trim())}</p>`
    : '';

  const paragraphs = [
    doc.openingParagraph.trim(),
    ...doc.bodyParagraphs.map((p) => p.trim()),
    doc.closingParagraph.trim(),
  ].filter(Boolean);

  const signatureLines = formatSignatureLines(doc).map((line) => escapeHtml(line));

  return `<!DOCTYPE html>
<html lang="${doc.language === 'en' ? 'en' : 'tr'}">
<head>
  <meta charset="utf-8" />
  <title>${fullName} - ${doc.language === 'en' ? 'Cover Letter' : 'Ön Yazı'}</title>
  <style>
    @page {
      size: A4;
      margin: 18mm 20mm;
    }
    * {
      box-sizing: border-box;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #111827;
      font-family: "Inter", "Segoe UI", -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif;
      font-size: 10.5pt;
      line-height: 1.55;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .page {
      max-width: 740px;
      margin: 0 auto;
    }
    header {
      border-bottom: 1.5px solid #111827;
      padding-bottom: 10px;
      margin-bottom: 18px;
    }
    h1 {
      margin: 0;
      font-size: 18pt;
      font-weight: 700;
      letter-spacing: -0.01em;
      color: #111827;
    }
    .headline {
      margin: 2px 0 6px;
      font-size: 10.5pt;
      font-weight: 600;
      color: #374151;
    }
    .contact {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 10px;
      font-size: 9pt;
      color: #374151;
    }
    .contact a {
      color: #1d4ed8;
      text-decoration: none;
    }
    .meta-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      margin-bottom: 14px;
      font-size: 9.5pt;
      color: #374151;
    }
    .recipient {
      font-weight: 600;
      color: #111827;
    }
    .date {
      white-space: nowrap;
      color: #4b5563;
    }
    .subject {
      margin: 0 0 14px;
      padding: 6px 10px;
      border-left: 3px solid #111827;
      background: #f9fafb;
      font-size: 10pt;
      color: #111827;
    }
    .salutation {
      margin: 0 0 12px;
      font-weight: 600;
      color: #111827;
    }
    .body-paragraph {
      margin: 0 0 12px;
      color: #1f2937;
    }
    .signature {
      margin-top: 20px;
      font-weight: 600;
      color: #111827;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .signature div:first-child {
      font-weight: 400;
      margin-bottom: 4px;
    }
  </style>
</head>
<body>
  <main class="page">
    <header>
      <h1>${fullName}</h1>
      ${headline}
      ${contactTokens.length > 0 ? `<div class="contact">${contactTokens.join('<span>·</span>')}</div>` : ''}
    </header>
    ${metaBlock}
    ${subjectHtml}
    ${doc.salutation.trim() ? `<p class="salutation">${escapeHtml(doc.salutation.trim())}</p>` : ''}
    ${paragraphs.map((p) => `<p class="body-paragraph">${escapeHtml(p)}</p>`).join('\n    ')}
    ${
      signatureLines.length > 0
        ? `<div class="signature">${signatureLines.map((line) => `<div>${line}</div>`).join('')}</div>`
        : ''
    }
  </main>
</body>
</html>`;
}

/** Gizli aynı-kökenli iframe üzerinden tek sayfalık A4 ön yazı PDF'i yazdırır */
export function printCoverLetterAsPdf(doc: CoverLetterDocument): void {
  const baseName = doc.header.fullName.trim() || 'CVLens';
  const suffix = doc.language === 'en' ? 'Cover_Letter' : 'On_Yazi';
  printHtmlDocumentAsPdf(
    buildPrintableCoverLetterHtml(doc),
    `${baseName}_${suffix}`,
    'cvlens-cl-print-frame',
  );
}

/** Ön yazı belgesini `.md` dosyası olarak indirir */
export function downloadCoverLetterMarkdown(doc: CoverLetterDocument): void {
  const baseName = (doc.header.fullName.trim() || 'cvlens')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}-]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  downloadTextFile(
    serializeCoverLetterToMarkdown(doc),
    `${baseName || 'cvlens'}-cover-letter.md`,
    'text/markdown;charset=utf-8',
  );
}
