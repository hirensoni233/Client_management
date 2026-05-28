create table if not exists public.payments (
  id bigint generated always as identity primary key,
  client_id bigint not null references public.clients(id) on delete cascade,
  ay text not null,
  amount_due numeric(12,2) not null default 0 check (amount_due >= 0),
  amount_received numeric(12,2) not null default 0 check (amount_received >= 0),
  payment_received boolean not null default false,
  status text not null default 'Pending' check (status in ('Pending', 'Received')),
  remarks text,
  is_manual boolean not null default false,
  created_by bigint references public.users(id),
  updated_by bigint references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (client_id, ay)
);

create trigger payments_updated_at before update on public.payments
for each row execute function public.set_updated_at();

alter table public.payments enable row level security;

create policy "Admin read payments" on public.payments
for select using (public.is_admin());

create policy "Admin manage payments" on public.payments
for all using (public.is_admin()) with check (public.is_admin());
