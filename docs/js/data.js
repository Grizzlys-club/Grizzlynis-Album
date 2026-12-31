// Album-Aufbau (aus dem gedruckten Album berechnet). Enthaelt KEINE Namen:
// die Beschriftungen kommen nur fuer freigegebene Konten aus der Datenbank.

/** Normale Album-Sticker: 1-151 (gedrucktes Album), 301-321 (U18) und 341-362 (Herren); angezeigt als 152-194. */
/** Entfernte Sticker (kein Foto vorhanden): Feld bleibt mit Club-Logo belegt, zählt nicht, kommt nicht in Päckli. */
export const REMOVED_IDS = [11];
export const isAlbum = (id) => ((id >= 1 && id <= 151) || (id >= 301 && id <= 321) || (id >= 341 && id <= 362)) && !REMOVED_IDS.includes(id);
// Reihenfolge wie bei den anderen Teams: Trainerkarte, dann Torhüter, dann Spieler
export const U18_IDS = Array.from({ length: 21 }, (_, i) => 301 + i);
export const HERREN_IDS = Array.from({ length: 22 }, (_, i) => 341 + i);
/** Doppel-Spieler: Foto-Quelle für Sticker, die eine Person in einem zweiten Team zeigen.
 *  printed: Nummer des gedruckten Stickers (U16-Foto), rc: Nummer des U18-Stickers (RudelCheck-Foto). */
export const TEAM_PHOTO_SRC = {
  // U18 (301 Trainerkarte, 302-304 Torhüter, dann alphabetisch). printed = Foto vom gedruckten U16-Sticker
  302: { rc: 302 }, 303: { rc: 303 }, 304: { printed: 127 }, 305: { rc: 304 }, 306: { printed: 130 }, 307: { rc: 305 },
  308: { rc: 306 }, 309: { printed: 134 }, 310: { rc: 307 }, 311: { rc: 308 }, 312: { printed: 136 }, 313: { printed: 137 },
  314: { printed: 139 }, 315: { rc: 309 }, 316: { printed: 141 }, 317: { printed: 142 }, 318: { rc: 310 }, 319: { rc: 311 },
  320: { rc: 312 }, 321: { rc: 313 },
  // Herren (341 Trainerkarte, 342-343 Torhüter, dann alphabetisch)
  341: { rc: 321 }, 342: { rc: 322 }, 343: { rc: 302 }, 344: { rc: 304 }, 345: { rc: 324 }, 346: { rc: 325 }, 347: { rc: '301b' },
  348: { rc: 305 }, 349: { rc: 306 }, 350: { rc: 326 }, 351: { rc: 327 }, 352: { rc: 323 }, 353: { rc: 328 }, 354: { rc: 329 },
  355: { rc: 330 }, 356: { rc: 331 }, 357: { rc: 332 }, 358: { rc: 309 }, 359: { rc: 311 }, 360: { rc: 333 }, 361: { rc: 334 },
  362: { rc: 335 },
};
/** Angezeigte Nummer: U18 und Herren laufen direkt nach den gedruckten Stickern weiter (152-172, 173-194). */
export const dispNo = (id) => (id >= 301 && id <= 321 ? 151 + (id - 300) : id >= 341 && id <= 362 ? 172 + (id - 340) : id);
export const ALBUM_IDS = [...Array.from({ length: 151 }, (_, i) => i + 1), ...U18_IDS, ...HERREN_IDS].filter(isAlbum);
export const TOTAL = ALBUM_IDS.length;
/** Gold-Variante: Nummer + 1000, liegt genau über dem normalen Feld. */
export const GOLDV = 1000;
export const isGoldV = (id) => id > GOLDV && isAlbum(id - GOLDV);
export const SPREAD_ASPECT = 1654 / 1170;

export const SECTIONS = [
  { id: 'start', title: 'Start', range: [1, 5] },
  { id: 'u9-faellanda', title: 'U9 Fällandä', range: [6, 19] },
  { id: 'u9-schwerzi', title: 'U9 Schwerzi', range: [20, 33] },
  { id: 'u9-volki', title: 'U9 Volki', range: [34, 46] },
  { id: 'u11-faellanda', title: 'U11 Fällandä', range: [47, 62] },
  { id: 'u11-schwerzi', title: 'U11 Schwerzi', range: [63, 77] },
  { id: 'u13-faellanda', title: 'U13 Fällandä', range: [78, 91] },
  { id: 'u13-schwerzi', title: 'U13 Schwerzi', range: [92, 108] },
  { id: 'u16-faellanda', title: 'U16 Fällandä', range: [109, 123] },
  { id: 'u16-schwerzi', title: 'U16 Schwerzi', range: [124, 149] },
  { id: 'grossfeld', title: 'Grossfeld', range: [150, 151] },
  { id: 'u18', title: 'U18', range: [301, 321] },
  { id: 'herren', title: 'Herren', range: [341, 362] },
];

// Die zwei Gold-Trainer (Ausschnitte). Die Fizzy-Bros-Seite gibt es nicht mehr; die übrigen alten Gold-Sticker sind Gold-Varianten.
export const SPECIAL_IDS = [154, 160];
export const GOLD_IDS = [154, 160];
export const GOLDV_IDS = ALBUM_IDS.map((id) => id + GOLDV);
/** 12 freie Felder auf der Gold-Doppelseite: je 3 x 2 links und rechts der Mitte. */
const GOLD_COLS = [0.091, 0.206, 0.321, 0.591, 0.706, 0.821];
export const GOLD_FREE = Array.from({ length: 12 }, (_, i) => [GOLD_COLS[i % 6], i < 6 ? 0.33 : 0.6, 0.088, 0.1718]);
// Extras: Holo-Teamfotos (ueberkleben das echte Teamfoto), Legenden, 1 von 1, Event-Sticker
export const HOLO_BASE = { 165: 7, 166: 21, 167: 35, 168: 48, 169: 64, 170: 79, 171: 93, 172: 110, 173: 125, 174: 150, 175: 151 };
export const HOLO_IDS = Object.keys(HOLO_BASE).map(Number);
export const LEGEND_IDS = [190, 191, 192, 193, 194, 195, 196, 197, 198];
export const ONE_OF_ONE = 176;
// Spieler-Event-Sticker: [Event-Nummer, normaler Spieler-Sticker] (Foto und Name kommen vom Spieler-Sticker)
export const EVENT_PLAYERS = {};
export const TEAMS = ['U9 Fällandä', 'U9 Schwerzi', 'U9 Volki', 'U11 Fällandä', 'U11 Schwerzi', 'U13 Fällandä', 'U13 Schwerzi', 'U16 Fällandä', 'U16 Schwerzi', 'U18', 'Herren', 'Anderes'];
export const EVENT_ORDER = ['weihnachten', 'silvester', 'fasnacht', 'ostern', 'sechselaeuten', 'auffahrt', 'sommer', 'august', 'raebeliechtli'];
const seq = (a) => Array.from({ length: 13 }, (_, i) => a + i);
// 117 gestaltete Motive, 13 pro Event: Logo, Bären-Team und (als Nr. 7) das Vereinsfoto im Event-Rahmen – gerendert in Blender, liegen in events/<Nummer>.webp
const EVENT_BASE = {weihnachten: [180, 181, 182, 210, 211, 212, 213, 214, 215, 216, 217, 218, 219], fasnacht: [200, 201, 202, 234, 235, 236, 237, 238, 239, 240, 241, 242, 243], ostern: [183, 184, 185, 222, 223, 224, 225, 226, 227, 244, 245, 156, 157], sommer: [206, 207, 208, 246, 247, 248, 249, 250, 251, 158, 159, 203, 204], silvester: seq(400), sechselaeuten: seq(413), auffahrt: seq(426), august: seq(439), raebeliechtli: seq(452) };
export const EVENT_IDS = Object.fromEntries(EVENT_ORDER.map((e) => [e, EVENT_BASE[e]]));
const EVENT_KEY = { weihnachten: 'W', silvester: 'SI', fasnacht: 'F', ostern: 'O', sechselaeuten: 'SE', auffahrt: 'AU', sommer: 'S', august: 'AG', raebeliechtli: 'R' };
/** Nummer auf dem Event-Sticker: W1–W13, SI1–SI13, F1–F13 … */
export const eventNo = (id) => { for (const e of EVENT_ORDER) { const k = EVENT_BASE[e].indexOf(id); if (k >= 0) return EVENT_KEY[e] + (k + 1); } return ''; };
export const eventOf = (id) => EVENT_ORDER.find((e) => EVENT_BASE[e].includes(id)) || '';
export const ALL_EVENT_IDS = [].concat(...Object.values(EVENT_IDS));
export const CAMP_IDS = [260, 261, 262, 263, 264, 265, 266, 267, 268, 269, 270, 271];
// Event-Sticker gibt es nicht mehr (ersetzt durch den Event-Kalender)
export const EXTRA_IDS = [...CAMP_IDS, ...HOLO_IDS, ...LEGEND_IDS, ONE_OF_ONE];
/** Alle Sticker, die nicht im normalen Album sind (inkl. Eventkarten der Galerie). */
export const BONUS_IDS = [...SPECIAL_IDS, ...EXTRA_IDS, ...GOLDV_IDS, ...ALL_EVENT_IDS];

// Slots: [Nummer, x, y, Breite, Hoehe] als Anteile der Doppelseite
export const SPREADS = [
  { image: 'cover', title: 'Titelseite', section: -1, kind: 'cover', slots: [] },
  { image: 'spread0', title: 'Start', section: 0, kind: 'spread', slots: [[1,0.023,0.0539,0.1239,0.2418],[2,0.1614,0.7747,0.1765,0.1808],[3,0.5659,0.0405,0.1765,0.1808],[4,0.7563,0.0405,0.1765,0.1808],[5,0.6372,0.7747,0.1765,0.1808]] },
  { image: 'spread1', title: 'U9 Fällandä', section: 1, kind: 'spread', slots: [[6,0.0979,0.0727,0.1239,0.2418],[7,0.2606,0.0909,0.1765,0.1808],[8,0.0236,0.4106,0.1765,0.1808],[9,0.214,0.3821,0.1239,0.2418],[10,0.3519,0.3821,0.1239,0.2418],[11,0.0248,0.7138,0.1239,0.2418],[12,0.1874,0.7138,0.1239,0.2418],[13,0.3507,0.7138,0.1239,0.2418],[14,0.5242,0.0488,0.1239,0.2418],[15,0.6874,0.0488,0.1239,0.2418],[16,0.8507,0.0488,0.1239,0.2418],[17,0.5242,0.7138,0.1239,0.2418],[18,0.6874,0.7138,0.1239,0.2418],[19,0.8507,0.7138,0.1239,0.2418]] },
  { image: 'spread2', title: 'U9 Schwerzi', section: 2, kind: 'spread', slots: [[20,0.0979,0.0719,0.1239,0.2418],[21,0.2606,0.0927,0.1765,0.1808],[22,0.0242,0.4055,0.1765,0.1808],[23,0.0248,0.7146,0.1239,0.2418],[24,0.1874,0.7138,0.1239,0.2418],[25,0.3507,0.7146,0.1239,0.2418],[26,0.5242,0.0471,0.1239,0.2418],[27,0.6874,0.0488,0.1239,0.2418],[28,0.8507,0.0497,0.1239,0.2418],[29,0.6874,0.3787,0.1239,0.2418],[30,0.8507,0.3813,0.1239,0.2418],[31,0.5242,0.7138,0.1239,0.2418],[32,0.6874,0.7138,0.1239,0.2418],[33,0.8507,0.7146,0.1239,0.2418]] },
  { image: 'spread3', title: 'U9 Volki', section: 3, kind: 'spread', slots: [[34,0.0979,0.0719,0.1239,0.2418],[35,0.2606,0.0961,0.1765,0.1808],[36,0.0242,0.4055,0.1765,0.1808],[37,0.0248,0.7138,0.1239,0.2418],[38,0.1874,0.7138,0.1239,0.2418],[39,0.3507,0.7138,0.1239,0.2418],[40,0.5242,0.0488,0.1239,0.2418],[41,0.6874,0.0488,0.1239,0.2418],[42,0.8507,0.0488,0.1239,0.2418],[43,0.8507,0.3813,0.1239,0.2418],[44,0.5242,0.7138,0.1239,0.2418],[45,0.6874,0.7138,0.1239,0.2418],[46,0.8507,0.7138,0.1239,0.2418]] },
  { image: 'spread4', title: 'U11 Fällandä', section: 4, kind: 'spread', slots: [[47,0.0979,0.0727,0.1239,0.2418],[48,0.2606,0.0952,0.1765,0.1808],[49,0.0242,0.4063,0.1765,0.1808],[50,0.2981,0.4063,0.1765,0.1808],[51,0.0248,0.7138,0.1239,0.2418],[52,0.1874,0.7138,0.1239,0.2418],[53,0.3507,0.7146,0.1239,0.2418],[54,0.5242,0.0488,0.1239,0.2418],[55,0.6874,0.0488,0.1239,0.2418],[56,0.8507,0.0488,0.1239,0.2418],[57,0.5242,0.3813,0.1239,0.2418],[58,0.6874,0.3813,0.1239,0.2418],[59,0.8507,0.3813,0.1239,0.2418],[60,0.5242,0.7146,0.1239,0.2418],[61,0.6874,0.7138,0.1239,0.2418],[62,0.8507,0.7138,0.1239,0.2418]] },
  { image: 'spread5', title: 'U11 Schwerzi', section: 5, kind: 'spread', slots: [[63,0.0979,0.0719,0.1239,0.2418],[64,0.2606,0.0918,0.1765,0.1808],[65,0.0242,0.4055,0.1765,0.1808],[66,0.2981,0.4055,0.1765,0.1808],[67,0.0248,0.7146,0.1239,0.2418],[68,0.1874,0.7138,0.1239,0.2418],[69,0.3507,0.7138,0.1239,0.2418],[70,0.5242,0.0497,0.1239,0.2418],[71,0.6874,0.0497,0.1239,0.2418],[72,0.8507,0.0497,0.1239,0.2418],[73,0.5242,0.3813,0.1239,0.2418],[74,0.6874,0.3813,0.1239,0.2418],[75,0.8507,0.3813,0.1239,0.2418],[76,0.5242,0.7146,0.1239,0.2418],[77,0.6874,0.7138,0.1239,0.2418]] },
  { image: 'spread6', title: 'U13 Fällandä', section: 6, kind: 'spread', slots: [[78,0.0979,0.0727,0.1239,0.2418],[79,0.2606,0.0909,0.1765,0.1808],[80,0.0242,0.4055,0.1765,0.1808],[81,0.237,0.3821,0.1239,0.2418],[82,0.0248,0.7138,0.1239,0.2418],[83,0.1874,0.7138,0.1239,0.2418],[84,0.3507,0.7138,0.1239,0.2418],[85,0.5242,0.0488,0.1239,0.2418],[86,0.6874,0.0488,0.1239,0.2418],[87,0.8507,0.0497,0.1239,0.2418],[88,0.8507,0.3813,0.1239,0.2418],[89,0.5242,0.7138,0.1239,0.2418],[90,0.6874,0.7138,0.1239,0.2418],[91,0.8507,0.7138,0.1239,0.2418]] },
  { image: 'spread7', title: 'U13 Schwerzi', section: 7, kind: 'spread', slots: [[92,0.0979,0.0719,0.1239,0.2418],[93,0.2606,0.0927,0.1765,0.1808],[94,0.0236,0.4055,0.1765,0.1808],[95,0.214,0.3813,0.1239,0.2418],[96,0.3519,0.3813,0.1239,0.2418],[97,0.0248,0.7138,0.1239,0.2418],[98,0.1874,0.7138,0.1239,0.2418],[99,0.3507,0.7138,0.1239,0.2418],[100,0.5242,0.0497,0.1239,0.2418],[101,0.6874,0.0497,0.1239,0.2418],[102,0.8507,0.0497,0.1239,0.2418],[103,0.5242,0.3813,0.1239,0.2418],[104,0.6874,0.3813,0.1239,0.2418],[105,0.8507,0.3813,0.1239,0.2418],[106,0.5242,0.7138,0.1239,0.2418],[107,0.6874,0.7138,0.1239,0.2418],[108,0.8507,0.7138,0.1239,0.2418]] },
  { image: 'spread8', title: 'U16 Fällandä', section: 8, kind: 'spread', slots: [[109,0.0979,0.0727,0.1239,0.2418],[110,0.2606,0.0918,0.1765,0.1808],[111,0.0236,0.4055,0.1765,0.1808],[112,0.214,0.3821,0.1239,0.2418],[113,0.3519,0.3821,0.1239,0.2418],[114,0.0248,0.7138,0.1239,0.2418],[115,0.1874,0.7138,0.1239,0.2418],[116,0.3507,0.7138,0.1239,0.2418],[117,0.5242,0.0488,0.1239,0.2418],[118,0.6874,0.0488,0.1239,0.2418],[119,0.8507,0.0488,0.1239,0.2418],[120,0.8507,0.3813,0.1239,0.2418],[121,0.5242,0.7138,0.1239,0.2418],[122,0.6874,0.7138,0.1239,0.2418],[123,0.8507,0.7138,0.1239,0.2418]] },
  { image: 'spread9', title: 'U16 Schwerzi', section: 9, kind: 'spread', slots: [[124,0.0979,0.0719,0.1239,0.2418],[125,0.2606,0.0901,0.1765,0.1808],[126,0.0242,0.4055,0.1765,0.1808],[127,0.2406,0.3821,0.1239,0.2418],[128,0.0248,0.7138,0.1239,0.2418],[129,0.1874,0.7138,0.1239,0.2418],[130,0.3507,0.7138,0.1239,0.2418],[131,0.5242,0.0488,0.1239,0.2418],[132,0.6874,0.0497,0.1239,0.2418],[133,0.8507,0.0488,0.1239,0.2418],[134,0.8507,0.3813,0.1239,0.2418],[135,0.5242,0.7138,0.1239,0.2418],[136,0.6874,0.7138,0.1239,0.2418],[137,0.8507,0.7138,0.1239,0.2418]] },
  { image: 'spread10', title: 'U16 Schwerzi', section: 9, kind: 'spread', slots: [[138,0.0248,0.0497,0.1239,0.2418],[139,0.1874,0.0497,0.1239,0.2418],[140,0.0248,0.7138,0.1239,0.2418],[141,0.1874,0.7138,0.1239,0.2418],[142,0.3507,0.7138,0.1239,0.2418],[143,0.5242,0.0497,0.1239,0.2418],[144,0.6874,0.0488,0.1239,0.2418],[145,0.8507,0.0497,0.1239,0.2418],[146,0.8507,0.3813,0.1239,0.2418],[147,0.5242,0.7138,0.1239,0.2418],[148,0.6874,0.7138,0.1239,0.2418],[149,0.8507,0.7138,0.1239,0.2418]] },
  { image: 'spread11', title: 'Grossfeld', section: 10, kind: 'spread', slots: [[150,0.1614,0.72,0.1765,0.1808],[151,0.6796,0.008,0.1765,0.1808]] },
  { image: 'spread12', title: 'Trainingscamp', section: -1, kind: 'spread', slots: [] },
  { image: 'camp', title: 'Camp-Sticker 2026', section: -1, kind: 'camp', slots: [[260, 0.03, 0.035, 0.135, 0.138], [261, 0.18, 0.035, 0.135, 0.138], [262, 0.33, 0.035, 0.135, 0.138], [263, 0.535, 0.035, 0.135, 0.138], [264, 0.685, 0.035, 0.135, 0.138], [265, 0.835, 0.035, 0.135, 0.138], [266, 0.03, 0.8, 0.135, 0.138], [267, 0.18, 0.8, 0.135, 0.138], [268, 0.33, 0.8, 0.135, 0.138], [269, 0.535, 0.8, 0.135, 0.138], [270, 0.685, 0.8, 0.135, 0.138], [271, 0.835, 0.8, 0.135, 0.138]] },
  { image: 'special', title: 'Gold-Seite', section: -1, kind: 'special', slots: [] },
  { image: 'legends', title: 'Legenden', section: -1, kind: 'legends', slots: [[190,0.088,0.215,0.088,0.1718],[191,0.206,0.215,0.088,0.1718],[192,0.324,0.215,0.088,0.1718],[193,0.088,0.425,0.088,0.1718],[194,0.206,0.425,0.088,0.1718],[195,0.324,0.425,0.088,0.1718],[196,0.088,0.635,0.088,0.1718],[197,0.206,0.635,0.088,0.1718],[198,0.324,0.635,0.088,0.1718],[176,0.64,0.24,0.22,0.4296]] },
  { image: 'back', title: 'Rückseite', section: -1, kind: 'back', slots: [] }
];
// Event-Seiten: links die 3 Event-Sticker, rechts die Spieler-Edition
export const EVENT_TITLES = { weihnachten: 'Weihnachten', fasnacht: 'Fasnacht', turnier: 'Grizzlys-Turnier', ostern: 'Ostern', sommer: 'Sommer', silvester: 'Silvester', sechselaeuten: 'Sechseläuten', auffahrt: 'Auffahrt', august: '1. August', raebeliechtli: 'Räbeliechtli' };
function eventSlots(ev) {
  // Links sechs Motive, rechts oben gross das Vereinsfoto, darunter sechs weitere – gleiche Feldgrösse wie im ganzen Album
  const L = [0.0418, 0.188, 0.3342], R = [0.5419, 0.6881, 0.8343], ids = EVENT_BASE[ev], rest = ids.filter((_, i) => i !== 6), FW = 0.1239, FH = 0.2418;
  return [[ids[6], 0.593, 0.045, 0.314, 0.3217], ...rest.map((id, i) => i < 6 ? [id, L[i % 3], [0.415, 0.7][i / 3 | 0], FW, FH] : [id, R[i % 3], [0.415, 0.7][(i - 6) / 3 | 0], FW, FH])];
}
// U18 und Herren: gezeichnete Seiten direkt nach der U16, genau im Raster der gedruckten Seiten
// (gleiche Feldgrössen und Positionen wie z. B. U16 Schwerzi): Kasten oben links mit Teamfoto,
// Trainer zuerst, dann Torhüter, dann Spieler. Hat ein Team mehr Sticker, als auf eine Doppelseite
// passen, geht es auf einer Fortsetzungsseite weiter.
const PW = 0.1239, PH = 0.2418, LW = 0.1765, LH = 0.1808;      // Hochformat / Querformat wie gedruckt
const COLS_L = [0.0248, 0.1874, 0.3507], COLS_R = [0.5242, 0.6874, 0.8507];
const ROW = [0.0488, 0.3813, 0.7138];
// Felder in genau der Reihenfolge und Position der gedruckten Doppelseiten U16 Schwerzi (127-137 und 138-149).
const FIRST = [[0.2406, 0.3821], [COLS_L[0], ROW[2]], [COLS_L[1], ROW[2]], [COLS_L[2], ROW[2]], [COLS_R[0], ROW[0]], [COLS_R[1], ROW[0]], [COLS_R[2], ROW[0]],
  [COLS_R[2], ROW[1]], [COLS_R[0], ROW[2]], [COLS_R[1], ROW[2]], [COLS_R[2], ROW[2]]];
const NEXT = [[COLS_L[0], ROW[0]], [COLS_L[1], ROW[0]], [COLS_L[0], ROW[2]], [COLS_L[1], ROW[2]], [COLS_L[2], ROW[2]], [COLS_R[0], ROW[0]], [COLS_R[1], ROW[0]], [COLS_R[2], ROW[0]],
  [COLS_R[2], ROW[1]], [COLS_R[0], ROW[2]], [COLS_R[1], ROW[2]], [COLS_R[2], ROW[2]]];
// 9 und 10 Sticker auf der zweiten Doppelseite: rechts unten bündig statt lückenhaft
const NEXT_ORDER = { 9: [0, 1, 2, 3, 4, 5, 6, 7, 11], 10: [0, 1, 2, 3, 4, 5, 6, 7, 10, 11], 11: [0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 11] };
function teamSpreads(base, title, section, photo, coach, coachLandscape, ids) {
  const kind = 'team:' + base.slice(5);
  const slots = [[photo, 0.2606, 0.0901, LW, LH], coachLandscape ? [coach, 0.0242, 0.4055, LW, LH] : [coach, 0.0505, 0.3821, PW, PH]];
  ids.slice(0, FIRST.length).forEach((id, k) => slots.push([id, ...FIRST[k], PW, PH]));
  const spreads = [{ image: base, title, section, kind, slots }];
  const rest = ids.slice(FIRST.length), pos = NEXT_ORDER[rest.length] || NEXT.map((_, i) => i);
  if (rest.length) spreads.push({ image: base + '_1', title, section, kind: kind + ':2', slots: rest.slice(0, 12).map((id, k) => [id, ...NEXT[pos[k]], PW, PH]) });
  return spreads;
}
{
  const at = SPREADS.findIndex((x) => x.image === 'spread11');
  SPREADS.splice(at, 1,
    ...teamSpreads('team_u18', 'U18', 11, 150, 301, true, U18_IDS.slice(1)),
    ...teamSpreads('team_herren', 'Herren', 12, 151, 341, false, HERREN_IDS.slice(1)));
}
// Gold-Varianten liegen genau über dem normalen Feld (wie Holo)
for (const sp of SPREADS) for (const t of [...sp.slots]) if (isAlbum(t[0]) && sp.kind !== 'special') sp.slots.push([t[0] + GOLDV, t[1], t[2], t[3], t[4]]);

// Event-Seiten: vor der Legenden-Seite, eigene Seiten im Album, zählen nicht zu den 100 %
{
  const at = SPREADS.findIndex((x) => x.kind === 'legends');
  SPREADS.splice(at < 0 ? SPREADS.length - 1 : at + 1, 0, ...EVENT_ORDER.map((ev) => ({ image: 'ev_' + ev, title: EVENT_TITLES[ev], section: -1, kind: 'ev:' + ev, slots: eventSlots(ev) })));
}

/** Event-Seiten stehen erst im Album, wenn das Event begonnen hat (oder man schon einen Sticker davon besitzt). */
const ALL_SPREADS = [...SPREADS]; ALL_SPREADS.forEach((s, i) => { s.n = i; });
export function showEvents(open) {
  const L = ALL_SPREADS.filter((s) => !String(s.kind).startsWith('ev:') || open.has(s.kind.slice(3)));
  if (L.length !== SPREADS.length || L.some((s, i) => s !== SPREADS[i])) SPREADS.splice(0, SPREADS.length, ...L);
}

export function sectionOf(id) {
  return SECTIONS.findIndex((s) => id >= s.range[0] && id <= s.range[1]);
}
/** Alle Sticker-Nummern einer Mannschaft (ohne entfernte). */
export function secIds(i) { const [a, b] = SECTIONS[i].range; const out = []; for (let k = a; k <= b; k++) if (isAlbum(k)) out.push(k); return out; }

export function spreadOf(id) {
  return SPREADS.findIndex((s) => s.slots.some((x) => x[0] === id));
}

export function firstSpreadOfSection(i) {
  if (i <= 0) return 0;
  const k = SPREADS.findIndex((s) => s.section === i);
  return k >= 0 ? k : Math.max(0, spreadOf(SECTIONS[i].range[0]));
}

export const CHALLENGES = [
  { id: 'first-pack', title: 'Erstes Päckli öffnen', detail: 'Reisse ein Päckli auf.', reward: 50 },
  { id: 'paste-10', title: '10 Sticker einkleben', detail: 'Klebe 10 Sticker ins Album.', reward: 100 },
  { id: 'team-complete', title: 'Ein Team komplett', detail: 'Fülle eine Teamseite ganz aus.', reward: 150 },
  { id: 'streak-7', title: '7 Tage in Folge', detail: 'Öffne die App 7 Tage hintereinander.', reward: 150 },
  { id: 'dream-team', title: 'Traumteam komplett', detail: 'Stelle alle 6 Positionen auf.', reward: 50 },
  { id: 'half', title: 'Halbes Album', detail: `${Math.ceil(TOTAL / 2)} Team-Sticker eingeklebt.`, reward: 300 },
  { id: 'complete', title: 'Alle Teams komplett', detail: `Alle ${TOTAL} Team-Sticker eingeklebt.`, reward: 1000 },
  ...SECTIONS.map((s, i) => ({
    id: 'badge-' + s.id, title: 'Abzeichen ' + s.title, badge: true,
    detail: `Alle ${secIds(i).length} Sticker eingeklebt.`, reward: 50,
  })),
];

export const WHEEL = [
  { label: '1 Päckli', icon: 'pack' }, { label: '+100 XP', icon: 'bolt' }, { label: '+150 XP', icon: 'bolt' },
  { label: 'Glanz', icon: 'sparkle' }, { label: 'Sticker', icon: 'card' }, { label: '+250 XP', icon: 'bolt' },
  { label: 'Camp', icon: 'mountain' }, { label: 'SPEZIAL', icon: 'crown' }, { label: 'MEGA-RAD', icon: 'wheel' },
];
/** Mega-Glücksrad: Felder -> Server-Ergebnis (0 Legenden-Päckli, 1 Gold, 2 Holo, 3 Raphael Moor). */
export const MEGA_WHEEL = [
  { label: 'Legenden-Päckli', short: 'LEGENDEN', icon: 'flame', r: 0 }, { label: 'Gold-Sticker', short: 'GOLD', icon: 'star', r: 1 },
  { label: 'Holo-Teamfoto', short: 'HOLO', icon: 'rainbow', r: 2 }, { label: 'Legenden-Päckli', short: 'LEGENDEN', icon: 'flame', r: 0 },
  { label: 'Gold-Sticker', short: 'GOLD', icon: 'star', r: 1 }, { label: 'Holo-Teamfoto', short: 'HOLO', icon: 'rainbow', r: 2 },
  { label: 'Gold-Sticker', short: 'GOLD', icon: 'star', r: 1 }, { label: 'Raphael Moor', short: 'RAPHAEL', icon: 'gem', r: 3 },
];

export const DREAM_POSITIONS = ['Torhüter', 'Verteidiger', 'Verteidiger', 'Stürmer', 'Stürmer', 'Stürmer'];

export function isShiny(kind) {
  return kind === 'goldv' || kind === 'logo' || kind === 'teamLogo' || kind === 'club' || kind === 'gold' || kind === 'fizzy'
    || kind === 'holo' || kind === 'legend' || kind === 'oneofone' || kind === 'event' || kind === 'camp';
}

// Holo-Felder liegen genau ueber dem echten Teamfoto (gleiche Position, danach gezeichnet -> obendrauf)
for (const [holo, base] of Object.entries(HOLO_BASE)) {
  const sp = SPREADS.find((x) => x.slots.some((t) => t[0] === base));
  if (sp) { const b = sp.slots.find((t) => t[0] === base); sp.slots.push([+holo, b[1], b[2], b[3], b[4]]); }
}
export const isHolo = (id) => id in HOLO_BASE;
/** Welcher bewegte Effekt gehört zu diesem Sticker? (CSS: [data-fx]) */
export function fxOf(id) {
  if (GOLD_IDS.includes(id) || isGoldV(id)) return 'gold';
  if (id === ONE_OF_ONE) return 'ultra';
  if (LEGEND_IDS.includes(id)) return 'legend';
  if (id in HOLO_BASE) return 'holo';
  if (CAMP_IDS.includes(id)) return 'camp';
  for (const [ev, ids] of Object.entries(EVENT_IDS)) if (ids.includes(id)) return ev;
  return '';
}
/** Sondersticker-Seiten haben eigene Hintergruende (keine gedruckte Seite). */
export const isDrawnPage = (kind) => kind === 'special' || kind === 'legends' || String(kind).startsWith('ev:') || String(kind).startsWith('team:');

/** Alle Sticker, die zu den 100 % zählen: Teams, Camp, Legenden, Gold, Hologramme und alle Event-Sticker + die 12 freien Felder der Gold-Seite. */
// Raphael Moor (1 von 2000) ist ein Bonus-Feld und zählt nicht, damit 100 % für alle erreichbar sind.
export const FIELD_IDS = [...new Set(SPREADS.flatMap((s) => s.slots.map((t) => t[0])))].filter((id) => !isGoldV(id) && !REMOVED_IDS.includes(id) && id !== ONE_OF_ONE);

export const FIELD_TOTAL = FIELD_IDS.length + GOLD_FREE.length;

/** Duell-Sprüche: feste, freundliche Sätze. Der Server kennt nur die Schlüssel. */
export const SPRUCH = { lustig: ['Upsi!', 'Das war knapp!', 'Hoppla, Ball weg!'], fair: ['Gutes Spiel!', 'Danke fürs Spielen!', 'Gleich nochmals?'], frei: ['Viel Glück!', 'Stark gehalten!', 'Schöner Schuss!'], baer: ['Grrrr!', 'Der Bär ist wach!', 'Honig für jedes Tor!'], cool: ['Ganz locker.', 'Eiskalt!', 'Zu schnell für dich!'], profi: ['Saubere Technik!', 'Respekt!', 'Jetzt gilt es!'] };
