import { Types } from "mongoose";

export interface QuizQuestionRecord {
  _id: Types.ObjectId;
  type: string;
  prompt: string;
  topic?: string | null;
  options?: string[] | null;
  correctIndex?: number | null;
  explanation?: string | null;
  suggestedAnswer?: string | null;
  markingGuide?: string[] | null;
}

export interface QuizRecord {
  _id: Types.ObjectId;
  document?: Types.ObjectId | null;
  documentName: string;
  questionType: string;
  difficulty: string;
  questionCount: number;
  mode?: string | null;
  durationSeconds?: number | null;
  focusTopic?: string | null;
  questions: QuizQuestionRecord[];
  createdAt: Date;
  retakeOf?: Types.ObjectId | null;
}

export interface AttemptRecord {
  _id: Types.ObjectId;
  startedAt?: Date | null;
  expiresAt?: Date | null;
  submittedAt?: Date | null;
  timedOut?: boolean;
  answers: Array<{
    questionId: Types.ObjectId;
    selectedIndex?: number | null;
    text?: string | null;
    markingGuideChecks?: boolean[] | null;
  }>;
  mcqTotal: number;
  mcqCorrect: number;
  scorePercent?: number | null;
  theoryTotal?: number;
  theoryAwarded?: number | null;
  theoryScorePercent?: number | null;
  overallScorePercent?: number | null;
  theoryReviewedAt?: Date | null;
}

export function serializeQuizSummary(quiz: QuizRecord) {
  return {
    id: String(quiz._id),
    documentId: quiz.document ? String(quiz.document) : null,
    documentName: quiz.documentName,
    questionType: quiz.questionType,
    difficulty: quiz.difficulty,
    questionCount: quiz.questionCount,
    mode: quiz.mode ?? "practice",
    durationSeconds: quiz.durationSeconds ?? null,
    focusTopic: quiz.focusTopic ?? null,
    createdAt: quiz.createdAt,
    retakeOf: quiz.retakeOf ? String(quiz.retakeOf) : null,
  };
}

export function serializeQuiz(quiz: QuizRecord, revealAnswers = false) {
  return {
    ...serializeQuizSummary(quiz),
    questions: quiz.questions.map((question) => {
      const result: Record<string, unknown> = {
        id: String(question._id),
        type: question.type,
        prompt: question.prompt,
        topic: question.topic ?? "General",
      };

      if (question.type === "mcq") {
        result.options = question.options ?? [];
        if (revealAnswers) {
          result.correctIndex = question.correctIndex;
          result.explanation = question.explanation;
        }
      } else {
        if (revealAnswers) {
          result.suggestedAnswer = question.suggestedAnswer;
          result.markingGuide = question.markingGuide ?? [];
        }
      }
      return result;
    }),
  };
}

export function serializeAttempt(attempt: AttemptRecord) {
  return {
    id: String(attempt._id),
    startedAt: attempt.startedAt ?? null,
    expiresAt: attempt.expiresAt ?? null,
    submittedAt: attempt.submittedAt ?? null,
    timedOut: attempt.timedOut ?? false,
    answers: attempt.answers.map((answer) => ({
      questionId: String(answer.questionId),
      ...(answer.selectedIndex != null ? { selectedIndex: answer.selectedIndex } : {}),
      ...(answer.text != null ? { text: answer.text } : {}),
      ...(answer.markingGuideChecks ? { markingGuideChecks: answer.markingGuideChecks } : {}),
    })),
    mcqTotal: attempt.mcqTotal,
    mcqCorrect: attempt.mcqCorrect,
    scorePercent: attempt.scorePercent ?? null,
    theoryTotal: attempt.theoryTotal ?? 0,
    theoryAwarded: attempt.theoryAwarded ?? null,
    theoryScorePercent: attempt.theoryScorePercent ?? null,
    overallScorePercent: attempt.overallScorePercent ?? null,
    theoryReviewedAt: attempt.theoryReviewedAt ?? null,
  };
}
