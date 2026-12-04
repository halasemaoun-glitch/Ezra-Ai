import React, { useEffect, useState } from 'react';
import { Alert, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { EzraFontText as Text, EzraFontTextInput as EzraInput } from './EzraFont';

type Task = { id: string; title: string; due: string; done: boolean; category: string };
const KEY = 'ezra:daily-planner:v1';
const today = () => { const now = new Date(); const year = now.getFullYear(); const month = String(now.getMonth() + 1).padStart(2, '0'); const day = String(now.getDate()).padStart(2, '0'); return `${year}-${month}-${day}`; };

export default function DailyPlanner() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  const [category, setCategory] = useState('شخصي');
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(KEY).then(raw => { if (raw) setTasks(JSON.parse(raw) as Task[]); })
      .catch(() => Alert.alert('المنظم اليومي', 'تعذّر تحميل المهام المحفوظة.'))
      .finally(() => setLoaded(true));
  }, []);
  useEffect(() => {
    if (loaded) AsyncStorage.setItem(KEY, JSON.stringify(tasks)).catch(() => Alert.alert('تعذّر الحفظ', 'لم نتمكن من حفظ قائمة المهام.'));
  }, [tasks, loaded]);
  const add = () => {
    if (!title.trim()) { Alert.alert('مهمة جديدة', 'اكتبي عنوان المهمة أولاً.'); return; }
    setTasks(old => [{ id: String(Date.now()), title: title.trim(), due: due.trim(), done: false, category }, ...old]);
    setTitle(''); setDue('');
  };
  const groups = ['شخصي','دراسة','عمل','صحة','منزل'];
  return (
    <View style={{ gap: 14, paddingBottom: 25 }}>
      <View style={styles.hero}>
        <Text style={styles.heroTitle}>يومك، بخطوات أوضح</Text>
        <Text style={styles.muted}>أضيفي مهامك، حددي موعداً اختيارياً، وعلّمي ما أنجزته. تُحفظ القائمة على جهازك.</Text>
        <Text style={styles.count}>{tasks.filter(t => t.done).length} من {tasks.length} مهام منجزة</Text>
      </View>
      <View style={styles.form}>
        <Text style={styles.label}>مهمة جديدة</Text>
        <EzraInput value={title} onChangeText={setTitle} placeholder="ما الذي تريدين إنجازه؟" placeholderTextColor="#778195" style={styles.input}/>
        <Text style={styles.label}>موعد اختياري</Text>
        <EzraInput value={due} onChangeText={setDue} placeholder="مثلاً: اليوم 18:00 أو 2026-12-05" placeholderTextColor="#778195" style={styles.input}/>
        <Text style={styles.label}>التصنيف</Text>
        <View style={styles.chips}>{groups.map(item => <TouchableOpacity key={item} onPress={() => setCategory(item)} style={[styles.chip, category === item && styles.chipActive]}><Text style={styles.taskText}>{item}</Text></TouchableOpacity>)}</View>
        <TouchableOpacity onPress={add} style={styles.add}><Text style={styles.addText}>＋ إضافة المهمة</Text></TouchableOpacity>
      </View>
      <View style={{ gap: 9 }}>
        <Text style={styles.label}>قائمة مهامك</Text>
        {tasks.length === 0 ? <Text style={styles.muted}>{loaded ? 'لا توجد مهام بعد. أضيفي أول مهمة.' : 'جارٍ تحميل المهام…'}</Text> : tasks.map(task => (
          <View key={task.id} style={styles.task}>
            <TouchableOpacity onPress={() => setTasks(old => old.map(item => item.id === task.id ? { ...item, done: !item.done } : item))} style={[styles.check, task.done && styles.checked]}><Text style={styles.checkText}>{task.done ? '✓' : ''}</Text></TouchableOpacity>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[styles.taskText, task.done && { textDecorationLine: 'line-through', color: '#7E8796' }]}>{task.title}</Text>
              <Text style={styles.meta}>{task.category}{task.due ? ' · ' + task.due : ''}</Text>
            </View>
            <TouchableOpacity onPress={() => Alert.alert('حذف المهمة', 'هل تريدين حذف هذه المهمة؟', [{ text: 'إلغاء', style: 'cancel' }, { text: 'حذف', style: 'destructive', onPress: () => setTasks(old => old.filter(item => item.id !== task.id)) }])}><Text style={styles.delete}>×</Text></TouchableOpacity>
          </View>
        ))}
      </View>
    </View>
  );
}
const styles = {
  hero: { padding: 17, borderRadius: 19, backgroundColor: '#111923', borderWidth: 1, borderColor: '#65D99A77', gap: 8 },
  heroTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '900' as const, textAlign: 'right' as const },
  muted: { color: '#9AA3B3', fontSize: 12, lineHeight: 20, textAlign: 'right' as const },
  count: { color: '#65D99A', fontSize: 12, fontWeight: '900' as const, textAlign: 'right' as const },
  form: { padding: 15, borderRadius: 18, backgroundColor: '#141923', borderWidth: 1, borderColor: '#2C3B50', gap: 10 },
  label: { color: '#E6ECF7', fontSize: 12, fontWeight: '800' as const, textAlign: 'right' as const },
  input: { minHeight: 46, borderRadius: 12, borderWidth: 1, borderColor: '#34415A', backgroundColor: '#0E131B', color: '#FFFFFF', paddingHorizontal: 12, textAlign: 'right' as const, writingDirection: 'rtl' as const },
  chips: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, justifyContent: 'flex-end' as const, gap: 7 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: '#1B2230', borderWidth: 1, borderColor: '#30394B' },
  chipActive: { backgroundColor: '#153626', borderColor: '#65D99A' },
  add: { minHeight: 46, borderRadius: 13, backgroundColor: '#65D99A', alignItems: 'center' as const, justifyContent: 'center' as const },
  addText: { color: '#06140D', fontSize: 13, fontWeight: '900' as const },
  task: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 11, padding: 13, borderRadius: 14, backgroundColor: '#141923', borderWidth: 1, borderColor: '#283449' },
  check: { width: 25, height: 25, borderRadius: 8, borderWidth: 1, borderColor: '#65D99A', alignItems: 'center' as const, justifyContent: 'center' as const },
  checked: { backgroundColor: '#65D99A' },
  checkText: { color: '#07130D', fontWeight: '900' as const },
  taskText: { color: '#F4F6FC', fontSize: 13, fontWeight: '800' as const, textAlign: 'right' as const },
  meta: { color: '#8995A9', fontSize: 10, textAlign: 'right' as const },
  delete: { color: '#FF8A91', fontSize: 23, paddingHorizontal: 5 },
};
