import { supabase } from './supa.js';
import { BUCKET, DAYS } from './config.js';
import { REACTIONS } from './stickers.js';
import { prepareUpload } from './media.js';

const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, '0');
const when = (iso) => new Date(iso).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const deadline = (day) => (day === 1 ? 'à déposer dès que possible (elle ouvre ce soir)' : `à déposer avant le ${day - 1} décembre 23 h`);
const reactionById = Object.fromEntries(REACTIONS.map((r) => [r.id, r]));

/** Petit constructeur DOM : le texte passe toujours par textContent (jamais de HTML venu de la base). */
function h(tag, props = {}, ...kids) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...kids.flat().filter((k) => k != null));
  return el;
}

let state = { surprises: new Map(), openings: new Map(), reactions: new Map() };
let selected = null;

function toast(text) {
  const t = $('toast');
  t.textContent = text;
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { t.hidden = true; }, 5000);
}

function show(which) {
  $('boot').hidden = true;
  $('login').hidden = which !== 'login';
  $('app').hidden = which !== 'app';
}

function showError(el, text) {
  el.textContent = text || '';
  el.hidden = !text;
}

// ---------- connexion ----------

async function enter(user) {
  const { data, error } = await supabase.from('members').select('role').eq('user_id', user.id).maybeSingle();
  if (error) throw new Error('Impossible de vérifier ton compte pour le moment. Réessaie dans un instant.');
  if (data?.role !== 'admin') {
    await supabase.auth.signOut();
    throw new Error('Cette page est réservée à l’administrateur du calendrier. Tu as été déconnecté·e.');
  }
  show('app');
  await load();
}

$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = $('login-btn');
  btn.disabled = true;
  showError($('login-error'), '');
  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email: $('email').value.trim(), password: $('password').value });
    if (error) throw new Error(error.status === 400 ? 'E-mail ou mot de passe incorrect.' : 'Connexion impossible pour le moment. Réessaie dans un instant.');
    await enter(data.user);
  } catch (err) {
    showError($('login-error'), err.message);
  } finally {
    btn.disabled = false;
  }
});

$('logout').addEventListener('click', async () => {
  const { error } = await supabase.auth.signOut();
  if (error) return toast('Déconnexion impossible : ' + error.message);
  selected = null;
  $('password').value = '';
  show('login');
});

// ---------- données ----------

async function load() {
  showError($('load-error'), '');
  const [s, o, r, m] = await Promise.all([
    supabase.from('surprises').select('day, message, media_path, media_type, updated_at'),
    supabase.from('openings').select('user_id, day, opened_at').order('opened_at'),
    supabase.from('reactions').select('id, user_id, day, sticker, message, created_at').order('created_at'),
    supabase.from('members').select('user_id, role, display_name'),
  ]);
  const failed = s.error || o.error || r.error || m.error;
  if (failed) {
    showError($('load-error'), 'Impossible de charger les jours (' + failed.message + '). Recharge la page pour réessayer.');
    return;
  }
  // Le compte de test des e2e a lui aussi le rôle « elle » : ses ouvertures et réactions ne sont pas les siennes.
  const hers = new Set(m.data.filter((x) => x.role === 'elle' && x.display_name !== 'Test').map((x) => x.user_id));
  const group = (rows) => rows.filter((x) => hers.has(x.user_id)).reduce((acc, x) => acc.set(x.day, [...(acc.get(x.day) ?? []), x]), new Map());
  state = {
    surprises: new Map(s.data.map((x) => [x.day, x])),
    openings: new Map([...group(o.data)].map(([d, rows]) => [d, rows[0].opened_at])), // première ouverture
    reactions: group(r.data),
  };
  renderDays();
  renderEditor();
}

// ---------- liste des jours ----------

function dayChips(day) {
  const s = state.surprises.get(day);
  const ready = s && (s.message?.trim() || s.media_path);
  const chips = [h('span', { className: 'chip ' + (ready ? 'chip--ready' : 'chip--empty'), textContent: ready ? 'prêt' : 'vide' })];
  if (state.openings.has(day)) chips.push(h('span', { className: 'chip chip--seen', textContent: 'ouvert le ' + when(state.openings.get(day)) }));
  const n = (state.reactions.get(day) ?? []).length;
  if (n) chips.push(h('span', { className: 'chip', textContent: n + (n > 1 ? ' réactions' : ' réaction') }));
  return chips;
}

function renderDays() {
  $('days').replaceChildren(...Array.from({ length: DAYS }, (_, i) => i + 1).map((day) => {
    const b = h('button', { type: 'button', className: 'day' },
      h('span', { className: 'day-num', textContent: day }),
      h('span', { className: 'day-state' }, dayChips(day)));
    b.setAttribute('aria-label', `Jour ${day}`);
    if (day === selected) b.setAttribute('aria-current', 'true');
    b.addEventListener('click', () => { selected = day; renderDays(); renderEditor(); $('editor').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    return h('li', {}, b);
  }));
}

// ---------- éditeur d'un jour ----------

async function mediaPreview(s) {
  if (!s?.media_path) return null;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(s.media_path, 600);
  const box = h('div', { className: 'current-media' }, h('strong', { textContent: 'Média actuel : ' + { image: 'photo', video: 'vidéo', audio: 'vocal' }[s.media_type] }));
  if (error) {
    box.append(h('p', { className: 'hint', textContent: 'Aperçu du fichier indisponible (' + error.message + ').' }));
    return box;
  }
  const tag = { image: 'img', video: 'video', audio: 'audio' }[s.media_type];
  const el = h(tag, { src: data.signedUrl });
  if (tag === 'img') el.alt = 'Média du jour ' + s.day;
  else { el.controls = true; el.preload = 'metadata'; el.playsInline = true; }
  box.append(el);
  return box;
}

async function renderEditor(draft) {
  const day = selected;
  const root = $('editor');
  if (!day) { root.hidden = true; return; }
  root.hidden = false;
  const s = state.surprises.get(day);
  let busy = false; // propre à ce formulaire : un nouveau rendu repart à zéro

  const text = h('textarea', { id: 'message', name: 'message', rows: 5, value: draft ?? s?.message ?? '', placeholder: 'Un petit mot pour elle' });
  const file = h('input', { id: 'file', type: 'file', accept: 'image/*,video/*,audio/*' });
  const submit = h('button', { className: 'btn', type: 'submit', textContent: 'Enregistrer' });
  const removeBtn = s?.media_path ? h('button', { className: 'btn btn--soft', type: 'button', textContent: 'Retirer le média' }) : null;
  const status = h('div', { className: 'stack' });
  const err = h('p', { className: 'error', role: 'alert', hidden: true });
  const preview = h('a', { className: 'btn btn--soft', href: `index.html?apercu=${day}`, target: '_blank', rel: 'noopener', textContent: 'Aperçu' });

  const setBusy = (on, label) => {
    busy = on;
    [submit, removeBtn, text, file].forEach((el) => { if (el) el.disabled = on; });
    submit.setAttribute('aria-busy', String(on));
    submit.textContent = on ? label : 'Enregistrer';
    status.replaceChildren(...(on ? [h('div', { className: 'progress', role: 'progressbar', ariaLabel: label }, h('span'))] : []));
  };

  const form = h('form', { className: 'stack', noValidate: true },
    h('label', { className: 'field' }, h('span', { textContent: 'Texte' }), text),
    h('label', { className: 'field' }, h('span', { textContent: s?.media_path ? 'Remplacer le média (photo, vidéo ou vocal)' : 'Ajouter un média (photo, vidéo ou vocal)' }), file),
    h('p', { className: 'hint', textContent: 'Maximum 50 Mo. Les photos sont réduites et converties en JPEG automatiquement.' }),
    status, err,
    h('div', { className: 'actions' }, submit, removeBtn));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    showError(err, '');
    setBusy(true, file.files[0] ? 'Envoi en cours...' : 'Enregistrement...');
    try {
      const msg = await save(day, text.value.trim(), file.files[0]);
      toast(msg);
      await load();
    } catch (ex) {
      showError(err, ex.message);
      setBusy(false);
    }
  });

  removeBtn?.addEventListener('click', async () => {
    if (busy || !confirm(`Retirer le média du jour ${day} ?`)) return;
    showError(err, '');
    setBusy(true, 'Suppression...');
    try {
      await removeMedia(day);
      toast('Média retiré.');
      await load();
      renderEditor(text.value);
    } catch (ex) {
      showError(err, ex.message);
      setBusy(false);
    }
  });

  const reactions = state.reactions.get(day) ?? [];
  const head = h('div', { className: 'editor-head' },
    h('div', {}, h('h2', { textContent: `Jour ${day}` }), h('p', { className: 'deadline', textContent: deadline(day).replace(/^./, (c) => c.toUpperCase()) })),
    preview);
  const list = h('ul', { className: 'reactions' }, reactions.map((r) => {
    const def = reactionById[r.sticker];
    const icon = h('span', { className: 'sticker' });
    if (def) icon.innerHTML = def.svg; // SVG interne au projet (stickers.js), jamais du texte venu de la base
    return h('li', { className: 'reaction' }, icon,
      h('div', {}, h('small', { textContent: `${def?.label ?? r.sticker} · ${when(r.created_at)}` }), r.message ? h('p', { textContent: r.message }) : null));
  }));
  const media = await mediaPreview(s);
  if (day !== selected) return; // l'admin a changé de jour pendant le chargement de l'aperçu
  root.replaceChildren(head, media, form,
    h('h3', { textContent: reactions.length ? 'Ses réactions' : 'Pas encore de réaction' }), reactions.length ? list : null);
}

// ---------- écriture ----------

// Relit le jour avant d'écrire : un onglet ou un appareil ouvert depuis longtemps ne doit pas effacer un média plus récent.
async function freshRow(day) {
  const { data, error } = await supabase.from('surprises').select('media_path, media_type, updated_at').eq('day', day).maybeSingle();
  if (error) throw new Error('Vérification du jour impossible : ' + error.message);
  if ((data?.updated_at ?? null) !== (state.surprises.get(day)?.updated_at ?? null)) {
    throw new Error('Ce jour a été modifié ailleurs : recharge la page avant d’enregistrer.');
  }
  return data;
}

async function save(day, message, file) {
  const old = await freshRow(day);
  let media = { media_path: old?.media_path ?? null, media_type: old?.media_type ?? null };
  let uploaded = null;
  if (file) {
    const { blob, ext, mediaType } = await prepareUpload(file);
    uploaded = `jour-${pad(day)}/${crypto.randomUUID()}.${ext}`;
    const up = await supabase.storage.from(BUCKET).upload(uploaded, blob, { contentType: blob.type || file.type || undefined, upsert: false });
    if (up.error) throw new Error('Envoi du fichier impossible : ' + up.error.message);
    media = { media_path: uploaded, media_type: mediaType };
  }
  if (!message && !media.media_path) throw new Error('Ajoute un texte ou un média avant d’enregistrer.');
  const { error } = await supabase.from('surprises').upsert({ day, message: message || null, ...media, updated_at: new Date().toISOString() });
  if (error) {
    if (uploaded) await supabase.storage.from(BUCKET).remove([uploaded]); // pas d'orphelin
    throw new Error('Enregistrement impossible : ' + error.message);
  }
  if (uploaded && old?.media_path && old.media_path !== uploaded) {
    const rm = await supabase.storage.from(BUCKET).remove([old.media_path]);
    if (rm.error) return 'Enregistré, mais l’ancien fichier n’a pas pu être supprimé (' + rm.error.message + ').';
  }
  return 'Enregistré.';
}

async function removeMedia(day) {
  const old = await freshRow(day);
  const { error } = await supabase.from('surprises').update({ media_path: null, media_type: null, updated_at: new Date().toISOString() }).eq('day', day);
  if (error) throw new Error('Retrait impossible : ' + error.message);
  const rm = await supabase.storage.from(BUCKET).remove([old.media_path]);
  if (rm.error) throw new Error('Média retiré du jour, mais le fichier n’a pas pu être supprimé : ' + rm.error.message);
}

// ---------- démarrage ----------

(async () => {
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session) return show('login');
    await enter(data.session.user);
  } catch (err) {
    show('login');
    showError($('login-error'), err.message);
  }
})();
