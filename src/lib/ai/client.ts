/**
 * Unified AI Client — Google Gemini
 *
 * Uses Google Gemini for chat completions and embeddings.
 * Gemini offers a generous free tier:
 *   - Gemini 2.0 Flash: 60 requests/minute free
 *   - embedding-001: 100 requests/minute free
 *
 * PRODUCTION NOTE: This client does NOT implement fallbacks. If the Gemini API
 * is unavailable or the key is invalid, it throws a clean, actionable exception.
 * Failures must be handled by the caller or monitoring stack.
 */

const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta";

/**
 * Embedding model + output dimensionality. Must stay in sync with the
 * VECTOR_DIM of the Redis Search indexes (see hybrid-search.ts → 768).
 * gemini-embedding-001 defaults to 3072 dims; we request 768 explicitly.
 */
const EMBEDDING_MODEL = "gemini-embedding-001";
const EMBEDDING_DIM = 768;

// In-memory embedding cache to avoid recomputing within a single request
const embeddingCache = new Map<string, number[]>();

function getApiKey(): string {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    throw new Error(
      "GEMINI_API_KEY is not defined. Get one free at https://aistudio.google.com/app/apikey"
    );
  }
  return key;
}

// ---------------------------------------------------------------------------
// Embeddings
// ---------------------------------------------------------------------------

/**
 * Generates a vector embedding using Gemini's embedding-001 API.
 *
 * On failure (bad key, rate limit, network error) this throws a production-grade
 * exception. There is no fallback — callers must handle errors explicitly.
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  // Check in-memory cache first
  const cached = embeddingCache.get(text);
  if (cached) return cached;

  const apiKey = getApiKey();

  const url = `${GEMINI_API_BASE}/models/${EMBEDDING_MODEL}:embedContent?key=${apiKey}`;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      content: { parts: [{ text }] },
      outputDimensionality: EMBEDDING_DIM,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(
      `Gemini embedding API failed (${response.status}): ${errorBody}`
    );
  }

  const data = await response.json();
  const vector = data.embedding?.values as number[] | undefined;

  if (!vector || !Array.isArray(vector)) {
    throw new Error(
      "Gemini embedding API returned an unexpected response shape."
    );
  }

  embeddingCache.set(text, vector);
  return vector;
}

// ---------------------------------------------------------------------------
// Chat Completions
// ---------------------------------------------------------------------------

export async function generateCompletion({
  systemPrompt,
  userPrompt,
  temperature = 0.7,
  maxTokens = 1000,
  thinkingBudget,
}: {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
  /**
   * Caps Gemini's internal "thinking" tokens. Set to 0 to DISABLE thinking —
   * essential for short structured-output calls (e.g. JSON extraction), because
   * thinking tokens are spent before the visible output and count against
   * maxOutputTokens, which otherwise truncates the JSON. Omit for chat answers.
   */
  thinkingBudget?: number;
}): Promise<string> {
  const apiKey = getApiKey();
  const url = `${GEMINI_API_BASE}/models/gemini-3.5-flash:generateContent?key=${apiKey}`;

  const generationConfig: Record<string, unknown> = {
    temperature,
    maxOutputTokens: maxTokens,
  };
  if (typeof thinkingBudget === "number") {
    generationConfig.thinkingConfig = { thinkingBudget };
  }

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [{ text: `${systemPrompt}\n\nUser: ${userPrompt}` }],
        },
      ],
      generationConfig,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Gemini completion error (${response.status}): ${error}`);
  }

  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }

  return text;
}
