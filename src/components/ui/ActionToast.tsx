"use client";

import React from "react";
import { AlertCircle, CheckCircle2, RotateCcw, X } from "lucide-react";

export interface ToastAction {
  label: string;
  onClick: () => void;
}

interface ActionToastProps {
  visible: boolean;
  tone?: "success" | "info" | "error";
  message: string;
  action?: ToastAction;
  undoLabel?: string;
  onUndo?: () => void;
  onDismiss: () => void;
}

export function ActionToast({
  visible,
  tone = "success",
  message,
  action,
  undoLabel = "Hoàn tác",
  onUndo,
  onDismiss,
}: ActionToastProps) {
  if (!visible) return null;

  const toneClasses =
    tone === "error"
      ? "border-[#C62F2F] bg-[#C62F2F] text-white"
      : tone === "info"
      ? "border-[#243B9A] bg-[#243B9A] text-white"
      : "border-[#17352E] bg-[#17352E] text-white";

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      aria-live={tone === "error" ? "assertive" : "polite"}
      className="no-print pointer-events-none fixed inset-x-0 bottom-[88px] z-50 flex justify-center px-4 sm:bottom-6"
    >
      <div
        className={`pointer-events-auto flex w-full max-w-lg items-center justify-between gap-3 rounded-xl border px-4 py-2.5 shadow-lg transition-transform duration-200 ${toneClasses}`}
      >
        <div className="flex min-w-0 items-center gap-2.5 text-[14px] font-medium leading-snug">
          {tone === "error" ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span className="truncate sm:whitespace-normal">{message}</span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {onUndo && (
            <button
              type="button"
              onClick={onUndo}
              className="touch-press inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-white/25"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {undoLabel}
            </button>
          )}
          {action && (
            <button
              type="button"
              onClick={action.onClick}
              className="touch-press inline-flex min-h-[44px] items-center rounded-lg bg-white px-3 py-1.5 text-[13px] font-semibold text-[#1B2B5B] hover:bg-[#F4F6F9]"
            >
              {action.label}
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Đóng thông báo"
            className="touch-press inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-white/80 hover:bg-white/15 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
