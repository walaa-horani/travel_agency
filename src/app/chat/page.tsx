import { ChatInterface } from "@/components/chat/chat-interface";
import { MessageSquare, Bot } from "lucide-react";

export default function ChatPage() {
  return (
    <div className="mx-auto flex h-[calc(100dvh-4rem)] max-w-5xl flex-col px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-neon-cyan" />
          <h1 className="text-2xl font-bold tracking-tight text-off-white">
            AI Travel Agent
          </h1>
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-steel">
          <Bot className="h-4 w-4 text-neon-cyan" />
          <span>Online</span>
        </div>
      </div>

      <ChatInterface />
    </div>
  );
}
