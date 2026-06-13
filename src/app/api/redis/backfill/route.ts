/**
 * POST /api/redis/backfill
 *
 * Bulk-indexes all existing Supabase flights and support tickets into the
 * Redis Vector Search indexes. Run once after setup (or anytime to repair
 * drift). Requires an authenticated user.
 */

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { backfillRedisFromSupabase } from "@/lib/redis/sync";

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await backfillRedisFromSupabase(supabase);
    return NextResponse.json({
      ok: true,
      indexed: result,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[Backfill] Failed:", message);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
