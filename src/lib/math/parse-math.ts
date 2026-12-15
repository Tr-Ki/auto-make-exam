export type MathSegment =
  | { type: "text"; content: string }
  | { type: "math"; content: string; display: boolean };

/**
 * Tách chuỗi văn bản tiếng Việt có xen lẫn công thức LaTeX thành các đoạn text / math.
 * Hỗ trợ:
 * - Display math: $$...$$ và \[...\]
 * - Inline math: $...$ và \(...\)
 * - Bỏ qua ký hiệu \$ đã escape (chuyển thành ký tự "$" thường).
 */
export function parseMathSegments(input: string): MathSegment[] {
  if (!input) return [];

  const segments: MathSegment[] = [];
  let textBuffer = "";
  let i = 0;

  const flushText = () => {
    if (textBuffer.length > 0) {
      segments.push({ type: "text", content: textBuffer });
      textBuffer = "";
    }
  };

  while (i < input.length) {
    // Escaped dollar sign: \$ -> literal "$"
    if (input[i] === "\\" && input[i + 1] === "$") {
      textBuffer += "$";
      i += 2;
      continue;
    }

    // Display math: $$...$$
    if (input[i] === "$" && input[i + 1] === "$") {
      const closeIdx = findClosingDelimiter(input, i + 2, "$$");
      if (closeIdx !== -1) {
        const inner = input.slice(i + 2, closeIdx).trim();
        if (inner.length > 0) {
          flushText();
          segments.push({ type: "math", content: inner, display: true });
          i = closeIdx + 2;
          continue;
        }
      }
      textBuffer += "$$";
      i += 2;
      continue;
    }

    // Display math: \[...\]
    if (input[i] === "\\" && input[i + 1] === "[") {
      const closeIdx = input.indexOf("\\]", i + 2);
      if (closeIdx !== -1) {
        const inner = input.slice(i + 2, closeIdx).trim();
        if (inner.length > 0) {
          flushText();
          segments.push({ type: "math", content: inner, display: true });
          i = closeIdx + 2;
          continue;
        }
      }
    }

    // Inline math: \(...\)
    if (input[i] === "\\" && input[i + 1] === "(") {
      const closeIdx = input.indexOf("\\)", i + 2);
      if (closeIdx !== -1) {
        const inner = input.slice(i + 2, closeIdx).trim();
        if (inner.length > 0) {
          flushText();
          segments.push({ type: "math", content: inner, display: false });
          i = closeIdx + 2;
          continue;
        }
      }
    }

    // Inline math: $...$ (single dollar, avoids crossing newline unless intentional inline)
    if (input[i] === "$") {
      const closeIdx = findClosingSingleDollar(input, i + 1);
      if (closeIdx !== -1) {
        const inner = input.slice(i + 1, closeIdx).trim();
        if (inner.length > 0) {
          flushText();
          segments.push({ type: "math", content: inner, display: false });
          i = closeIdx + 1;
          continue;
        }
      }
    }

    textBuffer += input[i];
    i += 1;
  }

  flushText();
  return segments;
}

function findClosingDelimiter(
  str: string,
  startIdx: number,
  delimiter: string
): number {
  let idx = startIdx;
  while (idx < str.length) {
    const found = str.indexOf(delimiter, idx);
    if (found === -1) return -1;
    if (found > 0 && str[found - 1] === "\\") {
      idx = found + 1;
      continue;
    }
    return found;
  }
  return -1;
}

function findClosingSingleDollar(str: string, startIdx: number): number {
  let idx = startIdx;
  while (idx < str.length) {
    const ch = str[idx];
    if (ch === "\n") return -1;
    if (ch === "\\" && idx + 1 < str.length) {
      idx += 2;
      continue;
    }
    if (ch === "$" && str[idx + 1] !== "$") {
      return idx;
    }
    idx += 1;
  }
  return -1;
}

export function hasMathSyntax(input: string): boolean {
  if (!input) return false;
  return parseMathSegments(input).some((seg) => seg.type === "math");
}
