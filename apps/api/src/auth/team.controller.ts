import { randomUUID } from 'node:crypto';
import { ConflictException, Controller, Delete, ForbiddenException, Get, NotFoundException, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBody, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { CurrentActor, requireCompanyAdmin, requireZoneManager, type Actor } from './actor.js';
import { audit } from '../common/audit.js';
import { apiSchema, text, uuid, ZBody, ZQuery } from '../common/http.js';
import { DbService } from '../db.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { consume, issue } from './security.js';

const application=z.strictObject({companyId:uuid,reason:text(1500)});
const search=z.strictObject({q:text(120)});
const zone=z.strictObject({zoneId:uuid});
const review=z.strictObject({state:z.enum(['APPROVED','REJECTED']),decision:text(500)});
const permission=z.enum(['ADMIN','MEMBER','PROCUREMENT','LOGISTICS','ENERGY']);
const invite=z.strictObject({email:z.string().trim().toLowerCase().pipe(z.email()),access:permission});
const change=z.strictObject({access:permission.or(z.literal('REMOVE'))});
const accept=z.strictObject({code:text(100)});
const role=(access:z.output<typeof permission>)=>({
  role:access==='ADMIN'?'COMPANY_ADMIN' as const:'COMPANY_MEMBER' as const,
  specialty:access==='MEMBER'||access==='ADMIN'?null:access,
});

async function unassigned(tx:Prisma.TransactionClient,userId:string){
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId}::uuid FOR UPDATE`;
  if(await tx.membership.findFirst({where:{userId,companyId:{not:null}}})) throw new ConflictException('Zaten bir firma üyeliği var.');
}
@ApiTags('team')
@Controller()
export class TeamController {
 constructor(private db:DbService){}
 private async admin<T>(a:Actor,fn:(tx:Prisma.TransactionClient,companyId:string)=>Promise<T>){
   const companyId=requireCompanyAdmin(a);
   return this.db.$transaction(async tx=>{
     await tx.$queryRaw`SELECT id FROM "Company" WHERE id = ${companyId}::uuid FOR UPDATE`;
     if(!await tx.membership.findFirst({where:{companyId,userId:a.userId,role:'COMPANY_ADMIN'}})) throw new ForbiddenException();
     return fn(tx,companyId);
   });
 }
 @Get('claims/search')
 search(@ZQuery(search) b:z.output<typeof search>){
   return this.db.company.findMany({where:{name:{contains:b.q,mode:'insensitive'},origin:'RESEARCH',visibility:'PUBLIC',status:'ACTIVE',memberships:{none:{}}},take:30,select:{id:true,name:true,zone:{select:{name:true}}},orderBy:{name:'asc'}});
 }
 @Get('claims')
 mine(@CurrentActor() a:Actor){
   return this.db.ownershipClaim.findMany({where:{userId:a.userId},include:{company:{select:{name:true}}},orderBy:{createdAt:'desc'}});
 }
 @Post('claims') @ApiBody(apiSchema(application))
 apply(@CurrentActor() a:Actor,@ZBody(application) b:z.output<typeof application>){
   return this.db.$transaction(async tx=>{
     await unassigned(tx,a.userId);
     const company=await tx.company.findFirst({where:{id:b.companyId,origin:'RESEARCH',visibility:'PUBLIC',status:'ACTIVE',memberships:{none:{}}}});
     if(!company)throw new NotFoundException();
     if(await tx.ownershipClaim.findFirst({where:{userId:a.userId,state:'PENDING'}}))throw new ConflictException('İncelemede bir talebiniz var.');
     const row=await tx.ownershipClaim.create({data:{...b,userId:a.userId}});
     await audit(tx,a,'claim.create',row.id,company.zoneId);
     return row;
   });
 }
 @Delete('claims/:id')
 withdraw(@CurrentActor() a:Actor,@Param('id',ParseUUIDPipe) id:string){
   return this.db.$transaction(async tx=>{
     if(!(await tx.ownershipClaim.updateMany({where:{id,state:'PENDING',userId:a.userId},data:{state:'WITHDRAWN'}})).count)throw new NotFoundException();
     await audit(tx,a,'claim.withdraw',id);
     return {ok:true};
   });
 }
 @Get('admin/claims')
 claims(@CurrentActor() a:Actor,@ZQuery(zone) b:z.output<typeof zone>){
   requireZoneManager(a,b.zoneId);
   return this.db.ownershipClaim.findMany({where:{company:{zoneId:b.zoneId},state:'PENDING'},include:{company:{select:{name:true}},applicant:{select:{name:true,email:true,verifiedAt:true}}},orderBy:{createdAt:'asc'}});
 }
 @Post('admin/claims/:id') @ApiBody(apiSchema(review))
 review(@CurrentActor() a:Actor,@Param('id',ParseUUIDPipe) id:string,@ZBody(review) b:z.output<typeof review>){
   return this.db.$transaction(async tx=>{
     const row=await tx.ownershipClaim.findUnique({where:{id},include:{company:true}});
     if(!row)throw new NotFoundException();
     const {companyId,userId,company}=row;
     requireZoneManager(a,company.zoneId);
     if(userId===a.userId)throw new ForbiddenException('Kendi başvurunuzu değerlendiremezsiniz.');
     await tx.$queryRaw`SELECT id FROM "Company" WHERE id = ${companyId}::uuid FOR UPDATE`;
     if(!(await tx.ownershipClaim.updateMany({where:{id,state:'PENDING'},data:{...b,reviewedBy:a.userId}})).count)throw new ConflictException('Başvuru kapanmış.');
     if(b.state==='APPROVED'){
       await unassigned(tx,userId);
       if(!await tx.privateDocument.findFirst({where:{purpose:'CLAIM',targetId:id},select:{id:true}}))throw new ConflictException('Önce yetki belgesini inceleyin.');
       if(!await tx.company.findFirst({where:{id:companyId,zoneId:company.zoneId,status:'ACTIVE',origin:'RESEARCH',memberships:{none:{}}}}))throw new ConflictException();
       await tx.membership.create({data:{companyId,userId,role:'COMPANY_ADMIN',accessScope:randomUUID()}});
       await tx.ownershipClaim.updateMany({where:{companyId,state:'PENDING'},data:{state:'REJECTED',decision:'Diğer başvuru onaylandı.',reviewedBy:a.userId}});
       await tx.notification.create({data:{companyId,text:'Firma yetki talebiniz onaylandı.',link:'/ayarlar'}});
     }
     await audit(tx,a,'claim.'+b.state,id,company.zoneId);
     return {ok:true};
   });
 }
 @Get('team')
 team(@CurrentActor() a:Actor){
   return this.admin(a,async(tx,companyId)=>({
     members:await tx.membership.findMany({where:{companyId},select:{id:true,role:true,specialty:true,user:{select:{name:true,email:true}}}}),
     invites:await tx.accountTicket.findMany({where:{companyId,action:'INVITE'},select:{id:true,email:true,access:true,expiresAt:true}}),
   }));
 }
 @Post('team/invites') @ApiBody(apiSchema(invite))
 invite(@CurrentActor() a:Actor,@ZBody(invite) b:z.output<typeof invite>){
   return this.admin(a,async(tx,companyId)=>{
     if(await tx.membership.findFirst({where:{companyId,user:{email:b.email}}}))throw new ConflictException('Zaten üye.');
     const ticket=await issue(tx,'INVITE',b.email,companyId,b.access);
     await audit(tx,a,'invite.send',ticket.id);
     return ticket;
   });
 }
 @Delete('team/invites/:id')
 cancel(@CurrentActor() a:Actor,@Param('id',ParseUUIDPipe) id:string){
   return this.admin(a,async(tx,companyId)=>{
     if(!(await tx.accountTicket.deleteMany({where:{companyId,id,action:'INVITE'}})).count)throw new NotFoundException();
     await audit(tx,a,'invite.cancel',id);
     return {ok:true};
   });
 }
 @Post('team/accept') @ApiBody(apiSchema(accept))
 accept(@CurrentActor() a:Actor,@ZBody(accept) b:z.output<typeof accept>){
   return this.db.$transaction(async tx=>{
     const {companyId,access}=await consume(tx,'INVITE',b.code,a.email);
     if(!companyId)throw new ForbiddenException();
     await unassigned(tx,a.userId);
     const row=await tx.membership.create({data:{userId:a.userId,companyId,accessScope:randomUUID(),...role(permission.parse(access))}});
     await tx.user.update({where:{id:a.userId},data:{verifiedAt:new Date()}});
     await tx.ownershipClaim.updateMany({where:{userId:a.userId,state:'PENDING'},data:{state:'WITHDRAWN'}});
     await audit(tx,{...a,companyId},'invite.accept',row.id);
     return {ok:true};
   });
 }
 @Post('team/members/:id') @ApiBody(apiSchema(change))
 member(@CurrentActor() a:Actor,@Param('id',ParseUUIDPipe) id:string,@ZBody(change) b:z.output<typeof change>){
   return this.admin(a,async(tx,companyId)=>{
     const member=await tx.membership.findFirst({where:{id,companyId},include:{user:{select:{email:true}}}});
     if(!member)throw new NotFoundException();
     if(b.access!=='REMOVE'){
       const next=role(b.access);
       if(member.role===next.role && member.specialty===next.specialty) return {ok:true};
     }
     if(member.role==='COMPANY_ADMIN' && b.access!=='ADMIN' && await tx.membership.count({where:{companyId,role:'COMPANY_ADMIN'}})<2)
       throw new ConflictException('Son yönetici kaldırılamaz.');
     if(b.access==='REMOVE')await tx.membership.delete({where:{id}});
     else await tx.membership.update({where:{id},data:{...role(b.access),accessScope:randomUUID()}});
     await tx.accountTicket.deleteMany({where:{companyId,email:member.user.email,action:'INVITE'}});
     await tx.session.deleteMany({where:{userId:member.userId}});
     await audit(tx,a,'team.'+b.access,id);
     return {ok:true};
   });
 }
}
