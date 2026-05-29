import DocumentItem from "@/components/DocumentItem";
import type { DocumentSummary } from "@/lib/types";

interface SidebarProps {
  documents: DocumentSummary[];
  selectedDocumentId: string | null;
  loading: boolean;
  deletingDocumentId: string | null;
  onSelectDocument: (documentId: string) => void;
  onDeleteDocument: (documentId: string) => void;
  onUploadClick: () => void;
}

function UploadIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 16V4" />
      <path d="M7 9l5-5 5 5" />
      <path d="M5 20h14" />
    </svg>
  );
}

function EmptyDocuments() {
  return (
    <div className="px-4 py-10 text-center">
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-400">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M7 3h7l5 5v13H7z" />
          <path d="M14 3v5h5" />
          <path d="M10 13h6" />
          <path d="M10 17h4" />
        </svg>
      </div>
      <h2 className="mt-3 text-sm font-semibold text-brand">No documents yet</h2>
      <p className="mt-1 text-xs leading-5 text-slate-500">Upload a PDF to start asking questions.</p>
    </div>
  );
}

function DocumentSkeletons() {
  return (
    <div className="space-y-2 px-3 py-3">
      {[0, 1, 2].map((item) => (
        <div key={item} className="rounded-lg border border-slate-100 p-3">
          <div className="h-4 w-40 rounded bg-slate-100" />
          <div className="mt-2 h-3 w-24 rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

export default function Sidebar({
  documents,
  selectedDocumentId,
  loading,
  deletingDocumentId,
  onSelectDocument,
  onDeleteDocument,
  onUploadClick
}: SidebarProps) {
  async function handleSignOut() {
    await fetch("/api/auth/logout", {
      method: "POST"
    });

    window.location.href = "/login";
  }

  return (
    <aside className="flex h-full w-[280px] shrink-0 flex-col border-r border-slate-200 bg-white">
      <div className="border-b border-slate-200 p-4">
        <button
          type="button"
          onClick={onUploadClick}
          className="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-brand px-4 text-sm font-semibold text-white transition-colors duration-150 ease-in-out hover:bg-slate-800"
        >
          <UploadIcon />
          Upload Document
        </button>
      </div>
      <div className="flex-1 overflow-y-auto">
        {loading ? <DocumentSkeletons /> : null}
        {!loading && documents.length === 0 ? <EmptyDocuments /> : null}
        {!loading && documents.length > 0 ? (
          <div className="py-2">
            {documents.map((document) => (
              <DocumentItem
                key={document.id}
                document={document}
                active={document.id === selectedDocumentId}
                deleting={deletingDocumentId === document.id}
                onSelect={onSelectDocument}
                onDelete={onDeleteDocument}
              />
            ))}
          </div>
        ) : null}
      </div>
      <div className="mt-auto p-4">
        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="cursor-pointer text-sm text-slate-400 transition-colors duration-150 ease-in-out hover:text-slate-600"
        >
          Sign out
        </button>
      </div>
    </aside>
  );
}
