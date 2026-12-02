import React, { useEffect, useState } from 'react';
import { Alert, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { EzraFontText as Text, EzraFontTextInput as TextInput } from './EzraFont';

type Entry = { id: string; date: string; title: string; detail: string; value: number; kind?: 'income' | 'expense' };
type PersonalData = {
  mood: Entry[]; cycle: { lastPeriod: string; cycleDays: string; periodDays: string };
  money: Entry[]; habit: { name: string; startDate: string; reason: string; logs: Entry[] };
  taste: string[]; foods: Entry[]; workouts: Entry[]; breathing: Entry[];
};
const KEY = 'ezra:personal-features:v1';
const today = () => { const now = new Date(); const year = now.getFullYear(); const month = String(now.getMonth() + 1).padStart(2, '0'); const day = String(now.getDate()).padStart(2, '0'); return `${year}-${month}-${day}`; };
const initial: PersonalData = {
  mood: [], cycle: { lastPeriod: '', cycleDays: '28', periodDays: '5' },
  money: [], habit: { name: '', startDate: today(), reason: '', logs: [] },
  taste: [], foods: [], workouts: [], breathing: [],
};
const features = [
  { id: 'breathing', title: 'التنفس والاسترخاء', sub: 'جلسات هدوء بإرشاد EZRA', icon: '◉', color: '#2DD4BF', tint: '#103A36' },
  { id: 'mood', title: 'متابعة المزاج', sub: 'مذكرات يومية ومراجعة لطيفة', icon: '☺', color: '#E7B94F', tint: '#3A3016' },
  { id: 'cycle', title: 'متابعة الدورة', sub: 'تقويم وتقدير اختياري', icon: '◒', color: '#F06EAE', tint: '#3A1D30' },
  { id: 'money', title: 'إدارة الأموال', sub: 'مصروفات وميزانية شخصية', icon: '◈', color: '#63A7FF', tint: '#172B48' },
  { id: 'habit', title: 'ترك عادة سيئة', sub: 'متابعة التقدم والمحفزات', icon: '✦', color: '#35CDAA', tint: '#10372D' },
  { id: 'taste', title: 'الأفلام والمسلسلات', sub: 'احفظي ذوقك واطلبي اقتراحات', icon: '▣', color: '#B99AFF', tint: '#2B2142' },
  { id: 'food', title: 'السعرات والطعام', sub: 'سجل وجباتك ومجموع اليوم', icon: '◉', color: '#F5A45C', tint: '#3C291A' },
  { id: 'workout', title: 'الرياضة المنزلية', sub: 'تمارين وسجل النشاط', icon: '⌁', color: '#FF7F78', tint: '#3B2022' },
] as const;
type FeatureId = typeof features[number]['id'];

export default function PersonalFeaturesHub({ onSpeak, onAskEzra }: {
  onSpeak?: (text: string, id: string) => void;
  onAskEzra?: (prompt: string) => void;
}) {
  const [data, setData] = useState<PersonalData>(initial);
  const [loaded, setLoaded] = useState(false);
  const [active, setActive] = useState<FeatureId | null>(null);
  const [title, setTitle] = useState('');
  const [detail, setDetail] = useState('');
  const [value, setValue] = useState('');
  const [rating, setRating] = useState(3);
  const [moneyType, setMoneyType] = useState<'income' | 'expense'>('expense');
  const [breathing, setBreathing] = useState(false);
  const [breathSeconds, setBreathSeconds] = useState(0);
  const [breathDuration, setBreathDuration] = useState(60);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then(raw => {
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersonalData>;
        setData({ ...initial, ...parsed, cycle: { ...initial.cycle, ...parsed.cycle }, habit: { ...initial.habit, ...parsed.habit } });
      }
    }).catch(() => Alert.alert('الميزات الشخصية', 'تعذّر تحميل البيانات المحفوظة على هذا الجهاز.')).finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(KEY, JSON.stringify(data)).catch(() => Alert.alert('تعذّر الحفظ', 'تحققي من مساحة التخزين ثم حاولي مجدداً.'));
  }, [data, loaded]);

  useEffect(() => {
    if (!breathing) return;
    const timer = setInterval(() => setBreathSeconds(seconds => Math.min(breathDuration, seconds + 1)), 1000);
    return () => clearInterval(timer);
  }, [breathing, breathDuration]);

  useEffect(() => {
    if (breathing && breathSeconds >= breathDuration) {
      setBreathing(false);
      setData(old => ({ ...old, breathing: [{ id: String(Date.now()), date: today(), title: 'جلسة تنفس مكتملة', detail: 'إرشاد صوتي من EZRA', value: Math.round(breathDuration / 60) }, ...old.breathing] }));
    }
  }, [breathing, breathSeconds, breathDuration]);

  const current = features.find(item => item.id === active);
  const todayFoods = data.foods.filter(item => item.date === today()).reduce((sum, item) => sum + item.value, 0);
  const todayMood = data.mood.find(item => item.date === today());
  const addEntry = (key: 'mood' | 'money' | 'foods' | 'workouts' | 'breathing' | 'habitLogs', item: Entry) => {
    setData(old => {
      if (key === 'habitLogs') return { ...old, habit: { ...old.habit, logs: [item, ...old.habit.logs] } };
      if (key === 'mood') return { ...old, mood: [item, ...old.mood] };
      if (key === 'money') return { ...old, money: [item, ...old.money] };
      if (key === 'foods') return { ...old, foods: [item, ...old.foods] };
      if (key === 'workouts') return { ...old, workouts: [item, ...old.workouts] };
      return { ...old, breathing: [item, ...old.breathing] };
    });
    setTitle(''); setDetail(''); setValue('');
  };
  const saveMood = () => {
    if (!detail.trim()) { Alert.alert('ملاحظة اليوم', 'اكتبي جملة صغيرة عن يومك أولاً.'); return; }
    addEntry('mood', { id: String(Date.now()), date: today(), title: ['','متعب جداً','متعب','متوسط','جيد','ممتاز'][rating], detail: detail.trim(), value: rating });
  };
  const saveEntry = (kind: 'money' | 'foods' | 'workouts' | 'habitLogs') => {
    const numeric = Number(value.replace(',', '.'));
    if (!title.trim() || !Number.isFinite(numeric) || numeric < 0) { Alert.alert('بيانات ناقصة', 'أدخلي الاسم ورقماً صحيحاً أكبر من أو يساوي صفراً.'); return; }
    addEntry(kind, { id: String(Date.now()), date: today(), title: title.trim(), detail: detail.trim(), value: numeric, ...(kind === 'money' ? { kind: moneyType } : {}) });
  };
  const ask = (prompt: string) => onAskEzra?.(prompt);
  const sectionTitle = (value: string) => <Text style={styles.sectionTitle}>{value}</Text>;
  const field = (label: string, val: string, change: (v: string) => void, placeholder: string, numeric = false) => (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput value={val} onChangeText={change} placeholder={placeholder} placeholderTextColor="#777E8C" keyboardType={numeric ? 'decimal-pad' : 'default'} multiline={!numeric && label.includes('ملاحظة')} style={[styles.input, !numeric && label.includes('ملاحظة') ? { minHeight: 82, textAlignVertical: 'top' } : null]} />
    </View>
  );
  const saveButton = (label: string, action: () => void, color = current?.color || '#8FAEFF') => (
    <TouchableOpacity onPress={action} style={[styles.primaryButton, { backgroundColor: color }]}><Text style={styles.primaryButtonText}>{label}</Text></TouchableOpacity>
  );
  const list = (items: Entry[], empty: string, suffix = '') => (
    <View style={{ gap: 8 }}>
      {items.length === 0 ? <Text style={styles.muted}>{empty}</Text> : items.slice(0, 20).map(item => (
        <View key={item.id} style={styles.entry}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.entryTitle}>{item.title}</Text>
            {!!item.detail && <Text style={styles.muted}>{item.detail}</Text>}
            <Text style={styles.entryDate}>{item.date}</Text>
          </View>
          <Text style={[styles.entryValue, { color: current?.color || '#AFC5FF' }]}>{item.value}{suffix}</Text>
        </View>
      ))}
    </View>
  );

  if (!active) return (
    <View style={{ gap: 15, paddingBottom: 24 }}>
      <View style={styles.hero}>
        <Text style={styles.heroTitle}>مساحتك الشخصية مع EZRA</Text>
        <Text style={styles.muted}>أدوات يومية تحفظ سجلاتك على جهازك وتساعدك على متابعة أهدافك خطوة بخطوة.</Text>
        <Text style={styles.privacy}>البيانات الشخصية والصحية والمالية تُحفظ محلياً على هذا الجهاز في هذه النسخة.</Text>
      </View>
      <View style={styles.grid}>
        {features.map(item => (
          <TouchableOpacity key={item.id} onPress={() => { setActive(item.id); setTitle(''); setDetail(''); setValue(''); }} style={[styles.featureCard, { borderColor: item.color + '77' }]}>
            <View style={[styles.featureIcon, { backgroundColor: item.tint }]}><Text style={{ color: item.color, fontSize: 28, fontWeight: '800' }}>{item.icon}</Text></View>
            <Text style={styles.featureTitle}>{item.title}</Text>
            <Text style={[styles.featureSub, { color: item.color }]}>{item.sub}</Text>
            <Text style={[styles.openLabel, { color: item.color }]}>فتح الميزة ←</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={styles.muted}>{loaded ? '✓ التخزين المحلي جاهز' : 'جارٍ تحميل بياناتك…'}</Text>
    </View>
  );

  return (
    <View style={{ gap: 14, paddingBottom: 28 }}>
      <TouchableOpacity onPress={() => setActive(null)} style={styles.back}><Text style={styles.backText}>→ العودة إلى الميزات الشخصية</Text></TouchableOpacity>
      <View style={[styles.hero, { borderColor: (current?.color || '#888') + '88' }]}>
        <Text style={styles.heroTitle}>{current?.title}</Text>
        <Text style={styles.muted}>{current?.sub}</Text>
      </View>

      {active === 'breathing' ? (
        <>
          <View style={[styles.breathCircle, { borderColor: current?.color }]}>
            <Text style={{ color: current?.color, fontSize: 35, fontWeight: '900' }}>{breathing ? (breathSeconds % 12 < 4 ? 'شهيق' : breathSeconds % 12 < 6 ? 'ثبات' : 'زفير') : 'تنفّس'}</Text>
            <Text style={styles.muted}>{breathing ? Math.max(0, breathDuration - breathSeconds) + ' ثانية متبقية' : 'شهيق 4 · ثبات 2 · زفير 6'}</Text>
          </View>
          <Text style={styles.label}>مدة الجلسة</Text>
          <View style={styles.chips}>{[60, 180, 300].map(seconds => <TouchableOpacity key={seconds} onPress={() => { setBreathDuration(seconds); setBreathSeconds(0); }} style={[styles.chip, breathDuration === seconds && { borderColor: current?.color, backgroundColor: current?.tint }]}><Text style={styles.entryTitle}>{seconds / 60} د</Text></TouchableOpacity>)}</View>
          {saveButton(breathing ? 'إيقاف الجلسة' : 'ابدأ جلسة التنفس', () => {
            if (breathing) { setBreathing(false); if (breathSeconds > 0) setData(old => ({ ...old, breathing: [{ id: String(Date.now()), date: today(), title: 'جلسة تنفس متوقفة', detail: 'جلسة إرشادية من EZRA', value: Math.round(breathSeconds / 60) }, ...old.breathing] })); setBreathSeconds(0); return; }
            setBreathSeconds(0); setBreathing(true);
            onSpeak?.('لنأخذ لحظة هدوء معاً. خذي شهيقاً ببطء، اثبتي قليلاً، ثم أخرجي الهواء بهدوء. لا تضغطي على نفسك، وتوقفي إذا شعرتِ بدوار أو انزعاج.', 'personal-breathing-' + Date.now());
          })}
          <Text style={styles.muted}>إرشاد صوتي عبر صوت EZRA الحالي. لا نغيّر محرك الصوت أو إعداداته.</Text>
          {list(data.breathing, 'ابدئي أول جلسة لكِ')}
        </>
      ) : null}

      {active === 'mood' ? (
        <>
          <View style={styles.info}><Text style={styles.entryTitle}>مزاج اليوم: {todayMood?.title || 'لم يُسجّل بعد'}</Text><Text style={styles.muted}>هذه أداة تأمل ذاتي وليست تشخيصاً نفسياً أو بديلاً عن مختص.</Text></View>
          {sectionTitle('كيف كان يومك؟')}
          <View style={styles.chips}>{['متعب جداً','متعب','متوسط','جيد','ممتاز'].map((name, i) => <TouchableOpacity key={name} onPress={() => setRating(i + 1)} style={[styles.chip, rating === i + 1 && { borderColor: current?.color, backgroundColor: current?.tint }]}><Text style={styles.entryTitle}>{name}</Text></TouchableOpacity>)}</View>
          {field('ملاحظة اليوم', detail, setDetail, 'ما الذي شعرتِ به؟ وما الذي أثر في يومك؟')}
          {saveButton('حفظ تسجيل اليوم', saveMood)}
          {saveButton('اطلبي من EZRA مراجعة كلام اليوم', () => ask('ساعدني على مراجعة مشاعري وسلوكي اليوم اعتماداً على ما أخبرك به في محادثتنا الحالية فقط. اطرح أسئلة لطيفة، لخّص الأنماط المحتملة دون تشخيص أو ادعاء أنك طبيب نفسي، وميّز بين ما قلته فعلاً وما هو مجرد احتمال.'))}
          {sectionTitle('سجل الأيام السابقة')}
          {list(data.mood, 'لا توجد تسجيلات بعد')}
        </>
      ) : null}

      {active === 'cycle' ? (
        <>
          <View style={styles.info}><Text style={styles.entryTitle}>تقدير الدورة اختياري</Text><Text style={styles.muted}>هذه حسابات تقويمية تقريبية وليست وسيلة لمنع الحمل أو تشخيصاً طبياً. لا تتم مشاركة البيانات تلقائياً.</Text></View>
          {field('أول يوم من آخر دورة (YYYY-MM-DD)', data.cycle.lastPeriod, v => setData(old => ({ ...old, cycle: { ...old.cycle, lastPeriod: v } })), '2026-12-01')}
          {field('متوسط طول الدورة بالأيام', data.cycle.cycleDays, v => setData(old => ({ ...old, cycle: { ...old.cycle, cycleDays: v } })), '28', true)}
          {field('مدة النزف المعتادة بالأيام', data.cycle.periodDays, v => setData(old => ({ ...old, cycle: { ...old.cycle, periodDays: v } })), '5', true)}
          {saveButton('حفظ إعدادات الدورة', () => Alert.alert('تم الحفظ', 'حُفظت الإعدادات على هذا الجهاز.'))}
          {(() => {
            const date = new Date(data.cycle.lastPeriod + 'T12:00:00');
            const days = Number(data.cycle.cycleDays);
            const valid = /^\d{4}-\d{2}-\d{2}$/.test(data.cycle.lastPeriod) && !Number.isNaN(date.getTime()) && days >= 15 && days <= 60;
            const nextDate = valid ? new Date(date.getFullYear(), date.getMonth(), date.getDate() + days) : null;
            const next = nextDate ? \`\${nextDate.getFullYear()}-\${String(nextDate.getMonth() + 1).padStart(2, '0')}-\${String(nextDate.getDate()).padStart(2, '0')}\` : '';
            return <View style={styles.info}><Text style={styles.entryTitle}>موعد الدورة التقديري التالي</Text><Text style={[styles.entryValue, { color: current?.color }]}>{next || 'أدخلي تاريخاً وطول دورة صالحين'}</Text></View>;
          })()}
        </>
      ) : null}

      {active === 'money' ? (
        <>
          {sectionTitle('إضافة مصروف أو دخل')}
          {field('البيان', title, setTitle, 'مثلاً: مواصلات، طعام، راتب')}
          {field('المبلغ', value, setValue, '0.00', true)}
          {field('ملاحظة (اختياري)', detail, setDetail, 'تفاصيل إضافية')}
          <View style={styles.chips}><Text style={styles.muted}>نوع العملية:</Text><TouchableOpacity onPress={() => setMoneyType('income')} style={[styles.chip, moneyType === 'income' && { borderColor: current?.color, backgroundColor: current?.tint }]}><Text style={styles.entryTitle}>دخل</Text></TouchableOpacity><TouchableOpacity onPress={() => setMoneyType('expense')} style={[styles.chip, moneyType === 'expense' && { borderColor: current?.color, backgroundColor: current?.tint }]}><Text style={styles.entryTitle}>مصروف</Text></TouchableOpacity></View>
          {saveButton('حفظ العملية', () => saveEntry('money'))}
          <View style={styles.info}><Text style={styles.entryTitle}>إجمالي العمليات المسجلة اليوم</Text><Text style={styles.entryValue}>{data.money.filter(x => x.date === today()).reduce((s, x) => s + (x.kind === 'income' ? x.value : -x.value), 0).toFixed(2)}</Text></View>
          {sectionTitle('سجل العمليات')}
          {list(data.money, 'لم تسجلي عمليات بعد')}
        </>
      ) : null}

      {active === 'habit' ? (
        <>
          {field('العادة التي تريدين تركها', data.habit.name, v => setData(old => ({ ...old, habit: { ...old.habit, name: v } })), 'اكتبي العادة')}
          {field('تاريخ البداية (YYYY-MM-DD)', data.habit.startDate, v => setData(old => ({ ...old, habit: { ...old.habit, startDate: v } })), '2026-12-02')}
          {field('سببك وهدفك', data.habit.reason, v => setData(old => ({ ...old, habit: { ...old.habit, reason: v } })), 'لماذا تريدين التغيير؟')}
          <View style={styles.info}><Text style={styles.entryTitle}>أيام الاستمرار</Text><Text style={styles.entryValue}>{Math.max(0, Math.floor((Date.now() - new Date(data.habit.startDate + 'T00:00:00').getTime()) / 86400000))}</Text></View>
          {field('ماذا حدث اليوم؟', detail, setDetail, 'المحفزات أو انتصار صغير أو صعوبة')}
          {saveButton('تسجيل تحديث اليوم', () => addEntry('habitLogs', { id: String(Date.now()), date: today(), title: data.habit.name || 'تحديث العادة', detail, value: 1 }))}
          {list(data.habit.logs, 'كل خطوة صغيرة تُحسب')}
        </>
      ) : null}

      {active === 'taste' ? (
        <>
          {sectionTitle('اختاري الأنواع التي تحبينها')}
          <View style={styles.chips}>{['كوميديا','دراما','خيال علمي','غموض','رومانسي','إثارة','وثائقي','أنمي','أكشن','فانتازيا'].map(genre => {
            const selected = data.taste.includes(genre);
            return <TouchableOpacity key={genre} onPress={() => setData(old => ({ ...old, taste: selected ? old.taste.filter(x => x !== genre) : [...old.taste, genre] }))} style={[styles.chip, selected && { borderColor: current?.color, backgroundColor: current?.tint }]}><Text style={styles.entryTitle}>{genre}</Text></TouchableOpacity>;
          })}</View>
          {field('أعمال أعجبتك (اختياري)', detail, setDetail, 'اكتبي أسماء أفلام أو مسلسلات تحبينها')}
          {saveButton('اطلبي اقتراحات حسب ذوقي', () => ask('اقترح لي أفلاماً ومسلسلات بناءً على هذه الأنواع والأعمال التي أحبها: ' + data.taste.join('، ') + '. أمثلة إضافية: ' + detail + '. اشرح سبب ملاءمة كل اقتراح وتجنب حرق الأحداث.'))}
          <Text style={styles.muted}>تُحفظ الأنواع المختارة محلياً. الاقتراحات تُطلب من EZRA عند الضغط، وليست قاعدة توصيات تلقائية بعد.</Text>
        </>
      ) : null}

      {active === 'food' ? (
        <>
          {sectionTitle('تسجيل وجبة')}
          {field('اسم الطعام', title, setTitle, 'مثلاً: بيض وخبز')}
          {field('السعرات التقديرية (kcal)', value, setValue, 'مثلاً: 350', true)}
          {field('ملاحظة / الكمية', detail, setDetail, 'مثلاً: طبق متوسط')}
          {saveButton('إضافة إلى سجل الطعام', () => saveEntry('foods'))}
          <View style={styles.info}><Text style={styles.entryTitle}>مجموع اليوم</Text><Text style={styles.entryValue}>{todayFoods} kcal</Text></View>
          {list(data.foods.filter(item => item.date === today()), 'لم تسجلي طعام اليوم', ' kcal')}
          <Text style={styles.muted}>السعرات تقديرية وتعتمد على الكمية والمكونات؛ لا تُستخدم لتشخيص أو علاج حالة صحية.</Text>
        </>
      ) : null}

      {active === 'workout' ? (
        <>
          {sectionTitle('تسجيل تمرين منزلي')}
          {field('اسم التمرين', title, setTitle, 'مثلاً: سكوات، مشي في المكان، يوغا')}
          {field('المدة بالدقائق', value, setValue, 'مثلاً: 20', true)}
          {field('ملاحظة (اختياري)', detail, setDetail, 'عدد الجولات أو مستوى الجهد')}
          {saveButton('حفظ التمرين', () => saveEntry('workouts'))}
          {sectionTitle('سجل نشاطك')}
          {list(data.workouts, 'ابدئي بتسجيل أول تمرين', ' دقيقة')}
          {saveButton('اطلبي خطة منزلية من EZRA', () => ask('أنشئ لي خطة تمارين منزلية للمبتدئين، دون معدات، مع إحماء وتهدئة وتعديلات حسب القدرة. اسألني عن أي قيود أو ألم قبل التخصيص، ولا تفترض مستوى لياقتي.'))}
        </>
      ) : null}
    </View>
  );
}

const styles = {
  hero: { padding: 17, borderRadius: 20, backgroundColor: '#11151D', borderWidth: 1, borderColor: '#2D3A52', gap: 8 },
  heroTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '900' as const, textAlign: 'right' as const },
  muted: { color: '#9AA3B3', fontSize: 12, lineHeight: 20, textAlign: 'right' as const },
  privacy: { color: '#8DCDBD', fontSize: 10, lineHeight: 17, textAlign: 'right' as const },
  grid: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, justifyContent: 'space-between' as const, gap: 10 },
  featureCard: { width: '48%' as const, minHeight: 160, padding: 13, borderRadius: 19, backgroundColor: '#15171D', borderWidth: 1, justifyContent: 'space-between' as const, gap: 9 },
  featureIcon: { width: 48, height: 48, borderRadius: 15, alignItems: 'center' as const, justifyContent: 'center' as const },
  featureTitle: { color: '#F8FAFF', fontSize: 13, fontWeight: '900' as const, textAlign: 'right' as const },
  featureSub: { fontSize: 10, lineHeight: 16, textAlign: 'right' as const },
  openLabel: { fontSize: 10, fontWeight: '800' as const, textAlign: 'right' as const },
  back: { alignSelf: 'flex-start' as const, paddingHorizontal: 13, paddingVertical: 10, borderRadius: 12, backgroundColor: '#172033', borderWidth: 1, borderColor: '#344B79' },
  backText: { color: '#C3D5FF', fontSize: 12, fontWeight: '800' as const },
  sectionTitle: { color: '#F5F7FC', fontSize: 14, fontWeight: '900' as const, textAlign: 'right' as const },
  label: { color: '#DCE3F2', fontSize: 12, fontWeight: '800' as const, textAlign: 'right' as const },
  input: { minHeight: 46, borderRadius: 13, borderWidth: 1, borderColor: '#34415A', backgroundColor: '#10141C', color: '#FFFFFF', paddingHorizontal: 13, paddingVertical: 10, textAlign: 'right' as const, writingDirection: 'rtl' as const },
  primaryButton: { minHeight: 48, borderRadius: 14, alignItems: 'center' as const, justifyContent: 'center' as const, paddingHorizontal: 15, paddingVertical: 12 },
  primaryButtonText: { color: '#071014', fontSize: 13, fontWeight: '900' as const },
  entry: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, padding: 13, borderRadius: 14, backgroundColor: '#141923', borderWidth: 1, borderColor: '#273247' },
  entryTitle: { color: '#F2F5FC', fontSize: 12, fontWeight: '800' as const, textAlign: 'right' as const },
  entryDate: { color: '#77849A', fontSize: 10, textAlign: 'right' as const },
  entryValue: { color: '#AFC5FF', fontSize: 16, fontWeight: '900' as const },
  info: { padding: 14, borderRadius: 15, backgroundColor: '#141B27', borderWidth: 1, borderColor: '#34415A', gap: 8 },
  chips: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 8, justifyContent: 'flex-end' as const, alignItems: 'center' as const },
  chip: { paddingHorizontal: 13, paddingVertical: 10, borderRadius: 13, backgroundColor: '#171C27', borderWidth: 1, borderColor: '#30394B' },
  breathCircle: { minHeight: 170, borderRadius: 100, borderWidth: 2, backgroundColor: '#0C211F', alignItems: 'center' as const, justifyContent: 'center' as const, gap: 9, marginVertical: 8 },
};
