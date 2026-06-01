import { enableProdMode } from '@angular/core';
import { platformBrowserDynamic } from '@angular/platform-browser-dynamic';
import { AppModule } from './app/app.module';
import { environment } from './environments/environment';

if (environment.production) {
  enableProdMode();
}

platformBrowserDynamic()
  .bootstrapModule(AppModule)
  .then(() => {
    // Registrar service worker PWA en producción
    if ('serviceWorker' in navigator && environment.production) {
      navigator.serviceWorker.register('/nuestrapp-sw.js').catch(() => {});
    }
  })
  .catch((err) => console.error(err));
