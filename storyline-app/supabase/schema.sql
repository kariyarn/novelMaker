-- 캐릭터 스토리라인 클라우드 동기화: Supabase 에 한 번만 실행
--   Supabase 대시보드 → SQL Editor → New query → 이 파일 내용을 통째로 붙여넣고 Run
--   여러 번 실행해도 괜찮음 (이미 있는 건 건너뜀)
--
-- 저장하는 것: 기기 안의 파일과 같은 단위
--   library.json (작품 목록) · prefs.json (앱 취향) · works/<작품 id>/storyline.json (작품 글) · storyline_ui.json (보기 상태)
-- 자기 계정의 줄만 읽고 쓸 수 있음 (Row Level Security)

create table if not exists public.sl_files(
  user_id    uuid        not null default auth.uid() references auth.users(id) on delete cascade,
  path       text        not null,
  sha        text        not null,      -- 글의 지문 (앱이 계산)
  content    text        not null,
  device     text,                      -- 마지막으로 올린 기기 이름 (알림에 "○○에서 고친 내용")
  updated_at timestamptz not null default now(),
  primary key (user_id, path)
);

-- 계정마다 '몇 번째 올리기인지' 번호 하나: 기기는 이 번호만 보고 다른 기기가 올린 게 있는지 앎
create table if not exists public.sl_heads(
  user_id    uuid        primary key default auth.uid() references auth.users(id) on delete cascade,
  rev        bigint      not null default 0,
  device     text,
  updated_at timestamptz not null default now()
);

-- 로그인한 사용자(authenticated)만 표를 쓸 수 있게 (새 프로젝트는 표 권한을 저절로 주지 않음) · 어느 줄인지는 아래 RLS 가 막음
grant select, insert, update on public.sl_files to authenticated;
grant select, insert, update on public.sl_heads to authenticated;
revoke truncate, references, trigger on public.sl_files, public.sl_heads from authenticated;      -- truncate 는 RLS 를 건너뜀
revoke all on public.sl_files from anon;
revoke all on public.sl_heads from anon;

alter table public.sl_files enable row level security;
alter table public.sl_heads enable row level security;

drop policy if exists "sl_files: 내 것만" on public.sl_files;
create policy "sl_files: 내 것만" on public.sl_files for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "sl_heads: 내 것만" on public.sl_heads;
create policy "sl_heads: 내 것만" on public.sl_heads for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 지금 상태: 번호가 known 과 같으면 번호만 (바뀐 게 없음), 다르면 파일 목록(지문)까지
create or replace function public.sl_list(known bigint default null)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare
  uid uuid := auth.uid();
  cur bigint;
begin
  if uid is null then raise exception 'not signed in' using errcode = '28000'; end if;
  select rev into cur from sl_heads where user_id = uid;
  cur := coalesce(cur, 0);
  if known is not null and known = cur then
    return jsonb_build_object('rev', cur);
  end if;
  return jsonb_build_object('rev', cur, 'files', coalesce((
    select jsonb_agg(jsonb_build_object('path', path, 'sha', sha, 'device', device, 'at', updated_at))
    from sl_files where user_id = uid), '[]'::jsonb));
end $$;

-- 작품 글의 지난 버전 (서버 백업): 올릴 때 덮어쓰기 전 글을 남김
--   1시간에 하나 · 같은 글은 한 번만 · 하루 지난 건 하루에 하나(그날 마지막) · 30일 지난 건 지움
--   at: 그 글을 올린 때 · kept_at: 버전으로 남긴 때
create table if not exists public.sl_versions(
  id         bigserial   primary key,
  user_id    uuid        not null default auth.uid() references auth.users(id) on delete cascade,
  path       text        not null,
  sha        text        not null,
  content    text        not null,
  device     text,
  at         timestamptz not null,
  kept_at    timestamptz not null default now()
);
create index if not exists sl_versions_by_path on public.sl_versions(user_id, path, kept_at desc);
alter table public.sl_versions enable row level security;
drop policy if exists "sl_versions: 내 것만" on public.sl_versions;
create policy "sl_versions: 내 것만" on public.sl_versions for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, delete on public.sl_versions to authenticated;
grant usage on sequence public.sl_versions_id_seq to authenticated;
revoke all on public.sl_versions from anon;

-- 지금 서버에 있는 글을 버전으로 남김 (force: 1시간을 안 기다리고 바로 · 복구 직전에)
create or replace function public.sl_keep(p text, force boolean default false)
returns void language plpgsql security invoker set search_path = public as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not signed in' using errcode = '28000'; end if;
  insert into sl_versions(user_id, path, sha, content, device, at)
    select uid, f.path, f.sha, f.content, f.device, f.updated_at
    from sl_files f
    where f.user_id = uid and f.path = p
      and not exists (select 1 from sl_versions v where v.user_id = uid and v.path = p and v.sha = f.sha)
      and (force or not exists (select 1 from sl_versions v where v.user_id = uid and v.path = p and v.kept_at > now() - interval '1 hour'));
  delete from sl_versions v
  where v.user_id = uid and v.path = p and (
    v.kept_at < now() - interval '30 days'
    or (v.kept_at < now() - interval '1 day' and exists (
      select 1 from sl_versions w
      where w.user_id = uid and w.path = p and w.kept_at < now() - interval '1 day'
        and date_trunc('day', w.kept_at) = date_trunc('day', v.kept_at) and w.kept_at > v.kept_at)));
end $$;

-- 지난 버전 목록 (글은 빼고 크기만)
create or replace function public.sl_versions_list(p text)
returns jsonb language sql security invoker set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'at', at, 'kept', kept_at, 'device', device, 'size', octet_length(content)) order by kept_at desc), '[]'::jsonb)
  from sl_versions where user_id = auth.uid() and path = p;
$$;

-- 모은 파일을 한 번에 올림: 그사이 다른 기기가 먼저 올렸으면(번호가 다르면) 아무것도 안 하고 -1
create or replace function public.sl_push(base_rev bigint, files jsonb, device text default null)
returns bigint language plpgsql security invoker set search_path = public as $$
declare
  uid uuid := auth.uid();
  cur bigint;
begin
  if uid is null then raise exception 'not signed in' using errcode = '28000'; end if;
  insert into sl_heads(user_id, rev) values (uid, 0) on conflict (user_id) do nothing;
  select rev into cur from sl_heads where user_id = uid for update;
  if cur <> base_rev then return -1; end if;
  perform sl_keep(f->>'path') from jsonb_array_elements(files) f
    where f->>'path' ~ '^works/[^/]+/storyline\.json$';      -- 작품 글은 덮어쓰기 전 버전으로 (1시간에 하나)
  insert into sl_files(user_id, path, sha, content, device, updated_at)
    select uid, f->>'path', f->>'sha', f->>'content', sl_push.device, now()
    from jsonb_array_elements(files) f
  on conflict (user_id, path) do update
    set sha = excluded.sha, content = excluded.content, device = excluded.device, updated_at = excluded.updated_at;
  update sl_heads set rev = cur + 1, device = sl_push.device, updated_at = now() where user_id = uid;
  return cur + 1;
end $$;

revoke all on function public.sl_list(bigint) from public, anon;
revoke all on function public.sl_push(bigint, jsonb, text) from public, anon;
grant execute on function public.sl_list(bigint) to authenticated;
grant execute on function public.sl_push(bigint, jsonb, text) to authenticated;
revoke all on function public.sl_keep(text, boolean) from public, anon;
revoke all on function public.sl_versions_list(text) from public, anon;
grant execute on function public.sl_keep(text, boolean) to authenticated;
grant execute on function public.sl_versions_list(text) to authenticated;

-- Claude 제안함: claude.ai 커넥터(api/mcp.js)가 넣은 제안을 앱 · 웹이 받아 'Claude 제안' 포스트잇으로 넣고 지움
--   work: 작품 id · items: [{type:'card', text, characters, episode} | {type:'wiki', title, body, about}]
create table if not exists public.sl_inbox(
  id         bigserial   primary key,
  user_id    uuid        not null default auth.uid() references auth.users(id) on delete cascade,
  work       text        not null check (work ~ '^[A-Za-z0-9_-]{1,64}$'),
  reason     text,
  items      jsonb       not null check (jsonb_typeof(items) = 'array' and octet_length(items::text) < 1000000),
  created_at timestamptz not null default now()
);
create index if not exists sl_inbox_by_user on public.sl_inbox(user_id, id);
alter table public.sl_inbox enable row level security;
drop policy if exists "sl_inbox: 내 것만" on public.sl_inbox;
create policy "sl_inbox: 내 것만" on public.sl_inbox for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, delete on public.sl_inbox to authenticated;
grant usage on sequence public.sl_inbox_id_seq to authenticated;
revoke all on public.sl_inbox from anon;

-- 제안 받기: 지우면서 돌려줌 (두 기기가 같은 때 받아도 한쪽만 받게) · w 가 있으면 그 작품 것만
create or replace function public.sl_inbox_take(w text default null)
returns jsonb language sql security invoker set search_path = public as $$
  with d as (
    delete from sl_inbox where user_id = auth.uid() and (w is null or work = w)
    returning id, work, reason, items, created_at)
  select coalesce(jsonb_agg(to_jsonb(d) order by d.id), '[]'::jsonb) from d;
$$;
revoke all on function public.sl_inbox_take(text) from public, anon;
grant execute on function public.sl_inbox_take(text) to authenticated;
