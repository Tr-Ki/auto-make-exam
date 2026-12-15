import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import {
  handleGenerateRequest,
  MAX_EXERCISES_PER_WORKSHEET,
  MAX_PROMPT_CHARS,
  MAX_QUESTIONS_PER_EXAM,
} from "@/app/api/generate/route";
import {
  LLMAdapter,
  LLMGenerateJsonParams,
  LLMTimeoutError,
  MockLLMAdapter,
} from "@/lib/ai/adapter";
import { GenerationLogEntry } from "@/lib/ai/logger";
import { InMemoryDailyCapStore } from "@/lib/security/daily-cap";
import { InMemoryRateLimiter } from "@/lib/security/rate-limiter";

function makeReq(
  body: unknown,
  headersExtra: Record<string, string> = {}
): NextRequest {
  return new NextRequest("http://127.0.0.1:3000/api/generate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...headersExtra,
    },
    body: JSON.stringify(body),
  });
}

describe("POST /api/generate (Step a + Hardening)", () => {
  it("fails closed (503) when GEMINI_API_KEY, RATE_LIMIT_IP_RPM, or DAILY_GENERATION_CAP is missing", async () => {
    const res1 = await handleGenerateRequest(
      makeReq({ mode: "spec", prompt: "Toán 10" }),
      { env: { NODE_ENV: "development" } }
    );
    expect(res1.status).toBe(503);

    const resMissingCap = await handleGenerateRequest(
      makeReq({ mode: "spec", prompt: "Toán 10" }),
      {
        env: {
          NODE_ENV: "development",
          RATE_LIMIT_IP_RPM: "20",
          AI_PROVIDER: "mock",
        },
      }
    );
    expect(resMissingCap.status).toBe(503);

    const resMissingKey = await handleGenerateRequest(
      makeReq({ mode: "spec", prompt: "Toán 10" }),
      {
        env: {
          NODE_ENV: "development",
          RATE_LIMIT_IP_RPM: "20",
          DAILY_GENERATION_CAP: "100",
          AI_PROVIDER: "gemini",
        },
      }
    );
    expect(resMissingKey.status).toBe(503);
  });

  it("converts prompt -> spec -> 4-type exam with MockLLMAdapter, runs semantic validation, and logs tokens only", async () => {
    const logs: GenerationLogEntry[] = [];
    const secretPromptPhrase = "BI_MAT_PROMPT_KHONG_DUOC_LOG";
    const limiter = new InMemoryRateLimiter(10);
    const dailyCapStore = new InMemoryDailyCapStore(100);
    const adapter = new MockLLMAdapter();

    const specRes = await handleGenerateRequest(
      makeReq({
        mode: "spec",
        prompt: `Tạo đề 15 phút Toán lớp 10 ${secretPromptPhrase}`,
      }),
      { adapter, rateLimiter: limiter, dailyCapStore, logFn: (e) => logs.push(e) }
    );
    expect(specRes.status).toBe(200);
    const specJson = await specRes.json();
    expect(specJson.mode).toBe("spec");
    expect(specJson.spec.subject).toBe("Toán học");
    expect(specJson.spec.grade).toBe("Lớp 10");

    const examRes = await handleGenerateRequest(
      makeReq({
        mode: "exam",
        spec: specJson.spec,
      }),
      { adapter, rateLimiter: limiter, dailyCapStore, logFn: (e) => logs.push(e) }
    );
    expect(examRes.status).toBe(200);
    const examJson = await examRes.json();
    expect(examJson.exam.questions.length).toBe(specJson.spec.questionCount);
    expect(examJson.exam.matrix.length).toBeGreaterThan(0);
    expect(examJson.validation.valid).toBe(true);

    const types = new Set(examJson.exam.questions.map((q: { type: string }) => q.type));
    expect(types.has("mcq_single")).toBe(true);
    expect(types.has("true_false")).toBe(true);
    expect(types.has("numerical") || types.has("short_answer")).toBe(true);
    expect(types.has("essay")).toBe(true);

    expect(logs.length).toBe(2);
    expect(logs[0].inputTokens).toBeGreaterThan(0);
    expect(logs[0].outputTokens).toBeGreaterThan(0);
    expect(JSON.stringify(logs)).not.toContain(secretPromptPhrase);
  });

  it("retries up to 2 times on invalid JSON/schema and succeeds on 3rd attempt", async () => {
    const logs: GenerationLogEntry[] = [];
    const flakyAdapter = new MockLLMAdapter(2);
    const res = await handleGenerateRequest(
      makeReq({ mode: "spec", prompt: "Đề Toán 10 15 phút" }),
      {
        adapter: flakyAdapter,
        rateLimiter: new InMemoryRateLimiter(10),
        dailyCapStore: new InMemoryDailyCapStore(100),
        logFn: (e) => logs.push(e),
      }
    );

    expect(res.status).toBe(200);
    expect(logs[0].retryCount).toBe(2);
    expect(logs[0].status).toBe("success");
  });

  it("fails with friendly Vietnamese 502 error after exhausting 2 schema retries", async () => {
    const brokenAdapter = new MockLLMAdapter(5);
    const res = await handleGenerateRequest(
      makeReq({ mode: "spec", prompt: "Đề Toán 10 15 phút" }),
      {
        adapter: brokenAdapter,
        rateLimiter: new InMemoryRateLimiter(10),
        dailyCapStore: new InMemoryDailyCapStore(100),
        logFn: () => {},
      }
    );
    expect(res.status).toBe(502);
    const json = await res.json();
    expect(json.error.code).toBe("SCHEMA_VALIDATION_FAILED");
    expect(json.error.message).toContain("2 lần thử lại");
  });

  it("returns friendly 504 timeout error when LLM times out", async () => {
    const slowAdapter: LLMAdapter = {
      provider: "mock",
      model: "slow-mock",
      async generateJson(_params: LLMGenerateJsonParams) {
        throw new LLMTimeoutError();
      },
    };
    const res = await handleGenerateRequest(
      makeReq({ mode: "spec", prompt: "Đề Toán 10" }),
      {
        adapter: slowAdapter,
        rateLimiter: new InMemoryRateLimiter(10),
        dailyCapStore: new InMemoryDailyCapStore(100),
        logFn: () => {},
      }
    );
    expect(res.status).toBe(504);
    const json = await res.json();
    expect(json.error.code).toBe("TIMEOUT");
  });

  it("ignores spoofed x-forwarded-for on Vercel and enforces trusted x-vercel-forwarded-for rate limit + DAILY_GENERATION_CAP", async () => {
    const limiter = new InMemoryRateLimiter(1);
    const dailyCapStore = new InMemoryDailyCapStore(2);
    const adapter = new MockLLMAdapter();
    const vercelEnv = { VERCEL: "1", NODE_ENV: "production" };

    // Request 1 from real Vercel IP 203.0.113.5, with spoofed x-forwarded-for
    const r1 = await handleGenerateRequest(
      makeReq(
        { mode: "spec", prompt: "Toán 10" },
        {
          "x-vercel-forwarded-for": "203.0.113.5",
          "x-forwarded-for": "10.0.0.1",
        }
      ),
      { adapter, rateLimiter: limiter, dailyCapStore, env: vercelEnv, logFn: () => {} }
    );
    expect(r1.status).toBe(200);

    // Request 2 from SAME real Vercel IP 203.0.113.5 but rotated spoofed x-forwarded-for -> blocked 429!
    const r2 = await handleGenerateRequest(
      makeReq(
        { mode: "spec", prompt: "Toán 10" },
        {
          "x-vercel-forwarded-for": "203.0.113.5",
          "x-forwarded-for": "10.0.0.99",
        }
      ),
      { adapter, rateLimiter: limiter, dailyCapStore, env: vercelEnv, logFn: () => {} }
    );
    expect(r2.status).toBe(429);
    expect((await r2.json()).error.code).toBe("RATE_LIMITED");

    // Request 3 from another real IP uses up global daily cap (limit = 2)
    const r3 = await handleGenerateRequest(
      makeReq(
        { mode: "spec", prompt: "Toán 10" },
        { "x-vercel-forwarded-for": "203.0.113.6" }
      ),
      { adapter, rateLimiter: limiter, dailyCapStore, env: vercelEnv, logFn: () => {} }
    );
    expect(r3.status).toBe(200);

    // Request 4 from 3rd IP hits global DAILY_CAP_EXCEEDED
    const r4 = await handleGenerateRequest(
      makeReq(
        { mode: "spec", prompt: "Toán 10" },
        { "x-vercel-forwarded-for": "203.0.113.7" }
      ),
      { adapter, rateLimiter: limiter, dailyCapStore, env: vercelEnv, logFn: () => {} }
    );
    expect(r4.status).toBe(429);
    expect((await r4.json()).error.code).toBe("DAILY_CAP_EXCEEDED");
  });

  it("rejects prompts > 1500 chars and questionCount > 30", async () => {
    const adapter = new MockLLMAdapter();

    const longRes = await handleGenerateRequest(
      makeReq({ mode: "spec", prompt: "a".repeat(MAX_PROMPT_CHARS + 1) }),
      {
        adapter,
        rateLimiter: new InMemoryRateLimiter(10),
        dailyCapStore: new InMemoryDailyCapStore(100),
        logFn: () => {},
      }
    );
    expect(longRes.status).toBe(400);

    const tooManyRes = await handleGenerateRequest(
      makeReq({
        mode: "exam",
        spec: {
          documentType: "exam",
          subject: "Toán học",
          grade: "Lớp 10",
          topic: "Hàm số",
          durationMinutes: 45,
          questionCount: MAX_QUESTIONS_PER_EXAM + 1,
          difficultyMix: {
            nhanBietPct: 40,
            thongHieuPct: 30,
            vanDungPct: 20,
            vanDungCaoPct: 10,
          },
          questionTypes: ["mcq_single"],
        },
      }),
      {
        adapter,
        rateLimiter: new InMemoryRateLimiter(10),
        dailyCapStore: new InMemoryDailyCapStore(100),
        logFn: () => {},
      }
    );
    expect(tooManyRes.status).toBe(400);
  });

  it("generates differentiated worksheet via spec -> worksheet pipeline and enforces max 25 exercises", async () => {
    const logs: GenerationLogEntry[] = [];
    const secretPhrase = "NOI_DUNG_KHONG_LOG_WORKSHEET";
    const adapter = new MockLLMAdapter();
    const limiter = new InMemoryRateLimiter(20);
    const dailyCapStore = new InMemoryDailyCapStore(100);

    const specRes = await handleGenerateRequest(
      makeReq({
        mode: "spec",
        documentType: "worksheet",
        prompt: `Tạo phiếu bài tập Toán lớp 10 kỹ năng giải bất phương trình bậc hai gồm 6 bài phân hóa ${secretPhrase}`,
      }),
      { adapter, rateLimiter: limiter, dailyCapStore, logFn: (e) => logs.push(e) }
    );
    expect(specRes.status).toBe(200);
    const specJson = await specRes.json();
    expect(specJson.spec.documentType).toBe("worksheet");
    expect(specJson.spec.subject).toBe("Toán học");
    expect(specJson.spec.questionCount).toBe(6);

    const wsRes = await handleGenerateRequest(
      makeReq({
        mode: "worksheet",
        documentType: "worksheet",
        spec: specJson.spec,
      }),
      { adapter, rateLimiter: limiter, dailyCapStore, logFn: (e) => logs.push(e) }
    );
    expect(wsRes.status).toBe(200);
    const wsJson = await wsRes.json();
    expect(wsJson.mode).toBe("worksheet");
    expect(wsJson.worksheet.exercises.length).toBe(6);
    expect(wsJson.validation.valid).toBe(true);

    const levels = new Set(wsJson.worksheet.exercises.map((e: { level: string }) => e.level));
    expect(levels.has("co_ban")).toBe(true);
    expect(levels.has("trung_binh")).toBe(true);
    expect(levels.has("nang_cao")).toBe(true);
    expect(JSON.stringify(logs)).not.toContain(secretPhrase);

    const tooManyWs = await handleGenerateRequest(
      makeReq({
        mode: "worksheet",
        spec: {
          ...specJson.spec,
          questionCount: MAX_EXERCISES_PER_WORKSHEET + 1,
        },
      }),
      { adapter, rateLimiter: limiter, dailyCapStore, logFn: () => {} }
    );
    expect(tooManyWs.status).toBe(400);
  });

  it("generates GDPT 2018 lesson plan with selected bookSeries and 4 CV 5512 steps", async () => {
    const logs: GenerationLogEntry[] = [];
    const adapter = new MockLLMAdapter();
    const limiter = new InMemoryRateLimiter(20);
    const dailyCapStore = new InMemoryDailyCapStore(100);

    const specRes = await handleGenerateRequest(
      makeReq({
        mode: "spec",
        documentType: "lesson_plan",
        bookSeries: "chan_troi_sang_tao",
        prompt: "Soạn giáo án GDPT 2018 môn Ngữ văn lớp 6 bài Thánh Gióng 45 phút",
      }),
      { adapter, rateLimiter: limiter, dailyCapStore, logFn: (e) => logs.push(e) }
    );
    expect(specRes.status).toBe(200);
    const specJson = await specRes.json();
    expect(specJson.spec.documentType).toBe("lesson_plan");
    expect(specJson.spec.bookSeries).toBe("chan_troi_sang_tao");

    const lpRes = await handleGenerateRequest(
      makeReq({
        mode: "lesson_plan",
        documentType: "lesson_plan",
        spec: specJson.spec,
      }),
      { adapter, rateLimiter: limiter, dailyCapStore, logFn: (e) => logs.push(e) }
    );
    expect(lpRes.status).toBe(200);
    const lpJson = await lpRes.json();
    expect(lpJson.mode).toBe("lesson_plan");
    expect(lpJson.lessonPlan.curriculum).toBe("GDPT 2018");
    expect(lpJson.lessonPlan.bookSeries).toBe("chan_troi_sang_tao");
    expect(lpJson.lessonPlan.activities.length).toBe(4);
    expect(lpJson.validation.valid).toBe(true);
    expect(logs.length).toBe(2);
    expect(logs[1].step).toBe("lesson_plan");
  });
});
