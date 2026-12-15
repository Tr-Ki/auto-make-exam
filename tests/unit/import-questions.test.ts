import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Document, Packer, Paragraph } from "docx";
import { handleImportQuestionsRequest } from "@/app/api/import-questions/route";
import { buildExamDocx } from "@/lib/export/docx-exporter";
import { gradeObjectiveQuestion } from "@/lib/grader";
import {
  convertDraftsToExamData,
  createEmptyDraftQuestion,
  deleteDraftQuestion,
  duplicateDraftQuestion,
  moveDraftQuestion,
  validateDraftQuestions,
} from "@/lib/import/draft-validator";
import {
  MAX_IMPORT_FILE_BYTES,
  validateUploadedFile,
} from "@/lib/import/file-validation";
import {
  mergeQuestionsAndAnswers,
  parseQuestionsFromPlainText,
  parseQuestionsFromStructuredRows,
  parseSeparateAnswerKeyFromRows,
} from "@/lib/import/question-parser";
import {
  extractRowsFromCsv,
  extractRowsFromXlsx,
  extractTextFromDocx,
} from "@/lib/import/text-extractors";
import { ExamDocumentSchema } from "@/lib/schemas/documents";
import { InMemoryDailyCapStore } from "@/lib/security/daily-cap";
import { InMemoryRateLimiter } from "@/lib/security/rate-limiter";
import { getExams, saveExam } from "@/lib/storage";
import { MockLLMAdapter } from "@/lib/ai/adapter";

/**
 * Tạo file ZIP tối giản (compressionMethod=0 STORE) dùng cho test XLSX thật.
 */
function buildStoredZip(files: Array<{ name: string; content: string }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBuf = Buffer.from(file.name, "utf8");
    const dataBuf = Buffer.from(file.content, "utf8");

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 8); // STORE
    localHeader.writeUInt32LE(dataBuf.length, 18);
    localHeader.writeUInt32LE(dataBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);

    localParts.push(localHeader, nameBuf, dataBuf);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 10); // STORE
    centralHeader.writeUInt32LE(dataBuf.length, 20);
    centralHeader.writeUInt32LE(dataBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + dataBuf.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

const originalWindow = globalThis.window;

afterEach(() => {
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: originalWindow,
  });
});

describe("Manual Exam Builder & File Import (4th Studio flow)", () => {
  it("supports all 4 manual question types, edit, reorder, duplicate, delete, and accurate totalPoints", () => {
    const q1 = {
      ...createEmptyDraftQuestion("mcq_single"),
      id: "m1",
      prompt: "2 + 2 bằng mấy?",
      points: 1.5,
      options: [
        { id: "A", text: "3" },
        { id: "B", text: "4" },
      ],
      correctOptionId: "B",
    };
    const q2 = {
      ...createEmptyDraftQuestion("true_false"),
      id: "m2",
      prompt: "Trái Đất quay quanh Mặt Trời.",
      points: 1,
      correctBoolean: true,
    };
    const q3 = {
      ...createEmptyDraftQuestion("short_answer"),
      id: "m3",
      prompt: "Thủ đô của Việt Nam là gì?",
      points: 1.5,
      acceptedAnswers: ["Hà Nội", "Ha Noi"],
    };
    const q4 = {
      ...createEmptyDraftQuestion("essay"),
      id: "m4",
      prompt: "Trình bày vai trò của nước sạch.",
      points: 2,
      sampleAnswer: "Duy trì sự sống và sản xuất.",
    };

    let list = [q1, q2, q3, q4];
    expect(validateDraftQuestions(list).totalPoints).toBe(6);

    // Reorder: đưa q3 lên vị trí 2
    list = moveDraftQuestion(list, "m3", "up");
    expect(list.map((q) => q.id)).toEqual(["m1", "m3", "m2", "m4"]);

    // Duplicate q1
    list = duplicateDraftQuestion(list, "m1");
    expect(list.length).toBe(5);
    expect(validateDraftQuestions(list).totalPoints).toBe(7.5);

    // Delete bản sao vừa tạo
    list = deleteDraftQuestion(list, list[1].id);
    expect(list.length).toBe(4);
    expect(validateDraftQuestions(list).valid).toBe(true);
    expect(validateDraftQuestions(list).totalPoints).toBe(6);
  });

  it("rejects empty lists, empty prompts, invalid MCQ options/answers, and <= 0 points", () => {
    const emptyCheck = validateDraftQuestions([]);
    expect(emptyCheck.valid).toBe(false);
    expect(emptyCheck.globalErrors.length).toBeGreaterThan(0);

    const badMcq = {
      ...createEmptyDraftQuestion("mcq_single"),
      id: "bad-1",
      prompt: "",
      points: 0,
      options: [
        { id: "A", text: "Chỉ 1 đáp án" },
        { id: "B", text: "" },
      ],
      correctOptionId: "D",
    };
    const badShort = {
      ...createEmptyDraftQuestion("short_answer"),
      id: "bad-2",
      prompt: "Câu trả lời ngắn thiếu đáp án",
      points: -1,
      acceptedAnswers: ["  "],
    };

    const res = validateDraftQuestions([badMcq, badShort]);
    expect(res.valid).toBe(false);
    expect(res.errorsByQuestionId["bad-1"]).toBeDefined();
    expect(res.errorsByQuestionId["bad-1"].some((e) => e.includes("trống"))).toBe(true);
    expect(res.errorsByQuestionId["bad-1"].some((e) => e.includes("lớn hơn 0"))).toBe(true);
    expect(res.errorsByQuestionId["bad-1"].some((e) => e.includes("2 lựa chọn"))).toBe(true);
    expect(res.errorsByQuestionId["bad-2"].some((e) => e.includes("đáp án chấp nhận"))).toBe(true);

    // Đáp án không tồn tại trong 2 lựa chọn hợp lệ
    const mismatchMcq = {
      ...createEmptyDraftQuestion("mcq_single"),
      id: "bad-3",
      prompt: "Câu có 2 lựa chọn nhưng đáp án là D",
      points: 1,
      options: [
        { id: "A", text: "Lựa chọn 1" },
        { id: "B", text: "Lựa chọn 2" },
      ],
      correctOptionId: "D",
    };
    const resMismatch = validateDraftQuestions([mismatchMcq]);
    expect(resMismatch.valid).toBe(false);
    expect(resMismatch.errorsByQuestionId["bad-3"][0]).toContain("Đáp án đúng");
  });

  it("parses CSV and real XLSX ZIP spreadsheets and flags ambiguous rows with needsReview", () => {
    const csvText = [
      "Câu hỏi,Loại,A,B,C,D,Đáp án,Điểm,Lời giải",
      '"Nghiệm của x + 1 = 3 là?",Trắc nghiệm,1,2,3,4,B,1.5,"x = 2"',
      '"Phương án thiếu đáp án?",Trắc nghiệm,Đáp án 1,Đáp án 2,,,Z,1,""',
    ].join("\n");

    const csvRows = extractRowsFromCsv(csvText);
    const csvDrafts = parseQuestionsFromStructuredRows(csvRows);
    expect(csvDrafts.length).toBe(2);
    expect(csvDrafts[0].correctOptionId).toBe("B");
    expect(csvDrafts[0].needsReview).toBeUndefined();
    expect(csvDrafts[1].needsReview).toBe(true);

    // Real XLSX ZIP
    const xlsxBuf = buildStoredZip([
      {
        name: "xl/workbook.xml",
        content: "<workbook><sheets><sheet name=\"Sheet1\" sheetId=\"1\"/></sheets></workbook>",
      },
      {
        name: "xl/sharedStrings.xml",
        content:
          "<sst><si><t>Câu hỏi</t></si><si><t>Đáp án</t></si><si><t>Nước sôi ở 100 độ C</t></si><si><t>Đúng</t></si></sst>",
      },
      {
        name: "xl/worksheets/sheet1.xml",
        content:
          '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row><row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2" t="s"><v>3</v></c></row></sheetData></worksheet>',
      },
    ]);

    const xlsxCheck = validateUploadedFile({
      name: "ngan-hang.xlsx",
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      bytes: xlsxBuf,
    });
    expect(xlsxCheck.ok).toBe(true);

    const xlsxRows = extractRowsFromXlsx(xlsxBuf);
    const xlsxDrafts = parseQuestionsFromStructuredRows(xlsxRows);
    expect(xlsxDrafts.length).toBe(1);
    expect(xlsxDrafts[0].type).toBe("true_false");
    expect(xlsxDrafts[0].correctBoolean).toBe(true);
  });

  it("rejects wrong extensions, invalid magic bytes, and oversized files (> 5MB)", () => {
    const badExt = validateUploadedFile({
      name: "script.exe",
      mimeType: "application/octet-stream",
      bytes: Buffer.from("MZ"),
    });
    expect(badExt.ok).toBe(false);

    const fakePdf = validateUploadedFile({
      name: "fake.pdf",
      mimeType: "application/pdf",
      bytes: Buffer.from("<html>not a pdf</html>", "utf8"),
    });
    expect(fakePdf.ok).toBe(false);
    if (!fakePdf.ok) expect(fakePdf.code).toBe("INVALID_MAGIC_BYTES");

    const hugeCsv = validateUploadedFile({
      name: "big.csv",
      mimeType: "text/csv",
      bytes: Buffer.alloc(MAX_IMPORT_FILE_BYTES + 10, 65),
    });
    expect(hugeCsv.ok).toBe(false);
    if (!hugeCsv.ok) expect(hugeCsv.code).toBe("FILE_TOO_LARGE");
  });

  it("extracts DOCX + merges separate question & answer files without calling LLM, and handles OCR limitation honestly", async () => {
    // Tạo DOCX câu hỏi thật bằng thư viện docx
    const doc = new Document({
      sections: [
        {
          children: [
            new Paragraph("Câu 1 (2 điểm): Thủ đô của Pháp là gì?"),
            new Paragraph("A. London"),
            new Paragraph("B. Paris"),
            new Paragraph("Câu 2 (1 điểm): Câu hỏi chưa có trong file đáp án?"),
            new Paragraph("A. Có"),
            new Paragraph("B. Không"),
          ],
        },
      ],
    });
    const docxBuf = Buffer.from(await Packer.toBuffer(doc));
    const extractedText = extractTextFromDocx(docxBuf);
    const parsedFromDocx = parseQuestionsFromPlainText(extractedText);
    expect(parsedFromDocx.length).toBe(2);

    const answerRows = extractRowsFromCsv("Câu,Đáp án,Lời giải\n1,B,Paris là thủ đô của Pháp");
    const parsedAnswers = parseSeparateAnswerKeyFromRows(answerRows);
    const merged = mergeQuestionsAndAnswers(parsedFromDocx, parsedAnswers);
    expect(merged[0].correctOptionId).toBe("B");
    expect(merged[0].needsReview).toBe(false);
    expect(merged[1].needsReview).toBe(true); // Thiếu đáp án câu 2

    // Kiểm tra route /api/import-questions với 2 file riêng (KHÔNG dùng AI/LLM)
    const spyAdapter = {
      provider: "mock" as const,
      model: "spy",
      generateJson: vi.fn(),
    };

    const form = new FormData();
    form.append(
      "questionFile",
      new File([docxBuf], "de-goc.docx", {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      })
    );
    form.append(
      "answerFile",
      new File(
        [Buffer.from("Câu,Đáp án\n1,B", "utf8")],
        "dap-an.csv",
        { type: "text/csv" }
      )
    );
    form.append("useAiOcr", "false");

    const req = new NextRequest("http://127.0.0.1:3000/api/import-questions", {
      method: "POST",
      body: form,
    });
    const res = await handleImportQuestionsRequest(req, { adapter: spyAdapter });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.mode).toBe("deterministic");
    expect(json.drafts.length).toBe(2);
    expect(json.drafts[0].correctOptionId).toBe("B");
    expect(json.drafts[1].needsReview).toBe(true);
    expect(spyAdapter.generateJson).not.toHaveBeenCalled();

    // Ảnh PNG khi useAiOcr=false phải báo rõ chưa có OCR cục bộ thay vì giả vờ thành công
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const imgForm = new FormData();
    imgForm.append(
      "questionFile",
      new File([pngMagic], "de-chup.png", { type: "image/png" })
    );
    imgForm.append("useAiOcr", "false");
    const imgRes = await handleImportQuestionsRequest(
      new NextRequest("http://127.0.0.1:3000/api/import-questions", {
        method: "POST",
        body: imgForm,
      }),
      { adapter: spyAdapter }
    );
    const imgJson = await imgRes.json();
    expect(imgJson.requiresOcr).toBe(true);
    expect(imgJson.drafts).toEqual([]);
    expect(spyAdapter.generateJson).not.toHaveBeenCalled();

    // Khi giáo viên chủ động bật useAiOcr=true (MockLLMAdapter), trả về bản nháp Cần kiểm tra
    const aiForm = new FormData();
    aiForm.append(
      "questionFile",
      new File([pngMagic], "de-chup.png", { type: "image/png" })
    );
    aiForm.append("useAiOcr", "true");
    const aiRes = await handleImportQuestionsRequest(
      new NextRequest("http://127.0.0.1:3000/api/import-questions", {
        method: "POST",
        body: aiForm,
      }),
      {
        adapter: new MockLLMAdapter(),
        rateLimiter: new InMemoryRateLimiter(10),
        dailyCapStore: new InMemoryDailyCapStore(50),
        logFn: () => {},
      }
    );
    const aiJson = await aiRes.json();
    expect(aiRes.status).toBe(200);
    expect(aiJson.mode).toBe("ai_ocr");
    expect(aiJson.drafts[0].needsReview).toBe(true);
  });

  it("converts confirmed drafts to ExamDocument, persists to localStorage, grades in exam runner, and exports DOCX", async () => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => store.set(k, v),
          removeItem: (k: string) => store.delete(k),
          clear: () => store.clear(),
        },
      },
    });

    const drafts = [
      {
        ...createEmptyDraftQuestion("mcq_single"),
        id: "ex-q1",
        prompt: "Giá trị của $\\frac{4}{2}$ là:",
        points: 2,
        options: [
          { id: "A", text: "2" },
          { id: "B", text: "4" },
        ],
        correctOptionId: "A",
        explanation: "4 chia 2 bằng 2.",
      },
      {
        ...createEmptyDraftQuestion("true_false"),
        id: "ex-q2",
        prompt: "Số 5 là số nguyên tố.",
        points: 1,
        correctBoolean: true,
        explanation: "5 chỉ chia hết cho 1 và 5.",
      },
    ];

    const converted = convertDraftsToExamData(
      {
        title: "Kiểm tra nhanh từ câu hỏi có sẵn",
        subject: "Toán học",
        grade: "Lớp 10",
        durationMinutes: 15,
        instructions: "Không dùng máy tính.",
      },
      drafts
    );

    expect(ExamDocumentSchema.safeParse(converted.examDocument).success).toBe(true);
    expect(converted.totalPoints).toBe(3);

    // Lưu localStorage & đọc lại
    saveExam({
      id: "manual-exam-1",
      code: "MAN101",
      title: converted.title,
      subject: converted.subject,
      grade: converted.grade,
      curriculum: "GDPT 2018",
      durationMinutes: converted.durationMinutes,
      description: converted.instructions,
      createdBy: "Giáo viên",
      createdAt: "2026-12-15",
      isPublic: true,
      isSeeded: false,
      questions: converted.questions,
    });
    const allExams = getExams();
    expect(allExams.some((e) => e.id === "manual-exam-1")).toBe(true);

    // Chấm thử bằng grader.ts
    const g1 = gradeObjectiveQuestion(converted.questions[0], {
      selectedOptionId: "A",
    });
    expect(g1.isCorrect).toBe(true);
    expect(g1.score).toBe(2);

    // Xuất DOCX
    const builtDocx = buildExamDocx({
      title: converted.title,
      subject: converted.subject,
      grade: converted.grade,
      durationMinutes: converted.durationMinutes,
      matrix: converted.matrix,
      questions: converted.questions,
    });
    const outBuf = Buffer.from(await Packer.toBuffer(builtDocx.doc));
    expect(outBuf.subarray(0, 2).toString("utf8")).toBe("PK");
  });
});
