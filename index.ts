import React, { useEffect, useState } from 'react';
import { registerRootComponent } from 'expo';
import { StyleSheet, Text, View } from 'react-native';

type RootApp = React.ComponentType;

/**
 * Temporary startup diagnostics: attach the registration stack to any
 * synchronous useEffect failure so the failing effect can be identified.
 * The original React behavior and cleanup return value are preserved.
 */
function installEzraEffectDiagnostics() {
  const ReactAny = React as any;
  if (ReactAny.__ezraEffectDiagnosticsInstalled) return;
  const originalUseEffect = ReactAny.useEffect;
  ReactAny.useEffect = (create: () => unknown, deps?: React.DependencyList) => {
    const registrationStack = new Error('EZRA effect registered here').stack ?? '';
    return originalUseEffect(() => {
      try {
        return create() as ReturnType<typeof originalUseEffect>;
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        const wrapped = new Error(`EZRA useEffect failed: ${detail}\\n\\nEffect registration stack:\\n${registrationStack}`);
        console.error(wrapped);
        throw wrapped;
      }
    }, deps);
  };
  ReactAny.__ezraEffectDiagnosticsInstalled = true;
}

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
      installEzraEffectDiagnostics();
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
