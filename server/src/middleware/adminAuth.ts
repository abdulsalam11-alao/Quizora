import { createHmac, timingSafeEqual } from "node:crypto";
import { NextFunction, Request, RequestHandler, Response } from "express";
import { Types } from "mongoose";
import { env } from "../config/env";
import { Admin } from "../models";
import { AppError } from "../utils/AppError";

export const ADMIN_COOKIE_NAME = "quizora_admin";
export const ADMIN_SESSION_MAX_AGE = 8 * 60 * 60 * 1000;

export interface AdminSession {
  id: Types.ObjectId;
  username: string;
}

declare global {
  namespace Express {
    interface Request {
      adminUser?: AdminSession;
    }
  }
}

function sign(value: string) {
  return createHmac("sha256", env.ADMIN_JWT_SECRET).update(value).digest("base64url");
}

export function createAdminToken(adminId: string) {
  const payload = Buffer.from(JSON.stringify({
    sub: adminId,
    exp: Date.now() + ADMIN_SESSION_MAX_AGE,
  })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function readAdminId(token: unknown): string | null {
  if (typeof token !== "string") return null;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined) return null;

  const expected = Buffer.from(sign(payload));
  const received = Buffer.from(signature);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;

  try {
    const parsed: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (
      typeof parsed !== "object" || parsed === null ||
      !("sub" in parsed) || typeof parsed.sub !== "string" ||
      !("exp" in parsed) || typeof parsed.exp !== "number" ||
      parsed.exp <= Date.now() || !Types.ObjectId.isValid(parsed.sub)
    ) return null;
    return parsed.sub;
  } catch {
    return null;
  }
}

export const requireAdmin: RequestHandler = async (
  req: Request,
  _res: Response,
  next: NextFunction
) => {
  try {
    const adminId = readAdminId(req.cookies?.[ADMIN_COOKIE_NAME]);
    if (!adminId) {
      return next(new AppError(401, "Sign in with an admin account to continue.", "ADMIN_AUTH_REQUIRED"));
    }

    const admin = await Admin.findById(adminId).select("_id username").lean();
    if (!admin) {
      return next(new AppError(401, "This admin session is no longer valid. Please sign in again.", "ADMIN_SESSION_EXPIRED"));
    }
    req.adminUser = { id: admin._id, username: admin.username };
    return next();
  } catch (error) {
    return next(error);
  }
};
