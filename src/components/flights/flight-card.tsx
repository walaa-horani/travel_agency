"use client";

import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plane, Clock, DollarSign } from "lucide-react";
import { createBooking } from "@/app/bookings/actions";
import { useState } from "react";
import { toast } from "sonner";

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

export function FlightCard({ flight }: { flight: Flight }) {
  const [isBooking, setIsBooking] = useState(false);

  const departureDate = new Date(flight.departure_time);
  const arrivalDate = new Date(flight.arrival_time);

  async function handleBook() {
    setIsBooking(true);
    try {
      const result = await createBooking({ flightId: flight.id, passengerCount: 1 });
      if (result && result.redirectUrl) {
        window.location.href = result.redirectUrl;
      } else {
        toast.error("Failed to generate payment link.");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to book flight";
      toast.error(message);
    } finally {
      setIsBooking(false);
    }
  }

  return (
    <div className="rounded-xl border border-cyan-500/10 bg-surface p-5 transition-colors hover:border-cyan-500/20"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="space-y-3"
        >
          <div className="flex items-center gap-3"
          >
            <Badge variant="outline" className="border-cyan-500/20 text-neon-cyan font-mono"
            >
              {flight.flight_number}
            </Badge>
            <span className="text-sm text-muted-steel"
            >
              {flight.airline}
            </span>
          </div>

          <div className="flex items-center gap-4"
          >
            <div className="text-center"
            >
              <div className="text-2xl font-bold text-off-white"
              >
                {flight.origin}
              </div>
              <div className="text-xs text-muted-steel font-mono"
              >
                {format(departureDate, "HH:mm")}
              </div>
            </div>

            <div className="flex flex-col items-center px-4"
            >
              <Plane className="h-4 w-4 text-neon-cyan rotate-90" />
              <div className="mt-1 text-xs text-muted-steel"
              >
                {format(
                  new Date(arrivalDate.getTime() - departureDate.getTime()),
                  "H'h' mm'm'"
                )}
              </div>
            </div>

            <div className="text-center"
            >
              <div className="text-2xl font-bold text-off-white"
              >
                {flight.destination}
              </div>
              <div className="text-xs text-muted-steel font-mono"
              >
                {format(arrivalDate, "HH:mm")}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs text-muted-steel"
          >
            <div className="flex items-center gap-1"
            >
              <Clock className="h-3 w-3" />
              {format(departureDate, "EEE, MMM d, yyyy")}
            </div>
            <div className="flex items-center gap-1"
            >
              <span className="font-mono"
              >
                {flight.seats_available}
              </span>
              seats left
            </div>
          </div>
        </div>

        <div className="flex flex-col items-end gap-3"
        >
          <div className="text-right"
          >
            <div className="flex items-center gap-1 text-2xl font-bold text-neon-cyan"
            >
              <DollarSign className="h-5 w-5" />
              {flight.price.toFixed(2)}
            </div>
            <div className="text-xs text-muted-steel"
            >
              per person
            </div>
          </div>
          <Button
            onClick={handleBook}
            disabled={isBooking || flight.seats_available === 0}
            className="bg-neon-cyan text-canvas-black hover:bg-neon-cyan/90 active:translate-y-[1px] font-semibold"
          >
            {isBooking ? "Booking..." : flight.seats_available === 0 ? "Sold Out" : "Book Now"}
          </Button>
        </div>
      </div>
    </div>
  );
}
