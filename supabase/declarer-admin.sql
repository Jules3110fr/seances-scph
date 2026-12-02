-- À exécuter UNE FOIS, après avoir créé l'utilisateur dans Supabase > Authentication > Users.
-- Remplacer l'adresse ci-dessous par celle du compte administrateur (garder les apostrophes).
insert into public.admins (user_id)
select id from auth.users where email = 'VOTRE_EMAIL@exemple.fr'
on conflict do nothing;

-- Vérification : doit afficher 1 ligne avec votre adresse.
select u.email from public.admins a join auth.users u on u.id = a.user_id;
