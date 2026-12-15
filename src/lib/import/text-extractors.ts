import { extractText } from "unpdf";
import { listZipEntries, readZipEntryText } from "@/lib/import/zip-reader";

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&#(\d+);/g, (_m, dec: string) =>
      String.fromCodePoint(Number(dec))
    )
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex: string) =>
      String.fromCodePoint(parseInt(hex, 16))
    );
}

/**
 * Trích xuất văn bản thuần từ file Word (.docx) theo từng đoạn (`<w:p>`),
 * giữ cả nội dung văn bản (`<w:t>`) lẫn chữ trong công thức OMML (`<m:t>`).
 */
export function extractTextFromDocx(buf: Buffer): string {
  const docXml = readZipEntryText(buf, "word/document.xml");
  if (!docXml) {
    throw new Error("Không tìm thấy word/document.xml trong file DOCX.");
  }

  const lines: string[] = [];
  const paragraphRegex = /<w:p(?:\s[^>]*)?>([\s\S]*?)<\/w:p>/g;
  let pMatch: RegExpExecArray | null;

  while ((pMatch = paragraphRegex.exec(docXml)) !== null) {
    const pXml = pMatch[1]
      .replace(/<w:br\b[^>]*\/>/g, "\n")
      .replace(/<w:tab\b[^>]*\/>/g, "\t");

    const parts: string[] = [];
    const textTagRegex = /<(?:w:t|m:t)(?:\s[^>]*)?>([\s\S]*?)<\/(?:w:t|m:t)>/g;
    let tMatch: RegExpExecArray | null;
    while ((tMatch = textTagRegex.exec(pXml)) !== null) {
      parts.push(decodeXmlEntities(tMatch[1]));
    }

    const line = parts.join("").normalize("NFC").trim();
    if (line.length > 0) {
      lines.push(line);
    }
  }

  return lines.join("\n").normalize("NFC");
}

function detectCsvDelimiter(text: string): "," | ";" {
  const firstLine = text.split(/\r?\n/).find((l) => l.trim().length > 0) || "";
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semiCount = (firstLine.match(/;/g) || []).length;
  return semiCount > commaCount && commaCount === 0 ? ";" : ",";
}

/**
 * Đọc CSV (RFC-4180 cơ bản, hỗ trợ BOM UTF-8, ô trong ngoặc kép `""` và dấu `;` hoặc `,`).
 */
export function extractRowsFromCsv(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, "").normalize("NFC");
  if (!text.trim()) return [];

  const delimiter = detectCsvDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\r" && text[i + 1] === "\n") {
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = "";
      i += 1;
    } else if (ch === "\n" || ch === "\r") {
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) {
    rows.push(row);
  }

  return rows;
}

function colRefToIndex(ref: string): number {
  const letters = ref.replace(/[^A-Z]/gi, "").toUpperCase();
  if (!letters) return 0;
  let col = 0;
  for (let i = 0; i < letters.length; i++) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, col - 1);
}

/**
 * Đọc bảng tính đầu tiên từ file Excel (.xlsx) thông qua ZIP + XML chuẩn Office Open XML.
 */
export function extractRowsFromXlsx(buf: Buffer): string[][] {
  const entries = listZipEntries(buf);
  const sheetPath =
    entries.find((e) => e === "xl/worksheets/sheet1.xml") ||
    entries
      .filter((e) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(e))
      .sort()[0];

  if (!sheetPath) {
    throw new Error("Không tìm thấy sheet dữ liệu trong file XLSX.");
  }

  // Đọc bảng sharedStrings (nếu có)
  const sharedStrings: string[] = [];
  const sharedXml = readZipEntryText(buf, "xl/sharedStrings.xml");
  if (sharedXml) {
    const siRegex = /<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g;
    let siMatch: RegExpExecArray | null;
    while ((siMatch = siRegex.exec(sharedXml)) !== null) {
      const tParts: string[] = [];
      const tRegex = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
      let tMatch: RegExpExecArray | null;
      while ((tMatch = tRegex.exec(siMatch[1])) !== null) {
        tParts.push(decodeXmlEntities(tMatch[1]));
      }
      sharedStrings.push(tParts.join("").normalize("NFC"));
    }
  }

  const sheetXml = readZipEntryText(buf, sheetPath);
  if (!sheetXml) {
    throw new Error("Không thể đọc nội dung sheet Excel.");
  }

  const rows: string[][] = [];
  const rowRegex = /<row(?:\s[^>]*)?>([\s\S]*?)<\/row>/g;
  let rowMatch: RegExpExecArray | null;

  while ((rowMatch = rowRegex.exec(sheetXml)) !== null) {
    const cells: string[] = [];
    const cellRegex = /<c\b([^>]*)>([\s\S]*?)<\/c>/g;
    let cellMatch: RegExpExecArray | null;
    let fallbackCol = 0;

    while ((cellMatch = cellRegex.exec(rowMatch[1])) !== null) {
      const attrs = cellMatch[1];
      const inner = cellMatch[2];
      const refMatch = attrs.match(/\br="([A-Z]+\d+)"/i);
      const colIdx = refMatch ? colRefToIndex(refMatch[1]) : fallbackCol;
      fallbackCol = colIdx + 1;

      const typeMatch = attrs.match(/\bt="([^"]+)"/i);
      const cellType = typeMatch ? typeMatch[1] : "";

      let value = "";
      if (cellType === "s") {
        const vMatch = inner.match(/<v[^>]*>([\s\S]*?)<\/v>/);
        const idx = vMatch ? Number(vMatch[1].trim()) : -1;
        value = idx >= 0 && idx < sharedStrings.length ? sharedStrings[idx] : "";
      } else if (cellType === "inlineStr") {
        const tParts: string[] = [];
        const tRegex = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
        let tMatch: RegExpExecArray | null;
        while ((tMatch = tRegex.exec(inner)) !== null) {
          tParts.push(decodeXmlEntities(tMatch[1]));
        }
        value = tParts.join("");
      } else if (cellType === "b") {
        const vMatch = inner.match(/<v[^>]*>([\s\S]*?)<\/v>/);
        value = vMatch && vMatch[1].trim() === "1" ? "TRUE" : "FALSE";
      } else {
        const vMatch = inner.match(/<v[^>]*>([\s\S]*?)<\/v>/);
        value = vMatch ? decodeXmlEntities(vMatch[1]) : "";
      }

      while (cells.length <= colIdx) {
        cells.push("");
      }
      cells[colIdx] = value.normalize("NFC").trim();
    }

    if (cells.some((c) => c.length > 0)) {
      rows.push(cells);
    }
  }

  return rows;
}

/**
 * Trích xuất văn bản từ PDF bằng `unpdf`. Nếu chữ trích được quá ít (< 20 ký tự),
 * đánh dấu `isLikelyScan: true` để báo rõ cần OCR.
 */
export async function extractTextFromPdf(buf: Buffer): Promise<{
  text: string;
  totalPages: number;
  isLikelyScan: boolean;
}> {
  const result = await extractText(new Uint8Array(buf), { mergePages: true });
  const raw = Array.isArray(result.text)
    ? result.text.join("\n")
    : String(result.text || "");
  const normalized = raw.normalize("NFC").trim();

  return {
    text: normalized,
    totalPages: result.totalPages || 1,
    isLikelyScan: normalized.length < 20,
  };
}
