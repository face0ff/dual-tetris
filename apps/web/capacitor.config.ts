import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'win.sonicvamp.neonwaveduel',
  appName: 'Neon Wave Duel',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#060913',
    allowMixedContent: false,
  },
};

export default config;
