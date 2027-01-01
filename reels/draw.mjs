// Hand-drawn style pictures for the "돈 새는 남편" series, drawn with code so the couple always looks the same.
// reels.mjs wobbles every line; data-move="x0 y0 x1 y1 t0 t1" slides a group, data-shake="px" makes it tremble.
const L = 'fill="none" stroke="#15151a" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"';
const F = (c) => `fill="${c}" stroke="#15151a" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"`;
const SKIN = '#ffdcb8', at = (x, y, s, h, extra = '') => `<g transform="translate(${x} ${y}) scale(${s})"><g ${extra}>${h}</g></g>`;

const mouths = {
  scream: `<ellipse cx="0" cy="66" rx="42" ry="52" ${F('#7a1420')}/><path d="M-24 96q24-18 48 0" fill="#ff7b86"/>`,
  grin: `<path d="M-62 38q62 26 124 0q-8 66-62 66t-62-66z" ${F('#fff')}/><path d="M-52 66h104M-22 46v52M22 46v52" ${L} stroke-width="6"/>`,
  sad: `<path d="M-40 82q40-44 80 0" ${L}/>`,
  soul: `<path d="M-34 62q17-26 34-4t34-4q14 40-8 52t-46-4-14-40z" ${F('#7a1420')}/>`,
};
export function husband(mood, x, y, s, extra) {
  const eyes = mood === 'soul' ? `<circle cx="-48" cy="-14" r="34" ${F('#fff')}/><circle cx="48" cy="-14" r="34" ${F('#fff')}/><path d="M-84-62l44-10M84-62l-44-10" ${L}/>`
    : mood === 'scream' ? `<circle cx="-46" cy="-22" r="30" ${F('#fff')}/><circle cx="46" cy="-22" r="30" ${F('#fff')}/><circle cx="-46" cy="-20" r="8"/><circle cx="46" cy="-20" r="8"/>`
    : mood === 'grin' ? `<path d="M-74-8q26-40 52 0M22-8q26-40 52 0" ${L}/>`
      : `<circle cx="-44" cy="-8" r="11"/><circle cx="44" cy="-8" r="11"/><path d="M-72-52l46-16M72-52l-46-16" ${L}/><path d="M-50 18q-20 40 0 48t0-48M50 18q-20 40 0 48t0-48" fill="#58b7ff" stroke="#15151a" stroke-width="6"/>`;
  return at(x, y, s, `<path d="M-128-10a128 134 0 1 0 256 0a128 134 0 1 0-256 0z" ${F(SKIN)}/>
<path d="M-134-14l-16-54 40 4-24-62 58 26-6-62 52 40 22-60 30 56 48-40 4 60 50-16-20 58 34 4-22 48q-40-62-124-66t-126 64z" ${F('#2a2a33')}/>${eyes}${mouths[mood]}
<path d="M-96 34l-14 12M-84 42l-14 12M96 34l14 12M84 42l14 12" stroke="#ff8d8d" stroke-width="8" stroke-linecap="round"/>`, extra);
}
export function wife(x, y, s, extra) {
  return at(x, y, s, `<path d="M-150 120q-26-280 150-282t150 282l-60 6V0h-180v126z" ${F('#1d1d26')}/><path d="M-112-6a112 124 0 1 0 224 0a112 124 0 1 0-224 0z" ${F(SKIN)}/>
<path d="M-122 4q-6-140 122-142t122 142q-30-50-52-76-60 26-140 22-30 16-52 54z" ${F('#1d1d26')}/>
<path d="M-76-6h54M22-6h54" ${L}/><path d="M-60-4a14 16 0 0 0 28 0zM32-4a14 16 0 0 0 28 0z"/><path d="M-26 66h52" ${L}/>
<path d="M56-44v40M72-40v44M88-34v44" stroke="#5a78d8" stroke-width="6" stroke-linecap="round"/>`, extra);
}
const hoodie = (x, y, w, h) => `<path d="M${x - w} ${y + h}q-4-${h} ${w * 0.55}-${h}h${w * 0.9}q${w * 0.6} 0 ${w * 0.55} ${h}z" ${F('#9aa3ad')}/><path d="M${x - 36} ${y + 6}v70M${x + 36} ${y + 6}v70" ${L} stroke-width="7"/>`;
const arm = (d, c) => `<path d="${d}" fill="none" stroke="#15151a" stroke-width="66" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="46" stroke-linecap="round" stroke-linejoin="round"/>`;
const hand = (x, y) => `<circle cx="${x}" cy="${y}" r="38" ${F(SKIN)}/>`;
const cardigan = (x, y, w, h) => `<path d="M${x - w} ${y + h}q0-${h} ${w * 0.6}-${h}h${w * 0.8}q${w * 0.6} 0 ${w * 0.6} ${h}z" ${F('#f0b429')}/><path d="M${x} ${y}v${h}" ${L} stroke-width="7"/>`;
const drum = `<path d="M-20-30q-90-130 20-190t176 40q50 90-40 150-60 36-96 22l-60 76q8 44-24 48t-34-30q-40-2-34-36t54-22z" ${F('#d9822b')}/><path d="M40-160q30-30 70-10M150-110q6 40-26 60" stroke="#ffc266" stroke-width="12" fill="none" stroke-linecap="round"/>`;

export const draw = {
  // 1: the chicken falls into the bin
  chicken: `${wife(800, 560, 1)}${cardigan(800, 690, 190, 560)}${arm('M650 860q120 80 250 10', '#f0b429')}
${hoodie(340, 640, 230, 620)}${husband('scream', 340, 480, 1.25, 'data-shake="7"')}${arm('M180 800q40 120 170 80', '#9aa3ad')}${hand(370, 872)}${arm('M500 790q50 60 70 40', '#9aa3ad')}${hand(590, 812)}
<g data-move="0 -330 0 60 0 0.75"><g transform="translate(500 960) rotate(24) scale(.95)">${drum}</g></g>
<path d="M330 1090h400l-46 290H376z" ${F('#7f8c99')}/><path d="M300 1090h460" ${L} stroke-width="26"/><path d="M430 1140l16 190M530 1140v190M630 1140l-16 190" ${L} stroke-width="8"/>`,
  // 2: he shows off the contract, she stares
  contract: `${wife(790, 560, 1.12)}${cardigan(790, 700, 210, 500)}
${hoodie(300, 660, 230, 560)}${husband('grin', 300, 490, 1.25, 'data-shake="4"')}${arm('M420 830q60 40 90-30', '#9aa3ad')}
<g data-shake="6"><path d="M430 560l230-24 30 300-236 22z" ${F('#fff')}/><path d="M480 620l150-14M486 672l150-14M492 724l90-8" ${L} stroke-width="8"/><path d="M560 800q30-44 40-6t40-20" stroke="#e0262b" stroke-width="10" fill="none" stroke-linecap="round"/></g>${hand(500, 836)}
${arm('M150 860q-40-90 10-150', '#9aa3ad')}${hand(160, 700)}<path d="M160 690v-66" stroke="#15151a" stroke-width="44" stroke-linecap="round"/><path d="M160 690v-66" stroke="${SKIN}" stroke-width="24" stroke-linecap="round"/>
<path d="M-20 1130h1120v300H-20z" ${F('#c98d5a')}/><path d="M640 1130q0 110 110 110t110-110z" ${F('#fff')}/><path d="M690 1090q-20-30 0-60M750 1090q-20-30 0-60M810 1090q-20-30 0-60" ${L} stroke-width="8"/>`,
  // 3: cup noodles in the new car
  noodles: `<circle cx="900" cy="330" r="74" ${F('#ffe14d')}/>
<path d="M40 1060q-10-170 170-190l120-250q20-40 70-40h330q50 0 80 40l110 230q110 20 120 210z" ${F('#2c3e63')}/><path d="M300 860l100-220q8-16 30-16h290q24 0 36 18l108 218z" ${F('#cfe8ff')}/>
<g data-shake="3">${hoodie(520, 790, 150, 90)}${husband('sad', 520, 700, 0.86)}</g><path d="M40 1060v-60q200-110 460-110t540 110v60z" ${F('#2c3e63')}/>
<path d="M640 890l-20-120h150l-20 120z" ${F('#e0262b')}/><path d="M610 768h170" ${L} stroke-width="16"/><path d="M660 750q-14-50 10-70M700 750q-14-50 10-70M740 750q-14-50 10-70" stroke="#f5c542" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M600 620l70 130M640 600l50 150" ${L} stroke-width="9"/>
<path d="M880 960h70M110 970h60" stroke="#ffe14d" stroke-width="30" stroke-linecap="round"/><circle cx="270" cy="1080" r="96" ${F('#1b1b22')}/><circle cx="270" cy="1080" r="40" ${F('#c9ced6')}/><circle cx="810" cy="1080" r="96" ${F('#1b1b22')}/><circle cx="810" cy="1080" r="40" ${F('#c9ced6')}/>`,
};

// Opening shots: a face that fills the screen with comic speed lines around it. 1080 x 1920.
const lines = (c, n, cx, cy, rx, ry) => { let s = 5, o = ''; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { const a = (i + r() * 0.8) / n * Math.PI * 2, w = 0.012 + r() * 0.03, k = 1 + r() * 0.45; o += `M${cx + Math.cos(a) * rx * k} ${cy + Math.sin(a) * ry * k}L${cx + Math.cos(a - w) * 1700} ${cy + Math.sin(a - w) * 1700}L${cx + Math.cos(a + w) * 1700} ${cy + Math.sin(a + w) * 1700}z`; } return `<path d="${o}" fill="${c}"/>`; };
const sweat = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-60q-46 70 0 84t0-84" fill="#58c7ff" stroke="#15151a" stroke-width="9"/>`;
export const shot = {
  chicken: `${lines('#15151a', 64, 540, 1060, 560, 660)}${husband('scream', 500, 1130, 3.3, 'data-shake="5"')}${sweat(150, 830, 1.5)}${sweat(930, 1290, 1.2)}
<g data-move="250 -560 250 120 0 1.3"><g transform="translate(470 1210) rotate(28) scale(1.4)">${drum}</g></g>`,
  contract: `${lines('#e0262b', 64, 540, 1080, 560, 660)}${husband('scream', 560, 1060, 3.1, 'data-shake="5"')}${sweat(120, 900, 1.5)}${sweat(985, 860, 1.5)}${sweat(960, 1180, 1)}
<g transform="translate(0 -120)"><g data-shake="12"><g transform="rotate(-7 540 1600)"><path d="M130 1470h820v520H130z" ${F('#fff')}/><path d="M190 1700h380M190 1760h320" ${L}/><text x="180" y="1620" font-size="120" font-weight="900" fill="#15151a" font-family="P">이자 <tspan fill="#e0262b">880만원</tspan></text></g>
<g transform="translate(830 1800) rotate(32)"><path d="M-26-250h52v230l-26 56-26-56z" ${F('#2c5bd8')}/><path d="M-26-20h52" ${L}/></g>${at(880, 1710, 2.1, `<circle r="38" ${F(SKIN)}/><path d="M-34-4h40M-32 14h36" ${L} stroke-width="7"/>`)}</g></g>`,
  noodles: `${lines('#26365f', 46, 540, 1080, 600, 700)}${husband('sad', 540, 1030, 3.2, 'data-shake="2"')}
<path d="M470 1300q-30 90 0 190t-10 130M520 1290q-20 110 10 200t-10 130M570 1290q30 100 0 200t20 130M620 1300q20 90-10 190t20 130" stroke="#15151a" stroke-width="34" fill="none" stroke-linecap="round"/><path d="M470 1300q-30 90 0 190t-10 130M520 1290q-20 110 10 200t-10 130M570 1290q30 100 0 200t20 130M620 1300q20 90-10 190t20 130" stroke="#ffd35a" stroke-width="18" fill="none" stroke-linecap="round"/>
<path d="M260 1580h580l-70 420H330z" ${F('#e0262b')}/><path d="M236 1580h628" ${L} stroke-width="44"/><path d="M236 1580h628" stroke="#fff" stroke-width="24" stroke-linecap="round"/><text x="550" y="1780" text-anchor="middle" font-size="130" font-weight="900" fill="#fff" font-family="P">컵라면</text>
<path d="M700 1180L560 1560M790 1210L610 1560" stroke="#15151a" stroke-width="30" stroke-linecap="round"/><path d="M700 1180L560 1560M790 1210L610 1560" stroke="#c98d5a" stroke-width="14" stroke-linecap="round"/>`,
  // 4: his soul leaves while the phone eats his money
  phonebill: `${lines('#3b1d6e', 60, 540, 1080, 570, 670)}${husband('soul', 540, 1040, 3.1, 'data-shake="3"')}
<g data-move="0 60 60 -90 0 1.4"><path d="M640 1290q120-10 150-130 10-150 120-150t112 130q0 120-96 150-130 50-270 40z" ${F('#fff')}/><circle cx="880" cy="1120" r="11"/><circle cx="946" cy="1120" r="11"/><path d="M892 1162q20-20 42 0" ${L} stroke-width="8"/></g>
<g data-shake="9"><g transform="rotate(-5 500 1640)"><rect x="210" y="1420" width="580" height="620" rx="64" ${F('#22242e')}/><rect x="244" y="1456" width="512" height="560" rx="36" ${F('#ffe14d')}/>
<path d="M330 1500l100 44M670 1500l-100 44" ${L} stroke-width="16"/><circle cx="395" cy="1570" r="20"/><circle cx="605" cy="1570" r="20"/><path d="M290 1630h420q-6 200-210 200t-210-200z" ${F('#7a1420')}/><path d="M300 1632l50 54 50-54 50 54 50-54 50 54 50-54 50 54 50-54z" ${F('#fff')} stroke-width="8"/></g></g>
${[[0, -12], [0.45, 9], [0.9, -6]].map(([t, a]) => `<g data-move="0 -420 0 130 ${t} ${t + 0.5}"><g transform="translate(490 1560) rotate(${a})"><rect x="-130" y="-62" width="260" height="124" rx="10" ${F('#7fd18b')}/><text y="24" text-anchor="middle" font-size="66" font-weight="900" fill="#15151a" font-family="P">만원</text></g></g>`).join('')}`,
};
