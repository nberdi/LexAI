import { describe, expect, it } from "vitest";
import { chunkText } from "@/lib/chunking";

function words(count: number): string {
  return Array.from({ length: count }, (_, index) => `word${index}`).join(" ");
}

describe("chunkText", () => {
  it("returns no chunks for empty text", () => {
    expect(chunkText("", 3)).toEqual([]);
  });

  it("returns no chunks for whitespace-only text", () => {
    expect(chunkText(" \n\t \r\n ", 3)).toEqual([]);
  });

  it("normalizes whitespace and creates a single chunk for short text", () => {
    expect(chunkText("  Alpha\t beta\r\n\n\n gamma  ", 2)).toEqual([
      {
        content: "Alpha beta gamma",
        chunkIndex: 0,
        pageNumber: 1,
      },
    ]);
  });

  it("assigns null page numbers when the page count is not positive", () => {
    const [chunk] = chunkText("One two three", 0);

    expect(chunk?.pageNumber).toBeNull();
  });

  it("creates overlapping chunks for long text", () => {
    const chunks = chunkText(words(700), 2);

    expect(chunks).toHaveLength(2);
    expect(chunks[0]?.chunkIndex).toBe(0);
    expect(chunks[1]?.chunkIndex).toBe(1);
    expect(chunks[0]?.content.split(" ")).toHaveLength(667);
    expect(chunks[1]?.content.split(" ")).toHaveLength(100);
    expect(chunks[0]?.content.split(" ").slice(-67)).toEqual(
      chunks[1]?.content.split(" ").slice(0, 67),
    );
  });

  it("estimates later page numbers for chunks that start later in the document", () => {
    const chunks = chunkText(words(1_300), 4);

    expect(chunks.map((chunk) => chunk.pageNumber)).toEqual([1, 2, 4]);
  });
});
