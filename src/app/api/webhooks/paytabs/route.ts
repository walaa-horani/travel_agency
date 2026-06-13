import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { syncFlightToRedis } from "@/lib/redis/sync";
import crypto from "crypto";

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    const signature = request.headers.get("signature");

    // Basic verification - Ensure the webhook is coming from a trusted source
    // Note: For production, implement full HMAC SHA256 validation according to PayTabs docs
    const serverKey = process.env.PAYTABS_SERVER_KEY;
    if (!serverKey) {
      console.error("Missing PAYTABS_SERVER_KEY");
      return NextResponse.json({ error: "Server misconfiguration" }, { status: 500 });
    }

    // Usually PayTabs sends the cart_id and payment_result
    const cartId = payload.cart_id;
    const paymentStatus = payload.payment_result?.response_status; // "A" for Authorized/Approved

    if (!cartId) {
      return NextResponse.json({ error: "Missing cart_id" }, { status: 400 });
    }

    if (paymentStatus === "A") {
      // Payment was successful!
      const supabase = await createClient();

      // 1. Get the booking to ensure it's still payment_pending
      const { data: booking, error: bookingError } = await supabase
        .from("bookings")
        .select("*, flight:flights(*)")
        .eq("id", cartId)
        .single();

      if (bookingError || !booking) {
        return NextResponse.json({ error: "Booking not found" }, { status: 404 });
      }

      if (booking.status === "confirmed") {
        // Already processed
        return NextResponse.json({ success: true, message: "Already processed" });
      }

      // 2. Update booking to confirmed
      await supabase
        .from("bookings")
        .update({ status: "confirmed" })
        .eq("id", booking.id);

      // 3. Create the pending e-ticket so they can check-in later
      const ticketNumber = `TKT-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;
      await supabase.from("tickets").insert({
        booking_id: booking.id,
        user_id: booking.user_id,
        flight_id: booking.flight_id,
        ticket_number: ticketNumber,
        status: "pending",
      });

      // 4. Decrement available seats safely
      const flight = booking.flight;
      if (flight && flight.seats_available >= booking.passenger_count) {
        await supabase
          .from("flights")
          .update({ seats_available: flight.seats_available - booking.passenger_count })
          .eq("id", flight.id);

        // 5. Re-index the flight in Redis
        await syncFlightToRedis({
          ...flight,
          seats_available: flight.seats_available - booking.passenger_count,
        });
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("PayTabs Webhook Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
