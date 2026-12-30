import { Component, OnInit } from '@angular/core';
import { Firestore, collection, collectionData } from '@angular/fire/firestore';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { FinanzasService } from './finanzas.service';
import { PedidoPerfume } from './pedidos-perfumes.component';

@Component({
  selector: 'app-perfumes-totales',
  templateUrl: './perfumes-totales.component.html',
  styleUrls: ['./perfumes-totales.component.scss'],
})
export class PerfumesTotalesComponent implements OnInit {
  pedidos$!: Observable<PedidoPerfume[]>;
  readonly estados = ['Pendiente de compra', 'Comprado', 'Entregado', 'Pagado'];

  constructor(
    private firestore: Firestore,
    public finanzasService: FinanzasService,
  ) {}

  ngOnInit(): void {
    const ref = collection(this.firestore, 'pedidos_perfumes');
    this.pedidos$ = (collectionData(ref, { idField: 'id' }) as Observable<PedidoPerfume[]>).pipe(
      map(list => list.sort((a, b) => b.fechaPedido.localeCompare(a.fechaPedido)))
    );
  }

  totalPendiente(lista: PedidoPerfume[]): number {
    return lista
      .filter(p => !this.getEstados(p).includes('Pagado'))
      .reduce((sum, p) => {
        const itemsTotal = (p.items || []).reduce((s, i) => s + (i.precio ?? 0) * (i.cantidad ?? 1), 0);
        const legacyTotal = p.items ? 0 : (p.precio ?? 0) * (p.cantidad ?? 1);
        return sum + itemsTotal + legacyTotal;
      }, 0);
  }

  totalCompra(lista: PedidoPerfume[]): number {
    return lista
      .filter(p => this.getEstados(p).includes('Pendiente de compra'))
      .reduce((sum, p) => {
        const itemsTotal = (p.items || []).reduce((s, i) => s + (i.precioCompra ?? 0) * (i.cantidad ?? 1), 0);
        const legacyTotal = p.items ? 0 : (p.precioCompra ?? 0) * (p.cantidad ?? 1);
        return sum + itemsTotal + legacyTotal;
      }, 0);
  }

  ganancia(lista: PedidoPerfume[]): number {
    return this.totalPendiente(lista) - this.totalCompra(lista);
  }

  ventasPorMes(lista: PedidoPerfume[]): { mes: string; unidades: number; ingresos: number }[] {
    const MESES = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
    const map = new Map<string, { unidades: number; ingresos: number }>();
    for (const p of lista) {
      const [y, m] = p.fechaPedido.split('-');
      const key = `${y}-${m}`;
      if (!map.has(key)) map.set(key, { unidades: 0, ingresos: 0 });
      const entry = map.get(key)!;
      const unidades = (p.items || []).reduce((s, i) => s + (i.cantidad ?? 1), 0) || (p.cantidad ?? 1);
      const ingresos = (p.items || []).reduce((s, i) => s + (i.precio ?? 0) * (i.cantidad ?? 1), 0) || ((p.precio ?? 0) * (p.cantidad ?? 1));
      entry.unidades += unidades;
      entry.ingresos += ingresos;
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([key, v]) => {
        const [, m] = key.split('-');
        return { mes: MESES[parseInt(m, 10) - 1], ...v };
      });
  }

  maxIngresos(datos: { mes: string; unidades: number; ingresos: number }[]): number {
    return Math.max(...datos.map(d => d.ingresos), 1);
  }

  countEstado(lista: PedidoPerfume[], estado: string): number {
    return lista.filter(p => this.getEstados(p).includes(estado)).length;
  }

  listaCompra(lista: PedidoPerfume[]): { perfume: string; cantidad: number }[] {
    const mapa = new Map<string, number>();
    for (const p of lista) {
      if (!this.getEstados(p).includes('Pendiente de compra')) continue;
      const items = p.items?.length
        ? p.items
        : (p as any).perfume ? [{ perfume: (p as any).perfume, cantidad: (p as any).cantidad ?? 1 }] : [];
      for (const i of items) {
        if (!i.perfume) continue;
        mapa.set(i.perfume, (mapa.get(i.perfume) ?? 0) + (i.cantidad ?? 1));
      }
    }
    return Array.from(mapa.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([perfume, cantidad]) => ({ perfume, cantidad }));
  }

  private getEstados(p: PedidoPerfume): string[] {
    if (Array.isArray(p.estado)) return p.estado;
    return p.estado ? [p.estado] : [];
  }
}
