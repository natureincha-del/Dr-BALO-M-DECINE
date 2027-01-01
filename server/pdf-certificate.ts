import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import { MeritCertificate } from '../src/types.ts';

const NAVY = '#0A2351';
const BLUE = '#1557B0';
const ORANGE = '#F96A1B';
const GOLD = '#B45309';
const SLATE = '#475569';
const SOFT_BLUE = '#EBF3FC';

function pdfSafe(text: string | undefined | null): string {
  if (!text) return '';
  return String(text)
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/→/g, '->')
    .replace(/—/g, '-')
    .replace(/–/g, '-')
    .replace(/…/g, '...')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/œ/g, 'oe')
    .replace(/Œ/g, 'OE');
}

function getLogoPath(): string | null {
  const p = path.resolve(process.cwd(), 'public/assets/aistudio/IMG-20261230-WA7106_0fe32c17.jpg');
  return fs.existsSync(p) ? p : null;
}

export function generateCertificatePdfBuffer(cert: MeritCertificate): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margins: { top: 36, bottom: 36, left: 48, right: 48 },
      info: {
        Title: pdfSafe(`Certificat de Mérite - ${cert.studentName}`),
        Author: 'DR BALO MÉDECINE',
        Subject: pdfSafe(`Semestre ${cert.semesterId} - ${cert.verificationCode}`),
      },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const W = doc.page.width;
    const H = doc.page.height;

    // Soft porcelain background + double ornamental frame
    doc.rect(0, 0, W, H).fill('#F4F8FE');
    doc.rect(20, 20, W - 40, H - 40).lineWidth(3).strokeColor(NAVY).stroke();
    doc.rect(29, 29, W - 58, H - 58).lineWidth(1).strokeColor(ORANGE).stroke();

    // Top accent bar inside border
    doc.rect(29, 29, (W - 58) * 0.7, 8).fill(NAVY);
    doc.rect(29 + (W - 58) * 0.7, 29, (W - 58) * 0.3, 8).fill(ORANGE);

    const logoPath = getLogoPath();
    if (logoPath) {
      try {
        doc.image(logoPath, W / 2 - 48, 52, { width: 96, fit: [96, 70] });
      } catch {
        // Ignore decode failure
      }
    }

    doc
      .font('Helvetica-Bold')
      .fontSize(11)
      .fillColor(ORANGE)
      .text(pdfSafe('PLATEFORME UNIVERSITAIRE D’EXCELLENCE MÉDICALE'), 48, 126, {
        width: W - 96,
        align: 'center',
      });

    doc
      .font('Helvetica-Bold')
      .fontSize(34)
      .fillColor(NAVY)
      .text(pdfSafe('CERTIFICAT DE MÉRITE'), 48, 146, {
        width: W - 96,
        align: 'center',
      });

    doc
      .font('Helvetica-Oblique')
      .fontSize(13)
      .fillColor(SLATE)
      .text(pdfSafe('Décerné officiellement par DR BALO MÉDECINE à'), 48, 194, {
        width: W - 96,
        align: 'center',
      });

    doc
      .font('Helvetica-Bold')
      .fontSize(28)
      .fillColor(BLUE)
      .text(pdfSafe(cert.studentName.toUpperCase()), 48, 222, {
        width: W - 96,
        align: 'center',
      });

    const semLabel = cert.semesterId === 'S1' ? 'Semestre 1 (S1)' : 'Semestre 2 (S2)';
    doc
      .font('Helvetica')
      .fontSize(12.5)
      .fillColor('#1E293B')
      .text(
        pdfSafe(
          `Pour avoir brillamment réussi les 4 épreuves indépendantes de l’examen blanc du ${semLabel} avec la note moyenne de`,
        ),
        78,
        266,
        { width: W - 156, align: 'center', lineGap: 3 },
      );

    // Score & Mention Badge
    const boxW = 300;
    const boxX = W / 2 - boxW / 2;
    doc.roundedRect(boxX, 300, boxW, 56, 8).fill(NAVY);
    doc
      .font('Helvetica-Bold')
      .fontSize(24)
      .fillColor('#FFFFFF')
      .text(pdfSafe(`${cert.scoreOn20} / 20`), boxX, 309, { width: boxW, align: 'center' });
    doc
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .fillColor('#FDE68A')
      .text(pdfSafe(`MENTION : ${cert.mention.toUpperCase()}`), boxX, 336, {
        width: boxW,
        align: 'center',
      });

    // Breakdown of the 4 specialties
    const cols = cert.specialtyScores.length || 4;
    const tableW = W - 140;
    const colW = tableW / cols;
    const startX = 70;
    const startY = 376;

    doc.roundedRect(startX, startY, tableW, 48, 6).fill(SOFT_BLUE);
    cert.specialtyScores.forEach((sc, idx) => {
      const cx = startX + idx * colW;
      doc
        .font('Helvetica-Bold')
        .fontSize(9)
        .fillColor(NAVY)
        .text(pdfSafe(sc.specialtyNameFr), cx + 6, startY + 9, {
          width: colW - 12,
          align: 'center',
        });
      doc
        .font('Helvetica-Bold')
        .fontSize(13)
        .fillColor(ORANGE)
        .text(pdfSafe(`${sc.scoreOn20} / 20`), cx + 6, startY + 25, {
          width: colW - 12,
          align: 'center',
        });
    });

    // Footer: Date, Verification Code, Signature
    const dateStr = new Date(cert.issuedAt).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });

    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor(SLATE)
      .text(pdfSafe(`Délivré le ${dateStr}`), 68, 464, { width: 230 });
    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor(GOLD)
      .text(pdfSafe(`Identifiant unique de vérification : ${cert.verificationCode}`), 68, 482, {
        width: 340,
      });
    doc
      .font('Helvetica')
      .fontSize(8.2)
      .fillColor(SLATE)
      .text(pdfSafe('Vérifiable sur la plateforme officielle DR BALO MÉDECINE'), 68, 498, {
        width: 340,
      });

    // Right signature
    doc.moveTo(W - 290, 488).lineTo(W - 68, 488).lineWidth(1).strokeColor(NAVY).stroke();
    doc
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .fillColor(NAVY)
      .text(pdfSafe('Mathieu DOVONOU'), W - 290, 494, { width: 222, align: 'center' });
    doc
      .font('Helvetica-Oblique')
      .fontSize(9)
      .fillColor(SLATE)
      .text(pdfSafe('Fondateur — DR BALO MÉDECINE'), W - 290, 508, { width: 222, align: 'center' });

    doc.end();
  });
}
