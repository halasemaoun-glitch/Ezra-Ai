import React, { useState } from 'react';
import { Alert, Linking, TouchableOpacity, View } from 'react-native';
import { EzraFontText as Text, EzraFontTextInput as EzraInput } from './EzraFont';

export default function WebSearchHub() {
  const [query,setQuery]=useState('');
  const search=async()=>{
    if(query.trim().length<2){Alert.alert('بحث الإنترنت','اكتبي عبارة بحث أولاً.');return;}
    const url='https://www.google.com/search?q='+encodeURIComponent(query.trim());
    try{await Linking.openURL(url);}catch{Alert.alert('تعذّر فتح البحث','تحققي من اتصال الإنترنت أو المتصفح.');}
  };
  return (
    <View style={{gap:14,paddingBottom:24}}>
      <View style={styles.hero}>
        <Text style={styles.eyebrow}>EZRA · WEB DISCOVERY</Text>
        <Text style={styles.heroTitle}>ابحثي في الإنترنت</Text>
        <Text style={styles.muted}>اكتبي سؤالك لفتح نتائج Google المباشرة، مع روابط المواقع والمصادر الأصلية.</Text>
        <EzraInput value={query} onChangeText={setQuery} placeholder="ما الذي تريدين البحث عنه؟" placeholderTextColor="#8C8792" returnKeyType="search" onSubmitEditing={search} style={styles.input}/>
        <TouchableOpacity onPress={search} style={styles.button}><Text style={styles.buttonText}>⌕  عرض نتائج البحث</Text></TouchableOpacity>
      </View>
      <View style={styles.note}>
        <Text style={styles.noteTitle}>شفافية مهمة</Text>
        <Text style={styles.muted}>هذه النسخة تفتح نتائج البحث الخارجية مباشرة ولا تدّعي أنها استخرجت المصادر أو تحققت منها داخل إجابة EZRA. البحث المدمج داخل المحادثة مع إظهار الاستشهادات يحتاج مزود بحث أو تفعيل بحث مؤرض في نموذج Gemini، وسنضيفه بعد التأكد من توفره دون تكلفة إضافية.</Text>
      </View>
    </View>
  );
}
const styles={
 hero:{padding:17,borderRadius:19,backgroundColor:'#211C16',borderWidth:1,borderColor:'#B38A4E',gap:10},
 eyebrow:{color:'#D4B27A',fontSize:9,letterSpacing:1.4,textAlign:'right' as const},
 heroTitle:{color:'#FFFFFF',fontSize:20,fontWeight:'900' as const,textAlign:'right' as const},
 muted:{color:'#A5A3AD',fontSize:11,lineHeight:19,textAlign:'right' as const},
 input:{minHeight:48,borderRadius:13,borderWidth:1,borderColor:'#66523A',backgroundColor:'#100F0E',color:'#FFFFFF',paddingHorizontal:13,textAlign:'right' as const},
 button:{minHeight:46,borderRadius:13,backgroundColor:'#D6AD68',alignItems:'center' as const,justifyContent:'center' as const},
 buttonText:{color:'#1B1308',fontSize:12,fontWeight:'900' as const},
 note:{padding:14,borderRadius:15,backgroundColor:'#17171D',borderWidth:1,borderColor:'#45404B',gap:7},
 noteTitle:{color:'#E4C58F',fontSize:12,fontWeight:'900' as const,textAlign:'right' as const},
};
