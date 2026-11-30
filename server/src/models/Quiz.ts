import { Schema, model } from "mongoose";

const questionSchema = new Schema(
  {
    type: { type: String, enum: ["mcq", "theory"], required: true },
    prompt: { type: String, required: true },
    topic: { type: String, maxlength: 120, default: "General" },
    // MCQ only
    options: { type: [String], default: undefined },
    correctIndex: { type: Number, min: 0, max: 3 },
    explanation: { type: String },
    // Theory only
    suggestedAnswer: { type: String },
    markingGuide: { type: [String], default: undefined },
  },
  { _id: true }
);

const quizSchema = new Schema(
  {
    guest: { type: Schema.Types.ObjectId, ref: "GuestUser", required: true, index: true },
    document: { type: Schema.Types.ObjectId, ref: "UploadedDocument", index: true },
    documentName: { type: String, required: true }, // history survives document deletion
    questionType: { type: String, enum: ["mcq", "theory", "mixed"], required: true },
    difficulty: { type: String, enum: ["easy", "medium", "hard"], required: true },
    questionCount: { type: Number, enum: [5, 10, 15, 20], required: true },
    mode: { type: String, enum: ["practice", "exam"], default: "practice" },
    durationSeconds: { type: Number, min: 60 },
    focusTopic: { type: String, maxlength: 120 },
    questions: { type: [questionSchema], required: true },
    retakeOf: { type: Schema.Types.ObjectId, ref: "Quiz" },
  },
  { timestamps: true }
);

export const Quiz = model("Quiz", quizSchema);
