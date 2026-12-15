export type QuestionType =
  | "mcq_single"
  | "mcq_multiple"
  | "true_false"
  | "true_false_multi"
  | "true_false_ng"
  | "fill_blank"
  | "short_answer"
  | "numerical"
  | "cloze_dropdown"
  | "matching"
  | "ordering"
  | "essay"
  | "speaking";

export interface QuestionTypeMeta {
  type: QuestionType;
  label: string;
  shortLabel: string;
  description: string;
  category: "auto" | "ai";
  badgeColor: string;
}

export const QUESTION_TYPE_META: Record<QuestionType, QuestionTypeMeta> = {
  mcq_single: {
    type: "mcq_single",
    label: "Trắc nghiệm 1 đáp án",
    shortLabel: "1 đáp án",
    description: "Chọn một đáp án đúng nhất trong các phương án.",
    category: "auto",
    badgeColor: "bg-blue-50 text-blue-700 border-blue-200",
  },
  mcq_multiple: {
    type: "mcq_multiple",
    label: "Trắc nghiệm nhiều đáp án",
    shortLabel: "Nhiều đáp án",
    description: "Chọn tất cả các đáp án đúng.",
    category: "auto",
    badgeColor: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  true_false: {
    type: "true_false",
    label: "Đúng / Sai",
    shortLabel: "Đúng / Sai",
    description: "Xác định một nhận định là đúng hay sai.",
    category: "auto",
    badgeColor: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  true_false_multi: {
    type: "true_false_multi",
    label: "Đúng / Sai nhiều mệnh đề",
    shortLabel: "Đúng/Sai 4 ý",
    description: "Xét đúng hay sai cho từng ý của cùng một câu hỏi (chuẩn THPT 2025).",
    category: "auto",
    badgeColor: "bg-teal-50 text-teal-700 border-teal-200",
  },
  true_false_ng: {
    type: "true_false_ng",
    label: "Đúng / Sai / Không có thông tin",
    shortLabel: "T / F / NG",
    description: "Đối chiếu nhận định với đoạn văn: True, False hay Not Given.",
    category: "auto",
    badgeColor: "bg-cyan-50 text-cyan-700 border-cyan-200",
  },
  fill_blank: {
    type: "fill_blank",
    label: "Điền vào chỗ trống",
    shortLabel: "Điền chỗ trống",
    description: "Gõ từ hoặc giá trị còn thiếu vào từng ô trống trong câu.",
    category: "auto",
    badgeColor: "bg-sky-50 text-sky-700 border-sky-200",
  },
  short_answer: {
    type: "short_answer",
    label: "Trả lời ngắn",
    shortLabel: "Trả lời ngắn",
    description: "Trả lời ngắn bằng một từ, cụm từ hoặc giá trị chính xác.",
    category: "auto",
    badgeColor: "bg-violet-50 text-violet-700 border-violet-200",
  },
  numerical: {
    type: "numerical",
    label: "Trả lời bằng số",
    shortLabel: "Trả lời số",
    description: "Nhập kết quả là một con số (hỗ trợ sai số cho phép).",
    category: "auto",
    badgeColor: "bg-purple-50 text-purple-700 border-purple-200",
  },
  cloze_dropdown: {
    type: "cloze_dropdown",
    label: "Điền chọn (Dropdown)",
    shortLabel: "Dropdown",
    description: "Chọn đáp án đúng từ danh sách thả xuống ngay trong đoạn văn.",
    category: "auto",
    badgeColor: "bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200",
  },
  matching: {
    type: "matching",
    label: "Nối đôi",
    shortLabel: "Nối đôi",
    description: "Ghép mỗi mục ở cột trái với mục tương ứng ở cột phải.",
    category: "auto",
    badgeColor: "bg-orange-50 text-orange-700 border-orange-200",
  },
  ordering: {
    type: "ordering",
    label: "Sắp xếp thứ tự",
    shortLabel: "Sắp xếp",
    description: "Sắp xếp các bước hoặc sự kiện theo đúng trình tự logic.",
    category: "auto",
    badgeColor: "bg-amber-50 text-amber-800 border-amber-200",
  },
  essay: {
    type: "essay",
    label: "Tự luận (AI Rubric)",
    shortLabel: "Tự luận",
    description: "Viết câu trả lời chi tiết, AI chấm theo Scoring Rubrics.",
    category: "ai",
    badgeColor: "bg-rose-50 text-rose-700 border-rose-200",
  },
  speaking: {
    type: "speaking",
    label: "Nói (Speaking + Ghi âm)",
    shortLabel: "Bài nói",
    description: "Ghi âm trực tiếp hoặc nhập transcript để AI đánh giá phát âm & nội dung.",
    category: "ai",
    badgeColor: "bg-pink-50 text-pink-700 border-pink-200",
  },
};

export const ALL_QUESTION_TYPES: QuestionType[] = [
  "mcq_single",
  "mcq_multiple",
  "true_false",
  "true_false_multi",
  "true_false_ng",
  "fill_blank",
  "short_answer",
  "numerical",
  "cloze_dropdown",
  "matching",
  "ordering",
  "essay",
  "speaking",
];

export interface RubricCriterion {
  id: string;
  name: string;
  description: string;
  maxPoints: number;
}

export interface QuestionOption {
  id: string;
  text: string;
}

export interface MultiStatement {
  id: string;
  text: string;
  correct: boolean;
}

export interface ClozeSlot {
  id: string;
  choices: string[];
  correctChoice: string;
}

export interface MatchingPair {
  id: string;
  left: string;
  right: string;
}

export interface Question {
  id: string;
  type: QuestionType;
  prompt: string;
  passage?: string;
  points: number;
  explanation: string;

  // mcq_single & mcq_multiple
  options?: QuestionOption[];
  correctOptionId?: string;
  correctOptionIds?: string[];

  // true_false
  correctBoolean?: boolean;

  // true_false_multi
  statements?: MultiStatement[];

  // true_false_ng
  correctTfn?: "TRUE" | "FALSE" | "NOT_GIVEN";

  // fill_blank (placeholders {{0}}, {{1}} in prompt)
  blankAnswers?: string[][];

  // short_answer
  acceptedAnswers?: string[];

  // numerical
  correctNumber?: number;
  tolerance?: number;
  unit?: string;

  // cloze_dropdown (placeholders {{0}}, {{1}} in prompt)
  clozeSlots?: ClozeSlot[];

  // matching
  matchingPairs?: MatchingPair[];

  // ordering
  orderingItems?: string[]; // stored in correct order; UI shuffles deterministically
  shuffledOrderingItems?: string[];

  // essay & speaking
  rubric?: RubricCriterion[];
  sampleAnswer?: string;
  minWords?: number;
}

export interface Exam {
  id: string;
  code: string;
  title: string;
  subject: string;
  grade: string;
  curriculum: string;
  durationMinutes: number;
  description: string;
  createdBy: string;
  createdAt: string;
  isPublic: boolean;
  isSeeded?: boolean;
  questions: Question[];
}

export interface StudentAnswer {
  selectedOptionId?: string;
  selectedOptionIds?: string[];
  booleanValue?: boolean | null;
  statementMap?: Record<string, boolean | null>;
  tfnValue?: "TRUE" | "FALSE" | "NOT_GIVEN" | null;
  blanks?: string[];
  textValue?: string;
  numberValue?: string;
  clozeSelections?: string[];
  matchingMap?: Record<string, string>; // leftId -> right string
  orderedItems?: string[];
  audioDataUrl?: string;
  audioDurationSec?: number;
}

export interface RubricCriterionResult {
  criterionName: string;
  score: number;
  maxPoints: number;
  comment: string;
}

export interface QuestionGradeResult {
  questionId: string;
  type: QuestionType;
  score: number;
  maxPoints: number;
  isCorrect: boolean;
  isPartial: boolean;
  gradedBy: "auto" | "ai-live" | "ai-demo";
  feedback: string;
  rubricBreakdown?: RubricCriterionResult[];
}

export interface ExamSubmission {
  id: string;
  examId: string;
  examCode: string;
  examTitle: string;
  studentName: string;
  mode: "exam" | "practice";
  submittedAt: string;
  durationSeconds: number;
  tabSwitches: number;
  totalScore: number;
  maxScore: number;
  answers: Record<string, StudentAnswer>;
  results: Record<string, QuestionGradeResult>;
}

export interface AISettings {
  provider: "gemini" | "openai";
  apiKey: string;
  model?: string;
}
