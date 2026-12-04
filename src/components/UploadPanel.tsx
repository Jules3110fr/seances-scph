import { useRef, useState } from 'preact/hooks';
import { toast } from '../lib/toast';
import { Icon } from './ui';

interface Pending {
  id: string;
  file: File;
  title: string;
  status: 'wait' | 'sending' | 'error';
  error?: string;
}

/** « seance_U13-tirs.pdf » -> « Seance U13 tirs » : titre proposé à partir du nom du fichier. */
export function titleFromName(name: string): string {
  const base = name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  const t = base.charAt(0).toUpperCase() + base.slice(1);
  return t.slice(0, 80);
}

function photoTitle(n: number): string {
  const d = new Date();
  return `Photo ${n > 1 ? n + ' ' : ''}du ${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`;
}

const size = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} Mo` : `${Math.max(1, Math.round(n / 1024))} Ko`);

/**
 * Ajout de fichiers en deux temps : on choisit un ou plusieurs fichiers (ou une photo),
 * on donne un titre à chacun, puis on publie le tout.
 */
export function UploadPanel({
  upload,
  onDone,
  camera = true,
  addLabel = 'Ajouter des PDF',
  publishLabel = 'Publier',
  titlePlaceholder = 'Ex. : Échauffement, Séance principale, Schéma défense…',
}: {
  upload: (file: File, title: string | null) => Promise<void>;
  onDone: () => void;
  camera?: boolean;
  addLabel?: string;
  publishLabel?: string;
  titlePlaceholder?: string;
}) {
  const [items, setItems] = useState<Pending[]>([]);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const photos = useRef(0);

  const add = (files: FileList | null, fromCamera: boolean) => {
    if (!files || files.length === 0) return;
    const next = Array.from(files).map((file) => ({
      id: crypto.randomUUID(),
      file,
      title: fromCamera ? photoTitle(++photos.current) : titleFromName(file.name),
      status: 'wait' as const,
    }));
    setItems((cur) => [...cur, ...next]);
    // Met le curseur dans le premier titre ajouté pour le modifier tout de suite.
    setTimeout(() => {
      const el = document.getElementById(`t-${next[0].id}`) as HTMLInputElement | null;
      el?.focus();
      el?.select();
    }, 60);
  };
  const patch = (id: string, p: Partial<Pending>) => setItems((cur) => cur.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const remove = (id: string) => setItems((cur) => cur.filter((x) => x.id !== id));
  const move = (i: number, dir: -1 | 1) =>
    setItems((cur) => {
      const j = i + dir;
      if (j < 0 || j >= cur.length) return cur;
      const copy = [...cur];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });

  const publish = async () => {
    setBusy(true);
    let ok = 0;
    const failed: Pending[] = [];
    for (const it of items) {
      patch(it.id, { status: 'sending', error: undefined });
      try {
        await upload(it.file, it.title.trim() || null);
        ok++;
      } catch (e) {
        failed.push({ ...it, status: 'error', error: e instanceof Error ? e.message : 'Envoi impossible.' });
      }
    }
    setItems(failed);
    setBusy(false);
    if (ok > 0) {
      toast(ok > 1 ? `${ok} fichiers publiés` : 'Fichier publié');
      onDone();
    }
    if (failed.length > 0) toast(`${failed.length} fichier${failed.length > 1 ? 's' : ''} non envoyé${failed.length > 1 ? 's' : ''} : voir ci-dessus`, 'err');
  };

  return (
    <div class="upload">
      <div class="admin-actions">
        <button class="btn btn-primary" disabled={busy} onClick={() => fileInput.current?.click()}>
          <Icon name="upload" size={20} /> {items.length > 0 ? 'Ajouter d’autres fichiers' : addLabel}
        </button>
        {camera && (
          <button class="btn" disabled={busy} onClick={() => cameraInput.current?.click()}>
            <Icon name="camera" size={20} /> Photo
          </button>
        )}
      </div>
      <input ref={fileInput} type="file" accept="application/pdf,image/*" multiple hidden onChange={(e) => { add((e.target as HTMLInputElement).files, false); (e.target as HTMLInputElement).value = ''; }} />
      {camera && <input ref={cameraInput} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { add((e.target as HTMLInputElement).files, true); (e.target as HTMLInputElement).value = ''; }} />}

      {items.length > 0 && (
        <div class="upload-box">
          <p class="upload-help">
            <Icon name="edit" size={18} /> Donne un titre à {items.length > 1 ? `chacun des ${items.length} fichiers` : 'ce fichier'}, puis publie.
          </p>
          <ol class="upload-list">
            {items.map((it, i) => (
              <li key={it.id} class={`upload-item${it.status === 'error' ? ' upload-error' : ''}${it.status === 'sending' ? ' upload-sending' : ''}`}>
                <div class="upload-file">
                  <span class="upload-icon" aria-hidden="true">
                    <Icon name={/pdf$/i.test(it.file.name) || it.file.type === 'application/pdf' ? 'doc' : 'image'} size={20} />
                  </span>
                  <span class="upload-name">
                    {it.file.name}
                    <small>{size(it.file.size)}</small>
                  </span>
                  {items.length > 1 && (
                    <>
                      <button class="icon-btn" aria-label="Monter" disabled={busy || i === 0} onClick={() => move(i, -1)}><Icon name="up" size={18} /></button>
                      <button class="icon-btn" aria-label="Descendre" disabled={busy || i === items.length - 1} onClick={() => move(i, 1)}><Icon name="down" size={18} /></button>
                    </>
                  )}
                  <button class="icon-btn" aria-label={`Retirer ${it.file.name}`} disabled={busy} onClick={() => remove(it.id)}>
                    <Icon name="close" size={18} />
                  </button>
                </div>
                <label class="upload-title">
                  <span>Titre</span>
                  <input
                    id={`t-${it.id}`}
                    type="text"
                    maxLength={80}
                    value={it.title}
                    placeholder={titlePlaceholder}
                    disabled={busy}
                    onInput={(e) => patch(it.id, { title: (e.target as HTMLInputElement).value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const nextInput = document.getElementById(`t-${items[i + 1]?.id}`) as HTMLInputElement | null;
                        if (nextInput) nextInput.focus();
                        else void publish();
                      }
                    }}
                  />
                </label>
                {it.status === 'sending' && <small class="upload-state">Envoi en cours…</small>}
                {it.error && <small class="form-error">{it.error}</small>}
              </li>
            ))}
          </ol>
          <div class="upload-actions">
            <button class="btn btn-primary" disabled={busy} onClick={() => void publish()}>
              <Icon name="check" size={20} /> {busy ? 'Envoi…' : `${publishLabel}${items.length > 1 ? ` les ${items.length} fichiers` : ''}`}
            </button>
            <button class="btn" disabled={busy} onClick={() => setItems([])}>
              Annuler
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
