/**
 * ============================================================================
 * MANAGED AGENT MEMORY — Redis Cloud Agent Memory Service
 * ============================================================================
 *
 * Uses the managed Redis Cloud Agent Memory REST API:
 *
 *   GET    /v1/stores/{storeId}/session-memory?sessionId=...
 *   POST   /v1/stores/{storeId}/session-memory/events
 *   DELETE /v1/stores/{storeId}/session-memory?sessionId=...
 *   POST   /v1/stores/{storeId}/long-term-memory
 *   POST   /v1/stores/{storeId}/long-term-memory/search
 *
 * 1. SESSION MEMORY (short-term):
 *    - Ordered event log scoped by sessionId (role, content, metadata).
 *    - TTL managed by the service (configured in Redis Cloud console).
 *
 * 2. LONG-TERM MEMORY (persistent):
 *    - Owner-scoped durable facts with server-side embeddings.
 *    - Semantic search with similarity threshold + structured filters.
 *
 * AUTHENTICATION:
 *   AGENT_MEMORY_HOST      — e.g. https://gcp-us-east4.memory.redis.io
 *   AGENT_MEMORY_STORE_ID  — Store ID from Configuration > General settings
 *   AGENT_MEMORY_API_KEY   — Bearer token from Redis Cloud console
 *
 * PRODUCTION NOTE:
 *   All failures surface as clean exceptions. There are no in-memory fallbacks.
 */

import { createHash } from "crypto";
import { getAgentMemoryConfig } from "./client";

const NAMESPACE = "aeromind";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: string;
}

export interface UserPreference {
  key: string;
  value: string;
  confidence: number;
  source: string;
  updatedAt: string;
}

interface SessionEvent {
  sessionId?: string;
  actorId?: string;
  role?: string;
  content?: Array<{ text?: string }> | string;
  createdAt?: string;
  metadata?: Record<string, unknown>;
}

interface LongTermMemoryRecord {
  id?: string;
  text?: string;
  memoryType?: string;
  sessionId?: string;
  ownerId?: string;
  namespace?: string;
  topics?: string[];
  createdAt?: string;
  updatedAt?: string;
}

// ---------------------------------------------------------------------------
// HTTP Client
// ---------------------------------------------------------------------------

function storeBaseUrl(): string {
  const { host, storeId } = getAgentMemoryConfig();
  const base = host.endsWith("/") ? host.slice(0, -1) : host;
  return `${base}/v1/stores/${storeId}`;
}

async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const { apiKey } = getAgentMemoryConfig();
  const url = `${storeBaseUrl()}${path}`;

  const response = await fetch(url, {
    ...options,
    headers: {
      accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      ...(options?.headers || {}),
    },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(
      `Agent Memory API error ${response.status} on ${path}: ${body.slice(0, 300)}`
    );
  }

  const text = await response.text();
  return (text ? JSON.parse(text) : {}) as T;
}

function eventText(event: SessionEvent): string {
  if (typeof event.content === "string") return event.content;
  if (Array.isArray(event.content)) {
    return event.content
      .map((part) => part?.text ?? "")
      .filter(Boolean)
      .join(" ");
  }
  return "";
}

function coerceEvents(response: unknown): SessionEvent[] {
  if (Array.isArray(response)) return response as SessionEvent[];
  const obj = response as Record<string, unknown>;
  // GET /session-memory/{sessionId} returns { events: [...], ownerId, sessionId }
  if (Array.isArray(obj?.events)) return obj.events as SessionEvent[];
  if (Array.isArray(obj?.items)) return obj.items as SessionEvent[];
  return [];
}

function coerceMemories(response: unknown): LongTermMemoryRecord[] {
  if (Array.isArray(response)) return response as LongTermMemoryRecord[];
  const obj = response as Record<string, unknown>;
  // POST /long-term-memory/search returns { items: [...] }
  if (Array.isArray(obj?.items)) return obj.items as LongTermMemoryRecord[];
  if (Array.isArray(obj?.memories)) return obj.memories as LongTermMemoryRecord[];
  return [];
}

// ---------------------------------------------------------------------------
// Short-term Session Memory
// ---------------------------------------------------------------------------

/**
 * Retrieves the recent conversation history for a session, formatted for
 * injection into an LLM prompt. A missing session returns an empty list.
 */
export async function getSessionContextForPrompt(
  sessionId: string,
  _userId: string,
  limit = 10
): Promise<ChatMessage[]> {
  let response: unknown;
  try {
    response = await api<unknown>(
      `/session-memory/${encodeURIComponent(sessionId)}`
    );
  } catch (err) {
    // A brand-new session does not exist yet — treat 404 as empty history.
    if (err instanceof Error && err.message.includes(" 404 ")) {
      return [];
    }
    throw err;
  }

  return coerceEvents(response)
    .slice(-limit)
    .map((event) => ({
      role: (event.role?.toLowerCase() ?? "user") as ChatMessage["role"],
      content: eventText(event),
      timestamp: event.createdAt ?? new Date().toISOString(),
    }))
    .filter((m) => m.content.length > 0);
}

/**
 * Appends a message to the session's event log.
 * The service creates the session automatically on first event.
 */
export async function appendSessionMessage(
  sessionId: string,
  userId: string,
  message: ChatMessage
): Promise<void> {
  await api(`/session-memory/events`, {
    method: "POST",
    body: JSON.stringify({
      sessionId,
      actorId: message.role === "assistant" ? "aeromind-agent" : userId,
      role: message.role.toUpperCase(),
      content: [{ text: message.content }],
      createdAt: message.timestamp,
      metadata: { source: "aeromind-chat" },
    }),
  });
}

/**
 * Clears a session's event log. Long-term memories are not affected.
 */
export async function clearSessionMemory(sessionId: string): Promise<void> {
  await api(`/session-memory/${encodeURIComponent(sessionId)}`, {
    method: "DELETE",
  });
}

// ---------------------------------------------------------------------------
// Long-term User Memory (Preferences & Facts)
// ---------------------------------------------------------------------------

/**
 * Deterministic memory ID so the same fact for the same user is idempotent.
 */
function memoryId(ownerId: string, text: string): string {
  const digest = createHash("sha256")
    .update(`${ownerId}:${NAMESPACE}:${text}`)
    .digest("hex");
  return `aeromind-${digest.slice(0, 32)}`;
}

/**
 * Stores a durable user fact in long-term memory.
 * The service computes embeddings server-side.
 */
export async function storeLongTermMemory(
  userId: string,
  text: string,
  options?: { topics?: string[]; sessionId?: string }
): Promise<void> {
  await api(`/long-term-memory`, {
    method: "POST",
    body: JSON.stringify({
      memories: [
        {
          id: memoryId(userId, text),
          text,
          memoryType: "semantic",
          ownerId: userId,
          namespace: NAMESPACE,
          ...(options?.sessionId ? { sessionId: options.sessionId } : {}),
          topics: options?.topics ?? ["preferences"],
        },
      ],
    }),
  });
}

/**
 * Semantic search over the user's long-term memories.
 */
export async function searchLongTermMemory(
  userId: string,
  query: string,
  limit = 5
): Promise<string[]> {
  const response = await api<unknown>(`/long-term-memory/search`, {
    method: "POST",
    body: JSON.stringify({
      text: query,
      limit,
      filter: {
        ownerId: { eq: userId },
        namespace: { eq: NAMESPACE },
      },
      filterOp: "all",
    }),
  });

  return coerceMemories(response)
    .map((m) => m.text ?? "")
    .filter(Boolean);
}

/**
 * Stores a user preference as a natural-language long-term memory.
 * Kept for backward compatibility with the existing chat pipeline.
 */
export async function learnUserPreference(
  userId: string,
  key: string,
  value: string,
  confidence = 0.8
): Promise<void> {
  await storeLongTermMemory(
    userId,
    `User ${key.replace(/_/g, " ")}: ${value} (confidence: ${confidence})`,
    { topics: ["preferences", key] }
  );
}

/**
 * Builds a natural-language "memory block" for the LLM system prompt by
 * searching the user's long-term memories.
 */
export async function buildUserMemoryPrompt(userId: string): Promise<string> {
  const memories = await searchLongTermMemory(
    userId,
    "user preferences, habits, personal facts, travel constraints",
    10
  );

  if (memories.length === 0) {
    return "";
  }

  return `User memory (persisted across sessions):\n${memories
    .map((m) => `- ${m}`)
    .join("\n")}`;
}
