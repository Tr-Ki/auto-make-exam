"use client";

import React from "react";
import { Check, Loader2 } from "lucide-react";

interface StudioSkeletonProps {
  step: "spec" | "exam" | "worksheet" | "lesson_plan";
}

const STAGES: Array<{ id: number; label: string }> = [
  { id: 1, label: "Phân tích đặc tả" },
  { id: 2, label: "Soạn câu hỏi & nội dung" },
  { id: 3, label: "Kiểm định cấu trúc & đáp án" },
];

export function StudioSkeleton({ step }: StudioSkeletonProps) {
  const activeStage = step === "spec" ? 1 : 2;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Đang tạo tài liệu trên tờ giấy A4"
      className="paper-sheet-shadow rounded-2xl border border-[#DCE2EC] bg-white p-5 sm:p-8"
    >
      {/* Tiến trình 3 giai đoạn */}
      <div className="border-b border-[#DCE2EC] pb-5">
        <div className="flex items-center gap-2 text-[14px] font-semibold text-[#243B9A]">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>
            {step === "spec"
              ? "Đang phân tích yêu cầu thành đặc tả cấu trúc..."
              : step === "worksheet"
              ? "Đang soạn phiếu bài tập phân hóa..."
              : step === "lesson_plan"
              ? "Đang soạn giáo án chuẩn GDPT 2018..."
              : "Đang soạn đề thi và kiểm tra đáp án..."}
          </span>
        </div>

        <ol className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {STAGES.map((st) => {
            const done = st.id < activeStage;
            const current = st.id === activeStage;
            return (
              <li
                key={st.id}
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-[13px] font-medium ${
                  done
                    ? "border-[#17352E]/30 bg-[#17352E]/10 text-[#17352E]"
                    : current
                    ? "border-[#243B9A]/40 bg-[#243B9A]/8 text-[#243B9A]"
                    : "border-[#DCE2EC] bg-[#F4F6F9]/60 text-[#64748B]"
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums ${
                    done
                      ? "bg-[#17352E] text-white"
                      : current
                      ? "bg-[#243B9A] text-white"
                      : "bg-[#DCE2EC] text-[#475569]"
                  }`}
                >
                  {done ? <Check className="h-3 w-3" /> : st.id}
                </span>
                <span>{st.label}</span>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Skeleton tờ A4 giữ chiều cao chống CLS */}
      <div className="mt-6 space-y-5" aria-hidden="true">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="skeleton-pulse h-11 rounded-lg bg-[#F4F6F9] sm:col-span-2" />
          <div className="skeleton-pulse h-11 rounded-lg bg-[#F4F6F9]" />
        </div>

        <div className="skeleton-pulse h-24 rounded-lg bg-[#F4F6F9]" />

        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="space-y-2.5 rounded-lg border border-[#DCE2EC] p-4"
          >
            <div className="flex items-center gap-2">
              <div className="skeleton-pulse h-5 w-16 rounded-lg bg-[#F4F6F9]" />
              <div className="skeleton-pulse h-5 w-28 rounded-lg bg-[#F4F6F9]" />
            </div>
            <div className="skeleton-pulse h-4 w-full rounded bg-[#F4F6F9]" />
            <div className="skeleton-pulse h-4 w-4/5 rounded bg-[#F4F6F9]" />
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div className="skeleton-pulse h-8 rounded-lg bg-[#F4F6F9]" />
              <div className="skeleton-pulse h-8 rounded-lg bg-[#F4F6F9]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
