# auto-make-exam (EduExam.ai)

Nền tảng tạo đề thi bằng AI, khảo thí trực tuyến hỗ trợ **13 dạng câu hỏi chuẩn hóa**, chấm điểm tự động theo Scoring Rubrics và Gia sư AI Socratic 24/7.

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
- **Phòng thi trực tuyến (`/exam/[id]` & `/exam/code-entry`)**: Đếm ngược thời gian, bảng điều hướng câu hỏi, giám sát chuyển tab (`visibilitychange` / `blur`), chế độ Ôn tập có Gia sư AI gợi ý từng bước.
- **Kho đề thi công khai (`/exam-library`)**: Bộ đề mẫu sẵn có (`DEMO13`, `IELTS1`, `MATH12`, `PHYS11`) cùng các đề do giáo viên tự tạo.
- **Chạy độc lập hoặc gắn LLM thật**: Hoạt động ngay ở chế độ Demo không cần API key; hỗ trợ cấu hình Gemini (`gemini-2.5-flash`) hoặc OpenAI (`gpt-4o-mini`) trong AI Studio hoặc qua biến môi trường `GEMINI_API_KEY` / `OPENAI_API_KEY`.

## Cài đặt & Chạy local

```bash
npm install
npm run dev
```

Mở trình duyệt tại `http://localhost:3000`.
