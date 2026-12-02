// Calcul des semaines : lundi -> dimanche, fuseau Europe/Paris.
// Une semaine est identifiée par la date de son lundi (week_start, "AAAA-MM-JJ").

const DAY = 86_400_000;
const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const MOIS_LONGS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

export const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

export function parseISO(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function toISO(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(iso: string, n: number): string {
  return toISO(new Date(parseISO(iso).getTime() + n * DAY));
}

export function mondayOf(iso: string): string {
  const d = parseISO(iso);
  const dow = (d.getUTCDay() + 6) % 7; // lundi = 0
  return toISO(new Date(d.getTime() - dow * DAY));
}

/** Date du jour (AAAA-MM-JJ) en heure de Paris. */
export function todayParis(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export interface SeasonRange {
  startYear: number;
  label: string;
  /** 1er septembre et 30 juin (dates "officielles" de la saison) */
  startDate: string;
  endDate: string;
  /** lundi de la 1re semaine et dimanche de la dernière */
  firstMonday: string;
  lastSunday: string;
}

export function seasonRange(startYear: number): SeasonRange {
  const startDate = `${startYear}-09-01`;
  const endDate = `${startYear + 1}-06-30`;
  return {
    startYear,
    label: `${startYear}-${startYear + 1}`,
    startDate,
    endDate,
    firstMonday: mondayOf(startDate),
    lastSunday: addDays(mondayOf(endDate), 6),
  };
}

/** Saison courante : de juillet à août on affiche la saison à venir. */
export function currentSeasonStartYear(today: string = todayParis()): number {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  return m >= 7 ? y : y - 1;
}

/** Année de départ de la saison qui contient cette semaine (ou null si hors saison). */
export function seasonYearOfWeek(weekStart: string): number | null {
  const y = Number(weekStart.slice(0, 4));
  for (const cand of [y - 1, y]) {
    const r = seasonRange(cand);
    if (weekStart >= r.firstMonday && weekStart <= r.lastSunday) return cand;
  }
  return null;
}

export interface WeekInfo {
  weekStart: string;
  weekEnd: string;
  /** numéro dans la saison (1 = semaine du 1er septembre) */
  index: number;
  /** clé de regroupement par mois : "AAAA-MM" */
  monthKey: string;
}

export function weeksOfSeason(startYear: number): WeekInfo[] {
  const r = seasonRange(startYear);
  const weeks: WeekInfo[] = [];
  let cur = r.firstMonday;
  let i = 1;
  while (cur <= r.lastSunday) {
    const group = cur < r.startDate ? r.startDate : cur; // la 1re semaine (qui peut commencer fin août) est rattachée à septembre
    weeks.push({ weekStart: cur, weekEnd: addDays(cur, 6), index: i, monthKey: group.slice(0, 7) });
    cur = addDays(cur, 7);
    i++;
  }
  return weeks;
}

export function weekInfo(weekStart: string): (WeekInfo & { startYear: number }) | null {
  const sy = seasonYearOfWeek(weekStart);
  if (sy === null) return null;
  const w = weeksOfSeason(sy).find((x) => x.weekStart === weekStart);
  return w ? { ...w, startYear: sy } : null;
}

/** Semaine "au centre de l'attention" : la semaine en cours, bornée à la saison. */
export function focusWeek(startYear: number, today: string = todayParis()): { weekStart: string; isCurrent: boolean } {
  const r = seasonRange(startYear);
  const cur = mondayOf(today);
  if (cur < r.firstMonday) return { weekStart: r.firstMonday, isCurrent: false };
  if (cur > mondayOf(r.endDate)) return { weekStart: mondayOf(r.endDate), isCurrent: false };
  return { weekStart: cur, isCurrent: true };
}

export function formatRange(weekStart: string): string {
  const a = parseISO(weekStart);
  const b = parseISO(addDays(weekStart, 6));
  const da = a.getUTCDate();
  const db = b.getUTCDate();
  const ma = MOIS_COURTS[a.getUTCMonth()];
  const mb = MOIS_COURTS[b.getUTCMonth()];
  return a.getUTCMonth() === b.getUTCMonth() ? `${da} au ${db} ${mb}` : `${da} ${ma} au ${db} ${mb}`;
}

export function monthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const nom = MOIS_LONGS[m - 1];
  return `${nom.charAt(0).toUpperCase()}${nom.slice(1)} ${y}`;
}

export function slugify(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** "U13 Féminines" -> "U13" ; sinon "Autres" */
export function ageGroup(name: string): string {
  const m = /^U\s?(\d{1,2})/i.exec(name.trim());
  return m ? `U${m[1]}` : 'Autres';
}
