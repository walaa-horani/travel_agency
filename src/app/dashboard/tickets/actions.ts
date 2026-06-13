"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export async function performCheckIn({
  ticketId,
  passportNumber,
  passportExpiry,
  seatNumber,
  securityCleared,
}: {
  ticketId: string;
  passportNumber: string;
  passportExpiry: string;
  seatNumber: string;
  securityCleared: boolean;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("You must be signed in to perform check-in.");
  }

  // Fetch the ticket and flight info
  const { data: ticket, error: fetchError } = await supabase
    .from("tickets")
    .select("*, booking:bookings(flight:flights(*))")
    .eq("id", ticketId)
    .eq("user_id", user.id)
    .single();

  if (fetchError || !ticket) {
    throw new Error("Ticket not found or unauthorized.");
  }

  if (ticket.status !== "pending") {
    throw new Error(`Ticket is already ${ticket.status}.`);
  }

  // Validate the 24-hour rule
  const flight = ticket.booking?.flight;
  if (!flight) {
    throw new Error("Flight details not found.");
  }

  const departureTime = new Date(flight.departure_time).getTime();
  const now = Date.now();
  const hoursUntilFlight = (departureTime - now) / (1000 * 60 * 60);

  if (hoursUntilFlight > 24) {
    throw new Error(`Online Check-in opens 24 hours before departure (currently ${Math.ceil(hoursUntilFlight)} hours away).`);
  }

  if (!securityCleared) {
    throw new Error("You must clear the security declaration to check in.");
  }

  // Update status to 'active' and save passenger details
  const { error: updateError } = await supabase
    .from("tickets")
    .update({ 
      status: "active", 
      updated_at: new Date().toISOString(),
      passport_number: passportNumber,
      passport_expiry: passportExpiry,
      seat_number: seatNumber,
      security_cleared: securityCleared
    })
    .eq("id", ticketId)
    .eq("user_id", user.id)
    .select("id")
    .single();

  if (updateError) {
    if (updateError.code === "23505") {
      throw new Error("Sorry, this seat was just taken by another passenger. Please select another.");
    }
    throw new Error("Failed to perform check-in. Please try again.");
  }

  revalidatePath("/dashboard/tickets");
  revalidatePath("/bookings");

  return { success: true };
}

export async function getOccupiedSeats(flightId: string) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("tickets")
    .select("seat_number, booking:bookings!inner(flight_id)")
    .eq("bookings.flight_id", flightId)
    .not("seat_number", "is", null);

  if (error) {
    console.error("Error fetching occupied seats:", error);
    return [];
  }

  return data.map((t: any) => t.seat_number).filter(Boolean) as string[];
}
