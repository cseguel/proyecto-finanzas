import { Component, OnInit, OnDestroy } from '@angular/core';
import {
  Firestore, collection, collectionData,
  addDoc, updateDoc, deleteDoc, doc, serverTimestamp,
} from '@angular/fire/firestore';
import { FinanzasService } from './finanzas.service';
import { Subscription } from 'rxjs';

export interface Nota {
  id?: string;
  titulo: string;
  contenido: string;
  tipo: 'Personal' | 'Compartido';
  persona: string;
  creadoEn?: any;
}

@Component({
  selector: 'app-notas',
  templateUrl: './notas.component.html',
  styleUrls: ['./notas.component.scss'],
})
export class NotasComponent implements OnInit, OnDestroy {
  allNotas: Nota[] = [];

  showModal = false;
  editingId: string | null = null;
  form: { titulo: string; contenido: string; tipo: 'Personal' | 'Compartido' } = this.emptyForm();

  showDeleteModal = false;
  deleteTarget: { id: string; titulo: string } | null = null;

  private sub: Subscription = new Subscription();

  constructor(
    private firestore: Firestore,
    public finanzasService: FinanzasService,
  ) {}

  ngOnInit(): void {
    const ref = collection(this.firestore, 'notas');
    this.sub.add(
      (collectionData(ref, { idField: 'id' }) as any).subscribe((data: Nota[]) => {
        this.allNotas = data;
      })
    );
  }

  ngOnDestroy(): void { this.sub.unsubscribe(); }

  get activeProfile(): string { return this.finanzasService.getActiveProfile(); }

  private esVisible(n: Nota): boolean {
    return n.tipo === 'Compartido' || n.persona === this.activeProfile;
  }

  get notasVisibles(): Nota[] {
    return [...this.allNotas]
      .filter(n => this.esVisible(n))
      .sort((a, b) => {
        const ta = a.creadoEn?.toMillis?.() ?? 0;
        const tb = b.creadoEn?.toMillis?.() ?? 0;
        return tb - ta; // más recientes primero
      });
  }

  // ── CRUD ──────────────────────────────────────────────────

  private emptyForm() {
    return { titulo: '', contenido: '', tipo: 'Compartido' as 'Compartido' };
  }

  openAdd(): void {
    this.editingId = null;
    this.form = this.emptyForm();
    this.showModal = true;
  }

  openEdit(n: Nota): void {
    this.editingId = n.id!;
    this.form = { titulo: n.titulo, contenido: n.contenido, tipo: n.tipo };
    this.showModal = true;
  }

  closeModal(): void { this.showModal = false; }

  async saveModal(): Promise<void> {
    if (!this.form.titulo.trim()) return;
    const ref = collection(this.firestore, 'notas');
    if (this.editingId) {
      await updateDoc(doc(this.firestore, 'notas', this.editingId), {
        titulo: this.form.titulo.trim(),
        contenido: this.form.contenido.trim(),
        tipo: this.form.tipo,
      });
    } else {
      await addDoc(ref, {
        titulo: this.form.titulo.trim(),
        contenido: this.form.contenido.trim(),
        tipo: this.form.tipo,
        persona: this.activeProfile,
        creadoEn: serverTimestamp(),
      });
    }
    this.showModal = false;
  }

  confirmDelete(n: Nota): void {
    this.deleteTarget = { id: n.id!, titulo: n.titulo };
    this.showDeleteModal = true;
  }

  cancelDelete(): void { this.showDeleteModal = false; this.deleteTarget = null; }

  async doDelete(): Promise<void> {
    if (!this.deleteTarget) return;
    await deleteDoc(doc(this.firestore, 'notas', this.deleteTarget.id));
    this.showDeleteModal = false;
    this.deleteTarget = null;
  }
}
