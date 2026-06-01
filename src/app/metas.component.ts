import { Component, OnInit, OnDestroy } from '@angular/core';
import {
  Firestore, collection, collectionData,
  addDoc, updateDoc, deleteDoc, doc, serverTimestamp,
} from '@angular/fire/firestore';
import { FinanzasService } from './finanzas.service';
import { Subscription } from 'rxjs';

export interface Meta {
  id?: string;
  titulo: string;
  descripcion: string;
  meta: number;      // monto objetivo
  actual: number;    // monto ahorrado/logrado
  emoji: string;
  completada: boolean;
  creadoEn?: any;
}

@Component({
  selector: 'app-metas',
  templateUrl: './metas.component.html',
  styleUrls: ['./metas.component.scss'],
})
export class MetasComponent implements OnInit, OnDestroy {
  metas: Meta[] = [];
  cargando = true;

  showModal = false;
  editingId: string | null = null;
  form: { titulo: string; descripcion: string; meta: number; actual: number; emoji: string } = this.emptyForm();

  showDeleteModal = false;
  deleteTarget: { id: string; titulo: string } | null = null;

  private sub = new Subscription();

  constructor(
    private firestore: Firestore,
    public finanzasService: FinanzasService,
  ) {}

  ngOnInit(): void {
    const metasRef = collection(this.firestore, 'metas');
    this.sub.add(
      (collectionData(metasRef, { idField: 'id' }) as any).subscribe((data: Meta[]) => {
        this.metas = data.sort((a, b) => (a.completada ? 1 : 0) - (b.completada ? 1 : 0));
        this.cargando = false;
      })
    );
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }

  private emptyForm() {
    return { titulo: '', descripcion: '', meta: 0, actual: 0, emoji: '🎯' };
  }

  get totalMetas(): number { return this.metas.length; }
  get metasCompletadas(): number { return this.metas.filter(m => m.completada).length; }

  porcentaje(m: Meta): number {
    if (m.meta <= 0) return 0;
    return Math.min(100, Math.round((m.actual / m.meta) * 100));
  }

  openNew(): void {
    this.editingId = null;
    this.form = this.emptyForm();
    this.showModal = true;
  }

  openEdit(m: Meta): void {
    this.editingId = m.id!;
    this.form = { titulo: m.titulo, descripcion: m.descripcion, meta: m.meta, actual: m.actual, emoji: m.emoji };
    this.showModal = true;
  }

  async save(): Promise<void> {
    if (!this.form.titulo.trim()) return;
    const metasRef = collection(this.firestore, 'metas');
    if (this.editingId) {
      await updateDoc(doc(this.firestore, 'metas', this.editingId), { ...this.form });
    } else {
      await addDoc(metasRef, { ...this.form, completada: false, creadoEn: serverTimestamp() });
    }
    this.showModal = false;
  }

  async toggleCompletada(m: Meta): Promise<void> {
    await updateDoc(doc(this.firestore, 'metas', m.id!), { completada: !m.completada });
  }

  async abonar(m: Meta, monto: number): Promise<void> {
    const nuevo = Math.min(m.meta, m.actual + monto);
    await updateDoc(doc(this.firestore, 'metas', m.id!), { actual: nuevo });
  }

  confirmDelete(m: Meta): void {
    this.deleteTarget = { id: m.id!, titulo: m.titulo };
    this.showDeleteModal = true;
  }

  async doDelete(): Promise<void> {
    if (this.deleteTarget) {
      await deleteDoc(doc(this.firestore, 'metas', this.deleteTarget.id));
    }
    this.showDeleteModal = false;
    this.deleteTarget = null;
  }
}
