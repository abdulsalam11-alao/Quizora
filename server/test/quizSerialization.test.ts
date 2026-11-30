import assert from "node:assert/strict";
import { test } from "node:test";
import { Types } from "mongoose";
import { serializeQuiz } from "../src/services/quizSerialization";

const quiz = {
  _id: new Types.ObjectId(),
  documentName: "Study notes.pdf",
  questionType: "mcq",
  difficulty: "medium",
  questionCount: 5,
  mode: "exam",
  durationSeconds: 600,
  createdAt: new Date("2026-01-01T10:00:00.000Z"),
  questions: [{
    _id: new Types.ObjectId(),
    type: "mcq",
    topic: "Cell biology",
    prompt: "What controls movement into a cell?",
    options: ["Membrane", "Nucleus", "Ribosome", "Mitochondrion"],
    correctIndex: 0,
    explanation: "The membrane controls movement across the cell boundary.",
  }],
};

test("hides the answer key until a quiz is completed", () => {
  const takingQuiz = serializeQuiz(quiz);
  const resultsQuiz = serializeQuiz(quiz, true);

  assert.equal("correctIndex" in takingQuiz.questions[0], false);
  assert.equal("explanation" in takingQuiz.questions[0], false);
  assert.equal(resultsQuiz.questions[0].correctIndex, 0);
  assert.equal(resultsQuiz.questions[0].explanation, "The membrane controls movement across the cell boundary.");
});
