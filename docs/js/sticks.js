// «Mein Stock»: Farbe des Unihockeystocks in allen 3D-Spielen (Kelle, Kante, Griffband, Schrift). Bilder: tools/blender/stock.py
import { h, sfx } from './ui.js?v=1798103515';
export const STICKS = [['grizzly', 'Grizzly', '#ff5a0a', '#101012', '#1a1a1d', '#ff6b00'], ['pink', 'Pink', '#ff1f8f', '#d9f21a', '#e9e9ec', '#ff3fa0'], ['mint', 'Mint', '#7ff0b4', '#ff5b52', '#f0f0f2', '#8df5c2'], ['blau', 'Blau', '#1747ff', '#f4f4f6', '#1a1a1d', '#4a7bff'], ['weiss', 'Weiss-Gold', '#f3f3f5', '#f0b429', '#f0f0f2', '#f0b429'], ['tuerkis', 'Türkis', '#4fb6a4', '#15181a', '#1a1a1d', '#5fd0bd'], ['rot', 'Rot', '#e8213b', '#ffffff', '#1a1a1d', '#ff3b52'], ['neon', 'Neon', '#b8ff1f', '#ff2fb0', '#16161a', '#b8ff1f']];
const KEY = 'grz.stock';
export const myStick = () => { let k = ''; try { k = localStorage.getItem(KEY) || ''; } catch { /* */ } return STICKS.find((s) => s[0] === k) || STICKS[0]; };
export const stickColors = () => myStick().slice(2);
/** Auswahlreihe für die Spiele-Übersicht */
export function stickPicker() {
  const row = h('div.stk-row'), draw = () => row.replaceChildren(...STICKS.map(([k, n]) => h('button' + (k === myStick()[0] ? '.on' : ''), { 'aria-pressed': String(k === myStick()[0]), onclick: () => { try { localStorage.setItem(KEY, k); } catch { /* */ } sfx('pop', 0.6); const x = row.scrollLeft; draw(); row.scrollLeft = x; } }, h('img', { alt: '', src: `icons/stock/${k}.webp` }), h('span', {}, n)))); draw(); return row;
}
