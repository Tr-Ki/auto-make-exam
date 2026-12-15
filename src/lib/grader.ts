import {
  Question,
  QuestionGradeResult,
  RubricCriterionResult,
  StudentAnswer,
} from "@/types/exam";

function normalizeText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function deterministicShuffle(items: string[], seedStr: string): string[] {
  const arr = [...items];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  for (let i = arr.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  // Avoid accidentally keeping exact original order if length >= 2
  if (arr.length >= 2 && arr.every((v, idx) => v === items[idx])) {
    [arr[0], arr[1]] = [arr[1], arr[0]];
  }
  return arr;
}

export function gradeObjectiveQuestion(
  question: Question,
  answer: StudentAnswer | undefined
): QuestionGradeResult {
  const maxPoints = question.points || 1;
  const emptyResult = (feedback: string): QuestionGradeResult => ({
    questionId: question.id,
    type: question.type,
    score: 0,
    maxPoints,
    isCorrect: false,
    isPartial: false,
    gradedBy: "auto",
    feedback,
  });

  if (!answer) {
    return emptyResult("Chưa có câu trả lời.");
  }

  switch (question.type) {
    case "mcq_single": {
      if (!answer.selectedOptionId) return emptyResult("Chưa chọn đáp án.");
      const ok = answer.selectedOptionId === question.correctOptionId;
      return {
        questionId: question.id,
        type: question.type,
        score: ok ? maxPoints : 0,
        maxPoints,
        isCorrect: ok,
        isPartial: false,
        gradedBy: "auto",
        feedback: ok ? "Chính xác!" : "Chưa chính xác.",
      };
    }

    case "mcq_multiple": {
      const selected = new Set(answer.selectedOptionIds || []);
      const expected = new Set(question.correctOptionIds || []);
      if (selected.size === 0) return emptyResult("Chưa chọn đáp án.");
      const allCorrect =
        selected.size === expected.size &&
        [...expected].every((id) => selected.has(id));
      if (allCorrect) {
        return {
          questionId: question.id,
          type: question.type,
          score: maxPoints,
          maxPoints,
          isCorrect: true,
          isPartial: false,
          gradedBy: "auto",
          feedback: "Chọn đúng toàn bộ đáp án!",
        };
      }
      // Partial credit only if no wrong selection and at least one right
      const wrongCount = [...selected].filter((id) => !expected.has(id)).length;
      const rightCount = [...selected].filter((id) => expected.has(id)).length;
      if (wrongCount === 0 && rightCount > 0 && expected.size > 0) {
        const partialScore = Number(
          ((rightCount / expected.size) * maxPoints).toFixed(2)
        );
        return {
          questionId: question.id,
          type: question.type,
          score: partialScore,
          maxPoints,
          isCorrect: false,
          isPartial: true,
          gradedBy: "auto",
          feedback: `Đúng ${rightCount}/${expected.size} ý (chưa chọn đủ).`,
        };
      }
      return emptyResult("Có phương án chọn chưa chính xác.");
    }

    case "true_false": {
      if (answer.booleanValue === null || answer.booleanValue === undefined) {
        return emptyResult("Chưa chọn Đúng hoặc Sai.");
      }
      const ok = answer.booleanValue === question.correctBoolean;
      return {
        questionId: question.id,
        type: question.type,
        score: ok ? maxPoints : 0,
        maxPoints,
        isCorrect: ok,
        isPartial: false,
        gradedBy: "auto",
        feedback: ok ? "Nhận định chính xác!" : "Nhận định chưa chính xác.",
      };
    }

    case "true_false_multi": {
      const statements = question.statements || [];
      const map = answer.statementMap || {};
      if (statements.length === 0) return emptyResult("Không có mệnh đề.");
      let correctCount = 0;
      statements.forEach((st) => {
        if (map[st.id] === st.correct) correctCount++;
      });
      // THPT 2025 style or proportional scoring
      const ratio = correctCount / statements.length;
      const score = Number((ratio * maxPoints).toFixed(2));
      const allOk = correctCount === statements.length;
      return {
        questionId: question.id,
        type: question.type,
        score,
        maxPoints,
        isCorrect: allOk,
        isPartial: !allOk && correctCount > 0,
        gradedBy: "auto",
        feedback: `Đúng ${correctCount}/${statements.length} mệnh đề.`,
      };
    }

    case "true_false_ng": {
      if (!answer.tfnValue) {
        return emptyResult("Chưa chọn True / False / Not Given.");
      }
      const ok = answer.tfnValue === question.correctTfn;
      return {
        questionId: question.id,
        type: question.type,
        score: ok ? maxPoints : 0,
        maxPoints,
        isCorrect: ok,
        isPartial: false,
        gradedBy: "auto",
        feedback: ok ? "Đối chiếu chính xác!" : "Chưa khớp thông tin trong bài.",
      };
    }

    case "fill_blank": {
      const expectedBlanks = question.blankAnswers || [];
      const userBlanks = answer.blanks || [];
      if (expectedBlanks.length === 0) return emptyResult("Thiếu đáp án mẫu.");
      let correctCount = 0;
      expectedBlanks.forEach((acceptedList, idx) => {
        const val = normalizeText(userBlanks[idx] || "");
        if (val && acceptedList.some((acc) => normalizeText(acc) === val)) {
          correctCount++;
        }
      });
      const allOk = correctCount === expectedBlanks.length;
      const score = Number(
        ((correctCount / expectedBlanks.length) * maxPoints).toFixed(2)
      );
      return {
        questionId: question.id,
        type: question.type,
        score,
        maxPoints,
        isCorrect: allOk,
        isPartial: !allOk && correctCount > 0,
        gradedBy: "auto",
        feedback: `Điền đúng ${correctCount}/${expectedBlanks.length} ô trống.`,
      };
    }

    case "short_answer": {
      const val = normalizeText(answer.textValue || "");
      if (!val) return emptyResult("Chưa nhập câu trả lời.");
      const accepted = question.acceptedAnswers || [];
      const ok = accepted.some((acc) => normalizeText(acc) === val);
      return {
        questionId: question.id,
        type: question.type,
        score: ok ? maxPoints : 0,
        maxPoints,
        isCorrect: ok,
        isPartial: false,
        gradedBy: "auto",
        feedback: ok ? "Đáp án chính xác!" : "Đáp án chưa khớp từ khóa chuẩn.",
      };
    }

    case "numerical": {
      const raw = (answer.numberValue || "").trim().replace(",", ".");
      if (!raw) return emptyResult("Chưa nhập giá trị số.");
      const num = Number(raw);
      if (Number.isNaN(num)) return emptyResult("Giá trị nhập không phải là số hợp lệ.");
      const target = question.correctNumber ?? 0;
      const tol = question.tolerance ?? 0.01;
      const ok = Math.abs(num - target) <= tol;
      return {
        questionId: question.id,
        type: question.type,
        score: ok ? maxPoints : 0,
        maxPoints,
        isCorrect: ok,
        isPartial: false,
        gradedBy: "auto",
        feedback: ok
          ? "Kết quả tính toán chính xác!"
          : `Giá trị đúng là ${target}${question.unit ? ` ${question.unit}` : ""}.`,
      };
    }

    case "cloze_dropdown": {
      const slots = question.clozeSlots || [];
      const picks = answer.clozeSelections || [];
      if (slots.length === 0) return emptyResult("Thiếu cấu hình lựa chọn.");
      let correctCount = 0;
      slots.forEach((slot, idx) => {
        if (picks[idx] && picks[idx] === slot.correctChoice) {
          correctCount++;
        }
      });
      const allOk = correctCount === slots.length;
      const score = Number(((correctCount / slots.length) * maxPoints).toFixed(2));
      return {
        questionId: question.id,
        type: question.type,
        score,
        maxPoints,
        isCorrect: allOk,
        isPartial: !allOk && correctCount > 0,
        gradedBy: "auto",
        feedback: `Chọn đúng ${correctCount}/${slots.length} vị trí.`,
      };
    }

    case "matching": {
      const pairs = question.matchingPairs || [];
      const map = answer.matchingMap || {};
      if (pairs.length === 0) return emptyResult("Thiếu cặp nối.");
      let correctCount = 0;
      pairs.forEach((pair) => {
        if (map[pair.id] === pair.right) correctCount++;
      });
      const allOk = correctCount === pairs.length;
      const score = Number(((correctCount / pairs.length) * maxPoints).toFixed(2));
      return {
        questionId: question.id,
        type: question.type,
        score,
        maxPoints,
        isCorrect: allOk,
        isPartial: !allOk && correctCount > 0,
        gradedBy: "auto",
        feedback: `Ghép đúng ${correctCount}/${pairs.length} cặp.`,
      };
    }

    case "ordering": {
      const expected = question.orderingItems || [];
      const current = answer.orderedItems || [];
      if (expected.length === 0 || current.length === 0) {
        return emptyResult("Chưa sắp xếp thứ tự.");
      }
      let correctPos = 0;
      expected.forEach((item, idx) => {
        if (current[idx] === item) correctPos++;
      });
      const allOk = correctPos === expected.length;
      const score = allOk
        ? maxPoints
        : Number(((correctPos / expected.length) * maxPoints).toFixed(2));
      return {
        questionId: question.id,
        type: question.type,
        score,
        maxPoints,
        isCorrect: allOk,
        isPartial: !allOk && correctPos > 0,
        gradedBy: "auto",
        feedback: allOk
          ? "Sắp xếp đúng hoàn toàn!"
          : `Đúng vị trí ${correctPos}/${expected.length} bước.`,
      };
    }

    default:
      return heuristicRubricGrade(question, answer);
  }
}

export function heuristicRubricGrade(
  question: Question,
  answer: StudentAnswer | undefined
): QuestionGradeResult {
  const maxPoints = question.points || 2;
  const text = (answer?.textValue || "").trim();
  const hasAudio = Boolean(answer?.audioDataUrl);

  if (!text && !hasAudio) {
    return {
      questionId: question.id,
      type: question.type,
      score: 0,
      maxPoints,
      isCorrect: false,
      isPartial: false,
      gradedBy: "ai-demo",
      feedback:
        question.type === "speaking"
          ? "Chưa có bản ghi âm hoặc nội dung nói để chấm."
          : "Chưa có bài viết tự luận để chấm.",
    };
  }

  const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
  const targetWords = question.minWords || (question.type === "speaking" ? 25 : 40);
  const lengthRatio = Math.min(1, words / Math.max(15, targetWords));
  const audioBonus = hasAudio ? 0.35 : 0;
  const qualityFactor = Math.min(
    0.95,
    Math.max(0.35, 0.4 + lengthRatio * 0.45 + audioBonus)
  );

  const rubric = question.rubric || [
    {
      id: "r1",
      name: "Nội dung & Lập luận",
      description: "Đáp ứng đúng trọng tâm câu hỏi và có dẫn chứng.",
      maxPoints: maxPoints * 0.5,
    },
    {
      id: "r2",
      name: "Cấu trúc & Ngôn ngữ",
      description: "Diễn đạt mạch lạc, dùng từ chính xác.",
      maxPoints: maxPoints * 0.5,
    },
  ];

  const rubricBreakdown: RubricCriterionResult[] = rubric.map((crit, idx) => {
    const variance = idx % 2 === 0 ? 1 : 0.92;
    const rawScore = crit.maxPoints * qualityFactor * variance;
    const score = Number(Math.min(crit.maxPoints, rawScore).toFixed(2));
    return {
      criterionName: crit.name,
      score,
      maxPoints: crit.maxPoints,
      comment:
        score / crit.maxPoints >= 0.75
          ? "Đạt yêu cầu tốt, ý rõ ràng và bám sát tiêu chí."
          : "Có ý đúng nhưng cần mở rộng thêm dẫn chứng và chi tiết.",
    };
  });

  const totalScore = Number(
    Math.min(
      maxPoints,
      rubricBreakdown.reduce((sum, item) => sum + item.score, 0)
    ).toFixed(2)
  );

  return {
    questionId: question.id,
    type: question.type,
    score: totalScore,
    maxPoints,
    isCorrect: totalScore >= maxPoints * 0.75,
    isPartial: totalScore > 0 && totalScore < maxPoints * 0.75,
    gradedBy: "ai-demo",
    feedback:
      question.type === "speaking"
        ? `Chấm thử theo Barem Speaking (Demo AI): ${hasAudio ? "Đã ghi nhận file ghi âm. " : ""}${
            words > 0 ? `Phân tích ${words} từ transcript. ` : ""
          }Cấu hình API Key trong AI Studio để chấm chuyên sâu bằng LLM.`
        : `Chấm thử theo Scoring Rubric (Demo AI): Bài viết dài ${words} từ, đáp ứng khoảng ${Math.round(
            (totalScore / maxPoints) * 100
          )}% barem điểm. Gắn Gemini/OpenAI key để AI nhận xét chi tiết từng câu chữ.`,
    rubricBreakdown,
  };
}
