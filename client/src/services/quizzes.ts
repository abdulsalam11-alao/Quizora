import { api } from "./api";

export type QuestionType = "mcq" | "theory" | "mixed";
export type Difficulty = "easy" | "medium" | "hard";
export type QuestionCount = 5 | 10 | 15 | 20;

export interface QuizQuestion {
  id: string;
  type: "mcq" | "theory";
  prompt: string;
  topic: string;
  options?: string[];
  correctIndex?: number;
  explanation?: string;
  suggestedAnswer?: string;
  markingGuide?: string[];
}

export interface QuizSummary {
  id: string;
  documentId: string | null;
  documentName: string;
  questionType: QuestionType;
  difficulty: Difficulty;
  questionCount: QuestionCount;
  mode: "practice" | "exam";
  durationSeconds: number | null;
  focusTopic: string | null;
  createdAt: string;
  retakeOf: string | null;
}

export interface QuizListItem extends QuizSummary {
  status: "not_started" | "in_progress" | "completed";
  latestAttempt: {
    submittedAt: string | null;
    timedOut: boolean;
    scorePercent: number | null;
  } | null;
}

export interface QuizListPagination {
  page: number;
  pageSize: number;
  total: number;
  pages: number;
}

export interface AttemptAnswer {
  questionId: string;
  selectedIndex?: number;
  text?: string;
  markingGuideChecks?: boolean[];
}

export interface QuizAttempt {
  id: string;
  startedAt: string | null;
  expiresAt: string | null;
  submittedAt: string | null;
  timedOut: boolean;
  answers: AttemptAnswer[];
  mcqTotal: number;
  mcqCorrect: number;
  scorePercent: number | null;
  theoryTotal: number;
  theoryAwarded: number | null;
  theoryScorePercent: number | null;
  overallScorePercent: number | null;
  theoryReviewedAt: string | null;
}

export interface QuizDetail extends QuizSummary {
  questions: QuizQuestion[];
}

export function generateQuiz(input: {
  documentId: string;
  questionType: QuestionType;
  difficulty: Difficulty;
  questionCount: QuestionCount;
  mode: "practice" | "exam";
  focusTopic?: string;
}) {
  return api<{ quiz: QuizSummary }>("/quizzes", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function listQuizzes(page: number) {
  return api<{ quizzes: QuizListItem[]; pagination: QuizListPagination }>(`/quizzes?page=${page}`);
}

export function getQuiz(quizId: string) {
  return api<{ quiz: QuizDetail; attempt: QuizAttempt | null }>(`/quizzes/${encodeURIComponent(quizId)}`);
}

export function startQuizAttempt(quizId: string) {
  return api<{ quiz: QuizDetail; attempt: QuizAttempt }>(`/quizzes/${encodeURIComponent(quizId)}/attempts`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function saveAttemptAnswers(quizId: string, attemptId: string, answers: AttemptAnswer[]) {
  return api<{ attempt: QuizAttempt }>(
    `/quizzes/${encodeURIComponent(quizId)}/attempts/${encodeURIComponent(attemptId)}/answers`,
    { method: "PUT", body: JSON.stringify({ answers }) },
  );
}

export function submitAttempt(quizId: string, attemptId: string, answers: AttemptAnswer[]) {
  return api<{ attempt: QuizAttempt }>(
    `/quizzes/${encodeURIComponent(quizId)}/attempts/${encodeURIComponent(attemptId)}/submit`,
    { method: "POST", body: JSON.stringify({ answers }) },
  );
}

export function saveTheoryReview(
  quizId: string,
  attemptId: string,
  reviews: Array<{ questionId: string; rubricScores: boolean[] }>,
) {
  return api<{ attempt: QuizAttempt }>(
    `/quizzes/${encodeURIComponent(quizId)}/attempts/${encodeURIComponent(attemptId)}/review`,
    { method: "PUT", body: JSON.stringify({ reviews }) },
  );
}

export function createQuizRetake(quizId: string) {
  return api<{ quiz: QuizSummary }>(`/quizzes/${encodeURIComponent(quizId)}/retake`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}
