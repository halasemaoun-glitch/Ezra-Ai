import React from 'react';
import { Alert, Linking, TouchableOpacity, View } from 'react-native';
import { EzraFontText as Text } from './EzraFont';

const apps = [
  { title: 'Gmail', subtitle: 'فتح البريد الوارد في حساب Google', url: 'https://mail.google.com/mail/u/0/#inbox', icon: '✉', color: '#F28B82', tint: '#3A2224' },
  { title: 'Google Calendar', subtitle: 'فتح تقويم Google ومواعيدك', url: 'https://calendar.google.com/calendar/u/0/r', icon: '▦', color: '#8AB4F8', tint: '#1D2D48' },
  { title: 'Google Drive', subtitle: 'فتح ملفاتك ومستنداتك على Drive', url: 'https://drive.google.com/drive/my-drive', icon: '◈', color: '#F9C66B', tint: '#3B301A' },
];
export default function GoogleAppsHub() {
  const open = async (url: string) => {
    try { await Linking.openURL(url); }
    catch { Alert.alert('تعذّر فتح الخدمة', 'تأكدي من اتصال الإنترنت أو افتحي الخدمة من المتصفح.'); }
  };
  return (
    <View style={{ gap: 13, paddingBottom: 24 }}>
      <View style={styles.hero}>
        <Text style={styles.heroTitle}>خدمات Google</Text>
        <Text style={styles.muted}>افتحي خدماتك مباشرة. كما يستطيع EZRA قراءة تقاويم الجهاز وإضافة المواعيد بعد إذنك إذا كان حساب Google متزامناً مع الهاتف.</Text>
      </View>
      {apps.map(app => (
        <TouchableOpacity key={app.title} onPress={() => open(app.url)} style={[styles.card,{borderColor:app.color+'77'}]}>
          <View style={[styles.icon,{backgroundColor:app.tint}]}><Text style={{color:app.color,fontSize:25,fontWeight:'900'}}>{app.icon}</Text></View>
          <View style={{flex:1,gap:5}}>
            <Text style={styles.title}>{app.title}</Text>
            <Text style={styles.muted}>{app.subtitle}</Text>
          </View>
          <Text style={[styles.arrow,{color:app.color}]}>↗</Text>
        </TouchableOpacity>
      ))}
      <View style={styles.note}>
        <Text style={styles.noteTitle}>حول الربط المباشر</Text>
        <Text style={styles.muted}>هذه اختصارات تفتح خدمات Google في التطبيق أو المتصفح. قراءة رسائل Gmail وإدارة ملفات Drive مباشرة داخل EZRA تحتاج إعداد OAuth وموافقة Google؛ لم نفعّل وصولاً إلى بيانات حسابك أو نخزن كلمات مرورك.</Text>
      </View>
    </View>
  );
}
const styles = {
  hero:{padding:16,borderRadius:18,backgroundColor:'#141923',borderWidth:1,borderColor:'#53627A',gap:8},
  heroTitle:{color:'#FFFFFF',fontSize:19,fontWeight:'900' as const,textAlign:'right' as const},
  muted:{color:'#9AA3B3',fontSize:11,lineHeight:18,textAlign:'right' as const},
  card:{minHeight:82,padding:14,borderRadius:17,backgroundColor:'#17171D',borderWidth:1,flexDirection:'row-reverse' as const,alignItems:'center' as const,gap:12},
  icon:{width:48,height:48,borderRadius:15,alignItems:'center' as const,justifyContent:'center' as const},
  title:{color:'#FFFFFF',fontSize:14,fontWeight:'900' as const,textAlign:'right' as const},
  arrow:{fontSize:20,fontWeight:'900' as const},
  note:{padding:14,borderRadius:15,backgroundColor:'#211B13',borderWidth:1,borderColor:'#8B6A35',gap:7},
  noteTitle:{color:'#E8CB8C',fontSize:12,fontWeight:'900' as const,textAlign:'right' as const},
};
