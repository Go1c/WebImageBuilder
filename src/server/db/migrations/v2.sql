-- v2 additive migration: project metadata, seed/cfg/steps capture
-- Safe to run multiple times.

ALTER TABLE sessions
  ADD COLUMN IF NOT EXISTS palette text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS cover_asset_id uuid,
  ADD COLUMN IF NOT EXISTS last_task_at timestamptz;

ALTER TABLE generation_tasks
  ADD COLUMN IF NOT EXISTS seed bigint,
  ADD COLUMN IF NOT EXISTS cfg numeric,
  ADD COLUMN IF NOT EXISTS steps integer,
  ADD COLUMN IF NOT EXISTS aspect text;

CREATE INDEX IF NOT EXISTS idx_sessions_last_task_at ON sessions(last_task_at DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS idx_generation_tasks_session_created ON generation_tasks(session_id, created_at DESC);

ALTER TABLE assets
  DROP CONSTRAINT IF EXISTS assets_asset_type_check;

ALTER TABLE assets
  ADD CONSTRAINT assets_asset_type_check
  CHECK (asset_type in ('reference', 'mask', 'result', 'export_source', 'export_result'));

CREATE TABLE IF NOT EXISTS exports (
  id uuid primary key default gen_random_uuid(),
  actor_type text not null check (actor_type in ('anonymous', 'user')),
  user_id uuid references users(id) on delete cascade,
  anonymous_device_id uuid references anonymous_devices(id) on delete cascade,
  format text not null check (format in ('slice-zip', 'psd')),
  source_type text not null,
  status text not null check (status in ('queued', 'running', 'succeeded', 'failed')),
  input_asset_ids uuid[] not null default '{}',
  result_asset_id uuid references assets(id) on delete set null,
  options jsonb not null default '{}',
  item_count integer not null default 0,
  size_bytes integer,
  spend_credits integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

CREATE INDEX IF NOT EXISTS exports_user_idx ON exports(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS exports_anon_idx ON exports(anonymous_device_id, created_at DESC);
