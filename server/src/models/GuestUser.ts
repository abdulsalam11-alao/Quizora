import { Schema, model } from "mongoose";

// The raw session token lives only in the user's httpOnly cookie.
// We store a keyed HMAC, so a database leak cannot be used to impersonate guests.
const guestUserSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    username: { type: String, trim: true, lowercase: true, minlength: 3, maxlength: 32, unique: true, sparse: true },
    passwordHash: { type: String, select: false },
    sessionId: { type: String, required: true, unique: true }, // public unique id (uuid)
    tokenHash: { type: String, required: true, unique: true, select: false },
    lifetimeDocumentUploads: { type: Number, min: 0, default: 0 },
    lastActiveAt: { type: Date, default: Date.now, index: true },
    expiresAt: { type: Date, required: true, index: true },
  },
  { timestamps: true } // createdAt = first login
);

export const GuestUser = model("GuestUser", guestUserSchema);
