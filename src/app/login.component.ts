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
  usuario = '';
  clave = '';
  error = '';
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
    this.usuario = key;
    this.clave = '';
    this.error = '';
    this.showModal = true;
  }

  login(): void {
    const perfil = this.authService.login(this.usuario, this.clave);
    if (perfil) {
      this.finanzasService.setActiveProfile(perfil);
      this.showModal = false;
    } else {
      this.error = 'Usuario o contraseña incorrectos';
    }
  }

  closeModal(): void {
    this.showModal = false;
    this.error = '';
  }
}
