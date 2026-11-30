import assert from "node:assert/strict";
import { test } from "node:test";
import { processPdf } from "../src/services/pdfProcessor";
import { AppError } from "../src/utils/AppError";

function createTextPdf(stream: string) {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  ];

  let content = "%PDF-1.7\n";
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(Buffer.byteLength(content));
    content += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }

  const xrefOffset = Buffer.byteLength(content);
  content += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  content += offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  content += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(content);
}

test("extracts PDF text and groups numbered section headings", async () => {
  const pdf = createTextPdf("BT\n/F1 18 Tf\n50 250 Td\n(1 Cells) Tj\n0 -30 Td\n(1.1 Cell Structure) Tj\nET");

  const result = await processPdf(pdf);

  assert.equal(result.pageCount, 1);
  assert.match(result.text, /Cells/);
  assert.deepEqual(result.topicOutline, [{ title: "Cells", subtopics: ["Cell Structure"] }]);
});

test("reports a valid textless PDF without inventing topics", async () => {
  const result = await processPdf(createTextPdf(""));

  assert.equal(result.text, "");
  assert.deepEqual(result.topicOutline, []);
});

test("rejects files without a PDF signature", async () => {
  await assert.rejects(() => processPdf(Buffer.from("not a pdf")), (error: unknown) =>
    error instanceof AppError && error.code === "INVALID_PDF"
  );
});
