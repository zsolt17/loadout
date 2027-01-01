-- Prettify: a redrawn, product-style picture of a garment.

-- One row per attempt. The app may only read its own; the edge function
-- garment-prettify writes, so nobody can invent jobs or mark them as done.
create table prettify_jobs (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users,
  garment_id        uuid not null references garments on delete cascade,
  status            text not null default 'queued' check (status in (
                      'queued', 'running', 'ready', 'accepted', 'rejected', 'failed')),
  model             text not null,
  cost_usd          numeric(10, 6) not null check (cost_usd >= 0),
  fal_request_id    text,
  fal_status_url    text,
  fal_response_url  text,
  result_path       text,
  error             text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- At most one job under way per garment, so a double tap cannot pay twice.
create unique index prettify_jobs_one_active on prettify_jobs (garment_id)
  where status in ('queued', 'running');
create index prettify_jobs_open on prettify_jobs (user_id, created_at)
  where status in ('queued', 'running', 'ready', 'failed');

create trigger prettify_jobs_set_updated_at
  before update on prettify_jobs
  for each row execute function set_updated_at();

revoke all on prettify_jobs from anon, authenticated;
grant select on prettify_jobs to authenticated;
alter table prettify_jobs enable row level security;

create policy "own prettify jobs: select" on prettify_jobs
  for select to authenticated using (user_id = (select auth.uid()));

-- What the function needs for its own work.
grant select, insert, update on prettify_jobs to service_role;
grant select, update on garments to service_role;
grant select, insert on ai_usage to service_role;

-- The accepted picture sits beside the cut-out and never replaces it.
alter table garments
  add column pretty_path text,
  add column look        text not null default 'cutout' check (look in ('cutout', 'pretty')),
  add constraint garments_pretty_needs_picture check (look = 'cutout' or pretty_path is not null);

-- Runs count towards the monthly AI budget. This table is append-only, so a run
-- still counts after its garment is deleted.
alter table ai_usage drop constraint ai_usage_kind_check;
alter table ai_usage add constraint ai_usage_kind_check check (kind in ('cutout', 'tags', 'style', 'prettify'));
