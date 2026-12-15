# SPEC: EduExam.ai — Nền tảng Miễn phí Soạn Đề Thi, Phiếu Bài Tập, Giáo Án & Khảo Thí cho Giáo Viên Việt Nam (V2)

## 1. Mục tiêu & Nguyên tắc bất biến

Xây dựng nền tảng **miễn phí 100% cho tất cả giáo viên Việt Nam** soạn **Đề thi**, **Phiếu bài tập**, **Giáo án** (bám Chương trình GDPT 2018 & chuẩn IELTS), quản lý **Thư viện**, **Lớp học**, xử lý tệp tải lên và vận hành an toàn dưới **Hạn mức lượt dùng mỗi ngày** + **Trần chi phí cứng**.

### Ràng buộc bảo toàn hệ thống hiện có
- **Không phá logic phòng thi 13 dạng câu hỏi & chấm điểm**: giữ nguyên toàn bộ các route công khai hiện có (`/`, `/exam-library`, `/exam/[id]`, `/exam/code-entry`, `/question-types`), giữ nguyên hợp đồng dữ liệu 13 dạng câu hỏi trong `src/types/exam.ts` và toàn bộ logic chấm khách quan trong `src/lib/grader.ts`.
- **Nâng cấp trực tiếp khu vực AI Studio trên trang chủ / workspace hiện có**, giữ mọi route cũ hoạt động ổn định.
- **Trang `/pricing`**: chuyển sang hiển thị gói **Miễn phí cho Giáo viên**, biểu **Hạn mức ngày**, nút **Ủng hộ dự án** (ẩn nếu chưa cấu hình link) và **Mời đồng nghiệp**.

---

## 2. Tài liệu Tham chiếu Giao diện (Design Reference)

- Người dùng sẽ đặt 2 ảnh giao diện mẫu tại `docs/design-reference/`:
  - `docs/design-reference/home-christmas.png` (tổng thể trang chủ)
  - `docs/design-reference/studio-card.png` (cận cảnh card soạn thảo trung tâm)
- *(Ghi chú: Tại thời điểm chốt SPEC GĐ0, thư mục `docs/design-reference/` chưa có file; khi bắt đầu GĐ2/GĐ4, agent phải đọc trực tiếp 2 ảnh trên để khớp chi tiết màu sắc, khoảng cách và typography).*
- **Bố cục mục tiêu được ghi nhận vào SPEC**:
  1. **3 loại tài liệu dạng nút tròn (pill buttons)**: `Đề thi`, `Phiếu bài tập`, `Giáo án` đặt ở đầu khu vực tạo.
  2. **3 tab nằm trong một card trung tâm**: `Tạo bằng AI`, `Thiết kế đề`, `Tạo đề từ file`.
  3. **Thanh nhập liệu trong tab Tạo bằng AI**: ô nhập lời nhắc (`prompt`), ô dán ngữ cảnh phụ (khi mở rộng), nút **Đính kèm**, và nút **Gửi** kèm hiển thị số lượt dùng còn lại hôm nay.
  4. **Hàng chip gợi ý** ngay dưới card: các mẫu mặc định (`Toán 10 · 15 phút`, `Tiếng Anh 8 · 45 phút`, `Ngữ văn 6 · đọc hiểu`, `Tạo đề IELTS chuẩn format`) + chip động theo môn gần đây.
  5. **Khu vực `"Lớp học của bạn"`**: hiển thị danh sách lớp học nhanh, nút thêm lớp, và chọn lớp để cá nhân hóa bài tập.

---

## 3. Bản đồ Năng lực (Capability Map) & Lộ trình 7 Giai đoạn

| Module ID | Trách nhiệm chính | Phụ thuộc | Giai đoạn triển khai |
| :--- | :--- | :--- | :--- |
| `domain-contracts` | Schema DB Supabase (SQL + RLS + RPC Hạn mức ngày nguyên tử + Cost Ledger), Zod/JSON Schema cho 3 loại tài liệu, bảng hạn mức tập trung `src/config/quotas.ts`, fail-closed env validation | — | **Giai đoạn 1** |
| `auth-and-quotas` | Bắt buộc Google Auth (Supabase), hộp đồng ý dữ liệu học sinh, Cloudflare Turnstile, Rate limit (user + IP), Hạn mức ngày (reset 00:00 VN), hạn mức 24h đầu, Trần chi phí cứng (80%/100%), Mời đồng nghiệp (kèm điều kiện sinh thành công & chống đa tài khoản), Ủng hộ dự án | `domain-contracts` | **Giai đoạn 1 & 2** |
| `ai-core` | `LLMAdapter` phía server (mặc định `gemini-2.5-flash`), xóa `x-ai-key` client, model tiering (`AI_MODEL` vs `AI_VERIFY_MODEL`), prompt versioned, quy trình 2 bước (Spec → Stream + validate/retry 2 lần), cache theo spec thuần (cách ly dữ liệu file/lớp), Cá nhân hóa lớp ẩn danh, Rà soát độc lập Toán/Lý/Hóa, Telemetry | `auth-and-quotas` | **Giai đoạn 2 & 3** |
| `exam-editor` | Tab *Thiết kế đề* (kéo thả, chia phần, đổi điểm, undo/redo, auto-save, Ngân hàng câu hỏi, KaTeX, xem trước bản in) | `domain-contracts`, `ai-core` | **Giai đoạn 4** |
| `export-deliverables` | Lưu Thư viện, trang Gần đây, xuất DOCX (`docx`) & PDF (`@react-pdf/renderer` font Unicode NFC + chế độ in A4); **thực hiện Spike KaTeX → DOCX/PDF trước khi chốt Giai đoạn 4** | `domain-contracts` | **Giai đoạn 4** |
| `file-ingestion` | Nút *Đính kèm* + Tab *Tạo đề từ file* (PDF/DOCX/JPG/PNG, kiểm tra MIME + magic bytes, Supabase private bucket + signed URL + xóa file tạm, OCR, chống prompt injection, 2 chế độ) | `auth-and-quotas`, `ai-core`, `exam-editor` | **Giai đoạn 5** |
| `classrooms` | Quản lý Lớp học (tạo lớp, thêm học sinh tay / CSV-Excel có file mẫu), giao đề qua mã/link, thu bài, chấm trắc nghiệm, thống kê theo câu & chủ đề, ẩn danh hóa học sinh trước LLM | `auth-and-quotas`, `domain-contracts` | **Giai đoạn 6** |
| `admin-and-legal` | Trang Admin (`role=admin`: chi phí, top user, tỷ lệ lỗi, khóa tài khoản, đổi hạn mức khẩn cấp), Điều khoản & Quyền riêng tư VN, xóa tài khoản/dữ liệu, nút *Báo cáo nội dung sai*, Feature Flags | `auth-and-quotas`, `ai-core` | **Giai đoạn 2, 6 & 7** |

---

## 4. Phạm vi Chức năng Chi tiết (Mục A → J)

### A. Ba loại Tài liệu (nút tròn chọn loại)
1. **Đề thi**: Có **Ma trận đề** & đặc tả 4 mức độ (*Nhận biết, Thông hiểu, Vận dụng, Vận dụng cao*), thời lượng, tổng điểm, câu hỏi chia phần, đáp án, thang điểm và lời giải chi tiết.
2. **Phiếu bài tập**: Ngắn gọn, bám một kỹ năng hoặc một bài học, có phân hóa mức độ.
3. **Giáo án**: Bám **Chương trình GDPT 2018**, cho phép chọn bộ sách (*Kết nối tri thức*, *Chân trời sáng tạo*, *Cánh diều*, *Khác*), gồm: Mục tiêu, Chuẩn bị, Tiến trình hoạt động (4 bước), Đánh giá.

### B. Tab "Tạo bằng AI"
- **Hai giới hạn độ dài tách biệt** (chi tiết tại [CONSTRAINTS.md](file:///C:/Users/ASUS/.gemini/antigravity/scratch/autoexam-clone/CONSTRAINTS.md)):
  - Ô lời nhắc ngôn ngữ tự nhiên: tối đa **1.500 ký tự**.
  - Ô văn bản ngữ cảnh dán vào (bài đọc, đoạn trích Ngữ văn/IELTS, đề cương): tối đa **12.000 ký tự**.
- **Bước 1 — Sinh Đặc tả (Spec)**:
  - LLM chuyển lời nhắc thành JSON Schema chuẩn: môn, khối, chủ đề/bài, thời lượng, số câu, tỷ lệ mức độ, dạng câu (*trắc nghiệm, đúng/sai, trả lời ngắn, tự luận...*), bộ sách, độ khó.
  - Hiển thị Spec để giáo viên xem & chỉnh nhanh; có nút **"Sinh ngay"** để bỏ qua chỉnh sửa; hiển thị **số lượt dùng còn lại hôm nay**.
  - **Bước 2 — Sinh nội dung Streaming**:
    - Stream từng câu/mục lên giao diện; output qua lớp validate JSON Schema; sai tự retry tối đa 2 lần (nếu vẫn lỗi → hoàn lượt dùng tự động).
    - **Phạm vi dạng câu hỏi theo giai đoạn & thiết kế `responseSchema`**:
      - **Giai đoạn 2** chỉ sinh **4 dạng câu hỏi cốt lõi**: *trắc nghiệm (`mcq_single`/`mcq_multiple`), đúng/sai (`true_false`/`true_false_multi`), trả lời ngắn (`short_answer`/`numerical`/`fill_blank`), và tự luận (`essay`)*.
      - Sử dụng **`responseSchema` tách theo từng nhóm dạng câu hỏi** (`getPhase2GeminiSchemaForGroup` / `getPhase2ExamGeminiSchema` trong `src/lib/schemas/gemini-json-schema.ts`) thay vì một schema lồng ghép quá sâu cả 13 dạng, tránh giới hạn cấu trúc của Gemini.
    - **Quy tắc Cache dùng chung**: chỉ kiểm tra và ghi `spec_cache` khi đây là **Spec thuần** (không có tệp đính kèm, không có văn bản ngữ cảnh dán vào, không có dữ liệu lớp). Mọi kết quả có file, ngữ cảnh dán hoặc dữ liệu lớp là **riêng tư theo `teacher_id`**, tuyệt đối không vào cache chung.
- **Cá nhân hóa theo năng lực**:
  - Nếu chọn một **Lớp học** có dữ liệu kết quả: dùng điểm theo chủ đề (gắn **Mã học sinh ẩn danh**, tuyệt đối không gửi tên, ngày sinh, email hay mã thật của học sinh lên LLM) để chia nhóm và gợi ý tỷ lệ câu theo nhóm.
  - Nếu chưa có dữ liệu: hỏi giáo viên chọn nhóm (*Yếu, Trung bình, Khá, Giỏi*).
- **Chip "Gợi ý đề mẫu"**:
  - Chip mặc định: `Toán 10 · 15 phút`, `Tiếng Anh 8 · 45 phút`, `Ngữ văn 6 · đọc hiểu`, `Tạo đề IELTS chuẩn format` + danh sách chip động từ 3 môn gần đây của giáo viên.
- **KaTeX & IELTS**:
  - Render công thức Toán/Hóa bằng **KaTeX**; đề IELTS đúng cấu trúc 4 kỹ năng (*Reading/Listening/Writing/Speaking*), ghi chú rõ phần chưa tự sinh được ở V1 (audio).
- **Thao tác từng câu**: **Sinh lại câu này** (có trần 5 lượt/đề), **Đổi độ khó**, **Thêm/Xóa câu**, và nút **Báo cáo nội dung sai**.
- **Rà soát độc lập (Toán / Lý / Hóa)**:
  - Model rà soát (`AI_VERIFY_MODEL`) tự giải lại độc lập và đối chiếu đáp án; gắn cờ **Câu nghi ngờ** nếu mâu thuẫn. Kiểm tra đủ đáp án khớp số câu và phân bố mức độ theo Spec.

### C. Tab "Thiết kế đề" (Trình soạn thảo thủ công)
- Kéo thả sắp xếp câu hỏi, chia phần, đổi điểm từng câu, xem trước bản in A4.
- Thêm câu từ: (1) Tạo mới, (2) Ngân hàng câu hỏi trong Thư viện, (3) AI gợi ý ngay trong editor.
- Tự lưu nháp (auto-save), hoàn tác / làm lại (undo / redo).

### D. Tab "Tạo đề từ file"
- Nhận PDF, DOCX, JPG, PNG (tối đa 10 MB, tối đa 15 trang / 5 ảnh).
- Trích xuất văn bản + OCR ảnh/PDF scan (giữ công thức Toán nếu có), nhận diện câu hỏi & đáp án, chuyển thành đề chỉnh sửa được trong *Thiết kế đề*.
- Hai chế độ: **Chuyển nguyên đề** và **Sinh đề tương tự từ nội dung file**.
- Hiển thị tiến trình, độ tin cậy (`confidence`) và gắn cờ **Câu nghi ngờ**.

### E. Nút "Đính kèm"
- Menu: **Tải file từ máy**, **Chọn từ Thư viện** *(Dán liên kết ngoài nằm ngoài phạm vi V1)*.
- Kiểm tra loại file + dung lượng; hiển thị chip file có nút xóa `×`; dùng làm ngữ cảnh dữ liệu cho AI (cách ly chống prompt injection và không bao giờ đưa kết quả vào cache chung).

### F. Xuất và Lưu
- Lưu vào **Thư viện** trên Supabase Postgres; tìm kiếm, gắn nhãn (`môn, khối, loại`); trang **"Gần đây"** liệt kê tài liệu vừa làm.
- **Di chuyển dữ liệu `localStorage` cũ**: Sau khi giáo viên đăng nhập Google lần đầu, nếu trình duyệt có đề tự tạo cũ (`eduexam_custom_exams_v1`), hiển thị banner 1 chạm *"Nhập N đề cũ từ trình duyệt vào tài khoản"* để đồng bộ vào Thư viện Supabase.
- **Xuất DOCX & PDF**:
  - DOCX bằng `docx`; PDF bằng `@react-pdf/renderer` (nhúng font Unicode NFC tiếng Việt), kèm chế độ In A4 cho trang nhiều công thức.
  - Chuẩn đề thi Việt Nam (tiêu đề, họ tên, lớp, đáp án tách trang riêng, tùy chọn có/không lời giải).
  - **Spike bắt buộc trước Giai đoạn 4**: Thử nghiệm thực tế một đề Toán có phân số, căn, tích phân, mũ/chỉ số để chọn giải pháp nhúng công thức vào DOCX/PDF và báo cáo kết quả trước khi triển khai exporter.

### G. Lớp học (Bản tối thiểu V1)
- **"Thêm lớp"**: tạo lớp (tên, khối, môn).
- **Thêm học sinh**: nhập tay hoặc import Excel (`.xlsx`) / CSV (`.csv`), có nút tải file mẫu.
- **Giao đề cho lớp**: tạo mã/link gắn với lớp, thu bài, chấm tự động trắc nghiệm (tái sử dụng `grader.ts`), xem bảng điểm và thống kê cơ bản theo câu và theo chủ đề.

### H. Hạn mức Lượt dùng Mỗi ngày, Trần Chi phí cứng & Tối ưu Chi phí
*(Chi tiết định lượng xem [CONSTRAINTS.md](file:///C:/Users/ASUS/.gemini/antigravity/scratch/autoexam-clone/CONSTRAINTS.md)).*
- **Miễn phí toàn bộ cho giáo viên**, không thu phí thuê bao và không dùng ví Credits/promo.
- **Hạn mức ngày** làm mới lúc **00:00 giờ Việt Nam**, cấu hình tập trung tại **một file duy nhất** (`src/config/quotas.ts`): Đề thi `5`, Phiếu bài tập `10`, Giáo án `8`, Sinh lại 1 câu `20`, Trích xuất file `3`; tài khoản mới áp dụng hạn mức 24h đầu thấp hơn (`2 / 4 / 3 / 8 / 1`).
- **Giao dịch nguyên tử**: Trừ lượt qua Postgres RPC (`idempotency_key` unique, `SELECT ... FOR UPDATE` chống vượt hạn mức khi chạy đồng thời) và hoàn lượt tự động khi LLM lỗi.
- **Trần chi phí cứng (Fail-Closed)**: `DAILY_COST_CAP_USD` và `MONTHLY_COST_CAP_USD` bắt buộc có giá trị hợp lệ (thiếu → từ chối khởi động); chạm **80%** giảm 50% hạn mức áp dụng cho **lượt sinh mới** (user đã dùng `4/5` trước đó không bị lỗi hay âm số dư, `remaining_today = 0`) + báo Admin; chạm **100%** dừng toàn bộ lượt sinh mới. Kết hợp đặt giới hạn chi tiêu độc lập trên dashboard của nhà cung cấp LLM. Đo độ trễ khóa dòng `cost_buckets` (`reserve_rpc_latency_ms` + `pg_stat_activity`) trong Beta (chi tiết tại [CONSTRAINTS.md](file:///C:/Users/ASUS/.gemini/antigravity/scratch/autoexam-clone/CONSTRAINTS.md)).
- **Tối ưu chi phí**: Model tiering, cache theo Spec thuần (SHA-256), giới hạn độ dài prompt (1.500 ký tự), ngữ cảnh dán (12.000 ký tự), số trang file, và số lần sinh lại mỗi đề.
- **Hiển thị & Cộng đồng**:
  - Hiển thị **số lượt còn lại hôm nay** trên thanh công cụ.
  - **"Ủng hộ dự án"**: URL lấy từ `NEXT_PUBLIC_DONATE_URL`, ẩn hoàn toàn nếu chưa cấu hình.
  - **"Mời đồng nghiệp"**: chỉ cộng thưởng khi người được mời **đăng nhập Google và sinh thành công ít nhất 1 tài liệu**; giới hạn **trần cứng theo tháng** (`+10` lượt/tháng); phát hiện nhiều tài khoản qua chuẩn hóa email (Gmail dots/`+alias`), `ip_hash` và `device_fingerprint_hash` (lưu giữ **tối đa 90 ngày** rồi tự động xóa; kèm nhận thức rõ giới hạn dương tính/âm tính giả của IP và thiết bị).

### I. Trang Quản trị (Admin — `role = 'admin'`)
- Bảo vệ ở cả middleware và RLS (`profiles.role = 'admin'`).
- Hiển thị: chi phí ước tính **hôm nay / tháng này**, người dùng hoạt động, top người dùng theo chi phí, tỷ lệ lỗi LLM/schema, tỷ lệ sinh lại câu, danh sách **Báo cáo nội dung sai**.
- Thao tác: **Khóa / Mở khóa tài khoản**, **Đổi hạn mức khẩn cấp**, **Bật/tắt Feature Flag**.

### J. Pháp lý & Quyền riêng tư
- Trang/modal tiếng Việt bản nháp: **Điều khoản sử dụng** và **Chính sách quyền riêng tư**.
- **Hộp đồng ý rõ ràng (Consent Checkbox)**: bắt buộc tích đồng ý điều khoản & xử lý dữ liệu học sinh khi giáo viên đăng ký / lần đầu tạo lớp hoặc nhập danh sách học sinh.
- **Điều khoản tài liệu tải lên**: quy định trách nhiệm bản quyền nguồn, xóa file tạm sau trích xuất, và nêu rõ chính sách xử lý dữ liệu của nhà cung cấp LLM.
- **Xóa tài khoản & toàn bộ dữ liệu theo yêu cầu**: nút tự xóa trong trang hồ sơ (xóa dữ liệu cá nhân, tài liệu, lớp học, file Storage).
- **Nút "Báo cáo nội dung sai"** trên mỗi câu hỏi.
- **Bảo vệ dữ liệu trẻ em**: tối thiểu hóa dữ liệu học sinh; tuyệt đối không đưa tên, ngày sinh, email hay mã định danh thật của học sinh vào prompt LLM và log hệ thống.
- **Các điểm bắt buộc cần người am hiểu pháp lý rà soát trước khi mở công khai**:
  1. Tuân thủ Nghị định `13/2023/NĐ-CP` (Việt Nam) về bảo vệ dữ liệu cá nhân & dữ liệu trẻ em dưới 16 tuổi.
  2. Trách nhiệm bản quyền đối với sách giáo khoa, đề thi gốc do giáo viên tải lên.
  3. Chuyển dữ liệu ra nước ngoài khi gọi máy chủ LLM quốc tế theo Nghị định 13.
  4. Quy định pháp lý & thuế đối với nút *"Ủng hộ dự án"* (donate tự nguyện).

---

## 5. Yêu cầu Kỹ thuật & Biến môi trường

- **Server-only LLM**: `LLMAdapter` (`src/lib/ai/adapter.ts`), mặc định `GeminiAdapter` (`gemini-2.5-flash`), đổi qua env; **xóa hoàn toàn** `x-ai-key` từ client.
- **Prompts tách riêng**: Lưu tại `src/prompts/`, có `PROMPT_VERSION`, kèm kiểm thử mẫu.
- **Chống Prompt Injection**: Bọc dữ liệu file/ngữ cảnh trong khối phân tách dữ liệu thuần, không cấp tool cho bước đọc file.
- **Upload Security**: Kiểm tra MIME + magic bytes, tối đa 10 MB & 15 trang, lưu private bucket `teacher-uploads`, signed URL ngắn hạn, xóa file tạm sau xử lý.
- **Unicode NFC & A11y**: Chuẩn hóa NFC tiếng Việt; đủ 6 trạng thái UI; **WCAG 2.2 AA**.

### Danh sách Biến môi trường (`.env.example`)
*(Tuyệt đối không tự bịa hoặc commit giá trị thật)*:

| Biến môi trường | Bắt buộc | Phạm vi | Mô tả |
| :--- | :---: | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Có | Client & Server | Project URL Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Có | Client & Server | `anon` public key Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Có | **Chỉ Server** | `service_role` key dùng cho RPC & tác vụ admin |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Có | Client & Server | Site key Cloudflare Turnstile |
| `TURNSTILE_SECRET_KEY` | Có | **Chỉ Server** | Secret key Cloudflare Turnstile |
| `AI_PROVIDER` | Có | **Chỉ Server** | Nhà cung cấp LLM (`gemini`) |
| `GEMINI_API_KEY` | Có | **Chỉ Server** | API Key từ Google AI Studio |
| `AI_MODEL` | Có | **Chỉ Server** | Model cho tác vụ thường (`gemini-2.5-flash`) |
| `AI_VERIFY_MODEL` | Tùy chọn | **Chỉ Server** | Model rà soát Toán/Lý/Hóa (mặc định bằng `AI_MODEL`) |
| `DAILY_COST_CAP_USD` | **Bắt buộc (Fail-closed)** | **Chỉ Server** | Trần chi phí cứng ngày (Alpha đề xuất: `1.00`) |
| `MONTHLY_COST_CAP_USD` | **Bắt buộc (Fail-closed)** | **Chỉ Server** | Trần chi phí cứng tháng (Alpha đề xuất: `10.00`) |
| `ADMIN_ALERT_EMAIL` | Tùy chọn | **Chỉ Server** | Email nhận cảnh báo mốc 80% / 100% |
| `RATE_LIMIT_USER_RPM` | Tùy chọn | **Chỉ Server** | Giới hạn request/phút theo `user_id` (mặc định `10`) |
| `RATE_LIMIT_IP_RPM` | Tùy chọn | **Chỉ Server** | Giới hạn request/phút theo IP (mặc định `20`) |
| `NEXT_PUBLIC_DONATE_URL` | Tùy chọn | Client | Link ủng hộ dự án (để trống = ẩn nút) |
| `FEATURE_FLAGS_JSON` | Tùy chọn | **Chỉ Server** | JSON bật/tắt nhanh từng tính năng |

---

## 6. Rủi ro Hạ tầng & Lưu ý Điều khoản Dịch vụ

*(Mọi thông số gói miễn phí và đơn giá đều thay đổi theo thời gian — **cần kiểm tra trang giá chính thức** và điều khoản cập nhật của từng nhà cung cấp trước khi mở công khai).*

| Nền tảng | Rủi ro giới hạn gói miễn phí & Ngưỡng nâng gói | Lưu ý Điều khoản (ToS / Data Policy) |
| :--- | :--- | :--- |
| **Vercel** | - Giới hạn băng thông, lượt thực thi Serverless Function và **thời gian timeout mỗi request** (**cần kiểm tra trang giá chính thức**). Streaming/OCR kéo dài có thể chạm ngưỡng timeout.<br>- **Ngưỡng nâng gói**: Khi giáo viên dùng đồng thời vượt băng thông/timeout Hobby → nâng Vercel Pro. | **Vercel Hobby**: Chỉ dành cho dự án **cá nhân, phi thương mại**. Nếu gắn hoạt động thương mại hoặc mở rộng tổ chức kinh doanh, phải chuyển gói trả phí (**cần kiểm tra trang giá chính thức** & Fair Use). |
| **Supabase** | - Gói Free giới hạn dung lượng DB, Storage, Auth MAU, kết nối đồng thời và có thể **tạm ngủ (pause)** nếu ít truy cập (**cần kiểm tra trang giá chính thức**).<br>- **Ngưỡng nâng gói**: Khi vượt DB/Storage hoặc cần uptime liên tục, sao lưu tự động → nâng Supabase Pro. | Xóa file tạm trong `teacher-uploads` ngay sau xử lý để tránh đầy Storage. |
| **Gemini API** | - Gói Free giới hạn chặt **RPM**, **TPM**, **RPD** (**cần kiểm tra trang giá chính thức**), dễ gặp `429` khi nhiều người dùng đồng thời.<br>- **Ngưỡng nâng gói**: Khi mở vượt nhóm Beta kín và tần suất vượt quota Free → bật Paid tier kèm **Trần chi phí cứng** trong `CONSTRAINTS.md` và giới hạn chi tiêu tại Google Cloud. | **Điều khoản dữ liệu gói miễn phí Gemini**: Trên tier miễn phí, dữ liệu gửi lên **có thể được Google sử dụng để cải thiện sản phẩm/huấn luyện mô hình** (**cần kiểm tra trang giá chính thức** / điều khoản API). Tuyệt đối không gửi PII học sinh hoặc đề thi mật lên tier miễn phí. |

---

## 7. Kế hoạch Ra mắt (Launch Plan)

1. **Alpha nội bộ**: Chạy toàn bộ test (bao gồm RLS, 50-request đồng thời, fail-closed env, cache privacy, zero-PII, Spike KaTeX).
2. **Beta kín (Closed Beta)**: Mở cho nhóm nhỏ giáo viên; đo **chi phí thực tế trung bình mỗi đề** qua `ai_generation_logs`; hiệu chỉnh `quotas.ts` và nâng dần `DAILY_COST_CAP_USD` / `MONTHLY_COST_CAP_USD`.
3. **Mở công khai với Feature Flags**: Bọc các phân hệ chính (`ff_ai_exam`, `ff_ai_worksheet_lesson`, `ff_file_ingestion`, `ff_classrooms`, `ff_referral`) để tắt nóng tức thì từ Trang Admin khi có sự cố.

---

## 8. Ngoài phạm vi Bản đầu (Out of Scope — V1)

1. Phân tích lớp học nâng cao (xu hướng dài hạn, dự đoán điểm thi).
2. Sinh và phát file âm thanh (Audio) IELTS Listening / Speaking.
3. Dán liên kết (URL ngoài) trong nút *Đính kèm*.
4. Cổng thanh toán thương mại.

---

## 9. Tiêu chí Nghiệm thu Đo được theo Module

| Module / Giai đoạn | Kịch bản kiểm chứng đo được | Ngưỡng đạt |
| :--- | :--- | :--- |
| **GĐ1 — Test RLS tự động** | Integration test với 2 user thật (Giáo viên A và Giáo viên B) truy vấn/sửa/xóa tài liệu, lớp học, học sinh, giao dịch lượt dùng của nhau | **100%** thao tác của A lên dữ liệu của B bị Postgres RLS từ chối (trả về rỗng hoặc lỗi quyền) |
| **GĐ1 — Test đồng thời 50 request RPC** | Bắn **50 request song song** (cùng `user_id`) vào tác vụ còn đúng **5** lượt trong ngày | Đúng **5** request thành công, **45** request bị từ chối `QUOTA_EXCEEDED`, số dư cuối `= 0`, không âm, không vượt hạn mức; trùng `idempotency_key` không trừ lần 2 |
| **GĐ1 — Test Fail-Closed ngân sách** | Khởi chạy / gọi config loader khi thiếu hoặc đặt sai (`""`, `"0"`, `"-1"`, `"abc"`) `DAILY_COST_CAP_USD` hoặc `MONTHLY_COST_CAP_USD` | **100%** ném lỗi tường minh và từ chối khởi động / phục vụ API AI |
| **GĐ2 — Trần chi phí 80% / 100%** | Giả lập tổng chi phí đạt **80%** và **100%** ngân sách ngày/tháng | Tại 80%: hạn mức hiệu lực giảm 50% + ghi cảnh báo Admin; tại 100%: 100% lượt sinh mới dừng, vẫn xem/sửa/xuất DOCX-PDF bình thường |
| **GĐ2 — Lõi AI Đề thi & Cache** | 10 prompt chuẩn (Spec → Stream + Validate); test đề có file/ngữ cảnh/lớp | **≥ 90%** qua Zod Schema lần đầu (`100%` sau ≤ 2 retry); TTFT **≤ 3.5s**; **100%** kết quả có file/lớp không ghi vào `spec_cache` chung |
| **GĐ2 — Rà soát Toán/Lý/Hóa** | Bộ kiểm thử 10 câu (5 đúng, 5 cố tình sai) | Phát hiện **≥ 4/5** câu sai (gắn *Câu nghi ngờ*), không gắn nhầm câu đúng |
| **GĐ2 — Auth, Turnstile & Rate limit** | Gọi API AI thiếu Google session, sai Turnstile token, hoặc vượt RPM user/IP | **100%** bị chặn HTTP `401` / `403` / `429` trước khi gọi LLM |
| **GĐ3 — Phiếu & Giáo án** | Kiểm thử cấu trúc GDPT 2018 (4 hoạt động) & phân hóa mức độ | **100%** đạt Schema validation |
| **GĐ4 — Editor & Export** | Mở DOCX & PDF trên Word/PDF Viewer với đề chứa tiếng Việt NFC & công thức Toán | **100%** hiển thị đúng dấu tiếng Việt; công thức đạt chuẩn Spike; đáp án tách trang riêng |
| **GĐ5 — File & Injection** | Upload file sai magic bytes; file chứa chuỗi prompt injection | **100%** chặn file giả `400`; injection không làm lộ system prompt |
| **GĐ6 — Lớp & Zero-PII** | Import CSV mẫu 30 học sinh → giao đề → chấm trắc nghiệm; kiểm tra payload LLM & log | **0** tên, ngày sinh, email hoặc mã thật học sinh trong payload LLM & log; chấm tự động chính xác 100% |
| **GĐ7 — Beta & QA toàn hệ thống** | Đo **chi phí trung bình mỗi đề** trước khi mở công khai + Unit/Integration/E2E + WCAG 2.2 AA | Có báo cáo chi phí trung bình/đề; **100%** test xanh; `0` lỗi nghiêm trọng WCAG 2.2 AA; `npm run build` thoát mã `0` |
