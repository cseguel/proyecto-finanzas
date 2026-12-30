import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { PedidosService } from './pedidos.service';
import {
  ETAPAS, Etapa, ItemPedido, PedidoPerfume, componerEstado, estaPagado, etapaDe, fechaLocal, itemsDe, siguienteEtapa, ventaDe,
} from './pedidos.util';

type Filtro = 'todos' | 'comprar' | 'entregar' | 'cobrar' | 'listos';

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
  get pedidos$() { return this.pedidos.pedidos$; }
  modalAbierto = false;
  mostrarPrecioCompra = false;
  mostrarPreciosSugerencias = false;
  editando: PedidoPerfume | null = null;
  confirmandoEliminarId: string | null = null;
  error = '';

  formData: { clienta: string; fechaPedido: string; etapa: Etapa; pagado: boolean; nota: string } = this.emptyFormData();
  formItems: ItemPedido[] = [this.emptyItem()];
  readonly opcionesMl = OPCIONES_ML;
  readonly etapas = ETAPAS;
  readonly etapaDe = etapaDe;
  readonly estaPagado = estaPagado;
  readonly siguienteEtapa = siguienteEtapa;
  readonly itemsDe = itemsDe;
  readonly totalPedido = ventaDe;

  readonly filtros: { id: Filtro; label: string }[] = [
    { id: 'todos', label: 'Todos' },
    { id: 'comprar', label: 'Por comprar' },
    { id: 'entregar', label: 'Por entregar' },
    { id: 'cobrar', label: 'Por cobrar' },
    { id: 'listos', label: 'Listos' },
  ];
  filtro: Filtro = 'todos';

  // Catálogo de precios
  catalogo: CatalogoItem[] = [];
  sugerenciasIdx: number | null = null;

  constructor(private pedidos: PedidosService, private http: HttpClient) {}

  ngOnInit(): void {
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

  pedidosFiltrados(lista: PedidoPerfume[]): PedidoPerfume[] {
    const t = this.filtroTexto.trim().toLowerCase();
    return lista.filter(p => this.cumple(p, this.filtro) && (!t || p.clienta.toLowerCase().includes(t)
      || itemsDe(p).some(i => i.perfume.toLowerCase().includes(t))));
  }

  contar(lista: PedidoPerfume[], filtro: Filtro): number {
    return lista.filter(p => this.cumple(p, filtro)).length;
  }

  private cumple(p: PedidoPerfume, filtro: Filtro): boolean {
    switch (filtro) {
      case 'comprar': return etapaDe(p) === 'Pendiente de compra';
      case 'entregar': return etapaDe(p) === 'Comprado';
      case 'cobrar': return !estaPagado(p);
      case 'listos': return etapaDe(p) === 'Entregado' && estaPagado(p);
      default: return true;
    }
  }

  filtrarPorClienta(nombre: string): void {
    this.filtroTexto = nombre;
    this.filtro = 'todos';
  }

  porId(_: number, p: PedidoPerfume): string {
    return p.id!;
  }

  // ── Días en espera ───────────────────────────────────────────────────
  diasEspera(fechaPedido: string): number {
    const diff = Date.now() - new Date(fechaPedido + 'T12:00:00').getTime();
    return Math.floor(diff / 86400000);
  }

  porIndice(i: number): number {
    return i;
  }

  etapaClase(e: Etapa): string {
    if (e === 'Entregado') return 'bg-brand-900/30 text-brand-300';
    if (e === 'Comprado') return 'bg-blue-900/30 text-blue-300';
    return 'bg-amber-900/30 text-amber-300';
  }

  // ── Avanzar el pedido ────────────────────────────────────────────────
  avanzar(p: PedidoPerfume, etapa: Etapa): void {
    this.intentar(this.pedidos.guardar(p, { estado: componerEstado(etapa, estaPagado(p)) }));
  }

  marcarPagado(p: PedidoPerfume): void {
    this.intentar(this.pedidos.guardar(p, { estado: componerEstado(etapaDe(p), true) }));
  }

  private intentar(operacion: Promise<void>): void {
    this.error = '';
    operacion.catch(() => (this.error = 'No se pudo guardar el cambio. Revisa tu conexión e inténtalo de nuevo.'));
  }

  // ── WhatsApp ─────────────────────────────────────────────────────────
  abrirWhatsApp(p: PedidoPerfume): void {
    const items = itemsDe(p);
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

  private emptyFormData() {
    return { clienta: '', fechaPedido: fechaLocal(), etapa: ETAPAS[0] as Etapa, pagado: false, nota: '' };
  }

  private emptyItem(): ItemPedido {
    return { perfume: '', ml: null, precio: null, precioCompra: null, cantidad: 1 };
  }

  openNew(): void {
    this.editando = null;
    this.formData = this.emptyFormData();
    this.formItems = [this.emptyItem()];
    this.mostrarPrecioCompra = false;
    this.modalAbierto = true;
  }

  openEdit(p: PedidoPerfume): void {
    this.editando = p;
    this.formData = { clienta: p.clienta, fechaPedido: p.fechaPedido, etapa: etapaDe(p), pagado: estaPagado(p), nota: p.nota ?? '' };
    this.formItems = itemsDe(p);
    if (this.formItems.length === 0) this.formItems = [this.emptyItem()];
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

  save(): void {
    if (this.formInvalido) return;
    this.intentar(this.pedidos.guardar(this.editando, {
      clienta: this.formData.clienta.trim(),
      items: this.formItems.map(i => ({
        perfume: i.perfume.trim(),
        ml: i.ml ?? null,
        precio: i.precio ?? null,
        precioCompra: i.precioCompra ? Number(i.precioCompra) : null,
        cantidad: Number(i.cantidad) || 1,
      })),
      fechaPedido: this.formData.fechaPedido,
      estado: componerEstado(this.formData.etapa, this.formData.pagado),
      nota: this.formData.nota.trim(),
    }));
    this.closeModal();
  }

  confirmarEliminar(id: string): void {
    this.confirmandoEliminarId = id;
  }

  cancelarEliminar(): void {
    this.confirmandoEliminarId = null;
  }

  eliminar(p: PedidoPerfume): void {
    this.confirmandoEliminarId = null;
    this.intentar(this.pedidos.eliminar(p));
  }

  formatFecha(fecha: string): string {
    if (!fecha) return '';
    const [y, m, d] = fecha.split('-');
    return `${d}/${m}/${y}`;
  }
}
