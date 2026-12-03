import { registerRootComponent } from 'expo';
import { install } from 'react-native-quick-crypto';

// WebCrypto improves Supabase compatibility. A native crypto bridge failure
// must not prevent the entire application from starting.
try {
  install();
} catch (error) {
  console.warn('EZRA: optional WebCrypto installation failed; continuing startup.', error);
}

// Load App only after attempting the crypto installation.
const App = require('./App').default;

registerRootComponent(App);
