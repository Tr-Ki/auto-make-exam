import React from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { ShieldCheck, ArrowLeft } from "lucide-react";

export default function TermsAndPrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <Link
          href="/studio"
          className="mb-5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Quay lại AI Studio
        </Link>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Điều khoản sử dụng & Quyền riêng tư
              </h1>
              <p className="text-xs text-slate-500">
                Phiên bản dành cho giáo viên sử dụng công cụ miễn phí không đăng nhập
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-5 text-sm leading-relaxed text-slate-700">
            <section>
              <h2 className="text-base font-bold text-slate-900">
                1. Cách xử lý nội dung tạo đề bằng AI
              </h2>
              <p className="mt-1.5">
                Khi bạn bấm <strong>Phân tích Spec</strong> hoặc{" "}
                <strong>Sinh đề</strong>, nội dung mô tả yêu cầu sẽ được gửi qua
                máy chủ của chúng tôi tới dịch vụ trí tuệ nhân tạo của{" "}
                <strong>Google (Gemini API)</strong> để tạo cấu trúc đề thi và
                câu hỏi.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900">
                2. Không lưu trữ trên máy chủ — Lưu cục bộ tại trình duyệt
              </h2>
              <p className="mt-1.5">
                Hệ thống <strong>không yêu cầu đăng nhập</strong> và{" "}
                <strong>không lưu trữ</strong> đề thi, câu hỏi hay nội dung lời
                nhắc của bạn trên cơ sở dữ liệu máy chủ. Toàn bộ đề thi bạn đã
                tạo hoặc bài làm thử được lưu trực tiếp trên trình duyệt của bạn (
                <code>localStorage</code>). Nếu bạn xóa dữ liệu trình duyệt, các
                đề đã lưu cục bộ cũng sẽ bị xóa.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900">
                3. Lưu ý an toàn & kiểm duyệt chuyên môn
              </h2>
              <ul className="mt-1.5 list-disc space-y-1.5 pl-5">
                <li>
                  Tuyệt đối <strong>không nhập thông tin cá nhân nhạy cảm</strong>{" "}
                  (họ tên thật, ngày sinh, email, số điện thoại của học sinh hoặc
                  đồng nghiệp) vào ô yêu cầu tạo đề AI.
                </li>
                <li>
                  Nội dung do AI sinh ra chỉ mang tính hỗ trợ soạn thảo. Giáo viên
                  cần rà soát lại kiến thức, đáp án và biểu điểm (đặc biệt các câu
                  được gắn cờ <em>&ldquo;Cần kiểm tra lại&rdquo;</em>) trước khi
                  sử dụng cho học sinh.
                </li>
                <li>
                  Để duy trì công cụ miễn phí cho tất cả giáo viên, hệ thống áp
                  dụng giới hạn số lượt sinh theo địa chỉ mạng và tổng lượt sinh
                  toàn hệ thống mỗi ngày.
                </li>
              </ul>
            </section>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
