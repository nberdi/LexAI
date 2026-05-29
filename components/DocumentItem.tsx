import type { DocumentSummary } from "@/lib/types";

interface DocumentItemProps {
  document: DocumentSummary;
  active: boolean;
  deleting: boolean;
  onSelect: (documentId: string) => void;
  onDelete: (documentId: string) => void;
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric"
  }).format(new Date(value));
}

function TrashIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 6h18" />
      <path d="M8 6V4h8v2" />
      <path d="M6 6l1 15h10l1-15" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
    </svg>
  );
}

export default function DocumentItem({ document, active, deleting, onSelect, onDelete }: DocumentItemProps) {
  return (
    <div
      className={`group flex min-h-[74px] items-center gap-3 border-l-4 px-3 py-3 transition-colors duration-150 ease-in-out ${
        active
          ? "border-accent bg-amber-50"
          : "border-transparent hover:bg-slate-50"
      }`}
    >
      <button
        type="button"
        className="min-w-0 flex-1 text-left"
        onClick={() => onSelect(document.id)}
      >
        <span
          className={`block truncate text-sm text-brand ${
            active ? "font-semibold" : "font-medium"
          }`}
          title={document.originalName}
        >
          {document.originalName}
        </span>
        <span className="mt-1 block text-xs text-slate-500">
          {formatDate(document.createdAt)} · {document.pageCount} {document.pageCount === 1 ? "page" : "pages"}
        </span>
      </button>
      <button
        type="button"
        aria-label={`Delete ${document.originalName}`}
        title="Delete document"
        disabled={deleting}
        onClick={() => onDelete(document.id)}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-400 opacity-0 transition duration-150 ease-in-out hover:bg-white hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50 group-hover:opacity-100"
      >
        <TrashIcon />
      </button>
    </div>
  );
}
