import { ExamDocumentSchema } from "@/lib/schemas/documents";
import { ImportDraftQuestion, ManualExamMeta, ManualQuestionType } from "@/lib/import/types";
import { Question } from "@/types/exam";

export interface DraftValidationResult {
  valid: boolean;
  totalPoints: number;
  globalErrors: string[];
  errorsByQuestionId: Record<string, string[]>;
  reviewCount: number;
}

export function createEmptyDraftQuestion(
  type: ManualQuestionType = "mcq_single"
): ImportDraftQuestion {
  return {
    id: `manual-${Math.random().toString(36).slice(2, 8)}-${Date.now().toString(36).slice(-4)}`,
    type,
    prompt: "",
    points: 1,
    options:
      type === "mcq_single"
        ? [
            { id: "A", text: "" },
            { id: "B", text: "" },
            { id: "C", text: "" },
            { id: "D", text: "" },
          ]
        : [],
    correctOptionId: "A",
    correctBoolean: true,
    acceptedAnswers: [""],
    sampleAnswer: "",
    explanation: "",
  };
}

export function duplicateDraftQuestion(
  drafts: ImportDraftQuestion[],
  questionId: string
): ImportDraftQuestion[] {
  const idx = drafts.findIndex((d) => d.id === questionId);
  if (idx === -1) return drafts;
  const orig = drafts[idx];
  const copy: ImportDraftQuestion = {
    ...orig,
    id: `manual-copy-${Math.random().toString(36).slice(2, 8)}-${Date.now().toString(36).slice(-4)}`,
    options: orig.options.map((o) => ({ ...o })),
    acceptedAnswers: [...orig.acceptedAnswers],
    reviewReasons: orig.reviewReasons ? [...orig.reviewReasons] : undefined,
  };
  return [...drafts.slice(0, idx + 1), copy, ...drafts.slice(idx + 1)];
}

export function moveDraftQuestion(
  drafts: ImportDraftQuestion[],
  questionId: string,
  direction: "up" | "down"
): ImportDraftQuestion[] {
  const idx = drafts.findIndex((d) => d.id === questionId);
  if (idx === -1) return drafts;
  const targetIdx = direction === "up" ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= drafts.length) return drafts;

  const next = [...drafts];
  const [item] = next.splice(idx, 1);
  next.splice(targetIdx, 0, item);
  return next;
}

export function deleteDraftQuestion(
  drafts: ImportDraftQuestion[],
  questionId: string
): ImportDraftQuestion[] {
  return drafts.filter((d) => d.id !== questionId);
}

/**
 * Kiểm tra toàn bộ điều kiện hợp lệ trước khi tạo bài kiểm tra từ câu hỏi có sẵn:
 * - Danh sách câu hỏi không rỗng & khớp số câu kỳ vọng (nếu truyền vào)
 * - Nội dung câu hỏi không rỗng
 * - Trắc nghiệm có >= 2 lựa chọn khác rỗng và đáp án đúng nằm trong danh sách lựa chọn đó
 * - Trả lời ngắn có ít nhất 1 đáp án chấp nhận
 * - Điểm từng câu > 0 và tổng điểm > 0
 */
export function validateDraftQuestions(
  drafts: ImportDraftQuestion[],
  expectedCount?: number
): DraftValidationResult {
  const globalErrors: string[] = [];
  const errorsByQuestionId: Record<string, string[]> = {};
  let totalPoints = 0;
  let reviewCount = 0;

  if (!drafts || drafts.length === 0) {
    globalErrors.push("Cần ít nhất 1 câu hỏi để tạo bài kiểm tra.");
    return {
      valid: false,
      totalPoints: 0,
      globalErrors,
      errorsByQuestionId,
      reviewCount: 0,
    };
  }

  if (typeof expectedCount === "number" && drafts.length !== expectedCount) {
    globalErrors.push(
      `Số lượng câu hỏi (${drafts.length}) chưa khớp dữ liệu đã nhập (${expectedCount}).`
    );
  }

  for (const q of drafts) {
    const errs: string[] = [];
    if (q.needsReview) reviewCount += 1;

    if (!q.prompt.trim()) {
      errs.push("Nội dung câu hỏi không được để trống.");
    }

    if (!Number.isFinite(q.points) || q.points <= 0) {
      errs.push("Điểm của câu hỏi phải lớn hơn 0.");
    } else {
      totalPoints += q.points;
    }

    if (q.type === "mcq_single") {
      const filledOpts = q.options.filter((o) => o.text.trim().length > 0);
      if (filledOpts.length < 2) {
        errs.push("Câu trắc nghiệm cần ít nhất 2 lựa chọn có nội dung.");
      } else {
        const optIds = new Set(filledOpts.map((o) => o.id));
        if (!q.correctOptionId || !optIds.has(q.correctOptionId)) {
          errs.push("Đáp án đúng phải thuộc một trong các lựa chọn hợp lệ.");
        }
      }
    } else if (q.type === "short_answer") {
      const validAnswers = q.acceptedAnswers.map((a) => a.trim()).filter(Boolean);
      if (validAnswers.length === 0) {
        errs.push("Câu trả lời ngắn cần ít nhất 1 đáp án chấp nhận.");
      }
    }

    if (errs.length > 0) {
      errorsByQuestionId[q.id] = errs;
    }
  }

  totalPoints = Number(totalPoints.toFixed(2));
  if (!Number.isFinite(totalPoints) || totalPoints <= 0) {
    globalErrors.push("Tổng điểm của bài kiểm tra phải lớn hơn 0.");
  }

  const hasPerQuestionErrors = Object.keys(errorsByQuestionId).length > 0;
  return {
    valid: globalErrors.length === 0 && !hasPerQuestionErrors,
    totalPoints,
    globalErrors,
    errorsByQuestionId,
    reviewCount,
  };
}

/**
 * Chuyển dữ liệu đã xác nhận sang cấu trúc `ExamDocument` chuẩn + mảng `Question[]`
 * tương thích hoàn toàn với phòng thi (`/exam/[id]`), `grader.ts`, `buildExamDocx` và `PrintPreviewModal`.
 */
export function convertDraftsToExamData(
  meta: ManualExamMeta,
  drafts: ImportDraftQuestion[]
) {
  const safeTitle = (meta.title || "").normalize("NFC").trim() || "Bài kiểm tra tự soạn";
  const safeSubject = (meta.subject || "").normalize("NFC").trim() || "Tổng hợp";
  const safeGrade = (meta.grade || "").normalize("NFC").trim() || "Lớp 10";
  const safeDuration = Math.min(180, Math.max(5, Number(meta.durationMinutes) || 15));
  const safeInstructions = (meta.instructions || "").normalize("NFC").trim();

  const questions: Question[] = drafts.map((d, idx) => {
    const explanation =
      d.explanation.normalize("NFC").trim() ||
      (d.type === "essay"
        ? d.sampleAnswer.normalize("NFC").trim() || "Chấm theo hướng dẫn của giáo viên."
        : "Đối chiếu với đáp án chuẩn.");

    if (d.type === "mcq_single") {
      const cleanOpts = d.options
        .filter((o) => o.text.trim().length > 0)
        .map((o) => ({ id: o.id, text: o.text.normalize("NFC").trim() }));
      return {
        id: d.id || `q-${idx + 1}`,
        type: "mcq_single",
        prompt: d.prompt.normalize("NFC").trim(),
        points: d.points,
        options: cleanOpts,
        correctOptionId: d.correctOptionId,
        explanation,
      };
    }

    if (d.type === "true_false") {
      return {
        id: d.id || `q-${idx + 1}`,
        type: "true_false",
        prompt: d.prompt.normalize("NFC").trim(),
        points: d.points,
        correctBoolean: Boolean(d.correctBoolean),
        explanation,
      };
    }

    if (d.type === "short_answer") {
      return {
        id: d.id || `q-${idx + 1}`,
        type: "short_answer",
        prompt: d.prompt.normalize("NFC").trim(),
        points: d.points,
        acceptedAnswers: d.acceptedAnswers
          .map((a) => a.normalize("NFC").trim())
          .filter(Boolean),
        explanation,
      };
    }

    return {
      id: d.id || `q-${idx + 1}`,
      type: "essay",
      prompt: d.prompt.normalize("NFC").trim(),
      points: d.points,
      sampleAnswer: d.sampleAnswer.normalize("NFC").trim() || "Học sinh trình bày đầy đủ lập luận.",
      explanation,
      rubric: [
        {
          id: "r1",
          name: "Nội dung & Lập luận",
          description:
            d.sampleAnswer.normalize("NFC").trim() ||
            "Trình bày đúng trọng tâm câu hỏi.",
          maxPoints: d.points,
        },
      ],
    };
  });

  const totalPoints = Number(
    questions.reduce((sum, q) => sum + q.points, 0).toFixed(2)
  );

  const matrix = [
    {
      topic: safeInstructions || `${safeSubject} (${safeGrade})`,
      nhanBietCount: questions.length,
      thongHieuCount: 0,
      vanDungCount: 0,
      vanDungCaoCount: 0,
      totalPoints,
    },
  ];

  const examDocument = ExamDocumentSchema.parse({
    documentType: "exam",
    title: safeTitle,
    subject: safeSubject,
    grade: safeGrade,
    durationMinutes: safeDuration,
    totalPoints,
    matrix,
    sections: [
      {
        id: "sec-1",
        title: "Phần câu hỏi chính",
        ...(safeInstructions ? { description: safeInstructions } : {}),
        questionIds: questions.map((q) => q.id),
      },
    ],
    questions: questions.map((q) => ({
      id: q.id,
      type: q.type,
      cognitiveLevel: "nhan_biet",
      topicTag: safeSubject,
      prompt: q.prompt,
      points: q.points,
      explanation: q.explanation,
      ...(q.options ? { options: q.options } : {}),
      ...(q.correctOptionId ? { correctOptionId: q.correctOptionId } : {}),
      ...(typeof q.correctBoolean === "boolean"
        ? { correctBoolean: q.correctBoolean }
        : {}),
      ...(q.acceptedAnswers ? { acceptedAnswers: q.acceptedAnswers } : {}),
      ...(q.sampleAnswer ? { sampleAnswer: q.sampleAnswer } : {}),
      ...(q.rubric ? { rubric: q.rubric } : {}),
    })),
  });

  return {
    title: safeTitle,
    subject: safeSubject,
    grade: safeGrade,
    durationMinutes: safeDuration,
    instructions: safeInstructions,
    totalPoints,
    matrix,
    questions,
    examDocument,
  };
}
