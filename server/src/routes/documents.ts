import { Router } from "express";
import rateLimit from "express-rate-limit";
import { createDocument, deleteDocument, listDocuments } from "../controllers/documentController";
import { requireGuest } from "../middleware/guestAuth";
import { pdfUpload } from "../middleware/pdfUpload";

export const documentsRouter = Router();

const uploadRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
});

documentsRouter.get("/", requireGuest, listDocuments);
documentsRouter.post("/", requireGuest, uploadRateLimit, pdfUpload.single("file"), createDocument);
documentsRouter.delete("/:documentId", requireGuest, deleteDocument);
