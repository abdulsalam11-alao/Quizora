import assert from "node:assert/strict";
import { test } from "node:test";
import { isAllowedMutationOrigin } from "../src/middleware/validateMutationOrigin";

const frontendOrigin = "https://quizora-1-qcyb.onrender.com";

test("mutation origin accepts only the configured production frontend", () => {
  assert.equal(isAllowedMutationOrigin(frontendOrigin, true, frontendOrigin), true);
  assert.equal(isAllowedMutationOrigin("https://attacker.example", true, frontendOrigin), false);
  assert.equal(isAllowedMutationOrigin(undefined, true, frontendOrigin), false);
});

test("mutation origin allows origin-less requests outside production", () => {
  assert.equal(isAllowedMutationOrigin(undefined, false, frontendOrigin), true);
  assert.equal(isAllowedMutationOrigin("https://attacker.example", false, frontendOrigin), false);
});
