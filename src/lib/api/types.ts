import type { AuthInfo, Category, CategoryDoc, FileKind, Season, Session, WeekStatus, WeekSummary } from '../types';

export interface PreparedFile {
  blob: Blob;
  kind: FileKind;
  ext: string;
  contentType: string;
  originalName: string;
}

export interface CategoryInput {
  name: string;
  slug?: string;
  accent: string | null;
  subtitle: string | null;
  active: boolean;
  info?: string | null;
}

export interface Api {
  readonly demo: boolean;
  auth: {
    init(onChange: (info: AuthInfo) => void): void;
    signIn(email: string, password: string): Promise<void>;
    signOut(): Promise<void>;
  };
  listCategories(): Promise<Category[]>; // toutes (actives ou non), triées
  listSeasons(): Promise<Season[]>;
  /** Pour la page catégorie : état de chaque semaine (clé = lundi). */
  categoryOverview(categoryId: string, from: string, to: string): Promise<Record<string, WeekSummary>>;
  /** Pour l'accueil : état d'une semaine pour chaque catégorie (clé = category_id). */
  weekAcrossCategories(weekStart: string): Promise<Record<string, WeekSummary>>;
  getWeek(categoryId: string, weekStart: string): Promise<{ sessions: Session[]; isOff: boolean }>;
  fileUrl(path: string): string;
  /** Documents de la fiche d'une catégorie, triés. */
  listDocs(categoryId: string): Promise<CategoryDoc[]>;

  // --- écriture (admin) ---
  addSession(category: Category, weekStart: string, file: PreparedFile, title: string | null): Promise<void>;
  replaceSessionFile(session: Session, category: Category, file: PreparedFile): Promise<void>;
  updateSessionTitle(id: string, title: string | null): Promise<void>;
  swapSessions(a: Session, b: Session): Promise<void>;
  deleteSession(session: Session): Promise<void>;
  setWeekOff(categoryIds: string[], weekStart: string, seasonId: string | null, isOff: boolean): Promise<void>;
  saveCategory(id: string | null, input: CategoryInput): Promise<void>;
  swapCategories(a: Category, b: Category): Promise<void>;
  createSeason(startYear: number): Promise<void>;
  addDoc(category: Category, file: PreparedFile, title: string | null): Promise<void>;
  updateDocTitle(id: string, title: string | null): Promise<void>;
  swapDocs(a: CategoryDoc, b: CategoryDoc): Promise<void>;
  deleteDoc(doc: CategoryDoc): Promise<void>;
}

export type { WeekStatus };
