-- Loadout: initial schema. One table, readable and writable only by its owner.
-- Forward-only: once applied, never edit this file; add a new numbered one.

create table garments (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users,
  name        text,
  category    text not null check (category in (
                'tshirt', 'shirt', 'pullover', 'hoodie', 'jacket', 'pants',
                'sweatpants', 'suit', 'shoes', 'belt', 'tie')),
  status      text not null default 'active' check (status in (
                'active', 'wash', 'retired', 'wishlist')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Keep updated_at true on every write.
create function set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger garments_set_updated_at
  before update on garments
  for each row execute function set_updated_at();

-- Table privileges are stated here rather than left to project defaults:
-- signed-out requests get nothing at all.
revoke all on garments from anon, authenticated;
grant select, insert, update, delete on garments to authenticated;

alter table garments enable row level security;

create policy "own garments: select" on garments
  for select to authenticated using (user_id = (select auth.uid()));
create policy "own garments: insert" on garments
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own garments: update" on garments
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own garments: delete" on garments
  for delete to authenticated using (user_id = (select auth.uid()));
