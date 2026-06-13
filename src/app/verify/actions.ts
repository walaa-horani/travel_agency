"use server";

import { createClient } from "@/lib/supabase/server";

export async function verifyTicket(ticketId: string) {
  const supabase = await createClient();

  // Try to fetch the ticket first to check its status
  const { data: ticket, error: fetchError } = await supabase
    .from("tickets")
    .select("*, booking:bookings(flight:flights(*))")
    .eq("id", ticketId)
    .single();

  if (fetchError || !ticket) {
    return { success: false, message: "Ticket not found or invalid QR code." };
  }

  if (ticket.status !== "active" && ticket.status !== "valid") {
    return {
      success: false,
      message: `Ticket verification failed. Status is already '${ticket.status}'.`,
      ticket,
    };
  }

  // Check if flight is within 24 hours
  const flight = ticket.booking?.flight;
  if (flight) {
    const departureTime = new Date(flight.departure_time).getTime();
    const now = Date.now();
    const hoursUntilFlight = (departureTime - now) / (1000 * 60 * 60);

    if (hoursUntilFlight > 24) {
      return {
        success: false,
        message: `Too early to verify. Check-in and verification open 24 hours before departure (currently ${Math.ceil(hoursUntilFlight)} hours away).`,
        ticket,
      };
    }
  }

  // Update the ticket to 'boarded' using a security definer RPC function to bypass RLS
  const { error: updateError } = await supabase.rpc('verify_ticket_status', { p_ticket_id: ticketId });

  if (updateError) {
    return {
      success: false,
      message: `Failed to update ticket status: ${updateError.message}. Make sure you added the 'verify_ticket_status' SQL function.`,
      ticket,
    };
  }

  // Fetch the ticket again to get the updated status
  const { data: updatedTicket } = await supabase
    .from("tickets")
    .select("*, booking:bookings(flight:flights(*))")
    .eq("id", ticketId)
    .single();

  return {
    success: true,
    message: "Ticket successfully verified and boarded!",
    ticket: updatedTicket,
  };
}
