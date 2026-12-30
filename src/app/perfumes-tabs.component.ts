import { Component } from '@angular/core';

/** Pestañas que unen las cuatro pantallas de perfumes. */
@Component({
  selector: 'app-perfumes-tabs',
  template: `
    <nav class="seg mb-4" aria-label="Secciones de perfumes">
      <a *ngFor="let t of tabs" [routerLink]="t.route" routerLinkActive="seg-on" [routerLinkActiveOptions]="{ exact: true }"
        ariaCurrentWhenActive="page" class="seg-btn !px-1">{{ t.label }}</a>
    </nav>`,
})
export class PerfumesTabsComponent {
  readonly tabs = [
    { label: 'Pedidos', route: '/perfumes/pedidos' },
    { label: 'Resumen', route: '/perfumes/totales' },
    { label: 'Colección', route: '/perfumes' },
    { label: 'Buscar', route: '/perfumes/buscar' },
  ];
}
