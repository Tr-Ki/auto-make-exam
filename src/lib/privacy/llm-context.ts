import { AbilityGroup } from "@/lib/schemas/documents";

export interface AnonymizedStudentInput {
  anonCode: string;
  abilityGroup?: AbilityGroup | null;
  recentScoreRatio?: number | null;
  weakTopics?: string[];
}

export interface SafeClassroomLLMContext {
  classroomId: string;
  grade: string;
  subject: string;
  studentCount: number;
  groupDistribution: Record<AbilityGroup, number>;
  topWeakTopics: string[];
  students: Array<{
    anonCode: string;
    abilityGroup: AbilityGroup;
    recentScoreRatio: number | null;
  }>;
}

export interface ForbiddenStudentPII {
  fullNames?: string[];
  emails?: string[];
  birthYears?: Array<number | string>;
  realStudentCodes?: string[];
}

/**
 * Xây dựng ngữ cảnh lớp học an toàn (Zero-PII) để đưa vào prompt LLM.
 * Chỉ dùng anonCode (ví dụ HS-001) và số liệu điểm tổng hợp.
 */
export function buildSafeClassroomLLMContext(params: {
  classroomId: string;
  grade: string;
  subject: string;
  students: AnonymizedStudentInput[];
}): SafeClassroomLLMContext {
  const dist: Record<AbilityGroup, number> = {
    yeu: 0,
    trung_binh: 0,
    kha: 0,
    gioi: 0,
  };
  const weakTopicFreq = new Map<string, number>();

  const sanitizedStudents = params.students.map((st, idx) => {
    const group: AbilityGroup = st.abilityGroup || "trung_binh";
    dist[group] += 1;

    for (const topic of st.weakTopics || []) {
      const normalizedTopic = topic.trim().normalize("NFC");
      if (normalizedTopic) {
        weakTopicFreq.set(
          normalizedTopic,
          (weakTopicFreq.get(normalizedTopic) || 0) + 1
        );
      }
    }

    // Ensure anonCode never contains email or whitespace
    const safeCode = /^HS-\d+$/i.test(st.anonCode.trim())
      ? st.anonCode.trim().toUpperCase()
      : `HS-${String(idx + 1).padStart(3, "0")}`;

    return {
      anonCode: safeCode,
      abilityGroup: group,
      recentScoreRatio:
        typeof st.recentScoreRatio === "number" &&
        Number.isFinite(st.recentScoreRatio)
          ? Number(Math.max(0, Math.min(1, st.recentScoreRatio)).toFixed(2))
          : null,
    };
  });

  const topWeakTopics = Array.from(weakTopicFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([topic]) => topic);

  return {
    classroomId: params.classroomId,
    grade: params.grade.normalize("NFC"),
    subject: params.subject.normalize("NFC"),
    studentCount: sanitizedStudents.length,
    groupDistribution: dist,
    topWeakTopics,
    students: sanitizedStudents,
  };
}

/**
 * Kiểm tra bảo vệ trước khi gửi LLM: ném lỗi ngay nếu payload hoặc log
 * vô tình chứa bất kỳ PII học sinh nào (họ tên, email, năm sinh, mã thật).
 */
export function assertNoStudentPII(
  payload: unknown,
  forbidden: ForbiddenStudentPII
): void {
  const serialized =
    typeof payload === "string" ? payload : JSON.stringify(payload);
  const normalizedLower = serialized.normalize("NFC").toLowerCase();

  const checks: Array<{ label: string; values: string[] }> = [
    { label: "fullName", values: forbidden.fullNames || [] },
    { label: "email", values: forbidden.emails || [] },
    {
      label: "birthYear",
      values: (forbidden.birthYears || []).map((v) => String(v)),
    },
    { label: "realStudentCode", values: forbidden.realStudentCodes || [] },
  ];

  for (const group of checks) {
    for (const raw of group.values) {
      const val = raw.trim().normalize("NFC").toLowerCase();
      if (val.length >= 3 && normalizedLower.includes(val)) {
        throw new Error(
          `PII_LEAK_DETECTED: Payload contains forbidden student ${group.label}.`
        );
      }
    }
  }

  // Generic email pattern guard
  if (/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(serialized)) {
    throw new Error("PII_LEAK_DETECTED: Payload contains an email address.");
  }
}

export function redactPIIFromLog(
  logRecord: Record<string, unknown>
): Record<string, unknown> {
  const forbiddenKeys = new Set([
    "fullName",
    "full_name",
    "studentName",
    "student_name",
    "email",
    "birthYear",
    "birth_year",
    "realStudentCode",
    "real_student_code",
  ]);
  const cleaned: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(logRecord)) {
    if (forbiddenKeys.has(k)) {
      cleaned[k] = "[REDACTED_PII]";
    } else if (typeof v === "string") {
      cleaned[k] = v.replace(
        /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi,
        "[REDACTED_EMAIL]"
      );
    } else {
      cleaned[k] = v;
    }
  }
  return cleaned;
}
