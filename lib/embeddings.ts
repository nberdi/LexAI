import { OpenAIEmbeddings } from "@langchain/openai";

const EMBEDDING_MODEL = "text-embedding-3-small";

function getApiKey(): string {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured.");
  }

  return apiKey;
}

function createEmbeddingClient(): OpenAIEmbeddings {
  return new OpenAIEmbeddings({
    apiKey: getApiKey(),
    model: EMBEDDING_MODEL
  });
}

export async function embedText(text: string): Promise<number[]> {
  const embeddings = createEmbeddingClient();
  return embeddings.embedQuery(text);
}

export async function embedTexts(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) {
    return [];
  }

  const embeddings = createEmbeddingClient();
  return embeddings.embedDocuments(texts);
}
