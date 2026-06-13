import { getUserBookings } from "@/app/bookings/actions";
import { BookingList } from "@/components/bookings/booking-list";
import { Calendar, Loader2 } from "lucide-react";
import { Suspense } from "react";

async function BookingsContent() {
  const bookings = await getUserBookings();

  return <BookingList bookings={bookings} />;
}

export default function BookingsPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 space-y-2">
        <div className="flex items-center gap-2">
          <Calendar className="h-5 w-5 text-neon-cyan" />
          <h1 className="text-2xl font-bold tracking-tight text-off-white">
            My Bookings
          </h1>
        </div>
        <p className="text-muted-steel">
          Manage your upcoming and past flight reservations.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-neon-cyan" />
          </div>
        }
      >
        <BookingsContent />
      </Suspense>
    </div>
  );
}
