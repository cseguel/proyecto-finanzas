import { Component, OnInit, HostListener } from '@angular/core';
import { Router } from '@angular/router';
import { FinanzasService } from './finanzas.service';
import { AuthService } from './auth.service';
import { NotificationService } from './notification.service';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
})
export class AppComponent implements OnInit {
  menuOpen = false;
  profileMenuOpen = false;
  perfumesSubmenuOpen = false;
  finanzasSubmenuOpen = false;
  recordatoriosSubmenuOpen = false;
  customPhotoUrl = '';
  darkMode = false;

  constructor(
    public finanzasService: FinanzasService,
    public authService: AuthService,
    public router: Router,
    private notificationService: NotificationService,
  ) {}

  get pageTitle(): string {
    const url = this.router.url.split('?')[0];
    if (url.startsWith('/totales')) return 'Totales';
    if (url.startsWith('/cobranzas')) return 'Mis cobranzas';
    if (url.startsWith('/eventos')) return 'Eventos';
    if (url.startsWith('/perfumes/pedidos')) return 'Ingresar Pedido';
    if (url.startsWith('/perfumes/buscar')) return 'Buscar Perfume';
    if (url.startsWith('/perfumes')) return 'Perfumes';
    if (url.startsWith('/ingresar')) return 'Nuevo registro';
    if (url.startsWith('/estado-cuenta')) return 'Estado de cuenta';
    if (url.startsWith('/cumpleanos')) return 'Cumpleaños';
    if (url.startsWith('/notas')) return 'Notas';
    if (url.startsWith('/salud')) return 'Plan de salud';
    if (url.startsWith('/seguros')) return 'Seguros';
    if (url.startsWith('/gps')) return 'GPS';
    if (url.startsWith('/finanzas')) return 'Mis finanzas';
    if (url.startsWith('/home')) return 'Inicio';
    return 'Mis finanzas';
  }

  ngOnInit(): void {
    // Default: dark mode (para usuarios existentes). Solo light si fue explícitamente guardado como 'false'
    this.darkMode = localStorage.getItem('finanzas-dark-mode') !== 'false';
    this.applyDarkMode();

    this.authService.loggedIn$.subscribe(loggedIn => {
      if (loggedIn) {
        const usuario = this.authService.getLoggedUser();
        if (usuario) {
          const perfil = this.authService.getPerfilDelUsuario(usuario);
          if (perfil) {
            this.finanzasService.setActiveProfile(perfil);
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
      }
    });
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
    if (!this.menuOpen) {
      this.perfumesSubmenuOpen = false;
      this.finanzasSubmenuOpen = false;
      this.recordatoriosSubmenuOpen = false;
    }
  }

  toggleDarkMode(): void {
    this.darkMode = !this.darkMode;
    localStorage.setItem('finanzas-dark-mode', String(this.darkMode));
    this.applyDarkMode();
  }

  private applyDarkMode(): void {
    document.documentElement.classList.toggle('dark', this.darkMode);
  }

  closeMenu(): void {
    this.menuOpen = false;
    this.perfumesSubmenuOpen = false;
    this.finanzasSubmenuOpen = false;
    this.recordatoriosSubmenuOpen = false;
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

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (!target.closest('#nav-menu-container')) this.menuOpen = false;
    if (!target.closest('#profile-menu-container')) this.profileMenuOpen = false;
  }

  logout(): void {
    this.authService.logout();
    this.menuOpen = false;
    this.profileMenuOpen = false;
  }
}
