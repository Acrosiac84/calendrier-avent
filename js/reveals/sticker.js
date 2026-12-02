// Mécanique « sticker » : décoller un grand sticker de sa planche (tirer le coin, ou toucher), il s'envole dans sa collection.
// Contrat des mécaniques : play(stage, theme) résout quand l'animation est finie et la scène vidée.
import { MASCOTS, REACTIONS } from '../stickers.js';
import { confetti } from './cadeau.js';

const INK = '#4a2f2b';
const S = 248; // côté du sticker (px)
const MINI = 56; // le même, rangé dans la collection
const CORNER = { x: 0.67 * S, y: 0.84 * S }; // coin soulevé : bord bas droit de la découpe (ours, lapin, chat)
const DIAG = { x: -0.451, y: -0.892 }; // on le décolle vers le haut, un peu à gauche (unitaire)
const REST_LIFT = 20; // coin à peine soulevé au repos (px)
const PEEL_AT = 0.6 * S; // au-delà de 60 % du glisser, il part tout seul
const FULL = 0.9 * S; // pli passé au-delà du bord opposé : tout le sticker est décollé
const TAP_SLOP = 12; // en dessous, c'est un simple toucher (géré par click)
const BOX = [{ x: 0, y: 0 }, { x: S, y: 0 }, { x: S, y: S }, { x: 0, y: S }];

// Repères (px) : planche 320 × 330, sticker posé en (36, 34) ; le coin soulevé tombe en (202, 242) dans la planche.
const CSS = `
.stk { display: grid; justify-items: center; gap: 14px; padding: 12px 16px; touch-action: none; }
.stk__album {
  position: relative; display: flex; align-items: center; gap: 12px; padding: 6px 22px 6px 6px;
  border: 2px solid var(--ink); border-radius: 999px; background: var(--surface);
  box-shadow: 0 4px 0 color-mix(in srgb, var(--ink) 14%, transparent);
}
.stk.is-landed .stk__album { z-index: 3; }
.stk__slot { position: relative; flex: none; width: 68px; height: 68px; border: 2.5px dashed color-mix(in srgb, var(--ink) 45%, transparent); border-radius: 50%; background: var(--soft); }
.stk__ghost, .stk__hole span, .stk__flap, .stk__free { -webkit-mask: var(--stk-sil) 0 0 / 100% 100% no-repeat; mask: var(--stk-sil) 0 0 / 100% 100% no-repeat; }
.stk__ghost { position: absolute; inset: 5px; background: color-mix(in srgb, var(--ink) 13%, transparent); }
.stk__mini { position: absolute; left: 50%; top: 50%; width: ${MINI}px; height: ${MINI}px; margin: -${MINI / 2}px 0 0 -${MINI / 2}px; opacity: 0; transform: rotate(-6deg); }
.stk__mini, .stk__front, .stk__free.is-front { background: var(--stk-front) 0 0 / 100% 100% no-repeat; }
.stk__confetti { position: absolute; left: 50%; top: 50%; pointer-events: none; }
.stk__confetti span { position: absolute; left: -7px; top: -7px; width: 14px; height: 14px; border: 2px solid ${INK}; }
.stk__title { margin: 0; font-family: var(--font-title); font-size: 1.2rem; line-height: 1.15; }
.stk__title small { display: block; margin-top: 2px; font-family: var(--font-body); font-weight: 700; font-size: 0.85rem; }
.stk__sheet {
  width: 320px; height: 330px; padding: 0; perspective: 900px;
  background: repeating-linear-gradient(-45deg, transparent 0 13px, color-mix(in srgb, var(--soft) 50%, transparent) 13px 15px), var(--surface);
}
.stk__deco { position: absolute; }
.stk__deco--a { left: 14px; bottom: 12px; width: 52px; height: 52px; transform: rotate(-14deg); }
.stk__deco--b { right: 12px; top: 16px; width: 44px; height: 44px; transform: rotate(12deg); }
.stk__deco--c { right: 22px; bottom: 18px; width: 30px; height: 30px; transform: rotate(8deg); }
.stk__hole, .stk__peel, .stk__free { position: absolute; left: 36px; top: 34px; width: ${S}px; height: ${S}px; }
/* Trou laissé sur la planche : papier glacé plus pâle, cerné d'un fil (le filtre reste sur l'enveloppe, le masque l'effacerait). */
.stk__hole { filter: drop-shadow(1px 0 0 var(--rim)) drop-shadow(-1px 0 0 var(--rim)) drop-shadow(0 1px 0 var(--rim)) drop-shadow(0 -1px 0 var(--rim)); --rim: color-mix(in srgb, var(--ink) 22%, transparent); }
.stk__hole span { position: absolute; inset: 0; background: color-mix(in srgb, var(--soft) 45%, var(--surface)); }
.stk__peel {
  z-index: 1; padding: 0; border: 0; border-radius: 42%; background: none; overflow: visible;
  cursor: grab; touch-action: none; -webkit-user-select: none; user-select: none;
}
.stk__peel:focus-visible { outline-offset: 2px; }
.stk.is-dragging .stk__peel { cursor: grabbing; }
.stk__peel span { position: absolute; inset: 0; pointer-events: none; }
.stk__flapbox { transform-origin: 0 0; }
.stk__arrow { position: absolute; left: 212px; top: 226px; z-index: 2; width: 46px; height: 46px; overflow: visible; pointer-events: none; animation: stk-blink 1.6s ease-in-out infinite; transition: opacity 200ms; }
.stk.is-dragging .stk__arrow, .stk.is-peeled .stk__arrow { opacity: 0; animation: none; }
/* Le sticker en vol : dos (masque + dégradé du rabat) tant qu'il est retourné, face avant une fois de chant. */
.stk__free { z-index: 4; visibility: hidden; pointer-events: none; }
.stk__free.is-front { -webkit-mask: none; mask: none; filter: drop-shadow(0 10px 8px color-mix(in srgb, ${INK} 30%, transparent)); }
.stk__yay {
  position: absolute; left: 0; right: 0; top: 112px; z-index: 5; margin: 0; opacity: 0; pointer-events: none;
  font-family: var(--font-title); font-size: 2rem; line-height: 1.15; text-align: center;
  text-shadow: 0 2px 0 var(--surface), 0 -2px 0 var(--surface), 2px 0 0 var(--surface), -2px 0 0 var(--surface);
}
.stk__hint { margin: 0; font-family: var(--font-title); font-size: 1.6rem; line-height: 1.2; text-align: center; animation: stk-hop 1.4s ease-in-out infinite; }
.stk__hint small { display: block; font-family: var(--font-body); font-weight: 700; font-size: 0.95rem; }
@keyframes stk-hop { 50% { transform: translateY(-5px); } }
@keyframes stk-blink { 50% { opacity: 0.4; } }
`;

// Le sticker en image : la mascotte (100 × 100) au centre d'un carré de 120, avec sa découpe.
// Découpe = alpha flouté puis seuillé net (pente 200) : un liseré blanc arrondi d'environ 7 unités, bordé d'un fil crème.
const CUT = (result) => `<feGaussianBlur in="SourceAlpha" stdDeviation="3.5" result="b"/>
  <feComponentTransfer in="b" result="${result}"><feFuncA type="linear" slope="200" intercept="-4"/></feComponentTransfer>`;
const image = (filter, mascot) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
  <defs><filter id="f" filterUnits="userSpaceOnUse" x="0" y="0" width="120" height="120" color-interpolation-filters="sRGB">${filter}</filter></defs>
  <g filter="url(#f)">${mascot.replace('<svg ', '<svg x="10" y="10" width="100" height="100" ')}</g></svg>`)}`;
const FRONT = `${CUT('o')}
  <feComponentTransfer in="b" result="i"><feFuncA type="linear" slope="200" intercept="-7"/></feComponentTransfer>
  <feFlood flood-color="#e8dac6"/><feComposite in2="o" operator="in" result="oc"/>
  <feFlood flood-color="#fff"/><feComposite in2="i" operator="in" result="ic"/>
  <feMerge><feMergeNode in="oc"/><feMergeNode in="ic"/><feMergeNode in="SourceGraphic"/></feMerge>`;
const SILHOUETTE = CUT('o'); // même contour extérieur, en noir : sert de masque (dos, trou dans la planche, place dans l'album)

const ARROW = `<svg class="stk__arrow" viewBox="0 0 48 48" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
  <path d="M38 44C40 28 32 14 14 8M22 3L13 8L19 16" stroke="${INK}" stroke-width="8"/>
  <path d="M38 44C40 28 32 14 14 8M22 3L13 8L19 16" stroke="#fff" stroke-width="3.5"/></svg>`;
const SPARKLE = `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><path d="M50 8Q54 46 92 50Q54 54 50 92Q46 54 8 50Q46 46 50 8Z" fill="#ffd66b" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/></svg>`;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fwd = { fill: 'forwards' };
const dot = (a, b) => a.x * b.x + a.y * b.y;
const along = (p, v, k) => ({ x: p.x + v.x * k, y: p.y + v.y * k });
const turn = (v, deg) => {
  const r = (deg * Math.PI) / 180;
  return { x: v.x * Math.cos(r) - v.y * Math.sin(r), y: v.x * Math.sin(r) + v.y * Math.cos(r) };
};
const backOut = (k) => 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2; // ressort : dépasse un peu puis revient
const smooth = (k) => k * k * (3 - 2 * k);

/** Partie du carré du sticker où f(p) >= 0 (Sutherland-Hodgman sur une seule droite). */
function half(f) {
  const out = [];
  BOX.forEach((a, i) => {
    const b = BOX[(i + 1) % BOX.length];
    const fa = f(a);
    const fb = f(b);
    if (fa >= 0) out.push(a);
    if (fa >= 0 !== fb >= 0) out.push(along(a, { x: b.x - a.x, y: b.y - a.y }, fa / (fa - fb)));
  });
  // Moins de 3 points : polygone vide (un clip-path invalide montrerait tout).
  return out.length < 3 ? 'polygon(0 0, 0 0, 0 0)' : `polygon(${out.map((p) => `${p.x.toFixed(1)}px ${p.y.toFixed(1)}px`).join(', ')})`;
}

/**
 * Coin tiré en P : le pli est la médiatrice du coin et du doigt. La partie collée garde ce qui est au-delà du pli ;
 * le rabat (dos blanc) est la partie côté coin, retournée par symétrie autour du pli, avec son ombre portée.
 */
function fold({ front, flapbox, flap }, P) {
  const v = { x: P.x - CORNER.x, y: P.y - CORNER.y };
  const d = Math.hypot(v.x, v.y) || 1;
  const u = { x: v.x / d, y: v.y / d };
  const k = dot(CORNER, u) + d / 2; // pli : p·u = k
  front.style.clipPath = half((p) => dot(p, u) - k);
  flap.style.clipPath = half((p) => k - dot(p, u));
  flapbox.style.transform = `matrix(${1 - 2 * u.x * u.x}, ${-2 * u.x * u.y}, ${-2 * u.x * u.y}, ${1 - 2 * u.y * u.y}, ${2 * k * u.x}, ${2 * k * u.y})`;
  // Dos (repère du rabat avant la symétrie) : pli ombré, reflet de la courbure, pointe qui s'éloigne de la planche.
  const depth = d / 2;
  const at = dot({ x: S / 2, y: S / 2 }, u) - k + (S * (Math.abs(u.x) + Math.abs(u.y))) / 2;
  flap.style.backgroundImage = `linear-gradient(${Math.atan2(-u.x, u.y)}rad, #d8c6ac ${at - 1}px, #fffaf2 ${at + 4}px, #f6ecdf ${at + Math.max(12, depth * 0.5)}px, #e6d6bf ${at + depth}px)`;
  // Ombre voulue vers le bas à droite ; filtre exprimé dans le repère retourné, d'où la même symétrie.
  const lift = Math.min(1, depth / 40);
  const w = { x: 3 * lift, y: 8 * lift };
  const wu = 2 * dot(w, u);
  flapbox.style.filter = `drop-shadow(${(w.x - wu * u.x).toFixed(1)}px ${(w.y - wu * u.y).toFixed(1)}px ${(3 + 5 * lift).toFixed(1)}px rgb(74 47 43 / ${(0.2 + 0.15 * lift).toFixed(2)}))`;
  return { u, k };
}

/** Anime k de 0 à 1 image par image ; se termine quand même si les images ne viennent pas. */
function tween(ms, frame) {
  return new Promise((done) => {
    const start = performance.now();
    let over = false;
    const finish = () => {
      if (over) return;
      over = true;
      frame(1);
      done();
    };
    setTimeout(finish, ms + 300);
    const step = (now) => {
      if (over) return;
      const k = Math.min(1, Math.max(0, (now - start) / ms));
      if (k >= 1) return finish();
      frame(k);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

export function play(stage, theme) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mascot = MASCOTS[theme.mascot] ?? MASCOTS.ours;
  const deco = (id) => REACTIONS.find((r) => r.id === id).svg;
  stage.innerHTML = `<style>${CSS}</style>
    <div class="stk">
      <div class="stk__album" aria-hidden="true">
        <span class="stk__slot"><span class="stk__ghost"></span><span class="stk__mini"></span><span class="stk__confetti"></span></span>
        <p class="stk__title">Ta collection<small>sa place est prête</small></p>
      </div>
      <div class="stk__sheet card card--washi">
        <span class="stk__deco stk__deco--a sticker">${deco('coeur')}</span>
        <span class="stk__deco stk__deco--b sticker">${deco('mignon')}</span>
        <span class="stk__deco stk__deco--c sticker">${SPARKLE}</span>
        <span class="stk__hole"><span></span></span>
        <button type="button" class="stk__peel" aria-label="Décoller le sticker">
          <span class="stk__front"></span><span class="stk__flapbox"><span class="stk__flap"></span></span>
        </button>
        ${ARROW}
        <div class="stk__free" aria-hidden="true"></div>
        <p class="stk__yay" aria-hidden="true">Hop, dans<br>ta collection !</p>
      </div>
      <p class="stk__hint" aria-hidden="true">Décolle le sticker !<small>tire le coin vers le haut, ou touche-le</small></p>
    </div>`;
  const root = stage.querySelector('.stk');
  root.style.setProperty('--stk-front', `url("${image(FRONT, mascot)}")`);
  root.style.setProperty('--stk-sil', `url("${image(SILHOUETTE, mascot)}")`);
  const [album, slot, mini, sheet, peelBtn, front, flapbox, flap, arrow, free, yay, hint] = ['.stk__album', '.stk__slot',
    '.stk__mini', '.stk__sheet', '.stk__peel', '.stk__front', '.stk__flapbox', '.stk__flap', '.stk__arrow', '.stk__free',
    '.stk__yay', '.stk__hint'].map((s) => root.querySelector(s));
  const layers = { front, flapbox, flap };

  if (!calm) {
    album.animate([{ transform: 'translateY(-30px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'ease-out' });
    sheet.animate([{ transform: 'translateY(-60px) scale(0.85)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.34,1.56,.64,1)' });
  }
  peelBtn.focus({ preventScroll: true });

  return new Promise((resolve) => {
    const restP = along(CORNER, DIAG, REST_LIFT);
    const t0 = performance.now();
    let P = restP; // position du coin tiré, dans le repère du sticker
    let drawn = null;
    let drag = null;
    let spring = null;
    let peeled = false;
    let lastDrag = -Infinity;
    let raf = 0;

    const draw = (p) => {
      if (drawn && drawn.x === p.x && drawn.y === p.y) return;
      drawn = p;
      fold(layers, p);
    };
    // Jamais en deçà du coin : sinon le pli basculerait de l'autre côté.
    const keepOut = (p) => {
      const ahead = dot({ x: p.x - CORNER.x, y: p.y - CORNER.y }, DIAG);
      return ahead >= 4 ? p : along(p, DIAG, 4 - ahead);
    };
    // Au repos, le coin frétille toutes les 2,6 s pour l'inviter à le tirer.
    const idle = (now) => {
      const t = (now - t0 - 900) % 2600;
      if (t < 0 || t > 900) return restP;
      const k = t / 900;
      return along(CORNER, turn(DIAG, 12 * Math.sin(k * 2 * Math.PI) * (1 - k)), REST_LIFT + 16 * Math.sin(k * 3 * Math.PI) * (1 - k));
    };
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      if (drag) return; // pointermove dessine
      if (spring) {
        const k = Math.min(1, (now - spring.t) / 420);
        const e = 1 - backOut(k);
        P = keepOut({ x: restP.x + (spring.from.x - restP.x) * e, y: restP.y + (spring.from.y - restP.y) * e });
        if (k >= 1) spring = null;
      } else P = idle(now);
      draw(P);
    };
    draw(P);
    if (!calm) raf = requestAnimationFrame(tick);

    // Le sticker décollé (dos visible, retourné comme le rabat) se retourne en vol et se pose dans l'album.
    async function fly() {
      const end = along(CORNER, DIAG, 2 * FULL);
      const from = P;
      await tween(300, (k) => draw((P = { x: from.x + (end.x - from.x) * smooth(k), y: from.y + (end.y - from.y) * smooth(k) })));
      const { u, k } = fold(layers, end);
      const c = { x: S / 2, y: S / 2 };
      const start = along({ x: 0, y: 0 }, u, -2 * (dot(c, u) - k)); // déplacement du centre par la symétrie du pli
      const a0 = (2 * Math.atan2(u.y, u.x) * 180) / Math.PI;
      const spin = (((a0 + 6) % 360) + 360) % 360;
      const a1 = a0 - (spin < 60 ? spin + 360 : spin); // petite vrille, posé de travers à -6°
      const box = peelBtn.getBoundingClientRect();
      const target = slot.getBoundingClientRect();
      const goal = { x: target.left + target.width / 2 - box.left - c.x, y: target.top + target.height / 2 - box.top - c.y };
      const pose = (t, a, y, sc) => `translate(${t.x}px, ${t.y}px) rotate(${a}deg) rotateY(${y}deg) scale(${sc})`;
      const rise = { x: 0, y: -46 }; // au-dessus de la planche, la mascotte face à elle
      const edge = pose({ x: (start.x + rise.x) / 2, y: (start.y + rise.y) / 2 }, (a0 + a1 + 18) / 2, 90, 0.91);
      // rotateY(180) d'un élément plat montre son contenu en miroir : exactement le rabat retourné par le pli.
      free.style.backgroundImage = flap.style.backgroundImage;
      free.style.visibility = 'visible';
      peelBtn.style.visibility = 'hidden';
      await free.animate([{ transform: pose(start, a0, 180, 1) }, { transform: edge }], { ...fwd, duration: 170, easing: 'ease-in' }).finished;
      free.style.backgroundImage = '';
      free.classList.add('is-front'); // de chant : on passe à la face avant, invisible au moment du changement
      await free.animate([
        { transform: edge },
        { transform: pose(rise, a1 + 18, 0, 0.82), offset: 0.3 },
        { transform: pose(goal, a1, 0, MINI / S) },
      ], { ...fwd, duration: 600, easing: 'cubic-bezier(.25,.7,.35,1)' }).finished;
      free.style.visibility = 'hidden';
      mini.style.opacity = '1';
      root.classList.add('is-landed');
      mini.animate([
        { transform: 'rotate(-6deg) scale(1)' }, { transform: 'rotate(-6deg) scale(1.32)', offset: 0.35 },
        { transform: 'rotate(-6deg) scale(0.93)', offset: 0.7 }, { transform: 'rotate(-6deg) scale(1)' },
      ], { duration: 400, easing: 'ease-out' });
      slot.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)', offset: 0.35 }, { transform: 'scale(1)' }], { duration: 400, easing: 'ease-out' });
      confetti(root.querySelector('.stk__confetti'), theme.palette);
      await yay.animate([{ opacity: 0, transform: 'scale(0.5) rotate(-6deg)' }, { opacity: 1, transform: 'scale(1) rotate(-3deg)' }],
        { ...fwd, duration: 420, delay: 80, easing: 'cubic-bezier(.34,1.56,.64,1)' }).finished;
      await wait(750);
    }

    async function quiet() {
      [peelBtn, arrow].forEach((el) => el.animate([{ opacity: 1 }, { opacity: 0 }], { ...fwd, duration: 200 }));
      mini.animate([{ opacity: 0 }, { opacity: 1 }], { ...fwd, duration: 260, delay: 120 });
      await yay.animate([{ opacity: 0 }, { opacity: 1 }], { ...fwd, duration: 260, delay: 120 }).finished;
      await wait(700);
    }

    async function peel() {
      if (peeled) return;
      peeled = true;
      drag = null;
      spring = null;
      cancelAnimationFrame(raf);
      root.classList.remove('is-dragging');
      root.classList.add('is-peeled');
      hint.animate([{ opacity: 1 }, { opacity: 0 }], { ...fwd, duration: 200 });
      try {
        await (calm ? quiet() : fly());
      } catch (err) {
        console.warn(err); // une étape ratée ne doit jamais bloquer la surprise
      }
      await root.animate([{ opacity: 1 }, { opacity: 0 }], { ...fwd, duration: calm ? 160 : 280 }).finished.catch(() => {});
      stage.replaceChildren();
      resolve();
    }

    peelBtn.addEventListener('pointerdown', (e) => {
      if (peeled) return;
      drag = { x: e.clientX, y: e.clientY, from: P, moved: 0 };
      spring = null;
      peelBtn.setPointerCapture(e.pointerId);
      root.classList.add('is-dragging');
    });
    peelBtn.addEventListener('pointermove', (e) => {
      if (!drag || peeled) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
      draw((P = keepOut({ x: drag.from.x + dx, y: drag.from.y + dy })));
      if (dot({ x: P.x - CORNER.x, y: P.y - CORNER.y }, DIAG) >= PEEL_AT) peel();
    });
    const letGo = () => {
      if (!drag) return;
      if (drag.moved >= TAP_SLOP) lastDrag = performance.now();
      drag = null;
      root.classList.remove('is-dragging');
      if (calm) draw((P = restP));
      else spring = { t: performance.now(), from: P };
    };
    peelBtn.addEventListener('pointerup', letGo);
    peelBtn.addEventListener('pointercancel', letGo);
    // Toucher le sticker, ou Entrée/Espace sur le bouton ; le click qui suit un glisser relâché trop tôt est ignoré.
    peelBtn.addEventListener('click', () => {
      if (performance.now() - lastDrag > 400) peel();
    });
  });
}
