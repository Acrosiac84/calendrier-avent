// Mécanique « coloriage » : choisir un crayon, toucher une zone du dessin, la couleur s'étale depuis le doigt.
// Quand tout est colorié, le dessin se dandine dans les étincelles. Contrat : play(stage, theme) résout scène vidée.
import { MASCOTS } from '../stickers.js';

const INK = '#4a2f2b';
const BLUSH = '#ff9cb4';
const W = 300;
const H = 270;
const SPREAD_MS = 600;
const AUTO_STEP_MS = 130; // « Colorier pour moi » : une zone toutes les 130 ms
// Crayons : la couleur du jour d'abord, puis les pastels du calendrier (accents des palettes de themes.js).
const PASTELS = [['#a3d392', 'vert'], ['#ffd36a', 'jaune'], ['#94c6ef', 'bleu'], ['#c3a9ee', 'violet'], ['#f4bb85', 'orange'], ['#ff9eb9', 'rose']];
const CRAYON_COUNT = 5;
// La mascotte (viewBox 100) est posée en (86, 91), 128 px de côté ; ses pieds touchent la colline.
const MX = 86;
const MY = 91;
const MS = 128;
const HAT_Y = { sapin: 26, ours: 27, onigiri: 21 }; // hauteur du bord du bonnet, en unités de la mascotte
const MASCOT_CRAYON = { sapin: 'vert', ours: 'orange', onigiri: 'vert' }; // pour « Colorier pour moi »

const CSS = `
.coloriage { display: grid; justify-items: center; gap: 12px; padding: 12px 16px; touch-action: none; }
.coloriage__hint { margin: 0; font-family: var(--font-title); font-size: 1.6rem; line-height: 1.2; text-align: center; animation: coloriage-hop 1.4s ease-in-out infinite; }
.coloriage__hint small { display: block; font-family: var(--font-body); font-weight: 700; font-size: 0.95rem; }
.coloriage.is-done .coloriage__hint { animation: none; }
.coloriage .coloriage__paper {
  width: min(344px, calc(100vw - 40px), calc((100dvh - 260px) * 1.11));
  padding: 8px; background: #fff; border-radius: 22px; transform-origin: 50% 90%;
}
.coloriage__art { width: 100%; height: auto; overflow: hidden; border-radius: 14px; cursor: pointer; touch-action: none; -webkit-user-select: none; user-select: none; }
.coloriage .col-sil * { fill: #fff; stroke: #fff; }
.coloriage .col-base svg [fill]:not([stroke="none"]):not([fill="${INK}"]) { fill: #fff; }
.coloriage .col-paint { mix-blend-mode: multiply; } /* crayon sur papier : le blanc prend la couleur, les traits restent */
.coloriage .col-paint, .coloriage .col-deco, .coloriage .col-fx { pointer-events: none; }
.coloriage .col-spark { fill: #fff; stroke-width: 2.2; }
.coloriage__sparkles { position: absolute; inset: 0; pointer-events: none; }
.coloriage__sparkles span { position: absolute; width: 30px; height: 30px; opacity: 0; }
.coloriage__sparkles path { fill: var(--c); }
.coloriage__crayons { display: flex; justify-content: center; gap: 6px; }
.coloriage__crayon {
  width: 52px; height: 78px; padding: 0; border: 0; background: none; cursor: pointer;
  transform: translateY(6px); transition: transform 220ms var(--ease-pop); touch-action: manipulation;
  -webkit-user-select: none; user-select: none;
}
.coloriage__crayon[aria-pressed="true"] { transform: translateY(-8px) rotate(-6deg); }
.coloriage__crayon svg { width: 100%; height: 100%; overflow: visible; }
.coloriage__crayon .col-c { fill: var(--c); }
.coloriage__crayon:focus-visible { outline: 3px dashed var(--ink); outline-offset: 2px; border-radius: 12px; }
.coloriage__crayon:disabled { cursor: default; }
@keyframes coloriage-hop { 50% { transform: translateY(-5px); } }
`;

const svg = (cls, viewBox, body) =>
  `<svg class="${cls}" viewBox="${viewBox}" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;

const blush = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="3" fill="${BLUSH}" stroke="none" opacity=".85"/>`;
const snowflake = (x, y, s) => `<path d="M${x} ${y - s}v${2 * s}M${x - 0.87 * s} ${y - s / 2}l${1.73 * s} ${s}M${x - 0.87 * s} ${y + s / 2}l${1.73 * s} ${-s}"/>`;
const SPARKLE = 'M12 1Q12 12 23 12Q12 12 12 23Q12 12 1 12Q12 12 12 1Z';

const starPath = (cx, cy, R, r) => `M${Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 5;
  const d = i % 2 ? r : R;
  return `${(cx + d * Math.cos(a)).toFixed(1)} ${(cy + d * Math.sin(a)).toFixed(1)}`;
}).join('L')}Z`;

/** Les six zones, de la plus basse à la plus haute. `shape` : formes (blanches au départ) ; `details` : traits imprimés par-dessus. */
function zonesFor(mascot) {
  const by = MY + (MS / 100) * (HAT_Y[mascot] ?? 24); // bord du bonnet
  const cx = W / 2;
  return [
    { id: 'colline', crayon: 'bleu', at: [60, 236],
      shape: `<path d="M-12 214Q72 176 150 200T312 192V282H-12Z"/>`,
      details: `<path d="M26 240q5-4 10 0t10 0M110 254q4-3 8 0t8 0M204 246q5-4 10 0t10 0" stroke-width="2.4"/>` },
    { id: 'lune', crayon: 'jaune', at: [58, 58],
      shape: `<circle cx="58" cy="58" r="30"/>`,
      details: `<path d="M43 56q5 4 10 0M63 56q5 4 10 0"/>${blush(44, 66)}${blush(72, 66)}<path d="M54 69q4 3 8 0" stroke-width="2.4"/>
        <circle cx="70" cy="40" r="4" stroke-width="2.4"/><circle cx="45" cy="42" r="2.4" stroke-width="2.2"/>` },
    { id: 'etoile', crayon: 'jaune', at: [242, 58],
      shape: `<path d="${starPath(242, 58, 33, 16)}"/>`,
      details: `<ellipse cx="235" cy="58" rx="2.4" ry="3" fill="${INK}" stroke="none"/><ellipse cx="249" cy="58" rx="2.4" ry="3" fill="${INK}" stroke="none"/>
        <path d="M238 64q4 3.5 8 0" stroke-width="2.4"/>` },
    { id: 'mascotte', crayon: MASCOT_CRAYON[mascot], at: [cx, MY + MS * 0.62],
      shape: (MASCOTS[mascot] ?? MASCOTS.ours).replace('<svg ', `<svg x="${MX}" y="${MY}" width="${MS}" height="${MS}" overflow="visible" `) },
    { id: 'bonnet', at: [cx - 4, by - 14],
      shape: `<path d="M${cx - 19} ${by - 2}Q${cx - 16} ${by - 36} ${cx + 8} ${by - 44}Q${cx + 22} ${by - 36} ${cx + 19} ${by - 2}Z"/>
        <rect x="${cx - 24}" y="${by - 8}" width="48" height="16" rx="8"/><circle cx="${cx + 9}" cy="${by - 49}" r="9"/>`,
      details: `<path d="M${cx - 14} ${by - 3}v6M${cx - 7} ${by - 3}v6M${cx} ${by - 3}v6M${cx + 7} ${by - 3}v6M${cx + 14} ${by - 3}v6" stroke-width="2.2"/>` },
    { id: 'cadeau', crayon: 'violet', at: [244, 198],
      shape: `<path d="M244 166C238 152 222 150 225 161C227 168 238 168 244 166ZM244 166C250 152 266 150 263 161C261 168 250 168 244 166Z"/>
        <rect x="216" y="170" width="56" height="14" rx="5"/><rect x="220" y="184" width="48" height="30" rx="5"/>`,
      details: `<path d="M240 170v44M248 170v44" stroke-width="2.4"/><circle cx="244" cy="166" r="4" stroke-width="2.6"/>` },
  ];
}

const DECO = `<g class="col-deco" stroke-width="2">${snowflake(122, 34, 6)}${snowflake(180, 22, 5)}${snowflake(22, 128, 5)}${snowflake(282, 124, 5)}${snowflake(196, 98, 4)}
  <circle cx="100" cy="88" r="1.6" fill="${INK}" stroke="none"/><circle cx="284" cy="162" r="1.6" fill="${INK}" stroke="none"/><circle cx="14" cy="186" r="1.6" fill="${INK}" stroke="none"/></g>`;

// Crayon de couleur vertical, mine en haut ; sa couleur vient de --c (posée sur le bouton).
const PENCIL = svg('', '0 0 40 78', `
  <path d="M11 27L20 5L29 27Z" fill="#f6dcc0"/>
  <path class="col-c" d="M16.2 14.4L20 5L23.8 14.4Z" stroke-width="2.6"/>
  <rect class="col-c" x="11" y="26" width="18" height="48" rx="4"/>
  <path d="M16 32v34" stroke="#fff" stroke-width="3.5" opacity=".55"/>
  <path d="M11 62h18" stroke-width="2.4"/>`);

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fwd = { fill: 'forwards' };

/** Crayons du jour : l'accent du jour (variable CSS, recolorée par la palette) puis 4 pastels différents. */
function crayonsFor(palette) {
  const accent = palette.accent.toLowerCase();
  const name = PASTELS.find(([hex]) => hex === accent)?.[1] ?? 'du jour';
  const others = PASTELS.filter(([hex]) => hex !== accent).slice(0, CRAYON_COUNT - 1).map(([color, n]) => ({ color, name: n }));
  return [{ color: 'var(--accent)', name }, ...others];
}

export function play(stage, theme) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const zones = zonesFor(theme.mascot);
  const crayons = crayonsFor(theme.palette);
  stage.innerHTML = `<style>${CSS}</style>
    <div class="coloriage">
      <p class="coloriage__hint">Colorie le dessin !<small aria-live="polite">choisis un crayon, puis touche une zone</small></p>
      <div class="coloriage__paper card card--washi">
        ${svg('coloriage__art', `0 0 ${W} ${H}`, `
          <defs>
            <pattern id="col-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M1 0v7" stroke="#fff" stroke-width="2" opacity=".4"/></pattern>
            ${zones.map((z, i) => `<mask id="col-m${i}" maskUnits="userSpaceOnUse" x="-20" y="-20" width="${W + 40}" height="${H + 40}"><g class="col-sil">${z.shape}</g></mask>`).join('')}
          </defs>
          ${zones.map((z, i) => `<g class="col-zone" data-zone="${z.id}"><g class="col-base" fill="#fff">${z.shape}<g fill="none">${z.details ?? ''}</g></g><g class="col-paint" mask="url(#col-m${i})"></g></g>`).join('')}
          ${DECO}<g class="col-fx"></g>`)}
        <div class="coloriage__sparkles" aria-hidden="true"></div>
      </div>
      <div class="coloriage__crayons" role="group" aria-label="Crayons">
        ${crayons.map((c, i) => `<button type="button" class="coloriage__crayon" data-i="${i}" aria-pressed="${i === 0}" aria-label="Crayon ${c.name}" style="--c: ${c.color}">${PENCIL}</button>`).join('')}
      </div>
      <button type="button" class="btn coloriage__auto">Colorier pour moi</button>
    </div>`;
  const root = stage.querySelector('.coloriage');
  const [hint, paper, art, fx, sparkles, tray, autoBtn] = ['.coloriage__hint', '.coloriage__paper', '.coloriage__art', '.col-fx',
    '.coloriage__sparkles', '.coloriage__crayons', '.coloriage__auto'].map((s) => root.querySelector(s));
  const pencils = [...tray.children];
  zones.forEach((z) => { z.el = root.querySelector(`[data-zone="${z.id}"]`); });

  if (!calm) {
    paper.animate([{ transform: 'translateY(-50px) scale(0.9)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 500, easing: 'cubic-bezier(.34,1.56,.64,1)' });
    tray.animate([{ transform: 'translateY(40px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 460, delay: 160, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'backwards' });
  }
  autoBtn.focus({ preventScroll: true }); // l'alternative d'abord : un seul arrêt au clavier ou à VoiceOver

  return new Promise((resolve) => {
    let current = 0;
    let finishing = false;
    let auto = false;
    const painted = new Set();

    function select(i) {
      current = i;
      pencils.forEach((p, j) => p.setAttribute('aria-pressed', String(j === i)));
    }

    // Un disque de couleur, masqué par la silhouette de la zone, grandit depuis (x, y) ; un nouveau coup recouvre l'ancien.
    function paint(zone, crayon, x, y) {
      const layer = zone.querySelector('.col-paint');
      const b = zone.querySelector('.col-base').getBBox();
      const far = b.width ? Math.max(...[[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]]
        .map(([px, py]) => Math.hypot(px - x, py - y))) : W + H;
      layer.insertAdjacentHTML('beforeend', `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><g stroke="none"><circle r="${(far + 6).toFixed(1)}"/><circle r="${(far + 6).toFixed(1)}" fill="url(#col-hatch)"/></g></g>`);
      const wrap = layer.lastElementChild;
      const blob = wrap.firstElementChild;
      blob.firstElementChild.style.fill = crayon.color;
      zone.dataset.color = crayon.name;
      painted.add(zone);
      const left = zones.length - painted.size;
      if (left) hint.querySelector('small').textContent = `encore ${left} zone${left > 1 ? 's' : ''} à colorier`;
      const anim = calm
        ? blob.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 })
        : blob.animate([{ transform: 'scale(0.02)' }, { transform: 'scale(1)' }], { duration: SPREAD_MS, easing: 'cubic-bezier(.3,.65,.4,1)' });
      if (!calm) glint(x, y);
      return anim.finished.then(() => {
        while (wrap.isConnected && layer.firstElementChild !== wrap) layer.firstElementChild.remove();
      }, () => {});
    }

    // Petite étincelle sous le doigt.
    function glint(x, y) {
      fx.insertAdjacentHTML('beforeend', `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><path class="col-spark" d="M0 -10Q0 0 10 0Q0 0 0 10Q0 0 -10 0Q0 0 0 -10Z"/></g>`);
      const g = fx.lastElementChild;
      g.firstElementChild.animate([{ transform: 'scale(0)', opacity: 1 }, { transform: 'scale(1.3) rotate(60deg)', opacity: 1, offset: 0.5 }, { transform: 'scale(0.6) rotate(120deg)', opacity: 0 }],
        { duration: 420, easing: 'ease-out' }).finished.then(() => g.remove(), () => g.remove());
    }

    function check(spread) {
      if (finishing || painted.size < zones.length) return;
      finishing = true;
      finish(spread);
    }

    async function finish(spread) {
      try {
        root.classList.add('is-done');
        [...pencils, autoBtn].forEach((b) => { b.disabled = true; });
        await spread;
        hint.innerHTML = 'Trop joli !<small>un vrai petit chef-d’œuvre</small>';
        if (calm) {
          await hint.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 }).finished;
          await wait(700);
        } else {
          hint.animate([{ transform: 'scale(0.5) rotate(-5deg)', opacity: 0 }, { transform: 'scale(1) rotate(-2deg)', opacity: 1 }],
            { ...fwd, duration: 420, easing: 'cubic-bezier(.34,1.56,.64,1)' });
          celebrate();
          await paper.animate([
            { transform: 'none' }, { transform: 'rotate(-2.5deg) scale(1.02)', offset: 0.2 }, { transform: 'rotate(2.5deg) scale(1.02)', offset: 0.45 },
            { transform: 'rotate(-1.5deg) scale(1.01)', offset: 0.7 }, { transform: 'rotate(1deg)', offset: 0.85 }, { transform: 'none' },
          ], { duration: 720, easing: 'ease-in-out' }).finished;
          await wait(450);
        }
        await root.animate([{ opacity: 1 }, { opacity: 0 }], { ...fwd, duration: calm ? 160 : 260 }).finished;
      } catch {
        // une animation interrompue ne doit pas bloquer la surprise
      } finally {
        stage.replaceChildren();
        resolve();
      }
    }

    // Étincelles tout autour de la feuille, aux couleurs des crayons.
    function celebrate() {
      const spots = [[-4, 10], [104, 8], [-5, 48], [105, 44], [-3, 90], [103, 88], [24, 103], [52, 106], [80, 103], [92, -3], [6, -3]];
      spots.forEach(([x, y], i) => {
        const s = document.createElement('span');
        s.style.left = `${x}%`;
        s.style.top = `${y}%`;
        s.style.setProperty('--c', crayons[i % crayons.length].color);
        s.innerHTML = svg('', '0 0 24 24', `<path d="${SPARKLE}" stroke-width="2"/>`);
        sparkles.append(s);
        const at = 'translate(-50%, -50%)';
        s.animate([
          { transform: `${at} scale(0)`, opacity: 1 },
          { transform: `${at} scale(1.15) rotate(70deg)`, opacity: 1, offset: 0.45 },
          { transform: `${at} scale(0) rotate(140deg)`, opacity: 0 },
        ], { duration: 820, delay: i * 55, easing: 'ease-out' });
      });
    }

    async function colourForMe() {
      if (finishing || auto) return;
      auto = true;
      autoBtn.disabled = true;
      const crayonFor = (z) => crayons.find((c) => c.name === z.crayon) ?? crayons[0];
      let last = Promise.resolve();
      for (const [i, z] of zones.filter((zone) => !painted.has(zone.el)).entries()) {
        if (i) await wait(calm ? 70 : AUTO_STEP_MS);
        if (finishing) return;
        last = paint(z.el, crayonFor(z), ...z.at);
      }
      check(last);
    }

    tray.addEventListener('click', (e) => {
      const pencil = e.target.closest('.coloriage__crayon');
      if (pencil && !finishing) select(Number(pencil.dataset.i));
    });
    art.addEventListener('pointerdown', (e) => {
      const zone = e.target.closest?.('[data-zone]');
      if (!zone || finishing) return;
      e.preventDefault();
      const box = art.getBoundingClientRect();
      check(paint(zone, crayons[current], ((e.clientX - box.left) * W) / box.width, ((e.clientY - box.top) * H) / box.height));
    });
    autoBtn.addEventListener('click', colourForMe); // toucher ou Entrée/Espace
  });
}
