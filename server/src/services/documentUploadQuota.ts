import { Types } from "mongoose";
import { GuestUser, UploadedDocument } from "../models";
import { AppError } from "../utils/AppError";

export const MAX_LIFETIME_DOCUMENT_UPLOADS = 5;

export interface DocumentUploadQuota {
  used: number;
  limit: number;
  remaining: number;
}

async function ensureUploadCount(userId: Types.ObjectId): Promise<number> {
  let user = await GuestUser.findById(userId).select("lifetimeDocumentUploads").lean();
  if (!user) {
    throw new AppError(401, "Please start a session to continue.", "GUEST_AUTH_REQUIRED");
  }

  if (typeof user.lifetimeDocumentUploads !== "number") {
    const existingUploads = await UploadedDocument.countDocuments({ guest: userId });
    await GuestUser.updateOne(
      { _id: userId, lifetimeDocumentUploads: { $exists: false } },
      { $set: { lifetimeDocumentUploads: existingUploads } }
    );
    user = await GuestUser.findById(userId).select("lifetimeDocumentUploads").lean();
    if (!user || typeof user.lifetimeDocumentUploads !== "number") {
      throw new Error("Could not initialize the lifetime document upload count.");
    }
  }
  return user.lifetimeDocumentUploads;
}

function quota(used: number): DocumentUploadQuota {
  return {
    used,
    limit: MAX_LIFETIME_DOCUMENT_UPLOADS,
    remaining: Math.max(0, MAX_LIFETIME_DOCUMENT_UPLOADS - used),
  };
}

export async function getDocumentUploadQuota(userId: Types.ObjectId) {
  return quota(await ensureUploadCount(userId));
}

export async function reserveDocumentUpload(userId: Types.ObjectId) {
  await ensureUploadCount(userId);
  const updatedUser = await GuestUser.findOneAndUpdate(
    { _id: userId, lifetimeDocumentUploads: { $lt: MAX_LIFETIME_DOCUMENT_UPLOADS } },
    { $inc: { lifetimeDocumentUploads: 1 } },
    { new: true }
  ).select("lifetimeDocumentUploads");

  if (!updatedUser) {
    throw new AppError(
      429,
      "You’ve reached the lifetime limit of five document uploads for this account.",
      "DOCUMENT_UPLOAD_LIMIT"
    );
  }
  return quota(updatedUser.lifetimeDocumentUploads);
}

export async function releaseDocumentUploadReservation(userId: Types.ObjectId) {
  const result = await GuestUser.updateOne(
    { _id: userId, lifetimeDocumentUploads: { $gt: 0 } },
    { $inc: { lifetimeDocumentUploads: -1 } }
  );
  if (result.modifiedCount !== 1) {
    throw new Error("Could not release the document upload reservation.");
  }
}
