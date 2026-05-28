-- Run after creating auth users. This seed intentionally avoids hard-coded user IDs.

insert into public.clients (name, pan, dob, mobile, email, address, category, active)
values
  ('Amit Kulkarni', 'ABCDE1234F', '1988-02-14', '9876543210', 'amit@example.com', 'Pune, Maharashtra', 'Individual', true),
  ('Shakti Traders LLP', 'AAKFS4321K', '2001-08-10', '9898989898', 'accounts@shaktitraders.com', 'Ahmedabad, Gujarat', 'Firm', true),
  ('Bluewave Infotech Pvt Ltd', 'AABCB9999P', '2010-11-01', '9797979797', 'finance@bluewave.in', 'Bengaluru, Karnataka', 'Company', true)
on conflict (pan) do nothing;

insert into public.ay_deadlines (ay, due_date)
values
  ('2024-25', '2025-07-31'),
  ('2025-26', '2026-07-31')
on conflict (ay) do nothing;
