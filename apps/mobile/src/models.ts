import { z } from 'zod';
import { ref } from './api';
export const firm = ref.extend({
  sector: z.string().nullish(),
  status: z.string(),
  origin: z.string(),
  activityType: z.string().nullish(),
});
export const units = [
  'kg',
  't',
  'g',
  'L',
  'm3',
  'adet',
  'm',
  'm2',
  'kWh',
] as const;
export const draft = z.strictObject({
  materialId: z.string().min(1),
  title: z.string().trim().min(1).max(160),
  kind: z.enum(['SUPPLY', 'NEED']),
  quantity: z
    .string()
    .trim()
    .transform((v) => v.replace(',', '.'))
    .pipe(
      z
        .string()
        .regex(/^\d{1,12}(\.\d{1,3})?$/)
        .refine((v) => Number(v) > 0),
    ),
  unit: z.enum(units),
  publish: z.literal(false),
});
export const side = z.object({
  id: z.string(),
  title: z.string(),
  material: ref,
  company: ref,
  quantity: z.string(),
  unit: z.string(),
  grade: z.string().nullish(),
  acceptedGrades: z.string().array().optional(),
  origin: z.string(),
});
export const listing = side.extend({
  kind: z.enum(['NEED', 'SUPPLY']),
  status: z.string(),
  description: z.string().nullish(),
  legalClass: z.string().optional(),
});
