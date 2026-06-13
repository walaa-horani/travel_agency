"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { syncTicketToRedis } from "@/lib/redis/sync";

export async function getUserTickets() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const { data, error } = await supabase
    .from("support_tickets")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

export async function createTicket({
  subject,
  message,
  priority = "medium",
}: {
  subject: string;
  message: string;
  priority?: string;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("You must be signed in to create a ticket");
  }

  const { data: ticket, error } = await supabase
    .from("support_tickets")
    .insert({
      user_id: user.id,
      subject,
      message,
      priority,
    })
    .select()
    .single();

  if (error) {
    throw new Error(error.message);
  }

  // Index into Redis so the AI agent's hybrid search sees it immediately
  if (ticket) {
    await syncTicketToRedis(ticket);
  }

  revalidatePath("/support");
}
