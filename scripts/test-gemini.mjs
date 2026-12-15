import fs from "node:fs";
import path from "node:path";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const idx = t.indexOf("=");
    if (idx === -1) continue;
    const k = t.slice(0, idx).trim();
    const v = t.slice(idx + 1).trim();
    if (k && !(k in process.env)) process.env[k] = v;
  }
}

loadEnvLocal();

const apiKey = (process.env.GEMINI_API_KEY || "").trim();
const model = (process.env.AI_MODEL || "gemini-2.5-flash").trim();

if (!apiKey) {
  console.error("Loi: Chua co GEMINI_API_KEY trong .env.local hoac bien moi truong.");
  process.exit(1);
}

async function run() {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [
            {
              text: 'Trả về JSON: {"ok":true,"sampleQuestion":"1 + 1 bằng mấy?"}',
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
      },
    }),
  });

  if (!res.ok) {
    console.error("Gemini HTTP error:", res.status, await res.text());
    process.exit(1);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  console.log("Gemini response OK:", text);
  console.log("Tokens:", data?.usageMetadata);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
