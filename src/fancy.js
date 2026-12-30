/* The "fonts" of text generator websites. They are not fonts: each swaps the letters for look-alike Unicode
   characters, which whatever the phone has draws. */

const from = (first, text) => Object.fromEntries([...text].map((c, i) => [String.fromCodePoint(first + i), c]));
const run = (start, n) => Array.from({ length: n }, (_, i) => String.fromCodePoint(start + i)).join('');

/* Capitals, small letters and figures, where Unicode has them in a row from these starting points. */
function alphabet(upper, lower, digits, odd = {}) {
  return {
    ...from(65, run(upper, 26)),
    ...from(97, run(lower, 26)),
    ...(digits ? from(48, run(digits, 10)) : {}),
    ...odd,
  };
}
const either = text => ({ ...from(65, text), ...from(97, text) });

const UPSIDE = {
  ...from(97, 'ɐqɔpǝɟƃɥᴉɾʞlɯuodbɹsʇnʌʍxʎz'),
  ...from(65, '∀qƆpƎℲ⅁HIſʞ˥WNOԀQɹS┴∩ΛMX⅄Z'),
  ...from(48, '0ƖᄅƐㄣϛ9ㄥ86'),
  '.': '˙',
  ',': "'",
  '?': '¿',
  '!': '¡',
  '(': ')',
  ')': '(',
};

const swap = map => text => [...text].map(c => map[c] ?? c).join('');
const mark = m => text => [...text].map(c => (c === ' ' ? c : c + m)).join('');

/** @type {[string, (text: string) => string][]} */
export const STYLES = [
  ['Normal', text => text],
  ['Bold', swap(alphabet(0x1d400, 0x1d41a, 0x1d7ce))],
  ['Italic', swap(alphabet(0x1d468, 0x1d482))],
  ['Script', swap(alphabet(0x1d4d0, 0x1d4ea))],
  ['Gothic', swap(alphabet(0x1d56c, 0x1d586))],
  ['Outline', swap(alphabet(0x1d538, 0x1d552, 0x1d7d8, { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' }))],
  ['Sans', swap(alphabet(0x1d5d4, 0x1d5ee, 0x1d7ec))],
  ['Mono', swap(alphabet(0x1d670, 0x1d68a, 0x1d7f6))],
  ['Wide', swap(alphabet(0xff21, 0xff41, 0xff10))],
  ['Bubbles', swap(alphabet(0x24b6, 0x24d0, 0, { 0: '⓪', ...from(49, run(0x2460, 9)) }))],
  ['Dark bubbles', swap(either(run(0x1f150, 26)))],
  ['Squares', swap(either(run(0x1f130, 26)))],
  ['Small caps', swap(from(97, 'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ'))],
  [
    'Upside down',
    text =>
      [...text]
        .reverse()
        .map(c => UPSIDE[c] ?? UPSIDE[c.toLowerCase()] ?? c)
        .join(''),
  ],
  ['Struck', mark('̶')],
  ['Underlined', mark('̲')],
];
