"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { ALL_QUESTION_TYPES, QUESTION_TYPE_META } from "@/types/exam";
import {
  formatTimeHHMM,
  getRecentDocumentShortcuts,
  loadManualDraft,
  RecentDocumentShortcut,
  SavedManualDraftState,
} from "@/lib/studio-preferences";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Bot,
  Building2,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  KeyRound,
  Layers,
  PenLine,
  ShieldCheck,
  Sparkles,
  Timer,
  Users,
} from "lucide-react";

const PLATFORM_PILLARS = [
  {
    title: "Tạo đề bằng AI",
    desc: "Từ chủ đề, ma trận hoặc ngữ liệu văn bản thô sang đề thi chuẩn 13 định dạng chỉ trong vài giây.",
    icon: Sparkles,
  },
  {
    title: "Khảo thí trực tuyến",
    desc: "Vào thi bằng mã 6 ký tự, đếm ngược thời gian thực và cảnh báo chuyển tab chống gian lận.",
    icon: Timer,
  },
  {
    title: "Chấm điểm tự động",
    desc: "Chấm tức thì 11 dạng khách quan và chấm tự luận/bài nói theo Scoring Rubrics.",
    icon: CheckCircle2,
  },
  {
    title: "Báo cáo & Phân tích",
    desc: "Thống kê điểm số, thời gian làm bài và độ trung thực từng học sinh trên dashboard.",
    icon: BarChart3,
  },
  {
    title: "Kho đề & Luyện tập",
    desc: "Thư viện đề công khai theo lớp, môn học và khung chuẩn Bộ GD&ĐT, IELTS, SAT.",
    icon: BookOpen,
  },
  {
    title: "Gia sư AI 24/7",
    desc: "Gợi ý tư duy theo phương pháp Socratic từng bước, không đưa thẳng đáp án.",
    icon: Bot,
  },
];

const CERT_TABS = [
  {
    id: "ielts",
    name: "IELTS",
    status: "Đang mở",
    live: true,
    subtitle: "Academic & General Training · 4 kỹ năng trên giao diện thi máy",
    desc: "Làm full test hoặc từng kỹ năng. AI chấm Writing và Speaking theo 4 tiêu chí band descriptors, quy đổi điểm và chỉ rõ điểm cần cải thiện.",
    bullets: [
      "Đề mô phỏng sát định dạng thi máy thật",
      "Chấm tự động Reading & Listening + AI Rubric Writing/Speaking",
      "Giải thích đáp án chi tiết từng câu",
    ],
    ctaHref: "/exam/ielts-mini-1",
    ctaLabel: "Luyện đề IELTS ngay",
  },
  {
    id: "thpt",
    name: "THPT 2025",
    status: "Đang mở",
    live: true,
    subtitle: "Cấu trúc mới Bộ GD&ĐT · Trắc nghiệm, Đúng/Sai 4 ý, Trả lời ngắn",
    desc: "Hỗ trợ đầy đủ 3 phần cấu trúc đề thi tốt nghiệp THPT mới: Trắc nghiệm 4 lựa chọn, Đúng/Sai nhiều mệnh đề và Trả lời bằng số.",
    bullets: [
      "Tính điểm chuẩn theo từng mệnh đề Đúng/Sai",
      "Kiểm tra sai số cho câu hỏi tính toán",
      "Xuất đề in PDF hoặc thi trực tuyến qua mã",
    ],
    ctaHref: "/exam/math-12-thpt",
    ctaLabel: "Làm thử đề Toán THPT",
  },
  {
    id: "igcse",
    name: "IGCSE",
    status: "Sắp ra mắt",
    live: false,
    subtitle: "Cambridge International · Toán, Khoa học & Tiếng Anh",
    desc: "Hệ thống câu hỏi cấu trúc nhiều bước kèm barem chấm điểm theo chuẩn Cambridge Assessment.",
    bullets: [
      "Chuẩn hóa theo mã môn Cambridge",
      "Hỗ trợ đơn vị đo & công thức khoa học",
      "Báo cáo năng lực theo từng chủ đề",
    ],
    ctaHref: "/exam-library",
    ctaLabel: "Xem kho đề hiện có",
  },
  {
    id: "sat",
    name: "Digital SAT",
    status: "Sắp ra mắt",
    live: false,
    subtitle: "Reading & Writing + Math Module",
    desc: "Giao diện làm bài thích ứng, đồng hồ đếm ngược theo module và công cụ loại trừ đáp án.",
    bullets: [
      "Cloze grammar & Reading comprehension",
      "Math numerical & multiple choice",
      "Phân tích lỗi sai theo dạng bài",
    ],
    ctaHref: "/exam-library",
    ctaLabel: "Xem kho đề hiện có",
  },
];

const PHILOSOPHY_STEPS = [
  {
    step: "01. Tạo bài",
    ai: "Lên khung đề thi, tạo câu hỏi đa dạng từ ngữ liệu và gợi ý barem chấm điểm.",
    human: "Thầy cô rà soát, chỉnh sửa trực tiếp từng câu hỏi và chốt bản phát hành.",
  },
  {
    step: "02. Luyện tập",
    ai: "Gia sư AI gợi ý từng bước theo Socratic, giúp học sinh tự tìm ra hướng giải.",
    human: "Học sinh chủ động đặt câu hỏi và rèn tư duy giải quyết vấn đề.",
  },
  {
    step: "03. Chấm bài",
    ai: "Chấm tức thì 11 dạng khách quan; chấm sơ bộ tự luận & bài nói theo Scoring Rubric.",
    human: "Thầy cô kiểm tra đối chiếu nhận xét và chốt điểm cuối cùng.",
  },
  {
    step: "04. Phân tích",
    ai: "Tổng hợp phổ điểm, thời gian làm bài và cảnh báo chuyển tab bất thường.",
    human: "Thầy cô xác định học sinh cần bổ trợ để điều chỉnh giáo án.",
  },
];

const FAQS = [
  {
    q: "EduExam.ai hoạt động như thế nào nếu chưa có API Key AI?",
    a: "Hệ thống chạy độc lập ngay trên trình duyệt của bạn với dữ liệu lưu tại LocalStorage và bộ sinh đề + chấm rubric Demo thông minh. Khi muốn tạo đề chuyên sâu và chấm tự luận bằng LLM thật, bạn chỉ cần nhập Gemini hoặc OpenAI API Key trong mục AI Studio → Cài đặt AI.",
  },
  {
    q: "Nền tảng hỗ trợ đủ 13 dạng câu hỏi như thế nào?",
    a: "Từ Trắc nghiệm 1/nhiều đáp án, Đúng/Sai, Đúng/Sai 4 mệnh đề (THPT 2025), True/False/Not Given (IELTS), Điền chỗ trống, Trả lời ngắn, Trả lời bằng số, Cloze Dropdown, Nối đôi, Sắp xếp thứ tự đến Tự luận (Scoring Rubric) và Nói có ghi âm trực tiếp.",
  },
  {
    q: "Học sinh vào làm bài thi bằng cách nào?",
    a: "Giáo viên tạo đề xong sẽ nhận được mã phòng thi 6 ký tự (ví dụ DEMO13, IELTS1, MATH12). Học sinh truy cập mục 'Vào thi bằng mã' hoặc mở link trực tiếp từ Kho đề thi để làm bài ngay mà không cần đăng ký phức tạp.",
  },
  {
    q: "Hệ thống chống gian lận chuyển tab hoạt động ra sao?",
    a: "Trong chế độ Thi nghiêm túc (Exam Mode), hệ thống lắng nghe sự kiện chuyển tab/thu nhỏ cửa sổ trình duyệt, cảnh báo trực tiếp cho thí sinh và ghi lại tổng số lần rời màn hình vào báo cáo của giáo viên.",
  },
];

export default function HomePage() {
  const [activeCert, setActiveCert] = useState("ielts");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [recentDocs, setRecentDocs] = useState<RecentDocumentShortcut[]>([]);
  const [manualDraft, setManualDraft] = useState<SavedManualDraftState | null>(null);
  const currentCert = CERT_TABS.find((c) => c.id === activeCert) || CERT_TABS[0];

  useEffect(() => {
    setRecentDocs(getRecentDocumentShortcuts(3));
    setManualDraft(loadManualDraft());
  }, []);

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />

      <main id="main-content">
        {/* Hero */}
        <section className="border-b border-[#DCE2EC] bg-white py-14 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <p className="hero-float-accent inline-flex items-center gap-1.5 rounded-full border border-[#DCE2EC] bg-[#F4F6F9] px-3.5 py-1 text-[13px] font-semibold text-[#17352E]">
                Sổ soạn bài & Khảo thí trực tuyến · Miễn phí cho giáo viên Việt Nam
              </p>
              <h1 className="mt-3 font-serif text-[36px] font-bold leading-[1.15] tracking-tight text-[#1B2B5B] sm:text-5xl">
                Soạn đề thi, phiếu bài tập và giáo án chuẩn A4 trong vài phút
              </h1>
              <p className="mt-5 text-[17px] leading-relaxed text-[#475569]">
                Hợp nhất soạn bài bằng AI, nhập đề có sẵn từ Word/PDF/Excel, xuất
                DOCX kèm công thức Toán và phòng thi trực tuyến{" "}
                <strong>13 dạng câu hỏi</strong>.
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/studio"
                  className="touch-press inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#243B9A] px-6 py-3 text-[15px] font-semibold text-white hover:bg-[#1B2B5B]"
                >
                  <Sparkles className="h-4 w-4" />
                  Mở bàn soạn bài
                </Link>
                <Link
                  href="/exam/code-entry"
                  className="touch-press inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#CBD4E1] bg-white px-6 py-3 text-[15px] font-semibold text-[#1B2B5B] hover:bg-[#F4F6F9]"
                >
                  <KeyRound className="h-4 w-4 text-[#243B9A]" />
                  Vào thi bằng mã
                </Link>
              </div>
            </div>

            {/* Quick interactive preview strip */}
            <div className="mx-auto mt-12 max-w-5xl rounded-2xl border border-[#DCE2EC] bg-[#F4F6F9] p-4 sm:p-5">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { code: "DEMO13", label: "Đủ 13 dạng câu hỏi", href: "/exam/demo-13-types" },
                  { code: "IELTS1", label: "IELTS 4 kỹ năng", href: "/exam/ielts-mini-1" },
                  { code: "MATH12", label: "Toán THPT 2025", href: "/exam/math-12-thpt" },
                  { code: "PHYS11", label: "Vật Lý 11", href: "/exam/physics-11" },
                ].map((demo) => (
                  <Link
                    key={demo.code}
                    href={demo.href}
                    className="touch-press group flex min-h-[84px] flex-col justify-between rounded-lg border border-[#DCE2EC] bg-white p-3.5 hover:border-[#243B9A]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="tabular-nums rounded-lg bg-[#17352E] px-2.5 py-0.5 text-[13px] font-semibold text-white">
                        {demo.code}
                      </span>
                      <ArrowRight className="h-4 w-4 text-[#64748B] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#243B9A]" />
                    </div>
                    <span className="mt-2 text-[15px] font-semibold text-[#1B2B5B]">
                      {demo.label}
                    </span>
                  </Link>
                ))}
              </div>
            </div>

            {/* Adaptive Continue Writing Strip */}
            <div className="mx-auto mt-6 max-w-5xl rounded-2xl border border-[#DCE2EC] bg-white p-4 sm:p-5">
              {manualDraft || recentDocs.length > 0 ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[14px] font-bold text-[#1B2B5B]">
                      <Clock className="h-4 w-4 text-[#17352E]" />
                      <span>Tiếp tục soạn tài liệu gần nhất</span>
                    </div>
                    <Link
                      href="/studio?tab=library"
                      className="inline-flex min-h-[44px] items-center text-[13px] font-semibold text-[#243B9A] hover:underline"
                    >
                      Mở thư viện đã lưu →
                    </Link>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {manualDraft && (
                      <Link
                        href="/studio?mode=manual"
                        className="touch-press flex min-h-[68px] items-center justify-between gap-3 rounded-lg border border-[#17352E]/30 bg-[#17352E]/5 px-3.5 py-2.5 hover:border-[#17352E]"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[14px] font-semibold text-[#17352E]">
                            {manualDraft.meta.title || "Bản nháp đang soạn"}
                          </p>
                          <p className="mt-0.5 text-[12px] text-[#475569]">
                            {manualDraft.drafts.length} câu · Đã lưu lúc{" "}
                            {formatTimeHHMM(manualDraft.savedAtIso)}
                          </p>
                        </div>
                        <PenLine className="h-4 w-4 shrink-0 text-[#17352E]" />
                      </Link>
                    )}
                    {recentDocs.slice(0, manualDraft ? 2 : 3).map((item) => (
                      <Link
                        key={item.id}
                        href={item.href}
                        className="touch-press flex min-h-[68px] items-center justify-between gap-3 rounded-lg border border-[#DCE2EC] bg-[#F4F6F9]/70 px-3.5 py-2.5 hover:border-[#243B9A] hover:bg-white"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[14px] font-semibold text-[#1B2B5B]">
                            {item.title}
                          </p>
                          <p className="mt-0.5 truncate text-[12px] text-[#475569]">
                            {item.subtitle}
                          </p>
                        </div>
                        <FileText className="h-4 w-4 shrink-0 text-[#243B9A]" />
                      </Link>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-[15px] font-semibold text-[#1B2B5B]">
                      Chưa có tài liệu nào trên máy này
                    </p>
                    <p className="mt-0.5 text-[13px] text-[#475569]">
                      Bắt đầu bằng 1 câu mô tả ngắn hoặc nhập từ file Word/PDF có sẵn — hệ thống sẽ tự lưu nháp trên trình duyệt.
                    </p>
                  </div>
                  <Link
                    href="/studio"
                    className="touch-press inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-lg border border-[#243B9A]/30 bg-[#243B9A]/5 px-4 py-2 text-[13px] font-semibold text-[#243B9A] hover:bg-[#243B9A]/10"
                  >
                    Tạo tài liệu đầu tiên
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Unified Platform */}
        <section id="platform" className="py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="font-mono text-xs font-semibold uppercase tracking-widest text-blue-600">
                Nền tảng AI hợp nhất
              </p>
              <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-4xl">
                Khảo thí, ôn luyện, công cụ soạn đề và báo cáo trên một hệ thống
              </h2>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {PLATFORM_PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <div
                    key={pillar.title}
                    className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-blue-300"
                  >
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 text-lg font-bold text-slate-900">
                      {pillar.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      {pillar.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Standardized Cert Prep */}
        <section className="border-y border-slate-200/80 bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="font-mono text-xs font-semibold uppercase tracking-widest text-emerald-700">
                Luyện thi theo chuẩn quốc tế & quốc gia
              </p>
              <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-4xl">
                Ôn luyện IELTS, THPT 2025, IGCSE, Digital SAT
              </h2>
            </div>

            <div className="mt-8 flex flex-wrap justify-center gap-2.5">
              {CERT_TABS.map((tab) => {
                const active = tab.id === activeCert;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveCert(tab.id)}
                    className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${
                      active
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-[#FAF9F6] text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <span>{tab.name}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] ${
                        tab.live
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-slate-200 text-slate-600"
                      } ${!active && tab.live ? "!bg-emerald-100 !text-emerald-700" : ""}`}
                    >
                      {tab.status}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mx-auto mt-8 max-w-4xl rounded-2xl border border-slate-200 bg-[#FAF9F6] p-6 sm:p-8">
              <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
                <div className="space-y-3 md:max-w-xl">
                  <span className="inline-block rounded-lg bg-blue-100 px-2.5 py-1 text-xs font-semibold text-blue-800">
                    {currentCert.subtitle}
                  </span>
                  <h3 className="text-2xl font-bold text-slate-900">
                    {currentCert.name}
                  </h3>
                  <p className="text-sm leading-relaxed text-slate-600">
                    {currentCert.desc}
                  </p>
                  <ul className="space-y-1.5 pt-1 text-sm text-slate-700">
                    {currentCert.bullets.map((b) => (
                      <li key={b} className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="shrink-0">
                  <Link
                    href={currentCert.ctaHref}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
                  >
                    {currentCert.ctaLabel}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 13 Question Types */}
        <section className="py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="font-mono text-xs font-semibold uppercase tracking-widest text-blue-600">
                  Hệ thống định dạng câu hỏi
                </p>
                <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-4xl">
                  13 dạng câu hỏi, từ trắc nghiệm đến bài nói AI
                </h2>
              </div>
              <Link
                href="/question-types"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                Làm thử cả 13 dạng
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {ALL_QUESTION_TYPES.map((qType, idx) => {
                const meta = QUESTION_TYPE_META[qType];
                return (
                  <Link
                    key={qType}
                    href={`/question-types#${qType}`}
                    className="flex items-start gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-blue-300"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 font-mono text-xs font-bold text-white">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">
                          {meta.label}
                        </h3>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        {meta.description}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* Roles: Teacher / Student / School */}
        <section className="border-y border-slate-200/80 bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-[#FAF9F6] p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <p className="mt-4 font-mono text-xs font-semibold uppercase text-blue-600">
                  Dành cho giáo viên
                </p>
                <h3 className="mt-1 text-xl font-bold text-slate-900">
                  Trợ lý AI đa nhiệm cho từng thầy cô
                </h3>
                <ul className="mt-4 space-y-2 text-sm text-slate-600">
                  <li>• Soạn toàn bộ đề kiểm tra theo chủ đề trong vài phút</li>
                  <li>• Chấm tự động 11 dạng + gợi ý chấm tự luận theo rubric</li>
                  <li>• Xuất đề in PDF & theo dõi lịch sử nộp bài</li>
                </ul>
                <Link
                  href="/studio"
                  className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:underline"
                >
                  Vào AI Studio ngay <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-[#FAF9F6] p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
                  <Users className="h-5 w-5" />
                </div>
                <p className="mt-4 font-mono text-xs font-semibold uppercase text-emerald-700">
                  Dành cho học sinh
                </p>
                <h3 className="mt-1 text-xl font-bold text-slate-900">
                  Luyện tập linh hoạt cùng Gia sư AI
                </h3>
                <ul className="mt-4 space-y-2 text-sm text-slate-600">
                  <li>• Vào thi nhanh bằng mã 6 ký tự trên mọi thiết bị</li>
                  <li>• Chế độ Ôn tập có Gia sư AI gợi ý từng bước</li>
                  <li>• Xem ngay đáp án và giải thích chi tiết sau khi nộp</li>
                </ul>
                <Link
                  href="/exam-library"
                  className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline"
                >
                  Khám phá Kho đề thi <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-[#FAF9F6] p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-600 text-white">
                  <Building2 className="h-5 w-5" />
                </div>
                <p className="mt-4 font-mono text-xs font-semibold uppercase text-amber-700">
                  Dành cho nhà trường
                </p>
                <h3 className="mt-1 text-xl font-bold text-slate-900">
                  Khảo thí tập trung & bảo mật thi cử
                </h3>
                <ul className="mt-4 space-y-2 text-sm text-slate-600">
                  <li>• Chuẩn hóa ngân hàng câu hỏi theo khung Bộ GD&ĐT</li>
                  <li>• Ghi nhận nhật ký rời khỏi tab bài thi (Tab-switch log)</li>
                  <li>• Báo cáo tổng quan theo từng bài thi và thí sinh</li>
                </ul>
                <Link
                  href="/pricing"
                  className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-amber-700 hover:underline"
                >
                  Xem gói cho tổ chức <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Philosophy */}
        <section className="py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="font-mono text-xs font-semibold uppercase tracking-widest text-blue-600">
                Triết lý công nghệ & giáo dục
              </p>
              <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-4xl">
                AI làm phần lặp lại — Con người luôn là trung tâm
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
              {PHILOSOPHY_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="font-mono text-sm font-bold text-blue-600">
                    {item.step}
                  </div>
                  <div className="mt-3 space-y-3 text-sm">
                    <div>
                      <span className="inline-block rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                        AI hỗ trợ
                      </span>
                      <p className="mt-1 text-slate-600">{item.ai}</p>
                    </div>
                    <div>
                      <span className="inline-block rounded bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                        Con người quyết định
                      </span>
                      <p className="mt-1 text-slate-700 font-medium">{item.human}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="border-t border-slate-200/80 bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-center text-2xl font-bold text-slate-900 sm:text-3xl">
              Câu hỏi thường gặp
            </h2>
            <div className="mt-8 space-y-3">
              {FAQS.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={faq.q}
                    className="rounded-2xl border border-slate-200 bg-[#FAF9F6]"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-bold text-slate-900 sm:text-base"
                    >
                      <span>{faq.q}</span>
                      <ChevronDown
                        className={`h-5 w-5 shrink-0 text-slate-500 transition ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="border-t border-slate-200 px-5 py-4 text-sm leading-relaxed text-slate-600">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-12 rounded-2xl bg-slate-900 p-8 text-center text-white">
              <div className="mx-auto flex max-w-xl flex-col items-center">
                <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-blue-300">
                  <ShieldCheck className="h-4 w-4" />
                  Sẵn sàng trải nghiệm ngay
                </div>
                <h3 className="mt-2 text-2xl font-bold">
                  Bắt đầu tạo đề hoặc thi thử chỉ trong 30 giây
                </h3>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <Link
                    href="/studio"
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-500"
                  >
                    <FileSpreadsheet className="h-4 w-4" />
                    Tạo đề thi AI
                  </Link>
                  <Link
                    href="/exam/demo-13-types"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-700"
                  >
                    <Layers className="h-4 w-4" />
                    Làm thử đề 13 dạng
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
