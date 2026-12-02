// Mécanique « enveloppe » : décoller le cœur en cire (glisser ou toucher), le rabat s'ouvre en 3D, une petite lettre sort.
// Contrat des mécaniques : play(stage, theme) résout quand l'animation est finie et la scène vidée.
import { MASCOTS } from '../stickers.js';
import { confetti } from './cadeau.js';

const INK = '#4a2f2b';
const WAX = '#ec5f84';
const PULL_PX = 70; // distance de glisser qui suffit à décoller le cachet
const TAP_SLOP = 12; // en dessous, c'est un simple toucher (géré par click)
const LIFT_DEG = 35; // le rabat se soulève un peu pendant qu'on tire le cachet
const tilt = (deg) => ({ transform: `perspective(900px) rotateX(${deg}deg)` }); // rabat basculé sur sa charnière
const RISE = 'translateY(-128px)'; // la lettre sort, le bas encore glissé dans la poche

// Repères (px) dans la scène 300 × 340 : enveloppe de 260 × 170 posée en (20, 160), charnière du rabat à y = 160,
// pointe du rabat (et cachet) en (150, 266), lettre de 212 × 148 rangée en (44, 172).
const CSS = `
.env { display: grid; justify-items: center; gap: 14px; padding: 16px; touch-action: none; }
.env__scene { position: relative; width: 300px; height: 340px; }
.env__body { position: absolute; inset: 0; transform-origin: 50% 96%; animation: env-wobble 2.8s ease-in-out 0.6s infinite; }
.env__back, .env__pocket { position: absolute; left: 20px; top: 160px; width: 260px; height: 170px; overflow: visible; }
.env__back { z-index: 1; }
.env__pocket { z-index: 3; }
.env__letter {
  position: absolute; left: 44px; top: 172px; z-index: 2; width: 212px; height: 148px;
  display: grid; align-content: start; justify-items: center; padding: 18px 14px 0;
  border: 2.5px solid ${INK}; border-radius: 12px; background: #fffdf8;
  outline: 2px dashed color-mix(in srgb, var(--accent) 75%, transparent); outline-offset: -9px;
  font-family: var(--font-title); text-align: center; line-height: 1.2;
}
.env__letter b { font-weight: 400; font-size: 1.55rem; }
.env__letter span { font-size: 1.05rem; text-wrap: balance; }
.env__letter svg { width: 30px; height: 26px; margin-top: 6px; }
.env__mascot { position: absolute; left: 28px; top: 244px; z-index: 4; width: 80px; height: 80px; }
.env__mascot svg { transform: rotate(-12deg); }
.env__flap { position: absolute; left: 20px; top: 160px; z-index: 5; width: 260px; height: 110px; transform-origin: 50% 2px; }
.env__face { position: absolute; inset: 0; }
.env__face--in { transform: scaleY(-1); } /* retournée avec le rabat, elle se lit à l'endroit une fois ouverte */
.env__face svg { width: 100%; height: 100%; overflow: visible; }
.env__seal {
  position: absolute; left: 112px; top: 228px; z-index: 6; width: 76px; height: 76px; padding: 0;
  border: 0; border-radius: 50%; background: none; cursor: grab; touch-action: none;
  -webkit-user-select: none; user-select: none;
}
.env__seal svg { width: 100%; height: 100%; overflow: visible; animation: env-beat 1.6s ease-in-out infinite; }
.env__seal:focus-visible { outline: 3px dashed var(--ink); outline-offset: 2px; }
.env.is-dragging .env__seal { cursor: grabbing; }
.env.is-dragging .env__seal svg, .env--open .env__seal svg,
.env.is-dragging .env__body, .env--open .env__body { animation: none; }
.env .e-in { fill: color-mix(in srgb, var(--accent) 78%, ${INK}); }
.env .e-pocket { fill: color-mix(in srgb, var(--accent) 48%, #fff); }
.env .e-fold { fill: color-mix(in srgb, var(--accent) 30%, #fff); }
.env .e-flap { fill: var(--accent); }
.env .e-lining { fill: var(--soft); }
.env .e-dot { fill: var(--surface); stroke: none; opacity: 0.8; }
.env__sparks, .env__confetti { position: absolute; z-index: 7; pointer-events: none; }
.env__sparks { inset: 0; }
.env__sparks svg { position: absolute; width: 30px; height: 30px; opacity: 0; overflow: visible; }
.env__sparks svg:nth-child(1) { left: 14px; top: 58px; }
.env__sparks svg:nth-child(2) { left: 262px; top: 84px; width: 24px; height: 24px; }
.env__sparks svg:nth-child(3) { left: 238px; top: 12px; width: 20px; height: 20px; }
.env__confetti { left: 150px; top: 116px; }
.env__confetti span { position: absolute; left: -7px; top: -7px; width: 14px; height: 14px; border: 2px solid ${INK}; }
.env__hint { margin: 0; font-family: var(--font-title); font-size: 1.6rem; line-height: 1.2; text-align: center; animation: env-hop 1.4s ease-in-out infinite; }
.env__hint small { display: block; font-family: var(--font-body); font-weight: 700; font-size: 0.95rem; }
@keyframes env-wobble { 0%, 60%, 100% { transform: none; } 70% { transform: rotate(-2.5deg); } 80% { transform: rotate(2.5deg); } 90% { transform: rotate(-1deg); } }
@keyframes env-beat { 0%, 100% { transform: none; } 15% { transform: scale(1.08); } 30% { transform: scale(0.98); } 45% { transform: scale(1.05); } }
@keyframes env-hop { 50% { transform: translateY(-5px); } }
`;

const svg = (cls, viewBox, body) =>
  `<svg class="${cls}" viewBox="${viewBox}" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;

const dots = (pts, r = 5) => pts.map(([x, y]) => `<circle class="e-dot" cx="${x}" cy="${y}" r="${r}"/>`).join('');
const heart = (x, y, s) =>
  `<path d="M${x} ${y + 7}c-6-3.8-9-7.3-9-10.6a4.7 4.7 0 0 1 9-2.3a4.7 4.7 0 0 1 9 2.3c0 3.3-3 6.8-9 10.6Z" transform="translate(${x * (1 - s)} ${y * (1 - s)}) scale(${s})"/>`;

// Bord festonné du cachet : n bosses en arc autour du centre (c, c).
function scallop(c, r, n) {
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const a = (2 * Math.PI * i) / n;
    return `${(c + r * Math.cos(a)).toFixed(1)} ${(c + r * Math.sin(a)).toFixed(1)}`;
  });
  const k = ((r * Math.PI) / n * 1.15).toFixed(1);
  return `M${pts[0]}${pts.slice(1).map((p) => `A${k} ${k} 0 0 1 ${p}`).join('')}Z`;
}

const BACK = svg('env__back', '0 0 260 170', `<path class="e-in" d="M2 10Q2 2 10 2H250Q258 2 258 10V156Q258 168 246 168H14Q2 168 2 156Z"/>`);

const POCKET = svg('env__pocket', '0 0 260 170', `
  <path class="e-pocket" d="M2 8Q2 3 7 6L118 90Q130 99 142 90L253 6Q258 3 258 8V156Q258 168 246 168H14Q2 168 2 156Z"/>
  <path class="e-fold" d="M9 166L116 106Q130 98 144 106L251 166Z" stroke-width="2.6"/>
  ${dots([[22, 40], [238, 40], [130, 150], [200, 120]])}`);

// Rabat vu fermé (pointe en bas, vers le cachet) et sa doublure dessinée telle que vue ouverte (pointe en haut).
// Les faces s'échangent à 90° en JS : backface-visibility ne masque pas une face en rotateX(180deg) sous WebKit.
const FLAP = svg('env__flap-art', '0 0 260 110', `
  <path class="e-flap" d="M7 2H253Q259 2 256 7L144 102Q130 112 116 102L4 7Q1 2 7 2Z"/>
  <path d="M30 16L76 54" stroke="#fff" stroke-width="5" opacity=".75"/>
  ${dots([[70, 18], [200, 22], [176, 48], [104, 46]], 4.5)}`);
const LINING = svg('env__lining-art', '0 0 260 110', `
  <path class="e-lining" d="M7 108H253Q259 108 256 103L144 8Q130 -2 116 8L4 103Q1 108 7 108Z"/>
  ${dots([[60, 92], [100, 70], [130, 40], [160, 70], [200, 92], [130, 92]], 5)}`);

// Cachet de cire en cœur : bord festonné, creux pressé, reflet.
const SEAL = svg('env__seal-art', '0 0 80 80', `
  <path d="${scallop(40, 31, 12)}" fill="${WAX}"/>
  <circle cx="40" cy="40" r="21" stroke="#c63d64" stroke-width="3"/>
  <g fill="#ff9cb4" stroke-width="2.6">${heart(40, 40, 1.15)}</g>
  <path d="M22 28q4-8 13-11" stroke="#fff" stroke-width="3.5" opacity=".85"/>`);

const SPARK = svg('env__spark', '0 0 40 40', `<path d="M20 2Q21 19 38 20Q21 21 20 38Q19 21 2 20Q19 19 20 2Z" fill="#ffd66b" stroke-width="2.6"/>`);
const LETTER_HEART = svg('env__letter-heart', '0 0 30 26', `<g fill="${WAX}" stroke-width="2.4">${heart(15, 11, 1.25)}</g>`);

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fwd = { fill: 'forwards' };
const fadeOut = (el, duration) => el.animate([{ opacity: 1 }, { opacity: 0 }], { ...fwd, duration });

export async function play(stage, theme) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  stage.innerHTML = `<style>${CSS}</style>
    <div class="env">
      <div class="env__scene">
        <div class="env__body">
          ${BACK}
          <div class="env__letter" aria-hidden="true"><b>Pour toi,</b><span>ma surprise du jour</span>${LETTER_HEART}</div>
          ${POCKET}
          <div class="env__mascot sticker">${MASCOTS[theme.mascot] ?? MASCOTS.ours}</div>
          <div class="env__flap"><div class="env__face">${FLAP}</div><div class="env__face env__face--in" hidden>${LINING}</div></div>
          <button type="button" class="env__seal" aria-label="Ouvrir l’enveloppe">${SEAL}</button>
        </div>
        <div class="env__sparks" aria-hidden="true">${SPARK.repeat(3)}</div>
        <div class="env__confetti" aria-hidden="true"></div>
      </div>
      <p class="env__hint" aria-hidden="true">Décolle le cœur !<small>ou touche l’enveloppe</small></p>
    </div>`;
  const root = stage.querySelector('.env');
  const [scene, body, letter, mascot, flap, front, lining, seal, hint] = ['.env__scene', '.env__body', '.env__letter',
    '.env__mascot', '.env__flap', '.env__face', '.env__face--in', '.env__seal', '.env__hint'].map((s) => root.querySelector(s));

  if (!calm) scene.animate([{ transform: 'translateY(-60px) scale(0.85)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.34,1.56,.64,1)' });
  seal.focus({ preventScroll: true });

  return new Promise((resolve) => {
    let opened = false;
    let drag = null;
    let pos = { x: 0, y: 0 }; // décalage du cachet sous le doigt
    let lift = 0; // degrés du rabat soulevé pendant le glisser

    // Rabat à la verticale : on voit désormais sa doublure, et il passe derrière la lettre.
    function showLining() {
      front.hidden = true;
      lining.hidden = false;
      flap.style.zIndex = 1;
    }

    // Le cachet saute (dans le sens du glisser), le rabat bascule en 3D puis passe derrière la lettre, qui sort.
    async function openFull() {
      const { x, y } = pos;
      const side = x < 0 ? -1 : 1;
      const turn = x * 0.2;
      seal.animate([
        { transform: `translate(${x}px, ${y}px) rotate(${turn}deg)` },
        { transform: `translate(${x * 1.2}px, ${y * 1.2 - 34}px) rotate(${turn}deg) scale(1.2)`, offset: 0.3 },
        { transform: `translate(${x * 1.6 + side * 80}px, ${y * 1.6 + 190}px) rotate(${turn + side * 160}deg) scale(0.7)`, opacity: 0 },
      ], { ...fwd, duration: 560, easing: 'cubic-bezier(.3,0,.7,1)' });
      fadeOut(hint, 200);
      body.animate([{ transform: 'none' }, { transform: 'scale(1.03, 0.97)', offset: 0.4 }, { transform: 'none' }], { duration: 320, easing: 'ease-out' });
      await flap.animate([tilt(lift), tilt(90)], { ...fwd, duration: 280, delay: 160, easing: 'ease-in' }).finished;
      showLining();
      await flap.animate([tilt(90), tilt(180)], { ...fwd, duration: 320, easing: 'cubic-bezier(.25,.8,.35,1.15)' }).finished;
      await letter.animate([{ transform: 'none' }, { transform: RISE }], { ...fwd, duration: 620, easing: 'cubic-bezier(.34,1.45,.64,1)' }).finished;
      letter.animate([{ transform: RISE }, { transform: `${RISE} scale(1.06) rotate(-2deg)` }], { ...fwd, duration: 380, easing: 'cubic-bezier(.34,1.56,.64,1)' });
      mascot.animate([{ transform: 'none' }, { transform: 'translateY(-16px) scale(1.12)', offset: 0.4 }, { transform: 'none' }], { duration: 520, easing: 'ease-out' });
      confetti(root.querySelector('.env__confetti'), theme.palette);
      root.querySelectorAll('.env__spark').forEach((spark, i) => spark.animate([
        { transform: 'scale(0) rotate(-40deg)', opacity: 0 },
        { transform: 'scale(1.15) rotate(10deg)', opacity: 1, offset: 0.4 },
        { transform: 'scale(0.9) rotate(30deg)', opacity: 1, offset: 0.7 },
        { transform: 'scale(0) rotate(60deg)', opacity: 0 },
      ], { duration: 1000, delay: i * 140, easing: 'ease-out' }));
      await wait(1300);
    }

    // Mouvement réduit : seulement des fondus, l'enveloppe se montre ouverte avec sa lettre.
    async function openCalm() {
      [seal, hint].forEach((el) => fadeOut(el, 200));
      letter.animate([{ opacity: 0, transform: RISE }, { opacity: 1, transform: RISE }], { fill: 'both', duration: 320, delay: 160 });
      await fadeOut(front, 160).finished;
      showLining();
      flap.style.transform = tilt(180).transform;
      await lining.animate([{ opacity: 0 }, { opacity: 1 }], { ...fwd, duration: 220 }).finished;
      await wait(900);
    }

    async function open() {
      if (opened) return;
      opened = true;
      drag = null;
      root.classList.remove('is-dragging');
      root.classList.add('env--open');
      try {
        await (calm ? openCalm() : openFull());
        await fadeOut(root, calm ? 160 : 280).finished;
      } catch (err) {
        console.warn(err); // une étape ratée ne doit jamais bloquer la surprise
      } finally {
        stage.replaceChildren();
        resolve();
      }
    }

    function reset() {
      drag = null;
      root.classList.remove('is-dragging');
      if (opened) return;
      pos = { x: 0, y: 0 };
      lift = 0;
      seal.style.transform = '';
      flap.style.transform = '';
    }

    seal.addEventListener('pointerdown', (e) => {
      if (opened) return;
      drag = { x0: e.clientX, y0: e.clientY, moved: 0 };
      seal.setPointerCapture(e.pointerId);
      root.classList.add('is-dragging');
    });
    seal.addEventListener('pointermove', (e) => {
      if (!drag || opened) return;
      const dx = e.clientX - drag.x0;
      const dy = e.clientY - drag.y0;
      drag.moved = Math.hypot(dx, dy);
      pos = { x: dx * 0.7, y: dy * 0.7 };
      lift = Math.min(drag.moved / PULL_PX, 1) * LIFT_DEG;
      seal.style.transform = `translate(${pos.x}px, ${pos.y}px) rotate(${pos.x * 0.2}deg)`;
      flap.style.transform = tilt(lift).transform;
      if (drag.moved > PULL_PX) open();
    });
    seal.addEventListener('pointerup', () => {
      if (!drag) return;
      if (drag.moved >= TAP_SLOP) open(); // un petit glisser suffit ; sinon le click qui suit s'en charge
      else reset();
    });
    seal.addEventListener('pointercancel', reset);
    scene.addEventListener('click', open); // toucher le cachet ou l'enveloppe ; Entrée/Espace sur le bouton
  });
}
