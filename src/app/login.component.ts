import { Component } from '@angular/core';
import { AuthService } from './auth.service';
import { FinanzasService } from './finanzas.service';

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

  profiles = [
    { key: 'carlos', nombre: 'Carlos Seguel',          foto: 'assets/carlos.jpg' },
    { key: 'kathy',  nombre: 'Katherine San Cristobal', foto: 'assets/kathy.jpg'  },
  ];

  constructor(
    private authService: AuthService,
    private finanzasService: FinanzasService,
  ) {}

  get selectedProfile() {
    return this.profiles.find(p => p.key === this.selectedKey) ?? null;
  }

  selectProfile(key: string): void {
    this.selectedKey = key;
    this.clave = '';
    this.error = '';
    this.showModal = true;
  }

  async login(): Promise<void> {
    if (!this.selectedKey || this.loading) return;
    this.loading = true;
    this.error = '';

    const perfil = await this.authService.login(this.selectedKey, this.clave);
    this.loading = false;

    if (perfil) {
      this.finanzasService.setActiveProfile(perfil);
      this.showModal = false;
    } else {
      this.error = 'Contraseña incorrecta. Intenta de nuevo.';
      this.clave = '';
    }
  }

  closeModal(): void {
    this.showModal = false;
    this.error = '';
  }
}
