import { api } from "./api";

export interface RecentAttempt {
  id: string;
  quizId: string;
  documentName: string;
  questionType: "mcq" | "theory" | "mixed";
  difficulty: "easy" | "medium" | "hard";
  scorePercent: number | null;
  submittedAt: string;
}

export interface DashboardData {
  stats: {
    quizzesGenerated: number;
    quizzesCompleted: number;
    averageScore: number | null;
  };
  recentAttempts: RecentAttempt[];
}

export function getDashboard() {
  return api<DashboardData>("/dashboard");
}
