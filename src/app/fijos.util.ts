import type { EntradaFinanciera } from './finanzas.service';

const CUOTA = /^(\s*)(\d+)(\s*(?:de|\/)\s*)(\d+)/i;
const CUOTA_EN_TEXTO = /(cuotas?\s*)(\d+)(\s*(?:de|\/)\s*)(\d+)/i;

const normalizar = (t?: string) =>
  (t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** Identifica el mismo registro de un mes a otro, aunque cambien el monto o el número de cuota. */
export function claveRegistro(e: Pick<EntradaFinanciera, 'tipo' | 'persona' | 'categoria' | 'descripcion' | 'fuente'>): string {
  const descripcion = (e.descripcion ?? '').replace(CUOTA_EN_TEXTO, 'cuota');
  return [e.tipo, e.persona, e.categoria === 'Cobros' ? 'cobro' : '', normalizar(descripcion), normalizar(e.fuente)].join('|');
}

/**
 * Copia un registro a otro mes, como pendiente y con las cuotas avanzadas
 * ("21 de 60" pasa a "22 de 60"). Devuelve null si ya se pagó la última cuota.
 */
export function pasarAMes(e: EntradaFinanciera, mes: number, anio: number): Omit<EntradaFinanciera, 'id'> | null {
  const { id, ...resto } = e;
  const pasos = (anio - e.anio) * 12 + (mes - e.mes);
  let terminada = false;
  const avanzar = (texto: string | undefined, patron: RegExp) =>
    texto?.replace(patron, (_, antes, actual, medio, total) => {
      const nueva = Number(actual) + pasos;
      if (nueva > Number(total)) terminada = true;
      return `${antes}${nueva}${medio}${total}`;
    });
  const copia = {
    ...resto,
    cuota: avanzar(e.cuota, CUOTA),
    nota: avanzar(e.nota, CUOTA_EN_TEXTO),
    descripcion: avanzar(e.descripcion, CUOTA_EN_TEXTO) ?? '',
    estado: 'Pendiente' as const,
    mes,
    anio,
  };
  return terminada ? null : copia;
}
