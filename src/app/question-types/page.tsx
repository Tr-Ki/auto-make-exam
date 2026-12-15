"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { QuestionRenderer } from "@/components/QuestionRenderer";
import { AITutorDrawer } from "@/components/AITutorDrawer";
import { SEED_EXAMS } from "@/data/seedExams";
import { gradeObjectiveQuestion } from "@/lib/grader";
import { getAISettings } from "@/lib/storage";
import {
  Question,
  QuestionGradeResult,
  QUESTION_TYPE_META,
  QuestionType,
  StudentAnswer,
} from "@/types/exam";
import { ArrowRight, CheckCircle2, RotateCcw, Sparkles } from "lucide-react";

export default function QuestionTypesPlaygroundPage() {
  const demoExam = SEED_EXAMS[0];
  const [filterCategory, setFilterCategory] = useState<"all" | "auto" | "ai">("all");
  const [answers, setAnswers] = useState<Record<string, StudentAnswer>>({});
  const [results, setResults] = useState<Record<string, QuestionGradeResult>>({});
  const [gradingId, setGradingId] = useState<string | null>(null);
  const [tutorQuestion, setTutorQuestion] = useState<Question | null>(null);

  const filteredQuestions = demoExam.questions.filter((q) => {
    if (filterCategory === "all") return true;
    return QUESTION_TYPE_META[q.type].category === filterCategory;
  });

  const handleGradeSingle = async (q: Question) => {
    const ans = answers[q.id];
    const meta = QUESTION_TYPE_META[q.type];
    if (meta.category === "auto") {
      const res = gradeObjectiveQuestion(q, ans);
      setResults((prev) => ({ ...prev, [q.id]: res }));
      return;
    }

    setGradingId(q.id);
    try {
      const settings = getAISettings();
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
      if (data.result) {
        setResults((prev) => ({ ...prev, [q.id]: data.result }));
      }
    } finally {
      setGradingId(null);
    }
  };

  const resetQuestion = (qId: string) => {
    setAnswers((prev) => {
      const copy = { ...prev };
      delete copy[qId];
      return copy;
    });
    setResults((prev) => {
      const copy = { ...prev };
      delete copy[qId];
      return copy;
    });
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-blue-600">
              Interactive Playground
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
              Trải nghiệm trực tiếp cả 13 dạng câu hỏi
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Tương tác từng câu hỏi, bấm <strong>Chấm thử ngay</strong> hoặc hỏi Gia sư AI ở mỗi dạng.
            </p>
          </div>
          <Link
            href="/exam/demo-13-types"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Làm bài hoàn chỉnh (DEMO13)
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Category filter */}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {(
            [
              { id: "all", label: "Tất cả (13 dạng)" },
              { id: "auto", label: "Chấm tự động tức thì (11 dạng)" },
              { id: "ai", label: "AI chấm Rubric & Ghi âm (2 dạng)" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterCategory(tab.id)}
              className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                filterCategory === tab.id
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Questions list */}
        <div className="mt-8 space-y-6">
          {filteredQuestions.map((q) => {
            const globalIndex = demoExam.questions.findIndex((x) => x.id === q.id);
            const result = results[q.id];
            const isReviewed = Boolean(result);

            return (
              <div key={q.id} id={q.type as QuestionType} className="scroll-mt-24">
                <QuestionRenderer
                  question={q}
                  index={globalIndex}
                  answer={answers[q.id] || {}}
                  onChange={(next) =>
                    setAnswers((prev) => ({ ...prev, [q.id]: next }))
                  }
                  reviewMode={isReviewed}
                  gradeResult={result}
                  onOpenTutor={(targetQ) => setTutorQuestion(targetQ)}
                />
                <div className="mt-2.5 flex items-center justify-end gap-2">
                  {isReviewed ? (
                    <button
                      type="button"
                      onClick={() => resetQuestion(q.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Làm lại câu này
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={gradingId === q.id}
                      onClick={() => handleGradeSingle(q)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {QUESTION_TYPE_META[q.type].category === "ai" ? (
                        <Sparkles className="h-3.5 w-3.5" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      {gradingId === q.id ? "AI đang chấm..." : "Chấm thử ngay"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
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
