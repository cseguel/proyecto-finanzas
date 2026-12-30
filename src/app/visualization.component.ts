import { Component, OnInit, OnDestroy } from '@angular/core';
import { FinanzasService, EntradaFinanciera, esSueldo } from './finanzas.service';
import { FijosService } from './fijos.service';
import { Subscription } from 'rxjs';

const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

@Component({
  selector: 'app-visualization',
  templateUrl: './visualization.component.html',
  styleUrls: ['./visualization.component.scss'],
})
export class VisualizationComponent implements OnInit, OnDestroy {
  filterType: 'Gasto' | 'Ingreso' | 'Compartido' = 'Gasto';
  sortBy: 'descripcion' | 'montoMensual' | 'estado' = 'estado';
  sortDir: 'asc' | 'desc' = 'desc';

  readonly tiposFiltro = [
    { id: 'Gasto' as const,      label: 'Gastos',   icon: 'credit_card' },
    { id: 'Ingreso' as const,    label: 'Ingresos', icon: 'payments' },
    { id: 'Compartido' as const, label: 'Juntos',   icon: 'group' },
  ];
  readonly opcionesOrden = [
    { id: 'estado' as const,       label: 'Estado' },
    { id: 'montoMensual' as const, label: 'Monto' },
    { id: 'descripcion' as const,  label: 'A–Z' },
  ];

  editingId: string | null = null;
  editBuffer: { descripcion: string; montoMensual: number; fuente: string; nota: string; cuota: string; fijo: boolean } = { descripcion: '', montoMensual: 0, fuente: '', nota: '', cuota: '', fijo: false };

  showModal = false;
  esCompartido = false;
  nuevaEntrada: any = this.emptyEntry();

  showDeleteModal = false;
  deleteTarget: { id: string; descripcion: string; fijo?: boolean } | null = null;

  showSeedModal = false;

  allEntradas: EntradaFinanciera[] = [];
  cargando = true;
  mesLabel = '';
  mes = 0;
  anio = 0;

  private sub: Subscription = new Subscription();

  constructor(public finanzasService: FinanzasService, private fijos: FijosService) {}

  ngOnInit(): void {
    this.sub.add(
      this.finanzasService.entradas$.subscribe((data) => {
        this.allEntradas = data;
        this.cargando = false;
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
    let base: EntradaFinanciera[];

    if (this.filterType === 'Compartido') {
      base = this.allEntradas.filter(e => e.tipo === 'Compartido' && e.persona === this.activeProfile);

      // Calcular todos los montos dinámicamente desde los gastos reales de Carlos (Katherine paga 34.21%)
      base = base.map(e => {
        const gastoCarlos = this.allEntradas.find(
          g => g.tipo === 'Gasto' && g.persona === 'Carlos Seguel' && g.descripcion === e.descripcion
        );
        if (gastoCarlos) {
          const montoBase = gastoCarlos.montoMensual ?? gastoCarlos.monto ?? 0;
          const calculado = this.activeProfile === 'Katherine San Cristobal'
            ? Math.round(montoBase * 0.3421)
            : montoBase - Math.round(montoBase * 0.3421);
          return { ...e, montoMensual: calculado, monto: calculado };
        }
        return e;
      });
    } else if (this.filterType === 'Ingreso') {
      // Ingresos propios + cobros que yo hice al otro (me los debe = es un ingreso mío)
      const ingresos = this.allEntradas.filter(
        e => e.tipo === 'Ingreso' && e.persona === this.activeProfile
      );
      const cobrosQueHice = this.allEntradas.filter(
        e => e.tipo === 'Gasto' && e.categoria === 'Cobros' &&
             e.persona !== this.activeProfile && e.fuente === this.activeProfile
      ).map(e => ({ ...e, tipo: 'Ingreso' as const, fuente: e.persona.split(' ')[0] }));
      base = [...ingresos, ...cobrosQueHice];
    } else {
      base = this.allEntradas.filter(e => e.tipo === this.filterType && e.persona === this.activeProfile);
    }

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

  /** El sueldo se agrega solo: un mes que solo tiene eso todavía necesita la plantilla. */
  get soloSueldo(): boolean {
    const propias = this.allEntradas.filter(e => e.persona === this.activeProfile);
    return propias.length > 0 && propias.every(esSueldo);
  }

  get esMesActual(): boolean {
    const hoy = new Date();
    return this.mes === hoy.getMonth() + 1 && this.anio === hoy.getFullYear();
  }

  get totalPendiente(): number {
    return this.filteredEntradas
      .filter(e => e.estado === 'Pendiente')
      .reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
  }

  get totalPagado(): number {
    return this.filteredEntradas
      .filter(e => e.estado === 'Pagado')
      .reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
  }

  get totalGeneral(): number {
    return this.totalPendiente + this.totalPagado;
  }

  get porcentajePagado(): number {
    return this.totalGeneral > 0 ? Math.round((this.totalPagado / this.totalGeneral) * 100) : 0;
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

  trackByEntrada(_index: number, row: EntradaFinanciera): string {
    return row.id;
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
      nota: row.nota ?? '',
      cuota: row.cuota ?? '',
      fijo: !!row.fijo,
    };
  }

  puedeSerFija(row: EntradaFinanciera): boolean {
    return row.persona === this.activeProfile && this.fijos.puedeSerFija(row);
  }

  saveEdit(id: string): void {
    const row = this.allEntradas.find(e => e.id === id);
    this.finanzasService.updateEntry(id, {
      descripcion: this.editBuffer.descripcion,
      montoMensual: this.editBuffer.montoMensual,
      monto: this.editBuffer.montoMensual,
      fuente: this.editBuffer.fuente,
      nota: this.editBuffer.nota || undefined,
      ...(row && this.puedeSerFija(row) ? { cuota: this.editBuffer.cuota.trim(), fijo: this.editBuffer.fijo } : {}),
    });
    this.editingId = null;
  }

  cancelEdit(): void {
    this.editingId = null;
  }

  confirmDelete(id: string, descripcion: string): void {
    this.deleteTarget = { id, descripcion, fijo: this.allEntradas.find(e => e.id === id)?.fijo };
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
      nota: '',
      fijo: false,
      monto: null,
      montoMensual: null,
      estado: 'Pendiente',
      mes: new Date().getMonth() + 1,
      anio: new Date().getFullYear(),
    };
  }

  openModal(): void {
    const { mes, anio } = this.finanzasService.getMesActual();
    this.esCompartido = false;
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
    this.esCompartido = false;
  }

  get montoKathy(): number {
    return Math.round((this.nuevaEntrada.monto ?? 0) * 0.3421);
  }

  get montoCarlosCompartido(): number {
    return (this.nuevaEntrada.monto ?? 0) - this.montoKathy;
  }

  async saveModal(): Promise<void> {
    if (!this.nuevaEntrada.descripcion || !this.nuevaEntrada.monto || this.nuevaEntrada.monto <= 0) return;
    await this.finanzasService.addEntry({
      ...this.nuevaEntrada,
      montoMensual: this.nuevaEntrada.monto,
    });
    if (this.esCompartido && this.nuevaEntrada.tipo === 'Gasto') {
      const { mes, anio } = this.finanzasService.getMesActual();
      const base = {
        tipo: 'Compartido' as const,
        categoria: 'Compartido',
        descripcion: this.nuevaEntrada.descripcion,
        estado: this.nuevaEntrada.estado,
        fijo: this.nuevaEntrada.fijo,
        mes,
        anio,
      };
      await this.finanzasService.addEntry({ ...base, persona: 'Katherine San Cristobal', monto: this.montoKathy, montoMensual: this.montoKathy });
      await this.finanzasService.addEntry({ ...base, persona: 'Carlos Seguel', monto: this.montoCarlosCompartido, montoMensual: this.montoCarlosCompartido });
    }
    this.showModal = false;
    this.esCompartido = false;
  }
}
