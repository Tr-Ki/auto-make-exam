"use client";

import React from "react";
import { Loader2, Sparkles } from "lucide-react";
import {
  BOOK_SERIES_OPTIONS,
  STEP_A_QUESTION_GROUPS,
} from "@/components/studio/constants";
import { BookSeries, GenerationSpec } from "@/lib/schemas/documents";
import { QuestionType } from "@/types/exam";

interface SpecEditorCardProps {
  spec: GenerationSpec;
  onChangeSpec: (next: GenerationSpec) => void;
  onChangeBookSeries: (val: BookSeries) => void;
  onToggleQuestionType: (qType: QuestionType) => void;
  loadingStep: "spec" | "exam" | "worksheet" | "lesson_plan" | null;
  onGenerateFromSpec: () => void;
}

export function SpecEditorCard({
  spec,
  onChangeSpec,
  onChangeBookSeries,
  onToggleQuestionType,
  loadingStep,
  onGenerateFromSpec,
}: SpecEditorCardProps) {
  const isBusy = loadingStep !== null;
  const totalMix =
    spec.difficultyMix.nhanBietPct +
    spec.difficultyMix.thongHieuPct +
    spec.difficultyMix.vanDungPct +
    spec.difficultyMix.vanDungCaoPct;

  return (
    <section
      aria-label="Đặc tả tài liệu"
      className="rounded-2xl border border-[#243B9A]/30 bg-white p-5 sm:p-6"
    >
      <div className="flex items-center justify-between border-b border-[#DCE2EC] pb-3">
        <h2 className="text-[17px] font-bold text-[#1B2B5B]">
          2. Đặc tả{" "}
          {spec.documentType === "worksheet"
            ? "Phiếu bài tập"
            : spec.documentType === "lesson_plan"
            ? "Giáo án GDPT 2018"
            : "đề thi"}
        </h2>
        <span className="rounded-lg bg-[#243B9A]/10 px-2.5 py-1 text-[13px] font-semibold text-[#243B9A]">
          Chỉnh nhanh
        </span>
      </div>

      <div className="mt-4 space-y-4 text-[15px]">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="spec-subject"
              className="mb-1 block text-[13px] font-semibold text-[#1B2B5B]"
            >
              Môn học
            </label>
            <input
              id="spec-subject"
              type="text"
              value={spec.subject}
              onChange={(e) => onChangeSpec({ ...spec, subject: e.target.value })}
              className="min-h-[44px] w-full rounded-lg border border-[#CBD4E1] px-3 py-2 text-[15px] focus:border-[#243B9A] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="spec-grade"
              className="mb-1 block text-[13px] font-semibold text-[#1B2B5B]"
            >
              Khối / Lớp
            </label>
            <input
              id="spec-grade"
              type="text"
              value={spec.grade}
              onChange={(e) => onChangeSpec({ ...spec, grade: e.target.value })}
              className="min-h-[44px] w-full rounded-lg border border-[#CBD4E1] px-3 py-2 text-[15px] focus:border-[#243B9A] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="spec-topic"
            className="mb-1 block text-[13px] font-semibold text-[#1B2B5B]"
          >
            {spec.documentType === "worksheet"
              ? "Kỹ năng / Chủ đề trọng tâm"
              : spec.documentType === "lesson_plan"
              ? "Tên bài học / Chủ đề"
              : "Chủ đề / Bài học"}
          </label>
          <input
            id="spec-topic"
            type="text"
            value={spec.topic}
            onChange={(e) => onChangeSpec({ ...spec, topic: e.target.value })}
            className="min-h-[44px] w-full rounded-lg border border-[#CBD4E1] px-3 py-2 text-[15px] focus:border-[#243B9A] focus:outline-none"
          />
        </div>

        {spec.documentType === "lesson_plan" ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="spec-book-series"
                className="mb-1 block text-[13px] font-semibold text-[#1B2B5B]"
              >
                Bộ sách giáo khoa
              </label>
              <select
                id="spec-book-series"
                value={spec.bookSeries || "ket_noi_tri_thuc"}
                onChange={(e) => {
                  const val = e.target.value as BookSeries;
                  onChangeBookSeries(val);
                  onChangeSpec({ ...spec, bookSeries: val });
                }}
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
                htmlFor="spec-duration"
                className="mb-1 block text-[13px] font-semibold text-[#1B2B5B]"
              >
                Thời lượng (phút)
              </label>
              <input
                id="spec-duration"
                type="number"
                min={15}
                max={180}
                value={spec.durationMinutes}
                onChange={(e) =>
                  onChangeSpec({
                    ...spec,
                    durationMinutes: Number(e.target.value) || 45,
                  })
                }
                className="tabular-nums min-h-[44px] w-full rounded-lg border border-[#CBD4E1] px-3 py-2 text-[15px] focus:border-[#243B9A] focus:outline-none"
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="spec-duration"
                className="mb-1 block text-[13px] font-semibold text-[#1B2B5B]"
              >
                Thời lượng (phút)
              </label>
              <input
                id="spec-duration"
                type="number"
                min={5}
                max={180}
                value={spec.durationMinutes}
                onChange={(e) =>
                  onChangeSpec({
                    ...spec,
                    durationMinutes: Number(e.target.value),
                  })
                }
                className="tabular-nums min-h-[44px] w-full rounded-lg border border-[#CBD4E1] px-3 py-2 text-[15px] focus:border-[#243B9A] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="spec-qcount"
                className="mb-1 block text-[13px] font-semibold text-[#1B2B5B]"
              >
                {spec.documentType === "worksheet"
                  ? "Số bài tập (tối đa 25)"
                  : "Số câu (tối đa 30)"}
              </label>
              <input
                id="spec-qcount"
                type="number"
                min={1}
                max={spec.documentType === "worksheet" ? 25 : 30}
                value={spec.questionCount}
                onChange={(e) =>
                  onChangeSpec({
                    ...spec,
                    questionCount: Math.min(
                      spec.documentType === "worksheet" ? 25 : 30,
                      Math.max(1, Number(e.target.value) || 1)
                    ),
                  })
                }
                className="tabular-nums min-h-[44px] w-full rounded-lg border border-[#CBD4E1] px-3 py-2 text-[15px] focus:border-[#243B9A] focus:outline-none"
              />
            </div>
          </div>
        )}

        {spec.documentType === "exam" && (
          <>
            <div>
              <p className="mb-2 text-[13px] font-semibold text-[#1B2B5B]">
                Tỷ lệ 4 mức độ (%) — Tổng:{" "}
                <span
                  className={`tabular-nums font-bold ${
                    totalMix === 100 ? "text-[#17352E]" : "text-[#C62F2F]"
                  }`}
                >
                  {totalMix}%
                </span>
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(
                  [
                    { key: "nhanBietPct", label: "Nhận biết" },
                    { key: "thongHieuPct", label: "Thông hiểu" },
                    { key: "vanDungPct", label: "Vận dụng" },
                    { key: "vanDungCaoPct", label: "Vận dụng cao" },
                  ] as const
                ).map((lvl) => (
                  <div key={lvl.key}>
                    <label
                      htmlFor={`mix-${lvl.key}`}
                      className="mb-1 block truncate text-[13px] text-[#475569]"
                    >
                      {lvl.label}
                    </label>
                    <input
                      id={`mix-${lvl.key}`}
                      type="number"
                      min={0}
                      max={100}
                      value={spec.difficultyMix[lvl.key]}
                      onChange={(e) =>
                        onChangeSpec({
                          ...spec,
                          difficultyMix: {
                            ...spec.difficultyMix,
                            [lvl.key]: Number(e.target.value) || 0,
                          },
                        })
                      }
                      className="tabular-nums min-h-[44px] w-full rounded-lg border border-[#CBD4E1] px-2.5 py-2 text-[15px] focus:border-[#243B9A] focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-[13px] font-semibold text-[#1B2B5B]">
                Dạng câu hỏi
              </p>
              <div className="flex flex-wrap gap-2">
                {STEP_A_QUESTION_GROUPS.map((grp) => {
                  const active = spec.questionTypes.includes(grp.id);
                  return (
                    <button
                      key={grp.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onToggleQuestionType(grp.id)}
                      className={`touch-press inline-flex min-h-[44px] items-center rounded-lg border px-3.5 py-2 text-[13px] font-semibold ${
                        active
                          ? "border-[#17352E] bg-[#17352E] text-white"
                          : "border-[#DCE2EC] bg-[#F4F6F9] text-[#1B2B5B] hover:border-[#94A3B8]"
                      }`}
                    >
                      {grp.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        <button
          type="button"
          disabled={isBusy}
          onClick={onGenerateFromSpec}
          className="touch-press inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#17352E] px-5 py-3 text-[15px] font-semibold text-white hover:bg-[#1B2B5B] disabled:opacity-50"
        >
          {isBusy && loadingStep !== "spec" ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Đang sinh tài liệu theo Spec...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Xác nhận & Sinh{" "}
              {spec.documentType === "worksheet"
                ? "Phiếu bài tập"
                : spec.documentType === "lesson_plan"
                ? "Giáo án GDPT 2018"
                : "Đề thi"}
            </>
          )}
        </button>
      </div>
    </section>
  );
}
