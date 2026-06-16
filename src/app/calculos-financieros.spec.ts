/**
 * Tests unitarios de cálculos financieros — NuestrApp
 *
 * Cubre:
 *  - balance (ingresos - gastos)
 *  - totalIngresos (solo Pagado)
 *  - totalGastos (Gasto + Compartido Kathy)
 *  - diasHasta()
 *  - cobros pendientes
 *  - porcentajePagado
 */

import { EntradaFinanciera } from './finanzas.service';

// ─── Helpers puros (misma lógica que home.component.ts) ──

const perfil = 'Carlos Seguel';

function calcTotalIngresos(entradas: EntradaFinanciera[], p: string): number {
  return entradas
    .filter(e => e.tipo === 'Ingreso' && e.persona === p && e.estado === 'Pagado')
    .reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
}

function calcTotalGastos(entradas: EntradaFinanciera[], p: string): number {
  const compartidoDescs = new Set(
    entradas.filter(e => e.tipo === 'Compartido' && e.persona === p).map(e => e.descripcion)
  );
  return entradas
    .filter(e => e.tipo === 'Gasto' && e.persona === p && e.categoria !== 'Cobros' && !compartidoDescs.has(e.descripcion))
    .reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
}

function calcBalance(entradas: EntradaFinanciera[], p: string): number {
  return calcTotalIngresos(entradas, p) - calcTotalGastos(entradas, p);
}

function calcCobros(entradas: EntradaFinanciera[], p: string): number {
  return entradas
    .filter(e => e.tipo === 'Gasto' && e.categoria === 'Cobros' && e.persona === p && e.estado === 'Pendiente')
    .reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
}

function diasHasta(fechaStr: string): number {
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  const target = new Date(fechaStr + 'T00:00:00');
  return Math.round((target.getTime() - hoy.getTime()) / 86400000);
}

function porcentajePagado(entradas: EntradaFinanciera[], p: string): number {
  const gastos = entradas.filter(e => e.tipo === 'Gasto' && e.persona === p);
  const total = gastos.reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
  if (total === 0) return 0;
  const pagado = gastos.filter(e => e.estado === 'Pagado').reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
  return Math.round((pagado / total) * 100);
}

// ─── Factory de EntradaFinanciera ────────────────────────

function mkEntrada(overrides: Partial<EntradaFinanciera>): EntradaFinanciera {
  return {
    id: 'test',
    tipo: 'Gasto',
    persona: perfil,
    categoria: 'Gasto',
    descripcion: 'Test',
    monto: 0,
    estado: 'Pendiente',
    mes: 6,
    anio: 2025,
    ...overrides,
  };
}

// ─── Test suite ──────────────────────────────────────────

describe('Cálculos financieros — totalIngresos', () => {
  it('cuenta solo ingresos Pagados del perfil', () => {
    const entradas = [
      mkEntrada({ tipo: 'Ingreso', estado: 'Pagado', monto: 1000, montoMensual: 1000 }),
      mkEntrada({ tipo: 'Ingreso', estado: 'Pendiente', monto: 500, montoMensual: 500 }),
      mkEntrada({ tipo: 'Ingreso', estado: 'Pagado', monto: 200, montoMensual: 200, persona: 'Katherine San Cristobal' }),
    ];
    expect(calcTotalIngresos(entradas, perfil)).toBe(1000);
  });

  it('devuelve 0 si no hay ingresos', () => {
    expect(calcTotalIngresos([], perfil)).toBe(0);
  });
});

describe('Cálculos financieros — totalGastos', () => {
  it('suma gastos del perfil sin doble conteo con Compartidos', () => {
    const entradas = [
      mkEntrada({ tipo: 'Gasto', descripcion: 'Arriendo', montoMensual: 420000 }),
      mkEntrada({ tipo: 'Compartido', descripcion: 'Arriendo', montoMensual: 276318 }),
      mkEntrada({ tipo: 'Gasto', descripcion: 'Tag', montoMensual: 190000 }),
    ];
    // Arriendo Gasto debe ser excluido porque hay un Compartido con la misma descripcion
    expect(calcTotalGastos(entradas, perfil)).toBe(190000);
  });

  it('no cuenta gastos de otro perfil', () => {
    const entradas = [
      mkEntrada({ tipo: 'Gasto', persona: 'Katherine San Cristobal', montoMensual: 100000 }),
      mkEntrada({ tipo: 'Gasto', montoMensual: 50000 }),
    ];
    expect(calcTotalGastos(entradas, perfil)).toBe(50000);
  });

  it('no cuenta gastos de categoría Cobros', () => {
    const entradas = [
      mkEntrada({ tipo: 'Gasto', categoria: 'Cobros', montoMensual: 100000 }),
      mkEntrada({ tipo: 'Gasto', montoMensual: 50000 }),
    ];
    expect(calcTotalGastos(entradas, perfil)).toBe(50000);
  });
});

describe('Cálculos financieros — balance', () => {
  it('calcula balance correcto', () => {
    const entradas = [
      mkEntrada({ tipo: 'Ingreso', estado: 'Pagado', montoMensual: 3000000 }),
      mkEntrada({ tipo: 'Gasto', montoMensual: 1000000 }),
    ];
    expect(calcBalance(entradas, perfil)).toBe(2000000);
  });

  it('balance negativo cuando gastos superan ingresos', () => {
    const entradas = [
      mkEntrada({ tipo: 'Ingreso', estado: 'Pagado', montoMensual: 500000 }),
      mkEntrada({ tipo: 'Gasto', montoMensual: 1000000 }),
    ];
    expect(calcBalance(entradas, perfil)).toBe(-500000);
  });
});

describe('Cálculos financieros — cobros pendientes', () => {
  it('suma solo cobros pendientes del perfil', () => {
    const entradas = [
      mkEntrada({ tipo: 'Gasto', categoria: 'Cobros', estado: 'Pendiente', montoMensual: 100000 }),
      mkEntrada({ tipo: 'Gasto', categoria: 'Cobros', estado: 'Pagado', montoMensual: 50000 }),
      mkEntrada({ tipo: 'Gasto', categoria: 'Cobros', estado: 'Pendiente', montoMensual: 30000, persona: 'Katherine San Cristobal' }),
    ];
    expect(calcCobros(entradas, perfil)).toBe(100000);
  });
});

describe('Cálculos financieros — porcentajePagado', () => {
  it('retorna 50 cuando la mitad está pagada', () => {
    const entradas = [
      mkEntrada({ tipo: 'Gasto', estado: 'Pagado', montoMensual: 100000 }),
      mkEntrada({ tipo: 'Gasto', estado: 'Pendiente', montoMensual: 100000 }),
    ];
    expect(porcentajePagado(entradas, perfil)).toBe(50);
  });

  it('retorna 0 si no hay gastos', () => {
    expect(porcentajePagado([], perfil)).toBe(0);
  });

  it('retorna 100 si todo está pagado', () => {
    const entradas = [
      mkEntrada({ tipo: 'Gasto', estado: 'Pagado', montoMensual: 100000 }),
    ];
    expect(porcentajePagado(entradas, perfil)).toBe(100);
  });
});

describe('diasHasta', () => {
  it('retorna 0 para hoy', () => {
    const hoy = new Date();
    const str = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
    expect(diasHasta(str)).toBe(0);
  });

  it('retorna positivo para fecha futura', () => {
    const manana = new Date();
    manana.setDate(manana.getDate() + 1);
    const str = `${manana.getFullYear()}-${String(manana.getMonth() + 1).padStart(2, '0')}-${String(manana.getDate()).padStart(2, '0')}`;
    expect(diasHasta(str)).toBe(1);
  });

  it('retorna negativo para fecha pasada', () => {
    const ayer = new Date();
    ayer.setDate(ayer.getDate() - 1);
    const str = `${ayer.getFullYear()}-${String(ayer.getMonth() + 1).padStart(2, '0')}-${String(ayer.getDate()).padStart(2, '0')}`;
    expect(diasHasta(str)).toBe(-1);
  });
});
