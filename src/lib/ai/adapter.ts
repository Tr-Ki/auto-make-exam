import {
  BookSeries,
  DocumentType,
  GenerationSpec,
  Phase2LessonPlanOutput,
  Phase2WorksheetExercise,
  Phase2WorksheetOutput,
} from "@/lib/schemas/documents";

export class LLMConfigError extends Error {
  public readonly code = "LLM_CONFIG_ERROR";

  constructor(message: string) {
    super(message);
    this.name = "LLMConfigError";
  }
}

export class LLMTimeoutError extends Error {
  public readonly code = "LLM_TIMEOUT";

  constructor(message = "Quá thời gian chờ phản hồi từ AI.") {
    super(message);
    this.name = "LLM_TIMEOUT";
  }
}

export interface LLMGenerateJsonParams {
  step: "spec" | "exam" | "worksheet" | "lesson_plan";
  systemPrompt: string;
  userPrompt: string;
  responseSchema: Record<string, unknown>;
  timeoutMs?: number;
  specContext?: GenerationSpec;
}

export interface LLMGenerateJsonResult {
  rawText: string;
  inputTokens: number;
  outputTokens: number;
  model: string;
  provider: "gemini" | "mock";
}

export interface LLMAdapter {
  readonly provider: "gemini" | "mock";
  readonly model: string;
  generateJson(params: LLMGenerateJsonParams): Promise<LLMGenerateJsonResult>;
}

export class GeminiLLMAdapter implements LLMAdapter {
  public readonly provider = "gemini" as const;

  constructor(
    private readonly apiKey: string,
    public readonly model = "gemini-2.5-flash"
  ) {}

  async generateJson(
    params: LLMGenerateJsonParams
  ): Promise<LLMGenerateJsonResult> {
    const controller = new AbortController();
    const timeoutMs = params.timeoutMs ?? 35_000;
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        this.model
      )}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: params.systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: params.userPrompt }] }],
          generationConfig: {
            temperature: 0.3,
            responseMimeType: "application/json",
            responseSchema: params.responseSchema,
          },
        }),
      });

      if (!res.ok) {
        const body = await res.text();
        throw new Error(`GEMINI_HTTP_${res.status}: ${body.slice(0, 200)}`);
      }

      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (typeof rawText !== "string" || !rawText.trim()) {
        throw new Error("GEMINI_EMPTY_RESPONSE");
      }

      const usage = data?.usageMetadata || {};
      return {
        rawText,
        inputTokens: Number(usage.promptTokenCount || 0),
        outputTokens: Number(usage.candidatesTokenCount || 0),
        model: this.model,
        provider: "gemini",
      };
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        throw new LLMTimeoutError();
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
}

function inferSpecFromPrompt(
  rawPrompt: string,
  docTypeHint?: DocumentType,
  bookSeriesHint?: BookSeries
): GenerationSpec {
  const lower = rawPrompt.toLowerCase();

  const documentType: DocumentType =
    docTypeHint ||
    (lower.includes("giáo án") || lower.includes("kế hoạch bài dạy")
      ? "lesson_plan"
      : lower.includes("phiếu bài tập") || lower.includes("phiếu học tập")
      ? "worksheet"
      : "exam");

  let subject = "Toán học";
  if (lower.includes("toán")) {
    subject = "Toán học";
  } else if (
    lower.includes("tiếng anh") ||
    lower.includes("ielts") ||
    lower.includes("english")
  ) {
    subject = "Tiếng Anh";
  } else if (lower.includes("khoa học tự nhiên") || lower.includes("khtn")) {
    subject = "Khoa học tự nhiên";
  } else if (
    lower.includes("vật lý") ||
    /(?:^|[\s,.])lý(?=$|[\s,.0-9])/i.test(lower)
  ) {
    subject = "Vật lý";
  } else if (
    lower.includes("hóa học") ||
    /(?:^|[\s,.])hóa(?=$|[\s,.0-9])/i.test(lower)
  ) {
    subject = "Hóa học";
  } else if (
    lower.includes("ngữ văn") ||
    /(?:^|[\s,.])văn(?=$|[\s,.0-9])/i.test(lower)
  ) {
    subject = "Ngữ văn";
  } else if (
    lower.includes("lịch sử") ||
    /(?:^|[\s,.])sử(?=$|[\s,.0-9])/i.test(lower)
  ) {
    subject = "Lịch sử";
  }

  const gradeMatch = rawPrompt.match(/lớp\s*(\d{1,2})|\b(10|11|12|6|7|8|9)\b/i);
  const gradeNum = gradeMatch?.[1] || gradeMatch?.[2] || "10";
  const grade = `Lớp ${gradeNum}`;

  const timeMatch = rawPrompt.match(/(\d{1,3})\s*phút/i);
  const durationMinutes = timeMatch
    ? Math.min(180, Math.max(5, Number(timeMatch[1])))
    : documentType === "lesson_plan"
    ? 45
    : documentType === "worksheet"
    ? 20
    : 15;

  const countMatch = rawPrompt.match(/(\d{1,2})\s*(?:câu|bài)/i);
  const rawCount = countMatch
    ? Number(countMatch[1])
    : documentType === "lesson_plan"
    ? 4
    : durationMinutes >= 45
    ? 12
    : 6;

  const questionCount =
    documentType === "lesson_plan"
      ? 4
      : documentType === "worksheet"
      ? Math.min(25, Math.max(1, rawCount))
      : Math.min(30, Math.max(4, rawCount));

  const bookSeries: BookSeries | undefined =
    bookSeriesHint ||
    (lower.includes("chân trời")
      ? "chan_troi_sang_tao"
      : lower.includes("cánh diều")
      ? "canh_dieu"
      : lower.includes("kết nối")
      ? "ket_noi_tri_thuc"
      : documentType === "lesson_plan"
      ? "ket_noi_tri_thuc"
      : undefined);

  return {
    documentType,
    subject,
    grade,
    topic: rawPrompt.trim().slice(0, 80).normalize("NFC") || "Kiến thức trọng tâm",
    ...(bookSeries ? { bookSeries } : {}),
    durationMinutes,
    questionCount,
    difficultyMix: {
      nhanBietPct: 40,
      thongHieuPct: 30,
      vanDungPct: 20,
      vanDungCaoPct: 10,
    },
    questionTypes:
      documentType === "lesson_plan"
        ? ["essay"]
        : ["mcq_single", "true_false", "short_answer", "essay"],
  };
}

function buildMockExamPayload(spec: GenerationSpec) {
  const total = Math.max(1, Math.min(30, spec.questionCount));
  const mcqQuestions = [];
  const trueFalseQuestions = [];
  const shortAnswerQuestions = [];
  const essayQuestions = [];

  const levels = [
    "nhan_biet",
    "thong_hieu",
    "van_dung",
    "van_dung_cao",
  ] as const;

  const wanted = new Set(spec.questionTypes);
  const enabledGroups: Array<"mcq" | "tf" | "short" | "essay"> = [];
  if (wanted.has("mcq_single") || wanted.has("mcq_multiple")) enabledGroups.push("mcq");
  if (wanted.has("true_false") || wanted.has("true_false_multi")) enabledGroups.push("tf");
  if (wanted.has("short_answer") || wanted.has("numerical") || wanted.has("fill_blank")) {
    enabledGroups.push("short");
  }
  if (wanted.has("essay")) enabledGroups.push("essay");
  if (enabledGroups.length === 0) enabledGroups.push("mcq");

  for (let i = 0; i < total; i++) {
    const group = enabledGroups[i % enabledGroups.length];
    const level = levels[i % levels.length];
    const qId = `q-${i + 1}`;
    const num = i + 1;

    if (group === "mcq") {
      mcqQuestions.push({
        id: qId,
        type: "mcq_single",
        cognitiveLevel: level,
        topicTag: spec.topic,
        prompt: `[${spec.subject} ${spec.grade}] Câu ${num}: Chọn phương án đúng nhất về chủ đề "${spec.topic}".`,
        points: 1,
        options: [
          { id: "a", text: `Áp dụng đúng quy tắc cốt lõi của ${spec.topic}.` },
          { id: "b", text: `Nhầm lẫn điều kiện áp dụng trong ${spec.topic}.` },
          { id: "c", text: `Bỏ qua giả thiết ban đầu của bài toán.` },
          { id: "d", text: `Kết luận không dựa trên căn cứ khoa học.` },
        ],
        correctOptionId: "a",
        explanation: `Phương án A phản ánh chính xác bản chất kiến thức về ${spec.topic}.`,
      });
    } else if (group === "tf") {
      trueFalseQuestions.push({
        id: qId,
        type: "true_false",
        cognitiveLevel: level,
        topicTag: spec.topic,
        prompt: `Câu ${num} (Đúng/Sai): Khi giải bài tập về ${spec.topic}, việc kiểm tra điều kiện xác định trước khi kết luận là bắt buộc.`,
        points: 1,
        correctBoolean: true,
        explanation: "Kiểm tra điều kiện xác định giúp loại nghiệm ngoại lai hoặc sai sót.",
      });
    } else if (group === "short") {
      shortAnswerQuestions.push({
        id: qId,
        type: spec.subject.toLowerCase().includes("toán") || spec.subject.toLowerCase().includes("lý")
          ? "numerical"
          : "short_answer",
        cognitiveLevel: level,
        topicTag: spec.topic,
        prompt:
          spec.subject.toLowerCase().includes("toán") || spec.subject.toLowerCase().includes("lý")
            ? `Câu ${num}: Tính giá trị biểu thức $2x + 4$ tại $x = 3$ (nhập kết quả dạng số).`
            : `Câu ${num}: Nêu tên chủ đề trọng tâm của đề kiểm tra ${spec.subject} này (trả lời ngắn).`,
        points: 1,
        ...(spec.subject.toLowerCase().includes("toán") || spec.subject.toLowerCase().includes("lý")
          ? { correctNumber: 10, tolerance: 0.01 }
          : { acceptedAnswers: [spec.topic] }),
        explanation:
          spec.subject.toLowerCase().includes("toán") || spec.subject.toLowerCase().includes("lý")
            ? "Thay $x = 3$: $2 \\times 3 + 4 = 10$."
            : `Chủ đề trọng tâm là ${spec.topic}.`,
      });
    } else {
      essayQuestions.push({
        id: qId,
        type: "essay",
        cognitiveLevel: level,
        topicTag: spec.topic,
        prompt: `Câu ${num} (Tự luận): Trình bày ngắn gọn ý nghĩa và ví dụ minh họa cho "${spec.topic}" (${spec.subject} ${spec.grade}).`,
        points: 2,
        minWords: 30,
        rubric: [
          {
            id: "r1",
            name: "Kiến thức chuẩn xác",
            description: `Trình bày đúng khái niệm ${spec.topic}.`,
            maxPoints: 1,
          },
          {
            id: "r2",
            name: "Ví dụ & Diễn đạt",
            description: "Có ví dụ minh họa rõ ràng, mạch lạc.",
            maxPoints: 1,
          },
        ],
        sampleAnswer: `Học sinh nêu đúng khái niệm ${spec.topic} và đưa được ít nhất 1 ví dụ cụ thể.`,
        explanation: "Chấm theo 2 tiêu chí trong thang điểm tự luận.",
      });
    }
  }

  const all = [
    ...mcqQuestions,
    ...trueFalseQuestions,
    ...shortAnswerQuestions,
    ...essayQuestions,
  ];
  const totalPoints = all.reduce((sum, q) => sum + q.points, 0);

  return {
    title: `Đề kiểm tra ${spec.subject} (${spec.grade}) – ${spec.topic}`.normalize("NFC"),
    subject: spec.subject.normalize("NFC"),
    grade: spec.grade.normalize("NFC"),
    durationMinutes: spec.durationMinutes,
    totalPoints,
    matrix: [
      {
        topic: spec.topic.normalize("NFC"),
        nhanBietCount: all.filter((q) => q.cognitiveLevel === "nhan_biet").length,
        thongHieuCount: all.filter((q) => q.cognitiveLevel === "thong_hieu").length,
        vanDungCount: all.filter((q) => q.cognitiveLevel === "van_dung").length,
        vanDungCaoCount: all.filter((q) => q.cognitiveLevel === "van_dung_cao").length,
        totalPoints,
      },
    ],
    mcqQuestions,
    trueFalseQuestions,
    shortAnswerQuestions,
    essayQuestions,
  };
}

function buildMockWorksheetPayload(spec: GenerationSpec): Phase2WorksheetOutput {
  const count = Math.max(1, Math.min(25, spec.questionCount));
  const levels = ["co_ban", "trung_binh", "nang_cao"] as const;
  const exercises: Phase2WorksheetExercise[] = [];
  const isMathOrPhysics =
    spec.subject.toLowerCase().includes("toán") ||
    spec.subject.toLowerCase().includes("lý") ||
    spec.subject.toLowerCase().includes("hóa");

  for (let i = 0; i < count; i++) {
    const level = levels[i % levels.length];
    const mode = i % 3;

    if (mode === 0) {
      exercises.push({
        id: `ws-${i + 1}`,
        level,
        questionType: "mcq_single",
        prompt: (isMathOrPhysics
          ? `Bài ${i + 1} (${spec.topic}): Giá trị của biểu thức $x^2 - 4x + 4$ tại $x = ${i + 3}$ là bao nhiêu?`
          : `Bài ${i + 1} (${spec.topic}): Nhận định nào sau đây phản ánh đúng trọng tâm của bài học?`
        ).normalize("NFC"),
        options: [
          {
            id: "A",
            text: isMathOrPhysics ? `${(i + 1) * (i + 1)}` : `Phương án đúng trọng tâm ${i + 1}`,
          },
          { id: "B", text: isMathOrPhysics ? `${(i + 2) * (i + 2)}` : `Phương án gây nhiễu 1` },
          { id: "C", text: isMathOrPhysics ? `${i + 2}` : `Phương án gây nhiễu 2` },
          { id: "D", text: isMathOrPhysics ? `${i + 5}` : `Phương án gây nhiễu 3` },
        ],
        hint: "Đọc kỹ dữ kiện đề bài và áp dụng công thức/kiến thức nền vừa học.".normalize("NFC"),
        answer: "A",
        explanation: (isMathOrPhysics
          ? `Ta có $x^2 - 4x + 4 = (x - 2)^2$. Với $x = ${i + 3}$, giá trị là $(${i + 3} - 2)^2 = ${(i + 1) * (i + 1)}$. Chọn A.`
          : `Đáp án A phù hợp trực tiếp với kiến thức trọng tâm về ${spec.topic}.`
        ).normalize("NFC"),
      });
    } else if (mode === 1) {
      exercises.push({
        id: `ws-${i + 1}`,
        level,
        questionType: "short_answer",
        prompt: (isMathOrPhysics
          ? `Bài ${i + 1}: Giải phương trình $2x + ${i + 2} = ${2 * (i + 4) + i + 2}$ (ghi kết quả số).`
          : `Bài ${i + 1}: Nêu ngắn gọn 1 ý chính quan trọng nhất khi thực hành kỹ năng "${spec.topic}".`
        ).normalize("NFC"),
        hint: "Chú ý biến đổi từng bước và kiểm tra lại kết quả.".normalize("NFC"),
        answer: (isMathOrPhysics ? `${i + 4}` : `Nêu đúng từ khóa và ví dụ minh họa về ${spec.topic}`).normalize("NFC"),
        explanation: (isMathOrPhysics
          ? `Chuyển vế ta được $2x = ${2 * (i + 4)} \\Rightarrow x = ${i + 4}$.`
          : `Học sinh cần trình bày đúng trọng tâm kỹ năng ${spec.topic} trong 1–2 câu ngắn gọn.`
        ).normalize("NFC"),
      });
    } else {
      exercises.push({
        id: `ws-${i + 1}`,
        level,
        questionType: "essay",
        prompt: `Bài ${i + 1} (Vận dụng): Trình bày lời giải chi tiết hoặc phân tích một tình huống thực tế liên quan đến "${spec.topic}" (${spec.subject} ${spec.grade}).`.normalize("NFC"),
        hint: "Chia lời giải thành 2–3 bước rõ ràng: giả thiết, lập luận, kết luận.".normalize("NFC"),
        answer: `Bài làm nêu đủ cơ sở lý thuyết, lập luận chặt chẽ và có kết luận chính xác về ${spec.topic}.`.normalize("NFC"),
        explanation: `Giáo viên đánh giá theo mức độ hiểu bản chất và khả năng vận dụng kiến thức ${spec.topic} của học sinh.`.normalize("NFC"),
      });
    }
  }

  return {
    title: `Phiếu bài tập ${spec.subject} (${spec.grade}) – ${spec.topic}`.normalize("NFC"),
    subject: spec.subject.normalize("NFC"),
    grade: spec.grade.normalize("NFC"),
    targetSkill: spec.topic.normalize("NFC"),
    objectives: [
      `Củng cố kiến thức trọng tâm và kỹ năng thực hành về ${spec.topic}.`.normalize("NFC"),
      `Phân hóa năng lực học sinh qua các mức độ cơ bản, trung bình và nâng cao.`.normalize("NFC"),
    ],
    ...(spec.abilityGroup ? { abilityGroup: spec.abilityGroup } : {}),
    exercises,
  };
}

function buildMockLessonPlanPayload(spec: GenerationSpec): Phase2LessonPlanOutput {
  const bookSeries = spec.bookSeries || "ket_noi_tri_thuc";
  const total = Math.max(15, Math.min(180, spec.durationMinutes));
  const d1 = Math.max(3, Math.round(total * 0.12));
  const d2 = Math.max(5, Math.round(total * 0.42));
  const d3 = Math.max(4, Math.round(total * 0.28));
  const d4 = Math.max(3, total - d1 - d2 - d3);

  return {
    title: `Kế hoạch bài dạy: ${spec.topic}`.normalize("NFC"),
    subject: spec.subject.normalize("NFC"),
    grade: spec.grade.normalize("NFC"),
    curriculum: "GDPT 2018",
    bookSeries,
    durationMinutes: total,
    objectives: {
      knowledge: [
        `Trình bày được nội dung cốt lõi và bản chất của chủ đề "${spec.topic}" theo chương trình ${spec.subject} ${spec.grade}.`.normalize("NFC"),
        `Vận dụng kiến thức bài học để giải quyết các bài tập cơ bản và tình huống thực tiễn.`.normalize("NFC"),
      ],
      competencies: [
        "Tự chủ và tự học: chủ động đọc tài liệu, hoàn thành phiếu học tập cá nhân.".normalize("NFC"),
        `Năng lực đặc thù môn ${spec.subject}: phân tích vấn đề, lập luận và trình bày kết quả chính xác.`.normalize("NFC"),
      ],
      qualities: [
        "Chăm chỉ, trung thực trong thảo luận nhóm và báo cáo sản phẩm học tập.".normalize("NFC"),
        "Trách nhiệm với nhiệm vụ được phân công trong lớp.".normalize("NFC"),
      ],
    },
    preparation: {
      teacher: [
        "Kế hoạch bài dạy theo Công văn 5512, sách giáo khoa và slide minh họa.".normalize("NFC"),
        "Phiếu học tập nhóm và bảng kiểm đánh giá sản phẩm.".normalize("NFC"),
      ],
      student: [
        `Sách giáo khoa ${spec.subject} ${spec.grade}, vở ghi và dụng cụ học tập.`.normalize("NFC"),
        "Đọc trước phần mở đầu của bài học ở nhà.".normalize("NFC"),
      ],
    },
    activities: [
      {
        stepName: "khoi_dong",
        title: "Hoạt động 1: Khởi động – Kết nối trải nghiệm",
        durationMinutes: d1,
        objective: `Tạo hứng thú và kích hoạt kiến thức nền liên quan đến "${spec.topic}".`.normalize("NFC"),
        teacherActions: "Đặt câu hỏi gợi mở hoặc tình huống thực tế nhanh; mời 2–3 HS chia sẻ suy nghĩ ban đầu.".normalize("NFC"),
        studentActions: "Quan sát tình huống, suy nghĩ cá nhân và trả lời câu hỏi dẫn dắt của giáo viên.".normalize("NFC"),
        expectedProduct: "Câu trả lời ban đầu của học sinh và định hướng câu hỏi trung tâm bài học.".normalize("NFC"),
      },
      {
        stepName: "hinh_thanh_kien_thuc",
        title: "Hoạt động 2: Hình thành kiến thức mới",
        durationMinutes: d2,
        objective: `Học sinh tự khám phá và chiếm lĩnh kiến thức cốt lõi về "${spec.topic}".`.normalize("NFC"),
        teacherActions: "Chia nhóm nhỏ, phát phiếu học tập số 1; theo dõi, gợi mở và chuẩn hóa kiến thức trọng tâm.".normalize("NFC"),
        studentActions: "Đọc SGK theo nhóm đôi/nhóm 4, thảo luận hoàn thành phiếu học tập và đại diện trình bày.".normalize("NFC"),
        expectedProduct: "Phiếu học tập hoàn chỉnh và nội dung ghi bảng kiến thức trọng tâm.".normalize("NFC"),
      },
      {
        stepName: "luyen_tap",
        title: "Hoạt động 3: Luyện tập – Củng cố kỹ năng",
        durationMinutes: d3,
        objective: "Củng cố lý thuyết thông qua hệ thống câu hỏi và bài tập phân hóa.".normalize("NFC"),
        teacherActions: "Giao 3 bài tập từ nhận biết đến thông hiểu; tổ chức chữa bài và sửa lỗi sai phổ biến.".normalize("NFC"),
        studentActions: "Làm việc cá nhân, đối chiếu kết quả với bạn bên cạnh và giải thích cách làm.".normalize("NFC"),
        expectedProduct: "Lời giải đúng của học sinh cho các bài tập luyện tập trên lớp.".normalize("NFC"),
      },
      {
        stepName: "van_dung",
        title: "Hoạt động 4: Vận dụng – Mở rộng thực tiễn",
        durationMinutes: d4,
        objective: `Vận dụng kiến thức "${spec.topic}" vào giải quyết một bài toán/tình huống thực tế.`.normalize("NFC"),
        teacherActions: "Nêu nhiệm vụ vận dụng liên hệ thực tiễn; nhận xét, khen ngợi các giải pháp sáng tạo.".normalize("NFC"),
        studentActions: "Đề xuất phương án giải quyết tình huống theo nhóm hoặc cá nhân và trình bày ngắn gọn.".normalize("NFC"),
        expectedProduct: "Bản tóm tắt phương án giải quyết tình huống thực tế của học sinh.".normalize("NFC"),
      },
    ],
    assessmentAndHomework:
      `Đánh giá thường xuyên qua quan sát thái độ hợp tác, sản phẩm phiếu học tập và phần chữa bài tại lớp. Dặn dò HS ôn lại kiến thức trọng tâm về "${spec.topic}", hoàn thành bài tập vận dụng và chuẩn bị bài kế tiếp.`.normalize("NFC"),
  };
}

export class MockLLMAdapter implements LLMAdapter {
  public readonly provider = "mock" as const;
  public readonly model = "mock-exam-v1";
  private calls = 0;

  constructor(private readonly failInvalidJsonTimes = 0) {}

  async generateJson(
    params: LLMGenerateJsonParams
  ): Promise<LLMGenerateJsonResult> {
    this.calls += 1;
    if (this.calls <= this.failInvalidJsonTimes) {
      return {
        rawText: "{invalid-json-from-mock",
        inputTokens: 120,
        outputTokens: 30,
        model: this.model,
        provider: "mock",
      };
    }

    if (params.step === "spec") {
      const spec = inferSpecFromPrompt(
        params.userPrompt,
        params.specContext?.documentType,
        params.specContext?.bookSeries
      );
      return {
        rawText: JSON.stringify(spec),
        inputTokens: Math.max(50, Math.ceil(params.userPrompt.length / 3)),
        outputTokens: 110,
        model: this.model,
        provider: "mock",
      };
    }

    const spec = params.specContext || inferSpecFromPrompt(params.userPrompt);

    if (params.step === "worksheet") {
      const worksheetPayload = buildMockWorksheetPayload(spec);
      return {
        rawText: JSON.stringify(worksheetPayload),
        inputTokens: 240,
        outputTokens: worksheetPayload.exercises.length * 65 + 140,
        model: this.model,
        provider: "mock",
      };
    }

    if (params.step === "lesson_plan") {
      const lessonPlanPayload = buildMockLessonPlanPayload(spec);
      return {
        rawText: JSON.stringify(lessonPlanPayload),
        inputTokens: 260,
        outputTokens: 520,
        model: this.model,
        provider: "mock",
      };
    }

    const examPayload = buildMockExamPayload(spec);
    return {
      rawText: JSON.stringify(examPayload),
      inputTokens: 280,
      outputTokens: examPayload.mcqQuestions.length * 70 + 180,
      model: this.model,
      provider: "mock",
    };
  }
}

export function createLLMAdapter(
  env: Record<string, string | undefined> = process.env
): LLMAdapter {
  const provider = (env.AI_PROVIDER || "gemini").trim().toLowerCase();
  const model = (env.AI_MODEL || "gemini-2.5-flash").trim() || "gemini-2.5-flash";

  if (provider === "mock") {
    if (env.NODE_ENV === "production") {
      throw new LLMConfigError(
        "Không được phép bật AI_PROVIDER=mock trên môi trường production."
      );
    }
    return new MockLLMAdapter();
  }

  const apiKey = (env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    throw new LLMConfigError(
      "Thiếu biến môi trường GEMINI_API_KEY trên máy chủ."
    );
  }

  return new GeminiLLMAdapter(apiKey, model);
}
