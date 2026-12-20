import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseCsv } from './csv.js';
test('tırnak, virgül, satır sonu ve BOM doğru ayrıştırılır', () => {
  assert.deepEqual(parseCsv('\uFEFFa,b\r\n"x, ""y""","1\n2"\r\nz,\n'), [{ a: 'x, "y"', b: '1\n2' }, { a: 'z', b: '' }]);
});
test('eksik kolon ve bozuk tırnak sessiz veri kaybına yol açmaz',()=>{
 assert.throws(()=>parseCsv('a,b\n"x,y'))
 assert.throws(()=>parseCsv('a,b\nx'))
 assert.throws(()=>parseCsv('a,a\nx,y'))
})
