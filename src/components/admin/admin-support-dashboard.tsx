"use client";

import { useMemo, useState } from "react";
import { Inbox } from "lucide-react";
import { AdminTicketCard } from "@/components/admin/admin-ticket-card";
import {
  TICKET_STATUSES,
  statusMeta,
  type SupportTicket,
  type TicketStatus,
} from "@/lib/tickets";

type Filter = "all" | TicketStatus;

export function AdminSupportDashboard({
  tickets,
}: {
  tickets: SupportTicket[];
}) {
  const [filter, setFilter] = useState<Filter>("all");

  const counts = useMemo(() => {
    const base: Record<Filter, number> = {
      all: tickets.length,
      open: 0,
      in_progress: 0,
      resolved: 0,
      closed: 0,
    };
    for (const t of tickets) {
      if ((TICKET_STATUSES as readonly string[]).includes(t.status)) {
        base[t.status as TicketStatus] += 1;
      }
    }
    return base;
  }, [tickets]);

  const visible = useMemo(
    () =>
      filter === "all"
        ? tickets
        : tickets.filter((t) => t.status === filter),
    [tickets, filter]
  );

  const filters: Filter[] = ["all", ...TICKET_STATUSES];

  return (
    <div className="space-y-6">
      {/* Filter / summary chips */}
      <div className="flex flex-wrap gap-2">
        {filters.map((value) => {
          const active = filter === value;
          const label = value === "all" ? "All" : statusMeta(value).label;
          return (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${
                active
                  ? "border-cyan-500/40 bg-cyan-500/10 text-neon-cyan"
                  : "border-cyan-500/10 bg-surface text-muted-steel hover:border-cyan-500/20 hover:text-off-white"
              }`}
            >
              {label}
              <span
                className={`rounded-full px-1.5 text-xs ${
                  active
                    ? "bg-neon-cyan/20 text-neon-cyan"
                    : "bg-charcoal text-muted-steel"
                }`}
              >
                {counts[value]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Ticket list */}
      {visible.length === 0 ? (
        <div className="rounded-xl border border-cyan-500/10 bg-surface p-12 text-center">
          <Inbox className="mx-auto mb-3 h-8 w-8 text-muted-steel/50" />
          <p className="text-muted-steel">
            {tickets.length === 0
              ? "No support tickets yet."
              : "No tickets match this filter."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((ticket) => (
            <AdminTicketCard key={ticket.id} ticket={ticket} />
          ))}
        </div>
      )}
    </div>
  );
}
