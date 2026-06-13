/**
 * ============================================================================
 * REDIS SYNC — Automatic indexing hooks
 * ============================================================================
 *
 * Keeps the Redis Vector Search indexes (idx:flights, idx:support_tickets)
 * in sync with Supabase. Server actions call these hooks right after they
 * write to Supabase, so every change is visible in Redis immediately —
 * both to the AI agent's hybrid search and in the Redis Cloud console.
 *
 * Hooks are fire-and-forget from the caller's perspective: a Redis outage
 * must never block a user-facing write to Supabase. Failures are logged.
 */

import {
  indexFlight,
  indexSupportTicket,
  removeFlight,
  removeSupportTicket,
  updateTicketStatusInIndex,
} from "./hybrid-search";

interface FlightRow {
  id: string;
  flight_number: string;
  airline: string;
  origin: string;
  destination: string;
  departure_time: string;
  arrival_time?: string;
  price: number;
  seats_available: number;
  status?: string;
}

interface TicketRow {
  id: string;
  user_id: string;
  subject: string;
  message: string;
  status: string;
  priority: string;
  created_at: string;
}

/**
 * IATA airport code → city name, for the flights in this app. Used to enrich
 * the embedded description so semantic search matches on real city names
 * ("Istanbul", "Dubai"), not just opaque codes ("IST", "DXB"). The stored
 * origin/destination TAG fields stay as codes — only the embedded text changes.
 */
const AIRPORT_CITY: Record<string, string> = {
  JFK: "New York", LAX: "Los Angeles", ATL: "Atlanta", SFO: "San Francisco",
  ORD: "Chicago", MIA: "Miami", LHR: "London", FRA: "Frankfurt", DXB: "Dubai",
  SIN: "Singapore", SYD: "Sydney", CDG: "Paris", AMS: "Amsterdam", NRT: "Tokyo",
  HKG: "Hong Kong", IST: "Istanbul", YYZ: "Toronto",
};

/** Renders an airport as "City (CODE)" when the city is known, else the code. */
function airportLabel(code: string): string {
  const city = AIRPORT_CITY[code?.toUpperCase()];
  return city ? `${city} (${code})` : code;
}

/**
 * Builds the natural-language description embedded for semantic flight search,
 * e.g. "Emirates flight EK015 from Dubai (DXB) to Singapore (SIN), ...".
 */
function flightDescription(flight: FlightRow): string {
  return (
    `${flight.airline} flight ${flight.flight_number} from ${airportLabel(flight.origin)} ` +
    `to ${airportLabel(flight.destination)}, departing ${flight.departure_time}, ` +
    `priced at $${flight.price}, ${flight.seats_available} seats available` +
    (flight.status ? `, status: ${flight.status}` : "")
  );
}

/**
 * Indexes (or re-indexes) a single flight into Redis. Call after any
 * flight insert/update — including seat count changes from bookings.
 */
export async function syncFlightToRedis(flight: FlightRow): Promise<boolean> {
  try {
    await indexFlight({
      id: flight.id,
      flightNumber: flight.flight_number,
      airline: flight.airline,
      origin: flight.origin,
      destination: flight.destination,
      description: flightDescription(flight),
      price: flight.price,
      seatsAvailable: flight.seats_available,
      departureTime: flight.departure_time,
    });
    console.log(`[RedisSync] Indexed flight ${flight.flight_number} (${flight.id})`);
    return true;
  } catch (err) {
    console.error(`[RedisSync] Failed to index flight ${flight.id}:`, err);
    return false;
  }
}

/**
 * Indexes (or re-indexes) a support ticket into Redis. Call after
 * ticket insert/update.
 */
export async function syncTicketToRedis(ticket: TicketRow): Promise<boolean> {
  try {
    await indexSupportTicket({
      id: ticket.id,
      userId: ticket.user_id,
      subject: ticket.subject,
      message: ticket.message,
      status: ticket.status,
      priority: ticket.priority,
      createdAt: ticket.created_at,
    });
    console.log(`[RedisSync] Indexed ticket "${ticket.subject}" (${ticket.id})`);
    return true;
  } catch (err) {
    console.error(`[RedisSync] Failed to index ticket ${ticket.id}:`, err);
    return false;
  }
}

/**
 * Syncs a STATUS change for an existing ticket. Call after an admin updates a
 * ticket's status so the AI agent's hybrid search reflects the new state.
 *
 * Tries the cheap in-place patch first (no embedding). If the ticket isn't
 * indexed yet, falls back to a full index so it still becomes searchable.
 */
export async function syncTicketStatusToRedis(ticket: TicketRow): Promise<boolean> {
  try {
    const patched = await updateTicketStatusInIndex(ticket.id, ticket.status);
    if (patched) {
      console.log(
        `[RedisSync] Patched ticket ${ticket.id} status → ${ticket.status}`
      );
      return true;
    }
    // Not indexed yet — do a full (re)index, which also generates the embedding.
    return await syncTicketToRedis(ticket);
  } catch (err) {
    console.error(
      `[RedisSync] Failed to sync status for ticket ${ticket.id}:`,
      err
    );
    return false;
  }
}

/** Removes a deleted flight from Redis (for DELETE webhook events). */
export async function deleteFlightFromRedis(id: string): Promise<boolean> {
  try {
    await removeFlight(id);
    console.log(`[RedisSync] Removed flight ${id}`);
    return true;
  } catch (err) {
    console.error(`[RedisSync] Failed to remove flight ${id}:`, err);
    return false;
  }
}

/** Removes a deleted support ticket from Redis (for DELETE webhook events). */
export async function deleteTicketFromRedis(id: string): Promise<boolean> {
  try {
    await removeSupportTicket(id);
    console.log(`[RedisSync] Removed ticket ${id}`);
    return true;
  } catch (err) {
    console.error(`[RedisSync] Failed to remove ticket ${id}:`, err);
    return false;
  }
}

/**
 * Bulk-indexes all flights and tickets from Supabase into Redis.
 * Used for the initial backfill so existing rows become searchable,
 * and can be re-run anytime to repair drift.
 */
export async function backfillRedisFromSupabase(
  supabase: {
    from: (table: string) => {
      select: (cols: string) => PromiseLike<{
        data: unknown[] | null;
        error: { message: string } | null;
      }>;
    };
  }
): Promise<{ flights: number; tickets: number }> {
  const [flightsRes, ticketsRes] = await Promise.all([
    supabase.from("flights").select("*"),
    supabase.from("support_tickets").select("*"),
  ]);

  if (flightsRes.error) {
    throw new Error(`Backfill: failed to read flights: ${flightsRes.error.message}`);
  }
  if (ticketsRes.error) {
    throw new Error(`Backfill: failed to read tickets: ${ticketsRes.error.message}`);
  }

  const flights = (flightsRes.data ?? []) as FlightRow[];
  const tickets = (ticketsRes.data ?? []) as TicketRow[];

  let flightsIndexed = 0;
  let ticketsIndexed = 0;

  for (const flight of flights) {
    if (await syncFlightToRedis(flight)) flightsIndexed++;
  }
  for (const ticket of tickets) {
    if (await syncTicketToRedis(ticket)) ticketsIndexed++;
  }

  console.log(
    `[RedisSync] Backfill complete: ${flightsIndexed}/${flights.length} flights, ` +
      `${ticketsIndexed}/${tickets.length} tickets indexed`
  );

  // If we read rows from Supabase but indexed none, something is broken
  // (e.g. embedding model error) — surface it instead of reporting success.
  if (flights.length > 0 && flightsIndexed === 0) {
    throw new Error(
      `Backfill read ${flights.length} flights but indexed 0 — check the embedding model and Redis connection (see server logs).`
    );
  }

  return { flights: flightsIndexed, tickets: ticketsIndexed };
}
