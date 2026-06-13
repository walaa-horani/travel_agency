"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Search, Loader2 } from "lucide-react";

interface SearchFormProps {
  isLoading?: boolean;
}

export function SearchForm({ isLoading }: SearchFormProps) {
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [date, setDate] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (origin) params.set("origin", origin);
    if (destination) params.set("destination", destination);
    if (date) params.set("date", date);
    window.location.href = `/flights?${params.toString()}`;
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-xl border border-cyan-500/10 bg-surface p-6">
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="space-y-2">
          <Label htmlFor="origin" className="text-off-white">
            From
          </Label>
          <Input
            id="origin"
            placeholder="JFK, LAX, LHR..."
            value={origin}
            onChange={(e) => setOrigin(e.target.value)}
            className="border-cyan-500/10 bg-canvas-black text-off-white placeholder:text-muted-steel focus:border-cyan-500/30 focus:ring-cyan-500/20"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="destination" className="text-off-white">
            To
          </Label>
          <Input
            id="destination"
            placeholder="SFO, DXB, SIN..."
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            className="border-cyan-500/10 bg-canvas-black text-off-white placeholder:text-muted-steel focus:border-cyan-500/30 focus:ring-cyan-500/20"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="date" className="text-off-white">
            Departure Date
          </Label>
          <Input
            id="date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="border-cyan-500/10 bg-canvas-black text-off-white placeholder:text-muted-steel focus:border-cyan-500/30 focus:ring-cyan-500/20"
          />
        </div>
        <div className="flex items-end">
          <Button
            type="submit"
            disabled={isLoading}
            className="w-full bg-neon-cyan text-canvas-black hover:bg-neon-cyan/90 active:translate-y-[1px] font-semibold"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Searching...
              </>
            ) : (
              <>
                <Search className="mr-2 h-4 w-4" />
                Search
              </>
            )}
          </Button>
        </div>
      </div>
    </form>
  );
}
