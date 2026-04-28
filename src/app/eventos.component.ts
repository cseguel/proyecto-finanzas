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

export interface Evento {
  id?: string;
  titulo: string;
  fechaInicio: string; // YYYY-MM-DD
  fechaFin?: string;   // YYYY-MM-DD (opcional, eventos de varios días)
  nota?: string;
  tipo: 'Personal' | 'Compartido';
  persona: string;     // perfil que lo creó
}

@Component({
  selector: 'app-eventos',
  templateUrl: './eventos.component.html',
  styleUrls: ['./eventos.component.scss'],
})
export class EventosComponent implements OnInit, OnDestroy {
  allEventos: Evento[] = [];
  showPasados = false;
  notificacionesActivas = false;
  cargandoNotif = false;
  mensajeNotif: string | null = null;

  // ── Modal agregar / editar ────────────────────────────────
  showModal = false;
  editingId: string | null = null;
  form: {
    titulo: string;
    fechaInicio: string;
    fechaFin: string;
    nota: string;
    tipo: 'Personal' | 'Compartido';
    persona: string;
  } = this.emptyForm();

  // ── Modal eliminar ────────────────────────────────────────
  showDeleteModal = false;
  deleteTarget: { id: string; titulo: string } | null = null;

  private sub: Subscription = new Subscription();

  constructor(
    private firestore: Firestore,
    public finanzasService: FinanzasService,
    private notificationService: NotificationService,
  ) {}

  ngOnInit(): void {
    const ref = collection(this.firestore, 'eventos');
    this.sub.add(
      (collectionData(ref, { idField: 'id' }) as any).subscribe((data: Evento[]) => {
        this.allEventos = data;
      })
    );
    // Verificar si las notificaciones están activas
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
        this.mostrarMensajeNotif('Notificaciones desactivadas');
      } else {
        if (!('Notification' in window)) {
          this.mostrarMensajeNotif('Tu navegador no soporta notificaciones');
          return;
        }
        if ((Notification as any).permission === 'denied') {
          this.mostrarMensajeNotif('Permiso bloqueado. Actívalo manualmente en la configuración del navegador');
          return;
        }
        const ok = await this.notificationService.activar(this.activeProfile);
        this.notificacionesActivas = ok;
        if (!ok) {
          this.mostrarMensajeNotif('No se pudo activar. Revisa los permisos del navegador');
        } else {
          this.mostrarMensajeNotif('Notificaciones activadas ✓');
        }
      }
    } catch (e) {
      this.mostrarMensajeNotif('Error al configurar notificaciones');
    } finally {
      this.cargandoNotif = false;
    }
  }

  private mostrarMensajeNotif(msg: string): void {
    this.mensajeNotif = msg;
    setTimeout(() => { this.mensajeNotif = null; }, 4000);
  }

  get activeProfile(): string { return this.finanzasService.getActiveProfile(); }

  private get hoy(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  private esVisible(e: Evento): boolean {
    return e.tipo === 'Compartido' || e.persona === this.activeProfile;
  }

  get eventosFiltrados(): Evento[] {
    const hoy = this.hoy;
    return this.allEventos
      .filter(e => this.esVisible(e) && (e.fechaFin ?? e.fechaInicio) >= hoy)
      .sort((a, b) => a.fechaInicio.localeCompare(b.fechaInicio));
  }

  get eventosVencidos(): Evento[] {
    const hoy = this.hoy;
    return this.allEventos
      .filter(e => this.esVisible(e) && (e.fechaFin ?? e.fechaInicio) < hoy)
      .sort((a, b) => b.fechaInicio.localeCompare(a.fechaInicio));
  }

  formatFecha(fechaInicio: string, fechaFin?: string): string {
    const d1 = new Date(fechaInicio + 'T12:00:00');
    const finEfectivo = fechaFin && fechaFin !== fechaInicio && fechaFin !== '' ? fechaFin : null;
    if (!finEfectivo) {
      return `${DIAS[d1.getDay()]} ${d1.getDate()} de ${MESES[d1.getMonth()]} ${d1.getFullYear()}`;
    }
    const d2 = new Date(finEfectivo + 'T12:00:00');
    if (d1.getMonth() === d2.getMonth() && d1.getFullYear() === d2.getFullYear()) {
      return `${d1.getDate()} al ${d2.getDate()} de ${MESES[d1.getMonth()]} ${d1.getFullYear()}`;
    }
    return `${d1.getDate()} de ${MESES[d1.getMonth()]} al ${d2.getDate()} de ${MESES[d2.getMonth()]} ${d2.getFullYear()}`;
  }

  diasRestantes(fechaInicio: string): number {
    const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    const d   = new Date(fechaInicio + 'T12:00:00'); d.setHours(0, 0, 0, 0);
    return Math.ceil((d.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));
  }

  cardClass(evento: Evento): string {
    const dias = this.diasRestantes(evento.fechaInicio);
    if (dias <= 0)  return 'bg-red-900/20 border-red-800/50';
    if (dias <= 7)  return 'bg-amber-900/20 border-amber-800/50';
    if (dias <= 30) return 'bg-sky-900/20 border-sky-800/50';
    return 'bg-teal-900/20 border-teal-800/50';
  }

  badge(evento: Evento): { text: string; cls: string } {
    const dias = this.diasRestantes(evento.fechaInicio);
    if (dias < 0)  return { text: 'Pasado',  cls: 'bg-slate-700 text-slate-300' };
    if (dias === 0) return { text: '¡Hoy!',  cls: 'bg-red-500 text-white' };
    if (dias === 1) return { text: 'Mañana', cls: 'bg-orange-500 text-white' };
    if (dias <= 7)  return { text: `En ${dias} días`, cls: 'bg-amber-500 text-white' };
    if (dias <= 30) return { text: `En ${dias} días`, cls: 'bg-sky-500 text-white' };
    return { text: `En ${dias} días`, cls: 'bg-teal-500 text-white' };
  }

  // ── CRUD ──────────────────────────────────────────────────

  private emptyForm() {
    const d = new Date();
    const fecha = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { titulo: '', fechaInicio: fecha, fechaFin: '', nota: '', tipo: 'Compartido' as 'Compartido', persona: this.activeProfile };
  }

  openAddModal(): void {
    this.editingId = null;
    this.form = this.emptyForm();
    this.showModal = true;
  }

  openEditModal(evento: Evento): void {
    this.editingId = evento.id ?? null;
    this.form = {
      titulo: evento.titulo,
      fechaInicio: evento.fechaInicio,
      fechaFin: evento.fechaFin ?? '',
      nota: evento.nota ?? '',
      tipo: evento.tipo,
      persona: evento.persona,
    };
    this.showModal = true;
  }

  async saveModal(): Promise<void> {
    if (!this.form.titulo.trim() || !this.form.fechaInicio) return;

    const tieneFinDiferente = this.form.fechaFin &&
      this.form.fechaFin !== '' &&
      this.form.fechaFin !== this.form.fechaInicio;

    if (this.editingId) {
      const data: any = {
        titulo: this.form.titulo.trim(),
        fechaInicio: this.form.fechaInicio,
        tipo: this.form.tipo,
        persona: this.form.persona,
        fechaFin: tieneFinDiferente ? this.form.fechaFin : deleteField(),
        nota: this.form.nota.trim() !== '' ? this.form.nota.trim() : deleteField(),
      };
      await updateDoc(doc(this.firestore, 'eventos', this.editingId), data);
    } else {
      const data: any = {
        titulo: this.form.titulo.trim(),
        fechaInicio: this.form.fechaInicio,
        tipo: this.form.tipo,
        persona: this.activeProfile,
      };
      if (tieneFinDiferente) data.fechaFin = this.form.fechaFin;
      if (this.form.nota.trim()) data.nota = this.form.nota.trim();
      await addDoc(collection(this.firestore, 'eventos'), data);
    }
    this.showModal = false;
  }

  confirmDelete(evento: Evento): void {
    this.deleteTarget = { id: evento.id!, titulo: evento.titulo };
    this.showDeleteModal = true;
  }

  async doDelete(): Promise<void> {
    if (!this.deleteTarget) return;
    await deleteDoc(doc(this.firestore, 'eventos', this.deleteTarget.id));
    this.showDeleteModal = false;
    this.deleteTarget = null;
  }

  cancelDelete(): void {
    this.showDeleteModal = false;
    this.deleteTarget = null;
  }
}
