-- ============================================================
-- AI Travel & Flight Booking Agent — Database Schema
-- ============================================================

-- Profiles table (extends auth.users)
create table if not exists profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text,
  avatar_url text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Flights table
create table if not exists flights (
  id uuid default gen_random_uuid() primary key,
  flight_number text not null,
  airline text not null,
  origin text not null,
  destination text not null,
  departure_time timestamptz not null,
  arrival_time timestamptz not null,
  price numeric(10,2) not null,
  seats_available int not null default 0,
  status text not null default 'scheduled',
  created_at timestamptz default now()
);

-- Bookings table
create table if not exists bookings (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  flight_id uuid references flights on delete restrict not null,
  status text not null default 'confirmed',
  total_price numeric(10,2) not null,
  passenger_count int not null default 1,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Support tickets table
create table if not exists support_tickets (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  subject text not null,
  message text not null,
  status text not null default 'open',
  priority text not null default 'medium',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ============================================================
-- Row Level Security (RLS)
-- ============================================================

alter table profiles enable row level security;
alter table flights enable row level security;
alter table bookings enable row level security;
alter table support_tickets enable row level security;

-- Profiles: users can read/update their own profile
-- Service role can manage all profiles

-- Drop existing policies if they exist (for idempotency)
drop policy if exists "Users can view own profile" on profiles;
drop policy if exists "Users can update own profile" on profiles;
drop policy if exists "Users can insert own profile" on profiles;

create policy "Users can view own profile"
  on profiles for select
  using (auth.uid() = id);

create policy "Users can update own profile"
  on profiles for update
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on profiles for insert
  with check (auth.uid() = id);

-- Flights: publicly readable (for searching), no user-specific mutations

drop policy if exists "Flights are viewable by everyone" on flights;

create policy "Flights are viewable by everyone"
  on flights for select
  to authenticated, anon
  using (true);

-- Bookings: users can only CRUD their own bookings

drop policy if exists "Users can view own bookings" on bookings;
drop policy if exists "Users can create own bookings" on bookings;
drop policy if exists "Users can update own bookings" on bookings;
drop policy if exists "Users can delete own bookings" on bookings;

create policy "Users can view own bookings"
  on bookings for select
  using (auth.uid() = user_id);

create policy "Users can create own bookings"
  on bookings for insert
  with check (auth.uid() = user_id);

create policy "Users can update own bookings"
  on bookings for update
  using (auth.uid() = user_id);

create policy "Users can delete own bookings"
  on bookings for delete
  using (auth.uid() = user_id);

-- Support Tickets: users can only CRUD their own tickets

drop policy if exists "Users can view own tickets" on support_tickets;
drop policy if exists "Users can create own tickets" on support_tickets;
drop policy if exists "Users can update own tickets" on support_tickets;
drop policy if exists "Users can delete own tickets" on support_tickets;

create policy "Users can view own tickets"
  on support_tickets for select
  using (auth.uid() = user_id);

create policy "Users can create own tickets"
  on support_tickets for insert
  with check (auth.uid() = user_id);

create policy "Users can update own tickets"
  on support_tickets for update
  using (auth.uid() = user_id);

create policy "Users can delete own tickets"
  on support_tickets for delete
  using (auth.uid() = user_id);

-- ============================================================
-- Triggers
-- ============================================================

-- Auto-create profile on signup
-- Drop existing trigger/function if they exist

drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user();

create function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'avatar_url');
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================
-- Indexes for performance
-- ============================================================

create index if not exists idx_flights_origin on flights(origin);
create index if not exists idx_flights_destination on flights(destination);
create index if not exists idx_flights_departure on flights(departure_time);
create index if not exists idx_bookings_user_id on bookings(user_id);
create index if not exists idx_bookings_flight_id on bookings(flight_id);
create index if not exists idx_support_tickets_user_id on support_tickets(user_id);


-- Tickets table
create table if not exists tickets (
  id uuid default gen_random_uuid() primary key,
  booking_id uuid references bookings(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  ticket_number text unique not null,
  status text not null default 'active',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table tickets enable row level security;

drop policy if exists "Users can view own tickets" on tickets;
drop policy if exists "Users can create own tickets" on tickets;

create policy "Users can view own tickets"
  on tickets for select
  using (auth.uid() = user_id);

create policy "Users can create own tickets"
  on tickets for insert
  with check (auth.uid() = user_id);

create index if not exists idx_tickets_user_id on tickets(user_id);
create index if not exists idx_tickets_booking_id on tickets(booking_id);



-- Function to safely verify tickets without requiring auth
create or replace function public.verify_ticket_status(p_ticket_id uuid)
returns void as $$$
begin
  update public.tickets
  set status = 'boarded', updated_at = now()
  where id = p_ticket_id and (status = 'active' or status = 'valid');
end;
$$$ language plpgsql security definer;



-- Allow users to update their own tickets (e.g. for check-in)
create policy "Users can update own tickets"
  on tickets for update
  using (auth.uid() = user_id);



-- Multi-step check-in columns
alter table tickets 
add column if not exists passport_number text,
add column if not exists passport_expiry date,
add column if not exists seat_number text,
add column if not exists security_cleared boolean default false;



-- Concurrency Safety: Add flight_id to tickets for a UNIQUE constraint
alter table tickets 
add column if not exists flight_id uuid references flights(id) on delete cascade;

update tickets t 
set flight_id = b.flight_id 
from bookings b 
where t.booking_id = b.id and t.flight_id is null;

alter table tickets 
alter column flight_id set not null;

alter table tickets 
drop constraint if exists tickets_flight_seat_unique;

alter table tickets 
add constraint tickets_flight_seat_unique unique (flight_id, seat_number);

