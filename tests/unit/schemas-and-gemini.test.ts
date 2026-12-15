import { describe, expect, it } from "vitest";
import {
  ExamDocumentSchema,
  GenerationSpecSchema,
  LessonPlanDocumentSchema,
  Phase2LessonPlanOutputSchema,
  Phase2WorksheetOutputSchema,
  WorksheetDocumentSchema,
} from "@/lib/schemas/documents";
import {
  GEMINI_STRIPPED_JSON_SCHEMA_KEYWORDS,
  getPhase2ExamGeminiSchema,
  getPhase2GeminiSchemaForGroup,
  getPhase2LessonPlanGeminiSchema,
  getPhase2WorksheetGeminiSchema,
  zodToGeminiJsonSchema,
} from "@/lib/schemas/gemini-json-schema";

function collectKeys(obj: unknown, found = new Set<string>()): Set<string> {
  if (Array.isArray(obj)) {
    obj.forEach((item) => collectKeys(item, found));
  } else if (obj && typeof obj === "object") {
    for (const [k, v] of Object.entries(obj)) {
      found.add(k);
      collectKeys(v, found);
    }
  }
  return found;
}

describe("Zod schemas and Gemini JSON Schema subset converter", () => {
  it("validates GenerationSpec difficulty mix must sum to 100%", () => {
    const valid = GenerationSpecSchema.safeParse({
      documentType: "exam",
      subject: "Toán học",
      grade: "Lớp 10",
      topic: "Mệnh đề tập hợp",
      durationMinutes: 15,
      questionCount: 10,
      difficultyMix: {
        nhanBietPct: 40,
        thongHieuPct: 30,
        vanDungPct: 20,
        vanDungCaoPct: 10,
      },
      questionTypes: ["mcq_single"],
    });
    expect(valid.success).toBe(true);

    const invalid = GenerationSpecSchema.safeParse({
      documentType: "exam",
      subject: "Toán học",
      grade: "Lớp 10",
      topic: "Mệnh đề tập hợp",
      durationMinutes: 15,
      questionCount: 10,
      difficultyMix: {
        nhanBietPct: 50,
        thongHieuPct: 30,
        vanDungPct: 20,
        vanDungCaoPct: 10,
      },
      questionTypes: ["mcq_single"],
    });
    expect(invalid.success).toBe(false);
  });

  it("strips all unsupported Gemini JSON Schema keywords from converted schemas", () => {
    const schemas = [
      GenerationSpecSchema,
      ExamDocumentSchema,
      WorksheetDocumentSchema,
      LessonPlanDocumentSchema,
    ];

    for (const schema of schemas) {
      const geminiSchema = zodToGeminiJsonSchema(schema);
      const keys = collectKeys(geminiSchema);
      for (const forbidden of GEMINI_STRIPPED_JSON_SCHEMA_KEYWORDS) {
        expect(keys.has(forbidden)).toBe(false);
      }
      expect(geminiSchema.type).toBe("object");
    }
  });

  it("generates flat grouped Gemini responseSchemas for all 4 Phase-2 question types", () => {
    const groups = ["mcq", "true_false", "short_answer", "essay"] as const;
    for (const g of groups) {
      const schema = getPhase2GeminiSchemaForGroup(g);
      const keys = collectKeys(schema);
      for (const forbidden of GEMINI_STRIPPED_JSON_SCHEMA_KEYWORDS) {
        expect(keys.has(forbidden)).toBe(false);
      }
      expect(schema.type).toBe("object");
      expect((schema.properties as Record<string, unknown>)?.questions).toBeDefined();
    }

    const combined = getPhase2ExamGeminiSchema();
    const combinedKeys = collectKeys(combined);
    for (const forbidden of GEMINI_STRIPPED_JSON_SCHEMA_KEYWORDS) {
      expect(combinedKeys.has(forbidden)).toBe(false);
    }
    expect(combined.type).toBe("object");
  });

  it("validates Step (b) worksheet and lesson plan schemas and strips unsupported Gemini keywords", () => {
    const wsGemini = getPhase2WorksheetGeminiSchema();
    const lpGemini = getPhase2LessonPlanGeminiSchema();

    for (const schema of [wsGemini, lpGemini]) {
      const keys = collectKeys(schema);
      for (const forbidden of GEMINI_STRIPPED_JSON_SCHEMA_KEYWORDS) {
        expect(keys.has(forbidden)).toBe(false);
      }
      expect(schema.type).toBe("object");
    }

    expect(
      (wsGemini.properties as Record<string, unknown>)?.exercises
    ).toBeDefined();
    expect(
      (lpGemini.properties as Record<string, unknown>)?.activities
    ).toBeDefined();

    const parsedWs = Phase2WorksheetOutputSchema.safeParse({
      title: "Phiếu bài tập Toán 10",
      subject: "Toán học",
      grade: "Lớp 10",
      targetSkill: "Giải bất phương trình bậc hai",
      objectives: ["Giải thành thạo bất phương trình bậc hai một ẩn"],
      exercises: [
        {
          id: "ws-1",
          level: "co_ban",
          questionType: "short_answer",
          prompt: "Giải bất phương trình $x^2 - 4 > 0$.",
          hint: "Xét nghiệm của tam thức bậc hai.",
          answer: "x < -2 hoặc x > 2",
          explanation: "Tam thức có hai nghiệm -2 và 2, hệ số a = 1 > 0.",
        },
      ],
    });
    expect(parsedWs.success).toBe(true);

    const parsedLp = Phase2LessonPlanOutputSchema.safeParse({
      title: "Kế hoạch bài dạy Hàm số bậc hai",
      subject: "Toán học",
      grade: "Lớp 10",
      curriculum: "GDPT 2018",
      bookSeries: "ket_noi_tri_thuc",
      durationMinutes: 45,
      objectives: {
        knowledge: ["Nhận biết dạng đồ thị hàm số bậc hai."],
        competencies: ["Tự chủ, giải quyết vấn đề."],
        qualities: ["Chăm chỉ, trung thực."],
      },
      preparation: {
        teacher: ["Giáo án, phiếu học tập"],
        student: ["SGK Toán 10 Kết nối tri thức"],
      },
      activities: [
        {
          stepName: "khoi_dong",
          title: "Khởi động",
          durationMinutes: 5,
          objective: "Gợi mở kiến thức.",
          teacherActions: "Đặt câu hỏi.",
          studentActions: "Trả lời.",
          expectedProduct: "Câu trả lời HS.",
        },
        {
          stepName: "hinh_thanh_kien_thuc",
          title: "Hình thành kiến thức",
          durationMinutes: 20,
          objective: "Khám phá định nghĩa.",
          teacherActions: "Hướng dẫn thảo luận.",
          studentActions: "Hoàn thành phiếu học tập.",
          expectedProduct: "Nội dung ghi bảng.",
        },
        {
          stepName: "luyen_tap",
          title: "Luyện tập",
          durationMinutes: 12,
          objective: "Củng cố kỹ năng.",
          teacherActions: "Chữa bài tập.",
          studentActions: "Làm bài cá nhân.",
          expectedProduct: "Bài giải đúng.",
        },
        {
          stepName: "van_dung",
          title: "Vận dụng",
          durationMinutes: 8,
          objective: "Liên hệ thực tế.",
          teacherActions: "Giao tình huống.",
          studentActions: "Thảo luận nhóm.",
          expectedProduct: "Phương án giải quyết.",
        },
      ],
      assessmentAndHomework: "Đánh giá qua phiếu học tập và làm bài tập SGK.",
    });
    expect(parsedLp.success).toBe(true);
  });
});
