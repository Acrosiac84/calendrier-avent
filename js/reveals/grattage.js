// Mécanique « grattage » : un ticket à gratter, la pellicule argentée part sous le doigt et dévoile la mascotte.
// Contrat des mécaniques : play(stage, theme) résout quand l'animation est finie et la scène vidée.
import { MASCOTS } from '../stickers.js';

const INK = '#4a2f2b';
const BRUSH = 22; // rayon du doigt qui gratte, en px CSS
const SWEEP_BRUSH = 44; // rayon du grattage automatique de « Tout gratter »
const SWEEP_MS = 620;
const DONE_RATIO = 0.55; // part grattée qui suffit : le reste s'efface tout seul
const CHECK_MS = 160; // on mesure la pellicule au plus une fois par intervalle, et au lever du doigt
const PROBE = 32; // la pellicule est réduite à 32 × 32 points pour la mesurer
const FONT = '24px "Mochiy Pop One", "M PLUS Rounded 1c", ui-rounded, "Hiragino Maru Gothic ProN", sans-serif'; // = --font-title
const SPARKLES = 9;
const FOIL_W = 246; // intérieur de la zone à gratter (252 × 256 moins la bordure) : fixé ici, jamais mesuré,
const FOIL_H = 250; // car au moment de play() la feuille de style injectée peut ne pas être encore appliquée

// Repères (px) : ticket 300 × 400, zone à gratter 252 × 256 posée en (24, 100), bordure 3 px comprise.
const CSS = `
.grat { display: grid; justify-items: center; gap: 12px; padding: 16px; touch-action: none; }
.grat__ticket { position: relative; width: 300px; height: 400px; }
.grat__art { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.grat .t-paper { fill: var(--surface); }
.grat .t-band { fill: var(--accent); }
.grat .t-dot { fill: var(--soft); stroke: none; }
.grat .t-title { font-family: var(--font-title); font-size: 18px; fill: var(--ink); stroke: none; }
.grat .t-small { font-family: var(--font-body); font-weight: 800; font-size: 13px; letter-spacing: 0.04em; fill: var(--ink); stroke: none; }
.grat__zone {
  position: absolute; left: 24px; top: 100px; width: ${FOIL_W + 6}px; height: ${FOIL_H + 6}px; overflow: hidden;
  border: 3px solid ${INK}; border-radius: 18px;
  background: radial-gradient(circle at 50% 40%, #fff 0 28%, transparent 72%), var(--soft);
}
.grat__prize { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 6px; padding: 12px; text-align: center; }
.grat__mascot { width: 128px; height: 128px; }
.grat__prize p { margin: 0; font-family: var(--font-title); font-size: 1.2rem; line-height: 1.2; color: var(--ink); }
.grat__foil {
  position: absolute; left: 0; top: 0; width: ${FOIL_W}px; height: ${FOIL_H}px; cursor: crosshair; touch-action: none;
  -webkit-user-select: none; user-select: none; -webkit-touch-callout: none;
}
.grat__coin { position: absolute; right: -16px; bottom: 26px; width: 64px; height: 64px; pointer-events: none; transform-origin: 30% 85%; animation: grat-rub 1.9s ease-in-out 0.6s infinite; transition: opacity 200ms ease-out; }
.grat.is-scratching .grat__coin, .grat--done .grat__coin { opacity: 0; animation: none; }
.grat__sparkles { position: absolute; left: 150px; top: 200px; pointer-events: none; }
.grat__sparkles svg { position: absolute; left: -17px; top: -17px; width: 34px; height: 34px; overflow: visible; opacity: 0; }
.grat__hint { margin: 0; font-family: var(--font-title); font-size: 1.45rem; line-height: 1.2; text-align: center; animation: grat-hop 1.4s ease-in-out infinite; }
@keyframes grat-rub { 0%, 50%, 100% { transform: none; } 20% { transform: translate(-12px, -5px) rotate(-16deg); } 35% { transform: translate(-4px, 4px) rotate(-4deg); } }
@keyframes grat-hop { 50% { transform: translateY(-5px); } }
`;

const svg = (cls, viewBox, body) =>
  `<svg class="${cls}" viewBox="${viewBox}" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;

// Contour du ticket : coins arrondis et deux encoches rondes à hauteur des pointillés (y = 86).
const OUTLINE = 'M26 4H274A22 22 0 0 1 296 26V72A14 14 0 0 0 296 100V374A22 22 0 0 1 274 396H26A22 22 0 0 1 4 374V100A14 14 0 0 0 4 72V26A22 22 0 0 1 26 4Z';
const heart = (x, y, s, fill) =>
  `<path d="M${x} ${y + 5}c-4-2.6-6-5-6-7.4a3.2 3.2 0 0 1 6-1.6a3.2 3.2 0 0 1 6 1.6c0 2.4-2 4.8-6 7.4z" transform="translate(${x * (1 - s)} ${y * (1 - s)}) scale(${s})" fill="${fill}" stroke-width="${2.4 / s}"/>`;
const TICKET = svg('grat__art', '0 0 300 400', `
  <path d="${OUTLINE}" transform="translate(0 6)" fill="${INK}" stroke="none" opacity=".14"/>
  <path d="${OUTLINE}" stroke="#fff" stroke-width="12"/>
  <path class="t-paper" d="${OUTLINE}"/>
  ${[[30, 26], [272, 30], [44, 62], [258, 66], [150, 380], [48, 382], [252, 380]].map(([x, y]) => `<circle class="t-dot" cx="${x}" cy="${y}" r="5"/>`).join('')}
  <rect class="t-band" x="50" y="22" width="200" height="44" rx="22"/>
  <path d="M66 32h22" stroke="#fff" stroke-width="5" opacity=".75"/>
  <text class="t-title" x="150" y="52" text-anchor="middle">Ticket bonheur</text>
  ${heart(32, 44, 1.3, '#ff9cb4')}${heart(268, 44, 1.3, '#ffd66b')}
  <path d="M30 86H270" stroke-width="3" stroke-dasharray="1 9"/>
  <text class="t-small" x="150" y="382" text-anchor="middle">100&nbsp;% GAGNANT</text>`);

// La pièce qui gratte, en décor : elle frotte le coin du ticket pour montrer le geste.
const COIN = svg('grat__coin', '0 0 64 64', `
  <circle cx="32" cy="32" r="27" fill="#ffd66b"/>
  <circle cx="32" cy="32" r="19" stroke-width="2.4" stroke-dasharray="1 6"/>
  ${heart(32, 31, 1.6, '#ff9cb4')}
  <path d="M15 24q4-8 12-10" stroke="#fff" stroke-width="4"/>`);

const SPARKLE = (fill) => svg('', '-15 -15 30 30', `<path d="M0-14Q3-3 14 0Q3 3 0 14Q-3 3-14 0Q-3-3 0-14Z" fill="${fill}" stroke-width="2.4"/>`);

// Motifs de la pellicule, centrés sur (0, 0).
const FOIL_STAR = 'M0-7Q0 0 7 0Q0 0 0 7Q0 0-7 0Q0 0 0-7Z';
const FOIL_HEART = 'M0 5C-4 2.4-6 0-6-2.4A3.2 3.2 0 0 1 0-4A3.2 3.2 0 0 1 6-2.4C6 0 4 2.4 0 5Z';

/** Pellicule argentée teintée de la couleur du jour, semée d'étoiles et de cœurs, « Gratte-moi ! » au milieu. */
function drawFoil(ctx, w, h, palette) {
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  const silver = ctx.createLinearGradient(0, 0, w, h);
  [[0, '#f3f4f8'], [0.3, '#cdd1db'], [0.48, '#f1f2f6'], [0.62, '#c3c8d3'], [1, '#e6e8ee']].forEach(([o, c]) => silver.addColorStop(o, c));
  ctx.fillStyle = silver;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = palette.accent;
  ctx.fillRect(0, 0, w, h);
  const star = new Path2D(FOIL_STAR);
  const heartPath = new Path2D(FOIL_HEART);
  ctx.strokeStyle = '#9aa1b1';
  ctx.lineWidth = 1.2;
  for (let row = 0, y = 16; y < h; row++, y += 31) {
    if (Math.abs(y - h / 2) < 26) continue; // place pour le texte
    for (let x = row % 2 ? 36 : 14, i = row; x < w; x += 44, i++) {
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = i % 2 ? '#fff' : palette.accent;
      ctx.fill(i % 2 ? star : heartPath);
      ctx.globalAlpha = 0.5;
      ctx.stroke(i % 2 ? star : heartPath);
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
  ctx.font = FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#fff';
  ctx.strokeText('Gratte-moi !', w / 2, h / 2 + 2);
  ctx.fillStyle = palette.ink;
  ctx.fillText('Gratte-moi !', w / 2, h / 2 + 2);
  ctx.restore();
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fwd = { fill: 'forwards' };

export async function play(stage, theme) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  stage.innerHTML = `<style>${CSS}</style>
    <div class="grat">
      <div class="grat__ticket">
        ${TICKET}
        <div class="grat__zone">
          <div class="grat__prize" aria-hidden="true">
            <div class="grat__mascot sticker">${MASCOTS[theme.mascot] ?? MASCOTS.ours}</div>
            <p>Une surprise t’attend</p>
          </div>
          <canvas class="grat__foil" aria-hidden="true"></canvas>
        </div>
        ${COIN}
        <div class="grat__sparkles" aria-hidden="true">${Array.from({ length: SPARKLES }, (_, i) => SPARKLE(['#ffd66b', '#ff9cb4', '#fff'][i % 3])).join('')}</div>
      </div>
      <p class="grat__hint" aria-hidden="true">Gratte avec ton doigt !</p>
      <button type="button" class="btn btn--soft grat__all">Tout gratter</button>
    </div>`;
  const root = stage.querySelector('.grat');
  const [ticket, canvas, mascot, hint, all] = ['.grat__ticket', '.grat__foil', '.grat__mascot', '.grat__hint', '.grat__all']
    .map((s) => root.querySelector(s));

  // Pellicule à la résolution de l'écran (nette sur iPhone).
  const w = FOIL_W;
  const h = FOIL_H;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  drawFoil(ctx, w, h, theme.palette);
  let touched = false;
  // Sur sa page la police est déjà là ; sinon on redessine dès qu'elle arrive, tant qu'elle n'a pas gratté
  // (page à peine ouverte : la police n'est déclarée qu'une fois la feuille Google chargée, d'où l'événement load).
  const loadFont = () => document.fonts?.load(FONT).then(() => { if (!touched) drawFoil(ctx, w, h, theme.palette); }, () => {});
  loadFont();
  if (document.readyState !== 'complete') addEventListener('load', loadFont, { once: true });
  ctx.globalCompositeOperation = 'destination-out';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const probe = document.createElement('canvas');
  probe.width = probe.height = PROBE;
  const pctx = probe.getContext('2d', { willReadFrequently: true });
  /** Part de pellicule déjà grattée, mesurée sur une copie réduite (32 × 32 lectures d'alpha). */
  function scratched() {
    pctx.clearRect(0, 0, PROBE, PROBE);
    pctx.drawImage(canvas, 0, 0, PROBE, PROBE);
    const { data } = pctx.getImageData(0, 0, PROBE, PROBE);
    let alpha = 0;
    for (let i = 3; i < data.length; i += 4) alpha += data[i];
    return 1 - alpha / (PROBE * PROBE * 255);
  }

  function scrape(a, b, radius) {
    ctx.lineWidth = radius * 2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  if (!calm) ticket.animate([{ transform: 'translateY(-60px) scale(0.85)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.34,1.56,.64,1)' });
  all.focus({ preventScroll: true });

  return new Promise((resolve) => {
    let done = false;
    let sweeping = false;
    let pointer = null; // { id, rect, last } du doigt qui gratte
    let checkedAt = 0;

    function sparkle() {
      root.querySelectorAll('.grat__sparkles svg').forEach((el, i) => {
        const angle = (i / SPARKLES) * Math.PI * 2 - Math.PI / 2;
        const dist = 78 + (i % 3) * 22;
        const x = Math.cos(angle) * dist;
        const y = Math.sin(angle) * dist * 0.9;
        el.animate([
          { transform: 'translate(0, 0) scale(0.2) rotate(0deg)', opacity: 0 },
          { transform: `translate(${x * 0.7}px, ${y * 0.7}px) scale(1.3) rotate(30deg)`, opacity: 1, offset: 0.35 },
          { transform: `translate(${x * 0.9}px, ${y * 0.9}px) scale(1) rotate(60deg)`, opacity: 1, offset: 0.7 },
          { transform: `translate(${x}px, ${y}px) scale(0.3) rotate(90deg)`, opacity: 0 },
        ], { ...fwd, duration: 900, delay: (i % 3) * 90, easing: 'cubic-bezier(.2,.8,.4,1)' });
      });
    }

    // Le reste de la pellicule s'efface, la mascotte saute de joie, puis la scène se vide.
    async function finish() {
      if (done) return;
      done = true;
      pointer = null;
      root.classList.add('grat--done');
      all.disabled = true;
      try {
        [hint, all].forEach((el) => el.animate([{ opacity: 1 }, { opacity: 0 }], { ...fwd, duration: 200 }));
        await canvas.animate([{ opacity: 1 }, { opacity: 0 }], { ...fwd, duration: calm ? 220 : 380, easing: 'ease-out' }).finished;
        if (calm) {
          await wait(900);
        } else {
          sparkle();
          await mascot.animate([
            { transform: 'none' }, { transform: 'translateY(-18px) scale(1.1, 0.94)', offset: 0.35 },
            { transform: 'translateY(0) scale(1.06, 0.92)', offset: 0.65 }, { transform: 'none' },
          ], { duration: 620, easing: 'ease-out' }).finished;
          await wait(750);
        }
        await root.animate([{ opacity: 1 }, { opacity: 0 }], { ...fwd, duration: calm ? 160 : 260 }).finished;
      } finally {
        stage.replaceChildren(); // même si une animation a échoué : la surprise ne reste jamais cachée
        resolve();
      }
    }

    function check() {
      if (!done && scratched() >= DONE_RATIO) finish();
    }

    // « Tout gratter » : une pièce invisible balaie le ticket en zigzag, puis la fin habituelle.
    function sweep() {
      if (done || sweeping) return;
      sweeping = touched = true;
      root.classList.add('is-scratching');
      if (calm) return finish();
      const pts = [[-20, 30], [w + 20, 60], [-20, 112], [w + 20, 142], [-20, 194], [w + 20, 224], [w / 2, h + 20]].map(([x, y]) => ({ x, y }));
      const lens = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y));
      const total = lens.reduce((a, b) => a + b, 0);
      const at = (d) => {
        let i = 0;
        while (i < lens.length - 1 && d > lens[i]) d -= lens[i++];
        const k = Math.min(d / lens[i], 1);
        return { x: pts[i].x + (pts[i + 1].x - pts[i].x) * k, y: pts[i].y + (pts[i + 1].y - pts[i].y) * k };
      };
      let from = 0;
      const start = performance.now();
      const step = (now) => {
        if (done) return;
        const to = Math.min((now - start) / SWEEP_MS, 1) * total;
        // Découpe fine pour suivre les virages du zigzag.
        for (let d = from; d < to; d += 12) scrape(at(d), at(Math.min(d + 12, to)), SWEEP_BRUSH);
        from = to;
        if (to < total) requestAnimationFrame(step);
        else finish();
      };
      requestAnimationFrame(step);
      setTimeout(finish, SWEEP_MS + 600); // filet si les images s'arrêtent (onglet en arrière-plan)
    }

    // Ramené à l'échelle du canvas : juste aussi pendant l'arrivée du ticket (encore réduit à 85 %).
    const local = (e) => {
      const r = pointer.rect;
      return { x: ((e.clientX - r.left) * w) / r.width, y: ((e.clientY - r.top) * h) / r.height };
    };

    canvas.addEventListener('pointerdown', (e) => {
      if (done || pointer || sweeping) return;
      touched = true;
      pointer = { id: e.pointerId, rect: canvas.getBoundingClientRect() };
      pointer.last = local(e);
      canvas.setPointerCapture?.(e.pointerId);
      root.classList.add('is-scratching');
      scrape(pointer.last, { x: pointer.last.x + 0.1, y: pointer.last.y }, BRUSH);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!pointer || e.pointerId !== pointer.id || done) return;
      const p = local(e);
      scrape(pointer.last, p, BRUSH);
      pointer.last = p;
      if (e.timeStamp - checkedAt > CHECK_MS) {
        checkedAt = e.timeStamp;
        check();
      }
    });
    const lift = (e) => {
      if (!pointer || e.pointerId !== pointer.id) return;
      pointer = null;
      check();
    };
    canvas.addEventListener('pointerup', lift);
    canvas.addEventListener('pointercancel', lift);
    all.addEventListener('click', sweep); // toucher, Entrée ou Espace
  });
}
