import { Injectable } from '@angular/core';
import { Firestore, collection, doc, getDoc, getDocsFromServer, query, runTransaction, where, writeBatch } from '@angular/fire/firestore';
import { EntradaFinanciera, FinanzasService, esSueldo } from './finanzas.service';
import { claveRegistro, pasarAMes } from './fijos.util';

export interface OpcionFija {
  entrada: EntradaFinanciera;
  elegida: boolean;
}

interface Mes { mes: number; anio: number; }

/** Marca de que un perfil ya tiene agregados sus registros fijos en un mes. */
const MARCAS = 'fijos_meses';
/** Cuántos meses hacia atrás se busca si la app no se abrió. */
const MESES_ATRAS = 3;

/**
 * Registros que se repiten cada mes. Cada registro lleva "fijo: true" y, al empezar
 * un mes, se copian los del mes anterior: así toman el último monto y cuota.
 */
@Injectable({ providedIn: 'root' })
export class FijosService {
  private revisado = '';
  private enCurso: Promise<void> | null = null;

  constructor(private firestore: Firestore, private finanzas: FinanzasService) {}

  /** Agrega al mes en curso lo que se repite, una sola vez por perfil. */
  asegurarMes(): Promise<void> {
    const hoy = this.hoy();
    const clave = `${hoy.anio}-${hoy.mes}`;
    if (this.revisado === clave) return Promise.resolve();
    return (this.enCurso ??= this.agregarFaltantes(hoy)
      .then(() => { this.revisado = clave; })
      .finally(() => { this.enCurso = null; }));
  }

  async configurado(perfil: string): Promise<boolean> {
    return (await getDoc(doc(this.firestore, MARCAS, this.corto(perfil)))).exists();
  }

  /** Registros entre los que se puede elegir, con los que parecen repetirse ya elegidos. */
  async opciones(perfil: string): Promise<{ mes: Mes; opciones: OpcionFija[] }> {
    const hoy = this.hoy();
    const [actual, previo, configurado, marca] = await Promise.all([
      this.delMes(hoy), this.delMes(this.antes(hoy, 1)), this.configurado(perfil), this.tieneMarca(perfil, hoy),
    ]);
    const propias = (lista: EntradaFinanciera[]) => lista.filter(e => e.persona === perfil && this.puedeSerFija(e));
    const usarActual = marca || (propias(actual).length > 0 && propias(actual).length * 2 >= propias(previo).length);
    const mes = usarActual ? hoy : this.antes(hoy, 1);
    const anteriores = usarActual ? previo : await this.delMes(this.antes(hoy, 2));
    const conocidas = new Set([...anteriores, ...this.finanzas.getDefaultEntriesForProfile(perfil)].map(claveRegistro));
    const opciones = propias(usarActual ? actual : previo)
      .sort((a, b) => a.descripcion.localeCompare(b.descripcion))
      .map(entrada => ({ entrada, elegida: !!entrada.fijo || (!configurado && conocidas.has(claveRegistro(entrada))) }));
    return { mes, opciones };
  }

  async guardar(perfil: string, mes: Mes, opciones: OpcionFija[]): Promise<void> {
    const lote = writeBatch(this.firestore);
    opciones.filter(o => !!o.entrada.fijo !== o.elegida)
      .forEach(o => lote.update(doc(this.firestore, 'entradas', o.entrada.id), { fijo: o.elegida }));
    lote.set(doc(this.firestore, MARCAS, this.idMarca(perfil, mes)), { creadoEn: Date.now() });
    lote.set(doc(this.firestore, MARCAS, this.corto(perfil)), { configuradoEn: Date.now() });
    await lote.commit();
    this.revisado = '';
    await this.asegurarMes();
  }

  puedeSerFija(e: EntradaFinanciera): boolean {
    return e.categoria !== 'Cobros' && e.categoria !== 'Perfumes' && !esSueldo(e);
  }

  private async agregarFaltantes(hoy: Mes): Promise<void> {
    let faltan: string[] = [];
    for (const perfil of this.finanzas.getProfiles()) {
      if (!(await this.tieneMarca(perfil, hoy))) faltan.push(perfil);
    }
    for (let atras = 1; atras <= MESES_ATRAS && faltan.length > 0; atras++) {
      const origen = this.antes(hoy, atras);
      const entradas = await this.delMes(origen);
      const siguen: string[] = [];
      for (const perfil of faltan) {
        const fijas = entradas.filter(e => e.persona === perfil && e.fijo && this.puedeSerFija(e));
        if (fijas.length > 0 || (await this.tieneMarca(perfil, origen))) {
          await this.agregar(perfil, hoy, fijas);
        } else {
          siguen.push(perfil);
        }
      }
      faltan = siguen;
    }
  }

  private async agregar(perfil: string, hoy: Mes, fijas: EntradaFinanciera[]): Promise<void> {
    const yaEstan = new Set((await this.delMes(hoy)).map(claveRegistro));
    const nuevas = fijas.filter(e => !yaEstan.has(claveRegistro(e)))
      .map(e => pasarAMes(e, hoy.mes, hoy.anio)).filter(Boolean);
    const id = this.idMarca(perfil, hoy);
    const marca = doc(this.firestore, MARCAS, id);
    // Si los dos abren la app a la vez, la transacción deja que solo uno los agregue
    await runTransaction(this.firestore, async tx => {
      if ((await tx.get(marca)).exists()) return;
      tx.set(marca, { creadoEn: Date.now() });
      nuevas.forEach((e, i) => tx.set(doc(this.firestore, 'entradas', `fijo-${id}-${i}`),
        Object.fromEntries(Object.entries(e!).filter(([, v]) => v !== undefined))));
    });
  }

  private async delMes({ mes, anio }: Mes): Promise<EntradaFinanciera[]> {
    const q = query(collection(this.firestore, 'entradas'), where('mes', '==', mes), where('anio', '==', anio));
    const snap = await getDocsFromServer(q);
    return snap.docs.map(d => ({ ...(d.data() as EntradaFinanciera), id: d.id }));
  }

  private async tieneMarca(perfil: string, mes: Mes): Promise<boolean> {
    return (await getDoc(doc(this.firestore, MARCAS, this.idMarca(perfil, mes)))).exists();
  }

  private idMarca(perfil: string, { mes, anio }: Mes): string {
    return `${this.corto(perfil)}-${anio}-${String(mes).padStart(2, '0')}`;
  }

  private corto(perfil: string): string { return perfil.split(' ')[0].toLowerCase(); }

  private hoy(): Mes { return this.antes({ mes: new Date().getMonth() + 1, anio: new Date().getFullYear() }, 0); }

  private antes({ mes, anio }: Mes, meses: number): Mes {
    const f = new Date(anio, mes - 1 - meses, 1);
    return { mes: f.getMonth() + 1, anio: f.getFullYear() };
  }
}
