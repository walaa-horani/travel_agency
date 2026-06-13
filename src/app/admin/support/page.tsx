import { Suspense } from "react";
import { ShieldCheck, Loader2 } from "lucide-react";
import { requireAdmin } from "@/lib/auth/admin";
import { getAllTickets } from "@/app/admin/support/actions";
import { AdminSupportDashboard } from "@/components/admin/admin-support-dashboard";

export const metadata = {
  title: "Support Admin — AeroMind",
};

// Tickets change as users file them; always render fresh.
export const dynamic = "force-dynamic";

async function TicketsContent() {
  const tickets = await getAllTickets();
  return <AdminSupportDashboard tickets={tickets} />;
}

export default async function AdminSupportPage() {
  // Belt-and-suspenders with the layout guard.
  await requireAdmin();

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 space-y-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-neon-cyan" />
          <h1 className="text-2xl font-bold tracking-tight text-off-white">
            Support Admin
          </h1>
        </div>
        <p className="text-muted-steel">
          Triage and resolve customer tickets. Status changes sync to the AI
          agent in real time.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="flex items-center justify-center py-24">
            <Loader2 className="h-8 w-8 animate-spin text-neon-cyan" />
          </div>
        }
      >
        <TicketsContent />
      </Suspense>
    </div>
  );
}
