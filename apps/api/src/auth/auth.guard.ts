import { ForbiddenException, Injectable, UnauthorizedException, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC, type AuthedRequest } from './actor.js';
import { AuthService } from './auth.service.js';

export const allowedOrigins = () => (process.env.CORS_ORIGINS ?? 'http://localhost:3000').split(',').map((x) => x.trim());

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly auth: AuthService) {}
  async canActivate(ctx: ExecutionContext) {
    const request = ctx.switchToHttp().getRequest<AuthedRequest>();
    // Çerez tabanlı oturumda CSRF: tarayıcı kaynaklı yazmalar yalnız izinli origin'den.
    const origin = request.headers.origin;
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method) && origin && !allowedOrigins().includes(origin))
      throw new ForbiddenException('İzin verilmeyen kaynak');
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()])) return true;
    const actor = await this.auth.resolve(readToken(request));
    if (!actor) throw new UnauthorizedException('Oturum açmanız gerekiyor');
    const resource = request.path.split('/')[3]?.toLowerCase();
    if (actor.publicDemo && !['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
      if (!['listings','matches','offers','threads','notifications','capacity','shipments','energy','assistant','companies','flows','admin'].includes(resource ?? ''))
        throw new ForbiddenException('Ortak test hesabının güvenlik ve ekip ayarları değiştirilemez.');
      await this.auth.limitDemoWrites(actor.userId, request.ip ?? '');
    }
    if (!actor.isCompanyAdmin && actor.specialty) {
      if ((resource==='shipments' && actor.specialty!=='LOGISTICS') ||
          (resource==='energy' && actor.specialty!=='ENERGY') ||
          ((resource==='offers' || resource==='threads' || (resource==='listings' && request.method!=='GET')) && actor.specialty!=='PROCUREMENT'))
        throw new ForbiddenException('Görev kapsamınız dışında.');
    }
    request.actor = actor;
    return true;
  }
}

export const COOKIE = 'simbiyoz_session';
export function readToken(request: AuthedRequest): string | null {
  const bearer = request.headers.authorization?.match(/^Bearer ([\w-]+)$/)?.[1];
  return bearer ?? request.headers.cookie?.match(new RegExp(`(?:^|; )${COOKIE}=([\\w-]+)`))?.[1] ?? null;
}
