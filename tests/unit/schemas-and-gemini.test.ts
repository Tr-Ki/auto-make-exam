import { describe, expect, it } from "vitest";
import {
  ExamDocumentSchema,
  GenerationSpecSchema,
  LessonPlanDocumentSchema,
  WorksheetDocumentSchema,
} from "@/lib/schemas/documents";
import {
  GEMINI_STRIPPED_JSON_SCHEMA_KEYWORDS,
  getPhase2ExamGeminiSchema,
  getPhase2GeminiSchemaForGroup,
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
});
