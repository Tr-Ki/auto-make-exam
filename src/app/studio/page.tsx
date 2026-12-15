"use client";

import React, { Suspense, startTransition, useEffect, useState, ViewTransition } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { BarChart3, Clock, FilePlus2, FolderKanban, Loader2 } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { ActionToast } from "@/components/ui/ActionToast";
import { StudioSkeleton } from "@/components/ui/StudioSkeleton";
import type { ConfirmedManualExamResult } from "@/components/ManualExamBuilder";
import type { PrintPreviewDocument } from "@/components/PrintPreviewModal";
import { A4PaperWorkspace } from "@/components/studio/A4PaperWorkspace";
import {
  MatrixRow,
  SAMPLE_PROMPTS_BY_TYPE,
  StudioMode,
  StudioTab,
} from "@/components/studio/constants";
import { DocumentTypeSelector } from "@/components/studio/DocumentTypeSelector";
import { PromptComposer } from "@/components/studio/PromptComposer";
import { SpecEditorCard } from "@/components/studio/SpecEditorCard";
import { StudioLibraryTab } from "@/components/studio/StudioLibraryTab";
import { StudioReportsTab } from "@/components/studio/StudioReportsTab";
import type { DocxExportOptions } from "@/lib/export/docx-exporter";
import {
  AbilityGroup,
  BookSeries,
  DocumentType,
  GenerationSpec,
  Phase2LessonPlanOutput,
  Phase2WorksheetOutput,
} from "@/lib/schemas/documents";
import {
  deleteExam,
  deleteStudyDocument,
  generateExamCode,
  getExams,
  getSavedDocuments,
  getSubmissions,
  SavedStudyDocument,
  saveExam,
  saveStudyDocument,
  StoredWorksheetExercise,
} from "@/lib/storage";
import {
  getRecentDocumentShortcuts,
  getTeacherPreferences,
  RecentDocumentShortcut,
  recordTeacherActivity,
  TeacherPreferences,
} from "@/lib/studio-preferences";
import { Exam, ExamSubmission, Question, QuestionType } from "@/types/exam";

const ManualExamBuilder = dynamic(
  () =>
    import("@/components/ManualExamBuilder").then((m) => m.ManualExamBuilder),
  {
    loading: () => (
      <div className="rounded-2xl border border-[#DCE2EC] bg-white p-6 text-[15px] text-[#475569]">
        Đang tải trình soạn câu hỏi...
      </div>
    ),
  }
);

const PrintPreviewModal = dynamic(
  () =>
    import("@/components/PrintPreviewModal").then((m) => m.PrintPreviewModal)
);

function StudioContent() {
  const searchParams = useSearchParams();
  const initialTabParam = searchParams.get("tab");
  const normalizedInitialTab: StudioTab =
    initialTabParam === "library"
      ? "exams"
      : ["create", "exams", "reports"].includes(initialTabParam || "")
      ? (initialTabParam as StudioTab)
      : "create";

  const [activeTab, setActiveTab] = useState<StudioTab>(normalizedInitialTab);

  // Studio mode & prompt/spec
  const [studioMode, setStudioMode] = useState<StudioMode>("exam");
  const selectedDocType: DocumentType =
    studioMode === "from_existing" ? "exam" : studioMode;
  const [selectedBookSeries, setSelectedBookSeries] =
    useState<BookSeries>("ket_noi_tri_thuc");
  const [selectedAbilityGroup, setSelectedAbilityGroup] = useState<
    AbilityGroup | ""
  >("");
  const [prompt, setPrompt] = useState(SAMPLE_PROMPTS_BY_TYPE.exam[0].prompt);
  const [spec, setSpec] = useState<GenerationSpec | null>(null);
  const [loadingStep, setLoadingStep] = useState<
    "spec" | "exam" | "worksheet" | "lesson_plan" | null
  >(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Generated Exam preview
  const [draftOrigin, setDraftOrigin] = useState<"ai" | "manual" | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftSubject, setDraftSubject] = useState("");
  const [draftGrade, setDraftGrade] = useState("");
  const [draftDuration, setDraftDuration] = useState(15);
  const [draftInstructions, setDraftInstructions] = useState("");
  const [draftMatrix, setDraftMatrix] = useState<MatrixRow[]>([]);
  const [draftQuestions, setDraftQuestions] = useState<Question[]>([]);
  const [validationWarnings, setValidationWarnings] = useState<string[]>([]);
  const [savedExam, setSavedExam] = useState<Exam | null>(null);

  // Generated Worksheet & Lesson Plan preview
  const [draftWorksheet, setDraftWorksheet] = useState<
    | (Omit<Phase2WorksheetOutput, "exercises"> & {
        exercises: StoredWorksheetExercise[];
      })
    | null
  >(null);
  const [draftLessonPlan, setDraftLessonPlan] =
    useState<Phase2LessonPlanOutput | null>(null);
  const [suspectLessonSteps, setSuspectLessonSteps] = useState<string[]>([]);
  const [savedStudyDoc, setSavedStudyDoc] = useState<SavedStudyDocument | null>(
    null
  );

  // Library, Reports & Export
  const [exams, setExams] = useState<Exam[]>([]);
  const [savedDocs, setSavedDocs] = useState<SavedStudyDocument[]>([]);
  const [submissions, setSubmissions] = useState<ExamSubmission[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [printPreviewDoc, setPrintPreviewDoc] =
    useState<PrintPreviewDocument | null>(null);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [exportNotice, setExportNotice] = useState<{
    type: "info" | "warning";
    text: string;
  } | null>(null);
  const [paperRevision, setPaperRevision] = useState(0);
  const [teacherPrefs, setTeacherPrefs] = useState<TeacherPreferences>({
    recentSubjects: [],
    recentGrades: [],
    lastMode: "exam",
    lastUpdatedAt: "",
  });
  const [recentShortcuts, setRecentShortcuts] = useState<RecentDocumentShortcut[]>([]);
  const [toast, setToast] = useState<{
    visible: boolean;
    tone: "success" | "info" | "error";
    message: string;
    action?: { label: string; onClick: () => void };
  }>({ visible: false, tone: "success", message: "" });

  useEffect(() => {
    setExams(getExams());
    setSavedDocs(getSavedDocuments());
    setSubmissions(getSubmissions());
    setTeacherPrefs(getTeacherPreferences());
    setRecentShortcuts(getRecentDocumentShortcuts(2));
    if (searchParams.get("mode") === "manual") {
      setStudioMode("from_existing");
    }
  }, [searchParams]);

  const handleSelectStudioMode = (nextMode: StudioMode) => {
    startTransition(() => {
      setStudioMode(nextMode);
      if (nextMode !== "from_existing") {
        const firstSample = SAMPLE_PROMPTS_BY_TYPE[nextMode][0];
        setPrompt(firstSample.prompt);
        if (firstSample.bookSeries) {
          setSelectedBookSeries(firstSample.bookSeries);
        }
      }
      setSpec(null);
      setErrorMsg(null);
      setExportNotice(null);
    });
  };

  const handleClearDraft = () => {
    startTransition(() => {
      setDraftOrigin(null);
      setDraftQuestions([]);
      setDraftMatrix([]);
      setDraftWorksheet(null);
      setDraftLessonPlan(null);
      setSuspectLessonSteps([]);
      setSavedExam(null);
      setSavedStudyDoc(null);
      setValidationWarnings([]);
      setExportNotice(null);
      setPaperRevision((r) => r + 1);
    });
  };

  const handleConfirmManualExam = (result: ConfirmedManualExamResult) => {
    startTransition(() => {
      setDraftOrigin("manual");
      setDraftTitle(result.title);
      setDraftSubject(result.subject);
      setDraftGrade(result.grade);
      setDraftDuration(result.durationMinutes);
      setDraftInstructions(result.instructions);
      setDraftMatrix(result.matrix);
      setDraftQuestions(result.questions);
      setDraftWorksheet(null);
      setDraftLessonPlan(null);
      setSuspectLessonSteps([]);
      setSavedExam(null);
      setSavedStudyDoc(null);
      setValidationWarnings([]);
      setExportNotice(null);
      setPaperRevision((r) => r + 1);
    });
    recordTeacherActivity({
      subject: result.subject,
      grade: result.grade,
      mode: "from_existing",
    });
    setTeacherPrefs(getTeacherPreferences());
    setToast({
      visible: true,
      tone: "success",
      message: `Đã đưa ${result.questions.length} câu vào trang A4.`,
      action: {
        label: "Xem trước A4",
        onClick: () =>
          setPrintPreviewDoc({
            kind: "exam",
            data: {
              title: result.title || "Đề kiểm tra",
              subject: result.subject || "Tổng hợp",
              grade: result.grade || "Lớp 10",
              durationMinutes: Math.max(5, Number(result.durationMinutes) || 15),
              matrix: result.matrix,
              questions: result.questions,
            },
          }),
      },
    });
  };

  const handleAnalyzeSpec = async () => {
    const trimmed = prompt.trim();
    if (!trimmed) {
      setErrorMsg("Vui lòng nhập mô tả tài liệu trước khi phân tích Spec.");
      return;
    }
    setErrorMsg(null);
    setLoadingStep("spec");

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "spec",
          documentType: selectedDocType,
          ...(selectedDocType === "lesson_plan"
            ? { bookSeries: selectedBookSeries }
            : {}),
          prompt: trimmed,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || "Không thể phân tích yêu cầu.");
      }
      const nextSpec: GenerationSpec = {
        ...data.spec,
        ...(selectedDocType === "worksheet" && selectedAbilityGroup
          ? { abilityGroup: selectedAbilityGroup }
          : {}),
        ...(selectedDocType === "lesson_plan"
          ? { bookSeries: data.spec.bookSeries || selectedBookSeries }
          : {}),
      };
      startTransition(() => {
        setSpec(nextSpec);
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Đã xảy ra lỗi khi phân tích Spec."
      );
    } finally {
      setLoadingStep(null);
    }
  };

  const handleGenerateDocument = async (useSpec?: GenerationSpec | null) => {
    const trimmed = prompt.trim();
    const targetType: DocumentType = useSpec?.documentType || selectedDocType;

    if (!useSpec && !trimmed) {
      setErrorMsg("Vui lòng nhập mô tả tài liệu hoặc chọn một gợi ý mẫu.");
      return;
    }

    if (useSpec && targetType === "exam") {
      const sum =
        useSpec.difficultyMix.nhanBietPct +
        useSpec.difficultyMix.thongHieuPct +
        useSpec.difficultyMix.vanDungPct +
        useSpec.difficultyMix.vanDungCaoPct;
      if (sum !== 100) {
        setErrorMsg("Tổng tỷ lệ 4 mức độ nhận thức phải bằng đúng 100%.");
        return;
      }
      if (useSpec.questionTypes.length === 0) {
        setErrorMsg("Vui lòng chọn ít nhất 1 dạng câu hỏi.");
        return;
      }
    }

    const specToSend = useSpec
      ? {
          ...useSpec,
          ...(targetType === "worksheet" && selectedAbilityGroup
            ? { abilityGroup: selectedAbilityGroup }
            : {}),
        }
      : undefined;

    setErrorMsg(null);
    setSavedExam(null);
    setSavedStudyDoc(null);
    setExportNotice(null);
    setLoadingStep(targetType);

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: targetType,
          documentType: targetType,
          ...(targetType === "lesson_plan"
            ? { bookSeries: specToSend?.bookSeries || selectedBookSeries }
            : {}),
          prompt: trimmed || undefined,
          ...(specToSend ? { spec: specToSend } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data?.error?.message || "Không thể sinh tài liệu lúc này."
        );
      }

      startTransition(() => {
        setSpec(data.spec);
        setValidationWarnings(data.validation?.warnings || []);
        setDraftOrigin("ai");
        setPaperRevision((r) => r + 1);

        if (targetType === "worksheet") {
          setDraftWorksheet(data.worksheet);
          setDraftLessonPlan(null);
          setSuspectLessonSteps([]);
          setDraftQuestions([]);
        } else if (targetType === "lesson_plan") {
          setDraftLessonPlan(data.lessonPlan);
          setSuspectLessonSteps(data.validation?.suspectStepNames || []);
          setDraftWorksheet(null);
          setDraftQuestions([]);
        } else {
          setDraftTitle(data.exam.title);
          setDraftSubject(data.exam.subject);
          setDraftGrade(data.exam.grade);
          setDraftDuration(data.exam.durationMinutes);
          setDraftInstructions("");
          setDraftMatrix(data.exam.matrix || []);
          setDraftQuestions(data.exam.questions || []);
          setDraftWorksheet(null);
          setDraftLessonPlan(null);
          setSuspectLessonSteps([]);
        }
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Không thể sinh tài liệu lúc này."
      );
    } finally {
      setLoadingStep(null);
    }
  };

  const handleSaveStudyDoc = () => {
    if (draftWorksheet) {
      const doc: SavedStudyDocument = {
        id: `ws-${Date.now()}`,
        documentType: "worksheet",
        createdAt: new Date().toISOString().slice(0, 10),
        title: draftWorksheet.title.trim() || "Phiếu bài tập AI",
        subject: draftWorksheet.subject || "Tổng hợp",
        grade: draftWorksheet.grade || "Lớp 10",
        warnings: validationWarnings,
        worksheet: draftWorksheet,
      };
      setSavedDocs(saveStudyDocument(doc));
      setSavedStudyDoc(doc);
      recordTeacherActivity({
        subject: doc.subject,
        grade: doc.grade,
        mode: "worksheet",
      });
      setTeacherPrefs(getTeacherPreferences());
      setRecentShortcuts(getRecentDocumentShortcuts(2));
      setToast({
        visible: true,
        tone: "success",
        message: "Đã lưu Phiếu bài tập vào thư viện.",
        action: {
          label: "Xem trước A4",
          onClick: () =>
            setPrintPreviewDoc({ kind: "worksheet", data: draftWorksheet }),
        },
      });
      return;
    }

    if (draftLessonPlan) {
      const doc: SavedStudyDocument = {
        id: `lp-${Date.now()}`,
        documentType: "lesson_plan",
        createdAt: new Date().toISOString().slice(0, 10),
        title: draftLessonPlan.title.trim() || "Giáo án GDPT 2018",
        subject: draftLessonPlan.subject || "Tổng hợp",
        grade: draftLessonPlan.grade || "Lớp 10",
        bookSeries: draftLessonPlan.bookSeries,
        warnings: validationWarnings,
        lessonPlan: draftLessonPlan,
      };
      setSavedDocs(saveStudyDocument(doc));
      setSavedStudyDoc(doc);
      recordTeacherActivity({
        subject: doc.subject,
        grade: doc.grade,
        mode: "lesson_plan",
      });
      setTeacherPrefs(getTeacherPreferences());
      setRecentShortcuts(getRecentDocumentShortcuts(2));
      setToast({
        visible: true,
        tone: "success",
        message: "Đã lưu Giáo án GDPT 2018 vào thư viện.",
        action: {
          label: "Xem trước A4",
          onClick: () =>
            setPrintPreviewDoc({ kind: "lesson_plan", data: draftLessonPlan }),
        },
      });
    }
  };

  const toggleSpecQuestionType = (qType: QuestionType) => {
    if (!spec) return;
    const exists = spec.questionTypes.includes(qType);
    const next = exists
      ? spec.questionTypes.filter((t) => t !== qType)
      : [...spec.questionTypes, qType];
    setSpec({
      ...spec,
      questionTypes: next as GenerationSpec["questionTypes"],
    });
  };

  const handleSaveAndPublish = () => {
    if (draftQuestions.length === 0) return;
    const newExam: Exam = {
      id: `custom-${Date.now()}`,
      code: generateExamCode((draftSubject || "EX").slice(0, 2)),
      title: draftTitle.trim() || "Đề kiểm tra AI",
      subject: draftSubject || "Tổng hợp",
      grade: draftGrade || "Lớp 10",
      curriculum: "GDPT 2018",
      durationMinutes: Math.max(5, Number(draftDuration) || 15),
      description:
        draftInstructions.trim() ||
        `Đề thi ${draftSubject} (${draftGrade}) soạn trong Studio.`,
      createdBy: "Giáo viên",
      createdAt: new Date().toISOString().slice(0, 10),
      isPublic: true,
      isSeeded: false,
      questions: draftQuestions,
    };

    const nextExams = saveExam(newExam);
    setExams(nextExams);
    setSavedExam(newExam);
    recordTeacherActivity({
      subject: newExam.subject,
      grade: newExam.grade,
      mode: studioMode,
    });
    setTeacherPrefs(getTeacherPreferences());
    setRecentShortcuts(getRecentDocumentShortcuts(2));
    setToast({
      visible: true,
      tone: "success",
      message: `Đã lưu đề thi (mã ${newExam.code}) vào thư viện.`,
      action: {
        label: "Xem trước A4",
        onClick: () => setPrintPreviewDoc(getExamPreviewDoc()),
      },
    });
  };

  const getExamPreviewDoc = (): PrintPreviewDocument => ({
    kind: "exam",
    data: {
      title: draftTitle.trim() || "Đề kiểm tra",
      subject: draftSubject || "Tổng hợp",
      grade: draftGrade || "Lớp 10",
      durationMinutes: Math.max(5, Number(draftDuration) || 15),
      matrix: draftMatrix,
      questions: draftQuestions,
    },
  });

  const handleExportDocx = async (
    targetDoc: PrintPreviewDocument,
    options: DocxExportOptions = {
      includeAnswers: true,
      includeExplanations: true,
    }
  ) => {
    setExportingDocx(true);
    setErrorMsg(null);
    setExportNotice(null);

    try {
      const {
        buildExamDocx,
        buildLessonPlanDocx,
        buildWorksheetDocx,
        downloadDocx,
      } = await import("@/lib/export/docx-exporter");

      const built =
        targetDoc.kind === "exam"
          ? buildExamDocx(targetDoc.data, options)
          : targetDoc.kind === "worksheet"
          ? buildWorksheetDocx(targetDoc.data, options)
          : buildLessonPlanDocx(targetDoc.data);

      await downloadDocx(built.doc, built.filename);
      setExportNotice(
        built.warnings.length > 0
          ? {
              type: "warning",
              text: `Đã tải ${built.filename}. ${built.warnings[0]}`,
            }
          : {
              type: "info",
              text: `Đã xuất và tải xuống file Word: ${built.filename}`,
            }
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Không thể xuất file Word: ${err.message}`
          : "Không thể xuất file Word (.docx) lúc này."
      );
    } finally {
      setExportingDocx(false);
    }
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
            (s, sub) =>
              s + (sub.maxScore > 0 ? sub.totalScore / sub.maxScore : 0),
            0
          ) /
            submissions.length) *
            100
        )
      : 0;

  const tabs: Array<{
    id: StudioTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "create", label: "Soạn tài liệu", icon: FilePlus2 },
    {
      id: "exams",
      label: `Quản lý đề & tài liệu (${exams.length + savedDocs.length})`,
      icon: FolderKanban,
    },
    {
      id: "reports",
      label: `Báo cáo điểm (${submissions.length})`,
      icon: BarChart3,
    },
  ];

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number
  ) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const nextIdx =
      e.key === "ArrowRight"
        ? (idx + 1) % tabs.length
        : (idx - 1 + tabs.length) % tabs.length;
    startTransition(() => setActiveTab(tabs[nextIdx].id));
  };

  return (
    <>
      <div
        className={
          printPreviewDoc
            ? "no-print flex min-h-screen flex-col"
            : "flex min-h-screen flex-col"
        }
      >
        <Navbar />

        <main
          id="main-content"
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
        >
          {/* Studio Header */}
          <div className="flex flex-col justify-between gap-3 border-b border-[#DCE2EC] pb-5 md:flex-row md:items-end">
            <div>
              <p className="text-[13px] font-semibold text-[#243B9A]">
                Bàn soạn bài · Miễn phí cho giáo viên
              </p>
              <h1 className="mt-1 font-serif text-[28px] font-bold leading-tight text-[#1B2B5B] sm:text-[36px]">
                Sổ Soạn Bài & Khảo Thí
              </h1>
            </div>

            <div className="no-print -mx-1 flex overflow-x-auto pb-1 sm:mx-0 sm:pb-0">
              <div className="inline-flex gap-2 px-1" role="tablist">
                {tabs.map((tab, idx) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                      onClick={() =>
                        startTransition(() => setActiveTab(tab.id))
                      }
                      className={`touch-press inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border px-4 py-2 text-[15px] font-semibold ${
                        active
                          ? "border-[#17352E] bg-[#17352E] text-white"
                          : "border-[#DCE2EC] bg-white text-[#1B2B5B] hover:border-[#94A3B8]"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <ViewTransition enter="vt-fade" exit="vt-fade" default="none">
            {activeTab === "create" && (
              <div key="tab-create">
                {recentShortcuts.length > 0 && (
                  <div className="no-print mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-[#DCE2EC] bg-white px-3.5 py-2.5">
                    <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#17352E]">
                      <Clock className="h-4 w-4" />
                      Gần đây:
                    </span>
                    <div className="no-scrollbar flex flex-1 items-center gap-2 overflow-x-auto">
                      {recentShortcuts.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            if (item.kind === "exam") {
                              setActiveTab("exams");
                            } else {
                              const found = savedDocs.find((d) => d.id === item.id);
                              if (found) {
                                startTransition(() => {
                                  setStudioMode(found.documentType);
                                  setValidationWarnings(found.warnings || []);
                                  setSavedStudyDoc(found);
                                  setDraftOrigin("ai");
                                  setDraftQuestions([]);
                                  setPaperRevision((r) => r + 1);
                                  if (found.documentType === "worksheet") {
                                    setDraftWorksheet(found.worksheet);
                                    setDraftLessonPlan(null);
                                  } else {
                                    setDraftLessonPlan(found.lessonPlan);
                                    setDraftWorksheet(null);
                                  }
                                });
                              }
                            }
                          }}
                          className="touch-press inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg border border-[#DCE2EC] bg-[#F4F6F9] px-3 py-1.5 text-[13px] font-medium text-[#1B2B5B] hover:border-[#243B9A] hover:bg-white"
                        >
                          <span className="max-w-[200px] truncate font-semibold">
                            {item.title}
                          </span>
                          <span className="text-[#64748B]">· {item.subtitle}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
                {/* Vùng làm việc bên trái */}
                <div className="no-print space-y-5 lg:col-span-5">
                  <section className="rounded-2xl border border-[#DCE2EC] bg-white p-5 sm:p-6">
                    <DocumentTypeSelector
                      value={studioMode}
                      onChange={handleSelectStudioMode}
                    />

                    {studioMode !== "from_existing" && (
                      <PromptComposer
                        selectedDocType={selectedDocType}
                        selectedBookSeries={selectedBookSeries}
                        onChangeBookSeries={setSelectedBookSeries}
                        selectedAbilityGroup={selectedAbilityGroup}
                        onChangeAbilityGroup={setSelectedAbilityGroup}
                        prompt={prompt}
                        onChangePrompt={setPrompt}
                        onPickChip={(chipPrompt, bookSeries) => {
                          setPrompt(chipPrompt);
                          if (bookSeries) setSelectedBookSeries(bookSeries);
                          setSpec(null);
                          setErrorMsg(null);
                        }}
                        recentSubjects={teacherPrefs.recentSubjects}
                        recentGrades={teacherPrefs.recentGrades}
                        errorMsg={errorMsg}
                        onRetry={() =>
                          spec
                            ? handleGenerateDocument(spec)
                            : handleGenerateDocument(null)
                        }
                        loadingStep={loadingStep}
                        hasSpec={Boolean(spec)}
                        onAnalyzeSpec={handleAnalyzeSpec}
                        onGenerateNow={() => handleGenerateDocument(null)}
                      />
                    )}
                  </section>

                  {studioMode === "from_existing" && (
                    <ManualExamBuilder onConfirmExam={handleConfirmManualExam} />
                  )}

                  {studioMode !== "from_existing" && spec && (
                    <SpecEditorCard
                      spec={spec}
                      onChangeSpec={setSpec}
                      onChangeBookSeries={setSelectedBookSeries}
                      onToggleQuestionType={toggleSpecQuestionType}
                      loadingStep={loadingStep}
                      onGenerateFromSpec={() => handleGenerateDocument(spec)}
                    />
                  )}
                </div>

                {/* Tờ giấy A4 bên phải */}
                <div className="lg:col-span-7">
                  {loadingStep !== null ? (
                    <StudioSkeleton step={loadingStep} />
                  ) : (
                    <ViewTransition
                      key={paperRevision}
                      enter="vt-paper-reveal"
                      exit="vt-fade"
                      default="none"
                    >
                      <div>
                        <A4PaperWorkspace
                        studioMode={studioMode}
                        draftOrigin={draftOrigin}
                        exportingDocx={exportingDocx}
                        exportNotice={exportNotice}
                        validationWarnings={validationWarnings}
                        copiedCode={copiedCode}
                        onCopyCode={copyCode}
                        onClearDraft={handleClearDraft}
                        draftTitle={draftTitle}
                        onChangeDraftTitle={setDraftTitle}
                        draftDuration={draftDuration}
                        onChangeDraftDuration={setDraftDuration}
                        draftMatrix={draftMatrix}
                        draftQuestions={draftQuestions}
                        onChangeQuestions={setDraftQuestions}
                        savedExam={savedExam}
                        onSaveExam={handleSaveAndPublish}
                        onExportExamDocx={() =>
                          handleExportDocx(getExamPreviewDoc())
                        }
                        onPreviewExamA4={() =>
                          setPrintPreviewDoc(getExamPreviewDoc())
                        }
                        draftWorksheet={draftWorksheet}
                        onChangeWorksheet={setDraftWorksheet}
                        onExportWorksheetDocx={() =>
                          draftWorksheet &&
                          handleExportDocx({
                            kind: "worksheet",
                            data: draftWorksheet,
                          })
                        }
                        onPreviewWorksheetA4={() =>
                          draftWorksheet &&
                          setPrintPreviewDoc({
                            kind: "worksheet",
                            data: draftWorksheet,
                          })
                        }
                        draftLessonPlan={draftLessonPlan}
                        onChangeLessonPlan={setDraftLessonPlan}
                        suspectLessonSteps={suspectLessonSteps}
                        onExportLessonPlanDocx={() =>
                          draftLessonPlan &&
                          handleExportDocx({
                            kind: "lesson_plan",
                            data: draftLessonPlan,
                          })
                        }
                        onPreviewLessonPlanA4={() =>
                          draftLessonPlan &&
                          setPrintPreviewDoc({
                            kind: "lesson_plan",
                            data: draftLessonPlan,
                          })
                        }
                        savedStudyDoc={savedStudyDoc}
                        onSaveStudyDoc={handleSaveStudyDoc}
                      />
                      </div>
                    </ViewTransition>
                  )}
                </div>
              </div>
              </div>
            )}

            {activeTab === "exams" && (
              <div key="tab-exams">
                <StudioLibraryTab
                  exams={exams}
                  savedDocs={savedDocs}
                  copiedCode={copiedCode}
                  onCopyCode={copyCode}
                  onDeleteExam={(id) => setExams(deleteExam(id))}
                  onOpenStudyDoc={(doc) => {
                    startTransition(() => {
                      setStudioMode(doc.documentType);
                      setValidationWarnings(doc.warnings || []);
                      setSavedStudyDoc(doc);
                      setDraftOrigin("ai");
                      setDraftQuestions([]);
                      setPaperRevision((r) => r + 1);
                      if (doc.documentType === "worksheet") {
                        setDraftWorksheet(doc.worksheet);
                        setDraftLessonPlan(null);
                      } else {
                        setDraftLessonPlan(doc.lessonPlan);
                        setDraftWorksheet(null);
                      }
                      setActiveTab("create");
                    });
                  }}
                  onDeleteStudyDoc={(id) => setSavedDocs(deleteStudyDocument(id))}
                />
              </div>
            )}

            {activeTab === "reports" && (
              <div key="tab-reports">
                <StudioReportsTab
                  submissions={submissions}
                  avgPercent={avgPercent}
                />
              </div>
            )}
          </ViewTransition>
        </main>

        <Footer />
      </div>

      {printPreviewDoc && (
        <PrintPreviewModal
          document={printPreviewDoc}
          exporting={exportingDocx}
          onClose={() => setPrintPreviewDoc(null)}
          onExportDocx={(opts) => handleExportDocx(printPreviewDoc, opts)}
        />
      )}

      <ActionToast
        visible={toast.visible}
        tone={toast.tone}
        message={toast.message}
        action={toast.action}
        onDismiss={() => setToast((prev) => ({ ...prev, visible: false }))}
      />
    </>
  );
}

export default function StudioPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F4F6F9]">
          <Loader2 className="h-6 w-6 animate-spin text-[#243B9A]" />
        </div>
      }
    >
      <StudioContent />
    </Suspense>
  );
}
