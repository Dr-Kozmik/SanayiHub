import test from 'node:test';
import assert from 'node:assert/strict';
import { projection } from './embedding.js';
import { chunks } from './ingestion.service.js';
test('Çevrimdışı vektör boyutu ve başlık sınırları', () => {
  assert.equal(projection({}), null);
  const env = { RAG_EMBEDDING_MODEL: 'local-token-hash-v1', RAG_EMBEDDING_DIMENSIONS: '128' };
  const p = projection(env)!;
  assert.equal(p.vector('ürün kılavuzu').length, 128);
  assert.deepEqual(p.vector('ÜRETİM'), p.vector('üretim'));
  assert.throws(() => projection({ ...env, RAG_EMBEDDING_DIMENSIONS: '99999' }));
  const blocks = chunks('# Kaynak\n' + 'metal '.repeat(800) + '\n## Tesis\nenerji');
  assert.ok(blocks.length >= 4 && blocks.every((c) => c.content.length <= 1600));
  assert.equal(blocks.at(-1)?.heading, 'Tesis');
});
