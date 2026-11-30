import { Request, Response } from "express";
import { Types } from "mongoose";
import { UploadedDocument } from "../models";
import { processPdf } from "../services/pdfProcessor";
import { extractTopicOutline, TOPIC_OUTLINE_VERSION } from "../services/topicExtractor";
import {
  getDocumentUploadQuota,
  releaseDocumentUploadReservation,
  reserveDocumentUpload,
} from "../services/documentUploadQuota";
import { AppError } from "../utils/AppError";
import { asyncHandler } from "../utils/asyncHandler";

function requireGuestId(req: Request) {
  if (!req.guestUser) {
    throw new AppError(401, "Please start a guest session to continue.", "GUEST_AUTH_REQUIRED");
  }
  return req.guestUser.id;
}

function cleanOriginalName(value: string) {
  return value
    .split(/[\\/]/)
    .pop()
    ?.replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, 255) || "study-material.pdf";
}

function publicDocument(document: {
  _id: Types.ObjectId;
  originalName: string;
  sizeBytes: number;
  pageCount: number;
  textLength: number;
  status: "processed" | "no_text";
  topicOutline: Array<{ title: string; subtopics: string[] }>;
  createdAt: Date;
}) {
  return {
    id: String(document._id),
    originalName: document.originalName,
    sizeBytes: document.sizeBytes,
    pageCount: document.pageCount,
    textLength: document.textLength,
    status: document.status,
    topicOutline: document.topicOutline,
    createdAt: document.createdAt,
  };
}

export const listDocuments = asyncHandler(async (req: Request, res: Response) => {
  const guestId = requireGuestId(req);
  const [documents, uploadQuota] = await Promise.all([
    UploadedDocument.find({ guest: guestId })
      .select("originalName sizeBytes pageCount textLength status topicOutline topicOutlineVersion createdAt")
      .sort({ createdAt: -1 })
      .lean(),
    getDocumentUploadQuota(guestId),
  ]);

  const staleDocuments = documents.filter((document) => document.topicOutlineVersion !== TOPIC_OUTLINE_VERSION);
  const refreshedOutlines = new Map<string, ReturnType<typeof extractTopicOutline>>();

  for (let offset = 0; offset < staleDocuments.length; offset += 10) {
    const batch = staleDocuments.slice(offset, offset + 10);
    const withText = await UploadedDocument.find({
      _id: { $in: batch.map((document) => document._id) },
      guest: guestId,
      topicOutlineVersion: { $ne: TOPIC_OUTLINE_VERSION },
    })
      .select("+extractedText");
    await Promise.all(withText.map(async (document) => {
      const topicOutline = extractTopicOutline(document.extractedText ?? "");
      refreshedOutlines.set(String(document._id), topicOutline);
      document.set("topicOutline", topicOutline);
      document.topicOutlineVersion = TOPIC_OUTLINE_VERSION;
      await document.save();
    }));
  }

  res.json({
    documents: documents.map((document) => ({
      ...publicDocument(document),
      topicOutline: refreshedOutlines.get(String(document._id)) ?? document.topicOutline,
    })),
    uploadQuota,
  });
});

export const createDocument = asyncHandler(async (req: Request, res: Response) => {
  const guestId = requireGuestId(req);
  if (!req.file) {
    throw new AppError(400, "Choose a PDF file to upload.", "FILE_REQUIRED");
  }

  const originalName = cleanOriginalName(req.file.originalname);
  const processed = await processPdf(req.file.buffer);
  const status = processed.text ? "processed" : "no_text";
  const uploadQuota = await reserveDocumentUpload(guestId);
  let document;
  try {
    document = await UploadedDocument.create({
      guest: guestId,
      originalName,
      sizeBytes: req.file.size,
      pageCount: processed.pageCount,
      textLength: processed.text.length,
      extractedText: processed.text,
      topicOutline: processed.topicOutline,
      topicOutlineVersion: TOPIC_OUTLINE_VERSION,
      status,
    });
  } catch (error) {
    await releaseDocumentUploadReservation(guestId);
    throw error;
  }

  res.status(201).json({
    document: publicDocument(document),
    uploadQuota,
    message: status === "processed"
      ? "PDF uploaded and processed."
      : "This PDF has no selectable text. It may be scanned; scanned PDFs are not supported yet.",
  });
});

export const deleteDocument = asyncHandler(async (req: Request, res: Response) => {
  const guestId = requireGuestId(req);
  if (!Types.ObjectId.isValid(req.params.documentId)) {
    throw new AppError(400, "That document ID is invalid.", "INVALID_DOCUMENT_ID");
  }

  const document = await UploadedDocument.findOneAndDelete({
    _id: req.params.documentId,
    guest: guestId,
  });
  if (!document) {
    throw new AppError(404, "Document not found.", "DOCUMENT_NOT_FOUND");
  }

  res.status(204).end();
});
