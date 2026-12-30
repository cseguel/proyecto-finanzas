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
    this.lista = entradas;
    this.pago = calcularPagoACarlos(entradas);
  }

  pago = calcularPagoACarlos([]);
  confirmando = false;
  error = false;
  private lista: EntradaFinanciera[] = [];

  constructor(private finanzasService: FinanzasService) {}

  get esKatherine(): boolean {
    return this.finanzasService.getActiveProfile() === 'Katherine San Cristobal';
  }

  monto(valor: number): string {
    return this.ocultar ? '$ ••••••' : this.pesos(valor);
  }

  pesos(valor: number): string {
    return '$' + Math.round(valor).toLocaleString('es-CL');
  }

  pagar(): void {
    this.confirmando = false;
    this.error = false;
    this.finanzasService.pagarACarlos(this.lista, this.pesos(this.pago.pendiente), this.mesLabel)
      .catch(() => (this.error = true));
  }
}
