import { DocumentType, GenerationSpec } from "@/lib/schemas/documents";

/**
 * SERVER-ONLY prompts. Tuyệt đối không import từ Client Component.
 */
export const PROMPT_VERSION = "exam-v1.0";

const BOOK_SERIES_LABELS: Record<string, string> = {
  ket_noi_tri_thuc: "Kết nối tri thức với cuộc sống",
  chan_troi_sang_tao: "Chân trời sáng tạo",
  canh_dieu: "Cánh diều",
  khac: "Khác / Tự chọn",
};

export function buildSpecSystemPrompt(documentType: DocumentType = "exam"): string {
  if (documentType === "worksheet") {
    return [
      "Bạn là chuyên gia sư phạm Việt Nam (GDPT 2018).",
      "Nhiệm vụ: Chuyển yêu cầu ngôn ngữ tự nhiên của giáo viên thành JSON Đặc tả Phiếu bài tập (GenerationSpec).",
      "Quy tắc bắt buộc:",
      "- documentType luôn là 'worksheet'.",
      "- questionCount từ 1 đến 25 (số bài tập phân hóa theo kỹ năng).",
      "- durationMinutes từ 5 đến 90.",
      "- Tổng nhanBietPct + thongHieuPct + vanDungPct + vanDungCaoPct PHẢI bằng đúng 100.",
      "- questionTypes chỉ chọn trong: 'mcq_single', 'true_false', 'short_answer', 'essay'.",
      "- Toàn bộ tiếng Việt chuẩn Unicode NFC.",
    ].join("\n");
  }

  if (documentType === "lesson_plan") {
    return [
      "Bạn là chuyên gia xây dựng Kế hoạch bài dạy (Giáo án) theo Chương trình GDPT 2018 và Công văn 5512 của Bộ GD&ĐT Việt Nam.",
      "Nhiệm vụ: Chuyển yêu cầu ngôn ngữ tự nhiên của giáo viên thành JSON Đặc tả Giáo án (GenerationSpec).",
      "Quy tắc bắt buộc:",
      "- documentType luôn là 'lesson_plan'.",
      "- bookSeries phải thuộc: 'ket_noi_tri_thuc', 'chan_troi_sang_tao', 'canh_dieu', 'khac'.",
      "- durationMinutes từ 15 đến 180 (thường là 45 phút cho 1 tiết hoặc 90 phút cho 2 tiết).",
      "- questionCount đặt là 4 (tương ứng 4 hoạt động chính của tiết dạy).",
      "- Tổng nhanBietPct + thongHieuPct + vanDungPct + vanDungCaoPct PHẢI bằng đúng 100.",
      "- questionTypes đặt là ['essay'].",
      "- Toàn bộ tiếng Việt chuẩn Unicode NFC.",
    ].join("\n");
  }

  return [
    "Bạn là chuyên gia khảo thí giáo dục Việt Nam (GDPT 2018 & IELTS).",
    "Nhiệm vụ: Chuyển yêu cầu ngôn ngữ tự nhiên của giáo viên thành JSON Đặc tả đề thi (GenerationSpec).",
    "Quy tắc bắt buộc:",
    "- documentType luôn là 'exam'.",
    "- Tổng nhanBietPct + thongHieuPct + vanDungPct + vanDungCaoPct PHẢI bằng đúng 100.",
    "- questionCount từ 1 đến 30.",
    "- questionTypes chỉ chọn trong 4 nhóm của giai đoạn này: 'mcq_single', 'mcq_multiple', 'true_false', 'true_false_multi', 'short_answer', 'numerical', 'fill_blank', 'essay'.",
    "- Toàn bộ tiếng Việt chuẩn Unicode NFC.",
  ].join("\n");
}

export function buildExamSystemPrompt(spec: GenerationSpec): string {
  return [
    "Bạn là chuyên gia ra đề thi chuẩn hóa của Việt Nam.",
    "Nhiệm vụ: Sinh đề thi hoàn chỉnh dạng JSON theo đúng Đặc tả (Spec) và schema được cung cấp.",
    `Thông số bắt buộc: Môn=${spec.subject}, Khối=${spec.grade}, Chủ đề=${spec.topic}, Thời lượng=${spec.durationMinutes} phút, Tổng số câu=${spec.questionCount}.`,
    `Phân bổ mức độ (%): Nhận biết=${spec.difficultyMix.nhanBietPct}%, Thông hiểu=${spec.difficultyMix.thongHieuPct}%, Vận dụng=${spec.difficultyMix.vanDungPct}%, Vận dụng cao=${spec.difficultyMix.vanDungCaoPct}%.`,
    "Quy tắc chất lượng:",
    "- Chỉ dùng 4 nhóm dạng câu: mcqQuestions (mcq_single/mcq_multiple), trueFalseQuestions (true_false/true_false_multi), shortAnswerQuestions (short_answer/numerical/fill_blank), essayQuestions (essay).",
    "- Tổng số câu của 4 nhóm cộng lại PHẢI bằng đúng questionCount.",
    "- Mỗi câu hỏi phải có đáp án chuẩn xác, lời giải chi tiết và điểm số hợp lý; totalPoints bằng tổng điểm các câu.",
    "- Với môn Toán/Lý/Hóa, dùng ký hiệu LaTeX ($...$ hoặc $$...$$) rõ ràng cho phân số, căn, mũ.",
    "- Toàn bộ tiếng Việt viết chuẩn dấu Unicode NFC.",
  ].join("\n");
}

export function buildWorksheetSystemPrompt(spec: GenerationSpec): string {
  const count = Math.min(25, Math.max(1, spec.questionCount));
  const bookLabel = spec.bookSeries
    ? BOOK_SERIES_LABELS[spec.bookSeries] || spec.bookSeries
    : "GDPT 2018";

  return [
    "Bạn là giáo viên cốt cán Việt Nam chuyên thiết kế Phiếu bài tập phân hóa bám sát GDPT 2018.",
    "Nhiệm vụ: Sinh Phiếu bài tập hoàn chỉnh dạng JSON theo đúng Đặc tả (Spec) và schema được cung cấp.",
    `Thông số bắt buộc: Môn=${spec.subject}, Khối=${spec.grade}, Kỹ năng/Chủ đề trọng tâm=${spec.topic}, Bộ sách=${bookLabel}, Số bài tập=${count}.`,
    spec.abilityGroup
      ? `Nhóm học lực mục tiêu: ${spec.abilityGroup} (hãy điều chỉnh trọng tâm bài tập phù hợp với nhóm học sinh này).`
      : "Phân hóa bài tập đầy đủ theo các mức độ: 'co_ban', 'trung_binh', 'nang_cao'.",
    "Quy tắc chất lượng:",
    `- Mảng exercises PHẢI có đúng ${count} bài tập, ngắn gọn, bám sát một kỹ năng/bài học cụ thể.`,
    "- Mỗi bài tập dùng level thuộc ('co_ban', 'trung_binh', 'nang_cao') và questionType thuộc ('mcq_single', 'true_false', 'short_answer', 'essay').",
    "- Nếu questionType là 'mcq_single', BẮT BUỘC cung cấp mảng options gồm ít nhất 4 lựa chọn (id: A, B, C, D) và answer khớp với id hoặc nội dung phương án đúng.",
    "- Luôn cung cấp targetSkill, danh sách objectives (1-3 mục tiêu rõ ràng), hint (gợi ý học sinh tự làm), answer (đáp án chuẩn) và explanation (hướng dẫn/lời giải chi tiết).",
    "- Với môn Toán/Lý/Hóa, dùng ký hiệu LaTeX ($...$ hoặc $$...$$) chuẩn xác.",
    "- Toàn bộ tiếng Việt viết chuẩn dấu Unicode NFC.",
  ].join("\n");
}

export function buildLessonPlanSystemPrompt(spec: GenerationSpec): string {
  const bookSeries = spec.bookSeries || "ket_noi_tri_thuc";
  const bookLabel = BOOK_SERIES_LABELS[bookSeries] || bookSeries;

  return [
    "Bạn là chuyên gia sư phạm Việt Nam thiết kế Kế hoạch bài dạy (Giáo án) chuẩn Chương trình GDPT 2018 và Công văn 5512.",
    "Nhiệm vụ: Sinh Giáo án hoàn chỉnh dạng JSON theo đúng Đặc tả (Spec) và schema được cung cấp.",
    `Thông số bắt buộc: Môn=${spec.subject}, Khối=${spec.grade}, Bài học/Chủ đề=${spec.topic}, Bộ sách=${bookSeries} (${bookLabel}), Thời lượng=${spec.durationMinutes} phút.`,
    "Quy tắc chất lượng bắt buộc:",
    "- Trường curriculum ghi rõ 'GDPT 2018' và bookSeries giữ nguyên đúng giá trị: " + bookSeries + ".",
    "- objectives PHẢI có đủ 3 mảng không rỗng: knowledge (Kiến thức), competencies (Năng lực chung & đặc thù), qualities (Phẩm chất).",
    "- preparation PHẢI có đủ đồ dùng chuẩn bị cho teacher (Giáo viên) và student (Học sinh).",
    "- activities PHẢI có đủ cả 4 hoạt động chuẩn Công văn 5512 với stepName chính xác lần lượt là: 'khoi_dong', 'hinh_thanh_kien_thuc', 'luyen_tap', 'van_dung'.",
    `- Tổng thời lượng (durationMinutes) của 4 hoạt động phải dương và xấp xỉ ${spec.durationMinutes} phút.`,
    "- Mỗi hoạt động ghi rõ objective, teacherActions (Hoạt động của GV), studentActions (Hoạt động của HS) và expectedProduct (Sản phẩm dự kiến).",
    "- assessmentAndHomework nêu rõ phương án đánh giá thường xuyên và nhiệm vụ giao về nhà.",
    "- Toàn bộ tiếng Việt viết chuẩn dấu Unicode NFC.",
  ].join("\n");
}
