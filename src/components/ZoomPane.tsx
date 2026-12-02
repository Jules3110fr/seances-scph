import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;

interface Props {
  zoom: number;
  onZoom: (z: number) => void;
  /** -1 = balayage vers la droite (semaine précédente), 1 = vers la gauche (semaine suivante) */
  onSwipe?: (dir: -1 | 1) => void;
  children: ComponentChildren;
}

const clamp = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
const dist = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);

/**
 * Conteneur zoomable : pincement à deux doigts, double-tap, boutons (via la prop zoom).
 * Le zoom agrandit la largeur du contenu ; le défilement horizontal permet de se déplacer.
 * Le balayage horizontal (semaine précédente/suivante) n'est actif que lorsque le zoom vaut 1.
 */
export function ZoomPane({ zoom, onZoom, onSwipe, children }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const zoomRef = useRef(zoom);
  const cb = useRef({ onZoom, onSwipe });
  cb.current = { onZoom, onSwipe };

  const apply = (z: number, mx?: number, my?: number) => {
    const sc = scroller.current;
    const el = inner.current;
    if (!sc || !el) return;
    const rect = el.getBoundingClientRect();
    const scRect = sc.getBoundingClientRect();
    const ax = mx ?? scRect.left + scRect.width / 2;
    const ay = my ?? scRect.top + Math.min(scRect.height, window.innerHeight) / 2;
    const fx = (sc.scrollLeft + (ax - scRect.left)) / Math.max(1, el.scrollWidth);
    const fy = (ay - rect.top) / Math.max(1, rect.height);
    zoomRef.current = z;
    el.style.width = `${z * 100}%`;
    sc.scrollLeft = fx * el.scrollWidth - (ax - scRect.left);
    const r2 = el.getBoundingClientRect();
    window.scrollBy(0, r2.top + fy * r2.height - ay);
  };

  // Zoom piloté de l'extérieur (boutons + / −)
  useEffect(() => {
    if (Math.abs(zoomRef.current - zoom) > 0.001) apply(zoom);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom]);

  useEffect(() => {
    const sc = scroller.current!;
    let startDist = 0;
    let startZoom = 1;
    let pinching = false;
    let sx = 0, sy = 0, st = 0;
    let lastTap = 0;
    let moved = false;

    const onStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        pinching = true;
        startDist = dist(e.touches);
        startZoom = zoomRef.current;
      } else if (e.touches.length === 1 && !pinching) {
        sx = e.touches[0].clientX;
        sy = e.touches[0].clientY;
        st = Date.now();
        moved = false;
      }
    };
    const onMove = (e: TouchEvent) => {
      if (pinching && e.touches.length === 2) {
        e.preventDefault();
        const z = clamp(startZoom * (dist(e.touches) / startDist));
        const mx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
        const my = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        apply(z, mx, my);
      } else if (e.touches.length === 1) {
        if (Math.abs(e.touches[0].clientX - sx) > 10 || Math.abs(e.touches[0].clientY - sy) > 10) moved = true;
      }
    };
    const onEnd = (e: TouchEvent) => {
      if (pinching) {
        if (e.touches.length === 0) {
          pinching = false;
          cb.current.onZoom(zoomRef.current);
        }
        return;
      }
      const t = e.changedTouches[0];
      if (!t) return;
      const dx = t.clientX - sx;
      const dy = t.clientY - sy;
      if (zoomRef.current <= 1.01 && Math.abs(dx) > 70 && Math.abs(dy) < 45 && Date.now() - st < 700) {
        cb.current.onSwipe?.(dx > 0 ? -1 : 1);
        return;
      }
      if (!moved) {
        const now = Date.now();
        if (now - lastTap < 300) {
          const z = zoomRef.current > 1.2 ? 1 : 2.5;
          apply(z, t.clientX, t.clientY);
          cb.current.onZoom(z);
          lastTap = 0;
        } else lastTap = now;
      }
    };
    sc.addEventListener('touchstart', onStart, { passive: true });
    sc.addEventListener('touchmove', onMove, { passive: false });
    sc.addEventListener('touchend', onEnd, { passive: true });
    sc.addEventListener('touchcancel', onEnd, { passive: true });
    return () => {
      sc.removeEventListener('touchstart', onStart);
      sc.removeEventListener('touchmove', onMove);
      sc.removeEventListener('touchend', onEnd);
      sc.removeEventListener('touchcancel', onEnd);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div class="zoom-scroll" ref={scroller}>
      <div class="zoom-inner" ref={inner}>
        {children}
      </div>
    </div>
  );
}
