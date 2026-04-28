import { Component } from '@angular/core';
import { FinanzasService } from './finanzas.service';

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.scss'],
})
export class HomeComponent {
  constructor(public finanzasService: FinanzasService) {}

  get activeProfile(): string {
    return this.finanzasService.getActiveProfile();
  }

  get esKatherine(): boolean {
    return this.activeProfile === 'Katherine San Cristobal';
  }

  get nombreCorto(): string {
    return this.activeProfile.split(' ')[0];
  }

  get saludo(): string {
    const h = new Date().getHours();
    if (h >= 6 && h < 13) return 'Buenos días';
    if (h >= 13 && h < 20) return 'Buenas tardes';
    return 'Buenas noches';
  }

  get fechaHoy(): string {
    return new Date().toLocaleDateString('es-CL', {
      weekday: 'long', day: 'numeric', month: 'long',
    });
  }
}
