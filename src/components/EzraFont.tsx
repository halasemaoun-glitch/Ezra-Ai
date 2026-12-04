import React from 'react';
import {
  Platform,
  StyleSheet,
  Text as NativeText,
  TextInput as NativeTextInput,
} from 'react-native';

type EzraTextStyle = React.ComponentProps<typeof NativeText>['style'];

function resolveEzraFontFamily(style: EzraTextStyle) {
  if (Platform.OS === 'ios') return 'System';
  const weight = StyleSheet.flatten(style)?.fontWeight;
  const numericWeight = weight === 'bold' ? 700 : Number(weight || 400);
  if (numericWeight >= 700) return 'NotoSansArabic_700Bold';
  if (numericWeight >= 600) return 'NotoSansArabic_600SemiBold';
  if (numericWeight >= 500) return 'NotoSansArabic_500Medium';
  return 'NotoSansArabic_400Regular';
}

/** Shared platform-aware typography for every EZRA screen and input. */
export function EzraFontText(props: React.ComponentProps<typeof NativeText>) {
  return (
    <NativeText
      {...props}
      style={[props.style, { fontFamily: resolveEzraFontFamily(props.style) }]}
    />
  );
}

export function EzraFontTextInput(props: React.ComponentProps<typeof NativeTextInput>) {
  return (
    <NativeTextInput
      {...props}
      style={[props.style, { fontFamily: resolveEzraFontFamily(props.style) }]}
    />
  );
}
