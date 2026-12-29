// node seqs.mjs name -> token sequences for the small network. Same problems, same choices for the same count of numbers.
import fs from 'node:fs'; import { sequence, TEMPLATES } from '../../app/core/maths-words-net.js';
const name = process.argv[2]; const rows = JSON.parse(fs.readFileSync(name + '.json')); const near = (a, b) => Math.abs(a - b) <= 0.0051 + 1e-6 * Math.abs(b); const out = fs.createWriteStream(`s_${name}.jsonl`); let kept = 0;
rows.forEach((r, k) => { const s = sequence(r.q); if (!s) return; const { values, kinds } = s.tries(); const ok = []; values.forEach((v, i) => { if (Number.isFinite(v) && r.a !== null && near(v, r.a)) ok.push(i); }); if (r.src === 'gsm' && (r.st > 3 || r.st === 0)) ok.length = 0; if (!ok.length) ok.push(values.length); kept += 1; out.write(JSON.stringify({ k, src: r.src, n: s.n, words: s.words, tags: s.tags, at: s.at, ok, kinds: kinds.map((x) => String.fromCharCode(48 + x)).join('') }) + '\n'); });
out.end(); if (name === 'devrows') fs.writeFileSync('templates.json', JSON.stringify(Object.fromEntries(Object.entries(TEMPLATES).map(([n, t]) => [n, t.map(({ s, roles, links }) => ({ s, roles, links }))]))));
console.log(name, rows.length, kept);
