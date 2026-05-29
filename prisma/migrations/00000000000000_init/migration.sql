CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE "Document" (
  "id" UUID NOT NULL,
  "filename" TEXT NOT NULL,
  "originalName" TEXT NOT NULL,
  "pageCount" INTEGER NOT NULL,
  "chunkCount" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Document_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Chunk" (
  "id" UUID NOT NULL,
  "documentId" UUID NOT NULL,
  "content" TEXT NOT NULL,
  "embedding" vector(1536) NOT NULL,
  "chunkIndex" INTEGER NOT NULL,
  "pageNumber" INTEGER,
  CONSTRAINT "Chunk_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Chunk_documentId_idx" ON "Chunk"("documentId");

ALTER TABLE "Chunk"
  ADD CONSTRAINT "Chunk_documentId_fkey"
  FOREIGN KEY ("documentId")
  REFERENCES "Document"("id")
  ON DELETE CASCADE
  ON UPDATE CASCADE;
