# DESIGN.md — EduExam.ai (“Sổ soạn bài”)

## 1. Art Direction
**“Sổ soạn bài”** lấy cảm hứng từ bàn làm việc của giáo viên Việt Nam: mặt bàn giấy lạnh yên tĩnh, mực xanh đậm dễ đọc lâu, nhấn bằng bảng xanh và bút dạ quang vàng chỉ tại nơi cần rà soát. Điểm nhấn thị giác duy nhất là **tờ giấy A4 trung tâm** — nơi bản xem trước trên màn hình khớp trực tiếp với bản in và file Word.

- **Không dùng**: gradient trang trí, glassmorphism nặng, thẻ SaaS bo tròn đồng loạt có đổ bóng dày, hay nhãn telemetry kỹ thuật lộ ra giao diện giáo viên.
- **Tôn trọng ngữ cảnh**: mobile-first cho thao tác một tay, nhưng desktop giữ bố cục bàn soạn 2 vùng (điều khiển bên trái, tờ A4 bên phải).

---

## 2. Token Hệ thống (3 tầng)

### Màu sắc (Primitive → Semantic)
| Token | Hex | Vai trò |
|---|---|---|
| `--background` | `#F4F6F9` | Nền mặt bàn giấy lạnh |
| `--surface` | `#FFFFFF` | Tờ giấy A4 & bề mặt soạn thảo |
| `--foreground` | `#1B2B5B` | Chữ chính (mực xanh đậm, tương phản > 10:1 trên trắng) |
| `--muted-ink` | `#475569` | Chữ phụ, mô tả, nhãn trường |
| `--primary` | `#243B9A` | Hành động chính (Sinh đề, Xem trước, Khởi tạo) |
| `--blackboard` | `#17352E` | Trạng thái chọn, tab đang mở, nút Lưu/Phát hành |
| `--danger` | `#C62F2F` | Điểm số, báo lỗi, nút Xóa |
| `--highlight` | `#F6D54A` | Bút dạ quang vàng cho mục `Cần kiểm tra` |
| `--border-subtle` | `#DCE2EC` | Viền mảnh phân tách vùng yên tĩnh |

### Typography
- **Giao diện (UI Sans)**: `Be Vietnam Pro` (`--font-sans-ui`, subset `vietnamese`) — thân thiện, rõ dấu thanh tiếng Việt.
- **Tờ giấy A4 (Paper Serif)**: `Source Serif 4` (`--font-serif-paper`, subset `vietnamese`) — khớp trực quan với `Times New Roman` khi xuất `.docx` và in A4.
- **Thang cỡ chữ (px)**: `13` (chú thích/nhãn phụ) · `15` (nội dung chuẩn) · `17` (tiêu đề thẻ) · `21` (tiêu đề vùng) · `28` (tiêu đề trang mobile) · `36` (tiêu đề trang desktop).
- **Số liệu**: luôn bật `font-variant-numeric: tabular-nums` cho điểm số, đếm giờ, số câu, STT.

### Spacing, Radius & Shadow
- **Khoảng cách chuẩn**: bội số `4px` (`8 / 12 / 16 / 20 / 24 / 32px`), khoảng cách giữa các nút cảm ứng tối thiểu `8px`.
- **Border radius (chỉ 2 mức)**:
  - `8px` (`rounded-lg`): nút bấm, chip, input, select, badge.
  - `16px` (`rounded-2xl`): khối làm việc chính và tờ giấy A4.
- **Shadow**: chỉ dùng `.paper-sheet-shadow` trên **tờ giấy A4** và **sticky action bar** khi nổi trên nội dung.

---

## 3. Chuẩn Tương tác & Cảm ứng (Touch-First)
- **Vùng chạm tối thiểu**: `44×44px` (`min-h-[44px] min-w-[44px]`) trên toàn bộ nút, tab, chip, radio, tay nắm sắp xếp và link footer.
- **Trạng thái bắt buộc cho mọi control**:
  - `default`: viền rõ, nền phân biệt.
  - `hover`: tăng độ đậm viền hoặc nền nhẹ (`150ms`).
  - `pressed` (`:active`): phản hồi xúc giác thị giác `scale(0.985)` + nền nhấn rõ (`120ms`).
  - `focus-visible`: viền `2px solid #243B9A`, `outline-offset: 2px`.
  - `disabled`: `opacity: 0.45`, `pointer-events: none`.
  - `loading`: skeleton giữ đúng chiều cao (chống CLS) + tiến trình 3 giai đoạn.
  - `error`: nền đỏ nhạt `#C62F2F/8`, viền `#C62F2F/35`, thông báo ngay cạnh trường lỗi + nút `Thử lại`.
  - `success`: toast `#17352E` kèm nút hành động tiếp theo hoặc `Hoàn tác (Undo)`.
- **Kéo thả câu hỏi**: dùng `Pointer Events` (`onPointerDown`/`Move`/`Up`) trên tay nắm cảm ứng chuyên biệt (`touch-action: none`), luôn có fallback nút **Lên / Xuống** `44×44px`.
- **Chống che bàn phím ảo**: `scroll-padding-bottom: 120px` để ô đang nhập không bị thanh hành động dính che khuất.

---

## 4. Motion Design & Accessibility
- **Thời lượng chuẩn**: `120ms` (nhấn/thoát), `200ms` (chuyển tab/hiện phản hồi), `320ms` (hiện tờ giấy A4).
- **Chỉ animate `transform` và `opacity`** + React `<ViewTransition>` cho chuyển tab, hiện bản nháp mới, sắp xếp/thu gọn câu hỏi.
- **`prefers-reduced-motion: reduce`**: triệt tiêu toàn bộ keyframe, transition và `::view-transition-*`, giữ nguyên đầy đủ chức năng.
- **A11y**: skip link `#main-content`, `aria-live="polite"` cho trạng thái lưu/tải/hoàn tác, `role="alert"` cho lỗi, phím mũi tên chuyển tab và `Ctrl/Cmd+S` (Lưu nháp), `Ctrl/Cmd+Z` (Hoàn tác).
