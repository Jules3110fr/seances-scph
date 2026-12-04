-- =====================================================================
--  Séances SCPH Jeunes - schéma Supabase
--  À coller en entier dans : Supabase > SQL Editor > New query > Run.
--  Peut être relancé sans danger (idempotent).
-- =====================================================================

-- ---------- 1. Tables ----------

create table if not exists public.categories (
  id        uuid primary key default gen_random_uuid(),
  name      text not null,
  slug      text not null unique,
  sort      int  not null default 0,
  accent    text,                       -- couleur d'accent optionnelle, ex. '#E11D74'
  subtitle  text,                       -- libellé secondaire optionnel (ex. forme de jeu)
  active    boolean not null default true,
  info      text                        -- fiche : une caractéristique par ligne « Libellé : valeur »
);
alter table public.categories add column if not exists info text; -- (projets créés avant la fiche)

create table if not exists public.seasons (
  id          uuid primary key default gen_random_uuid(),
  label       text not null unique,     -- ex. '2025-2026'
  start_date  date not null,            -- 1er septembre
  end_date    date not null             -- 30 juin
);

-- Pas de table "semaines" : elles sont calculées dans l'application.
-- Seuls les états particuliers (semaine "Off") sont stockés ici.
create table if not exists public.week_status (
  id           uuid primary key default gen_random_uuid(),
  season_id    uuid references public.seasons(id) on delete set null,
  category_id  uuid not null references public.categories(id) on delete cascade,
  week_start   date not null,           -- lundi de la semaine
  is_off       boolean not null default false,
  unique (category_id, week_start)
);

create table if not exists public.sessions (
  id           uuid primary key default gen_random_uuid(),
  category_id  uuid not null references public.categories(id) on delete cascade,
  week_start   date not null,           -- lundi de la semaine
  kind         text not null check (kind in ('pdf', 'image')),
  file_path    text not null,           -- chemin dans le bucket : categorie/AAAA-MM-JJ/uuid.ext
  title        text,
  sort         int  not null default 0,
  created_at   timestamptz not null default now()
);

-- Documents joints à la fiche d'une catégorie (règlement, planning, fiche technique...).
create table if not exists public.category_docs (
  id           uuid primary key default gen_random_uuid(),
  category_id  uuid not null references public.categories(id) on delete cascade,
  kind         text not null check (kind in ('pdf', 'image')),
  file_path    text not null,           -- chemin dans le bucket : categorie/fiche/uuid.ext
  title        text,
  sort         int  not null default 0,
  created_at   timestamptz not null default now()
);
create index if not exists category_docs_cat_idx on public.category_docs (category_id);

create index if not exists sessions_cat_week_idx on public.sessions (category_id, week_start);
create index if not exists week_status_week_idx  on public.week_status (week_start);

-- Compte(s) autorisé(s) à écrire. Rempli à l'étape "Déclarer l'administrateur" (voir README).
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

-- ---------- 2. Fonction "est-ce l'admin ?" ----------

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------- 3. Sécurité (RLS) ----------
-- Lecture : tout le monde (même sans compte). Écriture : admin uniquement.

-- Accès des rôles de l'API aux tables (les nouveaux projets Supabase ne le donnent plus
-- automatiquement). Ce qui est réellement permis reste décidé par les règles RLS ci-dessous.
grant usage on schema public to anon, authenticated;
grant select on public.categories, public.seasons, public.week_status, public.sessions, public.category_docs to anon, authenticated;
grant insert, update, delete on public.categories, public.seasons, public.week_status, public.sessions, public.category_docs to authenticated;
grant select on public.admins to authenticated;

alter table public.categories  enable row level security;
alter table public.seasons     enable row level security;
alter table public.week_status enable row level security;
alter table public.sessions    enable row level security;
alter table public.category_docs enable row level security;
alter table public.admins      enable row level security;

do $$
declare t text;
begin
  foreach t in array array['categories', 'seasons', 'week_status', 'sessions', 'category_docs'] loop
    execute format('drop policy if exists "lecture publique" on public.%I', t);
    execute format('create policy "lecture publique" on public.%I for select to anon, authenticated using (true)', t);

    execute format('drop policy if exists "admin insert" on public.%I', t);
    execute format('create policy "admin insert" on public.%I for insert to authenticated with check (public.is_admin())', t);

    execute format('drop policy if exists "admin update" on public.%I', t);
    execute format('create policy "admin update" on public.%I for update to authenticated using (public.is_admin()) with check (public.is_admin())', t);

    execute format('drop policy if exists "admin delete" on public.%I', t);
    execute format('create policy "admin delete" on public.%I for delete to authenticated using (public.is_admin())', t);
  end loop;
end $$;

-- Un utilisateur connecté peut seulement voir sa propre ligne dans "admins"
-- (l'application s'en sert pour savoir s'il faut afficher les outils d'édition). Personne ne peut y écrire.
drop policy if exists "voir sa propre ligne" on public.admins;
create policy "voir sa propre ligne" on public.admins for select to authenticated using (user_id = auth.uid());

-- ---------- 4. Stockage des fichiers (bucket public en lecture) ----------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sessions', 'sessions', true, 20971520, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true,
      file_size_limit = 20971520,
      allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "sessions lecture publique" on storage.objects;
create policy "sessions lecture publique" on storage.objects
  for select to anon, authenticated using (bucket_id = 'sessions');

drop policy if exists "sessions admin insert" on storage.objects;
create policy "sessions admin insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'sessions' and public.is_admin());

drop policy if exists "sessions admin update" on storage.objects;
create policy "sessions admin update" on storage.objects
  for update to authenticated using (bucket_id = 'sessions' and public.is_admin()) with check (bucket_id = 'sessions' and public.is_admin());

drop policy if exists "sessions admin delete" on storage.objects;
create policy "sessions admin delete" on storage.objects
  for delete to authenticated using (bucket_id = 'sessions' and public.is_admin());

-- ---------- 5. Données initiales ----------

insert into public.categories (name, slug, sort, accent, subtitle, active) values
  ('U9',             'u9',             1, '#F59E0B', 'Mini-hand',               true),
  ('U11',            'u11',            2, '#FB923C', null,                      true),
  ('U13 Féminines',  'u13-feminines',  3, '#E11D74', null,                      true),
  ('U13 Masculins',  'u13-masculins',  4, '#2563EB', null,                      true),
  ('U15 Féminines',  'u15-feminines',  5, '#C026D3', null,                      true),
  ('U15 Masculins',  'u15-masculins',  6, '#0EA5E9', null,                      true),
  ('U18 Féminines',  'u18-feminines',  7, '#7C3AED', null,                      true),
  ('U18 Masculins',  'u18-masculins',  8, '#0F766E', null,                      true),
  ('Handfit',        'handfit',        9, '#16A34A', 'Hand santé et bien-être', true),
  ('Prépa physique', 'prepa-physique', 10, '#DC2626', 'Préparation physique',   true)
on conflict (slug) do nothing;

insert into public.seasons (label, start_date, end_date) values
  ('2025-2026', '2025-09-01', '2026-06-30'),
  ('2026-2027', '2026-09-01', '2027-06-30')
on conflict (label) do nothing;

-- Fin. Étape suivante (après création du compte dans Authentication > Users) :
-- exécuter supabase/declarer-admin.sql en remplaçant l'adresse e-mail.
