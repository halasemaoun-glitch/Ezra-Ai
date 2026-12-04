import React, { useEffect, useState } from 'react';
import { Alert, Platform, TouchableOpacity, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { EzraFontText as Text, EzraFontTextInput as EzraInput } from './EzraFont';

type Reminder = { id: string; notificationId: string; title: string; dateTime: string };
const KEY = 'ezra:reminders:v1';
const isRealLocalDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(year, month - 1, day);
  return parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day;
};
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export default function RemindersHub() {
  const [items, setItems] = useState<Reminder[]>([]);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then(raw => { if (raw) setItems(JSON.parse(raw) as Reminder[]); })
      .catch(() => Alert.alert('التذكيرات', 'تعذّر تحميل التذكيرات المحفوظة.'))
      .finally(() => setLoaded(true));
  }, []);
  useEffect(() => {
    if (loaded) AsyncStorage.setItem(KEY, JSON.stringify(items)).catch(() => Alert.alert('تعذّر الحفظ', 'لم نتمكن من حفظ التذكيرات على الجهاز.'));
  }, [items, loaded]);

  const addReminder = async () => {
    if (!title.trim() || !isRealLocalDate(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
      Alert.alert('بيانات التذكير', 'أدخلي عنواناً وتاريخاً بصيغة YYYY-MM-DD ووقتاً بصيغة HH:MM.');
      return;
    }
    const target = new Date(date + 'T' + time + ':00');
    const seconds = Math.floor((target.getTime() - Date.now()) / 1000);
    if (!Number.isFinite(seconds) || seconds < 5) {
      Alert.alert('وقت غير صالح', 'اختاري موعداً بعد خمس ثوانٍ على الأقل من الآن.');
      return;
    }
    setBusy(true);
    try {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('ezra-reminders', {
          name: 'تذكيرات EZRA',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 150, 250],
          lightColor: '#35CDAA',
        });
      }
      const permission = await Notifications.getPermissionsAsync();
      const granted = permission.granted || (await Notifications.requestPermissionsAsync()).granted;
      if (!granted) {
        Alert.alert('إذن الإشعارات', 'اسمحي لـ EZRA بإرسال الإشعارات من إعدادات الهاتف لتفعيل التذكيرات.');
        return;
      }
      const notificationId = await Notifications.scheduleNotificationAsync({
        content: { title: 'تذكير من EZRA', body: title.trim(), sound: true },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, ...(Platform.OS === 'android' ? { channelId: 'ezra-reminders' } : {}) },
      });
      setItems(old => [{ id: String(Date.now()), notificationId, title: title.trim(), dateTime: date + ' ' + time }, ...old]);
      setTitle(''); setDate(''); setTime('');
      Alert.alert('تم ضبط التذكير', 'سيصلك إشعار EZRA في الموعد المحدد إذا سمح النظام بالإشعارات.');
    } catch {
      Alert.alert('تعذّر ضبط التذكير', 'حاولي مجدداً وتحققي من إعدادات الإشعارات.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (item: Reminder) => {
    try { await Notifications.cancelScheduledNotificationAsync(item.notificationId); }
    catch { /* A notification may already have fired. */ }
    setItems(old => old.filter(entry => entry.id !== item.id));
  };

  return (
    <View style={{ gap: 14, paddingBottom: 24 }}>
      <View style={styles.hero}>
        <Text style={styles.heroTitle}>تذكيراتك، في وقتها</Text>
        <Text style={styles.muted}>أنشئي تذكيراً محلياً يظهر على هاتفك. لا يحتاج حساباً خارجياً أو خدمة مدفوعة.</Text>
      </View>
      <View style={styles.form}>
        <Text style={styles.label}>ماذا تريدين أن تتذكري؟</Text>
        <EzraInput value={title} onChangeText={setTitle} placeholder="مثلاً: موعد الدراسة أو شرب الماء" placeholderTextColor="#7F8797" style={styles.input}/>
        <Text style={styles.label}>التاريخ</Text>
        <EzraInput value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" placeholderTextColor="#7F8797" style={styles.input}/>
        <Text style={styles.label}>الوقت (بنظام 24 ساعة)</Text>
        <EzraInput value={time} onChangeText={setTime} placeholder="18:30" placeholderTextColor="#7F8797" style={styles.input}/>
        <TouchableOpacity onPress={addReminder} disabled={busy} style={[styles.add, busy && { opacity: 0.6 }]}><Text style={styles.addText}>{busy ? 'جارٍ الضبط…' : '＋ ضبط التذكير'}</Text></TouchableOpacity>
      </View>
      <View style={{ gap: 9 }}>
        <Text style={styles.label}>التذكيرات المحفوظة</Text>
        {items.length === 0 ? <Text style={styles.muted}>{loaded ? 'لا توجد تذكيرات بعد.' : 'جارٍ التحميل…'}</Text> : items.map(item => (
          <View key={item.id} style={styles.row}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.itemTitle}>{item.title}</Text>
              <Text style={styles.muted}>{item.dateTime}</Text>
            </View>
            <TouchableOpacity onPress={() => remove(item)}><Text style={styles.delete}>إلغاء ×</Text></TouchableOpacity>
          </View>
        ))}
      </View>
      <Text style={styles.note}>ملاحظة: هذه إشعارات محلية مجدولة على الجهاز؛ قد تؤثر إعدادات توفير الطاقة أو تعطيل الإشعارات على ظهورها. لا نفعّل تتبعاً في الخلفية.</Text>
    </View>
  );
}
const styles = {
  hero: { padding: 17, borderRadius: 19, backgroundColor: '#251A29', borderWidth: 1, borderColor: '#B75F99', gap: 8 },
  heroTitle: { color: '#FFFFFF', fontSize: 19, fontWeight: '900' as const, textAlign: 'right' as const },
  muted: { color: '#9AA3B3', fontSize: 11, lineHeight: 18, textAlign: 'right' as const },
  form: { padding: 15, borderRadius: 18, backgroundColor: '#17171D', borderWidth: 1, borderColor: '#554052', gap: 10 },
  label: { color: '#F1E8F0', fontSize: 12, fontWeight: '800' as const, textAlign: 'right' as const },
  input: { minHeight: 45, borderRadius: 12, borderWidth: 1, borderColor: '#4A3B4B', backgroundColor: '#0D0D12', color: '#FFFFFF', paddingHorizontal: 12, textAlign: 'right' as const },
  add: { minHeight: 45, borderRadius: 12, backgroundColor: '#E58BC1', alignItems: 'center' as const, justifyContent: 'center' as const },
  addText: { color: '#210D1B', fontSize: 12, fontWeight: '900' as const },
  row: { flexDirection: 'row-reverse' as const, alignItems: 'center' as const, gap: 10, padding: 13, borderRadius: 14, backgroundColor: '#17171D', borderWidth: 1, borderColor: '#463545' },
  itemTitle: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' as const, textAlign: 'right' as const },
  delete: { color: '#FF9CCB', fontSize: 11, fontWeight: '800' as const },
  note: { color: '#8790A0', fontSize: 10, lineHeight: 17, textAlign: 'right' as const },
};
