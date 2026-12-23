// The scroll story on the home page: from a vine in Spain to a door in the Netherlands.
// Everything is drawn here as SVG in the ink line and colours of the logo, and moved by scroll position alone.
const root = document.querySelector('#story');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

const C = { ink: '#17110f', skin: '#deb398', hair: '#463629', red: '#b13a3c', wine: '#6e1f2a', juice: '#8a2436', shirt: '#f1efec', vest: '#2e3650', blue: '#345d98', pale: '#95a9b4',
  rock: '#d4a38b', clay: '#c08468', dark: '#8f5540', soil: '#7d4a37', olive: '#9d9b5f', leaf: '#6f8a4e', leaf2: '#8aa05a', glass: '#5d7a63', tan: '#c1b48e', oak: '#b98a55', oak2: '#99683a', paper: '#f4f1ec', cream: '#efe6d2', roof: '#b9603f' };
const G = 740; // ground line; the picture is 900 units high

// ---------- drawing helpers
const p = (d, fill = 'none', more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
const r = (x, y, w, h, fill, rx = 0, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${more}/>`;
const c = (x, y, rad, fill, more = '') => `<circle cx="${x}" cy="${y}" r="${rad}" fill="${fill}" ${more}/>`;
const e = (x, y, rx, ry, fill, more = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`;
const g = (inner, more = '') => `<g ${more}>${inner}</g>`;
const at = (x, y, inner, more = '') => `<g transform="translate(${x} ${y})" ${more}>${inner}</g>`;
const t = (x, y, size, words, fill = C.ink, more = '') => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" stroke="none" ${more}>${words}</text>`;
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const flat = 'stroke="none"', fine = 'stroke-width="1.8"';
let seed = 7; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };

const LEAF = 'M0 0C-7-4-20 3-27-7-20-10-26-19-31-26-21-25-16-29-13-40-7-34-3-41 0-51 3-41 7-34 13-40 16-29 21-25 31-26 26-19 20-10 27-7 20 3 7-4 0 0Z';
const leaf = (fill = C.leaf) => p(LEAF, fill) + p('M0 0V-36M0-10L-17-20M0-10L17-20', 'none', fine);
const cluster = () => [[-15, 6], [0, 4], [15, 6], [-22, 18], [-8, 18], [8, 18], [22, 18], [-15, 31], [0, 31], [15, 31], [-8, 44], [8, 44], [0, 56]].map(([x, y]) => c(x, y, 9.5, 'currentColor', 'stroke-width="2.4"') + c(x - 3, y - 3, 2, '#fff', flat + ' opacity=".55"')).join('');
const bottle = (label = true, glass = C.glass) => p('M-9-150V-112C-9-96-24-92-24-74V-6Q-24 0-18 0H18Q24 0 24-6V-74C24-92 9-96 9-112V-150Z', glass) + p('M-17-70V-12', 'none', 'stroke="#fff" stroke-opacity=".45" stroke-width="4"')
  + (label ? r(-24, -62, 48, 40, C.paper) + t(0, -37, 15, 'TWH', C.wine, 'text-anchor="middle"') + r(-10, -152, 20, 34, C.wine, 2) : '');

// Two-part arms and legs. An ink line under a coloured one gives the outline.
const limb = (name, w, color) => `<g data-limb="${name}" fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="${C.ink}" stroke-width="${w + 6}"/><path stroke="${color}" stroke-width="${w}"/></g>`;
const HEAD = {
  bandolero: p('M-22-10C-44-4-52 16-56 40L-42 34-34 52C-26 30-20 14-14 2Z', C.red) + p('M-36 6C-38 20-36 30-34 40', 'none', fine)
    + p('M-12 22L-14 44H16L14 26Z', C.skin) + p('M-24-18C-28 6-22 28 0 37 14 40 25 32 27 14L34 8 27-6 27-18Z', C.skin)
    + p('M-20-14L-3-14C-6-4-2 6 1 14L-7 26C-16 22-22 8-20-14Z', C.hair, 'stroke-width="2"') + e(-19, 2, 6, 10, C.skin) + p('M-20-2C-16 0-18 5-21 6', 'none', fine)
    + p('M8 17C14 10 25 11 30 17 24 21 14 21 8 17Z', C.hair, fine) + p('M16 26L22 26 19 32Z', C.hair, fine) + p('M12 1H22M9-7L24-7', 'none', 'stroke-width="3"') + c(19, 2, 2.2, C.ink, flat)
    + p('M-26-10C-12-18 12-19 28-13L30-28C8-36-16-34-28-26Z', C.red) + p('M-26-18C-6-26 14-26 28-20', 'none', fine)
    + p('M-31-24L-25-66C-10-74 16-76 27-68L34-34Z', '#5c5855') + p('M-31-24L-28-42C-12-40 14-44 31-52L34-34Z', '#dcdcdc') + p('M-66-14C-52-34 38-52 66-40 58-22-46-2-66-14Z', '#222'),
  picker: c(-26, -14, 15, C.hair) + p('M-12 22L-14 44H14L12 26Z', C.skin) + p('M-24-18C-28 6-22 26 0 34 14 37 25 28 26 13L32 7 26-6 26-20Z', C.skin)
    + p('M-29 6C-34-30-14-46 6-44 22-42 32-30 28-14 14-26 0-20-10-14-14-8-16 4-18 12Z', C.hair) + p('M12 1Q17-4 22 1', 'none', 'stroke-width="3"') + p('M10-8L23-9M13 20Q20 25 25 18', 'none', fine) + c(-22, 14, 4, '#d9b24a') + at(-16, -36, times(5, i => e(0, -9, 6, 8, C.red, `transform="rotate(${i * 72})" stroke-width="2"`)) + c(0, 0, 4, '#e8c25a', fine)),
  dutch: p('M-12 22L-14 44H14L12 26Z', '#e9c3a6') + p('M-24-18C-28 6-22 26 0 34 14 37 25 28 26 13L32 7 26-6 26-20Z', '#e9c3a6') + p('M-28 14C-38-30-16-48 6-46 26-44 34-28 28-14 16-20 2-24-10-20-12-8-14 6-16 18Z', '#d8b45c') + p('M13 1V4M10-8L23-9M10 17Q18 28 26 17Z', C.paper, 'stroke-width="2.4"'),
};
// A person stands on (0,0), looks right and is about 300 high.
function person(id, head, o = {}) {
  const shirt = o.shirt || C.shirt, legs = o.legs || C.vest, foot = o.bare ? C.skin : '#4c372b';
  const boot = n => `<g data-foot="${n}">${p('M-12-14H9L12-6 28 0Q30 8 22 8H-12Z', foot)}</g>`, hand = n => `<g data-hand="${n}">${c(0, 0, 10, head === 'dutch' ? '#e9c3a6' : C.skin)}</g>`;
  const body = head === 'bandolero'
    ? p('M-30-206C-40-170-36-134-31-108H31C38-140 40-180 27-206Q0-220-30-206Z', shirt) + p('M-30-206C-40-170-36-140-33-122H-2L-8-165 2-212Q-16-214-30-206Z', C.vest) + p('M27-206C39-180 38-146 34-122H22L18-160 18-211Z', C.vest)
      + p('M-33-128H34L32-106H-31Z', C.blue) + p('M-33-120H33', 'none', `stroke="${C.pale}" stroke-width="5"`) + p('M-6-211L4-178 18-210', C.skin, fine)
    : p('M-28-206C-38-170-32-134-30-108H30C36-140 38-180 26-206Q0-220-28-206Z', shirt) + (o.skirt ? p('M-31-124H31L54-34H-52Z', o.skirt) + p('M-10-120L-18-38M12-120L20-38', 'none', fine) : '');
  return `<g id="${id}">${limb('a2', 20, shirt)}${hand('a2')}${limb('l2', 23, legs)}${boot('l2')}${limb('l1', 23, legs)}${boot('l1')}<g data-body>${body}<g data-head transform="translate(4 -248)">${HEAD[head]}</g></g>${o.held || ''}${limb('a1', 20, shirt)}${hand('a1')}</g>`;
}

// ---------- scenes: [left, width, picture]
const ground = (x, w, top, below = C.soil) => p(`M${x - 40} ${G}H${x + w + 40}V1200H${x - 40}Z`, below, flat) + r(x - 40, G, w + 80, 22, top, 0, flat) + p(`M${x - 40} ${G}H${x + w + 40}`, 'none', 'stroke-width="3.5"');
const stones = (x, w, n) => times(n, () => { const a = x + rnd(0, w), b = rnd(790, 880); return p(`M${a} ${b}q12-14 28-4 12 10-2 18-22 6-26-14Z`, '#9c6a54', 'stroke-width="2.2"'); });
const olive = (x, k = 1) => at(x, G, g(p('M-10 4C-6-30-16-50-6-78L8-78C6-50 14-26 14 4Z', '#8b7a63') + p('M-70-88C-86-120-52-140-40-134-34-168 10-174 22-150 52-164 82-132 66-106 72-78 30-66 8-74-20-58-62-62-70-88Z', C.olive) + p('M-44-104q14-12 26 0M4-126q14-10 26 2M-8-88q16-10 30 0', 'none', fine), `transform="scale(${k})"`));
const village = x => at(x, G, p('M0 0V-70H50V-112H104V-84H150V-128H196V-60H250V0Z', '#fbf8f0') + p('M44-112L77-134 110-112ZM144-128L173-148 202-128ZM-6-70H54V-80H0Z', C.roof) + p('M18 0V-34H34V0M66-88V-66H82V-88ZM164-104V-84H178V-104ZM116-60V-42H130V-60ZM214-40V-22H230V-40Z', C.blue));
const post = (x, lines, w = 150) => at(x, G, r(-6, -120, 12, 122, C.oak2) + r(-w / 2, -150, w, lines.length * 30 + 18, C.paper, 4) + lines.map((l, i) => t(0, -120 + i * 30, 26, l, C.ink, 'text-anchor="middle"')).join(''));

const VX = 800; // the vine
const leaves = []; for (let i = 0; i < 30; i++) { const s = i % 2 ? 1 : -1, d = 14 + Math.floor(i / 2) * 19; leaves.push([VX + s * d, 548 + (i % 3) * 22 - 30, s * rnd(5, 60) + (i % 3 - 1) * 40, rnd(.85, 1.2), i % 3 ? C.leaf : C.leaf2]); }
const bunches = [-220, -150, -80, 10, 90, 165, 235].map((x, i) => [VX + x, 560 + (i % 2) * 10]);
const trunk = `M${VX} ${G + 6}C${VX - 22} ${G - 50} ${VX + 24} ${G - 90} ${VX - 4} 556`, armL = `M${VX - 4} 560C${VX - 70} 530 ${VX - 160} 566 ${VX - 270} 540`, armR = `M${VX - 4} 560C${VX + 70} 528 ${VX + 170} 566 ${VX + 285} 538`;
const grow = (id, d, w, color) => `<g fill="none" stroke-linecap="round" id="${id}"><path d="${d}" stroke="${C.ink}" stroke-width="${w + 6}" pathLength="1"/><path d="${d}" stroke="${color}" stroke-width="${w}" pathLength="1"/></g>`;
const rows = times(4, i => p(`M-700 ${672 + i * 16}C-200 ${640 + i * 18} 500 ${664 + i * 16} 1800 ${650 + i * 20}`, 'none', `stroke="#6c7a41" stroke-width="${5 + i * 2}" stroke-dasharray="1 ${15 + i * 5}" stroke-linecap="round"`));

const wall = (x, w, tone) => r(x, 372, w, G - 372, tone, 0, flat);
const barrel = (id, x, y, k = 1) => at(x, y, g(c(0, 0, 84, C.oak2) + c(0, 0, 70, C.oak) + (id ? `<clipPath id="${id}c"><circle r="58"/></clipPath><g clip-path="url(#${id}c)">${r(-60, -60, 120, 120, '#e3c79a', 0, flat)}<rect id="${id}" x="-60" y="58" width="120" height="120" fill="${C.juice}"/></g>` + c(0, 0, 58, 'none') : p('M-42-56V56M-14-68V68M14-68V68M42-56V56', 'none', fine) + t(0, 9, 28, 'TWH', '#5a3a1d', 'text-anchor="middle"')) + c(0, 0, 77, 'none', `stroke="#5a5552" stroke-width="7"`) + c(0, 0, 84, 'none') + c(0, 0, 70, 'none', fine), `transform="scale(${k})"`));

const HOUSES = [['#7b3b36', 150, 330, 0], ['#c9b48a', 130, 372, 1], ['#3c4a55', 160, 344, 2], ['#a9543a', 126, 384, 1], ['#dcd5c6', 150, 336, 0], ['#5b6d5c', 140, 368, 2]];
function house(x, i, special) {
  const [color, w, h, gable] = HOUSES[i % 6], top = G - h, m = x + w / 2;
  const roof = [`M${x} ${top + 60}V${top + 40}H${x + 16}V${top + 20}H${x + 34}V${top}H${m - 16}V${top - 18}H${m + 16}V${top}H${x + w - 34}V${top + 20}H${x + w - 16}V${top + 40}H${x + w}V${top + 60}Z`,
    `M${x} ${top + 60}C${x + 6} ${top + 34} ${x + 34} ${top + 36} ${x + 32} ${top}Q${m} ${top - 40} ${x + w - 32} ${top}C${x + w - 34} ${top + 36} ${x + w - 6} ${top + 34} ${x + w} ${top + 60}Z`, `M${x} ${top + 60}L${m} ${top - 26} ${x + w} ${top + 60}Z`][gable];
  const win = (a, b, ww = 26, hh = 42) => r(a, b, ww, hh, '#dfeaf0') + p(`M${a + ww / 2} ${b}V${b + hh}M${a} ${b + hh / 2}H${a + ww}`, 'none', fine) + r(a - 4, b + hh, ww + 8, 6, C.paper, 0, fine);
  return r(x, top + 58, w, h - 58, color) + p(roof, color) + p(`M${x} ${top + 60}H${x + w}`, 'none', `stroke="${color}" stroke-width="5"`) + win(m - 12, top + 12, 24, 32) + p(`M${m} ${top - 8}V${top - 14}H${m + 26}V${top - 2}`, 'none')
    + times(2, k => win(x + 16, top + 84 + k * 74) + win(m - 13, top + 84 + k * 74) + win(x + w - 42, top + 84 + k * 74))
    + (special ? '' : r(x + 18, G - 92, 40, 92, i % 2 ? '#1f4b3f' : C.vest) + r(x + 24, G - 86, 28, 18, '#dfeaf0', 0, fine) + r(x + 74, G - 80, w - 92, 48, '#dfeaf0'));
}
const mill = (x, k, id) => at(x, G, g(p('M-52 0L-34-170H34L52 0Z', '#7a4a38') + p('M-40-112H40', 'none') + p('M-38-170C-34-206 34-206 38-170Z', '#3a3533') + r(-12, -44, 24, 44, '#1f4b3f') + r(-9, -140, 18, 22, C.paper) + `<g transform="translate(0 -182)"><g id="${id}">${times(4, i => `<g transform="rotate(${i * 90})">${p('M-3 0V-150H3V0Z', C.oak2)}${p('M4-146H30V-34H4Z', C.paper)}${p('M4-118H30M4-90H30M4-62H30M17-146V-34', 'none', fine)}</g>`)}</g>${c(0, 0, 8, C.ink)}</g>`, `transform="scale(${k})"`));
const cow = (x, k = 1) => at(x, G, g(p('M-50-26V0M-34-26V0M26-26V0M40-26V0', 'none', 'stroke-width="9"') + p('M-62-70C-66-40-56-22-40-22H40C54-24 58-40 56-66Z', '#fbf8f0') + p('M-40-70C-46-50-20-40-14-70ZM12-68C6-46 34-34 42-66Z', '#2b2725', flat) + p('M52-84L84-88 92-58 74-48 54-60Z', '#fbf8f0') + p('M74-50L92-58 90-66 72-60Z', '#e7a7a0') + c(70, -74, 2.5, C.ink, flat), `transform="scale(${k})"`));

const SCENES = [
  [-700, 2300, ground(-700, 2400, C.clay) + stones(-600, 2100, 22) + rows + village(-420) + olive(-90, 1.1) + olive(1330, 1.25) + p(`M${VX - 330} ${G}V500M${VX + 345} ${G}V500`, 'none', `stroke="${C.ink}" stroke-width="17"`) + p(`M${VX - 330} ${G - 2}V503M${VX + 345} ${G - 2}V503`, 'none', `stroke="${C.oak}" stroke-width="11"`) + p(`M${VX - 330} 545H${VX + 345}M${VX - 330} 500H${VX + 345}`, 'none', 'stroke-width="2"')
    + `<g id="roots" fill="none" stroke-linecap="round">${['M800 744C796 790 770 810 720 850', 'M800 744C806 800 800 830 812 892', 'M800 744C812 780 850 806 890 842', 'M770 808C750 806 730 800 706 804', 'M840 798C868 792 880 800 910 794'].map(d => `<path d="${d}" stroke="#d9b48f" stroke-width="7" pathLength="1"/>`).join('')}</g>`
    + grow('trunk', trunk, 24, '#7b5b45') + grow('armL', armL, 13, '#7b5b45') + grow('armR', armR, 13, '#7b5b45') + p(`M${VX - 70} ${G + 2}Q${VX} ${G - 44} ${VX + 70} ${G + 2}Z`, C.clay, 'id="mound"')
    + `<g id="sprout">${p('M0 0C-4-40 6-70 0-104', 'none', `stroke="${C.ink}" stroke-width="13" stroke-linecap="round"`)}${p('M0 0C-4-40 6-70 0-104', 'none', `stroke="#8d6b50" stroke-width="7" stroke-linecap="round"`)}${at(0, -100, leaf(C.leaf2), 'transform-origin="0 0"')}${`<g transform="translate(0 -70) rotate(64) scale(.8)">${leaf()}</g><g transform="translate(-1 -50) rotate(-70) scale(.7)">${leaf(C.leaf2)}</g>`}</g>`
    + leaves.map((l, i) => `<g data-leaf="${i}">${leaf(l[4])}</g>`).join('') + bunches.map((b, i) => `<g data-bunch="${i}">${cluster()}</g>`).join('')
    + person('planter', 'bandolero')
    + `<g id="picking">${person('picker', 'bandolero')}<g id="basket">${g(times(9, i => c(-52 + i * 13, -78 - (i % 3) * 9, 11, '#5a2a4a', 'stroke-width="2.4"')), 'id="heap"')}${p('M-66-78H66L50 0H-50Z', C.oak) + p('M-62-54H62M-57-28H57M-40-78L-32 0M-13-78L-10 0M13-78L10 0M40-78L32 0', 'none', fine)}</g></g>`],
  [1700, 900, ground(1700, 900, '#a58f7a') + wall(1700, 900, C.cream) + p('M1700 742V372H2600', 'none') + r(1660, 352, 960, 24, C.roof) + times(24, i => p(`M${1660 + i * 40} 352q20-26 40 0Z`, C.roof))
    + p(`M1700 ${G}V520Q1752 460 1804 520V${G}Z`, C.soil) + p(`M1722 ${G}V530Q1752 488 1782 530V${G}Z`, '#a9cfdc') + r(1880, 420, 74, 74, '#a9cfdc') + p('M1917 420V494M1880 457H1954', 'none')
    + p('M1990 430q8 40-6 62M2006 430q10 30 0 56', 'none', `stroke="#d9b24a" stroke-width="7"`) + e(1986, 506, 11, 16, '#e9dfc7') + e(2008, 496, 11, 16, '#e9dfc7')
    + `<g id="tread2">${person('t2', 'picker', { shirt: '#d9a441', skirt: C.red, legs: C.skin, bare: true })}</g><g id="tread1">${person('t1', 'bandolero', { legs: C.skin, bare: true })}</g>`
    + `<g id="mash">${times(30, i => c(1965 + i * 16.6, 610 - (i % 3) * 7, 13, i % 4 ? '#5a2a4a' : '#7b3558', 'stroke-width="2.4"'))}</g><g id="drops">${times(12, i => p('M0-10C6-2 6 6 0 6-6 6-6-2 0-10Z', C.juice, `data-drop="${i}" stroke-width="2"`))}</g>`
    + p(`M1936 604H2466L2450 ${G}H1952Z`, C.oak) + times(9, i => p(`M${1990 + i * 53} 604L${1994 + i * 51} ${G}`, 'none', fine)) + p('M1941 640H2461M1948 706H2455', 'none', `stroke="${C.ink}" stroke-width="13"`) + p('M1942 640H2460M1949 706H2454', 'none', `stroke="#6d6864" stroke-width="8"`)
    + p('M2456 690H2530V712H2456Z', C.oak2) + r(2504, 712, 20, 30, C.juice, 0, 'id="pour" stroke="none"') + p('M2494 724H2600V742H2494Z', '#8c8078') + r(2500, 726, 100, 9, C.juice, 0, flat)],
  [2600, 900, ground(2600, 900, '#a58f7a') + wall(2600, 900, '#c9ab86') + p('M2600 372H3500', 'none') + r(2598, 352, 906, 24, C.roof) + times(23, i => p(`M${2600 + i * 40} 352q20-26 40 0Z`, C.roof))
    + times(20, i => { const x = 2640 + rnd(0, 820), y = 400 + rnd(0, 230); return p(`M${x} ${y}h34v16h-34`, 'none', 'stroke-opacity=".35" stroke-width="2"'); }) + p('M2600 372V742M3500 372V742', 'none', 'stroke-width="16"') + p('M2600 372V742M3500 372V742', 'none', `stroke="${C.cream}" stroke-width="10"`)
    + `<clipPath id="wc"><rect x="3180" y="412" width="96" height="86" rx="46"/></clipPath><g clip-path="url(#wc)"><rect id="pane" x="3180" y="412" width="96" height="86" stroke="none"/><g id="orb">${c(0, 0, 16, '#fbf3d8')}</g></g>${r(3180, 412, 96, 86, 'none', 46)}${p('M3228 412V498', 'none')}`
    + `<g id="web" fill="none" stroke-width="1.8">${['M3492 380L3400 380M3492 380L3412 440M3492 380L3450 470M3492 380L3490 480', 'M3440 380Q3440 414 3462 420 3474 442 3490 430M3414 380Q3420 432 3450 440 3466 470 3490 462'].map(d => `<path d="${d}" pathLength="1"/>`).join('')}</g>`
    + p('M2600 724H2700V560', 'none', 'stroke-width="26"') + p('M2600 724H2700V560', 'none', `stroke="#c8792f" stroke-width="18"`) + p('M2700 566Q2700 402 2850 402V424', 'none', 'stroke-width="26"') + p('M2700 566Q2700 402 2850 402V424', 'none', `stroke="#c8792f" stroke-width="18"`)
    + `<rect id="stream" x="2843" y="432" width="14" height="60" fill="${C.juice}" stroke="none"/>` + barrel('', 2764, 656) + barrel('', 2936, 656) + barrel('', 3108, 656) + barrel('fill', 2850, 508) + barrel('', 3022, 508) + p(`M2690 ${G}l22-22 22 22ZM3150 ${G}l22-22 22 22Z`, C.oak2)
    + person('napper', 'bandolero') + `<g id="zzz">${times(3, i => t(0, 0, 30 + i * 12, 'z', C.ink, `data-z="${i}"`))}</g>` + at(3452, G, r(-22, -56, 44, 56, C.oak2) + `<g transform="translate(0 -56)"><g id="candle">${r(-8, -50, 16, 50, C.paper)}</g><g id="flame">${p('M0-26C10-12 8 0 0 0-8 0-10-12 0-26Z', '#efb64b')}</g></g>`)],
  [3500, 1680, ground(3500, 1680, '#a58f7a') + wall(3500, 1180, C.cream) + p('M3500 372H4680V742', 'none') + r(3498, 352, 1210, 24, C.roof) + times(30, i => p(`M${3500 + i * 40} 352q20-26 40 0Z`, C.roof))
    + p(`M4530 ${G}V500Q4605 430 4680 500V${G}Z`, '#a9cfdc') + p(`M4680 440H4790L4770 476H4680Z`, C.red) + p('M4702 440V476M4730 440V476M4758 440V476', 'none', `stroke="${C.paper}" stroke-width="9"`) + p('M4680 440H4790L4770 476H4680Z', 'none')
    + r(4300, 430, 150, 10, C.oak2) + [4322, 4362, 4402, 4432].map((x, i) => at(x, 430, g(bottle(true, [C.glass, C.tan, C.glass, '#a65b2d'][i]), 'transform="scale(.4)"'))).join('')
    + r(3560, 404, 170, 84, C.oak) + c(3560, 446, 42, C.oak2) + c(3730, 446, 42, C.oak) + p('M3605 404V488M3686 404V488', 'none', 'stroke-width="6"') + r(3634, 488, 22, 26, '#8c8078') + `<rect id="tap" x="3640" y="512" width="10" height="60" fill="${C.juice}" stroke="none"/>`
    + r(3868, 372, 40, 84, '#8c8078') + `<g id="corker">${r(3880, 420, 16, 50, '#5a5552')}${r(3868, 466, 40, 14, C.oak2, 3)}${p('M3896 440L3922 508', 'none', 'stroke-width="7" stroke-linecap="round"')}</g>` + r(4102, 372, 60, 60, C.blue) + `<g id="stamp">${r(4124, 420, 16, 50, '#5a5552')}${r(4106, 466, 52, 40, C.paper, 3)}${t(4132, 493, 17, 'TWH', C.wine, 'text-anchor="middle"')}</g>`
    + person('worker', 'bandolero')
    + `<g id="line">${times(12, i => `<g data-b="${i}"><clipPath id="bc${i}"><rect data-w="${i}" x="-30" y="-150" width="60" height="150"/></clipPath>${p('M-9-150V-112C-9-96-24-92-24-74V-6Q-24 0-18 0H18Q24 0 24-6V-74C24-92 9-96 9-112V-150Z', '#cfdcd0')}<g clip-path="url(#bc${i})">${p('M-9-150V-112C-9-96-24-92-24-74V-6Q-24 0-18 0H18Q24 0 24-6V-74C24-92 9-96 9-112V-150Z', C.juice)}</g>${p('M-17-70V-12', 'none', 'stroke="#fff" stroke-opacity=".5" stroke-width="4"')}<g data-cork="${i}">${r(-6, -160, 12, 18, C.oak)}</g><g data-label="${i}">${r(-24, -62, 48, 40, C.paper) + t(0, -37, 15, 'TWH', C.wine, 'text-anchor="middle"')}</g></g>`)}</g>`
    + r(3530, 662, 760, 26, '#5a5552', 13) + `<g id="rollers">${times(15, i => `<g transform="translate(${3548 + i * 52} 675)"><g data-roll>${c(0, 0, 9, '#b9b2a8')}${p('M-9 0H9', 'none', fine)}</g></g>`)}</g>` + p(`M3570 688V${G}M3900 688V${G}M4250 688V${G}`, 'none', 'stroke-width="15"') + p(`M3570 690V${G - 2}M3900 690V${G - 2}M4250 690V${G - 2}`, 'none', `stroke="#8c8078" stroke-width="9"`)],
  [5180, 1700, ground(5180, 1700, '#5f5a57') + stones(5200, 1600, 14) + olive(5560, 1.2) + olive(5790) + olive(5985, 1.35) + village(6120) + olive(6460, 1.1) + post(6640, ['AMSTERDAM', '2,300 KM'], 160)],
  [6880, 1700, ground(6880, 1700, '#5f5a57') + stones(6900, 1600, 10) + p(`M6900 ${G}L7010 600 7080 640 7200 486 7290 580 7360 540 7520 ${G}Z`, '#a39a93') + p('M7150 550L7200 486 7258 546 7224 560 7204 540 7178 566Z', '#fff') + p(`M7030 ${G}L7080 668 7110 690M7240 ${G}L7226 640 7260 600M7380 ${G}L7400 660`, 'none', fine) + post(7640, ['FRANCE'], 120)
    + times(6, i => at(7800 + i * 96, G, p('M-5 0V-40H5V0Z', '#7b5b45') + p('M0-230C34-170 34-70 0-30-34-70-34-170 0-230Z', '#7f9156') + p('M0-180V-60M0-120L12-140M0-90L-12-112', 'none', fine))) + r(8440, G - 110, 110, 110, '#e9dfc7') + p(`M8428 ${G - 110}L8495 ${G - 170} 8562 ${G - 110}Z`, '#59636e') + r(8480, G - 50, 26, 50, C.blue)],
  [8580, 1420, ground(8580, 1420, '#5f5a57', '#5d6b3b') + post(8700, ['NEDERLAND'], 160) + mill(8960, 1.15, 'mill1') + cow(9130) + cow(9290, .85) + times(34, i => at(9390 + i * 14, G - (i % 2) * 7, p('M0 0V-26', 'none', 'stroke="#4d6b35" stroke-width="4"') + p('M-7-26V-42L-3-37 0-44 3-37 7-42V-26Q0-20-7-26Z', [C.red, '#e0a93e', '#d98aa0'][i % 3], 'stroke-width="2"'))) + mill(9880, .82, 'mill2')],
  [10000, 1260, ground(10000, 1260, '#8a4f41', '#55423b') + times(8, i => { const x = 10010 + i * 152; return house(x, i); }) + p(`M11180 ${G}V640`, 'none', 'stroke-width="12"') + p('M11164 640H11196L11188 604H11172Z', '#efd98a')],
  [11260, 1900, p('M11220 1200V742H11340V1200ZM11900 1200V742H13200V1200Z', '#55423b', flat) + r(11330, 800, 590, 400, '#6f94a3', 0, flat) + times(9, i => p(`M${11350 + i * 62} ${822 + (i % 3) * 26}q14-8 28 0t28 0`, 'none', 'stroke="#eaf3f5" stroke-width="3"')) + p('M11330 800H11920', 'none') + at(11640, 806, p('M-90-14H90L70 20H-76Z', '#1f4b3f') + r(-56, -44, 96, 30, '#efe6d2') + r(-44, -36, 18, 14, '#dfeaf0', 0, fine) + r(-14, -36, 18, 14, '#dfeaf0', 0, fine), 'id="boat"')
    + p('M11260 742H11340Q11620 610 11910 742H11990V772H11900V1200H11830V900Q11800 760 11620 742 11440 760 11412 900V1200H11340V772H11260Z', '#a9543a') + p('M11340 742Q11620 610 11910 742', 'none', 'stroke-width="5"') + p('M11412 830Q11440 730 11620 716 11800 730 11830 830', 'none', fine) + times(7, i => p(`M${11380 + i * 80} ${[722, 700, 684, 678, 682, 696, 716][i]}v-40`, 'none', 'stroke-width="5"')) + p('M11340 706Q11620 572 11910 706', 'none', 'stroke-width="5"')
    + r(11980, G, 1200, 22, '#8a4f41', 0, flat) + p(`M11980 ${G}H13200`, 'none', 'stroke-width="3.5"') + house(12010, 0) + house(12164, 3) + r(12294, G - 380, 230, 380, C.wine) + p(`M12280 ${G - 380}H12538L12500 ${G - 440}H12318Z`, '#3a3533') + r(12316, G - 330, 44, 70, '#f6dfa0') + r(12386, G - 330, 44, 70, '#f6dfa0') + r(12456, G - 330, 44, 70, '#f6dfa0')
    + r(12430, G - 204, 82, 204, '#f6dfa0') + p(`M12512 ${G - 204}L12556 ${G - 190}V${G - 4}L12512 ${G}Z`, '#1f4b3f') + p(`M12420 ${G}V${G - 214}H12522V${G}`, 'none', 'stroke-width="8"') + r(12316, G - 170, 76, 90, '#f6dfa0') + p(`M12354 ${G - 170}V${G - 80}`, 'none') + house(12556, 5) + house(12700, 4) + house(12854, 1) + house(12986, 2)
    + person('buyer', 'dutch', { shirt: '#d9772e', legs: '#4d5b73' })],
];
const FAR = p('M-900 640C-600 420-420 560-240 470S60 380 240 460 520 350 700 430 960 380 1120 450 1500 330 1700 430 1960 400 2120 470L2300 400 2380 460 2520 345 2640 450 2740 392 2920 540C3100 600 3300 620 5800 624V960H-900Z', '#dcb9a6') + p('M2466 389.5L2520 345 2572 390.5 2542 404 2522 386 2496 408ZM2246 421L2300 400 2342 431.5 2310 436 2292 424Z', '#fff', 'stroke-width="2"')
  + p('M250 640C240 560 262 520 268 440C300 428 330 440 352 424 372 396 420 404 452 398 500 380 560 402 610 392 660 396 690 380 730 400 770 398 776 440 790 470 812 540 806 600 830 640Z', '#d4a38b') + p('M300 436C294 470 310 500 300 548M352 426C360 470 340 500 352 540 350 556 360 570 354 590M412 402C404 440 424 470 414 520M470 396C478 440 462 480 474 540M530 394C522 430 540 470 530 500M596 394C604 450 590 480 600 560M660 392C652 430 670 470 662 520M726 400C734 440 718 480 730 530M268 480C280 490 276 520 284 540M776 450C764 490 780 520 772 560', 'none', 'stroke-width="2"')
  + at(420, 400, p('M0 0V-34H34V-58H74V-40H108V-66H150V-30H196V-4Z', '#fbf8f0', 'stroke-width="2.4"') + p('M30-58L54-74 78-58ZM104-66L129-82 154-66ZM-4-34H38V-42H4Z', C.roof, 'stroke-width="2"') + p('M14-10V-24H22V-10M48-26V-42H58V-26M122-36V-52H132V-36M166-10V-22H176V-10', 'none', 'stroke-width="2"')) + p('M-900 960V640C-300 590 600 640 1600 610S2900 640 5800 640V960Z', '#c5c08e')
  + [3420, 4080, 4700].map(x => p(`M${x} 634V580L${x + 9} 540 ${x + 18} 580V634Z`, '#b7a99e', 'stroke-width="2"')).join('');

const CRATE = (w = 118) => r(-w / 2, -84, w, 84, '#cda878') + p(`M${-w / 2} -62H${w / 2}`, 'none', fine) + t(0, -36, 19, 'THE WINE', C.wine, 'text-anchor="middle"') + t(0, -16, 19, 'HUSTLE', C.wine, 'text-anchor="middle"');
const LID = p('M-59-84H59V-92H-59Z', '#dcbb8d') + r(-12, -92, 24, 26, '#efe6d2', 0, fine);
const FUR = '#a39b92', FUR2 = '#8a8178', MUZZLE = '#e9e1d4';
const leg = (n, tone) => limb(n, 15, tone) + `<g data-foot="${n}">${p('M-9-10H8L13 4H-11Z', '#3a3330')}</g>`;
// The cart and its donkey: (0,0) is on the road just behind the donkey, which looks right.
const DONKEY = `<g id="donkey"><g id="tail">${p('M0 0C-16 10-18 34-14 54', 'none', 'stroke-width="9" stroke-linecap="round"') + p('M0 0C-16 10-18 34-14 54', 'none', `stroke="${FUR}" stroke-width="4" stroke-linecap="round"`) + p('M-18 48C-26 64-22 78-12 86-6 74-6 60-10 48Z', '#4a403a')}</g>${leg('h2', FUR2)}${leg('f2', FUR2)}
${p('M44-128C40-152 62-160 84-155 110-149 132-150 150-160L182-212 218-184C208-154 208-120 190-100 166-80 92-84 66-90 48-96 44-112 44-128Z', FUR) + p('M150-160L182-212 176-220C158-206 146-182 138-157Z', '#4a403a', 'stroke-width="2.4"') + p('M84-92C110-82 150-82 172-92 150-100 108-102 84-92Z', MUZZLE, flat)}${leg('h1', FUR)}${leg('f1', FUR)}
${p('M96-154H142L138-112H100Z', C.red) + p('M99-124H139M98-144H141', 'none', `stroke="${C.cream}" stroke-width="4"`) + p('M96-154H142L138-112H100Z', 'none')}<g id="dhead">${p('M4-6C-4-34 4-62 18-70 26-52 24-24 16-4Z', FUR2) + p('M-14-10C0-24 20-22 30-10L62 32C70 46 60 60 46 58 34 56 30 48 20 44 4 42-12 28-16 10Z', FUR) + p('M46 12L62 32C70 46 60 60 46 58 36 56 31 50 24 46 28 32 34 20 46 12Z', MUZZLE, 'stroke-width="2.4"') + p('M-8-6C-24-30-24-58-12-68 2-54 6-28 6-6Z', FUR) + p('M-6-16C-14-32-15-46-11-56-4-44-1-30-1-16Z', '#d9a99a', flat)
  + p('M4-14C10-24 22-22 26-12 18-8 10-8 4-14Z', '#4a403a', fine) + e(21, 6, 3, 3.6, C.ink, flat) + p('M14-2L26 0', 'none', fine) + c(55, 38, 2, C.ink, flat) + p('M40 50Q50 52 58 48', 'none', fine) + p('M-2-14L10 40M46 12L24 46', 'none', `stroke="${C.red}" stroke-width="5"`)}</g></g>`;
const CART = `<g id="bed">${p('M-60-126C0-128 60-118 172-118', 'none', 'stroke-width="12" stroke-linecap="round"') + p('M-60-126C0-128 60-118 172-118', 'none', `stroke="${C.oak}" stroke-width="6" stroke-linecap="round"`) + r(-276, -156, 240, 46, C.wine, 4) + r(-282, -116, 252, 10, C.oak2, 2) + t(-156, -122, 32, 'THE WINE HUSTLE', C.paper, 'text-anchor="middle" letter-spacing="1"')}</g>
<g transform="translate(-160 -52)">${c(0, 0, 47, 'none', 'stroke-width="13"') + c(0, 0, 47, 'none', `stroke="${C.oak}" stroke-width="7"`)}<g data-wheel="t">${times(4, i => p('M-43 0H43', 'none', `stroke-width="8" transform="rotate(${i * 45})"`)) + times(4, i => p('M-43 0H43', 'none', `stroke="${C.oak}" stroke-width="3.5" transform="rotate(${i * 45})"`))}</g>${c(0, 0, 10, C.oak2)}</g>`;
const spokes = k => c(0, 0, 44, 'none', 'stroke-width="8"') + `<g data-wheel="${k}">${p('M-42 0H42M0-42V42M-30-30L30 30M30-30L-30 30', 'none', 'stroke-width="1.6"')}</g>` + c(0, 0, 6, C.ink);
const ACTORS = `<g id="walker">${person('w', 'bandolero')}<g id="load">${p('M-46-60H46L34 0H-34Z', C.oak) + p('M-42-40H42M-38-20H38', 'none', fine) + times(7, i => c(-38 + i * 13, -64 - (i % 2) * 8, 10, '#5a2a4a', 'stroke-width="2.4"'))}</g></g>
<g id="inbox">${times(6, i => `<g data-in="${i}">${g(bottle(), 'transform="scale(.8)"')}</g>`)}</g><g id="box"><g id="flapB">${p('M-59-84H59L44-108H-44Z', '#b98f5f')}</g>${CRATE()}<g id="flap">${LID}</g></g>${person('driver', 'bandolero')}
<g id="cart">${DONKEY}${CART}<path id="reins" stroke-width="2.4"/></g>
<g id="bike"><g transform="translate(-92 -44)">${spokes('b')}</g><g transform="translate(168 -44)">${spokes('b')}</g>${p('M-92-44L-52-128H-30M-52-128L-14-44H-92M-14-44L30-56H150L168-44M30-56L18-146', 'none', 'stroke-width="13"')}${p('M-92-44L-52-128M-52-128L-14-44H-92M-14-44L30-56H150L168-44M30-56L18-146', 'none', `stroke="${C.red}" stroke-width="7"`)}<g transform="translate(92 -84) scale(.86)" id="cargo">${CRATE()}${LID}</g>${p('M34-116H150L140-58H44Z', C.oak) + p('M37-98H147M41-78H143', 'none', fine)}${p('M18-146L4-154', 'none', 'stroke-width="9"')}${r(-70, -138, 44, 11, C.ink, 5)}<g transform="translate(-14 -44)"><g id="crank">${p('M0-24V24', 'none', 'stroke-width="7"')}</g></g>${person('rider', 'bandolero')}</g>
<g id="cheers"><g id="glassA">${p('M-20-70H20C24-40 14-28 0-28S-24-40-20-70Z', '#eef4f3') + p('M-20-54H20C20-38 12-31 0-31S-20-38-20-54Z', C.juice, flat) + p('M0-28V0M-13 0H13', 'none')}</g><g id="glassB">${p('M-20-70H20C24-40 14-28 0-28S-24-40-20-70Z', '#eef4f3') + p('M-20-54H20C20-38 12-31 0-31S-20-38-20-54Z', C.juice, flat) + p('M0-28V0M-13 0H13', 'none')}</g><g id="sparks">${p('M0-20V-42M16-14L32-30M-16-14L-32-30', 'none', 'stroke-width="5" stroke-linecap="round"')}</g></g>`;

// ---------- build the stage
const svgOpen = (cls, box = '') => `<svg class="${cls}" ${box} fill="none" stroke="${C.ink}" stroke-width="3" stroke-linejoin="round" font-family="Barlow Condensed, sans-serif" font-weight="600" aria-hidden="true">`;
const stage = root.querySelector('.stage');
stage.insertAdjacentHTML('afterbegin', `<div class="skyfx"><div class="sun"></div></div>${svgOpen('far', 'viewBox="-900 0 6700 900"')}${FAR}</svg>
<div class="world">${SCENES.map(([x, w, art], i) => `${svgOpen('scene', `viewBox="${x} 0 ${w} 900" data-i="${i}"`)}${art}</svg>`).join('')}</div>${svgOpen('actors')}<g id="cam">${ACTORS}</g></svg><div class="night"></div><div class="rain"></div>`);
root.classList.add('live');

const $ = id => stage.querySelector('#' + id), all = (s, el = stage) => [...el.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const span = (v, a, b) => clamp((v - a) / (b - a));
const ease = v => v * v * (3 - 2 * v), mix = (a, b, v) => a + (b - a) * v, back = v => v <= 0 ? 0 : v >= 1 ? 1 : 1 + 2.4 * (v - 1) ** 3 + 1.4 * (v - 1) ** 2;
const set = (el, x, y, rot = 0, sx = 1, sy = sx) => el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(1)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)})`);
const show = (el, on) => { el.style.display = on ? '' : 'none'; };
const color = (a, b, v) => '#' + [1, 3, 5].map(i => Math.round(mix(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), v)).toString(16).padStart(2, '0')).join('');
const draw = (el, v) => all('path', el).forEach(q => { q.setAttribute('stroke-dasharray', '1 1'); q.setAttribute('stroke-dashoffset', 1 - v); q.style.visibility = v > .004 ? '' : 'hidden'; });

function figure(id) {
  const el = $(id), part = (k, n) => el.querySelector(`[data-${k}="${n}"]`);
  const b = { el, body: el.querySelector('[data-body]'), head: el.querySelector('[data-head]') };
  for (const n of ['a1', 'a2', 'l1', 'l2']) b[n] = [...part('limb', n).children, part(n[0] === 'a' ? 'hand' : 'foot', n)];
  return b;
}
const donkey = Object.fromEntries(['h1', 'h2', 'f1', 'f2'].map(n => [n, [...stage.querySelector(`#donkey [data-limb="${n}"]`).children, stage.querySelector(`#donkey [data-foot="${n}"]`)]]));
function bend(parts, ax, ay, bx, by, l1, l2, dir, tilt = 0) {
  let dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1; const max = l1 + l2 - .5;
  if (d > max) { dx *= max / d; dy *= max / d; d = max; bx = ax + dx; by = ay + dy; }
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)) * dir;
  const kx = ax + dx * a / d - dy * h / d, ky = ay + dy * a / d + dx * h / d, line = `M${ax.toFixed(1)} ${ay.toFixed(1)}Q${kx.toFixed(1)} ${ky.toFixed(1)} ${kx.toFixed(1)} ${ky.toFixed(1)}L${bx.toFixed(1)} ${by.toFixed(1)}`;
  parts[0].setAttribute('d', line); parts[1].setAttribute('d', line); set(parts[2], bx, by, tilt);
}
// pose: hip offset, lean in degrees, hand and foot targets relative to the standing point
function pose(f, x, y, { hx = 0, hy = 0, lean = 0, look = 0, a1 = [34, -120], a2 = [-20, -116], l1 = [12, -8], l2 = [-14, -8], flip = 1, knee = -1, t1 = 0, t2 = 0, elbow = 1 } = {}) {
  set(f.el, x, y, 0, flip, 1); set(f.body, hx, hy, 0); f.body.setAttribute('transform', `translate(${hx} ${hy}) rotate(${lean} 0 -110)`); f.head.setAttribute('transform', `translate(4 -248) rotate(${look} 0 20)`);
  const s = Math.sin(lean * Math.PI / 180), k = Math.cos(lean * Math.PI / 180), sh = (px, py) => [hx + px * k - (py + 110) * s, hy - 110 + px * s + (py + 110) * k];
  const [x1, y1] = sh(16, -192), [x2, y2] = sh(-18, -192);
  bend(f.a1, x1, y1, a1[0], a1[1], 50, 50, elbow); bend(f.a2, x2, y2, a2[0], a2[1], 50, 50, elbow);
  bend(f.l1, hx + 12, hy - 108, l1[0], l1[1], 54, 54, knee, t1); bend(f.l2, hx - 12, hy - 108, l2[0], l2[1], 54, 54, knee, t2);
}
function walk(f, x, y, dist, more = {}) {
  const a = dist / 34, step = q => [Math.cos(q) * 36, -8 - Math.max(0, -Math.sin(q)) * 24];
  pose(f, x, y, { hy: -Math.abs(Math.sin(a)) * 5 + 3, lean: 4, l1: step(a), l2: step(a + Math.PI), a1: [30 - Math.cos(a) * 34, -120], a2: [Math.cos(a) * 34 - 6, -118], ...more });
}

const F = Object.fromEntries(['planter', 'picker', 't1', 't2', 'napper', 'worker', 'buyer', 'w', 'driver', 'rider'].map(i => [i, figure(i)]));
Object.values(F).forEach(f => set(f.el, -9999, 0)); // out of sight until posed
const E = Object.fromEntries(['sprout', 'mound', 'trunk', 'armL', 'armR', 'roots', 'heap', 'basket', 'picking', 'mash', 'pour', 'fill', 'stream', 'pane', 'orb', 'web', 'candle', 'flame', 'tap', 'corker', 'stamp', 'walker', 'load', 'box', 'flap', 'inbox', 'cart', 'bed', 'donkey', 'dhead', 'tail', 'reins', 'bike', 'cargo', 'crank', 'cheers', 'glassA', 'glassB', 'sparks', 'mill1', 'mill2', 'boat', 'cam', 'tread1', 'tread2'].map(i => [i, $(i)]));
const L = { leaf: all('[data-leaf]'), bunch: all('[data-bunch]'), drop: all('[data-drop]'), z: all('[data-z]'), b: all('[data-b]'), w: all('[data-w]'), cork: all('[data-cork]'), label: all('[data-label]'), roll: all('[data-roll]'), in: all('[data-in]'), wt: all('[data-wheel="t"]'), wb: all('[data-wheel="b"]') };
const scenes = all('.scene'), world = stage.querySelector('.world'), far = stage.querySelector('.far'), night = stage.querySelector('.night'), rain = stage.querySelector('.rain'), sun = stage.querySelector('.sun'), actors = stage.querySelector('.actors'), steps = all('.steps li', root);
const bikeY = x => x > 11340 && x < 11910 ? -4 * 66 * ((x - 11340) / 570) * (1 - (x - 11340) / 570) : 0;

// ---------- one function per part of the story; q is the scroll position in story units
const END = 17;
// The road north: the cart sets off, stops beside the bike, and the man carries the same box from one to the other.
const GO = 11.3, STOP = 13.8, RIDE = 14.74, CART0 = 5160, CART1 = 10395, BIKE0 = 10860;
const glide = (v, a = .15) => (v < a ? v * v / (2 * a) : v > 1 - a ? 1 - a - (1 - v) ** 2 / (2 * a) : v - a / 2) / (1 - a);
const cartX = q => mix(CART0, CART1, glide(span(q, GO, STOP)));
const bikeX = q => mix(BIKE0, 12270, ease(span(q, RIDE, 15.9)));
const blend = (a, b, v) => Object.fromEntries(Object.keys(b).map(k => [k, Array.isArray(b[k]) ? b[k].map((n, i) => mix(a[k][i], n, v)) : mix(a[k], b[k], v)]));
function cameraX(q) {
  if (q < 4.7) return VX + 20;
  if (q < 5.5) return mix(VX + 20, 2200, ease(span(q, 4.7, 5.5)));
  if (q < 6.6) return 2200;
  if (q < 7.1) return mix(2200, 3040, ease(span(q, 6.6, 7.1)));
  if (q < 8.2) return 3040;
  if (q < 8.7) return mix(3040, 3900, ease(span(q, 8.2, 8.7)));
  if (q < 9.6) return 3900;
  if (q < 10.1) return mix(3900, 4520, ease(span(q, 9.6, 10.1)));
  if (q < 10.7) return 4520;
  if (q < 11.3) return mix(4520, CART0 - 15, ease(span(q, 10.7, GO)));
  if (q < RIDE) return cartX(q) - 15 + (BIKE0 + 40 - CART1 + 15) * ease(span(q, STOP - .15, RIDE));
  return bikeX(q) + 40 + 70 * ease(span(q, 15.4, 16.3));
}

function vineyard(q) {
  const plant = ease(span(q, .55, 1.05)), g1 = span(q, 1.35, 2.7), old = span(q, 1.3, 1.7), dig = q < 1.2;
  set(E.sprout, mix(700, VX, plant), mix(G - 92, G + 22, plant), mix(38, 0, plant), 1 - old * .5); E.sprout.style.opacity = 1 - span(q, 1.55, 1.8);
  const m = ease(span(q, .95, 1.2)); E.mound.setAttribute('transform', `translate(0 ${G}) scale(1 ${m}) translate(0 ${-G})`); show(E.mound, m > .01);
  draw(E.trunk, ease(span(g1, 0, .42))); draw(E.armL, ease(span(g1, .34, .72))); draw(E.armR, ease(span(g1, .34, .72))); draw(E.roots, ease(span(q, 1.2, 2.4)));
  show(F.planter.el, q < 1.75);
  const off = ease(span(q, 1.3, 1.75)), pat = Math.sin(q * 34) * 9 * span(q, 1, 1.1);
  if (off > 0) walk(F.planter, 640 - off * 900, G, off * 900, { flip: -1 });
  else pose(F.planter, 640, G, { hy: 34 * plant + 6, lean: 10 + 32 * plant, look: -8, a1: [mix(84, 132, plant), mix(-124, -44 + pat, plant)], a2: [mix(68, 104, plant), mix(-102, -30 - pat, plant)], l1: [42, -8], l2: [-34, -8] });
  L.leaf.forEach((el, i) => { const d = Math.floor(i / 2) / 15, s = back(span(g1, .4 + d * .42, .56 + d * .44)) * leaves[i][3] * (1 - .15 * span(q, 4.2, 4.8)); show(el, s > .01); set(el, leaves[i][0], leaves[i][1], leaves[i][2] + Math.sin(q * 5 + i) * 5, s); });
  const ripe = span(q, 3.05, 3.65), tone = ripe < .5 ? color('#a9b85c', '#a8566b', ripe * 2) : color('#a8566b', '#5a2a4a', ripe * 2 - 1);
  let got = 0, hand = null;
  L.bunch.forEach((el, i) => {
    const order = 6 - i, a = 3.8 + order * .115, v = span(q, a, a + .12), s = back(span(q, 2.7 + i * .03, 3.1 + i * .03)) * mix(.55, 1.08, ripe), [bx, by] = bunches[i];
    if (v > 0 && v < 1) hand = [mix(bx, 1130, ease(v)), mix(by, 640, ease(v)) - Math.sin(v * Math.PI) * 46]; if (v >= 1) got++;
    show(el, s > .01 && v < 1); el.style.color = tone; set(el, hand && v > 0 ? hand[0] : bx, hand && v > 0 ? hand[1] : by, Math.sin(q * 6 + i) * 4, s * mix(1, .7, v));
  });
  const come = ease(span(q, 3.3, 3.75)), leave = q >= 4.7; show(E.picking, come > 0 && !leave);
  if (come > 0 && !leave) {
    const mx = mix(1500, 1020, come), reach = hand || [980, 600]; set(E.basket, mix(1600, 1130, come), G);
    if (come < 1) walk(F.picker, mx, G, (1 - come) * 480, { flip: -1, a1: [-50, -120], a2: [-60, -110] });
    else pose(F.picker, 1020 - span(q, 3.8, 4.6) * 60, G, { flip: reach[0] > 1010 ? 1 : -1, lean: 8, a1: [Math.abs(reach[0] - (1020 - span(q, 3.8, 4.6) * 60)), reach[1] - G + 14], a2: [40, -140], l1: [26, -8], l2: [-24, -8] });
    E.heap.setAttribute('transform', `translate(0 ${mix(40, 0, got / 7)})`); show(E.heap, got > 0);
  }
}
function carry(q) {
  const v = span(q, 4.7, 5.35); show(E.walker, v > 0 && v < 1); if (v <= 0 || v >= 1) return;
  const x = mix(1000, 1752, v); walk(F.w, x, G, x - 1000, { a1: [40, -286], a2: [-34, -284], elbow: -1 }); E.load.setAttribute('transform', `translate(${x + 6} ${G - 316 - Math.abs(Math.sin((x - 1000) / 34)) * 5})`); E.walker.style.opacity = 1 - span(v, .94, 1);
}
function treading(q) {
  const v = span(q, 5.35, 6.7), a = q * 21, up = s => Math.max(0, Math.sin(s)) * 44;
  E.mash.setAttribute('transform', `translate(0 ${v * 26})`);
  const h = (f, x, s, more) => pose(f, x, 712 + v * 10, { hy: -Math.abs(Math.sin(s)) * 9, lean: Math.sin(s) * 5, look: -Math.sin(s) * 6, l1: [18, -22 - up(s)], l2: [-16, -22 - up(s + Math.PI)], ...more });
  h(F.t1, 2120, a, { a1: [70, -196 - Math.sin(a) * 14], a2: [-62, -186 + Math.sin(a) * 14], elbow: -1 }); h(F.t2, 2290, a + 1.6, { flip: -1, a1: [66, -190 + Math.sin(a) * 14], a2: [-56, -160 - Math.sin(a) * 18], elbow: -1 });
  L.drop.forEach((el, i) => { const k = (q * 3.1 + i * .37) % 1, x = [2090, 2150, 2260, 2320][i % 4]; show(el, v > .02 && v < 1); set(el, x + (i - 5.5) * 16 * k, 606 - Math.sin(k * Math.PI) * (52 + i * 5), 0, 1.1 - k * .4); });
  E.pour.setAttribute('height', 30 * span(v, .15, .25)); show(E.pour, v > .15);
}
function cellar(q) {
  const f = span(q, 6.95, 7.45), time = span(q, 7.4, 8.4); E.fill.setAttribute('y', mix(60, -46, f)); show(E.stream, f > 0 && f < 1);
  const day = (time * 3) % 1, dark = Math.max(0, Math.sin(day * Math.PI * 2 - Math.PI / 2)); E.pane.setAttribute('fill', color('#a9cfdc', '#2e3650', time ? dark : 0)); set(E.orb, 3186 + ((time * 6) % 1) * 90, 446 - Math.sin(((time * 6) % 1) * Math.PI) * 14);
  draw(E.web, time); E.candle.setAttribute('transform', `scale(1 ${mix(1, .3, time)})`); set(E.flame, 0, mix(-52, -17, time), Math.sin(q * 40) * 5);
  pose(F.napper, 3330, G, { hx: -20, hy: 92, lean: -14, look: 16 + Math.sin(q * 6) * 3, a1: [38, -66], a2: [16, -60], l1: [78, -8], l2: [60, -8], elbow: -1 });
  L.z.forEach((el, i) => { const k = (q * 1.6 + i / 3) % 1; el.style.opacity = time > 0 ? Math.sin(k * Math.PI) : 0; el.setAttribute('transform', `translate(${3344 + k * 60} ${586 - k * 110})`); });
}
const GAP = 122;
function bottling(q) {
  const raw = span(q, 8.45, 10.3) * 9, n = Math.floor(raw), move = n + ease(span(raw - n, 0, .55)), work = span(raw - n, .55, 1), push = Math.sin(work * Math.PI);
  L.b.forEach((el, i) => {
    const x = 4010 - i * GAP + move * GAP; const f = x > 3645 ? 1 : x > 3643 ? work : 0;
    show(el, x > 3540 && x < 4270); el.setAttribute('transform', `translate(${x} 662)`); L.w[i].setAttribute('y', mix(0, -118, f));
    show(L.cork[i], x > 3889 || (x > 3887 && work > .4)); show(L.label[i], x > 4133 || (x > 4131 && work > .4));
  });
  show(E.tap, work > 0 && work < 1); E.tap.setAttribute('height', 40);
  E.corker.setAttribute('transform', `translate(0 ${push * 26})`); E.stamp.setAttribute('transform', `translate(0 ${push * 68})`);
  L.roll.forEach(el => el.setAttribute('transform', `rotate(${move * 300})`));
  const v = span(q, 10.05, 10.5), shut = span(q, 10.5, 10.72), go = ease(span(q, 10.74, 11)), bx = mix(4430, CART0 - 200, go), by = G - 124 * ease(span(bx, 4700, 4850));
  const on = q > 8 && q < 11; show(E.box, on); show(E.inbox, on && shut < 1);
  if (on) {
    set(E.box, bx, by); E.flap.style.opacity = shut; $('flapB').style.opacity = 1 - shut;
    L.in.forEach((el, i) => { const k = span(v, i / 7, i / 7 + .24), tx = 4392 + i * 15; show(el, k > 0); set(el, mix(4262, tx, ease(k)), mix(662, G - 4, k * k) - Math.sin(k * Math.PI) * 100, k * 0, 1); });
  }
  // the man works the corker, then packs, then pushes the box onto the cart
  if (go > 0) walk(F.worker, bx - 116, G, go * 530, { lean: 16, a1: [58, -66 - (G - by)], a2: [54, -48 - (G - by)] });
  else { const w = ease(span(q, 9.65, 10.05)), back4 = ease(span(q, 10.5, 10.74)), x = mix(3985, 4552, w); if (back4 > 0) walk(F.worker, mix(4552, 4314, back4), G, back4 * 240, { flip: -1 }); else if (w > 0 && w < 1) walk(F.worker, x, G, w * 560); else if (w < 1) pose(F.worker, x, G, { flip: -1, lean: 3 + push * 6, a1: [64, -224 + push * 30], a2: [40, -140] }); else pose(F.worker, x, G, { flip: -1, lean: 10, a1: [70, -150 + Math.sin(q * 40) * 16], a2: [54, -130 - Math.sin(q * 40) * 16] }); }
  show(F.worker.el, q < 11);
}
function driving(q) {
  const x = cartX(q), d = x - CART0, a = d / 36, on = q > 10 && q < 15.6; show(E.cart, on);
  const pace = Math.min(span(d, 0, 60), span(CART1 - x, 0, 60)), nod = Math.sin(a * 2) * 3 * pace, bob = Math.sin(a * 2) * 2 * pace;
  if (on) {
    set(E.cart, x, G); E.bed.setAttribute('transform', `translate(0 ${bob.toFixed(1)})`); L.wt.forEach(el => el.setAttribute('transform', `rotate(${(d / 52 * 57.3) % 360})`));
    set(E.dhead, 200, -198 + bob, nod + Math.sin(q * 9) * 2); set(E.tail, 47, -140, Math.sin(q * 14) * 9);
    [['h1', 64, 0, 1], ['f1', 178, 1.5, -1], ['h2', 78, 3.14, 1], ['f2', 190, 4.64, -1]].forEach(([n, hx, k, dir]) => {
      const up = Math.max(0, -Math.sin(a + k)) * 20 * pace; bend(donkey[n], hx, -98, hx + Math.cos(a + k) * 32 * pace, -4 - up, 49, 49, dir, up * dir);
    });
  }
  handover(q, x, bob);
  E.mill1.setAttribute('transform', `rotate(${q * 170})`); E.mill2.setAttribute('transform', `rotate(${20 + q * 210})`);
}
// One man and one box from the bodega door to the bike, without a cut.
const SIT = { hx: 0, hy: 82, lean: -3, look: 2, a1: [52, -104], a2: [46, -98], l1: [84, -8], l2: [70, -8] }, PUSH = { hx: 0, hy: 0, lean: 16, look: 0, a1: [58, -190], a2: [54, -172], l1: [36, -8], l2: [-36, -8] };
const HOLD = { hx: 0, hy: 3, lean: 2, look: 0, a1: [62, -112], a2: [70, -106], l1: [14, -8], l2: [-14, -8] };
const pedal = (a, k) => [34 + Math.sin(a + k) * 24, -48 - Math.cos(a + k) * 24], RIDER = a => ({ hx: 0, hy: -28, lean: 8, look: -4, a1: [62, -156], a2: [58, -152], l1: pedal(a, 0), l2: pedal(a, Math.PI) });
let front = false;
function handover(q, x, bob) {
  const on = q >= 11 && q < RIDE; show(F.driver.el, on); show(E.reins, on && q > 11.15 && q < STOP + .04); show(E.cargo, q >= RIDE); if (!on) return;
  const sx = x - 205, sy = G - 114 + bob;
  let bx = x - 100, by = G - 124 + bob, k = 1;
  if (q < STOP) {
    const up = span(q, 11, 11.18), v = ease(up); bx = mix(CART0 - 200, bx, v);
    pose(F.driver, mix(CART0 - 316, sx, v), mix(G, sy, v) - Math.sin(up * Math.PI) * 26, blend(PUSH, SIT, v));
  } else {
    const down = span(q, STOP, 13.94), v = ease(down), lift = ease(span(q, 13.92, 14.04)), go = span(q, 14, 14.5), from = x - 178, to = BIKE0 - 40, mx = mix(mix(sx, from, v), to, glide(go, .2)), put = ease(span(q, 14.46, 14.6)), sit = ease(span(q, 14.6, RIDE));
    const cx = mix(bx - mx, 70, lift), cy = mix(-124, -98, lift); bx = mix(mx + cx, BIKE0 + 92, put); by = G + mix(cy, -84, put) - Math.sin(put * Math.PI) * 34; k = mix(1, .86, put);
    const reach = { ...HOLD, lean: 2 + put * 12, a1: [mix(mix(52, 62, lift), 84, put), by - G - 14], a2: [mix(mix(46, 70, lift), 80, put), by - G - 8] };
    if (go > 0 && go < 1) { const d = mx - from, a = d / 34, soft = Math.min(span(d, 0, 50), span(to - mx, 0, 50)), step = (f, side) => [mix(side, Math.cos(f) * 36, soft), -8 - Math.max(0, -Math.sin(f)) * 24 * soft]; pose(F.driver, mx, G, { ...reach, hy: 3 - Math.abs(Math.sin(a)) * 5 * soft, l1: step(a, 14), l2: step(a + Math.PI, -14) }); }
    else pose(F.driver, mix(mx, BIKE0 - 48, sit), mix(mix(sy, G, v) - Math.sin(down * Math.PI) * 30, G, go), sit > 0 ? blend(reach, RIDER(0), sit) : blend(SIT, reach, v));
  }
  show(E.box, true); show(E.inbox, false); set(E.box, bx, by, 0, k); E.flap.style.opacity = 1; $('flapB').style.opacity = 0;
  E.reins.setAttribute('d', `M${sx - x + 52} ${-218 + bob}Q90 ${-196 + bob} 212 ${-172 + bob}`);
  // he walks behind the cart and the donkey, but stands in front of the bike
  const now = bx > CART1 + 250; if (now !== front) { front = now; E.bike.parentNode.insertBefore(F.driver.el, now ? E.cheers : E.cart); }
}
function delivery(q) {
  const on = q > 13; show(E.bike, on); show(E.cheers, q > 16.15); if (!on) return;
  const x = bikeX(q), d = x - BIKE0, y = bikeY(x), tilt = (bikeY(x + 60) - bikeY(x - 60)) / 120 * 57.3, a = d / 40, joy = span(q, 16, 16.5), hop = Math.sin(q * 12) * 6;
  set(E.bike, x, G + y, tilt); L.wb.forEach(el => el.setAttribute('transform', `rotate(${d / 44 * 57.3})`)); E.crank.setAttribute('transform', `rotate(${a * 57.3})`);
  show(F.rider.el, q >= RIDE); pose(F.rider, -48, 0, RIDER(a));
  pose(F.buyer, mix(12500, 12456, joy), G - 2, { flip: -1, a1: joy > 0 ? [66, mix(-190, -214, joy)] : [66, -190 + hop], a2: [-26, -120], look: hop / 2 });
  if (q > 16) { pose(F.rider, 0, 0, { hy: -28, hx: -48, lean: 8 + joy * 8, a1: [mix(14, 58, joy), mix(-156, -226, joy)], a2: [10, -152], l1: [pedal(a, 0)[0] - 48, pedal(a, 0)[1]], l2: [pedal(a, Math.PI)[0] - 48, pedal(a, Math.PI)[1]] }); }
  const cl = ease(span(q, 16.35, 16.6)); set(E.glassA, mix(12316, 12336, cl), 520, 10 * cl, 1); set(E.glassB, mix(12404, 12388, cl), 528, -10 * cl, 1); set(E.sparks, 12362, 446, 0, back(span(q, 16.55, 16.75))); show(E.sparks, q > 16.55);
  E.boat.setAttribute('transform', `translate(${11660 - (q - 15) * 70} ${806 + Math.sin(q * 9) * 3})`);
}

const SKY = [[0, '#a9cfdc', '#f8ead6'], [3, '#a9d6ea', '#f7f0dc'], [4.6, '#e7b98c', '#fae3c4'], [5.6, '#a9cfdc', '#f8ead6'], [11.5, '#a9cfdc', '#f8ead6'], [12.6, '#b7dcec', '#f2fcff'], [13.4, '#a9b9c4', '#dfe6e8'], [15, '#a9b9c4', '#e6e6df'], [16.4, '#e3b28d', '#f9e4c8'], [99, '#e3b28d', '#f9e4c8']];
let S = 1, W = 0, H = 0, lift = 0;
function paint(q) {
  const cx = cameraX(q), half = W / S / 2, tx = W / 2 - cx * S, ty = H - lift - 900 * S;
  world.style.transform = `translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,0)`; far.style.transform = `translate3d(${(W / 2 - (800 + (cx - 800) * .35) * S).toFixed(1)}px,${ty.toFixed(1)}px,0)`;
  E.cam.setAttribute('transform', `translate(${tx.toFixed(1)} ${ty.toFixed(1)}) scale(${S.toFixed(4)})`);
  scenes.forEach((el, i) => { const [x, w] = SCENES[i]; el.style.display = x - 60 < cx + half && x + w + 60 > cx - half ? '' : 'none'; });
  if (cx < 2000) vineyard(q); carry(q); if (q > 4.6 && q < 7.2) treading(q); if (q > 6.4 && q < 8.9) cellar(q); if (q > 6.9 && q < 11.6) bottling(q); else { show(E.box, false); show(E.inbox, false); } driving(q); delivery(q);
  const k = SKY.findIndex(s => s[0] > q), [a, b] = [SKY[k - 1] || SKY[0], SKY[k]], v = span(q, a[0], b[0]); stage.style.background = `linear-gradient(${color(a[1], b[1], v)},${color(a[2], b[2], v)} 82%)`;
  const day = span(q, 1.3, 2.9) * 2, arc = q < 1.3 ? .3 + q * .1 : q < 2.9 ? (.43 + day) % 1 : clamp(.43 + (q - 2.9) * .24, 0, .9), dark = q > 1.3 && q < 2.9 ? Math.max(0, Math.cos(arc * Math.PI * 2)) ** 1.5 : 0;
  sun.style.transform = `translate(${mix(.56, 1.06, arc) * W}px,${H * (W < 700 ? .6 - Math.sin(arc * Math.PI) * .18 : .5 - Math.sin(arc * Math.PI) * .32)}px)`; sun.style.opacity = q < 5.2 ? 1 : 0; night.style.opacity = (dark * .42).toFixed(3);
  rain.style.opacity = (span(q, 13.2, 13.7) * (1 - span(q, 15.7, 16.1))).toFixed(2);
  steps.forEach(li => li.classList.toggle('on', q >= +li.dataset.from && q < +li.dataset.to));
  root.classList.toggle('dimhead', q > .3);
}
function size() {
  W = stage.clientWidth; H = stage.clientHeight; S = still ? .7 : Math.min(H / 900, W / 640); lift = W <= 640 ? 58 : 0; // on a phone two buttons sit under the road
  const put = (el, x, w) => { el.style.left = `${x * S}px`; el.style.width = `${w * S}px`; el.style.height = `${900 * S}px`; };
  scenes.forEach((el, i) => put(el, SCENES[i][0], SCENES[i][1])); put(far, -900, 6700); actors.setAttribute('width', W); actors.setAttribute('height', H);
}
const where = () => { if (still) return 3.7; const box = root.getBoundingClientRect(); return clamp(-box.top / (box.height - H)) * END; };
let q = 0, busy = false;
function tick() {
  const goal = where(), gap = goal - q; q = Math.abs(gap) < .002 || Math.abs(gap) > 3 || still ? goal : q + gap * .16;
  paint(q); if (q !== goal) requestAnimationFrame(tick); else busy = false;
}
const wake = () => { if (!busy) { busy = true; requestAnimationFrame(tick); } };
addEventListener('scroll', wake, { passive: true });
new ResizeObserver(() => { size(); wake(); }).observe(stage);
size(); q = where(); paint(q);
