import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { answerQuestion } from "@/lib/rag";
import { rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CHAT_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;

interface ChatRequestBody {
  documentId: string;
  question: string;
}

function isChatRequestBody(value: unknown): value is ChatRequestBody {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const record = value as Record<string, unknown>;
  return typeof record.documentId === "string" && typeof record.question === "string";
}

export async function POST(request: Request) {
  try {
    const rateLimitResponse = rateLimit(request, {
      namespace: "chat:question",
      limit: 30,
      windowMs: CHAT_RATE_LIMIT_WINDOW_MS
    });

    if (rateLimitResponse) {
      return rateLimitResponse;
    }

    const body: unknown = await request.json();

    if (!isChatRequestBody(body)) {
      return NextResponse.json({ error: "Request must include documentId and question." }, { status: 400 });
    }

    const question = body.question.trim();
    if (!question) {
      return NextResponse.json({ error: "Question cannot be empty." }, { status: 400 });
    }

    const document = await prisma.document.findUnique({
      where: {
        id: body.documentId
      },
      select: {
        id: true
      }
    });

    if (!document) {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }

    const result = await answerQuestion(body.documentId, question);
    return NextResponse.json(result);
  } catch (error) {
    console.error("Failed to answer question:", error);
    return NextResponse.json({ error: "Failed to answer question." }, { status: 500 });
  }
}
