#!/usr/bin/env node
/**
 * Vector graphics for the real room (stickers, labels, keyboard, screens, book spines), redrawn from the
 * owner's photos and rendered through Chromium so Arabic shaping is correct.
 *   node 3d-source/real-room/make_graphics.mjs [only,names]
 * Writes 3d-source/real-room/out/g/*.png and out/keyboard.json.
 */
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

const out = '3d-source/real-room/out/g/';
await mkdir(out, { recursive: true });
const svg = (w, h, body) => ({ w, h, html: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>` });
const html = (w, h, body) => ({ w, h, html: `<div style="position:relative;width:${w}px;height:${h}px;overflow:hidden">${body}</div>` });
const G = {};

// ---- DEVO wordmark, traced from p02 (chair embroidery) and p09 (desk mat)
const devo = (c) => `<g fill="none" stroke="${c}" stroke-width="22" stroke-linejoin="miter">
 <path d="M4 11H88Q136 11 136 62V74Q136 129 84 129H25V66"/><path d="M0 0L64 62" stroke="none"/><path fill="${c}" stroke="none" d="M0 0H40L66 58Z"/>
 <path d="M282 11H214Q172 11 172 52V88Q172 129 214 129H282M178 70H272"/>
 <path d="M300 0L362 124L420 0" stroke-width="25"/>
 <path d="M468 34Q484 11 516 11H528Q578 11 578 62V78Q578 129 528 129H506Q456 129 456 84"/><path d="M470 92L548 38M512 42H552V74" stroke-width="16"/></g>`;
G.devo = svg(600, 160, `<g transform="translate(8 10)">${devo('#fff')}</g>`);

G.reboot = svg(900, 260, `<rect width="900" height="260" fill="none"/>
 <g fill="none" stroke="#1d5fae" stroke-width="7"><rect x="14" y="112" width="34" height="38"/><path d="M14 131H48M31 112V150"/></g>
 <text x="60" y="180" font-family="Century Gothic,Segoe UI" font-weight="700" font-size="172" textLength="548" lengthAdjust="spacingAndGlyphs" fill="#15141c">reboot</text>
 <rect x="620" y="14" width="232" height="232" fill="#1f6fc4"/>
 <text x="652" y="222" font-family="Segoe UI Light,Segoe UI" font-size="150" letter-spacing="-4" fill="#eef5ff">01</text>`);
G.up = svg(440, 460, `<g stroke-linejoin="round">
 <path id="o" d="M108 28L196 122H262Q388 122 388 232Q388 334 286 340V404H150V356Q58 344 58 262V160H28Z" fill="#fff" stroke="#fff" stroke-width="44"/>
 <path d="M108 40L186 122H262Q376 122 376 232Q376 328 274 330V392H162V346Q70 336 70 262V148H40Z" fill="#fff" stroke="#d3142e" stroke-width="24"/>
 <path d="M118 150V254Q118 298 156 298Q194 298 194 254V150" fill="none" stroke="#d3142e" stroke-width="20"/>
 <path d="M236 372V172H284Q330 172 330 218Q330 264 284 264H262" fill="none" stroke="#d3142e" stroke-width="20"/></g>`);
G.hx = svg(400, 240, `<g fill="none" stroke="#e3182c" stroke-width="20" stroke-linecap="square">
 <path d="M70 60L52 128M128 48L108 124M62 98L122 82"/><path d="M168 66Q236 104 330 196" stroke-width="24"/><path d="M322 34Q262 104 178 150Q104 186 30 176" stroke-width="18"/></g>`);
G.husain = svg(520, 240, `<text x="260" y="150" text-anchor="middle" direction="rtl" font-family="Arabic Typesetting" font-weight="700" font-size="210" fill="#fff" stroke="#fff" stroke-width="6" stroke-linejoin="round">حسين</text>`);
G.panel = svg(760, 150, `<rect width="760" height="150" rx="26" fill="#0c0c0f"/><rect x="16" y="22" width="180" height="106" rx="14" fill="#050507" stroke="#1b1b21" stroke-width="3"/>
 <path d="M196 118Q226 112 226 76Q226 38 252 34" fill="none" stroke="#d8d8de" stroke-width="4"/>
 <g fill="#ececf1" font-family="Segoe UI" font-size="62" text-anchor="middle"><text x="286" y="96">S</text><text x="372" y="96">1</text><text x="446" y="96">2</text><text x="520" y="96">3</text></g>
 <g fill="none" stroke="#ececf1" stroke-width="7"><path d="M584 90L608 54L632 90M676 54L700 90L724 54"/></g>`);

// ---- RGB remote (p09, p11, p12)
{
  const cols = [92, 200, 308]; let s = `<rect width="400" height="980" rx="70" fill="#17171c"/><rect x="6" y="6" width="388" height="968" rx="66" fill="none" stroke="#26262e" stroke-width="5"/>`;
  const W = '#e9e8ef';
  const rows = [
    [[W, 'OFF', '#3b82f6'], [W, 'AUTO', '#64748b'], [W, '⏻', '#dc2626']],
    [['#e0262b', 'R', '#e0262b'], ['#14803c', 'G', '#14803c'], ['#2037a8', 'B', '#2037a8']],
    [['#d3cf1c', '', ''], ['#138a3e', '', ''], ['#1678e6', '', '']],
    [['#e2262e', '', ''], ['#5a27a3', '', ''], [W, 'W', '#c2410c']],
    [[W, 'MODE+', '#dc2626'], [W, 'SPEED+', '#dc2626'], [W, '☀', '#dc2626']],
    [[W, 'MODE-', '#dc2626'], [W, 'SPEED-', '#dc2626'], [W, '☼', '#dc2626']],
    [[W, '♪', '#ca8a04'], [W, '♫', '#ca8a04'], [W, '♩', '#ca8a04']],
    [[W, '◷', '#ca8a04'], [W, '◶', '#ca8a04'], [W, '◵', '#ca8a04']],
  ];
  rows.forEach((r, i) => r.forEach(([fill, t, ring], j) => {
    const x = cols[j], y = 96 + i * 100;
    s += `<circle cx="${x}" cy="${y}" r="38" fill="${ring || '#fff'}"/><circle cx="${x}" cy="${y}" r="34" fill="${fill === W ? '#fff' : '#f3f3f6'}"/><circle cx="${x}" cy="${y}" r="${fill === W ? 32 : 31}" fill="${fill}"/>`;
    if (t) s += `<text x="${x}" y="${y + (t.length > 2 ? 6 : 14)}" text-anchor="middle" font-family="Segoe UI Symbol,Segoe UI" font-weight="600" font-size="${t.length > 4 ? 14 : t.length > 2 ? 18 : 36}" fill="${fill === W ? '#3a3a44' : '#fff'}">${t}</text>`;
  }));
  s += `<text x="200" y="918" text-anchor="middle" font-family="Segoe UI" font-weight="700" font-size="30"><tspan fill="#e0262b">RGB</tspan><tspan fill="#d6a11c"> MUSIC</tspan></text>`;
  G.remote = svg(400, 980, s);
}

// ---- Laptop keyboard: geometry rects (mm) shared with Blender, legends drawn here
{
  const P = 19, g = 2.6, rows = [];
  const ar = { q: 'ض', w: 'ص', e: 'ث', r: 'ق', t: 'ف', y: 'غ', u: 'ع', i: 'ه', o: 'خ', p: 'ح', '[': 'ج', ']': 'د', a: 'ش', s: 'س', d: 'ي', f: 'ب', g: 'ل', h: 'ا', j: 'ت', k: 'ن', l: 'م', ';': 'ك', "'": 'ط', z: 'ئ', x: 'ء', c: 'ؤ', v: 'ر', b: 'لا', n: 'ى', m: 'ة', ',': 'و', '.': 'ز', '/': 'ظ', '`': 'ذ' };
  const row = (y, h, list) => { let x = 0; for (const [t, w = 1, sub] of list) { if (t !== null) rows.push({ t, sub, x: +(x * P).toFixed(2), y, w: +(w * P - g).toFixed(2), h }); x += w; } };
  const k = (s) => [...s].map((c) => [c.toUpperCase(), 1, ar[c]]);
  row(0, 11.5, [['Esc', 1.2], ...['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12'].map((f) => [f, 1.0]), ['Ins', 0.9], ['Del', 0.9]]);
  row(14.4, 16.4, [['`', 0.9, 'ذ'], ...'1234567890'.split('').map((d, i) => [d, 1, '٠١٢٣٤٥٦٧٨٩'[+d]]), ['-', 1], ['=', 1], ['Backspace', 2.1]]);
  row(33.4, 16.4, [['Tab', 1.4], ...k('qwertyuiop[]'), ['\\', 1.6]]);
  row(52.4, 16.4, [['CapsLk', 1.7], ...k("asdfghjkl;'"), ['Enter', 2.3]]);
  row(71.4, 16.4, [['Shift', 2.2], ...k('zxcvbnm,./'), ['Shift', 2.8]]);
  row(90.4, 16.4, [['Ctrl', 1.3], ['Fn', 1], ['⊞', 1], ['Alt', 1], ['', 5.4], ['Alt', 1], ['Ctrl', 1.1]]);
  rows.push({ t: '◂', x: 12.0 * P, y: 99.0, w: 16.4, h: 7.8 }, { t: '▴', x: 13.0 * P, y: 90.4, w: 16.4, h: 7.8 }, { t: '▾', x: 13.0 * P, y: 99.0, w: 16.4, h: 7.8 }, { t: '▸', x: 14.0 * P, y: 99.0, w: 16.4, h: 7.8 });
  const KW = 285, KH = 107, S = 7;
  await writeFile('3d-source/real-room/out/keyboard.json', JSON.stringify({ w: KW, h: KH, keys: rows }));
  const esc = (t) => t.replace('&', '&amp;').replace('<', '&lt;');
  G.keys = svg(KW * S, KH * S, `<rect width="100%" height="100%" fill="#1b1b20"/>` + rows.map((r) => {
    const long = r.t.length > 1, x = r.x * S, y = r.y * S;
    return `<text x="${x + 20}" y="${y + (long ? r.h * S / 2 + 9 : 42)}" font-family="Segoe UI" font-size="${long ? 27 : 36}" fill="#e8e8ee">${esc(r.t)}</text>` +
      (r.sub ? `<text x="${x + r.w * S - 20}" y="${y + r.h * S - 18}" text-anchor="end" font-family="Segoe UI" font-size="38" fill="#e8e8ee">${r.sub}</text>` : '');
  }).join(''));
}
G.laptoplabels = svg(760, 260, `<rect x="6" y="6" width="120" height="120" rx="8" fill="#1a1a1d"/><path d="M6 14Q6 6 14 6H126V60L6 104Z" fill="#c8202b"/><text x="20" y="52" font-family="Segoe UI" font-weight="700" font-size="30" fill="#fff">AMD</text><text x="20" y="112" font-family="Segoe UI" font-size="21" fill="#ddd">RYZEN</text>
 <rect x="140" y="6" width="120" height="120" rx="8" fill="#b81722"/><text x="154" y="56" font-family="Segoe UI" font-weight="700" font-size="25" fill="#fff">AMD</text><text x="154" y="92" font-family="Segoe UI" font-size="21" fill="#fff">RADEON</text>
 <rect x="290" y="6" width="456" height="120" rx="6" fill="#e9e9ec"/><g fill="#333"><rect x="306" y="22" width="150" height="10"/><rect x="306" y="44" width="230" height="7"/><rect x="306" y="60" width="200" height="7"/><rect x="306" y="76" width="220" height="7"/><rect x="306" y="92" width="170" height="7"/>${Array.from({ length: 46 }, (_, i) => `<rect x="${566 + i * 3.6}" y="26" width="${i % 3 ? 1.3 : 2.4}" height="76"/>`).join('')}</g>
 <rect x="6" y="150" width="230" height="76" rx="4" fill="#a7a7ae"/><text x="24" y="206" font-family="Segoe UI" font-weight="700" font-size="50" fill="#2a2a30">Lenovo</text>
 <text x="290" y="200" font-family="Segoe UI" font-weight="600" font-size="34" fill="#1b1b20">◗◖ Dolby Audio</text>`);

// ---- Tablet: the study page visible in p09
{
  const tools = ['▤', '✎', '⌫', '◇', '♡', '✦', '|', '●r', '●g', '●k', '●b', '●p', '▬', '↶', '↷', '△', '△', '△', '△', '✐', '♙', '▣', '⟲', '▤', '|', '⠿'];
  G.tablet = html(1600, 1000, `<div style="position:absolute;inset:0;background:#e9ead7"></div>
  <div style="position:absolute;inset:0 0 auto;height:42px;background:#15151a;color:#ececf0;font:600 20px 'Segoe UI';line-height:42px;padding:0 26px">4:11 &nbsp; Tue 22 Dec<span style="float:right">⌔ ▮▮▮ 71%</span></div>
  <div style="position:absolute;inset:42px 0 auto;height:58px;background:#f3f4e6;color:#4b4b52;font:24px/58px 'Segoe UI';padding:0 40px">‹ &nbsp; Computer_Organization</div>
  <div style="position:absolute;inset:100px 0 auto;height:60px;background:#202026;color:#e6e6ea;font:28px/60px 'Segoe UI Symbol';display:flex;justify-content:space-around;padding:0 24px">${tools.map((t) => t.startsWith('●') ? `<span style="color:${{ r: '#dc2626', g: '#15803d', k: '#3f3f46', b: '#1d4ed8', p: '#3730a3' }[t[1]]}">●</span>` : `<span>${t}</span>`).join('')}</div>
  <div style="position:absolute;left:300px;top:160px;width:1000px;height:840px;background:#fbfbee"></div>
  <div dir="rtl" style="position:absolute;left:400px;top:196px;width:230px;font:700 62px 'Dubai';color:#312e81;text-align:center">مذكراتي</div>
  <div style="position:absolute;left:400px;top:300px;width:230px;text-align:center;font:15px 'Segoe UI';color:#6b7280">My study notes</div>
  <div style="position:absolute;left:400px;top:452px;font:600 17px 'Segoe UI';letter-spacing:2px;color:#8b8b95">ITCS222 · UNIVERSITY OF BAHRAIN</div>
  <div style="position:absolute;left:400px;top:480px;font:700 74px/82px 'Segoe UI';color:#24242c">Computer<br>Organization</div>
  <div style="position:absolute;left:400px;top:658px;font:34px 'Segoe UI';color:#4b4b55">Study notes</div>
  <div style="position:absolute;left:400px;top:800px;width:760px;height:44px;background:#eeeede"></div>`);
}

// ---- Books and shelf print (p01, p07, p13)
{
  // Musashi, Arabic edition: seven volumes; the seventh spine is half hidden by the shelf edge in the photos.
  const top = ['#e7dcd8', '#5a4aa8', '#2b48c4', '#7a2433', '#b8412c', '#2346c8', '#c9a227'], n = [7, 6, 5, 4, 3, 2, 1], names = ['السابع', 'السادس', 'الخامس', 'الرابع', 'الثالث', 'الثاني', 'الأول'];
  let s = '';
  top.forEach((c, i) => {
    const x = i * 120, tc = i === 0 ? '#5b3440' : '#f4e9e4';
    s += `<rect x="${x}" width="120" height="1240" fill="${c}"/><text transform="translate(${x + 74} 300) rotate(90)" text-anchor="middle" direction="rtl" font-family="Dubai" font-weight="700" font-size="46" fill="${tc}">إيجي يوشيكاوا</text>`;
  });
  s += `<path d="M0 640Q420 470 840 560V1240H0Z" fill="#c01f33"/>`;
  s += `<text x="420" y="760" text-anchor="middle" direction="rtl" font-family="Dubai" font-weight="700" font-size="190" textLength="800" lengthAdjust="spacingAndGlyphs" fill="#fff">موساشي</text>`;
  top.forEach((c, i) => { const x = i * 120; s += `<text transform="translate(${x + 74} 950) rotate(90)" text-anchor="middle" direction="rtl" font-family="Dubai" font-size="38" fill="#ffe4e4">الجزء ${names[i]}</text><text x="${x + 60}" y="1150" text-anchor="middle" font-family="Segoe UI" font-style="italic" font-weight="600" font-size="84" fill="#fff">${n[i]}</text>`; });
  G.musashi = svg(840, 1240, s);
}
G.reading = svg(900, 1160, `<defs><radialGradient id="a" cx=".3" cy=".36" r=".52"><stop offset="0" stop-color="#ffb14a"/><stop offset=".32" stop-color="#e2541f"/><stop offset=".68" stop-color="#7c1d22"/><stop offset="1" stop-color="#141432" stop-opacity="0"/></radialGradient><radialGradient id="b" cx=".84" cy=".46" r=".4"><stop offset="0" stop-color="#4a86d8"/><stop offset="1" stop-color="#141432" stop-opacity="0"/></radialGradient><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".012 .02" numOctaves="4" seed="8"/><feColorMatrix values="0 0 0 0 .02  0 0 0 0 .02  0 0 0 0 .07  1.6 0 0 0 -.55"/></filter></defs>
 <rect width="900" height="1160" fill="#12122a"/><rect width="900" height="1160" fill="url(#a)"/><rect width="900" height="1160" fill="url(#b)"/><rect width="900" height="1160" filter="url(#n)" opacity=".85"/>
 <path d="M150 620Q230 560 210 470Q196 410 250 372M212 492Q160 470 130 420M224 440Q280 420 300 380" stroke="#120a12" stroke-width="15" fill="none" stroke-linecap="round"/>
 <path d="M700 330Q640 420 706 480Q760 540 688 640" stroke="#b9d4ff" stroke-width="16" fill="none" opacity=".75" stroke-linecap="round"/>
 <path d="M0 830Q220 740 420 810T900 760V1160H0Z" fill="#07070f"/>
 <g font-family="Georgia" fill="#f3f1f6" text-anchor="middle"><text x="450" y="170" font-size="150" textLength="770" lengthAdjust="spacingAndGlyphs">READING</text><text x="450" y="282" font-size="92" textLength="640" letter-spacing="8">EXPLORER</text></g>
 <rect x="24" y="24" width="852" height="1112" fill="none" stroke="#f2c230" stroke-width="0"/>`);
G.allah = svg(900, 700, `<defs><pattern id="o" width="50" height="50" patternUnits="userSpaceOnUse"><rect width="50" height="50" fill="#4a1a26"/><path d="M25 4L46 25L25 46L4 25Z" fill="none" stroke="#b9a48c" stroke-width="4"/><circle cx="25" cy="25" r="6" fill="#b9a48c"/></pattern><filter id="s"><feTurbulence type="fractalNoise" baseFrequency=".6" numOctaves="3"/><feColorMatrix values="0 0 0 0 .35 0 0 0 0 .33 0 0 0 0 .35 0 0 0 .5 0"/></filter></defs>
 <rect width="900" height="700" fill="url(#o)"/><rect x="66" y="66" width="768" height="568" fill="#1c1418"/><rect x="80" y="80" width="740" height="540" fill="#9b97a0"/><rect x="80" y="80" width="740" height="540" filter="url(#s)"/><rect x="104" y="104" width="692" height="492" fill="none" stroke="#221c22" stroke-width="5"/>
 <text x="450" y="582" text-anchor="middle" direction="rtl" font-family="Traditional Arabic,Arabic Typesetting" font-weight="400" font-size="660" fill="#121014" textLength="600" lengthAdjust="spacingAndGlyphs">الله</text>`);
{
  const mark = (x, y, r, c) => `<g transform="translate(${x} ${y})" fill="none" stroke="${c}" stroke-width="5"><circle r="${r}"/><circle r="${r * 0.66}"/>${[0, 45, 90, 135].map((a) => `<path transform="rotate(${a})" d="M0 ${-r}Q${r * 0.5} 0 0 ${r}Q${-r * 0.5} 0 0 ${-r}"/>`).join('')}</g>`;
  const c = '#d9cdbb';
  // p01: one low line on the front, "Daniya * دانية", and the same line running up the narrow side
  const line = (f) => `<g transform="scale(${f} 1)"><text x="-40" y="0" text-anchor="end" font-family="Bahnschrift" font-weight="600" font-size="150" fill="${c}" transform="scale(.72 1)">Daniya</text></g><text x="${-32 * f - 4}" y="44" text-anchor="end" font-family="Bahnschrift" font-size="36" fill="${c}">Perfumes</text><g transform="translate(24 -44)" fill="${c}">${[0, 72, 144, 216, 288].map((a) => `<path transform="rotate(${a})" d="M0 0Q18 -18 0 -44Q-18 -18 0 0"/>`).join('')}</g><text x="74" y="4" direction="rtl" text-anchor="end" font-family="Arabic Typesetting" font-weight="700" font-size="190" fill="${c}">دانية</text><text x="90" y="56" direction="rtl" text-anchor="end" font-family="Dubai" font-size="40" fill="${c}">عطور</text>`;
  G.bagfront = svg(800, 1000, `<rect width="800" height="1000" fill="#17121a"/>${mark(20, 60, 74, c)}${mark(776, 60, 74, c)}<g transform="translate(420 730)">${line(1)}</g>`);
  G.bagside = svg(400, 1000, `<rect width="400" height="1000" fill="#17121a"/><g transform="translate(230 470) rotate(-90) scale(1.12)">${line(1)}</g>`);
}
G.watchbox = svg(460, 760, `<rect width="460" height="760" fill="#eeecf0"/><text x="230" y="80" text-anchor="middle" font-family="Segoe UI" font-size="30" fill="#8b8990" letter-spacing="3">WATCH</text><path d="M170 200H290L282 290H178ZM178 560H282L290 660H170Z" fill="#23232a"/><rect x="146" y="272" width="168" height="306" rx="44" fill="#16161b" stroke="#3d3d46" stroke-width="8"/><rect x="162" y="290" width="136" height="270" rx="30" fill="#0d1a33"/><text x="230" y="410" text-anchor="middle" font-family="Bahnschrift" font-size="84" fill="#7fb6ff">10</text><text x="230" y="494" text-anchor="middle" font-family="Bahnschrift" font-size="84" fill="#cfe2ff">08</text>`);
G.card = svg(1200, 560, `<rect width="1200" height="560" fill="#d01f2b"/><g fill="none" stroke="#ffd9d9" stroke-width="7" transform="translate(70 74)"><circle r="16"/>${Array.from({ length: 10 }, (_, i) => `<path transform="rotate(${i * 36})" d="M0 -24V-38"/>`).join('')}</g><text x="126" y="66" font-family="Segoe UI" font-weight="600" font-size="25" fill="#ffe3e3">Startup</text><text x="126" y="96" font-family="Segoe UI" font-weight="600" font-size="25" fill="#ffe3e3">Weekend</text>
 <rect x="70" y="150" width="1010" height="320" fill="#f3edf4"/><text x="92" y="190" font-family="Segoe UI" font-weight="700" font-size="24" fill="#5b2a36">TEAM NAME</text><text x="250" y="352" font-family="Segoe Print" font-size="104" fill="#221c33" transform="rotate(1 250 352)">Wain Garagna</text>
 <g transform="translate(1100 470) scale(.17)" fill="none" stroke="#fff" stroke-width="44"><path d="M60 330V60M-10 130L60 50L130 130"/><path d="M230 400V160H290Q360 160 360 230Q360 300 290 300H230"/></g>`);
G.card.html = G.card.html.replace(/<text x="126"[^>]*>(Startup|Weekend)<\/text>/g, '<rect x="126" y="50" width="120" height="8" fill="#ffd9d9"/><rect x="126" y="72" width="150" height="8" fill="#ffd9d9"/>').replace('TEAM NAME', '').replace(/<rect x="126" y="50" width="120" height="8" fill="#ffd9d9"\/><rect x="126" y="72" width="150" height="8" fill="#ffd9d9"\/>(?=.*<rect x="126")/, '');
G.jar = svg(1400, 260, `<rect width="1400" height="260" fill="#d9d3cf"/><g fill="#5a5052"><rect x="80" y="40" width="300" height="16"/><rect x="80" y="76" width="420" height="10"/><rect x="80" y="100" width="380" height="10"/><rect x="80" y="124" width="400" height="10"/><rect x="620" y="60" width="240" height="60" fill="#8b5a44"/><rect x="620" y="140" width="340" height="10"/><rect x="620" y="162" width="280" height="10"/>${Array.from({ length: 50 }, (_, i) => `<rect x="${1080 + i * 4}" y="60" width="${i % 4 ? 1.6 : 3}" height="110"/>`).join('')}</g>`);
G.boxblue = svg(600, 600, `<rect width="600" height="600" fill="#122a55"/><circle cx="330" cy="330" r="150" fill="#0a0e18" stroke="#6b8fc7" stroke-width="10"/><circle cx="330" cy="330" r="96" fill="#111a2e" stroke="#2c4778" stroke-width="12"/><circle cx="296" cy="292" r="22" fill="#9ec1f4" opacity=".7"/><rect x="40" y="40" width="220" height="26" fill="#c9d6ec"/><rect x="40" y="82" width="150" height="14" fill="#7d96c0"/>`);
G.boxred = svg(600, 440, `<rect width="600" height="440" fill="#8e3436"/><rect x="150" y="150" width="190" height="130" rx="8" fill="#efe7ea"/><rect x="180" y="180" width="130" height="70" fill="#a4474a"/><rect x="350" y="196" width="70" height="56" rx="6" fill="#efe7ea"/>`);
G.boxblack = svg(600, 600, `<rect width="600" height="600" fill="#15151b"/><rect x="50" y="60" width="200" height="22" fill="#8d8d99"/><rect x="50" y="98" width="130" height="12" fill="#55555f"/><rect x="50" y="470" width="500" height="3" fill="#40404a"/><circle cx="420" cy="260" r="90" fill="none" stroke="#33333d" stroke-width="16"/>`);
// ---- Figure faces
G.luffy = svg(512, 512, `<g><circle cx="150" cy="286" r="50" fill="#0f0b0c"/><circle cx="362" cy="286" r="50" fill="#0f0b0c"/><circle cx="168" cy="266" r="14" fill="#fff"/><circle cx="380" cy="266" r="14" fill="#fff"/><path d="M110 214Q150 196 186 212M326 212Q364 196 402 214" stroke="#0f0b0c" stroke-width="13" fill="none"/><path d="M128 352H176M140 342V364M160 342V364" stroke="#7d3a2c" stroke-width="7" fill="none"/><path d="M214 392Q256 418 300 392" stroke="#6b2a22" stroke-width="9" fill="none"/></g>`);
G.kakashi = svg(512, 512, `<path d="M0 300Q256 250 512 300V512H0Z" fill="#23283c"/><path d="M0 120L512 190V276L0 214Z" fill="#20263a"/><path d="M150 128L356 158V232L150 208Z" fill="#b9bdc9"/><path d="M252 154Q276 160 266 184Q250 196 238 180Q232 160 252 154M266 184L286 196" fill="none" stroke="#4b5060" stroke-width="8"/><circle cx="356" cy="292" r="30" fill="#141218"/><circle cx="364" cy="282" r="8" fill="#fff"/><path d="M310 262Q356 240 404 268" stroke="#141218" stroke-width="10" fill="none"/>`);
G.yuji = svg(512, 512, `<circle cx="160" cy="290" r="42" fill="#5a2a1c"/><circle cx="352" cy="290" r="42" fill="#5a2a1c"/><circle cx="160" cy="290" r="22" fill="#160b0a"/><circle cx="352" cy="290" r="22" fill="#160b0a"/><circle cx="174" cy="276" r="11" fill="#fff"/><circle cx="366" cy="276" r="11" fill="#fff"/><path d="M106 250Q156 226 206 252M306 252Q356 226 406 250" stroke="#2a1410" stroke-width="14" fill="none"/><path d="M108 210Q156 188 200 206M312 206Q356 188 404 210" stroke="#6a3136" stroke-width="13" fill="none"/><path d="M120 344Q156 356 190 346M322 346Q356 356 392 344" stroke="#7a3a34" stroke-width="6" fill="none"/><path d="M220 396Q256 408 292 396" stroke="#7a2f2a" stroke-width="8" fill="none"/>`);
G.turbah = svg(512, 512, `<rect width="512" height="512" fill="#808080"/><g fill="none" stroke="#bdbdbd" stroke-width="9"><circle cx="256" cy="256" r="214"/><circle cx="256" cy="256" r="146"/><circle cx="256" cy="256" r="180" stroke-width="22" stroke-dasharray="10 18"/></g>`);

const only = process.argv[2]?.split(',');
const browser = await chromium.launch();
const list = Object.entries(G).filter(([n]) => !only || only.includes(n));
await Promise.all(Array.from({ length: 4 }, async (_, k) => {
  const page = await browser.newPage();
  for (const [name, { w, h, html: body }] of list.filter((_, i) => i % 4 === k)) {
    await page.setViewportSize({ width: w, height: h });
    await page.setContent(`<style>*{margin:0;box-sizing:border-box}svg{display:block}</style>${body}`);
    await page.screenshot({ path: `${out}${name}.png`, omitBackground: true });
  }
}));
await browser.close();
console.log(list.length, 'graphics');
