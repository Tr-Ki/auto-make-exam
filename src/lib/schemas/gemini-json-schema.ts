import { z } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";
import {
  Phase2EssayQuestionSchema,
  Phase2ExamByGroupsSchema,
  Phase2LessonPlanOutputSchema,
  Phase2McqQuestionSchema,
  Phase2QuestionGroup,
  Phase2ShortAnswerQuestionSchema,
  Phase2TrueFalseQuestionSchema,
  Phase2WorksheetOutputSchema,
} from "@/lib/schemas/documents";

/**
 * Gemini API (`generationConfig.responseSchema`) chỉ hỗ trợ một TẬP CON
 * của OpenAPI 3.0 / JSON Schema Draft-07.
 *
 * DANH SÁCH TỪ KHÓA JSON SCHEMA BỊ LOẠI BỎ KHI GỬI GEMINI:
 * - `$schema`, `$id`, `$defs`, `definitions`, `$ref` (Gemini không hỗ trợ tham chiếu/meta schema)
 * - `additionalProperties` (thường gây lỗi 400 Invalid JSON payload ở Gemini responseSchema)
 * - `default`, `const` (Gemini dùng `enum: [value]` thay cho `const`)
 * - `pattern`, `minLength`, `maxLength`, `format` (string constraints không hỗ trợ đầy đủ)
 * - `uniqueItems`, `multipleOf`, `exclusiveMinimum`, `exclusiveMaximum`, `propertyNames`
 * - `allOf`, `oneOf`, `not` (nên tránh; giữ `type`, `properties`, `required`, `items`, `enum`, `nullable`, `description`, `minimum`, `maximum`)
 */
export const GEMINI_STRIPPED_JSON_SCHEMA_KEYWORDS = [
  "$schema",
  "$id",
  "$defs",
  "definitions",
  "$ref",
  "additionalProperties",
  "default",
  "const",
  "pattern",
  "minLength",
  "maxLength",
  "format",
  "uniqueItems",
  "multipleOf",
  "exclusiveMinimum",
  "exclusiveMaximum",
  "propertyNames",
  "allOf",
  "oneOf",
  "not",
] as const;

const STRIPPED_SET = new Set<string>(GEMINI_STRIPPED_JSON_SCHEMA_KEYWORDS);

function sanitizeForGemini(node: unknown): unknown {
  if (Array.isArray(node)) {
    return node.map(sanitizeForGemini);
  }
  if (node === null || typeof node !== "object") {
    return node;
  }

  const obj = node as Record<string, unknown>;
  const out: Record<string, unknown> = {};

  // Convert JSON Schema `const` to single-value `enum` before stripping
  if ("const" in obj && obj.const !== undefined) {
    out.enum = [obj.const];
    if (!("type" in obj)) {
      out.type = typeof obj.const === "number" ? "number" : "string";
    }
  }

  for (const [key, value] of Object.entries(obj)) {
    if (STRIPPED_SET.has(key)) {
      continue;
    }

    if (key === "type" && Array.isArray(value)) {
      // Handle nullable union types like ["string", "null"]
      const nonNull = value.filter((t) => t !== "null");
      out.type = nonNull[0] ?? "string";
      if (value.includes("null")) {
        out.nullable = true;
      }
      continue;
    }

    out[key] = sanitizeForGemini(value);
  }

  // Gemini requires OBJECT schemas to have non-empty properties if defined
  if (out.type === "object" && out.properties && typeof out.properties === "object") {
    const props = out.properties as Record<string, unknown>;
    if (Array.isArray(out.required)) {
      out.required = (out.required as string[]).filter((reqKey) => reqKey in props);
    }
  }

  return out;
}

export function zodToGeminiJsonSchema(
  schema: z.ZodTypeAny
): Record<string, unknown> {
  const rawJsonSchema = zodToJsonSchema(schema, {
    target: "openApi3",
    $refStrategy: "none",
  });

  return sanitizeForGemini(rawJsonSchema) as Record<string, unknown>;
}

const PHASE2_GROUP_SCHEMAS: Record<Phase2QuestionGroup, z.ZodTypeAny> = {
  mcq: z.object({ questions: z.array(Phase2McqQuestionSchema) }),
  true_false: z.object({ questions: z.array(Phase2TrueFalseQuestionSchema) }),
  short_answer: z.object({ questions: z.array(Phase2ShortAnswerQuestionSchema) }),
  essay: z.object({ questions: z.array(Phase2EssayQuestionSchema) }),
};

export function getPhase2GeminiSchemaForGroup(
  group: Phase2QuestionGroup
): Record<string, unknown> {
  return zodToGeminiJsonSchema(PHASE2_GROUP_SCHEMAS[group]);
}

export function getPhase2ExamGeminiSchema(): Record<string, unknown> {
  return zodToGeminiJsonSchema(Phase2ExamByGroupsSchema);
}

export function getPhase2WorksheetGeminiSchema(): Record<string, unknown> {
  return zodToGeminiJsonSchema(Phase2WorksheetOutputSchema);
}

export function getPhase2LessonPlanGeminiSchema(): Record<string, unknown> {
  return zodToGeminiJsonSchema(Phase2LessonPlanOutputSchema);
}
