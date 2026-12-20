import { createHash } from 'node:crypto';
import { BadRequestException, Controller, Delete, ForbiddenException, Get, NotFoundException, Param, ParseUUIDPipe, Post, ServiceUnavailableException, StreamableFile, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { CurrentActor, requireCompany, requireZoneManager, type Actor } from './actor.js';
import { audit } from '../common/audit.js';
import { uuid, ZQuery } from '../common/http.js';
import { DbService } from '../db.service.js';

const target=z.strictObject({purpose:z.enum(['CLAIM','LISTING','SHIPMENT']),targetId:uuid});
type Target=z.output<typeof target>;
const fields={id:true,filename:true,mime:true,size:true,checksum:true,createdAt:true};
const max=3*1024*1024;
type Upload={buffer:Buffer;originalname:string;mimetype:string};
function validate(file?:Upload){
 if(!file?.buffer.length || file.buffer.length>max) throw new BadRequestException('Dosya boş veya 3 MB sınırını aşıyor.');
 const {buffer,originalname,mimetype}=file;
 const filename=Buffer.from(originalname,'latin1').toString('utf8');
 if(!/^[\p{L}\p{N} _()-]{1,120}\.(pdf|png|jpe?g)$/iu.test(filename)) throw new BadRequestException('Dosya adında yalnızca harf, rakam, boşluk, tire ve parantez kullanın.');
 const hex=buffer.subarray(0,8).toString('hex');
 const valid=(mimetype==='image/png' && /\.png$/i.test(filename) && hex==='89504e470d0a1a0a' && buffer.subarray(-8).toString('hex')==='49454e44ae426082')
 || (mimetype==='image/jpeg' && /\.jpe?g$/i.test(filename) && hex.startsWith('ffd8ff') && buffer.subarray(-2).toString('hex')==='ffd9')
 || (mimetype==='application/pdf' && /\.pdf$/i.test(filename) && hex.startsWith('255044462d') && /%%EOF\s*$/.test(buffer.subarray(-50).toString()) && !/\/(JS|JavaScript|OpenAction|Launch|EmbeddedFile|RichMedia)\b/i.test(buffer.toString('latin1')));
 if(!valid)throw new BadRequestException('İçerik ile dosya türü uyumsuz veya desteklenmiyor.');
 return {filename,mime:mimetype,size:buffer.length,checksum:createHash('sha256').update(buffer).digest('hex'),content:new Uint8Array(buffer)};
}

@ApiTags('documents')
@Controller('documents')
export class DocumentsController {
 constructor(private db:DbService){}
 private async scope(a:Actor,{purpose,targetId:id}:Target,write=false){
   if(purpose==='CLAIM'){
     const claim=await this.db.ownershipClaim.findUnique({where:{id},include:{company:{select:{zoneId:true}}}});
     if(!claim)throw new NotFoundException();
     if(write && (claim.userId!==a.userId||claim.state!=='PENDING'))throw new ForbiddenException();
     if(claim.userId!==a.userId) requireZoneManager(a,claim.company.zoneId);
     return claim.companyId;
   }
   const companyId=requireCompany(a);
   const allowed=purpose==='LISTING'
     ? await this.db.listing.findFirst({where:{id,companyId},select:{id:true}})
     : await this.db.shipment.findFirst({where:{id,agreement:{offer:{OR:[{sellerId:companyId},{buyerId:companyId}]}}},select:{id:true}});
   if(!allowed)throw new NotFoundException();
   if(write && a.specialty && a.specialty!==(purpose==='LISTING'?'PROCUREMENT':'LOGISTICS'))throw new ForbiddenException();
   return companyId;
 }
 @Get()
 async files(@CurrentActor() a:Actor,@ZQuery(target) q:Target){
   const companyId=await this.scope(a,q);
   return this.db.privateDocument.findMany({where:{...q,companyId},select:fields});
 }
 @Post() @UseInterceptors(FileInterceptor('file',{limits:{fileSize:max,files:1,fields:0,parts:2}}))
 @ApiConsumes('multipart/form-data') @ApiBody({schema:{type:'object',properties:{file:{type:'string',format:'binary'}}}})
 async upload(@CurrentActor() a:Actor,@ZQuery(target) q:Target,@UploadedFile() file?:Upload){
   if(process.env.NODE_ENV==='production')throw new ServiceUnavailableException('Özel nesne deposu ve zararlı yazılım taraması gerekli.');
   const companyId=await this.scope(a,q,true);
   const data=validate(file);
   return this.db.$transaction(async tx=>{
     if(q.purpose==='CLAIM'){
       await tx.$queryRaw`SELECT id FROM "OwnershipClaim" WHERE id=${q.targetId}::uuid FOR UPDATE`;
       if(!await tx.ownershipClaim.findFirst({where:{id:q.targetId,state:'PENDING'}}))throw new ForbiddenException();
     }
     if(await tx.privateDocument.count({where:{...q,companyId}})>=10) throw new BadRequestException('En fazla 10 belge yüklenebilir.');
     const row=await tx.privateDocument.create({data:{...data,...q,ownerId:a.userId,companyId},select:fields});
     await audit(tx,a,'document.upload',row.id);
     return row;
   });
 }
 @Get(':id')
 async download(@CurrentActor() a:Actor,@Param('id',ParseUUIDPipe) id:string){
   const row=await this.db.privateDocument.findUnique({where:{id},select:{purpose:true,targetId:true,companyId:true,filename:true}});
   if(!row || await this.scope(a,row)!==row.companyId) throw new NotFoundException();
   const {content}=await this.db.privateDocument.findUniqueOrThrow({where:{id},select:{content:true}});
   await audit(this.db,a,'document.download',id);
   return new StreamableFile(content,{type:'application/octet-stream',disposition:"attachment; filename*=UTF-8''"+encodeURIComponent(row.filename)});
 }
 @Delete(':id')
 async remove(@CurrentActor() a:Actor,@Param('id',ParseUUIDPipe) id:string){
   const row=await this.db.privateDocument.findUnique({where:{id},select:{purpose:true,targetId:true,companyId:true,ownerId:true}});
   if(!row || await this.scope(a,row,true)!==row.companyId || (row.ownerId!==a.userId&&!a.isCompanyAdmin))throw new NotFoundException();
   return this.db.$transaction(async tx=>{
     if(row.purpose==='CLAIM'){
       await tx.$queryRaw`SELECT id FROM "OwnershipClaim" WHERE id=${row.targetId}::uuid FOR UPDATE`;
       if(!await tx.ownershipClaim.findFirst({where:{id:row.targetId,state:'PENDING'}}))throw new ForbiddenException();
     }
     await tx.privateDocument.deleteMany({where:{id}});
     await audit(tx,a,'document.remove',id);
     return {ok:true};
   });
 }
}
