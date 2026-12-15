"use client";

import React, { useState } from "react";
import { Question, QUESTION_TYPE_META } from "@/types/exam";
import { getAISettings } from "@/lib/storage";
import { Bot, Loader2, Send, Sparkles, X } from "lucide-react";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface AITutorDrawerProps {
  question: Question | null;
  onClose: () => void;
}

const QUICK_PROMPTS = [
  "Gợi ý hướng tư duy cho câu này",
  "Tôi hay nhầm ở bước nào?",
  "Giải thích khái niệm chính trong đề",
];

export function AITutorDrawer({ question, onClose }: AITutorDrawerProps) {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Chào bạn! Tôi là Gia sư AI theo phương pháp Socratic. Tôi sẽ gợi ý từng bước để bạn tự tìm ra đáp án thay vì giải hộ. Bạn đang vướng ở ý nào?",
    },
  ]);

  if (!question) return null;

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const nextMessages: ChatMessage[] = [
      ...messages,
      { role: "user", content: trimmed },
    ];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);

    try {
      const settings = getAISettings();
      const res = await fetch("/api/ai/tutor", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-ai-provider": settings.provider,
          ...(settings.apiKey ? { "x-ai-key": settings.apiKey } : {}),
        },
        body: JSON.stringify({
          question,
          message: trimmed,
        }),
      });
      const data = await res.json();
      setMessages([
        ...nextMessages,
        {
          role: "assistant",
          content:
            data.reply ||
            data.error ||
            "Hiện chưa nhận được phản hồi, bạn hãy thử lại nhé.",
        },
      ]);
    } catch {
      setMessages([
        ...nextMessages,
        {
          role: "assistant",
          content: "Không thể kết nối máy chủ Gia sư AI. Vui lòng thử lại.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const meta = QUESTION_TYPE_META[question.type];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white">
              <Bot className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Gia sư AI 24/7</h3>
              <p className="text-xs text-slate-500">Gợi ý tư duy · Không lộ đáp án</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng Gia sư AI"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-slate-100 bg-slate-50 px-5 py-3 text-xs text-slate-600">
          <span className="font-semibold text-blue-700">{meta.label}: </span>
          <span className="line-clamp-2">{question.prompt}</span>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex ${
                m.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  m.role === "user"
                    ? "bg-blue-600 text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-800"
                }`}
              >
                {m.content}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
              Gia sư AI đang phân tích câu hỏi...
            </div>
          )}
        </div>

        <div className="border-t border-slate-200 p-4 space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp}
                type="button"
                onClick={() => sendMessage(qp)}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 hover:border-blue-300 hover:bg-blue-50"
              >
                <Sparkles className="h-3 w-3 text-blue-600" />
                {qp}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Hỏi bước bạn đang phân vân..."
              className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
