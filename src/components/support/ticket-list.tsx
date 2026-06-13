import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { MessageSquare, Clock } from "lucide-react";

interface Ticket {
  id: string;
  subject: string;
  message: string;
  status: string;
  priority: string;
  created_at: string;
}

interface TicketListProps {
  tickets: Ticket[];
}

export function TicketList({ tickets }: TicketListProps) {
  if (tickets.length === 0) {
    return (
      <div className="rounded-xl border border-cyan-500/10 bg-surface p-12 text-center">
        <p className="text-muted-steel">No support tickets yet.</p>
        <p className="mt-1 text-sm text-muted-steel/70">
          Create a ticket if you need assistance.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {tickets.map((ticket) => (
        <div
          key={ticket.id}
          className="rounded-xl border border-cyan-500/10 bg-surface p-5 transition-colors hover:border-cyan-500/20"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-neon-cyan" />
                <h3 className="font-semibold text-off-white">
                  {ticket.subject}
                </h3>
              </div>
              <p className="text-sm text-muted-steel line-clamp-2">
                {ticket.message}
              </p>
              <div className="flex items-center gap-3 text-xs text-muted-steel">
                <div className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {format(new Date(ticket.created_at), "MMM d, yyyy HH:mm")}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge
                variant="outline"
                className={`font-mono ${
                  ticket.priority === "high"
                    ? "border-red-500/20 text-red-400"
                    : ticket.priority === "medium"
                    ? "border-yellow-500/20 text-yellow-400"
                    : "border-green-500/20 text-green-400"
                }`}
              >
                {ticket.priority}
              </Badge>
              <Badge
                variant="outline"
                className={`${
                  ticket.status === "open"
                    ? "border-cyan-500/20 bg-cyan-500/10 text-neon-cyan"
                    : "border-muted-steel/20 bg-muted-steel/10 text-muted-steel"
                }`}
              >
                {ticket.status}
              </Badge>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
