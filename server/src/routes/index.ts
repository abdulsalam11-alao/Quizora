import { Router } from "express";
import { authRouter } from "./auth";
import { adminRouter } from "./admin";
import { analyticsRouter } from "./analytics";
import { dashboardRouter } from "./dashboard";
import { documentsRouter } from "./documents";
import { healthRouter } from "./health";
import { quizzesRouter } from "./quizzes";

export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/admin", adminRouter);
apiRouter.use("/analytics", analyticsRouter);
apiRouter.use("/dashboard", dashboardRouter);
apiRouter.use("/documents", documentsRouter);
apiRouter.use("/quizzes", quizzesRouter);
