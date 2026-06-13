"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Send } from "lucide-react";

interface ChatInputProps {
  onSend: (message: string) => void;
  disabled?: boolean;
}

export function ChatInput({ onSend, disabled }: ChatInputProps) {
  const [message, setMessage] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim() || disabled) return;

    onSend(message.trim());
    setMessage("");
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex gap-2">
      <Textarea
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Ask me about flights, destinations, or your bookings..."
        disabled={disabled}
        rows={1}
        className="min-h-[44px] resize-none border-cyan-500/10 bg-canvas-black text-off-white placeholder:text-muted-steel focus:border-cyan-500/30 focus:ring-cyan-500/20"
      />
      <Button
        type="submit"
        disabled={disabled || !message.trim()}
        className="bg-neon-cyan text-canvas-black hover:bg-neon-cyan/90 active:translate-y-[1px] shrink-0"
      >
        <Send className="h-4 w-4" />
      </Button>
    </form>
  );
}
