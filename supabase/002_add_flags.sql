-- ============================================================
-- Migration: adds the flagging / community-notes system
-- Run this ONLY if you already ran the original schema.sql and
-- now want to add flagging without starting over.
-- (If you're setting up fresh, just run schema.sql — it already
-- includes everything in this file.)
-- ============================================================

alter table guests add column if not exists flags int not null default 0;

create table if not exists flags (
  id uuid primary key default gen_random_uuid(),
  guest_id uuid not null references guests(id) on delete cascade,
  voter_token text not null,
  reason text not null check (reason in ('not_at_wedding', 'duplicate', 'wrong_info', 'other')),
  note text check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  unique (guest_id, voter_token)
);

alter table flags enable row level security;
-- Intentionally no policies on `flags` — same lockdown pattern as
-- `confirmations`. All access goes through flag_guest() and the
-- flag_notes view below.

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

create or replace view flag_notes as
  select guest_id, reason, note, created_at
  from flags
  order by created_at desc;

grant select on flag_notes to anon;
