"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { MessageBubble } from "./message-bubble";
import { ChatInput } from "./chat-input";
import { chatWithAgent } from "@/app/chat/actions";
import { Bot, Sparkles, Zap } from "lucide-react";
import { toast } from "sonner";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  cached?: boolean;
}

const WELCOME_MESSAGE: Message = {
  id: "welcome",
  role: "assistant",
  content:
    "Hello! I'm your AI Travel Agent. I can help you search for flights, compare prices, manage your bookings, and answer any travel-related questions. How can I assist you today?",
  timestamp: new Date(),
};

function generateSessionId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function ChatInterface() {
  const [messages, setMessages] = useState<Message[]>([WELCOME_MESSAGE]);
  const [isTyping, setIsTyping] = useState(false);
  const [sessionId] = useState(generateSessionId);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  const handleSend = useCallback(
    async (content: string) => {
      const userMessage: Message = {
        id: Date.now().toString(),
        role: "user",
        content,
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, userMessage]);
      setIsTyping(true);

      try {
        const result = await chatWithAgent({ sessionId, userMessage: content });

        const assistantMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content: result.response,
          timestamp: new Date(),
          cached: result.cached,
        };

        setMessages((prev) => [...prev, assistantMessage]);

        if (result.cached) {
          toast.success("Returned from cache instantly", {
            description: `Similarity: ${((result.similarity ?? 0) * 100).toFixed(1)}%`,
            icon: <Zap className="h-4 w-4" />,
          });
        }
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Failed to get a response from the AI agent.";

        toast.error(message);

        const errorMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content:
            "I'm sorry, I encountered an issue processing your request. Please make sure you're signed in and try again.",
          timestamp: new Date(),
        };

        setMessages((prev) => [...prev, errorMessage]);
      } finally {
        setIsTyping(false);
      }
    },
    [sessionId]
  );

  return (
    <div className="flex flex-1 flex-col overflow-hidden rounded-xl border border-cyan-500/10 bg-surface">
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}
        {isTyping && (
          <div className="flex items-center gap-2 text-muted-steel">
            <Bot className="h-4 w-4 text-neon-cyan" />
            <Sparkles className="h-3 w-3 animate-pulse text-neon-cyan" />
            <span className="text-sm">Agent is thinking...</span>
          </div>
        )}
      </div>
      <div className="border-t border-cyan-500/10 p-4">
        <ChatInput onSend={handleSend} disabled={isTyping} />
      </div>
    </div>
  );
}
