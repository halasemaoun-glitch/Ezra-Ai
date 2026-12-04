import React, { useState } from 'react';
import { Alert, ActivityIndicator, TouchableOpacity, View } from 'react-native';
import * as Calendar from 'expo-calendar';
import { EzraFontText as Text, EzraFontTextInput as EzraInput } from './EzraFont';

type EventItem = { id: string; title: string; startDate: Date; endDate: Date; calendarId: string };
export default function DeviceCalendarHub() {
  const [calendars, setCalendars] = useState<Calendar.Calendar[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [selected, setSelected] = useState('');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);

  const connect = async () => {
    setLoading(true);
    try {
      const permission = await Calendar.requestCalendarPermissionsAsync();
      if (permission.status !== 'granted') {
        Alert.alert('إذن التقويم', 'اسمحي لـ EZRA بالوصول إلى التقويم لعرض المواعيد وإضافة الفعاليات. يمكنك استخدام المنظم اليومي دون هذا الإذن.');
        return;
      }
      const available = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
      setCalendars(available);
      const writable = available.find(item => item.allowsModifications) || available[0];
      if (!writable) {
        Alert.alert('لا يوجد تقويم', 'لم نعثر على تقويم متاح على الجهاز. أضيفي حساب Google إلى تقويم الهاتف أولاً إن رغبتِ بمزامنته.');
        return;
      }
      setSelected(writable.id);
      await refreshEvents(available.map(item => item.id));
      setReady(true);
    } catch {
      Alert.alert('تعذّر فتح التقويم', 'تحققي من صلاحيات التقويم ثم حاولي مجدداً.');
    } finally { setLoading(false); }
  };

  const refreshEvents = async (ids?: string[]) => {
    const targetIds = ids || (selected ? [selected] : calendars.map(item => item.id));
    if (!targetIds.length) return;
    const start = new Date(); start.setHours(0,0,0,0);
    const end = new Date(start); end.setDate(end.getDate() + 7);
    const result = await Calendar.getEventsAsync(targetIds, start, end);
    setEvents((result as EventItem[]).sort((a,b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime()));
  };

  const addEvent = async () => {
    if (!selected || !title.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
      Alert.alert('بيانات الموعد', 'أدخلي عنواناً وتاريخاً بصيغة YYYY-MM-DD ووقتاً بصيغة HH:MM.');
      return;
    }
    const start = new Date(date + 'T' + time + ':00');
    if (Number.isNaN(start.getTime()) || start.getTime() < Date.now() - 60000) {
      Alert.alert('موعد غير صالح', 'اختاري موعداً في المستقبل.');
      return;
    }
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    setLoading(true);
    try {
      await Calendar.createEventAsync(selected, { title: title.trim(), startDate: start, endDate: end, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone });
      setTitle(''); setDate(''); setTime('');
      await refreshEvents();
      Alert.alert('تمت الإضافة', 'أُضيف الموعد إلى تقويم الجهاز. إذا كان التقويم متزامناً مع Google فستتم مزامنته وفق إعدادات حسابك.');
    } catch {
      Alert.alert('تعذّرت إضافة الموعد', 'قد لا يسمح التقويم المحدد بالتعديل. اختاري تقويماً آخر.');
    } finally { setLoading(false); }
  };

  return (
    <View style={{ gap: 14, paddingBottom: 24 }}>
      <View style={styles.hero}>
        <Text style={styles.heroTitle}>تقويمك مع EZRA</Text>
        <Text style={styles.muted}>يعرض EZRA تقاويم الجهاز. إذا كان تقويم Google مضافاً ومتزامناً على الهاتف، فقد يظهر هنا ضمن التقاويم المتاحة.</Text>
        <TouchableOpacity onPress={connect} disabled={loading} style={styles.connect}>
          {loading ? <ActivityIndicator color="#07120B"/> : <Text style={styles.connectText}>{ready ? 'تحديث التقويم' : 'ربط تقويم الجهاز'}</Text>}
        </TouchableOpacity>
        {ready ? <Text style={styles.status}>✓ تم الوصول إلى {calendars.length} تقويم</Text> : null}
      </View>
      {ready ? (
        <>
          <View style={styles.form}>
            <Text style={styles.heading}>إضافة فعالية</Text>
            <Text style={styles.label}>عنوان الموعد</Text>
            <EzraInput value={title} onChangeText={setTitle} placeholder="مثلاً: موعد الدراسة" placeholderTextColor="#778195" style={styles.input}/>
            <Text style={styles.label}>التاريخ</Text>
            <EzraInput value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" placeholderTextColor="#778195" style={styles.input}/>
            <Text style={styles.label}>الوقت</Text>
            <EzraInput value={time} onChangeText={setTime} placeholder="14:30" placeholderTextColor="#778195" style={styles.input}/>
            <TouchableOpacity onPress={addEvent} style={styles.add}><Text style={styles.addText}>＋ إضافة إلى التقويم</Text></TouchableOpacity>
          </View>
          <View style={{ gap: 9 }}>
            <Text style={styles.heading}>مواعيد الأيام السبعة القادمة</Text>
            {events.length === 0 ? <Text style={styles.muted}>لا توجد فعاليات قادمة في التقاويم المتاحة.</Text> : events.slice(0,30).map(event => (
              <View key={event.id} style={styles.event}>
                <Text style={styles.eventTitle}>{event.title}</Text>
                <Text style={styles.muted}>{new Date(event.startDate).toLocaleString()}</Text>
              </View>
            ))}
          </View>
        </>
      ) : <Text style={styles.muted}>لن نقرأ التقويم قبل ضغطك على زر الربط ومنح الإذن.</Text>}
      <Text style={styles.note}>هذا تكامل مع تقاويم الجهاز وليس OAuth مباشراً مع Gmail أو Google Drive. توفر تقويم Google يعتمد على إضافته ومزامنته في إعدادات الهاتف.</Text>
    </View>
  );
}
const styles = {
  hero: { padding: 17, borderRadius: 19, backgroundColor: '#131C2B', borderWidth: 1, borderColor: '#638FCA', gap: 9 },
  heroTitle: { color: '#FFFFFF', fontSize: 19, fontWeight: '900' as const, textAlign: 'right' as const },
  muted: { color: '#9AA3B3', fontSize: 11, lineHeight: 18, textAlign: 'right' as const },
  connect: { minHeight: 45, borderRadius: 12, backgroundColor: '#77B4FF', alignItems: 'center' as const, justifyContent: 'center' as const },
  connectText: { color: '#071322', fontSize: 12, fontWeight: '900' as const },
  status: { color: '#8FE3BC', fontSize: 10, textAlign: 'right' as const },
  form: { padding: 15, borderRadius: 18, backgroundColor: '#17171D', borderWidth: 1, borderColor: '#3F526E', gap: 10 },
  heading: { color: '#F5F7FC', fontSize: 14, fontWeight: '900' as const, textAlign: 'right' as const },
  label: { color: '#DCE3F2', fontSize: 11, fontWeight: '800' as const, textAlign: 'right' as const },
  input: { minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: '#394A63', backgroundColor: '#0E131B', color: '#FFFFFF', paddingHorizontal: 12, textAlign: 'right' as const },
  add: { minHeight: 44, borderRadius: 12, backgroundColor: '#77B4FF', alignItems: 'center' as const, justifyContent: 'center' as const },
  addText: { color: '#071322', fontSize: 12, fontWeight: '900' as const },
  event: { padding: 13, borderRadius: 13, backgroundColor: '#171F2B', borderWidth: 1, borderColor: '#30445F', gap: 5 },
  eventTitle: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' as const, textAlign: 'right' as const },
  note: { color: '#8792A4', fontSize: 10, lineHeight: 17, textAlign: 'right' as const },
};
