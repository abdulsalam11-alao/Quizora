import { Router } from "express";
import rateLimit from "express-rate-limit";
import { createGuestSession, endGuestSession, getGuestSession, loginAccount, registerAccount } from "../controllers/authController";
import { requireGuest } from "../middleware/guestAuth";

export const authRouter = Router();

const accountAuthLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
});

authRouter.post("/guest", createGuestSession);
authRouter.post("/register", accountAuthLimit, registerAccount);
authRouter.post("/login", accountAuthLimit, loginAccount);
authRouter.get("/session", requireGuest, getGuestSession);
authRouter.post("/logout", endGuestSession);
