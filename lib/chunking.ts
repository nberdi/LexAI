export interface TextChunk {
  content: string;
  chunkIndex: number;
  pageNumber: number | null;
}

const TARGET_TOKENS = 500;
const OVERLAP_TOKENS = 50;
const WORDS_PER_TOKEN_ESTIMATE = 0.75;

function normalizeText(text: string): string {
  return text
    .replace(/\r/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function tokenToWordCount(tokens: number): number {
  return Math.max(1, Math.round(tokens / WORDS_PER_TOKEN_ESTIMATE));
}

function estimatePageNumber(chunkStartWord: number, totalWords: number, pageCount: number): number | null {
  if (pageCount <= 0 || totalWords <= 0) {
    return null;
  }

  const page = Math.floor((chunkStartWord / totalWords) * pageCount) + 1;
  return Math.min(Math.max(page, 1), pageCount);
}

export function chunkText(text: string, pageCount: number): TextChunk[] {
  const normalized = normalizeText(text);
  if (!normalized) {
    return [];
  }

  const words = normalized.split(/\s+/);
  const chunkWordCount = tokenToWordCount(TARGET_TOKENS);
  const overlapWordCount = tokenToWordCount(OVERLAP_TOKENS);
  const step = Math.max(1, chunkWordCount - overlapWordCount);
  const chunks: TextChunk[] = [];

  for (let start = 0; start < words.length; start += step) {
    const end = Math.min(start + chunkWordCount, words.length);
    const content = words.slice(start, end).join(" ").trim();

    if (content) {
      chunks.push({
        content,
        chunkIndex: chunks.length,
        pageNumber: estimatePageNumber(start, words.length, pageCount)
      });
    }

    if (end === words.length) {
      break;
    }
  }

  return chunks;
}
