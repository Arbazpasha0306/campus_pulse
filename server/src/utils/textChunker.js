function normalizePageText(text) {
  return String(text ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function splitParagraphOrSentences(text, maxChars) {
  if (text.length <= maxChars) return [text];

  const paragraphs = text.split(/\n{2,}/);
  const units = [];
  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;
    if (trimmed.length <= maxChars) {
      units.push(trimmed);
      continue;
    }
    const sentences = trimmed.split(/(?<=[.!?])\s+/);
    for (const s of sentences) {
      const st = s.trim();
      if (!st) continue;
      if (st.length <= maxChars) {
        units.push(st);
      } else {
        for (let i = 0; i < st.length; i += maxChars) {
          units.push(st.slice(i, i + maxChars));
        }
      }
    }
  }
  return units;
}

/**
 * Splits page-extracted text into overlapping chunks while preserving pageNumber and chunkIndex.
 *
 * @param {Array<{pageNumber: number, text: string}>} pages
 * @param {{ maxChars?: number, overlapChars?: number }} options
 * @returns {Array<{chunkIndex: number, pageNumber: number, content: string, tokenEstimate: number}>}
 */
export function chunkPages(pages = [], { maxChars = 1400, overlapChars = 220 } = {}) {
  const chunks = [];
  let chunkIndex = 0;

  for (let i = 0; i < pages.length; i += 1) {
    const page = pages[i];
    const pageNumber = Math.max(1, Number.parseInt(page?.pageNumber ?? i + 1, 10) || i + 1);
    const cleaned = normalizePageText(page?.text || '');
    if (!cleaned) continue;

    const units = splitParagraphOrSentences(cleaned, maxChars);
    let current = '';

    for (const unit of units) {
      const candidate = current ? `${current}\n\n${unit}` : unit;
      if (candidate.length <= maxChars) {
        current = candidate;
      } else {
        if (current) {
          chunks.push({
            chunkIndex: chunkIndex++,
            pageNumber,
            content: current,
            tokenEstimate: Math.max(1, Math.ceil(current.length / 4)),
          });
        }
        const tail =
          overlapChars > 0 && current.length > overlapChars
            ? current.slice(-overlapChars).trimStart()
            : '';
        const nextWithOverlap = tail ? `${tail} ${unit}` : unit;
        current =
          nextWithOverlap.length <= maxChars ? nextWithOverlap : unit;
      }
    }

    if (current.trim()) {
      chunks.push({
        chunkIndex: chunkIndex++,
        pageNumber,
        content: current.trim(),
        tokenEstimate: Math.max(1, Math.ceil(current.trim().length / 4)),
      });
    }
  }

  return chunks;
}
