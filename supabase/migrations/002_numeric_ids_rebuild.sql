-- WARNING: This migration rebuilds core tables to enforce numeric IDs.
-- It drops existing app tables and recreates them with BIGINT identity keys.

create extension if not exists "pgcrypto";

-- Drop dependent objects first
DROP TABLE IF EXISTS public.notifications CASCADE;
DROP TABLE IF EXISTS public.audit_logs CASCADE;
DROP TABLE IF EXISTS public.ay_deadlines CASCADE;
DROP TABLE IF EXISTS public.work_status CASCADE;
DROP TABLE IF EXISTS public.itr_files CASCADE;
DROP TABLE IF EXISTS public.vault_credentials CASCADE;
DROP TABLE IF EXISTS public.clients CASCADE;
DROP TABLE IF EXISTS public.system_settings CASCADE;
DROP TABLE IF EXISTS public.users CASCADE;

DROP FUNCTION IF EXISTS public.current_user_profile_id() CASCADE;
DROP FUNCTION IF EXISTS public.is_admin(bigint) CASCADE;
DROP FUNCTION IF EXISTS public.can_access_client(bigint,bigint) CASCADE;
DROP FUNCTION IF EXISTS public.can_access_client(uuid,uuid) CASCADE;
DROP FUNCTION IF EXISTS public.is_admin(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.storage_client_id(text) CASCADE;
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;
DROP FUNCTION IF EXISTS public.set_updated_at() CASCADE;
DROP FUNCTION IF EXISTS public.audit_logs_append_only() CASCADE;

-- Enums
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'app_role') THEN
    CREATE TYPE public.app_role AS ENUM ('admin', 'staff');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'client_category') THEN
    CREATE TYPE public.client_category AS ENUM ('Individual', 'Firm', 'Company');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'vault_type') THEN
    CREATE TYPE public.vault_type AS ENUM ('IT', 'AIS', 'OTHER');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'work_status_type') THEN
    CREATE TYPE public.work_status_type AS ENUM (
      'Not Started',
      'Documents Pending',
      'In Progress',
      'Ready for Review',
      'Filed',
      'On Hold',
      'Not Applicable'
    );
  END IF;
END$$;

create table public.users (
  id bigint generated always as identity primary key,
  auth_user_id uuid not null unique references auth.users(id) on delete cascade,
  email text not null unique,
  name text not null,
  role public.app_role not null default 'staff',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.system_settings (
  id bigint generated always as identity primary key,
  firm_name text not null default 'CA Firm',
  logo_url text,
  financial_year_start_month int not null default 4 check (financial_year_start_month between 1 and 12),
  allow_staff_all_clients boolean not null default false,
  enforce_mfa boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.clients (
  id bigint generated always as identity primary key,
  name text not null,
  pan text not null unique,
  dob date,
  mobile text,
  email text,
  address text,
  category public.client_category not null,
  assigned_staff_id bigint references public.users(id),
  active boolean not null default true,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.vault_credentials (
  id bigint generated always as identity primary key,
  client_id bigint not null references public.clients(id) on delete cascade,
  type public.vault_type not null,
  label text,
  username_encrypted text,
  password_encrypted text,
  iv text not null,
  auth_tag text not null,
  created_by bigint references public.users(id),
  updated_at timestamptz not null default now()
);

create table public.itr_files (
  id bigint generated always as identity primary key,
  client_id bigint not null references public.clients(id) on delete cascade,
  ay text not null,
  file_name text not null,
  file_type text not null,
  size_bytes bigint not null default 0,
  storage_path text not null unique,
  uploaded_by bigint references public.users(id),
  created_at timestamptz not null default now()
);

create table public.work_status (
  id bigint generated always as identity primary key,
  client_id bigint not null references public.clients(id) on delete cascade,
  ay text not null,
  status public.work_status_type not null default 'Not Started',
  remarks text,
  updated_by bigint references public.users(id),
  updated_at timestamptz not null default now(),
  unique (client_id, ay)
);

create table public.ay_deadlines (
  id bigint generated always as identity primary key,
  ay text not null unique,
  due_date date not null,
  created_by bigint references public.users(id),
  created_at timestamptz not null default now()
);

create table public.audit_logs (
  id bigserial primary key,
  user_id bigint references public.users(id),
  action text not null,
  client_id bigint references public.clients(id),
  metadata jsonb not null default '{}'::jsonb,
  ip text,
  created_at timestamptz not null default now()
);

create table public.notifications (
  id bigint generated always as identity primary key,
  user_id bigint not null references public.users(id) on delete cascade,
  title text not null,
  description text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.current_user_profile_id()
returns bigint
language sql
stable
as $$
  select u.id from public.users u where u.auth_user_id = auth.uid() and u.active = true limit 1;
$$;

create or replace function public.is_admin(_user_id bigint default public.current_user_profile_id())
returns boolean
language sql
stable
as $$
  select exists (
    select 1 from public.users u where u.id = _user_id and u.role = 'admin' and u.active = true
  );
$$;

create or replace function public.can_access_client(_client_id bigint, _user_id bigint default public.current_user_profile_id())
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
returns bigint
language plpgsql
stable
as $$
declare
  cid text;
begin
  cid := split_part(object_name, '/', 2);
  if cid ~ '^[0-9]+$' then
    return cid::bigint;
  end if;
  return null;
end;
$$;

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

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (auth_user_id, email, name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    coalesce((new.raw_user_meta_data->>'role')::public.app_role, 'staff')
  )
  on conflict (auth_user_id) do update
  set email = excluded.email,
      name = excluded.name;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

insert into public.system_settings (firm_name)
values ('CA Firm Dashboard')
on conflict do nothing;

insert into storage.buckets (id, name, public)
values ('itr-files', 'itr-files', false)
on conflict (id) do nothing;

alter table public.users enable row level security;
alter table public.system_settings enable row level security;
alter table public.clients enable row level security;
alter table public.vault_credentials enable row level security;
alter table public.itr_files enable row level security;
alter table public.work_status enable row level security;
alter table public.ay_deadlines enable row level security;
alter table public.audit_logs enable row level security;
alter table public.notifications enable row level security;

create policy "Users can read self" on public.users
for select using (auth_user_id = auth.uid() or public.is_admin());

create policy "Admin manages users" on public.users
for all using (public.is_admin()) with check (public.is_admin());

create policy "Anyone authenticated can read settings" on public.system_settings
for select using (auth.role() = 'authenticated');

create policy "Admin manages settings" on public.system_settings
for all using (public.is_admin()) with check (public.is_admin());

create policy "Read accessible clients" on public.clients
for select using (deleted_at is null and public.can_access_client(id));

create policy "Insert clients" on public.clients
for insert with check (
  auth.role() = 'authenticated' and (
    public.is_admin() or assigned_staff_id = public.current_user_profile_id()
  )
);

create policy "Update accessible clients" on public.clients
for update using (public.can_access_client(id)) with check (public.can_access_client(id));

create policy "Admin soft delete clients" on public.clients
for delete using (public.is_admin());

create policy "Read vault for accessible clients" on public.vault_credentials
for select using (public.can_access_client(client_id));

create policy "Write vault for accessible clients" on public.vault_credentials
for all using (public.can_access_client(client_id)) with check (public.can_access_client(client_id));

create policy "Read itr files for accessible clients" on public.itr_files
for select using (public.can_access_client(client_id));

create policy "Insert itr files for accessible clients" on public.itr_files
for insert with check (public.can_access_client(client_id));

create policy "Update itr files for accessible clients" on public.itr_files
for update using (public.can_access_client(client_id)) with check (public.can_access_client(client_id));

create policy "Admin delete itr files" on public.itr_files
for delete using (public.is_admin());

create policy "Read work status accessible clients" on public.work_status
for select using (public.can_access_client(client_id));

create policy "Write work status accessible clients" on public.work_status
for all using (public.can_access_client(client_id)) with check (public.can_access_client(client_id));

create policy "Read AY deadlines" on public.ay_deadlines
for select using (auth.role() = 'authenticated');

create policy "Admin manages AY deadlines" on public.ay_deadlines
for all using (public.is_admin()) with check (public.is_admin());

create policy "Admin reads audit logs" on public.audit_logs
for select using (public.is_admin());

create policy "Authenticated inserts audit logs" on public.audit_logs
for insert with check (auth.role() = 'authenticated');

create policy "Read own notifications" on public.notifications
for select using (user_id = public.current_user_profile_id());

create policy "Update own notifications" on public.notifications
for update using (user_id = public.current_user_profile_id()) with check (user_id = public.current_user_profile_id());

create policy "Insert notifications by admin" on public.notifications
for insert with check (public.is_admin());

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
