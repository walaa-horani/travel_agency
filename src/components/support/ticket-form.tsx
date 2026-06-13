"use client";

import { useState } from "react";
import { createTicket } from "@/app/support/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Ticket } from "lucide-react";
import { toast } from "sonner";

export function TicketForm() {
  const [isPending, setIsPending] = useState(false);

  async function handleSubmit(formData: FormData) {
    setIsPending(true);
    try {
      await createTicket({
        subject: formData.get("subject") as string,
        message: formData.get("message") as string,
        priority: formData.get("priority") as string,
      });
      toast.success("Support ticket created successfully");
      // Reset form
      const form = document.getElementById("ticket-form") as HTMLFormElement;
      form?.reset();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to create ticket";
      toast.error(message);
    } finally {
      setIsPending(false);
    }
  }

  return (
    <form id="ticket-form" action={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="subject" className="text-off-white">
          Subject
        </Label>
        <Input
          id="subject"
          name="subject"
          placeholder="Brief description of your issue"
          required
          className="border-cyan-500/10 bg-canvas-black text-off-white placeholder:text-muted-steel focus:border-cyan-500/30 focus:ring-cyan-500/20"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="priority" className="text-off-white">
          Priority
        </Label>
        <select
          id="priority"
          name="priority"
          className="flex h-9 w-full rounded-md border border-cyan-500/10 bg-canvas-black px-3 py-1 text-sm text-off-white shadow-sm transition-colors focus:border-cyan-500/30 focus:outline-none focus:ring-1 focus:ring-cyan-500/20"
        >
          <option value="low">Low</option>
          <option value="medium" selected>
            Medium
          </option>
          <option value="high">High</option>
        </select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="message" className="text-off-white">
          Message
        </Label>
        <Textarea
          id="message"
          name="message"
          placeholder="Describe your issue in detail..."
          required
          rows={4}
          className="border-cyan-500/10 bg-canvas-black text-off-white placeholder:text-muted-steel focus:border-cyan-500/30 focus:ring-cyan-500/20"
        />
      </div>

      <Button
        type="submit"
        disabled={isPending}
        className="bg-neon-cyan text-canvas-black hover:bg-neon-cyan/90 active:translate-y-[1px] font-semibold"
      >
        {isPending ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Creating...
          </>
        ) : (
          <>
            <Ticket className="mr-2 h-4 w-4" />
            Create Ticket
          </>
        )}
      </Button>
    </form>
  );
}
