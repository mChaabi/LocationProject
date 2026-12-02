import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.tuempresa.autodrive',
  appName: 'AutoDrive',
  webDir: 'dist/locationFrontEnd/browser',          // the folder that contains index.html after the mobile build
  backgroundColor: '#0b1220',
  plugins: {
    SplashScreen: { launchAutoHide: true, launchShowDuration: 3000, backgroundColor: '#0b1220', showSpinner: false }
  }
};
export default config;