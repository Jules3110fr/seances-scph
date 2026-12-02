import { useMemo, useState } from 'preact/hooks';
import { api } from '../lib/api';
import { useAsync } from '../lib/async';
import { toast } from '../lib/toast';
import { prepareFile } from '../lib/upload';
import { currentSeasonStartYear, formatRange, weeksOfSeason, focusWeek } from '../lib/weeks';
import { ErrorBox, Icon, Spinner } from '../components/ui';

interface Row {
  id: number;
  file: File;
  categoryId: string;
  weekStart: string;
  title: string;
  status: 'idle' | 'sending' | 'done' | 'error';
  error?: string;
}

let seq = 0;

export function AdminImport() {
  const cats = useAsync(() => api.listCategories(), []);
  const seasons = useAsync(() => api.listSeasons(), []);
  const defaultYear = currentSeasonStartYear();
  const [year, setYear] = useState(defaultYear);
  const [categoryId, setCategoryId] = useState('');
  const [startWeek, setStartWeek] = useState(focusWeek(defaultYear).weekStart);
  const [rows, setRows] = useState<Row[]>([]);
  const [sending, setSending] = useState(false);

  const weeks = useMemo(() => weeksOfSeason(year), [year]);
  const years = useMemo(() => {
    const set = new Set<number>([defaultYear, defaultYear - 1]);
    for (const s of seasons.data ?? []) set.add(Number(s.start_date.slice(0, 4)));
    return [...set].sort((a, b) => b - a);
  }, [seasons.data, defaultYear]);

  if (cats.loading) return <Spinner />;
  if (cats.error) return <main class="page"><ErrorBox message={cats.error} onRetry={cats.reload} /></main>;
  const categories = cats.data ?? [];
  const catId = categoryId || categories[0]?.id || '';

  const addFiles = (files: FileList | null) => {
    if (!files) return;
    const startIdx = Math.max(0, weeks.findIndex((w) => w.weekStart === startWeek));
    const base = rows.length;
    const added: Row[] = Array.from(files).map((file, i) => ({
      id: ++seq,
      file,
      categoryId: catId,
      weekStart: weeks[Math.min(weeks.length - 1, startIdx + base + i)].weekStart,
      title: '',
      status: 'idle',
    }));
    setRows([...rows, ...added]);
  };

  const patch = (id: number, p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)));

  const sendAll = async () => {
    setSending(true);
    let ok = 0;
    for (const r of rows) {
      if (r.status === 'done') continue;
      const cat = categories.find((c) => c.id === r.categoryId);
      if (!cat) continue;
      patch(r.id, { status: 'sending', error: undefined });
      try {
        await api.addSession(cat, r.weekStart, await prepareFile(r.file), r.title.trim() || null);
        patch(r.id, { status: 'done' });
        ok++;
      } catch (e) {
        patch(r.id, { status: 'error', error: e instanceof Error ? e.message : 'Erreur' });
      }
    }
    setSending(false);
    toast(ok > 0 ? `${ok} fichier${ok > 1 ? 's' : ''} importé${ok > 1 ? 's' : ''}` : 'Aucun fichier importé', ok > 0 ? 'ok' : 'err');
  };

  const pending = rows.filter((r) => r.status !== 'done').length;

  return (
    <main class="page page-narrow">
      <div class="card-form">
        <h2>1. Valeurs par défaut</h2>
        <label>
          Saison
          <select value={year} onChange={(e) => { const y = Number((e.target as HTMLSelectElement).value); setYear(y); setStartWeek(focusWeek(y).weekStart); }}>
            {years.map((y) => (
              <option key={y} value={y}>{`${y}-${y + 1}`}</option>
            ))}
          </select>
        </label>
        <label>
          Catégorie
          <select value={catId} onChange={(e) => setCategoryId((e.target as HTMLSelectElement).value)}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}{c.active ? '' : ' (masquée)'}</option>
            ))}
          </select>
        </label>
        <label>
          Première semaine
          <select value={startWeek} onChange={(e) => setStartWeek((e.target as HTMLSelectElement).value)}>
            {weeks.map((w) => (
              <option key={w.weekStart} value={w.weekStart}>S{w.index} — {formatRange(w.weekStart)}</option>
            ))}
          </select>
        </label>
        <p class="muted small">Les fichiers choisis ci-dessous sont affectés à des semaines successives à partir de celle-ci (modifiable ligne par ligne).</p>
        <label class="btn btn-primary btn-block file-pick">
          <Icon name="upload" size={20} /> Choisir des fichiers (PDF / images)
          <input type="file" accept="application/pdf,image/*" multiple hidden onChange={(e) => { addFiles((e.target as HTMLInputElement).files); (e.target as HTMLInputElement).value = ''; }} />
        </label>
      </div>

      {rows.length > 0 && (
        <div class="card-form">
          <h2>2. Vérifier l’affectation</h2>
          <ul class="import-list">
            {rows.map((r) => (
              <li key={r.id} class={`import-row import-${r.status}`}>
                <div class="import-name">
                  <strong>{r.file.name}</strong>
                  <span class="muted small">{r.file.size < 1024 * 1024 ? `${Math.max(1, Math.round(r.file.size / 1024))} Ko` : `${(r.file.size / 1024 / 1024).toFixed(1)} Mo`}</span>
                  {r.status === 'done' && <span class="badge badge-ok">Envoyé</span>}
                  {r.status === 'sending' && <span class="badge badge-now">Envoi…</span>}
                </div>
                {r.status !== 'done' && (
                  <>
                    <select aria-label="Catégorie" value={r.categoryId} onChange={(e) => patch(r.id, { categoryId: (e.target as HTMLSelectElement).value })}>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                    <select aria-label="Semaine" value={r.weekStart} onChange={(e) => patch(r.id, { weekStart: (e.target as HTMLSelectElement).value })}>
                      {weeks.map((w) => (
                        <option key={w.weekStart} value={w.weekStart}>S{w.index} — {formatRange(w.weekStart)}</option>
                      ))}
                    </select>
                    <input type="text" placeholder="Titre (facultatif)" value={r.title} onInput={(e) => patch(r.id, { title: (e.target as HTMLInputElement).value })} />
                    <button class="btn btn-small btn-danger" onClick={() => setRows(rows.filter((x) => x.id !== r.id))} disabled={sending}>
                      <Icon name="trash" size={18} /> Retirer
                    </button>
                  </>
                )}
                {r.error && <p class="form-error" role="alert">{r.error}</p>}
              </li>
            ))}
          </ul>
          <button class="btn btn-primary btn-block" disabled={sending || pending === 0} onClick={() => void sendAll()}>
            {sending ? 'Envoi en cours…' : `Envoyer ${pending} fichier${pending > 1 ? 's' : ''}`}
          </button>
        </div>
      )}
    </main>
  );
}
