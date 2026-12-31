/** The people of the sample have a face that was chosen. Everybody else gets one from their name. */
const CHOSEN: Record<string, string> = { "Maya Lindqvist": "Luna", "Idris Okonjo": "Kai", "Clara Voss": "Sophia", "Mateo Ferrer": "Tess", "Yuki Tanabe": "Kira", "Owen Pryce": "Oliver" };
const TINTS = ["#ffd9c9", "#d6e6ff", "#d3f0e0", "#ffe9b0", "#e5dcff", "#ffd6e4", "#cfeef2"];

/** A number from a name, always the same one. */
export function numberOf(name: string) {
  let n = 7;
  for (const c of name) n = (n * 31 + c.codePointAt(0)!) >>> 0;
  return n;
}
export const seedOf = (name: string) => CHOSEN[name] ?? name;
export const tintOf = (name: string) => TINTS[numberOf(name) % TINTS.length];
export const faceOf = (name: string) => `/face/${encodeURIComponent(name)}`;

/** The two colours of the drawn logo of a company, and which of the shapes it is. */
const PAIRS = [
  ["#ff6b4a", "#ffd9cc"],
  ["#2f6bff", "#cfe0ff"],
  ["#0f9d6b", "#c6f0dc"],
  ["#f2a100", "#ffeab8"],
  ["#8757f0", "#e3d8ff"],
  ["#e5397f", "#ffd3e4"],
  ["#0b8fa8", "#c8eef5"],
  ["#3b4663", "#dbe1f0"],
];
export const SHAPES = 8;
export function markOf(company: string) {
  const n = numberOf(`${company}x`);
  const [ink, ground] = PAIRS[n % PAIRS.length];
  return { ink, ground, shape: (n >>> 5) % SHAPES };
}
