"use client";

import { format } from "date-fns";
import { User, Bot, Zap } from "lucide-react";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  cached?: boolean;
}

interface MessageBubbleProps {
  message: Message;
}

export function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === "user";

  return (
    <div
      className={`flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}
    >
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
          isUser
            ? "bg-neon-cyan/10 text-neon-cyan"
            : "bg-charcoal text-muted-steel"
        }`}
      >
        {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
      </div>
      <div
        className={`max-w-[75%] rounded-xl px-4 py-2.5 ${
          isUser
            ? "bg-neon-cyan/10 text-off-white"
            : "bg-charcoal text-off-white"
        }`}
      >
        <p className="text-sm leading-relaxed">{message.content}</p>
        <div className="mt-1 flex items-center justify-end gap-1.5">
          {message.cached && (
            <span className="inline-flex items-center gap-0.5 text-[10px] text-neon-cyan">
              <Zap className="h-2.5 w-2.5" />
              Cached
            </span>
          )}
          <span className="text-[10px] text-muted-steel">
            {format(new Date(message.timestamp), "HH:mm")}
          </span>
        </div>
      </div>
    </div>
  );
}
