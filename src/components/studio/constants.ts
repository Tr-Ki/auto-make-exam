import React from "react";
import { BookOpen, ClipboardList, FileText, SlidersHorizontal } from "lucide-react";
import { BookSeries, DocumentType } from "@/lib/schemas/documents";
import { QuestionType } from "@/types/exam";

export type StudioTab = "create" | "exams" | "reports";
export type StudioMode = DocumentType | "from_existing";

export interface MatrixRow {
  topic: string;
  nhanBietCount: number;
  thongHieuCount: number;
  vanDungCount: number;
  vanDungCaoCount: number;
  totalPoints: number;
}

export const DOCUMENT_TYPE_OPTIONS: Array<{
  id: StudioMode;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "exam",
    label: "Đề thi",
    desc: "Ma trận 4 mức độ, thang điểm, đáp án",
    icon: FileText,
  },
  {
    id: "worksheet",
    label: "Phiếu bài tập",
    desc: "Bám kỹ năng, phân hóa mức độ",
    icon: ClipboardList,
  },
  {
    id: "lesson_plan",
    label: "Giáo án",
    desc: "Chuẩn GDPT 2018 · 4 hoạt động CV 5512",
    icon: BookOpen,
  },
  {
    id: "from_existing",
    label: "Tạo từ câu hỏi có sẵn",
    desc: "Nhập tay hoặc tải file câu hỏi, đáp án",
    icon: SlidersHorizontal,
  },
];

export const BOOK_SERIES_OPTIONS: Array<{ value: BookSeries; label: string }> = [
  { value: "ket_noi_tri_thuc", label: "Kết nối tri thức với cuộc sống" },
  { value: "chan_troi_sang_tao", label: "Chân trời sáng tạo" },
  { value: "canh_dieu", label: "Cánh diều" },
  { value: "khac", label: "Khác / Tự chọn" },
];

export const BOOK_SERIES_LABELS: Record<BookSeries, string> = {
  ket_noi_tri_thuc: "Kết nối tri thức với cuộc sống",
  chan_troi_sang_tao: "Chân trời sáng tạo",
  canh_dieu: "Cánh diều",
  khac: "Khác / Tự chọn",
};

export const WORKSHEET_LEVEL_META: Record<
  "co_ban" | "trung_binh" | "nang_cao",
  { label: string; badgeClass: string }
> = {
  co_ban: {
    label: "Cơ bản",
    badgeClass: "bg-[#17352E]/10 text-[#17352E] border-[#17352E]/25",
  },
  trung_binh: {
    label: "Trung bình",
    badgeClass: "bg-[#243B9A]/10 text-[#243B9A] border-[#243B9A]/25",
  },
  nang_cao: {
    label: "Nâng cao",
    badgeClass: "bg-[#C62F2F]/10 text-[#C62F2F] border-[#C62F2F]/25",
  },
};

export const LESSON_STEP_LABELS: Record<string, string> = {
  khoi_dong: "1. Khởi động",
  hinh_thanh_kien_thuc: "2. Hình thành kiến thức",
  luyen_tap: "3. Luyện tập",
  van_dung: "4. Vận dụng",
};

export const STEP_A_QUESTION_GROUPS: Array<{
  id: QuestionType;
  label: string;
}> = [
  { id: "mcq_single", label: "Trắc nghiệm" },
  { id: "true_false", label: "Đúng / Sai" },
  { id: "short_answer", label: "Trả lời ngắn" },
  { id: "essay", label: "Tự luận" },
];

export const SAMPLE_PROMPTS_BY_TYPE: Record<
  DocumentType,
  Array<{ label: string; prompt: string; bookSeries?: BookSeries }>
> = {
  exam: [
    {
      label: "Toán 10 · 15 phút",
      prompt:
        "Tạo đề kiểm tra 15 phút Toán lớp 10 về Hàm số bậc hai, gồm 6 câu kết hợp trắc nghiệm, đúng/sai, trả lời ngắn và tự luận.",
    },
    {
      label: "Tiếng Anh 8 · 45 phút",
      prompt:
        "Tạo đề kiểm tra 45 phút Tiếng Anh lớp 8 chủ đề Environment, gồm 10 câu đa dạng trắc nghiệm, đúng/sai, trả lời ngắn và viết đoạn văn.",
    },
    {
      label: "Vật lý 11 · Dao động",
      prompt:
        "Tạo đề kiểm tra 15 phút Vật lý lớp 11 về Dao động điều hòa, 6 câu gồm trắc nghiệm, đúng/sai và bài toán tính toán.",
    },
    {
      label: "Lịch sử 12 · 15 phút",
      prompt:
        "Tạo đề kiểm tra 15 phút Lịch sử lớp 12 về Cách mạng tháng Tám 1945, 6 câu gồm trắc nghiệm, đúng/sai 4 ý và câu tự luận ngắn.",
    },
  ],
  worksheet: [
    {
      label: "Toán 10 · Bất phương trình",
      prompt:
        "Tạo phiếu bài tập Toán lớp 10 kỹ năng giải bất phương trình bậc hai một ẩn, gồm 6 bài phân hóa cơ bản, trung bình, nâng cao kèm gợi ý và đáp án.",
    },
    {
      label: "Tiếng Anh 7 · Thì hiện tại đơn",
      prompt:
        "Tạo phiếu bài tập Tiếng Anh lớp 7 rèn kỹ năng chia động từ thì Hiện tại đơn và Hiện tại tiếp diễn, gồm 6 bài phân hóa mức độ.",
    },
    {
      label: "Hóa học 9 · Oxit & Axit",
      prompt:
        "Tạo phiếu bài tập Hóa học lớp 9 về viết và cân bằng phương trình phản ứng của Oxit và Axit, 6 bài tập kèm gợi ý giải.",
    },
  ],
  lesson_plan: [
    {
      label: "Toán 10 · Kết nối tri thức",
      prompt:
        "Soạn giáo án GDPT 2018 môn Toán lớp 10 bộ sách Kết nối tri thức, bài Hàm số bậc hai, thời lượng 45 phút với đủ 4 hoạt động.",
      bookSeries: "ket_noi_tri_thuc",
    },
    {
      label: "Ngữ văn 6 · Chân trời sáng tạo",
      prompt:
        "Soạn giáo án GDPT 2018 môn Ngữ văn lớp 6 bộ sách Chân trời sáng tạo, bài Đọc hiểu văn bản Thánh Gióng, thời lượng 45 phút.",
      bookSeries: "chan_troi_sang_tao",
    },
    {
      label: "KHTN 8 · Cánh diều",
      prompt:
        "Soạn giáo án GDPT 2018 môn Khoa học tự nhiên lớp 8 bộ sách Cánh diều, bài Áp suất trên một bề mặt, thời lượng 45 phút.",
      bookSeries: "canh_dieu",
    },
  ],
};
