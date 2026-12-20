import { demoAllowed, demoUsersWhere, limit } from './security.js';
import { Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ApiBody, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { z } from 'zod';
import { apiSchema, text, uuid, ZBody } from '../common/http.js';
import { DbService } from '../db.service.js';
import { CurrentActor, Public, type Actor, type AuthedRequest } from './actor.js';
import { COOKIE, readToken } from './auth.guard.js';
import { AuthService, SESSION_MS } from './auth.service.js';

const email = z.string().trim().toLowerCase().pipe(z.email('Geçerli bir e-posta girin'));
const loginSchema = z.strictObject({ email, code:text(100).optional(),password: z.string().min(1).max(200) });
const demoSchema = z.strictObject({ email });
const registerSchema = z.strictObject({
  name: text(100), email, password: z.string().min(10, 'En az 10 karakter').max(200),
  companyName: text(200), sector: text(100).optional(), zoneId: uuid,
});

const joinSchema=registerSchema.pick({name:true,email:true,password:true});
@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService, private readonly db: DbService) {}

  @Public() @Post('login') @HttpCode(200) @ApiBody(apiSchema(loginSchema))
  async login(@ZBody(loginSchema) body: z.output<typeof loginSchema>, @Req() req: AuthedRequest, @Res({ passthrough: true }) res: Response) {
    this.setCookie(res, await this.auth.login(body.email, body.password, req.ip ?? '',body.code));
    return { ok: true };
  }
  @Public() @Post('mobile/login') @HttpCode(200) @ApiBody(apiSchema(loginSchema))
  async mobileLogin(@ZBody(loginSchema) body:z.output<typeof loginSchema>, @Req() req:AuthedRequest,@Res({passthrough:true}) res:Response){
    res.setHeader('Cache-Control','no-store');
    const token=await this.auth.login(body.email,body.password,req.ip??'',body.code);
    return {token,expiresAt:new Date(Date.now()+SESSION_MS)};
  }
  @Public() @Post('demo') @HttpCode(200) @ApiBody(apiSchema(demoSchema))
  async demo(@ZBody(demoSchema) body: z.output<typeof demoSchema>, @Res({ passthrough: true }) res: Response, @Req() req: AuthedRequest) {
    if (process.env.NODE_ENV === 'production' && demoAllowed()) await limit(this.db, 'public-demo-login', body.email, req.ip ?? '', 40);
    this.setCookie(res, await this.auth.demoLogin(body.email));
    return { ok: true };
  }
  @Public() @Post('join') @ApiBody(apiSchema(joinSchema))
  async join(@ZBody(joinSchema) body:z.output<typeof joinSchema>,@Req() req:AuthedRequest,@Res({passthrough:true}) res:Response){
    await limit(this.db,'join',body.email,req.ip??'');
    this.setCookie(res,await this.auth.join(body));
    return {ok:true};
  }
  @Public() @Post('register') @ApiBody(apiSchema(registerSchema))
  async register(@ZBody(registerSchema) body: z.output<typeof registerSchema>, @Res({ passthrough: true }) res: Response) {
    this.setCookie(res, await this.auth.register(body));
    return { ok: true };
  }
  @Public() @Post('logout') @HttpCode(200)
  async logout(@Req() req: AuthedRequest, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(readToken(req));
    res.clearCookie(COOKIE, { path: '/' });
    return { ok: true };
  }
  /** Giriş ekranı için herkese açık bilgi: bölgeler ve (yalnız açıksa) demo hesapları. */
  @Public() @Get('options')
  async options() {
    const zones = await this.db.industrialZone.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } });
    const demo = demoAllowed();
    const users = demo ? await this.db.user.findMany({ where: demoUsersWhere(), select: { email: true, name: true }, orderBy: { createdAt: 'asc' } }) : [];
    return { zones, demoUsers: users };
  }
  @Get('me')
  async me(@CurrentActor() actor: Actor) {
    const company = actor.companyId
      ? await this.db.company.findUnique({ where: { id: actor.companyId }, select: { id: true, name: true, status: true, zoneId: true, origin: true } })
      : null;
    const profile = { ...actor, company };
    delete profile.accessScope;
    return profile;
  }
  private setCookie(res: Response, token: string) {
    res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: SESSION_MS, path: '/' });
  }
}
