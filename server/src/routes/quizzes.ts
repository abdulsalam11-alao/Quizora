import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  getQuiz,
  generateQuiz,
  listQuizzes,
  createRetake,
} from "../controllers/quizController";
import {
  saveAttemptAnswers,
  saveTheoryReview,
  startAttempt,
  submitAttempt,
} from "../controllers/attemptController";
import { requireGuest } from "../middleware/guestAuth";

export const quizzesRouter = Router();

const generationRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: "GENERATION_RATE_LIMIT",
      message: "You’ve reached the question generation limit. Please wait and try again.",
    },
  },
});

quizzesRouter.post("/", requireGuest, generationRateLimit, generateQuiz);
quizzesRouter.get("/", requireGuest, listQuizzes);
quizzesRouter.post("/:quizId/attempts", requireGuest, startAttempt);
quizzesRouter.put("/:quizId/attempts/:attemptId/answers", requireGuest, saveAttemptAnswers);
quizzesRouter.post("/:quizId/attempts/:attemptId/submit", requireGuest, submitAttempt);
quizzesRouter.put("/:quizId/attempts/:attemptId/review", requireGuest, saveTheoryReview);
quizzesRouter.post("/:quizId/retake", requireGuest, createRetake);
quizzesRouter.get("/:quizId", requireGuest, getQuiz);
