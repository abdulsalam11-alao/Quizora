import { Schema, model } from "mongoose";

const geminiUsageSchema = new Schema(
  {
    scope: { type: String, required: true },
    windowKey: { type: String, required: true },
    requestCount: { type: Number, required: true, min: 0 },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false }
);

geminiUsageSchema.index({ scope: 1, windowKey: 1 }, { unique: true });
geminiUsageSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const GeminiUsage = model("GeminiUsage", geminiUsageSchema);
