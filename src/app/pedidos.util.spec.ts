import { PedidoPerfume, componerEstado, estaPagado, etapaDe, fechaLocal, listaDeCompra, resumenPedidos, siguienteEtapa } from './pedidos.util';

const pedido = (estado: string | string[], x: Partial<PedidoPerfume> = {}): PedidoPerfume => ({
  clienta: 'Ana', fechaPedido: '2026-12-01', estado,
  items: [{ perfume: 'FAME', ml: 100, precio: 15000, precioCompra: 8000, cantidad: 2 }], ...x,
});

describe('pedidos de perfumes', () => {
  it('lee los pedidos antiguos con varias etapas marcadas', () => {
    expect(etapaDe(pedido(['Pendiente de compra', 'Comprado']))).toBe('Comprado');
    expect(etapaDe(pedido(['Pagado', 'Pendiente de compra']))).toBe('Pendiente de compra');
    expect(etapaDe(pedido('Pagado'))).toBe('Entregado');
    expect(estaPagado(pedido(['Entregado', 'Pagado']))).toBe(true);
  });
  it('avanza de a una etapa', () => {
    expect(['Pendiente de compra', 'Comprado', 'Entregado'].map(e => siguienteEtapa(pedido(e)))).toEqual(['Comprado', 'Entregado', null]);
    expect(componerEstado('Comprado', true)).toEqual(['Comprado', 'Pagado']);
  });
  it('la ganancia descuenta el costo de todo lo que falta cobrar', () => {
    const antiguo = pedido('Comprado', { items: undefined, perfume: 'INVICTUS', precio: 8500, precioCompra: 4000, cantidad: 3 });
    const r = resumenPedidos([pedido('Pendiente de compra'), antiguo, pedido(['Entregado', 'Pagado'])]);
    expect([r.porCobrar, r.costo, r.ganancia, r.porComprar, r.sinCosto]).toEqual([55500, 28000, 27500, 16000, 0]);
  });
  it('avisa si hay perfumes sin costo', () => {
    expect(resumenPedidos([pedido('Comprado', { items: [{ perfume: 'X', precio: 1, cantidad: 1 }] })]).sinCosto).toBe(1);
  });
  it('lo comprado sale de la lista de compra', () => {
    expect(listaDeCompra([pedido('Pendiente de compra'), pedido('Pendiente de compra'), pedido(['Pendiente de compra', 'Comprado'])]))
      .toEqual([{ perfume: 'FAME, 100 ml', cantidad: 4 }]);
  });
  it('de noche sigue siendo el mismo día', () => {
    expect(fechaLocal(new Date(2026, 11, 30, 23, 30))).toBe('2026-12-30');
  });
});
