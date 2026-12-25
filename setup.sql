-- Run once in a new Supabase project's SQL Editor.
begin;
create table if not exists public.nq_catalog(
 id int primary key check(id=1),
 revision int not null default 0,
 data jsonb
);
alter table public.nq_catalog enable row level security;
revoke all on public.nq_catalog from public, anon, authenticated;
grant select, update on public.nq_catalog to service_role;
insert into public.nq_catalog(id) values(1) on conflict(id) do nothing;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('nq-catalog','nq-catalog',false,12582912,array['image/webp','video/mp4'])
on conflict(id) do nothing;
commit;
