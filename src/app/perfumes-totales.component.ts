import { Component } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { PedidosService } from './pedidos.service';
import { ETAPAS, PedidoPerfume, estaPagado, etapaDe, itemsDe, listaDeCompra, resumenPedidos, ventaDe } from './pedidos.util';

const MESES = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];

@Component({
  selector: 'app-perfumes-totales',
  templateUrl: './perfumes-totales.component.html',
  styleUrls: ['./perfumes-totales.component.scss'],
})
export class PerfumesTotalesComponent {
  readonly datos$: Observable<ReturnType<PerfumesTotalesComponent['resumir']>>;

  constructor(pedidos: PedidosService) {
    this.datos$ = pedidos.pedidos$.pipe(map(lista => this.resumir(lista)));
  }

  private resumir(lista: PedidoPerfume[]) {
    const ventas = this.ventasPorMes(lista);
    return {
      resumen: resumenPedidos(lista),
      conteo: [
        ...ETAPAS.map(e => ({ label: e as string, n: lista.filter(p => etapaDe(p) === e).length })),
        { label: 'Falta que paguen', n: lista.filter(p => !estaPagado(p)).length },
      ],
      compra: listaDeCompra(lista),
      ventas,
      maximo: Math.max(...ventas.map(v => v.ingresos), 1),
    };
  }

  /** Últimos seis meses con pedidos, según la fecha del pedido. */
  private ventasPorMes(lista: PedidoPerfume[]): { mes: string; unidades: number; ingresos: number }[] {
    const meses = new Map<string, { unidades: number; ingresos: number }>();
    for (const p of lista) {
      const clave = p.fechaPedido.slice(0, 7);
      const m = meses.get(clave) ?? { unidades: 0, ingresos: 0 };
      m.unidades += itemsDe(p).reduce((s, i) => s + i.cantidad, 0);
      m.ingresos += ventaDe(p);
      meses.set(clave, m);
    }
    return Array.from(meses).sort(([a], [b]) => a.localeCompare(b)).slice(-6)
      .map(([clave, v]) => ({ mes: MESES[Number(clave.slice(5)) - 1], ...v }));
  }
}
