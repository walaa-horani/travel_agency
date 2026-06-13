import { Suspense } from "react";
import { searchFlights } from "@/app/flights/actions";
import { SearchForm } from "@/components/flights/search-form";
import { FlightList } from "@/components/flights/flight-list";
import { Plane, Loader2 } from "lucide-react";

interface FlightsPageProps {
  searchParams: Promise<{
    origin?: string;
    destination?: string;
    date?: string;
  }>;
}

async function FlightResults({
  searchParams,
}: {
  searchParams: { origin?: string; destination?: string; date?: string };
}) {
  const flights = await searchFlights(searchParams);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-off-white">
          {flights.length} {flights.length === 1 ? "flight" : "flights"} found
        </h2>
      </div>
      <FlightList flights={flights} />
    </div>
  );
}

export default async function FlightsPage({ searchParams }: FlightsPageProps) {
  const params = await searchParams;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 space-y-2">
        <div className="flex items-center gap-2">
          <Plane className="h-5 w-5 text-neon-cyan" />
          <h1 className="text-2xl font-bold tracking-tight text-off-white">
            Find Flights
          </h1>
        </div>
        <p className="text-muted-steel">
          Search and book flights to your next destination.
        </p>
      </div>

      <div className="mb-8">
        <SearchForm />
      </div>

      <Suspense
        fallback={
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-neon-cyan" />
          </div>
        }
      >
        <FlightResults searchParams={params} />
      </Suspense>
    </div>
  );
}
