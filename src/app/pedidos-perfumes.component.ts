import { Component, OnInit } from '@angular/core';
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
  estado: 'Pendiente de compra' | 'Comprado' | 'Entregado' | 'Pagado';
  nota?: string;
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
  editandoId: string | null = null;
  confirmandoEliminarId: string | null = null;

  formData: { clienta: string; fechaPedido: string; estado: PedidoPerfume['estado']; nota: string } = this.emptyFormData();
  formItems: ItemPedido[] = [this.emptyItem()];
  readonly opcionesMl = OPCIONES_ML;
  readonly estadoOpciones: Array<PedidoPerfume['estado']> = ['Pendiente de compra', 'Comprado', 'Entregado', 'Pagado'];
  private estadoOriginal: PedidoPerfume['estado'] | null = null;

  constructor(private firestore: Firestore, private finanzasService: FinanzasService) {}

  ngOnInit(): void {
    const col = collection(this.firestore, 'pedidos_perfumes');
    const q = query(col, where('persona', '==', 'Katherine San Cristobal'));
    this.pedidos$ = (collectionData(q, { idField: 'id' }) as Observable<PedidoPerfume[]>).pipe(
      map(list => list.sort((a, b) => b.fechaPedido.localeCompare(a.fechaPedido)))
    );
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
    this.formItems = [this.emptyItem()];
    this.modalAbierto = true;
  }

  openEdit(p: PedidoPerfume): void {
    this.editandoId = p.id ?? null;
    this.estadoOriginal = p.estado;
    this.formData = { clienta: p.clienta, fechaPedido: p.fechaPedido, estado: p.estado, nota: p.nota ?? '' };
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
  }

  addItem(): void { this.formItems.push(this.emptyItem()); }
  removeItem(i: number): void { if (this.formItems.length > 1) this.formItems.splice(i, 1); }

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
      estado: this.formData.estado,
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
    const esPrimerPago = this.formData.estado === 'Pagado' && this.estadoOriginal !== 'Pagado';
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
    return lista.filter(p => p.estado === estado).length;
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
}
