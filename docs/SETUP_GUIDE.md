# Hướng dẫn Cấu hình Môi trường & Hạ tầng (Supabase, Cloudflare, Google, Vercel)

Tài liệu này hướng dẫn từng bước các thao tác bạn cần tự thực hiện trên bảng điều khiển của các dịch vụ (hệ thống không tự bịa key hoặc truy cập thay bạn).

---

## Phần A — Chạy Migration & Test DB trên Máy Local (Docker + Supabase CLI)

1. **Cài Docker Desktop**:
   - Tải và cài đặt Docker Desktop cho Windows, mở lên chờ trạng thái *Engine running*.
2. **Khởi chạy Supabase Local** (không cần cài global, có thể chạy qua `npx`):
   ```powershell
   cd C:\Users\ASUS\.gemini\antigravity\scratch\autoexam-clone
   npx supabase start
   ```
   Lệnh này tự động kéo image Postgres + Auth + Storage và chạy file migration `supabase/migrations/20261215000001_phase1_core_schema.sql`.
3. **Lấy thông số Local điền vào `.env.local`**:
   ```powershell
   npx supabase status
   ```
   Copy `API URL`, `anon key`, `service_role key` vào các biến `SUPABASE_LOCAL_URL`, `SUPABASE_LOCAL_ANON_KEY`, `SUPABASE_LOCAL_SERVICE_ROLE_KEY` trong `.env.local`.
4. **Chạy toàn bộ bộ test Giai đoạn 1** (bao gồm RLS, 50 request đồng thời, Fail-Closed, Zero-PII, Cache isolation):
   ```powershell
   npm test
   ```

---

## Phần B — Tạo Project Supabase Cloud (Production / Staging)

1. Truy cập [Supabase Dashboard](https://supabase.com/dashboard) → **New Project**.
   - Chọn Region gần Việt Nam (ví dụ **Singapore — `ap-southeast-1`**).
2. Vào **Project Settings → API**:
   - Copy **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - Copy **anon / public key** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - Copy **service_role key** (giữ tuyệt mật) → `SUPABASE_SERVICE_ROLE_KEY`
3. **Chạy SQL Migration**:
   - Mở **SQL Editor → New Query**, dán toàn bộ nội dung file `supabase/migrations/20261215000001_phase1_core_schema.sql` và bấm **Run**.
   - Kiểm tra mục **Storage → Buckets** đã có bucket `teacher-uploads` ở trạng thái **Private** (`Public = OFF`).
4. **Bật Đăng nhập Google (Supabase Auth)**:
   - Vào [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services → Credentials → Create OAuth Client ID (Web application)**:
     - Authorized JavaScript origins: `http://localhost:3000` và `https://auto-make-exam.vercel.app`
     - Authorized redirect URIs: `https://<YOUR_PROJECT_REF>.supabase.co/auth/v1/callback`
   - Quay lại Supabase Dashboard → **Authentication → Providers → Google** → Bật **Enable**, dán **Client ID** và **Client Secret**.
   - Trong **Authentication → URL Configuration**: đặt **Site URL** là `https://auto-make-exam.vercel.app` và thêm `http://localhost:3000/**` vào **Redirect URLs**.
5. **Gán quyền Quản trị viên (`admin`) cho tài khoản của bạn**:
   - Sau khi bạn đăng nhập Google lần đầu trên web, mở Supabase **SQL Editor** và chạy:
     ```sql
     UPDATE public.profiles
     SET role = 'admin'
     WHERE email = 'email_cua_ban@gmail.com';
     ```

---

## Phần C — Cloudflare Turnstile (Chống Bot)

1. Đăng nhập [Cloudflare Dashboard](https://dash.cloudflare.com/) → mục **Turnstile** → **Add widget**.
2. Thêm các hostname: `localhost`, `127.0.0.1`, và `auto-make-exam.vercel.app`.
3. Chọn widget mode **Managed** → bấm **Create**.
4. Copy **Site Key** → `NEXT_PUBLIC_TURNSTILE_SITE_KEY` và **Secret Key** → `TURNSTILE_SECRET_KEY`.

---

## Phần D — Google Gemini API Key & Giới hạn Chi tiêu Độc lập

1. Truy cập [Google AI Studio](https://aistudio.google.com/) để tạo `GEMINI_API_KEY`.
2. **Kiểm tra trang giá chính thức & điều khoản dữ liệu** của Gemini API trước khi mở Beta:
   - Lưu ý: Trên gói miễn phí của Gemini API, Google có thể dùng dữ liệu gửi lên để cải thiện sản phẩm (tuyệt đối không gửi PII học sinh; đặt rõ điều khoản trong Chính sách quyền riêng tư).
3. **Đặt hạn mức chi tiêu độc lập phía nhà cung cấp**:
   - Nếu gắn Google Cloud Billing (Paid tier), vào **Google Cloud Console → Billing → Budgets & alerts** để đặt ngân sách cứng và cảnh báo email độc lập với `DAILY_COST_CAP_USD` / `MONTHLY_COST_CAP_USD` của ứng dụng.

---

## Phần E — Di chuyển Dữ liệu `localStorage` Cũ

- Các đề thi do giáo viên tạo ở bản MVP cũ lưu tại key `eduexam_custom_exams_v1` trong `localStorage` trình duyệt.
- Sau khi hoàn tất GĐ2/GĐ4 và đăng nhập Google: ứng dụng sẽ kiểm tra key này trên trình duyệt, hiển thị nút **"Nhập đề cũ vào Thư viện tài khoản"** để chuyển toàn bộ đề tự tạo cũ vào bảng `documents` (gắn `teacher_id` của bạn) mà không làm mất dữ liệu.
