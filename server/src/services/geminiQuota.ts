import { MongoServerError } from "mongodb";
import { env } from "../config/env";
import { GeminiUsage } from "../models";
import { AppError } from "../utils/AppError";

export interface QuotaWindow {
  scope: string;
  windowKey: string;
  limit: number;
  expiresAt: Date;
  code: string;
  message: string;
}

function isDuplicateKeyError(error: unknown): error is MongoServerError {
  return error instanceof MongoServerError && error.code === 11000;
}

export function getGeminiPacificDayKey(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const value = (type: "year" | "month" | "day") => parts.find((part) => part.type === type)?.value;
  return `${value("year")}-${value("month")}-${value("day")}`;
}

async function reserveWindow(window: QuotaWindow): Promise<boolean> {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    try {
      const reservation = await GeminiUsage.findOneAndUpdate(
        {
          scope: window.scope,
          windowKey: window.windowKey,
          requestCount: { $lt: window.limit },
        },
        {
          $inc: { requestCount: 1 },
          $setOnInsert: {
            scope: window.scope,
            windowKey: window.windowKey,
            expiresAt: window.expiresAt,
          },
        },
        { upsert: true, new: true }
      );
      if (reservation) return true;
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
      const current = await GeminiUsage.findOne({
        scope: window.scope,
        windowKey: window.windowKey,
      }).select("requestCount").lean();
      if (!current) continue;
      if (current.requestCount >= window.limit) return false;
    }
  }
  return false;
}

async function releaseWindow(window: QuotaWindow) {
  const result = await GeminiUsage.updateOne(
    { scope: window.scope, windowKey: window.windowKey, requestCount: { $gt: 0 } },
    { $inc: { requestCount: -1 } }
  );
  if (result.modifiedCount !== 1) {
    throw new Error(`Could not release Gemini quota reservation for ${window.scope}.`);
  }
}

export async function reserveQuotaWindows(
  windows: QuotaWindow[],
  reserve: (window: QuotaWindow) => Promise<boolean>,
  release: (window: QuotaWindow) => Promise<void>
) {
  const reserved: QuotaWindow[] = [];
  for (const window of windows) {
    let accepted: boolean;
    try {
      accepted = await reserve(window);
    } catch (error) {
      for (const reservedWindow of [...reserved].reverse()) await release(reservedWindow);
      throw error;
    }
    if (!accepted) {
      for (const reservedWindow of [...reserved].reverse()) await release(reservedWindow);
      throw new AppError(429, window.message, window.code);
    }
    reserved.push(window);
  }
}

export async function reserveGeminiRequest(userId: string, now = new Date()) {
  const dayKey = getGeminiPacificDayKey(now);
  const minuteKey = String(Math.floor(now.getTime() / 60_000));
  const dailyExpiry = new Date(now.getTime() + 48 * 60 * 60 * 1000);
  const minuteExpiry = new Date(now.getTime() + 10 * 60 * 1000);
  const windows: QuotaWindow[] = [
    {
      scope: `user-day:${userId}`,
      windowKey: dayKey,
      limit: env.GEMINI_USER_DAILY_LIMIT,
      expiresAt: dailyExpiry,
      code: "AI_USER_DAILY_LIMIT",
      message: "You’ve reached your daily AI quiz limit. Please try again after midnight Pacific time.",
    },
    {
      scope: "global-day",
      windowKey: dayKey,
      limit: env.GEMINI_DAILY_REQUEST_LIMIT,
      expiresAt: dailyExpiry,
      code: "AI_DAILY_LIMIT",
      message: "Quizora has reached today’s shared AI generation limit. Please try again after midnight Pacific time.",
    },
    {
      scope: "global-minute",
      windowKey: minuteKey,
      limit: env.GEMINI_REQUESTS_PER_MINUTE_LIMIT,
      expiresAt: minuteExpiry,
      code: "AI_RATE_LIMIT",
      message: "Quizora is generating quizzes too quickly. Please wait a minute and try again.",
    },
  ];

  await reserveQuotaWindows(windows, reserveWindow, releaseWindow);
}

export async function getGeminiUsage() {
  const now = new Date();
  const dayKey = getGeminiPacificDayKey(now);
  const minuteKey = String(Math.floor(now.getTime() / 60_000));
  const [daily, perMinute] = await Promise.all([
    GeminiUsage.findOne({ scope: "global-day", windowKey: dayKey }).select("requestCount").lean(),
    GeminiUsage.findOne({ scope: "global-minute", windowKey: minuteKey }).select("requestCount").lean(),
  ]);
  const dailyUsed = daily?.requestCount ?? 0;
  const requestsThisMinute = perMinute?.requestCount ?? 0;
  return {
    model: env.GEMINI_MODEL,
    dailyUsed,
    dailyLimit: env.GEMINI_DAILY_REQUEST_LIMIT,
    dailyRemaining: Math.max(0, env.GEMINI_DAILY_REQUEST_LIMIT - dailyUsed),
    userDailyLimit: env.GEMINI_USER_DAILY_LIMIT,
    requestsThisMinute,
    requestsPerMinuteLimit: env.GEMINI_REQUESTS_PER_MINUTE_LIMIT,
    resetsAt: "midnight Pacific time",
  };
}
