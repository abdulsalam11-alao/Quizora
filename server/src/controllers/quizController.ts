import { Request, Response } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { UploadedDocument, Quiz, QuizAttempt } from "../models";
import { generateQuestions, questionCountSchema, questionTypeSchema, difficultySchema } from "../services/questionGeneration";
import { extractTopicOutline } from "../services/topicExtractor";
import { serializeAttempt, serializeQuiz, serializeQuizSummary } from "../services/quizSerialization";
import { AppError } from "../utils/AppError";
import { asyncHandler } from "../utils/asyncHandler";

const generateQuizSchema = z.object({
  documentId: z.string().refine(Types.ObjectId.isValid, "Invalid document ID"),
  questionType: questionTypeSchema,
  difficulty: difficultySchema,
  questionCount: questionCountSchema,
  mode: z.enum(["practice", "exam"]).default("practice"),
  focusTopic: z.string().trim().min(1).max(120).optional(),
}).strict();

const listQuizzesSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
});

const QUIZ_PAGE_SIZE = 10;

function requireGuest(req: Request) {
  if (!req.guestUser) {
    throw new AppError(401, "Please start a guest session to continue.", "GUEST_AUTH_REQUIRED");
  }
  return req.guestUser.id;
}

function requireQuizId(value: string) {
  if (!Types.ObjectId.isValid(value)) {
    throw new AppError(400, "That quiz ID is invalid.", "INVALID_QUIZ_ID");
  }
}

export const generateQuiz = asyncHandler(async (req: Request, res: Response) => {
  const guestId = requireGuest(req);
  const input = generateQuizSchema.parse(req.body);
  const document = await UploadedDocument.findOne({
    _id: input.documentId,
    guest: guestId,
    status: "processed",
  }).select("+extractedText");

  if (!document) {
    throw new AppError(404, "Processed document not found.", "DOCUMENT_NOT_FOUND");
  }
  if (!document.extractedText?.trim()) {
    throw new AppError(422, "This document has no selectable text to generate questions from.", "DOCUMENT_HAS_NO_TEXT");
  }

  const outline = extractTopicOutline(document.extractedText);
  const topicLabels = outline.flatMap((topic) => [topic.title, ...topic.subtopics]);
  if (input.focusTopic && !topicLabels.some((topic) => topic.toLocaleLowerCase() === input.focusTopic?.toLocaleLowerCase())) {
    throw new AppError(400, "Choose a topic from this document’s detected outline.", "INVALID_FOCUS_TOPIC");
  }
  const questions = await generateQuestions({
    userId: String(guestId),
    text: document.extractedText,
    topics: topicLabels,
    focusTopic: input.focusTopic,
    questionType: input.questionType,
    difficulty: input.difficulty,
    questionCount: input.questionCount,
  });

  const quiz = await Quiz.create({
    guest: guestId,
    document: document._id,
    documentName: document.originalName,
    questionType: input.questionType,
    difficulty: input.difficulty,
    questionCount: input.questionCount,
    mode: input.mode,
    durationSeconds: input.mode === "exam" ? input.questionCount * 120 : undefined,
    focusTopic: input.focusTopic,
    questions,
  });

  res.status(201).json({ quiz: serializeQuizSummary(quiz) });
});

export const listQuizzes = asyncHandler(async (req: Request, res: Response) => {
  const guestId = requireGuest(req);
  const { page } = listQuizzesSchema.parse(req.query);
  const [total, quizzes] = await Promise.all([
    Quiz.countDocuments({ guest: guestId }),
    Quiz.find({ guest: guestId })
      .sort({ createdAt: -1 })
      .skip((page - 1) * QUIZ_PAGE_SIZE)
      .limit(QUIZ_PAGE_SIZE)
      .lean(),
  ]);
  const attempts = await QuizAttempt.find({ guest: guestId, quiz: { $in: quizzes.map((quiz) => quiz._id) } })
    .sort({ createdAt: -1 })
    .select("quiz startedAt submittedAt timedOut scorePercent overallScorePercent")
    .lean();
  const latestAttemptByQuiz = new Map<string, (typeof attempts)[number]>();
  for (const attempt of attempts) {
    const key = String(attempt.quiz);
    if (!latestAttemptByQuiz.has(key)) latestAttemptByQuiz.set(key, attempt);
  }

  res.json({
    quizzes: quizzes.map((quiz) => {
      const attempt = latestAttemptByQuiz.get(String(quiz._id));
      return {
        ...serializeQuizSummary(quiz),
        status: attempt?.submittedAt ? "completed" : attempt?.startedAt ? "in_progress" : "not_started",
        latestAttempt: attempt ? {
          submittedAt: attempt.submittedAt ?? null,
          timedOut: attempt.timedOut ?? false,
          scorePercent: attempt.overallScorePercent ?? attempt.scorePercent ?? null,
        } : null,
      };
    }),
    pagination: {
      page,
      pageSize: QUIZ_PAGE_SIZE,
      total,
      pages: Math.ceil(total / QUIZ_PAGE_SIZE),
    },
  });
});

export const getQuiz = asyncHandler(async (req: Request, res: Response) => {
  const guestId = requireGuest(req);
  requireQuizId(req.params.quizId);
  const quiz = await Quiz.findOne({ _id: req.params.quizId, guest: guestId });
  if (!quiz) throw new AppError(404, "Quiz not found.", "QUIZ_NOT_FOUND");

  const attempt = await QuizAttempt.findOne({ quiz: quiz._id, guest: guestId }).sort({ createdAt: -1 });
  const completed = Boolean(attempt?.submittedAt);
  res.json({
    quiz: serializeQuiz(quiz, completed),
    attempt: attempt ? serializeAttempt(attempt) : null,
  });
});

export const createRetake = asyncHandler(async (req: Request, res: Response) => {
  const guestId = requireGuest(req);
  requireQuizId(req.params.quizId);
  const original = await Quiz.findOne({ _id: req.params.quizId, guest: guestId });
  if (!original) throw new AppError(404, "Quiz not found.", "QUIZ_NOT_FOUND");
  const completed = await QuizAttempt.exists({
    quiz: original._id,
    guest: guestId,
    submittedAt: { $exists: true, $ne: null },
  });
  if (!completed) {
    throw new AppError(409, "Complete this quiz before creating a retake.", "QUIZ_NOT_COMPLETED");
  }

  const retake = await Quiz.create({
    guest: guestId,
    document: original.document,
    documentName: original.documentName,
    questionType: original.questionType,
    difficulty: original.difficulty,
    questionCount: original.questionCount,
    mode: original.mode,
    durationSeconds: original.durationSeconds,
    focusTopic: original.focusTopic,
    questions: original.questions.map((question) => ({
      type: question.type,
      prompt: question.prompt,
      topic: question.topic ?? "General",
      options: question.options,
      correctIndex: question.correctIndex,
      explanation: question.explanation,
      suggestedAnswer: question.suggestedAnswer,
      markingGuide: question.markingGuide,
    })),
    retakeOf: original._id,
  });

  res.status(201).json({ quiz: serializeQuizSummary(retake) });
});
