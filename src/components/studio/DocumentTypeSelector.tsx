"use client";

import React from "react";
import { DOCUMENT_TYPE_OPTIONS, StudioMode } from "@/components/studio/constants";

interface DocumentTypeSelectorProps {
  value: StudioMode;
  onChange: (mode: StudioMode) => void;
}

export function DocumentTypeSelector({
  value,
  onChange,
}: DocumentTypeSelectorProps) {
  return (
    <div role="radiogroup" aria-label="Chọn loại tài liệu">
      <p className="mb-2.5 text-[13px] font-semibold text-[#3B4A6B]">
        Chọn loại tài liệu
      </p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {DOCUMENT_TYPE_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(opt.id)}
              className={`touch-press flex min-h-[68px] flex-col justify-start rounded-lg border p-3 text-left ${
                active
                  ? "border-[#17352E] bg-[#17352E]/5 text-[#17352E]"
                  : "border-[#DCE2EC] bg-white text-[#1B2B5B] hover:border-[#94A3B8] hover:bg-[#F4F6F9]/60"
              }`}
            >
              <div className="flex items-center gap-2 text-[15px] font-semibold leading-snug">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-[#17352E]" : "text-[#475569]"
                  }`}
                />
                <span>{opt.label}</span>
              </div>
              <span className="mt-1 line-clamp-2 text-[13px] leading-snug text-[#475569]">
                {opt.desc}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
