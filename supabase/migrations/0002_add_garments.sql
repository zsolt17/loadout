-- Phase 2: garment details, AI spend, and private photo storage.

-- garments is still empty. If it ever is not, the "not null" columns below
-- make this migration fail as a whole instead of inventing values.
alter table garments
  add column photo_path      text not null,
  add column cutout_path     text,
  add column subcategory     text,
  add column color_main      text not null,
  add column color_secondary text,
  add column pattern         text not null check (pattern in (
    'solid', 'stripe', 'check', 'print', 'other')),
  add column formality       smallint not null check (formality between 1 and 5),
  add column warmth          text not null check (warmth in (
    'summer', 'mid', 'winter', 'all')),
  add column material        text,
  add column brand           text,
  add column size            text,
  add column notes           text,
  add constraint garments_color_main_check check (color_main in (
    'black', 'charcoal', 'grey', 'light_grey', 'white', 'cream', 'navy', 'blue', 'light_blue',
    'olive', 'green', 'khaki', 'beige', 'brown', 'burgundy', 'red', 'other')),
  add constraint garments_color_secondary_check check (color_secondary in (
    'black', 'charcoal', 'grey', 'light_grey', 'white', 'cream', 'navy', 'blue', 'light_blue',
    'olive', 'green', 'khaki', 'beige', 'brown', 'burgundy', 'red', 'other'));

-- One row per paid AI call. Append-only: no update or delete for anyone.
create table ai_usage (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users,
  created_at  timestamptz not null default now(),
  kind        text not null check (kind in ('cutout', 'tags')),
  cost_usd    numeric(10, 6) not null check (cost_usd >= 0)
);

revoke all on ai_usage from anon, authenticated;
grant select, insert on ai_usage to authenticated;
alter table ai_usage enable row level security;

create policy "own ai_usage: select" on ai_usage
  for select to authenticated using (user_id = (select auth.uid()));
create policy "own ai_usage: insert" on ai_usage
  for insert to authenticated with check (user_id = (select auth.uid()));

-- Private bucket. Files live at <user id>/<garment id>/photo.jpg and cutout.png.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('garments', 'garments', false, 5242880, array['image/jpeg', 'image/png']);

create policy "own garment files: select" on storage.objects
  for select to authenticated
  using (bucket_id = 'garments' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own garment files: insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'garments' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own garment files: delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'garments' and (storage.foldername(name))[1] = (select auth.uid())::text);
