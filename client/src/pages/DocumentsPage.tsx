import { DragEvent, useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { Skeleton } from "@/components/ui/Skeleton";
import AppHeader from "@/components/layout/AppHeader";
import { useToast } from "@/context/ToastContext";
import {
  deleteDocument,
  DocumentUploadQuota,
  listDocuments,
  UploadedDocument,
  uploadDocument,
} from "@/services/documents";

const MAX_UPLOAD_MB = Number(import.meta.env.VITE_MAX_UPLOAD_MB) || 10;
const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(["application/pdf", "application/x-pdf", "application/octet-stream"]);

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}

export default function DocumentsPage() {
  const { toast } = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [documents, setDocuments] = useState<UploadedDocument[]>([]);
  const [uploadQuota, setUploadQuota] = useState<DocumentUploadQuota | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [documentToDelete, setDocumentToDelete] = useState<UploadedDocument | null>(null);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const result = await listDocuments();
      setDocuments(result.documents);
      setUploadQuota(result.uploadQuota);
    } catch (requestError) {
      setLoadError(requestError instanceof Error ? requestError.message : "We couldn’t load your documents.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  async function handleFile(file?: File) {
    if (!file) return;
    if (uploadQuota && uploadQuota.remaining <= 0) {
      toast(`You’ve reached the lifetime limit of ${uploadQuota.limit} document uploads.`, "error");
      if (fileInput.current) fileInput.current.value = "";
      return;
    }
    if (!/\.pdf$/i.test(file.name) || (file.type && !ALLOWED_MIME_TYPES.has(file.type.toLowerCase()))) {
      toast("Choose a PDF file to upload.", "error");
      if (fileInput.current) fileInput.current.value = "";
      return;
    }
    if (file.size === 0) {
      toast("That file is empty. Choose another PDF.", "error");
      if (fileInput.current) fileInput.current.value = "";
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      toast(`This file is too large. The limit is ${MAX_UPLOAD_MB} MB.`, "error");
      if (fileInput.current) fileInput.current.value = "";
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    try {
      const result = await uploadDocument(file, setUploadProgress);
      setLoadError(null);
      setUploadQuota(result.uploadQuota);
      setDocuments((current) => [result.document, ...current.filter((item) => item.id !== result.document.id)]);
      toast(result.message, result.document.status === "processed" ? "success" : "info");
    } catch (uploadError) {
      toast(uploadError instanceof Error ? uploadError.message : "We couldn’t process that PDF.", "error");
    } finally {
      setUploading(false);
      setUploadProgress(0);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDragging(false);
    if (!uploading && uploadQuota?.remaining !== 0) void handleFile(event.dataTransfer.files[0]);
  }

  async function handleDelete(document: UploadedDocument) {
    setDeletingId(document.id);
    try {
      await deleteDocument(document.id);
      setDocuments((current) => current.filter((item) => item.id !== document.id));
      setDocumentToDelete(null);
      toast("Document deleted.", "success");
    } catch (deleteError) {
      toast(deleteError instanceof Error ? deleteError.message : "We couldn’t delete that document.", "error");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="min-h-screen bg-canvas">
      <AppHeader />
      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:py-11">
        <section>
          <p className="text-sm font-medium text-brand-700">Your study library</p>
          <div className="mt-2 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">My documents</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-ink-soft sm:text-base">
                Add text-based PDFs to your private library. Quizora extracts selectable text and section headings so your material is ready to reuse for practice.
              </p>
            </div>
            <div className="flex flex-col items-start gap-1 sm:items-end">
              {documents.length > 0 && <span className="text-sm text-ink-faint">{documents.length} stored {documents.length === 1 ? "document" : "documents"}</span>}
              {uploadQuota && <span className="text-xs text-ink-faint">{uploadQuota.used} of {uploadQuota.limit} lifetime uploads used · deleting a document does not restore an upload</span>}
            </div>
          </div>
        </section>

        <section aria-labelledby="upload-heading">
          <Card className="p-4 sm:p-6">
            <div className="mb-4">
              <h2 id="upload-heading" className="text-base font-semibold">Upload a study PDF</h2>
              <p className="mt-1 text-sm text-ink-soft">PDF only · Up to {MAX_UPLOAD_MB} MB · Text-based PDFs work best</p>
            </div>
            <label
              htmlFor="pdf-file"
              onDragOver={(event) => {
                event.preventDefault();
                if (!uploading && uploadQuota?.remaining !== 0) setIsDragging(true);
              }}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragging(false);
              }}
              onDrop={handleDrop}
              className={`flex min-h-44 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-5 py-8 text-center transition-colors ${
                isDragging ? "border-brand-500 bg-brand-50" : "border-slate-300 bg-slate-50/70 hover:border-brand-300 hover:bg-brand-50/50"
              } ${uploading || uploadQuota?.remaining === 0 ? "pointer-events-none opacity-70" : ""}`}
            >
              <input
                ref={fileInput}
                id="pdf-file"
                type="file"
                accept=".pdf,application/pdf"
                className="sr-only"
                disabled={uploading || uploadQuota?.remaining === 0}
                onChange={(event) => void handleFile(event.target.files?.[0])}
              />
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-brand-600 shadow-card">
                <Icon name="file" className="h-6 w-6" />
              </span>
              <span className="mt-4 text-sm font-semibold text-ink">
                {uploadQuota?.remaining === 0
                  ? "Lifetime upload limit reached"
                  : isDragging ? "Drop your PDF here" : "Drag and drop your PDF here"}
              </span>
              {uploadQuota?.remaining !== 0 && <span className="mt-1 text-sm text-ink-soft">or <span className="font-medium text-brand-700">browse files</span></span>}
              <span className="mt-2 text-xs text-ink-faint">
                {uploadQuota?.remaining === 0
                  ? "This is a lifetime upload limit. Deleting documents does not restore an upload."
                  : "Your PDF is parsed in memory; Quizora stores extracted text and document details for your future quizzes."}
              </span>
            </label>

            {uploading && (
              <div className="mt-4" role="status" aria-live="polite">
                <div className="mb-2 flex justify-between text-xs text-ink-soft">
                  <span>{uploadProgress >= 100 ? "Upload complete. Extracting text and topics…" : "Uploading PDF…"}</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div
                  className="h-2 overflow-hidden rounded-full bg-slate-100"
                  role="progressbar"
                  aria-label="PDF upload progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={uploadProgress}
                >
                  <div className="h-full rounded-full bg-brand-600 transition-[width]" style={{ width: `${uploadProgress}%` }} />
                </div>
              </div>
            )}
          </Card>
        </section>

        <section aria-labelledby="documents-heading">
          <div className="mb-4">
            <h2 id="documents-heading" className="text-lg font-semibold">Your uploaded documents</h2>
            <p className="mt-1 text-sm text-ink-soft">Only you can view and manage documents in this library.</p>
          </div>
          {loading ? (
            <div className="space-y-3" aria-label="Loading documents">
              <Skeleton className="h-36" />
              <Skeleton className="h-36" />
            </div>
          ) : loadError ? (
            <ErrorState message={loadError} onRetry={() => void loadDocuments()} />
          ) : documents.length === 0 ? (
            <EmptyState
              title="Your library is ready"
              description="Upload your first text-based PDF. Scanned documents without selectable text can’t be processed yet."
            />
          ) : (
            <div className="space-y-3">
              {documents.map((document) => (
                <Card key={document.id} className="p-4 sm:p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-red-50 text-red-600">
                        <Icon name="file" className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="break-all text-sm font-semibold text-ink">{document.originalName}</h3>
                          <span className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                            document.status === "processed" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"
                          }`}>
                            {document.status === "processed" ? "Text extracted" : "No selectable text"}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-ink-faint">
                          {formatBytes(document.sizeBytes)} <span aria-hidden="true">·</span> {document.pageCount} {document.pageCount === 1 ? "page" : "pages"} <span aria-hidden="true">·</span> Added {formatDate(document.createdAt)}
                        </p>
                        {document.status === "no_text" ? (
                          <p className="mt-3 text-sm leading-5 text-amber-800">
                            No selectable text was found. This may be a scanned PDF; scanned documents aren’t supported yet.
                          </p>
                        ) : (
                          <p className="mt-3 text-xs text-ink-soft">
                            {document.topicOutline.length} {document.topicOutline.length === 1 ? "topic" : "topics"} detected · Ready to reuse for quiz generation
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 sm:pl-3">
                      {document.status === "processed" && (
                        <Link to={`/app/generate?documentId=${encodeURIComponent(document.id)}`}>
                          <Button variant="secondary" size="sm">Generate quiz</Button>
                        </Link>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={deletingId === document.id}
                        loading={deletingId === document.id}
                        onClick={() => setDocumentToDelete(document)}
                        aria-label={`Delete ${document.originalName}`}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>

                  {document.topicOutline.length > 0 && (
                    <details className="mt-4 border-t border-line pt-3">
                      <summary className="cursor-pointer text-sm font-medium text-brand-700 hover:text-brand-800">
                        View detected topics and subtopics
                      </summary>
                      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                        {document.topicOutline.map((topic, index) => (
                          <li key={`${topic.title}-${index}`} className="rounded-lg bg-slate-50 px-3 py-2.5">
                            <p className="text-sm font-medium text-ink">{topic.title}</p>
                            {topic.subtopics.length > 0 && (
                              <ul className="mt-1.5 space-y-1 pl-4 text-xs text-ink-soft">
                                {topic.subtopics.map((subtopic, subtopicIndex) => (
                                  <li key={`${subtopic}-${subtopicIndex}`} className="list-disc">{subtopic}</li>
                                ))}
                              </ul>
                            )}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                  {document.status === "processed" && document.topicOutline.length === 0 && (
                    <p className="mt-4 border-t border-line pt-3 text-xs text-ink-faint">
                      No clear section headings were detected. The extracted text is still saved for future quiz generation.
                    </p>
                  )}
                </Card>
              ))}
            </div>
          )}
        </section>
      </main>
      <ConfirmationDialog
        open={documentToDelete !== null}
        title="Delete document?"
        description={documentToDelete ? `Delete "${documentToDelete.originalName}" from your documents? This cannot be undone.` : ""}
        confirmLabel="Delete document"
        destructive
        pending={documentToDelete !== null && deletingId === documentToDelete.id}
        onConfirm={() => {
          if (documentToDelete) void handleDelete(documentToDelete);
        }}
        onCancel={() => setDocumentToDelete(null)}
      />
    </div>
  );
}
