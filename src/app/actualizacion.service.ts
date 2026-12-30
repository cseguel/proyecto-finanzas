import { Injectable, NgZone } from '@angular/core';

interface VersionPublicada {
  version: string;
  numero?: string;
  archivos?: { url: string; bytes: number }[];
}

const VERSION_KEY = 'napp-version';
const NUMERO_KEY = 'napp-numero';
const INTENTO_KEY = 'napp-version-intentada';

/**
 * Mantiene la app en la última versión publicada.
 *
 * Al abrir o volver a la app compara la versión en uso (window.__APP_VERSION__)
 * con /version.json. Si hay una nueva, descarga sus archivos mostrando el avance
 * y recién entonces recarga. Si hay algo a medio escribir, solo ofrece actualizar.
 */
@Injectable({ providedIn: 'root' })
export class ActualizacionService {
  /** Hay una versión nueva y se espera a que la persona decida aplicarla. */
  pendiente = false;
  /** La app acaba de abrir en una versión distinta a la anterior. */
  recienActualizada = false;

  /** Número que ve la persona, por ejemplo 3.2.0. */
  readonly numero: string = (window as any).__APP_NUMERO__ ?? '';
  estado: 'sin-revisar' | 'buscando' | 'al-dia' | 'pendiente' | 'sin-conexion' = 'sin-revisar';

  private readonly enUso: string = (window as any).__APP_VERSION__ ?? '';
  readonly activa = !!this.enUso && !this.enUso.startsWith('__');
  private nueva: VersionPublicada | null = null;
  private descargando = false;

  constructor(private zone: NgZone) {}

  iniciar(): void {
    if (!this.activa) return;
    const anterior = localStorage.getItem(VERSION_KEY);
    const numeroAnterior = localStorage.getItem(NUMERO_KEY);
    localStorage.setItem(VERSION_KEY, this.enUso);
    localStorage.setItem(NUMERO_KEY, this.numero);
    // Si solo cambiaron los precios el número es el mismo y no hace falta avisar
    if (anterior && anterior !== this.enUso && numeroAnterior !== this.numero) {
      this.recienActualizada = true;
      setTimeout(() => (this.recienActualizada = false), 5000);
    }
    this.revisar(true);
  }

  /** @param aplicar true al abrir o volver a la app; false mientras se está usando. */
  async revisar(aplicar: boolean): Promise<void> {
    if (!this.activa || this.descargando) return;
    this.estado = 'buscando';
    try {
      const res = await fetch('/version.json?_=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) throw new Error('version.json ' + res.status);
      const publicada: VersionPublicada = await res.json();
      if (!publicada?.version || publicada.version === this.enUso) {
        this.estado = 'al-dia';
        this.pendiente = false;
        return;
      }
      this.nueva = publicada;
      this.estado = 'pendiente';
      // Si ya se intentó y sigue la versión anterior, no insistir solo: evita recargar sin fin.
      const yaIntentada = sessionStorage.getItem(INTENTO_KEY) === publicada.version;
      if (aplicar && !yaIntentada && !this.hayAlgoEnCurso()) {
        await this.aplicar();
      } else {
        this.zone.run(() => (this.pendiente = true));
      }
    } catch {
      // La app sigue con la versión que tiene.
      this.estado = 'sin-conexion';
    }
  }

  async aplicar(): Promise<void> {
    if (!this.nueva || this.descargando) return;
    this.descargando = true;
    this.pendiente = false;
    this.mostrarPantalla('Descargando actualización…', 0);
    try {
      await this.descargar(this.nueva.archivos ?? []);
      sessionStorage.setItem(INTENTO_KEY, this.nueva.version);
      this.mostrarPantalla('Abriendo la nueva versión…', 100);
      await this.actualizarServiceWorker();
      window.location.reload();
    } catch {
      this.descargando = false;
      this.ocultarPantalla();
      this.zone.run(() => (this.pendiente = true));
    }
  }

  get textoEstado(): string {
    switch (this.estado) {
      case 'buscando': return 'Buscando actualizaciones…';
      case 'al-dia': return 'Tienes la última versión';
      case 'pendiente':
        return this.nueva?.numero && this.nueva.numero !== this.numero
          ? `Está disponible la versión ${this.nueva.numero}`
          : 'Hay una actualización disponible';
      case 'sin-conexion': return 'No pudimos comprobar si hay una versión nueva';
      default: return '';
    }
  }

  /** Quita la pantalla de inicio que viene en index.html. */
  ocultarPantalla(): void {
    if (this.descargando) return;
    document.getElementById('arranque')?.setAttribute('hidden', '');
  }

  private hayAlgoEnCurso(): boolean {
    const activo = document.activeElement;
    return !!document.querySelector('.sheet-wrap, .ng-dirty')
      || !!activo?.matches('input, textarea, select')
      || window.location.pathname.startsWith('/estado-cuenta'); // el PDF cargado se perdería
  }

  /** Los archivos quedan en la caché del navegador, así la recarga es inmediata. */
  private async descargar(archivos: { url: string; bytes: number }[]): Promise<void> {
    const total = archivos.reduce((s, a) => s + a.bytes, 0) || 1;
    const corte = new AbortController();
    const limite = setTimeout(() => corte.abort(), 90_000);
    let recibido = 0;
    try {
      await Promise.all(archivos.map(async ({ url }) => {
        const res = await fetch(url, { signal: corte.signal, cache: 'no-cache' });
        if (!res.ok || (res.headers.get('content-type') ?? '').includes('text/html')) {
          throw new Error('No se pudo descargar ' + url);
        }
        const lector = res.body?.getReader();
        if (!lector) { await res.arrayBuffer(); return; }
        for (;;) {
          const { done, value } = await lector.read();
          if (done) break;
          recibido += value.length;
          this.mostrarPantalla('Descargando actualización…', Math.min(100, Math.round((recibido / total) * 100)));
        }
      }));
    } finally {
      corte.abort(); // si uno falla, detener los demás
      clearTimeout(limite);
    }
  }

  /** No se desregistra: eso borraría también el registro de las notificaciones. */
  private async actualizarServiceWorker(): Promise<void> {
    if (!('serviceWorker' in navigator)) return;
    const espera = new Promise<void>(r => setTimeout(r, 3000));
    const reg = navigator.serviceWorker.getRegistration('/').then(r => r?.update()).then(() => {}).catch(() => {});
    await Promise.race([reg, espera]);
  }

  private mostrarPantalla(texto: string, porcentaje: number): void {
    const el = document.getElementById('arranque');
    if (!el || !this.descargando) return;
    el.removeAttribute('hidden');
    el.classList.add('con-avance');
    el.querySelector('.arranque-texto')!.textContent = `${texto} ${porcentaje}%`;
    (el.querySelector('.arranque-barra span') as HTMLElement).style.width = porcentaje + '%';
  }
}
