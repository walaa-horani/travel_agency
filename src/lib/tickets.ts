/**
 * Shared, framework-agnostic types and presentation metadata for support
 * tickets. Imported by both server actions and client components, so this file
 * must stay free of "use server"/"use client" directives and server-only deps.
 */

export const TICKET_STATUSES = [
  "open",
  "in_progress",
  "resolved",
  "closed",
] as const;

export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const TICKET_PRIORITIES = ["low", "medium", "high"] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

/** Row shape of `public.support_tickets`. */
export interface SupportTicket {
  id: string;
  user_id: string;
  subject: string;
  message: string;
  status: string;
  priority: string;
  created_at: string;
  updated_at: string;
}

export function isTicketStatus(value: string): value is TicketStatus {
  return (TICKET_STATUSES as readonly string[]).includes(value);
}

/** Statuses an admin is allowed to move a ticket to. */
export const ASSIGNABLE_STATUSES: readonly TicketStatus[] = TICKET_STATUSES;

/** Statuses that count as "needs attention" for dashboard stats. */
export const ACTIVE_STATUSES: readonly TicketStatus[] = ["open", "in_progress"];

interface StatusMeta {
  label: string;
  /** Tailwind classes for the status badge. */
  badgeClass: string;
  /** Tailwind classes for the small status dot. */
  dotClass: string;
}

const STATUS_META: Record<TicketStatus, StatusMeta> = {
  open: {
    label: "Open",
    badgeClass: "border-cyan-500/20 bg-cyan-500/10 text-neon-cyan",
    dotClass: "bg-neon-cyan",
  },
  in_progress: {
    label: "In Progress",
    badgeClass: "border-yellow-500/20 bg-yellow-500/10 text-yellow-400",
    dotClass: "bg-yellow-400",
  },
  resolved: {
    label: "Resolved",
    badgeClass: "border-green-500/20 bg-green-500/10 text-green-400",
    dotClass: "bg-green-400",
  },
  closed: {
    label: "Closed",
    badgeClass: "border-muted-steel/20 bg-muted-steel/10 text-muted-steel",
    dotClass: "bg-muted-steel",
  },
};

const FALLBACK_STATUS_META: StatusMeta = {
  label: "Unknown",
  badgeClass: "border-muted-steel/20 bg-muted-steel/10 text-muted-steel",
  dotClass: "bg-muted-steel",
};

/** Safe lookup that never throws on unexpected DB values. */
export function statusMeta(status: string): StatusMeta {
  return isTicketStatus(status) ? STATUS_META[status] : FALLBACK_STATUS_META;
}

interface PriorityMeta {
  label: string;
  badgeClass: string;
}

const PRIORITY_META: Record<TicketPriority, PriorityMeta> = {
  high: { label: "High", badgeClass: "border-red-500/20 text-red-400" },
  medium: { label: "Medium", badgeClass: "border-yellow-500/20 text-yellow-400" },
  low: { label: "Low", badgeClass: "border-green-500/20 text-green-400" },
};

const FALLBACK_PRIORITY_META: PriorityMeta = {
  label: "Normal",
  badgeClass: "border-muted-steel/20 text-muted-steel",
};

export function priorityMeta(priority: string): PriorityMeta {
  return (PRIORITY_META as Record<string, PriorityMeta>)[priority] ?? FALLBACK_PRIORITY_META;
}
