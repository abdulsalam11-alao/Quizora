import { randomBytes, randomUUID } from "node:crypto";
import { Request, Response } from "express";
import { MongoServerError } from "mongodb";
import { z } from "zod";
import { isProd } from "../config/env";
import { GuestUser } from "../models";
import { GUEST_COOKIE_NAME, GUEST_SESSION_MAX_AGE, hashGuestToken } from "../middleware/guestAuth";
import { hashPassword, verifyPassword } from "../services/passwords";
import { asyncHandler } from "../utils/asyncHandler";
import { AppError } from "../utils/AppError";

const guestLoginSchema = z.object({
  name: z.string().trim().min(1, "Enter your name to continue.").max(60, "Name must be 60 characters or fewer."),
});

const accountSchema = z.object({
  username: z.string().trim().min(3).max(32).regex(/^[a-zA-Z0-9._-]+$/, "Use letters, numbers, dots, underscores, or hyphens."),
  password: z.string().min(14, "Password must be at least 14 characters.").max(128),
}).strict();

const DUMMY_PASSWORD_HASH = "scrypt$quizora-login-dummy-salt$00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000";

const cookieOptions = {
  httpOnly: true,
  secure: isProd,
  sameSite: isProd ? "none" as const : "lax" as const,
  maxAge: GUEST_SESSION_MAX_AGE,
  path: "/api",
};

export const createGuestSession = asyncHandler(async (req: Request, res: Response) => {
  const { name } = guestLoginSchema.parse(req.body);
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + GUEST_SESSION_MAX_AGE);
  const guest = await GuestUser.create({
    name,
    sessionId: randomUUID(),
    tokenHash: hashGuestToken(token),
    lastActiveAt: new Date(),
    expiresAt,
  });

  res.cookie(GUEST_COOKIE_NAME, token, cookieOptions);
  res.status(201).json({
    user: { name: guest.name, sessionId: guest.sessionId, username: null },
  });
});

export const registerAccount = asyncHandler(async (req: Request, res: Response) => {
  const { username, password } = accountSchema.parse(req.body);
  const normalizedUsername = username.toLowerCase();
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + GUEST_SESSION_MAX_AGE);
  let user;
  try {
    user = await GuestUser.create({
      name: username,
      username: normalizedUsername,
      passwordHash: await hashPassword(password),
      sessionId: randomUUID(),
      tokenHash: hashGuestToken(token),
      lifetimeDocumentUploads: 0,
      lastActiveAt: new Date(),
      expiresAt,
    });
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      throw new AppError(409, "That username is already in use.", "USERNAME_TAKEN");
    }
    throw error;
  }

  res.cookie(GUEST_COOKIE_NAME, token, cookieOptions);
  res.status(201).json({
    user: { name: user.name, username: user.username, sessionId: user.sessionId },
  });
});

export const loginAccount = asyncHandler(async (req: Request, res: Response) => {
  const { username, password } = accountSchema.parse(req.body);
  const user = await GuestUser.findOne({ username: username.toLowerCase() }).select("+passwordHash");
  const validPassword = await verifyPassword(password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);
  if (!user || !validPassword) {
    throw new AppError(401, "The username or password is incorrect.", "INVALID_CREDENTIALS");
  }

  const token = randomBytes(32).toString("base64url");
  user.tokenHash = hashGuestToken(token);
  user.expiresAt = new Date(Date.now() + GUEST_SESSION_MAX_AGE);
  user.lastActiveAt = new Date();
  await user.save();
  res.cookie(GUEST_COOKIE_NAME, token, cookieOptions);
  res.json({ user: { name: user.name, username: user.username, sessionId: user.sessionId } });
});

export const getGuestSession = asyncHandler(async (req: Request, res: Response) => {
  if (!req.guestUser) {
    throw new AppError(401, "Please start a guest session to continue.", "GUEST_AUTH_REQUIRED");
  }
  res.json({
    user: {
      name: req.guestUser.name,
      username: req.guestUser.username ?? null,
      sessionId: req.guestUser.sessionId,
    },
  });
});

export const endGuestSession = asyncHandler(async (req: Request, res: Response) => {
  const token = req.cookies?.[GUEST_COOKIE_NAME];
  if (typeof token === "string" && token.length > 0) {
    await GuestUser.updateOne(
      { tokenHash: hashGuestToken(token) },
      { $set: { expiresAt: new Date(), lastActiveAt: new Date() } }
    );
  }
  res.clearCookie(GUEST_COOKIE_NAME, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: "/api",
  });
  res.status(204).end();
});
