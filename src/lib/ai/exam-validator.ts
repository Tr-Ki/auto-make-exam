import { GenerationSpec } from "@/lib/schemas/documents";
import { Question } from "@/types/exam";

export interface ExamValidationSummary {
  valid: boolean;
  warnings: string[];
  suspectQuestionIds: string[];
  questions: Question[];
}

function normalizeForDuplicateCheck(prompt: string): string {
  return prompt
    .normalize("NFC")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

/**
 * Kiểm tra ngữ nghĩa sau khi LLM sinh đề (bổ sung ngoài Zod schema):
 * 1. Đáp án đúng phải nằm trong danh sách lựa chọn (`mcq_single`, `mcq_multiple`).
 * 2. Số lượng câu hỏi phải khớp `spec.questionCount`.
 * 3. Điểm từng câu > 0 và tổng điểm hợp lệ, khớp `reportedTotalPoints`.
 * 4. Không có câu hỏi trùng lặp nội dung.
 *
 * Câu vi phạm sẽ được gắn cờ `isSuspect: true` + `suspectReasons` để giáo viên duyệt hoặc sinh lại.
 */
export function validateGeneratedExam(params: {
  questions: Question[];
  reportedTotalPoints: number;
  spec: GenerationSpec;
}): ExamValidationSummary {
  const warnings: string[] = [];
  const suspectSet = new Set<string>();
  const seenPrompts = new Map<string, number>();

  const checkedQuestions: Question[] = params.questions.map((q, idx) => {
    const reasons: string[] = [];

    // 1. Kiểm tra điểm câu hỏi hợp lệ (> 0)
    if (!Number.isFinite(q.points) || q.points <= 0) {
      reasons.push("Điểm số của câu hỏi phải lớn hơn 0.");
    }

    // 2. Kiểm tra đáp án đúng thuộc các lựa chọn (Trắc nghiệm)
    if (q.type === "mcq_single") {
      const optionIds = new Set((q.options || []).map((o) => o.id));
      if (!q.options || q.options.length < 2) {
        reasons.push("Câu trắc nghiệm cần ít nhất 2 phương án lựa chọn.");
      } else if (!q.correctOptionId || !optionIds.has(q.correctOptionId)) {
        reasons.push(
          `Đáp án đúng "${q.correctOptionId || "(trống)"}" không nằm trong danh sách lựa chọn.`
        );
      }
    } else if (q.type === "mcq_multiple") {
      const optionIds = new Set((q.options || []).map((o) => o.id));
      const correctIds = q.correctOptionIds || [];
      if (!q.options || q.options.length < 2) {
        reasons.push("Câu trắc nghiệm nhiều đáp án cần ít nhất 2 lựa chọn.");
      } else if (
        correctIds.length === 0 ||
        correctIds.some((id) => !optionIds.has(id))
      ) {
        reasons.push(
          "Có đáp án đúng không thuộc danh sách lựa chọn hoặc đang để trống."
        );
      }
    }

    // 3. Kiểm tra trùng lặp nội dung câu hỏi
    const normPrompt = normalizeForDuplicateCheck(q.prompt);
    const prevIdx = seenPrompts.get(normPrompt);
    if (prevIdx !== undefined) {
      reasons.push(`Nội dung trùng lặp với Câu ${prevIdx + 1}.`);
    } else {
      seenPrompts.set(normPrompt, idx);
    }

    if (reasons.length > 0) {
      suspectSet.add(q.id);
      return {
        ...q,
        isSuspect: true,
        suspectReasons: reasons,
      };
    }

    return {
      ...q,
      isSuspect: false,
      suspectReasons: undefined,
    };
  });

  // 4. Kiểm tra số lượng câu khớp spec
  if (checkedQuestions.length !== params.spec.questionCount) {
    warnings.push(
      `Số câu sinh được (${checkedQuestions.length}) chưa khớp đặc tả (${params.spec.questionCount} câu).`
    );
  }

  // 5. Kiểm tra tổng điểm hợp lệ
  const computedSum = Number(
    checkedQuestions
      .reduce((sum, q) => sum + (Number.isFinite(q.points) ? q.points : 0), 0)
      .toFixed(2)
  );
  if (computedSum <= 0) {
    warnings.push("Tổng điểm đề thi phải lớn hơn 0.");
  } else if (
    Number.isFinite(params.reportedTotalPoints) &&
    Math.abs(computedSum - params.reportedTotalPoints) > 0.05
  ) {
    warnings.push(
      `Tổng điểm cộng các câu (${computedSum} đ) lệch với tổng điểm khai báo (${params.reportedTotalPoints} đ).`
    );
  }

  if (suspectSet.size > 0) {
    warnings.push(
      `Có ${suspectSet.size} câu hỏi bị gắn cờ cần giáo viên kiểm tra lại.`
    );
  }

  return {
    valid: warnings.length === 0 && suspectSet.size === 0,
    warnings,
    suspectQuestionIds: Array.from(suspectSet),
    questions: checkedQuestions,
  };
}
