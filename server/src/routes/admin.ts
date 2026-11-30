import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  deleteAdminDocument,
  deleteAdminQuiz,
  getAdminStats,
  getAdminUser,
  listAdminDocuments,
  listAdminQuizzes,
  listAdminUsers,
} from "../controllers/adminController";
import { getAdminSession, loginAdmin, logoutAdmin } from "../controllers/adminAuthController";
import { requireAdmin } from "../middleware/adminAuth";

export const adminRouter = Router();

const adminLoginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { code: "ADMIN_LOGIN_RATE_LIMIT", message: "Too many sign-in attempts. Please wait and try again." } },
});

adminRouter.post("/login", adminLoginLimit, loginAdmin);
adminRouter.post("/logout", logoutAdmin);
adminRouter.get("/session", requireAdmin, getAdminSession);
adminRouter.use(requireAdmin);
adminRouter.get("/stats", getAdminStats);
adminRouter.get("/users", listAdminUsers);
adminRouter.get("/users/:userId", getAdminUser);
adminRouter.get("/documents", listAdminDocuments);
adminRouter.delete("/documents/:documentId", deleteAdminDocument);
adminRouter.get("/quizzes", listAdminQuizzes);
adminRouter.delete("/quizzes/:quizId", deleteAdminQuiz);
