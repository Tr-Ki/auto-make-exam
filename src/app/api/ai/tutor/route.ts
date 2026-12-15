import { NextRequest, NextResponse } from "next/server";
import { callLLMText, resolveAIConfig } from "@/lib/ai-provider";
import { Question, QUESTION_TYPE_META } from "@/types/exam";

interface TutorRequest {
  question: Question;
  message: string;
  studentAttemptSummary?: string;
}

function buildSocraticDemoReply(question: Question, userMessage: string): string {
  const meta = QUESTION_TYPE_META[question.type];
  const lower = userMessage.toLowerCase();

  if (lower.includes("đáp án") || lower.includes("answer")) {
    return `Gia sư AI sẽ không đưa thẳng đáp án để bạn tự rèn tư duy nhé! Với dạng **${meta.label}**, bạn hãy đọc kỹ lại từ khóa chính trong câu hỏi: "${question.prompt.slice(
      0,
      90
    )}..." và thử loại trừ những ý mâu thuẫn trước.`;
  }

  switch (question.type) {
    case "true_false_multi":
      return "Gợi ý từng bước: Hãy tách câu hỏi thành 4 mệnh đề độc lập. Với mỗi mệnh đề, kiểm tra xem điều kiện biên hoặc phép tính có luôn đúng trong mọi trường hợp không — chỉ cần 1 phản ví dụ là mệnh đề đó Sai.";
    case "true_false_ng":
      return "Mẹo phân biệt FALSE và NOT GIVEN: Nếu đoạn văn nói *ngược lại* với nhận định thì là FALSE; nếu đoạn văn *không hề nhắc tới* chi tiết đó (dù ngoài đời bạn biết nó đúng hay sai) thì là NOT GIVEN.";
    case "numerical":
    case "fill_blank":
      return "Gợi ý: Hãy kiểm tra kỹ đơn vị đo và đổi tất cả dữ kiện về cùng hệ đơn vị trước khi tính. Thử ước lượng khoảng giá trị hợp lý trước khi nhập kết quả cuối.";
    case "essay":
    case "speaking":
      return "Gợi ý cấu trúc 3 bước: (1) Nêu trực tiếp quan điểm / câu trả lời chính ở câu đầu tiên, (2) Đưa ra 1–2 lý do hoặc ví dụ cụ thể, (3) Chốt lại thông điệp ngắn gọn theo đúng các tiêu chí trong Scoring Rubric.";
    default:
      return `Gợi ý tư duy cho dạng **${meta.label}**: Hãy gạch chân dữ kiện quan trọng trong đề bài, đối chiếu từng lựa chọn với giả thiết ban đầu và loại bỏ các phương án chứa từ ngữ tuyệt đối hóa sai lệch.`;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as TutorRequest;
    if (!body.question || !body.message) {
      return NextResponse.json(
        { error: "Thiếu thông tin câu hỏi hoặc nội dung hỏi." },
        { status: 400 }
      );
    }

    const aiConfig = resolveAIConfig(req.headers);

    if (aiConfig) {
      try {
        const systemPrompt = `Bạn là Gia sư AI theo phương pháp Socratic (người học là trung tâm).
QUY TẮC BẮT BUỘC:
1. KHÔNG BAO GIỜ nói thẳng đáp án đúng hay chọn hộ đáp án.
2. Chỉ gợi ý phương pháp tư duy, nhắc lại khái niệm liên quan hoặc đặt câu hỏi dẫn dắt ngắn gọn (tối đa 4-5 câu) bằng tiếng Việt dễ hiểu.`;

        const userPrompt = `Câu hỏi học sinh đang làm (dạng ${body.question.type}):
${body.question.prompt}
${body.question.passage ? `\nNgữ liệu: ${body.question.passage}` : ""}
${
  body.studentAttemptSummary
    ? `\nTrạng thái bài làm hiện tại của học sinh: ${body.studentAttemptSummary}`
    : ""
}

Học sinh hỏi: "${body.message}"`;

        const reply = await callLLMText(aiConfig, systemPrompt, userPrompt, false);
        return NextResponse.json({
          mode: "live",
          reply,
        });
      } catch (err) {
        console.warn("Live AI tutor failed, using Socratic demo fallback:", err);
      }
    }

    return NextResponse.json({
      mode: "demo",
      reply: buildSocraticDemoReply(body.question, body.message),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi kết nối Gia sư AI." },
      { status: 400 }
    );
  }
}
