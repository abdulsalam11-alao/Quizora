import { Request, Response } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { Quiz, QuizAttempt } from "../models";
import { scoreAttempt, scoreTheoryReview, ScoringQuestion } from "../services/quizScoring";
import { serializeAttempt, serializeQuiz } from "../services/quizSerialization";
import { AppError } from "../utils/AppError";
import { asyncHandler } from "../utils/asyncHandler";

const answerSchema = z.object({
  questionId: z.string().refine(Types.ObjectId.isValid, "Invalid question ID"),
  selectedIndex: z.number().int().min(0).max(3).optional(),
  text: z.string().max(5000).optional(),
}).strict();

const answersSchema = z.object({
  answers: z.array(answerSchema).max(20).default([]),
}).strict();

const reviewSchema = z.object({
  reviews: z.array(z.object({
    questionId: z.string().refine(Types.ObjectId.isValid, "Invalid question ID"),
    rubricScores: z.array(z.boolean()).max(12),
  }).strict()).max(20),
}).strict();

function requireGuest(req: Request) {
  if (!req.guestUser) {
    throw new AppError(401, "Please start a guest session to continue.", "GUEST_AUTH_REQUIRED");
  }
  return req.guestUser.id;
}

function requireObjectId(value: string, label: string) {
  if (!Types.ObjectId.isValid(value)) {
    throw new AppError(400, `That ${label} ID is invalid.`, `INVALID_${label.toUpperCase()}_ID`);
  }
}

async function findOwnedQuiz(quizId: string, guestId: Types.ObjectId) {
  const quiz = await Quiz.findOne({ _id: quizId, guest: guestId });
  if (!quiz) throw new AppError(404, "Quiz not found.", "QUIZ_NOT_FOUND");
  return quiz;
}

async function findAttemptById(attemptId: string) {
  return QuizAttempt.findById(attemptId);
}

type AttemptDocument = NonNullable<Awaited<ReturnType<typeof findAttemptById>>>;

function scoringQuestions(quiz: Awaited<ReturnType<typeof findOwnedQuiz>>): ScoringQuestion[] {
  return quiz.questions.map((question) => ({
    id: String(question._id),
    type: question.type === "mcq" ? "mcq" : "theory",
    correctIndex: question.correctIndex,
    markingGuide: question.markingGuide ?? [],
  }));
}

function validateAnswers(
  quiz: Awaited<ReturnType<typeof findOwnedQuiz>>,
  input: z.infer<typeof answerSchema>[],
) {
  const questions = new Map(quiz.questions.map((question) => [String(question._id), question]));
  const seen = new Set<string>();

  return input.map((answer) => {
    const question = questions.get(answer.questionId);
    if (!question || seen.has(answer.questionId)) {
      throw new AppError(400, "Answers must reference each quiz question at most once.", "INVALID_ANSWERS");
    }
    seen.add(answer.questionId);

    if (question.type === "mcq") {
      if (answer.selectedIndex === undefined || answer.text !== undefined || answer.selectedIndex >= (question.options?.length ?? 0)) {
        throw new AppError(400, "Choose one of the available options for each objective answer.", "INVALID_ANSWERS");
      }
      return { questionId: new Types.ObjectId(answer.questionId), selectedIndex: answer.selectedIndex };
    }

    if (answer.text === undefined || answer.selectedIndex !== undefined) {
      throw new AppError(400, "Enter a written response for each theory answer.", "INVALID_ANSWERS");
    }
    return { questionId: new Types.ObjectId(answer.questionId), text: answer.text.trim() };
  });
}

function existingAnswers(attempt: AttemptDocument) {
  return attempt.answers.map((answer) => ({
    questionId: answer.questionId,
    ...(answer.selectedIndex !== undefined ? { selectedIndex: answer.selectedIndex } : {}),
    ...(answer.text !== undefined ? { text: answer.text } : {}),
    ...(answer.markingGuideChecks ? { rubricScores: answer.markingGuideChecks } : {}),
  }));
}

export const startAttempt = asyncHandler(async (req: Request, res: Response) => {
  const guestId = requireGuest(req);
  requireObjectId(req.params.quizId, "quiz");
  const quiz = await findOwnedQuiz(req.params.quizId, guestId);

  let attempt = await QuizAttempt.findOne({
    quiz: quiz._id,
    guest: guestId,
    submittedAt: { $exists: false },
  }).sort({ createdAt: -1 });
  if (!attempt) {
    const completed = await QuizAttempt.exists({
      quiz: quiz._id,
      guest: guestId,
      submittedAt: { $exists: true, $ne: null },
    });
    if (completed) {
      throw new AppError(409, "This quiz has already been submitted. Create a retake to try again.", "QUIZ_ALREADY_SUBMITTED");
    }

    const startedAt = new Date();
    const expiresAt = quiz.mode === "exam" && quiz.durationSeconds
      ? new Date(startedAt.getTime() + quiz.durationSeconds * 1000)
      : undefined;
    attempt = await QuizAttempt.create({
      quiz: quiz._id,
      guest: guestId,
      startedAt,
      expiresAt,
    });
  }

  res.json({ quiz: serializeQuiz(quiz), attempt: serializeAttempt(attempt) });
});

export const saveAttemptAnswers = asyncHandler(async (req: Request, res: Response) => {
  const guestId = requireGuest(req);
  requireObjectId(req.params.quizId, "quiz");
  requireObjectId(req.params.attemptId, "attempt");
  const input = answersSchema.parse(req.body ?? {});
  const quiz = await findOwnedQuiz(req.params.quizId, guestId);
  const attempt = await QuizAttempt.findOne({
    _id: req.params.attemptId,
    quiz: quiz._id,
    guest: guestId,
  });
  if (!attempt) throw new AppError(404, "Quiz attempt not found.", "ATTEMPT_NOT_FOUND");
  if (attempt.submittedAt) {
    throw new AppError(409, "This attempt has already been submitted.", "ATTEMPT_SUBMITTED");
  }
  if (attempt.expiresAt && Date.now() >= attempt.expiresAt.getTime()) {
    throw new AppError(409, "The exam time has expired. Submit the saved answers to view your results.", "EXAM_TIME_EXPIRED");
  }

  attempt.set("answers", validateAnswers(quiz, input.answers));
  await attempt.save();
  res.json({ attempt: serializeAttempt(attempt) });
});

export const submitAttempt = asyncHandler(async (req: Request, res: Response) => {
  const guestId = requireGuest(req);
  requireObjectId(req.params.quizId, "quiz");
  requireObjectId(req.params.attemptId, "attempt");
  const input = answersSchema.parse(req.body ?? {});
  const quiz = await findOwnedQuiz(req.params.quizId, guestId);
  const attempt = await QuizAttempt.findOne({
    _id: req.params.attemptId,
    quiz: quiz._id,
    guest: guestId,
  });
  if (!attempt) throw new AppError(404, "Quiz attempt not found.", "ATTEMPT_NOT_FOUND");
  if (attempt.submittedAt) {
    res.json({ attempt: serializeAttempt(attempt) });
    return;
  }

  const now = new Date();
  const timedOut = Boolean(attempt.expiresAt && now.getTime() >= attempt.expiresAt.getTime());
  const answers = timedOut
    ? existingAnswers(attempt).map((answer) => ({
        questionId: answer.questionId,
        ...(answer.selectedIndex !== undefined ? { selectedIndex: answer.selectedIndex } : {}),
        ...(answer.text !== undefined ? { text: answer.text } : {}),
      }))
    : validateAnswers(quiz, input.answers);
  const score = scoreAttempt(scoringQuestions(quiz), answers.map((answer) => ({
    questionId: String(answer.questionId),
    selectedIndex: answer.selectedIndex,
  })));

  attempt.set("answers", answers);
  attempt.mcqTotal = score.mcqTotal;
  attempt.mcqCorrect = score.mcqCorrect;
  attempt.scorePercent = score.scorePercent;
  attempt.theoryTotal = score.theoryTotal;
  attempt.theoryAwarded = score.theoryTotal === 0 ? 0 : null;
  attempt.theoryScorePercent = null;
  attempt.overallScorePercent = score.theoryTotal === 0 ? score.scorePercent : null;
  attempt.timedOut = timedOut;
  attempt.submittedAt = timedOut && attempt.expiresAt ? attempt.expiresAt : now;
  await attempt.save();

  res.json({ attempt: serializeAttempt(attempt) });
});

export const saveTheoryReview = asyncHandler(async (req: Request, res: Response) => {
  const guestId = requireGuest(req);
  requireObjectId(req.params.quizId, "quiz");
  requireObjectId(req.params.attemptId, "attempt");
  const input = reviewSchema.parse(req.body);
  const quiz = await findOwnedQuiz(req.params.quizId, guestId);
  const attempt = await QuizAttempt.findOne({
    _id: req.params.attemptId,
    quiz: quiz._id,
    guest: guestId,
  });
  if (!attempt) throw new AppError(404, "Quiz attempt not found.", "ATTEMPT_NOT_FOUND");
  if (!attempt.submittedAt) {
    throw new AppError(409, "Submit the quiz before reviewing theory answers.", "ATTEMPT_NOT_SUBMITTED");
  }

  const theoryQuestions = quiz.questions.filter((question) => question.type === "theory");
  if (theoryQuestions.length === 0) {
    throw new AppError(409, "This quiz has no theory answers to review.", "NO_THEORY_QUESTIONS");
  }
  if (input.reviews.length !== theoryQuestions.length) {
    throw new AppError(400, "Review each theory question before saving your self-assessment.", "INCOMPLETE_THEORY_REVIEW");
  }

  const questionById = new Map(theoryQuestions.map((question) => [String(question._id), question]));
  const reviewById = new Map<string, boolean[]>();
  for (const review of input.reviews) {
    const question = questionById.get(review.questionId);
    if (!question || reviewById.has(review.questionId) || review.rubricScores.length !== (question.markingGuide?.length ?? 0)) {
      throw new AppError(400, "Theory review must include one rating for every marking point.", "INVALID_THEORY_REVIEW");
    }
    reviewById.set(review.questionId, review.rubricScores);
  }

  const answers = existingAnswers(attempt).map((answer) => ({
    questionId: answer.questionId,
    ...(answer.selectedIndex !== undefined ? { selectedIndex: answer.selectedIndex } : {}),
    ...(answer.text !== undefined ? { text: answer.text } : {}),
    ...(answer.rubricScores ? { markingGuideChecks: answer.rubricScores } : {}),
  }));
  for (const [questionId, rubricScores] of reviewById) {
    const existing = answers.find((answer) => String(answer.questionId) === questionId);
    if (existing) existing.markingGuideChecks = rubricScores;
    else answers.push({ questionId: new Types.ObjectId(questionId), markingGuideChecks: rubricScores });
  }

  const reviewScore = scoreTheoryReview(
    scoringQuestions(quiz),
    answers.map((answer) => ({
      questionId: String(answer.questionId),
      rubricScores: answer.markingGuideChecks,
    })),
    attempt.mcqCorrect,
    attempt.mcqTotal,
  );
  attempt.set("answers", answers);
  attempt.theoryTotal = reviewScore.theoryTotal;
  attempt.theoryAwarded = reviewScore.theoryAwarded;
  attempt.theoryScorePercent = reviewScore.theoryScorePercent;
  attempt.overallScorePercent = reviewScore.overallScorePercent;
  attempt.theoryReviewedAt = new Date();
  await attempt.save();

  res.json({ attempt: serializeAttempt(attempt) });
});
