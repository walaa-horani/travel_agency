import { FlightCard } from "./flight-card";

interface Flight {
  id: string;
  flight_number: string;
  airline: string;
  origin: string;
  destination: string;
  departure_time: string;
  arrival_time: string;
  price: number;
  seats_available: number;
  status: string;
}

interface FlightListProps {
  flights: Flight[];
}

export function FlightList({ flights }: FlightListProps) {
  if (flights.length === 0) {
    return (
      <div className="rounded-xl border border-cyan-500/10 bg-surface p-12 text-center"
      >
        <p className="text-muted-steel"
        >
          No flights found matching your criteria.
        </p>
        <p className="mt-1 text-sm text-muted-steel/70"
        >
          Try adjusting your search filters.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3"
    >
      {flights.map((flight) => (
        <FlightCard key={flight.id} flight={flight} />
      ))}
    </div>
  );
}
