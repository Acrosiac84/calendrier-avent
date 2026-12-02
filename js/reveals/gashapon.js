// Mécanique « gashapon » : tourner la manivelle (glisser en rond, ou toucher), une capsule tombe, se dandine et s'ouvre.
// Contrat des mécaniques : play(stage, theme) résout quand l'animation est finie et la scène vidée.
import { MASCOTS } from '../stickers.js';
import { confetti } from './cadeau.js';

const INK = '#4a2f2b';
const BLUSH = '#ff9cb4';
const TURN_DEG = 300; // un tour presque complet au doigt suffit
const TAP_SLOP = 12; // en dessous, c'est un simple toucher (géré par click)
const PILE_COLORS = ['#ff9cb4', '#ffd66b', '#a3d392', '#c3a9ee', '#94c6ef', '#f4bb85'];

// Repères (px) : la machine (220 × 330) est posée à 30 px du bord de la scène (280 × 400).
// Manivelle centrée en (152, 272) dans la machine, sortie en (69, 273), capsule posée au sol en (140, 350) dans la scène.
const CSS = `
.gasha { display: grid; justify-items: center; gap: 14px; padding: 16px; touch-action: none; }
.gasha__scene { position: relative; width: 280px; height: 400px; }
.gasha__machine { position: absolute; left: 30px; top: 0; width: 220px; height: 330px; transform-origin: 50% 100%; animation: gasha-idle 2.8s ease-in-out 0.6s infinite; }
.gasha__machine > svg { width: 100%; height: 100%; overflow: visible; }
.gasha .g-body { fill: var(--accent); }
.gasha .g-collar { fill: color-mix(in srgb, var(--accent) 55%, #fff); }
.gasha .g-glass { fill: color-mix(in srgb, var(--surface) 70%, transparent); stroke: none; }
.gasha .g-dot { fill: var(--surface); stroke: none; opacity: 0.75; }
.gasha .g-joy, .gasha--turned .g-eyes { display: none; }
.gasha--turned .g-joy { display: inline; }
.gasha .g-arrow { animation: gasha-blink 1.6s ease-in-out infinite; }
.gasha__crank {
  position: absolute; left: 114px; top: 234px; z-index: 2; width: 76px; height: 76px; padding: 6px;
  border: 0; border-radius: 50%; background: none; cursor: grab; touch-action: none;
  -webkit-user-select: none; user-select: none;
}
.gasha__crank svg { width: 100%; height: 100%; overflow: visible; animation: gasha-nudge 2.4s ease-in-out 1s infinite; }
.gasha__crank:focus-visible { outline: 3px dashed var(--ink); outline-offset: 2px; }
.gasha.is-turning .gasha__crank { cursor: grabbing; }
.gasha.is-turning .gasha__crank svg, .gasha.is-turning .gasha__machine { animation: none; }
.gasha__mascot { position: absolute; left: 70px; top: 280px; z-index: 3; width: 140px; height: 140px; opacity: 0; }
.gasha__capsule { position: absolute; left: 90px; top: 300px; z-index: 4; width: 100px; height: 100px; opacity: 0; transform-origin: 50% 85%; pointer-events: none; }
.gasha__capsule svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.gasha__top { transform-origin: 50% 54%; }
.gasha__confetti { position: absolute; left: 140px; top: 350px; z-index: 5; pointer-events: none; }
.gasha__confetti span { position: absolute; left: -7px; top: -7px; width: 14px; height: 14px; border: 2px solid ${INK}; }
.gasha__hint, .gasha__yay { margin: 0; font-family: var(--font-title); font-size: 1.6rem; line-height: 1.2; text-align: center; }
.gasha__hint small { display: block; font-family: var(--font-body); font-weight: 700; font-size: 0.95rem; }
.gasha__hint { animation: gasha-hop 1.4s ease-in-out infinite; }
.gasha__yay { position: absolute; left: 0; right: 0; bottom: -60px; z-index: 6; opacity: 0; font-size: 2.1rem; }
@keyframes gasha-idle { 0%, 60%, 100% { transform: none; } 70% { transform: rotate(-2deg); } 80% { transform: rotate(2deg); } 90% { transform: rotate(-1deg); } }
@keyframes gasha-nudge { 0%, 65%, 100% { transform: none; } 78% { transform: rotate(32deg); } 90% { transform: rotate(-6deg); } }
@keyframes gasha-blink { 50% { opacity: 0.45; } }
@keyframes gasha-hop { 50% { transform: translateY(-5px); } }
`;

const svg = (cls, viewBox, body) =>
  `<svg class="${cls}" viewBox="${viewBox}" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;

const eye = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="3.6" ry="4.6" fill="${INK}" stroke="none"/><circle cx="${x + 1.3}" cy="${y - 1.7}" r="1.3" fill="#fff" stroke="none"/>`;
const joy = (x, y) => `<path d="M${x - 5} ${y + 2}q5-6 10 0"/>`;
const blush = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="6" ry="3.6" fill="${BLUSH}" stroke="none" opacity=".85"/>`;

// Petite capsule de la vitrine : moitié haute colorée, moitié basse blanche, un reflet.
const pebble = ([x, y, a], i) => `<g transform="rotate(${a} ${x} ${y})"><circle cx="${x}" cy="${y}" r="17" fill="#fff"/>
  <path d="M${x - 17} ${y}A17 17 0 0 1 ${x + 17} ${y}Z" fill="${PILE_COLORS[i % PILE_COLORS.length]}"/>
  <path d="M${x - 9} ${y - 8}q3-5 9-6" stroke="#fff" stroke-width="2.6"/></g>`;
// Boule pleine aux deux tiers, rangées en quinconce d'une paroi à l'autre (centre 110, 104 ; rayon 88).
const PILE = [[93, 62, 25], [127, 62, -40],
  [42, 89, 30], [76, 89, -15], [110, 89, 50], [144, 89, -30], [178, 89, 10],
  [59, 116, -20], [93, 116, 40], [127, 116, 10], [161, 116, -50],
  [76, 143, 15], [110, 143, -10], [144, 143, 60], [93, 170, -25], [127, 170, 30]].map(pebble).join('');

const MACHINE = svg('gasha__art', '0 0 220 330', `
  <ellipse cx="58" cy="318" rx="20" ry="9" fill="#fff"/><ellipse cx="162" cy="318" rx="20" ry="9" fill="#fff"/>
  <rect class="g-body" x="22" y="204" width="176" height="114" rx="24"/>
  <circle class="g-dot" cx="38" cy="222" r="5"/><circle class="g-dot" cx="182" cy="222" r="5"/><circle class="g-dot" cx="112" cy="304" r="4"/>
  <circle class="g-glass" cx="110" cy="104" r="88"/>
  <g class="g-pile" stroke-width="2.6">${PILE}</g>
  <circle cx="110" cy="104" r="88"/>
  <path d="M49 62A74 74 0 0 1 91 33" stroke="#fff" stroke-width="7" opacity=".9"/>
  <rect class="g-collar" x="12" y="186" width="196" height="26" rx="13"/>
  <path class="g-collar" d="M74 24Q74 4 110 4Q146 4 146 24Z"/>
  <circle cx="110" cy="3" r="6" fill="#ffd66b"/>
  <g class="g-eyes">${eye(94, 228)}${eye(126, 228)}</g>
  <g class="g-joy">${joy(94, 228)}${joy(126, 228)}</g>
  ${blush(81, 238)}${blush(139, 238)}
  <path d="M104 236q3 3 6 0q3 3 6 0" stroke-width="2.4"/>
  <rect x="34" y="246" width="70" height="54" rx="14" fill="${INK}"/>
  <path class="g-collar" d="M40 252h58v20q-29 12-58 0Z" stroke-width="3"/>
  <circle class="g-collar" cx="152" cy="272" r="33"/>
  <g class="g-arrow">
    <path d="M187 252A40 40 0 1 1 112 272" stroke-width="8"/>
    <path d="M105 281L112 271L119 281" stroke-width="8"/>
    <path d="M187 252A40 40 0 1 1 112 272" stroke="#fff" stroke-width="3.5"/>
    <path d="M105 281L112 271L119 281" stroke="#fff" stroke-width="3.5"/>
  </g>`);

// La manivelle : un disque avec sa poignée ; le point rose montre qu'elle tourne.
const CRANK = svg('gasha__crank-art', '0 0 64 64', `
  <circle cx="32" cy="32" r="29" fill="#fff"/>
  <rect class="g-body" x="5" y="24" width="54" height="16" rx="8"/>
  <circle cx="14" cy="32" r="3.2" fill="${BLUSH}" stroke-width="2"/>
  <circle cx="32" cy="32" r="6" fill="#ffd66b" stroke-width="2.6"/>`);

// La grosse capsule qui tombe : deux moitiés séparées pour que le haut puisse s'envoler.
const CAP_TOP = svg('gasha__top', '0 0 100 100', `
  <path d="M8 54A42 42 0 0 1 92 54Z" fill="${BLUSH}"/>
  <path d="M22 38q7-14 22-18" stroke="#fff" stroke-width="5" opacity=".9"/>
  <path d="M64 44c-5-3.2-7.5-6.2-7.5-9.2a4 4 0 0 1 7.5-2a4 4 0 0 1 7.5 2c0 3-2.5 6-7.5 9.2Z" fill="#fff" stroke-width="2.4"/>
  <rect x="5" y="49" width="90" height="10" rx="5" fill="#fff"/>`);
const CAP_BOTTOM = svg('gasha__bottom', '0 0 100 100', `
  <path d="M8 54A42 42 0 0 0 92 54Z" fill="#fffaf7"/>
  <circle cx="34" cy="72" r="4" fill="#ffd3de" stroke="none"/><circle cx="58" cy="82" r="4" fill="#ffd3de" stroke="none"/><circle cx="72" cy="66" r="4" fill="#ffd3de" stroke="none"/>`);

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fwd = { fill: 'forwards' };

export async function play(stage, theme) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  stage.innerHTML = `<style>${CSS}</style>
    <div class="gasha">
      <div class="gasha__scene">
        <div class="gasha__machine">
          ${MACHINE}
          <button type="button" class="gasha__crank" aria-label="Tourner la manivelle">${CRANK}</button>
        </div>
        <div class="gasha__mascot sticker">${MASCOTS[theme.mascot] ?? MASCOTS.ours}</div>
        <div class="gasha__capsule">${CAP_BOTTOM}${CAP_TOP}</div>
        <div class="gasha__confetti" aria-hidden="true"></div>
        <p class="gasha__yay" aria-hidden="true">Surprise !</p>
      </div>
      <p class="gasha__hint" aria-hidden="true">Tourne la manivelle !<small>ou touche la machine</small></p>
    </div>`;
  const root = stage.querySelector('.gasha');
  const [scene, machine, crank, art, pile, arrow, capsule, top, bottom, mascot, hint, yay] = ['.gasha__scene', '.gasha__machine',
    '.gasha__crank', '.gasha__crank-art', '.g-pile', '.g-arrow', '.gasha__capsule', '.gasha__top', '.gasha__bottom',
    '.gasha__mascot', '.gasha__hint', '.gasha__yay'].map((s) => root.querySelector(s));

  if (!calm) scene.animate([{ transform: 'translateY(-60px) scale(0.85)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.34,1.56,.64,1)' });
  crank.focus({ preventScroll: true });

  return new Promise((resolve) => {
    let turned = false;
    let angle = 0; // rotation de la manivelle en degrés, signée (les deux sens marchent)
    let drag = null;

    // Fin du tour (au doigt : on complète le tour), puis la capsule tombe.
    async function turn() {
      if (turned) return;
      turned = true;
      drag = null;
      root.classList.add('is-turning');
      [hint, arrow].forEach((el) => el.animate([{ opacity: 1 }, { opacity: 0 }], { ...fwd, duration: 200 }));
      if (calm) return release();
      const dir = angle < 0 ? -1 : 1;
      const target = dir * 360 * Math.max(1, Math.ceil(Math.abs(angle) / 360));
      const duration = Math.max(180, (Math.abs(target - angle) / 360) * 500);
      pile.animate([{ transform: 'none' }, { transform: 'translate(-3px, 2px)' }, { transform: 'translate(3px, -2px)' }, { transform: 'translate(-2px, 1px)' }, { transform: 'none' }], { duration });
      await art.animate([{ transform: `rotate(${angle}deg)` }, { transform: `rotate(${target}deg)` }], { ...fwd, duration, easing: angle ? 'ease-out' : 'ease-in-out' }).finished;
      return release();
    }

    async function release() {
      root.classList.add('gasha--turned');
      if (calm) {
        await capsule.animate([{ opacity: 0 }, { opacity: 1 }], { ...fwd, duration: 200 }).finished;
        await wait(250);
        top.animate([{ opacity: 1 }, { opacity: 0 }], { ...fwd, duration: 200 });
        machine.animate([{ opacity: 1 }, { opacity: 0.35 }], { ...fwd, duration: 200 });
        mascot.animate([{ opacity: 0, transform: 'translateY(-126px)' }, { opacity: 1, transform: 'translateY(-126px)' }], { ...fwd, duration: 260 });
        await yay.animate([{ opacity: 0 }, { opacity: 1 }], { ...fwd, duration: 260 }).finished;
        await wait(700);
      } else {
        machine.animate([{ transform: 'none' }, { transform: 'scale(1.03, 0.97)', offset: 0.4 }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
        // Elle sort par la trappe, tombe devant la machine et rebondit.
        await capsule.animate([
          { transform: 'translate(-41px, -100px) scale(0.3)', opacity: 0 },
          { transform: 'translate(-41px, -96px) scale(0.4)', opacity: 1, offset: 0.12 },
          { transform: 'translate(0, 0) scale(1)', opacity: 1, offset: 0.55, easing: 'ease-out' },
          { transform: 'translate(0, -22px) scale(1)', opacity: 1, offset: 0.72, easing: 'ease-in' },
          { transform: 'translate(0, 0) scale(1.08, 0.9)', opacity: 1, offset: 0.88 },
          { transform: 'none', opacity: 1 },
        ], { ...fwd, duration: 540, easing: 'ease-in' }).finished;
        await capsule.animate([
          { transform: 'none', opacity: 1 }, { transform: 'rotate(-14deg)', opacity: 1, offset: 0.2 }, { transform: 'rotate(12deg)', opacity: 1, offset: 0.45 },
          { transform: 'rotate(-7deg)', opacity: 1, offset: 0.68 }, { transform: 'scale(1.08, 0.92)', opacity: 1, offset: 0.88 }, { transform: 'none', opacity: 1 },
        ], { ...fwd, duration: 420, easing: 'ease-in-out' }).finished;
        top.animate([
          { transform: 'none', opacity: 1 },
          { transform: 'translate(18px, -96px) rotate(28deg)', opacity: 1, offset: 0.5 },
          { transform: 'translate(80px, -40px) rotate(90deg)', opacity: 0 },
        ], { ...fwd, duration: 620, easing: 'cubic-bezier(.2,.8,.4,1)' });
        bottom.animate([{ transform: 'none' }, { transform: 'scale(1.1, 0.86)', offset: 0.35 }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
        machine.animate([{ opacity: 1 }, { opacity: 0.35 }], { ...fwd, duration: 400 });
        const pop = mascot.animate([
          { transform: 'translateY(0) scale(0.4)', opacity: 0 },
          { transform: 'translateY(-146px) scale(1.12)', opacity: 1, offset: 0.6 },
          { transform: 'translateY(-120px) scale(0.97)', opacity: 1, offset: 0.82 },
          { transform: 'translateY(-126px) scale(1)', opacity: 1 },
        ], { ...fwd, duration: 660, delay: 40, easing: 'ease-out' });
        setTimeout(() => confetti(root.querySelector('.gasha__confetti'), theme.palette), 60);
        yay.animate([{ opacity: 0, transform: 'scale(0.5) rotate(-6deg)' }, { opacity: 1, transform: 'scale(1) rotate(-3deg)' }],
          { ...fwd, duration: 420, delay: 320, easing: 'cubic-bezier(.34,1.56,.64,1)' });
        await pop.finished;
        await wait(650);
      }
      await root.animate([{ opacity: 1 }, { opacity: 0 }], { ...fwd, duration: calm ? 160 : 250 }).finished;
      stage.replaceChildren();
      resolve();
    }

    const angleAt = (e) => Math.atan2(e.clientY - drag.cy, e.clientX - drag.cx);

    crank.addEventListener('pointerdown', (e) => {
      if (turned) return;
      const box = crank.getBoundingClientRect();
      drag = { cx: box.left + box.width / 2, cy: box.top + box.height / 2, x0: e.clientX, y0: e.clientY, moved: 0 };
      drag.last = angleAt(e);
      crank.setPointerCapture(e.pointerId);
      root.classList.add('is-turning');
    });
    crank.addEventListener('pointermove', (e) => {
      if (!drag || turned) return;
      const now = angleAt(e);
      const step = ((now - drag.last + 3 * Math.PI) % (2 * Math.PI)) - Math.PI; // ramené dans ]-π, π]
      drag.last = now;
      drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0));
      angle += (step * 180) / Math.PI;
      art.style.transform = `rotate(${angle}deg)`;
      if (Math.abs(angle) >= TURN_DEG) turn();
    });
    crank.addEventListener('pointerup', () => {
      if (!drag) return;
      const { moved } = drag;
      drag = null;
      if (moved >= TAP_SLOP) turn(); // un petit glisser suffit ; sinon le click qui suit s'en charge
    });
    crank.addEventListener('pointercancel', () => {
      drag = null;
      if (!turned) root.classList.remove('is-turning');
    });
    scene.addEventListener('click', turn); // toucher la manivelle ou la machine ; Entrée/Espace sur le bouton
  });
}
