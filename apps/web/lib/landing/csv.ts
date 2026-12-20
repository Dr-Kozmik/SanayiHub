/** Tırnaklı alanları ve alan içi satır sonlarını destekleyen küçük CSV okuyucu. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [[]]; let cell = ''; let quoted = false; const s = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (quoted) { if (c !== '"') cell += c; else if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"') quoted = true; else if (c === ',') { rows.at(-1)!.push(cell); cell = ''; } else if (c === '\n') { rows.at(-1)!.push(cell); cell = ''; rows.push([]); } else if (c !== '\r') cell += c;
  }
  if (cell || rows.at(-1)!.length) rows.at(-1)!.push(cell);
  const [head = [], ...body] = rows; return body.filter((r) => r.some(Boolean)).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}
export const count = (rows: Record<string, string>[], key: string) => rows.reduce<Record<string, number>>((m, r) => { const v = r[key] ?? ''; m[v] = (m[v] ?? 0) + 1; return m; }, {});
