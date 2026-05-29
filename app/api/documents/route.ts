import { NextResponse } from "next/server";
import formidable, { type File as FormidableFile, type Files } from "formidable";
import { randomUUID } from "node:crypto";
import type { IncomingMessage } from "node:http";
import { copyFile, mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import type { ReadableStream as NodeReadableStream } from "node:stream/web";
import pdfParse from "pdf-parse";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { chunkText, type TextChunk } from "@/lib/chunking";
import { embedTexts } from "@/lib/embeddings";
import { rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const UPLOAD_DIR = path.join(process.cwd(), "uploads");
const UPLOAD_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;

interface DocumentResponse {
  id: string;
  filename: string;
  originalName: string;
  pageCount: number;
  chunkCount: number;
  createdAt: string;
}

interface ParsedUpload {
  file: FormidableFile;
}

function toDocumentResponse(document: {
  id: string;
  filename: string;
  originalName: string;
  pageCount: number;
  chunkCount: number;
  createdAt: Date;
}): DocumentResponse {
  return {
    id: document.id,
    filename: document.filename,
    originalName: document.originalName,
    pageCount: document.pageCount,
    chunkCount: document.chunkCount,
    createdAt: document.createdAt.toISOString()
  };
}

function sanitizeFilename(filename: string): string {
  return filename.replace(/[^a-zA-Z0-9._-]/g, "_");
}

function firstUploadedFile(files: Files): FormidableFile | null {
  const file = files.file;

  if (Array.isArray(file)) {
    return file[0] ?? null;
  }

  return file ?? null;
}

function incomingFromRequest(request: Request): IncomingMessage {
  if (!request.body) {
    throw new Error("Request body is empty.");
  }

  const stream = Readable.fromWeb(request.body as unknown as NodeReadableStream<Uint8Array>);
  return Object.assign(stream, {
    headers: Object.fromEntries(request.headers.entries()),
    method: request.method,
    url: request.url
  }) as unknown as IncomingMessage;
}

async function parseMultipartUpload(request: Request): Promise<ParsedUpload> {
  await mkdir(UPLOAD_DIR, { recursive: true });

  const form = formidable({
    maxFileSize: MAX_FILE_SIZE_BYTES,
    multiples: false,
    uploadDir: UPLOAD_DIR,
    keepExtensions: true
  });

  const incoming = incomingFromRequest(request);

  return new Promise((resolve, reject) => {
    form.parse(incoming, (error, _fields, files) => {
      if (error) {
        reject(error);
        return;
      }

      const file = firstUploadedFile(files);
      if (!file) {
        reject(new Error("No PDF file was uploaded."));
        return;
      }

      resolve({ file });
    });
  });
}

function validatePdf(file: FormidableFile): string {
  const originalName = file.originalFilename ?? "document.pdf";
  const hasPdfExtension = originalName.toLowerCase().endsWith(".pdf");
  const hasPdfMime = file.mimetype === "application/pdf" || file.mimetype === "application/octet-stream";

  if (!hasPdfExtension || !hasPdfMime) {
    throw new Error("Only PDF files are supported.");
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error("PDF files must be 10MB or smaller.");
  }

  return originalName;
}

async function insertChunks(
  tx: Prisma.TransactionClient,
  documentId: string,
  chunks: TextChunk[],
  embeddings: number[][]
): Promise<void> {
  for (let index = 0; index < chunks.length; index += 1) {
    const chunk = chunks[index];
    const embedding = embeddings[index];

    if (!chunk || !embedding) {
      throw new Error("Chunk and embedding counts do not match.");
    }

    const embeddingLiteral = `[${embedding.join(",")}]`;

    await tx.$executeRaw`
      INSERT INTO "Chunk" ("id", "documentId", "content", "embedding", "chunkIndex", "pageNumber")
      VALUES (
        ${randomUUID()}::uuid,
        ${documentId}::uuid,
        ${chunk.content},
        ${embeddingLiteral}::vector,
        ${chunk.chunkIndex},
        ${chunk.pageNumber}
      );
    `;
  }
}

export async function GET() {
  try {
    const documents = await prisma.document.findMany({
      orderBy: {
        createdAt: "desc"
      }
    });

    return NextResponse.json({
      documents: documents.map(toDocumentResponse)
    });
  } catch (error) {
    console.error("Failed to fetch documents:", error);
    return NextResponse.json({ error: "Failed to fetch documents." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const rateLimitResponse = rateLimit(request, {
      namespace: "documents:upload",
      limit: 10,
      windowMs: UPLOAD_RATE_LIMIT_WINDOW_MS
    });

    if (rateLimitResponse) {
      return rateLimitResponse;
    }

    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.includes("multipart/form-data")) {
      return NextResponse.json({ error: "Upload must use multipart/form-data." }, { status: 415 });
    }

    const { file } = await parseMultipartUpload(request);
    const originalName = validatePdf(file);
    const savedFilename = `${randomUUID()}-${sanitizeFilename(originalName)}`;
    const savedPath = path.join(UPLOAD_DIR, savedFilename);

    await copyFile(file.filepath, savedPath);

    const buffer = await readFile(savedPath);
    const parsedPdf = await pdfParse(buffer);
    const pageCount = parsedPdf.numpages ?? 0;
    const chunks = chunkText(parsedPdf.text, pageCount);

    if (chunks.length === 0) {
      return NextResponse.json({ error: "No readable text was found in this PDF." }, { status: 422 });
    }

    const embeddings = await embedTexts(chunks.map((chunk) => chunk.content));

    const document = await prisma.$transaction(async (tx) => {
      const createdDocument = await tx.document.create({
        data: {
          filename: savedFilename,
          originalName,
          pageCount,
          chunkCount: chunks.length
        }
      });

      await insertChunks(tx, createdDocument.id, chunks, embeddings);
      return createdDocument;
    });

    return NextResponse.json({ document: toDocumentResponse(document) }, { status: 201 });
  } catch (error) {
    console.error("Failed to upload document:", error);
    const message = error instanceof Error ? error.message : "Failed to upload document.";
    const status = message.includes("Only PDF") || message.includes("10MB") || message.includes("No PDF") ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
