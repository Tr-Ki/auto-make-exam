import type { Metadata } from "next";
import { Commissioner, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import "katex/dist/katex.min.css";

const commissioner = Commissioner({
  variable: "--font-commissioner",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "EduExam AI – Nền tảng tạo đề & khảo thí thông minh bằng AI",
  description:
    "Tạo đề thi bằng AI, khảo thí trực tuyến với 13 dạng câu hỏi chuẩn hóa, chấm điểm tự động theo Scoring Rubrics và gia sư AI 24/7.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${commissioner.variable} ${jetbrainsMono.variable} h-full scroll-smooth antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#FAF9F6] text-slate-900 font-sans selection:bg-blue-600/15 selection:text-blue-900">
        {children}
      </body>
    </html>
  );
}
