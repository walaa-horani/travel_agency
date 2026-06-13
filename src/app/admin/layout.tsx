import { requireAdmin } from "@/lib/auth/admin";

/**
 * Server-side gate for every route under /admin. `requireAdmin()` redirects
 * non-admins before any admin UI renders. Each page and Server Action still
 * re-checks authorization (defense in depth) since layouts don't re-run on
 * client-side navigations.
 */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdmin();
  return children;
}
