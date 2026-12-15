import { describe, expect, it } from "vitest";
import {
  assertNoStudentPII,
  buildSafeClassroomLLMContext,
  redactPIIFromLog,
} from "@/lib/privacy/llm-context";

describe("Zero-PII protection for classroom LLM payloads and logs", () => {
  it("builds safe classroom context using only anonymized student codes", () => {
    const ctx = buildSafeClassroomLLMContext({
      classroomId: "cls-10a1",
      grade: "Lớp 10",
      subject: "Toán học",
      students: [
        {
          anonCode: "HS-001",
          abilityGroup: "yeu",
          recentScoreRatio: 0.45,
          weakTopics: ["Hàm số bậc hai", "Bất phương trình"],
        },
        {
          anonCode: "HS-002",
          abilityGroup: "kha",
          recentScoreRatio: 0.8,
          weakTopics: ["Hàm số bậc hai"],
        },
      ],
    });

    const rawJson = JSON.stringify(ctx);
    expect(ctx.studentCount).toBe(2);
    expect(ctx.groupDistribution.yeu).toBe(1);
    expect(ctx.groupDistribution.kha).toBe(1);
    expect(ctx.topWeakTopics[0]).toBe("Hàm số bậc hai");

    expect(() =>
      assertNoStudentPII(rawJson, {
        fullNames: ["Nguyễn Minh An", "Trần Bảo Ngọc"],
        emails: ["an.nguyen@school.edu.vn", "ngoc.tran@gmail.com"],
        birthYears: [2010, 2009],
        realStudentCodes: ["SV2026001", "22520001"],
      })
    ).not.toThrow();
  });

  it("rejects any payload that leaks student name, email, birth year, or real ID", () => {
    expect(() =>
      assertNoStudentPII(
        { prompt: "Tạo bài cho em Nguyễn Minh An lớp 10A1" },
        { fullNames: ["Nguyễn Minh An"] }
      )
    ).toThrow(/PII_LEAK_DETECTED/);

    expect(() =>
      assertNoStudentPII(
        { notes: "Contact parent@example.com" },
        { emails: ["parent@example.com"] }
      )
    ).toThrow(/PII_LEAK_DETECTED/);

    expect(() =>
      assertNoStudentPII(
        { student: "Code SV2026001 needs help" },
        { realStudentCodes: ["SV2026001"] }
      )
    ).toThrow(/PII_LEAK_DETECTED/);
  });

  it("redacts PII keys and emails from telemetry log objects", () => {
    const safe = redactPIIFromLog({
      requestId: "req-1",
      studentName: "Nguyễn Văn A",
      email: "hocsinh@gmail.com",
      message: "Error for test@school.vn",
      latencyMs: 320,
    });
    expect(safe.studentName).toBe("[REDACTED_PII]");
    expect(safe.email).toBe("[REDACTED_PII]");
    expect(safe.message).toBe("Error for [REDACTED_EMAIL]");
    expect(safe.latencyMs).toBe(320);
  });
});
