import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

/**
 * Basic Android hardware back-button handling.
 * No-op on Web so the browser build stays unchanged.
 */
export function setupAndroidBackButton(): void {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
    return;
  }

  void App.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) {
      window.history.back();
      return;
    }

    void App.minimizeApp();
  });
}
