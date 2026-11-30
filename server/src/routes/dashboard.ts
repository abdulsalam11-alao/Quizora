import { Router } from "express";
import { getDashboard } from "../controllers/dashboardController";
import { requireGuest } from "../middleware/guestAuth";

export const dashboardRouter = Router();

dashboardRouter.get("/", requireGuest, getDashboard);
