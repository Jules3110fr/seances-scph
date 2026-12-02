import { api } from '../lib/api';
import { useAsync } from '../lib/async';
import { useAuth } from '../lib/auth';
import type { Category, WeekSummary } from '../lib/types';
import { ageGroup, currentSeasonStartYear, focusWeek, formatRange } from '../lib/weeks';
import { ErrorBox, Header, Icon, Link, Spinner } from '../components/ui';

function StatusPill({ summary }: { summary?: WeekSummary }) {
  if (summary?.isOff) return <span class="pill pill-off">Off</span>;
  if (summary && summary.fileCount > 0)
    return (
      <span class="pill pill-ok">
        <Icon name="doc" size={14} /> Séance dispo
      </span>
    );
  return <span class="pill pill-empty">Pas encore publiée</span>;
}

export function Home() {
  const auth = useAuth();
  const sy = currentSeasonStartYear();
  const focus = focusWeek(sy);
  const { data, error, loading, reload } = useAsync(async () => {
    const [categories, week] = await Promise.all([api.listCategories(), api.weekAcrossCategories(focus.weekStart)]);
    return { categories: categories.filter((c) => c.active), week };
  }, [focus.weekStart]);

  const groups: [string, Category[]][] = [];
  for (const c of data?.categories ?? []) {
    const g = ageGroup(c.name);
    const found = groups.find((x) => x[0] === g);
    if (found) found[1].push(c);
    else groups.push([g, [c]]);
  }

  return (
    <>
      <Header
        big
        title="Séances jeunes"
        subtitle="SC Parthenay Handball"
        right={
          auth.admin ? (
            <Link to="/admin" class="chip chip-accent">
              Admin
            </Link>
          ) : undefined
        }
      />
      <main class="page">
        <p class="week-caption">
          {focus.isCurrent ? 'Cette semaine' : 'Prochaine semaine'} : <strong>{formatRange(focus.weekStart)}</strong>
        </p>
        {loading && <Spinner />}
        {error && <ErrorBox message={error} onRetry={reload} />}
        {groups.map(([group, cats]) => (
          <section key={group} aria-labelledby={`g-${group}`}>
            <h2 id={`g-${group}`} class="group-title">
              {group === 'Autres' ? 'Autres catégories' : group}
            </h2>
            <ul class="card-grid">
              {cats.map((c) => (
                <li key={c.id}>
                  <Link to={`/c/${c.slug}`} class="cat-card" style={{ '--accent-cat': c.accent || 'var(--violet)' }}>
                    <span class="cat-dot" aria-hidden="true" />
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
      </main>
    </>
  );
}
