import { Component, OnInit } from '@angular/core';
import { FinanzasService, EntradaFinanciera } from './finanzas.service';

const KATHY_RATIO = 0.3421;

@Component({
  selector: 'app-entry',
  templateUrl: './entry.component.html',
  styleUrls: ['./entry.component.scss'],
})
export class EntryComponent implements OnInit {
  people: string[] = [];
  readonly tipos = ['Gasto', 'Ingreso'] as const;
  esCompartido = false;

  nuevaEntrada: EntradaFinanciera = {
    id: '',
    tipo: 'Gasto',
    persona: '',
    categoria: 'Mis gastos',
    descripcion: '',
    monto: 0,
    estado: 'Pendiente',
    mes: new Date().getMonth() + 1,
    anio: new Date().getFullYear(),
  };

  constructor(public finanzasService: FinanzasService) {}

  ngOnInit(): void {
    this.people = this.finanzasService.getProfiles();
    this.resetForm();
  }

  get montoKathy(): number {
    return Math.round((this.nuevaEntrada.montoMensual ?? this.nuevaEntrada.monto ?? 0) * KATHY_RATIO);
  }

  get montoCarlos(): number {
    const base = this.nuevaEntrada.montoMensual ?? this.nuevaEntrada.monto ?? 0;
    return base - this.montoKathy;
  }

  setTipo(tipo: 'Gasto' | 'Ingreso'): void {
    this.nuevaEntrada.tipo = tipo;
  }

  async addEntry(): Promise<void> {
    if (!this.nuevaEntrada.descripcion || (this.nuevaEntrada.monto ?? 0) <= 0) {
      return;
    }

    const entry = { ...this.nuevaEntrada, montoMensual: this.nuevaEntrada.monto };
    await this.finanzasService.addEntry(entry);

    if (this.esCompartido && this.nuevaEntrada.tipo === 'Gasto') {
      const { mes, anio } = this.finanzasService.getMesActual();
      const base: Omit<EntradaFinanciera, 'id' | 'persona' | 'monto' | 'montoMensual'> = {
        tipo: 'Compartido',
        categoria: 'Compartido',
        descripcion: this.nuevaEntrada.descripcion,
        estado: this.nuevaEntrada.estado,
        mes,
        anio,
      };
      await this.finanzasService.addEntry({ ...base, persona: 'Katherine San Cristobal', monto: this.montoKathy, montoMensual: this.montoKathy });
      await this.finanzasService.addEntry({ ...base, persona: 'Carlos Seguel', monto: this.montoCarlos, montoMensual: this.montoCarlos });
    }

    this.resetForm();
  }

  resetForm(): void {
    const { mes, anio } = this.finanzasService.getMesActual();
    this.esCompartido = false;
    this.nuevaEntrada = {
      id: '',
      tipo: 'Gasto',
      persona: this.finanzasService.getActiveProfile(),
      categoria: 'Mis gastos',
      descripcion: '',
      monto: 0,
      estado: 'Pendiente',
      mes,
      anio,
    };
  }
}
