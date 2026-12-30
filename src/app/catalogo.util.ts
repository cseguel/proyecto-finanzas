/** Producto tal como aparece en parfums.cl (src/assets/precios-parfums.json, se actualiza a diario). */
export interface ProductoCatalogo {
  nombre: string;
  precio: string;
  link: string;
  categoria: string;
}

/** Los tamaños de un mismo código, con el nombre y el precio de la página. */
export interface GrupoCatalogo {
  codigo: string;
  productos: ProductoCatalogo[];
}

interface Entrada {
  codigo: string;
  codigos: string[];
  texto: string;
  producto: ProductoCatalogo;
}
export type IndiceCatalogo = Entrada[];

const CONECTORES = new Set(['a', 'd', 'de', 'del', 'di', 'e', 'el', 'en', 'es', 'j', 'l', 'la', 'le', 'los', 'y']);
/** Primero los perfumes; después cremas, muestras, bolsos y lo demás. */
const PERFUMES = 'FHQJ';

export function normalizar(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/** H18, h-18 y H018 son el mismo código. */
function claveCodigo(s: string): string | null {
  const m = s.trim().match(/^([a-z])[\s-]*0*(\d{1,3})$/i);
  return m ? m[1].toUpperCase() + m[2] : null;
}

export function medidaDe(nombre: string): number | null {
  const m = nombre.match(/\s(\d+)\s*(?:ml)?\.?(?:\s*atom\.?)?$/i);
  return m ? Number(m[1]) : null;
}

/** Nombre sin código, aclaración entre paréntesis ni tamaño: "H-18 SAUVAGE (DIOR) 100 ML" queda "sauvage". */
export function nombreBase(nombre: string): string {
  const sinTamano = medidaDe(nombre) ? nombre.replace(/\s\d+\s*(?:ml)?\.?(?:\s*atom\.?)?$/i, '') : nombre;
  return normalizar(sinTamano.replace(/^[a-z]-\d+\s+/i, '').replace(/\([^)]*\)/g, ' '));
}

export function indexar(productos: ProductoCatalogo[]): IndiceCatalogo {
  return productos.map(producto => {
    const texto = normalizar(producto.nombre).replace('l v es bella', 'la vida es bella');
    return {
      producto,
      codigo: producto.nombre.match(/^[a-z]-\d+/i)?.[0].toUpperCase() ?? producto.nombre,
      codigos: (producto.nombre.match(/\b[a-z]-?\d{1,3}\b/gi) ?? []).map(c => claveCodigo(c)!),
      texto: `${texto} ${texto.replace(/ /g, '')}`,
    };
  });
}

export function buscarEnCatalogo(indice: IndiceCatalogo, busqueda: string): GrupoCatalogo[] {
  const texto = normalizar(busqueda);
  if (texto.length < 2) return [];

  const clave = claveCodigo(busqueda);
  let halladas = clave ? indice.filter(e => e.codigos.includes(clave)) : [];
  if (halladas.length === 0) {
    const todas = texto.split(' ');
    const utiles = todas.filter(p => !CONECTORES.has(p));
    const palabras = utiles.length > 0 ? utiles : todas;
    const puntos = indice.map(e => palabras.filter(p => e.texto.includes(p)).length);
    // Si ninguno tiene todas las palabras, quedan los más parecidos
    const mejor = puntos.reduce((a, b) => Math.max(a, b), 0);
    halladas = mejor > 0 ? indice.filter((_, i) => puntos[i] === mejor) : [];
  }

  const grupos = new Map<string, GrupoCatalogo>();
  for (const e of halladas) {
    const g = grupos.get(e.codigo) ?? { codigo: e.codigo, productos: [] };
    g.productos.push(e.producto);
    grupos.set(e.codigo, g);
  }
  const orden = (g: GrupoCatalogo) => (clave && claveCodigo(g.codigo) === clave ? 0 : /^[a-z]-/i.test(g.codigo) && PERFUMES.includes(g.codigo[0]) ? 1 : 2);
  return Array.from(grupos.values())
    .map(g => ({ ...g, productos: g.productos.sort((a, b) => (medidaDe(b.nombre) ?? 0) - (medidaDe(a.nombre) ?? 0)) }))
    .sort((a, b) => orden(a) - orden(b) || a.codigo.localeCompare(b.codigo, 'es', { numeric: true }));
}
