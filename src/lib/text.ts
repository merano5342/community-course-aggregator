const SENTENCE_END = /[。！？：；!?:;）)」』】]$/;
const LIST_START = /^\s*(\d+[.、．)）]|[（(]\d+[)）]|[一二三四五六七八九十]+[、.．]|[•・●○■□▪\-*★☆◎※]|[A-Za-z][.、)])/;
const LABEL_START = /^[^，。,\s]{1,12}[：:]/;
/** Lines shorter than this are deliberate (list items, "報名費：200元"), not a hard wrap. */
const WRAP_MIN_CHARS = 15;

/**
 * Some schools hard-wrap their text at a fixed width ("未成年需家長一同\n上課。"). Join a line
 * onto the previous one when it looks like such a wrap; keep breaks after sentence endings,
 * before list markers or "label：" lines, and after short lines.
 */
export function reflow(text: string): string {
  const lines = text.split('\n');
  let out = lines[0] ?? '';
  let prev = out;
  for (const line of lines.slice(1)) {
    const p = prev.trim();
    const keep = !line.trim() || p.length < WRAP_MIN_CHARS || SENTENCE_END.test(p)
      || LIST_START.test(line) || LABEL_START.test(line.trim());
    const space = /[A-Za-z0-9,]$/.test(p) && /^[A-Za-z0-9]/.test(line.trim()) ? ' ' : '';
    out += keep ? `\n${line}` : `${space}${line.trim()}`;
    prev = keep ? line : `${p}${line}`;
  }
  return out;
}
