-- Phase 4: saved outfits. One column per slot, so an outfit is always read and
-- written as a whole.

-- Lets the slots below point at (garment, owner) instead of just the garment.
alter table garments add constraint garments_id_user_id_key unique (id, user_id);

create table outfits (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users,
  name        text,
  occasion    text check (occasion in ('office', 'casual', 'evening')),
  outer_id    uuid,  -- a jacket or a suit; a suit also fills the bottom slot
  mid_id      uuid,
  top_id      uuid,
  bottom_id   uuid,
  shoes_id    uuid,
  belt_id     uuid,
  tie_id      uuid,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  -- Foreign keys ignore Row Level Security, so the owner is part of the key:
  -- an outfit can only use its owner's garments. Deleting a garment empties its slot.
  foreign key (outer_id, user_id)  references garments (id, user_id) on delete set null (outer_id),
  foreign key (mid_id, user_id)    references garments (id, user_id) on delete set null (mid_id),
  foreign key (top_id, user_id)    references garments (id, user_id) on delete set null (top_id),
  foreign key (bottom_id, user_id) references garments (id, user_id) on delete set null (bottom_id),
  foreign key (shoes_id, user_id)  references garments (id, user_id) on delete set null (shoes_id),
  foreign key (belt_id, user_id)   references garments (id, user_id) on delete set null (belt_id),
  foreign key (tie_id, user_id)    references garments (id, user_id) on delete set null (tie_id)
);

create trigger outfits_set_updated_at
  before update on outfits
  for each row execute function set_updated_at();

revoke all on outfits from anon, authenticated;
grant select, insert, update, delete on outfits to authenticated;

alter table outfits enable row level security;

create policy "own outfits: select" on outfits
  for select to authenticated using (user_id = (select auth.uid()));
create policy "own outfits: insert" on outfits
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own outfits: update" on outfits
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own outfits: delete" on outfits
  for delete to authenticated using (user_id = (select auth.uid()));
