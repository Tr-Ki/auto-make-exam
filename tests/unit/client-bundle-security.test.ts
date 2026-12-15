import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

function walkFiles(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, out);
    } else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe("Client security: no GEMINI_API_KEY, x-ai-key, or system prompts exposed to client", () => {
  it("contains zero x-ai-key references in src/ and no server-only imports in client components", () => {
    const srcFiles = walkFiles(path.join(ROOT, "src"));
    for (const file of srcFiles) {
      const content = fs.readFileSync(file, "utf8");
      expect(content.includes("x-ai-key")).toBe(false);
      expect(content.includes("NEXT_PUBLIC_GEMINI_API_KEY")).toBe(false);

      const trimmed = content.trimStart();
      const isClient =
        trimmed.startsWith('"use client"') || trimmed.startsWith("'use client'");
      if (isClient) {
        expect(content.includes("GEMINI_API_KEY")).toBe(false);
        expect(content.includes("@/prompts/")).toBe(false);
        expect(content.includes("@/lib/ai/adapter")).toBe(false);
        expect(content.includes("@/lib/security/rate-limiter")).toBe(false);
      }
    }
  });

  it("ensures built client bundles under .next/static do not contain GEMINI_API_KEY or system prompt strings", () => {
    const staticDir = path.join(ROOT, ".next", "static");
    if (!fs.existsSync(staticDir)) return;

    const jsChunks = walkFiles(staticDir).filter((f) => f.endsWith(".js"));
    expect(jsChunks.length).toBeGreaterThan(0);

    for (const chunk of jsChunks) {
      const code = fs.readFileSync(chunk, "utf8");
      expect(code.includes("GEMINI_API_KEY")).toBe(false);
      expect(code.includes("x-ai-key")).toBe(false);
      expect(code.includes("exam-v1.0")).toBe(false);
    }
  });
});
