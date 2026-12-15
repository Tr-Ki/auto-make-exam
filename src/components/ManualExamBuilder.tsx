"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Copy,
  FileSpreadsheet,
  FileUp,
  Loader2,
  PenLine,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { MathText } from "@/components/MathText";
import {
  convertDraftsToExamData,
  createEmptyDraftQuestion,
  deleteDraftQuestion,
  duplicateDraftQuestion,
  moveDraftQuestion,
  validateDraftQuestions,
} from "@/lib/import/draft-validator";
import {
  ImportDraftQuestion,
  ManualExamMeta,
  ManualQuestionType,
} from "@/lib/import/types";
import { hasMathSyntax } from "@/lib/math/parse-math";
import { Question } from "@/types/exam";

export interface ConfirmedManualExamResult {
  title: string;
  subject: string;
  grade: string;
  durationMinutes: number;
  instructions: string;
  totalPoints: number;
  matrix: Array<{
    topic: string;
    nhanBietCount: number;
    thongHieuCount: number;
    vanDungCount: number;
    vanDungCaoCount: number;
    totalPoints: number;
  }>;
  questions: Question[];
}

interface ManualExamBuilderProps {
  onConfirmExam: (result: ConfirmedManualExamResult) => void;
}

type BuilderModeTab = "manual" | "upload";
type UploadFileMode = "single" | "dual";

const QUESTION_TYPE_LABELS: Record<ManualQuestionType, string> = {
  mcq_single: "Trắc nghiệm",
  true_false: "Đúng / Sai",
  short_answer: "Trả lời ngắn",
  essay: "Tự luận",
};

const ACCEPTED_EXTENSIONS = ".docx,.pdf,.xlsx,.csv,.jpg,.jpeg,.png";

function summarizeAnswer(q: ImportDraftQuestion): string {
  if (q.type === "mcq_single") {
    const opt = q.options.find((o) => o.id === q.correctOptionId);
    return opt && opt.text.trim()
      ? `${q.correctOptionId}. ${opt.text.slice(0, 28)}`
      : q.correctOptionId || "(Chưa chọn)";
  }
  if (q.type === "true_false") {
    return q.correctBoolean ? "Đúng" : "Sai";
  }
  if (q.type === "short_answer") {
    const joined = q.acceptedAnswers.map((a) => a.trim()).filter(Boolean).join(" | ");
    return joined || "(Chưa nhập)";
  }
  return q.sampleAnswer.trim() || "(Tự luận)";
}

export function ManualExamBuilder({ onConfirmExam }: ManualExamBuilderProps) {
  const [subTab, setSubTab] = useState<BuilderModeTab>("manual");

  // Thông tin chung bài kiểm tra
  const [meta, setMeta] = useState<ManualExamMeta>({
    title: "Bài kiểm tra 15 phút",
    subject: "Toán học",
    grade: "Lớp 10",
    durationMinutes: 15,
    instructions: "Học sinh đọc kỹ đề và trình bày rõ ràng.",
  });

  // Danh sách câu hỏi nháp
  const [drafts, setDrafts] = useState<ImportDraftQuestion[]>([
    createEmptyDraftQuestion("mcq_single"),
  ]);
  const [newQuestionType, setNewQuestionType] =
    useState<ManualQuestionType>("mcq_single");
  const [showValidation, setShowValidation] = useState(false);
  const [requireReviewAck, setRequireReviewAck] = useState(false);

  // Tải file
  const [uploadMode, setUploadMode] = useState<UploadFileMode>("single");
  const [questionFile, setQuestionFile] = useState<File | null>(null);
  const [answerFile, setAnswerFile] = useState<File | null>(null);
  const [useAiOcr, setUseAiOcr] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [ocrNotice, setOcrNotice] = useState<string | null>(null);
  const [importWarnings, setImportWarnings] = useState<string[]>([]);
  const [importSuccessMsg, setImportSuccessMsg] = useState<string | null>(null);

  const validation = useMemo(() => validateDraftQuestions(drafts), [drafts]);

  const updateQuestion = (
    id: string,
    updater: (prev: ImportDraftQuestion) => ImportDraftQuestion
  ) => {
    setRequireReviewAck(false);
    setDrafts((prev) => prev.map((q) => (q.id === id ? updater(q) : q)));
  };

  const handleChangeQuestionType = (id: string, nextType: ManualQuestionType) => {
    updateQuestion(id, (q) => ({
      ...q,
      type: nextType,
      options:
        nextType === "mcq_single" && q.options.length === 0
          ? [
              { id: "A", text: "" },
              { id: "B", text: "" },
              { id: "C", text: "" },
              { id: "D", text: "" },
            ]
          : q.options,
      acceptedAnswers:
        nextType === "short_answer" && q.acceptedAnswers.length === 0
          ? [""]
          : q.acceptedAnswers,
    }));
  };

  const handleAddQuestion = () => {
    setRequireReviewAck(false);
    setDrafts((prev) => [...prev, createEmptyDraftQuestion(newQuestionType)]);
  };

  const handleImportFiles = async () => {
    if (!questionFile) {
      setUploadError("Vui lòng chọn file câu hỏi trước khi trích xuất.");
      return;
    }
    if (uploadMode === "dual" && !answerFile) {
      setUploadError("Bạn đang chọn chế độ 2 file; vui lòng chọn thêm file đáp án.");
      return;
    }

    setUploadError(null);
    setOcrNotice(null);
    setImportWarnings([]);
    setImportSuccessMsg(null);
    setRequireReviewAck(false);
    setUploadProgress("Đang kiểm tra định dạng, dung lượng và chữ ký file...");

    try {
      const formData = new FormData();
      formData.append("questionFile", questionFile);
      if (uploadMode === "dual" && answerFile) {
        formData.append("answerFile", answerFile);
      }
      formData.append("useAiOcr", useAiOcr ? "true" : "false");

      setTimeout(() => {
        setUploadProgress((cur) =>
          cur
            ? useAiOcr
              ? "Đang nhận diện nội dung câu hỏi & công thức bằng AI/OCR..."
              : "Đang trích xuất câu hỏi, lựa chọn và đáp án..."
            : null
        );
      }, 250);

      const res = await fetch("/api/import-questions", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data?.error?.message || "Không thể xử lý file đã tải lên."
        );
      }

      if (data.requiresOcr) {
        setOcrNotice(data.message);
        setImportWarnings(data.warnings || []);
        return;
      }

      const extracted: ImportDraftQuestion[] = Array.isArray(data.drafts)
        ? data.drafts
        : [];
      setImportWarnings(data.warnings || []);

      if (extracted.length > 0) {
        setDrafts(extracted);
        setShowValidation(false);
        const reviewCount = extracted.filter((d) => d.needsReview).length;
        setImportSuccessMsg(
          reviewCount > 0
            ? `Đã trích xuất ${extracted.length} câu hỏi (${reviewCount} câu được đánh dấu "Cần kiểm tra"). Hãy rà soát ở bản nháp bên dưới rồi bấm "Xác nhận dữ liệu".`
            : `Đã trích xuất ${extracted.length} câu hỏi. Hãy kiểm tra bản nháp bên dưới rồi bấm "Xác nhận dữ liệu".`
        );
      }
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Đã xảy ra lỗi khi đọc file."
      );
    } finally {
      setUploadProgress(null);
    }
  };

  const handleConfirmBuildExam = (ignoreReviewWarning = false) => {
    setShowValidation(true);
    const check = validateDraftQuestions(drafts);
    if (!check.valid) {
      return;
    }

    if (check.reviewCount > 0 && !ignoreReviewWarning) {
      setRequireReviewAck(true);
      return;
    }

    setRequireReviewAck(false);
    const built = convertDraftsToExamData(meta, drafts);
    onConfirmExam({
      title: built.title,
      subject: built.subject,
      grade: built.grade,
      durationMinutes: built.durationMinutes,
      instructions: built.instructions,
      totalPoints: built.totalPoints,
      matrix: built.matrix,
      questions: built.questions,
    });
  };

  return (
    <div className="space-y-6">
      {/* Sub-tabs: 1. Nhập thủ công / 2. Tải file */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div
          className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1"
          role="tablist"
          aria-label="Cách đưa câu hỏi vào bài kiểm tra"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "manual"}
            onClick={() => setSubTab("manual")}
            className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition sm:text-sm ${
              subTab === "manual"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <PenLine className="h-4 w-4 text-blue-600" />
            1. Nhập thủ công
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "upload"}
            onClick={() => setSubTab("upload")}
            className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition sm:text-sm ${
              subTab === "upload"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FileUp className="h-4 w-4 text-blue-600" />
            2. Tải file
          </button>
        </div>

        {/* Metadata chung cho bài kiểm tra */}
        <div className="mt-5 space-y-3 border-b border-slate-100 pb-5">
          <h2 className="text-sm font-bold text-slate-900">
            Thông tin chung bài kiểm tra
          </h2>
          <div>
            <label
              htmlFor="manual-exam-title"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Tiêu đề bài kiểm tra
            </label>
            <input
              id="manual-exam-title"
              type="text"
              value={meta.title}
              onChange={(e) => setMeta({ ...meta, title: e.target.value })}
              placeholder="Ví dụ: Kiểm tra 15 phút Đại số 10"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="manual-exam-subject"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Môn học
              </label>
              <input
                id="manual-exam-subject"
                type="text"
                value={meta.subject}
                onChange={(e) => setMeta({ ...meta, subject: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label
                htmlFor="manual-exam-grade"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Khối / Lớp
              </label>
              <input
                id="manual-exam-grade"
                type="text"
                value={meta.grade}
                onChange={(e) => setMeta({ ...meta, grade: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label
                htmlFor="manual-exam-duration"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Thời lượng (phút)
              </label>
              <input
                id="manual-exam-duration"
                type="number"
                min={5}
                max={180}
                value={meta.durationMinutes}
                onChange={(e) =>
                  setMeta({
                    ...meta,
                    durationMinutes: Math.max(5, Number(e.target.value) || 15),
                  })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="manual-exam-instructions"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Hướng dẫn làm bài
            </label>
            <input
              id="manual-exam-instructions"
              type="text"
              value={meta.instructions}
              onChange={(e) =>
                setMeta({ ...meta, instructions: e.target.value })
              }
              placeholder="Ví dụ: Học sinh không sử dụng tài liệu..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
            />
          </div>
        </div>

        {/* TAB B: TẢI FILE */}
        {subTab === "upload" && (
          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
                Chọn chế độ tải file (DOCX, PDF, XLSX, CSV, JPG, PNG · tối đa 5 MB)
              </p>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setUploadMode("single");
                    setAnswerFile(null);
                  }}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                    uploadMode === "single"
                      ? "border-blue-600 bg-blue-50 text-blue-800"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  1 file chung
                </button>
                <button
                  type="button"
                  onClick={() => setUploadMode("dual")}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                    uploadMode === "dual"
                      ? "border-blue-600 bg-blue-50 text-blue-800"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  2 file riêng (Đề + Đáp án)
                </button>
              </div>
            </div>

            <div
              className={`grid grid-cols-1 gap-3 ${
                uploadMode === "dual" ? "sm:grid-cols-2" : ""
              }`}
            >
              <div className="rounded-xl border border-dashed border-slate-300 bg-[#FAF9F6] p-3.5">
                <label
                  htmlFor="import-question-file"
                  className="block text-xs font-bold text-slate-800"
                >
                  {uploadMode === "single"
                    ? "File câu hỏi & đáp án"
                    : "File 1: Danh sách câu hỏi"}
                </label>
                <input
                  id="import-question-file"
                  type="file"
                  accept={ACCEPTED_EXTENSIONS}
                  onChange={(e) => {
                    setQuestionFile(e.target.files?.[0] || null);
                    setUploadError(null);
                    setOcrNotice(null);
                  }}
                  className="mt-2 block w-full text-xs text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-600 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-blue-700"
                />
                {questionFile && (
                  <p className="mt-1.5 truncate font-mono text-[11px] text-slate-600">
                    {questionFile.name} ({Math.ceil(questionFile.size / 1024)} KB)
                  </p>
                )}
              </div>

              {uploadMode === "dual" && (
                <div className="rounded-xl border border-dashed border-slate-300 bg-[#FAF9F6] p-3.5">
                  <label
                    htmlFor="import-answer-file"
                    className="block text-xs font-bold text-slate-800"
                  >
                    File 2: Bảng đáp án & lời giải
                  </label>
                  <input
                    id="import-answer-file"
                    type="file"
                    accept={ACCEPTED_EXTENSIONS}
                    onChange={(e) => {
                      setAnswerFile(e.target.files?.[0] || null);
                      setUploadError(null);
                      setOcrNotice(null);
                    }}
                    className="mt-2 block w-full text-xs text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-800 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-slate-900"
                  />
                  {answerFile && (
                    <p className="mt-1.5 truncate font-mono text-[11px] text-slate-600">
                      {answerFile.name} ({Math.ceil(answerFile.size / 1024)} KB)
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
              <label className="flex cursor-pointer items-start gap-2">
                <input
                  type="checkbox"
                  checked={useAiOcr}
                  onChange={(e) => setUseAiOcr(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                <span>
                  <strong>Nhờ AI nhận diện (tùy chọn):</strong> Chỉ bật khi file là ảnh chụp (JPG/PNG), PDF scan hoặc bố cục tự do. Nếu tắt, hệ thống xử lý trực tiếp trên máy chủ và <strong>không gửi dữ liệu lên LLM</strong>.
                </span>
              </label>
            </div>

            {uploadProgress && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs font-semibold text-blue-900"
              >
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{uploadProgress}</span>
              </div>
            )}

            {uploadError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}

            {ocrNotice && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div>
                  <p className="font-bold">Cần OCR để đọc file ảnh / PDF scan</p>
                  <p className="mt-1 leading-relaxed">{ocrNotice}</p>
                </div>
              </div>
            )}

            {importWarnings.length > 0 && !ocrNotice && (
              <div
                role="status"
                className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900"
              >
                <ul className="list-disc space-y-0.5 pl-4">
                  {importWarnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            {importSuccessMsg && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-900"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{importSuccessMsg}</span>
              </div>
            )}

            <button
              type="button"
              disabled={uploadProgress !== null}
              onClick={handleImportFiles}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
            >
              {uploadProgress ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Đang xử lý file...
                </>
              ) : (
                <>
                  <FileSpreadsheet className="h-4 w-4" />
                  Trích xuất câu hỏi từ file
                </>
              )}
            </button>
          </div>
        )}
      </section>

      {/* DANH SÁCH CÂU HỎI ĐỂ NHẬP / CHỈNH SỬA */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Danh sách câu hỏi ({drafts.length} câu · Tổng{" "}
              <span className="font-mono text-blue-700">
                {validation.totalPoints} điểm
              </span>
              )
            </h2>
            {validation.reviewCount > 0 && (
              <p className="mt-0.5 text-xs font-semibold text-amber-700">
                Có {validation.reviewCount} câu được gắn nhãn &ldquo;Cần kiểm tra&rdquo;.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="new-question-type" className="sr-only">
              Loại câu hỏi mới
            </label>
            <select
              id="new-question-type"
              value={newQuestionType}
              onChange={(e) =>
                setNewQuestionType(e.target.value as ManualQuestionType)
              }
              className="rounded-xl border border-slate-300 bg-[#FAF9F6] px-2.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-blue-600"
            >
              <option value="mcq_single">Trắc nghiệm</option>
              <option value="true_false">Đúng / Sai</option>
              <option value="short_answer">Trả lời ngắn</option>
              <option value="essay">Tự luận</option>
            </select>

            <button
              type="button"
              onClick={handleAddQuestion}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              Thêm câu hỏi
            </button>
          </div>
        </div>

        <div className="mt-4 space-y-4">
          {drafts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-[#FAF9F6] p-6 text-center text-xs text-slate-600">
              Chưa có câu hỏi nào. Bấm <strong>Thêm câu hỏi</strong> hoặc tải file để bắt đầu.
            </div>
          ) : (
            drafts.map((q, idx) => {
              const qErrors = showValidation
                ? validation.errorsByQuestionId[q.id] || []
                : [];
              return (
                <div
                  key={q.id}
                  className={`rounded-xl border p-4 ${
                    qErrors.length > 0
                      ? "border-rose-300 bg-rose-50/40"
                      : q.needsReview
                      ? "border-amber-300 bg-amber-50/40"
                      : "border-slate-200 bg-[#FAF9F6]"
                  }`}
                >
                  {/* Top Row: Index, Type, Points, Actions */}
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-blue-700">
                        Câu {idx + 1}
                      </span>

                      <select
                        aria-label={`Loại câu ${idx + 1}`}
                        value={q.type}
                        onChange={(e) =>
                          handleChangeQuestionType(
                            q.id,
                            e.target.value as ManualQuestionType
                          )
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-800 outline-none focus:border-blue-600"
                      >
                        <option value="mcq_single">Trắc nghiệm</option>
                        <option value="true_false">Đúng / Sai</option>
                        <option value="short_answer">Trả lời ngắn</option>
                        <option value="essay">Tự luận</option>
                      </select>

                      <div className="flex items-center gap-1">
                        <label
                          htmlFor={`pts-${q.id}`}
                          className="text-[11px] font-semibold text-slate-600"
                        >
                          Điểm:
                        </label>
                        <input
                          id={`pts-${q.id}`}
                          type="number"
                          step="0.25"
                          min="0"
                          value={q.points}
                          onChange={(e) =>
                            updateQuestion(q.id, (prev) => ({
                              ...prev,
                              points: Number(e.target.value),
                            }))
                          }
                          className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 font-mono text-xs outline-none focus:border-blue-600"
                        />
                      </div>

                      {q.needsReview && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                          <AlertTriangle className="h-3 w-3" />
                          Cần kiểm tra
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() =>
                          setDrafts((prev) => moveDraftQuestion(prev, q.id, "up"))
                        }
                        aria-label={`Đưa câu ${idx + 1} lên`}
                        className="rounded p-1 text-slate-500 hover:bg-white hover:text-slate-900 disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === drafts.length - 1}
                        onClick={() =>
                          setDrafts((prev) =>
                            moveDraftQuestion(prev, q.id, "down")
                          )
                        }
                        aria-label={`Đưa câu ${idx + 1} xuống`}
                        className="rounded p-1 text-slate-500 hover:bg-white hover:text-slate-900 disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDrafts((prev) => duplicateDraftQuestion(prev, q.id))
                        }
                        aria-label={`Nhân bản câu ${idx + 1}`}
                        className="rounded p-1 text-slate-500 hover:bg-white hover:text-blue-600"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDrafts((prev) => deleteDraftQuestion(prev, q.id))
                        }
                        aria-label={`Xóa câu ${idx + 1}`}
                        className="rounded p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Review Reasons */}
                  {q.needsReview && q.reviewReasons && q.reviewReasons.length > 0 && (
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">
                      <span>{q.reviewReasons.join(" · ")}</span>
                      <button
                        type="button"
                        onClick={() =>
                          updateQuestion(q.id, (prev) => ({
                            ...prev,
                            needsReview: false,
                            reviewReasons: undefined,
                          }))
                        }
                        className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-amber-900 border border-amber-300 hover:bg-amber-100"
                      >
                        <Check className="h-3 w-3" />
                        Đã kiểm tra
                      </button>
                    </div>
                  )}

                  {/* Question Prompt */}
                  <label htmlFor={`prompt-${q.id}`} className="sr-only">
                    Nội dung câu hỏi {idx + 1}
                  </label>
                  <textarea
                    id={`prompt-${q.id}`}
                    rows={2}
                    placeholder="Nhập nội dung câu hỏi (hỗ trợ công thức LaTeX $...$ hoặc $$...$$)..."
                    value={q.prompt}
                    onChange={(e) =>
                      updateQuestion(q.id, (prev) => ({
                        ...prev,
                        prompt: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm text-slate-900 outline-none focus:border-blue-600"
                  />

                  {hasMathSyntax(q.prompt) && (
                    <div className="mt-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs">
                      <span className="mr-1.5 font-mono text-[10px] font-semibold text-slate-400">
                        KaTeX:
                      </span>
                      <MathText text={q.prompt} />
                    </div>
                  )}

                  {/* Type-specific Answer Inputs */}
                  {q.type === "mcq_single" && (
                    <div className="mt-3 space-y-2">
                      <p className="text-[11px] font-semibold text-slate-600">
                        Các lựa chọn & chọn 1 đáp án đúng:
                      </p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {q.options.map((opt) => (
                          <div
                            key={opt.id}
                            className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 ${
                              q.correctOptionId === opt.id
                                ? "border-emerald-400 bg-emerald-50/70"
                                : "border-slate-200 bg-white"
                            }`}
                          >
                            <input
                              type="radio"
                              name={`correct-mcq-${q.id}`}
                              aria-label={`Chọn đáp án đúng ${opt.id} cho câu ${idx + 1}`}
                              checked={q.correctOptionId === opt.id}
                              onChange={() =>
                                updateQuestion(q.id, (prev) => ({
                                  ...prev,
                                  correctOptionId: opt.id,
                                }))
                              }
                              className="h-3.5 w-3.5 text-emerald-600"
                            />
                            <span className="font-mono text-xs font-bold text-slate-700">
                              {opt.id}.
                            </span>
                            <input
                              type="text"
                              aria-label={`Lựa chọn ${opt.id} câu ${idx + 1}`}
                              placeholder={`Nội dung phương án ${opt.id}`}
                              value={opt.text}
                              onChange={(e) =>
                                updateQuestion(q.id, (prev) => ({
                                  ...prev,
                                  options: prev.options.map((o) =>
                                    o.id === opt.id
                                      ? { ...o, text: e.target.value }
                                      : o
                                  ),
                                }))
                              }
                              className="w-full bg-transparent text-xs text-slate-900 outline-none"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {q.type === "true_false" && (
                    <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
                      <span className="font-semibold text-slate-700">
                        Đáp án đúng:
                      </span>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium">
                        <input
                          type="radio"
                          name={`tf-${q.id}`}
                          checked={q.correctBoolean === true}
                          onChange={() =>
                            updateQuestion(q.id, (prev) => ({
                              ...prev,
                              correctBoolean: true,
                            }))
                          }
                          className="h-3.5 w-3.5 text-emerald-600"
                        />
                        <span>Đúng</span>
                      </label>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium">
                        <input
                          type="radio"
                          name={`tf-${q.id}`}
                          checked={q.correctBoolean === false}
                          onChange={() =>
                            updateQuestion(q.id, (prev) => ({
                              ...prev,
                              correctBoolean: false,
                            }))
                          }
                          className="h-3.5 w-3.5 text-rose-600"
                        />
                        <span>Sai</span>
                      </label>
                    </div>
                  )}

                  {q.type === "short_answer" && (
                    <div className="mt-3">
                      <label
                        htmlFor={`short-${q.id}`}
                        className="mb-1 block text-[11px] font-semibold text-slate-600"
                      >
                        Đáp án chấp nhận (nếu có nhiều đáp án đúng, ngăn cách bằng dấu | )
                      </label>
                      <input
                        id={`short-${q.id}`}
                        type="text"
                        placeholder="Ví dụ: 5 | x = 5"
                        value={q.acceptedAnswers.join(" | ")}
                        onChange={(e) =>
                          updateQuestion(q.id, (prev) => ({
                            ...prev,
                            acceptedAnswers: e.target.value
                              .split("|")
                              .map((s) => s.trim()),
                          }))
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-600"
                      />
                    </div>
                  )}

                  {q.type === "essay" && (
                    <div className="mt-3">
                      <label
                        htmlFor={`essay-${q.id}`}
                        className="mb-1 block text-[11px] font-semibold text-slate-600"
                      >
                        Đáp án mẫu / Hướng dẫn chấm tự luận
                      </label>
                      <textarea
                        id={`essay-${q.id}`}
                        rows={2}
                        placeholder="Nhập ý chính cần có hoặc thang điểm gợi ý..."
                        value={q.sampleAnswer}
                        onChange={(e) =>
                          updateQuestion(q.id, (prev) => ({
                            ...prev,
                            sampleAnswer: e.target.value,
                          }))
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs outline-none focus:border-blue-600"
                      />
                    </div>
                  )}

                  <div className="mt-2.5">
                    <label
                      htmlFor={`exp-${q.id}`}
                      className="mb-1 block text-[11px] font-semibold text-slate-500"
                    >
                      Lời giải chi tiết (tùy chọn)
                    </label>
                    <input
                      id={`exp-${q.id}`}
                      type="text"
                      placeholder="Giải thích ngắn gọn đáp án..."
                      value={q.explanation}
                      onChange={(e) =>
                        updateQuestion(q.id, (prev) => ({
                          ...prev,
                          explanation: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-600"
                    />
                  </div>

                  {/* Per-question Validation Error */}
                  {qErrors.length > 0 && (
                    <div
                      role="alert"
                      className="mt-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
                    >
                      {qErrors.map((err, i) => (
                        <p key={i}>• {err}</p>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* BẢNG XEM TRƯỚC DANH SÁCH CÂU HỎI */}
        {drafts.length > 0 && (
          <div className="mt-6">
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
              Bảng xem trước danh sách câu hỏi
            </h3>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Câu</th>
                    <th className="px-3 py-2">Dạng</th>
                    <th className="px-3 py-2">Nội dung</th>
                    <th className="px-3 py-2">Đáp án</th>
                    <th className="px-2 py-2 text-right">Điểm</th>
                    <th className="px-3 py-2 text-center">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {drafts.map((q, idx) => {
                    const hasErr =
                      showValidation &&
                      (validation.errorsByQuestionId[q.id]?.length || 0) > 0;
                    return (
                      <tr key={`tbl-${q.id}`}>
                        <td className="px-3 py-2 font-mono font-bold text-slate-800">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap text-slate-700">
                          {QUESTION_TYPE_LABELS[q.type]}
                        </td>
                        <td className="max-w-[180px] truncate px-3 py-2 text-slate-700">
                          {q.prompt.trim() || "(Trống)"}
                        </td>
                        <td className="max-w-[140px] truncate px-3 py-2 font-medium text-slate-700">
                          {summarizeAnswer(q)}
                        </td>
                        <td className="px-2 py-2 text-right font-mono">
                          {q.points}
                        </td>
                        <td className="px-3 py-2 text-center">
                          {hasErr ? (
                            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                              Có lỗi
                            </span>
                          ) : q.needsReview ? (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                              Cần kiểm tra
                            </span>
                          ) : (
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                              Hợp lệ
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Global validation errors */}
        {showValidation && validation.globalErrors.length > 0 && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800"
          >
            {validation.globalErrors.map((err, i) => (
              <p key={i}>• {err}</p>
            ))}
          </div>
        )}

        {/* Cảnh báo khi còn mục Cần kiểm tra từ OCR / File */}
        {requireReviewAck && validation.reviewCount > 0 && (
          <div
            role="alert"
            className="mt-4 space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950"
          >
            <p className="font-bold">
              Cảnh báo: Vẫn còn {validation.reviewCount} câu được đánh dấu &ldquo;Cần kiểm tra&rdquo;.
            </p>
            <p>
              Bạn nên rà soát lại các câu được tô vàng ở trên, hoặc xác nhận tiếp tục nếu nội dung đã chính xác.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleConfirmBuildExam(true)}
                className="rounded-lg bg-amber-700 px-3 py-1.5 font-semibold text-white hover:bg-amber-800"
              >
                Vẫn tiếp tục tạo bài kiểm tra
              </button>
              <button
                type="button"
                onClick={() => setRequireReviewAck(false)}
                className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-semibold text-amber-900"
              >
                Quay lại kiểm tra
              </button>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => handleConfirmBuildExam(false)}
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
        >
          <Sparkles className="h-4 w-4" />
          Xác nhận dữ liệu & Tạo bài kiểm tra
        </button>
      </section>
    </div>
  );
}
