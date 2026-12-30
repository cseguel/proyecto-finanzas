import { Component, OnInit } from '@angular/core';
import { Firestore, collection, collectionData, addDoc, doc, updateDoc, deleteDoc, serverTimestamp } from '@angular/fire/firestore';
import { query, where } from '@angular/fire/firestore';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { FinanzasService } from './finanzas.service';

export interface Perfume {
  id?: string;
  nombre: string;
  marca: string;
  ml?: number | null;
  cantidad?: number | null;
  precio?: number | null;
  estado: 'Tengo' | 'Agotado';
  nota?: string;
}

@Component({
  selector: 'app-perfumes',
  templateUrl: './perfumes.component.html',
  styleUrls: ['./perfumes.component.scss'],
})
export class PerfumesComponent implements OnInit {
  perfumes$!: Observable<Perfume[]>;
  readonly estados: Perfume['estado'][] = ['Tengo', 'Agotado'];
  modalAbierto = false;
  editandoId: string | null = null;
  confirmandoEliminarId: string | null = null;
  filtroEstado: 'Todos' | 'Tengo' | 'Agotado' = 'Todos';

  form: Omit<Perfume, 'id'> = this.emptyForm();

  constructor(
    private firestore: Firestore,
    public finanzasService: FinanzasService,
  ) {}

  ngOnInit(): void {
    const col = collection(this.firestore, 'perfumes');
    const q = query(col, where('persona', '==', 'Katherine San Cristobal'));
    this.perfumes$ = (collectionData(q, { idField: 'id' }) as Observable<Perfume[]>).pipe(
      map(list => list.sort((a, b) => a.nombre.localeCompare(b.nombre)))
    );
  }

  private emptyForm(): Omit<Perfume, 'id'> {
    return { nombre: '', marca: '', ml: null, cantidad: null, precio: null, estado: 'Tengo', nota: '' };
  }

  openNew(): void {
    this.editandoId = null;
    this.form = this.emptyForm();
    this.modalAbierto = true;
  }

  openEdit(p: Perfume): void {
    this.editandoId = p.id ?? null;
    this.form = {
      nombre: p.nombre,
      marca: p.marca,
      ml: p.ml ?? null,
      cantidad: p.cantidad ?? null,
      precio: p.precio ?? null,
      estado: p.estado,
      nota: p.nota ?? '',
    };
    this.modalAbierto = true;
  }

  /** Con cero unidades está agotado, y al revés. */
  cambiarCantidad(cantidad: number | null): void {
    this.form.cantidad = cantidad;
    if (cantidad !== null) this.form.estado = cantidad > 0 ? 'Tengo' : 'Agotado';
  }

  cambiarEstado(estado: Perfume['estado']): void {
    this.form.estado = estado;
    if (estado === 'Agotado') this.form.cantidad = 0;
    else if (this.form.cantidad === 0) this.form.cantidad = null;
  }

  closeModal(): void {
    this.modalAbierto = false;
  }

  async save(): Promise<void> {
    if (!this.form.nombre.trim() || !this.form.marca.trim()) return;

    const data: any = {
      nombre: this.form.nombre.trim(),
      marca: this.form.marca.trim(),
      estado: this.form.estado,
      persona: 'Katherine San Cristobal',
      updatedAt: serverTimestamp(),
    };
    // El cero y los campos borrados también se guardan
    const numero = (v: number | null | undefined) => (v === null || v === undefined || (v as any) === '' ? null : Number(v));
    data['ml'] = numero(this.form.ml);
    data['cantidad'] = numero(this.form.cantidad);
    data['precio'] = numero(this.form.precio);
    data['nota'] = this.form.nota?.trim() ?? '';

    if (this.editandoId) {
      await updateDoc(doc(this.firestore, 'perfumes', this.editandoId), data);
    } else {
      data['createdAt'] = serverTimestamp();
      await addDoc(collection(this.firestore, 'perfumes'), data);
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
    await deleteDoc(doc(this.firestore, 'perfumes', id));
    this.confirmandoEliminarId = null;
  }

  estadoColor(estado: string): string {
    if (estado === 'Tengo') return 'bg-green-900/30 text-green-300';
    return 'bg-red-900/30 text-red-300';
  }

  countEstado(lista: Perfume[], estado: string): number {
    return lista.filter(p => p.estado === estado).length;
  }

  filtrarLista(lista: Perfume[]): Perfume[] {
    if (this.filtroEstado === 'Todos') return lista;
    return lista.filter(p => p.estado === this.filtroEstado);
  }
}
