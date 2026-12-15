import type { Metadata } from "next";
import { Be_Vietnam_Pro, Source_Serif_4 } from "next/font/google";
import "./globals.css";
import "katex/dist/katex.min.css";

const beVietnamPro = Be_Vietnam_Pro({
  variable: "--font-sans-ui",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
});

const sourceSerif = Source_Serif_4({
  variable: "--font-serif-paper",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "600", "700"],
});

export const metadata: Metadata = {
  title: "EduExam.ai – Sổ soạn bài & Khảo thí thông minh cho Giáo viên",
  description:
    "Soạn đề thi, phiếu bài tập, giáo án GDPT 2018 bằng AI, nhập câu hỏi có sẵn từ DOCX/PDF/Excel, xuất Word & In A4 chuẩn Việt Nam.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${beVietnamPro.variable} ${sourceSerif.variable} h-full scroll-smooth antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#F4F6F9] text-[#1B2B5B] font-sans selection:bg-[#243B9A]/15 selection:text-[#1B2B5B]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#17352E] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
        >
          Chuyển đến nội dung chính
        </a>
        {children}
      </body>
    </html>
  );
}
