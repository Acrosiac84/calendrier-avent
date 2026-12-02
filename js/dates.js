import { YEAR, DAYS } from './config.js';

const paris = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Europe/Paris',
  year: 'numeric', month: 'numeric', day: 'numeric',
  hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23',
});

// Date et heure murales à Paris pour un instant donné.
function parisParts(date) {
  return Object.fromEntries(paris.formatToParts(date).map(({ type, value }) => [type, Number(value)]));
}

/** Instant où la case `day` s'ouvre : `day` décembre YEAR à 00:00, heure de Paris. */
export function unlockAt(day) {
  const guess = Date.UTC(YEAR, 11, day);
  const p = parisParts(new Date(guess));
  const offset = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - guess;
  return new Date(guess - offset);
}

/** Jour de décembre YEAR à Paris : 0 avant le 1er, DAYS + 1 après le dernier jour. */
export function currentDay(now = new Date()) {
  const { year, month, day } = parisParts(now);
  if (year < YEAR || (year === YEAR && month < 12)) return 0;
  if (year > YEAR || day > DAYS) return DAYS + 1;
  return day;
}

export function isUnlocked(day, now = new Date()) {
  return currentDay(now) >= day;
}

/** Nuits avant l'ouverture (« encore 3 dodos ») ; 0 si la case est ouverte. */
export function sleepsUntil(day, now = new Date()) {
  return Math.max(0, day - currentDay(now));
}
