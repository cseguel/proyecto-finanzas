export interface ItemPedido {
  perfume: string;
  ml?: number | null;
  precio?: number | null;
  precioCompra?: number | null;
  cantidad: number;
}

export interface PedidoPerfume {
  id?: string;
  clienta: string;
  items?: ItemPedido[];
  // campos de registros antiguos, con un solo perfume
  perfume?: string;
  ml?: number | null;
  cantidad?: number | null;
  precio?: number | null;
  precioCompra?: number | null;
  fechaPedido: string;
  /** Etapa y, si corresponde, 'Pagado'. Los pedidos antiguos pueden traer varias etapas juntas. */
  estado: string | string[];
  nota?: string;
  /** Ingreso que se creó en Finanzas al marcarlo como pagado. */
  ingresoId?: string | null;
  fechaPago?: string | null;
}

export const ETAPAS = ['Pendiente de compra', 'Comprado', 'Entregado'] as const;
export type Etapa = typeof ETAPAS[number];

function estados(p: PedidoPerfume): string[] {
  return Array.isArray(p.estado) ? p.estado : p.estado ? [p.estado] : [];
}

export function estaPagado(p: PedidoPerfume): boolean {
  return estados(p).includes('Pagado');
}

/** La etapa más avanzada. Antes "Pagado" a secas era el último paso, así que cuenta como entregado. */
export function etapaDe(p: PedidoPerfume): Etapa {
  const marcados = estados(p);
  const avanzada = [...ETAPAS].reverse().find(e => marcados.includes(e));
  return avanzada ?? (marcados.includes('Pagado') ? 'Entregado' : 'Pendiente de compra');
}

export function siguienteEtapa(p: PedidoPerfume): Etapa | null {
  return ETAPAS[ETAPAS.indexOf(etapaDe(p)) + 1] ?? null;
}

export function componerEstado(etapa: Etapa, pagado: boolean): string | string[] {
  return pagado ? [etapa, 'Pagado'] : etapa;
}

export function itemsDe(p: PedidoPerfume): ItemPedido[] {
  if (p.items?.length) return p.items.map(i => ({ ...i, cantidad: i.cantidad ?? 1 }));
  return p.perfume
    ? [{ perfume: p.perfume, ml: p.ml, precio: p.precio, precioCompra: p.precioCompra, cantidad: p.cantidad ?? 1 }]
    : [];
}

export function ventaDe(p: PedidoPerfume): number {
  return itemsDe(p).reduce((s, i) => s + (i.precio ?? 0) * i.cantidad, 0);
}

export function costoDe(p: PedidoPerfume): number {
  return itemsDe(p).reduce((s, i) => s + (i.precioCompra ?? 0) * i.cantidad, 0);
}

export function resumenPedidos(lista: PedidoPerfume[]) {
  const suma = (l: PedidoPerfume[], f: (p: PedidoPerfume) => number) => l.reduce((s, p) => s + f(p), 0);
  const sinPagar = lista.filter(p => !estaPagado(p));
  const porCobrar = suma(sinPagar, ventaDe);
  const costo = suma(sinPagar, costoDe);
  return {
    porCobrar,
    costo,
    ganancia: porCobrar - costo,
    porComprar: suma(lista.filter(p => etapaDe(p) === 'Pendiente de compra'), costoDe),
    /** Sin costo anotado la ganancia sale más alta de lo real. */
    sinCosto: suma(sinPagar, p => itemsDe(p).filter(i => !i.precioCompra).length),
  };
}

/** Perfumes que falta comprar, sumando los de todas las clientas. */
export function listaDeCompra(lista: PedidoPerfume[]): { perfume: string; cantidad: number }[] {
  const mapa = new Map<string, number>();
  for (const p of lista) {
    if (etapaDe(p) !== 'Pendiente de compra') continue;
    for (const i of itemsDe(p)) {
      const nombre = i.ml && !/\d\s*ml/i.test(i.perfume) ? `${i.perfume}, ${i.ml} ml` : i.perfume;
      mapa.set(nombre, (mapa.get(nombre) ?? 0) + i.cantidad);
    }
  }
  return Array.from(mapa, ([perfume, cantidad]) => ({ perfume, cantidad }))
    .sort((a, b) => a.perfume.localeCompare(b.perfume));
}

/** Fecha local AAAA-MM-DD. toISOString() usa la hora de Londres y de noche da el día siguiente. */
export function fechaLocal(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
