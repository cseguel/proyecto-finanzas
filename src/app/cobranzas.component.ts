import { Component, OnInit, OnDestroy } from '@angular/core';
import { FinanzasService, EntradaFinanciera } from './finanzas.service';
import { Subscription } from 'rxjs';

const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

@Component({
  selector: 'app-cobranzas',
  templateUrl: './cobranzas.component.html',
  styleUrls: ['./cobranzas.component.scss'],
})
export class CobranzasComponent implements OnInit, OnDestroy {
  allEntradas: EntradaFinanciera[] = [];
  cargando = true;
  mesLabel = '';
  mes = 0;
  anio = 0;

  // 'recibidos' = cobros que me hicieron a mí | 'enviados' = cobros que yo hice al otro
  vista: 'recibidos' | 'enviados' = 'recibidos';

  // Modal agregar / editar
  showModal = false;
  editingId: string | null = null;
  form: { descripcion: string; monto: number | null; estado: 'Pendiente' | 'Pagado'; mes: number; anio: number; tipo: 'enviado' | 'recibido' } = this.emptyForm();

  mesesOpciones: { label: string; mes: number; anio: number }[] = [];

  // Modal eliminar
  showDeleteModal = false;
  deleteTarget: { id: string; descripcion: string } | null = null;

  private sub: Subscription = new Subscription();

  constructor(public finanzasService: FinanzasService) {}

  ngOnInit(): void {
    this.sub.add(
      this.finanzasService.entradas$.subscribe(data => { this.allEntradas = data; this.cargando = false; })
    );
    this.sub.add(
      this.finanzasService.mesActual$.subscribe(({ mes, anio }) => {
        this.mes = mes;
        this.anio = anio;
        this.mesLabel = MESES[mes - 1] + ' ' + anio;
        this.buildMesesOpciones(mes, anio);
      })
    );
  }

  private buildMesesOpciones(mesActual: number, anioActual: number): void {
    this.mesesOpciones = [];
    for (let i = 0; i < 6; i++) {
      const fecha = new Date(anioActual, mesActual - 1 + i, 1);
      this.mesesOpciones.push({
        label: MESES[fecha.getMonth()] + ' ' + fecha.getFullYear(),
        mes: fecha.getMonth() + 1,
        anio: fecha.getFullYear(),
      });
    }
  }

  ngOnDestroy(): void { this.sub.unsubscribe(); }

  navegarMes(delta: number): void { this.finanzasService.navegarMes(delta); }

  get activeProfile(): string { return this.finanzasService.getActiveProfile(); }
  get otherProfile(): string {
    return this.activeProfile === 'Carlos Seguel' ? 'Katherine San Cristobal' : 'Carlos Seguel';
  }

  /** Cobros que ME hicieron a mí (gastos en mi perfil, categoría Cobros) */
  get cobrosRecibidos(): EntradaFinanciera[] {
    return this.allEntradas
      .filter(e => e.tipo === 'Gasto' && e.categoria === 'Cobros' && e.persona === this.activeProfile)
      .sort((a, b) => {
        if (a.estado === b.estado) return (a.descripcion ?? '').localeCompare(b.descripcion ?? '');
        return a.estado === 'Pendiente' ? -1 : 1;
      });
  }

  /** Cobros que YO hice al otro (gastos en perfil del otro, categoría Cobros, fuente = yo) */
  get cobrosEnviados(): EntradaFinanciera[] {
    return this.allEntradas
      .filter(e => e.tipo === 'Gasto' && e.categoria === 'Cobros' && e.persona === this.otherProfile && e.fuente === this.activeProfile)
      .sort((a, b) => {
        if (a.estado === b.estado) return (a.descripcion ?? '').localeCompare(b.descripcion ?? '');
        return a.estado === 'Pendiente' ? -1 : 1;
      });
  }

  get currentList(): EntradaFinanciera[] {
    return this.vista === 'recibidos' ? this.cobrosRecibidos : this.cobrosEnviados;
  }

  get pendienteTotal(): number {
    return this.currentList.filter(e => e.estado === 'Pendiente').reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
  }

  get pagadoTotal(): number {
    return this.currentList.filter(e => e.estado === 'Pagado').reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
  }

  toggleEstado(entry: EntradaFinanciera): void {
    this.finanzasService.toggleEntryStatus(entry.id, entry.estado);
  }

  // ── Agregar ──────────────────────────────────────────────
  openAddModal(): void {
    this.editingId = null;
    this.form = this.emptyForm();
    this.showModal = true;
  }

  // ── Editar ───────────────────────────────────────────────
  openEditModal(entry: EntradaFinanciera): void {
    this.editingId = entry.id;
    this.form = {
      descripcion: entry.descripcion,
      monto: entry.montoMensual ?? entry.monto ?? null,
      estado: entry.estado,
      mes: entry.mes,
      anio: entry.anio,
      tipo: entry.fuente === this.activeProfile ? 'enviado' : 'recibido',
    };
    this.showModal = true;
  }

  onMesChange(value: string): void {
    const [mes, anio] = value.split('-').map(Number);
    this.form.mes = mes;
    this.form.anio = anio;
  }

  closeModal(): void { this.showModal = false; this.editingId = null; }

  async saveModal(): Promise<void> {
    if (!this.form.descripcion || !this.form.monto || this.form.monto <= 0) return;

    if (this.editingId) {
      await this.finanzasService.updateEntry(this.editingId, {
        descripcion: this.form.descripcion,
        monto: this.form.monto,
        montoMensual: this.form.monto,
        estado: this.form.estado,
        mes: this.form.mes,
        anio: this.form.anio,
      });
    } else {
      const persona = this.form.tipo === 'enviado' ? this.otherProfile : this.activeProfile;
      const fuente  = this.form.tipo === 'enviado' ? this.activeProfile : this.otherProfile;
      await this.finanzasService.addEntry({
        tipo: 'Gasto',
        persona,
        categoria: 'Cobros',
        descripcion: this.form.descripcion,
        fuente,
        monto: this.form.monto,
        montoMensual: this.form.monto,
        estado: this.form.estado,
        mes: this.form.mes,
        anio: this.form.anio,
      });
    }
    this.showModal = false;
    this.editingId = null;
  }

  // ── Eliminar ─────────────────────────────────────────────
  confirmDelete(entry: EntradaFinanciera): void {
    this.deleteTarget = { id: entry.id, descripcion: entry.descripcion };
    this.showDeleteModal = true;
  }

  doDelete(): void {
    if (this.deleteTarget) this.finanzasService.removeEntry(this.deleteTarget.id);
    this.showDeleteModal = false;
    this.deleteTarget = null;
  }

  cancelDelete(): void { this.showDeleteModal = false; this.deleteTarget = null; }

  private emptyForm() {
    const sig = new Date(this.anio || new Date().getFullYear(), (this.mes || new Date().getMonth() + 1), 1);
    return {
      descripcion: '',
      monto: null as number | null,
      estado: 'Pendiente' as 'Pendiente' | 'Pagado',
      mes: sig.getMonth() + 1,
      anio: sig.getFullYear(),
      tipo: (this.vista === 'enviados' ? 'enviado' : 'recibido') as 'enviado' | 'recibido',
    };
  }
}
