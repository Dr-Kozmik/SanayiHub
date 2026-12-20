import { z } from 'zod';
import { ref } from './api';
export const offer = z.object({
  id: z.string(),
  listing: z.object({ title: z.string() }),
  seller: ref,
  buyer: ref,
  quantity: z.string(),
  unit: z.string(),
  status: z.string(),
  myTurn: z.boolean(),
  unitPriceMinor: z.number().int(),
  currency: z.string(),
});
export const message = z.object({
  id: z.string(),
  companyId: z.string(),
  body: z.string(),
});
export const thread = offer.extend({ messages: message.array() });
export const offers = offer.array();
export const alerts = z.object({
  unread: z.number(),
  items: z.array(
    z.object({
      id: z.string(),
      text: z.string(),
      readAt: z.string().nullable(),
    }),
  ),
});
export const energy = z.object({
  totalKwh: z.number().nullable(),
  daily: z.object({ date: z.string(), kwh: z.number().nullable() }).array(),
});
export const shipments = z.array(
  z.object({
    id: z.string(),
    from: ref.nullish(),
    to: ref.nullish(),
    loadKg: z.string(),
    status: z.string(),
    distanceM: z.number().nullable(),
  }),
);
export const impact = z.object({
  deliveredKg: z.number(),
  avoidedKgCo2e: z.number().nullable(),
  withoutFactor: z.number(),
});
