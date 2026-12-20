import { projection } from './embedding.js';
import { Injectable } from '@nestjs/common';
import { DbService } from '../../db.service.js';
import { managesZone, type Actor } from '../../auth/actor.js';
@Injectable()
export class RetrievalService {
  constructor(private db: DbService) {}
  async search(actor: Actor, zoneId: string, text: string) {
    const scope = actor.companyZoneId === zoneId || managesZone(actor, zoneId) ? zoneId : null;
    const words = text
      .toLocaleLowerCase('tr')
      .match(/[\p{L}\p{N}]{3,}/gu)
      ?.slice(0, 12)
      .join(' OR ');
    if (!words) return [];
    const encoder = projection();
    const vector = encoder?.vector(text);
    if (encoder && vector?.length) {
      const extension = await this.db.$queryRaw<
        { installed: boolean }[]
      >`SELECT EXISTS(SELECT 1 FROM pg_extension WHERE extname='vector') AS installed`;
      if (extension[0]?.installed) {
        // Optional pgvector rerank only within the authorized full-text shortlist.
        const ranked = await this.db.$queryRaw<
          { source: string; heading: string; content: string; version: string; contentHash: string }[]
        >`
 WITH candidates AS (
 SELECT *,ts_rank(to_tsvector('turkish',heading || ' ' || content),q) AS rank
 FROM "KnowledgeChunk",websearch_to_tsquery('turkish',${words}) q
 WHERE ((public AND "zoneId" IS NULL) OR "zoneId"=${scope}::uuid)
 AND to_tsvector('turkish',heading || ' ' || content) @@ q
 ORDER BY rank DESC,id LIMIT 25)
 SELECT source,heading,content,version,"contentHash" FROM candidates
 ORDER BY CASE WHEN "embeddingModel"=${encoder.model} AND "embeddingDimensions"=${encoder.dimensions}
 AND cardinality(embedding)=${encoder.dimensions} THEN embedding::vector <=> ${JSON.stringify(vector)}::vector END ASC NULLS LAST,rank DESC,id LIMIT 5`;
        return ranked;
      }
    }
    return this.db.$queryRaw<{ source: string; heading: string; content: string; version: string; contentHash: string }[]>`
 SELECT source,heading,content,version,"contentHash" FROM "KnowledgeChunk",
 websearch_to_tsquery('turkish',${words}) q
 WHERE ((public AND "zoneId" IS NULL) OR "zoneId"=${scope}::uuid)
 AND to_tsvector('turkish',heading || ' ' || content) @@ q
 ORDER BY ts_rank(to_tsvector('turkish',heading || ' ' || content),q) DESC,id LIMIT 5`;
  }
}
