import { z } from 'zod';
import { draft } from './models';
export const simCard = z.object({
  type: z.enum([
    'company',
    'listing',
    'match',
    'map',
    'fact',
    'document',
    'draft',
    'energy',
  ]),
  title: z.string(),
  detail: z.string(),
  source: z.string(),
  origin: z.string().optional(),
  companyId: z.uuid().optional(),
  listingId: z.uuid().optional(),
  action: z
    .enum([
      'OPEN_COMPANY',
      'OPEN_LISTING',
      'SHOW_MATCHES',
      'FOCUS_MAP',
      'SHOW_ENERGY_CHART',
      'SHOW_SHIPMENTS',
      'PREPARE_DRAFT',
    ])
    .optional(),
  metrics: z.array(z.object({ label: z.string(), value: z.number().nullable(), unit: z.string() })).optional(),
  daily: z
    .array(z.object({ date: z.string(), kwh: z.number().nullable() }))
    .max(31)
    .optional(),
});
export const draftSeed = draft.omit({ publish: true }).strip();
export type Seed = z.output<typeof draftSeed>;
export const answer = z.object({
  conversationId: z.uuid().optional(),
  revision: z.number().int().optional(),
  providerState: z.string().optional(),
  status: z.string().optional(),
  suggestions: z.string().array().optional(),
  intent: z.string(),
  summary: z.string(),
  provider: z.string(),
  cards: simCard.array().max(20).optional(),
  missingFields: z.string().array().optional(),
  draft: draftSeed.nullish(),
  candidates: z
    .object({
      companyId: z.string().optional(),
      companyName: z.string(),
      listingId: z.string(),
      quantity: z.string(),
      unit: z.string(),
      origin: z.string(),
      status: z.string(),
      score: z.number(),
      distanceM: z.number().nullable(),
      checks: z.array(
        z.object({ label: z.string(), detail: z.string(), status: z.string() }),
      ),
    })
    .array()
    .optional(),
});
