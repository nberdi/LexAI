import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  ChatOpenAI: vi.fn(function ChatOpenAI() {
    return {
      invoke: mocks.chatInvoke,
    };
  }),
  chatInvoke: vi.fn(),
  embedText: vi.fn(),
  queryRaw: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    $queryRaw: mocks.queryRaw,
  },
}));

vi.mock("@/lib/embeddings", () => ({
  embedText: mocks.embedText,
}));

vi.mock("@langchain/openai", () => ({
  ChatOpenAI: mocks.ChatOpenAI,
}));

import { answerQuestion, retrieveChunks } from "@/lib/rag";

describe("retrieveChunks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("embeds the query and runs a vector similarity query", async () => {
    const rows = [
      {
        id: "chunk-1",
        content: "The lease starts on June 1.",
        pageNumber: 2,
        chunkIndex: 4,
        similarity: 0.92,
      },
    ];
    mocks.embedText.mockResolvedValue([0.25, -0.5, 1]);
    mocks.queryRaw.mockResolvedValue(rows);

    await expect(
      retrieveChunks(
        "00000000-0000-0000-0000-000000000001",
        "When does it start?",
        3,
      ),
    ).resolves.toBe(rows);

    expect(mocks.embedText).toHaveBeenCalledWith("When does it start?");
    expect(mocks.queryRaw).toHaveBeenCalledTimes(1);
    const [sql, selectEmbedding, documentId, orderEmbedding, limit] =
      mocks.queryRaw.mock.calls[0] ?? [];
    expect(sql.join(" ")).toContain("ORDER BY");
    expect(selectEmbedding).toBe("[0.25,-0.5,1]");
    expect(orderEmbedding).toBe("[0.25,-0.5,1]");
    expect(documentId).toBe("00000000-0000-0000-0000-000000000001");
    expect(limit).toBe(3);
  });
});

describe("answerQuestion", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.OPENAI_API_KEY = "test-key";
  });

  it("returns a fallback answer when retrieval finds no chunks", async () => {
    mocks.embedText.mockResolvedValue([0.1, 0.2]);
    mocks.queryRaw.mockResolvedValue([]);

    await expect(
      answerQuestion(
        "00000000-0000-0000-0000-000000000001",
        "What is the rent?",
      ),
    ).resolves.toEqual({
      answer:
        "I could not find relevant text for that question in this document.",
      citations: [],
    });
    expect(mocks.ChatOpenAI).not.toHaveBeenCalled();
  });

  it("builds document context, invokes the model, and parses fenced JSON", async () => {
    mocks.embedText.mockResolvedValue([0.1, 0.2]);
    mocks.queryRaw.mockResolvedValue([
      {
        id: "chunk-1",
        content: "Rent is due on the first day of each month.",
        pageNumber: 5,
        chunkIndex: 2,
        similarity: 0.89,
      },
    ]);
    mocks.chatInvoke.mockResolvedValue({
      content: `\`\`\`json
{
  "answer": "Rent is due on the first day of each month.",
  "citations": [{ "quote": "Rent is due on the first day of each month.", "pageNumber": 5 }]
}
\`\`\``,
    });

    await expect(
      answerQuestion(
        "00000000-0000-0000-0000-000000000001",
        "When is rent due?",
      ),
    ).resolves.toEqual({
      answer: "Rent is due on the first day of each month.",
      citations: [
        { quote: "Rent is due on the first day of each month.", pageNumber: 5 },
      ],
    });

    expect(mocks.ChatOpenAI).toHaveBeenCalledWith({
      apiKey: "test-key",
      model: "gpt-4o",
      temperature: 0,
    });
    const [messages] = mocks.chatInvoke.mock.calls[0] ?? [];
    expect(messages[1].content).toContain("Source 1 (Page 5, chunk 2)");
    expect(messages[1].content).toContain("Question:\nWhen is rent due?");
  });

  it("filters malformed citations out of model responses", async () => {
    mocks.embedText.mockResolvedValue([0.1, 0.2]);
    mocks.queryRaw.mockResolvedValue([
      {
        id: "chunk-1",
        content: "The tenant must maintain insurance.",
        pageNumber: null,
        chunkIndex: 0,
        similarity: 0.8,
      },
    ]);
    mocks.chatInvoke.mockResolvedValue({
      content: JSON.stringify({
        answer: "The tenant must maintain insurance.",
        citations: [
          { quote: "The tenant must maintain insurance.", pageNumber: 1 },
          { pageNumber: 2 },
          "bad citation",
        ],
      }),
    });

    await expect(
      answerQuestion(
        "00000000-0000-0000-0000-000000000001",
        "Any insurance requirement?",
      ),
    ).resolves.toEqual({
      answer: "The tenant must maintain insurance.",
      citations: [
        { quote: "The tenant must maintain insurance.", pageNumber: 1 },
      ],
    });
  });
});
