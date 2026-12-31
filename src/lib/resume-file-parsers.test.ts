import { Document, Packer, Paragraph } from "docx";
import { jsPDF } from "jspdf";
import { describe, expect, it } from "vitest";

import {
  decodeTextBuffer,
  extractPdfText,
  extractWordText,
  hasExtractableText,
  normalizeExtractedText,
} from "./resume-file-parsers";

describe("resume file parsers", () => {
  it("extracts text from a text-based PDF", async () => {
    const pdf = new jsPDF();
    pdf.text("Resume parser test 123", 20, 20);
    const text = await extractPdfText(Buffer.from(pdf.output("arraybuffer")));

    expect(text).toContain("Resume parser test 123");
  });

  it("extracts text from a DOCX file", async () => {
    const document = new Document({
      sections: [{ children: [new Paragraph("Resume parser test 456")] }],
    });
    const text = await extractWordText(await Packer.toBuffer(document));

    expect(text).toContain("Resume parser test 456");
  });

  it("normalizes parser whitespace and null characters", () => {
    expect(normalizeExtractedText("第一行\u0000  \r\n\r\n\r\n第二行")).toBe("第一行\n\n第二行");
  });

  it("decodes UTF-16 and GB18030 text files instead of assuming UTF-8", () => {
    const utf16 = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from("问：Redis 为什么快？", "utf16le")]);
    expect(decodeTextBuffer(utf16)).toBe("问：Redis 为什么快？");

    const gbk = Buffer.from([0xce, 0xca, 0xa3, 0xba, 0x20, 0x52, 0x65, 0x64, 0x69, 0x73]); // 问：Redis
    expect(decodeTextBuffer(gbk)).toBe("问： Redis");
  });

  it("treats whitespace or symbol-only extractions as empty", () => {
    expect(hasExtractableText("   \n\t")).toBe(false);
    expect(hasExtractableText("1 2")).toBe(false);
    expect(hasExtractableText("Redis 为什么快？")).toBe(true);
  });
});
