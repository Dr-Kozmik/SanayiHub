import { z } from 'zod';
import { createHash } from 'node:crypto';
/** Optional offline lexical projection. No remote embedding client or model downloads. */
export function projection(env: NodeJS.ProcessEnv = process.env) {
  if (!env.RAG_EMBEDDING_MODEL) return null;
  const model = z.literal('local-token-hash-v1').parse(env.RAG_EMBEDDING_MODEL);
  const dimensions = z.coerce.number().int().min(64).max(2048).parse(env.RAG_EMBEDDING_DIMENSIONS);
  return {
    model,
    dimensions,
    vector: (text: string) => {
      const values = new Array<number>(dimensions).fill(0);
      for (const token of text.toLocaleLowerCase('tr').match(/[\p{L}\p{N}]{3,}/gu) ?? []) {
        const h = createHash('sha256').update(token).digest();
        const idx = h.readUInt32LE(0) % dimensions;
        values[idx] = values[idx]! + (h[4]! & 1 ? 1 : -1);
      }
      return values.some(Boolean) ? values : [];
    },
  };
}
