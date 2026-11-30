import { Request, Response } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { GuestUser, Quiz, QuizAttempt, UploadedDocument } from "../models";
import { getGeminiUsage } from "../services/geminiQuota";
import { AppError } from "../utils/AppError";
import { asyncHandler } from "../utils/asyncHandler";

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  q: z.string().trim().max(100).default(""),
});

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parsePage(query: Request["query"]) {
  return paginationSchema.parse(query);
}

function validateId(value: string, label: string) {
  if (!Types.ObjectId.isValid(value)) {
    throw new AppError(400, `That ${label} ID is invalid.`, `INVALID_${label.toUpperCase()}_ID`);
  }
}

export const getAdminStats = asyncHandler(async (_req: Request, res: Response) => {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [
    totalUsers,
    activeUsers,
    totalDocuments,
    totalQuizzes,
    totalAttempts,
    completedAttempts,
    scoreSummary,
    geminiUsage,
  ] = await Promise.all([
    GuestUser.countDocuments(),
    GuestUser.countDocuments({ lastActiveAt: { $gte: thirtyDaysAgo } }),
    UploadedDocument.countDocuments(),
    Quiz.countDocuments(),
    QuizAttempt.countDocuments(),
    QuizAttempt.countDocuments({ submittedAt: { $exists: true, $ne: null } }),
    QuizAttempt.aggregate([
      { $match: { submittedAt: { $exists: true, $ne: null }, $or: [{ overallScorePercent: { $ne: null } }, { scorePercent: { $ne: null } }] } },
      { $group: { _id: null, average: { $avg: { $ifNull: ["$overallScorePercent", "$scorePercent"] } } } },
    ]),
    getGeminiUsage(),
  ]);
  res.json({
    stats: {
      totalUsers,
      activeUsers,
      totalDocuments,
      totalQuizzes,
      totalAttempts,
      completedAttempts,
      averageScore: scoreSummary[0]?.average ?? null,
      geminiUsage,
    },
  });
});

export const listAdminUsers = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, q } = parsePage(req.query);
  const filter = q ? { name: { $regex: escapeRegex(q), $options: "i" } } : {};
  const [total, users] = await Promise.all([
    GuestUser.countDocuments(filter),
    GuestUser.find(filter)
      .select("name sessionId lastActiveAt expiresAt createdAt")
      .sort({ lastActiveAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);
  const userIds = users.map((user) => user._id);
  const [documentCounts, quizCounts, attemptCounts] = await Promise.all([
    UploadedDocument.aggregate([{ $match: { guest: { $in: userIds } } }, { $group: { _id: "$guest", count: { $sum: 1 } } }]),
    Quiz.aggregate([{ $match: { guest: { $in: userIds } } }, { $group: { _id: "$guest", count: { $sum: 1 } } }]),
    QuizAttempt.aggregate([{ $match: { guest: { $in: userIds } } }, { $group: { _id: "$guest", count: { $sum: 1 } } }]),
  ]);
  const counts = (entries: Array<{ _id: Types.ObjectId; count: number }>) =>
    new Map(entries.map((entry) => [String(entry._id), entry.count]));
  const docsByUser = counts(documentCounts);
  const quizzesByUser = counts(quizCounts);
  const attemptsByUser = counts(attemptCounts);

  res.json({
    users: users.map((user) => ({
      id: String(user._id),
      name: user.name,
      sessionId: user.sessionId,
      lastActiveAt: user.lastActiveAt,
      expiresAt: user.expiresAt,
      createdAt: user.createdAt,
      documentCount: docsByUser.get(String(user._id)) ?? 0,
      quizCount: quizzesByUser.get(String(user._id)) ?? 0,
      attemptCount: attemptsByUser.get(String(user._id)) ?? 0,
    })),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

export const getAdminUser = asyncHandler(async (req: Request, res: Response) => {
  validateId(req.params.userId, "user");
  const user = await GuestUser.findById(req.params.userId)
    .select("name sessionId lastActiveAt expiresAt createdAt")
    .lean();
  if (!user) throw new AppError(404, "User not found.", "USER_NOT_FOUND");

  const [documents, quizzes] = await Promise.all([
    UploadedDocument.find({ guest: user._id })
      .select("originalName sizeBytes pageCount textLength status createdAt")
      .sort({ createdAt: -1 })
      .lean(),
    Quiz.find({ guest: user._id })
      .select("documentName questionType difficulty questionCount mode createdAt")
      .sort({ createdAt: -1 })
      .lean(),
  ]);
  res.json({
    user: {
      id: String(user._id),
      name: user.name,
      sessionId: user.sessionId,
      lastActiveAt: user.lastActiveAt,
      expiresAt: user.expiresAt,
      createdAt: user.createdAt,
    },
    documents: documents.map((document) => ({
      id: String(document._id),
      originalName: document.originalName,
      sizeBytes: document.sizeBytes,
      pageCount: document.pageCount,
      textLength: document.textLength,
      status: document.status,
      createdAt: document.createdAt,
    })),
    quizzes: quizzes.map((quiz) => ({
      id: String(quiz._id),
      documentName: quiz.documentName,
      questionType: quiz.questionType,
      difficulty: quiz.difficulty,
      questionCount: quiz.questionCount,
      mode: quiz.mode ?? "practice",
      createdAt: quiz.createdAt,
    })),
  });
});

export const listAdminDocuments = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, q } = parsePage(req.query);
  const filter = q ? { originalName: { $regex: escapeRegex(q), $options: "i" } } : {};
  const [total, documents] = await Promise.all([
    UploadedDocument.countDocuments(filter),
    UploadedDocument.find(filter)
      .select("guest originalName sizeBytes pageCount textLength status createdAt")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);
  const owners = await GuestUser.find({ _id: { $in: documents.map((document) => document.guest) } })
    .select("name")
    .lean();
  const ownerNames = new Map(owners.map((owner) => [String(owner._id), owner.name]));
  res.json({
    documents: documents.map((document) => ({
      id: String(document._id),
      ownerId: String(document.guest),
      ownerName: ownerNames.get(String(document.guest)) ?? "Unknown user",
      originalName: document.originalName,
      sizeBytes: document.sizeBytes,
      pageCount: document.pageCount,
      textLength: document.textLength,
      status: document.status,
      createdAt: document.createdAt,
    })),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

export const deleteAdminDocument = asyncHandler(async (req: Request, res: Response) => {
  validateId(req.params.documentId, "document");
  const deleted = await UploadedDocument.findByIdAndDelete(req.params.documentId);
  if (!deleted) throw new AppError(404, "Document not found.", "DOCUMENT_NOT_FOUND");
  res.status(204).end();
});

export const listAdminQuizzes = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, q } = parsePage(req.query);
  const filter = q ? { documentName: { $regex: escapeRegex(q), $options: "i" } } : {};
  const [total, quizzes] = await Promise.all([
    Quiz.countDocuments(filter),
    Quiz.find(filter)
      .select("guest documentName questionType difficulty questionCount mode createdAt")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);
  const userIds = [...new Set(quizzes.map((quiz) => String(quiz.guest)))];
  const [owners, attempts] = await Promise.all([
    GuestUser.find({ _id: { $in: userIds } }).select("name").lean(),
    QuizAttempt.aggregate([
      { $match: { quiz: { $in: quizzes.map((quiz) => quiz._id) } } },
      { $group: { _id: "$quiz", attempts: { $sum: 1 }, completed: { $sum: { $cond: [{ $ne: ["$submittedAt", null] }, 1, 0] } } } },
    ]),
  ]);
  const ownerNames = new Map(owners.map((owner) => [String(owner._id), owner.name]));
  const attemptCounts = new Map(attempts.map((entry: { _id: Types.ObjectId; attempts: number; completed: number }) => [
    String(entry._id), { attempts: entry.attempts, completed: entry.completed },
  ]));
  res.json({
    quizzes: quizzes.map((quiz) => ({
      id: String(quiz._id),
      ownerName: ownerNames.get(String(quiz.guest)) ?? "Unknown user",
      documentName: quiz.documentName,
      questionType: quiz.questionType,
      difficulty: quiz.difficulty,
      questionCount: quiz.questionCount,
      mode: quiz.mode ?? "practice",
      createdAt: quiz.createdAt,
      ...(attemptCounts.get(String(quiz._id)) ?? { attempts: 0, completed: 0 }),
    })),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

export const deleteAdminQuiz = asyncHandler(async (req: Request, res: Response) => {
  validateId(req.params.quizId, "quiz");
  const quiz = await Quiz.findByIdAndDelete(req.params.quizId);
  if (!quiz) throw new AppError(404, "Quiz not found.", "QUIZ_NOT_FOUND");
  await QuizAttempt.deleteMany({ quiz: quiz._id });
  res.status(204).end();
});
