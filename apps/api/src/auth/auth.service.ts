import { ConflictException, HttpException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { DbService } from '../db.service.js';
import type { Actor } from './actor.js';
import { hashPassword, hashToken, newToken, verifyPassword } from './password.js';

export const SESSION_MS = 12 * 60 * 60 * 1000;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 8;

@Injectable()
export class AuthService {
  private readonly failures = new Map<string, { count: number; until: number }>();
  constructor(private readonly db: DbService) {}

  async login(email: string, password: string, ip: string) {
    const key = `${ip}|${email}`;
    const now = Date.now();
    const failed = this.failures.get(key);
    if (failed && failed.until > now && failed.count >= MAX_FAILURES)
      throw new HttpException('Çok fazla deneme yapıldı. 15 dakika sonra yeniden deneyin.', 429);
    const user = await this.db.user.findUnique({ where: { email } });
    // Kullanıcı yoksa da hash hesaplanır; yanıt süresi e-posta varlığını sızdırmaz.
    const valid = await verifyPassword(password, user?.passwordHash ?? 'AAAA.AAAA');
    if (!user || !valid) {
      if (this.failures.size > 5000) this.failures.clear();
      this.failures.set(key, { count: failed && failed.until > now ? failed.count + 1 : 1, until: now + WINDOW_MS });
      throw new UnauthorizedException('E-posta veya parola hatalı');
    }
    this.failures.delete(key);
    return this.createSession(user.id);
  }

  /** Parolasız demo oturumu; yalnız DEMO_LOGIN_ENABLED=true iken ve yalnız isDemo hesaplar için. */
  async demoLogin(email: string) {
    if (process.env.DEMO_LOGIN_ENABLED !== 'true') throw new NotFoundException();
    const user = await this.db.user.findFirst({ where: { email, isDemo: true } });
    if (!user) throw new NotFoundException('Demo hesabı bulunamadı');
    return this.createSession(user.id);
  }

  async register(input: { name: string; email: string; password: string; companyName: string; sector?: string; zoneId: string }) {
    if (!(await this.db.industrialZone.findUnique({ where: { id: input.zoneId } }))) throw new NotFoundException('Bölge bulunamadı');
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
    return this.createSession(user.id);
  }

  private async createSession(userId: string) {
    const token = newToken();
    await this.db.session.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } });
    await this.db.session.create({ data: { tokenHash: hashToken(token), userId, expiresAt: new Date(Date.now() + SESSION_MS) } });
    return token;
  }
  async logout(token: string | null) {
    if (token) await this.db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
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
    const member = user.memberships.find((m) => m.companyId);
    return {
      userId: user.id, name: user.name, email: user.email, isPlatformAdmin: user.isPlatformAdmin,
      companyId: member?.companyId ?? null,
      companyZoneId: member?.company?.zoneId ?? null,
      isCompanyAdmin: member?.role === 'COMPANY_ADMIN',
      managedZoneIds: user.memberships.flatMap((m) => (m.role === 'ZONE_MANAGER' && m.zoneId ? [m.zoneId] : [])),
    };
  }
}
