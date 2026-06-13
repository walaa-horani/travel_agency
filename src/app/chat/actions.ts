/**
 * ============================================================================
 * AI AGENT CHAT SERVER ACTION
 * ============================================================================
 *
 * This is the brain of the AI Travel Agent. Every user message flows through
 * this pipeline:
 *
 * 1. AUTHENTICATION — Verify the user is signed in.
 * 2. CONTEXT RETRIEVER — Load the business schema so the agent knows what
 *    data entities exist (Flights, Bookings, etc.) and how to query them.
 * 3. AGENT MEMORY — Load short-term session context (recent messages) and
 *    long-term user memories (preferences, facts) from the managed
 *    Redis Agent Memory service.
 * 4. SEMANTIC CACHE (LangCache) — Check if a semantically similar question
 *    was already answered. If yes, return instantly with zero LLM cost.
 * 5. LLM GENERATION — Build a rich system prompt with all context and call
 *    Gemini for a response.
 * 6. STORE — Save the turn in session memory and the semantic cache.
 * 7. MEMORY EXTRACTION — Ask the LLM to extract durable user facts and
 *    persist them to long-term memory, so the agent never asks the same
 *    question twice.
 */

"use server";

import { createClient } from "@/lib/supabase/server";
import { getRedisClient } from "@/lib/redis/client";
import { getMcpToolsJson } from "@/lib/redis/context-retriever";
import {
  appendSessionMessage,
  getSessionContextForPrompt,
  buildUserMemoryPrompt,
  storeLongTermMemory,
} from "@/lib/redis/agent-memory";
import { withSemanticCache } from "@/lib/redis/langcache";
import {
  searchFlightsHybrid,
  searchSupportTickets,
  type HybridSearchResult,
} from "@/lib/redis/hybrid-search";
import { generateCompletion } from "@/lib/ai/client";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatResponse {
  response: string;
  cached: boolean;
  similarity?: number;
}

function time(label: string) {
  console.time(`[Timing] ${label}`);
}

function timeEnd(label: string) {
  console.timeEnd(`[Timing] ${label}`);
}

/**
 * Main chat handler. Processes a user message and returns an AI response.
 */
export async function chatWithAgent(params: {
  sessionId: string;
  userMessage: string;
}): Promise<ChatResponse> {
  const { sessionId, userMessage } = params;

  // -------------------------------------------------------------------------
  // 1. AUTHENTICATION
  // -------------------------------------------------------------------------
  time("Auth");
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  timeEnd("Auth");

  if (authError || !user) {
    throw new Error("You must be signed in to chat with the AI agent.");
  }

  const userId = user.id;

  // Ensure Redis is connected and search indexes exist
  time("Redis Init");
  await ensureRedisInitialized();
  timeEnd("Redis Init");

  // -------------------------------------------------------------------------
  // 2. CONTEXT RETRIEVER — Load business schema
  // -------------------------------------------------------------------------
  time("Context Retriever");
  const mcpToolsJson = await getMcpToolsJson();
  timeEnd("Context Retriever");

  // -------------------------------------------------------------------------
  // 3. AGENT MEMORY — Load session + long-term user memory (in parallel)
  // -------------------------------------------------------------------------
  time("Agent Memory");
  const [sessionContext, userMemoryPrompt] = await Promise.all([
    getSessionContextForPrompt(sessionId, userId, 10),
    buildUserMemoryPrompt(userId),
  ]);
  timeEnd("Agent Memory");

  // -------------------------------------------------------------------------
  // 4. FLIGHT GROUNDING — Detect flight-search intent and pull the REAL
  //    flights from Redis Vector Search. The agent may only quote flights
  //    that appear in this block; it must never invent flight data.
  // -------------------------------------------------------------------------
  time("Flight Grounding");
  const intent = await extractFlightIntent(userMessage);
  const flightResults = intent.isFlightSearch
    ? await searchFlightsForIntent(intent)
    : null;
  timeEnd("Flight Grounding");

  // -------------------------------------------------------------------------
  // 4b. TICKET GROUNDING — If the user asks about a support ticket, pull THEIR
  //     tickets (and live status) from Redis Vector Search, scoped by user_id.
  //     The agent may only quote tickets that appear here; it must never invent
  //     ticket numbers or statuses, and must never "pretend" to look one up.
  // -------------------------------------------------------------------------
  time("Ticket Grounding");
  const isTicketQuestion = isTicketQuery(userMessage);
  const ticketResults = isTicketQuestion
    ? await groundUserTickets(userMessage, userId)
    : null;
  const eTicketResults = isTicketQuestion
    ? await groundUserETickets(userId)
    : null;
  timeEnd("Ticket Grounding");

  // -------------------------------------------------------------------------
  // 5. RESPONSE GENERATION
  //
  // General questions go through LangCache (scoped per user). Flight searches
  // BYPASS the cache: answers are grounded in live seat counts and routes that
  // change with every booking, so a cached flight answer could be stale.
  // -------------------------------------------------------------------------
  const generate = async (): Promise<string> => {
    time("LLM Generation");
    const systemPrompt = buildSystemPrompt({
      businessSchemaJson: mcpToolsJson,
      userMemory: userMemoryPrompt,
      sessionContext,
      flightResults,
      ticketResults,
      eTicketResults,
    });

    const response = await generateCompletion({
      systemPrompt,
      userPrompt: userMessage,
      // Lower temperature for flight answers to keep them factual/grounded.
      temperature: flightResults ? 0.3 : 0.7,
      maxTokens: 800,
    });
    timeEnd("LLM Generation");
    return response;
  };

  let responseText: string;
  let cached = false;
  let similarity: number | undefined;

  if (intent.isFlightSearch || isTicketQuestion) {
    // Flight availability and ticket status are live and per-user — never serve
    // them from the shared semantic cache, or an admin's status change wouldn't
    // be reflected.
    responseText = await generate();
  } else {
    time("Semantic Cache");
    const cacheResult = await withSemanticCache({
      query: userMessage,
      topic: "travel_agent",
      userId,
      generate,
    });
    timeEnd("Semantic Cache");
    responseText = cacheResult.response;
    cached = cacheResult.cached;
    similarity = cacheResult.similarity;
  }

  // -------------------------------------------------------------------------
  // 6. STORE — Persist the turn in session memory
  // -------------------------------------------------------------------------
  time("Store Messages");
  await appendSessionMessage(sessionId, userId, {
    role: "user",
    content: userMessage,
    timestamp: new Date().toISOString(),
  });

  await appendSessionMessage(sessionId, userId, {
    role: "assistant",
    content: responseText,
    timestamp: new Date().toISOString(),
  });
  timeEnd("Store Messages");

  // -------------------------------------------------------------------------
  // 7. MEMORY EXTRACTION — Persist durable user facts (fire-and-forget)
  // -------------------------------------------------------------------------
  extractAndStoreMemories(userId, sessionId, userMessage).catch((err) =>
    console.error("[Memory] Extraction failed:", err)
  );

  return {
    response: responseText,
    cached,
    similarity,
  };
}

// ---------------------------------------------------------------------------
// Helper: Build the system prompt
function buildSystemPrompt({
  businessSchemaJson,
  userMemory,
  sessionContext,
  flightResults,
  ticketResults,
  eTicketResults,
}: {
  businessSchemaJson: string;
  userMemory: string;
  sessionContext: { role: string; content: string; timestamp: string }[];
  flightResults: string | null;
  ticketResults: string | null;
  eTicketResults: string | null;
}): string {
  const recentHistory = sessionContext
    .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
    .join("\n");

  return `You are AeroMind, an expert AI Travel Agent. You help users search for flights, manage bookings, and handle support inquiries.

## Business Schema
For background on the data entities you work with:

${businessSchemaJson}

## STRICT GROUNDING RULES (highest priority — never violate)
- The "Live Flight Search Results" section below, when present, is your ONLY source of truth for flights. Quote flight numbers, airlines, routes, departure times, prices, and seat counts EXACTLY as listed there.
- NEVER invent, guess, or recall from memory any flight number, price, schedule, or seat count that is not in that section.
- If the section reports that no flights match, tell the user honestly that we have no matching flights and offer to adjust route/date/budget. Do NOT fabricate options to be helpful.
- If NO flight results section is present and the user wants specific flights, ask for the missing route/date instead of listing made-up flights.
- The "Your Support Tickets" section below, when present, is your ONLY source of truth for this user's tickets and their statuses. Report the status EXACTLY as listed. NEVER say you "will look it up", "please hold", or that you'll get back to them — you already have the data below; answer directly.
- If the user asks about a ticket and the section says they have none (or no matching ticket), tell them honestly and offer to help. Do NOT invent a ticket number, status, or priority.

## Conversation Guidelines
- Be concise but helpful. Use natural, professional language.
- When the user asks about bookings, reference their booking status and flight details.
- If you don't have enough information, ask clarifying questions — but NEVER ask for information already present in the User Memory section below. Use it silently to personalize your answer.
${flightResults ? `\n## Live Flight Search Results (from AeroMind's database)\n${flightResults}\n` : ""}
${ticketResults ? `\n## Your Support Tickets (live, from AeroMind's database)\n${ticketResults}\n` : ""}
${eTicketResults ? `\n## Your E-Tickets / Boarding Passes (live, from AeroMind's database)\n${eTicketResults}\n` : ""}
${userMemory ? `\n## User Memory\n${userMemory}\n` : ""}
${recentHistory ? `\n## Recent Conversation\n${recentHistory}\n` : ""}
`;
}

// ---------------------------------------------------------------------------
// Helper: Flight-search intent detection + grounded retrieval
// ---------------------------------------------------------------------------

interface FlightIntent {
  isFlightSearch: boolean;
  origin: string | null; // IATA code, e.g. "IST"
  destination: string | null; // IATA code, e.g. "DXB"
  airline: string | null; // exact airline name, e.g. "Emirates"
  maxPrice: number | null; // USD budget ceiling
  semanticQuery: string; // natural-language description for vector search
}

/**
 * Asks the LLM whether the message is a flight search and, if so, extracts
 * structured parameters. City/country names are converted to IATA codes
 * because the Redis flight index stores origin/destination as exact TAGs.
 */
async function extractFlightIntent(userMessage: string): Promise<FlightIntent> {
  const fallback: FlightIntent = {
    isFlightSearch: false,
    origin: null,
    destination: null,
    airline: null,
    maxPrice: null,
    semanticQuery: userMessage,
  };

  // Skip trivially short messages — they're greetings/confirmations.
  if (userMessage.trim().length < 4) return fallback;

  let raw: string;
  try {
    raw = await generateCompletion({
      systemPrompt: `You are an intent parser for an airline booking agent. Analyze the user's message and output ONLY JSON (no markdown).

Schema:
{
  "isFlightSearch": boolean,   // true ONLY if the user wants to search, find, compare, or book flights
  "origin": string|null,        // 3-letter IATA airport code for the departure city, else null
  "destination": string|null,   // 3-letter IATA airport code for the arrival city, else null
  "airline": string|null,       // full airline name exactly (e.g. "Emirates", "Turkish Airlines"), else null
  "maxPrice": number|null,      // budget ceiling in USD if stated, else null
  "semanticQuery": string       // a short natural-language summary of what they want
}

Rules:
- Convert city/country names to the primary IATA airport code: Istanbul=IST, Dubai=DXB, New York=JFK, London=LHR, Los Angeles=LAX, Tokyo=NRT, Paris=CDG, Singapore=SIN, Sydney=SYD, Chicago=ORD, Atlanta=ATL, San Francisco=SFO, Miami=MIA, Frankfurt=FRA, Amsterdam=AMS, Hong Kong=HKG, Toronto=YYZ.
- isFlightSearch is FALSE for greetings, thanks, stating preferences, managing existing bookings, or support questions.
- If you cannot confidently map a city to a code, leave it null and rely on semanticQuery.`,
      userPrompt: userMessage,
      temperature: 0,
      maxTokens: 512,
      thinkingBudget: 0,
    });
  } catch (err) {
    console.error("[FlightIntent] LLM call failed:", err);
    return fallback;
  }

  try {
    const cleaned = raw.replace(/```(?:json)?/g, "").trim();
    const parsed = JSON.parse(cleaned) as Partial<FlightIntent>;
    return {
      isFlightSearch: Boolean(parsed.isFlightSearch),
      origin: normalizeCode(parsed.origin),
      destination: normalizeCode(parsed.destination),
      airline: parsed.airline?.trim() || null,
      maxPrice:
        typeof parsed.maxPrice === "number" && parsed.maxPrice > 0
          ? parsed.maxPrice
          : null,
      semanticQuery: parsed.semanticQuery?.trim() || userMessage,
    };
  } catch {
    console.warn("[FlightIntent] Non-JSON output, treating as non-flight.");
    return fallback;
  }
}

/** Uppercases and validates a 3-letter IATA code; returns null otherwise. */
function normalizeCode(code: unknown): string | null {
  if (typeof code !== "string") return null;
  const c = code.trim().toUpperCase();
  return /^[A-Z]{3}$/.test(c) ? c : null;
}

/**
 * Runs the grounded flight search and renders the result block injected into
 * the system prompt. If the exact route has no match, it broadens the search
 * so the agent can offer real alternatives instead of inventing flights.
 */
async function searchFlightsForIntent(intent: FlightIntent): Promise<string> {
  const tagFilters: Record<string, string> = {};
  if (intent.origin) tagFilters.origin = intent.origin;
  if (intent.destination) tagFilters.destination = intent.destination;
  if (intent.airline) tagFilters.airline = intent.airline;

  const numericFilters: Record<string, { min?: number; max?: number }> = {};
  if (intent.maxPrice) numericFilters.price = { max: intent.maxPrice };

  const query = intent.semanticQuery || "available flights";
  let results: HybridSearchResult[];
  let exactMatch = true;

  try {
    results = await searchFlightsHybrid({ query, tagFilters, numericFilters, limit: 6 });

    // Strict route filter found nothing — broaden so we can suggest alternatives.
    if (results.length === 0 && (intent.origin || intent.destination)) {
      exactMatch = false;
      results = await searchFlightsHybrid({
        query,
        numericFilters: intent.maxPrice ? { price: { max: intent.maxPrice } } : {},
        limit: 6,
      });
    }
  } catch (err) {
    console.error("[FlightSearch] failed:", err);
    return "FLIGHT SEARCH UNAVAILABLE: the flight database could not be reached. Apologize and ask the user to try again shortly. Do NOT invent flights.";
  }

  if (results.length === 0) {
    return "No flights in our database match this request. Tell the user honestly there are no matching flights and invite them to adjust route, date, or budget. Do NOT invent flights.";
  }

  const lines = results.map((r, i) => {
    const d = r.document as Record<string, unknown>;
    return `${i + 1}. ${d.flight_number} — ${d.airline}, ${d.origin} → ${d.destination}, departs ${formatDeparture(d.departure_time)}, $${Number(d.price).toFixed(2)}, ${d.seats_available} seats left`;
  });

  const header = exactMatch
    ? "These are the ONLY real flights matching the request. Quote ONLY these; never invent flight numbers, prices, times, or seat counts:"
    : "No flight exactly matches that route. These are the closest REAL flights — offer them as alternatives and make clear they are not the exact route requested. Quote ONLY these:";

  return `${header}\n${lines.join("\n")}`;
}

/** Formats a stored epoch-millisecond departure time as "YYYY-MM-DD HH:MM UTC". */
function formatDeparture(value: unknown): string {
  const ms = Number(value);
  if (!Number.isFinite(ms)) return "unknown time";
  return new Date(ms).toISOString().replace("T", " ").slice(0, 16) + " UTC";
}

// ---------------------------------------------------------------------------
// Helper: Support-ticket intent detection + grounded retrieval
// ---------------------------------------------------------------------------

/**
 * Lightweight check for whether the user is asking about a support ticket.
 * Keyword/id heuristic (fast, no LLM call): mentions of ticket/support/etc. or
 * a short hex id like "#0986583e".
 */
function isTicketQuery(message: string): boolean {
  return (
    /\b(ticket|support|complaint|case|inquiry|grievance|refund request)\b/i.test(
      message
    ) || /#[0-9a-f]{6,}/i.test(message)
  );
}

/**
 * Retrieves the authenticated user's OWN support tickets from Redis Vector
 * Search (scoped by user_id) and renders them — with LIVE status — for the
 * system prompt. The user_id filter is the RLS equivalent at the Redis layer;
 * we also drop any stray result that doesn't belong to this user, defensively.
 */
async function groundUserTickets(
  userMessage: string,
  userId: string
): Promise<string> {
  let results: HybridSearchResult[];
  try {
    results = await searchSupportTickets({
      query: userMessage || "support tickets",
      userId,
      limit: 5,
    });
  } catch (err) {
    console.error("[TicketSearch] failed:", err);
    return "TICKET LOOKUP UNAVAILABLE: the ticket database could not be reached. Apologize and ask the user to try again shortly. Do NOT invent ticket details.";
  }

  const owned = results.filter(
    (r) => (r.document as Record<string, unknown>).user_id === userId
  );

  if (owned.length === 0) {
    return "This user has no support tickets on record. Tell them you don't see any tickets on their account, and offer to help create one if they have an issue.";
  }

  const lines = owned.map((r) => {
    const d = r.document as Record<string, unknown>;
    const id = String(d.id ?? "");
    const created = Number(d.created_at);
    const opened = Number.isFinite(created)
      ? new Date(created).toISOString().slice(0, 10)
      : "unknown date";
    return `- Ticket #${id.slice(0, 8)} — "${d.subject}" — status: ${d.status}, priority: ${d.priority}, opened ${opened}`;
  });

  return `These are this user's REAL support tickets (the ONLY ticket data you may use; never invent ticket numbers, statuses, or priorities):\n${lines.join(
    "\n"
  )}`;
}

async function groundUserETickets(userId: string): Promise<string> {
  const supabase = await createClient();
  const { data: tickets } = await supabase
    .from("tickets")
    .select(`
      id, ticket_number, status, created_at,
      booking:bookings (
        flight:flights (airline, flight_number, origin, destination, departure_time)
      )
    `)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (!tickets || tickets.length === 0) {
    return "This user has no e-tickets/boarding passes.";
  }

  const lines = tickets.map((t: any) => {
    const flight = t.booking?.flight;
    if (!flight) return `- Ticket ${t.ticket_number} (status: ${t.status})`;
    return `- E-Ticket ${t.ticket_number} for flight ${flight.airline} ${flight.flight_number} from ${flight.origin} to ${flight.destination}. Departs at ${new Date(flight.departure_time).toISOString()}. Verification link: http://localhost:3000/verify?ticket=${t.id}`;
  });

  return `These are the user's flight E-Tickets/Boarding Passes:\n${lines.join("\n")}\nIf the user asks to see their ticket, you can share the verification link with them or tell them to go to /dashboard/tickets. You must be helpful and directly provide the e-ticket details if requested.`;
}

// ---------------------------------------------------------------------------
// Helper: LLM-based memory extraction
// ---------------------------------------------------------------------------

/**
 * Asks the LLM to extract durable user facts from the user's message and
 * stores them in the managed Agent Memory long-term store. Deterministic
 * memory IDs make repeated extraction idempotent.
 *
 * Durable: "I always fly Emirates", "I'm vegetarian", "My name is Walaa".
 * NOT durable: "find me a flight tomorrow", "yes", dates, one-off requests.
 */
async function extractAndStoreMemories(
  userId: string,
  sessionId: string,
  userMessage: string
): Promise<void> {
  // Skip trivially short messages — they never contain durable facts.
  if (userMessage.trim().length < 15) return;

  const extraction = await generateCompletion({
    systemPrompt: `You extract durable user facts for an AI travel agent's long-term memory.

Extract ONLY stable facts, preferences, and constraints the user explicitly states about themselves that will matter in future, unrelated conversations. Examples:
- "I always fly Delta" -> {"text": "The user prefers to fly Delta Airlines.", "topics": ["airline"]}
- "I'm vegetarian" -> {"text": "The user is vegetarian.", "topics": ["dietary"]}
- "I prefer window seats" -> {"text": "The user prefers window seats.", "topics": ["seating"]}
- "My name is Sara" -> {"text": "The user's name is Sara.", "topics": ["identity"]}

Do NOT extract: active trip plans, dates, destinations for a current search, confirmations, questions, or anything only relevant to this conversation.

Respond with ONLY a JSON array (no markdown, no explanation). If there is nothing durable, respond with [].
Format: [{"text": "...", "topics": ["..."]}]`,
    userPrompt: userMessage,
    temperature: 0,
    maxTokens: 400,
    thinkingBudget: 0,
  });

  let candidates: Array<{ text?: string; topics?: string[] }>;
  try {
    // Tolerate the model wrapping the array in a code fence
    const cleaned = extraction.replace(/```(?:json)?/g, "").trim();
    candidates = JSON.parse(cleaned);
  } catch {
    console.warn("[Memory] Extraction returned non-JSON output, skipping.");
    return;
  }

  if (!Array.isArray(candidates)) return;

  for (const candidate of candidates) {
    const text = candidate?.text?.trim();
    if (!text) continue;
    await storeLongTermMemory(userId, text, {
      topics: candidate.topics?.length ? candidate.topics : ["preferences"],
      sessionId,
    });
    console.log(`[Memory] Stored long-term memory: "${text}"`);
  }
}

// ---------------------------------------------------------------------------
// Helper: Ensure Redis indexes exist
// ---------------------------------------------------------------------------

let redisInitialized = false;

async function ensureRedisInitialized(): Promise<void> {
  if (redisInitialized) return;

  const redis = await getRedisClient();

  // Check if we can ping Redis
  try {
    await redis.ping();
  } catch {
    throw new Error(
      "Cannot connect to Redis. Please check your REDIS_URL in .env.local."
    );
  }

  // Dynamically import and initialize indexes to avoid top-level await issues
  const { createTicketHybridIndex, createFlightHybridIndex } = await import(
    "@/lib/redis/hybrid-search"
  );
  const { storeBusinessSchema } = await import("@/lib/redis/context-retriever");

  await storeBusinessSchema();
  await createTicketHybridIndex();
  await createFlightHybridIndex();

  redisInitialized = true;
  console.log("Redis indexes initialized successfully.");
}
