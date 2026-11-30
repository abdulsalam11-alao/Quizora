import { Schema, model } from "mongoose";

const topicSchema = new Schema(
  {
    title: { type: String, required: true, maxlength: 120 },
    subtopics: { type: [String], default: [] },
  },
  { _id: false }
);

const uploadedDocumentSchema = new Schema(
  {
    guest: { type: Schema.Types.ObjectId, ref: "GuestUser", required: true, index: true },
    originalName: { type: String, required: true, maxlength: 255 },
    sizeBytes: { type: Number, required: true },
    pageCount: { type: Number, default: 0 },
    textLength: { type: Number, default: 0 },
    // Hidden by default so list/admin queries never expose document content.
    extractedText: { type: String, select: false },
    topicOutline: { type: [topicSchema], default: [] },
    topicOutlineVersion: { type: Number, default: 1 },
    status: { type: String, enum: ["processed", "no_text"], required: true },
  },
  { timestamps: true }
);

export const UploadedDocument = model("UploadedDocument", uploadedDocumentSchema);
