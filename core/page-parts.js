// Small pieces that every ready-made page shares.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const top = (s) => `<h1>${esc(s.title)}</h1>${s.note ? `\n<p class="note">${esc(s.note)}</p>` : ''}`;

// "Chocolate cake - 450" or "Chocolate cake: with nuts" in two parts.
export function halves(line) {
  const m = String(line).match(/^(.+?)\s*(?:\s[-–—]\s|\||:\s|=)\s*(.+)$/u);
  return m ? [m[1].trim(), m[2].trim()] : [String(line).trim(), ''];
}
