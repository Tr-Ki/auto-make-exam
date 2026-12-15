export interface GenerationLogEntry {
  requestId: string;
  step: "spec" | "exam" | "worksheet" | "lesson_plan";
  provider: string;
  model: string;
  promptVersion: string;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
  retryCount: number;
  status: "success" | "failed";
  errorCode?: string;
}

/**
 * Ghi log có cấu trúc cho mỗi lần gọi LLM.
 * BẮT BUỘC: Chỉ ghi token vào/ra, model, latency, trạng thái — KHÔNG log nội dung prompt.
 */
export function logAIGeneration(entry: GenerationLogEntry): void {
  const safePayload: GenerationLogEntry = {
    requestId: entry.requestId,
    step: entry.step,
    provider: entry.provider,
    model: entry.model,
    promptVersion: entry.promptVersion,
    latencyMs: entry.latencyMs,
    inputTokens: entry.inputTokens,
    outputTokens: entry.outputTokens,
    retryCount: entry.retryCount,
    status: entry.status,
    ...(entry.errorCode ? { errorCode: entry.errorCode } : {}),
  };

  console.info(JSON.stringify({ event: "ai_generate", ...safePayload }));
}
