-- ============================================================
-- Guest Ledger schema for Supabase
-- Run this in: Supabase Dashboard -> SQL Editor -> New query
-- ============================================================

-- Needed for gen_random_uuid()
create extension if not exists "pgcrypto";

-- ----------------------------
-- Table: guests
-- ----------------------------
create table if not exists guests (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  category text not null,
  note text check (char_length(note) <= 200),
  image_url text,
  confirmations int not null default 0,
  flags int not null default 0,
  status text not null default 'unconfirmed' check (status in ('unconfirmed', 'confirmed')),
  created_at timestamptz not null default now()
);

-- ----------------------------
-- Table: confirmations
-- One row per (guest, voter). The unique constraint is what
-- stops a single visitor from confirming the same guest twice.
-- ----------------------------
create table if not exists confirmations (
  id uuid primary key default gen_random_uuid(),
  guest_id uuid not null references guests(id) on delete cascade,
  voter_token text not null,
  created_at timestamptz not null default now(),
  unique (guest_id, voter_token)
);

-- ----------------------------
-- Table: flags
-- Public "community notes"-style disputes. One row per (guest, voter),
-- same anti-double-vote pattern as confirmations.
-- ----------------------------
create table if not exists flags (
  id uuid primary key default gen_random_uuid(),
  guest_id uuid not null references guests(id) on delete cascade,
  voter_token text not null,
  reason text not null check (reason in ('not_at_wedding', 'duplicate', 'wrong_info', 'other')),
  note text check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  unique (guest_id, voter_token)
);

-- ----------------------------
-- Row Level Security
-- ----------------------------
alter table guests enable row level security;
alter table confirmations enable row level security;
alter table flags enable row level security;

-- Anyone can read the guest list
create policy "Public read guests"
  on guests for select
  using (true);

-- Anyone can add a new guest (this is the "anyone can add anyone" door —
-- the confirmation system below is what keeps the list honest over time)
create policy "Public insert guests"
  on guests for insert
  with check (true);

-- No public updates/deletes on guests directly.
-- Confirmation counts are only ever changed via the confirm_guest()
-- function below, which runs with elevated (definer) privileges.

-- No direct public access to the confirmations table at all —
-- votes can only be cast through confirm_guest().
-- (No select/insert/update/delete policies means RLS blocks everything
-- except access via the SECURITY DEFINER function.)

-- Same lockdown for flags: no public select/insert/update/delete.
-- Flags can only be cast through flag_guest(), and the reason/note text
-- is exposed to the public read-only through the flag_notes view below
-- (which deliberately omits voter_token).

-- ----------------------------
-- Function: confirm_guest
-- Atomically records a vote and updates the guest's confirmation
-- count/status. SECURITY DEFINER lets it write to `confirmations`
-- even though the table has no public policies.
-- ----------------------------
create or replace function confirm_guest(p_guest_id uuid, p_voter_token text)
returns table(confirmations int, status text) as $$
declare
  v_count int;
  v_status text;
begin
  -- This insert will raise a unique_violation if this voter already
  -- confirmed this guest — the app catches that and shows a friendly message.
  insert into confirmations (guest_id, voter_token)
  values (p_guest_id, p_voter_token);

  update guests
    set confirmations = confirmations + 1,
        status = case when confirmations + 1 >= 3 then 'confirmed' else 'unconfirmed' end
    where id = p_guest_id;

  select g.confirmations, g.status into v_count, v_status
  from guests g where g.id = p_guest_id;

  return query select v_count, v_status;
end;
$$ language plpgsql security definer;

-- Let anonymous (public) callers execute the function
grant execute on function confirm_guest(uuid, text) to anon;

-- ----------------------------
-- Function: flag_guest
-- Atomically records a dispute/flag and bumps the guest's flag count.
-- Same one-vote-per-browser guarantee as confirm_guest, via the
-- unique (guest_id, voter_token) constraint on the flags table.
-- ----------------------------
create or replace function flag_guest(
  p_guest_id uuid,
  p_voter_token text,
  p_reason text,
  p_note text default null
)
returns table(flags int) as $$
declare
  v_count int;
begin
  insert into flags (guest_id, voter_token, reason, note)
  values (p_guest_id, p_voter_token, p_reason, p_note);

  update guests set flags = flags + 1 where id = p_guest_id;

  select g.flags into v_count from guests g where g.id = p_guest_id;

  return query select v_count;
end;
$$ language plpgsql security definer;

grant execute on function flag_guest(uuid, text, text, text) to anon;

-- ----------------------------
-- View: flag_notes
-- Publicly readable view of *why* guests were flagged — the actual
-- "community notes" people see — without ever exposing voter_token.
-- Because the underlying `flags` table has no public policies, this
-- only works because the view runs with its owner's privileges
-- (the owner of a table bypasses that table's own RLS by default).
-- ----------------------------
create or replace view flag_notes as
  select guest_id, reason, note, created_at
  from flags
  order by created_at desc;

grant select on flag_notes to anon;

-- ----------------------------
-- Storage bucket for guest photos
-- ----------------------------
insert into storage.buckets (id, name, public)
values ('guest-photos', 'guest-photos', true)
on conflict (id) do nothing;

create policy "Public read guest photos"
  on storage.objects for select
  using (bucket_id = 'guest-photos');

create policy "Public upload guest photos"
  on storage.objects for insert
  with check (bucket_id = 'guest-photos');
