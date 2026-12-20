import { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import I from '@expo/vector-icons/Ionicons';
import { z } from 'zod';
import { ref } from './api';
import { listing } from './models';
import { impact } from './opsModels';
import { Load } from './load';
import { useSession } from './session';
import { B, S, go, primary, ink, ice, line, type Icon } from './ui';

const modules: [string,string,Icon][] = [
  ['directory','Firmalar','business-outline'],
  ['market','Kaynak pazarı','cube-outline'],
  ['needs','İhtiyaç ve talepler','clipboard-outline'],
  ['purchase','Ortak satın alma','cart-outline'],
  ['capacity','Makine ve kapasite','construct-outline'],
  ['operations','Operasyonlar','swap-horizontal-outline'],
  ['energy','Enerji yönetimi','flash-outline'],
  ['impact','Karbon ve etki','leaf-outline'],
  ['heatwater','Isı ve su simbiyozu','water-outline'],
];
export const prompts: {text:string;icon:Icon}[] = [
  {text:'Alüminyum için potansiyel alıcıları bul',icon:'search-outline'},
  {text:'Bölgedeki kaynak ilişkilerini göster',icon:'git-network-outline'},
  {text:'Enerji tüketimini analiz et',icon:'flash-outline'},
];
export function ModuleGrid() {
  return <View style={{flexDirection:'row',flexWrap:'wrap',gap:10,justifyContent:'space-between'}}>{modules.map(([path,label,icon])=><Pressable key={path} accessibilityRole="button" onPress={()=>go(path)} style={[S.card,{width:'48.5%',minHeight:105,justifyContent:'space-between',padding:13}]}><View style={{alignSelf:'flex-start',backgroundColor:ice,padding:9,borderRadius:12}}><I name={icon} color={primary} size={23}/></View><Text style={{color:ink,fontWeight:'700',fontSize:14}}>{label}</Text></Pressable>)}</View>;
}
export function DailyChart({days}:{days:{date:string;kwh:number|null}[]}) {
  const max=Math.max(1,...days.map(d=>d.kwh??0));
  const n=days.filter(d=>d.kwh!==null).length;
  return <View style={S.card}><Text style={S.h}>Günlük tüketim</Text>{n===0 ? <Text style={S.sub}>Ölçüm bulunamadı.</Text> : <>
    <View style={{height:122,flexDirection:'row',alignItems:'flex-end',gap:3,borderBottomWidth:1,borderColor:line}}>{days.map(d=><View key={d.date} accessibilityLabel={d.date+': '+(d.kwh===null?'ölçüm yok':d.kwh+' kWh')} style={{flex:1,justifyContent:'flex-end',height:'100%'}}><View style={{height:d.kwh===null?3:Math.max(2,110*d.kwh/max),backgroundColor:d.kwh===null?line:primary,borderTopLeftRadius:3,borderTopRightRadius:3}}/></View>)}</View>
    <View style={[S.row,{justifyContent:'space-between'}]}><Text style={S.sub}>{days[0]?.date}</Text><Text style={S.sub}>{days.at(-1)?.date}</Text></View>
    <Text style={S.sub}>{n}/{days.length} gün ölçümlü · Açık çizgi: ölçüm yok · kWh</Text>
  </>}</View>;
}
export function OperationsMenu() {
  return <>{[['offers','Teklifler ve mesajlar','chatbubbles-outline'],['logistics','Sevkiyatlar','bus-outline'],['alerts','Bildirimler','notifications-outline']] .map(([path,label,icon])=><B key={path} label={label!} icon={icon as Icon} on={()=>go(path!)}/>)}</>;
}
export function Impact() {
  return <Load path="/impact" schema={impact}>{d=><>
    <View style={[S.card,{backgroundColor:ink}]}><Text style={{color:ice}}>Teslim edilen kaynak</Text><Text style={[S.hero,{color:'white'}]}>{d.deliveredKg.toLocaleString('tr-TR')} kg</Text></View>
    <View style={S.card}><Text style={S.sub}>Tahmini önlenen emisyon</Text><Text style={S.hero}>{d.avoidedKgCo2e===null?'Veri yok':d.avoidedKgCo2e.toLocaleString('tr-TR')+' kg CO₂e'}</Text><Text style={S.sub}>Taşıma hariç · Faktörü eksik kayıt: {d.withoutFactor}</Text></View>
  </>}</Load>;
}
const needs = z.object({items:listing.extend({tradeType:z.string().optional(),reservedQuantity:z.string().optional()}).array(),total:z.number()});
export function Purchase() {
  const {zone,me}=useSession();
  const [page,setPage]=useState(1);
  return <><Text style={S.sub}>Aynı malzeme ve birim için farklı firmaların açık talepleri. Bağlayıcı ortak sipariş değildir.</Text>
    <Load path={'/listings?zoneId='+zone.id+'&kind=NEED&tradeType=SALE&pageSize=20&page='+page} schema={needs}>{d=>{
      const groups=new Map<string,typeof d.items>();
      for(const r of d.items){if(r.status!=='ACTIVE'||(r.tradeType && r.tradeType!=='SALE')) continue;const k=r.material.id+'|'+r.unit+'|'+r.origin;groups.set(k,[...(groups.get(k)??[]),r]);}
      const rows=[...groups.entries()].filter(([,g])=>new Set(g.map(r=>r.company.id)).size>1);
      return <><Text style={S.sub}>{d.total} görünür talep · {rows.length} grup (bu sayfa)</Text>
      {!rows.length && <Text style={S.sub}>Bu sayfada ortak ihtiyaç bulunamadı.</Text>}
      {rows.map(([key,g])=><View key={key} style={S.card}><Text style={S.h}>{g[0]!.material.name}</Text><Text style={S.sub}>{new Set(g.map(r=>r.company.id)).size} firma · {g[0]!.origin}</Text>{g.every(r=>r.reservedQuantity!==undefined) && <Text style={S.hero}>{g.reduce((s,r)=>s+Math.max(0,Number(r.quantity)-Number(r.reservedQuantity)),0).toLocaleString('tr-TR')} {g[0]!.unit}</Text>}{g.map(r=><B key={r.id} label={r.company.name+' · '+r.quantity+' '+r.unit} on={()=>go('listing',r.id)}/>)}</View>)}
      <View style={S.row}><B flex disabled={page===1} label="Önceki" on={()=>setPage(page-1)}/><B flex disabled={page*20>=d.total} label="Sonraki" on={()=>setPage(page+1)}/></View></>;
    }}</Load>{me.company && <B primary label="İhtiyaç taslağı oluştur" on={()=>go('draft','need')}/>}</>;
}
const capacities=z.array(z.object({id:z.string(),title:z.string(),kind:z.string(),description:z.string().nullish(),company:ref,origin:z.string(),hourlyPriceMinor:z.number().nullable(),opensAt:z.string(),closesAt:z.string(),isOwn:z.boolean(),reservations:z.array(z.object({id:z.string(),startAt:z.string(),endAt:z.string(),status:z.string()}))}));
const kinds:Record<string,string>={CNC:'CNC',LASER:'Lazer kesim',PAINT:'Boya',TEST:'Test',CRANE:'Vinç',STORAGE:'Depo',OTHER:'Diğer'};
function date(v:string){return new Date(v).toLocaleString('tr-TR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});}
export function Capacity() {
  const {zone,api,me,demo}=useSession();
  const [kind,select]=useState(''),[selected,pick]=useState(''),[start,setStart]=useState(''),[hours,setHours]=useState('1'),[busy,wait]=useState(false),[version,refresh]=useState(0);
  async function reserve(id:string){
    if(busy)return;
    const parsed=new Date(start);const h=Number(hours);
    if(!/T.*(?:Z|[+-]\d\d:\d\d)$/.test(start)||!Number.isFinite(parsed.getTime())||!Number.isInteger(h)||h<1||h>720){Alert.alert('Tarih ve süreyi kontrol edin','Saat dilimli ISO tarih ve 1–720 saat gereklidir.');return;}
    Alert.alert('Kapasite talebi gönderilsin mi?',date(parsed.toISOString())+' · '+h+' saat',[{text:'Vazgeç',style:'cancel'},{text:'Gönder',onPress:async()=>{if(busy)return;wait(true);try{await api('/capacity/'+id+'/reservations',z.object({id:z.string()}),{startAt:parsed.toISOString(),hours:h});pick('');refresh(v=>v+1);Alert.alert('Talep gönderildi','Firma onayı bekleniyor.');}catch(e){Alert.alert((e as Error).message);}finally{wait(false);}}}]);
  }
  return <><Text style={S.sub}>Açık makine ve hizmet kapasitesini keşfet.</Text><View style={[S.row,{flexWrap:'wrap'}]}>{['',...Object.keys(kinds)].map(k=><B key={k} label={kinds[k]??'Tümü'} primary={kind===k} on={()=>select(k)}/>)}</View>
  <Load key={version} path={'/capacity?zoneId='+zone.id} schema={capacities}>{rows=><>{!rows.some(r=>!kind||r.kind===kind)&&<Text style={S.sub}>Bu türde kayıt yok.</Text>}{rows.filter(r=>!kind||r.kind===kind).map(r=><View key={r.id} style={S.card}><View style={S.row}><View style={{backgroundColor:ice,padding:12,borderRadius:12}}><I name="construct-outline" color={primary} size={24}/></View><View style={{flex:1}}><Text style={S.h}>{r.title}</Text><Text style={S.sub}>{r.company.name} · {r.origin}</Text></View></View><Text>{kinds[r.kind]??r.kind} · {r.hourlyPriceMinor===null?'Teklif ile':(r.hourlyPriceMinor/100).toLocaleString('tr-TR')+' TL/saat'}</Text><Text style={S.sub}>{date(r.opensAt)} — {date(r.closesAt)}</Text>{r.description&&<Text>{r.description}</Text>}<Text style={S.sub}>{r.reservations.filter(x=>x.status==='APPROVED').length} onaylı zaman aralığı</Text>{r.reservations.map(x=><Text key={x.id} style={S.sub}>{date(x.startAt)} – {date(x.endAt)} · {x.status}</Text>)}<B label="Firma profili" on={()=>go('company',r.company.id)}/>{!r.isOwn&&me.company&&!demo&&<B primary label={selected===r.id?'Kapat':'Rezervasyon talebi'} on={()=>{pick(selected===r.id?'':r.id);setStart('');setHours('1');}}/>}{selected===r.id&&<><TextInput style={S.field} placeholder="2026-12-21T09:00:00+03:00" value={start} onChangeText={setStart}/><TextInput style={S.field} keyboardType="number-pad" placeholder="Saat" value={hours} onChangeText={setHours}/><B primary disabled={busy} label="Talebi incele" on={()=>reserve(r.id)}/></>}</View>)}</>}</Load></>;
}
const relation=z.object({id:z.string(),giver:ref,receiver:ref,material:ref,status:z.string(),origin:z.string().optional(),rationale:z.string().nullish(),toVerify:z.string().nullish(),sourceUrl:z.string().nullish()});
const relations=z.object({items:relation.array(),total:z.number()});
export function Relations({companyId='',heatWater=false}:{companyId?:string;heatWater?:boolean}) {
  const {zone}=useSession();const [term,setTerm]=useState('Atık Su'),[material,setMaterial]=useState(''),[page,setPage]=useState(1);
  const query='?zoneId='+zone.id+'&pageSize=20&page='+page+(companyId?'&companyId='+companyId:'')+(material?'&materialId='+material:'');
  return <><Text style={S.sub}>{heatWater?'Debi, sıcaklık, kalite ve transfer altyapısı saha verisiyle doğrulanmalıdır.':'Araştırma ilişkileri; gerçekleşmiş anlaşma veya aktif talep değildir.'}</Text>
  {heatWater&&<><View style={[S.row,{flexWrap:'wrap'}]}>{['Atık Su','Proses Suyu','Arıtılmış Su','Atık Isı','Proses Isısı','Sıcak Su','Buhar'].map(t=><B key={t} label={t} primary={term===t} on={()=>{setTerm(t);setMaterial('');setPage(1);}}/>)}</View><Load path={'/materials?search='+encodeURIComponent(term)} schema={ref.array()}>{rows=><View style={[S.row,{flexWrap:'wrap'}]}>{rows.map(r=><B key={r.id} label={r.name} primary={material===r.id} on={()=>{setMaterial(r.id);setPage(1);}}/>)}</View>}</Load></>}
  {(!heatWater||material) && <Load path={'/symbiosis/opportunities'+query} schema={relations}>{d=><><Text style={S.h}>{d.total} aday ilişki</Text>{d.items.map(r=><View style={S.card} key={r.id}><Text style={S.h}>{r.material.name}</Text><B label={r.giver.name} icon="business-outline" on={()=>go('company',r.giver.id)}/><I name="arrow-down" color={primary} size={22} style={{alignSelf:'center'}}/><B label={r.receiver.name} on={()=>go('company',r.receiver.id)}/><Text style={S.sub}>{r.origin??'Araştırma'} · {r.status}</Text>{r.rationale&&<Text>{r.rationale}</Text>}{r.toVerify&&<Text style={S.sub}>{r.toVerify}</Text>}{r.sourceUrl&&<Text selectable style={S.sub}>{r.sourceUrl}</Text>}</View>)}<View style={S.row}><B flex label="Önceki" disabled={page===1} on={()=>setPage(page-1)}/><B flex label="Sonraki" disabled={page*20>=d.total} on={()=>setPage(page+1)}/></View></>}</Load>}</>;
}
