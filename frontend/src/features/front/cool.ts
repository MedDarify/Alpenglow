/** The warmth of one customer while nobody talks to them. The same sum as in the back end, core/warmth.rs. */
export const MOST = 90;
const ANSWERS = 100; // always within a day
/** How many days before the last talk the others were. */
const TALKS = [0, 14, 38];

export function cool(quiet: number) {
  const recent = Math.round(100 * 0.5 ** (quiet / 21));
  const talks = [0, 45, 70, 88][TALKS.filter((ago) => ago + quiet < 90).length];
  return Math.floor((recent * 5 + ANSWERS * 3 + talks * 2 + 5) / 10);
}
