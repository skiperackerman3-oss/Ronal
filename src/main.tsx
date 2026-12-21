import React, { StrictMode, Component, ErrorInfo, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { Capacitor } from '@capacitor/core';
import { setupAndroidBackButton } from './native/setupAndroidBackButton';

function applyPlatformClasses(): void {
  if (typeof document === 'undefined') return;
  let isAndroid = false;
  try {
    isAndroid = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    isAndroid = false;
  }
  if (!isAndroid && typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('platform') === 'android' || (window as any).__CM_FORCE_ANDROID_PLATFORM__) {
      isAndroid = true;
    }
  }
  if (isAndroid) {
    document.documentElement.classList.add('platform-android');
  }
}

applyPlatformClasses();
import { bootstrapStorage } from './platform/bootstrapStorage';
import { BootSplash } from './components/common/BootSplash';
import { StorageErrorBanner } from './components/common/StorageErrorBanner';

class ErrorBoundary extends React.Component<{children: ReactNode}, {hasError: boolean, error: Error | null}> {
  state: {hasError: boolean, error: Error | null};
  props: {children: ReactNode};

  constructor(props: {children: ReactNode}) {
    super(props);
    this.state = { hasError: false, error: null };
    this.props = props;
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: 20, color: 'white', background: 'black', height: '100vh' }}>
          <h1>Something went wrong.</h1>
          <pre style={{ color: 'red' }}>{this.state.error?.toString()}</pre>
          <pre style={{ color: 'gray', fontSize: 12 }}>{this.state.error?.stack}</pre>
        </div>
      );
    }

    return this.props.children;
  }
}

const root = createRoot(document.getElementById('root')!);

root.render(
  <StrictMode>
    <BootSplash />
  </StrictMode>
);

async function boot(): Promise<void> {
  try {
    await bootstrapStorage();
  } catch (err) {
    console.error('[main] bootstrapStorage falló; se continúa con el adaptador web por defecto:', err);
  }

  setupAndroidBackButton();

  const { default: App } = await import('./App');

  root.render(
    <StrictMode>
      <ErrorBoundary>
        <App />
        <StorageErrorBanner />
      </ErrorBoundary>
    </StrictMode>
  );
}

void boot();
