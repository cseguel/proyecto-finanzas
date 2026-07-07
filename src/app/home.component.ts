import { Component, OnInit, OnDestroy } from '@angular/core';
import { FinanzasService, EntradaFinanciera } from './finanzas.service';
import { Firestore, collection, collectionData, doc, onSnapshot, Unsubscribe } from '@angular/fire/firestore';
import { Subscription } from 'rxjs';
import { Evento } from './eventos.component';
import { CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';

export interface HomeSection {
  id: string;
  label: string;
  icon: string;
  sub: string;
  kathaOnly?: boolean;
}

export const HOME_SECTIONS: HomeSection[] = [
  { id: 'widgets',       label: 'Widgets',         icon: 'widgets',           sub: 'Próximo evento y GPS' },
  { id: 'accesos',       label: 'Accesos rápidos', icon: 'grid_view',         sub: 'Todos los accesos directos' },
  // Secciones legacy (disponibles via Editar, pero no en defaults)
  { id: 'finanzas',      label: 'Finanzas',        icon: 'credit_card',       sub: 'Mis finanzas, resumen, cobros...' },
  { id: 'recordatorios', label: 'Recordatorios',   icon: 'notifications',     sub: 'Eventos, Cumpleaños, Notas' },
  { id: 'perfumes',      label: 'Perfumes',        icon: 'local_florist',     sub: 'Colección y pedidos', kathaOnly: true },
  { id: 'bienestar',     label: 'Bienestar',       icon: 'health_and_safety', sub: 'Salud y GPS' },
  { id: 'seguros',       label: 'Seguros',         icon: 'verified_user',     sub: 'Seguro salud y auto' },
  { id: 'casanueva',     label: 'Nuevo Hogar',     icon: 'home',              sub: 'Lista de compras para el hogar' },
];

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.scss'],
})
export class HomeComponent implements OnInit, OnDestroy {

  // Widget financiero
  totalIngresos = 0;
  totalGastos = 0;
  totalCompartidos = 0;
  cobrosRecibidosPendientes = 0;
  registrosMes: EntradaFinanciera[] = [];

  // Estado de carga
  loading = true;

  // Widget eventos
  proximoEvento: Evento | null = null;

  // Widget GPS
  parejaCompartiendo = false;
  nombrePareja = '';

  // Personalización del inicio
  homeCustomizeOpen = false;
  private visibleSections = new Set<string>();
  sectionsOrder: string[] = [];

  private subs = new Subscription();
  private gpsUnsub: Unsubscribe | null = null;

  constructor(
    public finanzasService: FinanzasService,
    private firestore: Firestore,
  ) {}

  ngOnInit(): void {
    this.loadHomeSections();
    // Datos financieros del mes actual
    this.subs.add(
      this.finanzasService.entradas$.subscribe((entradas: EntradaFinanciera[]) => {
        const perfil = this.activeProfile;

        // Descripciones que ya están cubiertas por una entrada Compartida propia
        // (evita doble conteo cuando un Gasto y su Compartido coexisten en Firestore)
        const compartidoDescs = new Set(
          entradas
            .filter(e => e.tipo === 'Compartido' && e.persona === perfil)
            .map(e => e.descripcion)
        );

        this.totalIngresos = entradas
          .filter(e => e.tipo === 'Ingreso' && e.persona === perfil)
          .reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
        this.totalGastos = entradas
          .filter(e => e.tipo === 'Gasto' && e.persona === perfil && e.categoria !== 'Cobros' && !compartidoDescs.has(e.descripcion))
          .reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
        this.totalCompartidos = entradas
          .filter(e => e.tipo === 'Compartido' && e.persona === perfil)
          .reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
        this.cobrosRecibidosPendientes = entradas
          .filter(e => e.tipo === 'Gasto' && e.categoria === 'Cobros' && e.persona === perfil && e.estado === 'Pendiente')
          .reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
        this.registrosMes = entradas
          .filter(e => e.persona === perfil)
          .sort((a, b) => b.id.localeCompare(a.id))
          .slice(0, 5);
        this.loading = false;
      })
    );

    // Próximo evento
    const evRef = collection(this.firestore, 'eventos');
    this.subs.add(
      (collectionData(evRef, { idField: 'id' }) as any).subscribe((eventos: Evento[]) => {
        const hoy = this.hoy;
        const visibles = eventos
          .filter(e =>
            (e.tipo === 'Compartido' || e.persona === this.activeProfile) &&
            (e.fechaFin ?? e.fechaInicio) >= hoy
          )
          .sort((a, b) => a.fechaInicio.localeCompare(b.fechaInicio));
        this.proximoEvento = visibles[0] ?? null;
      })
    );

    // Estado GPS de la pareja
    const parejaId = this.activeProfile === 'Carlos Seguel' ? 'kathy' : 'carlos';
    this.nombrePareja = this.activeProfile === 'Carlos Seguel' ? 'Kathy' : 'Carlos';
    const gpsRef = doc(this.firestore, 'gps', parejaId);
    this.gpsUnsub = onSnapshot(gpsRef, snap => {
      this.parejaCompartiendo = snap.exists() ? (snap.data()?.['activo'] ?? false) : false;
    });
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
    if (this.gpsUnsub) this.gpsUnsub();
  }

  get balance(): number {
    return this.totalIngresos - this.totalGastos - this.totalCompartidos;
  }

  diasHasta(fecha: string): number {
    const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    const d = new Date(fecha + 'T12:00:00'); d.setHours(0, 0, 0, 0);
    return Math.ceil((d.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));
  }

  private get hoy(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  get activeProfile(): string { return this.finanzasService.getActiveProfile(); }

  get homeSections(): HomeSection[] {
    const filtered = HOME_SECTIONS.filter(s => !s.kathaOnly || this.esKatherine);
    if (this.sectionsOrder.length > 0) {
      return [...filtered].sort((a, b) => {
        const ai = this.sectionsOrder.indexOf(a.id);
        const bi = this.sectionsOrder.indexOf(b.id);
        return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
      });
    }
    return filtered;
  }

  get homeSectionsVisible(): HomeSection[] {
    return this.homeSections.filter(s => this.visibleSections.has(s.id));
  }

  dropSection(event: CdkDragDrop<HomeSection[]>): void {
    const arr = [...this.homeSections.map(s => s.id)];
    moveItemInArray(arr, event.previousIndex, event.currentIndex);
    this.sectionsOrder = arr;
    this.saveSectionsOrder();
  }

  private saveSectionsOrder(): void {
    const profile = this.finanzasService.getActiveProfile();
    localStorage.setItem(`homeSectionsOrder-${profile}`, JSON.stringify(this.sectionsOrder));
  }

  isSectionVisible(id: string): boolean {
    return this.visibleSections.has(id);
  }

  toggleSection(id: string): void {
    if (this.visibleSections.has(id)) {
      this.visibleSections.delete(id);
    } else {
      this.visibleSections.add(id);
    }
    this.saveHomeSections();
  }

  private loadHomeSections(): void {
    const profile = this.finanzasService.getActiveProfile();
    const saved = localStorage.getItem(`homeSections-${profile}`);
    if (saved) {
      try {
        let arr: string[] = JSON.parse(saved);
        if (Array.isArray(arr)) {
          // Migración: consolidar secciones de nav antiguas en 'accesos'
          const oldNav = ['finanzas', 'recordatorios', 'bienestar', 'casanueva', 'seguros'];
          const hadOldNav = oldNav.some(s => arr.includes(s));
          arr = arr.filter(s => !oldNav.includes(s));
          if (hadOldNav && !arr.includes('accesos')) {
            const wi = arr.indexOf('widgets');
            arr.splice(wi >= 0 ? wi + 1 : arr.length, 0, 'accesos');
          }
          this.visibleSections = new Set<string>(arr);
        }
      } catch {}
    } else {
      // Defaults: widgets + accesos (el usuario agrega más via Editar)
      const defaults = profile === 'Katherine San Cristobal'
        ? ['widgets', 'accesos', 'perfumes']
        : ['widgets', 'accesos'];
      this.visibleSections = new Set<string>(defaults);
    }
    const savedOrder = localStorage.getItem(`homeSectionsOrder-${profile}`);
    if (savedOrder) {
      try { this.sectionsOrder = JSON.parse(savedOrder); } catch {}
    }
  }

  private saveHomeSections(): void {
    const profile = this.finanzasService.getActiveProfile();
    localStorage.setItem(`homeSections-${profile}`, JSON.stringify([...this.visibleSections]));
  }

  get esKatherine(): boolean { return this.activeProfile === 'Katherine San Cristobal'; }

  get nombreCorto(): string { return this.activeProfile.split(' ')[0]; }

  get saludo(): string {
    const h = new Date().getHours();
    if (h >= 6 && h < 13) return 'Buenos días';
    if (h >= 13 && h < 20) return 'Buenas tardes';
    return 'Buenas noches';
  }

  get fechaHoy(): string {
    return new Date().toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });
  }
}

