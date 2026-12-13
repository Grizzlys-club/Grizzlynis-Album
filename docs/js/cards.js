// Spezial-Sticker im «Prisma»-Stil: jede Art mit eigener Form, eigener Welt und eigenem Look.
// Zeichnet auf 682 x 942 (doppelte Auflösung eines Stickers). Das Foto ist ein Freisteller (PNG/WebP mit Transparenz).
const W = 341 * 2, H = 471 * 2, SYS = 'system-ui, -apple-system, Helvetica, Arial', NAR = `"Arial Narrow", ${SYS}`;
const rand = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const lg = (x, x0, y0, x1, y1, cols) => { const g = x.createLinearGradient(x0, y0, x1, y1); cols.forEach((c, i) => g.addColorStop(i / (cols.length - 1), c)); return g; };
const rg = (x, cx, cy, r0, r1, a, b) => { const g = x.createRadialGradient(cx, cy, r0, cx, cy, r1); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
const IRI = ['#ff6ad5', '#c774e8', '#94d0ff', '#8affc1', '#fff38a', '#ff9a8b', '#ff6ad5'];
function star(x, cx, cy, r, col, n = 4) { x.save(); x.fillStyle = col; x.shadowColor = col; x.shadowBlur = r * 1.5; x.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, rad = i % 2 ? r * 0.25 : r; x.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad); } x.fill(); x.restore(); }
function star5(x, cx, cy, r, col) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rad = i % 2 ? r * 0.45 : r; x.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad); } x.fillStyle = col; x.fill(); }
function player(x, img, cx, top, h, glow, blur = 40) {
  // Freisteller unten bündig auf top + h setzen, nie breiter als die Karte
  let ph = h * 1.08, pw = img.width * ph / img.height;
  if (pw > W - 70) { pw = W - 70; ph = img.height * pw / img.width; }
  const bottom = top + h + 40;
  x.save(); x.shadowColor = glow; x.shadowBlur = blur; x.drawImage(img, cx - pw / 2, bottom - ph, pw, ph); x.restore();
}
const offFace = (px, py) => { const dx = (px - W / 2) / 150, dy = (py - 360) / 190; return dx * dx + dy * dy > 1; };
function fadeBottom(x, y0, y1, col) { const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, col + '00'); g.addColorStop(1, col); x.fillStyle = g; x.fillRect(0, y0, W, H - y0); }
function holo(x, a = 0.45, mode = 'overlay') { x.save(); x.globalCompositeOperation = mode; x.globalAlpha = a; x.fillStyle = lg(x, 0, 0, W, H, IRI); x.fillRect(0, 0, W, H); x.restore(); }
function sheen(x) { x.save(); x.globalCompositeOperation = 'screen'; for (const [o, w, a] of [[-120, 90, .22], [90, 26, .18], [260, 50, .12]]) { const g = x.createLinearGradient(o, 0, o + w + 380, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(o, 0); x.lineTo(o + w, 0); x.lineTo(o + w + 380, H); x.lineTo(o + 380, H); x.fill(); } x.restore(); }
function txt(x, s, px, y, opt = {}) { x.save(); x.textAlign = opt.align || 'center'; x.font = `${opt.w || 900} ${px}px ${opt.f || NAR}`; if (opt.it !== false) x.font = 'italic ' + x.font; x.letterSpacing = (opt.ls || 0) + 'px'; if (opt.glow) { x.shadowColor = opt.glow; x.shadowBlur = opt.blur || 22; } x.fillStyle = opt.fill || '#fff'; x.fillText(s, opt.x ?? W / 2, y); x.restore(); }
function framePath(x, kind) {
  x.beginPath();
  if (kind === 'shield') { const c = 70; x.moveTo(c, 0); x.lineTo(W - c, 0); x.lineTo(W, c); x.lineTo(W, H - 110); x.lineTo(W / 2, H); x.lineTo(0, H - 110); x.lineTo(0, c); x.closePath(); }
  else if (kind === 'diamond') { x.moveTo(W / 2, 0); x.lineTo(W, 120); x.lineTo(W, H - 120); x.lineTo(W / 2, H); x.lineTo(0, H - 120); x.lineTo(0, 120); x.closePath(); }
  else if (kind === 'arch') { x.moveTo(0, H - 40); x.lineTo(0, W / 2); x.arc(W / 2, W / 2, W / 2, Math.PI, 0); x.lineTo(W, H - 40); x.quadraticCurveTo(W, H, W - 40, H); x.lineTo(40, H); x.quadraticCurveTo(0, H, 0, H - 40); x.closePath(); }
  else if (kind === 'ticket') { const r = 40; x.moveTo(0, 0); x.lineTo(W, 0); x.lineTo(W, H / 2 - r); x.arc(W, H / 2, r, -Math.PI / 2, Math.PI / 2, true); x.lineTo(W, H); x.lineTo(0, H); x.lineTo(0, H / 2 + r); x.arc(0, H / 2, r, Math.PI / 2, -Math.PI / 2, true); x.closePath(); }
  else if (kind === 'oct') { const c = 80; x.moveTo(c, 0); x.lineTo(W - c, 0); x.lineTo(W, c); x.lineTo(W, H - c); x.lineTo(W - c, H); x.lineTo(c, H); x.lineTo(0, H - c); x.lineTo(0, c); x.closePath(); }
  else x.roundRect(0, 0, W, H, 46);
}
function frame(x, kind, fill, glow, inner = true) {
  x.save(); framePath(x, kind); x.lineWidth = 22; x.strokeStyle = fill; x.shadowColor = glow; x.shadowBlur = 26; x.stroke(); x.restore();
  if (inner) { x.save(); x.translate(20, 20); x.scale((W - 40) / W, (H - 40) / H); framePath(x, kind); x.lineWidth = 4; x.strokeStyle = 'rgba(255,255,255,.75)'; x.stroke(); x.restore(); }
}
function laurel(x, cx, cy, s, col) { x.save(); x.translate(cx, cy); x.fillStyle = col; for (const side of [-1, 1]) for (let i = 0; i < 9; i++) { const a = Math.PI / 2 + side * (0.35 + i * 0.16); const px = Math.cos(a) * s, py = Math.sin(a) * s * 0.55 - 10; x.save(); x.translate(px * -1, py * -1); x.rotate(a + side * 0.9); x.beginPath(); x.ellipse(0, 0, 18, 7, 0, 0, 7); x.fill(); x.restore(); } x.restore(); }


function fitFont(x, s, px) { let p = px; x.font = `italic 900 ${p}px ${NAR}`; while (x.measureText(s).width > W - 120 && p > 36) { p -= 2; x.font = `italic 900 ${p}px ${NAR}`; } }
function names(x, c, y, fill, glow, sub, subCol, px = 86) {
  x.save(); x.textAlign = 'center';
  x.font = `italic 900 ${px}px ${NAR}`; let s = px; while (x.measureText(c.name).width > W - 120 && s > 40) { s -= 2; x.font = `italic 900 ${s}px ${NAR}`; }
  x.shadowColor = glow; x.shadowBlur = 24; x.fillStyle = fill; x.fillText(c.name, W / 2, y); x.shadowBlur = 0;
  x.font = `800 ${Math.round(px * .36)}px ${SYS}`; x.letterSpacing = '7px'; x.fillStyle = '#fff'; x.fillText(c.last, W / 2 + 3, y + px * .52);
  x.font = `800 19px ${SYS}`; x.letterSpacing = '4px'; x.fillStyle = subCol; x.fillText(sub, W / 2 + 2, y + px * .52 + 40); x.restore();
}
function badge(x, label, x0, y0, fill, col = '#111') { x.save(); x.font = `italic 900 30px ${NAR}`; const w = x.measureText(label).width + 36; x.fillStyle = fill; x.beginPath(); x.roundRect(x0, y0, w, 46, 23); x.fill(); x.fillStyle = col; x.textBaseline = 'middle'; x.fillText(label, x0 + 18, y0 + 25); x.restore(); }

// ===================== GOLD – Schild, Goldstrahlen, Krone, Goldstaub
function gold(x, c, img) {
  const r = rand(5); x.save(); framePath(x, 'shield'); x.clip();
  x.fillStyle = rg(x, W / 2, 360, 20, 900, '#6b4700', '#0d0700'); x.fillRect(0, 0, W, H);
  x.save(); x.translate(W / 2, 360); for (let i = 0; i < 48; i++) { x.rotate(Math.PI / 24); x.fillStyle = i % 2 ? 'rgba(255,210,90,.16)' : 'rgba(255,210,90,.04)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(-34, -1000); x.lineTo(34, -1000); x.fill(); } x.restore();
  x.fillStyle = rg(x, W / 2, 330, 0, 300, 'rgba(255,220,120,.75)', 'rgba(255,220,120,0)'); x.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(255,${200 + r() * 55 | 0},120,${.3 + r() * .7})`; x.beginPath(); x.arc(r() * W, r() * H * .75, 1 + r() * 3.5, 0, 7); x.fill(); }
  player(x, img, W / 2, 175, 560, '#ffcc33');
  fadeBottom(x, 560, 740, '#0d0700'); holo(x, .2); sheen(x);
  x.save(); x.translate(W / 2, 96); x.fillStyle = lg(x, -60, -40, 60, 40, ['#fff6cc', '#ffcf40', '#a8700f', '#ffe680']); x.shadowColor = '#ffcc33'; x.shadowBlur = 20;
  x.beginPath(); x.moveTo(-62, 30); x.lineTo(-72, -28); x.lineTo(-34, 2); x.lineTo(0, -40); x.lineTo(34, 2); x.lineTo(72, -28); x.lineTo(62, 30); x.closePath(); x.fill();
  for (const px of [-72, 0, 72]) { x.beginPath(); x.arc(px, px ? -30 : -42, 8, 0, 7); x.fill(); } x.restore();
  names(x, c, 720, lg(x, 150, 650, 530, 740, ['#fff6cc', '#ffcf40', '#fff6cc']), '#ffb300', (c.team ? c.team + ' · ' : '') + 'GOLD-EDITION', '#ffe9a6');
  x.restore(); frame(x, 'shield', lg(x, 0, 0, W, H, ['#fff6cc', '#ffcf40', '#a8700f', '#ffe680', '#fff6cc']), '#ffcc33');
}

// ===================== RAPHAEL MOOR 1/2000 – Diamant-Form, schwarzer Obsidian, Prisma-Splitter
function ultra(x, c, img) {
  const r = rand(9); x.save(); framePath(x, 'diamond'); x.clip();
  x.fillStyle = '#030306'; x.fillRect(0, 0, W, H);
  // Splitter
  for (let i = 0; i < 26; i++) { x.save(); x.globalAlpha = .18 + r() * .25; x.fillStyle = lg(x, 0, 0, W, H, IRI.slice(i % 4)); x.beginPath(); const cx = r() * W, cy = r() * H; x.moveTo(cx, cy); x.lineTo(cx + (r() - .5) * 420, cy + (r() - .5) * 420); x.lineTo(cx + (r() - .5) * 420, cy + (r() - .5) * 420); x.fill(); x.restore(); }
  x.strokeStyle = 'rgba(255,255,255,.45)'; x.lineWidth = 1.5; for (let i = 0; i < 18; i++) { x.beginPath(); let px = W / 2, py = 380; x.moveTo(px, py); for (let k = 0; k < 4; k++) { px += (r() - .5) * 260; py += (r() - .5) * 260; x.lineTo(px, py); } x.stroke(); }
  x.save(); x.font = `italic 900 120px ${NAR}`; x.textAlign = 'center'; x.fillStyle = lg(x, 0, 120, W, 340, IRI); x.globalAlpha = .22; for (let k = 0; k < 4; k++) x.fillText('1/2000', W / 2 + (k % 2 ? 90 : -90), 210 + k * 130); x.restore();
  x.fillStyle = rg(x, W / 2, 380, 0, 330, 'rgba(200,170,255,.55)', 'rgba(200,170,255,0)'); x.fillRect(0, 0, W, H);
  player(x, img, W / 2, 190, 560, '#d9b8ff', 50);
  fadeBottom(x, 560, 760, '#030306'); holo(x, .5); sheen(x);
  for (let i = 0; i < 12; i++) star(x, 60 + r() * (W - 120), 100 + r() * 560, 7 + r() * 16, '#fff');
  // Diamant-Symbol
  x.save(); x.translate(W / 2, 118); x.fillStyle = lg(x, -40, -30, 40, 30, IRI); x.shadowColor = '#fff'; x.shadowBlur = 24; x.beginPath(); x.moveTo(-40, -10); x.lineTo(-20, -32); x.lineTo(20, -32); x.lineTo(40, -10); x.lineTo(0, 36); x.closePath(); x.fill(); x.restore();
  names(x, c, 715, lg(x, 140, 650, 540, 740, IRI), '#c9a8ff', '1 VON 2000 PÄCKLI', '#e6d6ff');
  x.restore(); frame(x, 'diamond', lg(x, 0, 0, W, H, IRI), '#d9b8ff');
}

// ===================== LEGENDE – Bogen-Form, Galaxie, violette Flammen, Lorbeerkranz
function legend(x, c, img) {
  const r = rand(13); x.save(); framePath(x, 'arch'); x.clip();
  x.fillStyle = lg(x, 0, 0, 0, H, ['#170638', '#2a0b5e', '#06010f']); x.fillRect(0, 0, W, H);
  for (let i = 0; i < 5; i++) { x.fillStyle = rg(x, r() * W, r() * H * .6, 0, 260, ['rgba(180,90,255,.35)', 'rgba(60,140,255,.25)', 'rgba(255,80,200,.25)'][i % 3], 'rgba(0,0,0,0)'); x.fillRect(0, 0, W, H); }
  for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(255,255,255,${r()})`; x.beginPath(); x.arc(r() * W, r() * H * .8, r() * 2.2, 0, 7); x.fill(); }
  // Flammen
  x.save(); x.globalCompositeOperation = 'screen'; for (let i = 0; i < 26; i++) { const fx = 80 + r() * (W - 160), fh = 260 + r() * 300; const g = x.createLinearGradient(0, 760, 0, 760 - fh); g.addColorStop(0, 'rgba(160,80,255,.55)'); g.addColorStop(.6, 'rgba(255,120,220,.25)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(fx - 50, 760); x.quadraticCurveTo(fx - 40 + r() * 30, 760 - fh * .6, fx + (r() - .5) * 40, 760 - fh); x.quadraticCurveTo(fx + 40, 760 - fh * .5, fx + 50, 760); x.fill(); } x.restore();
  player(x, img, W / 2, 170, 570, '#b98aff', 46);
  fadeBottom(x, 560, 740, '#06010f'); holo(x, .18); sheen(x);
  for (const sd of [-1, 1]) { x.save(); x.translate(W / 2 + sd * 250, 700); x.scale(sd, 1); x.strokeStyle = '#ffcf40'; x.lineWidth = 4; x.beginPath(); x.moveTo(0, 90); x.quadraticCurveTo(-30, 0, 10, -90); x.stroke(); x.fillStyle = '#ffcf40'; for (let k = 0; k < 7; k++) { const t = k / 6, px = -20 * Math.sin(t * Math.PI) + 10 * t, py = 80 - t * 165; x.save(); x.translate(px, py); x.rotate(-.9); x.beginPath(); x.ellipse(14, 0, 18, 7, 0, 0, 7); x.fill(); x.restore(); x.save(); x.translate(px, py); x.rotate(.6 + Math.PI); x.beginPath(); x.ellipse(14, 0, 16, 6, 0, 0, 7); x.fill(); x.restore(); } x.restore(); }
  names(x, c, 700, lg(x, 150, 640, 530, 730, ['#ffffff', '#e2c8ff', '#ffffff']), '#b57bff', 'GRIZZLYS-LEGENDE', '#ffd970');
  x.save(); x.font = `900 22px ${SYS}`; x.letterSpacing = '8px'; x.textAlign = 'center'; x.fillStyle = '#ffd970'; x.fillText('★ LEGENDE ★', W / 2 + 4, 120); x.restore();
  x.restore(); frame(x, 'arch', lg(x, 0, 0, W, H, ['#f3e6ff', '#b07cff', '#5b1fb8', '#ffd34d', '#f3e6ff']), '#b98aff');
}

// ===================== WEIHNACHTEN – Schneenacht, Lichterkette, Tannen, Geschenkband
function xmas(x, c, img) {
  const r = rand(17); x.save(); framePath(x, 'rect'); x.clip();
  x.fillStyle = lg(x, 0, 0, 0, H, ['#0b1a3a', '#173a6b', '#0b1a3a']); x.fillRect(0, 0, W, H);
  x.fillStyle = rg(x, W / 2, 320, 0, 360, 'rgba(255,230,180,.5)', 'rgba(255,230,180,0)'); x.fillRect(0, 0, W, H);
  // Tannen
  for (const [tx, s, col] of [[70, 1.1, '#0e3b2a'], [610, 1.3, '#0e3b2a'], [160, .7, '#154d36'], [530, .8, '#154d36']]) { x.save(); x.translate(tx, 700); x.scale(s, s); x.fillStyle = col; for (let k = 0; k < 3; k++) { x.beginPath(); x.moveTo(0, -260 + k * 70); x.lineTo(-90 + k * 6, -120 + k * 70); x.lineTo(90 - k * 6, -120 + k * 70); x.fill(); } x.fillStyle = '#fff'; x.globalAlpha = .8; x.beginPath(); x.moveTo(0, -260); x.lineTo(-30, -215); x.lineTo(30, -215); x.fill(); x.restore(); }
  player(x, img, W / 2, 200, 560, 'rgba(255,240,200,.8)', 36);
  for (let i = 0; i < 160; i++) { const rad = 1 + r() * 4.5, px = r() * W, py = r() * 700; if (!offFace(px, py)) continue; x.fillStyle = `rgba(255,255,255,${.5 + r() * .5})`; x.beginPath(); x.arc(px, py, rad, 0, 7); x.fill(); }
  // Schneehuegel
  x.fillStyle = '#f4f8ff'; x.beginPath(); x.moveTo(0, 650); for (let px = 0; px <= W; px += 60) x.quadraticCurveTo(px + 30, 625 - r() * 20, px + 60, 650); x.lineTo(W, H); x.lineTo(0, H); x.fill();
  x.fillStyle = '#b3001b'; x.fillRect(0, 650, W, H - 650);
  // Geschenkband
  x.fillStyle = lg(x, 0, 0, W, 0, ['#ffd970', '#b8800f', '#ffd970']); x.fillRect(W / 2 - 20, 650, 40, H); 
  x.fillStyle = 'rgba(255,255,255,.08)'; for (let k = -H; k < W; k += 36) { x.beginPath(); x.moveTo(k, 650); x.lineTo(k + 16, 650); x.lineTo(k + 16 + 300, H); x.lineTo(k + 300, H); x.fill(); }
  // Lichterkette
  x.strokeStyle = '#123'; x.lineWidth = 3; x.beginPath(); x.moveTo(-10, 40); x.quadraticCurveTo(W / 2, 160, W + 10, 40); x.stroke();
  const cols = ['#ff3b3b', '#ffd23b', '#3bd16f', '#3bb5ff', '#ff6be0'];
  for (let k = 0; k < 11; k++) { const t = (k + .5) / 11, px = -10 + t * (W + 20), py = 40 + 2 * t * (1 - t) * 120 + 12; x.fillStyle = rg(x, px, py, 0, 30, cols[k % 5], cols[k % 5] + '00'); x.fillRect(px - 30, py - 30, 60, 60); x.fillStyle = cols[k % 5]; x.beginPath(); x.ellipse(px, py, 8, 12, 0, 0, 7); x.fill(); }
  sheen(x);
  x.save(); x.textAlign = 'center'; fitFont(x, c.name, 80); x.fillStyle = '#fff'; x.shadowColor = '#000'; x.shadowBlur = 16; x.fillText(c.name, W / 2, 770); x.shadowBlur = 0;
  x.font = `800 26px ${SYS}`; x.letterSpacing = '8px'; x.fillStyle = '#ffe3a3'; x.fillText(c.last, W / 2 + 4, 812); x.font = `800 17px ${SYS}`; x.letterSpacing = '4px'; x.fillStyle = '#fff'; x.fillText('WEIHNACHTS-EDITION 2026', W / 2 + 2, 858); x.restore();
  badge(x, '❄ XMAS', 40, 60, '#fff', '#b3001b');
  x.restore();
  // Zuckerstangen-Rahmen
  x.save(); framePath(x, 'rect'); x.lineWidth = 24; x.strokeStyle = '#fff'; x.stroke(); x.clip(); x.lineWidth = 24; x.strokeStyle = '#d6202c'; x.setLineDash([22, 22]); framePath(x, 'rect'); x.stroke(); x.restore();
  // Mütze
  x.save(); x.translate(W - 90, 50); x.rotate(.35); x.fillStyle = '#d6202c'; x.beginPath(); x.moveTo(-70, 20); x.quadraticCurveTo(-30, -80, 50, -70); x.quadraticCurveTo(80, -60, 86, -20); x.quadraticCurveTo(40, -40, 50, 20); x.closePath(); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.roundRect(-80, 10, 140, 30, 15); x.fill(); x.beginPath(); x.arc(88, -18, 16, 0, 7); x.fill(); x.restore();
}

// ===================== OSTERN – Frühlingswiese, Eier-Rahmen, Hasenohren
function ostern(x, c, img) {
  const r = rand(21); x.save(); framePath(x, 'arch'); x.clip();
  x.fillStyle = lg(x, 0, 0, 0, H, ['#bfe9ff', '#fff3d6', '#ffe0ef']); x.fillRect(0, 0, W, H);
  x.fillStyle = rg(x, W / 2, 260, 0, 300, 'rgba(255,255,255,.95)', 'rgba(255,255,255,0)'); x.fillRect(0, 0, W, H);
  // Hasenohren hinter Kopf
  for (const s of [-1, 1]) { x.save(); x.translate(W / 2 + s * 70, 180); x.rotate(s * .25); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(0, -60, 42, 140, 0, 0, 7); x.fill(); x.fillStyle = '#ffb3cc'; x.beginPath(); x.ellipse(0, -55, 22, 110, 0, 0, 7); x.fill(); x.restore(); }
  player(x, img, W / 2, 200, 560, 'rgba(255,255,255,.9)', 30);
  // Wiese + Blumen
  x.fillStyle = '#5fc46f'; for (let px = 0; px < W; px += 7) { x.beginPath(); x.moveTo(px, H); x.lineTo(px + 3, 640 - r() * 60); x.lineTo(px + 7, H); x.fill(); }
  x.fillStyle = '#3fa451'; x.fillRect(0, 700, W, H);
  for (let i = 0; i < 18; i++) { const fx = r() * W, fy = 600 + r() * 90, col = ['#fff', '#ffd23b', '#ff8fb1', '#c59bff'][i % 4]; x.fillStyle = col; for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(fx + Math.cos(k * 1.26) * 9, fy + Math.sin(k * 1.26) * 9, 7, 0, 7); x.fill(); } x.fillStyle = '#ffb703'; x.beginPath(); x.arc(fx, fy, 5, 0, 7); x.fill(); }
  // Eier
  [[90, 730, '#ff8fb1', -.3], [W - 90, 740, '#7fd1ff', .25], [180, 770, '#ffd166', .1]].forEach(([ex, ey, col, rot]) => { x.save(); x.translate(ex, ey); x.rotate(rot); x.fillStyle = col; x.beginPath(); x.ellipse(0, 0, 34, 46, 0, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); for (let k = -30; k <= 30; k += 10) x.lineTo(k, (k / 10) % 2 ? -8 : 4); x.stroke(); x.restore(); });
  sheen(x);
  x.save(); x.textAlign = 'center'; fitFont(x, c.name, 80); x.fillStyle = '#fff'; x.strokeStyle = '#2f7a45'; x.lineWidth = 12; x.strokeText(c.name, W / 2, 790); x.fillText(c.name, W / 2, 790);
  x.font = `800 24px ${SYS}`; x.letterSpacing = '8px'; x.fillStyle = '#fff'; x.fillText(c.last, W / 2 + 4, 832); x.font = `800 16px ${SYS}`; x.letterSpacing = '4px'; x.fillText('OSTER-EDITION 2027', W / 2 + 2, 870); x.restore();
  x.restore();
  // Eier-Rahmen
  frame(x, 'arch', lg(x, 0, 0, W, H, ['#ff8fb1', '#ffd166', '#7fd1ff', '#9be37f', '#c59bff']), 'rgba(255,255,255,.8)');
}

// ===================== FASNACHT – Harlekin-Rauten, Konfetti, Maske, Ticket-Form
function fasnacht(x, c, img) {
  const r = rand(25); x.save(); framePath(x, 'ticket'); x.clip();
  const cols = ['#ff3db8', '#ffe14d', '#3dd6ff', '#7cff6b', '#b44dff', '#ff7a2e'];
  for (let i = -2; i < 12; i++) for (let j = -2; j < 14; j++) { x.fillStyle = cols[(i + j + 60) % 6]; x.globalAlpha = .55; x.beginPath(); const cx = i * 80 + (j % 2) * 40, cy = j * 80; x.moveTo(cx, cy - 40); x.lineTo(cx + 40, cy); x.lineTo(cx, cy + 40); x.lineTo(cx - 40, cy); x.fill(); }
  x.globalAlpha = 1; x.fillStyle = rg(x, W / 2, 380, 0, 420, 'rgba(30,5,45,.1)', 'rgba(30,5,45,.85)'); x.fillRect(0, 0, W, H);
  player(x, img, W / 2, 190, 560, '#ff3db8', 40);
  for (let i = 0; i < 140; i++) { const qx = r() * W, qy = r() * H; if (!offFace(qx, qy)) continue; x.save(); x.translate(qx, qy); x.rotate(r() * 6); x.fillStyle = cols[i % 6]; x.fillRect(-7, -3, 14, 6); x.restore(); }
  x.lineWidth = 7; x.lineCap = 'round'; for (let i = 0; i < 7; i++) if (i % 3 !== 1) { x.strokeStyle = cols[i % 6]; x.beginPath(); let px = r() * W, py = -10; x.moveTo(px, py); for (let k = 0; k < 7; k++) { px += (k % 2 ? 40 : -40); py += 60; x.quadraticCurveTo(px + (k % 2 ? 50 : -50), py - 30, px, py); } x.stroke(); }
  fadeBottom(x, 620, 760, '#1e052d'); sheen(x);
  // Maske
  x.save(); x.translate(W / 2, 110); x.fillStyle = lg(x, -90, 0, 90, 0, ['#ff3db8', '#b44dff', '#3dd6ff']); x.beginPath(); x.moveTo(-95, -20); x.quadraticCurveTo(-60, -60, 0, -30); x.quadraticCurveTo(60, -60, 95, -20); x.quadraticCurveTo(90, 40, 30, 42); x.quadraticCurveTo(0, 20, -30, 42); x.quadraticCurveTo(-90, 40, -95, -20); x.fill(); x.fillStyle = '#1e052d'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(s * 42, 0, 22, 13, s * .25, 0, 7); x.fill(); } x.restore();
  names(x, c, 735, '#ffe14d', '#ff3db8', 'FASNACHTS-EDITION 2027', '#fff');
  x.restore();
  x.save(); framePath(x, 'ticket'); x.lineWidth = 22; x.strokeStyle = lg(x, 0, 0, W, H, cols); x.stroke(); x.restore();
}

// ===================== SOMMER – Sonnenuntergang, Palmen, Wellen, Sonnenbrillen-Badge
function sommer(x, c, img) {
  const r = rand(29); x.save(); framePath(x, 'rect'); x.clip();
  x.fillStyle = lg(x, 0, 0, 0, H, ['#3a1c71', '#d76d77', '#ffaf7b', '#ffd36e']); x.fillRect(0, 0, W, H);
  x.fillStyle = rg(x, W / 2, 470, 0, 260, 'rgba(255,240,180,1)', 'rgba(255,200,100,0)'); x.fillRect(0, 0, W, H);
  x.fillStyle = '#ffe27a'; x.beginPath(); x.arc(W / 2, 470, 170, 0, 7); x.fill();
  x.fillStyle = '#ff9f5a'; for (let k = 0; k < 6; k++) x.fillRect(W / 2 - 180, 480 + k * 26, 360, 8 + k * 2);
  // Palmen
  for (const [px, s] of [[40, 1], [W - 40, -1]]) { x.save(); x.translate(px, 760); x.fillStyle = '#2a1033'; x.beginPath(); x.moveTo(-10, 0); x.quadraticCurveTo(s * 30, -250, s * 60, -480); x.lineTo(s * 72, -478); x.quadraticCurveTo(s * 46, -250, 10, 0); x.fill(); for (let k = 0; k < 6; k++) { x.save(); x.translate(s * 66, -480); x.rotate(-Math.PI / 2 + (k - 2.5) * .55); x.beginPath(); x.ellipse(70, 0, 80, 14, 0, 0, 7); x.fill(); x.restore(); } x.restore(); }
  player(x, img, W / 2, 200, 560, 'rgba(255,220,150,.9)', 40);
  x.fillStyle = '#1aa6c9'; x.beginPath(); x.moveTo(0, 690); for (let px = 0; px <= W; px += 50) x.quadraticCurveTo(px + 25, 670, px + 50, 690); x.lineTo(W, H); x.lineTo(0, H); x.fill();
  x.fillStyle = 'rgba(255,255,255,.6)'; x.beginPath(); x.moveTo(0, 700); for (let px = 0; px <= W; px += 50) x.quadraticCurveTo(px + 25, 684, px + 50, 700); x.lineTo(W, 710); x.lineTo(0, 710); x.fill();
  sheen(x);
  x.save(); x.textAlign = 'center'; fitFont(x, c.name, 82); x.fillStyle = '#fff'; x.shadowColor = '#ff5f6d'; x.shadowBlur = 20; x.fillText(c.name, W / 2, 790); x.shadowBlur = 0;
  x.font = `800 24px ${SYS}`; x.letterSpacing = '8px'; x.fillText(c.last, W / 2 + 4, 830); x.font = `800 16px ${SYS}`; x.letterSpacing = '4px'; x.fillStyle = '#fff6d6'; x.fillText('SOMMER-EDITION 2027', W / 2 + 2, 868); x.restore();
  badge(x, '☀ SOMMER', 40, 50, '#ffe27a', '#d6206b');
  x.restore(); frame(x, 'rect', lg(x, 0, 0, W, H, ['#fff36b', '#ff9a3d', '#ff4d6d', '#3de0ff', '#fff36b']), '#ffb347');
}


// ===================== TURNIER – Achteck, Arena, Scheinwerfer, Medaille
function turnier(x, c, img) {
  const r = rand(37); x.save(); framePath(x, 'oct'); x.clip();
  x.fillStyle = lg(x, 0, 0, 0, H, ['#031427', '#0b3a63', '#020b16']); x.fillRect(0, 0, W, H);
  x.save(); x.globalCompositeOperation = 'screen';
  for (const [lx, a] of [[90, .5], [W - 90, .5], [W / 2, .35]]) { const g = x.createLinearGradient(lx, 0, W / 2, 720); g.addColorStop(0, `rgba(190,235,255,${a})`); g.addColorStop(1, 'rgba(190,235,255,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(lx - 24, 0); x.lineTo(lx + 24, 0); x.lineTo(W / 2 + 180, 720); x.lineTo(W / 2 - 180, 720); x.fill(); }
  x.restore();
  for (const lx of [90, W - 90]) star(x, lx, 26, 26, 'rgba(230,248,255,.95)');
  // Spielfeldlinien
  x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 4; x.beginPath(); x.ellipse(W / 2, 760, 260, 70, 0, 0, 7); x.stroke();
  x.fillStyle = rg(x, W / 2, 380, 0, 300, 'rgba(120,210,255,.45)', 'rgba(120,210,255,0)'); x.fillRect(0, 0, W, H);
  player(x, img, W / 2, 190, 560, '#7fd6ff', 40);
  fadeBottom(x, 580, 750, '#020b16'); sheen(x);
  // Medaille
  x.save(); x.translate(W - 120, 120);
  x.fillStyle = '#ff6b00'; x.beginPath(); x.moveTo(-30, -70); x.lineTo(-6, -70); x.lineTo(8, -12); x.lineTo(-14, -12); x.fill();
  x.fillStyle = '#1a6fb0'; x.beginPath(); x.moveTo(30, -70); x.lineTo(6, -70); x.lineTo(-8, -12); x.lineTo(14, -12); x.fill();
  x.fillStyle = lg(x, -40, -10, 40, 70, ['#fff6c8', '#ffcc33', '#a8700f', '#ffe57a']); x.shadowColor = '#7fd6ff'; x.shadowBlur = 24; x.beginPath(); x.arc(0, 26, 40, 0, 7); x.fill();
  x.shadowBlur = 0; x.fillStyle = 'rgba(120,70,0,.85)'; x.font = `italic 900 40px ${NAR}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('1', 0, 28); x.restore();
  badge(x, '🏑 TURNIER', 60, 60, lg(x, 0, 0, 300, 0, ['#e9fbff', '#9fe8ff']), '#03203a');
  names(x, c, 735, lg(x, 150, 660, 530, 750, ['#ffffff', '#9fe8ff', '#ffffff']), '#4fc3ff', 'TURNIER-EDITION 2027', '#9fe8ff');
  x.restore(); frame(x, 'oct', lg(x, 0, 0, W, H, ['#e9fbff', '#5fd0ff', '#1a6fb0', '#9fe8ff', '#e9fbff']), '#5fd0ff');
}

const DRAW = { gold, ultra, legend, weihnachten: xmas, ostern, fasnacht, sommer, turnier };
const SHAPE = { gold: 'shield', ultra: 'diamond', legend: 'arch', weihnachten: 'rect', ostern: 'arch', fasnacht: 'ticket', sommer: 'rect', turnier: 'oct' };

/** Zeichnet einen Spezial-Sticker. info = { name, last, team } */
export function drawCard(kind, img, info) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const n = { name: (info.name || '').toUpperCase(), last: (info.last || '').toUpperCase(), team: (info.team || '').toUpperCase() };
  DRAW[kind](x, n, img);
  return c;
}
export const cardShape = (kind) => SHAPE[kind] || 'rect';

// ===================== TRAININGSCAMP – Polaroid-Look (Querformat)
function mountain(x, cx, cy, s, col) { x.save(); x.translate(cx, cy); x.scale(s, s); x.fillStyle = col; x.beginPath(); x.moveTo(-30, 14); x.lineTo(-8, -16); x.lineTo(2, -2); x.lineTo(12, -12); x.lineTo(30, 14); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(-8, -16); x.lineTo(-14, -8); x.lineTo(-4, -10); x.closePath(); x.fill(); x.restore(); }
function coverImg(x, img, dx, dy, dw, dh, fy = .45) { const s = Math.max(dw / img.width, dh / img.height), sw = dw / s, sh = dh / s; x.drawImage(img, (img.width - sw) / 2, (img.height - sh) * fy, sw, sh, dx, dy, dw, dh); }
export function drawCamp(img, cap, n, of) {
  const CW = 942, CH = 682, c = document.createElement('canvas'); c.width = CW; c.height = CH; const x = c.getContext('2d');
  const r = rand(n * 31);
  x.fillStyle = '#f6f1e7'; x.beginPath(); x.roundRect(0, 0, CW, CH, 26); x.fill();
  for (let i = 0; i < 1800; i++) { x.fillStyle = `rgba(0,0,0,${r() * .035})`; x.fillRect(r() * CW, r() * CH, 2, 2); }
  const px = 34, py = 34, pw = CW - 68, ph = CH - 170;
  x.save(); x.beginPath(); x.roundRect(px, py, pw, ph, 12); x.clip(); coverImg(x, img, px, py, pw, ph);
  x.globalCompositeOperation = 'soft-light'; let g = x.createLinearGradient(px, py, px + pw, py + ph); g.addColorStop(0, '#ffb347'); g.addColorStop(1, '#1f3a5a'); x.fillStyle = g; x.globalAlpha = .5; x.fillRect(px, py, pw, ph);
  x.globalCompositeOperation = 'screen'; x.globalAlpha = 1; g = x.createRadialGradient(px + pw, py, 0, px + pw, py, 420); g.addColorStop(0, 'rgba(255,140,40,.5)'); g.addColorStop(1, 'rgba(255,140,40,0)'); x.fillStyle = g; x.fillRect(px, py, pw, ph);
  x.restore();
  x.save(); x.translate(px + 26, py + 22); x.fillStyle = '#ff6b00'; x.beginPath(); x.roundRect(0, 0, 330, 58, 10); x.fill(); mountain(x, 40, 30, 1.1, '#1a1a1a');
  x.fillStyle = '#fff'; x.font = `italic 900 32px ${NAR}`; x.textBaseline = 'middle'; x.fillText('TRAININGSCAMP', 82, 31); x.restore();
  x.save(); x.translate(px + pw - 64, py + 52); x.fillStyle = 'rgba(0,0,0,.75)'; x.beginPath(); x.arc(0, 0, 40, 0, 7); x.fill(); x.strokeStyle = '#ff6b00'; x.lineWidth = 4; x.stroke();
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 26px ${SYS}`; x.fillText(String(n).padStart(2, '0'), 0, -6); x.font = `800 14px ${SYS}`; x.fillStyle = '#ffb27a'; x.fillText('/' + of, 0, 18); x.restore();
  for (const [tx, rot] of [[90, -.35], [CW - 90, .35]]) { x.save(); x.translate(tx, 14); x.rotate(rot); x.fillStyle = 'rgba(255,214,140,.75)'; x.fillRect(-60, -16, 120, 32); x.restore(); }
  x.fillStyle = '#1a1a1a'; x.textAlign = 'left'; x.font = `italic 900 54px ${NAR}`; let s = 54; while (x.measureText(cap.toUpperCase()).width > CW - 200 && s > 30) { s -= 2; x.font = `italic 900 ${s}px ${NAR}`; }
  x.fillText(cap.toUpperCase(), px + 4, CH - 64);
  x.font = `800 18px ${SYS}`; x.letterSpacing = '5px'; x.fillStyle = '#ff6b00'; x.fillText('GRIZZLYS · TRAININGSCAMP 2026', px + 6, CH - 28); x.letterSpacing = '0px';
  mountain(x, CW - 80, CH - 66, 1.6, '#1a1a1a');
  return c;
}
