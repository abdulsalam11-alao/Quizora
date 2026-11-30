import assert from "node:assert/strict";
import { test } from "node:test";
import { getGeminiPacificDayKey, QuotaWindow, reserveQuotaWindows } from "../src/services/geminiQuota";
import { AppError } from "../src/utils/AppError";

test("Gemini daily quota window follows midnight Pacific time", () => {
  assert.equal(getGeminiPacificDayKey(new Date("2026-11-30T07:59:59.000Z")), "2026-11-29");
  assert.equal(getGeminiPacificDayKey(new Date("2026-11-30T08:00:00.000Z")), "2026-11-30");
});

test("Gemini quota admission releases earlier reservations if a later shared cap is exhausted", async () => {
  const windows: QuotaWindow[] = [
    { scope: "user", windowKey: "day", limit: 1, expiresAt: new Date(), code: "USER_LIMIT", message: "user cap" },
    { scope: "global", windowKey: "day", limit: 10, expiresAt: new Date(), code: "GLOBAL_LIMIT", message: "global cap" },
    { scope: "minute", windowKey: "minute", limit: 2, expiresAt: new Date(), code: "RPM_LIMIT", message: "rpm cap" },
  ];
  const reserved: string[] = [];
  const released: string[] = [];

  await assert.rejects(
    reserveQuotaWindows(
      windows,
      async (window) => {
        if (window.scope === "global") return false;
        reserved.push(window.scope);
        return true;
      },
      async (window) => { released.push(window.scope); }
    ),
    (error: unknown) => error instanceof AppError && error.statusCode === 429 && error.code === "GLOBAL_LIMIT"
  );
  assert.deepEqual(reserved, ["user"]);
  assert.deepEqual(released, ["user"]);
});
