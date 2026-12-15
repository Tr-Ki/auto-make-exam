import { inflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { Packer } from "docx";
import { buildSafeFilename } from "@/lib/export/filename";
import { buildDocxParagraphChildren } from "@/lib/export/latex-to-docx-math";
import {
  buildExamDocx,
  buildLessonPlanDocx,
  buildWorksheetDocx,
} from "@/lib/export/docx-exporter";

/**
 * Đọc file text (vd: word/document.xml) trực tiếp từ buffer ZIP .docx bằng node:zlib,
 * không cần cài thêm thư viện đọc ZIP.
 */
function readZipTextEntry(zipBuf: Buffer, targetName: string): string {
  // Tìm End of Central Directory (EOCD)
  let eocdOffset = -1;
  for (let i = zipBuf.length - 22; i >= Math.max(0, zipBuf.length - 65557); i--) {
    if (zipBuf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error("Invalid ZIP buffer: missing EOCD");
  }

  const centralDirOffset = zipBuf.readUInt32LE(eocdOffset + 16);
  const totalEntries = zipBuf.readUInt16LE(eocdOffset + 10);

  let ptr = centralDirOffset;
  for (let idx = 0; idx < totalEntries; idx++) {
    if (zipBuf.readUInt32LE(ptr) !== 0x02014b50) {
      throw new Error("Invalid central directory header");
    }
    const compressionMethod = zipBuf.readUInt16LE(ptr + 10);
    const compressedSize = zipBuf.readUInt32LE(ptr + 20);
    const fileNameLen = zipBuf.readUInt16LE(ptr + 28);
    const extraLen = zipBuf.readUInt16LE(ptr + 30);
    const commentLen = zipBuf.readUInt16LE(ptr + 32);
    const localHeaderOffset = zipBuf.readUInt32LE(ptr + 42);

    const fileName = zipBuf
      .subarray(ptr + 46, ptr + 46 + fileNameLen)
      .toString("utf8");

    if (fileName === targetName) {
      const localNameLen = zipBuf.readUInt16LE(localHeaderOffset + 26);
      const localExtraLen = zipBuf.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
      const slice = zipBuf.subarray(dataStart, dataStart + compressedSize);
      if (compressionMethod === 0) return slice.toString("utf8");
      if (compressionMethod === 8) return inflateRawSync(slice).toString("utf8");
      throw new Error(`Unsupported compression method: ${compressionMethod}`);
    }

    ptr += 46 + fileNameLen + extraLen + commentLen;
  }

  throw new Error(`Entry not found in ZIP: ${targetName}`);
}

describe("Safe filenames, DOCX math converter, and exporters", () => {
  it("sanitizes Vietnamese titles, reserved Windows filenames, empty titles, and long titles", () => {
    expect(buildSafeFilename("Đề kiểm tra Toán 10 – Hàm số bậc hai", "exam")).toBe(
      "de-kiem-tra-toan-10-ham-so-bac-hai.docx"
    );
    expect(buildSafeFilename('CON<>:"/\\|?*', "exam")).toBe("con-tai-lieu.docx");
    expect(buildSafeFilename("   ", "worksheet")).toBe("phieu-bai-tap.docx");
    expect(buildSafeFilename("", "lesson_plan")).toBe("giao-an-gdpt2018.docx");

    const veryLong = buildSafeFilename("Bài học rất dài ".repeat(10), "lesson_plan");
    expect(veryLong.endsWith(".docx")).toBe(true);
    expect(veryLong.length).toBeLessThanOrEqual(65);
  });

  it("converts valid LaTeX to native Word OMML and reports readable fallback on broken/unsupported math", () => {
    const ok = buildDocxParagraphChildren(
      "Giải phương trình $\\frac{x^2 - 1}{2} = \\sqrt{9}$."
    );
    expect(ok.fallbackFormulas).toEqual([]);
    expect(ok.children.length).toBe(3);

    const fallback = buildDocxParagraphChildren(
      "Lỗi $\\frac{1}{$ và hóa học $\\ce{H2O}$."
    );
    expect(fallback.fallbackFormulas.length).toBe(2);
  });

  it("exports Đề thi to valid DOCX with OMML math, student info, matrix, and answer/explanation toggles", async () => {
    const examInput = {
      title: "Đề kiểm tra 15 phút Toán 10",
      subject: "Toán học",
      grade: "Lớp 10",
      durationMinutes: 15,
      matrix: [
        {
          topic: "Hàm số bậc hai",
          nhanBietCount: 1,
          thongHieuCount: 1,
          vanDungCount: 0,
          vanDungCaoCount: 0,
          totalPoints: 2,
        },
      ],
      questions: [
        {
          id: "q1",
          type: "mcq_single" as const,
          prompt: "Tính giá trị $f(2)$ biết $f(x) = \\frac{x^2 + 2}{2}$.",
          points: 1,
          options: [
            { id: "A", text: "$3$" },
            { id: "B", text: "$4$" },
          ],
          correctOptionId: "A",
          explanation: "Thay $x = 2$ ta được $\\frac{6}{2} = 3$.",
        },
        {
          id: "q2",
          type: "essay" as const,
          prompt: "Tìm điều kiện xác định của $\\frac{1}{\\sqrt{x - 1}}$ và lỗi $\\frac{1}{$.",
          points: 1,
          sampleAnswer: "$x > 1$",
          explanation: "Mẫu số dương khi $x - 1 > 0 \\Rightarrow x > 1$.",
        },
      ],
    };

    const withAll = buildExamDocx(examInput, {
      includeAnswers: true,
      includeExplanations: true,
    });
    expect(withAll.filename).toBe("de-kiem-tra-15-phut-toan-10.docx");
    expect(withAll.fallbackFormulaCount).toBe(1);
    expect(withAll.warnings.length).toBe(1);

    const bufAll = Buffer.from(await Packer.toBuffer(withAll.doc));
    expect(bufAll.subarray(0, 2).toString("utf8")).toBe("PK");

    const xmlAll = readZipTextEntry(bufAll, "word/document.xml");
    expect(xmlAll).toContain("m:oMath");
    expect(xmlAll).toContain("Họ và tên học sinh");
    expect(xmlAll).toContain("ĐÁP ÁN VÀ HƯỚNG DẪN CHẤM");
    expect(xmlAll).toContain("Lời giải chi tiết");

    const withoutAnswers = buildExamDocx(examInput, {
      includeAnswers: false,
      includeExplanations: false,
    });
    const xmlNoAns = readZipTextEntry(
      Buffer.from(await Packer.toBuffer(withoutAnswers.doc)),
      "word/document.xml"
    );
    expect(xmlNoAns).not.toContain("ĐÁP ÁN VÀ HƯỚNG DẪN CHẤM");
  });

  it("exports Phiếu bài tập & Giáo án GDPT 2018 plus handles empty & long (30 questions / 25 exercises) docs", async () => {
    // 1. Worksheet + long 25 exercises
    const longExercises = Array.from({ length: 25 }, (_, i) => ({
      id: `ws-${i + 1}`,
      level: (i % 3 === 0 ? "co_ban" : i % 3 === 1 ? "trung_binh" : "nang_cao") as
        | "co_ban"
        | "trung_binh"
        | "nang_cao",
      questionType: "short_answer" as const,
      prompt: `Bài tập ${i + 1}: Giải $x^2 = ${(i + 1) * (i + 1)}$.`,
      hint: "Lấy căn bậc hai hai vế.",
      answer: `$x = \\pm ${i + 1}$`,
      explanation: `Vì $(\\pm ${i + 1})^2 = ${(i + 1) * (i + 1)}$.`,
    }));

    const wsBuilt = buildWorksheetDocx(
      {
        title: "Phiếu bài tập Toán 10 – Bất phương trình",
        subject: "Toán học",
        grade: "Lớp 10",
        targetSkill: "Giải bất phương trình bậc hai",
        objectives: ["Thành thạo xét dấu tam thức bậc hai"],
        exercises: longExercises,
      },
      { includeAnswers: true, includeExplanations: false }
    );
    const wsBuf = Buffer.from(await Packer.toBuffer(wsBuilt.doc));
    const wsXml = readZipTextEntry(wsBuf, "word/document.xml");
    expect(wsXml).toContain("I. MỤC TIÊU CẦN ĐẠT");
    expect(wsXml).toContain("II. BÀI TẬP PHÂN HÓA");
    expect(wsXml).toContain("Bài 25 [Cơ bản]");
    expect(wsXml).toContain("III. ĐÁP ÁN VÀ HƯỚNG DẪN GIẢI");
    expect(wsXml).not.toContain("Hướng dẫn / Lời giải:");

    // 2. Lesson plan GDPT 2018
    const lpBuilt = buildLessonPlanDocx({
      title: "Hàm số bậc hai",
      subject: "Toán học",
      grade: "Lớp 10",
      curriculum: "GDPT 2018",
      bookSeries: "ket_noi_tri_thuc",
      durationMinutes: 45,
      objectives: {
        knowledge: ["Nhận biết $y = ax^2 + bx + c$ ($a \\neq 0$)."],
        competencies: ["Tư duy và lập luận toán học."],
        qualities: ["Chăm chỉ, trung thực."],
      },
      preparation: {
        teacher: ["Giáo án, bảng phụ"],
        student: ["SGK Toán 10"],
      },
      activities: [
        {
          stepName: "khoi_dong",
          title: "Hoạt động 1: Khởi động",
          durationMinutes: 5,
          objective: "Gợi mở bài học",
          teacherActions: "Nêu tình huống cổng parabol.",
          studentActions: "Thảo luận nhanh.",
          expectedProduct: "Nhận xét ban đầu.",
        },
        {
          stepName: "hinh_thanh_kien_thuc",
          title: "Hoạt động 2: Hình thành kiến thức",
          durationMinutes: 20,
          objective: "Hiểu đỉnh $I(-\\frac{b}{2a}; -\\frac{\\Delta}{4a})$.",
          teacherActions: "Hướng dẫn khảo sát đồ thị.",
          studentActions: "Lập bảng giá trị.",
          expectedProduct: "Công thức tọa độ đỉnh.",
        },
        {
          stepName: "luyen_tap",
          title: "Hoạt động 3: Luyện tập",
          durationMinutes: 12,
          objective: "Vẽ parabol.",
          teacherActions: "Giao bài tập mẫu.",
          studentActions: "Thực hành vào vở.",
          expectedProduct: "Đồ thị chính xác.",
        },
        {
          stepName: "van_dung",
          title: "Hoạt động 4: Vận dụng",
          durationMinutes: 8,
          objective: "Bài toán thực tế.",
          teacherActions: "Đặt bài toán cầu vòm.",
          studentActions: "Tính chiều cao cổng.",
          expectedProduct: "Kết quả đúng.",
        },
      ],
      assessmentAndHomework: "Ôn lại công thức và làm bài tập SGK.",
    });
    const lpXml = readZipTextEntry(
      Buffer.from(await Packer.toBuffer(lpBuilt.doc)),
      "word/document.xml"
    );
    expect(lpXml).toContain("KẾ HOẠCH BÀI DẠY (CHUẨN GDPT 2018)");
    expect(lpXml).toContain("Kết nối tri thức với cuộc sống");
    expect(lpXml).toContain("Hoạt động của Giáo viên");
    expect(lpXml).toContain("IV. ĐÁNH GIÁ VÀ HƯỚNG DẪN VỀ NHÀ");

    // 3. Empty content + Long 30-question exam
    const emptyExam = buildExamDocx({
      title: "",
      subject: "",
      grade: "",
      durationMinutes: 15,
      questions: [],
    });
    const emptyXml = readZipTextEntry(
      Buffer.from(await Packer.toBuffer(emptyExam.doc)),
      "word/document.xml"
    );
    expect(emptyXml).toContain("(Chưa có câu hỏi nào trong đề thi.)");

    const thirtyQuestions = Array.from({ length: 30 }, (_, i) => ({
      id: `q-${i + 1}`,
      type: "short_answer" as const,
      prompt: `Câu dài ${i + 1}: Tính $\\sqrt{${(i + 1) * (i + 1)}}$.`,
      points: 0.5,
      acceptedAnswers: [String(i + 1)],
      explanation: `Căn bậc hai số học là ${i + 1}.`,
    }));
    const longExamBuilt = buildExamDocx({
      title: "Đề tổng hợp 30 câu",
      subject: "Toán học",
      grade: "Lớp 10",
      durationMinutes: 60,
      questions: thirtyQuestions,
    });
    const longXml = readZipTextEntry(
      Buffer.from(await Packer.toBuffer(longExamBuilt.doc)),
      "word/document.xml"
    );
    expect(longXml).toContain("Câu 30 (0.5 điểm)");
  });
});
