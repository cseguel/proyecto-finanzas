import { Component, OnInit, OnDestroy } from '@angular/core';
import {
  Firestore, collection, collectionData,
  addDoc, updateDoc, deleteDoc, doc, deleteField,
} from '@angular/fire/firestore';
import { FinanzasService } from './finanzas.service';
import { NotificationService } from './notification.service';
import { Subscription } from 'rxjs';

const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const DIAS  = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];

export interface Cumpleano {
  id?: string;
  nombre: string;
  fecha: string; // YYYY-MM-DD
  nota?: string;
  tipo: 'Personal' | 'Compartido';
  persona: string;
}

@Component({
  selector: 'app-cumpleanos',
  templateUrl: './cumpleanos.component.html',
  styleUrls: ['./cumpleanos.component.scss'],
})
export class CumpleanosComponent implements OnInit, OnDestroy {
  allCumpleanos: Cumpleano[] = [];
  notificacionesActivas = false;
  cargandoNotif = false;
  mensajeNotif: string | null = null;

  showModal = false;
  editingId: string | null = null;
  form: { nombre: string; fecha: string; nota: string; tipo: 'Personal' | 'Compartido'; persona: string } = this.emptyForm();

  showDeleteModal = false;
  deleteTarget: { id: string; nombre: string } | null = null;

  private sub: Subscription = new Subscription();

  constructor(
    private firestore: Firestore,
    public finanzasService: FinanzasService,
    private notificationService: NotificationService,
  ) {}

  ngOnInit(): void {
    const ref = collection(this.firestore, 'cumpleanos');
    this.sub.add(
      (collectionData(ref, { idField: 'id' }) as any).subscribe((data: Cumpleano[]) => {
        this.allCumpleanos = data;
      })
    );
    this.notificationService.estaActivo(this.activeProfile).then(v => {
      this.notificacionesActivas = v;
    });
  }

  ngOnDestroy(): void { this.sub.unsubscribe(); }

  async toggleNotificaciones(): Promise<void> {
    if (this.cargandoNotif) return;
    this.cargandoNotif = true;
    this.mensajeNotif = null;
    try {
      if (this.notificacionesActivas) {
        await this.notificationService.desactivar(this.activeProfile);
        this.notificacionesActivas = false;
        this.mostrarMensaje('Notificaciones de cumplea\u00f1os desactivadas');
      } else {
        if (!('Notification' in window)) {
          this.mostrarMensaje('Tu navegador no soporta notificaciones');
          return;
        }
        if ((Notification as any).permission === 'denied') {
          this.mostrarMensaje('Permiso bloqueado. Acti\u00e9valo manualmente en la configuraci\u00f3n del navegador');
          return;
        }
        const ok = await this.notificationService.activar(this.activeProfile);
        this.notificacionesActivas = ok;
        if (!ok) {
          this.mostrarMensaje('No se pudo activar. Revisa los permisos del navegador');
        } else {
          this.mostrarMensaje('\u00a1Te avisaremos el d\u00eda del cumplea\u00f1os! \u2713');
        }
      }
    } catch (e) {
      this.mostrarMensaje('Error al configurar notificaciones');
    } finally {
      this.cargandoNotif = false;
    }
  }

  private mostrarMensaje(msg: string): void {
    this.mensajeNotif = msg;
    setTimeout(() => { this.mensajeNotif = null; }, 4000);
  }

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

  get activeProfile(): string { return this.finanzasService.getActiveProfile(); }

  private esVisible(c: Cumpleano): boolean {
    return c.tipo === 'Compartido' || c.persona === this.activeProfile;
  }

  get cumpleanosOrdenados(): Cumpleano[] {
    return [...this.allCumpleanos]
      .filter(c => this.esVisible(c))
      .sort((a, b) => this.diasRestantes(a.fecha) - this.diasRestantes(b.fecha));
  }

  cardClass(fecha: string): string {
    const dias = this.diasRestantes(fecha);
    if (dias === 0) return 'bg-pink-900/20 border-pink-800/50';
    if (dias <= 7)  return 'bg-amber-900/20 border-amber-800/50';
    if (dias <= 30) return 'bg-sky-900/20 border-sky-800/50';
    return 'bg-slate-800 border-slate-700';
  }

  badge(fecha: string): { text: string; cls: string } {
    const dias = this.diasRestantes(fecha);
    if (dias === 0) return { text: '¡Hoy!',   cls: 'bg-pink-500 text-white' };
    if (dias === 1) return { text: 'Mañana',   cls: 'bg-orange-500 text-white' };
    if (dias <= 7)  return { text: `En ${dias} días`, cls: 'bg-amber-500 text-white' };
    if (dias <= 30) return { text: `En ${dias} días`, cls: 'bg-sky-500 text-white' };
    return { text: `En ${dias} días`, cls: 'bg-slate-600 text-slate-200' };
  }

  // ── CRUD ──────────────────────────────────────────────────

  private emptyForm() {
    return { nombre: '', fecha: '', nota: '', tipo: 'Compartido' as 'Compartido', persona: this.activeProfile };
  }

  openAddModal(): void {
    this.editingId = null;
    this.form = this.emptyForm();
    this.showModal = true;
  }

  openEditModal(c: Cumpleano): void {
    this.editingId = c.id ?? null;
    this.form = { nombre: c.nombre, fecha: c.fecha, nota: c.nota ?? '', tipo: c.tipo ?? 'Compartido', persona: c.persona ?? this.activeProfile };
    this.showModal = true;
  }

  async saveModal(): Promise<void> {
    if (!this.form.nombre.trim() || !this.form.fecha) return;

    if (this.editingId) {
      const data: any = {
        nombre: this.form.nombre.trim(),
        fecha: this.form.fecha,
        tipo: this.form.tipo,
        persona: this.form.persona,
        nota: this.form.nota.trim() !== '' ? this.form.nota.trim() : deleteField(),
      };
      await updateDoc(doc(this.firestore, 'cumpleanos', this.editingId), data);
    } else {
      const data: any = {
        nombre: this.form.nombre.trim(),
        fecha: this.form.fecha,
        tipo: this.form.tipo,
        persona: this.activeProfile,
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
