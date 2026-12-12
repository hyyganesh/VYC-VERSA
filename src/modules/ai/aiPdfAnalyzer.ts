import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { runOfflineImageOcr } from '../documents/documentRepo';
import { analyzeTextOffline } from './aiTextAnalyzer';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

export interface PdfPageAnalysis {
  pageNumber: number;
  text: string;
  isScanned: boolean;
  ocrAttempted: boolean;
}

export interface PdfAnalysisReport {
  fileName: string;
  totalPages: number;
  analyzedPages: number;
  scannedPagesCount: number;
  unreadableScannedCount: number;
  summary: string;
  keyPoints: string[];
  importantTerms: string[];
  pages: PdfPageAnalysis[];
  combinedText: string;
}

export async function analyzePdfDocument(
  file: File,
  options?: {
    maxPages?: number;
    onProgress?: (msg: string) => void;
  }
): Promise<PdfAnalysisReport> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
  const totalPages = pdf.numPages;
  const limit = Math.min(totalPages, options?.maxPages ?? 25);

  const pages: PdfPageAnalysis[] = [];
  let scannedPagesCount = 0;
  let unreadableScannedCount = 0;

  for (let p = 1; p <= limit; p++) {
    options?.onProgress?.(`Reading page ${p} of ${limit}...`);
    const page = await pdf.getPage(p);
    const tc = await page.getTextContent();
    let text = tc.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

    let isScanned = false;
    let ocrAttempted = false;

    if (text.length < 20) {
      isScanned = true;
      scannedPagesCount++;
      ocrAttempted = true;
      try {
        const viewport = page.getViewport({ scale: 1.5 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(viewport.width));
        canvas.height = Math.max(1, Math.round(viewport.height));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          await page.render({ canvas, canvasContext: ctx, viewport }).promise;
          const ocr = await runOfflineImageOcr(canvas);
          if (ocr.supported && ocr.text) {
            text = ocr.text;
          } else {
            unreadableScannedCount++;
          }
        } else {
          unreadableScannedCount++;
        }
      } catch {
        unreadableScannedCount++;
      }
    }

    pages.push({ pageNumber: p, text, isScanned, ocrAttempted });
  }

  const combinedText = pages
    .filter((p) => p.text.length > 0)
    .map((p) => `[Page ${p.pageNumber}]\n${p.text}`)
    .join('\n\n');

  const analysis = analyzeTextOffline(combinedText || '');
  const termCounts = new Map<string, number>();
  for (const w of combinedText.match(/\b[A-Z][a-zA-Z]{3,}\b/g) || []) {
    termCounts.set(w, (termCounts.get(w) ?? 0) + 1);
  }
  const importantTerms = Array.from(termCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([term]) => term);

  return {
    fileName: file.name,
    totalPages,
    analyzedPages: limit,
    scannedPagesCount,
    unreadableScannedCount,
    summary:
      combinedText.trim().length > 0
        ? analysis.summary
        : 'No extractable text found. Scanned image-only pages require on-device OCR support.',
    keyPoints: analysis.keyPoints,
    importantTerms,
    pages,
    combinedText,
  };
}
