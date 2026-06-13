"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { verifyTicket } from "./actions";
import { CheckCircle2, XCircle, Loader2, Plane, AlertCircle } from "lucide-react";
import { format } from "date-fns";

export default function VerifyPage() {
  const searchParams = useSearchParams();
  const ticketId = searchParams.get("ticket");

  const [isVerifying, setIsVerifying] = useState(true);
  const [result, setResult] = useState<{
    success: boolean;
    message: string;
    ticket?: any;
  } | null>(null);

  useEffect(() => {
    async function handleVerify() {
      if (!ticketId) {
        setResult({ success: false, message: "No ticket ID provided." });
        setIsVerifying(false);
        return;
      }

      const res = await verifyTicket(ticketId);
      setResult(res);
      setIsVerifying(false);
    }

    handleVerify();
  }, [ticketId]);

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-surface border border-cyan-500/20 rounded-2xl p-8 shadow-2xl relative overflow-hidden text-center">
        {/* Glow effect */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-1 bg-gradient-to-r from-transparent via-neon-cyan to-transparent opacity-50" />

        {isVerifying ? (
          <div className="py-12 flex flex-col items-center">
            <Loader2 className="h-16 w-16 text-neon-cyan animate-spin mb-6" />
            <h2 className="text-2xl font-bold text-off-white mb-2">Verifying Ticket</h2>
            <p className="text-muted-steel">Please wait while we validate your boarding pass...</p>
          </div>
        ) : result ? (
          <div className="py-6 flex flex-col items-center animate-in fade-in zoom-in duration-300">
            {result.success ? (
              <CheckCircle2 className="h-20 w-20 text-green-400 mb-6" />
            ) : result.ticket ? (
              <AlertCircle className="h-20 w-20 text-yellow-500 mb-6" />
            ) : (
              <XCircle className="h-20 w-20 text-red-500 mb-6" />
            )}

            <h2 className={`text-2xl font-bold mb-3 ${
              result.success ? 'text-green-400' : result.ticket ? 'text-yellow-500' : 'text-red-500'
            }`}>
              {result.success ? 'Verification Successful' : 'Verification Issue'}
            </h2>
            
            <p className="text-muted-steel text-lg mb-8">{result.message}</p>

            {result.ticket && result.ticket.booking && result.ticket.booking.flight && (
              <div className="w-full bg-deep-navy rounded-xl p-5 border border-muted-steel/20 text-left">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs uppercase tracking-wider text-muted-steel">Flight</span>
                  <span className="font-mono font-bold text-neon-cyan">{result.ticket.booking.flight.flight_number}</span>
                </div>
                <div className="flex items-center justify-between mb-4">
                  <div className="text-xl font-bold text-off-white">{result.ticket.booking.flight.origin}</div>
                  <Plane className="h-5 w-5 text-muted-steel/50" />
                  <div className="text-xl font-bold text-off-white">{result.ticket.booking.flight.destination}</div>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-steel">Departure:</span>
                  <span className="text-off-white font-medium">
                    {format(new Date(result.ticket.booking.flight.departure_time), "MMM d, HH:mm")}
                  </span>
                </div>
                <div className="mt-4 pt-4 border-t border-muted-steel/20 flex justify-between items-center">
                  <span className="text-muted-steel text-sm">Ticket No:</span>
                  <span className="font-mono text-xs text-muted-steel bg-canvas-black px-2 py-1 rounded">{result.ticket.ticket_number}</span>
                </div>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
