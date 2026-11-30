import assert from "node:assert/strict";
import { test } from "node:test";
import { scoreAttempt, scoreTheoryReview } from "../src/services/quizScoring";

test("scores objective answers and counts unanswered questions as incorrect", () => {
  const score = scoreAttempt([
    { id: "q1", type: "mcq", correctIndex: 2 },
    { id: "q2", type: "mcq", correctIndex: 0 },
    { id: "q3", type: "theory", markingGuide: ["one", "two"] },
  ], [
    { questionId: "q1", selectedIndex: 2 },
  ]);

  assert.deepEqual(score, { mcqTotal: 2, mcqCorrect: 1, scorePercent: 50, theoryTotal: 2 });
});

test("calculates theory self-review and combined percentage", () => {
  const score = scoreTheoryReview([
    { id: "q1", type: "mcq", correctIndex: 2 },
    { id: "q2", type: "theory", markingGuide: ["one", "two", "three"] },
  ], [
    { questionId: "q2", rubricScores: [true, false, true] },
  ], 1, 1);

  assert.equal(score.theoryTotal, 3);
  assert.equal(score.theoryAwarded, 2);
  assert.ok(Math.abs((score.theoryScorePercent ?? 0) - (200 / 3)) < 1e-10);
  assert.equal(score.overallScorePercent, 75);
});
