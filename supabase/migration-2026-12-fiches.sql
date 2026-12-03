-- =====================================================================
--  Mise à jour de décembre 2026 (projet déjà installé avec schema.sql)
--  À coller dans : Supabase > SQL Editor > New query > Run. Peut être relancé.
--  - fiche de catégorie (texte + documents joints)
--  - ajout U9, Handfit, Prépa physique ; suppression des U11
-- =====================================================================

alter table public.categories add column if not exists info text;

create table if not exists public.category_docs (
  id           uuid primary key default gen_random_uuid(),
  category_id  uuid not null references public.categories(id) on delete cascade,
  kind         text not null check (kind in ('pdf', 'image')),
  file_path    text not null,
  title        text,
  sort         int  not null default 0,
  created_at   timestamptz not null default now()
);
create index if not exists category_docs_cat_idx on public.category_docs (category_id);

grant select on public.category_docs to anon, authenticated;
grant insert, update, delete on public.category_docs to authenticated;
alter table public.category_docs enable row level security;

drop policy if exists "lecture publique" on public.category_docs;
create policy "lecture publique" on public.category_docs for select to anon, authenticated using (true);
drop policy if exists "admin insert" on public.category_docs;
create policy "admin insert" on public.category_docs for insert to authenticated with check (public.is_admin());
drop policy if exists "admin update" on public.category_docs;
create policy "admin update" on public.category_docs for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin delete" on public.category_docs;
create policy "admin delete" on public.category_docs for delete to authenticated using (public.is_admin());

-- Catégories : U9 en tête, Handfit et Prépa physique à la fin.
insert into public.categories (name, slug, sort, accent, subtitle, active) values
  ('U9',             'u9',             1,  '#F59E0B', 'Mini-hand',               true),
  ('Handfit',        'handfit',        9,  '#16A34A', 'Hand santé et bien-être', true),
  ('Prépa physique', 'prepa-physique', 10, '#DC2626', 'Préparation physique',    true)
on conflict (slug) do nothing;

-- Suppression des U11 (leurs séances éventuelles sont supprimées avec elles).
delete from public.categories where slug in ('u11-mixtes-1', 'u11-mixtes-2');

-- Vérification
select name, slug, sort from public.categories order by sort;
