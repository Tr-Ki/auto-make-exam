"use client";

import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Printer,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { MathText } from "@/components/MathText";
import {
  BOOK_SERIES_LABELS,
  BOOK_SERIES_OPTIONS,
  LESSON_STEP_LABELS,
  MatrixRow,
  StudioMode,
  WORKSHEET_LEVEL_META,
} from "@/components/studio/constants";
import { hasMathSyntax } from "@/lib/math/parse-math";
import {
  BookSeries,
  Phase2LessonPlanOutput,
  Phase2WorksheetOutput,
} from "@/lib/schemas/documents";
import { SavedStudyDocument, StoredWorksheetExercise } from "@/lib/storage";
import { Exam, QUESTION_TYPE_META, Question } from "@/types/exam";

interface A4PaperWorkspaceProps {
  studioMode: StudioMode;
  draftOrigin: "ai" | "manual" | null;
  exportingDocx: boolean;
  exportNotice: { type: "info" | "warning"; text: string } | null;
  validationWarnings: string[];
  copiedCode: string | null;
  onCopyCode: (code: string) => void;
  onClearDraft: () => void;

  // Exam state
  draftTitle: string;
  onChangeDraftTitle: (v: string) => void;
  draftDuration: number;
  onChangeDraftDuration: (v: number) => void;
  draftMatrix: MatrixRow[];
  draftQuestions: Question[];
  onChangeQuestions: React.Dispatch<React.SetStateAction<Question[]>>;
  savedExam: Exam | null;
  onSaveExam: () => void;
  onExportExamDocx: () => void;
  onPreviewExamA4: () => void;

  // Worksheet state
  draftWorksheet:
    | (Omit<Phase2WorksheetOutput, "exercises"> & {
        exercises: StoredWorksheetExercise[];
      })
    | null;
  onChangeWorksheet: React.Dispatch<
    React.SetStateAction<
      | (Omit<Phase2WorksheetOutput, "exercises"> & {
          exercises: StoredWorksheetExercise[];
        })
      | null
    >
  >;
  onExportWorksheetDocx: () => void;
  onPreviewWorksheetA4: () => void;

  // Lesson Plan state
  draftLessonPlan: Phase2LessonPlanOutput | null;
  onChangeLessonPlan: React.Dispatch<
    React.SetStateAction<Phase2LessonPlanOutput | null>
  >;
  suspectLessonSteps: string[];
  onExportLessonPlanDocx: () => void;
  onPreviewLessonPlanA4: () => void;

  // Study doc save
  savedStudyDoc: SavedStudyDocument | null;
  onSaveStudyDoc: () => void;
}

export function A4PaperWorkspace({
  studioMode,
  draftOrigin,
  exportingDocx,
  exportNotice,
  validationWarnings,
  copiedCode,
  onCopyCode,
  onClearDraft,
  draftTitle,
  onChangeDraftTitle,
  draftDuration,
  onChangeDraftDuration,
  draftMatrix,
  draftQuestions,
  onChangeQuestions,
  savedExam,
  onSaveExam,
  onExportExamDocx,
  onPreviewExamA4,
  draftWorksheet,
  onChangeWorksheet,
  onExportWorksheetDocx,
  onPreviewWorksheetA4,
  draftLessonPlan,
  onChangeLessonPlan,
  suspectLessonSteps,
  onExportLessonPlanDocx,
  onPreviewLessonPlanA4,
  savedStudyDoc,
  onSaveStudyDoc,
}: A4PaperWorkspaceProps) {
  const hasAnyDraft =
    Boolean(draftWorksheet) ||
    Boolean(draftLessonPlan) ||
    draftQuestions.length > 0;

  if (!hasAnyDraft) {
    return (
      <div className="flex min-h-[320px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#CBD4E1] bg-white p-8 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-[#F4F6F9] text-[#243B9A]">
          <FileText className="h-6 w-6" />
        </div>
        <h3 className="mt-4 font-serif text-[21px] font-semibold text-[#1B2B5B]">
          Tờ giấy soạn{" "}
          {studioMode === "from_existing"
            ? "bài kiểm tra từ câu hỏi có sẵn"
            : studioMode === "worksheet"
            ? "Phiếu bài tập"
            : studioMode === "lesson_plan"
            ? "Giáo án GDPT 2018"
            : "Đề thi"}
        </h3>
        <p className="mt-2 max-w-md text-[15px] leading-relaxed text-[#475569]">
          {studioMode === "from_existing" ? (
            <>
              Nhập câu hỏi thủ công hoặc tải file ở cột bên trái, sau đó bấm{" "}
              <strong>Xác nhận dữ liệu & Tạo bài kiểm tra</strong> để hiện bản
              A4 tại đây.
            </>
          ) : (
            <>
              Chọn gợi ý mẫu hoặc nhập mô tả rồi bấm{" "}
              <strong>Phân tích Spec</strong> hoặc <strong>Sinh ngay</strong>.
              Bản nháp trình bày chuẩn A4 sẽ xuất hiện tại đây.
            </>
          )}
        </p>
      </div>
    );
  }

  const originLabel = draftWorksheet
    ? "Phiếu bài tập · Soạn bằng AI"
    : draftLessonPlan
    ? `Giáo án GDPT 2018 · ${BOOK_SERIES_LABELS[draftLessonPlan.bookSeries]}`
    : draftOrigin === "manual"
    ? "Đề thi · Từ câu hỏi có sẵn"
    : "Đề thi · Soạn bằng AI";

  const isModeMismatch =
    (studioMode === "from_existing" && draftOrigin !== "manual") ||
    (studioMode === "worksheet" && !draftWorksheet) ||
    (studioMode === "lesson_plan" && !draftLessonPlan) ||
    (studioMode === "exam" &&
      (Boolean(draftWorksheet) || Boolean(draftLessonPlan)));

  return (
    <div className="space-y-4">
      {isModeMismatch && (
        <div
          role="status"
          className="no-print flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#F6D54A] bg-[#F6D54A]/20 px-4 py-2.5 text-[13px] font-medium text-[#1B2B5B]"
        >
          <span>
            Bạn đang xem bản nháp <strong>{originLabel}</strong> đã tạo trước đó.
          </span>
          <button
            type="button"
            onClick={onClearDraft}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#1B2B5B]/20 bg-white px-3 py-1 text-[13px] font-semibold text-[#1B2B5B] hover:bg-[#F4F6F9]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Xóa bản nháp để làm mới
          </button>
        </div>
      )}

      {/* Tờ giấy A4 trung tâm */}
      <article className="paper-sheet-shadow rounded-2xl border border-[#DCE2EC] bg-white p-5 sm:p-8">
        {/* Header & Thanh hành động */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#DCE2EC] pb-5">
          <div>
            <span className="inline-flex items-center rounded-lg bg-[#17352E]/10 px-2.5 py-1 text-[13px] font-semibold text-[#17352E]">
              {originLabel}
            </span>
            <h2 className="mt-2 font-serif text-[21px] font-bold text-[#1B2B5B]">
              {draftWorksheet
                ? "Hiệu đính & Lưu Phiếu bài tập"
                : draftLessonPlan
                ? "Hiệu đính & Lưu Kế hoạch bài dạy"
                : "Hiệu đính & Phát hành Đề thi"}
            </h2>
          </div>

          <div className="no-print flex flex-wrap gap-2">
            <button
              type="button"
              disabled={exportingDocx}
              onClick={
                draftWorksheet
                  ? onExportWorksheetDocx
                  : draftLessonPlan
                  ? onExportLessonPlanDocx
                  : onExportExamDocx
              }
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#CBD4E1] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#1B2B5B] transition-colors duration-150 hover:bg-[#F4F6F9] disabled:opacity-50"
            >
              <Download className="h-4 w-4 text-[#243B9A]" />
              Tải Word (.docx)
            </button>

            <button
              type="button"
              onClick={
                draftWorksheet
                  ? onPreviewWorksheetA4
                  : draftLessonPlan
                  ? onPreviewLessonPlanA4
                  : onPreviewExamA4
              }
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#CBD4E1] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#1B2B5B] transition-colors duration-150 hover:bg-[#F4F6F9]"
            >
              <Printer className="h-4 w-4 text-[#243B9A]" />
              Xem trước & In A4
            </button>

            <button
              type="button"
              onClick={
                draftWorksheet || draftLessonPlan
                  ? onSaveStudyDoc
                  : onSaveExam
              }
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#17352E] px-4 py-2 text-[13px] font-semibold text-white transition-colors duration-150 hover:bg-[#1B2B5B]"
            >
              <Check className="h-4 w-4" />
              {draftWorksheet
                ? "Lưu Phiếu bài tập"
                : draftLessonPlan
                ? "Lưu Giáo án"
                : "Lưu & Phát hành mã thi"}
            </button>
          </div>
        </div>

        {/* Thông báo xuất Word */}
        {exportNotice && (
          <div
            role="status"
            aria-live="polite"
            className={`no-print mt-4 rounded-lg border p-3.5 text-[13px] font-medium ${
              exportNotice.type === "warning"
                ? "border-[#F6D54A] bg-[#F6D54A]/20 text-[#1B2B5B]"
                : "border-[#17352E]/25 bg-[#17352E]/8 text-[#17352E]"
            }`}
          >
            {exportNotice.text}
          </div>
        )}

        {/* Thông báo lưu thành công */}
        {savedStudyDoc && (
          <div
            role="status"
            aria-live="polite"
            className="no-print mt-4 rounded-lg border border-[#17352E]/30 bg-[#17352E]/8 p-3.5 text-[13px] font-semibold text-[#17352E]"
          >
            Đã lưu vào trình duyệt (mục Quản lý đề & tài liệu).
          </div>
        )}

        {savedExam && (
          <div
            role="status"
            aria-live="polite"
            className="no-print mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#17352E]/30 bg-[#17352E]/8 p-4"
          >
            <div>
              <p className="text-[13px] font-semibold text-[#17352E]">
                Đã lưu vào trình duyệt và mở phòng thi trực tuyến.
              </p>
              <p className="mt-0.5 text-[13px] text-[#1B2B5B]">
                Mã vào phòng thi:{" "}
                <strong className="tabular-nums font-bold tracking-wider">
                  {savedExam.code}
                </strong>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onCopyCode(savedExam.code)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#17352E]/30 bg-white px-3.5 py-2 text-[13px] font-semibold text-[#17352E]"
              >
                <Copy className="h-4 w-4" />
                {copiedCode === savedExam.code ? "Đã chép" : "Chép mã"}
              </button>
              <Link
                href={`/exam/${savedExam.id}`}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#17352E] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#1B2B5B]"
              >
                Mở phòng thi
                <ExternalLink className="h-4 w-4" />
              </Link>
            </div>
          </div>
        )}

        {/* PHIẾU BÀI TẬP */}
        {draftWorksheet && (
          <div className="mt-5 space-y-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="ws-title"
                  className="mb-1 block text-[13px] font-semibold text-[#475569]"
                >
                  Tiêu đề phiếu bài tập
                </label>
                <input
                  id="ws-title"
                  type="text"
                  value={draftWorksheet.title}
                  onChange={(e) =>
                    onChangeWorksheet({
                      ...draftWorksheet,
                      title: e.target.value,
                    })
                  }
                  className="min-h-[44px] w-full rounded-lg border border-[#CBD4E1] px-3 py-2 font-serif text-[17px] font-semibold text-[#1B2B5B] focus:border-[#243B9A] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="ws-skill"
                  className="mb-1 block text-[13px] font-semibold text-[#475569]"
                >
                  Kỹ năng / Bài học trọng tâm
                </label>
                <input
                  id="ws-skill"
                  type="text"
                  value={draftWorksheet.targetSkill}
                  onChange={(e) =>
                    onChangeWorksheet({
                      ...draftWorksheet,
                      targetSkill: e.target.value,
                    })
                  }
                  className="min-h-[44px] w-full rounded-lg border border-[#CBD4E1] px-3 py-2 text-[15px] text-[#1B2B5B] focus:border-[#243B9A] focus:outline-none"
                />
              </div>
            </div>

            {validationWarnings.length > 0 && (
              <div
                role="status"
                className="no-print rounded-lg border-l-4 border-[#F6D54A] bg-[#F6D54A]/20 p-3.5 text-[13px] text-[#1B2B5B]"
              >
                <p className="font-bold">Lưu ý kiểm tra phiếu bài tập:</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  {validationWarnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rounded-lg border border-[#DCE2EC] bg-[#F4F6F9]/60 p-4 font-serif">
              <h3 className="text-[15px] font-bold text-[#1B2B5B]">
                I. Mục tiêu cần đạt ({draftWorksheet.subject} ·{" "}
                {draftWorksheet.grade})
              </h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px] text-[#1B2B5B]">
                {draftWorksheet.objectives.map((obj, idx) => (
                  <li key={idx}>
                    <MathText text={obj} />
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-4">
              {draftWorksheet.exercises.map((ex, idx) => {
                const lvlMeta = WORKSHEET_LEVEL_META[ex.level];
                return (
                  <div
                    key={ex.id}
                    className={`rounded-lg border p-4 ${
                      ex.isSuspect
                        ? "border-[#F6D54A] border-l-4 bg-[#F6D54A]/15"
                        : "border-[#DCE2EC] bg-white"
                    }`}
                  >
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="tabular-nums text-[13px] font-bold text-[#243B9A]">
                          Bài {idx + 1}
                        </span>
                        <span
                          className={`rounded-lg border px-2.5 py-0.5 text-[13px] font-semibold ${lvlMeta.badgeClass}`}
                        >
                          {lvlMeta.label}
                        </span>
                        <span className="rounded-lg bg-[#F4F6F9] px-2.5 py-0.5 text-[13px] font-medium text-[#475569]">
                          {QUESTION_TYPE_META[ex.questionType]?.label ||
                            ex.questionType}
                        </span>
                        {ex.isSuspect && (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[#F6D54A] px-2.5 py-0.5 text-[13px] font-bold text-[#1B2B5B]">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Cần kiểm tra
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onChangeWorksheet({
                            ...draftWorksheet,
                            exercises: draftWorksheet.exercises.filter(
                              (item) => item.id !== ex.id
                            ),
                          })
                        }
                        className="no-print inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#475569] hover:bg-[#C62F2F]/10 hover:text-[#C62F2F]"
                        aria-label={`Xóa bài ${idx + 1}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <textarea
                      rows={2}
                      aria-label={`Nội dung bài ${idx + 1}`}
                      value={ex.prompt}
                      onChange={(e) =>
                        onChangeWorksheet({
                          ...draftWorksheet,
                          exercises: draftWorksheet.exercises.map((item) =>
                            item.id === ex.id
                              ? { ...item, prompt: e.target.value }
                              : item
                          ),
                        })
                      }
                      className="w-full rounded-lg border border-[#CBD4E1] bg-white p-2.5 font-serif text-[15px] text-[#1B2B5B] focus:border-[#243B9A] focus:outline-none"
                    />

                    {hasMathSyntax(ex.prompt) && (
                      <div className="mt-2 rounded-lg border border-[#DCE2EC] bg-[#F4F6F9]/50 px-3 py-2 font-serif text-[15px]">
                        <MathText text={ex.prompt} />
                      </div>
                    )}

                    {ex.options && ex.options.length > 0 && (
                      <ul className="mt-2.5 grid grid-cols-1 gap-1.5 font-serif text-[15px] text-[#1B2B5B] sm:grid-cols-2">
                        {ex.options.map((o) => (
                          <li
                            key={o.id}
                            className="rounded-lg border border-[#DCE2EC] bg-[#F4F6F9]/40 px-3 py-1.5"
                          >
                            <strong>{o.id}.</strong> <MathText text={o.text} />
                          </li>
                        ))}
                      </ul>
                    )}

                    {ex.hint && (
                      <p className="mt-2 text-[13px] text-[#243B9A]">
                        <strong>Gợi ý:</strong> <MathText text={ex.hint} />
                      </p>
                    )}
                    <p className="mt-1.5 text-[13px] font-semibold text-[#17352E]">
                      Đáp án: <MathText text={ex.answer} />
                    </p>
                    <p className="mt-1 text-[13px] text-[#475569]">
                      <strong>Hướng dẫn / Lời giải:</strong>{" "}
                      <MathText text={ex.explanation} />
                    </p>
                    {ex.isSuspect &&
                      ex.suspectReasons &&
                      ex.suspectReasons.length > 0 && (
                        <p className="mt-2 rounded-lg border border-[#F6D54A] bg-[#F6D54A]/30 px-3 py-1.5 text-[13px] font-medium text-[#1B2B5B]">
                          Ghi chú kiểm tra: {ex.suspectReasons.join(" · ")}
                        </p>
                      )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* GIÁO ÁN GDPT 2018 */}
        {draftLessonPlan && (
          <div className="mt-5 space-y-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <label
                  htmlFor="lp-title"
                  className="mb-1 block text-[13px] font-semibold text-[#475569]"
                >
                  Tên bài dạy
                </label>
                <input
                  id="lp-title"
                  type="text"
                  value={draftLessonPlan.title}
                  onChange={(e) =>
                    onChangeLessonPlan({
                      ...draftLessonPlan,
                      title: e.target.value,
                    })
                  }
                  className="min-h-[44px] w-full rounded-lg border border-[#CBD4E1] px-3 py-2 font-serif text-[17px] font-semibold text-[#1B2B5B] focus:border-[#243B9A] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="lp-book"
                  className="mb-1 block text-[13px] font-semibold text-[#475569]"
                >
                  Bộ sách
                </label>
                <select
                  id="lp-book"
                  value={draftLessonPlan.bookSeries}
                  onChange={(e) =>
                    onChangeLessonPlan({
                      ...draftLessonPlan,
                      bookSeries: e.target.value as BookSeries,
                    })
                  }
                  className="min-h-[44px] w-full rounded-lg border border-[#CBD4E1] bg-white px-3 py-2 text-[15px] focus:border-[#243B9A] focus:outline-none"
                >
                  {BOOK_SERIES_OPTIONS.map((b) => (
                    <option key={b.value} value={b.value}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="lp-duration"
                  className="mb-1 block text-[13px] font-semibold text-[#475569]"
                >
                  Thời lượng (phút)
                </label>
                <input
                  id="lp-duration"
                  type="number"
                  min={15}
                  max={180}
                  value={draftLessonPlan.durationMinutes}
                  onChange={(e) =>
                    onChangeLessonPlan({
                      ...draftLessonPlan,
                      durationMinutes: Number(e.target.value) || 45,
                    })
                  }
                  className="tabular-nums min-h-[44px] w-full rounded-lg border border-[#CBD4E1] px-3 py-2 text-[15px] focus:border-[#243B9A] focus:outline-none"
                />
              </div>
            </div>

            {validationWarnings.length > 0 && (
              <div
                role="status"
                className="no-print rounded-lg border-l-4 border-[#F6D54A] bg-[#F6D54A]/20 p-3.5 text-[13px] text-[#1B2B5B]"
              >
                <p className="font-bold">Lưu ý kiểm tra giáo án:</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  {validationWarnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="space-y-3 rounded-lg border border-[#DCE2EC] bg-[#F4F6F9]/50 p-4 font-serif">
              <h3 className="text-[17px] font-bold text-[#1B2B5B]">
                I. Mục tiêu ({draftLessonPlan.subject} · {draftLessonPlan.grade})
              </h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3 text-[15px]">
                <div className="rounded-lg border border-[#DCE2EC] bg-white p-3">
                  <p className="font-sans text-[13px] font-bold text-[#243B9A]">
                    1. Kiến thức
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#1B2B5B]">
                    {draftLessonPlan.objectives.knowledge.map((k, i) => (
                      <li key={i}>
                        <MathText text={k} />
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-lg border border-[#DCE2EC] bg-white p-3">
                  <p className="font-sans text-[13px] font-bold text-[#17352E]">
                    2. Năng lực
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#1B2B5B]">
                    {draftLessonPlan.objectives.competencies.map((c, i) => (
                      <li key={i}>
                        <MathText text={c} />
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-lg border border-[#DCE2EC] bg-white p-3">
                  <p className="font-sans text-[13px] font-bold text-[#C62F2F]">
                    3. Phẩm chất
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#1B2B5B]">
                    {draftLessonPlan.objectives.qualities.map((q, i) => (
                      <li key={i}>
                        <MathText text={q} />
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-[#DCE2EC] bg-[#F4F6F9]/50 p-4 font-serif">
              <h3 className="text-[17px] font-bold text-[#1B2B5B]">
                II. Thiết bị dạy học và học liệu
              </h3>
              <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2 text-[15px]">
                <div className="rounded-lg border border-[#DCE2EC] bg-white p-3">
                  <p className="font-sans text-[13px] font-bold text-[#1B2B5B]">
                    Giáo viên
                  </p>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-[#1B2B5B]">
                    {draftLessonPlan.preparation.teacher.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-lg border border-[#DCE2EC] bg-white p-3">
                  <p className="font-sans text-[13px] font-bold text-[#1B2B5B]">
                    Học sinh
                  </p>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-[#1B2B5B]">
                    {draftLessonPlan.preparation.student.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="space-y-3 font-serif">
              <h3 className="text-[17px] font-bold text-[#1B2B5B]">
                III. Tiến trình dạy học (4 hoạt động)
              </h3>
              {draftLessonPlan.activities.map((act, idx) => {
                const isSuspectStep = suspectLessonSteps.includes(act.stepName);
                return (
                  <div
                    key={`${act.stepName}-${idx}`}
                    className={`rounded-lg border p-4 text-[15px] ${
                      isSuspectStep
                        ? "border-[#F6D54A] border-l-4 bg-[#F6D54A]/15"
                        : "border-[#DCE2EC] bg-white"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[17px] font-bold text-[#1B2B5B]">
                        {act.title}
                      </span>
                      <div className="flex items-center gap-2 font-sans">
                        <span className="rounded-lg bg-[#243B9A]/10 px-2.5 py-0.5 text-[13px] font-semibold text-[#243B9A]">
                          {LESSON_STEP_LABELS[act.stepName] || act.stepName}
                        </span>
                        <span className="tabular-nums rounded-lg bg-[#F4F6F9] px-2.5 py-0.5 text-[13px] font-semibold text-[#1B2B5B]">
                          {act.durationMinutes} phút
                        </span>
                      </div>
                    </div>
                    <p className="mt-2 text-[#1B2B5B]">
                      <strong>Mục tiêu:</strong>{" "}
                      <MathText text={act.objective} />
                    </p>
                    <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div className="rounded-lg border border-[#DCE2EC] bg-[#F4F6F9]/40 p-3">
                        <p className="font-sans text-[13px] font-bold text-[#1B2B5B]">
                          Hoạt động của GV
                        </p>
                        <p className="mt-1 leading-relaxed text-[#1B2B5B]">
                          <MathText text={act.teacherActions} />
                        </p>
                      </div>
                      <div className="rounded-lg border border-[#DCE2EC] bg-[#F4F6F9]/40 p-3">
                        <p className="font-sans text-[13px] font-bold text-[#1B2B5B]">
                          Hoạt động của HS
                        </p>
                        <p className="mt-1 leading-relaxed text-[#1B2B5B]">
                          <MathText text={act.studentActions} />
                        </p>
                      </div>
                    </div>
                    <p className="mt-2 rounded-lg bg-[#17352E]/8 px-3 py-2 text-[13px] font-medium text-[#17352E]">
                      <strong>Sản phẩm dự kiến:</strong>{" "}
                      <MathText text={act.expectedProduct} />
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="rounded-lg border border-[#DCE2EC] bg-[#F4F6F9]/50 p-4">
              <h3 className="font-serif text-[17px] font-bold text-[#1B2B5B]">
                IV. Đánh giá và hướng dẫn về nhà
              </h3>
              <textarea
                rows={3}
                aria-label="Đánh giá và hướng dẫn về nhà"
                value={draftLessonPlan.assessmentAndHomework}
                onChange={(e) =>
                  onChangeLessonPlan({
                    ...draftLessonPlan,
                    assessmentAndHomework: e.target.value,
                  })
                }
                className="mt-2 w-full rounded-lg border border-[#CBD4E1] bg-white p-2.5 font-serif text-[15px] text-[#1B2B5B] focus:border-[#243B9A] focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* ĐỀ THI (từ AI hoặc Từ câu hỏi có sẵn) */}
        {!draftWorksheet && !draftLessonPlan && draftQuestions.length > 0 && (
          <div className="mt-5 space-y-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="draft-title"
                  className="mb-1 block text-[13px] font-semibold text-[#475569]"
                >
                  Tên đề thi
                </label>
                <input
                  id="draft-title"
                  type="text"
                  value={draftTitle}
                  onChange={(e) => onChangeDraftTitle(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-[#CBD4E1] px-3 py-2 font-serif text-[17px] font-semibold text-[#1B2B5B] focus:border-[#243B9A] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="draft-duration"
                  className="mb-1 block text-[13px] font-semibold text-[#475569]"
                >
                  Thời lượng (phút)
                </label>
                <input
                  id="draft-duration"
                  type="number"
                  min={5}
                  max={180}
                  value={draftDuration}
                  onChange={(e) =>
                    onChangeDraftDuration(Number(e.target.value))
                  }
                  className="tabular-nums min-h-[44px] w-full rounded-lg border border-[#CBD4E1] px-3 py-2 text-[15px] focus:border-[#243B9A] focus:outline-none"
                />
              </div>
            </div>

            {validationWarnings.length > 0 && (
              <div
                role="status"
                className="no-print rounded-lg border-l-4 border-[#F6D54A] bg-[#F6D54A]/20 p-3.5 text-[13px] text-[#1B2B5B]"
              >
                <p className="font-bold">Lưu ý kiểm tra sau khi sinh đề:</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  {validationWarnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            {draftMatrix.length > 0 && (
              <div className="overflow-x-auto rounded-lg border border-[#DCE2EC]">
                <table className="w-full text-left text-[13px]">
                  <thead className="bg-[#F4F6F9] text-[#475569]">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Chủ đề (Ma trận)</th>
                      <th className="px-2 py-2 text-center font-semibold">
                        Nhận biết
                      </th>
                      <th className="px-2 py-2 text-center font-semibold">
                        Thông hiểu
                      </th>
                      <th className="px-2 py-2 text-center font-semibold">
                        Vận dụng
                      </th>
                      <th className="px-2 py-2 text-center font-semibold">
                        VD cao
                      </th>
                      <th className="px-3 py-2 text-right font-semibold">
                        Điểm
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCE2EC] tabular-nums">
                    {draftMatrix.map((row, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-2 font-medium text-[#1B2B5B]">
                          {row.topic}
                        </td>
                        <td className="px-2 py-2 text-center">
                          {row.nhanBietCount}
                        </td>
                        <td className="px-2 py-2 text-center">
                          {row.thongHieuCount}
                        </td>
                        <td className="px-2 py-2 text-center">
                          {row.vanDungCount}
                        </td>
                        <td className="px-2 py-2 text-center">
                          {row.vanDungCaoCount}
                        </td>
                        <td className="px-3 py-2 text-right font-bold text-[#C62F2F]">
                          {row.totalPoints}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="space-y-4">
              {draftQuestions.map((q, idx) => (
                <div
                  key={q.id}
                  className={`rounded-lg border p-4 ${
                    q.isSuspect
                      ? "border-[#F6D54A] border-l-4 bg-[#F6D54A]/15"
                      : "border-[#DCE2EC] bg-white"
                  }`}
                >
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="tabular-nums text-[13px] font-bold text-[#243B9A]">
                        Câu {idx + 1}
                      </span>
                      <span className="rounded-lg bg-[#F4F6F9] px-2.5 py-0.5 text-[13px] font-medium text-[#475569]">
                        {QUESTION_TYPE_META[q.type].label}
                      </span>
                      <span className="tabular-nums text-[13px] font-bold text-[#C62F2F]">
                        ({q.points} điểm)
                      </span>
                      {q.isSuspect && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-[#F6D54A] px-2.5 py-0.5 text-[13px] font-bold text-[#1B2B5B]">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Cần kiểm tra
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      aria-label={`Xóa câu ${idx + 1}`}
                      onClick={() =>
                        onChangeQuestions((prev) =>
                          prev.filter((item) => item.id !== q.id)
                        )
                      }
                      className="no-print inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#475569] hover:bg-[#C62F2F]/10 hover:text-[#C62F2F]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <textarea
                    rows={2}
                    aria-label={`Nội dung câu ${idx + 1}`}
                    value={q.prompt}
                    onChange={(e) =>
                      onChangeQuestions((prev) =>
                        prev.map((item) =>
                          item.id === q.id
                            ? { ...item, prompt: e.target.value }
                            : item
                        )
                      )
                    }
                    className="w-full rounded-lg border border-[#CBD4E1] bg-white p-2.5 font-serif text-[15px] text-[#1B2B5B] focus:border-[#243B9A] focus:outline-none"
                  />

                  {hasMathSyntax(q.prompt) && (
                    <div className="mt-2 rounded-lg border border-[#DCE2EC] bg-[#F4F6F9]/50 px-3 py-2 font-serif text-[15px]">
                      <MathText text={q.prompt} />
                    </div>
                  )}

                  {q.options && q.options.length > 0 && (
                    <ul className="mt-2.5 grid grid-cols-1 gap-1.5 font-serif text-[15px] text-[#1B2B5B] sm:grid-cols-2">
                      {q.options.map((o, oIdx) => (
                        <li
                          key={o.id}
                          className={`rounded-lg border px-3 py-1.5 ${
                            o.id === q.correctOptionId
                              ? "border-[#17352E]/30 bg-[#17352E]/8 font-semibold text-[#17352E]"
                              : "border-[#DCE2EC] bg-[#F4F6F9]/40"
                          }`}
                        >
                          {String.fromCharCode(65 + oIdx)}.{" "}
                          <MathText text={o.text} />
                        </li>
                      ))}
                    </ul>
                  )}

                  {typeof q.correctBoolean === "boolean" && (
                    <p className="mt-2 text-[13px] font-semibold text-[#17352E]">
                      Đáp án: {q.correctBoolean ? "Đúng" : "Sai"}
                    </p>
                  )}

                  {q.acceptedAnswers && q.acceptedAnswers.length > 0 && (
                    <p className="mt-2 text-[13px] font-semibold text-[#17352E]">
                      Đáp án ngắn:{" "}
                      <MathText text={q.acceptedAnswers.join(" | ")} />
                    </p>
                  )}

                  {typeof q.correctNumber === "number" && (
                    <p className="mt-2 text-[13px] font-semibold text-[#17352E]">
                      Đáp án số: {q.correctNumber}
                    </p>
                  )}

                  <p className="mt-2 text-[13px] text-[#475569]">
                    <strong>Lời giải:</strong>{" "}
                    <MathText text={q.explanation} />
                  </p>
                  {q.isSuspect &&
                    q.suspectReasons &&
                    q.suspectReasons.length > 0 && (
                      <p className="mt-2 rounded-lg border border-[#F6D54A] bg-[#F6D54A]/30 px-3 py-1.5 text-[13px] font-medium text-[#1B2B5B]">
                        Ghi chú kiểm tra: {q.suspectReasons.join(" · ")}
                      </p>
                    )}
                </div>
              ))}
            </div>
          </div>
        )}
      </article>
    </div>
  );
}
