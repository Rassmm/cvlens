import type { CvDocumentLanguage, CvTemplateId, TailoredCvDocument } from '@/types/tailor';

interface SectionLabels {
  summary: string;
  experience: string;
  projects: string;
  skills: string;
  education: string;
  languages: string;
  certifications: string;
}

const SECTION_LABELS_BY_LANG: Record<CvDocumentLanguage, SectionLabels> = {
  tr: {
    summary: 'ÖZET',
    experience: 'DENEYİM',
    projects: 'PROJELER',
    skills: 'YETENEKLER',
    education: 'EĞİTİM',
    languages: 'YABANCI DİLLER',
    certifications: 'SERTİFİKALAR',
  },
  en: {
    summary: 'SUMMARY',
    experience: 'EXPERIENCE',
    projects: 'PROJECTS',
    skills: 'SKILLS',
    education: 'EDUCATION',
    languages: 'LANGUAGES',
    certifications: 'CERTIFICATIONS',
  },
};

const PLACEHOLDER_REGEX = /\[[^\[\]\n]{1,40}\]/g;

/** Düzenlenmiş CV belgesindeki iletişim ve proje bağlantılarını listeler (`scoreStructure` uyumlu) */
export function extractContactLinks(doc: TailoredCvDocument): string[] {
  const rawLinks = [
    doc.contact.linkedin,
    doc.contact.github,
    doc.contact.website,
    ...doc.projects.map((p) => p.link),
  ];

  const seen = new Set<string>();
  const links: string[] = [];

  for (const raw of rawLinks) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    links.push(trimmed);
  }

  return links;
}

/**
 * `TailoredCvDocument` nesnesini `lib/deterministicScorer.ts` bölüm ve madde kurallarıyla
 * %100 uyumlu düz metne serileştirir.
 */
export function serializeCvToPlainText(doc: TailoredCvDocument): string {
  const labels = SECTION_LABELS_BY_LANG[doc.language] ?? SECTION_LABELS_BY_LANG.tr;
  const blocks: string[] = [];

  // Başlık & İletişim
  const headerLines: string[] = [];
  if (doc.contact.fullName.trim()) {
    headerLines.push(doc.contact.fullName.trim());
  }
  if (doc.contact.headline.trim()) {
    headerLines.push(doc.contact.headline.trim());
  }
  const contactParts = [
    doc.contact.email,
    doc.contact.phone,
    doc.contact.location,
    doc.contact.linkedin,
    doc.contact.github,
    doc.contact.website,
  ]
    .map((v) => v.trim())
    .filter(Boolean);
  if (contactParts.length > 0) {
    headerLines.push(contactParts.join(' | '));
  }
  if (headerLines.length > 0) {
    blocks.push(headerLines.join('\n'));
  }

  // Özet
  if (doc.summary.trim()) {
    blocks.push(`${labels.summary}\n${doc.summary.trim()}`);
  }

  // Deneyim
  if (doc.experience.length > 0) {
    const expLines: string[] = [labels.experience];
    for (const item of doc.experience) {
      const titleParts = [item.role.trim(), item.company.trim()].filter(Boolean);
      const metaParts = [item.location.trim(), item.period.trim()].filter(Boolean);
      const header = [
        titleParts.join(' — '),
        metaParts.length > 0 ? `(${metaParts.join(' · ')})` : '',
      ]
        .filter(Boolean)
        .join(' ');
      if (header) expLines.push(header);
      for (const bullet of item.bullets) {
        const cleanBullet = bullet.trim();
        if (cleanBullet) expLines.push(`• ${cleanBullet}`);
      }
      expLines.push('');
    }
    blocks.push(expLines.join('\n').trim());
  }

  // Projeler
  if (doc.projects.length > 0) {
    const projLines: string[] = [labels.projects];
    for (const proj of doc.projects) {
      const headerParts = [
        proj.name.trim(),
        proj.techStack.trim() ? `(${proj.techStack.trim()})` : '',
        proj.link.trim(),
      ].filter(Boolean);
      if (headerParts.length > 0) {
        projLines.push(headerParts.join(' — '));
      }
      for (const bullet of proj.bullets) {
        const cleanBullet = bullet.trim();
        if (cleanBullet) projLines.push(`• ${cleanBullet}`);
      }
      projLines.push('');
    }
    blocks.push(projLines.join('\n').trim());
  }

  // Yetenekler
  if (doc.skillCategories.length > 0) {
    const skillLines: string[] = [labels.skills];
    for (const group of doc.skillCategories) {
      const cleanItems = group.items.map((item) => item.trim()).filter(Boolean);
      if (cleanItems.length === 0) continue;
      if (group.category.trim()) {
        skillLines.push(`${group.category.trim()}: ${cleanItems.join(', ')}`);
      } else {
        skillLines.push(cleanItems.join(', '));
      }
    }
    if (skillLines.length > 1) {
      blocks.push(skillLines.join('\n'));
    }
  }

  // Eğitim
  if (doc.education.length > 0) {
    const eduLines: string[] = [labels.education];
    for (const edu of doc.education) {
      const main = [edu.degree.trim(), edu.institution.trim()].filter(Boolean).join(' — ');
      const header = [main, edu.period.trim() ? `(${edu.period.trim()})` : '']
        .filter(Boolean)
        .join(' ');
      if (header) eduLines.push(header);
      if (edu.details.trim()) eduLines.push(edu.details.trim());
    }
    if (eduLines.length > 1) {
      blocks.push(eduLines.join('\n'));
    }
  }

  // Yabancı Diller
  const cleanLanguages = (doc.languages ?? [])
    .map((l) => ({ language: l.language.trim(), level: l.level.trim() }))
    .filter((l) => l.language);
  if (cleanLanguages.length > 0) {
    blocks.push(
      `${labels.languages}\n${cleanLanguages
        .map((l) => (l.level ? `• ${l.language}: ${l.level}` : `• ${l.language}`))
        .join('\n')}`,
    );
  }

  // Sertifikalar
  const cleanCerts = doc.certifications.map((c) => c.trim()).filter(Boolean);
  if (cleanCerts.length > 0) {
    blocks.push(`${labels.certifications}\n${cleanCerts.map((c) => `• ${c}`).join('\n')}`);
  }

  return blocks.join('\n\n').trim();
}

/** Düzenlenmiş CV belgesini temiz Markdown metnine dönüştürür */
export function serializeCvToMarkdown(doc: TailoredCvDocument): string {
  const labels = SECTION_LABELS_BY_LANG[doc.language] ?? SECTION_LABELS_BY_LANG.tr;
  const sections: string[] = [];

  const headerParts: string[] = [];
  if (doc.contact.fullName.trim()) {
    headerParts.push(`# ${doc.contact.fullName.trim()}`);
  }
  if (doc.contact.headline.trim()) {
    headerParts.push(`**${doc.contact.headline.trim()}**`);
  }
  const contactItems = [
    doc.contact.email,
    doc.contact.phone,
    doc.contact.location,
    doc.contact.linkedin,
    doc.contact.github,
    doc.contact.website,
  ]
    .map((v) => v.trim())
    .filter(Boolean);
  if (contactItems.length > 0) {
    headerParts.push(contactItems.join(' · '));
  }
  if (headerParts.length > 0) {
    sections.push(headerParts.join('\n\n'));
  }

  if (doc.summary.trim()) {
    sections.push(`## ${labels.summary}\n\n${doc.summary.trim()}`);
  }

  if (doc.experience.length > 0) {
    const expChunks: string[] = [`## ${labels.experience}`];
    for (const item of doc.experience) {
      const title = [item.role.trim(), item.company.trim()].filter(Boolean).join(' — ');
      const meta = [item.period.trim(), item.location.trim()].filter(Boolean).join(' · ');
      if (title) {
        expChunks.push(`### ${title}${meta ? `\n_${meta}_` : ''}`);
      }
      const bullets = item.bullets
        .map((b) => b.trim())
        .filter(Boolean)
        .map((b) => `- ${b}`);
      if (bullets.length > 0) {
        expChunks.push(bullets.join('\n'));
      }
    }
    sections.push(expChunks.join('\n\n'));
  }

  if (doc.projects.length > 0) {
    const projChunks: string[] = [`## ${labels.projects}`];
    for (const proj of doc.projects) {
      const heading = proj.name.trim();
      const sub = [proj.techStack.trim(), proj.link.trim()].filter(Boolean).join(' · ');
      if (heading) {
        projChunks.push(`### ${heading}${sub ? `\n_${sub}_` : ''}`);
      }
      const bullets = proj.bullets
        .map((b) => b.trim())
        .filter(Boolean)
        .map((b) => `- ${b}`);
      if (bullets.length > 0) {
        projChunks.push(bullets.join('\n'));
      }
    }
    sections.push(projChunks.join('\n\n'));
  }

  if (doc.skillCategories.length > 0) {
    const skillLines: string[] = [`## ${labels.skills}`, ''];
    for (const group of doc.skillCategories) {
      const items = group.items.map((i) => i.trim()).filter(Boolean);
      if (items.length === 0) continue;
      if (group.category.trim()) {
        skillLines.push(`- **${group.category.trim()}:** ${items.join(', ')}`);
      } else {
        skillLines.push(`- ${items.join(', ')}`);
      }
    }
    if (skillLines.length > 2) {
      sections.push(skillLines.join('\n'));
    }
  }

  if (doc.education.length > 0) {
    const eduChunks: string[] = [`## ${labels.education}`];
    for (const edu of doc.education) {
      const line = [edu.degree.trim(), edu.institution.trim()].filter(Boolean).join(' — ');
      const meta = edu.period.trim();
      const details = edu.details.trim();
      eduChunks.push(
        [
          line ? `**${line}**${meta ? ` (${meta})` : ''}` : '',
          details,
        ]
          .filter(Boolean)
          .join('\n'),
      );
    }
    sections.push(eduChunks.join('\n\n'));
  }

  const cleanLanguages = (doc.languages ?? [])
    .map((l) => ({ language: l.language.trim(), level: l.level.trim() }))
    .filter((l) => l.language);
  if (cleanLanguages.length > 0) {
    sections.push(
      `## ${labels.languages}\n\n${cleanLanguages
        .map((l) => (l.level ? `- **${l.language}:** ${l.level}` : `- ${l.language}`))
        .join('\n')}`,
    );
  }

  const cleanCerts = doc.certifications.map((c) => c.trim()).filter(Boolean);
  if (cleanCerts.length > 0) {
    sections.push(
      `## ${labels.certifications}\n\n${cleanCerts.map((c) => `- ${c}`).join('\n')}`,
    );
  }

  return sections.join('\n\n').trim() + '\n';
}

/** CV metninde kullanıcı tarafından doldurulması gereken `[%X]`, `[N ms]` yer tutucularını çıkarır */
export function extractPlaceholders(doc: TailoredCvDocument): string[] {
  const texts: string[] = [
    doc.summary,
    ...doc.experience.flatMap((exp) => exp.bullets),
    ...doc.projects.flatMap((proj) => proj.bullets),
    ...doc.education.map((edu) => edu.details),
    ...(doc.languages ?? []).flatMap((lang) => [lang.language, lang.level]),
    ...doc.certifications,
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

/** HTML çıktısı için XSS ve özel karakter kaçışı uygular */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Bağlantı değerini güvenli `mailto:` veya `https://` URL'ine dönüştürür; geçersizse boş string döner */
export function normalizeHref(raw: string, type: 'email' | 'url'): string {
  const trimmed = raw.trim();
  if (!trimmed || /[\s<>"']/.test(trimmed)) {
    return '';
  }

  if (type === 'email') {
    const cleanEmail = trimmed.replace(/^mailto:/i, '');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return '';
    }
    return `mailto:${cleanEmail}`;
  }

  if (/^(javascript|data|vbscript):/i.test(trimmed)) {
    return '';
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(candidate);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return '';
    }
    return url.toString();
  } catch {
    return '';
  }
}

function renderContactLink(label: string, type: 'email' | 'url'): string {
  const trimmed = label.trim();
  if (!trimmed) return '';
  const href = normalizeHref(trimmed, type);
  const safeLabel = escapeHtml(trimmed);
  if (!href) {
    return `<span>${safeLabel}</span>`;
  }
  return `<a href="${escapeHtml(href)}">${safeLabel}</a>`;
}

/**
 * Tek sütunlu, beyaz zeminli, Türkçe UTF-8 karakterleri kusursuz basan A4 ATS uyumlu HTML belgesi üretir.
 */
export function buildPrintableCvHtml(
  doc: TailoredCvDocument,
  template: CvTemplateId = 'classic',
): string {
  const isModern = template === 'modern';
  const labels = SECTION_LABELS_BY_LANG[doc.language] ?? SECTION_LABELS_BY_LANG.tr;
  const fallbackName = doc.language === 'en' ? 'Resume' : 'Özgeçmiş';
  const fullName = escapeHtml(doc.contact.fullName.trim() || fallbackName);
  const headline = doc.contact.headline.trim()
    ? `<p class="headline">${escapeHtml(doc.contact.headline.trim())}</p>`
    : '';

  const contactTokens: string[] = [];
  if (doc.contact.email.trim()) {
    contactTokens.push(renderContactLink(doc.contact.email, 'email'));
  }
  if (doc.contact.phone.trim()) {
    contactTokens.push(`<span>${escapeHtml(doc.contact.phone.trim())}</span>`);
  }
  if (doc.contact.location.trim()) {
    contactTokens.push(`<span>${escapeHtml(doc.contact.location.trim())}</span>`);
  }
  if (doc.contact.linkedin.trim()) {
    contactTokens.push(renderContactLink(doc.contact.linkedin, 'url'));
  }
  if (doc.contact.github.trim()) {
    contactTokens.push(renderContactLink(doc.contact.github, 'url'));
  }
  if (doc.contact.website.trim()) {
    contactTokens.push(renderContactLink(doc.contact.website, 'url'));
  }

  const summaryHtml = doc.summary.trim()
    ? `<section class="section">
        <h2>${escapeHtml(labels.summary)}</h2>
        <p class="summary">${escapeHtml(doc.summary.trim())}</p>
      </section>`
    : '';

  const experienceHtml =
    doc.experience.length > 0
      ? `<section class="section">
          <h2>${escapeHtml(labels.experience)}</h2>
          ${doc.experience
            .map((item) => {
              const role = escapeHtml(item.role.trim());
              const company = escapeHtml(item.company.trim());
              const title = [role, company].filter(Boolean).join(' — ');
              const meta = [item.period.trim(), item.location.trim()]
                .filter(Boolean)
                .map((m) => escapeHtml(m))
                .join(' · ');
              const bullets = item.bullets
                .map((b) => b.trim())
                .filter(Boolean)
                .map((b) => `<li>${escapeHtml(b)}</li>`)
                .join('');
              return `<article class="item">
                <div class="item-head">
                  <div class="item-title">${title}</div>
                  ${meta ? `<div class="item-meta">${meta}</div>` : ''}
                </div>
                ${bullets ? `<ul>${bullets}</ul>` : ''}
              </article>`;
            })
            .join('')}
        </section>`
      : '';

  const projectsHtml =
    doc.projects.length > 0
      ? `<section class="section">
          <h2>${escapeHtml(labels.projects)}</h2>
          ${doc.projects
            .map((proj) => {
              const name = escapeHtml(proj.name.trim());
              const stack = proj.techStack.trim()
                ? `<span class="stack">(${escapeHtml(proj.techStack.trim())})</span>`
                : '';
              const link = proj.link.trim()
                ? `<div class="item-meta">${renderContactLink(proj.link, 'url')}</div>`
                : '';
              const bullets = proj.bullets
                .map((b) => b.trim())
                .filter(Boolean)
                .map((b) => `<li>${escapeHtml(b)}</li>`)
                .join('');
              return `<article class="item">
                <div class="item-head">
                  <div class="item-title">${name} ${stack}</div>
                  ${link}
                </div>
                ${bullets ? `<ul>${bullets}</ul>` : ''}
              </article>`;
            })
            .join('')}
        </section>`
      : '';

  const validSkillGroups = doc.skillCategories
    .map((group) => ({
      category: group.category.trim(),
      items: group.items.map((i) => i.trim()).filter(Boolean),
    }))
    .filter((g) => g.items.length > 0);

  const skillsHtml =
    validSkillGroups.length > 0
      ? `<section class="section">
          <h2>${escapeHtml(labels.skills)}</h2>
          <div class="skills-list">
            ${validSkillGroups
              .map((g) => {
                const itemsText = escapeHtml(g.items.join(', '));
                if (g.category) {
                  return `<p class="skill-row"><strong>${escapeHtml(g.category)}:</strong> ${itemsText}</p>`;
                }
                return `<p class="skill-row">${itemsText}</p>`;
              })
              .join('')}
          </div>
        </section>`
      : '';

  const educationHtml =
    doc.education.length > 0
      ? `<section class="section">
          <h2>${escapeHtml(labels.education)}</h2>
          ${doc.education
            .map((edu) => {
              const title = [edu.degree.trim(), edu.institution.trim()]
                .filter(Boolean)
                .map((v) => escapeHtml(v))
                .join(' — ');
              const period = edu.period.trim()
                ? `<div class="item-meta">${escapeHtml(edu.period.trim())}</div>`
                : '';
              const details = edu.details.trim()
                ? `<p class="edu-details">${escapeHtml(edu.details.trim())}</p>`
                : '';
              return `<article class="item">
                <div class="item-head">
                  <div class="item-title">${title}</div>
                  ${period}
                </div>
                ${details}
              </article>`;
            })
            .join('')}
        </section>`
      : '';

  const cleanLanguages = (doc.languages ?? [])
    .map((l) => ({ language: l.language.trim(), level: l.level.trim() }))
    .filter((l) => l.language);
  const languagesHtml =
    cleanLanguages.length > 0
      ? `<section class="section">
          <h2>${escapeHtml(labels.languages)}</h2>
          <p class="skill-row">${cleanLanguages
            .map((l) =>
              l.level
                ? `<strong>${escapeHtml(l.language)}</strong> (${escapeHtml(l.level)})`
                : `<strong>${escapeHtml(l.language)}</strong>`,
            )
            .join(' · ')}</p>
        </section>`
      : '';

  const cleanCerts = doc.certifications.map((c) => c.trim()).filter(Boolean);
  const certsHtml =
    cleanCerts.length > 0
      ? `<section class="section">
          <h2>${escapeHtml(labels.certifications)}</h2>
          <ul>
            ${cleanCerts.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}
          </ul>
        </section>`
      : '';

  return `<!DOCTYPE html>
<html lang="${doc.language === 'en' ? 'en' : 'tr'}">
<head>
  <meta charset="utf-8" />
  <title>${fullName} - CV</title>
  <style>
    @page {
      size: A4;
      margin: 12mm 14mm;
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
      font-size: 10pt;
      line-height: 1.42;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .page {
      max-width: 780px;
      margin: 0 auto;
    }
    header {
      border-bottom: ${isModern ? '2px solid #3730a3' : '1.5px solid #111827'};
      ${isModern ? 'border-left: 4px solid #4338ca; padding: 4px 0 8px 12px;' : 'padding-bottom: 8px;'}
      margin-bottom: 12px;
    }
    h1 {
      margin: 0;
      font-size: 18pt;
      font-weight: 700;
      letter-spacing: -0.01em;
      color: ${isModern ? '#1e1b4b' : '#111827'};
    }
    .headline {
      margin: 2px 0 6px;
      font-size: 10.5pt;
      font-weight: 600;
      color: ${isModern ? '#4338ca' : '#374151'};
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
    .section {
      margin-bottom: 11px;
    }
    h2 {
      margin: 0 0 6px;
      padding-bottom: 2px;
      border-bottom: 1px solid ${isModern ? '#c7d2fe' : '#d1d5db'};
      font-size: 10pt;
      font-weight: 700;
      letter-spacing: 0.05em;
      color: ${isModern ? '#312e81' : '#111827'};
      break-after: avoid;
      page-break-after: avoid;
    }
    .summary {
      margin: 0;
      color: #1f2937;
    }
    .item {
      margin-bottom: 8px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .item:last-child {
      margin-bottom: 0;
    }
    .item-head {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 12px;
      flex-wrap: wrap;
    }
    .item-title {
      font-weight: 700;
      font-size: 10pt;
      color: #111827;
    }
    .stack {
      font-weight: 500;
      color: #4b5563;
      font-size: 9.2pt;
    }
    .item-meta {
      font-size: 9pt;
      color: #4b5563;
      white-space: nowrap;
    }
    .item-meta a {
      color: #1d4ed8;
      text-decoration: none;
    }
    ul {
      margin: 3px 0 0;
      padding-left: 16px;
    }
    li {
      margin-bottom: 2px;
      color: #1f2937;
    }
    .skills-list {
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .skill-row {
      margin: 0;
      color: #1f2937;
    }
    .edu-details {
      margin: 2px 0 0;
      font-size: 9.2pt;
      color: #374151;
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
    ${summaryHtml}
    ${experienceHtml}
    ${projectsHtml}
    ${skillsHtml}
    ${educationHtml}
    ${languagesHtml}
    ${certsHtml}
  </main>
</body>
</html>`;
}

/**
 * Gizli aynı-kökenli iframe kullanarak verilen bağımsız HTML belgesini
 * karanlık mod sızıntısı olmadan tarayıcının yerel vektör PDF motoruyla yazdırır.
 */
export function printHtmlDocumentAsPdf(
  html: string,
  titleBase: string,
  frameId = 'cvlens-print-frame',
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  const existing = document.getElementById(frameId);
  if (existing) {
    existing.remove();
  }

  const iframe = document.createElement('iframe');
  iframe.id = frameId;
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';

  document.body.appendChild(iframe);

  const frameDoc = iframe.contentDocument ?? iframe.contentWindow?.document;
  const frameWindow = iframe.contentWindow;
  if (!frameDoc || !frameWindow) {
    iframe.remove();
    return;
  }

  const originalTitle = document.title;
  const safeTitle = titleBase
    .trim()
    .replace(/[^\p{L}\p{N}_-]+/gu, '_')
    .replace(/^_+|_+$/g, '');
  document.title = safeTitle || 'CVLens_Belge';

  frameDoc.open();
  frameDoc.write(html);
  frameDoc.close();

  let cleanedUp = false;
  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    document.title = originalTitle;
    if (iframe.parentNode) {
      iframe.remove();
    }
  };

  frameWindow.addEventListener('afterprint', cleanup, { once: true });
  window.setTimeout(cleanup, 120_000);

  window.requestAnimationFrame(() => {
    window.setTimeout(() => {
      try {
        frameWindow.focus();
        frameWindow.print();
      } catch {
        cleanup();
      }
    }, 80);
  });
}

/** Verilen metin içeriğini tarayıcıda dosya olarak indirir */
export function downloadTextFile(
  content: string,
  fileName: string,
  mimeType = 'text/markdown;charset=utf-8',
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Gizli aynı-kökenli iframe kullanarak tarayıcının yerel vektör PDF motoruyla
 * karanlık mod sızıntısı olmayan A4 ATS PDF yazdırma/kaydetme penceresini açar.
 */
export function printTailoredCvAsPdf(
  doc: TailoredCvDocument,
  template: CvTemplateId = 'classic',
): void {
  const baseName = doc.contact.fullName.trim() || 'CVLens_Tailored';
  printHtmlDocumentAsPdf(
    buildPrintableCvHtml(doc, template),
    `${baseName}_CV`,
    'cvlens-print-frame',
  );
}

/** Düzenlenmiş CV belgesini `.md` dosyası olarak indirir */
export function downloadMarkdownFile(doc: TailoredCvDocument): void {
  const baseName = (doc.contact.fullName.trim() || 'cvlens-tailored')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}-]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  downloadTextFile(
    serializeCvToMarkdown(doc),
    `${baseName || 'cvlens-tailored'}-cv.md`,
    'text/markdown;charset=utf-8',
  );
}
