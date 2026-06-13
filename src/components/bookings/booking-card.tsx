"use client";

import { useState } from "react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cancelBooking } from "@/app/bookings/actions";
import { Plane, Clock, AlertTriangle, Ticket } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";

interface BookingCardProps {
  booking: {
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
  };
}

export function BookingCard({ booking }: BookingCardProps) {
  const [isCancelling, setIsCancelling] = useState(false);

  const flight = booking.flights;
  const departureDate = new Date(flight.departure_time);
  const arrivalDate = new Date(flight.arrival_time);

  async function handleCancel() {
    setIsCancelling(true);
    try {
      await cancelBooking(booking.id);
      toast.success("Booking cancelled successfully");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to cancel booking";
      toast.error(message);
    } finally {
      setIsCancelling(false);
    }
  }

  const isCancelled = booking.status === "cancelled";

  return (
    <div className="rounded-xl border border-cyan-500/10 bg-surface p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <Badge
              variant="outline"
              className={`font-mono ${
                isCancelled
                  ? "border-red-500/20 text-red-400"
                  : "border-cyan-500/20 text-neon-cyan"
              }`}
            >
              {flight.flight_number}
            </Badge>
            <span className="text-sm text-muted-steel">{flight.airline}</span>
            <Badge
              variant="outline"
              className={`${
                isCancelled
                  ? "border-red-500/20 bg-red-500/10 text-red-400"
                  : "border-green-500/20 bg-green-500/10 text-green-400"
              }`}
            >
              {booking.status}
            </Badge>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-off-white">
                {flight.origin}
              </div>
              <div className="text-xs text-muted-steel font-mono">
                {format(departureDate, "HH:mm")}
              </div>
            </div>
            <div className="flex flex-col items-center px-4">
              <Plane className="h-4 w-4 text-neon-cyan rotate-90" />
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-off-white">
                {flight.destination}
              </div>
              <div className="text-xs text-muted-steel font-mono">
                {format(arrivalDate, "HH:mm")}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs text-muted-steel">
            <div className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {format(departureDate, "EEE, MMM d, yyyy")}
            </div>
            <div className="font-mono">
              {booking.passenger_count}{" "}
              {booking.passenger_count === 1 ? "passenger" : "passengers"}
            </div>
          </div>
        </div>

        <div className="flex flex-col items-end gap-3">
          <div className="text-right">
            <div className="text-2xl font-bold text-neon-cyan">
              ${booking.total_price.toFixed(2)}
            </div>
            <div className="text-xs text-muted-steel">Total paid</div>
          </div>
          {!isCancelled && (
            <div className="flex gap-2">
              <Button asChild variant="outline" className="border-neon-cyan/20 text-neon-cyan hover:bg-neon-cyan/10">
                <Link href="/dashboard/tickets">
                  <Ticket className="mr-2 h-4 w-4" />
                  View E-Ticket
                </Link>
              </Button>
              <Button
                variant="outline"
                onClick={handleCancel}
                disabled={isCancelling}
                className="border-red-500/20 text-red-400 hover:bg-red-500/10 hover:text-red-300"
              >
                <AlertTriangle className="mr-2 h-4 w-4" />
                {isCancelling ? "Cancelling..." : "Cancel"}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
