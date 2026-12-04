import { install } from 'react-native-quick-crypto';

// Install WebCrypto before Supabase and any other module that may access
// crypto.subtle during module initialization.
try {
  install();
} catch (error) {
  console.warn('EZRA WebCrypto bootstrap could not be installed:', error);
}
