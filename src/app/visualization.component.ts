import { Component, OnInit, OnDestroy } from '@angular/core';
import { FinanzasService, EntradaFinanciera } from './finanzas.service';
import { Subscription } from 'rxjs';

const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

@Component({
  selector: 'app-visualization',
  templateUrl: './visualization.component.html',
  styleUrls: ['./visualization.component.scss'],
})
export class VisualizationComponent implements OnInit, OnDestroy {
  filterType: 'Gasto' | 'Ingreso' | 'Compartido' = 'Gasto';
  sortBy: 'descripcion' | 'montoMensual' | 'estado' = 'descripcion';
  sortDir: 'asc' | 'desc' = 'asc';
  editingId: string | null = null;
  editBuffer: { descripcion: string; montoMensual: number; fuente: string } = { descripcion: '', montoMensual: 0, fuente: '' };

  showModal = false;
  nuevaEntrada: any = this.emptyEntry();

  showDeleteModal = false;
  deleteTarget: { id: string; descripcion: string } | null = null;

  showSeedModal = false;

  allEntradas: EntradaFinanciera[] = [];
  mesLabel = '';
  mes = 0;
  anio = 0;

  private sub: Subscription = new Subscription();

  constructor(public finanzasService: FinanzasService) {}

  ngOnInit(): void {
    this.sub.add(
      this.finanzasService.entradas$.subscribe((data) => {
        this.allEntradas = data;
      })
    );
    this.sub.add(
      this.finanzasService.mesActual$.subscribe(({ mes, anio }) => {
        this.mes = mes;
        this.anio = anio;
        this.mesLabel = MESES[mes - 1] + ' ' + anio;
      })
    );
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }

  get profiles(): string[] {
    return this.finanzasService.getProfiles();
  }

  get activeProfile(): string {
    return this.finanzasService.getActiveProfile();
  }

  setActiveProfile(profile: string): void {
    this.finanzasService.setActiveProfile(profile);
  }

  setFilter(tipo: 'Gasto' | 'Ingreso' | 'Compartido'): void {
    this.filterType = tipo;
  }

  setSort(campo: 'descripcion' | 'montoMensual' | 'estado'): void {
    if (this.sortBy === campo) {
      this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortBy = campo;
      this.sortDir = 'asc';
    }
  }

  get filteredEntradas(): EntradaFinanciera[] {
    const base = this.filterType === 'Compartido'
      ? this.allEntradas.filter(e => e.tipo === 'Compartido')
      : this.allEntradas.filter(e => e.tipo === this.filterType && e.persona === this.activeProfile);
    return base.sort((a, b) => {
      let valA: string | number = '';
      let valB: string | number = '';
      if (this.sortBy === 'descripcion') {
        valA = (a.descripcion ?? '').toLowerCase();
        valB = (b.descripcion ?? '').toLowerCase();
      } else if (this.sortBy === 'montoMensual') {
        valA = a.montoMensual ?? a.monto ?? 0;
        valB = b.montoMensual ?? b.monto ?? 0;
      } else if (this.sortBy === 'estado') {
        valA = a.estado ?? '';
        valB = b.estado ?? '';
      }
      if (valA < valB) return this.sortDir === 'asc' ? -1 : 1;
      if (valA > valB) return this.sortDir === 'asc' ? 1 : -1;
      return 0;
    });
  }

  get tieneEntradas(): boolean {
    return this.allEntradas.some((e) => e.persona === this.activeProfile);
  }

  navegarMes(delta: number): void {
    this.finanzasService.navegarMes(delta);
  }

  async duplicarDesdeAnterior(): Promise<void> {
    await this.finanzasService.duplicarDesdeAnterior();
  }

  async seedMes(): Promise<void> {
    await this.finanzasService.seedMesActual();
    this.showSeedModal = false;
  }

  seedingCompartidos = false;
  async seedCompartidos(): Promise<void> {
    this.seedingCompartidos = true;
    await this.finanzasService.seedCompartidosMesActual();
    this.seedingCompartidos = false;
  }

  toggleEntryStatus(id: string, estado: 'Pendiente' | 'Pagado'): void {
    this.finanzasService.toggleEntryStatus(id, estado);
  }

  startEdit(row: EntradaFinanciera): void {
    this.editingId = row.id;
    this.editBuffer = {
      descripcion: row.descripcion,
      montoMensual: row.montoMensual ?? row.monto,
      fuente: row.fuente ?? '',
    };
  }

  saveEdit(id: string): void {
    this.finanzasService.updateEntry(id, {
      descripcion: this.editBuffer.descripcion,
      montoMensual: this.editBuffer.montoMensual,
      monto: this.editBuffer.montoMensual,
      fuente: this.editBuffer.fuente,
    });
    this.editingId = null;
  }

  cancelEdit(): void {
    this.editingId = null;
  }

  confirmDelete(id: string, descripcion: string): void {
    this.deleteTarget = { id, descripcion };
    this.showDeleteModal = true;
  }

  doDelete(): void {
    if (this.deleteTarget) {
      this.finanzasService.removeEntry(this.deleteTarget.id);
    }
    this.showDeleteModal = false;
    this.deleteTarget = null;
  }

  cancelDelete(): void {
    this.showDeleteModal = false;
    this.deleteTarget = null;
  }

  private emptyEntry(): any {
    return {
      tipo: 'Gasto',
      persona: '',
      categoria: 'Gasto',
      descripcion: '',
      fuente: '',
      monto: 0,
      montoMensual: 0,
      estado: 'Pendiente',
      mes: new Date().getMonth() + 1,
      anio: new Date().getFullYear(),
    };
  }

  openModal(): void {
    const { mes, anio } = this.finanzasService.getMesActual();
    this.nuevaEntrada = {
      ...this.emptyEntry(),
      tipo: this.filterType,
      categoria: this.filterType,
      persona: this.activeProfile,
      mes,
      anio,
    };
    this.showModal = true;
  }

  closeModal(): void {
    this.showModal = false;
  }

  saveModal(): void {
    if (!this.nuevaEntrada.descripcion || this.nuevaEntrada.monto <= 0) return;
    this.finanzasService.addEntry({
      ...this.nuevaEntrada,
      montoMensual: this.nuevaEntrada.monto,
    });
    this.showModal = false;
  }
}
