"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { getExams } from "@/lib/storage";
import { Exam, QUESTION_TYPE_META } from "@/types/exam";
import { ArrowRight, Clock, FileText, Search, Sparkles } from "lucide-react";

export default function ExamLibraryPage() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [query, setQuery] = useState("");
  const [gradeFilter, setGradeFilter] = useState("Tất cả");
  const [subjectFilter, setSubjectFilter] = useState("Tất cả");

  useEffect(() => {
    setExams(getExams().filter((e) => e.isPublic));
  }, []);

  const grades = useMemo(
    () => ["Tất cả", ...Array.from(new Set(exams.map((e) => e.grade)))],
    [exams]
  );
  const subjects = useMemo(
    () => ["Tất cả", ...Array.from(new Set(exams.map((e) => e.subject)))],
    [exams]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exams.filter((e) => {
      const matchGrade = gradeFilter === "Tất cả" || e.grade === gradeFilter;
      const matchSubject =
        subjectFilter === "Tất cả" || e.subject === subjectFilter;
      const matchSearch =
        !q ||
        e.title.toLowerCase().includes(q) ||
        e.code.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q);
      return matchGrade && matchSubject && matchSearch;
    });
  }, [exams, query, gradeFilter, subjectFilter]);

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />

      <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 border-b border-[#DCE2EC] pb-6 md:flex-row md:items-end">
          <div>
            <p className="text-[13px] font-semibold text-[#243B9A]">
              Kho đề thi công khai
            </p>
            <h1 className="mt-1 font-serif text-[28px] font-bold text-[#1B2B5B] sm:text-[36px]">
              Thư viện đề thi & ôn luyện trực tuyến
            </h1>
            <p className="mt-2 text-[15px] text-[#475569]">
              Chọn đề để làm bài trực tuyến ở chế độ Ôn tập (có Gia sư AI) hoặc Thi nghiêm túc.
            </p>
          </div>
          <Link
            href="/studio"
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-lg bg-[#243B9A] px-4 py-2.5 text-[15px] font-semibold text-white hover:bg-[#1B2B5B]"
          >
            <Sparkles className="h-4 w-4" />
            Mở bàn soạn bài
          </Link>
        </div>

        {/* Filters */}
        <div className="mt-6 grid grid-cols-1 gap-3 rounded-2xl border border-[#DCE2EC] bg-white p-4 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tên đề hoặc mã đề (vd: DEMO13)..."
              className="min-h-[44px] w-full rounded-lg border border-[#CBD4E1] bg-[#F4F6F9]/70 py-2 pl-9 pr-3 text-[15px] text-[#1B2B5B] focus:border-[#243B9A] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={gradeFilter}
            onChange={(e) => setGradeFilter(e.target.value)}
            aria-label="Lọc theo lớp"
            className="min-h-[44px] rounded-lg border border-[#CBD4E1] bg-[#F4F6F9]/70 px-3 py-2 text-[15px] text-[#1B2B5B] focus:border-[#243B9A] focus:outline-none"
          >
            {grades.map((g) => (
              <option key={g} value={g}>
                Cấp độ / Lớp: {g}
              </option>
            ))}
          </select>

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            aria-label="Lọc theo môn"
            className="min-h-[44px] rounded-lg border border-[#CBD4E1] bg-[#F4F6F9]/70 px-3 py-2 text-[15px] text-[#1B2B5B] focus:border-[#243B9A] focus:outline-none"
          >
            {subjects.map((s) => (
              <option key={s} value={s}>
                Môn học: {s}
              </option>
            ))}
          </select>
        </div>

        {/* Cards grid */}
        {filtered.length === 0 ? (
          <div className="mt-12 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <p className="text-sm text-slate-600">
              Không tìm thấy đề thi phù hợp bộ lọc.
            </p>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((exam) => {
              const uniqueTypes = Array.from(
                new Set(exam.questions.map((q) => q.type))
              );
              return (
                <article
                  key={exam.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-blue-300"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        <span className="rounded-md bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                          {exam.subject}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                          {exam.grade}
                        </span>
                      </div>
                      <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-xs font-semibold text-white">
                        {exam.code}
                      </span>
                    </div>

                    <h2 className="mt-3 text-lg font-bold text-slate-900">
                      {exam.title}
                    </h2>
                    <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-600">
                      {exam.description}
                    </p>

                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {uniqueTypes.slice(0, 4).map((t) => (
                        <span
                          key={t}
                          className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                        >
                          {QUESTION_TYPE_META[t].shortLabel}
                        </span>
                      ))}
                      {uniqueTypes.length > 4 && (
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          +{uniqueTypes.length - 4} dạng
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
                    <div className="flex items-center gap-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <FileText className="h-3.5 w-3.5" />
                        {exam.questions.length} câu
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {exam.durationMinutes} phút
                      </span>
                    </div>

                    <Link
                      href={`/exam/${exam.id}`}
                      className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      Vào làm bài
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
