import React, { useState } from 'react';
import { ActivityIndicator, Alert, Linking, TextInput, TouchableOpacity, View } from 'react-native';
import * as Location from 'expo-location';
import { EzraFontText as Text, EzraFontTextInput as EzraInput } from './EzraFont';

type Place = { id: number; name: string; admin1?: string; country?: string; latitude: number; longitude: number };
type Weather = { temperature_2m: number; apparent_temperature: number; relative_humidity_2m: number; wind_speed_10m: number; weather_code: number; is_day: number };\ntype PrayerTimes = { Fajr: string; Dhuhr: string; Asr: string; Maghrib: string; Isha: string };

const weatherLabel = (code: number) => {
  if (code === 0) return 'سماء صافية';
  if ([1, 2].includes(code)) return 'غائم جزئياً';
  if (code === 3) return 'غائم';
  if ([45, 48].includes(code)) return 'ضباب';
  if ([51, 53, 55, 56, 57].includes(code)) return 'رذاذ';
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'أمطار';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'ثلوج';
  if ([95, 96, 99].includes(code)) return 'عواصف رعدية';
  return 'حالة جوية متغيرة';
};

export default function PhoneServicesHub() {
  const [placeName, setPlaceName] = useState('موقعك الحالي');
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [weather, setWeather] = useState<Weather | null>(null);\n  const [prayerTimes, setPrayerTimes] = useState<PrayerTimes | null>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [places, setPlaces] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);

  const loadPrayerTimes = async (latitude: number, longitude: number) => {
    const now = new Date();
    const date = String(now.getDate()).padStart(2, '0') + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + now.getFullYear();
    const response = await fetch('https://api.aladhan.com/v1/timings/' + date + '?latitude=' + latitude + '&longitude=' + longitude + '&method=3');
    if (!response.ok) throw new Error('prayer');
    const result = await response.json();
    const timings = result?.data?.timings;
    if (!timings?.Fajr || !timings?.Dhuhr || !timings?.Asr || !timings?.Maghrib || !timings?.Isha) throw new Error('prayer');
    setPrayerTimes({ Fajr: timings.Fajr, Dhuhr: timings.Dhuhr, Asr: timings.Asr, Maghrib: timings.Maghrib, Isha: timings.Isha });
  };

  const loadWeather = async (latitude: number, longitude: number) => {
    const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + latitude + '&longitude=' + longitude + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day&timezone=auto';
    const response = await fetch(url);
    if (!response.ok) throw new Error('weather');
    const result = await response.json();
    if (!result?.current) throw new Error('weather');
    setWeather(result.current as Weather);
    setCoords({ latitude, longitude });
  };

  const useCurrentLocation = async () => {
    setBusy(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        Alert.alert('إذن الموقع', 'اسمحي لـ EZRA باستخدام موقعك أثناء استعمال التطبيق لعرض الطقس وفتح الخرائط. يمكنك أيضاً البحث عن مدينة يدوياً.');
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { latitude, longitude } = position.coords;
      const address = await Location.reverseGeocodeAsync({ latitude, longitude }).catch(() => []);
      const first = address[0];
      setPlaceName([first?.district || first?.city || first?.region, first?.country].filter(Boolean).join('، ') || 'موقعك الحالي');
      await loadWeather(latitude, longitude);\n      await loadPrayerTimes(latitude, longitude).catch(() => setPrayerTimes(null));
    } catch {
      Alert.alert('تعذّر تحديد الموقع', 'تأكدي من تفعيل خدمة الموقع والاتصال بالإنترنت، ثم حاولي مجدداً.');
    } finally {
      setBusy(false);
    }
  };

  const searchPlaces = async () => {
    if (query.trim().length < 2) { Alert.alert('البحث عن مكان', 'اكتبي حرفين على الأقل.'); return; }
    setSearching(true);
    try {
      const url = 'https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(query.trim()) + '&count=6&language=ar&format=json';
      const response = await fetch(url);
      if (!response.ok) throw new Error('search');
      const result = await response.json();
      setPlaces(Array.isArray(result.results) ? result.results : []);
      if (!result.results?.length) Alert.alert('لم نجد نتائج', 'جرّبي اسماً آخر أو أضيفي اسم البلد.');
    } catch {
      Alert.alert('تعذّر البحث', 'تحققي من اتصال الإنترنت ثم أعيدي المحاولة.');
    } finally {
      setSearching(false);
    }
  };

  const choosePlace = async (place: Place) => {
    setBusy(true);
    setPlaceName([place.name, place.admin1, place.country].filter(Boolean).join('، '));
    setPlaces([]);
    try { await loadWeather(place.latitude, place.longitude); await loadPrayerTimes(place.latitude, place.longitude).catch(() => setPrayerTimes(null)); }
    catch { Alert.alert('الطقس غير متاح', 'تعذّر جلب الطقس لهذا المكان حالياً.'); }
    finally { setBusy(false); }
  };

  const openMap = (latitude?: number, longitude?: number, search?: string) => {
    const destination = latitude != null && longitude != null ? latitude + ',' + longitude : encodeURIComponent(search || '');
    const url = latitude != null && longitude != null
      ? 'https://www.google.com/maps/search/?api=1&query=' + destination
      : 'https://www.google.com/maps/search/?api=1&query=' + destination;
    Linking.openURL(url).catch(() => Alert.alert('تعذّر فتح الخرائط', 'تأكدي من وجود متصفح أو تطبيق خرائط.'));
  };

  const openNearby = () => {
    if (coords) openMap(coords.latitude, coords.longitude, undefined);
    else openMap(undefined, undefined, 'أماكن قريبة من ' + (placeName === 'موقعك الحالي' ? 'موقعي' : placeName));
  };

  return (
    <View style={{ gap: 14, paddingBottom: 25 }}>
      <View style={styles.hero}>
        <Text style={styles.heroEyebrow}>EZRA · LOCATION & WEATHER</Text>
        <Text style={styles.heroTitle}>العالم من حولك</Text>
        <Text style={styles.muted}>الطقس والمواقع والخرائط، مع طلب إذن الموقع فقط عند اختيارك استخدام موقعك الحالي.</Text>
        <TouchableOpacity onPress={useCurrentLocation} disabled={busy} style={styles.locationButton}>
          {busy ? <ActivityIndicator color="#07130D"/> : <Text style={styles.locationButtonText}>⌖  استخدم موقعي الحالي</Text>}
        </TouchableOpacity>
        <Text style={styles.placeName}>{placeName}</Text>
      </View>

      <View style={styles.weatherCard}>
        <View style={styles.cardHeading}>
          <Text style={styles.cardTitle}>الطقس الآن</Text>
          <Text style={styles.weatherIcon}>{weather?.weather_code != null && [61,63,65,80,81,82].includes(weather.weather_code) ? '☂' : weather?.weather_code != null && [95,96,99].includes(weather.weather_code) ? 'ϟ' : '☼'}</Text>
        </View>
        {weather ? (
          <>
            <Text style={styles.temperature}>{Math.round(weather.temperature_2m)}°</Text>
            <Text style={styles.weatherDescription}>{weatherLabel(weather.weather_code)}</Text>
            <View style={styles.metrics}>
              <Text style={styles.metric}>الإحساس {Math.round(weather.apparent_temperature)}°</Text>
              <Text style={styles.metric}>الرطوبة {weather.relative_humidity_2m}%</Text>
              <Text style={styles.metric}>الرياح {Math.round(weather.wind_speed_10m)} كم/س</Text>
            </View>
          </>
        ) : <Text style={styles.muted}>اختاري موقعك الحالي أو ابحثي عن مدينة لعرض حالة الطقس.</Text>}
        <Text style={styles.source}>المصدر: Open-Meteo · توقعات الطقس</Text>
      </View>

      <View style={styles.prayerCard}>
        <Text style={styles.cardTitle}>مواقيت الصلاة اليوم</Text>
        {prayerTimes ? (
          <View style={styles.prayerGrid}>
            {([{ key: 'Fajr', label: 'الفجر' }, { key: 'Dhuhr', label: 'الظهر' }, { key: 'Asr', label: 'العصر' }, { key: 'Maghrib', label: 'المغرب' }, { key: 'Isha', label: 'العشاء' }] as const).map(item => (
              <View key={item.key} style={styles.prayerItem}>
                <Text style={styles.prayerLabel}>{item.label}</Text>
                <Text style={styles.prayerTime}>{prayerTimes[item.key]}</Text>
              </View>
            ))}
          </View>
        ) : <Text style={styles.muted}>حددي موقعك أو اختاري مدينة لعرض مواقيت اليوم.</Text>}
        <Text style={styles.source}>الحساب: طريقة 3 · قد تختلف الدقائق عن توقيت المسجد المحلي، ويمكن مطابقتها مع الجهة الرسمية في منطقتك.</Text>
      </View>

      <View style={styles.searchCard}>
        <Text style={styles.cardTitle}>ابحثي عن مدينة أو مكان</Text>
        <EzraInput value={query} onChangeText={setQuery} placeholder="مثلاً: وهران، الجزائر" placeholderTextColor="#778195" returnKeyType="search" onSubmitEditing={searchPlaces} style={styles.input}/>
        <TouchableOpacity onPress={searchPlaces} disabled={searching} style={styles.searchButton}>
          {searching ? <ActivityIndicator color="#FFFFFF"/> : <Text style={styles.searchButtonText}>بحث عن الأماكن</Text>}
        </TouchableOpacity>
        {places.map(place => (
          <TouchableOpacity key={place.id} onPress={() => choosePlace(place)} style={styles.placeRow}>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={styles.placeTitle}>{place.name}</Text>
              <Text style={styles.muted}>{[place.admin1, place.country].filter(Boolean).join('، ')}</Text>
            </View>
            <Text style={styles.placeArrow}>←</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.mapCard}>
        <Text style={styles.cardTitle}>الخرائط والأماكن القريبة</Text>
        <Text style={styles.muted}>افتحي Google Maps للبحث عن المطاعم والمتاجر والخدمات القريبة أو لاستكشاف المكان المحدد.</Text>
        <TouchableOpacity onPress={openNearby} style={styles.mapButton}><Text style={styles.mapButtonText}>⌖  استكشاف الأماكن القريبة</Text></TouchableOpacity>
        {coords ? <TouchableOpacity onPress={() => openMap(coords.latitude, coords.longitude)} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>فتح موقعي على الخريطة</Text></TouchableOpacity> : null}
      </View>
      <Text style={styles.privacy}>الخصوصية: لا يُطلب موقعك إلا بعد ضغط زر الموقع، ولا نفعّل تتبع الخلفية. بيانات الطقس تُجلب من Open-Meteo.</Text>
    </View>
  );
}

const styles = {
  hero: { padding: 17, borderRadius: 20, backgroundColor: '#15151B', borderWidth: 1, borderColor: '#8B333D', gap: 9 },
  heroEyebrow: { color: '#D58B91', fontSize: 9, letterSpacing: 1.5, textAlign: 'right' as const },
  heroTitle: { color: '#FFFFFF', fontSize: 21, fontWeight: '900' as const, textAlign: 'right' as const },
  muted: { color: '#9AA3B3', fontSize: 11, lineHeight: 18, textAlign: 'right' as const },
  locationButton: { minHeight: 46, borderRadius: 13, backgroundColor: '#35CDAA', alignItems: 'center' as const, justifyContent: 'center' as const, padding: 10 },
  locationButtonText: { color: '#07130D', fontSize: 13, fontWeight: '900' as const },
  placeName: { color: '#E8C5C8', fontSize: 11, textAlign: 'right' as const },
  weatherCard: { padding: 17, borderRadius: 19, backgroundColor: '#111B2A', borderWidth: 1, borderColor: '#3E6FAE', gap: 8 },
  cardHeading: { flexDirection: 'row-reverse' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const },
  cardTitle: { color: '#F5F7FC', fontSize: 14, fontWeight: '900' as const, textAlign: 'right' as const },
  weatherIcon: { color: '#78B7FF', fontSize: 28 },
  temperature: { color: '#FFFFFF', fontSize: 46, fontWeight: '300' as const, textAlign: 'right' as const },
  weatherDescription: { color: '#A9CEFF', fontSize: 14, fontWeight: '800' as const, textAlign: 'right' as const },
  metrics: { flexDirection: 'row-reverse' as const, flexWrap: 'wrap' as const, justifyContent: 'space-between' as const, gap: 8, marginTop: 5 },
  metric: { color: '#D4DEEC', fontSize: 10 },
  source: { color: '#71839A', fontSize: 9, textAlign: 'right' as const, marginTop: 4 },
  prayerCard: { padding: 15, borderRadius: 18, backgroundColor: '#1E1B12', borderWidth: 1, borderColor: '#B89A45', gap: 10 },
  prayerGrid: { flexDirection: 'row-reverse' as const, flexWrap: 'wrap' as const, justifyContent: 'space-between' as const, gap: 9 },
  prayerItem: { minWidth: '29%' as const, padding: 10, borderRadius: 12, backgroundColor: '#302817', alignItems: 'center' as const, gap: 5 },
  prayerLabel: { color: '#E6D69A', fontSize: 10, fontWeight: '700' as const },
  prayerTime: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' as const },
  searchCard: { padding: 15, borderRadius: 18, backgroundColor: '#17171D', borderWidth: 1, borderColor: '#55506D', gap: 10 },
  input: { minHeight: 45, borderRadius: 12, borderWidth: 1, borderColor: '#414052', backgroundColor: '#0D0D12', color: '#FFFFFF', paddingHorizontal: 12, textAlign: 'right' as const, writingDirection: 'rtl' as const },
  searchButton: { minHeight: 43, borderRadius: 12, backgroundColor: '#7960C8', alignItems: 'center' as const, justifyContent: 'center' as const },
  searchButtonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' as const },
  placeRow: { flexDirection: 'row-reverse' as const, alignItems: 'center' as const, padding: 12, borderRadius: 12, backgroundColor: '#22202D', gap: 10 },
  placeTitle: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' as const, textAlign: 'right' as const },
  placeArrow: { color: '#B9A5FF', fontSize: 19 },
  mapCard: { padding: 15, borderRadius: 18, backgroundColor: '#102521', borderWidth: 1, borderColor: '#39B99B', gap: 10 },
  mapButton: { minHeight: 45, borderRadius: 12, backgroundColor: '#38CBAA', alignItems: 'center' as const, justifyContent: 'center' as const },
  mapButtonText: { color: '#07140F', fontSize: 12, fontWeight: '900' as const },
  secondaryButton: { minHeight: 42, borderRadius: 12, borderWidth: 1, borderColor: '#39B99B', alignItems: 'center' as const, justifyContent: 'center' as const },
  secondaryButtonText: { color: '#80E5CF', fontSize: 11, fontWeight: '800' as const },
  privacy: { color: '#7E899B', fontSize: 10, lineHeight: 17, textAlign: 'right' as const },
};
