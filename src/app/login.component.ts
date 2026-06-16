import { Component } from '@angular/core';
import { AuthService } from './auth.service';
import { FinanzasService } from './finanzas.service';
import { BiometricService } from './biometric.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss'],
})
export class LoginComponent {
  selectedKey: string | null = null;
  clave = '';
  error = '';
  loading = false;
  showModal = false;
  /** 'bio' = autenticación normal con huella | 'setup' = primera vez, configurar huella */
  mode: 'bio' | 'setup' = 'bio';
  bioChecking = false;
  bioFailed = false;
  bioAvailable = false;
  setupStep: 'password' | 'registering' = 'password';

  profiles = [
    { key: 'carlos', nombre: 'Carlos Seguel',          foto: 'assets/carlos.jpg' },
    { key: 'kathy',  nombre: 'Katherine San Cristobal', foto: 'assets/kathy.jpg'  },
  ];

  constructor(
    private authService: AuthService,
    private finanzasService: FinanzasService,
    private bio: BiometricService,
  ) {}

  get selectedProfile() {
    return this.profiles.find(p => p.key === this.selectedKey) ?? null;
  }

  async selectProfile(key: string): Promise<void> {
    this.selectedKey = key;
    this.clave = '';
    this.error = '';
    this.bioFailed = false;
    this.bioChecking = false;
    this.setupStep = 'password';

    const email = this.authService.getEmailForKey(key);
    this.bioAvailable = await this.bio.isAvailable();
    const hasBio = this.bioAvailable && !!email && this.bio.isRegistered(email) && !!this.bio.getCredential(key);

    this.mode = hasBio ? 'bio' : 'setup';
    this.showModal = true;

    if (this.mode === 'bio') {
      setTimeout(() => this.loginWithBio(), 400);
    }
  }

  async loginWithBio(): Promise<void> {
    if (!this.selectedKey || this.bioChecking) return;
    const email = this.authService.getEmailForKey(this.selectedKey);
    if (!email) return;

    this.bioChecking = true;
    this.bioFailed = false;
    this.error = '';

    const verified = await this.bio.verify(email);
    if (!verified) {
      this.bioChecking = false;
      this.bioFailed = true;
      return;
    }

    const storedPassword = this.bio.getCredential(this.selectedKey);
    if (!storedPassword) {
      this.bioChecking = false;
      this.mode = 'setup';
      return;
    }

    this.loading = true;
    const perfil = await this.authService.login(this.selectedKey, storedPassword);
    this.bioChecking = false;
    this.loading = false;

    if (perfil) {
      this.bio.justSignedIn = true;
      this.finanzasService.setActiveProfile(perfil);
      this.showModal = false;
    } else {
      this.bioFailed = true;
      this.error = 'Error al acceder. Restablece tu huella.';
    }
  }

  /** Primera configuración: verificar contraseña y luego registrar huella. */
  async setupWithPassword(): Promise<void> {
    if (!this.selectedKey || this.loading) return;
    this.loading = true;
    this.error = '';

    const perfil = await this.authService.login(this.selectedKey, this.clave);
    if (!perfil) {
      this.loading = false;
      this.error = 'Contraseña incorrecta. Intenta de nuevo.';
      this.clave = '';
      return;
    }

    // Contraseña correcta → registrar huella
    this.setupStep = 'registering';
    const email = this.authService.getEmailForKey(this.selectedKey)!;
    const registered = await this.bio.register(email);
    this.loading = false;

    if (registered) {
      this.bio.storeCredential(this.selectedKey, this.clave);
      this.bio.justSignedIn = true;
      this.finanzasService.setActiveProfile(perfil);
      this.showModal = false;
    } else {
      // El usuario canceló el registro de huella; entrar igualmente
      this.bio.justSignedIn = true;
      this.finanzasService.setActiveProfile(perfil);
      this.showModal = false;
    }
  }

  resetBio(): void {
    const email = this.authService.getEmailForKey(this.selectedKey ?? '');
    if (email) this.bio.unregister(email);
    this.mode = 'setup';
    this.bioFailed = false;
    this.error = '';
    this.clave = '';
    this.setupStep = 'password';
  }

  closeModal(): void {
    this.showModal = false;
    this.error = '';
    this.bioFailed = false;
  }
}

