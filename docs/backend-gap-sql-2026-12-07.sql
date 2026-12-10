-- Backend gap SQL — Firebase (#452) → main backend (#447 branch)
-- Run ONCE, after the Neon fix (BACKEND.md §7 steps 1–2).
-- Safe to run once (plain CREATE TABLE / CREATE INDEX); re-running fails on
-- existing objects — that failure means "already applied", not an error to chase.
-- The new tables/endpoints only work after this SQL is applied.
-- Do NOT run before the Neon fix: the Neon DB is currently unreachable (502).

create table follows (
  id serial primary key,
  follower_id text not null references users(id) on delete cascade,
  following_id text not null references users(id) on delete cascade,
  created_at timestamp default now() not null,
  unique (follower_id, following_id)
);
create index follows_following_idx on follows (following_id, created_at);

create table lives (
  id serial primary key,
  creator_id text not null references users(id) on delete cascade,
  title text not null default '',
  stream_url text not null default '',
  starts_at timestamp,
  status text not null default 'scheduled',
  replay_url text not null default '',
  created_at timestamp default now() not null,
  updated_at timestamp default now() not null
);
create index lives_creator_idx on lives (creator_id, starts_at);
create index lives_status_idx on lives (status, starts_at);

create table creator_applications (
  id serial primary key,
  user_id text references users(id) on delete set null,
  name text not null,
  email text not null,
  about text not null default '',
  status text not null default 'pending',
  created_at timestamp default now() not null,
  reviewed_at timestamp
);
create index creator_applications_status_idx on creator_applications (status, created_at);

create index posts_visibility_idx on posts (visibility, status, hidden, created_at);
create index site_content_published_idx on site_content (status, kind, published_at);
