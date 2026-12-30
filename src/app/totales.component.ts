import { Component, OnInit, OnDestroy } from '@angular/core';
import { FinanzasService, EntradaFinanciera, calcularGastosPuros, calcularCompartidos, calcularTotalIngresos, calcularTotalGastos, calcularBalance } from './finanzas.service';
import { Subscription } from 'rxjs';
import jsPDF from 'jspdf';

const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

// Mapa de categorías por descripción
const CATEGORIAS: Record<string, string> = {
  'Arriendo Depto Stgo': 'Arriendo',
  'Arriendo Depto Talca': 'Arriendo',
  'Estacionamiento Stgo': 'Arriendo',
  'Gastos Comunes': 'Arriendo',
  'Crédito BCH Compra Cartera': 'Deudas',
  'Credito BCH Compra Cartera': 'Deudas',
  'CAE': 'Deudas',
  'CMR': 'Deudas',
  'Cencosud': 'Deudas',
  'Falabella': 'Deudas',
  'Ripley': 'Deudas',
  'Banco Estado': 'Deudas',
  'ENEL': 'Servicios',
  'Aguas Andinas': 'Servicios',
  'Movistar Movil': 'Servicios',
  'Movistar Hogar': 'Servicios',
  'WOM': 'Servicios',
  'Claro': 'Servicios',
  'VTR Talca': 'Servicios',
  'Tag': 'Transporte',
  'GPS JAC': 'Transporte',
  'Bencina': 'Transporte',
  'Peajes / TAG Total': 'Transporte',
  'Aseo Santiago': 'Hogar',
  'Aseo Depto': 'Hogar',
  'Seguro JAC': 'Seguros',
  'Mesada Chaskis': 'Familia',
  'POLLA Talca': 'Varios',
  'POLLA San Rafael': 'Varios',
  'Bomberos': 'Varios',
  'UCM': 'Educación',
  'Terapia Sandra': 'Salud',
  'Psiquiatra': 'Salud',
  'Pasajes': 'Transporte',
  'Ahorro Mercado Pago': 'Ahorro',
};

export interface GastoCategoria {
  categoria: string;
  monto: number;
  porcentaje: number; // del total de gastos
  ancho: number;      // 0-100 relativo a la categoría mayor
}

export interface PresupuestoItem {
  categoria: string;
  limite: number;
  gasto: number;
  porcentaje: number;
}

export interface MesHistorial {
  label: string;
  gastos: number;
  ingresos: number;
  barHeight: number; // 0-100 relativo al máximo
  barHeightIng: number;
}

@Component({
  selector: 'app-totales',
  templateUrl: './totales.component.html',
  styleUrls: ['./totales.component.scss'],
})
export class TotalesComponent implements OnInit, OnDestroy {
  private destroyed = false;

  // Presupuesto por categoría
  presupuestoOpen = false;
  presupuestoLimites: Record<string, number> = {};
  presupuestoEditing: string | null = null;
  presupuestoEditValue = 0;
  allEntradas: EntradaFinanciera[] = [];
  cargando = true;
  mesLabel = '';
  historial: MesHistorial[] = [];
  indiceMes = 5; // mes destacado en el gráfico
  cargandoHistorial = true;
  private sub: Subscription = new Subscription();

  constructor(public finanzasService: FinanzasService) {}

  ngOnInit(): void {
    this.loadPresupuesto();
    this.sub.add(
      this.finanzasService.entradas$.subscribe(data => {
        this.allEntradas = data;
        this.cargando = false;
        this.cargarHistorial();
      })
    );
    this.sub.add(
      this.finanzasService.mesActual$.subscribe(({ mes, anio }) => {
        this.mesLabel = MESES[mes - 1] + ' ' + anio;
        this.cargarHistorial();
      })
    );
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.sub.unsubscribe();
  }

  get activeProfile(): string {
    return this.finanzasService.getActiveProfile();
  }

  navegarMes(delta: number): void {
    this.finanzasService.navegarMes(delta);
  }

  /** Gastos puros del perfil (excluye Cobros y descripciones ya cubiertas por un Compartido). */
  private misGastosPuros(): EntradaFinanciera[] {
    return calcularGastosPuros(this.allEntradas, this.activeProfile);
  }

  private misCompartidos(): EntradaFinanciera[] {
    return calcularCompartidos(this.allEntradas, this.activeProfile);
  }

  get totalGastos(): number {
    return calcularTotalGastos(this.allEntradas, this.activeProfile);
  }

  get totalIngresos(): number {
    return calcularTotalIngresos(this.allEntradas, this.activeProfile);
  }

  get gastosPagados(): number {
    const gastos = this.misGastosPuros().filter(e => e.estado === 'Pagado').reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
    const compartidos = this.misCompartidos().filter(e => e.estado === 'Pagado').reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
    return gastos + compartidos;
  }

  get gastosPendientes(): number {
    const gastos = this.misGastosPuros().filter(e => e.estado === 'Pendiente').reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
    const compartidos = this.misCompartidos().filter(e => e.estado === 'Pendiente').reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
    return gastos + compartidos;
  }

  get balance(): number {
    return calcularBalance(this.allEntradas, this.activeProfile);
  }

  get porcentajePagado(): number {
    if (this.totalGastos === 0) return 0;
    return Math.round((this.gastosPagados / this.totalGastos) * 100);
  }

  // --- Indicador de progreso (cantidad de registros) ---
  get cantidadGastosPagados(): number {
    const gastos = this.misGastosPuros().filter(e => e.estado === 'Pagado').length;
    const compartidos = this.misCompartidos().filter(e => e.estado === 'Pagado').length;
    return gastos + compartidos;
  }

  get totalRegistrosGasto(): number {
    return this.misGastosPuros().length + this.misCompartidos().length;
  }

  // --- Gastos por categoría ---
  private getCategoriaGasto(descripcion: string): string {
    return CATEGORIAS[descripcion] ?? 'Otros';
  }

  get gastosPorCategoria(): GastoCategoria[] {
    const todosGastos = [
      ...this.misGastosPuros(),
      ...this.misCompartidos(),
    ];
    if (todosGastos.length === 0) return [];

    // Agrupar por categoría
    const agrupado = new Map<string, number>();
    for (const e of todosGastos) {
      const cat = this.getCategoriaGasto(e.descripcion);
      const monto = e.montoMensual ?? e.monto ?? 0;
      agrupado.set(cat, (agrupado.get(cat) ?? 0) + monto);
    }

    const total = Array.from(agrupado.values()).reduce((s, v) => s + v, 0);
    if (total === 0) return [];

    // Ordenar de mayor a menor
    const sorted = Array.from(agrupado.entries()).sort((a, b) => b[1] - a[1]);

    const mayor = sorted[0][1];
    return sorted.map(([categoria, monto]) => ({
      categoria,
      monto,
      porcentaje: Math.round((monto / total) * 100),
      ancho: (monto / mayor) * 100,
    }));
  }

  // --- Historial de los últimos 6 meses ---
  async cargarHistorial(): Promise<void> {
    this.cargandoHistorial = true;
    const { mes, anio } = this.finanzasService.getMesActual();
    const meses: { mes: number; anio: number; label: string }[] = [];

    for (let i = 5; i >= 0; i--) {
      const d = new Date(anio, mes - 1 - i, 1);
      meses.push({ mes: d.getMonth() + 1, anio: d.getFullYear(), label: MESES[d.getMonth()].slice(0, 3) });
    }

    try {
      const resultados: MesHistorial[] = [];
      for (const m of meses) {
        if (this.destroyed) return;
        const data = await this.finanzasService.getEntradasMes(m.mes, m.anio);
        const perfil = this.activeProfile;

        const gastos = calcularTotalGastos(data, perfil);
        const ingresos = calcularTotalIngresos(data, perfil);

        resultados.push({ label: m.label, gastos, ingresos, barHeight: 0, barHeightIng: 0 });
      }

      if (this.destroyed) return;

      const maxVal = Math.max(...resultados.map(r => Math.max(r.gastos, r.ingresos)), 1);
      for (const r of resultados) {
        r.barHeight = Math.round((r.gastos / maxVal) * 100);
        r.barHeightIng = Math.round((r.ingresos / maxVal) * 100);
      }

      this.historial = resultados;
      this.cargandoHistorial = false;
    } catch (err) {
      console.error('Error al cargar historial:', err);
      this.cargandoHistorial = false;
    }
  }

  // ─── Presupuesto por categoría ──────────────────────────
  private get presupuestoKey(): string {
    return `presupuesto-${this.activeProfile}`;
  }

  loadPresupuesto(): void {
    const raw = localStorage.getItem(this.presupuestoKey);
    this.presupuestoLimites = raw ? JSON.parse(raw) : {};
  }

  savePresupuesto(): void {
    localStorage.setItem(this.presupuestoKey, JSON.stringify(this.presupuestoLimites));
  }

  startEditPresupuesto(cat: string): void {
    this.presupuestoEditing = cat;
    this.presupuestoEditValue = this.presupuestoLimites[cat] ?? 0;
  }

  confirmEditPresupuesto(): void {
    if (this.presupuestoEditing) {
      this.presupuestoLimites[this.presupuestoEditing] = this.presupuestoEditValue;
      this.savePresupuesto();
      this.presupuestoEditing = null;
    }
  }

  get presupuestoItems(): PresupuestoItem[] {
    const categorias = [...new Set(this.gastosPorCategoria.map(s => s.categoria))];
    const allCats = ['Arriendo','Deudas','Servicios','Transporte','Hogar','Seguros','Familia','Varios','Educación','Salud','Ahorro','Otros'];
    const cats = [...new Set([...categorias, ...allCats.filter(c => this.presupuestoLimites[c])])];
    return cats.map(cat => {
      const gasto = this.gastosPorCategoria.find(s => s.categoria === cat)?.monto ?? 0;
      const limite = this.presupuestoLimites[cat] ?? 0;
      const porcentaje = limite > 0 ? Math.min(100, Math.round((gasto / limite) * 100)) : 0;
      return { categoria: cat, limite, gasto, porcentaje };
    });
  }

  /** Los getters crean objetos nuevos en cada ciclo; sin esto se recrean las filas y se pierde el foco al editar. */
  porCategoria(_: number, item: { categoria: string }): string {
    return item.categoria;
  }

  get hayLimites(): boolean {
    return this.presupuestoItems.some(i => i.limite > 0);
  }

  diferencia(item: PresupuestoItem): number {
    return Math.abs(item.limite - item.gasto);
  }

  get mesElegido(): MesHistorial | undefined {
    return this.historial[this.indiceMes];
  }

  // ─── Exportar PDF ─────────────────────────────────────
  exportarPDF(): void {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const perfil = this.activeProfile;
    const mesLabel = this.mesLabel;

    const clp = (n: number) => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('es-CL');
    const tinta = () => doc.setTextColor(28, 20, 35);
    const gris = () => doc.setTextColor(108, 101, 121);

    // Encabezado ciruela con los dos círculos de la marca
    doc.setFillColor(59, 22, 80);
    doc.rect(0, 0, 210, 58, 'F');
    doc.setFillColor(74, 144, 236);
    doc.circle(177, 14, 5, 'F');
    doc.setFillColor(240, 106, 160);
    doc.circle(184, 14, 5, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('NuestrApp', 20, 16);
    doc.setFontSize(26);
    doc.text(clp(this.balance), 20, 38);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(216, 196, 228);
    doc.text(`Balance de ${mesLabel.toLowerCase()}, ${perfil}`, 20, 47);

    const titulo = (texto: string, y: number) => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      tinta();
      doc.text(texto, 20, y);
    };
    const fila = (label: string, valor: string, y: number) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      gris();
      doc.text(label, 20, y);
      doc.setFont('helvetica', 'bold');
      tinta();
      doc.text(valor, 190, y, { align: 'right' });
      doc.setDrawColor(229, 225, 234);
      doc.line(20, y + 3.5, 190, y + 3.5);
    };

    titulo('Resumen del mes', 74);
    const rows: [string, number][] = [
      ['Ingresos recibidos', this.totalIngresos],
      ['Gastos totales', this.totalGastos],
      ['Pagado', this.gastosPagados],
      ['Pendiente', this.gastosPendientes],
    ];
    rows.forEach(([label, valor], i) => fila(label, clp(valor), 85 + i * 10));

    titulo('Gastos por categoría', 138);
    this.gastosPorCategoria.slice(0, 12).forEach((s, i) =>
      fila(`${s.categoria} (${s.porcentaje}%)`, clp(s.monto), 149 + i * 10));

    // Pie
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    gris();
    doc.text(`Generado el ${new Date().toLocaleDateString('es-CL')}`, 20, 287);

    doc.save(`NuestrApp-${mesLabel.replace(' ', '-')}-${perfil.split(' ')[0]}.pdf`);
  }
}
