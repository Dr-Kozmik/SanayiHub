'use client';
import {useState} from 'react';
import {api,message,useApi} from '@/lib/api';
import {Button,ErrorBox} from './ui';

const base = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
type Props={purpose:'LISTING'|'SHIPMENT'|'CLAIM';targetId:string;readOnly?:boolean};
export function PrivateFiles({purpose,targetId,readOnly=false}:Props) {
 const path='/documents?purpose='+purpose+'&targetId='+encodeURIComponent(targetId);
 const files=useApi<{id:string;filename:string;size:number}[]>(path);
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 async function upload(file:File){
   setBusy(true);setError('');
   try{
     if(file.size>3145728)throw Error('Dosya 3 MB sınırını aşıyor.');
     const body=new FormData(); body.append('file',file);
     const result=await fetch(base+path,{method:'POST',body,credentials:'include'});
     if(!result.ok)throw Error((await result.json()).message||'Dosya yüklenemedi.');
     files.reload();
   }catch(e){setError(message(e));}finally{setBusy(false);}
 }
 async function remove(id:string){
   try{await api('/documents/'+id,{method:'DELETE'});files.reload();}catch(e){setError(message(e));}
 }
 return <section className="my-4 space-y-3 rounded-2xl border border-dashed border-slate-300 bg-white p-4 text-sm">
   <h3 className="font-semibold">{purpose==='CLAIM'?'Yetki belgeleri':purpose==='LISTING'?'Özel fotoğraf, teknik belge ve sertifikalar':'Teslimat belgeleri'}</h3>
   {(error||files.error)&&<ErrorBox error={error||files.error?.message||''}/>}
   {files.data?.map(f=><div key={f.id} className="flex flex-wrap items-center justify-between gap-2">
   <a className="break-all text-primary underline" href={base+'/documents/'+f.id}>{f.filename} ({Math.ceil(f.size/1024)} KB)</a>
   {!readOnly&&<Button variant="danger" onClick={()=>remove(f.id)}>Sil</Button>}</div>)}
   {files.data?.length===0&&<p className="text-muted">Henüz belge yok.</p>}
   {!readOnly&&<label className="block text-muted">PDF, JPG veya PNG · En çok 3 MB
     <input type="file" disabled={busy} accept=".pdf,.jpg,.jpeg,.png" className="mt-2 block w-full min-w-0 rounded-xl bg-slate-50 p-3 file:mr-2 file:rounded-lg file:bg-blue-100 file:px-3 file:py-2 file:text-ink" onChange={e=>{const file=e.target.files?.[0];if(file)void upload(file);e.target.value='';}}/>
   </label>}
 </section>;
}
