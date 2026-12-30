import { Component, OnDestroy } from '@angular/core';
import * as pdfjsLib from 'pdfjs-dist';

(pdfjsLib as any).GlobalWorkerOptions.workerSrc = '/assets/pdf.worker.min.js';

export interface Movimiento {
  fecha: string;
  descripcion: string;
  cargo: number | null;
  abono: number | null;
  cuotaActual: number | null;
  totalCuotas: number | null;
  categoria: string;
}

export interface ResumenPago {
  montoFacturado: number | null;
  montoMinimo: number | null;
  periodo: string;
}

const MESES_ES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

const BANCOS: { nombre: string; patron: RegExp }[] = [
  { nombre: 'Banco de Chile', patron: /BANCO\s*DE\s*CHILE|BANCO\s*CHILE/i },
  { nombre: 'BCI',            patron: /\bBCI\b|BANCO\s*CREDITO.*INVERSIONES/i },
  { nombre: 'Santander',      patron: /SANTANDER/i },
  { nombre: 'BancoEstado',    patron: /BANCOESTADO|BANCO\s*ESTADO/i },
  { nombre: 'Scotiabank',     patron: /SCOTIABANK/i },
  { nombre: 'Itau',           patron: /ITA[UÚ]/i },
  { nombre: 'BICE',           patron: /\bBICE\b/i },
  { nombre: 'Security',       patron: /BANCO\s*SECURITY/i },
  { nombre: 'Falabella',      patron: /FALABELLA/i },
  { nombre: 'Ripley',         patron: /RIPLEY/i },
];

@Component({
  selector: 'app-estado-cuenta',
  templateUrl: './estado-cuenta.component.html',
  styleUrls: ['./estado-cuenta.component.scss'],
})
export class EstadoCuentaComponent implements OnDestroy {
  paso: 'upload' | 'password' | 'loading' | 'result' | 'error' = 'upload';
  password = '';
  errorMsg = '';
  fileName = '';
  showPassword = false;
  movimientos: Movimiento[] = [];
  resumenPago: ResumenPago = { montoFacturado: null, montoMinimo: null, periodo: '' };
  mesSeleccionado = 'todos';
  bancoDetectado = '';
  busqueda = '';

  categoriasPersonalizadas = new Map<string, string>();
  editandoCategoria: string | null = null;
  editValor = '';

  private pdfBytes: ArrayBuffer | null = null;

  // Búsqueda
  get movimientosBuscados(): Movimiento[] {
    const base = this.movimientosFiltrados;
    if (!this.busqueda.trim()) return base;
    const q = this.busqueda.toLowerCase();
    return base.filter(m =>
      m.descripcion.toLowerCase().includes(q) ||
      m.fecha.includes(q) ||
      m.categoria.toLowerCase().includes(q)
    );
  }

  // Filtro por mes
  get mesesDisponibles(): string[] {
    const set = new Set<string>();
    for (const m of this.movimientos) {
      const label = this.mesDesde(m.fecha);
      if (label) set.add(label);
    }
    return ['todos', ...Array.from(set)];
  }

  get movimientosFiltrados(): Movimiento[] {
    if (this.mesSeleccionado === 'todos') return this.movimientos;
    return this.movimientos.filter(m => this.mesDesde(m.fecha) === this.mesSeleccionado);
  }

  private mesDesde(fecha: string): string {
    const m = fecha.match(/(\d{2})[\/\-](\d{2})[\/\-](\d{2,4})/);
    if (!m) return '';
    const mes = parseInt(m[2], 10) - 1;
    const anio = m[3].length === 2 ? 2000 + parseInt(m[3], 10) : parseInt(m[3], 10);
    return `${MESES_ES[mes]} ${anio}`;
  }

  // Totales
  get totalCargos(): number { return this.movimientosFiltrados.reduce((s, m) => s + (m.cargo ?? 0), 0); }
  get totalAbonos(): number { return this.movimientosFiltrados.reduce((s, m) => s + (m.abono ?? 0), 0); }
  get balance(): number { return this.totalAbonos - this.totalCargos; }

  get deudaCuotasPendientes(): number {
    return this.movimientosFiltrados
      .filter(m => m.cargo && m.cuotaActual !== null && m.totalCuotas !== null)
      .reduce((s, m) => s + m.cargo! * (m.totalCuotas! - m.cuotaActual!), 0);
  }

  get topGastos(): Movimiento[] {
    return [...this.movimientosFiltrados].filter(m => (m.cargo ?? 0) > 0)
      .sort((a, b) => (b.cargo ?? 0) - (a.cargo ?? 0)).slice(0, 5);
  }

  // Categorías con renombrado personalizado
  get porCategoria(): { key: string; label: string; total: number }[] {
    const map = new Map<string, number>();
    for (const m of this.movimientosFiltrados) {
      if (!m.cargo) continue;
      map.set(m.categoria, (map.get(m.categoria) ?? 0) + m.cargo);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10)
      .map(([key, total]) => ({
        key,
        label: this.categoriasPersonalizadas.get(key) ?? key,
        total,
      }));
  }

  /** Los getters crean objetos nuevos en cada ciclo; sin esto se recrean las filas y se pierde el foco al editar. */
  porClave(_: number, cat: { key: string }): string {
    return cat.key;
  }

  /** Ancho de barra relativo a la categoría mayor. */
  anchoCategoria(total: number): number {
    return (total / (this.porCategoria[0]?.total || 1)) * 100;
  }

  // Edición inline de categoría
  iniciarEdicionCategoria(key: string, labelActual: string): void {
    this.editandoCategoria = key;
    this.editValor = labelActual;
  }

  guardarCategoria(key: string): void {
    const v = this.editValor.trim();
    if (v && v !== key) this.categoriasPersonalizadas.set(key, v);
    else this.categoriasPersonalizadas.delete(key);
    this.editandoCategoria = null;
  }

  cancelarEdicion(): void { this.editandoCategoria = null; }

  // Archivo
  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.fileName = file.name;
    const reader = new FileReader();
    reader.onload = (e) => { this.pdfBytes = e.target?.result as ArrayBuffer; this.parsePdf(''); };
    reader.readAsArrayBuffer(file);
  }

  solicitarPassword(): void { this.paso = 'password'; this.password = ''; this.errorMsg = ''; }
  confirmarPassword(): void { if (this.password.trim()) this.parsePdf(this.password); }

  // PDF.js
  private async parsePdf(password: string): Promise<void> {
    if (!this.pdfBytes) return;
    this.paso = 'loading';
    this.errorMsg = '';
    try {
      const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(this.pdfBytes.slice(0)), password }).promise;
      const todasLineas: string[] = [];
      for (let p = 1; p <= pdf.numPages; p++) {
        const page = await pdf.getPage(p);
        const content = await page.getTextContent();
        const mapaY = new Map<number, { x: number; str: string }[]>();
        for (const item of content.items as any[]) {
          const str: string = item.str ?? '';
          if (!str.trim()) continue;
          const y = Math.round(item.transform[5]);
          if (!mapaY.has(y)) mapaY.set(y, []);
          mapaY.get(y)!.push({ x: item.transform[4], str });
        }
        [...mapaY.keys()].sort((a, b) => b - a).forEach(y => {
          const linea = mapaY.get(y)!.sort((a, b) => a.x - b.x).map(i => i.str).join(' ').replace(/\s{2,}/g, ' ').trim();
          if (linea) todasLineas.push(linea);
        });
      }
      this.bancoDetectado = this.detectarBanco(todasLineas);
      this.resumenPago = this.extraerResumenPago(todasLineas);
      this.movimientos = this.extraerMovimientos(todasLineas);
      this.mesSeleccionado = 'todos';
      this.busqueda = '';
      this.categoriasPersonalizadas.clear();
      this.paso = 'result';
    } catch (err: any) {
      const msg = (err?.message ?? '').toLowerCase();
      const esClave = err?.name === 'PasswordException' || err?.code === 1 || err?.code === 2 || msg.includes('password');
      if (esClave) {
        if (password === '') { this.solicitarPassword(); }
        else { this.paso = 'password'; this.errorMsg = 'Contraseña incorrecta. Intenta nuevamente.'; }
      } else {
        this.paso = 'error';
        this.errorMsg = 'No se pudo leer el PDF. Asegúrate de que sea un estado de cuenta válido.';
      }
    }
  }

  // Detección de banco
  private detectarBanco(lineas: string[]): string {
    const muestra = lineas.slice(0, 20).join(' ');
    for (const b of BANCOS) {
      if (b.patron.test(muestra)) return b.nombre;
    }
    return '';
  }

  // Resumen pago
  private extraerResumenPago(lineas: string[]): ResumenPago {
    const rNum = /\$?\s*(\d{1,3}(?:\.\d{3})+(?:,\d{2})?|\d{4,}(?:,\d{2})?)/;
    let montoFacturado: number | null = null;
    let montoMinimo: number | null = null;
    let periodo = '';
    for (let i = 0; i < lineas.length; i++) {
      const upper = lineas[i].toUpperCase();
      if (!montoFacturado && /MONTO\s*(TOTAL\s*)?FACTURADO\s*A\s*PAGAR/.test(upper)) {
        for (const src of [lineas[i], lineas[i + 1] ?? '']) {
          const m = src.match(rNum); if (m) { montoFacturado = this.parseCLP(m[1]); break; }
        }
      }
      if (!montoMinimo && /MONTO\s*M[IÍ]NIMO\s*A\s*PAGAR/.test(upper)) {
        for (const src of [lineas[i], lineas[i + 1] ?? '']) {
          const m = src.match(rNum); if (m) { montoMinimo = this.parseCLP(m[1]); break; }
        }
      }
      if (!periodo && /PER[IÍ]ODO\s*(DE\s*FACTURACI[OÓ]N|ACTUAL)/.test(upper)) {
        const fechas = [...lineas[i].matchAll(/\d{2}[\/\-]\d{2}[\/\-]\d{2,4}/g)].map(m => m[0]);
        if (fechas.length >= 2) periodo = `${fechas[0]} al ${fechas[1]}`;
        else if (fechas.length === 1) periodo = fechas[0];
      }
    }
    return { montoFacturado, montoMinimo, periodo };
  }

  // Parser movimientos
  private extraerMovimientos(lineas: string[]): Movimiento[] {
    const movimientos: Movimiento[] = [];
    const rFecha = /^(\d{2}[\/\-]\d{2}[\/\-](?:\d{4}|\d{2}))/;
    const rNum = /\b(\d{1,3}(?:\.\d{3})+(?:,\d{2})?|\d{4,}(?:,\d{2})?)\b/g;
    for (const linea of lineas) {
      const fechaMatch = linea.match(rFecha);
      if (!fechaMatch) continue;
      const fecha = fechaMatch[1];
      const resto = linea.slice(fechaMatch[0].length).trim();
      const nums = [...resto.matchAll(rNum)].map(m => this.parseCLP(m[1])).filter(n => n >= 1 && n < 100_000_000);
      if (nums.length === 0) continue;
      const descripcion = resto.replace(rNum, '').replace(/[|]/g, ' ').replace(/\s{2,}/g, ' ').trim();
      if (descripcion.length < 3) continue;
      const cuotaMatch = linea.match(/\b(\d{1,2})\/(\d{1,2})\b/);
      let cuotaActual: number | null = null;
      let totalCuotas: number | null = null;
      if (cuotaMatch) {
        const a = parseInt(cuotaMatch[1], 10), b = parseInt(cuotaMatch[2], 10);
        if (a >= 1 && a <= b && b <= 99) { cuotaActual = a; totalCuotas = b; }
      }
      const upper = descripcion.toUpperCase();
      const esAbono = /ABONO|DEP[OÓ]SITO|TRANSFER.*RECIB|REMUNER|SUELDO|PAGO RECIB/.test(upper);
      const categoria = descripcion.trim().split(/\s+/).slice(0, 2).join(' ').toUpperCase();
      movimientos.push({ fecha, descripcion, cargo: esAbono ? null : nums[0], abono: esAbono ? nums[0] : null, cuotaActual, totalCuotas, categoria });
    }
    return movimientos;
  }

  private parseCLP(s: string): number { return parseFloat(s.replace(/\./g, '').replace(',', '.')); }

  resetear(): void {
    this.paso = 'upload'; this.password = ''; this.errorMsg = '';
    this.fileName = ''; this.movimientos = []; this.pdfBytes = null;
    this.resumenPago = { montoFacturado: null, montoMinimo: null, periodo: '' };
    this.mesSeleccionado = 'todos'; this.bancoDetectado = ''; this.busqueda = '';
    this.categoriasPersonalizadas.clear(); this.editandoCategoria = null;
  }

  ngOnDestroy(): void { this.pdfBytes = null; }

  formatCLP(n: number | null): string {
    if (n == null) return '-';
    return (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('es-CL');
  }
}
