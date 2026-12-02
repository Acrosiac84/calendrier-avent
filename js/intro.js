// Animation d'arrivée « pluie de stickers » (spec §9) : les stickers tombent, rebondissent et s'empilent,
// son surnom s'écrit à la main, puis tout s'envole et révèle la page. Un toucher (ou une touche) la passe.
// Seuls transform et opacity sont animés, plus le clip-path de l'écriture. Styles dans css/intro.css.
import { MASCOTS, REACTIONS, STAMP } from './stickers.js';

const INK = '#4a2f2b';
const FALLBACK = 'Coucou'; // le ♡ de « Coucou ♡ » (spec §9) est le cœur-sticker qui se pose après le mot
const SKIP_FADE = 160;

// Chronologie (ms). full ≈ 3 s, short < 1 s ; calm = prefers-reduced-motion : un simple fondu.
const TIMING = {
  full: { count: 34, rainFor: 900, writeAt: 450, writeFor: 1000, leaveAt: 1950, fadeAt: 2600, end: 3000 },
  short: { count: 16, writeAt: 120, leaveAt: 500, fadeAt: 600, end: 850 },
  calmFull: { writeAt: 150, fadeAt: 1100, end: 1400 },
  calmShort: { writeAt: 60, fadeAt: 450, end: 650 },
};

const draw = (body) =>
  `<svg viewBox="0 0 100 100" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
const face = (y) =>
  `<circle cx="44" cy="${y}" r="2.6" fill="${INK}" stroke="none"/><circle cx="56" cy="${y}" r="2.6" fill="${INK}" stroke="none"/><path d="M47.5 ${y + 4}q2.5 2.6 5 0" stroke-width="2.2"/><ellipse cx="38.5" cy="${y + 5}" rx="3.6" ry="2.2" fill="#ff9cb4" stroke="none" opacity=".85"/><ellipse cx="61.5" cy="${y + 5}" rx="3.6" ry="2.2" fill="#ff9cb4" stroke="none" opacity=".85"/>`;

// Petits stickers propres à la pluie : flocon, étoile, cœur (couleur du jour), et le crayon qui écrit.
const FLAKE = (() => {
  const d = [0, 60, 120, 180, 240, 300].map((deg) => {
    const a = (deg * Math.PI) / 180;
    const p = (r, turn) => {
      const [ox, oy] = turn === undefined ? [0, 0] : [12 * Math.cos(a + turn), 12 * Math.sin(a + turn)];
      return `${(50 + r * Math.cos(a) + ox).toFixed(1)} ${(50 + r * Math.sin(a) + oy).toFixed(1)}`;
    };
    return `M50 50L${p(40)}M${p(24, 0.8)}L${p(24)}L${p(24, -0.8)}`;
  }).join('');
  return draw(`<path d="${d}" stroke-width="10"/><path d="${d}" stroke="#d3e9ff" stroke-width="4.5"/><circle cx="50" cy="50" r="15" fill="#fff"/>${face(48)}`);
})();
const STAR = draw(`<path d="${Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 5;
  const r = i % 2 ? 21 : 44;
  return `${i ? 'L' : 'M'}${(50 + r * Math.cos(a)).toFixed(1)} ${(56 + r * Math.sin(a)).toFixed(1)}`;
}).join('')}Z" fill="#ffd66b"/>${face(57)}`);
const HEART = draw('<path class="intro-accent" d="M50 86C22 67 9 52 14 35C19 19 40 18 50 32C60 18 81 19 86 35C91 52 78 67 50 86Z"/><path d="M27 34q3-7 10-8" stroke="#fff" stroke-width="5"/>');
const PENCIL = draw(`<g transform="rotate(-45 50 50)" stroke-width="5"><path d="M24 40h52v20H24z" fill="#ffc24d"/><path d="M76 40h7a7 7 0 0 1 7 7v6a7 7 0 0 1-7 7h-7z" fill="#ff9cb4"/><path d="M71 40v20"/><path d="M24 40L6 50l18 10z" fill="#f6dcc0"/><path d="M12 46.7L6 50l6 3.3z" fill="${INK}"/><path d="M31 46h34" stroke="#fff" stroke-width="3" opacity=".7"/></g>`);

const KINDS = [
  ...Object.values(MASCOTS).map((svg) => ({ svg, size: [0.2, 0.25] })),
  ...REACTIONS.map(({ svg }) => ({ svg, size: [0.16, 0.2] })),
  { svg: STAMP, size: [0.15, 0.18] },
  ...[HEART, FLAKE, STAR].map((svg) => ({ svg, size: [0.11, 0.15] })),
];

const rand = (a, b) => a + Math.random() * (b - a);
const shuffle = (list) => list.map((v) => [Math.random(), v]).sort((p, q) => p[0] - q[0]).map(([, v]) => v);
const pose = (x, y, r = 0, sx = 1, sy = sx) => `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${r.toFixed(1)}deg) scale(${sx}, ${sy})`;

/**
 * Version complète à la première visite du jour (jour de Paris), courte si elle revient le même jour.
 * @param {string | null} lastSeenDay jour de la dernière animation, 'AAAA-MM-JJ'
 * @param {string} today jour de Paris, 'AAAA-MM-JJ'
 * @returns {'full' | 'short'}
 */
export function introMode(lastSeenDay, today) {
  return lastSeenDay === today ? 'short' : 'full';
}

// Tire les stickers et calcule où chacun se pose : on vise le creux le plus bas parmi quelques essais,
// et chacun s'enfonce un peu dans le tas, comme des peluches jetées dans un bac.
function pile(count, W, H) {
  const unit = Math.min(W, 520);
  const BIN = 8;
  const heights = new Array(Math.ceil(W / BIN) + 1).fill(0);
  const span = (x, s) => [Math.max(0, Math.floor((x + s * 0.2) / BIN)), Math.min(heights.length - 1, Math.floor((x + s * 0.8) / BIN))];
  return shuffle([...KINDS, ...KINDS]).slice(0, count).map(({ svg, size }) => {
    const s = Math.round(unit * rand(...size));
    let x = 0;
    let top = Infinity;
    for (let k = 0; k < 6; k += 1) {
      const cx = rand(-s * 0.2, W - s * 0.8);
      const [a, b] = span(cx, s);
      const t = Math.max(...heights.slice(a, b + 1));
      if (t < top) [x, top] = [cx, t];
    }
    const bottom = Math.max(top - s * 0.36, -s * 0.12);
    const [a, b] = span(x, s);
    for (let i = a; i <= b; i += 1) heights[i] = Math.max(heights[i], bottom + s * 0.8);
    return { svg, s, x, y: H - bottom - s };
  });
}

function addStickers(rain, items) {
  rain.innerHTML = items.map(({ svg }) => `<span class="intro__s sticker">${svg}</span>`).join('');
  return items.map((item, i) => {
    const el = rain.children[i];
    el.style.setProperty('--s', `${item.s}px`);
    return { ...item, el };
  });
}

const fallTime = ({ s, y }, H) => 260 + 300 * ((y + s) / H);

// Chute (gravité), écrasement, rebond, repos, puis envol : une seule animation par sticker.
function fall({ el, s, x, y }, start, fallFor, T, H) {
  const r = rand(-26, 26);
  const hop = s * rand(0.18, 0.34);
  // Envol : le haut du tas part en premier, puis la vague descend.
  const leave = Math.max(T.leaveAt + 260 * (y / H) ** 2 + rand(0, 60), start + fallFor + 520) - start;
  const end = leave + rand(480, 580);
  const k = (ms, transform, easing = 'linear') => ({ offset: ms / end, transform, easing });
  el.animate([
    k(0, pose(x + rand(-40, 40), -s - rand(0, 90), rand(-90, 90)), 'cubic-bezier(.55,0,1,.6)'),
    k(fallFor, pose(x, y, r), 'cubic-bezier(.2,.7,.4,1)'),
    k(fallFor + 70, pose(x, y, r, 1.16, 0.82), 'cubic-bezier(.2,.7,.4,1)'),
    k(fallFor + 240, pose(x, y - hop, r * 0.6, 0.95, 1.06), 'cubic-bezier(.55,0,1,.6)'),
    k(fallFor + 400, pose(x, y, r * 0.8, 1.05, 0.95), 'ease-out'),
    k(fallFor + 500, pose(x, y, r * 0.8)),
    k(leave, pose(x, y, r * 0.8), 'cubic-bezier(.4,-0.35,.75,.3)'),
    k(end, pose(x + rand(-120, 120), -s * 1.4 - rand(0, H * 0.3), r * 0.8 + rand(-200, 200), 0.8)),
  ], { duration: end, delay: start, fill: 'both' });
}

// Version courte : une bourrasque de stickers monte du bas et s'envole.
function gust({ el, s }, W, H) {
  const x = rand(-s * 0.2, W - s * 0.8);
  const dx = rand(-110, 110);
  const r = rand(-60, 60);
  el.animate([
    { transform: pose(x, H + rand(0, 60), r) },
    { transform: pose(x + dx * 0.5, H * rand(0.35, 0.6), r * 0.3), offset: 0.55 },
    { transform: pose(x + dx, -s * 1.4 - rand(0, 120), -r, 0.85) },
  ], { duration: rand(520, 640), delay: rand(0, 160), easing: 'cubic-bezier(.3,.55,.5,1)', fill: 'both' });
}

// Le surnom s'écrit de gauche à droite, le crayon suit le bord du masque, puis un cœur se pose.
function write(hello, T) {
  const progress = [[0, 0], [0.2, 0.24], [0.3, 0.3], [0.55, 0.58], [0.62, 0.63], [0.85, 0.9], [1, 1]];
  const opts = { duration: T.writeFor, easing: 'linear', fill: 'both' };
  hello.querySelector('.intro__ink').animate(progress.map(([offset, p]) =>
    ({ offset, clipPath: `inset(0 ${(100 - p * 100).toFixed(1)}% 0 0)` })), opts);
  hello.querySelector('.intro__track').animate(progress.map(([offset, p]) =>
    ({ offset, transform: `translateX(${(p * 100).toFixed(1)}%)` })), opts);
  hello.querySelector('.intro__pen').animate([
    { opacity: 0, transform: 'translate(0, -12px)' },
    { opacity: 1, transform: 'none', offset: 0.1 },
    { opacity: 1, transform: 'none', offset: 0.82 },
    { opacity: 0, transform: 'translate(18px, -26px) rotate(20deg)' },
  ], { duration: T.writeFor + 260, fill: 'both' });
  heartPop(hello, T.writeFor - 40);
}

function heartPop(hello, delay) {
  hello.querySelector('.intro__heart').animate([
    { opacity: 0, transform: 'scale(0) rotate(-30deg)' },
    { opacity: 1, transform: 'scale(1.3) rotate(10deg)', offset: 0.6 },
    { opacity: 1, transform: 'scale(1) rotate(0deg)' },
  ], { duration: 380, delay, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'both' });
}

function appear(hello, duration, calm) {
  const keys = calm ? [{ opacity: 0 }, { opacity: 1 }]
    : [{ opacity: 0, transform: 'scale(0.5) rotate(-6deg)' }, { opacity: 1, transform: 'scale(1.08) rotate(2deg)', offset: 0.7 }, { opacity: 1, transform: 'none' }];
  hello.animate(keys, { duration, easing: calm ? 'ease-out' : 'cubic-bezier(.34,1.56,.64,1)', fill: 'both' });
}

function leave(hello, duration) {
  hello.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-24px) scale(1.12)' }],
    { duration, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' });
}

function setName(hello, text) {
  hello.querySelector('.intro__ink').textContent = text;
  hello.querySelector('.intro__name').style.setProperty('--len', String(Math.max(4, [...text].length)));
}

function choreograph(layer, mode, calm, nameNow, at) {
  const rain = layer.querySelector('.intro__rain');
  const hello = layer.querySelector('.intro__hello');
  const { clientWidth: W, clientHeight: H } = layer;
  if (calm) {
    const T = mode === 'short' ? TIMING.calmShort : TIMING.calmFull;
    if (mode === 'full') {
      // Le tas est déjà là, immobile : seul un fondu le montre.
      addStickers(rain, pile(TIMING.full.count, W, H)).forEach(({ el, x, y }) => { el.style.transform = pose(x, y, rand(-20, 20)); });
      rain.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, fill: 'both' });
    }
    at(T.writeAt, () => { setName(hello, nameNow()); hello.classList.add('is-shown'); appear(hello, 300, true); });
    return T;
  }
  if (mode === 'short') {
    const T = TIMING.short;
    addStickers(rain, pile(T.count, W, H)).forEach((item) => gust(item, W, H));
    at(T.writeAt, () => { setName(hello, nameNow()); hello.classList.add('is-shown'); appear(hello, 300, false); heartPop(hello, 160); });
    at(T.leaveAt, () => leave(hello, 260));
    return T;
  }
  const T = TIMING.full;
  layer.querySelector('.intro__glow').animate([{ opacity: 0, transform: 'scale(0.6)' }, { opacity: 1, transform: 'none' }],
    { duration: 500, delay: T.writeAt, easing: 'ease-out', fill: 'both' });
  // Chacun touche le tas après ceux qui le portent : sinon un sticker attendrait en l'air.
  let landed = 0;
  addStickers(rain, pile(T.count, W, H)).forEach((item, i) => {
    const fallFor = fallTime(item, H);
    landed = Math.max(fallFor + T.rainFor * (i / T.count) ** 0.85 + rand(0, 50), landed + 12);
    fall(item, landed - fallFor, fallFor, T, H);
  });
  at(T.writeAt, () => { setName(hello, nameNow()); write(hello, T); });
  at(T.leaveAt + 200, () => leave(hello, 400));
  return T;
}

/**
 * Joue l'animation d'arrivée dans une couche posée sur `root`, puis la retire.
 * @param {HTMLElement} root parent de la couche (document.body)
 * @param {{ name?: Promise<string | null>, known?: string | null, mode?: 'full' | 'short' }} options
 *   name : surnom lu en base (peut arriver tard ou jamais) ; known : surnom gardé de la dernière visite,
 *   montré tout de suite et remplacé par `name` s'il arrive avant l'écriture ; mode : version.
 * @returns {Promise<void>} résolue quand l'animation est finie ou passée, et la couche retirée du DOM
 */
export function playIntro(root, { name, known = null, mode = 'full' } = {}) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clean = (n) => (typeof n === 'string' && n.trim() ? n.trim() : null);
  let label = clean(known);
  if (name) Promise.resolve(name).then((n) => { label = clean(n); }, () => {}); // en cas d'échec, on garde known

  const layer = document.createElement('div');
  layer.className = 'intro';
  layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = `<span class="intro__glow"></span><div class="intro__rain"></div>
    <div class="intro__hello"><p class="intro__name"><span class="intro__ink"></span><span class="intro__track"><span class="intro__pen sticker">${PENCIL}</span></span><span class="intro__heart sticker">${HEART}</span></p></div>`;
  root.append(layer);

  return new Promise((resolve) => {
    const timers = [];
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    let done = false;
    const finish = (fade) => {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      layer.removeEventListener('click', skip);
      document.removeEventListener('keydown', onKey);
      const out = layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: fade, easing: 'ease-in', fill: 'forwards' });
      // Onglet en arrière-plan : la chronologie des animations peut s'arrêter, le minuteur garantit la fin.
      Promise.race([out.finished, new Promise((r) => { setTimeout(r, fade + 400); })])
        .catch(() => {})
        .then(() => { layer.remove(); resolve(); });
    };
    const skip = () => finish(SKIP_FADE);
    const onKey = (e) => {
      if (!['Escape', 'Enter', ' '].includes(e.key)) return;
      e.preventDefault();
      skip();
    };
    // click et non pointerdown : le toucher reste sur la couche et ne retombe pas sur une case dessous.
    layer.addEventListener('click', skip);
    document.addEventListener('keydown', onKey);
    const T = choreograph(layer, mode === 'short' ? 'short' : 'full', calm, () => label ?? FALLBACK, at);
    at(T.fadeAt, () => finish(T.end - T.fadeAt));
  });
}
