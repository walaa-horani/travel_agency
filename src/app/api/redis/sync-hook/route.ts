/**
 * POST /api/redis/sync-hook
 *
 * Receives Supabase Database Webhook events and keeps Redis Vector Search in
 * sync automatically — so flights/tickets added or changed DIRECTLY in
 * Supabase (dashboard, SQL, external services) index themselves with no
 * manual backfill.
 *
 * Supabase sends one POST per row change with this body shape:
 *   {
 *     "type": "INSERT" | "UPDATE" | "DELETE",
 *     "table": "flights" | "support_tickets",
 *     "schema": "public",
 *     "record": { ...new row... } | null,        // null on DELETE
 *     "old_record": { ...previous row... } | null // null on INSERT
 *   }
 *
 * SECURITY:
 *   The webhook must send a shared secret header `x-webhook-secret` that
 *   matches REDIS_SYNC_WEBHOOK_SECRET. Requests without it are rejected, so
 *   this public endpoint can't be abused to poison the index.
 */

import { NextResponse, type NextRequest } from "next/server";
import {
  syncFlightToRedis,
  syncTicketToRedis,
  deleteFlightFromRedis,
  deleteTicketFromRedis,
} from "@/lib/redis/sync";

interface WebhookPayload {
  type: "INSERT" | "UPDATE" | "DELETE";
  table: string;
  schema?: string;
  record: Record<string, unknown> | null;
  old_record: Record<string, unknown> | null;
}

export async function POST(req: NextRequest) {
  // 1. Authenticate the webhook via shared secret.
  const expected = process.env.REDIS_SYNC_WEBHOOK_SECRET;
  if (!expected) {
    console.error("[SyncHook] REDIS_SYNC_WEBHOOK_SECRET is not configured.");
    return NextResponse.json(
      { ok: false, error: "Webhook secret not configured on server." },
      { status: 500 }
    );
  }
  if (req.headers.get("x-webhook-secret") !== expected) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  // 2. Parse the event.
  let payload: WebhookPayload;
  try {
    payload = (await req.json()) as WebhookPayload;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const { type, table, record, old_record } = payload;

  // 3. Route to the correct sync function. Errors are swallowed inside the
  //    sync helpers (they log + return false), so a transient Redis problem
  //    never makes Supabase retry-storm this endpoint.
  try {
    if (table === "flights") {
      if (type === "DELETE") {
        const id = old_record?.id as string | undefined;
        if (id) await deleteFlightFromRedis(id);
      } else if (record) {
        await syncFlightToRedis(
          record as unknown as Parameters<typeof syncFlightToRedis>[0]
        );
      }
    } else if (table === "support_tickets") {
      if (type === "DELETE") {
        const id = old_record?.id as string | undefined;
        if (id) await deleteTicketFromRedis(id);
      } else if (record) {
        await syncTicketToRedis(
          record as unknown as Parameters<typeof syncTicketToRedis>[0]
        );
      }
    } else {
      // Unknown table — acknowledge so Supabase doesn't retry.
      return NextResponse.json({ ok: true, skipped: `table ${table} not synced` });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[SyncHook] Failed:", message);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, type, table });
}
