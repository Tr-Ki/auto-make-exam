"use client";

import React from "react";
import { parseMathSegments } from "@/lib/math/parse-math";
import { renderMathExpression } from "@/lib/math/katex-renderer";

interface MathTextProps {
  text: string;
  className?: string;
}

/**
 * Hiển thị văn bản tiếng Việt kèm công thức Toán/Hóa bằng KaTeX.
 * - Đoạn văn bản thường luôn render qua React text node.
 * - Đoạn công thức đã đi qua `sanitizeKatexHtml` + `trust: false`.
 * - Công thức lỗi sẽ hiện pill cảnh báo thân thiện, không làm sập trang.
 */
export function MathText({ text, className = "" }: MathTextProps) {
  if (!text) return null;

  const segments = parseMathSegments(text);
  if (segments.length === 0) return null;

  return (
    <span className={`whitespace-pre-wrap break-words ${className}`.trim()}>
      {segments.map((seg, idx) => {
        if (seg.type === "text") {
          return <React.Fragment key={idx}>{seg.content}</React.Fragment>;
        }

        const rendered = renderMathExpression(seg.content, seg.display);
        if (!rendered.ok) {
          return (
            <span
              key={idx}
              role="note"
              title={rendered.error}
              className="mx-0.5 inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 font-mono text-[11px] text-amber-900"
            >
              <span>⚠ Công thức lỗi:</span>
              <code className="max-w-[240px] truncate">{rendered.raw}</code>
            </span>
          );
        }

        if (seg.display) {
          return (
            <span
              key={idx}
              className="my-2 block overflow-x-auto text-center"
              dangerouslySetInnerHTML={{ __html: rendered.html }}
            />
          );
        }

        return (
          <span
            key={idx}
            className="mx-0.5 inline-block align-middle"
            dangerouslySetInnerHTML={{ __html: rendered.html }}
          />
        );
      })}
    </span>
  );
}
