import { ImportDraftQuestion, ManualExamMeta } from "@/lib/import/types";
import { DocumentType } from "@/lib/schemas/documents";
import { getCustomExams, getSavedDocuments } from "@/lib/storage";

const PREFS_KEY = "eduexam_teacher_prefs_v2";
const MANUAL_DRAFT_KEY = "eduexam_manual_draft_v2";

export interface TeacherPreferences {
  recentSubjects: string[];
  recentGrades: string[];
  lastMode: DocumentType | "from_existing";
  lastUpdatedAt: string;
}

export interface SavedManualDraftState {
  meta: ManualExamMeta;
  drafts: ImportDraftQuestion[];
  savedAtIso: string;
}

export interface RecentDocumentShortcut {
  id: string;
  kind: "exam" | "worksheet" | "lesson_plan";
  title: string;
  subject: string;
  grade: string;
  subtitle: string;
  href: string;
  createdAt: string;
}

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export function getTeacherPreferences(): TeacherPreferences {
  const fallback: TeacherPreferences = {
    recentSubjects: [],
    recentGrades: [],
    lastMode: "exam",
    lastUpdatedAt: "",
  };
  if (!isBrowser()) return fallback;

  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<TeacherPreferences>;
    return {
      recentSubjects: Array.isArray(parsed.recentSubjects)
        ? parsed.recentSubjects.filter((s): s is string => typeof s === "string").slice(0, 5)
        : [],
      recentGrades: Array.isArray(parsed.recentGrades)
        ? parsed.recentGrades.filter((s): s is string => typeof s === "string").slice(0, 5)
        : [],
      lastMode: parsed.lastMode || "exam",
      lastUpdatedAt: typeof parsed.lastUpdatedAt === "string" ? parsed.lastUpdatedAt : "",
    };
  } catch {
    return fallback;
  }
}

export function recordTeacherActivity(params: {
  subject?: string;
  grade?: string;
  mode: DocumentType | "from_existing";
}): void {
  if (!isBrowser()) return;
  try {
    const cur = getTeacherPreferences();
    const subj = params.subject?.trim();
    const grd = params.grade?.trim();

    const nextSubjects = subj
      ? [subj, ...cur.recentSubjects.filter((s) => s !== subj)].slice(0, 5)
      : cur.recentSubjects;
    const nextGrades = grd
      ? [grd, ...cur.recentGrades.filter((g) => g !== grd)].slice(0, 5)
      : cur.recentGrades;

    const next: TeacherPreferences = {
      recentSubjects: nextSubjects,
      recentGrades: nextGrades,
      lastMode: params.mode,
      lastUpdatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {
    // Bỏ qua nếu localStorage bị khóa hoặc đầy
  }
}

export function loadManualDraft(): SavedManualDraftState | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(MANUAL_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedManualDraftState>;
    if (
      !parsed ||
      typeof parsed !== "object" ||
      !parsed.meta ||
      !Array.isArray(parsed.drafts)
    ) {
      return null;
    }
    return {
      meta: {
        title: String(parsed.meta.title || "Bài kiểm tra 15 phút"),
        subject: String(parsed.meta.subject || "Toán học"),
        grade: String(parsed.meta.grade || "Lớp 10"),
        durationMinutes: Number(parsed.meta.durationMinutes) || 15,
        instructions: String(parsed.meta.instructions || ""),
      },
      drafts: parsed.drafts,
      savedAtIso: typeof parsed.savedAtIso === "string" ? parsed.savedAtIso : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveManualDraft(state: SavedManualDraftState): boolean {
  if (!isBrowser()) return false;
  try {
    window.localStorage.setItem(MANUAL_DRAFT_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearManualDraft(): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.removeItem(MANUAL_DRAFT_KEY);
  } catch {
    // ignore
  }
}

/**
 * Lấy tối đa 3 tài liệu gần nhất từ localStorage hiện có (custom exams + saved worksheets/lesson plans)
 * để hiển thị lối tắt “Tiếp tục soạn tài liệu gần nhất”.
 */
export function getRecentDocumentShortcuts(limit = 3): RecentDocumentShortcut[] {
  if (!isBrowser()) return [];
  try {
    const customExams = getCustomExams().map<RecentDocumentShortcut>((ex) => ({
      id: ex.id,
      kind: "exam",
      title: ex.title,
      subject: ex.subject,
      grade: ex.grade,
      subtitle: `Đề thi · ${ex.questions.length} câu · ${ex.durationMinutes} phút`,
      href: `/exam/${ex.id}`,
      createdAt: ex.createdAt || "",
    }));

    const studyDocs = getSavedDocuments().map<RecentDocumentShortcut>((doc) => ({
      id: doc.id,
      kind: doc.documentType,
      title: doc.title,
      subject: doc.subject,
      grade: doc.grade,
      subtitle:
        doc.documentType === "worksheet"
          ? `Phiếu bài tập · ${doc.worksheet.exercises.length} bài`
          : `Giáo án GDPT 2018 · ${doc.lessonPlan.durationMinutes} phút`,
      href: `/studio?tab=exams`,
      createdAt: doc.createdAt || "",
    }));

    return [...studyDocs, ...customExams].slice(0, limit);
  } catch {
    return [];
  }
}

export function formatTimeHHMM(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}
