"use client";

import React from "react";
import { AlertCircle, Loader2, SlidersHorizontal, Zap } from "lucide-react";
import {
  BOOK_SERIES_OPTIONS,
  SAMPLE_PROMPTS_BY_TYPE,
} from "@/components/studio/constants";
import { AbilityGroup, BookSeries, DocumentType } from "@/lib/schemas/documents";

interface PromptComposerProps {
  selectedDocType: DocumentType;
  selectedBookSeries: BookSeries;
  onChangeBookSeries: (val: BookSeries) => void;
  selectedAbilityGroup: AbilityGroup | "";
  onChangeAbilityGroup: (val: AbilityGroup | "") => void;
  prompt: string;
  onChangePrompt: (val: string) => void;
  onPickChip: (chipPrompt: string, bookSeries?: BookSeries) => void;
  recentSubjects?: string[];
  recentGrades?: string[];
  errorMsg: string | null;
  onRetry?: () => void;
  loadingStep: "spec" | "exam" | "worksheet" | "lesson_plan" | null;
  hasSpec: boolean;
  onAnalyzeSpec: () => void;
  onGenerateNow: () => void;
}

export function PromptComposer({
  selectedDocType,
  selectedBookSeries,
  onChangeBookSeries,
  selectedAbilityGroup,
  onChangeAbilityGroup,
  prompt,
  onChangePrompt,
  onPickChip,
  recentSubjects = [],
  recentGrades = [],
  errorMsg,
  onRetry,
  loadingStep,
  hasSpec,
  onAnalyzeSpec,
  onGenerateNow,
}: PromptComposerProps) {
  const isBusy = loadingStep !== null;

  const adaptiveChips = React.useMemo(() => {
    const baseChips = SAMPLE_PROMPTS_BY_TYPE[selectedDocType];
    if (recentSubjects.length === 0) return baseChips;

    const topSubject = recentSubjects[0];
    const topGrade = recentGrades[0] || "10";
    const dynamicPrompt =
      selectedDocType === "worksheet"
        ? `Tạo phiếu bài tập ${topSubject} lớp ${topGrade}, 6 bài phân hóa cơ bản đến nâng cao kèm hướng dẫn chấm.`
        : selectedDocType === "lesson_plan"
        ? `Soạn giáo án GDPT 2018 môn ${topSubject} lớp ${topGrade} chuẩn 4 hoạt động dạy học (45 phút).`
        : `Tạo đề kiểm tra 15 phút ${topSubject} lớp ${topGrade} gồm 6 câu trắc nghiệm, đúng/sai, trả lời ngắn và tự luận.`;

    const dynamicLabel = `Gần đây: ${topSubject} ${topGrade}`;
    const alreadyExists = baseChips.some(
      (c) => c.label.toLowerCase() === dynamicLabel.toLowerCase(),
    );
    if (alreadyExists) return baseChips;

    return [
      { label: dynamicLabel, prompt: dynamicPrompt, bookSeries: undefined },
      ...baseChips,
    ];
  }, [selectedDocType, recentSubjects, recentGrades]);

  return (
    <div className="mt-5 space-y-4 border-t border-[#DCE2EC] pt-5">
      {selectedDocType === "lesson_plan" && (
        <div>
          <label
            htmlFor="book-series-select"
            className="mb-1.5 block text-[13px] font-semibold text-[#1B2B5B]"
          >
            Bộ sách giáo khoa (GDPT 2018)
          </label>
          <select
            id="book-series-select"
            value={selectedBookSeries}
            onChange={(e) => onChangeBookSeries(e.target.value as BookSeries)}
            className="min-h-[44px] w-full rounded-lg border border-[#CBD4E1] bg-white px-3 py-2 text-[15px] font-medium text-[#1B2B5B] focus:border-[#243B9A] focus:outline-none"
          >
            {BOOK_SERIES_OPTIONS.map((b) => (
              <option key={b.value} value={b.value}>
                {b.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {selectedDocType === "worksheet" && (
        <div>
          <label
            htmlFor="ability-group-select"
            className="mb-1.5 block text-[13px] font-semibold text-[#1B2B5B]"
          >
            Mức năng lực trọng tâm (tùy chọn)
          </label>
          <select
            id="ability-group-select"
            value={selectedAbilityGroup}
            onChange={(e) =>
              onChangeAbilityGroup(e.target.value as AbilityGroup | "")
            }
            className="min-h-[44px] w-full rounded-lg border border-[#CBD4E1] bg-white px-3 py-2 text-[15px] font-medium text-[#1B2B5B] focus:border-[#243B9A] focus:outline-none"
          >
            <option value="">Đa trình độ (Cơ bản + Trung bình + Nâng cao)</option>
            <option value="yeu">Nhóm Cần củng cố (Yếu)</option>
            <option value="trung_binh">Nhóm Trung bình</option>
            <option value="kha">Nhóm Khá</option>
            <option value="gioi">Nhóm Nâng cao (Giỏi)</option>
          </select>
        </div>
      )}

      <div>
        <div className="flex items-baseline justify-between gap-2">
          <label
            htmlFor="ai-prompt-input"
            className="text-[15px] font-semibold text-[#1B2B5B]"
          >
            1. Mô tả{" "}
            {selectedDocType === "worksheet"
              ? "phiếu bài tập"
              : selectedDocType === "lesson_plan"
              ? "giáo án GDPT 2018"
              : "đề thi"}{" "}
            cần tạo
          </label>
          <span className="tabular-nums text-[13px] text-[#475569]">
            {prompt.length}/1500
          </span>
        </div>

        <textarea
          id="ai-prompt-input"
          rows={4}
          maxLength={1500}
          value={prompt}
          onChange={(e) => onChangePrompt(e.target.value)}
          placeholder={
            selectedDocType === "worksheet"
              ? "Ví dụ: Tạo phiếu bài tập Toán 10 kỹ năng giải bất phương trình bậc hai, 6 bài phân hóa cơ bản đến nâng cao..."
              : selectedDocType === "lesson_plan"
              ? "Ví dụ: Soạn giáo án GDPT 2018 môn Ngữ văn lớp 6 bộ sách Chân trời sáng tạo, bài Thánh Gióng, 45 phút..."
              : "Ví dụ: Tạo đề kiểm tra 15 phút Toán 10 về Hàm số bậc hai, 6 câu gồm trắc nghiệm, đúng/sai, trả lời ngắn và tự luận..."
          }
          className="mt-2 w-full rounded-lg border border-[#CBD4E1] bg-[#F4F6F9]/70 p-3 text-[15px] leading-relaxed text-[#1B2B5B] placeholder:text-[#64748B] focus:border-[#243B9A] focus:bg-white focus:outline-none"
        />
      </div>

      <div>
        <p className="mb-2 text-[13px] font-semibold text-[#475569]">
          Gợi ý mẫu:
        </p>
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
          {adaptiveChips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => onPickChip(chip.prompt, chip.bookSeries)}
              className="touch-press inline-flex min-h-[44px] shrink-0 items-center rounded-lg border border-[#DCE2EC] bg-[#F4F6F9] px-3 py-2 text-[13px] font-medium text-[#1B2B5B] hover:border-[#243B9A] hover:bg-white hover:text-[#243B9A]"
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          aria-live="assertive"
          className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-[#C62F2F]/35 bg-[#C62F2F]/8 p-3 text-[13px] font-medium text-[#C62F2F]"
        >
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          {onRetry && !isBusy && (
            <button
              type="button"
              onClick={onRetry}
              className="touch-press inline-flex min-h-[44px] shrink-0 items-center rounded-lg border border-[#C62F2F]/40 bg-white px-3 py-1.5 text-[13px] font-semibold text-[#C62F2F] hover:bg-[#C62F2F]/10"
            >
              Thử lại
            </button>
          )}
        </div>
      )}

      {loadingStep !== null && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-lg border border-[#243B9A]/25 bg-[#243B9A]/5 px-3 py-2.5 text-[13px] font-medium text-[#243B9A]"
        >
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
          <span>
            {loadingStep === "spec"
              ? "Đang phân tích yêu cầu thành đặc tả..."
              : "Đang soạn tài liệu và kiểm định cấu trúc..."}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
        <button
          type="button"
          disabled={isBusy}
          onClick={onAnalyzeSpec}
          className="touch-press inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#CBD4E1] bg-white px-4 py-2.5 text-[15px] font-semibold text-[#1B2B5B] hover:bg-[#F4F6F9] disabled:opacity-50"
        >
          {loadingStep === "spec" ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Đang phân tích...
            </>
          ) : (
            <>
              <SlidersHorizontal className="h-4 w-4 text-[#243B9A]" />
              Phân tích Spec
            </>
          )}
        </button>

        <button
          type="button"
          disabled={isBusy}
          onClick={onGenerateNow}
          className="touch-press inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#243B9A] px-4 py-2.5 text-[15px] font-semibold text-white hover:bg-[#1B2B5B] disabled:opacity-50"
        >
          {isBusy && loadingStep !== "spec" && !hasSpec ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Đang sinh...
            </>
          ) : (
            <>
              <Zap className="h-4 w-4" />
              Sinh ngay
            </>
          )}
        </button>
      </div>
    </div>
  );
}
