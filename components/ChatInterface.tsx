"use client";

import { useEffect, useRef, useState } from "react";
import ChatMessage from "@/components/ChatMessage";
import LoadingSpinner from "@/components/LoadingSpinner";
import type { ChatMessage as ChatMessageData, Citation, DocumentSummary } from "@/lib/types";

interface ChatInterfaceProps {
  document: DocumentSummary;
}

interface ChatResponse {
  answer: string;
  citations: Citation[];
}

function SendIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M22 2L11 13" />
      <path d="M22 2l-7 20-4-9-9-4z" />
    </svg>
  );
}

function QuestionIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M9.09 9a3 3 0 1 1 5.83 1c-.56.96-1.92 1.29-2.56 2.19-.23.32-.36.69-.36 1.06" />
      <path d="M12 17h.01" />
      <circle cx="12" cy="12" r="10" />
    </svg>
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCitation(value: unknown): value is Citation {
  if (!isRecord(value)) {
    return false;
  }

  return typeof value.quote === "string" && (typeof value.pageNumber === "number" || value.pageNumber === null);
}

function isChatResponse(value: unknown): value is ChatResponse {
  if (!isRecord(value) || typeof value.answer !== "string" || !Array.isArray(value.citations)) {
    return false;
  }

  return value.citations.every(isCitation);
}

function responseError(value: unknown): string | null {
  if (isRecord(value) && typeof value.error === "string") {
    return value.error;
  }

  return null;
}

export default function ChatInterface({ document }: ChatInterfaceProps) {
  const [messages, setMessages] = useState<ChatMessageData[]>([]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMessages([]);
    setQuestion("");
    setLoading(false);
  }, [document.id]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loading]);

  async function sendQuestion() {
    const trimmedQuestion = question.trim();
    if (!trimmedQuestion || loading) {
      return;
    }

    const userMessage: ChatMessageData = {
      id: crypto.randomUUID(),
      role: "user",
      content: trimmedQuestion
    };

    setMessages((current) => [...current, userMessage]);
    setQuestion("");
    setLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          documentId: document.id,
          question: trimmedQuestion
        })
      });

      const payload: unknown = await response.json();

      if (!response.ok) {
        throw new Error(responseError(payload) ?? "Failed to answer question.");
      }

      if (!isChatResponse(payload)) {
        throw new Error("The server returned an unexpected response.");
      }

      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: payload.answer,
          citations: payload.citations
        }
      ]);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to answer question.";
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: message,
          citations: []
        }
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-white">
      <header className="border-b border-slate-200 px-8 py-5">
        <div className="flex items-start justify-between gap-6">
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold text-brand" title={document.originalName}>
              {document.originalName}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {document.pageCount} {document.pageCount === 1 ? "page" : "pages"} · {document.chunkCount} indexed chunks
            </p>
          </div>
        </div>
      </header>

      <section className="flex-1 overflow-y-auto px-8 py-6">
        {messages.length === 0 ? (
          <div className="flex h-full min-h-[420px] items-center justify-center">
            <div className="text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-lg border border-slate-200 text-brand">
                <QuestionIcon />
              </div>
              <h2 className="mt-4 text-lg font-bold text-brand">Ask anything about this document</h2>
              <p className="mt-2 text-sm text-slate-500">LexAI will answer with supporting clauses from the PDF.</p>
            </div>
          </div>
        ) : (
          <div className="mx-auto flex max-w-5xl flex-col gap-4">
            {messages.map((message) => (
              <ChatMessage key={message.id} message={message} />
            ))}
            {loading ? (
              <div className="flex justify-start">
                <div className="rounded-lg bg-slate-50 px-4 py-3">
                  <LoadingSpinner size="sm" label="Reading relevant clauses" />
                </div>
              </div>
            ) : null}
            <div ref={scrollRef} />
          </div>
        )}
      </section>

      <footer className="border-t border-slate-200 bg-white px-8 py-5">
        <div className="mx-auto flex max-w-5xl gap-3">
          <textarea
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void sendQuestion();
              }
            }}
            placeholder="Ask a question about this document..."
            rows={1}
            className="min-h-11 flex-1 resize-none rounded-lg border border-slate-300 px-4 py-3 text-sm text-brand outline-none transition-colors duration-150 ease-in-out placeholder:text-slate-400 focus:border-brand"
          />
          <button
            type="button"
            onClick={() => void sendQuestion()}
            disabled={loading || !question.trim()}
            aria-label="Send question"
            title="Send question"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-brand text-white transition-colors duration-150 ease-in-out hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <SendIcon />
          </button>
        </div>
      </footer>
    </main>
  );
}
