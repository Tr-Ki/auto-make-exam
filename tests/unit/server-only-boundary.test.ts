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
    } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

const SERVER_ONLY_ENV_NAMES = [
  "SUPABASE_SERVICE_ROLE_KEY",
  "GEMINI_API_KEY",
  "TURNSTILE_SECRET_KEY",
  "DAILY_COST_CAP_USD",
  "MONTHLY_COST_CAP_USD",
];

const FORBIDDEN_CLIENT_IMPORTS = [
  "@/config/env",
  "@/lib/supabase/server-admin",
  "@/lib/supabase/account-deletion",
  "@/lib/ai-provider",
];

describe("Server-only secrets & module boundary enforcement", () => {
  it("never prefixes server-only secrets with NEXT_PUBLIC_ in .env.example or src/", () => {
    const envExample = fs.readFileSync(path.join(ROOT, ".env.example"), "utf8");
    for (const secret of SERVER_ONLY_ENV_NAMES) {
      expect(envExample.includes(`NEXT_PUBLIC_${secret}`)).toBe(false);
    }

    const srcFiles = walkFiles(path.join(ROOT, "src"));
    for (const file of srcFiles) {
      const content = fs.readFileSync(file, "utf8");
      for (const secret of SERVER_ONLY_ENV_NAMES) {
        expect(content.includes(`NEXT_PUBLIC_${secret}`)).toBe(false);
      }
    }
  });

  it("prevents any 'use client' file from importing server-only modules or referencing SUPABASE_SERVICE_ROLE_KEY", () => {
    const srcFiles = walkFiles(path.join(ROOT, "src"));
    for (const file of srcFiles) {
      const content = fs.readFileSync(file, "utf8");
      const trimmed = content.trimStart();
      const isClientComponent =
        trimmed.startsWith('"use client"') || trimmed.startsWith("'use client'");
      if (!isClientComponent) continue;

      expect(content.includes("SUPABASE_SERVICE_ROLE_KEY")).toBe(false);
      for (const mod of FORBIDDEN_CLIENT_IMPORTS) {
        expect(content.includes(mod)).toBe(false);
      }
    }
  });
});
