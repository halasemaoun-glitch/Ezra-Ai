import { registerRootComponent } from 'expo';
import App from './App';

// Use Expo's standard static root registration. The app and its default export
// are resolved by Metro at bundle time, not by a deferred runtime require.
registerRootComponent(App);
