import { projection } from './embedding.js';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Injectable } from '@nestjs/common';
import { DbService } from '../../db.service.js';
const hash = (s: string) => createHash('sha256').update(s).digest('hex');
// No paths or URLs from model/user input. Adding a source requires repository review.
const approved = [{ source: 'docs/guide/simbiyoz.md', version: '1', public: true }];
export function chunks(text: string) {
  let heading = 'Giriş';
  const result: { heading: string; content: string }[] = [];
  for (const block of text.split(/(?=^#{1,6} +)/m)) {
    const lines = block.trim().split('\n');
    if (lines[0]?.startsWith('#')) heading = lines.shift()!.replace(/^#+\s*/, '');
    let content = '';
    for (const word of lines.join(' ').match(/\S{1,1600}/gu) ?? []) {
      if (content.length + 1 + word.length > 1600 && content) {
        result.push({ heading, content });
        content = '';
      }
      content = (content + ' ' + word).trim();
    }
    if (content) result.push({ heading, content });
  }
  return result;
}
@Injectable()
export class IngestionService {
  constructor(private db: DbService) {}
  async ingest() {
    const encoder = projection();
    for (const doc of approved) {
      const parts = chunks(await readFile(new URL('../../../../../' + doc.source, import.meta.url), 'utf8'));
      if (!parts.length) throw Error('Boş doküman');
      const rows = parts.map((p, i) => ({
        ...doc,
        ...p,
        embedding: encoder?.vector(p.heading + ' ' + p.content) ?? [],
        embeddingModel: encoder?.model ?? null,
        embeddingDimensions: encoder?.dimensions ?? null,
        id: hash(doc.source + ':' + i),
        contentHash: hash(p.content),
      }));
      await this.db.$transaction([
        this.db.knowledgeChunk.updateMany({ where: { source: doc.source }, data: { public: false, zoneId: null } }),
        ...rows.map((row) => this.db.knowledgeChunk.upsert({ where: { id: row.id }, create: row, update: { ...row, zoneId: null } })),
      ]);
    }
  }
}
