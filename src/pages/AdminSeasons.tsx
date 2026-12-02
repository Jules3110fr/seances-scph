import { useState } from 'preact/hooks';
import { api } from '../lib/api';
import { useAsync } from '../lib/async';
import { toast } from '../lib/toast';
import { seasonRange, weeksOfSeason } from '../lib/weeks';
import { ErrorBox, Spinner } from '../components/ui';

export function AdminSeasons() {
  const { data, error, loading, reload } = useAsync(() => api.listSeasons(), []);
  const [busy, setBusy] = useState(false);
  if (loading) return <Spinner />;
  if (error) return <main class="page"><ErrorBox message={error} onRetry={reload} /></main>;

  const list = data ?? [];
  const last = list.length ? Math.max(...list.map((s) => Number(s.start_date.slice(0, 4)))) : new Date().getFullYear() - 1;
  const next = seasonRange(last + 1);

  const create = async () => {
    setBusy(true);
    try {
      await api.createSeason(last + 1);
      toast(`Saison ${next.label} créée`);
      reload();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Erreur', 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main class="page page-narrow">
      <ul class="admin-cat-list">
        {[...list].reverse().map((s) => (
          <li key={s.id} class="admin-cat">
            <div class="admin-cat-name">
              <strong>Saison {s.label}</strong>
              <small>{weeksOfSeason(Number(s.start_date.slice(0, 4))).length} semaines · du 1er septembre au 30 juin</small>
            </div>
          </li>
        ))}
      </ul>
      <div class="card-form">
        <h2>Saison suivante</h2>
        <p>
          Créer la saison <strong>{next.label}</strong> : les {weeksOfSeason(next.startYear).length} semaines (du 1er septembre au 30 juin) sont générées automatiquement.
        </p>
        <button class="btn btn-primary btn-block" disabled={busy} onClick={() => void create()}>
          Créer la saison {next.label}
        </button>
      </div>
    </main>
  );
}
