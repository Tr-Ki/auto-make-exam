import { NextRequest, NextResponse } from "next/server";
import {
  callLLMText,
  extractJsonObject,
  resolveAIConfig,
} from "@/lib/ai-provider";
import { heuristicRubricGrade } from "@/lib/grader";
import { Question, QuestionGradeResult, StudentAnswer } from "@/types/exam";

interface GradeRequest {
  question: Question;
  answer?: StudentAnswer;
}

export async function POST(req: NextRequest) {
  try {
    const { question, answer } = (await req.json()) as GradeRequest;
    if (!question) {
      return NextResponse.json({ error: "Thiếu dữ liệu câu hỏi." }, { status: 400 });
    }

    const aiConfig = resolveAIConfig(req.headers);
    const text = (answer?.textValue || "").trim();

    if (aiConfig && text.length > 0) {
      try {
        const rubric = question.rubric || [
          {
            id: "r1",
            name: "Nội dung & Trọng tâm",
            description: "Trả lời đúng yêu cầu đề bài.",
            maxPoints: question.points,
          },
        ];

        const systemPrompt = `Bạn là giám khảo chấm bài theo Scoring Rubric chuẩn.
Trả về JSON object chính xác:
{
  "score": number,
  "feedback": "nhận xét tổng quan bằng tiếng Việt (2-3 câu)",
  "rubricBreakdown": [
    { "criterionName": "string", "score": number, "maxPoints": number, "comment": "string" }
  ]
}`;

        const userPrompt = `Câu hỏi (${question.type}, tối đa ${question.points} điểm):
${question.prompt}

Barem điểm:
${JSON.stringify(rubric, null, 2)}

Bài làm của học sinh:
${text}`;

        const raw = await callLLMText(aiConfig, systemPrompt, userPrompt, true);
        const parsed = extractJsonObject<{
          score: number;
          feedback: string;
          rubricBreakdown?: QuestionGradeResult["rubricBreakdown"];
        }>(raw);

        const maxPoints = question.points || 2;
        const safeScore = Math.max(0, Math.min(maxPoints, Number(parsed.score) || 0));

        const result: QuestionGradeResult = {
          questionId: question.id,
          type: question.type,
          score: Number(safeScore.toFixed(2)),
          maxPoints,
          isCorrect: safeScore >= maxPoints * 0.75,
          isPartial: safeScore > 0 && safeScore < maxPoints * 0.75,
          gradedBy: "ai-live",
          feedback: parsed.feedback || "Đã chấm theo Scoring Rubric.",
          rubricBreakdown: parsed.rubricBreakdown,
        };

        return NextResponse.json({ result });
      } catch (err) {
        console.warn("Live AI grading failed, using heuristic rubric grader:", err);
      }
    }

    const fallbackResult = heuristicRubricGrade(question, answer);
    return NextResponse.json({ result: fallbackResult });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi chấm điểm AI." },
      { status: 400 }
    );
  }
}
