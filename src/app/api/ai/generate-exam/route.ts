import { NextRequest, NextResponse } from "next/server";
import {
  callLLMText,
  extractJsonObject,
  resolveAIConfig,
} from "@/lib/ai-provider";
import { ALL_QUESTION_TYPES, Question, QuestionType } from "@/types/exam";

interface GenerateExamRequest {
  subject?: string;
  grade?: string;
  topic?: string;
  sourceText?: string;
  questionCount?: number;
  questionTypes?: QuestionType[];
  difficulty?: "basic" | "standard" | "advanced";
}

function buildFallbackQuestion(
  type: QuestionType,
  index: number,
  subject: string,
  topic: string,
  sourceText: string
): Question {
  const id = `gen-${Date.now()}-${index}`;
  const contextSnippet = sourceText.trim()
    ? sourceText.trim().slice(0, 140)
    : `Chủ đề "${topic}" thuộc môn ${subject}`;

  switch (type) {
    case "mcq_single":
      return {
        id,
        type,
        points: 1,
        prompt: `[${topic}] Nhận định nào sau đây phản ánh đúng nhất trọng tâm kiến thức về ${topic} (${subject})?`,
        options: [
          {
            id: "a",
            text: `Áp dụng đúng bản chất và nguyên lý cốt lõi của ${topic}.`,
          },
          {
            id: "b",
            text: `Bỏ qua điều kiện áp dụng khi giải quyết bài toán ${topic}.`,
          },
          {
            id: "c",
            text: `Chỉ dựa vào suy đoán cảm tính không có căn cứ khoa học.`,
          },
          {
            id: "d",
            text: `Không liên quan đến chương trình ${subject}.`,
          },
        ],
        correctOptionId: "a",
        explanation: `Trong ${subject}, việc nắm vững nguyên lý cốt lõi và điều kiện áp dụng của ${topic} giúp giải quyết chính xác các tình huống.`,
      };

    case "mcq_multiple":
      return {
        id,
        type,
        points: 1.5,
        prompt: `[${topic}] Chọn tất cả các yếu tố quan trọng khi ôn tập chủ đề ${topic}:`,
        options: [
          { id: "a", text: `Hiểu rõ định nghĩa và khái niệm nền tảng của ${topic}` },
          { id: "b", text: `Biết vận dụng vào bài tập thực tiễn` },
          { id: "c", text: `Học thuộc máy móc mà không kiểm tra điều kiện biên` },
          { id: "d", text: `Đối chiếu với tiêu chí chấm điểm chuẩn` },
        ],
        correctOptionIds: ["a", "b", "d"],
        explanation: "Học hiệu quả cần hiểu khái niệm, biết vận dụng và đối chiếu tiêu chí.",
      };

    case "true_false":
      return {
        id,
        type,
        points: 1,
        prompt: `Nhận định về ${topic}: Việc nắm vững kiến thức nền tảng giúp giảm sai sót khi làm bài nâng cao.`,
        correctBoolean: true,
        explanation: "Kiến thức nền tảng là cơ sở để xử lý các dạng bài vận dụng cao.",
      };

    case "true_false_multi":
      return {
        id,
        type,
        points: 2,
        prompt: `Xét các mệnh đề liên quan đến chủ đề "${topic}" (${subject}):`,
        statements: [
          {
            id: "s1",
            text: `Chủ đề ${topic} đòi hỏi xác định rõ giả thiết trước khi kết luận.`,
            correct: true,
          },
          {
            id: "s2",
            text: `Mọi bài toán về ${topic} đều chỉ có duy nhất một cách tiếp cận.`,
            correct: false,
          },
          {
            id: "s3",
            text: `Kiểm tra lại kết quả bằng đơn vị hoặc ví dụ thử giúp hạn chế nhầm lẫn.`,
            correct: true,
          },
          {
            id: "s4",
            text: `Không cần đọc kỹ ngữ cảnh đề bài khi xử lý ${topic}.`,
            correct: false,
          },
        ],
        explanation: "Cần đọc kỹ giả thiết và kiểm tra lại kết quả; nhiều bài toán có đa dạng hướng giải.",
      };

    case "true_false_ng":
      return {
        id,
        type,
        points: 1,
        passage: contextSnippet,
        prompt: `Statement: Ngữ liệu trên khẳng định chủ đề ${topic} luôn yêu cầu thiết bị phòng thí nghiệm chuyên dụng.`,
        correctTfn: "NOT_GIVEN",
        explanation: "Đoạn ngữ liệu không đề cập đến thiết bị phòng thí nghiệm chuyên dụng.",
      };

    case "fill_blank":
      return {
        id,
        type,
        points: 1,
        prompt: `Khi học chủ đề {{0}} trong môn ${subject}, bước đầu tiên là xác định {{1}} của bài toán.`,
        blankAnswers: [[topic, topic.toLowerCase()], ["giả thiết", "dữ kiện", "yêu cầu"]],
        explanation: `Điền tên chủ đề (${topic}) và yếu tố ban đầu (giả thiết / dữ kiện).`,
      };

    case "short_answer":
      return {
        id,
        type,
        points: 1,
        prompt: `Ghi tên chủ đề trọng tâm của bài kiểm tra ${subject} này:`,
        acceptedAnswers: [topic],
        explanation: `Đáp án chuẩn là "${topic}".`,
      };

    case "numerical":
      return {
        id,
        type,
        points: 1.5,
        prompt: `Bài toán định lượng liên quan ${topic}: Nếu mỗi phần bài tập có 4 câu và mỗi câu đạt 2.5 điểm, tổng điểm tối đa là bao nhiêu?`,
        correctNumber: 10,
        tolerance: 0.01,
        unit: "điểm",
        explanation: "4 × 2.5 = 10 điểm.",
      };

    case "cloze_dropdown":
      return {
        id,
        type,
        points: 1.5,
        prompt: `Để học tốt phần {{0}}, người học nên kết hợp lý thuyết {{1}} thực hành thường xuyên.`,
        clozeSlots: [
          {
            id: "c1",
            choices: [topic, "không liên quan", "ngẫu nhiên"],
            correctChoice: topic,
          },
          {
            id: "c2",
            choices: ["và", "nhưng", "hoặc không"],
            correctChoice: "và",
          },
        ],
        explanation: "Kết hợp lý thuyết và thực hành là phương pháp tối ưu.",
      };

    case "matching":
      return {
        id,
        type,
        points: 2,
        prompt: `Nối từng bước ôn tập chủ đề ${topic} với mục tiêu tương ứng:`,
        matchingPairs: [
          { id: "p1", left: "Đọc tổng quan", right: "Nắm khung khái niệm" },
          { id: "p2", left: "Làm bài mẫu", right: "Hiểu cách trình bày" },
          { id: "p3", left: "Tự kiểm tra", right: "Phát hiện lỗ hổng kiến thức" },
        ],
        explanation: "Mỗi giai đoạn học tập tương ứng một mục tiêu rõ ràng.",
      };

    case "ordering":
      return {
        id,
        type,
        points: 1.5,
        prompt: `Sắp xếp các bước giải quyết một bài tập về ${topic} theo đúng trình tự:`,
        orderingItems: [
          "1. Đọc kỹ đề và tóm tắt dữ kiện",
          "2. Chọn phương pháp / công thức phù hợp",
          "3. Thực hiện biến đổi và tính toán",
          "4. Đối chiếu điều kiện và kết luận",
        ],
        explanation: "Trình tự tư duy chuẩn: Tóm tắt → Chọn hướng → Giải → Kiểm tra.",
      };

    case "essay":
      return {
        id,
        type,
        points: 2.5,
        prompt: `Phân tích ý nghĩa thực tiễn của "${topic}" trong môn ${subject} (khoảng 60–120 từ).`,
        minWords: 35,
        rubric: [
          {
            id: "r1",
            name: "Độ chính xác kiến thức",
            description: `Trình bày đúng bản chất ${topic}.`,
            maxPoints: 1.25,
          },
          {
            id: "r2",
            name: "Ví dụ & Mạch lạc",
            description: "Có liên hệ thực tế và lập luận rõ ràng.",
            maxPoints: 1.25,
          },
        ],
        explanation: "Chấm theo 2 tiêu chí trong Scoring Rubric.",
      };

    case "speaking":
      return {
        id,
        type,
        points: 2,
        prompt: `Trình bày ngắn gọn (30–60 giây) điều bạn thấy thú vị nhất khi tìm hiểu về "${topic}". Bấm Ghi âm hoặc nhập transcript bên dưới.`,
        minWords: 20,
        rubric: [
          {
            id: "sr1",
            name: "Trôi chảy & Tự tin",
            description: "Diễn đạt liền mạch, dễ hiểu.",
            maxPoints: 1,
          },
          {
            id: "sr2",
            name: "Nội dung bám sát chủ đề",
            description: `Nêu được điểm nổi bật của ${topic}.`,
            maxPoints: 1,
          },
        ],
        explanation: "Ghi âm trực tiếp hoặc nhập nội dung để AI đánh giá.",
      };
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as GenerateExamRequest;
    const subject = (body.subject || "Tổng hợp").trim();
    const grade = (body.grade || "Lớp 12").trim();
    const topic = (body.topic || "Kiến thức trọng tâm").trim();
    const sourceText = (body.sourceText || "").trim();
    const difficulty = body.difficulty || "standard";
    const count = Math.min(13, Math.max(2, Number(body.questionCount) || 5));

    const requestedTypes = (body.questionTypes || []).filter((t) =>
      ALL_QUESTION_TYPES.includes(t)
    );
    const activeTypes: QuestionType[] =
      requestedTypes.length > 0
        ? requestedTypes
        : ["mcq_single", "true_false_multi", "fill_blank", "numerical", "essay"];

    const aiConfig = resolveAIConfig(req.headers);

    if (aiConfig) {
      try {
        const systemPrompt = `Bạn là chuyên gia khảo thí và thiết kế đề thi chuẩn hóa.
Hãy tạo một đề thi JSON hợp lệ gồm đúng ${count} câu hỏi.
Chỉ trả về JSON object có cấu trúc:
{
  "title": "string",
  "description": "string",
  "questions": [ ... ]
}
Mỗi question phải tuân thủ đúng type được yêu cầu và có đầy đủ trường bắt buộc:
- chung: id (string), type, prompt (string), points (number), explanation (string)
- mcq_single: options ([{id:"a",text:"..."},...]), correctOptionId ("a")
- mcq_multiple: options ([{id:"a",text:"..."},...]), correctOptionIds (["a","b"])
- true_false: correctBoolean (true|false)
- true_false_multi: statements ([{id:"s1",text:"...",correct:true}, ... 4 ý])
- true_false_ng: passage (string), correctTfn ("TRUE"|"FALSE"|"NOT_GIVEN")
- fill_blank: prompt chứa {{0}}, {{1}}..., blankAnswers ([["ans1","alt1"],["ans2"]])
- short_answer: acceptedAnswers (["ans1","ans2"])
- numerical: correctNumber (number), tolerance (0.01), unit (string optional)
- cloze_dropdown: prompt chứa {{0}}, {{1}}..., clozeSlots ([{id:"c1",choices:["..."],correctChoice:"..."}])
- matching: matchingPairs ([{id:"m1",left:"...",right:"..."}, ...])
- ordering: orderingItems (mảng string theo ĐÚNG thứ tự chuẩn)
- essay / speaking: minWords (number), rubric ([{id:"r1",name:"...",description:"...",maxPoints:1}])`;

        const userPrompt = `Tạo đề kiểm tra:
- Môn học: ${subject}
- Cấp độ / Lớp: ${grade}
- Chủ đề: ${topic}
- Độ khó: ${difficulty}
- Số câu hỏi: ${count}
- Danh sách dạng câu hỏi cần phân bổ: ${activeTypes.join(", ")}
${sourceText ? `- Ngữ liệu tham khảo:\n${sourceText.slice(0, 3000)}` : ""}`;

        const raw = await callLLMText(aiConfig, systemPrompt, userPrompt, true);
        const parsed = extractJsonObject<{
          title?: string;
          description?: string;
          questions?: Question[];
        }>(raw);

        if (Array.isArray(parsed.questions) && parsed.questions.length > 0) {
          const sanitized = parsed.questions.map((q, idx) => ({
            ...q,
            id: q.id || `ai-${Date.now()}-${idx}`,
            points: Number(q.points) > 0 ? Number(q.points) : 1,
            explanation: q.explanation || "Xem lại kiến thức trọng tâm của chủ đề.",
          }));

          return NextResponse.json({
            mode: "live",
            provider: aiConfig.provider,
            title: parsed.title || `Đề ${subject} – ${topic}`,
            description:
              parsed.description ||
              `Đề kiểm tra ${subject} (${grade}) chủ đề ${topic} được tạo bởi AI.`,
            questions: sanitized,
          });
        }
      } catch (aiErr) {
        console.warn("Live AI generation failed, falling back to demo generator:", aiErr);
      }
    }

    // Deterministic smart fallback
    const questions: Question[] = Array.from({ length: count }, (_, idx) => {
      const qType = activeTypes[idx % activeTypes.length];
      return buildFallbackQuestion(qType, idx, subject, topic, sourceText);
    });

    return NextResponse.json({
      mode: "demo",
      provider: "demo-generator",
      title: `Đề ${subject} (${grade}) – ${topic}`,
      description: `Bộ đề ${count} câu hỏi về "${topic}" (${
        difficulty === "advanced"
          ? "Nâng cao"
          : difficulty === "basic"
          ? "Cơ bản"
          : "Chuẩn hóa"
      }), tạo ở chế độ Demo không cần API key.`,
      questions,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Không thể xử lý yêu cầu tạo đề.",
      },
      { status: 400 }
    );
  }
}
