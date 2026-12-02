import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { api } from '../lib/api';
import { useAsync } from '../lib/async';
import { useAuth } from '../lib/auth';
import { absoluteUrl } from '../lib/router';
import { shareLink } from '../lib/share';
import { currentSeasonStartYear, focusWeek, formatRange, monthLabel, todayParis, weeksOfSeason, mondayOf } from '../lib/weeks';
import type { WeekSummary } from '../lib/types';
import { ErrorBox, Header, Icon, Link, Spinner } from '../components/ui';

export function CategoryPage({ slug }: { slug: string }) {
  const auth = useAuth();
  const base = useAsync(async () => {
    const [categories, seasons] = await Promise.all([api.listCategories(), api.listSeasons()]);
    return { category: categories.find((c) => c.slug === slug) ?? null, seasons };
  }, [slug]);

  const category = base.data?.category ?? null;
  const seasons = base.data?.seasons ?? [];
  const defaultYear = currentSeasonStartYear();
  const [year, setYear] = useState<number>(defaultYear);

  // Liste de saisons proposées : celles de la base + la saison courante calculée (au cas où la table est vide)
  const options: { year: number; label: string }[] = useMemo(() => {
    const map = new Map<number, string>();
    for (const s of seasons) map.set(Number(s.start_date.slice(0, 4)), s.label);
    if (!map.has(defaultYear)) map.set(defaultYear, `${defaultYear}-${defaultYear + 1}`);
    return [...map.entries()].sort((a, b) => b[0] - a[0]).map(([y, label]) => ({ year: y, label }));
  }, [seasons, defaultYear]);

  const weeks = useMemo(() => weeksOfSeason(year), [year]);
  const from = weeks[0].weekStart;
  const to = weeks[weeks.length - 1].weekStart;

  const overview = useAsync(
    async () => (category ? api.categoryOverview(category.id, from, to) : {}),
    [category?.id, from, to],
  );

  const today = todayParis();
  const currentMonday = mondayOf(today);
  const focus = focusWeek(year, today);
  const currentRef = useRef<HTMLAnchorElement | null>(null);
  const scrolled = useRef<string>('');

  // Défilement automatique sur la semaine en cours (une fois les données affichées)
  const ready = !!category && !overview.loading && overview.data !== null;
  useEffect(() => {
    if (!ready || !category) return;
    const key = `${category.id}-${year}`;
    if (scrolled.current === key) return;
    const t = setTimeout(() => {
      scrolled.current = key;
      currentRef.current?.scrollIntoView({ block: 'center' });
    }, 80);
    return () => clearTimeout(t);
  }, [ready, category?.id, year]);

  useEffect(() => {
    if (category) document.title = `${category.name} — Séances SCPH`;
    return () => {
      document.title = 'Séances jeunes — SCPH';
    };
  }, [category?.name]);

  if (base.loading) return (<><Header title="Chargement…" back="/" /><Spinner /></>);
  if (base.error) return (<><Header title="Erreur" back="/" /><main class="page"><ErrorBox message={base.error} onRetry={base.reload} /></main></>);
  if (!category)
    return (
      <>
        <Header title="Catégorie introuvable" back="/" />
        <main class="page">
          <div class="notice">
            <p>Ce lien ne correspond à aucune catégorie.</p>
            <Link to="/" class="btn btn-primary">
              Retour à l’accueil
            </Link>
          </div>
        </main>
      </>
    );

  const data: Record<string, WeekSummary> = overview.data ?? {};
  const months: [string, typeof weeks][] = [];
  for (const w of weeks) {
    const last = months[months.length - 1];
    if (last && last[0] === w.monthKey) last[1].push(w);
    else months.push([w.monthKey, [w]]);
  }

  return (
    <>
      <Header
        title={category.name}
        subtitle={category.subtitle ?? undefined}
        back="/"
        right={
          <button class="icon-btn icon-btn-light" aria-label="Partager le lien de la catégorie" onClick={() => void shareLink(`${category.name} — séances`, absoluteUrl(`/c/${category.slug}`))}>
            <Icon name="share" />
          </button>
        }
      />
      <div class="season-bar">
        <label for="season">Saison</label>
        <select id="season" value={year} onChange={(e) => setYear(Number((e.target as HTMLSelectElement).value))}>
          {options.map((o) => (
            <option key={o.year} value={o.year}>
              {o.label}
            </option>
          ))}
        </select>
        {auth.admin && <span class="chip chip-accent">Mode admin</span>}
      </div>
      <main class="page page-list">
        {overview.error && <ErrorBox message={overview.error} onRetry={overview.reload} />}
        <div class="week-list">
          {months.map(([monthKey, list]) => (
            <section key={monthKey} class="month-group" aria-label={monthLabel(monthKey)}>
              <h2 class="month-title">{monthLabel(monthKey)}</h2>
              <ol>
                {list.map((w) => {
                  const s = data[w.weekStart];
                  const isCurrent = w.weekStart === currentMonday;
                  const isFocus = w.weekStart === focus.weekStart;
                  const state = s?.isOff ? 'off' : s && s.fileCount > 0 ? 'ok' : 'empty';
                  return (
                    <li key={w.weekStart}>
                      <Link
                        to={`/c/${category.slug}/s/${w.weekStart}`}
                        class={`week-row week-${state}${isCurrent ? ' week-current' : ''}`}
                        aria-current={isCurrent ? 'date' : undefined}
                        linkRef={(el: HTMLAnchorElement | null) => {
                          if (isFocus) currentRef.current = el;
                        }}
                      >
                        <span class="week-main">
                          <span class="week-num">Semaine {w.index}</span>
                          <span class="week-dates"> — {formatRange(w.weekStart)}</span>
                        </span>
                        <span class="week-state">
                          {isCurrent && <span class="badge badge-now">En cours</span>}
                          {state === 'ok' && (
                            <span class="week-files">
                              <Icon name="doc" size={20} />
                              <span>
                                {s!.fileCount} fichier{s!.fileCount > 1 ? 's' : ''}
                              </span>
                            </span>
                          )}
                          {state === 'off' && <span class="badge badge-off">Pas d’entraînement</span>}
                          {state === 'empty' && auth.admin && <Icon name="plus" size={20} />}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      </main>
    </>
  );
}

