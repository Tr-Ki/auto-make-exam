import { z } from "zod";

export const DocumentTypeSchema = z.enum(["exam", "worksheet", "lesson_plan"]);
export type DocumentType = z.infer<typeof DocumentTypeSchema>;

export const CognitiveLevelSchema = z.enum([
  "nhan_biet",
  "thong_hieu",
  "van_dung",
  "van_dung_cao",
]);
export type CognitiveLevel = z.infer<typeof CognitiveLevelSchema>;

export const AbilityGroupSchema = z.enum([
  "yeu",
  "trung_binh",
  "kha",
  "gioi",
]);
export type AbilityGroup = z.infer<typeof AbilityGroupSchema>;

export const BookSeriesSchema = z.enum([
  "ket_noi_tri_thuc",
  "chan_troi_sang_tao",
  "canh_dieu",
  "khac",
]);
export type BookSeries = z.infer<typeof BookSeriesSchema>;

export const QuestionTypeEnumSchema = z.enum([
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
]);

export const DifficultyMixSchema = z.object({
  nhanBietPct: z.number().int().min(0).max(100),
  thongHieuPct: z.number().int().min(0).max(100),
  vanDungPct: z.number().int().min(0).max(100),
  vanDungCaoPct: z.number().int().min(0).max(100),
});

export const GenerationSpecSchema = z
  .object({
    documentType: DocumentTypeSchema,
    subject: z.string().min(1).max(100),
    grade: z.string().min(1).max(60),
    topic: z.string().min(1).max(300),
    bookSeries: BookSeriesSchema.optional(),
    durationMinutes: z.number().int().min(5).max(180),
    questionCount: z.number().int().min(1).max(40),
    difficultyMix: DifficultyMixSchema,
    questionTypes: z.array(QuestionTypeEnumSchema).min(1),
    abilityGroup: AbilityGroupSchema.optional(),
    isIelts: z.boolean().optional(),
  })
  .refine(
    (s) =>
      s.difficultyMix.nhanBietPct +
        s.difficultyMix.thongHieuPct +
        s.difficultyMix.vanDungPct +
        s.difficultyMix.vanDungCaoPct ===
      100,
    { message: "Tổng tỷ lệ 4 mức độ nhận thức phải bằng 100%." }
  );

export type GenerationSpec = z.infer<typeof GenerationSpecSchema>;

export const RubricCriterionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().min(1),
  maxPoints: z.number().positive(),
});

export const QuestionOptionSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
});

export const MultiStatementSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  correct: z.boolean(),
});

export const ClozeSlotSchema = z.object({
  id: z.string().min(1),
  choices: z.array(z.string().min(1)).min(2),
  correctChoice: z.string().min(1),
});

export const MatchingPairSchema = z.object({
  id: z.string().min(1),
  left: z.string().min(1),
  right: z.string().min(1),
});

export const GeneratedQuestionSchema = z.object({
  id: z.string().min(1),
  type: QuestionTypeEnumSchema,
  cognitiveLevel: CognitiveLevelSchema,
  topicTag: z.string().min(1),
  prompt: z.string().min(1),
  passage: z.string().optional(),
  points: z.number().positive(),
  explanation: z.string().min(1),
  isSuspect: z.boolean().optional(),
  suspectReason: z.string().optional(),
  options: z.array(QuestionOptionSchema).optional(),
  correctOptionId: z.string().optional(),
  correctOptionIds: z.array(z.string()).optional(),
  correctBoolean: z.boolean().optional(),
  statements: z.array(MultiStatementSchema).optional(),
  correctTfn: z.enum(["TRUE", "FALSE", "NOT_GIVEN"]).optional(),
  blankAnswers: z.array(z.array(z.string().min(1))).optional(),
  acceptedAnswers: z.array(z.string().min(1)).optional(),
  correctNumber: z.number().optional(),
  tolerance: z.number().min(0).optional(),
  unit: z.string().optional(),
  clozeSlots: z.array(ClozeSlotSchema).optional(),
  matchingPairs: z.array(MatchingPairSchema).optional(),
  orderingItems: z.array(z.string().min(1)).optional(),
  rubric: z.array(RubricCriterionSchema).optional(),
  sampleAnswer: z.string().optional(),
  minWords: z.number().int().positive().optional(),
});

export const MatrixRowSchema = z.object({
  topic: z.string().min(1),
  nhanBietCount: z.number().int().min(0),
  thongHieuCount: z.number().int().min(0),
  vanDungCount: z.number().int().min(0),
  vanDungCaoCount: z.number().int().min(0),
  totalPoints: z.number().nonnegative(),
});

export const ExamSectionSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().optional(),
  questionIds: z.array(z.string().min(1)),
});

export const ExamDocumentSchema = z.object({
  documentType: z.literal("exam"),
  title: z.string().min(1),
  subject: z.string().min(1),
  grade: z.string().min(1),
  durationMinutes: z.number().int().min(5).max(180),
  totalPoints: z.number().positive(),
  matrix: z.array(MatrixRowSchema).min(1),
  sections: z.array(ExamSectionSchema).min(1),
  questions: z.array(GeneratedQuestionSchema).min(1).max(40),
  unsupportedMediaNotes: z.array(z.string()).optional(),
});

export const WorksheetDocumentSchema = z.object({
  documentType: z.literal("worksheet"),
  title: z.string().min(1),
  subject: z.string().min(1),
  grade: z.string().min(1),
  targetSkill: z.string().min(1),
  abilityGroup: AbilityGroupSchema.optional(),
  questions: z.array(GeneratedQuestionSchema).min(1).max(25),
});

export const LessonActivitySchema = z.object({
  stepName: z.enum([
    "khoi_dong",
    "hinh_thanh_kien_thuc",
    "luyen_tap",
    "van_dung",
  ]),
  title: z.string().min(1),
  durationMinutes: z.number().int().positive(),
  objective: z.string().min(1),
  teacherActions: z.string().min(1),
  studentActions: z.string().min(1),
  expectedProduct: z.string().min(1),
});

export const LessonPlanDocumentSchema = z.object({
  documentType: z.literal("lesson_plan"),
  title: z.string().min(1),
  subject: z.string().min(1),
  grade: z.string().min(1),
  curriculum: z.string().min(1),
  bookSeries: BookSeriesSchema,
  durationMinutes: z.number().int().min(15).max(180),
  objectives: z.object({
    knowledge: z.array(z.string().min(1)).min(1),
    competencies: z.array(z.string().min(1)).min(1),
    qualities: z.array(z.string().min(1)).min(1),
  }),
  preparation: z.object({
    teacher: z.array(z.string().min(1)),
    student: z.array(z.string().min(1)),
  }),
  activities: z.array(LessonActivitySchema).min(4),
  assessmentAndHomework: z.string().min(1),
});

export const ClassroomSchema = z.object({
  name: z.string().min(1).max(80),
  grade: z.string().min(1).max(40),
  subject: z.string().min(1).max(80),
});

export const StudentImportRowSchema = z.object({
  fullName: z.string().min(1).max(120),
  email: z.string().email().optional().or(z.literal("")),
  birthYear: z.number().int().min(1995).max(2025).optional(),
  realStudentCode: z.string().max(40).optional(),
  abilityGroup: AbilityGroupSchema.optional(),
});

// =============================================================================
// Phase 2 Grouped Response Schemas (4 Question Types Only)
// Thiết kế phẳng theo từng nhóm dạng câu hỏi để tránh giới hạn độ sâu/thuộc tính
// của Gemini `generationConfig.responseSchema`.
// =============================================================================

export type Phase2QuestionGroup =
  | "mcq"
  | "true_false"
  | "short_answer"
  | "essay";

export const Phase2McqQuestionSchema = z.object({
  id: z.string(),
  type: z.enum(["mcq_single", "mcq_multiple"]),
  cognitiveLevel: CognitiveLevelSchema,
  topicTag: z.string(),
  prompt: z.string(),
  points: z.number(),
  options: z.array(QuestionOptionSchema),
  correctOptionId: z.string().optional(),
  correctOptionIds: z.array(z.string()).optional(),
  explanation: z.string(),
});

export const Phase2TrueFalseQuestionSchema = z.object({
  id: z.string(),
  type: z.enum(["true_false", "true_false_multi"]),
  cognitiveLevel: CognitiveLevelSchema,
  topicTag: z.string(),
  prompt: z.string(),
  points: z.number(),
  correctBoolean: z.boolean().optional(),
  statements: z.array(MultiStatementSchema).optional(),
  explanation: z.string(),
});

export const Phase2ShortAnswerQuestionSchema = z.object({
  id: z.string(),
  type: z.enum(["short_answer", "numerical", "fill_blank"]),
  cognitiveLevel: CognitiveLevelSchema,
  topicTag: z.string(),
  prompt: z.string(),
  points: z.number(),
  acceptedAnswers: z.array(z.string()).optional(),
  correctNumber: z.number().optional(),
  tolerance: z.number().optional(),
  unit: z.string().optional(),
  explanation: z.string(),
});

export const Phase2EssayQuestionSchema = z.object({
  id: z.string(),
  type: z.literal("essay"),
  cognitiveLevel: CognitiveLevelSchema,
  topicTag: z.string(),
  prompt: z.string(),
  points: z.number(),
  minWords: z.number().int().optional(),
  rubric: z.array(RubricCriterionSchema),
  sampleAnswer: z.string(),
  explanation: z.string(),
});

export const Phase2ExamByGroupsSchema = z.object({
  title: z.string(),
  subject: z.string(),
  grade: z.string(),
  durationMinutes: z.number().int(),
  totalPoints: z.number(),
  matrix: z.array(MatrixRowSchema),
  mcqQuestions: z.array(Phase2McqQuestionSchema),
  trueFalseQuestions: z.array(Phase2TrueFalseQuestionSchema),
  shortAnswerQuestions: z.array(Phase2ShortAnswerQuestionSchema),
  essayQuestions: z.array(Phase2EssayQuestionSchema),
});

// =============================================================================
// Bước (b): Phiếu bài tập & Giáo án GDPT 2018 Schemas (tách biệt hoàn toàn với Đề thi)
// =============================================================================

export const WorksheetExerciseLevelSchema = z.enum([
  "co_ban",
  "trung_binh",
  "nang_cao",
]);
export type WorksheetExerciseLevel = z.infer<typeof WorksheetExerciseLevelSchema>;

export const Phase2WorksheetExerciseSchema = z.object({
  id: z.string().min(1),
  level: WorksheetExerciseLevelSchema,
  questionType: z.enum(["mcq_single", "true_false", "short_answer", "essay"]),
  prompt: z.string().min(1),
  options: z.array(QuestionOptionSchema).optional(),
  hint: z.string().optional(),
  answer: z.string().min(1),
  explanation: z.string().min(1),
});
export type Phase2WorksheetExercise = z.infer<typeof Phase2WorksheetExerciseSchema>;

export const Phase2WorksheetOutputSchema = z.object({
  title: z.string().min(1),
  subject: z.string().min(1),
  grade: z.string().min(1),
  targetSkill: z.string().min(1),
  objectives: z.array(z.string().min(1)).min(1),
  abilityGroup: AbilityGroupSchema.optional(),
  exercises: z.array(Phase2WorksheetExerciseSchema).min(1).max(25),
});
export type Phase2WorksheetOutput = z.infer<typeof Phase2WorksheetOutputSchema>;

export const Phase2LessonPlanOutputSchema = z.object({
  title: z.string().min(1),
  subject: z.string().min(1),
  grade: z.string().min(1),
  curriculum: z.string().min(1),
  bookSeries: BookSeriesSchema,
  durationMinutes: z.number().int().min(15).max(180),
  objectives: z.object({
    knowledge: z.array(z.string().min(1)).min(1),
    competencies: z.array(z.string().min(1)).min(1),
    qualities: z.array(z.string().min(1)).min(1),
  }),
  preparation: z.object({
    teacher: z.array(z.string().min(1)).min(1),
    student: z.array(z.string().min(1)).min(1),
  }),
  activities: z.array(LessonActivitySchema).min(4),
  assessmentAndHomework: z.string().min(1),
});
export type Phase2LessonPlanOutput = z.infer<typeof Phase2LessonPlanOutputSchema>;
