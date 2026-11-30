import { api } from "./api";

export interface WeakTopic {
  topic: string;
  accuracy: number;
  questionsReviewed: number;
  quizId: string;
  documentId: string | null;
  documentName: string;
}

export interface LearningAnalytics {
  summary: {
    quizzesGenerated: number;
    completedAttempts: number;
    averageScore: number | null;
    averageObjectiveScore: number | null;
    theoryReviews: number;
  };
  weakTopics: WeakTopic[];
  performanceTrend: Array<{
    attemptId: string;
    quizId: string;
    documentName: string;
    submittedAt: string;
    scorePercent: number | null;
    questionType: "mcq" | "theory" | "mixed";
    difficulty: "easy" | "medium" | "hard";
  }>;
}

export function getAnalytics() {
  return api<LearningAnalytics>("/analytics");
}
