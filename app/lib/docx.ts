/**
 * DOCX generation for bilingual translation output.
 * Produces a downloadable Word document with EN/KO paragraph pairs
 * using the `docx` library. Runs client-side to avoid server memory pressure.
 */

import { Document, Packer, Paragraph, TextRun, AlignmentType } from 'docx';
import type { TranslationPair } from './types';

/**
 * Generates a DOCX blob containing bilingual paragraph pairs.
 * Each pair renders as: original English → Korean translation (with extra spacing).
 */
export async function generateTranslationDocx(pairs: TranslationPair[]): Promise<Blob> {
  const doc = new Document({
    sections: [{
      children: pairs.flatMap((pair) => [
        new Paragraph({
          children: [new TextRun({ text: pair.en, size: 22 })],
          alignment: AlignmentType.LEFT,
          spacing: { after: 120 },
        }),
        new Paragraph({
          children: [new TextRun({ text: pair.ko, size: 22 })],
          alignment: AlignmentType.LEFT,
          spacing: { after: 360 },
        }),
      ]),
    }],
  });

  return Packer.toBlob(doc);
}
