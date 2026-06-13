/**
 * Admin Data Access Layer (DAL).
 *
 * Centralizes the "is the current user an admin?" check so every protected
 * page, layout, and Server Action verifies authorization the same way —
 * the pattern Next.js recommends for keeping auth checks close to the data.
 *
 * This module is server-only by construction: it imports the Supabase server
 * client, which reads cookies via `next/headers` and cannot run on the client.
 *
 * Authorization model: a user is an admin iff their `profiles.role = 'admin'`.
 * The same rule is enforced in the database by RLS + `public.is_admin()`
 * (see supabase/admin.sql), so even if a check here were bypassed, the
 * database would still refuse to return or mutate other users' tickets.
 */

import { cache } from "react";
import type { User } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/**
 * The authenticated Supabase user for this request, or null.
 * Memoized per-request with React `cache` so repeated calls (navbar + page +
 * action) don't re-validate the session multiple times.
 */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

/**
 * Whether the current user is an admin. Reads the caller's OWN profile row,
 * which is allowed under the existing "Users can view own profile" RLS policy.
 */
export const isAdmin = cache(async (): Promise<boolean> => {
  const user = await getCurrentUser();
  if (!user) return false;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (error) {
    console.error("[admin] Failed to read profile role:", error.message);
    return false;
  }

  return data?.role === "admin";
});

/**
 * Guard for admin PAGES and LAYOUTS. Redirects unauthenticated users to login
 * and non-admins to the home page, otherwise returns the admin user.
 */
export async function requireAdmin(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/auth/login?next=/admin/support");
  }
  if (!(await isAdmin())) {
    redirect("/");
  }
  return user;
}

/**
 * Guard for admin SERVER ACTIONS. Throws instead of redirecting so the caller
 * surfaces a clear error (e.g. a toast) rather than navigating. Server Actions
 * are reachable via direct POST, so this check is mandatory, not optional.
 */
export async function assertAdmin(): Promise<User> {
  const user = await getCurrentUser();
  if (!user || !(await isAdmin())) {
    throw new Error("Forbidden: admin access required.");
  }
  return user;
}
