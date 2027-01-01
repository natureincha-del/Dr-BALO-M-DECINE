import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import {
  EsmeraldaReference,
  EsmeraldaSession,
  EsmeraldaVisual,
  SubmissionReceipt,
} from '../src/types.ts';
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

export function generateExamPaperPdfBuffer(paper: {
  specialtyNameFr: string;
  titleFr: string;
  academicLevelFr: string;
  instructionsFr: string;
  durationMinutes: number;
  clinicalCases: {
    id: string;
    labelFr: string;
    titleFr: string;
    patientIdentityFr: string;
    chiefComplaintFr: string;
    historyFr: string;
    antecedentsFr: string[];
    functionalSignsFr: string[];
    clinicalExamFr: string[];
    vitals: { labelFr: string; value: string; unit?: string }[];
    labs?: { titleFr: string; rows: { param: string; value: string; refRange: string }[] }[];
    imagingFr?: string[];
    totalPoints: number;
  }[];
  questions: {
    id: string;
    section: 'A' | 'B' | 'C';
    caseId?: string;
    promptFr: string;
    maxPoints: number;
    difficultyLabelFr?: string;
  }[];
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 44, bottom: 52, left: 48, right: 48 },
      bufferPages: true,
      info: {
        Title: pdfSafe(`Sujet d'examen - ${paper.specialtyNameFr}`),
        Author: 'DR BALO MÉDECINE',
      },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const margin = doc.page.margins.left;
    const contentW = doc.page.width - doc.page.margins.left - doc.page.margins.right;

    // Header
    doc.save();
    doc.rect(0, 0, doc.page.width, 10).fill(NAVY);
    doc.rect(doc.page.width * 0.65, 0, doc.page.width * 0.35, 10).fill(ORANGE);
    doc.restore();

    doc.font('Helvetica-Bold').fontSize(9).fillColor(ORANGE).text(pdfSafe('ÉPREUVE UNIVERSITAIRE OFFICIELLE - BARÈME / 20'), margin, 30);
    doc.font('Helvetica-Bold').fontSize(16).fillColor(NAVY).text(pdfSafe('DR BALO MÉDECINE'), margin, 44);
    doc.font('Helvetica-Bold').fontSize(12.5).fillColor(BLUE).text(pdfSafe(paper.titleFr), margin, 68, { width: contentW });
    doc.font('Helvetica').fontSize(9).fillColor(SLATE).text(
      pdfSafe(`Discipline : ${paper.specialtyNameFr}   |   Niveau : ${paper.academicLevelFr}   |   Durée : ${paper.durationMinutes} min`),
      margin,
      doc.y + 4,
      { width: contentW },
    );

    doc.moveDown(0.7);
    doc.save();
    doc.roundedRect(margin, doc.y, contentW, 44, 4).fill(SOFT_BLUE);
    doc.restore();
    doc.font('Helvetica').fontSize(8.5).fillColor(NAVY).text(pdfSafe(paper.instructionsFr), margin + 10, doc.y + 8, {
      width: contentW - 20,
      lineGap: 2,
    });
    doc.y += 22;
    doc.moveDown(0.8);

    // Partie A
    doc.font('Helvetica-Bold').fontSize(11).fillColor(NAVY).text(pdfSafe('PARTIE A - QUESTIONS THÉORIQUES APPROFONDIES (6,0 points)'), margin, doc.y, { width: contentW });
    doc.moveTo(margin, doc.y + 2).lineTo(margin + contentW, doc.y + 2).strokeColor(ORANGE).lineWidth(1.5).stroke();
    doc.moveDown(0.6);

    paper.questions.filter((q) => q.section === 'A').forEach((q, idx) => {
      ensureSpace(doc, 72);
      doc.font('Helvetica-Bold').fontSize(9.5).fillColor(BLUE).text(
        pdfSafe(`Question A${idx + 1} (${q.difficultyLabelFr || 'Théorie'}) - ${q.maxPoints} pts`),
        margin,
        doc.y,
        { width: contentW },
      );
      doc.font('Helvetica').fontSize(9.3).fillColor('#1E293B').text(pdfSafe(q.promptFr), margin, doc.y + 2, {
        width: contentW,
        lineGap: 2,
      });
      doc.moveDown(0.5);
      for (let i = 0; i < 4; i++) {
        ensureSpace(doc, 18);
        doc.moveTo(margin, doc.y + 12).lineTo(margin + contentW, doc.y + 12).strokeColor(BORDER).lineWidth(0.5).stroke();
        doc.y += 16;
      }
      doc.moveDown(0.5);
    });

    // Parties B & C (Clinical Cases)
    paper.clinicalCases.forEach((cc, cIdx) => {
      const sectionLetter: 'B' | 'C' = cIdx === 0 ? 'B' : 'C';
      doc.addPage();
      doc.font('Helvetica-Bold').fontSize(11.5).fillColor(NAVY).text(
        pdfSafe(`PARTIE ${sectionLetter} - ${cc.labelFr.toUpperCase()} : ${cc.titleFr} (${cc.totalPoints} points)`),
        margin,
        doc.y,
        { width: contentW },
      );
      doc.moveTo(margin, doc.y + 2).lineTo(margin + contentW, doc.y + 2).strokeColor(ORANGE).lineWidth(1.5).stroke();
      doc.moveDown(0.6);

      doc.font('Helvetica-Bold').fontSize(9.5).fillColor(NAVY).text(pdfSafe(`Patient : ${cc.patientIdentityFr}`), margin, doc.y, { width: contentW });
      doc.font('Helvetica-Bold').fontSize(9.2).fillColor(BLUE).text(pdfSafe(`Motif de consultation : ${cc.chiefComplaintFr}`), margin, doc.y + 2, { width: contentW });
      doc.moveDown(0.4);

      doc.font('Helvetica').fontSize(9.2).fillColor('#1E293B').text(pdfSafe(cc.historyFr), margin, doc.y, { width: contentW, align: 'justify', lineGap: 2 });
      doc.moveDown(0.5);

      if (cc.antecedentsFr.length > 0) {
        doc.font('Helvetica-Bold').fontSize(9).fillColor(NAVY).text('Antécédents :', margin, doc.y);
        for (const a of cc.antecedentsFr) {
          doc.font('Helvetica').fontSize(8.8).fillColor('#334155').text(pdfSafe(`- ${a}`), margin + 10, doc.y, { width: contentW - 10 });
        }
        doc.moveDown(0.4);
      }

      if (cc.functionalSignsFr.length > 0) {
        doc.font('Helvetica-Bold').fontSize(9).fillColor(NAVY).text('Signes fonctionnels :', margin, doc.y);
        for (const s of cc.functionalSignsFr) {
          doc.font('Helvetica').fontSize(8.8).fillColor('#334155').text(pdfSafe(`- ${s}`), margin + 10, doc.y, { width: contentW - 10 });
        }
        doc.moveDown(0.4);
      }

      if (cc.clinicalExamFr.length > 0) {
        doc.font('Helvetica-Bold').fontSize(9).fillColor(NAVY).text('Examen physique :', margin, doc.y);
        for (const e of cc.clinicalExamFr) {
          doc.font('Helvetica').fontSize(8.8).fillColor('#334155').text(pdfSafe(`- ${e}`), margin + 10, doc.y, { width: contentW - 10 });
        }
        doc.moveDown(0.4);
      }

      if (cc.vitals.length > 0) {
        ensureSpace(doc, 32);
        doc.save();
        doc.roundedRect(margin, doc.y, contentW, 24, 3).fill(SOFT_BG);
        doc.restore();
        const vitLine = cc.vitals.map((v) => `${v.labelFr}: ${v.value} ${v.unit || ''}`.trim()).join('   |   ');
        doc.font('Helvetica-Bold').fontSize(8.4).fillColor(NAVY).text(pdfSafe(`Constantes : ${vitLine}`), margin + 8, doc.y + 7, { width: contentW - 16 });
        doc.y += 16;
        doc.moveDown(0.6);
      }

      for (const lab of cc.labs || []) {
        ensureSpace(doc, 40);
        doc.font('Helvetica-Bold').fontSize(9).fillColor(BLUE).text(pdfSafe(lab.titleFr), margin, doc.y);
        doc.moveDown(0.2);
        for (const row of lab.rows) {
          ensureSpace(doc, 16);
          doc.font('Helvetica').fontSize(8.5).fillColor('#1E293B').text(
            pdfSafe(`- ${row.param} : ${row.value}   (réf. ${row.refRange})`),
            margin + 8,
            doc.y,
            { width: contentW - 8 },
          );
        }
        doc.moveDown(0.4);
      }

      for (const im of cc.imagingFr || []) {
        ensureSpace(doc, 22);
        doc.font('Helvetica-Oblique').fontSize(8.7).fillColor('#334155').text(pdfSafe(`Imagerie / ECG : ${im}`), margin, doc.y, { width: contentW, lineGap: 1.5 });
      }
      doc.moveDown(0.6);

      paper.questions.filter((q) => q.section === sectionLetter).forEach((q, qIdx) => {
        ensureSpace(doc, 72);
        doc.font('Helvetica-Bold').fontSize(9.5).fillColor(ORANGE).text(
          pdfSafe(`Question ${sectionLetter}${qIdx + 1} (${q.difficultyLabelFr || 'Raisonnement'}) - ${q.maxPoints} pts`),
          margin,
          doc.y,
          { width: contentW },
        );
        doc.font('Helvetica').fontSize(9.3).fillColor('#1E293B').text(pdfSafe(q.promptFr), margin, doc.y + 2, { width: contentW, lineGap: 2 });
        doc.moveDown(0.4);
        for (let i = 0; i < 4; i++) {
          ensureSpace(doc, 18);
          doc.moveTo(margin, doc.y + 12).lineTo(margin + contentW, doc.y + 12).strokeColor(BORDER).lineWidth(0.5).stroke();
          doc.y += 16;
        }
        doc.moveDown(0.4);
      });
    });

    finalizeFooters(doc, `Examen ${paper.specialtyNameFr}`);
    doc.end();
  });
}

// ── ESMERALDA MEDICAL ASSISTANT — A4 SESSION PDF EXPORT ──

const EMERALD = '#0F5C4D';
const SOFT_EMERALD = '#ECFDF5';
const EMERALD_BORDER = '#A7F3D0';

const REFERENCE_KIND_LABELS: Record<EsmeraldaReference['kind'], string> = {
  guideline: 'Recommandation officielle',
  study: 'Étude scientifique',
  textbook: 'Ouvrage / Manuel de référence',
  other: 'Source médicale',
};

const TONE_PALETTE: Record<
  NonNullable<NonNullable<EsmeraldaVisual['nodes']>[number]['tone']>,
  { fill: string; stroke: string; text: string }
> = {
  primary: { fill: '#EBF3FC', stroke: '#1557B0', text: '#0A2351' },
  secondary: { fill: '#F1F5F9', stroke: '#64748B', text: '#1E293B' },
  warning: { fill: '#FFF7ED', stroke: '#D97706', text: '#92400E' },
  danger: { fill: '#FEF2F2', stroke: '#DC2626', text: '#991B1B' },
  success: { fill: '#ECFDF5', stroke: '#059669', text: '#065F46' },
};

function stripInlineMarkdown(raw: string): string {
  return raw
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1 ($2)');
}

function formatFrenchDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatFrenchDateOnly(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function formatFrenchTimeOnly(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function drawEsmeraldaRichText(
  doc: PDFKit.PDFDocument,
  content: string,
  x: number,
  width: number,
) {
  const lines = content.split('\n');
  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      doc.y += 4;
      continue;
    }
    if (trimmed.startsWith('### ')) {
      ensureSpace(doc, 22);
      doc.y += 4;
      doc
        .font('Helvetica-Bold')
        .fontSize(9.8)
        .fillColor(NAVY)
        .text(pdfSafe(stripInlineMarkdown(trimmed.slice(4))), x, doc.y, { width, lineGap: 1.5 });
      doc.y += 2;
      continue;
    }
    if (trimmed.startsWith('## ')) {
      ensureSpace(doc, 26);
      doc.y += 6;
      doc
        .font('Helvetica-Bold')
        .fontSize(10.8)
        .fillColor(EMERALD)
        .text(pdfSafe(stripInlineMarkdown(trimmed.slice(3))), x, doc.y, { width, lineGap: 1.5 });
      doc.y += 2;
      continue;
    }
    if (/^[-*•]\s+/.test(trimmed)) {
      const bulletText = stripInlineMarkdown(trimmed.replace(/^[-*•]\s+/, ''));
      const safeLine = pdfSafe(`- ${bulletText}`);
      const h = doc.font('Helvetica').fontSize(9.1).heightOfString(safeLine, { width: width - 10, lineGap: 1.8 });
      ensureSpace(doc, Math.min(h + 6, 80));
      doc
        .font('Helvetica')
        .fontSize(9.1)
        .fillColor('#1E293B')
        .text(safeLine, x + 8, doc.y, { width: width - 10, lineGap: 1.8 });
      doc.y += 2;
      continue;
    }
    if (/^\d+\.\s+/.test(trimmed)) {
      const safeLine = pdfSafe(stripInlineMarkdown(trimmed));
      const h = doc.font('Helvetica').fontSize(9.1).heightOfString(safeLine, { width: width - 6, lineGap: 1.8 });
      ensureSpace(doc, Math.min(h + 6, 80));
      doc
        .font('Helvetica')
        .fontSize(9.1)
        .fillColor('#1E293B')
        .text(safeLine, x + 4, doc.y, { width: width - 6, lineGap: 1.8 });
      doc.y += 2;
      continue;
    }

    const safeLine = pdfSafe(stripInlineMarkdown(trimmed));
    const h = doc.font('Helvetica').fontSize(9.2).heightOfString(safeLine, { width, lineGap: 2 });
    ensureSpace(doc, Math.min(h + 6, 80));
    doc
      .font('Helvetica')
      .fontSize(9.2)
      .fillColor('#1E293B')
      .text(safeLine, x, doc.y, { width, lineGap: 2 });
    doc.y += 3;
  }
}

function drawEsmeraldaVisualInPdf(
  doc: PDFKit.PDFDocument,
  visual: EsmeraldaVisual,
  x: number,
  width: number,
) {
  const disclaimer =
    visual.disclaimer ||
    'Schéma pédagogique synthétique généré à des fins d’apprentissage — ne constitue pas une image médicale réelle de patient.';

  ensureSpace(doc, 110);
  doc.y += 6;

  // Visual header bar
  const titleText = pdfSafe(visual.title || 'Schéma pédagogique');
  const typeLabel =
    visual.type === 'comparison'
      ? 'TABLEAU COMPARATIF'
      : visual.type === 'table'
        ? 'TABLEAU DE SYNTHÈSE'
        : visual.type === 'mechanism'
          ? 'MÉCANISME PHYSIOPATHOLOGIQUE'
          : 'ALGORITHME / ARBRE DÉCISIONNEL';

  const headerH =
    doc.font('Helvetica-Bold').fontSize(9.5).heightOfString(titleText, { width: width - 20 }) + 20;
  doc.save();
  doc.rect(x, doc.y, width, headerH).fill(NAVY);
  doc.restore();
  doc
    .font('Helvetica-Bold')
    .fontSize(7.2)
    .fillColor('#A7F3D0')
    .text(pdfSafe(typeLabel), x + 10, doc.y + 6, { width: width - 20 });
  doc
    .font('Helvetica-Bold')
    .fontSize(9.5)
    .fillColor('#FFFFFF')
    .text(titleText, x + 10, doc.y + 16, { width: width - 20 });
  doc.y += headerH;

  if (
    (visual.type === 'table' || visual.type === 'comparison') &&
    Array.isArray(visual.headers) &&
    visual.headers.length > 0 &&
    Array.isArray(visual.rows) &&
    visual.rows.length > 0
  ) {
    const colCount = visual.headers.length;
    const colW = width / colCount;

    // Header row
    const hdrHeights = visual.headers.map((h) =>
      doc.font('Helvetica-Bold').fontSize(8.2).heightOfString(pdfSafe(h), { width: colW - 10 }) + 10,
    );
    const hdrH = Math.max(20, ...hdrHeights);
    ensureSpace(doc, hdrH + 22);
    const hy = doc.y;
    doc.save();
    doc.rect(x, hy, width, hdrH).fill(EMERALD);
    doc.restore();
    visual.headers.forEach((h, ci) => {
      doc
        .font('Helvetica-Bold')
        .fontSize(8.2)
        .fillColor('#FFFFFF')
        .text(pdfSafe(h), x + ci * colW + 5, hy + 5, { width: colW - 10 });
    });
    doc.y = hy + hdrH;

    // Body rows
    visual.rows.forEach((row, ri) => {
      const cells = Array.from({ length: colCount }, (_, ci) => pdfSafe(row[ci] ?? ''));
      const rowH = Math.max(
        18,
        ...cells.map((c, ci) =>
          doc
            .font(ci === 0 ? 'Helvetica-Bold' : 'Helvetica')
            .fontSize(7.9)
            .heightOfString(c, { width: colW - 10, lineGap: 1.3 }) + 10,
        ),
      );
      ensureSpace(doc, rowH + 6);
      const ry = doc.y;
      if (ri % 2 === 1) {
        doc.save();
        doc.rect(x, ry, width, rowH).fill(SOFT_BG);
        doc.restore();
      }
      doc.save();
      doc.rect(x, ry, width, rowH).lineWidth(0.5).strokeColor(BORDER).stroke();
      for (let ci = 1; ci < colCount; ci++) {
        doc.moveTo(x + ci * colW, ry).lineTo(x + ci * colW, ry + rowH).strokeColor(BORDER).lineWidth(0.5).stroke();
      }
      doc.restore();
      cells.forEach((c, ci) => {
        doc
          .font(ci === 0 ? 'Helvetica-Bold' : 'Helvetica')
          .fontSize(7.9)
          .fillColor(ci === 0 ? NAVY : '#1E293B')
          .text(c, x + ci * colW + 5, ry + 5, { width: colW - 10, lineGap: 1.3 });
      });
      doc.y = ry + rowH;
    });
  } else if (Array.isArray(visual.nodes) && visual.nodes.length > 0) {
    // Flowchart / Mechanism native vector nodes & arrows
    const innerPad = 12;
    const nodeW = width - innerPad * 2;
    const edgeByFrom = new Map<string, { to: string; label?: string }>();
    for (const e of visual.edges || []) {
      if (!edgeByFrom.has(e.from)) edgeByFrom.set(e.from, { to: e.to, label: e.label });
    }

    visual.nodes.forEach((node, idx) => {
      const palette = TONE_PALETTE[node.tone || 'primary'] || TONE_PALETTE.primary;
      const lbl = pdfSafe(node.label);
      const dtl = node.detail ? pdfSafe(node.detail) : '';
      const lblH = doc.font('Helvetica-Bold').fontSize(8.8).heightOfString(lbl, { width: nodeW - 22 });
      const dtlH = dtl ? doc.font('Helvetica').fontSize(7.8).heightOfString(dtl, { width: nodeW - 22, lineGap: 1.2 }) + 3 : 0;
      const boxH = Math.max(26, lblH + dtlH + 14);
      const isLast = idx === (visual.nodes?.length || 1) - 1;
      const edge = edgeByFrom.get(node.id);
      const arrowH = isLast ? 0 : edge?.label ? 24 : 18;

      ensureSpace(doc, boxH + arrowH + 14);
      const bx = x + innerPad;
      const by = doc.y + (idx === 0 ? 8 : 0);

      // Node box
      doc.save();
      doc.roundedRect(bx, by, nodeW, boxH, 5).fillAndStroke(palette.fill, palette.stroke);
      // Number badge circle
      doc.circle(bx + 12, by + boxH / 2, 7.5).fill(palette.stroke);
      doc.restore();
      doc
        .font('Helvetica-Bold')
        .fontSize(7.5)
        .fillColor('#FFFFFF')
        .text(String(idx + 1), bx + 4.5, by + boxH / 2 - 3.6, { width: 15, align: 'center' });

      // Text inside node
      doc
        .font('Helvetica-Bold')
        .fontSize(8.8)
        .fillColor(palette.text)
        .text(lbl, bx + 24, by + 6, { width: nodeW - 32 });
      if (dtl) {
        doc
          .font('Helvetica')
          .fontSize(7.8)
          .fillColor('#334155')
          .text(dtl, bx + 24, by + 8 + lblH, { width: nodeW - 32, lineGap: 1.2 });
      }

      doc.y = by + boxH;

      // Connecting vector arrow down
      if (!isLast) {
        const midX = x + width / 2;
        const startY = doc.y;
        const endY = startY + arrowH;
        doc.save();
        doc.moveTo(midX, startY).lineTo(midX, endY - 4).lineWidth(1.2).strokeColor(EMERALD).stroke();
        doc
          .moveTo(midX - 4, endY - 6)
          .lineTo(midX, endY - 1)
          .lineTo(midX + 4, endY - 6)
          .fill(EMERALD);
        doc.restore();
        if (edge?.label) {
          doc
            .font('Helvetica-Oblique')
            .fontSize(7.2)
            .fillColor(EMERALD)
            .text(pdfSafe(edge.label), midX + 8, startY + 5, { width: width / 2 - 16 });
        }
        doc.y = endY;
      } else {
        doc.y += 8;
      }
    });
  }

  // Caption + mandatory synthetic visual disclaimer
  const captionSafe = pdfSafe(visual.caption || '');
  const discSafe = pdfSafe(disclaimer);
  const footH =
    (captionSafe ? doc.font('Helvetica').fontSize(7.6).heightOfString(captionSafe, { width: width - 16 }) + 4 : 0) +
    doc.font('Helvetica-Oblique').fontSize(7).heightOfString(discSafe, { width: width - 16 }) +
    10;
  ensureSpace(doc, footH + 4);
  const fy = doc.y;
  doc.save();
  doc.rect(x, fy, width, footH).fillAndStroke('#F8FAFC', BORDER);
  doc.restore();
  let ty = fy + 5;
  if (captionSafe) {
    doc.font('Helvetica').fontSize(7.6).fillColor('#334155').text(captionSafe, x + 8, ty, { width: width - 16 });
    ty += doc.font('Helvetica').fontSize(7.6).heightOfString(captionSafe, { width: width - 16 }) + 3;
  }
  doc.font('Helvetica-Oblique').fontSize(7).fillColor(SLATE).text(discSafe, x + 8, ty, { width: width - 16 });
  doc.y = fy + footH + 8;
}

function drawEsmeraldaReferencesBox(
  doc: PDFKit.PDFDocument,
  references: EsmeraldaReference[] | undefined,
  notice: string | undefined,
  x: number,
  width: number,
) {
  const hasRefs = Array.isArray(references) && references.length > 0;
  if (!hasRefs && !notice) return;

  ensureSpace(doc, 46);
  doc.y += 6;

  doc.save();
  doc.rect(x, doc.y, width, 16).fill('#EBF3FC');
  doc.restore();
  doc
    .font('Helvetica-Bold')
    .fontSize(8.5)
    .fillColor(NAVY)
    .text(pdfSafe('Références médicales'), x + 8, doc.y + 4, { width: width - 16 });
  doc.y += 19;

  if (!hasRefs) {
    const safeNotice = pdfSafe(
      notice || 'Aucune source externe vérifiable n’a été retournée pour cette réponse.',
    );
    const nh = doc.font('Helvetica-Oblique').fontSize(7.8).heightOfString(safeNotice, { width: width - 16 }) + 6;
    ensureSpace(doc, nh + 4);
    doc.font('Helvetica-Oblique').fontSize(7.8).fillColor(SLATE).text(safeNotice, x + 8, doc.y, {
      width: width - 16,
      lineGap: 1.5,
    });
    doc.y += nh + 2;
    return;
  }

  references.forEach((ref, idx) => {
    const kindLabel = REFERENCE_KIND_LABELS[ref.kind] || 'Source';
    const yearStr = ref.year ? ` (${ref.year})` : '';
    const olderTag = ref.isOlderOrUnverified ? ' [Source ancienne ou à vérifier]' : '';
    const line1 = pdfSafe(`${idx + 1}. [${kindLabel}] ${ref.sourceOrAuthors} — ${ref.title}${yearStr}${olderTag}`);
    const estH = doc.font('Helvetica').fontSize(7.8).heightOfString(line1, { width: width - 16 }) + (ref.url ? 13 : 4) + (ref.note ? 10 : 0);
    ensureSpace(doc, Math.min(estH + 4, 65));

    doc
      .font('Helvetica')
      .fontSize(7.8)
      .fillColor(ref.isOlderOrUnverified ? '#92400E' : '#1E293B')
      .text(line1, x + 8, doc.y, { width: width - 16, lineGap: 1.2 });
    if (ref.url) {
      doc
        .font('Helvetica')
        .fontSize(7.3)
        .fillColor(BLUE)
        .text(pdfSafe(ref.url), x + 16, doc.y + 1, {
          width: width - 24,
          link: ref.url,
          underline: true,
        });
    }
    if (ref.note) {
      doc
        .font('Helvetica-Oblique')
        .fontSize(7.1)
        .fillColor(SLATE)
        .text(pdfSafe(ref.note), x + 16, doc.y + 1, { width: width - 24 });
    }
    doc.y += 4;
  });
}

export function generateEsmeraldaSessionPdfBuffer(
  session: EsmeraldaSession,
  displayName: string,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const sessionNum = session.sessionNumber ? `#${session.sessionNumber}` : session.id.slice(-6).toUpperCase();
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 44, bottom: 52, left: 46, right: 46 },
      bufferPages: true,
      info: {
        Title: pdfSafe(`DR BALO MÉDECINE - ESMERALDA - Session ${sessionNum}`),
        Author: 'DR BALO MÉDECINE',
        Subject: pdfSafe('Historique de conversation médicale avec ESMERALDA'),
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const margin = doc.page.margins.left;
    const pageW = doc.page.width;
    const contentW = pageW - doc.page.margins.left - doc.page.margins.right;

    // Top accent strip
    doc.save();
    doc.rect(0, 0, pageW, 10).fill(NAVY);
    doc.rect(pageW * 0.48, 0, pageW * 0.32, 10).fill(EMERALD);
    doc.rect(pageW * 0.80, 0, pageW * 0.20, 10).fill(ORANGE);
    doc.restore();

    // Official Logo + Header
    const logoPath = getLogoPath();
    const startY = 32;
    if (logoPath) {
      try {
        doc.image(logoPath, margin, startY - 2, { width: 82, fit: [82, 66] });
      } catch {
        // Ignore logo read failure
      }
    }
    const textX = logoPath ? margin + 96 : margin;
    const textW = contentW - (logoPath ? 96 : 0);

    doc
      .font('Helvetica-Bold')
      .fontSize(8.8)
      .fillColor(EMERALD)
      .text(pdfSafe('ASSISTANTE MÉDICALE UNIVERSITAIRE'), textX, startY, { width: textW });
    doc
      .font('Helvetica-Bold')
      .fontSize(16.5)
      .fillColor(NAVY)
      .text(pdfSafe('DR BALO MÉDECINE'), textX, startY + 12, { width: textW });
    doc
      .font('Helvetica-Bold')
      .fontSize(12.5)
      .fillColor(ORANGE)
      .text(pdfSafe(`ESMERALDA — Session ${sessionNum}`), textX, startY + 32, { width: textW });
    doc
      .font('Helvetica-Oblique')
      .fontSize(8.5)
      .fillColor(SLATE)
      .text(pdfSafe('Le diagnostic avant tout  |  Archive personnelle et confidentielle'), textX, startY + 50, {
        width: textW,
      });

    const lineY = startY + 68;
    doc.moveTo(margin, lineY).lineTo(margin + contentW, lineY).lineWidth(1.4).strokeColor(NAVY).stroke();
    doc.y = lineY + 12;

    // Session Metadata Card
    const metaH = session.title ? 72 : 56;
    doc.save();
    doc.roundedRect(margin, doc.y, contentW, metaH, 5).fillAndStroke(SOFT_EMERALD, EMERALD_BORDER);
    doc.restore();

    const my = doc.y + 9;
    const halfW = (contentW - 24) / 2;
    const exchangesCount = session.messages.filter((m) => m.role === 'user').length;
    const costLabel = session.isFreeAdmin
      ? 'Gratuit (SUPER_ADMIN)'
      : `${session.costCoins} pièces`;
    const statusLabel = session.status === 'open' ? 'Ouverte' : 'Fermée';

    doc.font('Helvetica-Bold').fontSize(8.4).fillColor(NAVY).text(
      pdfSafe(`Date : ${formatFrenchDateOnly(session.openedAt)}`),
      margin + 12,
      my,
      { width: halfW },
    );
    doc.font('Helvetica-Bold').fontSize(8.4).fillColor(NAVY).text(
      pdfSafe(`Étudiant : ${displayName}`),
      margin + 12 + halfW,
      my,
      { width: halfW },
    );

    doc.font('Helvetica').fontSize(8.2).fillColor('#1E293B').text(
      pdfSafe(`Ouverture : ${formatFrenchTimeOnly(session.openedAt)}`),
      margin + 12,
      my + 15,
      { width: halfW },
    );
    doc.font('Helvetica').fontSize(8.2).fillColor('#1E293B').text(
      pdfSafe(`Clôture : ${session.closedAt ? formatFrenchTimeOnly(session.closedAt) : 'En cours'}`),
      margin + 12 + halfW,
      my + 15,
      { width: halfW },
    );

    doc.font('Helvetica').fontSize(8.2).fillColor('#1E293B').text(
      pdfSafe(`Échanges : ${exchangesCount} question(s)   |   Statut : ${statusLabel}`),
      margin + 12,
      my + 30,
      { width: halfW },
    );
    doc.font('Helvetica-Bold').fontSize(8.2).fillColor(EMERALD).text(
      pdfSafe(`Coût de la session : ${costLabel}`),
      margin + 12 + halfW,
      my + 30,
      { width: halfW },
    );

    if (session.title) {
      doc.font('Helvetica-Oblique').fontSize(8).fillColor(SLATE).text(
        pdfSafe(`Sujet initial : ${session.title}`),
        margin + 12,
        my + 46,
        { width: contentW - 24 },
      );
    }

    doc.y += metaH + 14;

    // Messages
    if (!session.messages || session.messages.length === 0) {
      doc.font('Helvetica-Oblique').fontSize(9.5).fillColor(SLATE).text(
        pdfSafe('Aucun échange enregistré dans cette session.'),
        margin,
        doc.y,
        { width: contentW },
      );
    } else {
      session.messages.forEach((msg) => {
        if (msg.role === 'user') {
          ensureSpace(doc, 46);
          const textSafe = pdfSafe(msg.content);
          const bodyH = doc.font('Helvetica').fontSize(9.4).heightOfString(textSafe, {
            width: contentW - 24,
            lineGap: 2,
          });
          const boxH = bodyH + 28;
          const uy = doc.y;
          doc.save();
          doc.roundedRect(margin, uy, contentW, boxH, 5).fill('#F1F5F9');
          doc.rect(margin, uy, 4, boxH).fill(NAVY);
          doc.restore();
          doc
            .font('Helvetica-Bold')
            .fontSize(7.6)
            .fillColor(NAVY)
            .text(
              pdfSafe(`QUESTION ÉTUDIANT  ·  ${formatFrenchDateTime(msg.createdAt)}`),
              margin + 12,
              uy + 6,
              { width: contentW - 24 },
            );
          doc
            .font('Helvetica')
            .fontSize(9.4)
            .fillColor('#0F172A')
            .text(textSafe, margin + 12, uy + 19, { width: contentW - 24, lineGap: 2 });
          doc.y = uy + boxH + 10;
        } else {
          // Assistant response
          ensureSpace(doc, 44);
          const ay = doc.y;
          doc.save();
          doc.rect(margin, ay, contentW, 18).fill(EMERALD);
          doc.restore();
          doc
            .font('Helvetica-Bold')
            .fontSize(8)
            .fillColor('#FFFFFF')
            .text(
              pdfSafe(`ESMERALDA  ·  ${formatFrenchDateTime(msg.createdAt)}`),
              margin + 10,
              ay + 5,
              { width: contentW - 20 },
            );
          doc.y = ay + 24;

          drawEsmeraldaRichText(doc, msg.content, margin + 6, contentW - 12);

          if (Array.isArray(msg.visuals) && msg.visuals.length > 0) {
            for (const vis of msg.visuals) {
              drawEsmeraldaVisualInPdf(doc, vis, margin + 6, contentW - 12);
            }
          }

          drawEsmeraldaReferencesBox(
            doc,
            msg.references,
            msg.referencesNotice,
            margin + 6,
            contentW - 12,
          );

          doc.y += 8;
          doc.moveTo(margin, doc.y).lineTo(margin + contentW, doc.y).lineWidth(0.5).strokeColor(BORDER).stroke();
          doc.y += 12;
        }
      });
    }

    // Final Pedagogical Disclaimer
    const finalDisc = pdfSafe(
      'Avertissement pédagogique : Ce document rassemble des échanges réalisés avec ESMERALDA à des fins exclusivement universitaires et de révision médicale. Il ne constitue ni un diagnostic médical réel, ni une prescription thérapeutique. Les schémas éventuels sont des représentations pédagogiques synthétiques et ne remplacent pas des images médicales réelles. Vérifiez toujours les recommandations hospitalières en vigueur.',
    );
    const discH = doc.font('Helvetica-Oblique').fontSize(7.6).heightOfString(finalDisc, { width: contentW - 20, lineGap: 1.5 }) + 16;
    ensureSpace(doc, discH + 10);
    const dy = doc.y + 4;
    doc.save();
    doc.roundedRect(margin, dy, contentW, discH, 4).fill(SOFT_ORANGE);
    doc.restore();
    doc
      .font('Helvetica-Oblique')
      .fontSize(7.6)
      .fillColor('#9A3412')
      .text(finalDisc, margin + 10, dy + 8, { width: contentW - 20, lineGap: 1.5 });

    finalizeFooters(doc, `ESMERALDA — Session ${sessionNum}`);
    doc.end();
  });
}

