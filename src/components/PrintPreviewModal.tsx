"use client";

import React, { useEffect, useState } from "react";
import { Download, Printer, X } from "lucide-react";
import { MathText } from "@/components/MathText";
import {
  DocxExportOptions,
  ExportExamInput,
  ExportWorksheetInput,
} from "@/lib/export/docx-exporter";
import { BookSeries, Phase2LessonPlanOutput } from "@/lib/schemas/documents";
import { Question } from "@/types/exam";

export type PrintPreviewDocument =
  | { kind: "exam"; data: ExportExamInput }
  | { kind: "worksheet"; data: ExportWorksheetInput }
  | { kind: "lesson_plan"; data: Phase2LessonPlanOutput };

interface PrintPreviewModalProps {
  document: PrintPreviewDocument;
  exporting?: boolean;
  onClose: () => void;
  onExportDocx: (options: DocxExportOptions) => void;
}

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

function renderExamAnswerKeyText(q: Question): string {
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
  return "(Theo hướng dẫn chấm của giáo viên)";
}

export function PrintPreviewModal({
  document,
  exporting = false,
  onClose,
  onExportDocx,
}: PrintPreviewModalProps) {
  const [includeAnswers, setIncludeAnswers] = useState(true);
  const [includeExplanations, setIncludeExplanations] = useState(true);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const supportsAnswerToggle =
    document.kind === "exam" || document.kind === "worksheet";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Xem trước bản in A4"
      className="a4-print-modal-backdrop fixed inset-0 z-50 flex flex-col overflow-y-auto bg-slate-900/70 p-3 sm:p-6"
    >
      {/* Top Action Toolbar (hidden when printing) */}
      <div className="no-print mx-auto mb-4 flex w-full max-w-[210mm] flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCE2EC] bg-white px-4 py-3 shadow-md">
        <div className="flex flex-wrap items-center gap-4">
          <span className="text-[15px] font-bold text-[#1B2B5B]">
            Xem trước bản in A4
          </span>
          {supportsAnswerToggle && (
            <div className="flex flex-wrap items-center gap-3 text-[13px] font-medium text-[#1B2B5B]">
              <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={includeAnswers}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setIncludeAnswers(checked);
                    if (!checked) setIncludeExplanations(false);
                  }}
                  className="h-5 w-5 rounded border-[#CBD4E1] text-[#243B9A]"
                />
                <span>Kèm đáp án</span>
              </label>

              <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={includeExplanations}
                  disabled={!includeAnswers}
                  onChange={(e) => setIncludeExplanations(e.target.checked)}
                  className="h-5 w-5 rounded border-[#CBD4E1] text-[#243B9A] disabled:opacity-40"
                />
                <span className={!includeAnswers ? "text-[#94A3B8]" : ""}>
                  Kèm lời giải chi tiết
                </span>
              </label>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={exporting}
            onClick={() =>
              onExportDocx({ includeAnswers, includeExplanations })
            }
            className="touch-press inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#CBD4E1] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#1B2B5B] hover:bg-[#F4F6F9] disabled:opacity-50"
          >
            <Download className="h-4 w-4 text-[#243B9A]" />
            {exporting ? "Đang xuất Word..." : "Tải Word (.docx)"}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="touch-press inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#243B9A] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#1B2B5B]"
          >
            <Printer className="h-4 w-4" />
            In A4 / Lưu PDF
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng xem trước"
            className="touch-press inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-lg border border-[#DCE2EC] px-3 py-2 text-[13px] font-semibold text-[#475569] hover:bg-[#F4F6F9]"
          >
            <X className="h-4 w-4" />
            <span className="hidden sm:inline">Đóng</span>
          </button>
        </div>
      </div>

      {/* A4 Sheet */}
      <article className="a4-print-sheet mx-auto w-full min-w-0 max-w-[210mm] rounded-xl border border-slate-200 bg-white p-3.5 text-slate-900 shadow-xl sm:p-10">
        {document.kind === "exam" && (
          <div className="space-y-4">
            {/* Vietnamese Exam Header */}
            <div className="print-avoid-break grid grid-cols-1 gap-4 border-b border-slate-400 pb-4 text-center sm:grid-cols-2">
              <div className="space-y-0.5 text-xs sm:text-sm">
                <p className="font-bold uppercase">SỞ GIÁO DỤC VÀ ĐÀO TẠO</p>
                <p className="text-slate-700">TRƯỜNG ........................................</p>
                <p className="font-bold uppercase">ĐỀ KIỂM TRA CHÍNH THỨC</p>
              </div>
              <div className="space-y-0.5 text-xs sm:text-sm">
                <p className="font-bold uppercase">{document.data.title}</p>
                <p className="font-semibold">
                  Môn: {document.data.subject} · {document.data.grade}
                </p>
                <p className="italic text-slate-700">
                  Thời gian làm bài: {document.data.durationMinutes} phút
                </p>
              </div>
            </div>

            <p className="print-avoid-break border-b border-dashed border-slate-300 pb-3 text-xs sm:text-sm">
              Họ và tên: .........................................................{" "}
              <span className="inline-block sm:ml-4">
                Lớp: ...............
              </span>{" "}
              <span className="inline-block sm:ml-4">
                Điểm: .............
              </span>
            </p>

            {/* Optional Matrix */}
            {document.data.matrix && document.data.matrix.length > 0 && (
              <div className="print-avoid-break overflow-x-auto">
                <h2 className="print-heading mb-2 text-xs font-bold uppercase tracking-wide text-slate-800">
                  Ma trận đặc tả
                </h2>
                <table className="w-full border-collapse border border-slate-400 text-[11px] sm:text-xs">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-400 px-2 py-1 text-left">
                        Chủ đề
                      </th>
                      <th className="border border-slate-400 px-2 py-1 text-center">
                        Nhận biết
                      </th>
                      <th className="border border-slate-400 px-2 py-1 text-center">
                        Thông hiểu
                      </th>
                      <th className="border border-slate-400 px-2 py-1 text-center">
                        Vận dụng
                      </th>
                      <th className="border border-slate-400 px-2 py-1 text-center">
                        VD cao
                      </th>
                      <th className="border border-slate-400 px-2 py-1 text-right">
                        Điểm
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {document.data.matrix.map((row, idx) => (
                      <tr key={idx}>
                        <td className="border border-slate-400 px-2 py-1">
                          {row.topic}
                        </td>
                        <td className="border border-slate-400 px-2 py-1 text-center">
                          {row.nhanBietCount}
                        </td>
                        <td className="border border-slate-400 px-2 py-1 text-center">
                          {row.thongHieuCount}
                        </td>
                        <td className="border border-slate-400 px-2 py-1 text-center">
                          {row.vanDungCount}
                        </td>
                        <td className="border border-slate-400 px-2 py-1 text-center">
                          {row.vanDungCaoCount}
                        </td>
                        <td className="border border-slate-400 px-2 py-1 text-right">
                          {row.totalPoints}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Questions */}
            <div className="space-y-3 pt-1">
              <h2 className="print-heading text-sm font-bold uppercase">
                I. Phần câu hỏi
              </h2>
              {document.data.questions.map((q, idx) => (
                <div key={q.id} className="print-avoid-break space-y-1.5 text-sm">
                  <p className="leading-relaxed">
                    <strong className="mr-1.5">
                      Câu {idx + 1} ({q.points} điểm):
                    </strong>
                    <MathText text={q.prompt} />
                  </p>
                  {q.passage && (
                    <p className="border-l-2 border-slate-300 pl-3 text-xs italic text-slate-700">
                      <MathText text={q.passage} />
                    </p>
                  )}
                  {q.options && q.options.length > 0 && (
                    <div className="grid grid-cols-1 gap-1 pl-4 text-sm sm:grid-cols-2">
                      {q.options.map((opt, oIdx) => (
                        <div key={opt.id}>
                          <strong className="mr-1">
                            {opt.id || String.fromCharCode(65 + oIdx)}.
                          </strong>
                          <MathText text={opt.text} />
                        </div>
                      ))}
                    </div>
                  )}
                  {q.statements && q.statements.length > 0 && (
                    <div className="space-y-0.5 pl-4 text-sm">
                      {q.statements.map((st, sIdx) => (
                        <div key={st.id}>
                          <span className="mr-1 font-medium">
                            {String.fromCharCode(97 + sIdx)})
                          </span>
                          <MathText text={st.text} />
                        </div>
                      ))}
                    </div>
                  )}
                  {q.type === "essay" && (
                    <div className="space-y-2 pt-2 text-xs text-slate-400">
                      <div className="border-b border-dotted border-slate-400" />
                      <div className="border-b border-dotted border-slate-400" />
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Answer Key on New Page */}
            {includeAnswers && document.data.questions.length > 0 && (
              <div className="print-page-break space-y-2.5 border-t border-slate-300 pt-4">
                <h2 className="print-heading text-sm font-bold uppercase">
                  II. Đáp án & Hướng dẫn chấm
                </h2>
                {document.data.questions.map((q, idx) => (
                  <div
                    key={`ans-${q.id}`}
                    className="print-avoid-break rounded border border-slate-200 p-2.5 text-xs sm:text-sm"
                  >
                    <p>
                      <strong>
                        Câu {idx + 1} ({q.points} điểm):
                      </strong>{" "}
                      <MathText text={renderExamAnswerKeyText(q)} />
                    </p>
                    {includeExplanations && q.explanation && (
                      <p className="mt-1 text-slate-700">
                        <strong>Lời giải: </strong>
                        <MathText text={q.explanation} />
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {document.kind === "worksheet" && (
          <div className="space-y-4">
            <div className="print-avoid-break border-b border-slate-400 pb-3 text-center">
              <h1 className="text-base font-bold uppercase sm:text-lg">
                {document.data.title}
              </h1>
              <p className="mt-1 text-xs italic text-slate-700 sm:text-sm">
                Môn: {document.data.subject} · {document.data.grade} · Kỹ năng:{" "}
                {document.data.targetSkill}
              </p>
            </div>

            <p className="print-avoid-break border-b border-dashed border-slate-300 pb-3 text-xs sm:text-sm">
              Họ và tên: .........................................................{" "}
              <span className="inline-block sm:ml-4">
                Lớp: ...............
              </span>
            </p>

            <div className="print-avoid-break">
              <h2 className="print-heading text-sm font-bold uppercase">
                I. Mục tiêu cần đạt
              </h2>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm">
                {document.data.objectives.map((obj, idx) => (
                  <li key={idx}>
                    <MathText text={obj} />
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <h2 className="print-heading text-sm font-bold uppercase">
                II. Bài tập phân hóa
              </h2>
              {document.data.exercises.map((ex, idx) => (
                <div
                  key={ex.id}
                  className="print-avoid-break space-y-1.5 text-sm"
                >
                  <p className="leading-relaxed">
                    <strong className="mr-1.5">
                      Bài {idx + 1} [
                      {WORKSHEET_LEVEL_LABELS[ex.level] || ex.level}]:
                    </strong>
                    <MathText text={ex.prompt} />
                  </p>
                  {ex.options && ex.options.length > 0 && (
                    <div className="grid grid-cols-1 gap-1 pl-4 sm:grid-cols-2">
                      {ex.options.map((opt) => (
                        <div key={opt.id}>
                          <strong className="mr-1">{opt.id}.</strong>
                          <MathText text={opt.text} />
                        </div>
                      ))}
                    </div>
                  )}
                  {ex.hint && (
                    <p className="pl-4 text-xs italic text-slate-700">
                      <strong>Gợi ý: </strong>
                      <MathText text={ex.hint} />
                    </p>
                  )}
                </div>
              ))}
            </div>

            {includeAnswers && document.data.exercises.length > 0 && (
              <div className="print-page-break space-y-2.5 border-t border-slate-300 pt-4">
                <h2 className="print-heading text-sm font-bold uppercase">
                  III. Đáp án & Hướng dẫn giải
                </h2>
                {document.data.exercises.map((ex, idx) => (
                  <div
                    key={`ws-ans-${ex.id}`}
                    className="print-avoid-break rounded border border-slate-200 p-2.5 text-xs sm:text-sm"
                  >
                    <p>
                      <strong>Bài {idx + 1} – Đáp án: </strong>
                      <MathText text={ex.answer} />
                    </p>
                    {includeExplanations && ex.explanation && (
                      <p className="mt-1 text-slate-700">
                        <strong>Hướng dẫn: </strong>
                        <MathText text={ex.explanation} />
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {document.kind === "lesson_plan" && (
          <div className="space-y-4">
            <div className="print-avoid-break border-b border-slate-400 pb-3 text-center">
              <p className="text-xs font-bold uppercase text-slate-600">
                KẾ HOẠCH BÀI DẠY ({document.data.curriculum})
              </p>
              <h1 className="mt-1 text-base font-bold sm:text-lg">
                {document.data.title}
              </h1>
              <p className="mt-1 text-xs italic text-slate-700 sm:text-sm">
                Môn: {document.data.subject} · {document.data.grade} · Bộ sách:{" "}
                {BOOK_SERIES_LABELS[document.data.bookSeries]} · Thời lượng:{" "}
                {document.data.durationMinutes} phút
              </p>
            </div>

            <div className="print-avoid-break space-y-2 text-sm">
              <h2 className="print-heading text-sm font-bold uppercase">
                I. Mục tiêu
              </h2>
              <div>
                <p className="font-semibold">1. Kiến thức:</p>
                <ul className="list-disc pl-5">
                  {document.data.objectives.knowledge.map((k, i) => (
                    <li key={i}>
                      <MathText text={k} />
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-semibold">2. Năng lực:</p>
                <ul className="list-disc pl-5">
                  {document.data.objectives.competencies.map((c, i) => (
                    <li key={i}>
                      <MathText text={c} />
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-semibold">3. Phẩm chất:</p>
                <ul className="list-disc pl-5">
                  {document.data.objectives.qualities.map((q, i) => (
                    <li key={i}>
                      <MathText text={q} />
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="print-avoid-break space-y-1.5 text-sm">
              <h2 className="print-heading text-sm font-bold uppercase">
                II. Thiết bị dạy học và học liệu
              </h2>
              <p className="font-semibold">1. Giáo viên:</p>
              <ul className="list-disc pl-5">
                {document.data.preparation.teacher.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
              <p className="font-semibold">2. Học sinh:</p>
              <ul className="list-disc pl-5">
                {document.data.preparation.student.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-3 text-sm">
              <h2 className="print-heading text-sm font-bold uppercase">
                III. Tiến trình dạy học (Công văn 5512)
              </h2>
              {document.data.activities.map((act, idx) => (
                <div
                  key={`${act.stepName}-${idx}`}
                  className="print-avoid-break space-y-2"
                >
                  <p className="print-heading font-bold">
                    {act.title} ({act.durationMinutes} phút)
                  </p>
                  <p className="text-xs sm:text-sm">
                    <strong>Mục tiêu: </strong>
                    <MathText text={act.objective} />
                  </p>
                  <div className="overflow-x-auto">
                  <table className="w-full border-collapse border border-slate-400 text-xs sm:text-sm">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="w-1/2 border border-slate-400 px-2.5 py-1.5 text-left">
                          Hoạt động của Giáo viên
                        </th>
                        <th className="w-1/2 border border-slate-400 px-2.5 py-1.5 text-left">
                          Hoạt động của Học sinh
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="border border-slate-400 px-2.5 py-2 align-top">
                          <MathText text={act.teacherActions} />
                        </td>
                        <td className="border border-slate-400 px-2.5 py-2 align-top">
                          <MathText text={act.studentActions} />
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  </div>
                  <p className="text-xs sm:text-sm">
                    <strong>Sản phẩm dự kiến: </strong>
                    <MathText text={act.expectedProduct} />
                  </p>
                </div>
              ))}
            </div>

            <div className="print-avoid-break space-y-1 text-sm">
              <h2 className="print-heading text-sm font-bold uppercase">
                IV. Đánh giá và hướng dẫn về nhà
              </h2>
              <p>
                <MathText text={document.data.assessmentAndHomework} />
              </p>
            </div>
          </div>
        )}
      </article>
    </div>
  );
}
