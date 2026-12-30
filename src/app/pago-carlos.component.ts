import { Component, Input } from '@angular/core';
import { EntradaFinanciera, FinanzasService, calcularPagoACarlos } from './finanzas.service';

/** Total que Katherine le paga a Carlos en el mes: su parte de Juntos más los cobros. */
@Component({
  selector: 'app-pago-carlos',
  templateUrl: './pago-carlos.component.html',
})
export class PagoCarlosComponent {
  @Input() ocultar = false;
  @Input() mesLabel = '';
  @Input() set entradas(entradas: EntradaFinanciera[]) {
    this.pago = calcularPagoACarlos(entradas);
  }

  pago = calcularPagoACarlos([]);

  constructor(private finanzasService: FinanzasService) {}

  get esKatherine(): boolean {
    return this.finanzasService.getActiveProfile() === 'Katherine San Cristobal';
  }

  monto(valor: number): string {
    return this.ocultar ? '$ ••••••' : '$' + Math.round(valor).toLocaleString('es-CL');
  }
}
