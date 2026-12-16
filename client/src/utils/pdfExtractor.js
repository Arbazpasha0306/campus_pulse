import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

/**
 * Extracts text page-by-page from a .pdf, .txt, or .md File in the browser.
 *
 * @param {File} file
 * @param {(progress: { currentPage: number, totalPages: number }) => void} onProgress
 * @returns {Promise<{ fileName: string, pages: Array<{ pageNumber: number, text: string }>, totalPages: number }>}
 */
export async function extractPagesFromFile(file, onProgress) {
  if (!file) {
    throw new Error('No file selected');
  }

  const lower = file.name.toLowerCase();
  if (lower.endsWith('.txt') || lower.endsWith('.md')) {
    const raw = (await file.text()).trim();
    onProgress?.({ currentPage: 1, totalPages: 1 });
    return {
      fileName: file.name,
      totalPages: 1,
      pages: raw ? [{ pageNumber: 1, text: raw }] : [],
    };
  }

  if (!lower.endsWith('.pdf') && file.type !== 'application/pdf') {
    throw new Error('Unsupported file type. Upload a .pdf, .txt, or .md file.');
  }

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;
  const totalPages = pdf.numPages;
  const pages = [];

  for (let pageNumber = 1; pageNumber <= totalPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const textContent = await page.getTextContent();
    const text = (textContent.items || [])
      .map((item) => item.str || '')
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (text) {
      pages.push({ pageNumber, text });
    }
    onProgress?.({ currentPage: pageNumber, totalPages });
  }

  return {
    fileName: file.name,
    totalPages,
    pages,
  };
}
