import { useState } from 'preact/hooks';

/** Affichage d'une aide : visible tant que l'utilisateur ne l'a pas refermée sur cet appareil. */
export function useGuide(id: string): { open: boolean; show: () => void; hide: () => void } {
  const key = `scph-guide-${id}`;
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(key) !== 'vu';
    } catch {
      return true;
    }
  });
  return {
    open,
    show: () => setOpen(true),
    hide: () => {
      setOpen(false);
      try {
        localStorage.setItem(key, 'vu');
      } catch {
        /* stockage indisponible : l'aide réapparaîtra */
      }
    },
  };
}
