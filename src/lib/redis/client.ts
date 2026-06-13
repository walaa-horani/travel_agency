import { createClient, type RedisClientType } from "redis";

let redisClient: RedisClientType | null = null;
let isConnecting = false;

/**
 * Creates and returns a singleton Redis client for raw Redis Stack operations.
 * This is kept for legacy modules (context-retriever, hybrid-search) that still
 * store structured documents directly in Redis JSON / Search.
 */
export async function getRedisClient(): Promise<RedisClientType> {
  if (redisClient?.isOpen) {
    return redisClient;
  }

  if (isConnecting) {
    // Wait for existing connection attempt
    await new Promise((resolve) => setTimeout(resolve, 100));
    return getRedisClient();
  }

  isConnecting = true;

  try {
    const url = process.env.REDIS_URL;
    if (!url) {
      throw new Error(
        "REDIS_URL is not defined. Add it to your .env.local file."
      );
    }

    redisClient = createClient({
      url,
      socket: {
        reconnectStrategy: (retries) => Math.min(retries * 50, 500),
        connectTimeout: 10000,
      },
    });

    redisClient.on("error", (err) => {
      console.error("Redis Client Error:", err);
    });

    redisClient.on("connect", () => {
      console.log("Redis client connected");
    });

    redisClient.on("reconnecting", () => {
      console.log("Redis client reconnecting...");
    });

    await redisClient.connect();
    return redisClient;
  } finally {
    isConnecting = false;
  }
}

/**
 * Gracefully disconnects the Redis client.
 * Call this during app shutdown or tests.
 */
export async function disconnectRedis(): Promise<void> {
  if (redisClient?.isOpen) {
    await redisClient.quit();
    redisClient = null;
  }
}

// ---------------------------------------------------------------------------
// Managed Redis Cloud AI Service Configurations
// ---------------------------------------------------------------------------

export interface LangCacheConfig {
  serverURL: string;
  cacheId: string;
  apiKey: string;
}

/**
 * Returns validated LangCache configuration from environment variables.
 *
 * Required env vars:
 *   LANGCACHE_HOST      — e.g. https://aws-us-east-1.langcache.redis.io
 *   LANGCACHE_CACHE_ID  — Cache instance ID from Redis Cloud console
 *   LANGCACHE_API_KEY   — API token shown once at service creation
 */
export function getLangCacheConfig(): LangCacheConfig {
  const serverURL = process.env.LANGCACHE_HOST;
  const cacheId = process.env.LANGCACHE_CACHE_ID;
  const apiKey = process.env.LANGCACHE_API_KEY;

  if (!serverURL || !cacheId || !apiKey) {
    throw new Error(
      "LangCache configuration is incomplete. " +
        "Ensure LANGCACHE_HOST, LANGCACHE_CACHE_ID, and LANGCACHE_API_KEY are set in .env.local."
    );
  }

  return { serverURL, cacheId, apiKey };
}

export interface AgentMemoryConfig {
  host: string;
  storeId: string;
  apiKey: string;
}

/**
 * Returns validated Agent Memory configuration from environment variables.
 *
 * Required env vars:
 *   AGENT_MEMORY_HOST      — e.g. https://gcp-us-east4.memory.redis.io
 *   AGENT_MEMORY_STORE_ID  — Store ID from Configuration > General settings
 *   AGENT_MEMORY_API_KEY   — API token from Redis Cloud console
 */
export function getAgentMemoryConfig(): AgentMemoryConfig {
  const host = process.env.AGENT_MEMORY_HOST;
  const storeId = process.env.AGENT_MEMORY_STORE_ID;
  const apiKey = process.env.AGENT_MEMORY_API_KEY;

  if (!host || !storeId || !apiKey) {
    throw new Error(
      "Agent Memory configuration is incomplete. " +
        "Ensure AGENT_MEMORY_HOST, AGENT_MEMORY_STORE_ID, and AGENT_MEMORY_API_KEY are set in .env.local."
    );
  }

  return { host, storeId, apiKey };
}
