# SPEC — EduExam.ai (Phiên bản Miễn phí, Đơn giản, Không đăng nhập)

## 1. Mục tiêu & Nguyên tắc
- Công cụ **miễn phí**, không đăng nhập, không Supabase, không hạn mức theo user cho giáo viên Việt Nam soạn **Đề thi**, **Phiếu bài tập**, **Giáo án**.
- Bảo toàn 100% phòng thi 13 dạng câu hỏi ([`src/types/exam.ts`](src/types/exam.ts)), bộ chấm điểm ([`src/lib/grader.ts`](src/lib/grader.ts)), các route công khai (`/`, `/exam-library`, `/exam/[id]`, `/exam/code-entry`, `/question-types`, `/pricing`) và lưu trữ `localStorage`. Trang `/terms` nêu rõ Điều khoản & Quyền riêng tư tiếng Việt.

## 2. Kiến trúc Backend, Chống lạm dụng & Giới hạn Vercel
- **Route `/api/generate`** (`maxDuration = 60`): gọi `gemini-2.5-flash` qua `LLMAdapter` ở server (key chỉ ở `GEMINI_API_KEY`; không dùng `x-ai-key`). Hỗ trợ `MockLLMAdapter` (`AI_PROVIDER=mock`) ở dev; chặn ở `NODE_ENV=production`.
- **IP đáng tin cậy & Rate limit**: Trên Vercel đọc `x-vercel-forwarded-for` (fallback `x-real-ip`), bỏ qua header client tự đặt (`x-client-ip`, `x-forwarded-for` giả mạo). Dev dùng `InMemoryRateLimiter` (không đáng tin cậy trên Vercel Serverless do đa instance/cold start); production bắt buộc `UpstashRedisRateLimiter` + `RATE_LIMIT_IP_RPM` (fail-closed nếu thiếu).
- **Trần toàn hệ thống (`DAILY_GENERATION_CAP`)**: Đếm số lượt sinh mỗi ngày theo giờ Việt Nam (`Asia/Ho_Chi_Minh`) qua Upstash ở production (fail-closed nếu thiếu).
- **Chốt chi phí & Kiểm định chất lượng**: `prompt <= 1.500 ký tự`, `questionCount <= 30`, timeout `35s`; log token vào/ra (không log nội dung prompt); sau Zod validate tiếp ngữ nghĩa (`exam-validator.ts`: đáp án nằm trong lựa chọn, số câu khớp spec, tổng điểm hợp lệ, không trùng câu) và gắn cờ câu nghi ngờ.
- **Giới hạn Vercel Hobby & Đề dài**: Theo tài liệu chính thức Vercel, gói Hobby có `maxDuration` mặc định/tối đa **300 giây** khi bật **Fluid Compute** (và **60 giây** ở cấu hình cũ không bật Fluid Compute). Với đề dài hoặc giai đoạn sau, chuyển sang **streaming SSE** hoặc **chia nhỏ gọi theo nhóm câu hỏi** để phản hồi sớm và tránh timeout.

## 3. Lộ trình 4 bước (Dừng duyệt sau mỗi bước)
- **Bước (a)**: Tab *"Tạo bằng AI"* sinh **Đề thi** (`prompt → spec → sinh đề → validate Zod + ngữ nghĩa → hiển thị`) với 4 dạng câu (*trắc nghiệm, đúng/sai, trả lời ngắn, tự luận*).
- **Bước (b)**: Mở rộng thêm **Phiếu bài tập** và **Giáo án** (GDPT 2018).
- **Bước (c)**: Render công thức Toán/Hóa **KaTeX**, xuất **Word (`.docx`)** chuẩn đề thi VN và in **A4**.
- **Bước (d)**: **Tạo đề từ file/ảnh** (PDF, DOCX, JPG/PNG).
