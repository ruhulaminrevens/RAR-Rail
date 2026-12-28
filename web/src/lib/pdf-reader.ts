import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { parseBrTicketText, type ParsedBrTicket } from '../../../shared/pdf-ticket-parser';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

/**
 * Extracts text from an official Bangladesh Railway PDF e-Ticket strictly inside the browser.
 * Zero bytes are uploaded to any server (100% offline & zero cloud PII).
 */
export async function parseBrTicketPdfFile(file: File): Promise<ParsedBrTicket> {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;

  const pageTexts: string[] = [];
  const maxPages = Math.min(pdf.numPages, 3);
  for (let i = 1; i <= maxPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .filter(Boolean);
    pageTexts.push(strings.join(' '));
  }

  return parseBrTicketText(pageTexts.join('\n'));
}
