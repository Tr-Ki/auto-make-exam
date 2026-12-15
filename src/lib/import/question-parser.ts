import { QuestionOption } from "@/types/exam";
import {
  ImportDraftQuestion,
  ManualQuestionType,
  ParsedAnswerEntry,
} from "@/lib/import/types";

function makeId(prefix = "imp"): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}-${Date.now().toString(36).slice(-4)}`;
}

function defaultMcqOptions(): QuestionOption[] {
  return [
    { id: "A", text: "" },
    { id: "B", text: "" },
    { id: "C", text: "" },
    { id: "D", text: "" },
  ];
}

function parsePointsNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(",", ".").replace(/[^\d.]/g, "");
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? Number(num.toFixed(2)) : null;
}

function normalizeHeaderName(cell: string): string {
  return cell
    .normalize("NFC")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function parseQuestionTypeLabel(
  rawType: string | undefined,
  hasOptions: boolean,
  rawAnswer: string
): ManualQuestionType {
  const lower = (rawType || "").trim().toLowerCase();
  if (lower.includes("trắc") || lower.includes("mcq") || lower.includes("chon")) {
    return "mcq_single";
  }
  if (lower.includes("đúng") || lower.includes("sai") || lower.includes("true")) {
    return "true_false";
  }
  if (lower.includes("ngắn") || lower.includes("short") || lower.includes("điền")) {
    return "short_answer";
  }
  if (lower.includes("tự luận") || lower.includes("essay")) {
    return "essay";
  }

  if (hasOptions) return "mcq_single";

  const ansLower = rawAnswer.trim().toLowerCase();
  if (
    ansLower === "đúng" ||
    ansLower === "sai" ||
    ansLower === "true" ||
    ansLower === "false"
  ) {
    return "true_false";
  }
  if (rawAnswer.trim().length > 0 && rawAnswer.trim().length <= 60) {
    return "short_answer";
  }
  return "essay";
}

function applyAnswerToQuestion(
  q: ImportDraftQuestion,
  rawAnswer: string,
  reasons: string[]
): ImportDraftQuestion {
  const trimmed = rawAnswer.trim();
  const next = { ...q };

  if (q.type === "mcq_single") {
    const validIds = new Set(q.options.map((o) => o.id.toUpperCase()));
    const upperMatch = trimmed.toUpperCase().match(/^([A-H])(?:\b|[.):\s]|$)/);
    if (upperMatch && validIds.has(upperMatch[1])) {
      next.correctOptionId = upperMatch[1];
    } else if (trimmed) {
      const textMatch = q.options.find(
        (o) => o.text.trim().toLowerCase() === trimmed.toLowerCase()
      );
      if (textMatch) {
        next.correctOptionId = textMatch.id;
      } else {
        next.correctOptionId = "";
        reasons.push(`Đáp án "${trimmed}" chưa khớp với lựa chọn nào.`);
      }
    } else {
      next.correctOptionId = "";
      reasons.push("Chưa có đáp án đúng cho câu trắc nghiệm.");
    }
    return next;
  }

  if (q.type === "true_false") {
    const low = trimmed.toLowerCase();
    if (low === "đúng" || low === "dung" || low === "true" || low === "đ" || low === "d") {
      next.correctBoolean = true;
    } else if (low === "sai" || low === "false" || low === "s") {
      next.correctBoolean = false;
    } else {
      reasons.push("Chưa xác định rõ đáp án Đúng hay Sai.");
    }
    return next;
  }

  if (q.type === "short_answer") {
    if (trimmed) {
      next.acceptedAnswers = trimmed
        .split("|")
        .map((s) => s.trim())
        .filter(Boolean);
    } else {
      next.acceptedAnswers = [];
      reasons.push("Chưa có đáp án chấp nhận cho câu trả lời ngắn.");
    }
    return next;
  }

  // essay
  if (trimmed) {
    next.sampleAnswer = trimmed;
  } else if (!next.sampleAnswer) {
    reasons.push("Chưa có đáp án mẫu hoặc hướng dẫn chấm tự luận.");
  }
  return next;
}

/**
 * Nhận diện câu hỏi từ bảng CSV / XLSX có cột tiêu đề (hoặc cột theo vị trí).
 */
export function parseQuestionsFromStructuredRows(
  rows: string[][]
): ImportDraftQuestion[] {
  if (!rows || rows.length === 0) return [];

  const firstRowNorm = rows[0].map(normalizeHeaderName);
  const findCol = (keywords: string[]) =>
    firstRowNorm.findIndex((h) => keywords.some((kw) => h.includes(kw)));

  const promptCol = findCol(["câu hỏi", "nội dung", "đề bài", "question", "prompt"]);
  const hasHeader = promptCol !== -1 || findCol(["đáp án", "answer"]) !== -1;

  const dataRows = hasHeader ? rows.slice(1) : rows;
  const colIdx = {
    prompt: hasHeader && promptCol !== -1 ? promptCol : 0,
    type: hasHeader ? findCol(["loại", "dạng", "type"]) : -1,
    optA: hasHeader ? findCol(["lựa chọn a", "phương án a", "option a"]) : -1,
    optB: hasHeader ? findCol(["lựa chọn b", "phương án b", "option b"]) : -1,
    optC: hasHeader ? findCol(["lựa chọn c", "phương án c", "option c"]) : -1,
    optD: hasHeader ? findCol(["lựa chọn d", "phương án d", "option d"]) : -1,
    answer: hasHeader ? findCol(["đáp án", "answer", "correct"]) : -1,
    points: hasHeader ? findCol(["điểm", "point", "score"]) : -1,
    explanation: hasHeader ? findCol(["lời giải", "hướng dẫn", "giải thích", "explanation"]) : -1,
  };

  // Kiểm tra tên cột đơn giản "a", "b", "c", "d" khớp chính xác
  if (hasHeader) {
    if (colIdx.optA === -1) colIdx.optA = firstRowNorm.findIndex((h) => h === "a");
    if (colIdx.optB === -1) colIdx.optB = firstRowNorm.findIndex((h) => h === "b");
    if (colIdx.optC === -1) colIdx.optC = firstRowNorm.findIndex((h) => h === "c");
    if (colIdx.optD === -1) colIdx.optD = firstRowNorm.findIndex((h) => h === "d");
  }

  const out: ImportDraftQuestion[] = [];

  for (const r of dataRows) {
    const prompt = (r[colIdx.prompt] || "").normalize("NFC").trim();
    if (!prompt) continue;

    const reasons: string[] = [];
    if (!hasHeader) {
      reasons.push("Bảng dữ liệu không có dòng tiêu đề chuẩn; cần kiểm tra lại ánh xạ cột.");
    }

    const rawOptions: QuestionOption[] = [];
    const optCols: Array<[string, number]> = [
      ["A", colIdx.optA],
      ["B", colIdx.optB],
      ["C", colIdx.optC],
      ["D", colIdx.optD],
    ];
    for (const [id, cIdx] of optCols) {
      if (cIdx !== -1 && (r[cIdx] || "").trim()) {
        rawOptions.push({ id, text: r[cIdx].normalize("NFC").trim() });
      }
    }

    const rawAnswer =
      colIdx.answer !== -1 ? (r[colIdx.answer] || "").normalize("NFC").trim() : "";
    const rawType =
      colIdx.type !== -1 ? (r[colIdx.type] || "").normalize("NFC").trim() : "";
    const qType = parseQuestionTypeLabel(rawType, rawOptions.length >= 2, rawAnswer);

    let points = 1;
    if (colIdx.points !== -1 && (r[colIdx.points] || "").trim()) {
      const parsedPts = parsePointsNumber(r[colIdx.points]);
      if (parsedPts !== null) {
        points = parsedPts;
      } else {
        reasons.push(`Điểm "${r[colIdx.points]}" không hợp lệ (tạm đặt 1).`);
      }
    }

    const explanation =
      colIdx.explanation !== -1
        ? (r[colIdx.explanation] || "").normalize("NFC").trim()
        : "";

    let draft: ImportDraftQuestion = {
      id: makeId("row"),
      type: qType,
      prompt,
      points,
      options: qType === "mcq_single" ? (rawOptions.length > 0 ? rawOptions : defaultMcqOptions()) : [],
      correctOptionId: "A",
      correctBoolean: true,
      acceptedAnswers: [],
      sampleAnswer: "",
      explanation,
    };

    if (qType === "mcq_single" && rawOptions.length < 2) {
      reasons.push("Câu trắc nghiệm cần ít nhất 2 phương án lựa chọn.");
    }

    draft = applyAnswerToQuestion(draft, rawAnswer, reasons);
    if (reasons.length > 0) {
      draft.needsReview = true;
      draft.reviewReasons = reasons;
    }

    out.push(draft);
  }

  return out;
}

function splitInlineOptions(line: string): QuestionOption[] {
  const found: QuestionOption[] = [];
  const regex = /(?:^|\s)([A-D])[.)]\s+([\s\S]*?)(?=(?:\s+[A-D][.)]\s+)|$)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(line)) !== null) {
    const id = m[1].toUpperCase();
    const text = m[2].trim();
    if (text) found.push({ id, text });
  }
  return found;
}

/**
 * Tách và nhận diện câu hỏi từ văn bản thuần trích xuất từ DOCX hoặc PDF.
 */
export function parseQuestionsFromPlainText(text: string): ImportDraftQuestion[] {
  const normalized = (text || "").normalize("NFC").trim();
  if (!normalized) return [];

  const lines = normalized.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  interface RawBlock {
    promptLines: string[];
    points: number;
    explicitType?: ManualQuestionType;
    options: QuestionOption[];
    rawAnswer: string;
    explanation: string;
  }

  const blocks: RawBlock[] = [];
  let current: RawBlock | null = null;

  const startPattern =
    /^(?:(?:Câu|Bài)\s*(\d+)\s*(?:\(([^)]*)\))?\s*[:.\-]?\s*(.*)|(\d{1,2})\s*[.)]\s+(.*))$/i;

  for (const line of lines) {
    const startMatch = line.match(startPattern);
    if (startMatch) {
      if (current) blocks.push(current);

      const metaParen = startMatch[2] || "";
      const body = (startMatch[3] || startMatch[5] || "").trim();
      const pts = parsePointsNumber(metaParen) ?? 1;
      const explicitType = /đúng\s*\/\s*sai|true\s*\/\s*false/i.test(metaParen + " " + body)
        ? "true_false"
        : /trả lời ngắn|điền/i.test(metaParen)
        ? "short_answer"
        : /tự luận/i.test(metaParen)
        ? "essay"
        : undefined;

      current = {
        promptLines: body ? [body] : [],
        points: pts,
        explicitType,
        options: [],
        rawAnswer: "",
        explanation: "",
      };
      continue;
    }

    if (!current) {
      // Bỏ qua dòng tiêu đề chung trước Câu 1 nếu chưa có block nào, hoặc mở block mới nếu không đánh số
      if (/^(?:đề kiểm tra|sở gd|trường|họ và tên|môn|thời gian)/i.test(line)) {
        continue;
      }
      current = {
        promptLines: [],
        points: 1,
        options: [],
        rawAnswer: "",
        explanation: "",
      };
    }

    // Dòng Đáp án
    const ansMatch = line.match(/^(?:Đáp án(?:\s*đúng)?|Đ\/A|Answer)\s*[:\-]\s*(.+)$/i);
    if (ansMatch) {
      current.rawAnswer = ansMatch[1].trim();
      continue;
    }

    // Dòng Lời giải
    const expMatch = line.match(/^(?:Lời giải|Hướng dẫn(?:\s*chấm)?|Explanation)\s*[:\-]\s*(.+)$/i);
    if (expMatch) {
      current.explanation = expMatch[1].trim();
      continue;
    }

    // Lựa chọn A/B/C/D trên cùng 1 dòng hoặc từng dòng
    const inlineOpts = splitInlineOptions(line);
    if (inlineOpts.length >= 2) {
      current.options.push(...inlineOpts);
      continue;
    }

    const singleOpt = line.match(/^([A-D])[.)]\s+(.+)$/);
    if (singleOpt) {
      current.options.push({
        id: singleOpt[1].toUpperCase(),
        text: singleOpt[2].trim(),
      });
      continue;
    }

    current.promptLines.push(line);
  }

  if (current) blocks.push(current);

  const out: ImportDraftQuestion[] = [];
  for (const blk of blocks) {
    const prompt = blk.promptLines.join(" ").trim();
    if (!prompt) continue;

    const reasons: string[] = [];
    const qType: ManualQuestionType =
      blk.explicitType ||
      (blk.options.length >= 2
        ? "mcq_single"
        : parseQuestionTypeLabel(undefined, false, blk.rawAnswer));

    if (blk.options.length === 1) {
      reasons.push("Chỉ trích xuất được 1 phương án lựa chọn; cần kiểm tra lại.");
    }

    let draft: ImportDraftQuestion = {
      id: makeId("txt"),
      type: qType,
      prompt,
      points: blk.points,
      options: qType === "mcq_single" ? blk.options : [],
      correctOptionId: "A",
      correctBoolean: true,
      acceptedAnswers: [],
      sampleAnswer: "",
      explanation: blk.explanation,
    };

    draft = applyAnswerToQuestion(draft, blk.rawAnswer, reasons);
    if (reasons.length > 0) {
      draft.needsReview = true;
      draft.reviewReasons = reasons;
    }

    out.push(draft);
  }

  return out;
}

/**
 * Đọc file đáp án riêng (TXT/DOCX/PDF) dạng: "Câu 1: A", "1. Đúng | Lời giải: ...", "1A 2B 3C".
 */
export function parseSeparateAnswerKeyFromText(text: string): ParsedAnswerEntry[] {
  const normalized = (text || "").normalize("NFC").trim();
  if (!normalized) return [];

  const entries = new Map<number, ParsedAnswerEntry>();

  // Dạng rút gọn nhiều cặp trên một dòng: "1A 2B 3C 4D" hoặc "1-A 2-B"
  const compactRegex = /\b(\d{1,3})\s*[-.:]?\s*([A-D])\b(?=\s|$|,|;)/gi;
  for (const line of normalized.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // Ưu tiên dòng đầy đủ: "Câu 1: A | Lời giải: ..." hoặc "1. Đúng"
    const fullMatch = trimmed.match(
      /^(?:Câu|Bài)?\s*(\d{1,3})\s*[:.\-\)]\s*(.+)$/i
    );
    if (fullMatch && !/^(\d{1,3})\s*[A-D]\s+\d{1,3}\s*[A-D]/i.test(trimmed)) {
      const qIdx = Number(fullMatch[1]);
      let rest = fullMatch[2].trim();
      let explanation: string | undefined;
      let points: number | undefined;

      const ptsMatch = rest.match(/\((\d+(?:[.,]\d+)?)\s*(?:điểm|đ)\)/i);
      if (ptsMatch) {
        const parsed = parsePointsNumber(ptsMatch[1]);
        if (parsed !== null) points = parsed;
        rest = rest.replace(ptsMatch[0], "").trim();
      }

      const expSplit = rest.split(/\s*(?:\||;)?\s*(?:Lời giải|Hướng dẫn|Giải thích)\s*[:\-]\s*/i);
      const rawAnswer = expSplit[0].replace(/^(?:Đáp án\s*[:\-]?\s*)/i, "").trim();
      if (expSplit[1]) {
        explanation = expSplit[1].trim();
      }

      if (rawAnswer) {
        entries.set(qIdx, { questionIndex: qIdx, rawAnswer, explanation, points });
      }
      continue;
    }

    let cMatch: RegExpExecArray | null;
    while ((cMatch = compactRegex.exec(trimmed)) !== null) {
      const qIdx = Number(cMatch[1]);
      entries.set(qIdx, {
        questionIndex: qIdx,
        rawAnswer: cMatch[2].toUpperCase(),
      });
    }
  }

  return Array.from(entries.values()).sort(
    (a, b) => a.questionIndex - b.questionIndex
  );
}

/**
 * Đọc bảng đáp án riêng từ CSV / XLSX.
 */
export function parseSeparateAnswerKeyFromRows(
  rows: string[][]
): ParsedAnswerEntry[] {
  if (!rows || rows.length === 0) return [];
  const firstNorm = rows[0].map(normalizeHeaderName);
  const findCol = (kws: string[]) =>
    firstNorm.findIndex((h) => kws.some((kw) => h.includes(kw)));

  const idxCol = findCol(["câu", "stt", "no", "index"]);
  const ansCol = findCol(["đáp án", "answer", "correct"]);
  const hasHeader = idxCol !== -1 || ansCol !== -1;

  const dataRows = hasHeader ? rows.slice(1) : rows;
  const colIdx = {
    index: hasHeader && idxCol !== -1 ? idxCol : 0,
    answer: hasHeader && ansCol !== -1 ? ansCol : 1,
    explanation: hasHeader ? findCol(["lời giải", "hướng dẫn", "explanation"]) : 2,
    points: hasHeader ? findCol(["điểm", "point", "score"]) : 3,
  };

  const out: ParsedAnswerEntry[] = [];
  dataRows.forEach((r, rowPos) => {
    const numMatch = (r[colIdx.index] || "").match(/\d+/);
    const questionIndex = numMatch ? Number(numMatch[0]) : rowPos + 1;
    const rawAnswer = (r[colIdx.answer] || "").normalize("NFC").trim();
    if (!rawAnswer) return;

    const explanation =
      colIdx.explanation !== -1 ? (r[colIdx.explanation] || "").trim() : undefined;
    const points =
      colIdx.points !== -1
        ? parsePointsNumber(r[colIdx.points]) ?? undefined
        : undefined;

    out.push({ questionIndex, rawAnswer, explanation, points });
  });

  return out;
}

/**
 * Ghép danh sách câu hỏi (file 1) với bảng đáp án riêng (file 2).
 */
export function mergeQuestionsAndAnswers(
  questions: ImportDraftQuestion[],
  answers: ParsedAnswerEntry[]
): ImportDraftQuestion[] {
  const answerMap = new Map<number, ParsedAnswerEntry>();
  for (const a of answers) {
    answerMap.set(a.questionIndex, a);
  }

  return questions.map((q, idx) => {
    const matched = answerMap.get(idx + 1);
    if (!matched) {
      const reasons = Array.from(
        new Set([
          ...(q.reviewReasons || []),
          `Chưa tìm thấy đáp án cho Câu ${idx + 1} trong file đáp án.`,
        ])
      );
      return {
        ...q,
        needsReview: true,
        reviewReasons: reasons,
      };
    }

    const reasons: string[] = [];
    // Giữ lại lý do cấu trúc nếu có ít lựa chọn
    if (q.type === "mcq_single" && q.options.length < 2) {
      reasons.push("Câu trắc nghiệm cần ít nhất 2 phương án lựa chọn.");
    }

    // Nếu file đáp án đưa chữ Đúng/Sai cho câu chưa có options -> chuyển type về true_false
    let targetType = q.type;
    const ansLow = matched.rawAnswer.toLowerCase();
    if (
      q.options.length === 0 &&
      (ansLow === "đúng" || ansLow === "sai" || ansLow === "true" || ansLow === "false")
    ) {
      targetType = "true_false";
    }

    const updatedBase: ImportDraftQuestion = {
      ...q,
      type: targetType,
      points: matched.points ?? q.points,
      explanation: matched.explanation || q.explanation,
    };

    const merged = applyAnswerToQuestion(updatedBase, matched.rawAnswer, reasons);
    if (reasons.length > 0) {
      merged.needsReview = true;
      merged.reviewReasons = reasons;
    } else {
      merged.needsReview = false;
      merged.reviewReasons = undefined;
    }

    return merged;
  });
}
