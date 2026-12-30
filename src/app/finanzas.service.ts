import { Injectable } from '@angular/core';
import {
  Firestore, collection, collectionData, addDoc, updateDoc, deleteDoc, doc, setDoc, getDoc, getDocsFromServer, query, where, writeBatch, serverTimestamp,
} from '@angular/fire/firestore';
import { claveRegistro, pasarAMes } from './fijos.util';
import { Observable, BehaviorSubject, switchMap } from 'rxjs';

export interface EntradaFinanciera {
  id: string;
  tipo: 'Gasto' | 'Ingreso' | 'Compartido';
  persona: string;
  categoria: string;
  descripcion: string;
  fuente?: string;
  cuota?: string;
  nota?: string;
  montoTotal?: number;
  montoMensual?: number;
  monto: number;
  estado: 'Pendiente' | 'Pagado';
  /** Se agrega solo cada mes (ver fijos.service.ts). */
  fijo?: boolean;
  mes: number;
  anio: number;
}

// Katherine paga el 34.21% del arriendo de Carlos como su aporte a "Juntos"
export const KATHY_RATIO = 0.3421;

/**
 * Entradas "Compartido" del perfil, con el monto de Katherine recalculado en vivo
 * (34.21% del gasto de arriendo de Carlos) por si él edita el monto.
 * Usada por home.component.ts y totales.component.ts para que el balance coincida.
 */
export function calcularCompartidos(entradas: EntradaFinanciera[], perfil: string): EntradaFinanciera[] {
  const base = entradas.filter(e => e.tipo === 'Compartido' && e.persona === perfil);
  if (perfil !== 'Katherine San Cristobal') return base;
  return base.map(e => {
    const gastoCarlos = entradas.find(
      g => g.tipo === 'Gasto' && g.persona === 'Carlos Seguel' && g.descripcion === e.descripcion
    );
    if (gastoCarlos) {
      const montoBase = gastoCarlos.montoMensual ?? gastoCarlos.monto ?? 0;
      const calculado = Math.round(montoBase * KATHY_RATIO);
      return { ...e, montoMensual: calculado, monto: calculado };
    }
    return e;
  });
}

/** Gastos "puros" del perfil: excluye categoría Cobros y descripciones ya cubiertas por un Compartido (evita doble conteo). */
export function calcularGastosPuros(entradas: EntradaFinanciera[], perfil: string): EntradaFinanciera[] {
  const compartidoDescs = new Set(
    entradas.filter(e => e.tipo === 'Compartido' && e.persona === perfil).map(e => e.descripcion)
  );
  return entradas.filter(
    e => e.tipo === 'Gasto' && e.persona === perfil && e.categoria !== 'Cobros' && !compartidoDescs.has(e.descripcion)
  );
}

/** Todos los gastos que cuentan para el balance del perfil: gastos puros + compartidos. */
export function calcularGastosCompletos(entradas: EntradaFinanciera[], perfil: string): EntradaFinanciera[] {
  return [...calcularGastosPuros(entradas, perfil), ...calcularCompartidos(entradas, perfil)];
}

export function calcularTotalGastos(entradas: EntradaFinanciera[], perfil: string): number {
  return calcularGastosCompletos(entradas, perfil).reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
}

/** Ingresos recibidos (solo estado Pagado) del perfil. */
export function calcularTotalIngresos(entradas: EntradaFinanciera[], perfil: string): number {
  return entradas
    .filter(e => e.tipo === 'Ingreso' && e.persona === perfil && e.estado === 'Pagado')
    .reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
}

export function calcularBalance(entradas: EntradaFinanciera[], perfil: string): number {
  return calcularTotalIngresos(entradas, perfil) - calcularTotalGastos(entradas, perfil);
}

/**
 * Lo que Katherine le paga a Carlos en el mes: su parte de Juntos más los cobros.
 * juntos y cobros son lo pendiente; pendiente es la suma de ambos.
 */
export function calcularPagoACarlos(entradas: EntradaFinanciera[]): { juntos: number; cobros: number; pendiente: number; pagado: number } {
  const kathy = 'Katherine San Cristobal';
  const sumar = (lista: EntradaFinanciera[], estado: string) =>
    lista.filter(e => e.estado === estado).reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
  const compartidos = calcularCompartidos(entradas, kathy);
  const cobrados = entradas.filter(e => e.tipo === 'Gasto' && e.categoria === 'Cobros' && e.persona === kathy);
  const juntos = sumar(compartidos, 'Pendiente');
  const cobros = sumar(cobrados, 'Pendiente');
  return { juntos, cobros, pendiente: juntos + cobros, pagado: sumar(compartidos, 'Pagado') + sumar(cobrados, 'Pagado') };
}

/** Registros que Katherine aún no le paga a Carlos en el mes. */
export function pendientesConCarlos(entradas: EntradaFinanciera[]): EntradaFinanciera[] {
  return entradas.filter(e => e.persona === 'Katherine San Cristobal' && e.estado === 'Pendiente'
    && (e.tipo === 'Compartido' || (e.tipo === 'Gasto' && e.categoria === 'Cobros')));
}

/** El sueldo del perfil. Se agrega solo cada mes y siempre cuenta como recibido. */
export function esSueldo(e: { tipo: string; descripcion?: string }): boolean {
  return e.tipo === 'Ingreso' && /^\s*sueldo\b/i.test(e.descripcion ?? '');
}

const PROFILE_KEY = 'finanzas-active-profile';
const PROFILES = ['Carlos Seguel', 'Katherine San Cristobal'];

const DEFAULT_ENTRIES_CARLOS: Omit<EntradaFinanciera, 'id' | 'mes' | 'anio'>[] = [
  { tipo: 'Gasto', persona: 'Carlos Seguel', categoria: 'Gasto', descripcion: 'Credito BCH Compra Cartera', cuota: '21 de 60', montoTotal: 47066220, montoMensual: 784437, monto: 784437, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Carlos Seguel', categoria: 'Gasto', descripcion: 'Cencosud', montoTotal: 0, montoMensual: 66000, monto: 66000, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Carlos Seguel', categoria: 'Gasto', descripcion: 'CMR', montoTotal: 800000, montoMensual: 150000, monto: 150000, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Carlos Seguel', categoria: 'Gasto', descripcion: 'Movistar Movil', montoMensual: 30000, monto: 30000, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Carlos Seguel', categoria: 'Gasto', descripcion: 'Movistar Hogar', montoMensual: 30000, monto: 30000, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Carlos Seguel', categoria: 'Gasto', descripcion: 'Arriendo Depto Stgo', montoMensual: 420000, monto: 420000, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Carlos Seguel', categoria: 'Gasto', descripcion: 'Estacionamiento Stgo', montoMensual: 75000, monto: 75000, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Carlos Seguel', categoria: 'Gasto', descripcion: 'Tag', montoMensual: 190000, monto: 190000, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Carlos Seguel', categoria: 'Gasto', descripcion: 'GPS JAC', montoMensual: 30000, monto: 30000, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Carlos Seguel', categoria: 'Gasto', descripcion: 'Seguro JAC', montoMensual: 40000, monto: 40000, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Carlos Seguel', categoria: 'Gasto', descripcion: 'Gastos Comunes', montoMensual: 114259, monto: 114259, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Carlos Seguel', categoria: 'Gasto', descripcion: 'CAE', cuota: '105 de 180', montoTotal: 76000, montoMensual: 76000, monto: 76000, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Carlos Seguel', categoria: 'Gasto', descripcion: 'Aguas Andinas', montoMensual: 7850, monto: 7850, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Carlos Seguel', categoria: 'Gasto', descripcion: 'ENEL', montoMensual: 27883, monto: 27883, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Carlos Seguel', categoria: 'Gasto', descripcion: 'Arriendo Depto Talca', montoMensual: 370000, monto: 370000, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Carlos Seguel', categoria: 'Gasto', descripcion: 'Mesada Chaskis', montoMensual: 40000, monto: 40000, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Carlos Seguel', categoria: 'Gasto', descripcion: 'POLLA Talca', montoMensual: 15000, monto: 15000, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Carlos Seguel', categoria: 'Gasto', descripcion: 'VTR Talca', montoMensual: 16000, monto: 16000, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Carlos Seguel', categoria: 'Gasto', descripcion: 'Aseo Santiago', montoMensual: 60000, monto: 60000, estado: 'Pendiente' },
  { tipo: 'Ingreso', persona: 'Carlos Seguel', categoria: 'Ingreso', fuente: 'Banchile Pagos', descripcion: 'Sueldo', montoMensual: 3045000, monto: 3045000, estado: 'Pagado' },
  { tipo: 'Ingreso', persona: 'Carlos Seguel', categoria: 'Ingreso', fuente: 'Mama', descripcion: 'Abono Arriendo Depto', montoMensual: 100000, monto: 100000, estado: 'Pendiente' },
  { tipo: 'Ingreso', persona: 'Carlos Seguel', categoria: 'Ingreso', fuente: 'Papa', descripcion: 'Movistar, GPS JAC, Estacionamiento Talca', montoMensual: 238000, monto: 238000, estado: 'Pendiente' },
  { tipo: 'Ingreso', persona: 'Carlos Seguel', categoria: 'Ingreso', fuente: 'Alan', descripcion: 'Plataformas Streaming', montoMensual: 5000, monto: 5000, estado: 'Pendiente' },
  { tipo: 'Ingreso', persona: 'Carlos Seguel', categoria: 'Ingreso', fuente: 'Amorcito', descripcion: 'TAG Costanera Norte', montoMensual: 135035, monto: 135035, estado: 'Pendiente' },
  { tipo: 'Ingreso', persona: 'Carlos Seguel', categoria: 'Ingreso', fuente: 'Amorcito', descripcion: 'Plataformas Streaming', montoMensual: 20000, monto: 20000, estado: 'Pendiente' },
  { tipo: 'Ingreso', persona: 'Carlos Seguel', categoria: 'Ingreso', fuente: 'Amorcito', descripcion: 'Zapping San Rafael', montoMensual: 10000, monto: 10000, estado: 'Pendiente' },
  { tipo: 'Ingreso', persona: 'Carlos Seguel', categoria: 'Ingreso', fuente: 'Amorcito', descripcion: 'Roku San Rafael cuota 2 de 6', montoMensual: 10000, monto: 10000, estado: 'Pendiente' },
  { tipo: 'Ingreso', persona: 'Carlos Seguel', categoria: 'Ingreso', fuente: 'Amorcito', descripcion: 'Prestamo Psiquiatra', montoMensual: 80000, monto: 80000, estado: 'Pendiente' },
  { tipo: 'Ingreso', persona: 'Carlos Seguel', categoria: 'Ingreso', fuente: 'Amorcito', descripcion: 'cuota 2 de 6 mov original', montoMensual: 8700, monto: 8700, estado: 'Pendiente' },
  { tipo: 'Ingreso', persona: 'Carlos Seguel', categoria: 'Ingreso', fuente: 'Amorcito', descripcion: 'cuota 2 de 6 camiseta', montoMensual: 2500, monto: 2500, estado: 'Pendiente' },
  { tipo: 'Ingreso', persona: 'Carlos Seguel', categoria: 'Ingreso', fuente: 'Amorcito', descripcion: 'prestamo perfumes', montoMensual: 106000, monto: 106000, estado: 'Pendiente' },
  { tipo: 'Ingreso', persona: 'Carlos Seguel', categoria: 'Ingreso', fuente: 'Amorcito', descripcion: 'Tarjeta spin', montoMensual: 29409, monto: 29409, estado: 'Pendiente' },
  { tipo: 'Ingreso', persona: 'Carlos Seguel', categoria: 'Ingreso', fuente: 'Amorcito', descripcion: 'Aseo Depto', montoMensual: 30000, monto: 30000, estado: 'Pendiente' },
  { tipo: 'Ingreso', persona: 'Carlos Seguel', categoria: 'Ingreso', fuente: 'Sra Patricia', descripcion: 'Supermercado', montoMensual: 200000, monto: 200000, estado: 'Pendiente' },
];

// Entradas de Katherine en sección Juntos: su porcentaje de los gastos compartidos (34.21% del arriendo de Carlos)
const DEFAULT_ENTRIES_COMPARTIDOS_KATHY: Omit<EntradaFinanciera, 'id' | 'mes' | 'anio'>[] = [
  { tipo: 'Compartido', persona: 'Katherine San Cristobal', categoria: 'Compartido', descripcion: 'Arriendo Depto Stgo', montoMensual: 143682, monto: 143682, estado: 'Pendiente' },
  { tipo: 'Compartido', persona: 'Katherine San Cristobal', categoria: 'Compartido', descripcion: 'Estacionamiento Stgo', montoMensual: 26341, monto: 26341, estado: 'Pendiente' },
  { tipo: 'Compartido', persona: 'Katherine San Cristobal', categoria: 'Compartido', descripcion: 'Gastos Comunes', montoMensual: 39000, monto: 39000, estado: 'Pendiente' },
  { tipo: 'Compartido', persona: 'Katherine San Cristobal', categoria: 'Compartido', descripcion: 'ENEL', montoMensual: 9538, monto: 9538, estado: 'Pendiente' },
  { tipo: 'Compartido', persona: 'Katherine San Cristobal', categoria: 'Compartido', descripcion: 'Aguas Andinas', montoMensual: 2668, monto: 2668, estado: 'Pendiente' },
  { tipo: 'Compartido', persona: 'Katherine San Cristobal', categoria: 'Compartido', descripcion: 'Movistar Hogar', montoMensual: 10444, monto: 10444, estado: 'Pendiente' },
  { tipo: 'Compartido', persona: 'Katherine San Cristobal', categoria: 'Compartido', descripcion: 'Seguro JAC', montoMensual: 13684, monto: 13684, estado: 'Pendiente' },
  { tipo: 'Compartido', persona: 'Katherine San Cristobal', categoria: 'Compartido', descripcion: 'GPS JAC', montoMensual: 5130, monto: 5130, estado: 'Pendiente' },
];

// Entradas de Carlos en sección Juntos: lo que resta del arriendo tras el aporte de Katherine (65.79%)
const DEFAULT_ENTRIES_COMPARTIDOS_CARLOS: Omit<EntradaFinanciera, 'id' | 'mes' | 'anio'>[] = [
  { tipo: 'Compartido', persona: 'Carlos Seguel', categoria: 'Compartido', descripcion: 'Arriendo Depto Stgo', montoMensual: 276318, monto: 276318, estado: 'Pendiente' },
];

const DEFAULT_ENTRIES_KATHY: Omit<EntradaFinanciera, 'id' | 'mes' | 'anio'>[] = [
  { tipo: 'Gasto', persona: 'Katherine San Cristobal', categoria: 'Gasto', descripcion: 'Bencina', montoMensual: 120000, monto: 120000, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Katherine San Cristobal', categoria: 'Gasto', descripcion: 'Peajes / TAG Total', montoMensual: 120000, monto: 120000, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Katherine San Cristobal', categoria: 'Gasto', descripcion: 'Banco Estado', montoMensual: 166000, monto: 166000, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Katherine San Cristobal', categoria: 'Gasto', descripcion: 'Falabella', montoMensual: 30000, monto: 30000, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Katherine San Cristobal', categoria: 'Gasto', descripcion: 'Ripley', montoMensual: 30000, monto: 30000, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Katherine San Cristobal', categoria: 'Gasto', descripcion: 'WOM', montoMensual: 33000, monto: 33000, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Katherine San Cristobal', categoria: 'Gasto', descripcion: 'Claro', montoMensual: 17000, monto: 17000, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Katherine San Cristobal', categoria: 'Gasto', descripcion: 'UCM', montoMensual: 20000, monto: 20000, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Katherine San Cristobal', categoria: 'Gasto', descripcion: 'Cencosud', montoMensual: 70000, monto: 70000, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Katherine San Cristobal', categoria: 'Gasto', descripcion: 'Aseo Depto', montoMensual: 30000, monto: 30000, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Katherine San Cristobal', categoria: 'Gasto', descripcion: 'POLLA San Rafael', montoMensual: 15000, monto: 15000, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Katherine San Cristobal', categoria: 'Gasto', descripcion: 'Bomberos', montoMensual: 8000, monto: 8000, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Katherine San Cristobal', categoria: 'Gasto', descripcion: 'Terapia Sandra', montoMensual: 28000, monto: 28000, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Katherine San Cristobal', categoria: 'Gasto', descripcion: 'Pasajes', montoMensual: 40000, monto: 40000, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Katherine San Cristobal', categoria: 'Gasto', descripcion: 'Psiquiatra', montoMensual: 0, monto: 0, estado: 'Pendiente' },
  { tipo: 'Gasto', persona: 'Katherine San Cristobal', categoria: 'Gasto', descripcion: 'Ahorro Mercado Pago', montoMensual: 20000, monto: 20000, estado: 'Pendiente' },
];

@Injectable({
  providedIn: 'root',
})
export class FinanzasService {
  private activeProfile = 'Carlos Seguel';

  private mesSubject = new BehaviorSubject<{ mes: number; anio: number }>({
    mes: new Date().getMonth() + 1,
    anio: new Date().getFullYear(),
  });
  mesActual$ = this.mesSubject.asObservable();

  entradas$: Observable<EntradaFinanciera[]> = this.mesActual$.pipe(
    switchMap(({ mes, anio }) => {
      const ref = collection(this.firestore, 'entradas');
      const q = query(ref, where('mes', '==', mes), where('anio', '==', anio));
      return collectionData(q, { idField: 'id' }) as Observable<EntradaFinanciera[]>;
    })
  );

  constructor(private firestore: Firestore) {
    const storedProfile = localStorage.getItem(PROFILE_KEY);
    if (storedProfile && PROFILES.includes(storedProfile)) {
      this.activeProfile = storedProfile;
    }
  }

  getMesActual(): { mes: number; anio: number } {
    return this.mesSubject.getValue();
  }

  navegarMes(delta: number): void {
    const { mes, anio } = this.mesSubject.getValue();
    const fecha = new Date(anio, mes - 1 + delta, 1);
    this.mesSubject.next({ mes: fecha.getMonth() + 1, anio: fecha.getFullYear() });
  }

  getProfiles(): string[] {
    return PROFILES;
  }

  getActiveProfile(): string {
    return this.activeProfile;
  }

  setActiveProfile(profile: string): void {
    if (PROFILES.includes(profile)) {
      this.activeProfile = profile;
      localStorage.setItem(PROFILE_KEY, profile);
    }
  }

  async addEntry(entry: Omit<EntradaFinanciera, 'id'>): Promise<void> {
    const ref = collection(this.firestore, 'entradas');
    await addDoc(ref, this.cleanEntry(entry));
  }

  async removeEntry(id: string): Promise<void> {
    await deleteDoc(doc(this.firestore, 'entradas', id));
  }

  async updateEntry(id: string, changes: Partial<EntradaFinanciera>): Promise<void> {
    await updateDoc(doc(this.firestore, 'entradas', id), this.cleanEntry(changes) as any);
  }

  async toggleEntryStatus(id: string, estadoActual: 'Pendiente' | 'Pagado'): Promise<void> {
    await updateDoc(doc(this.firestore, 'entradas', id), {
      estado: estadoActual === 'Pendiente' ? 'Pagado' : 'Pendiente',
    });
  }

  /**
   * Deja el sueldo del mes en curso agregado y como recibido. Usa el monto del mes
   * anterior; si no hubo, el de la plantilla. El id es fijo por mes para que dos
   * dispositivos no lo dupliquen, y se lee del servidor para no crearlo sin conexión.
   */
  async asegurarSueldo(perfil: string): Promise<void> {
    const base = this.getDefaultEntriesForProfile(perfil).find(esSueldo);
    if (!base) return;

    const hoy = new Date();
    const mes = hoy.getMonth() + 1;
    const anio = hoy.getFullYear();
    const actuales = await this.sueldosDelMes(perfil, mes, anio);
    if (actuales.some(e => e.estado === 'Pagado')) return;
    if (actuales.length > 0) {
      await this.updateEntry(actuales[0].id, { estado: 'Pagado' });
      return;
    }

    const previo = new Date(anio, mes - 2, 1);
    const [anterior] = await this.sueldosDelMes(perfil, previo.getMonth() + 1, previo.getFullYear());
    let monto = anterior?.montoMensual ?? anterior?.monto;
    if (!monto) {
      const plantilla = await getDoc(doc(this.firestore, `plantillas_${perfil.replace(/\s/g, '_')}`, base.descripcion));
      monto = (plantilla.exists() ? plantilla.data()?.['montoMensual'] : undefined) ?? base.monto;
    }
    const id = `sueldo-${perfil.split(' ')[0].toLowerCase()}-${anio}-${String(mes).padStart(2, '0')}`;
    await setDoc(
      doc(this.firestore, 'entradas', id),
      this.cleanEntry({ ...base, fuente: anterior?.fuente ?? base.fuente, monto, montoMensual: monto, estado: 'Pagado', mes, anio })
    );
  }

  private async sueldosDelMes(perfil: string, mes: number, anio: number): Promise<EntradaFinanciera[]> {
    const q = query(collection(this.firestore, 'entradas'), where('mes', '==', mes), where('anio', '==', anio));
    const snap = await getDocsFromServer(q);
    return snap.docs
      .map(d => ({ ...(d.data() as EntradaFinanciera), id: d.id }))
      .filter(e => e.persona === perfil && esSueldo(e));
  }

  /** Dice si un registro ya está en el mes, para no repetirlo al copiar o cargar la plantilla. */
  private async buscadorDeRepetidos(mes: number, anio: number): Promise<(e: Omit<EntradaFinanciera, 'id'>) => boolean> {
    const entradas = await this.getEntradasMes(mes, anio);
    const conSueldo = new Set(entradas.filter(esSueldo).map(e => e.persona));
    const claves = new Set(entradas.map(claveRegistro));
    return e => (esSueldo(e) ? conSueldo.has(e.persona) : claves.has(claveRegistro(e)));
  }

  /** Katherine le pagó a Carlos: marca Juntos y Cobros pendientes como pagados y le avisa. */
  async pagarACarlos(entradas: EntradaFinanciera[], total: string, mesLabel: string): Promise<void> {
    const lote = writeBatch(this.firestore);
    pendientesConCarlos(entradas).forEach(e => lote.update(doc(this.firestore, 'entradas', e.id), { estado: 'Pagado' }));
    lote.set(doc(this.firestore, 'notificaciones', `pago-${Date.now()}`), {
      para: 'Carlos Seguel',
      titulo: `Katherine te pagó ${total}`,
      cuerpo: `Juntos y cobros de ${mesLabel.toLowerCase()}`,
      tipo: 'cobro',
      leido: false,
      creadoEn: serverTimestamp(),
    });
    await lote.commit();
  }

  async duplicarDesdeAnterior(): Promise<void> {
    const { mes, anio } = this.mesSubject.getValue();
    const fechaAnterior = new Date(anio, mes - 2, 1);
    const mesAnterior = fechaAnterior.getMonth() + 1;
    const anioAnterior = fechaAnterior.getFullYear();
    const ref = collection(this.firestore, 'entradas');
    const q = query(ref, where('mes', '==', mesAnterior), where('anio', '==', anioAnterior));
    const snap = await new Promise<EntradaFinanciera[]>((resolve) => {
      const sub = (collectionData(q, { idField: 'id' }) as Observable<EntradaFinanciera[]>)
        .subscribe((data) => { resolve(data); sub.unsubscribe(); });
    });
    const repetido = await this.buscadorDeRepetidos(mes, anio);
    for (const entrada of snap) {
      const copia = pasarAMes(entrada, mes, anio);
      if (!copia || repetido(entrada)) continue;
      await addDoc(ref, this.cleanEntry({ ...copia, estado: esSueldo(entrada) ? 'Pagado' : 'Pendiente' }));
    }
  }

  async seedMesActual(): Promise<void> {
    const { mes, anio } = this.mesSubject.getValue();
    const ref = collection(this.firestore, 'entradas');
    const todas = [
      ...DEFAULT_ENTRIES_CARLOS.map((e) => ({ ...e, mes, anio })),
      ...DEFAULT_ENTRIES_KATHY.map((e) => ({ ...e, mes, anio })),
    ];
    const repetido = await this.buscadorDeRepetidos(mes, anio);
    for (const entrada of todas) {
      if (repetido(entrada)) continue;
      await addDoc(ref, this.cleanEntry(entrada));
    }
  }

  async seedCompartidosMesActual(): Promise<void> {
    const { mes, anio } = this.mesSubject.getValue();
    const ref = collection(this.firestore, 'entradas');
    const todas = [
      ...DEFAULT_ENTRIES_COMPARTIDOS_KATHY.map(e => ({ ...e, mes, anio })),
      ...DEFAULT_ENTRIES_COMPARTIDOS_CARLOS.map(e => ({ ...e, mes, anio })),
    ];
    const repetido = await this.buscadorDeRepetidos(mes, anio);
    for (const entrada of todas) {
      if (repetido(entrada)) continue;
      await addDoc(ref, this.cleanEntry(entrada));
    }
  }

  getDefaultEntriesForProfile(profile: string): Omit<EntradaFinanciera, 'id' | 'mes' | 'anio'>[] {
    if (profile === 'Carlos Seguel') {
      return [...DEFAULT_ENTRIES_CARLOS, ...DEFAULT_ENTRIES_COMPARTIDOS_CARLOS];
    } else {
      return [...DEFAULT_ENTRIES_KATHY, ...DEFAULT_ENTRIES_COMPARTIDOS_KATHY];
    }
  }

  async getEntradasMes(mes: number, anio: number): Promise<EntradaFinanciera[]> {
    const ref = collection(this.firestore, 'entradas');
    const q = query(ref, where('mes', '==', mes), where('anio', '==', anio));
    return new Promise<EntradaFinanciera[]>((resolve) => {
      const sub = (collectionData(q, { idField: 'id' }) as Observable<EntradaFinanciera[]>)
        .subscribe((data) => { resolve(data); sub.unsubscribe(); });
    });
  }

  private cleanEntry(obj: any): any {
    return Object.fromEntries(
      Object.entries(obj).filter(([, v]) => v !== undefined)
    );
  }
}
