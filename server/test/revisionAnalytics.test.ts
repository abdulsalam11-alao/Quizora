import assert from "node:assert/strict";
import { test } from "node:test";
import { identifyWeakTopics } from "../src/services/revisionAnalytics";

test("identifies low-performing topics and points to a source quiz for revision", () => {
  const weakTopics = identifyWeakTopics([
    {
      id: "quiz-1",
      documentId: "doc-1",
      documentName: "Biology.pdf",
      questions: [
        { id: "q1", type: "mcq", topic: "Cell biology", correctIndex: 1 },
        { id: "q2", type: "mcq", topic: "Genetics", correctIndex: 0 },
      ],
    },
  ], [{
    id: "attempt-1",
    quizId: "quiz-1",
    submittedAt: "2026-01-01T10:00:00.000Z",
    answers: [
      { questionId: "q1", selectedIndex: 0 },
      { questionId: "q2", selectedIndex: 0 },
    ],
  }], new Set(["doc-1"]));

  assert.deepEqual(weakTopics, [{
    topic: "Cell biology",
    accuracy: 0,
    questionsReviewed: 1,
    quizId: "quiz-1",
    documentId: "doc-1",
    documentName: "Biology.pdf",
  }]);
});

test("includes self-reviewed theory criteria in topic accuracy", () => {
  const weakTopics = identifyWeakTopics([
    {
      id: "quiz-1",
      documentName: "Physics.pdf",
      questions: [{ id: "q1", type: "theory", topic: "Wave motion", markingGuide: ["a", "b", "c"] }],
    },
  ], [{
    id: "attempt-1",
    quizId: "quiz-1",
    submittedAt: "2026-01-01T10:00:00.000Z",
    answers: [{ questionId: "q1", markingGuideChecks: [true, false, false] }],
  }], new Set());

  assert.equal(weakTopics[0].topic, "Wave motion");
  assert.equal(weakTopics[0].accuracy, 33);
  assert.equal(weakTopics[0].questionsReviewed, 3);
  assert.equal(weakTopics[0].documentId, null);
});
