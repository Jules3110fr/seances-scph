import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Category, CategoryDoc, Season, Session, WeekSummary } from '../types';
import { seasonRange, slugify } from '../weeks';
import type { Api, CategoryInput } from './types';

const BUCKET = 'sessions';

function fail(error: { message: string } | null, contexte: string): void {
  if (error) throw new Error(`${contexte} : ${error.message}`);
}

export function createSupabaseApi(url: string, anonKey: string): Api {
  const sb: SupabaseClient = createClient(url, anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });

  async function checkAdmin(userId: string): Promise<boolean> {
    const { data, error } = await sb.from('admins').select('user_id').eq('user_id', userId).maybeSingle();
    return !error && !!data;
  }

  async function nextSort(table: 'sessions' | 'categories' | 'category_docs', filter?: { column: string; value: string }[]): Promise<number> {
    let q = sb.from(table).select('sort').order('sort', { ascending: false }).limit(1);
    for (const f of filter ?? []) q = q.eq(f.column, f.value);
    const { data } = await q;
    return ((data?.[0] as { sort: number } | undefined)?.sort ?? 0) + 1;
  }

  return {
    demo: false,
    auth: {
      init(onChange) {
        const refresh = async () => {
          const { data } = await sb.auth.getSession();
          const user = data.session?.user;
          onChange({ email: user?.email ?? null, admin: user ? await checkAdmin(user.id) : false });
        };
        void refresh();
        // Le callback ne doit pas appeler Supabase directement (risque de blocage) : on diffère.
        sb.auth.onAuthStateChange(() => {
          setTimeout(() => void refresh(), 0);
        });
      },
      async signIn(email, password) {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw new Error('E-mail ou mot de passe incorrect.');
      },
      async signOut() {
        await sb.auth.signOut();
      },
    },

    async listCategories() {
      const { data, error } = await sb.from('categories').select('*').order('sort');
      fail(error, 'Chargement des catégories');
      return (data ?? []) as Category[];
    },
    async listSeasons() {
      const { data, error } = await sb.from('seasons').select('*').order('start_date');
      fail(error, 'Chargement des saisons');
      return (data ?? []) as Season[];
    },
    async categoryOverview(categoryId, from, to) {
      const [s, w] = await Promise.all([
        sb.from('sessions').select('week_start').eq('category_id', categoryId).gte('week_start', from).lte('week_start', to),
        sb.from('week_status').select('week_start,is_off').eq('category_id', categoryId).gte('week_start', from).lte('week_start', to),
      ]);
      fail(s.error, 'Chargement des séances');
      fail(w.error, 'Chargement des semaines');
      const out: Record<string, WeekSummary> = {};
      for (const r of (s.data ?? []) as { week_start: string }[]) {
        (out[r.week_start] ??= { fileCount: 0, isOff: false }).fileCount++;
      }
      for (const r of (w.data ?? []) as { week_start: string; is_off: boolean }[]) {
        (out[r.week_start] ??= { fileCount: 0, isOff: false }).isOff = r.is_off;
      }
      return out;
    },
    async weekAcrossCategories(weekStart) {
      const [s, w] = await Promise.all([
        sb.from('sessions').select('category_id').eq('week_start', weekStart),
        sb.from('week_status').select('category_id,is_off').eq('week_start', weekStart),
      ]);
      fail(s.error, 'Chargement des séances');
      fail(w.error, 'Chargement des semaines');
      const out: Record<string, WeekSummary> = {};
      for (const r of (s.data ?? []) as { category_id: string }[]) {
        (out[r.category_id] ??= { fileCount: 0, isOff: false }).fileCount++;
      }
      for (const r of (w.data ?? []) as { category_id: string; is_off: boolean }[]) {
        (out[r.category_id] ??= { fileCount: 0, isOff: false }).isOff = r.is_off;
      }
      return out;
    },
    async getWeek(categoryId, weekStart) {
      const [s, w] = await Promise.all([
        sb.from('sessions').select('*').eq('category_id', categoryId).eq('week_start', weekStart).order('sort').order('created_at'),
        sb.from('week_status').select('is_off').eq('category_id', categoryId).eq('week_start', weekStart).maybeSingle(),
      ]);
      fail(s.error, 'Chargement de la semaine');
      fail(w.error, 'Chargement de la semaine');
      return { sessions: (s.data ?? []) as Session[], isOff: !!(w.data as { is_off: boolean } | null)?.is_off };
    },
    fileUrl(path) {
      return sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
    },
    async listDocs(categoryId) {
      const { data, error } = await sb.from('category_docs').select('*').eq('category_id', categoryId).order('sort').order('created_at');
      fail(error, 'Chargement des documents');
      return (data ?? []) as CategoryDoc[];
    },

    async addSession(category, weekStart, file, title) {
      const path = `${category.slug}/${weekStart}/${crypto.randomUUID()}.${file.ext}`;
      const up = await sb.storage.from(BUCKET).upload(path, file.blob, {
        contentType: file.contentType,
        cacheControl: '31536000',
        upsert: false,
      });
      fail(up.error, 'Envoi du fichier');
      const sort = await nextSort('sessions', [
        { column: 'category_id', value: category.id },
        { column: 'week_start', value: weekStart },
      ]);
      const { error } = await sb.from('sessions').insert({
        category_id: category.id,
        week_start: weekStart,
        kind: file.kind,
        file_path: path,
        title: title || null,
        sort,
      });
      if (error) {
        await sb.storage.from(BUCKET).remove([path]);
        fail(error, 'Enregistrement de la séance');
      }
    },
    async replaceSessionFile(session, category, file) {
      const path = `${category.slug}/${session.week_start}/${crypto.randomUUID()}.${file.ext}`;
      const up = await sb.storage.from(BUCKET).upload(path, file.blob, {
        contentType: file.contentType,
        cacheControl: '31536000',
        upsert: false,
      });
      fail(up.error, 'Envoi du fichier');
      const { error } = await sb.from('sessions').update({ kind: file.kind, file_path: path }).eq('id', session.id);
      if (error) {
        await sb.storage.from(BUCKET).remove([path]);
        fail(error, 'Remplacement du fichier');
      }
      await sb.storage.from(BUCKET).remove([session.file_path]);
    },
    async updateSessionTitle(id, title) {
      const { error } = await sb.from('sessions').update({ title: title || null }).eq('id', id);
      fail(error, 'Modification du titre');
    },
    async swapSessions(a, b) {
      const r1 = await sb.from('sessions').update({ sort: b.sort }).eq('id', a.id);
      fail(r1.error, 'Réordonnancement');
      const r2 = await sb.from('sessions').update({ sort: a.sort }).eq('id', b.id);
      fail(r2.error, 'Réordonnancement');
    },
    async deleteSession(session) {
      const { error } = await sb.from('sessions').delete().eq('id', session.id);
      fail(error, 'Suppression');
      await sb.storage.from(BUCKET).remove([session.file_path]);
    },
    async setWeekOff(categoryIds, weekStart, seasonId, isOff) {
      const rows = categoryIds.map((category_id) => ({ category_id, week_start: weekStart, season_id: seasonId, is_off: isOff }));
      const { error } = await sb.from('week_status').upsert(rows, { onConflict: 'category_id,week_start' });
      fail(error, 'Changement de statut de la semaine');
    },
    async saveCategory(id, input: CategoryInput) {
      if (id) {
        const patch: Record<string, unknown> = { name: input.name, accent: input.accent, subtitle: input.subtitle, active: input.active };
        if (input.info !== undefined) patch.info = input.info;
        const { error } = await sb.from('categories').update(patch).eq('id', id);
        fail(error, 'Modification de la catégorie');
      } else {
        const sort = await nextSort('categories');
        const { error } = await sb.from('categories').insert({
          name: input.name,
          slug: input.slug || slugify(input.name),
          accent: input.accent,
          subtitle: input.subtitle,
          active: input.active,
          info: input.info ?? null,
          sort,
        });
        fail(error, 'Création de la catégorie');
      }
    },
    async swapCategories(a: Category, b: Category) {
      const r1 = await sb.from('categories').update({ sort: b.sort }).eq('id', a.id);
      fail(r1.error, 'Réordonnancement');
      const r2 = await sb.from('categories').update({ sort: a.sort }).eq('id', b.id);
      fail(r2.error, 'Réordonnancement');
    },
    async createSeason(startYear) {
      const r = seasonRange(startYear);
      const { error } = await sb.from('seasons').insert({ label: r.label, start_date: r.startDate, end_date: r.endDate });
      fail(error, 'Création de la saison');
    },

    async addDoc(category, file, title) {
      const path = `${category.slug}/fiche/${crypto.randomUUID()}.${file.ext}`;
      const up = await sb.storage.from(BUCKET).upload(path, file.blob, { contentType: file.contentType, cacheControl: '31536000', upsert: false });
      fail(up.error, 'Envoi du document');
      const sort = await nextSort('category_docs', [{ column: 'category_id', value: category.id }]);
      const { error } = await sb.from('category_docs').insert({
        category_id: category.id,
        kind: file.kind,
        file_path: path,
        title: title || file.originalName.replace(/\.[^.]+$/, ''),
        sort,
      });
      if (error) {
        await sb.storage.from(BUCKET).remove([path]);
        fail(error, 'Enregistrement du document');
      }
    },
    async updateDocTitle(id, title) {
      const { error } = await sb.from('category_docs').update({ title: title || null }).eq('id', id);
      fail(error, 'Modification du titre');
    },
    async swapDocs(a, b) {
      const r1 = await sb.from('category_docs').update({ sort: b.sort }).eq('id', a.id);
      fail(r1.error, 'Réordonnancement');
      const r2 = await sb.from('category_docs').update({ sort: a.sort }).eq('id', b.id);
      fail(r2.error, 'Réordonnancement');
    },
    async deleteDoc(doc) {
      const { error } = await sb.from('category_docs').delete().eq('id', doc.id);
      fail(error, 'Suppression du document');
      await sb.storage.from(BUCKET).remove([doc.file_path]);
    },
  };
}
