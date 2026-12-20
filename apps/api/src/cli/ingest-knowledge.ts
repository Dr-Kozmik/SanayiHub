import './env.js';
import { DbService } from '../db.service.js';
import { IngestionService } from '../assistant/rag/ingestion.service.js';
const db = new DbService();
try {
  await new IngestionService(db).ingest();
} finally {
  await db.$disconnect();
}
