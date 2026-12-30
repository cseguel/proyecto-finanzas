import { Injectable } from '@angular/core';
import { Firestore, collection, collectionData, doc, query, serverTimestamp, where, writeBatch } from '@angular/fire/firestore';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { FinanzasService } from './finanzas.service';
import { PedidoPerfume, estaPagado, fechaLocal, ventaDe } from './pedidos.util';

const KATHERINE = 'Katherine San Cristobal';
const PEDIDOS = 'pedidos_perfumes';

/** Pedidos de perfumes. Cada pedido pagado tiene un solo ingreso en Finanzas, unido por ingresoId. */
@Injectable({ providedIn: 'root' })
export class PedidosService {
  readonly pedidos$: Observable<PedidoPerfume[]>;

  constructor(private firestore: Firestore, private finanzas: FinanzasService) {
    const q = query(collection(firestore, PEDIDOS), where('persona', '==', KATHERINE));
    this.pedidos$ = (collectionData(q, { idField: 'id' }) as Observable<PedidoPerfume[]>).pipe(
      map(lista => lista.sort((a, b) => b.fechaPedido.localeCompare(a.fechaPedido)))
    );
  }

  /** Crea un pedido (antes = null) o guarda cambios, y mantiene al día su ingreso. */
  async guardar(antes: PedidoPerfume | null, cambios: Partial<PedidoPerfume>): Promise<void> {
    const ref = antes ? doc(this.firestore, PEDIDOS, antes.id!) : doc(collection(this.firestore, PEDIDOS));
    const despues = { ...antes, ...cambios } as PedidoPerfume;
    const datos: any = { ...cambios, persona: KATHERINE, updatedAt: serverTimestamp() };
    const lote = writeBatch(this.firestore);

    const antesPagado = !!antes && estaPagado(antes);
    const total = ventaDe(despues);
    if (estaPagado(despues)) {
      // Los pedidos antiguos ya pagados no tienen ingresoId: su ingreso no se toca
      const cambioTotal = antesPagado && !!antes?.ingresoId && ventaDe(antes) !== total;
      if (!antesPagado || cambioTotal) {
        const fechaPago = (antesPagado && antes?.fechaPago) || fechaLocal();
        const [anio, mes] = fechaPago.split('-').map(Number);
        const ingresoId = `perfume-${ref.id}`;
        datos.fechaPago = fechaPago;
        datos.ingresoId = total > 0 ? ingresoId : null;
        const ingreso = doc(this.firestore, 'entradas', ingresoId);
        if (total > 0) {
          lote.set(ingreso, {
            tipo: 'Ingreso', persona: KATHERINE, categoria: 'Perfumes',
            descripcion: `Pedido perfumes - ${despues.clienta}`,
            monto: total, montoMensual: total, estado: 'Pagado', mes, anio,
          });
        } else if (cambioTotal) {
          lote.delete(ingreso);
        }
      }
    } else if (antesPagado) {
      const id = await this.ingresoDe(antes!);
      if (id) lote.delete(doc(this.firestore, 'entradas', id));
      datos.ingresoId = null;
      datos.fechaPago = null;
    }

    if (antes) {
      lote.update(ref, datos);
    } else {
      lote.set(ref, { ...datos, createdAt: serverTimestamp() });
    }
    await lote.commit();
  }

  async eliminar(p: PedidoPerfume): Promise<void> {
    const id = estaPagado(p) ? await this.ingresoDe(p) : null;
    const lote = writeBatch(this.firestore);
    lote.delete(doc(this.firestore, PEDIDOS, p.id!));
    if (id) lote.delete(doc(this.firestore, 'entradas', id));
    await lote.commit();
  }

  /** Los pedidos antiguos no guardaban su ingreso: quedaba en el mes del pedido, con la clienta y el total. */
  private async ingresoDe(p: PedidoPerfume): Promise<string | null> {
    if (p.ingresoId) return p.ingresoId;
    const [anio, mes] = p.fechaPedido.split('-').map(Number);
    const entradas = await this.finanzas.getEntradasMes(mes, anio);
    return entradas.find(e => e.tipo === 'Ingreso' && e.persona === KATHERINE && e.categoria === 'Perfumes'
      && e.descripcion === `Pedido perfumes - ${p.clienta}` && !e.id.startsWith('perfume-')
      && (e.montoMensual ?? e.monto) === ventaDe(p))?.id ?? null;
  }
}
