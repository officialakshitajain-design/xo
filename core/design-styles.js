// The fonts and colours a graphic may use. Every pair here was chosen by hand, and a test checks its contrast.
import { fromLab, labToLinear, toLab, toLinear, toScreen } from './look.js';

// `caps` styles set Latin words in capitals. `track` is extra space between letters, never used on Hindi.
export const FONTS = {
  poster: { file: 'poster', track: -0.012, caps: true },
  wide: { file: 'wide', track: -0.02 },
  text: { file: 'text', track: 0 },
  strong: { file: 'strong', track: 0 },
  serif: { file: 'serif', also: 'serif-hindi', track: -0.018 },
  festive: { file: 'festive', track: -0.004 },
};

// bg: the ground. ink: words. accent: one strong colour. tint: a quiet second surface.
export const PALETTES = {
  marigold: { name: 'Marigold', bg: '#f5a61d', ink: '#2b0a1d', accent: '#8f1238', tint: '#ffc95c' },
  peacock: { name: 'Peacock', bg: '#0c4a50', ink: '#f2efe0', accent: '#f0b43c', tint: '#17646a' },
  rani: { name: 'Rani pink', bg: '#a90f4c', ink: '#fff0e8', accent: '#ffbe3d', tint: '#c42a66' },
  indigo: { name: 'Indigo', bg: '#232a7c', ink: '#eef0ff', accent: '#ff9b78', tint: '#38409c' },
  leaf: { name: 'Leaf', bg: '#d9e5cc', ink: '#1a3524', accent: '#b03a16', tint: '#bdd1ab' },
  blush: { name: 'Blush', bg: '#f5d5d2', ink: '#430f24', accent: '#b01349', tint: '#eabbb8' },
  sky: { name: 'Sky', bg: '#cce0ef', ink: '#0d2946', accent: '#c13d17', tint: '#a9c9e1' },
  mist: { name: 'Mist', bg: '#e8ecea', ink: '#16241f', accent: '#0f6a5b', tint: '#d3dcd8' },
  white: { name: 'White', bg: '#fbfbfa', ink: '#121417', accent: '#1d46d8', tint: '#e6e9ee' },
  night: { name: 'Night', bg: '#14171d', ink: '#efece6', accent: '#d0a45f', tint: '#262b34' },
};

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
export const hexOf = (c) => `#${c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('')}`;
export const brightness = (hex) => { const [r, g, b] = rgb(hex).map(toLinear); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
export const contrast = (a, b) => ratio(brightness(a), brightness(b));

// Mixes two colours the way the eye sees them.
export function mix(a, b, part) {
  const [x, y] = [toLab(...rgb(a)), toLab(...rgb(b))];
  return hexOf(fromLab(...x.map((v, i) => v + (y[i] - v) * part)));
}
function shade(light, strength, angle) {
  // Less colour until the screen can show it.
  for (let c = strength; c >= 0; c -= 0.01) {
    const out = labToLinear(light, Math.cos(angle) * c, Math.sin(angle) * c);
    if (out.every((v) => v > -0.001 && v < 1.001)) return hexOf(out.map(toScreen));
  }
  return hexOf(fromLab(light, 0, 0));
}
// A palette built from the photo's own main colour, so the picture and the words belong together.
export function paletteFrom(angle, strength) {
  const c = Math.min(1, strength / 0.08);
  return {
    'photo-light': { name: 'From the photo, light', bg: shade(0.94, 0.022 * c, angle), ink: shade(0.25, 0.05 * c, angle), accent: shade(0.46, 0.13 * c, angle), tint: shade(0.87, 0.04 * c, angle) },
    'photo-dark': { name: 'From the photo, dark', bg: shade(0.27, 0.06 * c, angle), ink: shade(0.95, 0.02 * c, angle), accent: shade(0.8, 0.11 * c, angle), tint: shade(0.36, 0.07 * c, angle) },
  };
}
