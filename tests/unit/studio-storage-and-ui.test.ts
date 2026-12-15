import { afterEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  deleteStudyDocument,
  getSavedDocuments,
  SavedStudyDocument,
  saveStudyDocument,
} from "@/lib/storage";

const originalWindow = globalThis.window;

function installMockWindowStorage() {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
    removeItem(key: string) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };

  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { localStorage: mockStorage },
  });
}

afterEach(() => {
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: originalWindow,
  });
});

describe("Studio Step (b) localStorage & UI controls", () => {
  it("saves, lists, and deletes Phiếu bài tập & Giáo án separately from exams", () => {
    installMockWindowStorage();

    const wsDoc: SavedStudyDocument = {
      id: "ws-test-1",
      documentType: "worksheet",
      createdAt: "2026-12-15",
      title: "Phiếu bài tập Toán 10",
      subject: "Toán học",
      grade: "Lớp 10",
      worksheet: {
        title: "Phiếu bài tập Toán 10",
        subject: "Toán học",
        grade: "Lớp 10",
        targetSkill: "Hàm số bậc hai",
        objectives: ["Xác định đỉnh parabol"],
        exercises: [
          {
            id: "e1",
            level: "co_ban",
            questionType: "short_answer",
            prompt: "Tìm tọa độ đỉnh của y = x^2 - 2x + 3.",
            answer: "(1; 2)",
            explanation: "x = -b/(2a) = 1, y = 2.",
          },
        ],
      },
    };

    const lpDoc: SavedStudyDocument = {
      id: "lp-test-1",
      documentType: "lesson_plan",
      createdAt: "2026-12-15",
      title: "Giáo án Thánh Gióng",
      subject: "Ngữ văn",
      grade: "Lớp 6",
      bookSeries: "ket_noi_tri_thuc",
      lessonPlan: {
        title: "Giáo án Thánh Gióng",
        subject: "Ngữ văn",
        grade: "Lớp 6",
        curriculum: "GDPT 2018",
        bookSeries: "ket_noi_tri_thuc",
        durationMinutes: 45,
        objectives: {
          knowledge: ["Hiểu truyền thuyết Thánh Gióng."],
          competencies: ["Đọc hiểu văn bản."],
          qualities: ["Yêu nước."],
        },
        preparation: {
          teacher: ["SGK, phiếu học tập"],
          student: ["Vở ghi"],
        },
        activities: [
          {
            stepName: "khoi_dong",
            title: "Khởi động",
            durationMinutes: 5,
            objective: "Gợi mở",
            teacherActions: "Chiếu hình ảnh",
            studentActions: "Trả lời",
            expectedProduct: "Ý kiến HS",
          },
          {
            stepName: "hinh_thanh_kien_thuc",
            title: "Hình thành kiến thức",
            durationMinutes: 20,
            objective: "Phân tích",
            teacherActions: "Hướng dẫn",
            studentActions: "Thảo luận",
            expectedProduct: "Phiếu nhóm",
          },
          {
            stepName: "luyen_tap",
            title: "Luyện tập",
            durationMinutes: 12,
            objective: "Củng cố",
            teacherActions: "Nhận xét",
            studentActions: "Làm bài",
            expectedProduct: "Bài làm",
          },
          {
            stepName: "van_dung",
            title: "Vận dụng",
            durationMinutes: 8,
            objective: "Mở rộng",
            teacherActions: "Giao việc",
            studentActions: "Viết đoạn",
            expectedProduct: "Đoạn văn",
          },
        ],
        assessmentAndHomework: "Hoàn thành bài tập về nhà.",
      },
    };

    saveStudyDocument(wsDoc);
    saveStudyDocument(lpDoc);

    const list = getSavedDocuments();
    expect(list.length).toBe(2);
    expect(list[0].id).toBe("lp-test-1");
    expect(list[1].id).toBe("ws-test-1");

    const afterDelete = deleteStudyDocument("ws-test-1");
    expect(afterDelete.length).toBe(1);
    expect(afterDelete[0].id).toBe("lp-test-1");
  });

  it("renders all 3 document type options, GDPT 2018 book series, and warning banners in Studio page", () => {
    const studioFiles = [
      "src/app/studio/page.tsx",
      "src/components/studio/constants.ts",
      "src/components/studio/DocumentTypeSelector.tsx",
      "src/components/studio/PromptComposer.tsx",
      "src/components/studio/SpecEditorCard.tsx",
      "src/components/studio/A4PaperWorkspace.tsx",
    ];
    const studioSource = studioFiles
      .map((f) => fs.readFileSync(path.join(process.cwd(), f), "utf8"))
      .join("\n");

    expect(studioSource).toContain("Đề thi");
    expect(studioSource).toContain("Phiếu bài tập");
    expect(studioSource).toContain("Giáo án");
    expect(studioSource).toContain("Kết nối tri thức với cuộc sống");
    expect(studioSource).toContain("Chân trời sáng tạo");
    expect(studioSource).toContain("Cánh diều");
    expect(studioSource).toContain("III. Tiến trình dạy học (4 hoạt động)");
    expect(studioSource).toContain("Lưu ý kiểm tra phiếu bài tập:");
    expect(studioSource).toContain("Lưu ý kiểm tra giáo án:");
  });
});
