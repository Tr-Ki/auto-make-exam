import React from "react";
import Link from "next/link";
import { BookOpenCheck } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-[#DCE2EC] bg-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="space-y-3">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg font-bold text-[#1B2B5B]"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#17352E] text-white">
                <BookOpenCheck className="h-4 w-4" />
              </span>
              <span className="text-[17px]">
                EduExam<span className="text-[#243B9A]">.ai</span>
              </span>
            </Link>
            <p className="text-[15px] leading-relaxed text-[#475569]">
              Sổ soạn bài & khảo thí trực tuyến cho giáo viên Việt Nam: soạn đề
              thi, phiếu bài tập, giáo án GDPT 2018 và xuất Word chuẩn A4.
            </p>
          </div>

          <div>
            <h3 className="text-[15px] font-semibold text-[#1B2B5B]">
              Bàn soạn bài
            </h3>
            <ul className="mt-2 space-y-0.5 text-[15px] text-[#475569]">
              <li>
                <Link
                  href="/studio"
                  className="inline-flex min-h-[44px] items-center hover:text-[#243B9A]"
                >
                  Soạn đề thi & giáo án
                </Link>
              </li>
              <li>
                <Link
                  href="/question-types"
                  className="inline-flex min-h-[44px] items-center hover:text-[#243B9A]"
                >
                  13 dạng câu hỏi chuẩn hóa
                </Link>
              </li>
              <li>
                <Link
                  href="/exam-library"
                  className="inline-flex min-h-[44px] items-center hover:text-[#243B9A]"
                >
                  Kho đề thi công khai
                </Link>
              </li>
              <li>
                <Link
                  href="/exam/code-entry"
                  className="inline-flex min-h-[44px] items-center hover:text-[#243B9A]"
                >
                  Vào thi bằng mã
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-[15px] font-semibold text-[#1B2B5B]">
              Khung chương trình
            </h3>
            <ul className="mt-2 space-y-0.5 text-[15px] text-[#475569]">
              <li>
                <Link
                  href="/exam/math-12-thpt"
                  className="inline-flex min-h-[44px] items-center hover:text-[#243B9A]"
                >
                  THPT Quốc gia 2025 (Bộ GD&ĐT)
                </Link>
              </li>
              <li>
                <Link
                  href="/exam/ielts-mini-1"
                  className="inline-flex min-h-[44px] items-center hover:text-[#243B9A]"
                >
                  IELTS Academic 4 kỹ năng
                </Link>
              </li>
              <li>
                <Link
                  href="/exam/physics-11"
                  className="inline-flex min-h-[44px] items-center hover:text-[#243B9A]"
                >
                  Khoa học Tự nhiên & Vật lý
                </Link>
              </li>
              <li>
                <Link
                  href="/exam/demo-13-types"
                  className="inline-flex min-h-[44px] items-center hover:text-[#243B9A]"
                >
                  Đề trải nghiệm 13 dạng câu hỏi
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-[15px] font-semibold text-[#1B2B5B]">
              Thông tin & Chính sách
            </h3>
            <ul className="mt-2 space-y-0.5 text-[15px] text-[#475569]">
              <li>
                <Link
                  href="/pricing"
                  className="inline-flex min-h-[44px] items-center hover:text-[#243B9A]"
                >
                  Bảng giá sử dụng
                </Link>
              </li>
              <li>
                <Link
                  href="/terms"
                  className="inline-flex min-h-[44px] items-center hover:text-[#243B9A]"
                >
                  Điều khoản & Quyền riêng tư
                </Link>
              </li>
              <li>
                <Link
                  href="/studio?tab=reports"
                  className="inline-flex min-h-[44px] items-center hover:text-[#243B9A]"
                >
                  Báo cáo & Phân tích điểm số
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-[#DCE2EC] pt-6 text-[13px] text-[#475569] sm:flex-row sm:items-center">
          <p>© 2026 EduExam.ai — Sổ soạn bài cho giáo viên Việt Nam.</p>
          <p>Miễn phí soạn bài · Dữ liệu lưu trên trình duyệt của bạn</p>
        </div>
      </div>
    </footer>
  );
}
