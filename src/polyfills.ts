import 'zone.js';

// Polyfill para Android/WebView antiguos (Vivo, etc.)
if (typeof (window as any).globalThis === 'undefined') {
  (window as any).globalThis = window;
}

