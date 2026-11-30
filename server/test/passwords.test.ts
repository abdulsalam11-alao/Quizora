import assert from "node:assert/strict";
import { test } from "node:test";
import { hashPassword, verifyPassword } from "../src/services/passwords";

test("account passwords are salted and verified without storing plaintext", async () => {
  const password = "a-long-test-password-2026";
  const firstHash = await hashPassword(password);
  const secondHash = await hashPassword(password);

  assert.notEqual(firstHash, password);
  assert.notEqual(firstHash, secondHash);
  assert.equal(await verifyPassword(password, firstHash), true);
  assert.equal(await verifyPassword("wrong-password", firstHash), false);
  assert.equal(await verifyPassword(password, "invalid"), false);
});
