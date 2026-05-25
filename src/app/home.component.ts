import { Component, OnInit, OnDestroy } from '@angular/core';
import { FinanzasService, EntradaFinanciera } from './finanzas.service';
import { Firestore, collection, collectionData, doc, onSnapshot, Unsubscribe } from '@angular/fire/firestore';
import { Subscription } from 'rxjs';
import { Evento } from './eventos.component';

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

  // Widget eventos
  proximoEvento: Evento | null = null;

  // Widget GPS
  parejaCompartiendo = false;
  nombrePareja = '';

  private subs = new Subscription();
  private gpsUnsub: Unsubscribe | null = null;

  constructor(
    public finanzasService: FinanzasService,
    private firestore: Firestore,
  ) {}

  ngOnInit(): void {
    // Datos financieros del mes actual
    this.subs.add(
      this.finanzasService.entradas$.subscribe((entradas: EntradaFinanciera[]) => {
        const perfil = this.activeProfile;
        this.totalIngresos = entradas
          .filter(e => e.tipo === 'Ingreso' && e.persona === perfil)
          .reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
        this.totalGastos = entradas
          .filter(e => e.tipo === 'Gasto' && e.persona === perfil && e.categoria !== 'Cobros')
          .reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
        this.totalCompartidos = entradas
          .filter(e => e.tipo === 'Compartido')
          .reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0) / 2, 0);
        this.cobrosRecibidosPendientes = entradas
          .filter(e => e.tipo === 'Gasto' && e.categoria === 'Cobros' && e.persona === perfil && e.estado === 'Pendiente')
          .reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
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

