/**
 * Single Source of Truth cho toàn bộ Hạn mức lượt dùng mỗi ngày,
 * giới hạn đầu vào, thưởng mời đồng nghiệp và ngưỡng trần chi phí.
 *
 * Làm mới hạn mức lúc 00:00:00 giờ Việt Nam (Asia/Ho_Chi_Minh).
 */

export type UsageAction =
  | "exam"
  | "worksheet"
  | "lesson_plan"
  | "regenerate_question"
  | "extract_file";

export const QUOTA_TIMEZONE = "Asia/Ho_Chi_Minh" as const;

export const DAILY_QUOTAS: Record<UsageAction, number> = {
  exam: 5,
  worksheet: 10,
  lesson_plan: 8,
  regenerate_question: 20,
  extract_file: 3,
};

/**
 * Hạn mức khởi đầu áp dụng trong 24 giờ đầu kể từ khi tài khoản mới đăng ký.
 */
export const NEWBIE_24H_QUOTAS: Record<UsageAction, number> = {
  exam: 2,
  worksheet: 4,
  lesson_plan: 3,
  regenerate_question: 8,
  extract_file: 1,
};

export const NEWBIE_WINDOW_HOURS = 24;

export const REFERRAL_POLICY = {
  /** Số lượt Đề thi cộng thêm mỗi đồng nghiệp mời hợp lệ (sau khi người đó sinh thành công >= 1 tài liệu). */
  bonusExamQuotaPerSuccess: 2,
  /** Trần cứng tổng số lượt Đề thi thưởng tối đa mỗi tháng dương lịch. */
  monthlyBonusCap: 10,
  /** Cửa sổ tương quan IP chống tự mời trên cùng địa chỉ mạng (giờ). */
  sameIpCorrelationHours: 24,
} as const;

export const INPUT_LIMITS = {
  /** Giới hạn lời nhắc ngôn ngữ tự nhiên (prompt). */
  promptMaxChars: 1500,
  /** Giới hạn riêng cho văn bản dán làm ngữ cảnh (bài đọc, đoạn trích). */
  contextTextMaxChars: 12000,
  /** Dung lượng tối đa mỗi tệp đính kèm / tải lên (10 MB). */
  maxUploadBytes: 10 * 1024 * 1024,
  /** Số tệp đính kèm tối đa cho 1 lần sinh. */
  maxAttachments: 3,
  /** Số trang PDF / DOCX tối đa trích xuất mỗi lần. */
  maxExtractPages: 15,
  /** Số ảnh tối đa mỗi lần trích xuất OCR. */
  maxExtractImages: 5,
  /** Số câu hỏi tối đa trong 1 Đề thi. */
  maxQuestionsPerExam: 40,
  /** Số lần sinh lại tối đa trên cùng một tài liệu. */
  maxRegenerationsPerDocument: 5,
} as const;

export const COST_CAP_THRESHOLDS = {
  /** Chạm 80% ngân sách ngày hoặc tháng -> giảm 50% hạn mức + cảnh báo Admin. */
  softRatio: 0.8,
  /** Chạm 100% ngân sách -> dừng toàn bộ lượt sinh AI mới. */
  hardRatio: 1.0,
  /** Thời gian giữ chỗ (reservation) tối đa trước khi tự động hoàn nếu request treo/đứt (giây). */
  reservationTtlSeconds: 120,
} as const;

/**
 * Mức giữ chỗ chi phí ước tính mặc định (USD) cho mỗi tác vụ trước khi gọi LLM.
 * LƯU Ý: Đây chỉ là hệ số dự toán giữ chỗ nội bộ. Cần kiểm tra trang giá chính thức
 * của nhà cung cấp LLM (Gemini / OpenAI) và điều chỉnh qua env khi vận hành thật.
 */
export const DEFAULT_RESERVE_COST_USD: Record<UsageAction, number> = {
  exam: 0.02,
  worksheet: 0.01,
  lesson_plan: 0.015,
  regenerate_question: 0.005,
  extract_file: 0.02,
};

export const ACTION_LABELS_VI: Record<UsageAction, string> = {
  exam: "Đề thi",
  worksheet: "Phiếu bài tập",
  lesson_plan: "Giáo án",
  regenerate_question: "Sinh lại 1 câu",
  extract_file: "Trích xuất từ file",
};
