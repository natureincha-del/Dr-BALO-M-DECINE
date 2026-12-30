import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import { SubmissionReceipt } from '../src/types.ts';
import { ServerClinicalCase } from './data/cases.ts';

const NAVY = '#0A2351';
const BLUE = '#1557B0';
const ORANGE = '#F96A1B';
const SLATE = '#475569';
const BORDER = '#CBD5E1';
const SOFT_BG = '#F1F5F9';
const SOFT_BLUE = '#EBF3FC';
const SOFT_ORANGE = '#FFF7ED';
const GREEN = '#047857';
const RED = '#B91C1C';

const DIFFICULTY_LABELS: Record<string, string> = {
  debutant: 'Débutant',
  intermediaire: 'Intermédiaire',
  avance: 'Avancé',
};

/**
 * Normalizes characters not safely represented in PDFKit's standard WinAnsi Helvetica font
 * while preserving all standard French accented letters (é, è, ê, ë, à, â, ç, î, ï, ô, ù, û, ü).
 */
function pdfSafe(text: string | undefined | null): string {
  if (!text) return '';
  return String(text)
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/—/g, '-')
    .replace(/–/g, '-')
    .replace(/³/g, '3')
    .replace(/²/g, '2')
    .replace(/µ/g, 'u')
    .replace(/•/g, '-')
    .replace(/…/g, '...')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/œ/g, 'oe')
    .replace(/Œ/g, 'OE');
}

function getLogoPath(): string | null {
  const candidates = [
    path.resolve(process.cwd(), 'public/assets/aistudio/IMG-20261230-WA7106_0fe32c17.jpg'),
    path.resolve(process.cwd(), 'public/assets/aistudio/IMG-20261230-WA1541_2c1f4d17.jpg'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function ensureSpace(doc: PDFKit.PDFDocument, minHeight: number) {
  const bottomLimit = doc.page.height - doc.page.margins.bottom - 28;
  if (doc.y + minHeight > bottomLimit) {
    doc.addPage();
  }
}

function drawDocumentHeader(
  doc: PDFKit.PDFDocument,
  docKindLabel: string,
  clinicalCase: ServerClinicalCase,
) {
  const logoPath = getLogoPath();
  const startY = 36;
  const pageW = doc.page.width;
  const margin = doc.page.margins.left;
  const contentW = pageW - doc.page.margins.left - doc.page.margins.right;

  // Top color accent strip
  doc.save();
  doc.rect(0, 0, pageW, 10).fill(NAVY);
  doc.rect(pageW * 0.65, 0, pageW * 0.35, 10).fill(ORANGE);
  doc.restore();

  if (logoPath) {
    try {
      doc.image(logoPath, margin, startY - 4, { width: 88, fit: [88, 72] });
    } catch {
      // Ignore logo decode error and continue with text brand header
    }
  }

  const textX = logoPath ? margin + 102 : margin;
  const textW = contentW - (logoPath ? 102 : 0);

  doc
    .font('Helvetica-Bold')
    .fontSize(9)
    .fillColor(ORANGE)
    .text(pdfSafe(docKindLabel.toUpperCase()), textX, startY, { width: textW });

  doc
    .font('Helvetica-Bold')
    .fontSize(17)
    .fillColor(NAVY)
    .text(pdfSafe('DR BALO MÉDECINE'), textX, startY + 13, { width: textW });

  doc
    .font('Helvetica-Oblique')
    .fontSize(9.5)
    .fillColor(SLATE)
    .text(pdfSafe('Le diagnostic avant tout  |  Plateforme universitaire de cas cliniques'), textX, startY + 34, {
      width: textW,
    });

  doc
    .font('Helvetica')
    .fontSize(8.5)
    .fillColor(BLUE)
    .text(
      pdfSafe(
        `Cas ${clinicalCase.code}  |  ${clinicalCase.specialtyNameFr}  |  ${clinicalCase.chapterNameFr}  |  Niveau : ${DIFFICULTY_LABELS[clinicalCase.difficulty] || clinicalCase.difficulty}`,
      ),
      textX,
      startY + 50,
      { width: textW },
    );

  // Divider
  const lineY = startY + 72;
  doc.moveTo(margin, lineY).lineTo(margin + contentW, lineY).lineWidth(1.5).strokeColor(NAVY).stroke();

  doc.y = lineY + 14;
  doc
    .font('Helvetica-Bold')
    .fontSize(15)
    .fillColor(NAVY)
    .text(pdfSafe(clinicalCase.titleFr), margin, doc.y, { width: contentW });

  doc.moveDown(0.5);
}

function drawSectionHeading(doc: PDFKit.PDFDocument, title: string, accentColor: string = BLUE) {
  ensureSpace(doc, 38);
  const margin = doc.page.margins.left;
  const contentW = doc.page.width - margin - doc.page.margins.right;
  const y = doc.y + 4;

  doc.save();
  doc.rect(margin, y, 4, 16).fill(accentColor);
  doc.restore();

  doc
    .font('Helvetica-Bold')
    .fontSize(11.5)
    .fillColor(NAVY)
    .text(pdfSafe(title), margin + 11, y + 1.5, { width: contentW - 11 });

  doc.y = y + 23;
}

function drawBulletList(doc: PDFKit.PDFDocument, items: string[]) {
  const margin = doc.page.margins.left;
  const contentW = doc.page.width - margin - doc.page.margins.right;
  doc.font('Helvetica').fontSize(9.5).fillColor('#1E293B');
  for (const item of items) {
    ensureSpace(doc, 18);
    const line = pdfSafe(`- ${item}`);
    doc.text(line, margin + 8, doc.y, { width: contentW - 8, lineGap: 2 });
    doc.moveDown(0.18);
  }
  doc.moveDown(0.35);
}

function drawClinicalData(doc: PDFKit.PDFDocument, clinicalCase: ServerClinicalCase) {
  const margin = doc.page.margins.left;
  const contentW = doc.page.width - margin - doc.page.margins.right;

  // Patient box
  doc.save();
  const profileH = doc.heightOfString(pdfSafe(clinicalCase.patientProfileFr), { width: contentW - 20, lineGap: 2 }) + 18;
  doc.roundedRect(margin, doc.y, contentW, profileH, 4).fill(SOFT_BLUE);
  doc.restore();
  doc
    .font('Helvetica-Bold')
    .fontSize(9.5)
    .fillColor(NAVY)
    .text(pdfSafe(clinicalCase.patientProfileFr), margin + 10, doc.y + 9, { width: contentW - 20, lineGap: 2 });
  doc.y += 16;

  drawSectionHeading(doc, '1. Observation clinique', BLUE);
  doc
    .font('Helvetica')
    .fontSize(9.8)
    .fillColor('#1E293B')
    .text(pdfSafe(clinicalCase.observationFr), margin, doc.y, { width: contentW, align: 'justify', lineGap: 3 });
  doc.moveDown(0.5);

  if (clinicalCase.antecedentsFr.length > 0) {
    drawSectionHeading(doc, '2. Antécédents pertinents', BLUE);
    drawBulletList(doc, clinicalCase.antecedentsFr);
  }

  if (clinicalCase.functionalSignsFr.length > 0) {
    drawSectionHeading(doc, '3. Signes fonctionnels', BLUE);
    drawBulletList(doc, clinicalCase.functionalSignsFr);
  }

  drawSectionHeading(doc, '4. Examen clinique', BLUE);
  drawBulletList(doc, clinicalCase.clinicalExamFr);

  // Vitals table
  if (clinicalCase.vitals.length > 0) {
    drawSectionHeading(doc, '5. Constantes vitales à l’admission', ORANGE);
    const col1W = contentW * 0.45;
    const col2W = contentW * 0.30;
    const col3W = contentW * 0.25;

    ensureSpace(doc, 26 + clinicalCase.vitals.length * 19);
    let tableY = doc.y;
    doc.save();
    doc.rect(margin, tableY, contentW, 20).fill(NAVY);
    doc.restore();
    doc.font('Helvetica-Bold').fontSize(8.8).fillColor('#FFFFFF');
    doc.text(pdfSafe('Paramètre'), margin + 8, tableY + 5.5, { width: col1W - 10 });
    doc.text(pdfSafe('Valeur mesurée'), margin + col1W + 6, tableY + 5.5, { width: col2W - 10 });
    doc.text(pdfSafe('Unité'), margin + col1W + col2W + 6, tableY + 5.5, { width: col3W - 10 });
    tableY += 20;

    clinicalCase.vitals.forEach((v, idx) => {
      ensureSpace(doc, 20);
      if (idx % 2 === 1) {
        doc.save();
        doc.rect(margin, tableY, contentW, 19).fill(SOFT_BG);
        doc.restore();
      }
      doc.save();
      doc.rect(margin, tableY, contentW, 19).lineWidth(0.5).strokeColor(BORDER).stroke();
      doc.restore();
      const valColor = v.flag === 'critical' ? RED : v.flag === 'warning' ? '#B45309' : '#1E293B';
      doc.font('Helvetica').fontSize(9).fillColor('#1E293B').text(pdfSafe(v.labelFr), margin + 8, tableY + 5, { width: col1W - 10 });
      doc.font('Helvetica-Bold').fontSize(9).fillColor(valColor).text(pdfSafe(v.value), margin + col1W + 6, tableY + 5, { width: col2W - 10 });
      doc.font('Helvetica').fontSize(8.5).fillColor(SLATE).text(pdfSafe(v.unit || '-'), margin + col1W + col2W + 6, tableY + 5, { width: col3W - 10 });
      tableY += 19;
    });
    doc.y = tableY + 12;
  }

  // Labs tables
  if (clinicalCase.labsAvailable && clinicalCase.labsAvailable.length > 0) {
    drawSectionHeading(doc, '6. Examens complémentaires disponibles', BLUE);
    for (const panel of clinicalCase.labsAvailable) {
      ensureSpace(doc, 38);
      doc.font('Helvetica-Bold').fontSize(9.5).fillColor(NAVY).text(pdfSafe(panel.titleFr), margin, doc.y, { width: contentW });
      doc.moveDown(0.25);

      const c1 = contentW * 0.42;
      const c2 = contentW * 0.34;
      const c3 = contentW * 0.24;
      let ly = doc.y;
      doc.save();
      doc.rect(margin, ly, contentW, 19).fill(BLUE);
      doc.restore();
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#FFFFFF');
      doc.text(pdfSafe('Paramètre'), margin + 6, ly + 5, { width: c1 - 8 });
      doc.text(pdfSafe('Résultat'), margin + c1 + 6, ly + 5, { width: c2 - 8 });
      doc.text(pdfSafe('Valeurs usuelles'), margin + c1 + c2 + 6, ly + 5, { width: c3 - 8 });
      ly += 19;

      for (let i = 0; i < panel.rows.length; i++) {
        const r = panel.rows[i];
        ensureSpace(doc, 22);
        const rowH = Math.max(
          19,
          doc.heightOfString(pdfSafe(r.value), { width: c2 - 8 }) + 8,
          doc.heightOfString(pdfSafe(r.param), { width: c1 - 8 }) + 8,
        );
        if (i % 2 === 1) {
          doc.save();
          doc.rect(margin, ly, contentW, rowH).fill(SOFT_BG);
          doc.restore();
        }
        doc.save();
        doc.rect(margin, ly, contentW, rowH).lineWidth(0.5).strokeColor(BORDER).stroke();
        doc.restore();
        const fColor = r.flag === 'critical' ? RED : r.flag === 'high' || r.flag === 'low' || r.flag === 'warning' ? '#B45309' : '#1E293B';
        doc.font('Helvetica').fontSize(8.6).fillColor('#1E293B').text(pdfSafe(r.param), margin + 6, ly + 5, { width: c1 - 8 });
        doc.font('Helvetica-Bold').fontSize(8.6).fillColor(fColor).text(pdfSafe(r.value), margin + c1 + 6, ly + 5, { width: c2 - 8 });
        doc.font('Helvetica').fontSize(8.2).fillColor(SLATE).text(pdfSafe(r.refRange), margin + c1 + c2 + 6, ly + 5, { width: c3 - 8 });
        ly += rowH;
      }
      doc.y = ly + 10;
    }
  }

  if (clinicalCase.imagingSummaryFr && clinicalCase.imagingSummaryFr.length > 0) {
    drawSectionHeading(doc, 'Imagerie disponible', BLUE);
    drawBulletList(doc, clinicalCase.imagingSummaryFr);
  }
}

function finalizeFooters(doc: PDFKit.PDFDocument, docLabel: string) {
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    const pageW = doc.page.width;
    const pageH = doc.page.height;
    const margin = doc.page.margins.left;
    const contentW = pageW - margin - doc.page.margins.right;

    doc.save();
    doc.moveTo(margin, pageH - 36).lineTo(pageW - margin, pageH - 36).lineWidth(0.6).strokeColor(BORDER).stroke();
    doc
      .font('Helvetica')
      .fontSize(7.8)
      .fillColor(SLATE)
      .text(
        pdfSafe(`DR BALO MÉDECINE - ${docLabel} - Usage strictement pédagogique (langue française)`),
        margin,
        pageH - 28,
        { width: contentW - 70, lineBreak: false },
      );
    doc
      .font('Helvetica-Bold')
      .fontSize(7.8)
      .fillColor(NAVY)
      .text(pdfSafe(`Page ${i + 1} / ${range.count}`), pageW - margin - 68, pageH - 28, {
        width: 68,
        align: 'right',
        lineBreak: false,
      });
    doc.restore();
  }
}

export function generateEnoncePdfBuffer(clinicalCase: ServerClinicalCase): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 44, bottom: 52, left: 46, right: 46 },
      bufferPages: true,
      info: {
        Title: pdfSafe(`DR BALO MÉDECINE - Énoncé ${clinicalCase.code}`),
        Author: 'DR BALO MÉDECINE',
        Subject: pdfSafe(clinicalCase.titleFr),
      },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    drawDocumentHeader(doc, 'PDF 1 - ÉNONCÉ DU CAS CLINIQUE', clinicalCase);
    drawClinicalData(doc, clinicalCase);

    drawSectionHeading(doc, 'Questions obligatoires (réponses ouvertes)', ORANGE);
    const margin = doc.page.margins.left;
    const contentW = doc.page.width - margin - doc.page.margins.right;

    for (const q of clinicalCase.questions) {
      ensureSpace(doc, 72);
      doc
        .font('Helvetica-Bold')
        .fontSize(9.8)
        .fillColor(NAVY)
        .text(pdfSafe(`Question ${q.order}. ${q.promptFr}`), margin, doc.y, { width: contentW, lineGap: 2 });
      doc.moveDown(0.25);
      // Writing lines box for student print use
      const boxY = doc.y;
      doc.save();
      doc.roundedRect(margin, boxY, contentW, 44, 3).lineWidth(0.6).strokeColor(BORDER).stroke();
      doc.moveTo(margin + 8, boxY + 15).lineTo(margin + contentW - 8, boxY + 15).dash(2, { space: 2 }).strokeColor('#CBD5E1').stroke();
      doc.moveTo(margin + 8, boxY + 30).lineTo(margin + contentW - 8, boxY + 30).dash(2, { space: 2 }).strokeColor('#CBD5E1').stroke();
      doc.undash();
      doc.restore();
      doc.y = boxY + 54;
    }

    ensureSpace(doc, 46);
    doc.save();
    doc.roundedRect(margin, doc.y, contentW, 38, 4).fill(SOFT_ORANGE);
    doc.restore();
    doc
      .font('Helvetica-Oblique')
      .fontSize(8.2)
      .fillColor('#9A3412')
      .text(
        pdfSafe(
          "Rappel : Ce document d'énoncé ne contient aucune réponse attendue ni correction. Scénario pédagogique fictif destiné exclusivement à l'entraînement des étudiants en médecine.",
        ),
        margin + 10,
        doc.y + 8,
        { width: contentW - 20, lineGap: 2 },
      );

    finalizeFooters(doc, `Énoncé ${clinicalCase.code}`);
    doc.end();
  });
}

export function generateCorrectionPdfBuffer(
  clinicalCase: ServerClinicalCase,
  receipt: SubmissionReceipt,
  studentName?: string,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 44, bottom: 52, left: 46, right: 46 },
      bufferPages: true,
      info: {
        Title: pdfSafe(`DR BALO MÉDECINE - Correction ${clinicalCase.code}`),
        Author: 'DR BALO MÉDECINE',
        Subject: pdfSafe(`Correction complète - ${clinicalCase.titleFr}`),
      },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const margin = doc.page.margins.left;
    const contentW = doc.page.width - margin - doc.page.margins.right;

    drawDocumentHeader(doc, 'PDF 2 - CORRECTION PÉDAGOGIQUE COMPLÈTE', clinicalCase);

    // Score banner
    const bannerY = doc.y;
    doc.save();
    doc.roundedRect(margin, bannerY, contentW, 58, 5).fill(NAVY);
    doc.restore();

    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor('#FDE68A')
      .text(
        pdfSafe(studentName ? `CANDIDAT : ${studentName}` : 'SESSION ÉTUDIANT DR BALO'),
        margin + 14,
        bannerY + 11,
        { width: contentW - 140 },
      );
    doc
      .font('Helvetica')
      .fontSize(8.8)
      .fillColor('#E2E8F0')
      .text(
        pdfSafe(receipt.globalFeedbackFr),
        margin + 14,
        bannerY + 25,
        { width: contentW - 145, height: 28, lineGap: 1.5, ellipsis: true },
      );

    // Score box right
    doc.save();
    doc.roundedRect(margin + contentW - 116, bannerY + 8, 102, 42, 4).fill(ORANGE);
    doc.restore();
    doc
      .font('Helvetica-Bold')
      .fontSize(17)
      .fillColor('#FFFFFF')
      .text(pdfSafe(`${receipt.scoreTotal} / ${receipt.maxScore}`), margin + contentW - 116, bannerY + 14, {
        width: 102,
        align: 'center',
      });
    doc
      .font('Helvetica')
      .fontSize(7.5)
      .fillColor('#FFF7ED')
      .text(pdfSafe('NOTE GLOBALE'), margin + contentW - 116, bannerY + 35, {
        width: 102,
        align: 'center',
      });

    doc.y = bannerY + 72;

    // Include full observation recap
    drawClinicalData(doc, clinicalCase);

    // Detailed Question-by-Question Grading
    drawSectionHeading(doc, 'Barème détaillé et comparaison des réponses', ORANGE);
    for (const qr of receipt.questionResults) {
      ensureSpace(doc, 110);
      const headerY = doc.y;
      doc.save();
      doc.rect(margin, headerY, contentW, 20).fill(SOFT_BLUE);
      doc.restore();
      doc
        .font('Helvetica-Bold')
        .fontSize(9.4)
        .fillColor(NAVY)
        .text(pdfSafe(`Question ${qr.order}`), margin + 8, headerY + 5, { width: contentW - 90 });
      doc
        .font('Helvetica-Bold')
        .fontSize(9.4)
        .fillColor(qr.score >= qr.maxPoints * 0.6 ? GREEN : qr.score >= qr.maxPoints * 0.4 ? '#B45309' : RED)
        .text(pdfSafe(`${qr.score} / ${qr.maxPoints} pts`), margin + contentW - 86, headerY + 5, {
          width: 78,
          align: 'right',
        });
      doc.y = headerY + 25;

      doc.font('Helvetica-Bold').fontSize(9).fillColor(NAVY).text(pdfSafe(qr.promptFr), margin, doc.y, { width: contentW, lineGap: 1.5 });
      doc.moveDown(0.25);

      doc.font('Helvetica-Bold').fontSize(8.5).fillColor(SLATE).text(pdfSafe('Votre réponse :'), margin + 6, doc.y);
      doc.font('Helvetica').fontSize(8.8).fillColor('#1E293B').text(pdfSafe(qr.studentAnswer || '(non renseignée)'), margin + 6, doc.y, { width: contentW - 12, lineGap: 1.5 });
      doc.moveDown(0.25);

      doc.font('Helvetica-Bold').fontSize(8.5).fillColor(GREEN).text(pdfSafe('Réponse attendue :'), margin + 6, doc.y);
      doc.font('Helvetica').fontSize(8.8).fillColor('#0F172A').text(pdfSafe(qr.expectedAnswerFr), margin + 6, doc.y, { width: contentW - 12, lineGap: 1.5 });
      doc.moveDown(0.25);

      doc.font('Helvetica-Bold').fontSize(8.5).fillColor(BLUE).text(pdfSafe('Commentaire pédagogique :'), margin + 6, doc.y);
      doc.font('Helvetica-Oblique').fontSize(8.6).fillColor(SLATE).text(pdfSafe(qr.explanationFr), margin + 6, doc.y, { width: contentW - 12, lineGap: 1.5 });

      if (qr.errorsAndOmissionsFr.length > 0) {
        doc.moveDown(0.2);
        doc.font('Helvetica-Bold').fontSize(8.2).fillColor(RED).text(pdfSafe(`Points à améliorer : ${qr.errorsAndOmissionsFr.join(' ; ')}`), margin + 6, doc.y, { width: contentW - 12 });
      }
      doc.moveDown(0.6);
    }

    // Pedagogical Synthesis A - G
    doc.addPage();
    drawSectionHeading(doc, 'A. Diagnostic retenu', NAVY);
    doc.font('Helvetica-Bold').fontSize(10).fillColor(ORANGE).text(pdfSafe(clinicalCase.correction.diagnosisRetainedFr), margin, doc.y, { width: contentW, lineGap: 2 });
    doc.moveDown(0.5);

    drawSectionHeading(doc, 'B. Raisonnement diagnostique', BLUE);
    doc.font('Helvetica').fontSize(9.5).fillColor('#1E293B').text(pdfSafe(clinicalCase.correction.diagnosticReasoningFr), margin, doc.y, { width: contentW, align: 'justify', lineGap: 2.5 });
    doc.moveDown(0.5);

    drawSectionHeading(doc, 'C. Diagnostics différentiels', BLUE);
    for (const dd of clinicalCase.correction.differentialDiagnosesFr) {
      ensureSpace(doc, 28);
      doc.font('Helvetica-Bold').fontSize(9.2).fillColor(NAVY).text(pdfSafe(`- ${dd.name}`), margin + 6, doc.y, { width: contentW - 6 });
      doc.font('Helvetica').fontSize(9).fillColor('#334155').text(pdfSafe(dd.distinguishing), margin + 16, doc.y, { width: contentW - 16, lineGap: 1.8 });
      doc.moveDown(0.25);
    }
    doc.moveDown(0.35);

    drawSectionHeading(doc, 'D. Examens complémentaires et interprétations', BLUE);
    drawBulletList(doc, clinicalCase.correction.complementaryExamsFr);

    drawSectionHeading(doc, 'E. Principes de prise en charge', BLUE);
    drawBulletList(doc, clinicalCase.correction.managementFr);

    drawSectionHeading(doc, 'F. Surveillance et évolution', BLUE);
    drawBulletList(doc, clinicalCase.correction.surveillanceFr);

    drawSectionHeading(doc, 'G. Points clés à retenir pour les examens', ORANGE);
    drawBulletList(doc, clinicalCase.correction.keyTakeawaysFr);

    drawSectionHeading(doc, 'Références bibliographiques', NAVY);
    drawBulletList(doc, clinicalCase.correction.referencesFr);

    ensureSpace(doc, 46);
    doc.save();
    doc.roundedRect(margin, doc.y, contentW, 40, 4).fill(SOFT_BG);
    doc.restore();
    doc
      .font('Helvetica-Oblique')
      .fontSize(8)
      .fillColor(SLATE)
      .text(pdfSafe(clinicalCase.correction.medicalDisclaimerFr), margin + 10, doc.y + 8, { width: contentW - 20, lineGap: 2 });

    finalizeFooters(doc, `Correction ${clinicalCase.code}`);
    doc.end();
  });
}
