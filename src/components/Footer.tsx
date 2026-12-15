import React from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
          <div className="space-y-3">
            <Link href="/" className="flex items-center gap-2 font-bold text-slate-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
                <Sparkles className="h-4 w-4" />
              </span>
              <span>
                EduExam<span className="text-blue-600">.ai</span>
              </span>
            </Link>
            <p className="text-sm leading-relaxed text-slate-600">
              Nền tảng tạo đề thi bằng AI, khảo thí trực tuyến 13 dạng câu hỏi,
              chấm điểm tự động theo Scoring Rubrics và Gia sư AI 24/7.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900">Nền tảng</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-600">
              <li>
                <Link href="/studio" className="hover:text-blue-600">
                  AI Studio tạo đề
                </Link>
              </li>
              <li>
                <Link href="/question-types" className="hover:text-blue-600">
                  13 dạng câu hỏi chuẩn hóa
                </Link>
              </li>
              <li>
                <Link href="/exam-library" className="hover:text-blue-600">
                  Kho đề thi công khai
                </Link>
              </li>
              <li>
                <Link href="/exam/code-entry" className="hover:text-blue-600">
                  Vào thi bằng mã
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900">Khung chương trình</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-600">
              <li>
                <Link href="/exam/math-12-thpt" className="hover:text-blue-600">
                  THPT Quốc gia 2025 (Bộ GD&ĐT)
                </Link>
              </li>
              <li>
                <Link href="/exam/ielts-mini-1" className="hover:text-blue-600">
                  IELTS Academic 4 kỹ năng
                </Link>
              </li>
              <li>
                <Link href="/exam/physics-11" className="hover:text-blue-600">
                  Khoa học Tự nhiên & Vật lý
                </Link>
              </li>
              <li>
                <Link href="/exam/demo-13-types" className="hover:text-blue-600">
                  Đề trải nghiệm 13 dạng câu hỏi
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900">Gói dịch vụ</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-600">
              <li>
                <Link href="/pricing" className="hover:text-blue-600">
                  Bảng giá Free / Pro / Enterprise
                </Link>
              </li>
              <li>
                <Link href="/studio?tab=settings" className="hover:text-blue-600">
                  Cấu hình Gemini / OpenAI API Key
                </Link>
              </li>
              <li>
                <Link href="/studio?tab=reports" className="hover:text-blue-600">
                  Báo cáo & Phân tích điểm số
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>© 2026 EduExam AI Workspace. Xây dựng cho dạy & học hiện đại.</p>
          <p className="font-mono">Next.js App Router · 13 Question Types · Local-first + Optional LLM</p>
        </div>
      </div>
    </footer>
  );
}
