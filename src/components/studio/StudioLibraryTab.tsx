"use client";

import React from "react";
import Link from "next/link";
import { Copy, ExternalLink, Eye, Trash2 } from "lucide-react";
import { BOOK_SERIES_LABELS } from "@/components/studio/constants";
import { SavedStudyDocument } from "@/lib/storage";
import { Exam } from "@/types/exam";

interface StudioLibraryTabProps {
  exams: Exam[];
  savedDocs: SavedStudyDocument[];
  copiedCode: string | null;
  onCopyCode: (code: string) => void;
  onDeleteExam: (examId: string) => void;
  onOpenStudyDoc: (doc: SavedStudyDocument) => void;
  onDeleteStudyDoc: (docId: string) => void;
}

export function StudioLibraryTab({
  exams,
  savedDocs,
  copiedCode,
  onCopyCode,
  onDeleteExam,
  onOpenStudyDoc,
  onDeleteStudyDoc,
}: StudioLibraryTabProps) {
  return (
    <div className="mt-8 space-y-8">
      <section>
        <h2 className="mb-4 text-[17px] font-bold text-[#1B2B5B]">
          Đề thi & Ma trận ({exams.length})
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {exams.map((ex) => (
            <div
              key={ex.id}
              className="flex flex-col justify-between rounded-2xl border border-[#DCE2EC] bg-white p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="tabular-nums rounded-lg bg-[#17352E] px-2.5 py-1 text-[13px] font-bold text-white">
                    {ex.code}
                  </span>
                  <span className="text-[13px] text-[#475569]">
                    {ex.isSeeded ? "Đề mẫu hệ thống" : "Đề bạn đã tạo"}
                  </span>
                </div>
                <h3 className="mt-3 font-serif text-[17px] font-bold text-[#1B2B5B]">
                  {ex.title}
                </h3>
                <p className="mt-1 tabular-nums text-[13px] text-[#475569]">
                  {ex.subject} · {ex.grade} · {ex.questions.length} câu ·{" "}
                  {ex.durationMinutes} phút
                </p>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#DCE2EC] pt-3">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onCopyCode(ex.code)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#CBD4E1] px-3 py-2 text-[13px] font-semibold text-[#1B2B5B] hover:bg-[#F4F6F9]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copiedCode === ex.code ? "Đã chép" : "Chép mã"}
                  </button>
                  <Link
                    href={`/exam/${ex.id}`}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#243B9A] px-3.5 py-2 text-[13px] font-semibold text-white hover:bg-[#1B2B5B]"
                  >
                    Vào thi
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {!ex.isSeeded && (
                  <button
                    type="button"
                    onClick={() => onDeleteExam(ex.id)}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-3 py-2 text-[13px] font-semibold text-[#C62F2F] hover:bg-[#C62F2F]/10"
                  >
                    <Trash2 className="h-4 w-4" />
                    Xóa
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-[17px] font-bold text-[#1B2B5B]">
          Phiếu bài tập & Giáo án đã lưu ({savedDocs.length})
        </h2>
        {savedDocs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#CBD4E1] bg-white p-8 text-center text-[15px] text-[#475569]">
            Chưa có Phiếu bài tập hoặc Giáo án nào được lưu trên trình duyệt này.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {savedDocs.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-col justify-between rounded-2xl border border-[#DCE2EC] bg-white p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-lg px-2.5 py-1 text-[13px] font-semibold ${
                        doc.documentType === "worksheet"
                          ? "bg-[#243B9A]/10 text-[#243B9A]"
                          : "bg-[#17352E]/10 text-[#17352E]"
                      }`}
                    >
                      {doc.documentType === "worksheet"
                        ? "Phiếu bài tập"
                        : "Giáo án GDPT 2018"}
                    </span>
                    <span className="tabular-nums text-[13px] text-[#475569]">
                      {doc.createdAt}
                    </span>
                  </div>
                  <h3 className="mt-3 font-serif text-[17px] font-bold text-[#1B2B5B]">
                    {doc.title}
                  </h3>
                  <p className="mt-1 tabular-nums text-[13px] text-[#475569]">
                    {doc.subject} · {doc.grade}
                    {doc.documentType === "worksheet"
                      ? ` · ${doc.worksheet.exercises.length} bài tập`
                      : ` · ${BOOK_SERIES_LABELS[doc.bookSeries]} · ${doc.lessonPlan.durationMinutes} phút`}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#DCE2EC] pt-3">
                  <button
                    type="button"
                    onClick={() => onOpenStudyDoc(doc)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#17352E] px-3.5 py-2 text-[13px] font-semibold text-white hover:bg-[#1B2B5B]"
                  >
                    <Eye className="h-4 w-4" />
                    Mở xem & sửa
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteStudyDoc(doc.id)}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-3 py-2 text-[13px] font-semibold text-[#C62F2F] hover:bg-[#C62F2F]/10"
                  >
                    <Trash2 className="h-4 w-4" />
                    Xóa
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
