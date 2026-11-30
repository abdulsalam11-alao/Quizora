import { Request, Response } from "express";
import { Quiz, QuizAttempt, UploadedDocument } from "../models";
import { identifyWeakTopics } from "../services/revisionAnalytics";
import { asyncHandler } from "../utils/asyncHandler";
import { AppError } from "../utils/AppError";

export const getAnalytics = asyncHandler(async (req: Request, res: Response) => {
  const guest = req.guestUser;
  if (!guest) {
    throw new AppError(401, "Please start a guest session to continue.", "GUEST_AUTH_REQUIRED");
  }

  const attempts = await QuizAttempt.find({
    guest: guest.id,
    submittedAt: { $exists: true, $ne: null },
  }).sort({ submittedAt: -1 }).lean();
  const quizIds = [...new Set(attempts.map((attempt) => String(attempt.quiz)))];
  const [quizzes, quizzesGenerated] = await Promise.all([
    Quiz.find({ _id: { $in: quizIds }, guest: guest.id }).lean(),
    Quiz.countDocuments({ guest: guest.id }),
  ]);
  const documentIds = quizzes.flatMap((quiz) => quiz.document ? [quiz.document] : []);
  const availableDocuments = await UploadedDocument.find({
    _id: { $in: documentIds },
    guest: guest.id,
  }).select("_id").lean();
  const availableDocumentIds = new Set(availableDocuments.map((document) => String(document._id)));

  const analyticsQuizzes = quizzes.map((quiz) => ({
    id: String(quiz._id),
    documentId: quiz.document ? String(quiz.document) : null,
    documentName: quiz.documentName,
    questions: quiz.questions.map((question) => ({
      id: String(question._id),
      type: question.type === "mcq" ? "mcq" as const : "theory" as const,
      topic: question.topic ?? "General",
      correctIndex: question.correctIndex,
      markingGuide: question.markingGuide ?? [],
    })),
  }));
  const analyticsAttempts = attempts.map((attempt) => ({
    id: String(attempt._id),
    quizId: String(attempt.quiz),
    submittedAt: attempt.submittedAt ?? attempt.createdAt,
    answers: attempt.answers.map((answer) => ({
      questionId: String(answer.questionId),
      selectedIndex: answer.selectedIndex,
      markingGuideChecks: answer.markingGuideChecks,
    })),
  }));

  const quizById = new Map(quizzes.map((quiz) => [String(quiz._id), quiz]));
  const completedScores = attempts
    .map((attempt) => attempt.overallScorePercent ?? attempt.scorePercent)
    .filter((score): score is number => typeof score === "number");
  const objectiveScores = attempts
    .map((attempt) => attempt.scorePercent)
    .filter((score): score is number => typeof score === "number");

  res.json({
    summary: {
      quizzesGenerated,
      completedAttempts: attempts.length,
      averageScore: completedScores.length
        ? completedScores.reduce((total, score) => total + score, 0) / completedScores.length
        : null,
      averageObjectiveScore: objectiveScores.length
        ? objectiveScores.reduce((total, score) => total + score, 0) / objectiveScores.length
        : null,
      theoryReviews: attempts.filter((attempt) => attempt.theoryReviewedAt).length,
    },
    weakTopics: identifyWeakTopics(analyticsQuizzes, analyticsAttempts, availableDocumentIds),
    performanceTrend: attempts.slice(0, 10).flatMap((attempt) => {
      const quiz = quizById.get(String(attempt.quiz));
      if (!quiz) return [];
      return [{
        attemptId: String(attempt._id),
        quizId: String(quiz._id),
        documentName: quiz.documentName,
        submittedAt: attempt.submittedAt ?? attempt.createdAt,
        scorePercent: attempt.overallScorePercent ?? attempt.scorePercent,
        questionType: quiz.questionType,
        difficulty: quiz.difficulty,
      }];
    }),
  });
});
