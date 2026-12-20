import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, unlink, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { startTestApp, type Client } from './testing.js';
import type { AccountAction } from './generated/prisma/client.js';

let t: Awaited<ReturnType<typeof startTestApp>>;
let dir:string;
const password='synthetic-12345';
const email=()=>randomUUID()+'@example.test';
before(async()=>{
  dir=await mkdtemp(join(tmpdir(),'account-'));
  process.env.ACCOUNT_DEV_MAIL_DIR=dir;
  t=await startTestApp();
});
after(async()=>{await t.app.close();await rmdir(dir);});
async function mail(email:string,action:AccountAction){
 const row=await t.db.accountTicket.findFirstOrThrow({where:{email,action}});
 const path=join(dir,row.id+'.json');
 const {token}=JSON.parse(await readFile(path,'utf8'));
 await unlink(path);
 assert.notEqual(row.tokenHash,token);
 return token as string;
}
async function login(email:string){
 const res=await t.anonymous('POST','/auth/mobile/login',{email,password});
 assert.equal(res.status,200);
 const headers={authorization:'Bearer '+res.body.token};
 const client:Client=(m,p,b)=>t.anonymous(m,p,b,headers);
 return {client,headers};
}
async function joinUser(){
 const address=email();
 assert.equal((await t.anonymous('POST','/auth/join',{name:'Tester',email:address,password})).status,201);
 const session=await login(address);
 const me=(await session.client('GET','/auth/me')).body;
 return {...session,email:address,me};
}
test('Bölge, belge ve onay yarışları korunur, araştırma firması yerinde kalır',async()=>{
 const zone=await t.db.industrialZone.create({data:{slug:randomUUID(),name:'Claim test'}});
 const company=await t.db.company.create({data:{zoneId:zone.id,origin:'RESEARCH',name:randomUUID(),status:'ACTIVE'}});
 const owner=await joinUser();
 const reviewer=await joinUser();
 await t.db.membership.create({data:{userId:reviewer.me.userId,role:'ZONE_MANAGER',zoneId:zone.id}});
 const {body:{id}}=await owner.client('POST','/claims',{companyId:company.id,reason:'Yetki testi'});
 assert.ok(id);
 const path='/admin/claims/'+id;
 const approve={state:'APPROVED',decision:'İncelendi'};
 assert.equal((await owner.client('POST',path,approve)).status,403);
 assert.equal((await reviewer.client('POST',path,approve)).status,409);
 const upload=async(data:string)=>{
   const form=new FormData();
   form.append('file',new Blob([data],{type:'application/pdf'}),'kanit.pdf');
   return fetch(await t.app.getUrl()+'/api/v1/documents?purpose=CLAIM&targetId='+id,{method:'POST',body:form,headers:owner.headers});
 };
 assert.equal((await upload('wrong content')).status,400);
 const file=await upload('%PDF-1.5\nmock\n%%EOF');
 assert.equal(file.status,201);
 const {id:documentId}=await file.json() as {id:string};
 const other=await t.demo('firma');
 assert.equal((await other('GET','/documents/'+documentId)).status,403);
 assert.equal((await fetch(await t.app.getUrl()+'/api/v1/documents/'+documentId,{headers:reviewer.headers})).status,200);
 const requests=await Promise.all([1,2].map(()=>reviewer.client('POST',path,approve)));
 assert.deepEqual(requests.map(x=>x.status).sort(),[201,409]);
 const me=(await owner.client('GET','/auth/me')).body;
 assert.equal(me.company.id,company.id);
 assert.equal(me.company.origin,'RESEARCH');
 assert.equal(me.isCompanyAdmin,true);
 assert.equal((await owner.client('DELETE','/documents/'+documentId)).status,403);
 assert.equal(await t.db.auditLog.count({where:{entityId:id,action:'claim.APPROVED'}}),1);
});
test('Tek kullanımlık davet, rol, son yönetici ve üye erişim iptali',async()=>{
 const manager=await t.demo('firma');
 const other=await t.demo('alici');
 const worker=await joinUser();
 const invite={email:worker.email,access:'LOGISTICS'};
 await manager('POST','/team/invites',invite);
 const previous=await mail(worker.email,'INVITE');
 await manager('POST','/team/invites',invite);
 const code=await mail(worker.email,'INVITE');
 assert.equal((await worker.client('POST','/team/accept',{code:previous})).status,401);
 assert.equal((await other('POST','/team/accept',{code})).status,401);
 assert.equal((await worker.client('POST','/team/accept',{code})).status,201);
 assert.equal((await worker.client('POST','/team/accept',{code})).status,401);
 assert.equal((await worker.client('GET','/team')).status,403);
 assert.equal((await worker.client('GET','/offers')).status,403);
 const {members}= (await manager('GET','/team')).body;
 const member=members.find((m:{user:{email:string}})=>m.user.email===worker.email);
 const admin=members.find((m:{role:string})=>m.role==='COMPANY_ADMIN');
 const path='/team/members/'+member.id;
 assert.equal((await other('POST',path,{access:'REMOVE'})).status,404);
 assert.equal((await manager('POST','/team/members/'+admin.id,{access:'REMOVE'})).status,409);
 assert.equal((await manager('POST',path,{access:'REMOVE'})).status,201);
 assert.equal((await worker.client('GET','/auth/me')).status,401);
});
test('Doğrulama, oturum iptali, parola kurtarma ve tek kullanım',async()=>{
 const owner=await joinUser();
 await owner.client('POST','/account/verify/request',{});
 const code=await mail(owner.email,'VERIFY');
 assert.equal((await owner.client('POST','/account/verify',{code})).status,201);
 assert.equal((await owner.client('POST','/account/verify',{code})).status,401);
 const session=await login(owner.email);
 const {sessions}=(await owner.client('GET','/account')).body;
 assert.equal(sessions.length,3);
 const current=(await session.client('GET','/account')).body.sessions.find((s:{current:boolean})=>s.current);
 await owner.client('DELETE','/account/sessions/'+current.id);
 assert.equal((await session.client('GET','/account')).status,401);
 await t.anonymous('POST','/account/forgot',{email:owner.email});
 const reset={code:await mail(owner.email,'RESET'),password:'new-synthetic-password'};
 assert.equal((await t.anonymous('POST','/account/reset',reset)).status,201);
 assert.equal((await t.anonymous('POST','/account/reset',reset)).status,401);
 assert.equal((await owner.client('GET','/account')).status,401);
});
test('İki adımlı web ve mobil giriş kodları ile kurtarma tek kullanımlıktır',async()=>{
 const owner=await joinUser();
 const credentials={email:owner.email,password};
 assert.equal((await owner.client('POST','/account/mfa',{current:password})).status,409);
 await owner.client('POST','/account/verify/request',{});
 await owner.client('POST','/account/verify',{code:await mail(owner.email,'VERIFY')});
 const enrollment=await owner.client('POST','/account/mfa',{current:password});
 assert.equal(enrollment.status,201);
 const recovery=enrollment.body.recovery;
 assert.equal((await t.anonymous('POST','/auth/login',credentials)).status,401);
 const code=await mail(owner.email,'MFA');
 const loggedIn=await t.anonymous('POST','/auth/login',{...credentials,code});
 assert.equal(loggedIn.status,200);
 assert.deepEqual(loggedIn.body,{ok:true});
 assert.equal((await t.anonymous('POST','/auth/mobile/login',{...credentials,code})).status,401);
 assert.equal((await t.anonymous('POST','/auth/mobile/login',{...credentials,code:recovery})).status,200);
 assert.equal((await t.anonymous('POST','/auth/mobile/login',{...credentials,code:recovery})).status,401);
});
