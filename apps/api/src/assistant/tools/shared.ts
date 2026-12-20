import { z } from 'zod';
import type { Actor } from '../../auth/actor.js';
import type { Card } from '../response.schema.js';
import type { ToolRegistry } from '../tool-registry.js';
export type Scope = { actor: Actor; zoneId: string; services: ToolRegistry; text: string };
export const empty = z.strictObject({});
export const search = z.strictObject({ search: z.string().trim().min(1).max(100).optional() });
export const byId = z.strictObject({ id: z.uuid() });
export const period = z.strictObject({ days: z.number().int().min(1).max(31).optional() });
export function tool<S extends z.ZodObject>(
  name: string,
  schema: S,
  run: (s: Scope, args: z.output<S>) => Promise<Card[]>,
  description = name.replaceAll('_', ' '),
) {
  return { name, schema, description, execute: (s: Scope, args: unknown) => run(s, schema.parse(args)) };
}
export function companyCard(c: { id: string; name: string; origin: string; sector?: string | null }): Card {
  return {
    type: 'company',
    id: c.id,
    companyId: c.id,
    title: c.name,
    origin: c.origin,
    detail: c.sector ?? 'Sektör bilinmiyor',
    source: 'companies/' + c.id,
    action: 'OPEN_COMPANY',
  };
}
export function listingCard(l: {
  id: string;
  title: string;
  quantity: unknown;
  unit: string;
  origin: string;
  companyId: string;
}): Card {
  return {
    type: 'listing',
    id: l.id,
    listingId: l.id,
    companyId: l.companyId,
    title: l.title,
    detail: String(l.quantity) + ' ' + l.unit,
    origin: l.origin,
    source: 'listings/' + l.id,
    action: 'OPEN_LISTING',
  };
}
export async function company(s: Scope, id: string) {
  const c = await s.services.directory.company(s.actor, id);
  return c.zoneId === s.zoneId ? c : null;
}
export const fact = (title: string, detail: string, source: string, origin?: string): Card => ({
  type: 'fact',
  title,
  detail,
  source,
  origin,
});
