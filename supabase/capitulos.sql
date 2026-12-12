-- NOCTURNE — capítulos. Supabase → SQL Editor → New query → cole tudo → Run.
create table if not exists public.chapters (
  id uuid primary key default gen_random_uuid(),
  work_id text not null,
  number numeric not null,
  title text not null default '',
  pages text[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (work_id, number)
);
alter table public.chapters enable row level security;
drop policy if exists "capitulos_leitura_publica" on public.chapters;
create policy "capitulos_leitura_publica" on public.chapters for select using (true);
drop policy if exists "capitulos_admin_escreve" on public.chapters;
create policy "capitulos_admin_escreve" on public.chapters for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

insert into storage.buckets (id, name, public) values ('nocturne-media', 'nocturne-media', true) on conflict (id) do nothing;
drop policy if exists "midia_admin_envia" on storage.objects;
create policy "midia_admin_envia" on storage.objects for insert to authenticated
  with check (bucket_id = 'nocturne-media' and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
drop policy if exists "midia_admin_remove" on storage.objects;
create policy "midia_admin_remove" on storage.objects for delete to authenticated
  using (bucket_id = 'nocturne-media' and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
