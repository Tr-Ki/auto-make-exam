# auto-make-exam (EduExam.ai)

Nền tảng tạo đề thi bằng AI, khảo thí trực tuyến hỗ trợ **13 dạng câu hỏi chuẩn hóa**, chấm điểm tự động theo Scoring Rubrics và Gia sư AI Socratic 24/7.

## Truy cập trực tuyến (Live Demo)

- **Trang chủ (Production URL)**: https://auto-make-exam.vercel.app
- **Trải nghiệm 13 dạng câu hỏi**: https://auto-make-exam.vercel.app/question-types
- **Kho đề thi công khai**: https://auto-make-exam.vercel.app/exam-library
- **Vào thi bằng mã**: https://auto-make-exam.vercel.app/exam/code-entry
- **AI Exam Studio (Tạo đề & Quản lý)**: https://auto-make-exam.vercel.app/studio
- **Bảng giá**: https://auto-make-exam.vercel.app/pricing

### Mã đề trải nghiệm nhanh
Vào mục **Vào thi bằng mã** và nhập một trong các mã sau:

| Mã đề | Nội dung |
| :--- | :--- |
| `DEMO13` | Đề trải nghiệm đầy đủ cả 13 dạng câu hỏi |
| `IELTS1` | IELTS Academic Mini Practice (Reading, Writing & Speaking) |
| `MATH12` | Đề ôn thi Tốt nghiệp THPT – Toán 12 (Cấu trúc 2025) |
| `PHYS11` | Kiểm tra giữa kỳ Vật lý 11 (Dao động & Sóng) |

---

## Tính năng chính

- **AI Exam Studio (`/studio`)**: Sinh đề thi tự động từ chủ đề hoặc ngữ liệu đầu vào, hiệu đính câu hỏi, phát hành mã phòng thi 6 ký tự, xem báo cáo điểm và xuất in PDF.
- **13 dạng câu hỏi chuẩn hóa (`/question-types`)**:
  1. Trắc nghiệm 1 đáp án (`mcq_single`)
  2. Trắc nghiệm nhiều đáp án (`mcq_multiple`)
  3. Đúng / Sai (`true_false`)
  4. Đúng / Sai 4 mệnh đề — chuẩn THPT 2025 (`true_false_multi`)
  5. True / False / Not Given — chuẩn IELTS (`true_false_ng`)
  6. Điền vào chỗ trống (`fill_blank`)
  7. Trả lời ngắn (`short_answer`)
  8. Trả lời bằng số có sai số (`numerical`)
  9. Điền chọn Dropdown (`cloze_dropdown`)
  10. Nối đôi (`matching`)
  11. Sắp xếp thứ tự (`ordering`)
  12. Tự luận chấm theo Scoring Rubric (`essay`)
  13. Nói có ghi âm trực tiếp qua trình duyệt (`speaking`)
- **Phòng thi trực tuyến (`/exam/[id]`)**: Đếm ngược thời gian, bảng điều hướng câu hỏi, giám sát chuyển tab (`visibilitychange` / `blur`), chế độ Ôn tập có Gia sư AI gợi ý từng bước.
- **Chạy độc lập hoặc gắn LLM thật**: Hoạt động ngay ở chế độ Demo không cần API key; hỗ trợ cấu hình Gemini (`gemini-2.5-flash`) hoặc OpenAI (`gpt-4o-mini`) trong AI Studio hoặc qua biến môi trường `GEMINI_API_KEY` / `OPENAI_API_KEY`.

## Công nghệ sử dụng

- **Framework**: Next.js 16 (App Router), React 19, TypeScript
- **UI & Styling**: Tailwind CSS v4, Lucide Icons, Google Fonts (`Commissioner`, `JetBrains Mono`)
- **Lưu trữ & AI**: Client-first `localStorage` + API Routes (`/api/ai/generate-exam`, `/api/ai/grade`, `/api/ai/tutor`)

## Cài đặt & Chạy local

```bash
npm install
npm run dev
```

Mở trình duyệt tại `http://localhost:3000`.
