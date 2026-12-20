import assert from 'node:assert/strict';
import { test } from 'node:test';
import { count, parseCsv } from './csv.ts';
test('csv: BOM, tırnak, virgül ve satır sonu', () => {
  const rows = parseCsv('\uFEFFa,b\r\n"x, y","1 ""iki"""\r\n"çok\nsatır",2\n\n');
  assert.deepEqual(rows, [{ a: 'x, y', b: '1 "iki"' }, { a: 'çok\nsatır', b: '2' }]); assert.deepEqual(count([...rows, rows[0]!], 'b'), { '1 "iki"': 2, 2: 1 });
});
