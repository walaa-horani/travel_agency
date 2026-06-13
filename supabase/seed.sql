-- ============================================================
-- Seed Data for AI Travel & Flight Booking Agent
-- ============================================================

-- Insert flights (15 realistic flight records)
insert into flights (flight_number, airline, origin, destination, departure_time, arrival_time, price, seats_available, status)
values
  ('AA101', 'American Airlines', 'JFK', 'LAX', '2026-07-01 08:00:00+00', '2026-07-01 11:30:00+00', 425.00, 45, 'scheduled'),
  ('DL205', 'Delta Air Lines', 'ATL', 'SFO', '2026-07-01 09:15:00+00', '2026-07-01 12:45:00+00', 389.50, 32, 'scheduled'),
  ('UA330', 'United Airlines', 'ORD', 'MIA', '2026-07-01 10:30:00+00', '2026-07-01 14:00:00+00', 310.00, 28, 'scheduled'),
  ('BA447', 'British Airways', 'LHR', 'JFK', '2026-07-02 11:00:00+00', '2026-07-02 14:20:00+00', 720.00, 18, 'scheduled'),
  ('LH892', 'Lufthansa', 'FRA', 'DXB', '2026-07-02 13:45:00+00', '2026-07-02 22:30:00+00', 650.00, 22, 'scheduled'),
  ('EK015', 'Emirates', 'DXB', 'SIN', '2026-07-03 02:30:00+00', '2026-07-03 14:15:00+00', 890.00, 15, 'scheduled'),
  ('SQ321', 'Singapore Airlines', 'SIN', 'SYD', '2026-07-03 20:00:00+00', '2026-07-04 06:30:00+00', 540.00, 38, 'scheduled'),
  ('QF009', 'Qantas', 'SYD', 'LAX', '2026-07-04 10:30:00+00', '2026-07-04 07:00:00+00', 1120.00, 12, 'scheduled'),
  ('AF066', 'Air France', 'CDG', 'JFK', '2026-07-05 08:45:00+00', '2026-07-05 11:30:00+00', 685.00, 25, 'scheduled'),
  ('KL601', 'KLM', 'AMS', 'ORD', '2026-07-05 10:20:00+00', '2026-07-05 13:10:00+00', 595.00, 30, 'scheduled'),
  ('JL062', 'Japan Airlines', 'NRT', 'LAX', '2026-07-06 16:00:00+00', '2026-07-06 10:30:00+00', 950.00, 20, 'scheduled'),
  ('CX880', 'Cathay Pacific', 'HKG', 'SFO', '2026-07-06 23:55:00+00', '2026-07-06 20:25:00+00', 875.00, 16, 'scheduled'),
  ('VS003', 'Virgin Atlantic', 'LHR', 'MIA', '2026-07-07 11:30:00+00', '2026-07-07 16:45:00+00', 710.00, 24, 'scheduled'),
  ('TK012', 'Turkish Airlines', 'IST', 'JFK', '2026-07-07 14:15:00+00', '2026-07-07 19:40:00+00', 620.00, 35, 'scheduled'),
  ('AC849', 'Air Canada', 'YYZ', 'LHR', '2026-07-08 19:45:00+00', '2026-07-09 07:20:00+00', 580.00, 40, 'scheduled');
