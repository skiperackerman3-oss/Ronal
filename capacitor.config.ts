import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.centroamerica.manager',
  appName: 'Centroamérica Manager',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
