export type AIProviderName = "gemini" | "openai";

export interface ResolvedAIConfig {
  provider: AIProviderName;
  apiKey: string;
}

export function resolveAIConfig(headers: Headers): ResolvedAIConfig | null {
  const headerProvider = headers.get("x-ai-provider");
  const headerKey = (headers.get("x-ai-key") || "").trim();

  if (headerKey) {
    return {
      provider: headerProvider === "openai" ? "openai" : "gemini",
      apiKey: headerKey,
    };
  }

  const envGemini = (process.env.GEMINI_API_KEY || "").trim();
  const envOpenAI = (process.env.OPENAI_API_KEY || "").trim();

  if (headerProvider === "openai" && envOpenAI) {
    return { provider: "openai", apiKey: envOpenAI };
  }
  if (envGemini) {
    return { provider: "gemini", apiKey: envGemini };
  }
  if (envOpenAI) {
    return { provider: "openai", apiKey: envOpenAI };
  }
  return null;
}

export async function callLLMText(
  config: ResolvedAIConfig,
  systemPrompt: string,
  userPrompt: string,
  expectJson = false
): Promise<string> {
  if (config.provider === "openai") {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.4,
        ...(expectJson ? { response_format: { type: "json_object" } } : {}),
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`OpenAI API error (${res.status}): ${errText.slice(0, 200)}`);
    }
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      throw new Error("Empty OpenAI response");
    }
    return content;
  }

  // Gemini REST API
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
    config.apiKey
  )}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      generationConfig: {
        temperature: 0.4,
        ...(expectJson ? { responseMimeType: "application/json" } : {}),
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 200)}`);
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof text !== "string" || !text.trim()) {
    throw new Error("Empty Gemini response");
  }
  return text;
}

export function extractJsonObject<T>(raw: string): T {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  return JSON.parse(cleaned) as T;
}
