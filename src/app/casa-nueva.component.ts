import { Component, OnInit, OnDestroy } from '@angular/core';
import {
  Firestore, collection, collectionData,
  addDoc, updateDoc, deleteDoc, doc, serverTimestamp,
} from '@angular/fire/firestore';
import { Subscription } from 'rxjs';

export interface ItemCasa {
  id?: string;
  nombre: string;
  categoria: string;
  precio: number;   // estimado en CLP (0 = no especificado)
  descripcion?: string;
  comprado: boolean;
  creadoEn?: any;
}

export const CATEGORIAS_CASA = [
  { id: 'dormitorio', label: 'Dormitorio', icon: 'bed' },
  { id: 'cocina',     label: 'Cocina', icon: 'kitchen' },
  { id: 'living',     label: 'Living / Comedor', icon: 'chair' },
  { id: 'bano',       label: 'Baño', icon: 'shower' },
  { id: 'lavanderia', label: 'Lavandería', icon: 'local_laundry_service' },
  { id: 'tecnologia', label: 'Tecnología', icon: 'devices' },
  { id: 'deco',       label: 'Decoración', icon: 'potted_plant' },
  { id: 'general',    label: 'General', icon: 'inventory_2' },
];

@Component({
  selector: 'app-casa-nueva',
  templateUrl: './casa-nueva.component.html',
  styleUrls: ['./casa-nueva.component.scss'],
})
export class CasaNuevaComponent implements OnInit, OnDestroy {
  items: ItemCasa[] = [];
  cargando = true;

  showModal = false;
  editingId: string | null = null;
  form: { nombre: string; categoria: string; precio: number; descripcion: string } = this.emptyForm();

  showDeleteModal = false;
  deleteTarget: { id: string; nombre: string } | null = null;

  readonly categorias = CATEGORIAS_CASA;

  // Filtro por categoría
  filtroCategoria = 'todas';

  private sub = new Subscription();

  constructor(private firestore: Firestore) {}

  ngOnInit(): void {
    const ref = collection(this.firestore, 'casa-nueva');
    this.sub.add(
      (collectionData(ref, { idField: 'id' }) as any).subscribe((data: ItemCasa[]) => {
        this.items = data.sort((a, b) => {
          if (a.comprado !== b.comprado) return a.comprado ? 1 : -1;
          return a.nombre.localeCompare(b.nombre);
        });
        this.cargando = false;
      })
    );
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }

  private emptyForm() {
    return { nombre: '', categoria: 'general', precio: 0, descripcion: '' };
  }

  get totalItems(): number { return this.items.length; }
  get comprados(): number { return this.items.filter(i => i.comprado).length; }
  get porcentajeComprado(): number {
    if (this.totalItems === 0) return 0;
    return Math.round((this.comprados / this.totalItems) * 100);
  }

  get totalEstimado(): number {
    return this.items.reduce((s, i) => s + (i.precio || 0), 0);
  }

  get totalGastado(): number {
    return this.items.filter(i => i.comprado).reduce((s, i) => s + (i.precio || 0), 0);
  }

  get itemsFiltrados(): ItemCasa[] {
    if (this.filtroCategoria === 'todas') return this.items;
    return this.items.filter(i => i.categoria === this.filtroCategoria);
  }

  labelCategoria(id: string): string {
    return this.categorias.find(c => c.id === id)?.label ?? id;
  }

  openNew(): void {
    this.editingId = null;
    this.form = this.emptyForm();
    this.showModal = true;
  }

  openEdit(item: ItemCasa): void {
    this.editingId = item.id!;
    this.form = { nombre: item.nombre, categoria: item.categoria, precio: item.precio, descripcion: item.descripcion ?? '' };
    this.showModal = true;
  }

  async save(): Promise<void> {
    if (!this.form.nombre.trim()) return;
    const payload: Omit<ItemCasa, 'id'> = {
      nombre: this.form.nombre.trim(),
      categoria: this.form.categoria,
      precio: this.form.precio || 0,
      descripcion: this.form.descripcion.trim(),
      comprado: false,
      creadoEn: serverTimestamp(),
    };
    if (this.editingId) {
      const { comprado, creadoEn, ...editPayload } = payload;
      await updateDoc(doc(this.firestore, 'casa-nueva', this.editingId), editPayload as any);
    } else {
      await addDoc(collection(this.firestore, 'casa-nueva'), payload);
    }
    this.showModal = false;
  }

  async toggleComprado(item: ItemCasa): Promise<void> {
    await updateDoc(doc(this.firestore, 'casa-nueva', item.id!), { comprado: !item.comprado });
  }

  confirmDelete(item: ItemCasa): void {
    this.deleteTarget = { id: item.id!, nombre: item.nombre };
    this.showDeleteModal = true;
  }

  async doDelete(): Promise<void> {
    if (!this.deleteTarget) return;
    await deleteDoc(doc(this.firestore, 'casa-nueva', this.deleteTarget.id));
    this.showDeleteModal = false;
    this.deleteTarget = null;
  }
}
