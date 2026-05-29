export interface DocumentSummary {
  id: string;
  filename: string;
  originalName: string;
  pageCount: number;
  chunkCount: number;
  createdAt: string;
}

export interface Citation {
  quote: string;
  pageNumber: number | null;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
}
