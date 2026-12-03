import { useEffect, useRef, useState } from 'preact/hooks';
import { api } from '../lib/api';
import { useAsync } from '../lib/async';
import { useAuth } from '../lib/auth';
import { absoluteUrl } from '../lib/router';
import { shareLink } from '../lib/share';
import { toast } from '../lib/toast';
import type { Category, CategoryDoc } from '../lib/types';
import { prepareFile } from '../lib/upload';
import { slugify } from '../lib/weeks';
import { FileCard } from '../components/FileCard';
import { CategoryTabs, ErrorBox, Header, Icon, Link, Spinner } from '../components/ui';

type InfoLine = { label: string; value: string } | { text: string };

/** « Âge : 11 et 12 ans » devient une ligne libellé/valeur ; le reste est du texte libre. */
export function parseInfo(info: string | null): InfoLine[] {
  return (info ?? '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const m = /^([^:]{1,40}?)\s*:\s*(.+)$/.exec(l);
      return m ? { label: m[1], value: m[2] } : { text: l };
    });
}

export function InfoList({ info }: { info: string | null }) {
  const lines = parseInfo(info);
  if (lines.length === 0) return null;
  return (
    <dl class="info-list">
      {lines.map((l, i) =>
        'label' in l ? (
          <div key={i} class="info-row rise" style={{ '--i': i }}>
            <dt>{l.label}</dt>
            <dd>{l.value}</dd>
          </div>
        ) : (
          <p key={i} class="info-text rise" style={{ '--i': i }}>
            {l.text}
          </p>
        ),
      )}
    </dl>
  );
}

const EXAMPLE = 'Âge : 11 et 12 ans (nés en 2014 et 2015)\nFormat de jeu : hand à 7 adapté\nBallon : taille 1\nEntraînements : mardi et jeudi, 18 h à 19 h 30\nLieu : salle omnisports\nÉducateurs : prénom nom, prénom nom';

function InfoEditor({ category, onSaved, onCancel }: { category: Category; onSaved: () => void; onCancel: () => void }) {
  const [text, setText] = useState(category.info ?? '');
  const [busy, setBusy] = useState(false);
  const save = async (e: Event) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.saveCategory(category.id, {
        name: category.name,
        accent: category.accent,
        subtitle: category.subtitle,
        active: category.active,
        info: text.trim() || null,
      });
      toast('Fiche enregistrée');
      onSaved();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur', 'err');
    } finally {
      setBusy(false);
    }
  };
  return (
    <form class="card-form" onSubmit={save}>
      <h2>Modifier les caractéristiques</h2>
      <p class="notice notice-info">
        Une caractéristique par ligne, sous la forme <strong>Libellé : valeur</strong>. Exemple : « Ballon : taille 1 ».
      </p>
      <label>
        Caractéristiques
        <textarea rows={8} value={text} placeholder={EXAMPLE} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} />
      </label>
      {!text && (
        <button type="button" class="btn btn-small" onClick={() => setText(EXAMPLE)}>
          Partir de l’exemple
        </button>
      )}
      {text && (
        <div class="info-preview">
          <small class="muted">Aperçu</small>
          <InfoList info={text} />
        </div>
      )}
      <button class="btn btn-primary btn-block" disabled={busy}>
        {busy ? 'Enregistrement…' : 'Enregistrer'}
      </button>
      <button type="button" class="btn btn-block" onClick={onCancel}>
        Annuler
      </button>
    </form>
  );
}

export function CategoryInfo({ slug }: { slug: string }) {
  const auth = useAuth();
  const base = useAsync(async () => (await api.listCategories()).find((c) => c.slug === slug) ?? null, [slug]);
  const category = base.data ?? null;
  const docs = useAsync(async () => (category ? api.listDocs(category.id) : ([] as CategoryDoc[])), [category?.id]);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (category) document.title = `${category.name} — fiche catégorie`;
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
        <main class="page"><div class="notice"><p>Ce lien ne correspond à aucune catégorie.</p><Link to="/" class="btn btn-primary">Retour à l’accueil</Link></div></main>
      </>
    );

  const list = docs.data ?? [];
  const run = async (fn: () => Promise<void>, ok?: string) => {
    setBusy(true);
    try {
      await fn();
      if (ok) toast(ok);
      docs.reload();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Une erreur est survenue.', 'err');
    } finally {
      setBusy(false);
    }
  };
  const addFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const arr = Array.from(files);
    void run(async () => {
      for (const f of arr) await api.addDoc(category, await prepareFile(f), null);
    }, arr.length > 1 ? `${arr.length} documents ajoutés` : 'Document ajouté');
  };
  const actions = {
    onRename: (d: CategoryDoc) => {
      const t = window.prompt('Titre du document :', d.title ?? '');
      if (t === null) return;
      void run(() => api.updateDocTitle(d.id, t.trim()), 'Titre modifié');
    },
    onDelete: (d: CategoryDoc) => {
      if (!window.confirm(`Supprimer définitivement « ${d.title || 'ce document'} » ?`)) return;
      void run(() => api.deleteDoc(d), 'Document supprimé');
    },
    onMove: (d: CategoryDoc, dir: -1 | 1) => {
      const i = list.findIndex((x) => x.id === d.id);
      const other = list[i + dir];
      if (other) void run(() => api.swapDocs(d, other));
    },
  };
  const hasInfo = parseInfo(category.info).length > 0;

  return (
    <>
      <Header
        title={category.name}
        subtitle={category.subtitle ?? undefined}
        back="/"
        accent={category.accent}
        right={
          <button class="icon-btn icon-btn-light" aria-label="Partager la fiche" onClick={() => void shareLink(`${category.name} — fiche catégorie`, absoluteUrl(`/c/${category.slug}/fiche`))}>
            <Icon name="share" />
          </button>
        }
      />
      <CategoryTabs slug={category.slug} active="fiche" />
      <main class="page" style={{ '--accent-cat': category.accent || 'var(--violet)' }}>
        <section class="info-card" aria-labelledby="carac">
          <div class="section-head">
            <h2 id="carac">
              <Icon name="info" /> Caractéristiques
            </h2>
            {auth.admin && !editing && (
              <button class="btn btn-small" onClick={() => setEditing(true)}>
                <Icon name="edit" size={18} /> Modifier
              </button>
            )}
          </div>
          {editing ? (
            <InfoEditor
              category={category}
              onCancel={() => setEditing(false)}
              onSaved={() => {
                setEditing(false);
                base.reload();
              }}
            />
          ) : hasInfo ? (
            <InfoList info={category.info} />
          ) : (
            <p class="muted">
              {auth.admin ? 'Fiche vide : touche « Modifier » pour ajouter l’âge, le format de jeu, les horaires…' : 'Les caractéristiques de cette catégorie n’ont pas encore été renseignées.'}
            </p>
          )}
        </section>

        <section aria-labelledby="docs">
          <div class="section-head">
            <h2 id="docs">
              <Icon name="doc" /> Documents
            </h2>
            {list.length > 0 && <span class="count-badge">{list.length}</span>}
          </div>
          {auth.admin && (
            <section class="admin-panel" aria-label="Ajouter des documents">
              <h2>Mode admin</h2>
              <p class="small muted">Règlement, planning, fiche technique… en PDF ou en image. Ils sont visibles par tous les éducateurs.</p>
              <button class="btn btn-primary" disabled={busy} onClick={() => fileInput.current?.click()}>
                <Icon name="upload" size={20} /> Ajouter un document
              </button>
              {busy && <Spinner label="Envoi en cours…" />}
              <input
                ref={fileInput}
                type="file"
                accept="application/pdf,image/*"
                multiple
                hidden
                onChange={(e) => {
                  addFiles((e.target as HTMLInputElement).files);
                  (e.target as HTMLInputElement).value = '';
                }}
              />
            </section>
          )}
          {docs.loading && <Spinner />}
          {docs.error && <ErrorBox message={docs.error} onRetry={docs.reload} />}
          {!docs.loading && !docs.error && list.length === 0 && (
            <div class="notice notice-empty">
              <Icon name="doc" size={32} />
              <p>Aucun document pour cette catégorie.</p>
            </div>
          )}
          {list.map((d, i) => (
            <FileCard key={d.id} session={d} index={i} total={list.length} filenameBase={`${slugify(category.name)}-${slugify(d.title || 'document')}`} actions={actions} collapsible />
          ))}
        </section>

        <Link to={`/c/${category.slug}`} class="wide-link">
          <span class="wide-link-icon" aria-hidden="true">
            <Icon name="calendar" />
          </span>
          <span>
            <strong>Voir les séances</strong>
            <small>Toutes les semaines de la saison</small>
          </span>
          <Icon name="arrow" />
        </Link>
      </main>
    </>
  );
}
