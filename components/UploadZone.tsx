"use client";

import { useRef, useState } from "react";
import LoadingSpinner from "@/components/LoadingSpinner";
import type { DocumentSummary } from "@/lib/types";

interface UploadZoneProps {
  onUploadComplete: (document: DocumentSummary) => void;
}

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

function UploadCloudIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M16 16l-4-4-4 4" />
      <path d="M12 12v9" />
      <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" />
      <path d="M16 16l-4-4-4 4" />
    </svg>
  );
}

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

function errorFromResponse(value: unknown): string | null {
  if (isRecord(value) && typeof value.error === "string") {
    return value.error;
  }

  return null;
}

export default function UploadZone({ onUploadComplete }: UploadZoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  function validateFile(file: File): string | null {
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      return "Only PDF files are supported.";
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return "PDF files must be 10MB or smaller.";
    }

    return null;
  }

  function uploadFile(file: File) {
    const validationError = validateFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/documents");
    setUploading(true);
    setError(null);
    setProgress(0);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        setProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      setUploading(false);
      let parsed: unknown = {};

      try {
        parsed = JSON.parse(xhr.responseText || "{}");
      } catch {
        setError("The server returned an unreadable response.");
        return;
      }

      if (xhr.status < 200 || xhr.status >= 300) {
        setError(errorFromResponse(parsed) ?? "Upload failed.");
        return;
      }

      if (isRecord(parsed) && isDocumentSummary(parsed.document)) {
        setProgress(100);
        onUploadComplete(parsed.document);
        return;
      }

      setError("Upload completed, but the server returned an unexpected response.");
    };

    xhr.onerror = () => {
      setUploading(false);
      setError("Upload failed because the network request could not be completed.");
    };

    xhr.send(formData);
  }

  function handleFiles(files: FileList | null) {
    const file = files?.[0];
    if (file) {
      uploadFile(file);
    }
  }

  return (
    <main className="flex flex-1 items-center justify-center bg-white p-10">
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            inputRef.current?.click();
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragActive(false);
          handleFiles(event.dataTransfer.files);
        }}
        className={`flex w-full max-w-xl cursor-pointer flex-col items-center rounded-lg border-2 border-dashed p-12 text-center transition-colors duration-150 ease-in-out ${
          dragActive ? "border-accent bg-amber-50" : "border-slate-300 bg-white hover:border-slate-400"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(event) => handleFiles(event.target.files)}
        />
        <div className="flex h-14 w-14 items-center justify-center rounded-lg border border-slate-200 text-brand">
          <UploadCloudIcon />
        </div>
        <h1 className="mt-5 text-xl font-bold text-brand">Drop your PDF here</h1>
        <p className="mt-2 text-sm text-slate-500">or click to browse - PDF files up to 10MB</p>
        {uploading ? (
          <div className="mt-6 w-full max-w-sm">
            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-accent transition-all duration-150 ease-in-out"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="mt-3">
              <LoadingSpinner size="sm" label={`Uploading ${progress}%`} />
            </div>
          </div>
        ) : null}
        {error ? <p className="mt-5 text-sm font-medium text-red-600">{error}</p> : null}
      </div>
    </main>
  );
}
