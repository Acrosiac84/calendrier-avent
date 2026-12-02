// Mécanique « omikuji » : secouer la boîte du temple (glisser d'un côté à l'autre, ou toucher 3 fois),
// une baguette numérotée sort du trou, le papier plié se déplie (大吉), des étincelles, puis la scène se vide.
// Contrat des mécaniques : play(stage, theme) résout quand l'animation est finie et la scène vidée.
import { MASCOTS } from '../stickers.js';

const INK = '#4a2f2b';
const SHAKES = 3; // secousses (allers au doigt ou touchers) avant le tirage
const SWING_PX = 30; // un aller compte dès 30 px dans un sens
const TAP_SLOP = 12; // en dessous, c'est un simple toucher
const STAR_COLORS = ['#ffd66b', '#fff', '#ff9cb4'];
// Où les étincelles se posent, autour du papier (centre de la scène), sans couvrir le texte ni la mascotte du coin.
const STAR_SPOTS = [[0, -170], [140, -145], [165, -20], [162, 70], [0, 158], [-142, 140], [-165, 10], [-140, -145]];
const WOOD = { top: '#fbe5c2', front: '#f6d7a7', right: '#eabf86', left: '#d9a46c', grain: '#c98f5e' };

// Repères (px) : la boîte (220 × 264, dessin 200 × 240 agrandi 1,1×) est posée en (40, 96) dans la scène (300 × 400).
// Le trou est en (110, 44) dans la boîte : la fente de la baguette s'arrête pile sur cette ligne.
const CSS = `
.omi { display: grid; justify-items: center; gap: 8px; padding: 8px 16px; touch-action: none; }
.omi__scene { position: relative; width: 300px; height: 400px; }
.omi__box { position: absolute; left: 40px; top: 96px; width: 220px; height: 264px; cursor: grab; touch-action: none; -webkit-user-select: none; user-select: none; }
.omi.is-busy .omi__box { cursor: grabbing; }
.omi__sway { position: absolute; inset: 0; transform-origin: 50% 90%; animation: omi-sway 2.6s ease-in-out 0.6s infinite; }
.omi.is-busy .omi__sway { animation: none; }
.omi__shaker { position: absolute; inset: 0; transform-origin: 50% 85%; }
.omi__shaker > svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.omi .o-band { fill: var(--accent); }
.omi .o-label { font-family: var(--font-title); font-size: 12px; fill: ${INK}; stroke: none; }
.omi__slot { position: absolute; left: 102px; top: -76px; width: 16px; height: 120px; overflow: hidden; }
.omi__stick { position: absolute; left: 0; bottom: 0; width: 16px; height: 116px; overflow: visible; transform: translateY(100%); }
.omi .o-tip { fill: var(--accent); }
.omi .o-num { font-family: var(--font-title); font-size: 12px; fill: ${INK}; stroke: none; }
.omi__mascot { position: absolute; left: 68px; top: 132px; width: 84px; height: 84px; }
.omi__swish { position: absolute; top: 170px; width: 28px; height: 70px; opacity: 0; pointer-events: none; }
.omi__swish--l { left: 4px; }
.omi__swish--r { right: 4px; transform: scaleX(-1); }
.omi__dots { position: absolute; left: 0; right: 0; top: 374px; display: flex; justify-content: center; gap: 14px; }
.omi__dots span { width: 18px; height: 18px; border: 2.5px solid ${INK}; border-radius: 50%; background: var(--surface); transition: background-color 160ms ease-out; }
.omi__dots span.is-on { background: var(--accent); box-shadow: inset 3px 3px 0 rgb(255 255 255 / 0.6); }
.omi__paper { position: absolute; left: 26px; right: 26px; top: 50%; z-index: 5; transform: translateY(-50%); pointer-events: none; }
.omi__slip {
  position: relative; display: grid; justify-items: center; gap: 6px; padding: 16px 16px 30px;
  border: 2.5px solid ${INK}; border-radius: 14px; color: var(--ink); text-align: center; opacity: 0;
  background: repeating-linear-gradient(to bottom, transparent 0 calc(33.33% - 1.5px), rgb(74 47 43 / 0.09) calc(33.33% - 1.5px) 33.33%) #fffdf6;
  box-shadow: 0 6px 0 color-mix(in srgb, var(--ink) 16%, transparent);
}
.omi__slip::before { content: ''; position: absolute; inset: 6px; border: 2px solid var(--accent); border-radius: 9px; pointer-events: none; }
.omi__slip p { position: relative; margin: 0; }
.omi__no { font-weight: 800; font-size: 0.85rem; letter-spacing: 0.08em; opacity: 0.8; }
.omi__kichi {
  padding: 0 14px 4px; border: 3px solid currentColor; border-radius: 14px; color: #d9455f;
  font-family: var(--font-title); font-size: 3.6rem; line-height: 1.15; letter-spacing: 0.08em;
}
.omi__luck { font-family: var(--font-title); font-size: 1.4rem; line-height: 1.2; white-space: nowrap; }
.omi__flower { width: 150px; height: 20px; }
.omi__msg { font-weight: 800; font-size: 1.1rem; line-height: 1.4; text-wrap: balance; }
.omi__peek { position: absolute; right: -18px; bottom: -26px; width: 58px; height: 58px; transform: rotate(10deg); }
.omi__stars { position: absolute; left: 150px; top: 200px; z-index: 6; pointer-events: none; }
.omi__star { position: absolute; left: -14px; top: -14px; width: 28px; height: 28px; opacity: 0; overflow: visible; }
.omi__hint { max-width: 300px; margin: 0; font-family: var(--font-title); font-size: 1.6rem; line-height: 1.2; text-align: center; text-wrap: balance; animation: omi-hop 1.4s ease-in-out infinite; }
.omi__hint small { display: block; margin-top: 4px; font-family: var(--font-body); font-weight: 700; font-size: 0.95rem; }
@keyframes omi-sway { 0%, 60%, 100% { transform: none; } 70% { transform: rotate(-3deg); } 80% { transform: rotate(3deg); } 90% { transform: rotate(-1.5deg); } }
@keyframes omi-hop { 50% { transform: translateY(-5px); } }
`;

const svg = (cls, viewBox, body) =>
  `<svg class="${cls}" viewBox="${viewBox}" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;

// Boîte hexagonale vue de face : une face avant, deux faces de biais, le dessus aplati percé d'un trou.
const BOX = svg('omi__art', '0 0 200 240', `
  <ellipse cx="100" cy="228" rx="86" ry="9" fill="${INK}" opacity=".12" stroke="none"/>
  <path d="M24 40L62 61V221L24 200Z" fill="${WOOD.left}"/>
  <path d="M176 40L138 61V221L176 200Z" fill="${WOOD.right}"/>
  <path d="M62 61H138V221H62Z" fill="${WOOD.front}"/>
  <path d="M36 104q5 12 0 26M50 140q5 10 0 22M164 100q-5 12 0 26M152 146q-5 10 0 20" stroke="${WOOD.grain}" stroke-width="2.2"/>
  <g class="o-band" stroke-width="3">
    <path d="M24 52L62 73V87L24 66Z"/><path d="M62 73H138V87H62Z"/><path d="M176 52L138 73V87L176 66Z"/>
    <path d="M24 176L62 197V209L24 188Z"/><path d="M62 197H138V209H62Z"/><path d="M176 176L138 197V209L176 188Z"/>
  </g>
  <path d="M24 40L62 19H138L176 40L138 61H62Z" fill="${WOOD.top}"/>
  <path d="M42 36l12-7" stroke="#fff" stroke-width="4" opacity=".9"/>
  <ellipse cx="100" cy="40" rx="11" ry="5" fill="${INK}"/>
  <rect x="72" y="94" width="56" height="22" rx="6" fill="#fffdf6" stroke-width="2.6"/>
  <text class="o-label" x="100" y="110" text-anchor="middle">おみくじ</text>`);

// Comme au temple, le numéro de la baguette et la petite phrase sont tirés au sort à chaque ouverture.
const MAX_STICK = 99;
const LINES = [
  'Aujourd’hui, quelqu’un pense très fort à toi',
  'Quelqu’un rêve de toi sous un plaid tout doux',
  'Un chocolat chaud et un gros câlin t’attendent',
  'Tu es son plus joli cadeau de décembre',
  'Les guirlandes brillent, mais moins que toi',
  'Ce soir, un bisou tout chaud est pour toi',
  'Quelqu’un compte les dodos en pensant à toi',
  'Même en décembre, tu réchauffes son cœur',
];
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// La baguette : bout coloré, numéro écrit de haut en bas ; plus longue que sa fente pour rester « plantée » dans le trou.
const stickArt = (n) => svg('omi__stick', '0 0 16 116', `
  <rect x="2" y="2" width="12" height="140" rx="6" fill="#f3d6a6" stroke-width="2.6"/>
  <path class="o-tip" d="M2 8a6 6 0 0 1 12 0v12H2Z" stroke-width="2.6"/>
  ${[...String(n)].map((d, i) => `<text class="o-num" x="8" y="${36 + i * 12}" text-anchor="middle">${d}</text>`).join('')}`);

// Traits de mouvement de chaque côté de la boîte, allumés à chaque secousse.
const SWISH = (side) => svg(`omi__swish omi__swish--${side}`, '0 0 28 70', `<path d="M20 6q-12 29 0 58M8 18q-6 17 0 34" stroke-width="3"/>`);

const FLOWER = svg('omi__flower', '0 0 150 20', `
  <path d="M8 10h48M94 10h48" stroke-width="2.4" stroke-dasharray="1 7"/>
  ${[[75, 3.5], [81.2, 8], [78.8, 15.3], [71.2, 15.3], [68.8, 8]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.6" fill="#ffc4d6" stroke-width="2"/>`).join('')}
  <circle cx="75" cy="10" r="2.6" fill="#ffd66b" stroke="none"/>`);

const STAR = (fill) => svg('omi__star', '0 0 40 40', `<path d="M20 3Q20 20 37 20Q20 20 20 37Q20 20 3 20Q20 20 20 3Z" fill="${fill}" stroke-width="2.6"/>`);
const STARS = Array.from({ length: STAR_SPOTS.length }, (_, i) => STAR(STAR_COLORS[i % STAR_COLORS.length])).join('');

const fortune = (mascot, n, line) => `<div class="omi__slip">
  <p class="omi__no">n° ${n}</p>
  <p class="omi__kichi" lang="ja">大吉</p>
  <p class="omi__luck">Grande chance&nbsp;!</p>
  ${FLOWER}
  <p class="omi__msg">${line}</p>
  <div class="omi__peek sticker" aria-hidden="true">${mascot}</div>
</div>`;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fwd = { fill: 'forwards' };
const fadeOut = (el, duration = 200) => el.animate([{ opacity: 1 }, { opacity: 0 }], { ...fwd, duration });

// Étincelles en couronne autour du papier ; en mouvement réduit, elles s'allument et s'éteignent sur place.
function sparkle(stars, calm) {
  stars.forEach((star, i) => {
    const [x, y] = STAR_SPOTS[i];
    const at = (k, s, deg) => `translate(${x * k}px, ${y * k}px) scale(${s}) rotate(${deg}deg)`;
    star.animate(calm
      ? [{ transform: at(1, 1, 0), opacity: 0 }, { transform: at(1, 1, 0), opacity: 1, offset: 0.4 }, { transform: at(1, 1, 0), opacity: 0 }]
      : [{ transform: at(0.3, 0, 0), opacity: 1 }, { transform: at(1, 1.15, 90), opacity: 1, offset: 0.55 }, { transform: at(1.1, 0.3, 170), opacity: 0 }],
    { ...fwd, duration: calm ? 900 : 820, delay: calm ? 0 : i * 25, easing: 'cubic-bezier(.2,.8,.4,1)' });
  });
}

export function play(stage, theme) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mascot = MASCOTS[theme.mascot] ?? MASCOTS.mochi;
  const n = 1 + Math.floor(Math.random() * MAX_STICK);
  const line = pick(LINES);
  stage.innerHTML = `<style>${CSS}</style>
    <div class="omi">
      <div class="omi__scene">
        ${SWISH('l')}${SWISH('r')}
        <div class="omi__box" aria-hidden="true">
          <div class="omi__sway"><div class="omi__shaker">
            ${BOX}
            <div class="omi__slot">${stickArt(n)}</div>
            <div class="omi__mascot sticker">${mascot}</div>
          </div></div>
        </div>
        <div class="omi__dots" aria-hidden="true"><span></span><span></span><span></span></div>
        <div class="omi__paper" role="status"></div>
        <div class="omi__stars" aria-hidden="true">${STARS}</div>
      </div>
      <p class="omi__hint" aria-hidden="true">Secoue la boîte !<small>glisse ou touche-la 3 fois</small></p>
      <button type="button" class="btn btn--soft omi__go">Tirer ma fortune</button>
    </div>`;
  const root = stage.querySelector('.omi');
  const [scene, box, shaker, stick, dotsRow, paper, hint, go] = ['.omi__scene', '.omi__box', '.omi__shaker', '.omi__stick',
    '.omi__dots', '.omi__paper', '.omi__hint', '.omi__go'].map((s) => root.querySelector(s));
  const dots = [...dotsRow.children];
  const swishes = [...root.querySelectorAll('.omi__swish')];
  const stars = [...root.querySelectorAll('.omi__star')];

  if (!calm) scene.animate([{ transform: 'translateY(-60px) scale(0.85)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.34,1.56,.64,1)' });
  go.focus({ preventScroll: true });

  return new Promise((resolve) => {
    let count = 0;
    let drawn = false;
    let drag = null;

    // Une secousse : la boîte se dandine dans le sens du geste, un point du compteur se remplit.
    function shake(dir = count % 2 ? -1 : 1) {
      if (drawn) return;
      dots[count].classList.add('is-on');
      if (!calm) {
        dots[count].animate([{ transform: 'scale(1.6)' }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.34,1.56,.64,1)' });
        shaker.animate([
          { transform: 'none' },
          { transform: `translateX(${dir * 10}px) rotate(${dir * 9}deg)`, offset: 0.25 },
          { transform: `translateX(${-dir * 6}px) rotate(${-dir * 6}deg)`, offset: 0.55 },
          { transform: `rotate(${dir * 2}deg)`, offset: 0.8 },
          { transform: 'none' },
        ], { duration: 360, easing: 'ease-out' });
        swishes[dir > 0 ? 0 : 1].animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], { duration: 360 });
      }
      count += 1;
      if (count >= SHAKES) draw();
    }

    async function draw() {
      if (drawn) return;
      drawn = true;
      drag = null;
      root.classList.add('is-busy');
      dots.forEach((d) => d.classList.add('is-on'));
      paper.innerHTML = fortune(mascot, n, line); // annoncé par le role="status"
      const slip = paper.firstElementChild;
      try {
        [hint, go].forEach((el) => fadeOut(el));
        if (calm) {
          [box, dotsRow].forEach((el) => el.animate([{ opacity: 1 }, { opacity: 0.25 }], { ...fwd, duration: 200 }));
          await slip.animate([{ opacity: 0 }, { opacity: 1 }], { ...fwd, duration: 300 }).finished;
          sparkle(stars, true);
          await wait(1800);
        } else {
          // Dernier « kara kara », la baguette sort du trou, puis le papier plié s'envole et se déplie.
          await shaker.animate([0, -8, 8, -6, 6, -3, 0].map((a, i) => ({ transform: `translateY(${i % 2 ? -4 : 0}px) rotate(${a}deg)` })),
            { duration: 340, easing: 'ease-in-out' }).finished;
          await stick.animate([{ transform: 'translateY(100%)' }, { transform: 'translateY(-5%)', offset: 0.75 }, { transform: 'none' }],
            { ...fwd, duration: 400, easing: 'ease-out' }).finished;
          [box, dotsRow].forEach((el) => el.animate([{ opacity: 1 }, { opacity: 0.25 }], { ...fwd, duration: 320 }));
          // Plié, le papier est une bande blanche : l'écriture n'apparaît qu'au dépliage.
          [...slip.children].forEach((el) => el.animate([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1, offset: 0.85 }, { opacity: 1 }], { duration: 640 }));
          await slip.animate([
            { transform: 'translateY(-176px) scale(0.08, 0.05) rotate(-10deg)', opacity: 0 },
            { transform: 'translateY(-160px) scale(0.22, 0.06) rotate(-6deg)', opacity: 1, offset: 0.12 },
            { transform: 'translateY(0) scale(0.62, 0.08) rotate(3deg)', opacity: 1, offset: 0.5 },
            { transform: 'scale(1.03, 1.04)', opacity: 1, offset: 0.82 },
            { transform: 'none', opacity: 1 },
          ], { ...fwd, duration: 640, easing: 'ease-out' }).finished;
          sparkle(stars, false);
          await wait(1700);
        }
        await fadeOut(root, calm ? 160 : 250).finished;
      } catch (err) {
        console.warn(err); // une étape ratée ne doit jamais bloquer la surprise
      } finally {
        stage.replaceChildren();
        resolve();
      }
    }

    box.addEventListener('pointerdown', (e) => {
      if (drawn) return;
      drag = { x0: e.clientX, y0: e.clientY, anchor: e.clientX, dir: 0, moved: 0, swings: 0 };
      box.setPointerCapture(e.pointerId);
      root.classList.add('is-busy');
    });
    box.addEventListener('pointermove', (e) => {
      if (!drag || drawn) return;
      drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0));
      const dx = e.clientX - drag.anchor;
      if (dx * drag.dir > 0) drag.anchor = e.clientX; // l'aller en cours continue
      else if (Math.abs(dx) >= SWING_PX) { // nouvel aller (ou demi-tour) : une secousse
        drag.dir = Math.sign(dx);
        drag.anchor = e.clientX;
        drag.swings += 1;
        shake(drag.dir);
      }
    });
    box.addEventListener('pointerup', () => {
      if (!drag) return;
      const tap = drag.moved < TAP_SLOP && drag.swings === 0;
      drag = null;
      if (drawn) return;
      root.classList.remove('is-busy');
      if (tap) shake();
    });
    box.addEventListener('pointercancel', () => {
      drag = null;
      if (!drawn) root.classList.remove('is-busy');
    });
    go.addEventListener('click', draw); // toucher le bouton, Entrée ou Espace : tirage direct
  });
}
