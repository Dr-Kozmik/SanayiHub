import { createParamDecorator, ForbiddenException, SetMetadata, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { Prisma } from '../generated/prisma/client.js';

export interface Actor {
  userId: string;
  name: string;
  email: string;
  isPlatformAdmin: boolean;
  publicDemo?: boolean;
  companyId: string | null;
  companyZoneId: string | null;
  accessScope?: string | null;
  specialty?: 'PROCUREMENT'|'LOGISTICS'|'ENERGY'|null;
  isCompanyAdmin: boolean;
  managedZoneIds: string[];
}
export type AuthedRequest = Request & { actor?: Actor };

export const IS_PUBLIC = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC, true);
export const CurrentActor = createParamDecorator((_: unknown, ctx: ExecutionContext) => {
  const actor = ctx.switchToHttp().getRequest<AuthedRequest>().actor;
  if (!actor) throw new ForbiddenException();
  return actor;
});

export function requireCompany(actor: Actor): string {
  if (!actor.companyId) throw new ForbiddenException('Bu işlem için firma üyeliği gerekir');
  return actor.companyId;
}
export function requireCompanyAdmin(actor: Actor): string {
  const id = requireCompany(actor);
  if (!actor.isCompanyAdmin) throw new ForbiddenException('Bu işlem için firma yöneticisi olmalısınız');
  return id;
}
export const managesZone = (actor: Actor, zoneId: string) => actor.isPlatformAdmin || actor.managedZoneIds.includes(zoneId);
export function requireZoneManager(actor: Actor, zoneId: string) {
  if (!managesZone(actor, zoneId)) throw new ForbiddenException('Bölge yöneticisi yetkisi gerekir');
}

/** Aktörün görebileceği firmalar: her okuma sorgusu bu filtreden geçer. */
export function visibleCompanies(actor: Actor): Prisma.CompanyWhereInput {
  if (actor.publicDemo) return { origin: 'DEMO', zoneId: { in: [...actor.managedZoneIds, ...(actor.companyZoneId ? [actor.companyZoneId] : [])] } };
  if (actor.isPlatformAdmin) return {};
  return {
    OR: [
      { status: 'ACTIVE', visibility: 'PUBLIC' },
      ...(actor.companyZoneId ? [{ status: 'ACTIVE' as const, visibility: 'ZONE' as const, zoneId: actor.companyZoneId }] : []),
      ...(actor.companyId ? [{ id: actor.companyId }] : []),
      { zoneId: { in: actor.managedZoneIds } },
    ],
  };
}
