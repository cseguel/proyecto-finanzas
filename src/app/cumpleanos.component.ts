import { Component, OnInit, OnDestroy } from '@angular/core';
import {
  Firestore, collection, collectionData,
  addDoc, updateDoc, deleteDoc, doc, deleteField,
} from '@angular/fire/firestore';
import { FinanzasService } from './finanzas.service';
import { Subscription } from 'rxjs';

const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const DIAS  = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];

export interface Cumpleano {
  id?: string;
  nombre: string;
  fecha: string; // YYYY-MM-DD
  nota?: string;
}

@Component({
  selector: 'app-cumpleanos',
  templateUrl: './cumpleanos.component.html',
  styleUrls: ['./cumpleanos.component.scss'],
})
export class CumpleanosComponent implements OnInit, OnDestroy {
  allCumpleanos: Cumpleano[] = [];

  showModal = false;
  editingId: string | null = null;
  form: { nombre: string; fecha: string; nota: string } = this.emptyForm();

  showDeleteModal = false;
  deleteTarget: { id: string; nombre: string } | null = null;

  private sub: Subscription = new Subscription();

  constructor(
    private firestore: Firestore,
    public finanzasService: FinanzasService,
  ) {}

  ngOnInit(): void {
    const ref = collection(this.firestore, 'cumpleanos');
    this.sub.add(
      (collectionData(ref, { idField: 'id' }) as any).subscribe((data: Cumpleano[]) => {
        this.allCumpleanos = data;
      })
    );
  }

  ngOnDestroy(): void { this.sub.unsubscribe(); }

  private get hoy(): Date {
    const d = new Date(); d.setHours(0, 0, 0, 0); return d;
  }

  /** Próxima ocurrencia del cumpleaños este año o el siguiente */
  proximoCumple(fecha: string): Date {
    const [, mes, dia] = fecha.split('-').map(Number);
    const hoy = this.hoy;
    let candidato = new Date(hoy.getFullYear(), mes - 1, dia);
    candidato.setHours(0, 0, 0, 0);
    if (candidato < hoy) {
      candidato = new Date(hoy.getFullYear() + 1, mes - 1, dia);
      candidato.setHours(0, 0, 0, 0);
    }
    return candidato;
  }

  diasRestantes(fecha: string): number {
    const hoy = this.hoy;
    const proximo = this.proximoCumple(fecha);
    return Math.ceil((proximo.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));
  }

  edad(fecha: string): number {
    const [anio, mes, dia] = fecha.split('-').map(Number);
    const hoy = this.hoy;
    const proximo = this.proximoCumple(fecha);
    const cumpleEsteAnio = proximo.getFullYear() === hoy.getFullYear();
    return cumpleEsteAnio ? hoy.getFullYear() - anio : hoy.getFullYear() + 1 - anio;
  }

  formatFecha(fecha: string): string {
    const proximo = this.proximoCumple(fecha);
    return `${DIAS[proximo.getDay()]} ${proximo.getDate()} de ${MESES[proximo.getMonth()]} ${proximo.getFullYear()}`;
  }

  get cumpleanosOrdenados(): Cumpleano[] {
    return [...this.allCumpleanos].sort((a, b) =>
      this.diasRestantes(a.fecha) - this.diasRestantes(b.fecha)
    );
  }

  cardClass(fecha: string): string {
    const dias = this.diasRestantes(fecha);
    if (dias === 0) return 'bg-pink-50 border-pink-300';
    if (dias <= 7)  return 'bg-amber-50 border-amber-200';
    if (dias <= 30) return 'bg-sky-50 border-sky-200';
    return 'bg-white border-slate-200';
  }

  badge(fecha: string): { text: string; cls: string } {
    const dias = this.diasRestantes(fecha);
    if (dias === 0) return { text: '¡Hoy!',   cls: 'bg-pink-500 text-white' };
    if (dias === 1) return { text: 'Mañana',   cls: 'bg-orange-500 text-white' };
    if (dias <= 7)  return { text: `En ${dias} días`, cls: 'bg-amber-500 text-white' };
    if (dias <= 30) return { text: `En ${dias} días`, cls: 'bg-sky-500 text-white' };
    return { text: `En ${dias} días`, cls: 'bg-slate-300 text-slate-600' };
  }

  // ── CRUD ──────────────────────────────────────────────────

  private emptyForm() {
    return { nombre: '', fecha: '', nota: '' };
  }

  openAddModal(): void {
    this.editingId = null;
    this.form = this.emptyForm();
    this.showModal = true;
  }

  openEditModal(c: Cumpleano): void {
    this.editingId = c.id ?? null;
    this.form = { nombre: c.nombre, fecha: c.fecha, nota: c.nota ?? '' };
    this.showModal = true;
  }

  async saveModal(): Promise<void> {
    if (!this.form.nombre.trim() || !this.form.fecha) return;

    if (this.editingId) {
      const data: any = {
        nombre: this.form.nombre.trim(),
        fecha: this.form.fecha,
        nota: this.form.nota.trim() !== '' ? this.form.nota.trim() : deleteField(),
      };
      await updateDoc(doc(this.firestore, 'cumpleanos', this.editingId), data);
    } else {
      const data: any = {
        nombre: this.form.nombre.trim(),
        fecha: this.form.fecha,
      };
      if (this.form.nota.trim()) data.nota = this.form.nota.trim();
      await addDoc(collection(this.firestore, 'cumpleanos'), data);
    }
    this.showModal = false;
  }

  confirmDelete(c: Cumpleano): void {
    this.deleteTarget = { id: c.id!, nombre: c.nombre };
    this.showDeleteModal = true;
  }

  async doDelete(): Promise<void> {
    if (!this.deleteTarget) return;
    await deleteDoc(doc(this.firestore, 'cumpleanos', this.deleteTarget.id));
    this.showDeleteModal = false;
    this.deleteTarget = null;
  }

  cancelDelete(): void {
    this.showDeleteModal = false;
    this.deleteTarget = null;
  }
}
