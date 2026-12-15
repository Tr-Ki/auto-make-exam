import katex from "katex";

export type RenderMathResult =
  | { ok: true; html: string }
  | { ok: false; error: string; raw: string };

const ALLOWED_TAGS = new Set([
  "span",
  "math",
  "semantics",
  "mrow",
  "mi",
  "mo",
  "mn",
  "msup",
  "msub",
  "msubsup",
  "mfrac",
  "msqrt",
  "mroot",
  "mtable",
  "mtr",
  "mtd",
  "mtext",
  "mspace",
  "mover",
  "munder",
  "munderover",
  "mpadded",
  "mstyle",
  "menclose",
  "mglyph",
  "annotation",
  "svg",
  "path",
  "line",
  "rect",
  "g",
  "use",
]);

const ALLOWED_ATTRS = new Set([
  "class",
  "style",
  "aria-hidden",
  "xmlns",
  "encoding",
  "mathvariant",
  "stretchy",
  "fence",
  "separator",
  "accent",
  "lspace",
  "rspace",
  "width",
  "height",
  "viewbox",
  "preserveaspectratio",
  "d",
  "x",
  "y",
  "x1",
  "y1",
  "x2",
  "y2",
  "rx",
  "ry",
  "fill",
  "stroke",
  "stroke-width",
  "transform",
  "href",
  "xlink:href",
]);

function sanitizeAttributes(attrString: string): string {
  const safeAttrs: string[] = [];
  const attrRegex =
    /([a-zA-Z0-9_:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  let match: RegExpExecArray | null;

  while ((match = attrRegex.exec(attrString)) !== null) {
    const rawName = match[1];
    const nameLower = rawName.toLowerCase();
    const value = match[2] ?? match[3] ?? match[4] ?? "";

    // Chặn tuyệt đối event handlers (onload, onerror, onclick...)
    if (nameLower.startsWith("on")) continue;
    if (!ALLOWED_ATTRS.has(nameLower)) continue;

    // Chặn javascript: / vbscript: / data:text/html trong style hoặc href
    const normVal = value.replace(/[\s\u0000-\u001f]+/g, "").toLowerCase();
    if (
      normVal.includes("javascript:") ||
      normVal.includes("vbscript:") ||
      normVal.includes("data:text/html") ||
      normVal.includes("expression(")
    ) {
      continue;
    }

    // Chỉ cho phép internal fragment (#...) trên href/xlink:href nếu có
    if (
      (nameLower === "href" || nameLower === "xlink:href") &&
      !value.trim().startsWith("#")
    ) {
      continue;
    }

    const escaped = value
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    safeAttrs.push(`${rawName}="${escaped}"`);
  }

  return safeAttrs.length > 0 ? ` ${safeAttrs.join(" ")}` : "";
}

/**
 * Làm sạch HTML đầu ra từ KaTeX theo cơ chế allowlist chặt chẽ:
 * loại bỏ hoàn toàn thẻ nguy hiểm (<script>, <iframe>, <style>, <object>, <embed>...),
 * mọi thuộc tính sự kiện on* và mọi URL không an toàn.
 */
export function sanitizeKatexHtml(html: string): string {
  if (!html) return "";

  // 1. Gỡ bỏ hoàn toàn cặp thẻ nguy hiểm cùng nội dung bên trong
  let cleaned = html.replace(
    /<\s*(script|style|iframe|object|embed|form|input|textarea|button|meta|link|base)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi,
    ""
  );
  cleaned = cleaned.replace(
    /<\s*(script|style|iframe|object|embed|form|input|textarea|button|meta|link|base)\b[^>]*\/?>/gi,
    ""
  );

  // 2. Lọc từng HTML/MathML/SVG tag theo allowlist
  cleaned = cleaned.replace(
    /<\s*(\/?)\s*([a-zA-Z0-9:-]+)([^>]*)>/g,
    (full, slash: string, tagName: string, rawAttrs: string) => {
      const lowerTag = tagName.toLowerCase();
      if (!ALLOWED_TAGS.has(lowerTag)) {
        return "";
      }
      if (slash === "/") {
        return `</${lowerTag}>`;
      }
      const selfClosing = rawAttrs.trim().endsWith("/") ? " /" : "";
      const safeAttrs = sanitizeAttributes(rawAttrs);
      return `<${lowerTag}${safeAttrs}${selfClosing}>`;
    }
  );

  return cleaned;
}

/**
 * Biên dịch biểu thức LaTeX bằng KaTeX (trust: false) và sanitize HTML đầu ra.
 * Khi gặp công thức sai cú pháp, trả về `{ ok: false }` để UI hiển thị cảnh báo thân thiện.
 */
export function renderMathExpression(
  latex: string,
  displayMode = false
): RenderMathResult {
  const trimmed = latex.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: "Công thức trống",
      raw: latex,
    };
  }

  try {
    const rawHtml = katex.renderToString(trimmed, {
      displayMode,
      throwOnError: true,
      strict: "ignore",
      trust: false,
      maxExpand: 200,
      maxSize: 10,
    });

    const sanitized = sanitizeKatexHtml(rawHtml);
    if (!sanitized) {
      return {
        ok: false,
        error: "Không thể hiển thị công thức an toàn",
        raw: trimmed,
      };
    }

    return { ok: true, html: sanitized };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error && err.message
          ? `Công thức chưa hợp lệ (${err.message.replace(/^KaTeX parse error:\s*/i, "")})`
          : "Công thức chưa hợp lệ",
      raw: trimmed,
    };
  }
}
