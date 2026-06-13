import { createClient } from "@/lib/supabase/server";
import { TicketCard } from "@/components/tickets/ticket-card";
import { Ticket } from "lucide-react";
import { redirect } from "next/navigation";

export const metadata = {
  title: "My Tickets | AeroMind",
  description: "View and manage your e-tickets and boarding passes.",
};

export default async function TicketsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  // Get user profile for the name
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", user.id)
    .single();

  const userName = profile?.full_name || user.email || "Passenger";

  // Fetch tickets with booking and flight details
  const { data: tickets, error } = await supabase
    .from("tickets")
    .select(`
      id,
      ticket_number,
      status,
      seat_number,
      created_at,
      booking:bookings (
        passenger_count,
        flight:flights (
          airline,
          flight_number,
          origin,
          destination,
          departure_time
        )
      )
    `)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching tickets:", error);
  }

  const validTickets = tickets?.filter(t => t.booking && t.booking.flight) || [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 min-h-screen">
      <div className="mb-10 space-y-2">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-neon-cyan/10 rounded-lg">
            <Ticket className="h-6 w-6 text-neon-cyan" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-off-white">
            My E-Tickets
          </h1>
        </div>
        <p className="text-muted-steel max-w-2xl text-lg">
          Access your digital boarding passes and ticket information below. Scan the QR code at the gate.
        </p>
      </div>

      {validTickets.length === 0 ? (
        <div className="text-center py-20 bg-deep-navy/50 rounded-2xl border border-muted-steel/20">
          <Ticket className="h-12 w-12 text-muted-steel mx-auto mb-4 opacity-50" />
          <h3 className="text-xl font-medium text-off-white mb-2">No tickets found</h3>
          <p className="text-muted-steel">You don't have any active e-tickets right now.</p>
        </div>
      ) : (
        <div className="space-y-8">
          {validTickets.map((ticket: any) => (
            <TicketCard key={ticket.id} ticket={ticket} userName={userName} />
          ))}
        </div>
      )}
    </div>
  );
}
