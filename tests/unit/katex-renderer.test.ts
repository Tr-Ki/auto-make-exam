import { describe, expect, it } from "vitest";
import { hasMathSyntax, parseMathSegments } from "@/lib/math/parse-math";
import {
  renderMathExpression,
  sanitizeKatexHtml,
} from "@/lib/math/katex-renderer";

describe("Math parser & sanitized KaTeX renderer", () => {
  it("parses inline ($...$, \\(...\\)), display ($$...$$, \\[...\\]) math, and escaped dollar signs", () => {
    const segments = parseMathSegments(
      "Giá là \\$100. Cho $x^2 + 1$ và \\(H_2O\\), tính $$\\frac{a}{b}$$ hoặc \\[\\sqrt{2}\\]."
    );

    expect(segments.some((s) => s.type === "text" && s.content.includes("$100"))).toBe(true);
    const mathSegs = segments.filter((s) => s.type === "math");
    expect(mathSegs).toEqual([
      { type: "math", content: "x^2 + 1", display: false },
      { type: "math", content: "H_2O", display: false },
      { type: "math", content: "\\frac{a}{b}", display: true },
      { type: "math", content: "\\sqrt{2}", display: true },
    ]);
    expect(hasMathSyntax("Không có công thức \\$50")).toBe(false);
    expect(hasMathSyntax("Nghiệm $x = 2$")).toBe(true);
  });

  it("renders valid LaTeX to sanitized KaTeX HTML for Toán/Hóa", () => {
    const mathRes = renderMathExpression("\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}", true);
    expect(mathRes.ok).toBe(true);
    if (mathRes.ok) {
      expect(mathRes.html).toContain("katex");
      expect(mathRes.html).not.toContain("<script");
    }

    const chemRes = renderMathExpression("2H_2 + O_2 \\rightarrow 2H_2O", false);
    expect(chemRes.ok).toBe(true);
  });

  it("returns friendly error without throwing on invalid LaTeX or empty input", () => {
    const broken = renderMathExpression("\\frac{1}{", false);
    expect(broken.ok).toBe(false);
    if (!broken.ok) {
      expect(broken.error).toContain("chưa hợp lệ");
      expect(broken.raw).toBe("\\frac{1}{");
    }

    const unknownMacro = renderMathExpression("\\lenhKhongTonTai{123}", false);
    expect(unknownMacro.ok).toBe(false);

    const empty = renderMathExpression("   ", false);
    expect(empty.ok).toBe(false);
  });

  it("strips unsafe HTML, event handlers, and javascript: URIs in sanitizeKatexHtml", () => {
    const dirty =
      '<span class="katex" onclick="alert(1)"><script>alert(1)</script><iframe src="https://evil.test"></iframe><a href="javascript:alert(1)">bad</a><img src=x onerror=alert(2) /><math><mfrac><mn>1</mn><mn>2</mn></mfrac></math></span>';
    const clean = sanitizeKatexHtml(dirty);

    expect(clean).not.toContain("<script");
    expect(clean).not.toContain("<iframe");
    expect(clean).not.toContain("onclick");
    expect(clean).not.toContain("onerror");
    expect(clean).not.toContain("javascript:");
    expect(clean).toContain("<span class=\"katex\">");
    expect(clean).toContain("<math><mfrac><mn>1</mn><mn>2</mn></mfrac></math>");
  });
});
