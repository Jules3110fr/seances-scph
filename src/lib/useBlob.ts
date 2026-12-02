import { useEffect, useState } from 'preact/hooks';

/** Télécharge un fichier en mémoire (les réponses sont mises en cache par le service worker -> lecture hors-ligne). */
export function useFetchedFile(url: string) {
  const [state, setState] = useState<{ blob: Blob | null; objectUrl: string | null; error: string | null; loading: boolean }>({
    blob: null,
    objectUrl: null,
    error: null,
    loading: true,
  });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;
    setState({ blob: null, objectUrl: null, error: null, loading: true });
    fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.blob();
      })
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setState({ blob, objectUrl, error: null, loading: false });
      })
      .catch(() => {
        if (!cancelled) setState({ blob: null, objectUrl: null, error: 'Impossible de charger le fichier. Vérifie ta connexion.', loading: false });
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url, tick]);

  return { ...state, retry: () => setTick((t) => t + 1) };
}

export function downloadBlob(blob: Blob, filename: string) {
  const a = document.createElement('a');
  const u = URL.createObjectURL(blob);
  a.href = u;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 2000);
}
