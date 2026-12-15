"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { getExamByIdOrCode } from "@/lib/storage";
import { ArrowRight, KeyRound, ShieldAlert, User } from "lucide-react";

const DEMO_CODES = [
  { code: "DEMO13", title: "Đề đủ 13 dạng câu hỏi" },
  { code: "IELTS1", title: "IELTS Academic Mini" },
  { code: "MATH12", title: "Toán THPT 2025" },
  { code: "PHYS11", title: "Vật Lý 11" },
];

export default function ExamCodeEntryPage() {
  const router = useRouter();
  const [studentName, setStudentName] = useState("");
  const [code, setCode] = useState("");
  const [mode, setMode] = useState<"exam" | "practice">("exam");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedCode = code.trim().toUpperCase();
    if (!trimmedCode) {
      setError("Vui lòng nhập mã đề thi.");
      return;
    }

    const found = getExamByIdOrCode(trimmedCode);
    if (!found) {
      setError(
        `Không tìm thấy đề thi có mã "${trimmedCode}". Bạn hãy thử mã mẫu bên dưới hoặc kiểm tra lại với giáo viên.`
      );
      return;
    }

    const params = new URLSearchParams();
    if (studentName.trim()) {
      params.set("student", studentName.trim());
    }
    params.set("mode", mode);
    router.push(`/exam/${found.id}?${params.toString()}`);
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />

      <main id="main-content" className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-12 sm:px-6">
        <div className="paper-sheet-shadow rounded-2xl border border-[#DCE2EC] bg-white p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#17352E] text-white">
              <KeyRound className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-serif text-[21px] font-bold text-[#1B2B5B]">
                Vào phòng thi bằng mã
              </h1>
              <p className="text-[13px] text-[#475569]">
                Nhập mã 6 ký tự giáo viên cung cấp hoặc chọn mã trải nghiệm
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Họ và tên thí sinh
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="Nguyễn Văn A"
                  className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Mã đề thi
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="VD: DEMO13"
                maxLength={12}
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-center font-mono text-lg font-bold tracking-[0.2em] uppercase text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Chế độ làm bài
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setMode("exam")}
                  className={`rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                    mode === "exam"
                      ? "border-blue-600 bg-blue-50 text-blue-900 ring-1 ring-blue-600"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <div className="font-bold">Thi nghiêm túc</div>
                  <div className="mt-0.5 text-slate-500">
                    Đếm ngược & phát hiện rời tab
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setMode("practice")}
                  className={`rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                    mode === "practice"
                      ? "border-emerald-600 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-600"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <div className="font-bold">Ôn tập (Có Gia sư AI)</div>
                  <div className="mt-0.5 text-slate-500">
                    Mở trợ lý gợi ý từng bước
                  </div>
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
            >
              Vào phòng thi ngay
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-6 border-t border-slate-100 pt-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Mã đề trải nghiệm nhanh
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              {DEMO_CODES.map((d) => (
                <button
                  key={d.code}
                  type="button"
                  onClick={() => {
                    setCode(d.code);
                    setError(null);
                  }}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-[#FAF9F6] px-3 py-2 text-left text-xs hover:border-blue-400"
                >
                  <span className="truncate font-medium text-slate-700">
                    {d.title}
                  </span>
                  <span className="ml-2 shrink-0 rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-white">
                    {d.code}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
