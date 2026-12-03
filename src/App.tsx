import { useEffect } from 'preact/hooks';
import { isDemo } from './lib/api';
import { usePath } from './lib/router';
import { useAuth } from './lib/auth';
import { Header, Link, Toasts } from './components/ui';
import { AdminRoot } from './pages/Admin';
import { CategoryInfo } from './pages/CategoryInfo';
import { CategoryPage } from './pages/CategoryPage';
import { Fiches } from './pages/Fiches';
import { Home } from './pages/Home';
import { WeekPage } from './pages/WeekPage';

function NotFound() {
  return (
    <>
      <Header title="Page introuvable" back="/" />
      <main class="page">
        <div class="notice">
          <p>Cette page n’existe pas.</p>
          <Link to="/" class="btn btn-primary">
            Retour à l’accueil
          </Link>
        </div>
      </main>
    </>
  );
}

export function App() {
  const path = usePath();
  useAuth(); // initialise la session (admin éventuel) dès le démarrage
  useEffect(() => {
    document.documentElement.lang = 'fr';
  }, []);

  let view;
  let m: RegExpExecArray | null;
  if (path === '/') view = <Home />;
  else if ((m = /^\/c\/([^/]+)\/s\/([^/]+)$/.exec(path))) view = <WeekPage key={`${m[1]}/${m[2]}`} slug={decodeURIComponent(m[1])} week={decodeURIComponent(m[2])} />;
  else if ((m = /^\/c\/([^/]+)\/fiche$/.exec(path))) view = <CategoryInfo key={`f-${m[1]}`} slug={decodeURIComponent(m[1])} />;
  else if (path === '/fiches') view = <Fiches />;
  else if ((m = /^\/c\/([^/]+)$/.exec(path))) view = <CategoryPage key={m[1]} slug={decodeURIComponent(m[1])} />;
  else if ((m = /^\/admin(?:\/([a-z]+))?$/.exec(path))) view = <AdminRoot sub={m[1] ?? ''} />;
  else view = <NotFound />;

  return (
    <>
      {isDemo && (
        <div class="demo-banner" role="note">
          Mode démo : données fictives enregistrées uniquement sur cet appareil.{' '}
          <Link to="/admin">Espace admin</Link>
        </div>
      )}
      {view}
      <Toasts />
    </>
  );
}
