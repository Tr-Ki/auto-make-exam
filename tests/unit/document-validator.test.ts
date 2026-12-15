import { describe, expect, it } from "vitest";
import {
  validateGeneratedLessonPlan,
  validateGeneratedWorksheet,
} from "@/lib/ai/document-validator";
import { GenerationSpec } from "@/lib/schemas/documents";

const BASE_WORKSHEET_SPEC: GenerationSpec = {
  documentType: "worksheet",
  subject: "Toán học",
  grade: "Lớp 10",
  topic: "Bất phương trình bậc hai",
  durationMinutes: 20,
  questionCount: 3,
  difficultyMix: {
    nhanBietPct: 40,
    thongHieuPct: 30,
    vanDungPct: 20,
    vanDungCaoPct: 10,
  },
  questionTypes: ["mcq_single", "short_answer", "essay"],
};

const BASE_LESSON_PLAN_SPEC: GenerationSpec = {
  documentType: "lesson_plan",
  subject: "Ngữ văn",
  grade: "Lớp 6",
  topic: "Thánh Gióng",
  bookSeries: "chan_troi_sang_tao",
  durationMinutes: 45,
  questionCount: 4,
  difficultyMix: {
    nhanBietPct: 40,
    thongHieuPct: 30,
    vanDungPct: 20,
    vanDungCaoPct: 10,
  },
  questionTypes: ["essay"],
};

describe("Document semantic validators (Phiếu bài tập & Giáo án)", () => {
  it("passes valid differentiated worksheet without warnings", () => {
    const summary = validateGeneratedWorksheet({
      spec: BASE_WORKSHEET_SPEC,
      worksheet: {
        title: "Phiếu bài tập Toán 10",
        subject: "Toán học",
        grade: "Lớp 10",
        targetSkill: "Bất phương trình bậc hai",
        objectives: ["Xét dấu tam thức bậc hai"],
        exercises: [
          {
            id: "w1",
            level: "co_ban",
            questionType: "mcq_single",
            prompt: "Tam thức x^2 - 1 > 0 có nghiệm nào?",
            options: [
              { id: "A", text: "x < -1 hoặc x > 1" },
              { id: "B", text: "-1 < x < 1" },
            ],
            answer: "A",
            explanation: "Nghiệm là -1 và 1.",
          },
          {
            id: "w2",
            level: "trung_binh",
            questionType: "short_answer",
            prompt: "Tìm số nghiệm nguyên của x^2 - 4 <= 0.",
            answer: "5",
            explanation: "Các số nguyên từ -2 đến 2 gồm 5 số.",
          },
          {
            id: "w3",
            level: "nang_cao",
            questionType: "essay",
            prompt: "Tìm m để x^2 - 2mx + 4 > 0 với mọi x.",
            answer: "-2 < m < 2",
            explanation: "Delta phẩy < 0.",
          },
        ],
      },
    });

    expect(summary.valid).toBe(true);
    expect(summary.warnings).toEqual([]);
    expect(summary.suspectExerciseIds).toEqual([]);
  });

  it("flags suspect worksheet exercises (bad MCQ answer, duplicate, missing differentiation, count mismatch)", () => {
    const summary = validateGeneratedWorksheet({
      spec: BASE_WORKSHEET_SPEC,
      worksheet: {
        title: "Phiếu bài tập lỗi",
        subject: "Toán học",
        grade: "Lớp 10",
        targetSkill: "Kỹ năng X",
        objectives: ["Mục tiêu"],
        exercises: [
          {
            id: "w1",
            level: "co_ban",
            questionType: "mcq_single",
            prompt: "Câu trùng lặp",
            options: [
              { id: "A", text: "1" },
              { id: "B", text: "2" },
            ],
            answer: "Z",
            explanation: "Đáp án Z không tồn tại.",
          },
          {
            id: "w2",
            level: "co_ban",
            questionType: "short_answer",
            prompt: "Câu trùng lặp",
            answer: "3",
            explanation: "Lời giải 2.",
          },
          {
            id: "w3",
            level: "co_ban",
            questionType: "short_answer",
            prompt: "Câu 3",
            answer: "4",
            explanation: "Lời giải 3.",
          },
          {
            id: "w4",
            level: "co_ban",
            questionType: "essay",
            prompt: "Câu 4",
            answer: "5",
            explanation: "Lời giải 4.",
          },
        ],
      },
    });

    expect(summary.valid).toBe(false);
    expect(summary.suspectExerciseIds).toEqual(["w1", "w2"]);
    expect(summary.warnings.some((w) => w.includes("chưa khớp đặc tả"))).toBe(true);
    expect(summary.warnings.some((w) => w.includes("phân hóa"))).toBe(true);
  });

  it("passes valid 4-step GDPT 2018 lesson plan without warnings", () => {
    const summary = validateGeneratedLessonPlan({
      spec: BASE_LESSON_PLAN_SPEC,
      lessonPlan: {
        title: "Thánh Gióng",
        subject: "Ngữ văn",
        grade: "Lớp 6",
        curriculum: "GDPT 2018",
        bookSeries: "chan_troi_sang_tao",
        durationMinutes: 45,
        objectives: {
          knowledge: ["Hiểu nội dung và ý nghĩa truyền thuyết Thánh Gióng."],
          competencies: ["Đọc hiểu văn bản tự sự dân gian."],
          qualities: ["Yêu nước, biết ơn thế hệ đi trước."],
        },
        preparation: {
          teacher: ["SGK, phiếu học tập"],
          student: ["Soạn bài theo gợi ý SGK"],
        },
        activities: [
          {
            stepName: "khoi_dong",
            title: "Khởi động",
            durationMinutes: 5,
            objective: "Tạo tâm thế",
            teacherActions: "Chiếu tranh ảnh",
            studentActions: "Chia sẻ hiểu biết",
            expectedProduct: "Ý kiến HS",
          },
          {
            stepName: "hinh_thanh_kien_thuc",
            title: "Hình thành kiến thức",
            durationMinutes: 20,
            objective: "Phân tích hình tượng Thánh Gióng",
            teacherActions: "Phát phiếu học tập",
            studentActions: "Thảo luận nhóm",
            expectedProduct: "Phiếu học tập hoàn thiện",
          },
          {
            stepName: "luyen_tap",
            title: "Luyện tập",
            durationMinutes: 12,
            objective: "Củng cố đặc điểm truyền thuyết",
            teacherActions: "Tổ chức trò chơi",
            studentActions: "Trả lời nhanh",
            expectedProduct: "Đáp án đúng",
          },
          {
            stepName: "van_dung",
            title: "Vận dụng",
            durationMinutes: 8,
            objective: "Liên hệ thực tiễn",
            teacherActions: "Giao nhiệm vụ viết đoạn",
            studentActions: "Trình bày đoạn ngắn",
            expectedProduct: "Đoạn văn 5 câu",
          },
        ],
        assessmentAndHomework: "Đánh giá qua phiếu và viết đoạn hoàn chỉnh ở nhà.",
      },
    });

    expect(summary.valid).toBe(true);
    expect(summary.warnings).toEqual([]);
    expect(summary.suspectStepNames).toEqual([]);
  });

  it("flags missing GDPT 2018 steps, duration mismatch, and wrong book series", () => {
    const summary = validateGeneratedLessonPlan({
      spec: BASE_LESSON_PLAN_SPEC,
      lessonPlan: {
        title: "Thánh Gióng",
        subject: "Ngữ văn",
        grade: "Lớp 6",
        curriculum: "GDPT 2018",
        bookSeries: "canh_dieu",
        durationMinutes: 45,
        objectives: {
          knowledge: ["Kiến thức 1"],
          competencies: ["Năng lực 1"],
          qualities: ["Phẩm chất 1"],
        },
        preparation: {
          teacher: ["Giáo án"],
          student: ["SGK"],
        },
        activities: [
          {
            stepName: "khoi_dong",
            title: "Khởi động",
            durationMinutes: 5,
            objective: "Mục tiêu",
            teacherActions: "GV",
            studentActions: "HS",
            expectedProduct: "SP",
          },
          {
            stepName: "hinh_thanh_kien_thuc",
            title: "HTKT",
            durationMinutes: 5,
            objective: "Mục tiêu",
            teacherActions: "GV",
            studentActions: "HS",
            expectedProduct: "SP",
          },
          {
            stepName: "luyen_tap",
            title: "LT",
            durationMinutes: 5,
            objective: "Mục tiêu",
            teacherActions: "GV",
            studentActions: "HS",
            expectedProduct: "SP",
          },
          {
            stepName: "luyen_tap",
            title: "LT 2",
            durationMinutes: 5,
            objective: "Mục tiêu",
            teacherActions: "GV",
            studentActions: "HS",
            expectedProduct: "SP",
          },
        ],
        assessmentAndHomework: "Dặn dò",
      },
    });

    expect(summary.valid).toBe(false);
    expect(summary.suspectStepNames).toContain("van_dung");
    expect(summary.warnings.some((w) => w.includes("Vận dụng"))).toBe(true);
    expect(summary.warnings.some((w) => w.includes("chênh lệch"))).toBe(true);
    expect(summary.warnings.some((w) => w.includes("Bộ sách"))).toBe(true);
  });
});
