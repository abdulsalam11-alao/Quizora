import multer from "multer";
import { env } from "../config/env";
import { AppError } from "../utils/AppError";

const allowedMimeTypes = new Set(["application/pdf", "application/x-pdf", "application/octet-stream"]);

export const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.MAX_UPLOAD_MB * 1024 * 1024,
    files: 1,
    fields: 0,
    parts: 1,
  },
  fileFilter: (_req, file, callback) => {
    const hasPdfExtension = /\.pdf$/i.test(file.originalname);
    const hasAllowedMimeType = !file.mimetype || allowedMimeTypes.has(file.mimetype.toLowerCase());
    if (!hasPdfExtension || !hasAllowedMimeType) {
      callback(new AppError(400, "Only PDF files are supported.", "INVALID_FILE_TYPE"));
      return;
    }
    callback(null, true);
  },
});
