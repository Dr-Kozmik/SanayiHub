import { z } from 'zod';
export const querySchema = z.strictObject({
  zoneId: z.uuid(),
  text: z.string().trim().min(1).max(500),
  conversationId: z.uuid().optional(),
  expectedRevision: z.number().int().nonnegative().optional(),
  allowExternalAI: z.boolean().default(false),
});
export type Query = z.infer<typeof querySchema>;
export const action = z.enum([
  'OPEN_COMPANY',
  'OPEN_LISTING',
  'SHOW_MATCHES',
  'FOCUS_MAP',
  'SHOW_ENERGY_CHART',
  'SHOW_SHIPMENTS',
  'PREPARE_DRAFT',
]);
export const card = z.object({
  type: z.enum(['company', 'listing', 'match', 'energy', 'map', 'draft', 'fact', 'document']),
  title: z.string().max(500),
  detail: z.string().max(2000),
  source: z.string().max(500),
  id: z.uuid().optional(),
  companyId: z.uuid().optional(),
  listingId: z.uuid().optional(),
  origin: z.string().optional(),
  action: action.optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  metrics: z.array(z.object({label:z.string().max(100),value:z.number().finite().nullable(),unit:z.string().max(24)})).max(8).optional(),
  daily: z
    .array(z.object({ date: z.string(), kwh: z.number().nullable() }))
    .max(31)
    .optional(),
});
export type Card = z.infer<typeof card>;
export const missing = 'Bu bilgi mevcut verilerimizde bulunmuyor';
export const responseSchema = z
  .object({
    conversationId: z.uuid(),
    revision: z.number().int().positive(),
    providerState: z.enum(['local','disabled','deterministic','fallback','gemini']),
    status: z.enum(['ok', 'missing_data', 'unsupported', 'draft']),
    message: z.string(),
    summary: z.string(),
    provider: z.enum(['rules', 'gemini']),
    intent: z.string(),
    sources: z.string().array(),
    missingFields: z.string().array(),
    authorizedEntityIds: z.uuid().array(),
    entities: z.array(z.object({ id: z.uuid(), name: z.string() })),
    cards: card.array().max(20),
    actions: action.array(),
    suggestions: z.string().array(),
  })
  .passthrough();
