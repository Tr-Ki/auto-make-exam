"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Question,
  QuestionGradeResult,
  QUESTION_TYPE_META,
  StudentAnswer,
} from "@/types/exam";
import { deterministicShuffle } from "@/lib/grader";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Mic,
  Square,
  Trash2,
  XCircle,
} from "lucide-react";

interface QuestionRendererProps {
  question: Question;
  index: number;
  answer: StudentAnswer;
  onChange: (next: StudentAnswer) => void;
  reviewMode?: boolean;
  gradeResult?: QuestionGradeResult;
  onOpenTutor?: (question: Question) => void;
}

export function QuestionRenderer({
  question,
  index,
  answer,
  onChange,
  reviewMode = false,
  gradeResult,
  onOpenTutor,
}: QuestionRendererProps) {
  const meta = QUESTION_TYPE_META[question.type];
  const [showRubric, setShowRubric] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordStartRef = useRef<number>(0);

  const shuffledRightOptions = useMemo(() => {
    if (!question.matchingPairs) return [];
    return deterministicShuffle(
      question.matchingPairs.map((p) => p.right),
      question.id + "-matching"
    );
  }, [question.id, question.matchingPairs]);

  const initialOrdering = useMemo(() => {
    if (!question.orderingItems) return [];
    if (question.shuffledOrderingItems?.length) {
      return question.shuffledOrderingItems;
    }
    return deterministicShuffle(question.orderingItems, question.id + "-ordering");
  }, [question.id, question.orderingItems, question.shuffledOrderingItems]);

  const currentOrdering =
    answer.orderedItems && answer.orderedItems.length > 0
      ? answer.orderedItems
      : initialOrdering;

  const startRecording = async () => {
    setMicError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setMicError("Trình duyệt không hỗ trợ ghi âm trực tiếp. Hãy nhập transcript bên dưới.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recordStartRef.current = Date.now();
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const durationSec = Math.max(
          1,
          Math.round((Date.now() - recordStartRef.current) / 1000)
        );
        const reader = new FileReader();
        reader.onloadend = () => {
          onChange({
            ...answer,
            audioDataUrl: typeof reader.result === "string" ? reader.result : undefined,
            audioDurationSec: durationSec,
          });
        };
        reader.readAsDataURL(blob);
        stream.getTracks().forEach((t) => t.stop());
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
    } catch {
      setMicError(
        "Không thể truy cập micro (chưa cấp quyền hoặc thiếu thiết bị). Bạn vẫn có thể nhập transcript bên dưới."
      );
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const moveOrderItem = (fromIdx: number, delta: number) => {
    if (reviewMode) return;
    const toIdx = fromIdx + delta;
    if (toIdx < 0 || toIdx >= currentOrdering.length) return;
    const copy = [...currentOrdering];
    [copy[fromIdx], copy[toIdx]] = [copy[toIdx], copy[fromIdx]];
    onChange({ ...answer, orderedItems: copy });
  };

  const renderFillBlankPrompt = () => {
    const parts = question.prompt.split(/(\{\{\d+\}\})/g);
    const blanks = answer.blanks || [];
    return (
      <div className="text-base leading-loose text-slate-800">
        {parts.map((part, idx) => {
          const match = part.match(/^\{\{(\d+)\}\}$/);
          if (!match) {
            return <span key={idx}>{part}</span>;
          }
          const blankIndex = Number(match[1]);
          const userVal = blanks[blankIndex] || "";
          const accepted = question.blankAnswers?.[blankIndex] || [];
          const isBlankCorrect =
            reviewMode &&
            accepted.some(
              (a) => a.trim().toLowerCase() === userVal.trim().toLowerCase()
            );

          return (
            <span key={idx} className="inline-flex items-center gap-1 mx-1 align-baseline">
              <input
                type="text"
                disabled={reviewMode}
                value={userVal}
                onChange={(e) => {
                  const nextBlanks = [...blanks];
                  nextBlanks[blankIndex] = e.target.value;
                  onChange({ ...answer, blanks: nextBlanks });
                }}
                placeholder={`Chỗ trống #${blankIndex + 1}`}
                className={`min-w-[130px] rounded-lg border px-2.5 py-1 text-sm font-medium outline-none transition ${
                  reviewMode
                    ? isBlankCorrect
                      ? "border-emerald-400 bg-emerald-50 text-emerald-900"
                      : "border-rose-400 bg-rose-50 text-rose-900"
                    : "border-slate-300 bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                }`}
              />
              {reviewMode && !isBlankCorrect && accepted[0] && (
                <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-xs text-emerald-800">
                  ✓ {accepted[0]}
                </span>
              )}
            </span>
          );
        })}
      </div>
    );
  };

  const renderClozeDropdownPrompt = () => {
    const parts = question.prompt.split(/(\{\{\d+\}\})/g);
    const selections = answer.clozeSelections || [];
    return (
      <div className="text-base leading-loose text-slate-800">
        {parts.map((part, idx) => {
          const match = part.match(/^\{\{(\d+)\}\}$/);
          if (!match) return <span key={idx}>{part}</span>;
          const slotIdx = Number(match[1]);
          const slot = question.clozeSlots?.[slotIdx];
          if (!slot) return null;
          const val = selections[slotIdx] || "";
          const isOk = reviewMode && val === slot.correctChoice;

          return (
            <span key={idx} className="inline-flex items-center gap-1 mx-1">
              <select
                disabled={reviewMode}
                value={val}
                onChange={(e) => {
                  const next = [...selections];
                  next[slotIdx] = e.target.value;
                  onChange({ ...answer, clozeSelections: next });
                }}
                className={`rounded-lg border px-2.5 py-1 text-sm font-medium outline-none transition ${
                  reviewMode
                    ? isOk
                      ? "border-emerald-400 bg-emerald-50 text-emerald-900"
                      : "border-rose-400 bg-rose-50 text-rose-900"
                    : "border-slate-300 bg-white focus:border-blue-500"
                }`}
              >
                <option value="">-- Chọn (#{slotIdx + 1}) --</option>
                {slot.choices.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              {reviewMode && !isOk && (
                <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-xs text-emerald-800">
                  ✓ {slot.correctChoice}
                </span>
              )}
            </span>
          );
        })}
      </div>
    );
  };

  const wordCount = (answer.textValue || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  return (
    <div className="print-card rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      {/* Header row */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-7 items-center rounded-lg bg-slate-900 px-2.5 font-mono text-xs font-semibold text-white">
            Câu {index + 1}
          </span>
          <span
            className={`inline-flex items-center rounded-lg border px-2.5 py-0.5 text-xs font-medium ${meta.badgeColor}`}
          >
            {meta.label}
          </span>
          <span className="font-mono text-xs text-slate-500">
            {question.points} điểm
          </span>
        </div>

        <div className="flex items-center gap-2">
          {onOpenTutor && !reviewMode && (
            <button
              type="button"
              onClick={() => onOpenTutor(question)}
              className="no-print inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 transition hover:bg-blue-100"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              Hỏi Gia sư AI
            </button>
          )}
          {reviewMode && gradeResult && (
            <span
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                gradeResult.isCorrect
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : gradeResult.isPartial
                  ? "bg-amber-50 text-amber-800 border border-amber-200"
                  : "bg-rose-50 text-rose-700 border border-rose-200"
              }`}
            >
              {gradeResult.isCorrect ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <XCircle className="h-3.5 w-3.5" />
              )}
              {gradeResult.score} / {gradeResult.maxPoints} đ
            </span>
          )}
        </div>
      </div>

      {/* Optional reading passage */}
      {question.passage && (
        <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-700">
          <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Ngữ liệu đọc hiểu
          </div>
          {question.passage}
        </div>
      )}

      {/* Prompt */}
      <div className="mb-4">
        {question.type === "fill_blank" ? (
          renderFillBlankPrompt()
        ) : question.type === "cloze_dropdown" ? (
          renderClozeDropdownPrompt()
        ) : (
          <p className="text-base font-medium leading-relaxed text-slate-900">
            {question.prompt}
          </p>
        )}
      </div>

      {/* Interactive answer inputs by type */}
      {question.type === "mcq_single" && (
        <div className="space-y-2.5">
          {(question.options || []).map((opt, oIdx) => {
            const selected = answer.selectedOptionId === opt.id;
            const isCorrectOpt = opt.id === question.correctOptionId;
            return (
              <label
                key={opt.id}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${
                  reviewMode
                    ? isCorrectOpt
                      ? "border-emerald-400 bg-emerald-50/70"
                      : selected
                      ? "border-rose-400 bg-rose-50/70"
                      : "border-slate-200 bg-white"
                    : selected
                    ? "border-blue-600 bg-blue-50/60 ring-1 ring-blue-600"
                    : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <input
                  type="radio"
                  name={`q-${question.id}`}
                  disabled={reviewMode}
                  checked={selected}
                  onChange={() =>
                    onChange({ ...answer, selectedOptionId: opt.id })
                  }
                  className="mt-1 h-4 w-4 accent-blue-600"
                />
                <span className="flex-1 text-sm text-slate-800">
                  <span className="mr-2 font-mono font-semibold text-slate-500">
                    {String.fromCharCode(65 + oIdx)}.
                  </span>
                  {opt.text}
                </span>
              </label>
            );
          })}
        </div>
      )}

      {question.type === "mcq_multiple" && (
        <div className="space-y-2.5">
          {(question.options || []).map((opt, oIdx) => {
            const current = answer.selectedOptionIds || [];
            const selected = current.includes(opt.id);
            const isCorrectOpt = (question.correctOptionIds || []).includes(
              opt.id
            );
            return (
              <label
                key={opt.id}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${
                  reviewMode
                    ? isCorrectOpt
                      ? "border-emerald-400 bg-emerald-50/70"
                      : selected
                      ? "border-rose-400 bg-rose-50/70"
                      : "border-slate-200 bg-white"
                    : selected
                    ? "border-blue-600 bg-blue-50/60 ring-1 ring-blue-600"
                    : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <input
                  type="checkbox"
                  disabled={reviewMode}
                  checked={selected}
                  onChange={() => {
                    const next = selected
                      ? current.filter((id) => id !== opt.id)
                      : [...current, opt.id];
                    onChange({ ...answer, selectedOptionIds: next });
                  }}
                  className="mt-1 h-4 w-4 rounded accent-blue-600"
                />
                <span className="flex-1 text-sm text-slate-800">
                  <span className="mr-2 font-mono font-semibold text-slate-500">
                    {String.fromCharCode(65 + oIdx)}.
                  </span>
                  {opt.text}
                </span>
              </label>
            );
          })}
        </div>
      )}

      {question.type === "true_false" && (
        <div className="grid grid-cols-2 gap-3 sm:max-w-md">
          {[
            { label: "Đúng (True)", value: true },
            { label: "Sai (False)", value: false },
          ].map((btn) => {
            const active = answer.booleanValue === btn.value;
            const isCorrectBtn = question.correctBoolean === btn.value;
            return (
              <button
                key={String(btn.value)}
                type="button"
                disabled={reviewMode}
                onClick={() => onChange({ ...answer, booleanValue: btn.value })}
                className={`rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                  reviewMode
                    ? isCorrectBtn
                      ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                      : active
                      ? "border-rose-400 bg-rose-50 text-rose-800"
                      : "border-slate-200 bg-white text-slate-500"
                    : active
                    ? "border-blue-600 bg-blue-600 text-white shadow-xs"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {btn.label}
              </button>
            );
          })}
        </div>
      )}

      {question.type === "true_false_multi" && (
        <div className="overflow-hidden rounded-xl border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Mệnh đề</th>
                <th className="w-24 px-3 py-2.5 text-center">Đúng</th>
                <th className="w-24 px-3 py-2.5 text-center">Sai</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {(question.statements || []).map((st, sIdx) => {
                const map = answer.statementMap || {};
                const val = map[st.id];
                return (
                  <tr key={st.id} className="bg-white">
                    <td className="px-4 py-3 text-slate-800">
                      <span className="mr-2 font-mono font-semibold text-slate-500">
                        {String.fromCharCode(97 + sIdx)})
                      </span>
                      {st.text}
                      {reviewMode && (
                        <span
                          className={`ml-2 inline-block rounded px-1.5 py-0.5 text-xs font-semibold ${
                            val === st.correct
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          Đáp án: {st.correct ? "Đúng" : "Sai"}
                        </span>
                      )}
                    </td>
                    {[true, false].map((choice) => {
                      const checked = val === choice;
                      return (
                        <td key={String(choice)} className="px-3 py-3 text-center">
                          <input
                            type="radio"
                            name={`st-${question.id}-${st.id}`}
                            disabled={reviewMode}
                            checked={checked}
                            onChange={() =>
                              onChange({
                                ...answer,
                                statementMap: { ...map, [st.id]: choice },
                              })
                            }
                            className="h-4 w-4 accent-blue-600"
                          />
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {question.type === "true_false_ng" && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {(
            [
              { val: "TRUE", label: "TRUE (Đúng)" },
              { val: "FALSE", label: "FALSE (Sai)" },
              { val: "NOT_GIVEN", label: "NOT GIVEN (Không có thông tin)" },
            ] as const
          ).map((item) => {
            const active = answer.tfnValue === item.val;
            const isCorrectChoice = question.correctTfn === item.val;
            return (
              <button
                key={item.val}
                type="button"
                disabled={reviewMode}
                onClick={() => onChange({ ...answer, tfnValue: item.val })}
                className={`rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                  reviewMode
                    ? isCorrectChoice
                      ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                      : active
                      ? "border-rose-400 bg-rose-50 text-rose-800"
                      : "border-slate-200 bg-white text-slate-500"
                    : active
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      )}

      {question.type === "short_answer" && (
        <div className="space-y-2">
          <input
            type="text"
            disabled={reviewMode}
            value={answer.textValue || ""}
            onChange={(e) => onChange({ ...answer, textValue: e.target.value })}
            placeholder="Nhập câu trả lời ngắn..."
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-50"
          />
          {reviewMode && question.acceptedAnswers && (
            <p className="text-xs text-emerald-700">
              Đáp án chấp nhận:{" "}
              <span className="font-mono font-semibold">
                {question.acceptedAnswers.join(" | ")}
              </span>
            </p>
          )}
        </div>
      )}

      {question.type === "numerical" && (
        <div className="space-y-2">
          <div className="flex items-center gap-2 sm:max-w-xs">
            <input
              type="text"
              inputMode="decimal"
              disabled={reviewMode}
              value={answer.numberValue || ""}
              onChange={(e) =>
                onChange({ ...answer, numberValue: e.target.value })
              }
              placeholder="Ví dụ: 150 hoặc 0.625"
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 font-mono text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-50"
            />
            {question.unit && (
              <span className="rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs font-medium text-slate-700">
                {question.unit}
              </span>
            )}
          </div>
          {reviewMode && (
            <p className="text-xs text-emerald-700">
              Đáp án chuẩn:{" "}
              <span className="font-mono font-semibold">
                {question.correctNumber}
                {question.unit ? ` ${question.unit}` : ""}
              </span>
            </p>
          )}
        </div>
      )}

      {question.type === "matching" && (
        <div className="space-y-2.5">
          {(question.matchingPairs || []).map((pair) => {
            const map = answer.matchingMap || {};
            const selectedRight = map[pair.id] || "";
            const isPairOk = reviewMode && selectedRight === pair.right;
            return (
              <div
                key={pair.id}
                className={`flex flex-col gap-2 rounded-xl border p-3 sm:flex-row sm:items-center sm:justify-between ${
                  reviewMode
                    ? isPairOk
                      ? "border-emerald-300 bg-emerald-50/60"
                      : "border-rose-300 bg-rose-50/60"
                    : "border-slate-200 bg-slate-50/50"
                }`}
              >
                <div className="font-medium text-sm text-slate-800">
                  {pair.left}
                </div>
                <div className="flex items-center gap-2 sm:min-w-[260px]">
                  <span className="hidden text-slate-400 sm:inline">→</span>
                  <select
                    disabled={reviewMode}
                    value={selectedRight}
                    onChange={(e) =>
                      onChange({
                        ...answer,
                        matchingMap: { ...map, [pair.id]: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500"
                  >
                    <option value="">-- Chọn cặp ghép --</option>
                    {shuffledRightOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
                {reviewMode && !isPairOk && (
                  <span className="text-xs font-medium text-emerald-700">
                    Đúng: {pair.right}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {question.type === "ordering" && (
        <div className="space-y-2">
          {currentOrdering.map((item, idx) => {
            const expectedItem = question.orderingItems?.[idx];
            const isSlotOk = reviewMode && item === expectedItem;
            return (
              <div
                key={item}
                className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
                  reviewMode
                    ? isSlotOk
                      ? "border-emerald-300 bg-emerald-50/60"
                      : "border-rose-300 bg-rose-50/60"
                    : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex items-center gap-3 text-sm text-slate-800">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 font-mono text-xs font-semibold text-slate-600">
                    {idx + 1}
                  </span>
                  <span>{item}</span>
                </div>
                {!reviewMode && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveOrderItem(idx, -1)}
                      aria-label="Di chuyển lên"
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-35"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === currentOrdering.length - 1}
                      onClick={() => moveOrderItem(idx, 1)}
                      aria-label="Di chuyển xuống"
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-35"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
          {reviewMode && question.orderingItems && (
            <div className="mt-2 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-900">
              <strong>Thứ tự chuẩn:</strong>
              <ol className="mt-1 list-decimal pl-4 space-y-0.5">
                {question.orderingItems.map((it) => (
                  <li key={it}>{it}</li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}

      {question.type === "essay" && (
        <div className="space-y-3">
          <textarea
            rows={5}
            disabled={reviewMode}
            value={answer.textValue || ""}
            onChange={(e) => onChange({ ...answer, textValue: e.target.value })}
            placeholder="Nhập bài viết tự luận của bạn..."
            className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-sm leading-relaxed text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-50"
          />
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              Số từ hiện tại: <strong className="text-slate-800">{wordCount}</strong>
              {question.minWords ? ` (khuyến nghị ≥ ${question.minWords} từ)` : ""}
            </span>
          </div>
          {question.rubric && question.rubric.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-slate-50">
              <button
                type="button"
                onClick={() => setShowRubric((s) => !s)}
                className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-semibold text-slate-700"
              >
                <span>Scoring Rubric (Barem chấm điểm)</span>
                {showRubric ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>
              {showRubric && (
                <div className="border-t border-slate-200 px-4 py-3 space-y-2">
                  {question.rubric.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-start justify-between gap-3 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-800">{r.name}: </span>
                        <span className="text-slate-600">{r.description}</span>
                      </div>
                      <span className="shrink-0 font-mono font-semibold text-blue-700">
                        {r.maxPoints} đ
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {question.type === "speaking" && (
        <div className="space-y-3">
          {!reviewMode && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              {!isRecording ? (
                <button
                  type="button"
                  onClick={startRecording}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-rose-700"
                >
                  <Mic className="h-4 w-4" />
                  Bắt đầu ghi âm
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white animate-pulse"
                >
                  <Square className="h-4 w-4" />
                  Dừng ghi âm
                </button>
              )}

              {answer.audioDataUrl && (
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  <audio controls src={answer.audioDataUrl} className="h-9 max-w-full" />
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...answer,
                        audioDataUrl: undefined,
                        audioDurationSec: undefined,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Xóa
                  </button>
                </div>
              )}
            </div>
          )}

          {reviewMode && answer.audioDataUrl && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="mb-1.5 text-xs font-medium text-slate-600">
                Bản ghi âm đã nộp ({answer.audioDurationSec || 0}s):
              </p>
              <audio controls src={answer.audioDataUrl} className="h-9 w-full" />
            </div>
          )}

          {micError && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {micError}
            </p>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Transcript / Nội dung bài nói (tùy chọn hoặc dùng khi không có micro):
            </label>
            <textarea
              rows={3}
              disabled={reviewMode}
              value={answer.textValue || ""}
              onChange={(e) => onChange({ ...answer, textValue: e.target.value })}
              placeholder="Gõ lại nội dung bài nói của bạn để AI phân tích chi tiết..."
              className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 outline-none focus:border-blue-500 disabled:bg-slate-50"
            />
          </div>
        </div>
      )}

      {/* Review mode feedback & explanation */}
      {reviewMode && gradeResult && (
        <div className="mt-4 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
          <div className="font-semibold text-slate-900">
            Nhận xét:{" "}
            <span className="font-normal text-slate-700">{gradeResult.feedback}</span>
          </div>

          {gradeResult.rubricBreakdown && gradeResult.rubricBreakdown.length > 0 && (
            <div className="space-y-1.5 border-t border-slate-200 pt-2">
              {gradeResult.rubricBreakdown.map((rb, rIdx) => (
                <div
                  key={rIdx}
                  className="flex flex-wrap items-baseline justify-between gap-2 text-xs"
                >
                  <span className="text-slate-700">
                    <strong>{rb.criterionName}:</strong> {rb.comment}
                  </span>
                  <span className="font-mono font-semibold text-blue-700">
                    {rb.score}/{rb.maxPoints} đ
                  </span>
                </div>
              ))}
            </div>
          )}

          {question.explanation && (
            <div className="border-t border-slate-200 pt-2 text-xs leading-relaxed text-slate-600">
              <strong className="text-slate-800">Giải thích:</strong> {question.explanation}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
