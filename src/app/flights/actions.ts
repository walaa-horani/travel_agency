"use server";

import { createClient } from "@/lib/supabase/server";

export interface FlightSearchParams {
  origin?: string;
  destination?: string;
  date?: string;
}

export async function searchFlights(params: FlightSearchParams) {
  const supabase = await createClient();

  let query = supabase.from("flights").select("*");

  if (params.origin) {
    query = query.ilike("origin", `%${params.origin}%`);
  }

  if (params.destination) {
    query = query.ilike("destination", `%${params.destination}%`);
  }

  if (params.date) {
    const startOfDay = new Date(params.date);
    startOfDay.setUTCHours(0, 0, 0, 0);
    const endOfDay = new Date(params.date);
    endOfDay.setUTCHours(23, 59, 59, 999);

    query = query
      .gte("departure_time", startOfDay.toISOString())
      .lte("departure_time", endOfDay.toISOString());
  }

  const { data, error } = await query.order("departure_time", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

export async function getFlightById(id: string) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("flights")
    .select("*")
    .eq("id", id)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}
