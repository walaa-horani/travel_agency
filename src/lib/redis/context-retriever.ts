/**
 * ============================================================================
 * MILESTONE 1: CONTEXT RETRIEVER (Data Discovery)
 * ============================================================================
 *
 * WHAT THIS DOES:
 * The Context Retriever acts as a semantic bridge between your raw Supabase
 * relational schema and the AI agent. Instead of the agent guessing table names
 * and column names, we explicitly map them to "Business Entities" with rich
 * descriptions, example queries, and MCP-compatible tool definitions.
 *
 * WHY THIS MATTERS:
 * - Prevents hallucination: The agent knows exactly which tables exist and
 *   what they mean.
 * - Enables natural language to structured data: A user says "find me flights
 *   to Berlin" and the agent knows to query the `flights` entity with
 *   `destination = 'BER'`.
 * - Self-documenting: The schema lives in Redis JSON, not buried in SQL DDL.
 *
 * CONCEPT:
 * We store a "business schema" in Redis as a JSON document. Each entity
 * (Flight, Booking, User, SupportTicket) has:
 *   - A human-readable description
 *   - A list of attributes with types and descriptions
 *   - A list of example natural language queries mapped to structured filters
 *   - MCP tool definitions (name, description, parameters)
 *
 * The AI agent reads this schema at the start of each conversation and uses
 * it to decide which "tools" to invoke.
 */

import { getRedisClient } from "@/lib/redis/client";

export interface BusinessEntityAttribute {
  name: string;
  type: "string" | "number" | "datetime" | "boolean" | "uuid" | "enum";
  description: string;
  filterable: boolean;
  enumValues?: string[];
}

export interface BusinessEntity {
  name: string;
  description: string;
  tableName: string;
  attributes: BusinessEntityAttribute[];
  exampleQueries: string[];
  mcpToolName: string;
  mcpToolDescription: string;
}

export interface BusinessSchema {
  version: string;
  entities: BusinessEntity[];
  relationships: {
    from: string;
    to: string;
    type: "one-to-one" | "one-to-many" | "many-to-many";
    description: string;
  }[];
}

/**
 * The canonical business schema for AeroMind.
 * This is derived from our Supabase schema but expressed in language the AI
 * understands natively.
 */
export const AEROMIND_BUSINESS_SCHEMA: BusinessSchema = {
  version: "1.0.0",
  entities: [
    {
      name: "Flight",
      description:
        "A scheduled airline flight between two airports. Contains pricing, availability, and timing information.",
      tableName: "flights",
      attributes: [
        {
          name: "flight_number",
          type: "string",
          description: "Airline flight code, e.g. 'AA101'",
          filterable: true,
        },
        {
          name: "airline",
          type: "string",
          description: "Operating airline, e.g. 'American Airlines'",
          filterable: true,
        },
        {
          name: "origin",
          type: "string",
          description: "Departure airport IATA code, e.g. 'JFK'",
          filterable: true,
        },
        {
          name: "destination",
          type: "string",
          description: "Arrival airport IATA code, e.g. 'LAX'",
          filterable: true,
        },
        {
          name: "departure_time",
          type: "datetime",
          description: "Scheduled departure in UTC",
          filterable: true,
        },
        {
          name: "arrival_time",
          type: "datetime",
          description: "Scheduled arrival in UTC",
          filterable: true,
        },
        {
          name: "price",
          type: "number",
          description: "Ticket price in USD",
          filterable: true,
        },
        {
          name: "seats_available",
          type: "number",
          description: "Remaining seats for booking",
          filterable: true,
        },
        {
          name: "status",
          type: "enum",
          description: "Current flight status",
          filterable: true,
          enumValues: ["scheduled", "delayed", "cancelled", "boarding"],
        },
      ],
      exampleQueries: [
        "Find flights from JFK to LAX tomorrow",
        "Show me the cheapest flight to Berlin",
        "Which flights have more than 10 seats available?",
        "List all Emirates flights departing after 6 PM",
      ],
      mcpToolName: "search_flights",
      mcpToolDescription:
        "Search for available flights by origin, destination, date, airline, price range, or seat availability.",
    },
    {
      name: "Booking",
      description:
        "A user reservation for one or more passengers on a specific flight. Tracks status, total cost, and passenger count.",
      tableName: "bookings",
      attributes: [
        {
          name: "id",
          type: "uuid",
          description: "Unique booking identifier",
          filterable: true,
        },
        {
          name: "user_id",
          type: "uuid",
          description: "The customer who made the booking",
          filterable: true,
        },
        {
          name: "flight_id",
          type: "uuid",
          description: "The flight being booked",
          filterable: true,
        },
        {
          name: "status",
          type: "enum",
          description: "Booking lifecycle state",
          filterable: true,
          enumValues: ["confirmed", "cancelled", "pending"],
        },
        {
          name: "total_price",
          type: "number",
          description: "Total amount paid in USD",
          filterable: true,
        },
        {
          name: "passenger_count",
          type: "number",
          description: "Number of passengers on this booking",
          filterable: true,
        },
        {
          name: "created_at",
          type: "datetime",
          description: "When the booking was created",
          filterable: true,
        },
      ],
      exampleQueries: [
        "Show my upcoming bookings",
        "How much did I spend on flights last month?",
        "Cancel my booking for flight AA101",
        "How many passengers are on booking XYZ?",
      ],
      mcpToolName: "manage_bookings",
      mcpToolDescription:
        "Retrieve, create, or cancel bookings for the authenticated user.",
    },
    {
      name: "UserProfile",
      description:
        "Extended profile information for an authenticated user, linked to Supabase Auth.",
      tableName: "profiles",
      attributes: [
        {
          name: "id",
          type: "uuid",
          description: "Matches auth.users id",
          filterable: true,
        },
        {
          name: "full_name",
          type: "string",
          description: "User display name",
          filterable: true,
        },
        {
          name: "avatar_url",
          type: "string",
          description: "Profile picture URL",
          filterable: false,
        },
        {
          name: "created_at",
          type: "datetime",
          description: "Account creation date",
          filterable: true,
        },
      ],
      exampleQueries: [
        "What is my profile information?",
        "Update my display name to John Doe",
      ],
      mcpToolName: "get_user_profile",
      mcpToolDescription:
        "Retrieve or update the current user's profile information.",
    },
    {
      name: "SupportTicket",
      description:
        "A customer support request submitted by a user. Tracks subject, message, priority, and resolution status.",
      tableName: "support_tickets",
      attributes: [
        {
          name: "id",
          type: "uuid",
          description: "Unique ticket identifier",
          filterable: true,
        },
        {
          name: "user_id",
          type: "uuid",
          description: "The user who submitted the ticket",
          filterable: true,
        },
        {
          name: "subject",
          type: "string",
          description: "Short summary of the issue",
          filterable: true,
        },
        {
          name: "message",
          type: "string",
          description: "Detailed description of the issue",
          filterable: true,
        },
        {
          name: "status",
          type: "enum",
          description: "Ticket resolution state",
          filterable: true,
          enumValues: ["open", "in_progress", "resolved", "closed"],
        },
        {
          name: "priority",
          type: "enum",
          description: "Urgency level",
          filterable: true,
          enumValues: ["low", "medium", "high", "critical"],
        },
        {
          name: "created_at",
          type: "datetime",
          description: "When the ticket was submitted",
          filterable: true,
        },
      ],
      exampleQueries: [
        "What is the status of my support ticket about baggage?",
        "Create a high-priority ticket for a flight cancellation",
        "List all my open support tickets",
      ],
      mcpToolName: "manage_support_tickets",
      mcpToolDescription:
        "Create, retrieve, or update support tickets for the authenticated user.",
    },
  ],
  relationships: [
    {
      from: "UserProfile",
      to: "Booking",
      type: "one-to-many",
      description: "A user can have multiple flight bookings.",
    },
    {
      from: "Booking",
      to: "Flight",
      type: "one-to-many",
      description: "Each booking references exactly one flight.",
    },
    {
      from: "UserProfile",
      to: "SupportTicket",
      type: "one-to-many",
      description: "A user can submit multiple support tickets.",
    },
  ],
};

const SCHEMA_KEY = "aeromind:business_schema";

/**
 * Stores the business schema in Redis JSON.
 * Call this once during app initialization or when the schema changes.
 */
export async function storeBusinessSchema(): Promise<void> {
  const redis = await getRedisClient();
  await redis.json.set(SCHEMA_KEY, "$", AEROMIND_BUSINESS_SCHEMA as unknown as import("redis").RedisJSON);
  await redis.expire(SCHEMA_KEY, 60 * 60 * 24 * 30); // 30 days
}

/**
 * Retrieves the business schema from Redis.
 * The AI agent calls this at the start of each conversation to understand
 * what data is available and how to query it.
 */
export async function getBusinessSchema(): Promise<BusinessSchema> {
  const redis = await getRedisClient();
  const schema = await redis.json.get(SCHEMA_KEY);
  if (!schema) {
    await storeBusinessSchema();
    return AEROMIND_BUSINESS_SCHEMA;
  }
  return schema as unknown as BusinessSchema;
}

/**
 * Returns the MCP tool definitions as a JSON string that can be injected
 * directly into an LLM system prompt.
 */
export async function getMcpToolsJson(): Promise<string> {
  const schema = await getBusinessSchema();
  const tools = schema.entities.map((entity) => ({
    name: entity.mcpToolName,
    description: entity.mcpToolDescription,
    parameters: {
      type: "object",
      properties: Object.fromEntries(
        entity.attributes
          .filter((a) => a.filterable)
          .map((a) => [
            a.name,
            {
              type:
                a.type === "number"
                  ? "number"
                  : a.type === "datetime"
                  ? "string"
                  : a.type === "boolean"
                  ? "boolean"
                  : "string",
              description: a.description,
              ...(a.enumValues ? { enum: a.enumValues } : {}),
            },
          ])
      ),
    },
  }));
  return JSON.stringify(tools, null, 2);
}

/**
 * Given a natural language query, returns the most relevant business entity
 * and a suggested structured filter. This is a lightweight "router" that
 * helps the agent decide which MCP tool to call.
 */
export async function resolveEntityForQuery(
  query: string
): Promise<{
  entity: BusinessEntity | null;
  confidence: number;
  suggestedFilters: Record<string, unknown>;
}> {
  const schema = await getBusinessSchema();

  // Simple keyword-based routing (production: use embeddings + vector search)
  const lowerQuery = query.toLowerCase();
  let bestEntity: BusinessEntity | null = null;
  let bestScore = 0;

  for (const entity of schema.entities) {
    let score = 0;
    // Check entity name
    if (lowerQuery.includes(entity.name.toLowerCase())) score += 3;
    // Check table name
    if (lowerQuery.includes(entity.tableName.toLowerCase())) score += 2;
    // Check example queries
    for (const example of entity.exampleQueries) {
      const words = example.toLowerCase().split(/\s+/);
      for (const word of words) {
        if (word.length > 3 && lowerQuery.includes(word)) score += 0.5;
      }
    }
    // Check attribute names
    for (const attr of entity.attributes) {
      if (lowerQuery.includes(attr.name.toLowerCase())) score += 1;
    }

    if (score > bestScore) {
      bestScore = score;
      bestEntity = entity;
    }
  }

  // Extract simple filters from the query
  const filters: Record<string, unknown> = {};
  if (bestEntity) {
    for (const attr of bestEntity.attributes) {
      // Very naive extraction — production would use NER or LLM function calling
      if (attr.type === "string" && attr.filterable) {
        const match = lowerQuery.match(
          new RegExp(`${attr.name.replace(/_/g, " ")}\\s+(?:is\\s+)?['"]?([a-z0-9]+)['"]?`, "i")
        );
        if (match) filters[attr.name] = match[1].toUpperCase();
      }
    }
  }

  return {
    entity: bestEntity,
    confidence: Math.min(bestScore / 5, 1),
    suggestedFilters: filters,
  };
}
