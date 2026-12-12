export const AVATAR_COLORS = [
  '#ff4d4d', // Red
  '#ff944d', // Orange
  '#ffd633', // Yellow
  '#8cd943', // Lime
  '#2ecc71', // Green
  '#1abc9c', // Teal
  '#38bdf8', // Sky Blue
  '#3b82f6', // Blue
  '#8b5cf6', // Purple
  '#ec4899', // Pink
  '#a16207', // Brown
  '#e2e8f0'  // Silver
];

const EYES_SVGS = [
  // 0: Classic shine eyes
  `<circle cx="36" cy="43" r="5.5" fill="#222"/><circle cx="64" cy="43" r="5.5" fill="#222"/>
   <circle cx="34" cy="41" r="2" fill="#fff"/><circle cx="62" cy="41" r="2" fill="#fff"/>`,
  // 1: Big cartoon eyes
  `<circle cx="36" cy="43" r="8" fill="#fff" stroke="#222" stroke-width="2.5"/>
   <circle cx="64" cy="43" r="8" fill="#fff" stroke="#222" stroke-width="2.5"/>
   <circle cx="37.5" cy="43.5" r="4" fill="#222"/><circle cx="65.5" cy="43.5" r="4" fill="#222"/>
   <circle cx="36" cy="41.5" r="1.5" fill="#fff"/><circle cx="64" cy="41.5" r="1.5" fill="#fff"/>`,
  // 2: Happy squint (^ ^)
  `<path d="M 28 45 Q 36 35 44 45" fill="none" stroke="#222" stroke-width="4" stroke-linecap="round"/>
   <path d="M 56 45 Q 64 35 72 45" fill="none" stroke="#222" stroke-width="4" stroke-linecap="round"/>`,
  // 3: Wink
  `<circle cx="36" cy="43" r="5.5" fill="#222"/><circle cx="34" cy="41" r="2" fill="#fff"/>
   <path d="M 56 44 Q 64 37 72 44" fill="none" stroke="#222" stroke-width="4" stroke-linecap="round"/>`,
  // 4: Sunglasses
  `<rect x="23" y="36" width="24" height="14" rx="4" fill="#111" stroke="#222" stroke-width="2.5"/>
   <rect x="53" y="36" width="24" height="14" rx="4" fill="#111" stroke="#222" stroke-width="2.5"/>
   <line x1="47" y1="42" x2="53" y2="42" stroke="#222" stroke-width="3.5"/>
   <line x1="27" y1="39" x2="33" y2="45" stroke="rgba(255,255,255,0.45)" stroke-width="2.5" stroke-linecap="round"/>
   <line x1="57" y1="39" x2="63" y2="45" stroke="rgba(255,255,255,0.45)" stroke-width="2.5" stroke-linecap="round"/>`,
  // 5: Nerd glasses
  `<circle cx="36" cy="43" r="10" fill="rgba(255,255,255,0.65)" stroke="#222" stroke-width="3"/>
   <circle cx="64" cy="43" r="10" fill="rgba(255,255,255,0.65)" stroke="#222" stroke-width="3"/>
   <line x1="46" y1="43" x2="54" y2="43" stroke="#222" stroke-width="3"/>
   <circle cx="36" cy="43" r="3.5" fill="#222"/><circle cx="64" cy="43" r="3.5" fill="#222"/>`,
  // 6: Angry brows
  `<circle cx="36" cy="45" r="4.8" fill="#222"/><circle cx="64" cy="45" r="4.8" fill="#222"/>
   <line x1="27" y1="35" x2="43" y2="40" stroke="#222" stroke-width="4" stroke-linecap="round"/>
   <line x1="73" y1="35" x2="57" y2="40" stroke="#222" stroke-width="4" stroke-linecap="round"/>`,
  // 7: Surprised wide
  `<circle cx="36" cy="43" r="9" fill="#fff" stroke="#222" stroke-width="2.5"/>
   <circle cx="64" cy="43" r="9" fill="#fff" stroke="#222" stroke-width="2.5"/>
   <circle cx="36" cy="43" r="2.5" fill="#222"/><circle cx="64" cy="43" r="2.5" fill="#222"/>`,
  // 8: Sleepy
  `<line x1="28" y1="43" x2="44" y2="43" stroke="#222" stroke-width="4" stroke-linecap="round"/>
   <line x1="56" y1="43" x2="72" y2="43" stroke="#222" stroke-width="4" stroke-linecap="round"/>
   <path d="M 30 43 A 6 6 0 0 0 42 43 Z" fill="#222"/>
   <path d="M 58 43 A 6 6 0 0 0 70 43 Z" fill="#222"/>`,
  // 9: Starry / sparkle
  `<path d="M36 34 L38.8 40.2 L45 43 L38.8 45.8 L36 52 L33.2 45.8 L27 43 L33.2 40.2 Z" fill="#222"/>
   <path d="M64 34 L66.8 40.2 L73 43 L66.8 45.8 L64 52 L61.2 45.8 L55 43 L61.2 40.2 Z" fill="#222"/>`
];

const MOUTH_SVGS = [
  // 0: Big happy grin
  `<path d="M 34 61 Q 50 78 66 61 Z" fill="#222" stroke="#222" stroke-width="2" stroke-linejoin="round"/>
   <path d="M 42 69 Q 50 75 58 69 Q 50 66 42 69 Z" fill="#ff6b81"/>`,
  // 1: Simple smile
  `<path d="M 36 63 Q 50 74 64 63" fill="none" stroke="#222" stroke-width="4" stroke-linecap="round"/>`,
  // 2: Tongue out (:P)
  `<path d="M 35 61 Q 50 70 65 61" fill="none" stroke="#222" stroke-width="4" stroke-linecap="round"/>
   <path d="M 45 65 L 45 74 A 5 5 0 0 0 55 74 L 55 65 Z" fill="#ff6b81" stroke="#222" stroke-width="2.5"/>`,
  // 3: Surprised 'o'
  `<ellipse cx="50" cy="66" rx="6.5" ry="8" fill="#222"/>`,
  // 4: Smirk
  `<path d="M 38 66 Q 53 70 65 60" fill="none" stroke="#222" stroke-width="4" stroke-linecap="round"/>`,
  // 5: Cat mouth (:3)
  `<path d="M 35 63 Q 42.5 71 50 63 Q 57.5 71 65 63" fill="none" stroke="#222" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  // 6: Neutral line
  `<line x1="38" y1="66" x2="62" y2="66" stroke="#222" stroke-width="4" stroke-linecap="round"/>`,
  // 7: Toothy grin
  `<path d="M 33 61 Q 50 76 67 61 Z" fill="#fff" stroke="#222" stroke-width="3" stroke-linejoin="round"/>
   <line x1="44" y1="62" x2="44" y2="68" stroke="#222" stroke-width="2"/>
   <line x1="56" y1="62" x2="56" y2="68" stroke="#222" stroke-width="2"/>`,
  // 8: Moustache
  `<path d="M 50 60 Q 43 55 34 61 Q 41 66 50 63 Q 59 66 66 61 Q 57 55 50 60 Z" fill="#222"/>
   <path d="M 42 68 Q 50 73 58 68" fill="none" stroke="#222" stroke-width="3" stroke-linecap="round"/>`,
  // 9: Worried / frown
  `<path d="M 37 70 Q 50 60 63 70" fill="none" stroke="#222" stroke-width="4" stroke-linecap="round"/>`
];

export const AVATAR_PARTS = {
  color: AVATAR_COLORS.length,
  eyes: EYES_SVGS.length,
  mouth: MOUTH_SVGS.length
};

function clampIndex(val, count) {
  const n = Number.isFinite(Number(val)) ? Math.trunc(Number(val)) : 0;
  return ((n % count) + count) % count;
}

/** Normalizes persisted or network avatar objects into clamped { color, eyes, mouth } indices. */
export function normalizeAvatar(raw) {
  let obj = raw;
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw);
    } catch (_) {
      obj = null;
    }
  }
  if (!obj || typeof obj !== 'object' || obj.color === undefined) {
    return { color: 6, eyes: 0, mouth: 0 };
  }
  return {
    color: clampIndex(obj.color, AVATAR_COLORS.length),
    eyes: clampIndex(obj.eyes, EYES_SVGS.length),
    mouth: clampIndex(obj.mouth, MOUTH_SVGS.length)
  };
}

export function randomAvatar() {
  return {
    color: Math.floor(Math.random() * AVATAR_COLORS.length),
    eyes: Math.floor(Math.random() * EYES_SVGS.length),
    mouth: Math.floor(Math.random() * MOUTH_SVGS.length)
  };
}

/** Builds a self-contained, XSS-safe cartoon avatar SVG from validated part indices. */
export function createAvatarSvg(rawAvatar) {
  const { color, eyes, mouth } = normalizeAvatar(rawAvatar);
  const fill = AVATAR_COLORS[color];
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle cx="50" cy="52" r="40" fill="${fill}" stroke="#222" stroke-width="4"/>
    <path d="M 24 34 A 30 30 0 0 1 48 20" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="5" stroke-linecap="round"/>
    <path d="M 22 68 A 34 34 0 0 0 78 68" fill="none" stroke="rgba(0,0,0,0.12)" stroke-width="6" stroke-linecap="round"/>
    ${EYES_SVGS[eyes]}
    ${MOUTH_SVGS[mouth]}
  </svg>`;
}
