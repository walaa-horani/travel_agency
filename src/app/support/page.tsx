import { getUserTickets } from "@/app/support/actions";
import { TicketForm } from "@/components/support/ticket-form";
import { TicketList } from "@/components/support/ticket-list";
import { LifeBuoy, Loader2 } from "lucide-react";
import { Suspense } from "react";

async function TicketsContent() {
  const tickets = await getUserTickets();

  return <TicketList tickets={tickets} />;
}

export default function SupportPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 space-y-2">
        <div className="flex items-center gap-2">
          <LifeBuoy className="h-5 w-5 text-neon-cyan" />
          <h1 className="text-2xl font-bold tracking-tight text-off-white">
            Support
          </h1>
        </div>
        <p className="text-muted-steel">
          Need help? Create a support ticket and our team will assist you.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[400px_1fr]">
        <div className="rounded-xl border border-cyan-500/10 bg-surface p-6 h-fit">
          <h2 className="mb-4 text-lg font-semibold text-off-white">
            New Ticket
          </h2>
          <TicketForm />
        </div>

        <div>
          <h2 className="mb-4 text-lg font-semibold text-off-white">
            Your Tickets
          </h2>
          <Suspense
            fallback={
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-neon-cyan" />
              </div>
            }
          >
            <TicketsContent />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
