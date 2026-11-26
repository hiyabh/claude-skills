// Colours and type sizes shared by all scenes. Hex strings are display (sRGB) values.

export const ACCENT = '#ffb347'; // the one recurring accent: caret, labels, highlights
export const ACCENT_HDR = [5.2, 2.6, 0.7]; // linear, brighter than white so it blooms
export const INK = '#14161c';
export const PAPER = '#f4f1ea';
export const WHITE = '#ffffff';
export const SOFT_WHITE = '#e9edf5';
export const NAVY_TOP = '#0b1226';
export const NAVY_BOTTOM = '#1d2a4d';

export const TYPE = {
  headline: 92,
  body: 40,
  label: 40,
  margin: 120, // distance of right-aligned text from the right edge
  top: 112,
};

// Evening sky for the 3D scene. sun* values are linear intensities.
export const SKY = {
  zenith: '#13244f', horizon: '#e9a070', ground: '#1b1612',
  sunColor: '#ffb070', sunPower: 1.6, sunDisc: 1, clouds: 0.6, stars: 0.2,
  fog: '#b98466',
};
