import { useState } from 'preact/hooks';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { FileKind } from '../lib/types';
import { downloadBlob, useFetchedFile } from '../lib/useBlob';
import { PdfViewer } from './PdfViewer';
import { Icon, Spinner } from './ui';
import { MAX_ZOOM, MIN_ZOOM, ZoomPane } from './ZoomPane';

/** Ce qu'il faut pour afficher un fichier : séance de la semaine ou document de fiche. */
export interface FileItem {
  id: string;
  kind: FileKind;
  file_path: string;
  title: string | null;
}

export interface FileCardActions<T extends FileItem> {
  onRename: (s: T) => void;
  onReplace?: (s: T) => void;
  onDelete: (s: T) => void;
  onMove: (s: T, dir: -1 | 1) => void;
}

interface Props<T extends FileItem> {
  session: T;
  index: number;
  total: number;
  filenameBase: string;
  onSwipe?: (dir: -1 | 1) => void;
  actions: FileCardActions<T>;
  dimmed?: boolean;
  /** Fichier replié par défaut (documents de fiche) : on l'ouvre d'un geste. */
  collapsible?: boolean;
}

export function FileCard<T extends FileItem>({ session, index, total, filenameBase, onSwipe, actions, dimmed, collapsible }: Props<T>) {
  const [open, setOpen] = useState(!collapsible);
  if (!open)
    return (
      <section class="file-card file-collapsed" id={`file-${session.id}`}>
        <button class="file-open" onClick={() => setOpen(true)}>
          <span class="file-open-icon" aria-hidden="true">
            <Icon name={session.kind === 'pdf' ? 'doc' : 'image'} size={24} />
          </span>
          <span class="file-open-text">
            <strong>{session.title || (total > 1 ? `Fichier ${index + 1}` : session.kind === 'pdf' ? 'Document PDF' : 'Image')}</strong>
            <small>Toucher pour afficher</small>
          </span>
          <Icon name="down" />
        </button>
        <AdminFileTools session={session} index={index} total={total} actions={actions} />
      </section>
    );
  return <OpenFileCard session={session} index={index} total={total} filenameBase={filenameBase} onSwipe={onSwipe} actions={actions} dimmed={dimmed} />;
}

function AdminFileTools<T extends FileItem>({ session, index, total, actions }: { session: T; index: number; total: number; actions: FileCardActions<T> }) {
  const auth = useAuth();
  if (!auth.admin) return null;
  return (
    <div class="admin-tools" role="group" aria-label="Actions administrateur sur ce fichier">
      <button class="btn btn-small" onClick={() => actions.onMove(session, -1)} disabled={index === 0} aria-label="Monter">
        <Icon name="up" size={18} />
      </button>
      <button class="btn btn-small" onClick={() => actions.onMove(session, 1)} disabled={index === total - 1} aria-label="Descendre">
        <Icon name="down" size={18} />
      </button>
      <button class="btn btn-small" onClick={() => actions.onRename(session)}>
        <Icon name="edit" size={18} /> Titre
      </button>
      {actions.onReplace && (
        <button class="btn btn-small" onClick={() => actions.onReplace!(session)}>
          <Icon name="replace" size={18} /> Remplacer
        </button>
      )}
      <button class="btn btn-small btn-danger" onClick={() => actions.onDelete(session)}>
        <Icon name="trash" size={18} /> Supprimer
      </button>
    </div>
  );
}

function OpenFileCard<T extends FileItem>({ session, index, total, filenameBase, onSwipe, actions, dimmed }: Props<T>) {
  const url = api.fileUrl(session.file_path);
  const file = useFetchedFile(url);
  const [zoom, setZoom] = useState(1);
  const label = session.title || (total > 1 ? `Fichier ${index + 1}` : session.kind === 'pdf' ? 'Séance (PDF)' : 'Séance (image)');
  const ext = session.kind === 'pdf' ? 'pdf' : file.blob?.type === 'image/png' ? 'png' : 'jpg';

  const step = (d: number) => setZoom((z) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round((z + d) * 10) / 10)));

  return (
    <section class={`file-card${dimmed ? ' file-dimmed' : ''}`} aria-label={label} id={`file-${session.id}`}>
      <div class="file-bar">
        <h2 class="file-title">
          <Icon name={session.kind === 'pdf' ? 'doc' : 'image'} size={18} /> {label}
        </h2>
        <div class="file-tools">
          <button class="icon-btn" aria-label="Dézoomer" onClick={() => step(-0.5)} disabled={zoom <= MIN_ZOOM}>
            <Icon name="minus" />
          </button>
          <span class="zoom-level" aria-live="polite">
            {Math.round(zoom * 100)} %
          </span>
          <button class="icon-btn" aria-label="Zoomer" onClick={() => step(0.5)} disabled={zoom >= MAX_ZOOM}>
            <Icon name="plus" />
          </button>
          <button
            class="icon-btn"
            aria-label="Télécharger le fichier"
            disabled={!file.blob}
            onClick={() => file.blob && downloadBlob(file.blob, `${filenameBase}${total > 1 ? `-${index + 1}` : ''}.${ext}`)}
          >
            <Icon name="download" />
          </button>
        </div>
      </div>

      <AdminFileTools session={session} index={index} total={total} actions={actions} />

      <div class="file-body">
        {file.loading && <Spinner label="Chargement du fichier…" />}
        {file.error && (
          <div class="notice notice-error" role="alert">
            <p>{file.error}</p>
            <button class="btn btn-primary" onClick={file.retry}>
              Réessayer
            </button>
          </div>
        )}
        {file.blob && file.objectUrl && (
          <ZoomPane zoom={zoom} onZoom={setZoom} onSwipe={onSwipe}>
            {session.kind === 'pdf' ? <PdfViewer blob={file.blob} /> : <img class="file-image" src={file.objectUrl} alt={label} />}
          </ZoomPane>
        )}
      </div>
    </section>
  );
}
