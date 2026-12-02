// Mode démo : données fictives stockées dans le navigateur (localStorage). Aucun serveur.
// Actif automatiquement quand VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY sont absentes.
import type { AuthInfo, Category, Season, Session, WeekStatus, WeekSummary } from '../types';
import { currentSeasonStartYear, focusWeek, seasonRange, slugify, weeksOfSeason } from '../weeks';
import type { Api, CategoryInput } from './types';

const KEY = 'scph-demo-v1';
const AUTH_KEY = 'scph-demo-auth';
export const DEMO_EMAIL = 'admin@demo.fr';
export const DEMO_PASSWORD = 'demo';

interface DemoState {
  categories: Category[];
  seasons: Season[];
  week_status: WeekStatus[];
  sessions: Session[];
}

const uid = () => crypto.randomUUID();

const SEED_CATEGORIES: [string, string | null, string | null][] = [
  ['U11 Mixtes 1', 'Mini-hand', '#F59E0B'],
  ['U11 Mixtes 2', 'Mini-hand', '#FB923C'],
  ['U13 Féminines', 'Hand à 7 adapté', '#E11D74'],
  ['U13 Masculins', 'Hand à 7 adapté', '#2563EB'],
  ['U15 Féminines', null, '#C026D3'],
  ['U15 Masculins', null, '#0EA5E9'],
  ['U18 Féminines', null, '#7C3AED'],
  ['U18 Masculins', null, '#0F766E'],
];

function seed(): DemoState {
  const categories: Category[] = SEED_CATEGORIES.map(([name, subtitle, accent], i) => ({
    id: uid(),
    name,
    slug: slugify(name),
    sort: i + 1,
    accent,
    subtitle,
    active: true,
  }));
  const sy = currentSeasonStartYear();
  const seasons: Season[] = [sy - 1, sy].map((y) => {
    const r = seasonRange(y);
    return { id: uid(), label: r.label, start_date: r.startDate, end_date: r.endDate };
  });
  const cur = seasons[1];
  const weeks = weeksOfSeason(sy);
  const f = focusWeek(sy).weekStart;
  const fi = Math.max(0, weeks.findIndex((w) => w.weekStart === f));
  const files: [string, 'pdf' | 'image', string][] = [
    ['demo/seance-demo-1.pdf', 'pdf', 'Séance principale'],
    ['demo/seance-demo-2.pdf', 'pdf', 'Séance'],
    ['demo/seance-demo-image.png', 'image', 'Schéma défense'],
  ];
  const sessions: Session[] = [];
  const week_status: WeekStatus[] = [];
  const add = (cat: Category, weekStart: string, n: number, withTwo = false) => {
    const [path, kind, title] = files[n % files.length];
    sessions.push({ id: uid(), category_id: cat.id, week_start: weekStart, kind, file_path: path, title, sort: 1, created_at: new Date().toISOString() });
    if (withTwo) sessions.push({ id: uid(), category_id: cat.id, week_start: weekStart, kind: 'image', file_path: files[2][0], title: 'Schéma', sort: 2, created_at: new Date().toISOString() });
  };
  const bySlug = (s: string) => categories.find((c) => c.slug === s)!;
  for (let k = 0; k <= Math.min(fi, 8); k++) {
    const w = weeks[fi - k]?.weekStart;
    if (!w) continue;
    add(bySlug('u13-feminines'), w, k, k === 0);
    if (k % 2 === 0) add(bySlug('u11-mixtes-1'), w, k + 1);
    if (k !== 2 && k < 6) add(bySlug('u15-masculins'), w, k + 2);
  }
  // Semaine « Off » (vacances) pour toutes les catégories, 3 semaines avant la semaine en cours
  const offWeek = weeks[Math.max(0, fi - 3)].weekStart;
  for (const c of categories) {
    week_status.push({ id: uid(), season_id: cur.id, category_id: c.id, week_start: offWeek, is_off: true });
  }
  // On retire les séances de cette semaine Off pour rester cohérent
  const kept = sessions.filter((s) => s.week_start !== offWeek);
  return { categories, seasons, week_status, sessions: kept };
}

function load(): DemoState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as DemoState;
  } catch {
    /* ignore */
  }
  const s = seed();
  save(s);
  return s;
}

function save(s: DemoState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    throw new Error('Espace de stockage de la démo plein (essayez avec un fichier plus petit).');
  }
}

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error('Lecture du fichier impossible.'));
    r.readAsDataURL(blob);
  });
}

export function resetDemo() {
  localStorage.removeItem(KEY);
}

export function createDemoApi(): Api {
  let onAuth: ((i: AuthInfo) => void) | null = null;
  const wait = () => new Promise((r) => setTimeout(r, 120)); // petit délai réaliste

  return {
    demo: true,
    auth: {
      init(cb) {
        onAuth = cb;
        const on = localStorage.getItem(AUTH_KEY) === '1';
        cb({ email: on ? DEMO_EMAIL : null, admin: on });
      },
      async signIn(email, password) {
        await wait();
        if (!email || password !== DEMO_PASSWORD) throw new Error('E-mail ou mot de passe incorrect (démo : mot de passe « demo »).');
        localStorage.setItem(AUTH_KEY, '1');
        onAuth?.({ email, admin: true });
      },
      async signOut() {
        localStorage.removeItem(AUTH_KEY);
        onAuth?.({ email: null, admin: false });
      },
    },

    async listCategories() {
      await wait();
      return [...load().categories].sort((a, b) => a.sort - b.sort);
    },
    async listSeasons() {
      return [...load().seasons].sort((a, b) => a.start_date.localeCompare(b.start_date));
    },
    async categoryOverview(categoryId, from, to) {
      await wait();
      const st = load();
      const out: Record<string, WeekSummary> = {};
      for (const s of st.sessions) {
        if (s.category_id === categoryId && s.week_start >= from && s.week_start <= to) (out[s.week_start] ??= { fileCount: 0, isOff: false }).fileCount++;
      }
      for (const w of st.week_status) {
        if (w.category_id === categoryId && w.week_start >= from && w.week_start <= to) (out[w.week_start] ??= { fileCount: 0, isOff: false }).isOff = w.is_off;
      }
      return out;
    },
    async weekAcrossCategories(weekStart) {
      await wait();
      const st = load();
      const out: Record<string, WeekSummary> = {};
      for (const s of st.sessions) if (s.week_start === weekStart) (out[s.category_id] ??= { fileCount: 0, isOff: false }).fileCount++;
      for (const w of st.week_status) if (w.week_start === weekStart) (out[w.category_id] ??= { fileCount: 0, isOff: false }).isOff = w.is_off;
      return out;
    },
    async getWeek(categoryId, weekStart) {
      await wait();
      const st = load();
      return {
        sessions: st.sessions.filter((s) => s.category_id === categoryId && s.week_start === weekStart).sort((a, b) => a.sort - b.sort),
        isOff: st.week_status.some((w) => w.category_id === categoryId && w.week_start === weekStart && w.is_off),
      };
    },
    fileUrl(path) {
      if (path.startsWith('data:') || path.startsWith('blob:')) return path;
      return import.meta.env.BASE_URL + path;
    },

    async addSession(category, weekStart, file, title) {
      const st = load();
      const sort = Math.max(0, ...st.sessions.filter((s) => s.category_id === category.id && s.week_start === weekStart).map((s) => s.sort)) + 1;
      st.sessions.push({
        id: uid(),
        category_id: category.id,
        week_start: weekStart,
        kind: file.kind,
        file_path: await toDataUrl(file.blob),
        title: title || null,
        sort,
        created_at: new Date().toISOString(),
      });
      save(st);
    },
    async replaceSessionFile(session, _category, file) {
      const st = load();
      const s = st.sessions.find((x) => x.id === session.id);
      if (!s) return;
      s.kind = file.kind;
      s.file_path = await toDataUrl(file.blob);
      save(st);
    },
    async updateSessionTitle(id, title) {
      const st = load();
      const s = st.sessions.find((x) => x.id === id);
      if (s) s.title = title || null;
      save(st);
    },
    async swapSessions(a, b) {
      const st = load();
      const x = st.sessions.find((s) => s.id === a.id);
      const y = st.sessions.find((s) => s.id === b.id);
      if (x && y) [x.sort, y.sort] = [y.sort, x.sort];
      save(st);
    },
    async deleteSession(session) {
      const st = load();
      st.sessions = st.sessions.filter((s) => s.id !== session.id);
      save(st);
    },
    async setWeekOff(categoryIds, weekStart, seasonId, isOff) {
      const st = load();
      for (const cid of categoryIds) {
        const ex = st.week_status.find((w) => w.category_id === cid && w.week_start === weekStart);
        if (ex) {
          ex.is_off = isOff;
          ex.season_id = seasonId;
        } else st.week_status.push({ id: uid(), season_id: seasonId, category_id: cid, week_start: weekStart, is_off: isOff });
      }
      save(st);
    },
    async saveCategory(id, input: CategoryInput) {
      const st = load();
      if (id) {
        const c = st.categories.find((x) => x.id === id);
        if (c) Object.assign(c, { name: input.name, accent: input.accent, subtitle: input.subtitle, active: input.active });
      } else {
        st.categories.push({
          id: uid(),
          name: input.name,
          slug: input.slug || slugify(input.name),
          sort: Math.max(0, ...st.categories.map((c) => c.sort)) + 1,
          accent: input.accent,
          subtitle: input.subtitle,
          active: input.active,
        });
      }
      save(st);
    },
    async swapCategories(a, b) {
      const st = load();
      const x = st.categories.find((c) => c.id === a.id);
      const y = st.categories.find((c) => c.id === b.id);
      if (x && y) [x.sort, y.sort] = [y.sort, x.sort];
      save(st);
    },
    async createSeason(startYear) {
      const st = load();
      const r = seasonRange(startYear);
      if (st.seasons.some((s) => s.label === r.label)) throw new Error('Cette saison existe déjà.');
      st.seasons.push({ id: uid(), label: r.label, start_date: r.startDate, end_date: r.endDate });
      save(st);
    },
  };
}

