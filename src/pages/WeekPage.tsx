import { useEffect, useRef, useState } from 'preact/hooks';
import { api } from '../lib/api';
import { useAsync } from '../lib/async';
import { useAuth } from '../lib/auth';
import { absoluteUrl, navigate } from '../lib/router';
import { shareLink } from '../lib/share';
import { toast } from '../lib/toast';
import type { Session } from '../lib/types';
import { prepareFile } from '../lib/upload';
import { ISO_RE, formatRange, mondayOf, slugify, weekInfo, weeksOfSeason } from '../lib/weeks';
import { FileCard } from '../components/FileCard';
import { UploadPanel } from '../components/UploadPanel';
import { ErrorBox, GuideCard, Header, Icon, Link, Spinner } from '../components/ui';
import { useGuide } from '../lib/guide';

export function WeekPage({ slug, week }: { slug: string; week: string }) {
  const auth = useAuth();
  const guide = useGuide('semaine');
  const valid = ISO_RE.test(week) && !Number.isNaN(Date.parse(week));
  const weekStart = valid ? mondayOf(week) : '';
  const info = valid ? weekInfo(weekStart) : null;

  const base = useAsync(async () => {
    const [categories, seasons] = await Promise.all([api.listCategories(), api.listSeasons()]);
    return { category: categories.find((c) => c.slug === slug) ?? null, seasons };
  }, [slug]);
  const category = base.data?.category ?? null;

  const data = useAsync(
    async () => (category && info ? api.getWeek(category.id, weekStart) : { sessions: [] as Session[], isOff: false }),
    [category?.id, weekStart],
  );

  const [busy, setBusy] = useState(false);
  const [applyAll, setApplyAll] = useState(false);
  const replaceInput = useRef<HTMLInputElement>(null);
  const replaceTarget = useRef<Session | null>(null);

  useEffect(() => {
    if (category) document.title = `${category.name} — ${formatRange(weekStart)}`;
    return () => {
      document.title = 'Séances jeunes — SCPH';
    };
  }, [category?.name, weekStart]);

  if (base.loading) return (<><Header title="Chargement…" back={`/c/${slug}`} /><Spinner /></>);
  if (base.error) return (<><Header title="Erreur" back="/" /><main class="page"><ErrorBox message={base.error} onRetry={base.reload} /></main></>);
  if (!category)
    return (
      <>
        <Header title="Catégorie introuvable" back="/" />
        <main class="page"><div class="notice"><p>Ce lien ne correspond à aucune catégorie.</p><Link to="/" class="btn btn-primary">Retour à l’accueil</Link></div></main>
      </>
    );
  if (!info)
    return (
      <>
        <Header title={category.name} back={`/c/${slug}`} />
        <main class="page">
          <div class="notice">
            <p>Cette semaine est en dehors de la saison (septembre à juin).</p>
            <Link to={`/c/${slug}`} class="btn btn-primary">Voir toutes les semaines</Link>
          </div>
        </main>
      </>
    );

  const weeks = weeksOfSeason(info.startYear);
  const idx = weeks.findIndex((w) => w.weekStart === weekStart);
  const prev = weeks[idx - 1]?.weekStart;
  const next = weeks[idx + 1]?.weekStart;
  const go = (w?: string) => w && navigate(`/c/${slug}/s/${w}`);
  const onSwipe = (dir: -1 | 1) => go(dir < 0 ? prev : next);

  const sessions = data.data?.sessions ?? [];
  const isOff = data.data?.isOff ?? false;
  const seasonId = base.data?.seasons.find((s) => Number(s.start_date.slice(0, 4)) === info.startYear)?.id ?? null;
  const filenameBase = `${slugify(category.name)}-${weekStart}`;

  const run = async (fn: () => Promise<void>, okMsg?: string) => {
    setBusy(true);
    try {
      await fn();
      if (okMsg) toast(okMsg);
      data.reload();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Une erreur est survenue.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const uploadSession = async (f: File, title: string | null) => {
    await api.addSession(category, weekStart, await prepareFile(f), title);
  };
  const openFile = (id: string) => {
    const el = document.getElementById(`file-${id}`);
    if (!el) return;
    (el.querySelector('.file-open') as HTMLButtonElement | null)?.click();
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const toggleOff = () => {
    const target = !isOff;
    if (applyAll && !window.confirm(`${target ? 'Marquer « Off »' : 'Retirer le statut « Off »'} cette semaine pour TOUTES les catégories ?`)) return;
    void run(async () => {
      const cats = applyAll ? (await api.listCategories()).map((c) => c.id) : [category.id];
      await api.setWeekOff(cats, weekStart, seasonId, target);
    }, target ? 'Semaine marquée « Off »' : 'Semaine rétablie');
  };

  const actions = {
    onRename: (s: Session) => {
      const t = window.prompt('Titre du fichier (laisser vide pour aucun) :', s.title ?? '');
      if (t === null) return;
      void run(() => api.updateSessionTitle(s.id, t.trim()), 'Titre modifié');
    },
    onReplace: (s: Session) => {
      replaceTarget.current = s;
      replaceInput.current?.click();
    },
    onDelete: (s: Session) => {
      if (!window.confirm('Supprimer définitivement ce fichier ?')) return;
      void run(() => api.deleteSession(s), 'Fichier supprimé');
    },
    onMove: (s: Session, dir: -1 | 1) => {
      const i = sessions.findIndex((x) => x.id === s.id);
      const other = sessions[i + dir];
      if (other) void run(() => api.swapSessions(s, other));
    },
  };

  return (
    <>
      <Header title={category.name} subtitle={category.subtitle ?? undefined} back={`/c/${slug}`} accent={category.accent} />
      <nav class="week-nav" aria-label="Navigation entre les semaines">
        <button class="icon-btn" disabled={!prev} onClick={() => go(prev)} aria-label="Semaine précédente">
          <Icon name="prev" />
        </button>
        <div class="week-nav-label">
          <strong>Semaine {info.index}</strong>
          <span>{formatRange(weekStart)}</span>
        </div>
        <button class="icon-btn" onClick={() => void shareLink(`${category.name} — semaine du ${formatRange(weekStart)}`, absoluteUrl(`/c/${slug}/s/${weekStart}`))} aria-label="Partager le lien de cette semaine">
          <Icon name="share" />
        </button>
        <button class="icon-btn" disabled={!next} onClick={() => go(next)} aria-label="Semaine suivante">
          <Icon name="next" />
        </button>
      </nav>

      <main class="page page-week">
        {!auth.admin && sessions.length > 0 && (
          <GuideCard
            id="semaine"
            title="Astuces de lecture"
            open={guide.open}
            onClose={guide.hide}
            steps={[
              { icon: 'plus', title: 'Zoomer', text: 'Écarte deux doigts sur la séance, ou utilise les boutons + et −.' },
              { icon: 'next', title: 'Changer de semaine', text: 'Balaie vers la gauche ou la droite, ou utilise les flèches en haut.' },
              { icon: 'download', title: 'Garder la séance', text: 'Le bouton de téléchargement l’enregistre sur ton téléphone. Les séances déjà ouvertes restent visibles sans réseau.' },
            ]}
          />
        )}
        {auth.admin && (
          <section class="admin-panel" aria-label="Mode administrateur">
            <h2>Mode admin</h2>
            <p class="small muted admin-help">
              {sessions.length === 0 && !isOff
                ? '① Touche « Ajouter des PDF » (tu peux en choisir plusieurs) ou « Photo ». ② Donne un titre à chaque fichier. ③ Publie : c’est visible aussitôt par tous les éducateurs.'
                : 'Tu peux ajouter d’autres fichiers à cette semaine (chacun avec son titre), ou utiliser les boutons sous chaque fichier pour le renommer, le remplacer ou le supprimer.'}
            </p>
            <UploadPanel upload={uploadSession} onDone={data.reload} />
            <div class="admin-actions">
              <button class={`btn ${isOff ? 'btn-accent' : ''}`} disabled={busy} onClick={toggleOff}>
                <Icon name="off" size={20} /> {isOff ? 'Retirer « Off »' : 'Marquer « Off »'}
              </button>
            </div>
            <label class="check">
              <input type="checkbox" checked={applyAll} onChange={(e) => setApplyAll((e.target as HTMLInputElement).checked)} />
              Appliquer à toutes les catégories (ex. vacances)
            </label>
            {busy && <Spinner label="Envoi en cours…" />}
            <input
              ref={replaceInput}
              type="file"
              accept="application/pdf,image/*"
              hidden
              onChange={(e) => {
                const input = e.target as HTMLInputElement;
                const f = input.files?.[0];
                const target = replaceTarget.current;
                input.value = '';
                if (f && target) void run(async () => api.replaceSessionFile(target, category, await prepareFile(f)), 'Fichier remplacé');
              }}
            />
          </section>
        )}

        {data.loading && <Spinner />}
        {data.error && <ErrorBox message={data.error} onRetry={data.reload} />}

        {!data.loading && !data.error && isOff && (
          <div class="notice notice-off" role="status">
            <Icon name="off" size={36} />
            <h2>Pas d’entraînement cette semaine</h2>
            <p>Semaine {info.index} — {formatRange(weekStart)}</p>
          </div>
        )}

        {!data.loading && !data.error && !isOff && sessions.length === 0 && (
          <div class="notice notice-empty" role="status">
            <Icon name="doc" size={36} />
            <h2>Séance pas encore publiée</h2>
            <p>Reviens un peu plus tard : elle apparaîtra ici dès qu’elle sera en ligne.</p>
          </div>
        )}

        {!data.error && (!isOff || auth.admin) && sessions.length > 1 && (
          <nav class="file-summary" aria-label="Fichiers de la semaine">
            <p class="file-summary-head">
              <Icon name="list" size={18} /> <strong>{sessions.length} fichiers</strong> cette semaine
            </p>
            <ol>
              {sessions.map((s, i) => (
                <li key={s.id}>
                  <button onClick={() => openFile(s.id)}>
                    <span class="file-summary-num">{i + 1}</span>
                    <span class="file-summary-title">{s.title || `Fichier ${i + 1}`}</span>
                    <Icon name={s.kind === 'pdf' ? 'doc' : 'image'} size={18} />
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        )}

        {!data.error && (!isOff || auth.admin) &&
          sessions.map((s, i) => (
            <FileCard key={s.id} session={s} index={i} total={sessions.length} filenameBase={filenameBase} onSwipe={onSwipe} actions={actions} dimmed={isOff} collapsible={i > 0} />
          ))}

        <p class="muted center small swipe-hint">
          <Icon name="prev" size={16} /> Balaie pour changer de semaine <Icon name="next" size={16} />
        </p>
        <div class="spacer" />
      </main>
    </>
  );
}

