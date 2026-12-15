import { QuestionOption } from "@/types/exam";

export type ManualQuestionType =
  | "mcq_single"
  | "true_false"
  | "short_answer"
  | "essay";

export interface ManualExamMeta {
  title: string;
  subject: string;
  grade: string;
  durationMinutes: number;
  instructions: string;
}

export interface ImportDraftQuestion {
  id: string;
  type: ManualQuestionType;
  prompt: string;
  points: number;
  options: QuestionOption[];
  correctOptionId: string;
  correctBoolean: boolean;
  acceptedAnswers: string[];
  sampleAnswer: string;
  explanation: string;
  needsReview?: boolean;
  reviewReasons?: string[];
}

export interface ParsedAnswerEntry {
  questionIndex: number; // 1-based ("Câu 1" -> 1)
  rawAnswer: string;
  explanation?: string;
  points?: number;
}
