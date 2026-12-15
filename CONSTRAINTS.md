# CONSTRAINTS: Ngân sách, Hạn mức & Ranh giới Vận hành

Tài liệu này quy định các ràng buộc định lượng về chi phí, hạn mức lượt dùng miễn phí, giới hạn đầu vào và an toàn vận hành cho **EduExam.ai**. Toàn bộ hằng số hạn mức trong ứng dụng được tập trung tại **một file cấu hình duy nhất** (`src/config/quotas.ts`) kết hợp biến môi trường trên server.

---

## 1. Trần chi phí cứng (Hard Cost Cap) & Chế độ Fail-Closed

- Mọi lời gọi LLM phía server đều tính toán và ghi nhận **chi phí ước tính** (`estimated_cost_usd`) dựa trên `input_tokens` và `output_tokens` thực tế trả về từ provider.
- **Lưu ý về đơn giá token**: Đơn giá tính chi phí của Gemini / OpenAI không được tự bịa; người vận hành phải đối chiếu và cấu hình hệ số đơn giá theo tài liệu chính thức (**cần kiểm tra trang giá chính thức** của từng nhà cung cấp trước khi bật beta/production).
- **Chính sách Fail-Closed (bắt buộc)**:
  - `DAILY_COST_CAP_USD` và `MONTHLY_COST_CAP_USD` là **hai biến môi trường bắt buộc**, phải có giá trị số dương hợp lệ (`> 0`).
  - Nếu thiếu một trong hai biến này, giá trị không phải số, hoặc `<= 0`, **ứng dụng từ chối khởi động / từ chối phục vụ mọi endpoint AI** ngay lập tức (không fallback sang giá trị ngầm định không kiểm soát).
- **Giá trị đề xuất ban đầu cho giai đoạn Alpha** (chỉ dùng làm gợi ý cấu hình trong `.env.example` / biến môi trường thực tế):
  - `DAILY_COST_CAP_USD=1.00` (USD / ngày)
  - `MONTHLY_COST_CAP_USD=10.00` (USD / tháng)
  - **Cách nâng dần sau khi đo thật**: Sau giai đoạn Beta kín, tính `avg_cost_per_exam` từ bảng `ai_generation_logs` → đặt `DAILY_COST_CAP_USD = target_daily_exams × avg_cost_per_exam × 1.3` (biên dự phòng 30%), nâng từng nấc theo số lượng giáo viên hoạt động thực tế.
- **Lớp bảo vệ độc lập phía nhà cung cấp LLM**: Người vận hành sẽ thiết lập thêm **hạn mức chi tiêu (Billing Budget / Spend Cap)** trực tiếp trên bảng điều khiển của nhà cung cấp LLM (Google Cloud / Google AI Studio) như lớp bảo vệ độc lập thứ hai đề phòng sai lệch tính toán cục bộ.
- **Quy tắc tự động bảo vệ ngân sách** (kích hoạt khi chi phí **ngày** HOẶC **tháng** chạm ngưỡng):
  - **Mốc 80%**:
    - Tự động giảm **50% (một nửa)** hạn mức lượt dùng mỗi ngày cho toàn bộ người dùng (làm tròn xuống).
    - **Hành vi với lượt đã dùng trước khi chạm 80%**: quy tắc giảm nửa chỉ áp dụng để chặn **lượt sinh mới** (`remaining_today = GREATEST(0, halved_limit - used)`). Nếu giáo viên đã dùng `4/5` lượt trước khi chạm 80% (hạn mức mới còn `2`), số lượt còn lại hiển thị `0` — tuyệt đối **không** báo lỗi, **không** âm số dư và **không** thu hồi các đề đã sinh trước đó.
    - Ghi sự kiện cảnh báo vào `admin_alerts` và gửi thông báo tới `ADMIN_ALERT_EMAIL`.
  - **Mốc 100%**:
    - **Dừng toàn bộ** tác vụ sinh AI mới (`exam`, `worksheet`, `lesson_plan`, `regenerate_question`, `extract_file`).
    - Trả mã lỗi `BUDGET_EXCEEDED` và hiển thị thông báo rõ ràng trên UI.
    - **Vẫn hoạt động bình thường** các chức năng không gọi LLM: đăng nhập, xem Thư viện, chỉnh sửa thủ công trong *Thiết kế đề*, xuất DOCX/PDF, giao đề cho lớp, học sinh làm bài và chấm trắc nghiệm tự động.

### Nút thắt Khóa dòng `cost_buckets` & Kế hoạch Đo ở Beta
- **Bản chất nút thắt**: RPC `reserve_usage_and_budget` khóa 2 dòng toàn cục trong `cost_buckets` (`scope = 'daily'` và `scope = 'monthly'`) bằng `SELECT ... FOR UPDATE` để đảm bảo tuyệt đối không vượt trần chi phí khi nhiều request chạy song song. Điều này tuần tự hóa pha giữ chỗ (chỉ giữ khóa trong vài mili-giây ở transaction DB, **không** giữ khóa trong lúc chờ LLM).
- **Cách đo trong giai đoạn Beta**:
  1. Ghi `reserve_rpc_latency_ms` (p50, p95, p99) vào `ai_generation_logs` cho mọi request.
  2. Theo dõi `pg_stat_activity` (`wait_event = 'Lock:tuple'` / `Lock:transactionid`) trong Supabase Dashboard khi tải đồng thời tăng.
  3. **Ngưỡng xử lý**: Nếu `reserve_rpc_latency_ms` p95 vượt `200ms` hoặc xuất hiện hàng đợi lock kéo dài khi mở công khai, chuyển sang **sharded cost buckets** (chia `cost_buckets` thành `N` shard ngẫu nhiên có phân bổ ngân sách hoặc dùng Redis atomic pre-check trước khi ghi Postgres).

---

## 2. Hạn mức Lượt dùng Mỗi ngày & Thưởng Mời Đồng nghiệp

- Làm mới tự động lúc **00:00:00 giờ Việt Nam (`Asia/Ho_Chi_Minh`)** mỗi ngày.
- Tập trung tại file duy nhất `src/config/quotas.ts`:

| Loại tác vụ | Hạn mức chuẩn / ngày | Hạn mức 24h đầu (tài khoản mới) | Ghi chú |
| :--- | :---: | :---: | :--- |
| Sinh **Đề thi** (`exam`) | **5** | **2** | Bao gồm Bước 1 Spec + Bước 2 Stream (+ lượt rà soát nếu là môn tính toán) |
| Sinh **Phiếu bài tập** (`worksheet`) | **10** | **4** | Phân hóa mức độ theo kỹ năng/bài học |
| Sinh **Giáo án** (`lesson_plan`) | **8** | **3** | Bám GDPT 2018 + chọn bộ sách |
| **Sinh lại 1 câu** (`regenerate_question`) | **20** | **8** | Tối đa **5 lần sinh lại / 1 đề** |
| **Trích xuất từ file** (`extract_file`) | **3** | **1** | Áp dụng cho cả *Chuyển nguyên đề* và *Sinh đề tương tự* |

- **Độ tin cậy giao dịch**:
  - Mỗi lượt gọi API sinh nội dung bắt buộc gửi kèm `idempotency_key` (UUID).
  - Trừ lượt nguyên tử qua Supabase Postgres RPC (`SELECT ... FOR UPDATE`), đảm bảo **không bao giờ vượt hạn mức ngay cả khi 50 request chạy song song**.
  - Nếu gọi LLM thất bại sau hết số lần retry hợp lệ: tự động hoàn trả lượt vào sổ cái `usage_ledger` gắn `ref_transaction_id`.

### Quy tắc Thưởng Mời đồng nghiệp & Chống tự mời nhiều tài khoản
- **Điều kiện cộng thưởng bắt buộc**: Người được mời phải đăng nhập Google lần đầu **VÀ sinh thành công ít nhất 1 tài liệu** (trạng thái `ai_generation_logs.status = 'success'`). Chỉ đăng ký mà không sinh tài liệu sẽ **không** cộng thưởng.
- **Trần cứng mỗi tháng**: Mặc định tối đa **`+10` lượt Đề thi / tháng / người mời** (cấu hình trong `src/config/quotas.ts`). Quá trần tháng vẫn có thể mời bạn bè nhưng không cộng thêm lượt thưởng.
- **Cơ chế phát hiện nhiều tài khoản của cùng một người**:
  1. **Chuẩn hóa Email**: Bỏ dấu chấm và phần `+alias` với tài khoản Gmail (ví dụ `a.b+1@gmail.com` → `ab@gmail.com`) để phát hiện trùng lặp.
  2. **Tương quan IP (`ip_hash`)**: Ghi nhận hash địa chỉ IP (một chiều với salt server, không lưu IP thô) khi đăng ký qua link mời; từ chối thưởng nếu người mời và người được mời trùng `ip_hash` trong cùng cửa sổ thời gian (24 giờ).
  3. **Dấu vết thiết bị (`device_fingerprint_hash`)**: Lưu hash thông số trình duyệt/cookie ẩn danh khi mở link mời để phát hiện nhiều tài khoản tạo trên cùng một máy.
  4. **Thời hạn lưu trữ dữ liệu chống lạm dụng**: `ip_hash` và `device_fingerprint_hash` trong bảng `referrals` chỉ được lưu giữ **tối đa 90 ngày** kể từ ngày ghi nhận, sau đó tự động xóa (`SET NULL`) để giảm thiểu dữ liệu theo nguyên tắc bảo vệ quyền riêng tư.
- **Giới hạn đã biết của các cơ chế trên**:
  - **Dương tính giả (False positive)**: Giáo viên cùng một trường học dùng chung Wi-Fi / NAT IP có thể trùng `ip_hash`, khiến lời mời đồng nghiệp thật bị chặn oan nếu chặn cứng theo IP.
  - **Âm tính giả (False negative)**: Một người có thể dùng chế độ ẩn danh, mạng 4G di động và nhiều địa chỉ Gmail hoàn toàn khác nhau để lách cả IP lẫn fingerprint trình duyệt.
  - **Kết luận thiết kế**: Do đó **trần cứng theo tháng (`+10` lượt/tháng)** kết hợp **điều kiện hoàn tất sinh thành công ≥ 1 tài liệu** (và **hạn mức khởi đầu thấp trong 24h đầu**) là hàng rào bảo vệ chính; trùng IP/thiết bị chỉ dùng để gắn cờ hoặc yêu cầu Turnstile/chặn tự mời rõ ràng trên cùng trình duyệt.

---

## 3. Giới hạn Đầu vào, Phân tách Prompt/Ngữ cảnh & Quy tắc Cache

| Tham số giới hạn | Giá trị mặc định (`src/config/quotas.ts`) | Lý do kỹ thuật & Chi phí |
| :--- | :---: | :--- |
| **Lời nhắc ngôn ngữ tự nhiên (Prompt)** | Tối đa **1.500 ký tự** | Đủ dài để giáo viên mô tả chi tiết yêu cầu (môn, lớp, mục tiêu, phân hóa), nhưng chặn hành vi nhồi prompt dài bất thường gây tốn token và tăng rủi ro injection. |
| **Văn bản dán làm ngữ cảnh (Context text)** *(bài đọc, đoạn trích Ngữ văn/IELTS, đề cương)* | Tối đa **12.000 ký tự** (giới hạn tách riêng khỏi lời nhắc) | Một bài đọc IELTS hoặc văn bản Ngữ văn chuẩn thường dài ~1.500–2.500 từ (~8.000–11.500 ký tự). Ngưỡng 12.000 ký tự (~3–4 trang A4 chữ thuần) đủ chứa trọn bài đọc thực tế mà vẫn giữ tổng input token mỗi request ở mức kiểm soát được và không làm quá thời gian timeout Serverless. |
| Dung lượng mỗi tệp tải lên | Tối đa **10 MB** | Tránh nghẽn Serverless function và chi phí OCR lớn. |
| Số tệp đính kèm / 1 lần sinh | Tối đa **3 tệp** | Kiểm soát tổng context token. |
| Số trang PDF / DOCX trích xuất | Tối đa **15 trang / tệp** (ảnh: tối đa **5 ảnh/lần**) | Cắt bớt chi phí OCR & context cho tài liệu quá dài. |
| Số câu hỏi tối đa / 1 Đề thi | Tối đa **40 câu** | Đảm bảo JSON Schema output ổn định và streaming nhanh. |
| Số lần sinh lại câu trên 1 đề | Tối đa **5 lượt / đề** | Chống lạm dụng sinh lại liên tục trên cùng một đề. |
| Model tiering (`AI_VERIFY_MODEL`) | Chỉ chạy cho môn tính toán (*Toán, Vật lý, Hóa học*) | Tiết kiệm chi phí cho các môn không có phép tính số học/đại số. |

### Quy tắc Cách ly Cache (Shared Cache Isolation)
- **Cache dùng chung (`spec_cache`)** CHỈ được phép áp dụng cho **Spec thuần** — nghĩa là:
  - `has_attachments = false` (không có tệp đính kèm)
  - `has_pasted_context = false` (không có văn bản dán làm ngữ cảnh)
  - `has_classroom_data = false` (không gắn dữ liệu lớp học hay cá nhân hóa theo lớp)
- **Tuyệt đối cách ly dữ liệu riêng tư**: Mọi kết quả sinh có sử dụng **tệp đính kèm**, **văn bản ngữ cảnh dán vào**, hoặc **dữ liệu lớp học** đều gắn chặt `teacher_id` (private trong `documents` với RLS), **không bao giờ** ghi vào bảng `spec_cache` dùng chung và không bao giờ trả về cho giáo viên khác.

---

## 4. Ranh giới An toàn, Rate Limit & Dữ liệu Học sinh

- **Xác thực bắt buộc**: Mọi thao tác tạo, lưu Thư viện, quản lý Lớp học, tải file và gọi AI đều yêu cầu đăng nhập **Google (Supabase Auth)**.
- **Chống bot**: Các endpoint sinh/trích xuất AI và mời đồng nghiệp yêu cầu token **Cloudflare Turnstile** hợp lệ.
- **Rate Limit**: Giới hạn theo cả **`user_id`** và **địa chỉ IP** (mặc định `10 req/phút/user`, `20 req/phút/IP`, cấu hình qua env).
- **Bảo vệ dữ liệu trẻ em (PII Minimization)**:
  - Có **hộp đồng ý rõ ràng (explicit consent checkbox)** khi giáo viên đăng ký / tạo lớp học đầu tiên xác nhận việc nhập và xử lý thông tin học sinh tuân thủ quy định bảo vệ dữ liệu học sinh.
  - Payload gửi tới LLM tuyệt đối **không chứa** họ tên, ngày sinh, email hay mã định danh thật của học sinh (chỉ gửi **Mã học sinh ẩn danh** hoặc thống kê tổng hợp theo chủ đề).
  - Hệ thống log (`ai_generation_logs`, console/server logs) tuyệt đối không ghi PII học sinh.
