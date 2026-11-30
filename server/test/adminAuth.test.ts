import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { test } from "node:test";
import { createAdminToken, readAdminId } from "../src/middleware/adminAuth";
import { env } from "../src/config/env";

test("admin session tokens are signed and accept only unexpired valid admin IDs", () => {
  const adminId = randomBytes(12).toString("hex");
  const token = createAdminToken(adminId);
  assert.equal(readAdminId(token), adminId);
  const [payload, signature] = token.split(".");
  assert.equal(readAdminId(`${payload}.${signature}x`), null);
  const expiredPayload = Buffer.from(JSON.stringify({ sub: adminId, exp: Date.now() - 1 })).toString("base64url");
  const expiredSignature = createHmac("sha256", env.ADMIN_JWT_SECRET).update(expiredPayload).digest("base64url");
  assert.equal(readAdminId(`${expiredPayload}.${expiredSignature}`), null);
  assert.equal(readAdminId("not-a-token"), null);
});
