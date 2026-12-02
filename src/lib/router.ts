import { useEffect, useState } from 'preact/hooks';

// Routage "History" : /c/u13-feminines, /c/u13-feminines/s/2025-11-17, /admin ...
// Le préfixe (BASE_URL) permet de publier dans un sous-dossier (GitHub Pages).
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

export function currentPath(): string {
  let p = window.location.pathname;
  if (BASE && p.startsWith(BASE)) p = p.slice(BASE.length);
  if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
  return p || '/';
}

export function href(path: string): string {
  return BASE + path;
}

/** URL complète partageable pour un chemin interne. */
export function absoluteUrl(path: string): string {
  return window.location.origin + href(path);
}

export function navigate(path: string, opts: { replace?: boolean } = {}) {
  const url = href(path);
  if (opts.replace) window.history.replaceState({}, '', url);
  else window.history.pushState({}, '', url);
  window.dispatchEvent(new Event('scph:navigate'));
  window.scrollTo(0, 0);
}

export function usePath(): string {
  const [path, setPath] = useState(currentPath());
  useEffect(() => {
    const update = () => setPath(currentPath());
    window.addEventListener('popstate', update);
    window.addEventListener('scph:navigate', update);
    return () => {
      window.removeEventListener('popstate', update);
      window.removeEventListener('scph:navigate', update);
    };
  }, []);
  return path;
}

/** Intercepte les clics sur les liens internes pour éviter un rechargement. */
export function onLinkClick(e: MouseEvent, path: string) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  navigate(path);
}
