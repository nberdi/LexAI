"use client";

import { useEffect, useMemo, useState } from "react";
import ChatInterface from "@/components/ChatInterface";
import Sidebar from "@/components/Sidebar";
import UploadZone from "@/components/UploadZone";
import type { DocumentSummary } from "@/lib/types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isDocumentSummary(value: unknown): value is DocumentSummary {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.id === "string" &&
    typeof value.filename === "string" &&
    typeof value.originalName === "string" &&
    typeof value.pageCount === "number" &&
    typeof value.chunkCount === "number" &&
    typeof value.createdAt === "string"
  );
}

function documentsFromPayload(value: unknown): DocumentSummary[] {
  if (!isRecord(value) || !Array.isArray(value.documents)) {
    return [];
  }

  return value.documents.filter(isDocumentSummary);
}

export default function HomePage() {
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [selectedDocumentId, setSelectedDocumentId] = useState<string | null>(null);
  const [loadingDocuments, setLoadingDocuments] = useState(true);
  const [deletingDocumentId, setDeletingDocumentId] = useState<string | null>(null);

  const selectedDocument = useMemo(
    () => documents.find((document) => document.id === selectedDocumentId) ?? null,
    [documents, selectedDocumentId]
  );

  useEffect(() => {
    let active = true;

    async function fetchDocuments() {
      setLoadingDocuments(true);
      try {
        const response = await fetch("/api/documents");
        const payload: unknown = await response.json();
        if (!active) {
          return;
        }

        const fetchedDocuments = documentsFromPayload(payload);
        setDocuments(fetchedDocuments);
        setSelectedDocumentId((current) => current ?? fetchedDocuments[0]?.id ?? null);
      } catch {
        if (active) {
          setDocuments([]);
        }
      } finally {
        if (active) {
          setLoadingDocuments(false);
        }
      }
    }

    void fetchDocuments();

    return () => {
      active = false;
    };
  }, []);

  function handleUploadComplete(document: DocumentSummary) {
    setDocuments((current) => {
      const withoutUploaded = current.filter((item) => item.id !== document.id);
      return [document, ...withoutUploaded];
    });
    setSelectedDocumentId(document.id);
  }

  async function handleDeleteDocument(documentId: string) {
    setDeletingDocumentId(documentId);
    try {
      const response = await fetch(`/api/documents/${documentId}`, {
        method: "DELETE"
      });

      if (!response.ok) {
        return;
      }

      setDocuments((current) => {
        const nextDocuments = current.filter((document) => document.id !== documentId);
        setSelectedDocumentId((currentSelected) => {
          if (currentSelected !== documentId) {
            return currentSelected;
          }

          return nextDocuments[0]?.id ?? null;
        });
        return nextDocuments;
      });
    } finally {
      setDeletingDocumentId(null);
    }
  }

  return (
    <div className="flex h-screen min-w-[1024px] flex-col bg-white">
      <nav className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6">
        <div className="text-lg font-bold tracking-normal text-brand">LexAI</div>
        <div className="text-sm font-medium text-slate-500">Understand what you sign</div>
      </nav>
      <div className="flex min-h-0 flex-1">
        <Sidebar
          documents={documents}
          selectedDocumentId={selectedDocumentId}
          loading={loadingDocuments}
          deletingDocumentId={deletingDocumentId}
          onSelectDocument={setSelectedDocumentId}
          onDeleteDocument={(documentId) => void handleDeleteDocument(documentId)}
          onUploadClick={() => setSelectedDocumentId(null)}
        />
        {selectedDocument ? (
          <ChatInterface document={selectedDocument} />
        ) : (
          <UploadZone onUploadComplete={handleUploadComplete} />
        )}
      </div>
    </div>
  );
}
