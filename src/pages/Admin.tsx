import { useState } from 'preact/hooks';
import { isDemo } from '../lib/api';
import { DEMO_EMAIL, DEMO_PASSWORD, resetDemo } from '../lib/api/demo';
import { signIn, signOut, useAuth } from '../lib/auth';
import { toast } from '../lib/toast';
import { Header, Icon, Link, Spinner } from '../components/ui';
import { AdminCategories } from './AdminCategories';
import { AdminImport } from './AdminImport';
import { AdminSeasons } from './AdminSeasons';

function Login() {
  const [email, setEmail] = useState(isDemo ? DEMO_EMAIL : '');
  const [password, setPassword] = useState(isDemo ? DEMO_PASSWORD : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: Event) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await signIn(email.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connexion impossible.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main class="page page-narrow">
      <form class="card-form" onSubmit={submit}>
        <h2>Connexion administrateur</h2>
        {isDemo && <p class="notice notice-info">Mode démo : identifiants pré-remplis ({DEMO_EMAIL} / {DEMO_PASSWORD}).</p>}
        <label>
          Adresse e-mail
          <input type="email" autocomplete="username" required value={email} onInput={(e) => setEmail((e.target as HTMLInputElement).value)} />
        </label>
        <label>
          Mot de passe
          <input type="password" autocomplete="current-password" required value={password} onInput={(e) => setPassword((e.target as HTMLInputElement).value)} />
        </label>
        {error && (
          <p class="form-error" role="alert">
            {error}
          </p>
        )}
        <button class="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Connexion…' : 'Se connecter'}
        </button>
        <Link to="/" class="btn btn-block">
          Retour à l’accueil
        </Link>
      </form>
    </main>
  );
}

function Menu() {
  const auth = useAuth();
  return (
    <main class="page page-narrow">
      <p class="muted">
        Connecté : <strong>{auth.email}</strong>
      </p>
      <section class="guide guide-static" aria-labelledby="publier">
        <div class="guide-head">
          <h2 id="publier">
            <Icon name="upload" size={20} /> Publier une séance en 3 gestes
          </h2>
        </div>
        <ol class="guide-steps">
          <li class="guide-step" style={{ '--i': 0 }}>
            <span class="guide-num" aria-hidden="true">1</span>
            <span class="guide-body"><strong>Ouvre la catégorie</strong><span>Depuis l’accueil, touche la carte de l’équipe.</span></span>
          </li>
          <li class="guide-step" style={{ '--i': 1 }}>
            <span class="guide-num" aria-hidden="true">2</span>
            <span class="guide-body"><strong>Touche la semaine</strong><span>La carte « Séance de cette semaine » y mène directement.</span></span>
          </li>
          <li class="guide-step" style={{ '--i': 2 }}>
            <span class="guide-num" aria-hidden="true">3</span>
            <span class="guide-body"><strong>« Ajouter des PDF » ou « Photo »</strong><span>Choisis un ou plusieurs fichiers, donne un titre à chacun, puis « Publier ». Partage ensuite le lien avec l’icône de partage.</span></span>
          </li>
        </ol>
        <p class="small muted">Les caractéristiques et documents d’une équipe se gèrent dans son onglet « Fiche catégorie ».</p>
      </section>
      <h2 class="group-title">Outils</h2>
      <ul class="menu-list">
        <li>
          <Link to="/fiches" class="menu-item">
            <Icon name="info" /> <span><strong>Fiches des catégories</strong><small>Caractéristiques et documents de chaque équipe</small></span>
          </Link>
        </li>
        <li>
          <Link to="/admin/import" class="menu-item">
            <Icon name="upload" /> <span><strong>Importer des séances</strong><small>Plusieurs fichiers d’un coup, affectés à des semaines</small></span>
          </Link>
        </li>
        <li>
          <Link to="/admin/categories" class="menu-item">
            <Icon name="edit" /> <span><strong>Catégories</strong><small>Ajouter, renommer, réordonner, masquer</small></span>
          </Link>
        </li>
        <li>
          <Link to="/admin/seasons" class="menu-item">
            <Icon name="doc" /> <span><strong>Saisons</strong><small>Créer la saison suivante (sept. → juin)</small></span>
          </Link>
        </li>
        <li>
          <Link to="/" class="menu-item">
            <Icon name="back" /> <span><strong>Voir l’application</strong><small>Les boutons d’édition apparaissent quand tu es connecté</small></span>
          </Link>
        </li>
      </ul>
      <button class="btn btn-block" onClick={() => void signOut().then(() => toast('Déconnecté'))}>
        <Icon name="logout" size={20} /> Se déconnecter
      </button>
      {isDemo && (
        <button
          class="btn btn-block btn-danger"
          onClick={() => {
            if (window.confirm('Remettre les données de démonstration à zéro ?')) {
              resetDemo();
              window.location.reload();
            }
          }}
        >
          Réinitialiser la démo
        </button>
      )}
    </main>
  );
}

export function AdminRoot({ sub }: { sub: string }) {
  const auth = useAuth();
  const titles: Record<string, string> = { '': 'Administration', import: 'Importer des séances', categories: 'Catégories', seasons: 'Saisons' };
  const title = titles[sub] ?? 'Administration';
  const back = sub ? '/admin' : '/';

  if (!auth.ready)
    return (
      <>
        <Header title="Administration" back="/" />
        <Spinner />
      </>
    );

  return (
    <>
      <Header title={auth.admin ? title : 'Administration'} back={auth.admin ? back : '/'} />
      {!auth.admin ? (
        <>
          {auth.email && <p class="notice notice-error page">Ce compte n’a pas les droits d’administration (voir le README, étape « Déclarer l’administrateur »).</p>}
          <Login />
        </>
      ) : sub === 'import' ? (
        <AdminImport />
      ) : sub === 'categories' ? (
        <AdminCategories />
      ) : sub === 'seasons' ? (
        <AdminSeasons />
      ) : (
        <Menu />
      )}
    </>
  );
}
