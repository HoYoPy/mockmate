"use client";

import type { ChatMessage } from "@/lib/interview/types";

interface MessageBubbleProps {
  message: ChatMessage;
  loading: boolean;
  onSpeak: (text: string) => void;
}

// 单条消息气泡：区分用户/面试官，并支持时间戳和语音朗读。
export default function MessageBubble({
  message,
  loading,
  onSpeak
}: MessageBubbleProps) {
  const isUser = message.role === "user";

  return (
    <div
      className={`flex items-start gap-2 ${
        isUser ? "justify-end" : "justify-start"
      }`}
    >
      {!isUser && message.content && (
        <button
          type="button"
          onClick={() => onSpeak(message.content)}
          title="朗读"
          className="mt-1 shrink-0 rounded-md border border-slate-200 p-1.5 text-xs text-slate-500 transition hover:bg-slate-50"
        >
          朗读
        </button>
      )}
      <div
        className={`max-w-[80%] rounded-xl px-4 py-2.5 text-sm leading-relaxed ${
          isUser ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-800"
        }`}
      >
        <div className="whitespace-pre-wrap">
          {message.content || (loading ? "正在思考…" : "")}
        </div>
        {message.time && (
          <div
            className={`mt-1 text-[11px] ${
              isUser ? "text-blue-100" : "text-slate-400"
            }`}
          >
            {message.time}
          </div>
        )}
      </div>
    </div>
  );
}
