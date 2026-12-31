-- The style quiz and the stylist.

-- One row per user. The app checks the shape of the profile when it reads it.
create table style_profiles (
  user_id     uuid primary key default auth.uid() references auth.users,
  profile     jsonb not null check (jsonb_typeof(profile) = 'object' and pg_column_size(profile) < 65536),
  updated_at  timestamptz not null default now()
);

create trigger style_profiles_set_updated_at
  before update on style_profiles
  for each row execute function set_updated_at();

revoke all on style_profiles from anon, authenticated;
grant select, insert, update on style_profiles to authenticated;
alter table style_profiles enable row level security;

create policy "own style: select" on style_profiles
  for select to authenticated using (user_id = (select auth.uid()));
create policy "own style: insert" on style_profiles
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own style: update" on style_profiles
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Stylist requests count towards the same monthly budget.
alter table ai_usage drop constraint ai_usage_kind_check;
alter table ai_usage add constraint ai_usage_kind_check check (kind in ('cutout', 'tags', 'style'));
