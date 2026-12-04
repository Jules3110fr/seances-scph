# Séances SCPH Jeunes

Application web (installable sur téléphone) pour publier les séances d'entraînement des catégories jeunes du SC Parthenay Handball et les partager aux éducateurs **par simple lien**.

- **Lecteurs (éducateurs)** : ouvrent le lien, choisissent la catégorie puis la semaine, et voient le PDF ou l'image directement dans l'application. Aucun compte, aucun code.
- **Administrateur (toi)** : un seul compte (e-mail + mot de passe). Une fois connecté, des boutons d'édition apparaissent (ajouter un fichier, marquer une semaine « Off », etc.).
- **Coût : 0 €** (Supabase gratuit pour la base et les fichiers, GitHub ou Cloudflare gratuit pour héberger le site).

> Tu n'as pas besoin de savoir programmer. Suis les étapes dans l'ordre. Compte environ 45 minutes la première fois.

---

## Sommaire

1. [Essayer tout de suite (mode démo)](#1-essayer-tout-de-suite-mode-démo)
2. [Créer le service Supabase (base de données + fichiers)](#2-créer-le-service-supabase)
3. [Créer le compte administrateur](#3-créer-le-compte-administrateur)
4. [Récupérer les 2 clés Supabase](#4-récupérer-les-2-clés-supabase)
5. [Mettre le code sur GitHub](#5-mettre-le-code-sur-github)
6. [Publier le site](#6-publier-le-site) (GitHub Pages **ou** Cloudflare Pages)
7. [Utiliser l'application au quotidien (admin)](#7-utiliser-lapplication-au-quotidien-admin)
8. [Installer l'application sur un téléphone](#8-installer-lapplication-sur-un-téléphone)
9. [Partager le lien](#9-partager-le-lien)
10. [Personnaliser (logo, couleurs)](#10-personnaliser-logo-couleurs)
11. [Bon à savoir et dépannage](#11-bon-à-savoir-et-dépannage)
12. [Pour les développeurs](#12-pour-les-développeurs)

---

## 1. Essayer tout de suite (mode démo)

Si les clés Supabase ne sont pas renseignées, l'application démarre automatiquement en **mode démo** : des catégories et des séances fictives sont enregistrées dans le navigateur, rien n'est envoyé en ligne. C'est parfait pour découvrir l'interface.

Il faut installer [Node.js](https://nodejs.org) (version « LTS », 20 ou plus), puis, dans un terminal ouvert dans ce dossier :

```bash
npm install
npm run dev
```

Ouvre ensuite l'adresse affichée (en général <http://localhost:5173>). Pour tester sur ton téléphone connecté au même Wi-Fi : `npm run dev -- --host` puis ouvre l'adresse « Network » indiquée.

En démo, l'espace admin est à l'adresse `/admin` (lien aussi dans le bandeau jaune). Identifiants pré-remplis : `admin@demo.fr` / `demo`. Le bouton « Réinitialiser la démo » remet les données de départ.

---

## 2. Créer le service Supabase

1. Va sur <https://supabase.com> et clique sur **Start your project** ; crée un compte (tu peux utiliser ton compte GitHub ou ton e-mail).
2. Clique sur **New project**.
   - **Name** : `seances-scph` (ce que tu veux).
   - **Database Password** : choisis un mot de passe et **note-le** (tu ne t'en serviras pas au quotidien).
   - **Region** : choisis une région européenne (par exemple *West EU (Paris)* ou *Frankfurt*).
   - Plan : **Free**.
   - Clique sur **Create new project** et attends 1 à 2 minutes.
3. Dans le menu de gauche, ouvre **SQL Editor**, puis **New query**.
4. Ouvre le fichier `supabase/schema.sql` de ce projet, **copie tout son contenu**, colle-le dans l'éditeur, puis clique sur **Run**.
   Tu dois voir « Success. No rows returned ». Cela crée les tables, les règles de sécurité, le dossier de stockage des fichiers et les 9 catégories de départ (U9, U13, U15, U18, Handfit, Prépa physique).
   *Projet déjà installé avant décembre 2026 : exécute plutôt `supabase/migration-2026-12-fiches.sql` (fiches de catégorie, U9, Handfit, Prépa, suppression des U11).*

---

## 3. Créer le compte administrateur

1. Dans Supabase, menu de gauche : **Authentication** puis **Users**.
2. Clique sur **Add user** puis **Create new user**.
   - **Email** : ton adresse e-mail.
   - **Password** : un mot de passe solide (c'est celui que tu utiliseras pour te connecter à l'application).
   - Coche **Auto Confirm User**.
   - Clique sur **Create user**.
3. **Déclare ce compte comme administrateur** (sans cette étape, personne ne peut rien modifier) :
   - Retourne dans **SQL Editor** > **New query**.
   - Ouvre le fichier `supabase/declarer-admin.sql`, copie son contenu, **remplace `VOTRE_EMAIL@exemple.fr` par ton adresse** (en gardant les apostrophes), puis **Run**.
   - Le résultat doit afficher une ligne avec ton adresse.
4. *(Recommandé)* Empêche toute autre inscription : **Authentication** > **Sign In / Providers** (ou **Settings**) > désactive **Allow new users to sign up**.

> Sécurité : même sans l'étape 4, seul le compte déclaré à l'étape 3 peut écrire. Tout le monde peut **lire**, personne d'autre ne peut **modifier**.

---

## 4. Récupérer les 2 clés Supabase

Dans Supabase : **Project Settings** (roue dentée) > **API** (ou **Data API / API Keys**). Note :

- **Project URL** : de la forme `https://xxxxxxxx.supabase.co`
- **anon public key** (clé « anon » / « publishable ») : une longue suite de caractères.

Ces deux valeurs sont **publiques par conception** : ce n'est pas un secret, la sécurité est assurée par les règles du `schema.sql`.
⚠️ Ne copie **jamais** la clé `service_role` (celle-là est secrète).

**Pour tester en local avec ton vrai Supabase** : copie `.env.example` en `.env.local`, colle les deux valeurs, puis `npm run dev`. L'application n'est plus en mode démo.

---

## 5. Mettre le code sur GitHub

1. Crée un compte sur <https://github.com> si besoin.
2. Clique sur **+** (en haut à droite) > **New repository**.
   - Nom : par exemple `seances-scph`.
   - Visibilité : **Public** si tu utilises GitHub Pages gratuit (un dépôt privé n'est pas publiable gratuitement sur GitHub Pages ; avec Cloudflare Pages, privé possible).
   - Ne coche aucune case « Add a README… ». Clique sur **Create repository**.
3. Envoie le contenu de ce dossier (sans `node_modules`) :
   - **Méthode simple (sans ligne de commande)** : sur la page du dépôt vide, clique sur **uploading an existing file** et glisse tous les fichiers et dossiers du projet (y compris le dossier caché `.github`, très important). Si ton ordinateur masque les dossiers cachés, utilise plutôt la méthode ci-dessous.
   - **Méthode terminal** :
     ```bash
     git init
     git add .
     git commit -m "Première version"
     git branch -M main
     git remote add origin https://github.com/TON-COMPTE/seances-scph.git
     git push -u origin main
     ```
4. Ajoute les clés Supabase dans GitHub : dépôt > **Settings** > **Secrets and variables** > **Actions** > onglet **Secrets** > **New repository secret** (à faire 2 fois) :

   | Nom exact | Valeur |
   |---|---|
   | `VITE_SUPABASE_URL` | le *Project URL* de l'étape 4 |
   | `VITE_SUPABASE_ANON_KEY` | la clé *anon public* de l'étape 4 |

---

## 6. Publier le site

Choisis **une** des deux options.

### Option A : GitHub Pages (la plus simple)

1. Dépôt > **Settings** > **Pages** > **Build and deployment** > **Source** : choisis **GitHub Actions**.
2. Va dans l'onglet **Actions** : le workflow « Déployer sur GitHub Pages » se lance à chaque envoi de code (tu peux aussi cliquer sur **Run workflow**). Attends la coche verte (2 minutes).
3. Ton site est disponible à l'adresse : `https://TON-COMPTE.github.io/seances-scph/`.

*(Si tu as un nom de domaine personnalisé, crée dans **Settings > Secrets and variables > Actions > Variables** une variable `VITE_BASE` valant `/`.)*

### Option B : Cloudflare Pages

1. Crée un compte sur <https://dash.cloudflare.com>. Dans **Workers & Pages** > **Create** > **Pages**, crée un projet (« Direct upload » avec un petit fichier quelconque suffit) et note son **nom**.
2. Crée un **jeton d'API** : **My Profile** > **API Tokens** > **Create Token** > modèle *Edit Cloudflare Workers* (ou droit « Cloudflare Pages : Edit »). Note aussi ton **Account ID** (visible dans la page d'accueil du compte).
3. Dans GitHub, dépôt > **Settings** > **Secrets and variables** > **Actions** :
   - Secrets : `CLOUDFLARE_API_TOKEN` et `CLOUDFLARE_ACCOUNT_ID`.
   - Variables (onglet **Variables**) : `DEPLOY_TARGET` = `cloudflare` et `CLOUDFLARE_PROJECT_NAME` = le nom du projet Pages.
4. Onglet **Actions** > « Déployer sur Cloudflare Pages » > **Run workflow**. Le site est à l'adresse `https://NOM-DU-PROJET.pages.dev`.

*(Alternative sans GitHub Actions : dans Cloudflare Pages, « Connect to Git », commande de build `npm run build`, dossier `dist`, et variables d'environnement `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`.)*

### Garder Supabase éveillé (automatique)

Le projet Supabase gratuit se met en pause après 7 jours sans activité. Le workflow « Garder Supabase éveillé » envoie une requête tous les 3 jours, **sans rien à faire** une fois les secrets de l'étape 5 renseignés. Tu peux le tester : **Actions** > « Garder Supabase éveillé » > **Run workflow**.
Remarque : GitHub désactive les tâches planifiées d'un dépôt public sans aucune activité pendant 60 jours ; si cela arrive, un clic sur **Enable workflow** (onglet Actions) les réactive.

---

## 7. Utiliser l'application au quotidien (admin)

1. Ouvre `ADRESSE-DU-SITE/admin` (il n'y a volontairement aucun lien de connexion visible pour les lecteurs). Connecte-toi avec ton e-mail et ton mot de passe. Ajoute cette page à tes favoris.
2. **Publier une séance** : accueil > ta catégorie > la semaine > **Ajouter des PDF** (un ou plusieurs PDF/images depuis le téléphone) ou **Photo** (appareil photo). Chaque fichier reçoit un titre (proposé d'après son nom, modifiable), puis **Publier**. Une semaine peut contenir plusieurs fichiers : les éducateurs voient un sommaire avec leurs titres.
   - PDF : 20 Mo maximum. Images : 10 Mo maximum ; elles sont automatiquement réduites (2000 px) pour économiser l'espace gratuit.
   - Sur chaque fichier : monter/descendre, **Titre**, **Remplacer**, **Supprimer**.
3. **Semaine sans entraînement** : ouvre la semaine > **Marquer « Off »**. Coche « Appliquer à toutes les catégories » pour les vacances. Les lecteurs voient aussitôt « Pas d'entraînement cette semaine ».
4. **Importer les anciennes séances** : `/admin` > **Importer des séances**. Choisis la saison, la catégorie, la première semaine, sélectionne plusieurs fichiers : ils sont affectés à des semaines successives (modifiable ligne par ligne), puis **Envoyer**.
5. **Fiche d'une catégorie** : ouvre la catégorie > onglet **Fiche catégorie** > **Modifier** pour saisir ses caractéristiques (une par ligne, « Libellé : valeur », ex. « Ballon : taille 1 »), et **Ajouter un document** pour joindre des PDF ou images (règlement, planning…). La page `/fiches` regroupe toutes les fiches.
6. **Catégories** : `/admin` > **Catégories** : ajouter, renommer, réordonner (flèches), masquer, couleur et libellé secondaire. L'adresse (slug) d'une catégorie existante ne change pas, pour ne pas casser les liens déjà partagés.
7. **Nouvelle saison** : `/admin` > **Saisons** > **Créer la saison 20XX-20YY**. Toutes les semaines (du 1er septembre au 30 juin) sont générées automatiquement. De juillet à août, l'accueil affiche déjà la saison à venir.

Les semaines vont du lundi au dimanche ; la saison commence la semaine du 1er septembre et se termine la semaine du 30 juin.

---

## 8. Installer l'application sur un téléphone

- **Android (Chrome)** : ouvre le lien > menu ⋮ > **Installer l'application** (ou « Ajouter à l'écran d'accueil »).
- **iPhone / iPad (Safari uniquement)** : ouvre le lien > bouton **Partager** (carré avec une flèche) > **Sur l'écran d'accueil** > **Ajouter**.

Une fois installée, l'application s'ouvre comme une appli normale. **Les séances déjà consultées restent disponibles sans réseau** (utile dans une salle sans couverture) ; les nouvelles séances nécessitent une connexion.

---

## 9. Partager le lien

- Lien général : l'adresse du site.
- Lien d'une catégorie : ouvre la catégorie > icône de partage (en haut à droite). Exemple : `…/c/u13-feminines`.
- Lien d'une semaine précise : ouvre la semaine > icône de partage. Exemple : `…/c/u13-feminines/s/2026-11-30`.

Le bouton de partage ouvre le menu du téléphone (WhatsApp, SMS, e-mail…). Sur ordinateur, il copie simplement le lien. Les personnes qui reçoivent le lien voient la page directement, **sans bouton d'édition ni de connexion**.

---

## 10. Personnaliser (logo, couleurs)

- **Logo** : le logo du club est dans `assets/logo-scph.png`. Pour le changer, remplace ce fichier (PNG carré à fond transparent, 1000 px ou plus), puis régénère les logos du site et les icônes d'installation : `npm i --no-save sharp` puis `node scripts/make-icons.mjs`.
- **Animation d'ouverture** : définie en haut du fichier `index.html` (bloc `#splash`). Elle dure environ 2 secondes et se passe d'un simple toucher.
- **Couleurs** : tout est regroupé en haut du fichier `src/styles.css` (bloc `:root`). Les couleurs actuelles viennent du logo : violet `#66306E`, jaune `#F5DF4D`, gris `#939598`. Pense aussi à `theme_color` dans `vite.config.ts` (couleur de la barre du téléphone).

Après modification, renvoie les fichiers sur GitHub : le site se met à jour tout seul.

---

## 11. Bon à savoir et dépannage

- **Limites gratuites Supabase** (au moment de l'écriture) : environ 1 Go de fichiers et 500 Mo de base de données : très largement suffisant pour des PDF et photos compressées sur plusieurs saisons.
- **« E-mail ou mot de passe incorrect »** : vérifie que l'utilisateur existe (étape 3) et que « Auto Confirm User » était coché.
- **Connecté, mais aucun bouton d'édition** : l'étape 3.3 (`declarer-admin.sql`) n'a pas été faite, ou l'adresse e-mail saisie ne correspond pas. Relance-la.
- **Le site affiche le bandeau jaune « Mode démo »** : les secrets `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` sont absents ou mal nommés ; corrige-les puis relance le workflow de déploiement (Actions > Run workflow).
- **Un lien direct affiche « 404 » (GitHub Pages)** : vérifie que le déploiement a bien été fait par le workflow fourni (il crée le fichier de repli `404.html`).
- **L'application ne montre pas la dernière version** : ferme complètement l'application et rouvre-la (la mise à jour se fait au lancement suivant).
- **Un fichier est refusé** : PDF > 20 Mo ou image illisible. Compresse le PDF (ou exporte-le en qualité « web ») et réessaie.
- **Confidentialité** : aucun cookie de suivi, aucune donnée sur les lecteurs, aucun nom de joueur à saisir. Les fichiers publiés sont accessibles à toute personne qui connaît leur adresse précise : n'y mets pas d'informations personnelles.

---

## 12. Pour les développeurs

Stack : Vite + TypeScript + Preact, CSS maison, `@supabase/supabase-js`, `pdfjs-dist` (chargé à la demande), `vite-plugin-pwa`.

```bash
npm install
npm run dev        # développement (mode démo si .env.local absent)
npm run build      # vérification TypeScript + build de production dans dist/
npm run preview    # servir dist/ en local
```

Structure :

```
src/lib/weeks.ts        calcul des semaines (lundi->dimanche, Europe/Paris, saison sept->juin)
src/lib/api/            interface Api + implémentations supabase.ts et demo.ts
src/pages/              Home, CategoryPage, WeekPage, Admin*
src/components/         visionneuses PDF/image (pdf.js, zoom pincé), UI
supabase/schema.sql     tables, RLS, bucket, données initiales
.github/workflows/      déploiement GitHub Pages / Cloudflare Pages, keep-alive Supabase
```

Points d'attention :

- Variable `VITE_BASE` : sous-dossier de publication (GitHub Pages « projet »). Vide ou `/` sinon.
- Routage « History » (`/c/:slug`, `/c/:slug/s/AAAA-MM-JJ`) avec repli SPA : natif sur Cloudflare Pages, `404.html` copié par le workflow sur GitHub Pages.
- Sécurité : lecture publique ; écriture réservée aux comptes présents dans `public.admins` (fonction `is_admin()`), pour les tables **et** le bucket `sessions`. Aucune clé secrète dans le dépôt.
- Hors-ligne : l'app shell est pré-cachée ; les fichiers de séances (`/storage/v1/object/public/sessions/`) sont en *CacheFirst*, les données (`/rest/v1/`) en *NetworkFirst*.
- Régénérer des données de démo / icônes : voir `scripts/` (nécessite `sharp` et `pdf-lib` en installation temporaire : `npm i --no-save sharp pdf-lib`).
