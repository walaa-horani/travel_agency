"use client";

import { QRCodeSVG } from "qrcode.react";
import { Plane, Calendar, CreditCard, User, Info, ExternalLink, Lock, CheckCircle2, Loader2 } from "lucide-react";
import { format } from "date-fns";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { performCheckIn } from "@/app/dashboard/tickets/actions";
import { toast } from "sonner";
import { CheckInModal } from "./check-in-modal";

interface TicketCardProps {
  ticket: {
    id: string;
    ticket_number: string;
    status: string;
    seat_number?: string;
    created_at: string;
    booking: {
      passenger_count: number;
      flight: {
        airline: string;
        flight_number: string;
        origin: string;
        destination: string;
        departure_time: string;
      };
    };
  };
  userName: string;
}

export function TicketCard({ ticket, userName }: TicketCardProps) {
  const { flight, passenger_count } = ticket.booking;
  const departureDate = new Date(flight.departure_time);
  const now = Date.now();
  const hoursUntilFlight = (departureDate.getTime() - now) / (1000 * 60 * 60);
  const isTooEarly = hoursUntilFlight > 24;

  const ticketUrl = typeof window !== "undefined" 
    ? `${window.location.origin}/verify?ticket=${ticket.id}`
    : `http://localhost:3000/verify?ticket=${ticket.id}`;

  const handleCheckInSuccess = () => {
    // The server action revalidates the path, but we can do any local state updates here if needed.
    // The page will automatically refresh with the new active state.
  };

  return (
    <div className="relative overflow-hidden rounded-2xl bg-deep-navy border border-muted-steel/30 shadow-xl max-w-2xl w-full mx-auto flex flex-col md:flex-row group transition-all hover:border-neon-cyan/50">
      {/* Decorative neon accents */}
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-neon-cyan via-electric-indigo to-magenta-pink opacity-80" />
      <div className="absolute -top-24 -right-24 w-48 h-48 bg-neon-cyan/10 rounded-full blur-3xl pointer-events-none group-hover:bg-neon-cyan/20 transition-all duration-500" />
      
      {/* Main ticket content */}
      <div className="flex-1 p-6 md:p-8 flex flex-col justify-between border-b md:border-b-0 md:border-r border-dashed border-muted-steel/50">
        <div className="flex justify-between items-start mb-6">
          <div>
            <div className="flex items-center gap-2 text-magenta-pink mb-1">
              <Plane className="h-5 w-5" />
              <span className="font-semibold tracking-wider uppercase text-sm">
                Boarding Pass
              </span>
            </div>
            <h2 className="text-2xl font-bold text-off-white">{flight.airline}</h2>
            <p className="text-muted-steel font-mono text-sm mt-1">Flight {flight.flight_number}</p>
          </div>
          <div className="text-right">
            <div className={`inline-flex px-3 py-1 rounded-full text-xs font-semibold tracking-wide uppercase ${
              ticket.status === 'active' 
                ? 'bg-neon-cyan/20 text-neon-cyan border border-neon-cyan/30' 
                : 'bg-red-500/20 text-red-400 border border-red-500/30'
            }`}>
              {ticket.status}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-y-6 gap-x-4 mb-6">
          <div className="space-y-1">
            <p className="text-xs text-muted-steel uppercase tracking-wider">Origin</p>
            <p className="text-xl font-bold text-off-white">{flight.origin}</p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-muted-steel uppercase tracking-wider">Destination</p>
            <p className="text-xl font-bold text-off-white">{flight.destination}</p>
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-1 text-xs text-muted-steel uppercase tracking-wider">
              <Calendar className="h-3 w-3" /> Departure
            </div>
            <p className="font-medium text-off-white">{format(departureDate, "MMM dd, yyyy")}</p>
            <p className="text-sm text-muted-steel">{format(departureDate, "HH:mm")}</p>
          </div>
          <div className="flex justify-between items-end">
            <div className="space-y-1">
              <div className="flex items-center gap-1 text-xs text-muted-steel uppercase tracking-wider">
                <User className="h-3 w-3" /> Passenger
              </div>
              <p className="font-medium text-off-white truncate">{userName}</p>
              <p className="text-sm text-muted-steel">{passenger_count} Seat{passenger_count > 1 ? 's' : ''}</p>
            </div>
            {(ticket.status === 'active' || ticket.status === 'boarded') && ticket.seat_number && (
              <div className="flex flex-col items-center">
                <div className="w-10 h-10 rounded-full bg-neon-cyan/10 border border-neon-cyan/20 flex items-center justify-center mb-1">
                  <span className="font-mono font-bold text-neon-cyan">{ticket.seat_number}</span>
                </div>
                <div className="text-xs text-neon-cyan uppercase tracking-wider">Seat</div>
              </div>
            )}
          </div>
        </div>

        <div className="pt-4 border-t border-muted-steel/20 flex justify-between items-center text-sm">
          <div className="flex items-center gap-2 text-muted-steel">
            <Info className="h-4 w-4 text-electric-indigo" />
            <span>Gate closes 30 mins before departure</span>
          </div>
        </div>
      </div>

      {/* QR Code Section */}
      <div className="w-full md:w-64 bg-deep-navy/50 p-6 md:p-8 flex flex-col items-center justify-center relative">
        {/* Cutout circles for realism */}
        <div className="absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 bg-dark-bg rounded-full hidden md:block" />
        <div className="absolute left-1/2 -top-3 -translate-x-1/2 w-6 h-6 bg-dark-bg rounded-full md:hidden" />
        <div className="absolute left-1/2 -bottom-3 -translate-x-1/2 w-6 h-6 bg-dark-bg rounded-full md:hidden" />
        
        {ticket.status === 'pending' ? (
          <div className="flex flex-col items-center justify-center text-center mt-2 mb-4 h-[180px]">
            {isTooEarly ? (
              <>
                <div className="bg-canvas-black/50 p-4 rounded-full mb-3 border border-muted-steel/20">
                  <Lock className="h-8 w-8 text-muted-steel" />
                </div>
                <p className="text-sm text-off-white font-medium">Check-in locked</p>
                <p className="text-xs text-muted-steel mt-2">
                  Online Check-in opens 24 hours before departure.
                </p>
                <Button disabled variant="outline" className="mt-4 border-muted-steel/20 text-muted-steel">
                  Perform Online Check-in
                </Button>
              </>
            ) : (
              <>
                <div className="bg-neon-cyan/10 p-4 rounded-full mb-3 border border-neon-cyan/20">
                  <Plane className="h-8 w-8 text-neon-cyan" />
                </div>
                <p className="text-sm text-off-white font-medium">Check-in open!</p>
                <p className="text-xs text-muted-steel mt-2 mb-4">
                  You can now generate your boarding pass.
                </p>
                <CheckInModal ticketId={ticket.id} flightId={flight.flight_number} onSuccess={handleCheckInSuccess}>
                  <Button className="bg-neon-cyan text-canvas-black hover:bg-neon-cyan/90 w-full">
                    Perform Online Check-in
                  </Button>
                </CheckInModal>
              </>
            )}
          </div>
        ) : ticket.status === 'boarded' ? (
          <div className="flex flex-col items-center justify-center text-center mt-2 mb-4 h-[180px]">
             <div className="bg-red-500/10 p-4 rounded-full mb-3 border border-red-500/20">
              <CheckCircle2 className="h-10 w-10 text-red-500" />
            </div>
            <p className="text-xl text-red-500 font-bold tracking-widest uppercase">Boarded</p>
            <p className="text-xs text-muted-steel mt-2">
              Have a great flight!
            </p>
          </div>
        ) : (
          <>
            <p className="text-xs text-muted-steel uppercase tracking-widest mb-4 font-semibold text-center">
              Scan or click <br/> to verify
            </p>
            
            <Link href={`/verify?ticket=${ticket.id}`} target="_blank" className="relative group/qr">
              <div className="bg-white p-3 rounded-xl shadow-lg transform group-hover:scale-105 transition-transform duration-300">
                <QRCodeSVG 
                  value={ticketUrl}
                  size={140}
                  level="H"
                  includeMargin={false}
                  className="text-deep-navy"
                />
                <div className="absolute inset-0 bg-black/40 rounded-xl opacity-0 group-hover/qr:opacity-100 transition-opacity duration-300 flex items-center justify-center backdrop-blur-[1px]">
                  <ExternalLink className="h-8 w-8 text-white" />
                </div>
              </div>
            </Link>
          </>
        )}
        
        <div className="mt-6 text-center w-full">
          <p className="text-xs text-muted-steel uppercase tracking-wider mb-1">Ticket No.</p>
          <p className="font-mono text-neon-cyan text-sm break-all font-semibold tracking-widest">{ticket.ticket_number}</p>
        </div>
      </div>
    </div>
  );
}
