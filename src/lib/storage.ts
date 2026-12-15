import { SEED_EXAMS } from "@/data/seedExams";
import { AISettings, Exam, ExamSubmission } from "@/types/exam";

const CUSTOM_EXAMS_KEY = "eduexam_custom_exams_v1";
const SUBMISSIONS_KEY = "eduexam_submissions_v1";
const AI_SETTINGS_KEY = "eduexam_ai_settings_v1";

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export function getCustomExams(): Exam[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_EXAMS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getExams(): Exam[] {
  const custom = getCustomExams();
  const customIds = new Set(custom.map((e) => e.id));
  const merged = [...custom, ...SEED_EXAMS.filter((s) => !customIds.has(s.id))];
  return merged;
}

export function saveExam(exam: Exam): Exam[] {
  if (!isBrowser()) return getExams();
  const custom = getCustomExams().filter((e) => e.id !== exam.id);
  const next = [exam, ...custom];
  window.localStorage.setItem(CUSTOM_EXAMS_KEY, JSON.stringify(next));
  return getExams();
}

export function deleteExam(examId: string): Exam[] {
  if (!isBrowser()) return getExams();
  const custom = getCustomExams().filter((e) => e.id !== examId);
  window.localStorage.setItem(CUSTOM_EXAMS_KEY, JSON.stringify(custom));
  return getExams();
}

export function getExamByIdOrCode(idOrCode: string): Exam | undefined {
  const normalized = idOrCode.trim().toLowerCase();
  return getExams().find(
    (e) =>
      e.id.toLowerCase() === normalized || e.code.toLowerCase() === normalized
  );
}

export function getSubmissions(): ExamSubmission[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(SUBMISSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSubmission(submission: ExamSubmission): ExamSubmission[] {
  if (!isBrowser()) return [];
  const current = getSubmissions().filter((s) => s.id !== submission.id);
  const next = [submission, ...current].slice(0, 100);
  window.localStorage.setItem(SUBMISSIONS_KEY, JSON.stringify(next));
  return next;
}

export function getAISettings(): AISettings {
  if (!isBrowser()) {
    return { provider: "gemini", apiKey: "" };
  }
  try {
    const raw = window.localStorage.getItem(AI_SETTINGS_KEY);
    if (!raw) return { provider: "gemini", apiKey: "" };
    const parsed = JSON.parse(raw) as Partial<AISettings>;
    return {
      provider: parsed.provider === "openai" ? "openai" : "gemini",
      apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey : "",
      model: parsed.model,
    };
  } catch {
    return { provider: "gemini", apiKey: "" };
  }
}

export function saveAISettings(settings: AISettings): void {
  if (!isBrowser()) return;
  window.localStorage.setItem(AI_SETTINGS_KEY, JSON.stringify(settings));
}

export function generateExamCode(prefix = "EX"): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = prefix.slice(0, 2).toUpperCase();
  while (code.length < 6) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}
