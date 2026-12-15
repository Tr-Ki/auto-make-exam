# auto-make-exam (EduExam.ai)

Công cụ miễn phí, không cần đăng nhập dành cho **giáo viên Việt Nam** soạn **Đề thi**, **Phiếu bài tập** và **Giáo án chuẩn GDPT 2018** bằng AI, tích hợp hiển thị công thức **KaTeX**, xuất file **Word (`.docx`)** có phương trình OMML, xem trước & **In A4**, cùng phòng thi trực tuyến hỗ trợ **13 dạng câu hỏi chuẩn hóa**.

---

## Truy cập trang web trực tuyến

- **Trang chủ**: https://auto-make-exam.vercel.app
- **AI Studio (Soạn Đề thi · Phiếu bài tập · Giáo án)**: https://auto-make-exam.vercel.app/studio
- **Trải nghiệm 13 dạng câu hỏi**: https://auto-make-exam.vercel.app/question-types
- **Kho đề thi công khai**: https://auto-make-exam.vercel.app/exam-library
- **Vào thi bằng mã**: https://auto-make-exam.vercel.app/exam/code-entry
- **Điều khoản & Quyền riêng tư**: https://auto-make-exam.vercel.app/terms
- **Bảng giá**: https://auto-make-exam.vercel.app/pricing

### Mã đề trải nghiệm nhanh
Vào mục **Vào thi bằng mã** tại https://auto-make-exam.vercel.app/exam/code-entry và nhập một trong các mã:

| Mã đề | Nội dung |
| :--- | :--- |
| `DEMO13` | Đề trải nghiệm đầy đủ cả 13 dạng câu hỏi |
| `IELTS1` | IELTS Academic Mini Practice (Reading, Writing & Speaking) |
| `MATH12` | Đề ôn thi Tốt nghiệp THPT – Toán 12 (Cấu trúc 2025) |
| `PHYS11` | Kiểm tra giữa kỳ Vật lý 11 (Dao động & Sóng) |

---

## Tính năng đã hoàn thiện

### 1. AI Studio (`/studio`) — 4 chế độ tạo tài liệu
- **Đề thi (4 dạng câu hỏi cốt lõi)**: Luồng *Mô tả tự nhiên → Phân tích Spec (chỉnh nhanh ma trận, mức độ nhận biết/thông hiểu/vận dụng/vận dụng cao, thời lượng, số câu) → Sinh đề qua server LLM + kiểm định Zod Schema (tự retry tối đa 2 lần) → Kiểm tra ngữ nghĩa đáp án/trùng lặp → Phát hành mã phòng thi 6 ký tự*.
- **Phiếu bài tập phân hóa**: Tạo phiếu bám sát mục tiêu/kỹ năng trọng tâm, phân hóa rõ theo 3 mức **Cơ bản · Trung bình · Nâng cao**, có tùy chọn nhóm năng lực mục tiêu, gợi ý, đáp án và lời giải chi tiết.
- **Giáo án GDPT 2018 (Công văn 5512)**: Hỗ trợ chọn bộ sách (**Kết nối tri thức với cuộc sống**, **Chân trời sáng tạo**, **Cánh diều**, **Khác**); sinh đủ *I. Mục tiêu (Kiến thức, Năng lực, Phẩm chất)*, *II. Thiết bị & học liệu (GV/HS)*, *III. Tiến trình 4 hoạt động (Khởi động, Hình thành kiến thức, Luyện tập, Vận dụng)* và *IV. Đánh giá & dặn dò*.
- **Tạo từ câu hỏi có sẵn (Không cần LLM)**:
  - **1. Nhập thủ công**: Thêm/sửa/nhân bản/xóa/sắp xếp câu hỏi thuộc 4 dạng (`Trắc nghiệm`, `Đúng / Sai`, `Trả lời ngắn`, `Tự luận`), nhập điểm từng câu, tự tính tổng điểm, hiển thị KaTeX trực tiếp và bảng xem trước danh sách câu hỏi.
  - **2. Tải file câu hỏi & đáp án**: Hỗ trợ tải **1 file chung** hoặc **2 file riêng** (file câu hỏi + file đáp án) định dạng `DOCX`, `PDF`, `XLSX`, `CSV`, `JPG`, `PNG` (giới hạn `5 MB`, kiểm tra MIME + magic bytes). File văn bản/bảng tính được xử lý trực tiếp trên server mà không gọi LLM; mục không chắc chắn được gắn nhãn **Cần kiểm tra** trước khi xác nhận dữ liệu; ảnh chụp/PDF scan hỗ trợ tùy chọn bật **Nhờ AI nhận diện**.
- **Lưu trữ trên trình duyệt**: Đề thi, Phiếu bài tập và Giáo án được lưu cục bộ bằng `localStorage` để giáo viên mở xem lại, chỉnh sửa, xuất `.docx`, in A4 hoặc mở phòng thi bất kỳ lúc nào.

### 2. Công thức KaTeX, Xuất Word (`.docx`) & In A4
- **Hiển thị KaTeX**: Hỗ trợ cả inline (`$...$`, `\(...\)`) và display math (`$$...$$`, `\[...\]`), làm sạch HTML theo allowlist (`sanitizeKatexHtml`) và hiển thị pill cảnh báo thân thiện nếu công thức sai cú pháp mà không làm hỏng trang.
- **Xuất Word (`.docx`)**: Xuất file Word khổ A4 chuẩn Việt Nam cho cả Đề thi, Phiếu bài tập và Giáo án bằng `docx`; chuyển đổi công thức Toán/Lý sang Word Equation (OMML) qua `docx/math`, tự động fallback sang văn bản Unicode dễ đọc và thông báo cho giáo viên khi gặp macro chưa hỗ trợ; cho phép bật/tắt đáp án & lời giải chi tiết.
- **Xem trước & In A4**: Modal xem trước khổ A4 đáp ứng trên desktop & mobile, tùy chọn **Kèm đáp án** / **Kèm lời giải chi tiết**, CSS `@media print` ẩn điều khiển và hạn chế ngắt câu hỏi/bảng/công thức giữa trang.

### 3. Phòng thi trực tuyến 13 dạng câu hỏi (`/exam/[id]`)
- Hỗ trợ đầy đủ 13 dạng: `mcq_single`, `mcq_multiple`, `true_false`, `true_false_multi`, `true_false_ng`, `fill_blank`, `short_answer`, `numerical`, `cloze_dropdown`, `matching`, `ordering`, `essay`, `speaking`.
- Đếm ngược thời gian, theo dõi chuyển tab (`visibilitychange` / `blur`), chấm điểm tự động và báo cáo điểm trong AI Studio.

### 4. Bảo mật & Chống lạm dụng phía Server
- Toàn bộ khóa API LLM (`GEMINI_API_KEY`) chỉ chạy ở server (đã loại bỏ hoàn toàn việc nhận key từ phía client).
- Giới hạn tần suất theo IP (`RATE_LIMIT_IP_RPM`) và trần lượt sinh toàn hệ thống theo ngày giờ Việt Nam (`DAILY_GENERATION_CAP`), áp dụng cơ chế *fail-closed* khi thiếu cấu hình bắt buộc (sử dụng Upstash Redis ở môi trường production trên Vercel).

---

## Công nghệ sử dụng

- **Framework**: Next.js 16 (App Router, Turbopack), React 19, TypeScript
- **Giao diện & Công thức**: Tailwind CSS v4, Lucide Icons, KaTeX (`katex`)
- **Xuất / Trích xuất tài liệu & Kiểm định**: `docx` (Word + OMML), `unpdf` (đọc PDF), `zod`, `zod-to-json-schema`
- **Kiểm thử**: Vitest (`vitest run`)

---

## Cài đặt & Chạy trên máy cá nhân

```bash
npm install
cp .env.example .env.local
npm run dev
```

Mở trình duyệt tại `http://localhost:3000`.

### Biến môi trường chính (`.env.local`)
Xem chi tiết trong [`.env.example`](.env.example):
- `AI_PROVIDER`: `"mock"` (chạy thử offline không tốn quota) hoặc `"gemini"` (mặc định production).
- `GEMINI_API_KEY`: API key Google Gemini phía server (bắt buộc khi `AI_PROVIDER=gemini`).
- `AI_MODEL`: Mặc định `gemini-2.5-flash`.
- `RATE_LIMIT_IP_RPM`: Số request tối đa mỗi phút trên mỗi IP (ví dụ `20`).
- `DAILY_GENERATION_CAP`: Tổng số lượt sinh tối đa mỗi ngày theo giờ Việt Nam (ví dụ `100`).
- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`: Bắt buộc khi `NODE_ENV=production` để đồng bộ rate limit và giới hạn ngày trên Vercel Serverless.

### Các lệnh hữu ích

```bash
npm test         # Chạy toàn bộ unit & API tests bằng Vitest
npm run build    # Kiểm tra TypeScript và production build Next.js
npm run test:gemini  # Kiểm tra nhanh kết nối GEMINI_API_KEY thật (1 request mẫu)
```
