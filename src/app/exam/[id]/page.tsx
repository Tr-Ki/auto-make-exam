"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { QuestionRenderer } from "@/components/QuestionRenderer";
import { AITutorDrawer } from "@/components/AITutorDrawer";
import { gradeObjectiveQuestion } from "@/lib/grader";
import {
  getAISettings,
  getExamByIdOrCode,
  saveSubmission,
} from "@/lib/storage";
import {
  Exam,
  ExamSubmission,
  Question,
  QuestionGradeResult,
  QUESTION_TYPE_META,
  StudentAnswer,
} from "@/types/exam";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Flag,
  Loader2,
  Play,
  Printer,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";

function isQuestionAnswered(q: Question, ans: StudentAnswer | undefined): boolean {
  if (!ans) return false;
  switch (q.type) {
    case "mcq_single":
      return Boolean(ans.selectedOptionId);
    case "mcq_multiple":
      return Boolean(ans.selectedOptionIds && ans.selectedOptionIds.length > 0);
    case "true_false":
      return ans.booleanValue !== null && ans.booleanValue !== undefined;
    case "true_false_multi":
      return Boolean(
        ans.statementMap && Object.keys(ans.statementMap).length > 0
      );
    case "true_false_ng":
      return Boolean(ans.tfnValue);
    case "fill_blank":
      return Boolean(ans.blanks && ans.blanks.some((b) => b.trim().length > 0));
    case "short_answer":
    case "essay":
      return Boolean(ans.textValue && ans.textValue.trim().length > 0);
    case "numerical":
      return Boolean(ans.numberValue && ans.numberValue.trim().length > 0);
    case "cloze_dropdown":
      return Boolean(
        ans.clozeSelections && ans.clozeSelections.some((s) => Boolean(s))
      );
    case "matching":
      return Boolean(
        ans.matchingMap && Object.keys(ans.matchingMap).length > 0
      );
    case "ordering":
      return Boolean(ans.orderedItems && ans.orderedItems.length > 0);
    case "speaking":
      return Boolean(
        ans.audioDataUrl || (ans.textValue && ans.textValue.trim().length > 0)
      );
  }
}

function ExamRunnerContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const examId = params?.id || "";

  const [exam, setExam] = useState<Exam | null>(null);
  const [loaded, setLoaded] = useState(false);

  const initialStudent = searchParams.get("student") || "";
  const initialMode =
    searchParams.get("mode") === "practice" ? "practice" : "exam";

  const [studentName, setStudentName] = useState(initialStudent || "Thí sinh trải nghiệm");
  const [mode, setMode] = useState<"exam" | "practice">(initialMode);
  const [started, setStarted] = useState(Boolean(initialStudent));

  const [answers, setAnswers] = useState<Record<string, StudentAnswer>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(1800);
  const [tabSwitches, setTabSwitches] = useState(0);
  const [tabWarning, setTabWarning] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submission, setSubmission] = useState<ExamSubmission | null>(null);
  const [tutorQuestion, setTutorQuestion] = useState<Question | null>(null);

  const startTimestampRef = useRef<number>(Date.now());
  const lastTabEventRef = useRef<number>(0);

  useEffect(() => {
    const found = getExamByIdOrCode(examId);
    if (found) {
      setExam(found);
      setSecondsLeft(found.durationMinutes * 60);
    }
    setLoaded(true);
  }, [examId]);

  // Reset start timestamp when started becomes true
  useEffect(() => {
    if (started && !submission) {
      startTimestampRef.current = Date.now();
    }
  }, [started, submission]);

  const handleSubmit = useCallback(async () => {
    if (!exam || submitting || submission) return;
    setSubmitting(true);

    try {
      const results: Record<string, QuestionGradeResult> = {};
      const settings = getAISettings();

      for (const q of exam.questions) {
        const ans = answers[q.id];
        if (QUESTION_TYPE_META[q.type].category === "auto") {
          results[q.id] = gradeObjectiveQuestion(q, ans);
        } else {
          try {
            const resp = await fetch("/api/ai/grade", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-ai-provider": settings.provider,
                ...(settings.apiKey ? { "x-ai-key": settings.apiKey } : {}),
              },
              body: JSON.stringify({ question: q, answer: ans }),
            });
            const data = await resp.json();
            results[q.id] = data.result;
          } catch {
            results[q.id] = gradeObjectiveQuestion(q, ans);
          }
        }
      }

      const totalScore = Number(
        Object.values(results)
          .reduce((acc, r) => acc + r.score, 0)
          .toFixed(2)
      );
      const maxScore = Number(
        exam.questions.reduce((acc, q) => acc + (q.points || 1), 0).toFixed(2)
      );
      const durationSeconds = Math.max(
        1,
        Math.round((Date.now() - startTimestampRef.current) / 1000)
      );

      const nextSub: ExamSubmission = {
        id: `sub-${Date.now()}`,
        examId: exam.id,
        examCode: exam.code,
        examTitle: exam.title,
        studentName: studentName.trim() || "Thí sinh ẩn danh",
        mode,
        submittedAt: new Date().toISOString(),
        durationSeconds,
        tabSwitches,
        totalScore,
        maxScore,
        answers,
        results,
      };

      saveSubmission(nextSub);
      setSubmission(nextSub);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSubmitting(false);
    }
  }, [answers, exam, mode, studentName, submission, submitting, tabSwitches]);

  // Countdown timer
  useEffect(() => {
    if (!started || submission || !exam) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [exam, started, submission]);

  // Auto submit when timer reaches 0 in exam mode
  useEffect(() => {
    if (started && !submission && mode === "exam" && secondsLeft === 0) {
      handleSubmit();
    }
  }, [handleSubmit, mode, secondsLeft, started, submission]);

  // Anti-cheat tab switch detection
  useEffect(() => {
    if (!started || submission || mode !== "exam") return;

    const recordLeave = () => {
      const now = Date.now();
      if (now - lastTabEventRef.current < 1200) return;
      lastTabEventRef.current = now;
      setTabSwitches((c) => c + 1);
      setTabWarning(true);
    };

    const onVis = () => {
      if (document.hidden) recordLeave();
    };
    const onBlur = () => recordLeave();

    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("blur", onBlur);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("blur", onBlur);
    };
  }, [mode, started, submission]);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const answeredCount = useMemo(() => {
    if (!exam) return 0;
    return exam.questions.filter((q) => isQuestionAnswered(q, answers[q.id])).length;
  }, [answers, exam]);

  if (!loaded) {
    return (
      <div className="flex min-h-screen flex-col">
        <Navbar />
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
        </div>
      </div>
    );
  }

  if (!exam) {
    return (
      <div className="flex min-h-screen flex-col">
        <Navbar />
        <main className="mx-auto flex max-w-xl flex-1 flex-col items-center justify-center px-4 text-center">
          <h1 className="text-xl font-bold text-slate-900">
            Không tìm thấy đề thi
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Mã đề hoặc đường dẫn không tồn tại trong kho dữ liệu hiện tại.
          </p>
          <div className="mt-6 flex gap-3">
            <Link
              href="/exam-library"
              className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white"
            >
              Về Kho đề thi
            </Link>
            <Link
              href="/exam/code-entry"
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800"
            >
              Nhập mã khác
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  // Pre-start screen
  if (!started) {
    return (
      <div className="flex min-h-screen flex-col">
        <Navbar />
        <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-12">
          <Link
            href="/exam-library"
            className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Quay lại Kho đề thi
          </Link>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-slate-900 px-2.5 py-1 font-mono text-xs font-semibold text-white">
                {exam.code}
              </span>
              <span className="rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                {exam.subject}
              </span>
              <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                {exam.grade}
              </span>
            </div>

            <h1 className="mt-3 text-2xl font-bold text-slate-900">
              {exam.title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {exam.description}
            </p>

            <div className="mt-5 grid grid-cols-3 gap-3 rounded-xl bg-[#FAF9F6] p-4 text-center">
              <div>
                <div className="font-mono text-lg font-bold text-slate-900">
                  {exam.questions.length}
                </div>
                <div className="text-xs text-slate-500">Số câu hỏi</div>
              </div>
              <div>
                <div className="font-mono text-lg font-bold text-slate-900">
                  {exam.durationMinutes} phút
                </div>
                <div className="text-xs text-slate-500">Thời lượng</div>
              </div>
              <div>
                <div className="font-mono text-lg font-bold text-slate-900">
                  {exam.questions.reduce((s, q) => s + (q.points || 1), 0)} đ
                </div>
                <div className="text-xs text-slate-500">Tổng điểm</div>
              </div>
            </div>

            <div className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Tên thí sinh
                </label>
                <input
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Chọn chế độ làm bài
                </label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setMode("exam")}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      mode === "exam"
                        ? "border-blue-600 bg-blue-50 ring-1 ring-blue-600"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="text-sm font-bold text-slate-900">
                      Thi nghiêm túc
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      Bật giám sát chuyển tab, khóa Gia sư AI, đếm ngược tự nộp.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("practice")}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      mode === "practice"
                        ? "border-emerald-600 bg-emerald-50 ring-1 ring-emerald-600"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="text-sm font-bold text-slate-900">
                      Ôn luyện cùng Gia sư AI
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      Có nút &ldquo;Hỏi Gia sư AI&rdquo; ở từng câu hỏi để gợi ý tư duy.
                    </p>
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setStarted(true)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
              >
                <Play className="h-4 w-4" />
                Bắt đầu làm bài ngay
              </button>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />

      {/* Exam status bar */}
      <div className="no-print sticky top-[65px] z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-semibold text-white">
                {exam.code}
              </span>
              <h1 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                {exam.title}
              </h1>
            </div>
            <p className="text-xs text-slate-500">
              Thí sinh: <strong>{studentName}</strong> ·{" "}
              {mode === "exam" ? "Chế độ Thi nghiêm túc" : "Chế độ Ôn tập (Gia sư AI)"}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {!submission ? (
              <>
                {mode === "exam" && (
                  <div
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono text-sm font-bold ${
                      secondsLeft < 120
                        ? "border-rose-300 bg-rose-50 text-rose-700"
                        : "border-slate-200 bg-slate-50 text-slate-800"
                    }`}
                  >
                    <Clock className="h-4 w-4" />
                    {formatTime(secondsLeft)}
                  </div>
                )}

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSubmit}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Đang chấm bài...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      Nộp bài ({answeredCount}/{exam.questions.length})
                    </>
                  )}
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="h-4 w-4" />
                  In / Lưu PDF
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSubmission(null);
                    setAnswers({});
                    setTabSwitches(0);
                    setTabWarning(false);
                    setSecondsLeft(exam.durationMinutes * 60);
                    startTimestampRef.current = Date.now();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <RotateCcw className="h-4 w-4" />
                  Làm lại
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Anti-cheat warning banner */}
      {tabWarning && !submission && mode === "exam" && (
        <div className="no-print border-b border-amber-300 bg-amber-50 px-4 py-2.5 text-center text-xs font-medium text-amber-900">
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            Hệ thống phát hiện bạn vừa rời khỏi tab làm bài (Tổng số lần ghi nhận:{" "}
            <strong className="font-mono">{tabSwitches}</strong>). Vui lòng giữ nguyên cửa sổ thi.
          </span>
        </div>
      )}

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {/* Post-submission summary report */}
        {submission && (
          <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  Đã nộp bài & Chấm điểm hoàn tất
                </div>
                <h2 className="mt-2 text-2xl font-bold text-slate-900">
                  Kết quả bài làm của {submission.studentName}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Xem chi tiết điểm từng câu, rubric chấm tự luận và giải thích đáp án bên dưới.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 sm:gap-4">
                <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-center">
                  <div className="font-mono text-2xl font-bold text-blue-700">
                    {submission.totalScore}
                    <span className="text-sm font-normal text-blue-500">
                      /{submission.maxScore}
                    </span>
                  </div>
                  <div className="text-xs font-medium text-blue-900">Tổng điểm</div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-center">
                  <div className="font-mono text-2xl font-bold text-slate-900">
                    {formatTime(submission.durationSeconds)}
                  </div>
                  <div className="text-xs font-medium text-slate-600">Thời gian làm</div>
                </div>

                <div
                  className={`rounded-xl border px-4 py-3 text-center ${
                    submission.tabSwitches > 0
                      ? "border-amber-300 bg-amber-50"
                      : "border-emerald-200 bg-emerald-50"
                  }`}
                >
                  <div className="flex items-center justify-center gap-1 font-mono text-2xl font-bold text-slate-900">
                    {submission.tabSwitches > 0 ? (
                      <ShieldAlert className="h-5 w-5 text-amber-600" />
                    ) : (
                      <ShieldCheck className="h-5 w-5 text-emerald-600" />
                    )}
                    {submission.tabSwitches}
                  </div>
                  <div className="text-xs font-medium text-slate-700">Lần rời tab</div>
                </div>
              </div>
            </div>
          </section>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Questions Column */}
          <div className="space-y-6 lg:col-span-9">
            {exam.questions.map((q, idx) => (
              <div key={q.id} id={`q-${idx}`} className="scroll-mt-36">
                <div className="relative">
                  {!submission && (
                    <button
                      type="button"
                      onClick={() =>
                        setFlagged((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                      }
                      className={`no-print absolute right-5 top-5 hidden items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium sm:inline-flex ${
                        flagged[q.id]
                          ? "bg-amber-100 text-amber-800"
                          : "text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                      }`}
                    >
                      <Flag className="h-3.5 w-3.5" />
                      {flagged[q.id] ? "Đã đánh dấu" : "Đánh dấu"}
                    </button>
                  )}

                  <QuestionRenderer
                    question={q}
                    index={idx}
                    answer={answers[q.id] || {}}
                    onChange={(next) =>
                      setAnswers((prev) => ({ ...prev, [q.id]: next }))
                    }
                    reviewMode={Boolean(submission)}
                    gradeResult={submission?.results[q.id]}
                    onOpenTutor={
                      mode === "practice" && !submission
                        ? (targetQ) => setTutorQuestion(targetQ)
                        : undefined
                    }
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Sidebar Navigator */}
          <aside className="no-print lg:col-span-3">
            <div className="sticky top-36 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="text-sm font-bold text-slate-900">
                Bảng điều hướng câu hỏi
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Đã làm {answeredCount}/{exam.questions.length} câu
              </p>

              <div className="mt-4 grid grid-cols-5 gap-2">
                {exam.questions.map((q, idx) => {
                  const done = isQuestionAnswered(q, answers[q.id]);
                  const isFlagged = flagged[q.id];
                  const res = submission?.results[q.id];

                  let cls =
                    "border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-400";
                  if (submission && res) {
                    cls = res.isCorrect
                      ? "border-emerald-400 bg-emerald-50 text-emerald-800"
                      : res.isPartial
                      ? "border-amber-400 bg-amber-50 text-amber-800"
                      : "border-rose-300 bg-rose-50 text-rose-800";
                  } else if (isFlagged) {
                    cls = "border-amber-400 bg-amber-50 text-amber-800";
                  } else if (done) {
                    cls = "border-blue-600 bg-blue-600 text-white";
                  }

                  return (
                    <a
                      key={q.id}
                      href={`#q-${idx}`}
                      className={`flex h-9 items-center justify-center rounded-lg border font-mono text-xs font-semibold transition ${cls}`}
                    >
                      {idx + 1}
                    </a>
                  );
                })}
              </div>

              {mode === "exam" && !submission && (
                <div className="mt-5 rounded-xl border border-slate-200 bg-[#FAF9F6] p-3 text-xs text-slate-600">
                  <div className="flex items-center justify-between font-semibold text-slate-800">
                    <span>Giám sát tab</span>
                    <span className="font-mono">{tabSwitches} lần</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Mọi thao tác chuyển tab sẽ được ghi nhận vào báo cáo nộp bài.
                  </p>
                </div>
              )}
            </div>
          </aside>
        </div>
      </main>

      <AITutorDrawer
        question={tutorQuestion}
        onClose={() => setTutorQuestion(null)}
      />
      <Footer />
    </div>
  );
}

export default function ExamPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6]">
          <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
        </div>
      }
    >
      <ExamRunnerContent />
    </Suspense>
  );
}
