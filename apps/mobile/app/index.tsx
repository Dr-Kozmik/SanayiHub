import { View, Text, Pressable } from 'react-native';
import I from '@expo/vector-icons/Ionicons';
import { Page, S, B, go, primary, ink, ice, muted, type Icon } from '../src/ui';
import { useSession } from '../src/session';
import { ModuleGrid, prompts } from '../src/modules';
import { Load } from '../src/load';
import { z } from 'zod';
const count = z.object({ total: z.number() });
const alerts = z.object({ unread: z.number() });
export default function Home() {
  const { demo, me, zone, choose, transcriptRef } = useSession();
  const ask = (question: string) => { transcriptRef.current = question; go('chat'); };
  return (
    <Page title="" tabs demo={demo}>
      <View style={S.row}>
        <View style={{flex:1,gap:5}}>
          <Text style={S.sub}>Çalışma alanın</Text>
          <Text style={S.hero}>Merhaba, {me.name.split(' ')[0]}</Text>
          <Pressable onPress={choose} accessibilityRole="button" style={S.row}>
            <I name="location-outline" color={primary} size={17}/><Text style={[S.sub,{flexShrink:1}]}>{zone.name}</Text><I name="chevron-down" color={muted} size={15}/>
          </Pressable>
        </View>
        <B compact icon="person-circle-outline" label="Profil" on={() => go('profile')}/>
      </View>
      <View style={[S.card,{backgroundColor:ink,borderColor:ink,padding:20,gap:14}]}>
        <View style={S.row}><View style={{backgroundColor:ice,padding:10,borderRadius:14}}><I name="sparkles" color={primary} size={24}/></View><Text style={{color:'white',fontWeight:'700',fontSize:17}}>SİM Asistan</Text></View>
        <Text style={{color:'white',fontSize:25,fontWeight:'700',lineHeight:31}}>Bugün neyi çözmek istersin?</Text>
        <Text style={{color:'#D9F0E5',lineHeight:20}}>Kaynak bul, firmaları keşfet veya bölgenin verilerini incele.</Text>
        <View style={[S.row,{backgroundColor:'white',borderRadius:16,padding:4}]}>
          <Pressable accessibilityRole="button" onPress={() => go('chat')} style={{flex:1,padding:12}}><Text style={S.sub}>SİM'e bir şey sor...</Text></Pressable>
          <B primary compact icon="mic-outline" label="Sesli asistan" on={() => go('voice')}/>
        </View>
      </View>
      <Text style={S.h}>Hızlı sorular</Text>
      {prompts.map(p => <Pressable accessibilityRole="button" key={p.text} onPress={() => ask(p.text)} style={[S.card,S.row]}><I name={p.icon} size={21} color={primary}/><Text style={{flex:1,color:ink,fontWeight:'600'}}>{p.text}</Text><I name="chevron-forward" size={17} color={muted}/></Pressable>)}
      <Text style={S.h}>Bölge özeti</Text>
      <View style={S.row}>
        {([[ '/companies?zoneId='+zone.id+'&pageSize=1', 'Firmalar','business-outline','directory'],['/listings?zoneId='+zone.id+'&pageSize=1','Açık kaynaklar','cube-outline','market']] as [string,string,Icon,string][]).map(([path,label,icon,route]) => <Pressable key={path} style={[S.card,{flex:1}]} onPress={()=>go(route)} accessibilityRole="button"><I name={icon} size={23} color={primary}/><Load path={path} schema={count}>{d=><Text style={S.hero}>{d.total.toLocaleString('tr-TR')}</Text>}</Load><Text style={S.sub}>{label}</Text></Pressable>)}
      </View>
      <B label="Bölge haritası" icon="map-outline" on={() => go('location')}/>
      <Text style={S.h}>Modüller</Text>
      <ModuleGrid/>
      <Load path="/notifications" schema={alerts}>{d => d.unread > 0 ? <B icon="notifications-outline" label={d.unread+' okunmamış bildirim'} on={()=>go('alerts')}/> : null}</Load>
    </Page>
  );
}
