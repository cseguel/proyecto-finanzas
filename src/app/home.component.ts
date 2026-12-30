import { Component, OnInit, OnDestroy } from '@angular/core';
import { ActualizacionService } from './actualizacion.service';
import { FinanzasService, EntradaFinanciera, calcularTotalIngresos, calcularGastosPuros, calcularCompartidos, calcularGastosCompletos } from './finanzas.service';
import { Firestore, collection, collectionData } from '@angular/fire/firestore';
import { Subscription } from 'rxjs';
import { Evento } from './eventos.component';

const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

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
  mesLabel = '';

  // Gastos del mes que aún no se pagan
  pendientes = 0;
  montoPendiente = 0;

  // Privacidad: oculta los montos en pantalla (preferencia por dispositivo)
  ocultarMontos = localStorage.getItem('finanzas-ocultar-montos') === 'true';

  readonly accesos: { label: string; icon: string; route: string; kathy?: boolean }[] = [
    { label: 'Finanzas',    icon: 'credit_card',       route: '/finanzas' },
    { label: 'Resumen',     icon: 'bar_chart',         route: '/totales' },
    { label: 'Cobros',      icon: 'paid',              route: '/cobranzas' },
    { label: 'Estados',     icon: 'receipt_long',      route: '/estado-cuenta' },
    { label: 'Eventos',     icon: 'calendar_month',    route: '/eventos' },
    { label: 'Cumpleaños',  icon: 'cake',              route: '/cumpleanos' },
    { label: 'Salud',       icon: 'health_and_safety', route: '/salud' },
    { label: 'Seguros',     icon: 'verified_user',     route: '/seguros' },
    { label: 'Nuevo hogar', icon: 'chair',             route: '/casa-nueva' },
    { label: 'Perfumes',    icon: 'local_florist',     route: '/perfumes', kathy: true },
    { label: 'Pedidos',     icon: 'shopping_cart',     route: '/perfumes/pedidos', kathy: true },
  ];

  // Estado de carga
  loading = true;

  // Widget eventos
  proximoEvento: Evento | null = null;

  private subs = new Subscription();

  constructor(
    public finanzasService: FinanzasService,
    private firestore: Firestore,
    public actualizacion: ActualizacionService,
  ) {}

  ngOnInit(): void {
    // Mes actualmente seleccionado (para mostrar junto al monto a transferir)
    this.subs.add(
      this.finanzasService.mesActual$.subscribe(({ mes, anio }) => {
        this.mesLabel = MESES[mes - 1] + ' ' + anio;
      })
    );

    // Datos financieros del mes actual
    this.subs.add(
      this.finanzasService.entradas$.subscribe((entradas: EntradaFinanciera[]) => {
        const perfil = this.activeProfile;

        // Mismas fórmulas que usa la página Resumen (totales.component.ts) para que el balance coincida.
        this.totalIngresos = calcularTotalIngresos(entradas, perfil);
        this.totalGastos = calcularGastosPuros(entradas, perfil)
          .reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
        this.totalCompartidos = calcularCompartidos(entradas, perfil)
          .reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
        this.cobrosRecibidosPendientes = entradas
          .filter(e => e.tipo === 'Gasto' && e.categoria === 'Cobros' && e.persona === perfil && e.estado === 'Pendiente')
          .reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
        const porPagar = calcularGastosCompletos(entradas, perfil).filter(e => e.estado === 'Pendiente');
        this.pendientes = porPagar.length;
        this.montoPendiente = porPagar.reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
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
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  get balance(): number {
    return this.totalIngresos - this.totalGastos - this.totalCompartidos;
  }

  monto(valor: number): string {
    if (this.ocultarMontos) return '$ ••••••';
    return (valor < 0 ? '-$' : '$') + Math.abs(Math.round(valor)).toLocaleString('es-CL');
  }

  toggleMontos(): void {
    this.ocultarMontos = !this.ocultarMontos;
    localStorage.setItem('finanzas-ocultar-montos', String(this.ocultarMontos));
  }

  /** Lo que debe transferir el perfil de Kathy este mes: gastos compartidos ("juntos") + cobros pendientes. */
  get totalTransferir(): number {
    return this.totalCompartidos + this.cobrosRecibidosPendientes;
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

