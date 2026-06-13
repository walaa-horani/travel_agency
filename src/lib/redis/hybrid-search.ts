/**
 * ============================================================================
 * MILESTONE 3: HYBRID SEARCH (FT.HYBRID)
 * ============================================================================
 *
 * WHAT THIS DOES:
 * Hybrid Search combines two query paradigms in a single Redis command:
 *
 * 1. SEMANTIC VECTOR SEARCH:
 *    - Converts text (e.g. "delayed flights due to bad weather") into a
 *      high-dimensional vector (embedding) using OpenAI.
 *    - Finds records whose vectors are "close" in cosine-similarity space.
 *    - Captures meaning, not just keywords. "Delayed" and "late" are similar.
 *
 * 2. STRUCTURED FILTERING:
 *    - Applies exact predicates: status == 'open', price < 500,
 *      created_at > '2026-01-01'.
 *    - Uses Redis Search indexes (FT.CREATE, FT.SEARCH).
 *
 * WHY THIS MATTERS:
 * - Pure vector search can be fuzzy and return irrelevant results.
 * - Pure filter search can't understand natural language intent.
 * - Hybrid gives you the best of both: "Find tickets about baggage issues
 *   (semantic) that are still open (structured) and created this month (structured)."
 *
 * CONCEPT:
 * We create a Redis Search index on a JSON data type. Each document has:
 *   - `$vector`: the embedding array (for KNN similarity search)
 *   - `$status`, `$priority`, `$created_at`: structured fields (for exact filters)
 *   - `$content`: the raw text (for hybrid scoring)
 *
 * The query uses `FT.SEARCH` with `KNN` + `FILTER` combined.
 */

import { getRedisClient } from "@/lib/redis/client";
import { generateEmbedding } from "@/lib/ai/client";

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

/** Name of the Redis Search index for support tickets. */
const TICKET_INDEX_NAME = "idx:support_tickets";

/** Name of the Redis Search index for flights. */
const FLIGHT_INDEX_NAME = "idx:flights";

/** Vector dimension for text-embedding-3-small. */
const VECTOR_DIM = 768;

/** Vector similarity algorithm: COSINE or L2. */
const VECTOR_DISTANCE_METRIC = "COSINE";

// ---------------------------------------------------------------------------
// Index Creation
// ---------------------------------------------------------------------------

/**
 * Reads the configured vector dimension of an existing index, or null if the
 * index doesn't exist / has no vector field.
 */
async function getIndexVectorDim(indexName: string): Promise<number | null> {
  try {
    const info = await (await getRedisClient()).ft.info(indexName);
    const attrs = (info.attributes ?? []) as Array<Record<string, unknown>>;
    const vec = attrs.find((a) => String(a.type) === "VECTOR");
    if (!vec) return null;
    const dim = Number(vec.dim);
    return Number.isFinite(dim) ? dim : null;
  } catch {
    return null;
  }
}

/**
 * Decides whether an index must be (re)created. Returns false if a healthy
 * index with the EXPECTED vector dimension already exists. If an index exists
 * but with a STALE dimension (e.g. left over from an older embedding model),
 * it is dropped here — keeping the underlying JSON documents — so the caller
 * can recreate it with the correct schema and the docs re-index automatically.
 */
async function indexNeedsCreate(
  indexName: string,
  expectedDim: number
): Promise<boolean> {
  const redis = await getRedisClient();

  let exists = false;
  try {
    const list = await redis.ft._list();
    exists = list.includes(indexName);
  } catch {
    return true; // _list unsupported — attempt create and tolerate "exists"
  }
  if (!exists) return true;

  const dim = await getIndexVectorDim(indexName);
  if (dim === expectedDim) return false; // healthy

  console.warn(
    `[HybridSearch] ${indexName} has vector dim ${dim}, expected ${expectedDim}. ` +
      `Recreating index (documents are preserved and re-indexed).`
  );
  await redis.ft.dropIndex(indexName); // no DD → keep documents
  return true;
}

/**
 * Creates the Redis Search index for support tickets with hybrid capabilities.
 * Call this once during app initialization (idempotent — safe to call multiple times).
 *
 * Index schema:
 *   - $.vector    AS vector   VECTOR FLAT   (for semantic search)
 *   - $.status    AS status   TAG           (for exact filtering)
 *   - $.priority  AS priority TAG           (for exact filtering)
 *   - $.user_id   AS user_id  TAG           (for RLS-style filtering)
 *   - $.created_at AS created_at NUMERIC    (for date range filtering)
 *   - $.subject   AS subject  TEXT          (for full-text search)
 *   - $.message   AS message  TEXT          (for full-text search)
 */
export async function createTicketHybridIndex(): Promise<void> {
  const redis = await getRedisClient();

  if (!(await indexNeedsCreate(TICKET_INDEX_NAME, VECTOR_DIM))) {
    console.log(`Redis index ${TICKET_INDEX_NAME} already exists.`);
    return;
  }

  await redis.ft.create(
    TICKET_INDEX_NAME,
    {
      "$.vector": {
        type: "VECTOR",
        AS: "vector",
        ALGORITHM: "FLAT",
        TYPE: "FLOAT32",
        DIM: VECTOR_DIM,
        DISTANCE_METRIC: VECTOR_DISTANCE_METRIC,
      },
      "$.status": { type: "TAG", AS: "status" },
      "$.priority": { type: "TAG", AS: "priority" },
      "$.user_id": { type: "TAG", AS: "user_id" },
      "$.created_at": { type: "NUMERIC", AS: "created_at" },
      "$.subject": { type: "TEXT", AS: "subject" },
      "$.message": { type: "TEXT", AS: "message" },
    },
    {
      ON: "JSON",
      PREFIX: "ticket:doc:",
    }
  );

  console.log(`Created Redis index: ${TICKET_INDEX_NAME}`);
}

/**
 * Creates a hybrid search index for flights.
 * Useful for semantic flight recommendations (e.g. "family-friendly red-eye to Asia").
 */
export async function createFlightHybridIndex(): Promise<void> {
  const redis = await getRedisClient();

  if (!(await indexNeedsCreate(FLIGHT_INDEX_NAME, VECTOR_DIM))) {
    console.log(`Redis index ${FLIGHT_INDEX_NAME} already exists.`);
    return;
  }

  await redis.ft.create(
    FLIGHT_INDEX_NAME,
    {
      "$.vector": {
        type: "VECTOR",
        AS: "vector",
        ALGORITHM: "FLAT",
        TYPE: "FLOAT32",
        DIM: VECTOR_DIM,
        DISTANCE_METRIC: VECTOR_DISTANCE_METRIC,
      },
      "$.origin": { type: "TAG", AS: "origin" },
      "$.destination": { type: "TAG", AS: "destination" },
      "$.airline": { type: "TAG", AS: "airline" },
      "$.price": { type: "NUMERIC", AS: "price" },
      "$.seats_available": { type: "NUMERIC", AS: "seats_available" },
      "$.departure_time": { type: "NUMERIC", AS: "departure_time" },
      "$.description": { type: "TEXT", AS: "description" },
    },
    {
      ON: "JSON",
      PREFIX: "flight:doc:",
    }
  );

  console.log(`Created Redis index: ${FLIGHT_INDEX_NAME}`);
}

// ---------------------------------------------------------------------------
// Document Indexing
// ---------------------------------------------------------------------------

/**
 * Indexes a support ticket for hybrid search.
 * Stores the JSON document in Redis and makes it searchable via FT.SEARCH.
 */
export async function indexSupportTicket(params: {
  id: string;
  userId: string;
  subject: string;
  message: string;
  status: string;
  priority: string;
  createdAt: string;
}): Promise<void> {
  const redis = await getRedisClient();

  // Combine subject + message for the embedding
  const textToEmbed = `${params.subject}. ${params.message}`;
  const vector = await generateEmbedding(textToEmbed);

  const doc = {
    id: params.id,
    user_id: params.userId,
    subject: params.subject,
    message: params.message,
    status: params.status,
    priority: params.priority,
    created_at: new Date(params.createdAt).getTime(),
    vector,
  };

  await redis.json.set(`ticket:doc:${params.id}`, "$", doc as unknown as import("redis").RedisJSON);
}

/**
 * Indexes a flight for semantic + structured search.
 */
export async function indexFlight(params: {
  id: string;
  flightNumber: string;
  airline: string;
  origin: string;
  destination: string;
  description: string;
  price: number;
  seatsAvailable: number;
  departureTime: string;
}): Promise<void> {
  const redis = await getRedisClient();

  const vector = await generateEmbedding(params.description);

  const doc = {
    id: params.id,
    flight_number: params.flightNumber,
    airline: params.airline,
    origin: params.origin,
    destination: params.destination,
    description: params.description,
    price: params.price,
    seats_available: params.seatsAvailable,
    departure_time: new Date(params.departureTime).getTime(),
    vector,
  };

  await redis.json.set(`flight:doc:${params.id}`, "$", doc as unknown as import("redis").RedisJSON);
}

/**
 * Patches ONLY the `status` field of an already-indexed support ticket.
 *
 * This is the fast path for the admin resolution workflow: the embedding is
 * derived from subject + message, which don't change when an admin flips a
 * ticket from "open" to "resolved", so re-embedding would be wasted work and a
 * wasted model call. We update the indexed TAG in place instead.
 *
 * Returns false if the ticket isn't in the index yet (e.g. created before the
 * backfill ran), so the caller can fall back to a full index that generates
 * the embedding.
 */
export async function updateTicketStatusInIndex(
  id: string,
  status: string
): Promise<boolean> {
  const redis = await getRedisClient();
  const key = `ticket:doc:${id}`;

  if (!(await redis.exists(key))) {
    return false;
  }

  await redis.json.set(key, "$.status", status);
  return true;
}

/** Removes a flight document from the index (for DELETE sync events). */
export async function removeFlight(id: string): Promise<void> {
  const redis = await getRedisClient();
  await redis.del(`flight:doc:${id}`);
}

/** Removes a support-ticket document from the index (for DELETE sync events). */
export async function removeSupportTicket(id: string): Promise<void> {
  const redis = await getRedisClient();
  await redis.del(`ticket:doc:${id}`);
}

// ---------------------------------------------------------------------------
// Hybrid Search Queries
// ---------------------------------------------------------------------------

export interface HybridSearchOptions {
  /** Natural language query for semantic search. */
  query: string;
  /** Maximum number of results. */
  limit?: number;
  /** Exact tag filters: { status: 'open', priority: 'high' } */
  tagFilters?: Record<string, string>;
  /** Numeric range filters: { price: { min: 100, max: 500 } } */
  numericFilters?: Record<string, { min?: number; max?: number }>;
  /** Filter by user_id (RLS). */
  userId?: string;
}

export interface HybridSearchResult {
  id: string;
  score: number;
  document: Record<string, unknown>;
}

/**
 * Escapes characters that RediSearch treats as special inside a TAG `{...}`
 * filter, so values such as UUIDs (which contain hyphens) match the stored tag
 * literally instead of being parsed as query operators.
 */
function escapeTagValue(value: string): string {
  return value.replace(/[-.\s@{}|()<>=~]/g, "\\$&");
}

/**
 * Performs a hybrid search on support tickets.
 *
 * Example:
 *   searchSupportTickets({
 *     query: "delayed flights due to bad weather",
 *     tagFilters: { status: "open" },
 *     numericFilters: { created_at: { min: Date.parse("2026-01-01") } },
 *     userId: "user-uuid",
 *     limit: 10,
 *   })
 */
export async function searchSupportTickets(
  options: HybridSearchOptions
): Promise<HybridSearchResult[]> {
  const redis = await getRedisClient();
  const { query, limit = 10, tagFilters = {}, numericFilters = {}, userId } = options;

  // Generate embedding for the query
  const queryVector = await generateEmbedding(query);
  const vectorBlob = Buffer.from(new Float32Array(queryVector).buffer);

  // Build filter expression
  const filters: string[] = [];

  if (userId) {
    filters.push(`@user_id:{${escapeTagValue(userId)}}`);
  }

  for (const [field, value] of Object.entries(tagFilters)) {
    filters.push(`@${field}:{${escapeTagValue(value)}}`);
  }

  for (const [field, range] of Object.entries(numericFilters)) {
    const min = range.min ?? "-inf";
    const max = range.max ?? "+inf";
    filters.push(`@${field}:[${min} ${max}]`);
  }

  // KNN syntax is "<prefilter>=>[KNN n @vector $vec]" where the prefilter is
  // "*" (all docs) or "(@field:{...} ...)" — with NO space or "*" between the
  // prefilter and "=>[KNN ...]", or RediSearch raises a syntax error.
  const prefilter = filters.length > 0 ? `(${filters.join(" ")})` : "*";
  const fullQuery = `${prefilter}=>[KNN ${limit} @vector $vec]`;

  const results = await redis.ft.search(TICKET_INDEX_NAME, fullQuery, {
    PARAMS: { vec: vectorBlob },
    LIMIT: { from: 0, size: limit },
    DIALECT: 2,
  });

  return (results.documents ?? []).map((doc) => ({
    id: doc.id,
    score: (doc.value as Record<string, unknown>)["__vector_score"] as number ?? 0,
    document: doc.value as Record<string, unknown>,
  }));
}

/**
 * Performs a hybrid search on flights.
 *
 * Example:
 *   searchFlightsHybrid({
 *     query: "family-friendly overnight flight to Asia",
 *     tagFilters: { origin: "JFK" },
 *     numericFilters: { price: { max: 800 }, seats_available: { min: 2 } },
 *     limit: 5,
 *   })
 */
export async function searchFlightsHybrid(
  options: HybridSearchOptions
): Promise<HybridSearchResult[]> {
  const redis = await getRedisClient();
  const { query, limit = 10, tagFilters = {}, numericFilters = {} } = options;

  const queryVector = await generateEmbedding(query);
  const vectorBlob = Buffer.from(new Float32Array(queryVector).buffer);

  const filters: string[] = [];

  for (const [field, value] of Object.entries(tagFilters)) {
    filters.push(`@${field}:{${value.replace(/ /g, "\\ ")}}`);
  }

  for (const [field, range] of Object.entries(numericFilters)) {
    const min = range.min ?? "-inf";
    const max = range.max ?? "+inf";
    filters.push(`@${field}:[${min} ${max}]`);
  }

  // See note in searchSupportTickets: prefilter then "=>[KNN ...]", no space/"*".
  const prefilter = filters.length > 0 ? `(${filters.join(" ")})` : "*";
  const fullQuery = `${prefilter}=>[KNN ${limit} @vector $vec]`;

  const results = await redis.ft.search(FLIGHT_INDEX_NAME, fullQuery, {
    PARAMS: { vec: vectorBlob },
    LIMIT: { from: 0, size: limit },
    DIALECT: 2,
  });

  return (results.documents ?? []).map((doc) => ({
    id: doc.id,
    score: (doc.value as Record<string, unknown>)["__vector_score"] as number ?? 0,
    document: doc.value as Record<string, unknown>,
  }));
}
