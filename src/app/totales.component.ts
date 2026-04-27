import { Component, OnInit, OnDestroy } from '@angular/core';
import { FinanzasService, EntradaFinanciera } from './finanzas.service';
import { Subscription } from 'rxjs';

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
  allEntradas: EntradaFinanciera[] = [];
  cargando = true;
  mesLabel = '';
  historial: MesHistorial[] = [];
  cargandoHistorial = true;
  private sub: Subscription = new Subscription();

  constructor(public finanzasService: FinanzasService) {}

  ngOnInit(): void {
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
  }
}
