import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { FijosService, OpcionFija } from './fijos.service';
import { FinanzasService } from './finanzas.service';

const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];

/** Elegir qué gastos e ingresos se agregan solos cada mes. */
@Component({ selector: 'app-fijos', templateUrl: './fijos.component.html' })
export class FijosComponent implements OnInit {
  cargando = true;
  guardando = false;
  error = '';
  mes = { mes: 1, anio: 2000 };
  opciones: OpcionFija[] = [];
  grupos: { titulo: string; opciones: OpcionFija[] }[] = [];

  constructor(private fijos: FijosService, private finanzas: FinanzasService, private router: Router) {}

  ngOnInit(): void { this.cargar(); }

  async cargar(): Promise<void> {
    this.cargando = true;
    this.error = '';
    try {
      const { mes, opciones } = await this.fijos.opciones(this.finanzas.getActiveProfile());
      this.mes = mes;
      this.opciones = opciones;
      this.grupos = [
        { titulo: 'Gastos', opciones: opciones.filter(o => o.entrada.tipo === 'Gasto') },
        { titulo: 'Juntos', opciones: opciones.filter(o => o.entrada.tipo === 'Compartido') },
        { titulo: 'Ingresos', opciones: opciones.filter(o => o.entrada.tipo === 'Ingreso') },
      ].filter(g => g.opciones.length > 0);
    } catch {
      this.error = 'No se pudieron cargar tus registros. Revisa tu conexión.';
    }
    this.cargando = false;
  }

  get mesLabel(): string { return MESES[this.mes.mes - 1]; }
  get elegidas(): number { return this.opciones.filter(o => o.elegida).length; }

  async guardar(): Promise<void> {
    this.guardando = true;
    this.error = '';
    try {
      await this.fijos.guardar(this.finanzas.getActiveProfile(), this.mes, this.opciones);
      this.router.navigate(['/finanzas']);
    } catch {
      this.error = 'No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.';
    }
    this.guardando = false;
  }
}
