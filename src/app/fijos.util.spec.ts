import { claveRegistro, pasarAMes } from './fijos.util';
import { EntradaFinanciera } from './finanzas.service';

const base: EntradaFinanciera = {
  id: 'x', tipo: 'Gasto', persona: 'Carlos Seguel', categoria: 'Gasto', descripcion: 'CAE',
  monto: 100, montoMensual: 100, estado: 'Pagado', mes: 12, anio: 2026,
};

describe('registros que se repiten cada mes', () => {
  it('pasa a enero como pendiente y sin id', () => {
    const r = pasarAMes({ ...base, fijo: true }, 1, 2027)!;
    expect([r.mes, r.anio, r.estado, r.fijo, 'id' in r]).toEqual([1, 2027, 'Pendiente', true, false]);
  });
  it('avanza la cuota en el campo, la nota y la descripción', () => {
    const r = pasarAMes({ ...base, cuota: '21 de 60', nota: 'Cuota 3/12', descripcion: 'cuota 2 de 6 camiseta' }, 1, 2027)!;
    expect([r.cuota, r.nota, r.descripcion]).toEqual(['22 de 60', 'Cuota 4/12', 'cuota 3 de 6 camiseta']);
  });
  it('avanza varias cuotas si se saltó un mes', () => {
    expect(pasarAMes({ ...base, cuota: '21 de 60' }, 3, 2027)!.cuota).toBe('24 de 60');
  });
  it('llega a la última cuota y después no se repite', () => {
    expect(pasarAMes({ ...base, cuota: '5 de 6' }, 1, 2027)!.cuota).toBe('6 de 6');
    expect(pasarAMes({ ...base, cuota: '6 de 6' }, 1, 2027)).toBeNull();
  });
  it('no toca números que no son cuotas', () => {
    expect(pasarAMes({ ...base, descripcion: 'Depto 5 de 20' }, 1, 2027)!.descripcion).toBe('Depto 5 de 20');
  });
  it('reconoce el mismo registro, y distingue quién paga', () => {
    expect(claveRegistro({ ...base, descripcion: 'cuota 2 de 6 Camión' })).toBe(claveRegistro({ ...base, descripcion: 'Cuota 3 de 6 camion', monto: 5 } as any));
    expect(claveRegistro({ ...base, fuente: 'Alan' })).not.toBe(claveRegistro({ ...base, fuente: 'Amorcito' }));
  });
});
