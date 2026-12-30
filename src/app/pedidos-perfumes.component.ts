import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Firestore, collection, collectionData, addDoc, doc, updateDoc, deleteDoc, serverTimestamp } from '@angular/fire/firestore';
import { query, where } from '@angular/fire/firestore';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { FinanzasService } from './finanzas.service';

export interface ItemPedido {
  perfume: string;
  ml?: number | null;
  precio?: number | null;
  precioCompra?: number | null;
  cantidad: number;
}

export interface PedidoPerfume {
  id?: string;
  clienta: string;
  items?: ItemPedido[];
  // campos legacy (registros anteriores)
  perfume?: string;
  ml?: number | null;
  cantidad?: number | null;
  precio?: number | null;
  precioCompra?: number | null;
  fechaPedido: string;
  estado: string | string[];
  nota?: string;
}

interface CatalogoItem {
  nombre: string;
  precio: string;
  categoria: string;
}

const OPCIONES_ML = [
  { ml: 100, precio: 15000 },
  { ml: 50,  precio: 8500  },
  { ml: 20,  precio: 5000  },
];

@Component({
  selector: 'app-pedidos-perfumes',
  templateUrl: './pedidos-perfumes.component.html',
  styleUrls: ['./pedidos-perfumes.component.scss'],
})
export class PedidosPerfumesComponent implements OnInit {
  pedidos$!: Observable<PedidoPerfume[]>;
  modalAbierto = false;
  mostrarPrecioCompra = false;
  mostrarPreciosSugerencias = false;
  editandoId: string | null = null;
  confirmandoEliminarId: string | null = null;

  formData: { clienta: string; fechaPedido: string; estado: PedidoPerfume['estado']; nota: string } = this.emptyFormData();
  formItems: ItemPedido[] = [this.emptyItem()];
  readonly opcionesMl = OPCIONES_ML;
  readonly estadoOpciones: string[] = ['Pendiente de compra', 'Comprado', 'Entregado', 'Pagado'];
  private estadoOriginal: string | string[] | null = null;
  formEstados: string[] = ['Pendiente de compra'];
  openEstadoMenuId: string | null = null;

  // Catálogo de precios
  catalogo: CatalogoItem[] = [];
  sugerenciasIdx: number | null = null;

  constructor(private firestore: Firestore, private finanzasService: FinanzasService, private http: HttpClient) {}

  ngOnInit(): void {
    const col = collection(this.firestore, 'pedidos_perfumes');
    const q = query(col, where('persona', '==', 'Katherine San Cristobal'));
    this.pedidos$ = (collectionData(q, { idField: 'id' }) as Observable<PedidoPerfume[]>).pipe(
      map(list => list.sort((a, b) => b.fechaPedido.localeCompare(a.fechaPedido)))
    );
    // Cargar catálogo de precios
    this.http.get<CatalogoItem[]>('/assets/precios-parfums.json').subscribe({
      next: data => this.catalogo = data,
      error: () => this.catalogo = [],
    });
  }

  getSugerencias(termino: string): CatalogoItem[] {
    if (!termino || termino.trim().length < 2) return [];
    const q = termino.toLowerCase();
    return this.catalogo.filter(p => p.nombre.toLowerCase().includes(q)).slice(0, 8);
  }

  seleccionarProducto(idx: number, prod: CatalogoItem): void {
    this.formItems[idx].perfume = prod.nombre;
    this.formItems[idx].precioCompra = this.parsePrecio(prod.precio);

    // Detectar ml en el nombre (ej: "100ML", "100 ML", "50ml")
    const match = prod.nombre.match(/(\d+)\s*ml/i);
    if (match) {
      const ml = parseInt(match[1], 10);
      const opcion = this.opcionesMl.find(o => o.ml === ml);
      if (opcion) {
        this.formItems[idx].ml = opcion.ml;
        this.formItems[idx].precio = opcion.precio;
      }
    }

    this.sugerenciasIdx = null;
  }

  private parsePrecio(s: string): number {
    // Convierte "$15.900" → 15900
    return parseInt(s.replace(/\$|\./g, '').trim(), 10) || 0;
  }

  onFocusPerfume(idx: number): void {
    this.sugerenciasIdx = idx;
  }

  onBlurPerfume(): void {
    // Pequeño delay para que mousedown en sugerencia se ejecute primero
    setTimeout(() => { this.sugerenciasIdx = null; }, 150);
  }

  // ── Filtros y búsqueda ───────────────────────────────────────────────
  filtroTexto = '';
  filtroEstado = '';
  mostrarTop = false;

  pedidosFiltrados(lista: PedidoPerfume[]): PedidoPerfume[] {
    let resultado = lista.filter(p => {
      const t = this.filtroTexto.toLowerCase();
      return !t ||
        p.clienta.toLowerCase().includes(t) ||
        (p.items ?? []).some(i => i.perfume.toLowerCase().includes(t));
    });
    if (this.filtroEstado) {
      resultado = [
        ...resultado.filter(p => this.getEstados(p).includes(this.filtroEstado)),
        ...resultado.filter(p => !this.getEstados(p).includes(this.filtroEstado)),
      ];
    }
    return resultado;
  }

  filtrarPorClienta(nombre: string): void {
    this.filtroTexto = nombre;
    this.filtroEstado = '';
  }

  contarEstado(lista: PedidoPerfume[], estado: string): number {
    return lista.filter(p => this.getEstados(p).includes(estado)).length;
  }

  // ── Días en espera ───────────────────────────────────────────────────
  diasEspera(fechaPedido: string): number {
    const diff = Date.now() - new Date(fechaPedido + 'T12:00:00').getTime();
    return Math.floor(diff / 86400000);
  }

  // ── Helpers de estado (soporte array o string) ─────────────────────
  getEstados(p: PedidoPerfume): string[] {
    if (Array.isArray(p.estado)) return p.estado;
    return p.estado ? [p.estado as string] : [];
  }

  hasEstadoP(p: PedidoPerfume, e: string): boolean {
    return this.getEstados(p).includes(e);
  }

  /** Ítems del pedido; los registros antiguos guardaban un solo perfume en la raíz. */
  itemsDe(p: PedidoPerfume): ItemPedido[] {
    if (p.items && p.items.length > 0) return p.items.map(i => ({ ...i, cantidad: i.cantidad ?? 1 }));
    return p.perfume
      ? [{ perfume: p.perfume, ml: p.ml, precio: p.precio, precioCompra: p.precioCompra, cantidad: p.cantidad ?? 1 }]
      : [];
  }

  porIndice(i: number): number {
    return i;
  }

  totalPedido(p: PedidoPerfume): number {
    return this.itemsDe(p).reduce((s, i) => s + (i.precio ?? 0) * i.cantidad, 0);
  }

  estadoClase(e: string): string {
    if (e === 'Pagado') return 'bg-green-900/30 text-green-300';
    if (e === 'Entregado') return 'bg-brand-900/30 text-brand-300';
    if (e === 'Comprado') return 'bg-blue-900/30 text-blue-300';
    return 'bg-amber-900/30 text-amber-300';
  }

  hasFormEstado(e: string): boolean {
    return this.formEstados.includes(e);
  }

  toggleFormEstado(e: string): void {
    const idx = this.formEstados.indexOf(e);
    if (idx >= 0) {
      if (this.formEstados.length > 1) this.formEstados.splice(idx, 1);
    } else {
      this.formEstados.push(e);
    }
  }

  // ── Cambio rápido de estado ──────────────────────────────────────────
  async cambiarEstado(p: PedidoPerfume, estado: string): Promise<void> {
    if (!p.id) return;
    const current = this.getEstados(p);
    let newEstados: string[];
    if (current.includes(estado)) {
      newEstados = current.filter(e => e !== estado);
      if (newEstados.length === 0) newEstados = ['Pendiente de compra'];
    } else {
      newEstados = [...current, estado];
    }
    const nuevoEstado = newEstados.length === 1 ? newEstados[0] : newEstados;
    await updateDoc(doc(this.firestore, 'pedidos_perfumes', p.id), { estado: nuevoEstado, updatedAt: serverTimestamp() });
    if (!current.includes('Pagado') && newEstados.includes('Pagado')) {
      const items = p.items && p.items.length > 0
        ? p.items
        : (p.perfume ? [{ perfume: p.perfume, ml: p.ml, precio: p.precio, precioCompra: p.precioCompra, cantidad: p.cantidad ?? 1 }] : []);
      const totalVenta = items.reduce((s, i) => s + (i.precio ?? 0) * (i.cantidad ?? 1), 0);
      if (totalVenta > 0) {
        const [y, m] = p.fechaPedido.split('-').map(Number);
        await this.finanzasService.addEntry({
          tipo: 'Ingreso', persona: 'Katherine San Cristobal', categoria: 'Perfumes',
          descripcion: `Pedido perfumes - ${p.clienta}`,
          monto: totalVenta, montoMensual: totalVenta, estado: 'Pagado', mes: m, anio: y,
        });
      }
    }
  }

  // ── Cambio de múltiples estados desde select ────────────────────────
  async setEstados(p: PedidoPerfume, event: Event): Promise<void> {
    if (!p.id) return;
    const select = event.target as HTMLSelectElement;
    const selected = Array.from(select.selectedOptions).map(o => o.value);
    if (selected.length === 0) return;
    const nuevoEstado = selected.length === 1 ? selected[0] : selected;
    const current = this.getEstados(p);
    await updateDoc(doc(this.firestore, 'pedidos_perfumes', p.id), { estado: nuevoEstado, updatedAt: serverTimestamp() });
    if (!current.includes('Pagado') && selected.includes('Pagado')) {
      const items = p.items && p.items.length > 0
        ? p.items
        : (p.perfume ? [{ perfume: p.perfume, ml: p.ml, precio: p.precio, precioCompra: p.precioCompra, cantidad: p.cantidad ?? 1 }] : []);
      const totalVenta = items.reduce((s, i) => s + (i.precio ?? 0) * (i.cantidad ?? 1), 0);
      if (totalVenta > 0) {
        const [y, m] = p.fechaPedido.split('-').map(Number);
        await this.finanzasService.addEntry({
          tipo: 'Ingreso', persona: 'Katherine San Cristobal', categoria: 'Perfumes',
          descripcion: `Pedido perfumes - ${p.clienta}`,
          monto: totalVenta, montoMensual: totalVenta, estado: 'Pagado', mes: m, anio: y,
        });
      }
    }
  }

  // ── WhatsApp ─────────────────────────────────────────────────────────
  abrirWhatsApp(p: PedidoPerfume): void {
    const items = p.items && p.items.length > 0
      ? p.items
      : [{ perfume: p.perfume ?? '', ml: p.ml, precio: p.precio, cantidad: p.cantidad ?? 1 }];
    const detalles = items
      .map(i => `• ${i.perfume}${i.ml ? ` (${i.ml}ml)` : ''}${(i.cantidad ?? 1) > 1 ? ` x${i.cantidad}` : ''}`)
      .join('\n');
    const total = items.reduce((s, i) => s + (i.precio ?? 0) * (i.cantidad ?? 1), 0);
    const totalStr = total > 0
      ? `\n\n💰 *Total a cancelar: ${total.toLocaleString('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 })}*`
      : '';
    const msg = `Hola ${p.clienta} 🌸, tu pedido está listo:\n${detalles}${totalStr}\n\n¡Cuando quieras coordinamos la entrega!`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  }

  // ── Top perfumes ─────────────────────────────────────────────────────
  topPerfumes(lista: PedidoPerfume[]): { nombre: string; total: number }[] {
    const conteo: Record<string, number> = {};
    lista.forEach(p => {
      const items = p.items && p.items.length > 0
        ? p.items
        : (p.perfume ? [{ perfume: p.perfume, cantidad: p.cantidad ?? 1 }] : []);
      items.forEach(i => {
        const k = i.perfume.trim();
        conteo[k] = (conteo[k] ?? 0) + (i.cantidad ?? 1);
      });
    });
    return Object.entries(conteo)
      .map(([nombre, total]) => ({ nombre, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
  }

  private emptyFormData() {
    const hoy = new Date().toISOString().split('T')[0];
    return { clienta: '', fechaPedido: hoy, estado: 'Pendiente de compra' as PedidoPerfume['estado'], nota: '' };
  }

  private emptyItem(): ItemPedido {
    return { perfume: '', ml: null, precio: null, precioCompra: null, cantidad: 1 };
  }

  openNew(): void {
    this.editandoId = null;
    this.estadoOriginal = null;
    this.formData = this.emptyFormData();
    this.formEstados = ['Pendiente de compra'];
    this.formItems = [this.emptyItem()];
    this.mostrarPrecioCompra = false;
    this.modalAbierto = true;
  }

  openEdit(p: PedidoPerfume): void {
    this.editandoId = p.id ?? null;
    this.estadoOriginal = p.estado;
    this.formEstados = Array.isArray(p.estado) ? [...p.estado] : (p.estado ? [p.estado as string] : ['Pendiente de compra']);
    this.formData = { clienta: p.clienta, fechaPedido: p.fechaPedido, estado: this.formEstados[0] as any, nota: p.nota ?? '' };
    if (p.items && p.items.length > 0) {
      this.formItems = p.items.map(i => ({ ...i, cantidad: i.cantidad ?? 1 }));
    } else {
      // Compatibilidad con registros anteriores
      this.formItems = [{ perfume: p.perfume ?? '', ml: p.ml ?? null, precio: p.precio ?? null, precioCompra: p.precioCompra ?? null, cantidad: p.cantidad ?? 1 }];
    }
    this.modalAbierto = true;
  }

  closeModal(): void {
    this.modalAbierto = false;
    this.mostrarPrecioCompra = false;
    this.mostrarPreciosSugerencias = false;
  }

  addItem(): void { this.formItems.push(this.emptyItem()); }
  removeItem(i: number): void { if (this.formItems.length > 1) this.formItems.splice(i, 1); }

  togglePrecioCompra(): void {
    this.mostrarPrecioCompra = !this.mostrarPrecioCompra;
  }

  get formInvalido(): boolean {
    return !this.formData.clienta.trim() || !this.formData.fechaPedido ||
      this.formItems.some(i => !i.perfume.trim() || !i.ml);
  }

  async save(): Promise<void> {
    if (!this.formData.clienta.trim() || !this.formData.fechaPedido) return;
    if (this.formItems.some(i => !i.perfume.trim() || !i.ml)) return;

    const items: ItemPedido[] = this.formItems.map(i => ({
      perfume: i.perfume.trim(),
      ml: i.ml,
      precio: i.precio ?? null,
      precioCompra: i.precioCompra ? Number(i.precioCompra) : null,
      cantidad: Number(i.cantidad) || 1,
    }));

    const data: any = {
      clienta: this.formData.clienta.trim(),
      items,
      fechaPedido: this.formData.fechaPedido,
      estado: this.formEstados.length === 1 ? this.formEstados[0] : [...this.formEstados],
      persona: 'Katherine San Cristobal',
      nota: this.formData.nota?.trim() ?? '',
      updatedAt: serverTimestamp(),
    };

    if (this.editandoId) {
      await updateDoc(doc(this.firestore, 'pedidos_perfumes', this.editandoId), data);
    } else {
      data['createdAt'] = serverTimestamp();
      await addDoc(collection(this.firestore, 'pedidos_perfumes'), data);
    }

    // Si se marcó como Pagado por primera vez, crear ingreso automático
    const estadoAnteriorArr = Array.isArray(this.estadoOriginal) ? this.estadoOriginal : (this.estadoOriginal ? [this.estadoOriginal as string] : []);
    const esPrimerPago = this.formEstados.includes('Pagado') && !estadoAnteriorArr.includes('Pagado');
    if (esPrimerPago) {
      const totalVenta = items.reduce((s, i) => s + (i.precio ?? 0) * (i.cantidad ?? 1), 0);
      if (totalVenta > 0) {
        const descripcion = `Pedido perfumes - ${this.formData.clienta.trim()}`;
        const [y, m] = this.formData.fechaPedido.split('-').map(Number);
        await this.finanzasService.addEntry({
          tipo: 'Ingreso',
          persona: 'Katherine San Cristobal',
          categoria: 'Perfumes',
          descripcion,
          monto: totalVenta,
          montoMensual: totalVenta,
          estado: 'Pagado',
          mes: m,
          anio: y,
        });
      }
    }

    this.closeModal();
  }

  confirmarEliminar(id: string): void {
    this.confirmandoEliminarId = id;
  }

  cancelarEliminar(): void {
    this.confirmandoEliminarId = null;
  }

  async eliminar(id: string): Promise<void> {
    await deleteDoc(doc(this.firestore, 'pedidos_perfumes', id));
    this.confirmandoEliminarId = null;
  }

  formatFecha(fecha: string): string {
    if (!fecha) return '';
    const [y, m, d] = fecha.split('-');
    return `${d}/${m}/${y}`;
  }

  countEstado(lista: PedidoPerfume[], estado: string): number {
    return lista.filter(p => this.getEstados(p).includes(estado)).length;
  }

  totalPendiente(lista: PedidoPerfume[]): number {
    return lista
      .filter(p => p.estado !== 'Pagado')
      .reduce((sum, p) => {
        const itemsTotal = (p.items || []).reduce((s, i) => s + (i.precio ?? 0) * (i.cantidad ?? 1), 0);
        const legacyTotal = p.items ? 0 : (p.precio ?? 0) * (p.cantidad ?? 1);
        return sum + itemsTotal + legacyTotal;
      }, 0);
  }

  totalCompra(lista: PedidoPerfume[]): number {
    return lista
      .filter(p => p.estado === 'Pendiente de compra')
      .reduce((sum, p) => {
        const itemsTotal = (p.items || []).reduce((s, i) => s + (i.precioCompra ?? 0) * (i.cantidad ?? 1), 0);
        const legacyTotal = p.items ? 0 : (p.precioCompra ?? 0) * (p.cantidad ?? 1);
        return sum + itemsTotal + legacyTotal;
      }, 0);
  }

  ganancia(lista: PedidoPerfume[]): number {
    return this.totalPendiente(lista) - this.totalCompra(lista);
  }

  ventasPorMes(lista: PedidoPerfume[]): { mes: string; unidades: number; ingresos: number }[] {
    const MESES = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
    const map = new Map<string, { unidades: number; ingresos: number }>();
    for (const p of lista) {
      const [y, m] = p.fechaPedido.split('-');
      const key = `${y}-${m}`;
      if (!map.has(key)) map.set(key, { unidades: 0, ingresos: 0 });
      const entry = map.get(key)!;
      const unidades = (p.items || []).reduce((s, i) => s + (i.cantidad ?? 1), 0) || (p.cantidad ?? 1);
      const ingresos = (p.items || []).reduce((s, i) => s + (i.precio ?? 0) * (i.cantidad ?? 1), 0) || ((p.precio ?? 0) * (p.cantidad ?? 1));
      entry.unidades += unidades;
      entry.ingresos += ingresos;
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([key, v]) => {
        const [, m] = key.split('-');
        return { mes: MESES[parseInt(m, 10) - 1], ...v };
      });
  }

  maxIngresos(datos: { mes: string; unidades: number; ingresos: number }[]): number {
    return Math.max(...datos.map(d => d.ingresos), 1);
  }
}
