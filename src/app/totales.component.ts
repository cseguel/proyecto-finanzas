import { Component, OnInit, OnDestroy } from '@angular/core';
import { FinanzasService, EntradaFinanciera } from './finanzas.service';
import { Subscription } from 'rxjs';

const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

@Component({
  selector: 'app-totales',
  templateUrl: './totales.component.html',
  styleUrls: ['./totales.component.scss'],
})
export class TotalesComponent implements OnInit, OnDestroy {
  allEntradas: EntradaFinanciera[] = [];
  mesLabel = '';
  private sub: Subscription = new Subscription();

  constructor(public finanzasService: FinanzasService) {}

  ngOnInit(): void {
    this.sub.add(
      this.finanzasService.entradas$.subscribe(data => {
        this.allEntradas = data;
      })
    );
    this.sub.add(
      this.finanzasService.mesActual$.subscribe(({ mes, anio }) => {
        this.mesLabel = MESES[mes - 1] + ' ' + anio;
      })
    );
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }

  get activeProfile(): string {
    return this.finanzasService.getActiveProfile();
  }

  get foto(): string {
    return this.activeProfile === 'Carlos Seguel' ? 'assets/carlos.jpg' : 'assets/kathy.jpg';
  }

  get objectPos(): string {
    return this.activeProfile === 'Carlos Seguel' ? 'object-center' : 'object-top';
  }

  navegarMes(delta: number): void {
    this.finanzasService.navegarMes(delta);
  }

  private misEntradas(tipo: 'Gasto' | 'Ingreso'): EntradaFinanciera[] {
    return this.allEntradas.filter(e => e.tipo === tipo && e.persona === this.activeProfile);
  }

  get totalGastos(): number {
    return this.misEntradas('Gasto').reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
  }

  get totalIngresos(): number {
    return this.misEntradas('Ingreso').reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
  }

  get gastosPagados(): number {
    return this.misEntradas('Gasto')
      .filter(e => e.estado === 'Pagado')
      .reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
  }

  get gastosPendientes(): number {
    return this.misEntradas('Gasto')
      .filter(e => e.estado === 'Pendiente')
      .reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
  }

  get balance(): number {
    return this.totalIngresos - this.totalGastos;
  }

  get porcentajePagado(): number {
    if (this.totalGastos === 0) return 0;
    return Math.round((this.gastosPagados / this.totalGastos) * 100);
  }
}
