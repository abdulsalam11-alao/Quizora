import { Request, Response } from "express";
import { Quiz, QuizAttempt } from "../models";
import { asyncHandler } from "../utils/asyncHandler";
import { AppError } from "../utils/AppError";

export const getDashboard = asyncHandler(async (req: Request, res: Response) => {
  const guest = req.guestUser;
  if (!guest) {
    throw new AppError(401, "Please start a guest session to continue.", "GUEST_AUTH_REQUIRED");
  }

  const guestId = guest.id;
  const completedFilter = { guest: guestId, submittedAt: { $exists: true, $ne: null } };

  const [quizzesGenerated, quizzesCompleted, scoreSummary, attempts] = await Promise.all([
    Quiz.countDocuments({ guest: guestId }),
    QuizAttempt.countDocuments(completedFilter),
    QuizAttempt.aggregate([
      { $match: { ...completedFilter, $or: [{ overallScorePercent: { $ne: null } }, { scorePercent: { $ne: null } }] } },
      { $group: { _id: null, average: { $avg: { $ifNull: ["$overallScorePercent", "$scorePercent"] } } } },
    ]),
    QuizAttempt.find(completedFilter)
      .sort({ submittedAt: -1 })
      .limit(5)
      .select("quiz scorePercent overallScorePercent submittedAt")
      .lean(),
  ]);

  const quizIds = attempts.map((attempt) => attempt.quiz);
  const quizzes = await Quiz.find({ _id: { $in: quizIds }, guest: guestId })
    .select("documentName questionType difficulty")
    .lean();
  const quizById = new Map(quizzes.map((quiz) => [String(quiz._id), quiz]));

  res.json({
    stats: {
      quizzesGenerated,
      quizzesCompleted,
      averageScore: scoreSummary[0]?.average ?? null,
    },
    recentAttempts: attempts.flatMap((attempt) => {
      const quiz = quizById.get(String(attempt.quiz));
      if (!quiz) return [];
      return [{
        id: String(attempt._id),
        quizId: String(quiz._id),
        documentName: quiz.documentName,
        questionType: quiz.questionType,
        difficulty: quiz.difficulty,
        scorePercent: attempt.overallScorePercent ?? attempt.scorePercent,
        submittedAt: attempt.submittedAt,
      }];
    }),
  });
});
