import {
  GenerationSpec,
  Phase2LessonPlanOutput,
  Phase2WorksheetExercise,
  Phase2WorksheetOutput,
} from "@/lib/schemas/documents";

export type ValidatedWorksheetExercise = Phase2WorksheetExercise & {
  isSuspect?: boolean;
  suspectReasons?: string[];
};

export interface WorksheetValidationSummary {
  valid: boolean;
  warnings: string[];
  suspectExerciseIds: string[];
  exercises: ValidatedWorksheetExercise[];
}

export interface LessonPlanValidationSummary {
  valid: boolean;
  warnings: string[];
  suspectStepNames: string[];
  lessonPlan: Phase2LessonPlanOutput;
}

const REQUIRED_LESSON_STEPS = [
  "khoi_dong",
  "hinh_thanh_kien_thuc",
  "luyen_tap",
  "van_dung",
] as const;

const STEP_LABELS: Record<string, string> = {
  khoi_dong: "Khởi động",
  hinh_thanh_kien_thuc: "Hình thành kiến thức",
  luyen_tap: "Luyện tập",
  van_dung: "Vận dụng",
};

function normalizeForCheck(text: string): string {
  return text.normalize("NFC").trim().toLowerCase().replace(/\s+/g, " ");
}

function answerMatchesOptions(
  answer: string,
  options: Array<{ id: string; text: string }>
): boolean {
  const normAns = normalizeForCheck(answer);
  if (!normAns) return false;

  return options.some((opt) => {
    const normId = normalizeForCheck(opt.id);
    const normText = normalizeForCheck(opt.text);
    return (
      normAns === normId ||
      normAns === normText ||
      normAns.startsWith(`${normId}.`) ||
      normAns.startsWith(`${normId})`) ||
      normAns.startsWith(`${normId}:`) ||
      normAns.startsWith(`${normId} `)
    );
  });
}

/**
 * Kiểm tra ngữ nghĩa cho Phiếu bài tập sau khi LLM sinh JSON:
 * 1. Mục tiêu và kỹ năng trọng tâm không rỗng.
 * 2. Số lượng bài tập khớp với `spec.questionCount` (tối đa 25).
 * 3. Có phân hóa mức độ (khi có từ 3 bài trở lên nên có ít nhất 2 mức độ).
 * 4. Mỗi bài đều có đáp án/hướng dẫn; nếu là `mcq_single` thì đáp án phải khớp lựa chọn; không trùng lặp đề bài.
 */
export function validateGeneratedWorksheet(params: {
  worksheet: Phase2WorksheetOutput;
  spec: GenerationSpec;
}): WorksheetValidationSummary {
  const warnings: string[] = [];
  const suspectIds = new Set<string>();
  const seenPrompts = new Map<string, number>();

  if (!params.worksheet.targetSkill.trim()) {
    warnings.push("Phiếu bài tập đang thiếu tên kỹ năng/bài học trọng tâm.");
  }

  if (params.worksheet.objectives.length === 0) {
    warnings.push("Phiếu bài tập cần có ít nhất 1 mục tiêu học tập.");
  }

  const expectedCount = Math.min(25, Math.max(1, params.spec.questionCount));
  if (params.worksheet.exercises.length !== expectedCount) {
    warnings.push(
      `Số bài tập sinh được (${params.worksheet.exercises.length}) chưa khớp đặc tả (${expectedCount} bài).`
    );
  }

  const distinctLevels = new Set(params.worksheet.exercises.map((e) => e.level));
  if (params.worksheet.exercises.length >= 3 && distinctLevels.size < 2) {
    warnings.push(
      "Phiếu bài tập có từ 3 bài trở lên nhưng chỉ có 1 mức độ; nên phân hóa thêm mức cơ bản / trung bình / nâng cao."
    );
  }

  const checkedExercises: ValidatedWorksheetExercise[] =
    params.worksheet.exercises.map((ex, idx) => {
      const reasons: string[] = [];

      if (!ex.answer.trim()) {
        reasons.push("Bài tập đang thiếu đáp án hoặc kết quả mẫu.");
      }

      if (!ex.explanation.trim()) {
        reasons.push("Bài tập đang thiếu lời giải hoặc hướng dẫn thực hiện.");
      }

      if (ex.questionType === "mcq_single") {
        if (!ex.options || ex.options.length < 2) {
          reasons.push("Bài trắc nghiệm cần ít nhất 2 phương án lựa chọn.");
        } else if (!answerMatchesOptions(ex.answer, ex.options)) {
          reasons.push(
            `Đáp án "${ex.answer}" chưa khớp với danh sách lựa chọn hiện có.`
          );
        }
      }

      const normPrompt = normalizeForCheck(ex.prompt);
      const prevIdx = seenPrompts.get(normPrompt);
      if (prevIdx !== undefined) {
        reasons.push(`Nội dung bài tập trùng lặp với Bài ${prevIdx + 1}.`);
      } else {
        seenPrompts.set(normPrompt, idx);
      }

      if (reasons.length > 0) {
        suspectIds.add(ex.id);
        return {
          ...ex,
          isSuspect: true,
          suspectReasons: reasons,
        };
      }

      return {
        ...ex,
        isSuspect: false,
        suspectReasons: undefined,
      };
    });

  if (suspectIds.size > 0) {
    warnings.push(
      `Có ${suspectIds.size} bài tập cần giáo viên kiểm tra lại trước khi phát cho học sinh.`
    );
  }

  return {
    valid: warnings.length === 0 && suspectIds.size === 0,
    warnings,
    suspectExerciseIds: Array.from(suspectIds),
    exercises: checkedExercises,
  };
}

/**
 * Kiểm tra ngữ nghĩa cho Giáo án GDPT 2018 sau khi LLM sinh JSON:
 * 1. Đủ 3 nhóm mục tiêu (kiến thức, năng lực, phẩm chất) & chuẩn bị GV/HS.
 * 2. Đủ 4 bước tiến trình hoạt động Công văn 5512 (`khoi_dong`, `hinh_thanh_kien_thuc`, `luyen_tap`, `van_dung`).
 * 3. Mỗi hoạt động có thời lượng > 0 và đủ thông tin GV/HS/Sản phẩm.
 * 4. Tổng thời lượng các hoạt động cân đối với thời lượng tiết học.
 * 5. Bộ sách khớp với đặc tả (nếu giáo viên đã chọn).
 */
export function validateGeneratedLessonPlan(params: {
  lessonPlan: Phase2LessonPlanOutput;
  spec: GenerationSpec;
}): LessonPlanValidationSummary {
  const warnings: string[] = [];
  const suspectSteps = new Set<string>();
  const lp = params.lessonPlan;

  if (
    lp.objectives.knowledge.length === 0 ||
    lp.objectives.competencies.length === 0 ||
    lp.objectives.qualities.length === 0
  ) {
    warnings.push(
      "Mục tiêu giáo án chưa đầy đủ cả 3 nhóm Kiến thức, Năng lực và Phẩm chất theo GDPT 2018."
    );
  }

  if (
    lp.preparation.teacher.length === 0 ||
    lp.preparation.student.length === 0
  ) {
    warnings.push("Phần chuẩn bị cần liệt kê đầy đủ cho cả Giáo viên và Học sinh.");
  }

  const presentSteps = new Set(lp.activities.map((a) => a.stepName));
  for (const requiredStep of REQUIRED_LESSON_STEPS) {
    if (!presentSteps.has(requiredStep)) {
      suspectSteps.add(requiredStep);
      warnings.push(
        `Tiến trình dạy học đang thiếu bước "${STEP_LABELS[requiredStep]}".`
      );
    }
  }

  let sumMinutes = 0;
  for (const act of lp.activities) {
    sumMinutes += Number.isFinite(act.durationMinutes) ? act.durationMinutes : 0;

    if (!Number.isFinite(act.durationMinutes) || act.durationMinutes <= 0) {
      suspectSteps.add(act.stepName);
      warnings.push(
        `Hoạt động "${STEP_LABELS[act.stepName] || act.title}" có thời lượng không hợp lệ.`
      );
    }

    if (
      !act.objective.trim() ||
      !act.teacherActions.trim() ||
      !act.studentActions.trim() ||
      !act.expectedProduct.trim()
    ) {
      suspectSteps.add(act.stepName);
      warnings.push(
        `Hoạt động "${STEP_LABELS[act.stepName] || act.title}" đang thiếu mục tiêu, hoạt động GV/HS hoặc sản phẩm dự kiến.`
      );
    }
  }

  if (
    sumMinutes <= 0 ||
    Math.abs(sumMinutes - params.spec.durationMinutes) > 15
  ) {
    warnings.push(
      `Tổng thời lượng các hoạt động (${sumMinutes} phút) đang chênh lệch so với thời lượng tiết học (${params.spec.durationMinutes} phút).`
    );
  }

  if (params.spec.bookSeries && lp.bookSeries !== params.spec.bookSeries) {
    warnings.push(
      `Bộ sách trong giáo án (${lp.bookSeries}) chưa khớp bộ sách đã chọn (${params.spec.bookSeries}).`
    );
  }

  if (!lp.assessmentAndHomework.trim()) {
    warnings.push("Giáo án đang thiếu phần Đánh giá và hướng dẫn về nhà.");
  }

  return {
    valid: warnings.length === 0 && suspectSteps.size === 0,
    warnings,
    suspectStepNames: Array.from(suspectSteps),
    lessonPlan: lp,
  };
}
