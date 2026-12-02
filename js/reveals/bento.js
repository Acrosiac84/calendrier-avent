// Mécanique « bento » : dénouer le furoshiki (tirer ou toucher le nœud), le tissu tombe ouvert sur les quatre côtés,
// soulever le couvercle (glisser vers le haut ou toucher), la mascotte sort d'un compartiment, étincelles.
// Contrat des mécaniques : play(stage, theme) résout quand l'animation est finie et la scène vidée.
import { MASCOTS } from '../stickers.js';

const INK = '#4a2f2b';
const BLUSH = '#ff9cb4';
const PULL_PX = 60; // tirer le nœud de cette distance le dénoue
const LIFT_PX = 50; // glisser le couvercle de cette hauteur le soulève
const TAP_SLOP = 12; // en dessous, c'est un simple toucher (géré par click)

// Repères : scène de 320 × 340 px ; boîte (35, 110) → (285, 300), couvercle posé dessus de y 100 à 260,
// nœud centré en (160, 98), compartiment d'où sort la mascotte centré en (206, 153).
const CSS = `
.bento { display: grid; justify-items: center; gap: 12px; padding: 16px; touch-action: none; }
.bento__scene { position: relative; width: 320px; height: 340px; }
.bento__body { position: absolute; inset: 0; transform-origin: 50% 92%; animation: bento-wobble 2.8s ease-in-out 0.6s infinite; }
.bento__art { position: absolute; max-width: none; overflow: visible; }
.bento__cloth { z-index: 1; opacity: 0; }
.bento__box { z-index: 2; }
.bento__lid { position: absolute; left: 35px; top: 100px; z-index: 3; width: 250px; height: 160px; cursor: grab; touch-action: none; }
.bento__wrap { z-index: 4; pointer-events: none; }
.bento__wrap--l { transform-origin: 4% 96%; }
.bento__wrap--r { transform-origin: 96% 96%; }
.bento__knot { position: absolute; left: 86px; top: 14px; z-index: 5; width: 148px; height: 106px; cursor: grab; touch-action: none; }
.bento__ear--l { transform-origin: 92% 92%; animation: bento-ear-l 2.2s ease-in-out infinite; }
.bento__ear--r { transform-origin: 8% 92%; animation: bento-ear-r 2.2s ease-in-out infinite; }
.bento.is-dragging .bento__body, .bento--untied .bento__body, .bento.is-dragging .bento__ear, .bento--untied .bento__ear { animation: none; }
.bento--untied .bento__knot { pointer-events: none; }
.bento--untied .bento__lid > svg { animation: bento-peek 1.8s ease-in-out 0.8s infinite; }
.bento.is-dragging .bento__lid > svg, .bento--lifted .bento__lid > svg { animation: none; }
.bento.is-dragging :is(.bento__knot, .bento__lid) { cursor: grabbing; }
.bento .b-cloth { fill: var(--accent); }
.bento .b-petal { fill: var(--surface); }
.bento .b-dot { fill: var(--soft); }
.bento .b-lid { fill: color-mix(in srgb, var(--accent) 22%, #fff); }
.bento .b-side { fill: color-mix(in srgb, var(--accent) 55%, #fff); }
.bento .b-rim { fill: color-mix(in srgb, var(--accent) 32%, #fff); }
.bento .b-cell { fill: #fff8ec; }
.bento__mascot { position: absolute; left: 100px; top: 0; z-index: 6; width: 120px; height: 120px; opacity: 0; pointer-events: none; }
.bento__sparkles { position: absolute; left: 160px; top: 60px; z-index: 7; pointer-events: none; }
.bento__sparkles span { position: absolute; opacity: 0; }
.bento__sparkles svg { width: 100%; height: 100%; overflow: visible; }
.bento__hints { display: grid; }
.bento__hint, .bento__yay { margin: 0; font-family: var(--font-title); font-size: 1.5rem; line-height: 1.2; text-align: center; }
.bento__hint { grid-area: 1 / 1; animation: bento-hop 1.4s ease-in-out infinite; }
.bento__hint small { display: block; font-family: var(--font-body); font-weight: 700; font-size: 0.95rem; }
.bento__hint--lid { opacity: 0; }
.bento__yay { position: absolute; left: 0; right: 0; bottom: -58px; z-index: 8; opacity: 0; font-size: 2.1rem; }
@keyframes bento-wobble { 0%, 60%, 100% { transform: none; } 70% { transform: rotate(-2.5deg); } 80% { transform: rotate(2.5deg); } 90% { transform: rotate(-1deg); } }
@keyframes bento-ear-l { 50% { transform: rotate(-7deg); } }
@keyframes bento-ear-r { 50% { transform: rotate(7deg); } }
@keyframes bento-peek { 0%, 55%, 100% { transform: none; } 70% { transform: translateY(-10px) rotate(-1.5deg); } 85% { transform: translateY(-2px); } }
@keyframes bento-hop { 50% { transform: translateY(-5px); } }
`;

// Chaque dessin garde les coordonnées de la scène : son viewBox est sa propre place dans la scène
// (décalée de [ox, oy] quand il est posé dans un conteneur, nœud ou couvercle).
const art = (cls, [x, y, w, h], body, [ox, oy] = [0, 0]) =>
  `<svg class="bento__art ${cls}" style="left:${x - ox}px;top:${y - oy}px;width:${w}px;height:${h}px" viewBox="${x} ${y} ${w} ${h}" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
// Reflet gauche-droite autour de x = 160 d'un tracé écrit en paires « x y » absolues. Recalculer les points plutôt
// qu'appliquer une transformation garde le motif du tissu aligné d'une moitié à l'autre.
const mirror = (d) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${320 - x} ${y}`);

const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="none"/>`;
const face = (x, y, gap) => `${dot(x - gap, y, 2.6, INK)}${dot(x + gap, y, 2.6, INK)}${dot(x - gap + 0.9, y - 1, 0.9, '#fff')}${dot(x + gap + 0.9, y - 1, 0.9, '#fff')}
  <ellipse cx="${x - gap - 5}" cy="${y + 5}" rx="4" ry="2.4" fill="${BLUSH}" stroke="none"/><ellipse cx="${x + gap + 5}" cy="${y + 5}" rx="4" ry="2.4" fill="${BLUSH}" stroke="none"/>
  <path d="M${x - 2.5} ${y + 3}q2.5 2.5 5 0" stroke-width="2"/>`;
// Fleur de cerisier : cinq pétales cernés, puis les mêmes sans trait pour effacer les contours intérieurs.
const flower = (x, y, r, fill) => {
  const petals = (attrs) => [0, 1, 2, 3, 4].map((k) => {
    const a = ((k * 72 - 90) * Math.PI) / 180;
    return `<circle cx="${(x + Math.cos(a) * r * 0.55).toFixed(1)}" cy="${(y + Math.sin(a) * r * 0.55).toFixed(1)}" r="${r * 0.5}" ${attrs}/>`;
  }).join('');
  return `${petals(`fill="${fill}" stroke-width="2.4"`)}${petals(`fill="${fill}" stroke="none"`)}${dot(x, y, r * 0.22, '#ffd66b')}`;
};

// Motif du furoshiki : sakura et pois aux couleurs du jour, répétés tous les 44 px.
const sakura = (x, y) => [0, 1, 2, 3, 4].map((k) => {
  const a = ((k * 72 - 90) * Math.PI) / 180;
  return `<circle class="b-petal" cx="${(x + Math.cos(a) * 3.6).toFixed(1)}" cy="${(y + Math.sin(a) * 3.6).toFixed(1)}" r="3"/>`;
}).join('') + dot(x, y, 1.6, BLUSH);
const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
  <pattern id="bento-sakura" width="44" height="44" patternUnits="userSpaceOnUse">
    ${sakura(11, 11)}${sakura(33, 33)}<circle class="b-dot" cx="33" cy="11" r="3"/><circle class="b-dot" cx="11" cy="33" r="3"/>
  </pattern></defs></svg>`;
// Pièce de tissu : couleur du jour, motif par-dessus, contour (ouvert ou fermé) en dernier.
const fabric = (fill, outline = fill) =>
  `<path class="b-cloth" d="${fill}" stroke="none"/><path d="${fill}" fill="url(#bento-sakura)" stroke="none"/><path d="${outline}"/>`;

// Le furoshiki étalé sous la boîte, vu en perspective : un carré posé en losange.
// Coins : gauche (-28, 214), fond (160, 52), droite (348, 214), devant (160, 344) ; il déborde de la scène sur les côtés.
const CLOTH = art('bento__cloth', [-32, 46, 384, 302], `${fabric('M173.6 63.8L334.4 202.2Q348 214 333.2 224.2L174.8 333.8Q160 344 145.2 333.8L-13.2 224.2Q-28 214-14.4 202.2L146.4 63.8Q160 52 173.6 63.8Z')}
  <path d="M-4 208q14 4 26 0M-2 220q12-2 22 4M324 208q-14 4-26 0M322 220q-12-2-22 4" stroke-width="2.4" opacity=".45"/>`);

// Moitié gauche du tissu noué autour de la boîte et son reflet ; chaque remplissage dépasse de 3 px au milieu pour ne pas laisser de jour.
const HALF = 'M160 94C118 90 60 92 40 106C26 116 24 136 25 170L26 262C26 292 40 306 70 307L160 308';
const HALF_FOLDS = 'M150 106C122 140 74 200 48 292M148 101C118 108 82 110 50 112';
const half = (d, folds, edge) => `${fabric(`${d}H${edge}V94Z`, d)}<path d="${folds}" stroke-width="2.4" opacity=".4"/>`;
const WRAP_L = art('bento__wrap bento__wrap--l', [20, 84, 140, 230], half(HALF, HALF_FOLDS, 163));
const WRAP_R = art('bento__wrap bento__wrap--r', [160, 84, 140, 230], half(mirror(HALF), mirror(HALF_FOLDS), 157));

// Le nœud : deux oreilles de tissu dressées et le cœur du nœud.
const KNOT_AT = [86, 14];
const EAR = 'M150 104C128 98 104 72 100 42Q99 26 113 30C138 40 156 66 166 92Z';
const EAR_FOLD = 'M146 92C132 80 118 62 110 42';
const ear = (d, fold) => `${fabric(d)}<path d="${fold}" stroke-width="2.4" opacity=".4"/>`;
const EAR_L = art('bento__ear bento__ear--l', [86, 14, 76, 94], ear(EAR, EAR_FOLD), KNOT_AT);
const EAR_R = art('bento__ear bento__ear--r', [158, 14, 76, 94], ear(mirror(EAR), mirror(EAR_FOLD)), KNOT_AT);
const TIE = art('bento__tie', [134, 78, 52, 42], `${fabric('M160 82C176 82 182 90 182 99C182 108 176 116 160 116C144 116 138 108 138 99C138 90 144 82 160 82Z')}
  <path d="M148 90q5 9 2 18M172 90q-5 9-2 18" stroke-width="2.4" opacity=".5"/>`, KNOT_AT);

// Petits plats à visage. Chaque <g class="bento__food"> sautille quand le couvercle s'en va.
const FOOD = [
  // onigiri sur une herbe de séparation (baran)
  `<path d="M58 236V228l6-8 6 8 6-8 6 8 6-8 6 8 6-8 6 8 6-8 6 8 6-8 6 8V236Z" fill="#a3d392"/>
   <path d="M94 140Q100 140 105 148L126 190Q134 212 112 214H76Q54 212 62 190L83 148Q88 140 94 140Z" fill="#fffdf8"/>
   <rect x="80" y="196" width="28" height="18" rx="2" fill="#2f3d36"/><path d="M86 160l2 1.5M101 156l-1.5 2" stroke="#e7dccb"/>${face(94, 177, 9)}`,
  // tamagoyaki roulé : une tranche qui sourit, une tranche qui montre sa spirale
  `<rect x="144" y="137" width="32" height="32" rx="10" fill="#ffd66b"/>${face(160, 151, 6)}
   <rect x="180" y="137" width="32" height="32" rx="10" fill="#ffd66b"/>
   <path d="M197 153a2.5 2.5 0 1 0-2.5-2.5a6 6 0 1 0 6-6a10 10 0 1 0 10 10" stroke="#eaa93a" stroke-width="2.2"/>`,
  // brocoli
  `<path d="M234 154L232 172Q240 176 248 172L246 154Z" fill="#d4ecb8"/>
   <circle cx="231" cy="150" r="9" fill="#7cc46a"/><circle cx="249" cy="150" r="9" fill="#7cc46a"/><circle cx="240" cy="140" r="10" fill="#7cc46a"/>
   <path d="M236 151q4 4 8 0" stroke-width="2"/>${dot(236, 146, 2, INK)}${dot(244, 146, 2, INK)}`,
  // saucisse pieuvre
  `<path d="M153 220q-2 12 5 14q4-1 4-8q2 10 6 10q4 0 5-10q1 10 5 10q4 0 6-10q0 7 4 8q7-2 5-14Z" fill="#ff8f80"/>
   <path d="M153 220Q153 192 173 192Q193 192 193 220Z" fill="#ff8f80"/>${face(173, 207, 7)}`,
  // petit gâteau en cœur avec sa fraise
  `<path d="M239 238C220 226 213 214 216 204C219 194 232 192 239 202C246 192 259 194 262 204C265 214 258 226 239 238Z" fill="#ffb3c6"/>
   <path d="M219 213q4 4 8 0q4 4 8 0q4 4 8 0q4 4 8 0q4 4 8 0" stroke="#fff" stroke-width="3"/>
   <path d="M247 194q7-1 7 6q-5 5-10 0q-1-5 3-6Z" fill="#ff5d73" stroke-width="2.2"/><path d="M247 194l-1-4M247 194l4-2" stroke="#6fae5c" stroke-width="2.2"/>
   ${face(239, 221, 6)}`,
].map((g) => `<g class="bento__food" stroke-width="2.6">${g}</g>`).join('');

const BOX = art('bento__box', [35, 110, 250, 190], `
  <rect class="b-side" x="35" y="110" width="250" height="190" rx="28"/>
  <rect class="b-rim" x="35" y="110" width="250" height="152" rx="26"/>
  <rect class="b-side" x="45" y="120" width="230" height="132" rx="18" stroke-width="3"/>
  <g class="b-cell" stroke-width="2.6"><rect x="51" y="126" width="86" height="118" rx="12"/><rect x="143" y="126" width="126" height="54" rx="12"/>
  <rect x="143" y="186" width="60" height="58" rx="12"/><rect x="209" y="186" width="60" height="58" rx="12"/></g>
  ${FOOD}
  ${face(160, 278, 22)}
  <path d="M48 276v12" stroke="#fff" stroke-width="5" opacity=".8"/>`);

// Le couvercle : sa tranche, son dessus, l'élastique rose et son cœur, quelques fleurs.
const LID_AT = [35, 100];
const LID = art('bento__lid-art', [35, 100, 250, 160], `
  <rect class="b-side" x="35" y="108" width="250" height="152" rx="26"/>
  <rect class="b-lid" x="35" y="100" width="250" height="144" rx="26"/>
  ${flower(84, 206, 18, '#ffd3de')}${flower(244, 134, 14, '#fff')}${flower(102, 132, 10, '#ffd3de')}${flower(232, 214, 9, '#fff')}
  <rect x="146" y="100" width="28" height="160" fill="${BLUSH}" stroke-width="3"/>
  <circle cx="160" cy="172" r="17" fill="#fff" stroke-width="3"/>
  <path d="M160 181c-7-4.5-10.5-8.5-10.5-12.5a5.4 5.4 0 0 1 10.5-2.6a5.4 5.4 0 0 1 10.5 2.6c0 4-3.5 8-10.5 12.5Z" fill="#ff6f93" stroke-width="2.4"/>
  <path d="M58 122q10-10 36-12" stroke="#fff" stroke-width="6" opacity=".85"/>`, LID_AT);

// Étincelles autour de la mascotte : [dx, dy, taille, couleur] depuis son centre.
const SPARKLES = [[-86, -26, 30, '#ffd66b'], [82, -38, 26, '#fff'], [-70, 42, 22, BLUSH], [88, 34, 30, '#ffd66b'], [-28, -76, 22, BLUSH], [38, -72, 26, '#ffd66b']]
  .map(([x, y, s, c]) => `<span style="left:${x - s / 2}px;top:${y - s / 2}px;width:${s}px;height:${s}px"><svg viewBox="-12 -12 24 24" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M0-11Q0 0 11 0Q0 0 0 11Q0 0-11 0Q0 0 0-11Z" fill="${c}"/></svg></span>`).join('');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fwd = { fill: 'forwards' };
const fade = (el, from, to, opts) => el.animate([{ opacity: from }, { opacity: to }], { ...fwd, ...opts });

export async function play(stage, theme) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  stage.innerHTML = `<style>${CSS}</style>
    <div class="bento">
      <div class="bento__scene">
        ${DEFS}
        <div class="bento__body">
          ${CLOTH}${BOX}
          <div class="bento__lid">${LID}</div>
          ${WRAP_L}${WRAP_R}
          <div class="bento__knot">${EAR_L}${EAR_R}${TIE}</div>
        </div>
        <div class="bento__mascot sticker">${MASCOTS[theme.mascot] ?? MASCOTS.chat}</div>
        <div class="bento__sparkles" aria-hidden="true">${SPARKLES}</div>
        <p class="bento__yay" aria-hidden="true">Bon appétit !</p>
      </div>
      <div class="bento__hints" aria-hidden="true">
        <p class="bento__hint">Dénoue le furoshiki !<small>tire le nœud ou touche-le</small></p>
        <p class="bento__hint bento__hint--lid">Soulève le couvercle !<small>glisse-le vers le haut ou touche-le</small></p>
      </div>
      <button type="button" class="btn btn--soft bento__open">Ouvrir le bento</button>
    </div>`;
  const root = stage.querySelector('.bento');
  const [scene, cloth, lid, knot, tie, mascot, yay, openBtn, hintKnot, hintLid] = ['.bento__scene', '.bento__cloth', '.bento__lid',
    '.bento__knot', '.bento__tie', '.bento__mascot', '.bento__yay', '.bento__open', '.bento__hint', '.bento__hint--lid'].map((s) => root.querySelector(s));
  const all = (s) => [...root.querySelectorAll(s)];

  if (!calm) scene.animate([{ transform: 'translateY(-60px) scale(0.85)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.34,1.56,.64,1)' });
  openBtn.focus({ preventScroll: true });

  return new Promise((resolve) => {
    let untied = null; // étape 1 en cours ou finie
    let lifted = null; // étape 2 en cours ou finie
    let drag = null;
    const untie = () => (untied ??= unknot());
    // Le bouton passe par ici : il dénoue d'abord si besoin. Quoi qu'il arrive, la scène se vide et play résout.
    const lift = () => (lifted ??= (async () => {
      try {
        await untie();
        await uncover();
      } finally {
        stage.replaceChildren();
        resolve();
      }
    })());

    async function unknot() {
      root.classList.remove('is-dragging');
      root.classList.add('bento--untied');
      fade(hintKnot, 1, 0, { duration: 200 });
      fade(hintLid, 0, 1, { duration: 260, delay: calm ? 0 : 420 });
      if (calm) {
        [knot, ...all('.bento__wrap')].forEach((el) => fade(el, 1, 0, { duration: 220 }));
        await fade(cloth, 0, 1, { duration: 260 }).finished;
        return;
      }
      knot.animate([{ transform: getComputedStyle(knot).transform }, { transform: 'none' }], { ...fwd, duration: 200, easing: 'ease-out' });
      tie.animate([{ transform: 'none' }, { transform: 'scale(1.3)', offset: 0.3 }, { transform: 'scale(0)', opacity: 0 }], { ...fwd, duration: 380, easing: 'ease-in' });
      // Les oreilles retombent de chaque côté, les deux pans glissent vers l'extérieur et le carré s'étale dessous.
      all('.bento__ear').forEach((ear, i) => {
        const s = i ? 1 : -1;
        ear.animate([{ transform: 'none' }, { transform: `rotate(${35 * s}deg)`, offset: 0.35 },
          { transform: `translate(${50 * s}px, 40px) rotate(${110 * s}deg)`, opacity: 0 }], { ...fwd, duration: 560, easing: 'ease-in-out' });
      });
      all('.bento__wrap').forEach((half, i) => {
        const s = i ? 1 : -1;
        half.animate([{ transform: 'none' }, { transform: `translate(${10 * s}px, 4px) rotate(${16 * s}deg)`, opacity: 1, offset: 0.4 },
          { transform: `translate(${36 * s}px, 26px) rotate(${62 * s}deg)`, opacity: 0 }], { ...fwd, duration: 620, delay: 80, easing: 'ease-in' });
      });
      await cloth.animate([{ transform: 'scale(0.55)', opacity: 0 }, { transform: 'scale(1.06)', opacity: 1, offset: 0.65 }, { transform: 'none', opacity: 1 }],
        { ...fwd, duration: 560, delay: 140, easing: 'ease-out' }).finished;
    }

    async function uncover() {
      root.classList.remove('is-dragging');
      root.classList.add('bento--lifted');
      [hintLid, openBtn].forEach((el) => fade(el, 1, 0, { duration: 200 }));
      if (calm) {
        fade(lid, 1, 0, { duration: 200 });
        fade(mascot, 0, 1, { duration: 260, delay: 120 });
        await fade(yay, 0, 1, { duration: 260, delay: 120 }).finished;
        await wait(700);
      } else {
        lid.animate([{ transform: getComputedStyle(lid).transform, opacity: 1 }, { transform: 'translate(0, -110px) rotate(-6deg)', opacity: 1, offset: 0.4 },
          { transform: 'translate(170px, -200px) rotate(28deg)', opacity: 0 }], { ...fwd, duration: 640, easing: 'cubic-bezier(.2,.8,.4,1)' });
        all('.bento__food').forEach((g, i) => g.animate([{ transform: 'none' }, { transform: 'translateY(-6px)' }, { transform: 'none' }],
          { duration: 320, delay: 240 + i * 70, easing: 'ease-out' }));
        // La mascotte jaillit du compartiment du tamagoyaki (206, 153) et vient se poser au-dessus de la boîte.
        const pop = mascot.animate([
          { transform: 'translate(46px, 93px) scale(0.2)', opacity: 0 },
          { transform: 'translate(0, -14px) scale(1.12)', opacity: 1, offset: 0.6 },
          { transform: 'translate(0, 4px) scale(0.97)', opacity: 1, offset: 0.82 },
          { transform: 'none', opacity: 1 },
        ], { ...fwd, duration: 640, delay: 320, easing: 'ease-out' });
        all('.bento__sparkles span').forEach((s, i) => s.animate([{ transform: 'scale(0)', opacity: 1 }, { transform: 'scale(1.2) rotate(90deg)', opacity: 1, offset: 0.5 },
          { transform: 'scale(0) rotate(180deg)', opacity: 1 }], { duration: 720, delay: 720 + i * 60, easing: 'ease-out' }));
        yay.animate([{ opacity: 0, transform: 'scale(0.5) rotate(-6deg)' }, { opacity: 1, transform: 'scale(1) rotate(-3deg)' }],
          { ...fwd, duration: 420, delay: 760, easing: 'cubic-bezier(.34,1.56,.64,1)' });
        await pop.finished;
        await wait(900);
      }
      await fade(root, 1, 0, { duration: calm ? 160 : 280 }).finished;
    }

    // Un même geste pour le nœud et le couvercle : l'objet suit le doigt, agit au-delà du seuil ;
    // un petit glisser suffit au relâcher, un simple toucher passe par click.
    function draggable(el, ready, follow, far, act) {
      el.addEventListener('pointerdown', (e) => {
        if (!ready() || drag) return;
        drag = { el, x: e.clientX, y: e.clientY, moved: 0 };
        el.setPointerCapture(e.pointerId);
        root.classList.add('is-dragging');
      });
      el.addEventListener('pointermove', (e) => {
        if (drag?.el !== el) return;
        const dx = e.clientX - drag.x;
        const dy = e.clientY - drag.y;
        drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
        el.style.transform = follow(dx, dy);
        if (far(dx, dy)) {
          drag = null;
          act();
        }
      });
      el.addEventListener('pointerup', () => {
        if (drag?.el !== el) return;
        const { moved } = drag;
        drag = null;
        if (moved >= TAP_SLOP) act();
      });
      el.addEventListener('pointercancel', () => {
        if (drag?.el !== el) return;
        drag = null;
        root.classList.remove('is-dragging');
        el.style.transform = '';
      });
    }

    draggable(knot, () => !untied, (dx, dy) => `translate(${dx * 0.5}px, ${dy * 0.5}px)`, (dx, dy) => Math.hypot(dx, dy) > PULL_PX, untie);
    draggable(lid, () => untied && !lifted, (dx, dy) => `translate(${dx * 0.15}px, ${Math.min(dy, 0) * 0.9}px) rotate(${dx * 0.03}deg)`,
      (dx, dy) => -dy > LIFT_PX, lift);
    // Toucher le couvercle ne le soulève que si le tissu était déjà dénoué avant ce toucher (sinon le click remonte à la scène et dénoue).
    lid.addEventListener('click', () => untied && lift());
    scene.addEventListener('click', untie); // toucher le paquet ou le nœud
    openBtn.addEventListener('click', lift); // les deux étapes d'un coup, au toucher ou à Entrée/Espace
  });
}
