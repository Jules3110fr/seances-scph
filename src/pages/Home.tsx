import { api } from '../lib/api';
import { useAsync } from '../lib/async';
import { useAuth } from '../lib/auth';
import { useGuide } from '../lib/guide';
import type { Category, WeekSummary } from '../lib/types';
import { ageGroup, currentSeasonStartYear, focusWeek, formatRange } from '../lib/weeks';
import { ErrorBox, GuideCard, Header, Icon, Link } from '../components/ui';

function StatusPill({ summary }: { summary?: WeekSummary }) {
  if (summary?.isOff) return <span class="pill pill-off">Pas d’entraînement</span>;
  if (summary && summary.fileCount > 0)
    return (
      <span class="pill pill-ok">
        <Icon name="check" size={14} /> {summary.fileCount > 1 ? `${summary.fileCount} fichiers dispo` : 'Séance dispo'}
      </span>
    );
  return <span class="pill pill-empty">Pas encore publiée</span>;
}

export function groupLabel(group: string): string {
  return group === 'Autres' ? 'Séances spécifiques' : group;
}

/** Regroupe les catégories par âge (U9, U13…) dans l'ordre choisi par l'admin. */
export function groupCategories(list: Category[]): [string, Category[]][] {
  const groups: [string, Category[]][] = [];
  for (const c of list) {
    const g = ageGroup(c.name);
    const found = groups.find((x) => x[0] === g);
    if (found) found[1].push(c);
    else groups.push([g, [c]]);
  }
  return groups;
}

function CardSkeletons() {
  return (
    <ul class="card-grid" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <li key={i}>
          <div class="cat-card cat-skeleton" />
        </li>
      ))}
    </ul>
  );
}

export function Home() {
  const auth = useAuth();
  const guide = useGuide('accueil');
  const sy = currentSeasonStartYear();
  const focus = focusWeek(sy);
  const { data, error, loading, reload } = useAsync(async () => {
    const [categories, week] = await Promise.all([api.listCategories(), api.weekAcrossCategories(focus.weekStart)]);
    return { categories: categories.filter((c) => c.active), week };
  }, [focus.weekStart]);

  const groups = groupCategories(data?.categories ?? []);
  const published = data ? data.categories.filter((c) => (data.week[c.id]?.fileCount ?? 0) > 0).length : 0;
  let n = 0; // index d'apparition (animation en cascade)

  return (
    <>
      <Header
        big
        title="Séances jeunes"
        subtitle="SC Parthenay Handball"
        right={
          <>
            {!guide.open && (
              <button class="icon-btn icon-btn-light" aria-label="Comment ça marche ?" onClick={guide.show}>
                <Icon name="help" />
              </button>
            )}
            {auth.admin && (
              <Link to="/admin" class="chip chip-accent">
                Admin
              </Link>
            )}
          </>
        }
      />
      <main class="page">
        <section class="hero-week" aria-live="polite">
          <span class="hero-icon" aria-hidden="true">
            <Icon name="calendar" size={26} />
          </span>
          <div>
            <p class="hero-label">{focus.isCurrent ? 'Cette semaine' : 'Prochaine semaine'}</p>
            <p class="hero-dates">{formatRange(focus.weekStart)}</p>
          </div>
          {data && data.categories.length > 0 && (
            <p class="hero-count">
              <strong>{published}</strong>/{data.categories.length}
              <span>séances en ligne</span>
            </p>
          )}
        </section>

        <GuideCard
          id="accueil"
          title="Comment ça marche ?"
          open={guide.open}
          onClose={guide.hide}
          steps={[
            { icon: 'list', title: 'Choisis ta catégorie', text: 'Touche la carte de l’équipe que tu entraînes, juste en dessous.' },
            { icon: 'calendar', title: 'Ouvre la semaine', text: 'La semaine en cours est surlignée en jaune. Les autres semaines restent accessibles.' },
            { icon: 'doc', title: 'Consulte la séance', text: 'Zoome avec deux doigts, télécharge le PDF, ou partage le lien avec ton binôme.' },
            { icon: 'info', title: 'Besoin d’infos ?', text: 'L’onglet « Fiche catégorie » regroupe les caractéristiques et les documents de chaque équipe.' },
          ]}
        />

        {loading && <CardSkeletons />}
        {error && <ErrorBox message={error} onRetry={reload} />}
        {groups.map(([group, cats]) => (
          <section key={group} aria-labelledby={`g-${group}`}>
            <h2 id={`g-${group}`} class="group-title">
              {groupLabel(group)}
            </h2>
            <ul class="card-grid">
              {cats.map((c) => (
                <li key={c.id} class="rise" style={{ '--i': n++ }}>
                  <Link to={`/c/${c.slug}`} class="cat-card" style={{ '--accent-cat': c.accent || 'var(--violet)' }}>
                    <span class="cat-top">
                      <span class="cat-dot" aria-hidden="true" />
                      <span class="cat-go" aria-hidden="true">
                        <Icon name="arrow" size={18} />
                      </span>
                    </span>
                    <span class="cat-name">{c.name}</span>
                    {c.subtitle && <span class="cat-sub">{c.subtitle}</span>}
                    <StatusPill summary={data?.week[c.id]} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {data && data.categories.length === 0 && <p class="muted center">Aucune catégorie pour le moment.</p>}

        {data && data.categories.length > 0 && (
          <Link to="/fiches" class="wide-link rise" style={{ '--i': n++ }}>
            <span class="wide-link-icon" aria-hidden="true">
              <Icon name="info" />
            </span>
            <span>
              <strong>Fiches des catégories</strong>
              <small>Caractéristiques et documents de chaque équipe</small>
            </span>
            <Icon name="arrow" />
          </Link>
        )}
      </main>
    </>
  );
}
