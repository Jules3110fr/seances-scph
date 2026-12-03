import { useState } from 'preact/hooks';
import { api } from '../lib/api';
import { useAsync } from '../lib/async';
import { toast } from '../lib/toast';
import type { Category } from '../lib/types';
import { slugify } from '../lib/weeks';
import { ErrorBox, Icon, Spinner } from '../components/ui';

interface Draft {
  id: string | null;
  name: string;
  slug: string;
  accent: string;
  hasAccent: boolean;
  subtitle: string;
  active: boolean;
}

const empty: Draft = { id: null, name: '', slug: '', accent: '#66306E', hasAccent: false, subtitle: '', active: true };

export function AdminCategories() {
  const { data, error, loading, reload } = useAsync(() => api.listCategories(), []);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);

  if (loading) return <Spinner />;
  if (error) return <main class="page"><ErrorBox message={error} onRetry={reload} /></main>;
  const list = data ?? [];

  const edit = (c: Category) =>
    setDraft({ id: c.id, name: c.name, slug: c.slug, accent: c.accent || '#66306E', hasAccent: !!c.accent, subtitle: c.subtitle ?? '', active: c.active });

  const save = async (e: Event) => {
    e.preventDefault();
    if (!draft) return;
    setBusy(true);
    try {
      await api.saveCategory(draft.id, {
        name: draft.name.trim(),
        slug: draft.slug.trim() || slugify(draft.name),
        accent: draft.hasAccent ? draft.accent : null,
        subtitle: draft.subtitle.trim() || null,
        active: draft.active,
      });
      toast('Catégorie enregistrée');
      setDraft(null);
      reload();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur', 'err');
    } finally {
      setBusy(false);
    }
  };

  const move = async (i: number, dir: -1 | 1) => {
    const other = list[i + dir];
    if (!other) return;
    try {
      await api.swapCategories(list[i], other);
      reload();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur', 'err');
    }
  };

  const toggle = async (c: Category) => {
    try {
      await api.saveCategory(c.id, { name: c.name, accent: c.accent, subtitle: c.subtitle, active: !c.active });
      reload();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur', 'err');
    }
  };

  return (
    <main class="page page-narrow">
      {!draft && (
        <>
          <ul class="admin-cat-list">
            {list.map((c, i) => (
              <li key={c.id} class={`admin-cat${c.active ? '' : ' admin-cat-hidden'}`}>
                <span class="cat-dot" style={{ '--accent-cat': c.accent || 'var(--violet)' }} aria-hidden="true" />
                <div class="admin-cat-name">
                  <strong>{c.name}</strong>
                  <small>{c.subtitle || '—'} · /c/{c.slug}{c.active ? '' : ' · masquée'}</small>
                </div>
                <div class="admin-cat-actions">
                  <button class="icon-btn" aria-label={`Monter ${c.name}`} disabled={i === 0} onClick={() => void move(i, -1)}><Icon name="up" /></button>
                  <button class="icon-btn" aria-label={`Descendre ${c.name}`} disabled={i === list.length - 1} onClick={() => void move(i, 1)}><Icon name="down" /></button>
                  <button class="icon-btn" aria-label={`Modifier ${c.name}`} onClick={() => edit(c)}><Icon name="edit" /></button>
                  <button class="btn btn-small" onClick={() => void toggle(c)}>{c.active ? 'Masquer' : 'Afficher'}</button>
                </div>
              </li>
            ))}
          </ul>
          <button class="btn btn-primary btn-block" onClick={() => setDraft({ ...empty })}>
            <Icon name="plus" size={20} /> Ajouter une catégorie
          </button>
        </>
      )}
      {draft && (
        <form class="card-form" onSubmit={save}>
          <h2>{draft.id ? 'Modifier la catégorie' : 'Nouvelle catégorie'}</h2>
          <label>
            Nom
            <input required value={draft.name} onInput={(e) => { const name = (e.target as HTMLInputElement).value; setDraft({ ...draft, name, slug: draft.id ? draft.slug : slugify(name) }); }} />
          </label>
          <label>
            Adresse (slug)
            <input value={draft.slug} disabled={!!draft.id} onInput={(e) => setDraft({ ...draft, slug: slugify((e.target as HTMLInputElement).value) })} />
            <small class="muted">{draft.id ? 'Non modifiable pour ne pas casser les liens déjà partagés.' : 'Utilisée dans le lien : /c/' + (draft.slug || '…')}</small>
          </label>
          <label>
            Libellé secondaire (facultatif, ex. forme de jeu)
            <input value={draft.subtitle} onInput={(e) => setDraft({ ...draft, subtitle: (e.target as HTMLInputElement).value })} />
          </label>
          <label class="check">
            <input type="checkbox" checked={draft.hasAccent} onChange={(e) => setDraft({ ...draft, hasAccent: (e.target as HTMLInputElement).checked })} />
            Couleur d’accent
            <input type="color" value={draft.accent} disabled={!draft.hasAccent} onInput={(e) => setDraft({ ...draft, accent: (e.target as HTMLInputElement).value })} aria-label="Choisir la couleur" />
          </label>
          <label class="check">
            <input type="checkbox" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: (e.target as HTMLInputElement).checked })} />
            Visible sur l’accueil
          </label>
          <button class="btn btn-primary btn-block" disabled={busy}>Enregistrer</button>
          <button type="button" class="btn btn-block" onClick={() => setDraft(null)}>Annuler</button>
        </form>
      )}
    </main>
  );
}
