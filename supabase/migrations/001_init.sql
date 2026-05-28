-- Enable extensions
create extension if not exists "pgcrypto";

-- Enums
create type public.app_role as enum ('admin', 'staff');
create type public.client_category as enum ('Individual', 'Firm', 'Company');
create type public.vault_type as enum ('IT', 'AIS', 'OTHER');
create type public.work_status_type as enum (
  'Not Started',
  'Documents Pending',
  'In Progress',
  'Ready for Review',
  'Filed',
  'On Hold',
  'Not Applicable'
);

-- Users profile table
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  name text not null,
  role public.app_role not null default 'staff',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.system_settings (
  id uuid primary key default gen_random_uuid(),
  firm_name text not null default 'CA Firm',
  logo_url text,
  financial_year_start_month int not null default 4 check (financial_year_start_month between 1 and 12),
  allow_staff_all_clients boolean not null default false,
  enforce_mfa boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  pan text not null unique,
  dob date,
  mobile text,
  email text,
  address text,
  category public.client_category not null,
  assigned_staff_id uuid references public.users(id),
  active boolean not null default true,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.vault_credentials (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  type public.vault_type not null,
  label text,
  username_encrypted text,
  password_encrypted text,
  iv text not null,
  auth_tag text not null,
  created_by uuid references public.users(id),
  updated_at timestamptz not null default now()
);

create table if not exists public.itr_files (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  ay text not null,
  file_name text not null,
  file_type text not null,
  size_bytes bigint not null default 0,
  storage_path text not null unique,
  uploaded_by uuid references public.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.work_status (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  ay text not null,
  status public.work_status_type not null default 'Not Started',
  remarks text,
  updated_by uuid references public.users(id),
  updated_at timestamptz not null default now(),
  unique (client_id, ay)
);

create table if not exists public.ay_deadlines (
  id uuid primary key default gen_random_uuid(),
  ay text not null unique,
  due_date date not null,
  created_by uuid references public.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id bigserial primary key,
  user_id uuid references public.users(id),
  action text not null,
  client_id uuid references public.clients(id),
  metadata jsonb not null default '{}'::jsonb,
  ip text,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  description text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

-- Helpers
create or replace function public.is_admin(_user_id uuid default auth.uid())
returns boolean
language sql
stable
as $$
  select exists (
    select 1 from public.users u where u.id = _user_id and u.role = 'admin' and u.active = true
  );
$$;

create or replace function public.can_access_client(_client_id uuid, _user_id uuid default auth.uid())
returns boolean
language plpgsql
stable
as $$
declare
  allow_all boolean;
begin
  if public.is_admin(_user_id) then
    return true;
  end if;

  select ss.allow_staff_all_clients into allow_all
  from public.system_settings ss
  limit 1;

  if coalesce(allow_all, false) then
    return true;
  end if;

  return exists (
    select 1
    from public.clients c
    where c.id = _client_id
      and c.assigned_staff_id = _user_id
      and c.deleted_at is null
  );
end;
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.audit_logs_append_only()
returns trigger
language plpgsql
as $$
begin
  raise exception 'audit_logs is append only';
end;
$$;

create or replace function public.storage_client_id(object_name text)
returns uuid
language plpgsql
stable
as $$
declare
  cid text;
begin
  cid := split_part(object_name, '/', 2);
  if cid ~* '^[0-9a-fA-F-]{36}$' then
    return cid::uuid;
  end if;
  return null;
end;
$$;

-- Triggers
create trigger clients_updated_at before update on public.clients
for each row execute function public.set_updated_at();

create trigger settings_updated_at before update on public.system_settings
for each row execute function public.set_updated_at();

create trigger work_status_updated_at before update on public.work_status
for each row execute function public.set_updated_at();

create trigger audit_logs_no_update before update on public.audit_logs
for each row execute function public.audit_logs_append_only();

create trigger audit_logs_no_delete before delete on public.audit_logs
for each row execute function public.audit_logs_append_only();

-- Sync auth.users -> public.users
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, email, name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    coalesce((new.raw_user_meta_data->>'role')::public.app_role, 'staff')
  )
  on conflict (id) do update
  set email = excluded.email;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Seed settings row placeholder
insert into public.system_settings (firm_name)
select 'CA Firm Dashboard'
where not exists (select 1 from public.system_settings);

insert into storage.buckets (id, name, public)
values ('itr-files', 'itr-files', false)
on conflict (id) do nothing;

-- RLS
alter table public.users enable row level security;
alter table public.system_settings enable row level security;
alter table public.clients enable row level security;
alter table public.vault_credentials enable row level security;
alter table public.itr_files enable row level security;
alter table public.work_status enable row level security;
alter table public.ay_deadlines enable row level security;
alter table public.audit_logs enable row level security;
alter table public.notifications enable row level security;

-- users policies
create policy "Users can read self" on public.users
for select using (auth.uid() = id or public.is_admin());

create policy "Admin manages users" on public.users
for all using (public.is_admin()) with check (public.is_admin());

-- settings policies
create policy "Anyone authenticated can read settings" on public.system_settings
for select using (auth.role() = 'authenticated');

create policy "Admin manages settings" on public.system_settings
for all using (public.is_admin()) with check (public.is_admin());

-- clients policies
create policy "Read accessible clients" on public.clients
for select using (deleted_at is null and public.can_access_client(id));

create policy "Insert clients" on public.clients
for insert with check (auth.role() = 'authenticated' and (public.is_admin() or assigned_staff_id = auth.uid()));

create policy "Update accessible clients" on public.clients
for update using (public.can_access_client(id)) with check (public.can_access_client(id));

create policy "Admin soft delete clients" on public.clients
for delete using (public.is_admin());

-- vault policies
create policy "Read vault for accessible clients" on public.vault_credentials
for select using (public.can_access_client(client_id));

create policy "Write vault for accessible clients" on public.vault_credentials
for all using (public.can_access_client(client_id)) with check (public.can_access_client(client_id));

-- itr files policies
create policy "Read itr files for accessible clients" on public.itr_files
for select using (public.can_access_client(client_id));

create policy "Insert itr files for accessible clients" on public.itr_files
for insert with check (public.can_access_client(client_id));

create policy "Update itr files for accessible clients" on public.itr_files
for update using (public.can_access_client(client_id)) with check (public.can_access_client(client_id));

create policy "Admin delete itr files" on public.itr_files
for delete using (public.is_admin());

-- work status policies
create policy "Read work status accessible clients" on public.work_status
for select using (public.can_access_client(client_id));

create policy "Write work status accessible clients" on public.work_status
for all using (public.can_access_client(client_id)) with check (public.can_access_client(client_id));

-- AY deadlines
create policy "Read AY deadlines" on public.ay_deadlines
for select using (auth.role() = 'authenticated');

create policy "Admin manages AY deadlines" on public.ay_deadlines
for all using (public.is_admin()) with check (public.is_admin());

-- audit logs policies
create policy "Admin reads audit logs" on public.audit_logs
for select using (public.is_admin());

create policy "Authenticated inserts audit logs" on public.audit_logs
for insert with check (auth.role() = 'authenticated');

-- notifications policies
create policy "Read own notifications" on public.notifications
for select using (user_id = auth.uid());

create policy "Update own notifications" on public.notifications
for update using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "Insert notifications by admin" on public.notifications
for insert with check (public.is_admin());

-- Storage RLS for itr-files bucket
create policy "Storage read by client access" on storage.objects
for select
using (
  bucket_id = 'itr-files' and public.can_access_client(public.storage_client_id(name))
);

create policy "Storage upload by client access" on storage.objects
for insert
with check (
  bucket_id = 'itr-files' and public.can_access_client(public.storage_client_id(name))
);

create policy "Storage delete by admin" on storage.objects
for delete
using (bucket_id = 'itr-files' and public.is_admin());
