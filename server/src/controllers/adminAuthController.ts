import { Request, Response } from "express";
import { z } from "zod";
import { isProd } from "../config/env";
import { Admin } from "../models";
import { ADMIN_COOKIE_NAME, ADMIN_SESSION_MAX_AGE, createAdminToken } from "../middleware/adminAuth";
import { verifyPassword } from "../services/passwords";
import { AppError } from "../utils/AppError";
import { asyncHandler } from "../utils/asyncHandler";

const loginSchema = z.object({
  username: z.string().trim().min(1).max(100),
  password: z.string().min(1).max(1024),
}).strict();

const adminCookieOptions = {
  httpOnly: true,
  secure: isProd,
  sameSite: isProd ? "none" as const : "strict" as const,
  maxAge: ADMIN_SESSION_MAX_AGE,
  path: "/api",
};

export const loginAdmin = asyncHandler(async (req: Request, res: Response) => {
  const { username, password } = loginSchema.parse(req.body);
  const admin = await Admin.findOne({ username: username.toLowerCase() }).select("+passwordHash");
  const validPassword = await verifyPassword(
    password,
    admin?.passwordHash ?? "scrypt$quizora-admin-login-dummy-salt$00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000"
  );
  if (!admin || !validPassword) {
    throw new AppError(401, "The username or password is incorrect.", "INVALID_ADMIN_CREDENTIALS");
  }

  admin.lastLoginAt = new Date();
  await admin.save();
  res.cookie(ADMIN_COOKIE_NAME, createAdminToken(String(admin._id)), adminCookieOptions);
  res.json({ admin: { id: String(admin._id), username: admin.username } });
});

export const getAdminSession = asyncHandler(async (req: Request, res: Response) => {
  if (!req.adminUser) {
    throw new AppError(401, "Sign in with an admin account to continue.", "ADMIN_AUTH_REQUIRED");
  }
  res.json({ admin: { id: String(req.adminUser.id), username: req.adminUser.username } });
});

export const logoutAdmin = asyncHandler(async (_req: Request, res: Response) => {
  res.clearCookie(ADMIN_COOKIE_NAME, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "strict",
    path: "/api",
  });
  res.status(204).end();
});
