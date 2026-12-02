// Illustrations du calendrier : SVG originaux en ligne, sans taille fixe (le CSS les dimensionne).
// Trait cacao arrondi façon coloriage, joues roses ; le liseré blanc de sticker vient de la classe CSS `.sticker`.

const INK = '#4a2f2b';
const BLUSH = '#ff9cb4';

const svg = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;

// Petits morceaux de visage, posés symétriquement en x1 et x2.
const eye = (x, y) =>
  `<ellipse cx="${x}" cy="${y}" rx="3.3" ry="4.2" fill="${INK}" stroke="none"/><circle cx="${x + 1.2}" cy="${y - 1.6}" r="1.2" fill="#fff" stroke="none"/>`;
const eyes = (x1, x2, y) => eye(x1, y) + eye(x2, y);
const joy = (x1, x2, y) => [x1, x2].map((x) => `<path d="M${x - 5} ${y + 2}q5-6 10 0"/>`).join('');
const blush = (x1, x2, y, fill = BLUSH) => [x1, x2].map((x) =>
  `<ellipse cx="${x}" cy="${y}" rx="5.5" ry="3.4" fill="${fill}" stroke="none" opacity=".8"/>`).join('');
const purr = (x, y) => `<path d="M${x - 5} ${y}q2.5 3 5 0q2.5 3 5 0" stroke-width="2.4"/>`;
const heart = (x, y, s, fill) =>
  `<path d="M${x} ${y + 5}c-4-2.6-6-5-6-7.4a3.2 3.2 0 0 1 6-1.6a3.2 3.2 0 0 1 6 1.6c0 2.4-2 4.8-6 7.4z" transform="translate(${x * (1 - s)} ${y * (1 - s)}) scale(${s})" fill="${fill}" stroke-width="${2 / s}"/>`;
const sparkle = (x, y, r, fill) => `<path d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}z" fill="${fill}" stroke-width="2"/>`;
const bun = (fill) => `<circle cx="50" cy="54" r="36" fill="${fill}"/>`;

/** Mascottes du jour, par clé (voir themes.js). */
export const MASCOTS = {
  ours: svg(`<circle cx="25" cy="30" r="13" fill="#c98f5e"/><circle cx="75" cy="30" r="13" fill="#c98f5e"/><circle cx="25" cy="30" r="6" fill="#f2c9a0" stroke="none"/><circle cx="75" cy="30" r="6" fill="#f2c9a0" stroke="none"/><ellipse cx="50" cy="57" rx="37" ry="33" fill="#d9a273"/><ellipse cx="50" cy="68" rx="14" ry="10.5" fill="#f6dcc0"/><ellipse cx="50" cy="63.5" rx="4.5" ry="3.2" fill="${INK}" stroke="none"/><path d="M50 66.5v2.5" stroke-width="2.4"/>${purr(50, 69)}${eyes(35, 65, 53)}${blush(25, 75, 64)}`),
  chat: svg(`<path d="M9 58l10 2M9 66l10-1M91 58l-10 2M91 66l-10-1" stroke-width="2"/><path d="M17 46L21 13L41 29Q50 26 59 29L79 13L83 46Q90 84 50 86Q10 84 17 46Z" fill="#fbe8d4"/><path d="M25 23l1.5 12 8.5-5zM75 23l-1.5 12-8.5-5z" fill="#ffb9c9" stroke="none"/><path d="M44 36v5M50 33v7M56 36v5" stroke="#e5a36d"/><path d="M47.5 60h5l-2.5 2.6z" fill="#ff8fa8" stroke="none"/>${purr(50, 64)}${eyes(37, 63, 55)}${blush(27, 73, 66)}`),
  lapin: svg(`<ellipse cx="36" cy="28" rx="10" ry="24" fill="#fffaf7" transform="rotate(-10 36 28)"/><ellipse cx="36" cy="31" rx="4.5" ry="15" fill="#ffc2d1" stroke="none" transform="rotate(-10 36 31)"/><ellipse cx="65" cy="30" rx="10" ry="23" fill="#fffaf7" transform="rotate(18 65 30)"/><ellipse cx="65" cy="33" rx="4.5" ry="14" fill="#ffc2d1" stroke="none" transform="rotate(18 65 33)"/><ellipse cx="50" cy="64" rx="34" ry="27" fill="#fffaf7"/><ellipse cx="50" cy="67.5" rx="3" ry="2.2" fill="#ff8fa8" stroke="none"/><path d="M50 69.5v2.5" stroke-width="2.2"/>${purr(50, 72)}${eyes(38, 62, 61)}${blush(28, 72, 70)}`),
  onigiri: svg(`<path d="M50 11Q58 11 64 21L87 61Q94 82 72 87H28Q6 82 13 61L36 21Q42 11 50 11Z" fill="#fffdf8"/><path d="M44 24l3-1M61 33l2 2.5M24 70l2.5-1" stroke="#e7dccb" stroke-width="2.2"/><rect x="35" y="65" width="30" height="22" rx="2" fill="#2f3d36"/><path d="M40 72h6M52 79h7" stroke="#55695e" stroke-width="2"/><path d="M46 52q4 4.5 8 0" stroke-width="2.4"/>${eyes(39, 61, 46)}${blush(30, 70, 54)}`),
  mochi: svg(`<path d="M12 70Q8 40 50 33Q92 40 88 70Q86 86 50 86Q14 86 12 70Z" fill="#fff0f4"/><path d="M50 34Q56 20 70 21Q66 34 50 34Z" fill="#a9d89b"/><path d="M55 31l10-7" stroke-width="1.8"/><path d="M23 56q1-7 8-10" stroke="#fff" stroke-width="3.5"/>${joy(38, 62, 60)}${blush(27, 73, 69)}${purr(50, 69)}`),
  sapin: svg(`<rect x="43" y="77" width="14" height="12" rx="3" fill="#c98f5e"/><path d="M50 17L69 38H61L77 58H68L85 79H15L32 58H23L39 38H31Z" fill="#8fd0a0"/><path d="M50 3l3.2 6.4 7 1-5.1 5 1.2 7-6.3-3.3-6.3 3.3 1.2-7-5.1-5 7-1z" fill="#ffd66b" stroke-width="2.4"/><circle cx="28" cy="73" r="3.5" fill="#ff9cb4" stroke-width="2"/><circle cx="72" cy="73" r="3.5" fill="#ffd66b" stroke-width="2"/><circle cx="50" cy="38" r="3" fill="#94c6ef" stroke-width="2"/><path d="M47 65q3 3.5 6 0" stroke-width="2.4"/>${eyes(42, 58, 58)}${blush(35, 65, 66)}`),
};

/** Cadenas endormi des cases futures (« encore 3 dodos »). */
export const LOCK = svg(`<path d="M33 48V35a17 17 0 0 1 34 0v13" stroke-width="11"/><path d="M33 48V35a17 17 0 0 1 34 0v13" stroke="#e9e4f0" stroke-width="5"/><rect x="20" y="44" width="60" height="46" rx="16" fill="#ffd66b"/><path d="M33 64q5 4 10 0M57 64q5 4 10 0"/>${blush(31, 69, 73)}<ellipse cx="50" cy="76" rx="2.6" ry="3" fill="${INK}" stroke="none"/><path d="M74 8h8l-8 9h8M87 22h5l-5 6h5" stroke-width="2.6"/>`);

/** Tampon des cases déjà ouvertes : fleur hanamaru (花丸, le « très bien » des maîtresses japonaises). */
export const STAMP = svg(`<g transform="rotate(-12 50 50)" fill="#ef6f8a" stroke="none" opacity=".92">${[[74, 50], [62, 70.8], [38, 70.8], [26, 50], [38, 29.2], [62, 29.2]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="16"/>`).join('')}<circle cx="50" cy="50" r="23"/><path d="M52 50a2 2 0 0 0-4 0a4 4 0 0 0 8 0a6 6 0 0 0-12 0a8 8 0 0 0 16 0a10 10 0 0 0-20 0" stroke="#fff" stroke-width="3.2" fill="none"/></g>`);

/** Stickers de réaction proposés sous la surprise. */
export const REACTIONS = [
  { id: 'coeur', label: 'Je t’aime', svg: svg(`<path d="M50 87C21 68 8 52 13 35C18 18 41 17 50 32C59 17 82 18 87 35C92 52 79 68 50 87Z" fill="#ff8fab"/>${joy(38, 62, 46)}${blush(31, 69, 56, '#ffd3de')}<path d="M45 55q5 5 10 0" stroke-width="2.4"/>`) },
  { id: 'calin', label: 'Câlin', svg: svg(`<circle cx="57" cy="41" r="8" fill="#c98f5e"/><circle cx="83" cy="43" r="8" fill="#c98f5e"/>${heart(48, 22, 1.4, '#ff8fab')}<ellipse cx="30" cy="64" rx="23" ry="22" fill="#fff0f4"/>${joy(24, 36, 61)}${blush(18, 41, 69)}<ellipse cx="70" cy="63" rx="24" ry="23" fill="#d9a273"/>${joy(64, 77, 60)}${blush(59, 82, 68)}`) },
  { id: 'fondu', label: 'Je fonds', svg: svg(`<path d="M16 52Q16 18 50 18Q84 18 84 52V70Q84 78 78 78Q72 78 72 84Q72 92 66 92Q60 92 60 84V80Q60 76 54 78Q48 80 46 86Q44 91 38 89Q34 87 34 81Q32 76 26 78Q16 80 16 70Z" fill="#ffb3c7"/>${heart(38, 46, 1.2, '#e8476f')}${heart(62, 46, 1.2, '#e8476f')}${blush(28, 72, 58, '#ff8aa8')}<path d="M43 62q3.5-3 7 0q3.5 3 7 0" stroke-width="2.4"/>`) },
  { id: 'emue', label: 'Émue', svg: svg(`${bun('#fff6e8')}<path d="M33 56q-2 10 0 22M67 56q2 10 0 22" stroke="#8ec8f0" stroke-width="5"/>${joy(33, 67, 50)}${blush(24, 76, 60)}<path d="M41 63q9 12 18 0z" fill="#c4505f"/>`) },
  { id: 'rire', label: 'Trop drôle', svg: svg(`${bun('#ffe9a8')}<path d="M31 46l9 5-9 5M69 46l-9 5 9 5"/>${blush(25, 75, 62)}<path d="M38 62h24q0 15-12 15q-12 0-12-15z" fill="#c4505f"/><path d="M82 30q5 7 0 11q-5-4 0-11z" fill="#a6d8f5" stroke-width="2"/>`) },
  { id: 'bisou', label: 'Bisou', svg: svg(`${bun('#ffd6e0')}<path d="M33 52q5-5 10 0"/>${eye(62, 50)}${blush(28, 72, 61, '#ff8fab')}<path d="M49 60q6 2.5 0 5q6 2.5 0 5" stroke-width="2.6"/>${heart(80, 22, 1.5, '#ff6f93')}`) },
  { id: 'waouh', label: 'Waouh', svg: svg(`${bun('#e6dbff')}${sparkle(37, 50, 8, '#ffcf4d')}${sparkle(63, 50, 8, '#ffcf4d')}${blush(26, 74, 63)}<ellipse cx="50" cy="69" rx="5" ry="6" fill="#c4505f"/><path d="M14 16v12M8 22h12M86 76v10M81 81h10" stroke="#e0a800" stroke-width="3"/>`) },
  { id: 'mignon', label: 'Trop mignon', svg: svg(`${[[50, 28], [72.8, 44.6], [64.1, 71.4], [35.9, 71.4], [27.2, 44.6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="16" fill="#ffc4d6"/>`).join('')}<circle cx="50" cy="52" r="20" fill="#fff6f8"/>${eyes(43, 57, 49)}${blush(38, 62, 57)}${purr(50, 57)}`) },
];
