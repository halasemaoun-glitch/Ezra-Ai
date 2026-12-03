import React, { useEffect, useState } from 'react';
import { registerRootComponent } from 'expo';
import { StyleSheet, Text, View } from 'react-native';

type RootApp = React.ComponentType;

function EzraStartupGuard() {
  const [Root, setRoot] = useState<RootApp | null>(null);
  const [startupError, setStartupError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const crypto = require('react-native-quick-crypto');
      crypto.install?.();
    } catch (error) {
      console.warn('EZRA: WebCrypto bridge unavailable; continuing startup.', error);
    }

    try {
      const App = require('./App').default as RootApp;
      setRoot(() => App);
    } catch (error) {
      const message = error instanceof Error
        ? `${error.name}: ${error.message}\n\n${error.stack ?? ''}`
        : String(error);
      console.error('EZRA startup failed while loading App:', error);
      setStartupError(message);
    }
  }, []);

  if (Root) return React.createElement(Root);

  return React.createElement(
    View,
    { style: styles.container },
    React.createElement(Text, { style: styles.title }, 'EZRA'),
    React.createElement(
      Text,
      { style: styles.subtitle },
      startupError ? 'تعذّر تشغيل التطبيق' : 'جارٍ تشغيل EZRA…'
    ),
    startupError
      ? React.createElement(Text, { selectable: true, style: styles.error }, startupError)
      : null
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#080609',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  title: {
    color: '#b65b78',
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: 5,
    marginBottom: 18,
  },
  subtitle: {
    color: '#f4e9ed',
    fontSize: 16,
    marginBottom: 18,
    textAlign: 'center',
  },
  error: {
    color: '#ffb7c8',
    fontSize: 11,
    lineHeight: 17,
    textAlign: 'left',
    width: '100%',
  },
});

registerRootComponent(EzraStartupGuard);
