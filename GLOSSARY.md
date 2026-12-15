# Ngôn ngữ Miền Nghiệp vụ — EduExam.ai

Tài liệu này định nghĩa các khái niệm cốt lõi trong hệ thống miễn phí hỗ trợ **Giáo viên** Việt Nam soạn **Tài liệu** dạy học, khảo thí trực tuyến và quản lý **Lớp học**.

## Tài liệu & Học liệu

**Giáo viên**:
Người dùng đã xác thực tài khoản sử dụng hệ thống để soạn **Tài liệu**, quản lý **Thư viện** cá nhân và tổ chức **Lớp học**.
_Tránh dùng_: User, Khách hàng, Tác giả

**Tài liệu**:
Sản phẩm học thuật do **Giáo viên** tạo hoặc lưu trong **Thư viện**, thuộc đúng một trong ba loại: **Đề thi**, **Phiếu bài tập**, hoặc **Giáo án**.
_Tránh dùng_: File, Văn bản, Artifact

**Đề thi**:
Một **Tài liệu** kiểm tra đánh giá có thời lượng, tổng điểm, **Ma trận đề**, danh sách **Câu hỏi**, đáp án, **Barem điểm** và lời giải chi tiết.
_Tránh dùng_: Bài test, Exam paper, Quiz

**Phiếu bài tập**:
Một **Tài liệu** luyện tập ngắn gọn, bám sát một kỹ năng hoặc bài học cụ thể, được phân hóa theo **Mức độ nhận thức**.
_Tránh dùng_: Worksheet, Bài tập về nhà

**Giáo án**:
Một **Tài liệu** kế hoạch bài dạy bám sát Chương trình Giáo dục Phổ thông 2018 (có thể gắn bộ sách giáo khoa), gồm mục tiêu, chuẩn bị, tiến trình hoạt động và đánh giá.
_Tránh dùng_: Kế hoạch giảng dạy, Lesson plan thô

**Ma trận đề**:
Bảng phân bổ số lượng **Câu hỏi** và điểm số của một **Đề thi** theo chủ đề kiến thức và bốn **Mức độ nhận thức**.
_Tránh dùng_: Blueprint, Bảng cấu trúc

**Mức độ nhận thức**:
Bốn bậc đánh giá năng lực học tập chuẩn hóa gồm: Nhận biết, Thông hiểu, Vận dụng và Vận dụng cao.
_Tránh dùng_: Độ khó chung chung, Level 1-4

**Đặc tả tạo sinh**:
Bản cấu trúc trung gian mô tả yêu cầu đầu vào (môn học, khối lớp, chủ đề, thời lượng, số câu, tỷ lệ **Mức độ nhận thức**, dạng câu, bộ sách) để **Giáo viên** duyệt trước khi hệ thống sinh nội dung.
_Tránh dùng_: Prompt thô, Spec JSON (khi nói về nghiệp vụ)

**Câu hỏi**:
Đơn vị kiểm tra độc lập nằm trong **Đề thi**, **Phiếu bài tập** hoặc **Ngân hàng câu hỏi**, thuộc một trong 13 định dạng chuẩn hóa của hệ thống.
_Tránh dùng_: Item, Đề mục

**Barem điểm**:
Bảng tiêu chí chấm điểm và thang điểm thành phần áp dụng cho một **Câu hỏi** tự luận, bài nói hoặc toàn bộ **Đề thi**.
_Tránh dùng_: Đáp án dài, Hướng dẫn chấm chung

**Ngân hàng câu hỏi**:
Tập hợp các **Câu hỏi** đã được **Giáo viên** lưu giữ trong **Thư viện** để tái sử dụng hoặc chèn vào **Đề thi** mới.
_Tránh dùng_: Kho câu mẫu, Question pool

**Thư viện**:
Không gian lưu trữ riêng của từng **Giáo viên** chứa **Tài liệu**, **Ngân hàng câu hỏi** và các **Tệp đính kèm** đã lưu, hỗ trợ tìm kiếm và gắn nhãn.
_Tránh dùng_: Kho lưu trữ, Drive, Folder

**Tệp đính kèm**:
Tài liệu nguồn (PDF, DOCX, ảnh hoặc **Tài liệu** từ **Thư viện**) được **Giáo viên** đưa vào làm ngữ cảnh tham khảo khi sinh **Tài liệu** mới.
_Tránh dùng_: File upload, Nguồn phụ

## Lớp học & Cá nhân hóa

**Lớp học**:
Nhóm **Học sinh** theo tên lớp, khối và môn học do một **Giáo viên** tạo và quản lý.
_Tránh dùng_: Room, Group, Khóa học

**Học sinh**:
Người học thuộc một **Lớp học**, tham gia làm **Bài giao** trực tuyến và được chấm điểm.
_Tránh dùng_: Thí sinh vãng lai, User con

**Mã học sinh ẩn danh**:
Mã định danh thay thế hoàn toàn họ tên và thông tin cá nhân của **Học sinh** khi hệ thống tổng hợp dữ liệu phục vụ **Cá nhân hóa theo năng lực**.
_Tránh dùng_: Student ID công khai, Tên viết tắt

**Bài giao**:
Một **Đề thi** hoặc **Phiếu bài tập** được **Giáo viên** phát hành cho một **Lớp học** qua mã phòng thi hoặc đường dẫn riêng.
_Tránh dùng_: Assignment thô, Task

**Bài nộp**:
Kết quả làm bài của một **Học sinh** đối với một **Bài giao**, bao gồm câu trả lời, điểm từng **Câu hỏi** và số lần rời tab.
_Tránh dùng_: Log làm bài, Kết quả thô

**Nhóm năng lực**:
Bốn phân nhóm trình độ của **Học sinh** gồm: Yếu, Trung bình, Khá, Giỏi, xác định từ kết quả **Bài nộp** hoặc do **Giáo viên** tự chọn.
_Tránh dùng_: Rank, Hạng

**Cá nhân hóa theo năng lực**:
Cơ chế điều chỉnh tỷ lệ **Mức độ nhận thức** trong **Đặc tả tạo sinh** dựa trên điểm theo chủ đề của **Lớp học** hoặc **Nhóm năng lực** được chọn.
_Tránh dùng_: Gợi ý thông minh, Adaptive mode

## Hạn mức & Chi phí

**Hạn mức ngày**:
Số lượt tối đa cho mỗi loại tác vụ tạo sinh mà một **Giáo viên** được phép thực hiện miễn phí trong một ngày theo giờ Việt Nam, tự động làm mới vào 00:00 mỗi ngày.
_Tránh dùng_: Ví Credits, Credit, Gói trả phí

**Hạn mức khởi đầu**:
Mức **Hạn mức ngày** thấp hơn áp dụng tạm thời trong 24 giờ đầu kể từ khi **Giáo viên** tạo tài khoản mới nhằm hạn chế lạm dụng nhiều tài khoản.
_Tránh dùng_: Tài khoản thử, Trial

**Giao dịch lượt dùng**:
Bản ghi bất biến ghi nhận mỗi lần tạm trừ, hoàn lại hoặc cộng thêm lượt vào **Hạn mức ngày** của **Giáo viên** kèm khóa chống trùng lặp.
_Tránh dùng_: Giao dịch Credit, Lịch sử trừ điểm

**Trần chi phí cứng**:
Ngưỡng chi phí vận hành tối đa theo ngày và theo tháng được thiết lập để tự động giảm nửa **Hạn mức ngày** ở mốc 80% và dừng sinh mới ở mốc 100%.
_Tránh dùng_: Hạn mức gói cước, Billing cap

**Thưởng mời đồng nghiệp**:
Số lượt sử dụng bổ sung được cộng cho **Giáo viên** khi mời thành công một đồng nghiệp hợp lệ, bị giới hạn bởi trần thưởng mỗi tháng.
_Tránh dùng_: Mã khuyến mãi, Referral bonus thương mại

**Quản trị viên**:
Người vận hành hệ thống có quyền theo dõi tổng chi phí, kiểm tra **Báo cáo nội dung sai**, khóa tài khoản lạm dụng và điều chỉnh **Hạn mức ngày** khẩn cấp.
_Tránh dùng_: Superuser, Moderator

## Chất lượng & Trích xuất

**Lượt rà soát độc lập**:
Bước kiểm tra chéo do hệ thống thực hiện riêng cho các **Câu hỏi** có tính toán (Toán, Lý, Hóa) bằng cách giải lại độc lập và đối chiếu với đáp án đã sinh.
_Tránh dùng_: Tự kiểm tra, Validation cú pháp

**Câu nghi ngờ**:
**Câu hỏi** bị gắn cờ sau khi trích xuất từ tệp (do độ tin cậy nhận dạng thấp) hoặc sau **Lượt rà soát độc lập** (do đáp án mâu thuẫn), cần **Giáo viên** xem xét lại.
_Tránh dùng_: Câu lỗi, Warning item

**Báo cáo nội dung sai**:
Phản hồi do **Giáo viên** gửi trực tiếp tại từng **Câu hỏi** để đánh dấu sai sót chuyên môn, lỗi đáp án hoặc nội dung không phù hợp.
_Tránh dùng_: Ticket chung, Feedback form

**Chế độ chuyển nguyên đề**:
Phương thức trích xuất từ tệp giữ nguyên nội dung **Câu hỏi**, đáp án và cấu trúc gốc của tài liệu nguồn để đưa vào trình soạn thảo.
_Tránh dùng_: Copy đề, OCR thô

**Chế độ sinh đề tương tự**:
Phương thức tạo **Đề thi** mới dựa trên cấu trúc và dạng bài của tệp nguồn nhưng thay đổi số liệu, ngữ cảnh và câu chữ.
_Tránh dùng_: Đảo đề, Paraphrase
