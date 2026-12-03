import type { ComponentChildren, JSX } from 'preact';
import { href, onLinkClick } from '../lib/router';
import { useToasts } from '../lib/toast';

type IconName =
  | 'back' | 'doc' | 'image' | 'download' | 'share' | 'prev' | 'next' | 'plus' | 'minus' | 'camera' | 'trash'
  | 'up' | 'down' | 'edit' | 'replace' | 'off' | 'upload' | 'logout' | 'check'
  | 'info' | 'help' | 'calendar' | 'close' | 'arrow' | 'list' | 'whistle';

const PATHS: Record<IconName, string> = {
  back: 'M15 5l-7 7 7 7',
  prev: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  up: 'M5 15l7-7 7 7',
  down: 'M5 9l7 7 7-7',
  doc: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M9 9.5h.01',
  download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  share: 'M12 15V4M8 8l4-4 4 4M5 13v7h14v-7',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 16.5a3.5 3.5 0 100-7 3.5 3.5 0 000 7z',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v6M14 11v6',
  edit: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  replace: 'M4 12a8 8 0 0113-6l3 3M20 4v5h-5M20 12a8 8 0 01-13 6l-3-3M4 20v-5h5',
  off: 'M12 3a9 9 0 100 18 9 9 0 000-18zM6 6l12 12',
  upload: 'M12 16V5M8 9l4-4 4 4M5 15v5h14v-5',
  logout: 'M10 4H5v16h5M15 8l4 4-4 4M19 12H9',
  check: 'M5 12l5 5 9-10',
  info: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 11v6M12 7.5h.01',
  help: 'M12 3a9 9 0 100 18 9 9 0 000-18zM9.5 9.5a2.5 2.5 0 114 2c-1 .6-1.5 1.2-1.5 2.5M12 17h.01',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h3',
  close: 'M6 6l12 12M18 6L6 18',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  whistle: 'M3 11a5 5 0 1010 0V9h8V6H8a5 5 0 00-5 5zM8 11h.01',
};

export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return (
    <svg class="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

export function Link({
  to,
  children,
  linkRef,
  ...rest
}: { to: string; children: ComponentChildren; linkRef?: (el: HTMLAnchorElement | null) => void } & Omit<JSX.HTMLAttributes<HTMLAnchorElement>, 'href' | 'ref'>) {
  return (
    <a {...rest} ref={linkRef} href={href(to)} onClick={(e) => onLinkClick(e as unknown as MouseEvent, to)}>
      {children}
    </a>
  );
}

export function Spinner({ label = 'Chargement…' }: { label?: string }) {
  return (
    <div class="spinner-wrap" role="status" aria-live="polite">
      <div class="spinner" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div class="notice notice-error" role="alert">
      <p>{message}</p>
      <p class="muted">Si tu es hors connexion, seuls les contenus déjà consultés sont disponibles.</p>
      {onRetry && (
        <button class="btn btn-primary" onClick={onRetry}>
          Réessayer
        </button>
      )}
    </div>
  );
}

export function Toasts() {
  const items = useToasts();
  return (
    <div class="toasts" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} class={`toast toast-${t.kind}`} role={t.kind === 'err' ? 'alert' : 'status'}>
          {t.text}
        </div>
      ))}
    </div>
  );
}

export function Header({
  title,
  subtitle,
  back,
  right,
  big,
  accent,
}: {
  accent?: string | null;
  title: string;
  subtitle?: string;
  back?: string;
  right?: ComponentChildren;
  big?: boolean;
}) {
  return (
    <header class={`app-header${big ? ' app-header-big' : ''}`} style={accent ? { '--accent-cat': accent } : undefined}>
      <div class="app-header-row">
        {back ? (
          <Link to={back} class="icon-btn icon-btn-light" aria-label="Retour">
            <Icon name="back" />
          </Link>
        ) : (
          <Link to="/" class="header-logo-link" aria-label="Accueil">
            <img class="header-logo" src={`${import.meta.env.BASE_URL}logo-192.png`} alt="Logo SC Parthenay Handball" width={big ? 72 : 40} height={big ? 73 : 40} />
          </Link>
        )}
        <div class="app-header-title">
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {right && <div class="app-header-right">{right}</div>}
      </div>
    </header>
  );
}

/** Onglets d'une catégorie : séances de la semaine / fiche de la catégorie. */
export function CategoryTabs({ slug, active }: { slug: string; active: 'seances' | 'fiche' }) {
  return (
    <nav class="tabs" aria-label="Sections de la catégorie">
      <Link to={`/c/${slug}`} class={`tab${active === 'seances' ? ' tab-active' : ''}`} aria-current={active === 'seances' ? 'page' : undefined}>
        <Icon name="calendar" size={18} /> Séances
      </Link>
      <Link to={`/c/${slug}/fiche`} class={`tab${active === 'fiche' ? ' tab-active' : ''}`} aria-current={active === 'fiche' ? 'page' : undefined}>
        <Icon name="info" size={18} /> Fiche catégorie
      </Link>
    </nav>
  );
}

/** Encadré d'aide en étapes, refermable (mémorisé sur l'appareil). */
export function GuideCard({
  id,
  title,
  steps,
  open,
  onClose,
}: {
  id: string;
  title: string;
  steps: { icon: IconName; title: string; text: ComponentChildren }[];
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <section class="guide" aria-labelledby={`guide-${id}`}>
      <div class="guide-head">
        <h2 id={`guide-${id}`}>
          <Icon name="help" size={20} /> {title}
        </h2>
        <button class="icon-btn guide-close" aria-label="Fermer l’aide" onClick={onClose}>
          <Icon name="close" size={20} />
        </button>
      </div>
      <ol class="guide-steps">
        {steps.map((s, i) => (
          <li key={i} class="guide-step" style={{ '--i': i }}>
            <span class="guide-num" aria-hidden="true">{i + 1}</span>
            <span class="guide-body">
              <strong>
                <Icon name={s.icon} size={18} /> {s.title}
              </strong>
              <span>{s.text}</span>
            </span>
          </li>
        ))}
      </ol>
      <button class="btn btn-primary btn-small guide-ok" onClick={onClose}>
        <Icon name="check" size={18} /> J’ai compris
      </button>
    </section>
  );
}

export type { IconName };
