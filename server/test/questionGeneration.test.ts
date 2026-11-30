import assert from "node:assert/strict";
import { test } from "node:test";
import { AppError } from "../src/utils/AppError";
import { parseGeneratedQuestions } from "../src/services/questionGeneration";

const mcq = {
  type: "mcq",
  prompt: "Which process produces the products described in the material?",
  topic: "Cell biology",
  options: ["Process A", "Process B", "Process C", "Process D"],
  correctIndex: 0,
  explanation: "The material states that process A produces these products.",
  suggestedAnswer: "",
  markingGuide: [],
};

const theory = {
  type: "theory",
  prompt: "Explain how the process works.",
  topic: "Cell biology",
  suggestedAnswer: "The process proceeds through the stages described in the material.",
  markingGuide: ["Identifies the first stage.", "Explains the outcome."],
  options: [],
  correctIndex: 0,
  explanation: "",
};

test("accepts a requested set of valid MCQ and theory questions", () => {
  const questions = Array.from({ length: 5 }, (_, index) => index % 2 === 0 ? mcq : theory);
  const result = parseGeneratedQuestions(JSON.stringify({ questions }), "mixed", 5);

  assert.equal(result.length, 5);
  assert.equal(result.filter((question) => question.type === "mcq").length, 3);
  assert.equal(result.filter((question) => question.type === "theory").length, 2);
});

test("rejects responses with the wrong count or question format", () => {
  assert.throws(
    () => parseGeneratedQuestions(JSON.stringify({ questions: [mcq] }), "mcq", 5),
    (error: unknown) => error instanceof AppError && error.code === "AI_INVALID_RESPONSE",
  );
  assert.throws(
    () => parseGeneratedQuestions(JSON.stringify({ questions: Array(5).fill(mcq) }), "theory", 5),
    (error: unknown) => error instanceof AppError && error.code === "AI_INVALID_RESPONSE",
  );
});

test("rejects malformed or ambiguous MCQ output", () => {
  const duplicateOptions = { ...mcq, options: ["Same", "Same", "Other", "Last"] };
  assert.throws(
    () => parseGeneratedQuestions(JSON.stringify({ questions: Array(5).fill(duplicateOptions) }), "mcq", 5),
    (error: unknown) => error instanceof AppError && error.code === "AI_INVALID_RESPONSE",
  );
  assert.throws(
    () => parseGeneratedQuestions("not json", "mcq", 5),
    (error: unknown) => error instanceof AppError && error.code === "AI_INVALID_RESPONSE",
  );
});
