import { listZipEntries } from "@/lib/import/zip-reader";

export const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export type AllowedImportFileKind =
  | "docx"
  | "pdf"
  | "xlsx"
  | "csv"
  | "jpg"
  | "png";

export interface FileValidationResult {
  ok: true;
  kind: AllowedImportFileKind;
  mimeType: string;
}

export interface FileValidationError {
  ok: false;
  code:
    | "EMPTY_FILE"
    | "FILE_TOO_LARGE"
    | "UNSUPPORTED_EXTENSION"
    | "INVALID_MIME_TYPE"
    | "INVALID_MAGIC_BYTES";
  message: string;
}

const ALLOWED_MIME_BY_KIND: Record<AllowedImportFileKind, Set<string>> = {
  docx: new Set([
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/octet-stream",
    "",
  ]),
  pdf: new Set(["application/pdf", "application/x-pdf", "application/octet-stream", ""]),
  xlsx: new Set([
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/octet-stream",
    "",
  ]),
  csv: new Set([
    "text/csv",
    "application/csv",
    "application/vnd.ms-excel",
    "text/plain",
    "",
  ]),
  jpg: new Set(["image/jpeg", "image/jpg", "image/pjpeg", ""]),
  png: new Set(["image/png", "image/x-png", ""]),
};

function getExtensionKind(filename: string): AllowedImportFileKind | null {
  const lower = filename.trim().toLowerCase();
  if (lower.endsWith(".docx")) return "docx";
  if (lower.endsWith(".pdf")) return "pdf";
  if (lower.endsWith(".xlsx")) return "xlsx";
  if (lower.endsWith(".csv")) return "csv";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "jpg";
  if (lower.endsWith(".png")) return "png";
  return null;
}

function hasZipMagic(bytes: Buffer): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  );
}

function hasPdfMagic(bytes: Buffer): boolean {
  // "%PDF"
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46
  );
}

function hasPngMagic(bytes: Buffer): boolean {
  return (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  );
}

function hasJpgMagic(bytes: Buffer): boolean {
  return (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  );
}

function isLikelyPlainTextCsv(bytes: Buffer): boolean {
  if (bytes.length === 0) return false;
  if (hasPdfMagic(bytes) || hasZipMagic(bytes) || hasPngMagic(bytes) || hasJpgMagic(bytes)) {
    return false;
  }
  // NUL bytes indicate binary file disguised as .csv
  for (let i = 0; i < Math.min(bytes.length, 4096); i++) {
    if (bytes[i] === 0x00) return false;
  }
  return true;
}

/**
 * Kiểm tra file tải lên theo đủ 4 lớp: rỗng, dung lượng (<= 5MB), đuôi/MIME type và Magic Bytes.
 */
export function validateUploadedFile(params: {
  name: string;
  mimeType: string;
  bytes: Buffer;
}): FileValidationResult | FileValidationError {
  const { name, mimeType, bytes } = params;
  const cleanName = name.trim();

  if (!bytes || bytes.length === 0) {
    return {
      ok: false,
      code: "EMPTY_FILE",
      message: `File "${cleanName || "không tên"}" đang bị rỗng.`,
    };
  }

  if (bytes.length > MAX_IMPORT_FILE_BYTES) {
    return {
      ok: false,
      code: "FILE_TOO_LARGE",
      message: `File "${cleanName}" vượt quá giới hạn tối đa 5 MB.`,
    };
  }

  const kind = getExtensionKind(cleanName);
  if (!kind) {
    return {
      ok: false,
      code: "UNSUPPORTED_EXTENSION",
      message: `Định dạng file "${cleanName}" chưa được hỗ trợ. Chỉ nhận DOCX, PDF, XLSX, CSV, JPG, PNG.`,
    };
  }

  const normMime = (mimeType || "").trim().toLowerCase().split(";")[0];
  if (!ALLOWED_MIME_BY_KIND[kind].has(normMime)) {
    return {
      ok: false,
      code: "INVALID_MIME_TYPE",
      message: `Kiểu MIME "${normMime}" không khớp với định dạng ${kind.toUpperCase()} của file "${cleanName}".`,
    };
  }

  try {
    if (kind === "pdf") {
      if (!hasPdfMagic(bytes)) {
        return {
          ok: false,
          code: "INVALID_MAGIC_BYTES",
          message: `Nội dung nhị phân của "${cleanName}" không phải file PDF hợp lệ.`,
        };
      }
    } else if (kind === "png") {
      if (!hasPngMagic(bytes)) {
        return {
          ok: false,
          code: "INVALID_MAGIC_BYTES",
          message: `Nội dung nhị phân của "${cleanName}" không phải ảnh PNG hợp lệ.`,
        };
      }
    } else if (kind === "jpg") {
      if (!hasJpgMagic(bytes)) {
        return {
          ok: false,
          code: "INVALID_MAGIC_BYTES",
          message: `Nội dung nhị phân của "${cleanName}" không phải ảnh JPG hợp lệ.`,
        };
      }
    } else if (kind === "docx") {
      if (!hasZipMagic(bytes)) {
        return {
          ok: false,
          code: "INVALID_MAGIC_BYTES",
          message: `File "${cleanName}" không có chữ ký ZIP/DOCX hợp lệ.`,
        };
      }
      const entries = listZipEntries(bytes);
      if (!entries.includes("word/document.xml")) {
        return {
          ok: false,
          code: "INVALID_MAGIC_BYTES",
          message: `File "${cleanName}" thiếu cấu trúc word/document.xml của Word (.docx).`,
        };
      }
    } else if (kind === "xlsx") {
      if (!hasZipMagic(bytes)) {
        return {
          ok: false,
          code: "INVALID_MAGIC_BYTES",
          message: `File "${cleanName}" không có chữ ký ZIP/XLSX hợp lệ.`,
        };
      }
      const entries = listZipEntries(bytes);
      const hasSheet =
        entries.includes("xl/workbook.xml") ||
        entries.some((e) => e.startsWith("xl/worksheets/"));
      if (!hasSheet) {
        return {
          ok: false,
          code: "INVALID_MAGIC_BYTES",
          message: `File "${cleanName}" thiếu cấu trúc bảng tính Excel (.xlsx).`,
        };
      }
    } else if (kind === "csv") {
      if (!isLikelyPlainTextCsv(bytes)) {
        return {
          ok: false,
          code: "INVALID_MAGIC_BYTES",
          message: `File "${cleanName}" chứa dữ liệu nhị phân, không phải CSV văn bản hợp lệ.`,
        };
      }
    }
  } catch {
    return {
      ok: false,
      code: "INVALID_MAGIC_BYTES",
      message: `Không thể đọc cấu trúc nhị phân của file "${cleanName}". File có thể bị hỏng.`,
    };
  }

  return {
    ok: true,
    kind,
    mimeType: normMime || `application/${kind}`,
  };
}
