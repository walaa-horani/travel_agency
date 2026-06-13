"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { assertAdmin } from "@/lib/auth/admin";
import { syncTicketStatusToRedis } from "@/lib/redis/sync";
import {
  isTicketStatus,
  type SupportTicket,
  type TicketStatus,
} from "@/lib/tickets";

/**
 * Returns every support ticket, newest first.
 *
 * Authorization is enforced twice: `assertAdmin()` here (fail fast with a clear
 * error) and Supabase RLS via `public.is_admin()` (the database itself refuses
 * to return other users' rows to a non-admin session). The query relies on the
 * "Admins can view all tickets" policy from supabase/admin.sql.
 */
export async function getAllTickets(): Promise<SupportTicket[]> {
  await assertAdmin();

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("support_tickets")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to load support tickets: ${error.message}`);
  }

  return (data ?? []) as SupportTicket[];
}

/**
 * Updates a ticket's status and keeps the Redis vector index in sync so the
 * chat AI agent sees the new status immediately.
 *
 * The Supabase UPDATE is allowed by the "Admins can update all tickets" RLS
 * policy. `.select().single()` returns the freshly written row, which is then
 * pushed to Redis. If the row doesn't exist (or RLS hides it), `.single()`
 * errors and we throw — no silent fallback.
 */
export async function updateTicketStatus(
  ticketId: string,
  status: TicketStatus
): Promise<SupportTicket> {
  await assertAdmin();

  if (!ticketId) {
    throw new Error("A ticket id is required.");
  }
  if (!isTicketStatus(status)) {
    throw new Error(`Invalid ticket status: ${status}`);
  }

  const supabase = await createClient();
  const { data: ticket, error } = await supabase
    .from("support_tickets")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", ticketId)
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to update ticket status: ${error.message}`);
  }
  if (!ticket) {
    throw new Error("Ticket not found.");
  }

  const updated = ticket as SupportTicket;

  // Keep the AI agent's hybrid-search view consistent with Supabase. Redis is
  // a secondary store, so a sync failure is logged inside the helper and must
  // not roll back the successful Supabase write.
  await syncTicketStatusToRedis(updated);

  // Refresh the admin dashboard and the user's own ticket list.
  revalidatePath("/admin/support");
  revalidatePath("/support");

  return updated;
}
