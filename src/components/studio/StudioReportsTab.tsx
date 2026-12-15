"use client";

import React from "react";
import { ExamSubmission } from "@/types/exam";

interface StudioReportsTabProps {
  submissions: ExamSubmission[];
  avgPercent: number;
}

export function StudioReportsTab({
  submissions,
  avgPercent,
}: StudioReportsTabProps) {
  return (
    <div className="mt-8 space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#DCE2EC] bg-white p-5">
          <div className="text-[13px] font-semibold text-[#475569]">
            Tổng lượt nộp bài
          </div>
          <div className="mt-1 tabular-nums text-[28px] font-bold text-[#1B2B5B]">
            {submissions.length}
          </div>
        </div>
        <div className="rounded-2xl border border-[#DCE2EC] bg-white p-5">
          <div className="text-[13px] font-semibold text-[#475569]">
            Tỷ lệ điểm trung bình
          </div>
          <div className="mt-1 tabular-nums text-[28px] font-bold text-[#243B9A]">
            {avgPercent}%
          </div>
        </div>
        <div className="rounded-2xl border border-[#DCE2EC] bg-white p-5">
          <div className="text-[13px] font-semibold text-[#475569]">
            Bài thi có chuyển tab
          </div>
          <div className="mt-1 tabular-nums text-[28px] font-bold text-[#C62F2F]">
            {submissions.filter((s) => s.tabSwitches > 0).length}
          </div>
        </div>
      </div>

      {submissions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD4E1] bg-white p-10 text-center text-[15px] text-[#475569]">
          Chưa có lượt nộp bài nào được ghi nhận trên trình duyệt này.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#DCE2EC] bg-white">
          <table className="w-full text-left text-[15px]">
            <thead className="border-b border-[#DCE2EC] bg-[#F4F6F9] text-[13px] text-[#475569]">
              <tr>
                <th className="px-4 py-3 font-semibold">Thí sinh</th>
                <th className="px-4 py-3 font-semibold">Đề thi</th>
                <th className="px-4 py-3 font-semibold">Chế độ</th>
                <th className="px-4 py-3 font-semibold">Điểm số</th>
                <th className="px-4 py-3 font-semibold">Rời tab</th>
                <th className="px-4 py-3 font-semibold">Thời gian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE2EC] tabular-nums">
              {submissions.map((sub) => (
                <tr key={sub.id} className="hover:bg-[#F4F6F9]/50">
                  <td className="px-4 py-3 font-medium text-[#1B2B5B]">
                    {sub.studentName}
                  </td>
                  <td className="px-4 py-3 text-[#475569]">
                    <span className="mr-2 rounded-lg bg-[#F4F6F9] px-2 py-0.5 text-[13px] font-semibold text-[#1B2B5B]">
                      {sub.examCode}
                    </span>
                    {sub.examTitle}
                  </td>
                  <td className="px-4 py-3 text-[13px]">
                    {sub.mode === "exam" ? "Thi" : "Ôn tập"}
                  </td>
                  <td className="px-4 py-3 font-bold text-[#243B9A]">
                    {sub.totalScore} / {sub.maxScore}
                  </td>
                  <td className="px-4 py-3 text-[13px]">
                    {sub.tabSwitches > 0 ? (
                      <span className="rounded-lg bg-[#F6D54A]/40 px-2 py-0.5 font-semibold text-[#1B2B5B]">
                        {sub.tabSwitches} lần
                      </span>
                    ) : (
                      <span className="rounded-lg bg-[#17352E]/10 px-2 py-0.5 font-semibold text-[#17352E]">
                        0
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[13px] text-[#475569]">
                    {sub.durationSeconds}s
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
