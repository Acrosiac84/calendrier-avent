// Ambiance de chaque jour : palette pastel, mascotte (clé de MASCOTS) et mécanique d'ouverture.

/** Mécaniques d'ouverture prévues (une animation par nom dans la page de la surprise). */
export const REVEALS = ['cadeau', 'gashapon', 'enveloppe', 'grattage', 'omikuji', 'sticker', 'coloriage', 'bento'];

// --ink reste lisible (AA) sur bg, surface, accent et soft : vérifié par tests/unit/themes.test.mjs.
const PALETTES = {
  fraise: { bg: '#ffe8ef', surface: '#fffafb', accent: '#ff9eb9', ink: '#5c2a3a', soft: '#ffd0de' },
  matcha: { bg: '#e6f2df', surface: '#fafdf5', accent: '#a3d392', ink: '#2e4a2a', soft: '#cfe8c3' },
  ramune: { bg: '#e2effa', surface: '#f8fbff', accent: '#94c6ef', ink: '#22405f', soft: '#cbe2f6' },
  ube: { bg: '#eee6fa', surface: '#fcfaff', accent: '#c3a9ee', ink: '#42306b', soft: '#dccef5' },
  kinako: { bg: '#fbebd8', surface: '#fffaf2', accent: '#f4bb85', ink: '#57381f', soft: '#f4d9ba' },
  yuzu: { bg: '#fff4d2', surface: '#fffdf3', accent: '#ffd36a', ink: '#574112', soft: '#fbe6a2' },
};

// Jour N = ligne N. Chaque mécanique revient 3 fois, jamais deux jours de suite ; le 24, un cadeau sous le sapin.
const PLAN = [
  ['fraise', 'ours', 'cadeau'],
  ['ramune', 'lapin', 'gashapon'],
  ['kinako', 'chat', 'enveloppe'],
  ['matcha', 'onigiri', 'grattage'],
  ['ube', 'mochi', 'omikuji'],
  ['yuzu', 'ours', 'sticker'],
  ['fraise', 'sapin', 'coloriage'],
  ['ramune', 'chat', 'bento'],
  ['matcha', 'lapin', 'cadeau'],
  ['kinako', 'mochi', 'enveloppe'],
  ['ube', 'ours', 'gashapon'],
  ['yuzu', 'onigiri', 'coloriage'],
  ['fraise', 'chat', 'omikuji'],
  ['matcha', 'sapin', 'grattage'],
  ['ramune', 'mochi', 'bento'],
  ['kinako', 'lapin', 'sticker'],
  ['ube', 'chat', 'gashapon'],
  ['yuzu', 'ours', 'coloriage'],
  ['fraise', 'onigiri', 'enveloppe'],
  ['ramune', 'sapin', 'bento'],
  ['kinako', 'mochi', 'grattage'],
  ['matcha', 'lapin', 'omikuji'],
  ['ube', 'ours', 'sticker'],
  ['fraise', 'sapin', 'cadeau'],
];

/** Thème du jour ; avant le 1er ou après le 24, celui du jour le plus proche. */
export function themeFor(day) {
  const [palette, mascot, reveal] = PLAN[Math.min(Math.max(day, 1), PLAN.length) - 1];
  return { palette: { ...PALETTES[palette] }, mascot, reveal };
}
