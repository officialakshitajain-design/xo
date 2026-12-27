// Makes app/vendor/art.js from the drawings named in app/core/things.js.
// Use: npm pack @iconify-json/fluent-emoji-flat, unpack it, then: node tools/art.mjs path/to/icons.json
import fs from 'node:fs';
import { EXTRAS, THINGS } from '../app/core/things.js';

const set = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const out = {};
for (const name of [...Object.keys(THINGS), ...EXTRAS]) {
  const icon = set.icons[name] ?? set.icons[set.aliases?.[name]?.parent];
  if (!icon) throw new Error(`There is no drawing called ${name}`);
  out[name] = icon.body.replace(/(\d+\.\d{2})\d+/g, '$1');
}
fs.writeFileSync(new URL('../app/vendor/art.js', import.meta.url), `// The drawings XO puts into pictures, videos and games. Made by tools/art.mjs, not by hand.
// Fluent Emoji (flat) by Microsoft, under the MIT licence: art-LICENCE.txt. Each is the inside of a 32 x 32 SVG.
export const ART = ${JSON.stringify(out).replace(/","/g, '",\n"')};
`);
