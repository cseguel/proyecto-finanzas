import { Component, OnInit, OnDestroy, AfterViewInit, ViewChild, ElementRef } from '@angular/core';
import { FinanzasService, EntradaFinanciera } from './finanzas.service';
import { Subscription } from 'rxjs';
import { Chart, registerables } from 'chart.js';
import jsPDF from 'jspdf';

Chart.register(...registerables);

const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const KATHY_RATIO = 0.3421;

// Colores para el gráfico de torta
const COLORES = ['#6366f1','#f43f5e','#f59e0b','#10b981','#3b82f6','#8b5cf6','#ec4899','#14b8a6','#f97316','#84cc16'];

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

export interface SliceTorta {
  categoria: string;
  monto: number;
  porcentaje: number;
  color: string;
  // SVG arc path
  d: string;
  // Para la leyenda: offset del stroke
  offset: number;
  dash: number;
}

export interface PresupuestoItem {
  categoria: string;
  limite: number;
  gasto: number;
  porcentaje: number;
  color: string;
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
  @ViewChild('balanceChart') balanceChartRef!: ElementRef<HTMLCanvasElement>;
  private chart: Chart | null = null;

  // Presupuesto por categoría
  presupuestoOpen = false;
  presupuestoLimites: Record<string, number> = {};
  presupuestoEditing: string | null = null;
  presupuestoEditValue = 0;
  allEntradas: EntradaFinanciera[] = [];
  cargando = true;
  mesLabel = '';
  historial: MesHistorial[] = [];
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

  private compartidosKathy(): EntradaFinanciera[] {
    if (this.activeProfile !== 'Katherine San Cristobal') return [];
    const base = this.allEntradas.filter(e => e.tipo === 'Compartido' && e.persona === this.activeProfile);
    return base.map(e => {
      const gastoCarlos = this.allEntradas.find(
        g => g.tipo === 'Gasto' && g.persona === 'Carlos Seguel' && g.descripcion === e.descripcion
      );
      if (gastoCarlos) {
        const montoBase = gastoCarlos.montoMensual ?? gastoCarlos.monto ?? 0;
        const calculado = Math.round(montoBase * KATHY_RATIO);
        return { ...e, montoMensual: calculado, monto: calculado };
      }
      return e;
    });
  }

  get totalGastos(): number {
    const gastos = this.misEntradas('Gasto').reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
    const compartidos = this.compartidosKathy().reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
    return gastos + compartidos;
  }

  get totalIngresos(): number {
    return this.misEntradas('Ingreso')
      .filter(e => e.estado === 'Pagado')
      .reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
  }

  get gastosPagados(): number {
    const gastos = this.misEntradas('Gasto').filter(e => e.estado === 'Pagado').reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
    const compartidos = this.compartidosKathy().filter(e => e.estado === 'Pagado').reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
    return gastos + compartidos;
  }

  get gastosPendientes(): number {
    const gastos = this.misEntradas('Gasto').filter(e => e.estado === 'Pendiente').reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
    const compartidos = this.compartidosKathy().filter(e => e.estado === 'Pendiente').reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
    return gastos + compartidos;
  }

  get balance(): number {
    return this.totalIngresos - this.totalGastos;
  }

  get porcentajePagado(): number {
    if (this.totalGastos === 0) return 0;
    return Math.round((this.gastosPagados / this.totalGastos) * 100);
  }

  // --- Indicador de progreso (cantidad de registros) ---
  get cantidadGastosPagados(): number {
    const gastos = this.misEntradas('Gasto').filter(e => e.estado === 'Pagado').length;
    const compartidos = this.compartidosKathy().filter(e => e.estado === 'Pagado').length;
    return gastos + compartidos;
  }

  get totalRegistrosGasto(): number {
    return this.misEntradas('Gasto').length + this.compartidosKathy().length;
  }

  // --- Gráfico de torta por categoría ---
  private getCategoriaGasto(descripcion: string): string {
    return CATEGORIAS[descripcion] ?? 'Otros';
  }

  get slicesTorta(): SliceTorta[] {
    const todosGastos = [
      ...this.misEntradas('Gasto'),
      ...this.compartidosKathy(),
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

    // Construir arcos SVG (donut con r=15.9, circunferencia=100 aprox usando stroke-dasharray)
    const circunferencia = 100;
    let acumulado = 0;
    return sorted.map(([cat, monto], i) => {
      const porcentaje = monto / total;
      const dash = porcentaje * circunferencia;
      const offset = circunferencia - acumulado * circunferencia;
      acumulado += porcentaje;
      return {
        categoria: cat,
        monto,
        porcentaje: Math.round(porcentaje * 100),
        color: COLORES[i % COLORES.length],
        d: '',
        offset,
        dash,
      };
    });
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

    const resultados: MesHistorial[] = [];
    for (const m of meses) {
      const data = await this.finanzasService.getEntradasMes(m.mes, m.anio);
      const perfil = this.activeProfile;

      const gastos = data
        .filter(e => e.tipo === 'Gasto' && e.persona === perfil)
        .reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);

      // Compartidos Kathy
      let compartidos = 0;
      if (perfil === 'Katherine San Cristobal') {
        const base = data.filter(e => e.tipo === 'Compartido' && e.persona === perfil);
        compartidos = base.reduce((s, e) => {
          const gastoCarlos = data.find(g => g.tipo === 'Gasto' && g.persona === 'Carlos Seguel' && g.descripcion === e.descripcion);
          if (gastoCarlos) return s + Math.round((gastoCarlos.montoMensual ?? gastoCarlos.monto ?? 0) * KATHY_RATIO);
          return s + (e.montoMensual ?? e.monto ?? 0);
        }, 0);
      }

      const ingresos = data
        .filter(e => e.tipo === 'Ingreso' && e.persona === perfil && e.estado === 'Pagado')
        .reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);

      resultados.push({ label: m.label, gastos: gastos + compartidos, ingresos, barHeight: 0, barHeightIng: 0 });
    }

    // Normalizar alturas de barras (0-100)
    const maxVal = Math.max(...resultados.map(r => Math.max(r.gastos, r.ingresos)), 1);
    for (const r of resultados) {
      r.barHeight = Math.round((r.gastos / maxVal) * 100);
      r.barHeightIng = Math.round((r.ingresos / maxVal) * 100);
    }

    this.historial = resultados;
    this.cargandoHistorial = false;
    setTimeout(() => this.renderChart(), 50);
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
    const categorias = [...new Set(this.slicesTorta.map(s => s.categoria))];
    const allCats = ['Arriendo','Deudas','Servicios','Transporte','Hogar','Seguros','Familia','Varios','Educación','Salud','Ahorro','Otros'];
    const cats = [...new Set([...categorias, ...allCats.filter(c => this.presupuestoLimites[c])])];
    return cats.map((cat, i) => {
      const gasto = this.slicesTorta.find(s => s.categoria === cat)?.monto ?? 0;
      const limite = this.presupuestoLimites[cat] ?? 0;
      const porcentaje = limite > 0 ? Math.min(100, Math.round((gasto / limite) * 100)) : 0;
      return { categoria: cat, limite, gasto, porcentaje, color: COLORES[i % COLORES.length] };
    });
  }

  // ─── Exportar PDF ─────────────────────────────────────
  exportarPDF(): void {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const perfil = this.activeProfile;
    const mesLabel = this.mesLabel;

    // Fondo oscuro
    doc.setFillColor(7, 9, 26);
    doc.rect(0, 0, 210, 297, 'F');

    // Header
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.setTextColor(241, 245, 249);
    doc.text('NuestrApp', 20, 24);

    doc.setFontSize(12);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(`Resumen financiero — ${mesLabel}`, 20, 32);
    doc.text(`Perfil: ${perfil}`, 20, 38);

    // Línea separadora
    doc.setDrawColor(30, 32, 53);
    doc.line(20, 42, 190, 42);

    // Resumen balance
    const y0 = 52;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(148, 163, 184);
    doc.text('RESUMEN DEL MES', 20, y0);

    const rows = [
      { label: 'Ingresos', value: this.totalIngresos, color: [16, 185, 129] },
      { label: 'Gastos', value: this.totalGastos, color: [244, 63, 94] },
      { label: 'Balance', value: this.balance, color: this.balance >= 0 ? [99, 102, 241] : [244, 63, 94] },
      { label: 'Pagado', value: this.gastosPagados, color: [16, 185, 129] },
      { label: 'Pendiente', value: this.gastosPendientes, color: [245, 158, 11] },
    ];

    rows.forEach((r, i) => {
      const y = y0 + 12 + i * 10;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      doc.setTextColor(203, 213, 225);
      doc.text(r.label, 20, y);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(r.color[0], r.color[1], r.color[2]);
      const formatted = '$' + Math.abs(r.value).toLocaleString('es-CL');
      doc.text((r.value < 0 ? '-' : '') + formatted, 190, y, { align: 'right' });
    });

    // Tabla de gastos por categoría
    const y1 = y0 + 12 + rows.length * 10 + 12;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(148, 163, 184);
    doc.text('GASTOS POR CATEGORÍA', 20, y1);

    this.slicesTorta.slice(0, 12).forEach((s, i) => {
      const y = y1 + 10 + i * 9;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(203, 213, 225);
      doc.text(`${s.porcentaje}%  ${s.categoria}`, 20, y);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(241, 245, 249);
      doc.text('$' + s.monto.toLocaleString('es-CL'), 190, y, { align: 'right' });
    });

    // Footer
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(`Generado el ${new Date().toLocaleDateString('es-CL')} — NuestrApp`, 20, 287);

    doc.save(`NuestrApp-${mesLabel.replace(' ', '-')}-${perfil.split(' ')[0]}.pdf`);
  }

  private renderChart(): void {
    if (!this.balanceChartRef?.nativeElement) return;
    if (this.chart) { this.chart.destroy(); this.chart = null; }

    const labels = this.historial.map(h => h.label);
    const balances = this.historial.map(h => h.ingresos - h.gastos);
    const ingresos = this.historial.map(h => h.ingresos);
    const gastos = this.historial.map(h => h.gastos);

    this.chart = new Chart(this.balanceChartRef.nativeElement, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Balance',
            data: balances,
            borderColor: '#6366f1',
            backgroundColor: 'rgba(99,102,241,0.1)',
            fill: true,
            tension: 0.4,
            pointBackgroundColor: '#6366f1',
            pointRadius: 4,
          },
          {
            label: 'Ingresos',
            data: ingresos,
            borderColor: '#10b981',
            backgroundColor: 'transparent',
            tension: 0.4,
            pointBackgroundColor: '#10b981',
            pointRadius: 3,
          },
          {
            label: 'Gastos',
            data: gastos,
            borderColor: '#f43f5e',
            backgroundColor: 'transparent',
            tension: 0.4,
            pointBackgroundColor: '#f43f5e',
            pointRadius: 3,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            labels: { color: '#94a3b8', font: { family: 'Inter', size: 11 }, boxWidth: 12 },
          },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const val = ctx.raw as number;
                return ` ${ctx.dataset.label}: $${Math.abs(val).toLocaleString('es-CL')}`;
              },
            },
          },
        },
        scales: {
          x: { ticks: { color: '#64748b', font: { family: 'Inter', size: 11 } }, grid: { color: 'rgba(255,255,255,0.05)' } },
          y: {
            ticks: {
              color: '#64748b',
              font: { family: 'Inter', size: 10 },
              callback: (v) => '$' + (Number(v) / 1000).toFixed(0) + 'k',
            },
            grid: { color: 'rgba(255,255,255,0.05)' },
          },
        },
      },
    });
  }
}
