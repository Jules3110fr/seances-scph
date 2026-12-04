-- Remet la catégorie U11 (une seule équipe), entre U9 et U13.
insert into public.categories (name, slug, sort, accent, subtitle, active)
values ('U11', 'u11', 2, '#FB923C', null, true)
on conflict (slug) do update set active = true;
