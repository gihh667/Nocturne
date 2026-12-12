-- NOCTURNE — catálogo compartilhado entre administradores e site público.
-- Execute em Supabase > SQL Editor > New query > Run.

create table if not exists public.nocturne_catalog (
  id text primary key default 'main' check (id = 'main'),
  data jsonb not null default '{"works":[],"genres":[],"scans":[],"scanLogos":{}}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

alter table public.nocturne_catalog enable row level security;

grant select on table public.nocturne_catalog to anon, authenticated;
grant insert, update on table public.nocturne_catalog to authenticated;

drop policy if exists "nocturne_catalog_public_read" on public.nocturne_catalog;
create policy "nocturne_catalog_public_read"
  on public.nocturne_catalog for select to anon, authenticated
  using (true);

drop policy if exists "nocturne_catalog_admin_insert" on public.nocturne_catalog;
create policy "nocturne_catalog_admin_insert"
  on public.nocturne_catalog for insert to authenticated
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "nocturne_catalog_admin_update" on public.nocturne_catalog;
create policy "nocturne_catalog_admin_update"
  on public.nocturne_catalog for update to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Tabela de capítulos (incluída aqui para que esta migração também prepare o leitor).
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
grant select on table public.chapters to anon, authenticated;
grant insert, update, delete on table public.chapters to authenticated;

drop policy if exists "capitulos_leitura_publica" on public.chapters;
create policy "capitulos_leitura_publica"
  on public.chapters for select to anon, authenticated
  using (true);

drop policy if exists "capitulos_admin_escreve" on public.chapters;
create policy "capitulos_admin_escreve"
  on public.chapters for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Capas, logotipos e páginas dos capítulos ficam em um bucket público para leitura no site.
-- O upload continua restrito a contas cujo app_metadata.role seja admin.
insert into storage.buckets (id, name, public)
values ('nocturne-media', 'nocturne-media', true)
on conflict (id) do update set public = true;

drop policy if exists "nocturne_catalog_media_upload" on storage.objects;
create policy "nocturne_catalog_media_upload"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'nocturne-media'
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

drop policy if exists "nocturne_catalog_media_delete" on storage.objects;
create policy "nocturne_catalog_media_delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'nocturne-media'
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

-- Habilita eventos Realtime para as duas interfaces receberem mudanças entre administradores.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'nocturne_catalog'
     ) then
    execute 'alter publication supabase_realtime add table public.nocturne_catalog';
  end if;
end $$;
