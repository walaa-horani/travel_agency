"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { syncFlightToRedis } from "@/lib/redis/sync";

export async function getUserBookings() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const { data, error } = await supabase
    .from("bookings")
    .select(`
      *,
      flights (*)
    `)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

export async function createBooking({
  flightId,
  passengerCount = 1,
}: {
  flightId: string;
  passengerCount?: number;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("You must be signed in to book a flight");
  }

  // Get flight details to calculate total price
  const { data: flight, error: flightError } = await supabase
    .from("flights")
    .select("*")
    .eq("id", flightId)
    .single();

  if (flightError || !flight) {
    throw new Error("Flight not found");
  }

  if (flight.seats_available < passengerCount) {
    throw new Error("Not enough seats available");
  }

  // Create booking in "payment_pending" status
  // Note: we can put "payment_pending" in the status column.
  const { data: bookingData, error: bookingError } = await supabase.from("bookings").insert({
    user_id: user.id,
    flight_id: flightId,
    total_price: flight.price * passengerCount,
    passenger_count: passengerCount,
    status: "payment_pending",
  }).select("id").single();

  if (bookingError) {
    throw new Error(bookingError.message);
  }

  // Create PayTabs Payment Session
  const profileId = process.env.PAYTABS_PROFILE_ID;
  const serverKey = process.env.PAYTABS_SERVER_KEY;
  const region = process.env.PAYTABS_ENDPOINT_REGION || "GLOBAL";
  // Must be a currency enabled on the merchant profile (dashboard → Profile →
  // Available Payment Methods), otherwise PayTabs rejects with code 206.
  const currency = process.env.PAYTABS_CURRENCY || "USD";
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  // Server keys are region-bound: requests must go to the endpoint of the
  // region the merchant account was created in, or auth fails (PMNT01xx).
  const paytabsHosts: Record<string, string> = {
    ARE: "secure.paytabs.com",
    SAU: "secure.paytabs.sa",
    JOR: "secure-jordan.paytabs.com",
    EGY: "secure-egypt.paytabs.com",
    OMN: "secure-oman.paytabs.com",
    IRQ: "secure-iraq.paytabs.com",
    KWT: "secure-kuwait.paytabs.com",
    QAT: "secure-doha.paytabs.com",
    MAR: "secure-morocco.paytabs.com",
    TUR: "secure-turkiye.paytabs.com",
    GLOBAL: "secure-global.paytabs.com",
  };
  const paytabsEndpoint = `https://${paytabsHosts[region] ?? paytabsHosts.GLOBAL}/payment/request`;

  try {
    const response = await fetch(paytabsEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "authorization": serverKey || "",
      },
      body: JSON.stringify({
        profile_id: profileId,
        tran_type: "sale",
        tran_class: "ecom",
        cart_id: bookingData.id,
        cart_description: `Flight ${flight.flight_number} - ${flight.origin} to ${flight.destination}`,
        cart_currency: currency,
        cart_amount: flight.price * passengerCount,
        callback: `${appUrl}/api/webhooks/paytabs`,
        return: `${appUrl}/bookings?success=true`,
        hide_shipping: true,
      }),
    });

    const result = await response.json();

    if (!response.ok || !result.redirect_url) {
      console.error("PayTabs Error:", result);
      throw new Error(result.message || "Failed to generate payment link");
    }

    return { redirectUrl: result.redirect_url };
  } catch (error) {
    console.error("Payment session error:", error);
    if (error instanceof Error && !error.message.includes("fetch failed")) {
      throw error;
    }
    throw new Error("Payment gateway is currently unavailable.");
  }
}

export async function cancelBooking(bookingId: string) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("You must be signed in");
  }

  // Get booking details
  const { data: booking, error: bookingError } = await supabase
    .from("bookings")
    .select("*, flights(id, seats_available)")
    .eq("id", bookingId)
    .eq("user_id", user.id)
    .single();

  if (bookingError || !booking) {
    throw new Error("Booking not found");
  }

  // Update booking status
  const { error: updateError } = await supabase
    .from("bookings")
    .update({ status: "cancelled" })
    .eq("id", bookingId);

  if (updateError) {
    throw new Error(updateError.message);
  }

  // Restore seats
  const { error: seatError } = await supabase
    .from("flights")
    .update({
      seats_available:
        booking.flights.seats_available + booking.passenger_count,
    })
    .eq("id", booking.flight_id);

  if (seatError) {
    throw new Error(seatError.message);
  }

  // Re-index the flight so Redis reflects the restored seat count
  const { data: updatedFlight } = await supabase
    .from("flights")
    .select("*")
    .eq("id", booking.flight_id)
    .single();

  if (updatedFlight) {
    await syncFlightToRedis(updatedFlight);
  }

  revalidatePath("/bookings");
  revalidatePath("/flights");
}
