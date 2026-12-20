import { BadRequestException, Body, Query, type PipeTransform } from '@nestjs/common';
import { z } from 'zod';

/** Tüm gövde ve sorgu girdileri bilinmeyen alanları reddeden zod şemalarından geçer. */
export class ZodPipe<T extends z.ZodType> implements PipeTransform<unknown, z.output<T>> {
  constructor(private readonly schema: T) {}
  transform(value: unknown): z.output<T> {
    const result = this.schema.safeParse(value ?? {});
    if (result.success) return result.data;
    throw new BadRequestException({
      message: 'Geçersiz girdi',
      errors: result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
    });
  }
}
export const ZBody = (schema: z.ZodType) => Body(new ZodPipe(schema));
export const ZQuery = (schema: z.ZodType) => Query(new ZodPipe(schema));

/** OpenAPI gövde şeması; sözleşme doğrulama şemasından üretilir. */
export function apiSchema(schema: z.ZodType) {
  const json = z.toJSONSchema(schema, { target: 'openapi-3.0', io: 'input', unrepresentable: 'any' });
  return { schema: json as Record<string, unknown> };
}

export const pageShape = {
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
};
export const uuid = z.uuid('Geçersiz kimlik');
export const text = (max: number) => z.string().trim().min(1, 'Zorunlu alan').max(max);
export const quantity = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim().replace(',', '.'))
  .pipe(z.string().regex(/^\d{1,12}(\.\d{1,3})?$/, 'Geçerli bir miktar girin').refine((v) => Number(v) > 0, 'Sıfırdan büyük olmalı'));
export const dateOnly = z.iso.date('YYYY-AA-GG biçiminde tarih girin').transform((v) => new Date(`${v}T00:00:00Z`));
