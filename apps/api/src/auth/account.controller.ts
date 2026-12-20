import { ConflictException, Controller, Delete, ForbiddenException, Get, NotFoundException, Param, ParseUUIDPipe, Post, Req, UnauthorizedException } from '@nestjs/common';
import { ApiBody, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { CurrentActor, Public, type Actor, type AuthedRequest } from './actor.js';
import { audit } from '../common/audit.js';
import { apiSchema, text, ZBody } from '../common/http.js';
import { DbService } from '../db.service.js';
import { readToken } from './auth.guard.js';
import { hashPassword, hashToken, newToken, verifyPassword } from './password.js';
import { consume, issue, limit, mailbox } from './security.js';

const password=z.string().min(10).max(200);
const verify=z.strictObject({code:text(100)});
const change=z.strictObject({current:z.string().max(200),password});
const forgot=z.strictObject({email:z.string().trim().toLowerCase().pipe(z.email())});
const reset=verify.extend({password});
const mfa=change.pick({current:true});

@ApiTags('account')
@Controller('account')
export class AccountController {
 constructor(private db:DbService){}
 @Get()
 async account(@CurrentActor() a:Actor,@Req() req:AuthedRequest) {
   const {sessions,...user}=await this.db.user.findUniqueOrThrow({where:{id:a.userId},select:{verifiedAt:true,mfaEnabled:true,sessions:{where:{expiresAt:{gt:new Date()}},select:{id:true,createdAt:true,expiresAt:true,tokenHash:true}}}});
   const current=hashToken(readToken(req)??'');
   return {...user,sessions:sessions.map(({tokenHash,...s})=>({...s,current:tokenHash===current}))};
 }
 @Delete('sessions/:id')
 async revoke(@CurrentActor() a:Actor,@Param('id',ParseUUIDPipe) id:string) {
   return this.db.$transaction(async tx=>{
     if(!(await tx.session.deleteMany({where:{id,userId:a.userId}})).count)throw new NotFoundException();
     await audit(tx,a,'session.revoke',id);
     return {ok:true};
   });
 }
 @Post('verify/request')
 async request(@CurrentActor() a:Actor,@Req() req:AuthedRequest) {
   await limit(this.db,'verify',a.email,req.ip??'');
   await this.db.$transaction(tx=>issue(tx,'VERIFY',a.email));
   return {ok:true};
 }
 @Post('verify') @ApiBody(apiSchema(verify))
 async verify(@CurrentActor() a:Actor,@ZBody(verify) b:z.output<typeof verify>) {
   return this.db.$transaction(async tx=>{
     await consume(tx,'VERIFY',b.code,a.email);
     await tx.user.update({where:{id:a.userId},data:{verifiedAt:new Date()}});
     await audit(tx,a,'account.verified');
     return {ok:true};
   });
 }
 @Public() @Post('forgot') @ApiBody(apiSchema(forgot))
 async forgot(@ZBody(forgot) b:z.output<typeof forgot>,@Req() req:AuthedRequest){
   mailbox();
   await limit(this.db,'forgot',b.email,req.ip??'');
   if(await this.db.user.findFirst({where:{email:b.email,isDemo:false}})) await this.db.$transaction(tx=>issue(tx,'RESET',b.email));
   return {ok:true};
 }
 @Public() @Post('reset') @ApiBody(apiSchema(reset))
 async reset(@ZBody(reset) b:z.output<typeof reset>,@Req() req:AuthedRequest){
   await limit(this.db,'reset',req.ip??'',req.ip??'',20);
   return this.db.$transaction(async tx=>{
     const ticket=await consume(tx,'RESET',b.code);
     const passwordHash=await hashPassword(b.password);
     const {id}=await tx.user.update({where:{email:ticket.email},data:{passwordHash}});
     await tx.session.deleteMany({where:{userId:id}});
     await tx.accountTicket.deleteMany({where:{email:ticket.email,action:{in:['RESET','MFA']}}});
     await tx.auditLog.create({data:{userId:id,action:'account.reset'}});
     return {ok:true};
   });
 }
 private async reauth(a:Actor,current:string,req:AuthedRequest){
   await limit(this.db,'reauth',a.email,req.ip??'');
   const user=await this.db.user.findUniqueOrThrow({where:{id:a.userId}});
   if(user.isDemo)throw new ForbiddenException('Örnek hesap değiştirilemez.');
   if(!await verifyPassword(current,user.passwordHash))throw new UnauthorizedException('Mevcut parola hatalı.');
   return user;
 }
 @Post('password') @ApiBody(apiSchema(change))
 async password(@CurrentActor() a:Actor,@ZBody(change) b:z.output<typeof change>,@Req() req:AuthedRequest){
   const user=await this.reauth(a,b.current,req);
   const passwordHash=await hashPassword(b.password);
   return this.db.$transaction(async tx=>{
     if(!(await tx.user.updateMany({where:{id:a.userId,passwordHash:user.passwordHash},data:{passwordHash}})).count) throw new ConflictException();
     await tx.session.deleteMany({where:{userId:a.userId}});
     await tx.accountTicket.deleteMany({where:{email:a.email,action:{in:['RESET','MFA']}}});
     await audit(tx,a,'account.password');
     return {ok:true};
   });
 }
 @Post('mfa') @ApiBody(apiSchema(mfa))
 async mfa(@CurrentActor() a:Actor,@ZBody(mfa) b:z.output<typeof mfa>,@Req() req:AuthedRequest){
   mailbox();
   const user=await this.reauth(a,b.current,req);
   if(!user.verifiedAt || user.mfaEnabled) throw new ConflictException('Önce e-postanızı doğrulayın.');
   const recovery='R-'+newToken();
   return this.db.$transaction(async tx=>{
     if(!(await tx.user.updateMany({where:{id:a.userId,mfaEnabled:false,passwordHash:user.passwordHash},data:{mfaEnabled:true}})).count) throw new ConflictException();
     await tx.accountTicket.create({data:{action:'RECOVERY',email:a.email,tokenHash:hashToken(recovery),expiresAt:new Date(Date.now()+31536000000)}});
     await tx.session.deleteMany({where:{userId:a.userId,tokenHash:{not:hashToken(readToken(req)??'')}}});
     await audit(tx,a,'account.mfa');
     return {recovery};
   });
 }
}
