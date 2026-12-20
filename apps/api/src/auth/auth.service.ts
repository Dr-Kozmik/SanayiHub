import { consume, demoAllowed, demoUsersWhere, issue, limit } from './security.js';
import { ConflictException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { DbService } from '../db.service.js';
import type { Actor } from './actor.js';
import { hashPassword, hashToken, newToken, verifyPassword } from './password.js';

export const SESSION_MS = 12 * 60 * 60 * 1000;
@Injectable()
export class AuthService {
  constructor(private readonly db: DbService) {}

  async login(email: string, password: string, ip: string, code?:string) {
    await limit(this.db,'login',email,ip,12);
    const user = await this.db.user.findUnique({ where: { email } });
    // Kullanıcı yoksa da hash hesaplanır; yanıt süresi e-posta varlığını sızdırmaz.
    const valid = await verifyPassword(password, user?.passwordHash ?? 'AAAA.AAAA');
    if (!user || !valid) throw new UnauthorizedException('E-posta veya parola hatalı');
    if (user.mfaEnabled) {
      if (!code) {
        await this.db.$transaction(tx=>issue(tx,'MFA',email));
        throw new UnauthorizedException({code:'MFA_REQUIRED',message:'E-posta koduyla tekrar giriş yapın.'});
      }
      await this.db.$transaction(tx=>consume(tx,code.startsWith('R-')?'RECOVERY':'MFA',code,email));
    }
    return this.createSession(user.id,user.passwordHash,user.mfaEnabled);
  }

  async join(input:{name:string;email:string;password:string}) {
    const passwordHash=await hashPassword(input.password);
    const created=await this.db.user.createMany({data:{name:input.name,email:input.email,passwordHash},skipDuplicates:true});
    if(!created.count) throw new ConflictException('Bu e-posta zaten kayıtlı');
    const user=await this.db.user.findUniqueOrThrow({where:{email:input.email}});
    return this.createSession(user.id,passwordHash);
  }

  /** Parolasız demo oturumu; yalnız DEMO_LOGIN_ENABLED=true iken ve yalnız isDemo hesaplar için. */
  async demoLogin(email: string) {
    if (!demoAllowed()) throw new NotFoundException();
    const user = await this.db.user.findFirst({ where: { email, ...demoUsersWhere() } });
    if (!user) throw new NotFoundException('Demo hesabı bulunamadı');
    return this.createSession(user.id);
  }

  async register(input: { name: string; email: string; password: string; companyName: string; sector?: string; zoneId: string }) {
    if (!(await this.db.industrialZone.findUnique({ where: { id: input.zoneId } }))) throw new NotFoundException('Bölge bulunamadı');
    if (await this.db.company.findFirst({where:{zoneId:input.zoneId,name:{equals:input.companyName,mode:'insensitive'},origin:'RESEARCH'}}))
      throw new ConflictException('Firma kayıtlı. Mevcut firma hesabı açıp yetki talep edin.');
    if (await this.db.user.findUnique({ where: { email: input.email } })) throw new ConflictException('Bu e-posta zaten kayıtlı');
    const passwordHash = await hashPassword(input.password);
    const user = await this.db.user.create({
      data: {
        name: input.name, email: input.email, passwordHash,
        memberships: {
          create: {
            role: 'COMPANY_ADMIN',
            company: { create: { name: input.companyName, sector: input.sector ?? null, zoneId: input.zoneId, origin: 'USER', status: 'PENDING' } },
          },
        },
      },
    });
    return this.createSession(user.id,passwordHash);
  }

  private async createSession(userId: string,passwordHash?:string,mfaEnabled=false) {
    const token = newToken();
    await this.db.session.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } });
    await this.db.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId}::uuid FOR UPDATE`;
      if(passwordHash && !await tx.user.findFirst({where:{id:userId,passwordHash,mfaEnabled}})) throw new UnauthorizedException();
      await tx.session.create({ data: { tokenHash: hashToken(token), userId, expiresAt: new Date(Date.now() + SESSION_MS) } });
    });
    return token;
  }
  async logout(token: string | null) {
    if (token) await this.db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }

  async limitDemoWrites(userId: string, ip: string) {
    await limit(this.db, 'public-demo-write', userId, ip, 80);
  }

  /** Üyelikler her istekte yeniden okunur; yetki iptali hemen etkili olur. */
  async resolve(token: string | null): Promise<Actor | null> {
    if (!token) return null;
    const session = await this.db.session.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: { include: { memberships: { include: { company: { select: { zoneId: true } } } } } } },
    });
    if (!session || session.expiresAt < new Date()) return null;
    const { user } = session;
    const publicDemo = user.isDemo && process.env.NODE_ENV === 'production';
    if (publicDemo && (!demoAllowed() || !await this.db.user.count({ where: { id: user.id, ...demoUsersWhere() } }))) return null;
    const member = user.memberships.find((m) => m.companyId);
    return {
      userId: user.id, name: user.name, email: user.email, isPlatformAdmin: user.isPlatformAdmin,
      publicDemo,
      accessScope:member?.accessScope,
      specialty:member?.specialty,
      companyId: member?.companyId ?? null,
      companyZoneId: member?.company?.zoneId ?? null,
      isCompanyAdmin: member?.role === 'COMPANY_ADMIN',
      managedZoneIds: user.memberships.flatMap((m) => (m.role === 'ZONE_MANAGER' && m.zoneId ? [m.zoneId] : [])),
    };
  }
}
