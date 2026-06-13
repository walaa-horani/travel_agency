import { BookingCard } from "./booking-card";

interface BookingListProps {
  bookings: {
    id: string;
    status: string;
    total_price: number;
    passenger_count: number;
    created_at: string;
    flights: {
      flight_number: string;
      airline: string;
      origin: string;
      destination: string;
      departure_time: string;
      arrival_time: string;
    };
  }[];
}

export function BookingList({ bookings }: BookingListProps) {
  if (bookings.length === 0) {
    return (
      <div className="rounded-xl border border-cyan-500/10 bg-surface p-12 text-center">
        <p className="text-muted-steel">No bookings yet.</p>
        <p className="mt-1 text-sm text-muted-steel/70">
          Search for flights and book your first trip.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {bookings.map((booking) => (
        <BookingCard key={booking.id} booking={booking} />
      ))}
    </div>
  );
}
