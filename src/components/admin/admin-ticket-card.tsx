"use client";

import { useTransition } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import { MessageSquare, Clock, RefreshCw, User, Loader2 } from "lucide-react";
import { updateTicketStatus } from "@/app/admin/support/actions";
import {
  TICKET_STATUSES,
  statusMeta,
  priorityMeta,
  isTicketStatus,
  type SupportTicket,
  type TicketStatus,
} from "@/lib/tickets";

export function AdminTicketCard({ ticket }: { ticket: SupportTicket }) {
  const [isPending, startTransition] = useTransition();

  const status = statusMeta(ticket.status);
  const priority = priorityMeta(ticket.priority);

  function handleChange(event: React.ChangeEvent<HTMLSelectElement>) {
    const next = event.target.value;
    if (!isTicketStatus(next) || next === ticket.status) return;

    startTransition(async () => {
      try {
        await updateTicketStatus(ticket.id, next as TicketStatus);
        toast.success(`Ticket marked “${statusMeta(next).label}”`);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Failed to update ticket";
        toast.error(message);
      }
    });
  }

  return (
    <div className="rounded-xl border border-cyan-500/10 bg-surface p-5 transition-colors hover:border-cyan-500/20">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 shrink-0 text-neon-cyan" />
            <h3 className="truncate font-semibold text-off-white">
              {ticket.subject}
            </h3>
          </div>
          <p className="text-sm text-muted-steel line-clamp-3 whitespace-pre-wrap">
            {ticket.message}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-steel">
            <span className="inline-flex items-center gap-1">
              <User className="h-3 w-3" />
              {ticket.user_id.slice(0, 8)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {format(new Date(ticket.created_at), "MMM d, yyyy HH:mm")}
            </span>
            {ticket.updated_at && ticket.updated_at !== ticket.created_at && (
              <span className="inline-flex items-center gap-1">
                <RefreshCw className="h-3 w-3" />
                Updated {format(new Date(ticket.updated_at), "MMM d, HH:mm")}
              </span>
            )}
            <span className="font-mono opacity-60">#{ticket.id.slice(0, 8)}</span>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex h-5 items-center rounded-full border px-2 text-xs font-medium ${priority.badgeClass}`}
            >
              {priority.label}
            </span>
            <span
              className={`inline-flex h-5 items-center gap-1.5 rounded-full border px-2 text-xs font-medium ${status.badgeClass}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${status.dotClass}`} />
              {status.label}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isPending && (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-neon-cyan" />
            )}
            <label className="sr-only" htmlFor={`status-${ticket.id}`}>
              Change ticket status
            </label>
            <select
              id={`status-${ticket.id}`}
              value={isTicketStatus(ticket.status) ? ticket.status : ""}
              onChange={handleChange}
              disabled={isPending}
              className="h-8 rounded-md border border-cyan-500/20 bg-canvas-black px-2 text-sm text-off-white shadow-sm transition-colors focus:border-cyan-500/40 focus:outline-none focus:ring-1 focus:ring-cyan-500/20 disabled:opacity-50"
            >
              {!isTicketStatus(ticket.status) && (
                <option value="" disabled>
                  {ticket.status || "Set status"}
                </option>
              )}
              {TICKET_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {statusMeta(value).label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}
