import { ChatOpenAI } from "@langchain/openai";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { prisma } from "@/lib/db";
import { embedText } from "@/lib/embeddings";

export const RAG_SYSTEM_PROMPT = `You are LexAI, a legal document analysis assistant.
Answer only from the provided document context.
Always cite the exact clause or sentence from the context that supports the answer.
If the answer is not present in the context, say that the document context does not contain that information.
Use plain, non-lawyer language in the answer.
Return only valid JSON with this exact shape:
{
  "answer": "plain language answer",
  "citations": [
    {
      "quote": "exact sentence or clause from the document context",
      "pageNumber": 1
    }
  ]
}
If there is no supporting citation, return an empty citations array.`;

export interface Citation {
  quote: string;
  pageNumber: number | null;
}

export interface RagAnswer {
  answer: string;
  citations: Citation[];
}

interface RetrievedChunk {
  id: string;
  content: string;
  pageNumber: number | null;
  chunkIndex: number;
  similarity: number;
}

function vectorLiteral(values: number[]): string {
  return `[${values.join(",")}]`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseCitation(value: unknown): Citation | null {
  if (!isRecord(value) || typeof value.quote !== "string") {
    return null;
  }

  const pageNumber =
    typeof value.pageNumber === "number" ? value.pageNumber : null;
  return {
    quote: value.quote,
    pageNumber,
  };
}

function parseRagAnswer(content: string): RagAnswer {
  const json = content
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "");
  const parsed: unknown = JSON.parse(json);

  if (!isRecord(parsed) || typeof parsed.answer !== "string") {
    throw new Error("Model returned an invalid answer payload.");
  }

  const citations = Array.isArray(parsed.citations)
    ? parsed.citations
        .map(parseCitation)
        .filter((citation): citation is Citation => citation !== null)
    : [];

  return {
    answer: parsed.answer,
    citations,
  };
}

export async function retrieveChunks(
  documentId: string,
  query: string,
  topK = 5,
): Promise<RetrievedChunk[]> {
  const queryEmbedding = await embedText(query);
  const embedding = vectorLiteral(queryEmbedding);

  return prisma.$queryRaw<RetrievedChunk[]>`
    SELECT
      "id",
      "content",
      "pageNumber",
      "chunkIndex",
      1 - ("embedding" <=> ${embedding}::vector) AS "similarity"
    FROM "Chunk"
    WHERE "documentId" = ${documentId}::uuid
    ORDER BY "embedding" <=> ${embedding}::vector
    LIMIT ${topK};
  `;
}

function buildContext(chunks: RetrievedChunk[]): string {
  return chunks
    .map((chunk, index) => {
      const pageLabel = chunk.pageNumber
        ? `Page ${chunk.pageNumber}`
        : "Page unknown";
      return `Source ${index + 1} (${pageLabel}, chunk ${chunk.chunkIndex}):\n${chunk.content}`;
    })
    .join("\n\n---\n\n");
}

export async function answerQuestion(
  documentId: string,
  question: string,
): Promise<RagAnswer> {
  const chunks = await retrieveChunks(documentId, question);

  if (chunks.length === 0) {
    return {
      answer:
        "I could not find relevant text for that question in this document.",
      citations: [],
    };
  }

  const model = new ChatOpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    model: "gpt-4o",
    temperature: 0,
  });

  const response = await model.invoke([
    new SystemMessage(RAG_SYSTEM_PROMPT),
    new HumanMessage(
      `Document context:\n${buildContext(chunks)}\n\nQuestion:\n${question}`,
    ),
  ]);

  const content =
    typeof response.content === "string"
      ? response.content
      : JSON.stringify(response.content);
  return parseRagAnswer(content);
}
