import { buscarEnCatalogo, indexar, medidaDe, nombreBase } from './catalogo.util';

const p = (nombre: string, precio = '$8.500') => ({ nombre, precio, link: '', categoria: '' });
const indice = indexar([
  p('M-34 MUESTRA F34'), p('F-34 LA BOMBA INTENSA 20 ML', '$3.250'), p('F-34 LA BOMBA INTENSA 100 ML.'), p('F-934 LADY MILLION EMPIRE 50 ML'),
  p('H-18 SAUVAGE (DIOR) 100 ML'), p('H-22 ACQUA D`GIO 50 ATOM'), p('F-28 C.K. ONE 100 ML.'), p('F-38 JADORE 50'),
  p('F-33 L.V.ES BELLA INTENSE 100 ML.'), p('P-057 PACK P.50ml + CREMA LA VIDA ES'), p('H-01 DRAKKAR NOIR 50'), p('MUESTRA F01 3 ML'),
]);
const codigos = (t: string) => buscarEnCatalogo(indice, t).map(g => g.codigo);

describe('catálogo de parfums.cl', () => {
  it('por código muestra el de la página, con sus tamaños', () => {
    const [primero, segundo] = buscarEnCatalogo(indice, 'f34');
    expect(primero.productos.map(x => x.nombre + x.precio)).toEqual(['F-34 LA BOMBA INTENSA 100 ML.$8.500', 'F-34 LA BOMBA INTENSA 20 ML$3.250']);
    expect(segundo.codigo).toBe('M-34');
    expect(codigos('H1')).toEqual(['H-01']);
    expect(codigos('h-01')).toEqual(['H-01']);
  });
  it('por nombre, aunque se escriba distinto', () => {
    expect(codigos('sauvage dior')).toEqual(['H-18']);
    expect(codigos('acqua di gio')).toEqual(['H-22']);
    expect(codigos('ck one')).toEqual(['F-28']);
    expect(codigos("J'adore")).toEqual(['F-38']);
    expect(codigos('La vida es bella')).toEqual(['F-33']);
    expect(codigos('lady million')).toEqual(['F-934']);
    expect(codigos('zzzz')).toEqual([]);
  });
  it('lee el tamaño y el nombre', () => {
    expect(['F-38 JADORE 50', 'H-22 ACQUA D`GIO 50 ATOM', 'F-34 X 100 ML.', 'Q-01 Y 100ML', 'T-42 SHAMPOO'].map(medidaDe)).toEqual([50, 50, 100, 100, null]);
    expect(nombreBase('H-18 SAUVAGE (DIOR) 100 ML')).toBe('sauvage');
  });
});
