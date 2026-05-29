import { NextResponse } from "next/server";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/db";
import { rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UPLOAD_DIR = path.join(process.cwd(), "uploads");
const DELETE_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;

interface RouteContext {
  params: {
    id: string;
  };
}

export async function DELETE(request: Request, { params }: RouteContext) {
  try {
    const rateLimitResponse = rateLimit(request, {
      namespace: "documents:delete",
      limit: 20,
      windowMs: DELETE_RATE_LIMIT_WINDOW_MS
    });

    if (rateLimitResponse) {
      return rateLimitResponse;
    }

    const document = await prisma.document.findUnique({
      where: {
        id: params.id
      }
    });

    if (!document) {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }

    await prisma.document.delete({
      where: {
        id: params.id
      }
    });

    await unlink(path.join(UPLOAD_DIR, document.filename)).catch(() => undefined);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete document:", error);
    return NextResponse.json({ error: "Failed to delete document." }, { status: 500 });
  }
}
