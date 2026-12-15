import { TextRun } from "docx";
import { latexToMath, Math as DocxMath } from "docx/math";
import { parseMathSegments } from "@/lib/math/parse-math";

export interface DocxTextRunOptions {
  bold?: boolean;
  italics?: boolean;
  size?: number;
  color?: string;
  font?: string;
}

export interface DocxParagraphBuildResult {
  children: Array<TextRun | DocxMath>;
  fallbackFormulas: string[];
}

const SYMBOL_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\\Leftrightarrow/g, "⇔"],
  [/\\Rightarrow/g, "⇒"],
  [/\\leftrightarrow/g, "↔"],
  [/\\rightarrow|\\to/g, "→"],
  [/\\leftarrow/g, "←"],
  [/\\rightleftharpoons/g, "⇌"],
  [/\\le(?![a-zA-Z])|\\leq(?![a-zA-Z])/g, "≤"],
  [/\\ge(?![a-zA-Z])|\\geq(?![a-zA-Z])/g, "≥"],
  [/\\ne(?![a-zA-Z])|\\neq(?![a-zA-Z])/g, "≠"],
  [/\\approx/g, "≈"],
  [/\\pm/g, "±"],
  [/\\mp/g, "∓"],
  [/\\times/g, "×"],
  [/\\cdot/g, "·"],
  [/\\div/g, "÷"],
  [/\\infty/g, "∞"],
  [/\\in(?![a-zA-Z])/g, "∈"],
  [/\\notin/g, "∉"],
  [/\\subset/g, "⊂"],
  [/\\cup/g, "∪"],
  [/\\cap/g, "∩"],
  [/\\emptyset/g, "∅"],
  [/\\forall/g, "∀"],
  [/\\exists/g, "∃"],
  [/\\alpha/g, "α"],
  [/\\beta/g, "β"],
  [/\\gamma/g, "γ"],
  [/\\delta/g, "δ"],
  [/\\Delta/g, "Δ"],
  [/\\theta/g, "θ"],
  [/\\lambda/g, "λ"],
  [/\\pi/g, "π"],
  [/\\sigma/g, "σ"],
  [/\\phi/g, "φ"],
  [/\\omega/g, "ω"],
  [/\\Omega/g, "Ω"],
  [/\\degree|\^\s*\\circ/g, "°"],
];

/**
 * Chuyển công thức LaTeX chưa chuyển được sang OMML thành chuỗi Unicode dễ đọc.
 */
export function toReadableMathFallback(latex: string): string {
  let text = latex.trim();

  // Xử lý \ce{...} (Hóa học mhchem) hoặc \text{...} / \mathrm{...}
  text = text.replace(/\\(?:ce|text|mathrm|mathbf)\{([^{}]*)\}/g, "$1");
  // \frac{a}{b} -> (a)/(b) cho 1 tầng đơn giản
  text = text.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, "($1)/($2)");
  // \sqrt{x} -> √(x)
  text = text.replace(/\\sqrt\{([^{}]+)\}/g, "√($1)");

  for (const [pattern, replacement] of SYMBOL_REPLACEMENTS) {
    text = text.replace(pattern, replacement);
  }

  text = text.replace(/\\,|\\;|\\:|\\!/g, " ").replace(/\s+/g, " ").trim();
  return text || latex;
}

/**
 * Chuyển chuỗi văn bản có công thức LaTeX thành danh sách `TextRun | Math` cho thư viện `docx`.
 * - Dùng `latexToMath` chính thức của `docx/math` để xuất OMML chuẩn Microsoft Word.
 * - Khi gặp macro lạ hoặc công thức sai cú pháp, fallback sang text Unicode dễ đọc và ghi nhận danh sách công thức fallback.
 */
export function buildDocxParagraphChildren(
  input: string,
  opts: DocxTextRunOptions = {}
): DocxParagraphBuildResult {
  const font = opts.font || "Times New Roman";
  const size = opts.size ?? 24; // 12pt
  const fallbackFormulas: string[] = [];

  if (!input) {
    return {
      children: [new TextRun({ text: "", font, size, ...opts })],
      fallbackFormulas,
    };
  }

  const segments = parseMathSegments(input);
  if (segments.length === 0) {
    return {
      children: [new TextRun({ text: input, font, size, ...opts })],
      fallbackFormulas,
    };
  }

  const children: Array<TextRun | DocxMath> = [];

  for (const seg of segments) {
    if (seg.type === "text") {
      children.push(
        new TextRun({
          text: seg.content,
          font,
          size,
          bold: opts.bold,
          italics: opts.italics,
          color: opts.color,
        })
      );
      continue;
    }

    try {
      const components = latexToMath(seg.content);
      if (!components || components.length === 0) {
        throw new Error("EMPTY_OMML");
      }
      children.push(
        new DocxMath({
          children: [...components],
        })
      );
    } catch {
      fallbackFormulas.push(seg.content);
      children.push(
        new TextRun({
          text: toReadableMathFallback(seg.content),
          font,
          size,
          bold: opts.bold,
          italics: true,
          color: opts.color,
        })
      );
    }
  }

  return { children, fallbackFormulas };
}
