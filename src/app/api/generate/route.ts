import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createLLMAdapter,
  LLMAdapter,
  LLMConfigError,
  LLMTimeoutError,
} from "@/lib/ai/adapter";
import { validateGeneratedExam } from "@/lib/ai/exam-validator";
import {
  validateGeneratedLessonPlan,
  validateGeneratedWorksheet,
} from "@/lib/ai/document-validator";
import { logAIGeneration, GenerationLogEntry } from "@/lib/ai/logger";
import {
  BookSeriesSchema,
  DocumentTypeSchema,
  GenerationSpec,
  GenerationSpecSchema,
  Phase2ExamByGroupsSchema,
  Phase2LessonPlanOutput,
  Phase2LessonPlanOutputSchema,
  Phase2WorksheetOutput,
  Phase2WorksheetOutputSchema,
} from "@/lib/schemas/documents";
import {
  getPhase2ExamGeminiSchema,
  getPhase2LessonPlanGeminiSchema,
  getPhase2WorksheetGeminiSchema,
  zodToGeminiJsonSchema,
} from "@/lib/schemas/gemini-json-schema";
import { extractClientIp } from "@/lib/security/client-ip";
import {
  createDailyCapStore,
  DailyCapConfigError,
  DailyCapStore,
} from "@/lib/security/daily-cap";
import {
  createRateLimiter,
  RateLimitConfigError,
  RateLimiter,
} from "@/lib/security/rate-limiter";
import {
  buildExamSystemPrompt,
  buildLessonPlanSystemPrompt,
  buildSpecSystemPrompt,
  buildWorksheetSystemPrompt,
  PROMPT_VERSION,
} from "@/prompts/exam-v1";
import { Question } from "@/types/exam";

/**
 * Theo tài liệu chính thức Vercel (`vercel.com/docs/functions/configuring-functions/duration`),
 * gói Hobby cho phép tối đa 300s khi bật Fluid Compute (mặc định) và 60s ở chế độ cũ.
 * Đặt maxDuration = 60 để tương thích an toàn cả hai chế độ và dư cho LLM_TIMEOUT_MS (35s).
 */
export const maxDuration = 60;

export const MAX_PROMPT_CHARS = 1500;
export const MAX_QUESTIONS_PER_EXAM = 30;
export const MAX_EXERCISES_PER_WORKSHEET = 25;
export const MAX_SCHEMA_RETRIES = 2;
export const LLM_TIMEOUT_MS = 35_000;

const GenerateRequestSchema = z.object({
  mode: z.enum(["spec", "exam", "worksheet", "lesson_plan"]).default("exam"),
  documentType: DocumentTypeSchema.optional(),
  bookSeries: BookSeriesSchema.optional(),
  prompt: z.string().max(MAX_PROMPT_CHARS).optional(),
  spec: GenerationSpecSchema.optional(),
});

function nfc(value: string): string {
  return value.normalize("NFC");
}

function parseJsonSafe(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  return JSON.parse(cleaned);
}

function mapGroupsToExamQuestions(
  parsed: z.infer<typeof Phase2ExamByGroupsSchema>
): Question[] {
  const out: Question[] = [];

  for (const q of parsed.mcqQuestions) {
    out.push({
      id: q.id,
      type: q.type,
      prompt: nfc(q.prompt),
      points: q.points,
      explanation: nfc(q.explanation),
      options: q.options.map((o) => ({ id: o.id, text: nfc(o.text) })),
      correctOptionId: q.correctOptionId,
      correctOptionIds: q.correctOptionIds,
    });
  }

  for (const q of parsed.trueFalseQuestions) {
    out.push({
      id: q.id,
      type: q.type,
      prompt: nfc(q.prompt),
      points: q.points,
      explanation: nfc(q.explanation),
      correctBoolean: q.correctBoolean,
      statements: q.statements?.map((s) => ({
        id: s.id,
        text: nfc(s.text),
        correct: s.correct,
      })),
    });
  }

  for (const q of parsed.shortAnswerQuestions) {
    out.push({
      id: q.id,
      type: q.type,
      prompt: nfc(q.prompt),
      points: q.points,
      explanation: nfc(q.explanation),
      acceptedAnswers: q.acceptedAnswers?.map(nfc),
      correctNumber: q.correctNumber,
      tolerance: q.tolerance,
      unit: q.unit ? nfc(q.unit) : undefined,
      ...(q.type === "fill_blank" && q.acceptedAnswers
        ? { blankAnswers: [q.acceptedAnswers.map(nfc)] }
        : {}),
    });
  }

  for (const q of parsed.essayQuestions) {
    out.push({
      id: q.id,
      type: "essay",
      prompt: nfc(q.prompt),
      points: q.points,
      explanation: nfc(q.explanation),
      minWords: q.minWords,
      rubric: q.rubric.map((r) => ({
        id: r.id,
        name: nfc(r.name),
        description: nfc(r.description),
        maxPoints: r.maxPoints,
      })),
      sampleAnswer: nfc(q.sampleAnswer),
    });
  }

  return out;
}

async function runWithSchemaRetry<T>(params: {
  requestId: string;
  step: "spec" | "exam" | "worksheet" | "lesson_plan";
  adapter: LLMAdapter;
  systemPrompt: string;
  userPrompt: string;
  responseSchema: Record<string, unknown>;
  zodSchema: z.ZodType<T>;
  specContext?: GenerationSpec;
  logFn: (entry: GenerationLogEntry) => void;
}): Promise<{
  data: T;
  inputTokens: number;
  outputTokens: number;
  retryCount: number;
}> {
  const startedAt = Date.now();
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let lastError: unknown = null;

  for (let attempt = 0; attempt <= MAX_SCHEMA_RETRIES; attempt++) {
    try {
      const res = await params.adapter.generateJson({
        step: params.step,
        systemPrompt: params.systemPrompt,
        userPrompt:
          attempt === 0
            ? params.userPrompt
            : `${params.userPrompt}\n\n[Lần thử lại ${attempt}: Hãy trả về JSON đúng tuyệt đối với schema đã quy định.]`,
        responseSchema: params.responseSchema,
        timeoutMs: LLM_TIMEOUT_MS,
        specContext: params.specContext,
      });

      totalInputTokens += res.inputTokens;
      totalOutputTokens += res.outputTokens;

      let parsedJson: unknown;
      try {
        parsedJson = parseJsonSafe(res.rawText);
      } catch {
        lastError = new Error("SCHEMA_VALIDATION_FAILED");
        continue;
      }
      const validated = params.zodSchema.safeParse(parsedJson);

      if (validated.success) {
        params.logFn({
          requestId: params.requestId,
          step: params.step,
          provider: res.provider,
          model: res.model,
          promptVersion: PROMPT_VERSION,
          latencyMs: Date.now() - startedAt,
          inputTokens: totalInputTokens,
          outputTokens: totalOutputTokens,
          retryCount: attempt,
          status: "success",
        });

        return {
          data: validated.data,
          inputTokens: totalInputTokens,
          outputTokens: totalOutputTokens,
          retryCount: attempt,
        };
      }

      lastError = new Error("SCHEMA_VALIDATION_FAILED");
    } catch (err) {
      lastError = err;
      if (err instanceof LLMTimeoutError) {
        params.logFn({
          requestId: params.requestId,
          step: params.step,
          provider: params.adapter.provider,
          model: params.adapter.model,
          promptVersion: PROMPT_VERSION,
          latencyMs: Date.now() - startedAt,
          inputTokens: totalInputTokens,
          outputTokens: totalOutputTokens,
          retryCount: attempt,
          status: "failed",
          errorCode: "LLM_TIMEOUT",
        });
        throw err;
      }
    }
  }

  params.logFn({
    requestId: params.requestId,
    step: params.step,
    provider: params.adapter.provider,
    model: params.adapter.model,
    promptVersion: PROMPT_VERSION,
    latencyMs: Date.now() - startedAt,
    inputTokens: totalInputTokens,
    outputTokens: totalOutputTokens,
    retryCount: MAX_SCHEMA_RETRIES,
    status: "failed",
    errorCode:
      lastError instanceof Error ? lastError.message : "SCHEMA_VALIDATION_FAILED",
  });

  throw lastError instanceof Error
    ? lastError
    : new Error("SCHEMA_VALIDATION_FAILED");
}

export interface GenerateHandlerDeps {
  adapter?: LLMAdapter;
  rateLimiter?: RateLimiter;
  dailyCapStore?: DailyCapStore;
  logFn?: (entry: GenerationLogEntry) => void;
  env?: Record<string, string | undefined>;
}

export async function handleGenerateRequest(
  req: NextRequest,
  deps: GenerateHandlerDeps = {}
): Promise<NextResponse> {
  const requestId = randomUUID();
  const env = deps.env ?? process.env;
  const logFn = deps.logFn ?? logAIGeneration;

  let rateLimiter: RateLimiter;
  let dailyCapStore: DailyCapStore;
  let adapter: LLMAdapter;

  try {
    rateLimiter = deps.rateLimiter ?? createRateLimiter(env);
    dailyCapStore = deps.dailyCapStore ?? createDailyCapStore(env);
    adapter = deps.adapter ?? createLLMAdapter(env);
  } catch (err) {
    if (
      err instanceof RateLimitConfigError ||
      err instanceof DailyCapConfigError ||
      err instanceof LLMConfigError
    ) {
      return NextResponse.json(
        {
          error: {
            code: err.code,
            message:
              "Hệ thống AI chưa được cấu hình đầy đủ trên máy chủ. Vui lòng thử lại sau.",
          },
        },
        { status: 503 }
      );
    }
    throw err;
  }

  // 1. Rate limit theo IP đáng tin cậy trên Vercel
  try {
    const ip = extractClientIp(req.headers, env);
    const rl = await rateLimiter.check(ip);
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: {
            code: "RATE_LIMITED",
            message:
              "Bạn đã hết lượt tạo trong phút này. Vui lòng chờ một lát rồi thử lại.",
          },
        },
        { status: 429 }
      );
    }
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "RATE_LIMIT_UNAVAILABLE",
          message:
            "Không thể kiểm tra giới hạn truy cập lúc này. Vui lòng thử lại sau.",
        },
      },
      { status: 503 }
    );
  }

  // 2. Trần lượt sinh toàn hệ thống mỗi ngày (0h giờ Việt Nam)
  try {
    const cap = await dailyCapStore.checkAndIncrement();
    if (!cap.allowed) {
      return NextResponse.json(
        {
          error: {
            code: "DAILY_CAP_EXCEEDED",
            message:
              "Hệ thống đã đạt giới hạn số lượt sinh đề miễn phí hôm nay (làm mới lúc 0h giờ Việt Nam). Bạn vẫn có thể xem, sửa và làm các đề hiện có.",
          },
        },
        { status: 429 }
      );
    }
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "DAILY_CAP_UNAVAILABLE",
          message:
            "Không thể kiểm tra hạn mức hệ thống lúc này. Vui lòng thử lại sau.",
        },
      },
      { status: 503 }
    );
  }

  let bodyRaw: unknown;
  try {
    bodyRaw = await req.json();
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_JSON",
          message: "Dữ liệu gửi lên không đúng định dạng JSON.",
        },
      },
      { status: 400 }
    );
  }

  // Quick explicit checks for friendly Vietnamese messages before Zod parse
  const rawObj = (bodyRaw && typeof bodyRaw === "object" ? bodyRaw : {}) as Record<
    string,
    unknown
  >;
  if (typeof rawObj.prompt === "string" && rawObj.prompt.length > MAX_PROMPT_CHARS) {
    return NextResponse.json(
      {
        error: {
          code: "PROMPT_TOO_LONG",
          message: `Yêu cầu vượt quá giới hạn ${MAX_PROMPT_CHARS} ký tự. Vui lòng rút gọn nội dung.`,
        },
      },
      { status: 400 }
    );
  }
  const rawSpec = rawObj.spec as Record<string, unknown> | undefined;
  const maxForRawSpec =
    rawSpec?.documentType === "worksheet" || rawObj.mode === "worksheet"
      ? MAX_EXERCISES_PER_WORKSHEET
      : MAX_QUESTIONS_PER_EXAM;
  if (
    rawSpec &&
    typeof rawSpec.questionCount === "number" &&
    rawSpec.questionCount > maxForRawSpec
  ) {
    return NextResponse.json(
      {
        error: {
          code: "TOO_MANY_QUESTIONS",
          message:
            maxForRawSpec === MAX_EXERCISES_PER_WORKSHEET
              ? `Mỗi phiếu bài tập hỗ trợ tối đa ${MAX_EXERCISES_PER_WORKSHEET} bài tập.`
              : `Mỗi đề thi chỉ hỗ trợ tối đa ${MAX_QUESTIONS_PER_EXAM} câu hỏi.`,
        },
      },
      { status: 400 }
    );
  }

  const parsedReq = GenerateRequestSchema.safeParse(bodyRaw);
  if (!parsedReq.success) {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_INPUT",
          message:
            "Thông số yêu cầu chưa hợp lệ. Hãy kiểm tra lại mô tả hoặc tỷ lệ mức độ (tổng 100%).",
        },
      },
      { status: 400 }
    );
  }

  const { mode, documentType, bookSeries, prompt, spec } = parsedReq.data;
  const trimmedPrompt = (prompt || "").trim();
  const requestedDocType =
    documentType ||
    spec?.documentType ||
    (mode === "worksheet" || mode === "lesson_plan" ? mode : "exam");

  if (!trimmedPrompt && !spec) {
    return NextResponse.json(
      {
        error: {
          code: "EMPTY_PROMPT",
          message: "Vui lòng nhập mô tả tài liệu bạn muốn tạo.",
        },
      },
      { status: 400 }
    );
  }

  try {
    let resolvedSpec = spec
      ? {
          ...spec,
          ...(bookSeries ? { bookSeries } : {}),
          subject: nfc(spec.subject),
          grade: nfc(spec.grade),
          topic: nfc(spec.topic),
        }
      : undefined;
    let totalInputTokens = 0;
    let totalOutputTokens = 0;

    if (!resolvedSpec) {
      const specRes = await runWithSchemaRetry({
        requestId,
        step: "spec",
        adapter,
        systemPrompt: buildSpecSystemPrompt(requestedDocType),
        userPrompt: trimmedPrompt,
        responseSchema: zodToGeminiJsonSchema(GenerationSpecSchema),
        zodSchema: GenerationSpecSchema,
        specContext: {
          documentType: requestedDocType,
          subject: "Toán học",
          grade: "Lớp 10",
          topic: trimmedPrompt.slice(0, 80) || "Chủ đề trọng tâm",
          ...(bookSeries ? { bookSeries } : {}),
          durationMinutes: requestedDocType === "lesson_plan" ? 45 : 15,
          questionCount: requestedDocType === "lesson_plan" ? 4 : 6,
          difficultyMix: {
            nhanBietPct: 40,
            thongHieuPct: 30,
            vanDungPct: 20,
            vanDungCaoPct: 10,
          },
          questionTypes: ["mcq_single"],
        },
        logFn,
      });

      resolvedSpec = {
        ...specRes.data,
        documentType: requestedDocType,
        ...(bookSeries
          ? { bookSeries }
          : specRes.data.bookSeries
          ? { bookSeries: specRes.data.bookSeries }
          : {}),
        questionCount:
          requestedDocType === "lesson_plan"
            ? 4
            : requestedDocType === "worksheet"
            ? Math.min(MAX_EXERCISES_PER_WORKSHEET, Math.max(1, specRes.data.questionCount))
            : Math.min(MAX_QUESTIONS_PER_EXAM, Math.max(1, specRes.data.questionCount)),
        subject: nfc(specRes.data.subject),
        grade: nfc(specRes.data.grade),
        topic: nfc(specRes.data.topic),
      };
      totalInputTokens += specRes.inputTokens;
      totalOutputTokens += specRes.outputTokens;
    }

    if (mode === "spec") {
      return NextResponse.json({
        mode: "spec",
        spec: resolvedSpec,
        provider: adapter.provider,
        model: adapter.model,
        usage: {
          inputTokens: totalInputTokens,
          outputTokens: totalOutputTokens,
        },
      });
    }

    const effectiveMode =
      mode === "exam" && resolvedSpec.documentType !== "exam"
        ? resolvedSpec.documentType
        : mode;

    if (effectiveMode === "worksheet") {
      const worksheetRes = await runWithSchemaRetry({
        requestId,
        step: "worksheet",
        adapter,
        systemPrompt: buildWorksheetSystemPrompt(resolvedSpec),
        userPrompt:
          trimmedPrompt ||
          `Tạo phiếu bài tập môn ${resolvedSpec.subject} ${resolvedSpec.grade}, kỹ năng/chủ đề: ${resolvedSpec.topic}`,
        responseSchema: getPhase2WorksheetGeminiSchema(),
        zodSchema: Phase2WorksheetOutputSchema,
        specContext: resolvedSpec,
        logFn,
      });

      totalInputTokens += worksheetRes.inputTokens;
      totalOutputTokens += worksheetRes.outputTokens;

      const normalizedWorksheet: Phase2WorksheetOutput = {
        ...worksheetRes.data,
        title: nfc(worksheetRes.data.title),
        subject: nfc(worksheetRes.data.subject),
        grade: nfc(worksheetRes.data.grade),
        targetSkill: nfc(worksheetRes.data.targetSkill),
        objectives: worksheetRes.data.objectives.map(nfc),
        exercises: worksheetRes.data.exercises.map((ex) => ({
          ...ex,
          prompt: nfc(ex.prompt),
          ...(ex.options
            ? { options: ex.options.map((o) => ({ id: o.id, text: nfc(o.text) })) }
            : {}),
          ...(ex.hint ? { hint: nfc(ex.hint) } : {}),
          answer: nfc(ex.answer),
          explanation: nfc(ex.explanation),
        })),
      };

      const validation = validateGeneratedWorksheet({
        worksheet: normalizedWorksheet,
        spec: resolvedSpec,
      });

      return NextResponse.json({
        mode: "worksheet",
        spec: resolvedSpec,
        provider: adapter.provider,
        model: adapter.model,
        retryCount: worksheetRes.retryCount,
        usage: {
          inputTokens: totalInputTokens,
          outputTokens: totalOutputTokens,
        },
        validation: {
          valid: validation.valid,
          warnings: validation.warnings,
          suspectExerciseIds: validation.suspectExerciseIds,
        },
        worksheet: {
          documentType: "worksheet" as const,
          ...normalizedWorksheet,
          exercises: validation.exercises,
        },
      });
    }

    if (effectiveMode === "lesson_plan") {
      const lessonPlanRes = await runWithSchemaRetry({
        requestId,
        step: "lesson_plan",
        adapter,
        systemPrompt: buildLessonPlanSystemPrompt(resolvedSpec),
        userPrompt:
          trimmedPrompt ||
          `Soạn giáo án GDPT 2018 môn ${resolvedSpec.subject} ${resolvedSpec.grade}, bài học: ${resolvedSpec.topic}`,
        responseSchema: getPhase2LessonPlanGeminiSchema(),
        zodSchema: Phase2LessonPlanOutputSchema,
        specContext: resolvedSpec,
        logFn,
      });

      totalInputTokens += lessonPlanRes.inputTokens;
      totalOutputTokens += lessonPlanRes.outputTokens;

      const normalizedLessonPlan: Phase2LessonPlanOutput = {
        ...lessonPlanRes.data,
        title: nfc(lessonPlanRes.data.title),
        subject: nfc(lessonPlanRes.data.subject),
        grade: nfc(lessonPlanRes.data.grade),
        curriculum: nfc(lessonPlanRes.data.curriculum),
        objectives: {
          knowledge: lessonPlanRes.data.objectives.knowledge.map(nfc),
          competencies: lessonPlanRes.data.objectives.competencies.map(nfc),
          qualities: lessonPlanRes.data.objectives.qualities.map(nfc),
        },
        preparation: {
          teacher: lessonPlanRes.data.preparation.teacher.map(nfc),
          student: lessonPlanRes.data.preparation.student.map(nfc),
        },
        activities: lessonPlanRes.data.activities.map((a) => ({
          ...a,
          title: nfc(a.title),
          objective: nfc(a.objective),
          teacherActions: nfc(a.teacherActions),
          studentActions: nfc(a.studentActions),
          expectedProduct: nfc(a.expectedProduct),
        })),
        assessmentAndHomework: nfc(lessonPlanRes.data.assessmentAndHomework),
      };

      const validation = validateGeneratedLessonPlan({
        lessonPlan: normalizedLessonPlan,
        spec: resolvedSpec,
      });

      return NextResponse.json({
        mode: "lesson_plan",
        spec: resolvedSpec,
        provider: adapter.provider,
        model: adapter.model,
        retryCount: lessonPlanRes.retryCount,
        usage: {
          inputTokens: totalInputTokens,
          outputTokens: totalOutputTokens,
        },
        validation: {
          valid: validation.valid,
          warnings: validation.warnings,
          suspectStepNames: validation.suspectStepNames,
        },
        lessonPlan: {
          documentType: "lesson_plan" as const,
          ...validation.lessonPlan,
        },
      });
    }

    const examRes = await runWithSchemaRetry({
      requestId,
      step: "exam",
      adapter,
      systemPrompt: buildExamSystemPrompt(resolvedSpec),
      userPrompt:
        trimmedPrompt ||
        `Tạo đề thi môn ${resolvedSpec.subject} ${resolvedSpec.grade}, chủ đề: ${resolvedSpec.topic}`,
      responseSchema: getPhase2ExamGeminiSchema(),
      zodSchema: Phase2ExamByGroupsSchema,
      specContext: resolvedSpec,
      logFn,
    });

    totalInputTokens += examRes.inputTokens;
    totalOutputTokens += examRes.outputTokens;

    const rawQuestions = mapGroupsToExamQuestions(examRes.data);
    const validation = validateGeneratedExam({
      questions: rawQuestions,
      reportedTotalPoints: examRes.data.totalPoints,
      spec: resolvedSpec,
    });
    const totalPoints = Number(
      validation.questions.reduce((acc, q) => acc + q.points, 0).toFixed(2)
    );

    return NextResponse.json({
      mode: "exam",
      spec: resolvedSpec,
      provider: adapter.provider,
      model: adapter.model,
      retryCount: examRes.retryCount,
      usage: {
        inputTokens: totalInputTokens,
        outputTokens: totalOutputTokens,
      },
      validation: {
        valid: validation.valid,
        warnings: validation.warnings,
        suspectQuestionIds: validation.suspectQuestionIds,
      },
      exam: {
        title: nfc(examRes.data.title),
        subject: nfc(examRes.data.subject),
        grade: nfc(examRes.data.grade),
        durationMinutes: examRes.data.durationMinutes,
        totalPoints,
        matrix: examRes.data.matrix.map((m) => ({
          ...m,
          topic: nfc(m.topic),
        })),
        questions: validation.questions,
      },
    });
  } catch (err) {
    if (err instanceof LLMTimeoutError) {
      return NextResponse.json(
        {
          error: {
            code: "TIMEOUT",
            message:
              "Hệ thống AI đang quá tải hoặc phản hồi chậm. Vui lòng thử lại sau.",
          },
        },
        { status: 504 }
      );
    }

    if (err instanceof Error && err.message === "SCHEMA_VALIDATION_FAILED") {
      return NextResponse.json(
        {
          error: {
            code: "SCHEMA_VALIDATION_FAILED",
            message:
              "AI sinh tài liệu chưa đúng cấu trúc sau 2 lần thử lại. Vui lòng thử bấm Sinh lại hoặc chỉnh ngắn gọn hơn.",
          },
        },
        { status: 502 }
      );
    }

    return NextResponse.json(
      {
        error: {
          code: "GENERATION_FAILED",
          message: "Không thể sinh tài liệu lúc này. Vui lòng thử lại sau.",
        },
      },
      { status: 502 }
    );
  }
}

export async function POST(req: NextRequest) {
  return handleGenerateRequest(req);
}
