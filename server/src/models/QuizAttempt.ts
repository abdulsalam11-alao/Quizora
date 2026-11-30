import { Schema, model } from "mongoose";

const answerSchema = new Schema(
  {
    questionId: { type: Schema.Types.ObjectId, required: true },
    selectedIndex: { type: Number, min: 0, max: 3 }, // MCQ
    text: { type: String, maxlength: 5000 }, // theory
    markingGuideChecks: { type: [Boolean] },
  },
  { _id: false }
);

const quizAttemptSchema = new Schema(
  {
    quiz: { type: Schema.Types.ObjectId, ref: "Quiz", required: true, index: true },
    guest: { type: Schema.Types.ObjectId, ref: "GuestUser", required: true, index: true },
    startedAt: { type: Date },
    expiresAt: { type: Date },
    answers: { type: [answerSchema], default: [] },
    mcqTotal: { type: Number, default: 0 },
    mcqCorrect: { type: Number, default: 0 },
    scorePercent: { type: Number, default: null }, // null for theory-only quizzes
    theoryTotal: { type: Number, default: 0 },
    theoryAwarded: { type: Number, default: null },
    theoryScorePercent: { type: Number, default: null },
    overallScorePercent: { type: Number, default: null },
    theoryReviewedAt: { type: Date },
    timedOut: { type: Boolean, default: false },
    submittedAt: { type: Date },
  },
  { timestamps: true }
);

// One submission per guest per quiz (blocks duplicate submits). Retakes create a new Quiz document.
quizAttemptSchema.index(
  { quiz: 1, guest: 1 },
  { unique: true, partialFilterExpression: { submittedAt: { $exists: true } } }
);

export const QuizAttempt = model("QuizAttempt", quizAttemptSchema);
