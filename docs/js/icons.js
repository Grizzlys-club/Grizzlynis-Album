// Eigene Linien-Symbole im Grizzlys-Stil (statt Emojis): 24x24, Strichstärke 1.9, Farbe = Textfarbe.
// Steht irgendwo im Code nur ein Emoji als Inhalt, ersetzt h() es automatisch durch das passende Symbol.

const P = {
  puzzle: '<path d="M5 8h4.500a2 2 0 1 1 4 0H18v4.500a2 2 0 1 0 0 4V20H5z"/>',
  coin: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5.5"/><path d="M12 9.2v5.6M10.2 10.6c.4-.9 3.4-1 3.4.5s-3.4.9-3.4 2.4c0 1.4 3 1.4 3.6.4"/>',
  shop: '<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9h16v2a2.7 2.7 0 0 1-5.3 0 2.7 2.7 0 0 1-5.4 0A2.7 2.7 0 0 1 4 11z"/><path d="M5.5 13v7.5h13V13"/><path d="M10 20.5v-4.5h4v4.5"/>',
  fuse: '<path d="M6 4l4 4M18 4l-4 4M12 9v4"/><circle cx="12" cy="16.5" r="4"/><path d="M12 14.5v4M10 16.5h4"/>',
  palette: '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.4 0 1.9-1.1 1.3-2.1-.7-1.2.1-2.4 1.5-2.4H17a3.5 3.5 0 0 0 3.5-3.5c0-5-3.8-9-8.5-9z"/><circle cx="7.8" cy="11" r="1"/><circle cx="10.5" cy="7.3" r="1"/><circle cx="15" cy="7.6" r="1"/>',
  music: '<path d="M9 18V5.5l11-2.5v12.5"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="15.5" r="2.5"/>',
  musicoff: '<path d="M9 18V5.5l11-2.5v12.5"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="15.5" r="2.5"/><path d="M3 3l18 18"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/><path d="M12 14.5v2.5"/>',
  arena: '<path d="M3 9c3-2 6-3 9-3s6 1 9 3"/><path d="M3 9v8c3 2 6 3 9 3s6-1 9-3V9"/><path d="M8 12.5v5M12 13v6M16 12.5v5"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 21.5V5.5"/><path d="M8 7h8M8 10.5h6"/>',
  pack: '<path d="M6 3h12l-1 3H7z"/><path d="M5 6h14l-1 15H6z"/><path d="M9.5 11.5l2.5 2.5 2.5-2.5"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="9" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="9" rx="1.5"/><rect x="3.5" y="15" width="7" height="5.5" rx="1.5"/><rect x="13.5" y="15" width="7" height="5.5" rx="1.5"/>',
  swap: '<path d="M4 8h14l-3.5-3.5"/><path d="M20 16H6l3.5 3.5"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  clover: '<path d="M12 12c-3-1-5.5-2.5-5.5-5a2.5 2.5 0 0 1 5.5-1 2.5 2.5 0 0 1 5.5 1c0 2.5-2.5 4-5.5 5z"/><path d="M12 12c-1 3-2.5 5.5-5 5.5a2.5 2.5 0 0 1-1-5.5"/><path d="M12 12c1 3 2.5 5.5 5 5.5a2.5 2.5 0 0 0 1-5.5"/><path d="M12 12l2 9"/>',
  flame: '<path d="M12 21c-4 0-7-2.6-7-6.6 0-3.5 2.5-5.6 4-8.4.6 2 1.7 3 3 3.4C12 6.5 13 4.2 15 3c0 3.4 4 5.6 4 11.4 0 4-3 6.6-7 6.6z"/><path d="M12 21c-1.8 0-3-1.2-3-3 0-1.9 1.5-2.8 2.2-4.4.8 1.3 3.8 2.2 3.8 4.4 0 1.8-1.2 3-3 3z"/>',
  tree: '<path d="M12 2.5l1 2.2 2.3.3-1.7 1.5.5 2.3L12 7.6l-2.1 1.2.5-2.3L8.7 5l2.3-.3z"/><path d="M12 9l-5 6h3l-4 5h12l-4-5h3z"/><path d="M12 20v2"/>',
  mask: '<path d="M3 6c3 1 6 1 9 0s6-1 9 0c0 7-3 11-6 11-1.7 0-2.3-2-3-2s-1.3 2-3 2c-3 0-6-4-6-11z"/><path d="M7 10.5c.8-.6 2-.6 2.8 0M14.2 10.5c.8-.6 2-.6 2.8 0"/>',
  egg: '<path d="M12 3c3.5 0 6.5 6 6.5 10.5S15.6 21 12 21s-6.5-3-6.5-7.5S8.5 3 12 3z"/><path d="M6 12.5l2.5-1.5 2 1.5 2-1.5 2 1.5 2.5-1.5"/>',
  sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M5.3 18.7l1.5-1.5M17.2 6.8l1.5-1.5"/>',
  trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4.5a2.5 2.5 0 0 0 2.7 3.2M17 6h2.5a2.5 2.5 0 0 1-2.7 3.2"/><path d="M12 14v3.5M8.5 21h7M9.5 17.5h5v3.5"/>',
  ticket: '<path d="M3.5 8.5V6h17v2.5a2.5 2.5 0 0 0 0 5V16h-17v-2.5a2.5 2.5 0 0 0 0-5z"/><path d="M14.5 6.5v9" stroke-dasharray="1.6 1.8"/>',
  wheel: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="1.6"/><path d="M12 3.5v6.9M12 13.6v6.9M3.5 12h6.9M13.6 12h6.9M6 6l4.9 4.9M13.1 13.1L18 18M18 6l-4.9 4.9M10.9 13.1L6 18"/>',
  question: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1.1.9-1.1 1.6v.6"/><circle cx="12" cy="16.8" r=".6" fill="currentColor"/>',
  stick: '<path d="M16.5 3L9 16.5"/><path d="M9 16.5c-.6 1.2-.1 2.6 1 3.1l1.5.6c1 .4 2.2-.1 2.6-1.1l.5-1.2"/><circle cx="18" cy="19" r="2.2"/>',
  swords: '<path d="M4 4l9.5 9.5M4 4h3.5L15 11.5M4 4v3.5L11.5 15"/><path d="M20 4l-9.5 9.5M20 4h-3.5"/><path d="M14 17l3 3M17 14l3 3M15.5 18.5l3-3M6 17l3-3M7.5 18.5l-3-3"/>',
  gift: '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8.5h14V12M12 8v12.5"/><path d="M12 8c-1-3-5-4.5-5.5-2S10 8 12 8zM12 8c1-3 5-4.5 5.5-2S14 8 12 8z"/>',
  medal: '<path d="M7.5 3h3l1.5 5M16.5 3h-3L12 8"/><circle cx="12" cy="14.5" r="5.5"/><path d="M12 11.8l.9 1.8 2 .3-1.4 1.4.3 2-1.8-.9-1.8.9.3-2-1.4-1.4 2-.3z"/>',
  pad: '<path d="M7 8h10a4 4 0 0 1 3.9 4.9l-.8 3.6a2.2 2.2 0 0 1-3.8 1L14.5 16h-5l-1.8 1.5a2.2 2.2 0 0 1-3.8-1l-.8-3.6A4 4 0 0 1 7 8z"/><path d="M8 11v3M6.5 12.5h3"/><circle cx="15.5" cy="11.5" r=".7" fill="currentColor"/><circle cx="17" cy="13.5" r=".7" fill="currentColor"/>',
  team: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.6 2.7-6 6-6s6 2.4 6 6"/><circle cx="17" cy="9" r="2.6"/><path d="M15.5 14.3c3 0 5.5 2 5.5 5.2"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8 14h2M12 14h2M16 14h.5M8 17h2M12 17h2"/>',
  crown: '<path d="M3.5 8l4 4 4.5-7 4.5 7 4-4-2 11h-13z"/><path d="M6 19h12"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  sparkle: '<path d="M12 3c.6 4.5 2.5 6.4 7 7-4.5.6-6.4 2.5-7 7-.6-4.5-2.5-6.4-7-7 4.5-.6 6.4-2.5 7-7z"/><path d="M19 15.5c.2 1.4.8 2 2.2 2.2-1.4.2-2 .8-2.2 2.2-.2-1.4-.8-2-2.2-2.2 1.4-.2 2-.8 2.2-2.2z"/>',
  gem: '<path d="M7 4h10l4 5-9 11L3 9z"/><path d="M3 9h18M9.5 4L8 9l4 11 4-11-1.5-5"/>',
  rocket: '<path d="M14 4c3-1 5.5-1 6-.5.5.5.5 3-.5 6L13 16l-5-5z"/><path d="M8 11l-3.5-.5L7 8h4M13 16l.5 3.5L16 17v-4"/><path d="M6.5 15.5c-1.5.5-2.5 2-2.5 4.5 2.5 0 4-1 4.5-2.5"/><circle cx="15.5" cy="8.5" r="1.4"/>',
  bubbles: '<circle cx="9" cy="14" r="5"/><circle cx="16.5" cy="7.5" r="3.5"/><circle cx="18" cy="16.5" r="2"/><path d="M6.8 12.2a2.5 2.5 0 0 1 2.2-1.2"/>',
  rainbow: '<path d="M3 17a9 9 0 0 1 18 0"/><path d="M6.5 17a5.5 5.5 0 0 1 11 0"/><path d="M10 17a2 2 0 0 1 4 0"/>',
  goal: '<path d="M3 19V6h18v13"/><path d="M3 6l3 3h12l3-3M6 9v10M18 9v10M10 9v10M14 9v10M6 13h12M6 16.5h12"/>',
  brain: '<path d="M12 5.5A3 3 0 0 0 6.5 6 3 3 0 0 0 4 10.5 3 3 0 0 0 5 15.5 3 3 0 0 0 9 19a3 3 0 0 0 3-1.5z"/><path d="M12 5.5A3 3 0 0 1 17.5 6 3 3 0 0 1 20 10.5a3 3 0 0 1-1 5 3 3 0 0 1-4 3.5 3 3 0 0 1-3-1.5z"/><path d="M12 5.5v12"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/><path d="M8 9.5a2.5 2.5 0 0 1 2.5-2"/>',
  party: '<path d="M4 20l4.5-12 7.5 7.5z"/><path d="M14 4.5l.5 2M19.5 10l-2 .5M17.5 6.5l-2.5 2.5"/><circle cx="20" cy="4" r=".8" fill="currentColor"/>',
  glove: '<path d="M7 21v-5L4.5 12a1.6 1.6 0 0 1 2.6-1.8L9 12.5V5a1.5 1.5 0 0 1 3 0v6V4a1.5 1.5 0 0 1 3 0v7V5.5a1.5 1.5 0 0 1 3 0V15l-2 6z"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>',
  pencil: '<path d="M15.5 4.5l4 4L9 19l-5 1 1-5z"/><path d="M13.5 6.5l4 4"/>',
  shield: '<path d="M12 3l7.5 3v5.5c0 4.5-3.2 8-7.5 9.5-4.3-1.5-7.5-5-7.5-9.5V6z"/><path d="M9 12l2.2 2.2L15.5 10"/>',
  scroll: '<path d="M7 4h11.5a2 2 0 0 1 0 4H17v10.5a2.5 2.5 0 0 1-2.5 2.5H6"/><path d="M7 4a2 2 0 0 0-2 2v12.5A2.5 2.5 0 0 0 7.5 21 2.5 2.5 0 0 0 10 18.5V17H4"/><path d="M10 9h4M10 12.5h4"/>',
  admin: '<circle cx="10" cy="8" r="3.5"/><path d="M3.5 20c0-3.8 2.9-6.3 6.5-6.3 1.2 0 2.2.2 3.1.7"/><path d="M17.5 13l3.5 1.4v2.4c0 2-1.5 3.6-3.5 4.2-2-.6-3.5-2.2-3.5-4.2v-2.4z"/>',
  hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11V4a1.5 1.5 0 0 1 3 0v7V5.5a1.5 1.5 0 0 1 3 0v8.5c0 4-2.5 7-6.5 7-2.5 0-4-1.2-5.5-3.5L4 14.5a1.6 1.6 0 0 1 2.5-2z"/>',
  person: '<circle cx="12" cy="5.5" r="2.5"/><path d="M12 9v6.5M8 21l4-5.5 4 5.5M7 11.5h10"/>',
  run: '<circle cx="14.5" cy="4.5" r="2.2"/><path d="M5 20l3.5-5 3 1.5L13 12l-3-2-3 2.5M13 12l3 2.5 3-1M10 10l3.5-1.5 2 3"/>',
  ball: '<circle cx="12" cy="12" r="8.5"/><circle cx="9" cy="9" r="1.1"/><circle cx="14.5" cy="8.5" r="1.1"/><circle cx="12" cy="13" r="1.1"/><circle cx="8.5" cy="15" r="1.1"/><circle cx="15.5" cy="14.5" r="1.1"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="9.5" r="1.8"/><path d="M4 17.5l5-4.5 3.5 3 3-2.5 4.5 4"/>',
  inbox: '<path d="M4 13.5L6.5 5h11l2.5 8.5V19H4z"/><path d="M4 13.5h4.5l1 2h5l1-2H20"/><path d="M12 3v7M9.5 7.5L12 10l2.5-2.5"/>',
  outbox: '<path d="M4 13.5L6.5 5h3M14.5 5h3l2.5 8.5V19H4z"/><path d="M4 13.5h4.5l1 2h5l1-2H20"/><path d="M12 11V3M9.5 5.5L12 3l2.5 2.5"/>',
  handshake: '<path d="M3 11l4-4 4 1.5 2-1.5 4 .5 4 4"/><path d="M3 11l5.5 6.5a1.5 1.5 0 0 0 2.2 0L12 16l1.2 1a1.5 1.5 0 0 0 2.1-.2L21 11"/><path d="M11 8.5L8.5 11a1.3 1.3 0 0 0 1.8 1.8L13 10.5"/>',
  scale: '<path d="M12 4v16M7 20h10M5 7h14"/><path d="M5 7l-2.5 6a2.5 2.5 0 0 0 5 0zM19 7l-2.5 6a2.5 2.5 0 0 0 5 0z"/>',
  refresh: '<path d="M19.5 9A8 8 0 0 0 5 7.5M4.5 15A8 8 0 0 0 19 16.5"/><path d="M19.5 4v5h-5M4.5 20v-5h5"/>',
  mountain: '<path d="M2.5 19.5l6.5-11 4 6.5 2.5-3.5 6 8z"/><path d="M7.3 11.4l1.7 1.6 1.5-1.4"/>',
  card: '<rect x="5" y="3" width="11" height="15" rx="1.8"/><path d="M8.5 21h9.5a2 2 0 0 0 2-2V7"/><path d="M8 13l2-3.5 1.6 2.3 1-1.3 1.4 2.5"/>',
  bolt: '<path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z"/>',
  thumb: '<path d="M7.5 11v9.5H4V11zM7.5 11l3.5-7.5c1.5 0 2.5 1 2.5 2.5V9.5h5.2a1.8 1.8 0 0 1 1.8 2.1l-1.3 7.2a2 2 0 0 1-2 1.7H7.5"/>',
  muscle: '<path d="M4 15c1.5-4 4-8 6.5-10l2 1.5-2 3 2 1c2.5-1.5 6-1 7.5 1.5 1.5 3-1 7-5 7H8c-2 0-3.5-1.5-4-4z"/>',
  paw: '<circle cx="7" cy="9" r="1.9"/><circle cx="10.5" cy="5.5" r="1.9"/><circle cx="14.5" cy="5.5" r="1.9"/><circle cx="18" cy="9" r="1.9"/><path d="M12 11c-3 0-5.5 3.5-5.5 6 0 2 2 3 3.5 2.5l2-.6 2 .6c1.5.5 3.5-.5 3.5-2.5 0-2.5-2.5-6-5.5-6z"/>',
  check: '<path d="M4.5 12.5l4.5 4.5L19.5 6.5"/>',
  cross: '<path d="M6 6l12 12M18 6L6 18"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  recycle: '<path d="M7 19.5H4.8L8.3 13.5M12 4.5l3.5 6M17 19.5h2.2L15.7 13.5"/><path d="M9 19.5h6M10 7.8L12 4.5M14 17.5l2 2-2 2M6.5 9.5l2.8-1.7.4 3"/>',
  firework: '<path d="M12 12V3M12 12l6.400-6.400M12 12h9M12 12l6.400 6.400M12 12v9M12 12l-6.400 6.400M12 12H3M12 12L5.600 5.600"/><circle cx="12" cy="12" r="1.6"/>',
  swisscross: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 7.500v9M7.500 12h9" stroke-width="3"/>',
  lantern: '<path d="M12 2.500v3M8 5.500h8M8 18.500h8M12 18.500v3"/><ellipse cx="12" cy="12" rx="7.500" ry="6.500"/><path d="M12 5.500c-3 4-3 9 0 13M12 5.500c3 4 3 9 0 13"/>',
  vitrine: '<rect x="4" y="3" width="16" height="15" rx="1.500"/><path d="M4 10.500h16M6 18v3M18 18v3"/><rect x="7" y="5.500" width="3" height="3.500"/><rect x="14" y="13" width="3" height="3.500"/><rect x="7" y="13" width="3" height="3.500"/><rect x="14" y="5.500" width="3" height="3.500"/>',
  up: '<path d="M12 20V5M5.500 11.500L12 5l6.500 6.500"/><path d="M6 20h12"/>',
  bear: '<circle cx="6.500" cy="6.500" r="2.500"/><circle cx="17.500" cy="6.500" r="2.500"/><circle cx="12" cy="13" r="7.500"/><circle cx="9.300" cy="11.500" r=".9"/><circle cx="14.700" cy="11.500" r=".9"/><path d="M10 16c1.200 1 2.800 1 4 0M11 14.300h2"/>',
  scoreboard: '<rect x="3" y="5" width="18" height="13" rx="2"/><path d="M12 5v13M7 9h1.500v5.500M15.500 9h2v2.700h-2v2.800h2M8 21h8"/>',
  eye: '<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
};
// Medaillen: gefüllte Kreise in Gold/Silber/Bronze mit Zahl
const MEDAL = (n, c) => `<circle cx="12" cy="13" r="7.5" fill="${c}" stroke="none"/><path d="M8.5 3h2.5l1 3M15.5 3H13l-1 3" /><text x="12" y="16.6" text-anchor="middle" font-size="10" font-weight="900" fill="#1a1205" stroke="none" font-family="system-ui">${n}</text>`;
P.medal1 = MEDAL(1, '#f5c542'); P.medal2 = MEDAL(2, '#c9d1d9'); P.medal3 = MEDAL(3, '#d08a4a');

/** Emoji -> Symbol (für alles, was noch als Emoji im Code steht) */
export const EMOJI_ICON = {
  '🔒': 'lock', '🏟️': 'arena', '🏟': 'arena', '📒': 'book', '📗': 'book', '📦': 'pack', '🗂️': 'grid', '🗂': 'grid', '🔁': 'swap', '🔄': 'swap',
  '🎯': 'target', '🍀': 'clover', '🔥': 'flame', '🎄': 'tree', '🎭': 'mask', '🐣': 'egg', '☀️': 'sun', '☀': 'sun', '🏆': 'trophy',
  '🎟': 'ticket', '🎟️': 'ticket', '🎡': 'wheel', '❓': 'question', '🏑': 'stick', '⚔️': 'swords', '⚔': 'swords', '🎁': 'gift',
  '🎖️': 'medal', '🎖': 'medal', '🎮': 'pad', '🏅': 'medal', '👥': 'team', '📅': 'calendar', '🗓️': 'calendar', '👑': 'crown',
  '⭐': 'star', '🌟': 'star', '✨': 'sparkle', '💎': 'gem', '🚀': 'rocket', '🫧': 'bubbles', '🌈': 'rainbow', '🥅': 'goal',
  '🧠': 'brain', '🕵️': 'search', '🕵': 'search', '🎉': 'party', '🧤': 'glove', '🔔': 'bell', '⚙︎': 'gear', '⚙️': 'gear', '✏️': 'pencil',
  '🛡️': 'shield', '📜': 'scroll', '🧑‍✈️': 'admin', '✋': 'hand', '🧍': 'person', '🏃': 'run', '🟠': 'ball', '🖼': 'image',
  '📥': 'inbox', '📤': 'outbox', '🤝': 'handshake', '⚖️': 'scale', '♻️': 'recycle', '⛰️': 'mountain', '⛰': 'mountain', '🎴': 'card',
  '⚡': 'bolt', '👍': 'thumb', '💪': 'muscle', '🐾': 'paw', '🐻': 'paw', '🥇': 'medal1', '🥈': 'medal2', '🥉': 'medal3', '🚩': 'flag',
  '💥': 'sparkle', '🎆': 'firework', '🇨🇭': 'swisscross', '🏮': 'lantern', '🗄️': 'vitrine', '⬆️': 'up', '👹': 'bear', '📊': 'scoreboard', '✅': 'check', '🪙': 'coin', '🧩': 'puzzle', '🛍️': 'shop', '🛍': 'shop', '🧬': 'fuse', '🎨': 'palette', '✔︎': 'check', '✖︎': 'cross',
};

const NS = 'http://www.w3.org/2000/svg';
/** Neues Symbol-Element (jedes Mal neu, damit es mehrfach verwendet werden kann). */
export function ico(name, cls = '') {
  const inner = P[name] || P.star;
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
  s.setAttribute('class', 'ico' + (cls ? ' ' + cls : '') + (name.startsWith('medal') && name.length === 6 ? ' ico-fill' : ''));
  s.innerHTML = inner;
  return s;
}
export const hasIcon = (name) => !!P[name];
/** Inneres SVG eines Symbols (für eigene SVG-Grafiken wie das Glücksrad). */
export const iconInner = (name) => P[name] || P.star;
