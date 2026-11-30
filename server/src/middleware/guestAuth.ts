import { createHmac } from "node:crypto";
import { NextFunction, Request, RequestHandler, Response } from "express";
import { Types } from "mongoose";
import { env } from "../config/env";
import { GuestUser } from "../models";
import { AppError } from "../utils/AppError";

export const GUEST_COOKIE_NAME = "quizora_guest";
export const GUEST_SESSION_MAX_AGE = 30 * 24 * 60 * 60 * 1000;

export interface GuestSession {
  id: Types.ObjectId;
  sessionId: string;
  name: string;
  username?: string;
}

declare global {
  namespace Express {
    interface Request {
      guestUser?: GuestSession;
    }
  }
}

export function hashGuestToken(token: string) {
  return createHmac("sha256", env.JWT_SECRET).update(token).digest("hex");
}

export const requireGuest: RequestHandler = async (
  req: Request,
  _res: Response,
  next: NextFunction
) => {
  try {
    const token = req.cookies?.[GUEST_COOKIE_NAME];
    if (typeof token !== "string" || token.length === 0) {
      return next(new AppError(401, "Please start a guest session to continue.", "GUEST_AUTH_REQUIRED"));
    }

    const guest = await GuestUser.findOneAndUpdate(
      { tokenHash: hashGuestToken(token), expiresAt: { $gt: new Date() } },
      { $set: { lastActiveAt: new Date() } },
      { new: true }
    ).select("_id sessionId name username");

    if (!guest) {
      return next(new AppError(401, "Your guest session has expired. Please start again.", "GUEST_SESSION_EXPIRED"));
    }

    req.guestUser = {
      id: guest._id,
      sessionId: guest.sessionId,
      name: guest.name,
      ...(guest.username ? { username: guest.username } : {}),
    };
    return next();
  } catch (error) {
    return next(error);
  }
};
