import { beforeEach, describe, expect, it } from "vitest";
import {
  clearManualDraft,
  formatTimeHHMM,
  getRecentDocumentShortcuts,
  getTeacherPreferences,
  loadManualDraft,
  recordTeacherActivity,
  saveManualDraft,
} from "@/lib/studio-preferences";
import {
  reorderDraftQuestionByIndex,
  switchQuestionTypePreservingData,
} from "@/components/ManualExamBuilder";
import { ImportDraftQuestion } from "@/lib/import/types";

function makeMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
}

describe("studio-preferences & manual draft persistence", () => {
  beforeEach(() => {
    const mem = makeMemoryStorage();
    Object.defineProperty(globalThis, "localStorage", {
      value: mem,
      configurable: true,
    });
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: mem },
      configurable: true,
    });
  });

  it("handles missing or corrupt JSON in localStorage safely", () => {
    localStorage.setItem("eduexam_teacher_prefs_v2", "{broken json");
    localStorage.setItem("eduexam_manual_draft_v2", "not-json");

    const prefs = getTeacherPreferences();
    expect(prefs.recentSubjects).toEqual([]);
    expect(prefs.recentGrades).toEqual([]);
    expect(prefs.lastMode).toBe("exam");

    expect(loadManualDraft()).toBeNull();
  });

  it("records teacher activity and keeps most recent unique subjects & grades", () => {
    recordTeacherActivity({ subject: "Toán", grade: "Lớp 10", mode: "exam" });
    recordTeacherActivity({
      subject: "Ngữ văn",
      grade: "Lớp 6",
      mode: "lesson_plan",
    });
    recordTeacherActivity({ subject: "Toán", grade: "Lớp 10", mode: "worksheet" });

    const prefs = getTeacherPreferences();
    expect(prefs.recentSubjects[0]).toBe("Toán");
    expect(prefs.recentSubjects).toContain("Ngữ văn");
    expect(prefs.lastMode).toBe("worksheet");
  });

  it("saves, loads and clears manual drafts cleanly", () => {
    const draft: ImportDraftQuestion = {
      id: "q-1",
      type: "mcq_single",
      prompt: "2 + 2 = ?",
      options: [
        { id: "A", text: "3" },
        { id: "B", text: "4" },
      ],
      correctOptionId: "B",
      correctBoolean: true,
      acceptedAnswers: [],
      sampleAnswer: "",
      explanation: "",
      points: 1,
      needsReview: false,
    };

    const ok = saveManualDraft({
      meta: {
        title: "Kiểm tra nhanh",
        subject: "Toán",
        grade: "Lớp 6",
        durationMinutes: 15,
        instructions: "",
      },
      drafts: [draft],
      savedAtIso: "2026-12-15T08:05:00.000Z",
    });

    expect(ok).toBe(true);
    const loaded = loadManualDraft();
    expect(loaded?.meta.title).toBe("Kiểm tra nhanh");
    expect(loaded?.drafts).toHaveLength(1);
    expect(loaded?.drafts[0].prompt).toBe("2 + 2 = ?");

    clearManualDraft();
    expect(loadManualDraft()).toBeNull();
  });

  it("reads recent shortcuts from legacy custom exam and study document localStorage keys", () => {
    localStorage.setItem(
      "eduexam_custom_exams_v1",
      JSON.stringify([
        {
          id: "custom-1",
          code: "TO9999",
          title: "Đề Toán 10 cũ",
          subject: "Toán",
          grade: "Lớp 10",
          curriculum: "GDPT 2018",
          durationMinutes: 15,
          description: "",
          createdBy: "GV",
          createdAt: "2026-12-14",
          isPublic: true,
          isSeeded: false,
          questions: [],
        },
      ])
    );

    const shortcuts = getRecentDocumentShortcuts(3);
    expect(shortcuts.length).toBeGreaterThanOrEqual(1);
    expect(shortcuts[0].title).toBe("Đề Toán 10 cũ");
    expect(shortcuts[0].href).toBe("/exam/custom-1");
  });

  it("formats HH:MM safely for valid and invalid dates", () => {
    expect(formatTimeHHMM("invalid")).toBe("");
    expect(formatTimeHHMM("2026-12-15T10:05:00.000Z")).toMatch(/^\d{2}:\d{2}$/);
  });
});

describe("ManualExamBuilder pure touch & type-switch helpers", () => {
  const sampleQ: ImportDraftQuestion = {
    id: "q1",
    type: "mcq_single",
    prompt: "Thủ đô của Việt Nam là gì?",
    options: [
      { id: "A", text: "Hà Nội" },
      { id: "B", text: "Huế" },
    ],
    correctOptionId: "A",
    correctBoolean: true,
    acceptedAnswers: [],
    sampleAnswer: "",
    explanation: "Hà Nội là thủ đô.",
    points: 2,
    needsReview: false,
  };

  it("reorders questions cleanly by pointer drag indices", () => {
    const q2 = { ...sampleQ, id: "q2", prompt: "Câu 2" };
    const q3 = { ...sampleQ, id: "q3", prompt: "Câu 3" };
    const reordered = reorderDraftQuestionByIndex([sampleQ, q2, q3], 0, 2);
    expect(reordered.map((q) => q.id)).toEqual(["q2", "q3", "q1"]);

    // Out-of-bounds is a no-op
    expect(reorderDraftQuestionByIndex([sampleQ, q2], 0, 5).map((q) => q.id)).toEqual([
      "q1",
      "q2",
    ]);
  });

  it("preserves prompt, points, explanation and carries answer text across type switches", () => {
    const asShort = switchQuestionTypePreservingData(sampleQ, "short_answer");
    expect(asShort.type).toBe("short_answer");
    expect(asShort.prompt).toBe(sampleQ.prompt);
    expect(asShort.points).toBe(2);
    expect(asShort.explanation).toBe(sampleQ.explanation);
    expect(asShort.acceptedAnswers[0]).toBe("Hà Nội");

    const asEssay = switchQuestionTypePreservingData(asShort, "essay");
    expect(asEssay.type).toBe("essay");
    expect(asEssay.sampleAnswer).toBe("Hà Nội");
  });
});
