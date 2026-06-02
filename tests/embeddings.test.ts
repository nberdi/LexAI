import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  embedDocuments: vi.fn(),
  embedQuery: vi.fn(),
  OpenAIEmbeddings: vi.fn(function OpenAIEmbeddings(config: unknown) {
    return {
      config,
      embedDocuments: mocks.embedDocuments,
      embedQuery: mocks.embedQuery,
    };
  }),
}));

vi.mock("@langchain/openai", () => ({
  OpenAIEmbeddings: mocks.OpenAIEmbeddings,
}));

import { embedText, embedTexts } from "@/lib/embeddings";

describe("embedding pipeline", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.OPENAI_API_KEY;
  });

  it("throws when embedding text without an OpenAI API key", async () => {
    await expect(embedText("hello")).rejects.toThrow(
      "OPENAI_API_KEY is not configured.",
    );
    expect(mocks.OpenAIEmbeddings).not.toHaveBeenCalled();
  });

  it("embeds a single query with the configured model", async () => {
    process.env.OPENAI_API_KEY = "test-key";
    mocks.embedQuery.mockResolvedValue([0.1, 0.2, 0.3]);

    await expect(embedText("contract clause")).resolves.toEqual([
      0.1, 0.2, 0.3,
    ]);
    expect(mocks.OpenAIEmbeddings).toHaveBeenCalledWith({
      apiKey: "test-key",
      model: "text-embedding-3-small",
    });
    expect(mocks.embedQuery).toHaveBeenCalledWith("contract clause");
  });

  it("does not create an embedding client for an empty batch", async () => {
    await expect(embedTexts([])).resolves.toEqual([]);
    expect(mocks.OpenAIEmbeddings).not.toHaveBeenCalled();
  });

  it("embeds a batch of document chunks", async () => {
    process.env.OPENAI_API_KEY = "test-key";
    mocks.embedDocuments.mockResolvedValue([
      [0.1, 0.2],
      [0.3, 0.4],
    ]);

    await expect(embedTexts(["chunk one", "chunk two"])).resolves.toEqual([
      [0.1, 0.2],
      [0.3, 0.4],
    ]);
    expect(mocks.embedDocuments).toHaveBeenCalledWith([
      "chunk one",
      "chunk two",
    ]);
  });
});
