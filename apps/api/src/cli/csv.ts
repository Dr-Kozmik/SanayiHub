/** RFC 4180 alt kümesi: tırnaklı alanlar, kaçışlı tırnak, BOM, CRLF. */
export function parseCsv(input: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const src = input.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (quoted) throw Error('CSV: kapanmamış tırnak');
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [header = [], ...body] = rows;
  const names=header.map(h=>h.trim());
  if(!names.length||names.some(h=>!h)||new Set(names).size!==names.length) throw Error('CSV: eksik veya tekrarlı kolon');
  return body.flatMap((r,index)=>{
    if(!r.some(Boolean))return [];
    if(r.length!==names.length)throw Error('CSV: eksik veya fazla kolon, kayıt '+(index+2));
    return [Object.fromEntries(names.map((h,i)=>[h,r[i]!.trim()]))];
  });
}
