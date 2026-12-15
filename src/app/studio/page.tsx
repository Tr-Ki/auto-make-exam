"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import {
  deleteExam,
  generateExamCode,
  getAISettings,
  getExams,
  getSubmissions,
  saveAISettings,
  saveExam,
} from "@/lib/storage";
import {
  ALL_QUESTION_TYPES,
  AISettings,
  Exam,
  ExamSubmission,
  Question,
  QUESTION_TYPE_META,
  QuestionType,
} from "@/types/exam";
import {
  BarChart3,
  Check,
  Copy,
  ExternalLink,
  FilePlus2,
  FolderKanban,
  Key,
  Loader2,
  Printer,
  Settings,
  Sparkles,
  Trash2,
} from "lucide-react";

type StudioTab = "create" | "exams" | "reports" | "settings";

function StudioContent() {
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as StudioTab) || "create";

  const [activeTab, setActiveTab] = useState<StudioTab>(
    ["create", "exams", "reports", "settings"].includes(initialTab)
      ? initialTab
      : "create"
  );

  // Generator state
  const [subject, setSubject] = useState("Tiếng Anh");
  const [grade, setGrade] = useState("Lớp 12");
  const [topic, setTopic] = useState("Công nghệ AI trong giáo dục");
  const [sourceText, setSourceText] = useState("");
  const [questionCount, setQuestionCount] = useState(5);
  const [difficulty, setDifficulty] = useState<"basic" | "standard" | "advanced">(
    "standard"
  );
  const [selectedTypes, setSelectedTypes] = useState<QuestionType[]>([
    "mcq_single",
    "true_false_multi",
    "fill_blank",
    "numerical",
    "essay",
  ]);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [genMode, setGenMode] = useState<"live" | "demo" | null>(null);

  // Draft exam preview state
  const [draftTitle, setDraftTitle] = useState("");
  const [draftDesc, setDraftDesc] = useState("");
  const [draftDuration, setDraftDuration] = useState(20);
  const [draftQuestions, setDraftQuestions] = useState<Question[]>([]);
  const [savedExam, setSavedExam] = useState<Exam | null>(null);

  // Data collections
  const [exams, setExams] = useState<Exam[]>([]);
  const [submissions, setSubmissions] = useState<ExamSubmission[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // AI settings
  const [aiSettings, setAiSettings] = useState<AISettings>({
    provider: "gemini",
    apiKey: "",
  });
  const [settingsSavedMsg, setSettingsSavedMsg] = useState(false);

  useEffect(() => {
    setExams(getExams());
    setSubmissions(getSubmissions());
    setAiSettings(getAISettings());
  }, []);

  const toggleType = (t: QuestionType) => {
    setSelectedTypes((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]
    );
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenError(null);
    setSavedExam(null);
    setGenerating(true);

    try {
      const settings = getAISettings();
      const res = await fetch("/api/ai/generate-exam", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-ai-provider": settings.provider,
          ...(settings.apiKey ? { "x-ai-key": settings.apiKey } : {}),
        },
        body: JSON.stringify({
          subject,
          grade,
          topic,
          sourceText,
          questionCount,
          questionTypes:
            selectedTypes.length > 0 ? selectedTypes : ["mcq_single"],
          difficulty,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Không thể tạo đề.");
      }

      setDraftTitle(data.title || `Đề ${subject} – ${topic}`);
      setDraftDesc(data.description || "");
      setDraftQuestions(data.questions || []);
      setGenMode(data.mode || "demo");
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "Đã xảy ra lỗi.");
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveAndPublish = () => {
    if (draftQuestions.length === 0) return;
    const newExam: Exam = {
      id: `custom-${Date.now()}`,
      code: generateExamCode(subject.slice(0, 2)),
      title: draftTitle.trim() || `Đề ${subject} – ${topic}`,
      subject,
      grade,
      curriculum: "AI Studio Custom",
      durationMinutes: Math.max(5, Number(draftDuration) || 20),
      description:
        draftDesc.trim() || `Đề kiểm tra ${subject} chủ đề ${topic}.`,
      createdBy: "Giáo viên (AI Studio)",
      createdAt: new Date().toISOString().slice(0, 10),
      isPublic: true,
      isSeeded: false,
      questions: draftQuestions,
    };

    const nextExams = saveExam(newExam);
    setExams(nextExams);
    setSavedExam(newExam);
  };

  const copyCode = (code: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 1800);
    }
  };

  const avgPercent =
    submissions.length > 0
      ? Math.round(
          (submissions.reduce(
            (s, sub) => s + (sub.maxScore > 0 ? sub.totalScore / sub.maxScore : 0),
            0
          ) /
            submissions.length) *
            100
        )
      : 0;

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {/* Studio Header */}
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-center">
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-blue-600">
              Teacher Workspace
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
              AI Exam Studio & Quản lý khảo thí
            </h1>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                aiSettings.apiKey ? "bg-emerald-500" : "bg-amber-500"
              }`}
            />
            <span className="font-medium text-slate-700">
              {aiSettings.apiKey
                ? `Live AI (${aiSettings.provider.toUpperCase()})`
                : "Chế độ Demo AI (Chưa cần API Key)"}
            </span>
          </div>
        </div>

        {/* Tabs */}
        <div className="no-print mt-6 flex flex-wrap gap-2">
          {[
            { id: "create", label: "Tạo đề bằng AI", icon: FilePlus2 },
            {
              id: "exams",
              label: `Quản lý đề thi (${exams.length})`,
              icon: FolderKanban,
            },
            {
              id: "reports",
              label: `Báo cáo điểm (${submissions.length})`,
              icon: BarChart3,
            },
            { id: "settings", label: "Cài đặt AI Key", icon: Settings },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as StudioTab)}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                  active
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: CREATE EXAM */}
        {activeTab === "create" && (
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <form
              onSubmit={handleGenerate}
              className="no-print space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5"
            >
              <h2 className="text-lg font-bold text-slate-900">
                Cấu hình đề thi AI
              </h2>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Môn học
                  </label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Cấp độ / Lớp
                  </label>
                  <input
                    type="text"
                    value={grade}
                    onChange={(e) => setGrade(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Chủ đề trọng tâm
                </label>
                <input
                  type="text"
                  required
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="VD: Hàm số bậc ba, Quang hợp, IELTS Environment..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Ngữ liệu đầu vào (tùy chọn — dán đoạn văn/giáo án)
                </label>
                <textarea
                  rows={3}
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  placeholder="Dán văn bản hoặc ghi chú bài giảng để AI bám sát nội dung..."
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Số câu hỏi (2–13)
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={13}
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Độ khó
                  </label>
                  <select
                    value={difficulty}
                    onChange={(e) =>
                      setDifficulty(
                        e.target.value as "basic" | "standard" | "advanced"
                      )
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
                  >
                    <option value="basic">Cơ bản</option>
                    <option value="standard">Chuẩn hóa</option>
                    <option value="advanced">Vận dụng cao</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-700">
                  Chọn dạng câu hỏi muốn phối hợp ({selectedTypes.length}/13)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_QUESTION_TYPES.map((t) => {
                    const active = selectedTypes.includes(t);
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => toggleType(t)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                          active
                            ? "border-blue-600 bg-blue-600 text-white"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        {QUESTION_TYPE_META[t].shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              {genError && (
                <p className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700">
                  {genError}
                </p>
              )}

              <button
                type="submit"
                disabled={generating}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
              >
                {generating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Đang sinh đề thi...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Tạo bản nháp đề thi
                  </>
                )}
              </button>
            </form>

            {/* Draft Preview & Publish */}
            <div className="space-y-5 lg:col-span-7">
              {draftQuestions.length === 0 ? (
                <div className="flex h-full min-h-[360px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
                  <Sparkles className="h-10 w-10 text-blue-500" />
                  <h3 className="mt-3 text-base font-bold text-slate-900">
                    Bản nháp đề thi sẽ hiển thị tại đây
                  </h3>
                  <p className="mt-1 max-w-md text-sm text-slate-500">
                    Chọn môn học, chủ đề và các dạng câu hỏi bên trái rồi bấm{" "}
                    <strong>Tạo bản nháp đề thi</strong>. Thầy cô có thể chỉnh tiêu đề, thời gian và lưu thành mã phòng thi riêng.
                  </p>
                </div>
              ) : (
                <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                      <span
                        className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          genMode === "live"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {genMode === "live"
                          ? "Sinh bởi Live AI"
                          : "Sinh bởi Demo Generator"}
                      </span>
                      <h2 className="mt-1 text-lg font-bold text-slate-900">
                        Hiệu đính & Phát hành đề thi
                      </h2>
                    </div>

                    <div className="no-print flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        In / PDF
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveAndPublish}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Lưu & Phát hành mã thi
                      </button>
                    </div>
                  </div>

                  {savedExam && (
                    <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50 p-4">
                      <div>
                        <p className="text-xs font-semibold text-emerald-900">
                          Đã phát hành thành công lên Kho đề thi!
                        </p>
                        <p className="mt-0.5 text-xs text-emerald-800">
                          Mã vào phòng thi:{" "}
                          <strong className="font-mono text-sm">
                            {savedExam.code}
                          </strong>
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => copyCode(savedExam.code)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          {copiedCode === savedExam.code ? "Đã chép" : "Chép mã"}
                        </button>
                        <Link
                          href={`/exam/${savedExam.id}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Mở phòng thi
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-semibold text-slate-600">
                        Tên đề thi
                      </label>
                      <input
                        type="text"
                        value={draftTitle}
                        onChange={(e) => setDraftTitle(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">
                        Thời lượng (phút)
                      </label>
                      <input
                        type="number"
                        min={5}
                        max={180}
                        value={draftDuration}
                        onChange={(e) => setDraftDuration(Number(e.target.value))}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div className="space-y-3">
                    {draftQuestions.map((q, idx) => (
                      <div
                        key={q.id}
                        className="rounded-xl border border-slate-200 bg-[#FAF9F6] p-4"
                      >
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-semibold text-white">
                              Câu {idx + 1}
                            </span>
                            <span className="text-xs font-semibold text-blue-700">
                              {QUESTION_TYPE_META[q.type].label}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftQuestions((prev) =>
                                prev.filter((item) => item.id !== q.id)
                              )
                            }
                            className="no-print rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Xóa câu hỏi"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <textarea
                          rows={2}
                          value={q.prompt}
                          onChange={(e) =>
                            setDraftQuestions((prev) =>
                              prev.map((item) =>
                                item.id === q.id
                                  ? { ...item, prompt: e.target.value }
                                  : item
                              )
                            )
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm text-slate-800 outline-none focus:border-blue-500"
                        />
                        <p className="mt-2 text-xs text-slate-500">
                          <strong>Giải thích:</strong> {q.explanation}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: MANAGE EXAMS */}
        {activeTab === "exams" && (
          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
            {exams.map((ex) => (
              <div
                key={ex.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded bg-slate-900 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                      {ex.code}
                    </span>
                    <span className="text-xs text-slate-500">
                      {ex.isSeeded ? "Đề mẫu hệ thống" : "Đề bạn đã tạo"}
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-base font-bold text-slate-900">
                    {ex.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">
                    {ex.subject} · {ex.grade} · {ex.questions.length} câu ·{" "}
                    {ex.durationMinutes} phút
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => copyCode(ex.code)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {copiedCode === ex.code ? "Đã chép" : "Chép mã"}
                    </button>
                    <Link
                      href={`/exam/${ex.id}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      Vào thi
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  {!ex.isSeeded && (
                    <button
                      type="button"
                      onClick={() => setExams(deleteExam(ex.id))}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Xóa
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* TAB 3: REPORTS */}
        {activeTab === "reports" && (
          <div className="mt-8 space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="text-xs font-medium text-slate-500">
                  Tổng lượt nộp bài
                </div>
                <div className="mt-1 font-mono text-2xl font-bold text-slate-900">
                  {submissions.length}
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="text-xs font-medium text-slate-500">
                  Tỷ lệ điểm trung bình
                </div>
                <div className="mt-1 font-mono text-2xl font-bold text-blue-600">
                  {avgPercent}%
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="text-xs font-medium text-slate-500">
                  Bài thi có chuyển tab
                </div>
                <div className="mt-1 font-mono text-2xl font-bold text-amber-600">
                  {submissions.filter((s) => s.tabSwitches > 0).length}
                </div>
              </div>
            </div>

            {submissions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
                Chưa có lượt nộp bài nào được ghi nhận trên trình duyệt này. Hãy vào làm thử một đề thi để xem báo cáo phân tích tại đây.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Thí sinh</th>
                      <th className="px-4 py-3">Đề thi</th>
                      <th className="px-4 py-3">Chế độ</th>
                      <th className="px-4 py-3">Điểm số</th>
                      <th className="px-4 py-3">Rời tab</th>
                      <th className="px-4 py-3">Thời gian</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {submissions.map((sub) => (
                      <tr key={sub.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {sub.studentName}
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">
                            {sub.examCode}
                          </span>
                          {sub.examTitle}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {sub.mode === "exam" ? "Thi" : "Ôn tập"}
                        </td>
                        <td className="px-4 py-3 font-mono font-semibold text-blue-700">
                          {sub.totalScore} / {sub.maxScore}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs">
                          {sub.tabSwitches > 0 ? (
                            <span className="rounded bg-amber-100 px-2 py-0.5 text-amber-800">
                              {sub.tabSwitches} lần
                            </span>
                          ) : (
                            <span className="rounded bg-emerald-100 px-2 py-0.5 text-emerald-800">
                              0
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-500">
                          {sub.durationSeconds}s
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: SETTINGS */}
        {activeTab === "settings" && (
          <div className="mt-8 max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex items-center gap-2.5">
              <Key className="h-5 w-5 text-blue-600" />
              <h2 className="text-lg font-bold text-slate-900">
                Cấu hình API Key AI (Tùy chọn)
              </h2>
            </div>
            <p className="mt-2 text-sm text-slate-600">
              Hệ thống hoạt động ngay lập tức ở <strong>Chế độ Demo</strong> mà không cần key. Nếu muốn AI sinh đề theo ngữ liệu thật và chấm tự luận chuyên sâu, bạn có thể nhập Gemini hoặc OpenAI API Key (lưu an toàn tại LocalStorage trình duyệt của bạn).
            </p>

            <div className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Nhà cung cấp AI
                </label>
                <select
                  value={aiSettings.provider}
                  onChange={(e) =>
                    setAiSettings({
                      ...aiSettings,
                      provider: e.target.value as "gemini" | "openai",
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
                >
                  <option value="gemini">Google Gemini (gemini-2.5-flash)</option>
                  <option value="openai">OpenAI (gpt-4o-mini)</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  API Key
                </label>
                <input
                  type="password"
                  value={aiSettings.apiKey}
                  onChange={(e) =>
                    setAiSettings({ ...aiSettings, apiKey: e.target.value })
                  }
                  placeholder="Để trống để dùng Demo Generator..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    saveAISettings(aiSettings);
                    setSettingsSavedMsg(true);
                    setTimeout(() => setSettingsSavedMsg(false), 2000);
                  }}
                  className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  Lưu cấu hình
                </button>
                {settingsSavedMsg && (
                  <span className="text-xs font-semibold text-emerald-700">
                    ✓ Đã lưu cấu hình AI!
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default function StudioPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6]">
          <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
        </div>
      }
    >
      <StudioContent />
    </Suspense>
  );
}
