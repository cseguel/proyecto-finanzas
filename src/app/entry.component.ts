import { Component, OnInit } from '@angular/core';
import { FinanzasService, EntradaFinanciera } from './finanzas.service';

@Component({
  selector: 'app-entry',
  templateUrl: './entry.component.html',
  styleUrls: ['./entry.component.scss'],
})
export class EntryComponent implements OnInit {
  people: string[] = [];
  tipos = ['Gasto', 'Ingreso', 'Compartido'];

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

  addEntry(): void {
    if (!this.nuevaEntrada.descripcion || this.nuevaEntrada.monto <= 0) {
      return;
    }

    this.finanzasService.addEntry({ ...this.nuevaEntrada });
    this.resetForm();
  }

  resetForm(): void {
    const { mes, anio } = this.finanzasService.getMesActual();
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
