"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { performCheckIn, getOccupiedSeats } from "@/app/dashboard/tickets/actions";
import { toast } from "sonner";
import { Loader2, ShieldCheck, Armchair } from "lucide-react";

interface CheckInModalProps {
  children: React.ReactNode;
  ticketId: string;
  flightId: string;
  onSuccess: () => void;
}

export function CheckInModal({ children, ticketId, flightId, onSuccess }: CheckInModalProps) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [isLoading, setIsLoading] = useState(false);
  
  // Step 1 State
  const [passportNumber, setPassportNumber] = useState("");
  const [passportExpiry, setPassportExpiry] = useState("");
  const [securityCleared, setSecurityCleared] = useState(false);

  // Step 2 State
  const [seatNumber, setSeatNumber] = useState("");
  const [occupiedSeats, setOccupiedSeats] = useState<string[]>([]);
  const [fetchingSeats, setFetchingSeats] = useState(false);
  const [activeFilter, setActiveFilter] = useState<"all" | "first" | "business" | "economy">("all");

  // Reset state when modal opens
  useEffect(() => {
    if (open) {
      setStep(1);
      setPassportNumber("");
      setPassportExpiry("");
      setSecurityCleared(false);
      setSeatNumber("");
      setActiveFilter("all");
      
      // Fetch occupied seats
      setFetchingSeats(true);
      getOccupiedSeats(flightId).then((seats) => {
        setOccupiedSeats(seats);
        setFetchingSeats(false);
      }).catch(() => {
        setFetchingSeats(false);
      });
    }
  }, [open, flightId]);

  const handleNextStep = () => {
    if (!passportNumber || !passportExpiry) {
      toast.error("Please fill in your passport details.");
      return;
    }
    if (!securityCleared) {
      toast.error("You must agree to the security declaration.");
      return;
    }
    setStep(2);
  };

  const handleSubmit = async () => {
    if (!seatNumber) {
      toast.error("Please select a seat.");
      return;
    }

    setIsLoading(true);
    try {
      await performCheckIn({
        ticketId,
        passportNumber,
        passportExpiry,
        seatNumber,
        securityCleared,
      });
      toast.success("Check-in successful! Your boarding pass is ready.");
      setOpen(false);
      onSuccess();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to perform check-in.";
      toast.error(message);
      
      if (message.includes("taken by another passenger")) {
        // Seat conflict! Auto-refresh the seat map so the stolen seat is grayed out
        setFetchingSeats(true);
        getOccupiedSeats(flightId).then((seats) => {
          setOccupiedSeats(seats);
          setFetchingSeats(false);
          setSeatNumber(""); // clear their selection
        }).catch(() => {
          setFetchingSeats(false);
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const renderSeatMap = () => {
    if (fetchingSeats) {
      return (
        <div className="flex justify-center items-center h-48">
          <Loader2 className="h-8 w-8 animate-spin text-neon-cyan" />
        </div>
      );
    }

    // Generate a visual representation of 10 rows
    const rows = Array.from({ length: 10 }, (_, i) => i + 1);
    const columnsLeft = ["A", "B", "C"];
    const columnsRight = ["D", "E", "F"];

    const renderSeat = (row: number, col: string) => {
      const seatId = `${row}${col}`;
      const isOccupied = occupiedSeats.includes(seatId);
      const isSelected = seatNumber === seatId;
      const seatClass = row <= 2 ? "first" : row <= 4 ? "business" : "economy";
      
      const isFilteredOut = activeFilter !== "all" && activeFilter !== seatClass;

      let bgClass = "";
      if (isOccupied) {
        bgClass = "bg-muted-steel/10 text-muted-steel/30 cursor-not-allowed border border-muted-steel/10";
      } else if (isSelected) {
        bgClass = "bg-neon-cyan text-canvas-black font-bold scale-110 shadow-[0_0_15px_rgba(0,229,255,0.7)] border border-white z-10";
      } else {
        if (seatClass === "first") {
          bgClass = "bg-electric-indigo/20 border border-electric-indigo/60 text-electric-indigo hover:bg-electric-indigo/40 hover:shadow-[0_0_10px_rgba(138,43,226,0.5)] hover:text-white";
        } else if (seatClass === "business") {
          bgClass = "bg-magenta-pink/20 border border-magenta-pink/60 text-magenta-pink hover:bg-magenta-pink/40 hover:shadow-[0_0_10px_rgba(255,0,128,0.5)] hover:text-white";
        } else {
          bgClass = "bg-deep-navy border border-neon-cyan/40 text-off-white hover:border-neon-cyan/80 hover:bg-neon-cyan/20 hover:shadow-[0_0_10px_rgba(0,229,255,0.4)]";
        }
      }

      return (
        <button
          key={seatId}
          disabled={isOccupied || isFilteredOut}
          onClick={() => setSeatNumber(seatId)}
          className={`relative w-10 h-10 md:w-12 md:h-12 rounded-t-[14px] rounded-b-md flex flex-col items-center justify-center text-xs font-mono transition-all duration-300 ${bgClass} ${isFilteredOut ? 'opacity-20 scale-95' : 'opacity-100'}`}
        >
          {/* Subtle Armchair Icon as background */}
          {!isSelected && !isOccupied && <Armchair className="absolute w-5 h-5 opacity-10 pointer-events-none" />}
          <span className="relative z-10">{seatId}</span>
          
          {/* Decorative Seat Cushion Line */}
          <div className="absolute bottom-1 w-6 h-[2px] rounded-full bg-current opacity-30" />
        </button>
      );
    };

    return (
      <div className="flex flex-col items-center gap-4 py-4 max-h-[400px] overflow-y-auto w-full custom-scrollbar">
        <div className="bg-canvas-black rounded-t-[50%] w-32 h-16 border-t-2 border-x-2 border-muted-steel/20 mb-4 flex items-center justify-center">
          <span className="text-xs text-muted-steel uppercase tracking-widest font-semibold mt-4">Front</span>
        </div>
        
        {rows.map((row) => (
          <div key={`row-${row}`} className="flex items-center gap-4 md:gap-8">
            {/* Left Column */}
            <div className="flex gap-2">
              {columnsLeft.map((col) => renderSeat(row, col))}
            </div>

            {/* Aisle */}
            <div className="w-6 md:w-8 flex justify-center text-muted-steel/40 font-mono text-xs font-bold">
              {row}
            </div>

            {/* Right Column */}
            <div className="flex gap-2">
              {columnsRight.map((col) => renderSeat(row, col))}
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {children}
      </DialogTrigger>
      
      <DialogContent className="sm:max-w-[600px] bg-canvas-black border-neon-cyan/20 overflow-hidden text-off-white">
        <DialogHeader>
          <DialogTitle className="text-xl text-off-white flex items-center gap-2">
            {step === 1 ? (
              <><ShieldCheck className="text-electric-indigo h-5 w-5" /> Passenger Verification</>
            ) : (
              <><Armchair className="text-magenta-pink h-5 w-5" /> Select Your Seat</>
            )}
          </DialogTitle>
          <DialogDescription className="text-muted-steel">
            {step === 1 
              ? "Please provide your travel documents and security clearance."
              : "Choose an available seat for your flight."}
          </DialogDescription>
        </DialogHeader>

        {step === 1 ? (
          <div className="space-y-6 py-4">
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-muted-steel mb-1 block">Passport Number</label>
                <Input 
                  value={passportNumber}
                  onChange={(e) => setPassportNumber(e.target.value)}
                  placeholder="e.g. A12345678"
                  className="bg-deep-navy border-muted-steel/20 text-off-white focus:border-neon-cyan"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-muted-steel mb-1 block">Expiry Date</label>
                <Input 
                  type="date"
                  value={passportExpiry}
                  onChange={(e) => setPassportExpiry(e.target.value)}
                  className="bg-deep-navy border-muted-steel/20 text-off-white focus:border-neon-cyan"
                />
              </div>
            </div>

            <div className="bg-electric-indigo/10 border border-electric-indigo/20 p-4 rounded-xl flex items-start gap-3">
              <input 
                type="checkbox" 
                id="security" 
                checked={securityCleared}
                onChange={(e) => setSecurityCleared(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-gray-300 text-neon-cyan focus:ring-neon-cyan bg-deep-navy cursor-pointer"
              />
              <label htmlFor="security" className="text-sm text-off-white cursor-pointer leading-tight">
                I declare that I am not carrying any prohibited or hazardous materials in my checked or cabin baggage, and I agree to the aviation security terms.
              </label>
            </div>

            <div className="flex justify-end pt-4">
              <Button onClick={handleNextStep} className="bg-electric-indigo hover:bg-electric-indigo/90 text-white">
                Continue to Seat Selection
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            {/* Filters */}
            <div className="flex flex-wrap justify-center gap-2 mb-4 mt-2">
              <button 
                onClick={() => setActiveFilter(activeFilter === "first" ? "all" : "first")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${activeFilter === "first" ? "bg-electric-indigo/20 text-electric-indigo border border-electric-indigo" : "bg-transparent text-muted-steel hover:bg-muted-steel/10 border border-transparent"}`}
              >
                <div className="w-3 h-3 bg-electric-indigo/40 border border-electric-indigo/60 rounded-[4px]" /> First
              </button>
              <button 
                onClick={() => setActiveFilter(activeFilter === "business" ? "all" : "business")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${activeFilter === "business" ? "bg-magenta-pink/20 text-magenta-pink border border-magenta-pink" : "bg-transparent text-muted-steel hover:bg-muted-steel/10 border border-transparent"}`}
              >
                <div className="w-3 h-3 bg-magenta-pink/40 border border-magenta-pink/60 rounded-[4px]" /> Business
              </button>
              <button 
                onClick={() => setActiveFilter(activeFilter === "economy" ? "all" : "economy")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${activeFilter === "economy" ? "bg-neon-cyan/20 text-neon-cyan border border-neon-cyan" : "bg-transparent text-muted-steel hover:bg-muted-steel/10 border border-transparent"}`}
              >
                <div className="w-3 h-3 bg-deep-navy border border-neon-cyan/60 rounded-[4px]" /> Economy
              </button>
              
              <div className="w-[1px] h-6 bg-muted-steel/20 mx-2 self-center" />
              
              <div className="flex items-center gap-2 px-2 py-1.5 text-xs text-muted-steel">
                <div className="w-3 h-3 bg-muted-steel/10 border border-muted-steel/20 rounded-[4px]" /> Occupied
              </div>
              <div className="flex items-center gap-2 px-2 py-1.5 text-xs text-muted-steel">
                <div className="w-3 h-3 bg-neon-cyan rounded-[4px] shadow-[0_0_8px_rgba(0,229,255,0.5)]" /> Selected
              </div>
            </div>

            {renderSeatMap()}

            <div className="flex justify-between items-center w-full mt-6 pt-4 border-t border-muted-steel/20">
              <div className="text-sm">
                Selected Seat: <span className="font-mono text-neon-cyan font-bold text-lg">{seatNumber || "None"}</span>
              </div>
              <div className="flex gap-3">
                <Button variant="outline" onClick={() => setStep(1)} className="border-muted-steel/20 text-muted-steel hover:bg-muted-steel/10 hover:text-off-white">
                  Back
                </Button>
                <Button 
                  onClick={handleSubmit} 
                  disabled={!seatNumber || isLoading}
                  className="bg-neon-cyan text-canvas-black hover:bg-neon-cyan/90"
                >
                  {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Confirm Check-in
                </Button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
