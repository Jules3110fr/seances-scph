import { useEffect } from 'preact/hooks';
import { api } from '../lib/api';
import { useAsync } from '../lib/async';
import { ErrorBox, Header, Icon, Link, Spinner } from '../components/ui';
import { parseInfo } from './CategoryInfo';
import { groupCategories, groupLabel } from './Home';

/** Vue d'ensemble : une carte par catégorie avec ses principales caractéristiques. */
export function Fiches() {
  const { data, error, loading, reload } = useAsync(async () => (await api.listCategories()).filter((c) => c.active), []);
  useEffect(() => {
    document.title = 'Fiches des catégories — SCPH';
    return () => {
      document.title = 'Séances jeunes — SCPH';
    };
  }, []);
  let n = 0;

  return (
    <>
      <Header title="Fiches des catégories" subtitle="Caractéristiques et documents" back="/" />
      <main class="page">
        <p class="lead">Touche une catégorie pour voir sa fiche complète et ses documents.</p>
        {loading && <Spinner />}
        {error && <ErrorBox message={error} onRetry={reload} />}
        {groupCategories(data ?? []).map(([group, cats]) => (
          <section key={group} aria-labelledby={`f-${group}`}>
            <h2 id={`f-${group}`} class="group-title">
              {groupLabel(group)}
            </h2>
            <ul class="fiche-list">
              {cats.map((c) => {
                const lines = parseInfo(c.info);
                const shown = lines.slice(0, 3);
                return (
                  <li key={c.id} class="rise" style={{ '--i': n++ }}>
                    <Link to={`/c/${c.slug}/fiche`} class="fiche-card" style={{ '--accent-cat': c.accent || 'var(--violet)' }}>
                      <span class="fiche-head">
                        <span class="cat-dot" aria-hidden="true" />
                        <strong>{c.name}</strong>
                        <Icon name="arrow" size={18} />
                      </span>
                      {c.subtitle && <span class="cat-sub">{c.subtitle}</span>}
                      {shown.length > 0 ? (
                        <span class="fiche-lines">
                          {shown.map((l, i) => (
                            <span key={i}>{'label' in l ? <><b>{l.label}</b> {l.value}</> : l.text}</span>
                          ))}
                          {lines.length > 3 && <span class="muted">+ {lines.length - 3} autre{lines.length - 3 > 1 ? 's' : ''}…</span>}
                        </span>
                      ) : (
                        <span class="muted small">Fiche à compléter</span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </main>
    </>
  );
}
