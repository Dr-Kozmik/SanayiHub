import { HttpException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { mkdir, writeFile } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import type { DbService } from '../db.service.js';
import type { AccountAction, Prisma } from '../generated/prisma/client.js';
import { hashToken, newToken } from './password.js';

export const demoAllowed = () => process.env.NODE_ENV !== 'production' && process.env.DEMO_LOGIN_ENABLED === 'true';

// Atomic window counters shared across API instances. Never persist plaintext addresses or IPs.
export async function limit(db: DbService, action: string, email: string, ip: string, maximum = 5) {
  const now = Date.now();
  const window = Math.floor(now / 900000);
  const expiresAt = new Date((window + 1) * 900000);
  await db.authLimit.deleteMany({ where: { expiresAt: { lte: new Date(now) } } });
  for (const [subject, max] of [['ip:'+ip, 120], ['email:'+email, maximum]] as const) {
    const key = hashToken([action, window, subject].join('|'));
    const counter = await db.authLimit.upsert({ where:{key}, create:{key,expiresAt,count:1}, update:{count:{increment:1}} });
    if (counter.count > max) throw new HttpException('Çok fazla deneme. 15 dakika sonra tekrar deneyin.',429);
  }
}

// Local test mailbox only. No plaintext token in HTTP responses, logs or database.
export function mailbox() {
  const dir = process.env.ACCOUNT_DEV_MAIL_DIR;
  if (process.env.NODE_ENV === 'production' || !dir || !isAbsolute(dir))
    throw new ServiceUnavailableException('Güvenli e-posta kanalı yapılandırılmadı.');
  return dir;
}
export async function issue(tx: Prisma.TransactionClient, action: AccountAction, email:string, companyId:string|null=null, access:string|null=null) {
  const dir = mailbox();
  const token = newToken();
  const key = { action, email, companyId };
  await tx.accountTicket.deleteMany({ where: { OR:[key,{expiresAt:{lte:new Date()}}] } });
  const expiresAt = new Date(Date.now() + (action === 'INVITE' ? 86400000 : action === 'MFA' ? 300000 : 900000));
  const ticket = await tx.accountTicket.create({data:{...key,tokenHash:hashToken(token),expiresAt,access}});
  await mkdir(dir,{recursive:true,mode:0o700});
  await writeFile(join(dir,ticket.id+'.json'), JSON.stringify({...key,token,expiresAt}), {mode:0o600,flag:'wx'});
  return {id:ticket.id,expiresAt};
}
export async function consume(tx:Prisma.TransactionClient, action:AccountAction, token:string, email?:string) {
  const ticket = await tx.accountTicket.findUnique({where:{tokenHash:hashToken(token)}});
  if (!ticket || ticket.action!==action || (email && ticket.email!==email) ||
      !(await tx.accountTicket.deleteMany({where:{id:ticket.id,expiresAt:{gt:new Date()}}})).count)
    throw new UnauthorizedException('Kod geçersiz veya süresi dolmuş.');
  return ticket;
}
