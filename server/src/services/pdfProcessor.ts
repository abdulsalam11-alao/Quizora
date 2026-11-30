import type { PDFDocumentLoadingTask } from "pdfjs-dist";
import { AppError } from "../utils/AppError";
import { extractTopicOutline, TopicOutlineItem } from "./topicExtractor";

const PDF_MAGIC = Buffer.from("%PDF-");
const MAX_HEADER_BYTES = 1024;
const MAX_PDF_PAGES = 500;
const MAX_EXTRACTED_TEXT_CHARS = 1_000_000;

const pdfjs = require("pdfjs-dist/legacy/build/pdf.mjs") as typeof import("pdfjs-dist");

export interface ProcessedPdf {
  pageCount: number;
  text: string;
  topicOutline: TopicOutlineItem[];
}

export async function processPdf(buffer: Buffer): Promise<ProcessedPdf> {
  if (!buffer.length || buffer.subarray(0, MAX_HEADER_BYTES).indexOf(PDF_MAGIC) === -1) {
    throw new AppError(400, "This file is not a valid PDF. Choose a PDF document and try again.", "INVALID_PDF");
  }

  let loadingTask: PDFDocumentLoadingTask | undefined;
  try {
    loadingTask = pdfjs.getDocument({
      data: new Uint8Array(buffer),
      enableXfa: false,
      useSystemFonts: true,
      useWasm: false,
    });
    const pdf = await loadingTask.promise;

    if (pdf.numPages > MAX_PDF_PAGES) {
      throw new AppError(
        413,
        `This PDF has more than ${MAX_PDF_PAGES} pages. Split it into smaller documents and try again.`,
        "PDF_PAGE_LIMIT",
      );
    }

    const pageTexts: string[] = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map((item) => {
          if (!("str" in item)) return "";
          return `${item.str}${item.hasEOL ? "\n" : " "}`;
        })
        .join("");
      pageTexts.push(pageText);
      page.cleanup();
    }

    const text = pageTexts.join("\n").replace(/[ \t]+\n/g, "\n").trim();
    if (text.length > MAX_EXTRACTED_TEXT_CHARS) {
      throw new AppError(
        413,
        "This PDF contains too much text to process at once. Split it into smaller documents and try again.",
        "PDF_TEXT_LIMIT",
      );
    }

    return {
      pageCount: pdf.numPages,
      text,
      topicOutline: extractTopicOutline(text),
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (error instanceof Error && error.name === "PasswordException") {
      throw new AppError(422, "This PDF is password-protected. Remove the password and upload it again.", "PDF_PASSWORD_PROTECTED");
    }
    throw new AppError(
      422,
      "We couldn’t read this PDF. Check that it is not damaged or password-protected, then try again.",
      "PDF_PARSE_FAILED",
    );
  } finally {
    if (loadingTask) await loadingTask.destroy();
  }
}
