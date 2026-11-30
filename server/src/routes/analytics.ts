import { Router } from "express";
import { getAnalytics } from "../controllers/analyticsController";
import { requireGuest } from "../middleware/guestAuth";

export const analyticsRouter = Router();

analyticsRouter.get("/", requireGuest, getAnalytics);
