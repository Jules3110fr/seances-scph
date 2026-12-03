export interface Category {
  id: string;
  name: string;
  slug: string;
  sort: number;
  accent: string | null;
  subtitle: string | null;
  active: boolean;
  /** Fiche de la catégorie : une caractéristique par ligne, au format « Libellé : valeur ». */
  info: string | null;
}

export interface Season {
  id: string;
  label: string;
  start_date: string; // AAAA-MM-JJ
  end_date: string;
}

export type FileKind = 'pdf' | 'image';

export interface Session {
  id: string;
  category_id: string;
  week_start: string; // lundi, AAAA-MM-JJ
  kind: FileKind;
  file_path: string;
  title: string | null;
  sort: number;
  created_at: string;
}

/** Document joint à la fiche d'une catégorie (règlement, planning, fiche technique...). */
export interface CategoryDoc {
  id: string;
  category_id: string;
  kind: FileKind;
  file_path: string;
  title: string | null;
  sort: number;
  created_at: string;
}

export interface WeekStatus {
  id: string;
  season_id: string | null;
  category_id: string;
  week_start: string;
  is_off: boolean;
}

/** Résumé d'une semaine pour une catégorie (liste des semaines). */
export interface WeekSummary {
  fileCount: number;
  isOff: boolean;
}

export type AuthInfo = { email: string | null; admin: boolean };
