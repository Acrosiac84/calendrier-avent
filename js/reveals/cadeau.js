// Mécanique « cadeau » : tirer le ruban (glisser ou toucher), le couvercle saute, la mascotte sort, confettis.
// Contrat des mécaniques : play(stage, theme) résout quand l'animation est finie et la scène vidée.
import { MASCOTS } from '../stickers.js';

const INK = '#4a2f2b';
const PULL_PX = 70; // distance de glisser qui suffit à dénouer le ruban
const TAP_SLOP = 12; // en dessous, c'est un simple toucher (géré par click)
const CONFETTI = 34;

const CSS = `
.cadeau { display: grid; justify-items: center; gap: 18px; padding: 16px; touch-action: none; }
.cadeau__gift { position: relative; width: 300px; height: 300px; }
.cadeau__body { position: absolute; inset: 0; transform-origin: 50% 100%; animation: cadeau-wobble 2.6s ease-in-out 0.6s infinite; }
.cadeau__gift svg { position: absolute; overflow: visible; }
.cadeau__box { left: 40px; top: 140px; width: 220px; height: 150px; z-index: 3; transform-origin: 50% 100%; }
.cadeau__lid { left: 30px; top: 100px; width: 240px; height: 56px; z-index: 4; }
.cadeau__bow { left: 84px; top: 38px; width: 132px; height: 78px; z-index: 6; transform-origin: 50% 80%; }
.cadeau__mascot { position: absolute; left: 80px; top: 135px; width: 140px; height: 140px; z-index: 2; opacity: 0; }
.cadeau__pull {
  position: absolute; left: 146px; top: 66px; z-index: 5; width: 154px; height: 214px; padding: 0;
  border: 0; border-radius: 24px; background: none; cursor: grab; touch-action: none;
  -webkit-user-select: none; user-select: none;
}
.cadeau__pull svg { inset: 0; width: 100%; height: 100%; transform-origin: 4px 10px; animation: cadeau-swing 2.2s ease-in-out infinite; }
.cadeau__pull:focus-visible { outline: 3px dashed var(--ink); outline-offset: 2px; }
.cadeau.is-dragging .cadeau__pull { cursor: grabbing; }
.cadeau.is-dragging .cadeau__pull svg, .cadeau--untied .cadeau__pull svg,
.cadeau.is-dragging .cadeau__body, .cadeau--untied .cadeau__body { animation: none; }
.cadeau .c-ribbon { transition: opacity 240ms ease-out; }
.cadeau--untied .c-ribbon { opacity: 0; }
.cadeau .c-box { fill: var(--accent); }
.cadeau .c-lid { fill: color-mix(in srgb, var(--accent) 82%, #fff); }
.cadeau .c-dot { fill: var(--surface); stroke: none; opacity: 0.75; }
.cadeau .c-rib { fill: var(--surface); }
.cadeau .c-tag-text { font-family: var(--font-title); font-size: 22px; fill: var(--ink); stroke: none; }
.cadeau__hint, .cadeau__yay { margin: 0; font-family: var(--font-title); font-size: 1.6rem; line-height: 1.2; text-align: center; }
.cadeau__hint small { display: block; font-family: var(--font-body); font-weight: 700; font-size: 0.95rem; }
.cadeau__hint { animation: cadeau-hop 1.4s ease-in-out infinite; }
.cadeau__yay { position: absolute; left: 0; right: 0; bottom: -64px; opacity: 0; font-size: 2.1rem; }
.cadeau__confetti { position: absolute; left: 150px; top: 150px; z-index: 7; pointer-events: none; }
.cadeau__confetti span { position: absolute; left: -7px; top: -7px; width: 14px; height: 14px; border: 2px solid ${INK}; }
@keyframes cadeau-wobble { 0%, 60%, 100% { transform: none; } 70% { transform: rotate(-3deg); } 80% { transform: rotate(3deg); } 90% { transform: rotate(-1.5deg); } }
@keyframes cadeau-swing { 50% { transform: rotate(3deg); } }
@keyframes cadeau-hop { 50% { transform: translateY(-5px); } }
`;

const svg = (cls, viewBox, body) =>
  `<svg class="${cls}" viewBox="${viewBox}" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;

const DOTS = [[22, 30], [60, 62], [30, 104], [70, 128], [160, 36], [190, 84], [152, 118], [200, 132], [48, 16]]
  .map(([x, y]) => `<circle class="c-dot" cx="${x}" cy="${y}" r="6"/>`).join('');

const BOX = svg('cadeau__box', '0 0 220 150', `<rect class="c-box" x="2" y="2" width="216" height="146" rx="16"/>${DOTS}
  <g class="c-ribbon"><rect class="c-rib" x="94" y="2" width="32" height="146"/></g>`);

const LID = svg('cadeau__lid', '0 0 240 56', `<rect class="c-lid" x="2" y="2" width="236" height="52" rx="16"/>
  <path d="M20 15h46" stroke="#fff" stroke-width="5" opacity=".75"/>
  <g class="c-ribbon"><rect class="c-rib" x="104" y="2" width="32" height="52"/></g>`);

const BOW = svg('cadeau__bow', '0 0 132 78', `
  <path class="c-rib" d="M60 50C40 52 18 62 10 46C2 30 14 8 30 14C44 19 54 34 60 42Z"/>
  <path class="c-rib" d="M72 50C92 52 114 62 122 46C130 30 118 8 102 14C88 19 78 34 72 42Z"/>
  <path d="M26 30q8 2 16 12M106 30q-8 2-16 12" stroke-width="2.4"/>
  <path class="c-rib" d="M58 56L44 76L53 73L58 80L66 58Z"/>
  <rect class="c-rib" x="54" y="36" width="24" height="22" rx="8"/>`);

// Le bout du ruban qui pend sur le côté, terminé par une étiquette en cœur : c'est lui qu'on tire.
const TAIL = svg('cadeau__tail', '0 0 154 214', `
  <path d="M4 10C50 8 112 22 126 46C136 66 128 104 132 140" stroke-width="18"/>
  <path d="M4 10C50 8 112 22 126 46C136 66 128 104 132 140" stroke="var(--surface)" stroke-width="12"/>
  <path d="M132 140v12" stroke-width="2.4"/>
  <g transform="rotate(8 132 180)">
    <path d="M114 152h36a6 6 0 0 1 6 6v36a10 10 0 0 1-10 10h-28a10 10 0 0 1-10-10v-36a6 6 0 0 1 6-6Z" fill="#fff"/>
    <circle cx="132" cy="160" r="3" fill="var(--surface)"/>
    <path d="M132 192c-7-4.5-10.5-8.5-10.5-12.5a5.4 5.4 0 0 1 10.5-2.6a5.4 5.4 0 0 1 10.5 2.6c0 4-3.5 8-10.5 12.5Z" fill="var(--accent)" stroke-width="2.6"/>
  </g>`);

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Confettis cernés qui jaillissent du point (0, 0) de `layer` (aussi utilisé par gashapon.js). */
export function confetti(layer, palette) {
  const colors = [palette.accent, '#ffd66b', '#94c6ef', '#a3d392', '#fff', '#ff8fab'];
  return Array.from({ length: CONFETTI }, (_, i) => {
    const piece = document.createElement('span');
    piece.style.background = colors[i % colors.length];
    piece.style.borderRadius = i % 3 === 0 ? '50%' : i % 3 === 1 ? '3px' : '50% 0';
    layer.append(piece);
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.3;
    const dist = 110 + Math.random() * 130;
    const x = Math.cos(angle) * dist;
    const y = Math.sin(angle) * dist;
    const spin = (Math.random() - 0.5) * 720;
    return piece.animate([
      { transform: 'translate(0, 0) scale(0.3)', opacity: 1 },
      { transform: `translate(${x}px, ${y}px) rotate(${spin / 2}deg) scale(1)`, opacity: 1, offset: 0.35 },
      { transform: `translate(${x * 1.25}px, ${y + 300}px) rotate(${spin}deg) scale(0.8)`, opacity: 0 },
    ], { duration: 1400 + Math.random() * 500, easing: 'cubic-bezier(.2,.75,.4,1)', fill: 'forwards' }).finished;
  });
}

export function play(stage, theme) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  stage.innerHTML = `<style>${CSS}</style>
    <div class="cadeau">
      <div class="cadeau__gift">
        <div class="cadeau__body">
          <div class="cadeau__mascot sticker">${MASCOTS[theme.mascot] ?? MASCOTS.ours}</div>
          ${BOX}${LID}${BOW}
          <button type="button" class="cadeau__pull" aria-label="Tirer le ruban">${TAIL}</button>
        </div>
        <div class="cadeau__confetti" aria-hidden="true"></div>
        <p class="cadeau__yay" aria-hidden="true">Surprise !</p>
      </div>
      <p class="cadeau__hint" aria-hidden="true">Tire le ruban !<small>ou touche le paquet</small></p>
    </div>`;
  const root = stage.querySelector('.cadeau');
  const gift = root.querySelector('.cadeau__gift');
  const pull = root.querySelector('.cadeau__pull');
  const [box, lid, bow, mascot, hint, yay] = ['.cadeau__box', '.cadeau__lid', '.cadeau__bow', '.cadeau__mascot', '.cadeau__hint', '.cadeau__yay']
    .map((s) => root.querySelector(s));

  if (!calm) gift.animate([{ transform: 'translateY(-60px) scale(0.85)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.34,1.56,.64,1)' });
  pull.focus({ preventScroll: true });

  return new Promise((resolve) => {
    let opened = false;
    let start = null;
    let moved = 0;

    async function untie() {
      if (opened) return;
      opened = true;
      root.classList.remove('is-dragging');
      root.classList.add('cadeau--untied');
      const fwd = { fill: 'forwards' };
      if (calm) {
        [pull, bow, lid, hint].forEach((el) => el.animate([{ opacity: 1 }, { opacity: 0 }], { ...fwd, duration: 200 }));
        mascot.animate([{ opacity: 0, transform: 'translateY(-128px)' }, { opacity: 1, transform: 'translateY(-128px)' }], { ...fwd, duration: 260, delay: 120 });
        await yay.animate([{ opacity: 0 }, { opacity: 1 }], { ...fwd, duration: 260, delay: 120 }).finished;
        await wait(700);
      } else {
        const from = getComputedStyle(pull).transform;
        pull.animate([{ transform: from, opacity: 1 }, { transform: 'translate(80px, 170px) rotate(40deg)', opacity: 0 }], { ...fwd, duration: 420, easing: 'cubic-bezier(.5,0,.75,0)' });
        bow.animate([{ transform: 'none' }, { transform: 'scale(1.25) rotate(-8deg)', offset: 0.35 }, { transform: 'scale(0) rotate(30deg)', opacity: 0 }], { ...fwd, duration: 420, easing: 'ease-in' });
        hint.animate([{ opacity: 1 }, { opacity: 0 }], { ...fwd, duration: 200 });
        box.animate([{ transform: 'none' }, { transform: 'scale(1.06, 0.9)', offset: 0.4 }, { transform: 'none' }], { duration: 380, delay: 140, easing: 'ease-out' });
        lid.animate([
          { transform: 'none' },
          { transform: 'translate(-20px, -170px) rotate(-22deg)', offset: 0.55 },
          { transform: 'translate(-150px, -80px) rotate(-70deg)', opacity: 0 },
        ], { ...fwd, duration: 760, delay: 260, easing: 'cubic-bezier(.2,.8,.4,1)' });
        const pop = mascot.animate([
          { transform: 'translateY(0) scale(0.6)', opacity: 0 },
          { transform: 'translateY(-152px) scale(1.12)', opacity: 1, offset: 0.6 },
          { transform: 'translateY(-122px) scale(0.97)', opacity: 1, offset: 0.82 },
          { transform: 'translateY(-128px) scale(1)', opacity: 1 },
        ], { ...fwd, duration: 720, delay: 420, easing: 'ease-out' });
        setTimeout(() => confetti(root.querySelector('.cadeau__confetti'), theme.palette), 440);
        yay.animate([{ opacity: 0, transform: 'scale(0.5) rotate(-6deg)' }, { opacity: 1, transform: 'scale(1) rotate(-3deg)' }],
          { ...fwd, duration: 420, delay: 760, easing: 'cubic-bezier(.34,1.56,.64,1)' });
        await pop.finished;
        await wait(900);
      }
      await root.animate([{ opacity: 1 }, { opacity: 0 }], { ...fwd, duration: calm ? 160 : 280 }).finished;
      stage.replaceChildren();
      resolve();
    }

    pull.addEventListener('pointerdown', (e) => {
      if (opened) return;
      start = [e.clientX, e.clientY];
      moved = 0;
      pull.setPointerCapture(e.pointerId);
      root.classList.add('is-dragging');
    });
    pull.addEventListener('pointermove', (e) => {
      if (!start || opened) return;
      const dx = e.clientX - start[0];
      const dy = e.clientY - start[1];
      moved = Math.hypot(dx, dy);
      pull.style.transform = `translate(${dx * 0.55}px, ${dy * 0.55}px) rotate(${dx * 0.06}deg)`;
      if (moved > PULL_PX) untie();
    });
    pull.addEventListener('pointerup', () => {
      if (!start) return;
      start = null;
      if (moved >= TAP_SLOP) untie(); // un petit glisser suffit ; sinon le click qui suit s'en charge
    });
    pull.addEventListener('pointercancel', () => {
      start = null;
      root.classList.remove('is-dragging');
      if (!opened) pull.style.transform = '';
    });
    gift.addEventListener('click', untie); // toucher le ruban ou le paquet ; Entrée/Espace sur le bouton
  });
}
