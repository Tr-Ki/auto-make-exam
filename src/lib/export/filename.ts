import { DocumentType } from "@/lib/schemas/documents";

const RESERVED_WINDOWS_NAMES = new Set([
  "con",
  "prn",
  "aux",
  "nul",
  "com1",
  "com2",
  "com3",
  "com4",
  "com5",
  "com6",
  "com7",
  "com8",
  "com9",
  "lpt1",
  "lpt2",
  "lpt3",
  "lpt4",
  "lpt5",
  "lpt6",
  "lpt7",
  "lpt8",
  "lpt9",
]);

const DEFAULT_BASENAME_BY_TYPE: Record<DocumentType, string> = {
  exam: "de-thi",
  worksheet: "phieu-bai-tap",
  lesson_plan: "giao-an-gdpt2018",
};

/**
 * Tạo tên file an toàn từ tiêu đề tiếng Việt:
 * - Bỏ dấu tiếng Việt (bao gồm đ/Đ -> d/D)
 * - Loại bỏ ký tự đặc biệt, khoảng trắng chuyển thành "-"
 * - Tránh tên thiết bị dự phòng trên Windows (CON, PRN, AUX, NUL, COM1..9, LPT1..9)
 * - Giới hạn tối đa 60 ký tự cho phần tên gốc
 */
export function buildSafeFilename(
  title: string,
  docType: DocumentType,
  ext = "docx"
): string {
  const normalizedExt = ext.replace(/^\.+/, "").trim() || "docx";
  const ascii = (title || "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");

  let base = ascii || DEFAULT_BASENAME_BY_TYPE[docType] || "tai-lieu";
  if (RESERVED_WINDOWS_NAMES.has(base)) {
    base = `${base}-tai-lieu`;
  }

  return `${base}.${normalizedExt}`;
}
