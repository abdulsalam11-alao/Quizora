import { api, uploadFile } from "./api";

export interface TopicOutlineItem {
  title: string;
  subtopics: string[];
}

export interface UploadedDocument {
  id: string;
  originalName: string;
  sizeBytes: number;
  pageCount: number;
  textLength: number;
  status: "processed" | "no_text";
  topicOutline: TopicOutlineItem[];
  createdAt: string;
}

export interface DocumentUploadQuota {
  used: number;
  limit: number;
  remaining: number;
}

interface DocumentResponse {
  document: UploadedDocument;
  message: string;
  uploadQuota: DocumentUploadQuota;
}

export async function listDocuments() {
  return api<{ documents: UploadedDocument[]; uploadQuota: DocumentUploadQuota }>("/documents");
}

export function uploadDocument(file: File, onProgress: (progress: number) => void) {
  return uploadFile<DocumentResponse>("/documents", file, onProgress);
}

export function deleteDocument(documentId: string) {
  return api<void>(`/documents/${encodeURIComponent(documentId)}`, { method: "DELETE" });
}
