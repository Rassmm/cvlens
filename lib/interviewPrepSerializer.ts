import {
  downloadTextFile,
  escapeHtml,
  printHtmlDocumentAsPdf,
} from '@/lib/cvTextSerializer';
import type {
  InterviewAnswerEvaluation,
  InterviewDocLanguage,
  InterviewPrepSession,
  InterviewQuestionCategory,
} from '@/types/interviewPrep';

const PLACEHOLDER_REGEX = /\[[^\[\]\n]{1,40}\]/g;

const CATEGORY_LABELS: Record<
  InterviewDocLanguage,
  Record<InterviewQuestionCategory, string>
> = {
  tr: {
    technical: 'Derin Teknik',
    project_deep_dive: 'CV Proje Sorgusu',
    system_design: 'Sistem Tasarımı',
    gap_probe: 'Boşluk Savunması',
    behavioral_star: 'STAR Davranışsal',
  },
  en: {
    technical: 'Technical Depth',
    project_deep_dive: 'Project Deep-Dive',
    system_design: 'System Design',
    gap_probe: 'Gap Probe',
    behavioral_star: 'Behavioral (STAR)',
  },
};

/**
 * Oturumdaki örnek cevap taslakları ve varsa değerlendirme iyileştirmelerindeki
 * `[%X]`, `[N ms]` yer tutucularını çıkarır.
 */
export function extractInterviewPlaceholders(
  session: InterviewPrepSession,
  evaluationsByQuestionId?: Record<string, InterviewAnswerEvaluation>,
): string[] {
  const texts: string[] = [];

  for (const q of session.questions) {
    if (q.sampleAnswerOutline) {
      texts.push(q.sampleAnswerOutline);
    }
    const evaluation = evaluationsByQuestionId?.[q.id];
    if (evaluation?.improvedAnswer) {
      texts.push(evaluation.improvedAnswer);
    }
  }

  const found: string[] = [];
  for (const text of texts) {
    const matches = text.match(PLACEHOLDER_REGEX);
    if (matches) {
      found.push(...matches);
    }
  }
  return found;
}

/** Mülakat hazırlık oturumunu ve varsa aday cevaplarını düz metin olarak serileştirir */
export function serializeInterviewPrepToPlainText(
  session: InterviewPrepSession,
  answersByQuestionId?: Record<string, string>,
  evaluationsByQuestionId?: Record<string, InterviewAnswerEvaluation>,
): string {
  const lang = session.language;
  const labels = CATEGORY_LABELS[lang] ?? CATEGORY_LABELS.tr;
  const blocks: string[] = [];

  const title =
    lang === 'en'
      ? `Technical Interview Prep — ${session.targetRole}`
      : `Teknik Mülakat Hazırlık Rehberi — ${session.targetRole}`;
  blocks.push(
    [
      title,
      session.candidateName ? `${lang === 'en' ? 'Candidate' : 'Aday'}: ${session.candidateName}` : '',
      session.readinessSummary,
      session.focusAreas.length > 0
        ? `${lang === 'en' ? 'Focus Areas' : 'Odak Alanları'}: ${session.focusAreas.join(', ')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n'),
  );

  session.questions.forEach((q, idx) => {
    const lines: string[] = [
      `[${idx + 1}] (${labels[q.category]} · ${q.targetSkill})`,
      q.question,
      `${lang === 'en' ? 'Why asked' : 'Neden sorulur'}: ${q.whyAsked}`,
      `${lang === 'en' ? 'Expected signals' : 'Beklenen sinyaller'}: ${q.expectedSignals.join(' | ')}`,
      `${lang === 'en' ? 'Red flags' : 'Kırmızı bayraklar'}: ${q.redFlags.join(' | ')}`,
      `${lang === 'en' ? 'Follow-up' : 'Takip sorusu'}: ${q.followUpPrompt}`,
      `${lang === 'en' ? 'Sample outline' : 'Güçlü cevap taslağı'}: ${q.sampleAnswerOutline}`,
    ];

    const answer = answersByQuestionId?.[q.id]?.trim();
    const evaluation = evaluationsByQuestionId?.[q.id];
    if (answer) {
      lines.push(`${lang === 'en' ? 'Your answer' : 'Cevabınız'}: ${answer}`);
    }
    if (evaluation) {
      lines.push(
        `${lang === 'en' ? 'AI Score' : 'AI Değerlendirme Puanı'}: ${evaluation.score}/100`,
      );
      if (evaluation.improvedAnswer) {
        lines.push(
          `${lang === 'en' ? 'Improved answer' : 'Güçlendirilmiş cevap'}: ${evaluation.improvedAnswer}`,
        );
      }
    }

    blocks.push(lines.join('\n'));
  });

  if (session.questionsToAskInterviewer.length > 0) {
    const reverseLines = [
      lang === 'en'
        ? 'Questions to Ask the Interviewer:'
        : 'Mülakatçıya Sorabileceğiniz Sorular:',
      ...session.questionsToAskInterviewer.map(
        (item, idx) => `${idx + 1}. ${item.question} (${item.purpose})`,
      ),
    ];
    blocks.push(reverseLines.join('\n'));
  }

  return blocks.join('\n\n').trim();
}

/** Mülakat oturumunu temiz Markdown belgesine dönüştürür */
export function serializeInterviewPrepToMarkdown(
  session: InterviewPrepSession,
  answersByQuestionId?: Record<string, string>,
  evaluationsByQuestionId?: Record<string, InterviewAnswerEvaluation>,
): string {
  const lang = session.language;
  const labels = CATEGORY_LABELS[lang] ?? CATEGORY_LABELS.tr;
  const sections: string[] = [];

  const title =
    lang === 'en'
      ? `# Technical Interview Prep — ${session.targetRole}`
      : `# Teknik Mülakat Hazırlık Rehberi — ${session.targetRole}`;

  const headerLines = [title];
  if (session.candidateName) {
    headerLines.push(
      `**${lang === 'en' ? 'Candidate' : 'Aday'}:** ${session.candidateName}`,
    );
  }
  headerLines.push(session.readinessSummary);
  if (session.focusAreas.length > 0) {
    headerLines.push(
      `**${lang === 'en' ? 'Focus Areas' : 'Odak Alanları'}:** ${session.focusAreas.join(', ')}`,
    );
  }
  sections.push(headerLines.join('\n\n'));

  session.questions.forEach((q, idx) => {
    const qLines = [
      `## ${idx + 1}. ${q.question}`,
      `_${labels[q.category]} · ${q.targetSkill} · ${q.difficulty.toUpperCase()}_`,
      `**${lang === 'en' ? 'Why it is asked' : 'Neden Sorulur'}:** ${q.whyAsked}`,
      `**${lang === 'en' ? 'Expected Signals' : 'Beklenen Sinyaller'}:**\n${q.expectedSignals.map((s) => `- ${s}`).join('\n')}`,
      `**${lang === 'en' ? 'Red Flags' : 'Kırmızı Bayraklar'}:**\n${q.redFlags.map((r) => `- ${r}`).join('\n')}`,
      `**${lang === 'en' ? 'Likely Follow-up' : 'Olası Takip Sorusu'}:** ${q.followUpPrompt}`,
      `**${lang === 'en' ? 'Strong Answer Outline' : 'Güçlü Cevap Taslağı'}:**\n${q.sampleAnswerOutline}`,
    ];

    const answer = answersByQuestionId?.[q.id]?.trim();
    const evaluation = evaluationsByQuestionId?.[q.id];
    if (answer) {
      qLines.push(`**${lang === 'en' ? 'Your Answer' : 'Sizin Cevabınız'}:**\n${answer}`);
    }
    if (evaluation) {
      qLines.push(
        `**${lang === 'en' ? 'AI Score' : 'AI Mülakatçı Puanı'}:** ${evaluation.score}/100`,
      );
      if (evaluation.strengths.length > 0) {
        qLines.push(
          `**${lang === 'en' ? 'Strengths' : 'Güçlü Yönler'}:**\n${evaluation.strengths.map((s) => `- ${s}`).join('\n')}`,
        );
      }
      if (evaluation.missingPoints.length > 0) {
        qLines.push(
          `**${lang === 'en' ? 'Missing Points' : 'Eksik Kalan Noktalar'}:**\n${evaluation.missingPoints.map((m) => `- ${m}`).join('\n')}`,
        );
      }
      if (evaluation.improvedAnswer) {
        qLines.push(
          `**${lang === 'en' ? 'Improved Answer' : 'Güçlendirilmiş Cevap'}:**\n${evaluation.improvedAnswer}`,
        );
      }
    }

    sections.push(qLines.join('\n\n'));
  });

  if (session.questionsToAskInterviewer.length > 0) {
    const revTitle =
      lang === 'en'
        ? '## Questions to Ask the Interviewer'
        : '## Mülakatçıya Sorabileceğiniz Sorular';
    const revList = session.questionsToAskInterviewer
      .map((item) => `- **${item.question}** — ${item.purpose}`)
      .join('\n');
    sections.push(`${revTitle}\n\n${revList}`);
  }

  return sections.join('\n\n---\n\n').trim() + '\n';
}

/**
 * Karanlık mod sızıntısı olmayan, Türkçe UTF-8 uyumlu ve XSS korumalı
 * beyaz A4 Mülakat Hazırlık & Simülasyon Raporu HTML'i üretir.
 */
export function buildPrintableInterviewPrepHtml(
  session: InterviewPrepSession,
  answersByQuestionId?: Record<string, string>,
  evaluationsByQuestionId?: Record<string, InterviewAnswerEvaluation>,
): string {
  const lang = session.language;
  const labels = CATEGORY_LABELS[lang] ?? CATEGORY_LABELS.tr;
  const docTitle =
    lang === 'en' ? 'Technical Interview Prep Report' : 'Teknik Mülakat Hazırlık Raporu';

  const focusBadges = session.focusAreas
    .map((area) => `<span class="badge">${escapeHtml(area)}</span>`)
    .join('');

  const questionsHtml = session.questions
    .map((q, idx) => {
      const answer = answersByQuestionId?.[q.id]?.trim();
      const evaluation = evaluationsByQuestionId?.[q.id];

      const signalsHtml = q.expectedSignals
        .map((s) => `<li>${escapeHtml(s)}</li>`)
        .join('');
      const flagsHtml = q.redFlags
        .map((r) => `<li>${escapeHtml(r)}</li>`)
        .join('');

      const simulationHtml =
        answer || evaluation
          ? `<div class="sim-box">
              ${
                answer
                  ? `<p><strong>${lang === 'en' ? 'Your Answer' : 'Cevabınız'}:</strong> ${escapeHtml(answer)}</p>`
                  : ''
              }
              ${
                evaluation
                  ? `<p><strong>${lang === 'en' ? 'AI Evaluation Score' : 'AI Değerlendirme Puanı'}:</strong> ${evaluation.score} / 100</p>
                     ${
                       evaluation.improvedAnswer
                         ? `<p><strong>${lang === 'en' ? 'Improved Answer' : 'Güçlendirilmiş Cevap'}:</strong> ${escapeHtml(evaluation.improvedAnswer)}</p>`
                         : ''
                     }`
                  : ''
              }
            </div>`
          : '';

      return `<article class="q-card">
        <div class="q-meta">
          <span class="q-num">${lang === 'en' ? 'Question' : 'Soru'} ${idx + 1}</span>
          <span class="q-cat">${escapeHtml(labels[q.category])} · ${escapeHtml(q.targetSkill)}</span>
        </div>
        <h3>${escapeHtml(q.question)}</h3>
        <p class="why"><strong>${lang === 'en' ? 'Why asked' : 'Neden sorulur'}:</strong> ${escapeHtml(q.whyAsked)}</p>
        <div class="cols">
          <div>
            <h4>${lang === 'en' ? 'Expected Signals' : 'Beklenen Sinyaller'}</h4>
            <ul>${signalsHtml}</ul>
          </div>
          <div>
            <h4>${lang === 'en' ? 'Red Flags' : 'Kırmızı Bayraklar'}</h4>
            <ul>${flagsHtml}</ul>
          </div>
        </div>
        <p class="followup"><strong>${lang === 'en' ? 'Follow-up' : 'Olası Takip Sorusu'}:</strong> ${escapeHtml(q.followUpPrompt)}</p>
        <div class="outline">
          <strong>${lang === 'en' ? 'Strong Answer Outline' : 'Güçlü Cevap Taslağı'}:</strong>
          <p>${escapeHtml(q.sampleAnswerOutline)}</p>
        </div>
        ${simulationHtml}
      </article>`;
    })
    .join('\n');

  const reverseHtml =
    session.questionsToAskInterviewer.length > 0
      ? `<section class="reverse">
          <h2>${lang === 'en' ? 'Questions to Ask the Interviewer' : 'Mülakatçıya Sorabileceğiniz Sorular'}</h2>
          <ul>
            ${session.questionsToAskInterviewer
              .map(
                (item) =>
                  `<li><strong>${escapeHtml(item.question)}</strong> — ${escapeHtml(item.purpose)}</li>`,
              )
              .join('')}
          </ul>
        </section>`
      : '';

  return `<!DOCTYPE html>
<html lang="${lang === 'en' ? 'en' : 'tr'}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(docTitle)} - ${escapeHtml(session.targetRole)}</title>
  <style>
    @page {
      size: A4;
      margin: 14mm 16mm;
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
      font-size: 9.8pt;
      line-height: 1.48;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .page {
      max-width: 760px;
      margin: 0 auto;
    }
    header {
      border-bottom: 1.5px solid #111827;
      padding-bottom: 10px;
      margin-bottom: 14px;
    }
    h1 {
      margin: 0;
      font-size: 16pt;
      color: #111827;
    }
    .sub {
      margin: 3px 0 0;
      font-size: 10pt;
      font-weight: 600;
      color: #4c1d95;
    }
    .summary-box {
      background: #f9fafb;
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      padding: 10px 12px;
      margin-bottom: 14px;
    }
    .badges {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 8px;
    }
    .badge {
      background: #ede9fe;
      color: #4c1d95;
      border: 1px solid #ddd6fe;
      border-radius: 4px;
      padding: 2px 7px;
      font-size: 8.5pt;
      font-weight: 600;
    }
    .q-card {
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      padding: 11px 13px;
      margin-bottom: 12px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .q-meta {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      font-size: 8.5pt;
      color: #4b5563;
      margin-bottom: 4px;
    }
    .q-num {
      font-weight: 700;
      color: #4c1d95;
      text-transform: uppercase;
    }
    h3 {
      margin: 0 0 6px;
      font-size: 10.8pt;
      color: #111827;
    }
    h4 {
      margin: 0 0 3px;
      font-size: 8.8pt;
      text-transform: uppercase;
      color: #374151;
    }
    p {
      margin: 4px 0;
    }
    .cols {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin: 6px 0;
    }
    ul {
      margin: 2px 0 0;
      padding-left: 16px;
      font-size: 9pt;
    }
    li {
      margin-bottom: 2px;
    }
    .outline {
      margin-top: 7px;
      padding: 7px 10px;
      background: #f5f3ff;
      border-left: 3px solid #6d28d9;
      font-size: 9.2pt;
    }
    .sim-box {
      margin-top: 7px;
      padding: 7px 10px;
      background: #ecfdf5;
      border-left: 3px solid #059669;
      font-size: 9.1pt;
    }
    .reverse {
      margin-top: 14px;
      padding-top: 10px;
      border-top: 1px solid #d1d5db;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .reverse h2 {
      margin: 0 0 6px;
      font-size: 11pt;
      color: #111827;
    }
  </style>
</head>
<body>
  <main class="page">
    <header>
      <h1>${escapeHtml(docTitle)}</h1>
      <p class="sub">${escapeHtml(session.targetRole)}${session.candidateName ? ` · ${escapeHtml(session.candidateName)}` : ''}</p>
    </header>
    <section class="summary-box">
      <p>${escapeHtml(session.readinessSummary)}</p>
      ${focusBadges ? `<div class="badges">${focusBadges}</div>` : ''}
    </section>
    ${questionsHtml}
    ${reverseHtml}
  </main>
</body>
</html>`;
}

/** Gizli iframe üzerinden beyaz A4 Mülakat Hazırlık Raporu PDF'i yazdırır */
export function printInterviewPrepAsPdf(
  session: InterviewPrepSession,
  answersByQuestionId?: Record<string, string>,
  evaluationsByQuestionId?: Record<string, InterviewAnswerEvaluation>,
): void {
  const baseName = session.candidateName.trim() || session.targetRole.trim() || 'CVLens';
  const suffix = session.language === 'en' ? 'Interview_Prep' : 'Mulakat_Hazirlik';
  printHtmlDocumentAsPdf(
    buildPrintableInterviewPrepHtml(session, answersByQuestionId, evaluationsByQuestionId),
    `${baseName}_${suffix}`,
    'cvlens-interview-print-frame',
  );
}

/** Mülakat hazırlık oturumunu `.md` dosyası olarak indirir */
export function downloadInterviewPrepMarkdown(
  session: InterviewPrepSession,
  answersByQuestionId?: Record<string, string>,
  evaluationsByQuestionId?: Record<string, InterviewAnswerEvaluation>,
): void {
  const baseName = (session.candidateName.trim() || session.targetRole.trim() || 'cvlens')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}-]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  downloadTextFile(
    serializeInterviewPrepToMarkdown(session, answersByQuestionId, evaluationsByQuestionId),
    `${baseName || 'cvlens'}-interview-prep.md`,
    'text/markdown;charset=utf-8',
  );
}
