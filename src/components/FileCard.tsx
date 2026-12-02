import { useState } from 'preact/hooks';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { Session } from '../lib/types';
import { downloadBlob, useFetchedFile } from '../lib/useBlob';
import { PdfViewer } from './PdfViewer';
import { Icon, Spinner } from './ui';
import { MAX_ZOOM, MIN_ZOOM, ZoomPane } from './ZoomPane';

export interface FileCardActions {
  onRename: (s: Session) => void;
  onReplace: (s: Session) => void;
  onDelete: (s: Session) => void;
  onMove: (s: Session, dir: -1 | 1) => void;
}

interface Props {
  session: Session;
  index: number;
  total: number;
  filenameBase: string;
  onSwipe: (dir: -1 | 1) => void;
  actions: FileCardActions;
  dimmed?: boolean;
}

export function FileCard({ session, index, total, filenameBase, onSwipe, actions, dimmed }: Props) {
  const auth = useAuth();
  const url = api.fileUrl(session.file_path);
  const file = useFetchedFile(url);
  const [zoom, setZoom] = useState(1);
  const label = session.title || (total > 1 ? `Fichier ${index + 1}` : session.kind === 'pdf' ? 'Séance (PDF)' : 'Séance (image)');
  const ext = session.kind === 'pdf' ? 'pdf' : file.blob?.type === 'image/png' ? 'png' : 'jpg';

  const step = (d: number) => setZoom((z) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round((z + d) * 10) / 10)));

  return (
    <section class={`file-card${dimmed ? ' file-dimmed' : ''}`} aria-label={label}>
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

      {auth.admin && (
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
          <button class="btn btn-small" onClick={() => actions.onReplace(session)}>
            <Icon name="replace" size={18} /> Remplacer
          </button>
          <button class="btn btn-small btn-danger" onClick={() => actions.onDelete(session)}>
            <Icon name="trash" size={18} /> Supprimer
          </button>
        </div>
      )}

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
