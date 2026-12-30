import { Component, OnInit, OnDestroy, HostListener } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { FinanzasService } from './finanzas.service';
import { AuthService } from './auth.service';
import { NotificationService } from './notification.service';
import { FijosService } from './fijos.service';
import { ActualizacionService } from './actualizacion.service';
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
  { id: 'finanzas',   label: 'Finanzas',       icon: 'credit_card',       route: '/finanzas',   activeRoutes: ['/finanzas', '/totales', '/cobranzas', '/fijos'] },
  { id: 'eventos',    label: 'Agenda',         icon: 'calendar_month',    route: '/eventos',    activeRoutes: ['/eventos', '/cumpleanos'] },
  { id: 'salud',      label: 'Salud',          icon: 'health_and_safety', route: '/salud',      activeRoutes: ['/salud'] },
  { id: 'seguros',    label: 'Seguros',        icon: 'verified_user',     route: '/seguros',    activeRoutes: ['/seguros'] },
  { id: 'supermercado', label: 'Súper',        icon: 'shopping_basket',   route: '/supermercado', activeRoutes: ['/supermercado'] },
  { id: 'cumpleanos', label: 'Cumplea\u00f1os', icon: 'cake',             route: '/cumpleanos', activeRoutes: ['/cumpleanos'] },
  { id: 'totales',    label: 'Resumen',        icon: 'bar_chart',         route: '/totales',    activeRoutes: ['/totales'] },
  { id: 'cobranzas',  label: 'Cobros',         icon: 'paid',              route: '/cobranzas',  activeRoutes: ['/cobranzas'] },
  { id: 'perfumes',   label: 'Perfumes',       icon: 'local_florist',     route: '/perfumes/pedidos', activeRoutes: ['/perfumes'], kathaOnly: true },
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
    { label: 'Cada mes',          icon: 'event_repeat', route: '/fijos' },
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
    { label: 'Supermercado', icon: 'shopping_basket',  route: '/supermercado' },
    { label: 'Salud',       icon: 'health_and_safety', route: '/salud' },
    { label: 'Seguros',     icon: 'verified_user',     route: '/seguros' },
  ] },
];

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
  private _systemDarkQuery: MediaQueryList | null = null;
  private _systemDarkListener: ((e: MediaQueryListEvent) => void) | null = null;
  private visibilityChangeHandler: () => void = () => {};
  private swUpdateInterval: any = null;

  // Nav personalizable
  navTabs: string[] = ['home', 'finanzas', 'eventos', 'salud'];
  customizeNavOpen = false;
  editingSlot = 0;

  notificaciones: any[] = [];
  private notifSub: Subscription | null = null;

  constructor(
    public finanzasService: FinanzasService,
    public authService: AuthService,
    public router: Router,
    private notificationService: NotificationService,
    private firestore: Firestore,
    public actualizacion: ActualizacionService,
    private fijos: FijosService,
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
    if (url.startsWith('/cumpleanos')) return 'Cumpleaños';
    if (url.startsWith('/salud')) return 'Salud';
    if (url.startsWith('/supermercado')) return 'Supermercado';
    if (url.startsWith('/seguros')) return 'Seguros';
    if (url.startsWith('/finanzas')) return 'Mis finanzas';
    if (url.startsWith('/fijos')) return 'Se repite cada mes';
    if (url.startsWith('/home')) return 'NuestrApp';
    return 'Mis finanzas';
  }

  ngOnInit(): void {
    // Buscar versiones nuevas al abrir, al volver a la app y cada 15 minutos
    this.actualizacion.iniciar();
    this.swUpdateInterval = setInterval(() => this.actualizacion.revisar(false), 15 * 60 * 1000);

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

    this.borrarDatosDeHuella();

    this.visibilityChangeHandler = () => {
      if (document.hidden) return;
      this.actualizacion.revisar(true);
      if (this.authService.getLoggedUser()) this.agregarFijos();
    };
    document.addEventListener('visibilitychange', this.visibilityChangeHandler);

    this.authService.loggedIn$.subscribe(loggedIn => {
      this.actualizacion.ocultarPantalla();
      if (loggedIn) {
        const usuario = this.authService.getLoggedUser();
        if (usuario) {
          const perfil = this.authService.getPerfilDelUsuario(usuario);
          if (perfil) {
            this.finanzasService.setActiveProfile(perfil);
            this.finanzasService.asegurarSueldo(perfil)
              .catch(e => console.warn('No se pudo agregar el sueldo del mes', e));
            this.agregarFijos();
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
        }
      } else {
        this.customPhotoUrl = '';
        if (this.notifSub) { this.notifSub.unsubscribe(); this.notifSub = null; }
        this.notificaciones = [];
      }
    });
  }

  private agregarFijos(): void {
    this.fijos.asegurarMes().catch(e => console.warn('No se pudieron agregar los registros fijos', e));
  }

  // Versiones anteriores guardaban en el dispositivo la contraseña y el registro
  // de la huella. Ya no se usan, así que se eliminan.
  private borrarDatosDeHuella(): void {
    Object.keys(localStorage)
      .filter(k => k.startsWith('napp-bio-') || k.startsWith('napp-cred-'))
      .forEach(k => localStorage.removeItem(k));
  }

  ngOnDestroy(): void {
    if (this.notifSub) this.notifSub.unsubscribe();
    if (this._systemDarkQuery && this._systemDarkListener) {
      this._systemDarkQuery.removeEventListener('change', this._systemDarkListener);
    }
    document.removeEventListener('visibilitychange', this.visibilityChangeHandler);
    if (this.swUpdateInterval) clearInterval(this.swUpdateInterval);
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
    const porDefecto = profile === 'Katherine San Cristobal'
      ? ['home', 'perfumes', 'eventos', 'salud']
      : ['home', 'finanzas', 'eventos', 'salud'];
    const saved = localStorage.getItem(`navTabs-${profile}`);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length === 4) {
          // Una sección que ya no existe se cambia por otra que no esté en la barra
          const disponibles = this.availableNavItems.map(i => i.id);
          const usados = new Set<string>(parsed);
          this.navTabs = parsed.map((id: string) => {
            if (disponibles.includes(id)) return id;
            const otra = [...porDefecto, ...disponibles].find(d => !usados.has(d))!;
            usados.add(otra);
            return otra;
          });
          return;
        }
      } catch {}
    }
    this.navTabs = porDefecto;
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
    this.authService.logout();
    this.menuOpen = false;
    this.profileMenuOpen = false;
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
