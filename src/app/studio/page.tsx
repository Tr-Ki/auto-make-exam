"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import {
  ConfirmedManualExamResult,
  ManualExamBuilder,
} from "@/components/ManualExamBuilder";
import { MathText } from "@/components/MathText";
import {
  PrintPreviewDocument,
  PrintPreviewModal,
} from "@/components/PrintPreviewModal";
import {
  buildExamDocx,
  buildLessonPlanDocx,
  buildWorksheetDocx,
  DocxExportOptions,
  downloadDocx,
} from "@/lib/export/docx-exporter";
import { hasMathSyntax } from "@/lib/math/parse-math";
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
  Exam,
  ExamSubmission,
  Question,
  QUESTION_TYPE_META,
  QuestionType,
} from "@/types/exam";
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  Check,
  ClipboardList,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FilePlus2,
  FileText,
  FolderKanban,
  Loader2,
  Printer,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Zap,
} from "lucide-react";

type StudioTab = "create" | "exams" | "reports";
type StudioMode = DocumentType | "from_existing";

interface MatrixRow {
  topic: string;
  nhanBietCount: number;
  thongHieuCount: number;
  vanDungCount: number;
  vanDungCaoCount: number;
  totalPoints: number;
}

const DOCUMENT_TYPE_OPTIONS: Array<{
  id: StudioMode;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "exam",
    label: "Đề thi",
    desc: "Ma trận 4 mức độ, thang điểm, đáp án",
    icon: FileText,
  },
  {
    id: "worksheet",
    label: "Phiếu bài tập",
    desc: "Bám kỹ năng, phân hóa cơ bản - nâng cao",
    icon: ClipboardList,
  },
  {
    id: "lesson_plan",
    label: "Giáo án",
    desc: "Chuẩn GDPT 2018 · 4 hoạt động CV 5512",
    icon: BookOpen,
  },
  {
    id: "from_existing",
    label: "Tạo từ câu hỏi có sẵn",
    desc: "Nhập thủ công hoặc tải file câu hỏi và đáp án",
    icon: SlidersHorizontal,
  },
];

const BOOK_SERIES_OPTIONS: Array<{ value: BookSeries; label: string }> = [
  { value: "ket_noi_tri_thuc", label: "Kết nối tri thức với cuộc sống" },
  { value: "chan_troi_sang_tao", label: "Chân trời sáng tạo" },
  { value: "canh_dieu", label: "Cánh diều" },
  { value: "khac", label: "Khác / Tự chọn" },
];

const BOOK_SERIES_LABELS: Record<BookSeries, string> = {
  ket_noi_tri_thuc: "Kết nối tri thức với cuộc sống",
  chan_troi_sang_tao: "Chân trời sáng tạo",
  canh_dieu: "Cánh diều",
  khac: "Khác / Tự chọn",
};

const WORKSHEET_LEVEL_META: Record<
  "co_ban" | "trung_binh" | "nang_cao",
  { label: string; badgeClass: string }
> = {
  co_ban: {
    label: "Cơ bản",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  trung_binh: {
    label: "Trung bình",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
  },
  nang_cao: {
    label: "Nâng cao",
    badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
  },
};

const LESSON_STEP_LABELS: Record<string, string> = {
  khoi_dong: "1. Khởi động",
  hinh_thanh_kien_thuc: "2. Hình thành kiến thức",
  luyen_tap: "3. Luyện tập",
  van_dung: "4. Vận dụng",
};

const SAMPLE_PROMPTS_BY_TYPE: Record<
  DocumentType,
  Array<{ label: string; prompt: string; bookSeries?: BookSeries }>
> = {
  exam: [
    {
      label: "Toán 10 · 15 phút",
      prompt:
        "Tạo đề kiểm tra 15 phút Toán lớp 10 về Hàm số bậc hai, gồm 6 câu kết hợp trắc nghiệm, đúng/sai, trả lời ngắn và tự luận.",
    },
    {
      label: "Tiếng Anh 8 · 45 phút",
      prompt:
        "Tạo đề kiểm tra 45 phút Tiếng Anh lớp 8 chủ đề Environment, gồm 10 câu đa dạng trắc nghiệm, đúng/sai, trả lời ngắn và viết đoạn văn.",
    },
    {
      label: "Vật lý 11 · Dao động",
      prompt:
        "Tạo đề kiểm tra 15 phút Vật lý lớp 11 về Dao động điều hòa, 6 câu gồm trắc nghiệm, đúng/sai và bài toán tính toán.",
    },
    {
      label: "Lịch sử 12 · 15 phút",
      prompt:
        "Tạo đề kiểm tra 15 phút Lịch sử lớp 12 về Cách mạng tháng Tám 1945, 6 câu gồm trắc nghiệm, đúng/sai 4 ý và câu tự luận ngắn.",
    },
  ],
  worksheet: [
    {
      label: "Toán 10 · Bất phương trình",
      prompt:
        "Tạo phiếu bài tập Toán lớp 10 kỹ năng giải bất phương trình bậc hai một ẩn, gồm 6 bài phân hóa cơ bản, trung bình, nâng cao kèm gợi ý và đáp án.",
    },
    {
      label: "Tiếng Anh 7 · Thì hiện tại đơn",
      prompt:
        "Tạo phiếu bài tập Tiếng Anh lớp 7 rèn kỹ năng chia động từ thì Hiện tại đơn và Hiện tại tiếp diễn, gồm 6 bài phân hóa mức độ.",
    },
    {
      label: "Hóa học 9 · Oxit & Axit",
      prompt:
        "Tạo phiếu bài tập Hóa học lớp 9 về viết và cân bằng phương trình phản ứng của Oxit và Axit, 6 bài tập kèm gợi ý giải.",
    },
  ],
  lesson_plan: [
    {
      label: "Toán 10 · Kết nối tri thức",
      prompt:
        "Soạn giáo án GDPT 2018 môn Toán lớp 10 bộ sách Kết nối tri thức, bài Hàm số bậc hai, thời lượng 45 phút với đủ 4 hoạt động.",
      bookSeries: "ket_noi_tri_thuc",
    },
    {
      label: "Ngữ văn 6 · Chân trời sáng tạo",
      prompt:
        "Soạn giáo án GDPT 2018 môn Ngữ văn lớp 6 bộ sách Chân trời sáng tạo, bài Đọc hiểu văn bản Thánh Gióng, thời lượng 45 phút.",
      bookSeries: "chan_troi_sang_tao",
    },
    {
      label: "KHTN 8 · Cánh diều",
      prompt:
        "Soạn giáo án GDPT 2018 môn Khoa học tự nhiên lớp 8 bộ sách Cánh diều, bài Áp suất trên một bề mặt, thời lượng 45 phút.",
      bookSeries: "canh_dieu",
    },
  ],
};

const STEP_A_QUESTION_GROUPS: Array<{
  id: QuestionType;
  label: string;
}> = [
  { id: "mcq_single", label: "Trắc nghiệm" },
  { id: "true_false", label: "Đúng / Sai" },
  { id: "short_answer", label: "Trả lời ngắn" },
  { id: "essay", label: "Tự luận" },
];

function StudioContent() {
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as StudioTab) || "create";

  const [activeTab, setActiveTab] = useState<StudioTab>(
    ["create", "exams", "reports"].includes(initialTab) ? initialTab : "create"
  );

  // Step (a) + (b) + (existing): Studio Mode + Document Type + Prompt -> Spec -> Generate
  const [studioMode, setStudioMode] = useState<StudioMode>("exam");
  const selectedDocType: DocumentType =
    studioMode === "from_existing" ? "exam" : studioMode;
  const setSelectedDocType = (nextType: DocumentType) => setStudioMode(nextType);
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
  const [draftTitle, setDraftTitle] = useState("");
  const [draftSubject, setDraftSubject] = useState("");
  const [draftGrade, setDraftGrade] = useState("");
  const [draftDuration, setDraftDuration] = useState(15);
  const [draftInstructions, setDraftInstructions] = useState("");
  const [draftMatrix, setDraftMatrix] = useState<MatrixRow[]>([]);
  const [draftQuestions, setDraftQuestions] = useState<Question[]>([]);
  const [validationWarnings, setValidationWarnings] = useState<string[]>([]);
  const [lastUsage, setLastUsage] = useState<{
    inputTokens: number;
    outputTokens: number;
    provider: string;
  } | null>(null);
  const [savedExam, setSavedExam] = useState<Exam | null>(null);

  // Generated Worksheet & Lesson Plan preview (Bước b)
  const [draftWorksheet, setDraftWorksheet] = useState<
    (Omit<Phase2WorksheetOutput, "exercises"> & {
      exercises: StoredWorksheetExercise[];
    }) | null
  >(null);
  const [draftLessonPlan, setDraftLessonPlan] =
    useState<Phase2LessonPlanOutput | null>(null);
  const [suspectLessonSteps, setSuspectLessonSteps] = useState<string[]>([]);
  const [savedStudyDoc, setSavedStudyDoc] = useState<SavedStudyDocument | null>(
    null
  );

  // Library & Reports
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

  useEffect(() => {
    setExams(getExams());
    setSavedDocs(getSavedDocuments());
    setSubmissions(getSubmissions());
  }, []);

  const handleSelectStudioMode = (nextMode: StudioMode) => {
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
  };

  const handleConfirmManualExam = (result: ConfirmedManualExamResult) => {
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
    setLastUsage({
      inputTokens: 0,
      outputTokens: 0,
      provider: "manual",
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
      setSpec(nextSpec);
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

      setSpec(data.spec);
      setValidationWarnings(data.validation?.warnings || []);
      setLastUsage({
        inputTokens: data.usage?.inputTokens ?? 0,
        outputTokens: data.usage?.outputTokens ?? 0,
        provider: data.provider || "server",
      });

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
        setDraftMatrix(data.exam.matrix || []);
        setDraftQuestions(data.exam.questions || []);
        setDraftWorksheet(null);
        setDraftLessonPlan(null);
        setSuspectLessonSteps([]);
      }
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

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {/* Studio Header */}
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-center">
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-blue-600">
              AI Studio · Không cần đăng nhập
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
              Soạn Tài Liệu Dạy Học Bằng AI (Miễn phí cho Giáo viên)
            </h1>
          </div>

          <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800">
            <span className="h-2 w-2 rounded-full bg-emerald-600" />
            Server AI sẵn sàng · Đề thi · Phiếu bài tập · Giáo án GDPT 2018
          </div>
        </div>

        {/* Tabs */}
        <div className="no-print mt-6 flex flex-wrap gap-2" role="tablist">
          {[
            { id: "create", label: "Tạo bằng AI", icon: FilePlus2 },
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
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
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

        {/* TAB 1: TẠO BẰNG AI (ĐỀ THI · PHIẾU BÀI TẬP · GIÁO ÁN) */}
        {activeTab === "create" && (
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Left Column: Document Type + Prompt + Spec Editor */}
            <div className="no-print space-y-6 lg:col-span-5">
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                {/* 4 Document Types Selector */}
                <div className={studioMode === "from_existing" ? "" : "mb-4"}>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                    Chọn loại tài liệu
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {DOCUMENT_TYPE_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const active = studioMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handleSelectStudioMode(opt.id)}
                          className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition ${
                            active
                              ? "border-blue-600 bg-blue-50 text-blue-900 shadow-xs"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex items-center gap-1.5 text-xs font-bold">
                            <Icon
                              className={`h-3.5 w-3.5 shrink-0 ${
                                active ? "text-blue-600" : "text-slate-500"
                              }`}
                            />
                            <span>{opt.label}</span>
                          </div>
                          <span className="mt-1 line-clamp-2 text-[10px] leading-tight text-slate-500">
                            {opt.desc}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {studioMode !== "from_existing" && (
                  <>
                {/* Extra quick options per doc type */}
                {selectedDocType === "lesson_plan" && (
                  <div className="mb-4">
                    <label
                      htmlFor="book-series-select"
                      className="mb-1 block text-xs font-semibold text-slate-700"
                    >
                      Bộ sách giáo khoa (GDPT 2018)
                    </label>
                    <select
                      id="book-series-select"
                      value={selectedBookSeries}
                      onChange={(e) =>
                        setSelectedBookSeries(e.target.value as BookSeries)
                      }
                      className="w-full rounded-xl border border-slate-300 bg-[#FAF9F6] px-3 py-2 text-xs font-medium text-slate-900 outline-none focus:border-blue-600"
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
                  <div className="mb-4">
                    <label
                      htmlFor="ability-group-select"
                      className="mb-1 block text-xs font-semibold text-slate-700"
                    >
                      Mức năng lực trọng tâm (tùy chọn)
                    </label>
                    <select
                      id="ability-group-select"
                      value={selectedAbilityGroup}
                      onChange={(e) =>
                        setSelectedAbilityGroup(
                          e.target.value as AbilityGroup | ""
                        )
                      }
                      className="w-full rounded-xl border border-slate-300 bg-[#FAF9F6] px-3 py-2 text-xs font-medium text-slate-900 outline-none focus:border-blue-600"
                    >
                      <option value="">Đa trình độ (Cơ bản + Trung bình + Nâng cao)</option>
                      <option value="yeu">Nhóm Cần củng cố (Yếu)</option>
                      <option value="trung_binh">Nhóm Trung bình</option>
                      <option value="kha">Nhóm Khá</option>
                      <option value="gioi">Nhóm Nâng cao (Giỏi)</option>
                    </select>
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-slate-900">
                    1. Mô tả{" "}
                    {selectedDocType === "worksheet"
                      ? "phiếu bài tập"
                      : selectedDocType === "lesson_plan"
                      ? "giáo án GDPT 2018"
                      : "đề thi"}{" "}
                    cần tạo
                  </h2>
                  <span className="font-mono text-xs text-slate-500">
                    {prompt.length}/1500
                  </span>
                </div>

                <label htmlFor="ai-prompt-input" className="sr-only">
                  Nhập yêu cầu tạo tài liệu bằng ngôn ngữ tự nhiên
                </label>
                <textarea
                  id="ai-prompt-input"
                  rows={4}
                  maxLength={1500}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder={
                    selectedDocType === "worksheet"
                      ? "Ví dụ: Tạo phiếu bài tập Toán 10 kỹ năng giải bất phương trình bậc hai, 6 bài phân hóa cơ bản đến nâng cao..."
                      : selectedDocType === "lesson_plan"
                      ? "Ví dụ: Soạn giáo án GDPT 2018 môn Ngữ văn lớp 6 bộ sách Chân trời sáng tạo, bài Thánh Gióng, 45 phút..."
                      : "Ví dụ: Tạo đề kiểm tra 15 phút Toán 10 về Hàm số bậc hai, 6 câu gồm trắc nghiệm, đúng/sai, trả lời ngắn và tự luận..."
                  }
                  className="mt-3 w-full rounded-xl border border-slate-300 bg-[#FAF9F6] p-3.5 text-sm leading-relaxed text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                />

                {/* Sample Prompt Chips */}
                <div className="mt-3">
                  <p className="mb-2 text-xs font-semibold text-slate-600">
                    Gợi ý mẫu:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {SAMPLE_PROMPTS_BY_TYPE[selectedDocType].map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => {
                          setPrompt(chip.prompt);
                          if (chip.bookSeries) {
                            setSelectedBookSeries(chip.bookSeries);
                          }
                          setSpec(null);
                          setErrorMsg(null);
                        }}
                        className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 transition hover:border-blue-400 hover:bg-blue-50 hover:text-blue-800"
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    aria-live="polite"
                    className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={loadingStep !== null}
                    onClick={handleAnalyzeSpec}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    {loadingStep === "spec" ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Đang phân tích...
                      </>
                    ) : (
                      <>
                        <SlidersHorizontal className="h-4 w-4 text-blue-600" />
                        Phân tích Spec
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={loadingStep !== null}
                    onClick={() => handleGenerateDocument(null)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-50"
                  >
                    {loadingStep !== null && loadingStep !== "spec" && !spec ? (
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
                  </>
                )}
              </section>

              {studioMode === "from_existing" && (
                <ManualExamBuilder onConfirmExam={handleConfirmManualExam} />
              )}

              {/* Editable Spec Card (Step 1 -> Step 2) */}
              {studioMode !== "from_existing" && spec && (
                <section className="rounded-2xl border border-blue-200 bg-white p-6 shadow-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h2 className="text-base font-bold text-slate-900">
                      2. Đặc tả{" "}
                      {spec.documentType === "worksheet"
                        ? "Phiếu bài tập"
                        : spec.documentType === "lesson_plan"
                        ? "Giáo án GDPT 2018"
                        : "đề thi"}{" "}
                      (Spec)
                    </h2>
                    <span className="rounded-md bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-blue-700">
                      Chỉnh nhanh
                    </span>
                  </div>

                  <div className="mt-4 space-y-3.5 text-sm">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="spec-subject"
                          className="mb-1 block text-xs font-semibold text-slate-700"
                        >
                          Môn học
                        </label>
                        <input
                          id="spec-subject"
                          type="text"
                          value={spec.subject}
                          onChange={(e) =>
                            setSpec({ ...spec, subject: e.target.value })
                          }
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="spec-grade"
                          className="mb-1 block text-xs font-semibold text-slate-700"
                        >
                          Khối / Lớp
                        </label>
                        <input
                          id="spec-grade"
                          type="text"
                          value={spec.grade}
                          onChange={(e) =>
                            setSpec({ ...spec, grade: e.target.value })
                          }
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="spec-topic"
                        className="mb-1 block text-xs font-semibold text-slate-700"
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
                        onChange={(e) =>
                          setSpec({ ...spec, topic: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
                      />
                    </div>

                    {spec.documentType === "lesson_plan" ? (
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="spec-book-series"
                            className="mb-1 block text-xs font-semibold text-slate-700"
                          >
                            Bộ sách giáo khoa
                          </label>
                          <select
                            id="spec-book-series"
                            value={spec.bookSeries || selectedBookSeries}
                            onChange={(e) => {
                              const val = e.target.value as BookSeries;
                              setSelectedBookSeries(val);
                              setSpec({ ...spec, bookSeries: val });
                            }}
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600"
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
                            className="mb-1 block text-xs font-semibold text-slate-700"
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
                              setSpec({
                                ...spec,
                                durationMinutes: Number(e.target.value) || 45,
                              })
                            }
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="spec-duration"
                            className="mb-1 block text-xs font-semibold text-slate-700"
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
                              setSpec({
                                ...spec,
                                durationMinutes: Number(e.target.value),
                              })
                            }
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="spec-qcount"
                            className="mb-1 block text-xs font-semibold text-slate-700"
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
                              setSpec({
                                ...spec,
                                questionCount: Math.min(
                                  spec.documentType === "worksheet" ? 25 : 30,
                                  Math.max(1, Number(e.target.value) || 1)
                                ),
                              })
                            }
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
                          />
                        </div>
                      </div>
                    )}

                    {spec.documentType === "exam" && (
                      <>
                        <div>
                          <p className="mb-1.5 text-xs font-semibold text-slate-700">
                            Tỷ lệ 4 mức độ (%) — Tổng:{" "}
                            <span className="font-mono">
                              {spec.difficultyMix.nhanBietPct +
                                spec.difficultyMix.thongHieuPct +
                                spec.difficultyMix.vanDungPct +
                                spec.difficultyMix.vanDungCaoPct}
                              %
                            </span>
                          </p>
                          <div className="grid grid-cols-4 gap-2 text-xs">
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
                                  className="mb-1 block truncate text-[11px] text-slate-600"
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
                                    setSpec({
                                      ...spec,
                                      difficultyMix: {
                                        ...spec.difficultyMix,
                                        [lvl.key]: Number(e.target.value) || 0,
                                      },
                                    })
                                  }
                                  className="w-full rounded-lg border border-slate-300 px-2 py-1.5 font-mono text-xs outline-none focus:border-blue-600"
                                />
                              </div>
                            ))}
                          </div>
                        </div>

                        <div>
                          <p className="mb-1.5 text-xs font-semibold text-slate-700">
                            Dạng câu hỏi (4 dạng Bước a)
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {STEP_A_QUESTION_GROUPS.map((grp) => {
                              const active = spec.questionTypes.includes(grp.id);
                              return (
                                <button
                                  key={grp.id}
                                  type="button"
                                  onClick={() => toggleSpecQuestionType(grp.id)}
                                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                                    active
                                      ? "border-blue-600 bg-blue-600 text-white"
                                      : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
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
                      disabled={loadingStep !== null}
                      onClick={() => handleGenerateDocument(spec)}
                      className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {loadingStep !== null && loadingStep !== "spec" ? (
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
              )}
            </div>

            {/* Right Column: Generated Document Preview */}
            <div className="space-y-5 lg:col-span-7">
              {!draftWorksheet &&
              !draftLessonPlan &&
              draftQuestions.length === 0 ? (
                <div className="flex h-full min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
                  <Sparkles className="h-10 w-10 text-blue-600" />
                  <h3 className="mt-3 text-base font-bold text-slate-900">
                    Bản nháp{" "}
                    {studioMode === "from_existing"
                      ? "Bài kiểm tra từ câu hỏi có sẵn"
                      : selectedDocType === "worksheet"
                      ? "Phiếu bài tập"
                      : selectedDocType === "lesson_plan"
                      ? "Giáo án GDPT 2018"
                      : "Đề thi"}{" "}
                    sẽ hiển thị tại đây
                  </h3>
                  <p className="mt-1 max-w-md text-sm text-slate-600">
                    {studioMode === "from_existing" ? (
                      <>
                        Nhập câu hỏi thủ công hoặc tải file ở cột bên trái, rồi
                        bấm <strong>Xác nhận dữ liệu & Tạo bài kiểm tra</strong>{" "}
                        để lưu, mở phòng thi, xuất DOCX hoặc in A4.
                      </>
                    ) : (
                      <>
                        Bấm <strong>Phân tích Spec</strong> để xem & chỉnh thông
                        số trước, hoặc bấm <strong>Sinh ngay</strong> để tạo tài
                        liệu chuẩn cấu trúc tức thì.
                      </>
                    )}
                  </p>
                </div>
              ) : draftWorksheet ? (
                <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                          Phiếu bài tập · Đã kiểm định Schema
                        </span>
                        {lastUsage && (
                          <span className="font-mono text-[11px] text-slate-500">
                            {lastUsage.provider === "manual"
                              ? "Từ câu hỏi có sẵn · Không gọi LLM"
                              : `${lastUsage.provider} · ${lastUsage.inputTokens} in / ${lastUsage.outputTokens} out tokens`}
                          </span>
                        )}
                      </div>
                      <h2 className="mt-1 text-lg font-bold text-slate-900">
                        Hiệu đính & Lưu Phiếu bài tập
                      </h2>
                    </div>

                    <div className="no-print flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={exportingDocx}
                        onClick={() =>
                          handleExportDocx({
                            kind: "worksheet",
                            data: draftWorksheet,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        <Download className="h-3.5 w-3.5 text-blue-600" />
                        Tải Word (.docx)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPrintPreviewDoc({
                            kind: "worksheet",
                            data: draftWorksheet,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Xem trước & In A4
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveStudyDoc}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Lưu Phiếu bài tập
                      </button>
                    </div>
                  </div>

                  {exportNotice && (
                    <div
                      role="status"
                      className={`no-print rounded-xl border p-3.5 text-xs font-medium ${
                        exportNotice.type === "warning"
                          ? "border-amber-300 bg-amber-50 text-amber-900"
                          : "border-blue-200 bg-blue-50 text-blue-900"
                      }`}
                    >
                      {exportNotice.text}
                    </div>
                  )}

                  {savedStudyDoc && savedStudyDoc.documentType === "worksheet" && (
                    <div className="no-print flex items-center justify-between rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-xs font-semibold text-emerald-900">
                      <span>
                        Đã lưu phiếu bài tập vào trình duyệt (mục Quản lý đề & tài liệu).
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="ws-title"
                        className="mb-1 block text-xs font-semibold text-slate-600"
                      >
                        Tiêu đề phiếu bài tập
                      </label>
                      <input
                        id="ws-title"
                        type="text"
                        value={draftWorksheet.title}
                        onChange={(e) =>
                          setDraftWorksheet({
                            ...draftWorksheet,
                            title: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold outline-none focus:border-blue-600"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="ws-skill"
                        className="mb-1 block text-xs font-semibold text-slate-600"
                      >
                        Kỹ năng / Bài học trọng tâm
                      </label>
                      <input
                        id="ws-skill"
                        type="text"
                        value={draftWorksheet.targetSkill}
                        onChange={(e) =>
                          setDraftWorksheet({
                            ...draftWorksheet,
                            targetSkill: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
                      />
                    </div>
                  </div>

                  {validationWarnings.length > 0 && (
                    <div
                      role="status"
                      className="no-print rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900"
                    >
                      <p className="font-bold">Lưu ý kiểm tra phiếu bài tập:</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4">
                        {validationWarnings.map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="rounded-xl border border-slate-200 bg-[#FAF9F6] p-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Mục tiêu cần đạt ({draftWorksheet.subject} · {draftWorksheet.grade})
                    </h3>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-slate-800">
                      {draftWorksheet.objectives.map((obj, idx) => (
                        <li key={idx}>
                          <MathText text={obj} />
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-4">
                    {draftWorksheet.exercises.map((ex, idx) => {
                      const lvlMeta = WORKSHEET_LEVEL_META[ex.level];
                      return (
                        <div
                          key={ex.id}
                          className={`rounded-xl border p-4 ${
                            ex.isSuspect
                              ? "border-amber-300 bg-amber-50/40"
                              : "border-slate-200 bg-[#FAF9F6]"
                          }`}
                        >
                          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-bold text-blue-700">
                                Bài {idx + 1}
                              </span>
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${lvlMeta.badgeClass}`}
                              >
                                {lvlMeta.label}
                              </span>
                              <span className="rounded bg-slate-200/70 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                {QUESTION_TYPE_META[ex.questionType]?.label ||
                                  ex.questionType}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                setDraftWorksheet({
                                  ...draftWorksheet,
                                  exercises: draftWorksheet.exercises.filter(
                                    (item) => item.id !== ex.id
                                  ),
                                })
                              }
                              className="no-print rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              aria-label={`Xóa bài ${idx + 1}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          <textarea
                            rows={2}
                            aria-label={`Nội dung bài ${idx + 1}`}
                            value={ex.prompt}
                            onChange={(e) =>
                              setDraftWorksheet({
                                ...draftWorksheet,
                                exercises: draftWorksheet.exercises.map((item) =>
                                  item.id === ex.id
                                    ? { ...item, prompt: e.target.value }
                                    : item
                                ),
                              })
                            }
                            className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm text-slate-800 outline-none focus:border-blue-600"
                          />

                          {hasMathSyntax(ex.prompt) && (
                            <div className="mt-1.5 rounded-lg border border-slate-200/80 bg-white px-3 py-2 text-sm text-slate-900">
                              <span className="mr-1.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                                KaTeX:
                              </span>
                              <MathText text={ex.prompt} />
                            </div>
                          )}

                          {ex.options && ex.options.length > 0 && (
                            <ul className="mt-2 grid grid-cols-1 gap-1 text-xs text-slate-700 sm:grid-cols-2">
                              {ex.options.map((o) => (
                                <li
                                  key={o.id}
                                  className="rounded border border-slate-100 bg-white px-2.5 py-1"
                                >
                                  <strong>{o.id}.</strong>{" "}
                                  <MathText text={o.text} />
                                </li>
                              ))}
                            </ul>
                          )}

                          {ex.hint && (
                            <p className="mt-2 text-xs text-blue-800">
                              <strong>Gợi ý:</strong>{" "}
                              <MathText text={ex.hint} />
                            </p>
                          )}
                          <p className="mt-1.5 text-xs font-semibold text-emerald-800">
                            Đáp án: <MathText text={ex.answer} />
                          </p>
                          <p className="mt-1 text-xs text-slate-600">
                            <strong>Hướng dẫn / Lời giải:</strong>{" "}
                            <MathText text={ex.explanation} />
                          </p>
                          {ex.isSuspect &&
                            ex.suspectReasons &&
                            ex.suspectReasons.length > 0 && (
                              <p className="mt-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900">
                                Cảnh báo: {ex.suspectReasons.join(" · ")}
                              </p>
                            )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : draftLessonPlan ? (
                <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                          Giáo án GDPT 2018 · {BOOK_SERIES_LABELS[draftLessonPlan.bookSeries]}
                        </span>
                        {lastUsage && (
                          <span className="font-mono text-[11px] text-slate-500">
                            {lastUsage.provider === "manual"
                              ? "Từ câu hỏi có sẵn · Không gọi LLM"
                              : `${lastUsage.provider} · ${lastUsage.inputTokens} in / ${lastUsage.outputTokens} out tokens`}
                          </span>
                        )}
                      </div>
                      <h2 className="mt-1 text-lg font-bold text-slate-900">
                        Hiệu đính & Lưu Kế hoạch bài dạy
                      </h2>
                    </div>

                    <div className="no-print flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={exportingDocx}
                        onClick={() =>
                          handleExportDocx({
                            kind: "lesson_plan",
                            data: draftLessonPlan,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        <Download className="h-3.5 w-3.5 text-blue-600" />
                        Tải Word (.docx)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPrintPreviewDoc({
                            kind: "lesson_plan",
                            data: draftLessonPlan,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Xem trước & In A4
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveStudyDoc}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Lưu Giáo án
                      </button>
                    </div>
                  </div>

                  {exportNotice && (
                    <div
                      role="status"
                      className={`no-print rounded-xl border p-3.5 text-xs font-medium ${
                        exportNotice.type === "warning"
                          ? "border-amber-300 bg-amber-50 text-amber-900"
                          : "border-blue-200 bg-blue-50 text-blue-900"
                      }`}
                    >
                      {exportNotice.text}
                    </div>
                  )}

                  {savedStudyDoc && savedStudyDoc.documentType === "lesson_plan" && (
                    <div className="no-print flex items-center justify-between rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-xs font-semibold text-emerald-900">
                      <span>
                        Đã lưu giáo án vào trình duyệt (mục Quản lý đề & tài liệu).
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="lp-title"
                        className="mb-1 block text-xs font-semibold text-slate-600"
                      >
                        Tên bài dạy
                      </label>
                      <input
                        id="lp-title"
                        type="text"
                        value={draftLessonPlan.title}
                        onChange={(e) =>
                          setDraftLessonPlan({
                            ...draftLessonPlan,
                            title: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold outline-none focus:border-blue-600"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="lp-book"
                        className="mb-1 block text-xs font-semibold text-slate-600"
                      >
                        Bộ sách
                      </label>
                      <select
                        id="lp-book"
                        value={draftLessonPlan.bookSeries}
                        onChange={(e) =>
                          setDraftLessonPlan({
                            ...draftLessonPlan,
                            bookSeries: e.target.value as BookSeries,
                          })
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600"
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
                        htmlFor="lp-duration"
                        className="mb-1 block text-xs font-semibold text-slate-600"
                      >
                        Thời lượng (phút)
                      </label>
                      <input
                        id="lp-duration"
                        type="number"
                        min={15}
                        max={180}
                        value={draftLessonPlan.durationMinutes}
                        onChange={(e) =>
                          setDraftLessonPlan({
                            ...draftLessonPlan,
                            durationMinutes: Number(e.target.value) || 45,
                          })
                        }
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
                      />
                    </div>
                  </div>

                  {validationWarnings.length > 0 && (
                    <div
                      role="status"
                      className="no-print rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900"
                    >
                      <p className="font-bold">Lưu ý kiểm tra giáo án:</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4">
                        {validationWarnings.map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* I. Mục tiêu */}
                  <div className="rounded-xl border border-slate-200 bg-[#FAF9F6] p-4 space-y-3">
                    <h3 className="text-sm font-bold text-slate-900">
                      I. Mục tiêu ({draftLessonPlan.subject} · {draftLessonPlan.grade})
                    </h3>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-3 text-xs">
                      <div className="rounded-lg bg-white p-3 border border-slate-200">
                        <p className="font-bold text-blue-700">1. Kiến thức</p>
                        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700">
                          {draftLessonPlan.objectives.knowledge.map((k, i) => (
                            <li key={i}>
                              <MathText text={k} />
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-lg bg-white p-3 border border-slate-200">
                        <p className="font-bold text-emerald-700">2. Năng lực</p>
                        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700">
                          {draftLessonPlan.objectives.competencies.map((c, i) => (
                            <li key={i}>
                              <MathText text={c} />
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-lg bg-white p-3 border border-slate-200">
                        <p className="font-bold text-purple-700">3. Phẩm chất</p>
                        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700">
                          {draftLessonPlan.objectives.qualities.map((q, i) => (
                            <li key={i}>
                              <MathText text={q} />
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* II. Chuẩn bị */}
                  <div className="rounded-xl border border-slate-200 bg-[#FAF9F6] p-4">
                    <h3 className="text-sm font-bold text-slate-900">
                      II. Thiết bị dạy học và học liệu
                    </h3>
                    <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                      <div className="rounded-lg border border-slate-200 bg-white p-3">
                        <p className="font-bold text-slate-800">Giáo viên</p>
                        <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-700">
                          {draftLessonPlan.preparation.teacher.map((t, i) => (
                            <li key={i}>{t}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-white p-3">
                        <p className="font-bold text-slate-800">Học sinh</p>
                        <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-700">
                          {draftLessonPlan.preparation.student.map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* III. Tiến trình dạy học */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold text-slate-900">
                      III. Tiến trình dạy học (4 hoạt động)
                    </h3>
                    {draftLessonPlan.activities.map((act, idx) => {
                      const isSuspectStep = suspectLessonSteps.includes(
                        act.stepName
                      );
                      return (
                        <div
                          key={`${act.stepName}-${idx}`}
                          className={`rounded-xl border p-4 text-xs ${
                            isSuspectStep
                              ? "border-amber-300 bg-amber-50/40"
                              : "border-slate-200 bg-[#FAF9F6]"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-sm text-slate-900">
                              {act.title}
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-semibold text-blue-700">
                                {LESSON_STEP_LABELS[act.stepName] || act.stepName}
                              </span>
                              <span className="rounded-full bg-slate-200 px-2.5 py-0.5 font-mono font-semibold text-slate-700">
                                {act.durationMinutes} phút
                              </span>
                            </div>
                          </div>
                          <p className="mt-2 text-slate-700">
                            <strong>Mục tiêu:</strong>{" "}
                            <MathText text={act.objective} />
                          </p>
                          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                              <p className="font-bold text-slate-800">
                                Hoạt động của GV
                              </p>
                              <p className="mt-1 leading-relaxed text-slate-700">
                                <MathText text={act.teacherActions} />
                              </p>
                            </div>
                            <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                              <p className="font-bold text-slate-800">
                                Hoạt động của HS
                              </p>
                              <p className="mt-1 leading-relaxed text-slate-700">
                                <MathText text={act.studentActions} />
                              </p>
                            </div>
                          </div>
                          <p className="mt-2 rounded-lg bg-emerald-50/70 px-2.5 py-1.5 text-emerald-900">
                            <strong>Sản phẩm dự kiến:</strong>{" "}
                            <MathText text={act.expectedProduct} />
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {/* IV. Đánh giá & Dặn dò */}
                  <div className="rounded-xl border border-slate-200 bg-[#FAF9F6] p-4">
                    <h3 className="text-sm font-bold text-slate-900">
                      IV. Đánh giá và hướng dẫn về nhà
                    </h3>
                    <textarea
                      rows={3}
                      aria-label="Đánh giá và hướng dẫn về nhà"
                      value={draftLessonPlan.assessmentAndHomework}
                      onChange={(e) =>
                        setDraftLessonPlan({
                          ...draftLessonPlan,
                          assessmentAndHomework: e.target.value,
                        })
                      }
                      className="mt-2 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm text-slate-800 outline-none focus:border-blue-600"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                          Đã kiểm định Schema
                        </span>
                        {lastUsage && (
                          <span className="font-mono text-[11px] text-slate-500">
                            {lastUsage.provider === "manual"
                              ? "Từ câu hỏi có sẵn · Không gọi LLM"
                              : `${lastUsage.provider} · ${lastUsage.inputTokens} in / ${lastUsage.outputTokens} out tokens`}
                          </span>
                        )}
                      </div>
                      <h2 className="mt-1 text-lg font-bold text-slate-900">
                        Hiệu đính & Phát hành Đề thi
                      </h2>
                    </div>

                    <div className="no-print flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={exportingDocx}
                        onClick={() => handleExportDocx(getExamPreviewDoc())}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        <Download className="h-3.5 w-3.5 text-blue-600" />
                        Tải Word (.docx)
                      </button>
                      <button
                        type="button"
                        onClick={() => setPrintPreviewDoc(getExamPreviewDoc())}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Xem trước & In A4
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

                  {exportNotice && (
                    <div
                      role="status"
                      className={`no-print rounded-xl border p-3.5 text-xs font-medium ${
                        exportNotice.type === "warning"
                          ? "border-amber-300 bg-amber-50 text-amber-900"
                          : "border-blue-200 bg-blue-50 text-blue-900"
                      }`}
                    >
                      {exportNotice.text}
                    </div>
                  )}

                  {savedExam && (
                    <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50 p-4">
                      <div>
                        <p className="text-xs font-semibold text-emerald-900">
                          Đã lưu vào trình duyệt và mở phòng thi trực tuyến!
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
                      <label
                        htmlFor="draft-title"
                        className="mb-1 block text-xs font-semibold text-slate-600"
                      >
                        Tên đề thi
                      </label>
                      <input
                        id="draft-title"
                        type="text"
                        value={draftTitle}
                        onChange={(e) => setDraftTitle(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold outline-none focus:border-blue-600"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="draft-duration"
                        className="mb-1 block text-xs font-semibold text-slate-600"
                      >
                        Thời lượng (phút)
                      </label>
                      <input
                        id="draft-duration"
                        type="number"
                        min={5}
                        max={180}
                        value={draftDuration}
                        onChange={(e) =>
                          setDraftDuration(Number(e.target.value))
                        }
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
                      />
                    </div>
                  </div>

                  {/* Validation warnings banner */}
                  {validationWarnings.length > 0 && (
                    <div
                      role="status"
                      className="no-print rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900"
                    >
                      <p className="font-bold">Lưu ý kiểm tra sau khi sinh đề:</p>
                      <ul className="mt-1 list-disc pl-4 space-y-0.5">
                        {validationWarnings.map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Matrix Table */}
                  {draftMatrix.length > 0 && (
                    <div className="overflow-x-auto rounded-xl border border-slate-200">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-slate-600">
                          <tr>
                            <th className="px-3 py-2">Chủ đề (Ma trận)</th>
                            <th className="px-2 py-2 text-center">Nhận biết</th>
                            <th className="px-2 py-2 text-center">Thông hiểu</th>
                            <th className="px-2 py-2 text-center">Vận dụng</th>
                            <th className="px-2 py-2 text-center">VD cao</th>
                            <th className="px-3 py-2 text-right">Điểm</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {draftMatrix.map((row, idx) => (
                            <tr key={idx}>
                              <td className="px-3 py-2 font-medium text-slate-800">
                                {row.topic}
                              </td>
                              <td className="px-2 py-2 text-center font-mono">
                                {row.nhanBietCount}
                              </td>
                              <td className="px-2 py-2 text-center font-mono">
                                {row.thongHieuCount}
                              </td>
                              <td className="px-2 py-2 text-center font-mono">
                                {row.vanDungCount}
                              </td>
                              <td className="px-2 py-2 text-center font-mono">
                                {row.vanDungCaoCount}
                              </td>
                              <td className="px-3 py-2 text-right font-mono font-semibold text-blue-700">
                                {row.totalPoints} đ
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Questions List */}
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
                              {QUESTION_TYPE_META[q.type]?.label || q.type}
                            </span>
                            <span className="font-mono text-xs text-slate-500">
                              ({q.points} đ)
                            </span>
                            {q.isSuspect && (
                              <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                                Cần kiểm tra lại
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            aria-label={`Xóa câu ${idx + 1}`}
                            onClick={() =>
                              setDraftQuestions((prev) =>
                                prev.filter((item) => item.id !== q.id)
                              )
                            }
                            className="no-print rounded p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <textarea
                          rows={2}
                          aria-label={`Nội dung câu ${idx + 1}`}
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
                          className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm text-slate-800 outline-none focus:border-blue-600"
                        />

                        {hasMathSyntax(q.prompt) && (
                          <div className="mt-1.5 rounded-lg border border-slate-200/80 bg-white px-3 py-2 text-sm text-slate-900">
                            <span className="mr-1.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                              KaTeX:
                            </span>
                            <MathText text={q.prompt} />
                          </div>
                        )}

                        {q.options && q.options.length > 0 && (
                          <ul className="mt-2 grid grid-cols-1 gap-1 text-xs text-slate-700 sm:grid-cols-2">
                            {q.options.map((o, oIdx) => (
                              <li
                                key={o.id}
                                className={`rounded px-2 py-1 ${
                                  o.id === q.correctOptionId
                                    ? "bg-emerald-50 font-semibold text-emerald-800"
                                    : "bg-white"
                                }`}
                              >
                                {String.fromCharCode(65 + oIdx)}.{" "}
                                <MathText text={o.text} />
                              </li>
                            ))}
                          </ul>
                        )}

                        {typeof q.correctBoolean === "boolean" && (
                          <p className="mt-2 text-xs font-semibold text-emerald-800">
                            Đáp án: {q.correctBoolean ? "Đúng" : "Sai"}
                          </p>
                        )}

                        {q.acceptedAnswers && q.acceptedAnswers.length > 0 && (
                          <p className="mt-2 text-xs font-semibold text-emerald-800">
                            Đáp án ngắn:{" "}
                            <MathText text={q.acceptedAnswers.join(" | ")} />
                          </p>
                        )}

                        {typeof q.correctNumber === "number" && (
                          <p className="mt-2 text-xs font-semibold text-emerald-800">
                            Đáp án số: {q.correctNumber}
                          </p>
                        )}

                        <p className="mt-2 text-xs text-slate-600">
                          <strong>Lời giải:</strong>{" "}
                          <MathText text={q.explanation} />
                        </p>
                        {q.isSuspect && q.suspectReasons && q.suspectReasons.length > 0 && (
                          <p className="mt-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900">
                            Cảnh báo: {q.suspectReasons.join(" · ")}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: QUẢN LÝ ĐỀ THI & TÀI LIỆU */}
        {activeTab === "exams" && (
          <div className="mt-8 space-y-8">
            <section>
              <h2 className="mb-4 text-base font-bold text-slate-900">
                Đề thi & Ma trận ({exams.length})
              </h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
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
            </section>

            <section>
              <h2 className="mb-4 text-base font-bold text-slate-900">
                Phiếu bài tập & Giáo án đã lưu ({savedDocs.length})
              </h2>
              {savedDocs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
                  Chưa có Phiếu bài tập hoặc Giáo án nào được lưu trên trình duyệt này.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {savedDocs.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`rounded px-2.5 py-0.5 text-xs font-bold ${
                              doc.documentType === "worksheet"
                                ? "bg-blue-100 text-blue-800"
                                : "bg-emerald-100 text-emerald-800"
                            }`}
                          >
                            {doc.documentType === "worksheet"
                              ? "Phiếu bài tập"
                              : "Giáo án GDPT 2018"}
                          </span>
                          <span className="text-xs text-slate-500">
                            {doc.createdAt}
                          </span>
                        </div>
                        <h3 className="mt-2.5 text-base font-bold text-slate-900">
                          {doc.title}
                        </h3>
                        <p className="mt-1 text-xs text-slate-600">
                          {doc.subject} · {doc.grade}
                          {doc.documentType === "worksheet"
                            ? ` · ${doc.worksheet.exercises.length} bài tập`
                            : ` · ${BOOK_SERIES_LABELS[doc.bookSeries]} · ${doc.lessonPlan.durationMinutes} phút`}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDocType(doc.documentType);
                            setValidationWarnings(doc.warnings || []);
                            setSavedStudyDoc(doc);
                            setDraftQuestions([]);
                            if (doc.documentType === "worksheet") {
                              setDraftWorksheet(doc.worksheet);
                              setDraftLessonPlan(null);
                            } else {
                              setDraftLessonPlan(doc.lessonPlan);
                              setDraftWorksheet(null);
                            }
                            setActiveTab("create");
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Mở xem & sửa
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setSavedDocs(deleteStudyDocument(doc.id))
                          }
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Xóa
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 3: BÁO CÁO ĐIỂM */}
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
                Chưa có lượt nộp bài nào được ghi nhận trên trình duyệt này.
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
    </>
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
