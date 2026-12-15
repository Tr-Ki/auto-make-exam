import { describe, expect, it } from "vitest";
import { validateGeneratedExam } from "@/lib/ai/exam-validator";
import { GenerationSpec } from "@/lib/schemas/documents";
import { Question } from "@/types/exam";

const SPEC: GenerationSpec = {
  documentType: "exam",
  subject: "Toán học",
  grade: "Lớp 10",
  topic: "Hàm số",
  durationMinutes: 15,
  questionCount: 3,
  difficultyMix: {
    nhanBietPct: 40,
    thongHieuPct: 30,
    vanDungPct: 20,
    vanDungCaoPct: 10,
  },
  questionTypes: ["mcq_single", "true_false", "short_answer"],
};

const VALID_QUESTIONS: Question[] = [
  {
    id: "q1",
    type: "mcq_single",
    prompt: "Câu 1: Tìm tập xác định của y = 1/x.",
    points: 1,
    options: [
      { id: "a", text: "R \\ {0}" },
      { id: "b", text: "R" },
    ],
    correctOptionId: "a",
    explanation: "Mẫu số x != 0.",
  },
  {
    id: "q2",
    type: "true_false",
    prompt: "Câu 2: Hàm số y = x^2 đồng biến trên R.",
    points: 1,
    correctBoolean: false,
    explanation: "Nghịch biến trên (-inf; 0).",
  },
  {
    id: "q3",
    type: "short_answer",
    prompt: "Câu 3: Giá trị y(2) với y = 3x + 1.",
    points: 2,
    acceptedAnswers: ["7"],
    explanation: "3*2 + 1 = 7.",
  },
];

describe("Post-generation semantic exam validator", () => {
  it("passes clean valid exam with zero suspect flags", () => {
    const res = validateGeneratedExam({
      questions: VALID_QUESTIONS,
      reportedTotalPoints: 4,
      spec: SPEC,
    });
    expect(res.valid).toBe(true);
    expect(res.warnings).toEqual([]);
    expect(res.suspectQuestionIds).toEqual([]);
  });

  it("flags mcq_single / mcq_multiple when correctOptionId is not in options", () => {
    const badMcq: Question = {
      ...VALID_QUESTIONS[0],
      id: "q-bad-mcq",
      correctOptionId: "z",
    };
    const res = validateGeneratedExam({
      questions: [badMcq, VALID_QUESTIONS[1], VALID_QUESTIONS[2]],
      reportedTotalPoints: 4,
      spec: SPEC,
    });
    expect(res.valid).toBe(false);
    expect(res.suspectQuestionIds).toContain("q-bad-mcq");
    expect(res.questions[0].isSuspect).toBe(true);
    expect(res.questions[0].suspectReasons?.[0]).toContain("không nằm trong danh sách lựa chọn");
  });

  it("flags duplicate questions and question count / total points mismatches", () => {
    const dup: Question = {
      ...VALID_QUESTIONS[0],
      id: "q-dup",
      prompt: "  câu 1: tìm tập xác định của y = 1/x. ",
    };
    const res = validateGeneratedExam({
      questions: [VALID_QUESTIONS[0], dup],
      reportedTotalPoints: 10,
      spec: SPEC,
    });
    expect(res.valid).toBe(false);
    expect(res.suspectQuestionIds).toContain("q-dup");
    expect(res.warnings.some((w) => w.includes("chưa khớp đặc tả"))).toBe(true);
    expect(res.warnings.some((w) => w.includes("lệch với tổng điểm"))).toBe(true);
  });
});
