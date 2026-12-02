// Page de sa copine : connexion par code, grille des 24 cases, ouverture animée, surprise et réactions.
import { DAYS, ELLE_EMAIL, BUCKET } from './config.js';
import { currentDay, sleepsUntil, unlockAt } from './dates.js';
import { themeFor } from './themes.js';
import { MASCOTS, LOCK, STAMP, REACTIONS } from './stickers.js';
import { introMode, playIntro } from './intro.js';

const $ = (sel) => document.querySelector(sel);
const VIEWS = ['boot', 'login', 'calendar', 'surprise', 'oops'];
// Numéros mélangés comme un vrai calendrier ; le 24 en grand, le 1 en large (voir calendar.css).
const ORDER = [7, 15, 1, 22, 10, 3, 18, 24, 5, 12, 20, 8, 2, 16, 11, 23, 6, 13, 19, 4, 9, 21, 14, 17];
const SIGNED_URL_SECONDS = 3600;
const TICK_MS = 60_000;
const NETWORK_OOPS = 'Le réseau fait la sieste. Réessaie dans un instant ?';
const dayLabel = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Paris' });
const timeLabel = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });

// Clé du lien personnel (#cle=...) : avec son code à 6 chiffres, elle forme le mot de passe.
// Le fragment reste dans l'URL : « Sur l'écran d'accueil » d'iOS a son propre stockage et garde ainsi la clé.
const KEY_STORE = 'avent-cle';
const keyIn = (fragment) => new URLSearchParams(fragment).get('cle') ?? '';
let linkKey = (() => {
  const fromLink = keyIn(location.hash.slice(1));
  try {
    if (fromLink) localStorage.setItem(KEY_STORE, fromLink);
    return fromLink || localStorage.getItem(KEY_STORE) || '';
  } catch {
    return fromLink; // stockage bloqué (navigation privée) : le lien suffit
  }
})();
// Remise dans l'URL : une icône ajoutée depuis cette page emporte la clé (manifeste sans start_url).
if (linkKey && !keyIn(location.hash.slice(1))) history.replaceState(null, '', `#cle=${encodeURIComponent(linkKey)}`);

const apercuParam = Number(new URLSearchParams(location.search).get('apercu'));
const apercu = Number.isInteger(apercuParam) && apercuParam >= 1 && apercuParam <= DAYS ? apercuParam : 0;

let supabase; // chargé à la demande : si le CDN ne répond pas, on le dit gentiment au lieu d'un écran blanc
const state = { user: null, member: null, preview: false, today: 0, ready: new Set(), opened: new Set(), busy: false };

// ---------- petits outils d'affichage ----------

function show(view) {
  VIEWS.forEach((v) => { $(`#${v}`).hidden = v !== view; });
  window.scrollTo(0, 0);
}

function applyTheme(day) {
  const { palette } = themeFor(day);
  Object.entries(palette).forEach(([k, v]) => document.body.style.setProperty(`--${k}`, v));
  $('meta[name="theme-color"]').content = palette.bg;
}

let toastTimer;
function toast(text) {
  const el = $('#toast');
  el.hidden = true;
  el.textContent = '';
  requestAnimationFrame(() => { el.hidden = false; el.textContent = text; });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3600);
}

function oops(text, action = boot, label = 'Réessayer') {
  $('#oops-mascot').innerHTML = MASCOTS.mochi;
  $('#oops-text').textContent = text;
  const btn = $('#oops-retry');
  btn.textContent = label;
  btn.onclick = () => { show('boot'); action(); };
  show('oops');
}

// Jeton expiré ou refusé : on repasse par le code plutôt que d'afficher une erreur.
// 42501 sur une lecture : la requête est partie en anon (session perdue), qui n'a aucun droit sur les tables.
const isAuthError = (error) => error?.status === 401 || ['PGRST301', '42501'].includes(error?.code) || /jwt/i.test(error?.message ?? '');

const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;
const hasContent = (row) => Boolean(row && (row.message?.trim() || row.media_path));

// ---------- animation d'arrivée (spec §9) ----------

const INTRO_STORE = 'avent-intro'; // jour de Paris de la dernière animation : version courte si elle revient
const NAME_STORE = 'avent-nom'; // surnom de la dernière visite : la version courte l'écrit sans attendre la base
const parisDate = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' });
const parisToday = () => {
  const p = Object.fromEntries(parisDate.formatToParts(new Date()).map(({ type, value }) => [type, value]));
  return `${p.year}-${p.month}-${p.day}`;
};
const stored = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const store = (key, value) => {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch { /* stockage bloqué (navigation privée) : l'animation reste complète, sans surnom d'avance */ }
};

let intro = null; // { done, giveName } pendant l'animation
let introPlayed = false; // une seule fois par chargement de page (pas à chaque « Réessayer »)

// Couvre le chargement de la session et des cases ; la grille l'attend (showCalendar), jamais plus.
function startIntro() {
  if (apercu || introPlayed) return;
  introPlayed = true;
  const today = parisToday();
  const mode = introMode(stored(INTRO_STORE), today);
  store(INTRO_STORE, today);
  let giveName;
  const name = new Promise((resolve) => { giveName = resolve; });
  applyTheme(currentDay());
  document.activeElement?.blur(); // referme le clavier de l'iPhone après le code
  $('#app').inert = true;
  const done = Promise.resolve()
    .then(() => playIntro(document.body, { name, known: stored(NAME_STORE), mode }))
    .catch((err) => console.warn(err)) // une animation cassée ne doit jamais bloquer la grille
    .finally(() => { $('#app').inert = false; intro = null; });
  intro = { done, giveName };
}

// ---------- démarrage et connexion ----------

const RELOGIN = 'Reconnecte-toi avec ton code secret.';

async function boot() {
  if (!supabase) {
    try {
      ({ supabase } = await import('./supa.js'));
    } catch (err) {
      console.warn(err);
      return oops(NETWORK_OOPS, () => location.reload());
    }
    // Session révoquée ou expirée (auth-js la retire) : retour au code, jamais « la case est coincée » en boucle.
    supabase.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT' && !apercu) showLogin(RELOGIN); });
  }
  const { data, error } = await supabase.auth.getSession();
  if (error?.name === 'AuthRetryableFetchError') return oops(NETWORK_OOPS, boot); // jeton à rafraîchir, réseau absent
  if (error || !data.session) {
    if (apercu) return oops('Pour l’aperçu, connecte-toi d’abord sur la page admin.', () => { location.href = 'admin.html'; }, 'Page admin');
    return showLogin();
  }
  startIntro();
  return enter(data.session.user);
}

function showLogin(message = '') {
  applyTheme(currentDay());
  $('#login-mascot').innerHTML = MASCOTS[themeFor(currentDay()).mascot];
  $('#login-error').textContent = message;
  $('#login-fields').hidden = !linkKey;
  $('#login-nokey').hidden = Boolean(linkKey);
  show('login');
}

// Icône ouverte sans la clé (son stockage est séparé de Safari) : elle colle le lien de mon message.
function usePastedLink() {
  const input = $('#link');
  const key = keyIn(input.value.trim().split('#')[1] ?? '');
  if (!/^[\w-]{32}$/.test(key)) {
    $('#link-error').textContent = 'Ce n’est pas le bon lien : copie celui de mon message, en entier.';
    return input.select();
  }
  linkKey = key;
  try { localStorage.setItem(KEY_STORE, key); } catch { /* stockage bloqué : la clé sert pour cette visite */ }
  input.value = '';
  $('#link-error').textContent = '';
  showLogin();
  $('#code').focus();
}

$('#login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!linkKey) return usePastedLink();
  const input = $('#code');
  const btn = $('#login-fields button');
  const error = $('#login-error');
  const code = input.value.trim();
  if (!code) { error.textContent = 'Tape ton code secret pour entrer.'; return input.focus(); }
  if (btn.disabled) return;
  btn.disabled = true;
  btn.setAttribute('aria-busy', 'true');
  error.textContent = '';
  try {
    const { data, error: authError } = await supabase.auth.signInWithPassword({ email: ELLE_EMAIL, password: `${linkKey}${code}` });
    if (authError) {
      error.textContent = authError.status === 400 ? 'Code incorrect, essaie encore.'
        : authError.status === 429 ? 'Trop d’essais d’un coup : attends une minute et réessaie.'
          : NETWORK_OOPS;
      input.select();
      return;
    }
    input.value = '';
    startIntro();
    await enter(data.user);
  } finally {
    btn.disabled = false;
    btn.removeAttribute('aria-busy');
  }
});

async function enter(user) {
  state.user = user;
  const { data: member, error } = await supabase.from('members').select('role, display_name').eq('user_id', user.id).maybeSingle();
  if (error) return failed(error, () => enter(user));
  if (!member) {
    await supabase.auth.signOut({ scope: 'local' }); // ses autres appareils restent connectés
    return showLogin('Ce code n’ouvre aucun calendrier.');
  }
  state.member = member;
  state.preview = Boolean(apercu) && member.role === 'admin';
  if (!state.preview) store(NAME_STORE, member.display_name?.trim());
  intro?.giveName(member.display_name);
  if (state.preview) return openDay(apercu);
  return showCalendar();
}

async function failed(error, retry) {
  console.warn(error);
  if (isAuthError(error)) {
    await supabase.auth.signOut({ scope: 'local' }); // ses autres appareils restent connectés
    return showLogin(RELOGIN);
  }
  return oops(NETWORK_OOPS, retry);
}

// ---------- grille ----------

async function refresh() {
  const today = currentDay();
  const [surprises, openings] = await Promise.all([
    supabase.from('surprises').select('day, message, media_path'),
    supabase.from('openings').select('day').eq('user_id', state.user.id),
  ]);
  const error = surprises.error || openings.error;
  if (error) throw error;
  state.today = today;
  state.ready = new Set(surprises.data.filter(hasContent).map((r) => r.day));
  state.opened = new Set(openings.data.map((r) => r.day));
  renderCalendar();
}

async function showCalendar(focusDay) {
  try {
    await refresh();
  } catch (error) {
    return failed(error, showCalendar);
  }
  await intro?.done;
  applyTheme(state.today);
  show('calendar');
  if (focusDay) $(`.case[data-day="${focusDay}"]`)?.focus();
}

function caseState(day) {
  if (day > state.today) return 'locked';
  if (!state.ready.has(day)) return 'preparing';
  return state.opened.has(day) ? 'opened' : 'open';
}

const CASE_NAMES = {
  locked: (d) => `encore ${plural(sleepsUntil(d), 'dodo')}`,
  preparing: () => 'en préparation',
  open: () => 'à ouvrir',
  opened: () => 'déjà ouverte',
};

function caseHtml(day) {
  const s = caseState(day);
  const { palette, mascot } = themeFor(day);
  const today = day === state.today;
  const size = day === 24 ? ' case--big' : day === 1 ? ' case--wide' : '';
  const tilt = (((day * 7) % 5) - 2) * 0.8;
  const art = s === 'locked'
    ? `<span class="case__lock sticker">${LOCK}</span>`
    : `<span class="case__art sticker">${MASCOTS[mascot]}</span>`;
  const extra = s === 'opened' ? `<span class="case__stamp">${STAMP}</span>`
    : s === 'preparing' ? '<span class="case__soon">bientôt</span>' : '';
  const name = `Jour ${day}, ${CASE_NAMES[s](day)}${today ? ', c’est aujourd’hui' : ''}`;
  return `<button type="button" class="case case--${s}${today ? ' case--today' : ''}${size}" data-day="${day}" data-state="${s}"
    aria-label="${name}" style="--c-soft:${palette.soft};--c-accent:${palette.accent};--tilt:${tilt}deg">
    <span class="case__num" aria-hidden="true">${day}</span>${art}${extra}</button>`;
}

function renderCalendar() {
  const { display_name: name } = state.member;
  const title = $('#cal-title');
  title.textContent = name ? 'Le calendrier de ' : 'Ton calendrier de l’Avent';
  if (name) title.insertAdjacentHTML('beforeend', '<span class="cal-head__name"></span>');
  if (name) title.lastElementChild.textContent = name;
  $('#cal-sub').textContent = subtitle();
  $('#cal-mascot').innerHTML = MASCOTS[themeFor(state.today).mascot];
  $('#grid').innerHTML = ORDER.map(caseHtml).join('');
}

function subtitle() {
  const t = state.today;
  if (t < 1) return `Encore ${plural(sleepsUntil(1), 'dodo')} avant la première case.`;
  if (t > DAYS) return 'Joyeux Noël ! Toutes tes cases sont là, rien que pour toi.';
  if (caseState(t) === 'open') return `La case ${t} t’attend. Touche-la pour l’ouvrir !`;
  if (caseState(t) === 'preparing') return 'Ta surprise du jour est encore en préparation. Reviens un peu plus tard !';
  if (t === DAYS) return 'Joyeux Noël ! Ta dernière case est ouverte.';
  return `Encore 1 dodo avant la case ${t + 1}.`;
}

$('#grid').addEventListener('click', async (event) => {
  const btn = event.target.closest('.case');
  if (!btn) return;
  const day = Number(btn.dataset.day);
  if (currentDay() !== state.today) await refresh().catch((err) => console.warn(err)); // minuit vient de passer
  const n = sleepsUntil(day);
  // n === 0 : la case vient de s'ouvrir (grille pas encore recalculée, réseau lent) ; jamais « encore 0 dodo ».
  if (caseState(day) === 'locked' && n > 0) {
    const el = $(`.case[data-day="${day}"]`); // refresh a pu remplacer les boutons
    el.classList.remove('case--nope');
    void el.offsetWidth; // relance l'animation « non »
    el.classList.add('case--nope');
    return toast(n === 1 ? 'Encore 1 dodo et cette case est à toi.' : `Encore ${n} dodos avant cette case. Patience !`);
  }
  openDay(day);
});

// Elle ouvre la page avant minuit, minuit passe : la grille se recalcule sans rechargement.
function tick() {
  if (document.hidden || !state.member || state.preview) return;
  const preparing = [...Array(Math.min(state.today, DAYS)).keys()].some((i) => !state.ready.has(i + 1));
  if (currentDay() === state.today && !preparing) return;
  const onCalendar = !$('#calendar').hidden;
  refresh().then(() => onCalendar && applyTheme(state.today)).catch((err) => console.warn(err));
}
setInterval(tick, TICK_MS);
document.addEventListener('visibilitychange', tick);

// ---------- ouverture ----------

async function openDay(day, { replay = false } = {}) {
  if (state.busy) return;
  state.busy = true;
  try {
    const { data: row, error } = await supabase.from('surprises')
      .select('day, message, media_path, media_type').eq('day', day).maybeSingle();
    if (error) return isAuthError(error) || state.preview ? failed(error, () => openDay(day)) : toast('Oups, la case est coincée. Réessaie dans un instant ?');
    if (!hasContent(row)) {
      if (state.preview) return oops(`Jour ${day} : rien n’est encore déposé.`, () => { location.href = 'admin.html'; }, 'Page admin');
      state.ready.delete(day);
      renderCalendar();
      return toast('Ta surprise est encore en préparation. Reviens un peu plus tard !');
    }
    let url = '';
    if (row.media_path) {
      const signed = await supabase.storage.from(BUCKET).createSignedUrl(row.media_path, SIGNED_URL_SECONDS);
      if (signed.error) console.warn(signed.error); // le texte s'affiche quand même, avec « Réessayer » sur le média
      else url = signed.data.signedUrl;
    }
    const first = !state.opened.has(day);
    applyTheme(day);
    renderSurprise(row, url);
    show('surprise');
    if (first && !state.preview) recordOpening(day); // avant l'animation : un rechargement mène toujours à la surprise
    if (first || replay || state.preview) await reveal(day);
    $('#surprise-title').focus();
  } finally {
    state.busy = false;
  }
}

async function recordOpening(day) {
  state.opened.add(day);
  const { error } = await supabase.from('openings')
    .upsert({ user_id: state.user.id, day }, { onConflict: 'user_id,day', ignoreDuplicates: true });
  if (error) console.warn(error); // l'ouverture sera rejouée la prochaine fois, rien de perdu
}

async function reveal(day) {
  const theme = themeFor(day);
  const stage = $('#stage');
  stage.setAttribute('aria-label', `Ouverture de la case ${day}`);
  stage.hidden = false;
  $('#app').inert = true;
  try {
    const mod = await import(`./reveals/${theme.reveal}.js`).catch(() => import('./reveals/cadeau.js'));
    await mod.play(stage, theme);
  } catch (err) {
    console.warn(err); // une animation cassée ne doit jamais cacher la surprise
  } finally {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fade = stage.animate([{ opacity: 1 }, { opacity: 0 }], { duration: calm ? 120 : 260, fill: 'forwards' });
    await fade.finished.catch(() => {});
    stage.hidden = true;
    stage.replaceChildren();
    fade.cancel();
    $('#app').inert = false;
  }
}

// ---------- surprise ----------

function renderSurprise(row, url) {
  const { day } = row;
  const { mascot } = themeFor(day);
  const view = $('#surprise');
  view.innerHTML = `
    ${state.preview ? '<p class="surprise__preview">Aperçu : rien n’est enregistré.</p>' : ''}
    <div class="surprise__bar">
      <button type="button" class="btn btn--soft surprise__back" id="back">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>
        ${state.preview ? 'Admin' : 'Calendrier'}
      </button>
      <span class="surprise__date">${dayLabel.format(unlockAt(day))}</span>
    </div>
    <header class="surprise__head">
      <span class="surprise__mascot sticker">${MASCOTS[mascot]}</span>
      <h1 id="surprise-title" tabindex="-1">Jour ${day}</h1>
    </header>
    <div class="surprise__media"></div>
    <div class="card card--washi surprise__note" hidden><p></p></div>
    <button type="button" class="btn btn--soft surprise__replay" id="replay">Rejouer l’ouverture</button>
    ${reactionFormHtml()}
    <section class="said" aria-labelledby="said-title" aria-busy="true" hidden>
      <h2 id="said-title">Tes réactions</h2>
      <ul class="said__list"></ul>
    </section>`;

  if (row.message?.trim()) {
    view.querySelector('.surprise__note').hidden = false;
    view.querySelector('.surprise__note p').textContent = row.message.trim();
  }
  if (row.media_path) (url ? renderMedia : mediaOops)(view.querySelector('.surprise__media'), row, url);
  view.querySelector('#back').onclick = () => {
    if (state.preview) { location.href = 'admin.html'; return; }
    view.replaceChildren(); // retirer les médias les met en pause
    applyTheme(state.today);
    showCalendar(day);
  };
  view.querySelector('#replay').onclick = () => reveal(day).then(() => view.querySelector('#replay')?.focus());
  view.querySelector('.react').addEventListener('submit', (e) => sendReaction(e, day));
  if (state.preview) view.querySelector('.said').setAttribute('aria-busy', 'false');
  else loadReactions(day);
}

function renderMedia(box, row, url) {
  const label = `Surprise du jour ${row.day}`;
  const media = {
    image: () => Object.assign(document.createElement('img'), { alt: label, decoding: 'async' }),
    // #t=0.001 : Safari iPhone affiche la première image au lieu d'un carré noir.
    video: () => Object.assign(document.createElement('video'), { controls: true, playsInline: true, preload: 'metadata' }),
    audio: () => Object.assign(document.createElement('audio'), { controls: true, preload: 'metadata' }),
  }[row.media_type]?.();
  if (!media) return;
  media.src = row.media_type === 'video' ? `${url}#t=0.001` : url;
  if (row.media_type !== 'image') media.setAttribute('aria-label', label);
  media.addEventListener('error', () => mediaOops(box, row));
  if (row.media_type === 'audio') {
    box.innerHTML = `<div class="voice"><span class="voice__mascot sticker">${MASCOTS[themeFor(row.day).mascot]}</span>
      <p class="voice__label">Un petit vocal rien que pour toi</p></div>`;
    box.firstElementChild.append(media);
  } else {
    box.innerHTML = '<figure class="frame"></figure>';
    box.firstElementChild.append(media);
  }
}

// « Réessayer » ne recharge que le média : le reste de la page (son mot en cours d'écriture) ne bouge pas.
function mediaOops(box, row) {
  box.innerHTML = '<div class="media-oops"><p>Le fichier ne veut pas se charger.</p><button type="button" class="btn btn--soft">Réessayer</button></div>';
  box.querySelector('button').onclick = async () => {
    const signed = await supabase.storage.from(BUCKET).createSignedUrl(row.media_path, SIGNED_URL_SECONDS);
    if (signed.error) { console.warn(signed.error); return toast('Le fichier boude encore. Réessaie dans un instant ?'); }
    renderMedia(box, row, signed.data.signedUrl);
  };
}

// ---------- réactions ----------

function reactionFormHtml() {
  const choices = REACTIONS.map((r) => `
    <label class="choice">
      <input type="radio" name="sticker" value="${r.id}" class="visually-hidden">
      <span class="choice__art sticker">${r.svg}</span>
      <span class="choice__label">${r.label}</span>
    </label>`).join('');
  return `
    <form class="react card" novalidate>
      <h2>Ta réaction</h2>
      <fieldset class="react__stickers">
        <legend>Choisis un sticker</legend>
        <div class="react__grid">${choices}</div>
      </fieldset>
      <label class="field">
        <span>Un petit mot (facultatif)</span>
        <textarea name="mot" rows="2" maxlength="500" placeholder="Écris-lui un mot doux"></textarea>
      </label>
      <p class="react__error" role="alert"></p>
      <button class="btn react__send" type="submit">Envoyer</button>
    </form>`;
}

async function sendReaction(event, day) {
  event.preventDefault();
  const form = event.currentTarget;
  const btn = form.querySelector('.react__send');
  const error = form.querySelector('.react__error');
  if (btn.disabled) return; // double tap : un seul envoi
  const sticker = form.elements.sticker.value;
  const message = form.elements.mot.value.trim() || null;
  if (!sticker) { error.textContent = 'Choisis d’abord un sticker.'; return; }
  if (state.preview) return toast('Aperçu : rien n’est envoyé.');
  btn.disabled = true;
  btn.setAttribute('aria-busy', 'true');
  btn.textContent = 'Envoi en cours';
  error.textContent = '';
  const { data, error: sendError } = await supabase.from('reactions')
    .insert({ day, sticker, message }).select('id, sticker, message, created_at').single();
  btn.disabled = false;
  btn.removeAttribute('aria-busy');
  if (sendError) {
    console.warn(sendError);
    btn.textContent = 'Réessayer';
    error.textContent = 'Oups, ta réaction n’est pas partie. Réessaie ?'; // le formulaire garde son contenu
    return;
  }
  btn.textContent = 'Envoyer';
  form.reset();
  addReactions([data], true);
  toast('Réaction envoyée, il va fondre !');
}

async function loadReactions(day) {
  const { data, error } = await supabase.from('reactions').select('id, sticker, message, created_at')
    .eq('day', day).eq('user_id', state.user.id).order('created_at');
  if (error) console.warn(error); // elle peut quand même réagir ; la liste reviendra à la prochaine visite
  else addReactions(data, false);
  document.querySelector('.said')?.setAttribute('aria-busy', 'false');
}

function addReactions(rows, fresh) {
  const list = document.querySelector('.said__list');
  if (!list || !rows.length) return;
  list.closest('.said').hidden = false;
  for (const r of rows) {
    const sticker = REACTIONS.find((s) => s.id === r.sticker) ?? REACTIONS[0];
    const li = document.createElement('li');
    li.className = `said__item${fresh ? ' said__item--new' : ''}`;
    li.innerHTML = `<span class="said__art sticker">${sticker.svg}</span><span class="said__text"><strong></strong><span></span><time></time></span>`;
    li.querySelector('strong').textContent = sticker.label;
    li.querySelector('.said__text > span').textContent = r.message ?? '';
    li.querySelector('time').textContent = timeLabel.format(new Date(r.created_at));
    li.querySelector('time').dateTime = r.created_at;
    list.append(li);
  }
}

boot();
