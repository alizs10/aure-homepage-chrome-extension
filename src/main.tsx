import './init';
import { scan } from 'react-scan';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { z } from 'zod';
import Wrappers from './Wrappers.tsx';
import App from './App.tsx';
import './index.css';
import { preloadFaviconCache } from './lib/favicon';
import { LOCAL_STORAGE_KEYS } from './constants/storage_keys';
import type { Theme } from './types';

declare global {
  interface Window {
    __aureSwappingTab?: boolean;
    __aureSwapSkipped?: boolean;
    __aureMountApp?: () => void;
  }
}

// Configure Zod for strict Content Security Policy (skips new Function() JIT eval probe)
z.config({ jitless: true });

if (import.meta.env.DEV) {
  scan({
    enabled: true,
  });
}

// Ensure theme class is synced even if preboot.js didn't run (e.g., non-HTML entry)
const cachedTheme = localStorage.getItem(LOCAL_STORAGE_KEYS.theme) as Theme | null;
const initialIsDark =
  cachedTheme === 'dark' ||
  ((!cachedTheme || cachedTheme === 'system') &&
    window.matchMedia('(prefers-color-scheme: dark)').matches);
document.documentElement.classList.toggle('dark', initialIsDark);

let hasMounted = false;
const mountApp = () => {
  if (hasMounted) return;
  hasMounted = true;
  document.documentElement.style.backgroundColor = '';

  // Preload cached favicons into memory for instant synchronous rendering
  preloadFaviconCache();

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Wrappers>
        <App />
      </Wrappers>
    </StrictMode>,
  );
};

if (window.__aureSwappingTab && !window.__aureSwapSkipped) {
  window.__aureMountApp = mountApp;
} else {
  mountApp();
}