import { Component, OnInit, OnDestroy, HostListener } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { FinanzasService } from './finanzas.service';
import { AuthService } from './auth.service';
import { NotificationService } from './notification.service';
import { BiometricService } from './biometric.service';
import { Firestore, collection, collectionData, query, where, doc, writeBatch } from '@angular/fire/firestore';
import { Subscription } from 'rxjs';
import { routeAnimations } from './route-animations';

export interface NavItem {
  id: string;
  label: string;
  icon: string;
  route: string;
  activeRoutes: string[];
  kathaOnly?: boolean;
}

export const ALL_NAV_ITEMS: NavItem[] = [
  { id: 'home',       label: 'Inicio',         icon: 'home',              route: '/home',       activeRoutes: ['/home'] },
  { id: 'finanzas',   label: 'Finanzas',       icon: 'credit_card',       route: '/finanzas',   activeRoutes: ['/finanzas', '/totales', '/cobranzas', '/estado-cuenta'] },
  { id: 'eventos',    label: 'Agenda',         icon: 'calendar_month',    route: '/eventos',    activeRoutes: ['/eventos', '/cumpleanos'] },
  { id: 'salud',      label: 'Salud',          icon: 'health_and_safety', route: '/salud',      activeRoutes: ['/salud'] },
  { id: 'seguros',    label: 'Seguros',        icon: 'verified_user',     route: '/seguros',    activeRoutes: ['/seguros'] },
  { id: 'cumpleanos', label: 'Cumplea\u00f1os', icon: 'cake',             route: '/cumpleanos', activeRoutes: ['/cumpleanos'] },
  { id: 'totales',    label: 'Resumen',        icon: 'bar_chart',         route: '/totales',    activeRoutes: ['/totales'] },
  { id: 'cobranzas',  label: 'Cobros',         icon: 'paid',              route: '/cobranzas',  activeRoutes: ['/cobranzas'] },
  { id: 'casanueva',  label: 'Nuevo hogar',    icon: 'chair',             route: '/casa-nueva', activeRoutes: ['/casa-nueva'] },
  { id: 'perfumes',   label: 'Perfumes',       icon: 'local_florist',     route: '/perfumes',   activeRoutes: ['/perfumes'], kathaOnly: true },
];

export interface MenuGroup {
  title: string;
  kathaOnly?: boolean;
  items: { label: string; icon: string; route: string }[];
}

/** Todas las secciones, agrupadas. La usan el menú "Más" y la barra lateral de escritorio. */
export const MENU_GROUPS: MenuGroup[] = [
  { title: 'Dinero', items: [
    { label: 'Mis finanzas',      icon: 'credit_card',  route: '/finanzas' },
    { label: 'Resumen',           icon: 'bar_chart',    route: '/totales' },
    { label: 'Cobros',            icon: 'paid',         route: '/cobranzas' },
    { label: 'Estados de cuenta', icon: 'receipt_long', route: '/estado-cuenta' },
  ] },
  { title: 'Perfumes', kathaOnly: true, items: [
    { label: 'Mi colección',       icon: 'local_florist', route: '/perfumes' },
    { label: 'Pedidos',            icon: 'shopping_cart', route: '/perfumes/pedidos' },
    { label: 'Resumen de pedidos', icon: 'payments',      route: '/perfumes/totales' },
    { label: 'Buscar perfume',     icon: 'search',        route: '/perfumes/buscar' },
  ] },
  { title: 'Agenda', items: [
    { label: 'Eventos',    icon: 'calendar_month', route: '/eventos' },
    { label: 'Cumpleaños', icon: 'cake',           route: '/cumpleanos' },
  ] },
  { title: 'Hogar', items: [
    { label: 'Salud',       icon: 'health_and_safety', route: '/salud' },
    { label: 'Seguros',     icon: 'verified_user',     route: '/seguros' },
    { label: 'Nuevo hogar', icon: 'chair',             route: '/casa-nueva' },
  ] },
];

// 30 minutos de inactividad → bloquear/cerrar sesión automáticamente
const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000;
const WARNING_BEFORE_MS     =  1 * 60 * 1000; // aviso 1 min antes
const LOCK_AFTER_BG_MS      =  2 * 60 * 1000; // bloquear si vuelve del fondo tras 2 min

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
  animations: [routeAnimations],
})
export class AppComponent implements OnInit, OnDestroy {
  menuOpen = false;
  profileMenuOpen = false;
  notifPanelOpen = false;

  // Banner de instalación PWA
  showInstallBanner = false;
  private installPromptEvent: any = null;
  private installBannerDismissKey = 'pwa-install-dismissed';
  customPhotoUrl = '';
  darkMode = false;
  locked = false;
  biometricSetupPending = false;
  private _systemDarkQuery: MediaQueryList | null = null;
  private _systemDarkListener: ((e: MediaQueryListEvent) => void) | null = null;
  private hiddenAt: number | null = null;
  private visibilityChangeHandler: () => void = () => {};
  private swUpdateInterval: any = null;

  // Nav personalizable
  navTabs: string[] = ['home', 'finanzas', 'eventos', 'salud'];
  customizeNavOpen = false;
  editingSlot = 0;

  notificaciones: any[] = [];
  private notifSub: Subscription | null = null;

  // Timeout de inactividad
  mostrarAvisoSesion = false;
  private timerLogout: any;
  private timerWarning: any;

  constructor(
    public finanzasService: FinanzasService,
    public authService: AuthService,
    public router: Router,
    private notificationService: NotificationService,
    private firestore: Firestore,
    public bioService: BiometricService,
  ) {}

  get pageTitle(): string {
    const url = this.router.url.split('?')[0];
    if (url.startsWith('/totales')) return 'Resumen';
    if (url.startsWith('/cobranzas')) return 'Cobros';
    if (url.startsWith('/eventos')) return 'Eventos';
    if (url.startsWith('/perfumes/pedidos')) return 'Pedidos';
    if (url.startsWith('/perfumes/buscar')) return 'Buscar perfume';
    if (url.startsWith('/perfumes/totales')) return 'Resumen de pedidos';
    if (url.startsWith('/perfumes')) return 'Perfumes';
    if (url.startsWith('/ingresar')) return 'Nuevo registro';
    if (url.startsWith('/estado-cuenta')) return 'Estado de cuenta';
    if (url.startsWith('/cumpleanos')) return 'Cumpleaños';
    if (url.startsWith('/salud')) return 'Salud';
    if (url.startsWith('/seguros')) return 'Seguros';
    if (url.startsWith('/finanzas')) return 'Mis finanzas';
    if (url.startsWith('/casa-nueva')) return 'Nuevo hogar';
    if (url.startsWith('/plantilla')) return 'Plantilla';
    if (url.startsWith('/home')) return 'NuestrApp';
    return 'Mis finanzas';
  }

  ngOnInit(): void {
    // Auto-actualizar la app cuando el Service Worker nuevo toma control
    if ('serviceWorker' in navigator) {
      let swRefreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!swRefreshing) {
          swRefreshing = true;
          window.location.reload();
        }
      });

      // Forzar chequeo de actualización al cargar y periódicamente.
      // Necesario porque en móvil la PWA instalada casi nunca hace una
      // navegación "fresca" (solo se resume desde background), por lo
      // que el navegador nunca revisa si hay una versión nueva del SW.
      this.checkForAppUpdate();
      this.swUpdateInterval = setInterval(() => this.checkAppVersion(), 15 * 60 * 1000);
    }

    // Verificación de versión independiente del Service Worker: en iOS (y en
    // algunos navegadores móviles) el ciclo de vida del SW ("controllerchange",
    // "update()") no siempre es confiable dentro de PWAs instaladas, por lo que
    // esta capa adicional compara la versión embebida en el HTML que se cargó
    // contra /version.json del servidor y fuerza una recarga completa si difieren.
    this.checkAppVersion();

    // Respetar preferencia guardada; si no hay, usar preferencia del sistema
    const saved = localStorage.getItem('finanzas-dark-mode');
    if (saved !== null) {
      this.darkMode = saved !== 'false';
    } else {
      this.darkMode = window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    this.applyDarkMode();

    // Escuchar cambios de tema del sistema (si no hay preferencia manual)
    this._systemDarkQuery = window.matchMedia('(prefers-color-scheme: dark)');
    this._systemDarkListener = (e: MediaQueryListEvent) => {
      if (localStorage.getItem('finanzas-dark-mode') === null) {
        this.darkMode = e.matches;
        this.applyDarkMode();
      }
    };
    this._systemDarkQuery.addEventListener('change', this._systemDarkListener);

    // Capturar evento de instalación PWA
    const dismissed = localStorage.getItem(this.installBannerDismissKey);
    if (!dismissed) {
      // Recuperar el evento si ya fue capturado en index.html antes de que Angular cargara
      const w = window as any;
      if (w.__pwaInstallPrompt) {
        this.installPromptEvent = w.__pwaInstallPrompt;
        this.showInstallBanner = true;
        w.__pwaInstallPrompt = null;
      }
      // También escuchar por si llega después
      window.addEventListener('beforeinstallprompt', (e: Event) => {
        e.preventDefault();
        this.installPromptEvent = e;
        this.showInstallBanner = true;
      });
    }
    // Ocultar banner si ya está instalado
    window.addEventListener('appinstalled', () => {
      this.showInstallBanner = false;
      this.installPromptEvent = null;
    });

    // Bloquear pantalla al volver del fondo después de 2 min
    this.visibilityChangeHandler = () => {
      if (document.hidden) {
        this.hiddenAt = Date.now();
      } else {
        // Al volver a primer plano, revisar si hay una versión nueva publicada
        this.checkAppVersion();
        this.checkForAppUpdate();

        const user = this.authService.getLoggedUser();
        if (this.hiddenAt && user &&
            Date.now() - this.hiddenAt > LOCK_AFTER_BG_MS &&
            this.bioService.isRegistered(user)) {
          this.locked = true;
        }
        this.hiddenAt = null;
      }
    };
    document.addEventListener('visibilitychange', this.visibilityChangeHandler);

    this.authService.loggedIn$.subscribe(loggedIn => {
      if (loggedIn) {
        this.iniciarTimerInactividad();
        const usuario = this.authService.getLoggedUser();
        if (usuario) {
          const perfil = this.authService.getPerfilDelUsuario(usuario);
          if (perfil) {
            this.finanzasService.setActiveProfile(perfil);
            this.loadNavTabs();
            this.subscribeToNotificaciones(perfil);
            // Redirigir al home según perfil
            const currentUrl = this.router.url;
            const esHomeGenerico = currentUrl === '/' || currentUrl.startsWith('/ingresar');
            if (esHomeGenerico) {
              this.router.navigate(['/home']);
            }
          }
          this.customPhotoUrl = localStorage.getItem(`finanzas-photo-${usuario}`) ?? '';
          // Escuchar notificaciones en primer plano
          this.notificationService.escucharForeground();
          // Bloquear al iniciar sesión si tiene huella registrada,
          // PERO no si acaba de autenticarse explícitamente en el login
          if (this.bioService.isRegistered(usuario) && !this.bioService.justSignedIn) {
            this.locked = true;
          }
          this.bioService.justSignedIn = false;
        }
      } else {
        this.customPhotoUrl = '';
        this.locked = false;
        this.detenerTimerInactividad();
        if (this.notifSub) { this.notifSub.unsubscribe(); this.notifSub = null; }
        this.notificaciones = [];
      }
    });
  }

  ngOnDestroy(): void {
    this.detenerTimerInactividad();
    if (this.notifSub) this.notifSub.unsubscribe();
    if (this._systemDarkQuery && this._systemDarkListener) {
      this._systemDarkQuery.removeEventListener('change', this._systemDarkListener);
    }
    document.removeEventListener('visibilitychange', this.visibilityChangeHandler);
    if (this.swUpdateInterval) clearInterval(this.swUpdateInterval);
  }

  // Pide al Service Worker que revise si hay una versión nueva en el servidor.
  // Si la encuentra, la instala en segundo plano y dispara 'controllerchange'
  // (ver listener arriba) que recarga la página automáticamente.
  private checkForAppUpdate(): void {
    navigator.serviceWorker.getRegistration().then(reg => reg?.update()).catch(() => {});
  }

  // Compara la versión embebida en el index.html que cargó esta sesión
  // (window.__APP_VERSION__, inyectada en cada build) contra /version.json,
  // que siempre se sirve fresco (headers no-cache). Si difieren, hay una
  // versión nueva publicada en el servidor y forzamos una recarga completa.
  // Esto cubre casos donde el Service Worker no se actualiza a tiempo
  // (frecuente en iOS/PWA instalada).
  private checkAppVersion(): void {
    const runningVersion = (window as any).__APP_VERSION__;
    if (!runningVersion || runningVersion === '__BUILD_DATE__') return; // build local/dev

    fetch('/version.json?_=' + Date.now(), { cache: 'no-store' })
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (data?.version && data.version !== runningVersion) {
          this.forceHardReload();
        }
      })
      .catch(() => {});
  }

  // Limpia caches del Service Worker y desregistra los workers antes de
  // recargar, para garantizar que la próxima carga sea 100% desde el servidor.
  private forceHardReload(): void {
    const cleanup: Promise<any>[] = [];
    if ('caches' in window) {
      cleanup.push(caches.keys().then(keys => Promise.all(keys.map(k => caches.delete(k)))));
    }
    if ('serviceWorker' in navigator) {
      cleanup.push(
        navigator.serviceWorker.getRegistrations().then(regs =>
          Promise.all(regs.map(r => r.unregister()))
        )
      );
    }
    Promise.all(cleanup)
      .catch(() => {})
      .finally(() => window.location.reload());
  }

  // ─── Inactividad ──────────────────────────────────────────────────────

  @HostListener('document:mousemove')
  @HostListener('document:keydown')
  @HostListener('document:touchstart')
  @HostListener('document:scroll')
  onUserActivity(): void {
    if (this.authService.isLoggedIn()) {
      this.mostrarAvisoSesion = false;
      this.iniciarTimerInactividad();
    }
  }

  private iniciarTimerInactividad(): void {
    this.detenerTimerInactividad();
    this.timerWarning = setTimeout(() => {
      this.mostrarAvisoSesion = true;
    }, INACTIVITY_TIMEOUT_MS - WARNING_BEFORE_MS);
    this.timerLogout = setTimeout(() => {
      const user = this.authService.getLoggedUser();
      if (user && this.bioService.isRegistered(user)) {
        // Biométrico activo: bloquear la pantalla en vez de cerrar sesión
        this.locked = true;
        this.mostrarAvisoSesion = false;
        // Si no desbloquea en 5 min, cerrar sesión definitivamente
        this.timerLogout = setTimeout(() => this.logout(), 5 * 60 * 1000);
      } else {
        this.logout();
      }
    }, INACTIVITY_TIMEOUT_MS);
  }

  private detenerTimerInactividad(): void {
    clearTimeout(this.timerWarning);
    clearTimeout(this.timerLogout);
    this.mostrarAvisoSesion = false;
  }

  seguirActivo(): void {
    this.mostrarAvisoSesion = false;
    this.iniciarTimerInactividad();
  }

  get activeProfile(): string {
    return this.finanzasService.getActiveProfile();
  }

  get profilePhoto(): string {
    if (this.customPhotoUrl) return this.customPhotoUrl;
    return this.activeProfile === 'Carlos Seguel' ? 'assets/carlos.jpg' : 'assets/kathy.jpg';
  }

  get profileObjectPos(): string {
    if (this.customPhotoUrl) return 'object-center';
    return this.activeProfile !== 'Carlos Seguel' ? 'object-top' : 'object-center';
  }

  toggleMenu(): void {
    this.menuOpen = !this.menuOpen;
    if (this.menuOpen) this.profileMenuOpen = false;
  }

  toggleDarkMode(): void {
    this.darkMode = !this.darkMode;
    // Guardar preferencia manual; null significaría "seguir al sistema"
    localStorage.setItem('finanzas-dark-mode', String(this.darkMode));
    this.applyDarkMode();
  }

  resetDarkModeToSystem(): void {
    localStorage.removeItem('finanzas-dark-mode');
    this.darkMode = window.matchMedia('(prefers-color-scheme: dark)').matches;
    this.applyDarkMode();
  }

  private applyDarkMode(): void {
    document.documentElement.classList.toggle('dark', this.darkMode);
    document.querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', this.darkMode ? '#110e15' : '#f6f4f8');
  }

  closeMenu(): void {
    this.menuOpen = false;
  }

  toggleProfileMenu(): void {
    this.profileMenuOpen = !this.profileMenuOpen;
    if (this.profileMenuOpen) this.menuOpen = false;
  }

  closeProfileMenu(): void {
    this.profileMenuOpen = false;
  }

  onPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) return;
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      const user = this.authService.getLoggedUser();
      if (user) {
        localStorage.setItem(`finanzas-photo-${user}`, base64);
        this.customPhotoUrl = base64;
      }
      this.profileMenuOpen = false;
      input.value = '';
    };
    reader.readAsDataURL(input.files[0]);
  }

  private subscribeToNotificaciones(perfil: string): void {
    if (this.notifSub) this.notifSub.unsubscribe();
    const q = query(
      collection(this.firestore, 'notificaciones'),
      where('para', '==', perfil)
    );
    this.notifSub = (collectionData(q, { idField: 'id' }) as any).subscribe((notifs: any[]) => {
      this.notificaciones = notifs
        .sort((a, b) => (b.creadoEn?.seconds ?? 0) - (a.creadoEn?.seconds ?? 0))
        .slice(0, 50);
    });
  }

  get notifNoLeidas(): number {
    return this.notificaciones.filter(n => !n.leido).length;
  }

  toggleNotifPanel(): void {
    this.notifPanelOpen = !this.notifPanelOpen;
    if (this.notifPanelOpen) {
      this.menuOpen = false;
      this.profileMenuOpen = false;
      this.marcarTodasLeidas();
    }
  }

  async marcarTodasLeidas(): Promise<void> {
    const noLeidas = this.notificaciones.filter(n => !n.leido);
    if (noLeidas.length === 0) return;
    const batch = writeBatch(this.firestore);
    noLeidas.forEach(n => {
      batch.update(doc(this.firestore, 'notificaciones', n['id']), { leido: true });
    });
    await batch.commit();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (!target.closest('#nav-menu-container, #nav-menu-sheet')) this.menuOpen = false;
    if (!target.closest('#profile-menu-container')) this.profileMenuOpen = false;
    if (!target.closest('#notif-container')) this.notifPanelOpen = false;
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    // Cierra la hoja abierta en cualquier pantalla, igual que tocar fuera de ella
    const fondos = document.querySelectorAll<HTMLElement>('.sheet-scrim');
    fondos[fondos.length - 1]?.click();
    this.closeMenu();
    this.profileMenuOpen = false;
    this.notifPanelOpen = false;
    this.customizeNavOpen = false;
  }

  get menuGroups(): MenuGroup[] {
    return MENU_GROUPS.filter(g => !g.kathaOnly || this.activeProfile === 'Katherine San Cristobal');
  }

  notifIcon(tipo: string): string {
    const iconos: Record<string, string> = { cobro: 'paid', evento: 'calendar_month', nota: 'sticky_note_2', gps: 'location_on' };
    return iconos[tipo] ?? 'notifications';
  }

  // ─── Nav personalizable ─────────────────────────────────────────────────

  getNavItem(id: string): NavItem | null {
    return ALL_NAV_ITEMS.find(i => i.id === id) ?? null;
  }

  isTabActive(item: NavItem | null): boolean {
    if (!item) return false;
    return item.activeRoutes.some(r => this.router.url.startsWith(r));
  }

  get availableNavItems(): NavItem[] {
    return ALL_NAV_ITEMS.filter(i => !i.kathaOnly || this.activeProfile === 'Katherine San Cristobal');
  }

  loadNavTabs(): void {
    const profile = this.finanzasService.getActiveProfile();
    const saved = localStorage.getItem(`navTabs-${profile}`);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length === 4) {
          this.navTabs = parsed;
          return;
        }
      } catch {}
    }
    // Defaults por perfil
    this.navTabs = profile === 'Katherine San Cristobal'
      ? ['home', 'perfumes', 'eventos', 'salud']
      : ['home', 'finanzas', 'eventos', 'salud'];
  }

  saveNavTabs(): void {
    const profile = this.finanzasService.getActiveProfile();
    localStorage.setItem(`navTabs-${profile}`, JSON.stringify(this.navTabs));
  }

  getRouteState(outlet: RouterOutlet): string {
    if (!outlet?.isActivated) return 'page';
    return outlet?.activatedRouteData?.['animation'] ?? outlet?.activatedRoute?.snapshot?.url?.[0]?.path ?? 'page';
  }

  openCustomizeNav(): void {
    this.editingSlot = 0;
    this.customizeNavOpen = true;
    this.closeMenu();
  }

  pickNavItem(id: string): void {
    const newTabs = [...this.navTabs];
    newTabs[this.editingSlot] = id;
    this.navTabs = newTabs;
    this.saveNavTabs();
    if (this.editingSlot < 3) this.editingSlot++;
  }

  logout(): void {
    this.locked = false;
    this.detenerTimerInactividad();
    this.authService.logout();
    this.menuOpen = false;
    this.profileMenuOpen = false;
  }

  // ─── Biométrico ───────────────────────────────────────────────────────

  get biometricEnabled(): boolean {
    const user = this.authService.getLoggedUser();
    return user ? this.bioService.isRegistered(user) : false;
  }

  async toggleBiometric(): Promise<void> {
    const user = this.authService.getLoggedUser();
    if (!user) return;
    if (this.biometricEnabled) {
      this.bioService.unregister(user);
    } else {
      this.biometricSetupPending = true;
      await this.bioService.register(user);
      this.biometricSetupPending = false;
    }
    this.profileMenuOpen = false;
  }

  onUnlocked(): void {
    this.locked = false;
    this.iniciarTimerInactividad();
  }

  async installApp(): Promise<void> {
    if (!this.installPromptEvent) return;
    this.installPromptEvent.prompt();
    await this.installPromptEvent.userChoice;
    this.showInstallBanner = false;
    this.installPromptEvent = null;
  }

  dismissInstallBanner(): void {
    this.showInstallBanner = false;
    localStorage.setItem(this.installBannerDismissKey, '1');
  }
}
