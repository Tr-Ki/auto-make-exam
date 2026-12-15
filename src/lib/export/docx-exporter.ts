import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { buildSafeFilename } from "@/lib/export/filename";
import {
  buildDocxParagraphChildren,
  DocxTextRunOptions,
} from "@/lib/export/latex-to-docx-math";
import {
  BookSeries,
  Phase2LessonPlanOutput,
  Phase2WorksheetOutput,
} from "@/lib/schemas/documents";
import { StoredWorksheetExercise } from "@/lib/storage";
import { Question } from "@/types/exam";

export interface DocxExportOptions {
  includeAnswers?: boolean;
  includeExplanations?: boolean;
}

export interface ExamMatrixRow {
  topic: string;
  nhanBietCount: number;
  thongHieuCount: number;
  vanDungCount: number;
  vanDungCaoCount: number;
  totalPoints: number;
}

export interface ExportExamInput {
  title: string;
  subject: string;
  grade: string;
  durationMinutes: number;
  totalPoints?: number;
  matrix?: ExamMatrixRow[];
  questions: Question[];
}

export type ExportWorksheetInput = Omit<Phase2WorksheetOutput, "exercises"> & {
  exercises: StoredWorksheetExercise[];
};

export interface BuiltDocxResult {
  doc: Document;
  filename: string;
  warnings: string[];
  fallbackFormulaCount: number;
}

const FONT_NAME = "Times New Roman";

const A4_PAGE_PROPERTIES = {
  page: {
    size: {
      width: 11906, // 210mm in twips
      height: 16838, // 297mm in twips
    },
    margin: {
      top: 1134, // 20mm
      bottom: 1134, // 20mm
      left: 1134, // 20mm
      right: 1134, // 20mm
    },
  },
};

const BOOK_SERIES_LABELS: Record<BookSeries, string> = {
  ket_noi_tri_thuc: "Kết nối tri thức với cuộc sống",
  chan_troi_sang_tao: "Chân trời sáng tạo",
  canh_dieu: "Cánh diều",
  khac: "Khác / Tự chọn",
};

const WORKSHEET_LEVEL_LABELS: Record<
  "co_ban" | "trung_binh" | "nang_cao",
  string
> = {
  co_ban: "Cơ bản",
  trung_binh: "Trung bình",
  nang_cao: "Nâng cao",
};

const BORDER_NONE = {
  top: { style: BorderStyle.NONE, size: 0, color: "auto" },
  bottom: { style: BorderStyle.NONE, size: 0, color: "auto" },
  left: { style: BorderStyle.NONE, size: 0, color: "auto" },
  right: { style: BorderStyle.NONE, size: 0, color: "auto" },
};

const BORDER_THIN = {
  top: { style: BorderStyle.SINGLE, size: 4, color: "94A3B8" },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: "94A3B8" },
  left: { style: BorderStyle.SINGLE, size: 4, color: "94A3B8" },
  right: { style: BorderStyle.SINGLE, size: 4, color: "94A3B8" },
};

function makeParagraph(
  text: string,
  fallbackCollector: string[],
  opts: DocxTextRunOptions & {
    prefix?: string;
    prefixBold?: boolean;
    spacingAfter?: number;
    spacingBefore?: number;
    indentLeft?: number;
    alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
    heading?: (typeof HeadingLevel)[keyof typeof HeadingLevel];
    pageBreakBefore?: boolean;
    keepNext?: boolean;
  } = {}
): Paragraph {
  const built = buildDocxParagraphChildren(text, {
    bold: opts.bold,
    italics: opts.italics,
    size: opts.size ?? 24,
    color: opts.color,
    font: FONT_NAME,
  });

  if (built.fallbackFormulas.length > 0) {
    fallbackCollector.push(...built.fallbackFormulas);
  }

  const prefixRuns = opts.prefix
    ? [
        new TextRun({
          text: opts.prefix,
          font: FONT_NAME,
          size: opts.size ?? 24,
          bold: opts.prefixBold ?? true,
          color: opts.color,
        }),
      ]
    : [];

  return new Paragraph({
    heading: opts.heading,
    alignment: opts.alignment,
    pageBreakBefore: opts.pageBreakBefore,
    keepNext: opts.keepNext,
    indent: opts.indentLeft ? { left: opts.indentLeft } : undefined,
    spacing: {
      before: opts.spacingBefore ?? 0,
      after: opts.spacingAfter ?? 100,
    },
    children: [...prefixRuns, ...built.children],
  });
}

function makeSimpleCell(
  paragraphs: Paragraph[],
  widthPct: number,
  options: {
    borders?: typeof BORDER_THIN | typeof BORDER_NONE;
    shadingFill?: string;
  } = {}
): TableCell {
  return new TableCell({
    width: { size: widthPct, type: WidthType.PERCENTAGE },
    borders: options.borders || BORDER_THIN,
    shading: options.shadingFill ? { fill: options.shadingFill } : undefined,
    margins: {
      top: 100,
      bottom: 100,
      left: 140,
      right: 140,
    },
    children: paragraphs,
  });
}

function buildFallbackWarnings(fallbacks: string[]): string[] {
  if (fallbacks.length === 0) return [];
  return [
    `Có ${fallbacks.length} công thức phức tạp hoặc sai cú pháp không chuyển được sang Word Equation (OMML) và đã được xuất ở dạng văn bản dễ đọc.`,
  ];
}

function formatExamAnswerSummary(q: Question): string {
  if (q.type === "mcq_single") {
    const opt = q.options?.find((o) => o.id === q.correctOptionId);
    return opt ? `${q.correctOptionId}. ${opt.text}` : q.correctOptionId || "(Chưa có đáp án)";
  }
  if (q.type === "mcq_multiple") {
    return (q.correctOptionIds || []).join(", ") || "(Chưa có đáp án)";
  }
  if (q.type === "true_false") {
    return q.correctBoolean ? "Đúng" : "Sai";
  }
  if (q.type === "true_false_multi" && q.statements) {
    return q.statements
      .map((s, idx) => `${String.fromCharCode(97 + idx)}) ${s.correct ? "Đúng" : "Sai"}`)
      .join(" ; ");
  }
  if (q.acceptedAnswers && q.acceptedAnswers.length > 0) {
    return q.acceptedAnswers.join(" | ");
  }
  if (typeof q.correctNumber === "number") {
    return `${q.correctNumber}${q.unit ? ` ${q.unit}` : ""}`;
  }
  if (q.sampleAnswer) {
    return q.sampleAnswer;
  }
  if (q.rubric && q.rubric.length > 0) {
    return q.rubric.map((r) => `${r.name} (${r.maxPoints}đ): ${r.description}`).join(" | ");
  }
  return "(Theo hướng dẫn chấm của giáo viên)";
}

/**
 * Tạo file Word (.docx) chuẩn Đề thi Việt Nam.
 */
export function buildExamDocx(
  exam: ExportExamInput,
  options: DocxExportOptions = { includeAnswers: true, includeExplanations: true }
): BuiltDocxResult {
  const fallbacks: string[] = [];
  const includeAnswers = options.includeAnswers ?? true;
  const includeExplanations = options.includeExplanations ?? true;
  const safeTitle = exam.title?.trim() || "Đề kiểm tra";
  const safeSubject = exam.subject?.trim() || "Tổng hợp";
  const safeGrade = exam.grade?.trim() || "Phổ thông";
  const totalPoints =
    exam.totalPoints ??
    Number(exam.questions.reduce((sum, q) => sum + (q.points || 0), 0).toFixed(2));

  const children: Array<Paragraph | Table> = [];

  // Header bảng chuẩn đề thi Việt Nam (không viền)
  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            makeSimpleCell(
              [
                makeParagraph("SỞ GIÁO DỤC VÀ ĐÀO TẠO", fallbacks, {
                  bold: true,
                  size: 22,
                  alignment: AlignmentType.CENTER,
                  spacingAfter: 40,
                }),
                makeParagraph("TRƯỜNG ........................................", fallbacks, {
                  size: 22,
                  alignment: AlignmentType.CENTER,
                  spacingAfter: 40,
                }),
                makeParagraph("ĐỀ KIỂM TRA CHÍNH THỨC", fallbacks, {
                  bold: true,
                  size: 22,
                  alignment: AlignmentType.CENTER,
                  spacingAfter: 0,
                }),
              ],
              48,
              { borders: BORDER_NONE }
            ),
            makeSimpleCell(
              [
                makeParagraph(safeTitle.toUpperCase(), fallbacks, {
                  bold: true,
                  size: 22,
                  alignment: AlignmentType.CENTER,
                  spacingAfter: 40,
                }),
                makeParagraph(`Môn: ${safeSubject} · ${safeGrade}`, fallbacks, {
                  bold: true,
                  size: 22,
                  alignment: AlignmentType.CENTER,
                  spacingAfter: 40,
                }),
                makeParagraph(
                  `Thời gian làm bài: ${exam.durationMinutes} phút · Tổng điểm: ${totalPoints}`,
                  fallbacks,
                  {
                    italics: true,
                    size: 22,
                    alignment: AlignmentType.CENTER,
                    spacingAfter: 0,
                  }
                ),
              ],
              52,
              { borders: BORDER_NONE }
            ),
          ],
        }),
      ],
    })
  );

  // Thông tin học sinh
  children.push(
    makeParagraph(
      "Họ và tên học sinh: .........................................................   Lớp: ...............   Điểm: .............",
      fallbacks,
      { spacingBefore: 180, spacingAfter: 200 }
    )
  );

  // Ma trận đặc tả nếu có
  if (exam.matrix && exam.matrix.length > 0) {
    children.push(
      makeParagraph("MA TRẬN ĐẶC TẢ ĐỀ THI", fallbacks, {
        bold: true,
        size: 24,
        spacingBefore: 80,
        spacingAfter: 80,
        keepNext: true,
      })
    );

    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            tableHeader: true,
            children: [
              makeSimpleCell([makeParagraph("Chủ đề", fallbacks, { bold: true, size: 22, spacingAfter: 0 })], 40, { shadingFill: "F1F5F9" }),
              makeSimpleCell([makeParagraph("Nhận biết", fallbacks, { bold: true, size: 22, alignment: AlignmentType.CENTER, spacingAfter: 0 })], 12, { shadingFill: "F1F5F9" }),
              makeSimpleCell([makeParagraph("Thông hiểu", fallbacks, { bold: true, size: 22, alignment: AlignmentType.CENTER, spacingAfter: 0 })], 12, { shadingFill: "F1F5F9" }),
              makeSimpleCell([makeParagraph("Vận dụng", fallbacks, { bold: true, size: 22, alignment: AlignmentType.CENTER, spacingAfter: 0 })], 12, { shadingFill: "F1F5F9" }),
              makeSimpleCell([makeParagraph("VD cao", fallbacks, { bold: true, size: 22, alignment: AlignmentType.CENTER, spacingAfter: 0 })], 12, { shadingFill: "F1F5F9" }),
              makeSimpleCell([makeParagraph("Điểm", fallbacks, { bold: true, size: 22, alignment: AlignmentType.RIGHT, spacingAfter: 0 })], 12, { shadingFill: "F1F5F9" }),
            ],
          }),
          ...exam.matrix.map(
            (row) =>
              new TableRow({
                children: [
                  makeSimpleCell([makeParagraph(row.topic, fallbacks, { size: 22, spacingAfter: 0 })], 40),
                  makeSimpleCell([makeParagraph(String(row.nhanBietCount), fallbacks, { size: 22, alignment: AlignmentType.CENTER, spacingAfter: 0 })], 12),
                  makeSimpleCell([makeParagraph(String(row.thongHieuCount), fallbacks, { size: 22, alignment: AlignmentType.CENTER, spacingAfter: 0 })], 12),
                  makeSimpleCell([makeParagraph(String(row.vanDungCount), fallbacks, { size: 22, alignment: AlignmentType.CENTER, spacingAfter: 0 })], 12),
                  makeSimpleCell([makeParagraph(String(row.vanDungCaoCount), fallbacks, { size: 22, alignment: AlignmentType.CENTER, spacingAfter: 0 })], 12),
                  makeSimpleCell([makeParagraph(String(row.totalPoints), fallbacks, { size: 22, alignment: AlignmentType.RIGHT, spacingAfter: 0 })], 12),
                ],
              })
          ),
        ],
      })
    );
  }

  // Nội dung câu hỏi
  children.push(
    makeParagraph("I. PHẦN CÂU HỎI", fallbacks, {
      bold: true,
      size: 26,
      spacingBefore: 220,
      spacingAfter: 120,
      keepNext: true,
    })
  );

  if (exam.questions.length === 0) {
    children.push(
      makeParagraph("(Chưa có câu hỏi nào trong đề thi.)", fallbacks, {
        italics: true,
      })
    );
  } else {
    exam.questions.forEach((q, idx) => {
      children.push(
        makeParagraph(q.prompt || "(Câu hỏi chưa có nội dung)", fallbacks, {
          prefix: `Câu ${idx + 1} (${q.points} điểm): `,
          spacingBefore: 80,
          spacingAfter: 60,
          keepNext: Boolean(q.options?.length || q.statements?.length),
        })
      );

      if (q.passage) {
        children.push(
          makeParagraph(q.passage, fallbacks, {
            italics: true,
            indentLeft: 320,
            spacingAfter: 60,
          })
        );
      }

      if (q.options && q.options.length > 0) {
        q.options.forEach((opt, oIdx) => {
          const letter = opt.id || String.fromCharCode(65 + oIdx);
          children.push(
            makeParagraph(opt.text, fallbacks, {
              prefix: `${letter}. `,
              prefixBold: true,
              indentLeft: 360,
              spacingAfter: 40,
            })
          );
        });
      }

      if (q.statements && q.statements.length > 0) {
        q.statements.forEach((st, sIdx) => {
          children.push(
            makeParagraph(st.text, fallbacks, {
              prefix: `${String.fromCharCode(97 + sIdx)}) `,
              prefixBold: false,
              indentLeft: 360,
              spacingAfter: 40,
            })
          );
        });
      }

      if (q.type === "essay") {
        children.push(
          makeParagraph(
            "Bài làm: .................................................................................................................................",
            fallbacks,
            { indentLeft: 200, spacingAfter: 40 }
          )
        );
        children.push(
          makeParagraph(
            "................................................................................................................................................",
            fallbacks,
            { indentLeft: 200, spacingAfter: 80 }
          )
        );
      }
    });
  }

  // Phần Đáp án tách sang trang mới
  if (includeAnswers && exam.questions.length > 0) {
    children.push(
      makeParagraph("II. ĐÁP ÁN VÀ HƯỚNG DẪN CHẤM", fallbacks, {
        bold: true,
        size: 26,
        pageBreakBefore: true,
        spacingAfter: 140,
        keepNext: true,
      })
    );

    exam.questions.forEach((q, idx) => {
      const answerSummary = formatExamAnswerSummary(q);
      children.push(
        makeParagraph(answerSummary, fallbacks, {
          prefix: `Câu ${idx + 1} (${q.points} điểm) – Đáp án: `,
          spacingAfter: includeExplanations && q.explanation ? 40 : 100,
        })
      );

      if (includeExplanations && q.explanation) {
        children.push(
          makeParagraph(q.explanation, fallbacks, {
            prefix: "Lời giải chi tiết: ",
            prefixBold: true,
            indentLeft: 280,
            spacingAfter: 100,
          })
        );
      }
    });
  }

  const doc = new Document({
    sections: [
      {
        properties: A4_PAGE_PROPERTIES,
        children,
      },
    ],
  });

  return {
    doc,
    filename: buildSafeFilename(safeTitle, "exam", "docx"),
    warnings: buildFallbackWarnings(fallbacks),
    fallbackFormulaCount: fallbacks.length,
  };
}

/**
 * Tạo file Word (.docx) cho Phiếu bài tập phân hóa.
 */
export function buildWorksheetDocx(
  worksheet: ExportWorksheetInput,
  options: DocxExportOptions = { includeAnswers: true, includeExplanations: true }
): BuiltDocxResult {
  const fallbacks: string[] = [];
  const includeAnswers = options.includeAnswers ?? true;
  const includeExplanations = options.includeExplanations ?? true;
  const safeTitle = worksheet.title?.trim() || "Phiếu bài tập";

  const children: Array<Paragraph | Table> = [];

  children.push(
    makeParagraph(safeTitle.toUpperCase(), fallbacks, {
      bold: true,
      size: 28,
      alignment: AlignmentType.CENTER,
      spacingAfter: 60,
    })
  );
  children.push(
    makeParagraph(
      `Môn: ${worksheet.subject || "Tổng hợp"} · ${worksheet.grade || ""} · Kỹ năng trọng tâm: ${worksheet.targetSkill || ""}`,
      fallbacks,
      {
        italics: true,
        size: 22,
        alignment: AlignmentType.CENTER,
        spacingAfter: 120,
      }
    )
  );
  children.push(
    makeParagraph(
      "Họ và tên học sinh: ............................................................   Lớp: ...............",
      fallbacks,
      { spacingAfter: 180 }
    )
  );

  // I. Mục tiêu
  children.push(
    makeParagraph("I. MỤC TIÊU CẦN ĐẠT", fallbacks, {
      bold: true,
      size: 24,
      spacingAfter: 80,
      keepNext: true,
    })
  );

  if (worksheet.objectives.length === 0) {
    children.push(
      makeParagraph("(Chưa có mục tiêu học tập cụ thể.)", fallbacks, {
        italics: true,
      })
    );
  } else {
    worksheet.objectives.forEach((obj) => {
      children.push(
        makeParagraph(obj, fallbacks, {
          prefix: "• ",
          prefixBold: true,
          indentLeft: 240,
          spacingAfter: 50,
        })
      );
    });
  }

  // II. Bài tập phân hóa
  children.push(
    makeParagraph("II. BÀI TẬP PHÂN HÓA", fallbacks, {
      bold: true,
      size: 24,
      spacingBefore: 160,
      spacingAfter: 100,
      keepNext: true,
    })
  );

  if (worksheet.exercises.length === 0) {
    children.push(
      makeParagraph("(Chưa có bài tập nào trong phiếu.)", fallbacks, {
        italics: true,
      })
    );
  } else {
    worksheet.exercises.forEach((ex, idx) => {
      const levelLabel = WORKSHEET_LEVEL_LABELS[ex.level] || ex.level;
      children.push(
        makeParagraph(ex.prompt || "(Bài tập chưa có nội dung)", fallbacks, {
          prefix: `Bài ${idx + 1} [${levelLabel}]: `,
          spacingBefore: 80,
          spacingAfter: 50,
          keepNext: Boolean(ex.options?.length),
        })
      );

      if (ex.options && ex.options.length > 0) {
        ex.options.forEach((opt) => {
          children.push(
            makeParagraph(opt.text, fallbacks, {
              prefix: `${opt.id}. `,
              prefixBold: true,
              indentLeft: 360,
              spacingAfter: 35,
            })
          );
        });
      }

      if (ex.hint) {
        children.push(
          makeParagraph(ex.hint, fallbacks, {
            prefix: "Gợi ý: ",
            prefixBold: true,
            italics: true,
            indentLeft: 240,
            spacingAfter: 80,
          })
        );
      }
    });
  }

  // III. Đáp án & Hướng dẫn
  if (includeAnswers && worksheet.exercises.length > 0) {
    children.push(
      makeParagraph("III. ĐÁP ÁN VÀ HƯỚNG DẪN GIẢI", fallbacks, {
        bold: true,
        size: 24,
        pageBreakBefore: true,
        spacingAfter: 120,
        keepNext: true,
      })
    );

    worksheet.exercises.forEach((ex, idx) => {
      children.push(
        makeParagraph(ex.answer || "(Chưa có đáp án)", fallbacks, {
          prefix: `Bài ${idx + 1} – Đáp án: `,
          spacingAfter: includeExplanations && ex.explanation ? 40 : 90,
        })
      );

      if (includeExplanations && ex.explanation) {
        children.push(
          makeParagraph(ex.explanation, fallbacks, {
            prefix: "Hướng dẫn / Lời giải: ",
            prefixBold: true,
            indentLeft: 240,
            spacingAfter: 90,
          })
        );
      }
    });
  }

  const doc = new Document({
    sections: [
      {
        properties: A4_PAGE_PROPERTIES,
        children,
      },
    ],
  });

  return {
    doc,
    filename: buildSafeFilename(safeTitle, "worksheet", "docx"),
    warnings: buildFallbackWarnings(fallbacks),
    fallbackFormulaCount: fallbacks.length,
  };
}

/**
 * Tạo file Word (.docx) cho Giáo án GDPT 2018 (Công văn 5512).
 */
export function buildLessonPlanDocx(
  lessonPlan: Phase2LessonPlanOutput
): BuiltDocxResult {
  const fallbacks: string[] = [];
  const safeTitle = lessonPlan.title?.trim() || "Kế hoạch bài dạy";
  const bookLabel =
    BOOK_SERIES_LABELS[lessonPlan.bookSeries] || lessonPlan.bookSeries;

  const children: Array<Paragraph | Table> = [];

  children.push(
    makeParagraph("KẾ HOẠCH BÀI DẠY (CHUẨN GDPT 2018)", fallbacks, {
      bold: true,
      size: 28,
      alignment: AlignmentType.CENTER,
      spacingAfter: 60,
    })
  );
  children.push(
    makeParagraph(safeTitle, fallbacks, {
      bold: true,
      size: 26,
      alignment: AlignmentType.CENTER,
      spacingAfter: 60,
    })
  );
  children.push(
    makeParagraph(
      `Môn: ${lessonPlan.subject} · ${lessonPlan.grade} · Bộ sách: ${bookLabel} · Thời lượng: ${lessonPlan.durationMinutes} phút`,
      fallbacks,
      {
        italics: true,
        size: 22,
        alignment: AlignmentType.CENTER,
        spacingAfter: 200,
      }
    )
  );

  // I. Mục tiêu
  children.push(
    makeParagraph("I. MỤC TIÊU", fallbacks, {
      bold: true,
      size: 26,
      spacingAfter: 80,
      keepNext: true,
    })
  );

  const objectiveGroups = [
    { label: "1. Về kiến thức:", items: lessonPlan.objectives.knowledge },
    { label: "2. Về năng lực:", items: lessonPlan.objectives.competencies },
    { label: "3. Về phẩm chất:", items: lessonPlan.objectives.qualities },
  ];

  objectiveGroups.forEach((grp) => {
    children.push(
      makeParagraph(grp.label, fallbacks, {
        bold: true,
        spacingBefore: 60,
        spacingAfter: 40,
        keepNext: true,
      })
    );
    grp.items.forEach((item) => {
      children.push(
        makeParagraph(item, fallbacks, {
          prefix: "- ",
          prefixBold: false,
          indentLeft: 240,
          spacingAfter: 40,
        })
      );
    });
  });

  // II. Thiết bị dạy học và học liệu
  children.push(
    makeParagraph("II. THIẾT BỊ DẠY HỌC VÀ HỌC LIỆU", fallbacks, {
      bold: true,
      size: 26,
      spacingBefore: 160,
      spacingAfter: 80,
      keepNext: true,
    })
  );

  children.push(
    makeParagraph("1. Đối với giáo viên:", fallbacks, {
      bold: true,
      spacingAfter: 40,
    })
  );
  lessonPlan.preparation.teacher.forEach((t) => {
    children.push(
      makeParagraph(t, fallbacks, {
        prefix: "- ",
        prefixBold: false,
        indentLeft: 240,
        spacingAfter: 40,
      })
    );
  });

  children.push(
    makeParagraph("2. Đối với học sinh:", fallbacks, {
      bold: true,
      spacingBefore: 60,
      spacingAfter: 40,
    })
  );
  lessonPlan.preparation.student.forEach((s) => {
    children.push(
      makeParagraph(s, fallbacks, {
        prefix: "- ",
        prefixBold: false,
        indentLeft: 240,
        spacingAfter: 40,
      })
    );
  });

  // III. Tiến trình dạy học (4 hoạt động)
  children.push(
    makeParagraph("III. TIẾN TRÌNH DẠY HỌC", fallbacks, {
      bold: true,
      size: 26,
      spacingBefore: 180,
      spacingAfter: 100,
      keepNext: true,
    })
  );

  lessonPlan.activities.forEach((act) => {
    children.push(
      makeParagraph(`${act.title} (${act.durationMinutes} phút)`, fallbacks, {
        bold: true,
        size: 24,
        spacingBefore: 120,
        spacingAfter: 60,
        keepNext: true,
      })
    );
    children.push(
      makeParagraph(act.objective, fallbacks, {
        prefix: "a) Mục tiêu: ",
        spacingAfter: 80,
        keepNext: true,
      })
    );
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            tableHeader: true,
            children: [
              makeSimpleCell(
                [
                  makeParagraph("Hoạt động của Giáo viên", fallbacks, {
                    bold: true,
                    size: 22,
                    spacingAfter: 0,
                  }),
                ],
                50,
                { shadingFill: "F1F5F9" }
              ),
              makeSimpleCell(
                [
                  makeParagraph("Hoạt động của Học sinh", fallbacks, {
                    bold: true,
                    size: 22,
                    spacingAfter: 0,
                  }),
                ],
                50,
                { shadingFill: "F1F5F9" }
              ),
            ],
          }),
          new TableRow({
            children: [
              makeSimpleCell(
                [makeParagraph(act.teacherActions, fallbacks, { size: 22, spacingAfter: 0 })],
                50
              ),
              makeSimpleCell(
                [makeParagraph(act.studentActions, fallbacks, { size: 22, spacingAfter: 0 })],
                50
              ),
            ],
          }),
        ],
      })
    );
    children.push(
      makeParagraph(act.expectedProduct, fallbacks, {
        prefix: "b) Sản phẩm dự kiến: ",
        spacingBefore: 80,
        spacingAfter: 100,
      })
    );
  });

  // IV. Đánh giá và hướng dẫn về nhà
  children.push(
    makeParagraph("IV. ĐÁNH GIÁ VÀ HƯỚNG DẪN VỀ NHÀ", fallbacks, {
      bold: true,
      size: 26,
      spacingBefore: 160,
      spacingAfter: 80,
      keepNext: true,
    })
  );
  children.push(
    makeParagraph(
      lessonPlan.assessmentAndHomework || "(Chưa có nội dung đánh giá & dặn dò.)",
      fallbacks,
      { spacingAfter: 100 }
    )
  );

  const doc = new Document({
    sections: [
      {
        properties: A4_PAGE_PROPERTIES,
        children,
      },
    ],
  });

  return {
    doc,
    filename: buildSafeFilename(safeTitle, "lesson_plan", "docx"),
    warnings: buildFallbackWarnings(fallbacks),
    fallbackFormulaCount: fallbacks.length,
  };
}

/**
 * Đóng gói Document thành Blob và kích hoạt tải xuống trình duyệt.
 */
export async function downloadDocx(
  doc: Document,
  filename: string
): Promise<void> {
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
