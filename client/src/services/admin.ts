import { api } from "./api";

export interface AdminStats {
  totalUsers: number;
  activeUsers: number;
  totalDocuments: number;
  totalQuizzes: number;
  totalAttempts: number;
  completedAttempts: number;
  averageScore: number | null;
  geminiUsage: {
    model: string;
    dailyUsed: number;
    dailyLimit: number;
    dailyRemaining: number;
    userDailyLimit: number;
    requestsThisMinute: number;
    requestsPerMinuteLimit: number;
    resetsAt: string;
  };
}

export interface AdminPagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export interface AdminUser {
  id: string;
  name: string;
  sessionId: string;
  lastActiveAt: string;
  expiresAt: string;
  createdAt: string;
  documentCount: number;
  quizCount: number;
  attemptCount: number;
}

export interface AdminDocument {
  id: string;
  ownerId: string;
  ownerName: string;
  originalName: string;
  sizeBytes: number;
  pageCount: number;
  textLength: number;
  status: "processed" | "no_text";
  createdAt: string;
}

export interface AdminQuiz {
  id: string;
  ownerName: string;
  documentName: string;
  questionType: string;
  difficulty: string;
  questionCount: number;
  mode: string;
  createdAt: string;
  attempts: number;
  completed: number;
}

export function getAdminSession() {
  return api<{ admin: { id: string; username: string } }>("/admin/session");
}

export function loginAdmin(username: string, password: string) {
  return api<{ admin: { id: string; username: string } }>("/admin/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export function logoutAdmin() {
  return api<void>("/admin/logout", { method: "POST" });
}

export function getAdminStats() {
  return api<{ stats: AdminStats }>("/admin/stats");
}

export function getAdminUsers(page: number, q: string) {
  return api<{ users: AdminUser[]; pagination: AdminPagination }>(
    `/admin/users?page=${page}&q=${encodeURIComponent(q)}`
  );
}

export function getAdminUser(userId: string) {
  return api<{
    user: Omit<AdminUser, "documentCount" | "quizCount" | "attemptCount">;
    documents: Array<Pick<AdminDocument, "id" | "originalName" | "sizeBytes" | "pageCount" | "textLength" | "status" | "createdAt">>;
    quizzes: Array<Pick<AdminQuiz, "id" | "documentName" | "questionType" | "difficulty" | "questionCount" | "mode" | "createdAt">>;
  }>(`/admin/users/${encodeURIComponent(userId)}`);
}

export function getAdminDocuments(page: number, q: string) {
  return api<{ documents: AdminDocument[]; pagination: AdminPagination }>(
    `/admin/documents?page=${page}&q=${encodeURIComponent(q)}`
  );
}

export function getAdminQuizzes(page: number, q: string) {
  return api<{ quizzes: AdminQuiz[]; pagination: AdminPagination }>(
    `/admin/quizzes?page=${page}&q=${encodeURIComponent(q)}`
  );
}

export function deleteAdminDocument(documentId: string) {
  return api<void>(`/admin/documents/${encodeURIComponent(documentId)}`, { method: "DELETE" });
}

export function deleteAdminQuiz(quizId: string) {
  return api<void>(`/admin/quizzes/${encodeURIComponent(quizId)}`, { method: "DELETE" });
}
