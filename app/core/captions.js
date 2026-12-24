// Turns typed text into timed captions.
// One line is one caption. Times are optional: "0:03 Hello" or "0:03-0:06 Hello". SRT subtitles work too.

const TIME = '(?:(\\d{1,2}):)?(\\d{1,2}):(\\d{1,2}(?:[.,]\\d{1,3})?)';
const SRT = new RegExp(`^${TIME}\\s*-->\\s*${TIME}`);
const TIMED = new RegExp(`^\\[?${TIME}\\]?(?:\\s*(?:-|–|to)\\s*${TIME})?\\s*[-:–]?\\s+(\\S.*)$`);
const seconds = (h, m, s) => Number(h || 0) * 3600 + Number(m) * 60 + Number(s.replace(',', '.'));

function readSrt(lines) {
  const list = [];
  for (const line of lines) {
    const m = line.match(SRT);
    if (m) list.push({ start: seconds(m[1], m[2], m[3]), end: seconds(m[4], m[5], m[6]), lines: [] });
    else if (list.length && line.trim()) list.at(-1).lines.push(line.trim());
  }
  // Each block starts with its number, which lands at the end of the block before it.
  list.forEach((c, i) => { if (i < list.length - 1 && c.lines.length > 1 && /^\d+$/.test(c.lines.at(-1))) c.lines.pop(); });
  return list.map(({ start, end, lines: words }) => ({ start, end, text: words.join('\n').replace(/<[^>]+>/g, '') }));
}

export function readCaptions(input, total) {
  const lines = String(input ?? '').replace(/\r/g, '').split('\n').map((l) => l.trim());
  const words = lines.filter(Boolean);
  if (!words.length) return [];
  let list;
  if (words.some((l) => SRT.test(l))) list = readSrt(lines);
  else if (words.some((l) => TIMED.test(l))) {
    list = [];
    for (const line of words) {
      const m = line.match(TIMED);
      if (m) list.push({ start: seconds(m[1], m[2], m[3]), end: m[5] === undefined ? null : seconds(m[4], m[5], m[6]), text: m[7] });
      else if (list.length) list.at(-1).text += `\n${line}`;
      else list.push({ start: 0, end: null, text: line });
    }
    list.sort((a, b) => a.start - b.start);
    list.forEach((c, i) => { c.end ??= Math.min(list[i + 1]?.start ?? total, c.start + 5); });
  } else {
    // No times: share the video out, giving longer lines more time.
    const weights = words.map((l) => 12 + l.length);
    const all = weights.reduce((a, b) => a + b, 0);
    let at = 0;
    list = words.map((text, i) => { const start = at; at += (weights[i] / all) * total; return { start, end: at, text }; });
  }
  const late = list.find((c) => c.start >= total);
  if (late) throw new Error(`The caption "${late.text.slice(0, 40)}" starts after the video ends (${total.toFixed(1)} seconds).`);
  for (const c of list) if (c.end <= c.start) throw new Error(`The caption "${c.text.slice(0, 40)}" ends before it starts.`);
  return list.filter((c) => c.text);
}

export const captionAt = (captions, time) => captions.findLast((c) => time >= c.start - 0.001 && time < c.end)?.text ?? '';
